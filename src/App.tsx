import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  EdgeChangeset,
  MarkerType,
  MiniMap,
  NodeChangeset,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import { BottomDock, type DockTab } from './components/BottomDock';
import { CanvasToolbar, type CanvasToolMode } from './components/CanvasToolbar';
import { CiprPanel } from './components/CiprPanel';
import { CodeNode } from './components/CodeNode';
import { CommandPalette, type PaletteCommand } from './components/CommandPalette';
import { LANGUAGE_META, LANGUAGE_META_MAP, inferKindFromPath } from './components/FileTypeIcon';
import { FocusEditorModal } from './components/FocusEditorModal';
import { IdeSidebar, type SidebarTab } from './components/IdeSidebar';
import { Navbar } from './components/Navbar';
import { NoteNode } from './components/NoteNode';
import { ProfileModal } from './components/ProfileModal';
import { ProModal } from './components/ProModal';
import { ShareModal } from './components/ShareModal';
import { StatusBar } from './components/StatusBar';
import { WebPreviewPanel } from './components/WebPreviewPanel';
import { WelcomeCanvas } from './components/WelcomeCanvas';
import { DRAFT_TEMPLATES } from './data/templates';
import { getDesktopBridge } from './engine/apiConfig';
import {
  buildWorkspaceFromFolder,
  readWebFolderFileList,
} from './engine/folderLoader';
import {
  applyCiprActions,
  askCipr,
  buildCiprContext,
  fetchCiprServerStatus,
  loadByokKey,
  loadCiprModel,
  saveByokKey,
  saveCiprModel,
} from './engine/ciprClient';
import {
  executeNode,
  getInstalledPackages,
  getTopologicalOrder,
  installPythonPackage,
  runReplCommand,
  subscribePyodideState,
  warmupPython,
} from './engine/executor';
import {
  computeGitChanges,
  forkGithubRepo,
  loadGithubToken,
  loadSavedRepoLink,
  parseGithubRepo,
  pullGithubRepo,
  pushGithubCommit,
  saveGithubToken,
  saveRepoLink,
  verifyGithubToken,
} from './engine/githubClient';
import { hasWebProjectFiles } from './engine/webBundler';
import { getOrCreateRoomId, useYjsSync } from './sync/useYjsSync';
import type {
  CiprMessage,
  CiprMode,
  CiprScope,
  ConsoleLogEntry,
  DraftNodeData,
  DraftNodeKind,
  DraftProjectFile,
  ExecutionResult,
  GithubRepoLink,
  GithubUser,
  PyodideState,
} from './types/draft';

const nodeTypes = {
  codeNode: CodeNode,
  noteNode: NoteNode,
};

