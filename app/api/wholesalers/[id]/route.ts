import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { computeUserCredibility } from '@/lib/rewards';
import { fetchPublicSellerById } from '@/lib/seller-profiles';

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

/**
 * Public read-only wholesaler business profile endpoint.
 * Strictly projects public non-sensitive fields only (omits email, phone,
 * GST number, street address, pin code, and bank details to protect privacy).
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const cleanId = String(id || '').trim();
    if (!cleanId || cleanId === 'placeholder') {
      return NextResponse.json({ error: 'Wholesaler not found' }, { status: 404 });
    }

    const supabase = createServiceClient();

    const raw = await fetchPublicSellerById(supabase, cleanId);
    if (!raw) {
      return NextResponse.json({ error: 'Wholesaler profile not found' }, { status: 404 });
    }

    // Fetch authoritative Trust Score (strictly +50 pts per completed order, no fake max)
    const credibility = await computeUserCredibility(cleanId, supabase).catch(() => null);

    // Fetch all active public listings owned by this wholesaler
    const EXTENDED_SELECT = `
      id, seller_id, name, category, base_price, unit, min_order_quantity,
      stock_quantity, low_stock_threshold, specifications, variants,
      image_url, description, demand_level, demand_score, expected_margin,
      is_active, batch_number, expiry_date, created_at, updated_at,
      media:product_media (
        id, product_id, public_url, storage_path, media_type, mime_type,
        file_size, display_order, is_primary
      )
    `;

    const LEGACY_SELECT = `
      id, seller_id, name, category, base_price, unit, min_order_quantity,
      image_url, description, demand_level, demand_score, expected_margin,
      is_active, batch_number, expiry_date, created_at, updated_at
    `;

    let prodRes = await (supabase as any)
      .from('products')
      .select(EXTENDED_SELECT)
      .eq('seller_id', cleanId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(100);

    if (prodRes.error) {
      prodRes = await (supabase as any)
        .from('products')
        .select(LEGACY_SELECT)
        .eq('seller_id', cleanId)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(100);
    }

    if (prodRes.error) {
      prodRes = await (supabase as any)
        .from('products')
        .select('id, seller_id, name, category, base_price, unit, min_order_quantity, image_url, description, is_active, created_at, updated_at')
        .eq('seller_id', cleanId)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(100);
    }

    const sellerSummary = {
      ...raw,
      business_name: raw.business_name || raw.name || 'Wholesaler',
      successful_orders: credibility?.completedOrders ?? raw.successful_orders ?? 0,
    };

    const products = ((prodRes.data || []) as any[]).map((p) => {
      const media = buildFallbackMedia(p);
      return {
        ...p,
        seller: sellerSummary,
        media,
        media_count: media.length,
        has_video: media.some((m: any) => m.media_type === 'video'),
      };
    });

    const categories = Array.from(
      new Set(products.map((p) => String(p.category || '')).filter(Boolean))
    ).sort();

    return NextResponse.json({
      wholesaler: {
        ...sellerSummary,
        active_listings: products.length,
        categories,
      },
      trustScore: credibility
        ? {
            userId: credibility.userId,
            hasEnoughData: credibility.completedOrders > 0,
            score: credibility.score,
            totalOrders: credibility.totalOrders,
            completedOrders: credibility.completedOrders,
            disputedOrders: credibility.disputedOrders,
            cancelledOrders: credibility.cancelledOrders,
            gstVerified: credibility.gstVerified,
            pointsPerCompletedOrder: credibility.pointsPerCompletedOrder,
            source: credibility.source,
            label: credibility.gstVerified
              ? 'GST Verified'
              : credibility.completedOrders > 0
              ? 'Active Partner'
              : 'New Partner',
            methodology:
              'Credibility points are awarded strictly at +50 points per successfully completed order. Pending, cancelled, rejected, and disputed orders award 0 points.',
          }
        : null,
      products,
    });
  } catch (error: any) {
    console.error('Wholesaler profile API error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
