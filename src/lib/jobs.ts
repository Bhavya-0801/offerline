import type { JobListing, JobSource, JobTrustFlag, UserSkill } from './types';
import { extractSkillsFromText, findUserSkill } from './skills';

/** Columns the job board reads from public.jobs. */
export const JOB_COLUMNS =
  'id,source,title,company,company_logo,location,cities,work_mode,employment_type,level,salary_min,salary_max,salary_period,skills,eligibility,excerpt,url,posted_at,deadline,applicants,views,verified_employer,trust_score,trust_flags,first_seen,is_active';

export interface JobRow {
  id: string;
  source: string;
  title: string;
  company: string;
  company_logo: string | null;
  location: string;
  cities: string[] | null;
  work_mode: string;
  employment_type: string;
  level: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_period: string | null;
  skills: string[] | null;
  eligibility: string[] | null;
  excerpt: string;
  url: string;
  posted_at: string;
  deadline: string | null;
  applicants: number | null;
  views: number | null;
  verified_employer: boolean;
  trust_score: number;
  trust_flags: JobTrustFlag[] | null;
  first_seen: string;
  is_active: boolean;
}

const SOURCE_NAMES: Record<string, JobSource> = {
  unstop: 'Unstop', greenhouse: 'Greenhouse', lever: 'Lever', ashby: 'Ashby', himalayas: 'Himalayas',
};

const https = (v: string | null | undefined) => (v && /^https:\/\//.test(v) ? v : undefined);

export function rowToJob(r: JobRow): JobListing {
  const monthly = r.salary_max ? (r.salary_period === 'year' ? r.salary_max / 12 : r.salary_max) : undefined;
  return {
    id: r.id,
    title: r.title,
    company: r.company,
    companyLogo: https(r.company_logo),
    location: r.location,
    cities: r.cities ?? [],
    remote: r.work_mode === 'remote',
    workMode: (['onsite', 'remote', 'hybrid'].includes(r.work_mode) ? r.work_mode : 'onsite') as JobListing['workMode'],
    employmentType: (['internship', 'full_time', 'part_time', 'contract'].includes(r.employment_type) ? r.employment_type : 'full_time') as JobListing['employmentType'],
    level: (['intern', 'entry', 'mid', 'senior'].includes(r.level) ? r.level : 'mid') as JobListing['level'],
    salary: formatInrPay(r.salary_min, r.salary_max, r.salary_period),
    salaryMonthly: monthly,
    tags: r.skills ?? [],
    eligibility: r.eligibility ?? [],
    excerpt: r.excerpt,
    url: r.url,
    source: SOURCE_NAMES[r.source] ?? 'Unstop',
    verifiedEmployer: r.verified_employer,
    postedAt: r.posted_at,
    firstSeen: r.first_seen,
    deadline: r.deadline ?? undefined,
    applicants: r.applicants ?? undefined,
    views: r.views ?? undefined,
    trustScore: r.trust_score,
    trustFlags: Array.isArray(r.trust_flags) ? r.trust_flags : [],
    active: r.is_active,
  };
}

function inr(n: number): string {
  if (n >= 100_000) {
    const lakh = n / 100_000;
    return `${lakh >= 10 ? Math.round(lakh) : Number(lakh.toFixed(1))}L`;
  }
  if (n >= 1000) return `${Number((n / 1000).toFixed(n >= 10_000 ? 0 : 1))}k`;
  return String(Math.round(n));
}

/** ₹25k/month, ₹3–4.2 LPA */
export function formatInrPay(min: number | null | undefined, max: number | null | undefined, period: string | null | undefined): string | undefined {
  const lo = min && min > 0 ? min : undefined;
  const hi = max && max > 0 ? max : undefined;
  if (!lo && !hi) return undefined;
  if (period === 'year') {
    const a = lo ? inr(lo).replace('L', '') : undefined;
    const b = hi ? inr(hi).replace('L', '') : undefined;
    const isLakh = (hi ?? lo ?? 0) >= 100_000;
    if (!isLakh) return `₹${lo && hi && lo !== hi ? `${inr(lo)}–${inr(hi)}` : inr((hi ?? lo)!)}/year`;
    return `₹${a && b && a !== b ? `${a}–${b}` : (b ?? a)} LPA`;
  }
  return `₹${lo && hi && lo !== hi ? `${inr(lo)}–${inr(hi)}` : inr((hi ?? lo)!)}/month`;
}

export const EMPLOYMENT_LABEL: Record<JobListing['employmentType'], string> = {
  internship: 'Internship', full_time: 'Full-time', part_time: 'Part-time', contract: 'Contract',
};
export const LEVEL_LABEL: Record<JobListing['level'], string> = {
  intern: 'Intern', entry: 'Entry level', mid: 'Mid level', senior: 'Senior',
};
export const WORK_MODE_LABEL: Record<JobListing['workMode'], string> = {
  onsite: 'On-site', remote: 'Remote', hybrid: 'Hybrid',
};

// ---------------------------------------------------------------------------
// Offerline Odds: one number for "is this worth my application?"
// Trust (scam + ghost-job signals), fit with your skills, competition
// (applicants on Unstop) and freshness.

export interface OddsPart {
  key: 'trust' | 'fit' | 'competition' | 'freshness';
  label: string;
  score: number; // 0..100
  note: string;
}
export interface Odds {
  score: number;
  band: 'strong' | 'fair' | 'long';
  bandLabel: string;
  parts: OddsPart[];
  matched: string[];
  missing: string[];
}

const DAY = 86_400_000;

export function jobSkillMatch(job: JobListing, skills: UserSkill[]): { matched: string[]; missing: string[]; required: string[] } {
  const text = `${job.title} ${job.tags.join(' ')} ${job.excerpt}`;
  const required = [...new Set([...job.tags, ...extractSkillsFromText(text)])].slice(0, 14);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const req of required) {
    const mine = findUserSkill(skills, req);
    if (mine) matched.push(mine.name);
    else missing.push(req);
  }
  return { matched: [...new Set(matched)], missing, required };
}

