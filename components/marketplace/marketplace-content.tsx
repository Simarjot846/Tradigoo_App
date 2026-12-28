'use client';

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useCart } from '@/lib/cart-context';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import {
  Search,
  ShieldCheck,
  X,
  SlidersHorizontal,
  RefreshCw,
  AlertTriangle,
  PackageSearch,
  LayoutGrid,
  List,
  MapPin,
  Building2,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import MarketplaceLoading from '@/app/marketplace/loading';
import ProductCard from '@/components/marketplace/product-card';

interface MarketplaceContentProps {
  initialProducts: any[];
}

const DEFAULT_MAX_PRICE = 200000;

export default function MarketplaceContent({ initialProducts }: MarketplaceContentProps) {
  const { loading: authLoading } = useAuth();
  const { addToCart } = useCart();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || 'all');
  const [sellerFilter, setSellerFilter] = useState(searchParams.get('sellerId') || 'all');
  const [locationFilter, setLocationFilter] = useState(searchParams.get('location') || 'all');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, DEFAULT_MAX_PRICE]);
  const userTouchedPriceRef = useRef(false);
  const [verifiedOnly, setVerifiedOnly] = useState(searchParams.get('verified') === 'true');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'relevance');
  const [moqFilter, setMoqFilter] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const [products, setProducts] = useState<any[]>(initialProducts);
  const [loadingProducts, setLoadingProducts] = useState(initialProducts.length === 0);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const PAGE_SIZE = 100;

  useEffect(() => {
    setCategoryFilter(searchParams.get('category') || 'all');
    setSellerFilter(searchParams.get('sellerId') || 'all');
    setLocationFilter(searchParams.get('location') || 'all');
    setVerifiedOnly(searchParams.get('verified') === 'true');
    const sortFromUrl = searchParams.get('sort');
    if (sortFromUrl) setSortBy(sortFromUrl);
    const searchFromUrl = searchParams.get('search');
    if (searchFromUrl !== null) {
      setSearchQuery(decodeURIComponent(searchFromUrl));
    }
  }, [searchParams]);

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    setFetchError(null);
    try {
      const res = await fetch(`/api/products?limit=${PAGE_SIZE}&offset=0`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to load marketplace catalog.');
      }
      const list = Array.isArray(data) ? data : [];
      setProducts(list);
      setHasMore(list.length >= PAGE_SIZE);
    } catch (err: any) {
      console.error('Marketplace fetch error:', err);
      setFetchError(err?.message || 'Unable to load products right now. Please retry.');
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const loadMoreProducts = useCallback(async () => {
    if (loadingMore || loadingProducts) return;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/products?limit=${PAGE_SIZE}&offset=${products.length}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to load more products.');
      }
      const list = Array.isArray(data) ? data : [];
      const existingIds = new Set(products.map((p) => p.id));
      setProducts((prev) => [...prev, ...list.filter((p: any) => !existingIds.has(p.id))]);
      setHasMore(list.length >= PAGE_SIZE);
    } catch (err: any) {
      console.error('Marketplace load-more error:', err);
      setFetchError(err?.message || 'Could not load more products. Please retry.');
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, loadingProducts, products.length, products]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const maxCatalogPrice = useMemo(() => {
    const highest = products.reduce((max, p) => Math.max(max, Number(p.base_price || 0)), 0);
    return Math.max(DEFAULT_MAX_PRICE, Math.ceil(highest / 5000) * 5000);
  }, [products]);

  useEffect(() => {
    if (!userTouchedPriceRef.current && maxCatalogPrice > priceRange[1]) {
      setPriceRange([0, maxCatalogPrice]);
    }
  }, [maxCatalogPrice, priceRange]);

  const categoriesWithCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      if (p.category) {
        counts.set(p.category, (counts.get(p.category) || 0) + 1);
      }
    }
    return [
      { name: 'all', count: products.length },
      ...Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([name, count]) => ({ name, count })),
    ];
  }, [products]);

  // Real unique locations extracted strictly from active product sellers
  const availableLocations = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const loc = String(p.seller?.location || '').trim();
      if (loc) counts.set(loc, (counts.get(loc) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [products]);

  // Real unique wholesalers extracted strictly from active products with valid public profiles
  const availableSellers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number; gstVerified: boolean }>();
    for (const p of products) {
      const id = String(p.seller?.id || '').trim();
      const name = String(p.seller?.business_name || p.seller?.name || '').trim();
      if (!id || !name) continue;
      if (!map.has(id)) {
        map.set(id, { id, name, count: 0, gstVerified: p.seller?.gst_verified === true });
      }
      map.get(id)!.count += 1;
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [products]);

  const hasStockFieldData = useMemo(
    () => products.some((p) => typeof p.stock_quantity === 'number' && Number.isFinite(p.stock_quantity)),
    [products]
  );

  const activeSellerObj = useMemo(
    () => (sellerFilter !== 'all' ? availableSellers.find((s) => s.id === sellerFilter) || null : null),
    [sellerFilter, availableSellers]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];

    return products
      .filter((p) => {
        if (terms.length > 0) {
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
          if (!terms.every((t) => haystack.includes(t))) return false;
        }

        if (categoryFilter !== 'all' && (p.category || '').toLowerCase() !== categoryFilter.toLowerCase()) {
          return false;
        }

        if (sellerFilter !== 'all' && String(p.seller_id || p.seller?.id || '') !== sellerFilter) {
          return false;
        }

        if (
          locationFilter !== 'all' &&
          String(p.seller?.location || '').trim().toLowerCase() !== locationFilter.toLowerCase()
        ) {
          return false;
        }

        const price = Number(p.base_price || 0);
        if (price < priceRange[0] || price > priceRange[1]) return false;

        if (verifiedOnly && p.seller?.gst_verified !== true) return false;

        if (inStockOnly) {
          if (p.is_active === false) return false;
          if (typeof p.stock_quantity === 'number' && p.stock_quantity <= 0) return false;
        }

        const moq = Number(p.min_order_quantity || 1);
        if (moqFilter === 'low' && moq >= 50) return false;
        if (moqFilter === 'medium' && (moq < 50 || moq > 200)) return false;
        if (moqFilter === 'high' && moq <= 200) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price-low') return Number(a.base_price || 0) - Number(b.base_price || 0);
        if (sortBy === 'price-high') return Number(b.base_price || 0) - Number(a.base_price || 0);
        if (sortBy === 'newest')
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        if (sortBy === 'moq-low')
          return Number(a.min_order_quantity || 1) - Number(b.min_order_quantity || 1);
        if (sortBy === 'fulfilled')
          return Number(b.seller?.successful_orders || 0) - Number(a.seller?.successful_orders || 0);
        return Number(b.demand_score || 0) - Number(a.demand_score || 0);
      });
  }, [
    products,
    searchQuery,
    categoryFilter,
    sellerFilter,
    locationFilter,
    priceRange,
    verifiedOnly,
    inStockOnly,
    moqFilter,
    sortBy,
  ]);

  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (sellerFilter !== 'all' ? 1 : 0) +
    (locationFilter !== 'all' ? 1 : 0) +
    (verifiedOnly ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (moqFilter ? 1 : 0) +
    (priceRange[0] > 0 || priceRange[1] < maxCatalogPrice ? 1 : 0);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    if (categoryFilter !== 'all') params.set('category', categoryFilter);
    if (sellerFilter !== 'all') params.set('sellerId', sellerFilter);
    if (locationFilter !== 'all') params.set('location', locationFilter);
    if (verifiedOnly) params.set('verified', 'true');
    const qs = params.toString();
    router.replace(qs ? `/marketplace?${qs}` : '/marketplace', { scroll: false });
  };

  const resetFilters = () => {
    userTouchedPriceRef.current = false;
    setCategoryFilter('all');
    setSellerFilter('all');
    setLocationFilter('all');
    setSearchQuery('');
    setPriceRange([0, maxCatalogPrice]);
    setMoqFilter(null);
    setVerifiedOnly(false);
    setInStockOnly(false);
    setSortBy('relevance');
    router.replace('/marketplace', { scroll: false });
  };

  if (authLoading && products.length === 0) {
    return <MarketplaceLoading />;
  }

  const FilterControls = () => (
    <div className="space-y-6 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
      {/* Category */}
      <div>
        <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2.5">
          Categories
        </h3>
        <div className="flex flex-col gap-0.5 text-sm">
          {categoriesWithCounts.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => {
                setCategoryFilter(cat.name);
                setIsMobileFilterOpen(false);
              }}
              className={`flex items-center justify-between text-left py-1.5 px-2.5 rounded-lg transition-colors ${
                categoryFilter.toLowerCase() === cat.name.toLowerCase()
                  ? 'bg-[#0F172A] text-white dark:bg-[#1E3A8A] font-semibold'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              <span className="truncate">{cat.name === 'all' ? 'All Categories' : cat.name}</span>
              <span className="text-xs opacity-75 tabular-nums ml-2 shrink-0">{cat.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="pt-4 border-t border-slate-100 dark:border-zinc-800">
        <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
          Unit Price Range (₹)
        </h3>
        <Slider
          min={0}
          max={maxCatalogPrice}
          step={500}
          value={priceRange}
          onValueChange={(val) => {
            userTouchedPriceRef.current = true;
            setPriceRange([val[0], val[1]]);
          }}
          className="my-4"
        />
        <div className="flex justify-between text-xs font-mono text-slate-500 dark:text-zinc-400 tabular-nums">
          <span>₹{priceRange[0].toLocaleString('en-IN')}</span>
          <span>₹{priceRange[1].toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* MOQ */}
      <div className="pt-4 border-t border-slate-100 dark:border-zinc-800">
        <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2.5">
          Minimum Order Qty
        </h3>
        <div className="flex flex-col gap-2">
          {[
            { id: 'low', label: 'Under 50 units' },
            { id: 'medium', label: '50 – 200 units' },
            { id: 'high', label: 'Above 200 units' },
          ].map((opt) => (
            <label key={opt.id} className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-zinc-400 cursor-pointer">
              <Checkbox
                checked={moqFilter === opt.id}
                onCheckedChange={(c) => setMoqFilter(c ? opt.id : null)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Location — rendered strictly when real seller locations exist */}
      {availableLocations.length > 0 && (
        <div className="pt-4 border-t border-slate-100 dark:border-zinc-800">
          <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2.5 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" /> Location
          </h3>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            aria-label="Filter by supplier location"
            className="w-full h-9 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 text-xs font-medium text-slate-700 dark:text-zinc-200"
          >
            <option value="all">All Locations ({availableLocations.length})</option>
            {availableLocations.map((loc) => (
              <option key={loc.name} value={loc.name}>
                {loc.name} ({loc.count})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Wholesaler — rendered strictly when real sellers exist */}
      {availableSellers.length > 1 && (
        <div className="pt-4 border-t border-slate-100 dark:border-zinc-800">
          <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2.5 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" /> Wholesaler
          </h3>
          <select
            value={sellerFilter}
            onChange={(e) => setSellerFilter(e.target.value)}
            aria-label="Filter by wholesaler"
            className="w-full h-9 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 text-xs font-medium text-slate-700 dark:text-zinc-200"
          >
            <option value="all">All Wholesalers ({availableSellers.length})</option>
            {availableSellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.count})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Availability & Verification */}
      <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 space-y-2.5">
        <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          Availability &amp; Verification
        </h3>
        <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-zinc-300 cursor-pointer">
          <Checkbox
            checked={verifiedOnly}
            onCheckedChange={(c) => setVerifiedOnly(Boolean(c))}
          />
          <span className="flex items-center gap-1.5">
            GST Verified Only
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </span>
        </label>
        {hasStockFieldData && (
          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-zinc-300 cursor-pointer">
            <Checkbox
              checked={inStockOnly}
              onCheckedChange={(c) => setInStockOnly(Boolean(c))}
            />
            <span>In Stock Only</span>
          </label>
        )}
      </div>

      <Button type="button" variant="outline" onClick={resetFilters} className="w-full text-xs">
        Reset All Filters
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen pb-24 md:pb-14 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 overflow-x-hidden">
      {/* Compact Storefront Search & Category Header */}
      <div className="bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-2.5 sm:gap-3">
            <form
              onSubmit={handleSearchSubmit}
              className="flex-1 flex items-center h-11 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-300 dark:border-zinc-700 focus-within:border-[#1E3A8A] focus-within:ring-2 focus-within:ring-[#1E3A8A]/15 overflow-hidden"
            >
              <Search className="w-4 h-4 text-slate-400 ml-3.5 shrink-0" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products, categories, suppliers, or city..."
                className="border-0 bg-transparent shadow-none focus-visible:ring-0 h-full text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <Button
                type="submit"
                className="h-full rounded-none px-5 bg-[#1E3A8A] hover:bg-[#132245] text-white text-xs sm:text-sm font-semibold"
              >
                Search
              </Button>
            </form>

            <div className="flex items-center justify-between md:justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsMobileFilterOpen(true)}
                className="md:hidden h-10 gap-1.5 text-xs font-semibold rounded-xl"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#1E3A8A] text-white text-[10px] font-bold">
                    {activeFilterCount}
                  </span>
                )}
              </Button>

              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[180px] sm:w-[195px] h-10 text-xs sm:text-sm bg-white dark:bg-zinc-950 border-slate-300 dark:border-zinc-700 rounded-xl">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="relevance">Featured &amp; Demand</SelectItem>
                  <SelectItem value="fulfilled">Most Fulfilled Suppliers</SelectItem>
                  <SelectItem value="price-low">Price: Low to High</SelectItem>
                  <SelectItem value="price-high">Price: High to Low</SelectItem>
                  <SelectItem value="moq-low">Lowest MOQ</SelectItem>
                  <SelectItem value="newest">Newest Listings</SelectItem>
                </SelectContent>
              </Select>

              {/* Desktop Grid/List Switcher */}
              <div className="hidden sm:inline-flex items-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  className={`p-2 rounded-lg transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#0F172A] text-white dark:bg-[#1E3A8A]'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  className={`p-2 rounded-lg transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[#0F172A] text-white dark:bg-[#1E3A8A]'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Quick Category Strip */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {categoriesWithCounts.map((cat) => {
              const active = categoryFilter.toLowerCase() === cat.name.toLowerCase();
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setCategoryFilter(cat.name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors border flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#0F172A] dark:bg-white text-white dark:text-slate-900 border-[#0F172A] dark:border-white'
                      : 'bg-slate-50 dark:bg-zinc-950 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-[#1E3A8A]/40'
                  }`}
                >
                  <span>{cat.name === 'all' ? 'All Categories' : cat.name}</span>
                  <span className={`text-[10px] tabular-nums ${active ? 'text-[#E5C158] dark:text-slate-600' : 'text-slate-400'}`}>
                    ({cat.count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col md:flex-row gap-6">
        <aside className="w-64 shrink-0 hidden md:block">
          <FilterControls />
        </aside>

        <div className="flex-1 min-w-0 space-y-4">
          {/* Active Wholesaler Storefront Banner when filtered by sellerId */}
          {activeSellerObj && (
            <div className="rounded-xl bg-[#0F172A] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-4 h-4 text-[#E5C158] shrink-0" />
                <span className="text-xs sm:text-sm font-semibold truncate">
                  Viewing catalog from {activeSellerObj.name}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0 text-xs">
                <Link
                  href={`/wholesaler/${encodeURIComponent(activeSellerObj.id)}`}
                  className="font-bold text-[#E5C158] hover:underline"
                >
                  View Business Profile
                </Link>
                <button
                  type="button"
                  onClick={() => setSellerFilter('all')}
                  className="text-slate-300 hover:text-white"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Results Summary & Active Chips */}
          {!loadingProducts && !fetchError && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl px-4 py-2.5">
              <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
                Showing <span className="font-bold text-slate-900 dark:text-white tabular-nums">{filteredProducts.length}</span>{' '}
                of <span className="font-semibold tabular-nums">{products.length}</span> wholesale listings
                {categoryFilter !== 'all' && (
                  <>
                    {' '}in <span className="font-semibold text-[#1E3A8A] dark:text-[#E5C158]">{categoryFilter}</span>
                  </>
                )}
              </p>

              {activeFilterCount > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-[11px] font-medium text-slate-700 dark:text-zinc-200"
                    >
                      &ldquo;{searchQuery.trim()}&rdquo; <X className="w-3 h-3" />
                    </button>
                  )}
                  {locationFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setLocationFilter('all')}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-[11px] font-medium text-slate-700 dark:text-zinc-200"
                    >
                      {locationFilter} <X className="w-3 h-3" />
                    </button>
                  )}
                  {verifiedOnly && (
                    <button
                      type="button"
                      onClick={() => setVerifiedOnly(false)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      GST Verified <X className="w-3 h-3" />
                    </button>
                  )}
                  {inStockOnly && (
                    <button
                      type="button"
                      onClick={() => setInStockOnly(false)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      In Stock <X className="w-3 h-3" />
                    </button>
                  )}
                  {moqFilter && (
                    <button
                      type="button"
                      onClick={() => setMoqFilter(null)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/15 text-[11px] font-medium text-[#1E3A8A] dark:text-blue-300"
                    >
                      MOQ: {moqFilter} <X className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline ml-1"
                  >
                    Clear all
                  </button>
                </div>
              )}
            </div>
          )}

          {fetchError ? (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-white dark:bg-zinc-900 p-8 text-center">
              <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
                Could not load marketplace catalog
              </h3>
              <p className="text-sm text-slate-500 dark:text-zinc-400 mb-5">{fetchError}</p>
              <Button onClick={fetchProducts} className="bg-[#1E3A8A] hover:bg-[#132245] text-white gap-2">
                <RefreshCw className="w-4 h-4" /> Retry Loading
              </Button>
            </div>
          ) : loadingProducts ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div
                  key={n}
                  className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 space-y-3"
                >
                  <div className="aspect-[4/3] w-full rounded-xl bg-slate-200 dark:bg-zinc-800 animate-pulse" />
                  <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-zinc-800 animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-zinc-800 animate-pulse" />
                  <div className="h-8 w-full rounded-lg bg-slate-200 dark:bg-zinc-800 animate-pulse" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center">
              <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-500 flex items-center justify-center mx-auto mb-3">
                <PackageSearch className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
                No matching wholesale products
              </h3>
              <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-md mx-auto mb-5">
                {searchQuery
                  ? `No listings matched "${searchQuery}". Try broadening your keywords or clearing active filters.`
                  : 'No active listings matched the selected filters.'}
              </p>
              <Button variant="outline" onClick={resetFilters}>
                Clear Search &amp; Filters
              </Button>
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-4">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} addToCart={addToCart} layout="list" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} addToCart={addToCart} layout="grid" />
              ))}
            </div>
          )}

          {hasMore && !loadingProducts && !fetchError && filteredProducts.length > 0 && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={loadMoreProducts}
                disabled={loadingMore}
                className="h-11 px-6 rounded-xl border-slate-300 dark:border-zinc-700 text-sm font-semibold gap-2"
              >
                {loadingMore ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Loading...
                  </>
                ) : (
                  <>Load More Products</>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {isMobileFilterOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setIsMobileFilterOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 w-[86%] max-w-[340px] bg-white dark:bg-zinc-950 border-l border-slate-200 dark:border-zinc-800 p-5 flex flex-col overflow-y-auto shadow-2xl pt-safe pb-safe">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-zinc-800 mb-4">
              <span className="font-bold text-base">Filter Catalog</span>
              <button type="button" onClick={() => setIsMobileFilterOpen(false)} className="p-1.5 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1">
              <FilterControls />
            </div>
            <Button
              type="button"
              onClick={() => setIsMobileFilterOpen(false)}
              className="w-full mt-4 h-11 bg-[#1E3A8A] hover:bg-[#132245] text-white font-semibold shrink-0"
            >
              Show {filteredProducts.length} Results
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
