'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft, BellRing, CheckCircle2, Circle, CalendarClock, Copy, ExternalLink, Loader2, RefreshCw, Trash2,
  ShieldCheck, ShieldAlert, HelpCircle, Mic, ChevronDown,
} from 'lucide-react';
import { useApp } from '@/lib/context';
import { Modal, toast } from '@/components/ui';
import { postAi } from '@/lib/use-ai';
import { useOpenings } from '@/lib/use-openings';
import {
  SOURCE_LABEL, STATUS_LABEL, STATUS_TONE, addDays, buildPlan, checkEligibility, daysBetween, forecast, formatDate,
  replan, skillGap, thisWeekTasks, todayIST,
} from '@/lib/targets';
import type { RoleResearch, SourceKind, Target, TargetTask } from '@/lib/types';
import { cn } from '@/lib/utils';

const KIND_TONE: Record<SourceKind, string> = {
  posting: 'text-[#17603C] border-[#1F7A4D]/30 bg-[#1F7A4D]/10',
  company: 'text-[#17603C] border-[#1F7A4D]/30 bg-[#1F7A4D]/10',
  reported: 'text-[#8A5A00] border-[#B87A0A]/30 bg-[#B87A0A]/10',
  typical: 'text-slate-400 border-[#C9BFAE] bg-[#E2DACD]',
};

function Source({ kind }: { kind: SourceKind }) {
  return <span className={cn('inline-block text-[11px] px-1.5 py-0.5 rounded border whitespace-nowrap', KIND_TONE[kind])}>{SOURCE_LABEL[kind]}</span>;
}

