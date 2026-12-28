'use client';

import React from 'react';
import { Search, ShoppingCart, Truck, CheckCircle2 } from 'lucide-react';
import { FadeUp, StaggerGrid, StaggerItem } from '@/components/ui/motion-primitives';

const steps = [
  {
    number: '01',
    icon: Search,
    title: 'Discover',
    description: 'Search verified wholesale listings by category, supplier, MOQ, and live bulk pricing.',
  },
  {
    number: '02',
    icon: ShoppingCart,
    title: 'Order',
    description: 'Place bulk orders with GST invoicing. Funds remain locked safely in Tradigoo Escrow.',
  },
  {
    number: '03',
    icon: Truck,
    title: 'Track',
    description: 'Follow shipments from QR dispatch scan through courier transit to OTP handover.',
  },
  {
    number: '04',
    icon: CheckCircle2,
    title: 'Settle',
    description: 'Complete the 24-hour inspection window to release escrow and grow supplier trust.',
  },
];

export function Process() {
  return (
    <section
      id="how-it-works"
      className="py-16 sm:py-24 bg-slate-100/70 dark:bg-[#0B1220] border-t border-slate-200 dark:border-white/10 relative overflow-hidden"
    >
      <div className="max-w-7xl px-4 sm:px-6 mx-auto relative z-10">
        <FadeUp className="text-center mb-14">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#A68214] dark:text-[#E5C158] mb-2">
            End-to-End Settlement
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold mb-3 tracking-tight text-slate-900 dark:text-white">
            How It Works
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base max-w-xl mx-auto">
            Simple, transparent, and engineered for dependable Indian wholesale commerce.
          </p>
        </FadeUp>

        <div className="relative">
          {/* Gold-to-Navy Horizontal Connector */}
          <div className="hidden md:block absolute top-8 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-[#C9A227]/30 via-[#C9A227] to-[#1E3A8A]/40 z-0" />

          <StaggerGrid className="grid sm:grid-cols-2 md:grid-cols-4 gap-8">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <StaggerItem key={step.number} className="relative z-10">
                  <div className="flex flex-col items-center text-center group">
                    <div className="relative mb-5">
                      <div className="w-16 h-16 rounded-2xl bg-[#0F172A] dark:bg-[#132245] border border-[#C9A227]/45 flex items-center justify-center shadow-md group-hover:border-[#E5C158] group-hover:-translate-y-0.5 transition-all">
                        <Icon className="h-7 w-7 text-[#E5C158]" />
                      </div>
                      <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded-md bg-[#C9A227] text-[#0F172A] text-[10px] font-extrabold tabular-nums shadow-xs">
                        {step.number}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-2">
                      {step.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 max-w-[230px] leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </div>
      </div>
    </section>
  );
}
