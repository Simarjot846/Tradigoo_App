'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
    variant?: 'primary' | 'outline';
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  className?: string;
  compact?: boolean;
}

/**
 * Consistent empty state across the app.
 * Used for empty carts, no products, no orders, etc.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900',
        compact ? 'p-8 py-10' : 'p-10 py-16',
        className
      )}
    >
      {icon && (
        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-400 dark:text-zinc-500 mb-4">
          {icon}
        </div>
      )}
      <h3
        className={cn(
          'font-bold text-slate-900 dark:text-white',
          compact ? 'text-base' : 'text-xl'
        )}
      >
        {title}
      </h3>
      {description && (
        <p
          className={cn(
            'text-slate-500 dark:text-zinc-400 leading-relaxed max-w-sm mt-1.5',
            compact ? 'text-xs' : 'text-sm'
          )}
        >
          {description}
        </p>
      )}
      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
          {action && (
            action.href ? (
              <Button
                asChild
                className={
                  action.variant === 'outline'
                    ? ''
                    : 'bg-[#1E3A8A] hover:bg-[#132245] text-white'
                }
                variant={action.variant === 'outline' ? 'outline' : 'default'}
              >
                <Link href={action.href}>{action.label}</Link>
              </Button>
            ) : (
              <Button
                onClick={action.onClick}
                className={
                  action.variant === 'outline'
                    ? ''
                    : 'bg-[#1E3A8A] hover:bg-[#132245] text-white'
                }
                variant={action.variant === 'outline' ? 'outline' : 'default'}
              >
                {action.label}
              </Button>
            )
          )}
          {secondaryAction && (
            secondaryAction.href ? (
              <Button variant="ghost" asChild className="text-slate-500">
                <Link href={secondaryAction.href}>{secondaryAction.label}</Link>
              </Button>
            ) : (
              <Button variant="ghost" onClick={secondaryAction.onClick} className="text-slate-500">
                {secondaryAction.label}
              </Button>
            )
          )}
        </div>
      )}
    </div>
  );
}
