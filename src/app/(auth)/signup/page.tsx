'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2, MailCheck } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { LEGAL_VERSION } from '@/lib/supabase/config';
import { AuthShell, FormError, friendlyAuthError } from '@/components/auth/auth-shell';
import { passwordProblem } from '@/lib/password';
import { GoogleButton } from '@/components/auth/google-button';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const pwIssue = password ? passwordProblem(password) : '';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) return setError('Please agree to the Terms of Service and Privacy Policy.');
    if (pwIssue) return setError(pwIssue);
    setLoading(true);
    setError('');
    const { data, error } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        data: { terms_version: LEGAL_VERSION, privacy_version: LEGAL_VERSION, accepted_at: new Date().toISOString() },
      },
    });
    setLoading(false);
    if (error) return setError(friendlyAuthError(error.message));
    // Full reload on purpose: drops all in-memory workspace state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (data.session) window.location.assign('/dashboard');
    else setSent(true);
  };

  if (sent) {
    return (
      <AuthShell title="Check your email" footer={<Link href="/login" className="underline underline-offset-2 text-[#050505]">Back to sign in</Link>}>
        <div className="text-center space-y-3">
          <MailCheck size={32} className="mx-auto" aria-hidden="true" />
          <p className="text-sm text-slate-300">We sent a confirmation link to <strong>{email}</strong>. Open it to finish creating your account.</p>
          <p className="text-xs text-slate-500">Nothing there after a few minutes? Check spam, or sign up again to resend.</p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Free. Your data is private to you and you can delete it at any time."
      footer={<>Already have an account? <Link href="/login" className="text-[#050505] font-medium underline underline-offset-2">Sign in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <GoogleButton
          label="Sign up with Google"
          onError={setError}
          beforeStart={() => {
            if (agreed) return true;
            setError('Please tick the box agreeing to the Terms of Service and Privacy Policy first.');
            return false;
          }}
        />
        <div>
          <label className="input-label" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={e => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="input-label" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="new-password" required minLength={10} className="input" value={password} onChange={e => setPassword(e.target.value)} aria-describedby="pw-help" />
          <p id="pw-help" className={pwIssue ? 'text-xs text-red-400 mt-1.5' : 'text-xs text-slate-500 mt-1.5'}>{pwIssue || 'At least 10 characters, with letters and numbers.'}</p>
        </div>
        <label className="flex items-start gap-2.5 text-sm text-slate-300 cursor-pointer">
          <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#050505]" required />
          <span>
            I agree to the <Link href="/terms" target="_blank" className="underline underline-offset-2 text-[#050505]">Terms of Service</Link> and{' '}
            <Link href="/privacy" target="_blank" className="underline underline-offset-2 text-[#050505]">Privacy Policy</Link>.
          </span>
        </label>
        <button type="submit" className="btn-primary w-full" disabled={loading || !email || !password || !agreed}>
          {loading && <Loader2 size={16} className="animate-spin" />} Create account
        </button>
      </form>
    </AuthShell>
  );
}
