import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';

export const dynamic = 'force-dynamic';

export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: 'Invalid notification ID' }, { status: 400 });
    }

    const admin = createServiceClient();
    const now = new Date().toISOString();

    const { data, error } = await admin
      .from('notifications')
      .update({
        is_read: true,
        read_at: now,
      })
      .eq('id', id)
      .eq('recipient_id', session.userId)
      .select('id, is_read, read_at')
      .maybeSingle();

    if (error) {
      const missingTable =
        error.code === '42P01' || String(error.message || '').toLowerCase().includes('does not exist');
      if (missingTable) {
        return NextResponse.json({ success: true, migrationPending: true });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: 'Notification not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      notification: data,
    });
  } catch (err: any) {
    console.error('[notifications read PATCH] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to update notification' },
      { status: 500 }
    );
  }
}
