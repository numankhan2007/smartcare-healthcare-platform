import { Link } from 'react-router-dom';
import { Activity, ArrowRight, HeartHandshake, MapPin, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDefaultPortalRoute } from '../../components/guards/RoleGuard';

const HIGHLIGHTS = [
  {
    title: 'Symptom & Lab Clarity',
    description: 'Organize symptoms by category, see suitable specialists, and read lab reports in plain language.',
    icon: Activity,
  },
  {
    title: 'Live Hospital & Doctor Map',
    description: 'Detect nearby hospitals, emergency units, clinics, and doctors around your live location.',
    icon: MapPin,
  },
  {
    title: 'Caretaker & Diet Support',
    description: 'Coordinate trusted family caretakers with SOS check-ins alongside daily nutrition tracking.',
    icon: HeartHandshake,
  },
];

export function HomePage() {
  const { user } = useAuth();
  const portalTarget = user ? getDefaultPortalRoute(user.role) : '/login';

  return (
    <div className="w-full py-10 sm:py-16 lg:py-20 space-y-16 sm:space-y-24">
      {/* Minimal Centered Hero */}
      <section className="mx-auto max-w-3xl text-center space-y-6 px-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-4 py-1.5 text-xs font-medium text-[var(--color-navy)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
          <span>Smart Healthcare Navigation</span>
        </div>

        <h1 className="text-4xl font-semibold tracking-tight leading-[1.12] text-[var(--color-navy)] sm:text-5xl lg:text-6xl m-0">
          Healthcare clarity in one calm place.
        </h1>

        <p className="mx-auto max-w-[48ch] text-base sm:text-lg leading-relaxed text-[var(--color-ink-muted)] m-0">
          Understand symptoms, locate nearby hospitals and doctors, coordinate caretakers, and track daily care in one portal.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            to={portalTarget}
            className="sc-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full px-7 text-base"
          >
            <span>{user ? 'Open My Portal' : 'Open SmartCare Portal'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {!user && (
            <Link
              to="/register"
              className="sc-btn-secondary w-full sm:w-auto inline-flex items-center justify-center rounded-full px-7 text-base"
            >
              Create Account
            </Link>
          )}
        </div>

        <p className="text-xs text-[var(--color-ink-subtle)] m-0 pt-1">
          Informational healthcare navigation only — not a medical diagnosis or replacement for licensed clinicians.
        </p>
      </section>

      {/* Clean 3-Pillar Overview */}
      <section aria-label="Core capabilities" className="grid gap-6 md:grid-cols-3">
        {HIGHLIGHTS.map(({ title, description, icon: Icon }) => (
          <article key={title} className="sc-card p-6 sm:p-7 space-y-3 bg-white">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">{title}</h2>
            <p className="text-sm leading-relaxed text-[var(--color-ink-muted)] m-0">{description}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
