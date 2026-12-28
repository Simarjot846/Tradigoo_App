'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { authFetch } from '@/lib/auth-fetch';
import {
  Loader2,
  Upload,
  X,
  ImageIcon,
  Film,
  Star,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
} from 'lucide-react';

export const PRODUCT_CATEGORIES = [
  'Grains & Pulses',
  'Spices & Condiments',
  'Edible Oils',
  'Beverages & Tea',
  'FMCG & Packaged',
  'Dry Fruits',
  'Textiles & Apparel',
  'Electronics & Accessories',
  'Health & Personal Care',
  'General',
];

export const PRODUCT_UNITS = ['kg', 'quintal', 'litre', 'piece', 'box', 'carton', 'pack', 'dozen'];

export interface MediaDraftItem {
  id?: string;
  public_url: string;
  storage_path?: string;
  media_type: 'image' | 'video';
  mime_type?: string;
  file_size?: number;
  is_primary: boolean;
}

export interface EditableProduct {
  id: string;
  name: string;
  category: string;
  base_price: number;
  min_order_quantity: number;
  stock_quantity?: number;
  unit: string;
  description?: string | null;
  image_url?: string | null;
  media?: MediaDraftItem[];
  specifications?: Record<string, string>;
  batch_number?: string | null;
  expiry_date?: string | null;
  is_active?: boolean;
}

