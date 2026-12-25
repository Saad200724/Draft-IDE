import { createCiprMiddleware } from '../server/ciprAgent.mjs';

const handler = createCiprMiddleware(
  () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || undefined
);

export default async function apiAgentHandler(req, res) {
  // Support both /api/agent and /api/agent/status when mounted on Vercel
  const url = (req.url || '').split('?')[0];
  req.url = url.endsWith('/status') ? '/status' : '/';
  await handler(req, res);
}
