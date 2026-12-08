import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, FileText, History, Upload } from 'lucide-react';
import { ReportAnalysisResponse, smartcareApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { loadSavedReports, saveAnalyzedReport, SavedLabReport } from '../lib/storage';
import { MedicalDisclaimer } from '../components/MedicalDisclaimer';

const SAMPLE_LAB_REPORT = `Complete Blood Count (CBC) & Lipid Profile
Hemoglobin: 10.8 g/dL
WBC: 7.4 x10^3/uL
Platelets: 240 x10^3/uL
Fasting Glucose: 112 mg/dL
HbA1c: 5.9 %
LDL Cholesterol: 142 mg/dL
HDL Cholesterol: 48 mg/dL
Triglycerides: 165 mg/dL
Vitamin D: 21 ng/mL`;

export function ReportsPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { user } = useAuth();
  const [reportText, setReportText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReportAnalysisResponse | null>(null);
  const [savedReports, setSavedReports] = useState<SavedLabReport[]>(() => loadSavedReports(user?.id));

  useEffect(() => {
    setSavedReports(loadSavedReports(user?.id));
  }, [user?.id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!selectedFile && reportText.trim().length < 5) {
      setError('Upload a lab report file (.txt, .csv, .pdf) or paste report text.');
      return;
    }

    setLoading(true);
    try {
      let res: ReportAnalysisResponse;
      if (selectedFile) {
        const fd = new FormData();
        fd.append('file', selectedFile);
        if (reportText.trim()) fd.append('report_text', reportText.trim());
        res = await smartcareApi.analyzeReportUpload(fd);
      } else {
        res = await smartcareApi.analyzeReportText(reportText.trim());
      }
      setResult(res);
      setSavedReports(saveAnalyzedReport(res, user?.id));
      onAnnounce(`Report explained. Found ${res.markers.length} clinical biomarkers.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze report.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
          Lab Translation
        </span>
        <h1 className="text-2xl font-semibold text-[var(--color-ink)] sm:text-4xl m-0">
          Medical Report Clarity
        </h1>
        <p className="mt-1 text-base leading-relaxed text-[var(--color-ink-muted)] max-w-[65ch] m-0">
          Upload a blood panel or paste clinical lab text to see plain-language biomarker explanations and terminology guides.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <form onSubmit={handleSubmit} className="sc-card p-6 sm:p-7 space-y-5 lg:col-span-5">
          <div className="space-y-2 rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--sc-slate-25)] p-4">
            <label htmlFor="report-file" className="block text-base font-medium text-[var(--color-ink)]">
              Upload report file (.txt, .csv, .pdf)
            </label>
            <input
              id="report-file"
              type="file"
              accept=".txt,.csv,.json,.pdf"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-[var(--color-ink-muted)] file:mr-3 file:min-h-10 file:rounded-lg file:border file:border-[var(--color-border-strong)] file:bg-white file:px-3.5 file:py-2 file:text-sm file:font-medium file:text-[var(--color-ink)]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="report-text" className="text-base font-medium text-[var(--color-ink)]">
                Or paste lab report text
              </label>
              <button
                type="button"
                onClick={() => {
                  setReportText(SAMPLE_LAB_REPORT);
                  setSelectedFile(null);
                }}
                className="text-sm font-medium text-[var(--color-primary)] hover:underline"
              >
                Load sample CBC &amp; Lipid report
              </button>
            </div>
            <textarea
              id="report-text"
              rows={7}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder="Paste lab values such as Hemoglobin: 11.5 g/dL, LDL: 140 mg/dL..."
              className="sc-input font-mono-tabular text-sm resize-y"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-xs text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="sc-btn-primary w-full inline-flex items-center justify-center gap-2">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{loading ? 'Simplifying report...' : 'Explain Medical Report'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {result ? (
            <section className="sc-card-gradient p-5 sm:p-6 space-y-5" aria-label="Simplified report analysis">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-[var(--color-ink)] m-0">{result.filename}</h2>
                </div>
                <span className="rounded-full bg-[var(--sc-slate-100)] px-3 py-1 text-xs font-medium text-[var(--color-ink)]">
                  Suggested Follow-up: {result.recommended_specialist}
                </span>
              </div>

              <p className="text-sm text-[var(--color-ink-secondary)] m-0">{result.summary}</p>

              {result.markers.length > 0 && (
                <div tabIndex={0} role="region" aria-labelledby="biomarkers-caption" className="sc-table-region rounded-xl border border-[var(--color-border)] bg-white">
                  <table className="sc-table sc-table--responsive text-left text-xs">
                    <caption id="biomarkers-caption" className="visually-hidden">
                      Extracted laboratory biomarkers and reference intervals
                    </caption>
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-[var(--color-ink-muted)]">
                        <th scope="col" className="px-4 py-3 font-semibold">Marker</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Value</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Reference</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.markers.map((m) => (
                        <tr key={m.key} className="border-b border-[var(--color-border)] last:border-none">
                          <th scope="row" className="px-4 py-3 font-medium text-[var(--color-ink)]">
                            <div>{m.name}</div>
                            <div className="font-normal text-[11px] text-[var(--color-ink-muted)]">{m.plain_explanation}</div>
                          </th>
                          <td data-label="Value" className="px-4 py-3 font-mono-tabular text-[var(--color-ink)]">
                            {m.value} {m.unit}
                          </td>
                          <td data-label="Reference" className="px-4 py-3 font-mono-tabular text-[var(--color-ink-muted)]">
                            {m.reference_range}
                          </td>
                          <td data-label="Status" className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                m.status === 'NORMAL'
                                  ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                                  : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                              }`}
                            >
                              {m.status === 'NORMAL' ? (
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{m.status}</span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {result.explained_terms.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">Medical Terms Explained</h3>
                  <dl className="grid gap-2 sm:grid-cols-2 m-0">
                    {result.explained_terms.map((t) => (
                      <div key={t.term} className="rounded-lg border border-[var(--color-border)] bg-white p-3 text-xs">
                        <dt className="font-semibold text-[var(--color-ink)]">{t.term}</dt>
                        <dd className="m-0 mt-1 text-[var(--color-ink-muted)]">{t.explanation}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <div className="flex justify-end">
                <Link
                  to={`/hospitals?specialty=${encodeURIComponent(result.recommended_specialist)}`}
                  className="sc-btn-secondary text-xs"
                >
                  Find {result.recommended_specialist}s Nearby
                </Link>
              </div>
            </section>
          ) : (
            <div className="sc-card overflow-hidden">
              <div className="border-b border-[var(--color-border)] bg-[var(--sc-slate-50)]">
                <img
                  src="/images/report-clarity.webp"
                  alt=""
                  width={768}
                  height={576}
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-7 space-y-3.5">
                <h2 className="text-xl font-semibold text-[var(--color-ink)] m-0">Plain-Language Lab Translation</h2>
                <p className="text-base leading-relaxed text-[var(--color-ink-muted)] m-0">
                  SmartCare translates complex lab panels into structured reference ranges and everyday clinical summaries.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {['CBC Panel', 'Lipid Profile', 'HbA1c & Glucose', 'Thyroid (TSH)', 'Kidney & Liver', 'Vitamin D / B12'].map(
                    (panel) => (
                      <span
                        key={panel}
                        className="rounded-full border border-[var(--color-border)] bg-[var(--sc-slate-25)] px-3 py-1 text-xs sm:text-sm font-medium text-[var(--color-ink-secondary)]"
                      >
                        {panel}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>
          )}

          {savedReports.length > 0 && (
            <section className="sc-card p-5 space-y-3" aria-label="Recent analyzed reports">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
                <History className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Recent Analyzed Reports ({savedReports.length})</span>
              </div>
              <ul className="m-0 list-none space-y-2 p-0">
                {savedReports.slice(0, 4).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setResult(item.report)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--sc-slate-25)] px-3.5 py-2.5 text-left text-xs sm:text-sm hover:border-[var(--color-primary)]"
                    >
                      <span className="truncate font-medium text-[var(--color-ink)]">{item.report.filename}</span>
                      <span className="shrink-0 font-mono-tabular text-xs text-[var(--color-ink-muted)]">
                        {item.report.abnormal_count} flagged &middot; {item.report.recommended_specialist}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <MedicalDisclaimer text={result?.disclaimer} />
    </div>
  );
}
