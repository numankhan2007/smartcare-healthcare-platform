import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, LucideIcon, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MedicalDisclaimer } from './MedicalDisclaimer';

interface ShowcaseFeature {
  title: string;
  detail: string;
}

interface SignedOutShowcaseProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  imageSrc: string;
  previewHeading: string;
  features: ShowcaseFeature[];
  ctaLabel: string;
  disclaimerText?: string;
  children?: React.ReactNode;
}

/**
 * Structured two-column signed-out preview and instant demo sign-in card
 * for account-backed workspaces (Profile, Caregiver & SOS, Diet).
 */
export function SignedOutShowcase({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  imageSrc,
  previewHeading,
  features,
  ctaLabel,
  disclaimerText,
  children,
}: SignedOutShowcaseProps) {
  const { login, loading } = useAuth();
  const location = useLocation();
  const [demoError, setDemoError] = useState<string | null>(null);

  async function handleDemoLogin() {
    setDemoError(null);
    try {
      await login('arun@smartcare.health', 'SmartCare@123');
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to sign in with demo credentials.');
    }
  }

  return (
    <div className="space-y-7">
      <div className="space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)] sm:text-sm">
          {eyebrow}
        </span>
        <h1 className="text-2xl font-semibold text-[var(--color-ink)] sm:text-4xl m-0">{title}</h1>
        <p className="mt-1.5 text-base leading-relaxed text-[var(--color-ink-muted)] max-w-[65ch] m-0">
          {subtitle}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <section
          className="sc-card overflow-hidden order-2 lg:order-1 lg:col-span-7"
          aria-label={previewHeading}
        >
          <div className="border-b border-[var(--color-border)] bg-[var(--sc-slate-50)]">
            <img
              src={imageSrc}
              alt=""
              width={768}
              height={576}
              className="aspect-[16/9] w-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-7 space-y-4">
            <h2 className="text-xl font-semibold text-[var(--color-ink)] m-0">{previewHeading}</h2>
            <ul className="m-0 grid gap-3 list-none p-0">
              {features.map((f) => (
                <li
                  key={f.title}
                  className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--sc-slate-25)] p-4"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                  <div>
                    <strong className="block text-sm sm:text-base font-semibold text-[var(--color-ink)]">
                      {f.title}
                    </strong>
                    <span className="mt-0.5 block text-sm leading-relaxed text-[var(--color-ink-muted)]">
                      {f.detail}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            {children}
          </div>
        </section>

        <aside className="sc-card-gradient p-6 sm:p-8 space-y-5 order-1 lg:order-2 lg:col-span-5">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--color-primary-border)] bg-white text-[var(--color-primary)] shadow-xs">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-semibold text-[var(--color-ink)] m-0">
              Access your workspace
            </h2>
            <p className="text-base leading-relaxed text-[var(--color-ink-muted)] m-0">
              Sign in with your personal SmartCare account or explore instantly using the sample patient profile.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <Link
              to="/auth"
              state={{ from: location.pathname }}
              className="sc-btn-primary w-full inline-flex items-center justify-center gap-2 text-base"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              disabled={loading}
              onClick={handleDemoLogin}
              className="sc-btn-secondary w-full inline-flex items-center justify-center gap-2 text-sm sm:text-base"
            >
              <Sparkles className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>{loading ? 'Signing in...' : 'Preview with Demo Patient (Arun)'}</span>
            </button>
          </div>

          {demoError && (
            <p role="alert" className="rounded-lg bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)] m-0">
              {demoError}
            </p>
          )}

          <p className="border-t border-[var(--color-border)] pt-4 text-xs sm:text-sm leading-relaxed text-[var(--color-ink-subtle)] m-0">
            Patient health records, caregiver contacts, and daily calorie logs are isolated per authenticated account.
          </p>
        </aside>
      </div>

      <MedicalDisclaimer text={disclaimerText} />
    </div>
  );
}
