import { extractText, getDocumentProxy } from 'unpdf';
import mammoth from 'mammoth';
import { requireUser } from '@/lib/supabase/server';
import { isRateLimited, tooMany } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';

const MAX_BYTES = 4 * 1024 * 1024; // Vercel caps request bodies at 4.5 MB

/** POST multipart/form-data with `file` (PDF, DOCX or TXT). Returns the plain text. Nothing is stored. */
export async function POST(req: Request) {
  const who = await requireUser(req);
  if (who instanceof Response) return who;
  if (await isRateLimited(req, 'resume-parse', 10, 60, who.supabase)) return tooMany();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: 'Upload a file.' }, { status: 400 });
  }
  const file = form.get('file');
  if (!(file instanceof File)) return Response.json({ error: 'Upload a file.' }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: 'File is larger than 4 MB.' }, { status: 413 });

  const name = file.name.toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());

  try {
    let text = '';
    if (name.endsWith('.pdf') || file.type === 'application/pdf') {
      const pdf = await getDocumentProxy(buf);
      const out = await extractText(pdf, { mergePages: true });
      text = Array.isArray(out.text) ? out.text.join('\n') : out.text;
    } else if (name.endsWith('.docx')) {
      const out = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
      text = out.value;
    } else if (name.endsWith('.txt') || name.endsWith('.md') || file.type.startsWith('text/')) {
      text = new TextDecoder().decode(buf);
    } else {
      return Response.json({ error: 'Use a PDF, DOCX or TXT file.' }, { status: 415 });
    }
    text = text.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length < 50) {
      return Response.json({ error: 'No text found. If your PDF is a scanned image, paste the text instead.' }, { status: 422 });
    }
    return Response.json({ text: text.slice(0, 30000) });
  } catch {
    return Response.json({ error: 'Could not read that file. Try another format or paste the text.' }, { status: 422 });
  }
}
