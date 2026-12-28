import type { SupabaseClient } from '@supabase/supabase-js';

export interface PublicSellerProfile {
  id: string;
  name: string | null;
  business_name: string | null;
  business_type: string | null;
  location: string | null;
  gst_verified: boolean;
  years_in_business: number | null;
  profile_image_url: string | null;
  business_description: string | null;
  successful_orders: number;
  created_at: string | null;
}

/**
 * Progressive safe column sets for public wholesaler profiles.
 * Private fields (email, phone, gst_number, business_address, pin_code,
 * bank_details) are intentionally excluded from every query tier.
 */
const PUBLIC_PROFILE_COLUMN_TIERS = [
  'id, name, business_name, business_type, location, gst_verified, years_in_business, profile_image_url, business_description, successful_orders, created_at',
  'id, name, business_name, business_type, location, gst_verified, profile_image_url, business_description, created_at',
  'id, name, business_name, location, gst_verified, profile_image_url, created_at',
  'id, name, business_name, location, gst_verified',
  'id, name, business_name, location',
];

export function sanitizePublicSeller(raw: any): PublicSellerProfile | null {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;

  const businessName =
    typeof raw.business_name === 'string' && raw.business_name.trim()
      ? raw.business_name.trim()
      : null;
  const personName =
    typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null;

  // Never invent a business name if neither business_name nor name exists
  const years =
    typeof raw.years_in_business === 'number' && Number.isFinite(raw.years_in_business) && raw.years_in_business > 0
      ? Math.floor(raw.years_in_business)
      : null;

  const successfulOrders =
    typeof raw.successful_orders === 'number' && Number.isFinite(raw.successful_orders) && raw.successful_orders > 0
      ? Math.floor(raw.successful_orders)
      : 0;

  return {
    id: String(raw.id),
    name: personName,
    business_name: businessName || personName,
    business_type:
      typeof raw.business_type === 'string' && raw.business_type.trim()
        ? raw.business_type.trim()
        : null,
    location:
      typeof raw.location === 'string' && raw.location.trim()
        ? raw.location.trim()
        : null,
    gst_verified: raw.gst_verified === true,
    years_in_business: years,
    profile_image_url:
      typeof raw.profile_image_url === 'string' && raw.profile_image_url.trim()
        ? raw.profile_image_url.trim()
        : null,
    business_description:
      typeof raw.business_description === 'string' && raw.business_description.trim()
        ? raw.business_description.trim()
        : null,
    successful_orders: successfulOrders,
    created_at:
      typeof raw.created_at === 'string' && raw.created_at.trim()
        ? raw.created_at.trim()
        : null,
  };
}

/**
 * Fetches a map of public seller profiles directly from `profiles` by IDs.
 * Uses progressive column fallbacks so missing optional columns in a target
 * Supabase database never drop the entire wholesaler object.
 */
export async function fetchPublicSellerMap(
  supabase: SupabaseClient<any, any, any>,
  sellerIds: Iterable<string | null | undefined>
): Promise<Map<string, PublicSellerProfile>> {
  const uniqueIds = Array.from(
    new Set(
      Array.from(sellerIds)
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter(Boolean)
    )
  );

  const map = new Map<string, PublicSellerProfile>();
  if (uniqueIds.length === 0) return map;

  for (const cols of PUBLIC_PROFILE_COLUMN_TIERS) {
    const res = await supabase.from('profiles').select(cols).in('id', uniqueIds);
    if (!res.error && Array.isArray(res.data)) {
      for (const row of res.data) {
        const sanitized = sanitizePublicSeller(row);
        if (sanitized) {
          map.set(sanitized.id, sanitized);
        }
      }
      return map;
    }
  }

  return map;
}

/**
 * Fetches a single public seller profile by exact ID with progressive column fallback.
 */
export async function fetchPublicSellerById(
  supabase: SupabaseClient<any, any, any>,
  sellerId: string | null | undefined
): Promise<PublicSellerProfile | null> {
  const cleanId = typeof sellerId === 'string' ? sellerId.trim() : '';
  if (!cleanId) return null;

  for (const cols of PUBLIC_PROFILE_COLUMN_TIERS) {
    const res = await supabase.from('profiles').select(cols).eq('id', cleanId).maybeSingle();
    if (!res.error) {
      return sanitizePublicSeller(res.data);
    }
  }

  return null;
}

/**
 * Strictly attaches each product's matching public seller profile by `product.seller_id`.
 * Never mixes sellers and cleanly returns `seller: null` when a profile is missing/deleted.
 */
export async function attachPublicSellersToProducts<T extends { seller_id?: string | null; seller?: any }>(
  supabase: SupabaseClient<any, any, any>,
  products: T[]
): Promise<Array<Omit<T, 'seller'> & { seller: PublicSellerProfile | null }>> {
  if (!Array.isArray(products) || products.length === 0) return [];

  const sellerMap = await fetchPublicSellerMap(
    supabase,
    products.map((p) => p?.seller_id)
  );

  return products.map((product) => {
    const sid = typeof product?.seller_id === 'string' ? product.seller_id.trim() : '';
    const matched = sid ? sellerMap.get(sid) || null : null;
    return {
      ...product,
      seller: matched,
    };
  });
}
