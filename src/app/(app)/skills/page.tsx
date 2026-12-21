'use client';

import React, { useMemo, useState } from 'react';
import { Plus, X, Code, Layout, Server, Database, Cloud, Cog, Brain, BarChart3, MessageSquare, Book, Shapes } from 'lucide-react';
import { useApp } from '@/lib/context';
import { SectionHeader, Modal, EmptyState } from '@/components/ui';
import { cn } from '@/lib/utils';
import { generateId } from '@/lib/storage';
import { ROLE_PROFILES } from '@/lib/roles';
import { hasSkill } from '@/lib/skills';
import type { UserSkill, SkillCategory, SkillLevel } from '@/lib/types';

const CATEGORIES: { id: SkillCategory; label: string; icon: React.ReactNode }[] = [
  { id: 'programming', label: 'Programming', icon: <Code size={14} /> },
  { id: 'frontend', label: 'Frontend', icon: <Layout size={14} /> },
  { id: 'backend', label: 'Backend', icon: <Server size={14} /> },
  { id: 'database', label: 'Databases', icon: <Database size={14} /> },
  { id: 'cloud', label: 'Cloud', icon: <Cloud size={14} /> },
  { id: 'devops', label: 'DevOps', icon: <Cog size={14} /> },
  { id: 'ai-ml', label: 'AI / ML', icon: <Brain size={14} /> },
  { id: 'data', label: 'Data', icon: <BarChart3 size={14} /> },
  { id: 'core-cs', label: 'Core CS', icon: <Book size={14} /> },
  { id: 'communication', label: 'Communication', icon: <MessageSquare size={14} /> },
  { id: 'other', label: 'Other', icon: <Shapes size={14} /> },
];

const LEVELS: SkillLevel[] = ['beginner', 'intermediate', 'advanced', 'expert'];
const LEVEL_STYLE: Record<SkillLevel, { bar: string; text: string; width: string }> = {
  beginner: { bar: 'bg-slate-400', text: 'text-slate-300', width: '25%' },
  intermediate: { bar: 'bg-amber-400', text: 'text-amber-300', width: '55%' },
  advanced: { bar: 'bg-green-400', text: 'text-green-300', width: '80%' },
  expert: { bar: 'bg-[#3b7bf5]', text: 'text-[#8fb4fb]', width: '100%' },
};

