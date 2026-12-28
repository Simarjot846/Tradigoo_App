import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { createNotification } from '@/lib/notifications';

function buildFallbackMedia(product: any) {
  if (Array.isArray(product?.media) && product.media.length > 0) {
    return [...product.media].sort((a: any, b: any) => {
      if (Boolean(b.is_primary) !== Boolean(a.is_primary)) {
        return Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary));
      }
      return Number(a.display_order || 0) - Number(b.display_order || 0);
    });
  }
  if (product?.image_url) {
    return [
      {
        id: `legacy-${product.id}`,
        product_id: product.id,
        public_url: product.image_url,
        media_type: 'image',
        mime_type: 'image/jpeg',
        display_order: 0,
        is_primary: true,
      },
    ];
  }
  return [];
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabaseAdmin = createServiceClient();

    let res = await supabaseAdmin
      .from('products')
      .select(`
        *,
        seller:profiles!seller_id (
          id, name, business_name, business_type, location, trust_score, gst_verified,
          is_low_trust, total_orders, successful_orders, disputed_orders,
          years_in_business, profile_image_url, business_description
        ),
        media:product_media (
          id, product_id, public_url, storage_path, media_type, mime_type,
          file_size, display_order, is_primary
        )
      `)
      .eq('id', id)
      .maybeSingle();

    if (res.error) {
      res = (await supabaseAdmin
        .from('products')
        .select(`
          *,
          seller:profiles!seller_id (
            id, name, business_name, business_type, location, trust_score, gst_verified,
            is_low_trust, total_orders, successful_orders, disputed_orders,
            years_in_business, profile_image_url, business_description
          )
        `)
        .eq('id', id)
        .maybeSingle()) as any;
    }

    if (res.error || !res.data) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const productData = res.data as any;
    const media = buildFallbackMedia(productData);
    return NextResponse.json({ ...productData, media });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const supabaseAdmin = createServiceClient();

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('products')
      .select('id, seller_id, name')
      .eq('id', id)
      .maybeSingle();

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    if (existing.seller_id !== session.userId && session.role !== 'founder') {
      return NextResponse.json({ error: 'Forbidden. You do not own this product.' }, { status: 403 });
    }

    const body = await req.json();
    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (body.name !== undefined) {
      const trimmed = String(body.name).trim();
      if (!trimmed) {
        return NextResponse.json({ error: 'Product name cannot be empty.' }, { status: 400 });
      }
      updates.name = trimmed;
    }
    if (body.category !== undefined) {
      updates.category = String(body.category).trim();
    }
    if (body.base_price !== undefined || body.basePrice !== undefined) {
      const price = Number(body.base_price ?? body.basePrice);
      if (isNaN(price) || price <= 0) {
        return NextResponse.json({ error: 'Base price must be greater than 0.' }, { status: 400 });
      }
      updates.base_price = Math.round(price * 100) / 100;
    }
    if (body.min_order_quantity !== undefined || body.minOrderQuantity !== undefined) {
      const moq = Number(body.min_order_quantity ?? body.minOrderQuantity);
      if (isNaN(moq) || moq < 1) {
        return NextResponse.json({ error: 'MOQ must be at least 1.' }, { status: 400 });
      }
      updates.min_order_quantity = Math.floor(moq);
    }
    if (body.unit !== undefined) updates.unit = String(body.unit).trim() || 'unit';
    if (body.description !== undefined) updates.description = String(body.description).trim();
    if (body.image_url !== undefined || body.imageUrl !== undefined) {
      updates.image_url = body.image_url ?? body.imageUrl ?? null;
    }
    if (body.batch_number !== undefined) {
      updates.batch_number = body.batch_number ? String(body.batch_number).trim() : null;
    }
    if (body.expiry_date !== undefined) {
      updates.expiry_date = body.expiry_date ? String(body.expiry_date).trim() : null;
    }
    if (body.is_active !== undefined || body.isActive !== undefined) {
      updates.is_active = Boolean(body.is_active ?? body.isActive);
    }

    const extendedUpdates: Record<string, any> = { ...updates };
    if (body.stock_quantity !== undefined && Number.isFinite(Number(body.stock_quantity))) {
      extendedUpdates.stock_quantity = Math.max(0, Math.floor(Number(body.stock_quantity)));
    }
    if (body.specifications && typeof body.specifications === 'object' && !Array.isArray(body.specifications)) {
      extendedUpdates.specifications = body.specifications;
    }
    if (Array.isArray(body.variants)) {
      extendedUpdates.variants = body.variants;
    }

    let updateRes = await supabaseAdmin
      .from('products')
      .update(extendedUpdates)
      .eq('id', id)
      .select(`
        *,
        seller:profiles!seller_id (
          id, name, business_name, location, trust_score, gst_verified, is_low_trust, successful_orders
        )
      `)
      .single();

    if (updateRes.error) {
      const msg = String(updateRes.error.message || '').toLowerCase();
      if (msg.includes('stock_quantity') || msg.includes('specifications') || msg.includes('variants')) {
        updateRes = await supabaseAdmin
          .from('products')
          .update(updates)
          .eq('id', id)
          .select(`
            *,
            seller:profiles!seller_id (
              id, name, business_name, location, trust_score, gst_verified, is_low_trust, successful_orders
            )
          `)
          .single();
      }
    }

    if (updateRes.error) {
      return NextResponse.json({ error: updateRes.error.message }, { status: 500 });
    }

    // Emit low stock alert if seller set stock below threshold
    if (
      typeof extendedUpdates.stock_quantity === 'number' &&
      extendedUpdates.stock_quantity <= 10
    ) {
      await createNotification(
        {
          recipientId: existing.seller_id,
          recipientRole: 'wholesaler',
          type: 'low_stock',
          title: `Low Stock: ${updates.name || existing.name}`,
          message: `Inventory updated to ${extendedUpdates.stock_quantity} unit(s). Consider restocking soon.`,
          entityType: 'product',
          entityId: id,
          dedupeKey: `low_stock_edit:${id}:${extendedUpdates.stock_quantity}`,
        },
        supabaseAdmin
      );
    }

    // Sync full media array if provided by product edit dialog
    if (Array.isArray(body.media)) {
      const mediaRows = body.media
        .map((m: any, idx: number) => ({
          product_id: id,
          owner_id: existing.seller_id,
          storage_path: String(m.storage_path || m.path || ''),
          public_url: String(m.public_url || m.url || ''),
          media_type: m.media_type === 'video' ? 'video' : 'image',
          mime_type: String(m.mime_type || (m.media_type === 'video' ? 'video/mp4' : 'image/jpeg')),
          file_size: Math.max(0, Math.floor(Number(m.file_size || 0))),
          display_order: idx,
          is_primary: Boolean(m.is_primary),
        }))
        .filter((r: any) => r.public_url.startsWith('http'));

      const { error: delErr } = await supabaseAdmin.from('product_media').delete().eq('product_id', id);
      if (!delErr && mediaRows.length > 0) {
        await supabaseAdmin.from('product_media').insert(mediaRows);
        const primaryImg =
          mediaRows.find((r: any) => r.media_type === 'image' && r.is_primary)?.public_url ||
          mediaRows.find((r: any) => r.media_type === 'image')?.public_url ||
          null;
        if (primaryImg) {
          await supabaseAdmin.from('products').update({ image_url: primaryImg }).eq('id', id);
          (updateRes.data as any).image_url = primaryImg;
        }
      }
    }

    return NextResponse.json(updateRes.data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const supabaseAdmin = createServiceClient();

    const { data: existing, error: fetchError } = await supabaseAdmin
      .from('products')
      .select('id, seller_id')
      .eq('id', id)
      .maybeSingle();

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    if (existing.seller_id !== session.userId && session.role !== 'founder') {
      return NextResponse.json({ error: 'Forbidden. You do not own this product.' }, { status: 403 });
    }

    const { error } = await supabaseAdmin.from('products').delete().eq('id', id);

    if (error) {
      console.error('Delete product error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
