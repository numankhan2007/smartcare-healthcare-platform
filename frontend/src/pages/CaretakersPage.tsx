import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BellRing, Check, ExternalLink, MapPin, Plus, Send, ShieldAlert, Trash2, X } from 'lucide-react';
import { smartcareApi, Caregiver, PortalInvitation, SosAlert } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, ClinicalDisclaimer, ConfirmDialog, StatusBadge } from '../components/ui/UiPrimitives';
import { useDialogLightDismiss } from '../lib/useDialogLightDismiss';

const RELATIONSHIP_CATEGORIES = [
  'Spouse / Partner',
  'Parent',
  'Adult Child',
  'Sibling',
  'Relative',
  'Professional Caregiver',
  'Trusted Friend',
];

const SOS_PRESETS = [
  'Requesting immediate check-in assistance via SmartCare.',
  'Feeling dizzy or unwell — please call me soon.',
  'Need assistance with clinic transport or medications.',
];

export function CaretakersPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token } = useAuth();
  const [searchParams] = useSearchParams();
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [alerts, setAlerts] = useState<SosAlert[]>([]);
  const [invitations, setInvitations] = useState<PortalInvitation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sosMessage, setSosMessage] = useState(SOS_PRESETS[0]);
  const [sosLocation, setSosLocation] = useState('Home');
  const [sosCoords, setSosCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Caregiver emergency contact form
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('38');
  const [relationship, setRelationship] = useState(RELATIONSHIP_CATEGORIES[0]);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [primaryContact, setPrimaryContact] = useState(true);
  const [sendPortalInvite, setSendPortalInvite] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [sosFeedback, setSosFeedback] = useState<string | null>(null);
  const [sosModalError, setSosModalError] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [savingCaregiver, setSavingCaregiver] = useState(false);
  const [sendingSos, setSendingSos] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<Caregiver | null>(null);

  const addDialogRef = useRef<HTMLDialogElement | null>(null);
  const sosDialogRef = useRef<HTMLDialogElement | null>(null);
  useDialogLightDismiss(addDialogRef);
  useDialogLightDismiss(sosDialogRef);

  useEffect(() => {
    if (!token) return;
    Promise.allSettled([
      smartcareApi.listCaregivers(token),
      smartcareApi.listSosAlerts(token),
      smartcareApi.listPortalInvitations(token),
    ]).then(([cgRes, alRes, invRes]) => {
      if (cgRes.status === 'fulfilled') setCaregivers(cgRes.value);
      if (alRes.status === 'fulfilled') setAlerts(alRes.value);
      if (invRes.status === 'fulfilled') setInvitations(invRes.value);
      if (cgRes.status === 'rejected' && alRes.status === 'rejected') {
        setError('Unable to load caregiver details right now.');
      }
    });
  }, [token]);

  useEffect(() => {
    if (searchParams.get('sos') === '1' && token && sosDialogRef.current && !sosDialogRef.current.open) {
      sosDialogRef.current.showModal();
    }
  }, [searchParams, token]);

  async function handleAddCaregiver(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setFormError(null);
    const numAge = Number(age);
    if (Number.isNaN(numAge) || numAge < 15 || numAge > 75) {
      setFormError('Caregiver eligibility age must be between 15 and 75 years.');
      return;
    }
    if (!consent) {
      setFormError('Please confirm caregiver safeguarding consent.');
      return;
    }
    const cleanPhone = phoneNumber.trim();
    if (!/^[+]?[0-9][0-9\s\-()]{5,18}[0-9]$/.test(cleanPhone) || cleanPhone.length > 20) {
      setFormError('Phone number must be 7–20 digits and start with a digit or + (no trailing symbols).');
      return;
    }
    setSavingCaregiver(true);
    try {
      const created = await smartcareApi.addCaregiver(
        {
          fullName: fullName.trim(),
          age: numAge,
          relationship,
          phoneNumber: cleanPhone,
          email: email.trim() || undefined,
          consentAcknowledged: consent,
          primaryContact,
        },
        token
      );
      setCaregivers((prev) =>
        primaryContact ? [created, ...prev.map((c) => ({ ...c, primaryContact: false }))] : [...prev, created]
      );

      let inviteWarn = false;
      if (sendPortalInvite && email.trim()) {
        try {
          const inv = await smartcareApi.createPortalInvitation(
            {
              caretakerEmail: email.trim(),
              caretakerName: fullName.trim(),
              relationship,
              permissions: ['HEALTH_SUMMARY', 'SOS_ALERTS'],
            },
            token
          );
          setInvitations((prev) => [inv, ...prev]);
        } catch (invErr) {
          inviteWarn = true;
          setError(invErr instanceof Error ? `Caregiver saved, but portal invite notice: ${invErr.message}` : 'Caregiver saved, but portal invitation could not be sent.');
        }
      }

      setFullName('');
      setAge('38');
      setRelationship(RELATIONSHIP_CATEGORIES[0]);
      setPhoneNumber('');
      setEmail('');
      setPrimaryContact(false);
      setSendPortalInvite(true);
      setConsent(false);
      addDialogRef.current?.close();
      if (!inviteWarn) onAnnounce(`Caregiver ${created.fullName} added.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save caregiver.');
    } finally {
      setSavingCaregiver(false);
    }
  }

  async function handleRevokeInvitation(invId: number) {
    if (!token) return;
    setError(null);
    try {
      const updated = await smartcareApi.respondPortalInvitation(invId, 'REVOKED', token);
      setInvitations((prev) => prev.map((i) => (i.id === invId ? updated : i)));
      onAnnounce('Portal invitation revoked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke invitation.');
    }
  }

  async function confirmRemoveCaregiver() {
    if (!token || !removeTarget) return;
    setError(null);
    try {
      await smartcareApi.deleteCaregiver(removeTarget.id, token);
      setCaregivers((prev) => prev.filter((c) => c.id !== removeTarget.id));
      onAnnounce(`Caregiver ${removeTarget.fullName} removed.`);
      setRemoveTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove caregiver.');
      setRemoveTarget(null);
    }
  }

  async function confirmSosTrigger() {
    if (!token) return;
    setSosModalError(null);
    setSendingSos(true);
    try {
      const res = await smartcareApi.triggerSos(
        {
          message: sosMessage.trim().slice(0, 500),
          locationLabel: sosLocation.trim().slice(0, 255),
          latitude: sosCoords?.lat,
          longitude: sosCoords?.lng,
        },
        token
      );
      const nextList = [res.alert, ...alerts];
      setAlerts(nextList);
      void smartcareApi
        .syncPatientSnapshot(
          {
            activeSos: nextList
              .filter((x) => x.status === 'ACTIVE')
              .map((x) => ({ message: x.message, locationLabel: x.locationLabel, triggeredAt: x.triggeredAt })),
          },
          token
        )
        .catch(() => {});
      setSosFeedback(`SOS alert sent (${res.notifiedCount} registered caregiver(s) notified).`);
      onAnnounce('SOS assistance alert triggered.');
      sosDialogRef.current?.close();
    } catch (err) {
      setSosModalError(err instanceof Error ? err.message : 'Failed to trigger SOS alert. Add at least one registered caregiver first.');
    } finally {
      setSendingSos(false);
    }
  }

  function attachGpsToSos() {
    setGpsStatus(null);
    if (!navigator.geolocation) {
      setGpsStatus('GPS is unavailable in this browser; type your location note below.');
      return;
    }
    setGpsStatus('Detecting GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setSosCoords({ lat, lng });
        smartcareApi
          .reverseGeocodeCoords(lat, lng)
          .then((p) => {
            setSosLocation(p.label);
            setGpsStatus('GPS coordinates attached.');
          })
          .catch(() => {
            setSosLocation('Live GPS location attached');
            setGpsStatus('GPS coordinates attached.');
          });
      },
      () => {
        setGpsStatus('Browser GPS permission denied. Type your location manually below.');
      },
      { timeout: 5000 }
    );
  }

  async function resolveAlert(id: number) {
    if (!token) return;
    setError(null);
    try {
      const updated = await smartcareApi.updateSosStatus(id, 'RESOLVED', token);
      const nextList = alerts.map((a) => (a.id === id ? updated : a));
      setAlerts(nextList);
      void smartcareApi
        .syncPatientSnapshot(
          {
            activeSos: nextList
              .filter((x) => x.status === 'ACTIVE')
              .map((x) => ({ message: x.message, locationLabel: x.locationLabel, triggeredAt: x.triggeredAt })),
          },
          token
        )
        .catch(() => {});
      onAnnounce('SOS alert marked resolved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark SOS alert as resolved.');
    }
  }

  return (
    <div className="space-y-6">
      <section className="sc-card-soft p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5 max-w-[58ch]">
            <h1 className="text-2xl font-semibold text-[var(--color-navy)] sm:text-3xl m-0">
              Caretaker Management &amp; SOS Support
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-[var(--color-ink)] m-0">
              Add trusted caregivers aged 15–75, invite them to the Caretaker Portal with your permission, and send rapid check-in alerts anytime needed.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => addDialogRef.current?.showModal()}
              className="sc-btn-secondary inline-flex items-center gap-2 text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Caregiver</span>
            </button>
            <button
              type="button"
              onClick={() => sosDialogRef.current?.showModal()}
              className="sc-btn-danger inline-flex items-center gap-2 text-sm"
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>Trigger SOS Alert</span>
            </button>
          </div>
        </div>
      </section>

      {sosFeedback && <AlertBanner tone="danger" role="status">{sosFeedback}</AlertBanner>}
      {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-6 space-y-3.5" aria-labelledby="cg-list-heading">
          <h2 id="cg-list-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
            Registered Caregivers ({caregivers.length})
          </h2>
          {caregivers.length === 0 ? (
            <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">
              No caregivers added yet. Click &ldquo;Add Caregiver&rdquo; to register a trusted family contact aged 15–75.
            </div>
          ) : (
            caregivers.map((cg) => (
              <article key={cg.id} className="sc-card p-5 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-[var(--color-navy)] m-0">{cg.fullName}</h3>
                    {cg.primaryContact && (
                      <span className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-primary)]">
                        Primary
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--color-ink-muted)] m-0 mt-1">
                    {cg.relationship} · Age <span className="font-mono-tabular">{cg.age}</span> · {cg.phoneNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRemoveTarget(cg)}
                  aria-label={`Remove caregiver ${cg.fullName}`}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </article>
            ))
          )}

          {invitations.length > 0 && (
            <div className="sc-card p-5 space-y-3">
              <h3 className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                <Send className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Caretaker Portal Access Invitations ({invitations.length})</span>
              </h3>
              <ul className="m-0 list-none space-y-2 p-0">
                {invitations.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs">
                    <div>
                      <strong className="text-[var(--color-navy)]">{inv.caretakerName}</strong> ({inv.caretakerEmail})
                      <span className="block text-[var(--color-ink-muted)]">{inv.relationship}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        tone={inv.status === 'ACCEPTED' ? 'success' : inv.status === 'PENDING' ? 'warning' : 'neutral'}
                        label={inv.status}
                      />
                      {(inv.status === 'PENDING' || inv.status === 'ACCEPTED') && (
                        <button
                          type="button"
                          onClick={() => handleRevokeInvitation(inv.id)}
                          className="text-xs font-medium text-[var(--color-danger)] hover:underline"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 space-y-3" aria-labelledby="sos-history-heading">
          <h2 id="sos-history-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
            SOS Alert History ({alerts.length})
          </h2>
          {alerts.length === 0 ? (
            <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">
              No SOS alerts triggered yet.
            </div>
          ) : (
            alerts.map((al) => (
              <article key={al.id} className="sc-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-navy)]">
                    <BellRing className="h-4 w-4 text-[var(--color-danger)]" aria-hidden="true" />
                    {al.caregiverName}
                  </span>
                  <StatusBadge tone={al.status === 'RESOLVED' ? 'success' : 'danger'} label={al.status} />
                </div>
                <p className="text-xs text-[var(--color-ink-muted)] m-0">{al.message}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
                  <div className="flex items-center gap-2">
                    <span>Location: {al.locationLabel || 'Unspecified'}</span>
                    {al.latitude != null && al.longitude != null && (
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${al.latitude}&mlon=${al.longitude}#map=16/${al.latitude}/${al.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--color-primary)] hover:underline"
                      >
                        <span>Map</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  {al.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => resolveAlert(al.id)}
                      className="inline-flex items-center gap-1 font-medium text-[var(--color-success)] hover:underline"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark Resolved
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      </div>

      {/* Add Caregiver Modal */}
      <dialog ref={addDialogRef} {...({ closedby: 'any' } as Record<string, string>)} aria-labelledby="add-cg-title" className="p-0">
        <form onSubmit={handleAddCaregiver} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <h2 id="add-cg-title" className="text-lg font-semibold text-[var(--color-navy)] m-0">
              Register Caregiver
            </h2>
            <button
              type="button"
              onClick={() => addDialogRef.current?.close()}
              aria-label="Close caregiver modal"
              className="rounded-lg p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--color-primary-soft)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-1">
            <label htmlFor="cg-name" className="block text-sm font-medium text-[var(--color-navy)]">
              Full Name <span aria-hidden="true">*</span>
            </label>
            <input id="cg-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="sc-input" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="cg-age" className="block text-sm font-medium text-[var(--color-navy)]">
                Age (15–75) <span aria-hidden="true">*</span>
              </label>
              <input
                id="cg-age"
                type="text"
                inputMode="numeric"
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="sc-input"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cg-rel" className="block text-sm font-medium text-[var(--color-navy)]">
                Relationship Category <span aria-hidden="true">*</span>
              </label>
              <select
                id="cg-rel"
                required
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="sc-input text-sm"
              >
                {RELATIONSHIP_CATEGORIES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="cg-phone" className="block text-sm font-medium text-[var(--color-navy)]">
                Phone Number <span aria-hidden="true">*</span>
              </label>
              <input
                id="cg-phone"
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+91-9876543210"
                className="sc-input"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cg-email" className="block text-sm font-medium text-[var(--color-navy)]">
                Caregiver Email (for Portal invite)
              </label>
              <input
                id="cg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="caregiver@example.com"
                className="sc-input"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[var(--color-ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={primaryContact}
              onChange={(e) => setPrimaryContact(e.target.checked)}
              className="mt-0.5 accent-[var(--color-primary)]"
            />
            <span>Set as primary SOS contact</span>
          </label>

          {email.trim() && (
            <label className="flex items-start gap-2.5 text-xs text-[var(--color-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={sendPortalInvite}
                onChange={(e) => setSendPortalInvite(e.target.checked)}
                className="mt-0.5 accent-[var(--color-primary)]"
              />
              <span>Also send Caretaker Portal view invitation (emergency summary &amp; SOS alerts)</span>
            </label>
          )}

          <label className="flex items-start gap-2.5 text-xs text-[var(--color-ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              required
              className="mt-0.5 accent-[var(--color-primary)]"
            />
            <span>
              I confirm this caregiver is aged 15–75 and has consented to receive SmartCare safeguarding &amp; SOS notifications. <span aria-hidden="true">*</span>
            </span>
          </label>

          {formError && <AlertBanner tone="danger" role="alert">{formError}</AlertBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => addDialogRef.current?.close()} className="sc-btn-secondary text-sm">
              Cancel
            </button>
            <button type="submit" disabled={savingCaregiver} className="sc-btn-primary text-sm disabled:opacity-60">
              {savingCaregiver ? 'Saving...' : 'Save Caregiver'}
            </button>
          </div>
        </form>
      </dialog>

      {/* SOS Confirmation Modal */}
      <dialog ref={sosDialogRef} {...({ closedby: 'any' } as Record<string, string>)} aria-labelledby="sos-confirm-title" className="p-0">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <h2 id="sos-confirm-title" className="text-lg font-semibold text-[var(--color-danger)] m-0">
              Confirm SOS Caregiver Alert
            </h2>
            <button
              type="button"
              onClick={() => sosDialogRef.current?.close()}
              aria-label="Close SOS dialog"
              className="rounded-lg p-1.5 text-[var(--color-ink-muted)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs text-[var(--color-ink-muted)] m-0">
            Notifies your registered caregiver(s). For life-threatening emergencies, call local emergency services (112 / 911).
          </p>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[var(--color-navy)]">Quick message presets:</span>
            <div className="flex flex-wrap gap-1.5">
              {SOS_PRESETS.map((msg) => (
                <button
                  key={msg}
                  type="button"
                  onClick={() => setSosMessage(msg)}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-[11px] text-[var(--color-navy)] hover:border-[var(--color-primary)]"
                >
                  {msg}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sos-loc" className="block text-sm font-medium text-[var(--color-navy)]">
                Current location note
              </label>
              <button
                type="button"
                onClick={attachGpsToSos}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{sosCoords ? 'GPS attached' : 'Use Live GPS'}</span>
              </button>
            </div>
            <input id="sos-loc" maxLength={255} value={sosLocation} onChange={(e) => setSosLocation(e.target.value)} className="sc-input" />
            {gpsStatus && <p className="text-xs text-[var(--color-ink-muted)] m-0">{gpsStatus}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="sos-msg" className="block text-sm font-medium text-[var(--color-navy)]">
              Message for caregiver
            </label>
            <textarea id="sos-msg" maxLength={500} rows={3} value={sosMessage} onChange={(e) => setSosMessage(e.target.value)} className="sc-input" />
          </div>

          {sosModalError && <AlertBanner tone="danger" role="alert">{sosModalError}</AlertBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" autoFocus onClick={() => sosDialogRef.current?.close()} className="sc-btn-secondary text-sm">
              Cancel
            </button>
            <button type="button" disabled={sendingSos} onClick={() => void confirmSosTrigger()} className="sc-btn-danger text-sm font-semibold disabled:opacity-60">
              {sendingSos ? 'Sending SOS...' : 'Send SOS Alert Now'}
            </button>
          </div>
        </div>
      </dialog>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove Registered Caregiver"
        destructive
        confirmLabel="Remove Caregiver"
        description={
          removeTarget ? `Remove ${removeTarget.fullName} from your trusted SOS caregivers?` : ''
        }
        onConfirm={() => void confirmRemoveCaregiver()}
        onClose={() => setRemoveTarget(null)}
      />

      <ClinicalDisclaimer text="Caregiver SOS alerts coordinate trusted family check-ins and do not dispatch public ambulance services. Call emergency responders directly in urgent medical crises." />
    </div>
  );
}
