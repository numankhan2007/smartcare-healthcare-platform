import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Stethoscope, UserCircle2, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError, smartcareApi } from '../../lib/api';
import { AlertBanner } from '../../components/ui/UiPrimitives';
import { getDefaultPortalRoute } from '../../components/guards/RoleGuard';

type AccountRoleChoice = 'PATIENT' | 'CAREGIVER' | 'DOCTOR' | 'ADMIN';

const ROLE_CARDS: {
  role: AccountRoleChoice;
  label: string;
  tagline: string;
  icon: typeof UserCircle2;
}[] = [
  { role: 'PATIENT', label: 'Patient', tagline: 'Symptoms, hospitals, reports & diet', icon: UserCircle2 },
  { role: 'CAREGIVER', label: 'Caretaker', tagline: 'Monitor loved ones & SOS alerts', icon: Users },
  { role: 'DOCTOR', label: 'Doctor', tagline: 'Specialist directory & consultation profile', icon: Stethoscope },
  { role: 'ADMIN', label: 'Administrator', tagline: 'Platform governance & operations', icon: ShieldCheck },
];

const PATIENT_FOCUS_OPTIONS = ['General Healthcare Navigation', 'Symptom & Report Support', 'Nutrition & Diet Tracking', 'Elder Care Coordination'];
const RELATIONSHIP_OPTIONS = ['Spouse / Partner', 'Parent', 'Adult Child', 'Sibling', 'Relative', 'Professional Caregiver'];
const SPECIALTY_OPTIONS = ['General Physician', 'Cardiologist', 'Neurologist', 'Dermatologist', 'Orthopedist', 'Endocrinologist', 'ENT Specialist'];

const PORTAL_HINTS: Record<string, { title: string; subtitle: string }> = {
  patient: {
    title: 'Patient Portal Sign In',
    subtitle: 'Manage your symptom checks, nearby hospital searches, lab reports, and nutrition.',
  },
  caretaker: {
    title: 'Caretaker Portal Sign In',
    subtitle: 'Accept patient invitations, monitor shared updates, and respond to check-in alerts.',
  },
  doctor: {
    title: 'Doctor Sign In',
    subtitle: 'Access your clinical profile and SmartCare directory workspace.',
  },
  admin: {
    title: 'Administrator Portal Sign In',
    subtitle: 'Manage user permissions, provider listings, health guides, and audit logs.',
  },
};

