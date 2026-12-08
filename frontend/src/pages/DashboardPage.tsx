import { useEffect, useState } from 'react';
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
import { HeroClinicalVector } from '../components/Illustrations';
import { MedicalDisclaimer } from '../components/MedicalDisclaimer';

const MODULES = [
  {
    title: 'AI Symptom Triage',
    description: 'Enter symptoms by text or voice with age, duration, and severity to identify suitable specialists.',
    to: '/symptoms',
    cta: 'Assess symptoms',
    image: '/images/symptom-triage.webp',
    icon: Activity,
  },
  {
    title: 'Hospital & Doctor Finder',
    description: 'Compare nearby clinics and specialists by distance radius, rating, and emergency availability.',
    to: '/hospitals',
    cta: 'Explore nearby care',
    image: '/images/hospital-compass.webp',
    icon: Building2,
  },
  {
    title: 'Medical Report Clarity',
    description: 'Upload blood work or lab PDFs for plain-language explanations of biomarkers and clinical terms.',
    to: '/reports',
    cta: 'Explain a report',
    image: '/images/report-clarity.webp',
    icon: FileText,
  },
  {
    title: 'Diet & Calorie Summary',
    description: 'Record breakfast, lunch, dinner, and snacks with automated calorie and macronutrient tracking.',
    to: '/diet',
    cta: 'Track daily meals',
    image: '/images/nutrition-balance.webp',
    icon: Utensils,
  },
];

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
      {/* Minimal Hero Panel with Clear Gradient + Ambient GIF Backdrop + Static WebP/SVG */}
      <section className="sc-card-gradient relative overflow-hidden p-6 sm:p-10">
        <MotionBackdrop
          gifSrc="/images/hero-calm-pulse.gif"
          staticWebpSrc="/images/hero-calm-pulse.webp"
          label="hero ambient waves"
          className="absolute inset-0 h-full w-full opacity-55"
        />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-primary-border)] bg-white/90 px-3 py-1 text-xs font-medium text-[var(--color-primary)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unified Healthcare Navigation Platform</span>
            </div>

            <h1 className="text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-4xl">
              Clear guidance from symptoms to trusted local care.
            </h1>

            <p className="max-w-[60ch] text-base text-[var(--color-ink-muted)]">
              {user
                ? `Welcome back, ${user.fullName}. Navigate symptom assessment, nearby specialists, lab report explanations, caregiver SOS support, and daily nutrition in one calm workspace.`
                : 'SmartCare brings AI-assisted symptom guidance, nearby hospital discovery, plain-language lab report explanations, caregiver SOS assistance, and diet summaries into one serene interface.'}
            </p>

            <div className="flex flex-wrap gap-3">
              <Link to="/symptoms" className="sc-btn-primary inline-flex items-center gap-2">
                <span>Start Symptom Check</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/caretakers" className="sc-btn-secondary inline-flex items-center gap-2">
                <HeartHandshake className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Caregiver &amp; SOS</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white/90 p-3 shadow-sm">
              <img
                src="/images/hero-navigation.webp"
                alt="Minimalist SmartCare patient navigation overview"
                width={960}
                height={640}
                fetchPriority="high"
                className="w-full h-auto rounded-xl object-cover"
              />
              <div className="mt-3 border-t border-[var(--color-border)] pt-3">
                <HeroClinicalVector className="mx-auto max-w-[320px]" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Feature Pillars */}
      <section aria-labelledby="pillars-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pillars-heading" className="text-xl font-semibold text-[var(--color-ink)]">
            Patient Support Modules
          </h2>
          <span className="text-xs text-[var(--color-ink-muted)]">
            Voice commands supported across every module
          </span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {MODULES.map(({ title, description, to, cta, image, icon: Icon }) => (
            <article key={to} className="sc-card overflow-hidden flex flex-col">
              <div className="h-36 w-full overflow-hidden border-b border-[var(--color-border)] bg-[var(--sc-slate-50)]">
                <img
                  src={image}
                  alt=""
                  width={640}
                  height={400}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-5">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
                    <Icon className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                    <h3>{title}</h3>
                  </div>
                  <p className="text-sm text-[var(--color-ink-muted)]">{description}</p>
                </div>
                <div className="mt-4">
                  <Link
                    to={to}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:underline"
                  >
                    <span>{cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Live Microservice Architecture Health */}
      <section aria-labelledby="services-heading" className="sc-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="services-heading" className="text-base font-semibold text-[var(--color-ink)]">
            Microservices Status
          </h2>
          <span className="text-xs text-[var(--color-ink-muted)]">
            Gateway-routed Java Spring Boot &amp; FastAPI AI cluster
          </span>
        </div>
        {gatewayServices ? (
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 list-none m-0 p-0">
            {Object.entries(gatewayServices).map(([name, state]) => (
              <li
                key={name}
                className="flex items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--sc-slate-50)] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[var(--color-ink)] truncate">{name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono-tabular text-[11px] font-medium ${
                    state === 'UP'
                      ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                      : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                  }`}
                >
                  {state}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-[var(--color-ink-muted)] m-0">
            Start the API Gateway and microservices to inspect live cluster health.
          </p>
        )}
      </section>

      <MedicalDisclaimer />
    </div>
  );
}
