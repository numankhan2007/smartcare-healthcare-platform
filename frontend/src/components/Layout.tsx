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

const PRIMARY_NAV = [
  { to: '/', label: 'Overview', icon: Home },
  { to: '/symptoms', label: 'Symptom Triage', icon: Activity },
  { to: '/hospitals', label: 'Hospitals & Doctors', icon: Building2 },
  { to: '/reports', label: 'Report Clarity', icon: FileText },
];

const SUPPORT_NAV = [
  { to: '/caretakers', label: 'Caregiver & SOS', icon: HeartHandshake },
  { to: '/diet', label: 'Diet & Calories', icon: Utensils },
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

      {/* Full-Bleed Top Bar (Dock-aligned left brand + centered Command + right Actions) */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-white/95 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6 lg:flex-nowrap lg:gap-0 lg:p-0">
          <div className="order-1 flex shrink-0 items-center lg:h-16 lg:w-64 lg:border-r lg:border-[var(--color-border)] lg:px-5">
            <Link to="/" className="flex items-center gap-2.5 no-underline">
              <SmartCareLogoMark className="h-9 w-9 shrink-0" />
              <div className="leading-tight">
                <span className="block text-[15px] font-semibold tracking-tight text-[var(--color-ink)]">
                  SmartCare
                </span>
                <span className="hidden sm:block text-[11px] text-[var(--color-ink-subtle)]">
                  Patient Navigation
                </span>
              </div>
            </Link>
          </div>

          <div className="order-3 flex w-full items-center lg:order-2 lg:flex-1 lg:px-8">
            <div className="w-full max-w-2xl">
              <VoiceNavigator onAnnounce={onAnnounce} />
            </div>
          </div>

          <div className="order-2 flex shrink-0 items-center gap-2 lg:order-3 lg:pr-6">
            <Link
              to="/caretakers?sos=1"
              aria-label="Emergency Caregiver SOS Support"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--sc-crimson-200)] bg-[var(--sc-crimson-50)] px-3 text-xs font-semibold text-[var(--color-danger)] transition-colors hover:bg-[#fae6e6]"
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>SOS</span>
            </Link>

            {user ? (
              <div className="hidden sm:flex items-center gap-1.5">
                <Link
                  to="/profile"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--color-border)] bg-white px-3 text-xs font-medium text-[var(--color-ink)] hover:border-[var(--color-primary)]"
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
                className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--color-primary)] px-4 text-xs font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
              >
                Sign in
              </Link>
            )}

            <button
              type="button"
              className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--color-border)] bg-white text-[var(--color-ink)]"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((o) => !o)}
            >
              {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation drawer"
            className="border-t border-[var(--color-border)] bg-white px-4 py-3 shadow-sm lg:hidden"
          >
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {[...PRIMARY_NAV, ...SUPPORT_NAV].map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium ${
                        isActive
                          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                          : 'text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </NavLink>
                </li>
              ))}
              <li>
                <NavLink
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium ${
                      isActive
                        ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                        : 'text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)]'
                    }`
                  }
                >
                  <UserCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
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
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </li>
              )}
            </ul>
          </nav>
        )}
      </header>

      {/* Full-Bleed Workspace: Viewport-anchored Left Sidebar on Desktop + Centered Canvas */}
      <div className="flex w-full flex-1">
        <aside
          aria-label="Workspace navigation"
          className="hidden lg:sticky lg:top-16 lg:flex lg:h-[calc(100vh-4rem)] lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto lg:border-r lg:border-[var(--color-border)] lg:bg-white/85 lg:backdrop-blur-md"
        >
          <nav aria-label="Primary" className="space-y-6 p-4">
            <div className="space-y-1">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Care Navigation
              </p>
              <ul className="m-0 list-none space-y-1 p-0">
                {PRIMARY_NAV.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={to === '/'}
                      className={({ isActive }) =>
                        `flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors ${
                          isActive
                            ? 'border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary)] shadow-[0_1px_2px_rgba(18,33,48,0.03)]'
                            : 'border border-transparent text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)] hover:text-[var(--color-ink)]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-1">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-ink-subtle)]">
                Support &amp; Wellness
              </p>
              <ul className="m-0 list-none space-y-1 p-0">
                {SUPPORT_NAV.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      className={({ isActive }) =>
                        `flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors ${
                          isActive
                            ? 'border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary)] shadow-[0_1px_2px_rgba(18,33,48,0.03)]'
                            : 'border border-transparent text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)] hover:text-[var(--color-ink)]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </NavLink>
                  </li>
                ))}
                <li>
                  <NavLink
                    to="/profile"
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors ${
                        isActive
                          ? 'border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-primary)] shadow-[0_1px_2px_rgba(18,33,48,0.03)]'
                          : 'border border-transparent text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-50)] hover:text-[var(--color-ink)]'
                      }`
                    }
                  >
                    <UserCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Health Profile</span>
                  </NavLink>
                </li>
              </ul>
            </div>
          </nav>

          <div className="m-4 rounded-xl border border-[var(--color-border)] bg-[var(--sc-slate-50)] p-3.5 text-[11px] leading-relaxed text-[var(--color-ink-subtle)]">
            <span className="block font-semibold text-[var(--color-ink-secondary)]">Guidance Notice</span>
            Preliminary triage &amp; navigation assistance only — always consult licensed clinicians.
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:px-10 lg:pb-10"
          >
            {children}
          </main>

          <footer className="hidden lg:block border-t border-[var(--color-border)] bg-white/75 py-4 text-xs text-[var(--color-ink-subtle)]">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-10">
              <p className="m-0">SmartCare AI-Powered Healthcare Navigation &amp; Patient Support</p>
              <p className="m-0">Not a medical diagnosis — consult qualified healthcare professionals.</p>
            </div>
          </footer>
        </div>
      </div>

      {/* Fixed Bottom Navigation Tab Bar for Phones & Tablets */}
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
                  `flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition-colors ${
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
                      <Icon className="h-4 w-4" aria-hidden="true" />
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
