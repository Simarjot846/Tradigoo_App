import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { fetchPublicSellerMap } from '@/lib/seller-profiles';

export const dynamic = 'force-dynamic';

/**
 * Public read-only directory of active wholesalers.
 * Strictly projects non-private business fields only (never exposes email,
 * phone, GST number, street address, pin code, or bank details).
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '12', 10) || 12, 1), 50);
    const verifiedOnly = searchParams.get('verifiedOnly') === 'true';

    const supabase = createServiceClient();

    // 1. Collect active product counts, categories, and seller IDs
    const { data: activeProducts } = await supabase
      .from('products')
      .select('seller_id, category')
      .eq('is_active', true)
      .limit(1000);

    const productMeta = new Map<string, { count: number; categories: Set<string> }>();
    for (const p of (activeProducts || []) as any[]) {
      if (!p?.seller_id) continue;
      if (!productMeta.has(p.seller_id)) {
        productMeta.set(p.seller_id, { count: 0, categories: new Set() });
      }
      const entry = productMeta.get(p.seller_id)!;
      entry.count += 1;
      if (p.category) entry.categories.add(String(p.category));
    }

    // 2. Also include accounts explicitly registered as wholesalers
    const { data: roleRows } = await supabase
      .from('profiles')
      .select('id')
      .in('role', ['wholesaler', 'WHOLESALER'])
      .limit(100);

    const allSellerIds = new Set<string>();
    for (const id of productMeta.keys()) allSellerIds.add(id);
    for (const row of (roleRows || []) as any[]) {
      if (row?.id) allSellerIds.add(String(row.id));
    }

    if (allSellerIds.size === 0) {
      return NextResponse.json([]);
    }

    const sellerMap = await fetchPublicSellerMap(supabase, allSellerIds);

    let wholesalers = Array.from(sellerMap.values())
      .map((w) => {
        const meta = productMeta.get(w.id);
        return {
          ...w,
          business_name: w.business_name || w.name || 'Wholesaler',
          active_listings: meta?.count || 0,
          categories: meta ? Array.from(meta.categories).slice(0, 4) : [],
        };
      })
      .filter((w) => (verifiedOnly ? w.gst_verified === true : true));

    // Rank naturally by active listings, GST verification, and fulfilled orders (no fake scores)
    wholesalers.sort((a, b) => {
      if (b.active_listings !== a.active_listings) return b.active_listings - a.active_listings;
      if (Number(b.gst_verified) !== Number(a.gst_verified)) {
        return Number(b.gst_verified) - Number(a.gst_verified);
      }
      return b.successful_orders - a.successful_orders;
    });

    // Prefer wholesalers who actually have active public listings if any exist
    const withProducts = wholesalers.filter((w) => w.active_listings > 0);
    const finalList = withProducts.length > 0 ? withProducts : wholesalers;

    return NextResponse.json(finalList.slice(0, limit));
  } catch (error: any) {
    console.error('Wholesalers directory API error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