export function LoginPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { user, login, logout, loading, sessionNotice, clearSessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const activePortal = (searchParams.get('portal') || 'patient').toLowerCase();
  const portalMeta = PORTAL_HINTS[activePortal] ?? {
    title: 'Sign in to SmartCare',
    subtitle: 'Choose your user type or enter your credentials to open your workspace.',
  };
  const requestedFrom = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    clearSessionNotice();
    try {
      await login(email.trim(), password);
      const rawUser = window.localStorage.getItem('smartcare_user');
      const role = rawUser ? (JSON.parse(rawUser).role as 'PATIENT' | 'CAREGIVER' | 'ADMIN' | 'DOCTOR') : 'PATIENT';
      onAnnounce('Signed in to SmartCare.');
      const defaultRoute = getDefaultPortalRoute(role);
      const roleOwnsRoute =
        !requestedFrom ||
        role === 'ADMIN' ||
        (role === 'DOCTOR' && requestedFrom.startsWith('/doctor')) ||
        (role === 'CAREGIVER' && requestedFrom.startsWith('/caretaker')) ||
        (role === 'PATIENT' && !requestedFrom.startsWith('/admin') && !requestedFrom.startsWith('/doctor') && !requestedFrom.startsWith('/caretaker'));
      navigate(roleOwnsRoute && requestedFrom ? requestedFrom : defaultRoute, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your email and password.');
    }
  }

  return (
    <div className="mx-auto max-w-lg py-4 sm:py-8">
      <div className="sc-card p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1 text-xs font-medium">
          {[
            { key: 'patient', label: 'Patient' },
            { key: 'caretaker', label: 'Caretaker' },
            { key: 'doctor', label: 'Doctor' },
            { key: 'admin', label: 'Admin' },
          ].map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setSearchParams({ portal: p.key })}
              className={`rounded-lg py-2 transition-colors ${
                activePortal === p.key
                  ? 'bg-white text-[var(--color-navy)] shadow-xs border border-[var(--color-border)]'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5 text-center">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold text-[var(--color-navy)] m-0">
            {searchParams.get('portal') ? portalMeta.title : 'Sign in to SmartCare'}
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)] m-0">{portalMeta.subtitle}</p>
        </div>

        {sessionNotice && (
          <AlertBanner tone="warning" role="alert" title="Session Notice">
            {sessionNotice}
          </AlertBanner>
        )}

        {user && (
          <AlertBanner tone="info" title={`Signed in as ${user.fullName} (${user.role})`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
              <Link to={getDefaultPortalRoute(user.role)} className="font-semibold text-[var(--color-primary)] hover:underline">
                Open your {user.role} workspace &rarr;
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] underline"
              >
                Sign out
              </button>
            </div>
          </AlertBanner>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="login-email" className="block text-sm font-medium text-[var(--color-navy)]">
              Email Address <span aria-hidden="true">*</span>
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="sc-input"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-medium text-[var(--color-navy)]">
                Password <span aria-hidden="true">*</span>
              </label>
              <Link to="/forgot-password" className="text-xs font-medium text-[var(--color-primary)] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="sc-input pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

          <button type="submit" disabled={loading} className="sc-btn-primary w-full text-sm">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-sm text-[var(--color-ink-muted)] m-0 pt-1 border-t border-[var(--color-border)]">
          New to SmartCare?{' '}
          <Link to={`/register?type=${activePortal}`} className="font-medium text-[var(--color-primary)] hover:underline">
            Register &amp; choose user type
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { register, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialType = (searchParams.get('type') || 'PATIENT').toUpperCase();
  const resolvedInitial: AccountRoleChoice =
    initialType === 'CAREGIVER' || initialType === 'CARETAKER'
      ? 'CAREGIVER'
      : initialType === 'DOCTOR'
        ? 'DOCTOR'
        : initialType === 'ADMIN'
          ? 'ADMIN'
          : 'PATIENT';

  const [accountType, setAccountType] = useState<AccountRoleChoice>(resolvedInitial);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Role-specific onboarding requirements
  const [patientFocus, setPatientFocus] = useState(PATIENT_FOCUS_OPTIONS[0]);
  const [cgRelationship, setCgRelationship] = useState(RELATIONSHIP_OPTIONS[0]);
  const [cgAge, setCgAge] = useState('35');
  const [linkedPatientEmail, setLinkedPatientEmail] = useState('');
  const [docSpecialty, setDocSpecialty] = useState(SPECIALTY_OPTIONS[0]);
  const [docClinic, setDocClinic] = useState('');
  const [docLicense, setDocLicense] = useState('');
  const [adminDepartment, setAdminDepartment] = useState('');
  const [adminReason, setAdminReason] = useState('');

  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [onboardingWarn, setOnboardingWarn] = useState<string | null>(null);
  const [roleSubmittedRef, setRoleSubmittedRef] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOnboardingWarn(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const trimmedPhone = phoneNumber.trim();
    if (trimmedPhone && (!/^[+]?[0-9][0-9\s\-()]{5,18}[0-9]$/.test(trimmedPhone) || trimmedPhone.length > 20)) {
      setError('Phone number must be 7–20 digits and start with a digit or +.');
      return;
    }
    if (accountType === 'CAREGIVER') {
      const ageNum = Number(cgAge);
      if (Number.isNaN(ageNum) || ageNum < 15 || ageNum > 75) {
        setError('Caretaker age must be between 15 and 75 years.');
        return;
      }
      if (!phoneNumber.trim()) {
        setError('Caretakers must enter a contact phone number for emergency coordination.');
        return;
      }
    }
    if (accountType === 'DOCTOR' && (!docClinic.trim() || !docLicense.trim())) {
      setError('Doctors must provide hospital/clinic affiliation and medical registration ID.');
      return;
    }
    if (accountType === 'ADMIN' && (!adminDepartment.trim() || !adminReason.trim())) {
      setError('Administrators must provide department assignment and authorization reason.');
      return;
    }
    if (!consent) {
      setError('Please acknowledge the Privacy Policy and Terms before creating an account.');
      return;
    }

    const details: Record<string, string> =
      accountType === 'PATIENT'
        ? { primaryFocus: patientFocus }
        : accountType === 'CAREGIVER'
          ? { relationship: cgRelationship, age: cgAge, linkedPatientEmail: linkedPatientEmail.trim() }
          : accountType === 'DOCTOR'
            ? { specialization: docSpecialty, clinic: docClinic.trim(), licenseId: docLicense.trim() }
            : { department: adminDepartment.trim(), reason: adminReason.trim() };

    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        password,
      });

      const tok = window.localStorage.getItem('smartcare_access_token');
      let refCode: string | null = null;
      let obFailed = false;
      if (tok) {
        try {
          const ob = await smartcareApi.submitRoleOnboarding(
            { fullName: fullName.trim(), requestedRole: accountType, details },
            tok
          );
          refCode = ob.referenceCode;
        } catch {
          obFailed = true;
        }
      }

      if (accountType === 'PATIENT') {
        onAnnounce('SmartCare patient account created.');
        navigate('/dashboard', { replace: true });
      } else {
        if (obFailed) {
          setOnboardingWarn(
            `Your account is active as a Patient login, but the ${accountType} verification record could not be uploaded automatically. Please contact an administrator.`
          );
        }
        setRoleSubmittedRef(refCode || 'PENDING-MANUAL');
        onAnnounce(`Account created and ${accountType.toLowerCase()} onboarding processed.`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setError(Object.values(err.fieldErrors)[0] || err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Registration failed.');
      }
    }
  }

  return (
    <div className="mx-auto max-w-4xl py-4 sm:py-8">
      <div className="sc-card p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Create Your SmartCare Account</h1>
          <p className="text-sm text-[var(--color-ink-muted)] m-0">
            Select your account type first so SmartCare asks only the relevant requirements for your role.
          </p>
        </div>

        {roleSubmittedRef ? (
          <div className="space-y-4">
            <AlertBanner tone={onboardingWarn ? 'warning' : 'success'} title={onboardingWarn ? 'Account Active — Manual Role Follow-Up Needed' : 'Account Created & Role Verification Recorded'}>
              {onboardingWarn ? (
                onboardingWarn
              ) : (
                <>
                  Your account is active under <strong>{email}</strong> (Reference: <strong className="font-mono-tabular">{roleSubmittedRef}</strong>). Elevated <strong>{accountType}</strong> permissions are reviewed by a platform administrator before unlocking restricted portals; meanwhile you can open the standard workspace immediately.
                </>
              )}
            </AlertBanner>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/dashboard', { replace: true })}
                className="sc-btn-primary text-sm"
              >
                Open SmartCare Workspace
              </button>
              <Link to="/find-care" className="sc-btn-secondary inline-flex items-center text-sm">
                Explore Find Care
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* User Type Selector */}
            <fieldset className="space-y-2 border-0 p-0 m-0">
              <legend className="text-sm font-medium text-[var(--color-navy)]">
                1. Choose Account Type <span aria-hidden="true">*</span>
              </legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {ROLE_CARDS.map(({ role, label, tagline, icon: Icon }) => {
                  const selected = accountType === role;
                  return (
                    <label
                      key={role}
                      className={`cursor-pointer rounded-xl border p-3.5 transition-all flex flex-col gap-1.5 ${
                        selected
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] ring-1 ring-[var(--color-primary)]'
                          : 'border-[var(--color-border)] bg-white hover:border-[var(--color-primary-border)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="accountType"
                        value={role}
                        checked={selected}
                        onChange={() => setAccountType(role)}
                        className="visually-hidden"
                      />
                      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-navy)]">
                        <Icon className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                        <span>{label}</span>
                      </div>
                      <span className="text-xs text-[var(--color-ink-muted)] leading-snug">{tagline}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Common Account Details */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="reg-name" className="block text-sm font-medium text-[var(--color-navy)]">
                  Full Name <span aria-hidden="true">*</span>
                </label>
                <input id="reg-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="sc-input" />
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-email" className="block text-sm font-medium text-[var(--color-navy)]">
                  Email Address <span aria-hidden="true">*</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="sc-input"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-phone" className="block text-sm font-medium text-[var(--color-navy)]">
                  Phone Number {accountType === 'CAREGIVER' ? <span aria-hidden="true">*</span> : '(optional)'}
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required={accountType === 'CAREGIVER'}
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+91-9876543210"
                  className="sc-input"
                />
              </div>

              {/* Role-Specific Required Category & Fields */}
              {accountType === 'PATIENT' && (
                <div className="space-y-1">
                  <label htmlFor="reg-pt-focus" className="block text-sm font-medium text-[var(--color-navy)]">
                    Primary Health Need Category
                  </label>
                  <select
                    id="reg-pt-focus"
                    value={patientFocus}
                    onChange={(e) => setPatientFocus(e.target.value)}
                    className="sc-input text-sm"
                  >
                    {PATIENT_FOCUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {accountType === 'CAREGIVER' && (
                <div className="space-y-1">
                  <label htmlFor="reg-cg-rel" className="block text-sm font-medium text-[var(--color-navy)]">
                    Relationship Category <span aria-hidden="true">*</span>
                  </label>
                  <select
                    id="reg-cg-rel"
                    value={cgRelationship}
                    onChange={(e) => setCgRelationship(e.target.value)}
                    className="sc-input text-sm"
                  >
                    {RELATIONSHIP_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {accountType === 'DOCTOR' && (
                <div className="space-y-1">
                  <label htmlFor="reg-doc-spec" className="block text-sm font-medium text-[var(--color-navy)]">
                    Medical Specialization Category <span aria-hidden="true">*</span>
                  </label>
                  <select
                    id="reg-doc-spec"
                    value={docSpecialty}
                    onChange={(e) => setDocSpecialty(e.target.value)}
                    className="sc-input text-sm"
                  >
                    {SPECIALTY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {accountType === 'ADMIN' && (
                <div className="space-y-1">
                  <label htmlFor="reg-adm-dept" className="block text-sm font-medium text-[var(--color-navy)]">
                    Organization / Department <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="reg-adm-dept"
                    required
                    value={adminDepartment}
                    onChange={(e) => setAdminDepartment(e.target.value)}
                    placeholder="e.g., Clinical Operations"
                    className="sc-input text-sm"
                  />
                </div>
              )}
            </div>

            {accountType === 'CAREGIVER' && (
              <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]/45 p-4">
                <div className="space-y-1">
                  <label htmlFor="reg-cg-age" className="block text-sm font-medium text-[var(--color-navy)]">
                    Caretaker Age (15–75 required) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="reg-cg-age"
                    type="text"
                    inputMode="numeric"
                    required
                    value={cgAge}
                    onChange={(e) => setCgAge(e.target.value)}
                    className="sc-input text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-cg-link" className="block text-sm font-medium text-[var(--color-navy)]">
                    Patient Email to Link (optional)
                  </label>
                  <input
                    id="reg-cg-link"
                    type="email"
                    value={linkedPatientEmail}
                    onChange={(e) => setLinkedPatientEmail(e.target.value)}
                    placeholder="patient@example.com"
                    className="sc-input text-sm"
                  />
                </div>
              </div>
            )}

            {accountType === 'DOCTOR' && (
              <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]/45 p-4">
                <div className="space-y-1">
                  <label htmlFor="reg-doc-clinic" className="block text-sm font-medium text-[var(--color-navy)]">
                    Affiliated Hospital / Clinic <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="reg-doc-clinic"
                    required
                    value={docClinic}
                    onChange={(e) => setDocClinic(e.target.value)}
                    placeholder="e.g., ClearView Hospital"
                    className="sc-input text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-doc-license" className="block text-sm font-medium text-[var(--color-navy)]">
                    Medical Registration Number <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="reg-doc-license"
                    required
                    value={docLicense}
                    onChange={(e) => setDocLicense(e.target.value)}
                    placeholder="e.g., MCI-48210"
                    className="sc-input text-sm"
                  />
                </div>
              </div>
            )}

            {accountType === 'ADMIN' && (
              <div className="rounded-xl border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)]/45 p-4 space-y-1">
                <label htmlFor="reg-adm-reason" className="block text-sm font-medium text-[var(--color-navy)]">
                  Authorization Reason <span aria-hidden="true">*</span>
                </label>
                <input
                  id="reg-adm-reason"
                  required
                  value={adminReason}
                  onChange={(e) => setAdminReason(e.target.value)}
                  placeholder="Describe provider directory or platform administration duties..."
                  className="sc-input text-sm"
                />
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="reg-pwd" className="block text-sm font-medium text-[var(--color-navy)]">
                  Password <span aria-hidden="true">*</span>
                </label>
                <span id="reg-pwd-hint" className="block text-xs text-[var(--color-ink-muted)]">
                  Minimum 8 characters.
                </span>
                <div className="relative">
                  <input
                    id="reg-pwd"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    aria-describedby="reg-pwd-hint"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="sc-input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[var(--color-ink-muted)]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-confirm" className="block text-sm font-medium text-[var(--color-navy)]">
                  Confirm Password <span aria-hidden="true">*</span>
                </label>
                <span className="block text-xs text-transparent select-none">Match password</span>
                <input
                  id="reg-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="sc-input"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[var(--color-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                required
                className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>
                I agree to the{' '}
                <Link to="/privacy" className="text-[var(--color-primary)] hover:underline">
                  Privacy Policy
                </Link>
                ,{' '}
                <Link to="/terms" className="text-[var(--color-primary)] hover:underline">
                  Terms
                </Link>
                , and{' '}
                <Link to="/medical-disclaimer" className="text-[var(--color-primary)] hover:underline">
                  Medical Disclaimer
                </Link>
                . <span aria-hidden="true">*</span>
              </span>
            </label>

            {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

            <button type="submit" disabled={loading} className="sc-btn-primary w-full text-sm">
              {loading ? 'Creating account...' : `Create ${ROLE_CARDS.find((c) => c.role === accountType)?.label ?? ''} Account`}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-[var(--color-ink-muted)] m-0">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[var(--color-primary)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export function AccountRecoveryPage({ mode }: { mode: 'forgot' | 'reset' | 'verify' }) {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [referenceCode, setReferenceCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const titleMap = {
    forgot: 'Account Recovery Support',
    reset: 'Password Reset Assistance',
    verify: 'Account Verification Support',
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const ticket = await smartcareApi.submitSupportRequest({
        requestType: mode === 'verify' ? 'ACCOUNT_VERIFICATION' : 'PASSWORD_RECOVERY',
        email: email.trim(),
        fullName: fullName.trim(),
        notes: notes.trim() || `Requested assistance via ${mode} page`,
      });
      setReferenceCode(ticket.referenceCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit support request right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg py-6">
      <div className="sc-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-[var(--color-navy)] m-0">{titleMap[mode]}</h1>
            <p className="text-sm text-[var(--color-ink-muted)] m-0">
              Submit your account email to create a tracked assistance request with SmartCare Support.
            </p>
          </div>
        </div>

        {referenceCode ? (
          <div className="space-y-4">
            <AlertBanner tone="success" title="Support Request Created">
              Your reference code is <strong className="font-mono-tabular">{referenceCode}</strong>. A support administrator can verify your account and reset access safely.
            </AlertBanner>
            <div className="inline-flex items-center gap-2 text-sm text-[var(--color-success)]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Request saved under {email}</span>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="rec-email" className="block text-sm font-medium text-[var(--color-navy)]">
                Registered Email Address <span aria-hidden="true">*</span>
              </label>
              <input
                id="rec-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="sc-input"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="rec-name" className="block text-sm font-medium text-[var(--color-navy)]">
                Full Name (optional)
              </label>
              <input id="rec-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="sc-input" />
            </div>

            <div className="space-y-1">
              <label htmlFor="rec-notes" className="block text-sm font-medium text-[var(--color-navy)]">
                Additional Details (optional)
              </label>
              <textarea
                id="rec-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe any sign-in problem..."
                className="sc-input"
              />
            </div>

            {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

            <button type="submit" disabled={submitting} className="sc-btn-primary w-full text-sm">
              {submitting ? 'Submitting Request...' : 'Submit Recovery Request'}
            </button>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4 text-sm">
          <Link to="/login" className="font-medium text-[var(--color-primary)] hover:underline">
            Return to Sign In
          </Link>
          <Link to="/help" className="text-[var(--color-ink-muted)] hover:text-[var(--color-navy)]">
            Need Help?
          </Link>
        </div>
      </div>
    </div>
  );
}
