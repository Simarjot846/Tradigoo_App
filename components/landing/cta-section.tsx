'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FadeUp } from '@/components/ui/motion-primitives';

export function CTASection() {
  return (
    <section className="py-16 sm:py-24 px-4 sm:px-6 bg-[#F8FAFC] dark:bg-[#0B1220]">
      <div className="container mx-auto max-w-6xl">
        <FadeUp>
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#0B1220] via-[#0F172A] to-[#132245] border border-[#C9A227]/35 px-6 py-14 sm:px-12 sm:py-20 text-center shadow-2xl">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#E5C158]/70 to-transparent" />
            <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[300px] rounded-full bg-[radial-gradient(ellipse,rgba(201,162,39,0.20)_0%,rgba(201,162,39,0)_70%)]" />

            <div className="relative z-10 max-w-2xl mx-auto">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E5C158] mb-3">
                Ready to Trade Securely
              </p>
              <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold mb-4 tracking-tight text-white leading-[1.1]">
                Upgrade your wholesale supply chain
              </h2>
              <p className="text-sm sm:text-base md:text-lg text-slate-300 mb-9 leading-relaxed">
                Source directly from GST-verified wholesalers or expand your retail distribution across India with escrow-protected settlements.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
                <Button
                  asChild
                  size="lg"
                  className="h-12 px-8 rounded-xl text-base font-bold bg-[#C9A227] hover:bg-[#E5C158] text-[#0F172A] w-full sm:w-auto shadow-md transition-colors border-0"
                >
                  <Link href="/auth/signup">
                    Get Started Free
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 px-8 rounded-xl text-base font-semibold border-white/25 bg-white/5 hover:bg-white/10 text-white hover:text-white w-full sm:w-auto transition-colors"
                >
                  <Link href="mailto:contact@tradigoo.com">Talk to Sales</Link>
                </Button>
              </div>
            </div>
          </div>
        </FadeUp>
      </div>
    </section>
  );
}
