'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useCart } from '@/lib/cart-context';
import { calculateItemPricing } from '@/lib/tax';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ProductImage } from '@/components/ui/product-image';
import { QuantitySelector } from '@/components/ui/quantity-selector';
import { motion } from 'framer-motion';
import ProductCard from '@/components/marketplace/product-card';
import { FadeUp, TRADIGOO_EASE } from '@/components/ui/motion-primitives';
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  ShoppingCart,
  Clock,
  Truck,
  Building2,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Play,
  Package,
  AlertCircle,
  Calendar,
  Award,
  Zap,
} from 'lucide-react';

interface ProductMediaItem {
  id: string;
  public_url: string;
  media_type: 'image' | 'video';
  is_primary?: boolean;
}

interface WholesalerTrustSummary {
  score: number;
  completedOrders: number;
  totalOrders: number;
  disputedOrders: number;
  gstVerified: boolean;
  label?: string;
}

export default function ProductDetailClient() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const router = useRouter();
  const params = useParams();
  const galleryRef = useRef<HTMLDivElement>(null);

  const [product, setProduct] = useState<any | null>(null);
  const [sellerTrust, setSellerTrust] = useState<WholesalerTrustSummary | null>(null);
  const [sellerProducts, setSellerProducts] = useState<any[]>([]);
  const [relatedProducts, setRelatedProducts] = useState<any[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetchProduct() {
      const id = Array.isArray(params.id) ? params.id[0] : params.id;
      if (!id || id === 'placeholder') {
        setLoadingProduct(false);
        return;
      }

      setLoadingProduct(true);
      setErrorMessage(null);
      setActiveMediaIdx(0);
      setSelectedVariant(null);
      setSellerTrust(null);
      setSellerProducts([]);
      setRelatedProducts([]);

      try {
        const res = await fetch(`/api/products/${encodeURIComponent(id)}`, { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Product not found');
        }
        if (cancelled) return;

        setProduct(data);
        setQuantity(Math.max(1, Number(data.min_order_quantity || 1)));

        // Record genuine recently viewed item locally
        try {
          const storageKey = 'tradigoo_recently_viewed';
          const raw = localStorage.getItem(storageKey);
          const existing = raw ? JSON.parse(raw) : [];
          const snapshot = {
            id: data.id,
            name: data.name,
            category: data.category,
            base_price: data.base_price,
            min_order_quantity: data.min_order_quantity,
            unit: data.unit,
            image_url: data.image_url,
            seller_id: data.seller?.id || null,
            seller_name: data.seller?.business_name || data.seller?.name || null,
            seller_location: data.seller?.location || null,
            seller_image_url: data.seller?.profile_image_url || null,
            seller_gst_verified: data.seller?.gst_verified === true,
            viewed_at: new Date().toISOString(),
          };
          const filtered = Array.isArray(existing)
            ? existing.filter((item: any) => item && item.id && item.id !== data.id)
            : [];
          localStorage.setItem(storageKey, JSON.stringify([snapshot, ...filtered].slice(0, 6)));
        } catch {}

        if (Array.isArray(data.variants) && data.variants.length > 0) {
          setSelectedVariant(String(data.variants[0]?.name || data.variants[0] || ''));
        }

        // Parallel fetch: real wholesaler Trust Score, same-wholesaler catalogue, related category items
        const tasks: Promise<void>[] = [];

        if (data.seller_id) {
          tasks.push(
            fetch(`/api/trust-score/${encodeURIComponent(data.seller_id)}`, { cache: 'no-store' })
              .then(async (r) => {
                if (!r.ok) return;
                const ts = await r.json();
                if (!cancelled && ts && typeof ts.score === 'number') {
                  setSellerTrust({
                    score: ts.score,
                    completedOrders: Number(ts.completedOrders || 0),
                    totalOrders: Number(ts.totalOrders || 0),
                    disputedOrders: Number(ts.disputedOrders || 0),
                    gstVerified: Boolean(ts.gstVerified),
                    label: ts.label,
                  });
                }
              })
              .catch(() => {})
          );

          tasks.push(
            fetch(
              `/api/products?sellerId=${encodeURIComponent(data.seller_id)}&excludeId=${encodeURIComponent(id)}&limit=4`,
              { cache: 'no-store' }
            )
              .then(async (r) => {
                if (!r.ok) return;
                const list = await r.json();
                if (!cancelled && Array.isArray(list)) setSellerProducts(list);
              })
              .catch(() => {})
          );
        }

        if (data.category) {
          tasks.push(
            fetch(
              `/api/products?category=${encodeURIComponent(data.category)}&excludeId=${encodeURIComponent(id)}&limit=4`,
              { cache: 'no-store' }
            )
              .then(async (r) => {
                if (!r.ok) return;
                const relData = await r.json();
                if (!cancelled && Array.isArray(relData)) setRelatedProducts(relData);
              })
              .catch(() => {})
          );
        }

        await Promise.all(tasks);
      } catch (err: any) {
        if (!cancelled) {
          setErrorMessage(err?.message || 'Unable to load product details');
        }
      } finally {
        if (!cancelled) setLoadingProduct(false);
      }
    }

    fetchProduct();
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  const scrollToMediaIndex = (idx: number) => {
    setActiveMediaIdx(idx);
    const el = galleryRef.current;
    if (el) {
      el.scrollTo({ left: el.clientWidth * idx, behavior: 'smooth' });
    }
  };

  if (loadingProduct) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          <div className="h-4 w-48 rounded skeleton-shimmer" />
          <div className="grid lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 aspect-[4/3] rounded-2xl skeleton-shimmer" />
            <div className="lg:col-span-6 space-y-4">
              <div className="h-8 w-3/4 rounded skeleton-shimmer" />
              <div className="h-24 w-full rounded skeleton-shimmer" />
              <div className="h-56 w-full rounded-2xl skeleton-shimmer" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!product || errorMessage) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-zinc-950 px-4 text-center gap-4">
        <AlertCircle className="w-10 h-10 text-rose-500" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          {errorMessage || 'Product Not Found'}
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.back()}>
            Go Back
          </Button>
          <Button
            className="bg-[#1E3A8A] hover:bg-[#132245] text-white"
            onClick={() => router.push('/marketplace')}
          >
            Back to Marketplace
          </Button>
        </div>
      </div>
    );
  }

  const mediaList: ProductMediaItem[] =
    Array.isArray(product.media) && product.media.length > 0
      ? product.media
      : product.image_url
      ? [{ id: 'cover', public_url: product.image_url, media_type: 'image', is_primary: true }]
      : [];

  const moq = Math.max(1, Number(product.min_order_quantity || 1));
  const unitPrice = Number(product.base_price || 0);
  const stockQty =
    typeof product.stock_quantity === 'number' && Number.isFinite(product.stock_quantity)
      ? Math.max(0, Math.floor(product.stock_quantity))
      : undefined;
  const isOutOfStock = stockQty === 0 || product.is_active === false;
  const pricing = calculateItemPricing(unitPrice, Math.max(moq, quantity), product.category);
  const seller = product.seller || {};
  const rawSellerName = String(seller.business_name || seller.name || '').trim();
  const sellerId = String(seller.id || product.seller_id || '').trim();
  const hasSellerProfile = Boolean(seller.id && rawSellerName);
  const wholesalerHref = hasSellerProfile ? `/wholesaler/${encodeURIComponent(sellerId)}` : null;
  const sellerMemberSinceYear = seller.created_at ? new Date(seller.created_at).getFullYear() : null;
  const sellerGstVerified = hasSellerProfile && seller.gst_verified === true;

  const specsEntries =
    product.specifications &&
    typeof product.specifications === 'object' &&
    !Array.isArray(product.specifications)
      ? Object.entries(product.specifications).filter(([k, v]) => k && v !== null && v !== '')
      : [];

  const hasSpecifications =
    specsEntries.length > 0 || Boolean(product.batch_number) || Boolean(product.expiry_date) || Boolean(product.unit);

  const handleBuyNow = () => {
    if (isOutOfStock) {
      toast.error('This product is currently out of stock.');
      return;
    }
    if (quantity < moq) {
      toast.error(`Minimum order quantity is ${moq} ${product.unit || 'units'}.`);
      return;
    }
    if (stockQty !== undefined && quantity > stockQty) {
      toast.error(`Only ${stockQty} ${product.unit || 'units'} available in stock.`);
      return;
    }
    if (user?.id && product.seller_id === user.id) {
      toast.error('You cannot place an order for your own product listing.');
      return;
    }
    if (user?.role === 'wholesaler') {
      toast.info('Switch to a Retailer account to place wholesale orders.');
      return;
    }
    const expectedMarginPct = Number(product.expected_margin || 18);
    sessionStorage.setItem(
      'pendingOrder',
      JSON.stringify({
        product_id: product.id,
        product_name: product.name,
        category: product.category,
        seller_id: product.seller_id,
        quantity,
        unit_price: unitPrice,
        unit: product.unit || 'unit',
        image_url: product.image_url || null,
        variant: selectedVariant,
        subtotal: pricing.taxableAmount,
        gst_rate: pricing.gstRate,
        gst_amount: pricing.gstAmount,
        total_amount: pricing.totalAmount,
        expected_profit: Math.round(pricing.taxableAmount * (expectedMarginPct / 100)),
      })
    );
    if (!user) {
      router.push('/auth/login?redirect=/order/confirm');
      return;
    }
    router.push('/order/confirm');
  };

  const handleAddToCart = async () => {
    if (isOutOfStock) {
      toast.error('This product is currently out of stock.');
      return;
    }
    if (quantity < moq) {
      toast.error(`Minimum order quantity is ${moq} ${product.unit || 'units'}.`);
      return;
    }
    if (stockQty !== undefined && quantity > stockQty) {
      toast.error(`Only ${stockQty} ${product.unit || 'units'} available in stock.`);
      return;
    }
    setAddingToCart(true);
    try {
      await addToCart(product.id, quantity);
    } finally {
      setAddingToCart(false);
    }
  };

  const sellerName = rawSellerName || null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 pb-36 md:pb-16 overflow-x-hidden page-enter">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-8 space-y-8 sm:space-y-10">
        {/* Breadcrumb */}
        <nav className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-zinc-400">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-zinc-200 hover:text-[#1E3A8A] dark:hover:text-[#E5C158] shrink-0"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <div className="flex items-center gap-1.5 truncate">
            <Link href="/dashboard" className="hover:underline hidden sm:inline">Home</Link>
            <span className="hidden sm:inline">/</span>
            <Link href="/marketplace" className="hover:underline">Marketplace</Link>
            {product.category && (
              <>
                <span>/</span>
                <Link
                  href={`/marketplace?category=${encodeURIComponent(product.category)}`}
                  className="hover:underline truncate"
                >
                  {product.category}
                </Link>
              </>
            )}
          </div>
        </nav>

        {/* Top Two-Column Amazon-Inspired PDP Layout */}
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          {/* SECTION A — Sticky Swipeable Product Media Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-4">
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs">
              <div className="relative">
                {mediaList.length > 0 ? (
                  <div
                    ref={galleryRef}
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      if (el.clientWidth > 0) {
                        const idx = Math.round(el.scrollLeft / el.clientWidth);
                        if (idx !== activeMediaIdx && idx >= 0 && idx < mediaList.length) {
                          setActiveMediaIdx(idx);
                        }
                      }
                    }}
                    className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
                  >
                    {mediaList.map((item, idx) => (
                      <div
                        key={item.id || idx}
                        className="w-full shrink-0 snap-center aspect-[4/3] bg-slate-100 dark:bg-zinc-950 flex items-center justify-center"
                      >
                        {item.media_type === 'video' ? (
                          <video
                            src={item.public_url}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-contain bg-black"
                          />
                        ) : (
                          <ProductImage
                            src={item.public_url}
                            alt={`${product.name} - Image ${idx + 1}`}
                            category={product.category}
                            aspect="4/3"
                            showFallbackLabel
                          />
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <ProductImage
                    src={null}
                    alt={product.name}
                    category={product.category}
                    aspect="4/3"
                    showFallbackLabel
                  />
                )}

                {mediaList.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous media"
                      onClick={() =>
                        scrollToMediaIndex((activeMediaIdx - 1 + mediaList.length) % mediaList.length)
                      }
                      className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 dark:bg-zinc-900/95 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white items-center justify-center shadow-sm hover:bg-white"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next media"
                      onClick={() => scrollToMediaIndex((activeMediaIdx + 1) % mediaList.length)}
                      className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 dark:bg-zinc-900/95 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white items-center justify-center shadow-sm hover:bg-white"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>

                    <div className="absolute bottom-3 right-3 bg-[#0F172A]/85 text-white text-[11px] font-mono px-2.5 py-0.5 rounded-md tabular-nums">
                      {activeMediaIdx + 1} / {mediaList.length}
                    </div>
                  </>
                )}
              </div>

              {/* Thumbnail Strip */}
              {mediaList.length > 1 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar p-3 border-t border-slate-100 dark:border-zinc-800">
                  {mediaList.map((item, idx) => (
                    <button
                      key={item.id || idx}
                      type="button"
                      onClick={() => scrollToMediaIndex(idx)}
                      aria-label={`View media ${idx + 1}`}
                      className={`relative w-16 h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                        idx === activeMediaIdx
                          ? 'border-transparent opacity-100'
                          : 'border-slate-200 dark:border-zinc-700 opacity-70 hover:opacity-100'
                      }`}
                    >
                      {idx === activeMediaIdx && (
                        <motion.span
                          layoutId="activeMediaThumb"
                          transition={{ duration: 0.2, ease: TRADIGOO_EASE }}
                          className="absolute inset-0 rounded-lg border-2 border-[#C9A227] z-10 pointer-events-none"
                        />
                      )}
                      {item.media_type === 'video' ? (
                        <div className="w-full h-full bg-[#0F172A] flex items-center justify-center text-white">
                          <Play className="w-5 h-5 text-[#E5C158] fill-current" />
                        </div>
                      ) : (
                        <img
                          src={item.public_url}
                          alt={`Thumbnail ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Slide Indicator Dots (mobile-friendly cue) */}
            {mediaList.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 sm:hidden">
                {mediaList.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => scrollToMediaIndex(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === activeMediaIdx ? 'w-5 bg-[#1E3A8A] dark:bg-[#C9A227]' : 'w-1.5 bg-slate-300 dark:bg-zinc-700'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* SECTIONS B & C — Product Info, Price & Ordering */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Link
                  href={`/marketplace?category=${encodeURIComponent(product.category || '')}`}
                  className="font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-[#E5C158] hover:underline"
                >
                  {product.category || 'Wholesale'}
                </Link>
                {sellerGstVerified && (
                  <>
                    <span className="text-slate-300 dark:text-zinc-700">·</span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" /> GST Verified Supplier
                    </span>
                  </>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                {product.name}
              </h1>

              {wholesalerHref && sellerName ? (
                <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
                  Sold by{' '}
                  <Link
                    href={wholesalerHref}
                    className="font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline"
                  >
                    {sellerName}
                  </Link>
                  {seller.location ? ` · ${seller.location}` : ''}
                </p>
              ) : (
                <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 italic">
                  Wholesaler profile currently unavailable
                </p>
              )}
            </div>

            {/* Key Trade Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-zinc-400">Unit Price</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  ₹{unitPrice.toLocaleString('en-IN')}
                </p>
                <p className="text-[10px] text-slate-500 font-mono">per {product.unit || 'unit'}</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-zinc-400">Min Order</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {moq}
                </p>
                <p className="text-[10px] text-slate-500">{product.unit || 'units'}</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-zinc-400">Availability</p>
                <p
                  className={`text-lg font-bold mt-0.5 tabular-nums ${
                    isOutOfStock
                      ? 'text-rose-600'
                      : stockQty !== undefined && stockQty <= 10
                      ? 'text-amber-600'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {isOutOfStock ? 'Out' : stockQty !== undefined ? stockQty : 'In Stock'}
                </p>
                <p className="text-[10px] text-slate-500">
                  {isOutOfStock ? 'Unavailable' : stockQty !== undefined ? 'units left' : 'Ready to order'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-zinc-400">GST Rate</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {pricing.gstRate}%
                </p>
                <p className="text-[10px] text-slate-500">Tax invoice</p>
              </div>
            </div>

            {/* Variants (rendered only when real variants exist) */}
            {Array.isArray(product.variants) && product.variants.length > 0 && (
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                  Available Options
                </Label>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant: any, i: number) => {
                    const label = String(variant?.name || variant || '');
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedVariant(label)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                          selectedVariant === label
                            ? 'border-[#0F172A] bg-[#0F172A] text-white dark:border-[#C9A227] dark:bg-[#1E3A8A]'
                            : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 hover:border-slate-400'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ordering Panel */}
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
              <div>
                <Label className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-2 block">
                  Order Quantity ({product.unit || 'units'}) · MOQ {moq}
                  {stockQty !== undefined ? ` · Max ${stockQty}` : ''}
                </Label>
                <QuantitySelector
                  value={quantity}
                  min={moq}
                  max={stockQty}
                  unit={product.unit || 'units'}
                  disabled={isOutOfStock}
                  onChange={setQuantity}
                  onValidationMessage={(msg) => toast.info(msg)}
                />
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 p-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                  <span>
                    Subtotal ({quantity} × ₹{unitPrice.toLocaleString('en-IN')})
                  </span>
                  <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                    ₹{pricing.taxableAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                  <span>GST ({pricing.gstRate}%)</span>
                  <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                    ₹{pricing.gstAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-slate-200 dark:border-zinc-800 flex justify-between items-center">
                  <span className="font-bold text-slate-900 dark:text-white">Escrow Total</span>
                  <span className="text-xl font-bold text-[#1E3A8A] dark:text-[#E5C158] tabular-nums">
                    ₹{pricing.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <Button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isOutOfStock || quantity < moq || addingToCart}
                  className="flex-1 h-12 bg-[#1E3A8A] hover:bg-[#132245] text-white font-semibold rounded-xl"
                >
                  <ShoppingCart className="w-4 h-4 mr-2 text-[#E5C158]" />
                  {addingToCart ? 'Adding...' : isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
                </Button>
                <Button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={isOutOfStock || quantity < moq}
                  className="flex-1 h-12 bg-[#C9A227] hover:bg-[#E5C158] text-slate-950 font-bold rounded-xl"
                >
                  <Zap className="w-4 h-4 mr-2" />
                  Buy Now (Escrow)
                </Button>
              </div>

              {/* Assurance Row */}
              <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  Escrow protected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                  24h inspection
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                  OTP delivery
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION D — Description & Structured Specifications */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className={`${hasSpecifications ? 'lg:col-span-7' : 'lg:col-span-12'} rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-3`}>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Product Description
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
              {product.description?.trim() ||
                'Direct B2B wholesale listing protected by Tradigoo Escrow with GST-compliant invoicing and OTP-verified delivery.'}
            </p>
          </div>

          {hasSpecifications && (
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 dark:bg-zinc-950/60 border-b border-slate-200 dark:border-zinc-800 flex items-center gap-2">
                <Package className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158]" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Specifications
                </h2>
              </div>
              <dl className="divide-y divide-slate-100 dark:divide-zinc-800 text-sm">
                <div className="grid grid-cols-5 gap-3 px-5 py-2.5">
                  <dt className="col-span-2 text-slate-500 dark:text-zinc-400">Category</dt>
                  <dd className="col-span-3 text-slate-900 dark:text-white font-semibold">
                    {product.category}
                  </dd>
                </div>
                <div className="grid grid-cols-5 gap-3 px-5 py-2.5">
                  <dt className="col-span-2 text-slate-500 dark:text-zinc-400">Unit</dt>
                  <dd className="col-span-3 text-slate-900 dark:text-white font-semibold">
                    {product.unit || 'unit'}
                  </dd>
                </div>
                <div className="grid grid-cols-5 gap-3 px-5 py-2.5">
                  <dt className="col-span-2 text-slate-500 dark:text-zinc-400">MOQ</dt>
                  <dd className="col-span-3 text-slate-900 dark:text-white font-semibold tabular-nums">
                    {moq} {product.unit || 'units'}
                  </dd>
                </div>
                {specsEntries.map(([key, val]) => (
                  <div key={key} className="grid grid-cols-5 gap-3 px-5 py-2.5">
                    <dt className="col-span-2 text-slate-500 dark:text-zinc-400">{key}</dt>
                    <dd className="col-span-3 text-slate-900 dark:text-white font-semibold">
                      {String(val)}
                    </dd>
                  </div>
                ))}
                {product.batch_number && (
                  <div className="grid grid-cols-5 gap-3 px-5 py-2.5">
                    <dt className="col-span-2 text-slate-500 dark:text-zinc-400">Batch Number</dt>
                    <dd className="col-span-3 text-slate-900 dark:text-white font-mono">
                      {product.batch_number}
                    </dd>
                  </div>
                )}
                {product.expiry_date && (
                  <div className="grid grid-cols-5 gap-3 px-5 py-2.5">
                    <dt className="col-span-2 text-slate-500 dark:text-zinc-400">Expiry Date</dt>
                    <dd className="col-span-3 text-slate-900 dark:text-white tabular-nums">
                      {String(product.expiry_date).slice(0, 10)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </section>

        {/* SECTION E — Dedicated "Sold By" Wholesaler Profile Card */}
        <FadeUp>
          <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#0F172A] via-[#132245] to-[#1E3A8A] text-white flex items-center justify-between gap-2 border-b-2 border-[#C9A227]">
            <span className="text-xs font-bold uppercase tracking-wider text-[#E5C158]">
              Sold By
            </span>
            {wholesalerHref && (
              <Link
                href={wholesalerHref}
                className="text-xs font-semibold text-white hover:text-[#E5C158] inline-flex items-center gap-1"
              >
                Full Storefront <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {hasSellerProfile && sellerName ? (
            <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-start gap-4 min-w-0">
                <Avatar className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border border-slate-200 dark:border-zinc-700 shrink-0">
                  <AvatarImage src={seller.profile_image_url || undefined} alt={sellerName} />
                  <AvatarFallback className="rounded-2xl bg-[#0F172A] text-[#E5C158] text-xl font-bold">
                    {sellerName.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                      {sellerName}
                    </h3>
                    {sellerGstVerified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" /> GST Verified
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-slate-600 dark:text-zinc-400">
                    {seller.business_type && (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {seller.business_type}
                      </span>
                    )}
                    {seller.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {seller.location}
                      </span>
                    )}
                    {typeof seller.years_in_business === 'number' && seller.years_in_business > 0 ? (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {seller.years_in_business} {seller.years_in_business === 1 ? 'yr' : 'yrs'} in business
                      </span>
                    ) : sellerMemberSinceYear ? (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        Member since {sellerMemberSinceYear}
                      </span>
                    ) : null}
                  </div>

                  {seller.business_description && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 leading-relaxed line-clamp-3 max-w-2xl">
                      {seller.business_description}
                    </p>
                  )}

                  <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                    {sellerTrust && (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E3A8A] dark:text-[#E5C158]">
                        <Award className="w-3.5 h-3.5" />
                        Trust Score: {sellerTrust.score.toLocaleString('en-IN')} pts
                      </span>
                    )}
                    <span className="text-slate-600 dark:text-zinc-400">
                      <strong className="text-slate-900 dark:text-white">
                        {sellerTrust?.completedOrders ?? Number(seller.successful_orders || 0)}
                      </strong>{' '}
                      completed orders (+50 pts each)
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                {wholesalerHref && (
                  <Button asChild className="h-10 px-5 bg-[#1E3A8A] hover:bg-[#132245] text-white font-semibold rounded-xl text-xs sm:text-sm">
                    <Link href={wholesalerHref}>View Wholesaler Profile</Link>
                  </Button>
                )}
                {sellerId && (
                  <Button asChild variant="outline" className="h-10 px-4 rounded-xl text-xs sm:text-sm">
                    <Link href={`/marketplace?sellerId=${encodeURIComponent(sellerId)}`}>
                      All Products
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="p-5 sm:p-6 flex items-center gap-3.5 text-slate-600 dark:text-zinc-400">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-slate-400" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                  Wholesaler profile currently unavailable
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  The seller&apos;s public business profile could not be loaded for this listing. No placeholder information is shown.
                </p>
              </div>
            </div>
          )}
          </section>
        </FadeUp>

        {/* SECTION F — More from this Wholesaler */}
        {sellerProducts.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-2">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {sellerName ? `More from ${sellerName}` : 'More from this Wholesaler'}
              </h2>
              {wholesalerHref && (
                <Link
                  href={wholesalerHref}
                  className="text-xs sm:text-sm font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  View Store <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 stagger">
              {sellerProducts.map((sp) => (
                <ProductCard key={`seller-${sp.id}`} product={sp} addToCart={addToCart} />
              ))}
            </div>
          </section>
        )}

        {/* Related Products in same category */}
        {relatedProducts.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-2">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                Similar in {product.category}
              </h2>
              <Link
                href={`/marketplace?category=${encodeURIComponent(product.category)}`}
                className="text-xs sm:text-sm font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                See All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 stagger">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} addToCart={addToCart} />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Sticky Mobile Action Bar (above bottom tab nav) */}
      <div className="md:hidden fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-30 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-slate-200 dark:border-zinc-800 px-4 py-2.5 flex items-center gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase font-semibold text-slate-500">Total incl. GST</p>
          <p className="text-base font-bold text-[#1E3A8A] dark:text-[#E5C158] tabular-nums truncate">
            ₹{pricing.totalAmount.toLocaleString('en-IN')}
          </p>
        </div>
        <Button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock || quantity < moq || addingToCart}
          className="flex-1 h-10 bg-[#1E3A8A] hover:bg-[#132245] text-white font-semibold rounded-xl text-xs"
        >
          <ShoppingCart className="w-3.5 h-3.5 mr-1.5 text-[#E5C158]" />
          {addingToCart ? 'Adding...' : isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
        </Button>
      </div>
    </div>
  );
}
