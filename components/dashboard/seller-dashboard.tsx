'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import CryptoJS from 'crypto-js';
import { useAuth } from '@/lib/auth-context';
import { authFetch } from '@/lib/auth-fetch';
import { createClient } from '@/lib/supabase-client';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/components/ui/product-image';
import { TradigooTrustScore } from '@/components/ui/tradigoo-trust-score';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { ProductFormDialog } from '@/components/inventory/product-form-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import {
  Plus,
  Package,
  IndianRupee,
  Truck,
  ArrowUpRight,
  Clock,
  ShieldCheck,
  QrCode,
  RefreshCw,
  AlertCircle,
  MapPin,
  CheckCircle2,
  Building2,
  BarChart3,
} from 'lucide-react';
import { formatINR, formatDate } from '@/lib/design-system';

export function SellerDashboard() {
  const { user } = useAuth();
  const router = useRouter();

  const [inventory, setInventory] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const userId = user?.id;

  const loadData = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [prodRes, ordRes] = await Promise.all([
        authFetch(`/api/products?sellerId=${encodeURIComponent(userId)}&includeInactive=true&limit=100`, {
          cache: 'no-store',
        }),
        authFetch('/api/orders?role=wholesaler&limit=50', {
          cache: 'no-store',
        }),
      ]);

      if (!prodRes.ok) {
        const err = await prodRes.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to load wholesaler catalog');
      }

      const prodData = await prodRes.json();
      setInventory(Array.isArray(prodData) ? prodData : []);

      if (ordRes.ok) {
        const ordData = await ordRes.json();
        setOrders(Array.isArray(ordData) ? ordData : []);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load wholesaler dashboard.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!user?.id) return;
    loadData();

    const supabase = createClient();
    const channel = supabase
      .channel(`wholesaler-dashboard-${user.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `seller_id=eq.${user.id}`,
      }, (payload: any) => {
        const newOrder = payload.new as any;
        if (newOrder?.status === 'payment_in_escrow') {
          toast.success('New Escrow Order Received', {
            description: 'Payment secured in escrow. Prepare parcel & download QR label.',
            duration: 6000,
          });
        }
        loadData();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id, loadData]);

  const stats = useMemo(() => {
    const activeSkus = inventory.filter((p) => p.is_active !== false).length;
    const lowStockSkus = inventory.filter(
      (p) => typeof p.stock_quantity === 'number' && p.stock_quantity > 0 && p.stock_quantity <= 10
    ).length;
    const outOfStockSkus = inventory.filter(
      (p) => typeof p.stock_quantity === 'number' && p.stock_quantity === 0
    ).length;
    const pendingEscrow = orders.filter((o) =>
      ['payment_in_escrow', 'payment_held', 'order_created', 'payment_pending'].includes(
        String(o.status || '').toLowerCase()
      )
    );
    const completedCount = orders.filter((o) =>
      ['completed', 'payment_released'].includes(String(o.status || '').toLowerCase())
    ).length;
    const dispatchedCount = orders.filter((o) =>
      ['shipped', 'courier_verified', 'delivered', 'inspection', 'inspection_pending', 'otp_confirmed'].includes(
        String(o.status || '').toLowerCase()
      )
    ).length;
    const disputedCount = orders.filter(
      (o) => String(o.status || '').toLowerCase() === 'disputed'
    ).length;
    const totalRevenue = orders
      .filter((o) => !['cancelled', 'refunded'].includes(String(o.status || '').toLowerCase()))
      .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

    return {
      activeSkus,
      lowStockSkus,
      outOfStockSkus,
      totalSkus: inventory.length,
      pendingCount: pendingEscrow.length,
      completedCount,
      dispatchedCount,
      disputedCount,
      totalOrders: orders.length,
      totalRevenue,
      pendingOrders: pendingEscrow.slice(0, 6),
      recentOrders: orders.slice(0, 8),
    };
  }, [inventory, orders]);

  const handleDownloadQr = async (order: any) => {
    try {
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
      const payload = JSON.stringify({
        id: order.id,
        p: order.product?.name || 'Wholesale Parcel',
        q: order.quantity,
        t: new Date().toISOString(),
        salt: crypto.randomUUID(),
      });
      const encrypted = CryptoJS.AES.encrypt(payload, 'TRADIGOO_SECRET_KEY_PROD').toString();
      const verifyUrl = `${baseUrl}/verify-qr?data=${encodeURIComponent(encrypted)}`;
      const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
        width: 320,
        margin: 2,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
      const link = document.createElement('a');
      link.href = qrDataUrl;
      link.download = `Tradigoo-QR-${order.id.slice(0, 8)}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('Verification QR label downloaded.');
    } catch {
      toast.error('Failed to generate QR label.');
    }
  };

  const handleMarkShipped = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      const res = await authFetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'shipped',
          pickup_verified: true,
          courier_proof: { pickup_time: new Date().toISOString(), method: 'wholesaler_handover' },
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Could not mark order shipped');
      toast.success('Order marked Shipped.');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'shipped' } : o)));
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update order status');
    } finally {
      setBusyOrderId(null);
    }
  };

  if (loading && inventory.length === 0 && orders.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 p-4 sm:p-8 pb-24">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="skeleton-shimmer h-36 rounded-2xl" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 stagger">
            {[1, 2, 3, 4].map((i) => <StatCard key={i} label="" value="" loading />)}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 skeleton-shimmer h-72 rounded-2xl" />
            <div className="skeleton-shimmer h-72 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 pb-24 md:pb-12 transition-colors page-enter">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">

        {/* ── Business Identity Header ── */}
        <section className="rounded-2xl overflow-hidden bg-[#0F172A] text-white gold-bar">
          <div className="px-5 sm:px-7 py-5 sm:py-7">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100/90">
                  <span className="font-semibold text-[#E5C158] uppercase tracking-wider">
                    Wholesaler Portal
                  </span>
                  {user?.location && (
                    <>
                      <span className="text-white/30">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#E5C158] shrink-0" />
                        {user.location}
                      </span>
                    </>
                  )}
                  <span className="text-white/30">·</span>
                  <span className="inline-flex items-center gap-1">
                    {user?.gst_verified ? (
                      <><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /><span>GST Verified</span></>
                    ) : (
                      <><Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" /><span>GST Pending</span></>
                    )}
                  </span>
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                  {user?.business_name || user?.name || 'Supplier Dashboard'}
                </h1>
                <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                  Manage wholesale inventory, product media, and escrow-protected order dispatch.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button
                  variant="outline"
                  onClick={loadData}
                  disabled={loading}
                  className="h-10 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border-white/20 rounded-xl"
                >
                  <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
                <Button
                  variant="outline"
                  onClick={() => router.push('/profile?tab=business')}
                  className="h-10 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border-white/20 rounded-xl"
                >
                  <Building2 className="w-3.5 h-3.5 mr-1.5" />
                  Business Profile
                </Button>
                <ProductFormDialog onSuccess={loadData}>
                  <Button className="h-10 px-4 bg-[#C9A227] hover:bg-[#E5C158] text-[#0F172A] font-bold text-xs sm:text-sm rounded-xl btn-press">
                    <Plus className="w-4 h-4 mr-1.5" /> Add SKU
                  </Button>
                </ProductFormDialog>
              </div>
            </div>
          </div>
        </section>

        {/* ── Error banner ── */}
        {error && (
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="outline" onClick={loadData}>Retry</Button>
          </div>
        )}

        {/* ── KPI Stats Row ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 stagger">
          <StatCard
            label="Total Order Volume"
            value={formatINR(stats.totalRevenue)}
            sub={`${stats.totalOrders} total orders`}
            icon={<IndianRupee className="w-4 h-4" />}
            accentClass="text-[#1E3A8A] dark:text-blue-400"
          />
          <StatCard
            label="Ready for Dispatch"
            value={stats.pendingCount}
            sub={`${stats.dispatchedCount} in transit / delivered`}
            icon={<Truck className="w-4 h-4" />}
            accentClass="text-[#C9A227]"
            onClick={() => router.push('/orders-received')}
          />
          <StatCard
            label="Completed Orders"
            value={stats.completedCount}
            sub={stats.disputedCount > 0 ? `${stats.disputedCount} disputed` : '0 disputed'}
            icon={<CheckCircle2 className="w-4 h-4" />}
            accentClass="text-emerald-600 dark:text-emerald-400"
            onClick={() => router.push('/orders-received')}
          />
          <StatCard
            label="Active Inventory"
            value={
              <span>
                {stats.activeSkus}
                <span className="text-sm font-normal text-slate-400 dark:text-zinc-500"> / {stats.totalSkus}</span>
              </span>
            }
            sub={
              stats.lowStockSkus > 0
                ? `${stats.lowStockSkus} low stock${stats.outOfStockSkus > 0 ? ` · ${stats.outOfStockSkus} out` : ''}`
                : 'All SKUs healthy'
            }
            icon={<Package className="w-4 h-4" />}
            accentClass="text-[#1E3A8A] dark:text-blue-400"
            onClick={() => router.push('/inventory')}
          />
        </div>

        {/* ── Main Content Grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Left 2/3: Dispatch Queue + Recent Products */}
          <div className="lg:col-span-2 space-y-5">

            {/* ── Escrow Dispatch Queue ── */}
            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-zinc-800">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Escrow Dispatch Queue
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    Download QR label and ship to release escrow payment
                  </p>
                </div>
                <Link
                  href="/orders-received"
                  className="text-xs font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap"
                >
                  All Orders →
                </Link>
              </div>

              <div className="overflow-x-auto">
                <Table className="min-w-[520px]">
                  <TableHeader className="bg-slate-50 dark:bg-zinc-950/60">
                    <TableRow className="border-slate-200 dark:border-zinc-800 hover:bg-transparent">
                      <TableHead className="text-xs font-semibold text-slate-500 pl-5">Order</TableHead>
                      <TableHead className="text-xs font-semibold text-slate-500">Product</TableHead>
                      <TableHead className="text-xs font-semibold text-slate-500">Amount</TableHead>
                      <TableHead className="text-xs font-semibold text-slate-500 text-right pr-5">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.pendingOrders.length > 0 ? (
                      stats.pendingOrders.map((order) => (
                        <TableRow
                          key={order.id}
                          className="border-slate-100 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800/40"
                        >
                          <TableCell className="pl-5">
                            <Link
                              href={`/order/${order.id}`}
                              className="font-mono text-xs text-[#1E3A8A] dark:text-[#E5C158] hover:underline"
                            >
                              #{order.id.slice(0, 8).toUpperCase()}
                            </Link>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              {formatDate(order.created_at)}
                            </p>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <ProductImage
                                src={order.product?.image_url}
                                alt={order.product?.name || 'Product'}
                                category={order.product?.category}
                                aspect="square"
                                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-zinc-800 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[150px]">
                                  {order.product?.name || 'Wholesale Item'}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                                  Qty: {order.quantity} {order.product?.unit || 'units'}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="font-semibold text-sm text-slate-900 dark:text-white tabular-nums">
                            {formatINR(Number(order.total_amount || 0))}
                          </TableCell>
                          <TableCell className="text-right pr-5">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDownloadQr(order)}
                                className="h-8 px-2.5 text-xs rounded-lg"
                              >
                                <QrCode className="w-3.5 h-3.5 mr-1" /> QR
                              </Button>
                              <Button
                                size="sm"
                                disabled={busyOrderId === order.id}
                                onClick={() => handleMarkShipped(order.id)}
                                className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg btn-press"
                              >
                                <Truck className="w-3.5 h-3.5 mr-1" />
                                {busyOrderId === order.id ? 'Updating…' : 'Ship'}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-10 text-sm text-slate-500 dark:text-zinc-400">
                          No escrow orders waiting for dispatch right now.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* ── Recent Catalog Items ── */}
            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Your Latest Catalog Items</h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    Active SKUs visible to retailers across Tradigoo
                  </p>
                </div>
                <Link href="/inventory" className="text-xs font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap">
                  Open Inventory →
                </Link>
              </div>

              {inventory.length === 0 ? (
                <EmptyState
                  icon={<Package className="w-7 h-7" />}
                  title="Your catalog is empty"
                  description="Add your first wholesale product with photos and MOQ pricing to start receiving orders."
                  compact
                  action={{ label: 'Add First Product', onClick: () => router.push('/inventory?action=add') }}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {inventory.slice(0, 4).map((item) => {
                    const stockQty = typeof item.stock_quantity === 'number' ? item.stock_quantity : null;
                    const isLow = stockQty !== null && stockQty > 0 && stockQty <= 10;
                    const isOut = stockQty === 0;
                    return (
                      <Link
                        key={item.id}
                        href="/inventory"
                        className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-zinc-800 hover:border-[#1E3A8A]/40 transition-colors group"
                      >
                        <ProductImage
                          src={item.image_url}
                          alt={item.name}
                          category={item.category}
                          aspect="square"
                          className="w-12 h-12 rounded-xl border border-slate-200 dark:border-zinc-800 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] transition-colors">
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                            {formatINR(Number(item.base_price || 0))} / {item.unit || 'unit'} · MOQ {item.min_order_quantity}
                          </p>
                          {stockQty !== null && (
                            <p className={`text-[11px] mt-0.5 ${isOut ? 'stock-out' : isLow ? 'stock-low' : 'stock-in'}`}>
                              {isOut ? 'Out of stock' : isLow ? `Low: ${stockQty}` : `${stockQty} in stock`}
                            </p>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right 1/3: Trust Score + Quick Actions */}
          <div className="space-y-5">

            {/* ── Prominent Trust Score ── */}
            <TradigooTrustScore
              userId={user?.id}
              activeListings={stats.activeSkus}
              variant="compact"
              detailsHref="/profile?tab=trust"
            />

            {/* ── GST Verification CTA (shown only if not verified) ── */}
            {!user?.gst_verified && (
              <div className="rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0F172A] text-white p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <ShieldCheck className="w-4 h-4" />
                  Compliance Priority
                </div>
                <h3 className="text-base font-bold">Verify GST to Build Buyer Confidence</h3>
                <p className="text-xs text-blue-100 leading-relaxed">
                  Retailers filter by GST-verified suppliers. Submit your GSTIN for review.
                </p>
                <Button
                  onClick={() => router.push('/profile?tab=trust')}
                  className="w-full bg-amber-500 text-slate-950 hover:bg-amber-400 font-bold text-xs btn-press"
                >
                  Complete GST Verification <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            )}

            {/* ── Quick Action Links ── */}
            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Quick Actions</h3>
              {[
                { icon: <Package className="w-4 h-4 text-[#1E3A8A] dark:text-blue-400" />, label: 'Manage Inventory', path: '/inventory' },
                { icon: <Truck className="w-4 h-4 text-purple-600" />, label: 'All Orders Received', path: '/orders-received' },
                { icon: <BarChart3 className="w-4 h-4 text-amber-600" />, label: 'Business Analytics', path: '/profile?tab=analytics' },
                { icon: <ShieldCheck className="w-4 h-4 text-emerald-600" />, label: 'Credibility & GST', path: '/profile?tab=trust' },
              ].map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => router.push(item.path)}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors text-left group"
                >
                  <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] transition-colors">
                    {item.icon}
                    {item.label}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] transition-colors" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
