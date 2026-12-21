import { AiError, generateJson } from '@/lib/server/gemini';
import { requireUser } from '@/lib/supabase/server';
import { globalCapReached, isRateLimited, tooMany } from '@/lib/server/rate-limit';

export interface AiResumeReview {
  matchScore: number;
  verdict: string;
  strengths: string[];
  gaps: string[];
  missingKeywords: string[];
  bulletRewrites: { original: string; improved: string }[];
  nextSteps: string[];
}

const LIMIT = 14000;

export async function POST(req: Request) {
  const who = await requireUser(req);
  if (who instanceof Response) return who;
  if (await isRateLimited(req, 'ai-resume', 6, 60, who.supabase)) return tooMany();
  if (await globalCapReached('ai-daily', 400)) return tooMany('Daily AI limit reached for the site. Try again tomorrow.');
  let body: { resume?: unknown; jobDescription?: unknown; role?: unknown; company?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const resume = typeof body.resume === 'string' ? body.resume.trim().slice(0, LIMIT) : '';
  const jd = typeof body.jobDescription === 'string' ? body.jobDescription.trim().slice(0, LIMIT) : '';
  const role = typeof body.role === 'string' ? body.role.slice(0, 120) : '';
  const company = typeof body.company === 'string' ? body.company.slice(0, 120) : '';
  if (resume.length < 100 || jd.length < 50) {
    return Response.json({ error: 'Paste the full resume and job description first.' }, { status: 400 });
  }

  const prompt = `You are an experienced campus recruiter in India reviewing a student's resume against one job description.
Be specific and honest. Quote the student's own resume lines when suggesting rewrites. Never invent experience the student does not have; rewrites may only rephrase or add measurable framing the student can verify.

Return JSON with exactly these keys:
{
  "matchScore": integer 0-100 (how well the resume fits THIS job),
  "verdict": one or two sentences,
  "strengths": up to 5 short strings,
  "gaps": up to 5 short strings (requirements in the JD the resume does not show),
  "missingKeywords": up to 12 exact keywords/skills from the JD absent in the resume,
  "bulletRewrites": up to 4 objects {"original": exact line from resume, "improved": stronger version using action verb + impact},
  "nextSteps": up to 4 concrete actions before applying
}

Target role: ${role || 'not specified'}${company ? ` at ${company}` : ''}

=== JOB DESCRIPTION ===
${jd}

=== RESUME ===
${resume}`;

  try {
    const r = await generateJson<AiResumeReview>(prompt, { maxOutputTokens: 2500 });
    const arr = (v: unknown, n: number) => (Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, n) : []);
    const review: AiResumeReview = {
      matchScore: Math.max(0, Math.min(100, Math.round(Number(r.matchScore) || 0))),
      verdict: typeof r.verdict === 'string' ? r.verdict : '',
      strengths: arr(r.strengths, 5),
      gaps: arr(r.gaps, 5),
      missingKeywords: arr(r.missingKeywords, 12),
      bulletRewrites: Array.isArray(r.bulletRewrites)
        ? r.bulletRewrites
            .filter(b => b && typeof b.original === 'string' && typeof b.improved === 'string')
            .slice(0, 4)
        : [],
      nextSteps: arr(r.nextSteps, 4),
    };
    return Response.json(review);
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError('AI request failed.');
    return Response.json({ error: err.message }, { status: err.status });
  }
}
