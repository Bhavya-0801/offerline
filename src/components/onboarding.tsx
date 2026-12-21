'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Plus, X } from 'lucide-react';
import { useApp } from '@/lib/context';
import { ROLE_PROFILES } from '@/lib/roles';
import { generateId } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/logo';
import type { SkillCategory, SkillLevel, UserSkill } from '@/lib/types';

const QUICK_SKILLS: { name: string; category: SkillCategory }[] = [
  { name: 'Data Structures', category: 'core-cs' },
  { name: 'Algorithms', category: 'core-cs' },
  { name: 'OOP', category: 'core-cs' },
  { name: 'SQL', category: 'database' },
  { name: 'Python', category: 'programming' },
  { name: 'Java', category: 'programming' },
  { name: 'C++', category: 'programming' },
  { name: 'JavaScript', category: 'programming' },
  { name: 'TypeScript', category: 'programming' },
  { name: 'React', category: 'frontend' },
  { name: 'HTML', category: 'frontend' },
  { name: 'CSS', category: 'frontend' },
  { name: 'Node.js', category: 'backend' },
  { name: 'REST APIs', category: 'backend' },
  { name: 'Git', category: 'devops' },
  { name: 'Docker', category: 'devops' },
  { name: 'Linux', category: 'devops' },
  { name: 'AWS', category: 'cloud' },
  { name: 'Machine Learning', category: 'ai-ml' },
  { name: 'Deep Learning', category: 'ai-ml' },
  { name: 'Statistics', category: 'data' },
  { name: 'Excel', category: 'data' },
  { name: 'Power BI', category: 'data' },
  { name: 'System Design', category: 'core-cs' },
  { name: 'Communication', category: 'communication' },
];

const LEVELS: SkillLevel[] = ['beginner', 'intermediate', 'advanced', 'expert'];
const STEPS = ['About you', 'Target roles', 'Skills', 'Track record'];

