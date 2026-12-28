import { createServiceClient } from '@/lib/supabase-server';
import { canConfirmQuality, normalizeOrderState } from '@/lib/order-state-machine';
import { awardOrderCompletionReward, RewardResult } from '@/lib/rewards';
import { emitOrderNotifications } from '@/lib/notifications';
import { capturePayment } from '@/lib/razorpay';

export interface ConfirmQualityOutcome {
  httpStatus: number;
  body: {
    success: boolean;
    alreadyCompleted?: boolean;
    status?: string;
    settlementStatus?: 'captured' | 'recorded_without_gateway' | 'capture_failed';
    message?: string;
    error?: string;
    order?: any;
    reward?: RewardResult;
  };
}

/**
 * Unified, idempotent server-side quality confirmation flow.
 * Shared by POST /api/orders/[id]/confirm-quality and PATCH /api/orders/[id]/status.
 */
export async function confirmOrderQuality(
  orderId: string,
  actorUserId: string,
  actorRole: string,
  adminClient?: ReturnType<typeof createServiceClient>
): Promise<ConfirmQualityOutcome> {
  const admin = adminClient || createServiceClient();

  const { data: order, error: fetchErr } = await admin
    .from('orders')
    .select('*, product:products(name)')
    .eq('id', orderId)
    .maybeSingle();

  if (fetchErr || !order) {
    return {
      httpStatus: 404,
      body: { success: false, error: 'Order not found.' },
    };
  }

  const isBuyer = order.buyer_id === actorUserId;
  const isOpsOrFounder = actorRole === 'employee' || actorRole === 'founder';

  if (!isBuyer && !isOpsOrFounder) {
    return {
      httpStatus: 403,
      body: {
        success: false,
        error: 'Only the retailer who placed this order can confirm quality.',
      },
    };
  }

  const normalized = normalizeOrderState(order.status);

  // Duplicate confirmation safeguard (idempotent 200 without re-awarding points)
  if (normalized === 'completed') {
    const rewardCheck = await awardOrderCompletionReward(
      { id: order.id, seller_id: order.seller_id, buyer_id: order.buyer_id, status: 'completed' },
      admin
    );
    return {
      httpStatus: 200,
      body: {
        success: true,
        alreadyCompleted: true,
        status: 'completed',
        settlementStatus:
          order.escrow_release_status === 'captured' ? 'captured' : 'recorded_without_gateway',
        message: 'Quality was already confirmed for this order.',
        order,
        reward: rewardCheck,
      },
    };
  }

  if (normalized === 'disputed') {
    return {
      httpStatus: 409,
      body: {
        success: false,
        error: 'This order has an active dispute and cannot be marked completed yet.',
      },
    };
  }

  if (normalized === 'cancelled' || normalized === 'refunded') {
    return {
      httpStatus: 400,
      body: {
        success: false,
        error: `Cannot confirm quality for a ${normalized} order.`,
      },
    };
  }

  if (!canConfirmQuality(order.status)) {
    return {
      httpStatus: 400,
      body: {
        success: false,
        error: `Quality can only be confirmed after delivery or during inspection (current status: ${order.status}).`,
      },
    };
  }

  // Attempt real gateway capture ONLY when a real Razorpay payment ID exists
  let settlementStatus: 'captured' | 'recorded_without_gateway' | 'capture_failed' =
    'recorded_without_gateway';

  if (order.razorpay_payment_id && process.env.RAZORPAY_KEY_SECRET) {
    try {
      const amountInPaise = Math.round(Number(order.total_amount || 0) * 100);
      await capturePayment(order.razorpay_payment_id, amountInPaise);
      settlementStatus = 'captured';
    } catch (captureErr) {
      console.error('[ConfirmQuality] Razorpay capture failed:', captureErr);
      settlementStatus = 'capture_failed';
      return {
        httpStatus: 502,
        body: {
          success: false,
          settlementStatus,
          error:
            'Payment gateway capture failed. Quality confirmation was not finalized; please retry shortly.',
        },
      };
    }
  }

  const nowIso = new Date().toISOString();
  const baseUpdate = {
    status: 'completed',
    updated_at: nowIso,
  };
  const extendedUpdate = {
    ...baseUpdate,
    quality_confirmed_at: nowIso,
    completed_at: nowIso,
    escrow_release_status: settlementStatus === 'captured' ? 'captured' : 'recorded',
  };

  let updateRes = await admin
    .from('orders')
    .update(extendedUpdate)
    .eq('id', orderId)
    .select()
    .single();

  // Graceful fallback if optional timestamp columns haven't been migrated yet
  if (updateRes.error) {
    const msg = String(updateRes.error.message || '').toLowerCase();
    if (
      msg.includes('quality_confirmed_at') ||
      msg.includes('completed_at') ||
      msg.includes('escrow_release_status')
    ) {
      updateRes = await admin
        .from('orders')
        .update(baseUpdate)
        .eq('id', orderId)
        .select()
        .single();
    }
  }

  if (updateRes.error || !updateRes.data) {
    return {
      httpStatus: 500,
      body: {
        success: false,
        error: updateRes.error?.message || 'Failed to update order status.',
      },
    };
  }

  // Idempotently award EXACTLY +50 points to the fulfilling wholesaler
  const reward = await awardOrderCompletionReward(
    {
      id: order.id,
      seller_id: order.seller_id,
      buyer_id: order.buyer_id,
      status: 'completed',
    },
    admin
  );

  // Emit idempotent notifications for buyer & wholesaler
  await emitOrderNotifications(
    'completed',
    {
      id: order.id,
      buyer_id: order.buyer_id,
      seller_id: order.seller_id,
      total_amount: order.total_amount,
      product_name: (order as any)?.product?.name || null,
    },
    { rewardAwarded: reward.awarded, rewardPoints: reward.points },
    admin
  );

  const honestMessage =
    settlementStatus === 'captured'
      ? 'Quality confirmed, order completed, and payment captured.'
      : 'Quality confirmed and order marked completed. Settlement has been recorded in Tradigoo.';

  return {
    httpStatus: 200,
    body: {
      success: true,
      alreadyCompleted: false,
      status: 'completed',
      settlementStatus,
      message: honestMessage,
      order: updateRes.data,
      reward,
    },
  };
}
