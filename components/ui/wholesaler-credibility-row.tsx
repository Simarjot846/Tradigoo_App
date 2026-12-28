'use client';

import React from 'react';
import { ShieldCheck, CheckCircle2, Package, Award } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface WholesalerCredibilityRowProps {
  completedOrders?: number | null;
  activeListings?: number | null;
  gstVerified?: boolean | null;
  credibilityPoints?: number | null;
  compact?: boolean;
  showExplanation?: boolean;
  className?: string;
}

/**
 * Instagram-inspired horizontal business credibility stats row for Wholesalers.
 * Displays ONLY real database metrics — no fabricated follower counts or large /1000 meters.
 */
export function WholesalerCredibilityRow({
  completedOrders = 0,
  activeListings,
  gstVerified = false,
  credibilityPoints,
  compact = false,
  showExplanation = true,
  className,
}: WholesalerCredibilityRowProps) {
  const safeCompleted = Math.max(0, Math.floor(Number(completedOrders || 0)));
  const computedPoints =
    typeof credibilityPoints === 'number' && Number.isFinite(credibilityPoints)
      ? Math.max(0, Math.floor(credibilityPoints))
      : safeCompleted * 50;

  const stats: Array<{ label: string; value: string; icon: React.ReactNode; highlight?: boolean }> = [
    {
      label: 'Completed',
      value: safeCompleted.toLocaleString('en-IN'),
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />,
    },
    ...(typeof activeListings === 'number'
      ? [
          {
            label: 'Listings',
            value: Math.max(0, Math.floor(activeListings)).toLocaleString('en-IN'),
            icon: <Package className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-blue-400" />,
          },
        ]
      : []),
    {
      label: 'Verification',
      value: gstVerified ? 'Verified' : 'Pending',
      icon: (
        <ShieldCheck
          className={cn(
            'w-3.5 h-3.5',
            gstVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
          )}
        />
      ),
      highlight: Boolean(gstVerified),
    },
    {
      label: 'Credibility',
      value: `${computedPoints.toLocaleString('en-IN')} pts`,
      icon: <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />,
    },
  ];

  return (
    <div className={cn('space-y-2', className)}>
      <div
        className={cn(
          'grid divide-x divide-slate-200 dark:divide-zinc-800 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60',
          stats.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
        )}
      >
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={cn(
              'flex flex-col items-center justify-center text-center',
              compact ? 'px-2 py-2.5' : 'px-3 py-3'
            )}
          >
            <div className="flex items-center gap-1 mb-0.5">
              {stat.icon}
              <span
                className={cn(
                  'font-bold tabular-nums tracking-tight',
                  compact ? 'text-sm' : 'text-base sm:text-lg',
                  stat.highlight
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-900 dark:text-white'
                )}
              >
                {stat.value}
              </span>
            </div>
            <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
              {stat.label}
            </span>
          </div>
        ))}
      </div>

      {showExplanation && (
        <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
          Credibility points are awarded strictly at <span className="font-semibold text-slate-700 dark:text-zinc-200">+50 pts per completed order</span>. Cancelled, pending, or disputed orders earn 0 points.
        </p>
      )}
    </div>
  );
}
