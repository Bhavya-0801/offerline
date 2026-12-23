// Target-role preparation: eligibility, skill gap, a dated week-by-week plan
// that reshuffles itself when the student falls behind, and an honest forecast
// of how ready they will be by their deadline. Pure functions, no network.
import type { RoleResearch, Target, TargetTask, UserProfile, SourceKind } from './types';
import { findUserSkill } from './skills';

const DAY = 86_400_000;

// ---------------------------------------------------------------- dates

/** Today's date in India (YYYY-MM-DD). */
export function todayIST(now = new Date()): string {
  return new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}
export function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export const SOURCE_LABEL: Record<SourceKind, string> = {
  posting: 'From the live posting',
  company: "From the company's own site",
  reported: 'Commonly reported (unverified)',
  typical: 'Typical for this role',
};

// ---------------------------------------------------------------- eligibility

export type EligibilityStatus = 'ok' | 'blocked' | 'check';
export interface EligibilityItem {
  label: string;
  status: EligibilityStatus;
  detail: string;
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const BRANCH_ALIASES: Record<string, string[]> = {
  cse: ['computer science', 'computer engineering', 'cse', 'cs', 'computer science and engineering', 'information technology', 'it'],
  it: ['information technology', 'it', 'computer science', 'cse'],
  ece: ['electronics', 'ece', 'electronics and communication', 'electronics and telecommunication', 'entc'],
  eee: ['electrical', 'eee', 'electrical and electronics'],
  mech: ['mechanical', 'mech'],
  civil: ['civil'],
};

function branchMatches(student: string, allowed: string[]): boolean {
  const s = norm(student);
  if (!s) return false;
  return allowed.some((a) => {
    const n = norm(a);
    if (!n) return false;
    if (/\b(all|any)\b/.test(n)) return true;
    if (s.includes(n) || n.includes(s)) return true;
    const group = Object.values(BRANCH_ALIASES).find((g) => g.some((x) => n.includes(x)));
    return Boolean(group && group.some((x) => s === x || s.includes(x)));
  });
}

export function checkEligibility(research: RoleResearch, profile: UserProfile): EligibilityItem[] {
  const e = research.eligibility;
  const items: EligibilityItem[] = [];
  const src = SOURCE_LABEL[e.kind].toLowerCase();

  if (typeof e.minCgpa === 'number' && e.minCgpa > 0) {
    if (!profile.cgpa) items.push({ label: `CGPA ${e.minCgpa}+`, status: 'check', detail: 'Add your CGPA on your profile to check this.' });
    else if (profile.cgpa >= e.minCgpa) items.push({ label: `CGPA ${e.minCgpa}+`, status: 'ok', detail: `You have ${profile.cgpa}.` });
    else items.push({ label: `CGPA ${e.minCgpa}+`, status: 'blocked', detail: `You have ${profile.cgpa}. This cut-off is ${src}; confirm it before giving up, and raise your CGPA if you can.` });
  }
  if (e.batches?.length) {
    const list = [...new Set(e.batches)].sort().join(', ');
    if (!profile.graduationYear) items.push({ label: `Batch ${list}`, status: 'check', detail: 'Add your graduation year on your profile.' });
    else if (e.batches.includes(profile.graduationYear)) items.push({ label: `Batch ${list}`, status: 'ok', detail: `You graduate in ${profile.graduationYear}.` });
    else items.push({ label: `Batch ${list}`, status: 'blocked', detail: `You graduate in ${profile.graduationYear}. Batch rules change every hiring season, so check the next cycle.` });
  }
  if (e.branches?.length) {
    const list = e.branches.slice(0, 4).join(', ');
    if (!profile.branch) items.push({ label: `Branch: ${list}`, status: 'check', detail: 'Add your branch on your profile.' });
    else if (branchMatches(profile.branch, e.branches)) items.push({ label: `Branch: ${list}`, status: 'ok', detail: `Your branch: ${profile.branch}.` });
    else items.push({ label: `Branch: ${list}`, status: 'blocked', detail: `Your branch (${profile.branch}) may not be included. Many companies make exceptions for strong candidates; check with your placement cell.` });
  }
  if (e.backlogsAllowed === false) {
    items.push({ label: 'No active backlogs', status: 'check', detail: 'Clear any active backlogs before the drive.' });
  }
  for (const note of e.notes.slice(0, 3)) items.push({ label: note, status: 'check', detail: SOURCE_LABEL[e.kind] });
  return items;
}

// ---------------------------------------------------------------- skills

export interface SkillGap {
  have: RoleResearch['skills'];
  missing: RoleResearch['skills'];
}

export function skillGap(research: RoleResearch, profile: UserProfile): SkillGap {
  const have: RoleResearch['skills'] = [];
  const missing: RoleResearch['skills'] = [];
  for (const s of research.skills) {
    const mine = findUserSkill(profile.skills, s.name);
    if (mine && mine.level !== 'beginner') have.push(s);
    else missing.push(s);
  }
  return { have, missing };
}

// ---------------------------------------------------------------- plan

const MIN: Record<string, number> = { mustLearn: 240, mustPractise: 150, good: 150, dsa: 120, round: 90, projectStep: 180, mock: 45, resume: 60, apply: 30 };

const DSA_TOPICS = ['Arrays & Hashing', 'Two Pointers', 'Sliding Window', 'Stack', 'Binary Search', 'Linked List', 'Trees', 'Graphs', 'Dynamic Programming', 'Heap / Priority Queue', 'Intervals', 'Backtracking'];

let seq = 0;
const tid = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

function isCodingRound(r: RoleResearch['rounds'][number]) {
  return /(online|coding|assessment|\boa\b|dsa|programming|hackerrank|technical test)/i.test(`${r.name} ${r.format} ${r.topics.join(' ')}`);
}

/** Every task the student needs, in the order they should be done. `late` tasks belong at the end. */
function taskPool(research: RoleResearch, profile: UserProfile, weeks: number, targetId: string): { early: TargetTask[]; late: TargetTask[] } {
  const early: TargetTask[] = [];
  const late: TargetTask[] = [];
  const base = { week: 0, due: '', done: false } as const;
  const { missing } = skillGap(research, profile);

  for (const s of missing.filter((x) => x.importance === 'must')) {
    early.push({ ...base, id: tid('skill'), kind: 'skill', skill: s.name, minutes: MIN.mustLearn, title: `Learn ${s.name}`, detail: s.why || `Required for ${research.role} at ${research.company}. Cover the fundamentals with one good course or the official docs.` });
    early.push({ ...base, id: tid('skill'), kind: 'skill', skill: s.name, minutes: MIN.mustPractise, title: `Practise ${s.name} hands-on`, detail: `Build a small exercise that uses ${s.name}; you should be able to explain every line.` });
  }

  const coding = research.rounds.some(isCodingRound);
  if (coding) {
    const sessions = Math.min(DSA_TOPICS.length, Math.max(3, Math.round(weeks * 0.8)));
    for (let i = 0; i < sessions; i++) {
      early.push({ ...base, id: tid('dsa'), kind: 'dsa', minutes: MIN.dsa, title: `DSA: solve 4 ${DSA_TOPICS[i]} problems`, detail: 'Timed, without hints first. Note the pattern each problem uses.', href: '/practice' });
    }
  }

  research.projects.slice(0, weeks >= 8 ? 2 : 1).forEach((p, pi) => {
    p.steps.slice(0, 5).forEach((step, si) => {
      early.push({ ...base, id: tid('proj'), kind: 'project', projectIndex: pi, minutes: MIN.projectStep, title: `${p.title}: ${step}`, detail: si === 0 ? p.description : undefined });
    });
  });

  for (const s of missing.filter((x) => x.importance === 'good')) {
    early.push({ ...base, id: tid('skill'), kind: 'skill', skill: s.name, minutes: MIN.good, title: `Get familiar with ${s.name}`, detail: s.why });
  }

  research.rounds.forEach((r, ri) => {
    if (!isCodingRound(r) && r.topics.length) {
      early.push({ ...base, id: tid('round'), kind: 'round', roundIndex: ri, minutes: MIN.round, title: `Prepare for the ${r.name}`, detail: `Topics: ${r.topics.slice(0, 6).join(', ')}.` });
    }
  });

  late.push({ ...base, id: tid('resume'), kind: 'resume', minutes: MIN.resume, title: `Tailor your resume for ${research.company}`, detail: 'Add your project line, then run Resume match against the posting.', href: '/resume' });
  research.rounds.forEach((r, ri) => {
    late.push({ ...base, id: tid('mock'), kind: 'mock', roundIndex: ri, minutes: MIN.mock, title: `Mock interview: ${research.company} ${r.name}`, href: `/interviews?target=${encodeURIComponent(targetId)}&round=${ri}` });
  });
  late.push({ ...base, id: tid('apply'), kind: 'apply', minutes: MIN.apply, title: research.openings.length ? `Apply to ${research.company}` : `Check if ${research.company} has opened applications`, href: research.openings[0]?.url });
  return { early, late };
}

/** Lay tasks out across weeks: early tasks fill from the start, late ones are pinned to the final weeks. */
function schedule(early: TargetTask[], late: TargetTask[], start: string, weeks: number, capacity: number): TargetTask[] {
  const out: TargetTask[] = [];
  const load = new Array(weeks).fill(0);
  // Reserve the last weeks for late tasks
  const lateStart = Math.max(0, weeks - Math.max(1, Math.ceil(weeks / 4)));
  let w = lateStart;
  for (const t of late) {
    while (w < weeks - 1 && load[w] + t.minutes > capacity) w++;
    load[w] += t.minutes;
    out.push({ ...t, week: w });
  }
  w = 0;
  for (const t of early) {
    while (w < weeks - 1 && load[w] + t.minutes > capacity) w++;
    load[w] += t.minutes;
    out.push({ ...t, week: w });
  }
  return out
    .map((t) => ({ ...t, due: minDate(addDays(start, t.week * 7 + 6), addDays(start, weeks * 7 - 1)) }))
    .sort((a, b) => a.week - b.week || kindOrder(a.kind) - kindOrder(b.kind));
}

function minDate(a: string, b: string) {
  return a < b ? a : b;
}
const KIND_ORDER = ['skill', 'dsa', 'project', 'round', 'resume', 'mock', 'apply'];
const kindOrder = (k: string) => KIND_ORDER.indexOf(k);

export function planWeeks(start: string, deadline: string): number {
  return Math.max(1, Math.ceil((daysBetween(start, deadline) + 1) / 7));
}

export function buildPlan(target: Pick<Target, 'id' | 'deadline' | 'hoursPerWeek' | 'research'>, profile: UserProfile, start = todayIST()): TargetTask[] {
  const weeks = planWeeks(start, target.deadline);
  const { early, late } = taskPool(target.research, profile, weeks, target.id);
  const plan = schedule(early, late, start, weeks, target.hoursPerWeek * 60);
  // the deadline itself is the last due date
  return plan.map((t) => (t.due > target.deadline ? { ...t, due: target.deadline } : t));
}

/**
 * Missed tasks don't pile up: anything overdue is spread again across the
 * remaining weeks, starting this week, without moving finished work.
 */
export function replan(target: Target, today = todayIST(), force = false): Target {
  const overdue = target.tasks.filter((t) => !t.done && t.due < today);
  if ((!overdue.length && !force) || today > target.deadline) return target;
  const pending = target.tasks.filter((t) => !t.done);
  const done = target.tasks.filter((t) => t.done);
  const thisWeek = Math.max(0, Math.floor(daysBetween(target.planStart, today) / 7));
  const weeks = planWeeks(target.planStart, target.deadline);
  const capacity = target.hoursPerWeek * 60;
  const lateKinds = new Set(['resume', 'mock', 'apply']);
  const load = new Array(weeks).fill(0);
  for (const t of done) if (t.week >= thisWeek) load[t.week] += t.minutes;
  const placeFrom = (t: TargetTask, from: number) => {
    let w = Math.min(from, weeks - 1);
    while (w < weeks - 1 && load[w] + t.minutes > capacity) w++;
    load[w] += t.minutes;
    return w;
  };
  const late = pending.filter((t) => lateKinds.has(t.kind));
  const early = pending.filter((t) => !lateKinds.has(t.kind));
  const lateStart = Math.max(thisWeek, weeks - Math.max(1, Math.ceil(weeks / 4)));
  const moved = new Map<string, number>();
  for (const t of late) moved.set(t.id, placeFrom(t, Math.max(lateStart, t.week)));
  for (const t of early) moved.set(t.id, placeFrom(t, thisWeek));
  const last = target.deadline;
  const tasks = target.tasks
    .map((t) => {
      if (t.done) return t;
      const week = moved.get(t.id)!;
      const due = minDate(addDays(target.planStart, week * 7 + 6), last);
      return { ...t, week, due, rescheduled: force ? t.rescheduled : t.rescheduled || due > t.due };
    })
    .sort((a, b) => a.week - b.week || Number(a.done) - Number(b.done) || kindOrder(a.kind) - kindOrder(b.kind));
  return { ...target, tasks, replannedAt: new Date().toISOString() };
}

// ---------------------------------------------------------------- forecast

export interface Forecast {
  readinessNow: number; // 0-100
  projected: number; // 0-100 by the deadline at the current pace
  status: 'done' | 'on-track' | 'at-risk' | 'off-track' | 'past';
  daysLeft: number;
  paceMinutesPerWeek: number;
  paceBasis: 'actual' | 'planned';
  remainingMinutes: number;
  neededHoursPerWeek: number;
  advice: string;
}

/** Credit for skills the student already has (they produce no tasks). */
function existingCredit(research: RoleResearch, profile: UserProfile): number {
  return skillGap(research, profile).have.reduce((sum, s) => sum + (s.importance === 'must' ? MIN.mustLearn + MIN.mustPractise : MIN.good), 0);
}

export function forecast(target: Target, profile: UserProfile, today = todayIST()): Forecast {
  const total = target.tasks.reduce((s, t) => s + t.minutes, 0);
  const done = target.tasks.filter((t) => t.done).reduce((s, t) => s + t.minutes, 0);
  const credit = existingCredit(target.research, profile);
  const units = Math.max(1, total + credit);
  const readinessNow = Math.round(((done + credit) / units) * 100);
  const daysLeft = Math.max(0, daysBetween(today, target.deadline));
  const remainingMinutes = total - done;
  const elapsedDays = Math.max(0, daysBetween(target.planStart, today));

  // Pace: real pace once a week has passed, the planned hours before that
  const planned = target.hoursPerWeek * 60;
  const paceBasis: Forecast['paceBasis'] = elapsedDays >= 7 ? 'actual' : 'planned';
  const pace = paceBasis === 'actual' ? (done / elapsedDays) * 7 : planned;
  const projectedDone = Math.min(total, done + (pace / 7) * daysLeft);
  const projected = Math.round(((projectedDone + credit) / units) * 100);
  const weeksLeft = Math.max(daysLeft / 7, 1 / 7);
  const neededHoursPerWeek = Math.round((remainingMinutes / weeksLeft / 60) * 10) / 10;

  let status: Forecast['status'];
  let advice: string;
  if (remainingMinutes <= 0) {
    status = 'done';
    advice = 'Every task in your plan is done. Keep practising mocks until the drive.';
  } else if (today > target.deadline) {
    status = 'past';
    advice = 'Your deadline has passed. Set a new one to get a fresh plan.';
  } else if (projected >= 85) {
    status = 'on-track';
    advice = paceBasis === 'planned'
      ? `If you keep to ${target.hoursPerWeek} hours a week you'll finish the plan in time.`
      : 'At your current pace you’ll be ready by your deadline. Keep going.';
  } else if (projected >= 65) {
    status = 'at-risk';
    advice = `You need about ${neededHoursPerWeek} hours a week to finish. Add a little time, or skip the nice-to-have skills.`;
  } else {
    status = 'off-track';
    const extraWeeks = pace > 0 ? Math.ceil(remainingMinutes / pace - daysLeft / 7) : null;
    advice = extraWeeks && extraWeeks > 0
      ? `At this pace you won’t be ready in time. You’d need about ${neededHoursPerWeek} hours a week, or move your deadline by about ${extraWeeks} week${extraWeeks === 1 ? '' : 's'}.`
      : `You haven’t completed any tasks yet. You’d need about ${neededHoursPerWeek} hours a week from now.`;
  }
  return { readinessNow, projected: Math.max(readinessNow, projected), status, daysLeft, paceMinutesPerWeek: Math.round(pace), paceBasis, remainingMinutes, neededHoursPerWeek, advice };
}

export const STATUS_TONE: Record<Forecast['status'], string> = {
  done: 'bg-[#050505] text-[#ECE6DC] border-[#050505]',
  'on-track': 'bg-[#1F7A4D]/10 text-[#17603C] border-[#1F7A4D]/30',
  'at-risk': 'bg-[#B87A0A]/10 text-[#8A5A00] border-[#B87A0A]/30',
  'off-track': 'bg-[#B42318]/10 text-[#B42318] border-[#B42318]/30',
  past: 'bg-[#E2DACD] text-slate-400 border-[#C9BFAE]',
};

export const STATUS_LABEL: Record<Forecast['status'], string> = {
  done: 'Plan complete',
  'on-track': 'On track',
  'at-risk': 'At risk',
  'off-track': 'Off track',
  past: 'Deadline passed',
};

/** Tasks to show today: this week's unfinished tasks, then anything overdue. */
export function thisWeekTasks(target: Target, today = todayIST()): TargetTask[] {
  const week = Math.max(0, Math.floor(daysBetween(target.planStart, today) / 7));
  return target.tasks.filter((t) => !t.done && t.week <= week);
}

// ---------------------------------------------------------------- openings

/** Does an open listing look like this target? (company and role words) */
export function openingMatches(target: Pick<Target, 'company' | 'role'>, listing: { company: string; title: string }): boolean {
  const c = norm(target.company);
  const lc = norm(listing.company);
  if (!c || !lc || !(lc.includes(c) || c.includes(lc))) return false;
  const stop = new Set(['and', 'the', 'of', 'for', 'role', 'position', 'job', 'india']);
  const words = norm(target.role).split(' ').filter((w) => w.length > 2 && !stop.has(w));
  if (!words.length) return true;
  const title = norm(listing.title);
  const hits = words.filter((w) => title.includes(w)).length;
  return hits >= Math.min(2, words.length);
}
