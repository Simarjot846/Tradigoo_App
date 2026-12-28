import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const MAX_ORDER_QTY = 1_000_000;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeStock(product: any): number | null {
  if (typeof product?.stock_quantity === 'number' && Number.isFinite(product.stock_quantity)) {
    return Math.max(0, Math.floor(product.stock_quantity));
  }
  return null;
}

async function fetchValidCart(admin: ReturnType<typeof createServiceClient>, userId: string) {
  // Attempt query including stock_quantity; gracefully fall back if migration hasn't added column yet.
  let query = await admin
    .from('cart_items')
    .select(`
      id,
      product_id,
      quantity,
      created_at,
      updated_at,
      product:products (
        id,
        name,
        category,
        base_price,
        unit,
        min_order_quantity,
        stock_quantity,
        image_url,
        seller_id,
        supplier_count,
        is_active,
        seller:profiles!seller_id (
          id,
          business_name,
          name,
          location,
          gst_verified
        )
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (query.error && String(query.error.message || '').toLowerCase().includes('stock_quantity')) {
    query = await admin
      .from('cart_items')
      .select(`
        id,
        product_id,
        quantity,
        created_at,
        updated_at,
        product:products (
          id,
          name,
          category,
          base_price,
          unit,
          min_order_quantity,
          image_url,
          seller_id,
          supplier_count,
          is_active,
          seller:profiles!seller_id (
            id,
            business_name,
            name,
            location,
            gst_verified
          )
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false }) as any;
  }

  if (query.error) {
    throw query.error;
  }

  const rawItems = Array.isArray(query.data) ? query.data : [];

  // Clean up orphaned cart rows whose referenced product was permanently deleted
  const orphanedIds = rawItems
    .filter((item: any) => !item.product)
    .map((item: any) => item.id);

  if (orphanedIds.length > 0) {
    await admin
      .from('cart_items')
      .delete()
      .in('id', orphanedIds)
      .eq('user_id', userId);
  }

  return rawItems.filter((item: any) => Boolean(item.product));
}

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const admin = createServiceClient();
    const validItems = await fetchValidCart(admin, session.userId);
    return NextResponse.json(validItems);
  } catch (err: any) {
    console.error('[Cart GET] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to load cart' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const productId = typeof body?.product_id === 'string' ? body.product_id.trim() : '';
  const rawQty = Number(body?.quantity);
  const mode: 'add' | 'set' = body?.mode === 'set' ? 'set' : 'add';

  if (!productId || !UUID_REGEX.test(productId) || !Number.isFinite(rawQty) || rawQty <= 0) {
    return NextResponse.json(
      { error: 'Valid product_id and positive quantity are required.' },
      { status: 400 }
    );
  }

  const qty = Math.floor(rawQty);
  if (qty <= 0 || qty > MAX_ORDER_QTY) {
    return NextResponse.json(
      { error: `Quantity must be between 1 and ${MAX_ORDER_QTY.toLocaleString('en-IN')}.` },
      { status: 400 }
    );
  }

  const admin = createServiceClient();

  let prodRes = await admin
    .from('products')
    .select('id, name, seller_id, min_order_quantity, stock_quantity, is_active')
    .eq('id', productId)
    .maybeSingle();

  if (prodRes.error && String(prodRes.error.message || '').toLowerCase().includes('stock_quantity')) {
    prodRes = await admin
      .from('products')
      .select('id, name, seller_id, min_order_quantity, is_active')
      .eq('id', productId)
      .maybeSingle() as any;
  }

  const product = prodRes.data as any;
  if (prodRes.error || !product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }
  if (!product.is_active) {
    return NextResponse.json({ error: 'This product is currently unavailable.' }, { status: 400 });
  }
  if (product.seller_id === session.userId) {
    return NextResponse.json(
      { error: 'You cannot add your own product listing to cart.' },
      { status: 400 }
    );
  }

  const moq = Math.max(1, Number(product.min_order_quantity || 1));
  const stock = normalizeStock(product);

  if (stock !== null && stock === 0) {
    return NextResponse.json({ error: 'This product is currently out of stock.' }, { status: 400 });
  }
  if (stock !== null && stock < moq) {
    return NextResponse.json(
      { error: `Insufficient stock (${stock} left) to meet minimum order quantity (${moq}).` },
      { status: 400 }
    );
  }

  const applyQtyUpdate = async (existing: { id: string; quantity: number }) => {
    const candidateQty = mode === 'set' ? qty : Number(existing.quantity || 0) + qty;
    const finalQty = Math.max(moq, Math.min(candidateQty, MAX_ORDER_QTY));

    if (stock !== null && finalQty > stock) {
      return NextResponse.json(
        {
          error: `Only ${stock} unit(s) of "${product.name}" available (you already have ${existing.quantity} in cart).`,
        },
        { status: 400 }
      );
    }

    const { data: updated, error: updateError } = await admin
      .from('cart_items')
      .update({ quantity: finalQty, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
      .eq('user_id', session.userId)
      .select('id, product_id, quantity')
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    const items = await fetchValidCart(admin, session.userId).catch(() => []);
    return NextResponse.json({
      success: true,
      item: updated,
      cartCount: items.length,
    });
  };

  const { data: existingItem } = await admin
    .from('cart_items')
    .select('id, quantity')
    .eq('user_id', session.userId)
    .eq('product_id', productId)
    .maybeSingle();

  if (existingItem) {
    return applyQtyUpdate(existingItem);
  }

  const initialQty = Math.max(moq, qty);
  if (stock !== null && initialQty > stock) {
    return NextResponse.json(
      { error: `Only ${stock} unit(s) of "${product.name}" are currently in stock.` },
      { status: 400 }
    );
  }

  const { data: inserted, error: insertError } = await admin
    .from('cart_items')
    .insert({
      user_id: session.userId,
      product_id: productId,
      quantity: initialQty,
    })
    .select('id, product_id, quantity')
    .single();

  if (insertError) {
    // Handle race condition from rapid concurrent clicks hitting UNIQUE(user_id, product_id)
    const code = (insertError as any).code || '';
    const msg = String(insertError.message || '').toLowerCase();
    if (code === '23505' || msg.includes('duplicate') || msg.includes('unique')) {
      const { data: retryExisting } = await admin
        .from('cart_items')
        .select('id, quantity')
        .eq('user_id', session.userId)
        .eq('product_id', productId)
        .maybeSingle();
      if (retryExisting) {
        return applyQtyUpdate(retryExisting);
      }
    }
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  const items = await fetchValidCart(admin, session.userId).catch(() => []);
  return NextResponse.json({
    success: true,
    item: inserted,
    cartCount: items.length,
  });
}

export async function PUT(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const id = typeof body?.id === 'string' ? body.id.trim() : '';
  const rawQty = Number(body?.quantity);

  if (!id || body?.quantity === undefined || !Number.isFinite(rawQty)) {
    return NextResponse.json({ error: 'Valid cart item id and quantity are required.' }, { status: 400 });
  }

  const qty = Math.floor(rawQty);
  const admin = createServiceClient();

  if (qty <= 0) {
    const { data: deletedRows, error } = await admin
      .from('cart_items')
      .delete()
      .eq('id', id)
      .eq('user_id', session.userId)
      .select('id');

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!deletedRows || deletedRows.length === 0) {
      return NextResponse.json({ error: 'Cart item not found.' }, { status: 404 });
    }
    const items = await fetchValidCart(admin, session.userId).catch(() => []);
    return NextResponse.json({ success: true, deleted: true, cartCount: items.length });
  }

  if (qty > MAX_ORDER_QTY) {
    return NextResponse.json(
      { error: `Quantity cannot exceed ${MAX_ORDER_QTY.toLocaleString('en-IN')}.` },
      { status: 400 }
    );
  }

  let existingRes = await admin
    .from('cart_items')
    .select('id, product:products(id, name, min_order_quantity, stock_quantity, is_active)')
    .eq('id', id)
    .eq('user_id', session.userId)
    .maybeSingle();

  if (existingRes.error && String(existingRes.error.message || '').toLowerCase().includes('stock_quantity')) {
    existingRes = await admin
      .from('cart_items')
      .select('id, product:products(id, name, min_order_quantity, is_active)')
      .eq('id', id)
      .eq('user_id', session.userId)
      .maybeSingle() as any;
  }

  const existing = existingRes.data as any;
  if (!existing) {
    return NextResponse.json({ error: 'Cart item not found.' }, { status: 404 });
  }

  if (!existing.product || !existing.product.is_active) {
    return NextResponse.json(
      { error: 'This product is no longer available. Please remove it from your cart.' },
      { status: 400 }
    );
  }

  const moq = Math.max(1, Number(existing.product.min_order_quantity || 1));
  if (qty < moq) {
    return NextResponse.json(
      { error: `Quantity cannot be below minimum order quantity (${moq}).` },
      { status: 400 }
    );
  }

  const stock = normalizeStock(existing.product);
  if (stock !== null && qty > stock) {
    return NextResponse.json(
      { error: `Only ${stock} unit(s) available in stock.` },
      { status: 400 }
    );
  }

  const { data: updated, error } = await admin
    .from('cart_items')
    .update({ quantity: qty, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', session.userId)
    .select('id, product_id, quantity')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, item: updated });
}

export async function DELETE(request: Request) {
  const session = await getAuthenticatedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id')?.trim();

  if (!id) {
    return NextResponse.json({ error: 'Missing cart item ID.' }, { status: 400 });
  }

  const admin = createServiceClient();
  const { data: deletedRows, error } = await admin
    .from('cart_items')
    .delete()
    .eq('id', id)
    .eq('user_id', session.userId)
    .select('id');

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!deletedRows || deletedRows.length === 0) {
    return NextResponse.json({ error: 'Cart item not found.' }, { status: 404 });
  }

  const items = await fetchValidCart(admin, session.userId).catch(() => []);
  return NextResponse.json({ success: true, cartCount: items.length });
}
