import type { NextRequest } from 'next/server';
import type { JobListing } from '@/lib/types';
import { htmlToText, isHttpUrl, truncate } from '@/lib/server/text';
import { isRateLimited, tooMany } from '@/lib/server/rate-limit';

/*
 * GET /api/jobs?q=react&level=entry|any&type=any|intern|full-time&remote=1
 *
 * Aggregates live listings from public job APIs:
 *  - Himalayas (no key; jobs open to candidates in India, incl. worldwide-remote roles)
 *  - Jobicy (no key; remote roles open worldwide or in APAC)
 *  - Adzuna India (optional; set ADZUNA_APP_ID and ADZUNA_APP_KEY for on-site Indian jobs)
 *
 * Responses are cached for an hour, as the sources ask.
 */

const REVALIDATE_SECONDS = 3600;
const TIMEOUT_MS = 9000;
const UA = 'Offerline/1.0 (+https://placement-os-zeta.vercel.app)';

type SourceResult = { jobs: JobListing[]; error?: string };

async function getJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': UA },
      signal: controller.signal,
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
}

function formatSalary(min: unknown, max: unknown, currency: unknown, period: unknown): string | undefined {
  const lo = typeof min === 'number' && min > 0 ? min : undefined;
  const hi = typeof max === 'number' && max > 0 ? max : undefined;
  if (!lo && !hi) return undefined;
  const cur = str(currency) || 'USD';
  const fmt = (n: number) => {
    if (cur === 'INR') return n >= 100000 ? `₹${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)}L` : `₹${n.toLocaleString('en-IN')}`;
    const sym = cur === 'USD' ? '$' : cur === 'EUR' ? '€' : cur === 'GBP' ? '£' : `${cur} `;
    return n >= 1000 ? `${sym}${Math.round(n / 1000)}k` : `${sym}${n}`;
  };
  const range = lo && hi && lo !== hi ? `${fmt(lo)}–${fmt(hi)}` : fmt((lo || hi) as number);
  const p = str(period).toLowerCase();
  const suffix = p.startsWith('hour') ? '/hr' : p.startsWith('month') ? '/mo' : p.startsWith('week') ? '/wk' : '/yr';
  return `${range}${suffix}`;
}

