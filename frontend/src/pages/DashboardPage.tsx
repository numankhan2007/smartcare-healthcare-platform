import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  FileText,
  HeartHandshake,
  ShieldCheck,
  Utensils,
} from 'lucide-react';
import { smartcareApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MotionBackdrop } from '../components/MotionBackdrop';
import { MedicalDisclaimer } from '../components/MedicalDisclaimer';

const MODULES = [
  {
    eyebrow: 'Symptom Triage',
    title: 'AI Symptom Assessment',
    description: 'Describe symptoms by text or voice with age, duration, and severity to identify the right medical specialist.',
    to: '/symptoms',
    cta: 'Assess symptoms',
    image: '/images/symptom-triage.webp',
    icon: Activity,
  },
  {
    eyebrow: 'Facility Discovery',
    title: 'Hospitals & Doctors',
    description: 'Compare nearby clinics and specialists by distance radius, patient rating, and 24/7 emergency access.',
    to: '/hospitals',
    cta: 'Explore nearby care',
    image: '/images/hospital-compass.webp',
    icon: Building2,
  },
  {
    eyebrow: 'Lab Translation',
    title: 'Medical Report Clarity',
    description: 'Upload blood panels or lab summaries for plain-language biomarker explanations and terminology guides.',
    to: '/reports',
    cta: 'Explain a report',
    image: '/images/report-clarity.webp',
    icon: FileText,
  },
  {
    eyebrow: 'Daily Nutrition',
    title: 'Diet & Calorie Summary',
    description: 'Log breakfast, lunch, dinner, and snacks with automated calorie balance and macronutrient tracking.',
    to: '/diet',
    cta: 'Track daily meals',
    image: '/images/nutrition-balance.webp',
    icon: Utensils,
  },
];

