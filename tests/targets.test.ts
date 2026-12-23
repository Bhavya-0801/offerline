import { describe, expect, it } from 'vitest';
import {
  addDays, buildPlan, checkEligibility, daysBetween, forecast, openingMatches, planWeeks, replan, skillGap, thisWeekTasks,
} from '@/lib/targets';
import { normaliseKey, sanitiseResearch, typicalResearch } from '@/lib/target-research';
import { createEmptyState } from '@/lib/storage';
import type { RoleResearch, Target, UserProfile } from '@/lib/types';

const START = '2027-01-04';
const profile = (over: Partial<UserProfile> = {}): UserProfile => ({
  ...createEmptyState().profile,
  name: 'Riya', branch: 'Computer Science', cgpa: 8.1, graduationYear: 2027,
  skills: [
    { id: '1', name: 'Python', category: 'language', level: 'intermediate' },
    { id: '2', name: 'SQL', category: 'database', level: 'advanced' },
    { id: '3', name: 'Git', category: 'tools', level: 'beginner' },
  ],
  ...over,
} as UserProfile);

const research = (over: Partial<RoleResearch> = {}): RoleResearch => ({
  ...typicalResearch('Razorpay', 'Backend Developer Intern'),
  mode: 'live',
  skills: [
    { name: 'Python', importance: 'must', kind: 'posting' },
    { name: 'SQL', importance: 'must', kind: 'company' },
    { name: 'Go', importance: 'must', kind: 'reported' },
    { name: 'Git', importance: 'must', kind: 'reported' },
    { name: 'Kafka', importance: 'good', kind: 'reported' },
  ],
  eligibility: { minCgpa: 7.5, batches: [2026, 2027], branches: ['CSE', 'IT'], backlogsAllowed: false, notes: [], kind: 'company' },
  ...over,
});

const target = (over: Partial<Target> = {}): Target => {
  const base = { id: 't1', deadline: addDays(START, 55), hoursPerWeek: 8, research: research() };
  return { ...base, company: 'Razorpay', role: 'Backend Developer Intern', createdAt: `${START}T00:00:00Z`, planStart: START, tasks: buildPlan(base, profile(), START), seenOpeningIds: [], ...over };
};

describe('eligibility', () => {
  it('passes, blocks and asks to check each rule', () => {
    const items = checkEligibility(research(), profile());
    expect(items.find((i) => i.label.startsWith('CGPA'))?.status).toBe('ok');
    expect(items.find((i) => i.label.startsWith('Batch'))?.status).toBe('ok');
    expect(items.find((i) => i.label.startsWith('Branch'))?.status).toBe('ok');
    expect(items.find((i) => i.label === 'No active backlogs')?.status).toBe('check');
    const blocked = checkEligibility(research(), profile({ cgpa: 7.2, graduationYear: 2028, branch: 'Mechanical' }));
    expect(blocked.filter((i) => i.status === 'blocked').map((i) => i.label.split(' ')[0])).toEqual(['CGPA', 'Batch', 'Branch:']);
  });
});

describe('skill gap', () => {
  it('treats beginner-level skills as still missing', () => {
    const gap = skillGap(research(), profile());
    expect(gap.have.map((s) => s.name)).toEqual(['Python', 'SQL']);
    expect(gap.missing.map((s) => s.name)).toEqual(['Go', 'Git', 'Kafka']);
  });
});

describe('plan', () => {
  it('spans the weeks to the deadline, never exceeding it, with late tasks at the end', () => {
    const t = target();
    expect(planWeeks(START, t.deadline)).toBe(8);
    expect(t.tasks.every((x) => x.due <= t.deadline && x.due >= START)).toBe(true);
    const lastWeek = Math.max(...t.tasks.map((x) => x.week));
    expect(t.tasks.filter((x) => x.kind === 'mock').every((x) => x.week >= lastWeek - 1)).toBe(true);
    expect(t.tasks.some((x) => x.title === 'Learn Go')).toBe(true);
    expect(t.tasks.some((x) => x.title.startsWith('Learn Python'))).toBe(false); // already has it
    expect(t.tasks.some((x) => x.kind === 'project')).toBe(true);
    expect(t.tasks.filter((x) => x.kind === 'mock').every((x) => x.href?.startsWith('/interviews?target=t1&round='))).toBe(true);
  });

  it('respects weekly hours until the plan has to overflow into the last week', () => {
    const t = target({ hoursPerWeek: 4 });
    const byWeek = new Map<number, number>();
    for (const x of t.tasks) byWeek.set(x.week, (byWeek.get(x.week) ?? 0) + x.minutes);
    const last = Math.max(...byWeek.keys());
    for (const [w, m] of byWeek) if (w !== last && w < last - 1) expect(m).toBeLessThanOrEqual(4 * 60 + 240);
  });
});

