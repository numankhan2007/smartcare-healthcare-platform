import React, { Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdminLayout, CaretakerLayout, DoctorLayout, PatientLayout } from './components/layout/RoleLayouts';
import { RequireAuth } from './components/guards/RoleGuard';
import { ErrorBoundary } from './components/guards/ErrorBoundary';

import { HomePage } from './pages/public/HomePage';
import { AboutPage } from './pages/public/AboutPage';
import { FindCarePage } from './pages/public/FindCarePage';
import { ProviderDetailsPage } from './pages/public/ProviderDetailsPage';
import { HelpPage } from './pages/public/HelpPage';
import { AccountRecoveryPage, LoginPage, RegisterPage } from './pages/public/AuthPages';
import { MedicalDisclaimerPage, PrivacyPage, TermsPage } from './pages/public/LegalPages';
import { NotFoundPage } from './pages/public/NotFoundPage';

import { PatientDashboardPage } from './pages/patient/PatientDashboardPage';
import { SymptomCheckPage } from './pages/patient/SymptomCheckPage';
import { AssessmentResultPage } from './pages/patient/AssessmentResultPage';
import { HistoryPage } from './pages/patient/HistoryPage';
import { SettingsPage } from './pages/patient/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { CaretakersPage } from './pages/CaretakersPage';
import { DietPage } from './pages/DietPage';
import { ReportsPage } from './pages/ReportsPage';

const CaretakerDashboardPage = React.lazy(() =>
  import('./pages/caretaker/CaretakerPages').then((m) => ({ default: m.CaretakerDashboardPage }))
);
const CaretakerPatientViewPage = React.lazy(() =>
  import('./pages/caretaker/CaretakerPages').then((m) => ({ default: m.CaretakerPatientViewPage }))
);
const CaretakerInvitationsPage = React.lazy(() =>
  import('./pages/caretaker/CaretakerPages').then((m) => ({ default: m.CaretakerInvitationsPage }))
);
const CaretakerSettingsPage = React.lazy(() =>
  import('./pages/caretaker/CaretakerPages').then((m) => ({ default: m.CaretakerSettingsPage }))
);

const AdminDashboardPage = React.lazy(() =>
  import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminReportsPage = React.lazy(() =>
  import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminReportsPage }))
);
const AdminUsersPage = React.lazy(() =>
  import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminProvidersPage = React.lazy(() =>
  import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminProvidersPage }))
);
const AdminHealthContentPage = React.lazy(() =>
  import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminHealthContentPage }))
);
const AdminAiMonitoringPage = React.lazy(() =>
  import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminAiMonitoringPage }))
);
const AdminAuditLogsPage = React.lazy(() =>
  import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminAuditLogsPage }))
);

