'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { AuthLayout } from '@/components/auth/auth-layout';
import { BrandLogo } from '@/components/ui/brand-logo';
import Link from 'next/link';
import { AlertTriangle, ShieldCheck } from 'lucide-react';

function LoginPageContent() {
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [timeoutReached, setTimeoutReached] = useState(false);
  const [oauthProcessing, setOauthProcessing] = useState(false);
  const { user, loading: authLoading, signInWithGoogle, refreshUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const redirectTarget =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard';

  useEffect(() => {
    setMounted(true);
    const timer = setTimeout(() => {
      setTimeoutReached(true);
    }, 2500);

    const code = searchParams.get('code');
    const hasHash =
      typeof window !== 'undefined' &&
      (window.location.hash.includes('access_token') || window.location.hash.includes('code='));

    if (code || hasHash) {
      setOauthProcessing(true);
      import('@/lib/oauth-handler').then(async ({ processOAuthCallback }) => {
        try {
          const res = await processOAuthCallback(searchParams);
          if (res.success) {
            await refreshUser();
            router.replace(redirectTarget);
            return;
          }
        } catch (err) {
          console.warn('[Login OAuth Error]:', err);
        } finally {
          setOauthProcessing(false);
        }
      });
    }

    return () => clearTimeout(timer);
  }, [searchParams, router, refreshUser, redirectTarget]);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace(redirectTarget);
    }
  }, [user, authLoading, router, redirectTarget]);

  if (!mounted || oauthProcessing || user || (authLoading && !timeoutReached)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#C9A227] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">
            {user
              ? 'Redirecting to dashboard...'
              : oauthProcessing
              ? 'Completing Google sign-in...'
              : 'Loading Tradigoo...'}
          </p>
        </div>
      </div>
    );
  }

  const handleGoogleSignIn = async () => {
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await signInWithGoogle(undefined, redirectTarget);
    } catch (err: any) {
      setError(err?.message || 'Unable to start Google Sign-In. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="mb-6 text-center lg:text-left">
        <Link
          href="/"
          className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-6 transition-colors"
        >
          ← Back to home
        </Link>
        <div>
          <div className="mb-5 flex justify-center lg:justify-start">
            <BrandLogo size="lg" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-2">
            Sign in to Tradigoo
          </h1>
          <p className="text-slate-500 dark:text-zinc-400 text-sm">
            Continue with your Google account to access your wholesale workspace.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {error && (
          <div className="bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 p-3.5 rounded-xl text-sm border border-rose-200 dark:border-rose-900/50 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-snug">{error}</span>
          </div>
        )}

        <Button
          type="button"
          disabled={submitting}
          onClick={handleGoogleSignIn}
          className="w-full bg-[#0F172A] hover:bg-[#1E3A8A] dark:bg-[#C9A227] dark:hover:bg-[#E5C158] text-white dark:text-[#0F172A] h-12 font-semibold shadow-sm transition-all rounded-xl"
        >
          <svg className="w-5 h-5 mr-2.5" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
          {submitting ? 'Opening Google Sign-In...' : 'Sign in with Google'}
        </Button>

        <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-zinc-400">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Tradigoo uses secure Google authentication via Supabase OAuth. Your existing retailer or wholesaler role and orders are preserved automatically.
          </span>
        </div>

        <p className="text-center text-sm text-slate-600 dark:text-zinc-400 pt-2">
          New to Tradigoo?{' '}
          <Link href="/auth/signup" className="text-[#1E3A8A] dark:text-[#E5C158] font-semibold hover:underline">
            Choose role &amp; sign up with Google
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-zinc-950">
          <div className="w-8 h-8 border-2 border-[#C9A227] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
