// Cleans AI research output into a safe RoleResearch, and builds a labelled
// "typical for this role" fallback when live research isn't available.
// Shared by the API route and the tests (no server-only imports).
import type { RoleResearch, SourceKind, ResearchSource } from './types';
import { ROLE_PROFILES } from './roles';

const KINDS: SourceKind[] = ['posting', 'company', 'reported', 'typical'];
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const strList = (v: unknown, n: number, max: number) =>
  Array.isArray(v) ? [...new Set(v.map((x) => str(x, max)).filter(Boolean))].slice(0, n) : [];
const kind = (v: unknown, fallback: SourceKind = 'reported'): SourceKind => (KINDS.includes(v as SourceKind) ? (v as SourceKind) : fallback);

export function normaliseKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9+#.&]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

/** Validates and trims model output. URLs never come from the model's text, only from search metadata. */
export function sanitiseResearch(raw: unknown, company: string, role: string, sources: ResearchSource[]): RoleResearch {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const el = (r.eligibility && typeof r.eligibility === 'object' ? r.eligibility : {}) as Record<string, unknown>;
  const minCgpa = typeof el.minCgpa === 'number' && el.minCgpa > 0 && el.minCgpa <= 10 ? Math.round(el.minCgpa * 10) / 10 : undefined;
  const batches = Array.isArray(el.batches)
    ? [...new Set(el.batches.map(Number).filter((y) => Number.isInteger(y) && y >= 2020 && y <= 2035))].slice(0, 4)
    : [];
  const skills = (Array.isArray(r.skills) ? r.skills : [])
    .map((s) => {
      const o = (s ?? {}) as Record<string, unknown>;
      return { name: str(o.name, 40), importance: o.importance === 'good' ? ('good' as const) : ('must' as const), kind: kind(o.kind), why: str(o.why, 160) || undefined };
    })
    .filter((s) => s.name)
    .filter((s, i, a) => a.findIndex((x) => x.name.toLowerCase() === s.name.toLowerCase()) === i)
    .slice(0, 14);
  const rounds = (Array.isArray(r.rounds) ? r.rounds : [])
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      return { name: str(o.name, 60), format: str(o.format, 200), topics: strList(o.topics, 8, 60), sampleQuestions: strList(o.sampleQuestions, 4, 220), kind: kind(o.kind) };
    })
    .filter((x) => x.name)
    .slice(0, 6);
  const projects = (Array.isArray(r.projects) ? r.projects : [])
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      return { title: str(o.title, 80), description: str(o.description, 300), skills: strList(o.skills, 6, 40), steps: strList(o.steps, 5, 120), resumeBullet: str(o.resumeBullet, 240) };
    })
    .filter((p) => p.title && p.steps.length)
    .slice(0, 2);
  const season = r.hiringSeason && typeof r.hiringSeason === 'object' ? (r.hiringSeason as Record<string, unknown>) : null;

  const out: RoleResearch = {
    company,
    role,
    researchedAt: new Date().toISOString(),
    mode: 'live',
    summary: str(r.summary, 500),
    hiringSeason: season && str(season.text, 160) ? { text: str(season.text, 160), kind: kind(season.kind) } : undefined,
    eligibility: {
      minCgpa,
      batches: batches.length ? batches : undefined,
      branches: strList(el.branches, 8, 60),
      backlogsAllowed: typeof el.backlogsAllowed === 'boolean' ? el.backlogsAllowed : null,
      notes: strList(el.notes, 3, 140),
      kind: kind(el.kind),
    },
    skills,
    rounds,
    projects,
    sources: sources.filter((s) => /^https:\/\//.test(s.url)).slice(0, 10),
    openings: [],
  };
  // Not enough to plan from: fill the gaps from the typical profile, clearly labelled
  const typical = typicalResearch(company, role);
  if (out.skills.length < 3) out.skills = [...out.skills, ...typical.skills.filter((t) => !out.skills.some((s) => s.name.toLowerCase() === t.name.toLowerCase()))].slice(0, 14);
  if (!out.rounds.length) out.rounds = typical.rounds;
  if (!out.projects.length) out.projects = typical.projects;
  if (!out.summary) out.summary = typical.summary;
  return out;
}

