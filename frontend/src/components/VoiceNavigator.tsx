import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, MicOff, Send } from 'lucide-react';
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
    return { route: '/hospitals', feedback: 'Opening Nearby Hospital and Doctor Discovery.' };
  }
  if (/\b(report|lab|blood|cbc|upload)\b/.test(lower)) {
    return { route: '/reports', feedback: 'Opening Medical Report Explanation.' };
  }
  if (/\b(diet|calorie|meal|food|breakfast|lunch|dinner)\b/.test(lower)) {
    return { route: '/diet', feedback: 'Opening Diet and Calorie Summary.' };
  }
  if (/\b(profile|account|history)\b/.test(lower)) {
    return { route: '/profile', feedback: 'Opening Patient Health Profile.' };
  }
  if (/\b(home|dashboard|overview)\b/.test(lower)) {
    return { route: '/', feedback: 'Returning to SmartCare overview.' };
  }
  return {
    route: '/symptoms',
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
      setFeedback('Voice recognition is unavailable in this browser. Type a command such as "Check headache symptoms" or "Open SOS".');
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
      setFeedback('Could not capture audio. Please type your voice command below.');
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <section aria-label="Voice assistant navigation" className="sc-card p-3 sm:p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleTranscript(command);
        }}
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleVoice}
            aria-pressed={listening}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium min-block-size-[44px] transition-colors ${
              listening
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'border-[var(--color-border-strong)] bg-white text-[var(--color-ink)] hover:border-[var(--color-primary)]'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
            <span>{listening ? 'Stop mic' : speechSupported ? 'Voice nav' : 'Voice cmd'}</span>
          </button>
        </div>

        <label htmlFor="voice-cmd-input" className="visually-hidden">
          Voice or quick navigation command
        </label>
        <input
          id="voice-cmd-input"
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder='Try "Find a cardiologist", "Open SOS", or "I have had a headache for 3 days"'
          className="sc-input flex-1 text-sm"
        />
        <button type="submit" className="sc-btn-secondary inline-flex items-center justify-center gap-1.5 text-sm shrink-0">
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Navigate</span>
        </button>
      </form>
      {feedback && (
        <p className="mt-2 text-xs text-[var(--color-ink-muted)]" role="status">
          {feedback}
        </p>
      )}
    </section>
  );
}
