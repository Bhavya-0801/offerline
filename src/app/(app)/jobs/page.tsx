'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search, ExternalLink, Bookmark, BookmarkCheck, MapPin, Clock, X, AlertCircle, ShieldCheck,
  ShieldAlert, Users, CalendarClock, BadgeCheck, Radio, ArrowUp,
} from 'lucide-react';
import { useApp } from '@/lib/context';
import { EmptyState, ScoreBar, toast } from '@/components/ui';
import { ApplyModal } from '@/components/jobs/apply-modal';
import { APPLICATION_STATUS_LABEL, type ApplicationStatus } from '@/lib/org';
import { cn, getInitials, companyColor } from '@/lib/utils';
import { getSupabase } from '@/lib/supabase/client';
import {
  JOB_COLUMNS, rowToJob, computeOdds, trustBand, safeSearchTerm,
  EMPLOYMENT_LABEL, LEVEL_LABEL, WORK_MODE_LABEL, type JobRow, type Odds,
} from '@/lib/jobs';
import type { JobListing } from '@/lib/types';

type TypeFilter = 'any' | 'internship' | 'full_time';
type LevelFilter = 'students' | 'any';
type ModeFilter = 'any' | 'remote' | 'onsite' | 'hybrid';
type SortKey = 'odds' | 'newest' | 'deadline' | 'applicants';

const PAGE = 30;
const CITIES = ['Bengaluru', 'Bangalore', 'Hyderabad', 'Pune', 'Mumbai', 'Gurugram', 'Noida', 'Delhi', 'Chennai', 'Kolkata', 'Ahmedabad', 'Jaipur'];

