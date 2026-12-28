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
import { StatusBadge } from '@/components/ui/status-badge';
import { AnimatedNumber, FadeUp } from '@/components/ui/motion-primitives';
import { ProductFormDialog } from '@/components/inventory/product-form-dialog';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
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
} from 'lucide-react';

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
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `seller_id=eq.${user.id}`,
        },
        (payload: any) => {
          const newOrder = payload.new as any;
          if (newOrder?.status === 'payment_in_escrow') {
            toast.success('New Escrow Order Received', {
              description: 'Payment secured in escrow. Prepare parcel & download QR label.',
              duration: 6000,
            });
          }
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, loadData]);

  const stats = useMemo(() => {
    const activeSkus = inventory.filter((p) => p.is_active !== false).length;
    const lowStockSkus = inventory.filter(
      (p) => typeof p.stock_quantity === 'number' && p.stock_quantity <= 10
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
      totalSkus: inventory.length,
      pendingCount: pendingEscrow.length,
      completedCount,
      dispatchedCount,
      disputedCount,
      totalOrders: orders.length,
      totalRevenue,
      pendingOrders: pendingEscrow.slice(0, 6),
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
          courier_proof: {
            pickup_time: new Date().toISOString(),
            method: 'wholesaler_handover',
          },
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Could not mark order shipped');

      toast.success('Order marked Ready for Pickup & Shipped.');
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: 'shipped' } : o))
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update order status');
    } finally {
      setBusyOrderId(null);
    }
  };

  if (loading && inventory.length === 0 && orders.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 p-6 sm:p-10">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="h-12 w-72 rounded-xl bg-slate-200 dark:bg-zinc-800 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 animate-pulse"
              />
            ))}
          </div>
          <div className="h-72 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 pb-24 md:pb-12 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Premium Supplier Header Banner */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#132245] to-[#1E3A8A] border border-white/10 text-white p-5 sm:p-7 shadow-sm">
          <div className="pointer-events-none absolute -top-16 -right-16 w-64 h-64 rounded-full bg-[#C9A227]/15 blur-3xl" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#C9A227]/40 to-transparent" />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100/90">
                <span className="font-semibold text-[#E5C158]">Wholesaler Portal</span>
                {user?.location && (
                  <>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#E5C158] shrink-0" />
                      {user.location}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="inline-flex items-center gap-1">
                  {user?.gst_verified ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>GST Verified</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>GST Pending</span>
                    </>
                  )}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                {user?.business_name || user?.name || 'Supplier Dashboard'}
              </h1>
              <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                Manage wholesale inventory, product media, and escrow-protected order dispatch from one desk.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="outline"
                onClick={loadData}
                disabled={loading}
                className="h-10 text-xs font-semibold whitespace-nowrap bg-white/10 hover:bg-white/20 text-white border-white/20 rounded-xl"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push('/profile?tab=business')}
                className="h-10 text-xs font-semibold whitespace-nowrap bg-white/10 hover:bg-white/20 text-white border-white/20 rounded-xl"
              >
                <Building2 className="w-3.5 h-3.5 mr-1.5" />
                Business Profile
              </Button>
              <ProductFormDialog onSuccess={loadData}>
                <Button className="h-10 px-4 bg-[#C9A227] hover:bg-[#E5C158] text-[#0F172A] font-bold text-xs sm:text-sm rounded-xl whitespace-nowrap">
                  <Plus className="w-4 h-4 mr-1.5" /> Add SKU
                </Button>
              </ProductFormDialog>
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="outline" onClick={loadData}>
              Retry
            </Button>
          </div>
        )}

        {/* Real DB KPIs — single hairline-bordered strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-4 sm:p-5 hover:shadow-sm transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Order Volume
              </span>
              <IndianRupee className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              <AnimatedNumber value={stats.totalRevenue} prefix="₹" />
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
              {stats.totalOrders} total orders
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push('/orders-received')}
            className="text-left rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-4 sm:p-5 hover:border-[#C9A227]/60 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Ready for Dispatch
              </span>
              <Truck className="w-4 h-4 text-[#C9A227] shrink-0" />
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              <AnimatedNumber value={stats.pendingCount} />
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
              {stats.dispatchedCount} in transit / delivered
            </p>
          </button>

          <button
            type="button"
            onClick={() => router.push('/orders-received')}
            className="text-left rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-4 sm:p-5 hover:border-emerald-500/50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Completed Orders
              </span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              <AnimatedNumber value={stats.completedCount} />
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
              {stats.disputedCount > 0 ? `${stats.disputedCount} disputed` : '0 disputed'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => router.push('/inventory')}
            className="text-left rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-4 sm:p-5 hover:border-[#1E3A8A]/50 dark:hover:border-[#C9A227]/50 hover:-translate-y-0.5 hover:shadow-sm transition-all duration-200"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Active Inventory
              </span>
              <Package className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
            </div>
            <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              <AnimatedNumber value={stats.activeSkus} />
              <span className="text-sm font-normal text-slate-400 dark:text-zinc-500">
                {' '}
                / {stats.totalSkus}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
              {stats.lowStockSkus > 0 ? `${stats.lowStockSkus} low stock` : 'Manage catalog →'}
            </p>
          </button>
        </div>

        {/* Real-data Order Status Breakdown chart (only shown when orders exist) */}
        {stats.totalOrders > 0 && (
          <FadeUp className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Order Status Breakdown
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Live distribution across your {stats.totalOrders} received orders
                </p>
              </div>
              <Link
                href="/orders-received"
                className="text-xs font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap"
              >
                Open Orders →
              </Link>
            </div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { label: 'Pending / Escrow', count: stats.pendingCount, fill: '#1E3A8A' },
                    { label: 'Transit / Inspection', count: stats.dispatchedCount, fill: '#C9A227' },
                    { label: 'Completed', count: stats.completedCount, fill: '#059669' },
                    { label: 'Disputed', count: stats.disputedCount, fill: '#E11D48' },
                  ]}
                  margin={{ top: 4, right: 12, left: -20, bottom: 0 }}
                >
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {[
                      { fill: '#1E3A8A' },
                      { fill: '#C9A227' },
                      { fill: '#059669' },
                      { fill: '#E11D48' },
                    ].map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </FadeUp>
        )}

        {/* Main Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Pending Escrow Orders Queue */}
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-zinc-800">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Pending Escrow Dispatch Queue
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Print verification QR and hand over to courier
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
                <Table className="min-w-[540px]">
                  <TableHeader className="bg-slate-50 dark:bg-zinc-950/60">
                    <TableRow className="border-slate-200 dark:border-zinc-800 hover:bg-transparent">
                      <TableHead className="text-xs font-semibold">Order</TableHead>
                      <TableHead className="text-xs font-semibold">Product</TableHead>
                      <TableHead className="text-xs font-semibold">Status</TableHead>
                      <TableHead className="text-xs font-semibold">Amount</TableHead>
                      <TableHead className="text-xs font-semibold text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.pendingOrders.length > 0 ? (
                      stats.pendingOrders.map((order) => (
                        <TableRow
                          key={order.id}
                          className="border-slate-100 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800/40"
                        >
                          <TableCell className="font-mono text-xs text-slate-600 dark:text-zinc-300">
                            <Link href={`/order/${order.id}`} className="hover:underline text-[#1E3A8A] dark:text-[#E5C158]">
                              #{order.id.slice(0, 8)}
                            </Link>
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
                                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[170px]">
                                  {order.product?.name || 'Wholesale Item'}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                                  Qty: {order.quantity}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={order.status} size="xs" />
                          </TableCell>
                          <TableCell className="font-semibold text-xs text-slate-900 dark:text-white tabular-nums">
                            ₹{Number(order.total_amount || 0).toLocaleString('en-IN')}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDownloadQr(order)}
                                className="h-8 px-2.5 text-xs"
                              >
                                <QrCode className="w-3.5 h-3.5 mr-1" /> QR
                              </Button>
                              <Button
                                size="sm"
                                disabled={busyOrderId === order.id}
                                onClick={() => handleMarkShipped(order.id)}
                                className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                <Truck className="w-3.5 h-3.5 mr-1" />
                                {busyOrderId === order.id ? 'Updating...' : 'Ship'}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-sm text-slate-500 dark:text-zinc-400">
                          No escrow orders waiting for dispatch right now.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Wholesaler's Real Listed Products */}
            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Your Latest Catalog Items
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Active SKUs visible to retailers across Tradigoo
                  </p>
                </div>
                <Link
                  href="/inventory"
                  className="text-xs font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline whitespace-nowrap"
                >
                  Open Inventory →
                </Link>
              </div>

              {inventory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 p-6 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200">
                    Your catalog is empty
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Add your first wholesale product with photos and MOQ pricing to start receiving orders.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {inventory.slice(0, 4).map((item) => (
                    <Link
                      key={item.id}
                      href="/inventory"
                      className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-zinc-800 hover:border-blue-500/40 transition-colors"
                    >
                      <ProductImage
                        src={item.image_url}
                        alt={item.name}
                        category={item.category}
                        aspect="square"
                        className="w-12 h-12 rounded-lg border border-slate-200 dark:border-zinc-800 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                          ₹{Number(item.base_price || 0).toLocaleString('en-IN')} / {item.unit || 'unit'} · MOQ {item.min_order_quantity}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar: Dedicated Tradigoo Trust Score + Quick Links */}
          <div className="space-y-5">
            <TradigooTrustScore
              userId={user?.id}
              activeListings={stats.activeSkus}
              variant="compact"
              detailsHref="/profile?tab=trust"
            />

            {!user?.gst_verified && (
              <div className="rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0F172A] text-white p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <ShieldCheck className="w-4 h-4" />
                  Compliance Priority
                </div>
                <h3 className="text-base font-bold">Verify GST to Build Buyer Confidence</h3>
                <p className="text-xs text-blue-100 leading-relaxed">
                  Retailers filter by GST-verified suppliers in the marketplace. Submit your GSTIN for review.
                </p>
                <Button
                  onClick={() => router.push('/profile?tab=trust')}
                  className="w-full bg-amber-500 text-slate-950 hover:bg-amber-400 font-bold text-xs"
                >
                  Complete GST Verification <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            )}

            <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                Quick Actions
              </h3>
              <button
                type="button"
                onClick={() => router.push('/inventory')}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors text-left"
              >
                <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-zinc-200">
                  <Package className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158]" /> Manage Inventory
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => router.push('/orders-received')}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors text-left"
              >
                <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-zinc-200">
                  <Clock className="w-4 h-4 text-[#C9A227]" /> All Orders Received
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => router.push('/profile?tab=trust')}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors text-left"
              >
                <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-zinc-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> Credibility &amp; GST
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
