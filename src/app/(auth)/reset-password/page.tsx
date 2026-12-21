'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { AuthShell, FormError, friendlyAuthError } from '@/components/auth/auth-shell';
import { passwordProblem } from '@/lib/password';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    getSupabase().auth.getUser().then(({ data }) => setHasSession(Boolean(data.user)));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const issue = passwordProblem(password);
    if (issue) return setError(issue);
    if (password !== confirm) return setError('The two passwords do not match.');
    setLoading(true);
    setError('');
    const supabase = getSupabase();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setLoading(false);
      return setError(friendlyAuthError(error.message));
    }
    // Sign out everywhere so any old session using the previous password ends.
    await supabase.auth.signOut({ scope: 'global' });
    // Full reload on purpose: drops all in-memory workspace state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login?reset=1');
  };

  if (hasSession === false) {
    return (
      <AuthShell title="Link expired" footer={<Link href="/login" className="underline underline-offset-2 text-[#050505]">Back to sign in</Link>}>
        <p className="text-sm text-slate-300 mb-4">This reset link is invalid or has expired.</p>
        <Link href="/forgot-password" className="btn-primary w-full">Request a new link</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <div>
          <label className="input-label" htmlFor="password">New password</label>
          <input id="password" type="password" autoComplete="new-password" className="input" value={password} onChange={e => setPassword(e.target.value)} />
          <p className="text-xs text-slate-500 mt-1.5">At least 10 characters, with letters and numbers.</p>
        </div>
        <div>
          <label className="input-label" htmlFor="confirm">Confirm new password</label>
          <input id="confirm" type="password" autoComplete="new-password" className="input" value={confirm} onChange={e => setConfirm(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={loading || hasSession === null || !password || !confirm}>
          {loading && <Loader2 size={16} className="animate-spin" />} Update password
        </button>
      </form>
    </AuthShell>
  );
}
