'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import { TRADIGOO_EASE } from '@/components/ui/motion-primitives';
import { TradigooTrustScore } from '@/components/ui/tradigoo-trust-score';
import {
  Camera,
  ShieldCheck,
  Building2,
  MapPin,
  Mail,
  Phone,
  Package,
  CheckCircle2,
  Clock,
  Store,
  ShoppingCart,
  Bell,
} from 'lucide-react';
import { createClient } from '@/lib/supabase-client';
import { authFetch, refreshAccessToken } from '@/lib/auth-fetch';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ProfileHeaderProps {
  profile: any;
  activeListings?: number | null;
  onUpdate: () => void;
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function computeProfileCompletion(profile: any): number {
  if (!profile) return 0;
  const checks = [
    Boolean(profile.name?.trim()),
    Boolean(profile.business_name?.trim()),
    Boolean(profile.phone?.trim()),
    Boolean(profile.location?.trim()),
    Boolean(profile.business_address?.trim()),
    Boolean(profile.gst_number?.trim()),
    Boolean(profile.profile_image_url?.trim()),
  ];
  const done = checks.filter(Boolean).length;
  return Math.round((done / checks.length) * 100);
}

export function ProfileHeader({ profile, activeListings, onUpdate }: ProfileHeaderProps) {
  const { user, updateRole } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [showBucketError, setShowBucketError] = useState(false);

  const isWholesaler = profile?.role === 'wholesaler';
  const isRetailer = profile?.role === 'retailer';
  const completionPct = computeProfileCompletion(profile);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      if (!event.target.files || event.target.files.length === 0) return;
      const file = event.target.files[0];

      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        toast.error('Please upload a JPG, PNG, WebP, or GIF image.');
        return;
      }
      if (file.size > MAX_AVATAR_BYTES) {
        toast.error('Profile photo must be smaller than 5 MB.');
        return;
      }

      setUploading(true);
      const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(rawExt) ? rawExt : 'jpg';
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
      const filePath = `${user?.id}/${fileName}`;

      const supabase = createClient();
      await refreshAccessToken(false);

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { contentType: file.type, upsert: true });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from('avatars').getPublicUrl(filePath);

      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_image_url: publicUrl }),
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload?.error || 'Failed to update profile image');
      }

      toast.success('Profile photo updated.');
      onUpdate();
    } catch (error: any) {
      console.error('Error uploading avatar:', error);
      const msg = String(error?.message || '').toLowerCase();
      if (msg.includes('bucket') || msg.includes('not found')) {
        setShowBucketError(true);
      } else {
        toast.error(error?.message || 'Failed to upload photo. Please try again.');
      }
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleSwitchRole = async () => {
    const targetRole = profile.role === 'wholesaler' ? 'retailer' : 'wholesaler';
    try {
      setSwitchingRole(true);
      await updateRole(targetRole);
      toast.success(
        `Account switched to ${targetRole === 'wholesaler' ? 'Wholesaler' : 'Retailer'}.`
      );
      onUpdate();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to switch role');
    } finally {
      setSwitchingRole(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="rounded-3xl overflow-hidden bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm mb-6 sm:mb-8">
      {/* Navy & Gold Accent Banner */}
      <div className="relative overflow-hidden h-24 sm:h-28 bg-gradient-to-r from-[#0F172A] via-[#132245] to-[#0F172A] px-5 sm:px-8 flex items-start justify-end pt-4">
        <div className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full bg-[#C9A227]/18 blur-3xl" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#C9A227]/45 to-transparent" />
        <div className="relative flex items-center gap-2">
          <Badge
            variant="outline"
            className="bg-white/10 text-[#E5C158] border-[#C9A227]/40 capitalize px-3 py-1 text-xs font-bold backdrop-blur-xs"
          >
            {profile.role}
          </Badge>

          {(profile.role === 'retailer' || profile.role === 'wholesaler') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={switchingRole}
              onClick={handleSwitchRole}
              className="h-7 text-[11px] px-2.5 rounded-lg border-white/25 bg-white/10 hover:bg-white/20 text-white font-semibold"
            >
              {switchingRole
                ? 'Switching...'
                : profile.role === 'wholesaler'
                ? 'Switch to Retailer'
                : 'Switch to Wholesaler'}
            </Button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="px-4 sm:px-8 pb-6 sm:pb-7">
        <div className="flex flex-col md:flex-row gap-5 md:gap-6 items-center md:items-end -mt-12 sm:-mt-14 mb-5">
          {/* Avatar */}
          <div className="relative shrink-0">
            <Avatar className="w-24 h-24 sm:w-28 sm:h-28 border-4 border-white dark:border-zinc-900 shadow-lg ring-2 ring-[#C9A227]/60">
              <AvatarImage src={profile.profile_image_url} />
              <AvatarFallback className="text-3xl font-bold bg-[#0F172A] text-[#E5C158]">
                {(profile.business_name || profile.name || 'T').charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <label
              aria-label="Upload profile photo"
              className={`absolute bottom-0 right-0 p-2 rounded-full text-[#0F172A] cursor-pointer shadow-md border-2 border-white dark:border-zinc-900 transition-colors ${
                uploading ? 'bg-slate-300 cursor-wait' : 'bg-[#C9A227] hover:bg-[#E5C158]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <input
                type="file"
                className="hidden"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageUpload}
                disabled={uploading}
              />
            </label>
          </div>

          {/* Identity Info */}
          <div className="flex-1 text-center md:text-left min-w-0 space-y-1.5 pb-0.5">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate max-w-full">
                {profile.business_name || profile.name || 'Tradigoo Partner'}
              </h1>
              {profile.gst_verified ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 text-[11px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" /> GST Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 text-[11px] font-medium">
                  <Clock className="w-3 h-3" /> GST Unverified
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
              <span className="font-medium text-slate-800 dark:text-zinc-200">
                {profile.name || 'Owner'}
              </span>
              {profile.business_type && (
                <span className="inline-flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" />
                  {profile.business_type}
                </span>
              )}
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {profile.location}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-zinc-400">
              {profile.email && (
                <span className="inline-flex items-center gap-1 truncate max-w-[240px]">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{profile.email}</span>
                </span>
              )}
              {profile.phone && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  {profile.phone}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Role-specific Summary Row */}
        {isWholesaler ? (
          <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-zinc-800">
            {profile.business_description && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed max-w-2xl">
                {profile.business_description}
              </p>
            )}
            <TradigooTrustScore
              userId={profile.id}
              activeListings={activeListings}
              detailsHref="/profile?tab=trust"
            />
          </div>
        ) : isRetailer ? (
          <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 max-w-md space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-zinc-200">
                  Profile Completion
                </span>
                <span className="font-bold text-[#1E3A8A] dark:text-[#E5C158] tabular-nums">
                  {completionPct}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: Math.max(0, Math.min(1, completionPct / 100)) }}
                  transition={{ duration: 0.6, ease: TRADIGOO_EASE }}
                  style={{ transformOrigin: 'left' }}
                  className="h-full w-full rounded-full bg-gradient-to-r from-[#1E3A8A] to-[#C9A227]"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Complete your delivery address and GST details for faster checkout and tax invoicing.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
              <Button asChild size="sm" className="rounded-xl text-xs h-9 bg-[#0F172A] hover:bg-[#132245] text-white">
                <Link href="/marketplace">
                  <Store className="w-3.5 h-3.5 mr-1.5 text-[#E5C158]" />
                  Marketplace
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-xl text-xs h-9">
                <Link href="/my-orders">
                  <Package className="w-3.5 h-3.5 mr-1.5" />
                  My Orders
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-xl text-xs h-9">
                <Link href="/cart">
                  <ShoppingCart className="w-3.5 h-3.5 mr-1.5" />
                  Cart
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-xl text-xs h-9">
                <Link href="/notifications">
                  <Bell className="w-3.5 h-3.5 mr-1.5" />
                  Alerts
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-[#1E3A8A] dark:text-blue-400" />
            <span>Tradigoo Operations &amp; Platform Governance Account</span>
          </div>
        )}
      </div>

      <Dialog open={showBucketError} onOpenChange={setShowBucketError}>
        <DialogContent className="bg-white dark:bg-zinc-950 border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-white">
          <DialogHeader>
            <DialogTitle className="text-red-500 dark:text-red-400 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" />
              Storage Bucket Missing
            </DialogTitle>
            <DialogDescription className="text-zinc-500 dark:text-zinc-400">
              The &quot;avatars&quot; storage bucket does not exist in your Supabase project. Run the included SQL migration in your Supabase SQL Editor to create it.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setShowBucketError(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
