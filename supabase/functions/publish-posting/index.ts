// publish-posting: copies an organisation's posting into the public job feed.
// Called by a database trigger (pg_net) whenever a posting is created or edited.
// It only re-reads the posting from the database, so calling it directly can't
// change what gets published.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { assessTrust, dedupeKey, indiaCities, type TrustFlag } from '../ingest-jobs/trust.ts';

const SITE = 'https://offerline-app.vercel.app';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
  return keys.default ?? Object.values(keys)[0] ?? '';
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let postingId = '';
  try {
    postingId = String((await req.json())?.posting_id ?? '');
  } catch { /* handled below */ }
  if (!UUID.test(postingId)) return Response.json({ error: 'posting_id required' }, { status: 400 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), { auth: { persistSession: false } });
  const { data: p, error } = await db
    .from('org_postings')
    .select('*, organisations(name, website, domain_verified, email_domain)')
    .eq('id', postingId)
    .maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const jobId = `offerline:${postingId}`;
  if (!p) {
    await db.from('jobs').delete().eq('id', jobId);
    return Response.json({ removed: true });
  }

  const org = p.organisations as { name: string; website: string; domain_verified: boolean; email_domain: string };
  const deadline = new Date(`${p.deadline}T23:59:59+05:30`);
  if (p.status !== 'open' || deadline.getTime() < Date.now()) {
    await db.from('jobs').update({ is_active: false, closed_at: new Date().toISOString() }).eq('id', jobId);
    return Response.json({ closed: true });
  }

  // Organisations are new and self-registered, so the content checks always run.
  const trust = assessTrust({
    title: p.title,
    company: org.name,
    text: p.description,
    employmentType: p.employment_type,
    salaryMin: p.salary_min,
    salaryMax: p.salary_max,
    salaryPeriod: p.salary_period,
    postedAt: p.created_at,
    verifiedEmployer: false,
    unpaid: p.unpaid,
  });
  const flags: TrustFlag[] = trust.flags;
  let score = trust.score;
  if (org.domain_verified) {
    flags.unshift({ code: 'verified_org', tone: 'good', label: `Posted on Offerline from a confirmed @${org.email_domain} company email.` });
  } else {
    flags.push({ code: 'unverified_org', tone: 'warn', label: "Posted on Offerline by an organisation whose company email isn't verified yet." });
    score -= 10;
  }

  const { count } = await db.from('job_applications').select('id', { count: 'exact', head: true }).eq('posting_id', postingId);
  const inApp = p.apply_mode === 'offerline';
  const row = {
    id: jobId,
    source: 'offerline',
    title: p.title,
    company: org.name,
    company_logo: null,
    location: p.work_mode === 'remote' ? 'Remote · India' : p.location,
    cities: p.cities?.length ? p.cities : indiaCities(p.location),
    work_mode: p.work_mode,
    employment_type: p.employment_type,
    level: p.level,
    salary_min: p.unpaid ? null : p.salary_min,
    salary_max: p.unpaid ? null : (p.salary_max ?? p.salary_min),
    salary_period: p.unpaid ? null : p.salary_period,
    skills: p.skills ?? [],
    eligibility: p.eligibility ?? [],
    excerpt: p.description.length > 600 ? `${p.description.slice(0, 599).trimEnd()}…` : p.description,
    url: inApp ? `${SITE}/jobs?job=${encodeURIComponent(jobId)}` : p.apply_url,
    apply_in_app: inApp,
    posted_at: p.created_at,
    deadline: deadline.toISOString(),
    applicants: inApp ? count ?? 0 : null,
    views: null,
    verified_employer: org.domain_verified,
    trust_score: Math.max(0, Math.min(100, score)),
    trust_flags: flags,
    dedupe_key: dedupeKey(org.name, p.title),
    last_seen: new Date().toISOString(),
    closed_at: null,
    is_active: true,
  };
  const { error: upErr } = await db.from('jobs').upsert(row, { onConflict: 'id' });
  if (upErr) return Response.json({ error: upErr.message }, { status: 500 });
  return Response.json({ published: jobId, trust: row.trust_score });
});
