import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { confirmOrderQuality } from '@/lib/quality-confirm';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id: orderId } = await params;
    if (!orderId) {
      return NextResponse.json({ error: 'Order ID is required.' }, { status: 400 });
    }

    const outcome = await confirmOrderQuality(orderId, session.userId, session.role);
    return NextResponse.json(outcome.body, { status: outcome.httpStatus });
  } catch (err: any) {
    console.error('[ConfirmQuality Route] Unexpected error:', err);
    return NextResponse.json(
      { error: err?.message || 'Unable to confirm quality right now.' },
      { status: 500 }
    );
  }
}
