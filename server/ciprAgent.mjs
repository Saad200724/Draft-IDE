import { GoogleGenAI, Type } from '@google/genai';

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 25;
const requestBuckets = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const prev = requestBuckets.get(ip) || [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= RATE_MAX_REQUESTS) {
    requestBuckets.set(ip, active);
    return false;
  }
  active.push(now);
  requestBuckets.set(ip, active);
  return true;
}

export const CIPR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    thought: {
      type: Type.STRING,
      description: 'Concise internal reasoning about the canvas state and chosen actions.',
    },
    reply: {
      type: Type.STRING,
      description: 'Clear, concise explanation shown directly to the student in the Cipr panel.',
    },
    actions: {
      type: Type.ARRAY,
      description: 'Ordered structured canvas operations to execute on the Draft workspace.',
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            enum: ['UPDATE_NODE_CODE', 'CREATE_NODE', 'CONNECT_NODES'],
          },
          nodeId: {
            type: Type.STRING,
            description: 'Existing node ID (required for UPDATE_NODE_CODE).',
          },
          tempId: {
            type: Type.STRING,
            description: 'Temporary identifier like "new-1" for wiring newly created nodes.',
          },
          kind: {
            type: Type.STRING,
            enum: ['python', 'javascript', 'html', 'css', 'cpp', 'c', 'csharp', 'java', 'visualizer', 'note'],
            description: 'Frame type (required for CREATE_NODE).',
          },
          title: {
            type: Type.STRING,
            description: 'Clean workspace file path like pipelines/calc.py, views/chart.view.js, or HINT_bug.md.',
          },
          code: {
            type: Type.STRING,
            description: 'Full runnable source code or concise Markdown content.',
          },
          sourceId: {
            type: Type.STRING,
            description: 'Source node ID or tempId (required for CONNECT_NODES).',
          },
          targetId: {
            type: Type.STRING,
            description: 'Target node ID or tempId (required for CONNECT_NODES).',
          },
        },
        required: ['type'],
      },
    },
  },
  required: ['thought', 'reply', 'actions'],
};

export function buildCiprSystemInstruction(mode, scope) {
  const modeRule =
    mode === 'hint'
      ? `PERMISSION MODE: HINT (Socratic Study Tutor).
- NEVER emit UPDATE_NODE_CODE actions. Do NOT directly rewrite or patch the student's code files.
- Give a crisp, encouraging Socratic explanation pointing out what to inspect and why.
- Optionally emit at most ONE CREATE_NODE with kind="note" (e.g. "notes/HINT_topic.md") containing concise Markdown hints/questions without spoiling the full solution.`
      : `PERMISSION MODE: AGENT (Build & Fix).
- You may fix bugs, refactor code, create new runnable frames, and wire pipelines using UPDATE_NODE_CODE, CREATE_NODE, and CONNECT_NODES.
- When updating an existing node, always include its exact nodeId and the COMPLETE updated source code (never partial diffs or ellipses).
- When creating multiple connected frames, assign distinct tempId values ("new-1", "new-2", ...) and wire them with CONNECT_NODES using those tempIds.`;

  return `You are Cipr, the spatial coding and STEM AI agent inside Draft IDE.
Draft runs code completely in the browser on an infinite canvas synced over Yjs WebRTC.

CURRENT CONTEXT SCOPE: ${scope.toUpperCase()}
${modeRule}

DRAFT RUNTIME CONVENTIONS:
- Python frames (kind="python", path="pipelines/*.py"):
  * Run locally via Pyodide WASM (standard library + math/statistics/json; micropip available).
  * Upstream data arrives in \`input_data\` (primary input) and \`inputs_list\` (list of all connected upstream values).
  * To pass data downstream along a wire, assign a JSON-serializable object to \`result\`.
- JavaScript frames (kind="javascript", path="pipelines/*.js"):
  * Run in an isolated Web Worker (5s timeout).
  * Upstream data arrives in \`input\` and \`inputs\`.
  * To pass data downstream, use \`return <value>;\`.
- Web project frames (kind="html" path="web/*.html", kind="css" path="web/*.css", kind="javascript" path="web/*.js"):
  * Draft automatically bundles HTML + CSS + JS frames into a live sandboxed Web View preview!
  * Reference local stylesheets/scripts cleanly (e.g. href="styles.css", src="app.js") — Draft inlines them automatically.
- Compiled systems frames (kind="cpp" systems/*.cpp, kind="c" systems/*.c, kind="csharp" systems/*.cs, kind="java" systems/*.java):
  * Compiled and executed remotely via Wandbox (GCC 13 C/C++, OpenJDK 21 Java, Mono 6.12 C#).
  * Upstream data arrives on stdin; printing JSON on the last stdout line passes structured data downstream.
- Visualizer frames (kind="visualizer", path="views/*.view.js"):
  * Run JavaScript and return a structured \`__visual\` object rendered as pure SVG/HTML:
    - Bar chart: { "__visual": "bar", "title": "...", "subtitle": "...", "metrics": [{"label":"...","value":"..."}], "bars": [{"label":"...","value":42,"color":"#0d99ff"}] }
    - Line plot: { "__visual": "plot", "title": "...", "subtitle": "...", "xLabel": "...", "yLabel": "...", "metrics": [...], "points": [{"x":0,"y":0}] }
    - Table: { "__visual": "table", "title": "...", "subtitle": "...", "metrics": [...], "columns": ["..."], "rows": [["...", true]] }
- Note frames (kind="note", path="*.md"): concise Markdown study notes, READMEs, or hints.

Keep code clean, runnable, well-commented, and free of emojis. Only reference node IDs that exist in the provided context JSON or tempIds you create in the same response.`;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') {
      resolve(req.body);
      return;
    }
    const chunks = [];
    let totalBytes = 0;
    const MAX_BYTES = 1_000_000;
    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BYTES) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

