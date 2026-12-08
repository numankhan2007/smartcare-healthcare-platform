import { Info } from 'lucide-react';

export function MedicalDisclaimer({ text }: { text?: string }) {
  return (
    <aside
      aria-label="Medical information notice"
      className="flex items-start gap-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-3 text-xs text-[var(--color-ink-muted)]"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
      <p className="m-0">
        {text ??
          'SmartCare provides preliminary healthcare navigation and informational support only. It is not a medical diagnosis and does not replace consultation with a qualified clinician.'}
      </p>
    </aside>
  );
}
