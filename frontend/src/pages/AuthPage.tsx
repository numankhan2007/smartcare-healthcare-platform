import { useState } from 'react';
import { LoginPage, RegisterPage } from './public/AuthPages';

/**
 * Legacy wrapper preserved for compatibility; delegates directly to the
 * OTP-enforced public authentication pages.
 */
export function AuthPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');

  return mode === 'login' ? (
    <div>
      <LoginPage onAnnounce={onAnnounce} />
      <div className="mt-4 text-center">
        <button
          type="button"
          onClick={() => setMode('register')}
          className="text-sm font-medium text-[var(--color-primary)] hover:underline"
        >
          Switch to OTP registration
        </button>
      </div>
    </div>
  ) : (
    <div>
      <RegisterPage onAnnounce={onAnnounce} />
      <div className="mt-4 text-center">
        <button
          type="button"
          onClick={() => setMode('login')}
          className="text-sm font-medium text-[var(--color-primary)] hover:underline"
        >
          Back to sign in
        </button>
      </div>
    </div>
  );
}
