'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  Briefcase, Award, MessageSquare, Trophy, ChevronRight, Plus, Crosshair, BellRing,
  CheckCircle2, Circle, AlertTriangle, Bell,
} from 'lucide-react';
import { useApp } from '@/lib/context';
import { StatCard, ProgressRing, ScoreBar, StatusBadge } from '@/components/ui';
import { daysUntil, cn, formatDateShort } from '@/lib/utils';
import { calculateAllRoleScores } from '@/lib/readiness';
import { ROLE_PROFILES } from '@/lib/roles';
import { QUESTION_BANK } from '@/lib/question-bank';
import type { Application, CalendarEvent } from '@/lib/types';
import { useOpenings } from '@/lib/use-openings';
import { STATUS_LABEL, STATUS_TONE, daysBetween, forecast, thisWeekTasks, todayIST } from '@/lib/targets';

const PIPELINE = new Set(['applied', 'assessment', 'oa-cleared', 'interview', 'hr', 'offer', 'rejected', 'ghosted']);

function Funnel({ applications }: { applications: Application[] }) {
  const rows = [
    { name: 'Applied', value: applications.filter(a => PIPELINE.has(a.status)).length },
    { name: 'Assessment', value: applications.filter(a => ['assessment', 'oa-cleared', 'interview', 'hr', 'offer'].includes(a.status)).length },
    { name: 'Interview', value: applications.filter(a => ['interview', 'hr', 'offer'].includes(a.status)).length },
    { name: 'Offer', value: applications.filter(a => a.status === 'offer').length },
  ];
  const max = rows[0].value || 1;
  const shades = ['#050505', '#1F1F1F', '#050505', '#1F7A4D'];

  if (rows[0].value === 0) {
    return <p className="text-sm text-slate-500 py-6">Your funnel appears once you mark an application as applied.</p>;
  }

  return (
    <div className="space-y-3">
      {rows.map((row, i) => {
        const conv = i > 0 && rows[i - 1].value > 0 ? Math.round((row.value / rows[i - 1].value) * 100) : null;
        return (
          <div key={row.name}>
            <div className="flex items-center justify-between mb-1.5 text-sm">
              <span className="text-slate-300">{row.name}</span>
              <span className="flex items-center gap-3">
                {conv !== null && <span className="text-xs text-slate-500">{conv}% of previous</span>}
                <span className="font-semibold text-[#050505] tabular-nums w-6 text-right">{row.value}</span>
              </span>
            </div>
            <div className="h-2.5 bg-[#E2DACD] rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${row.value ? Math.max((row.value / max) * 100, 3) : 0}%`, background: shades[i] }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Upcoming({ events }: { events: CalendarEvent[] }) {
  const upcoming = events
    .filter(e => !e.completed && daysUntil(e.date) >= 0)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const typeLabels: Record<string, string> = {
    oa: 'Assessment', interview: 'Interview', deadline: 'Deadline', 'follow-up': 'Follow-up', task: 'Task', other: 'Event',
  };

  if (upcoming.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Nothing scheduled. <Link href="/calendar" className="text-[#050505] underline underline-offset-2 decoration-[#A89C88] hover:decoration-[#050505]">Add an event</Link>
      </p>
    );
  }

  return (
    <ul className="divide-y divide-[#D6CDBE]">
      {upcoming.map(event => {
        const days = daysUntil(event.date);
        const d = new Date(event.date + 'T00:00:00');
        return (
          <li key={event.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
            <div className="text-center w-10 flex-shrink-0">
              <p className="text-[10px] uppercase text-slate-500">{d.toLocaleDateString('en-IN', { month: 'short' })}</p>
              <p className="text-base font-semibold text-[#050505] leading-tight">{d.getDate()}</p>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#050505] truncate">{event.title}</p>
              <p className="text-xs text-slate-500">
                {typeLabels[event.type] || 'Event'}
                {event.company ? ` · ${event.company}` : ''}
                {event.time ? ` · ${event.time}` : ''}
                {days === 0 ? ' · Today' : days === 1 ? ' · Tomorrow' : ''}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function DashboardPage() {
  const { state, alerts } = useApp();
  const { applications, interviewSessions, profile, calendarEvents, resumeAnalyses, practiceProgress } = state;

  const stats = useMemo(() => {
    const applied = applications.filter(a => PIPELINE.has(a.status));
    const responded = applied.filter(a => ['assessment', 'oa-cleared', 'interview', 'hr', 'offer', 'rejected'].includes(a.status));
    return {
      active: applications.filter(a => ['applied', 'assessment', 'oa-cleared', 'interview', 'hr'].includes(a.status)).length,
      shortlist: applications.filter(a => a.status === 'saved').length,
      oa: applications.filter(a => ['assessment', 'oa-cleared', 'interview', 'hr', 'offer'].includes(a.status)).length,
      interviews: applications.filter(a => ['interview', 'hr', 'offer'].includes(a.status)).length,
      offers: applications.filter(a => a.status === 'offer').length,
      responseRate: applied.length ? Math.round((responded.length / applied.length) * 100) : null,
    };
  }, [applications]);

  const targetRoles = useMemo(() => {
    const preferred = ROLE_PROFILES.filter(r => profile.preferredRoles.includes(r.title));
    return preferred.length ? preferred : ROLE_PROFILES.slice(0, 1);
  }, [profile.preferredRoles]);

  const roleScores = useMemo(() => {
    const ids = new Set(targetRoles.map(r => r.id));
    return calculateAllRoleScores(profile).filter(s => ids.has(s.roleId));
  }, [profile, targetRoles]);

  const readiness = roleScores.length ? Math.round(roleScores.reduce((s, r) => s + r.score, 0) / roleScores.length) : 0;

  const dsaTarget = Math.max(...targetRoles.map(r => r.dsaRequired));
  const projTarget = Math.max(...targetRoles.map(r => r.projectsRequired));
  const lastResume = resumeAnalyses[0];
  const recentInterviews = interviewSessions.slice(0, 5);
  const interviewAvg = recentInterviews.length ? Math.round(recentInterviews.reduce((s, x) => s + x.score, 0) / recentInterviews.length) : null;
  const solved = QUESTION_BANK.filter(q => practiceProgress[q.id] === 'solved').length;

  const breakdown = [
    { label: `DSA (${profile.dsaSolved} of ${dsaTarget})`, value: Math.min(100, Math.round((profile.dsaSolved / dsaTarget) * 100)) },
    { label: `Projects (${profile.projects} of ${projTarget})`, value: Math.min(100, Math.round((profile.projects / projTarget) * 100)) },
    { label: lastResume ? 'Last resume match' : 'Resume match (not run yet)', value: lastResume?.overallScore ?? 0 },
    { label: interviewAvg !== null ? 'Mock interview average' : 'Mock interviews (none yet)', value: interviewAvg ?? 0 },
    { label: `Question bank (${solved} of ${QUESTION_BANK.length})`, value: Math.round((solved / QUESTION_BANK.length) * 100) },
  ];

  const checklist = [
    { done: state.targets.length > 0, label: 'Add the company and role you’re aiming for', href: '/targets' },
    { done: applications.length > 0, label: 'Track your first application', href: '/applications?new=1' },
    { done: resumeAnalyses.length > 0, label: 'Match your resume to a job description', href: '/resume' },
    { done: interviewSessions.length > 0, label: 'Complete a mock interview', href: '/interviews' },
    { done: Object.keys(practiceProgress).length >= 5, label: 'Work through 5 practice questions', href: '/practice' },
    { done: calendarEvents.length > 0, label: 'Put a deadline or interview on your calendar', href: '/calendar' },
  ];
  const checklistDone = checklist.filter(c => c.done).length;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = profile.name.split(' ')[0] || 'there';

  const recent = applications
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">{greeting}, {firstName}</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/targets" className="btn-secondary text-sm"><Crosshair size={16} /> Targets</Link>
          <Link href="/applications?new=1" className="btn-primary text-sm"><Plus size={16} /> Add application</Link>
        </div>
      </div>

      <TargetsSummary />

      {checklistDone < checklist.length && (
        <div className="panel p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#050505]">Get set up</h2>
              <p className="text-xs text-slate-500">{checklistDone} of {checklist.length} done</p>
            </div>
            <div className="w-32 h-1.5 bg-[#E2DACD] rounded-full overflow-hidden">
              <div className="h-full bg-[#050505] rounded-full" style={{ width: `${(checklistDone / checklist.length) * 100}%` }} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {checklist.map(item => (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  'flex items-start gap-2 p-3 rounded-lg border text-sm transition-colors',
                  item.done ? 'border-[#D6CDBE] text-slate-500' : 'border-[#C9BFAE] text-slate-200 hover:border-[#050505]'
                )}
              >
                {item.done ? <CheckCircle2 size={16} className="text-[#17603C] flex-shrink-0 mt-0.5" /> : <Circle size={16} className="text-slate-600 flex-shrink-0 mt-0.5" />}
                <span className={cn(item.done && 'line-through')}>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label={`Active applications${stats.shortlist ? ` · ${stats.shortlist} shortlisted` : ''}`} value={stats.active} icon={<Briefcase size={18} />} accent="violet" />
        <StatCard label="Reached assessment" value={stats.oa} icon={<Award size={18} />} accent="cyan" />
        <StatCard label="Reached interview" value={stats.interviews} icon={<MessageSquare size={18} />} accent="amber" />
        <StatCard label="Offers" value={stats.offers} icon={<Trophy size={18} />} accent="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="panel p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#050505]">Application funnel</h2>
                <p className="text-xs text-slate-500">
                  {stats.responseRate !== null ? `${stats.responseRate}% of applications got a response` : 'How far your applications get'}
                </p>
              </div>
              <Link href="/insights" className="text-xs text-[#050505] underline underline-offset-2 decoration-[#A89C88] hover:decoration-[#050505] flex items-center gap-1">Insights <ChevronRight size={14} /></Link>
            </div>
            <Funnel applications={applications} />
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-[#050505]">Recently updated</h2>
              <Link href="/applications" className="text-xs text-[#050505] underline underline-offset-2 decoration-[#A89C88] hover:decoration-[#050505] flex items-center gap-1">All applications <ChevronRight size={14} /></Link>
            </div>
            {recent.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-400 mb-3">No applications yet.</p>
                <div className="flex justify-center gap-2">
                  <Link href="/applications?new=1" className="btn-primary text-sm">Add one manually</Link>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-[#D6CDBE]">
                {recent.map(app => (
                  <li key={app.id}>
                    <Link href={`/applications?open=${app.id}`} className="flex items-center gap-3 py-2.5 hover:bg-[#EAE3D7] -mx-2 px-2 rounded-md">
                      <span className="w-8 h-8 rounded-md flex items-center justify-center text-[11px] font-semibold text-[#050505] flex-shrink-0" style={{ backgroundColor: app.companyColor }}>
                        {app.companyInitials.slice(0, 2)}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium text-[#050505] truncate">{app.company}</span>
                        <span className="block text-xs text-slate-500 truncate">{app.role} · updated {formatDateShort(app.updatedAt)}</span>
                      </span>
                      <StatusBadge status={app.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="panel p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#050505]">Readiness</h2>
                <p className="text-xs text-slate-500 truncate max-w-[200px]">{targetRoles.map(r => r.title).join(', ')}</p>
              </div>
              <Link href="/readiness" className="text-xs text-[#050505] underline underline-offset-2 decoration-[#A89C88] hover:decoration-[#050505]">Details</Link>
            </div>
            <div className="flex justify-center mb-5">
              <ProgressRing value={readiness} size={116} label="Average" />
            </div>
            <div className="space-y-3">
              {breakdown.map(item => <ScoreBar key={item.label} label={item.label} value={item.value} />)}
            </div>
          </section>

          <section className="panel p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-[#050505]">Upcoming</h2>
              <Link href="/calendar" className="text-xs text-[#050505] underline underline-offset-2 decoration-[#A89C88] hover:decoration-[#050505]">Calendar</Link>
            </div>
            <Upcoming events={calendarEvents} />
          </section>

          <section className="panel p-5">
            <h2 className="text-base font-semibold text-[#050505] mb-3 flex items-center gap-2"><Bell size={16} /> Needs attention</h2>
            {alerts.length === 0 ? (
              <p className="text-sm text-slate-500">Nothing urgent right now.</p>
            ) : (
              <ul className="space-y-2">
                {alerts.slice(0, 5).map(a => (
                  <li key={a.id}>
                    <Link href={a.link || '/dashboard'} className="flex items-start gap-2 text-sm hover:text-[#050505] text-slate-300">
                      <AlertTriangle size={16} className={cn('mt-0.5 flex-shrink-0', a.type === 'warning' ? 'text-amber-400' : 'text-[#050505]')} />
                      <span>{a.title}<span className="block text-xs text-slate-500">{a.message}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function TargetsSummary() {
  const { state } = useApp();
  const { fresh } = useOpenings(state.targets);
  const today = todayIST();
  if (!state.targets.length) return null;
  return (
    <section className="panel p-5" aria-label="Your targets">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold text-[#050505]">Your targets</h2>
        <Link href="/targets" className="text-xs text-[#050505] underline underline-offset-2 decoration-[#A89C88] hover:decoration-[#050505] flex items-center gap-1">All targets <ChevronRight size={14} /></Link>
      </div>
      <ul className="divide-y divide-[#D6CDBE]">
        {state.targets.slice(0, 4).map(t => {
          const f = forecast(t, state.profile, today);
          const week = thisWeekTasks(t, today).length;
          const opened = fresh[t.id]?.length ?? 0;
          return (
            <li key={t.id}>
              <Link href={`/targets/plan?id=${encodeURIComponent(t.id)}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-[#EAE3D7] -mx-2 px-2 rounded-md">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-[#050505] truncate">{t.role}</span>
                  <span className="block text-xs text-slate-500">{t.company} · {Math.max(0, daysBetween(today, t.deadline))} days left{week && f.status !== 'done' ? ` · ${week} task${week === 1 ? '' : 's'} this week` : ''}</span>
                </span>
                {opened > 0 && <span className="text-xs font-medium text-[#17603C] flex items-center gap-1"><BellRing size={14} /> Open now</span>}
                <span className="text-xs text-slate-400 tabular-nums">{f.readinessNow}% → {f.projected}%</span>
                <span className={cn('text-xs px-2 py-0.5 rounded border', STATUS_TONE[f.status])}>{STATUS_LABEL[f.status]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
