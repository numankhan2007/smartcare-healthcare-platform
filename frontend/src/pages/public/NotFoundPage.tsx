import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home, LifeBuoy, LogIn, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDefaultPortalRoute } from '../../components/guards/RoleGuard';

export function NotFoundPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const portalRoute = user ? getDefaultPortalRoute(user.role) : '/';

  return (
    <div className="mx-auto max-w-2xl py-8 sm:py-12">
      <section className="sc-card p-6 sm:p-10 text-center space-y-6" aria-labelledby="not-found-title">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3 py-0.5 text-xs font-semibold font-mono-tabular text-[var(--color-navy)]">
            HTTP 404 &middot; Page Not Found
          </span>
          <h1 id="not-found-title" className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">
            We couldn&apos;t find that SmartCare page
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)] m-0 max-w-md mx-auto">
            The address{' '}
            <code className="rounded bg-[var(--color-bg)] px-1.5 py-0.5 text-xs font-mono-tabular text-[var(--color-navy)] border border-[var(--color-border)]">
              {location.pathname}
            </code>{' '}
            does not match an active page or may have been moved.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          {user ? (
            <Link to={portalRoute} className="sc-btn-primary inline-flex items-center gap-1.5 text-sm">
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Return to Portal</span>
            </Link>
          ) : (
            <Link to="/" className="sc-btn-primary inline-flex items-center gap-1.5 text-sm">
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Return Home</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Go Back</span>
          </button>

          {user && (
            <Link to="/find-care" className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm">
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Find Care</span>
            </Link>
          )}

          {!user && (
            <Link to="/login" className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Sign In</span>
            </Link>
          )}
        </div>

        {user && (
          <div className="border-t border-[var(--color-border)] pt-5 text-xs text-[var(--color-ink-muted)] flex flex-wrap items-center justify-center gap-4">
            <Link to="/symptom-check" className="text-[var(--color-primary)] font-medium hover:underline">
              Symptom Assessment
            </Link>
            <Link to="/reports" className="text-[var(--color-primary)] font-medium hover:underline">
              Lab Report Explainer
            </Link>
            <Link to="/about" className="text-[var(--color-primary)] font-medium hover:underline">
              About SmartCare
            </Link>
            <Link to="/help" className="inline-flex items-center gap-1 text-[var(--color-primary)] font-medium hover:underline">
              <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Help &amp; Support</span>
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
