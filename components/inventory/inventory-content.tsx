'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { authFetch } from '@/lib/auth-fetch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ProductImage } from '@/components/ui/product-image';
import { StatusBadge } from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  ProductFormDialog,
  EditableProduct,
  PRODUCT_CATEGORIES,
} from '@/components/inventory/product-form-dialog';
import { toast } from 'sonner';
import {
  Plus,
  Search,
  MoreHorizontal,
  ArrowLeft,
  Trash2,
  Pencil,
  Eye,
  EyeOff,
  RefreshCw,
  X,
  Package,
  AlertTriangle,
  CheckCircle2,
  PauseCircle,
} from 'lucide-react';

interface InventoryContentProps {
  initialProducts: any[];
}

export default function InventoryContent({ initialProducts }: InventoryContentProps) {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<any[]>(initialProducts || []);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'moq_asc' | 'stock_asc'>('newest');

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<EditableProduct | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const userId = user?.id;

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setAddDialogOpen(true);
    }
  }, [searchParams]);

  const fetchProducts = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const res = await authFetch(
        `/api/products?sellerId=${encodeURIComponent(userId)}&includeInactive=true&limit=200`,
        { cache: 'no-store' }
      );
      if (!res.ok) throw new Error('Failed to load inventory');
      const data = await res.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err?.message || 'Could not refresh inventory');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      fetchProducts();
    }
  }, [userId, fetchProducts]);

  const inventoryStats = useMemo(() => {
    const active = products.filter((p) => p.is_active !== false).length;
    const paused = products.length - active;
    const lowStock = products.filter(
      (p) => typeof p.stock_quantity === 'number' && Number.isFinite(p.stock_quantity) && p.stock_quantity <= 10
    ).length;
    return { total: products.length, active, paused, lowStock };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (categoryFilter !== 'All' && (p.category || '') !== categoryFilter) {
        return false;
      }
      if (statusFilter === 'active' && p.is_active === false) return false;
      if (statusFilter === 'paused' && p.is_active !== false) return false;
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.batch_number || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });
    const sorted = [...list];
    if (sortBy === 'price_asc') {
      sorted.sort((a, b) => Number(a.base_price || 0) - Number(b.base_price || 0));
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => Number(b.base_price || 0) - Number(a.base_price || 0));
    } else if (sortBy === 'moq_asc') {
      sorted.sort((a, b) => Number(a.min_order_quantity || 0) - Number(b.min_order_quantity || 0));
    } else if (sortBy === 'stock_asc') {
      sorted.sort((a, b) => Number(a.stock_quantity ?? Number.MAX_SAFE_INTEGER) - Number(b.stock_quantity ?? Number.MAX_SAFE_INTEGER));
    } else {
      sorted.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    }
    return sorted;
  }, [products, searchQuery, categoryFilter, statusFilter, sortBy]);

  const handleToggleActive = async (product: any) => {
    const nextActive = product.is_active === false;
    try {
      const res = await authFetch(`/api/products/${product.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: nextActive }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Failed to update status');

      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? { ...item, is_active: nextActive } : item))
      );
      toast.success(nextActive ? 'Listing activated in Marketplace.' : 'Listing paused.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not update product status');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const response = await authFetch(`/api/products/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to delete product');

      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast.success(`"${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen pb-24 md:pb-12 bg-slate-50 dark:bg-zinc-950 transition-colors page-enter">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white mb-1 pl-0"
              onClick={() => router.back()}
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
            </Button>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Inventory Management
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
              Manage B2B catalog listings, product photos, MOQ tiers, and visibility.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchProducts}
              disabled={loading}
              className="h-10 text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <ProductFormDialog
              open={addDialogOpen}
              onOpenChange={(val) => {
                setAddDialogOpen(val);
                if (!val && searchParams.get('action') === 'add') {
                  router.replace('/inventory', { scroll: false });
                }
              }}
              onSuccess={fetchProducts}
            >
              <Button className="h-10 px-5 bg-[#0F172A] hover:bg-[#132245] dark:bg-[#C9A227] dark:text-[#0F172A] dark:hover:bg-[#E5C158] text-white rounded-xl font-semibold text-xs sm:text-sm">
                <Plus className="w-4 h-4 mr-1.5 text-[#E5C158] dark:text-[#0F172A]" />
                Add SKU
              </Button>
            </ProductFormDialog>
          </div>
        </div>

        {/* Real-data Inventory Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Total SKUs</p>
              <p className="font-display text-xl font-bold text-slate-900 dark:text-white tabular-nums">{inventoryStats.total}</p>
            </div>
            <Package className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
          </div>
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Active</p>
              <p className="font-display text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{inventoryStats.active}</p>
            </div>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Paused</p>
              <p className="font-display text-xl font-bold text-slate-700 dark:text-zinc-300 tabular-nums">{inventoryStats.paused}</p>
            </div>
            <PauseCircle className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 px-4 py-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Low Stock (≤10)</p>
              <p className="font-display text-xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">{inventoryStats.lowStock}</p>
            </div>
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
        </div>

        {/* Search + Filters */}
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product name, category, or batch number..."
              className="pl-10 pr-9 h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-xl text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200"
            >
              <option value="All">All Categories</option>
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label="Sort products"
              className="h-10 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-semibold text-slate-700 dark:text-zinc-200"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="moq_asc">Lowest MOQ</option>
              <option value="stock_asc">Lowest Stock</option>
            </select>

            <div className="flex items-center gap-1.5">
              {(['all', 'active', 'paused'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`h-10 px-3.5 rounded-xl text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                    statusFilter === st
                      ? 'bg-[#0F172A] dark:bg-[#C9A227] text-[#E5C158] dark:text-[#0F172A]'
                      : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-[#1E3A8A]/40'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Card Layout */}
        <div className="md:hidden space-y-3">
          {loading && products.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-sm text-slate-500">
              Loading inventory...
            </div>
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title={products.length === 0 ? 'No products listed yet' : 'No matching products'}
              description={
                products.length === 0
                  ? 'Add your first wholesale product with photos, MOQ pricing, and stock details to start receiving orders.'
                  : 'Try clearing your search query or switching filters.'
              }
              action={
                products.length === 0 ? (
                  <Button
                    onClick={() => setAddDialogOpen(true)}
                    className="bg-[#0F172A] hover:bg-[#132245] dark:bg-[#C9A227] dark:text-[#0F172A] text-white rounded-xl"
                  >
                    <Plus className="w-4 h-4 mr-1.5" /> Add SKU
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('All');
                      setStatusFilter('all');
                    }}
                  >
                    Clear filters
                  </Button>
                )
              }
            />
          ) : (
            filteredProducts.map((product) => {
              const isActive = product.is_active !== false;
              const stockQty =
                typeof product.stock_quantity === 'number' && Number.isFinite(product.stock_quantity)
                  ? Math.max(0, Math.floor(product.stock_quantity))
                  : null;
              const isLowStock = stockQty !== null && stockQty > 0 && stockQty <= 10;
              return (
                <div
                  key={product.id}
                  className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <ProductImage
                      src={product.image_url}
                      alt={product.name}
                      category={product.category}
                      aspect="square"
                      className="w-16 h-16 rounded-xl border border-slate-200 dark:border-zinc-800 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-sm text-slate-900 dark:text-white leading-snug line-clamp-2">
                          {product.name}
                        </p>
                        <StatusBadge
                          label={isActive ? 'Active' : 'Paused'}
                          tone={isActive ? 'emerald' : 'neutral'}
                          size="xs"
                        />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                        {product.category || 'General'}
                        {product.batch_number ? ` · Batch ${product.batch_number}` : ''}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-white">
                          ₹{Number(product.base_price || 0).toLocaleString('en-IN')}
                          <span className="font-normal text-slate-500"> / {product.unit || 'unit'}</span>
                        </span>
                        <span className="text-slate-300 dark:text-zinc-700">·</span>
                        <span className="text-slate-600 dark:text-zinc-300">
                          MOQ {product.min_order_quantity}
                        </span>
                        {stockQty !== null && (
                          <>
                            <span className="text-slate-300 dark:text-zinc-700">·</span>
                            <span
                              className={
                                stockQty === 0
                                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                                  : isLowStock
                                  ? 'font-semibold text-amber-700 dark:text-amber-400'
                                  : 'font-medium text-emerald-700 dark:text-emerald-400'
                              }
                            >
                              {stockQty === 0 ? 'Out of stock' : `${stockQty} in stock`}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2.5 border-t border-slate-100 dark:border-zinc-800">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingProduct(product);
                        setEditDialogOpen(true);
                      }}
                      className="flex-1 h-9 text-xs font-semibold rounded-lg"
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleActive(product)}
                      className="h-9 px-3 text-xs font-semibold rounded-lg"
                    >
                      {isActive ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5 mr-1" /> Pause
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 mr-1" /> Activate
                        </>
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete product"
                      onClick={() => setDeleteTarget(product)}
                      className="h-9 w-9 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Inventory Table */}
        <div className="hidden md:block rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
          <Table className="min-w-[740px]">
            <TableHeader className="bg-slate-50 dark:bg-zinc-950/60">
              <TableRow className="hover:bg-transparent border-slate-200 dark:border-zinc-800">
                <TableHead className="text-xs font-semibold pl-5">Product</TableHead>
                <TableHead className="text-xs font-semibold">Category</TableHead>
                <TableHead className="text-xs font-semibold">Stock</TableHead>
                <TableHead className="text-xs font-semibold">Visibility</TableHead>
                <TableHead className="text-xs font-semibold">Wholesale Price</TableHead>
                <TableHead className="text-xs font-semibold text-right pr-5">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-sm text-slate-500">
                    <div className="flex flex-col items-center gap-3">
                      <div className="skeleton-shimmer h-4 w-32 rounded" />
                      <div className="skeleton-shimmer h-3 w-48 rounded" />
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="p-6">
                    <EmptyState
                      icon={Package}
                      title={products.length === 0 ? 'No products listed yet' : 'No matching products'}
                      description={
                        products.length === 0
                          ? 'Click "Add SKU" to upload photos and publish your first wholesale listing.'
                          : 'Try clearing your search query or switching filters.'
                      }
                      className="border-0 bg-transparent py-8"
                      action={
                        products.length === 0 ? (
                          <Button
                            onClick={() => setAddDialogOpen(true)}
                            className="bg-[#0F172A] hover:bg-[#132245] dark:bg-[#C9A227] dark:text-[#0F172A] text-white rounded-xl"
                          >
                            <Plus className="w-4 h-4 mr-1.5" /> Add SKU
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-xl"
                            onClick={() => {
                              setSearchQuery('');
                              setCategoryFilter('All');
                              setStatusFilter('all');
                            }}
                          >
                            Clear filters
                          </Button>
                        )
                      }
                    />
                  </TableCell>
                </TableRow>
              ) : (
                filteredProducts.map((product) => {
                  const isActive = product.is_active !== false;
                  const stockQty =
                    typeof product.stock_quantity === 'number' && Number.isFinite(product.stock_quantity)
                      ? Math.max(0, Math.floor(product.stock_quantity))
                      : null;
                  const isLowStock = stockQty !== null && stockQty > 0 && stockQty <= 10;
                  return (
                    <TableRow
                      key={product.id}
                      className="border-slate-100 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800/40"
                    >
                      <TableCell className="py-3.5 pl-5">
                        <div className="flex items-center gap-3.5">
                          <ProductImage
                            src={product.image_url}
                            alt={product.name}
                            category={product.category}
                            aspect="square"
                            className="w-12 h-12 rounded-xl border border-slate-200 dark:border-zinc-800 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-slate-900 dark:text-white truncate max-w-[230px]">
                              {product.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums mt-0.5">
                              MOQ: {product.min_order_quantity} {product.unit || 'unit'}
                              {product.batch_number ? ` · Batch ${product.batch_number}` : ''}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                        {product.category || 'General'}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {stockQty === null ? (
                          <span className="text-slate-400 dark:text-zinc-500">—</span>
                        ) : stockQty === 0 ? (
                          <span className="font-semibold text-rose-600 dark:text-rose-400">Out of stock</span>
                        ) : isLowStock ? (
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            {stockQty} left
                          </span>
                        ) : (
                          <span className="font-medium text-slate-800 dark:text-zinc-200">
                            {stockQty.toLocaleString('en-IN')} {product.unit || 'units'}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          label={isActive ? 'Active' : 'Paused'}
                          tone={isActive ? 'emerald' : 'neutral'}
                        />
                      </TableCell>
                      <TableCell className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                        ₹{Number(product.base_price || 0).toLocaleString('en-IN')}
                        <span className="text-xs font-normal text-slate-500">
                          {' '}
                          / {product.unit || 'unit'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right pr-5">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingProduct(product);
                              setEditDialogOpen(true);
                            }}
                            className="h-8 px-2.5 text-xs"
                          >
                            <Pencil className="w-3.5 h-3.5 mr-1" /> Edit
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleToggleActive(product)}>
                                {isActive ? (
                                  <>
                                    <EyeOff className="w-4 h-4 mr-2" /> Pause Listing
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-4 h-4 mr-2" /> Activate Listing
                                  </>
                                )}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-rose-600 focus:text-rose-600"
                                onClick={() => setDeleteTarget(product)}
                              >
                                <Trash2 className="w-4 h-4 mr-2" /> Delete Product
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Edit Dialog */}
      <ProductFormDialog
        product={editingProduct}
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        onSuccess={fetchProducts}
      />

      {/* Delete Confirmation Dialog (replaces browser confirm) */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="bg-white dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Product Listing?</DialogTitle>
            <DialogDescription className="text-sm text-slate-500 dark:text-zinc-400">
              This will permanently remove <strong className="text-slate-900 dark:text-white">{deleteTarget?.name}</strong> from your wholesale catalog. Existing orders referencing it will remain intact.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              onClick={confirmDelete}
              disabled={deleting}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              {deleting ? 'Deleting...' : 'Delete Product'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
