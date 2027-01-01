'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { authFetch } from '@/lib/auth-fetch';
import { calculateItemPricing } from '@/lib/tax';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { FadeUp } from '@/components/ui/motion-primitives';
import { QuantitySelector } from '@/components/ui/quantity-selector';
import {
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Building2,
  MapPin,
} from 'lucide-react';
import { ProductImage } from '@/components/ui/product-image';
import { toast } from 'sonner';
import { AuthGuard } from '@/components/auth/auth-guard';

function OrderConfirmContent() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const [orderData, setOrderData] = useState<any>(null);
  const [product, setProduct] = useState<any>(null);
  const [seller, setSeller] = useState<any>(null);
  const [processing, setProcessing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'pending'>('razorpay');
  const [pendingVerify, setPendingVerify] = useState<{
    orderId: string;
    orderIds: string[];
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  } | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDetails() {
      try {
        const data = sessionStorage.getItem('pendingOrder');
        if (!data) {
          router.replace('/marketplace');
          return;
        }

        const parsed = JSON.parse(data);
        const isProductUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          parsed.product_id || ''
        );
        let productData: any = null;

        if (isProductUuid) {
          const prodRes = await fetch(`/api/products/${encodeURIComponent(parsed.product_id)}`, {
            cache: 'no-store',
          });
          if (prodRes.ok) {
            productData = await prodRes.json();
          }
        }

        const unitPrice = Number(productData?.base_price ?? parsed.unit_price ?? 0);
        const category = productData?.category || parsed.category || 'General';
        const moq = Math.max(1, Number(productData?.min_order_quantity ?? parsed.min_order_quantity ?? 1));
        const qty = Math.max(moq, Math.floor(Number(parsed.quantity || moq)));
        const pricing = calculateItemPricing(unitPrice, qty, category);

        if (!productData) {
          productData = {
            id: parsed.product_id,
            name: parsed.product_name,
            base_price: unitPrice,
            unit: parsed.unit || 'unit',
            seller_id: parsed.seller_id || null,
            min_order_quantity: moq,
            category,
            image_url: parsed.image_url || null,
          };
        }

        setProduct(productData);
        if (productData.seller) {
          setSeller(productData.seller);
        }

        setOrderData({
          ...parsed,
          product_name: productData.name || parsed.product_name,
          quantity: qty,
          unit_price: unitPrice,
          category,
          subtotal: pricing.taxableAmount,
          gst_rate: pricing.gstRate,
          gst_amount: pricing.gstAmount,
          total_amount: pricing.totalAmount,
          expected_profit: Number(parsed.expected_profit ?? Math.round(pricing.taxableAmount * 0.18)),
        });
      } catch (err: any) {
        console.error('Error loading order confirmation details:', err);
        setFetchError('Unable to load order details.');
      }
    }

    if (user) fetchDetails();
  }, [router, user]);

  const handleQuantityChange = (nextQty: number) => {
    if (!orderData || !product) return;
    const unitPrice = Number(product.base_price ?? orderData.unit_price ?? 0);
    const pricing = calculateItemPricing(unitPrice, nextQty, product.category || orderData.category);
    const updated = {
      ...orderData,
      quantity: nextQty,
      unit_price: unitPrice,
      subtotal: pricing.taxableAmount,
      gst_rate: pricing.gstRate,
      gst_amount: pricing.gstAmount,
      total_amount: pricing.totalAmount,
      expected_profit: Math.round(pricing.taxableAmount * 0.18),
    };
    setOrderData(updated);
    try {
      sessionStorage.setItem('pendingOrder', JSON.stringify(updated));
    } catch {}
  };

  if (fetchError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center dark:bg-zinc-950 bg-slate-50 text-slate-900 dark:text-white gap-4 px-4">
        <AlertCircle className="w-12 h-12 text-rose-500" />
        <h2 className="text-xl font-bold">{fetchError}</h2>
        <Button onClick={() => router.push('/marketplace')}>Back to Marketplace</Button>
      </div>
    );
  }

  if (!user || !orderData || !product) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center dark:bg-zinc-950 bg-slate-50 gap-3">
        <div className="w-10 h-10 border-4 border-slate-200 dark:border-zinc-800 border-t-[#1E3A8A] rounded-full animate-spin" />
        <p className="text-sm text-slate-500">Preparing escrow order summary...</p>
      </div>
    );
  }

  const moq = Math.max(1, Number(product.min_order_quantity || 1));
  const maxStock =
    typeof product.stock_quantity === 'number' && Number.isFinite(product.stock_quantity)
      ? Math.max(0, Math.floor(product.stock_quantity))
      : undefined;

  const hasSellerProfile = Boolean(seller && (seller.business_name || seller.name));
  const sellerDisplayName = hasSellerProfile
    ? seller.business_name || seller.name
    : 'Wholesaler profile unavailable';
  const sellerLocation = seller?.location || '';
  const sellerGstVerified = Boolean(seller?.gst_verified);
  const sellerInitial = hasSellerProfile ? sellerDisplayName.charAt(0).toUpperCase() : 'W';

  const loadRazorpay = () => {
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

  const verifyAndRedirect = async (payload: {
    orderId: string;
    orderIds: string[];
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    setProcessing(true);
    try {
      const verifyRes = await authFetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: payload.orderId,
          orderIds: payload.orderIds,
          razorpayOrderId: payload.razorpayOrderId,
          razorpayPaymentId: payload.razorpayPaymentId,
          razorpaySignature: payload.razorpaySignature,
          clearCart: false,
        }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok || !verifyData?.success) {
        setPendingVerify(payload);
        toast.error(verifyData?.error || 'Payment verification failed. You can retry verification safely.');
        setProcessing(false);
        return;
      }

      setPendingVerify(null);
      sessionStorage.removeItem('pendingOrder');
      sessionStorage.setItem('lastOrderId', payload.orderId);
      await refreshUser().catch(() => {});
      toast.success('Payment verified and secured in Tradigoo Escrow!');
      router.push(`/order/${payload.orderId}`);
    } catch (verifyErr: any) {
      setPendingVerify(payload);
      toast.error(verifyErr?.message || 'Network interrupted during verification. Tap Retry Verification.');
      setProcessing(false);
    }
  };

  const handlePlacePendingOrder = async () => {
    if (processing) return;
    if (maxStock !== undefined && orderData.quantity > maxStock) {
      toast.error(`Only ${maxStock} unit(s) available in stock.`);
      return;
    }
    setProcessing(true);
    try {
      const orderRes = await authFetch('/api/order/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seller_id: product.seller_id,
          product_id: product.id,
          quantity: orderData.quantity,
          payment_mode: 'payment_pending',
        }),
      });
      const orderResult = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok || !orderResult?.id) {
        toast.error(orderResult?.error || 'Order creation failed. Please try again.');
        setProcessing(false);
        return;
      }

      sessionStorage.removeItem('pendingOrder');
      sessionStorage.setItem('lastOrderId', orderResult.id);
      await refreshUser().catch(() => {});
      toast.success('Order placed as Payment Pending.');
      router.push(`/order/${orderResult.id}`);
    } catch (createErr: any) {
      toast.error('Order creation error: ' + (createErr?.message || 'Unknown error'));
      setProcessing(false);
    }
  };

  const handlePayment = async () => {
    if (processing) return;
    if (paymentMethod === 'pending') {
      await handlePlacePendingOrder();
      return;
    }
    if (maxStock !== undefined && orderData.quantity > maxStock) {
      toast.error(`Only ${maxStock} unit(s) available in stock.`);
      return;
    }
    setProcessing(true);

    try {
      const response = await authFetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'direct',
          productId: product.id,
          quantity: orderData.quantity,
          sellerId: product.seller_id,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.razorpayOrderId || !data?.keyId) {
        toast.error(data?.error || 'Payment initiation failed. You can place a Payment Pending order instead.');
        setProcessing(false);
        return;
      }

      const loaded = await loadRazorpay();
      if (!loaded) {
        toast.error('Payment gateway unavailable. Please check your connection.');
        setProcessing(false);
        return;
      }

      const orderIds: string[] = Array.isArray(data.orderIds) && data.orderIds.length > 0
        ? data.orderIds
        : [data.orderId];

      const options = {
        key: data.keyId,
        amount: data.amountInPaise ?? Math.round(Number(data.amount || orderData.total_amount) * 100),
        currency: data.currency || 'INR',
        name: 'Tradigoo',
        description: `Order for ${orderData.product_name}`,
        order_id: data.razorpayOrderId,
        handler: async function (rzpResponse: any) {
          await verifyAndRedirect({
            orderId: data.orderId,
            orderIds,
            razorpayOrderId: rzpResponse.razorpay_order_id || data.razorpayOrderId,
            razorpayPaymentId: rzpResponse.razorpay_payment_id,
            razorpaySignature: rzpResponse.razorpay_signature,
          });
        },
        prefill: {
          name: user?.name || user?.email,
          email: user?.email,
          contact: user?.phone || '',
        },
        theme: { color: '#0F1D32' },
        modal: {
          ondismiss: () => {
            toast.info('Payment cancelled. Your order remains payment_pending.');
            setProcessing(false);
          },
        },
      };

      const paymentObject = new (window as any).Razorpay(options);
      paymentObject.on('payment.failed', (failResp: any) => {
        toast.error(failResp?.error?.description || 'Payment failed. Your order remains payment_pending.');
        setProcessing(false);
      });
      paymentObject.open();
    } catch (err: any) {
      toast.error('Payment processing error: ' + (err?.message || 'Unexpected error'));
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen dark:bg-zinc-950 bg-slate-50 dark:text-zinc-100 text-slate-900 pb-20">
      <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-10 max-w-5xl">
        <div className="mb-6">
          <Button
            variant="ghost"
            onClick={() => router.back()}
            className="text-slate-500 dark:text-zinc-400 pl-0 gap-2 mb-3"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Confirm Your Escrow Order
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Review product, quantity, GST breakdown, and verified supplier details before placing your order.
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <FadeUp className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Order Summary
              </h2>

              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800">
                  <div className="flex items-center gap-3 min-w-0">
                    <ProductImage
                      src={product?.image_url}
                      alt={orderData.product_name}
                      category={product?.category}
                      aspect="square"
                      className="w-16 h-16 rounded-xl border border-slate-200 dark:border-zinc-800 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-slate-500 dark:text-zinc-400 text-xs">Product</p>
                      <p className="text-base font-bold text-slate-900 dark:text-white truncate">
                        {orderData.product_name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                        ₹{Number(orderData.unit_price).toLocaleString('en-IN')} / {product?.unit || orderData.unit || 'unit'} · MOQ {moq}
                      </p>
                    </div>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="text-slate-500 dark:text-zinc-400 text-xs mb-1">Quantity</p>
                    <QuantitySelector
                      value={orderData.quantity}
                      min={moq}
                      max={maxStock}
                      unit={product?.unit || orderData.unit || 'units'}
                      size="sm"
                      onChange={handleQuantityChange}
                      onValidationMessage={(msg) => toast.info(msg)}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 space-y-2.5 text-sm">
                  <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                    <span>Taxable Subtotal</span>
                    <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                      ₹{Number(orderData.subtotal).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                    <span>GST ({orderData.gst_rate}%)</span>
                    <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                      ₹{Number(orderData.gst_amount).toLocaleString('en-IN')}
                    </span>
                  </div>
                  {orderData.expected_profit > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>Estimated Retail Margin</span>
                      <span className="font-semibold tabular-nums">
                        + ₹{Number(orderData.expected_profit).toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                  <div className="pt-3 border-t border-slate-200 dark:border-zinc-800 flex justify-between items-center">
                    <span className="font-semibold text-slate-900 dark:text-white">Escrow Total</span>
                    <span className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                      ₹{Number(orderData.total_amount).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </FadeUp>

            <FadeUp delay={0.05} className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#1E3A8A] dark:text-[#E5C158]" />
                  Supplier Details
                </h2>
                {sellerGstVerified && (
                  <StatusBadge label="GST Verified" tone="emerald" />
                )}
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] flex items-center justify-center text-[#E5C158] font-bold text-lg shrink-0 ring-1 ring-[#C9A227]/30">
                  {sellerInitial}
                </div>
                <div>
                  <p className="font-bold text-base text-slate-900 dark:text-white">{sellerDisplayName}</p>
                  {seller?.name && seller.name !== sellerDisplayName && (
                    <p className="text-sm text-slate-500 dark:text-zinc-400">{seller.name}</p>
                  )}
                  {sellerLocation && (
                    <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-zinc-400 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-[#C9A227]" />
                      {sellerLocation}
                    </div>
                  )}
                </div>
              </div>
            </FadeUp>
          </div>

          <div className="lg:col-span-1">
            <FadeUp delay={0.08} className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-[#C9A227]/35 shadow-sm sticky top-20">
              <div className="w-11 h-11 bg-[#0F172A] border border-[#C9A227]/30 rounded-xl flex items-center justify-center mb-4">
                <ShieldCheck className="w-6 h-6 text-[#E5C158]" />
              </div>

              <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-2">Escrow Protection Active</h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mb-4 leading-relaxed">
                Your payment is held safely in Tradigoo Escrow. Funds are released to the supplier only after:
              </p>

              <ul className="space-y-2.5 mb-5">
                {[
                  'Goods delivered to your store',
                  'You verify delivery with 6-digit OTP',
                  '24-hour quality inspection passes',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-zinc-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="space-y-2 mb-5">
                <div className="text-[#1E3A8A] dark:text-[#E5C158] text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5" />
                  Payment Method
                </div>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('razorpay')}
                  disabled={processing}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    paymentMethod === 'razorpay'
                      ? 'bg-[#0F172A]/[0.05] dark:bg-[#C9A227]/15 border-[#1E3A8A] dark:border-[#C9A227]'
                      : 'border-slate-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Pay Online via Razorpay
                  </div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400">
                    UPI, Cards &amp; Netbanking · Held in Escrow
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pending')}
                  disabled={processing}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    paymentMethod === 'pending'
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500'
                      : 'border-slate-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Place Order — Payment Pending
                  </div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400">
                    Saved without marking as paid until verified
                  </div>
                </button>
              </div>

              {pendingVerify && (
                <Button
                  type="button"
                  onClick={() => verifyAndRedirect(pendingVerify)}
                  disabled={processing}
                  className="w-full h-11 mb-3 rounded-xl font-bold bg-amber-600 hover:bg-amber-700 text-white"
                >
                  Retry Payment Verification
                </Button>
              )}

              <Button
                type="button"
                onClick={handlePayment}
                disabled={processing || Boolean(pendingVerify) || (maxStock !== undefined && maxStock === 0)}
                className="w-full h-12 rounded-xl text-base font-bold bg-[#0F172A] hover:bg-[#132245] dark:bg-[#C9A227] dark:text-[#0F172A] dark:hover:bg-[#E5C158] text-white shadow-sm"
              >
                {processing ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Processing...
                  </span>
                ) : (
                  <span className="flex items-center gap-2 tabular-nums">
                    {paymentMethod === 'razorpay'
                      ? `Pay ₹${Number(orderData.total_amount).toLocaleString('en-IN')} via Razorpay`
                      : `Place Order (Payment Pending)`}
                  </span>
                )}
              </Button>
            </FadeUp>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function OrderConfirmPage() {
  return (
    <AuthGuard>
      <OrderConfirmContent />
    </AuthGuard>
  );
}
