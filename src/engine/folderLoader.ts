import type { Edge, Node } from '@xyflow/react';
import { inferKindFromPath, splitFilePath } from '../components/FileTypeIcon';
import type { DraftNodeData } from '../types/draft';

export const MAX_FOLDER_FILES = 250;
export const MAX_FILE_BYTES = 262_144; // 256 KB

export const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dist-ssr',
  'build',
  'release',
  'out',
  '.next',
  '.nuxt',
  '__pycache__',
  '.venv',
  'venv',
  'target',
  'bin',
  'obj',
  '.idea',
  '.vscode',
  '.gradle',
  'coverage',
]);

const SUPPORTED_EXTENSIONS = [
  '.py',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.html',
  '.htm',
  '.css',
  '.scss',
  '.cpp',
  '.cc',
  '.cxx',
  '.hpp',
  '.c',
  '.h',
  '.cs',
  '.java',
  '.json',
  '.md',
  '.markdown',
  '.txt',
  '.yml',
  '.yaml',
  '.xml',
  '.svg',
  '.sh',
  '.bat',
  '.kt',
  '.kts',
  '.gradle',
  '.properties',
  '.toml',
];

const PRIORITY_BASENAMES = [
  'index.html',
  'styles.css',
  'style.css',
  'app.js',
  'main.py',
  'app.py',
  'main.cpp',
  'main.c',
  'main.java',
  'program.cs',
  'readme.md',
];

export interface LoadedFolderFile {
  relativePath: string;
  content: string;
}

export function isSupportedSourcePath(relPath: string): boolean {
  const normalized = relPath.replace(/\\/g, '/').toLowerCase();
  const base = normalized.split('/').pop() || normalized;
  if (base === '.env.example') return true;
  if (base.endsWith('.min.js') || base.endsWith('.min.css') || base === 'package-lock.json') {
    return false;
  }
  return SUPPORTED_EXTENSIONS.some((ext) => base.endsWith(ext));
}

export function hasIgnoredDirSegment(relPath: string): boolean {
  const parts = relPath.replace(/\\/g, '/').split('/');
  // Only check directory segments (exclude the filename itself)
  for (let i = 0; i < parts.length - 1; i++) {
    if (IGNORED_DIRS.has(parts[i])) return true;
  }
  return false;
}

function priorityScore(relPath: string): number {
  const lower = relPath.replace(/\\/g, '/').toLowerCase();
  const base = splitFilePath(lower).basename;
  const idx = PRIORITY_BASENAMES.indexOf(base);
  if (idx !== -1) return idx;
  const depth = lower.split('/').length;
  return 100 + depth;
}

export function buildWorkspaceFromFolder(
  rootName: string,
  rawFiles: LoadedFolderFile[]
): {
  nodes: Node<DraftNodeData>[];
  edges: Edge[];
  openCount: number;
  totalCount: number;
} {
  const prefix = rootName ? `${rootName.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')}/` : '';

  const normalized = rawFiles
    .map((f) => {
      let rel = f.relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
      if (prefix && rel.startsWith(prefix)) {
        rel = rel.slice(prefix.length);
      }
      return { relativePath: rel, content: f.content };
    })
    .filter((f) => f.relativePath.length > 0 && !hasIgnoredDirSegment(f.relativePath));

  normalized.sort((a, b) => {
    const scoreDiff = priorityScore(a.relativePath) - priorityScore(b.relativePath);
    if (scoreDiff !== 0) return scoreDiff;
    return a.relativePath.localeCompare(b.relativePath);
  });

  const stamp = Date.now().toString(36);
  const initialOpenMax = Math.min(3, normalized.length);

  const nodes: Node<DraftNodeData>[] = normalized.map((file, idx) => {
    const kind = inferKindFromPath(file.relativePath);
    const isOpen = idx < initialOpenMax;
    const position = isOpen
      ? { x: 60 + idx * 500, y: 60 }
      : { x: 60 + ((idx - initialOpenMax) % 3) * 500, y: 460 + Math.floor((idx - initialOpenMax) / 3) * 400 };

    return {
      id: `fld-${stamp}-${idx}`,
      type: kind === 'note' ? 'noteNode' : 'codeNode',
      position,
      data: {
        kind,
        title: file.relativePath,
        code: file.content,
        closed: !isOpen,
      },
    };
  });

function isBrowserScriptCandidate(title: string, code: string): boolean {
  const base = splitFilePath(title).basename.toLowerCase();
  if (!/\.(js|mjs)$/.test(base)) return false;
  if (base.includes('.config.') || base.endsWith('.min.js') || base.endsWith('.spec.js') || base.endsWith('.test.js')) {
    return false;
  }
  if (/\bmodule\.exports\b|\bexports\.\w+\s*=/.test(code)) return false;
  return true;
}

  // Auto-wire local CSS/JS files in the same folder to index.html if present
  const edges: Edge[] = [];
  const indexHtml = nodes.find(
    (n) => n.data.kind === 'html' && splitFilePath(n.data.title).basename.toLowerCase() === 'index.html'
  );
  if (indexHtml) {
    const htmlFolder = splitFilePath(indexHtml.data.title).folder;
    for (const n of nodes) {
      if (n.id === indexHtml.id) continue;
      const folder = splitFilePath(n.data.title).folder;
      if (folder !== htmlFolder) continue;
      if (n.data.kind === 'css') {
        edges.push({
          id: `e-fld-${n.id}-${indexHtml.id}`,
          source: n.id,
          target: indexHtml.id,
        });
      } else if (n.data.kind === 'javascript' && isBrowserScriptCandidate(n.data.title, n.data.code)) {
        edges.push({
          id: `e-fld-${n.id}-${indexHtml.id}`,
          source: n.id,
          target: indexHtml.id,
        });
      }
    }
  }

  return {
    nodes,
    edges,
    openCount: initialOpenMax,
    totalCount: nodes.length,
  };
}

export async function readWebFolderFileList(fileList: FileList): Promise<{
  rootName: string;
  files: LoadedFolderFile[];
  skippedCount: number;
}> {
  const all = Array.from(fileList);
  const firstRel = (all[0] as File & { webkitRelativePath?: string })?.webkitRelativePath || '';
  const rootName = firstRel.includes('/') ? firstRel.split('/')[0] : 'ProjectFolder';

  const candidates: Array<{ file: File; relPath: string }> = [];
  let skippedCount = 0;

  for (const file of all) {
    const relPath =
      ((file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name).replace(
        /\\/g,
        '/'
      );
    if (
      hasIgnoredDirSegment(relPath) ||
      !isSupportedSourcePath(relPath) ||
      file.size > MAX_FILE_BYTES
    ) {
      skippedCount += 1;
      continue;
    }
    candidates.push({ file, relPath });
  }

  candidates.sort((a, b) => {
    const scoreDiff = priorityScore(a.relPath) - priorityScore(b.relPath);
    if (scoreDiff !== 0) return scoreDiff;
    return a.relPath.localeCompare(b.relPath);
  });

  const selected = candidates.slice(0, MAX_FOLDER_FILES);
  if (candidates.length > MAX_FOLDER_FILES) {
    skippedCount += candidates.length - MAX_FOLDER_FILES;
  }

  const files = await Promise.all(
    selected.map(async ({ file, relPath }) => ({
      relativePath: relPath,
      content: await file.text(),
    }))
  );

  return { rootName, files, skippedCount };
}
