import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, registerUnauthorizedHandler, smartcareApi, UserSummary } from '../lib/api';

interface AuthContextValue {
  token: string | null;
  user: UserSummary | null;
  loading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: { fullName: string; email: string; phoneNumber?: string; password: string; otpCode: string }) => Promise<void>;
  logout: () => void;
  setSession: (token: string, user: UserSummary) => void;
}

const TOKEN_KEY = 'smartcare_access_token';
const USER_KEY = 'smartcare_user';

const AuthContext = createContext<AuthContextValue | null>(null);

function parseJwtExpiryMs(rawToken: string | null): number | null {
  if (!rawToken) return null;
  const parts = rawToken.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof decoded.exp === 'number' ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
}

function isTokenExpired(rawToken: string | null): boolean {
  const expMs = parseJwtExpiryMs(rawToken);
  return expMs !== null && expMs <= Date.now() + 5_000;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [sessionNotice, setSessionNotice] = useState<string | null>(() => {
    const existing = localStorage.getItem(TOKEN_KEY);
    if (existing && isTokenExpired(existing)) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return 'Your previous session has expired. Please sign in again.';
    }
    return null;
  });

  const [token, setToken] = useState<string | null>(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored && isTokenExpired(stored)) {
      return null;
    }
    return stored;
  });

  const [user, setUser] = useState<UserSummary | null>(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    if (!storedToken || isTokenExpired(storedToken)) return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserSummary;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(false);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const setSession = useCallback((nextToken: string, nextUser: UserSummary) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setSessionNotice(null);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const clearSessionWithNotice = useCallback((notice: string | null) => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setSessionNotice(notice);
  }, []);

  const logout = useCallback(() => {
    clearSessionWithNotice(null);
  }, [clearSessionWithNotice]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearSessionWithNotice('Your session expired or is no longer valid. Please sign in again.');
    });
    return () => registerUnauthorizedHandler(null);
  }, [clearSessionWithNotice]);

  useEffect(() => {
    if (!token) return;
    const expMs = parseJwtExpiryMs(token);
    if (expMs === null) return;
    const delayMs = expMs - Date.now();
    if (delayMs <= 5_000) {
      clearSessionWithNotice('Your session has expired. Please sign in again.');
      return;
    }
    if (delayMs > 86_400_000) return;
    const timer = globalThis.setTimeout(() => {
      clearSessionWithNotice('Your session has expired. Please sign in again.');
    }, delayMs);
    return () => globalThis.clearTimeout(timer);
  }, [token, clearSessionWithNotice]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    smartcareApi
      .getMe(token)
      .then((profile) => {
        if (active) {
          const syncedUser: UserSummary = {
            id: profile.id,
            fullName: profile.fullName,
            email: profile.email,
            role: profile.role,
          };
          localStorage.setItem(USER_KEY, JSON.stringify(syncedUser));
          setUser(syncedUser);
        }
      })
      .catch((err) => {
        if (active && err instanceof ApiError && (err.status === 401 || err.status === 403 || err.status === 404)) {
          clearSessionWithNotice(
            err.status === 401 ? 'Your session expired or was revoked. Please sign in again.' : null
          );
        }
      });
    return () => {
      active = false;
    };
  }, [token, clearSessionWithNotice]);

  const login = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      try {
        const res = await smartcareApi.login(email, password);
        setSession(res.accessToken, res.user);
      } finally {
        setLoading(false);
      }
    },
    [setSession]
  );

  const register = useCallback(
    async (payload: { fullName: string; email: string; phoneNumber?: string; password: string; otpCode: string }) => {
      setLoading(true);
      try {
        const res = await smartcareApi.register(payload);
        setSession(res.accessToken, res.user);
      } finally {
        setLoading(false);
      }
    },
    [setSession]
  );

  return (
    <AuthContext.Provider
      value={{ token, user, loading, sessionNotice, clearSessionNotice, login, register, logout, setSession }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
