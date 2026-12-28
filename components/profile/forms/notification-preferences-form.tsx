'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { authFetch } from '@/lib/auth-fetch';
import { Bell, Loader2, ShieldAlert, Truck, Package, CheckCircle2, Smartphone } from 'lucide-react';
import { toast } from 'sonner';

interface Prefs {
  order_updates: boolean;
  dispatch_alerts: boolean;
  quality_and_escrow: boolean;
  disputes: boolean;
  inventory_alerts: boolean;
  push_enabled: boolean;
}

const DEFAULT_PREFS: Prefs = {
  order_updates: true,
  dispatch_alerts: true,
  quality_and_escrow: true,
  disputes: true,
  inventory_alerts: true,
  push_enabled: true,
};

interface PreferenceRow {
  key: keyof Prefs;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  wholesalerOnly?: boolean;
}

const ROWS: PreferenceRow[] = [
  {
    key: 'order_updates',
    title: 'Order Placed & Cancellations',
    description: 'Alerts when a new wholesale order is confirmed or cancelled.',
    icon: Package,
  },
  {
    key: 'dispatch_alerts',
    title: 'Dispatch, Delivery & OTP',
    description: 'Shipment handovers, arrival alerts, and delivery OTP verifications.',
    icon: Truck,
  },
  {
    key: 'quality_and_escrow',
    title: 'Quality Confirmation & Rewards',
    description: 'Escrow settlement updates and +50 pt completed order credibility rewards.',
    icon: CheckCircle2,
  },
  {
    key: 'disputes',
    title: 'Dispute & Issue Alerts',
    description: 'Immediate alerts whenever a quality issue or dispute is opened.',
    icon: ShieldAlert,
  },
  {
    key: 'inventory_alerts',
    title: 'Low-Stock Inventory Warnings',
    description: 'Receive warnings when your active SKU stock drops below threshold.',
    icon: Bell,
    wholesalerOnly: true,
  },
  {
    key: 'push_enabled',
    title: 'Mobile Push Notifications',
    description: 'Deliver enabled alerts to your registered Android device via FCM.',
    icon: Smartphone,
  },
];

interface NotificationPreferencesFormProps {
  role?: string;
}

export function NotificationPreferencesForm({ role }: NotificationPreferencesFormProps) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [migrationPending, setMigrationPending] = useState(false);

  const isWholesaler = role === 'wholesaler' || role === 'founder' || role === 'employee';

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await authFetch('/api/notifications/preferences', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (active && data?.preferences) {
            setPrefs({ ...DEFAULT_PREFS, ...data.preferences });
            setMigrationPending(Boolean(data.migrationPending));
          }
        }
      } catch {
        // Keep defaults gracefully
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const toggle = (key: keyof Prefs) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await authFetch('/api/notifications/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences: prefs }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error || 'Could not save notification preferences');
      }
      if (payload?.preferences) {
        setPrefs({ ...DEFAULT_PREFS, ...payload.preferences });
      }
      toast.success('Notification preferences saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save notification preferences');
    } finally {
      setSaving(false);
    }
  };

  const visibleRows = ROWS.filter((row) => !row.wholesalerOnly || isWholesaler);

  return (
    <Card className="p-5 sm:p-6 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 shadow-2xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#0F172A] dark:bg-blue-900/40 text-amber-400 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Notification Preferences
            </h4>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Choose which trade, dispatch, and alert notifications you receive
            </p>
          </div>
        </div>
      </div>

      {migrationPending && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          Database migration pending: apply the latest Supabase SQL migration to persist custom notification preferences across devices.
        </div>
      )}

      {loading ? (
        <div className="space-y-3 py-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-slate-100 dark:bg-zinc-800/60 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-zinc-800">
          {visibleRows.map((row) => {
            const Icon = row.icon;
            const enabled = prefs[row.key];
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="p-2 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {row.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                      {row.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={row.title}
                  onClick={() => toggle(row.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/40 ${
                    enabled ? 'bg-[#1E3A8A]' : 'bg-slate-300 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-zinc-800">
        <Button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="h-10 px-6 bg-[#0F172A] hover:bg-[#1E3A8A] text-white font-semibold rounded-xl"
        >
          {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {saving ? 'Saving...' : 'Save Preferences'}
        </Button>
      </div>
    </Card>
  );
}
