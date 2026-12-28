import { createServiceClient } from '@/lib/supabase-server';
import { computeUserCredibility } from '@/lib/rewards';

/**
 * Syncs a user's persisted `profiles.trust_score` from the single source of truth
 * (`lib/rewards.ts`: strictly +50 points per completed order, idempotent).
 */
export async function updateTrustScore(userId: string) {
  const admin = createServiceClient();
  const summary = await computeUserCredibility(userId, admin);
  if (!summary) return null;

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

  return summary.score;
}
