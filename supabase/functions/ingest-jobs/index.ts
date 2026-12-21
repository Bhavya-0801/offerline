// ingest-jobs: pulls live India listings into public.jobs.
//   ?group=fast  -> Unstop (jobs + internships) and Himalayas (remote, open to India)   every 10 min
//   ?group=ats   -> employers' own Greenhouse / Lever / Ashby boards, India locations   every 30 min
// Called by pg_cron through pg_net. Anyone can call the URL, so each source has a
// minimum interval enforced in the database (public.ingest_due).
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  assessTrust, dedupeKey, htmlToText, indiaCities, isIndiaLocation, levelFromTitle,
} from './trust.ts';

const UA = 'Mozilla/5.0 (compatible; OfferlineBot/1.0; +https://offerline-app.vercel.app)';
const MAX_EXCERPT = 400;

type Row = Record<string, unknown>;
interface Job {
  id: string; title: string; company: string; company_logo: string | null; location: string; cities: string[];
  work_mode: string; employment_type: string; level: string; salary_min: number | null; salary_max: number | null;
  salary_period: string | null; skills: string[]; eligibility: string[]; excerpt: string; url: string;
  posted_at: string; deadline: string | null; applicants: number | null; views: number | null;
  verified_employer: boolean; trust_score: number; trust_flags: unknown[]; dedupe_key: string;
}

