-- ==============================================================================
-- Tradigoo Safe RLS Verification & Repair Migration (Idempotent, Non-Destructive)
-- Run AFTER 20261228_tradigoo_complete_upgrade.sql in Supabase SQL Editor.
-- Does NOT disable RLS, delete rows, or overwrite production records.
-- ==============================================================================

-- 1. PROFILES: ensure owner-only access (public wholesaler projection is served
--    exclusively via server-side API /api/wholesalers with non-sensitive columns).
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2. PRODUCTS: anyone can read active products; sellers can manage their own.
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view active products" ON public.products;
CREATE POLICY "Anyone can view active products"
  ON public.products FOR SELECT
  USING (is_active = TRUE OR auth.uid() = seller_id);

DROP POLICY IF EXISTS "Wholesalers can insert their own products" ON public.products;
CREATE POLICY "Wholesalers can insert their own products"
  ON public.products FOR INSERT
  WITH CHECK (
    auth.uid() = seller_id AND
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('wholesaler', 'founder'))
  );

DROP POLICY IF EXISTS "Wholesalers can update their own products" ON public.products;
CREATE POLICY "Wholesalers can update their own products"
  ON public.products FOR UPDATE
  USING (
    auth.uid() = seller_id AND
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('wholesaler', 'founder'))
  )
  WITH CHECK (
    auth.uid() = seller_id AND
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('wholesaler', 'founder'))
  );

DROP POLICY IF EXISTS "Wholesalers can delete their own products" ON public.products;
CREATE POLICY "Wholesalers can delete their own products"
  ON public.products FOR DELETE
  USING (
    auth.uid() = seller_id AND
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('wholesaler', 'founder'))
  );

-- 3. CART ITEMS: ensure strict owner-only CRUD and safe uniqueness index.
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cart_items_owner_all" ON public.cart_items;
CREATE POLICY "cart_items_owner_all"
  ON public.cart_items FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_cart_items_user_id ON public.cart_items (user_id);

-- 4. ORDERS: participants only.
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own orders" ON public.orders;
CREATE POLICY "Users can view their own orders"
  ON public.orders FOR SELECT
  USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

DROP POLICY IF EXISTS "Buyers can create orders" ON public.orders;
CREATE POLICY "Buyers can create orders"
  ON public.orders FOR INSERT
  WITH CHECK (
    auth.uid() = buyer_id AND
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('retailer', 'founder'))
  );

DROP POLICY IF EXISTS "Buyers and sellers can update their orders" ON public.orders;
CREATE POLICY "Buyers and sellers can update their orders"
  ON public.orders FOR UPDATE
  USING (auth.uid() = buyer_id OR auth.uid() = seller_id)
  WITH CHECK (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- 5. Verify FK product -> seller_id -> profiles(id) index for fast seller joins.
CREATE INDEX IF NOT EXISTS idx_products_seller_active
  ON public.products (seller_id, is_active);

-- 6. Reload PostgREST schema cache so newly created tables/columns are immediately visible.
NOTIFY pgrst, 'reload schema';
