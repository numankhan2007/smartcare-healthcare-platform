import { useEffect } from 'react';
import { isVoiceFeedbackEnabled, speakFeedback } from '../../utils/voiceSpeech';

interface AiWorkingIndicatorProps {
  active: boolean;
  label: string;
  detail?: string;
  completedText?: string;
  className?: string;
}

/**
 * Displays a compact animated activity indicator while AI, GPS, or upload operations are in progress.
 * Stays hidden when idle so finished screens remain clean and uncluttered.
 */
export function AiWorkingIndicator({
  active,
  label,
  detail,
  className = '',
}: AiWorkingIndicatorProps) {
  useEffect(() => {
    if (active && isVoiceFeedbackEnabled()) {
      speakFeedback(`${label}. ${detail || ''}`, false);
    }
  }, [active, label, detail]);

  if (!active) {
    return null;
  }

  return (
    <div
      className={`rounded-xl border border-blue-200 bg-[var(--color-primary-soft)] p-3.5 text-sm text-[var(--color-navy)] ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5">
        <span className="sc-voice-wave" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </span>
        <span className="font-semibold">{label}</span>
      </div>
      <div className="mt-2.5 space-y-1.5">
        <progress className="sc-working-bar" aria-label={label} />
        {detail && <p className="text-xs text-[var(--color-ink-muted)] m-0">{detail}</p>}
      </div>
    </div>
  );
}
