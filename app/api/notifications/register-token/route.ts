import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const platform =
      typeof body?.platform === 'string' && ['android', 'ios', 'web'].includes(body.platform)
        ? body.platform
        : 'android';

    if (!token || token.length < 10 || token.length > 4096) {
      return NextResponse.json({ error: 'A valid FCM token is required.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const admin = createServiceClient();

    let storedInTable = false;
    let storedInProfile = false;

    const { error: tokenTableErr } = await admin
      .from('fcm_tokens')
      .upsert(
        {
          user_id: session.userId,
          token,
          platform,
          updated_at: now,
        },
        { onConflict: 'token' }
      );

    if (!tokenTableErr) {
      storedInTable = true;
    }

    const { error: profileErr } = await admin
      .from('profiles')
      .update({
        fcm_token: token,
        updated_at: now,
      })
      .eq('id', session.userId);

    if (!profileErr) {
      storedInProfile = true;
    }

    if (!storedInTable && !storedInProfile) {
      return NextResponse.json(
        {
          error: 'Could not persist notification token. Run database migration if needed.',
          migrationPending: true,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Notification device token registered.',
      registeredAt: now,
      platform,
      pushConfigured: Boolean(process.env.FCM_SERVER_KEY),
    });
  } catch (error: any) {
    console.error('[register-token POST] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to register FCM token' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const admin = createServiceClient();

    if (token) {
      await admin
        .from('fcm_tokens')
        .delete()
        .eq('user_id', session.userId)
        .eq('token', token);

      const { data: profile } = await admin
        .from('profiles')
        .select('fcm_token')
        .eq('id', session.userId)
        .maybeSingle();

      if (profile?.fcm_token === token) {
        await admin
          .from('profiles')
          .update({ fcm_token: null, updated_at: new Date().toISOString() })
          .eq('id', session.userId);
      }
    } else {
      await admin
        .from('fcm_tokens')
        .delete()
        .eq('user_id', session.userId);

      await admin
        .from('profiles')
        .update({ fcm_token: null, updated_at: new Date().toISOString() })
        .eq('id', session.userId);
    }

    return NextResponse.json({
      success: true,
      message: 'Notification device token removed.',
    });
  } catch (error: any) {
    console.error('[register-token DELETE] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to deregister FCM token' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'online',
    service: 'Tradigoo Notification Dispatcher',
    pushConfigured: Boolean(process.env.FCM_SERVER_KEY),
    supportedChannels: ['channel_orders', 'channel_marketplace'],
  });
}