function TaskRow({ task, onToggle }: { task: TargetTask; onToggle: () => void }) {
  const today = todayIST();
  return (
    <li className="flex items-start gap-3 py-2.5">
      <button onClick={onToggle} role="checkbox" aria-checked={task.done} aria-label={task.done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`} className="mt-0.5 text-[#050505] flex-shrink-0">
        {task.done ? <CheckCircle2 size={20} className="text-[#17603C]" /> : <Circle size={20} className="text-slate-500" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm', task.done ? 'text-slate-500 line-through' : 'text-[#050505]')}>{task.title}</p>
        {task.detail && !task.done && <p className="text-xs text-slate-500 mt-0.5">{task.detail}</p>}
        <p className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-3">
          <span>~{task.minutes >= 60 ? `${Math.round(task.minutes / 6) / 10} h` : `${task.minutes} min`}</span>
          {!task.done && <span className={task.due < today ? 'text-[#B42318]' : undefined}>Due {formatDate(task.due)}</span>}
          {task.rescheduled && !task.done && <span className="text-[#8A5A00]">Moved after a missed week</span>}
          {task.href && !task.done && (
            task.href.startsWith('/')
              ? <Link href={task.href} className="underline underline-offset-2 text-[#050505]">Open</Link>
              : <a href={task.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 text-[#050505]">Open</a>
          )}
        </p>
      </div>
    </li>
  );
}

function PlanView() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get('id') ?? '';
  const { state, updateTarget, deleteTarget } = useApp();
  const target = state.targets.find((t) => t.id === id);
  const today = todayIST();
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openWeeks, setOpenWeeks] = useState<Record<number, boolean>>({});
  const targets = useMemo(() => (target ? [target] : []), [target]);
  const { byTarget } = useOpenings(targets);

  // Missed tasks are spread over the remaining weeks automatically
  useEffect(() => {
    if (!target) return;
    const overdue = target.tasks.filter((t) => !t.done && t.due < today).length;
    if (overdue && today <= target.deadline) {
      updateTarget(target.id, (t) => replan(t, today));
      toast(`Moved ${overdue} missed task${overdue === 1 ? '' : 's'} into the coming weeks.`, 'info');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.id]);

  // Openings shown on this page count as seen
  const openings = target ? (byTarget[target.id] ?? target.research.openings) : [];
  useEffect(() => {
    if (!target) return;
    const unseen = openings.filter((o) => !target.seenOpeningIds.includes(o.id));
    if (unseen.length) {
      toast(`${target.company} has ${unseen.length} new opening${unseen.length === 1 ? '' : 's'} for this role.`);
      updateTarget(target.id, (t) => ({ ...t, seenOpeningIds: [...new Set([...t.seenOpeningIds, ...unseen.map((o) => o.id)])] }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openings.map((o) => o.id).join(','), target?.id]);

  if (!target) {
    return (
      <div className="panel p-10 text-center">
        <p className="text-sm text-slate-400">This target doesn’t exist any more.</p>
        <Link href="/targets" className="btn-secondary mt-4 inline-flex">Back to targets</Link>
      </div>
    );
  }

  const f = forecast(target, state.profile, today);
  const gap = skillGap(target.research, state.profile);
  const eligibility = checkEligibility(target.research, state.profile);
  const week = thisWeekTasks(target, today);
  const weeks = [...new Set(target.tasks.map((t) => t.week))].sort((a, b) => a - b);
  const currentWeek = Math.max(0, Math.floor(daysBetween(target.planStart, today) / 7));
  const r = target.research;

  const toggle = (taskId: string) => updateTarget(target.id, (t) => ({
    ...t,
    tasks: t.tasks.map((x) => (x.id === taskId ? { ...x, done: !x.done, doneAt: x.done ? undefined : new Date().toISOString() } : x)),
  }));

  const refresh = async () => {
    setRefreshing(true);
    try {
      const { research, notice } = await postAi<{ research: RoleResearch; notice: string | null }>('/api/targets/research', { company: target.company, role: target.role });
      updateTarget(target.id, (t) => {
        const doneTitles = new Set(t.tasks.filter((x) => x.done).map((x) => x.title));
        const fresh = buildPlan({ ...t, research }, state.profile, today).map((x) => (doneTitles.has(x.title) ? { ...x, done: true, doneAt: new Date().toISOString() } : x));
        return { ...t, research, planStart: today, tasks: [...t.tasks.filter((x) => x.done && !fresh.some((y) => y.title === x.title)), ...fresh] };
      });
      toast(notice ?? 'Research refreshed and plan updated. Finished tasks were kept.', notice ? 'info' : 'success');
    } catch (e) {
      toast((e as Error).message || 'Could not refresh the research.', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const copyBullet = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Resume line copied. Replace the [brackets] with your real numbers.');
    } catch {
      toast('Copy failed. Select the text and copy it manually.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <Link href="/targets" className="text-sm text-slate-400 hover:text-[#050505] inline-flex items-center gap-1"><ArrowLeft size={16} /> Targets</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-slate-500">{target.company}</p>
          <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">{target.role}</h1>
          <p className="text-sm text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1"><CalendarClock size={16} /> Ready by {formatDate(target.deadline)} · {Math.max(0, f.daysLeft)} days left</span>
            <span>{target.hoursPerWeek} h/week</span>
            <button className="underline underline-offset-2 text-[#050505]" onClick={() => setEditing(true)}>Change</button>
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary text-sm" onClick={refresh} disabled={refreshing}>
            {refreshing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Refresh research
          </button>
          <button className="btn-secondary text-sm text-[#B42318]" onClick={() => setConfirmDelete(true)} aria-label="Delete target"><Trash2 size={16} /></button>
        </div>
      </div>

      {/* Opening status */}
      {openings.length > 0 ? (
        <section className="panel p-5 border-[#1F7A4D]/40" aria-label="Open now">
          <p className="text-sm font-semibold text-[#17603C] flex items-center gap-2"><BellRing size={16} /> Open now</p>
          <ul className="mt-3 space-y-2">
            {openings.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="min-w-0"><strong className="text-[#050505]">{o.title}</strong> <span className="text-slate-500">· {o.location}{o.deadline ? ` · apply by ${formatDate(o.deadline.slice(0, 10))}` : ''}</span></span>
                <a href={o.url} target="_blank" rel="noopener noreferrer" className="btn-primary text-xs py-1.5 px-3">Apply <ExternalLink size={14} /></a>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="panel p-5 text-sm text-slate-300" aria-label="Opening status">
          <p><strong className="text-[#050505]">Not open right now.</strong> Offerline checks Unstop and 35 companies’ careers sites every 10–30 minutes and alerts you here the moment it appears.</p>
          {r.hiringSeason && <p className="mt-2 text-slate-400">Usually opens: {r.hiringSeason.text} <Source kind={r.hiringSeason.kind} /></p>}
        </section>
      )}

      <div className="grid lg:grid-cols-[1.3fr_1fr] gap-5">
        {/* Forecast */}
        <section className="panel p-5" aria-label="Will you be ready?">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#050505]">Will you be ready?</h2>
            <span className={cn('text-xs px-2 py-0.5 rounded border', STATUS_TONE[f.status])}>{STATUS_LABEL[f.status]}</span>
          </div>
          <div className="grid grid-cols-2 gap-4 mt-4">
            <div><p className="text-xs text-slate-500">Ready now</p><p className="text-3xl font-semibold text-[#050505] tabular-nums">{f.readinessNow}%</p></div>
            <div><p className="text-xs text-slate-500">By {formatDate(target.deadline)}</p><p className="text-3xl font-semibold text-[#050505] tabular-nums">{f.projected}%</p></div>
          </div>
          <div className="h-2 rounded-full bg-[#E2DACD] overflow-hidden relative mt-3" aria-hidden>
            <div className="absolute inset-y-0 left-0 bg-[#050505]/25" style={{ width: `${f.projected}%` }} />
            <div className="absolute inset-y-0 left-0 bg-[#050505]" style={{ width: `${f.readinessNow}%` }} />
          </div>
          <p className="text-sm text-slate-300 mt-4">{f.advice}</p>
          <p className="text-xs text-slate-500 mt-2">
            {f.paceBasis === 'actual'
              ? `Based on your pace so far: about ${Math.round(f.paceMinutesPerWeek / 6) / 10} hours of plan work a week.`
              : 'Based on the hours you planned. After your first week it uses your real pace.'}
          </p>
        </section>

        {/* Eligibility */}
        <section className="panel p-5" aria-label="Eligibility">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#050505]">Eligibility</h2>
            <Source kind={r.eligibility.kind} />
          </div>
          {eligibility.length === 0 ? (
            <p className="text-sm text-slate-400 mt-3">No eligibility rules found for this role. Check the posting when it opens.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {eligibility.map((e) => (
                <li key={e.label} className="flex gap-2.5 text-sm">
                  {e.status === 'ok' ? <ShieldCheck size={18} className="text-[#17603C] flex-shrink-0" /> : e.status === 'blocked' ? <ShieldAlert size={18} className="text-[#B42318] flex-shrink-0" /> : <HelpCircle size={18} className="text-[#8A5A00] flex-shrink-0" />}
                  <span><strong className="text-[#050505]">{e.label}</strong><span className="block text-xs text-slate-500">{e.detail}</span></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* This week */}
      <section className="panel p-5" aria-label="This week">
        <h2 className="text-sm font-semibold text-[#050505]">This week</h2>
        {week.length === 0 ? (
          <p className="text-sm text-slate-400 mt-2">{f.status === 'done' ? 'Every task is done.' : 'Nothing left this week. Get ahead with next week’s tasks below.'}</p>
        ) : (
          <ul className="divide-y divide-[#D6CDBE]">{week.map((t) => <TaskRow key={t.id} task={t} onToggle={() => toggle(t.id)} />)}</ul>
        )}
      </section>

      {/* Full plan */}
      <section className="panel p-5" aria-label="Week-by-week plan">
        <h2 className="text-sm font-semibold text-[#050505]">Week-by-week plan</h2>
        <div className="mt-2 divide-y divide-[#D6CDBE]">
          {weeks.map((w) => {
            const tasks = target.tasks.filter((t) => t.week === w);
            const done = tasks.filter((t) => t.done).length;
            const open = openWeeks[w] ?? w === currentWeek;
            const start = addDays(target.planStart, w * 7);
            return (
              <div key={w}>
                <button className="w-full flex items-center justify-between py-3 text-sm" aria-expanded={open} onClick={() => setOpenWeeks((o) => ({ ...o, [w]: !open }))}>
                  <span className="text-left"><strong className="text-[#050505]">Week {w + 1}</strong> <span className="text-slate-500">· {formatDate(start)}{w === currentWeek ? ' · this week' : ''}</span></span>
                  <span className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">{done}/{tasks.length}<ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} /></span>
                </button>
                {open && <ul className="pb-2 divide-y divide-[#E2DACD]">{tasks.map((t) => <TaskRow key={t.id} task={t} onToggle={() => toggle(t.id)} />)}</ul>}
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Skills */}
        <section className="panel p-5" aria-label="Skills">
          <h2 className="text-sm font-semibold text-[#050505]">Skills it needs</h2>
          {r.summary && <p className="text-sm text-slate-400 mt-1">{r.summary}</p>}
          <ul className="mt-3 space-y-2">
            {[...gap.missing, ...gap.have].map((s) => {
              const have = gap.have.includes(s);
              return (
                <li key={s.name} className="flex flex-wrap items-center gap-2 text-sm">
                  {have ? <CheckCircle2 size={16} className="text-[#17603C]" /> : <Circle size={16} className="text-slate-500" />}
                  <span className={have ? 'text-slate-400' : 'text-[#050505] font-medium'}>{s.name}</span>
                  <span className="text-xs text-slate-500">{s.importance === 'must' ? 'Must have' : 'Good to have'}</span>
                  <Source kind={s.kind} />
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-slate-500 mt-3">Ticked skills are on your profile at intermediate level or above. <Link href="/profile" className="underline underline-offset-2">Update skills</Link></p>
        </section>

        {/* Rounds */}
        <section className="panel p-5" aria-label="Interview rounds">
          <h2 className="text-sm font-semibold text-[#050505]">What the rounds look like</h2>
          <ol className="mt-3 space-y-4">
            {r.rounds.map((round, i) => (
              <li key={`${round.name}-${i}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#050505] text-[#ECE6DC] text-xs flex items-center justify-center flex-shrink-0">{i + 1}</span>
                  <strong className="text-sm text-[#050505]">{round.name}</strong>
                  <Source kind={round.kind} />
                </div>
                {round.format && <p className="text-xs text-slate-400 mt-1 ml-8">{round.format}</p>}
                {round.topics.length > 0 && <p className="text-xs text-slate-500 mt-1 ml-8">Topics: {round.topics.join(', ')}</p>}
                {round.sampleQuestions.length > 0 && (
                  <ul className="mt-1.5 ml-8 list-disc pl-4 space-y-0.5">{round.sampleQuestions.map((q) => <li key={q} className="text-xs text-slate-300">{q}</li>)}</ul>
                )}
                <Link href={`/interviews?target=${encodeURIComponent(target.id)}&round=${i}`} className="ml-8 mt-2 inline-flex items-center gap-1 text-xs underline underline-offset-2 text-[#050505]"><Mic size={14} /> Practise this round</Link>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Projects */}
      {r.projects.length > 0 && (
        <section className="panel p-5" aria-label="Projects">
          <h2 className="text-sm font-semibold text-[#050505]">Projects that fill your gaps</h2>
          <p className="text-sm text-slate-400 mt-1">{r.mode === 'live' ? `Built around ${target.company}’s kind of work, so your resume shows exactly what they look for.` : 'A project that shows the core skills for this role. Refresh the research later for ideas specific to this company.'}</p>
          <div className="grid md:grid-cols-2 gap-4 mt-4">
            {r.projects.map((p) => (
              <article key={p.title} className="rounded-lg border border-[#D6CDBE] bg-[#FBF9F5] p-4">
                <h3 className="text-sm font-semibold text-[#050505]">{p.title}</h3>
                <p className="text-xs text-slate-400 mt-1">{p.description}</p>
                {p.skills.length > 0 && <p className="text-xs text-slate-500 mt-2">Uses: {p.skills.join(', ')}</p>}
                <ol className="mt-2 list-decimal pl-4 space-y-0.5">{p.steps.map((s) => <li key={s} className="text-xs text-slate-300">{s}</li>)}</ol>
                {p.resumeBullet && (
                  <div className="mt-3 rounded-md bg-[#E5DED2] p-3">
                    <p className="text-xs text-slate-500 mb-1">Resume line when you finish</p>
                    <p className="text-sm text-[#050505]">{p.resumeBullet}</p>
                    <button className="mt-2 text-xs inline-flex items-center gap-1 underline underline-offset-2" onClick={() => copyBullet(p.resumeBullet)}><Copy size={14} /> Copy</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Sources */}
      <section className="panel p-5 text-sm" aria-label="Sources">
        <h2 className="text-sm font-semibold text-[#050505]">Where this comes from</h2>
        <p className="text-xs text-slate-500 mt-1">
          {r.mode === 'live' ? `Researched ${formatDate(r.researchedAt.slice(0, 10))} from the web.` : 'Live research wasn’t available, so this uses typical requirements for the role.'} AI research can be wrong. Check the company’s own careers page before relying on a detail.
        </p>
        {r.sources.length > 0 && (
          <ul className="mt-3 space-y-1">
            {r.sources.map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-xs underline underline-offset-2 text-[#050505] break-all">{s.title}</a></li>
            ))}
          </ul>
        )}
      </section>

      <EditTarget open={editing} target={target} onClose={() => setEditing(false)} />

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this target?" size="sm">
        <p className="text-sm text-slate-300">Your plan and progress for {target.role} at {target.company} will be removed.</p>
        <div className="flex justify-end gap-2 mt-5">
          <button className="btn-secondary" onClick={() => setConfirmDelete(false)}>Cancel</button>
          <button className="btn-primary bg-[#B42318] border-[#B42318]" onClick={() => { deleteTarget(target.id); router.replace('/targets'); toast('Target deleted'); }}>Delete</button>
        </div>
      </Modal>
    </div>
  );
}

function EditTarget({ open, target, onClose }: { open: boolean; target: Target; onClose: () => void }) {
  const { updateTarget } = useApp();
  const today = todayIST();
  const [deadline, setDeadline] = useState(target.deadline);
  const [hours, setHours] = useState(String(target.hoursPerWeek));
  const [error, setError] = useState('');
  const save = () => {
    const h = Number(hours);
    if (deadline < addDays(today, 7)) return setError('Pick a deadline at least a week from today.');
    if (!Number.isFinite(h) || h < 2 || h > 40) return setError('Hours per week must be between 2 and 40.');
    updateTarget(target.id, (t) => replan({ ...t, deadline, hoursPerWeek: h }, today, true));
    toast('Plan updated for your new deadline and hours.');
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Change deadline or hours" size="sm">
      <div className="space-y-4">
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <div>
          <label className="input-label" htmlFor="e-deadline">Be ready by</label>
          <input id="e-deadline" type="date" className="input" min={addDays(today, 7)} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>
        <div>
          <label className="input-label" htmlFor="e-hours">Hours each week</label>
          <input id="e-hours" type="number" min={2} max={40} className="input" value={hours} onChange={(e) => setHours(e.target.value)} />
        </div>
        <p className="text-xs text-slate-500">Unfinished tasks are spread again across the new timeline. Finished tasks stay done.</p>
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save}>Update plan</button>
        </div>
      </div>
    </Modal>
  );
}

export default function TargetPlanPage() {
  return <Suspense fallback={null}><PlanView /></Suspense>;
}
