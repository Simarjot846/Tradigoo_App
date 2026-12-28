import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { normalizeOrderState, validateTransition } from '@/lib/order-state-machine';
import { confirmOrderQuality } from '@/lib/quality-confirm';
import { emitOrderNotifications } from '@/lib/notifications';
import { OrderStatus } from '@/lib/supabase';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: orderId } = await params;

  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { status: rawStatus } = await request.json();
    if (!rawStatus || typeof rawStatus !== 'string') {
      return NextResponse.json({ error: 'Target status is required.' }, { status: 400 });
    }

    const normalizedTarget = normalizeOrderState(rawStatus);

    // Route all completion / quality confirmations through the unified idempotent handler
    if (normalizedTarget === 'completed') {
      const outcome = await confirmOrderQuality(orderId, session.userId, session.role);
      return NextResponse.json(outcome.body, { status: outcome.httpStatus });
    }

    const admin = createServiceClient();
    const { data: order, error: orderError } = await admin
      .from('orders')
      .select('*, product:products(name)')
      .eq('id', orderId)
      .maybeSingle();

    if (orderError || !order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const isBuyer = order.buyer_id === session.userId;
    const isSeller = order.seller_id === session.userId;
    const isOpsOrFounder = session.role === 'employee' || session.role === 'founder';

    if (!isBuyer && !isSeller && !isOpsOrFounder) {
      return NextResponse.json({ error: 'Forbidden. You cannot modify this order.' }, { status: 403 });
    }

    if (!isOpsOrFounder) {
      if ((normalizedTarget === 'shipped' || normalizedTarget === 'courier_verified') && !isSeller) {
        return NextResponse.json({ error: 'Only the seller can mark an order as shipped.' }, { status: 403 });
      }
      if (normalizedTarget === 'refunded') {
        return NextResponse.json({ error: 'Only operations staff or founder can issue a refund.' }, { status: 403 });
      }
    }

    if (!validateTransition(order.status as OrderStatus, normalizedTarget as OrderStatus)) {
      return NextResponse.json(
        { error: `Invalid status transition from ${order.status} to ${rawStatus}` },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const baseUpdates: Record<string, any> = {
      status: normalizedTarget,
      updated_at: nowIso,
    };

    const extendedUpdates: Record<string, any> = { ...baseUpdates };
    if (normalizedTarget === 'shipped' && !order.shipped_at) {
      extendedUpdates.shipped_at = nowIso;
    }
    if (normalizedTarget === 'delivered' && !order.delivered_at) {
      extendedUpdates.delivered_at = nowIso;
    }
    if (normalizedTarget === 'inspection') {
      const deadline = new Date(Date.now() + 24 * 60 * 60 * 1000);
      extendedUpdates.inspection_deadline = deadline.toISOString();
      baseUpdates.inspection_deadline = deadline.toISOString();
    }

    let updateRes = await admin
      .from('orders')
      .update(extendedUpdates)
      .eq('id', orderId)
      .select()
      .single();

    if (updateRes.error) {
      const msg = String(updateRes.error.message || '').toLowerCase();
      if (msg.includes('shipped_at') || msg.includes('delivered_at')) {
        updateRes = await admin
          .from('orders')
          .update(baseUpdates)
          .eq('id', orderId)
          .select()
          .single();
      }
    }

    if (updateRes.error) throw updateRes.error;

    if (normalizedTarget === 'shipped' || normalizedTarget === 'delivered' || normalizedTarget === 'cancelled') {
      await emitOrderNotifications(
        normalizedTarget,
        {
          id: order.id,
          buyer_id: order.buyer_id,
          seller_id: order.seller_id,
          total_amount: order.total_amount,
          product_name: (order as any)?.product?.name || null,
        },
        undefined,
        admin
      );
    }

    return NextResponse.json({
      success: true,
      status: normalizedTarget,
      order: updateRes.data,
    });
  } catch (error: any) {
    console.error('Order status update error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update status' }, { status: 500 });
  }
}
