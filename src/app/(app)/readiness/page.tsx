'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, XCircle, ExternalLink, Target } from 'lucide-react';
import { useApp } from '@/lib/context';
import { calculateAllRoleScores, simulateImprovement } from '@/lib/readiness';
import { ROLE_PROFILES, MARKET_BENCHMARKS, getRole } from '@/lib/roles';
import { ProgressRing, ScoreBar, SectionHeader } from '@/components/ui';
import { cn, scoreColor } from '@/lib/utils';
import type { PayBenchmark, RoleScore } from '@/lib/types';

function PayTable({ items }: { items: PayBenchmark[] }) {
  return (
    <ul className="divide-y divide-[#D6CDBE]">
      {items.map(b => (
        <li key={b.label} className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-300">{b.label}</p>
            <a href={b.url} target="_blank" rel="noopener noreferrer" className="text-xs text-slate-500 hover:text-slate-300 inline-flex items-center gap-1">
              {b.source}, {b.asOf} <ExternalLink size={14} />
            </a>
          </div>
          <p className="text-sm font-semibold text-[#050505] whitespace-nowrap">{b.value}</p>
        </li>
      ))}
    </ul>
  );
}

function WhatIf({ score }: { score: RoleScore }) {
  const { state } = useApp();
  const role = getRole(score.roleId)!;
  const p = state.profile;

  const options = useMemo(() => {
    const opts: { key: string; label: string; mod: { type: string; value: string | number } }[] = [];
    score.missingSkills.forEach(s => opts.push({ key: `s-${s}`, label: `Learn ${s}`, mod: { type: 'skill', value: s } }));
    if (role.systemDesignRequired && !score.strongSkills.includes('System Design')) opts.push({ key: 'sd', label: 'Learn System Design', mod: { type: 'skill', value: 'System Design' } });
    role.niceToHave.slice(0, 2).forEach(s => opts.push({ key: `n-${s}`, label: `Learn ${s}`, mod: { type: 'skill', value: s } }));
    if (p.dsaSolved < role.dsaRequired) opts.push({ key: 'dsa50', label: `Solve 50 more DSA problems`, mod: { type: 'dsa', value: p.dsaSolved + 50 } });
    opts.push({ key: 'dsa-target', label: `Reach ${Math.max(role.dsaRequired, p.dsaSolved + 1)} DSA problems`, mod: { type: 'dsa', value: Math.max(role.dsaRequired, p.dsaSolved + 1) } });
    opts.push({ key: 'proj', label: 'Build one more project', mod: { type: 'project', value: 1 } });
    opts.push({ key: 'intern', label: 'Complete an internship', mod: { type: 'internship', value: 1 } });
    if (p.cgpa > 0 && p.cgpa < 9) opts.push({ key: 'cgpa', label: `Raise CGPA to ${Math.min(10, Math.round((p.cgpa + 0.5) * 10) / 10)}`, mod: { type: 'cgpa', value: Math.min(10, p.cgpa + 0.5) } });
    return opts;
  }, [score, role, p.dsaSolved, p.cgpa]);

  const [selected, setSelected] = useState<string[]>([]);

  const simulated = useMemo(() => {
    if (selected.length === 0) return score.score;
    // Apply each chosen change in turn
    let profile = { ...p };
    for (const key of selected) {
      const o = options.find(x => x.key === key);
      if (!o) continue;
      const m = o.mod;
      if (m.type === 'skill') profile = { ...profile, skills: [...profile.skills.filter(s => s.name.toLowerCase() !== String(m.value).toLowerCase()), { id: `sim-${key}`, name: String(m.value), category: 'other', level: 'intermediate' }] };
      if (m.type === 'dsa') profile = { ...profile, dsaSolved: Math.max(profile.dsaSolved, Number(m.value)) };
      if (m.type === 'project') profile = { ...profile, projects: profile.projects + 1 };
      if (m.type === 'internship') profile = { ...profile, internships: profile.internships + 1 };
      if (m.type === 'cgpa') profile = { ...profile, cgpa: Number(m.value) };
    }
    return simulateImprovement(profile, { type: 'none', value: 0 }, role);
  }, [selected, options, p, role, score.score]);

  const diff = simulated - score.score;

  return (
    <div className="panel p-5">
      <h3 className="text-sm font-semibold text-[#050505] mb-1">What if…</h3>
      <p className="text-xs text-slate-500 mb-4">Pick changes to see how they move your score. Your profile isn&apos;t changed.</p>
      <div className="flex flex-wrap gap-2 mb-5">
        {options.map(o => {
          const on = selected.includes(o.key);
          return (
            <button key={o.key} onClick={() => setSelected(s => (on ? s.filter(x => x !== o.key) : [...s, o.key]))}
              className={cn('px-3 py-1.5 rounded-md text-sm border transition-colors', on ? 'border-[#050505] bg-[#050505]/15 text-[#050505]' : 'border-[#C9BFAE] text-slate-400 hover:text-[#050505]')}
              aria-pressed={on}>
              {o.label}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-center gap-6 p-4 bg-[#E5DED2] border border-[#D6CDBE] rounded-lg">
        <div className="text-center"><p className="text-xs text-slate-500 mb-1">Now</p><p className={cn('text-3xl font-semibold tabular-nums', scoreColor(score.score))}>{score.score}</p></div>
        <ArrowRight className={diff > 0 ? 'text-green-400' : 'text-slate-600'} />
        <div className="text-center"><p className="text-xs text-slate-500 mb-1">After</p><p className={cn('text-3xl font-semibold tabular-nums', scoreColor(simulated))}>{simulated}</p></div>
        {diff !== 0 && <span className={cn('text-sm font-semibold', diff > 0 ? 'text-green-400' : 'text-red-400')}>{diff > 0 ? '+' : ''}{diff}</span>}
      </div>
    </div>
  );
}

function RoleDetail({ score, onBack }: { score: RoleScore; onBack: () => void }) {
  const role = getRole(score.roleId)!;
  return (
    <div className="space-y-5">
      <button onClick={onBack} className="text-sm text-slate-400 hover:text-[#050505] flex items-center gap-1"><ArrowLeft size={16} /> All roles</button>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <div className="panel p-6">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="text-xl font-semibold text-[#050505]">{role.title}</h2>
                <p className="text-sm text-slate-400">{role.description}</p>
              </div>
              <ProgressRing value={score.score} size={96} strokeWidth={7} />
            </div>
            <div className="space-y-3">
              {score.breakdown.map(b => <ScoreBar key={b.category} label={`${b.category} · weight ${b.weight}%`} value={b.score} />)}
            </div>
          </div>

          <div className="panel p-5 grid sm:grid-cols-2 gap-5">
            <div>
              <p className="input-label">Strong</p>
              {score.strongSkills.length ? score.strongSkills.map(s => <p key={s} className="text-sm text-slate-300 flex items-center gap-2 mb-1"><CheckCircle2 size={16} className="text-green-400" />{s}</p>)
                : <p className="text-sm text-slate-500">No required skill at advanced level yet.</p>}
            </div>
            <div>
              <p className="input-label">Missing required skills</p>
              {score.missingSkills.length ? score.missingSkills.map(s => <p key={s} className="text-sm text-slate-300 flex items-center gap-2 mb-1"><XCircle size={16} className="text-red-400" />{s}</p>)
                : <p className="text-sm text-green-400">All required skills are on your profile.</p>}
            </div>
          </div>

          <WhatIf score={score} />
        </div>

        <div className="space-y-5">
          <div className="panel p-5">
            <h3 className="text-sm font-semibold text-[#050505] mb-3">What to do next</h3>
            {score.recommendations.length ? (
              <ol className="space-y-2">
                {score.recommendations.map((r, i) => (
                  <li key={i} className="flex gap-2 text-sm text-slate-300"><span className="text-[#050505] font-semibold">{i + 1}.</span>{r}</li>
                ))}
              </ol>
            ) : <p className="text-sm text-slate-500">You meet the guidance for this role. Focus on applications and mock interviews.</p>}
            <div className="flex flex-wrap gap-2 mt-4">
              <Link href="/practice" className="btn-secondary text-xs py-1.5 px-3">Question bank</Link>
              <Link href="/targets" className="btn-secondary text-xs py-1.5 px-3">Target a {role.title} role</Link>
            </div>
          </div>
          <div className="panel p-5">
            <h3 className="text-sm font-semibold text-[#050505] mb-1">Published fresher pay</h3>
            <p className="text-xs text-slate-500 mb-4">Self-reported and survey data; ranges vary by company tier and city.</p>
            <PayTable items={role.payBenchmarks} />
          </div>
          <div className="panel p-5 text-xs text-slate-500 space-y-1">
            <p>Guidance used for this score: CGPA {role.minCGPA}+, {role.dsaRequired}+ DSA problems, {role.projectsRequired}+ projects{role.systemDesignRequired ? ', system design basics' : ''}.</p>
            <p>These thresholds are Offerline&apos;s guidance, not any company&apos;s cut-off.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ReadinessPage() {
  const { state } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const scores = useMemo(() => calculateAllRoleScores(state.profile), [state.profile]);
  const preferredIds = new Set(ROLE_PROFILES.filter(r => state.profile.preferredRoles.includes(r.title)).map(r => r.id));
  const ordered = [...scores.filter(s => preferredIds.has(s.roleId)), ...scores.filter(s => !preferredIds.has(s.roleId))];
  const selected = scores.find(s => s.roleId === selectedId);

  if (selected) return <RoleDetail score={selected} onBack={() => setSelectedId(null)} />;

  const p = state.profile;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Role readiness"
        subtitle="How your profile compares with what entry-level roles typically ask for, and what each role pays freshers."
        action={<Link href="/profile" className="btn-secondary text-sm">Update profile</Link>}
      />

      <div className="panel p-5 grid grid-cols-3 sm:grid-cols-6 gap-4">
        {[
          ['CGPA', p.cgpa ? p.cgpa.toFixed(2) : '—'],
          ['DSA solved', p.dsaSolved],
          ['Projects', p.projects],
          ['Internships', p.internships],
          ['Skills', p.skills.length],
          ['Hackathons', p.hackathons],
        ].map(([k, v]) => (
          <div key={k as string}>
            <p className="text-xs text-slate-500">{k}</p>
            <p className="text-lg font-semibold text-[#050505] tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {ordered.map(score => {
          const role = getRole(score.roleId)!;
          const target = preferredIds.has(score.roleId);
          return (
            <button key={score.roleId} onClick={() => setSelectedId(score.roleId)} className="panel p-5 text-left hover:border-[#A89C88] transition-colors">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#050505]">{score.roleName}</h3>
                  {target && <span className="inline-flex items-center gap-1 text-[11px] text-[#050505] mt-0.5"><Target size={14} /> Your target</span>}
                </div>
                <span className={cn('text-2xl font-semibold tabular-nums', scoreColor(score.score))}>{score.score}</span>
              </div>
              <div className="progress-bar mb-3"><div className="progress-fill" style={{ width: `${score.score}%` }} /></div>
              <p className="text-xs text-slate-500 mb-3 line-clamp-2">{role.avgPackage}</p>
              <div className="flex flex-wrap gap-1.5">
                {score.missingSkills.slice(0, 3).map(s => <span key={s} className="text-[11px] text-red-300 bg-red-400/10 border border-red-400/20 rounded px-1.5 py-0.5">Needs {s}</span>)}
                {score.missingSkills.length === 0 && <span className="text-[11px] text-green-300 bg-green-400/10 border border-green-400/20 rounded px-1.5 py-0.5">Core skills covered</span>}
              </div>
            </button>
          );
        })}
      </div>

      <div className="panel p-5">
        <h3 className="text-sm font-semibold text-[#050505] mb-1">The wider market</h3>
        <p className="text-xs text-slate-500 mb-4">Context for any offer you receive.</p>
        <PayTable items={MARKET_BENCHMARKS} />
      </div>

      <p className="text-xs text-slate-500">Scores weigh skills (35%), DSA (20%), projects (20%), CGPA (10%), experience (10%) and communication (5%). They are a planning aid, not a prediction of any company&apos;s decision.</p>
    </div>
  );
}