export default function Onboarding() {
  const { completeOnboarding, state } = useApp();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: state.profile.name,
    email: state.profile.email,
    university: state.profile.university,
    degree: state.profile.degree || 'B.Tech',
    branch: state.profile.branch,
    graduationYear: state.profile.graduationYear,
    cgpa: state.profile.cgpa || '',
    preferredRoles: state.profile.preferredRoles,
    preferredLocations: state.profile.preferredLocations.join(', '),
    dsaSolved: state.profile.dsaSolved,
    projects: state.profile.projects,
    internships: state.profile.internships,
    hackathons: state.profile.hackathons,
    github: state.profile.github || '',
    linkedin: state.profile.linkedin || '',
  });
  const [skills, setSkills] = useState<UserSkill[]>(state.profile.skills);
  const [customSkill, setCustomSkill] = useState('');

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm(f => ({ ...f, [key]: value }));

  const toggleSkill = (name: string, category: SkillCategory) => {
    setSkills(prev =>
      prev.some(s => s.name === name)
        ? prev.filter(s => s.name !== name)
        : [...prev, { id: generateId(), name, category, level: 'intermediate' }]
    );
  };

  const setLevel = (id: string, level: SkillLevel) => setSkills(prev => prev.map(s => (s.id === id ? { ...s, level } : s)));

  const addCustom = () => {
    const name = customSkill.trim();
    if (!name || skills.some(s => s.name.toLowerCase() === name.toLowerCase())) return;
    setSkills(prev => [...prev, { id: generateId(), name, category: 'other', level: 'intermediate' }]);
    setCustomSkill('');
  };

  const cgpaNum = Number(form.cgpa);
  const step0Valid = form.name.trim().length > 1 && form.branch.trim().length > 0 && (form.cgpa === '' || (cgpaNum >= 0 && cgpaNum <= 10));
  const canContinue = step === 0 ? step0Valid : step === 1 ? form.preferredRoles.length > 0 : true;

  const finish = () => {
    completeOnboarding({
      name: form.name.trim(),
      email: form.email.trim(),
      university: form.university.trim(),
      degree: form.degree,
      branch: form.branch.trim(),
      graduationYear: Number(form.graduationYear) || new Date().getFullYear() + 1,
      cgpa: form.cgpa === '' ? 0 : Math.min(10, Math.max(0, cgpaNum)),
      preferredRoles: form.preferredRoles,
      preferredLocations: form.preferredLocations.split(',').map(s => s.trim()).filter(Boolean),
      skills,
      dsaSolved: Math.max(0, Number(form.dsaSolved) || 0),
      projects: Math.max(0, Number(form.projects) || 0),
      internships: Math.max(0, Number(form.internships) || 0),
      hackathons: Math.max(0, Number(form.hackathons) || 0),
      github: form.github.trim() || undefined,
      linkedin: form.linkedin.trim() || undefined,
    });
  };

  const year = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-[#ECE6DC] flex flex-col">
      <header className="h-14 px-6 flex items-center justify-between border-b border-[#D6CDBE]">
        <Link href="/"><Logo size={26} /></Link>
        <Link href="/settings" className="text-sm text-slate-400 hover:text-[#050505]">Restore a backup</Link>
      </header>

      <main id="main" className="flex-1 flex items-start justify-center px-4 py-10">
        <div className="w-full max-w-2xl">
          <div className="mb-8">
            <p className="text-sm text-slate-500 mb-2">Step {step + 1} of {STEPS.length}</p>
            <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">
              {['Set up your profile', 'Which roles are you aiming for?', 'What can you already do?', 'Your track record so far'][step]}
            </h1>
            <p className="text-slate-400 mt-1 text-sm">
              {[
                'Offerline scores your readiness from your own details. Only you can see them.',
                'Pick one or more. Readiness, job search and resume checks are tuned to these.',
                'Choose the skills you have used in a project or course, then set an honest level.',
                'Rough numbers are fine. You can change all of this later in your profile.',
              ][step]}
            </p>
            <div className="flex gap-1.5 mt-5">
              {STEPS.map((s, i) => (
                <div key={s} className={cn('h-1 flex-1 rounded-full', i <= step ? 'bg-[#050505]' : 'bg-[#D6CDBE]')} />
              ))}
            </div>
          </div>

          <div className="panel p-6">
            {step === 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="input-label" htmlFor="ob-name">Full name *</label>
                  <input id="ob-name" className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Ananya Rao" autoFocus />
                </div>
                <div>
                  <label className="input-label" htmlFor="ob-email">Email</label>
                  <input id="ob-email" type="email" className="input" value={form.email} onChange={e => set('email', e.target.value)} placeholder="you@college.edu" />
                </div>
                <div>
                  <label className="input-label" htmlFor="ob-uni">College / university</label>
                  <input id="ob-uni" className="input" value={form.university} onChange={e => set('university', e.target.value)} />
                </div>
                <div>
                  <label className="input-label" htmlFor="ob-degree">Degree</label>
                  <select id="ob-degree" className="input" value={form.degree} onChange={e => set('degree', e.target.value)}>
                    {['B.Tech', 'B.E.', 'BCA', 'B.Sc', 'M.Tech', 'MCA', 'M.Sc', 'Dual Degree', 'Other'].map(d => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="input-label" htmlFor="ob-branch">Branch *</label>
                  <input id="ob-branch" className="input" value={form.branch} onChange={e => set('branch', e.target.value)} placeholder="e.g. Computer Science" list="branches" />
                  <datalist id="branches">
                    {['Computer Science', 'Information Technology', 'Electronics & Communication', 'Electrical', 'Mechanical', 'Civil', 'AI & Data Science', 'Chemical'].map(b => <option key={b} value={b} />)}
                  </datalist>
                </div>
                <div>
                  <label className="input-label" htmlFor="ob-year">Graduation year</label>
                  <select id="ob-year" className="input" value={form.graduationYear} onChange={e => set('graduationYear', Number(e.target.value))}>
                    {Array.from({ length: 7 }, (_, i) => year - 2 + i).map(y => <option key={y}>{y}</option>)}
                  </select>
                </div>
                <div>
                  <label className="input-label" htmlFor="ob-cgpa">CGPA (out of 10)</label>
                  <input id="ob-cgpa" type="number" min={0} max={10} step={0.01} className="input" value={form.cgpa} onChange={e => set('cgpa', e.target.value)} placeholder="e.g. 8.2" />
                  {form.cgpa !== '' && (cgpaNum < 0 || cgpaNum > 10) && <p className="text-xs text-red-400 mt-1">Enter a value between 0 and 10.</p>}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ROLE_PROFILES.map(r => {
                    const on = form.preferredRoles.includes(r.title);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => set('preferredRoles', on ? form.preferredRoles.filter(x => x !== r.title) : [...form.preferredRoles, r.title])}
                        className={cn(
                          'text-left p-3.5 rounded-lg border transition-colors',
                          on ? 'border-[#050505] bg-[#050505]/10' : 'border-[#C9BFAE] hover:border-[#A89C88] bg-[#E5DED2]'
                        )}
                        aria-pressed={on}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-[#050505]">{r.title}</span>
                          {on && <Check size={16} className="text-[#050505]" />}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{r.description}</p>
                      </button>
                    );
                  })}
                </div>
                <div>
                  <label className="input-label" htmlFor="ob-loc">Preferred locations</label>
                  <input id="ob-loc" className="input" value={form.preferredLocations} onChange={e => set('preferredLocations', e.target.value)} placeholder="e.g. Bengaluru, Hyderabad, Remote" />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div className="flex flex-wrap gap-2">
                  {QUICK_SKILLS.map(s => {
                    const on = skills.some(x => x.name === s.name);
                    return (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => toggleSkill(s.name, s.category)}
                        className={cn(
                          'px-3 py-1.5 rounded-md text-sm border transition-colors',
                          on ? 'border-[#050505] bg-[#050505]/15 text-[#050505]' : 'border-[#C9BFAE] text-slate-300 hover:border-[#A89C88]'
                        )}
                        aria-pressed={on}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    className="input"
                    value={customSkill}
                    onChange={e => setCustomSkill(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
                    placeholder="Add another skill, e.g. Flutter"
                    aria-label="Add another skill"
                  />
                  <button type="button" className="btn-secondary" onClick={addCustom}><Plus size={16} /> Add</button>
                </div>
                {skills.length > 0 && (
                  <div className="border border-[#D6CDBE] rounded-lg divide-y divide-[#D6CDBE]">
                    {skills.map(s => (
                      <div key={s.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="text-sm text-[#050505]">{s.name}</span>
                        <div className="flex items-center gap-2">
                          <select className="input py-1 text-xs w-32" value={s.level} onChange={e => setLevel(s.id, e.target.value as SkillLevel)} aria-label={`${s.name} level`}>
                            {LEVELS.map(l => <option key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</option>)}
                          </select>
                          <button type="button" onClick={() => setSkills(prev => prev.filter(x => x.id !== s.id))} className="text-slate-500 hover:text-red-400 p-1" aria-label={`Remove ${s.name}`}>
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {([
                  ['dsaSolved', 'DSA problems solved', 'Across LeetCode, GFG, Codeforces etc.'],
                  ['projects', 'Projects built', 'Ones you could explain in an interview'],
                  ['internships', 'Internships completed', ''],
                  ['hackathons', 'Hackathons', ''],
                ] as const).map(([key, label, help]) => (
                  <div key={key}>
                    <label className="input-label" htmlFor={`ob-${key}`}>{label}</label>
                    <input id={`ob-${key}`} type="number" min={0} className="input" value={form[key]} onChange={e => set(key, Number(e.target.value))} />
                    {help && <p className="text-xs text-slate-500 mt-1">{help}</p>}
                  </div>
                ))}
                <div>
                  <label className="input-label" htmlFor="ob-gh">GitHub URL</label>
                  <input id="ob-gh" className="input" value={form.github} onChange={e => set('github', e.target.value)} placeholder="https://github.com/username" />
                </div>
                <div>
                  <label className="input-label" htmlFor="ob-li">LinkedIn URL</label>
                  <input id="ob-li" className="input" value={form.linkedin} onChange={e => set('linkedin', e.target.value)} placeholder="https://linkedin.com/in/username" />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mt-6">
            <button type="button" className="btn-secondary" onClick={() => setStep(s => s - 1)} disabled={step === 0}>
              <ArrowLeft size={16} /> Back
            </button>
            {step < STEPS.length - 1 ? (
              <button type="button" className="btn-primary" onClick={() => setStep(s => s + 1)} disabled={!canContinue}>
                Continue <ArrowRight size={16} />
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={finish}>
                Open my dashboard <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
