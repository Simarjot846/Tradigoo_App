'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface ProductSkeletonProps {
  count?: number;
  layout?: 'grid' | 'list';
  className?: string;
}

function GridSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
      <div className="aspect-[4/3] skeleton-shimmer" />
      <div className="p-3 sm:p-4 space-y-2.5">
        <div className="skeleton-shimmer h-2.5 w-16 rounded" />
        <div className="skeleton-shimmer h-4 w-5/6 rounded" />
        <div className="skeleton-shimmer h-3.5 w-4/6 rounded" />
        <div className="skeleton-shimmer h-3 w-3/6 rounded" />
        <div className="pt-2 space-y-2">
          <div className="skeleton-shimmer h-5 w-24 rounded" />
          <div className="grid grid-cols-2 gap-1.5">
            <div className="skeleton-shimmer h-8 rounded-lg" />
            <div className="skeleton-shimmer h-8 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex h-36">
      <div className="w-48 shrink-0 skeleton-shimmer" />
      <div className="flex-1 p-4 space-y-2.5">
        <div className="skeleton-shimmer h-2.5 w-16 rounded" />
        <div className="skeleton-shimmer h-5 w-2/3 rounded" />
        <div className="skeleton-shimmer h-3.5 w-5/6 rounded" />
        <div className="skeleton-shimmer h-3.5 w-1/2 rounded" />
      </div>
    </div>
  );
}

export function ProductSkeleton({ count = 8, layout = 'grid', className }: ProductSkeletonProps) {
  if (layout === 'list') {
    return (
      <div className={cn('space-y-3', className)}>
        {Array.from({ length: Math.min(count, 6) }).map((_, i) => (
          <ListSkeleton key={i} />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5',
        className
      )}
    >
      {Array.from({ length: count }).map((_, i) => (
        <GridSkeleton key={i} />
      ))}
    </div>
  );
}
