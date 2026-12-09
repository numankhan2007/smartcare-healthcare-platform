const VOICE_PREF_KEY = 'smartcare_voice_feedback';

export function isVoiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function isVoiceFeedbackEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(VOICE_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setVoiceFeedbackEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_PREF_KEY, enabled ? 'true' : 'false');
    if (!enabled) {
      stopSpeech();
    }
  } catch {
    // Ignore private mode storage restriction
  }
}

export function stopSpeech(): void {
  if (!isVoiceSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore synth failure
  }
}

export function speakFeedback(text: string, force = false): boolean {
  if (!text.trim() || !isVoiceSupported()) return false;
  if (!force && !isVoiceFeedbackEnabled()) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.trim().slice(0, 420));
    utter.rate = 1.0;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
