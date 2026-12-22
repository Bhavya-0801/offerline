'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { dbErrorMessage, normaliseWebsite, type Organisation } from '@/lib/org';
import { useOrg } from '@/lib/org-context';
import { toast } from '@/components/ui';

/** Create or edit the organisation's public details. */
export function OrgProfileForm({ submitLabel = 'Save' }: { submitLabel?: string }) {
  const { org, userId, suggested, setOrg } = useOrg();
  const [name, setName] = useState(org?.name ?? suggested.name);
  const [website, setWebsite] = useState(org?.website ?? suggested.website);
  const [industry, setIndustry] = useState(org?.industry ?? '');
  const [city, setCity] = useState(org?.city ?? '');
  const [about, setAbout] = useState(org?.about ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const site = normaliseWebsite(website);
    if (name.trim().length < 2) return setError('Enter your organisation’s name.');
    if (!site) return setError('Enter your website, for example acme.com.');
    setSaving(true);
    setError('');
    const sb = getSupabase();
    const fields = { name: name.trim(), website: site, industry: industry.trim(), city: city.trim(), about: about.trim() };
    const res = org
      ? await sb.from('organisations').update(fields).eq('id', org.id).select('*').single()
      : await sb.from('organisations').insert({ ...fields, owner_id: userId }).select('*').single();
    setSaving(false);
    if (res.error) return setError(dbErrorMessage(res.error.message));
    setOrg(res.data as Organisation);
    toast(org ? 'Organisation details saved' : 'Organisation created');
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <p role="alert" className="text-sm text-red-400 bg-[#FBEAE8] border border-red-500/25 rounded-md px-3 py-2">{error}</p>}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="input-label" htmlFor="org-name">Organisation name</label>
          <input id="org-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
        </div>
        <div>
          <label className="input-label" htmlFor="org-website">Website</label>
          <input id="org-website" className="input" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="acme.com" inputMode="url" required />
        </div>
        <div>
          <label className="input-label" htmlFor="org-industry">Industry</label>
          <input id="org-industry" className="input" value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="e.g. Fintech, EdTech, Manufacturing" maxLength={80} />
        </div>
        <div>
          <label className="input-label" htmlFor="org-city">Head office city</label>
          <input id="org-city" className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Bengaluru" maxLength={80} />
        </div>
      </div>
      <div>
        <label className="input-label" htmlFor="org-about">About the organisation</label>
        <textarea id="org-about" className="input min-h-[110px]" value={about} onChange={(e) => setAbout(e.target.value)} maxLength={1500} placeholder="What you do, team size, where you work from." />
        <p className="text-xs text-slate-500 mt-1">{about.length}/1500</p>
      </div>
      <button type="submit" className="btn-primary" disabled={saving}>
        {saving && <Loader2 size={16} className="animate-spin" />} {submitLabel}
      </button>
    </form>
  );
}
