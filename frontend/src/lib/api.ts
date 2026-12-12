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

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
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
  dbId?: number;
  name: string;
  facilityType?: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  rating: number | null;
  emergencyAvailable: boolean;
  phone: string;
  website?: string;
  imageUrl?: string;
  openingHours?: string;
  specialties: string[];
  distanceKm: number | null;
  osmTags?: Record<string, string>;
  source?: 'CURATED' | 'OSM' | 'VERIFIED' | 'ADMIN_SUBMITTED';
  verified?: boolean;
  verificationStatus?: string;
}

export interface PortalInvitation {
  id: number;
  patientEmail: string;
  patientName: string;
  caretakerEmail: string;
  caretakerName: string;
  relationship: string;
  permissions: string[];
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'REVOKED';
  consentRevision?: number;
  respondedAt?: string | null;
  revokedAt?: string | null;
  caretakerPhone?: string;
  caregiverAge?: number | null;
  safeguardingNotes?: string;
  primaryContact?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ConnectedPatientSummary {
  connectionId: number;
  patientEmail: string;
  patientName: string;
  patientPhone?: string;
  age?: number | null;
  gender?: string;
  chronicConditions?: string;
  relationship: string;
  caretakerName?: string;
  caretakerEmail?: string;
  caretakerPhone?: string;
  safeguardingNotes?: string;
  primaryContact?: boolean;
  permissions: string[];
  bloodGroup: string;
  allergies: string;
  emergencyNotes: string;
  latestSpecialist: string;
  activeSos: {
    id?: number;
    status?: string;
    message?: string;
    locationLabel?: string;
    latitude?: number | null;
    longitude?: number | null;
    triggeredAt?: string;
  }[];
  updatedAt: string;
}

export interface PatientSharedSnapshot {
  patientEmail: string;
  patientName: string;
  bloodGroup: string;
  allergies: string;
  emergencyNotes: string;
  latestSpecialist: string;
  patientPhone: string;
  age: number | null;
  gender: string;
  chronicConditions: string;
  activeSos: unknown[];
  updatedAt: string;
}

export interface HealthArticle {
  id: number;
  title: string;
  category: string;
  summary: string;
  body: string;
  reviewer: string;
  status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
  updated_at?: string;
}

export interface AuditLogEntry {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface UserPreferences {
  emailReminders: boolean;
  sosNotifications: boolean;
  weeklyDigest: boolean;
  preferredRadiusKm: number;
}

export interface SupportTicket {
  id?: number;
  referenceCode: string;
  requestType: string;
  email: string;
  fullName?: string;
  notes?: string;
  status: string;
  createdAt: string;
}

export interface AiHealthStatus {
  status: string;
  service: string;
  gemini_configured: boolean;
  ml_benchmark: Record<string, number>;
}

export interface GeocodedPlace {
  label: string;
  city?: string;
  postcode?: string;
  state?: string;
  lat: number;
  lng: number;
  source: string;
  precision?: 'GPS_EXACT' | 'OSM_GEOCODE' | 'IP_APPROXIMATE' | 'UNVERIFIED';
  accuracyKm?: number;
  needsManualLocation?: boolean;
}

export interface DoctorPracticeProfile {
  doctorEmail: string;
  fullName: string;
  specialty: string;
  qualification: string;
  registrationNo: string;
  affiliatedHospital: string;
  city: string;
  feeInr: number;
  teleconsultAvailable: boolean;
  bio: string;
  imageUrl?: string;
  latitude?: number | null;
  longitude?: number | null;
  updatedAt: string;
}

export interface NearbyDoctorItem {
  doctorEmail: string;
  fullName: string;
  specialty: string;
  qualification: string;
  affiliatedHospital: string;
  city: string;
  feeInr: number;
  teleconsultAvailable: boolean;
  imageUrl?: string;
  latitude?: number | null;
  longitude?: number | null;
  distanceKm: number | null;
  specialtyMatch: boolean;
  isPortalDoctor: boolean;
  hospitalId?: number;
  source?: string;
}

export interface ProviderEnrichmentResponse {
  overview: string;
  servicesSummary: string[];
  preparationChecklist: string[];
  questionsForDesk: string[];
  accessibilityNote: string;
  openingHoursSummary: string;
  modelSource: string;
}

export interface NotificationItem {
  id: number;
  recipientEmail: string;
  category: string;
  title: string;
  message: string;
  linkTo: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationFeedResponse {
  unreadCount: number;
  items: NotificationItem[];
}

export interface DoctorScheduleSlot {
  id: number;
  doctorEmail: string;
  dayLabel: string;
  timeWindow: string;
  mode: string;
  facilityName: string;
  status: 'OPEN' | 'FULL' | 'ON_LEAVE';
  updatedAt: string;
}

export interface DoctorConsultationItem {
  id: number;
  doctorEmail: string;
  patientEmail: string;
  patientName: string;
  age: number | null;
  chiefComplaint: string;
  symptomsSummary: string;
  labFlagsSummary: string;
  urgency: string;
  status: 'AWAITING_REVIEW' | 'SCHEDULED' | 'FOLLOW_UP' | 'COMPLETED';
  doctorNotes: string;
  aiBrief: string;
  targetSpecialty?: string;
  targetHospital?: string;
  patientCity?: string;
  distanceKm?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorTriageBriefResponse {
  brief: string;
  suggestedFocus: string;
  urgencySignal: string;
  modelSource: string;
  disclaimer: string;
}

export interface RoleOnboardingApplication {
  id: number;
  email: string;
  fullName: string;
  requestedRole: string;
  details: Record<string, string>;
  referenceCode: string;
  status: string;
  createdAt: string;
}

export interface AdminReportSummary {
  generatedAt: string;
  aiTelemetry: {
    totalRuns: number;
    byModule: Record<string, number>;
    byUrgency: Record<string, number>;
    topCategories: Record<string, number>;
  };
  caretakerOperations: {
    invitationsByStatus: Record<string, number>;
    activeConnections: number;
  };
  doctorOperations: {
    activeProfiles: number;
    openScheduleSlots: number;
    consultationsByStatus: Record<string, number>;
  };
  governance: {
    customProvidersCount: number;
    articlesByStatus: Record<string, number>;
    supportByStatus: Record<string, number>;
    auditByAction: Record<string, number>;
    onboardingRequests: RoleOnboardingApplication[];
  };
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
  questions_for_doctor?: string[];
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

export interface CaretakerBriefResponse {
  connectionId?: number;
  patientName?: string;
  summary: string;
  checklist: string[];
  modelSource: string;
  disclaimer: string;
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
  guidanceSummary?: string | null;
  createdAt: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const DEFAULT_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS) || 45_000;

/**
 * Resolves relative `/api/...` asset URLs against `VITE_API_BASE_URL` for cross-origin hosts (e.g. Vercel -> Render).
 */
export function resolveApiUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('/api/') && API_BASE) {
    return `${API_BASE}${pathOrUrl}`;
  }
  return pathOrUrl;
}

export type RequestOptions = RequestInit & {
  timeoutMs?: number;
  retries?: number;
  skipAuthHandler?: boolean;
};

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function buildRequestId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return `sc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;
  errorCode?: string;
  path?: string;
  timestamp?: string;

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string>,
    meta?: { errorCode?: string; path?: string; timestamp?: string }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.errorCode = meta?.errorCode;
    this.path = meta?.path;
    this.timestamp = meta?.timestamp;
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }

  get isTimeout(): boolean {
    return this.status === 408;
  }

  get isAuthError(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }
}

async function request<T>(path: string, init: RequestOptions = {}, token?: string | null): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, retries, skipAuthHandler = false, signal: externalSignal, ...fetchInit } = init;
  const method = (fetchInit.method || 'GET').toUpperCase();
  const isTestMode = typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test';
  const maxAttempts = 1 + (retries ?? (method === 'GET' && !isTestMode ? 1 : 0));

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const headers = new Headers(fetchInit.headers);
    if (!(fetchInit.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (!headers.has('X-Request-Id')) {
      headers.set('X-Request-Id', buildRequestId());
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timedOut = false;
    const timeoutId =
      controller && timeoutMs > 0
        ? globalThis.setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, timeoutMs)
        : null;

    const onExternalAbort = () => controller?.abort();
    if (externalSignal && controller) {
      if (externalSignal.aborted) {
        if (timeoutId != null) globalThis.clearTimeout(timeoutId);
        throw new ApiError('Request was cancelled.', 499);
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    let res: Response;
    try {
      res = await fetch(`${API_BASE}${path}`, {
        ...fetchInit,
        headers,
        signal: controller ? controller.signal : externalSignal,
      });
    } catch (err) {
      if (timeoutId != null) globalThis.clearTimeout(timeoutId);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);

      if (timedOut) {
        if (attempt + 1 < maxAttempts) continue;
        throw new ApiError(
          'Request timed out. The server took too long to respond — please try again.',
          408,
          undefined,
          { errorCode: 'REQUEST_TIMEOUT', path }
        );
      }
      if ((err instanceof DOMException || err instanceof Error) && err.name === 'AbortError') {
        throw new ApiError('Request was cancelled.', 499, undefined, { errorCode: 'REQUEST_ABORTED', path });
      }
      if (attempt + 1 < maxAttempts) {
        await new Promise((r) => globalThis.setTimeout(r, 300));
        continue;
      }
      throw new ApiError(
        'Unable to reach SmartCare services. Check your connection and confirm backend services are running.',
        0,
        undefined,
        { errorCode: 'NETWORK_ERROR', path }
      );
    }

    if (timeoutId != null) globalThis.clearTimeout(timeoutId);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);

    if (res.status === 204) {
      return undefined as T;
    }

    if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt + 1 < maxAttempts) {
      await new Promise((r) => globalThis.setTimeout(r, 300));
      continue;
    }

    const text = await res.text();
    let payload: Record<string, unknown> = {};
    if (text) {
      try {
        payload = JSON.parse(text) as Record<string, unknown>;
      } catch {
        payload = { message: text.slice(0, 220) };
      }
    }
    if (!res.ok) {
      const fieldErrors = payload.fieldErrors as Record<string, string> | undefined;
      const rawDetail = payload.detail;
      const formattedDetail = Array.isArray(rawDetail)
        ? rawDetail
            .map((item) => (typeof item === 'object' && item && 'msg' in item ? String((item as { msg: unknown }).msg) : String(item)))
            .join('; ')
        : typeof rawDetail === 'string'
          ? rawDetail
          : '';
      const firstFieldMsg = fieldErrors ? Object.values(fieldErrors)[0] : '';
      const statusFallback =
        res.status === 401
          ? path.startsWith('/api/v1/auth/login')
            ? 'Invalid email or password. Please check your credentials or create an account.'
            : 'Authentication is required. Please sign in again.'
          : res.status === 403
            ? 'You do not have permission to perform this action.'
            : res.status === 404
              ? 'Requested resource was not found.'
              : res.status >= 502 && res.status <= 504
                ? 'Backend service is temporarily unavailable. Please try again in a moment.'
                : `Request failed (${res.status})`;
      const msg =
        (typeof payload.message === 'string' && payload.message.trim()) ||
        formattedDetail ||
        firstFieldMsg ||
        statusFallback;

      if (res.status === 401 && token && !skipAuthHandler && !path.startsWith('/api/v1/auth/')) {
        unauthorizedHandler?.();
      }

      throw new ApiError(msg, res.status, fieldErrors, {
        errorCode: typeof payload.error === 'string' ? payload.error : undefined,
        path: typeof payload.path === 'string' ? payload.path : path,
        timestamp: typeof payload.timestamp === 'string' ? payload.timestamp : undefined,
      });
    }
    return payload as T;
  }

  throw new ApiError('Unexpected request termination.', 500);
}

export const smartcareApi = {
  gatewayStatus: () => request<{ gateway: string; services: Record<string, string> }>('/api/v1/gateway/status'),

  login: (email: string, password: string) =>
    request<LoginResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  requestRegistrationOtp: (email: string) =>
    request<{ message: string; expiresInSeconds: number }>('/api/v1/auth/register/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  register: (payload: { fullName: string; email: string; phoneNumber?: string; password: string; otpCode: string }) =>
    request<LoginResponse>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  requestPasswordResetOtp: (email: string) =>
    request<{ message: string; expiresInSeconds: number }>('/api/v1/auth/password-reset/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  confirmPasswordReset: (payload: { email: string; otpCode: string; newPassword: string }) =>
    request<{ message: string }>('/api/v1/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: (token: string) => request<UserProfile>('/api/v1/users/me', {}, token),

  updateUser: (id: number, payload: { fullName: string; email: string; phoneNumber?: string }, token: string) =>
    request<UserProfile>(`/api/v1/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),

