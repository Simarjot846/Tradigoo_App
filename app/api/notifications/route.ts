import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawLimit = Number(searchParams.get('limit') || '30');
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, Math.floor(rawLimit)), 100) : 30;
    const unreadOnly = searchParams.get('unreadOnly') === 'true';

    const admin = createServiceClient();

    let query = admin
      .from('notifications')
      .select('id, type, title, message, entity_type, entity_id, is_read, read_at, created_at')
      .eq('recipient_id', session.userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (unreadOnly) {
      query = query.eq('is_read', false);
    }

    const [listRes, countRes] = await Promise.all([
      query,
      admin
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', session.userId)
        .eq('is_read', false),
    ]);

    const missingTable =
      listRes.error?.code === '42P01' ||
      String(listRes.error?.message || '').toLowerCase().includes('does not exist') ||
      countRes.error?.code === '42P01';

    if (missingTable) {
      return NextResponse.json({
        notifications: [],
        unreadCount: 0,
        migrationPending: true,
      });
    }

    if (listRes.error) {
      return NextResponse.json({ error: listRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      notifications: Array.isArray(listRes.data) ? listRes.data : [],
      unreadCount: typeof countRes.count === 'number' ? countRes.count : 0,
      migrationPending: false,
    });
  } catch (err: any) {
    console.error('[notifications GET] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to load notifications' },
      { status: 500 }
    );
  }
}
