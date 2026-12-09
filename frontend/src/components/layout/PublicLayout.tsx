import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SmartCareLogoMark } from '../Illustrations';
import { SiteFooter } from './SiteFooter';
import { getDefaultPortalRoute } from '../guards/RoleGuard';

export function PublicLayout({
  children,
  announcement,
  variant: _variant = 'app',
}: {
  children: React.ReactNode;
  announcement: string;
  variant?: 'landing' | 'app';
}) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {announcement}
      </div>

      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-white">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 no-underline">
            <SmartCareLogoMark className="h-9 w-9 shrink-0" />
            <span className="text-lg font-semibold tracking-tight text-[var(--color-navy)]">SmartCare</span>
          </Link>

          <div className="hidden md:flex shrink-0 items-center gap-2.5">
            {user ? (
              <>
                <Link to={getDefaultPortalRoute(user.role)} className="sc-btn-primary inline-flex items-center text-sm">
                  Go to Portal
                </Link>
                <button type="button" onClick={logout} className="sc-btn-secondary text-sm">
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium text-[var(--color-navy)] hover:bg-[var(--color-primary-soft)]"
                >
                  Sign In
                </Link>
                <Link to="/register" className="sc-btn-primary inline-flex items-center text-sm">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--color-border)] bg-white text-[var(--color-navy)]"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>

        {mobileOpen && (
          <nav aria-label="Mobile menu" className="border-t border-[var(--color-border)] bg-white px-4 py-3 md:hidden">
            <ul className="m-0 list-none space-y-1 p-0">
              <li className="flex flex-col gap-2">
                {user ? (
                  <>
                    <Link
                      to={getDefaultPortalRoute(user.role)}
                      onClick={() => setMobileOpen(false)}
                      className="sc-btn-primary text-center text-sm"
                    >
                      Go to Portal
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        logout();
                      }}
                      className="sc-btn-secondary text-sm"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="sc-btn-secondary text-center text-sm"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="sc-btn-primary text-center text-sm"
                    >
                      Get Started
                    </Link>
                  </>
                )}
              </li>
            </ul>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>

      <SiteFooter />
    </div>
  );
}
