import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { confirmOrderQuality } from '@/lib/quality-confirm';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const outcome = await confirmOrderQuality(id, session.userId, session.role);
    return NextResponse.json(outcome.body, { status: outcome.httpStatus });
  } catch (error: any) {
    console.error('Capture payment error:', error);
    return NextResponse.json(
      { error: error?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
