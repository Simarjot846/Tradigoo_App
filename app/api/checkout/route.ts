import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { calculateItemPricing } from '@/lib/tax';
import { emitOrderNotifications, createNotification } from '@/lib/notifications';
import { NextResponse } from 'next/server';

export async function POST() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = { id: session.userId };
  const admin = createServiceClient();

  // Prevent rapid duplicate checkout clicks within 4 seconds
  const fourSecondsAgo = new Date(Date.now() - 4000).toISOString();
  const { data: recentOrders } = await admin
    .from('orders')
    .select('id')
    .eq('buyer_id', user.id)
    .gte('created_at', fourSecondsAgo)
    .limit(1);

  if (recentOrders && recentOrders.length > 0) {
    return NextResponse.json(
      { error: 'Your order is already being processed. Please check My Orders.' },
      { status: 409 }
    );
  }

  let cartRes = await admin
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
        low_stock_threshold,
        is_active,
        seller_id
      )
    `)
    .eq('user_id', user.id);

  if (cartRes.error && String(cartRes.error.message || '').toLowerCase().includes('stock_quantity')) {
    cartRes = await admin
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
          is_active,
          seller_id
        )
      `)
      .eq('user_id', user.id) as any;
  }

  const cartItems = (cartRes.data || []) as any[];
  if (cartRes.error || cartItems.length === 0) {
    return NextResponse.json({ error: 'Your cart is empty.' }, { status: 400 });
  }

  // Validate every item before creating any order
  const orphanedIds: string[] = [];
  for (const item of cartItems) {
    if (!item.product) {
      orphanedIds.push(item.id);
      continue;
    }
    if (!item.product.is_active) {
      return NextResponse.json(
        { error: `"${item.product.name}" is no longer available. Please remove it from your cart.` },
        { status: 400 }
      );
    }
    if (item.product.seller_id === user.id) {
      return NextResponse.json(
        { error: `You cannot purchase your own listing ("${item.product.name}").` },
        { status: 400 }
      );
    }
    const moq = Math.max(1, Number(item.product.min_order_quantity || 1));
    const qty = Math.floor(Number(item.quantity || 0));
    if (qty < moq) {
      return NextResponse.json(
        { error: `"${item.product.name}" requires a minimum order quantity of ${moq}.` },
        { status: 400 }
      );
    }
    const hasStockCol = typeof item.product.stock_quantity === 'number' && Number.isFinite(item.product.stock_quantity);
    if (hasStockCol && qty > item.product.stock_quantity) {
      return NextResponse.json(
        { error: `Only ${item.product.stock_quantity} unit(s) of "${item.product.name}" left in stock.` },
        { status: 400 }
      );
    }
  }

  if (orphanedIds.length > 0) {
    await admin.from('cart_items').delete().in('id', orphanedIds).eq('user_id', user.id);
  }

  const validItems = cartItems.filter((it) => Boolean(it.product));
  if (validItems.length === 0) {
    return NextResponse.json({ error: 'No valid products remain in your cart.' }, { status: 400 });
  }

  const createdOrderIds: string[] = [];
  const succeededCartItemIds: string[] = [];
  const failedItems: Array<{ productName: string; reason: string }> = [];

  // Always persist new orders as payment_pending until Razorpay signature/webhook is verified.
  // Never mark unpaid orders as payment_in_escrow inside /api/checkout.
  const initialOrderStatus = 'payment_pending';

  for (const item of validItems) {
    const qty = Math.floor(Number(item.quantity));
    const unitPrice = Number(item.product.base_price);
    const pricing = calculateItemPricing(unitPrice, qty, item.product.category);
    if (!Number.isFinite(pricing.totalAmount) || pricing.totalAmount <= 0) {
      failedItems.push({
        productName: item.product.name,
        reason: 'Calculated total must be greater than ₹0',
      });
      continue;
    }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const { data: order, error: orderError } = await admin
      .from('orders')
      .insert({
        buyer_id: user.id,
        seller_id: item.product.seller_id,
        product_id: item.product.id,
        quantity: qty,
        unit_price: unitPrice,
        total_amount: pricing.totalAmount,
        status: initialOrderStatus,
        otp,
        otp_verified: false,
      })
      .select('id')
      .single();

    if (orderError || !order?.id) {
      console.error('Checkout order creation error for item', item.id, orderError);
      failedItems.push({
        productName: item.product.name,
        reason: orderError?.message || 'Insert failed',
      });
      continue;
    }

    createdOrderIds.push(order.id);
    succeededCartItemIds.push(item.id);

    // Decrement product stock best-effort & alert seller if stock drops low
    if (typeof item.product.stock_quantity === 'number' && Number.isFinite(item.product.stock_quantity)) {
      const nextStock = Math.max(0, Math.floor(item.product.stock_quantity) - qty);
      await admin
        .from('products')
        .update({ stock_quantity: nextStock, updated_at: new Date().toISOString() })
        .eq('id', item.product.id);

      const threshold = Number(item.product.low_stock_threshold ?? 10);
      if (nextStock <= threshold) {
        await createNotification(
          {
            recipientId: item.product.seller_id,
            recipientRole: 'wholesaler',
            type: 'low_stock',
            title: `Low Stock Alert: ${item.product.name}`,
            message: `Only ${nextStock} unit(s) remain in inventory after Order #${order.id.slice(0, 8).toUpperCase()}.`,
            entityType: 'product',
            entityId: item.product.id,
            dedupeKey: `low_stock:${item.product.id}:${nextStock}`,
          },
          admin
        );
      }
    }

    // Emit idempotent notifications for buyer and wholesaler
    await emitOrderNotifications(
      'placed',
      {
        id: order.id,
        buyer_id: user.id,
        seller_id: item.product.seller_id,
        total_amount: pricing.totalAmount,
        product_name: item.product.name,
      },
      undefined,
      admin
    );
  }

  // Delete ONLY cart items whose orders were actually created
  if (succeededCartItemIds.length > 0) {
    await admin
      .from('cart_items')
      .delete()
      .in('id', succeededCartItemIds)
      .eq('user_id', user.id);

    return NextResponse.json({
      success: true,
      orderIds: createdOrderIds,
      partial: failedItems.length > 0,
      failedItems,
    });
  }

  return NextResponse.json(
    {
      error: 'Failed to place orders. Your cart items have been preserved.',
      failedItems,
    },
    { status: 500 }
  );
}
