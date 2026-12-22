'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase/client';
import type { Organisation } from '@/lib/org';

interface OrgContextValue {
  loading: boolean;
  error: string;
  userId: string;
  userEmail: string;
  emailConfirmed: boolean;
  suggested: { name: string; website: string };
  org: Organisation | null;
  reload: () => Promise<void>;
  setOrg: (org: Organisation) => void;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
}

const OrgContext = createContext<OrgContextValue | null>(null);

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userId, setUserId] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [emailConfirmed, setEmailConfirmed] = useState(false);
  const [suggested, setSuggested] = useState({ name: '', website: '' });
  const [org, setOrg] = useState<Organisation | null>(null);

  const reload = useCallback(async () => {
    const sb = getSupabase();
    setError('');
    const { data: { user } } = await sb.auth.getUser();
    if (!user) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign('/login?as=org');
      return;
    }
    setUserId(user.id);
    setUserEmail(user.email ?? '');
    setEmailConfirmed(Boolean(user.email_confirmed_at));
    setSuggested({ name: String(user.user_metadata?.org_name ?? ''), website: String(user.user_metadata?.org_website ?? '') });
    // Record the terms and privacy versions accepted at sign-up (once per version)
    const meta = user.user_metadata ?? {};
    const consentKey = `offerline_consent:${user.id}:${meta.terms_version}`;
    let recorded = false;
    try { recorded = localStorage.getItem(consentKey) === '1'; } catch { /* ignore */ }
    if (meta.terms_version && !recorded) {
      const at = meta.accepted_at || new Date().toISOString();
      const { error: cErr } = await sb.from('consents').upsert(
        [
          { user_id: user.id, document: 'terms', version: String(meta.terms_version), accepted_at: at },
          { user_id: user.id, document: 'privacy', version: String(meta.privacy_version || meta.terms_version), accepted_at: at },
        ],
        { onConflict: 'user_id,document,version', ignoreDuplicates: true },
      );
      if (!cErr) try { localStorage.setItem(consentKey, '1'); } catch { /* ignore */ }
    }
    const { data, error: err } = await sb.from('organisations').select('*').eq('owner_id', user.id).maybeSingle();
    if (err) setError('Could not load your organisation. Check your connection and refresh.');
    setOrg((data as Organisation | null) ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(reload, 0);
    return () => clearTimeout(t);
  }, [reload]);

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login?as=org');
  }, []);

  const deleteAccount = useCallback(async () => {
    const sb = getSupabase();
    const { error: err } = await sb.rpc('delete_my_account');
    if (err) return 'Could not delete the account. Please try again.';
    await sb.auth.signOut();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login?as=org&deleted=1');
    return null;
  }, []);

  return (
    <OrgContext.Provider value={{ loading, error, userId, userEmail, emailConfirmed, suggested, org, reload, setOrg, signOut, deleteAccount }}>
      {children}
    </OrgContext.Provider>
  );
}

export function useOrg(): OrgContextValue {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error('useOrg must be used inside OrgProvider');
  return ctx;
}
