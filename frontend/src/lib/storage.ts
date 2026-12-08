import type { PatientMedicalProfile, ReportAnalysisResponse } from './api';

export interface SavedLabReport {
  id: string;
  analyzedAt: string;
  report: ReportAnalysisResponse;
}

const REPORT_PREFIX = 'smartcare_lab_reports_v1_';

/** Safe per-user persistence helpers for client-side lab history and personalized calorie baselines. */
export function loadSavedReports(userId?: number | null): SavedLabReport[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${REPORT_PREFIX}${userId ?? 'guest'}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAnalyzedReport(report: ReportAnalysisResponse, userId?: number | null): SavedLabReport[] {
  const entry: SavedLabReport = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    analyzedAt: new Date().toISOString(),
    report,
  };
  const updated = [entry, ...loadSavedReports(userId)].slice(0, 12);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${REPORT_PREFIX}${userId ?? 'guest'}`, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated;
}

/**
 * Estimates a balanced daily maintenance energy target (Mifflin-St Jeor, light activity)
 * from the patient's health profile when weight, height, and age are recorded.
 */
export function estimateCalorieTargetFromProfile(profile: Partial<PatientMedicalProfile>): number | null {
  const { weightKg, heightCm, age, gender } = profile;
  if (!weightKg || !heightCm || !age) return null;
  if (weightKg < 25 || weightKg > 300 || heightCm < 90 || heightCm > 250 || age < 10 || age > 110) {
    return null;
  }
  const g = (gender ?? '').trim().toLowerCase();
  const bias = g.startsWith('f') ? -161 : 5;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + bias;
  const maintenance = Math.round((bmr * 1.375) / 50) * 50;
  return Math.min(4000, Math.max(1200, maintenance));
}
