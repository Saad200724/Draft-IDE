import type { Edge, Node } from '@xyflow/react';
import { inferKindFromPath } from '../components/FileTypeIcon';
import type {
  DraftNodeData,
  GitFileChange,
  GithubRepoLink,
  GithubUser,
} from '../types/draft';

const GH_TOKEN_STORAGE_KEY = 'draft-github-token';
const GH_API = 'https://api.github.com';

const IGNORED_DIRS = ['node_modules/', '.git/', 'dist/', 'build/', '.next/', '__pycache__/', '.venv/'];
const IGNORED_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  '.ds_store',
]);
const ALLOWED_EXTENSIONS = [
  '.py',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.html',
  '.htm',
  '.css',
  '.cpp',
  '.cc',
  '.cxx',
  '.hpp',
  '.c',
  '.h',
  '.cs',
  '.java',
  '.md',
  '.txt',
  '.json',
  '.yml',
  '.yaml',
];

export function loadGithubToken(): string {
  try {
    return localStorage.getItem(GH_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveGithubToken(token: string): void {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      localStorage.setItem(GH_TOKEN_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(GH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

export function loadSavedRepoLink(roomId: string): GithubRepoLink | null {
  try {
    const raw = localStorage.getItem(`draft-gh-repo-${roomId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GithubRepoLink;
    if (parsed && parsed.owner && parsed.repo && parsed.branch && parsed.baseline) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveRepoLink(roomId: string, link: GithubRepoLink | null): void {
  try {
    const key = `draft-gh-repo-${roomId}`;
    if (link) {
      localStorage.setItem(key, JSON.stringify(link));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage issues
  }
}

export function parseGithubRepo(raw: string): {
  owner: string;
  repo: string;
  branch?: string;
} | null {
  const cleaned = raw.trim().replace(/\.git$/, '').replace(/\/+$/, '');
  if (!cleaned) return null;

  const urlMatch = /github\.com\/([^/\s]+)\/([^/\s]+)(?:\/tree\/([^/\s]+))?/i.exec(cleaned);
  if (urlMatch) {
    return {
      owner: urlMatch[1],
      repo: urlMatch[2],
      branch: urlMatch[3],
    };
  }

  const slugMatch = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(cleaned);
  if (slugMatch) {
    return { owner: slugMatch[1], repo: slugMatch[2] };
  }

  return null;
}

function ghHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token && token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

async function ghJson<T>(path: string, token?: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${GH_API}${path}`, {
    ...init,
    headers: {
      ...ghHeaders(token),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message || `GitHub API error (${res.status})`);
  }
  return (await res.json()) as T;
}

function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export async function verifyGithubToken(token: string): Promise<GithubUser> {
  const data = await ghJson<{ login: string; avatar_url: string; name?: string }>('/user', token);
  return { login: data.login, avatarUrl: data.avatar_url, name: data.name };
}

export async function listRepoBranches(
  owner: string,
  repo: string,
  token?: string
): Promise<string[]> {
  const data = await ghJson<Array<{ name: string }>>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=30`,
    token
  );
  return data.map((b) => b.name);
}

export async function forkGithubRepo(
  owner: string,
  repo: string,
  token: string
): Promise<{ owner: string; repo: string; defaultBranch: string; forkedFrom: string }> {
  if (!token.trim()) {
    throw new Error('A GitHub Personal Access Token (repo scope) is required to fork.');
  }

  const forked = await ghJson<{
    owner: { login: string };
    name: string;
    default_branch: string;
  }>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/forks`, token, {
    method: 'POST',
  });

  const targetOwner = forked.owner.login;
  const targetRepo = forked.name;
  let defaultBranch = forked.default_branch || 'main';

  // Wait briefly until GitHub finishes initializing the fork
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const check = await ghJson<{ default_branch: string }>(
        `/repos/${encodeURIComponent(targetOwner)}/${encodeURIComponent(targetRepo)}/branches`,
        token
      );
      if (Array.isArray(check)) {
        const meta = await ghJson<{ default_branch: string }>(
          `/repos/${encodeURIComponent(targetOwner)}/${encodeURIComponent(targetRepo)}`,
          token
        );
        defaultBranch = meta.default_branch || defaultBranch;
        break;
      }
    } catch {
      await new Promise((r) => window.setTimeout(r, 1500));
    }
  }

  return {
    owner: targetOwner,
    repo: targetRepo,
    defaultBranch,
    forkedFrom: `${owner}/${repo}`,
  };
}

function shouldIncludeFile(path: string, size?: number): boolean {
  const lower = path.toLowerCase();
  if (lower === '.draft-canvas.json') return false;
  if (IGNORED_DIRS.some((d) => lower.includes(d) || lower.startsWith(d))) return false;
  const base = lower.split('/').pop() || '';
  if (IGNORED_FILES.has(base)) return false;
  if (size !== undefined && size > 120_000) return false;
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function scoreFilePriority(path: string): number {
  const lower = path.toLowerCase();
  if (lower === 'readme.md') return 0;
  if (lower.endsWith('index.html')) return 1;
  if (lower.endsWith('.css')) return 2;
  if (lower.endsWith('.py') || lower.endsWith('.js') || lower.endsWith('.cpp') || lower.endsWith('.java') || lower.endsWith('.cs') || lower.endsWith('.c')) return 3;
  return 4;
}

interface CanvasLayoutFile {
  positions?: Record<string, { x: number; y: number }>;
  edges?: Array<{ id: string; sourcePath: string; targetPath: string }>;
}

export async function pullGithubRepo(params: {
  owner: string;
  repo: string;
  branch?: string;
  token?: string;
  forkedFrom?: string;
}): Promise<{
  nodes: Node<DraftNodeData>[];
  edges: Edge[];
  repoLink: GithubRepoLink;
  branches: string[];
}> {
  const { owner, repo, token, forkedFrom } = params;
  const repoMeta = await ghJson<{ default_branch: string }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    token
  );
  const branch = params.branch || repoMeta.default_branch || 'main';
  const ref = await ghJson<{ object: { sha: string } }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/heads/${encodeURIComponent(branch)}`,
    token
  );
  const headSha = ref.object.sha;

  const treeRes = await ghJson<{
    tree: Array<{ path: string; type: string; sha: string; size?: number }>;
  }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${headSha}?recursive=1`,
    token
  );

  let layout: CanvasLayoutFile | null = null;
  const layoutEntry = treeRes.tree.find(
    (entry) => entry.type === 'blob' && entry.path === '.draft-canvas.json'
  );
  if (layoutEntry) {
    try {
      const blob = await ghJson<{ content: string }>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${layoutEntry.sha}`,
        token
      );
      layout = JSON.parse(decodeBase64Utf8(blob.content)) as CanvasLayoutFile;
    } catch {
      layout = null;
    }
  }

  const candidateFiles = treeRes.tree
    .filter((item) => item.type === 'blob' && shouldIncludeFile(item.path, item.size))
    .sort((a, b) => scoreFilePriority(a.path) - scoreFilePriority(b.path) || a.path.localeCompare(b.path))
    .slice(0, 18);

  const baseline: Record<string, string> = {};
  const nodes: Node<DraftNodeData>[] = [];
  const pathToId = new Map<string, string>();

  const cols = 3;
  const xStep = 500;
  const yStep = 380;

  await Promise.all(
    candidateFiles.map(async (item, idx) => {
      const blob = await ghJson<{ content: string; encoding: string }>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${item.sha}`,
        token
      );
      const content =
        blob.encoding === 'base64' ? decodeBase64Utf8(blob.content || '') : blob.content || '';
      baseline[item.path] = content;

      const kind = inferKindFromPath(item.path);
      const id = `gh-${item.path.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      pathToId.set(item.path, id);

      const savedPos = layout?.positions?.[item.path];
      const col = idx % cols;
      const row = Math.floor(idx / cols);

      nodes.push({
        id,
        type: kind === 'note' ? 'noteNode' : 'codeNode',
        position: savedPos ?? { x: 40 + col * xStep, y: 40 + row * yStep },
        data: {
          kind,
          title: item.path,
          code: content,
        },
      });
    })
  );

  // Maintain deterministic order
  nodes.sort((a, b) => a.data.title.localeCompare(b.data.title));

  const edges: Edge[] = [];
  if (layout?.edges && Array.isArray(layout.edges)) {
    for (const edge of layout.edges) {
      const srcId = pathToId.get(edge.sourcePath);
      const tgtId = pathToId.get(edge.targetPath);
      if (srcId && tgtId) {
        edges.push({ id: edge.id || `e-${srcId}-${tgtId}`, source: srcId, target: tgtId });
      }
    }
  }

  let branches: string[] = [branch];
  try {
    branches = await listRepoBranches(owner, repo, token);
  } catch {
    // Fallback to active branch
  }

  return {
    nodes,
    edges,
    branches,
    repoLink: {
      owner,
      repo,
      branch,
      headSha,
      forkedFrom,
      lastSyncedAt: new Date().toISOString(),
      baseline,
    },
  };
}

export function computeGitChanges(
  nodes: Node<DraftNodeData>[],
  baseline: Record<string, string>
): GitFileChange[] {
  const changes: GitFileChange[] = [];
  const currentPaths = new Map<string, Node<DraftNodeData>>();

  for (const node of nodes) {
    const path = node.data.title.trim().replace(/^\/+/, '');
    if (!path) continue;
    currentPaths.set(path, node);
    if (!(path in baseline)) {
      changes.push({
        path,
        status: 'A',
        nodeId: node.id,
        oldContent: '',
        newContent: node.data.code,
      });
    } else if (baseline[path] !== node.data.code) {
      changes.push({
        path,
        status: 'M',
        nodeId: node.id,
        oldContent: baseline[path],
        newContent: node.data.code,
      });
    }
  }

  for (const [path, oldContent] of Object.entries(baseline)) {
    if (!currentPaths.has(path)) {
      changes.push({
        path,
        status: 'D',
        oldContent,
        newContent: '',
      });
    }
  }

  return changes.sort((a, b) => a.path.localeCompare(b.path));
}

export interface DiffLine {
  type: 'same' | 'add' | 'del';
  text: string;
}

export function buildLineDiff(oldStr: string, newStr: string): DiffLine[] {
  const oldLines = oldStr ? oldStr.split('\n') : [];
  const newLines = newStr ? newStr.split('\n') : [];
  const result: DiffLine[] = [];
  const maxLen = Math.max(oldLines.length, newLines.length);

  for (let i = 0; i < Math.min(maxLen, 160); i += 1) {
    const a = oldLines[i];
    const b = newLines[i];
    if (a === b) {
      if (a !== undefined) result.push({ type: 'same', text: a });
    } else {
      if (a !== undefined) result.push({ type: 'del', text: a });
      if (b !== undefined) result.push({ type: 'add', text: b });
    }
  }
  return result;
}

export async function pushGithubCommit(params: {
  repoLink: GithubRepoLink;
  nodes: Node<DraftNodeData>[];
  edges: Edge[];
  message: string;
  token: string;
  includeCanvasLayout: boolean;
}): Promise<{
  commitSha: string;
  commitUrl: string;
  nextBaseline: Record<string, string>;
}> {
  const { repoLink, nodes, edges, message, token, includeCanvasLayout } = params;
  if (!token.trim()) {
    throw new Error('GitHub PAT is required to commit and push.');
  }
  if (!message.trim()) {
    throw new Error('Please enter a commit message.');
  }

  const changes = computeGitChanges(nodes, repoLink.baseline);
  if (changes.length === 0 && !includeCanvasLayout) {
    throw new Error('No file changes to commit.');
  }

  const basePath = `/repos/${encodeURIComponent(repoLink.owner)}/${encodeURIComponent(
    repoLink.repo
  )}`;

  const ref = await ghJson<{ object: { sha: string } }>(
    `${basePath}/git/ref/heads/${encodeURIComponent(repoLink.branch)}`,
    token
  );
  const latestCommitSha = ref.object.sha;

  const latestCommit = await ghJson<{ tree: { sha: string } }>(
    `${basePath}/git/commits/${latestCommitSha}`,
    token
  );

  const treeItems: Array<{
    path: string;
    mode: '100644';
    type: 'blob';
    sha: string | null;
  }> = [];

  for (const ch of changes) {
    if (ch.status === 'D') {
      treeItems.push({ path: ch.path, mode: '100644', type: 'blob', sha: null });
    } else {
      const blob = await ghJson<{ sha: string }>(`${basePath}/git/blobs`, token, {
        method: 'POST',
        body: JSON.stringify({ content: ch.newContent, encoding: 'utf-8' }),
      });
      treeItems.push({ path: ch.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
  }

  if (includeCanvasLayout) {
    const idToPath = new Map(nodes.map((n) => [n.id, n.data.title.trim()]));
    const positions: Record<string, { x: number; y: number }> = {};
    for (const n of nodes) {
      const p = n.data.title.trim();
      if (p) positions[p] = { x: Math.round(n.position.x), y: Math.round(n.position.y) };
    }
    const layoutPayload: CanvasLayoutFile = {
      positions,
      edges: edges
        .map((e) => ({
          id: e.id,
          sourcePath: idToPath.get(e.source) || '',
          targetPath: idToPath.get(e.target) || '',
        }))
        .filter((e) => e.sourcePath && e.targetPath),
    };
    const layoutBlob = await ghJson<{ sha: string }>(`${basePath}/git/blobs`, token, {
      method: 'POST',
      body: JSON.stringify({
        content: JSON.stringify(layoutPayload, null, 2),
        encoding: 'utf-8',
      }),
    });
    treeItems.push({
      path: '.draft-canvas.json',
      mode: '100644',
      type: 'blob',
      sha: layoutBlob.sha,
    });
  }

  const newTree = await ghJson<{ sha: string }>(`${basePath}/git/trees`, token, {
    method: 'POST',
    body: JSON.stringify({
      base_tree: latestCommit.tree.sha,
      tree: treeItems,
    }),
  });

  const newCommit = await ghJson<{ sha: string; html_url: string }>(
    `${basePath}/git/commits`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        message: message.trim(),
        tree: newTree.sha,
        parents: [latestCommitSha],
      }),
    }
  );

  await ghJson(`${basePath}/git/refs/heads/${encodeURIComponent(repoLink.branch)}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ sha: newCommit.sha, force: false }),
  });

  const nextBaseline: Record<string, string> = {};
  for (const n of nodes) {
    const p = n.data.title.trim().replace(/^\/+/, '');
    if (p) nextBaseline[p] = n.data.code;
  }

  return {
    commitSha: newCommit.sha,
    commitUrl:
      newCommit.html_url ||
      `https://github.com/${repoLink.owner}/${repoLink.repo}/commit/${newCommit.sha}`,
    nextBaseline,
  };
}
