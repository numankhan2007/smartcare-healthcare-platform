import React, { useEffect, useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { DietSummary, MealLog, PatientMedicalProfile, smartcareApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { estimateCalorieTargetFromProfile } from '../lib/storage';
import { AlertBanner, ClinicalDisclaimer } from '../components/ui/UiPrimitives';
import { CustomChipAdder } from '../components/ui/CustomChipAdder';
import { AiWorkingIndicator } from '../components/ui/WorkingStatus';

const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'] as const;

const MEAL_CATEGORY_PRESETS: Record<(typeof MEAL_TYPES)[number], { label: string; items: string }[]> = {
  BREAKFAST: [
    { label: 'Idli & Sambar', items: '3 idli with sambar and coconut chutney' },
    { label: 'Oats & Banana', items: 'oatmeal banana almonds milk' },
    { label: 'Eggs & Toast', items: '2 boiled eggs whole wheat toast' },
  ],
  LUNCH: [
    { label: 'Rice, Dal & Salad', items: 'rice dal mixed vegetable salad curd' },
    { label: 'Roti & Paneer', items: '2 roti paneer curry cucumber salad' },
    { label: 'Grilled Chicken Bowl', items: 'grilled chicken brown rice broccoli' },
  ],
  DINNER: [
    { label: 'Light Khichdi & Yogurt', items: 'moong dal khichdi plain yogurt' },
    { label: 'Chapati & Sabzi', items: '2 chapati vegetable stir fry dal' },
    { label: 'Soup & Multigrain Bread', items: 'vegetable soup 2 multigrain toast' },
  ],
  SNACK: [
    { label: 'Apple & Nuts', items: '1 apple almonds walnuts' },
    { label: 'Sprouts Bowl', items: 'sprouted moong cucumber tomato lemon' },
    { label: 'Tea & Marie Biscuit', items: 'tea 2 digestive biscuits' },
  ],
};

function todayLocalIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function DietPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token } = useAuth();
  const [date, setDate] = useState(todayLocalIso());
  const [targetCalories, setTargetCalories] = useState(2000);
  const [goalInput, setGoalInput] = useState('2000');
  const [personalizedGoal, setPersonalizedGoal] = useState(false);
  const [goalOverridden, setGoalOverridden] = useState(false);
  const [profile, setProfile] = useState<PatientMedicalProfile | null>(null);
  const [meals, setMeals] = useState<MealLog[]>([]);
  const [summary, setSummary] = useState<DietSummary | null>(null);
  const [loadingMeals, setLoadingMeals] = useState(true);

  const [mealType, setMealType] = useState<(typeof MEAL_TYPES)[number]>('BREAKFAST');
  const [foodItems, setFoodItems] = useState('');
  const [customMealPresets, setCustomMealPresets] = useState<Record<string, { label: string; items: string }[]>>({});
  const [customCalories, setCustomCalories] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<{
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    guidanceNote?: string;
    allergenAlert?: string | null;
    modelSource?: string;
  } | null>(null);
  const [coachResult, setCoachResult] = useState<{ summary: string; tips: string[]; modelSource: string } | null>(null);
  const [coaching, setCoaching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDietData(activeDate: string, target: number, authToken: string) {
    const [mList, sum] = await Promise.all([
      smartcareApi.getMeals(activeDate, authToken),
      smartcareApi.getDietSummary(activeDate, target, authToken),
    ]);
    setMeals(mList);
    setSummary(sum);
  }

  useEffect(() => {
    if (!token || goalOverridden) return;
    smartcareApi
      .getMedicalProfile(token)
      .then((prof) => {
        setProfile(prof);
        const estimated = estimateCalorieTargetFromProfile(prof);
        if (estimated) {
          setTargetCalories(estimated);
          setGoalInput(String(estimated));
          setPersonalizedGoal(true);
        }
      })
      .catch(() => {});
  }, [token, goalOverridden]);

  useEffect(() => {
    if (!token) {
      setLoadingMeals(false);
      return;
    }
    setLoadingMeals(true);
    loadDietData(date, targetCalories, token)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load daily nutrition summary.'))
      .finally(() => setLoadingMeals(false));
  }, [token, date, targetCalories]);

  useEffect(() => {
    if (foodItems.trim().length < 2) {
      setPreview(null);
      return;
    }
    let active = true;
    const id = setTimeout(async () => {
      try {
        const aiEst = await smartcareApi.analyzeDietMealAi({
          foodItems: foodItems.trim(),
          mealType,
          allergies: profile?.allergies ?? '',
          chronicConditions: profile?.chronicConditions ?? '',
        });
        if (!active) return;
        if (aiEst.calories > 0 && aiEst.modelSource !== 'fallback-required') {
          setPreview(aiEst);
          return;
        }
      } catch {
        // Fall back to deterministic estimator
      }
      smartcareApi
        .estimateNutrition(foodItems.trim())
        .then((est) => {
          if (active) setPreview(est);
        })
        .catch(() => {
          if (active) setPreview(null);
        });
    }, 350);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [foodItems, mealType, profile?.allergies, profile?.chronicConditions]);

  async function handleLogMeal(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    if (foodItems.trim().length < 2) {
      setError('Please describe the food items eaten before logging.');
      return;
    }

    let calValue: number | undefined;
    if (customCalories.trim()) {
      const parsedCal = Number(customCalories.trim());
      if (Number.isNaN(parsedCal) || parsedCal < 0 || parsedCal > 5000) {
        setError('Override calories must be a whole number between 0 and 5000 kcal.');
        return;
      }
      calValue = Math.round(parsedCal);
    }

    setSubmitting(true);
    try {
      await smartcareApi.logMeal(
        {
          mealType,
          foodItems: foodItems.trim().slice(0, 300),
          calories: calValue ?? (preview?.calories && preview.calories > 0 ? preview.calories : undefined),
          loggedDate: date,
        },
        token
      );
      setFoodItems('');
      setCustomCalories('');
      setPreview(null);
      await loadDietData(date, targetCalories, token);
      onAnnounce('Meal logged and calorie summary updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log meal.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteMeal(id: number) {
    if (!token) return;
    setError(null);
    try {
      await smartcareApi.deleteMeal(id, token);
      await loadDietData(date, targetCalories, token);
      onAnnounce('Meal entry removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete meal entry.');
    }
  }

  async function handleDailyCoach() {
    setCoaching(true);
    setError(null);
    try {
      const res = await smartcareApi.adviseDailyDietAi({
        targetCalories,
        totalCalories: summary?.totalCalories ?? 0,
        proteinG: summary?.macros.proteinG ?? 0,
        carbsG: summary?.macros.carbsG ?? 0,
        fatG: summary?.macros.fatG ?? 0,
        allergies: profile?.allergies ?? '',
        mealsSummary: meals.map((m) => `${m.mealType}: ${m.foodItems} (${m.calories} kcal)`).join('; '),
      });
      setCoachResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI nutrition coach unavailable right now.');
    } finally {
      setCoaching(false);
    }
  }

  const totalCal = summary?.totalCalories ?? 0;
  const pct = Math.min(100, Math.round((totalCal / Math.max(1, targetCalories)) * 100));
  const circumference = 2 * Math.PI * 44;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[var(--color-navy)] sm:text-3xl m-0">
            Diet &amp; Calorie Tracking
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)] max-w-[65ch] m-0">
            Choose a meal category or quick preset to estimate calories, protein, carbs, fat, and personalized balance insights.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
          <div>
            <label htmlFor="diet-date" className="block text-sm font-medium text-[var(--color-ink-muted)] mb-1">
              Date
            </label>
            <input
              id="diet-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="sc-input text-sm py-2"
            />
          </div>
          <div>
            <label htmlFor="diet-goal" className="block text-sm font-medium text-[var(--color-ink-muted)] mb-1">
              Daily Goal (kcal){' '}
              {personalizedGoal && (
                <span className="ml-1 rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-primary)]">
                  From profile
                </span>
              )}
            </label>
            <input
              id="diet-goal"
              type="text"
              inputMode="numeric"
              value={goalInput}
              onChange={(e) => {
                setGoalInput(e.target.value);
                setGoalOverridden(true);
                setPersonalizedGoal(false);
                const parsed = Number(e.target.value);
                if (!Number.isNaN(parsed) && parsed >= 500 && parsed <= 6000) {
                  setTargetCalories(Math.round(parsed));
                }
              }}
              onBlur={() => {
                const parsed = Number(goalInput);
                const clamped = Number.isNaN(parsed) || parsed < 500 ? 2000 : Math.min(6000, Math.round(parsed));
                setTargetCalories(clamped);
                setGoalInput(String(clamped));
              }}
              className="sc-input text-sm py-2 sm:w-32 font-mono-tabular"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Log Meal Form */}
        <form onSubmit={handleLogMeal} className="sc-card p-6 sm:p-7 space-y-4 lg:col-span-5">
          <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">Record Food Intake</h2>

          <fieldset className="space-y-2 border-0 p-0 m-0">
            <legend className="text-sm font-medium text-[var(--color-navy)]">
              1. Meal Category <span aria-hidden="true">*</span>
            </legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {MEAL_TYPES.map((slot) => (
                <label
                  key={slot}
                  className={`flex min-h-11 items-center justify-center rounded-lg border py-2 text-xs font-medium cursor-pointer ${
                    mealType === slot
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-navy)]'
                      : 'border-[var(--color-border)] bg-white text-[var(--color-ink-muted)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="mealType"
                    value={slot}
                    checked={mealType === slot}
                    onChange={() => setMealType(slot)}
                    className="visually-hidden"
                  />
                  <span>{slot}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 space-y-2">
            <span className="block text-xs font-medium text-[var(--color-ink-muted)]">
              Quick-fill {mealType.toLowerCase()} presets:
            </span>
            <div className="flex flex-wrap gap-2">
              {[...MEAL_CATEGORY_PRESETS[mealType], ...(customMealPresets[mealType] || [])].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setFoodItems(preset.items)}
                  className="rounded-full border border-[var(--color-primary-border)] bg-white px-2.5 py-1 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
                >
                  + {preset.label}
                </button>
              ))}
              <CustomChipAdder
                buttonLabel="Add your own"
                inputLabel={`Add custom ${mealType.toLowerCase()} preset`}
                placeholder="e.g., 2 besan chilla with mint chutney"
                existingValues={[
                  ...MEAL_CATEGORY_PRESETS[mealType].map((p) => p.label),
                  ...(customMealPresets[mealType] || []).map((p) => p.label),
                ]}
                onAdd={(val) => {
                  const newPreset = { label: val, items: val };
                  setCustomMealPresets((prev) => ({
                    ...prev,
                    [mealType]: [...(prev[mealType] || []), newPreset],
                  }));
                  setFoodItems(val);
                }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="food-items" className="block text-sm font-medium text-[var(--color-navy)]">
              2. Food items <span aria-hidden="true">*</span>
            </label>
            <input
              id="food-items"
              required
              maxLength={300}
              value={foodItems}
              onChange={(e) => setFoodItems(e.target.value)}
              placeholder="Tap a preset above or type foods..."
              className="sc-input text-sm"
            />
          </div>

          {preview && (
            <div className="rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3 py-2.5 text-xs text-[var(--color-navy)] space-y-1">
              <div>
                Estimated: <strong className="font-mono-tabular">{preview.calories} kcal</strong> · P{' '}
                <span className="font-mono-tabular">{preview.proteinG}g</span> · C{' '}
                <span className="font-mono-tabular">{preview.carbsG}g</span> · F{' '}
                <span className="font-mono-tabular">{preview.fatG}g</span>
              </div>
              {preview.guidanceNote && <p className="m-0 text-[11px] text-[var(--color-ink-muted)]">{preview.guidanceNote}</p>}
              {preview.allergenAlert && (
                <p className="m-0 text-[11px] font-semibold text-[var(--color-danger)]">
                  Allergy Notice: {preview.allergenAlert}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="custom-kcal" className="block text-xs font-medium text-[var(--color-navy)]">
              Override calories (optional, 0–5000)
            </label>
            <input
              id="custom-kcal"
              type="text"
              inputMode="numeric"
              value={customCalories}
              onChange={(e) => setCustomCalories(e.target.value)}
              placeholder="Leave blank for automatic AI estimate"
              className="sc-input text-sm font-mono-tabular"
            />
          </div>

          {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

          {submitting && (
            <AiWorkingIndicator
              active
              label="Estimating meal nutrition & checking allergy risks..."
              detail="Calculating calorie breakdown and macro balance."
            />
          )}

          <button type="submit" disabled={submitting} className="sc-btn-primary w-full inline-flex items-center justify-center gap-2 text-sm disabled:opacity-60">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Logging meal...' : 'Log Meal'}</span>
          </button>
        </form>

        {/* Daily Summary Ring + AI Coach + Meal Log */}
        <div className="lg:col-span-7 space-y-5">
          <section className="sc-card p-5 sm:p-6 space-y-4" aria-label="Daily calorie summary">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative h-32 w-32 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 110 110" className="h-32 w-32 -rotate-90" aria-hidden="true">
                  <circle cx="55" cy="55" r="44" fill="none" stroke="#E5EAF0" strokeWidth="9" />
                  <circle
                    cx="55"
                    cy="55"
                    r="44"
                    fill="none"
                    stroke="#1877B8"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="block font-mono-tabular text-lg font-semibold text-[var(--color-navy)]">{totalCal}</span>
                  <span className="block text-[11px] text-[var(--color-ink-muted)]">/ {targetCalories} kcal</span>
                </div>
              </div>

              <div className="flex-1 w-full space-y-3">
                <div className="flex flex-wrap justify-between items-baseline gap-2">
                  <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">Daily Balance</h2>
                  <span className="font-mono-tabular text-sm text-[var(--color-ink-muted)]">
                    Remaining: {summary?.remainingCalories ?? targetCalories} kcal
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Protein', val: `${summary?.macros?.proteinG ?? 0}g` },
                    { label: 'Carbs', val: `${summary?.macros?.carbsG ?? 0}g` },
                    { label: 'Fat', val: `${summary?.macros?.fatG ?? 0}g` },
                    { label: 'Fiber', val: `${summary?.macros?.fiberG ?? 0}g` },
                  ].map((macro) => (
                    <div key={macro.label} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-center">
                      <span className="block text-xs text-[var(--color-ink-muted)]">{macro.label}</span>
                      <span className="block font-mono-tabular text-base font-semibold text-[var(--color-navy)]">{macro.val}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-[var(--color-border)] pt-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--color-navy)] inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                  <span>AI Nutrition Balance Insight</span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleDailyCoach()}
                  disabled={coaching}
                  className="text-xs font-medium text-[var(--color-primary)] hover:underline"
                >
                  {coaching ? 'Analyzing today...' : coachResult ? 'Refresh AI Advice' : 'Ask AI Nutrition Coach'}
                </button>
              </div>
              <AiWorkingIndicator
                active={coaching}
                label="Generating daily nutrition balance insight..."
                detail="Reviewing today's meals relative to your target calories and allergies."
                completedText={coachResult ? coachResult.summary : undefined}
              />
              {coachResult && (
                <div className="rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] p-3 text-xs space-y-1.5">
                  <p className="m-0 text-[var(--color-navy)]">{coachResult.summary}</p>
                  <ul className="m-0 list-disc pl-4 text-[var(--color-ink-muted)] space-y-0.5">
                    {coachResult.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* Meal Log Table */}
          <section className="sc-card p-5 space-y-3" aria-labelledby="meals-table-heading">
            <h2 id="meals-table-heading" className="text-base font-semibold text-[var(--color-navy)] m-0">
              Logged Meals ({meals.length})
            </h2>
            {loadingMeals ? (
              <p className="text-sm text-[var(--color-ink-muted)] m-0">Loading logged meals...</p>
            ) : meals.length === 0 ? (
              <p className="text-sm text-[var(--color-ink-muted)] m-0">No meals recorded for {date}.</p>
            ) : (
              <div tabIndex={0} role="region" aria-labelledby="meals-table-heading" className="sc-table-region">
                <table className="sc-table sc-table--responsive text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-[var(--color-ink-muted)]">
                      <th scope="col" className="py-2.5 pr-3 font-semibold">Meal</th>
                      <th scope="col" className="py-2.5 px-3 font-semibold">Items</th>
                      <th scope="col" className="py-2.5 px-3 font-semibold">Calories</th>
                      <th scope="col" className="py-2.5 px-3 font-semibold">Macros (P/C/F)</th>
                      <th scope="col" className="py-2.5 pl-3 font-semibold text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody>
                    {meals.map((m) => (
                      <tr key={m.id} className="border-b border-[var(--color-border)] last:border-none">
                        <th scope="row" className="py-2.5 pr-3 font-medium text-[var(--color-primary)]">
                          {m.mealType}
                        </th>
                        <td data-label="Items" className="py-2.5 px-3 text-[var(--color-ink)]">
                          {m.foodItems}
                        </td>
                        <td data-label="Calories" className="py-2.5 px-3 font-mono-tabular text-[var(--color-ink)]">
                          {m.calories} kcal
                        </td>
                        <td data-label="Macros" className="py-2.5 px-3 font-mono-tabular text-[var(--color-ink-muted)]">
                          {m.proteinG}g / {m.carbsG}g / {m.fatG}g
                        </td>
                        <td data-label="Remove" className="py-2.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteMeal(m.id)}
                            aria-label={`Delete ${m.foodItems}`}
                            className="rounded p-1 text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      <ClinicalDisclaimer text="Calorie and macronutrient figures are everyday reference estimates for dietary tracking — consult a clinician or dietitian for therapeutic nutrition plans." />
    </div>
  );
}
