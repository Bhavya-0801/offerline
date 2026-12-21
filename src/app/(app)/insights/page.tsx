'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Copy, Check, BarChart3 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useApp } from '@/lib/context';
import { SectionHeader, EmptyState } from '@/components/ui';
import { cn, getSourceLabel, daysAgo, formatDate } from '@/lib/utils';
import type { Application } from '@/lib/types';

const RESPONDED = new Set(['assessment', 'oa-cleared', 'interview', 'hr', 'offer', 'rejected']);
const ACTIVE = new Set(['applied', 'assessment', 'oa-cleared', 'interview', 'hr']);

function rate(n: number, d: number) {
  return d > 0 ? Math.round((n / d) * 100) : 0;
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#E2DACD] border border-[#C9BFAE] rounded-lg px-3 py-2 text-xs">
      <p className="text-slate-300 mb-0.5">{label}</p>
      {payload.map(p => <p key={p.name} className="text-[#050505] font-medium">{p.name}: {p.value}</p>)}
    </div>
  );
}

function followUpEmail(app: Application, name: string) {
  const applied = formatDate(app.applicationDate);
  return `Subject: Following up on my application for ${app.role}

Hi ${app.referralContact?.split(/[,(]/)[0].trim() || 'Hiring Team'},

I applied for the ${app.role} position at ${app.company} on ${applied} and wanted to check whether there is any update on my application.

I'm still very interested in the role and would be glad to share anything else that would help, such as project details or availability for an interview.

Thank you for your time.

Best regards,
${name || '[Your name]'}`;
}

