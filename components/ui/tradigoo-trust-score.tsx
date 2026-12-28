'use client';

import React, { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileCheck2,
  Package,
  ArrowRight,
  Award,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { AnimatedNumber, TRADIGOO_EASE } from '@/components/ui/motion-primitives';

export interface TrustScoreApiPayload {
  userId: string;
  hasEnoughData: boolean;
  score: number;
  totalOrders: number;
  completedOrders: number;
  disputedOrders: number;
  cancelledOrders?: number;
  gstVerified: boolean;
  pointsPerCompletedOrder?: number;
  source?: 'ledger' | 'orders_fallback';
  label?: string;
  methodology?: string;
}

export interface TradigooTrustScoreProps {
  /** Wholesaler user ID to fetch the authoritative backend Trust Score from /api/trust-score/[userId]. */
  userId?: string | null;
  /** Optional pre-fetched backend payload (avoids extra request when parent already fetched it). */
  data?: TrustScoreApiPayload | null;
  /** Optional real active listings count (informational only; does NOT affect score). */
  activeListings?: number | null;
  /** Optional compact layout for sidebar cards on the Wholesaler dashboard. */
  variant?: 'default' | 'compact';
  /** Optional link to the full Compliance & GST view. */
  detailsHref?: string;
  className?: string;
}

/**
 * Dedicated Wholesaler-ONLY Tradigoo Trust Score component.
 *
 * Strict source-of-truth contract:
 * - Reads directly from GET /api/trust-score/[userId] (or pre-fetched backend payload).
 * - Never computes arbitrary bonus points, fake verification points, or a fake max score (no /1000).
 * - Shows a circular fulfillment progress ring based purely on real completedOrders / totalOrders.
 * - Preserves the exact backend rule: +50 points per successfully completed eligible order.
 */
export function TradigooTrustScore({
  userId,
  data: initialData = null,
  activeListings,
  variant = 'default',
  detailsHref,
  className,
}: TradigooTrustScoreProps) {
  const gradientId = useId().replace(/:/g, '');
  const [payload, setPayload] = useState<TrustScoreApiPayload | null>(initialData);
  const [loading, setLoading] = useState<boolean>(!initialData && Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setPayload(initialData);
      setLoading(false);
      setError(null);
      return;
    }
    if (!userId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/trust-score/${encodeURIComponent(userId)}`, { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json?.error || 'Could not load Trust Score');
        }
        return json as TrustScoreApiPayload;
      })
      .then((json) => {
        if (!cancelled) {
          setPayload(json);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err?.message || 'Unable to load Trust Score right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, initialData]);

  const isCompact = variant === 'compact';

  if (loading && !payload) {
    return (
      <div
        className={cn(
          'rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex items-center justify-center gap-2.5 text-sm text-slate-500 dark:text-zinc-400',
          isCompact ? 'min-h-[210px]' : 'min-h-[240px]',
          className
        )}
      >
        <Loader2 className="w-4 h-4 animate-spin text-[#C9A227]" />
        <span>Loading Tradigoo Trust Score...</span>
      </div>
    );
  }

  if (error && !payload) {
    return (
      <div
        className={cn(
          'rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-2',
          className
        )}
      >
        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
          <Award className="w-4 h-4 text-[#C9A227]" />
          <span>Tradigoo Trust Score</span>
        </div>
        <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      </div>
    );
  }

  if (!payload) {
    return (
      <div
        className={cn(
          'rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-1.5',
          className
        )}
      >
        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
          <Award className="w-4 h-4 text-[#C9A227]" />
          <span>Tradigoo Trust Score</span>
        </div>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Trust Score data will appear once your supplier profile is synced.
        </p>
      </div>
    );
  }

  const score = Math.max(0, Math.floor(Number(payload.score ?? 0)));
  const completedOrders = Math.max(0, Math.floor(Number(payload.completedOrders ?? 0)));
  const totalOrders = Math.max(0, Math.floor(Number(payload.totalOrders ?? 0)));
  const disputedOrders = Math.max(0, Math.floor(Number(payload.disputedOrders ?? 0)));
  const cancelledOrders = Math.max(0, Math.floor(Number(payload.cancelledOrders ?? 0)));
  const gstVerified = Boolean(payload.gstVerified);
  const pointsPerOrder = payload.pointsPerCompletedOrder ?? 50;
  const backendLabel = payload.label?.trim() || null;

  // Fulfillment rate ring strictly uses real database counts (completed / total).
  // No invented maximum score denominator.
  const fulfillmentRate =
    totalOrders > 0 ? Math.min(100, Math.round((completedOrders / totalOrders) * 100)) : 0;

  const ringSize = isCompact ? 104 : 124;
  const strokeWidth = isCompact ? 8 : 9;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ringOffset =
    totalOrders > 0 ? circumference * (1 - fulfillmentRate / 100) : circumference;

  const factors: Array<{
    key: string;
    label: string;
    value: string;
    note: string;
    icon: React.ReactNode;
    accent?: 'emerald' | 'amber' | 'rose' | 'neutral';
  }> = [
    {
      key: 'completed',
      label: 'Completed orders',
      value: completedOrders.toLocaleString('en-IN'),
      note: `+${pointsPerOrder} pts per completed order`,
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
      accent: completedOrders > 0 ? 'emerald' : 'neutral',
    },
    {
      key: 'gst',
      label: 'GST verification',
      value: gstVerified ? 'Verified' : 'Pending',
      note: 'Verification status · 0 bonus pts',
      icon: gstVerified ? (
        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
      ) : (
        <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
      ),
      accent: gstVerified ? 'emerald' : 'amber',
    },
    {
      key: 'disputes',
      label: 'Disputed orders',
      value: disputedOrders.toLocaleString('en-IN'),
      note: 'Disputed orders earn 0 pts',
      icon: (
        <AlertTriangle
          className={cn(
            'w-4 h-4 shrink-0',
            disputedOrders > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400 dark:text-zinc-500'
          )}
        />
      ),
      accent: disputedOrders > 0 ? 'rose' : 'neutral',
    },
  ];

  if (typeof activeListings === 'number' && Number.isFinite(activeListings)) {
    factors.push({
      key: 'listings',
      label: 'Active listings',
      value: Math.max(0, Math.floor(activeListings)).toLocaleString('en-IN'),
      note: 'Live catalog · 0 bonus pts',
      icon: <Package className="w-4 h-4 text-[#1E3A8A] dark:text-blue-400 shrink-0" />,
      accent: 'neutral',
    });
  } else if (cancelledOrders > 0) {
    factors.push({
      key: 'cancelled',
      label: 'Cancelled orders',
      value: cancelledOrders.toLocaleString('en-IN'),
      note: 'Cancelled orders earn 0 pts',
      icon: <FileCheck2 className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" />,
      accent: 'neutral',
    });
  }

  return (
    <section
      aria-label="Tradigoo Trust Score"
      className={cn(
        'rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden',
        className
      )}
    >
      {/* Top Navy & Gold Header Band */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#132245] to-[#1E3A8A] px-5 py-4 text-white border-b-2 border-[#C9A227]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Award className="w-5 h-5 text-[#E5C158] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-display text-sm sm:text-base font-bold tracking-tight truncate">
                Tradigoo Trust Score
              </h3>
              {backendLabel && (
                <p className="text-[11px] text-[#E5C158]/90 font-medium truncate">
                  {backendLabel}
                </p>
              )}
            </div>
          </div>

          {detailsHref && (
            <Link
              href={detailsHref}
              className="text-xs font-semibold text-[#E5C158] hover:text-amber-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Body: Circular Ring + Exact Score + Methodology */}
      <div className={cn('p-5 space-y-5', isCompact && 'p-4 space-y-4')}>
        <div
          className={cn(
            'flex items-center gap-5',
            isCompact ? 'flex-col text-center sm:flex-row sm:text-left' : 'flex-col sm:flex-row sm:items-center'
          )}
        >
          {/* Circular Fulfillment Indicator (anchored strictly to real completed/total orders) */}
          <div
            className="relative shrink-0 flex items-center justify-center"
            style={{ width: ringSize, height: ringSize }}
          >
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth={strokeWidth}
                className="text-slate-100 dark:text-zinc-800"
              />
              <motion.circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke={`url(#tradigooGoldGrad-${gradientId})`}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                whileInView={{ strokeDashoffset: ringOffset }}
                viewport={{ once: true, amount: 'some' }}
                transition={{ duration: 0.75, ease: TRADIGOO_EASE }}
              />
              <defs>
                <linearGradient id={`tradigooGoldGrad-${gradientId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#A68214" />
                  <stop offset="55%" stopColor="#C9A227" />
                  <stop offset="100%" stopColor="#E5C158" />
                </linearGradient>
              </defs>
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
              <AnimatedNumber
                value={score}
                className={cn(
                  'font-display font-bold text-slate-900 dark:text-white tabular-nums leading-none',
                  isCompact ? 'text-2xl' : 'text-3xl'
                )}
              />
              <span className="text-[11px] font-semibold text-[#A68214] dark:text-[#E5C158] mt-1">
                points
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Verified reliability record
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {totalOrders > 0
                  ? `${fulfillmentRate}% fulfillment rate (${completedOrders} of ${totalOrders} orders)`
                  : 'No completed orders recorded yet'}
              </p>
            </div>

            {totalOrders > 0 && (
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: fulfillmentRate / 100 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={{ duration: 0.65, ease: TRADIGOO_EASE }}
                  style={{ transformOrigin: '0% 50%' }}
                  className="h-full w-full rounded-full bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#C9A227]"
                />
              </div>
            )}

            <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
              {payload.methodology ||
                `Exactly +${pointsPerOrder} points are awarded for each successfully completed eligible order. Pending, cancelled, rejected, and disputed orders award 0 points.`}
            </p>
          </div>
        </div>

        {/* Hairline-Divided Verified Contributing Factors */}
        <div className="border-t border-slate-100 dark:border-zinc-800 pt-3">
          <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-2">
            Verified account record
          </p>
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {factors.map((factor, index) => (
              <motion.div
                key={factor.key}
                initial={{ opacity: 0, y: 6 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 'some' }}
                transition={{ duration: 0.24, delay: index * 0.05, ease: TRADIGOO_EASE }}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5">{factor.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-zinc-200 truncate">
                      {factor.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                      {factor.note}
                    </p>
                  </div>
                </div>

                <span
                  className={cn(
                    'text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap shrink-0',
                    factor.accent === 'emerald'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : factor.accent === 'amber'
                      ? 'text-amber-700 dark:text-amber-400'
                      : factor.accent === 'rose'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-900 dark:text-white'
                  )}
                >
                  {factor.value}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
