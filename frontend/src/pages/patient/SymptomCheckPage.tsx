import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Mic, MicOff } from 'lucide-react';
import { PatientMedicalProfile, smartcareApi } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { AlertBanner, ClinicalDisclaimer, EmergencyBanner } from '../../components/ui/UiPrimitives';
import { CustomChipAdder } from '../../components/ui/CustomChipAdder';
import { AiWorkingIndicator } from '../../components/ui/WorkingStatus';

const SEVERITIES = [
  { value: 'MILD', label: 'Mild', hint: 'Manageable discomfort; daily activities continue normally.' },
  { value: 'MODERATE', label: 'Moderate', hint: 'Noticeable discomfort affecting focus or rest.' },
  { value: 'SEVERE', label: 'Severe', hint: 'Strong pain or disruption needing prompt attention.' },
  { value: 'CRITICAL', label: 'Critical / Urgent', hint: 'Rapidly worsening or alarming warning signs.' },
] as const;

const DURATION_OPTIONS = ['Less than 24 hours', '1–3 days', '4–7 days', 'More than 1 week', 'Recurring / Chronic'];

const SYMPTOM_CATEGORIES: {
  key: string;
  label: string;
  examples: string[];
}[] = [
  {
    key: 'head',
    label: 'Head & Neurological',
    examples: ['Throbbing migraine headache', 'Dizziness or vertigo', 'Tingling or numbness in hands'],
  },
  {
    key: 'chest',
    label: 'Chest & Breathing',
    examples: ['Persistent dry cough', 'Mild shortness of breath on stairs', 'Chest discomfort with heaviness'],
  },
  {
    key: 'fever',
    label: 'Fever & General',
    examples: ['Fever with chills and body aches', 'Persistent tiredness and low energy', 'Sore throat and mild fever'],
  },
  {
    key: 'stomach',
    label: 'Stomach & Digestion',
    examples: ['Acid reflux and upper stomach burning', 'Stomach cramps and nausea', 'Bloating after meals'],
  },
  {
    key: 'skin',
    label: 'Skin & Allergy',
    examples: ['Itchy red skin rash', 'Sneezing with watery nose', 'Sudden hive bumps on arms'],
  },
  {
    key: 'joints',
    label: 'Joints & Bones',
    examples: ['Knee pain and morning stiffness', 'Lower back pain when bending', 'Sprained ankle swelling'],
  },
  {
    key: 'ent',
    label: 'Ear, Nose & Throat',
    examples: ['Sinus congestion and facial pain', 'Earache and muffled hearing', 'Pain when swallowing'],
  },
  {
    key: 'eyes',
    label: 'Eyes & Vision',
    examples: ['Red itchy watery eyes', 'Eye strain with blurred focus', 'Dry burning eyes'],
  },
];

const URGENT_KEYWORDS = /\b(chest pain|difficulty breathing|shortness of breath|unconscious|stroke|paralysis|severe bleeding|seizure|suicidal)\b/i;

function hasActiveUrgentKeyword(text: string): boolean {
  const m = URGENT_KEYWORDS.exec(text);
  if (!m) return false;
  return !/\b(?:no|not|without|denies?|denied|never|absent)\s+(?:\w+\s+){0,2}$/i.test(text.slice(0, m.index));
}

