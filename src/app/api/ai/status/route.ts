import { aiEnabled } from '@/lib/server/gemini';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json({ enabled: aiEnabled(), provider: aiEnabled() ? 'Google Gemini' : null });
}
