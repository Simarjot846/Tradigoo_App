'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ShieldCheck,
  Search,
  PackageCheck,
  FileText,
  Truck,
  CheckCircle2,
  MapPin,
  Store,
  BadgeCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { BrandLogo } from '@/components/ui/brand-logo';
import { ProductImage } from '@/components/ui/product-image';
import { FadeUp, StaggerGrid, StaggerItem, TRADIGOO_EASE } from '@/components/ui/motion-primitives';
import { useAuth } from '@/lib/auth-context';
import { useRouter } from 'next/navigation';

const FeaturesSection = dynamic(() =>
  import('@/components/landing/features-section').then((mod) => mod.FeaturesSection)
);
const Process = dynamic(() =>
  import('@/components/landing/process').then((mod) => mod.Process)
);
const CTASection = dynamic(() =>
  import('@/components/landing/cta-section').then((mod) => mod.CTASection)
);
const Footer = dynamic(() =>
  import('@/components/landing/footer').then((mod) => mod.Footer)
);

interface PreviewSeller {
  id?: string;
  business_name?: string | null;
  name?: string | null;
  location?: string | null;
  gst_verified?: boolean | null;
}

interface PreviewProduct {
  id: string;
  name: string;
  category?: string | null;
  base_price: number;
  unit?: string | null;
  min_order_quantity?: number | null;
  image_url?: string | null;
  media?: Array<{ public_url?: string | null; media_type?: string | null; is_primary?: boolean | null }>;
  seller?: PreviewSeller | null;
}

function getPreviewImage(product: PreviewProduct): string | null {
  if (Array.isArray(product.media) && product.media.length > 0) {
    const primaryImg = product.media.find((m) => m.media_type !== 'video' && m.is_primary && m.public_url);
    if (primaryImg?.public_url) return primaryImg.public_url;
    const anyImg = product.media.find((m) => m.media_type !== 'video' && m.public_url);
    if (anyImg?.public_url) return anyImg.public_url;
  }
  return product.image_url || null;
}

const TRADE_FLOW_STEPS = [
  {
    step: '01',
    icon: Search,
    title: 'Discover Verified Inventory',
    desc: 'Filter by category, GST-verified wholesalers, MOQ, and live bulk pricing.',
  },
  {
    step: '02',
    icon: PackageCheck,
    title: 'Lock Funds in Escrow',
    desc: 'Category-accurate GST invoicing with payment safeguarded during transit.',
  },
  {
    step: '03',
    icon: Truck,
    title: 'QR & Delivery OTP Scan',
    desc: 'Confirm dispatch and physical handover before the 24-hour inspection window.',
  },
  {
    step: '04',
    icon: FileText,
    title: 'Automated GST & Payouts',
    desc: 'Guaranteed settlement to wholesalers once inspection closes cleanly.',
  },
];

