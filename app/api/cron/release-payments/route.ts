import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { awardOrderCompletionReward } from '@/lib/rewards';
import { emitOrderNotifications } from '@/lib/notifications';

export async function GET(_request: NextRequest) {
  const supabase = createServiceClient();

  try {
    const now = new Date().toISOString();

    const { data: expiredOrders, error: findError } = await supabase
      .from('orders')
      .select('id, buyer_id, seller_id, total_amount, status, product:products(name)')
      .in('status', ['inspection', 'inspection_pending', 'INSPECTION_PENDING', 'otp_confirmed', 'OTP_CONFIRMED'])
      .lt('inspection_deadline', now);

    if (findError) throw findError;

    if (!expiredOrders || expiredOrders.length === 0) {
      return NextResponse.json({ message: 'No expired inspections found' });
    }

    const releasedIds: string[] = [];

    for (const order of expiredOrders) {
      const { error: updErr } = await supabase
        .from('orders')
        .update({
          status: 'completed',
          updated_at: now,
        })
        .eq('id', order.id);

      if (updErr) continue;

      releasedIds.push(order.id);

      const reward = await awardOrderCompletionReward(
        {
          id: order.id,
          seller_id: order.seller_id,
          buyer_id: order.buyer_id,
          status: 'completed',
        },
        supabase
      );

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
        supabase
      );
    }

    return NextResponse.json({
      success: true,
      message: `Auto-released ${releasedIds.length} orders`,
      ids: releasedIds,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
