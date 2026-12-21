'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ExternalLink, Bookmark, BookmarkCheck, RefreshCw, MapPin, Clock, X, AlertCircle } from 'lucide-react';
import { useApp } from '@/lib/context';
import { EmptyState, toast } from '@/components/ui';
import { cn, getInitials, companyColor } from '@/lib/utils';
import { findUserSkill, extractSkillsFromText } from '@/lib/skills';
import type { JobListing } from '@/lib/types';

interface JobsResponse {
  jobs: JobListing[];
  sources: Record<string, { ok: boolean; count: number; disabled?: boolean }>;
  fetchedAt: string;
}

const SOURCE_SITES: Record<JobListing['source'], string> = {
  Himalayas: 'https://himalayas.app',
  Jobicy: 'https://jobicy.com',
  Adzuna: 'https://www.adzuna.in',
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d}d ago` : `${Math.floor(d / 30)}mo ago`;
}

function CompanyAvatar({ job }: { job: JobListing }) {
  const [failed, setFailed] = useState(false);
  if (job.companyLogo && !failed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={job.companyLogo} alt={`${job.company} logo`} className="w-10 h-10 rounded-lg object-contain bg-white flex-shrink-0" onError={() => setFailed(true)} loading="lazy" />;
  }
  return (
    <span className="w-10 h-10 rounded-lg flex items-center justify-center text-xs font-semibold text-[#050505] flex-shrink-0" style={{ backgroundColor: companyColor(job.company) }}>
      {getInitials(job.company)}
    </span>
  );
}

export default function JobsPage() {
  const { state, saveJob, isJobSaved } = useApp();
  const defaultQuery = state.profile.preferredRoles[0]?.replace(/ \/.*$/, '') || 'software engineer';
  const [query, setQuery] = useState(defaultQuery);
  const [submitted, setSubmitted] = useState(defaultQuery);
  const [level, setLevel] = useState<'entry' | 'any'>('entry');
  const [type, setType] = useState<'any' | 'intern' | 'full-time'>('any');
  const [data, setData] = useState<JobsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<JobListing | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const p = new URLSearchParams({ q: submitted, level, type });
      const res = await fetch(`/api/jobs?${p}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData(await res.json());
    } catch {
      setError('Could not load jobs right now. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [submitted, level, type]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const skillMatch = useCallback((job: JobListing) => {
    const text = `${job.title} ${job.tags.join(' ')} ${job.description || job.excerpt}`;
    const found = extractSkillsFromText(text);
    const names = found.map(f => findUserSkill(state.profile.skills, f)?.name).filter((n): n is string => Boolean(n));
    return [...new Set(names)];
  }, [state.profile.skills]);

  const jobs = data?.jobs || [];
  const sourcesSummary = useMemo(() => {
    if (!data) return '';
    return Object.entries(data.sources)
      .filter(([, s]) => !s.disabled)
      .map(([k, s]) => `${k[0].toUpperCase()}${k.slice(1)} ${s.ok ? s.count : 'unavailable'}`)
      .join(' · ');
  }, [data]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">Job board</h1>
          <p className="text-slate-400 text-sm mt-1">Live openings you can apply to from India, refreshed hourly. Save one to add it to your applications.</p>
        </div>
      </div>

      <form
        className="panel p-4 flex flex-wrap items-end gap-3"
        onSubmit={e => { e.preventDefault(); setSubmitted(query.trim()); }}
      >
        <div className="flex-1 min-w-[220px]">
          <label className="input-label" htmlFor="job-q">Role or skill</label>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input id="job-q" className="input pl-9" value={query} onChange={e => setQuery(e.target.value)} placeholder="e.g. backend, react, data analyst" />
          </div>
        </div>
        <div>
          <label className="input-label" htmlFor="job-level">Experience</label>
          <select id="job-level" className="input" value={level} onChange={e => setLevel(e.target.value as 'entry' | 'any')}>
            <option value="entry">Entry level</option>
            <option value="any">Any level</option>
          </select>
        </div>
        <div>
          <label className="input-label" htmlFor="job-type">Type</label>
          <select id="job-type" className="input" value={type} onChange={e => setType(e.target.value as typeof type)}>
            <option value="any">All</option>
            <option value="intern">Internship</option>
            <option value="full-time">Full-time</option>
          </select>
        </div>
        <button className="btn-primary" type="submit"><Search size={16} /> Search</button>
        <button className="btn-secondary" type="button" onClick={load} aria-label="Refresh"><RefreshCw size={16} className={cn(loading && 'animate-spin')} /></button>
      </form>

      {data && !loading && (
        <p className="text-xs text-slate-500">
          {jobs.length} openings · {sourcesSummary}
        </p>
      )}

      {error && (
        <div className="panel p-4 flex items-center gap-3 text-sm text-red-300 border-red-500/30">
          <AlertCircle size={16} /> {error}
          <button className="btn-secondary text-xs py-1 px-3 ml-auto" onClick={load}>Retry</button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="panel p-5 animate-pulse">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#E2DACD]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-[#E2DACD] rounded w-1/3" />
                  <div className="h-3 bg-[#E2DACD] rounded w-1/4" />
                  <div className="h-3 bg-[#E2DACD] rounded w-2/3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : !error && jobs.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<Search size={34} />}
            title="No openings match"
            description="Try a broader term like “engineer” or “developer”, or switch Experience to Any level."
          />
        </div>
      ) : (
        <ul className="grid gap-3">
          {jobs.map(job => {
            const saved = isJobSaved(job.id);
            const matched = skillMatch(job);
            return (
              <li key={job.id} className="panel p-5 hover:border-[#C9BFAE] transition-colors">
                <div className="flex gap-4">
                  <CompanyAvatar job={job} />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button onClick={() => setOpen(job)} className="text-left text-[15px] font-semibold text-[#050505] hover:text-[#050505]">
                          {job.title}
                        </button>
                        <p className="text-sm text-slate-400">{job.company}</p>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => { saveJob(job); toast(`Saved ${job.company} to Applications`); }}
                          disabled={saved}
                          className={cn('btn-secondary text-xs py-1.5 px-3', saved && '!opacity-100 text-[#17603C]')}
                        >
                          {saved ? <><BookmarkCheck size={16} /> Saved</> : <><Bookmark size={16} /> Save</>}
                        </button>
                        <a href={job.url} target="_blank" rel="noopener noreferrer" className="btn-primary text-xs py-1.5 px-3">
                          Apply <ExternalLink size={16} />
                        </a>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><MapPin size={14} /> {job.location}</span>
                      <span>{job.employmentType}</span>
                      {job.seniority && <span>{job.seniority}</span>}
                      {job.salary && <span className="text-slate-300">{job.salary}</span>}
                      <span className="flex items-center gap-1"><Clock size={14} /> {timeAgo(job.postedAt)}</span>
                    </div>
                    <p className="text-sm text-slate-400 mt-2 line-clamp-2">{job.excerpt}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-3">
                      {matched.slice(0, 5).map(s => (
                        <span key={s} className="px-2 py-0.5 rounded text-[11px] bg-[#1F7A4D]/10 text-[#17603C] border border-[#1F7A4D]/25">{s}</span>
                      ))}
                      {job.tags.slice(0, 4).map(t => (
                        <span key={t} className="px-2 py-0.5 rounded text-[11px] bg-[#E2DACD] text-slate-400 border border-[#C9BFAE]">{t}</span>
                      ))}
                      <a href={job.sourceUrl.startsWith('http') ? job.sourceUrl : SOURCE_SITES[job.source]} target="_blank" rel="noopener noreferrer" className="ml-auto text-[11px] text-slate-500 hover:text-slate-300">
                        via {job.source}
                      </a>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {open && (
        <>
          <div className="drawer-overlay" onClick={() => setOpen(null)} />
          <aside className="drawer" role="dialog" aria-label={open.title}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <CompanyAvatar job={open} />
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-[#050505]">{open.title}</h2>
                  <p className="text-sm text-slate-400">{open.company} · {open.location}</p>
                </div>
              </div>
              <button onClick={() => setOpen(null)} className="p-2 text-slate-400 hover:text-[#050505]" aria-label="Close"><X size={18} /></button>
            </div>
            <div className="flex flex-wrap gap-2 mb-5">
              <a href={open.url} target="_blank" rel="noopener noreferrer" className="btn-primary text-sm">Apply on {open.source === 'Adzuna' ? 'employer site' : open.source} <ExternalLink size={16} /></a>
              <button onClick={() => { saveJob(open); toast(`Saved ${open.company} to Applications`); }} disabled={isJobSaved(open.id)} className="btn-secondary text-sm">
                {isJobSaved(open.id) ? <><BookmarkCheck size={16} /> In your applications</> : <><Bookmark size={16} /> Save to applications</>}
              </button>
              <Link href={`/resume?jd=${encodeURIComponent(open.id)}`} onClick={() => sessionStorage.setItem('offerline_jd', JSON.stringify({ id: open.id, title: open.title, company: open.company, text: open.description || open.excerpt }))} className="btn-secondary text-sm">
                Match my resume
              </Link>
            </div>
            {open.salary && <p className="text-sm text-slate-300 mb-4">Pay: {open.salary}</p>}
            {state.profile.skills.length > 0 && (
              <div className="mb-5">
                <p className="input-label">Your skills mentioned</p>
                <div className="flex flex-wrap gap-1.5">
                  {skillMatch(open).length === 0
                    ? <span className="text-xs text-slate-500">None of your listed skills appear in this post.</span>
                    : skillMatch(open).map(s => <span key={s} className="px-2 py-0.5 rounded text-xs bg-[#1F7A4D]/10 text-[#17603C] border border-[#1F7A4D]/25">{s}</span>)}
                </div>
              </div>
            )}
            <div className="text-sm text-slate-300 leading-relaxed whitespace-pre-line break-words">
              {open.description || open.excerpt}
            </div>
            <p className="text-xs text-slate-500 mt-6">
              Listing from <a className="underline" href={SOURCE_SITES[open.source]} target="_blank" rel="noopener noreferrer">{open.source}</a>. Always confirm details on the employer&apos;s page before applying.
            </p>
          </aside>
        </>
      )}
    </div>
  );
}
