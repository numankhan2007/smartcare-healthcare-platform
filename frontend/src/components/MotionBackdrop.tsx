import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

interface MotionBackdropProps {
  gifSrc: string;
  staticWebpSrc: string;
  alt?: string;
  className?: string;
  label?: string;
}

/**
 * Renders a subtle ambient GIF background paired with a static WebP fallback,
 * honoring prefers-reduced-motion and providing a WCAG 2.2.2 Pause/Play control.
 */
export function MotionBackdrop({
  gifSrc,
  staticWebpSrc,
  alt = '',
  className = '',
  label = 'ambient motion',
}: MotionBackdropProps) {
  const [paused, setPaused] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setPaused(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <>
      <img
        src={paused ? staticWebpSrc : gifSrc}
        alt={alt}
        width={640}
        height={360}
        aria-hidden={alt === ''}
        className={`pointer-events-none select-none object-cover ${className}`}
      />
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? `Play ${label}` : `Pause ${label}`}
        className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-white/92 px-3 py-1.5 text-[11px] font-medium text-[var(--color-ink-muted)] shadow-xs backdrop-blur-sm transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-ink)]"
      >
        {paused ? <Play className="h-3 w-3" aria-hidden="true" /> : <Pause className="h-3 w-3" aria-hidden="true" />}
        <span>{paused ? 'Play bg' : 'Pause bg'}</span>
      </button>
    </>
  );
}
