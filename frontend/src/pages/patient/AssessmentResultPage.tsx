import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, MapPin, Send, Stethoscope } from 'lucide-react';
import { NearbyDoctorItem, resolveApiUrl, smartcareApi, SymptomAnalysisResponse, SymptomHistoryItem } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { AlertBanner, ClinicalDisclaimer, EmergencyBanner, EmptyState, StatusBadge } from '../../components/ui/UiPrimitives';
import { AiWorkingIndicator } from '../../components/ui/WorkingStatus';

interface AssessmentRouteState {
  aiResult?: SymptomAnalysisResponse;
  historyNotice?: string;
  reported?: {
    mainSymptom?: string;
    symptomsDetail?: string;
    age?: number;
    duration?: string;
    onset?: string;
    frequency?: string;
    severity?: string;
  };
}

export function AssessmentResultPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { token, user } = useAuth();
  const { refreshNotifications } = useNotifications();
  const state = (location.state as AssessmentRouteState | null) ?? null;

  const [historyRecord, setHistoryRecord] = useState<SymptomHistoryItem | null>(null);
  const [loading, setLoading] = useState(!state?.aiResult);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [sharingDoc, setSharingDoc] = useState(false);
  const [sharedDocMsg, setSharedDocMsg] = useState<string | null>(null);
  const [sharedDocErr, setSharedDocErr] = useState<string | null>(null);
  const [nearbyDoctors, setNearbyDoctors] = useState<NearbyDoctorItem[]>([]);
  const [selectedDoctorIndex, setSelectedDoctorIndex] = useState(0);
  const [detectingDoctors, setDetectingDoctors] = useState(false);
  const [locationLabel, setLocationLabel] = useState('');

  useEffect(() => {
    if (state?.aiResult || !token || !id || id === 'preview') {
      setLoading(false);
      return;
    }
    let active = true;
    smartcareApi
      .getSymptomHistory(token)
      .then((items) => {
        if (!active) return;
        const found = items.find((i) => String(i.id) === id) ?? null;
        setHistoryRecord(found);
      })
      .catch((err) => {
        if (active) setLoadErr(err instanceof Error ? err.message : 'Unable to retrieve saved assessment.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, token, state?.aiResult]);

  const ai = state?.aiResult;
  const specialist = ai?.recommended_specialist ?? historyRecord?.recommendedSpecialist ?? '';
  const urgency = ai?.urgency ?? historyRecord?.urgency ?? 'MODERATE';
  const reportedSymptoms = state?.reported?.symptomsDetail || state?.reported?.mainSymptom || historyRecord?.symptoms || '—';
  const reportedSeverity = state?.reported?.severity ?? historyRecord?.severity ?? 'MODERATE';
  const reportedDuration = state?.reported?.duration ?? historyRecord?.duration ?? 'Not specified';
  const categories = ai?.possible_categories ?? (historyRecord?.possibleCategories ? historyRecord.possibleCategories.split('; ') : []);
  const guidanceSteps =
    ai?.guidance_steps ??
    (historyRecord?.guidanceSummary ? [historyRecord.guidanceSummary] : []);
  const redFlag = ai?.red_flag_warning ?? null;

  useEffect(() => {
    if (loading || !specialist || specialist === '—') return;
    let active = true;
    setDetectingDoctors(true);

    async function loadClosestDoctors() {
      let lat: number | undefined;
      let lng: number | undefined;
      let areaLabel = '';

      try {
        const stored = localStorage.getItem('smartcare_last_location');
        if (stored) {
          const parsed = JSON.parse(stored) as { lat?: number; lng?: number; label?: string };
          if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
            lat = parsed.lat;
            lng = parsed.lng;
            areaLabel = parsed.label || '';
          }
        }
      } catch {
        // Ignore storage error
      }

      if (lat === undefined || lng === undefined) {
        try {
          const ip = await smartcareApi.geolocateLiveIp();
          if (!ip.needsManualLocation) {
            lat = ip.lat;
            lng = ip.lng;
            areaLabel = ip.label;
          }
        } catch {
          // Proceed without coords
        }
      }

      if (active && areaLabel) setLocationLabel(areaLabel);

      try {
        const list = await smartcareApi.listNearbyDoctors({
          lat,
          lng,
          specialty: specialist,
          radiusKm: 40,
        });
        if (active) {
          setNearbyDoctors(list);
          setSelectedDoctorIndex(0);
        }
      } catch {
        // Non-fatal fallback
      } finally {
        if (active) setDetectingDoctors(false);
      }
    }

    void loadClosestDoctors();
    return () => {
      active = false;
    };
  }, [loading, specialist]);

  if (loading) {
    return <div className="sc-card p-8 text-sm text-[var(--color-ink-muted)]">Loading assessment record...</div>;
  }

  if (!state?.aiResult && !historyRecord) {
    return (
      <EmptyState
        icon={Stethoscope}
        title="Assessment Not Found"
        description={loadErr || 'This symptom assessment could not be loaded. Start a new assessment or check your saved history.'}
        actionLabel="Start Symptom Check"
        actionTo="/symptom-check"
      />
    );
  }

  const targetDoctor = nearbyDoctors[selectedDoctorIndex] ?? null;

  async function handleShareWithDoctor() {
    if (!token || !user) return;
    setSharingDoc(true);
    setSharedDocErr(null);
    setSharedDocMsg(null);
    try {
      const saved = await smartcareApi.createDoctorConsultation(
        {
          doctorEmail: targetDoctor?.doctorEmail || '',
          patientEmail: user.email,
          patientName: user.fullName,
          age: state?.reported?.age ?? historyRecord?.age ?? undefined,
          chiefComplaint: state?.reported?.mainSymptom || reportedSymptoms.slice(0, 120),
          symptomsSummary: `Reported: ${reportedSymptoms} (${reportedDuration}, severity ${reportedSeverity})`,
          urgency,
          targetSpecialty: targetDoctor?.specialty || specialist,
          targetHospital: targetDoctor?.affiliatedHospital || '',
          patientCity: locationLabel,
          distanceKm: targetDoctor?.distanceKm ?? undefined,
        },
        token
      );
      const docLabel = targetDoctor
        ? `${targetDoctor.fullName} (${targetDoctor.affiliatedHospital}${targetDoctor.distanceKm != null ? `, ${targetDoctor.distanceKm} km away` : ''})`
        : saved.targetHospital || specialist;
      setSharedDocMsg(`Dispatched intake brief to ${docLabel}.`);
      void refreshNotifications();
    } catch (err) {
      setSharedDocErr(err instanceof Error ? err.message : 'Unable to send intake to Doctor Queue.');
    } finally {
      setSharingDoc(false);
    }
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/history" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Assessment History</span>
        </Link>
        <Link to="/dashboard" className="text-sm font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]">
          Back to Dashboard
        </Link>
      </div>

      {state?.historyNotice && <AlertBanner tone="warning">{state.historyNotice}</AlertBanner>}
      {redFlag && <EmergencyBanner message={redFlag} />}

      {/* 1. Assessment Summary Header */}
      <section className="sc-card p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary)]">
              Preliminary AI Navigation Summary
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
              <Stethoscope className="h-6 w-6 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
              <span>{specialist}</span>
            </h1>
          </div>
          <StatusBadge
            tone={urgency === 'URGENT' ? 'danger' : urgency === 'MODERATE' ? 'warning' : 'info'}
            label={`Preliminary Urgency: ${urgency}`}
          />
        </div>

        {/* Distinguish Reported vs AI-Inferred */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-2">
            <span className="inline-block rounded bg-white border border-[var(--color-border)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-navy)]">
              Symptoms You Reported
            </span>
            <p className="text-sm text-[var(--color-ink)] m-0">{reportedSymptoms}</p>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              Severity: <strong>{reportedSeverity}</strong> · Duration: <strong>{reportedDuration}</strong>
            </p>
          </div>

          <div className="rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]/55 p-4 space-y-2">
            <span className="inline-block rounded bg-white border border-[var(--color-primary-border)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-primary)]">
              Preliminary Guidance (Not a Diagnosis)
            </span>
            {categories.length > 0 ? (
              <ul className="m-0 list-disc space-y-1 pl-5 text-sm text-[var(--color-ink)]">
                {categories.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--color-ink-muted)] m-0">
                Suggested specialist category: {specialist}.
              </p>
            )}
          </div>
        </div>

        <AlertBanner tone="warning" title="Important Limitations">
          SmartCare guidance is generated automatically from limited symptom descriptions. A lower urgency label does not guarantee the absence of medical conditions — always consult a qualified clinician for evaluation.
        </AlertBanner>

        {guidanceSteps.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--color-navy)] m-0">Recommended Next Steps</h2>
            <ul className="m-0 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-ink)]">
              {guidanceSteps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        )}

        <AiWorkingIndicator
          active={detectingDoctors || sharingDoc}
          label={sharingDoc ? 'Dispatching triage brief to nearby specialist...' : `Matching nearest ${specialist} around ${locationLabel || 'your area'}...`}
          detail="Sorting nearby specialists by specialty fit and distance."
          completedText={`Preliminary ${specialist} review (${urgency} urgency): ${guidanceSteps[0] || reportedSymptoms}`}
        />

        {user?.role === 'PATIENT' && nearbyDoctors.length > 0 && (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-navy)] flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Nearby Matching Specialist Routing</span>
              </span>
              {locationLabel && <span className="text-xs text-[var(--color-ink-muted)]">Area: {locationLabel}</span>}
            </div>
            <label htmlFor="nearby-doctor-target" className="sr-only">
              Select nearby doctor to receive symptom brief
            </label>
            <select
              id="nearby-doctor-target"
              value={selectedDoctorIndex}
              onChange={(e) => setSelectedDoctorIndex(Number(e.target.value))}
              className="sc-input text-sm bg-white"
            >
              {nearbyDoctors.map((doc, idx) => (
                <option key={`${doc.doctorEmail}-${doc.fullName}-${idx}`} value={idx}>
                  {doc.fullName} — {doc.specialty} · {doc.affiliatedHospital}
                  {doc.distanceKm != null ? ` (${doc.distanceKm} km away)` : doc.city ? ` (${doc.city})` : ''}
                </option>
              ))}
            </select>
            {targetDoctor && (
              <div className="flex items-center gap-3 text-xs text-[var(--color-ink-muted)]">
                {targetDoctor.imageUrl && (
                  <img
                    src={resolveApiUrl(targetDoctor.imageUrl)}
                    alt={`${targetDoctor.fullName} portrait`}
                    className="h-9 w-9 rounded-full border border-[var(--color-border)] object-cover"
                  />
                )}
                <span>
                  {targetDoctor.qualification} · {targetDoctor.teleconsultAvailable ? 'Teleconsult + Clinic' : 'In-person clinic queue'} · ₹{targetDoctor.feeInr}
                </span>
              </div>
            )}
          </div>
        )}

        {sharedDocErr && <AlertBanner tone="danger" role="alert">{sharedDocErr}</AlertBanner>}
        {sharedDocMsg && (
          <AlertBanner tone="success">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{sharedDocMsg}</span>
            </span>
          </AlertBanner>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
          <div className="flex flex-wrap gap-2.5">
            <Link
              to={`/find-care?specialty=${encodeURIComponent(specialist)}`}
              className="sc-btn-primary inline-flex items-center gap-2 text-sm"
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span>Find {specialist}s Nearby</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {user?.role === 'PATIENT' && (
              <button
                type="button"
                onClick={() => void handleShareWithDoctor()}
                disabled={sharingDoc || Boolean(sharedDocMsg)}
                className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{sharingDoc ? 'Sending...' : sharedDocMsg ? 'Sent to Doctor Queue' : 'Send Brief to Doctor Queue'}</span>
              </button>
            )}
          </div>
          <Link to="/symptom-check" className="sc-btn-secondary inline-flex items-center text-sm">
            Start Another Assessment
          </Link>
        </div>
      </section>

      <ClinicalDisclaimer text={ai?.disclaimer} />
    </div>
  );
}
