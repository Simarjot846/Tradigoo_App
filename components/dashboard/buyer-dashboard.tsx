'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { authFetch } from '@/lib/auth-fetch';
import { useCart } from '@/lib/cart-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ProductImage } from '@/components/ui/product-image';
import ProductCard from '@/components/marketplace/product-card';
import TopWholesalers from '@/components/dashboard/TopWholesalers';
import AITradeBrain from '@/components/dashboard/AITradeBrain';
import { PRODUCT_CATEGORIES } from '@/components/inventory/product-form-dialog';
import { FadeUp, StaggerGrid, StaggerItem } from '@/components/ui/motion-primitives';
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
      }
    } catch {
      setWholesalers([]);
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
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 pb-24 md:pb-14 overflow-x-hidden">
      {/* Storefront Hero Band — Clean, Search-First Shopping Destination */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B1220] via-[#0F172A] to-[#132245] text-white border-b-2 border-[#C9A227]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.16)_0%,transparent_70%)]"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-4 sm:space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E5C158]">
                {user?.business_name ? `${user.business_name} · B2B Storefront` : 'Tradigoo B2B Wholesale'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.25rem] font-bold tracking-tight leading-tight">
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
            className="flex items-center justify-between gap-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-[#1E3A8A]/50 px-4 py-3 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <ProductImage
                src={activeOrder.product?.image_url}
                alt={activeOrder.product?.name || 'Active order'}
                category={activeOrder.product?.category}
                aspect="square"
                className="w-10 h-10 rounded-lg border border-slate-200 dark:border-zinc-800 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  Active order: {activeOrder.product?.name || `#${activeOrder.id.slice(0, 8)}`}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate capitalize">
                  {String(activeOrder.status || '').replace(/_/g, ' ').toLowerCase()} ·{' '}
                  <span className="tabular-nums font-medium">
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

          <StaggerGrid className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3" stagger={0.025}>
            {categoryTiles.map((cat) => {
              const Icon = getCategoryIcon(cat.name);
              return (
                <StaggerItem key={cat.name}>
                  <Link
                    href={`/marketplace?category=${encodeURIComponent(cat.name)}`}
                    className="group rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-[#1E3A8A] dark:hover:border-[#C9A227]/60 hover:-translate-y-0.5 hover:shadow-sm p-3 flex flex-col items-center text-center gap-2 transition-all duration-200 h-full"
                  >
                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 group-hover:bg-[#0F172A] text-[#1E3A8A] dark:text-[#E5C158] group-hover:text-[#E5C158] flex items-center justify-center transition-colors duration-200">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 w-full">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {cat.name}
                      </p>
                      {cat.count > 0 && (
                        <p className="text-[10px] text-slate-500 dark:text-zinc-400 tabular-nums">
                          {cat.count} {cat.count === 1 ? 'listing' : 'listings'}
                        </p>
                      )}
                    </div>
                  </Link>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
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
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div
                  key={i}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3"
                >
                  <Skeleton className="aspect-[4/3] w-full rounded-xl" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-9 w-full rounded-lg" />
                </div>
              ))}
            </div>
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
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center space-y-2">
              <Store className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-base font-bold text-slate-900 dark:text-white">
                No active wholesale products available yet
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto">
                Verified wholesalers are publishing inventory. Check back soon or explore suppliers below.
              </p>
            </div>
          ) : (
            <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {featuredProducts.map((product) => (
                <StaggerItem key={product.id} className="h-full">
                  <ProductCard product={product} addToCart={addToCart} />
                </StaggerItem>
              ))}
            </StaggerGrid>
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
                  <Skeleton key={n} className="h-32 rounded-2xl" />
                ))}
              </div>
            ) : (
              <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4" stagger={0.04}>
                {wholesalers.map((w) => (
                  <StaggerItem key={w.id} className="h-full">
                    <Link
                      href={`/wholesaler/${encodeURIComponent(w.id)}`}
                      className="group rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-[#1E3A8A]/60 dark:hover:border-[#C9A227]/60 hover:shadow-md hover:-translate-y-0.5 p-4 flex flex-col justify-between gap-3 transition-all duration-200 h-full"
                    >
                    <div className="flex items-start gap-3">
                      <Avatar className="w-12 h-12 rounded-xl border border-slate-200 dark:border-zinc-800 shrink-0">
                        <AvatarImage src={w.profile_image_url || undefined} alt={w.business_name} />
                        <AvatarFallback className="rounded-xl bg-[#0F172A] text-[#E5C158] font-bold">
                          {w.business_name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] truncate">
                            {w.business_name}
                          </h3>
                          {w.gst_verified && (
                            <ShieldCheck
                              className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                              aria-label="GST Verified"
                            />
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          {w.location && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {w.location}
                            </span>
                          )}
                          {w.business_type && (
                            <span className="inline-flex items-center gap-1 truncate">
                              <Building2 className="w-3 h-3 shrink-0" />
                              {w.business_type}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-zinc-400 tabular-nums">
                        <strong className="text-slate-900 dark:text-white">{w.active_listings}</strong>{' '}
                        {w.active_listings === 1 ? 'listing' : 'listings'}
                        {w.successful_orders > 0 && ` · ${w.successful_orders} fulfilled`}
                      </span>
                      <span className="font-semibold text-[#1E3A8A] dark:text-[#E5C158] inline-flex items-center gap-1">
                        View Profile <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                    </Link>
                  </StaggerItem>
                ))}
              </StaggerGrid>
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
            <StaggerGrid className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {newlyAddedProducts.map((product) => (
                <StaggerItem key={`new-${product.id}`} className="h-full">
                  <ProductCard product={product} addToCart={addToCart} />
                </StaggerItem>
              ))}
            </StaggerGrid>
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
        <FadeUp>
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <AITradeBrain />
            <TopWholesalers />
          </section>
        </FadeUp>
      </div>
    </div>
  );
}
