import { useRef } from 'react';
import { Bell, BellRing, CheckCheck, ShieldAlert, Stethoscope, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { NotificationItem } from '../../lib/api';

function categoryIcon(category: string) {
  switch (category.toUpperCase()) {
    case 'SOS_ALERT':
      return <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />;
    case 'CONSULTATION':
      return <Stethoscope className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />;
    case 'CARETAKER_INVITE':
      return <Users className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />;
    default:
      return <BellRing className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />;
  }
}

function formatWhen(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function NotificationBell() {
  const {
    notifications,
    unreadCount,
    realtimeConnected,
    browserSupported,
    browserPermission,
    markRead,
    markAllRead,
    requestBrowserPermission,
    refreshNotifications,
  } = useNotifications();
  const navigate = useNavigate();
  const panelRef = useRef<HTMLDivElement | null>(null);

  function closePopover() {
    const el = panelRef.current as (HTMLDivElement & { hidePopover?: () => void }) | null;
    if (el && typeof el.hidePopover === 'function') {
      try {
        el.hidePopover();
      } catch {
        // Ignore if not open
      }
    }
  }

  async function handleSelect(item: NotificationItem) {
    if (!item.isRead) {
      await markRead(item.id);
    }
    closePopover();
    if (item.linkTo) {
      navigate(item.linkTo);
    }
  }

  const popoverProps: Record<string, unknown> = { popover: 'auto' };

  return (
    <div className="relative">
      <button
        id="notifications-trigger"
        type="button"
        popoverTarget="notifications-panel"
        onClick={() => {
          refreshNotifications();
        }}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--color-border)] bg-white px-2.5 text-[var(--color-navy)] hover:bg-[var(--color-primary-soft)]"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <div
        id="notifications-panel"
        ref={panelRef}
        {...popoverProps}
        aria-labelledby="notifications-heading"
        className="sc-popover-panel p-0"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[var(--color-border)] bg-white px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 id="notifications-heading" className="text-sm font-semibold text-[var(--color-navy)]">
                Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
              </h2>
              {realtimeConnected && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  Live
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--color-ink-muted)]">Real-time consultations, invites, and safety alerts</p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> Mark all read
            </button>
          )}
        </div>

        {browserSupported && browserPermission !== 'granted' && browserPermission !== 'denied' && (
          <div className="border-b border-blue-100 bg-[var(--color-primary-soft)] px-4 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--color-navy)]">Enable real-time desktop browser notifications?</p>
              <button
                type="button"
                onClick={() => requestBrowserPermission()}
                className="sc-btn-primary !min-h-[32px] !px-2.5 !py-1 text-xs"
              >
                Enable Alerts
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-[var(--color-border)]">
          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[var(--color-ink-muted)]">
              No notifications yet. Activity from assessments, doctors, and caretakers appears here.
            </div>
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item)}
                className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                  !item.isRead ? 'bg-blue-50/50' : 'bg-white'
                }`}
              >
                <div className="mt-0.5">{categoryIcon(item.category)}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[var(--color-navy)]">{item.title}</span>
                    {!item.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-primary)]" aria-label="Unread" />}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">{item.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{formatWhen(item.createdAt)}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
