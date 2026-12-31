import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { createRazorpayOrder } from '@/lib/razorpay';
import { calculateItemPricing } from '@/lib/tax';
import { z } from 'zod';

const createOrderSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
  sellerId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }
    const userId = session.userId;
    const supabase = createServiceClient();

    const body = await request.json();
    const validation = createOrderSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid request data', details: validation.error.issues },
        { status: 400 }
      );
    }

    const { productId, quantity } = validation.data;

    let prodRes = await supabase
      .from('products')
      .select('id, name, category, base_price, min_order_quantity, stock_quantity, seller_id, is_active')
      .eq('id', productId)
      .eq('is_active', true)
      .maybeSingle();

    if (prodRes.error && String(prodRes.error.message || '').toLowerCase().includes('stock_quantity')) {
      prodRes = (await supabase
        .from('products')
        .select('id, name, category, base_price, min_order_quantity, seller_id, is_active')
        .eq('id', productId)
        .eq('is_active', true)
        .maybeSingle()) as any;
    }

    const product = prodRes.data as any;
    if (prodRes.error || !product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    // Always bind seller_id strictly from the authoritative product record
    const authoritativeSellerId = product.seller_id;
    if (!authoritativeSellerId) {
      return NextResponse.json({ error: 'Product seller could not be resolved.' }, { status: 400 });
    }
    if (authoritativeSellerId === userId) {
      return NextResponse.json({ error: 'You cannot purchase your own listing.' }, { status: 400 });
    }

    const moq = Math.max(1, Number(product.min_order_quantity || 1));
    if (quantity < moq) {
      return NextResponse.json(
        { error: `Minimum order quantity is ${moq}` },
        { status: 400 }
      );
    }

    if (typeof product.stock_quantity === 'number' && Number.isFinite(product.stock_quantity) && quantity > product.stock_quantity) {
      return NextResponse.json(
        { error: `Only ${product.stock_quantity} unit(s) available in stock.` },
        { status: 400 }
      );
    }

    // Compute exact category-aware GST total matching client previews
    const unitPrice = Number(product.base_price);
    const pricing = calculateItemPricing(unitPrice, quantity, product.category);
    const amountInPaise = Math.round(pricing.totalAmount * 100);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        buyer_id: userId,
        seller_id: authoritativeSellerId,
        product_id: productId,
        quantity,
        unit_price: unitPrice,
        total_amount: pricing.totalAmount,
        status: 'payment_pending',
        otp,
        otp_verified: false,
      })
      .select()
      .single();

    if (orderError || !order) {
      console.error('Order creation error:', orderError);
      return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
    }

    // Create Razorpay order with manual capture for escrow
    const razorpayOrder = await createRazorpayOrder({
      amount: amountInPaise,
      currency: 'INR',
      receipt: order.id,
      notes: {
        order_id: order.id,
        buyer_id: userId,
        seller_id: authoritativeSellerId,
        product_id: productId,
      },
    });

    await supabase
      .from('orders')
      .update({ razorpay_order_id: razorpayOrder.id })
      .eq('id', order.id);

    return NextResponse.json({
      success: true,
      orderId: order.id,
      razorpayOrderId: razorpayOrder.id,
      subtotal: pricing.taxableAmount,
      gstRate: pricing.gstRate,
      gstAmount: pricing.gstAmount,
      amount: pricing.totalAmount,
      currency: 'INR',
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error('Create order error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
