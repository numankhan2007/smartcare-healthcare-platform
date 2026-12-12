import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import { ErrorBoundary } from '../components/guards/ErrorBoundary';
import { ApiError, resolveApiUrl, smartcareApi } from '../lib/api';

describe('SmartCare Healthcare Platform UI & Journeys', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        const u = String(url);
        if (u.includes('/api/v1/ai/locations/geolocate')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                label: 'Mumbai, Maharashtra',
                lat: 19.076,
                lng: 72.8777,
                source: 'IP_GEOLOCATION',
              }),
          });
        }
        if (u.includes('/api/v1/ai/portal/doctor/profile')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                doctorEmail: 'dr.kavya@smartcare.health',
                fullName: 'Dr. Kavya Nair',
                specialty: 'Neurologist',
                qualification: 'MD, DM (Neurology)',
                registrationNo: 'NMC-KA-44812',
                affiliatedHospital: 'ClearView Multispecialty Hospital',
                city: 'Multi-City',
                feeInr: 800,
                teleconsultAvailable: true,
                bio: 'Neurology & migraine specialist.',
                updatedAt: new Date().toISOString(),
              }),
          });
        }
        if (u.includes('/api/v1/ai/portal/doctor/consultations')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  id: 1,
                  doctorEmail: 'dr.kavya@smartcare.health',
                  patientEmail: 'arun@smartcare.health',
                  patientName: 'Arun Kumar',
                  age: 34,
                  chiefComplaint: 'Recurring throbbing left-sided headache',
                  symptomsSummary: 'Duration 3 days, mild nausea',
                  labFlagsSummary: 'Hemoglobin 10.4 g/dL (LOW)',
                  urgency: 'MODERATE',
                  status: 'AWAITING_REVIEW',
                  doctorNotes: '',
                  aiBrief: '',
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              ]),
          });
        }
        if (u.includes('/api/v1/ai/portal/doctor/slots')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  id: 1,
                  doctorEmail: 'dr.kavya@smartcare.health',
                  dayLabel: 'Mon - Wed',
                  timeWindow: '09:30 AM - 01:00 PM',
                  mode: 'In-Person',
                  facilityName: 'ClearView OPD',
                  status: 'OPEN',
                  updatedAt: new Date().toISOString(),
                },
              ]),
          });
        }
        if (u.includes('/api/v1/ai/portal/admin/reports')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                generatedAt: new Date().toISOString(),
                aiTelemetry: {
                  totalRuns: 14,
                  byModule: { SYMPTOM_TRIAGE: 8, LAB_REPORT: 4, DOCTOR_BRIEF: 2 },
                  byUrgency: { MODERATE: 10, URGENT: 2, LOW: 2 },
                  topCategories: { Neurologist: 6, Cardiologist: 4 },
                },
                caretakerOperations: { invitationsByStatus: { ACCEPTED: 2 }, activeConnections: 2 },
                doctorOperations: { activeProfiles: 1, openScheduleSlots: 3, consultationsByStatus: { AWAITING_REVIEW: 2 } },
                governance: {
                  customProvidersCount: 1,
                  articlesByStatus: { PUBLISHED: 4 },
                  supportByStatus: { OPEN: 1 },
                  auditByAction: { USER_CREATED: 2 },
                  onboardingRequests: [],
                },
              }),
          });
        }
        if (u.includes('/api/v1/gateway/status')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ gateway: 'UP', services: { 'user-service': 'UP' } }),
          });
        }
        if (u.includes('/api/v1/doctors/specializations')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () => JSON.stringify(['Cardiologist', 'Neurologist']),
          });
        }
        if (u.includes('/api/v1/ai/portal/caretaker/care-brief')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                connectionId: 1,
                patientName: 'Arun Kumar',
                summary: 'Patient reports stable symptoms with mild daytime fatigue. Check hydration and rest.',
                checklist: ['Confirm evening hydration', 'Verify emergency phone reachability'],
                modelSource: 'google-gemini+caretaker-brief',
                disclaimer: 'Informational caregiver summary only.',
              }),
          });
        }
        if (u.includes('/api/v1/ai/diet/analyze-meal')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                mealType: 'LUNCH',
                foodItems: '2 chapatis and dal',
                calories: 440,
                proteinG: 16,
                carbsG: 62,
                fatG: 12,
                guidanceNote: 'Balanced fiber and plant protein lunch.',
                allergenAlert: null,
                modelSource: 'google-gemini+diet-advisor',
              }),
          });
        }
        if (u.includes('/api/v1/diet/summary')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                date: '2026-12-08',
                targetCalories: 2000,
                totalCalories: 0,
                remainingCalories: 2000,
                calorieGoalPercent: 0,
                macros: { proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
              }),
          });
        }
        if (u.includes('/api/v1/diet')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () => JSON.stringify([]),
          });
        }
        if (u.includes('/api/v1/users/me')) {
          const storedRaw = window.localStorage.getItem('smartcare_user');
          const storedUser = storedRaw
            ? JSON.parse(storedRaw)
            : { id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', phoneNumber: '+91-9876543210', role: 'PATIENT' };
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () => JSON.stringify(storedUser),
          });
        }
        if (u.includes('/api/v1/ai/portal/health-content')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  id: 1,
                  title: 'Recognizing Urgent vs. Routine Symptoms',
                  category: 'Emergency Preparedness',
                  summary: 'Clear warning signs for urgent hospital evaluation.',
                  body: 'Seek immediate emergency attention for severe chest pain.',
                  reviewer: 'Clinical Advisory Board',
                  status: 'PUBLISHED',
                },
              ]),
          });
        }
        if (u.includes('/api/v1/ai/portal/caretaker/patients')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  connectionId: 1,
                  patientEmail: 'arun@smartcare.health',
                  patientName: 'Arun Kumar',
                  patientPhone: '+91-9876543210',
                  age: 34,
                  gender: 'Male',
                  chronicConditions: 'Migraine triggers (monitored)',
                  relationship: 'Family Member',
                  caretakerName: 'Meera Sundaram',
                  caretakerEmail: 'meera.caregiver@smartcare.health',
                  caretakerPhone: '+91-9876502233',
                  safeguardingNotes: 'Primary family emergency contact approved.',
                  primaryContact: true,
                  permissions: ['HEALTH_SUMMARY', 'SOS_ALERTS'],
                  bloodGroup: 'O+',
                  allergies: 'Dust allergy',
                  emergencyNotes: 'Primary emergency contact approved.',
                  latestSpecialist: 'General Physician',
                  activeSos: [],
                  updatedAt: new Date().toISOString(),
                },
              ]),
          });
        }
        if (u.includes('/api/v1/ai/health')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ status: 'UP', service: 'smartcare-ai-service' }),
          });
        }
        if (u.includes('/api/v1/patients/me/profile')) {
          return Promise.resolve({ ok: true, status: 200, text: async () => JSON.stringify({ age: 34 }) });
        }
        if (u.includes('/api/v1/ai/portal/notifications/read-all')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ updated: 1 }),
          });
        }
        if (u.includes('/api/v1/ai/portal/notifications')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                unreadCount: 1,
                items: [
                  {
                    id: 91,
                    recipientEmail: 'arun@smartcare.health',
                    category: 'CONSULTATION',
                    title: 'Nearby Doctor Update',
                    message: 'Your pre-visit triage note has been queued.',
                    linkTo: '/history',
                    isRead: false,
                    createdAt: new Date().toISOString(),
                  },
                ],
              }),
          });
        }
        if (u.includes('/api/v1/ai/portal/doctors/nearby')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  doctorEmail: 'dr.kavya@smartcare.health',
                  fullName: 'Dr. Kavya Nair',
                  specialty: 'Neurologist',
                  qualification: 'MD, DM (Neurology)',
                  affiliatedHospital: 'ClearView Multispecialty Hospital',
                  city: 'Mumbai',
                  feeInr: 800,
                  teleconsultAvailable: true,
                  imageUrl: '/api/v1/ai/portal/media/doc-sample.png',
                  distanceKm: 3.2,
                  specialtyMatch: true,
                  isPortalDoctor: true,
                },
              ]),
          });
        }
        if (u.includes('/api/v1/ai/locations/enrich-provider')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                overview: 'Verified multispecialty care hospital in Mumbai.',
                servicesSummary: ['Listed care focus: Cardiology, Emergency'],
                preparationChecklist: ['Carry photo ID and medical history'],
                questionsForDesk: ['Confirm doctor OPD availability today'],
                accessibilityNote: 'Wheelchair entrance confirmed on directory.',
                openingHoursSummary: 'Open 24/7 for emergency intake.',
                modelSource: 'google-gemini-provider-guide',
              }),
          });
        }
        if (u.includes('/api/v1/admin/users')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                  content: [
                    { id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' },
                    { id: 4, fullName: 'Admin User', email: 'admin@smartcare.health', role: 'ADMIN' },
                  ],
                  page: 0,
                  size: 100,
                  totalElements: 2,
                  totalPages: 1,
                  first: true,
                  last: true,
                }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => JSON.stringify([]),
        });
      })
    );
  });

  it('renders dedicated minimal Landing page with portal CTA and no unauthenticated top navbar page redirections', () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /healthcare clarity in one calm place/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open smartcare portal/i })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: /create account/i })).toHaveAttribute('href', '/register');
    expect(screen.queryByRole('link', { name: /^find care$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^symptom check$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^lab reports$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /terms and conditions/i })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: /medical disclaimer/i })).toHaveAttribute('href', '/medical-disclaimer');
  });

  it('requires login before opening Find Care and renders Find Care when signed in', async () => {
    const guestRender = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/find-care']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /sign in to smartcare/i })).toBeInTheDocument();
    guestRender.unmount();

    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/find-care']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /find hospitals & specialists near you/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /use live location|detecting location/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /24\/7 emergency/i })).toBeInTheDocument();
    const regionMatches = await screen.findAllByText(/mumbai, maharashtra/i);
    expect(regionMatches.length).toBeGreaterThan(0);
    expect(await screen.findByRole('option', { name: 'Neurologist' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /openstreetmap interactive map of nearby hospitals/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /proximity radar/i })).not.toBeInTheDocument();
  });

  it('enforces multi-step validation and urgent escalation banner on guided Symptom Check when signed in', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/symptom-check']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /symptom assessment/i })).toBeInTheDocument();

    // Prevent empty step advancement
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/please enter your main symptom/i);

    // Quick category symptom chip populates main symptom cleanly
    fireEvent.click(screen.getByRole('button', { name: /throbbing migraine headache/i }));
    const mainInput = screen.getByLabelText(/main symptom or concern/i) as HTMLInputElement;
    expect(mainInput.value).toBe('Throbbing migraine headache');

    // Urgent symptom keywords trigger immediate emergency banner without waiting for AI call
    fireEvent.change(mainInput, { target: { value: 'Severe chest pain and shortness of breath' } });
    expect(screen.getByRole('heading', { level: 2, name: /urgent medical attention recommended/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByRole('heading', { level: 2, name: /symptom details/i })).toBeInTheDocument();
  });

  it('supports lab report sample loading when authenticated and password visibility toggles on login', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    const reportsView = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reports']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /load sample cbc & lipid report/i }));
    const textarea = screen.getByLabelText(/or paste lab report text/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('Hemoglobin');
    reportsView.unmount();

    window.localStorage.clear();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );
    const pwdInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
    expect(pwdInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(pwdInput.type).toBe('text');
  });

  it('enforces RBAC so unauthenticated users redirect to login and PATIENT users are blocked from Admin Portal', async () => {
    const unauthRender = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /sign in to smartcare/i })).toBeInTheDocument();
    unauthRender.unmount();

    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /access restricted/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to your portal/i })).toHaveAttribute('href', '/dashboard');
  });

  it('loads all admin user pages instead of stopping at the first 100 records', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: index + 1,
      fullName: `Patient ${index + 1}`,
      email: `patient${index + 1}@example.test`,
      phoneNumber: null,
      role: 'PATIENT' as const,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    }));
    const pageResponse = (content: typeof firstPage, page: number, last: boolean) => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          content,
          page,
          size: 100,
          totalElements: 101,
          totalPages: 2,
          first: page === 0,
          last,
        }),
    });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(pageResponse(firstPage, 0, false))
      .mockResolvedValueOnce(pageResponse([
        {
          id: 101,
          fullName: 'Patient 101',
          email: 'patient101@example.test',
          phoneNumber: null,
          role: 'PATIENT' as const,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ], 1, true));
    vi.stubGlobal('fetch', fetchMock);

    const users = await smartcareApi.adminListUsers('admin-token');

    expect(users).toHaveLength(101);
    expect(users.at(-1)?.id).toBe(101);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/admin/users?page=0&size=100');
    expect(String(fetchMock.mock.calls[1][0])).toContain('/api/v1/admin/users?page=1&size=100');
  });

  it('rejects an incomplete admin user pagination response instead of showing partial results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        content: [],
        page: 0,
        size: 100,
        totalElements: 101,
        totalPages: 2,
        first: true,
        last: false,
      }),
    }));

    await expect(smartcareApi.adminListUsers('admin-token')).rejects.toThrow(
      'The user directory ended before all pages were loaded.'
    );
  });

  it('rejects a premature last-page marker when the response declares more users', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        content: [{
          id: 1,
          fullName: 'Patient 1',
          email: 'patient1@example.test',
          role: 'PATIENT',
          phoneNumber: null,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        }],
        page: 0,
        size: 100,
        totalElements: 101,
        totalPages: 2,
        first: true,
        last: true,
      }),
    }));

    await expect(smartcareApi.adminListUsers('admin-token')).rejects.toThrow(
      'The user directory ended before all pages were loaded.'
    );
  });

  it('renders role-categorized Admin Users console without role-change dropdowns and allows Add New User', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-admin-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 4, fullName: 'Admin User', email: 'admin@smartcare.health', role: 'ADMIN' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin/users']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /users categorized by role/i })).toBeInTheDocument();
    expect(await screen.findByText('arun@smartcare.health')).toBeInTheDocument();
    expect(screen.getByText(/PATIENT \(Fixed\)/i)).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /role for arun patient/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add new user/i }));
    expect(screen.getByRole('heading', { level: 2, name: /add new platform account/i })).toBeInTheDocument();
  });

  it('validates role-specific registration requirements and renders public medical disclaimer page', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByRole('heading', { level: 1, name: /create your smartcare account/i })).toBeInTheDocument();

    // Switch user type dynamically and assert role-specific requirements update
    fireEvent.click(screen.getByRole('radio', { name: /doctor/i }));
    expect(screen.getByLabelText(/affiliated hospital \/ clinic/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/medical registration number/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /caretaker/i }));
    expect(screen.getByLabelText(/caretaker age/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /patient/i }));
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Maya Rao' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'maya@smartcare.health' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'SmartCare@123' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'Mismatch@123' } });
    fireEvent.submit(screen.getByRole('button', { name: /send verification otp/i }).closest('form')!);

    expect(screen.getByRole('alert')).toHaveTextContent(/passwords do not match/i);

    const disclaimerLinks = screen.getAllByRole('link', { name: /medical disclaimer/i });
    fireEvent.click(disclaimerLinks[0]);
    expect(await screen.findByRole('heading', { level: 1, name: /medical disclaimer/i })).toBeInTheDocument();
  });

  it('renders Caretaker Workspace with connected consented patients for CAREGIVER role', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-cg-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 2, fullName: 'Meera Caretaker', email: 'meera@smartcare.health', role: 'CAREGIVER' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/caretaker/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /caretaker workspace/i })).toBeInTheDocument();
    expect(await screen.findByText('Arun Kumar')).toBeInTheDocument();
  });

  it('renders unique Doctor Portal for DOCTOR role and blocks PATIENT accounts from Doctor Workspace', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-doctor-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 3, fullName: 'Dr. Kavya Nair', email: 'dr.kavya@smartcare.health', role: 'DOCTOR' })
    );

    const docRender = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/doctor/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /welcome, dr\. kavya nair/i })).toBeInTheDocument();
    expect(await screen.findByText(/recurring throbbing left-sided headache/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /diet & health/i })).not.toBeInTheDocument();
    docRender.unmount();

    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/doctor/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /access restricted/i })).toBeInTheDocument();
  });

  it('renders Detailed Admin Operations Report with AI telemetry and CSV export', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-admin-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 4, fullName: 'Admin User', email: 'admin@smartcare.health', role: 'ADMIN' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin/reports']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /detailed platform operations report/i })).toBeInTheDocument();
    expect(await screen.findByText(/account composition by taken role/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
  });

  it('allows typing full multi-char text in Symptom Details without freezing', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/symptom-check']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    const mainInput = (await screen.findByLabelText(/main symptom or concern/i)) as HTMLInputElement;
    fireEvent.change(mainInput, { target: { value: 'Persistent sore throat' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    const detailArea = screen.getByLabelText(/describe what it feels like/i) as HTMLTextAreaElement;
    fireEvent.change(detailArea, { target: { value: 'Sore throat started yesterday with mild chills' } });
    expect(detailArea.value).toBe('Sore throat started yesterday with mild chills');
  });

  it('opens /caretaker/patients without hardcoded id and generates AI Care Brief', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-cg-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 2, fullName: 'Meera Caretaker', email: 'meera@smartcare.health', role: 'CAREGIVER' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/caretaker/patients']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /arun kumar/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /generate ai care brief/i }));
    expect(await screen.findByText(/patient reports stable symptoms/i)).toBeInTheDocument();
    expect(screen.getByText(/confirm evening hydration/i)).toBeInTheDocument();
  });

  it('hydrates phone number in Settings and allows Diet goal editing cleanly', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({
        id: 1,
        fullName: 'Arun Patient',
        email: 'arun@smartcare.health',
        phoneNumber: '+91-9988776655',
        role: 'PATIENT',
      })
    );

    const settingsRender = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/settings']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    const phoneField = (await screen.findByLabelText(/phone number/i)) as HTMLInputElement;
    expect(phoneField.value).toBe('+91-9988776655');
    expect(screen.getByLabelText(/full name \*/i)).toBeInTheDocument();
    settingsRender.unmount();

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/health-tracking']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    const goalInput = (await screen.findByLabelText(/daily goal \(kcal\)/i)) as HTMLInputElement;
    fireEvent.change(goalInput, { target: { value: '' } });
    expect(goalInput.value).toBe('');
    fireEvent.change(goalInput, { target: { value: '1850' } });
    expect(goalInput.value).toBe('1850');
    fireEvent.blur(goalInput);
    expect(goalInput.value).toBe('1850');
  });

  it('renders dedicated 404 page with attempted path for guests and role-aware return link for signed-in users', async () => {
    const guestRender = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/non-existent-care-route']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /couldn't find that smartcare page/i })).toBeInTheDocument();
    expect(screen.getByText('/non-existent-care-route')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /return home/i })).toHaveAttribute('href', '/');
    guestRender.unmount();

    window.localStorage.setItem('smartcare_access_token', 'fake-doctor-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 3, fullName: 'Dr. Kavya Nair', email: 'dr.kavya@smartcare.health', role: 'DOCTOR' })
    );
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/doctor/missing-tab']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByRole('link', { name: /return to portal/i })).toHaveAttribute('href', '/doctor/dashboard');
  });

  it('catches rendering exceptions inside ErrorBoundary and supports reset recovery', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;
    function Bomb() {
      if (shouldThrow) throw new Error('Simulated widget crash');
      return <div>Recovered safely</div>;
    }

    render(
      <MemoryRouter>
        <ErrorBoundary>
          <Bomb />
        </ErrorBoundary>
      </MemoryRouter>
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/something went wrong/i);
    expect(screen.getByText(/simulated widget crash/i)).toBeInTheDocument();
    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(screen.getByText('Recovered safely')).toBeInTheDocument();
    spy.mockRestore();
  });

  it('clears expired JWT tokens automatically and normalizes API network failures', async () => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const expiredPayload = btoa(JSON.stringify({ sub: '1', role: 'PATIENT', exp: 1000 }));
    window.localStorage.setItem('smartcare_access_token', `${header}.${expiredPayload}.sig`);
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /sign in to smartcare/i })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/session has expired/i);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(smartcareApi.getAiHealth()).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      isNetworkError: true,
    } satisfies Partial<ApiError>);
  });

  it('supports + Add your own custom entry chip on Symptom Check and opens real-time notifications popover', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/symptom-check']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    const bellBtn = await screen.findByRole('button', { name: /notifications/i });
    expect(bellBtn).toBeInTheDocument();
    expect(await screen.findByText(/nearby doctor update/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add your own/i }));
    const customInput = screen.getByLabelText(/add custom head & neurological symptom/i) as HTMLInputElement;
    fireEvent.change(customInput, { target: { value: 'Sudden flickering zig-zag lines' } });
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));

    const mainInput = screen.getByLabelText(/main symptom or concern/i) as HTMLInputElement;
    expect(mainInput.value).toBe('Sudden flickering zig-zag lines');
  });

  it('navigates clean mobile/desktop Settings sections and shows Alerts & Voice controls', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/settings']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /alerts & voice/i }));
    expect(await screen.findByRole('heading', { level: 2, name: /real-time browser push & voice cues/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save preferences/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^privacy & data/i }));
    expect(await screen.findByRole('button', { name: /request account deletion/i })).toBeInTheDocument();
  });

  it('displays complete caregiver & consented patient details cleanly without read-status button clutter', async () => {
    window.localStorage.setItem('smartcare_access_token', 'fake-cg-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 3, fullName: 'Meera Sundaram', email: 'meera.caregiver@smartcare.health', role: 'CAREGIVER' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/caretaker/patients']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /arun kumar/i })).toBeInTheDocument();
    expect(screen.getByText(/\+91-9876543210/)).toBeInTheDocument();
    expect(screen.getByText(/\+91-9876502233/)).toBeInTheDocument();
    expect(screen.getByText(/migraine triggers/i)).toBeInTheDocument();
    expect(screen.getByText(/health summary: permitted/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /voice muted/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /read status/i })).not.toBeInTheDocument();
  });

  it('forwards patient Bearer token on ReportsPage submission and restricts /reports to PATIENT', async () => {
    const baseFetch = globalThis.fetch;
    const fetchSpy = vi.fn().mockImplementation((url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('/api/v1/ai/reports/analyze-text')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              filename: 'pasted-report.txt',
              summary: 'Parsed locally without external processors.',
              recommended_specialist: 'General Physician',
              abnormal_count: 1,
              markers: [
                {
                  key: 'hemoglobin',
                  name: 'Hemoglobin',
                  value: 10.8,
                  unit: 'g/dL',
                  reference_range: '12.0 - 15.5 g/dL',
                  status: 'LOW',
                  plain_explanation: 'Slightly below range.',
                },
              ],
              explained_terms: [],
              disclaimer: 'Not a medical diagnosis.',
            }),
        });
      }
      return baseFetch(url, init);
    });
    vi.stubGlobal('fetch', fetchSpy);

    window.localStorage.setItem('smartcare_access_token', 'patient-report-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    const view = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reports']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /load sample cbc & lipid report/i }));
    fireEvent.click(screen.getByRole('button', { name: /explain medical report/i }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find((c) => String(c[0]).includes('/api/v1/ai/reports/analyze-text'));
      expect(call).toBeTruthy();
      const init = call?.[1] as RequestInit | undefined;
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer patient-report-jwt');
    });
    expect(await screen.findByText(/parsed locally without external processors/i)).toBeInTheDocument();
    view.unmount();

    window.localStorage.setItem('smartcare_access_token', 'doctor-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 2, fullName: 'Dr Kavya', email: 'dr.kavya@smartcare.health', role: 'DOCTOR' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reports']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(await screen.findByRole('heading', { level: 1, name: /access restricted/i })).toBeInTheDocument();
  });

  it('loads AssessmentResultPage from async symptom history without React hook order errors', async () => {
    const baseFetch = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: RequestInfo | URL, init?: RequestInit) => {
        const u = String(url);
        if (u.includes('/api/v1/patients/me/assessments')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  id: 42,
                  symptoms: 'Migraine headache for 3 days',
                  age: 34,
                  duration: '3 days',
                  severity: 'MODERATE',
                  recommendedSpecialist: 'Neurologist',
                  urgency: 'MODERATE',
                  possibleCategories: 'Tension or migraine headache',
                  guidanceSummary: 'Monitor headache pattern and hydrate.',
                  createdAt: new Date().toISOString(),
                },
              ]),
          });
        }
        return baseFetch(url, init);
      })
    );

    window.localStorage.setItem('smartcare_access_token', 'fake-patient-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 1, fullName: 'Arun Patient', email: 'arun@smartcare.health', role: 'PATIENT' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/assessment/42']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /neurologist/i })).toBeInTheDocument();
    expect(screen.getByText(/migraine headache for 3 days/i)).toBeInTheDocument();
  });

  it('shows unverified status on AdminProvidersPage when submitting a new provider entry', async () => {
    const baseFetch = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: RequestInfo | URL, init?: RequestInit) => {
        const u = String(url);
        if (u.includes('/api/v1/ai/portal/providers')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify([
                {
                  id: 9001,
                  dbId: 1,
                  name: 'Submitted Neighborhood Clinic',
                  facilityType: 'Clinic',
                  address: '10 Main Road',
                  city: 'Pune',
                  latitude: 18.52,
                  longitude: 73.85,
                  rating: null,
                  emergencyAvailable: false,
                  phone: '+91-2020202020',
                  specialties: ['General Physician'],
                  distanceKm: null,
                  source: 'ADMIN_SUBMITTED',
                  verified: false,
                  verificationStatus: 'PENDING_REVIEW',
                },
              ]),
          });
        }
        return baseFetch(url, init);
      })
    );

    window.localStorage.setItem('smartcare_access_token', 'fake-admin-jwt');
    window.localStorage.setItem(
      'smartcare_user',
      JSON.stringify({ id: 4, fullName: 'Admin User', email: 'admin@smartcare.health', role: 'ADMIN' })
    );

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin/providers']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Submitted Neighborhood Clinic')).toBeInTheDocument();
    expect(screen.getByText('Pending Verification')).toBeInTheDocument();
  });

  it('completes 2-step email OTP registration and 2-step OTP password reset flows', async () => {
    const baseFetch = globalThis.fetch;
    const fetchMock = vi.fn().mockImplementation((url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('/api/v1/auth/register/request-otp')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ message: 'OTP sent', expiresInSeconds: 600 }),
        });
      }
      if (u.includes('/api/v1/auth/register')) {
        const parsed = JSON.parse(String(init?.body || '{}')) as { otpCode?: string; email?: string; fullName?: string };
        return Promise.resolve({
          ok: true,
          status: 201,
          text: async () =>
            JSON.stringify({
              accessToken: 'otp-verified-jwt',
              tokenType: 'Bearer',
              expiresIn: 3600,
              user: { id: 77, fullName: parsed.fullName, email: parsed.email, role: 'PATIENT' },
            }),
        });
      }
      if (u.includes('/api/v1/ai/portal/onboarding')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ referenceCode: 'REG-770011', requestedRole: 'PATIENT', status: 'ACTIVE' }),
        });
      }
      if (u.includes('/api/v1/auth/password-reset/request-otp')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ message: 'Reset OTP sent', expiresInSeconds: 600 }),
        });
      }
      if (u.includes('/api/v1/auth/password-reset/confirm')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ message: 'Password reset complete' }),
        });
      }
      return baseFetch(url, init);
    });
    vi.stubGlobal('fetch', fetchMock);

    // 1. Register with OTP verification
    const regRender = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Neha Singh' } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'neha@example.test' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'StrongPass@123' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'StrongPass@123' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.submit(screen.getByRole('button', { name: /send verification otp/i }).closest('form')!);

    const otpInput = await screen.findByLabelText(/6-digit email verification otp/i);
    fireEvent.change(otpInput, { target: { value: '482910' } });
    fireEvent.submit(screen.getByRole('button', { name: /verify email & create account/i }).closest('form')!);

    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u, init]) => String(u).includes('/api/v1/auth/register') && !String(u).includes('request-otp') && String(init?.body).includes('482910'))).toBe(true);
    });
    regRender.unmount();

    // 2. Forgot password -> OTP -> New password
    window.localStorage.clear();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/forgot-password']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    fireEvent.change(screen.getByLabelText(/registered email address/i), { target: { value: 'neha@example.test' } });
    fireEvent.submit(screen.getByRole('button', { name: /send password reset otp/i }).closest('form')!);

    const resetOtpInput = await screen.findByLabelText(/6-digit reset otp/i);
    fireEvent.change(resetOtpInput, { target: { value: '654321' } });
    fireEvent.change(screen.getByLabelText(/^new password/i), { target: { value: 'UpdatedPass@999' } });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), { target: { value: 'UpdatedPass@999' } });
    fireEvent.submit(screen.getByRole('button', { name: /verify otp & reset password/i }).closest('form')!);

    expect(await screen.findByText(/password reset complete/i)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u, init]) => String(u).includes('/api/v1/auth/password-reset/confirm') && String(init?.body).includes('654321'))).toBe(true);
  });

  it('resolves uploaded asset URLs safely across local and cross-origin deployments', () => {
    expect(resolveApiUrl('')).toBe('');
    expect(resolveApiUrl('https://cdn.example.com/logo.png')).toBe('https://cdn.example.com/logo.png');
    expect(resolveApiUrl('/api/v1/ai/portal/media/sample.png')).toMatch(/\/api\/v1\/ai\/portal\/media\/sample\.png$/);
  });
});
