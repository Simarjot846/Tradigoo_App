'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/lib/cart-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { TradigooTrustScore, type TrustScoreApiPayload } from '@/components/ui/tradigoo-trust-score';
import ProductCard from '@/components/marketplace/product-card';
import { FadeUp, StaggerGrid, StaggerItem } from '@/components/ui/motion-primitives';
import {
  ArrowLeft,
  Building2,
  MapPin,
  ShieldCheck,
  Calendar,
  Package,
  Search,
  X,
  AlertCircle,
  Lock,
  Store,
} from 'lucide-react';

interface WholesalerPublic {
  id: string;
  name: string | null;
  business_name: string;
  business_type: string | null;
  location: string | null;
  gst_verified: boolean;
  years_in_business: number | null;
  profile_image_url: string | null;
  business_description: string | null;
  created_at: string | null;
  successful_orders: number;
  active_listings: number;
  categories: string[];
}

export default function WholesalerProfileClient() {
  const params = useParams();
  const router = useRouter();
  const { addToCart } = useCart();

  const [wholesaler, setWholesaler] = useState<WholesalerPublic | null>(null);
  const [trustScore, setTrustScore] = useState<TrustScoreApiPayload | null>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    const rawId = params.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;
    if (!id || id === 'placeholder') {
      setLoading(false);
      setError('Wholesaler not specified');
      return;
    }

    const targetId: string = id;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/wholesalers/${encodeURIComponent(targetId)}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Wholesaler profile not found');
        }
        if (!cancelled) {
          setWholesaler(data.wholesaler || null);
          setTrustScore(data.trustScore || null);
          setProducts(Array.isArray(data.products) ? data.products : []);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Unable to load wholesaler profile');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'All' && String(p.category || '') !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q) ||
        String(p.description || '').toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          <div className="h-44 rounded-2xl bg-slate-200 dark:bg-zinc-800 animate-pulse" />
          <div className="h-40 rounded-2xl bg-slate-200 dark:bg-zinc-800 animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-64 rounded-2xl bg-slate-200 dark:bg-zinc-800 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !wholesaler) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex flex-col items-center justify-center px-4 py-16 text-center gap-4">
        <AlertCircle className="w-10 h-10 text-rose-500" />
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          {error || 'Wholesaler Profile Not Found'}
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-sm">
          This supplier profile may be unavailable or removed from the public directory.
        </p>
        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={() => router.back()}>
            Go Back
          </Button>
          <Button
            className="bg-[#1E3A8A] hover:bg-[#132245] text-white"
            onClick={() => router.push('/marketplace')}
          >
            Browse Marketplace
          </Button>
        </div>
      </div>
    );
  }

  const memberSinceYear = wholesaler.created_at
    ? new Date(wholesaler.created_at).getFullYear()
    : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 pb-24 md:pb-14 overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
        {/* Back Breadcrumb */}
        <nav className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-zinc-200 hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="flex items-center gap-2 truncate">
            <Link href="/dashboard" className="hover:underline">Home</Link>
            <span>/</span>
            <Link href="/marketplace" className="hover:underline">Marketplace</Link>
            <span>/</span>
            <span className="truncate font-medium text-slate-800 dark:text-zinc-200">
              {wholesaler.business_name}
            </span>
          </div>
        </nav>

        {/* Storefront Identity Hero */}
        <section className="rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs">
          <div className="h-24 sm:h-32 bg-gradient-to-r from-[#0B1220] via-[#132245] to-[#1E3A8A] relative border-b-2 border-[#C9A227]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-64 bg-[radial-gradient(circle_at_right,rgba(201,162,39,0.2)_0%,transparent_70%)]"
            />
          </div>

          <div className="px-5 sm:px-8 pb-6 sm:pb-7">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5 -mt-12 sm:-mt-14">
              <Avatar className="w-22 h-22 sm:w-26 sm:h-26 border-4 border-white dark:border-zinc-900 ring-1 ring-slate-200 dark:ring-zinc-700 shrink-0 shadow-sm">
                <AvatarImage src={wholesaler.profile_image_url || undefined} alt={wholesaler.business_name} />
                <AvatarFallback className="bg-[#0F172A] text-[#E5C158] text-2xl sm:text-3xl font-bold">
                  {wholesaler.business_name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0 space-y-2 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {wholesaler.business_name}
                  </h1>
                  {wholesaler.gst_verified && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      GST Verified
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
                  {wholesaler.business_type && (
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                      {wholesaler.business_type}
                    </span>
                  )}
                  {wholesaler.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                      {wholesaler.location}
                    </span>
                  )}
                  {wholesaler.years_in_business && wholesaler.years_in_business > 0 && (
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                      {wholesaler.years_in_business} {wholesaler.years_in_business === 1 ? 'year' : 'years'} in business
                    </span>
                  )}
                  {!wholesaler.years_in_business && memberSinceYear && (
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                      Member since {memberSinceYear}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Package className="w-4 h-4 text-slate-400 shrink-0" />
                    <strong className="text-slate-900 dark:text-white">{wholesaler.active_listings}</strong> active listings
                  </span>
                </div>
              </div>
            </div>

            {wholesaler.business_description && (
              <p className="mt-5 text-sm text-slate-600 dark:text-zinc-300 leading-relaxed max-w-3xl">
                {wholesaler.business_description}
              </p>
            )}

            {/* Category focus links */}
            {wholesaler.categories.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                <span className="font-semibold text-slate-700 dark:text-zinc-300 mr-1">Supplies:</span>
                {wholesaler.categories.map((cat, idx) => (
                  <span key={cat} className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className="font-medium text-[#1E3A8A] dark:text-[#E5C158] hover:underline"
                    >
                      {cat}
                    </button>
                    {idx < wholesaler.categories.length - 1 && (
                      <span className="text-slate-300 dark:text-zinc-700">·</span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Credibility + Safe Procurement Note */}
        <FadeUp>
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8">
            <TradigooTrustScore
              userId={wholesaler.id}
              data={trustScore}
              activeListings={wholesaler.active_listings}
            />
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Lock className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158]" />
                Escrow-Protected Ordering
              </div>
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                To protect both buyers and suppliers, direct phone numbers and private tax IDs are kept confidential. Place your order directly on any listing below for escrow protection, OTP-verified delivery, and 24-hour quality inspection.
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Fulfilled on Tradigoo
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                {wholesaler.successful_orders} {wholesaler.successful_orders === 1 ? 'order' : 'orders'}
              </span>
            </div>
          </div>
          </section>
        </FadeUp>

        {/* Full Public Product Catalogue */}
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Store className="w-5 h-5 text-[#1E3A8A] dark:text-[#E5C158]" />
                Supplier Catalogue
                <span className="text-sm font-semibold text-slate-400 dark:text-zinc-500 tabular-nums">
                  ({filteredProducts.length})
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                Every active wholesale listing directly from {wholesaler.business_name}.
              </p>
            </div>

            {products.length > 0 && (
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search this supplier's catalog..."
                  className="pl-9 pr-8 h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-xl text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    aria-label="Clear supplier search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {wholesaler.categories.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {['All', ...wholesaler.categories].map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-900 border-[#0F172A] dark:border-white'
                        : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-[#1E3A8A]/40'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {products.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center space-y-3">
              <Package className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                No active listings published yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto">
                {wholesaler.business_name} currently has no public products in stock. Explore other verified suppliers in the marketplace.
              </p>
              <Button
                variant="outline"
                onClick={() => router.push('/marketplace')}
                className="text-xs"
              >
                Browse Marketplace
              </Button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center space-y-2">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No products match your filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="text-xs font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <StaggerGrid className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
              {filteredProducts.map((product) => (
                <StaggerItem key={product.id} className="h-full">
                  <ProductCard product={product} addToCart={addToCart} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </section>
      </div>
    </div>
  );
}
