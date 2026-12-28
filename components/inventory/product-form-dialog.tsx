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
        {/* Premium header with gold bar */}
        <div className="border-b-2 border-[#C9A227] pb-4 mb-1">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2.5">
              {isEdit ? (
                <>
                  <span className="w-7 h-7 rounded-lg bg-[#1E3A8A]/10 dark:bg-[#1E3A8A]/20 flex items-center justify-center">
                    <Star className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158]" />
                  </span>
                  Edit Product Listing
                </>
              ) : (
                <>
                  <span className="w-7 h-7 rounded-lg bg-[#1E3A8A]/10 dark:bg-[#1E3A8A]/20 flex items-center justify-center">
                    <Plus className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158]" />
                  </span>
                  Add Wholesale Product
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-zinc-400">
              Upload product photos and videos · Set pricing, MOQ, and stock · Add specifications
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 pt-1">

          {/* ── SECTION 1: Product Media ───────────────────────────────── */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-[#1E3A8A]/10 dark:bg-[#1E3A8A]/20 flex items-center justify-center">
                  <ImageIcon className="w-3 h-3 text-[#1E3A8A] dark:text-[#E5C158]" />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                  Photos &amp; Videos
                  <span className="ml-1.5 text-slate-400 font-normal normal-case tracking-normal">
                    ({mediaItems.length}/{MAX_MEDIA_ITEMS})
                  </span>
                </span>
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
                className="w-full rounded-xl border-2 border-dashed border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-900/50 p-8 text-center hover:border-[#1E3A8A]/60 hover:bg-slate-50 dark:hover:border-blue-600/40 transition-colors group"
              >
                <div className="flex items-center justify-center gap-3 mb-3 text-slate-400 group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] transition-colors">
                  <ImageIcon className="w-6 h-6" />
                  <Film className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700 dark:text-zinc-200">
                  Select product photos or demo videos
                </p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1.5">
                  JPG, PNG, WebP, GIF up to 5 MB &nbsp;·&nbsp; MP4, WebM, MOV up to 25 MB
                </p>
                <p className="text-[11px] text-[#1E3A8A] dark:text-[#E5C158] font-semibold mt-2">
                  First image becomes the product cover
                </p>
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {mediaItems.map((item, idx) => (
                  <div
                    key={`${item.public_url}-${idx}`}
                    className={`relative rounded-xl overflow-hidden border-2 transition-all ${
                      item.is_primary
                        ? 'border-[#C9A227] ring-2 ring-[#C9A227]/20'
                        : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300'
                    } bg-slate-100 dark:bg-zinc-900`}
                  >
                    <div className="aspect-square relative flex items-center justify-center">
                      {item.media_type === 'video' ? (
                        <video src={item.public_url} className="w-full h-full object-cover" muted playsInline />
                      ) : (
                        <img src={item.public_url} alt={`Media ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      )}
                      {item.media_type === 'video' && (
                        <span className="absolute top-1.5 left-1.5 bg-slate-900/85 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                          <Film className="w-3 h-3" /> Video
                        </span>
                      )}
                      {item.is_primary && (
                        <span className="absolute top-1.5 left-1.5 bg-[#C9A227] text-slate-950 text-[10px] font-bold px-1.5 py-0.5 rounded inline-flex items-center gap-0.5">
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
                        <button type="button" onClick={() => moveItem(idx, -1)} disabled={idx === 0} aria-label="Move earlier" className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30">
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button type="button" onClick={() => moveItem(idx, 1)} disabled={idx === mediaItems.length - 1} aria-label="Move later" className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30">
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                      {item.media_type === 'image' && !item.is_primary && (
                        <button type="button" onClick={() => setPrimary(idx)} className="text-[10px] font-semibold text-[#1E3A8A] dark:text-blue-400 hover:underline px-1">
                          Set Cover
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {uploadingCount > 0 && (
                  <div className="aspect-square rounded-xl border-2 border-dashed border-blue-400 bg-blue-50/50 dark:bg-blue-500/10 flex flex-col items-center justify-center gap-1.5 text-blue-700 dark:text-blue-300">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span className="text-[11px] font-medium">Uploading ({uploadingCount})...</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── SECTION 2: Basic Information ───────────────────────────── */}
          <div className="rounded-xl border border-slate-100 dark:border-zinc-800 p-4 space-y-3.5 bg-slate-50/40 dark:bg-zinc-900/40">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-2 mb-0.5">
              <span className="w-4 h-4 rounded bg-slate-200 dark:bg-zinc-700 flex items-center justify-center text-[9px]">1</span>
              Basic Information
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Product Name <span className="text-rose-500">*</span>
                </label>
                <Input
                  placeholder="e.g. Organic Basmati Rice 1121"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Category <span className="text-rose-500">*</span>
                </label>
                <select
                  value={PRODUCT_CATEGORIES.includes(category) ? category : PRODUCT_CATEGORIES[0]}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Description &amp; Wholesale Overview
              </label>
              <Textarea
                rows={2}
                placeholder="Grade, packaging size, dispatch lead time, shelf life, usage details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="text-sm resize-none bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700"
              />
            </div>
          </div>

          {/* ── SECTION 3: Pricing & Ordering ──────────────────────────── */}
          <div className="rounded-xl border border-slate-100 dark:border-zinc-800 p-4 space-y-3.5 bg-slate-50/40 dark:bg-zinc-900/40">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-2 mb-0.5">
              <span className="w-4 h-4 rounded bg-slate-200 dark:bg-zinc-700 flex items-center justify-center text-[9px]">2</span>
              Pricing &amp; Ordering
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Price (₹) <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="1"
                  placeholder="250"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  className="h-10 tabular-nums bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  MOQ <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="number"
                  min="1"
                  placeholder="10"
                  value={moq}
                  onChange={(e) => setMoq(e.target.value)}
                  className="h-10 tabular-nums bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700"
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
                  className="h-10 tabular-nums bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Unit <span className="text-rose-500">*</span>
                </label>
                <select
                  value={PRODUCT_UNITS.includes(unit) ? unit : 'piece'}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25"
                >
                  {PRODUCT_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>
            {/* Live pricing preview */}
            {basePrice && !isNaN(Number(basePrice)) && Number(basePrice) > 0 && moq && !isNaN(Number(moq)) && Number(moq) > 0 && (
              <div className="rounded-lg bg-[#0F172A]/5 dark:bg-white/5 border border-slate-200 dark:border-zinc-700 px-3 py-2.5 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-600 dark:text-zinc-400">Min order value</span>
                <span className="font-bold text-[#1E3A8A] dark:text-[#E5C158] tabular-nums">
                  ₹{(Number(basePrice) * Number(moq)).toLocaleString('en-IN')}
                  <span className="ml-1.5 font-normal text-slate-500">before GST</span>
                </span>
              </div>
            )}
          </div>

          {/* ── SECTION 4: Specifications (optional) ─────────────────── */}
          <div className="rounded-xl border border-slate-100 dark:border-zinc-800 p-4 space-y-3 bg-slate-50/40 dark:bg-zinc-900/40">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-slate-200 dark:bg-zinc-700 flex items-center justify-center text-[9px]">3</span>
                Specifications &amp; Traceability
                <span className="text-slate-400 dark:text-zinc-500 font-normal normal-case tracking-normal">(optional)</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-xs gap-1 rounded-lg"
                onClick={() => setSpecRows((prev) => [...prev, { key: '', value: '' }])}
              >
                <Plus className="w-3 h-3" /> Add Spec
              </Button>
            </div>
            {specRows.map((row, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Input
                  placeholder="Attribute (e.g. Origin)"
                  value={row.key}
                  onChange={(e) => setSpecRows((prev) => prev.map((r, i) => i === idx ? { ...r, key: e.target.value } : r))}
                  className="h-8 text-xs flex-1 bg-white dark:bg-zinc-900"
                />
                <Input
                  placeholder="Value (e.g. Punjab)"
                  value={row.value}
                  onChange={(e) => setSpecRows((prev) => prev.map((r, i) => i === idx ? { ...r, value: e.target.value } : r))}
                  className="h-8 text-xs flex-1 bg-white dark:bg-zinc-900"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-slate-400 hover:text-rose-600 shrink-0"
                  onClick={() => setSpecRows((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
            {specRows.length === 0 && (
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                Add specs like Grade, Origin, Moisture %, Packaging, etc.
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-zinc-800">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Batch Number</label>
                <Input placeholder="e.g. BATCH-2026-A" value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} className="h-9 text-sm bg-white dark:bg-zinc-900" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Expiry Date</label>
                <Input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="h-9 text-sm bg-white dark:bg-zinc-900" />
              </div>
            </div>
          </div>

          {/* Visibility toggle for existing listings */}
          {isEdit && (
            <label className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-zinc-800 px-4 py-3 cursor-pointer bg-white dark:bg-zinc-900 hover:border-[#1E3A8A]/40 transition-colors">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#1E3A8A] focus:ring-[#1E3A8A]/25"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Active in Marketplace</p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">Retailers can find and purchase this listing</p>
              </div>
              <span className={`ml-auto text-xs font-bold px-2.5 py-1 rounded-lg ${isActive ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'}`}>
                {isActive ? 'Active' : 'Paused'}
              </span>
            </label>
          )}

          {/* Action row */}
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <p className="text-[11px] text-slate-400 dark:text-zinc-500">
              <span className="text-rose-500">*</span> Required fields
            </p>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving} className="rounded-xl">
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[#1E3A8A] hover:bg-[#132245] text-white font-semibold rounded-xl px-5 btn-press"
                disabled={saving || uploadingCount > 0}
              >
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {saving
                  ? 'Saving...'
                  : uploadingCount > 0
                  ? `Uploading (${uploadingCount})...`
                  : isEdit
                  ? 'Update Product'
                  : 'Publish to Marketplace'}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
