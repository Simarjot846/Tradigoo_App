import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthenticatedSession } from '@/lib/server-auth';
import { attachPublicSellersToProducts, fetchPublicSellerById } from '@/lib/seller-profiles';

export const dynamic = 'force-dynamic';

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

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10) || 50, 1), 100);
    const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10) || 0, 0);
    const category = searchParams.get('category')?.trim();
    const search = searchParams.get('search')?.trim().toLowerCase();
    const sort = searchParams.get('sort') || 'relevance';
    const minPrice = Number(searchParams.get('minPrice') || '0');
    const maxPrice = Number(searchParams.get('maxPrice') || '0');
    const verifiedOnly = searchParams.get('verifiedOnly') === 'true';
    const sellerId = searchParams.get('sellerId')?.trim();
    const includeInactive = searchParams.get('includeInactive') === 'true';
    const excludeId = searchParams.get('excludeId')?.trim();

    const supabase = createServiceClient();

    // Query products cleanly without fragile nested seller FK joins.
    // Wholesaler profiles are batch-loaded directly by `seller_id` via fetchPublicSellerMap()
    // so missing optional columns or FK alias mismatches can never drop seller info.
    const EXTENDED_SELECT = `
      id, seller_id, name, category, base_price, unit, min_order_quantity,
      stock_quantity, low_stock_threshold, specifications, variants,
      image_url, description, demand_level, demand_score, expected_margin,
      supplier_count, is_active, batch_number, expiry_date, created_at, updated_at,
      media:product_media (
        id, product_id, public_url, storage_path, media_type, mime_type,
        file_size, display_order, is_primary
      )
    `;

    const LEGACY_SELECT = `
      id, seller_id, name, category, base_price, unit, min_order_quantity,
      image_url, description, demand_level, demand_score, expected_margin,
      supplier_count, is_active, batch_number, expiry_date, created_at, updated_at
    `;

    const MINIMAL_SELECT = `
      id, seller_id, name, category, base_price, unit, min_order_quantity,
      image_url, description, is_active, created_at, updated_at
    `;

    const runQuery = (selectCols: string): Promise<{ data: any; error: any }> => {
      let query: any = (supabase as any).from('products').select(selectCols);

      if (!includeInactive) query = query.eq('is_active', true);
      if (sellerId) query = query.eq('seller_id', sellerId);
      if (excludeId) query = query.neq('id', excludeId);
      if (category && category.toLowerCase() !== 'all') query = query.ilike('category', category);
      if (!isNaN(minPrice) && minPrice > 0) query = query.gte('base_price', minPrice);
      if (!isNaN(maxPrice) && maxPrice > 0) query = query.lte('base_price', maxPrice);
      return query;
    };

    let result = await runQuery(EXTENDED_SELECT);
    if (result.error) {
      result = await runQuery(LEGACY_SELECT);
    }
    if (result.error) {
      result = await runQuery(MINIMAL_SELECT);
    }
    if (result.error) throw result.error;

    const rawProducts = ((result.data || []) as any[]).map((p) => {
      const media = buildFallbackMedia(p);
      return {
        ...p,
        media,
        media_count: media.length,
        has_video: media.some((m: any) => m.media_type === 'video'),
      };
    });

    // Strictly map each product's seller_id to its own public profile
    let items: any[] = await attachPublicSellersToProducts(supabase, rawProducts);

    if (verifiedOnly) {
      items = items.filter((p) => p.seller?.gst_verified === true);
    }

    if (search) {
      const terms = search.split(/\s+/).filter(Boolean);
      items = items.filter((p) => {
        const haystack = [
          p.name,
          p.category,
          p.description,
          p.seller?.business_name,
          p.seller?.name,
          p.seller?.location,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return terms.every((term) => haystack.includes(term));
      });
    }

    switch (sort) {
      case 'price-low':
        items.sort((a, b) => Number(a.base_price) - Number(b.base_price));
        break;
      case 'price-high':
        items.sort((a, b) => Number(b.base_price) - Number(a.base_price));
        break;
      case 'newest':
        items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      case 'moq-low':
        items.sort((a, b) => Number(a.min_order_quantity) - Number(b.min_order_quantity));
        break;
      case 'trust':
        items.sort(
          (a, b) => Number(b.seller?.successful_orders || 0) - Number(a.seller?.successful_orders || 0)
        );
        break;
      case 'relevance':
      default:
        items.sort((a, b) => Number(b.demand_score || 0) - Number(a.demand_score || 0));
        break;
    }

    return NextResponse.json(items.slice(offset, offset + limit));
  } catch (error: any) {
    console.error('Products API GET error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    if (session.role !== 'wholesaler' && session.role !== 'founder') {
      return NextResponse.json(
        { error: 'Forbidden. Only wholesaler or founder accounts can list products.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      name,
      category,
      base_price,
      basePrice,
      unit = 'kg',
      min_order_quantity,
      minOrderQuantity,
      stock_quantity,
      specifications,
      variants,
      description = '',
      image_url,
      imageUrl,
      media,
      batch_number,
      expiry_date,
      is_active,
      seller_id,
    } = body;

    const price = Number(base_price ?? basePrice);
    const moq = Number(min_order_quantity ?? minOrderQuantity ?? 1);

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Product name is required.' }, { status: 400 });
    }
    if (!category || typeof category !== 'string' || !category.trim()) {
      return NextResponse.json({ error: 'Product category is required.' }, { status: 400 });
    }
    if (isNaN(price) || price <= 0) {
      return NextResponse.json({ error: 'Base price must be greater than ₹0.' }, { status: 400 });
    }
    if (isNaN(moq) || moq < 1) {
      return NextResponse.json({ error: 'Minimum order quantity must be at least 1.' }, { status: 400 });
    }

    const mediaList: any[] = Array.isArray(media) ? media : [];
    const primaryImageUrl =
      mediaList.find((m) => m.media_type !== 'video' && m.is_primary)?.public_url ||
      mediaList.find((m) => m.media_type !== 'video')?.public_url ||
      image_url ||
      imageUrl ||
      null;

    const targetSellerId =
      session.role === 'founder' && seller_id && typeof seller_id === 'string'
        ? seller_id
        : session.userId;

    const supabaseAdmin = createServiceClient();

    const basePayload: Record<string, any> = {
      name: name.trim(),
      category: category.trim(),
      base_price: Math.round(price * 100) / 100,
      unit: (unit || 'kg').toString().trim() || 'kg',
      min_order_quantity: Math.floor(moq),
      description: (description || '').toString().trim(),
      image_url: primaryImageUrl,
      seller_id: targetSellerId,
      batch_number: batch_number ? String(batch_number).trim() : null,
      expiry_date: expiry_date ? String(expiry_date).trim() : null,
      demand_level: 'Standard',
      demand_score: 75,
      expected_margin: 15,
      supplier_count: 1,
      is_active: is_active !== undefined ? Boolean(is_active) : true,
    };

    const extendedPayload: Record<string, any> = { ...basePayload };
    if (stock_quantity !== undefined && Number.isFinite(Number(stock_quantity))) {
      extendedPayload.stock_quantity = Math.max(0, Math.floor(Number(stock_quantity)));
    }
    if (specifications && typeof specifications === 'object' && !Array.isArray(specifications)) {
      extendedPayload.specifications = specifications;
    }
    if (Array.isArray(variants)) {
      extendedPayload.variants = variants;
    }

    let insertRes = await supabaseAdmin
      .from('products')
      .insert([extendedPayload])
      .select('*')
      .single();

    // Graceful retry if extended columns aren't migrated yet
    if (insertRes.error) {
      const msg = String(insertRes.error.message || '').toLowerCase();
      if (msg.includes('stock_quantity') || msg.includes('specifications') || msg.includes('variants')) {
        insertRes = await supabaseAdmin
          .from('products')
          .insert([basePayload])
          .select('*')
          .single();
      }
    }

    if (insertRes.error || !insertRes.data) {
      console.error('Database insert product error:', insertRes.error);
      return NextResponse.json(
        { error: insertRes.error?.message || 'Failed to create product' },
        { status: 500 }
      );
    }

    const createdProduct = insertRes.data as any;

    // Persist media records when provided
    if (mediaList.length > 0) {
      const mediaRows = mediaList
        .map((m, idx) => ({
          product_id: createdProduct.id,
          owner_id: targetSellerId,
          storage_path: String(m.storage_path || m.path || ''),
          public_url: String(m.public_url || m.url || ''),
          media_type: m.media_type === 'video' ? 'video' : 'image',
          mime_type: String(m.mime_type || (m.media_type === 'video' ? 'video/mp4' : 'image/jpeg')),
          file_size: Math.max(0, Math.floor(Number(m.file_size || 0))),
          display_order: Math.max(0, Math.floor(Number(m.display_order ?? idx))),
          is_primary: Boolean(m.is_primary),
        }))
        .filter((r) => r.public_url.startsWith('http'));

      if (mediaRows.length > 0) {
        await supabaseAdmin.from('product_media').insert(mediaRows);
      }
    }

    const sellerProfile = await fetchPublicSellerById(supabaseAdmin, targetSellerId);

    return NextResponse.json(
      {
        ...createdProduct,
        seller: sellerProfile,
        media: mediaList.length > 0 ? mediaList : buildFallbackMedia(createdProduct),
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Products API POST error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create product' }, { status: 500 });
  }
}
