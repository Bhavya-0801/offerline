import 'server-only';
/*
 * Minimal Gemini client (REST, no SDK). Uses the free tier when GEMINI_API_KEY is set.
 * Get a key at https://aistudio.google.com/apikey and add it in Vercel → Settings → Environment Variables.
 */

const MODELS = [process.env.GEMINI_MODEL, 'gemini-flash-latest', 'gemini-2.5-flash'].filter(Boolean) as string[];
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export function aiEnabled(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export class AiError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

export async function generateJson<T>(prompt: string, opts: { maxOutputTokens?: number } = {}): Promise<T> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError('AI is not configured on this deployment.', 503);

  let lastError = 'Unknown error';
  for (const model of [...new Set(MODELS)]) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal: controller.signal,
        cache: 'no-store',
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: opts.maxOutputTokens ?? 2048,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (res.status === 404) {
        lastError = `Model ${model} not available`;
        continue; // try the next model name
      }
      if (res.status === 429) throw new AiError('The free AI quota is used up for now. Try again in a minute.', 429);
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new AiError(`AI request failed (${res.status}). ${body.slice(0, 200)}`, 502);
      }
      const data = await res.json();
      const text: string = (data?.candidates?.[0]?.content?.parts || [])
        .map((p: { text?: string }) => p.text || '')
        .join('')
        .trim();
      if (!text) throw new AiError('The AI returned an empty answer. Try again.', 502);
      const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      try {
        return JSON.parse(cleaned) as T;
      } catch {
        throw new AiError('The AI answer could not be read. Try again.', 502);
      }
    } catch (e) {
      if (e instanceof AiError) throw e;
      if ((e as Error).name === 'AbortError') throw new AiError('The AI took too long to answer. Try again.', 504);
      lastError = (e as Error).message;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AiError(`AI unavailable: ${lastError}`, 502);
}


export interface GroundedResult<T> {
  data: T;
  sources: { title: string; url: string }[];
}

/**
 * Asks Gemini with Google Search turned on. Search can't be combined with JSON
 * mode, so the answer is parsed from the text. Source links come only from the
 * search metadata, never from the model's own text.
 */
export async function generateGroundedJson<T>(prompt: string, opts: { maxOutputTokens?: number } = {}): Promise<GroundedResult<T>> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError('AI is not configured on this deployment.', 503);
  let lastError = 'Unknown error';
  for (const model of [...new Set(MODELS)]) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55000);
    try {
      const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal: controller.signal,
        cache: 'no-store',
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.2, maxOutputTokens: opts.maxOutputTokens ?? 4096 },
        }),
      });
      if (res.status === 404) {
        lastError = `Model ${model} not available`;
        continue;
      }
      if (res.status === 429) throw new AiError('The free AI quota is used up for now. Try again later.', 429);
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new AiError(`AI request failed (${res.status}). ${body.slice(0, 200)}`, 502);
      }
      const json = await res.json();
      const cand = json?.candidates?.[0];
      const text: string = (cand?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('').trim();
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start < 0 || end <= start) throw new AiError('The research answer could not be read. Try again.', 502);
      let data: T;
      try {
        data = JSON.parse(text.slice(start, end + 1)) as T;
      } catch {
        throw new AiError('The research answer could not be read. Try again.', 502);
      }
      const chunks: { web?: { uri?: string; title?: string } }[] = cand?.groundingMetadata?.groundingChunks || [];
      const seen = new Set<string>();
      const sources = chunks
        .map((c) => ({ url: String(c.web?.uri || ''), title: String(c.web?.title || '').slice(0, 120) }))
        .filter((s) => /^https:\/\//.test(s.url) && !seen.has(s.url) && (seen.add(s.url), true))
        .map((s) => ({ url: s.url, title: s.title || new URL(s.url).hostname }));
      return { data, sources };
    } catch (e) {
      if (e instanceof AiError) throw e;
      if ((e as Error).name === 'AbortError') throw new AiError('Research took too long. Try again.', 504);
      lastError = (e as Error).message;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AiError(`AI unavailable: ${lastError}`, 502);
}
