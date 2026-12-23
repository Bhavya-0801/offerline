'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { AuthShell, FormError, friendlyAuthError } from '@/components/auth/auth-shell';
import { GoogleButton } from '@/components/auth/google-button';

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(params.get('error') === 'link' ? 'That link has expired or was already used. Request a new one.' : params.get('error') === 'google' ? 'Google sign-in was cancelled or failed. Please try again.' : '');
  const [loading, setLoading] = useState(false);
  const notice = params.get('reset') === '1' ? 'Password updated. Sign in with your new password.' : params.get('deleted') === '1' ? 'Your account and data have been deleted.' : '';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) return setError(friendlyAuthError(error.message));
    router.replace(safeNext(params.get('next')));
    router.refresh();
  };

  return (
    <AuthShell
      title="Sign in to Offerline"
      subtitle="Your applications and prep, synced across devices."
      footer={<>New here? <Link href="/signup" className="text-[#050505] font-medium underline underline-offset-2">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {notice && <p role="status" className="text-sm text-green-400 bg-[#E6F1EA] border border-green-500/25 rounded-md px-3 py-2">{notice}</p>}
        <FormError message={error} />
        <GoogleButton next={safeNext(params.get('next'))} onError={setError} termsNote />
        <div>
          <label className="input-label" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="input-label" htmlFor="password">Password</label>
            <Link href="/forgot-password" className="text-xs text-slate-400 hover:text-[#050505] mb-1.5">Forgot password?</Link>
          </div>
          <input id="password" type="password" autoComplete="current-password" required className="input" value={password} onChange={e => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={loading || !email || !password}>
          {loading && <Loader2 size={16} className="animate-spin" />} Sign in
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return <Suspense fallback={null}><LoginForm /></Suspense>;
}