function SubtleGridAccent() {
  const patternId = useId();
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute right-0 top-0 h-28 w-44 text-[var(--color-ink)] opacity-[0.045] [mask-image:radial-gradient(farthest-side_at_top_right,white,transparent)]"
    >
      <defs>
        <pattern id={patternId} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [gatewayServices, setGatewayServices] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    let active = true;
    smartcareApi
      .gatewayStatus()
      .then((res) => {
        if (active) setGatewayServices(res.services);
      })
      .catch(() => {
        if (active) setGatewayServices(null);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-8">
      {/* Executive Calm Hero Panel */}
      <section className="sc-card-gradient relative overflow-hidden p-5 pb-14 sm:p-8 sm:pb-12 lg:p-10 lg:pb-12">
        <MotionBackdrop
          gifSrc="/images/hero-calm-pulse.gif"
          staticWebpSrc="/images/hero-calm-pulse.webp"
          label="hero ambient waves"
          className="absolute inset-0 h-full w-full opacity-75"
        />

        <div className="relative z-10 grid items-center gap-7 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-5 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-primary-border)] bg-white/95 px-3 py-1 text-xs font-medium text-[var(--color-primary)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unified Healthcare Navigation</span>
            </div>

            <h1 className="text-2xl font-semibold leading-[1.14] tracking-tight text-[var(--color-ink)] sm:text-3xl lg:text-[2.25rem]">
              Clear guidance from symptoms to trusted local care.
            </h1>

            <p className="max-w-[52ch] text-sm leading-relaxed text-[var(--color-ink-muted)] sm:text-base m-0">
              {user
                ? `Welcome back, ${user.fullName}. Navigate symptom triage, nearby specialists, lab report explanations, caregiver SOS support, and daily nutrition from one calm workspace.`
                : 'SmartCare connects AI-assisted symptom guidance, nearby hospital discovery, plain-language report explanations, caregiver SOS support, and diet tracking in one structured workspace.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/symptoms" className="sc-btn-primary inline-flex items-center gap-2 text-sm">
                <span>Start Symptom Check</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/hospitals" className="sc-btn-secondary inline-flex items-center gap-2 text-sm">
                <Building2 className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Find Nearby Care</span>
              </Link>
            </div>

            <dl className="m-0 grid grid-cols-3 gap-3 border-t border-[var(--color-border)] pt-4 text-xs">
              <div>
                <dt className="font-semibold text-[var(--color-ink)]">Voice + Text</dt>
                <dd className="m-0 mt-0.5 text-[var(--color-ink-subtle)]">Symptom intake</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--color-ink)]">Lab Clarity</dt>
                <dd className="m-0 mt-0.5 text-[var(--color-ink-subtle)]">Plain biomarkers</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--color-ink)]">Caregiver SOS</dt>
                <dd className="m-0 mt-0.5 text-[var(--color-ink-subtle)]">Instant check-in</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-white/90 bg-[#EDF3F6] shadow-[0_14px_34px_-16px_rgba(18,33,48,0.16)]">
              <img
                src="/images/hero-navigation.webp"
                alt="Architectural translucent pathway illustrating calm healthcare navigation"
                width={960}
                height={720}
                fetchPriority="high"
                className="aspect-[4/3] w-full object-cover"
              />
              <div className="border-t border-[var(--color-border)] bg-white/90 px-4 py-2.5 backdrop-blur-md">
                <p className="m-0 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
                  <span className="font-medium text-[var(--color-ink-secondary)]">Structured Care Pathway</span>
                  <span className="font-mono-tabular text-[11px] text-[var(--color-primary)]">
                    Triage &middot; Specialist &middot; Report &middot; Support
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Support Modules (Architectural Hairline Grid) */}
      <section aria-labelledby="pillars-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="pillars-heading" className="text-xl font-semibold text-[var(--color-ink)] m-0">
              Patient Support Modules
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)] m-0">
              Explore specialized workflows or navigate using the command bar above.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-border)] sm:grid-cols-2">
          {MODULES.map(({ eyebrow, title, description, to, cta, image, icon: Icon }) => (
            <article
              key={to}
              className="group relative flex flex-col justify-between bg-white/95 p-5 transition-colors hover:bg-[var(--sc-slate-25)] sm:p-6"
            >
              <SubtleGridAccent />

              <div className="relative space-y-4">
                <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--sc-slate-50)]">
                  <img
                    src={image}
                    alt=""
                    width={768}
                    height={576}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{eyebrow}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[var(--color-ink)] m-0">{title}</h3>
                  <p className="text-sm leading-relaxed text-[var(--color-ink-muted)] m-0">{description}</p>
                </div>
              </div>

              <div className="relative mt-5 border-t border-dashed border-[var(--color-border)] pt-3.5">
                <Link
                  to={to}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:text-[var(--color-primary-hover)]"
                >
                  <span>{cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Dedicated Caregiver & SOS Support Strip */}
      <section className="sc-card-gradient relative overflow-hidden p-5 pb-14 sm:p-6 sm:pb-12">
        <MotionBackdrop
          gifSrc="/images/care-ambient-bg.gif"
          staticWebpSrc="/images/care-ambient-bg.webp"
          label="caregiver ambient waves"
          className="absolute inset-0 h-full w-full opacity-60"
        />

        <div className="relative z-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5 max-w-[60ch]">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-primary-border)] bg-white text-[var(--color-primary)]">
              <HeartHandshake className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[var(--color-ink)] m-0">
                Caregiver Network &amp; SOS Assistance
              </h2>
              <p className="text-xs leading-relaxed text-[var(--color-ink-muted)] sm:text-sm m-0">
                Associate eligible trusted caregivers (15&ndash;75 years with safeguarding consent) and trigger instant check-in alerts when needed.
              </p>
            </div>
          </div>

          <div className="flex w-full shrink-0 flex-wrap gap-2.5 sm:w-auto">
            <Link to="/caretakers" className="sc-btn-secondary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 text-xs sm:text-sm">
              <span>Manage Caregivers</span>
            </Link>
            <Link
              to="/caretakers?sos=1"
              className="flex-1 sm:flex-none inline-flex min-h-11 items-center justify-center rounded-[var(--sc-radius-sm)] border border-[var(--sc-crimson-200)] bg-[var(--sc-crimson-50)] px-4 text-xs sm:text-sm font-semibold text-[var(--color-danger)] hover:bg-[#fae6e6]"
            >
              Open SOS Panel
            </Link>
          </div>
        </div>
      </section>

      {/* Compact System Connectivity Bar */}
      <section aria-labelledby="services-heading" className="sc-card px-4 py-3.5 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 id="services-heading" className="text-xs font-semibold uppercase tracking-wider text-[var(--color-ink-muted)] m-0">
              Microservices Status
            </h2>
          </div>

          {gatewayServices ? (
            <ul className="m-0 flex flex-wrap gap-2 list-none p-0">
              {Object.entries(gatewayServices).map(([name, state]) => (
                <li
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--sc-slate-25)] px-2.5 py-1 text-[11px]"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      state === 'UP' ? 'bg-[var(--color-success)]' : 'bg-[var(--color-warning)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[var(--color-ink-secondary)]">{name}</span>
                  <span className="font-mono-tabular text-[var(--color-ink-subtle)]">{state}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-xs text-[var(--color-ink-muted)]">
              Connect the API Gateway to view live service health.
            </p>
          )}
        </div>
      </section>

      <MedicalDisclaimer />
    </div>
  );
}
