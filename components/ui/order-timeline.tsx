'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { getOrderTimelineStep } from '@/lib/design-system';

const TIMELINE_STEPS = ['Ordered', 'Escrow', 'Shipped', 'Delivered', 'Completed'] as const;

interface OrderTimelineProps {
  status?: string | null;
  className?: string;
  compact?: boolean;
}

/**
 * Reusable 5-step order timeline progress bar.
 * Uses the shared getOrderTimelineStep helper from the design system.
 */
export function OrderTimeline({ status, className, compact = false }: OrderTimelineProps) {
  const step = getOrderTimelineStep(status);
  if (step < 0) return null; // Disputed / cancelled — no timeline

  return (
    <div className={cn('w-full', className)}>
      <div className="grid grid-cols-5 gap-1">
        {TIMELINE_STEPS.map((label, idx) => {
          const reached = idx <= step;
          const isActive = idx === step;
          const isCompleted = idx < step;

          return (
            <div key={label} className="flex flex-col items-stretch gap-1.5">
              {/* Track bar */}
              <div
                className={cn(
                  'h-1 rounded-full transition-all duration-300',
                  reached
                    ? idx === 4
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : isActive
                      ? 'bg-[#1E3A8A] dark:bg-[#C9A227]'
                      : 'bg-[#1E3A8A] dark:bg-[#C9A227]'
                    : 'bg-slate-200 dark:bg-zinc-800'
                )}
              />

              {/* Step label */}
              {!compact && (
                <p
                  className={cn(
                    'text-[10px] truncate transition-colors',
                    reached
                      ? isCompleted
                        ? 'font-medium text-slate-600 dark:text-zinc-400'
                        : 'font-semibold text-slate-900 dark:text-white'
                      : 'text-slate-400 dark:text-zinc-600'
                  )}
                >
                  {label}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {!compact && (
        <p className="text-xs font-medium text-slate-600 dark:text-zinc-400 mt-1">
          {TIMELINE_STEPS[Math.max(0, step)]}
        </p>
      )}
    </div>
  );
}
