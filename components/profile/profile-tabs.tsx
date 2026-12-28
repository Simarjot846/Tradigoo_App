'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { User, Building, Shield, Settings, Bell } from 'lucide-react';
import { PersonalInfoForm } from './forms/personal-info-form';
import { BusinessDetailsForm } from './forms/business-details-form';
import { SecuritySettingsForm } from './forms/security-settings-form';
import { TrustGstForm } from './forms/trust-gst-form';
import { NotificationPreferencesForm } from './forms/notification-preferences-form';
import { useSearchParams } from 'next/navigation';

interface ProfileTabsProps {
  profile: any;
  activeListings?: number | null;
  onUpdate: () => void;
}

export function ProfileTabs({ profile, activeListings, onUpdate }: ProfileTabsProps) {
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get('tab') || 'personal';
  const validTabs = ['personal', 'business', 'trust', 'notifications', 'security'];
  const activeTab = validTabs.includes(requestedTab) ? requestedTab : 'personal';
  const isWholesaler = profile?.role === 'wholesaler';

  return (
    <Tabs key={activeTab} defaultValue={activeTab} className="w-full">
      <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 bg-white dark:bg-zinc-900 p-1 rounded-2xl border border-slate-200 dark:border-zinc-800 h-auto gap-1 mb-6">
        <TabsTrigger
          value="personal"
          className="data-[state=active]:bg-[#0F172A] data-[state=active]:text-[#E5C158] dark:data-[state=active]:bg-[#C9A227] dark:data-[state=active]:text-[#0F172A] text-slate-600 dark:text-zinc-400 rounded-xl py-2.5 gap-1.5 text-xs sm:text-sm font-semibold transition-all hover:bg-slate-50 dark:hover:bg-zinc-800"
        >
          <User className="w-4 h-4 shrink-0" />
          Personal
        </TabsTrigger>
        <TabsTrigger
          value="business"
          className="data-[state=active]:bg-[#0F172A] data-[state=active]:text-[#E5C158] dark:data-[state=active]:bg-[#C9A227] dark:data-[state=active]:text-[#0F172A] text-slate-600 dark:text-zinc-400 rounded-xl py-2.5 gap-1.5 text-xs sm:text-sm font-semibold transition-all hover:bg-slate-50 dark:hover:bg-zinc-800"
        >
          <Building className="w-4 h-4 shrink-0" />
          Business
        </TabsTrigger>
        <TabsTrigger
          value="trust"
          className="data-[state=active]:bg-[#0F172A] data-[state=active]:text-[#E5C158] dark:data-[state=active]:bg-[#C9A227] dark:data-[state=active]:text-[#0F172A] text-slate-600 dark:text-zinc-400 rounded-xl py-2.5 gap-1.5 text-xs sm:text-sm font-semibold transition-all hover:bg-slate-50 dark:hover:bg-zinc-800"
        >
          <Shield className="w-4 h-4 shrink-0" />
          {isWholesaler ? 'Trust & GST' : 'GST & Payout'}
        </TabsTrigger>
        <TabsTrigger
          value="notifications"
          className="data-[state=active]:bg-[#0F172A] data-[state=active]:text-[#E5C158] dark:data-[state=active]:bg-[#C9A227] dark:data-[state=active]:text-[#0F172A] text-slate-600 dark:text-zinc-400 rounded-xl py-2.5 gap-1.5 text-xs sm:text-sm font-semibold transition-all hover:bg-slate-50 dark:hover:bg-zinc-800"
        >
          <Bell className="w-4 h-4 shrink-0" />
          Alerts
        </TabsTrigger>
        <TabsTrigger
          value="security"
          className="data-[state=active]:bg-[#0F172A] data-[state=active]:text-[#E5C158] dark:data-[state=active]:bg-[#C9A227] dark:data-[state=active]:text-[#0F172A] text-slate-600 dark:text-zinc-400 rounded-xl py-2.5 gap-1.5 text-xs sm:text-sm font-semibold transition-all hover:bg-slate-50 dark:hover:bg-zinc-800 col-span-2 sm:col-span-1"
        >
          <Settings className="w-4 h-4 shrink-0" />
          Settings
        </TabsTrigger>
      </TabsList>

      <div className="mt-4">
        <TabsContent value="personal" className="focus-visible:outline-none">
          <PersonalInfoForm profile={profile} onUpdate={onUpdate} />
        </TabsContent>

        <TabsContent value="business" className="focus-visible:outline-none">
          <BusinessDetailsForm profile={profile} onUpdate={onUpdate} />
        </TabsContent>

        <TabsContent value="trust" className="focus-visible:outline-none">
          <TrustGstForm profile={profile} activeListings={activeListings} onUpdate={onUpdate} />
        </TabsContent>

        <TabsContent value="notifications" className="focus-visible:outline-none">
          <NotificationPreferencesForm role={profile?.role} />
        </TabsContent>

        <TabsContent value="security" className="focus-visible:outline-none">
          <SecuritySettingsForm profile={profile} />
        </TabsContent>
      </div>
    </Tabs>
  );
}