export function SymptomCheckPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = (location.state as { prefillSymptoms?: string } | null)?.prefillSymptoms ?? '';

  const [step, setStep] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState<string>('head');
  const [age, setAge] = useState('');
  const [mainSymptom, setMainSymptom] = useState(prefill);
  const [symptomsDetail, setSymptomsDetail] = useState(prefill);
  const [detailTouched, setDetailTouched] = useState(Boolean(prefill));
  const [clarifyingQuestions, setClarifyingQuestions] = useState<string[]>([]);
  const [clarifyingAnswer, setClarifyingAnswer] = useState('');
  const [duration, setDuration] = useState('1–3 days');
  const [onset, setOnset] = useState('Gradual');
  const [frequency, setFrequency] = useState('Continuous');
  const [severity, setSeverity] = useState<'MILD' | 'MODERATE' | 'SEVERE' | 'CRITICAL'>('MODERATE');
  const [associatedNotes, setAssociatedNotes] = useState('');
  const [includeProfileContext, setIncludeProfileContext] = useState(true);
  const [profile, setProfile] = useState<PatientMedicalProfile | null>(null);
  const [chestOrBreathingRedFlag, setChestOrBreathingRedFlag] = useState<boolean | null>(null);

  const [listening, setListening] = useState(false);
  const [clarifyingLoading, setClarifyingLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [customExamples, setCustomExamples] = useState<Record<string, string[]>>({});
  const [stepError, setStepError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (!token) return;
    smartcareApi
      .getMedicalProfile(token)
      .then((p) => {
        setProfile(p);
        if (p.age != null) setAge((prev) => (prev.trim() ? prev : String(p.age)));
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => () => recRef.current?.stop(), []);

  const combinedText = [mainSymptom.trim(), symptomsDetail.trim(), associatedNotes.trim(), clarifyingAnswer.trim()]
    .filter(Boolean)
    .join('. ');

  const needsEmergencyFollowup =
    hasActiveUrgentKeyword(combinedText) || severity === 'CRITICAL' || severity === 'SEVERE';

  const emergencyTriggered =
    hasActiveUrgentKeyword(combinedText) || severity === 'CRITICAL' || chestOrBreathingRedFlag === true;

  function toggleVoiceDictation() {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      setStepError('Voice input is not supported in this browser. Please type your symptoms.');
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
      const spoken = event.results?.[0]?.[0]?.transcript ?? '';
      setMainSymptom((prev) => {
        const next = prev ? `${prev.trim()} ${spoken}` : spoken;
        if (!detailTouched) setSymptomsDetail(next);
        return next;
      });
      onAnnounce('Dictated symptom text added.');
    };
    rec.onerror = () => {
      setListening(false);
      setStepError('Voice microphone did not capture audio cleanly. You can type your symptoms below.');
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  function nextStep() {
    setStepError(null);
    if (step === 1 && mainSymptom.trim().length < 3) {
      setStepError('Please enter your main symptom in plain language before continuing.');
      return;
    }
    if (step === 2 && symptomsDetail.trim().length < 3) {
      setStepError('Please provide brief symptom details before continuing.');
      return;
    }
    if (step === 3 && needsEmergencyFollowup) {
      setClarifyingLoading(true);
      smartcareApi
        .clarifySymptomsAi({
          symptoms: combinedText || mainSymptom.trim(),
          age: age.trim() ? Number(age) : undefined,
        })
        .then((res) => setClarifyingQuestions(res.questions || []))
        .catch(() => {})
        .finally(() => setClarifyingLoading(false));
      setStep(4);
      return;
    }
    if (step === 3 && !needsEmergencyFollowup) {
      setStep(5);
      return;
    }
    if (step === 4 && chestOrBreathingRedFlag === null) {
      setStepError('Please select Yes or No for the required emergency safety check before reviewing.');
      return;
    }
    setStep((s) => Math.min(5, s + 1));
  }

  function prevStep() {
    setStepError(null);
    if (step === 5 && !needsEmergencyFollowup) {
      setStep(3);
      return;
    }
    setStep((s) => Math.max(1, s - 1));
  }

  async function handleSubmit() {
    if (submitting) return;
    setSubmitError(null);
    setSubmitting(true);

    const parsedAge = age.trim() !== '' ? Number(age) : undefined;
    const validAge = parsedAge !== undefined && !Number.isNaN(parsedAge) && parsedAge >= 0 && parsedAge <= 120 ? parsedAge : undefined;
    const contextNote =
      includeProfileContext && profile && (profile.allergies || profile.chronicConditions)
        ? ` (Background: ${[profile.chronicConditions, profile.allergies].filter(Boolean).join('; ')})`
        : '';

    const symptomPayload = `${combinedText || mainSymptom.trim()} [Onset: ${onset}, Frequency: ${frequency}]${contextNote}`;

    try {
      const aiResult = await smartcareApi.analyzeSymptoms({
        symptoms: symptomPayload.slice(0, 1950),
        age: validAge,
        duration,
        severity,
      });

      let savedId = 'preview';
      let historyNotice: string | undefined;
      if (token) {
        try {
          const saved = await smartcareApi.saveSymptomHistory(
            {
              symptoms: (combinedText || mainSymptom.trim()).slice(0, 1950),
              age: validAge,
              duration: duration.slice(0, 95),
              severity,
              recommendedSpecialist: aiResult.recommended_specialist.slice(0, 95),
              urgency: aiResult.urgency.slice(0, 30),
              possibleCategories: aiResult.possible_categories.join('; ').slice(0, 1950),
              guidanceSummary: aiResult.guidance_steps.join(' ').slice(0, 1950),
            },
            token
          );
          savedId = String(saved.id);
          void smartcareApi.syncPatientSnapshot({ latestSpecialist: aiResult.recommended_specialist }, token).catch(() => {});
        } catch {
          historyNotice = 'Assessment ready, though saving to permanent history could not be completed.';
        }
      }

      onAnnounce(`Assessment ready. Suggested specialist: ${aiResult.recommended_specialist}.`);
      navigate(`/assessment/${savedId}`, {
        state: {
          aiResult,
          historyNotice,
          reported: {
            mainSymptom,
            symptomsDetail,
            age: validAge,
            duration,
            onset,
            frequency,
            severity,
          },
        },
      });
    } catch {
      setSubmitError(
        'Preliminary guidance could not be generated right now. Please try again in a moment or contact a nearby clinic directly.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const activeCategoryObj = SYMPTOM_CATEGORIES.find((c) => c.key === selectedCategory) ?? SYMPTOM_CATEGORIES[0];

  return (
    <div className="w-full space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Symptom Assessment</h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Answer a few guided steps in plain language to receive preliminary navigation guidance.
        </p>
      </div>

      {/* Urgent Clinical Red-Flag Interruption */}
      {emergencyTriggered && (
        <EmergencyBanner message="Some of the symptoms or severity selected can indicate an urgent condition. Do not wait to finish this questionnaire if you feel in immediate danger." />
      )}

      {/* Progress Bar */}
      <nav aria-label="Assessment progress" className="sc-card p-4">
        <div className="flex items-center justify-between text-xs font-medium text-[var(--color-ink-muted)] mb-2">
          <span>Step {step} of 5</span>
          <span>
            {step === 1 && 'Initial information'}
            {step === 2 && 'Symptom details'}
            {step === 3 && 'Severity & context'}
            {step === 4 && 'Safety follow-up'}
            {step === 5 && 'Review & submit'}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-primary-soft)]">
          <div
            className="h-full rounded-full bg-[var(--color-primary)] transition-all"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>
      </nav>

      {/* Step Card */}
      <div className="sc-card p-6 sm:p-8 space-y-5">
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">Tell us what you are experiencing</h2>
              <button
                type="button"
                onClick={toggleVoiceDictation}
                aria-pressed={listening}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border-strong)] bg-white px-3 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
              >
                {listening ? <MicOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Mic className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{listening ? 'Stop voice' : 'Speak symptom'}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="space-y-1">
                <span className="block text-sm font-medium text-[var(--color-navy)]">
                  Step A: Pick a Symptom Category (optional helper)
                </span>
                <div className="flex flex-wrap gap-2">
                  {SYMPTOM_CATEGORIES.map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setSelectedCategory(cat.key)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                        selectedCategory === cat.key
                          ? 'bg-[var(--color-navy)] text-white'
                          : 'border border-[var(--color-border)] bg-white text-[var(--color-navy)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 space-y-2">
                <span className="block text-xs font-medium text-[var(--color-ink-muted)]">
                  Quick-fill common symptoms in {activeCategoryObj.label}:
                </span>
                <div className="flex flex-wrap gap-2">
                  {[...activeCategoryObj.examples, ...(customExamples[activeCategoryObj.key] || [])].map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => {
                        setMainSymptom(ex);
                        setSymptomsDetail(ex);
                        setDetailTouched(false);
                        setStepError(null);
                      }}
                      className="rounded-lg border border-[var(--color-primary-border)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
                    >
                      + {ex}
                    </button>
                  ))}
                  <CustomChipAdder
                    buttonLabel="Add your own"
                    inputLabel={`Add custom ${activeCategoryObj.label} symptom`}
                    placeholder="e.g., Jaw stiffness when chewing"
                    existingValues={[...activeCategoryObj.examples, ...(customExamples[activeCategoryObj.key] || [])]}
                    onAdd={(val) => {
                      setCustomExamples((prev) => ({
                        ...prev,
                        [activeCategoryObj.key]: [...(prev[activeCategoryObj.key] || []), val],
                      }));
                      setMainSymptom(val);
                      setSymptomsDetail(val);
                      setDetailTouched(false);
                      setStepError(null);
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="main-symptom" className="block text-sm font-medium text-[var(--color-navy)]">
                Main symptom or concern <span aria-hidden="true">*</span>
              </label>
              <span id="main-symptom-hint" className="block text-xs text-[var(--color-ink-muted)]">
                Tap any category suggestion above or describe your symptom in plain words.
              </span>
              <input
                id="main-symptom"
                required
                aria-describedby="main-symptom-hint"
                value={mainSymptom}
                onChange={(e) => {
                  const val = e.target.value;
                  setMainSymptom(val);
                  if (!detailTouched) setSymptomsDetail(val);
                }}
                placeholder="Tell us what symptoms you are experiencing..."
                className="sc-input"
              />
            </div>

            <div className="space-y-1 max-w-xs">
              <label htmlFor="patient-age" className="block text-sm font-medium text-[var(--color-navy)]">
                Age in years (optional)
              </label>
              <input
                id="patient-age"
                type="text"
                inputMode="numeric"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g., 34"
                className="sc-input"
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">Symptom Details</h2>

            <div className="space-y-1">
              <label htmlFor="symptom-details" className="block text-sm font-medium text-[var(--color-navy)]">
                Describe what it feels like <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="symptom-details"
                required
                rows={4}
                value={symptomsDetail}
                onChange={(e) => {
                  setDetailTouched(true);
                  setSymptomsDetail(e.target.value);
                }}
                placeholder="Include where it hurts, whether it triggers after food/exertion, or anything else noticed..."
                className="sc-input resize-y"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="sym-duration" className="block text-sm font-medium text-[var(--color-navy)]">
                  How long?
                </label>
                <select id="sym-duration" value={duration} onChange={(e) => setDuration(e.target.value)} className="sc-input">
                  {DURATION_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="sym-onset" className="block text-sm font-medium text-[var(--color-navy)]">
                  How did it start?
                </label>
                <select id="sym-onset" value={onset} onChange={(e) => setOnset(e.target.value)} className="sc-input">
                  <option value="Gradual">Gradually</option>
                  <option value="Sudden">Suddenly</option>
                  <option value="Recurring">Comes and goes</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="sym-freq" className="block text-sm font-medium text-[var(--color-navy)]">
                  Frequency
                </label>
                <select id="sym-freq" value={frequency} onChange={(e) => setFrequency(e.target.value)} className="sc-input">
                  <option value="Continuous">Continuous</option>
                  <option value="Intermittent">Off and on</option>
                  <option value="Activity-related">During activity</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">Severity and Context</h2>

            <fieldset className="space-y-2 border-0 p-0 m-0">
              <legend className="text-sm font-medium text-[var(--color-navy)]">How severe are these symptoms?</legend>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {SEVERITIES.map((item) => (
                  <label
                    key={item.value}
                    className={`flex items-start gap-2.5 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                      severity === item.value
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
                        : 'border-[var(--color-border)] bg-white hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="severity"
                      value={item.value}
                      checked={severity === item.value}
                      onChange={() => setSeverity(item.value)}
                      className="mt-1 accent-[var(--color-primary)]"
                    />
                    <div>
                      <span className="block text-sm font-semibold text-[var(--color-navy)]">{item.label}</span>
                      <span className="block text-xs text-[var(--color-ink-muted)]">{item.hint}</span>
                    </div>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="space-y-1">
              <label htmlFor="assoc-notes" className="block text-sm font-medium text-[var(--color-navy)]">
                Other relevant symptoms or changes over time (optional)
              </label>
              <input
                id="assoc-notes"
                value={associatedNotes}
                onChange={(e) => setAssociatedNotes(e.target.value)}
                placeholder="e.g., Mild fever yesterday, getting better or worse..."
                className="sc-input"
              />
            </div>

            {profile && (profile.allergies || profile.chronicConditions) && (
              <label className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 text-xs text-[var(--color-ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeProfileContext}
                  onChange={(e) => setIncludeProfileContext(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]"
                />
                <span>
                  Include relevant conditions/allergies saved in my profile (
                  {[profile.chronicConditions, profile.allergies].filter(Boolean).join('; ')}).
                </span>
              </label>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">Quick Safety Check</h2>
            <p className="text-sm text-[var(--color-ink-muted)] m-0">
              Because you reported stronger severity or red-flag keywords, please confirm whether any warning sign is occurring right now:
            </p>
            <fieldset className="space-y-2 border-0 p-0 m-0">
              <legend className="text-sm font-medium text-[var(--color-navy)]">
                Are you experiencing crushing chest pain, severe trouble breathing, fainting, or sudden slurred speech / weakness? <span aria-hidden="true">*</span>
              </legend>
              <div className="grid gap-3 sm:grid-cols-2 pt-1">
                <button
                  type="button"
                  onClick={() => setChestOrBreathingRedFlag(true)}
                  className={`min-h-11 rounded-lg border px-4 text-sm font-medium ${
                    chestOrBreathingRedFlag === true
                      ? 'border-[var(--color-danger)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                      : 'border-[var(--color-border)] bg-white text-[var(--color-ink)]'
                  }`}
                >
                  Yes — seek urgent help guidance
                </button>
                <button
                  type="button"
                  onClick={() => setChestOrBreathingRedFlag(false)}
                  className={`min-h-11 rounded-lg border px-4 text-sm font-medium ${
                    chestOrBreathingRedFlag === false
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-navy)]'
                      : 'border-[var(--color-border)] bg-white text-[var(--color-ink)]'
                  }`}
                >
                  No — continue to review
                </button>
              </div>
            </fieldset>

            {clarifyingQuestions.length > 0 && (
              <div className="rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-bg)] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[var(--color-navy)] m-0">
                  AI Screening Questions for Closer Preparation (optional):
                </p>
                <ul className="m-0 list-disc pl-5 text-xs text-[var(--color-ink-muted)] space-y-1">
                  {clarifyingQuestions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
                <input
                  type="text"
                  aria-label="Brief answers to screening questions"
                  value={clarifyingAnswer}
                  onChange={(e) => setClarifyingAnswer(e.target.value)}
                  placeholder="Optional: answer yes/no or share quick notes..."
                  className="sc-input text-xs"
                />
              </div>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">Review Before Submitting</h2>
            <dl className="m-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] divide-y divide-[var(--color-border)] text-sm">
              <div className="flex justify-between gap-4 p-3.5">
                <dt className="font-medium text-[var(--color-ink-muted)]">Main Symptom</dt>
                <dd className="m-0 text-right font-medium text-[var(--color-navy)]">{mainSymptom}</dd>
              </div>
              <div className="flex justify-between gap-4 p-3.5">
                <dt className="font-medium text-[var(--color-ink-muted)]">Details</dt>
                <dd className="m-0 text-right text-[var(--color-ink)] max-w-md">{symptomsDetail || '—'}</dd>
              </div>
              <div className="flex justify-between gap-4 p-3.5">
                <dt className="font-medium text-[var(--color-ink-muted)]">Duration &amp; Onset</dt>
                <dd className="m-0 text-right text-[var(--color-ink)]">
                  {duration} · {onset} · {frequency}
                </dd>
              </div>
              <div className="flex justify-between gap-4 p-3.5">
                <dt className="font-medium text-[var(--color-ink-muted)]">Severity &amp; Age</dt>
                <dd className="m-0 text-right text-[var(--color-ink)]">
                  {severity}
                  {age ? ` · Age ${age}` : ''}
                </dd>
              </div>
            </dl>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              Your description is analyzed to suggest relevant specialist categories. It will never replace a doctor&apos;s evaluation.
            </p>
          </div>
        )}

        {stepError && <AlertBanner tone="danger" role="alert">{stepError}</AlertBanner>}
        {(clarifyingLoading || submitting) && (
          <AiWorkingIndicator
            active
            label={
              clarifyingLoading
                ? 'Preparing tailored AI screening follow-up questions...'
                : 'Analyzing symptoms & checking red-flag safety thresholds...'
            }
            detail="Matching symptom patterns to clinical specialist pathways and checking urgency signs."
          />
        )}
        {submitError && (
          <AlertBanner tone="danger" role="alert" title="Guidance Temporarily Unavailable">
            {submitError}{' '}
            <Link to="/find-care" className="underline font-medium">
              Search nearby hospitals directly
            </Link>
          </AlertBanner>
        )}

        <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-4">
          <button
            type="button"
            disabled={step === 1 || submitting}
            onClick={prevStep}
            className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm disabled:opacity-45"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>

          {step < 5 ? (
            <button type="button" onClick={nextStep} className="sc-btn-primary inline-flex items-center gap-1.5 text-sm">
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="sc-btn-primary inline-flex items-center gap-1.5 text-sm"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Generating preliminary guidance...' : 'Submit Assessment'}</span>
            </button>
          )}
        </div>
      </div>

      <ClinicalDisclaimer />
    </div>
  );
}
