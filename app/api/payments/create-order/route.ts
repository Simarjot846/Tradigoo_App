import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import {
  createRazorpayOrder,
  fetchOrder,
  getMissingRazorpayEnvVars,
  getPublicRazorpayKeyId,
  isRazorpayConfigured,
} from '@/lib/razorpay';
import { calculateItemPricing } from '@/lib/tax';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_ORDER_QTY = 1_000_000;

const directOrderSchema = z.object({
  mode: z.literal('direct').optional(),
  productId: z.string().uuid(),
  quantity: z.number().int().positive().max(MAX_ORDER_QTY),
  sellerId: z.string().uuid().optional(),
});

const cartOrderSchema = z.object({
  mode: z.literal('cart'),
});

const createPaymentOrderSchema = z.union([cartOrderSchema, directOrderSchema]);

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
          error: `Online payments are not configured yet. Missing backend environment variable(s): ${missing.join(', ')}.`,
          code: 'RAZORPAY_NOT_CONFIGURED',
          missingEnvVars: missing,
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const validation = createPaymentOrderSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid request data', details: validation.error.issues },
        { status: 400 }
      );
    }

    const userId = session.userId;
    const supabase = createServiceClient();
    const keyId = getPublicRazorpayKeyId();

    // -----------------------------------------------------------------------
    // MODE 1: Multi-item / single-item CART checkout (ONE Razorpay order)
    // -----------------------------------------------------------------------
    if (validation.data.mode === 'cart') {
      let cartRes = await supabase
        .from('cart_items')
        .select(`
          id,
          product_id,
          quantity,
          product:products (
            id,
            name,
            category,
            base_price,
            min_order_quantity,
            stock_quantity,
            seller_id,
            is_active
          )
        `)
        .eq('user_id', userId);

      if (cartRes.error && String(cartRes.error.message || '').toLowerCase().includes('stock_quantity')) {
        cartRes = (await supabase
          .from('cart_items')
          .select(`
            id,
            product_id,
            quantity,
            product:products (
              id,
              name,
              category,
              base_price,
              min_order_quantity,
              seller_id,
              is_active
            )
          `)
          .eq('user_id', userId)) as any;
      }

      const cartItems = ((cartRes.data || []) as any[]).filter((item) => Boolean(item.product));
      if (cartRes.error || cartItems.length === 0) {
        return NextResponse.json({ error: 'Your cart is empty.' }, { status: 400 });
      }

      // Authoritative validation of every cart item
      for (const item of cartItems) {
        const prod = item.product;
        if (!prod.is_active) {
          return NextResponse.json(
            { error: `"${prod.name}" is no longer available. Remove it from your cart.` },
            { status: 400 }
          );
        }
        if (!prod.seller_id) {
          return NextResponse.json(
            { error: `Supplier details missing for "${prod.name}".` },
            { status: 400 }
          );
        }
        if (prod.seller_id === userId) {
          return NextResponse.json(
            { error: `You cannot purchase your own listing ("${prod.name}").` },
            { status: 400 }
          );
        }
        const moq = Math.max(1, Number(prod.min_order_quantity || 1));
        const qty = Math.floor(Number(item.quantity || 0));
        if (qty < moq || qty > MAX_ORDER_QTY) {
          return NextResponse.json(
            { error: `"${prod.name}" requires minimum quantity ${moq}.` },
            { status: 400 }
          );
        }
        if (
          typeof prod.stock_quantity === 'number' &&
          Number.isFinite(prod.stock_quantity) &&
          qty > prod.stock_quantity
        ) {
          return NextResponse.json(
            { error: `Only ${prod.stock_quantity} unit(s) of "${prod.name}" left in stock.` },
            { status: 400 }
          );
        }
      }

      // Compute per-item pricing ONCE so stored orders.total_amount and Razorpay amountInPaise
      // match EXACTLY to the paisa (avoiding ±1 paisa rounding drift across multi-slab carts).
      const preparedItems = cartItems.map((item) => {
        const prod = item.product;
        const qty = Math.floor(Number(item.quantity));
        const unitPrice = Number(prod.base_price);
        const pricing = calculateItemPricing(unitPrice, qty, prod.category);
        return { prod, qty, unitPrice, pricing };
      });

      const invalidPriceItem = preparedItems.find(
        (it) => !Number.isFinite(it.pricing.totalAmount) || it.pricing.totalAmount <= 0
      );
      if (invalidPriceItem) {
        return NextResponse.json(
          { error: `Invalid calculated total for "${invalidPriceItem.prod.name}".` },
          { status: 400 }
        );
      }

      const totals = {
        subtotal: Math.round(preparedItems.reduce((s, it) => s + it.pricing.taxableAmount, 0) * 100) / 100,
        gstTotal: Math.round(preparedItems.reduce((s, it) => s + it.pricing.gstAmount, 0) * 100) / 100,
        grandTotal: Math.round(preparedItems.reduce((s, it) => s + it.pricing.totalAmount, 0) * 100) / 100,
      };
      const amountInPaise = preparedItems.reduce(
        (s, it) => s + Math.round(it.pricing.totalAmount * 100),
        0
      );
      if (amountInPaise < 100) {
        return NextResponse.json(
          { error: 'Minimum payable amount for online payment is ₹1.00.' },
          { status: 400 }
        );
      }

      // Reuse recent unpaid pending cart checkout orders if signature matches exact items
      const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { data: recentPending } = await supabase
        .from('orders')
        .select('id, product_id, quantity, total_amount, razorpay_order_id, created_at')
        .eq('buyer_id', userId)
        .eq('status', 'payment_pending')
        .not('razorpay_order_id', 'is', null)
        .gte('created_at', fifteenMinsAgo)
        .order('created_at', { ascending: false });

      if (recentPending && recentPending.length >= cartItems.length) {
        const grouped = new Map<string, any[]>();
        for (const row of recentPending) {
          const rid = row.razorpay_order_id as string;
          if (!rid) continue;
          const list = grouped.get(rid) || [];
          list.push(row);
          grouped.set(rid, list);
        }

        const expectedFingerprint = cartItems
          .map((it) => `${it.product.id}:${Math.floor(Number(it.quantity))}`)
          .sort()
          .join('|');

        for (const [rzpOrderId, rows] of grouped.entries()) {
          if (rows.length !== cartItems.length) continue;
          const rowFingerprint = rows
            .map((r) => `${r.product_id}:${Math.floor(Number(r.quantity))}`)
            .sort()
            .join('|');
          const rowsTotalPaise = Math.round(
            rows.reduce((sum, r) => sum + Number(r.total_amount || 0), 0) * 100
          );
          if (rowFingerprint === expectedFingerprint && rowsTotalPaise === amountInPaise) {
            try {
              const rzpExisting = await fetchOrder(rzpOrderId);
              if (rzpExisting && (rzpExisting.status === 'created' || rzpExisting.status === 'attempted')) {
                const orderIds = rows.map((r) => r.id);
                return NextResponse.json({
                  success: true,
                  mode: 'cart',
                  reused: true,
                  orderId: orderIds[0],
                  orderIds,
                  razorpayOrderId: rzpOrderId,
                  subtotal: totals.subtotal,
                  gstAmount: totals.gstTotal,
                  amount: totals.grandTotal,
                  amountInPaise,
                  currency: 'INR',
                  keyId,
                });
              }
            } catch {
              // If Razorpay lookup fails, fall through to create a fresh Razorpay order
            }
          }
        }
      }

      // Create internal pending orders (one row per cart item so each seller owns their order)
      const createdOrders: Array<{ id: string; seller_id: string }> = [];
      for (const { prod, qty, unitPrice, pricing } of preparedItems) {
        const otp = Math.floor(100000 + Math.random() * 900000).toString();

        const { data: order, error: orderErr } = await supabase
          .from('orders')
          .insert({
            buyer_id: userId,
            seller_id: prod.seller_id,
            product_id: prod.id,
            quantity: qty,
            unit_price: unitPrice,
            total_amount: pricing.totalAmount,
            status: 'payment_pending',
            otp,
            otp_verified: false,
          })
          .select('id, seller_id')
          .single();

        if (orderErr || !order) {
          console.error('[payments/create-order] cart insert error:', orderErr);
          if (createdOrders.length > 0) {
            await supabase
              .from('orders')
              .delete()
              .in('id', createdOrders.map((o) => o.id))
              .eq('buyer_id', userId)
              .eq('status', 'payment_pending');
          }
          const code = (orderErr as any)?.code || '';
          const msg =
            code === '23514' || code === '23503' || code === '23502'
              ? `Order validation failed (${orderErr?.message || code}).`
              : 'Failed to create pending orders.';
          return NextResponse.json({ error: msg }, { status: code === '23514' || code === '23502' ? 400 : 500 });
        }
        createdOrders.push(order);
      }

      const orderIds = createdOrders.map((o) => o.id);
      let razorpayOrder: any;
      try {
        razorpayOrder = await createRazorpayOrder({
          amount: amountInPaise,
          currency: 'INR',
          receipt: `cart_${orderIds[0].slice(0, 28)}`,
          notes: {
            mode: 'cart',
            order_id: orderIds[0],
            order_count: String(orderIds.length),
            buyer_id: userId,
          },
        });
      } catch (rzpErr: any) {
        console.error('[payments/create-order] Razorpay cart order creation failed:', rzpErr?.message || rzpErr);
        // Clean up orphaned unpaid pending orders so retries stay clean
        await supabase
          .from('orders')
          .delete()
          .in('id', orderIds)
          .eq('buyer_id', userId)
          .eq('status', 'payment_pending');
        return NextResponse.json(
          { error: 'Unable to initialize payment gateway right now. Please try again.' },
          { status: 502 }
        );
      }

      const { error: attachErr } = await supabase
        .from('orders')
        .update({ razorpay_order_id: razorpayOrder.id, updated_at: new Date().toISOString() })
        .in('id', orderIds)
        .eq('buyer_id', userId);

      if (attachErr) {
        console.error('[payments/create-order] failed to attach razorpay_order_id:', attachErr);
        return NextResponse.json({ error: 'Failed to link payment order.' }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        mode: 'cart',
        orderId: orderIds[0],
        orderIds,
        razorpayOrderId: razorpayOrder.id,
        subtotal: totals.subtotal,
        gstAmount: totals.gstTotal,
        amount: totals.grandTotal,
        amountInPaise,
        currency: 'INR',
        keyId,
      });
    }

    // -----------------------------------------------------------------------
    // MODE 2: Direct single-product Buy Now order
    // -----------------------------------------------------------------------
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
      return NextResponse.json({ error: 'Product not found or inactive.' }, { status: 404 });
    }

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

    if (
      typeof product.stock_quantity === 'number' &&
      Number.isFinite(product.stock_quantity) &&
      quantity > product.stock_quantity
    ) {
      return NextResponse.json(
        { error: `Only ${product.stock_quantity} unit(s) available in stock.` },
        { status: 400 }
      );
    }

    // Compute exact category-aware GST total strictly on backend
    const unitPrice = Number(product.base_price);
    const pricing = calculateItemPricing(unitPrice, quantity, product.category);
    const amountInPaise = Math.round(pricing.totalAmount * 100);
    if (amountInPaise < 100) {
      return NextResponse.json(
        { error: 'Minimum payable amount for online payment is ₹1.00.' },
        { status: 400 }
      );
    }

    // Prevent duplicate pending orders on retry for identical direct checkout within 15 min
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { data: existingPending } = await supabase
      .from('orders')
      .select('id, total_amount, razorpay_order_id')
      .eq('buyer_id', userId)
      .eq('product_id', productId)
      .eq('quantity', quantity)
      .eq('status', 'payment_pending')
      .not('razorpay_order_id', 'is', null)
      .gte('created_at', fifteenMinsAgo)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (
      existingPending?.razorpay_order_id &&
      Math.round(Number(existingPending.total_amount || 0) * 100) === amountInPaise
    ) {
      try {
        const rzpExisting = await fetchOrder(existingPending.razorpay_order_id);
        if (rzpExisting && (rzpExisting.status === 'created' || rzpExisting.status === 'attempted')) {
          return NextResponse.json({
            success: true,
            mode: 'direct',
            reused: true,
            orderId: existingPending.id,
            orderIds: [existingPending.id],
            razorpayOrderId: existingPending.razorpay_order_id,
            subtotal: pricing.taxableAmount,
            gstRate: pricing.gstRate,
            gstAmount: pricing.gstAmount,
            amount: pricing.totalAmount,
            amountInPaise,
            currency: 'INR',
            keyId,
          });
        }
      } catch {
        // Proceed to create a fresh Razorpay order
      }
    }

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
      .select('id')
      .single();

    if (orderError || !order) {
      console.error('[payments/create-order] direct insert error:', orderError);
      const code = (orderError as any)?.code || '';
      const msg =
        code === '23514' || code === '23503' || code === '23502'
          ? `Order validation failed (${orderError?.message || code}).`
          : 'Failed to create order';
      return NextResponse.json(
        { error: msg },
        { status: code === '23514' || code === '23502' ? 400 : 500 }
      );
    }

    let razorpayOrder: any;
    try {
      razorpayOrder = await createRazorpayOrder({
        amount: amountInPaise,
        currency: 'INR',
        receipt: order.id,
        notes: {
          mode: 'direct',
          order_id: order.id,
          buyer_id: userId,
          seller_id: authoritativeSellerId,
          product_id: productId,
        },
      });
    } catch (rzpErr: any) {
      console.error('[payments/create-order] Razorpay order creation failed:', rzpErr?.message || rzpErr);
      await supabase
        .from('orders')
        .delete()
        .eq('id', order.id)
        .eq('buyer_id', userId)
        .eq('status', 'payment_pending');
      return NextResponse.json(
        { error: 'Unable to initialize payment gateway right now. Please try again.' },
        { status: 502 }
      );
    }

    const { error: updateErr } = await supabase
      .from('orders')
      .update({ razorpay_order_id: razorpayOrder.id, updated_at: new Date().toISOString() })
      .eq('id', order.id)
      .eq('buyer_id', userId);

    if (updateErr) {
      console.error('[payments/create-order] failed to store razorpay_order_id:', updateErr);
      return NextResponse.json({ error: 'Failed to link payment order.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      mode: 'direct',
      orderId: order.id,
      orderIds: [order.id],
      razorpayOrderId: razorpayOrder.id,
      subtotal: pricing.taxableAmount,
      gstRate: pricing.gstRate,
      gstAmount: pricing.gstAmount,
      amount: pricing.totalAmount,
      amountInPaise,
      currency: 'INR',
      keyId,
    });
  } catch (error: any) {
    console.error('[payments/create-order] error:', error);
    const safeMsg =
      typeof error?.message === 'string' && error.message.trim()
        ? error.message.replace(/secret|key_secret|service_role/gi, '[redacted]').slice(0, 180)
        : 'Internal server error';
    return NextResponse.json({ error: safeMsg }, { status: 500 });
  }
}
