import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NotificationPreferences,
} from '@/lib/notifications';

export const dynamic = 'force-dynamic';

const ALLOWED_KEYS: Array<keyof NotificationPreferences> = [
  'order_updates',
  'dispatch_alerts',
  'quality_and_escrow',
  'disputes',
  'inventory_alerts',
  'push_enabled',
];

function sanitizePreferences(raw: unknown): NotificationPreferences {
  const result: NotificationPreferences = { ...DEFAULT_NOTIFICATION_PREFERENCES };
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const key of ALLOWED_KEYS) {
      if (typeof obj[key] === 'boolean') {
        result[key] = obj[key] as boolean;
      }
    }
  }
  return result;
}

export async function GET() {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = createServiceClient();
    const { data, error } = await admin
      .from('profiles')
      .select('notification_preferences')
      .eq('id', session.userId)
      .maybeSingle();

    if (error) {
      const missingCol =
        error.code === '42703' ||
        error.code === 'PGRST204' ||
        String(error.message || '').toLowerCase().includes('column');
      if (missingCol) {
        return NextResponse.json({
          preferences: { ...DEFAULT_NOTIFICATION_PREFERENCES },
          migrationPending: true,
        });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      preferences: sanitizePreferences(data?.notification_preferences),
      migrationPending: false,
    });
  } catch (err: any) {
    console.error('[notification preferences GET] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to load preferences' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const incoming = body?.preferences && typeof body.preferences === 'object' ? body.preferences : body;

    const admin = createServiceClient();
    const { data: existing } = await admin
      .from('profiles')
      .select('notification_preferences')
      .eq('id', session.userId)
      .maybeSingle();

    const merged = sanitizePreferences(existing?.notification_preferences);
    for (const key of ALLOWED_KEYS) {
      if (typeof incoming?.[key] === 'boolean') {
        merged[key] = incoming[key];
      }
    }

    const { error } = await admin
      .from('profiles')
      .update({
        notification_preferences: merged,
        updated_at: new Date().toISOString(),
      })
      .eq('id', session.userId);

    if (error) {
      const missingCol =
        error.code === '42703' ||
        error.code === 'PGRST204' ||
        String(error.message || '').toLowerCase().includes('column');
      if (missingCol) {
        return NextResponse.json(
          {
            error: 'Run the latest Supabase migration to enable persistent notification preferences.',
            migrationPending: true,
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      preferences: merged,
    });
  } catch (err: any) {
    console.error('[notification preferences PATCH] Error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to save preferences' },
      { status: 500 }
    );
  }
}
