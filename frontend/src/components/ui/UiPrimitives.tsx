import React, { useEffect, useRef } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, LucideIcon, X } from 'lucide-react';
import { Link } from 'react-router-dom';

type BannerTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

const TONE_CLASSES: Record<BannerTone, string> = {
  info: 'border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] text-[var(--color-navy)]',
  success: 'border-[#B6E2CD] bg-[var(--color-success-soft)] text-[var(--color-success)]',
  warning: 'border-[#F3D79B] bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  danger: 'border-[var(--sc-danger-border)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
  neutral: 'border-[var(--color-border-strong)] bg-[var(--color-bg)] text-[var(--color-ink-muted)]',
};

const TONE_ICONS: Record<BannerTone, LucideIcon> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
  neutral: Info,
};

export function AlertBanner({
  tone = 'info',
  title,
  children,
  role = 'status',
}: {
  tone?: BannerTone;
  title?: string;
  children: React.ReactNode;
  role?: 'status' | 'alert';
}) {
  const Icon = TONE_ICONS[tone];
  return (
    <div role={role} className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm ${TONE_CLASSES[tone]}`}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="space-y-1">
        {title && <strong className="block font-semibold">{title}</strong>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function StatusBadge({
  tone = 'info',
  label,
}: {
  tone?: BannerTone;
  label: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}) {
  return (
    <div className="sc-card p-6 sm:p-8 text-center space-y-3">
      <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-[var(--color-navy)] m-0">{title}</h2>
      <p className="mx-auto max-w-[54ch] text-sm text-[var(--color-ink-muted)] m-0">{description}</p>
      {actionLabel && actionTo && (
        <div className="pt-1">
          <Link to={actionTo} className="sc-btn-primary inline-flex items-center justify-center text-sm">
            {actionLabel}
          </Link>
        </div>
      )}
      {actionLabel && onAction && !actionTo && (
        <div className="pt-1">
          <button type="button" onClick={onAction} className="sc-btn-primary inline-flex items-center justify-center text-sm">
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function ClinicalDisclaimer({ text }: { text?: string }) {
  return (
    <aside
      aria-label="Medical information notice"
      className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-primary-soft)]/55 px-4 py-3.5 text-sm text-[var(--color-ink-muted)]"
    >
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
      <p className="m-0">
        {text ??
          'SmartCare provides preliminary healthcare navigation and informational support only. It is not a medical diagnosis and does not replace evaluation by a qualified healthcare professional.'}
      </p>
    </aside>
  );
}

export function EmergencyBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl border-2 border-[var(--color-danger)] bg-[var(--color-danger-soft)] p-5 text-[var(--color-danger)] space-y-2"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
        <h2 className="text-base font-bold text-[var(--color-danger)] m-0">Urgent Medical Attention Recommended</h2>
      </div>
      <p className="text-sm leading-relaxed m-0">{message}</p>
      <p className="text-xs font-medium m-0">
        Please contact your local emergency services immediately (for example, dial your national emergency number or go to the nearest emergency hospital department).
      </p>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="confirm-dialog-title">
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
          <h2 id="confirm-dialog-title" className="text-lg font-semibold text-[var(--color-navy)] m-0">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--color-primary-soft)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">{description}</p>
        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="sc-btn-secondary text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={destructive ? 'sc-btn-danger text-sm' : 'sc-btn-primary text-sm'}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
