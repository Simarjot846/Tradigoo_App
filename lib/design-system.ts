/**
 * Tradigoo Design System — Shared tokens and helpers
 *
 * Single source of truth for brand colours, status badge classes,
 * and stock/order formatting utilities used across the UI.
 */

// ─── Brand Palette (matches globals.css tokens) ───────────────────────────────
export const BRAND = {
  navy:      '#0F172A',
  blue:      '#1E3A8A',
  gold:      '#C9A227',
  goldLight: '#E5C158',
  goldDark:  '#A68214',
} as const;

// ─── Order status display helpers ─────────────────────────────────────────────

export function getOrderStatusLabel(status?: string | null): string {
  const s = String(status || '').trim().toLowerCase();
  switch (s) {
    case 'order_created':
    case 'payment_pending':   return 'Pending Payment';
    case 'payment_in_escrow':
    case 'payment_held':      return 'In Escrow';
    case 'shipped':           return 'Shipped';
    case 'courier_verified':  return 'Courier Verified';
    case 'delivered':         return 'Delivered';
    case 'inspection':
    case 'inspection_pending':
    case 'otp_confirmed':     return 'Under Inspection';
    case 'completed':
    case 'payment_released':  return 'Completed';
    case 'disputed':          return 'Disputed';
    case 'cancelled':         return 'Cancelled';
    case 'refunded':          return 'Refunded';
    default:                  return String(status || '').replace(/_/g, ' ');
  }
}

export function getOrderStatusBadgeClass(status?: string | null): string {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'payment_pending' || s === 'order_created') return 'status-pending';
  if (s === 'payment_in_escrow' || s === 'payment_held') return 'status-escrow';
  if (s === 'shipped' || s === 'courier_verified') return 'status-shipped';
  if (
    s === 'delivered' || s === 'completed' || s === 'payment_released' ||
    s === 'inspection' || s === 'inspection_pending' || s === 'otp_confirmed'
  ) return 'status-completed';
  if (s === 'disputed') return 'status-disputed';
  return 'status-default';
}

// Numeric step in the order timeline (0–4). Returns -1 for terminal/unknown.
export function getOrderTimelineStep(status?: string | null): number {
  const s = String(status || '').trim().toLowerCase();
  if (s === 'completed' || s === 'payment_released') return 4;
  if (['delivered', 'inspection', 'inspection_pending', 'otp_confirmed'].includes(s)) return 3;
  if (s === 'shipped' || s === 'courier_verified') return 2;
  if (s === 'payment_in_escrow' || s === 'payment_held') return 1;
  if (s === 'order_created' || s === 'payment_pending') return 0;
  return -1;
}

// ─── Stock display helpers ─────────────────────────────────────────────────────

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown';

export function getStockStatus(
  stockQty?: number | null,
  threshold = 10,
  isActive = true
): StockStatus {
  if (!isActive) return 'out_of_stock';
  if (typeof stockQty !== 'number' || !Number.isFinite(stockQty)) return 'unknown';
  if (stockQty === 0) return 'out_of_stock';
  if (stockQty <= threshold) return 'low_stock';
  return 'in_stock';
}

export function getStockLabel(stockQty?: number | null, unit = 'units', isActive = true): string {
  const status = getStockStatus(stockQty, 10, isActive);
  if (status === 'out_of_stock') return 'Out of stock';
  if (status === 'unknown') return 'Available';
  if (status === 'low_stock') return `Low stock: ${stockQty}`;
  return `In stock: ${stockQty!.toLocaleString('en-IN')} ${unit}`;
}

export function getStockClass(stockQty?: number | null, isActive = true): string {
  const status = getStockStatus(stockQty, 10, isActive);
  if (status === 'out_of_stock') return 'stock-out';
  if (status === 'low_stock') return 'stock-low';
  return 'stock-in';
}

// ─── Trust score tier helpers ──────────────────────────────────────────────────

export type TrustTier = 'starter' | 'growing' | 'trusted' | 'elite';

export function getTrustTier(score: number): TrustTier {
  if (score >= 1000) return 'elite';
  if (score >= 500)  return 'trusted';
  if (score >= 200)  return 'growing';
  return 'starter';
}

export function getTrustTierLabel(tier: TrustTier): string {
  switch (tier) {
    case 'elite':   return 'Elite Supplier';
    case 'trusted': return 'Trusted Supplier';
    case 'growing': return 'Growing Supplier';
    default:        return 'New Supplier';
  }
}

export function getTrustTierClass(tier: TrustTier): string {
  return `trust-tier-${tier}`;
}

// ─── Currency formatting ───────────────────────────────────────────────────────

export function formatINR(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

// ─── Date formatting ───────────────────────────────────────────────────────────

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

// ─── Pluralisation ─────────────────────────────────────────────────────────────

export function pluralise(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}