function nowStamp(): string {
  const d = new Date();
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function isTypingContext(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('.monaco-editor') || target.closest('.nokey')) return true;
  if (target.getAttribute('role') === 'textbox') return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function DraftCanvas() {
  const [roomId, setRoomId] = useState<string>(() => getOrCreateRoomId());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('explorer');
  const [dockOpen, setDockOpen] = useState(true);
  const [dockTab, setDockTab] = useState<DockTab>('console');
  const [toolMode, setToolMode] = useState<CanvasToolMode>('select');
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [showWires, setShowWires] = useState(false);
  const [rightPane, setRightPane] = useState<'none' | 'cipr' | 'preview'>('none');
  const ciprOpen = rightPane === 'cipr';
  const previewOpen = rightPane === 'preview';
  const [previewRefreshTick, setPreviewRefreshTick] = useState(0);
  const [previewHtmlId, setPreviewHtmlId] = useState<string | null>(null);
  const [ciprScope, setCiprScope] = useState<CiprScope>('file');
  const [ciprMode, setCiprMode] = useState<CiprMode>('agent');
  const [ciprTargetNodeId, setCiprTargetNodeId] = useState<string | null>(null);
  const [ciprMessages, setCiprMessages] = useState<CiprMessage[]>([]);
  const [ciprBusy, setCiprBusy] = useState(false);
  const [ciprHasServerKey, setCiprHasServerKey] = useState(false);
  const [ciprByokKey, setCiprByokKey] = useState<string>(() => loadByokKey());
  const [ciprModel, setCiprModel] = useState<string>(() => loadCiprModel());
  const [ciprDraftPrompt, setCiprDraftPrompt] = useState<string | undefined>(undefined);
  const [ciprUndoStack, setCiprUndoStack] = useState<
    Array<{ nodes: Node<DraftNodeData>[]; edges: Edge[] }>
  >([]);
  const [githubToken, setGithubToken] = useState<string>(() => loadGithubToken());
  const [githubUser, setGithubUser] = useState<GithubUser | null>(null);
  const [githubRepo, setGithubRepo] = useState<GithubRepoLink | null>(() => loadSavedRepoLink(roomId));
  const [githubBranches, setGithubBranches] = useState<string[]>(() =>
    loadSavedRepoLink(roomId)?.branch ? [loadSavedRepoLink(roomId)!.branch] : []
  );
  const [githubBusy, setGithubBusy] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [proOpen, setProOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [expandedNodeId, setExpandedNodeId] = useState<string | null>(null);
  const [isRunningPipeline, setIsRunningPipeline] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [executions, setExecutions] = useState<Record<string, ExecutionResult>>({});
  const [logs, setLogs] = useState<ConsoleLogEntry[]>([]);
  const [pyodideState, setPyodideState] = useState<PyodideState>('idle');
  const [installedPackages, setInstalledPackages] = useState<string[]>(() =>
    getInstalledPackages()
  );
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);
  const [workspaceName, setWorkspaceName] = useState<string | null>(null);
  const [localDiskRoot, setLocalDiskRoot] = useState<string | null>(null);
  const localFilesInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const { screenToFlowPosition, flowToScreenPosition, setCenter, fitView } = useReactFlow();

  const {
    nodes,
    edges,
    peers,
    isOnline,
    localSynced,
    signalingConnected,
    myProfile,
    setYNodes,
    setYEdges,
    replaceWorkspace,
    loadTemplate,
    updateMyProfile,
    broadcastCursor,
  } = useYjsSync(roomId);

  const activeToolMode: CanvasToolMode = spaceHeld ? 'pan' : toolMode;

  useEffect(() => subscribePyodideState(setPyodideState), []);

  useEffect(() => {
    void fetchCiprServerStatus().then((status) => {
      setCiprHasServerKey(status.hasServerKey);
    });
  }, []);

  useEffect(() => {
    if (!githubToken.trim()) {
      setGithubUser(null);
      return;
    }
    void verifyGithubToken(githubToken)
      .then((user) => setGithubUser(user))
      .catch(() => setGithubUser(null));
  }, [githubToken]);

  useEffect(() => {
    const saved = loadSavedRepoLink(roomId);
    setGithubRepo(saved);
    setGithubBranches(saved ? [saved.branch] : []);
  }, [roomId]);

  const hasWebFiles = useMemo(() => hasWebProjectFiles(nodes), [nodes]);
  const githubChanges = useMemo(
    () => (githubRepo ? computeGitChanges(nodes, githubRepo.baseline) : []),
    [nodes, githubRepo]
  );

  const appendLog = useCallback((entry: Omit<ConsoleLogEntry, 'id' | 'timestamp'>) => {
    setLogs((prev) => [
      ...prev.slice(-199),
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowStamp(),
      },
    ]);
  }, []);

  const getUpstreamInfo = useCallback(
    (
      targetId: string,
      currentNodes: Node<DraftNodeData>[],
      currentEdges: Edge[],
      outputOverride?: Record<string, unknown>
    ) => {
      const nodeById = new Map(currentNodes.map((n) => [n.id, n]));
      const incoming = currentEdges
        .filter((e) => e.target === targetId)
        .sort((a, b) => {
          const ay = nodeById.get(a.source)?.position.y ?? 0;
          const by = nodeById.get(b.source)?.position.y ?? 0;
          return ay - by;
        });

      const titles = incoming.map((e) => nodeById.get(e.source)?.data.title ?? e.source);
      const values = incoming.map((e) => {
        if (outputOverride && Object.prototype.hasOwnProperty.call(outputOverride, e.source)) {
          return outputOverride[e.source];
        }
        return executions[e.source]?.value;
      });

      return { titles, values };
    },
    [executions]
  );

  const handleNodesChange = useCallback(
    (changes: NodeChangeset<Node<DraftNodeData>>) => {
      setYNodes((prev) => changes.applyTo(prev));
    },
    [setYNodes]
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChangeset<Edge>) => {
      setYEdges((prev) => changes.applyTo(prev));
    },
    [setYEdges]
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target || connection.source === connection.target) return;
      const alreadyExists = edges.some(
        (e) => e.source === connection.source && e.target === connection.target
      );
      if (alreadyExists) return;
      const srcTitle = nodes.find((n) => n.id === connection.source)?.data.title ?? connection.source;
      const tgtTitle = nodes.find((n) => n.id === connection.target)?.data.title ?? connection.target;
      const newEdge: Edge = {
        id: `e-${connection.source}-${connection.target}-${Date.now()}`,
        source: connection.source,
        target: connection.target,
      };
      setYEdges((prev) => addEdge(newEdge, prev));
      appendLog({
        sourceTitle: 'Canvas',
        kind: 'system',
        level: 'info',
        message: `Connected ${srcTitle} → ${tgtTitle}.`,
      });
    },
    [edges, nodes, setYEdges, appendLog]
  );

  const handleToggleConnection = useCallback(
    (sourceId: string, targetId: string) => {
      if (!sourceId || !targetId || sourceId === targetId) return;
      const existing = edges.find((e) => e.source === sourceId && e.target === targetId);
      const srcTitle = nodes.find((n) => n.id === sourceId)?.data.title ?? sourceId;
      const tgtTitle = nodes.find((n) => n.id === targetId)?.data.title ?? targetId;
      if (existing) {
        setYEdges((prev) => prev.filter((e) => e.id !== existing.id));
        appendLog({
          sourceTitle: 'Canvas',
          kind: 'system',
          level: 'info',
          message: `Disconnected ${srcTitle} → ${tgtTitle}.`,
        });
      } else {
        const newEdge: Edge = {
          id: `e-${sourceId}-${targetId}-${Date.now()}`,
          source: sourceId,
          target: targetId,
        };
        setYEdges((prev) => addEdge(newEdge, prev));
        appendLog({
          sourceTitle: 'Canvas',
          kind: 'system',
          level: 'success',
          message: `Connected ${srcTitle} → ${tgtTitle}.`,
        });
      }
    },
    [edges, nodes, setYEdges, appendLog]
  );

  const handleRemoveEdge = useCallback(
    (edgeId: string) => {
      setYEdges((prev) => prev.filter((e) => e.id !== edgeId));
    },
    [setYEdges]
  );

  const handleCodeChange = useCallback(
    (id: string, code: string) => {
      setYNodes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, data: { ...n.data, code } } : n))
      );
    },
    [setYNodes]
  );

  const handleTitleChange = useCallback(
    (id: string, title: string) => {
      setYNodes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, data: { ...n.data, title } } : n))
      );
    },
    [setYNodes]
  );

  const handleCloseNode = useCallback(
    (id: string) => {
      const target = nodes.find((n) => n.id === id);
      if (!target) return;
      setYNodes((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, selected: false, data: { ...n.data, closed: true } } : n
        )
      );
      setExpandedNodeId((prev) => (prev === id ? null : prev));
      appendLog({
        nodeId: id,
        sourceTitle: 'Canvas',
        kind: 'system',
        level: 'info',
        message: `Closed ${target.data.title} (reopen anytime from Explorer).`,
      });
    },
    [nodes, setYNodes, appendLog]
  );

  const handleReopenAllNodes = useCallback(() => {
    setYNodes((prev) =>
      prev.map((n) => (n.data.closed ? { ...n, data: { ...n.data, closed: false } } : n))
    );
    appendLog({
      sourceTitle: 'Canvas',
      kind: 'system',
      level: 'info',
      message: 'Reopened all workspace files on canvas.',
    });
    requestAnimationFrame(() => fitView({ padding: 0.2, duration: 280 }));
  }, [setYNodes, appendLog, fitView]);

  const handleDeleteNode = useCallback(
    (id: string) => {
      const target = nodes.find((n) => n.id === id);
      if (!target) return;
      const confirmed = window.confirm(`Delete "${target.data.title}" from workspace?`);
      if (!confirmed) return;
      setYNodes((prev) => prev.filter((n) => n.id !== id));
      setYEdges((prev) => prev.filter((e) => e.source !== id && e.target !== id));
      setExpandedNodeId((prev) => (prev === id ? null : prev));
      appendLog({
        sourceTitle: 'Explorer',
        kind: 'system',
        level: 'info',
        message: `Deleted ${target.data.title}.`,
      });
    },
    [nodes, setYNodes, setYEdges, appendLog]
  );

  const handleDuplicateNode = useCallback(
    (id: string) => {
      const source = nodes.find((n) => n.id === id);
      if (!source) return;
      const copyId = `${source.data.kind}-${Date.now().toString(36)}`;
      const cloned: Node<DraftNodeData> = {
        ...source,
        id: copyId,
        position: { x: source.position.x + 44, y: source.position.y + 44 },
        selected: false,
        data: {
          ...source.data,
          title: `copy_${source.data.title}`,
        },
      };
      setYNodes((prev) => [...prev, cloned]);
    },
    [nodes, setYNodes]
  );

  const handleFocusNode = useCallback(
    (id: string) => {
      const node = nodes.find((n) => n.id === id);
      if (!node) return;
      const wasClosed = Boolean(node.data.closed);
      setYNodes((prev) =>
        prev.map((n) =>
          n.id === id
            ? { ...n, selected: true, data: wasClosed ? { ...n.data, closed: false } : n.data }
            : { ...n, selected: false }
        )
      );
      if (wasClosed) {
        requestAnimationFrame(() => {
          setCenter(node.position.x + 225, node.position.y + 170, {
            zoom: 0.92,
            duration: 320,
          });
        });
      } else {
        setCenter(node.position.x + 225, node.position.y + 170, {
          zoom: 0.92,
          duration: 320,
        });
      }
    },
    [nodes, setCenter, setYNodes]
  );

  const handleRunNode = useCallback(
    async (id: string) => {
      const target = nodes.find((n) => n.id === id);
      if (!target || target.data.kind === 'note') return;

      const { values } = getUpstreamInfo(id, nodes, edges);

      setExecutions((prev) => ({
        ...prev,
        [id]: { status: 'running', stdout: '' },
      }));

      if (target.data.kind === 'html' || target.data.kind === 'css') {
        if (target.data.kind === 'html') setPreviewHtmlId(id);
        setRightPane('preview');
        setPreviewRefreshTick((t) => t + 1);
      }

      const result = await executeNode(target, values, (msg) => setStatusMessage(msg));
      setStatusMessage(null);

      setExecutions((prev) => ({
        ...prev,
        [id]: result,
      }));

      appendLog({
        nodeId: id,
        sourceTitle: target.data.title,
        kind: target.data.kind,
        level: result.status === 'error' ? 'error' : 'success',
        message:
          result.status === 'error'
            ? result.error || 'Execution failed'
            : result.stdout ||
              (result.value !== undefined && result.value !== null
                ? 'OK (inspect payload in Data Inspector).'
                : 'OK'),
        durationMs: result.durationMs,
      });
    },
    [nodes, edges, getUpstreamInfo, appendLog]
  );

  const handleRunPipeline = useCallback(async () => {
    setIsRunningPipeline(true);
    appendLog({
      sourceTitle: 'Pipeline',
      kind: 'system',
      level: 'info',
      message: 'Running wired pipeline...',
    });

    const order = getTopologicalOrder(nodes, edges);
    const localOutputs: Record<string, unknown> = {};
    let ranCount = 0;

    for (const id of order) {
      const node = nodes.find((n) => n.id === id);
      if (!node || node.data.kind === 'note') continue;

      const { values } = getUpstreamInfo(id, nodes, edges, localOutputs);
      ranCount += 1;

      setExecutions((prev) => ({
        ...prev,
        [id]: { status: 'running', stdout: '' },
      }));

      const result = await executeNode(node, values, (msg) => setStatusMessage(msg));
      localOutputs[id] = result.value;

      setExecutions((prev) => ({
        ...prev,
        [id]: result,
      }));

      appendLog({
        nodeId: id,
        sourceTitle: node.data.title,
        kind: node.data.kind,
        level: result.status === 'error' ? 'error' : 'success',
        message:
          result.status === 'error'
            ? result.error || 'Execution failed'
            : result.stdout || 'OK',
        durationMs: result.durationMs,
      });
    }

    appendLog({
      sourceTitle: 'Pipeline',
      kind: 'system',
      level: 'success',
      message: `Completed ${ranCount} frame${ranCount === 1 ? '' : 's'}.`,
    });

    setStatusMessage(null);
    setIsRunningPipeline(false);
  }, [nodes, edges, getUpstreamInfo, appendLog]);

  const handleAddNodeInFolder = useCallback(
    (folder: string | null, kind: DraftNodeKind) => {
      const id = `${kind}-${Date.now().toString(36)}`;
      const count = nodes.filter((n) => n.data.kind === kind).length + 1;
      const offset = (nodes.length % 5) * 36;
      const meta = LANGUAGE_META_MAP[kind];

      const defaultFolder = folder !== null ? folder : meta.defaultFolder;
      const fileStem =
        count === 1 && (kind === 'html' || kind === 'css' || kind === 'java' || kind === 'csharp')
          ? meta.baseName
          : `${meta.baseName}_${count}`;
      const title = defaultFolder
        ? `${defaultFolder}/${fileStem}${meta.extension}`
        : `${fileStem}${meta.extension}`;

      const newNode: Node<DraftNodeData> = {
        id,
        type: kind === 'note' ? 'noteNode' : 'codeNode',
        position: { x: 140 + offset, y: 120 + offset },
        data: { kind, title, code: meta.starterCode },
      };

      setYNodes((prev) => [...prev, newNode]);
      setToolMode('select');
      if (kind === 'html' || kind === 'css') {
        if (kind === 'html') setPreviewHtmlId(id);
        setRightPane('preview');
      }
      appendLog({
        nodeId: id,
        sourceTitle: 'Canvas',
        kind,
        level: 'info',
        message: `Created ${title}.`,
      });
    },
    [nodes, setYNodes, appendLog]
  );

  const handleAddNode = useCallback(
    (kind: DraftNodeKind) => {
      handleAddNodeInFolder(null, kind);
    },
    [handleAddNodeInFolder]
  );

  const handleSwitchRoom = useCallback(
    (nextRoom: string) => {
      if (!nextRoom || nextRoom === roomId) return;
      const params = new URLSearchParams(window.location.search);
      params.set('room', nextRoom);
      window.history.pushState({}, '', `${window.location.pathname}?${params.toString()}`);
      setExecutions({});
      setExpandedNodeId(null);
      setRoomId(nextRoom);
      appendLog({
        sourceTitle: 'Sync',
        kind: 'system',
        level: 'info',
        message: `Switched to room "${nextRoom}".`,
      });
    },
    [roomId, appendLog]
  );

  const handleWarmupPython = useCallback(() => {
    void warmupPython((msg) => setStatusMessage(msg)).then((ok) => {
      setStatusMessage(null);
      appendLog({
        sourceTitle: 'Pyodide',
        kind: 'pkg',
        level: ok ? 'success' : 'error',
        message: ok
          ? 'Python 3.12 WASM runtime ready.'
          : 'Failed to load Pyodide WASM from CDN.',
      });
    });
  }, [appendLog]);

  const handleInstallPackage = useCallback(
    async (pkgName: string) => {
      const res = await installPythonPackage(pkgName, (msg) => setStatusMessage(msg));
      setStatusMessage(null);
      setInstalledPackages(res.installedPackages);
      appendLog({
        sourceTitle: 'micropip',
        kind: 'pkg',
        level: res.ok ? 'success' : 'error',
        message: res.message,
      });
      return { ok: res.ok, message: res.message };
    },
    [appendLog]
  );

  const handleRunRepl = useCallback(
    async (lang: 'python' | 'javascript', snippet: string) => {
      const res = await runReplCommand(lang, snippet, (msg) => setStatusMessage(msg));
      setStatusMessage(null);
      appendLog({
        sourceTitle: `REPL/${lang === 'python' ? 'PY' : 'JS'}`,
        kind: 'repl',
        level: res.status === 'error' ? 'error' : 'success',
        message: `> ${snippet} → ${
          res.status === 'error'
            ? res.error ?? 'Error'
            : res.stdout || String(res.value ?? 'undefined')
        }`,
        durationMs: res.durationMs,
      });
      return res;
    },
    [appendLog]
  );

  const handleSelectTemplate = useCallback(
    (templateId: string) => {
      const tpl = DRAFT_TEMPLATES.find((t) => t.id === templateId);
      setExecutions({});
      setExpandedNodeId(null);
      setWorkspaceName(tpl ? tpl.name : null);
      setLocalDiskRoot(null);
      loadTemplate(templateId);
      if (tpl && tpl.nodes.some((n) => n.data.kind === 'html' || n.data.kind === 'css')) {
        setRightPane('preview');
        setPreviewRefreshTick((t) => t + 1);
      }
      if (tpl) {
        appendLog({
          sourceTitle: 'Template',
          kind: 'system',
          level: 'info',
          message: `Opened "${tpl.name}".`,
        });
      }
      requestAnimationFrame(() => fitView({ padding: 0.18, duration: 280 }));
    },
    [loadTemplate, appendLog, fitView]
  );

  const handleSaveGithubToken = useCallback(
    async (token: string) => {
      const cleaned = token.trim();
      saveGithubToken(cleaned);
      setGithubToken(cleaned);
      if (!cleaned) {
        setGithubUser(null);
        return;
      }
      const user = await verifyGithubToken(cleaned);
      setGithubUser(user);
      appendLog({
        sourceTitle: 'GitHub',
        kind: 'git',
        level: 'success',
        message: `Authenticated as @${user.login}.`,
      });
    },
    [appendLog]
  );

  const handleOpenGithubRepo = useCallback(
    async (rawInput: string) => {
      const parsed = parseGithubRepo(rawInput);
      if (!parsed) throw new Error('Enter a valid GitHub repo (owner/repo or full URL).');
      setGithubBusy('open');
      try {
        const res = await pullGithubRepo({
          owner: parsed.owner,
          repo: parsed.repo,
          branch: parsed.branch,
          token: githubToken || undefined,
        });
        setExecutions({});
        setExpandedNodeId(null);
        setWorkspaceName(`${res.repoLink.owner}/${res.repoLink.repo}`);
        setLocalDiskRoot(null);
        replaceWorkspace(res.nodes, res.edges);
        setGithubRepo(res.repoLink);
        setGithubBranches(res.branches);
        saveRepoLink(roomId, res.repoLink);
        if (hasWebProjectFiles(res.nodes)) {
          setRightPane('preview');
        }
        appendLog({
          sourceTitle: 'GitHub',
          kind: 'git',
          level: 'success',
          message: `Pulled ${res.nodes.length} files from ${res.repoLink.owner}/${res.repoLink.repo}@${res.repoLink.branch}.`,
        });
        requestAnimationFrame(() => fitView({ padding: 0.18, duration: 300 }));
      } finally {
        setGithubBusy(null);
      }
    },
    [githubToken, roomId, replaceWorkspace, appendLog, fitView]
  );

  const handleForkGithubRepo = useCallback(
    async (rawInput: string) => {
      const parsed = parseGithubRepo(rawInput);
      if (!parsed) throw new Error('Enter a valid GitHub repo (owner/repo or full URL).');
      setGithubBusy('fork');
      try {
        const forked = await forkGithubRepo(parsed.owner, parsed.repo, githubToken);
        const res = await pullGithubRepo({
          owner: forked.owner,
          repo: forked.repo,
          branch: forked.defaultBranch,
          token: githubToken,
          forkedFrom: forked.forkedFrom,
        });
        setExecutions({});
        setExpandedNodeId(null);
        setWorkspaceName(`${res.repoLink.owner}/${res.repoLink.repo}`);
        setLocalDiskRoot(null);
        replaceWorkspace(res.nodes, res.edges);
        setGithubRepo(res.repoLink);
        setGithubBranches(res.branches);
        saveRepoLink(roomId, res.repoLink);
        if (hasWebProjectFiles(res.nodes)) {
          setRightPane('preview');
        }
        appendLog({
          sourceTitle: 'GitHub',
          kind: 'git',
          level: 'success',
          message: `Forked ${forked.forkedFrom} → ${forked.owner}/${forked.repo} (${res.nodes.length} files loaded).`,
        });
        requestAnimationFrame(() => fitView({ padding: 0.18, duration: 300 }));
      } finally {
        setGithubBusy(null);
      }
    },
    [githubToken, roomId, replaceWorkspace, appendLog, fitView]
  );

  const handlePullGithubRepo = useCallback(async () => {
    if (!githubRepo) return;
    setGithubBusy('pull');
    try {
      const res = await pullGithubRepo({
        owner: githubRepo.owner,
        repo: githubRepo.repo,
        branch: githubRepo.branch,
        token: githubToken || undefined,
        forkedFrom: githubRepo.forkedFrom,
      });
      setExecutions({});
      replaceWorkspace(res.nodes, res.edges);
      setGithubRepo(res.repoLink);
      setGithubBranches(res.branches);
      saveRepoLink(roomId, res.repoLink);
      appendLog({
        sourceTitle: 'GitHub',
        kind: 'git',
        level: 'success',
        message: `Pulled latest ${res.repoLink.owner}/${res.repoLink.repo}@${res.repoLink.branch}.`,
      });
    } finally {
      setGithubBusy(null);
    }
  }, [githubRepo, githubToken, roomId, replaceWorkspace, appendLog]);

  const handleSwitchGithubBranch = useCallback(
    async (branch: string) => {
      if (!githubRepo || branch === githubRepo.branch) return;
      setGithubBusy('pull');
      try {
        const res = await pullGithubRepo({
          owner: githubRepo.owner,
          repo: githubRepo.repo,
          branch,
          token: githubToken || undefined,
          forkedFrom: githubRepo.forkedFrom,
        });
        setExecutions({});
        replaceWorkspace(res.nodes, res.edges);
        setGithubRepo(res.repoLink);
        setGithubBranches(res.branches);
        saveRepoLink(roomId, res.repoLink);
        appendLog({
          sourceTitle: 'GitHub',
          kind: 'git',
          level: 'info',
          message: `Switched branch to ${branch}.`,
        });
      } finally {
        setGithubBusy(null);
      }
    },
    [githubRepo, githubToken, roomId, replaceWorkspace, appendLog]
  );

  const handlePushGithubRepo = useCallback(
    async (message: string, includeLayout: boolean) => {
      if (!githubRepo) return null;
      setGithubBusy('push');
      try {
        const res = await pushGithubCommit({
          repoLink: githubRepo,
          nodes,
          edges,
          message,
          token: githubToken,
          includeCanvasLayout: includeLayout,
        });
        const updated: GithubRepoLink = {
          ...githubRepo,
          headSha: res.commitSha,
          lastSyncedAt: new Date().toISOString(),
          baseline: res.nextBaseline,
        };
        setGithubRepo(updated);
        saveRepoLink(roomId, updated);
        appendLog({
          sourceTitle: 'GitHub',
          kind: 'git',
          level: 'success',
          message: `Pushed ${res.commitSha.slice(0, 7)} to ${githubRepo.owner}/${githubRepo.repo}@${githubRepo.branch}: "${message}"`,
        });
        return res.commitUrl;
      } finally {
        setGithubBusy(null);
      }
    },
    [githubRepo, nodes, edges, githubToken, roomId, appendLog]
  );

  const handleDisconnectGithub = useCallback(() => {
    setGithubRepo(null);
    setGithubBranches([]);
    saveRepoLink(roomId, null);
  }, [roomId]);

  const handleExportProject = useCallback(() => {
    const payload: DraftProjectFile = {
      version: 1,
      name: roomId,
      exportedAt: new Date().toISOString(),
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.type === 'noteNode' ? 'noteNode' : 'codeNode',
        position: n.position,
        data: {
          kind: n.data.kind,
          title: n.data.title,
          code: n.data.code,
        },
      })),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
      })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${roomId}.draft.json`;
    link.click();
    URL.revokeObjectURL(url);

    appendLog({
      sourceTitle: 'Export',
      kind: 'system',
      level: 'success',
      message: `Saved ${roomId}.draft.json (${payload.nodes.length} frames).`,
    });
  }, [roomId, nodes, edges, appendLog]);

  const handleImportProject = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as Partial<DraftProjectFile>;
          if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
            throw new Error('Invalid .draft.json format (missing nodes/edges).');
          }
          setExecutions({});
          setExpandedNodeId(null);
          replaceWorkspace(
            parsed.nodes as Node<DraftNodeData>[],
            parsed.edges.map((e) => ({ ...e }))
          );
          appendLog({
            sourceTitle: 'Import',
            kind: 'system',
            level: 'success',
            message: `Imported ${file.name} (${parsed.nodes.length} frames).`,
          });
          requestAnimationFrame(() => fitView({ padding: 0.2, duration: 280 }));
        } catch (err) {
          appendLog({
            sourceTitle: 'Import',
            kind: 'system',
            level: 'error',
            message: err instanceof Error ? err.message : 'Import failed.',
          });
        }
      };
      reader.readAsText(file);
    },
    [replaceWorkspace, appendLog, fitView]
  );

  const handleOpenLocalFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const files = Array.from(fileList);
      if (files.length === 1 && files[0].name.toLowerCase().endsWith('.draft.json')) {
        handleImportProject(files[0]);
        return;
      }

      try {
        const readResults = await Promise.all(
          files.map(async (file) => ({
            name: file.name,
            code: await file.text(),
          }))
        );

        const baseX = nodes.length > 0 ? Math.max(...nodes.map((n) => n.position.x)) + 520 : 60;
        const created: Node<DraftNodeData>[] = readResults.map((entry, idx) => {
          const kind = inferKindFromPath(entry.name);
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          return {
            id: `local-${Date.now().toString(36)}-${idx}`,
            type: kind === 'note' ? 'noteNode' : 'codeNode',
            position: { x: baseX + col * 500, y: 60 + row * 400 },
            data: {
              kind,
              title: entry.name,
              code: entry.code,
            },
          };
        });

        setYNodes((prev) => [...prev, ...created]);
        if (hasWebProjectFiles(created)) {
          const firstHtml = created.find((n) => n.data.kind === 'html');
          if (firstHtml) setPreviewHtmlId(firstHtml.id);
          setRightPane('preview');
        }
        appendLog({
          sourceTitle: 'Workspace',
          kind: 'system',
          level: 'success',
          message: `Opened ${created.length} local file${created.length === 1 ? '' : 's'}.`,
        });
        requestAnimationFrame(() => fitView({ padding: 0.2, duration: 280 }));
      } catch (err) {
        appendLog({
          sourceTitle: 'Workspace',
          kind: 'system',
          level: 'error',
          message: err instanceof Error ? err.message : 'Failed to read local files.',
        });
      }
    },
    [nodes, setYNodes, handleImportProject, appendLog, fitView]
  );

  const handleOpenFolder = useCallback(async () => {
    const desktop = getDesktopBridge();
    if (desktop?.openFolder) {
      try {
        const res = await desktop.openFolder();
        if (res.canceled || !res.files) return;
        const rootName = res.rootName || 'ProjectFolder';
        const built = buildWorkspaceFromFolder(rootName, res.files);
        setExecutions({});
        setExpandedNodeId(null);
        setGithubRepo(null);
        setGithubBranches([]);
        saveRepoLink(roomId, null);
        setWorkspaceName(rootName);
        setLocalDiskRoot(res.rootPath || null);
        replaceWorkspace(built.nodes, built.edges);
        if (hasWebProjectFiles(built.nodes)) {
          const firstHtml = built.nodes.find((n) => n.data.kind === 'html');
          if (firstHtml) setPreviewHtmlId(firstHtml.id);
          setRightPane('preview');
        }
        appendLog({
          sourceTitle: 'Workspace',
          kind: 'system',
          level: 'success',
          message: `Opened folder "${rootName}" (${built.totalCount} files · ${built.openCount} open on canvas, rest in Explorer${
            res.skippedCount ? `, ${res.skippedCount} skipped` : ''
          }).`,
        });
        requestAnimationFrame(() => fitView({ padding: 0.2, duration: 300 }));
      } catch (err) {
        appendLog({
          sourceTitle: 'Workspace',
          kind: 'system',
          level: 'error',
          message: err instanceof Error ? err.message : 'Failed to open folder.',
        });
      }
      return;
    }

    folderInputRef.current?.click();
  }, [roomId, replaceWorkspace, appendLog, fitView]);

  const handleWebFolderPicked = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      try {
        const { rootName, files, skippedCount } = await readWebFolderFileList(fileList);
        if (files.length === 0) {
          appendLog({
            sourceTitle: 'Workspace',
            kind: 'system',
            level: 'info',
            message: `No supported source files found in "${rootName}".`,
          });
          return;
        }
        const built = buildWorkspaceFromFolder(rootName, files);
        setExecutions({});
        setExpandedNodeId(null);
        setGithubRepo(null);
        setGithubBranches([]);
        saveRepoLink(roomId, null);
        setWorkspaceName(rootName);
        setLocalDiskRoot(null);
        replaceWorkspace(built.nodes, built.edges);
        if (hasWebProjectFiles(built.nodes)) {
          const firstHtml = built.nodes.find((n) => n.data.kind === 'html');
          if (firstHtml) setPreviewHtmlId(firstHtml.id);
          setRightPane('preview');
        }
        appendLog({
          sourceTitle: 'Workspace',
          kind: 'system',
          level: 'success',
          message: `Opened folder "${rootName}" (${built.totalCount} files · ${built.openCount} open on canvas, rest in Explorer${
            skippedCount ? `, ${skippedCount} skipped` : ''
          }).`,
        });
        requestAnimationFrame(() => fitView({ padding: 0.2, duration: 300 }));
      } catch (err) {
        appendLog({
          sourceTitle: 'Workspace',
          kind: 'system',
          level: 'error',
          message: err instanceof Error ? err.message : 'Failed to read project folder.',
        });
      }
    },
    [roomId, replaceWorkspace, appendLog, fitView]
  );

  const handleSaveAllToDisk = useCallback(async () => {
    const desktop = getDesktopBridge();
    if (localDiskRoot && desktop?.saveFile) {
      let savedCount = 0;
      let failedCount = 0;
      for (const n of nodes) {
        const res = await desktop.saveFile({
          rootPath: localDiskRoot,
          relativePath: n.data.title,
          content: n.data.code,
        });
        if (res.ok) savedCount += 1;
        else failedCount += 1;
      }
      setStatusMessage(
        failedCount === 0
          ? `Saved ${savedCount} file${savedCount === 1 ? '' : 's'} to disk`
          : `Saved ${savedCount}, failed ${failedCount}`
      );
      window.setTimeout(() => setStatusMessage(null), 2200);
      appendLog({
        sourceTitle: 'Workspace',
        kind: 'system',
        level: failedCount === 0 ? 'success' : 'error',
        message: `Saved ${savedCount} file${savedCount === 1 ? '' : 's'} to ${workspaceName || localDiskRoot}${
          failedCount ? ` (${failedCount} failed)` : ''
        }.`,
      });
      return;
    }

    setStatusMessage('Synced locally in IndexedDB');
    window.setTimeout(() => setStatusMessage(null), 2000);
    appendLog({
      sourceTitle: 'Workspace',
      kind: 'system',
      level: 'info',
      message: 'Workspace synced locally in IndexedDB.',
    });
  }, [localDiskRoot, nodes, workspaceName, appendLog]);

  const handleCloseWorkspace = useCallback(() => {
    setExecutions({});
    setExpandedNodeId(null);
    setWorkspaceName(null);
    setLocalDiskRoot(null);
    setGithubRepo(null);
    setGithubBranches([]);
    saveRepoLink(roomId, null);
    setRightPane('none');
    replaceWorkspace([], []);
    appendLog({
      sourceTitle: 'Workspace',
      kind: 'system',
      level: 'info',
      message: 'Workspace closed. Returned to Start Screen.',
    });
  }, [roomId, replaceWorkspace, appendLog]);

  // Global IDE & Figma tool shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (mod && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((prev) => !prev);
        return;
      }
      if (mod && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setRightPane((prev) => (prev === 'cipr' ? 'none' : 'cipr'));
        return;
      }
      if (mod && e.key === '`') {
        e.preventDefault();
        setDockOpen((prev) => !prev);
        return;
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveAllToDisk();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        void handleOpenFolder();
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        localFilesInputRef.current?.click();
        return;
      }
      if (mod && e.shiftKey && e.key === 'Enter') {
        e.preventDefault();
        void handleRunPipeline();
        return;
      }

      if (!mod && !e.altKey && !isTypingContext(e.target)) {
        if (e.code === 'Space' && !document.querySelector('dialog[open]')) {
          e.preventDefault();
          if (!e.repeat) setSpaceHeld(true);
        } else if (e.key.toLowerCase() === 'v') {
          setToolMode('select');
        } else if (e.key.toLowerCase() === 'h') {
          setToolMode('pan');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpaceHeld(false);
      }
    };

    const onBlur = () => setSpaceHeld(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleRunPipeline, handleSaveAllToDisk, handleOpenFolder]);

  const handleAskCiprFromNode = useCallback(
    (nodeId: string, preset?: { mode: CiprMode; prompt?: string }) => {
      setCiprTargetNodeId(nodeId);
      setCiprScope('file');
      if (preset?.mode) setCiprMode(preset.mode);
      if (preset?.prompt) setCiprDraftPrompt(preset.prompt);
      setRightPane('cipr');
    },
    []
  );

  const ciprContext = useMemo(
    () => buildCiprContext(ciprScope, ciprTargetNodeId, nodes, edges, executions),
    [ciprScope, ciprTargetNodeId, nodes, edges, executions]
  );

  const handleSubmitCipr = useCallback(
    async (prompt: string) => {
      const userMsg: CiprMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: prompt,
        scope: ciprScope,
        mode: ciprMode,
        timestamp: nowStamp(),
      };
      setCiprMessages((prev) => [...prev, userMsg]);
      setCiprBusy(true);

      const { payload } = buildCiprContext(ciprScope, ciprTargetNodeId, nodes, edges, executions);
      const response = await askCipr({
        prompt,
        scope: ciprScope,
        mode: ciprMode,
        model: ciprModel,
        context: payload,
        byokKey: ciprByokKey,
      });

      setCiprBusy(false);

      if (!response.ok) {
        setCiprMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: response.error,
            scope: ciprScope,
            mode: ciprMode,
            isError: true,
            needsKey: response.needsKey,
            timestamp: nowStamp(),
          },
        ]);
        appendLog({
          sourceTitle: 'Cipr',
          kind: 'cipr',
          level: 'error',
          message: response.error,
        });
        return;
      }

      const anchor =
        (ciprTargetNodeId ? nodes.find((n) => n.id === ciprTargetNodeId) : undefined) ??
        nodes.find((n) => n.selected) ??
        null;

      const applied = applyCiprActions(
        response.data.actions,
        ciprMode,
        nodes,
        edges,
        anchor
      );

      if (applied.badges.length > 0) {
        setCiprUndoStack((prev) => [
          ...prev.slice(-9),
          {
            nodes: nodes.map((n) => ({ ...n, data: { ...n.data } })),
            edges: edges.map((e) => ({ ...e })),
          },
        ]);
        replaceWorkspace(applied.nextNodes, applied.nextEdges);
        appendLog({
          nodeId: applied.createdNodeIds[0] ?? applied.badges[0]?.nodeId,
          sourceTitle: 'Cipr',
          kind: 'cipr',
          level: 'success',
          message: `Applied ${applied.badges.length} canvas action${
            applied.badges.length === 1 ? '' : 's'
          } (${ciprMode} mode).`,
        });
        if (applied.createdNodeIds.length > 0) {
          requestAnimationFrame(() => fitView({ padding: 0.24, duration: 320 }));
        }
      }

      const replyNote =
        applied.blockedUpdates > 0
          ? `${response.data.reply}\n\n(Hint mode kept your code read-only and skipped ${applied.blockedUpdates} edit request${applied.blockedUpdates === 1 ? '' : 's'}.)`
          : response.data.reply;

      setCiprMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: replyNote,
          scope: ciprScope,
          mode: ciprMode,
          thought: response.data.thought,
          badges: applied.badges,
          timestamp: nowStamp(),
        },
      ]);
    },
    [
      ciprScope,
      ciprMode,
      ciprTargetNodeId,
      ciprModel,
      ciprByokKey,
      nodes,
      edges,
      executions,
      replaceWorkspace,
      appendLog,
      fitView,
    ]
  );

  const handleUndoCipr = useCallback(() => {
    setCiprUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const snapshot = prev[prev.length - 1];
      replaceWorkspace(snapshot.nodes, snapshot.edges);
      appendLog({
        sourceTitle: 'Cipr',
        kind: 'cipr',
        level: 'info',
        message: 'Reverted last Cipr canvas change.',
      });
      return prev.slice(0, -1);
    });
  }, [replaceWorkspace, appendLog]);

  const enrichedNodes = useMemo(() => {
    return nodes.map((node) => {
      const { titles } = getUpstreamInfo(node.id, nodes, edges);
      const connectTargets = nodes
        .filter((other) => other.id !== node.id && other.data.kind !== 'note')
        .map((other) => ({
          id: other.id,
          title: other.data.title,
          kind: other.data.kind,
          connected: edges.some((e) => e.source === node.id && e.target === other.id),
        }));
      return {
        ...node,
        hidden: Boolean(node.data.closed),
        data: {
          ...node.data,
          execution: executions[node.id],
          hasUpstream: titles.length > 0,
          upstreamTitle: titles[0],
          upstreamTitles: titles,
          connectTargets,
          showPorts: showWires,
          callbacks: {
            onCodeChange: handleCodeChange,
            onTitleChange: handleTitleChange,
            onRunNode: (nid: string) => void handleRunNode(nid),
            onCloseNode: handleCloseNode,
            onDeleteNode: handleDeleteNode,
            onDuplicateNode: handleDuplicateNode,
            onExpandNode: (nid: string) => setExpandedNodeId(nid),
            onAskCipr: handleAskCiprFromNode,
            onToggleConnection: handleToggleConnection,
          },
        },
      };
    });
  }, [
    nodes,
    edges,
    executions,
    getUpstreamInfo,
    handleCodeChange,
    handleTitleChange,
    handleRunNode,
    handleCloseNode,
    handleDeleteNode,
    handleDuplicateNode,
    handleAskCiprFromNode,
    handleToggleConnection,
    showWires,
  ]);

  const styledEdges = useMemo(() => {
    const closedIds = new Set(nodes.filter((n) => n.data.closed).map((n) => n.id));
    return edges.map((edge) => {
      const stroke = edge.selected ? '#0d99ff' : '#7a7a7a';
      const isHidden = !showWires || closedIds.has(edge.source) || closedIds.has(edge.target);
      return {
        ...edge,
        hidden: isHidden,
        animated: isRunningPipeline && !isHidden,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 16,
          height: 16,
          color: stroke,
        },
        style: {
          stroke,
          strokeWidth: edge.selected ? 2.2 : 1.75,
        },
      };
    });
  }, [edges, nodes, isRunningPipeline, showWires]);

  const expandedNode = useMemo(
    () => (expandedNodeId ? nodes.find((n) => n.id === expandedNodeId) ?? null : null),
    [expandedNodeId, nodes]
  );

  const expandedUpstream = useMemo(() => {
    if (!expandedNode) return { titles: [], values: [] };
    return getUpstreamInfo(expandedNode.id, nodes, edges);
  }, [expandedNode, nodes, edges, getUpstreamInfo]);

  const paletteCommands = useMemo<PaletteCommand[]>(() => {
    const base: PaletteCommand[] = [
      {
        id: 'run-pipeline',
        label: 'Run Pipeline',
        category: 'Run',
        shortcut: 'Ctrl+Shift+Enter',
        keywords: 'execute all frames',
        action: () => void handleRunPipeline(),
      },
      {
        id: 'add-python',
        label: 'New Python File (.py)',
        category: 'File',
        action: () => handleAddNode('python'),
      },
      {
        id: 'add-js',
        label: 'New JavaScript File (.js)',
        category: 'File',
        action: () => handleAddNode('javascript'),
      },
      {
        id: 'add-visualizer',
        label: 'New Visual View (.view.js)',
        category: 'File',
        action: () => handleAddNode('visualizer'),
      },
      {
        id: 'add-note',
        label: 'New Markdown Note (.md)',
        category: 'File',
        action: () => handleAddNode('note'),
      },
      {
        id: 'tool-select',
        label: 'Select & Move Tool',
        category: 'Tool',
        shortcut: 'V',
        action: () => setToolMode('select'),
      },
      {
        id: 'tool-pan',
        label: 'Hand Pan Tool',
        category: 'Tool',
        shortcut: 'H',
        action: () => setToolMode('pan'),
      },
      {
        id: 'toggle-cipr',
        label: ciprOpen ? 'Hide Cipr AI Agent' : 'Ask Cipr AI Agent',
        category: 'Cipr',
        shortcut: 'Ctrl+I',
        keywords: 'ai gemini assistant fix hint agent',
        action: () => setRightPane((p) => (p === 'cipr' ? 'none' : 'cipr')),
      },
      {
        id: 'toggle-webview',
        label: previewOpen ? 'Hide Live Web View' : 'Open Live Web View',
        category: 'View',
        keywords: 'html css js preview browser iframe',
        action: () => setRightPane((p) => (p === 'preview' ? 'none' : 'preview')),
      },
      {
        id: 'open-git',
        label: 'Open GitHub Source Control (Fork / Push / Pull)',
        category: 'Git',
        keywords: 'github fork commit push pull branch diff',
        action: () => {
          setSidebarOpen(true);
          setSidebarTab('git');
        },
      },
      {
        id: 'cipr-canvas-mode',
        label: 'Cipr: Build on Full Canvas',
        category: 'Cipr',
        keywords: 'create pipeline architect',
        action: () => {
          setCiprScope('canvas');
          setCiprMode('agent');
          setRightPane('cipr');
        },
      },
      {
        id: 'cipr-hint-mode',
        label: 'Cipr: Study Hint for Active File',
        category: 'Cipr',
        keywords: 'tutor explain socratic',
        action: () => {
          setCiprScope('file');
          setCiprMode('hint');
          setRightPane('cipr');
        },
      },
      {
        id: 'cipr-undo',
        label: 'Cipr: Undo Last AI Change',
        category: 'Cipr',
        action: handleUndoCipr,
      },
      {
        id: 'toggle-sidebar',
        label: sidebarOpen ? 'Hide Sidebar' : 'Show Sidebar',
        category: 'View',
        shortcut: 'Ctrl+B',
        action: () => setSidebarOpen((p) => !p),
      },
      {
        id: 'toggle-dock',
        label: dockOpen ? 'Hide Panel' : 'Show Panel',
        category: 'View',
        shortcut: 'Ctrl+`',
        action: () => setDockOpen((p) => !p),
      },
      {
        id: 'open-repl',
        label: 'Open Debug Console',
        category: 'View',
        action: () => {
          setDockOpen(true);
          setDockTab('repl');
        },
      },
      {
        id: 'open-packages',
        label: 'Open Python Packages (micropip)',
        category: 'Python',
        action: () => {
          setSidebarOpen(true);
          setSidebarTab('packages');
        },
      },
      {
        id: 'warmup-python',
        label: 'Preload Pyodide Runtime',
        category: 'Python',
        action: handleWarmupPython,
      },
      {
        id: 'fit-view',
        label: 'Zoom to Fit All Frames',
        category: 'Canvas',
        action: () => fitView({ padding: 0.2, duration: 280 }),
      },
      {
        id: 'open-folder',
        label: 'Open Project Folder...',
        category: 'File',
        keywords: 'folder directory project disk workspace',
        action: () => void handleOpenFolder(),
      },
      {
        id: 'open-local-files',
        label: 'Open Local Files...',
        category: 'File',
        keywords: 'import open upload disk',
        action: () => localFilesInputRef.current?.click(),
      },
      {
        id: 'save-workspace',
        label: 'Save Workspace',
        category: 'File',
        shortcut: 'Ctrl+S',
        keywords: 'disk persist save',
        action: () => void handleSaveAllToDisk(),
      },
      {
        id: 'reopen-all-tabs',
        label: 'Reopen All Closed Tabs',
        category: 'Workspace',
        keywords: 'show restore closed frames',
        action: handleReopenAllNodes,
      },
      {
        id: 'toggle-wires',
        label: showWires ? 'Hide Pipeline Wires (Clean IDE View)' : 'Show Pipeline Wires (IN/OUT)',
        category: 'View',
        keywords: 'nodes connect ports pipeline',
        action: () => setShowWires((p) => !p),
      },
      {
        id: 'close-workspace',
        label: 'Close Workspace (Start Screen)',
        category: 'Workspace',
        keywords: 'clear reset empty welcome',
        action: handleCloseWorkspace,
      },
      {
        id: 'export-json',
        label: 'Export Workspace (.draft.json)',
        category: 'File',
        action: handleExportProject,
      },
      {
        id: 'copy-room',
        label: 'Share & Collaborate (Open Room Dialog)',
        category: 'Share',
        action: () => setShareOpen(true),
      },
      {
        id: 'edit-profile',
        label: 'Edit Collaborator Profile',
        category: 'Profile',
        action: () => setProfileOpen(true),
      },
      {
        id: 'open-pro',
        label: 'View Plans',
        category: 'Plans',
        action: () => setProOpen(true),
      },
    ];

    const languageCmds: PaletteCommand[] = LANGUAGE_META.map((meta) => ({
      id: `new-${meta.kind}`,
      label: `New ${meta.label} File (${meta.extension})`,
      category: 'File',
      keywords: `${meta.label} ${meta.extension} create`,
      action: () => handleAddNode(meta.kind),
    }));

    const templateCmds: PaletteCommand[] = DRAFT_TEMPLATES.map((tpl) => ({
      id: `tpl-${tpl.id}`,
      label: `Open Template: ${tpl.name}`,
      category: 'Template',
      keywords: tpl.tags?.join(' '),
      action: () => handleSelectTemplate(tpl.id),
    }));

    const nodeCmds: PaletteCommand[] = nodes.map((n) => ({
      id: `jump-${n.id}`,
      label: `Go to ${n.data.title}`,
      category: 'File',
      keywords: n.data.kind,
      action: () => handleFocusNode(n.id),
    }));

    return [...base, ...languageCmds, ...templateCmds, ...nodeCmds];
  }, [
    nodes,
    sidebarOpen,
    dockOpen,
    ciprOpen,
    previewOpen,
    handleRunPipeline,
    handleAddNode,
    handleUndoCipr,
    handleWarmupPython,
    handleExportProject,
    handleSelectTemplate,
    handleFocusNode,
    handleOpenFolder,
    handleSaveAllToDisk,
    handleReopenAllNodes,
    handleCloseWorkspace,
    showWires,
    replaceWorkspace,
    roomId,
    fitView,
    appendLog,
  ]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      setCursorCoords(pos);
      broadcastCursor(pos);
    },
    [screenToFlowPosition, broadcastCursor]
  );

  const handleMouseLeave = useCallback(() => {
    setCursorCoords(null);
    broadcastCursor(null);
  }, [broadcastCursor]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#141414]">
      <Navbar
        roomId={roomId}
        myProfile={myProfile}
        peers={peers}
        sidebarOpen={sidebarOpen}
        dockOpen={dockOpen}
        ciprOpen={ciprOpen}
        previewOpen={previewOpen}
        hasWebFiles={hasWebFiles}
        statusMessage={statusMessage}
        onToggleSidebar={() => setSidebarOpen((p) => !p)}
        onToggleDock={() => setDockOpen((p) => !p)}
        onToggleCipr={() => setRightPane((p) => (p === 'cipr' ? 'none' : 'cipr'))}
        onTogglePreview={() => setRightPane((p) => (p === 'preview' ? 'none' : 'preview'))}
        onExportProject={handleExportProject}
        onImportProject={handleImportProject}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenShare={() => setShareOpen(true)}
        onOpenPro={() => setProOpen(true)}
        showWires={showWires}
        onToggleWires={() => setShowWires((p) => !p)}
        onNewFile={() => handleAddNode('python')}
        onOpenLocalFiles={() => localFilesInputRef.current?.click()}
        onOpenFolder={() => void handleOpenFolder()}
        onSaveWorkspace={() => void handleSaveAllToDisk()}
        onCloseWorkspace={handleCloseWorkspace}
        onRunPipeline={() => void handleRunPipeline()}
        onFitView={() => fitView({ padding: 0.2, duration: 280 })}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <IdeSidebar
          open={sidebarOpen}
          activeTab={sidebarTab}
          nodes={nodes}
          edges={edges}
          executions={executions}
          pyodideState={pyodideState}
          installedPackages={installedPackages}
          githubRepo={githubRepo}
          githubBranches={githubBranches}
          githubChanges={githubChanges}
          githubToken={githubToken}
          githubUser={githubUser}
          githubBusy={githubBusy}
          onSaveGithubToken={handleSaveGithubToken}
          onOpenGithubRepo={handleOpenGithubRepo}
          onForkGithubRepo={handleForkGithubRepo}
          onPullGithubRepo={handlePullGithubRepo}
          onPushGithubRepo={handlePushGithubRepo}
          onSwitchGithubBranch={handleSwitchGithubBranch}
          onDisconnectGithub={handleDisconnectGithub}
          onToggleOpen={() => setSidebarOpen((p) => !p)}
          onTabChange={setSidebarTab}
          onFocusNode={handleFocusNode}
          onExpandNode={(id) => setExpandedNodeId(id)}
          onRemoveEdge={handleRemoveEdge}
          onAddNodeInFolder={handleAddNodeInFolder}
          onWarmupPython={handleWarmupPython}
          onInstallPackage={handleInstallPackage}
          onSelectTemplate={handleSelectTemplate}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenPro={() => setProOpen(true)}
          workspaceName={workspaceName}
          hasLocalFolderDisk={Boolean(localDiskRoot)}
          onOpenFolder={() => void handleOpenFolder()}
          onOpenLocalFiles={() => localFilesInputRef.current?.click()}
          onOpenGithub={() => {
            setSidebarOpen(true);
            setSidebarTab('git');
          }}
          onDeleteNode={handleDeleteNode}
          onSaveAllToDisk={() => void handleSaveAllToDisk()}
        />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <main
            className={`relative min-h-0 flex-1 bg-[#141414] ${
              activeToolMode === 'pan' ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
          >
            <ReactFlow
              nodes={enrichedNodes}
              edges={styledEdges}
              nodeTypes={nodeTypes}
              panActivationKeyCode={null}
              deleteKeyCode={null}
              nodesDraggable={activeToolMode === 'select'}
              elementsSelectable={activeToolMode === 'select'}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onConnect={handleConnect}
              fitView
              fitViewOptions={{ padding: 0.24 }}
              connectionLineStyle={{
                stroke: '#0d99ff',
                strokeWidth: 2,
                strokeDasharray: '5 4',
              }}
              defaultEdgeOptions={{
                style: { stroke: '#7a7a7a', strokeWidth: 1.75 },
                markerEnd: {
                  type: MarkerType.ArrowClosed,
                  width: 16,
                  height: 16,
                  color: '#7a7a7a',
                },
              }}
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#282828" />
              <Controls showInteractive={false} position="bottom-left" />
              <MiniMap
                position="top-right"
                style={{ width: 112, height: 68 }}
                className="hidden md:block"
                nodeColor={(n) => {
                  const kind = (n.data as DraftNodeData | undefined)?.kind;
                  if (kind === 'python') return '#387eb8';
                  if (kind === 'javascript') return '#f1e05a';
                  if (kind === 'html') return '#e34f26';
                  if (kind === 'css') return '#42a5f5';
                  if (kind === 'cpp') return '#519aba';
                  if (kind === 'c') return '#5c9ce6';
                  if (kind === 'csharp') return '#9b6ad6';
                  if (kind === 'java') return '#f89820';
                  if (kind === 'visualizer') return '#4ec9b0';
                  return '#7a7a7a';
                }}
                maskColor="rgba(20, 20, 20, 0.78)"
              />
            </ReactFlow>

            {localSynced && nodes.length === 0 && (
              <WelcomeCanvas
                roomId={roomId}
                onCreateFile={(kind) => handleAddNode(kind)}
                onOpenFolder={() => void handleOpenFolder()}
                onOpenLocalFiles={() => localFilesInputRef.current?.click()}
                onOpenGithub={() => {
                  setSidebarOpen(true);
                  setSidebarTab('git');
                }}
                onOpenShare={() => setShareOpen(true)}
                onSelectTemplate={(tpl) => handleSelectTemplate(tpl.id)}
              />
            )}

            {localSynced && nodes.length > 0 && nodes.every((n) => n.data.closed) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-[66px] top-0 z-10 flex items-center justify-center p-6">
                <div className="pointer-events-auto flex max-w-sm flex-col items-center rounded-[8px] border border-[#2a2a2a] bg-[#181818]/92 px-6 py-5 text-center shadow-xl backdrop-blur-sm">
                  <img
                    src="/draft-bolt-white.png"
                    alt="Draft"
                    className="mb-3 h-8 w-8 opacity-45"
                  />
                  <h2 className="text-[14px] font-medium text-[#e5e5e5]">All tabs closed</h2>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#858585]">
                    Your {nodes.length} workspace file{nodes.length === 1 ? '' : 's'} are safe in
                    Explorer. Click any file on the left to reopen it.
                  </p>
                  <button
                    type="button"
                    onClick={handleReopenAllNodes}
                    className="mt-3.5 h-7 rounded-[4px] bg-[#0d99ff] px-3 text-[11.5px] font-medium text-white transition hover:bg-[#19a0ff]"
                  >
                    Reopen All Files
                  </button>
                </div>
              </div>
            )}

            <input
              ref={folderInputRef}
              type="file"
              multiple
              {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
              className="hidden"
              onChange={(e) => {
                void handleWebFolderPicked(e.target.files);
                e.target.value = '';
              }}
            />

            <input
              ref={localFilesInputRef}
              type="file"
              multiple
              accept=".py,.js,.jsx,.ts,.tsx,.html,.htm,.css,.cpp,.cc,.cxx,.hpp,.c,.h,.cs,.java,.json,.md,.txt,.xml,.kt,.kts,.gradle,.properties,.toml,.yml,.yaml,.sh"
              className="hidden"
              onChange={(e) => {
                void handleOpenLocalFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <CanvasToolbar
              toolMode={activeToolMode}
              ciprOpen={ciprOpen}
              showWires={showWires}
              isRunningPipeline={isRunningPipeline}
              onToolModeChange={setToolMode}
              onAddNode={handleAddNode}
              onFitView={() => fitView({ padding: 0.2, duration: 280 })}
              onToggleWires={() => setShowWires((p) => !p)}
              onToggleCipr={() => {
                if (!ciprOpen) {
                  setCiprScope('canvas');
                }
                setRightPane((p) => (p === 'cipr' ? 'none' : 'cipr'));
              }}
              onRunPipeline={() => void handleRunPipeline()}
            />

            {/* Live P2P Peer Cursors */}
            {peers.map((peer) => {
              if (!peer.cursor) return null;
              const screenPos = flowToScreenPosition(peer.cursor);
              return (
                <div
                  key={peer.clientId}
                  className="pointer-events-none fixed z-30 transition-transform duration-75"
                  style={{
                    left: 0,
                    top: 0,
                    transform: `translate(${screenPos.x}px, ${screenPos.y}px)`,
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M1 1L6.5 14L8.5 8.5L14 6.5L1 1Z"
                      fill={peer.color}
                      stroke="#141414"
                      strokeWidth="1.2"
                    />
                  </svg>
                  <span
                    className="-mt-1 ml-3 inline-block rounded-[3px] px-1.5 py-0.5 text-[10px] font-medium text-white shadow"
                    style={{ backgroundColor: peer.color }}
                  >
                    {peer.name}
                  </span>
                </div>
              );
            })}
          </main>

          <BottomDock
            open={dockOpen}
            activeTab={dockTab}
            nodes={nodes}
            edges={edges}
            executions={executions}
            logs={logs}
            onToggleOpen={() => setDockOpen((p) => !p)}
            onTabChange={setDockTab}
            onClearLogs={() => setLogs([])}
            onFocusNode={handleFocusNode}
            onRunRepl={handleRunRepl}
          />
        </div>

        <CiprPanel
          open={ciprOpen}
          scope={ciprScope}
          mode={ciprMode}
          contextSummary={ciprContext.summaryLabel}
          messages={ciprMessages}
          busy={ciprBusy}
          canUndo={ciprUndoStack.length > 0}
          hasServerKey={ciprHasServerKey}
          byokKey={ciprByokKey}
          model={ciprModel}
          draftPrompt={ciprDraftPrompt}
          onDraftConsumed={() => setCiprDraftPrompt(undefined)}
          onScopeChange={setCiprScope}
          onModeChange={setCiprMode}
          onSaveKey={(key) => {
            saveByokKey(key);
            setCiprByokKey(key.trim());
          }}
          onModelChange={(m) => {
            saveCiprModel(m);
            setCiprModel(m);
          }}
          onSubmitPrompt={(p) => void handleSubmitCipr(p)}
          onUndo={handleUndoCipr}
          onClearChat={() => setCiprMessages([])}
          onFocusNode={handleFocusNode}
          onClose={() => setRightPane('none')}
        />

        <WebPreviewPanel
          open={previewOpen}
          nodes={nodes}
          edges={edges}
          preferredHtmlId={previewHtmlId}
          refreshTick={previewRefreshTick}
          onConsoleEvent={(level, message) =>
            appendLog({
              sourceTitle: 'WebView',
              kind: 'webview',
              level,
              message,
            })
          }
          onClose={() => setRightPane('none')}
        />
      </div>

      <StatusBar
        roomId={roomId}
        isOnline={isOnline}
        localSynced={localSynced}
        myProfile={myProfile}
        peers={peers}
        pyodideState={pyodideState}
        nodeCount={nodes.length}
        edgeCount={edges.length}
        cursorCoords={cursorCoords}
        onWarmupPython={handleWarmupPython}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <FocusEditorModal
        open={Boolean(expandedNode)}
        node={expandedNode}
        execution={expandedNode ? executions[expandedNode.id] : undefined}
        upstreamValues={expandedUpstream.values}
        upstreamTitles={expandedUpstream.titles}
        onClose={() => setExpandedNodeId(null)}
        onCodeChange={handleCodeChange}
        onTitleChange={handleTitleChange}
        onRunNode={(id) => void handleRunNode(id)}
        onAskCipr={handleAskCiprFromNode}
      />

      <CommandPalette
        open={paletteOpen}
        commands={paletteCommands}
        onClose={() => setPaletteOpen(false)}
      />

      <ShareModal
        open={shareOpen}
        roomId={roomId}
        myProfile={myProfile}
        peers={peers}
        signalingConnected={signalingConnected}
        onClose={() => setShareOpen(false)}
        onSwitchRoom={handleSwitchRoom}
      />

      <ProfileModal
        open={profileOpen}
        myProfile={myProfile}
        peers={peers}
        onClose={() => setProfileOpen(false)}
        onSaveProfile={updateMyProfile}
      />

      <ProModal open={proOpen} onClose={() => setProOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <DraftCanvas />
    </ReactFlowProvider>
  );
}