function pickProfile(role: string) {
  const r = role.toLowerCase();
  const by = (id: string) => ROLE_PROFILES.find((p) => p.id === id);
  if (/front ?end|react|ui\b/.test(r)) return by('frontend');
  if (/back ?end|server|api/.test(r)) return by('backend');
  if (/full ?stack/.test(r)) return by('fullstack');
  if (/business analyst/.test(r)) return by('business-analyst');
  if (/data (analyst|analysis)|analyst|business intelligence|\bbi\b/.test(r)) return by('data-analyst');
  if (/machine learning|\bml\b|\bai\b|deep learning|llm/.test(r)) return by('ai-ml');
  if (/data scien/.test(r)) return by('data-scientist');
  if (/devops|cloud|sre|infra|platform/.test(r)) return by('devops');
  return by('swe') ?? ROLE_PROFILES[0];
}

/** Labelled "typical for this role" research, used when live research isn't available. */
export function typicalResearch(company: string, role: string): RoleResearch {
  const p = pickProfile(role)!;
  const coding = !/product manager|\bapm\b|analyst/i.test(role);
  return {
    company,
    role,
    researchedAt: new Date().toISOString(),
    mode: 'fallback',
    summary: `${p.title} roles usually focus on ${p.requiredSkills.filter((s) => s.required).map((s) => s.skill).slice(0, 4).join(', ')}. This is a general guide for the role, not specific to ${company}.`,
    eligibility: { minCgpa: p.minCGPA || undefined, notes: [], kind: 'typical', backlogsAllowed: null },
    skills: [
      ...p.requiredSkills.map((s) => ({ name: s.skill, importance: s.required ? ('must' as const) : ('good' as const), kind: 'typical' as const })),
      ...p.niceToHave.slice(0, 3).map((n) => ({ name: n, importance: 'good' as const, kind: 'typical' as const })),
    ].slice(0, 12),
    rounds: [
      ...(coding ? [{ name: 'Online assessment', format: '60–90 minute coding test with 2–3 problems, sometimes MCQs on CS fundamentals', topics: ['Arrays', 'Strings', 'Hashing', 'Trees', 'Dynamic programming'], sampleQuestions: [], kind: 'typical' as const }] : []),
      { name: 'Technical interview', format: '45–60 minutes on problem solving, your projects and core subjects', topics: coding ? ['Data structures', 'OOP', 'DBMS', 'Operating systems', 'Your projects'] : ['Case questions', 'Metrics', 'Your projects'], sampleQuestions: ['Walk me through the hardest bug you fixed in one of your projects.'], kind: 'typical' },
      { name: 'HR interview', format: '20–30 minutes on motivation, teamwork and fit', topics: ['Why this company', 'Strengths and weaknesses', 'Relocation and joining date'], sampleQuestions: [`Why do you want to join ${company}?`, 'Tell me about a time you disagreed with a teammate.'], kind: 'typical' },
    ],
    projects: [{
      title: `${p.title} portfolio project`,
      description: `A small but complete project that uses the core ${p.title.toLowerCase()} skills, deployed so interviewers can try it.`,
      skills: p.requiredSkills.filter((s) => s.required).map((s) => s.skill).slice(0, 4),
      steps: ['Pick a real problem and write a one-page spec', 'Build the core feature end to end', 'Add tests and handle errors', 'Deploy it and write a clear README', 'Add the resume line and demo link'],
      resumeBullet: `Built and deployed a [project] using ${p.requiredSkills.filter((s) => s.required).map((s) => s.skill).slice(0, 3).join(', ')} that [result, e.g. serves N users / cuts X by Y%].`,
    }],
    sources: [],
    openings: [],
  };
}
