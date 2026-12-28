'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '@/components/auth/auth-guard';
import { authFetch } from '@/lib/auth-fetch';
import { Button } from '@/components/ui/button';
import {
  Bell,
  CheckCheck,
  Package,
  Truck,
  ShieldAlert,
  Award,
  AlertTriangle,
  RefreshCw,
  Settings,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  entity_type?: string | null;
  entity_id?: string | null;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

function formatRelativeTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function getNotificationIcon(type: string) {
  switch (type) {
    case 'order_shipped':
    case 'order_delivered':
    case 'otp_verified':
      return {
        icon: Truck,
        className: 'bg-blue-50 dark:bg-blue-500/10 text-[#1E3A8A] dark:text-blue-400',
      };
    case 'reward_awarded':
    case 'order_completed':
    case 'quality_confirmed':
      return {
        icon: Award,
        className: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400',
      };
    case 'dispute_raised':
      return {
        icon: ShieldAlert,
        className: 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400',
      };
    case 'low_stock':
      return {
        icon: AlertTriangle,
        className: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400',
      };
    default:
      return {
        icon: Package,
        className: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
      };
  }
}

function NotificationsContent() {
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationPending, setMigrationPending] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = filter === 'unread' ? '?limit=50&unreadOnly=true' : '?limit=50';
      const res = await authFetch(`/api/notifications${qs}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load notifications');
      }
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : 0);
      setMigrationPending(Boolean(data.migrationPending));
    } catch (err: any) {
      setError(err?.message || 'Unable to reach notification service.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (item: NotificationItem, navigateAfter = false) => {
    if (!item.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      authFetch(`/api/notifications/${encodeURIComponent(item.id)}/read`, {
        method: 'PATCH',
      }).catch(() => {});
      window.dispatchEvent(new CustomEvent('tradigoo:notifications-updated'));
    }

    if (navigateAfter && item.entity_id) {
      if (item.entity_type === 'order' || item.entity_type === 'dispute') {
        router.push(`/order/${item.entity_id}`);
      } else if (item.entity_type === 'product') {
        router.push(`/product/${item.entity_id}`);
      }
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const res = await authFetch('/api/notifications/mark-all-read', {
        method: 'POST',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || 'Could not mark notifications as read');
      }
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      if (filter === 'unread') {
        setNotifications([]);
      }
      window.dispatchEvent(new CustomEvent('tradigoo:notifications-updated'));
      toast.success('All notifications marked as read.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update notifications');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 pb-24 md:pb-12 page-enter">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <div className="rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0F172A] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Notifications</h1>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-[#C9A227] text-slate-950 text-xs font-bold tabular-nums">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-blue-100/85">
                Real-time order updates, dispatch alerts, quality confirmations, and stock notices
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => router.push('/profile?tab=notifications')}
              className="bg-white/10 border-white/20 text-white hover:bg-white/20 text-xs h-9"
            >
              <Settings className="w-3.5 h-3.5 mr-1.5" /> Preferences
            </Button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === 'all'
                  ? 'bg-[#0F172A] text-white dark:bg-[#1E3A8A]'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === 'unread'
                  ? 'bg-[#0F172A] text-white dark:bg-[#1E3A8A]'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              Unread {unreadCount > 0 ? `(${unreadCount})` : ''}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={loadNotifications}
              disabled={loading}
              className="text-xs h-8 text-slate-600 dark:text-zinc-300"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            {unreadCount > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={markingAll}
                onClick={handleMarkAllRead}
                className="text-xs h-8 border-slate-200 dark:border-zinc-800"
              >
                <CheckCheck className="w-3.5 h-3.5 mr-1.5" />
                {markingAll ? 'Updating...' : 'Mark all read'}
              </Button>
            )}
          </div>
        </div>

        {migrationPending && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
            Notifications storage is not yet initialized in Supabase. Run the SQL migration file to start receiving persistent notifications.
          </div>
        )}

        {/* List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 rounded-2xl skeleton-shimmer" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-rose-200 dark:border-rose-500/20 p-8 text-center space-y-3">
            <AlertTriangle className="w-7 h-7 text-rose-500 mx-auto" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{error}</p>
            <Button size="sm" variant="outline" onClick={loadNotifications}>
              Retry
            </Button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-10 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-2">
              <Bell className="w-5 h-5 text-slate-400" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {filter === 'unread' ? 'All caught up' : 'No notifications yet'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto">
              {filter === 'unread'
                ? 'You have no unread alerts right now.'
                : 'Order confirmations, dispatch updates, quality reminders, and stock notices will appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((item) => {
              const visual = getNotificationIcon(item.type);
              const Icon = visual.icon;
              const clickable = Boolean(
                item.entity_id &&
                  (item.entity_type === 'order' ||
                    item.entity_type === 'dispute' ||
                    item.entity_type === 'product')
              );

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMarkRead(item, clickable)}
                  className={`w-full text-left rounded-2xl border p-4 transition-all flex items-start gap-3.5 group ${
                    item.is_read
                      ? 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                      : 'bg-[#1E3A8A]/[0.03] dark:bg-blue-950/20 border-[#1E3A8A]/25 dark:border-blue-800/50 hover:border-[#1E3A8A]/40'
                  }`}
                >
                  <div className="relative shrink-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${visual.className}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    {!item.is_read && (
                      <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#C9A227] border-2 border-white dark:border-zinc-900" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-sm leading-snug flex items-center gap-2 min-w-0 ${!item.is_read ? 'font-bold text-slate-900 dark:text-white' : 'font-semibold text-slate-800 dark:text-zinc-100'}`}>
                        <span className="truncate">{item.title}</span>
                      </p>
                      <span className="text-[11px] text-slate-400 dark:text-zinc-500 whitespace-nowrap shrink-0 tabular-nums">
                        {formatRelativeTime(item.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed">
                      {item.message}
                    </p>
                  </div>

                  {clickable && (
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500 group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] shrink-0 mt-3 transition-colors" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <AuthGuard>
      <NotificationsContent />
    </AuthGuard>
  );
}