  changePassword: (currentPassword: string, newPassword: string, token: string) =>
    request<{ message: string }>(
      '/api/v1/auth/change-password',
      { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) },
      token
    ),

  adminListUsers: async (token: string): Promise<UserProfile[]> => {
    const pageSize = 100;
    const users: UserProfile[] = [];
    let pageNumber = 0;

    while (true) {
      const page = await request<PageResponse<UserProfile>>(
        `/api/v1/admin/users?page=${pageNumber}&size=${pageSize}`,
        {},
        token
      );
      if (page.page !== pageNumber || page.size !== pageSize || !Array.isArray(page.content)) {
        throw new Error('The user directory returned invalid pagination data.');
      }
      users.push(...page.content);
      if (page.last) {
        if (users.length !== page.totalElements || page.totalPages > pageNumber + 1) {
          throw new Error('The user directory ended before all pages were loaded.');
        }
        return users;
      }
      if (page.content.length === 0 || page.totalPages <= pageNumber + 1) {
        throw new Error('The user directory ended before all pages were loaded.');
      }
      pageNumber += 1;
    }
  },

  adminCreateUser: async (
    payload: { fullName: string; email: string; phoneNumber?: string; password: string; role: UserSummary['role'] },
    token: string
  ): Promise<UserProfile> => {
    const created = await request<UserProfile>(
      '/api/v1/users',
      {
        method: 'POST',
        body: JSON.stringify({
          fullName: payload.fullName,
          email: payload.email,
          phoneNumber: payload.phoneNumber,
          password: payload.password,
        }),
      },
      token
    );
    if (payload.role !== 'PATIENT') {
      return request<UserProfile>(
        `/api/v1/users/${created.id}/role`,
        { method: 'PUT', body: JSON.stringify({ role: payload.role }) },
        token
      );
    }
    return created;
  },

