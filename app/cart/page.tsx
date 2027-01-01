'use client';

import { useAuth } from '@/lib/auth-context';
import { useCart } from '@/lib/cart-context';
import { authFetch } from '@/lib/auth-fetch';
import { AuthGuard } from '@/components/auth/auth-guard';
import { calculateCartTotals, calculateItemPricing } from '@/lib/tax';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { FadeUp } from '@/components/ui/motion-primitives';
import { ProductImage } from '@/components/ui/product-image';
import { QuantitySelector } from '@/components/ui/quantity-selector';
import {
  ArrowLeft,
  ShoppingCart,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Building2,
  AlertTriangle,
  ChevronRight,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';

function CartContent() {
  const { user, refreshUser } = useAuth();
  const { refreshCart } = useCart();
  const router = useRouter();
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'razorpay' | 'pending'>('razorpay');

  const fetchCart = useCallback(async () => {
    try {
      const res = await authFetch('/api/cart', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load cart items.');
      }
      if (Array.isArray(data)) {
        setCartItems(data.filter((it) => Boolean(it?.product)));
      }
    } catch (error: any) {
      console.error('Error fetching cart:', error);
      toast.error(error?.message || 'Could not load cart items.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchCart();
    }
  }, [user, fetchCart]);

  const updateQuantity = async (item: any, newQuantity: number) => {
    const moq = Math.max(1, Number(item.product?.min_order_quantity || 1));
    const stock =
      typeof item.product?.stock_quantity === 'number'
        ? Math.max(0, Math.floor(item.product.stock_quantity))
        : undefined;

    if (newQuantity > 0 && newQuantity < moq) {
      toast.info(`Minimum order quantity for ${item.product?.name} is ${moq}.`);
      return;
    }
    if (stock !== undefined && newQuantity > stock) {
      toast.info(`Only ${stock} unit(s) available for ${item.product?.name}.`);
      return;
    }

    const oldItems = [...cartItems];
    setCartItems((items) =>
      items.map((it) => (it.id === item.id ? { ...it, quantity: newQuantity } : it))
    );

    try {
      const res = await authFetch('/api/cart', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, quantity: newQuantity }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'Update failed');
      await Promise.all([fetchCart(), refreshCart()]);
    } catch (error: any) {
      setCartItems(oldItems);
      toast.error(error?.message || 'Failed to update quantity.');
    }
  };

  const removeItem = async (id: string) => {
    const oldItems = [...cartItems];
    setCartItems((items) => items.filter((item) => item.id !== id));
    try {
      const res = await authFetch(`/api/cart?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error || 'Delete failed');
      await refreshCart();
      toast.success('Item removed from cart.');
    } catch (error: any) {
      setCartItems(oldItems);
      toast.error(error?.message || 'Could not remove item.');
    }
  };

  const hasUnavailableItems = useMemo(
    () =>
      cartItems.some((item) => {
        if (!item.product?.is_active) return true;
        if (typeof item.product?.stock_quantity === 'number') {
          return item.product.stock_quantity < Math.max(1, Number(item.quantity || 1));
        }
        return false;
      }),
    [cartItems]
  );

  // Group cart items by wholesaler for clear multi-seller procurement visibility
  const groupedBySeller = useMemo(() => {
    const map = new Map<string, { sellerName: string; gstVerified: boolean; location: string; items: any[] }>();
    for (const item of cartItems) {
      const sellerId = item.product?.seller_id || 'unknown';
      if (!map.has(sellerId)) {
        map.set(sellerId, {
          sellerName:
            item.product?.seller?.business_name ||
            item.product?.seller?.name ||
            'Wholesaler unavailable',
          gstVerified: Boolean(item.product?.seller?.gst_verified),
          location: item.product?.seller?.location || '',
          items: [],
        });
      }
      map.get(sellerId)!.items.push(item);
    }
    return Array.from(map.entries());
  }, [cartItems]);

  const loadRazorpaySdk = () => {
    return new Promise<boolean>((resolve) => {
      if (typeof window !== 'undefined' && (window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleCheckout = async () => {
    if (checkoutLoading || hasUnavailableItems) return;
    setCheckoutLoading(true);
    try {
      if (paymentMode === 'pending') {
        const res = await authFetch('/api/checkout', { method: 'POST' });
        const data = await res.json();

        if (res.ok && data.success) {
          if (data.partial) {
            toast.warning(
              'Some orders were placed, while others stayed in your cart due to an error. Please review My Orders.'
            );
            await fetchCart();
          } else {
            setCartItems([]);
            toast.success('Order(s) placed as Payment Pending.');
            router.push('/my-orders');
          }
          await Promise.all([refreshCart(), refreshUser().catch(() => {})]);
        } else {
          toast.error(data.error || 'Checkout failed. Your cart items are preserved.');
        }
        return;
      }

      // Razorpay unified cart checkout (single payment for entire cart)
      const createRes = await authFetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'cart' }),
      });
      const data = await createRes.json().catch(() => ({}));
      if (!createRes.ok || !data?.razorpayOrderId || !data?.keyId) {
        toast.error(data?.error || 'Could not initialize Razorpay checkout. You can choose Payment Pending instead.');
        return;
      }

      const loaded = await loadRazorpaySdk();
      if (!loaded) {
        toast.error('Payment gateway unavailable. Please check your connection.');
        return;
      }

      const orderIds: string[] = Array.isArray(data.orderIds) && data.orderIds.length > 0
        ? data.orderIds
        : [data.orderId];

      const rzp = new (window as any).Razorpay({
        key: data.keyId,
        amount: data.amountInPaise,
        currency: data.currency || 'INR',
        name: 'Tradigoo',
        description: `Wholesale Cart (${cartItems.length} item${cartItems.length === 1 ? '' : 's'})`,
        order_id: data.razorpayOrderId,
        handler: async (rzpResponse: any) => {
          setCheckoutLoading(true);
          try {
            const verifyRes = await authFetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: data.orderId,
                orderIds,
                razorpayOrderId: rzpResponse.razorpay_order_id || data.razorpayOrderId,
                razorpayPaymentId: rzpResponse.razorpay_payment_id,
                razorpaySignature: rzpResponse.razorpay_signature,
                clearCart: true,
              }),
            });
            const verifyData = await verifyRes.json().catch(() => ({}));
            if (verifyRes.ok && verifyData?.success) {
              setCartItems([]);
              await Promise.all([refreshCart(), refreshUser().catch(() => {})]);
              toast.success('Payment verified and secured in Tradigoo Escrow!');
              router.push('/my-orders');
            } else {
              toast.error(verifyData?.error || 'Payment verification failed. Your cart items are preserved.');
            }
          } finally {
            setCheckoutLoading(false);
          }
        },
        prefill: {
          name: user?.name || user?.email,
          email: user?.email,
          contact: user?.phone || '',
        },
        theme: { color: '#0F1D32' },
        modal: {
          ondismiss: () => {
            toast.info('Payment cancelled. Your cart items are preserved.');
            setCheckoutLoading(false);
          },
        },
      });
      rzp.on('payment.failed', (failResp: any) => {
        toast.error(failResp?.error?.description || 'Payment failed. Your cart items are preserved.');
        setCheckoutLoading(false);
      });
      rzp.open();
    } catch {
      toast.error('Something went wrong during checkout. Your cart items are preserved.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const pricingSummary = calculateCartTotals(
    cartItems.map((item) => ({
      quantity: Number(item.quantity || 0),
      product: {
        base_price: Number(item.product?.base_price || 0),
        category: item.product?.category,
      },
    }))
  );

  return (
    <div className="min-h-screen pb-44 lg:pb-12 bg-slate-50 dark:bg-zinc-950 overflow-x-hidden page-enter">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="mb-6">
          <Button
            variant="ghost"
            className="text-slate-500 dark:text-zinc-400 pl-0 mb-2"
            onClick={() => router.push('/marketplace')}
          >
            <ArrowLeft className="w-4 h-4 mr-2" /> Continue Sourcing
          </Button>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
              <ShoppingCart className="w-7 h-7 text-[#1E3A8A] dark:text-[#E5C158]" />
              Wholesale Procurement Cart
            </h1>
            {groupedBySeller.length > 1 && (
              <Badge className="bg-[#C9A227]/12 text-[#8C6D0D] dark:text-[#E5C158] border-[#C9A227]/30">
                {groupedBySeller.length} separate wholesaler shipments
              </Badge>
            )}
          </div>
        </div>

        {loading ? (
          <div className="space-y-4 max-w-3xl">
            {[1, 2].map((n) => (
              <div key={n} className="h-28 rounded-2xl skeleton-shimmer" />
            ))}
          </div>
        ) : cartItems.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="Your cart is empty"
            description="Browse verified suppliers in the Marketplace to start an escrow-protected wholesale order."
            action={
              <Button
                onClick={() => router.push('/marketplace')}
                className="bg-[#0F172A] hover:bg-[#132245] dark:bg-[#C9A227] dark:text-[#0F172A] dark:hover:bg-[#E5C158] text-white rounded-xl"
              >
                Browse Marketplace
              </Button>
            }
          />
        ) : (
          <div className="grid lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-6">
              {groupedBySeller.map(([sellerId, group], groupIdx) => (
                <FadeUp
                  key={sellerId}
                  delay={groupIdx * 0.04}
                  className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-xs"
                >
                  {sellerId !== 'unknown' ? (
                    <Link
                      href={`/wholesaler/${encodeURIComponent(sellerId)}`}
                      className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-zinc-950/60 hover:bg-slate-100/90 dark:hover:bg-zinc-800/70 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-2 transition-colors group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                        <span className="font-semibold text-sm text-slate-900 dark:text-white group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] truncate transition-colors">
                          {group.sellerName}
                        </span>
                        {group.gstVerified && (
                          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-label="GST Verified" />
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-zinc-400 group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] shrink-0 transition-colors">
                        {group.location && <span className="hidden sm:inline">{group.location} ·</span>}
                        <span className="font-medium">View profile</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </Link>
                  ) : (
                    <div className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-zinc-950/60 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                        <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {group.sellerName}
                        </span>
                        {group.gstVerified && (
                          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-label="GST Verified" />
                        )}
                      </div>
                      {group.location && (
                        <span className="text-xs text-slate-500 dark:text-zinc-400 shrink-0">
                          {group.location}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {group.items.map((item) => {
                      const moq = Math.max(1, Number(item.product?.min_order_quantity || 1));
                      const stock =
                        typeof item.product?.stock_quantity === 'number'
                          ? Math.max(0, Math.floor(item.product.stock_quantity))
                          : undefined;
                      const isUnavailable = !item.product?.is_active || (stock !== undefined && stock === 0);
                      const exceedsStock = stock !== undefined && item.quantity > stock && stock > 0;
                      const itemPricing = calculateItemPricing(
                        Number(item.product?.base_price || 0),
                        Number(item.quantity || 0),
                        item.product?.category
                      );

                      return (
                        <div key={item.id} className="p-4 sm:p-5">
                          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                            <Link
                              href={`/product/${item.product?.id}`}
                              className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-800 shrink-0"
                            >
                              <ProductImage
                                src={item.product?.image_url}
                                alt={item.product?.name || 'Product'}
                                category={item.product?.category}
                                aspect="square"
                              />
                            </Link>

                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E3A8A] dark:text-[#E5C158]">
                                {item.product?.category || 'Wholesale'} · GST {itemPricing.gstRate}%
                              </p>
                              <Link
                                href={`/product/${item.product?.id}`}
                                className="text-base font-bold text-slate-900 dark:text-white hover:underline block truncate"
                              >
                                {item.product?.name || 'Wholesale Product'}
                              </Link>
                              <p className="text-xs font-mono text-slate-600 dark:text-zinc-300 mt-1 tabular-nums">
                                ₹{Number(item.product?.base_price || 0).toLocaleString('en-IN')} /{' '}
                                {item.product?.unit || 'unit'} · MOQ {moq}
                                {stock !== undefined && ` · ${stock} in stock`}
                              </p>

                              {(isUnavailable || exceedsStock) && (
                                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1.5 flex items-center gap-1 font-medium">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  {isUnavailable
                                    ? 'Currently unavailable — please remove before checkout.'
                                    : `Only ${stock} unit(s) available. Adjust quantity.`}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center justify-between w-full sm:w-auto gap-3">
                              <QuantitySelector
                                value={Number(item.quantity || moq)}
                                min={moq}
                                max={stock}
                                size="sm"
                                disabled={isUnavailable}
                                ariaLabelPrefix={`Quantity for ${item.product?.name || 'item'}`}
                                onChange={(nextQty) => updateQuantity(item, nextQty)}
                                onValidationMessage={(msg) => toast.info(msg)}
                              />

                              <div className="text-right min-w-[84px]">
                                <div className="font-bold text-slate-900 dark:text-white tabular-nums">
                                  ₹{itemPricing.taxableAmount.toLocaleString('en-IN')}
                                </div>
                                <div className="text-[11px] text-slate-400 tabular-nums">
                                  +₹{itemPricing.gstAmount.toLocaleString('en-IN')} GST
                                </div>
                              </div>

                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="text-slate-400 hover:text-rose-600 shrink-0"
                                onClick={() => removeItem(item.id)}
                                aria-label={`Remove ${item.product?.name || 'item'}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </FadeUp>
              ))}
            </div>

            <div className="lg:col-span-4">
              <Card className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 p-6 sticky top-20 shadow-xs">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Order Summary</h2>

                <div className="space-y-3 text-sm text-slate-600 dark:text-zinc-400">
                  <div className="flex justify-between">
                    <span>Items ({cartItems.length})</span>
                    <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                      ₹{pricingSummary.subtotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  {pricingSummary.breakdown.map((slab) => (
                    <div key={slab.rate} className="flex justify-between">
                      <span>GST ({slab.rate}%)</span>
                      <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                        ₹{slab.gstAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between">
                    <span>Platform Fee</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">₹0</span>
                  </div>
                  <Separator className="my-3" />
                  <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white">
                    <span>Escrow Total</span>
                    <span className="tabular-nums">₹{pricingSummary.grandTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {groupedBySeller.length > 1 && (
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-3 leading-relaxed">
                    Items from different wholesalers are created as separate tracked orders for independent OTP delivery and inspection.
                  </p>
                )}

                <div className="mt-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMode('razorpay')}
                    disabled={checkoutLoading}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-colors ${
                      paymentMode === 'razorpay'
                        ? 'bg-[#0F172A]/[0.05] dark:bg-[#C9A227]/15 border-[#1E3A8A] dark:border-[#C9A227]'
                        : 'border-slate-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">Pay Online via Razorpay</div>
                    <div className="text-slate-500 dark:text-zinc-400">Single escrow payment for all items</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMode('pending')}
                    disabled={checkoutLoading}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-colors ${
                      paymentMode === 'pending'
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500'
                        : 'border-slate-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">Place Order — Payment Pending</div>
                    <div className="text-slate-500 dark:text-zinc-400">Saved without marking as paid</div>
                  </button>
                </div>

                <Button
                  type="button"
                  onClick={handleCheckout}
                  disabled={checkoutLoading || cartItems.length === 0 || hasUnavailableItems}
                  className="w-full mt-4 h-11 rounded-xl bg-[#0F172A] hover:bg-[#132245] dark:bg-[#C9A227] dark:text-[#0F172A] dark:hover:bg-[#E5C158] text-white font-semibold"
                >
                  {checkoutLoading
                    ? 'Processing...'
                    : paymentMode === 'razorpay'
                    ? 'Pay via Razorpay'
                    : 'Place Order (Payment Pending)'}
                  {!checkoutLoading && <ArrowRight className="w-4 h-4 ml-2 text-[#E5C158] dark:text-[#0F172A]" />}
                </Button>

                <p className="text-xs text-slate-500 dark:text-zinc-400 text-center mt-3 flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Funds protected in escrow until delivery OTP
                </p>
              </Card>
            </div>
          </div>
        )}
      </div>

      {/* Sticky mobile checkout bar positioned cleanly above bottom nav */}
      {!loading && cartItems.length > 0 && (
        <div className="lg:hidden fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-30 border-t border-slate-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md px-4 py-3 shadow-[0_-4px_20px_rgba(15,23,42,0.08)]">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Escrow Total ({cartItems.length} {cartItems.length === 1 ? 'item' : 'items'})
              </p>
              <p className="text-lg font-extrabold text-[#0F172A] dark:text-white tabular-nums leading-tight">
                ₹{pricingSummary.grandTotal.toLocaleString('en-IN')}
              </p>
            </div>
            <Button
              type="button"
              onClick={handleCheckout}
              disabled={checkoutLoading || hasUnavailableItems}
              className="h-11 px-5 rounded-xl bg-[#0F172A] hover:bg-[#132245] dark:bg-[#C9A227] dark:text-[#0F172A] dark:hover:bg-[#E5C158] text-white font-semibold shrink-0"
            >
              {checkoutLoading ? 'Processing...' : 'Place Order'}
              {!checkoutLoading && <ArrowRight className="w-4 h-4 ml-1.5 text-[#E5C158] dark:text-[#0F172A]" />}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CartPage() {
  return (
    <AuthGuard>
      <CartContent />
    </AuthGuard>
  );
}
