'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Download, ExternalLink, Mail, Phone, Users, X, AlertCircle, Loader2 } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { useOrg } from '@/lib/org-context';
import {
  APPLICATION_STATUS_LABEL, APPLICATION_STATUS_TONE, applicantsCsv,
  type ApplicationStatus, type OrgPosting, type ReceivedApplication,
} from '@/lib/org';
import { EmptyState, toast } from '@/components/ui';
import { cn } from '@/lib/utils';

const STATUSES: ApplicationStatus[] = ['new', 'shortlisted', 'interview', 'hired', 'rejected'];
const isHttps = (u: string) => /^https:\/\/[^\s]+$/.test(u);

function matchedSkills(app: ReceivedApplication, posting?: OrgPosting): string[] {
  if (!posting?.skills.length) return [];
  const mine = new Set(app.skills.map((s) => s.toLowerCase()));
  return posting.skills.filter((s) => mine.has(s.toLowerCase()));
}

function ApplicantsView() {
  const params = useSearchParams();
  const router = useRouter();
  const { org } = useOrg();
  const [postings, setPostings] = useState<OrgPosting[]>([]);
  const [apps, setApps] = useState<ReceivedApplication[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ApplicationStatus>('all');
  const [open, setOpen] = useState<ReceivedApplication | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const postingFilter = params.get('posting') ?? 'all';

  const load = useCallback(async () => {
    if (!org) return;
    const sb = getSupabase();
    const { data: ps, error: e1 } = await sb.from('org_postings').select('*').eq('org_id', org.id).order('created_at', { ascending: false });
    if (e1) {
      setError('Could not load applicants. Refresh to try again.');
      setLoading(false);
      return;
    }
    const list = (ps ?? []) as OrgPosting[];
    setPostings(list);
    if (list.length) {
      const { data, error: e2 } = await sb.from('job_applications').select('*').in('posting_id', list.map((p) => p.id)).order('created_at', { ascending: false });
      if (e2) setError('Could not load applicants. Refresh to try again.');
      const rows = (data ?? []) as ReceivedApplication[];
      setApps(rows);
      if (rows.length) {
        const { data: ns } = await sb.from('application_notes').select('application_id,note').in('application_id', rows.map((r) => r.id));
        setNotes(Object.fromEntries(((ns ?? []) as { application_id: string; note: string }[]).map((n) => [n.application_id, n.note])));
      }
    } else setApps([]);
    setLoading(false);
  }, [org]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    const sb = getSupabase();
    const ch = sb
      .channel('org-applicants')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'job_applications' }, (payload) => {
        const row = payload.new as ReceivedApplication;
        setApps((prev) => (prev.some((a) => a.id === row.id) ? prev : [row, ...prev]));
        toast(`New applicant: ${row.name}`);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'job_applications' }, (payload) => {
        const id = (payload.old as { id?: string }).id;
        setApps((prev) => prev.filter((a) => a.id !== id));
      })
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const byId = useMemo(() => Object.fromEntries(postings.map((p) => [p.id, p])), [postings]);
  const titles = useMemo(() => Object.fromEntries(postings.map((p) => [p.id, p.title])), [postings]);
  const visible = apps.filter((a) => (postingFilter === 'all' || a.posting_id === postingFilter) && (statusFilter === 'all' || a.status === statusFilter));

  const setStatus = async (app: ReceivedApplication, status: ApplicationStatus) => {
    setSaving(true);
    const { data, error: err } = await getSupabase().from('job_applications').update({ status }).eq('id', app.id).select('*').single();
    setSaving(false);
    if (err || !data) return toast('Could not update the applicant.', 'error');
    const row = data as ReceivedApplication;
    setApps((prev) => prev.map((a) => (a.id === row.id ? row : a)));
    setOpen((o) => (o?.id === row.id ? row : o));
    toast(`Marked ${APPLICATION_STATUS_LABEL[row.status].toLowerCase()}. The student sees this.`);
  };

  const saveNote = async (app: ReceivedApplication) => {
    setSaving(true);
    const { error: err } = await getSupabase().from('application_notes').upsert({ application_id: app.id, note: note.trim(), updated_at: new Date().toISOString() });
    setSaving(false);
    if (err) return toast('Could not save the note.', 'error');
    setNotes((n) => ({ ...n, [app.id]: note.trim() }));
    toast('Note saved');
  };

  const exportCsv = () => {
    const blob = new Blob([applicantsCsv(visible, titles, notes)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `offerline-applicants-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openApp = (a: ReceivedApplication) => {
    setOpen(a);
    setNote(notes[a.id] ?? '');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">Applicants</h1>
          <p className="text-sm text-slate-400 mt-1">Students who applied on Offerline. Status changes show up in their tracker.</p>
        </div>
        <button className="btn-secondary" onClick={exportCsv} disabled={!visible.length}><Download size={16} /> Export CSV</button>
      </div>

      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="f-posting">Posting</label>
        <select id="f-posting" className="input w-auto" value={postingFilter} onChange={(e) => router.replace(e.target.value === 'all' ? '/org/applicants' : `/org/applicants?posting=${e.target.value}`)}>
          <option value="all">All postings</option>
          {postings.map((p) => <option key={p.id} value={p.id}>{p.title}{p.status === 'closed' ? ' (closed)' : ''}</option>)}
        </select>
        <label className="sr-only" htmlFor="f-status">Status</label>
        <select id="f-status" className="input w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
          <option value="all">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{APPLICATION_STATUS_LABEL[s]}</option>)}
        </select>
      </div>

      {error && <div className="panel p-4 flex items-center gap-3 text-sm text-red-300" role="alert"><AlertCircle size={16} /> {error}</div>}

      {loading ? (
        <div className="grid gap-2" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="panel h-16 skeleton" />)}</div>
      ) : visible.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<Users size={34} />}
            title={apps.length ? 'No applicants match these filters' : 'No applicants yet'}
            description={apps.length ? 'Change the posting or status filter.' : 'When students apply on Offerline, they appear here instantly.'}
          />
        </div>
      ) : (
        <ul className="panel divide-y divide-[#D6CDBE]">
          {visible.map((a) => {
            const matched = matchedSkills(a, byId[a.posting_id]);
            return (
              <li key={a.id}>
                <button onClick={() => openApp(a)} className="w-full text-left px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-[#EFE9E0] focus-visible:bg-[#EFE9E0]">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#050505]">{a.name}</span>
                    <span className="block text-xs text-slate-500 truncate">
                      {[a.college, a.degree, a.grad_year ? `Class of ${a.grad_year}` : ''].filter(Boolean).join(' · ') || a.email}
                    </span>
                  </span>
                  <span className="text-xs text-slate-500 hidden md:inline max-w-[220px] truncate">{titles[a.posting_id]}</span>
                  {byId[a.posting_id]?.skills.length ? (
                    <span className="text-xs text-slate-400 tabular-nums">{matched.length}/{byId[a.posting_id].skills.length} skills</span>
                  ) : null}
                  <span className="text-xs text-slate-500 tabular-nums">{new Date(a.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                  <span className={cn('text-xs px-2 py-0.5 rounded border', APPLICATION_STATUS_TONE[a.status])}>{APPLICATION_STATUS_LABEL[a.status]}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {open && (
        <>
          <div className="drawer-overlay" onClick={() => setOpen(null)} />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label={`Application from ${open.name}`}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-[#050505]">{open.name}</h2>
                <p className="text-sm text-slate-400">Applied for {titles[open.posting_id]} · {new Date(open.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </div>
              <button onClick={() => setOpen(null)} className="p-2 text-slate-400 hover:text-[#050505]" aria-label="Close" autoFocus><X size={18} /></button>
            </div>

            <div className="flex flex-wrap gap-2 mb-5">
              <a className="btn-secondary text-sm" href={`mailto:${open.email}`}><Mail size={16} /> {open.email}</a>
              {open.phone && <a className="btn-secondary text-sm" href={`tel:${open.phone.replace(/[^\d+]/g, '')}`}><Phone size={16} /> {open.phone}</a>}
              {open.resume_url && isHttps(open.resume_url) && (
                <a className="btn-primary text-sm" href={open.resume_url} target="_blank" rel="noopener noreferrer nofollow">Resume <ExternalLink size={16} /></a>
              )}
            </div>

            <section className="mb-5" aria-label="Status">
              <p className="input-label">Status</p>
              <div className="flex flex-wrap gap-1.5">
                {STATUSES.map((s) => (
                  <button key={s} disabled={saving} onClick={() => setStatus(open, s)} aria-pressed={open.status === s}
                    className={cn('text-xs px-2.5 py-1.5 rounded-md border', open.status === s ? APPLICATION_STATUS_TONE[s] : 'border-[#D6CDBE] text-slate-400 hover:text-[#050505]')}>
                    {APPLICATION_STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
            </section>

            <dl className="grid grid-cols-2 gap-3 text-sm mb-5">
              <div><dt className="text-xs text-slate-500">College</dt><dd className="text-[#050505]">{open.college || '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Degree</dt><dd className="text-[#050505]">{open.degree || '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Graduating</dt><dd className="text-[#050505]">{open.grad_year ?? '—'}</dd></div>
              <div><dt className="text-xs text-slate-500">Skills matched</dt><dd className="text-[#050505]">{byId[open.posting_id]?.skills.length ? `${matchedSkills(open, byId[open.posting_id]).length} of ${byId[open.posting_id].skills.length}` : '—'}</dd></div>
            </dl>

            {open.skills.length > 0 && (
              <section className="mb-5" aria-label="Skills">
                <p className="input-label">Skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {open.skills.map((s) => {
                    const hit = byId[open.posting_id]?.skills.some((k) => k.toLowerCase() === s.toLowerCase());
                    return <span key={s} className={cn('px-2 py-0.5 rounded text-xs border', hit ? 'bg-[#1F7A4D]/10 text-[#17603C] border-[#1F7A4D]/25' : 'bg-[#E2DACD] text-slate-400 border-[#C9BFAE]')}>{s}</span>;
                  })}
                </div>
              </section>
            )}

            {open.links.filter(isHttps).length > 0 && (
              <section className="mb-5" aria-label="Links">
                <p className="input-label">Links</p>
                <ul className="space-y-1">
                  {open.links.filter(isHttps).map((l) => (
                    <li key={l}><a className="text-sm underline underline-offset-2 break-all text-[#050505]" href={l} target="_blank" rel="noopener noreferrer nofollow">{l}</a></li>
                  ))}
                </ul>
              </section>
            )}

            {open.cover_note && (
              <section className="mb-5" aria-label="Cover note">
                <p className="input-label">Why they applied</p>
                <p className="text-sm text-slate-300 whitespace-pre-line break-words">{open.cover_note}</p>
              </section>
            )}

            <section aria-label="Private note">
              <label className="input-label" htmlFor="org-note">Private note (only your team sees this)</label>
              <textarea id="org-note" className="input min-h-[90px]" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
              <button className="btn-secondary text-sm mt-2" disabled={saving || note.trim() === (notes[open.id] ?? '')} onClick={() => saveNote(open)}>
                {saving && <Loader2 size={16} className="animate-spin" />} Save note
              </button>
            </section>
          </aside>
        </>
      )}
    </div>
  );
}

export default function ApplicantsPage() {
  return <Suspense fallback={null}><ApplicantsView /></Suspense>;
}
