'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
  accentClass?: string;
  onClick?: () => void;
  className?: string;
  loading?: boolean;
}

/**
 * Reusable KPI stat card for dashboards.
 * Optionally clickable. Uses subtle entrance animation via .stagger parent.
 */
export function StatCard({
  label,
  value,
  sub,
  icon,
  accentClass,
  onClick,
  className,
  loading = false,
}: StatCardProps) {
  const Comp = onClick ? 'button' : 'div';

  if (loading) {
    return (
      <div
        className={cn(
          'rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-4 sm:p-5',
          className
        )}
      >
        <div className="skeleton-shimmer h-3 w-20 rounded mb-3" />
        <div className="skeleton-shimmer h-7 w-16 rounded mb-2" />
        <div className="skeleton-shimmer h-2.5 w-28 rounded" />
      </div>
    );
  }

  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'text-left rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-4 sm:p-5 transition-colors',
        onClick && 'hover:border-blue-400/50 dark:hover:border-blue-500/40 cursor-pointer',
        className
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 leading-tight">
          {label}
        </span>
        {icon && (
          <span className={cn('shrink-0', accentClass)}>{icon}</span>
        )}
      </div>
      <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
        {value}
      </p>
      {sub && (
        <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 tabular-nums leading-snug">
          {sub}
        </p>
      )}
    </Comp>
  );
}
