import type { Edge, Node } from '@xyflow/react';
import { isCompiledKind } from '../components/FileTypeIcon';
import { apiUrl } from './apiConfig';
import type { CompiledNodeKind, DraftNodeData, ExecutionResult, PyodideState } from '../types/draft';

interface PyodideInterface {
  runPythonAsync: (code: string) => Promise<unknown>;
  loadPackage: (names: string | string[]) => Promise<void>;
  globals: {
    set: (key: string, value: unknown) => void;
    get: (key: string) => unknown;
  };
  setStdout: (options: { batched: (msg: string) => void }) => void;
  setStderr: (options: { batched: (msg: string) => void }) => void;
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInterface>;
  }
}

let pyodidePromise: Promise<PyodideInterface> | null = null;
let pyodideStdoutBuffer: string[] = [];
let pyodideStderrBuffer: string[] = [];
let pyodideState: PyodideState = 'idle';
let installedPackages: string[] = ['json', 'math', 'statistics'];

const stateListeners = new Set<(state: PyodideState) => void>();

function setPyodideState(next: PyodideState) {
  pyodideState = next;
  stateListeners.forEach((fn) => fn(next));
}

export function getPyodideState(): PyodideState {
  return pyodideState;
}

export function getInstalledPackages(): string[] {
  return [...installedPackages];
}

export function subscribePyodideState(listener: (state: PyodideState) => void): () => void {
  stateListeners.add(listener);
  listener(pyodideState);
  return () => {
    stateListeners.delete(listener);
  };
}

async function getPyodide(onStatus?: (msg: string) => void): Promise<PyodideInterface> {
  if (pyodidePromise) return pyodidePromise;

  setPyodideState('loading');
  pyodidePromise = (async () => {
    onStatus?.('Loading Python (Pyodide WASM)...');
    if (!window.loadPyodide) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () =>
          reject(
            new Error('Failed to load Pyodide WASM. Check internet connection for initial download.')
          );
        document.head.appendChild(script);
      });
    }
    if (!window.loadPyodide) {
      throw new Error('Pyodide loader unavailable');
    }
    const pyodide = await window.loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
    });
    pyodide.setStdout({
      batched: (msg: string) => pyodideStdoutBuffer.push(msg),
    });
    pyodide.setStderr({
      batched: (msg: string) => pyodideStderrBuffer.push(msg),
    });
    setPyodideState('ready');
    return pyodide;
  })().catch((err) => {
    pyodidePromise = null;
    setPyodideState('error');
    throw err;
  });

  return pyodidePromise;
}

export async function warmupPython(onStatus?: (msg: string) => void): Promise<boolean> {
  try {
    await getPyodide(onStatus);
    onStatus?.('Python WASM ready');
    return true;
  } catch {
    return false;
  }
}

export async function installPythonPackage(
  pkgName: string,
  onStatus?: (msg: string) => void
): Promise<{ ok: boolean; message: string; installedPackages: string[] }> {
  const cleaned = pkgName.trim();
  if (!cleaned) {
    return {
      ok: false,
      message: 'Please enter a valid PyPI package name.',
      installedPackages: getInstalledPackages(),
    };
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(cleaned)) {
    return {
      ok: false,
      message: 'Invalid package name format.',
      installedPackages: getInstalledPackages(),
    };
  }

  try {
    const pyodide = await getPyodide(onStatus);
    onStatus?.(`Installing ${cleaned}...`);
    await pyodide.loadPackage('micropip');
    pyodide.globals.set('_draft_pkg_name', cleaned);
    await pyodide.runPythonAsync(`
import micropip
await micropip.install(_draft_pkg_name)
`);
    if (!installedPackages.includes(cleaned)) {
      installedPackages = [...installedPackages, cleaned];
    }
    return {
      ok: true,
      message: `Installed "${cleaned}" via micropip in Pyodide WASM.`,
      installedPackages: getInstalledPackages(),
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : String(err),
      installedPackages: getInstalledPackages(),
    };
  }
}

