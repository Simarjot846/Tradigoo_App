'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
  compact?: boolean;
}

/**
 * Consistent page-level header used across retailer and wholesaler pages.
 * Provides title + optional subtitle on the left, action area on the right.
 */
export function PageHeader({
  title,
  subtitle,
  left,
  right,
  className,
  compact = false,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3',
        compact ? 'mb-4' : 'mb-6',
        className
      )}
    >
      <div className="space-y-0.5 min-w-0">
        {left && <div className="mb-1">{left}</div>}
        <h1
          className={cn(
            'font-display font-bold tracking-tight text-slate-900 dark:text-white',
            compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
          )}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-slate-500 dark:text-zinc-400 leading-snug">{subtitle}</p>
        )}
      </div>

      {right && (
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">{right}</div>
      )}
    </div>
  );
}