function guessCategory(name: string): SkillCategory {
  const n = name.toLowerCase();
  if (/react|html|css|next|vue|angular|frontend|tailwind/.test(n)) return 'frontend';
  if (/node|express|django|flask|spring|api|backend|fastapi/.test(n)) return 'backend';
  if (/sql|mongo|redis|postgres|database/.test(n)) return 'database';
  if (/aws|gcp|azure|cloud/.test(n)) return 'cloud';
  if (/docker|kubernetes|ci\/cd|linux|git|terraform|devops/.test(n)) return 'devops';
  if (/learning|pytorch|tensorflow|ml|ai|nlp|vision|transformer/.test(n)) return 'ai-ml';
  if (/excel|power bi|tableau|statistic|pandas|data/.test(n)) return 'data';
  if (/structure|algorithm|oop|system design|operating|network/.test(n)) return 'core-cs';
  if (/communication|speaking|presentation/.test(n)) return 'communication';
  if (/python|java|c\+\+|javascript|typescript|go|rust|kotlin|swift|c#/.test(n)) return 'programming';
  return 'other';
}

function AddSkillModal({ open, onClose, preset }: { open: boolean; onClose: () => void; preset?: string }) {
  const { updateProfile, state } = useApp();
  const [name, setName] = useState(preset || '');
  const [category, setCategory] = useState<SkillCategory>(preset ? guessCategory(preset) : 'programming');
  const [level, setLevel] = useState<SkillLevel>('beginner');
  const [error, setError] = useState('');

  const add = () => {
    const n = name.trim();
    if (!n) return;
    if (state.profile.skills.some(s => s.name.toLowerCase() === n.toLowerCase())) {
      setError('You already have this skill.');
      return;
    }
    updateProfile({ skills: [...state.profile.skills, { id: generateId(), name: n, category, level }] });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Add skill" size="sm">
      <div className="space-y-4">
        <div>
          <label className="input-label" htmlFor="sk-name">Skill</label>
          <input id="sk-name" className="input" value={name} onChange={e => { setName(e.target.value); setCategory(guessCategory(e.target.value)); setError(''); }} placeholder="e.g. Kubernetes" autoFocus
            onKeyDown={e => { if (e.key === 'Enter') add(); }} />
          {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
        </div>
        <div>
          <label className="input-label" htmlFor="sk-cat">Category</label>
          <select id="sk-cat" className="input" value={category} onChange={e => setCategory(e.target.value as SkillCategory)}>
            {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <span className="input-label">Level</span>
          <div className="grid grid-cols-4 gap-2">
            {LEVELS.map(l => (
              <button key={l} type="button" onClick={() => setLevel(l)}
                className={cn('py-2 rounded-lg text-xs border capitalize', level === l ? 'border-[#2f6fed] bg-[#2f6fed]/15 text-white' : 'border-[#2d3440] text-slate-400')}>
                {l}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-2">Beginner: followed a course. Intermediate: used it in a project. Advanced: could explain trade-offs in an interview.</p>
        </div>
        <button onClick={add} className="btn-primary w-full" disabled={!name.trim()}>Add skill</button>
      </div>
    </Modal>
  );
}

export default function SkillsPage() {
  const { state, updateProfile } = useApp();
  const [modal, setModal] = useState<{ open: boolean; preset?: string }>({ open: false });
  const [filter, setFilter] = useState<SkillCategory | 'all'>('all');
  const skills = state.profile.skills;

  const targetRoles = ROLE_PROFILES.filter(r => state.profile.preferredRoles.includes(r.title));
  const roles = targetRoles.length ? targetRoles : ROLE_PROFILES.slice(0, 1);

  const gaps = useMemo(() => {
    const out = new Map<string, { required: boolean; roles: string[] }>();
    roles.forEach(r => {
      r.requiredSkills.forEach(s => {
        if (hasSkill(skills, s.skill)) return;
        const e = out.get(s.skill) || { required: false, roles: [] };
        e.required = e.required || s.required;
        e.roles.push(r.title);
        out.set(s.skill, e);
      });
      r.niceToHave.forEach(s => {
        if (hasSkill(skills, s) || out.has(s)) return;
        out.set(s, { required: false, roles: [r.title] });
      });
    });
    return [...out.entries()].sort((a, b) => Number(b[1].required) - Number(a[1].required)).slice(0, 14);
  }, [roles, skills]);

  const filtered = filter === 'all' ? skills : skills.filter(s => s.category === filter);
  const grouped = CATEGORIES.map(c => ({ ...c, items: filtered.filter(s => s.category === c.id) })).filter(g => g.items.length);

  const setSkill = (u: UserSkill) => updateProfile({ skills: skills.map(s => (s.id === u.id ? u : s)) });
  const removeSkill = (id: string) => updateProfile({ skills: skills.filter(s => s.id !== id) });

  const dsaTarget = Math.max(...roles.map(r => r.dsaRequired));

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Skills"
        subtitle="Keep this honest: it drives your readiness scores and job matching."
        action={<button onClick={() => setModal({ open: true })} className="btn-primary"><Plus size={15} /> Add skill</button>}
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <div className="grid grid-cols-4 gap-3">
            {LEVELS.map(level => (
              <div key={level} className="panel p-4">
                <p className={cn('text-2xl font-semibold tabular-nums', LEVEL_STYLE[level].text)}>{skills.filter(s => s.level === level).length}</p>
                <p className="text-xs text-slate-500 capitalize">{level}</p>
              </div>
            ))}
          </div>

          {skills.length === 0 ? (
            <div className="panel"><EmptyState title="No skills yet" description="Add the skills you've used in projects or coursework." action={<button className="btn-primary text-sm" onClick={() => setModal({ open: true })}><Plus size={15} /> Add skill</button>} /></div>
          ) : (
            <>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button onClick={() => setFilter('all')} className={cn('flex-shrink-0 px-3 py-1.5 rounded-md text-sm border', filter === 'all' ? 'bg-[#1b2028] text-white border-[#3a4351]' : 'text-slate-400 border-[#222831]')}>All {skills.length}</button>
                {CATEGORIES.map(c => {
                  const n = skills.filter(s => s.category === c.id).length;
                  if (!n) return null;
                  return (
                    <button key={c.id} onClick={() => setFilter(c.id)} className={cn('flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm border', filter === c.id ? 'bg-[#1b2028] text-white border-[#3a4351]' : 'text-slate-400 border-[#222831]')}>
                      {c.icon}{c.label} <span className="text-slate-500">{n}</span>
                    </button>
                  );
                })}
              </div>

              {grouped.map(g => (
                <div key={g.id}>
                  <h3 className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">{g.label}</h3>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {g.items.map(skill => (
                      <div key={skill.id} className="panel p-3">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-sm font-medium text-white truncate">{skill.name}</span>
                          <div className="flex items-center gap-1">
                            <select value={skill.level} onChange={e => setSkill({ ...skill, level: e.target.value as SkillLevel })}
                              className={cn('text-xs bg-transparent outline-none cursor-pointer capitalize', LEVEL_STYLE[skill.level].text)} aria-label={`${skill.name} level`}>
                              {LEVELS.map(l => <option key={l} value={l} className="bg-[#1b2028] text-white">{l}</option>)}
                            </select>
                            <button onClick={() => removeSkill(skill.id)} className="p-1 text-slate-500 hover:text-red-400" aria-label={`Remove ${skill.name}`}><X size={13} /></button>
                          </div>
                        </div>
                        <div className="h-1.5 bg-[#1b2028] rounded-full overflow-hidden">
                          <div className={cn('h-full rounded-full transition-all', LEVEL_STYLE[skill.level].bar)} style={{ width: LEVEL_STYLE[skill.level].width }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="space-y-5">
          <div className="panel p-5">
            <h3 className="text-sm font-semibold text-white mb-1">Gaps for your target roles</h3>
            <p className="text-xs text-slate-500 mb-4">{roles.map(r => r.title).join(', ')}</p>
            {gaps.length === 0 ? (
              <p className="text-sm text-green-400">You list every skill these roles ask for.</p>
            ) : (
              <ul className="space-y-2">
                {gaps.map(([name, info]) => (
                  <li key={name} className="flex items-center justify-between gap-2">
                    <span className="text-sm text-slate-300">
                      {name}
                      <span className={cn('ml-2 text-[10px] uppercase tracking-wide', info.required ? 'text-red-400' : 'text-slate-500')}>{info.required ? 'Required' : 'Nice to have'}</span>
                    </span>
                    <button onClick={() => setModal({ open: true, preset: name })} className="text-xs text-[#6198f7] hover:underline flex-shrink-0">I have this</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="panel p-5">
            <h3 className="text-sm font-semibold text-white mb-3">DSA problems solved</h3>
            <div className="flex items-center gap-3">
              <input type="number" min={0} className="input w-28 text-lg font-semibold" value={state.profile.dsaSolved}
                onChange={e => updateProfile({ dsaSolved: Math.max(0, Number(e.target.value) || 0) })} aria-label="DSA problems solved" />
              <span className="text-sm text-slate-500">of {dsaTarget} suggested</span>
            </div>
            <div className="progress-bar mt-4"><div className="progress-fill" style={{ width: `${Math.min(100, (state.profile.dsaSolved / dsaTarget) * 100)}%` }} /></div>
            <p className="text-xs text-slate-500 mt-2">Ticking problems off in the Question Bank updates this automatically.</p>
          </div>
        </div>
      </div>

      {modal.open && <AddSkillModal key={modal.preset || 'new'} open onClose={() => setModal({ open: false })} preset={modal.preset} />}
    </div>
  );
}
