'use client';

import React from 'react';
import { ShieldCheck, Zap, Globe, Lock, BarChart3, Search } from 'lucide-react';
import { FadeUp, StaggerGrid, StaggerItem } from '@/components/ui/motion-primitives';

const features = [
  {
    icon: ShieldCheck,
    title: 'Escrow Payment Protection',
    desc: 'Buyer funds stay locked securely in Tradigoo Escrow until OTP-verified handover and physical inspection pass.',
    tone: 'text-[#0F172A] dark:text-[#E5C158] bg-[#C9A227]/15 border-[#C9A227]/30',
  },
  {
    icon: Search,
    title: 'Fast Catalog Discovery',
    desc: 'Search across wholesale SKUs by product name, category, verified supplier, MOQ, and delivered cost.',
    tone: 'text-[#1E3A8A] dark:text-slate-100 bg-[#1E3A8A]/10 dark:bg-white/10 border-[#1E3A8A]/20 dark:border-white/15',
  },
  {
    icon: Lock,
    title: 'GST & Supplier Verification',
    desc: 'Every wholesaler profile tracks verified GST compliance, order fulfillment rate, and dispute history.',
    tone: 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
  },
  {
    icon: Globe,
    title: 'QR & Courier Tracking',
    desc: 'Track bulk shipments from dispatch QR scan through courier verification to retailer OTP confirmation.',
    tone: 'text-[#1E3A8A] dark:text-slate-100 bg-[#1E3A8A]/10 dark:bg-white/10 border-[#1E3A8A]/20 dark:border-white/15',
  },
  {
    icon: Zap,
    title: 'Trade Brain Assistant',
    desc: 'Instant B2B sourcing guidance, GST slab calculations, and margin comparisons built into your workflow.',
    tone: 'text-[#0F172A] dark:text-[#E5C158] bg-[#C9A227]/15 border-[#C9A227]/30',
  },
  {
    icon: BarChart3,
    title: 'Structured Dispute Resolution',
    desc: 'Raise inspection disputes with photo and video evidence alongside clear operations ticket tracking.',
    tone: 'text-[#1E3A8A] dark:text-slate-100 bg-[#1E3A8A]/10 dark:bg-white/10 border-[#1E3A8A]/20 dark:border-white/15',
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="py-16 sm:py-24 bg-[#F8FAFC] dark:bg-[#0B1220]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <FadeUp className="mb-12 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A68214] dark:text-[#E5C158] mb-2">
            Built for B2B Trade
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold mb-3 tracking-tight text-slate-900 dark:text-white">
            Everything you need to source and sell at scale
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            A structured operating system replacing fragmented phone orders with transparent pricing and verified settlements.
          </p>
        </FadeUp>

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <StaggerItem key={feature.title}>
                <div className="h-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0F172A] p-6 shadow-xs hover:shadow-md hover:border-[#C9A227]/60 hover:-translate-y-0.5 transition-all">
                  <div
                    className={`h-11 w-11 rounded-xl border flex items-center justify-center mb-4 ${feature.tone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold mb-2 text-slate-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-sm">
                    {feature.desc}
                  </p>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </div>
    </section>
  );
}