export function competitionScore(applicants: number | undefined): { score: number; note: string } {
  if (applicants == null) return { score: 60, note: 'Applicant count not published by this source.' };
  if (applicants < 25) return { score: 100, note: `${applicants} applied so far — early.` };
  if (applicants < 100) return { score: 80, note: `${applicants} applied so far.` };
  if (applicants < 300) return { score: 60, note: `${applicants} applied — busy.` };
  if (applicants < 1000) return { score: 40, note: `${applicants.toLocaleString('en-IN')} applied — crowded.` };
  return { score: 20, note: `${applicants.toLocaleString('en-IN')} applied — very crowded.` };
}

export function freshnessScore(postedAt: string, now = Date.now()): { score: number; note: string } {
  const days = Math.max(0, Math.floor((now - Date.parse(postedAt)) / DAY));
  if (days < 2) return { score: 100, note: days === 0 ? 'Posted today.' : 'Posted yesterday.' };
  if (days < 7) return { score: 85, note: `Posted ${days} days ago.` };
  if (days < 21) return { score: 65, note: `Posted ${days} days ago.` };
  if (days < 45) return { score: 45, note: `Posted ${days} days ago — apply soon or skip.` };
  return { score: 25, note: `Open ${days} days — may already be filled.` };
}

const ROLE_STOPWORDS = new Set(['and', 'the', 'for', 'with', 'role', 'intern', 'junior', 'senior', 'associate', 'trainee', 'level', 'entry']);