export default function InsightsPage() {
  const { state, changeApplicationStatus } = useApp();
  const { applications, ghostedThreshold, resumes } = state;
  const [copied, setCopied] = useState<string | null>(null);

  const applied = useMemo(() => applications.filter(a => a.status !== 'saved'), [applications]);

  const stats = useMemo(() => ({
    total: applied.length,
    responses: applied.filter(a => RESPONDED.has(a.status)).length,
    interviews: applied.filter(a => ['interview', 'hr', 'offer'].includes(a.status)).length,
    offers: applied.filter(a => a.status === 'offer').length,
    noResponse: applied.filter(a => a.status === 'ghosted').length,
  }), [applied]);

  const bySource = useMemo(() => {
    const m = new Map<string, { total: number; responses: number }>();
    applied.forEach(a => {
      const s = m.get(a.source) || { total: 0, responses: 0 };
      s.total++;
      if (RESPONDED.has(a.status)) s.responses++;
      m.set(a.source, s);
    });
    return [...m.entries()].map(([k, v]) => ({ source: getSourceLabel(k), total: v.total, rate: rate(v.responses, v.total) })).sort((a, b) => b.rate - a.rate);
  }, [applied]);

  const referral = useMemo(() => {
    const yes = applied.filter(a => a.referral);
    const no = applied.filter(a => !a.referral);
    return {
      yes: { total: yes.length, rate: rate(yes.filter(a => RESPONDED.has(a.status)).length, yes.length) },
      no: { total: no.length, rate: rate(no.filter(a => RESPONDED.has(a.status)).length, no.length) },
    };
  }, [applied]);

  const weekly = useMemo(() => {
    const weeks: { label: string; start: number; count: number }[] = [];
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    for (let i = 7; i >= 0; i--) {
      const start = new Date(monday.getTime() - i * 7 * 86400000);
      weeks.push({ label: start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), start: start.getTime(), count: 0 });
    }
    applied.forEach(a => {
      const t = new Date(a.applicationDate + 'T00:00:00').getTime();
      const w = weeks.find(x => t >= x.start && t < x.start + 7 * 86400000);
      if (w) w.count++;
    });
    return weeks.map(w => ({ week: w.label, Applications: w.count }));
  }, [applied]);

  const byResume = useMemo(() => resumes.map(r => {
    const used = applied.filter(a => a.resumeId === r.id);
    return { name: r.name, total: used.length, rate: rate(used.filter(a => RESPONDED.has(a.status)).length, used.length) };
  }).filter(r => r.total > 0), [resumes, applied]);

  const stale = applications
    .filter(a => ACTIVE.has(a.status) && daysAgo(a.updatedAt) >= ghostedThreshold)
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));

  const copy = async (app: Application) => {
    try {
      await navigator.clipboard.writeText(followUpEmail(app, state.profile.name));
      setCopied(app.id);
      setTimeout(() => setCopied(null), 2000);
    } catch { /* clipboard blocked */ }
  };

  if (applied.length === 0) {
    return (
      <div className="space-y-6">
        <SectionHeader title="Insights" subtitle="Patterns in your own application history." />
        <div className="panel">
          <EmptyState
            icon={<BarChart3 size={34} />}
            title="Not enough data yet"
            description="Insights appear once you have applications marked as applied or beyond. Response rates by source, referral impact and follow-up reminders all come from your own history."
            action={<Link href="/applications" className="btn-primary text-sm">Go to applications</Link>}
          />
        </div>
      </div>
    );
  }

  const best = bySource.filter(s => s.total >= 3)[0];

  return (
    <div className="space-y-6">
      <SectionHeader title="Insights" subtitle="Patterns in your own application history, and who to follow up with." />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          ['Response rate', `${rate(stats.responses, stats.total)}%`, `${stats.responses} of ${stats.total} applied`],
          ['Interview rate', `${rate(stats.interviews, stats.total)}%`, `${stats.interviews} reached interviews`],
          ['Offer rate', `${rate(stats.offers, stats.total)}%`, `${stats.offers} offers`],
          ['No response', `${rate(stats.noResponse + stale.length, stats.total)}%`, `${stats.noResponse} closed · ${stale.length} quiet`],
        ].map(([label, value, sub]) => (
          <div key={label} className="panel p-5">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="text-2xl font-semibold text-[#050505] mt-1 tabular-nums">{value}</p>
            <p className="text-xs text-slate-500 mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {stale.length > 0 && (
        <div className="panel p-5">
          <h3 className="text-sm font-semibold text-[#050505]">Follow up</h3>
          <p className="text-xs text-slate-500 mb-4">No update in {ghostedThreshold}+ days (change this in Settings). Copy a polite follow-up email, or close it as no response.</p>
          <ul className="divide-y divide-[#D6CDBE]">
            {stale.map(app => (
              <li key={app.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="w-8 h-8 rounded-md flex items-center justify-center text-[10px] font-semibold text-[#050505]" style={{ backgroundColor: app.companyColor }}>{app.companyInitials.slice(0, 2)}</span>
                <div className="flex-1 min-w-[160px]">
                  <p className="text-sm font-medium text-[#050505]">{app.company}</p>
                  <p className="text-xs text-slate-500">{app.role} · quiet for {daysAgo(app.updatedAt)} days</p>
                </div>
                <button onClick={() => copy(app)} className="btn-secondary text-xs py-1.5 px-3">
                  {copied === app.id ? <><Check size={16} className="text-green-400" /> Copied</> : <><Copy size={16} /> Copy follow-up email</>}
                </button>
                <button onClick={() => changeApplicationStatus(app.id, 'ghosted')} className="btn-secondary text-xs py-1.5 px-3">Mark no response</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="panel p-5">
          <h3 className="text-sm font-semibold text-[#050505] mb-4">Applications per week</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={weekly} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
              <CartesianGrid vertical={false} stroke="#D6CDBE" />
              <XAxis dataKey="week" tick={{ fill: '#4F4943', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: '#4F4943', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#EAE3D7' }} />
              <Bar dataKey="Applications" fill="#050505" radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="panel p-5">
          <h3 className="text-sm font-semibold text-[#050505] mb-1">Response rate by source</h3>
          <p className="text-xs text-slate-500 mb-4">{best ? `${best.source} works best for you so far (${best.rate}%).` : 'Rates become reliable after 3+ applications per source.'}</p>
          <ul className="space-y-3">
            {bySource.map(s => (
              <li key={s.source}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-300">{s.source} <span className="text-slate-500 text-xs">· {s.total}</span></span>
                  <span className="text-[#050505] font-medium tabular-nums">{s.rate}%</span>
                </div>
                <div className="h-2 bg-[#E2DACD] rounded-full overflow-hidden"><div className="h-full bg-[#23786F] rounded-full" style={{ width: `${Math.max(2, s.rate)}%` }} /></div>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel p-5">
          <h3 className="text-sm font-semibold text-[#050505] mb-4">Referrals vs cold applications</h3>
          <div className="grid grid-cols-2 gap-4">
            {[
              ['With referral', referral.yes],
              ['Without referral', referral.no],
            ].map(([label, d]) => {
              const v = d as { total: number; rate: number };
              return (
                <div key={label as string} className="p-4 rounded-lg border border-[#D6CDBE] bg-[#E5DED2]">
                  <p className="text-2xl font-semibold text-[#050505] tabular-nums">{v.total ? `${v.rate}%` : '—'}</p>
                  <p className="text-sm text-slate-300 mt-1">{label as string}</p>
                  <p className="text-xs text-slate-500">{v.total} applications</p>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 mt-3">Response rate. Small samples can mislead.</p>
        </div>

        <div className="panel p-5">
          <h3 className="text-sm font-semibold text-[#050505] mb-1">Resume versions</h3>
          {byResume.length === 0 ? (
            <p className="text-sm text-slate-500">Save resume versions in <Link href="/resume" className="text-[#050505] underline underline-offset-2 decoration-[#A89C88] hover:decoration-[#050505]">Resume match</Link> and pick one when adding an application to compare them here.</p>
          ) : (
            <ul className="space-y-3 mt-3">
              {byResume.map(r => (
                <li key={r.name} className="flex justify-between text-sm">
                  <span className="text-slate-300 truncate">{r.name} <span className="text-xs text-slate-500">· {r.total} apps</span></span>
                  <span className={cn('font-medium tabular-nums', r.rate >= 30 ? 'text-green-400' : r.rate >= 15 ? 'text-amber-400' : 'text-slate-300')}>{r.rate}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500">All figures come from your own tracked applications. They describe your history, not what will happen next.</p>
    </div>
  );
}
