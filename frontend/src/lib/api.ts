export interface UserSummary {
  id: number;
  fullName: string;
  email: string;
  role: 'PATIENT' | 'DOCTOR' | 'CAREGIVER' | 'ADMIN';
}

export interface UserProfile extends UserSummary {
  phoneNumber: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserSummary;
}

export interface SymptomAnalysisResponse {
  recommended_specialist: string;
  confidence: number;
  urgency: string;
  possible_categories: string[];
  guidance_steps: string[];
  red_flag_warning: string | null;
  specialist_scores: { specialist: string; score: number }[];
  model_source: string;
  disclaimer: string;
}

export interface HospitalItem {
  id: number;
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  rating: number;
  emergencyAvailable: boolean;
  phone: string;
  specialties: string[];
  distanceKm: number | null;
  source?: 'CURATED' | 'OSM';
}

export interface GeocodedPlace {
  label: string;
  lat: number;
  lng: number;
  source: string;
}

export interface DoctorItem {
  id: number;
  hospitalId: number;
  hospitalName: string;
  hospitalCity: string;
  hospitalAddress: string;
  fullName: string;
  specialization: string;
  qualification: string;
  experienceYears: number;
  rating: number;
  consultationFee: number;
  availabilityHours: string;
  teleconsultAvailable: boolean;
  distanceKm: number | null;
}

export interface BiomarkerResult {
  key: string;
  name: string;
  value: number;
  unit: string;
  reference_range: string;
  status: 'NORMAL' | 'LOW' | 'HIGH';
  plain_explanation: string;
}

export interface ReportAnalysisResponse {
  filename: string;
  summary: string;
  markers: BiomarkerResult[];
  abnormal_count: number;
  explained_terms: { term: string; explanation: string }[];
  recommended_specialist: string;
  model_source: string;
  disclaimer: string;
}

export interface Caregiver {
  id: number;
  patientUserId: number;
  fullName: string;
  age: number;
  relationship: string;
  phoneNumber: string;
  email: string | null;
  consentAcknowledged: boolean;
  safeguardingNotes: string | null;
  primaryContact: boolean;
  createdAt: string;
}

export interface SosAlert {
  id: number;
  patientUserId: number;
  caregiverId: number | null;
  caregiverName: string;
  message: string;
  locationLabel: string | null;
  latitude?: number | null;
  longitude?: number | null;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  triggeredAt: string;
  resolvedAt: string | null;
}

export interface MealLog {
  id: number;
  userId: number;
  mealType: string;
  foodItems: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  loggedDate: string;
  notes: string | null;
}

export interface DietSummary {
  date: string;
  targetCalories: number;
  totalCalories: number;
  remainingCalories: number;
  macros: { proteinG: number; carbsG: number; fatG: number; fiberG: number };
  byMealType: Record<string, number>;
  weeklyCalories: Record<string, number>;
  mealCount: number;
  disclaimer: string;
}

export interface PatientMedicalProfile {
  id: number;
  userId: number;
  age: number | null;
  gender: string | null;
  bloodGroup: string | null;
  heightCm: number | null;
  weightKg: number | null;
  allergies: string | null;
  chronicConditions: string | null;
  emergencyNotes: string | null;
  preferredLanguage: string | null;
}

export interface SymptomHistoryItem {
  id: number;
  symptoms: string;
  age: number | null;
  duration: string | null;
  severity: string;
  recommendedSpecialist: string;
  urgency: string;
  possibleCategories: string | null;
  createdAt: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const payload = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new ApiError(
      payload.message || payload.detail || `Request failed (${res.status})`,
      res.status,
      payload.fieldErrors
    );
  }
  return payload as T;
}

