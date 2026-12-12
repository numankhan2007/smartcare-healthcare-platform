import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { NotificationItem, smartcareApi } from '../lib/api';
import { useAuth } from './AuthContext';

const BROWSER_PUSH_KEY = 'smartcare_browser_push_enabled';

interface NotificationContextValue {
  notifications: NotificationItem[];
  unreadCount: number;
  loading: boolean;
  realtimeConnected: boolean;
  browserSupported: boolean;
  browserPermission: NotificationPermission | 'unsupported';
  browserAlertsEnabled: boolean;
  refreshNotifications: () => Promise<void>;
  markRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
  requestBrowserPermission: () => Promise<boolean>;
  setBrowserAlertsEnabled: (enabled: boolean) => void;
  sendTestBrowserAlert: () => boolean;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    isBrowserNotificationSupported() ? window.Notification.permission : 'unsupported'
  );
  const [browserAlertsEnabled, setBrowserAlertsState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const saved = window.localStorage.getItem(BROWSER_PUSH_KEY);
      if (saved !== null) return saved === 'true';
    } catch {
      // Ignore storage error
    }
    return isBrowserNotificationSupported() && window.Notification.permission === 'granted';
  });

  const knownIdsRef = useRef<Set<number>>(new Set());
  const hydratedRef = useRef(false);

  const triggerDesktopAlert = useCallback((title: string, body: string, tag: string) => {
    if (!isBrowserNotificationSupported() || window.Notification.permission !== 'granted') return false;
    try {
      new window.Notification(title, {
        body,
        tag,
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!token || !user) {
      setNotifications([]);
      setUnreadCount(0);
      knownIdsRef.current.clear();
      hydratedRef.current = false;
      return;
    }
    setLoading(true);
    try {
      const feed = await smartcareApi.listNotifications(token);
      const items = Array.isArray(feed?.items) ? feed.items : [];
      const count = typeof feed?.unreadCount === 'number' ? feed.unreadCount : items.filter((i) => !i.isRead).length;
      setNotifications(items);
      setUnreadCount(count);

      if (hydratedRef.current && browserAlertsEnabled && isBrowserNotificationSupported() && window.Notification.permission === 'granted') {
        const fresh = items.filter((item) => !item.isRead && !knownIdsRef.current.has(item.id));
        fresh.slice(0, 2).forEach((item) => {
          triggerDesktopAlert(`SmartCare: ${item.title}`, item.message, `sc-notif-${item.id}`);
        });
      }

      knownIdsRef.current = new Set(items.map((i) => i.id));
      hydratedRef.current = true;
    } catch {
      // Non-fatal background sync error
    } finally {
      setLoading(false);
    }
  }, [browserAlertsEnabled, token, triggerDesktopAlert, user]);

  useEffect(() => {
    knownIdsRef.current.clear();
    hydratedRef.current = false;
    refreshNotifications();
  }, [user?.email, token, refreshNotifications]);

  useEffect(() => {
    const isTestMode = typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test';
    if (!token || !user || isTestMode) {
      setRealtimeConnected(false);
      return;
    }

    let cancelled = false;
    let activeController: AbortController | null = null;
    let reconnectTimer: number | null = null;
    let backoffMs = 2_000;

    const handleSseBlock = (rawBlock: string) => {
      let eventName = 'message';
      const dataLines: string[] = [];
      for (const line of rawBlock.split(/\r?\n/)) {
        if (!line || line.startsWith(':')) continue;
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }
      if (dataLines.length === 0) return;
      try {
        const parsed = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
        if (eventName === 'notification' && typeof parsed.id === 'number') {
          const item = parsed as unknown as NotificationItem;
          setNotifications((prev) => {
            if (prev.some((n) => n.id === item.id)) return prev;
            return [item, ...prev].slice(0, 40);
          });
          if (!item.isRead && !knownIdsRef.current.has(item.id)) {
            setUnreadCount((c) => c + 1);
            if (
              browserAlertsEnabled &&
              isBrowserNotificationSupported() &&
              window.Notification.permission === 'granted'
            ) {
              triggerDesktopAlert(`SmartCare: ${item.title}`, item.message, `sc-notif-${item.id}`);
            }
          }
          knownIdsRef.current.add(item.id);
        }
        window.dispatchEvent(new CustomEvent('smartcare:realtime', { detail: { type: eventName, payload: parsed } }));
      } catch {
        // Ignore malformed SSE JSON payload
      }
    };

    const connectStream = async () => {
      if (cancelled) return;
      activeController = new AbortController();
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
      try {
        const res = await fetch(`${apiBase}/api/v1/ai/portal/stream`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'text/event-stream',
          },
          signal: activeController.signal,
        });
        if (!res.ok || !res.body) {
          throw new Error(`Stream HTTP ${res.status}`);
        }
        if (cancelled) return;
        setRealtimeConnected(true);
        backoffMs = 2_000;

        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let sepIdx: number;
          while ((sepIdx = buffer.search(/\r?\n\r?\n/)) !== -1) {
            const block = buffer.slice(0, sepIdx);
            const sepLen = buffer.slice(sepIdx).startsWith('\r\n\r\n') ? 4 : 2;
            buffer = buffer.slice(sepIdx + sepLen);
            if (block.trim()) {
              handleSseBlock(block);
            }
          }
        }
      } catch {
        // Stream disconnected or aborted; reconnect cleanly below
      } finally {
        if (!cancelled) {
          setRealtimeConnected(false);
          const delay = backoffMs;
          backoffMs = Math.min(20_000, Math.round(backoffMs * 1.5));
          reconnectTimer = window.setTimeout(connectStream, delay);
        }
      }
    };

    void connectStream();
    return () => {
      cancelled = true;
      setRealtimeConnected(false);
      activeController?.abort();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    };
  }, [browserAlertsEnabled, token, triggerDesktopAlert, user]);

  useEffect(() => {
    const isTestMode = typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test';
    if (!token || !user || isTestMode) return;
    const timer = window.setInterval(() => {
      if (!realtimeConnected) {
        refreshNotifications();
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [realtimeConnected, token, user, refreshNotifications]);

  const markRead = useCallback(
    async (id: number) => {
      if (!token) return;
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      try {
        await smartcareApi.markNotificationRead(id, token);
      } catch {
        refreshNotifications();
      }
    },
    [refreshNotifications, token]
  );

  const markAllRead = useCallback(async () => {
    if (!token) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await smartcareApi.markAllNotificationsRead(token);
    } catch {
      refreshNotifications();
    }
  }, [refreshNotifications, token]);

  const setBrowserAlertsEnabled = useCallback((enabled: boolean) => {
    setBrowserAlertsState(enabled);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(BROWSER_PUSH_KEY, enabled ? 'true' : 'false');
      } catch {
        // Ignore storage error
      }
    }
  }, []);

  const requestBrowserPermission = useCallback(async () => {
    if (!isBrowserNotificationSupported()) {
      setBrowserPermission('unsupported');
      return false;
    }
    try {
      const perm = await window.Notification.requestPermission();
      setBrowserPermission(perm);
      const granted = perm === 'granted';
      setBrowserAlertsEnabled(granted);
      if (granted) {
        triggerDesktopAlert(
          'SmartCare Alerts Enabled',
          'You will now receive real-time alerts for consultations, caretaker invitations, and SOS updates.',
          'sc-notif-enabled'
        );
      }
      return granted;
    } catch {
      return false;
    }
  }, [setBrowserAlertsEnabled, triggerDesktopAlert]);

  const sendTestBrowserAlert = useCallback(() => {
    return triggerDesktopAlert(
      'SmartCare Alert Verification',
      'Real-time desktop notifications are active on this browser.',
      'sc-notif-test'
    );
  }, [triggerDesktopAlert]);

  const value = useMemo<NotificationContextValue>(
    () => ({
      notifications,
      unreadCount,
      loading,
      realtimeConnected,
      browserSupported: isBrowserNotificationSupported(),
      browserPermission,
      browserAlertsEnabled,
      refreshNotifications,
      markRead,
      markAllRead,
      requestBrowserPermission,
      setBrowserAlertsEnabled,
      sendTestBrowserAlert,
    }),
    [
      notifications,
      unreadCount,
      loading,
      realtimeConnected,
      browserPermission,
      browserAlertsEnabled,
      refreshNotifications,
      markRead,
      markAllRead,
      requestBrowserPermission,
      setBrowserAlertsEnabled,
      sendTestBrowserAlert,
    ]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationProvider');
  }
  return ctx;
}
