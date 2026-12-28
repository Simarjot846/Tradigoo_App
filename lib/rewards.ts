import { createServiceClient } from '@/lib/supabase-server';

/**
 * SINGLE SOURCE OF TRUTH FOR TRADIGOO CREDIBILITY REWARDS.
 *
 * Business Rule:
 * - Award EXACTLY +50 points per successfully completed order.
 * - Recipient rule: awarded to the order's wholesaler (seller_id) who fulfilled
 *   the order once completion is verified server-side.
 * - NO arbitrary points for signup, product uploads, adding to cart, placing an
 *   order, accepting an order, or GST verification.
 * - Pending, rejected, cancelled, or disputed orders award 0 points.
 * - Idempotent: backed by `trust_score_rewards` UNIQUE(order_id, user_id).
 */
export const COMPLETED_ORDER_REWARD_POINTS = 50;

export interface RewardResult {
  awarded: boolean;
  alreadyRewarded: boolean;
  points: number;
  userId: string;
  newTotalPoints: number | null;
  source: 'ledger' | 'orders_fallback' | 'skipped';
  reason?: string;
}

export interface CredibilitySummary {
  userId: string;
  score: number;
  completedOrders: number;
  totalOrders: number;
  disputedOrders: number;
  cancelledOrders: number;
  gstVerified: boolean;
  pointsPerCompletedOrder: number;
  source: 'ledger' | 'orders_fallback';
}

export function isCompletedOrderStatus(status: string | null | undefined): boolean {
  const s = String(status || '').trim().toLowerCase();
  return s === 'completed' || s === 'payment_released';
}

export function isDisputedOrderStatus(status: string | null | undefined): boolean {
  return String(status || '').trim().toLowerCase() === 'disputed';
}

export function isCancelledOrderStatus(status: string | null | undefined): boolean {
  const s = String(status || '').trim().toLowerCase();
  return s === 'cancelled' || s === 'refunded';
}

export function calculateRewardPointsFromCompletedCount(completedOrders: number): number {
  const safeCount = Number.isFinite(completedOrders) && completedOrders > 0 ? Math.floor(completedOrders) : 0;
  return safeCount * COMPLETED_ORDER_REWARD_POINTS;
}

/**
 * Pure read-only credibility summary computed strictly from persisted database
 * records. Never mutates the DB and never adds arbitrary baseline/GST bonuses.
 */
