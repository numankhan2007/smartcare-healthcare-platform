import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function SiteFooter() {
  const { user } = useAuth();

  return (
    <footer className="border-t border-[var(--color-border)] bg-white py-8 text-sm text-[var(--color-ink-muted)]">
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1.5 max-w-lg">
            <strong className="text-base font-semibold text-[var(--color-navy)]">SmartCare</strong>
            <p className="text-sm text-[var(--color-ink-muted)] m-0">
              AI-assisted healthcare navigation, live hospital &amp; specialist discovery, medical report clarity, caregiver coordination, and daily nutrition tracking.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-8 gap-y-2.5 text-sm">
            {user && (
              <>
                <Link to="/about" className="text-[var(--color-ink-muted)] hover:text-[var(--color-primary)]">
                  About SmartCare
                </Link>
                <Link to="/about#how-it-works" className="text-[var(--color-ink-muted)] hover:text-[var(--color-primary)]">
                  How It Works
                </Link>
                <Link to="/help" className="text-[var(--color-ink-muted)] hover:text-[var(--color-primary)]">
                  Help &amp; Support
                </Link>
                <Link to="/help#accessibility" className="text-[var(--color-ink-muted)] hover:text-[var(--color-primary)]">
                  Accessibility Info
                </Link>
              </>
            )}
            <Link to="/terms" className="text-[var(--color-ink-muted)] hover:text-[var(--color-primary)]">
              Terms and Conditions
            </Link>
            <Link to="/privacy" className="text-[var(--color-ink-muted)] hover:text-[var(--color-primary)]">
              Privacy Policy
            </Link>
            <Link to="/medical-disclaimer" className="text-[var(--color-ink-muted)] hover:text-[var(--color-primary)]">
              Medical Disclaimer
            </Link>
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-4 text-xs text-[var(--color-ink-subtle)] sm:flex-row sm:items-center sm:justify-between">
          <p className="m-0">
            Informational healthcare navigation only — not a medical diagnosis or emergency ambulance replacement.
          </p>
          <p className="m-0">&copy; 2026 SmartCare Healthcare Platform</p>
        </div>
      </div>
    </footer>
  );
}
