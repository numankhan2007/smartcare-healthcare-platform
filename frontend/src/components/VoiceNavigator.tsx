import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Mic, MicOff, X } from 'lucide-react';
import { smartcareApi } from '../lib/api';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

function localFallbackRoute(transcript: string): { route: string; feedback: string; extracted?: string } {
  const lower = transcript.toLowerCase();
  if (/\b(sos|emergency|caregiver|caretaker)\b/.test(lower)) {
    return {
      route: lower.includes('sos') || lower.includes('emergency') ? '/caretakers?sos=1' : '/caretakers',
      feedback: 'Opening Caregiver and SOS Support.',
    };
  }
  if (/\b(hospital|doctor|clinic|cardiologist|neurologist|dermatologist)\b/.test(lower)) {
    return { route: '/find-care', feedback: 'Opening Nearby Hospital and Doctor Discovery.' };
  }
  if (/\b(report|lab|blood|cbc|upload)\b/.test(lower)) {
    return { route: '/reports', feedback: 'Opening Medical Report Explanation.' };
  }
  if (/\b(diet|calorie|meal|food|breakfast|lunch|dinner)\b/.test(lower)) {
    return { route: '/health-tracking', feedback: 'Opening Diet and Calorie Summary.' };
  }
  if (/\b(profile|account|history)\b/.test(lower)) {
    return { route: '/profile', feedback: 'Opening Patient Health Profile.' };
  }
  if (/\b(home|dashboard|overview)\b/.test(lower)) {
    return { route: '/dashboard', feedback: 'Opening SmartCare Patient Dashboard.' };
  }
  return {
    route: '/symptom-check',
    feedback: 'Routing to AI Symptom Assessment.',
    extracted: transcript,
  };
}

export function VoiceNavigator({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const navigate = useNavigate();
  const [command, setCommand] = useState('');
  const [listening, setListening] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const speechSupported =
    typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  async function handleTranscript(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    try {
      const res = await smartcareApi.parseVoiceIntent(trimmed);
      setFeedback(res.spoken_feedback);
      onAnnounce(res.spoken_feedback);
      if (res.route) {
        navigate(res.route, {
          state: res.extracted_symptoms ? { prefillSymptoms: res.extracted_symptoms } : undefined,
        });
      }
    } catch {
      const fb = localFallbackRoute(trimmed);
      setFeedback(fb.feedback);
      onAnnounce(fb.feedback);
      navigate(fb.route, {
        state: fb.extracted ? { prefillSymptoms: fb.extracted } : undefined,
      });
    }
  }

  function toggleVoice() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      setFeedback('Microphone unavailable here — type a command like "headache 3 days" or "Open SOS".');
      return;
    }
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript ?? '';
      setCommand(spoken);
      handleTranscript(spoken);
    };
    rec.onerror = () => {
      setListening(false);
      setFeedback('Could not capture audio. Please type your command below.');
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <section aria-label="Voice assistant navigation" className="relative w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleTranscript(command);
        }}
        className="flex h-12 items-center gap-2 rounded-full border border-[var(--color-border-strong)] bg-white p-1.5 shadow-[0_1px_3px_rgba(16,32,48,0.04)] transition-colors focus-within:border-[var(--color-primary)]"
      >
        <button
          type="button"
          onClick={toggleVoice}
          aria-pressed={listening}
          aria-label={listening ? 'Stop voice recognition' : speechSupported ? 'Voice navigation' : 'Voice command info'}
          className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors ${
            listening
              ? 'bg-[var(--color-primary)] text-white'
              : 'bg-[var(--sc-slate-50)] text-[var(--color-ink-secondary)] border border-[var(--color-border)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]'
          }`}
        >
          {listening ? (
            <MicOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Mic className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{listening ? 'Listening' : 'Voice'}</span>
        </button>

        <label htmlFor="voice-cmd-input" className="visually-hidden">
          Voice or quick navigation command
        </label>
        <input
          id="voice-cmd-input"
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder='Try "headache", "doctor", "SOS"'
          className="min-w-0 flex-1 bg-transparent px-2 text-base text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:outline-none"
        />

        {command && (
          <button
            type="button"
            onClick={() => {
              setCommand('');
              setFeedback(null);
            }}
            aria-label="Clear command"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-ink-subtle)] hover:bg-[var(--sc-slate-100)] hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="submit"
          aria-label="Run voice or text navigation command"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          <span className="hidden sm:inline">Go</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>

      {feedback && (
        <div
          role="status"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[var(--color-primary-border)] bg-white px-3.5 py-2.5 text-sm text-[var(--color-ink-secondary)] shadow-md lg:absolute lg:inset-x-0 lg:top-full lg:z-40"
        >
          <span className="truncate">{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss command status"
            className="shrink-0 rounded p-1 text-[var(--color-ink-subtle)] hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
