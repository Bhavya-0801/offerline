'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { AuthShell, FormError, friendlyAuthError } from '@/components/auth/auth-shell';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setLoading(false);
    // Same message whether or not the address exists, so this page can't be used to find accounts.
    if (error && /rate|too many/i.test(error.message)) return setError(friendlyAuthError(error.message));
    setSent(true);
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={<Link href="/login" className="underline underline-offset-2 text-[#050505]">Back to sign in</Link>}
    >
      {sent ? (
        <p role="status" className="text-sm text-slate-300">If an account exists for <strong>{email}</strong>, a reset link is on its way. It expires in one hour.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <FormError message={error} />
          <div>
            <label className="input-label" htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={loading || !email}>
            {loading && <Loader2 size={16} className="animate-spin" />} Send reset link
          </button>
        </form>
      )}
    </AuthShell>
  );
}
