import { NextResponse } from 'next/server';
import { computeUserCredibility } from '@/lib/rewards';

export const dynamic = 'force-dynamic';

/**
 * Read-only credibility summary endpoint.
 * Strictly follows Tradigoo's reward rule: +50 points per successfully completed order.
 * Does NOT mutate database records on GET and never awards arbitrary bonus points.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params;
    const summary = await computeUserCredibility(userId);

    if (!summary) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    return NextResponse.json({
      userId: summary.userId,
      hasEnoughData: summary.completedOrders > 0,
      score: summary.score,
      totalOrders: summary.totalOrders,
      completedOrders: summary.completedOrders,
      disputedOrders: summary.disputedOrders,
      cancelledOrders: summary.cancelledOrders,
      gstVerified: summary.gstVerified,
      pointsPerCompletedOrder: summary.pointsPerCompletedOrder,
      source: summary.source,
      label: summary.gstVerified ? 'GST Verified' : summary.completedOrders > 0 ? 'Active Partner' : 'New Partner',
      methodology:
        'Credibility points are awarded strictly at +50 points per successfully completed order. Pending, cancelled, rejected, and disputed orders award 0 points.',
    });
  } catch (error: any) {
    console.error('Trust score API error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
