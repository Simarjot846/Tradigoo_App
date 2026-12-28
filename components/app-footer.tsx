'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck, Clock, Truck } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { useAuth } from '@/lib/auth-context';

export function AppFooter() {
  const pathname = usePathname();
  const { user } = useAuth();

  if (pathname === '/' || pathname.startsWith('/auth') || pathname.includes('/invoice')) {
    return null;
  }

  const isWholesaler = user?.role === 'wholesaler';
  const year = new Date().getFullYear();

  return (
    <footer className="hidden md:block border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-600 dark:text-zinc-400 mt-auto">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-zinc-900">
          <div className="space-y-2 max-w-sm">
            <BrandLogo size="md" />
            <p className="text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              Verified B2B wholesale marketplace connecting Indian retailers and suppliers with escrow-backed orders, transparent GST invoicing, and OTP-verified logistics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-xs font-medium">
            <div className="flex items-center gap-2 text-slate-700 dark:text-zinc-300">
              <ShieldCheck className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158]" />
              <span>Escrow Protection</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-zinc-300">
              <Clock className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158]" />
              <span>24h Quality Inspection</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-zinc-300">
              <Truck className="w-4 h-4 text-[#1E3A8A] dark:text-[#E5C158]" />
              <span>OTP-Verified Dispatch</span>
            </div>
          </div>
        </div>

        <div className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/dashboard" className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors">
              Dashboard
            </Link>
            {isWholesaler ? (
              <>
                <Link href="/inventory" className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors">
                  Inventory
                </Link>
                <Link href="/orders-received" className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors">
                  Orders Received
                </Link>
                <Link href="/profile?tab=trust" className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors">
                  Trust Score &amp; GST
                </Link>
              </>
            ) : (
              <>
                <Link href="/marketplace" className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors">
                  Marketplace
                </Link>
                <Link href="/my-orders" className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors">
                  My Orders
                </Link>
                <Link href="/cart" className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors">
                  Procurement Cart
                </Link>
              </>
            )}
            <Link href="/notifications" className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors">
              Notifications
            </Link>
            <Link href="/profile" className="hover:text-[#1E3A8A] dark:hover:text-[#E5C158] transition-colors">
              Account Settings
            </Link>
          </div>
          <p className="text-slate-400 dark:text-zinc-500 whitespace-nowrap">
            © {year} Tradigoo B2B Commerce
          </p>
        </div>
      </div>
    </footer>
  );
}
