import { createServiceClient } from '@/lib/supabase-server';

export type NotificationType =
  | 'order_placed'
  | 'new_order'
  | 'order_shipped'
  | 'order_delivered'
  | 'otp_verified'
  | 'quality_confirmed'
  | 'order_completed'
  | 'reward_awarded'
  | 'dispute_raised'
  | 'order_cancelled'
  | 'low_stock'
  | 'system';

export interface NotificationPreferences {
  order_updates: boolean;
  dispatch_alerts: boolean;
  quality_and_escrow: boolean;
  disputes: boolean;
  inventory_alerts: boolean;
  push_enabled: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  order_updates: true,
  dispatch_alerts: true,
  quality_and_escrow: true,
  disputes: true,
  inventory_alerts: true,
  push_enabled: true,
};

export interface CreateNotificationInput {
  recipientId: string;
  recipientRole?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: 'order' | 'product' | 'dispute' | 'profile' | 'system';
  entityId?: string | null;
  dedupeKey?: string;
}

function preferenceKeyForType(type: NotificationType): keyof NotificationPreferences | null {
  switch (type) {
    case 'order_placed':
    case 'new_order':
    case 'order_cancelled':
      return 'order_updates';
    case 'order_shipped':
    case 'order_delivered':
    case 'otp_verified':
      return 'dispatch_alerts';
    case 'quality_confirmed':
    case 'order_completed':
    case 'reward_awarded':
      return 'quality_and_escrow';
    case 'dispute_raised':
      return 'disputes';
    case 'low_stock':
      return 'inventory_alerts';
    default:
      return null;
  }
}

export async function createNotification(
  input: CreateNotificationInput,
  adminClient?: ReturnType<typeof createServiceClient>
): Promise<{ created: boolean; pushSent: boolean; reason?: string }> {
  if (!input.recipientId || !input.title || !input.message) {
    return { created: false, pushSent: false, reason: 'Invalid notification payload' };
  }

  const admin = adminClient || createServiceClient();

  try {
    // Respect recipient notification preferences when present
    let prefs: NotificationPreferences = { ...DEFAULT_NOTIFICATION_PREFERENCES };
    const { data: profile } = await admin
      .from('profiles')
      .select('notification_preferences, fcm_token')
      .eq('id', input.recipientId)
      .maybeSingle();

    if (profile?.notification_preferences && typeof profile.notification_preferences === 'object') {
      prefs = { ...DEFAULT_NOTIFICATION_PREFERENCES, ...profile.notification_preferences };
    }

    const prefKey = preferenceKeyForType(input.type);
    if (prefKey && prefs[prefKey] === false) {
      return { created: false, pushSent: false, reason: 'Muted by user preference' };
    }

    const { error: insertErr } = await admin.from('notifications').insert({
      recipient_id: input.recipientId,
      recipient_role: input.recipientRole || null,
      type: input.type,
      title: input.title,
      message: input.message,
      entity_type: input.entityType || null,
      entity_id: input.entityId || null,
      is_read: false,
      dedupe_key: input.dedupeKey || null,
    });

    if (insertErr) {
      const code = (insertErr as any).code || '';
      const msg = String(insertErr.message || '').toLowerCase();
      if (code === '23505' || msg.includes('duplicate') || msg.includes('unique')) {
        return { created: false, pushSent: false, reason: 'duplicate_dedupe_key' };
      }
      if (code === '42P01' || msg.includes('does not exist')) {
        console.warn('[Notifications] notifications table not yet migrated in Supabase.');
        return { created: false, pushSent: false, reason: 'table_missing' };
      }
      console.error('[Notifications] insert error:', insertErr);
      return { created: false, pushSent: false, reason: insertErr.message };
    }

    // Attempt optional legacy FCM dispatch only if FCM_SERVER_KEY is configured
    let pushSent = false;
    if (prefs.push_enabled && process.env.FCM_SERVER_KEY) {
      pushSent = await sendFcmPushIfConfigured(
        admin,
        input.recipientId,
        profile?.fcm_token || null,
        input
      );
    }

    return { created: true, pushSent };
  } catch (err: any) {
    console.error('[Notifications] unexpected error:', err?.message || err);
    return { created: false, pushSent: false, reason: err?.message || 'unexpected_error' };
  }
}

async function sendFcmPushIfConfigured(
  admin: ReturnType<typeof createServiceClient>,
  recipientId: string,
  profileToken: string | null,
  input: CreateNotificationInput
): Promise<boolean> {
  const serverKey = process.env.FCM_SERVER_KEY;
  if (!serverKey) return false;

  try {
    const tokens = new Set<string>();
    if (profileToken) tokens.add(profileToken);

    const { data: rows } = await admin
      .from('fcm_tokens')
      .select('token')
      .eq('user_id', recipientId);

    if (Array.isArray(rows)) {
      for (const r of rows) {
        if (r?.token) tokens.add(String(r.token));
      }
    }

    if (tokens.size === 0) return false;

    const res = await fetch('https://fcm.googleapis.com/fcm/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `key=${serverKey}`,
      },
      body: JSON.stringify({
        registration_ids: Array.from(tokens),
        notification: {
          title: input.title,
          body: input.message,
        },
        data: {
          type: input.type,
          entity_type: input.entityType || '',
          entity_id: input.entityId || '',
        },
      }),
    });

    return res.ok;
  } catch {
    return false;
  }
}

