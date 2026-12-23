'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Crosshair, Plus, Loader2, CalendarClock, BellRing, X } from 'lucide-react';
import { useApp } from '@/lib/context';
import { EmptyState, SectionHeader, toast } from '@/components/ui';
import { postAi } from '@/lib/use-ai';
import { useOpenings } from '@/lib/use-openings';
import { generateId } from '@/lib/storage';
import { addDays, buildPlan, daysBetween, forecast, formatDate, STATUS_LABEL, STATUS_TONE, thisWeekTasks, todayIST } from '@/lib/targets';
import type { RoleResearch, Target } from '@/lib/types';
import { cn } from '@/lib/utils';


function AddTarget({ onClose }: { onClose: () => void }) {
  const { state, addTarget } = useApp();
  const router = useRouter();
  const today = todayIST();
  const [company, setCompany] = useState('');
  const [role, setRole] = useState(state.profile.preferredRoles[0] ?? '');
  const [deadline, setDeadline] = useState(addDays(today, 60));
  const [hours, setHours] = useState('8');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = Number(hours);
    if (company.trim().length < 2) return setError('Enter the company you’re targeting.');
    if (role.trim().length < 2) return setError('Enter the role, for example “Backend Developer Intern”.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || deadline < addDays(today, 7)) return setError('Pick a deadline at least a week from today.');
    if (deadline > addDays(today, 548)) return setError('Pick a deadline within 18 months.');
    if (!Number.isFinite(h) || h < 2 || h > 40) return setError('Hours per week must be between 2 and 40.');
    setError('');
    setLoading(true);
    try {
      const { research, notice } = await postAi<{ research: RoleResearch; notice: string | null }>('/api/targets/research', { company: company.trim(), role: role.trim() });
      const id = generateId();
      const base = { id, deadline, hoursPerWeek: h, research };
      const target: Target = {
        ...base,
        company: research.company,
        role: research.role,
        createdAt: new Date().toISOString(),
        planStart: today,
        tasks: buildPlan(base, state.profile, today),
        seenOpeningIds: research.openings.map((o) => o.id),
      };
      addTarget(target);
      if (notice) toast(notice, 'info');
      router.push(`/targets/plan?id=${encodeURIComponent(id)}`);
    } catch (err) {
      setError((err as Error).message || 'Research failed. Try again.');
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="panel p-6 space-y-4" noValidate aria-labelledby="add-target-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="add-target-title" className="text-base font-semibold text-[#050505]">Add a target</h2>
          <p className="text-sm text-slate-400 mt-0.5">The company and role you want, even if it isn’t hiring yet.</p>
        </div>
        <button type="button" onClick={onClose} className="p-2 text-slate-400 hover:text-[#050505]" aria-label="Close"><X size={18} /></button>
      </div>
      {error && <p role="alert" className="text-sm text-red-400 bg-[#FBEAE8] border border-red-500/25 rounded-md px-3 py-2">{error}</p>}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="input-label" htmlFor="t-company">Company</label>
          <input id="t-company" className="input" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Razorpay" maxLength={80} autoFocus disabled={loading} />
        </div>
        <div>
          <label className="input-label" htmlFor="t-role">Role</label>
          <input id="t-role" className="input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Backend Developer Intern" maxLength={80} list="t-roles" disabled={loading} />
          <datalist id="t-roles">{state.profile.preferredRoles.map((r) => <option key={r} value={r} />)}</datalist>
        </div>
        <div>
          <label className="input-label" htmlFor="t-deadline">Be ready by</label>
          <input id="t-deadline" type="date" className="input" min={addDays(today, 7)} max={addDays(today, 548)} value={deadline} onChange={(e) => setDeadline(e.target.value)} disabled={loading} />
          <p className="text-xs text-slate-500 mt-1">When applications or your campus drive usually open.</p>
        </div>
        <div>
          <label className="input-label" htmlFor="t-hours">Hours you can give each week</label>
          <input id="t-hours" type="number" min={2} max={40} className="input" value={hours} onChange={(e) => setHours(e.target.value)} disabled={loading} />
        </div>
      </div>
      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? <><Loader2 size={16} className="animate-spin" /> Researching {company.trim() || 'the role'}…</> : <>Build my plan</>}
      </button>
      {loading && <p className="text-xs text-slate-500" aria-live="polite">Checking live openings, the company’s careers pages and interview reports. This takes up to a minute the first time anyone targets this role.</p>}
    </form>
  );
}

export default function TargetsPage() {
  const { state } = useApp();
  const [adding, setAdding] = useState(state.targets.length === 0);
  const today = todayIST();
  const { fresh } = useOpenings(state.targets);
  const rows = useMemo(() => state.targets.map((t) => ({ t, f: forecast(t, state.profile, today), week: thisWeekTasks(t, today).length })), [state.targets, state.profile, today]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Targets"
        subtitle="Pick the company and role you want. Offerline finds what it takes, checks if you’re eligible, plans your weeks up to your deadline and tells you honestly if you’ll be ready."
        action={!adding ? <button className="btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Add target</button> : undefined}
      />

      {adding && <AddTarget onClose={() => setAdding(false)} />}

      {rows.length === 0 && !adding ? (
        <div className="panel">
          <EmptyState icon={<Crosshair size={34} />} title="No targets yet" description="Add the role you want, for example Razorpay Backend Developer Intern, and get a week-by-week plan to be ready for it."
            action={<button className="btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Add target</button>} />
        </div>
      ) : (
        <ul className="grid md:grid-cols-2 gap-4">
          {rows.map(({ t, f, week }) => {
            const days = daysBetween(today, t.deadline);
            const newOpenings = fresh[t.id]?.length ?? 0;
            return (
              <li key={t.id}>
                <Link href={`/targets/plan?id=${encodeURIComponent(t.id)}`} className="panel p-5 block hover:border-[#C9BFAE] transition-colors h-full">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">{t.company}</p>
                      <h2 className="text-[15px] font-semibold text-[#050505] truncate">{t.role}</h2>
                    </div>
                    <span className={cn('text-xs px-2 py-0.5 rounded border whitespace-nowrap', STATUS_TONE[f.status])}>{STATUS_LABEL[f.status]}</span>
                  </div>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                      <span>Ready now: <strong className="text-[#050505] tabular-nums">{f.readinessNow}%</strong></span>
                      <span>By deadline: <strong className="text-[#050505] tabular-nums">{f.projected}%</strong></span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E2DACD] overflow-hidden relative" role="img" aria-label={`${f.readinessNow}% ready now, ${f.projected}% projected by the deadline`}>
                      <div className="absolute inset-y-0 left-0 bg-[#050505]/25" style={{ width: `${f.projected}%` }} />
                      <div className="absolute inset-y-0 left-0 bg-[#050505]" style={{ width: `${f.readinessNow}%` }} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><CalendarClock size={14} /> {days >= 0 ? `${days} days left · ${formatDate(t.deadline)}` : `Deadline passed ${formatDate(t.deadline)}`}</span>
                    {week > 0 && f.status !== 'done' && <span>{week} task{week === 1 ? '' : 's'} this week</span>}
                    {newOpenings > 0 && <span className="flex items-center gap-1 text-[#17603C] font-medium"><BellRing size={14} /> {newOpenings} new opening{newOpenings === 1 ? '' : 's'}</span>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