export default function LandingPage() {
  const { user, loading, refreshUser, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [previewProducts, setPreviewProducts] = useState<PreviewProduct[]>([]);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hasCode = window.location.search.includes('code=');
    const hasHash =
      window.location.hash.includes('access_token=') ||
      window.location.hash.includes('code=');

    if (hasCode || hasHash) {
      import('@/lib/oauth-handler').then(async ({ processOAuthCallback }) => {
        try {
          const res = await processOAuthCallback(window.location.href);
          if (res.success) {
            await refreshUser();
            router.replace('/dashboard');
          }
        } catch (err) {
          console.warn('[Landing Page OAuth Error]:', err);
        }
      });
    }
  }, [router, refreshUser]);

  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  useEffect(() => {
    let active = true;
    fetch('/api/products?limit=4')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setPreviewProducts(data.slice(0, 4));
        }
      })
      .catch(() => {
        // Silently omit live catalog preview if unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1220] text-slate-900 dark:text-white overflow-x-hidden">
      {/* Landing Navbar */}
      <nav className="sticky top-0 z-50 border-b border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-md pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="focus:outline-none">
            <BrandLogo size="md" />
          </Link>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300">
            <Link
              href="/marketplace"
              className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors"
            >
              Marketplace
            </Link>
            <Link
              href="#features"
              className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors"
            >
              Features
            </Link>
            <Link
              href="#how-it-works"
              className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors"
            >
              How It Works
            </Link>
            <Link
              href="#pricing"
              className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors"
            >
              Pricing
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Button
              type="button"
              variant="ghost"
              disabled={googleLoading}
              onClick={async () => {
                setGoogleLoading(true);
                try {
                  await signInWithGoogle(undefined, '/dashboard');
                } catch {
                  setGoogleLoading(false);
                  router.push('/auth/login');
                }
              }}
              className="text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-[#1E3A8A] dark:hover:text-[#E5C158] px-3 py-2 rounded-lg transition-colors"
            >
              {googleLoading ? 'Opening Google...' : 'Sign In'}
            </Button>
            <Button
              asChild
              className="bg-[#0F172A] hover:bg-[#1E3A8A] dark:bg-[#C9A227] dark:hover:bg-[#E5C158] text-white dark:text-[#0F172A] border border-[#C9A227]/40 rounded-xl px-4 sm:px-5 h-9 sm:h-10 text-sm font-semibold shadow-sm transition-colors"
            >
              <Link href="/auth/signup">Get Started</Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* Deep Navy & Gold Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B1220] via-[#0F172A] to-[#132245] text-white border-b-2 border-[#C9A227]">
        {/* Restrained Ambient Gold & Navy Depth */}
        <div className="pointer-events-none absolute -top-32 right-0 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.18)_0%,rgba(201,162,39,0)_65%)]" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 w-[460px] h-[460px] rounded-full bg-[radial-gradient(circle,rgba(30,58,138,0.45)_0%,rgba(15,23,42,0)_70%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C9A227]/50 to-transparent" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 text-center lg:text-left">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: TRADIGOO_EASE }}
              className="text-xs font-bold uppercase tracking-[0.2em] text-[#E5C158] mb-4"
            >
              B2B Wholesale Commerce &amp; Escrow Network
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.05, ease: TRADIGOO_EASE }}
              className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold tracking-tight text-white leading-[1.06] mb-6"
            >
              Direct wholesale sourcing,{' '}
              <span className="bg-gradient-to-r from-[#E5C158] via-[#F3D98B] to-[#C9A227] bg-clip-text text-transparent">
                protected by escrow.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.1, ease: TRADIGOO_EASE }}
              className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto lg:mx-0 mb-8 leading-relaxed"
            >
              Connect directly with GST-verified Indian wholesalers and mills, compare transparent MOQ and bulk pricing, and settle securely through Tradigoo Escrow until OTP-verified delivery and inspection.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.15, ease: TRADIGOO_EASE }}
              className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5"
            >
              <Button
                asChild
                size="lg"
                className="w-full sm:w-auto h-12 px-7 rounded-xl bg-[#C9A227] hover:bg-[#E5C158] text-[#0F172A] font-bold text-base shadow-md transition-colors"
              >
                <Link href="/marketplace">
                  <Search className="w-4 h-4 mr-2" />
                  Browse Marketplace
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="w-full sm:w-auto h-12 px-7 rounded-xl border-white/25 bg-white/5 hover:bg-white/10 text-white hover:text-white font-semibold text-base backdrop-blur-xs transition-colors"
              >
                <Link href="/auth/signup">
                  Create Trade Account
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.22, ease: TRADIGOO_EASE }}
              className="mt-10 grid grid-cols-3 gap-4 sm:gap-6 max-w-xl mx-auto lg:mx-0 pt-6 border-t border-white/15 text-left"
            >
              <div className="border-l-2 border-[#C9A227] pl-3">
                <p className="text-sm font-bold text-white">Escrow Hold</p>
                <p className="text-xs text-slate-300 mt-0.5">Released post-inspection</p>
              </div>
              <div className="border-l-2 border-[#C9A227]/70 pl-3">
                <p className="text-sm font-bold text-white">GST Verified</p>
                <p className="text-xs text-slate-300 mt-0.5">Transparent supplier KYC</p>
              </div>
              <div className="border-l-2 border-[#C9A227]/45 pl-3">
                <p className="text-sm font-bold text-white">OTP Delivery</p>
                <p className="text-xs text-slate-300 mt-0.5">QR &amp; courier handover</p>
              </div>
            </motion.div>
          </div>

          {/* Right Hero Panel — Navy & Gold Trade Flow */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.14, ease: TRADIGOO_EASE }}
            className="lg:col-span-5"
          >
            <div className="relative rounded-2xl border border-[#C9A227]/35 bg-white/[0.05] backdrop-blur-md shadow-2xl p-6 space-y-5">
              <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#E5C158]/80 to-transparent" />

              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C158]">
                    Tradigoo Trade Flow
                  </p>
                  <h2 className="font-display text-lg font-bold text-white mt-0.5">
                    Protected B2B Settlement
                  </h2>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#E5C158] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>

              <div className="space-y-3">
                {TRADE_FLOW_STEPS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.step}
                      className="flex items-start gap-3.5 p-3.5 rounded-xl bg-[#0B1220]/70 border border-white/10 hover:border-[#C9A227]/45 transition-colors"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/35 flex items-center justify-center text-[#E5C158] shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-white">{item.title}</p>
                          <span className="text-[10px] font-bold tabular-nums text-[#E5C158]/80">
                            {item.step}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Wholesale Catalog Preview (Real Database Listings Only) */}
      {previewProducts.length > 0 && (
        <section className="py-14 sm:py-20 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <FadeUp className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A68214] dark:text-[#E5C158] mb-2">
                  Live Wholesale Catalog
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Active listings from Tradigoo suppliers
                </h2>
              </div>
              <Button
                asChild
                variant="outline"
                className="self-start sm:self-auto rounded-xl border-[#1E3A8A]/30 dark:border-[#C9A227]/40 text-[#0F172A] dark:text-[#E5C158] hover:bg-[#0F172A] hover:text-white dark:hover:bg-[#C9A227] dark:hover:text-[#0F172A] font-semibold transition-colors"
              >
                <Link href="/marketplace">
                  Explore Full Catalog
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </FadeUp>

            <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {previewProducts.map((product) => {
                const sellerName = product.seller?.business_name || product.seller?.name || null;
                const sellerLocation = product.seller?.location || null;
                const isVerified = product.seller?.gst_verified === true;
                return (
                  <StaggerItem key={product.id}>
                    <Link
                      href={`/product/${product.id}`}
                      className="group flex flex-col h-full rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F8FAFC] dark:bg-[#0B1220] overflow-hidden shadow-xs hover:shadow-md hover:border-[#C9A227]/60 hover:-translate-y-0.5 transition-all"
                    >
                      <div className="relative overflow-hidden border-b border-slate-200/80 dark:border-white/10">
                        <ProductImage
                          src={getPreviewImage(product)}
                          alt={product.name}
                          category={product.category}
                          aspect="4/3"
                          imgClassName="group-hover:scale-[1.03]"
                        />
                        {product.category && (
                          <span className="absolute top-3 left-3 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#0F172A]/85 text-[#E5C158] backdrop-blur-xs">
                            {product.category}
                          </span>
                        )}
                      </div>

                      <div className="p-4 flex flex-col flex-1">
                        <h3 className="font-semibold text-sm text-slate-900 dark:text-white line-clamp-2 mb-2 group-hover:text-[#1E3A8A] dark:group-hover:text-[#E5C158] transition-colors">
                          {product.name}
                        </h3>

                        <div className="flex items-baseline justify-between gap-2 mb-3">
                          <span className="text-lg font-extrabold text-[#0F172A] dark:text-white tabular-nums">
                            ₹{Number(product.base_price || 0).toLocaleString('en-IN')}
                            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                              /{product.unit || 'unit'}
                            </span>
                          </span>
                          {product.min_order_quantity && (
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                              MOQ {product.min_order_quantity}
                            </span>
                          )}
                        </div>

                        {(sellerName || sellerLocation) && (
                          <div className="mt-auto pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-1">
                            {sellerName && (
                              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                                <Store className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                                <span className="truncate">{sellerName}</span>
                                {isVerified && (
                                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                )}
                              </div>
                            )}
                            {sellerLocation && (
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate">{sellerLocation}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </Link>
                  </StaggerItem>
                );
              })}
            </StaggerGrid>
          </div>
        </section>
      )}

      <FeaturesSection />
      <Process />

      {/* Pricing Section — Unified Navy & Gold */}
      <section
        id="pricing"
        className="py-16 sm:py-24 bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-white/10"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <FadeUp className="text-center mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A68214] dark:text-[#E5C158] mb-2">
              Transparent Commerce
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight mb-3">
              Simple, Predictable Pricing
            </h2>
            <p className="text-slate-600 dark:text-slate-300 max-w-xl mx-auto text-sm sm:text-base">
              No hidden markups. Full escrow protection on every wholesale order.
            </p>
          </FadeUp>

          <StaggerGrid className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            <StaggerItem>
              <div className="h-full p-7 sm:p-8 rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1220] border border-slate-200 dark:border-white/10 flex flex-col justify-between shadow-xs hover:border-[#1E3A8A]/40 transition-colors">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#1E3A8A] dark:text-[#E5C158] mb-2">
                    For Retailers &amp; Buyers
                  </p>
                  <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white mb-2">
                    Zero Platform Buyer Fees
                  </h3>
                  <p className="text-slate-600 dark:text-slate-300 text-sm mb-6">
                    Source directly from wholesalers at bulk rates with escrow protection.
                  </p>
                  <div className="text-4xl font-extrabold text-[#0F172A] dark:text-white mb-6 tabular-nums">
                    ₹0{' '}
                    <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
                      / order fee
                    </span>
                  </div>
                  <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-200 mb-8">
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                      Direct wholesale MOQ pricing
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                      Escrow payment safeguard
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                      24-hour physical inspection window
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158] shrink-0" />
                      OTP-verified delivery &amp; GST invoices
                    </li>
                  </ul>
                </div>
                <Button
                  asChild
                  className="w-full bg-[#0F172A] hover:bg-[#1E3A8A] dark:bg-white dark:text-[#0F172A] dark:hover:bg-slate-200 text-white rounded-xl h-11 font-semibold transition-colors"
                >
                  <Link href="/auth/signup">Join as Retailer</Link>
                </Button>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="relative h-full p-7 sm:p-8 rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#132245] text-white border border-[#C9A227]/50 flex flex-col justify-between shadow-lg overflow-hidden">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#A68214] via-[#E5C158] to-[#A68214]" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E5C158] mb-2">
                    For Wholesalers &amp; Mills
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white mb-2">
                    1.5% Settlement Fee
                  </h3>
                  <p className="text-slate-300 text-sm mb-6">
                    Expand your retail reach across India with guaranteed escrow payouts.
                  </p>
                  <div className="text-4xl font-extrabold text-white mb-6 tabular-nums">
                    1.5%{' '}
                    <span className="text-sm font-normal text-slate-300">
                      per settled order
                    </span>
                  </div>
                  <ul className="space-y-3 text-sm text-slate-200 mb-8">
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#E5C158] shrink-0" />
                      Guaranteed settlement after delivery
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#E5C158] shrink-0" />
                      GST verification &amp; Trust Score profile
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#E5C158] shrink-0" />
                      Inventory &amp; QR dispatch management
                    </li>
                    <li className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#E5C158] shrink-0" />
                      Trade Brain demand insights
                    </li>
                  </ul>
                </div>
                <Button
                  asChild
                  className="w-full bg-[#C9A227] hover:bg-[#E5C158] text-[#0F172A] rounded-xl h-11 font-bold transition-colors"
                >
                  <Link href="/auth/signup">Register as Wholesaler</Link>
                </Button>
              </div>
            </StaggerItem>
          </StaggerGrid>
        </div>
      </section>

      <CTASection />
      <Footer />
    </div>
  );
}