describe('replan', () => {
  it('moves missed tasks forward and keeps finished ones', () => {
    let t = target();
    t = { ...t, tasks: t.tasks.map((x, i) => (i === 0 ? { ...x, done: true } : x)) };
    const today = addDays(START, 15); // week 3, two weeks missed
    const before = t.tasks.filter((x) => !x.done && x.due < today).length;
    expect(before).toBeGreaterThan(0);
    const r = replan(t, today);
    expect(r.tasks.filter((x) => !x.done && x.due < today)).toHaveLength(0);
    expect(r.tasks.find((x) => x.id === t.tasks[0].id)?.done).toBe(true);
    expect(r.tasks.some((x) => x.rescheduled)).toBe(true);
    expect(r.tasks.every((x) => x.due <= t.deadline)).toBe(true);
    expect(replan(r, today)).toBe(r); // nothing overdue: unchanged
  });

  it('reflows everything when the deadline or hours change', () => {
    const t = target();
    const r = replan({ ...t, deadline: addDays(START, 100) }, START, true);
    expect(Math.max(...r.tasks.map((x) => x.week))).toBeGreaterThan(Math.max(...t.tasks.map((x) => x.week)) - 1);
    expect(r.tasks.every((x) => x.due <= addDays(START, 100))).toBe(true);
  });
});

describe('forecast', () => {
  it('uses planned hours in week one and real pace after', () => {
    const t = target();
    const f0 = forecast(t, profile(), START);
    expect(f0.paceBasis).toBe('planned');
    expect(f0.readinessNow).toBeGreaterThan(0); // credit for Python and SQL
    const idle = forecast(t, profile(), addDays(START, 21));
    expect(idle.paceBasis).toBe('actual');
    expect(idle.status).toBe('off-track');
    expect(idle.advice).toMatch(/hours a week/);
  });

  it('is on track when work keeps pace with the plan', () => {
    const t = target();
    const today = addDays(START, 21);
    const done = { ...t, tasks: t.tasks.map((x) => (x.week <= 2 ? { ...x, done: true } : x)) };
    const f = forecast(done, profile(), today);
    expect(['on-track', 'at-risk']).toContain(f.status);
    expect(f.projected).toBeGreaterThanOrEqual(f.readinessNow);
    const all = { ...t, tasks: t.tasks.map((x) => ({ ...x, done: true })) };
    expect(forecast(all, profile(), today).status).toBe('done');
  });

  it('lists this week and overdue tasks as current', () => {
    const t = target();
    expect(thisWeekTasks(t, START).every((x) => x.week === 0)).toBe(true);
    expect(thisWeekTasks(t, addDays(START, 8)).some((x) => x.week === 0)).toBe(true);
    expect(daysBetween(START, t.deadline)).toBe(55);
  });
});

describe('openings', () => {
  it('matches company and role words, not just company', () => {
    const t = { company: 'Razorpay', role: 'Backend Developer Intern' };
    expect(openingMatches(t, { company: 'Razorpay Software Private Limited', title: 'Backend Developer Intern - Payments' })).toBe(true);
    expect(openingMatches(t, { company: 'Razorpay', title: 'Senior Product Designer' })).toBe(false);
    expect(openingMatches(t, { company: 'Rapido', title: 'Backend Developer Intern' })).toBe(false);
  });
});

describe('research cleaning', () => {
  it('keeps valid fields, drops junk and never trusts model-written URLs', () => {
    const raw = {
      summary: 'Builds payment APIs.',
      eligibility: { minCgpa: 75, batches: [2027, 'x', 1990], branches: ['CSE'], backlogsAllowed: false, kind: 'hacked' },
      skills: [{ name: 'Go', importance: 'must', kind: 'company' }, { name: 'go', importance: 'good' }, { name: '' }, { name: 'Kafka', importance: 'good', kind: 'reported' }, { name: 'SQL' }],
      rounds: [{ name: 'Online assessment', topics: ['DP'], sampleQuestions: ['Q1'], kind: 'reported', url: 'https://evil.example' }],
      projects: [{ title: 'Payment retry service', steps: ['Design', 'Build'], resumeBullet: 'Built [X]' }],
    };
    const r = sanitiseResearch(raw, 'Razorpay', 'Backend Intern', [{ title: 'Careers', url: 'https://razorpay.com/jobs' }, { title: 'bad', url: 'javascript:alert(1)' }]);
    expect(r.eligibility.minCgpa).toBeUndefined();
    expect(r.eligibility.batches).toEqual([2027]);
    expect(r.eligibility.kind).toBe('reported');
    expect(r.skills.map((s) => s.name)).toEqual(['Go', 'Kafka', 'SQL']);
    expect(r.sources).toEqual([{ title: 'Careers', url: 'https://razorpay.com/jobs' }]);
    expect(JSON.stringify(r)).not.toContain('evil.example');
  });

  it('falls back to a labelled typical profile', () => {
    const r = typicalResearch('Zoho', 'Frontend Developer');
    expect(r.mode).toBe('fallback');
    expect(r.skills.every((s) => s.kind === 'typical')).toBe(true);
    expect(r.skills.some((s) => s.name === 'React')).toBe(true);
    expect(r.rounds.length).toBeGreaterThan(1);
    expect(normaliseKey('  Razorpay  Software ')).toBe('razorpay software');
  });
});
