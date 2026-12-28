import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';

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

    // Fetch public wholesaler profiles with graceful fallback for optional columns
    let profileRes = await supabase
      .from('profiles')
      .select(
        'id, name, business_name, business_type, location, gst_verified, years_in_business, profile_image_url, business_description, successful_orders'
      )
      .eq('role', 'wholesaler')
      .limit(100);

    if (profileRes.error) {
      profileRes = (await supabase
        .from('profiles')
        .select('id, name, business_name, location, gst_verified, successful_orders')
        .eq('role', 'wholesaler')
        .limit(100)) as any;
    }

    if (profileRes.error) {
      return NextResponse.json({ error: profileRes.error.message }, { status: 500 });
    }

    const profiles = (profileRes.data || []) as any[];
    if (profiles.length === 0) {
      return NextResponse.json([]);
    }

    // Fetch active product counts and categories per wholesaler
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

    let wholesalers = profiles
      .map((w) => {
        const meta = productMeta.get(w.id);
        return {
          id: w.id,
          name: w.name || null,
          business_name: w.business_name || w.name || 'Verified Wholesaler',
          business_type: w.business_type || null,
          location: w.location || null,
          gst_verified: Boolean(w.gst_verified),
          years_in_business:
            typeof w.years_in_business === 'number' && Number.isFinite(w.years_in_business)
              ? w.years_in_business
              : null,
          profile_image_url: w.profile_image_url || null,
          business_description: w.business_description || null,
          successful_orders:
            typeof w.successful_orders === 'number' && Number.isFinite(w.successful_orders)
              ? Math.max(0, Math.floor(w.successful_orders))
              : 0,
          active_listings: meta?.count || 0,
          categories: meta ? Array.from(meta.categories).slice(0, 4) : [],
        };
      })
      .filter((w) => (verifiedOnly ? w.gst_verified : true));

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
