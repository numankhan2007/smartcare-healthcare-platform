import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, BellRing, Building2, HeartHandshake, History, UserCircle2, Utensils } from 'lucide-react';
import { Caregiver, DietSummary, PatientMedicalProfile, smartcareApi, SosAlert, SymptomHistoryItem } from '../../lib/api';
import { estimateCalorieTargetFromProfile } from '../../lib/storage';
import { useAuth } from '../../context/AuthContext';
import { AlertBanner, ClinicalDisclaimer, EmptyState } from '../../components/ui/UiPrimitives';

function localTodayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function PatientDashboardPage() {
  const { user, token } = useAuth();
  const [assessments, setAssessments] = useState<SymptomHistoryItem[]>([]);
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [alerts, setAlerts] = useState<SosAlert[]>([]);
  const [profile, setProfile] = useState<PatientMedicalProfile | null>(null);
  const [dietSummary, setDietSummary] = useState<DietSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const today = localTodayIso();

    Promise.allSettled([
      smartcareApi.getSymptomHistory(token),
      smartcareApi.listCaregivers(token),
      smartcareApi.listSosAlerts(token),
      smartcareApi.getMedicalProfile(token),
    ]).then(([aRes, cRes, sRes, pRes]) => {
      if (!active) return;
      if (aRes.status === 'fulfilled') setAssessments(aRes.value);
      if (cRes.status === 'fulfilled') setCaregivers(cRes.value);
      if (sRes.status === 'fulfilled') setAlerts(sRes.value);
      const prof = pRes.status === 'fulfilled' ? pRes.value : null;
      if (prof) setProfile(prof);

      const targetKcal = estimateCalorieTargetFromProfile(prof ?? {}) ?? 2000;
      smartcareApi
        .getDietSummary(today, targetKcal, token)
        .then((sum) => {
          if (active) setDietSummary(sum);
        })
        .catch(() => {});

      const allFailed = [aRes, cRes, sRes, pRes].every((r) => r.status === 'rejected');
      if (allFailed) {
        setLoadError('Some health dashboard records could not be loaded right now. Please try refreshing.');
      } else if (token) {
        const hist = aRes.status === 'fulfilled' ? aRes.value : [];
        const snapshotPayload: {
          bloodGroup?: string;
          allergies?: string;
          emergencyNotes?: string;
          latestSpecialist?: string;
          activeSos?: unknown[];
        } = {
          bloodGroup: prof?.bloodGroup || undefined,
          allergies: prof?.allergies || undefined,
          emergencyNotes: prof?.emergencyNotes || undefined,
          latestSpecialist: hist[0]?.recommendedSpecialist || undefined,
        };
        if (sRes.status === 'fulfilled') {
          snapshotPayload.activeSos = sRes.value
            .filter((a) => a.status === 'ACTIVE')
            .map((x) => ({ message: x.message, locationLabel: x.locationLabel, triggeredAt: x.triggeredAt }));
        }
        void smartcareApi.syncPatientSnapshot(snapshotPayload, token).catch(() => {});
      }
    });

    return () => {
      active = false;
    };
  }, [token]);

  const activeAlerts = alerts.filter((a) => a.status === 'ACTIVE');

  return (
    <div className="space-y-7">
      {/* A. Greeting */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">
          Welcome, {user?.fullName ?? 'Patient'}
        </h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Start a symptom check, search nearby healthcare providers, or review your recorded support information.
        </p>
      </div>

      {loadError && <AlertBanner tone="warning">{loadError}</AlertBanner>}

      {/* F. Relevant Notifications (Only shown when real active alert or incomplete profile exists) */}
      {activeAlerts.length > 0 && (
        <AlertBanner tone="danger" title={`${activeAlerts.length} Active SOS Check-In Alert(s)`}>
          You have an unresolved SOS notification.{' '}
          <Link to="/caretakers" className="font-semibold underline">
            Open Caretakers &amp; SOS
          </Link>
        </AlertBanner>
      )}

      {/* B. Two Primary Actions */}
      <section aria-label="Main actions" className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/symptom-check"
          className="sc-card p-6 flex items-center justify-between gap-4 no-underline border-[var(--color-primary-border)] hover:border-[var(--color-primary)] transition-colors"
        >
          <div className="space-y-1">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0 pt-1">Check Symptoms</h2>
            <p className="text-sm text-[var(--color-ink-muted)] m-0">
              Complete a step-by-step assessment to see preliminary guidance.
            </p>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
        </Link>

        <Link
          to="/find-care"
          className="sc-card p-6 flex items-center justify-between gap-4 no-underline hover:border-[var(--color-primary)] transition-colors"
        >
          <div className="space-y-1">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0 pt-1">Find Hospitals</h2>
            <p className="text-sm text-[var(--color-ink-muted)] m-0">
              Locate hospitals and specialists by distance, department, and city.
            </p>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
        </Link>
      </section>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* C. Recent Assessments */}
        <section aria-labelledby="recent-heading" className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="recent-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
              Recent Assessments
            </h2>
            {assessments.length > 0 && (
              <Link to="/history" className="inline-flex items-center gap-1 text-sm font-medium text-[var(--color-primary)] hover:underline">
                <History className="h-4 w-4" aria-hidden="true" />
                <span>View all</span>
              </Link>
            )}
          </div>

          {assessments.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No symptom assessments recorded yet"
              description="Once you complete a guided symptom check, your past summaries will appear here."
              actionLabel="Start Symptom Check"
              actionTo="/symptom-check"
            />
          ) : (
            <ul className="m-0 list-none space-y-3 p-0">
              {assessments.slice(0, 3).map((item) => (
                <li key={item.id} className="sc-card p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <strong className="text-sm font-semibold text-[var(--color-navy)]">{item.recommendedSpecialist}</strong>
                      <span className="rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-xs font-medium text-[var(--color-navy)]">
                        {item.urgency}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-ink-muted)] truncate m-0">{item.symptoms}</p>
                  </div>
                  <Link
                    to={`/assessment/${item.id}`}
                    className="shrink-0 text-sm font-medium text-[var(--color-primary)] hover:underline"
                  >
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* D & E. Caretaker Assistance + Recorded Health Summary */}
        <div className="lg:col-span-5 space-y-4">
          <section aria-labelledby="caretaker-shortcut-heading" className="sc-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 id="caretaker-shortcut-heading" className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                <HeartHandshake className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Caretaker Assistance</span>
              </h2>
              <span className="font-mono-tabular text-xs font-medium text-[var(--color-ink-muted)]">
                {caregivers.length} linked
              </span>
            </div>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              {caregivers.length > 0
                ? `Primary contact: ${caregivers[0].fullName} (${caregivers[0].relationship}).`
                : 'No trusted caretakers added yet.'}
            </p>
            <div className="flex gap-2">
              <Link to="/caretakers" className="sc-btn-secondary text-xs inline-flex items-center">
                Manage Caretakers
              </Link>
              <Link to="/caretakers?sos=1" className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-[var(--sc-danger-border)] bg-[var(--color-danger-soft)] px-3 text-xs font-medium text-[var(--color-danger)]">
                <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                <span>SOS Panel</span>
              </Link>
            </div>
          </section>

          <section aria-labelledby="summary-heading" className="sc-card p-5 space-y-3">
            <h2 id="summary-heading" className="text-base font-semibold text-[var(--color-navy)] m-0">
              Recorded Health Summary
            </h2>
            <dl className="m-0 space-y-2 text-sm">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
                <dt className="text-[var(--color-ink-muted)] flex items-center gap-1.5">
                  <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Profile Blood Group</span>
                </dt>
                <dd className="m-0 font-medium text-[var(--color-navy)] font-mono-tabular">
                  {profile?.bloodGroup || 'Not recorded'}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
                <dt className="text-[var(--color-ink-muted)]">Recorded Allergies</dt>
                <dd className="m-0 font-medium text-[var(--color-navy)] max-w-[160px] truncate">
                  {profile?.allergies || 'None listed'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--color-ink-muted)] flex items-center gap-1.5">
                  <Utensils className="h-4 w-4" aria-hidden="true" />
                  <span>Today&apos;s Meals</span>
                </dt>
                <dd className="m-0 font-medium text-[var(--color-navy)] font-mono-tabular">
                  {dietSummary ? `${dietSummary.mealCount} (${dietSummary.totalCalories} kcal)` : 'Not loaded'}
                </dd>
              </div>
            </dl>
            <div className="flex gap-3 pt-1 text-xs">
              <Link to="/profile" className="text-[var(--color-primary)] font-medium hover:underline">
                Edit Profile
              </Link>
              <Link to="/health-tracking" className="text-[var(--color-primary)] font-medium hover:underline">
                Open Health Tracking
              </Link>
            </div>
          </section>
        </div>
      </div>

      <ClinicalDisclaimer />
    </div>
  );
}
