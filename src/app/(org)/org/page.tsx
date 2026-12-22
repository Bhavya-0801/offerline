'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Users, Pencil, Trash2, AlertCircle, ShieldAlert, ShieldCheck, CalendarClock, BadgeCheck, Info } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { useOrg } from '@/lib/org-context';
import { dbErrorMessage, todayIST, type OrgPosting } from '@/lib/org';
import { EMPLOYMENT_LABEL, WORK_MODE_LABEL, formatInrPay } from '@/lib/jobs';
import type { JobTrustFlag } from '@/lib/types';
import { EmptyState, Modal, toast } from '@/components/ui';
import { cn } from '@/lib/utils';

interface FeedRow { id: string; is_active: boolean; trust_score: number; trust_flags: JobTrustFlag[] }

function deadlineText(date: string): string {
  const today = todayIST();
  if (date < today) return 'Deadline passed';
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return days === 0 ? 'Closes today' : days === 1 ? 'Closes tomorrow' : `Closes in ${days} days`;
}

export default function OrgPostingsPage() {
  const { org, emailConfirmed } = useOrg();
  const [postings, setPostings] = useState<OrgPosting[]>([]);
  const [counts, setCounts] = useState<Record<string, { total: number; fresh: number }>>({});
  const [feed, setFeed] = useState<Record<string, FeedRow>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<OrgPosting | null>(null);

  const load = useCallback(async () => {
    if (!org) return;
    const sb = getSupabase();
    setError('');
    const { data, error: err } = await sb.from('org_postings').select('*').eq('org_id', org.id).order('created_at', { ascending: false });
    if (err) {
      setError('Could not load your postings. Refresh to try again.');
      setLoading(false);
      return;
    }
    const list = (data ?? []) as OrgPosting[];
    setPostings(list);
    if (list.length) {
      const ids = list.map((p) => p.id);
      const [apps, jobs] = await Promise.all([
        sb.from('job_applications').select('posting_id,status').in('posting_id', ids),
        sb.from('jobs').select('id,is_active,trust_score,trust_flags').in('id', ids.map((id) => `offerline:${id}`)),
      ]);
      const c: Record<string, { total: number; fresh: number }> = {};
      for (const a of (apps.data ?? []) as { posting_id: string; status: string }[]) {
        c[a.posting_id] ??= { total: 0, fresh: 0 };
        c[a.posting_id].total += 1;
        if (a.status === 'new') c[a.posting_id].fresh += 1;
      }
      setCounts(c);
      const f: Record<string, FeedRow> = {};
      for (const j of (jobs.data ?? []) as FeedRow[]) f[j.id.slice('offerline:'.length)] = j;
      setFeed(f);
    }
    setLoading(false);
  }, [org]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  // New applicants and trust-check results arrive live
  useEffect(() => {
    if (!org) return;
    const sb = getSupabase();
    const ch = sb
      .channel('org-dashboard')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'job_applications' }, () => { load(); toast('New applicant'); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jobs', filter: 'source=eq.offerline' }, () => load())
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [org, load]);

  const stats = useMemo(() => {
    const open = postings.filter((p) => p.status === 'open').length;
    const total = Object.values(counts).reduce((s, c) => s + c.total, 0);
    const fresh = Object.values(counts).reduce((s, c) => s + c.fresh, 0);
    return { open, total, fresh };
  }, [postings, counts]);

  const setStatus = async (p: OrgPosting, status: 'open' | 'closed') => {
    setBusy(p.id);
    const { error: err } = await getSupabase().from('org_postings').update({ status }).eq('id', p.id);
    setBusy('');
    if (err) return toast(dbErrorMessage(err.message), 'error');
    toast(status === 'closed' ? 'Posting closed. Students can no longer apply.' : 'Posting reopened');
    load();
  };

  const remove = async () => {
    if (!confirmDelete) return;
    const p = confirmDelete;
    setBusy(p.id);
    const { error: err } = await getSupabase().from('org_postings').delete().eq('id', p.id);
    setBusy('');
    setConfirmDelete(null);
    if (err) return toast('Could not delete the posting.', 'error');
    toast('Posting deleted');
    load();
  };

  if (!org) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">Postings</h1>
          <p className="text-sm text-slate-400 mt-1">Open postings appear on the Offerline job board within seconds, with a live applicant count.</p>
        </div>
        <Link href="/org/post" className="btn-primary"><Plus size={16} /> New posting</Link>
      </div>

      {!org.domain_verified && (
        <div className="panel p-4 flex gap-3 text-sm">
          <Info size={18} className="text-[#8A5A00] flex-shrink-0 mt-0.5" aria-hidden />
          <p className="text-slate-300">
            Your postings are marked <strong>unverified</strong> because {!emailConfirmed
              ? 'your email isn’t confirmed yet'
              : `your sign-in email (@${org.email_domain}) isn’t on your website’s domain`}. Students see this in each listing’s trust check.
            To get the Verified badge, register with an email on <strong>{org.website.replace(/^https:\/\/(www\.)?/, '')}</strong>.
          </p>
        </div>
      )}

      <dl className="grid grid-cols-3 gap-3">
        {[
          { label: 'Open postings', value: stats.open },
          { label: 'Applicants', value: stats.total },
          { label: 'To review', value: stats.fresh },
        ].map((s) => (
          <div key={s.label} className="panel p-4">
            <dt className="text-xs text-slate-500">{s.label}</dt>
            <dd className="text-2xl font-semibold text-[#050505] mt-1 tabular-nums">{loading ? '–' : s.value}</dd>
          </div>
        ))}
      </dl>

      {error && <div className="panel p-4 flex items-center gap-3 text-sm text-red-300" role="alert"><AlertCircle size={16} /> {error}</div>}

      {loading ? (
        <div className="grid gap-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="panel h-28 skeleton" />)}</div>
      ) : postings.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<BadgeCheck size={34} />}
            title="Post your first job or internship"
            description="It goes live on the Offerline job board for students across India. Students can apply on Offerline and you review them here."
            action={<Link href="/org/post" className="btn-primary"><Plus size={16} /> New posting</Link>}
          />
        </div>
      ) : (
        <ul className="grid gap-3">
          {postings.map((p) => {
            const c = counts[p.id] ?? { total: 0, fresh: 0 };
            const live = feed[p.id];
            const warnings = live?.trust_flags.filter((f) => f.tone === 'bad' || (f.tone === 'warn' && f.code !== 'unverified_org')) ?? [];
            const pay = p.unpaid ? 'Unpaid' : formatInrPay(p.salary_min, p.salary_max, p.salary_period);
            return (
              <li key={p.id} className="panel p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[15px] font-semibold text-[#050505]">{p.title}</h2>
                      <span className={cn('text-xs px-2 py-0.5 rounded border', p.status === 'open' ? 'bg-[#1F7A4D]/10 text-[#17603C] border-[#1F7A4D]/30' : 'bg-[#E2DACD] text-slate-400 border-[#C9BFAE]')}>
                        {p.status === 'open' ? (live?.is_active === false ? 'Closed' : 'Live') : 'Closed'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                      <span>{EMPLOYMENT_LABEL[p.employment_type]} · {WORK_MODE_LABEL[p.work_mode]}</span>
                      <span>{p.location}</span>
                      {pay && <span>{pay}</span>}
                      <span className="flex items-center gap-1"><CalendarClock size={14} /> {deadlineText(p.deadline)}</span>
                      <span>{p.apply_mode === 'offerline' ? 'Applications on Offerline' : 'Applications on your site'}</span>
                    </p>
                  </div>
                  <Link href={`/org/applicants?posting=${p.id}`} className="btn-secondary text-xs py-1.5 px-3">
                    <Users size={16} /> {c.total} applicant{c.total === 1 ? '' : 's'}{c.fresh ? ` · ${c.fresh} new` : ''}
                  </Link>
                </div>

                {p.status === 'open' && live && (
                  <p className={cn('mt-3 text-xs flex items-start gap-1.5', warnings.length ? 'text-[#8A5A00]' : 'text-[#17603C]')}>
                    {warnings.length ? <ShieldAlert size={14} className="mt-px flex-shrink-0" /> : <ShieldCheck size={14} className="mt-px flex-shrink-0" />}
                    {warnings.length
                      ? <>Trust check flagged: {warnings.map((w) => w.label).join(' ')} Edit the posting to fix it.</>
                      : <>Passed the trust check students see ({live.trust_score}/100).</>}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 mt-4">
                  <Link href={`/org/post?id=${p.id}`} className="btn-secondary text-xs py-1.5 px-3"><Pencil size={16} /> Edit</Link>
                  {p.status === 'open'
                    ? <button className="btn-secondary text-xs py-1.5 px-3" disabled={busy === p.id} onClick={() => setStatus(p, 'closed')}>Close applications</button>
                    : <button className="btn-secondary text-xs py-1.5 px-3" disabled={busy === p.id || p.deadline < todayIST()} onClick={() => setStatus(p, 'open')} title={p.deadline < todayIST() ? 'Edit the deadline to reopen' : undefined}>Reopen</button>}
                  <button className="btn-secondary text-xs py-1.5 px-3 text-[#B42318]" disabled={busy === p.id} onClick={() => setConfirmDelete(p)}><Trash2 size={16} /> Delete</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Delete this posting?" size="sm">
        <p className="text-sm text-slate-300">
          “{confirmDelete?.title}” is removed from the job board, and its {counts[confirmDelete?.id ?? '']?.total ?? 0} application(s) are permanently deleted. To keep the applications, close the posting instead.
        </p>
        <div className="flex justify-end gap-2 mt-5">
          <button className="btn-secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
          <button className="btn-primary bg-[#B42318] border-[#B42318]" onClick={remove}>Delete posting</button>
        </div>
      </Modal>
    </div>
  );
}
