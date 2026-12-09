import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  HeartHandshake,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Stethoscope,
  UserCircle2,
  UserPlus,
  Users,
  Utensils,
  X,
  LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SmartCareLogoMark } from '../Illustrations';
import { NotificationBell } from '../ui/NotificationBell';
import { SiteFooter } from './SiteFooter';

interface NavEntry {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

interface PortalShellProps {
  portalLabel: string;
  navItems: NavEntry[];
  mobileTabs: NavEntry[];
  announcement: string;
  children: React.ReactNode;
}

function PortalShell({ portalLabel, navItems, mobileTabs, announcement, children }: PortalShellProps) {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {announcement}
      </div>

      {/* Portal Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-white">
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-0">
          <div className="flex items-center gap-3 lg:w-64 lg:shrink-0 lg:border-r lg:border-[var(--color-border)] lg:px-5 lg:h-16">
            <Link to="/" className="flex items-center gap-2.5 no-underline">
              <SmartCareLogoMark className="h-9 w-9 shrink-0" />
              <div className="leading-tight">
                <span className="block text-base font-semibold text-[var(--color-navy)]">SmartCare</span>
                <span className="block text-[11px] font-medium text-[var(--color-primary)]">{portalLabel}</span>
              </div>
            </Link>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2.5 lg:px-6">
            {user && (
              <div className="hidden sm:flex items-center gap-2 text-sm text-[var(--color-ink)]">
                <span className="font-medium">{user.fullName}</span>
                <span className="rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-navy)]">
                  {user.role}
                </span>
              </div>
            )}

            <NotificationBell />

            <button
              type="button"
              onClick={logout}
              className="hidden lg:inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-white px-3 text-sm font-medium text-[var(--color-ink-muted)] hover:border-[var(--color-danger)] hover:text-[var(--color-danger)]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Logout</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-label={drawerOpen ? 'Close portal menu' : 'Open portal menu'}
              aria-expanded={drawerOpen}
              className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-border)] bg-white text-[var(--color-navy)]"
            >
              {drawerOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <nav aria-label={`${portalLabel} menu`} className="border-t border-[var(--color-border)] bg-white px-4 py-3 lg:hidden">
            <ul className="m-0 list-none space-y-1 p-0">
              {navItems.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium ${
                        isActive
                          ? 'bg-[var(--color-primary-soft)] text-[var(--color-navy)]'
                          : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-primary-soft)]/50'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </NavLink>
                </li>
              ))}
              <li className="pt-2 border-t border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    logout();
                  }}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </li>
            </ul>
          </nav>
        )}
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside
          aria-label={`${portalLabel} navigation`}
          className="hidden lg:sticky lg:top-16 lg:flex lg:h-[calc(100vh-4rem)] lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[var(--color-border)] lg:bg-white lg:p-4"
        >
          <nav className="space-y-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-navy)] border border-[var(--color-primary-border)]'
                      : 'border border-transparent text-[var(--color-ink-muted)] hover:bg-[var(--color-bg)] hover:text-[var(--color-navy)]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-primary-soft)]/50 p-3 text-xs text-[var(--color-ink-muted)]">
            Preliminary guidance &amp; navigation only. Always verify clinical decisions with a licensed clinician.
          </div>
        </aside>

        <div className="flex flex-1 flex-col min-w-0">
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            {children}
          </main>
          <div className="pb-16 lg:pb-0">
            <SiteFooter />
          </div>
        </div>
      </div>

      {/* Compact 4-Tab Mobile Bottom Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-white lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <ul className="m-0 grid list-none grid-cols-4 p-0">
          {mobileTabs.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                    isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-ink-muted)]'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

const PATIENT_NAV: NavEntry[] = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/find-care', label: 'Find Care', icon: Building2 },
  { to: '/symptom-check', label: 'Symptom Check', icon: Activity },
  { to: '/reports', label: 'Lab Reports', icon: FileText },
  { to: '/health-tracking', label: 'Diet & Health', icon: Utensils },
  { to: '/caretakers', label: 'Caretakers', icon: HeartHandshake },
  { to: '/history', label: 'History', icon: History },
  { to: '/profile', label: 'Profile', icon: UserCircle2 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const PATIENT_MOBILE: NavEntry[] = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/symptom-check', label: 'Symptoms', icon: Activity },
  { to: '/find-care', label: 'Find Care', icon: Building2 },
  { to: '/profile', label: 'Profile', icon: UserCircle2 },
];

const CARETAKER_NAV: NavEntry[] = [
  { to: '/caretaker/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/caretaker/patients', label: 'Connected Patients', icon: Users },
  { to: '/caretaker/invitations', label: 'Invitations', icon: UserPlus },
  { to: '/caretaker/settings', label: 'Settings', icon: Settings },
];

const CARETAKER_MOBILE: NavEntry[] = CARETAKER_NAV;

const ADMIN_NAV: NavEntry[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/reports', label: 'Detailed Reports', icon: FileSpreadsheet },
  { to: '/admin/users', label: 'Users by Role', icon: Users },
  { to: '/admin/providers', label: 'Providers', icon: Stethoscope },
  { to: '/admin/health-content', label: 'Health Content', icon: ClipboardList },
  { to: '/admin/ai-monitoring', label: 'AI Integration & Health', icon: BarChart3 },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: Shield },
];

const ADMIN_MOBILE: NavEntry[] = ADMIN_NAV.slice(0, 4);

const DOCTOR_NAV: NavEntry[] = [
  { to: '/doctor/dashboard', label: 'Clinician Desk', icon: LayoutDashboard, end: true },
  { to: '/doctor/consultations', label: 'Triage Queue', icon: ClipboardList },
  { to: '/doctor/schedule', label: 'Availability', icon: CalendarClock },
  { to: '/find-care', label: 'Network Map', icon: Building2 },
  { to: '/doctor/profile', label: 'Practice Profile', icon: Stethoscope },
  { to: '/doctor/settings', label: 'Settings', icon: Settings },
];

const DOCTOR_MOBILE: NavEntry[] = DOCTOR_NAV.slice(0, 4);

export function PatientLayout({ children, announcement }: { children: React.ReactNode; announcement: string }) {
  return (
    <PortalShell portalLabel="Patient Portal" navItems={PATIENT_NAV} mobileTabs={PATIENT_MOBILE} announcement={announcement}>
      {children}
    </PortalShell>
  );
}

export function DoctorLayout({ children, announcement }: { children: React.ReactNode; announcement: string }) {
  return (
    <PortalShell portalLabel="Doctor Portal" navItems={DOCTOR_NAV} mobileTabs={DOCTOR_MOBILE} announcement={announcement}>
      {children}
    </PortalShell>
  );
}

export function CaretakerLayout({ children, announcement }: { children: React.ReactNode; announcement: string }) {
  return (
    <PortalShell portalLabel="Caretaker Portal" navItems={CARETAKER_NAV} mobileTabs={CARETAKER_MOBILE} announcement={announcement}>
      {children}
    </PortalShell>
  );
}

export function AdminLayout({ children, announcement }: { children: React.ReactNode; announcement: string }) {
  return (
    <PortalShell portalLabel="Administration Portal" navItems={ADMIN_NAV} mobileTabs={ADMIN_MOBILE} announcement={announcement}>
      {children}
    </PortalShell>
  );
}