/** Words from the user's target roles that a relevant job title would contain. */
export function roleKeywords(roles: string[]): string[] {
  const words = roles.flatMap((r) => r.toLowerCase().split(/[^a-z0-9+#.]+/)).filter((w) => w.length >= 2 && !ROLE_STOPWORDS.has(w));
  const extra: string[] = [];
  if (words.some((w) => ['backend', 'frontend', 'full', 'fullstack', 'software', 'sde', 'web', 'mobile', 'android', 'ios'].includes(w))) {
    extra.push('developer', 'engineer', 'sde', 'software');
  }
  if (words.some((w) => ['data', 'analyst', 'analytics', 'ml', 'ai', 'machine'].includes(w))) extra.push('data', 'analyst', 'ml', 'ai');
  return [...new Set([...words, ...extra])];
}

export function computeOdds(job: JobListing, skills: UserSkill[], now = Date.now(), roles: string[] = []): Odds {
  const { matched, missing, required } = jobSkillMatch(job, skills);
  const keywords = roleKeywords(roles);
  const title = job.title.toLowerCase();
  const roleHit = keywords.length > 0 && keywords.some((k) => new RegExp(`(^|[^a-z0-9])${k.replace(/[.+#]/g, '\\$&')}([^a-z0-9]|$)`).test(title));

  let fit: number;
  let fitNote: string;
  if (skills.length === 0 && keywords.length === 0) {
    fit = 50;
    fitNote = 'Add skills and target roles on your profile to see your fit.';
  } else {
    const coverage = required.length ? matched.length / required.length : roleHit ? 0.5 : 0;
    fit = Math.round(15 + 65 * coverage + (roleHit ? 20 : 0));
    const skillPart = required.length ? `You have ${matched.length} of ${required.length} skills it mentions` : 'It lists no specific skills';
    fitNote = `${skillPart}${keywords.length ? (roleHit ? ', and it matches your target roles.' : '; it is outside your target roles.') : '.'}`;
  }
  fit = Math.max(0, Math.min(100, fit));

  const trustBad = job.trustFlags.filter((f) => f.tone === 'bad' || f.tone === 'warn');
  const trustNote = job.verifiedEmployer
    ? "On the employer's own careers site."
    : trustBad.length
      ? `${trustBad.length} warning sign${trustBad.length > 1 ? 's' : ''} found.`
      : 'No scam signs found in the post.';

  const comp = competitionScore(job.applicants);
  const fresh = freshnessScore(job.postedAt, now);

  const parts: OddsPart[] = [
    { key: 'fit', label: 'Your fit', score: fit, note: fitNote },
    { key: 'trust', label: 'Trust', score: job.trustScore, note: trustNote },
    { key: 'competition', label: 'Competition', score: comp.score, note: comp.note },
    { key: 'freshness', label: 'Freshness', score: fresh.score, note: fresh.note },
  ];
  let score = Math.round(fit * 0.4 + job.trustScore * 0.3 + comp.score * 0.15 + fresh.score * 0.15);
  // A poor fit is never strong odds, and a serious scam sign is never a good bet.
  if (fit < 45) score = Math.min(score, 60);
  if (job.trustFlags.some((f) => f.tone === 'bad')) score = Math.min(score, 35);
  score = Math.max(0, Math.min(100, score));
  const band = score >= 72 ? 'strong' : score >= 50 ? 'fair' : 'long';
  return {
    score,
    band,
    bandLabel: band === 'strong' ? 'Strong odds' : band === 'fair' ? 'Fair odds' : 'Long shot',
    parts,
    matched,
    missing: missing.slice(0, 6),
  };
}

export function trustBand(score: number): { label: string; tone: 'good' | 'warn' | 'bad' } {
  if (score >= 80) return { label: 'Looks genuine', tone: 'good' };
  if (score >= 55) return { label: 'Check before applying', tone: 'warn' };
  return { label: 'High risk', tone: 'bad' };
}

// ---------------------------------------------------------------------------
// LinkedIn and Internshala don't allow automated collection, so Offerline links
// to their own search with filters already set instead of copying listings.

export function linkedInSearchUrl(query: string, opts: { internship?: boolean; pastDay?: boolean } = {}): string {
  const p = new URLSearchParams({
    keywords: query || 'software engineer',
    location: 'India',
    geoId: '102713980',
    f_E: opts.internship ? '1' : '1,2',
    sortBy: 'DD',
  });
  if (opts.pastDay !== false) p.set('f_TPR', 'r86400');
  return `https://www.linkedin.com/jobs/search/?${p}`;
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function internshalaSearchUrl(query: string, opts: { internship?: boolean } = {}): string {
  const kind = opts.internship === false ? 'jobs' : 'internships';
  const q = slug(query);
  return q ? `https://internshala.com/${kind}/keywords-${q}/` : `https://internshala.com/${kind}/`;
}

/** Strip characters PostgREST treats as syntax inside or() filters. */
export function safeSearchTerm(q: string): string {
  return q.replace(/[,()*%\\:"']/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}
