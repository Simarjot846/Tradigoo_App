'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { authFetch } from '@/lib/auth-fetch';
import { useCart } from '@/lib/cart-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ProductImage } from '@/components/ui/product-image';
import ProductCard from '@/components/marketplace/product-card';
import { ProductSkeleton } from '@/components/marketplace/product-skeleton';
import TopWholesalers from '@/components/dashboard/TopWholesalers';
import AITradeBrain from '@/components/dashboard/AITradeBrain';
import { EmptyState } from '@/components/ui/empty-state';
import { PRODUCT_CATEGORIES } from '@/components/inventory/product-form-dialog';
import {
  Search,
  ArrowRight,
  ShoppingCart,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Package,
  ShieldCheck,
  Truck,
  Clock,
  X,
  MapPin,
  Building2,
  Wheat,
  Droplets,
  Flame,
  Coffee,
  Cpu,
  Shirt,
  ShoppingBag,
  Store,
  Bell,
} from 'lucide-react';

interface WholesalerCardItem {
  id: string;
  business_name: string;
  business_type: string | null;
  location: string | null;
  gst_verified: boolean;
  years_in_business: number | null;
  profile_image_url: string | null;
  successful_orders: number;
  active_listings: number;
  categories: string[];
}

function getCategoryIcon(category: string) {
  const c = category.toLowerCase();
  if (c.includes('grain') || c.includes('rice') || c.includes('wheat') || c.includes('flour')) return Wheat;
  if (c.includes('oil') || c.includes('ghee')) return Droplets;
  if (c.includes('spice') || c.includes('masala')) return Flame;
  if (c.includes('beverage') || c.includes('tea') || c.includes('coffee')) return Coffee;
  if (c.includes('electr') || c.includes('tech')) return Cpu;
  if (c.includes('fashion') || c.includes('apparel') || c.includes('textile')) return Shirt;
  return ShoppingBag;
}