const GREENHOUSE: [string, string][] = [
  ['razorpaysoftwareprivatelimited', 'Razorpay'], ['groww', 'Groww'], ['inmobi', 'InMobi'], ['druva', 'Druva'],
  ['rubrik', 'Rubrik'], ['databricks', 'Databricks'], ['stripe', 'Stripe'], ['mongodb', 'MongoDB'], ['gitlab', 'GitLab'],
  ['twilio', 'Twilio'], ['okta', 'Okta'], ['cloudflare', 'Cloudflare'], ['coinbase', 'Coinbase'], ['airbnb', 'Airbnb'],
  ['hackerrank', 'HackerRank'], ['highradius', 'HighRadius'], ['observeai', 'Observe.AI'], ['elastic', 'Elastic'],
  ['datadog', 'Datadog'], ['toast', 'Toast'], ['samsara', 'Samsara'], ['sigmoid', 'Sigmoid'], ['commvault', 'Commvault'],
  ['zscaler', 'Zscaler'],
];
const LEVER: [string, string][] = [
  ['cred', 'CRED'], ['meesho', 'Meesho'], ['paytm', 'Paytm'], ['zeta', 'Zeta'], ['hevodata', 'Hevo Data'],
  ['mindtickle', 'Mindtickle'], ['fampay', 'FamPay'],
];
const ASHBY: [string, string][] = [['atlan', 'Atlan'], ['sarvam', 'Sarvam AI'], ['openai', 'OpenAI'], ['notion', 'Notion']];

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() && !isNaN(Number(v)) ? Number(v) : null);
const https = (v: unknown) => (typeof v === 'string' && /^https:\/\//.test(v) ? v : null);
const iso = (v: unknown) => {
  if (typeof v === 'number') return new Date(v < 1e12 ? v * 1000 : v).toISOString();
  const s = str(v).replace(/ GMT([+-]\d{2})(\d{2})$/, '$1:$2').replace(/^(\d{4}-\d{2}-\d{2}) /, '$1T');
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toISOString();
};

async function getJson(url: string): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function finish(base: Omit<Job, 'trust_score' | 'trust_flags' | 'dedupe_key'>, text: string, unpaid = false): Job {
  const { score, flags } = assessTrust({ unpaid,
    title: base.title, company: base.company, text, employmentType: base.employment_type,
    salaryMin: base.salary_min, salaryMax: base.salary_max, salaryPeriod: base.salary_period,
    postedAt: base.posted_at, verifiedEmployer: base.verified_employer,
  });
  return { ...base, trust_score: score, trust_flags: flags, dedupe_key: dedupeKey(base.company, base.title) };
}

const excerpt = (text: string) => (text.length > MAX_EXCERPT ? `${text.slice(0, MAX_EXCERPT - 1).trimEnd()}…` : text);

// ---------- Unstop ----------
async function unstop(kind: 'jobs' | 'internships', pages: number): Promise<Job[]> {
  const out: Job[] = [];
  for (let page = 1; page <= pages; page++) {
    const data = (await getJson(
      `https://unstop.com/api/public/opportunity/search-result?opportunity=${kind}&page=${page}&per_page=50&oppstatus=open&sortBy=latest`,
    )) as { data?: { data?: Row[]; last_page?: number } };
    const list = data?.data?.data ?? [];
    for (const o of list) {
      const url = https(o.seo_url) ?? (o.public_url ? `https://unstop.com/${str(o.public_url)}` : null);
      if (!url || !str(o.title) || str(o.status) !== 'LIVE') continue;
      const jd = (o.jobDetail ?? {}) as Row;
      const reg = (o.regnRequirements ?? {}) as Row;
      const org = (o.organisation ?? {}) as Row;
      const locs = Array.isArray(jd.locations) ? (jd.locations as unknown[]).map(str).filter(Boolean) : [];
      const mode = str(jd.type);
      const text = htmlToText(str(o.details));
      const isIntern = kind === 'internships' || /\/internships\//.test(url);
      const showPay = Number(jd.show_salary) === 1 && !jd.not_disclosed && str(jd.paid_unpaid) !== 'unpaid';
      const eligibility = Array.isArray(o.filters)
        ? (o.filters as Row[]).filter((f) => f.type === 'eligible').map((f) => str(f.name)).filter(Boolean)
        : [];
      const minExp = num(jd.min_experience);
      const level = isIntern ? 'intern'
        : minExp != null && minExp >= 3 ? 'senior'
        : minExp != null && minExp >= 1 ? 'mid'
        : eligibility.length && eligibility.every((e) => /experienced/i.test(e)) ? 'mid'
        : levelFromTitle(str(o.title)) === 'senior' ? 'senior' : 'entry';
      out.push(finish({
        id: `unstop:${str(o.id)}`,
        title: str(o.title).trim(),
        company: str(org.name).trim() || 'Unknown',
        company_logo: https(o.logoUrl2) ?? https(org.logoUrl2),
        location: mode === 'remote' || mode === 'work_from_home' ? 'Remote · India' : locs.length ? locs.slice(0, 3).join(', ') : 'India',
        cities: locs.slice(0, 6),
        work_mode: mode === 'remote' || mode === 'work_from_home' ? 'remote' : mode === 'hybrid' ? 'hybrid' : 'onsite',
        employment_type: isIntern ? 'internship' : str(jd.timing) === 'part_time' ? 'part_time' : 'full_time',
        level,
        salary_min: showPay ? num(jd.min_salary) : null,
        salary_max: showPay ? num(jd.max_salary) ?? num(jd.min_salary) : null,
        salary_period: showPay ? (str(jd.pay_in) === 'monthly' ? 'month' : 'year') : null,
        skills: Array.isArray(o.required_skills) ? (o.required_skills as Row[]).map((s) => str(s.skill_name || s.skill)).filter(Boolean).slice(0, 10) : [],
        eligibility,
        excerpt: excerpt(text),
        url,
        posted_at: iso(o.approved_date) ?? iso(o.updated_at) ?? new Date().toISOString(),
        deadline: iso(reg.end_regn_dt) ?? iso(o.end_date),
        applicants: num(o.registerCount),
        views: num(o.viewsCount),
        verified_employer: false,
      }, text, str(jd.paid_unpaid) === 'unpaid'));
    }
    if ((data?.data?.last_page ?? 1) <= page) break;
  }
  return out;
}

// ---------- Himalayas (remote roles open to people in India) ----------
async function himalayas(): Promise<Job[]> {
  const out: Job[] = [];
  for (let page = 1; page <= 3; page++) {
    const data = (await getJson(`https://himalayas.app/jobs/api/search?country=IN&sort=recent&page=${page}`)) as Row;
    const list = (Array.isArray(data?.jobs) ? data.jobs : []) as Row[];
    for (const j of list) {
      const url = https(j.applicationLink);
      if (!url || !str(j.title)) continue;
      const text = htmlToText(str(j.description) || str(j.excerpt));
      const et = str(j.employmentType).toLowerCase();
      const seniority = (Array.isArray(j.seniority) ? (j.seniority as unknown[]).map(str) : [str(j.seniority)]).join(' ').toLowerCase();
      const isIntern = /intern/.test(et);
      const cur = str(j.currency).toUpperCase();
      const inr = cur === 'INR';
      out.push(finish({
        id: `himalayas:${str(j.guid) || url}`,
        title: str(j.title).trim(),
        company: str(j.companyName).trim() || 'Unknown',
        company_logo: https(j.companyLogo),
        location: 'Remote · open to India',
        cities: [],
        work_mode: 'remote',
        employment_type: isIntern ? 'internship' : /part/.test(et) ? 'part_time' : /contract/.test(et) ? 'contract' : 'full_time',
        level: isIntern ? 'intern' : /entry/.test(seniority) ? 'entry' : /senior|lead|manager|director|executive/.test(seniority) ? 'senior' : levelFromTitle(str(j.title)),
        salary_min: inr ? num(j.minSalary) : null,
        salary_max: inr ? num(j.maxSalary) : null,
        salary_period: inr ? (/month/i.test(str(j.salaryPeriod)) ? 'month' : 'year') : null,
        skills: (Array.isArray(j.categories) ? (j.categories as unknown[]).map(str) : []).filter(Boolean).slice(0, 8),
        eligibility: [],
        excerpt: excerpt(htmlToText(str(j.excerpt)) || text),
        url,
        posted_at: iso(j.pubDate) ?? new Date().toISOString(),
        deadline: iso(j.expiryDate),
        applicants: null,
        views: null,
        verified_employer: false,
      }, text || str(j.excerpt)));
    }
    if (list.length < 20) break;
  }
  return out;
}

// ---------- Employer ATS boards ----------
function atsJob(p: {
  source: string; id: string; title: string; company: string; location: string; url: string;
  posted: string | null; text: string; workMode?: string; employment?: string;
}): Job {
  const level = levelFromTitle(p.title);
  const remote = /remote/i.test(p.location) || p.workMode === 'remote';
  return finish({
    id: `${p.source}:${p.id}`,
    title: p.title.trim(),
    company: p.company,
    company_logo: null,
    location: p.location.slice(0, 200),
    cities: indiaCities(p.location),
    work_mode: remote ? 'remote' : p.workMode === 'hybrid' || /hybrid/i.test(p.location) ? 'hybrid' : 'onsite',
    employment_type: level === 'intern' || /intern/i.test(p.employment ?? '') ? 'internship'
      : /part/i.test(p.employment ?? '') ? 'part_time' : /contract/i.test(p.employment ?? '') ? 'contract' : 'full_time',
    level,
    salary_min: null, salary_max: null, salary_period: null,
    skills: [], eligibility: [],
    excerpt: excerpt(p.text),
    url: p.url,
    posted_at: p.posted ?? new Date().toISOString(),
    deadline: null, applicants: null, views: null,
    verified_employer: true,
  }, p.text);
}

async function greenhouse(): Promise<Job[]> {
  const res = await Promise.allSettled(GREENHOUSE.map(async ([slug, name]) => {
    const data = (await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`)) as { jobs?: Row[] };
    return (data.jobs ?? []).flatMap((j) => {
      const loc = str((j.location as Row)?.name);
      const url = https(j.absolute_url);
      if (!url || !isIndiaLocation(loc)) return [];
      return [atsJob({ source: 'greenhouse', id: `${slug}-${str(j.id)}`, title: str(j.title), company: name, location: loc, url,
        posted: iso(j.first_published) ?? iso(j.updated_at), text: '' })];
    });
  }));
  return res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

async function lever(): Promise<Job[]> {
  const res = await Promise.allSettled(LEVER.map(async ([slug, name]) => {
    const data = (await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`)) as Row[];
    return (Array.isArray(data) ? data : []).flatMap((j) => {
      const cat = (j.categories ?? {}) as Row;
      const all = Array.isArray(cat.allLocations) ? (cat.allLocations as unknown[]).map(str).join(', ') : '';
      const loc = all || str(cat.location);
      const url = https(j.hostedUrl);
      if (!url || !isIndiaLocation(loc)) return [];
      return [atsJob({ source: 'lever', id: `${slug}-${str(j.id)}`, title: str(j.text), company: name, location: loc, url,
        posted: iso(j.createdAt), text: str(j.descriptionPlain), workMode: str(j.workplaceType), employment: str(cat.commitment) })];
    });
  }));
  return res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

async function ashby(): Promise<Job[]> {
  const res = await Promise.allSettled(ASHBY.map(async ([slug, name]) => {
    const data = (await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}`)) as { jobs?: Row[] };
    return (data.jobs ?? []).flatMap((j) => {
      const secondary = Array.isArray(j.secondaryLocations) ? (j.secondaryLocations as Row[]).map((l) => str(l.location)) : [];
      const country = str(((j.address as Row)?.postalAddress as Row)?.addressCountry);
      const loc = [str(j.location), ...secondary, country].filter(Boolean).join(', ');
      const url = https(j.jobUrl);
      if (!url || !isIndiaLocation(loc) || j.isListed === false) return [];
      return [atsJob({ source: 'ashby', id: `${slug}-${str(j.id)}`, title: str(j.title), company: name, location: loc, url,
        posted: iso(j.publishedAt), text: str(j.descriptionPlain), workMode: str(j.workplaceType).toLowerCase(), employment: str(j.employmentType) })];
    });
  }));
  return res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

// ---------- runner ----------
const SOURCES: Record<string, { group: 'fast' | 'ats'; minSeconds: number; complete: boolean; run: () => Promise<Job[]> }> = {
  unstop: { group: 'fast', minSeconds: 240, complete: false, run: async () => [...(await unstop('jobs', 6)), ...(await unstop('internships', 6))] },
  himalayas: { group: 'fast', minSeconds: 240, complete: false, run: himalayas },
  greenhouse: { group: 'ats', minSeconds: 1200, complete: true, run: greenhouse },
  lever: { group: 'ats', minSeconds: 1200, complete: true, run: lever },
  ashby: { group: 'ats', minSeconds: 1200, complete: true, run: ashby },
};

function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
  return keys.default ?? Object.values(keys)[0] ?? '';
}

Deno.serve(async (req) => {
  if (req.method !== 'POST' && req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const group = new URL(req.url).searchParams.get('group') === 'ats' ? 'ats' : 'fast';
  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), { auth: { persistSession: false } });

  const report: Record<string, unknown> = {};
  await Promise.all(Object.entries(SOURCES).filter(([, s]) => s.group === group).map(async ([name, s]) => {
    const { data: due } = await db.rpc('ingest_due', { p_source: name, p_min_seconds: s.minSeconds });
    if (!due) { report[name] = 'skipped (ran recently)'; return; }
    try {
      const all = await s.run();
      const seen = new Set<string>();
      const jobs = all.filter((j) => (seen.has(j.id) ? false : (seen.add(j.id), true)));
      if (s.complete && jobs.length === 0) throw new Error('no listings returned');
      const { data, error } = await db.rpc('ingest_jobs', { p_source: name, p_jobs: jobs, p_complete: s.complete });
      report[name] = error ? `db error: ${error.message}` : data;
    } catch (e) {
      const msg = (e as Error).message || 'failed';
      await db.rpc('ingest_jobs', { p_source: name, p_jobs: [], p_complete: false, p_error: msg });
      report[name] = `error: ${msg}`;
    }
  }));

  return Response.json({ group, report, at: new Date().toISOString() });
});