function timeAgo(iso: string, now: number): string {
  const diff = now - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d}d ago` : `${Math.floor(d / 30)}mo ago`;
}

function closesIn(iso: string | undefined, now: number): string | null {
  if (!iso) return null;
  const days = Math.ceil((new Date(iso).getTime() - now) / 86_400_000);
  if (days < 0) return 'Closed';
  if (days === 0) return 'Closes today';
  if (days === 1) return 'Closes tomorrow';
  return `Closes in ${days} days`;
}

function CompanyAvatar({ job }: { job: JobListing }) {
  const [failed, setFailed] = useState(false);
  if (job.companyLogo && !failed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={job.companyLogo} alt="" className="w-10 h-10 rounded-lg object-contain bg-white border border-[#D6CDBE] flex-shrink-0" onError={() => setFailed(true)} loading="lazy" />;
  }
  return (
    <span aria-hidden className="w-10 h-10 rounded-lg flex items-center justify-center text-xs font-semibold text-[#050505] flex-shrink-0" style={{ backgroundColor: companyColor(job.company) }}>
      {getInitials(job.company)}
    </span>
  );
}

const BAND_STYLE: Record<Odds['band'], string> = {
  strong: 'bg-[#1F7A4D]/10 text-[#17603C] border-[#1F7A4D]/30',
  fair: 'bg-[#B87A0A]/10 text-[#8A5A00] border-[#B87A0A]/30',
  long: 'bg-[#B42318]/10 text-[#B42318] border-[#B42318]/30',
};

function OddsPill({ odds, className }: { odds: Odds; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold tabular-nums', BAND_STYLE[odds.band], className)}>
      <span className="text-sm leading-none">{odds.score}</span>
      <span className="font-medium">{odds.bandLabel}</span>
    </span>
  );
}

const FLAG_TONE: Record<string, string> = {
  good: 'text-[#17603C]',
  info: 'text-slate-400',
  warn: 'text-[#8A5A00]',
  bad: 'text-[#B42318]',
};

export default function JobsPage() {
  return <Suspense fallback={null}><JobBoard /></Suspense>;
}

function JobBoard() {
  const { state, saveJob, isJobSaved } = useApp();
  const params = useSearchParams();
  const router = useRouter();
  const linkedJob = params.get('job');
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [type, setType] = useState<TypeFilter>('any');
  const [level, setLevel] = useState<LevelFilter>('students');
  const [mode, setMode] = useState<ModeFilter>('any');
  const [city, setCity] = useState('');
  const [sort, setSort] = useState<SortKey>('odds');
  const [hideRisky, setHideRisky] = useState(true);
  const [rows, setRows] = useState<JobListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<JobListing | null>(null);
  const [applying, setApplying] = useState<JobListing | null>(null);
  const [myApps, setMyApps] = useState<Record<string, ApplicationStatus>>({});
  const [shown, setShown] = useState(PAGE);
  const [incoming, setIncoming] = useState(0);
  const [lastUpdate, setLastUpdate] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const skillsRef = useRef(state.profile.skills);
  const rolesRef = useRef(state.profile.preferredRoles);
  useEffect(() => { skillsRef.current = state.profile.skills; rolesRef.current = state.profile.preferredRoles; }, [state.profile.skills, state.profile.preferredRoles]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setIncoming(0);
    try {
      const sb = getSupabase();
      let q = sb.from('jobs').select(JOB_COLUMNS).eq('is_active', true);
      if (type !== 'any') q = q.eq('employment_type', type);
      if (level === 'students') q = q.in('level', ['intern', 'entry']);
      if (mode !== 'any') q = q.eq('work_mode', mode);
      const c = safeSearchTerm(city);
      if (c) q = q.ilike('location', `%${c}%`);
      const term = safeSearchTerm(submitted);
      if (term) q = q.or(`title.ilike.%${term}%,company.ilike.%${term}%,excerpt.ilike.%${term}%`);
      const { data, error: err } = await q.order('posted_at', { ascending: false }).limit(400);
      if (err) throw err;
      setRows(((data ?? []) as unknown as JobRow[]).map(rowToJob));
      setShown(PAGE);
      setNow(Date.now());
    } catch {
      setError('Could not load jobs right now. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [submitted, type, level, mode, city]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  // Feed freshness
  const loadStatus = useCallback(async () => {
    const { data } = await getSupabase().rpc('jobs_feed_status');
    const times = ((data ?? []) as { last_success: string | null }[]).map((r) => r.last_success).filter(Boolean) as string[];
    if (times.length) setLastUpdate(times.sort().at(-1)!);
    setNow(Date.now());
  }, []);
  useEffect(() => {
    const t0 = setTimeout(loadStatus, 0);
    const t = setInterval(loadStatus, 60_000);
    return () => { clearTimeout(t0); clearInterval(t); };
  }, [loadStatus]);

  // Realtime: new listings and changes (applicant counts, closures)
  useEffect(() => {
    const sb = getSupabase();
    const channel = sb
      .channel('jobs-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'jobs' }, (payload) => {
        const job = rowToJob(payload.new as JobRow);
        setIncoming((n) => n + 1);
        setLastUpdate(new Date().toISOString());
        if (skillsRef.current.length && (job.level === 'intern' || job.level === 'entry')) {
          const odds = computeOdds(job, skillsRef.current, Date.now(), rolesRef.current);
          if (odds.band === 'strong' && odds.matched.length >= 2) toast(`New match: ${job.title} at ${job.company}`);
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'jobs' }, (payload) => {
        const job = rowToJob(payload.new as JobRow);
        setRows((prev) => prev.map((r) => (r.id === job.id ? job : r)));
        setOpen((o) => (o && o.id === job.id ? job : o));
      })
      .subscribe((status) => setLive(status === 'SUBSCRIBED'));
    return () => { sb.removeChannel(channel); };
  }, []);

  const rowsRef = useRef<JobListing[]>([]);
  useEffect(() => { rowsRef.current = rows; }, [rows]);

  const loadMyApps = useCallback(async () => {
    const { data } = await getSupabase().from('job_applications').select('posting_id,status');
    setMyApps(Object.fromEntries(((data ?? []) as { posting_id: string; status: ApplicationStatus }[]).map((a) => [`offerline:${a.posting_id}`, a.status])));
  }, []);
  useEffect(() => {
    const t = setTimeout(loadMyApps, 0);
    const sb = getSupabase();
    const ch = sb
      .channel('my-applications')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'job_applications' }, (payload) => {
        const row = payload.new as { posting_id: string; status: ApplicationStatus };
        setMyApps((m) => ({ ...m, [`offerline:${row.posting_id}`]: row.status }));
        const job = rowsRef.current.find((j) => j.id === `offerline:${row.posting_id}`);
        toast(`${job?.company ?? 'An employer'} updated your application: ${APPLICATION_STATUS_LABEL[row.status]}`, 'info');
      })
      .subscribe();
    return () => { clearTimeout(t); sb.removeChannel(ch); };
  }, [loadMyApps]);

  // Open a listing from a shared link (/jobs?job=<id>)
  useEffect(() => {
    if (!linkedJob || loading) return;
    const found = rows.find((j) => j.id === linkedJob);
    if (found) {
      const t = setTimeout(() => setOpen(found), 0);
      return () => clearTimeout(t);
    }
    let alive = true;
    getSupabase().from('jobs').select(JOB_COLUMNS).eq('id', linkedJob).maybeSingle().then(({ data }) => {
      if (!alive) return;
      if (data) setOpen(rowToJob(data as unknown as JobRow));
      else toast('That listing is no longer available.', 'info');
    });
    return () => { alive = false; };
  }, [linkedJob, loading, rows]);

  const closeDrawer = () => {
    setOpen(null);
    if (linkedJob) router.replace('/jobs');
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !applying) closeDrawer(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, applying]);

  const scored = useMemo(
    () => rows.map((job) => ({ job, odds: computeOdds(job, state.profile.skills, now, state.profile.preferredRoles) })),
    [rows, state.profile.skills, state.profile.preferredRoles, now],
  );

  const risky = scored.filter((s) => s.job.trustScore < 55 || s.job.trustFlags.some((f) => f.tone === 'bad')).length;
  const visible = useMemo(() => {
    const list = scored.filter((s) => s.job.active && (!hideRisky || (s.job.trustScore >= 55 && !s.job.trustFlags.some((f) => f.tone === 'bad'))));
    const by: Record<SortKey, (a: typeof list[number], b: typeof list[number]) => number> = {
      odds: (a, b) => b.odds.score - a.odds.score || Date.parse(b.job.postedAt) - Date.parse(a.job.postedAt),
      newest: (a, b) => Date.parse(b.job.postedAt) - Date.parse(a.job.postedAt),
      deadline: (a, b) => (a.job.deadline ? Date.parse(a.job.deadline) : Infinity) - (b.job.deadline ? Date.parse(b.job.deadline) : Infinity),
      applicants: (a, b) => (a.job.applicants ?? Infinity) - (b.job.applicants ?? Infinity),
    };
    return [...list].sort(by[sort]);
  }, [scored, hideRisky, sort]);

  const openOdds = open ? computeOdds(open, state.profile.skills, now, state.profile.preferredRoles) : null;

  const withdraw = async (job: JobListing) => {
    if (!window.confirm(`Withdraw your application to ${job.company}? They will no longer see it.`)) return;
    const { error: err } = await getSupabase().from('job_applications').delete().eq('posting_id', job.id.replace(/^offerline:/, ''));
    if (err) return toast('Could not withdraw the application.', 'error');
    setMyApps((m) => {
      const next = { ...m };
      delete next[job.id];
      return next;
    });
    toast('Application withdrawn');
  };

  const applyButton = (job: JobListing, size: 'sm' | 'md') => {
    const cls = size === 'sm' ? 'text-xs py-1.5 px-3' : 'text-sm';
    if (job.applyInApp) {
      const status = myApps[job.id];
      if (status) {
        return (
          <span className="inline-flex items-center gap-2">
            <span className={cn('btn-secondary !opacity-100 text-[#17603C] cursor-default', cls)} aria-live="polite">Applied · {APPLICATION_STATUS_LABEL[status]}</span>
            {size === 'md' && <button className="text-xs text-slate-500 underline underline-offset-2 hover:text-[#B42318]" onClick={() => withdraw(job)}>Withdraw</button>}
          </span>
        );
      }
      return (
        <button className={cn('btn-primary', cls)} disabled={!job.active} onClick={() => setApplying(job)}>
          {size === 'md' ? `Apply on Offerline` : 'Apply'}
        </button>
      );
    }
    return (
      <a href={job.url} target="_blank" rel="noopener noreferrer" className={cn('btn-primary', cls)}>
        {size === 'md' ? `Apply on ${job.verifiedEmployer ? `${job.company} careers` : job.source}` : 'Apply'} <ExternalLink size={16} />
      </a>
    );
  };

  const save = (job: JobListing) => {
    saveJob(job);
    toast(`Saved ${job.company} to Applications`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">Job board</h1>
          <p className="text-slate-400 text-sm mt-1 max-w-2xl">
            Live jobs and internships in India from organisations hiring on Offerline, Unstop and 35 companies&apos; own careers sites. Each listing is checked for scam signs and old reposts, and gets an Odds score for how worth your time it is.
          </p>
        </div>
        <p className="flex items-center gap-2 text-xs text-slate-500" aria-live="polite">
          <Radio size={14} className={cn(live ? 'text-[#17603C]' : 'text-slate-500')} />
          {live ? 'Live' : 'Connecting…'}
          {lastUpdate && <> · checked {timeAgo(lastUpdate, now)}</>}
        </p>
      </div>

      <form className="panel p-4 grid gap-3 md:grid-cols-[1fr_auto]" onSubmit={(e) => { e.preventDefault(); setSubmitted(query.trim()); }}>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <label className="sr-only" htmlFor="job-q">Role, skill or company</label>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input id="job-q" className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Role, skill or company — e.g. react, data analyst, Razorpay" />
          </div>
          <button className="btn-primary" type="submit">Search</button>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="job-type">Type</label>
          <select id="job-type" className="input w-auto" value={type} onChange={(e) => setType(e.target.value as TypeFilter)}>
            <option value="any">Jobs and internships</option>
            <option value="internship">Internships</option>
            <option value="full_time">Full-time jobs</option>
          </select>
          <label className="sr-only" htmlFor="job-level">Experience</label>
          <select id="job-level" className="input w-auto" value={level} onChange={(e) => setLevel(e.target.value as LevelFilter)}>
            <option value="students">Students and freshers</option>
            <option value="any">Any experience</option>
          </select>
          <label className="sr-only" htmlFor="job-mode">Work mode</label>
          <select id="job-mode" className="input w-auto" value={mode} onChange={(e) => setMode(e.target.value as ModeFilter)}>
            <option value="any">Any work mode</option>
            <option value="onsite">On-site</option>
            <option value="hybrid">Hybrid</option>
            <option value="remote">Remote</option>
          </select>
          <label className="sr-only" htmlFor="job-city">City</label>
          <input id="job-city" className="input w-36" list="job-cities" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Any city" />
          <datalist id="job-cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {loading ? 'Loading live listings…' : `${visible.length} open ${visible.length === 1 ? 'listing' : 'listings'}`}
          {!loading && hideRisky && risky > 0 && <> · {risky} high-risk hidden</>}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <input type="checkbox" checked={hideRisky} onChange={(e) => setHideRisky(e.target.checked)} className="accent-[#050505]" />
            Hide high-risk listings
          </label>
          <label className="sr-only" htmlFor="job-sort">Sort</label>
          <select id="job-sort" className="input w-auto py-1.5 text-xs" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="odds">Best odds first</option>
            <option value="newest">Newest first</option>
            <option value="deadline">Closing soonest</option>
            <option value="applicants">Fewest applicants</option>
          </select>
        </div>
      </div>

      {incoming > 0 && !loading && (
        <button onClick={load} className="w-full panel px-4 py-2.5 text-sm font-medium text-[#050505] flex items-center justify-center gap-2 hover:border-[#C9BFAE] animate-pop">
          <ArrowUp size={16} /> {incoming} new {incoming === 1 ? 'listing' : 'listings'} just came in — show
        </button>
      )}

      {error && (
        <div className="panel p-4 flex items-center gap-3 text-sm text-red-300 border-red-500/30" role="alert">
          <AlertCircle size={16} /> {error}
          <button className="btn-secondary text-xs py-1 px-3 ml-auto" onClick={load}>Retry</button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="panel p-5">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-lg skeleton" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 skeleton rounded w-1/3" />
                  <div className="h-3 skeleton rounded w-1/4" />
                  <div className="h-3 skeleton rounded w-2/3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : !error && visible.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<Search size={34} />}
            title="No open listings match"
            description="Try a broader term like “developer”, clear the city, or switch to Any experience."
          />
        </div>
      ) : (
        <ul className="grid gap-3">
          {visible.slice(0, shown).map(({ job, odds }) => {
            const saved = isJobSaved(job.id);
            const trust = trustBand(job.trustScore);
            const close = closesIn(job.deadline, now);
            const isNew = now - Date.parse(job.postedAt) < 24 * 3_600_000;
            return (
              <li key={job.id} className="panel p-5 hover:border-[#C9BFAE] transition-colors">
                <div className="flex gap-4">
                  <CompanyAvatar job={job} />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button onClick={() => setOpen(job)} className="text-left text-[15px] font-semibold text-[#050505] hover:underline underline-offset-2">
                          {job.title}
                        </button>
                        <p className="text-sm text-slate-400 flex flex-wrap items-center gap-x-2">
                          {job.company}
                          {job.source === 'Offerline' ? (
                            <span className={cn('inline-flex items-center gap-1 text-xs', job.verifiedEmployer ? 'text-[#17603C]' : 'text-slate-500')}>
                              {job.verifiedEmployer && <BadgeCheck size={14} />} Hiring on Offerline{job.verifiedEmployer ? ' · Verified' : ''}
                            </span>
                          ) : job.verifiedEmployer && (
                            <span className="inline-flex items-center gap-1 text-xs text-[#17603C]"><BadgeCheck size={14} /> Employer site</span>
                          )}
                          {isNew && <span className="text-xs font-medium text-[#050505]">New</span>}
                        </p>
                      </div>
                      <button onClick={() => setOpen(job)} aria-label={`Odds ${odds.score}, ${odds.bandLabel}. Open details`}>
                        <OddsPill odds={odds} />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><MapPin size={14} /> {job.location}</span>
                      <span>{EMPLOYMENT_LABEL[job.employmentType]}</span>
                      {job.salary && <span className="text-slate-300 font-medium">{job.salary}</span>}
                      {job.applicants != null && <span className="flex items-center gap-1"><Users size={14} /> {job.applicants.toLocaleString('en-IN')} applied</span>}
                      {close && <span className="flex items-center gap-1"><CalendarClock size={14} /> {close}</span>}
                      <span className="flex items-center gap-1"><Clock size={14} /> {timeAgo(job.postedAt, now)}</span>
                    </div>
                    {trust.tone !== 'good' && (
                      <p className={cn('mt-2 text-xs flex items-center gap-1.5', FLAG_TONE[trust.tone])}>
                        <ShieldAlert size={14} /> {trust.label}: {job.trustFlags.find((f) => f.tone === 'bad' || f.tone === 'warn')?.label}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      {odds.matched.slice(0, 4).map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded text-[11px] bg-[#1F7A4D]/10 text-[#17603C] border border-[#1F7A4D]/25">{s}</span>
                      ))}
                      <div className="ml-auto flex gap-2">
                        <button onClick={() => save(job)} disabled={saved} className={cn('btn-secondary text-xs py-1.5 px-3', saved && '!opacity-100 text-[#17603C]')}>
                          {saved ? <><BookmarkCheck size={16} /> Saved</> : <><Bookmark size={16} /> Save</>}
                        </button>
                        {applyButton(job, 'sm')}
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!loading && visible.length > shown && (
        <button className="btn-secondary w-full" onClick={() => setShown((s) => s + PAGE)}>
          Show {Math.min(PAGE, visible.length - shown)} more
        </button>
      )}


      {open && openOdds && (
        <>
          <div className="drawer-overlay" onClick={closeDrawer} />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label={open.title}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <CompanyAvatar job={open} />
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-[#050505]">{open.title}</h2>
                  <p className="text-sm text-slate-400">{open.company} · {open.location}</p>
                </div>
              </div>
              <button onClick={closeDrawer} className="p-2 text-slate-400 hover:text-[#050505]" aria-label="Close" autoFocus><X size={18} /></button>
            </div>

            {!open.active && <p className="mb-4 text-sm text-[#B42318]">This listing has just closed.</p>}

            <div className="flex flex-wrap gap-2 mb-5">
              {applyButton(open, 'md')}
              <button onClick={() => save(open)} disabled={isJobSaved(open.id)} className="btn-secondary text-sm">
                {isJobSaved(open.id) ? <><BookmarkCheck size={16} /> In your applications</> : <><Bookmark size={16} /> Save to applications</>}
              </button>
              <Link
                href={`/resume?jd=${encodeURIComponent(open.id)}`}
                onClick={() => sessionStorage.setItem('offerline_jd', JSON.stringify({ id: open.id, title: open.title, company: open.company, text: `${open.title}\n${open.tags.join(', ')}\n${open.excerpt}` }))}
                className="btn-secondary text-sm"
              >
                Match my resume
              </Link>
            </div>

            <section className="rounded-xl border border-[#D6CDBE] bg-[#FBF9F5] p-4 mb-5" aria-label="Offerline Odds">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div>
                  <p className="text-sm font-semibold text-[#050505]">Offerline Odds</p>
                  <p className="text-xs text-slate-500">How worth your application this listing is.</p>
                </div>
                <OddsPill odds={openOdds} />
              </div>
              <div className="space-y-3">
                {openOdds.parts.map((p) => (
                  <div key={p.key}>
                    <ScoreBar label={p.label} value={p.score} />
                    <p className="text-xs text-slate-500 mt-1">{p.note}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="mb-5" aria-label="Trust check">
              <p className="input-label flex items-center gap-1.5">
                {trustBand(open.trustScore).tone === 'good' ? <ShieldCheck size={14} className="text-[#17603C]" /> : <ShieldAlert size={14} className={FLAG_TONE[trustBand(open.trustScore).tone]} />}
                Trust check · {trustBand(open.trustScore).label}
              </p>
              {open.trustFlags.length === 0 ? (
                <p className="text-sm text-slate-400">No fee requests, WhatsApp-only contact, personal-email recruiters, ID requests or easy-money claims found.</p>
              ) : (
                <ul className="space-y-1.5">
                  {open.trustFlags.map((f) => (
                    <li key={f.code} className={cn('text-sm', FLAG_TONE[f.tone])}>{f.label}</li>
                  ))}
                </ul>
              )}
            </section>

            {state.profile.skills.length > 0 && (openOdds.matched.length > 0 || openOdds.missing.length > 0) && (
              <section className="mb-5" aria-label="Skills">
                <p className="input-label">Skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {openOdds.matched.map((s) => <span key={s} className="px-2 py-0.5 rounded text-xs bg-[#1F7A4D]/10 text-[#17603C] border border-[#1F7A4D]/25">{s}</span>)}
                  {openOdds.missing.map((s) => <span key={s} className="px-2 py-0.5 rounded text-xs bg-[#E2DACD] text-slate-400 border border-[#C9BFAE]">{s}</span>)}
                </div>
                {openOdds.missing.length > 0 && <p className="text-xs text-slate-500 mt-1.5">Grey skills are in the post but not on your profile.</p>}
              </section>
            )}

            <dl className="grid grid-cols-2 gap-3 text-sm mb-5">
              <div><dt className="text-xs text-slate-500">Type</dt><dd className="text-[#050505]">{EMPLOYMENT_LABEL[open.employmentType]} · {WORK_MODE_LABEL[open.workMode]}</dd></div>
              <div><dt className="text-xs text-slate-500">Level</dt><dd className="text-[#050505]">{LEVEL_LABEL[open.level]}</dd></div>
              <div><dt className="text-xs text-slate-500">Pay</dt><dd className="text-[#050505]">{open.salary ?? 'Not disclosed'}</dd></div>
              <div><dt className="text-xs text-slate-500">Deadline</dt><dd className="text-[#050505]">{open.deadline ? new Date(open.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not stated'}</dd></div>
              {open.eligibility.length > 0 && <div className="col-span-2"><dt className="text-xs text-slate-500">Open to</dt><dd className="text-[#050505]">{open.eligibility.join(', ')}</dd></div>}
            </dl>

            {open.excerpt && <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line break-words">{open.excerpt}</p>}

            <p className="text-xs text-slate-500 mt-6">
              {open.source === 'Offerline' ? `Posted on Offerline by ${open.company}.` : open.verifiedEmployer ? `From ${open.company}'s careers site.` : `From ${open.source}.`} Posted {timeAgo(open.postedAt, now)}. Never pay a fee or share ID documents to get a job.
            </p>
          </aside>
        </>
      )}

      {applying && (
        <ApplyModal
          job={applying}
          profile={state.profile}
          onClose={() => setApplying(null)}
          onApplied={() => {
            saveJob(applying, { applied: true });
            setMyApps((m) => ({ ...m, [applying.id]: 'new' }));
            setApplying(null);
          }}
        />
      )}
    </div>
  );
}
