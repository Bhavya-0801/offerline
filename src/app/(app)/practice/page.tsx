'use client';

import React, { useMemo, useState } from 'react';
import { ExternalLink, Search, Lightbulb } from 'lucide-react';
import { useApp } from '@/lib/context';
import { SectionHeader } from '@/components/ui';
import { cn } from '@/lib/utils';
import { QUESTION_BANK, TRACK_LABELS } from '@/lib/question-bank';
import type { PracticeQuestion, PracticeStatus } from '@/lib/types';

const STATUS_OPTIONS: { value: PracticeStatus; label: string; className: string }[] = [
  { value: 'todo', label: 'To do', className: 'text-slate-400' },
  { value: 'attempted', label: 'Attempted', className: 'text-amber-400' },
  { value: 'revisit', label: 'Revisit', className: 'text-[#050505]' },
  { value: 'solved', label: 'Solved', className: 'text-green-400' },
];

const DIFF_CLASS: Record<PracticeQuestion['difficulty'], string> = {
  easy: 'text-green-400',
  medium: 'text-amber-400',
  hard: 'text-red-400',
};

export default function PracticePage() {
  const { state, setPracticeStatus, updateProfile } = useApp();
  const [track, setTrack] = useState<PracticeQuestion['track']>('dsa');
  const [topic, setTopic] = useState('all');
  const [status, setStatus] = useState<'all' | PracticeStatus>('all');
  const [q, setQ] = useState('');
  const [hint, setHint] = useState<string | null>(null);

  const progress = state.practiceProgress;
  const inTrack = useMemo(() => QUESTION_BANK.filter(x => x.track === track), [track]);
  const topics = useMemo(() => [...new Set(inTrack.map(x => x.topic))], [inTrack]);

  const list = inTrack.filter(x =>
    (topic === 'all' || x.topic === topic) &&
    (status === 'all' || (progress[x.id] || 'todo') === status) &&
    (!q.trim() || x.title.toLowerCase().includes(q.trim().toLowerCase()))
  );

  const trackStats = (t: PracticeQuestion['track']) => {
    const items = QUESTION_BANK.filter(x => x.track === t);
    return { total: items.length, solved: items.filter(x => progress[x.id] === 'solved').length };
  };

  const dsaSolvedHere = trackStats('dsa').solved;

  const setItem = (id: string, value: PracticeStatus) => {
    const wasSolved = progress[id] === 'solved';
    setPracticeStatus(id, value);
    // Keep the profile's DSA count in step with problems ticked off here.
    if (id.startsWith('dsa-')) {
      if (value === 'solved' && !wasSolved) updateProfile({ dsaSolved: state.profile.dsaSolved + 1 });
      if (value !== 'solved' && wasSolved) updateProfile({ dsaSolved: Math.max(0, state.profile.dsaSolved - 1) });
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Question bank"
        subtitle="The Blind 75 coding problems plus the CS, behavioural, HR and design questions asked in campus interviews. Track your progress as you go."
      />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {(Object.keys(TRACK_LABELS) as PracticeQuestion['track'][]).map(t => {
          const s = trackStats(t);
          const pct = Math.round((s.solved / s.total) * 100);
          return (
            <button
              key={t}
              onClick={() => { setTrack(t); setTopic('all'); setHint(null); }}
              className={cn('panel p-4 text-left transition-colors', track === t ? '!border-[#050505]' : 'hover:border-[#C9BFAE]')}
              aria-pressed={track === t}
            >
              <p className="text-sm font-medium text-[#050505]">{TRACK_LABELS[t]}</p>
              <p className="text-xs text-slate-500 mt-0.5">{s.solved} / {s.total} done</p>
              <div className="h-1 bg-[#E2DACD] rounded-full mt-3 overflow-hidden"><div className="h-full bg-[#050505] rounded-full" style={{ width: `${pct}%` }} /></div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="input pl-9" value={q} onChange={e => setQ(e.target.value)} placeholder="Search questions" aria-label="Search questions" />
        </div>
        <select className="input w-auto" value={topic} onChange={e => setTopic(e.target.value)} aria-label="Topic">
          <option value="all">All topics</option>
          {topics.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className="input w-auto" value={status} onChange={e => setStatus(e.target.value as typeof status)} aria-label="Status">
          <option value="all">Any status</option>
          {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {track === 'dsa' && (
          <p className="text-xs text-slate-500 ml-auto">Marking a problem solved also updates your DSA count ({state.profile.dsaSolved}). {dsaSolvedHere} from this list.</p>
        )}
      </div>

      <div className="rounded-xl overflow-hidden border border-[#D6CDBE]">
        <table className="data-table">
          <thead>
            <tr>
              <th>Question</th>
              <th className="hidden md:table-cell">Topic</th>
              <th className="hidden sm:table-cell">Level</th>
              <th className="w-40">Status</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr><td colSpan={4} className="text-center text-slate-500 py-10">No questions match these filters.</td></tr>
            )}
            {list.map(item => {
              const st = progress[item.id] || 'todo';
              const opt = STATUS_OPTIONS.find(o => o.value === st)!;
              return (
                <React.Fragment key={item.id}>
                  <tr>
                    <td>
                      <div className="flex items-start gap-2">
                        {item.url ? (
                          <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-[#050505] hover:text-[#050505] inline-flex items-center gap-1.5">
                            {item.title} <ExternalLink size={14} className="text-slate-500" />
                          </a>
                        ) : (
                          <span className="text-[#050505]">{item.title}</span>
                        )}
                        {item.hint && (
                          <button onClick={() => setHint(hint === item.id ? null : item.id)} className="text-slate-500 hover:text-amber-300 flex-shrink-0 mt-0.5" aria-label="Show hint">
                            <Lightbulb size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="hidden md:table-cell text-slate-400">{item.topic}</td>
                    <td className={cn('hidden sm:table-cell capitalize', DIFF_CLASS[item.difficulty])}>{item.difficulty}</td>
                    <td>
                      <select
                        className={cn('input py-1 text-xs', opt.className)}
                        value={st}
                        onChange={e => setItem(item.id, e.target.value as PracticeStatus)}
                        aria-label={`Status for ${item.title}`}
                      >
                        {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </td>
                  </tr>
                  {hint === item.id && (
                    <tr>
                      <td colSpan={4} className="!py-2 text-sm text-amber-200 bg-amber-500/5">{item.hint}</td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {track !== 'dsa' && (
        <p className="text-xs text-slate-500">Want feedback on your spoken answers? Run them in <a href="/interviews" className="text-[#050505] underline underline-offset-2 decoration-[#A89C88] hover:decoration-[#050505]">Mock interviews</a>.</p>
      )}
    </div>
  );
}
