import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Activity, AlertTriangle, ArrowRight, Mic, MicOff, Stethoscope, UserCheck } from 'lucide-react';
import { PatientMedicalProfile, smartcareApi, SymptomAnalysisResponse, SymptomHistoryItem } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MedicalDisclaimer } from '../components/MedicalDisclaimer';

const SEVERITIES = ['MILD', 'MODERATE', 'SEVERE', 'CRITICAL'] as const;

const EXAMPLE_SYMPTOMS = [
  'Throbbing headache and mild nausea for 3 days',
  'Dry itchy skin rash on forearms for 1 week',
  'Chest tightness during brisk walking',
];

export function SymptomsPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token } = useAuth();
  const location = useLocation();
  const prefill = (location.state as { prefillSymptoms?: string } | null)?.prefillSymptoms ?? '';

  const [symptoms, setSymptoms] = useState(prefill);
  const [age, setAge] = useState<string>('');
  const [duration, setDuration] = useState('');
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number]>('MODERATE');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SymptomAnalysisResponse | null>(null);
  const [history, setHistory] = useState<SymptomHistoryItem[]>([]);
  const [profile, setProfile] = useState<PatientMedicalProfile | null>(null);

  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (prefill) setSymptoms(prefill);
  }, [prefill]);

  useEffect(() => {
    if (!token) {
      setProfile(null);
      return;
    }
    smartcareApi.getSymptomHistory(token).then(setHistory).catch(() => {});
    smartcareApi
      .getMedicalProfile(token)
      .then((prof) => {
        setProfile(prof);
        if (prof.age) {
          setAge((prev) => (prev.trim() ? prev : String(prof.age)));
        }
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    return () => recRef.current?.stop();
  }, []);

  function startDictation() {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      setError('Speech dictation is unavailable in this browser. Please type your symptoms.');
      return;
    }
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript ?? '';
      setSymptoms((prev) => (prev ? `${prev.trim()} ${text}` : text));
      onAnnounce('Dictated symptoms added to input.');
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (symptoms.trim().length < 3) {
      setError('Please describe your symptoms in at least a few words.');
      return;
    }
    setLoading(true);
    try {
      const parsedAge = age.trim() ? Number(age) : undefined;
      const analysis = await smartcareApi.analyzeSymptoms({
        symptoms: symptoms.trim(),
        age: parsedAge,
        duration: duration.trim() || undefined,
        severity,
      });
      setResult(analysis);
      onAnnounce(`Assessment complete. Recommended specialist: ${analysis.recommended_specialist}.`);

      if (token) {
        try {
          const saved = await smartcareApi.saveSymptomHistory(
            {
              symptoms: symptoms.trim(),
              age: parsedAge,
              duration: duration.trim() || undefined,
              severity,
              recommendedSpecialist: analysis.recommended_specialist,
              urgency: analysis.urgency,
              possibleCategories: analysis.possible_categories.join('; '),
              guidanceSummary: analysis.guidance_steps.join(' '),
            },
            token
          );
          setHistory((prev) => [saved, ...prev]);
        } catch {
          // Non-blocking if patient-service is offline
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze symptoms right now.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
          Symptom Triage
        </span>
        <h1 className="text-2xl font-semibold text-[var(--color-ink)] sm:text-4xl m-0">
          AI Symptom Assessment
        </h1>
        <p className="mt-1 text-base leading-relaxed text-[var(--color-ink-muted)] max-w-[65ch] m-0">
          Describe what you are experiencing via text or voice to receive preliminary care categories and a specialist recommendation.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <form onSubmit={handleSubmit} className="sc-card p-6 sm:p-7 space-y-5 lg:col-span-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="symptoms-text" className="text-base font-medium text-[var(--color-ink)]">
                Describe your symptoms <span aria-hidden="true">*</span>
              </label>
              <button
                type="button"
                onClick={startDictation}
                aria-pressed={listening}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--color-border-strong)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
              >
                {listening ? <MicOff className="h-4 w-4 shrink-0" aria-hidden="true" /> : <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />}
                <span>{listening ? 'Listening...' : 'Speak symptoms'}</span>
              </button>
            </div>
            <span id="symptoms-hint" className="block text-sm text-[var(--color-ink-muted)]">
              Example: &ldquo;I have had a throbbing headache with mild nausea for 3 days.&rdquo;
            </span>
            <textarea
              id="symptoms-text"
              name="symptoms"
              rows={4}
              required
              minLength={3}
              aria-describedby="symptoms-hint"
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Type or dictate your symptoms..."
              className="sc-input resize-y"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {EXAMPLE_SYMPTOMS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setSymptoms(sample)}
                  className="rounded-full border border-[var(--color-border)] bg-[var(--sc-slate-25)] px-3 py-1 text-xs text-[var(--color-ink-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {profile && (profile.allergies || profile.chronicConditions) && (
            <div className="rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]/70 p-3.5 text-xs sm:text-sm text-[var(--color-ink-secondary)] space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--color-primary)]">
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Linked Health Profile Context</span>
              </div>
              {profile.allergies && <p className="m-0">Allergies: {profile.allergies}</p>}
              {profile.chronicConditions && <p className="m-0">Conditions: {profile.chronicConditions}</p>}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="patient-age" className="block text-sm sm:text-base font-medium text-[var(--color-ink)]">
                Age (years)
              </label>
              <input
                id="patient-age"
                name="age"
                type="text"
                inputMode="numeric"
                pattern="\d{1,3}"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g., 34"
                className="sc-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="symptom-duration" className="block text-sm sm:text-base font-medium text-[var(--color-ink)]">
                Duration
              </label>
              <input
                id="symptom-duration"
                name="duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g., 3 days"
                className="sc-input"
              />
            </div>
          </div>

          <fieldset className="space-y-2.5 border-0 p-0 m-0">
            <legend className="text-sm sm:text-base font-medium text-[var(--color-ink)]">Symptom severity</legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {SEVERITIES.map((sev) => (
                <label
                  key={sev}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium cursor-pointer transition-colors ${
                    severity === sev
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] bg-white text-[var(--color-ink-muted)] hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="severity"
                    value={sev}
                    checked={severity === sev}
                    onChange={() => setSeverity(sev)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span>{sev}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-xs text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="sc-btn-primary w-full inline-flex items-center justify-center gap-2">
            <Activity className="h-4 w-4" aria-hidden="true" />
            <span>{loading ? 'Analyzing symptoms...' : 'Analyze Symptoms'}</span>
          </button>
        </form>

        <div className="lg:col-span-6 space-y-4">
          {result ? (
            <section aria-label="Assessment guidance" className="sc-card-gradient p-5 sm:p-6 space-y-5">
              {result.red_flag_warning && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
                >
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <div>
                    <strong className="block font-semibold">Urgent Red-Flag Warning</strong>
                    <p className="mt-1 m-0">{result.red_flag_warning}</p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-muted)]">
                    Recommended Specialist
                  </span>
                  <div className="mt-1 flex items-center gap-2">
                    <Stethoscope className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                    <h2 className="text-xl font-semibold text-[var(--color-ink)] m-0">
                      {result.recommended_specialist}
                    </h2>
                  </div>
                </div>
                <span className="rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-medium text-[var(--color-primary)]">
                  Urgency: {result.urgency}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[var(--color-ink)] mb-2">Possible Health Categories</h3>
                <ul className="space-y-1.5 text-sm text-[var(--color-ink-secondary)] list-disc pl-5 m-0">
                  {result.possible_categories.map((cat) => (
                    <li key={cat}>{cat}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[var(--color-ink)] mb-2">Next Steps Before Your Visit</h3>
                <ul className="space-y-1.5 text-sm text-[var(--color-ink-muted)] list-disc pl-5 m-0">
                  {result.guidance_steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted)] mb-2">
                  Specialist Relevance Breakdown
                </h3>
                <div className="space-y-2">
                  {result.specialist_scores.map((item) => {
                    const pct = Math.round(item.score * 100);
                    return (
                      <div key={item.specialist} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-[var(--color-ink)]">{item.specialist}</span>
                          <span className="font-mono-tabular text-[var(--color-ink-muted)]">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--sc-slate-150)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--color-primary)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--color-border)]">
                <span className="text-[11px] text-[var(--color-ink-muted)]">Source: {result.model_source}</span>
                <Link
                  to={`/hospitals?specialty=${encodeURIComponent(result.recommended_specialist)}`}
                  className="sc-btn-primary inline-flex items-center gap-2 text-sm"
                >
                  <span>Find {result.recommended_specialist}s Nearby</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </section>
          ) : (
            <div className="sc-card overflow-hidden">
              <div className="border-b border-[var(--color-border)] bg-[var(--sc-slate-50)]">
                <img
                  src="/images/symptom-triage.webp"
                  alt=""
                  width={768}
                  height={576}
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-7 space-y-3">
                <h2 className="text-xl font-semibold text-[var(--color-ink)] m-0">How SmartCare Triage Works</h2>
                <p className="text-base leading-relaxed text-[var(--color-ink-muted)] m-0">
                  Enter your symptoms, optional age, duration, and severity. Our ML triage model classifies relevant medical specialist departments and highlights red-flag indicators requiring prompt care.
                </p>
                <ul className="m-0 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-ink-muted)]">
                  <li>Preliminary specialist match (e.g., Cardiology, Neurology, Dermatology)</li>
                  <li>Practical questions &amp; notes to prepare before your visit</li>
                  <li>Direct handoff to nearby doctor and clinic search</li>
                </ul>
              </div>
            </div>
          )}

          {history.length > 0 && (
            <section className="sc-card p-5 space-y-3" aria-label="Recent symptom assessments">
              <h2 className="text-sm font-semibold text-[var(--color-ink)]">Recent Assessments</h2>
              <ul className="space-y-2 list-none m-0 p-0">
                {history.slice(0, 4).map((h) => (
                  <li key={h.id} className="rounded-lg border border-[var(--color-border)] bg-[var(--sc-slate-50)] px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[var(--color-ink)]">{h.recommendedSpecialist}</strong>
                      <span className="font-mono-tabular text-[var(--color-ink-muted)]">{h.urgency}</span>
                    </div>
                    <p className="mt-1 text-[var(--color-ink-muted)] truncate m-0">{h.symptoms}</p>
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
