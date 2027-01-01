import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { isWebhookConfigured, verifyWebhookSignature } from '@/lib/razorpay';
import { normalizeOrderState } from '@/lib/order-state-machine';
import { awardOrderCompletionReward } from '@/lib/rewards';
import { emitOrderNotifications } from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    if (!isWebhookConfigured()) {
      return NextResponse.json(
        {
          error: 'RAZORPAY_WEBHOOK_SECRET is not configured in server environment.',
          code: 'WEBHOOK_NOT_CONFIGURED',
        },
        { status: 503 }
      );
    }

    const body = await request.text();
    const signature = request.headers.get('x-razorpay-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
    }

    const isValid = verifyWebhookSignature(body, signature);
    if (!isValid) {
      console.error('[payments/webhook] Invalid webhook signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    const payload = JSON.parse(body);
    const event = payload?.event as string | undefined;
    const supabase = createServiceClient();

    switch (event) {
      case 'payment.authorized':
        await handlePaymentAuthorized(supabase, payload?.payload?.payment?.entity);
        break;

      case 'payment.captured':
        await handlePaymentCaptured(supabase, payload?.payload?.payment?.entity);
        break;

      case 'payment.failed':
        await handlePaymentFailed(supabase, payload?.payload?.payment?.entity);
        break;

      case 'refund.created':
        await handleRefundCreated(supabase, payload?.payload?.refund?.entity);
        break;

      default:
        break;
    }

    return NextResponse.json({ success: true, event: event || 'ignored' });
  } catch (error) {
    console.error('[payments/webhook] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function handlePaymentAuthorized(supabase: any, payment: any) {
  const rzpOrderId = payment?.order_id;
  const rzpPaymentId = payment?.id;
  if (!rzpOrderId || !rzpPaymentId) return;

  const { data: orders, error } = await supabase
    .from('orders')
    .select('id, buyer_id, seller_id, total_amount, status, razorpay_payment_id, product:products(name)')
    .eq('razorpay_order_id', rzpOrderId);

  if (error || !orders || orders.length === 0) return;

  const expectedPaise = Math.round(
    orders.reduce((sum: number, o: any) => sum + Number(o.total_amount || 0), 0) * 100
  );
  if (Number(payment.amount) !== expectedPaise || String(payment.currency || '').toUpperCase() !== 'INR') {
    console.error('[payments/webhook] authorized amount/currency mismatch for order:', rzpOrderId);
    return;
  }

  const nowIso = new Date().toISOString();
  for (const order of orders) {
    const normalized = normalizeOrderState(order.status);
    // Never overwrite verified/disputed/refunded/completed states
    if (normalized !== 'payment_pending') continue;

    const { error: updErr } = await supabase
      .from('orders')
      .update({
        status: 'payment_in_escrow',
        razorpay_payment_id: rzpPaymentId,
        updated_at: nowIso,
      })
      .eq('id', order.id)
      .eq('status', 'payment_pending');

    if (!updErr) {
      await emitOrderNotifications(
        'placed',
        {
          id: order.id,
          buyer_id: order.buyer_id,
          seller_id: order.seller_id,
          total_amount: order.total_amount,
          product_name: order?.product?.name || null,
        },
        undefined,
        supabase
      );
    }
  }
}

async function handlePaymentCaptured(supabase: any, payment: any) {
  const rzpOrderId = payment?.order_id;
  const rzpPaymentId = payment?.id;
  if (!rzpOrderId || !rzpPaymentId) return;

  const { data: orders, error } = await supabase
    .from('orders')
    .select('id, buyer_id, seller_id, total_amount, status, product:products(name)')
    .eq('razorpay_order_id', rzpOrderId);

  if (error || !orders || orders.length === 0) return;

  const nowIso = new Date().toISOString();
  for (const order of orders) {
    const normalized = normalizeOrderState(order.status);
    if (normalized === 'disputed' || normalized === 'cancelled' || normalized === 'refunded') {
      continue;
    }

    // Preserve escrow & inspection lifecycle: if captured before shipping/inspection,
    // move payment_pending -> payment_in_escrow instead of skipping directly to completed.
    if (normalized === 'payment_pending') {
      await supabase
        .from('orders')
        .update({
          status: 'payment_in_escrow',
          razorpay_payment_id: rzpPaymentId,
          updated_at: nowIso,
        })
        .eq('id', order.id)
        .eq('status', 'payment_pending');
      continue;
    }

    // If order is already delivered/inspection/completed, mark captured & award +50 idempotently
    if (normalized === 'delivered' || normalized === 'inspection' || normalized === 'completed') {
      const updatePayload: Record<string, any> = {
        status: 'completed',
        razorpay_payment_id: rzpPaymentId,
        escrow_release_status: 'captured',
        completed_at: nowIso,
        updated_at: nowIso,
      };
      let upd = await supabase.from('orders').update(updatePayload).eq('id', order.id);
      if (upd.error) {
        await supabase
          .from('orders')
          .update({ status: 'completed', razorpay_payment_id: rzpPaymentId, updated_at: nowIso })
          .eq('id', order.id);
      }

      const reward = await awardOrderCompletionReward(
        {
          id: order.id,
          seller_id: order.seller_id,
          buyer_id: order.buyer_id,
          status: 'completed',
        },
        supabase
      );

      if (normalized !== 'completed') {
        await emitOrderNotifications(
          'completed',
          {
            id: order.id,
            buyer_id: order.buyer_id,
            seller_id: order.seller_id,
            total_amount: order.total_amount,
            product_name: order?.product?.name || null,
          },
          { rewardAwarded: reward.awarded, rewardPoints: reward.points },
          supabase
        );
      }
    }
  }
}

async function handlePaymentFailed(supabase: any, payment: any) {
  const rzpOrderId = payment?.order_id;
  if (!rzpOrderId) return;

  // Keep payment_pending retryable and never overwrite payment_in_escrow or later states.
  await supabase
    .from('orders')
    .update({ updated_at: new Date().toISOString() })
    .eq('razorpay_order_id', rzpOrderId)
    .eq('status', 'payment_pending');
}

async function handleRefundCreated(supabase: any, refund: any) {
  const paymentId = refund?.payment_id;
  if (!paymentId) return;

  const { data: orders } = await supabase
    .from('orders')
    .select('id, status')
    .eq('razorpay_payment_id', paymentId);

  if (!orders || orders.length === 0) return;

  const nowIso = new Date().toISOString();
  for (const order of orders) {
    if (normalizeOrderState(order.status) === 'refunded') continue;

    const upd = await supabase
      .from('orders')
      .update({
        status: 'refunded',
        escrow_release_status: 'refunded',
        updated_at: nowIso,
      })
      .eq('id', order.id);

    if (upd.error) {
      await supabase
        .from('orders')
        .update({ status: 'refunded', updated_at: nowIso })
        .eq('id', order.id);
    }
  }
}
