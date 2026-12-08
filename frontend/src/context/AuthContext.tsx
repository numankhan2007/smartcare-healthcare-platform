import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { smartcareApi, UserSummary } from '../lib/api';

interface AuthContextValue {
  token: string | null;
  user: UserSummary | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: { fullName: string; email: string; phoneNumber?: string; password: string }) => Promise<void>;
  logout: () => void;
  setSession: (token: string, user: UserSummary) => void;
}

const TOKEN_KEY = 'smartcare_access_token';
const USER_KEY = 'smartcare_user';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<UserSummary | null>(() => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserSummary;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(false);

  const setSession = useCallback((nextToken: string, nextUser: UserSummary) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    smartcareApi
      .getMe(token)
      .then((profile) => {
        if (active) {
          setUser({
            id: profile.id,
            fullName: profile.fullName,
            email: profile.email,
            role: profile.role,
          });
        }
      })
      .catch(() => {
        // Keep session only if server didn't reject token
      });
    return () => {
      active = false;
    };
  }, [token]);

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
    async (payload: { fullName: string; email: string; phoneNumber?: string; password: string }) => {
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
    <AuthContext.Provider value={{ token, user, loading, login, register, logout, setSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
