'use client';

import {
  CheckCircle2,
  Clock,
  Truck,
  ShieldCheck,
  AlertTriangle,
  Package,
  XCircle,
  PauseCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type StatusTone = 'navy' | 'gold' | 'emerald' | 'amber' | 'rose' | 'neutral';

const TONE_CLASSES: Record<StatusTone, string> = {
  navy: 'bg-[#1E3A8A]/8 text-[#1E3A8A] border-[#1E3A8A]/20 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/25',
  gold: 'bg-[#C9A227]/12 text-[#8C6D0D] border-[#C9A227]/30 dark:bg-[#C9A227]/15 dark:text-[#E5C158] dark:border-[#C9A227]/30',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/25',
  amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25',
  rose: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/25',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
};

export function getOrderStatusMeta(rawStatus?: string): {
  label: string;
  tone: StatusTone;
  Icon: typeof Clock;
  step: number;
} {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (s === 'completed' || s === 'payment_released') {
    return { label: 'Completed', tone: 'emerald', Icon: CheckCircle2, step: 4 };
  }
  if (s === 'delivered' || s === 'inspection' || s === 'inspection_pending' || s === 'otp_confirmed') {
    return { label: s === 'delivered' ? 'Delivered' : 'Inspection', tone: 'gold', Icon: Clock, step: 3 };
  }
  if (s === 'shipped' || s === 'courier_verified') {
    return { label: s === 'courier_verified' ? 'In Transit' : 'Shipped', tone: 'navy', Icon: Truck, step: 2 };
  }
  if (s === 'payment_in_escrow' || s === 'payment_held') {
    return { label: 'In Escrow', tone: 'navy', Icon: ShieldCheck, step: 1 };
  }
  if (s === 'order_created' || s === 'payment_pending') {
    return { label: 'Order Placed', tone: 'neutral', Icon: Package, step: 0 };
  }
  if (s === 'disputed') {
    return { label: 'Disputed', tone: 'rose', Icon: AlertTriangle, step: -1 };
  }
  if (s === 'cancelled' || s === 'refunded') {
    return { label: s === 'refunded' ? 'Refunded' : 'Cancelled', tone: 'neutral', Icon: XCircle, step: -1 };
  }
  return {
    label: s ? s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Pending',
    tone: 'neutral',
    Icon: Clock,
    step: 0,
  };
}

export function StatusBadge({
  status,
  label,
  tone,
  size = 'sm',
  className,
}: {
  status?: string;
  label?: string;
  tone?: StatusTone;
  size?: 'xs' | 'sm';
  className?: string;
}) {
  const meta = getOrderStatusMeta(status);
  const resolvedTone = tone ?? meta.tone;
  const resolvedLabel = label ?? meta.label;
  const Icon =
    resolvedLabel === 'Paused'
      ? PauseCircle
      : resolvedLabel === 'Active' || resolvedLabel === 'GST Verified'
      ? CheckCircle2
      : meta.Icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border font-semibold whitespace-nowrap shrink-0',
        size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]',
        TONE_CLASSES[resolvedTone],
        className
      )}
    >
      <Icon className={cn('shrink-0', size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5')} />
      <span>{resolvedLabel}</span>
    </span>
  );
}
