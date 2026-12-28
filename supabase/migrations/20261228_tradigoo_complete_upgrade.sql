-- Tradigoo Complete Marketplace Upgrade Migration
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.
-- All statements are idempotent (IF NOT EXISTS / safe column additions).

-- ---------------------------------------------------------------------------
-- 1. PRODUCTS: stock tracking, optional structured specs/variants
-- ---------------------------------------------------------------------------
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS stock_quantity INTEGER NOT NULL DEFAULT 100 CHECK (stock_quantity >= 0),
  ADD COLUMN IF NOT EXISTS low_stock_threshold INTEGER NOT NULL DEFAULT 10 CHECK (low_stock_threshold >= 0),
  ADD COLUMN IF NOT EXISTS specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS variants JSONB NOT NULL DEFAULT '[]'::jsonb;

-- ---------------------------------------------------------------------------
-- 2. PRODUCT MEDIA: multiple images & videos per product
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_media_product_order
  ON public.product_media (product_id, is_primary DESC, display_order ASC);

ALTER TABLE public.product_media ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "product_media_public_read" ON public.product_media;
CREATE POLICY "product_media_public_read"
  ON public.product_media FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "product_media_owner_write" ON public.product_media;
CREATE POLICY "product_media_owner_write"
  ON public.product_media FOR ALL
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- 3. CART ITEMS: strict quantity check & uniqueness per user/product
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cart_items_quantity_positive'
  ) THEN
    ALTER TABLE public.cart_items
      ADD CONSTRAINT cart_items_quantity_positive CHECK (quantity > 0);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cart_items_user_product_unique'
  ) THEN
    ALTER TABLE public.cart_items
      ADD CONSTRAINT cart_items_user_product_unique UNIQUE (user_id, product_id);
  END IF;
END $$;

ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cart_items_owner_all" ON public.cart_items;
CREATE POLICY "cart_items_owner_all"
  ON public.cart_items FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 4. ORDERS: lifecycle timestamps, settlement tracking & flexible status check
-- ---------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS quality_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS escrow_release_status TEXT DEFAULT 'held';

-- Ensure both legacy UPPERCASE and normalized lowercase statuses are accepted
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check CHECK (
    LOWER(status) IN (
      'order_created',
      'payment_pending',
      'payment_held',
      'payment_in_escrow',
      'shipped',
      'courier_verified',
      'delivered',
      'otp_confirmed',
      'inspection',
      'inspection_pending',
      'payment_released',
      'completed',
      'disputed',
      'cancelled',
      'refunded'
    )
  );

-- ---------------------------------------------------------------------------
-- 5. TRUST SCORE REWARDS: idempotent +50 points per completed order ledger
-- ---------------------------------------------------------------------------
-- Recipient rule:
-- On verified order completion, the platform awards EXACTLY +50 credibility points
-- to the wholesaler (seller_id) fulfilling the order. Idempotency is enforced via
-- UNIQUE (order_id, user_id), guaranteeing retries or concurrent calls never double-award.
CREATE TABLE IF NOT EXISTS public.trust_score_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'wholesaler',
  points INTEGER NOT NULL CHECK (points = 50),
  reason TEXT NOT NULL DEFAULT 'order_completed',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT trust_score_rewards_order_user_unique UNIQUE (order_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_trust_score_rewards_user
  ON public.trust_score_rewards (user_id, created_at DESC);

ALTER TABLE public.trust_score_rewards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "trust_score_rewards_owner_read" ON public.trust_score_rewards;
CREATE POLICY "trust_score_rewards_owner_read"
  ON public.trust_score_rewards FOR SELECT
  USING (auth.uid() = user_id);

-- No client INSERT/UPDATE/DELETE policy: writes allowed ONLY via server service role.

-- ---------------------------------------------------------------------------
-- 6. NOTIFICATIONS, PREFERENCES & FCM DEVICE TOKENS
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS fcm_token TEXT,
  ADD COLUMN IF NOT EXISTS notification_preferences JSONB NOT NULL DEFAULT '{
    "order_updates": true,
    "dispatch_alerts": true,
    "quality_and_escrow": true,
    "disputes": true,
    "inventory_alerts": true,
    "push_enabled": true
  }'::jsonb;

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_role TEXT,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  dedupe_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created
  ON public.notifications (recipient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON public.notifications (recipient_id, is_read)
  WHERE is_read = FALSE;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_owner_select" ON public.notifications;
CREATE POLICY "notifications_owner_select"
  ON public.notifications FOR SELECT
  USING (auth.uid() = recipient_id);

DROP POLICY IF EXISTS "notifications_owner_update" ON public.notifications;
CREATE POLICY "notifications_owner_update"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = recipient_id)
  WITH CHECK (auth.uid() = recipient_id);

-- Device token registry for Android FCM push delivery
CREATE TABLE IF NOT EXISTS public.fcm_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL DEFAULT 'android',
  device_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fcm_tokens_user ON public.fcm_tokens (user_id);

ALTER TABLE public.fcm_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fcm_tokens_owner_all" ON public.fcm_tokens;
CREATE POLICY "fcm_tokens_owner_all"
  ON public.fcm_tokens FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 7. RAG KNOWLEDGE BASE CHUNKS (pgvector optional — works with/without vector)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rag_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_id TEXT NOT NULL,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  section TEXT,
  category TEXT NOT NULL DEFAULT 'policy',
  access_level TEXT NOT NULL DEFAULT 'public',
  content TEXT NOT NULL,
  token_count INTEGER NOT NULL DEFAULT 0,
  embedding_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rag_chunks_source ON public.rag_chunks (source);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_access ON public.rag_chunks (access_level);

ALTER TABLE public.rag_chunks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rag_chunks_public_read" ON public.rag_chunks;
CREATE POLICY "rag_chunks_public_read"
  ON public.rag_chunks FOR SELECT
  USING (access_level = 'public');

-- ---------------------------------------------------------------------------
-- 8. STORAGE BUCKETS (create manually in Dashboard if permissions restrict SQL)
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  TRUE,
  26214400, -- 25 MB (supports product videos + images)
  ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm', 'video/quicktime'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = TRUE,
  file_size_limit = 26214400,
  allowed_mime_types = ARRAY[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/webm', 'video/quicktime'
  ];

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  TRUE,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = TRUE,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];