export async function computeUserCredibility(
  userId: string,
  adminClient?: ReturnType<typeof createServiceClient>
): Promise<CredibilitySummary | null> {
  const admin = adminClient || createServiceClient();

  const { data: profile, error: profileErr } = await admin
    .from('profiles')
    .select('id, role, gst_verified')
    .eq('id', userId)
    .maybeSingle();

  if (profileErr || !profile) {
    return null;
  }

  const { data: orders } = await admin
    .from('orders')
    .select('id, buyer_id, seller_id, status')
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`);

  const relevantOrders = Array.isArray(orders) ? orders : [];
  const sellerOrders = relevantOrders.filter((o: any) => o.seller_id === userId);
  const scopedOrders = profile.role === 'wholesaler' ? sellerOrders : relevantOrders;

  const totalOrders = scopedOrders.length;
  const completedOrders = scopedOrders.filter((o: any) => isCompletedOrderStatus(o.status)).length;
  const disputedOrders = scopedOrders.filter((o: any) => isDisputedOrderStatus(o.status)).length;
  const cancelledOrders = scopedOrders.filter((o: any) => isCancelledOrderStatus(o.status)).length;

  // Prefer the immutable reward ledger when the table is deployed.
  const { data: ledgerRows, error: ledgerErr } = await admin
    .from('trust_score_rewards')
    .select('points, order_id')
    .eq('user_id', userId);

  if (!ledgerErr && Array.isArray(ledgerRows)) {
    const uniqueOrderIds = new Set(ledgerRows.map((r: any) => r.order_id));
    // Reconcile strictly against the ledger (each row is constrained to points = 50).
    const score = uniqueOrderIds.size * COMPLETED_ORDER_REWARD_POINTS;
    return {
      userId,
      score,
      completedOrders: Math.max(completedOrders, uniqueOrderIds.size),
      totalOrders,
      disputedOrders,
      cancelledOrders,
      gstVerified: Boolean(profile.gst_verified),
      pointsPerCompletedOrder: COMPLETED_ORDER_REWARD_POINTS,
      source: 'ledger',
    };
  }

  // Fallback if migration has not yet been applied: strictly 50 × completed orders.
  return {
    userId,
    score: calculateRewardPointsFromCompletedCount(completedOrders),
    completedOrders,
    totalOrders,
    disputedOrders,
    cancelledOrders,
    gstVerified: Boolean(profile.gst_verified),
    pointsPerCompletedOrder: COMPLETED_ORDER_REWARD_POINTS,
    source: 'orders_fallback',
  };
}

/**
 * Idempotently award exactly +50 credibility points to the fulfilling
 * wholesaler when an order reaches a verified completed state.
 */
export async function awardOrderCompletionReward(
  order: { id: string; seller_id: string; buyer_id?: string | null; status: string },
  adminClient?: ReturnType<typeof createServiceClient>
): Promise<RewardResult> {
  const userId = order.seller_id;

  if (!isCompletedOrderStatus(order.status)) {
    return {
      awarded: false,
      alreadyRewarded: false,
      points: 0,
      userId,
      newTotalPoints: null,
      source: 'skipped',
      reason: `Order status '${order.status}' is not completed.`,
    };
  }

  if (!order.id || !userId) {
    return {
      awarded: false,
      alreadyRewarded: false,
      points: 0,
      userId: userId || '',
      newTotalPoints: null,
      source: 'skipped',
      reason: 'Missing order or seller identifier.',
    };
  }

  const admin = adminClient || createServiceClient();

  // Attempt atomic idempotent insert into trust_score_rewards
  const { error: insertErr } = await admin.from('trust_score_rewards').insert({
    order_id: order.id,
    user_id: userId,
    role: 'wholesaler',
    points: COMPLETED_ORDER_REWARD_POINTS,
    reason: 'order_completed',
    metadata: {
      buyer_id: order.buyer_id || null,
      awarded_rule: 'exact_50_per_completed_order',
    },
  });

  let awarded = false;
  let alreadyRewarded = false;
  let source: 'ledger' | 'orders_fallback' = 'ledger';

  if (!insertErr) {
    awarded = true;
  } else {
    const code = (insertErr as any).code || '';
    const msg = String(insertErr.message || '').toLowerCase();

    if (code === '23505' || msg.includes('duplicate') || msg.includes('unique')) {
      alreadyRewarded = true;
    } else if (code === '42P01' || msg.includes('does not exist') || msg.includes('trust_score_rewards')) {
      // Migration table not yet created in Supabase; compute deterministically from completed orders.
      source = 'orders_fallback';
      awarded = true;
    } else {
      console.error('[Rewards] Failed to record reward:', insertErr);
      return {
        awarded: false,
        alreadyRewarded: false,
        points: 0,
        userId,
        newTotalPoints: null,
        source: 'skipped',
        reason: insertErr.message,
      };
    }
  }

  // Sync profiles.trust_score & successful_orders strictly from persisted counts
  const summary = await computeUserCredibility(userId, admin);
  const newTotalPoints = summary?.score ?? null;

  if (summary) {
    await admin
      .from('profiles')
      .update({
        trust_score: summary.score,
        successful_orders: summary.completedOrders,
        total_orders: summary.totalOrders,
        disputed_orders: summary.disputedOrders,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);
  }

  return {
    awarded,
    alreadyRewarded,
    points: awarded ? COMPLETED_ORDER_REWARD_POINTS : 0,
    userId,
    newTotalPoints,
    source,
  };
}
