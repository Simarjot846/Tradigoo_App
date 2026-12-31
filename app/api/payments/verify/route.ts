import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { verifyPaymentSignature } from '@/lib/razorpay';
import { emitOrderNotifications } from '@/lib/notifications';
import { z } from 'zod';

const verifyPaymentSchema = z.object({
  orderId: z.string().uuid(),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = session.userId;
    const supabase = createServiceClient();

    const body = await request.json();
    const validation = verifyPaymentSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid request data', details: validation.error.issues },
        { status: 400 }
      );
    }

    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = validation.data;

    // Fetch order and verify ownership + matching Razorpay order ID BEFORE updating state
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*, product:products(name)')
      .eq('id', orderId)
      .eq('buyer_id', userId)
      .maybeSingle();

    if (orderError || !order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (order.razorpay_order_id && order.razorpay_order_id !== razorpayOrderId) {
      return NextResponse.json({ error: 'Payment order ID mismatch' }, { status: 400 });
    }

    const isValid = verifyPaymentSignature(
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    );

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
    }

    const otp = order.otp || Math.floor(100000 + Math.random() * 900000).toString();
    const qrPayload = JSON.stringify({
      id: orderId,
      items: [{ id: order.product_id, qty: order.quantity }],
      expiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      timestamp: new Date().toISOString(),
    });

    const { error: updateError } = await supabase
      .from('orders')
      .update({
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: razorpaySignature,
        status: 'payment_in_escrow',
        otp,
        qr_code_data: qrPayload,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);

    if (updateError) {
      console.error('Order update error:', updateError);
      return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
    }

    await emitOrderNotifications(
      'placed',
      {
        id: order.id,
        buyer_id: order.buyer_id,
        seller_id: order.seller_id,
        total_amount: order.total_amount,
        product_name: (order as any)?.product?.name || null,
      },
      undefined,
      supabase
    );

    return NextResponse.json({
      success: true,
      message: 'Payment verified and placed into escrow.',
      orderId,
      status: 'payment_in_escrow',
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
