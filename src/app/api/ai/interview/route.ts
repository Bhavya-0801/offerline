import { AiError, generateJson } from '@/lib/server/gemini';
import { requireUser } from '@/lib/supabase/server';
import { globalCapReached, isRateLimited, tooMany } from '@/lib/server/rate-limit';

export interface AiAnswerReview {
  score: number;
  summary: string;
  whatWorked: string[];
  improve: string[];
  modelAnswer: string;
  followUpQuestion: string;
}

export async function POST(req: Request) {
  const who = await requireUser(req);
  if (who instanceof Response) return who;
  if (await isRateLimited(req, 'ai-interview', 12, 60, who.supabase)) return tooMany();
  if (await globalCapReached('ai-daily', 400)) return tooMany('Daily AI limit reached for the site. Try again tomorrow.');
  let body: { question?: unknown; answer?: unknown; type?: unknown; role?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 600) : '';
  const answer = typeof body.answer === 'string' ? body.answer.trim().slice(0, 6000) : '';
  const type = typeof body.type === 'string' ? body.type.slice(0, 40) : 'general';
  const role = typeof body.role === 'string' ? body.role.slice(0, 120) : 'entry-level software role';
  if (!question || answer.split(/\s+/).length < 8) {
    return Response.json({ error: 'Write or speak an answer of at least a few sentences first.' }, { status: 400 });
  }

  const prompt = `You are an interviewer at an Indian tech company assessing a final-year student for a ${role}.
Question type: ${type}.
Assess the candidate's answer fairly. For behavioural/HR answers judge STAR structure, specificity and ownership. For technical answers judge correctness, depth and clarity; point out factual errors plainly.

Return JSON with exactly these keys:
{
  "score": integer 0-100,
  "summary": one sentence verdict,
  "whatWorked": up to 3 short strings,
  "improve": up to 4 short, specific strings,
  "modelAnswer": a strong answer of 120-180 words the candidate could adapt (do not invent personal facts; use [placeholders] for details only they know),
  "followUpQuestion": one realistic follow-up an interviewer would ask next
}

Question: ${question}

Candidate's answer:
${answer}`;

  try {
    const r = await generateJson<AiAnswerReview>(prompt, { maxOutputTokens: 1500 });
    const arr = (v: unknown, n: number) => (Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, n) : []);
    return Response.json({
      score: Math.max(0, Math.min(100, Math.round(Number(r.score) || 0))),
      summary: typeof r.summary === 'string' ? r.summary : '',
      whatWorked: arr(r.whatWorked, 3),
      improve: arr(r.improve, 4),
      modelAnswer: typeof r.modelAnswer === 'string' ? r.modelAnswer : '',
      followUpQuestion: typeof r.followUpQuestion === 'string' ? r.followUpQuestion : '',
    } satisfies AiAnswerReview);
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError('AI request failed.');
    return Response.json({ error: err.message }, { status: err.status });
  }
}
