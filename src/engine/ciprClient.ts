import type { Edge, Node } from '@xyflow/react';
import { defaultExtensionForKind, splitFilePath } from '../components/FileTypeIcon';
import { apiUrl } from './apiConfig';
import { getTopologicalOrder } from './executor';
import type {
  CiprAction,
  CiprAppliedBadge,
  CiprMode,
  CiprResponse,
  CiprScope,
  DraftNodeData,
  DraftNodeKind,
  ExecutionResult,
} from '../types/draft';

const BYOK_STORAGE_KEY = 'draft-cipr-gemini-key';
const MODEL_STORAGE_KEY = 'draft-cipr-model';

export function loadByokKey(): string {
  try {
    return localStorage.getItem(BYOK_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveByokKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(BYOK_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(BYOK_STORAGE_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

const DEFAULT_CIPR_MODEL = 'gemini-3.8-flash';
const FALLBACK_CIPR_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const LEGACY_MODEL_MAP: Record<string, string> = {
  'gemini-2.5-pro': 'gemini-3.8-flash',
  'gemini-2.5-flash': 'gemini-3.5-flash-lite',
  'gemini-2.0-flash': 'gemini-3.5-flash-lite',
};

function stripJsonFence(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

export function loadCiprModel(): string {
  try {
    const stored = localStorage.getItem(MODEL_STORAGE_KEY);
    if (!stored) return DEFAULT_CIPR_MODEL;
    if (stored.startsWith('gemini-2.5-') || stored.startsWith('gemini-2.0-')) {
      localStorage.setItem(MODEL_STORAGE_KEY, DEFAULT_CIPR_MODEL);
      return DEFAULT_CIPR_MODEL;
    }
    return stored;
  } catch {
    return DEFAULT_CIPR_MODEL;
  }
}

export function saveCiprModel(model: string): void {
  try {
    localStorage.setItem(MODEL_STORAGE_KEY, model);
  } catch {
    // Ignore storage issues
  }
}

function truncateValue(val: unknown, maxLen = 1600): unknown {
  if (val === undefined || val === null) return val;
  try {
    const raw = JSON.stringify(val);
    if (raw.length <= maxLen) return val;
    return `${raw.slice(0, maxLen)}… (truncated)`;
  } catch {
    return String(val).slice(0, maxLen);
  }
}

function summarizeNode(
  node: Node<DraftNodeData>,
  executions: Record<string, ExecutionResult>,
  includeCode = true
) {
  const exec = executions[node.id];
  return {
    id: node.id,
    kind: node.data.kind,
    title: node.data.title,
    ...(includeCode ? { code: node.data.code } : {}),
    execution: exec
      ? {
          status: exec.status,
          stdout: exec.stdout ? exec.stdout.slice(0, 800) : '',
          error: exec.error,
          value: truncateValue(exec.value),
        }
      : { status: 'idle' },
  };
}

export function buildCiprContext(
  scope: CiprScope,
  focusNodeId: string | null,
  nodes: Node<DraftNodeData>[],
  edges: Edge[],
  executions: Record<string, ExecutionResult>
): { payload: Record<string, unknown>; summaryLabel: string } {
  const focusNode =
    (focusNodeId ? nodes.find((n) => n.id === focusNodeId) : undefined) ??
    nodes.find((n) => n.selected) ??
    nodes.find((n) => n.data.kind !== 'note') ??
    nodes[0];

  if (scope === 'file' && focusNode) {
    const incomingEdges = edges.filter((e) => e.target === focusNode.id);
    const upstreamInputs = incomingEdges
      .map((e) => nodes.find((n) => n.id === e.source))
      .filter((n): n is Node<DraftNodeData> => Boolean(n))
      .map((up) => ({
        id: up.id,
        title: up.data.title,
        kind: up.data.kind,
        outputValue: truncateValue(executions[up.id]?.value),
      }));

    const base = splitFilePath(focusNode.data.title).basename;
    return {
      payload: {
        scope: 'file',
        targetNode: summarizeNode(focusNode, executions, true),
        upstreamInputs,
      },
      summaryLabel:
        upstreamInputs.length > 0
          ? `${base} + ${upstreamInputs.length} input${upstreamInputs.length === 1 ? '' : 's'}`
          : base,
    };
  }

  if (scope === 'pipeline' && focusNode) {
    const visited = new Set<string>([focusNode.id]);
    const queue = [focusNode.id];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const e of edges) {
        if (e.source === curr && !visited.has(e.target)) {
          visited.add(e.target);
          queue.push(e.target);
        }
        if (e.target === curr && !visited.has(e.source)) {
          visited.add(e.source);
          queue.push(e.source);
        }
      }
    }

    const orderedIds = getTopologicalOrder(nodes, edges).filter((id) => visited.has(id));
    const chainNodes = orderedIds
      .map((id) => nodes.find((n) => n.id === id))
      .filter((n): n is Node<DraftNodeData> => Boolean(n));
    const chainEdges = edges
      .filter((e) => visited.has(e.source) && visited.has(e.target))
      .map((e) => ({ sourceId: e.source, targetId: e.target }));

    return {
      payload: {
        scope: 'pipeline',
        focusNodeId: focusNode.id,
        nodes: chainNodes.map((n) => summarizeNode(n, executions, true)),
        edges: chainEdges,
      },
      summaryLabel: `${chainNodes.length} wired frame${chainNodes.length === 1 ? '' : 's'}`,
    };
  }

  return {
    payload: {
      scope: 'canvas',
      focusNodeId: focusNode?.id ?? null,
      nodes: nodes.map((n) => summarizeNode(n, executions, true)),
      edges: edges.map((e) => ({ sourceId: e.source, targetId: e.target })),
    },
    summaryLabel: `Full canvas (${nodes.length} frames, ${edges.length} wires)`,
  };
}

export async function fetchCiprServerStatus(): Promise<{
  reachable: boolean;
  hasServerKey: boolean;
  defaultModel: string;
}> {
  try {
    const res = await fetch(apiUrl('/api/agent/status'));
    if (!res.ok) return { reachable: false, hasServerKey: false, defaultModel: DEFAULT_CIPR_MODEL };
    const data = (await res.json()) as {
      hasServerKey?: boolean;
      defaultModel?: string;
    };
    return {
      reachable: true,
      hasServerKey: Boolean(data.hasServerKey),
      defaultModel: data.defaultModel || DEFAULT_CIPR_MODEL,
    };
  } catch {
    return { reachable: false, hasServerKey: false, defaultModel: DEFAULT_CIPR_MODEL };
  }
}

async function directGeminiFallback(params: {
  prompt: string;
  scope: CiprScope;
  mode: CiprMode;
  model: string;
  context: Record<string, unknown>;
  byokKey: string;
}): Promise<CiprResponse> {
  const modeRule =
    params.mode === 'hint'
      ? 'MODE=HINT: NEVER emit UPDATE_NODE_CODE. Give Socratic explanation and at most one CREATE_NODE kind="note".'
      : 'MODE=AGENT: Emit UPDATE_NODE_CODE, CREATE_NODE (with tempId), and CONNECT_NODES using exact existing IDs or tempIds.';

  const preferred = LEGACY_MODEL_MAP[params.model] || params.model || DEFAULT_CIPR_MODEL;
  const candidates = Array.from(new Set([preferred, ...FALLBACK_CIPR_MODELS]));
  let lastError: Error | null = null;

  for (const selectedModel of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      selectedModel
    )}:generateContent?key=${encodeURIComponent(params.byokKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: `You are Cipr, the spatial AI agent inside Draft IDE (Pyodide Python uses input_data/result; JS/Visualizer uses input/return; __visual supports bar/plot/table). ${modeRule}`,
            },
          ],
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `USER REQUEST:\n${params.prompt}\n\nWORKSPACE CONTEXT (${params.scope}):\n${JSON.stringify(
                  params.context
                )}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              thought: { type: 'STRING' },
              reply: { type: 'STRING' },
              actions: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    type: { type: 'STRING', enum: ['UPDATE_NODE_CODE', 'CREATE_NODE', 'CONNECT_NODES'] },
                    nodeId: { type: 'STRING' },
                    tempId: { type: 'STRING' },
                    kind: { type: 'STRING', enum: ['python', 'javascript', 'html', 'css', 'cpp', 'c', 'csharp', 'java', 'visualizer', 'note'] },
                    title: { type: 'STRING' },
                    code: { type: 'STRING' },
                    sourceId: { type: 'STRING' },
                    targetId: { type: 'STRING' },
                  },
                  required: ['type'],
                },
              },
            },
            required: ['thought', 'reply', 'actions'],
          },
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      lastError = new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
      if (res.status === 404 || /NOT_FOUND|no longer available/i.test(errText)) {
        continue;
      }
      throw lastError;
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(stripJsonFence(raw)) as Partial<CiprResponse>;
    return {
      thought: typeof parsed.thought === 'string' ? parsed.thought : '',
      reply: typeof parsed.reply === 'string' ? parsed.reply : 'Done.',
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
    };
  }

  throw lastError ?? new Error('No available Gemini model responded.');
}

export async function askCipr(params: {
  prompt: string;
  scope: CiprScope;
  mode: CiprMode;
  model: string;
  context: Record<string, unknown>;
  byokKey: string;
}): Promise<
  | { ok: true; data: CiprResponse }
  | { ok: false; error: string; needsKey?: boolean }
> {
  try {
    const res = await fetch(apiUrl('/api/agent'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: params.prompt,
        scope: params.scope,
        mode: params.mode,
        model: params.model,
        context: params.context,
        apiKey: params.byokKey || undefined,
      }),
    });

    if (res.status === 404 && params.byokKey.trim()) {
      const data = await directGeminiFallback(params);
      return { ok: true, data };
    }

    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      error?: string;
      data?: CiprResponse;
    };

    if (!res.ok || !body.ok || !body.data) {
      return {
        ok: false,
        needsKey: body.code === 'MISSING_KEY',
        error: body.error || `Request failed (${res.status})`,
      };
    }

    return { ok: true, data: body.data };
  } catch (err) {
    if (params.byokKey.trim()) {
      try {
        const data = await directGeminiFallback(params);
        return { ok: true, data };
      } catch (directErr) {
        return {
          ok: false,
          error: directErr instanceof Error ? directErr.message : String(directErr),
        };
      }
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach /api/agent.',
    };
  }
}

export function applyCiprActions(
  actions: CiprAction[],
  mode: CiprMode,
  currentNodes: Node<DraftNodeData>[],
  currentEdges: Edge[],
  anchorNode?: Node<DraftNodeData> | null
): {
  nextNodes: Node<DraftNodeData>[];
  nextEdges: Edge[];
  badges: CiprAppliedBadge[];
  createdNodeIds: string[];
  blockedUpdates: number;
} {
  let nextNodes = currentNodes.map((n) => ({ ...n, data: { ...n.data } }));
  let nextEdges = currentEdges.map((e) => ({ ...e }));
  const badges: CiprAppliedBadge[] = [];
  const createdNodeIds: string[] = [];
  const idMap = new Map<string, string>();
  let blockedUpdates = 0;

  const maxBottomY =
    nextNodes.length > 0
      ? Math.max(...nextNodes.map((n) => n.position.y + 390))
      : 60;
  const createActions = actions.filter((a) => a.type === 'CREATE_NODE');
  let createIndex = 0;

  for (const action of actions) {
    if (action.type === 'UPDATE_NODE_CODE') {
      if (mode === 'hint') {
        blockedUpdates += 1;
        continue;
      }
      if (!action.nodeId || typeof action.code !== 'string') continue;
      const targetIdx = nextNodes.findIndex((n) => n.id === action.nodeId);
      if (targetIdx === -1) continue;
      const existing = nextNodes[targetIdx];
      nextNodes[targetIdx] = {
        ...existing,
        data: {
          ...existing.data,
          code: action.code,
          ...(action.title ? { title: action.title } : {}),
        },
      };
      badges.push({
        label: `Updated ${splitFilePath(nextNodes[targetIdx].data.title).basename}`,
        nodeId: existing.id,
        kind: 'updated',
      });
    } else if (action.type === 'CREATE_NODE') {
      const validKinds: DraftNodeKind[] = [
        'python',
        'javascript',
        'html',
        'css',
        'cpp',
        'c',
        'csharp',
        'java',
        'visualizer',
        'note',
      ];
      const kind: DraftNodeKind =
        action.kind && validKinds.includes(action.kind)
          ? action.kind
          : mode === 'hint'
          ? 'note'
          : 'python';
      const newId = `cipr-${kind}-${Date.now().toString(36)}-${createIndex}`;
      if (action.tempId) {
        idMap.set(action.tempId, newId);
      }

      const defaultTitle =
        kind === 'note'
          ? mode === 'hint'
            ? `notes/HINT_${createIndex + 1}.md`
            : `notes/NOTE_${createIndex + 1}.md`
          : kind === 'visualizer'
          ? `views/chart_${createIndex + 1}.view.js`
          : `pipelines/step_${createIndex + 1}${defaultExtensionForKind(kind)}`;

      const position =
        createActions.length === 1 && kind === 'note' && anchorNode
          ? { x: anchorNode.position.x, y: Math.max(20, anchorNode.position.y - 235) }
          : createActions.length === 1 && anchorNode
          ? { x: anchorNode.position.x + 500, y: anchorNode.position.y }
          : { x: 60 + createIndex * 500, y: maxBottomY + 80 };

      const newNode: Node<DraftNodeData> = {
        id: newId,
        type: kind === 'note' ? 'noteNode' : 'codeNode',
        position,
        data: {
          kind,
          title: action.title?.trim() || defaultTitle,
          code: action.code ?? '',
        },
      };

      nextNodes = [...nextNodes, newNode];
      createdNodeIds.push(newId);
      badges.push({
        label: `Created ${splitFilePath(newNode.data.title).basename}`,
        nodeId: newId,
        kind: 'created',
      });
      createIndex += 1;
    }
  }

  for (const action of actions) {
    if (action.type !== 'CONNECT_NODES') continue;
    const sourceId = action.sourceId ? idMap.get(action.sourceId) ?? action.sourceId : '';
    const targetId = action.targetId ? idMap.get(action.targetId) ?? action.targetId : '';
    if (!sourceId || !targetId || sourceId === targetId) continue;

    const srcNode = nextNodes.find((n) => n.id === sourceId);
    const tgtNode = nextNodes.find((n) => n.id === targetId);
    if (!srcNode || !tgtNode) continue;

    const exists = nextEdges.some((e) => e.source === sourceId && e.target === targetId);
    if (exists) continue;

    nextEdges.push({
      id: `e-cipr-${sourceId}-${targetId}-${Date.now().toString(36)}`,
      source: sourceId,
      target: targetId,
    });
    badges.push({
      label: `Wired ${splitFilePath(srcNode.data.title).basename} → ${splitFilePath(
        tgtNode.data.title
      ).basename}`,
      nodeId: targetId,
      kind: 'connected',
    });
  }

  return { nextNodes, nextEdges, badges, createdNodeIds, blockedUpdates };
}