interface ProductFormDialogProps {
  children?: React.ReactNode;
  product?: EditableProduct | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSuccess?: () => void;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
const ALLOWED_IMAGES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_VIDEOS = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_MEDIA_ITEMS = 8;

export function ProductFormDialog({
  children,
  product,
  open: controlledOpen,
  onOpenChange,
  onSuccess,
}: ProductFormDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (val: boolean) => {
    if (onOpenChange) onOpenChange(val);
    if (controlledOpen === undefined) setInternalOpen(val);
  };

  const isEdit = Boolean(product?.id);

  const [name, setName] = useState('');
  const [category, setCategory] = useState(PRODUCT_CATEGORIES[0]);
  const [basePrice, setBasePrice] = useState('');
  const [moq, setMoq] = useState('10');
  const [stockQty, setStockQty] = useState('100');
  const [unit, setUnit] = useState('kg');
  const [description, setDescription] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [specRows, setSpecRows] = useState<Array<{ key: string; value: string }>>([]);

  const [mediaItems, setMediaItems] = useState<MediaDraftItem[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (product) {
      setName(product.name || '');
      setCategory(product.category || PRODUCT_CATEGORIES[0]);
      setBasePrice(String(product.base_price ?? ''));
      setMoq(String(product.min_order_quantity ?? 1));
      setStockQty(String(product.stock_quantity ?? 100));
      setUnit(product.unit || 'kg');
      setDescription(product.description || '');
      setBatchNumber(product.batch_number || '');
      setExpiryDate(product.expiry_date ? String(product.expiry_date).slice(0, 10) : '');
      setIsActive(product.is_active !== false);

      const specs = product.specifications;
      if (specs && typeof specs === 'object') {
        setSpecRows(
          Object.entries(specs).map(([k, v]) => ({ key: k, value: String(v ?? '') }))
        );
      } else {
        setSpecRows([]);
      }

      if (Array.isArray(product.media) && product.media.length > 0) {
        setMediaItems(product.media);
      } else if (product.image_url) {
        setMediaItems([
          { public_url: product.image_url, media_type: 'image', is_primary: true },
        ]);
      } else {
        setMediaItems([]);
      }

      // Fetch full media gallery when editing an existing listing
      if (product.id) {
        fetch(`/api/products/${encodeURIComponent(product.id)}/media`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((rows) => {
            if (Array.isArray(rows) && rows.length > 0) {
              setMediaItems(
                rows.map((m: any) => ({
                  id: m.id,
                  public_url: m.public_url,
                  storage_path: m.storage_path,
                  media_type: m.media_type === 'video' ? 'video' : 'image',
                  mime_type: m.mime_type,
                  file_size: m.file_size,
                  is_primary: Boolean(m.is_primary),
                }))
              );
            }
          })
          .catch(() => {});
      }
    } else {
      setName('');
      setCategory(PRODUCT_CATEGORIES[0]);
      setBasePrice('');
      setMoq('10');
      setStockQty('100');
      setUnit('kg');
      setDescription('');
      setBatchNumber('');
      setExpiryDate('');
      setIsActive(true);
      setMediaItems([]);
      setSpecRows([]);
    }
  }, [open, product]);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_MEDIA_ITEMS - mediaItems.length;
    if (remainingSlots <= 0) {
      toast.info(`Maximum ${MAX_MEDIA_ITEMS} media items allowed per product.`);
      return;
    }

    const batch = files.slice(0, remainingSlots);
    setUploadingCount((c) => c + batch.length);

    for (const file of batch) {
      const mime = (file.type || '').toLowerCase();
      const isImage = ALLOWED_IMAGES.includes(mime);
      const isVideo = ALLOWED_VIDEOS.includes(mime);

      if (!isImage && !isVideo) {
        toast.error(`"${file.name}" is unsupported. Use JPG, PNG, WebP, GIF, MP4, WebM, or MOV.`);
        setUploadingCount((c) => Math.max(0, c - 1));
        continue;
      }

      const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
      if (file.size > maxBytes) {
        toast.error(`"${file.name}" exceeds ${isVideo ? '25 MB' : '5 MB'} limit.`);
        setUploadingCount((c) => Math.max(0, c - 1));
        continue;
      }

      try {
        const formData = new FormData();
        formData.append('file', file);

        const res = await authFetch('/api/products/upload', {
          method: 'POST',
          body: formData,
        });
        const payload = await res.json();
        if (!res.ok || !payload.url) {
          throw new Error(payload.error || 'Upload failed');
        }

        setMediaItems((prev) => {
          const hasPrimaryImage = prev.some((m) => m.media_type === 'image' && m.is_primary);
          return [
            ...prev,
            {
              public_url: payload.url,
              storage_path: payload.path,
              media_type: payload.media_type === 'video' ? 'video' : 'image',
              mime_type: payload.mime_type || mime,
              file_size: payload.file_size || file.size,
              is_primary: !isVideo && !hasPrimaryImage,
            },
          ];
        });
      } catch (err: any) {
        toast.error(`Failed to upload "${file.name}": ${err?.message || 'Unknown error'}`);
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const setPrimary = (idx: number) => {
    const target = mediaItems[idx];
    if (!target || target.media_type === 'video') {
      toast.info('Only an image can be selected as the primary thumbnail.');
      return;
    }
    setMediaItems((prev) =>
      prev.map((item, i) => ({ ...item, is_primary: i === idx }))
    );
  };

  const moveItem = (idx: number, direction: -1 | 1) => {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= mediaItems.length) return;
    setMediaItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const removeMedia = (idx: number) => {
    setMediaItems((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (!next.some((m) => m.media_type === 'image' && m.is_primary)) {
        const firstImgIdx = next.findIndex((m) => m.media_type === 'image');
        if (firstImgIdx >= 0) next[firstImgIdx] = { ...next[firstImgIdx], is_primary: true };
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingCount > 0) {
      toast.info('Please wait for media uploads to finish.');
      return;
    }

    const parsedPrice = Number(basePrice);
    const parsedMoq = Math.floor(Number(moq));
    const parsedStock = Math.max(0, Math.floor(Number(stockQty || 0)));

    if (!name.trim()) {
      toast.error('Please enter a product name.');
      return;
    }
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      toast.error('Please enter a valid price greater than ₹0.');
      return;
    }
    if (isNaN(parsedMoq) || parsedMoq < 1) {
      toast.error('Minimum order quantity must be at least 1.');
      return;
    }

    const primaryImage =
      mediaItems.find((m) => m.media_type === 'image' && m.is_primary)?.public_url ||
      mediaItems.find((m) => m.media_type === 'image')?.public_url ||
      null;

    const specsObject: Record<string, string> = {};
    for (const row of specRows) {
      const k = row.key.trim();
      const v = row.value.trim();
      if (k && v) specsObject[k] = v;
    }

    setSaving(true);
    try {
      const endpoint = isEdit ? `/api/products/${product!.id}` : '/api/products';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await authFetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          category: category.trim() || 'General',
          base_price: parsedPrice,
          min_order_quantity: parsedMoq,
          stock_quantity: parsedStock,
          unit: unit.trim() || 'unit',
          description: description.trim(),
          image_url: primaryImage,
          media: mediaItems.map((m, idx) => ({ ...m, display_order: idx })),
          specifications: specsObject,
          batch_number: batchNumber.trim() || null,
          expiry_date: expiryDate || null,
          is_active: isActive,
        }),
      });

      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Failed to save product');

      toast.success(isEdit ? 'Product updated successfully.' : 'Product listed in marketplace.');
      setOpen(false);
      onSuccess?.();
    } catch (err: any) {
      toast.error(err?.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent className="bg-white dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white sm:max-w-2xl max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            {isEdit ? 'Edit Product Listing & Media' : 'Add New Wholesale Product'}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-zinc-400">
            Upload multiple product photos (max 5 MB each) and demo videos (max 25 MB each). Reorder media and choose a primary cover image.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* 1. Basic Information */}
          <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-[#0F172A] dark:bg-[#C9A227] text-[#E5C158] dark:text-[#0F172A] text-[11px] font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-zinc-200">
                Basic Information
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Product Name *
                </label>
                <Input
                  placeholder="e.g. Organic Basmati Rice"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Batch Number (optional)
                </label>
                <Input
                  placeholder="e.g. BATCH-2026-A"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-sm"
                />
              </div>
            </div>
          </section>

          {/* 2. Description & Wholesale Overview */}
          <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-[#0F172A] dark:bg-[#C9A227] text-[#E5C158] dark:text-[#0F172A] text-[11px] font-bold flex items-center justify-center shrink-0">
                2
              </span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-zinc-200">
                Description &amp; Wholesale Overview
              </h3>
            </div>
            <Textarea
              rows={2}
              placeholder="Grade, packaging size, dispatch lead time, shelf life..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="text-sm resize-none bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800"
            />
          </section>

          {/* 3. Category & Visibility */}
          <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-[#0F172A] dark:bg-[#C9A227] text-[#E5C158] dark:text-[#0F172A] text-[11px] font-bold flex items-center justify-center shrink-0">
                3
              </span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-zinc-200">
                Category &amp; Visibility
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Category *
                </label>
                <select
                  value={PRODUCT_CATEGORIES.includes(category) ? category : PRODUCT_CATEGORIES[0]}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C9A227]/40"
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              {isEdit && (
                <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-zinc-800 px-3 py-2.5 cursor-pointer bg-white dark:bg-zinc-900 sm:mt-5">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#1E3A8A] focus:ring-[#C9A227]"
                  />
                  <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Active in Retailer Marketplace
                  </span>
                </label>
              )}
            </div>
          </section>

          {/* 4. Pricing */}
          <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-[#0F172A] dark:bg-[#C9A227] text-[#E5C158] dark:text-[#0F172A] text-[11px] font-bold flex items-center justify-center shrink-0">
                4
              </span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-zinc-200">
                Pricing
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Price (₹) *
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="250"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  className="h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 tabular-nums"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Unit *
                </label>
                <select
                  value={PRODUCT_UNITS.includes(unit) ? unit : 'piece'}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full h-10 rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C9A227]/40"
                >
                  {PRODUCT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* 5. MOQ & Stock */}
          <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-[#0F172A] dark:bg-[#C9A227] text-[#E5C158] dark:text-[#0F172A] text-[11px] font-bold flex items-center justify-center shrink-0">
                5
              </span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-zinc-200">
                MOQ &amp; Stock
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Minimum Order Qty *
                </label>
                <Input
                  type="number"
                  min="1"
                  placeholder="10"
                  value={moq}
                  onChange={(e) => setMoq(e.target.value)}
                  className="h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 tabular-nums"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Stock Available
                </label>
                <Input
                  type="number"
                  min="0"
                  placeholder="100"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Expiry Date (optional)
                </label>
                <Input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-sm"
                />
              </div>
            </div>
          </section>

          {/* 6. Images & Videos */}
          <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-[#0F172A] dark:bg-[#C9A227] text-[#E5C158] dark:text-[#0F172A] text-[11px] font-bold flex items-center justify-center shrink-0">
                  6
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-zinc-200">
                  Images &amp; Videos ({mediaItems.length}/{MAX_MEDIA_ITEMS})
                </h3>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                onChange={handleFilesSelected}
                className="hidden"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 text-xs gap-1.5 rounded-lg"
                disabled={mediaItems.length >= MAX_MEDIA_ITEMS}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5" />
                Add Media
              </Button>
            </div>

            {mediaItems.length === 0 && uploadingCount === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/60 p-5 text-center hover:border-[#C9A227] transition-colors"
              >
                <div className="flex items-center justify-center gap-2 mb-2 text-[#1E3A8A] dark:text-[#E5C158]">
                  <ImageIcon className="w-5 h-5" />
                  <Film className="w-5 h-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                  Select multiple photos or short product videos
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                  JPG, PNG, WebP, GIF (5 MB) · MP4, WebM, MOV (25 MB)
                </p>
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {mediaItems.map((item, idx) => (
                  <div
                    key={`${item.public_url}-${idx}`}
                    className={`relative rounded-xl overflow-hidden border ${
                      item.is_primary
                        ? 'border-[#C9A227] ring-2 ring-[#C9A227]/30'
                        : 'border-slate-200 dark:border-zinc-800'
                    } bg-slate-100 dark:bg-zinc-900`}
                  >
                    <div className="aspect-square relative flex items-center justify-center">
                      {item.media_type === 'video' ? (
                        <video
                          src={item.public_url}
                          className="w-full h-full object-cover"
                          muted
                          playsInline
                        />
                      ) : (
                        <img
                          src={item.public_url}
                          alt={`Product media ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}

                      {item.media_type === 'video' && (
                        <span className="absolute top-1.5 left-1.5 bg-slate-900/85 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                          <Film className="w-3 h-3" /> Video
                        </span>
                      )}

                      {item.is_primary && (
                        <span className="absolute top-1.5 left-1.5 bg-[#C9A227] text-[#0F172A] text-[10px] font-bold px-1.5 py-0.5 rounded inline-flex items-center gap-0.5">
                          <Star className="w-2.5 h-2.5 fill-current" /> Cover
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => removeMedia(idx)}
                        aria-label="Remove media"
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-950/75 text-white flex items-center justify-center hover:bg-rose-600 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between px-1.5 py-1 bg-white dark:bg-zinc-950 border-t border-slate-200 dark:border-zinc-800">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move earlier"
                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === mediaItems.length - 1}
                          aria-label="Move later"
                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      {item.media_type === 'image' && !item.is_primary && (
                        <button
                          type="button"
                          onClick={() => setPrimary(idx)}
                          className="text-[10px] font-semibold text-[#1E3A8A] dark:text-[#E5C158] hover:underline px-1"
                        >
                          Set Cover
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {uploadingCount > 0 && (
                  <div className="aspect-square rounded-xl border border-dashed border-[#C9A227] bg-[#C9A227]/10 flex flex-col items-center justify-center gap-1.5 text-[#8C6D0D] dark:text-[#E5C158]">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-[11px] font-medium">Uploading ({uploadingCount})...</span>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 7. Variants & Specifications */}
          <section className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-900/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-[#0F172A] dark:bg-[#C9A227] text-[#E5C158] dark:text-[#0F172A] text-[11px] font-bold flex items-center justify-center shrink-0">
                  7
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-zinc-200">
                  Variants &amp; Specifications
                </h3>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs gap-1 rounded-lg"
                onClick={() => setSpecRows((prev) => [...prev, { key: '', value: '' }])}
              >
                <Plus className="w-3 h-3" /> Add Spec
              </Button>
            </div>
            {specRows.length === 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Optional: add key-value details like Origin, Grade, Packaging Size, or Shelf Life.
              </p>
            ) : (
              specRows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    placeholder="Attribute (e.g. Origin)"
                    value={row.key}
                    onChange={(e) =>
                      setSpecRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                      )
                    }
                    className="h-9 text-xs bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800"
                  />
                  <Input
                    placeholder="Value (e.g. Punjab)"
                    value={row.value}
                    onChange={(e) =>
                      setSpecRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                    className="h-9 text-xs bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9 text-slate-400 hover:text-rose-600 shrink-0"
                    onClick={() => setSpecRows((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))
            )}
          </section>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving} className="rounded-xl">
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-[#0F172A] hover:bg-[#132245] dark:bg-[#C9A227] dark:text-[#0F172A] dark:hover:bg-[#E5C158] text-white font-semibold rounded-xl"
              disabled={saving || uploadingCount > 0}
            >
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {saving ? 'Saving...' : isEdit ? 'Update Product' : 'Publish Product'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