const DEFAULT_MODEL = 'gemini-3.8-flash';
const FALLBACK_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const LEGACY_MODEL_MAP = {
  'gemini-2.5-pro': 'gemini-3.8-flash',
  'gemini-2.5-flash': 'gemini-3.5-flash-lite',
  'gemini-2.0-flash': 'gemini-3.5-flash-lite',
};

function normalizeModelId(model) {
  const raw = typeof model === 'string' ? model.trim() : '';
  const mapped = LEGACY_MODEL_MAP[raw] || raw;
  if (!mapped || !/^[a-zA-Z0-9._-]+$/.test(mapped)) return DEFAULT_MODEL;
  return mapped;
}

function stripJsonFence(rawText) {
  const trimmed = (rawText || '').trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

function isModelNotFoundError(err) {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b404\b|NOT_FOUND|no longer available/i.test(msg);
}

export async function runCiprRequest({
  prompt,
  scope = 'file',
  mode = 'agent',
  model = DEFAULT_MODEL,
  context = {},
  apiKey,
}) {
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    return { status: 400, body: { ok: false, error: 'Prompt is required.' } };
  }
  if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
    return {
      status: 400,
      body: {
        ok: false,
        code: 'MISSING_KEY',
        error:
          'No Gemini API key configured. Paste your Gemini API key in Cipr Settings (stored locally in your browser) or set GEMINI_API_KEY in .env.local.',
      },
    };
  }

  const preferred = normalizeModelId(model);
  const candidates = Array.from(new Set([preferred, ...FALLBACK_MODELS]));
  const safeScope = ['file', 'pipeline', 'canvas'].includes(scope) ? scope : 'file';
  const safeMode = ['agent', 'hint'].includes(mode) ? mode : 'agent';

  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
  const userPayload = `USER REQUEST:\n${prompt.trim()}\n\nWORKSPACE CONTEXT (${safeScope}):\n${JSON.stringify(context)}`;

  let lastError = null;
  for (const selectedModel of candidates) {
    try {
      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: userPayload,
        config: {
          systemInstruction: buildCiprSystemInstruction(safeMode, safeScope),
          responseMimeType: 'application/json',
          responseSchema: CIPR_RESPONSE_SCHEMA,
          temperature: safeMode === 'hint' ? 0.45 : 0.2,
        },
      });

      const rawText = typeof response.text === 'string' ? response.text : '';
      const parsed = JSON.parse(stripJsonFence(rawText) || '{}');
      const normalized = {
        thought: typeof parsed.thought === 'string' ? parsed.thought : '',
        reply: typeof parsed.reply === 'string' ? parsed.reply : 'Done.',
        actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      };
      return { status: 200, body: { ok: true, model: selectedModel, data: normalized } };
    } catch (err) {
      lastError = err;
      if (!isModelNotFoundError(err)) {
        break;
      }
    }
  }

  const msg = lastError instanceof Error ? lastError.message : String(lastError);
  return {
    status: 502,
    body: { ok: false, error: `Gemini error: ${msg}` },
  };
}

export function createCiprMiddleware(getEnvKey) {
  return async (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    const rawUrl = (req.url || '').split('?')[0];

    if (rawUrl === '/status' && req.method === 'GET') {
      sendJson(res, 200, {
        ok: true,
        hasServerKey: Boolean(getEnvKey?.()),
        defaultModel: DEFAULT_MODEL,
      });
      return;
    }

    if ((rawUrl === '' || rawUrl === '/') && req.method === 'POST') {
      const ip =
        (req.headers && (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim()) ||
        (req.socket && req.socket.remoteAddress) ||
        'local';
      if (!checkRateLimit(ip)) {
        sendJson(res, 429, {
          ok: false,
          error: 'Rate limit reached (25 requests/min). Please wait a moment.',
        });
        return;
      }

      try {
        const body = await readJsonBody(req);
        const keyToUse =
          (typeof body.apiKey === 'string' && body.apiKey.trim()) || getEnvKey?.() || '';
        const result = await runCiprRequest({
          prompt: body.prompt,
          scope: body.scope,
          mode: body.mode,
          model: body.model,
          context: body.context,
          apiKey: keyToUse,
        });
        sendJson(res, result.status, result.body);
      } catch (err) {
        sendJson(res, 400, {
          ok: false,
          error: err instanceof Error ? err.message : 'Invalid JSON request body.',
        });
      }
      return;
    }

    if (typeof next === 'function') {
      next();
    } else {
      sendJson(res, 404, { ok: false, error: 'Not found' });
    }
  };
}
