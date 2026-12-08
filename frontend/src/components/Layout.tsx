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
  ShieldAlert,
  UserCircle2,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SmartCareLogoMark } from './Illustrations';
import { VoiceNavigator } from './VoiceNavigator';

const DESKTOP_NAV = [
  { to: '/', label: 'Overview', icon: Home },
  { to: '/symptoms', label: 'Symptoms', icon: Activity },
  { to: '/hospitals', label: 'Hospitals', icon: Building2 },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/caretakers', label: 'Caregiver & SOS', icon: HeartHandshake },
  { to: '/diet', label: 'Diet', icon: Utensils },
];

const MOBILE_BOTTOM_TABS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/symptoms', label: 'Symptoms', icon: Activity },
  { to: '/hospitals', label: 'Care', icon: Building2 },
  { to: '/reports', label: 'Reports', icon: FileText },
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

      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {announcement}
      </div>

      {/* Unified Top Navigation + Embedded Voice Command Strip */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[64px] max-w-7xl items-center justify-between gap-2 px-3 sm:h-[72px] sm:gap-4 sm:px-6 lg:h-[74px] lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2 sm:gap-3 no-underline">
            <SmartCareLogoMark className="h-9 w-9 sm:h-10 sm:w-10 shrink-0" />
            <div className="leading-tight">
              <span className="block text-base sm:text-lg font-semibold tracking-tight text-[var(--color-ink)]">
                SmartCare
              </span>
              <span className="hidden sm:block text-xs text-[var(--color-ink-subtle)]">
                Patient Navigation
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {DESKTOP_NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'border border-transparent text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)] hover:text-[var(--color-ink)]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Link
              to="/caretakers?sos=1"
              aria-label="Emergency Caregiver SOS Support"
              className="inline-flex h-10 items-center gap-1 rounded-full border border-[var(--sc-crimson-200)] bg-[var(--sc-crimson-50)] px-2.5 sm:px-3.5 text-xs sm:text-sm font-semibold text-[var(--color-danger)] transition-colors hover:bg-[#fae6e6]"
            >
              <ShieldAlert className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
              <span>SOS</span>
            </Link>

            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/profile"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--color-border)] bg-white px-3.5 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-primary)]"
                >
                  <UserCircle2 className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{user.fullName}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-border)] bg-white text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                state={{ from: location.pathname }}
                className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--color-primary)] px-3 sm:px-4 text-xs sm:text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[var(--color-primary-hover)]"
              >
                Sign in
              </Link>
            )}

            <button
              type="button"
              className="lg:hidden inline-flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-white text-[var(--color-ink)]"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((o) => !o)}
            >
              {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Sleek Voice & Quick-Jump Bar across both Desktop & Mobile */}
        <div className="border-t border-[var(--color-border)] bg-[var(--sc-slate-25)]/90 px-4 py-2 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <VoiceNavigator onAnnounce={onAnnounce} />
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation drawer"
            className="border-t border-[var(--color-border)] bg-white px-4 py-3 shadow-sm lg:hidden"
          >
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {DESKTOP_NAV.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-12 items-center gap-3 rounded-xl px-3.5 py-2.5 text-base font-medium ${
                        isActive
                          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                          : 'text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)]'
                      }`
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </NavLink>
                </li>
              ))}
              <li>
                <NavLink
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-12 items-center gap-3 rounded-xl px-3.5 py-2.5 text-base font-medium ${
                      isActive
                        ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                        : 'text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)]'
                    }`
                  }
                >
                  <UserCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Health Profile{user ? ` (${user.role})` : ''}</span>
                </NavLink>
              </li>
              {user && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      logout();
                    }}
                    className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-base font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                  >
                    <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </li>
              )}
            </ul>
          </nav>
        )}
      </header>

      {/* Main Content Canvas */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:px-8 lg:py-10 lg:pb-12"
      >
        {children}
      </main>

      <footer className="hidden lg:block border-t border-[var(--color-border)] bg-white/80 py-5 text-sm text-[var(--color-ink-subtle)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-8">
          <p className="m-0">SmartCare AI-Powered Healthcare Navigation &amp; Patient Support</p>
          <p className="m-0">Not a medical diagnosis — consult qualified healthcare professionals.</p>
        </div>
      </footer>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-white/95 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="m-0 grid list-none grid-cols-5 p-0">
          {MOBILE_BOTTOM_TABS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex min-h-[60px] flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium transition-colors ${
                    isActive
                      ? 'text-[var(--color-primary)]'
                      : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`inline-flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                        isActive ? 'bg-[var(--color-primary-soft)]' : ''
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <span className="truncate max-w-full">{label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
