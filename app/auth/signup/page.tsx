'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { AuthLayout } from '@/components/auth/auth-layout';
import { BrandLogo } from '@/components/ui/brand-logo';
import Link from 'next/link';
import { AlertTriangle, ShieldCheck, Handshake } from 'lucide-react';
import { UserRole } from '@/lib/supabase';

function SignupPageContent() {
  const [selectedRole, setSelectedRole] = useState<UserRole>('retailer');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { user, loading: authLoading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const redirectTarget =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard';

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace(redirectTarget);
    }
  }, [user, authLoading, router, redirectTarget]);

  if (!mounted || authLoading || user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#C9A227] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">
            {user ? 'Redirecting to dashboard...' : 'Loading Tradigoo...'}
          </p>
        </div>
      </div>
    );
  }

  const handleGoogleSignup = async () => {
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await signInWithGoogle(selectedRole, redirectTarget);
    } catch (err: any) {
      setError(err?.message || 'Unable to start Google Sign-Up. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      heroContent={
        <>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E5C158] mb-4">
            Direct Wholesale Marketplace
          </p>
          <h1 className="font-display text-4xl lg:text-5xl font-extrabold text-white mb-4 tracking-tight leading-[1.08]">
            Grow your <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#E5C158] via-[#F3D98B] to-[#C9A227]">
              Trade Business
            </span>{' '}
            today.
          </h1>
          <p className="text-slate-300 text-base leading-relaxed mb-8">
            Join Tradigoo to source wholesale inventory directly from GST-verified suppliers with transparent MOQ pricing and automated escrow protection.
          </p>

          <div className="space-y-3.5">
            <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#C9A227]/40 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/35 flex items-center justify-center text-[#E5C158] shrink-0">
                <Handshake className="w-4 h-4" />
              </div>
              <div>
                <div className="text-white text-sm font-semibold">Direct Wholesale Sourcing</div>
                <div className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                  Buy directly from verified suppliers and manufacturers across India.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#C9A227]/40 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-white text-sm font-semibold">Protected Escrow Settlement</div>
                <div className="text-slate-300 text-xs mt-0.5 leading-relaxed">
                  Funds are safeguarded until delivery OTP and 24-hour inspection complete.
                </div>
              </div>
            </div>
          </div>
        </>
      }
    >
      <div className="mb-5 text-center lg:text-left">
        <Link
          href="/"
          className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-5 transition-colors"
        >
          ← Back to home
        </Link>
        <div>
          <div className="mb-4 flex justify-center lg:justify-start">
            <BrandLogo size="lg" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-1.5">
            Create your account
          </h1>
          <p className="text-slate-500 dark:text-zinc-400 text-sm">
            Choose your business role and continue with Google.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {error && (
          <div className="bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 p-4 rounded-xl text-sm border border-rose-200 dark:border-rose-900/50 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-snug">{error}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setSelectedRole('retailer')}
            className={`p-3.5 border rounded-xl text-left transition-all ${
              selectedRole === 'retailer'
                ? 'border-[#C9A227] bg-[#C9A227]/10 dark:bg-[#C9A227]/15 ring-2 ring-[#C9A227]/60'
                : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 bg-white dark:bg-zinc-900'
            }`}
          >
            <div className="font-bold text-slate-900 dark:text-white text-sm mb-0.5 flex items-center justify-between">
              Retailer
              {selectedRole === 'retailer' && <span className="text-[#A68214] dark:text-[#E5C158] text-xs font-bold">✓</span>}
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">Source wholesale stock</div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRole('wholesaler')}
            className={`p-3.5 border rounded-xl text-left transition-all ${
              selectedRole === 'wholesaler'
                ? 'border-[#C9A227] bg-[#C9A227]/10 dark:bg-[#C9A227]/15 ring-2 ring-[#C9A227]/60'
                : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 bg-white dark:bg-zinc-900'
            }`}
          >
            <div className="font-bold text-slate-900 dark:text-white text-sm mb-0.5 flex items-center justify-between">
              Wholesaler
              {selectedRole === 'wholesaler' && <span className="text-[#A68214] dark:text-[#E5C158] text-xs font-bold">✓</span>}
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">List &amp; sell bulk goods</div>
          </button>
        </div>

        <Button
          type="button"
          disabled={submitting}
          onClick={handleGoogleSignup}
          className="w-full h-12 bg-[#0F172A] hover:bg-[#1E3A8A] dark:bg-[#C9A227] dark:hover:bg-[#E5C158] text-white dark:text-[#0F172A] font-semibold transition-colors rounded-xl"
        >
          <svg className="w-5 h-5 mr-2.5" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
          {submitting
            ? 'Opening Google Sign-In...'
            : `Continue with Google as ${selectedRole === 'wholesaler' ? 'Wholesaler' : 'Retailer'}`}
        </Button>

        <p className="text-center text-sm text-slate-600 dark:text-zinc-400 pt-2">
          Already have an account?{' '}
          <Link href="/auth/login" className="text-[#1E3A8A] dark:text-[#E5C158] font-semibold hover:underline">
            Sign in with Google
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-zinc-950">
          <div className="w-8 h-8 border-2 border-[#C9A227] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SignupPageContent />
    </Suspense>
  );
}