const DoctorDashboardPage = React.lazy(() =>
  import('./pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorDashboardPage }))
);
const DoctorConsultationsPage = React.lazy(() =>
  import('./pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorConsultationsPage }))
);
const DoctorSchedulePage = React.lazy(() =>
  import('./pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorSchedulePage }))
);
const DoctorProfilePage = React.lazy(() =>
  import('./pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorProfilePage }))
);

function AdaptivePatientOrPublic({
  announcement,
  children,
}: {
  announcement: string;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (user?.role === 'ADMIN') {
    return <AdminLayout announcement={announcement}>{children}</AdminLayout>;
  }
  if (user?.role === 'DOCTOR') {
    return <DoctorLayout announcement={announcement}>{children}</DoctorLayout>;
  }
  if (user?.role === 'CAREGIVER') {
    return <CaretakerLayout announcement={announcement}>{children}</CaretakerLayout>;
  }
  if (user?.role === 'PATIENT') {
    return <PatientLayout announcement={announcement}>{children}</PatientLayout>;
  }
  return <PublicLayout announcement={announcement}>{children}</PublicLayout>;
}

function OfflineStatusNotice() {
  const [offline, setOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="bg-[var(--color-warning-soft)] border-b border-[var(--color-warning)]/30 text-[var(--color-navy)] text-xs font-medium text-center px-4 py-2"
    >
      You appear to be offline — live hospital lookups and AI assessments require an active connection.
    </div>
  );
}

function StatePreservingRedirect({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={to} replace state={location.state} />;
}

function ScrollToHash() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0 });
  }, [pathname, hash]);
  return null;
}

export function AppRoutes() {
  const [announcement, setAnnouncement] = useState('');
  const location = useLocation();

  return (
    <NotificationProvider>
      <ErrorBoundary resetKey={`${location.pathname}${location.search}`}>
        <OfflineStatusNotice />
        <Suspense fallback={<div className="p-8 text-sm text-[var(--color-ink-muted)]">Loading workspace...</div>}>
          <ScrollToHash />
          <Routes>
        {/* Area 1: Dedicated Landing & Authentication */}
        <Route path="/" element={<PublicLayout variant="landing" announcement={announcement}><HomePage /></PublicLayout>} />
        <Route path="/login" element={<PublicLayout announcement={announcement}><LoginPage onAnnounce={setAnnouncement} /></PublicLayout>} />
        <Route path="/register" element={<PublicLayout announcement={announcement}><RegisterPage onAnnounce={setAnnouncement} /></PublicLayout>} />
        <Route path="/forgot-password" element={<PublicLayout announcement={announcement}><AccountRecoveryPage mode="forgot" /></PublicLayout>} />
        <Route path="/reset-password" element={<PublicLayout announcement={announcement}><AccountRecoveryPage mode="reset" /></PublicLayout>} />
        <Route path="/verify-account" element={<PublicLayout announcement={announcement}><AccountRecoveryPage mode="verify" /></PublicLayout>} />
        <Route path="/privacy" element={<PublicLayout announcement={announcement}><PrivacyPage /></PublicLayout>} />
        <Route path="/terms" element={<PublicLayout announcement={announcement}><TermsPage /></PublicLayout>} />
        <Route path="/medical-disclaimer" element={<PublicLayout announcement={announcement}><MedicalDisclaimerPage /></PublicLayout>} />

        {/* Authenticated Clinical, Discovery & Support Pages */}
        <Route path="/about" element={<RequireAuth><AdaptivePatientOrPublic announcement={announcement}><AboutPage /></AdaptivePatientOrPublic></RequireAuth>} />
        <Route path="/find-care" element={<RequireAuth><AdaptivePatientOrPublic announcement={announcement}><FindCarePage /></AdaptivePatientOrPublic></RequireAuth>} />
        <Route path="/find-care/:id" element={<RequireAuth><AdaptivePatientOrPublic announcement={announcement}><ProviderDetailsPage /></AdaptivePatientOrPublic></RequireAuth>} />
        <Route path="/help" element={<RequireAuth><AdaptivePatientOrPublic announcement={announcement}><HelpPage /></AdaptivePatientOrPublic></RequireAuth>} />
        <Route path="/symptom-check" element={<RequireAuth><AdaptivePatientOrPublic announcement={announcement}><SymptomCheckPage onAnnounce={setAnnouncement} /></AdaptivePatientOrPublic></RequireAuth>} />
        <Route path="/assessment/:id" element={<RequireAuth><AdaptivePatientOrPublic announcement={announcement}><AssessmentResultPage /></AdaptivePatientOrPublic></RequireAuth>} />
        <Route path="/reports" element={<RequireAuth allowedRoles={['PATIENT']}><PatientLayout announcement={announcement}><ReportsPage onAnnounce={setAnnouncement} /></PatientLayout></RequireAuth>} />

        {/* Area 2: Authenticated Patient Portal (PATIENT Only) */}
        <Route path="/dashboard" element={<RequireAuth allowedRoles={['PATIENT']}><PatientLayout announcement={announcement}><PatientDashboardPage /></PatientLayout></RequireAuth>} />
        <Route path="/profile" element={<RequireAuth allowedRoles={['PATIENT']}><PatientLayout announcement={announcement}><ProfilePage onAnnounce={setAnnouncement} /></PatientLayout></RequireAuth>} />
        <Route path="/caretakers" element={<RequireAuth allowedRoles={['PATIENT']}><PatientLayout announcement={announcement}><CaretakersPage onAnnounce={setAnnouncement} /></PatientLayout></RequireAuth>} />
        <Route path="/health-tracking" element={<RequireAuth allowedRoles={['PATIENT']}><PatientLayout announcement={announcement}><DietPage onAnnounce={setAnnouncement} /></PatientLayout></RequireAuth>} />
        <Route path="/history" element={<RequireAuth allowedRoles={['PATIENT']}><PatientLayout announcement={announcement}><HistoryPage /></PatientLayout></RequireAuth>} />
        <Route path="/settings" element={<RequireAuth allowedRoles={['PATIENT']}><PatientLayout announcement={announcement}><SettingsPage onAnnounce={setAnnouncement} /></PatientLayout></RequireAuth>} />

        {/* Area 3: Caretaker Portal (Role-Separated) */}
        <Route path="/caretaker/dashboard" element={<RequireAuth allowedRoles={['CAREGIVER', 'ADMIN']}><CaretakerLayout announcement={announcement}><CaretakerDashboardPage /></CaretakerLayout></RequireAuth>} />
        <Route path="/caretaker/patients" element={<RequireAuth allowedRoles={['CAREGIVER', 'ADMIN']}><CaretakerLayout announcement={announcement}><CaretakerPatientViewPage /></CaretakerLayout></RequireAuth>} />
        <Route path="/caretaker/patients/:id" element={<RequireAuth allowedRoles={['CAREGIVER', 'ADMIN']}><CaretakerLayout announcement={announcement}><CaretakerPatientViewPage /></CaretakerLayout></RequireAuth>} />
        <Route path="/caretaker/invitations" element={<RequireAuth allowedRoles={['CAREGIVER', 'ADMIN']}><CaretakerLayout announcement={announcement}><CaretakerInvitationsPage /></CaretakerLayout></RequireAuth>} />
        <Route path="/caretaker/settings" element={<RequireAuth allowedRoles={['CAREGIVER', 'ADMIN']}><CaretakerLayout announcement={announcement}><CaretakerSettingsPage onAnnounce={setAnnouncement} /></CaretakerLayout></RequireAuth>} />

        {/* Area 4: Doctor Portal (DOCTOR / ADMIN Only) */}
        <Route path="/doctor/dashboard" element={<RequireAuth allowedRoles={['DOCTOR', 'ADMIN']}><DoctorLayout announcement={announcement}><DoctorDashboardPage /></DoctorLayout></RequireAuth>} />
        <Route path="/doctor/consultations" element={<RequireAuth allowedRoles={['DOCTOR', 'ADMIN']}><DoctorLayout announcement={announcement}><DoctorConsultationsPage onAnnounce={setAnnouncement} /></DoctorLayout></RequireAuth>} />
        <Route path="/doctor/schedule" element={<RequireAuth allowedRoles={['DOCTOR', 'ADMIN']}><DoctorLayout announcement={announcement}><DoctorSchedulePage onAnnounce={setAnnouncement} /></DoctorLayout></RequireAuth>} />
        <Route path="/doctor/profile" element={<RequireAuth allowedRoles={['DOCTOR', 'ADMIN']}><DoctorLayout announcement={announcement}><DoctorProfilePage onAnnounce={setAnnouncement} /></DoctorLayout></RequireAuth>} />
        <Route path="/doctor/settings" element={<RequireAuth allowedRoles={['DOCTOR', 'ADMIN']}><DoctorLayout announcement={announcement}><SettingsPage onAnnounce={setAnnouncement} /></DoctorLayout></RequireAuth>} />

        {/* Area 5: Administrator Portal (ADMIN Only) */}
        <Route path="/admin" element={<RequireAuth allowedRoles={['ADMIN']}><AdminLayout announcement={announcement}><AdminDashboardPage /></AdminLayout></RequireAuth>} />
        <Route path="/admin/reports" element={<RequireAuth allowedRoles={['ADMIN']}><AdminLayout announcement={announcement}><AdminReportsPage /></AdminLayout></RequireAuth>} />
        <Route path="/admin/users" element={<RequireAuth allowedRoles={['ADMIN']}><AdminLayout announcement={announcement}><AdminUsersPage onAnnounce={setAnnouncement} /></AdminLayout></RequireAuth>} />
        <Route path="/admin/providers" element={<RequireAuth allowedRoles={['ADMIN']}><AdminLayout announcement={announcement}><AdminProvidersPage /></AdminLayout></RequireAuth>} />
        <Route path="/admin/health-content" element={<RequireAuth allowedRoles={['ADMIN']}><AdminLayout announcement={announcement}><AdminHealthContentPage /></AdminLayout></RequireAuth>} />
        <Route path="/admin/ai-monitoring" element={<RequireAuth allowedRoles={['ADMIN']}><AdminLayout announcement={announcement}><AdminAiMonitoringPage /></AdminLayout></RequireAuth>} />
        <Route path="/admin/audit-logs" element={<RequireAuth allowedRoles={['ADMIN']}><AdminLayout announcement={announcement}><AdminAuditLogsPage /></AdminLayout></RequireAuth>} />

        {/* Legacy Path Compatibility Redirects */}
        <Route path="/symptoms" element={<StatePreservingRedirect to="/symptom-check" />} />
        <Route path="/hospitals" element={<StatePreservingRedirect to="/find-care" />} />
        <Route path="/diet" element={<StatePreservingRedirect to="/health-tracking" />} />
        <Route path="/auth" element={<StatePreservingRedirect to="/login" />} />

          <Route path="*" element={<AdaptivePatientOrPublic announcement={announcement}><NotFoundPage /></AdaptivePatientOrPublic>} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </NotificationProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
