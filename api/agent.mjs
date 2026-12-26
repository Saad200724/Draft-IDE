import { createCiprMiddleware } from '../server/ciprAgent.mjs';

const handler = createCiprMiddleware(
  () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || undefined
);

export default async function apiAgentHandler(req, res) {
  // Support both /api/agent/status and /api/agent?status=1 (Vercel rewrite)
  const rawUrl = req.url || '';
  const [pathname, query = ''] = rawUrl.split('?');
  const params = new URLSearchParams(query);
  req.url = pathname.endsWith('/status') || params.get('status') === '1' ? '/status' : '/';
  await handler(req, res);
}
