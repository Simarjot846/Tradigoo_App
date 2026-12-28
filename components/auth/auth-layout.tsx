'use client';

import { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ShieldCheck, Building2, Award } from 'lucide-react';

interface AuthLayoutProps {
  children: ReactNode;
  heroContent?: ReactNode;
}

export function AuthLayout({ children, heroContent }: AuthLayoutProps) {
  return (
    <div className="min-h-screen w-full flex">
      {/* Left Panel - Deep Navy & Gold Branding (Hidden on mobile/tablet) */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-[#0B1220] via-[#0F172A] to-[#132245] relative overflow-hidden items-center justify-center p-12 border-r border-[#C9A227]/30">
        {/* Subtle Gold & Navy Ambient Depth */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.18)_0%,rgba(201,162,39,0)_65%)]" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,rgba(30,58,138,0.42)_0%,rgba(15,23,42,0)_70%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C9A227]/60 to-transparent" />

        {/* Hero Content */}
        <div className="relative z-10 max-w-lg w-full">
          <div className="mb-8">
            <Link href="/" className="inline-block">
              <div className="p-2.5 bg-white rounded-2xl shadow-lg border border-[#C9A227]/30 inline-flex items-center hover:opacity-95 transition-opacity">
                <Image
                  src="/tradigoo-full-logo.png"
                  alt="Tradigoo"
                  width={170}
                  height={56}
                  className="h-9 w-auto object-contain"
                  priority
                />
              </div>
            </Link>
          </div>
          {heroContent || (
            <>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E5C158] mb-4">
                B2B Wholesale Commerce
              </p>
              <h1 className="font-display text-4xl lg:text-5xl font-extrabold text-white mb-4 tracking-tight leading-[1.08]">
                Trading made{' '}
                <span className="bg-gradient-to-r from-[#E5C158] via-[#F3D98B] to-[#C9A227] bg-clip-text text-transparent">
                  dependable.
                </span>
              </h1>
              <p className="text-slate-300 text-base leading-relaxed mb-8">
                Connect directly with verified retailers and wholesalers across India with escrow-protected settlements and transparent GST pricing.
              </p>

              {/* Platform Highlights */}
              <div className="space-y-3.5">
                <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#C9A227]/40 transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/35 flex items-center justify-center text-[#E5C158] shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-white text-sm font-semibold">Escrow-Protected Payments</div>
                    <div className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                      Funds remain secure until goods are OTP-verified and accepted.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#C9A227]/40 transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-white text-sm font-semibold">Verified Supplier Network</div>
                    <div className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                      Direct manufacturer connections with transparent wholesale MOQ pricing.
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#C9A227]/40 transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/35 flex items-center justify-center text-[#E5C158] shrink-0">
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-white text-sm font-semibold">Tradigoo Trust Score</div>
                    <div className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                      Live credibility score built from verified completed orders and fulfillment history.
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right Panel - Form Section */}
      <div className="w-full lg:w-1/2 bg-white dark:bg-[#0B1220] flex items-start lg:items-center justify-center p-4 sm:p-8 lg:p-12 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] relative min-h-screen overflow-y-auto">
        <div
          className="w-full max-w-md space-y-6 sm:space-y-8 pt-2 pb-32 sm:pb-12"
          style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 4rem), 6.5rem)' }}
        >
          {children}
        </div>

        {/* Mobile background branding */}
        <div className="lg:hidden absolute inset-0 -z-10 bg-gradient-to-b from-slate-100/80 dark:from-[#0F172A] to-white dark:to-[#0B1220] pointer-events-none" />
      </div>
    </div>
  );
}
