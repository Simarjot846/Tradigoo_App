import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = createServiceClient();
    const now = new Date().toISOString();

    const { error } = await admin
      .from('notifications')
      .update({
        is_read: true,
        read_at: now,
      })
      .eq('recipient_id', session.userId)
      .eq('is_read', false);

    if (error) {
      const missingTable =
        error.code === '42P01' || String(error.message || '').toLowerCase().includes('does not exist');
      if (missingTable) {
        return NextResponse.json({ success: true, migrationPending: true });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      markedAt: now,
    });
  } catch (err: any) {
    console.error('[notifications mark-all-read POST] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to mark notifications as read' },
      { status: 500 }
    );
  }
}