export async function runJavaScript(
  code: string,
  input: unknown,
  inputs: unknown[] = [],
  expressionMode = false
): Promise<ExecutionResult> {
  const start = performance.now();

  const workerSource = `
    self.onmessage = async (e) => {
      const { code, input, inputs, expressionMode } = e.data;
      const logs = [];
      const consoleProxy = {
        log: (...args) => logs.push(args.map(formatArg).join(' ')),
        warn: (...args) => logs.push('[warn] ' + args.map(formatArg).join(' ')),
        error: (...args) => logs.push('[error] ' + args.map(formatArg).join(' ')),
      };
      function formatArg(val) {
        if (typeof val === 'string') return val;
        try { return JSON.stringify(val, null, 2); } catch { return String(val); }
      }
      try {
        let fn;
        if (expressionMode) {
          try {
            fn = new Function('input', 'inputs', 'console', '"use strict"; return (\\n' + code + '\\n);');
          } catch {
            fn = new Function('input', 'inputs', 'console', '"use strict";\\n' + code);
          }
        } else {
          fn = new Function('input', 'inputs', 'console', '"use strict";\\n' + code);
        }
        const result = await fn(input, inputs, consoleProxy);
        self.postMessage({ ok: true, stdout: logs.join('\\n'), value: result });
      } catch (err) {
        self.postMessage({
          ok: false,
          stdout: logs.join('\\n'),
          error: err && err.message ? err.message : String(err),
        });
      }
    };
  `;

  return new Promise<ExecutionResult>((resolve) => {
    const blob = new Blob([workerSource], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = window.setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        status: 'error',
        stdout: '',
        error: 'Execution timed out after 5s (possible infinite loop).',
        durationMs: Math.round(performance.now() - start),
      });
    }, 5000);

    worker.onmessage = (event) => {
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      const { ok, stdout, value, error } = event.data;
      const durationMs = Math.round(performance.now() - start);
      if (ok) {
        resolve({ status: 'success', stdout: stdout || '', value, durationMs });
      } else {
        resolve({
          status: 'error',
          stdout: stdout || '',
          error: error || 'Runtime error',
          durationMs,
        });
      }
    };

    worker.onerror = (err) => {
      window.clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        status: 'error',
        stdout: '',
        error: err.message || 'Worker error',
        durationMs: Math.round(performance.now() - start),
      });
    };

    worker.postMessage({ code, input: input ?? null, inputs, expressionMode });
  });
}

