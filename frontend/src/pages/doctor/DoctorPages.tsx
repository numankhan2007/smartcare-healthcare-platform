import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ImagePlus,
  LocateFixed,
  Plus,
  Sparkles,
  Stethoscope,
  Trash2,
  UserCheck,
  Video,
} from 'lucide-react';
import {
  DoctorConsultationItem,
  DoctorPracticeProfile,
  DoctorScheduleSlot,
  resolveApiUrl,
  smartcareApi,
} from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { AlertBanner, EmptyState, StatusBadge } from '../../components/ui/UiPrimitives';
import { CustomChipAdder } from '../../components/ui/CustomChipAdder';
import { AiWorkingIndicator } from '../../components/ui/WorkingStatus';

const SPECIALTY_OPTIONS = [
  'General Physician',
  'Neurologist',
  'Cardiologist',
  'Dermatologist',
  'Endocrinologist',
  'Orthopedist',
  'ENT Specialist',
  'Pulmonologist',
  'Gastroenterologist',
  'Psychiatrist',
];

const DAY_PRESETS = ['Mon - Wed', 'Thu - Sat', 'Mon - Fri', 'Saturday only', 'Daily OPD'];
const TIME_PRESETS = ['09:00 AM - 01:00 PM', '10:00 AM - 02:00 PM', '03:00 PM - 06:00 PM', '06:00 PM - 08:30 PM'];

function urgencyTone(urgency: string): 'danger' | 'warning' | 'info' | 'success' {
  const u = urgency.toUpperCase();
  if (u === 'URGENT' || u === 'EMERGENCY') return 'danger';
  if (u === 'HIGH') return 'warning';
  if (u === 'LOW') return 'success';
  return 'info';
}

function consultStatusLabel(status: DoctorConsultationItem['status']): string {
  switch (status) {
    case 'AWAITING_REVIEW':
      return 'Awaiting Review';
    case 'SCHEDULED':
      return 'Scheduled';
    case 'FOLLOW_UP':
      return 'Follow-Up';
    case 'COMPLETED':
      return 'Completed';
  }
}

