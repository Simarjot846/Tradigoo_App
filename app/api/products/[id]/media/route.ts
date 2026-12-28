import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';

const BUCKET_NAME = 'product-images';

async function verifyOwnership(
  admin: ReturnType<typeof createServiceClient>,
  productId: string,
  userId: string,
  role: string
) {
  const { data: product, error } = await admin
    .from('products')
    .select('id, seller_id, image_url')
    .eq('id', productId)
    .maybeSingle();

  if (error || !product) return { error: 'Product not found', status: 404 as const };
  if (product.seller_id !== userId && role !== 'founder') {
    return { error: 'Forbidden. You do not own this product.', status: 403 as const };
  }
  return { product };
}

async function syncPrimaryProductImage(
  admin: ReturnType<typeof createServiceClient>,
  productId: string
) {
  const { data: rows } = await admin
    .from('product_media')
    .select('public_url, media_type, is_primary, display_order')
    .eq('product_id', productId)
    .order('is_primary', { ascending: false })
    .order('display_order', { ascending: true });

  const list = Array.isArray(rows) ? rows : [];
  const primaryImage =
    list.find((r) => r.media_type === 'image' && r.is_primary)?.public_url ||
    list.find((r) => r.media_type === 'image')?.public_url ||
    null;

  await admin
    .from('products')
    .update({ image_url: primaryImage, updated_at: new Date().toISOString() })
    .eq('id', productId);
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const admin = createServiceClient();

  const { data, error } = await admin
    .from('product_media')
    .select('*')
    .eq('product_id', id)
    .order('is_primary', { ascending: false })
    .order('display_order', { ascending: true });

  if (error) {
    // Graceful fallback if product_media migration is not yet executed
    const msg = String(error.message || '').toLowerCase();
    if (msg.includes('does not exist') || (error as any).code === '42P01') {
      const { data: prod } = await admin
        .from('products')
        .select('id, image_url')
        .eq('id', id)
        .maybeSingle();
      const fallback = prod?.image_url
        ? [
            {
              id: `legacy-${prod.id}`,
              product_id: prod.id,
              public_url: prod.image_url,
              media_type: 'image',
              mime_type: 'image/jpeg',
              display_order: 0,
              is_primary: true,
            },
          ]
        : [];
      return NextResponse.json(fallback);
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data || []);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id: productId } = await params;
  const admin = createServiceClient();
  const ownership = await verifyOwnership(admin, productId, session.userId, session.role);
  if ('error' in ownership) {
    return NextResponse.json({ error: ownership.error }, { status: ownership.status });
  }

  const body = await req.json();
  const items: any[] = Array.isArray(body?.items) ? body.items : body?.public_url ? [body] : [];

  if (items.length === 0) {
    return NextResponse.json({ error: 'At least one media item is required.' }, { status: 400 });
  }

  const rowsToInsert = items.map((item, idx) => ({
    product_id: productId,
    owner_id: ownership.product.seller_id,
    storage_path: String(item.storage_path || item.path || ''),
    public_url: String(item.public_url || item.url || ''),
    media_type: item.media_type === 'video' ? 'video' : 'image',
    mime_type: String(item.mime_type || (item.media_type === 'video' ? 'video/mp4' : 'image/jpeg')),
    file_size: Math.max(0, Math.floor(Number(item.file_size || 0))),
    display_order: Math.max(0, Math.floor(Number(item.display_order ?? idx))),
    is_primary: Boolean(item.is_primary),
  })).filter((r) => r.public_url.startsWith('http'));

  if (rowsToInsert.length === 0) {
    return NextResponse.json({ error: 'No valid media URLs provided.' }, { status: 400 });
  }

  const { data: inserted, error } = await admin
    .from('product_media')
    .insert(rowsToInsert)
    .select('*');

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await syncPrimaryProductImage(admin, productId);
  return NextResponse.json({ success: true, media: inserted }, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id: productId } = await params;
  const admin = createServiceClient();
  const ownership = await verifyOwnership(admin, productId, session.userId, session.role);
  if ('error' in ownership) {
    return NextResponse.json({ error: ownership.error }, { status: ownership.status });
  }

  const body = await req.json();

  if (body?.primary_media_id) {
    await admin
      .from('product_media')
      .update({ is_primary: false })
      .eq('product_id', productId);

    const { error } = await admin
      .from('product_media')
      .update({ is_primary: true, updated_at: new Date().toISOString() })
      .eq('id', body.primary_media_id)
      .eq('product_id', productId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (Array.isArray(body?.order)) {
    for (let i = 0; i < body.order.length; i++) {
      const mediaId = body.order[i];
      if (!mediaId) continue;
      await admin
        .from('product_media')
        .update({ display_order: i, updated_at: new Date().toISOString() })
        .eq('id', mediaId)
        .eq('product_id', productId);
    }
  }

  await syncPrimaryProductImage(admin, productId);

  const { data: updated } = await admin
    .from('product_media')
    .select('*')
    .eq('product_id', productId)
    .order('is_primary', { ascending: false })
    .order('display_order', { ascending: true });

  return NextResponse.json({ success: true, media: updated || [] });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id: productId } = await params;
  const mediaId = new URL(req.url).searchParams.get('mediaId');
  if (!mediaId) {
    return NextResponse.json({ error: 'mediaId query parameter is required.' }, { status: 400 });
  }

  const admin = createServiceClient();
  const ownership = await verifyOwnership(admin, productId, session.userId, session.role);
  if ('error' in ownership) {
    return NextResponse.json({ error: ownership.error }, { status: ownership.status });
  }

  const { data: row } = await admin
    .from('product_media')
    .select('id, storage_path')
    .eq('id', mediaId)
    .eq('product_id', productId)
    .maybeSingle();

  if (!row) {
    return NextResponse.json({ error: 'Media item not found.' }, { status: 404 });
  }

  const { error } = await admin
    .from('product_media')
    .delete()
    .eq('id', mediaId)
    .eq('product_id', productId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (row.storage_path) {
    await admin.storage.from(BUCKET_NAME).remove([row.storage_path]).catch(() => {});
  }

  await syncPrimaryProductImage(admin, productId);
  return NextResponse.json({ success: true });
}
