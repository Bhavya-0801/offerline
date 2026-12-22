'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Loader2, MailCheck } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { LEGAL_VERSION } from '@/lib/supabase/config';
import { AccountTabs, AuthShell, FormError, friendlyAuthError, type AccountType } from '@/components/auth/auth-shell';
import { passwordProblem } from '@/lib/password';
import { normaliseWebsite, isFreeMailDomain } from '@/lib/org';

function SignupForm() {
  const params = useSearchParams();
  const [as, setAs] = useState<AccountType>(params.get('as') === 'org' ? 'organisation' : 'student');
  const [orgName, setOrgName] = useState('');
  const [website, setWebsite] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const isOrg = as === 'organisation';
  const pwIssue = password ? passwordProblem(password) : '';
  const emailDomain = email.includes('@') ? email.split('@')[1].trim().toLowerCase() : '';
  const personalEmail = isOrg && emailDomain && isFreeMailDomain(emailDomain);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) return setError('Please agree to the Terms of Service and Privacy Policy.');
    if (pwIssue) return setError(pwIssue);
    let site = '';
    if (isOrg) {
      if (orgName.trim().length < 2) return setError('Enter your organisation’s name.');
      site = normaliseWebsite(website);
      if (!site) return setError('Enter your organisation’s website, for example acme.com.');
    }
    setLoading(true);
    setError('');
    const home = isOrg ? '/org' : '/dashboard';
    const { data, error } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${home}`,
        data: {
          terms_version: LEGAL_VERSION,
          privacy_version: LEGAL_VERSION,
          accepted_at: new Date().toISOString(),
          account_type: isOrg ? 'organisation' : 'student',
          ...(isOrg ? { org_name: orgName.trim(), org_website: site } : {}),
        },
      },
    });
    setLoading(false);
    if (error) return setError(friendlyAuthError(error.message));
    // Full reload on purpose: drops all in-memory workspace state.
    if (data.session) window.location.assign(home);
    else setSent(true);
  };

  if (sent) {
    return (
      <AuthShell title="Check your email" footer={<Link href={isOrg ? '/login?as=org' : '/login'} className="underline underline-offset-2 text-[#050505]">Back to sign in</Link>}>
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
      title={isOrg ? 'Register your organisation' : 'Create your account'}
      subtitle={isOrg
        ? 'Post jobs and internships to students across India and review applications in one place. Free.'
        : 'Free. Your data is private to you and you can delete it at any time.'}
      footer={<>Already have an account? <Link href={isOrg ? '/login?as=org' : '/login'} className="text-[#050505] font-medium underline underline-offset-2">Sign in</Link></>}
    >
      <AccountTabs value={as} onChange={(v) => { setAs(v); setError(''); }} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        {isOrg && (
          <>
            <div>
              <label className="input-label" htmlFor="org-name">Organisation name</label>
              <input id="org-name" autoComplete="organization" required className="input" value={orgName} onChange={e => setOrgName(e.target.value)} />
            </div>
            <div>
              <label className="input-label" htmlFor="org-website">Website</label>
              <input id="org-website" type="url" inputMode="url" autoComplete="url" required className="input" placeholder="acme.com" value={website} onChange={e => setWebsite(e.target.value)} />
            </div>
          </>
        )}
        <div>
          <label className="input-label" htmlFor="email">{isOrg ? 'Work email' : 'Email'}</label>
          <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={e => setEmail(e.target.value)} aria-describedby={isOrg ? 'email-help' : undefined} />
          {isOrg && (
            <p id="email-help" className={personalEmail ? 'text-xs text-amber-400 mt-1.5' : 'text-xs text-slate-500 mt-1.5'}>
              {personalEmail
                ? 'Personal email addresses can post, but your listings will be marked unverified. Use an address on your company’s domain to get the Verified badge.'
                : 'Use an address on your website’s domain (like hr@acme.com) to get the Verified badge.'}
            </p>
          )}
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
            <Link href="/privacy" target="_blank" className="underline underline-offset-2 text-[#050505]">Privacy Policy</Link>
            {isOrg ? ', and confirm I can post jobs for this organisation.' : '.'}
          </span>
        </label>
        <button type="submit" className="btn-primary w-full" disabled={loading || !email || !password || !agreed}>
          {loading && <Loader2 size={16} className="animate-spin" />} {isOrg ? 'Register organisation' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}

export default function SignupPage() {
  return <Suspense fallback={null}><SignupForm /></Suspense>;
}
