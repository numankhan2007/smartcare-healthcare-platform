import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BellRing,
  Check,
  ExternalLink,
  HeartHandshake,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CaretakerBriefResponse, ConnectedPatientSummary, PortalInvitation, smartcareApi } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { AlertBanner, ClinicalDisclaimer, EmptyState, StatusBadge } from '../../components/ui/UiPrimitives';
import { AiWorkingIndicator } from '../../components/ui/WorkingStatus';
import { SettingsPage } from '../patient/SettingsPage';

export function CaretakerDashboardPage() {
  const { user, token } = useAuth();
  const [patients, setPatients] = useState<ConnectedPatientSummary[]>([]);
  const [invitations, setInvitations] = useState<PortalInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    const loadDashboard = (showSpinner: boolean) => {
      if (showSpinner) setLoading(true);
      setError(null);
      Promise.allSettled([
        smartcareApi.listCaretakerPatients(token),
        smartcareApi.listPortalInvitations(token),
      ])
        .then(([pRes, iRes]) => {
          if (!active) return;
          if (pRes.status === 'fulfilled') setPatients(pRes.value);
          if (iRes.status === 'fulfilled') setInvitations(iRes.value);
          if (pRes.status === 'rejected' || iRes.status === 'rejected') {
            setError('Unable to load all caretaker records right now. Please refresh.');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };

    loadDashboard(true);
    const onRealtime = () => loadDashboard(false);
    window.addEventListener('smartcare:realtime', onRealtime);
    return () => {
      active = false;
      window.removeEventListener('smartcare:realtime', onRealtime);
    };
  }, [token]);

  const pendingInvites = invitations.filter((i) => i.status === 'PENDING');
  const activeSosCount = patients.reduce((sum, p) => sum + p.activeSos.length, 0);

  return (
    <div className="space-y-6">
      <div className="sc-card p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
            <UserCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">
              Caretaker Workspace
            </h1>
            <p className="text-sm text-[var(--color-ink-muted)] m-0">
              Signed in as <strong>{user?.fullName}</strong> ({user?.email}) &middot; Authorized Caretaker Account
            </p>
          </div>
        </div>
        <Link to="/caretaker/settings" className="sc-btn-secondary !min-h-[40px] self-start text-xs">
          Edit Caretaker Profile &amp; Alerts
        </Link>
      </div>

      {error && <AlertBanner tone="warning" role="alert">{error}</AlertBanner>}

      {activeSosCount > 0 && (
        <AlertBanner tone="danger" title={`${activeSosCount} Active Patient Check-In Request(s)`}>
          One or more connected patients triggered an urgent check-in alert. Open their care card below to review details.
        </AlertBanner>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sc-card p-5 space-y-1">
          <Users className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
          <h2 className="text-sm font-medium text-[var(--color-ink-muted)] m-0">Connected Patients</h2>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{patients.length}</p>
        </div>
        <Link to="/caretaker/invitations" className="sc-card p-5 space-y-1 no-underline hover:border-[var(--color-primary)]">
          <UserPlus className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
          <h2 className="text-sm font-medium text-[var(--color-ink-muted)] m-0">Pending Invitations</h2>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{pendingInvites.length}</p>
        </Link>
        <div className="sc-card p-5 space-y-1">
          <BellRing className="h-5 w-5 text-[var(--color-danger)]" aria-hidden="true" />
          <h2 className="text-sm font-medium text-[var(--color-ink-muted)] m-0">Active SOS Alerts</h2>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{activeSosCount}</p>
        </div>
      </div>

      <section aria-labelledby="connected-patients-heading" className="space-y-3">
        <h2 id="connected-patients-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
          Consented Patient Connections
        </h2>

        {loading ? (
          <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">Loading patient connections...</div>
        ) : patients.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No Connected Patients Yet"
            description="When a patient invites your email and you accept, their shared emergency summary and check-in alerts will appear here."
            actionLabel="Check Invitations"
            actionTo="/caretaker/invitations"
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {patients.map((pt) => (
              <article key={pt.connectionId} className="sc-card p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-[var(--color-navy)] m-0">{pt.patientName}</h3>
                      {pt.primaryContact && (
                        <span className="rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-primary)]">
                          Primary Caretaker
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--color-ink-muted)] m-0">
                      {pt.relationship} &middot; {pt.patientEmail}
                      {pt.age != null ? ` · ${pt.age} yrs` : ''}
                      {pt.gender && pt.gender !== 'Not specified' ? ` (${pt.gender})` : ''}
                    </p>
                  </div>
                  <StatusBadge
                    tone={pt.activeSos.length > 0 ? 'danger' : 'success'}
                    label={pt.activeSos.length > 0 ? `${pt.activeSos.length} Active SOS` : 'Calm'}
                  />
                </div>

                <dl className="m-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs rounded-xl bg-[var(--color-bg)] p-3.5 border border-[var(--color-border)]">
                  <div>
                    <dt className="text-[var(--color-ink-muted)]">Patient Phone</dt>
                    <dd className="m-0 mt-0.5 font-semibold text-[var(--color-navy)]">
                      {pt.patientPhone && pt.patientPhone !== 'Not shared' ? (
                        <a href={`tel:${pt.patientPhone}`} className="inline-flex items-center gap-1 text-[var(--color-navy)] hover:text-[var(--color-primary)]">
                          <Phone className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                          <span className="font-mono-tabular">{pt.patientPhone}</span>
                        </a>
                      ) : (
                        'Not shared'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--color-ink-muted)]">Blood Group &amp; Recent Specialist</dt>
                    <dd className="m-0 mt-0.5 font-semibold text-[var(--color-navy)]">
                      {pt.bloodGroup} · {pt.latestSpecialist}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--color-ink-muted)]">Known Allergies</dt>
                    <dd className="m-0 mt-0.5 font-medium text-[var(--color-navy)]">{pt.allergies}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--color-ink-muted)]">Chronic Conditions</dt>
                    <dd className="m-0 mt-0.5 font-medium text-[var(--color-navy)]">{pt.chronicConditions || 'None recorded'}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[var(--color-ink-muted)]">Emergency &amp; Safeguarding Notes</dt>
                    <dd className="m-0 mt-0.5 text-[var(--color-ink)]">
                      {pt.emergencyNotes}
                      {pt.safeguardingNotes ? ` (${pt.safeguardingNotes})` : ''}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {pt.permissions.map((perm) => (
                      <span
                        key={perm}
                        className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-navy)]"
                      >
                        {perm.replace('_', ' ')}
                      </span>
                    ))}
                  </div>
                  <Link
                    to={`/caretaker/patients/${pt.connectionId}`}
                    className="sc-btn-secondary !min-h-[38px] inline-flex items-center text-xs"
                  >
                    View Summary
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <ClinicalDisclaimer />
    </div>
  );
}

export function CaretakerPatientViewPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useAuth();
  const [patients, setPatients] = useState<ConnectedPatientSummary[]>([]);
  const [patient, setPatient] = useState<ConnectedPatientSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState<CaretakerBriefResponse | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    smartcareApi
      .listCaretakerPatients(token)
      .then((list) => {
        setPatients(list);
        const match = (id ? list.find((p) => String(p.connectionId) === id) : list[0]) ?? null;
        setPatient(match);
        setBrief(null);
        setBriefError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load consented care summary.');
      })
      .finally(() => setLoading(false));
  }, [token, id]);

  async function handleGenerateBrief() {
    if (!token || !patient) return;
    setBriefLoading(true);
    setBriefError(null);
    try {
      const res = await smartcareApi.generateCaretakerBrief(patient.connectionId, token);
      setBrief(res);
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Unable to generate AI care brief.');
    } finally {
      setBriefLoading(false);
    }
  }

  if (loading) {
    return <div className="sc-card p-8 text-sm text-[var(--color-ink-muted)]">Loading consented care summary...</div>;
  }

  if (error) {
    return (
      <div className="space-y-4 w-full">
        <AlertBanner tone="danger" role="alert">{error}</AlertBanner>
        <Link to="/caretaker/dashboard" className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Return to Caretaker Dashboard</span>
        </Link>
      </div>
    );
  }

  if (!patient) {
    return (
      <EmptyState
        icon={HeartHandshake}
        title="Patient Connection Unavailable"
        description="You may not have active consent to view this patient summary, or the invitation was revoked."
        actionLabel="Return to Caretaker Dashboard"
        actionTo="/caretaker/dashboard"
      />
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/caretaker/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Caretaker Workspace</span>
        </Link>

        {patients.length > 1 && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Switch connected patient">
            {patients.map((pt) => {
              const active = pt.connectionId === patient.connectionId;
              return (
                <Link
                  key={pt.connectionId}
                  to={`/caretaker/patients/${pt.connectionId}`}
                  className={`rounded-full px-3 py-1 text-xs font-medium no-underline border ${
                    active
                      ? 'bg-[var(--color-navy)] text-white border-[var(--color-navy)]'
                      : 'bg-white text-[var(--color-navy)] border-[var(--color-border)] hover:border-[var(--color-primary)]'
                  }`}
                >
                  {pt.patientName}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="sc-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary)]">
              Consented Care Summary
            </span>
            <h1 className="text-2xl font-semibold text-[var(--color-navy)] m-0">{patient.patientName}</h1>
            <p className="text-sm text-[var(--color-ink-muted)] m-0">
              {patient.relationship} &middot; {patient.patientEmail}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={patient.activeSos.length > 0 ? 'danger' : 'success'}
              label={patient.activeSos.length > 0 ? 'SOS Alert Active' : 'Status Normal'}
            />
            <button
              type="button"
              onClick={() => void handleGenerateBrief()}
              disabled={briefLoading}
              className="sc-btn-primary inline-flex items-center gap-1.5 text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{briefLoading ? 'Generating Brief...' : 'Generate AI Care Brief'}</span>
            </button>
          </div>
        </div>

        {briefError && <AlertBanner tone="warning" role="alert">{briefError}</AlertBanner>}

        <AiWorkingIndicator
          active={briefLoading}
          label="Summarizing shared patient details and emergency context..."
          detail="Preparing concise daily check-in guidance from consented summary fields."
        />

        {brief && (
          <section className="rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]/45 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm text-[var(--color-navy)] inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>AI Caregiver Support Brief</span>
              </strong>
              <span className="text-[11px] font-mono-tabular text-[var(--color-ink-subtle)]">{brief.modelSource}</span>
            </div>
            <p className="text-sm text-[var(--color-navy)] m-0">{brief.summary}</p>
            {brief.checklist.length > 0 && (
              <ul className="m-0 pl-5 text-xs text-[var(--color-ink)] space-y-1">
                {brief.checklist.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            )}
            <p className="text-[11px] text-[var(--color-ink-muted)] m-0">{brief.disclaimer}</p>
          </section>
        )}

        {patient.activeSos.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--color-danger)] m-0">Active SOS Notifications</h2>
            {patient.activeSos.map((sos, idx) => (
              <AlertBanner key={idx} tone="danger" title="Immediate Check-In Requested">
                <p className="m-0">{sos.message || 'Check-in requested'}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                  {sos.locationLabel && <span>Location: {sos.locationLabel}</span>}
                  {sos.latitude != null && sos.longitude != null && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${sos.latitude}&mlon=${sos.longitude}#map=16/${sos.latitude}/${sos.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline"
                    >
                      <span>Open Map Pin</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </AlertBanner>
            ))}
          </div>
        )}

        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-[var(--color-navy)] flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Your Caretaker Connection &amp; Consent Scope</span>
            </strong>
            <div className="flex flex-wrap gap-1.5">
              <StatusBadge
                tone={patient.permissions.includes('HEALTH_SUMMARY') ? 'success' : 'neutral'}
                label={patient.permissions.includes('HEALTH_SUMMARY') ? 'Health Summary: Permitted' : 'Health Summary: Restricted'}
              />
              <StatusBadge
                tone={patient.permissions.includes('SOS_ALERTS') ? 'success' : 'neutral'}
                label={patient.permissions.includes('SOS_ALERTS') ? 'SOS Alerts: Permitted' : 'SOS Alerts: Restricted'}
              />
            </div>
          </div>
          <p className="m-0 text-[var(--color-ink-muted)]">
            Assigned Caretaker: <strong className="text-[var(--color-navy)]">{patient.caretakerName || 'Verified Caretaker'}</strong>
            {patient.caretakerPhone ? ` · Phone: ${patient.caretakerPhone}` : ''}
            {patient.caretakerEmail ? ` · ${patient.caretakerEmail}` : ''}
            {patient.safeguardingNotes ? ` · Instruction: ${patient.safeguardingNotes}` : ''}
          </p>
        </div>

        <dl className="m-0 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1">
            <dt className="text-xs font-medium text-[var(--color-ink-muted)]">Patient Contact &amp; Age</dt>
            <dd className="m-0 font-semibold text-[var(--color-navy)]">
              {patient.patientPhone && patient.patientPhone !== 'Not shared' ? (
                <a href={`tel:${patient.patientPhone}`} className="inline-flex items-center gap-1 text-[var(--color-primary)] hover:underline">
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="font-mono-tabular">{patient.patientPhone}</span>
                </a>
              ) : (
                'Not shared'
              )}
              {patient.age != null ? ` · ${patient.age} yrs` : ''}
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1">
            <dt className="text-xs font-medium text-[var(--color-ink-muted)]">Blood Group</dt>
            <dd className="m-0 font-semibold text-[var(--color-navy)]">{patient.bloodGroup}</dd>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1 sm:col-span-2 lg:col-span-1">
            <dt className="text-xs font-medium text-[var(--color-ink-muted)]">Latest Recommended Specialist</dt>
            <dd className="m-0 font-semibold text-[var(--color-navy)]">{patient.latestSpecialist}</dd>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1 sm:col-span-2 lg:col-span-1">
            <dt className="text-xs font-medium text-[var(--color-ink-muted)]">Shared Allergies</dt>
            <dd className="m-0 text-[var(--color-navy)]">{patient.allergies}</dd>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1 sm:col-span-2">
            <dt className="text-xs font-medium text-[var(--color-ink-muted)]">Chronic Conditions</dt>
            <dd className="m-0 text-[var(--color-navy)]">{patient.chronicConditions || 'None recorded'}</dd>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1 sm:col-span-2 lg:col-span-3">
            <dt className="text-xs font-medium text-[var(--color-ink-muted)]">Emergency Caregiver Notes</dt>
            <dd className="m-0 text-[var(--color-navy)]">{patient.emergencyNotes}</dd>
          </div>
        </dl>
      </div>

      <ClinicalDisclaimer />
    </div>
  );
}

export function CaretakerInvitationsPage() {
  const { token } = useAuth();
  const { refreshNotifications } = useNotifications();
  const [invitations, setInvitations] = useState<PortalInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<number | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    setError(null);
    smartcareApi
      .listPortalInvitations(token)
      .then(setInvitations)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to check caretaker invitations.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  async function respond(invId: number, status: 'ACCEPTED' | 'DECLINED') {
    if (!token) return;
    setRespondingId(invId);
    setFeedback(null);
    setError(null);
    try {
      const updated = await smartcareApi.respondPortalInvitation(invId, status, token);
      setInvitations((prev) => prev.map((i) => (i.id === invId ? updated : i)));
      setFeedback(status === 'ACCEPTED' ? 'Invitation accepted. Patient care summary is now unlocked.' : 'Invitation declined.');
      void refreshNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update invitation status.');
    } finally {
      setRespondingId(null);
    }
  }

  return (
    <div className="space-y-6 w-full">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">
          Caretaker Invitations
        </h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Accept or decline invitations from patients seeking caretaker support.
        </p>
      </div>

      {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}
      {feedback && <AlertBanner tone="success">{feedback}</AlertBanner>}

      {loading ? (
        <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">Checking invitations...</div>
      ) : invitations.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="No Invitations Found"
          description="When a patient enters your email address on their Caretakers page, their request appears right here for your approval."
          actionLabel="Return to Caretaker Workspace"
          actionTo="/caretaker/dashboard"
        />
      ) : (
        <div className="space-y-3">
          {invitations.map((inv) => (
            <article key={inv.id} className="sc-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-[var(--color-navy)] m-0">{inv.patientName}</h2>
                  <StatusBadge
                    tone={inv.status === 'ACCEPTED' ? 'success' : inv.status === 'PENDING' ? 'warning' : 'neutral'}
                    label={inv.status}
                  />
                </div>
                <p className="text-xs text-[var(--color-ink-muted)] m-0 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3 w-3 text-[var(--color-primary)]" aria-hidden="true" />
                    {inv.patientEmail}
                  </span>
                  <span>&middot; Relationship: {inv.relationship}</span>
                  {inv.caretakerPhone && <span>&middot; Your Phone: {inv.caretakerPhone}</span>}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {inv.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-navy)]"
                    >
                      Includes: {perm.replace('_', ' ')}
                    </span>
                  ))}
                </div>
                {inv.safeguardingNotes && (
                  <p className="text-xs text-[var(--color-ink)] m-0 pt-0.5">Instruction: {inv.safeguardingNotes}</p>
                )}
              </div>

              {inv.status === 'PENDING' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={respondingId === inv.id}
                    onClick={() => void respond(inv.id, 'ACCEPTED')}
                    className="sc-btn-primary inline-flex items-center gap-1.5 text-xs"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{respondingId === inv.id ? 'Updating...' : 'Accept'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={respondingId === inv.id}
                    onClick={() => void respond(inv.id, 'DECLINED')}
                    className="sc-btn-secondary inline-flex items-center gap-1.5 text-xs"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Decline</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function CaretakerSettingsPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  return <SettingsPage onAnnounce={onAnnounce} />;
}
