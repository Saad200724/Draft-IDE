export type DraftNodeKind = 'python' | 'javascript' | 'visualizer' | 'note';

export type PyodideState = 'idle' | 'loading' | 'ready' | 'error';

export type CiprScope = 'file' | 'pipeline' | 'canvas';
export type CiprMode = 'agent' | 'hint';

export interface CiprAction {
  type: 'UPDATE_NODE_CODE' | 'CREATE_NODE' | 'CONNECT_NODES';
  nodeId?: string;
  tempId?: string;
  kind?: DraftNodeKind;
  title?: string;
  code?: string;
  sourceId?: string;
  targetId?: string;
}

export interface CiprResponse {
  thought: string;
  reply: string;
  actions: CiprAction[];
}

export interface CiprAppliedBadge {
  label: string;
  nodeId?: string;
  kind: 'updated' | 'created' | 'connected';
}

export interface CiprMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  scope: CiprScope;
  mode: CiprMode;
  thought?: string;
  badges?: CiprAppliedBadge[];
  isError?: boolean;
  needsKey?: boolean;
  timestamp: string;
}

export interface VisualMetric {
  label: string;
  value: string | number;
}

export interface VisualBarSpec {
  __visual: 'bar';
  title?: string;
  subtitle?: string;
  metrics?: VisualMetric[];
  bars: Array<{ label: string; value: number; color?: string }>;
}

export interface VisualPlotSpec {
  __visual: 'plot';
  title?: string;
  subtitle?: string;
  xLabel?: string;
  yLabel?: string;
  metrics?: VisualMetric[];
  points: Array<{ x: number; y: number }>;
}

export interface VisualTableSpec {
  __visual: 'table';
  title?: string;
  subtitle?: string;
  metrics?: VisualMetric[];
  columns: string[];
  rows: Array<Array<string | number | boolean>>;
}

export type VisualOutputSpec = VisualBarSpec | VisualPlotSpec | VisualTableSpec;

export interface ExecutionResult {
  status: 'idle' | 'running' | 'success' | 'error';
  stdout: string;
  value?: unknown;
  error?: string;
  durationMs?: number;
}

export interface DraftNodeData extends Record<string, unknown> {
  kind: DraftNodeKind;
  title: string;
  code: string;
  execution?: ExecutionResult;
  hasUpstream?: boolean;
  upstreamTitle?: string;
  upstreamTitles?: string[];
  compact?: boolean;
}

export interface UserProfile {
  name: string;
  color: string;
}

export interface PeerPresence {
  clientId: number;
  name: string;
  color: string;
  cursor?: { x: number; y: number } | null;
}

export interface ConsoleLogEntry {
  id: string;
  timestamp: string;
  nodeId?: string;
  sourceTitle: string;
  kind: DraftNodeKind | 'system' | 'repl' | 'pkg' | 'cipr';
  level: 'info' | 'success' | 'error';
  message: string;
  durationMs?: number;
}

export interface DraftTemplate {
  id: string;
  name: string;
  description: string;
  difficulty?: 'Beginner' | 'Intermediate';
  tags?: string[];
  nodes: Array<{
    id: string;
    type: 'codeNode' | 'noteNode';
    position: { x: number; y: number };
    data: DraftNodeData;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
  }>;
}

export interface DraftProjectFile {
  version: 1;
  name: string;
  exportedAt: string;
  nodes: Array<{
    id: string;
    type: 'codeNode' | 'noteNode';
    position: { x: number; y: number };
    data: DraftNodeData;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
  }>;
}