export function BuyerDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const { addToCart, cartCount } = useCart();

  const [searchTerm, setSearchTerm] = useState('');
  const [products, setProducts] = useState<any[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [wholesalers, setWholesalers] = useState<WholesalerCardItem[]>([]);
  const [wholesalersLoading, setWholesalersLoading] = useState(true);
  const [wholesalersError, setWholesalersError] = useState<string | null>(null);

  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<any[]>([]);

  const loadCatalog = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const res = await fetch('/api/products?limit=24', { cache: 'no-store' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Could not load wholesale catalog');
      }
      const data = await res.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setProductsError(err?.message || 'Unable to reach product catalog.');
      setProducts([]);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const loadWholesalers = useCallback(async () => {
    setWholesalersLoading(true);
    try {
      const res = await fetch('/api/wholesalers?limit=6', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setWholesalers(Array.isArray(data) ? data : []);
        setWholesalersError(null);
      } else {
        setWholesalers([]);
        setWholesalersError('Could not load trusted wholesalers. Please retry.');
      }
    } catch {
      setWholesalers([]);
      setWholesalersError('Could not load trusted wholesalers. Please retry.');
    } finally {
      setWholesalersLoading(false);
    }
  }, []);

  const loadRecentOrders = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await authFetch('/api/orders?role=retailer&limit=5', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setRecentOrders(Array.isArray(data) ? data : []);
      }
    } catch {
      // Non-blocking on storefront home
    }
  }, [user?.id]);

  useEffect(() => {
    loadCatalog();
    loadWholesalers();
    loadRecentOrders();
    try {
      const raw = localStorage.getItem('tradigoo_recently_viewed');
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        setRecentlyViewed(parsed.filter((item) => item && item.id && item.name).slice(0, 6));
      }
    } catch {}
  }, [loadCatalog, loadWholesalers, loadRecentOrders]);
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    router.push(q ? `/marketplace?search=${encodeURIComponent(q)}` : '/marketplace');
  };

  // Compute genuine category counts from live products
  const categoryTiles = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      if (p.category) {
        const key = String(p.category).trim();
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    const baseList =
      counts.size > 0
        ? Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([name, count]) => ({ name, count }))
        : PRODUCT_CATEGORIES.slice(0, 8).map((name) => ({ name, count: 0 }));
    return baseList.slice(0, 8);
  }, [products]);

  const featuredProducts = useMemo(() => products.slice(0, 8), [products]);

  const newlyAddedProducts = useMemo(() => {
    if (products.length <= 4) return [];
    const featuredIds = new Set(featuredProducts.slice(0, 4).map((p) => p.id));
    const sorted = [...products].sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    const fresh = sorted.filter((p) => !featuredIds.has(p.id)).slice(0, 4);
    return fresh.length > 0 ? fresh : sorted.slice(0, 4);
  }, [products, featuredProducts]);

  const activeOrder = useMemo(
    () =>
      recentOrders.find(
        (o) => !['completed', 'cancelled', 'refunded'].includes(String(o?.status || '').toLowerCase())
      ) || null,
    [recentOrders]
  );

  const firstName = user?.name?.trim().split(' ')[0] || 'Buyer';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 pb-24 md:pb-14 overflow-x-hidden page-enter">
      <section className="bg-[#0F172A] text-white gold-bar">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-4 sm:space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E5C158]">
                {user?.business_name ? `${user.business_name} · B2B Storefront` : 'Tradigoo B2B Wholesale'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold tracking-tight leading-tight">
                Source directly, {firstName}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/my-orders"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                <Package className="w-3.5 h-3.5 text-[#E5C158]" />
                <span>Orders</span>
              </Link>
              <Link
                href="/notifications"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5 text-[#E5C158]" />
                <span className="hidden sm:inline">Alerts</span>
              </Link>
              <Link
                href="/cart"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#C9A227] hover:bg-[#E5C158] text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Cart{cartCount > 0 ? ` (${cartCount})` : ''}</span>
              </Link>
            </div>
          </div>

          {/* Prominent Amazon-Style Search Bar */}
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search rice, spices, edible oils, suppliers, or cities..."
                className="h-12 pl-10 pr-10 bg-white text-slate-900 border-0 placeholder:text-slate-400 rounded-xl text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-[#C9A227]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                type="submit"
                className="flex-1 sm:flex-none h-12 px-6 bg-[#C9A227] hover:bg-[#E5C158] text-slate-950 font-bold rounded-xl shrink-0"
              >
                Search Products
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => window.dispatchEvent(new CustomEvent('tradigoo:open-assistant'))}
                className="h-12 px-4 border-white/20 bg-white/10 hover:bg-white/20 text-white rounded-xl shrink-0"
                aria-label="Open Trade Assistant"
              >
                <Sparkles className="w-4 h-4 sm:mr-1.5 text-[#E5C158]" />
                <span className="hidden sm:inline">Trade AI</span>
              </Button>
            </div>
          </form>

          {/* Compact Buyer Protection Micro-Bar */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] sm:text-xs text-slate-300 pt-0.5">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Escrow-protected payments
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#E5C158] shrink-0" />
              24-hour inspection window
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-blue-300 shrink-0" />
              OTP-verified dispatch &amp; delivery
            </span>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 sm:space-y-10">
        {/* Compact Active Order Strip — shown only when an order is actually in flight */}
        {activeOrder && (
          <Link
            href={`/order/${activeOrder.id}`}
            className="flex items-center justify-between gap-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-[#1E3A8A]/50 hover:shadow-sm px-4 py-3 transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <ProductImage
                  src={activeOrder.product?.image_url}
                  alt={activeOrder.product?.name || 'Active order'}
                  category={activeOrder.product?.category}
                  aspect="square"
                  className="w-11 h-11 rounded-xl border border-slate-200 dark:border-zinc-800"
                />
                <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border-2 border-white dark:border-zinc-900" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] transition-colors">
                  Active order: {activeOrder.product?.name || `#${activeOrder.id.slice(0, 8)}`}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate capitalize mt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
                    {String(activeOrder.status || '').replace(/_/g, ' ').toLowerCase()}
                  </span>
                  {' · '}
                  <span className="tabular-nums font-medium text-slate-700 dark:text-zinc-200">
                    ₹{Number(activeOrder.total_amount || 0).toLocaleString('en-IN')}
                  </span>
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] dark:text-[#E5C158] shrink-0 whitespace-nowrap">
              Track <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        )}

        {/* Shop by Category — Visual Tiles */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Shop by Category
            </h2>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap shrink-0"
            >
              All Categories <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3">
            {categoryTiles.map((cat) => {
              const Icon = getCategoryIcon(cat.name);
              return (
                <Link
                  key={cat.name}
                  href={`/marketplace?category=${encodeURIComponent(cat.name)}`}
                  className="group rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-[#1E3A8A] hover:shadow-sm p-2.5 sm:p-3 flex flex-col items-center text-center gap-1.5 sm:gap-2 transition-all"
                >
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 group-hover:bg-[#0F172A] text-[#1E3A8A] dark:text-[#E5C158] group-hover:text-[#E5C158] flex items-center justify-center transition-colors">
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div className="min-w-0 w-full">
                    <p className="text-[10px] sm:text-xs font-semibold text-slate-900 dark:text-white truncate leading-tight">
                      {cat.name}
                    </p>
                    {cat.count > 0 && (
                      <p className="text-[9px] sm:text-[10px] text-slate-400 dark:text-zinc-500 tabular-nums mt-0.5">
                        {cat.count}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Featured Wholesale Listings */}
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                Featured Wholesale Picks
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                Live inventory with transparent MOQ pricing &amp; GST breakdown
              </p>
            </div>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap shrink-0"
            >
              View Marketplace <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {productsLoading ? (
            <ProductSkeleton count={8} />
          ) : productsError ? (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-500/20 bg-white dark:bg-zinc-900 p-8 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Could not load wholesale catalog
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                {productsError}
              </p>
              <Button size="sm" variant="outline" onClick={loadCatalog}>
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Retry
              </Button>
            </div>
          ) : featuredProducts.length === 0 ? (
            <EmptyState
              icon={<Store className="w-8 h-8" />}
              title="No active wholesale products yet"
              description="Verified wholesalers are publishing inventory. Check back soon or explore suppliers below."
              compact
            />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 stagger">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} addToCart={addToCart} />
              ))}
            </div>
          )}
        </section>

        {/* Discover Verified Wholesalers — Real Directory */}
        {(wholesalersLoading || wholesalers.length > 0) && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Discover Wholesalers
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                  Explore business profiles, credentials, and full supplier catalogues
                </p>
              </div>
              <Link
                href="/marketplace?verified=true"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap shrink-0"
              >
                GST Verified <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {wholesalersLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-28 rounded-2xl skeleton-shimmer" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {wholesalers.map((w) => (
                  <Link
                    key={w.id}
                    href={`/wholesaler/${encodeURIComponent(w.id)}`}
                    className="group rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-[#1E3A8A]/60 hover:shadow-sm p-4 flex flex-col justify-between gap-3 transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar className="w-11 h-11 rounded-xl border border-slate-200 dark:border-zinc-700 shrink-0">
                        <AvatarImage src={w.profile_image_url || undefined} alt={w.business_name} />
                        <AvatarFallback className="rounded-xl bg-[#0F172A] text-[#E5C158] font-bold text-base">
                          {w.business_name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] truncate transition-colors">
                            {w.business_name}
                          </h3>
                          {w.gst_verified && (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" aria-label="GST Verified" />
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          {w.location && (
                            <span className="inline-flex items-center gap-1 truncate max-w-[120px]">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />{w.location}
                            </span>
                          )}
                          {w.business_type && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <Building2 className="w-2.5 h-2.5 shrink-0" />{w.business_type}
                            </span>
                          )}
                        </div>
                        {w.categories?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {w.categories.slice(0, 2).map((cat) => (
                              <span key={cat} className="inline-flex px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-[10px] font-medium text-slate-600 dark:text-zinc-400 truncate max-w-[80px]">
                                {cat}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="pt-2.5 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3 text-slate-600 dark:text-zinc-400 tabular-nums">
                        <span>
                          <strong className="text-slate-900 dark:text-white">{w.active_listings}</strong> listings
                        </span>
                        {w.successful_orders > 0 && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            {w.successful_orders} fulfilled
                          </span>
                        )}
                      </div>
                      <span className="font-semibold text-[#1E3A8A] dark:text-[#E5C158] inline-flex items-center gap-0.5 group-hover:gap-1 transition-all">
                        View <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Recently Added Arrivals */}
        {newlyAddedProducts.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Recently Added Arrivals
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                  Fresh stock newly listed by suppliers
                </p>
              </div>
              <Link
                href="/marketplace?sort=newest"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap shrink-0"
              >
                See Newest <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 stagger">
              {newlyAddedProducts.map((product) => (
                <ProductCard key={`new-${product.id}`} product={product} addToCart={addToCart} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed (genuine local viewing history only) */}
        {recentlyViewed.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Continue Exploring
              </h2>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('tradigoo_recently_viewed');
                  } catch {}
                  setRecentlyViewed([]);
                }}
                className="text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
              >
                Clear history
              </button>
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {recentlyViewed.map((item) => {
                const sellerLabel = String(item.seller_name || '').trim();
                const sellerHref =
                  item.seller_id && sellerLabel
                    ? `/wholesaler/${encodeURIComponent(String(item.seller_id))}`
                    : null;
                return (
                  <div
                    key={item.id}
                    className="w-44 sm:w-52 shrink-0 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden hover:border-[#1E3A8A] transition-colors flex flex-col"
                  >
                    <Link href={`/product/${encodeURIComponent(item.id)}`} className="block">
                      <ProductImage
                        src={item.image_url}
                        alt={item.name}
                        category={item.category}
                        aspect="4/3"
                      />
                    </Link>
                    <div className="p-2.5 space-y-1.5 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <Link
                          href={`/product/${encodeURIComponent(item.id)}`}
                          className="block text-xs font-semibold text-slate-900 dark:text-white truncate hover:text-[#1E3A8A] dark:hover:text-[#E5C158]"
                        >
                          {item.name}
                        </Link>
                        <p className="text-xs font-bold text-[#1E3A8A] dark:text-[#E5C158] tabular-nums">
                          ₹{Number(item.base_price || 0).toLocaleString('en-IN')}
                          <span className="font-normal text-slate-500 dark:text-zinc-400">
                            {' '}
                            / {item.unit || 'unit'}
                          </span>
                        </p>
                      </div>

                      {sellerLabel ? (
                        <div className="pt-1.5 border-t border-slate-100 dark:border-zinc-800 space-y-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Avatar className="w-5 h-5 rounded-md border border-slate-200 dark:border-zinc-700 shrink-0">
                              <AvatarImage src={item.seller_image_url || undefined} alt={sellerLabel} />
                              <AvatarFallback className="rounded-md bg-[#0F172A] text-[#E5C158] text-[9px] font-bold">
                                {sellerLabel.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-[11px] font-medium text-slate-700 dark:text-zinc-300 truncate">
                              {sellerLabel}
                            </span>
                            {item.seller_gst_verified === true && (
                              <ShieldCheck
                                className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0"
                                aria-label="GST Verified"
                              />
                            )}
                          </div>
                          {item.seller_location && (
                            <p className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{item.seller_location}</span>
                            </p>
                          )}
                          {sellerHref && (
                            <Link
                              href={sellerHref}
                              className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline"
                            >
                              View Wholesaler <ArrowRight className="w-2.5 h-2.5" />
                            </Link>
                          )}
                        </div>
                      ) : (
                        <p className="pt-1.5 border-t border-slate-100 dark:border-zinc-800 text-[10.5px] text-slate-400 italic truncate">
                          Wholesaler unavailable
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Market Intelligence Row (renders real Pathway data only) */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <AITradeBrain />
          <TopWholesalers />
        </section>
      </div>
    </div>
  );
}