export const smartcareApi = {
  gatewayStatus: () => request<{ gateway: string; services: Record<string, string> }>('/api/v1/gateway/status'),

  login: (email: string, password: string) =>
    request<LoginResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: { fullName: string; email: string; phoneNumber?: string; password: string }) =>
    request<LoginResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: (token: string) => request<UserProfile>('/api/v1/users/me', {}, token),

  updateUser: (id: number, payload: { fullName: string; email: string; phoneNumber?: string }, token: string) =>
    request<UserProfile>(`/api/v1/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),

  analyzeSymptoms: (payload: { symptoms: string; age?: number; duration?: string; severity: string }) =>
    request<SymptomAnalysisResponse>('/api/v1/ai/symptoms/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  analyzeReportUpload: (formData: FormData) =>
    request<ReportAnalysisResponse>('/api/v1/ai/reports/analyze', {
      method: 'POST',
      body: formData,
    }),

  analyzeReportText: (reportText: string, filename = 'pasted-report.txt') =>
    request<ReportAnalysisResponse>('/api/v1/ai/reports/analyze-text', {
      method: 'POST',
      body: JSON.stringify({ report_text: reportText, filename }),
    }),

  parseVoiceIntent: (transcript: string) =>
    request<{ intent: string; route: string | null; extracted_symptoms: string | null; spoken_feedback: string }>(
      '/api/v1/ai/voice/intent',
      { method: 'POST', body: JSON.stringify({ transcript }) }
    ),

  searchHospitals: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<HospitalItem[]>(`/api/v1/hospitals${qs ? `?${qs}` : ''}`);
  },

  geocodeLocation: (q: string) =>
    request<GeocodedPlace[]>(`/api/v1/ai/locations/geocode?q=${encodeURIComponent(q)}`),

  searchOsmHospitals: (lat: number, lng: number, radiusKm = 15) =>
    request<HospitalItem[]>(
      `/api/v1/ai/locations/nearby-hospitals?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`
    ),

  searchDoctors: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<DoctorItem[]>(`/api/v1/doctors${qs ? `?${qs}` : ''}`);
  },

  getSpecializations: () => request<string[]>('/api/v1/doctors/specializations'),

  getMedicalProfile: (token: string) => request<PatientMedicalProfile>('/api/v1/patients/me/profile', {}, token),

  updateMedicalProfile: (payload: Partial<PatientMedicalProfile>, token: string) =>
    request<PatientMedicalProfile>('/api/v1/patients/me/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }, token),

  getSymptomHistory: (token: string) => request<SymptomHistoryItem[]>('/api/v1/patients/me/assessments', {}, token),

  saveSymptomHistory: (
    payload: {
      symptoms: string;
      age?: number;
      duration?: string;
      severity: string;
      recommendedSpecialist: string;
      urgency: string;
      possibleCategories?: string;
      guidanceSummary?: string;
    },
    token: string
  ) =>
    request<SymptomHistoryItem>('/api/v1/patients/me/assessments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, token),

  listCaregivers: (token: string) => request<Caregiver[]>('/api/v1/caretakers', {}, token),

  addCaregiver: (
    payload: {
      fullName: string;
      age: number;
      relationship: string;
      phoneNumber: string;
      email?: string;
      consentAcknowledged: boolean;
      safeguardingNotes?: string;
      primaryContact: boolean;
    },
    token: string
  ) =>
    request<Caregiver>('/api/v1/caretakers', { method: 'POST', body: JSON.stringify(payload) }, token),

  deleteCaregiver: (id: number, token: string) =>
    request<void>(`/api/v1/caretakers/${id}`, { method: 'DELETE' }, token),

  listSosAlerts: (token: string) => request<SosAlert[]>('/api/v1/sos', {}, token),

  triggerSos: (
    payload: { caregiverId?: number; message?: string; locationLabel?: string; latitude?: number; longitude?: number },
    token: string
  ) =>
    request<{ alert: SosAlert; notifiedCount: number; disclaimer: string }>(
      '/api/v1/sos/trigger',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateSosStatus: (id: number, status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED', token: string) =>
    request<SosAlert>(`/api/v1/sos/${id}/status?status=${status}`, { method: 'PATCH' }, token),

  estimateNutrition: (q: string) =>
    request<{ calories: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; matchedKnownFoods: boolean }>(
      `/api/v1/diet/estimate?q=${encodeURIComponent(q)}`
    ),

  getMeals: (date: string, token: string) =>
    request<MealLog[]>(`/api/v1/diet/meals?date=${encodeURIComponent(date)}`, {}, token),

  logMeal: (
    payload: { mealType: string; foodItems: string; calories?: number; loggedDate?: string; notes?: string },
    token: string
  ) =>
    request<MealLog>('/api/v1/diet/meals', { method: 'POST', body: JSON.stringify(payload) }, token),

  deleteMeal: (id: number, token: string) =>
    request<void>(`/api/v1/diet/meals/${id}`, { method: 'DELETE' }, token),

  getDietSummary: (date: string, targetCalories: number, token: string) =>
    request<DietSummary>(`/api/v1/diet/summary?date=${encodeURIComponent(date)}&targetCalories=${targetCalories}`, {}, token),
};
