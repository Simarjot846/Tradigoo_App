import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import {
  fetchPayment,
  getMissingRazorpayEnvVars,
  isRazorpayConfigured,
  verifyPaymentSignature,
} from '@/lib/razorpay';
import { emitOrderNotifications } from '@/lib/notifications';
import { normalizeOrderState } from '@/lib/order-state-machine';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const verifyPaymentSchema = z.object({
  orderId: z.string().uuid().optional(),
  orderIds: z.array(z.string().uuid()).optional(),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
  clearCart: z.boolean().optional(),
});

const ALREADY_VERIFIED_STATES = new Set([
  'payment_in_escrow',
  'shipped',
  'courier_verified',
  'delivered',
  'inspection',
  'completed',
]);

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isRazorpayConfigured()) {
      const missing = getMissingRazorpayEnvVars();
      return NextResponse.json(
        {
          error: `Payment verification unavailable. Missing backend environment variable(s): ${missing.join(', ')}.`,
          code: 'RAZORPAY_NOT_CONFIGURED',
          missingEnvVars: missing,
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const validation = verifyPaymentSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid request data', details: validation.error.issues },
        { status: 400 }
      );
    }

    const { orderId, orderIds, razorpayOrderId, razorpayPaymentId, razorpaySignature, clearCart } =
      validation.data;
    const userId = session.userId;
    const supabase = createServiceClient();

    // 1. Verify HMAC-SHA256 signature FIRST (constant-time)
    const isSignatureValid = verifyPaymentSignature(
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    );
    if (!isSignatureValid) {
      return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
    }

    // 2. Fetch ALL internal orders belonging to this buyer & Razorpay order ID
    const { data: matchedOrders, error: fetchError } = await supabase
      .from('orders')
      .select('*, product:products(name)')
      .eq('razorpay_order_id', razorpayOrderId)
      .eq('buyer_id', userId);

    if (fetchError || !matchedOrders || matchedOrders.length === 0) {
      return NextResponse.json(
        { error: 'Order not found for this payment reference.' },
        { status: 404 }
      );
    }

    // Ensure caller-specified orderId(s), if provided, match the authoritative records
    const matchedIdSet = new Set(matchedOrders.map((o: any) => o.id));
    if (orderId && !matchedIdSet.has(orderId)) {
      return NextResponse.json({ error: 'Payment order ID mismatch' }, { status: 400 });
    }
    if (orderIds && orderIds.some((id) => !matchedIdSet.has(id))) {
      return NextResponse.json({ error: 'One or more order IDs do not match payment order' }, { status: 400 });
    }

    // Reject cancelled/refunded orders
    const blockedOrder = matchedOrders.find((o: any) => {
      const s = normalizeOrderState(o.status);
      return s === 'cancelled' || s === 'refunded';
    });
    if (blockedOrder) {
      return NextResponse.json(
        { error: `Order cannot be verified in status '${blockedOrder.status}'.` },
        { status: 409 }
      );
    }

    // 3. Idempotency: repeat verification for already-verified orders returns 200 safely
    const allAlreadyVerified = matchedOrders.every((o: any) =>
      ALREADY_VERIFIED_STATES.has(normalizeOrderState(o.status))
    );
    if (allAlreadyVerified) {
      const firstPaymentId = matchedOrders[0].razorpay_payment_id;
      if (firstPaymentId && firstPaymentId !== razorpayPaymentId) {
        return NextResponse.json(
          { error: 'Order was already verified with a different payment ID.' },
          { status: 409 }
        );
      }
      return NextResponse.json({
        success: true,
        alreadyVerified: true,
        message: 'Payment was already verified and placed into escrow.',
        orderId: matchedOrders[0].id,
        orderIds: matchedOrders.map((o: any) => o.id),
        paymentId: razorpayPaymentId,
        status: matchedOrders[0].status,
      });
    }

    // 4. Authoritative payment check against Razorpay API (amount, currency, status, order_id)
    const expectedTotalPaise = Math.round(
      matchedOrders.reduce((sum: number, o: any) => sum + Number(o.total_amount || 0), 0) * 100
    );

    let gatewayPayment: any;
    try {
      gatewayPayment = await fetchPayment(razorpayPaymentId);
    } catch (fetchErr: any) {
      console.error('[payments/verify] Razorpay payment fetch error:', fetchErr?.message || fetchErr);
      return NextResponse.json(
        { error: 'Could not confirm payment with Razorpay. Please retry verification.' },
        { status: 502 }
      );
    }

    if (!gatewayPayment || gatewayPayment.order_id !== razorpayOrderId) {
      return NextResponse.json(
        { error: 'Payment does not belong to this Razorpay order.' },
        { status: 400 }
      );
    }

    if (String(gatewayPayment.currency || '').toUpperCase() !== 'INR') {
      return NextResponse.json(
        { error: 'Unexpected payment currency.' },
        { status: 400 }
      );
    }

    if (Number(gatewayPayment.amount) !== expectedTotalPaise) {
      return NextResponse.json(
        { error: 'Payment amount mismatch against authoritative order total.' },
        { status: 400 }
      );
    }

    if (!['authorized', 'captured'].includes(String(gatewayPayment.status || '').toLowerCase())) {
      return NextResponse.json(
        { error: `Payment is not authorized yet (status: ${gatewayPayment.status || 'unknown'}).` },
        { status: 400 }
      );
    }

    // 5. Update every payment_pending order sharing this razorpay_order_id to payment_in_escrow
    const nowIso = new Date().toISOString();
    const pendingOrders = matchedOrders.filter(
      (o: any) => normalizeOrderState(o.status) === 'payment_pending'
    );

    for (const order of pendingOrders) {
      const otp = order.otp || Math.floor(100000 + Math.random() * 900000).toString();
      const qrPayload = JSON.stringify({
        id: order.id,
        items: [{ id: order.product_id, qty: order.quantity }],
        expiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        timestamp: nowIso,
      });

      const { error: updateErr } = await supabase
        .from('orders')
        .update({
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: razorpaySignature,
          status: 'payment_in_escrow',
          otp,
          qr_code_data: qrPayload,
          updated_at: nowIso,
        })
        .eq('id', order.id)
        .eq('buyer_id', userId)
        .eq('status', 'payment_pending');

      if (updateErr) {
        console.error('[payments/verify] failed to update order:', order.id, updateErr);
        return NextResponse.json({ error: 'Failed to update verified order state.' }, { status: 500 });
      }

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

    // 6. For cart checkout, clear ONLY the verified products from buyer's cart
    if (clearCart) {
      const purchasedProductIds = Array.from(
        new Set(matchedOrders.map((o: any) => o.product_id).filter(Boolean))
      );
      if (purchasedProductIds.length > 0) {
        await supabase
          .from('cart_items')
          .delete()
          .eq('user_id', userId)
          .in('product_id', purchasedProductIds);
      }
    }

    return NextResponse.json({
      success: true,
      alreadyVerified: false,
      message: 'Payment verified and placed into escrow.',
      orderId: matchedOrders[0].id,
      orderIds: matchedOrders.map((o: any) => o.id),
      paymentId: razorpayPaymentId,
      status: 'payment_in_escrow',
    });
  } catch (error) {
    console.error('[payments/verify] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
