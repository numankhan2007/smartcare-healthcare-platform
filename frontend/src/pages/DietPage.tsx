import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Utensils } from 'lucide-react';
import { DietSummary, MealLog, smartcareApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { estimateCalorieTargetFromProfile } from '../lib/storage';
import { MedicalDisclaimer } from '../components/MedicalDisclaimer';
import { SignedOutShowcase } from '../components/SignedOutShowcase';

const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'] as const;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function DietPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token } = useAuth();
  const [date, setDate] = useState(todayIso());
  const [targetCalories, setTargetCalories] = useState(2000);
  const [personalizedGoal, setPersonalizedGoal] = useState(false);
  const [goalOverridden, setGoalOverridden] = useState(false);
  const [meals, setMeals] = useState<MealLog[]>([]);
  const [summary, setSummary] = useState<DietSummary | null>(null);

  const [mealType, setMealType] = useState<(typeof MEAL_TYPES)[number]>('BREAKFAST');
  const [foodItems, setFoodItems] = useState('');
  const [customCalories, setCustomCalories] = useState('');
  const [preview, setPreview] = useState<{ calories: number; proteinG: number; carbsG: number; fatG: number } | null>(null);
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
        const estimated = estimateCalorieTargetFromProfile(prof);
        if (estimated) {
          setTargetCalories(estimated);
          setPersonalizedGoal(true);
        }
      })
      .catch(() => {});
  }, [token, goalOverridden]);

  useEffect(() => {
    if (!token) return;
    loadDietData(date, targetCalories, token).catch((err) =>
      setError(err instanceof Error ? err.message : 'Failed to load diet summary.')
    );
  }, [token, date, targetCalories]);

  useEffect(() => {
    if (foodItems.trim().length < 2) {
      setPreview(null);
      return;
    }
    const id = setTimeout(() => {
      smartcareApi
        .estimateNutrition(foodItems.trim())
        .then((est) => setPreview(est))
        .catch(() => setPreview(null));
    }, 250);
    return () => clearTimeout(id);
  }, [foodItems]);

  async function handleLogMeal(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    try {
      await smartcareApi.logMeal(
        {
          mealType,
          foodItems: foodItems.trim(),
          calories: customCalories.trim() ? Number(customCalories) : undefined,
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
    }
  }

  async function handleDeleteMeal(id: number) {
    if (!token) return;
    await smartcareApi.deleteMeal(id, token);
    await loadDietData(date, targetCalories, token);
    onAnnounce('Meal entry removed.');
  }

  if (!token) {
    return (
      <SignedOutShowcase
        eyebrow="Daily Nutrition"
        title="Diet & Calorie Summary"
        subtitle="Record breakfast, lunch, dinner, and snacks with automated calorie, protein, carbohydrate, fat, and fiber estimates."
        icon={Utensils}
        imageSrc="/images/nutrition-balance.webp"
        previewHeading="Structured Daily Nutritional Balance"
        ctaLabel="Sign in to track diet"
        disclaimerText="Calorie and nutrient figures are automated estimates intended for everyday dietary awareness."
        features={[
          {
            title: 'Automatic Meal Nutrient Parsing',
            detail: 'Type everyday foods such as idli with sambar or oatmeal with banana for instant macro estimates.',
          },
          {
            title: 'Custom Daily Energy Targets',
            detail: 'Set your personal daily kcal target and track remaining balance cleanly with live goal progress.',
          },
          {
            title: 'Macronutrient History Log',
            detail: 'Review protein, carbs, fats, and dietary fiber grouped by meal slot and date.',
          },
        ]}
      />
    );
  }

  const totalCal = summary?.totalCalories ?? 0;
  const pct = Math.min(100, Math.round((totalCal / Math.max(1, targetCalories)) * 100));
  const circumference = 2 * Math.PI * 44;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
            Daily Nutrition
          </span>
          <h1 className="text-2xl font-semibold text-[var(--color-ink)] sm:text-4xl m-0">
            Diet &amp; Calorie Tracking
          </h1>
          <p className="mt-1 text-base leading-relaxed text-[var(--color-ink-muted)] max-w-[65ch] m-0">
            Log daily meals and monitor estimated calories, protein, carbohydrates, fat, and fiber.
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
              value={targetCalories}
              onChange={(e) => {
                setGoalOverridden(true);
                setPersonalizedGoal(false);
                setTargetCalories(Math.max(500, Number(e.target.value) || 2000));
              }}
              className="sc-input text-sm py-2 sm:w-32 font-mono-tabular"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Log Meal Form */}
        <form onSubmit={handleLogMeal} className="sc-card p-6 sm:p-7 space-y-4 lg:col-span-5">
          <h2 className="text-lg font-semibold text-[var(--color-ink)]">Record Food Intake</h2>

          <fieldset className="space-y-2 border-0 p-0 m-0">
            <legend className="text-sm font-medium text-[var(--color-ink)]">Meal Slot</legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {MEAL_TYPES.map((slot) => (
                <label
                  key={slot}
                  className={`flex min-h-11 items-center justify-center rounded-lg border py-2 text-xs sm:text-sm font-medium cursor-pointer ${
                    mealType === slot
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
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

          <div className="space-y-1">
            <label htmlFor="food-items" className="block text-sm font-medium text-[var(--color-ink)]">
              Food items <span aria-hidden="true">*</span>
            </label>
            <span id="food-hint" className="block text-xs text-[var(--color-ink-muted)]">
              Describe what you ate (e.g., &ldquo;2 idli with sambar and coffee&rdquo; or &ldquo;rice dal salad&rdquo;).
            </span>
            <input
              id="food-items"
              required
              aria-describedby="food-hint"
              value={foodItems}
              onChange={(e) => setFoodItems(e.target.value)}
              placeholder="e.g., oatmeal banana almonds"
              className="sc-input"
            />
          </div>

          {preview && (
            <div className="rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3 py-2 text-xs text-[var(--color-ink)]">
              Estimated: <strong className="font-mono-tabular">{preview.calories} kcal</strong> · P{' '}
              <span className="font-mono-tabular">{preview.proteinG}g</span> · C{' '}
              <span className="font-mono-tabular">{preview.carbsG}g</span> · F{' '}
              <span className="font-mono-tabular">{preview.fatG}g</span>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="custom-kcal" className="block text-xs font-medium text-[var(--color-ink)]">
              Override calories (optional)
            </label>
            <input
              id="custom-kcal"
              type="text"
              inputMode="numeric"
              value={customCalories}
              onChange={(e) => setCustomCalories(e.target.value)}
              placeholder="Leave blank to auto-estimate"
              className="sc-input text-sm font-mono-tabular"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-xs text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <button type="submit" className="sc-btn-primary w-full inline-flex items-center justify-center gap-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Log Meal</span>
          </button>
        </form>

        {/* Daily Summary Ring + Macros */}
        <div className="lg:col-span-7 space-y-5">
          <section className="sc-card-gradient p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-6" aria-label="Daily calorie summary">
            <div className="relative h-32 w-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 110 110" className="h-32 w-32 -rotate-90" aria-hidden="true">
                <circle cx="55" cy="55" r="44" fill="none" stroke="#DCE6EC" strokeWidth="9" />
                <circle
                  cx="55"
                  cy="55"
                  r="44"
                  fill="none"
                  stroke="#196473"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute text-center">
                <span className="block font-mono-tabular text-lg font-semibold text-[var(--color-ink)]">{totalCal}</span>
                <span className="block text-[11px] text-[var(--color-ink-muted)]">/ {targetCalories} kcal</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              <div className="flex justify-between items-baseline">
                <h2 className="text-lg font-semibold text-[var(--color-ink)] m-0">Daily Balance</h2>
                <span className="font-mono-tabular text-sm text-[var(--color-ink-muted)]">
                  Remaining: {summary?.remainingCalories ?? targetCalories} kcal
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Protein', val: `${summary?.macros.proteinG ?? 0}g` },
                  { label: 'Carbs', val: `${summary?.macros.carbsG ?? 0}g` },
                  { label: 'Fat', val: `${summary?.macros.fatG ?? 0}g` },
                  { label: 'Fiber', val: `${summary?.macros.fiberG ?? 0}g` },
                ].map((macro) => (
                  <div key={macro.label} className="rounded-lg border border-[var(--color-border)] bg-white p-3 text-center">
                    <span className="block text-xs text-[var(--color-ink-muted)]">{macro.label}</span>
                    <span className="block font-mono-tabular text-base font-semibold text-[var(--color-ink)]">{macro.val}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Meal Log Table */}
          <section className="sc-card p-5 space-y-3" aria-labelledby="meals-table-heading">
            <h2 id="meals-table-heading" className="text-base font-semibold text-[var(--color-ink)]">
              Logged Meals ({meals.length})
            </h2>
            {meals.length === 0 ? (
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
                            onClick={() => handleDeleteMeal(m.id)}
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

      <MedicalDisclaimer text={summary?.disclaimer ?? 'Calorie and nutrient figures are automated estimates intended for dietary awareness.'} />
    </div>
  );
}