function toIso(v: unknown): string {
  if (typeof v === 'number') return new Date(v * (v < 1e12 ? 1000 : 1)).toISOString();
  const d = new Date(str(v));
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

async function fromHimalayas(q: string, level: string, type: string): Promise<SourceResult> {
  const params = new URLSearchParams({ country: 'IN', sort: 'recent', ai_training: 'hide' });
  if (q) params.set('q', q);
  if (level === 'entry') params.set('seniority', 'Entry-level');
  if (type === 'intern') params.set('employment_type', 'Intern');
  if (type === 'full-time') params.set('employment_type', 'Full Time');
  try {
    const data = (await getJson(`https://himalayas.app/jobs/api/search?${params}`)) as Record<string, unknown>;
    const list = (Array.isArray(data?.jobs) ? data.jobs : Array.isArray(data) ? data : []) as Record<string, unknown>[];
    const jobs: JobListing[] = list.flatMap(j => {
      const url = str(j.applicationLink);
      if (!isHttpUrl(url) || !str(j.title)) return [];
      const companySlug = str(j.companySlug);
      const guid = str(j.guid) || url;
      const restrictions = Array.isArray(j.locationRestrictions)
        ? (j.locationRestrictions as unknown[]).map(r => (typeof r === 'string' ? r : str((r as Record<string, unknown>)?.name))).filter(Boolean)
        : [];
      const description = htmlToText(str(j.description));
      return [{
        id: `him-${guid}`,
        title: str(j.title),
        company: str(j.companyName) || 'Unknown company',
        companyLogo: isHttpUrl(j.companyLogo) ? (j.companyLogo as string) : undefined,
        location: restrictions.length ? `Remote · ${restrictions.slice(0, 3).join(', ')}` : 'Remote · Worldwide',
        remote: true,
        employmentType: str(j.employmentType) || 'Full Time',
        seniority: Array.isArray(j.seniority) ? (j.seniority as string[]).join(', ') : str(j.seniority) || undefined,
        salary: formatSalary(j.minSalary, j.maxSalary, j.currency, j.salaryPeriod),
        tags: (Array.isArray(j.categories) ? (j.categories as unknown[]).map(str) : []).filter(Boolean).slice(0, 6),
        excerpt: truncate(htmlToText(str(j.excerpt)) || description, 260),
        description: truncate(description, 6000),
        url,
        sourceUrl: isHttpUrl(guid) ? guid : companySlug ? `https://himalayas.app/companies/${companySlug}/jobs` : 'https://himalayas.app/jobs',
        source: 'Himalayas',
        postedAt: toIso(j.pubDate),
      }];
    });
    return { jobs };
  } catch (e) {
    return { jobs: [], error: `Himalayas: ${(e as Error).message}` };
  }
}

async function fromJobicy(q: string, level: string, type: string): Promise<SourceResult> {
  const params = new URLSearchParams({ count: '50' });
  if (q && q.length >= 3) params.set('tag', q.slice(0, 50));
  else params.set('industry', 'engineering');
  try {
    const data = (await getJson(`https://jobicy.com/api/v2/remote-jobs?${params}`)) as Record<string, unknown>;
    const list = (Array.isArray(data?.jobs) ? data.jobs : []) as Record<string, unknown>[];
    const jobs: JobListing[] = list.flatMap(j => {
      const url = str(j.url);
      if (!isHttpUrl(url)) return [];
      const geo = str(j.jobGeo) || 'Anywhere';
      // Only roles a candidate in India can apply to
      if (!/anywhere|worldwide|apac|asia|india/i.test(geo)) return [];
      const jobLevel = str(j.jobLevel);
      if (level === 'entry' && jobLevel && !/entry|junior|any|intern/i.test(jobLevel)) return [];
      const jt = Array.isArray(j.jobType) ? (j.jobType as unknown[]).map(str).join(', ') : str(j.jobType);
      if (type === 'intern' && !/intern/i.test(jt)) return [];
      if (type === 'full-time' && jt && !/full/i.test(jt)) return [];
      const description = htmlToText(str(j.jobDescription));
      return [{
        id: `jcy-${str(j.id) || url}`,
        title: htmlToText(str(j.jobTitle)),
        company: htmlToText(str(j.companyName)) || 'Unknown company',
        companyLogo: isHttpUrl(j.companyLogo) ? (j.companyLogo as string) : undefined,
        location: `Remote · ${geo}`,
        remote: true,
        employmentType: jt || 'Full Time',
        seniority: jobLevel || undefined,
        salary: formatSalary(Number(j.salaryMin) || undefined, Number(j.salaryMax) || undefined, j.salaryCurrency, j.salaryPeriod),
        tags: (Array.isArray(j.jobIndustry) ? (j.jobIndustry as unknown[]).map(v => htmlToText(str(v))) : [htmlToText(str(j.jobIndustry))]).filter(Boolean).slice(0, 6),
        excerpt: truncate(htmlToText(str(j.jobExcerpt)) || description, 260),
        description: truncate(description, 6000),
        url,
        sourceUrl: url,
        source: 'Jobicy',
        postedAt: toIso(j.pubDate),
      }];
    });
    return { jobs };
  } catch (e) {
    return { jobs: [], error: `Jobicy: ${(e as Error).message}` };
  }
}

async function fromAdzuna(q: string, level: string, type: string, location: string): Promise<SourceResult | null> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return null;
  const what = [q || 'software engineer', level === 'entry' ? 'fresher' : '', type === 'intern' ? 'intern' : ''].filter(Boolean).join(' ');
  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    results_per_page: '40',
    what,
    sort_by: 'date',
    'content-type': 'application/json',
  });
  if (location) params.set('where', location);
  if (type === 'full-time') params.set('full_time', '1');
  try {
    const data = (await getJson(`https://api.adzuna.com/v1/api/jobs/in/search/1?${params}`)) as Record<string, unknown>;
    const list = (Array.isArray(data?.results) ? data.results : []) as Record<string, unknown>[];
    const jobs: JobListing[] = list.flatMap(j => {
      const url = str(j.redirect_url);
      if (!isHttpUrl(url)) return [];
      const company = (j.company as Record<string, unknown>)?.display_name;
      const loc = (j.location as Record<string, unknown>)?.display_name;
      const cat = (j.category as Record<string, unknown>)?.label;
      const description = htmlToText(str(j.description));
      return [{
        id: `adz-${str(j.id)}`,
        title: htmlToText(str(j.title)),
        company: str(company) || 'Unknown company',
        location: str(loc) || 'India',
        remote: /remote|work from home/i.test(`${str(j.title)} ${description}`),
        employmentType: str(j.contract_time) === 'part_time' ? 'Part Time' : str(j.contract_type) === 'contract' ? 'Contract' : 'Full Time',
        salary: formatSalary(j.salary_min, j.salary_max, 'INR', 'annual'),
        tags: [str(cat)].filter(Boolean),
        excerpt: truncate(description, 260),
        description,
        url,
        sourceUrl: url,
        source: 'Adzuna',
        postedAt: toIso(j.created),
      }];
    });
    return { jobs };
  } catch (e) {
    return { jobs: [], error: `Adzuna: ${(e as Error).message}` };
  }
}

export async function GET(request: NextRequest) {
  // Public, read-only data (job listings). Rate limited per IP so it can't be used to hammer the sources.
  if (await isRateLimited(request, 'jobs', 30, 60)) return tooMany();
  const sp = request.nextUrl.searchParams;
  const q = (sp.get('q') || '').trim().slice(0, 60);
  const level = sp.get('level') === 'any' ? 'any' : 'entry';
  const type = ['intern', 'full-time'].includes(sp.get('type') || '') ? (sp.get('type') as string) : 'any';
  const location = (sp.get('location') || '').trim().slice(0, 60);

  const [him, jcy, adz] = await Promise.all([
    fromHimalayas(q, level, type),
    fromJobicy(q, level, type),
    fromAdzuna(q, level, type, location),
  ]);

  const seen = new Set<string>();
  const jobs = [...(adz?.jobs || []), ...him.jobs, ...jcy.jobs]
    .filter(j => {
      const key = `${j.company.toLowerCase()}|${j.title.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.postedAt.localeCompare(a.postedAt))
    .slice(0, 120);

  const errors = [him.error, jcy.error, adz?.error].filter(Boolean);
  if (errors.length) console.warn('[api/jobs]', errors.join('; '));

  return Response.json(
    {
      jobs,
      sources: {
        himalayas: { ok: !him.error, count: him.jobs.length },
        jobicy: { ok: !jcy.error, count: jcy.jobs.length },
        adzuna: adz ? { ok: !adz.error, count: adz.jobs.length } : { ok: false, count: 0, disabled: true },
      },
      fetchedAt: new Date().toISOString(),
    }
  );
}
