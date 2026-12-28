'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { getOrderStatusLabel, getOrderStatusBadgeClass } from '@/lib/design-system';

interface StatusBadgeProps {
  status?: string | null;
  className?: string;
  size?: 'xs' | 'sm' | 'md';
}

/**
 * Consistent order status badge across retailer and wholesaler order views.
 * Uses the Tradigoo CSS status-* utility classes defined in globals.css.
 */
export function StatusBadge({ status, className, size = 'sm' }: StatusBadgeProps) {
  const badgeClass = getOrderStatusBadgeClass(status);
  const label = getOrderStatusLabel(status);

  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px]'
      : size === 'md'
      ? 'px-3 py-1 text-xs'
      : 'px-2 py-0.5 text-[11px]';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border font-semibold uppercase tracking-wide whitespace-nowrap',
        sizeClass,
        badgeClass,
        className
      )}
    >
      {label}
    </span>
  );
}
