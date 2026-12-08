import React, { useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  Activity,
  Building2,
  FileText,
  HeartHandshake,
  Home,
  LogOut,
  Menu,
  UserCircle2,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SmartCareLogoMark } from './Illustrations';
import { VoiceNavigator } from './VoiceNavigator';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: Home },
  { to: '/symptoms', label: 'Symptoms', icon: Activity },
  { to: '/hospitals', label: 'Hospitals', icon: Building2 },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/caretakers', label: 'Caregiver & SOS', icon: HeartHandshake },
  { to: '/diet', label: 'Diet', icon: Utensils },
];

export function Layout({
  children,
  announcement,
  onAnnounce,
}: {
  children: React.ReactNode;
  announcement: string;
  onAnnounce: (msg: string) => void;
}) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Centralized polite live region for accessibility announcements */}
      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {announcement}
      </div>

      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-white/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 no-underline">
            <SmartCareLogoMark className="h-9 w-9 shrink-0" />
            <div>
              <span className="block text-base font-semibold tracking-tight text-[var(--color-ink)]">
                SmartCare
              </span>
              <span className="block text-[11px] text-[var(--color-ink-muted)]">
                Healthcare Navigation
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors min-block-size-[40px] ${
                    isActive
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)]'
                      : 'text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)] hover:text-[var(--color-ink)]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-sm text-[var(--color-ink)] hover:border-[var(--color-primary)]"
                >
                  <UserCircle2 className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{user.fullName}</span>
                  <span className="rounded bg-[var(--sc-slate-100)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-ink-muted)]">
                    {user.role}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-white p-2 text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] min-block-size-[40px] min-inline-size-[40px]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                state={{ from: location.pathname }}
                className="sc-btn-primary text-sm inline-flex items-center justify-center"
              >
                Sign in
              </Link>
            )}

            <button
              type="button"
              className="lg:hidden inline-flex items-center justify-center rounded-lg border border-[var(--color-border)] bg-white p-2 text-[var(--color-ink)] min-block-size-[44px] min-inline-size-[44px]"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((o) => !o)}
            >
              {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav aria-label="Mobile navigation" className="border-t border-[var(--color-border)] bg-white px-4 py-3 lg:hidden">
            <ul className="flex flex-col gap-1 list-none m-0 p-0">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                          : 'text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{label}</span>
                  </NavLink>
                </li>
              ))}
              {user && (
                <li>
                  <NavLink
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-[var(--color-ink-muted)]"
                  >
                    <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Profile &amp; Settings ({user.role})</span>
                  </NavLink>
                </li>
              )}
            </ul>
          </nav>
        )}
      </header>

      <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
        <VoiceNavigator onAnnounce={onAnnounce} />
      </div>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-[var(--color-border)] bg-white/70 py-5 text-xs text-[var(--color-ink-muted)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="m-0">
            SmartCare AI-Powered Healthcare Navigation &amp; Patient Support Platform
          </p>
          <p className="m-0">
            Informational &amp; navigation assistance only — not a substitute for professional medical care.
          </p>
        </div>
      </footer>
    </div>
  );
}
