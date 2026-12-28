'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useCart } from '@/lib/cart-context';
import { calculateItemPricing } from '@/lib/tax';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ProductImage } from '@/components/ui/product-image';
import { QuantitySelector } from '@/components/ui/quantity-selector';
import ProductCard from '@/components/marketplace/product-card';
import {
  ArrowLeft,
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
} from 'lucide-react';

interface ProductMediaItem {
  id: string;
  public_url: string;
  media_type: 'image' | 'video';
  is_primary?: boolean;
}

export default function ProductDetailClient() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const router = useRouter();
  const params = useParams();

  const [product, setProduct] = useState<any | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<any[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [addingToCart, setAddingToCart] = useState(false);

  useEffect(() => {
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

      try {
        const res = await fetch(`/api/products/${encodeURIComponent(id)}`, { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Product not found');
        }
        setProduct(data);
        setQuantity(Math.max(1, Number(data.min_order_quantity || 1)));

        // Track genuine recently viewed listings locally for Retailer Home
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
            seller_name: data.seller?.business_name || data.seller?.name || null,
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

        // Load real related products from the same category
        if (data.category) {
          const relRes = await fetch(
            `/api/products?category=${encodeURIComponent(data.category)}&excludeId=${encodeURIComponent(id)}&limit=4`,
            { cache: 'no-store' }
          );
          if (relRes.ok) {
            const relData = await relRes.json();
            if (Array.isArray(relData)) {
              setRelatedProducts(relData);
            }
          }
        }
      } catch (err: any) {
        setErrorMessage(err?.message || 'Unable to load product details');
      } finally {
        setLoadingProduct(false);
      }
    }

    fetchProduct();
  }, [params.id]);

  if (loadingProduct) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950">
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 aspect-[4/3] rounded-2xl bg-slate-200 dark:bg-zinc-800 animate-pulse" />
          <div className="lg:col-span-6 space-y-4">
            <div className="h-8 w-3/4 rounded bg-slate-200 dark:bg-zinc-800 animate-pulse" />
            <div className="h-24 w-full rounded bg-slate-200 dark:bg-zinc-800 animate-pulse" />
            <div className="h-48 w-full rounded-2xl bg-slate-200 dark:bg-zinc-800 animate-pulse" />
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
        <Button variant="outline" onClick={() => router.push('/marketplace')}>
          Back to Marketplace
        </Button>
      </div>
    );
  }

  const mediaList: ProductMediaItem[] =
    Array.isArray(product.media) && product.media.length > 0
      ? product.media
      : product.image_url
      ? [{ id: 'cover', public_url: product.image_url, media_type: 'image', is_primary: true }]
      : [];

  const currentMedia = mediaList[activeMediaIdx] || mediaList[0] || null;

  const moq = Math.max(1, Number(product.min_order_quantity || 1));
  const unitPrice = Number(product.base_price || 0);
  const stockQty =
    typeof product.stock_quantity === 'number' && Number.isFinite(product.stock_quantity)
      ? Math.max(0, Math.floor(product.stock_quantity))
      : undefined;
  const isOutOfStock = stockQty === 0 || product.is_active === false;
  const pricing = calculateItemPricing(unitPrice, Math.max(moq, quantity), product.category);
  const seller = product.seller || {};
  const specsEntries =
    product.specifications && typeof product.specifications === 'object' && !Array.isArray(product.specifications)
      ? Object.entries(product.specifications).filter(([k, v]) => k && v !== null && v !== '')
      : [];

  const handlePlaceOrder = () => {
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
    setAddingToCart(true);
    try {
      await addToCart(product.id, quantity);
    } finally {
      setAddingToCart(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 pb-20">
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-10">
        <div>
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="text-slate-600 dark:text-zinc-400 pl-0 mb-5 gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Marketplace
          </Button>

          <div className="grid lg:grid-cols-12 gap-8">
            {/* Left: Multi-Media Gallery + Wholesaler Card */}
            <div className="lg:col-span-6 space-y-5">
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs">
                <div className="relative aspect-[4/3] bg-slate-100 dark:bg-zinc-950 flex items-center justify-center">
                  {currentMedia?.media_type === 'video' ? (
                    <video
                      key={currentMedia.public_url}
                      src={currentMedia.public_url}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : (
                    <ProductImage
                      src={currentMedia?.public_url || product.image_url}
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
                          setActiveMediaIdx((prev) => (prev - 1 + mediaList.length) % mediaList.length)
                        }
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white flex items-center justify-center shadow-sm hover:bg-white"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next media"
                        onClick={() => setActiveMediaIdx((prev) => (prev + 1) % mediaList.length)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white flex items-center justify-center shadow-sm hover:bg-white"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      <div className="absolute bottom-2.5 right-2.5 bg-slate-900/80 text-white text-xs font-mono px-2 py-0.5 rounded-md">
                        {activeMediaIdx + 1} / {mediaList.length}
                      </div>
                    </>
                  )}
                </div>

                {mediaList.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto p-3 border-t border-slate-100 dark:border-zinc-800">
                    {mediaList.map((item, idx) => (
                      <button
                        key={item.id || idx}
                        type="button"
                        onClick={() => setActiveMediaIdx(idx)}
                        className={`relative w-16 h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                          idx === activeMediaIdx
                            ? 'border-[#1E3A8A] ring-2 ring-blue-500/20'
                            : 'border-slate-200 dark:border-zinc-700 opacity-75 hover:opacity-100'
                        }`}
                      >
                        {item.media_type === 'video' ? (
                          <div className="w-full h-full bg-slate-900 flex items-center justify-center text-white">
                            <Play className="w-5 h-5 text-amber-300 fill-current" />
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

              {/* Wholesaler Profile & Horizontal Credibility Stats */}
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] text-white flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5 text-amber-300" />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                        Supplied By
                      </p>
                      <h3 className="font-bold text-slate-900 dark:text-white">
                        {seller.business_name || seller.name || 'Verified Wholesaler'}
                      </h3>
                      {seller.location && (
                        <p className="text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5" />
                          {seller.location}
                        </p>
                      )}
                    </div>
                  </div>
                  {product.seller_id && (
                    <Link
                      href={`/marketplace?sellerId=${encodeURIComponent(product.seller_id)}`}
                      className="text-xs font-semibold text-[#1E3A8A] dark:text-blue-400 hover:underline shrink-0"
                    >
                      More products
                    </Link>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-zinc-300">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ShieldCheck
                      className={`w-4 h-4 shrink-0 ${
                        seller.gst_verified
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    />
                    {seller.gst_verified ? 'GST Verified Supplier' : 'Standard Business Profile'}
                  </span>
                  {typeof seller.successful_orders === 'number' && seller.successful_orders > 0 && (
                    <>
                      <span className="text-slate-300 dark:text-zinc-700">·</span>
                      <span className="tabular-nums">
                        <strong className="text-slate-900 dark:text-white">
                          {seller.successful_orders}
                        </strong>{' '}
                        fulfilled orders
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Pricing, Specs, Quantity & Actions */}
            <div className="lg:col-span-6 space-y-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-400 mb-1.5">
                  {product.category}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight mb-3">
                  {product.name}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
                  {product.description || 'Direct B2B wholesale inventory protected by Tradigoo Escrow.'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                  <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-zinc-400">Unit Price</p>
                  <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    ₹{unitPrice.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                  <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-zinc-400">Min Order</p>
                  <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {moq} {product.unit || 'u'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                  <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-zinc-400">Stock</p>
                  <p
                    className={`text-base sm:text-lg font-bold mt-0.5 tabular-nums ${
                      isOutOfStock
                        ? 'text-rose-600'
                        : stockQty !== undefined && stockQty <= 10
                        ? 'text-amber-600'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {isOutOfStock ? 'Out' : stockQty !== undefined ? stockQty : 'Available'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3">
                  <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-zinc-400">GST</p>
                  <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {pricing.gstRate}%
                  </p>
                </div>
              </div>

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
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            selectedVariant === label
                              ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                              : 'border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-blue-900 dark:text-blue-200 text-xs sm:text-sm">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#1E3A8A] dark:text-blue-400 shrink-0" />
                  <span>24-hour inspection window</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[#1E3A8A] dark:text-blue-400 shrink-0" />
                  <span>OTP-verified delivery</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Escrow protection</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 shadow-xs space-y-5">
                <div>
                  <Label className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-400 mb-2 block">
                    Order Quantity ({product.unit || 'units'}) · Min {moq}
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
                    <span className="font-semibold text-slate-900 dark:text-white">Escrow Total</span>
                    <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                      ₹{pricing.totalAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    type="button"
                    onClick={handlePlaceOrder}
                    disabled={isOutOfStock || quantity < moq}
                    className="flex-1 h-12 bg-[#1E3A8A] hover:bg-blue-800 text-white font-semibold"
                  >
                    <ShieldCheck className="w-4 h-4 mr-2 text-amber-300" />
                    {isOutOfStock ? 'Out of Stock' : 'Buy Now (Escrow)'}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={isOutOfStock || quantity < moq || addingToCart}
                    variant="outline"
                    className="h-12 px-5 font-semibold"
                  >
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    {addingToCart ? 'Adding...' : 'Add to Cart'}
                  </Button>
                </div>
              </div>

              {/* Specifications Table (shown only when real attributes exist) */}
              {(specsEntries.length > 0 || product.batch_number || product.expiry_date) && (
                <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 dark:bg-zinc-950/60 border-b border-slate-200 dark:border-zinc-800 flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#1E3A8A] dark:text-blue-400" />
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Product Specifications
                    </h2>
                  </div>
                  <dl className="divide-y divide-slate-100 dark:divide-zinc-800 text-sm">
                    {specsEntries.map(([key, val]) => (
                      <div key={key} className="grid grid-cols-3 gap-3 px-4 py-2.5">
                        <dt className="text-slate-500 dark:text-zinc-400 font-medium">{key}</dt>
                        <dd className="col-span-2 text-slate-900 dark:text-white font-semibold">
                          {String(val)}
                        </dd>
                      </div>
                    ))}
                    {product.batch_number && (
                      <div className="grid grid-cols-3 gap-3 px-4 py-2.5">
                        <dt className="text-slate-500 dark:text-zinc-400 font-medium">Batch Number</dt>
                        <dd className="col-span-2 text-slate-900 dark:text-white font-mono">
                          {product.batch_number}
                        </dd>
                      </div>
                    )}
                    {product.expiry_date && (
                      <div className="grid grid-cols-3 gap-3 px-4 py-2.5">
                        <dt className="text-slate-500 dark:text-zinc-400 font-medium">Expiry Date</dt>
                        <dd className="col-span-2 text-slate-900 dark:text-white">
                          {String(product.expiry_date).slice(0, 10)}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Related Products from real backend category */}
        {relatedProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              More in {product.category}
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} addToCart={addToCart} />
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