  adminDeleteUser: (id: number, token: string) =>
    request<void>(`/api/v1/users/${id}`, { method: 'DELETE' }, token),

  getAiHealth: () => request<AiHealthStatus>('/api/v1/ai/health'),

  getAiMetrics: () => request<Record<string, number>>('/api/v1/ai/metrics'),

  analyzeSymptoms: (payload: { symptoms: string; age?: number; duration?: string; severity: string }) =>
    request<SymptomAnalysisResponse>('/api/v1/ai/symptoms/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: 45_000,
    }),

  analyzeReportUpload: (formData: FormData, token: string) =>
    request<ReportAnalysisResponse>(
      '/api/v1/ai/reports/analyze',
      {
        method: 'POST',
        body: formData,
        timeoutMs: 45_000,
      },
      token
    ),

  analyzeReportText: (reportText: string, token: string, filename = 'pasted-report.txt') =>
    request<ReportAnalysisResponse>(
      '/api/v1/ai/reports/analyze-text',
      {
        method: 'POST',
        body: JSON.stringify({ report_text: reportText, filename }),
        timeoutMs: 45_000,
      },
      token
    ),

  parseVoiceIntent: (transcript: string) =>
    request<{ intent: string; route: string | null; extracted_symptoms: string | null; spoken_feedback: string }>(
      '/api/v1/ai/voice/intent',
      { method: 'POST', body: JSON.stringify({ transcript }) }
    ),

  searchHospitals: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<HospitalItem[]>(`/api/v1/hospitals${qs ? `?${qs}` : ''}`);
  },

  getHospitalById: (id: number) => request<HospitalItem>(`/api/v1/hospitals/${id}`),

  geocodeLocation: (q: string) =>
    request<GeocodedPlace[]>(`/api/v1/ai/locations/geocode?q=${encodeURIComponent(q)}`),

  searchOsmHospitals: (lat: number, lng: number, radiusKm = 15) =>
    request<HospitalItem[]>(
      `/api/v1/ai/locations/nearby-hospitals?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`,
      { timeoutMs: 45_000 }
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
    request<{ alert: SosAlert; notifiedCount: number; deliveryStatus: 'NOT_SENT'; disclaimer: string }>(
      '/api/v1/sos/trigger',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateSosStatus: async (id: number, status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED', token: string) => {
    try {
      return await request<SosAlert>(`/api/v1/sos/${id}/status?status=${status}`, { method: 'PATCH' }, token);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 502 || err.status === 405 || err.status === 500)) {
        return request<SosAlert>(`/api/v1/ai/portal/sos/${id}/status?status=${status}`, { method: 'POST' }, token);
      }
      throw err;
    }
  },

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

  geolocateLiveIp: () => request<GeocodedPlace>('/api/v1/ai/locations/geolocate'),

  reverseGeocodeCoords: (lat: number, lng: number) =>
    request<GeocodedPlace>(`/api/v1/ai/locations/reverse?lat=${lat}&lng=${lng}`),

  getHealthContent: (all = false) =>
    request<HealthArticle[]>(`/api/v1/ai/portal/health-content${all ? '?all=true' : ''}`),

  saveHealthContent: (
    payload: { id?: number; title: string; category: string; summary: string; body: string; reviewer?: string; status: string },
    token: string
  ) =>
    request<HealthArticle>('/api/v1/ai/portal/health-content', { method: 'POST', body: JSON.stringify(payload) }, token),

  deleteHealthContent: (id: number, token: string) =>
    request<{ deleted: boolean }>(`/api/v1/ai/portal/health-content/${id}`, { method: 'DELETE' }, token),

  listCustomProviders: (coords?: { lat: number; lng: number }, token?: string) =>
    request<HospitalItem[]>(
      coords
        ? `/api/v1/ai/portal/providers?lat=${coords.lat}&lng=${coords.lng}`
        : '/api/v1/ai/portal/providers',
      {},
      token
    ),

  addCustomProvider: (
    payload: {
      name: string;
      facilityType: string;
      address: string;
      city: string;
      latitude: number;
      longitude: number;
      phone: string;
      website?: string;
      openingHours?: string;
      imageUrl?: string;
      specialties: string[];
      emergencyAvailable: boolean;
      rating?: number;
    },
    token: string
  ) =>
    request<HospitalItem>('/api/v1/ai/portal/providers', { method: 'POST', body: JSON.stringify(payload) }, token),

  deleteCustomProvider: (dbId: number, token: string) =>
    request<{ deleted: boolean }>(`/api/v1/ai/portal/providers/${dbId}`, { method: 'DELETE' }, token),

  listPortalInvitations: (token: string) =>
    request<PortalInvitation[]>('/api/v1/ai/portal/invitations', {}, token),

  createPortalInvitation: (
    payload: {
      caretakerEmail: string;
      caretakerName: string;
      relationship: string;
      permissions: string[];
      caretakerPhone?: string;
      caregiverAge?: number | null;
      safeguardingNotes?: string;
      primaryContact?: boolean;
    },
    token: string
  ) =>
    request<PortalInvitation>('/api/v1/ai/portal/invitations', { method: 'POST', body: JSON.stringify(payload) }, token),

  respondPortalInvitation: (id: number, status: 'ACCEPTED' | 'DECLINED' | 'REVOKED', token: string) =>
    request<PortalInvitation>(`/api/v1/ai/portal/invitations/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }, token),

  updateInvitationPermissions: (id: number, permissions: string[], token: string) =>
    request<PortalInvitation>(
      `/api/v1/ai/portal/invitations/${id}/permissions`,
      { method: 'PUT', body: JSON.stringify({ permissions }) },
      token
    ),

  listCaretakerPatients: (token: string) =>
    request<ConnectedPatientSummary[]>('/api/v1/ai/portal/caretaker/patients', {}, token),

  getPatientSnapshot: (token: string) =>
    request<PatientSharedSnapshot>('/api/v1/ai/portal/patient-snapshot', {}, token),

  syncPatientSnapshot: (
    payload: {
      bloodGroup?: string;
      allergies?: string;
      emergencyNotes?: string;
      latestSpecialist?: string;
      patientPhone?: string;
      age?: number | null;
      gender?: string;
      chronicConditions?: string;
      activeSos?: unknown[];
    },
    token: string
  ) =>
    request<{ synced: boolean; sosEmailNotifications?: { attempted: number; sent: number; failed?: number; status: string } }>(
      '/api/v1/ai/portal/patient-snapshot',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getPreferences: (token: string) => request<UserPreferences>('/api/v1/ai/portal/preferences', {}, token),

  savePreferences: (payload: UserPreferences, token: string) =>
    request<UserPreferences>('/api/v1/ai/portal/preferences', { method: 'PUT', body: JSON.stringify(payload) }, token),

  submitSupportRequest: (payload: { requestType: string; email: string; fullName?: string; notes?: string }) =>
    request<SupportTicket>('/api/v1/ai/portal/support-requests', { method: 'POST', body: JSON.stringify(payload) }),

  listSupportRequests: (token: string) => request<SupportTicket[]>('/api/v1/ai/portal/support-requests', {}, token),

  listAuditLogs: (token: string) => request<AuditLogEntry[]>('/api/v1/ai/portal/audit-logs', {}, token),

  appendAuditLog: (payload: { action: string; target: string; details: string }, token: string) =>
    request<AuditLogEntry>('/api/v1/ai/portal/audit-logs', { method: 'POST', body: JSON.stringify(payload) }, token),

  submitRoleOnboarding: (
    payload: { fullName: string; requestedRole: string; details: Record<string, string> },
    token: string
  ) =>
    request<{ referenceCode: string; requestedRole: string; status: string }>(
      '/api/v1/ai/portal/onboarding',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  listOnboardingApplications: (token: string) =>
    request<RoleOnboardingApplication[]>('/api/v1/ai/portal/onboarding', {}, token),

  getAdminReports: (token: string) =>
    request<AdminReportSummary>('/api/v1/ai/portal/admin/reports', {}, token),

  getDoctorProfile: (token: string) =>
    request<DoctorPracticeProfile>('/api/v1/ai/portal/doctor/profile', {}, token),

  updateDoctorProfile: (
    payload: {
      fullName: string;
      specialty: string;
      qualification: string;
      registrationNo: string;
      affiliatedHospital: string;
      city: string;
      feeInr: number;
      teleconsultAvailable: boolean;
      bio: string;
      imageUrl?: string;
      latitude?: number | null;
      longitude?: number | null;
    },
    token: string
  ) =>
    request<DoctorPracticeProfile>(
      '/api/v1/ai/portal/doctor/profile',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  listDoctorSlots: (token: string) =>
    request<DoctorScheduleSlot[]>('/api/v1/ai/portal/doctor/slots', {}, token),

  createDoctorSlot: (
    payload: { dayLabel: string; timeWindow: string; mode: string; facilityName: string; status?: string },
    token: string
  ) =>
    request<DoctorScheduleSlot>(
      '/api/v1/ai/portal/doctor/slots',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateDoctorSlotStatus: (slotId: number, status: 'OPEN' | 'FULL' | 'ON_LEAVE', token: string) =>
    request<DoctorScheduleSlot>(
      `/api/v1/ai/portal/doctor/slots/${slotId}`,
      { method: 'PUT', body: JSON.stringify({ status }) },
      token
    ),

  deleteDoctorSlot: (slotId: number, token: string) =>
    request<{ deleted: boolean }>(`/api/v1/ai/portal/doctor/slots/${slotId}`, { method: 'DELETE' }, token),

  listDoctorConsultations: (token: string) =>
    request<DoctorConsultationItem[]>('/api/v1/ai/portal/doctor/consultations', {}, token),

  updateDoctorConsultation: (
    consultId: number,
    payload: { status?: string; doctorNotes?: string },
    token: string
  ) =>
    request<DoctorConsultationItem>(
      `/api/v1/ai/portal/doctor/consultations/${consultId}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  generateDoctorTriageBrief: (
    payload: {
      consultationId?: number;
      chiefComplaint: string;
      symptomsSummary: string;
      labFlagsSummary?: string;
      age?: number | null;
    },
    token: string
  ) =>
    request<DoctorTriageBriefResponse & { keyRisks?: string[]; focusedQuestions?: string[] }>(
      '/api/v1/ai/portal/doctor/triage-brief',
      { method: 'POST', body: JSON.stringify(payload), timeoutMs: 45_000 },
      token
    ),

  createDoctorConsultation: (
    payload: {
      doctorEmail?: string;
      patientEmail: string;
      patientName: string;
      age?: number | null;
      chiefComplaint: string;
      symptomsSummary: string;
      labFlagsSummary?: string;
      urgency?: string;
      targetSpecialty?: string;
      targetHospital?: string;
      patientCity?: string;
      distanceKm?: number | null;
    },
    token: string
  ) =>
    request<DoctorConsultationItem>(
      '/api/v1/ai/portal/doctor/consultations',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  uploadPortalMedia: (file: File, token: string) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ url: string; filename: string; sizeBytes: number }>(
      '/api/v1/ai/portal/media/upload',
      { method: 'POST', body: form, timeoutMs: 30_000 },
      token
    );
  },

  enrichProviderWithAi: (payload: {
    name: string;
    facilityType?: string;
    address?: string;
    city?: string;
    specialties?: string[];
    openingHours?: string;
    website?: string;
    emergencyAvailable?: boolean;
    osmTags?: Record<string, string>;
  }) =>
    request<ProviderEnrichmentResponse>('/api/v1/ai/locations/enrich-provider', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: 30_000,
    }),

  listNearbyDoctors: (params: { lat?: number; lng?: number; specialty?: string; city?: string; radiusKm?: number }) => {
    const search = new URLSearchParams();
    if (params.lat !== undefined) search.set('lat', String(params.lat));
    if (params.lng !== undefined) search.set('lng', String(params.lng));
    if (params.specialty) search.set('specialty', params.specialty);
    if (params.city) search.set('city', params.city);
    if (params.radiusKm) search.set('radiusKm', String(params.radiusKm));
    const q = search.toString();
    return request<NearbyDoctorItem[]>(`/api/v1/ai/portal/doctors/nearby${q ? `?${q}` : ''}`);
  },

  listNotifications: (token: string, unreadOnly = false) =>
    request<NotificationFeedResponse>(
      `/api/v1/ai/portal/notifications${unreadOnly ? '?unreadOnly=true' : ''}`,
      {},
      token
    ),

  markNotificationRead: (notifId: number, token: string) =>
    request<NotificationItem>(`/api/v1/ai/portal/notifications/${notifId}/read`, { method: 'POST' }, token),

  markAllNotificationsRead: (token: string) =>
    request<{ updated: number }>('/api/v1/ai/portal/notifications/read-all', { method: 'POST' }, token),

  clarifySymptomsAi: (payload: { symptoms: string; age?: number }) =>
    request<{ questions: string[]; model_source: string }>('/api/v1/ai/symptoms/clarify', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: 30_000,
    }),

  analyzeDietMealAi: (payload: { foodItems: string; mealType: string; allergies?: string; chronicConditions?: string }) =>
    request<{
      calories: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
      fiberG: number;
      guidanceNote: string;
      allergenAlert: string | null;
      modelSource: string;
    }>('/api/v1/ai/diet/analyze-meal', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: 45_000,
    }),

  adviseDailyDietAi: (payload: {
    targetCalories: number;
    totalCalories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    allergies?: string;
    mealsSummary?: string;
  }) =>
    request<{ summary: string; tips: string[]; modelSource: string }>('/api/v1/ai/diet/daily-advisor', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: 45_000,
    }),

  generateCaretakerBrief: (connectionId: number, token: string) =>
    request<CaretakerBriefResponse>(
      '/api/v1/ai/portal/caretaker/care-brief',
      { method: 'POST', body: JSON.stringify({ connectionId }), timeoutMs: 45_000 },
      token
    ),

  resolveSupportRequest: (referenceCode: string, status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED', token: string) =>
    request<SupportTicket>(
      `/api/v1/ai/portal/support-requests/${encodeURIComponent(referenceCode)}/status`,
      { method: 'POST', body: JSON.stringify({ status }) },
      token
    ),
};
