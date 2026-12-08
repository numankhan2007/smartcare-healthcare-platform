import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { UserSummary } from '../../lib/api';

export function getDefaultPortalRoute(role?: UserSummary['role']): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'CAREGIVER') return '/caretaker/dashboard';
  if (role === 'DOCTOR') return '/doctor/dashboard';
  return '/dashboard';
}

export function RequireAuth({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserSummary['role'][];
  children: React.ReactNode;
}) {
  const { token, user, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="sc-card p-8 text-center text-sm text-[var(--color-ink-muted)]">
        Checking session permissions...
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="sc-card p-6 sm:p-8 space-y-4 text-center" role="alert">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold text-[var(--color-navy)] m-0">Access Restricted</h1>
          <p className="text-sm text-[var(--color-ink-muted)] m-0">
            Your signed-in role (<span className="font-mono-tabular font-semibold">{user.role}</span>) does not have permission to open this workspace.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to={getDefaultPortalRoute(user.role)} className="sc-btn-primary inline-flex items-center text-sm">
              Go to Your Portal
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="sc-btn-secondary inline-flex items-center text-sm"
            >
              Switch Account
            </button>
            <Link to="/" className="sc-btn-secondary inline-flex items-center text-sm">
              Public Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
