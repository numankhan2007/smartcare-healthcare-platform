import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, KeyRound, Save, ShieldCheck, Trash2, UserCircle2, Volume2 } from 'lucide-react';
import { smartcareApi, UserPreferences } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import {
  isVoiceFeedbackEnabled,
  isVoiceSupported,
  setVoiceFeedbackEnabled,
  speakFeedback,
} from '../../utils/voiceSpeech';
import { AlertBanner, ConfirmDialog } from '../../components/ui/UiPrimitives';

const PHONE_PATTERN = /^[+]?[0-9][0-9\s\-()]{5,18}[0-9]$/;

type SettingsSection = 'account' | 'alerts' | 'security' | 'privacy';

export function SettingsPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { user, token, setSession, logout } = useAuth();
  const {
    browserSupported,
    browserPermission,
    browserAlertsEnabled,
    setBrowserAlertsEnabled,
    requestBrowserPermission,
    sendTestBrowserAlert,
  } = useNotifications();

  const [section, setSection] = useState<SettingsSection>('account');
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => isVoiceFeedbackEnabled());

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  const [prefs, setPrefs] = useState<UserPreferences>({
    emailReminders: true,
    sosNotifications: true,
    weeklyDigest: false,
    preferredRadiusKm: 25,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMsg, setPrefsMsg] = useState<string | null>(null);
  const [prefsErr, setPrefsErr] = useState<string | null>(null);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAcct, setDeletingAcct] = useState(false);
  const [deletionRef, setDeletionRef] = useState<string | null>(null);
  const [deletionErr, setDeletionErr] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    smartcareApi
      .getMe(token)
      .then((me) => {
        setFullName(me.fullName);
        setEmail(me.email);
        setPhoneNumber(me.phoneNumber ?? '');
      })
      .catch(() => {});
    smartcareApi.getPreferences(token).then(setPrefs).catch(() => {});
  }, [token]);

  if (!user || !token) return null;

  async function handleAccountSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !token) return;
    setProfileErr(null);
    setProfileMsg(null);
    const trimmedPhone = phoneNumber.trim();
    if (trimmedPhone && !PHONE_PATTERN.test(trimmedPhone)) {
      setProfileErr('Phone number must be 7–20 digits and may include +, spaces, hyphens, or parentheses.');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await smartcareApi.updateUser(
        user.id,
        { fullName: fullName.trim(), email: email.trim(), phoneNumber: trimmedPhone || undefined },
        token
      );
      setPhoneNumber(updated.phoneNumber ?? '');
      setSession(token, { id: updated.id, fullName: updated.fullName, email: updated.email, role: updated.role });
      setProfileMsg('Account details updated.');
      onAnnounce('Account details updated.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to update account settings.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setPwdErr(null);
    setPwdMsg(null);
    if (newPassword !== confirmPassword) {
      setPwdErr('New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await smartcareApi.changePassword(currentPassword, newPassword, token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdMsg(res.message);
      onAnnounce('Password updated.');
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSavingPwd(false);
    }
  }

  async function handlePreferencesSave(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setPrefsMsg(null);
    setPrefsErr(null);
    setSavingPrefs(true);
    try {
      const saved = await smartcareApi.savePreferences(prefs, token);
      setPrefs(saved);
      setPrefsMsg('Notification preferences saved.');
      onAnnounce('Notification preferences saved.');
    } catch (err) {
      setPrefsErr(err instanceof Error ? err.message : 'Preferences could not be saved right now.');
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleDeletionRequest() {
    if (!user) return;
    setDeletionErr(null);
    setDeletingAcct(true);
    try {
      const ticket = await smartcareApi.submitSupportRequest({
        requestType: 'ACCOUNT_DELETION',
        email: user.email,
        fullName: user.fullName,
        notes: 'Submitted from Account Settings',
      });
      setDeletionRef(ticket.referenceCode);
      setDeleteDialogOpen(false);
      onAnnounce('Account deletion request submitted.');
    } catch (err) {
      setDeletionErr(err instanceof Error ? err.message : 'Unable to submit account deletion request right now.');
      setDeleteDialogOpen(false);
    } finally {
      setDeletingAcct(false);
    }
  }

  const sections: { id: SettingsSection; label: string; icon: typeof UserCircle2; hint: string }[] = [
    { id: 'account', label: 'Account', icon: UserCircle2, hint: 'Identity & contact' },
    { id: 'alerts', label: 'Alerts & Voice', icon: Bell, hint: 'Browser push & audio cues' },
    { id: 'security', label: 'Security', icon: KeyRound, hint: 'Password controls' },
    { id: 'privacy', label: 'Privacy & Data', icon: ShieldCheck, hint: 'Consent & deletion' },
  ];

  return (
    <div className="space-y-6 w-full max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Account Settings</h1>
          <p className="text-sm sm:text-base text-[var(--color-ink-muted)] m-0">
            Configure your profile identity, real-time notifications, voice status cues, password security, and data controls.
          </p>
        </div>
        <span className="rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-navy)]">
          Signed in as {user.role}
        </span>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Clean Section Navigation: horizontal pills on mobile, vertical menu on desktop */}
        <nav aria-label="Settings sections" className="flex gap-2 overflow-x-auto pb-1 lg:w-64 lg:shrink-0 lg:flex-col lg:pb-0">
          {sections.map(({ id, label, icon: Icon, hint }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[46px] shrink-0 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-navy)]'
                    : 'border-[var(--color-border)] bg-white text-[var(--color-ink-muted)] hover:bg-slate-50 hover:text-[var(--color-navy)]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-[var(--color-primary)]' : 'text-[var(--color-ink-muted)]'}`}
                  aria-hidden="true"
                />
                <div className="leading-tight">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="hidden lg:block text-[11px] font-normal text-[var(--color-ink-muted)]">{hint}</span>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1 space-y-6">
          {section === 'account' && (
            <form onSubmit={handleAccountSave} className="sc-card p-5 sm:p-8 space-y-5">
              <div className="border-b border-[var(--color-border)] pb-3">
                <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                  <UserCircle2 className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                  <span>Account Identity</span>
                </h2>
                <p className="mt-1 text-xs text-[var(--color-ink-muted)] m-0">
                  Keep your display name and direct contact phone accurate for caretaker and clinical updates.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="acc-name" className="block text-sm font-medium text-[var(--color-navy)]">
                    Full Name <span aria-hidden="true">*</span>
                  </label>
                  <input id="acc-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="sc-input" />
                </div>
                <div className="space-y-1">
                  <label htmlFor="acc-email" className="block text-sm font-medium text-[var(--color-navy)]">
                    Email Address <span aria-hidden="true">*</span>
                  </label>
                  <input id="acc-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="sc-input" />
                </div>
              </div>
              <div className="space-y-1 sm:max-w-sm">
                <label htmlFor="acc-phone" className="block text-sm font-medium text-[var(--color-navy)]">
                  Phone Number (optional)
                </label>
                <input id="acc-phone" type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="sc-input" />
              </div>
              {profileErr && <AlertBanner tone="danger" role="alert">{profileErr}</AlertBanner>}
              {profileMsg && <AlertBanner tone="success">{profileMsg}</AlertBanner>}
              <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
                <button type="submit" disabled={savingProfile} className="sc-btn-primary inline-flex items-center gap-2 text-sm">
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{savingProfile ? 'Saving...' : 'Save Account Info'}</span>
                </button>
              </div>
            </form>
          )}

          {section === 'alerts' && (
            <div className="space-y-6">
              {/* Real-time Browser Alerts & Voice Assistance */}
              <section className="sc-card p-5 sm:p-8 space-y-5">
                <div className="border-b border-[var(--color-border)] pb-3">
                  <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                    <BellRing className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                    <span>Real-Time Browser Push &amp; Voice Cues</span>
                  </h2>
                  <p className="mt-1 text-xs text-[var(--color-ink-muted)] m-0">
                    Receive live desktop alerts for consultations, caretaker invitations, and SOS escalations, plus optional voice readout while AI analyzes symptoms or reports.
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--color-navy)] m-0">Desktop Browser Notifications</p>
                    <p className="text-xs text-[var(--color-ink-muted)] m-0">
                      Browser status:{' '}
                      <strong>
                        {!browserSupported
                          ? 'Not supported in this browser'
                          : browserPermission === 'granted'
                            ? browserAlertsEnabled
                              ? 'Enabled & Active'
                              : 'Permitted (Paused)'
                            : browserPermission === 'denied'
                              ? 'Blocked in browser site settings'
                              : 'Not enabled yet'}
                      </strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {browserSupported && browserPermission !== 'granted' && (
                      <button
                        type="button"
                        onClick={() => void requestBrowserPermission()}
                        className="sc-btn-primary !min-h-[38px] text-xs"
                      >
                        Enable Browser Alerts
                      </button>
                    )}
                    {browserSupported && browserPermission === 'granted' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setBrowserAlertsEnabled(!browserAlertsEnabled)}
                          className="sc-btn-secondary !min-h-[38px] text-xs"
                        >
                          {browserAlertsEnabled ? 'Pause Desktop Alerts' : 'Resume Desktop Alerts'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const ok = sendTestBrowserAlert();
                            onAnnounce(ok ? 'Sent test desktop notification.' : 'Unable to display test notification.');
                          }}
                          className="sc-btn-secondary !min-h-[38px] text-xs"
                        >
                          Send Test Alert
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--color-navy)] m-0 flex items-center gap-1.5">
                      <Volume2 className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                      <span>Automatic AI Voice Status Readout</span>
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)] m-0">
                      {isVoiceSupported()
                        ? 'Spoken status updates when AI starts and finishes symptom analysis, report extraction, or location locking.'
                        : 'Speech synthesis is unavailable on this browser; visual progress animations remain active.'}
                    </p>
                  </div>
                  {isVoiceSupported() && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={voiceEnabled}
                        onClick={() => {
                          const next = !voiceEnabled;
                          setVoiceEnabled(next);
                          setVoiceFeedbackEnabled(next);
                          if (next) speakFeedback('SmartCare voice guidance alerts are now active.', true);
                        }}
                        className={`${voiceEnabled ? 'sc-btn-primary' : 'sc-btn-secondary'} !min-h-[38px] text-xs`}
                      >
                        {voiceEnabled ? 'Voice On' : 'Enable Voice Cues'}
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* Saved Discovery & Email Alert Preferences */}
              <form onSubmit={handlePreferencesSave} className="sc-card p-5 sm:p-8 space-y-5">
                <div className="border-b border-[var(--color-border)] pb-3">
                  <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                    <Bell className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                    <span>Notifications &amp; Discovery Defaults</span>
                  </h2>
                </div>

                <div className="grid gap-3 sm:grid-cols-1 text-sm">
                  <label className="flex min-h-[44px] items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prefs.emailReminders}
                      onChange={(e) => setPrefs({ ...prefs, emailReminders: e.target.checked })}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span className="text-[var(--color-navy)]">Assessment follow-up reminders</span>
                  </label>
                  <label className="flex min-h-[44px] items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prefs.sosNotifications}
                      onChange={(e) => setPrefs({ ...prefs, sosNotifications: e.target.checked })}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span className="text-[var(--color-navy)]">Caretaker SOS &amp; safety notifications</span>
                  </label>
                  <label className="flex min-h-[44px] items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prefs.weeklyDigest}
                      onChange={(e) => setPrefs({ ...prefs, weeklyDigest: e.target.checked })}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span className="text-[var(--color-navy)]">Weekly nutrition &amp; health summary</span>
                  </label>
                </div>

                <div className="space-y-1 sm:max-w-sm">
                  <label htmlFor="pref-radius" className="block text-sm font-medium text-[var(--color-navy)]">
                    Default Hospital Search Radius
                  </label>
                  <select
                    id="pref-radius"
                    value={prefs.preferredRadiusKm}
                    onChange={(e) => setPrefs({ ...prefs, preferredRadiusKm: Number(e.target.value) })}
                    className="sc-input text-sm"
                  >
                    <option value={10}>10 km (Immediate neighborhood)</option>
                    <option value={25}>25 km (City wide)</option>
                    <option value={50}>50 km (Extended metro area)</option>
                    <option value={100}>100 km (Regional)</option>
                  </select>
                </div>

                {prefsErr && <AlertBanner tone="danger" role="alert">{prefsErr}</AlertBanner>}
                {prefsMsg && <AlertBanner tone="success">{prefsMsg}</AlertBanner>}

                <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
                  <button type="submit" disabled={savingPrefs} className="sc-btn-primary text-sm">
                    {savingPrefs ? 'Saving...' : 'Save Preferences'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {section === 'security' && (
            <form onSubmit={handlePasswordChange} className="sc-card p-5 sm:p-8 space-y-5">
              <div className="border-b border-[var(--color-border)] pb-3">
                <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                  <span>Security &amp; Password</span>
                </h2>
                <p className="mt-1 text-xs text-[var(--color-ink-muted)] m-0">
                  Use a unique password at least 8 characters long to protect personal health summaries and caretaker links.
                </p>
              </div>
              <div className="space-y-1 sm:max-w-md">
                <label htmlFor="cur-pwd" className="block text-sm font-medium text-[var(--color-navy)]">
                  Current Password <span aria-hidden="true">*</span>
                </label>
                <input
                  id="cur-pwd"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="sc-input"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="new-pwd" className="block text-sm font-medium text-[var(--color-navy)]">
                    New Password (min 8 chars) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="new-pwd"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="sc-input"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="conf-pwd" className="block text-sm font-medium text-[var(--color-navy)]">
                    Confirm New Password <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="conf-pwd"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="sc-input"
                  />
                </div>
              </div>
              {pwdErr && <AlertBanner tone="danger" role="alert">{pwdErr}</AlertBanner>}
              {pwdMsg && <AlertBanner tone="success">{pwdMsg}</AlertBanner>}
              <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
                <button type="submit" disabled={savingPwd} className="sc-btn-primary text-sm">
                  {savingPwd ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          )}

          {section === 'privacy' && (
            <section className="sc-card p-5 sm:p-8 space-y-5">
              <div className="border-b border-[var(--color-border)] pb-3">
                <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                  <span>Privacy &amp; Account Lifecycle</span>
                </h2>
                <p className="mt-1 text-xs text-[var(--color-ink-muted)] m-0">
                  Review privacy disclosures, manage authorized caretakers, sign out safely, or request permanent account removal.
                </p>
              </div>
              {deletionErr && <AlertBanner tone="danger" role="alert">{deletionErr}</AlertBanner>}
              {deletionRef && (
                <AlertBanner tone="success" title="Deletion Request Logged">
                  Your deletion request (<strong className="font-mono-tabular">{deletionRef}</strong>) has been recorded for administrator review.
                </AlertBanner>
              )}
              <div className="flex flex-wrap gap-4 text-sm">
                {user.role === 'PATIENT' && (
                  <Link to="/caretakers" className="text-[var(--color-primary)] font-medium hover:underline">
                    Manage Caretaker List
                  </Link>
                )}
                <Link to="/privacy" className="text-[var(--color-primary)] font-medium hover:underline">
                  Privacy Policy
                </Link>
                <Link to="/terms" className="text-[var(--color-primary)] font-medium hover:underline">
                  Terms and Conditions
                </Link>
              </div>
              <div className="flex flex-wrap gap-3 border-t border-[var(--color-border)] pt-4">
                <button type="button" onClick={logout} className="sc-btn-secondary text-sm">
                  Sign Out
                </button>
                <button
                  type="button"
                  disabled={deletingAcct}
                  onClick={() => setDeleteDialogOpen(true)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--sc-danger-border)] bg-[var(--color-danger-soft)] px-4 text-sm font-medium text-[var(--color-danger)] disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>{deletingAcct ? 'Submitting...' : 'Request Account Deletion'}</span>
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Confirm Account Deletion Request"
        destructive
        confirmLabel="Submit Deletion Request"
        description="Submit a tracked account deletion request for administrator verification and permanent removal?"
        onConfirm={() => void handleDeletionRequest()}
        onClose={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
