'use client';

import { memo, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ProductImage } from '@/components/ui/product-image';
import { calculateItemPricing } from '@/lib/tax';
import { useAuth } from '@/lib/auth-context';
import {
  ShoppingCart,
  ShieldCheck,
  Building2,
  MapPin,
  Check,
  Film,
  Images,
  Eye,
  Zap,
  ArrowUpRight,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

interface ProductCardProps {
  product: any;
  addToCart: (id: string, qty: number) => Promise<boolean> | void;
  layout?: 'grid' | 'list';
}

const ProductCard = memo(({ product, addToCart, layout = 'grid' }: ProductCardProps) => {
  const router = useRouter();
  const { user } = useAuth();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  const productHref = `/product/${encodeURIComponent(product.id)}`;
  const rawSellerName = String(product.seller?.business_name || product.seller?.name || '').trim();
  const sellerId = String(product.seller?.id || product.seller_id || '').trim();
  const hasSellerProfile = Boolean(sellerId && rawSellerName);
  const sellerHref = hasSellerProfile ? `/wholesaler/${encodeURIComponent(sellerId)}` : null;

  const sellerName = rawSellerName || 'Wholesaler profile unavailable';
  const sellerImageUrl = product.seller?.profile_image_url || null;
  const sellerLocation = product.seller?.location ? String(product.seller.location).trim() : null;
  const gstVerified = product.seller?.gst_verified === true;
  const moq = Math.max(1, Number(product.min_order_quantity || 1));
  const unitPrice = Number(product.base_price || 0);
  const pricing = calculateItemPricing(unitPrice, moq, product.category);
  const mediaCount = Array.isArray(product.media)
    ? product.media.length
    : Number(product.media_count || (product.image_url ? 1 : 0));
  const hasVideo = Boolean(
    product.has_video || (Array.isArray(product.media) && product.media.some((m: any) => m.media_type === 'video'))
  );
  const stockQty =
    typeof product.stock_quantity === 'number' && Number.isFinite(product.stock_quantity)
      ? Math.max(0, Math.floor(product.stock_quantity))
      : null;
  const isOutOfStock = stockQty === 0 || product.is_active === false;

  const handleAddToCartClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (adding || isOutOfStock) return;
    setAdding(true);
    try {
      const ok = await addToCart(product.id, moq);
      if (ok === true) {
        setAdded(true);
        setTimeout(() => setAdded(false), 1600);
      }
    } finally {
      setAdding(false);
    }
  };

  const handleBuyNowClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) {
      toast.error('This product is currently out of stock.');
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
    try {
      sessionStorage.setItem(
        'pendingOrder',
        JSON.stringify({
          product_id: product.id,
          product_name: product.name,
          category: product.category,
          seller_id: product.seller_id,
          quantity: moq,
          unit_price: unitPrice,
          unit: product.unit || 'unit',
          image_url: product.image_url || null,
          subtotal: pricing.taxableAmount,
          gst_rate: pricing.gstRate,
          gst_amount: pricing.gstAmount,
          total_amount: pricing.totalAmount,
          expected_profit: Math.round(pricing.taxableAmount * (expectedMarginPct / 100)),
        })
      );
    } catch {}

    if (!user) {
      toast.info('Please sign in to complete your escrow checkout.');
      router.push('/auth/login?redirect=/order/confirm');
      return;
    }
    router.push('/order/confirm');
  };

  const stockLabel = isOutOfStock ? (
    <span className="font-semibold text-rose-600 dark:text-rose-400">Out of stock</span>
  ) : stockQty !== null ? (
    <span
      className={
        stockQty <= 10
          ? 'font-semibold text-amber-700 dark:text-amber-400'
          : 'font-medium text-emerald-700 dark:text-emerald-400'
      }
    >
      {stockQty <= 10 ? `Low stock: ${stockQty}` : `In stock: ${stockQty}`}
    </span>
  ) : (
    <span className="text-emerald-700 dark:text-emerald-400 font-medium">Available</span>
  );

  if (layout === 'list') {
    return (
      <article className="group bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 hover:border-[#1E3A8A]/50 dark:hover:border-[#C9A227]/50 hover:shadow-md hover:-translate-y-0.5 rounded-2xl overflow-hidden flex flex-col sm:flex-row transition-all duration-200">
        <Link
          href={productHref}
          className="relative sm:w-52 md:w-60 shrink-0 bg-slate-50 dark:bg-zinc-950 border-b sm:border-b-0 sm:border-r border-slate-100 dark:border-zinc-800 block overflow-hidden"
        >
          <ProductImage
            src={product.image_url}
            alt={product.name}
            category={product.category}
            aspect="4/3"
            className="h-full"
            imgClassName="group-hover:scale-[1.04] transition-transform duration-500 ease-out"
          />
          {gstVerified && (
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 bg-white/95 dark:bg-zinc-950/90 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 text-[10px] font-semibold px-2 py-0.5 rounded-md">
              <ShieldCheck className="w-3 h-3" /> GST
            </span>
          )}
          {(hasVideo || mediaCount > 1) && (
            <span className="absolute top-2 right-2 inline-flex items-center gap-1 bg-slate-900/85 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-md">
              {hasVideo ? <Film className="w-3 h-3 text-[#E5C158]" /> : <Images className="w-3 h-3" />}
              {mediaCount}
            </span>
          )}
        </Link>

        <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between gap-3 min-w-0">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-[#E5C158]">
              {product.category || 'Wholesale'}
            </p>
            <Link href={productHref} className="block">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] transition-colors line-clamp-2">
                {product.name}
              </h3>
            </Link>
            {product.description && (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                {product.description}
              </p>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-100 dark:border-zinc-800 px-3 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar className="w-8 h-8 rounded-lg border border-slate-200 dark:border-zinc-700 shrink-0">
                  {hasSellerProfile && (
                    <AvatarImage src={sellerImageUrl || undefined} alt={sellerName} />
                  )}
                  <AvatarFallback
                    className={`rounded-lg text-xs font-bold ${
                      hasSellerProfile
                        ? 'bg-[#0F172A] text-[#E5C158]'
                        : 'bg-slate-200 dark:bg-zinc-800 text-slate-500'
                    }`}
                  >
                    {hasSellerProfile ? (
                      rawSellerName.charAt(0).toUpperCase()
                    ) : (
                      <Building2 className="w-3.5 h-3.5" />
                    )}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span
                      className={`font-semibold truncate ${
                        hasSellerProfile
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-500 dark:text-zinc-400 italic font-normal'
                      }`}
                    >
                      {sellerName}
                    </span>
                    {gstVerified && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                        <ShieldCheck className="w-3 h-3" /> GST Verified
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                    {sellerLocation && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        {sellerLocation}
                      </span>
                    )}
                    {sellerLocation && <span className="text-slate-300 dark:text-zinc-700">·</span>}
                    <span className="tabular-nums">{stockLabel}</span>
                  </div>
                </div>
              </div>

              {sellerHref && (
                <Link
                  href={sellerHref}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>View Wholesaler</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                  ₹{unitPrice.toLocaleString('en-IN')}
                </span>
                <span className="text-xs text-slate-500 font-mono">/ {product.unit || 'unit'}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                MOQ {moq} {product.unit || 'unit'} · {pricing.gstRate}% GST · Min lot ₹
                {pricing.taxableAmount.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button asChild size="sm" variant="outline" className="h-9 px-3 rounded-lg text-xs font-semibold">
                <Link href={productHref}>
                  <Eye className="w-3.5 h-3.5 mr-1.5" />
                  View Details
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={adding || isOutOfStock}
                onClick={handleAddToCartClick}
                className="h-9 px-3.5 bg-[#1E3A8A] hover:bg-[#132245] text-white rounded-lg text-xs font-semibold gap-1.5"
              >
                {added ? <Check className="w-3.5 h-3.5 text-[#E5C158]" /> : <ShoppingCart className="w-3.5 h-3.5 text-[#E5C158]" />}
                {added ? 'Added' : adding ? 'Adding...' : 'Add to Cart'}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isOutOfStock}
                onClick={handleBuyNowClick}
                className="h-9 px-3 bg-[#C9A227] hover:bg-[#E5C158] text-slate-950 rounded-lg text-xs font-bold gap-1 hidden md:inline-flex"
              >
                <Zap className="w-3.5 h-3.5" />
                Buy Now
              </Button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden hover:border-[#1E3A8A]/50 dark:hover:border-[#C9A227]/50 hover:shadow-[0_10px_28px_-12px_rgba(15,23,42,0.18)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col h-full">
      {/* Media Frame — Links directly to dedicated /product/[id] */}
      <Link
        href={productHref}
        className="relative block border-b border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 overflow-hidden"
      >
        <ProductImage
          src={product.image_url}
          alt={product.name}
          category={product.category}
          aspect="4/3"
          imgClassName="group-hover:scale-[1.04] transition-transform duration-500 ease-out"
        />

        <div className="absolute top-2 left-2 right-2 z-10 flex items-center justify-between gap-1.5 pointer-events-none">
          {gstVerified ? (
            <span className="inline-flex items-center gap-1 bg-white/95 dark:bg-zinc-950/90 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 text-[10px] font-semibold px-1.5 py-0.5 rounded-md">
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span>GST</span>
            </span>
          ) : (
            <span />
          )}

          {(hasVideo || mediaCount > 1) && (
            <span className="inline-flex items-center gap-1 bg-slate-900/85 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-md">
              {hasVideo ? <Film className="w-3 h-3 text-[#E5C158]" /> : <Images className="w-3 h-3" />}
              <span>{mediaCount}</span>
            </span>
          )}
        </div>

        <div className="absolute bottom-2 left-2 z-10 pointer-events-none">
          <span className="bg-[#0F172A]/85 text-white text-[10px] font-mono font-medium px-2 py-0.5 rounded-md tabular-nums">
            MOQ {moq} {product.unit || 'u'}
          </span>
        </div>
      </Link>

      {/* Content */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1.5">
          <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-[#E5C158] truncate">
            {product.category || 'Wholesale'}
          </p>

          <Link href={productHref} className="block">
            <h3 className="text-[13px] sm:text-[15px] font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] transition-colors min-h-[2.3rem]">
              {product.name}
            </h3>
          </Link>

          {/* Dedicated Wholesaler Strip — real DB data only */}
          <div className="pt-1.5 space-y-1.5">
            <div className="flex items-start gap-2 rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-100 dark:border-zinc-800 p-2">
              <Avatar className="w-7 h-7 rounded-lg border border-slate-200 dark:border-zinc-700 shrink-0 mt-0.5">
                {hasSellerProfile && (
                  <AvatarImage src={sellerImageUrl || undefined} alt={sellerName} />
                )}
                <AvatarFallback
                  className={`rounded-lg text-[10px] font-bold ${
                    hasSellerProfile
                      ? 'bg-[#0F172A] text-[#E5C158]'
                      : 'bg-slate-200 dark:bg-zinc-800 text-slate-500'
                  }`}
                >
                  {hasSellerProfile ? (
                    rawSellerName.charAt(0).toUpperCase()
                  ) : (
                    <Building2 className="w-3 h-3" />
                  )}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    className={`text-[11px] sm:text-xs truncate ${
                      hasSellerProfile
                        ? 'font-semibold text-slate-800 dark:text-zinc-100'
                        : 'text-slate-500 dark:text-zinc-400 italic'
                    }`}
                  >
                    {sellerName}
                  </span>
                  {gstVerified && (
                    <ShieldCheck
                      className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                      aria-label="GST Verified"
                    />
                  )}
                </div>

                {sellerLocation && (
                  <div className="flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-zinc-400">
                    <MapPin className="w-2.5 h-2.5 shrink-0 text-slate-400" />
                    <span className="truncate">{sellerLocation}</span>
                  </div>
                )}

                {sellerHref && (
                  <Link
                    href={sellerHref}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-0.5 text-[10.5px] sm:text-[11px] font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap pt-0.5"
                  >
                    <span>View Wholesaler</span>
                    <ArrowUpRight className="w-3 h-3 shrink-0" />
                  </Link>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums px-0.5">
              {stockLabel}
              <span className="text-slate-300 dark:text-zinc-700">·</span>
              <span>{pricing.gstRate}% GST</span>
            </div>
          </div>
        </div>

        {/* Pricing + Clear View Details / Add to Cart Actions */}
        <div className="pt-2.5 border-t border-slate-100 dark:border-zinc-800 mt-auto space-y-2.5">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                ₹{unitPrice.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono">
                / {product.unit || 'unit'}
              </span>
            </div>
            <p className="text-[10.5px] sm:text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums truncate">
              Min lot ₹{pricing.taxableAmount.toLocaleString('en-IN')} + GST
            </p>
          </div>

          <div className="flex flex-col sm:grid sm:grid-cols-2 gap-1.5">
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-8 sm:h-9 px-2 border-slate-300 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-100 rounded-lg text-[11px] sm:text-xs font-semibold w-full"
            >
              <Link href={productHref}>View Details</Link>
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={adding || isOutOfStock}
              onClick={handleAddToCartClick}
              className="h-8 sm:h-9 px-2 bg-[#1E3A8A] hover:bg-[#132245] text-white font-semibold text-[11px] sm:text-xs rounded-lg gap-1 w-full"
            >
              {added ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#E5C158] shrink-0" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-3.5 h-3.5 text-[#E5C158] shrink-0" />
                  <span>{adding ? 'Adding...' : 'Add to Cart'}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
});

ProductCard.displayName = 'ProductCard';
export default ProductCard;
