'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useAuth } from '@/lib/auth-context';
import { AuthGuard } from '@/components/auth/auth-guard';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/ui/product-image';
import { Package, ArrowRight, RefreshCw, Search, X, Building2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { authFetch } from '@/lib/auth-fetch';

const QRScanner = dynamic(
  () => import('@/components/qr-scanner').then((mod) => mod.QRScanner),
  {
    loading: () => (
      <Button size="sm" variant="outline" disabled>
        Loading Scanner...
      </Button>
    ),
    ssr: false,
  }
);

function MyOrdersContent() {
  const { user } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'active' | 'shipped' | 'delivered' | 'completed' | 'disputed'
  >('all');

  const fetchOrders = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(`/api/orders?role=buyer&userId=${encodeURIComponent(user.id)}&limit=50`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to load orders');
      setOrders(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load orders.');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const [confirmingOrderId, setConfirmingOrderId] = useState<string | null>(null);

  const handleConfirmDelivery = async (orderId: string) => {
    if (confirmingOrderId === orderId) return;
    setConfirmingOrderId(orderId);
    try {
      const res = await authFetch(`/api/orders/${encodeURIComponent(orderId)}/confirm-quality`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not confirm quality for this order');
      toast.success(data.message || 'Quality confirmed and order completed.');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'completed' } : o)));
    } catch (err: any) {
      toast.error(err?.message || 'Failed to confirm quality.');
    } finally {
      setConfirmingOrderId(null);
    }
  };

  const handleQrDelivered = async (orderId: string) => {
    try {
      const res = await authFetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'delivered' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not mark parcel delivered');
      toast.success('Delivery confirmed via QR scan.');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'delivered' } : o)));
    } catch (err: any) {
      toast.error(err?.message || 'Failed to verify delivery status.');
    }
  };

  const getStatusColor = (status: string) => {
    const normalized = (status || '').toLowerCase();
    switch (normalized) {
      case 'order_created':
      case 'payment_pending':
        return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-400 dark:border-sky-500/20';
      case 'payment_in_escrow':
      case 'payment_held':
        return 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-400 dark:border-violet-500/20';
      case 'shipped':
      case 'courier_verified':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20';
      case 'delivered':
      case 'completed':
      case 'payment_released':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20';
      case 'disputed':
        return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700';
    }
  };

  const getTimelineStep = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'completed' || s === 'payment_released') return 4;
    if (s === 'delivered' || s === 'inspection' || s === 'inspection_pending' || s === 'otp_confirmed') return 3;
    if (s === 'shipped' || s === 'courier_verified') return 2;
    if (s === 'payment_in_escrow' || s === 'payment_held') return 1;
    if (s === 'order_created' || s === 'payment_pending') return 0;
    return -1;
  };

  const classifyOrder = useCallback((status?: string) => {
    const s = String(status || '').trim().toLowerCase();
    if (s === 'disputed') return 'disputed';
    if (s === 'completed' || s === 'payment_released') return 'completed';
    if (['delivered', 'inspection', 'inspection_pending', 'otp_confirmed'].includes(s)) return 'delivered';
    if (s === 'shipped' || s === 'courier_verified') return 'shipped';
    return 'active';
  }, []);

  const tabCounts = useMemo(() => {
    const counts = {
      all: orders.length,
      active: 0,
      shipped: 0,
      delivered: 0,
      completed: 0,
      disputed: 0,
    };
    for (const o of orders) {
      counts[classifyOrder(o.status)] += 1;
    }
    return counts;
  }, [orders, classifyOrder]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && classifyOrder(o.status) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const idMatch = String(o.id || '').toLowerCase().includes(q);
      const productMatch = String(o.product?.name || '').toLowerCase().includes(q);
      const sellerMatch = String(o.seller?.business_name || o.seller?.name || '')
        .toLowerCase()
        .includes(q);
      return idMatch || productMatch || sellerMatch;
    });
  }, [orders, statusFilter, searchQuery, classifyOrder]);

  const filterTabs: {
    key: 'all' | 'active' | 'shipped' | 'delivered' | 'completed' | 'disputed';
    label: string;
  }[] = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'shipped', label: 'Shipped' },
    { key: 'delivered', label: 'Inspection' },
    { key: 'completed', label: 'Completed' },
    { key: 'disputed', label: 'Disputed' },
  ];

  return (
    <div className="min-h-screen pb-24 md:pb-12 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 overflow-x-hidden">
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
              <Package className="w-7 h-7 text-[#1E3A8A] dark:text-[#E5C158]" />
              My Orders
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
              Track escrow shipments, verify delivery OTPs, and confirm quality.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchOrders} className="gap-1.5 rounded-xl">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
        </div>

        {/* Search & status filter bar */}
        {!isLoading && !errorMsg && orders.length > 0 && (
          <div className="space-y-3 mb-5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by order ID, product, or wholesaler..."
                aria-label="Search orders"
                className="pl-10 pr-9 h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-xl text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {filterTabs.map((tab) => {
                const active = statusFilter === tab.key;
                const count = tabCounts[tab.key];
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#0F172A] text-white border-[#0F172A] dark:bg-[#C9A227] dark:text-[#0F172A] dark:border-[#C9A227]'
                        : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:border-[#1E3A8A]/40'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                        active
                          ? 'bg-white/15 text-[#E5C158] dark:bg-[#0F172A]/15 dark:text-[#0F172A]'
                          : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {errorMsg ? (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-white dark:bg-zinc-900 p-8 text-center">
            <p className="text-sm text-rose-600 dark:text-rose-400 mb-4">{errorMsg}</p>
            <Button onClick={fetchOrders}>Retry</Button>
          </div>
        ) : isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-28 rounded-2xl bg-slate-200 dark:bg-zinc-800 animate-pulse" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6">
            <div className="w-16 h-16 bg-slate-100 dark:bg-zinc-800 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-500">
              <Package className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1.5">No orders placed yet</h2>
            <p className="text-slate-500 dark:text-zinc-400 text-sm mb-6">
              Browse the marketplace to place your first escrow-protected wholesale order.
            </p>
            <Button onClick={() => router.push('/marketplace')} className="bg-[#1E3A8A] hover:bg-[#132245] text-white">
              Browse Marketplace
            </Button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-14 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6">
            <p className="text-base font-bold text-slate-900 dark:text-white mb-1">
              No matching orders
            </p>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mb-4">
              Try a different search query or status filter.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const step = getTimelineStep(order.status);
              const steps = ['Ordered', 'Escrow', 'Shipped', 'Delivered', 'Completed'];
              const sellerName =
                order.seller?.business_name || order.seller?.name || 'Verified Supplier';
              return (
                <Card
                  key={order.id}
                  onClick={() => router.push(`/order/${order.id}`)}
                  className="bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 p-4 sm:p-5 hover:border-[#1E3A8A]/40 transition-all cursor-pointer group"
                >
                  <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-800 shrink-0">
                      <ProductImage
                        src={order.product?.image_url}
                        alt={order.product?.name || 'Product'}
                        category={order.product?.category}
                        aspect="square"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 mb-1">
                        <span className="font-mono">#{order.id.slice(0, 8).toUpperCase()}</span>
                        <span>·</span>
                        <span>{new Date(order.created_at).toLocaleDateString('en-IN')}</span>
                      </div>
                      <h3 className="font-bold text-slate-900 dark:text-white text-base group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] transition-colors truncate">
                        {order.product?.name || 'Wholesale Product'}
                      </h3>
                      <div className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5 flex items-center gap-1">
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span>Supplier:</span>
                        {order.seller_id ? (
                          <Link
                            href={`/wholesaler/${encodeURIComponent(order.seller_id)}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline truncate"
                          >
                            {sellerName}
                          </Link>
                        ) : (
                          <span className="font-medium text-slate-700 dark:text-zinc-300 truncate">
                            {sellerName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-start md:items-end gap-2 w-full md:w-auto shrink-0">
                      <Badge className={`${getStatusColor(order.status)} border px-2.5 py-0.5 text-[11px] uppercase`}>
                        {(order.status || '').replace(/_/g, ' ')}
                      </Badge>
                      <div className="font-bold text-slate-900 dark:text-white text-base tabular-nums">
                        ₹{Number(order.total_amount || 0).toLocaleString('en-IN')}
                        <span className="text-xs font-normal text-slate-500 ml-1.5">
                          ({order.quantity} {order.product?.unit || 'units'})
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                        {order.status === 'shipped' && (
                          <QRScanner
                            orderId={order.id}
                            expectedDetails={{}}
                            onVerify={(success) => {
                              if (success) {
                                handleQrDelivered(order.id);
                              }
                            }}
                          />
                        )}

                        {['delivered', 'inspection', 'inspection_pending', 'otp_confirmed'].includes(
                          String(order.status || '').trim().toLowerCase()
                        ) && (
                          <>
                            <Button
                              size="sm"
                              disabled={confirmingOrderId === order.id}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs"
                              onClick={() => handleConfirmDelivery(order.id)}
                            >
                              {confirmingOrderId === order.id ? 'Confirming...' : 'Confirm Quality'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 h-8 text-xs"
                              onClick={() => router.push(`/dispute/${order.id}`)}
                            >
                              Report Issue
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#1E3A8A] hidden sm:block shrink-0" />
                  </div>

                  {/* Compact Order Timeline */}
                  {step >= 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800">
                      <div className="grid grid-cols-5 gap-1">
                        {steps.map((label, idx) => {
                          const reached = idx <= step;
                          return (
                            <div key={label} className="space-y-1.5">
                              <div
                                className={`h-1 rounded-full transition-colors ${
                                  reached
                                    ? idx === 4
                                      ? 'bg-emerald-600'
                                      : 'bg-[#1E3A8A] dark:bg-[#C9A227]'
                                    : 'bg-slate-200 dark:bg-zinc-800'
                                }`}
                              />
                              <p
                                className={`text-[10px] truncate ${
                                  reached
                                    ? 'font-semibold text-slate-800 dark:text-zinc-200'
                                    : 'text-slate-400 dark:text-zinc-500'
                                }`}
                              >
                                {label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default function MyOrdersPage() {
  return (
    <AuthGuard>
      <MyOrdersContent />
    </AuthGuard>
  );
}