export function DoctorDashboardPage() {
  const { user, token } = useAuth();
  const [profile, setProfile] = useState<DoctorPracticeProfile | null>(null);
  const [consultations, setConsultations] = useState<DoctorConsultationItem[]>([]);
  const [slots, setSlots] = useState<DoctorScheduleSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [briefingId, setBriefingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [briefExtras, setBriefExtras] = useState<Record<number, { keyRisks?: string[]; focusedQuestions?: string[] }>>({});

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    const loadWorkspace = (showSpinner: boolean) => {
      if (showSpinner) setLoading(true);
      setError(null);
      Promise.allSettled([
        smartcareApi.getDoctorProfile(token),
        smartcareApi.listDoctorConsultations(token),
        smartcareApi.listDoctorSlots(token),
      ])
        .then(([pRes, cRes, sRes]) => {
          if (!active) return;
          if (pRes.status === 'fulfilled') setProfile(pRes.value);
          if (cRes.status === 'fulfilled') setConsultations(cRes.value);
          if (sRes.status === 'fulfilled') setSlots(sRes.value);
          if (pRes.status === 'rejected' || cRes.status === 'rejected' || sRes.status === 'rejected') {
            setError('Unable to load all clinician workspace metrics right now.');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };

    loadWorkspace(true);
    const onRealtime = () => loadWorkspace(false);
    window.addEventListener('smartcare:realtime', onRealtime);
    return () => {
      active = false;
      window.removeEventListener('smartcare:realtime', onRealtime);
    };
  }, [token]);

  async function handleQuickBrief(item: DoctorConsultationItem) {
    if (!token) return;
    setBriefingId(item.id);
    setError(null);
    try {
      const res = await smartcareApi.generateDoctorTriageBrief(
        {
          consultationId: item.id,
          chiefComplaint: item.chiefComplaint,
          symptomsSummary: item.symptomsSummary,
          labFlagsSummary: item.labFlagsSummary,
          age: item.age,
        },
        token
      );
      setConsultations((prev) => prev.map((c) => (c.id === item.id ? { ...c, aiBrief: res.brief } : c)));
      setBriefExtras((prev) => ({
        ...prev,
        [item.id]: { keyRisks: res.keyRisks, focusedQuestions: res.focusedQuestions },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate AI pre-visit brief.');
    } finally {
      setBriefingId(null);
    }
  }

  const awaitingCount = consultations.filter((c) => c.status === 'AWAITING_REVIEW').length;
  const openSlotCount = slots.filter((s) => s.status === 'OPEN').length;
  const briefCount = consultations.filter((c) => Boolean(c.aiBrief)).length;

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary)] m-0">
            Clinician Workspace &middot; {profile?.specialty || 'Attending Physician'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">
            Welcome, {profile?.fullName || user?.fullName || 'Doctor'}
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)] m-0">
            {profile?.affiliatedHospital || 'SmartCare Clinical Network'}
            {profile?.registrationNo ? ` • Reg. ${profile.registrationNo}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link to="/doctor/consultations" className="sc-btn-primary inline-flex items-center gap-1.5 text-sm">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>Open Triage Queue</span>
          </Link>
          <Link to="/doctor/schedule" className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm">
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
            <span>Manage Availability</span>
          </Link>
        </div>
      </div>

      {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sc-card p-5 space-y-1">
          <span className="text-xs font-medium text-[var(--color-ink-muted)]">Awaiting Physician Review</span>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{awaitingCount}</p>
          <span className="text-xs text-[var(--color-primary)]">Patient intakes pending review</span>
        </div>

        <div className="sc-card p-5 space-y-1">
          <span className="text-xs font-medium text-[var(--color-ink-muted)]">Active Case Roster</span>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{consultations.length}</p>
          <span className="text-xs text-[var(--color-ink-muted)]">Shared symptom &amp; lab consultations</span>
        </div>

        <div className="sc-card p-5 space-y-1">
          <span className="text-xs font-medium text-[var(--color-ink-muted)]">Open Schedule Windows</span>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{openSlotCount}</p>
          <span className="text-xs text-[var(--color-success)]">
            {profile?.teleconsultAvailable ? 'OPD & Teleconsult active' : 'OPD slots active'}
          </span>
        </div>

        <div className="sc-card p-5 space-y-1">
          <span className="text-xs font-medium text-[var(--color-ink-muted)]">AI Pre-Visit Briefs</span>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{briefCount}</p>
          <span className="text-xs text-[var(--color-ink-muted)]">Intake &amp; biomarker condensations</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="sc-card p-6 space-y-4 lg:col-span-8" aria-labelledby="doc-queue-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="doc-queue-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
              Patient Triage &amp; Consultation Queue
            </h2>
            <Link to="/doctor/consultations" className="text-xs font-medium text-[var(--color-primary)] hover:underline">
              View All ({consultations.length})
            </Link>
          </div>

          {loading ? (
            <p className="text-sm text-[var(--color-ink-muted)] m-0">Loading consultation queue...</p>
          ) : consultations.length === 0 ? (
            <EmptyState
              icon={Stethoscope}
              title="No Pending Consultations"
              description="Patient triage summaries assigned to you will appear here."
            />
          ) : (
            <div className="space-y-3">
              {consultations.slice(0, 4).map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm text-[var(--color-navy)]">{item.patientName}</strong>
                      {item.age ? (
                        <span className="text-xs text-[var(--color-ink-muted)]">Age {item.age}</span>
                      ) : null}
                      <StatusBadge tone={urgencyTone(item.urgency)} label={`${item.urgency} PRIORITY`} />
                    </div>
                    <StatusBadge tone="neutral" label={consultStatusLabel(item.status)} />
                  </div>

                  <p className="text-sm font-medium text-[var(--color-navy)] m-0">{item.chiefComplaint}</p>
                  <p className="text-xs text-[var(--color-ink-muted)] m-0">{item.symptomsSummary}</p>

                  {item.labFlagsSummary && (
                    <p className="text-xs text-[var(--color-navy)] bg-white rounded-lg border border-[var(--color-border)] px-3 py-1.5 m-0">
                      <strong>Lab Highlights:</strong> {item.labFlagsSummary}
                    </p>
                  )}

                  {item.aiBrief ? (
                    <div className="rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]/50 px-3 py-2 text-xs text-[var(--color-navy)] space-y-1.5">
                      <div>
                        <strong className="inline-flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                          <span>AI Clinical Prep Brief:</span>
                        </strong>{' '}
                        {item.aiBrief}
                      </div>
                      {briefExtras[item.id]?.keyRisks?.length ? (
                        <p className="m-0 text-[11px] text-[var(--color-ink)]">
                          <strong>Key Risks:</strong> {briefExtras[item.id].keyRisks!.join('; ')}
                        </p>
                      ) : null}
                      {briefExtras[item.id]?.focusedQuestions?.length ? (
                        <p className="m-0 text-[11px] text-[var(--color-ink-muted)]">
                          <strong>Follow-Up Prompts:</strong> {briefExtras[item.id].focusedQuestions!.join(' · ')}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleQuickBrief(item)}
                      disabled={briefingId === item.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-primary-border)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-navy)] hover:bg-[var(--color-primary-soft)]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                      <span>{briefingId === item.id ? 'Summarizing...' : 'Generate AI Pre-Visit Brief'}</span>
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="sc-card p-6 space-y-4 lg:col-span-4" aria-labelledby="doc-slots-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="doc-slots-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
              Schedule Windows
            </h2>
            <Link to="/doctor/schedule" className="text-xs font-medium text-[var(--color-primary)] hover:underline">
              Edit Schedule
            </Link>
          </div>

          {slots.length === 0 ? (
            <p className="text-sm text-[var(--color-ink-muted)] m-0">No clinic hours published yet.</p>
          ) : (
            <ul className="m-0 list-none space-y-2.5 p-0">
              {slots.map((slot) => (
                <li
                  key={slot.id}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[var(--color-navy)]">{slot.dayLabel}</strong>
                    <StatusBadge tone={slot.status === 'OPEN' ? 'success' : 'warning'} label={slot.status} />
                  </div>
                  <p className="m-0 text-[var(--color-ink-muted)] font-mono-tabular">{slot.timeWindow}</p>
                  <p className="m-0 text-[var(--color-ink-subtle)] inline-flex items-center gap-1">
                    {slot.mode === 'Teleconsult' && <Video className="h-3 w-3 text-[var(--color-primary)]" aria-hidden="true" />}
                    <span>
                      {slot.mode} &middot; {slot.facilityName}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}

          <div className="rounded-lg border border-[var(--color-border)] bg-white p-3.5 text-xs text-[var(--color-ink-muted)] space-y-1">
            <strong className="text-[var(--color-navy)] flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
              <span>AI Clinical Boundary</span>
            </strong>
            <p className="m-0">
              AI pre-visit briefs summarize reported symptoms and abnormal biomarkers only. Final clinical diagnoses and prescriptions remain strictly clinician-authored.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

export function DoctorConsultationsPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token } = useAuth();
  const [items, setItems] = useState<DoctorConsultationItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [draftNotes, setDraftNotes] = useState<Record<number, string>>({});
  const [draftStatus, setDraftStatus] = useState<Record<number, DoctorConsultationItem['status']>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [briefingId, setBriefingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [briefExtras, setBriefExtras] = useState<Record<number, { keyRisks?: string[]; focusedQuestions?: string[] }>>({});

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    setError(null);
    smartcareApi
      .listDoctorConsultations(token)
      .then((list) => {
        setItems(list);
        const notesMap: Record<number, string> = {};
        const statusMap: Record<number, DoctorConsultationItem['status']> = {};
        list.forEach((c) => {
          notesMap[c.id] = c.doctorNotes;
          statusMap[c.id] = c.status;
        });
        setDraftNotes(notesMap);
        setDraftStatus(statusMap);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load consultation queue.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const filtered = useMemo(() => {
    if (!statusFilter) return items;
    return items.filter((i) => i.status === statusFilter);
  }, [items, statusFilter]);

  async function handleGenerateBrief(item: DoctorConsultationItem) {
    if (!token) return;
    setBriefingId(item.id);
    setNotice(null);
    setError(null);
    try {
      const res = await smartcareApi.generateDoctorTriageBrief(
        {
          consultationId: item.id,
          chiefComplaint: item.chiefComplaint,
          symptomsSummary: item.symptomsSummary,
          labFlagsSummary: item.labFlagsSummary,
          age: item.age,
        },
        token
      );
      setItems((prev) => prev.map((c) => (c.id === item.id ? { ...c, aiBrief: res.brief } : c)));
      setBriefExtras((prev) => ({
        ...prev,
        [item.id]: { keyRisks: res.keyRisks, focusedQuestions: res.focusedQuestions },
      }));
      onAnnounce(`Generated pre-visit AI brief for ${item.patientName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate AI clinical prep brief.');
    } finally {
      setBriefingId(null);
    }
  }

  async function handleSaveUpdate(id: number) {
    if (!token) return;
    setSavingId(id);
    setNotice(null);
    setError(null);
    try {
      const updated = await smartcareApi.updateDoctorConsultation(
        id,
        { status: draftStatus[id], doctorNotes: draftNotes[id] ?? '' },
        token
      );
      setItems((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setNotice(`Saved clinical notes and updated status for ${updated.patientName}.`);
      onAnnounce(`Saved consultation update for ${updated.patientName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save consultation status update.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Consultations &amp; Patient Triage</h1>
          <p className="text-sm text-[var(--color-ink-muted)] m-0">
            Review patient pre-visit intake notes, generate AI prep briefs, and record follow-up decisions.
          </p>
        </div>

        <select
          aria-label="Filter consultations by workflow status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sc-input sm:w-52 text-sm"
        >
          <option value="">All Statuses ({items.length})</option>
          <option value="AWAITING_REVIEW">Awaiting Review</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="FOLLOW_UP">Follow-Up</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>

      {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}
      {notice && <AlertBanner tone="success">{notice}</AlertBanner>}

      {loading ? (
        <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">Loading patient consultation queue...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No Consultations Match This Filter"
          description="Select All Statuses above to view every assigned case."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((item) => (
            <article key={item.id} className="sc-card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">
                    {item.patientName} {item.age ? `(${item.age} yrs)` : ''}
                  </h2>
                  <p className="text-xs text-[var(--color-ink-subtle)] m-0">{item.patientEmail}</p>
                  {(item.targetHospital || item.patientCity || item.distanceKm != null) && (
                    <p className="text-[11px] text-[var(--color-primary)] font-medium m-0 mt-0.5">
                      Routed{item.patientCity ? ` from ${item.patientCity}` : ''}
                      {item.targetHospital ? ` · ${item.targetHospital}` : ''}
                      {item.distanceKm != null ? ` (~${item.distanceKm} km)` : ''}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge tone={urgencyTone(item.urgency)} label={item.urgency} />
                  <StatusBadge tone="neutral" label={consultStatusLabel(item.status)} />
                </div>
              </div>

              <div className="space-y-1.5 text-sm">
                <p className="font-medium text-[var(--color-navy)] m-0">{item.chiefComplaint}</p>
                <p className="text-xs text-[var(--color-ink-muted)] m-0">{item.symptomsSummary}</p>
                {item.labFlagsSummary && (
                  <p className="text-xs rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] px-3 py-2 m-0 text-[var(--color-navy)]">
                    <strong>Biomarker Flags:</strong> {item.labFlagsSummary}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs text-[var(--color-navy)] inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                    <span>AI Clinical Prep Brief</span>
                  </strong>
                  <button
                    type="button"
                    onClick={() => void handleGenerateBrief(item)}
                    disabled={briefingId === item.id}
                    className="text-xs font-medium text-[var(--color-primary)] hover:underline"
                  >
                    {briefingId === item.id ? 'Generating...' : item.aiBrief ? 'Refresh Brief' : 'Generate Brief'}
                  </button>
                </div>
                <AiWorkingIndicator
                  active={briefingId === item.id}
                  label="Generating clinician triage summary..."
                  detail="Extracting chief complaint, risk signals, and intake questions."
                  completedText={item.aiBrief ? `Prep brief ready for ${item.patientName}: ${item.aiBrief.slice(0, 120)}` : undefined}
                />
                <p className="text-xs text-[var(--color-ink)] m-0">
                  {item.aiBrief || 'Click Generate Brief to condense intake symptoms and abnormal lab values into a 30-second prep note.'}
                </p>
                {briefExtras[item.id]?.keyRisks?.length ? (
                  <p className="text-[11px] text-[var(--color-navy)] m-0">
                    <strong>Key Risks:</strong> {briefExtras[item.id].keyRisks!.join('; ')}
                  </p>
                ) : null}
                {briefExtras[item.id]?.focusedQuestions?.length ? (
                  <p className="text-[11px] text-[var(--color-ink-muted)] m-0">
                    <strong>Focused Intake Questions:</strong> {briefExtras[item.id].focusedQuestions!.join(' · ')}
                  </p>
                ) : null}
              </div>

              <div className="space-y-3 border-t border-[var(--color-border)] pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor={`status-${item.id}`} className="block text-xs font-medium text-[var(--color-navy)]">
                      Workflow Status
                    </label>
                    <select
                      id={`status-${item.id}`}
                      value={draftStatus[item.id] ?? item.status}
                      onChange={(e) =>
                        setDraftStatus((prev) => ({
                          ...prev,
                          [item.id]: e.target.value as DoctorConsultationItem['status'],
                        }))
                      }
                      className="sc-input text-xs"
                    >
                      <option value="AWAITING_REVIEW">Awaiting Review</option>
                      <option value="SCHEDULED">Scheduled</option>
                      <option value="FOLLOW_UP">Follow-Up Needed</option>
                      <option value="COMPLETED">Completed</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor={`note-${item.id}`} className="block text-xs font-medium text-[var(--color-navy)]">
                    Clinician Assessment Notes
                  </label>
                  <textarea
                    id={`note-${item.id}`}
                    rows={2}
                    value={draftNotes[item.id] ?? ''}
                    onChange={(e) => setDraftNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Record physical exam plan, differential considerations, or follow-up instructions..."
                    className="sc-input text-xs"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveUpdate(item.id)}
                  disabled={savingId === item.id}
                  className="sc-btn-primary text-xs"
                >
                  {savingId === item.id ? 'Saving...' : 'Save Clinical Notes & Status'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function DoctorSchedulePage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token } = useAuth();
  const [slots, setSlots] = useState<DoctorScheduleSlot[]>([]);
  const [dayLabel, setDayLabel] = useState('Mon - Fri');
  const [timeWindow, setTimeWindow] = useState('10:00 AM - 02:00 PM');
  const [mode, setMode] = useState('In-Person');
  const [facilityName, setFacilityName] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setError(null);
    smartcareApi
      .listDoctorSlots(token)
      .then(setSlots)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load schedule slots.');
      });
  }, [token]);

  async function handleAddSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const created = await smartcareApi.createDoctorSlot(
        { dayLabel, timeWindow, mode, facilityName: facilityName || 'Affiliated Clinic', status: 'OPEN' },
        token
      );
      setSlots((prev) => [created, ...prev]);
      setFacilityName('');
      setNotice(`Added schedule window (${created.dayLabel}, ${created.timeWindow}).`);
      onAnnounce('Added schedule window.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish clinic availability slot.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusToggle(slot: DoctorScheduleSlot, nextStatus: 'OPEN' | 'FULL' | 'ON_LEAVE') {
    if (!token) return;
    setError(null);
    try {
      const updated = await smartcareApi.updateDoctorSlotStatus(slot.id, nextStatus, token);
      setSlots((prev) => prev.map((s) => (s.id === slot.id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update schedule status.');
    }
  }

  async function handleDelete(slotId: number) {
    if (!token) return;
    setError(null);
    try {
      await smartcareApi.deleteDoctorSlot(slotId, token);
      setSlots((prev) => prev.filter((s) => s.id !== slotId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete availability slot.');
    }
  }

  return (
    <div className="space-y-6 w-full">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Clinic &amp; Teleconsult Availability</h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Publish your consultation hours so patients see accurate OPD and video availability.
        </p>
      </div>

      {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}
      {notice && <AlertBanner tone="success">{notice}</AlertBanner>}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <form onSubmit={handleAddSlot} className="sc-card p-6 space-y-4 lg:col-span-5">
          <h2 className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
            <Plus className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <span>Add Availability Slot</span>
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="slot-day" className="block text-xs font-medium text-[var(--color-navy)]">
              Days *
            </label>
            <div className="flex flex-wrap gap-1.5 items-center">
              {DAY_PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDayLabel(d)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium border ${
                    dayLabel === d
                      ? 'bg-[var(--color-navy)] text-white border-[var(--color-navy)]'
                      : 'bg-white text-[var(--color-ink)] border-[var(--color-border)]'
                  }`}
                >
                  {d}
                </button>
              ))}
              <CustomChipAdder
                buttonLabel="Add your own"
                inputLabel="Custom day pattern"
                placeholder="e.g., Mon & Fri evenings"
                existingValues={DAY_PRESETS}
                onAdd={(val) => setDayLabel(val)}
              />
            </div>
            <input id="slot-day" required value={dayLabel} onChange={(e) => setDayLabel(e.target.value)} className="sc-input text-sm" />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="slot-time" className="block text-xs font-medium text-[var(--color-navy)]">
              Time Window *
            </label>
            <div className="flex flex-wrap gap-1.5 items-center">
              {TIME_PRESETS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTimeWindow(t)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium border ${
                    timeWindow === t
                      ? 'bg-[var(--color-navy)] text-white border-[var(--color-navy)]'
                      : 'bg-white text-[var(--color-ink)] border-[var(--color-border)]'
                  }`}
                >
                  {t}
                </button>
              ))}
              <CustomChipAdder
                buttonLabel="Add your own"
                inputLabel="Custom time window"
                placeholder="e.g., 04:30 PM - 07:30 PM"
                existingValues={TIME_PRESETS}
                onAdd={(val) => setTimeWindow(val)}
              />
            </div>
            <input id="slot-time" required value={timeWindow} onChange={(e) => setTimeWindow(e.target.value)} className="sc-input text-sm" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="slot-mode" className="block text-xs font-medium text-[var(--color-navy)]">
                Consultation Mode
              </label>
              <select id="slot-mode" value={mode} onChange={(e) => setMode(e.target.value)} className="sc-input text-sm">
                <option value="In-Person">In-Person OPD</option>
                <option value="Teleconsult">Video Teleconsult</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="slot-fac" className="block text-xs font-medium text-[var(--color-navy)]">
                Hospital / Clinic Name *
              </label>
              <input
                id="slot-fac"
                required
                value={facilityName}
                onChange={(e) => setFacilityName(e.target.value)}
                placeholder="Hospital OPD or Telehealth clinic"
                className="sc-input text-sm"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="sc-btn-primary w-full text-sm">
            {saving ? 'Publishing...' : 'Publish Slot'}
          </button>
        </form>

        <div className="space-y-3 lg:col-span-7">
          {slots.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No Schedule Windows Published"
              description="Add your clinic or teleconsultation hours using the form."
            />
          ) : (
            slots.map((slot) => (
              <div key={slot.id} className="sc-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-[var(--color-navy)] m-0">{slot.dayLabel}</h3>
                    <StatusBadge tone={slot.status === 'OPEN' ? 'success' : 'warning'} label={slot.status} />
                  </div>
                  <p className="text-sm font-mono-tabular text-[var(--color-ink)] m-0">{slot.timeWindow}</p>
                  <p className="text-xs text-[var(--color-ink-muted)] m-0">
                    {slot.mode} &middot; {slot.facilityName}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Status for ${slot.dayLabel}`}
                    value={slot.status}
                    onChange={(e) => void handleStatusToggle(slot, e.target.value as 'OPEN' | 'FULL' | 'ON_LEAVE')}
                    className="rounded-lg border border-[var(--input-border)] bg-white px-2.5 py-1.5 text-xs font-medium"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="FULL">FULL</option>
                    <option value="ON_LEAVE">ON LEAVE</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleDelete(slot.id)}
                    aria-label={`Delete slot ${slot.dayLabel}`}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 text-xs text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function DoctorProfilePage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { user, token } = useAuth();
  const [form, setForm] = useState<DoctorPracticeProfile>({
    doctorEmail: user?.email || '',
    fullName: user?.fullName || '',
    specialty: 'General Physician',
    qualification: 'MBBS, MD',
    registrationNo: '',
    affiliatedHospital: '',
    city: '',
    feeInr: 600,
    teleconsultAvailable: true,
    bio: '',
    updatedAt: '',
  });
  const [feeDraft, setFeeDraft] = useState('600');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [locatingClinic, setLocatingClinic] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const uploaded = await smartcareApi.uploadPortalMedia(file, token);
      setForm((prev) => ({ ...prev, imageUrl: uploaded.url }));
      setSavedMsg('Practice photo uploaded. Click Save Practice Profile to publish it publicly.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload doctor portrait.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleDetectClinicLocation() {
    setLocatingClinic(true);
    setError(null);
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          let resolvedCity = form.city;
          try {
            const place = await smartcareApi.reverseGeocodeCoords(lat, lng);
            resolvedCity = place.city || place.label || form.city;
          } catch {
            // Keep existing city text
          }
          setForm((prev) => ({ ...prev, latitude: lat, longitude: lng, city: resolvedCity }));
          setSavedMsg(`Clinic GPS coordinates set (${lat}, ${lng}). Save profile to enable nearby patient routing.`);
          setLocatingClinic(false);
        },
        async () => {
          if (form.city.trim().length >= 2) {
            try {
              const places = await smartcareApi.geocodeLocation(form.city.trim());
              if (places[0]) {
                setForm((prev) => ({ ...prev, latitude: places[0].lat, longitude: places[0].lng }));
                setSavedMsg(`Matched coordinates for "${form.city.trim()}" (${places[0].lat.toFixed(4)}, ${places[0].lng.toFixed(4)}).`);
                setLocatingClinic(false);
                return;
              }
            } catch {
              // Fall through
            }
          }
          setError('Unable to detect GPS coordinates automatically. Enter your Primary City above first or enable browser GPS.');
          setLocatingClinic(false);
        },
        { enableHighAccuracy: true, timeout: 9000 }
      );
      return;
    }
    setLocatingClinic(false);
  }

  useEffect(() => {
    if (!token) return;
    smartcareApi
      .getDoctorProfile(token)
      .then((loaded) => {
        setForm(loaded);
        setFeeDraft(String(loaded.feeInr ?? 600));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load practice profile.');
      });
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setSavedMsg(null);
    const parsedFee = feeDraft.trim() === '' ? 0 : Number(feeDraft);
    if (!Number.isFinite(parsedFee) || parsedFee < 0 || parsedFee > 20000) {
      setError('Consultation fee must be a valid amount between ₹0 and ₹20,000.');
      return;
    }
    setSaving(true);
    try {
      const saved = await smartcareApi.updateDoctorProfile(
        {
          fullName: form.fullName,
          specialty: form.specialty,
          qualification: form.qualification,
          registrationNo: form.registrationNo,
          affiliatedHospital: form.affiliatedHospital,
          city: form.city,
          feeInr: Math.round(parsedFee),
          teleconsultAvailable: form.teleconsultAvailable,
          bio: form.bio,
          imageUrl: form.imageUrl || '',
          latitude: form.latitude ?? null,
          longitude: form.longitude ?? null,
        },
        token
      );
      setForm(saved);
      setFeeDraft(String(saved.feeInr ?? parsedFee));
      setSavedMsg('Clinical directory profile updated cleanly.');
      onAnnounce('Clinical profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save doctor practice profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 w-full">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Doctor Practice Profile</h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Maintain your verified registration number, medical specialization, hospital affiliation, and fee details.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="sc-card p-6 sm:p-8 space-y-5 max-w-4xl">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="doc-name" className="block text-sm font-medium text-[var(--color-navy)]">
              Clinician Full Name *
            </label>
            <input
              id="doc-name"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="sc-input text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="doc-spec" className="block text-sm font-medium text-[var(--color-navy)]">
              Specialization *
            </label>
            <select
              id="doc-spec"
              value={form.specialty}
              onChange={(e) => setForm({ ...form, specialty: e.target.value })}
              className="sc-input text-sm"
            >
              {SPECIALTY_OPTIONS.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="doc-qual" className="block text-sm font-medium text-[var(--color-navy)]">
              Qualifications *
            </label>
            <input
              id="doc-qual"
              required
              value={form.qualification}
              onChange={(e) => setForm({ ...form, qualification: e.target.value })}
              className="sc-input text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="doc-reg" className="block text-sm font-medium text-[var(--color-navy)]">
              Medical Registration ID *
            </label>
            <input
              id="doc-reg"
              required
              value={form.registrationNo}
              onChange={(e) => setForm({ ...form, registrationNo: e.target.value })}
              className="sc-input text-sm font-mono-tabular"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="doc-hosp" className="block text-sm font-medium text-[var(--color-navy)]">
              Affiliated Hospital / Clinic *
            </label>
            <input
              id="doc-hosp"
              required
              value={form.affiliatedHospital}
              onChange={(e) => setForm({ ...form, affiliatedHospital: e.target.value })}
              className="sc-input text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="doc-city" className="block text-sm font-medium text-[var(--color-navy)]">
              Primary City / Region
            </label>
            <input
              id="doc-city"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="e.g., Mumbai, Delhi, Hyderabad"
              className="sc-input text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="doc-fee" className="block text-sm font-medium text-[var(--color-navy)]">
              Consultation Fee (INR)
            </label>
            <input
              id="doc-fee"
              type="number"
              min={0}
              max={20000}
              value={feeDraft}
              onChange={(e) => setFeeDraft(e.target.value)}
              className="sc-input text-sm font-mono-tabular"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-sm text-[var(--color-navy)] cursor-pointer">
              <input
                type="checkbox"
                checked={form.teleconsultAvailable}
                onChange={(e) => setForm({ ...form, teleconsultAvailable: e.target.checked })}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>Available for Online Teleconsultations</span>
            </label>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="doc-bio" className="block text-sm font-medium text-[var(--color-navy)]">
            Clinical Focus Summary
          </label>
          <textarea
            id="doc-bio"
            rows={3}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="sc-input text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
          <div className="space-y-2">
            <label htmlFor="doc-photo-upload" className="block text-sm font-medium text-[var(--color-navy)]">
              Practice Portrait / Clinic Photo (PNG, JPG, WEBP)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {form.imageUrl && (
                <img
                  src={resolveApiUrl(form.imageUrl)}
                  alt="Doctor practice preview"
                  className="h-14 w-14 rounded-full border border-[var(--color-border)] object-cover bg-white"
                />
              )}
              <label
                htmlFor="doc-photo-upload"
                className="sc-btn-secondary !min-h-[38px] cursor-pointer inline-flex items-center gap-1.5 text-xs"
              >
                <ImagePlus className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>{uploadingPhoto ? 'Uploading...' : form.imageUrl ? 'Replace Photo' : 'Upload Photo'}</span>
              </label>
              <input
                id="doc-photo-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handlePhotoUpload(e)}
                className="sr-only"
              />
            </div>
            <AiWorkingIndicator
              active={uploadingPhoto}
              label="Uploading doctor portrait..."
              completedText={form.imageUrl ? 'Photo ready for public directory display.' : undefined}
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-[var(--color-navy)]">
              Clinic Location Coordinates (for Nearby Patient Triage)
            </span>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              {form.latitude != null && form.longitude != null
                ? `Active coordinates: ${form.latitude.toFixed(4)}, ${form.longitude.toFixed(4)}`
                : 'No clinic coordinates set yet. Set coordinates so nearby symptom assessments route to you first.'}
            </p>
            <button
              type="button"
              onClick={() => void handleDetectClinicLocation()}
              disabled={locatingClinic}
              className="sc-btn-secondary !min-h-[38px] inline-flex items-center gap-1.5 text-xs"
            >
              <LocateFixed className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
              <span>{locatingClinic ? 'Detecting Coordinates...' : 'Use Live GPS / Match City'}</span>
            </button>
          </div>
        </div>

        {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

        {savedMsg && (
          <AlertBanner tone="success">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{savedMsg}</span>
            </span>
          </AlertBanner>
        )}

        <button type="submit" disabled={saving} className="sc-btn-primary inline-flex items-center gap-2 text-sm">
          <UserCheck className="h-4 w-4" aria-hidden="true" />
          <span>{saving ? 'Saving Profile...' : 'Save Practice Profile'}</span>
        </button>
      </form>
    </div>
  );
}
