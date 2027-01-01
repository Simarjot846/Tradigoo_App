import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { calculateItemPricing } from '@/lib/tax';
import { emitOrderNotifications, createNotification } from '@/lib/notifications';

const MAX_ORDER_QTY = 1_000_000;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { seller_id, product_id, quantity, payment_mode } = body;

    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    const buyer_id = session.userId;
    const supabase = createServiceClient();

    const isProductUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(product_id || '');
    if (!isProductUuid) {
      return NextResponse.json({ error: 'Valid product_id is required.' }, { status: 400 });
    }

    let prodRes = await supabase
      .from('products')
      .select('id, name, category, base_price, min_order_quantity, stock_quantity, low_stock_threshold, seller_id, is_active')
      .eq('id', product_id)
      .maybeSingle();

    if (prodRes.error && String(prodRes.error.message || '').toLowerCase().includes('stock_quantity')) {
      prodRes = await supabase
        .from('products')
        .select('id, name, category, base_price, min_order_quantity, seller_id, is_active')
        .eq('id', product_id)
        .maybeSingle() as any;
    }

    const product = prodRes.data as any;
    if (prodRes.error || !product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }
    if (!product.is_active) {
      return NextResponse.json({ error: 'This product is currently unavailable.' }, { status: 400 });
    }
    if (product.seller_id === buyer_id) {
      return NextResponse.json({ error: 'You cannot place an order for your own product.' }, { status: 400 });
    }

    const qty = Math.floor(Number(quantity) || 0);
    const moq = Math.max(1, Number(product.min_order_quantity || 1));
    if (qty < moq || qty > MAX_ORDER_QTY) {
      return NextResponse.json(
        { error: `Quantity must be between ${moq} and ${MAX_ORDER_QTY.toLocaleString('en-IN')}.` },
        { status: 400 }
      );
    }

    const hasStockCol = typeof product.stock_quantity === 'number' && Number.isFinite(product.stock_quantity);
    if (hasStockCol && qty > product.stock_quantity) {
      return NextResponse.json(
        { error: `Only ${product.stock_quantity} unit(s) available in stock.` },
        { status: 400 }
      );
    }

    const pricing = calculateItemPricing(Number(product.base_price), qty, product.category);
    if (!Number.isFinite(pricing.totalAmount) || pricing.totalAmount <= 0) {
      return NextResponse.json(
        { error: 'Calculated order total must be greater than ₹0.' },
        { status: 400 }
      );
    }
    const resolvedSellerId = product.seller_id || seller_id;
    const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
    // Never mark an order as paid/in_escrow inside /api/order/create.
    // Verified escrow transitions happen exclusively in /api/payments/verify or webhook.
    const initialStatus = 'payment_pending';

    const { data: order, error } = await supabase
      .from('orders')
      .insert({
        buyer_id,
        seller_id: resolvedSellerId,
        product_id: product.id,
        quantity: qty,
        unit_price: Number(product.base_price),
        total_amount: pricing.totalAmount,
        status: initialStatus,
        otp: generatedOtp,
        otp_verified: false,
      })
      .select()
      .single();

    if (error) {
      console.error('Server-side Order Create Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (hasStockCol) {
      const nextStock = Math.max(0, Math.floor(product.stock_quantity) - qty);
      await supabase
        .from('products')
        .update({ stock_quantity: nextStock, updated_at: new Date().toISOString() })
        .eq('id', product.id);

      const threshold = Number(product.low_stock_threshold ?? 10);
      if (nextStock <= threshold) {
        await createNotification(
          {
            recipientId: resolvedSellerId,
            recipientRole: 'wholesaler',
            type: 'low_stock',
            title: `Low Stock Alert: ${product.name}`,
            message: `Only ${nextStock} unit(s) remain in stock after Order #${String(order.id).slice(0, 8).toUpperCase()}.`,
            entityType: 'product',
            entityId: product.id,
            dedupeKey: `low_stock:${product.id}:${nextStock}`,
          },
          supabase
        );
      }
    }

    await emitOrderNotifications(
      'placed',
      {
        id: order.id,
        buyer_id,
        seller_id: resolvedSellerId,
        total_amount: pricing.totalAmount,
        product_name: product.name,
      },
      undefined,
      supabase
    );

    return NextResponse.json(order);
  } catch (error: any) {
    console.error('Order Create API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