export async function emitOrderNotifications(
  event:
    | 'placed'
    | 'shipped'
    | 'delivered'
    | 'otp_verified'
    | 'completed'
    | 'disputed'
    | 'cancelled',
  order: {
    id: string;
    buyer_id: string;
    seller_id: string;
    total_amount?: number | null;
    product_name?: string | null;
  },
  extra?: { rewardAwarded?: boolean; rewardPoints?: number; reason?: string },
  adminClient?: ReturnType<typeof createServiceClient>
) {
  const shortId = String(order.id || '').slice(0, 8).toUpperCase();
  const productLabel = order.product_name ? `"${order.product_name}"` : `Order #${shortId}`;

  switch (event) {
    case 'placed':
      await Promise.all([
        createNotification(
          {
            recipientId: order.buyer_id,
            recipientRole: 'retailer',
            type: 'order_placed',
            title: `Order #${shortId} Placed`,
            message: `Your order for ${productLabel} has been recorded. Track status inside My Orders.`,
            entityType: 'order',
            entityId: order.id,
            dedupeKey: `order:${order.id}:placed:buyer`,
          },
          adminClient
        ),
        createNotification(
          {
            recipientId: order.seller_id,
            recipientRole: 'wholesaler',
            type: 'new_order',
            title: `New Incoming Order #${shortId}`,
            message: `A retailer placed an order for ${productLabel}. Review and prepare dispatch.`,
            entityType: 'order',
            entityId: order.id,
            dedupeKey: `order:${order.id}:placed:seller`,
          },
          adminClient
        ),
      ]);
      break;

    case 'shipped':
      await createNotification(
        {
          recipientId: order.buyer_id,
          recipientRole: 'retailer',
          type: 'order_shipped',
          title: `Order #${shortId} Dispatched`,
          message: `Your shipment for ${productLabel} is on the way. Verify delivery OTP upon arrival.`,
          entityType: 'order',
          entityId: order.id,
          dedupeKey: `order:${order.id}:shipped:buyer`,
        },
        adminClient
      );
      break;

    case 'delivered':
      await createNotification(
        {
          recipientId: order.buyer_id,
          recipientRole: 'retailer',
          type: 'order_delivered',
          title: `Order #${shortId} Delivered`,
          message: `${productLabel} has been delivered. Confirm delivery OTP and inspect goods.`,
          entityType: 'order',
          entityId: order.id,
          dedupeKey: `order:${order.id}:delivered:buyer`,
        },
        adminClient
      );
      break;

    case 'otp_verified':
      await Promise.all([
        createNotification(
          {
            recipientId: order.buyer_id,
            recipientRole: 'retailer',
            type: 'otp_verified',
            title: `Inspection Window Active (#${shortId})`,
            message: `Delivery OTP verified for ${productLabel}. You can confirm quality or raise a dispute within 24 hours.`,
            entityType: 'order',
            entityId: order.id,
            dedupeKey: `order:${order.id}:otp:buyer`,
          },
          adminClient
        ),
        createNotification(
          {
            recipientId: order.seller_id,
            recipientRole: 'wholesaler',
            type: 'otp_verified',
            title: `Delivery OTP Verified (#${shortId})`,
            message: `Buyer confirmed receipt of ${productLabel}. 24-hour inspection window has started.`,
            entityType: 'order',
            entityId: order.id,
            dedupeKey: `order:${order.id}:otp:seller`,
          },
          adminClient
        ),
      ]);
      break;

    case 'completed':
      await Promise.all([
        createNotification(
          {
            recipientId: order.buyer_id,
            recipientRole: 'retailer',
            type: 'quality_confirmed',
            title: `Quality Confirmed (#${shortId})`,
            message: `Thank you for confirming quality for ${productLabel}. This order is now marked completed.`,
            entityType: 'order',
            entityId: order.id,
            dedupeKey: `order:${order.id}:completed:buyer`,
          },
          adminClient
        ),
        createNotification(
          {
            recipientId: order.seller_id,
            recipientRole: 'wholesaler',
            type: extra?.rewardAwarded ? 'reward_awarded' : 'order_completed',
            title: `Order #${shortId} Completed`,
            message: extra?.rewardAwarded
              ? `Buyer confirmed quality for ${productLabel}. +${extra.rewardPoints ?? 50} credibility points awarded.`
              : `Buyer confirmed quality for ${productLabel}. Order settlement recorded.`,
            entityType: 'order',
            entityId: order.id,
            dedupeKey: `order:${order.id}:completed:seller`,
          },
          adminClient
        ),
      ]);
      break;

    case 'disputed':
      await createNotification(
        {
          recipientId: order.seller_id,
          recipientRole: 'wholesaler',
          type: 'dispute_raised',
          title: `Dispute Raised on Order #${shortId}`,
          message: extra?.reason
            ? `A buyer opened a dispute for ${productLabel}: ${extra.reason}`
            : `A buyer opened a dispute for ${productLabel}. Funds remain held pending review.`,
          entityType: 'order',
          entityId: order.id,
          dedupeKey: `order:${order.id}:disputed:seller`,
        },
        adminClient
      );
      break;

    case 'cancelled':
      await Promise.all([
        createNotification(
          {
            recipientId: order.buyer_id,
            recipientRole: 'retailer',
            type: 'order_cancelled',
            title: `Order #${shortId} Cancelled`,
            message: `Order for ${productLabel} has been cancelled.`,
            entityType: 'order',
            entityId: order.id,
            dedupeKey: `order:${order.id}:cancelled:buyer`,
          },
          adminClient
        ),
        createNotification(
          {
            recipientId: order.seller_id,
            recipientRole: 'wholesaler',
            type: 'order_cancelled',
            title: `Order #${shortId} Cancelled`,
            message: `Order for ${productLabel} was cancelled.`,
            entityType: 'order',
            entityId: order.id,
            dedupeKey: `order:${order.id}:cancelled:seller`,
          },
          adminClient
        ),
      ]);
      break;
  }
}
