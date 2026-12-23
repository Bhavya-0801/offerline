import { unstable_cache } from 'next/cache';
import { AiError, aiEnabled, generateGroundedJson } from '@/lib/server/gemini';
import { getAnonSupabase, requireUser } from '@/lib/supabase/server';
import { globalCapReached, isRateLimited, tooMany } from '@/lib/server/rate-limit';
import { normaliseKey, sanitiseResearch, typicalResearch } from '@/lib/target-research';
import { openingMatches } from '@/lib/targets';
import type { RoleOpening, RoleResearch } from '@/lib/types';

const WEEK = 7 * 24 * 3600;
export const maxDuration = 60;

function prompt(company: string, role: string) {
  return `You are researching a job target for an engineering student in India who wants to prepare for it, possibly months before applications open.
Company: ${company}
Role: ${role}

Search the web. Prefer the company's own careers pages and official postings. Interview-experience sites and forums may be used for interview rounds, but mark them as reported.
If the role is not open now, describe what this role at this company usually requires, based on past postings.
Never invent numbers. Leave a field out if you can't find it.

Reply with ONLY one JSON object, no other text:
{
  "summary": "2-3 sentences: what the role does at this company and what they look for",
  "hiringSeason": {"text": "when campus or off-campus hiring for this role usually opens in India", "kind": "company|reported"},
  "eligibility": {
    "minCgpa": number on a 10-point scale or omit,
    "batches": [graduation years, e.g. 2026, 2027] or omit,
    "branches": ["eligible degrees/branches"] or omit,
    "backlogsAllowed": true/false or omit,
    "notes": ["up to 3 other conditions, e.g. 'No gap year'"],
    "kind": "posting|company|reported"
  },
  "skills": [{"name": "short skill name, e.g. Java, System Design, SQL", "importance": "must|good", "kind": "posting|company|reported", "why": "one short reason"}],
  "rounds": [{"name": "e.g. Online assessment", "format": "duration, platform, number of questions", "topics": ["topics tested"], "sampleQuestions": ["up to 3 commonly reported questions"], "kind": "company|reported"}],
  "projects": [{"title": "project idea in this company's business domain", "description": "what to build and why it impresses this company", "skills": ["skills used"], "steps": ["4-5 short build steps"], "resumeBullet": "resume line using placeholders like [N users] instead of invented numbers"}]
}
Give 6-12 skills, every interview round in order, and 2 projects sized for a student (2-4 weeks each).
"kind": "posting" = from a current job posting, "company" = the company's own site, "reported" = third-party sources.`;
}

const research = unstable_cache(
  async (companyKey: string, roleKey: string, company: string, role: string): Promise<RoleResearch> => {
    // Count only real research calls against the site-wide AI budget
    if (await globalCapReached('ai-research-daily', 150)) throw new AiError('Daily research limit reached.', 429);
    const { data, sources } = await generateGroundedJson<unknown>(prompt(company, role), { maxOutputTokens: 4096 });
    return sanitiseResearch(data, company, role, sources);
  },
  ['target-research-v1'],
  { revalidate: WEEK, tags: ['target-research'] },
);

async function liveOpenings(company: string, role: string): Promise<{ openings: RoleOpening[]; skills: string[] }> {
  const term = company.replace(/[,()*%\\:"']/g, ' ').trim().slice(0, 60);
  if (!term) return { openings: [], skills: [] };
  const { data } = await getAnonSupabase()
    .from('jobs')
    .select('id,title,company,location,url,source,posted_at,deadline,skills')
    .eq('is_active', true)
    .ilike('company', `%${term}%`)
    .order('posted_at', { ascending: false })
    .limit(100);
  const rows = ((data ?? []) as { id: string; title: string; company: string; location: string; url: string; source: string; posted_at: string; deadline: string | null; skills: string[] | null }[])
    .filter((r) => openingMatches({ company, role }, r));
  return {
    openings: rows.slice(0, 5).map((r) => ({ id: r.id, title: r.title, company: r.company, location: r.location, url: r.url, source: r.source, postedAt: r.posted_at, deadline: r.deadline ?? undefined })),
    skills: [...new Set(rows.flatMap((r) => r.skills ?? []))].slice(0, 8),
  };
}

export async function POST(req: Request) {
  const who = await requireUser(req);
  if (who instanceof Response) return who;
  if (await isRateLimited(req, 'target-research', 10, 3600, who.supabase)) return tooMany('You can research up to 10 targets an hour. Try again later.');

  let body: { company?: unknown; role?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const company = typeof body.company === 'string' ? body.company.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  const role = typeof body.role === 'string' ? body.role.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  if (company.length < 2 || role.length < 2) return Response.json({ error: 'Enter a company and a role.' }, { status: 400 });

  const [live, result] = await Promise.all([
    liveOpenings(company, role).catch(() => ({ openings: [], skills: [] })),
    (async (): Promise<{ research: RoleResearch; notice?: string }> => {
      if (!aiEnabled()) return { research: typicalResearch(company, role), notice: 'Live research is off, so this plan uses typical requirements for the role.' };
      try {
        return { research: await research(normaliseKey(company), normaliseKey(role), company, role) };
      } catch (e) {
        const msg = e instanceof AiError ? e.message : 'Research failed.';
        return { research: typicalResearch(company, role), notice: `${msg} This plan uses typical requirements for the role for now; refresh the research later.` };
      }
    })(),
  ]);

  const out: RoleResearch = { ...structuredClone(result.research), company, role, openings: live.openings };
  // Skills listed on a live posting are the strongest evidence: add or relabel them
  for (const name of live.skills) {
    const existing = out.skills.find((s) => s.name.toLowerCase() === name.toLowerCase());
    if (existing) existing.kind = 'posting';
    else if (out.skills.length < 14) out.skills.push({ name, importance: 'must', kind: 'posting' });
  }
  return Response.json({ research: out, notice: result.notice ?? null, cached: Boolean(result.research.researchedAt && Date.now() - Date.parse(result.research.researchedAt) > 60_000) });
}