export async function runPython(
  code: string,
  input: unknown,
  inputs: unknown[] = [],
  onStatus?: (msg: string) => void
): Promise<ExecutionResult> {
  const start = performance.now();
  try {
    const pyodide = await getPyodide(onStatus);
    pyodideStdoutBuffer = [];
    pyodideStderrBuffer = [];

    pyodide.globals.set('_draft_raw_input', JSON.stringify(input ?? null));
    pyodide.globals.set('_draft_raw_inputs', JSON.stringify(inputs ?? []));

    const wrappedCode = `
import json
input_data = json.loads(_draft_raw_input)
inputs_list = json.loads(_draft_raw_inputs)
result = None
${code}
json.dumps(result) if result is not None else None
`;
    const rawResult = await pyodide.runPythonAsync(wrappedCode);
    let parsedValue: unknown = undefined;
    if (typeof rawResult === 'string') {
      try {
        parsedValue = JSON.parse(rawResult);
      } catch {
        parsedValue = rawResult;
      }
    } else if (rawResult !== undefined && rawResult !== null) {
      parsedValue = rawResult;
    }

    const stdout = [...pyodideStdoutBuffer, ...pyodideStderrBuffer].join('\n');
    return {
      status: 'success',
      stdout,
      value: parsedValue,
      durationMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    const stdout = [...pyodideStdoutBuffer, ...pyodideStderrBuffer].join('\n');
    return {
      status: 'error',
      stdout,
      error: err instanceof Error ? err.message : String(err),
      durationMs: Math.round(performance.now() - start),
    };
  }
}

export async function runReplCommand(
  kind: 'python' | 'javascript',
  snippet: string,
  onStatus?: (msg: string) => void
): Promise<ExecutionResult> {
  const trimmed = snippet.trim();
  if (!trimmed) {
    return { status: 'idle', stdout: '' };
  }

  if (kind === 'javascript') {
    return runJavaScript(trimmed, null, [], true);
  }

  const start = performance.now();
  try {
    const pyodide = await getPyodide(onStatus);
    pyodideStdoutBuffer = [];
    pyodideStderrBuffer = [];

    const raw = await pyodide.runPythonAsync(trimmed);
    const stdout = [...pyodideStdoutBuffer, ...pyodideStderrBuffer].join('\n');
    let value: unknown = undefined;
    if (raw !== undefined && raw !== null) {
      if (typeof raw === 'object' && typeof (raw as { toString?: () => string }).toString === 'function') {
        value = (raw as { toString: () => string }).toString();
      } else {
        value = raw;
      }
    }
    return {
      status: 'success',
      stdout,
      value,
      durationMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    const stdout = [...pyodideStdoutBuffer, ...pyodideStderrBuffer].join('\n');
    return {
      status: 'error',
      stdout,
      error: err instanceof Error ? err.message : String(err),
      durationMs: Math.round(performance.now() - start),
    };
  }
}

const WANDBOX_MAP: Record<CompiledNodeKind, { compiler: string; compilerOptionRaw: string }> = {
  c: { compiler: 'gcc-13.2.0-c', compilerOptionRaw: '-O2' },
  cpp: { compiler: 'gcc-13.2.0', compilerOptionRaw: '-O2\n-std=c++20' },
  csharp: { compiler: 'mono-6.12.0.199', compilerOptionRaw: '' },
  java: { compiler: 'openjdk-jdk-21+35', compilerOptionRaw: '' },
};

function parseTrailingJson(stdout: string): unknown {
  const lines = stdout
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return undefined;
  const last = lines[lines.length - 1];
  if (
    (last.startsWith('{') && last.endsWith('}')) ||
    (last.startsWith('[') && last.endsWith(']'))
  ) {
    try {
      return JSON.parse(last);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function runCompiledLanguage(
  kind: CompiledNodeKind,
  code: string,
  filename: string,
  input: unknown,
  onStatus?: (msg: string) => void
): Promise<ExecutionResult> {
  const start = performance.now();
  const stdin =
    input === null || input === undefined
      ? ''
      : typeof input === 'string'
      ? input
      : JSON.stringify(input);

  onStatus?.(`Compiling ${kind.toUpperCase()}...`);

  try {
    const res = await fetch(apiUrl('/api/compile'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, code, filename, stdin }),
    });

    if (res.status === 404) {
      // Static-host fallback directly to Wandbox compile API
      const rt = WANDBOX_MAP[kind];
      const preparedCode =
        kind === 'java'
          ? code.replace(
              /\bpublic(\s+(?:final\s+|abstract\s+)?class\s+[A-Za-z_][A-Za-z0-9_]*)/,
              '$1'
            )
          : code;
      const wPayload: Record<string, string> = {
        compiler: rt.compiler,
        code: preparedCode,
        stdin,
      };
      if (rt.compilerOptionRaw) {
        wPayload['compiler-option-raw'] = rt.compilerOptionRaw;
      }
      const wRes = await fetch('https://wandbox.org/api/compile.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wPayload),
      });
      if (!wRes.ok) {
        return {
          status: 'error',
          stdout: '',
          error: `Compiler returned HTTP ${wRes.status}`,
          durationMs: Math.round(performance.now() - start),
        };
      }
      const wData = (await wRes.json()) as {
        status?: string;
        compiler_output?: string;
        compiler_error?: string;
        compiler_message?: string;
        program_output?: string;
        program_error?: string;
      };
      const durationMs = Math.round(performance.now() - start);
      const parsedExit = Number.parseInt(String(wData.status ?? '0'), 10);
      const exitCode = Number.isNaN(parsedExit) ? 1 : parsedExit;
      const stdout = [wData.compiler_output, wData.program_output]
        .filter(Boolean)
        .join('\n')
        .trimEnd();
      const stderr = [wData.compiler_error || wData.compiler_message, wData.program_error]
        .filter(Boolean)
        .join('\n')
        .trimEnd();
      if (exitCode !== 0) {
        return {
          status: 'error',
          stdout,
          error: stderr || `Exited with code ${exitCode}`,
          durationMs,
        };
      }
      return { status: 'success', stdout, value: parseTrailingJson(stdout), durationMs };
    }

    const body = (await res.json()) as {
      ok?: boolean;
      stdout?: string;
      stderr?: string;
      error?: string;
      exitCode?: number;
    };
    const durationMs = Math.round(performance.now() - start);
    if (!body.ok) {
      return {
        status: 'error',
        stdout: body.stdout || '',
        error: body.stderr || body.error || `Exited with code ${body.exitCode ?? 1}`,
        durationMs,
      };
    }

    const stdout = body.stdout || '';
    return {
      status: 'success',
      stdout,
      value: parseTrailingJson(stdout),
      durationMs,
    };
  } catch (err) {
    return {
      status: 'error',
      stdout: '',
      error: err instanceof Error ? err.message : String(err),
      durationMs: Math.round(performance.now() - start),
    };
  }
}

export async function executeNode(
  node: Node<DraftNodeData>,
  upstreamValues: unknown[],
  onStatus?: (msg: string) => void
): Promise<ExecutionResult> {
  const primaryInput =
    upstreamValues.length === 0
      ? null
      : upstreamValues.length === 1
      ? upstreamValues[0]
      : upstreamValues;

  if (node.data.kind === 'python') {
    return runPython(node.data.code, primaryInput, upstreamValues, onStatus);
  }
  if (node.data.kind === 'javascript' || node.data.kind === 'visualizer') {
    return runJavaScript(node.data.code, primaryInput, upstreamValues, false);
  }
  if (isCompiledKind(node.data.kind)) {
    return runCompiledLanguage(node.data.kind, node.data.code, node.data.title, primaryInput, onStatus);
  }
  if (node.data.kind === 'html' || node.data.kind === 'css') {
    return {
      status: 'success',
      stdout: 'Updated in Live Web View',
      value: node.data.code,
      durationMs: 0,
    };
  }
  return { status: 'idle', stdout: '' };
}

export function getTopologicalOrder(nodes: Node<DraftNodeData>[], edges: Edge[]): string[] {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const id of nodeIds) {
    inDegree.set(id, 0);
    adj.set(id, []);
  }

  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    adj.get(edge.source)!.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const order: string[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    order.push(curr);
    for (const next of adj.get(curr) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  for (const id of nodeIds) {
    if (!order.includes(id)) order.push(id);
  }

  return order;
}
