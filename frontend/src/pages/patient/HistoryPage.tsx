import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, FileText } from 'lucide-react';
import { smartcareApi, SymptomHistoryItem } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { loadSavedReports } from '../../lib/storage';
import { AlertBanner, ClinicalDisclaimer, EmptyState, StatusBadge } from '../../components/ui/UiPrimitives';

export function HistoryPage() {
  const { user, token } = useAuth();
  const [assessments, setAssessments] = useState<SymptomHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const savedReports = loadSavedReports(user?.id);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    smartcareApi
      .getSymptomHistory(token)
      .then(setAssessments)
      .catch(() => setError('Unable to load your saved assessment history right now.'))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Assessment History</h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Review dates, preliminary specialist categories, and saved lab report explanations.
        </p>
      </div>

      {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

      <section aria-labelledby="symptom-hist-heading" className="space-y-3">
        <h2 id="symptom-hist-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
          Previous Symptom Assessments ({assessments.length})
        </h2>
        {loading ? (
          <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">Loading assessments...</div>
        ) : assessments.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No recorded assessments"
            description="Complete a guided symptom check to keep a chronological reference of past visits."
            actionLabel="Start Symptom Check"
            actionTo="/symptom-check"
          />
        ) : (
          <div className="space-y-3">
            {assessments.map((item) => (
              <article key={item.id} className="sc-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--color-navy)]">{item.recommendedSpecialist}</span>
                    <StatusBadge
                      tone={item.urgency === 'URGENT' ? 'danger' : item.urgency === 'MODERATE' ? 'warning' : 'info'}
                      label={item.urgency}
                    />
                    <span className="text-xs font-mono-tabular text-[var(--color-ink-subtle)]">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--color-ink-muted)] truncate m-0">
                    {item.symptoms || 'Summary recorded'} &middot; Severity {item.severity}
                  </p>
                </div>
                <Link to={`/assessment/${item.id}`} className="sc-btn-secondary shrink-0 inline-flex items-center text-xs">
                  Open Result
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="report-hist-heading" className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="report-hist-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
            Session Lab Report Explanations ({savedReports.length})
          </h2>
          <Link to="/reports" className="text-sm font-medium text-[var(--color-primary)] hover:underline">
            Analyze New Report
          </Link>
        </div>

        {savedReports.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No lab report explanations saved in this browser"
            description="Analyze a blood panel on the Lab Reports page to review biomarkers in plain language."
            actionLabel="Open Lab Reports"
            actionTo="/reports"
          />
        ) : (
          <div className="space-y-2.5">
            {savedReports.map((item) => (
              <article key={item.id} className="sc-card p-4 flex items-center justify-between gap-3">
                <div>
                  <strong className="text-sm font-semibold text-[var(--color-navy)]">{item.report.filename}</strong>
                  <p className="text-xs text-[var(--color-ink-muted)] m-0">
                    {item.report.abnormal_count} marker(s) flagged &middot; Follow-up: {item.report.recommended_specialist}
                  </p>
                </div>
                <Link to="/reports" className="sc-btn-secondary text-xs">
                  Open in Lab Analyzer
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      <ClinicalDisclaimer />
    </div>
  );
}
