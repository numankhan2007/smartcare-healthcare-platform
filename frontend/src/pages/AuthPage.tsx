import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';

export function AuthPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { login, register, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        onAnnounce('Signed in to SmartCare.');
      } else {
        await register({
          fullName: fullName.trim(),
          email: email.trim(),
          phoneNumber: phoneNumber.trim() || undefined,
          password,
        });
        onAnnounce('SmartCare account created and signed in.');
      }
      navigate(returnTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        const firstMsg = Object.values(err.fieldErrors)[0];
        setError(firstMsg || err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    }
  }

  function fillDemoPatient() {
    setMode('login');
    setEmail('arun@smartcare.health');
    setPassword('SmartCare@123');
    setError(null);
  }

  return (
    <div className="mx-auto max-w-lg py-4 sm:py-10">
      <div className="sc-card-gradient overflow-hidden">
        <div className="h-20 sm:h-28 w-full overflow-hidden border-b border-[var(--color-border)] bg-[var(--sc-slate-50)]">
          <img
            src="/images/hero-navigation.webp"
            alt=""
            width={960}
            height={720}
            className="h-full w-full object-cover opacity-90"
          />
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5 text-center">
            <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-ink)] m-0">
              {mode === 'login' ? 'Sign in to SmartCare' : 'Create SmartCare Account'}
            </h1>
            <p className="text-sm sm:text-base text-[var(--color-ink-muted)] m-0">
              Access personalized symptom history, caregiver SOS, and diet tracking.
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl border border-[var(--color-border)] bg-white p-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`min-h-11 rounded-lg transition-colors ${
                mode === 'login' ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]' : 'text-[var(--color-ink-muted)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`min-h-11 rounded-lg transition-colors ${
                mode === 'register' ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]' : 'text-[var(--color-ink-muted)]'
              }`}
            >
              Register
            </button>
          </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div className="space-y-1">
                <label htmlFor="auth-name" className="block text-sm font-medium text-[var(--color-ink)]">
                  Full Name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="auth-name"
                  name="fullName"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="sc-input"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="auth-phone" className="block text-sm font-medium text-[var(--color-ink)]">
                  Phone Number (optional)
                </label>
                <input
                  id="auth-phone"
                  name="phoneNumber"
                  type="tel"
                  autoComplete="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+91-9876543210"
                  className="sc-input"
                />
              </div>
            </>
          )}

          <div className="space-y-1">
            <label htmlFor="auth-email" className="block text-sm font-medium text-[var(--color-ink)]">
              Email Address <span aria-hidden="true">*</span>
            </label>
            <span id="auth-email-hint" className="block text-xs text-[var(--color-ink-muted)]">
              Format: you@example.com
            </span>
            <input
              id="auth-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="auth-email-hint"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="sc-input"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="auth-password" className="block text-sm font-medium text-[var(--color-ink)]">
              Password <span aria-hidden="true">*</span>
            </label>
            {mode === 'register' && (
              <span id="auth-pwd-hint" className="block text-xs text-[var(--color-ink-muted)]">
                Minimum 8 characters (up to 72 UTF-8 bytes).
              </span>
            )}
            <div className="relative">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={mode === 'register' ? 8 : 1}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                aria-describedby={mode === 'register' ? 'auth-pwd-hint' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="sc-input pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-xs text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="sc-btn-primary w-full text-base">
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

          <div className="border-t border-[var(--color-border)] pt-4 text-center">
            <button
              type="button"
              onClick={fillDemoPatient}
              className="text-sm font-medium text-[var(--color-primary)] hover:underline"
            >
              Fill Demo Patient Credentials (arun@smartcare.health)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
