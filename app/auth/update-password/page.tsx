'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from '@/components/auth/auth-layout';
import { KeyRound } from 'lucide-react';

export default function UpdatePasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { updatePassword } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    try {
      await updatePassword(password);
      router.push('/dashboard');
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      heroContent={
        <>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E5C158] mb-4">
            Account Security
          </p>
          <h1 className="font-display text-4xl lg:text-5xl font-extrabold text-white mb-6 tracking-tight leading-[1.08]">
            Update your <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#E5C158] via-[#F3D98B] to-[#C9A227]">
              Password
            </span>
            .
          </h1>
          <p className="text-slate-300 text-base leading-relaxed mb-8">
            Choose a strong password to keep your Tradigoo trade account and escrow settlements protected.
          </p>
        </>
      }
    >
      <div>
        <div className="w-12 h-12 bg-[#0F172A] dark:bg-[#C9A227]/15 border border-[#C9A227]/40 rounded-xl flex items-center justify-center mb-6 shadow-sm">
          <KeyRound className="w-5 h-5 text-[#E5C158]" />
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-2">
          Set New Password
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mb-8 text-sm">
          Enter your new password below.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 p-3.5 rounded-xl text-sm border border-rose-200 dark:border-rose-900/50">
            {error}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="password" className="text-slate-700 dark:text-slate-200 text-xs font-semibold uppercase tracking-wider">
            New Password
          </Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="h-11 bg-white dark:bg-zinc-900 border-slate-300 dark:border-zinc-700"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword" className="text-slate-700 dark:text-slate-200 text-xs font-semibold uppercase tracking-wider">
            Confirm Password
          </Label>
          <Input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            className="h-11 bg-white dark:bg-zinc-900 border-slate-300 dark:border-zinc-700"
            required
          />
        </div>

        <Button
          type="submit"
          className="w-full h-11 bg-[#0F172A] hover:bg-[#1E3A8A] dark:bg-[#C9A227] dark:hover:bg-[#E5C158] text-white dark:text-[#0F172A] font-semibold shadow-sm transition-colors"
          disabled={loading}
        >
          {loading ? 'Updating Password...' : 'Update Password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
