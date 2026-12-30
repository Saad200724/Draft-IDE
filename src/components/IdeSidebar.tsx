import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import type { Edge, Node } from '@xyflow/react';
import {
  Boxes,
  ChevronDown,
  ChevronRight,
  CopyMinus,
  FilePlus2,
  Files,
  FolderOpen,
  GitBranch,
  LayoutTemplate,
  Loader2,
  Maximize2,
  Plus,
  Save,
  Search,
  Settings,
  Trash2,
  Unlink,
  UserCircle,
} from 'lucide-react';
import { DRAFT_TEMPLATES } from '../data/templates';
import type {
  DraftNodeData,
  DraftNodeKind,
  ExecutionResult,
  GitFileChange,
  GithubRepoLink,
  GithubUser,
  PyodideState,
} from '../types/draft';
import { FileTypeIcon, FolderIcon, splitFilePath } from './FileTypeIcon';
import { GitHubPanel } from './GitHubPanel';

export type SidebarTab = 'explorer' | 'git' | 'packages' | 'templates';

interface IdeSidebarProps {
  open: boolean;
  activeTab: SidebarTab;
  nodes: Node<DraftNodeData>[];
  edges: Edge[];
  executions: Record<string, ExecutionResult>;
  pyodideState: PyodideState;
  installedPackages: string[];
  githubRepo: GithubRepoLink | null;
  githubBranches: string[];
  githubChanges: GitFileChange[];
  githubToken: string;
  githubUser: GithubUser | null;
  githubBusy: string | null;
  onSaveGithubToken: (token: string) => Promise<void>;
  onOpenGithubRepo: (rawInput: string) => Promise<void>;
  onForkGithubRepo: (rawInput: string) => Promise<void>;
  onPullGithubRepo: () => Promise<void>;
  onPushGithubRepo: (message: string, includeLayout: boolean) => Promise<string | null>;
  onSwitchGithubBranch: (branch: string) => Promise<void>;
  onDisconnectGithub: () => void;
  onToggleOpen: () => void;
  onTabChange: (tab: SidebarTab) => void;
  onFocusNode: (id: string) => void;
  onExpandNode: (id: string) => void;
  onRemoveEdge: (edgeId: string) => void;
  onAddNodeInFolder: (folder: string | null, kind: DraftNodeKind) => void;
  onWarmupPython: () => void;
  onInstallPackage: (pkg: string) => Promise<{ ok: boolean; message: string }>;
  onSelectTemplate: (templateId: string) => void;
  onOpenProfile: () => void;
  onOpenPro: () => void;
  workspaceName?: string | null;
  hasLocalFolderDisk?: boolean;
  onOpenFolder?: () => void;
  onOpenLocalFiles?: () => void;
  onOpenGithub?: () => void;
  onDeleteNode?: (id: string) => void;
  onSaveAllToDisk?: () => void;
}

const TAB_ORDER: SidebarTab[] = ['explorer', 'git', 'packages', 'templates'];
const QUICK_PACKAGES = ['numpy', 'sympy', 'pytz'];

function statusDotClass(status?: ExecutionResult['status']) {
  if (status === 'success') return 'bg-[#3fb950]';
  if (status === 'error') return 'bg-[#f85149]';
  if (status === 'running') return 'bg-[#0d99ff] animate-pulse';
  return 'bg-transparent';
}

interface OutlineSymbol {
  name: string;
  type: 'fn' | 'var' | 'heading';
  line: number;
}

function extractSymbols(node: Node<DraftNodeData> | undefined): OutlineSymbol[] {
  if (!node) return [];
  const symbols: OutlineSymbol[] = [];
  const lines = node.data.code.split('\n');
  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (node.data.kind === 'python') {
      const defMatch = /^def\s+([a-zA-Z_][a-zA-Z0-9_]*)/.exec(line);
      if (defMatch) symbols.push({ name: `${defMatch[1]}()`, type: 'fn', line: idx + 1 });
      const varMatch = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*=(?!=)/.exec(raw);
      if (varMatch && !raw.startsWith(' ')) {
        symbols.push({ name: varMatch[1], type: 'var', line: idx + 1 });
      }
    } else if (node.data.kind === 'note') {
      const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
      if (headingMatch) symbols.push({ name: headingMatch[2], type: 'heading', line: idx + 1 });
    } else {
      const fnMatch = /^(?:export\s+)?(?:async\s+)?function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/.exec(line);
      if (fnMatch) symbols.push({ name: `${fnMatch[1]}()`, type: 'fn', line: idx + 1 });
      const constMatch = /^(?:const|let)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=/.exec(raw);
      if (constMatch && !raw.startsWith(' ')) {
        symbols.push({ name: constMatch[1], type: 'var', line: idx + 1 });
      }
    }
  });
  return symbols.slice(0, 18);
}

export function IdeSidebar({
  open,
  activeTab,
  nodes,
  edges,
  executions,
  pyodideState,
  installedPackages,
  githubRepo,
  githubBranches,
  githubChanges,
  githubToken,
  githubUser,
  githubBusy,
  onSaveGithubToken,
  onOpenGithubRepo,
  onForkGithubRepo,
  onPullGithubRepo,
  onPushGithubRepo,
  onSwitchGithubBranch,
  onDisconnectGithub,
  onToggleOpen,
  onTabChange,
  onFocusNode,
  onExpandNode,
  onRemoveEdge,
  onAddNodeInFolder,
  onWarmupPython,
  onInstallPackage,
  onSelectTemplate,
  onOpenProfile,
  onOpenPro,
  workspaceName,
  hasLocalFolderDisk,
  onOpenFolder,
  onOpenLocalFiles,
  onOpenGithub,
  onDeleteNode,
  onSaveAllToDisk,
}: IdeSidebarProps) {
  const [filterText, setFilterText] = useState('');
  const [rootExpanded, setRootExpanded] = useState(true);
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(true);
  const [pkgInput, setPkgInput] = useState('');
  const [installing, setInstalling] = useState(false);
  const [pkgFeedback, setPkgFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const explorerId = useId();
  const gitId = useId();
  const packagesId = useId();
  const templatesId = useId();
  const filterInputId = useId();
  const pkgInputId = useId();

  const tabIdMap: Record<SidebarTab, string> = {
    explorer: explorerId,
    git: gitId,
    packages: packagesId,
    templates: templatesId,
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = TAB_ORDER.indexOf(activeTab);
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      onTabChange(TAB_ORDER[(idx + 1) % TAB_ORDER.length]);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onTabChange(TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length]);
    }
  };

  const filteredNodes = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return nodes;
    return nodes.filter(
      (n) =>
        n.data.title.toLowerCase().includes(q) || n.data.kind.toLowerCase().includes(q)
    );
  }, [nodes, filterText]);

  // Build true recursive VS Code-style nested folder tree
  interface TreeFolder {
    name: string;
    path: string;
    folders: Map<string, TreeFolder>;
    files: Node<DraftNodeData>[];
  }

  const nestedTree = useMemo(() => {
    const root: TreeFolder = { name: '', path: '', folders: new Map(), files: [] };

    for (const node of filteredNodes) {
      const normalized = node.data.title.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
      const parts = normalized.split('/').filter(Boolean);
      if (parts.length <= 1) {
        root.files.push(node);
        continue;
      }
      let curr = root;
      for (let i = 0; i < parts.length - 1; i++) {
        const seg = parts[i];
        const segPath = curr.path ? `${curr.path}/${seg}` : seg;
        let child = curr.folders.get(seg);
        if (!child) {
          child = { name: seg, path: segPath, folders: new Map(), files: [] };
          curr.folders.set(seg, child);
        }
        curr = child;
      }
      curr.files.push(node);
    }

    return root;
  }, [filteredNodes]);

  const allFolderPaths = useMemo(() => {
    const paths: string[] = [];
    const collect = (folder: TreeFolder) => {
      for (const child of folder.folders.values()) {
        paths.push(child.path);
        collect(child);
      }
    };
    collect(nestedTree);
    return paths;
  }, [nestedTree]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.selected) ?? nodes.find((n) => n.data.kind !== 'note'),
    [nodes]
  );

  const outlineSymbols = useMemo(() => extractSymbols(selectedNode), [selectedNode]);
  const nodeTitleMap = useMemo(
    () => new Map(nodes.map((n) => [n.id, splitFilePath(n.data.title).basename])),
    [nodes]
  );

  const toggleFolder = (folder: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [folder]: !prev[folder] }));
  };

  const collapseAllFolders = () => {
    const next: Record<string, boolean> = {};
    for (const p of allFolderPaths) next[p] = true;
    setCollapsedFolders(next);
  };

  const runInstall = async (name: string) => {
    const cleaned = name.trim();
    if (!cleaned || installing) return;
    setInstalling(true);
    setPkgFeedback(null);
    const result = await onInstallPackage(cleaned);
    setPkgFeedback(result);
    setInstalling(false);
    if (result.ok) setPkgInput('');
  };

  const renderTreeFolder = (folder: TreeFolder, depth: number) => {
    const isOpen = !collapsedFolders[folder.path];
    const sortedSubfolders = Array.from(folder.folders.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    const sortedFiles = [...folder.files].sort((a, b) =>
      splitFilePath(a.data.title).basename.localeCompare(splitFilePath(b.data.title).basename)
    );

    return (
      <div key={folder.path}>
        <div className="group flex h-[22px] items-center pr-1 hover:bg-[#2a2d2e]">
          <button
            type="button"
            onClick={() => toggleFolder(folder.path)}
            style={{ paddingLeft: `${8 + depth * 12}px` }}
            className="flex h-full min-w-0 flex-1 items-center gap-1 text-left text-[12px] text-[#cccccc]"
            title={folder.path}
          >
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#cccccc]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#cccccc]" />
            )}
            <FolderIcon name={folder.name} open={isOpen} className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{folder.name}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onAddNodeInFolder(
                folder.path,
                folder.name.toLowerCase().includes('view') ? 'visualizer' : 'javascript'
              )
            }
            title={`New file in ${folder.path}/`}
            aria-label={`New file in ${folder.path}`}
            className="flex h-[18px] w-[18px] items-center justify-center rounded-[3px] text-[#9d9d9d] opacity-0 hover:bg-[#3a3d41] hover:text-white group-hover:opacity-100 focus-visible:opacity-100"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>

        {isOpen && (
          <div
            style={{ marginLeft: `${15 + depth * 12}px` }}
            className="border-l border-[#2f2f2f] hover:border-[#464646]"
          >
            {sortedSubfolders.map((sub) => renderTreeFolder(sub, 0))}
            {sortedFiles.length > 0 && (
              <ul>{sortedFiles.map((item) => renderFileRow(item, true))}</ul>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderFileRow = (node: Node<DraftNodeData>, indented: boolean) => {
    const { basename } = splitFilePath(node.data.title);
    const status = executions[node.id]?.status;
    const isClosed = Boolean(node.data.closed);
    return (
      <li
        key={node.id}
        className={`group flex h-[22px] items-center gap-0.5 pr-1 transition ${
          node.selected && !isClosed
            ? 'bg-[#04395e] text-white'
            : isClosed
            ? 'text-[#8c8c8c] hover:bg-[#2a2d2e] hover:text-[#e5e5e5]'
            : 'text-[#e0e0e0] hover:bg-[#2a2d2e]'
        }`}
      >
        <button
          type="button"
          onClick={() => onFocusNode(node.id)}
          className={`flex h-full min-w-0 flex-1 items-center gap-1.5 text-left ${
            indented ? 'pl-2.5' : 'pl-5'
          }`}
          title={
            isClosed
              ? `${node.data.title} (click to open tab on canvas)`
              : `${node.data.title} (open on canvas)`
          }
        >
          <FileTypeIcon kind={node.data.kind} filename={basename} className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate text-[12px]">{basename}</span>
          {status && status !== 'idle' ? (
            <span
              className={`ml-auto h-1.5 w-1.5 shrink-0 rounded-full ${statusDotClass(status)}`}
              title={`Status: ${status}`}
            />
          ) : !isClosed ? (
            <span
              className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-[#0d99ff]/70"
              title="Open on canvas"
            />
          ) : null}
        </button>
        {node.data.kind !== 'note' && (
          <button
            type="button"
            onClick={() => onExpandNode(node.id)}
            title="Open Focus Editor"
            aria-label={`Open ${basename} in Focus Editor`}
            className="flex h-[18px] w-[18px] items-center justify-center rounded-[3px] text-[#9d9d9d] opacity-0 hover:bg-[#3a3d41] hover:text-white group-hover:opacity-100 focus-visible:opacity-100"
          >
            <Maximize2 className="h-2.5 w-2.5" />
          </button>
        )}
        {onDeleteNode && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteNode(node.id);
            }}
            title={`Delete ${basename} permanently`}
            aria-label={`Delete ${basename}`}
            className="flex h-[18px] w-[18px] items-center justify-center rounded-[3px] text-[#858585] opacity-0 hover:bg-[#4c2424] hover:text-[#f48771] group-hover:opacity-100 focus-visible:opacity-100"
          >
            <Trash2 className="h-2.5 w-2.5" />
          </button>
        )}
      </li>
    );
  };

  return (
    <aside className="z-10 flex h-full shrink-0 border-r border-[#2b2b2b] bg-[#181818]">
      {/* Authentic VS Code 48px Activity Bar */}
      <div className="flex w-12 shrink-0 flex-col items-center justify-between border-r border-[#2b2b2b] bg-[#181818] py-1">
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label="Activity Bar"
          onKeyDown={handleTabKeyDown}
          className="flex w-full flex-col items-center"
        >
          {(
            [
              { id: 'explorer' as const, label: 'Explorer', icon: Files },
              { id: 'git' as const, label: 'Source Control (GitHub)', icon: GitBranch },
              { id: 'packages' as const, label: 'Python Packages', icon: Boxes },
              { id: 'templates' as const, label: 'Templates', icon: LayoutTemplate },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const selected = open && activeTab === id;
            const showGitBadge = id === 'git' && githubChanges.length > 0;
            return (
              <button
                key={id}
                id={tabIdMap[id]}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={label}
                title={label}
                tabIndex={selected || (!open && activeTab === id) ? 0 : -1}
                onClick={() => {
                  if (open && activeTab === id) {
                    onToggleOpen();
                  } else {
                    onTabChange(id);
                    if (!open) onToggleOpen();
                  }
                }}
                className={`relative flex h-11 w-full items-center justify-center border-l-2 transition ${
                  selected
                    ? 'border-l-[#0d99ff] text-white'
                    : 'border-l-transparent text-[#858585] hover:text-[#e5e5e5]'
                }`}
              >
                <Icon className="h-[20px] w-[20px]" strokeWidth={1.5} aria-hidden="true" />
                {showGitBadge && (
                  <span className="absolute bottom-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0d99ff] px-1 text-[9px] font-bold tabular-nums text-white">
                    {githubChanges.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom Profile & Settings Icons (matching VS Code screenshot) */}
        <div className="flex w-full flex-col items-center pb-0.5">
          <button
            type="button"
            onClick={onOpenProfile}
            title="Collaborator Profile"
            aria-label="Collaborator Profile"
            className="flex h-10 w-full items-center justify-center text-[#858585] transition hover:text-[#e5e5e5]"
          >
            <UserCircle className="h-[20px] w-[20px]" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onOpenPro}
            title="Plans & Settings"
            aria-label="Plans and Settings"
            className="flex h-10 w-full items-center justify-center text-[#858585] transition hover:text-[#e5e5e5]"
          >
            <Settings className="h-[20px] w-[20px]" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Collapsible Sidebar Panel */}
      {open && (
        <div className="flex h-full w-[250px] flex-col overflow-hidden bg-[#181818]">
          {/* EXPLORER */}
          <div
            role="tabpanel"
            aria-labelledby={explorerId}
            hidden={activeTab !== 'explorer'}
            className="h-full overflow-hidden"
          >
            <div className="flex h-full flex-col">
              {/* Sentence-case VS Code Explorer Header */}
              <div className="flex h-[34px] shrink-0 items-center justify-between px-3">
                <h2 className="text-[11.5px] font-normal text-[#cccccc]">Explorer</h2>
                <div className="flex items-center gap-0.5">
                  {hasLocalFolderDisk && onSaveAllToDisk && (
                    <button
                      type="button"
                      onClick={onSaveAllToDisk}
                      title="Save all files to disk (Ctrl+S)"
                      aria-label="Save all files to disk"
                      className="flex h-5 w-5 items-center justify-center rounded-[3px] text-[#4ec9b0] hover:bg-[#2a2d2e] hover:text-white"
                    >
                      <Save className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {onOpenFolder && (
                    <button
                      type="button"
                      onClick={onOpenFolder}
                      title="Open Project Folder..."
                      aria-label="Open Project Folder"
                      className="flex h-5 w-5 items-center justify-center rounded-[3px] text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddNodeInFolder('pipelines', 'python')}
                    title="New Python File in pipelines/"
                    aria-label="New Python file"
                    className="flex h-5 w-5 items-center justify-center rounded-[3px] text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={collapseAllFolders}
                    title="Collapse Folders in Explorer"
                    aria-label="Collapse all folders"
                    className="flex h-5 w-5 items-center justify-center rounded-[3px] text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white"
                  >
                    <CopyMinus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Filter box */}
              <div className="px-2 pb-1.5">
                <label htmlFor={filterInputId} className="sr-only">
                  Filter files
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#7a7a7a]" />
                  <input
                    id={filterInputId}
                    type="search"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder="Filter files..."
                    className="h-6 w-full rounded-[3px] border border-[#323232] bg-[#222222] pl-6 pr-2 text-[11.5px] text-[#d4d4d4] outline-none placeholder:text-[#6e6e6e] focus:border-[#007fd4]"
                  />
                </div>
              </div>

              {/* Scrollable Hierarchical File Tree */}
              <div className="ide-scroll flex-1 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => setRootExpanded((prev) => !prev)}
                  className="flex h-[22px] w-full items-center gap-1 px-1.5 text-left text-[11px] font-semibold text-[#cccccc] hover:bg-[#2a2d2e]"
                >
                  {rootExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#cccccc]" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#cccccc]" />
                  )}
                  <span className="truncate tracking-wide">
                    {nodes.length === 0 ? 'No Folder Opened' : workspaceName || 'DraftWorkspace'}
                  </span>
                </button>

                {rootExpanded && (
                  <div className="pb-2">
                    {nodes.length === 0 && !filterText.trim() ? (
                      <div className="space-y-2.5 px-3 py-3">
                        <p className="text-[12px] leading-snug text-[#cccccc]">
                          You have not yet opened a folder.
                        </p>
                        {onOpenFolder && (
                          <button
                            type="button"
                            onClick={onOpenFolder}
                            className="flex h-7 w-full items-center justify-center rounded-[2px] bg-[#0e639c] px-3 text-[12px] font-medium text-white transition hover:bg-[#1177bb]"
                          >
                            Open Folder
                          </button>
                        )}
                        <div className="flex gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => onAddNodeInFolder('src', 'python')}
                            className="flex h-6 flex-1 items-center justify-center gap-1 rounded-[2px] border border-[#323232] bg-[#252526] px-2 text-[11px] text-[#cccccc] transition hover:bg-[#2d2d30] hover:text-white"
                          >
                            <FilePlus2 className="h-3 w-3" />
                            New File
                          </button>
                          {onOpenLocalFiles && (
                            <button
                              type="button"
                              onClick={onOpenLocalFiles}
                              className="flex h-6 flex-1 items-center justify-center gap-1 rounded-[2px] border border-[#323232] bg-[#252526] px-2 text-[11px] text-[#cccccc] transition hover:bg-[#2d2d30] hover:text-white"
                            >
                              Open Files
                            </button>
                          )}
                        </div>
                        {onOpenGithub && (
                          <button
                            type="button"
                            onClick={onOpenGithub}
                            className="flex h-6 w-full items-center justify-center gap-1.5 rounded-[2px] border border-[#323232] bg-[#252526] px-2.5 text-[11px] text-[#cccccc] transition hover:bg-[#2d2d30] hover:text-white"
                          >
                            <GitBranch className="h-3 w-3" />
                            Clone / Open from GitHub
                          </button>
                        )}
                      </div>
                    ) : filteredNodes.length === 0 ? (
                      <p className="px-5 py-2 text-[11.5px] text-[#7a7a7a]">No matching files.</p>
                    ) : (
                      <>
                        {Array.from(nestedTree.folders.values())
                          .sort((a, b) => a.name.localeCompare(b.name))
                          .map((folder) => renderTreeFolder(folder, 0))}

                        {nestedTree.files.length > 0 && (
                          <ul>
                            {[...nestedTree.files]
                              .sort((a, b) => a.data.title.localeCompare(b.data.title))
                              .map((item) => renderFileRow(item, false))}
                          </ul>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Docked VS Code Accordion Sections: Outline & Connections */}
              <div className="shrink-0 border-t border-[#2b2b2b] bg-[#181818]">
                {/* Outline */}
                <button
                  type="button"
                  onClick={() => setOutlineOpen((p) => !p)}
                  className="flex h-[24px] w-full items-center gap-1 border-b border-[#252526] px-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-[#cccccc] hover:bg-[#2a2d2e]"
                >
                  {outlineOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>Outline</span>
                  {selectedNode && (
                    <span className="ml-auto truncate font-mono text-[10px] font-normal normal-case text-[#7a7a7a]">
                      {splitFilePath(selectedNode.data.title).basename}
                    </span>
                  )}
                </button>
                {outlineOpen && (
                  <div className="ide-scroll max-h-28 overflow-y-auto border-b border-[#252526] py-1">
                    {outlineSymbols.length === 0 ? (
                      <p className="px-4 py-1 text-[11px] text-[#7a7a7a]">No symbols found.</p>
                    ) : (
                      <ul>
                        {outlineSymbols.map((sym, i) => (
                          <li key={`${sym.name}-${i}`}>
                            <button
                              type="button"
                              onClick={() => selectedNode && onFocusNode(selectedNode.id)}
                              className="flex h-[20px] w-full items-center gap-2 px-4 text-left font-mono text-[11px] text-[#cccccc] hover:bg-[#2a2d2e]"
                            >
                              <span
                                className={`text-[10px] font-bold ${
                                  sym.type === 'fn'
                                    ? 'text-[#b180d7]'
                                    : sym.type === 'heading'
                                    ? 'text-[#42a5f5]'
                                    : 'text-[#75beff]'
                                }`}
                              >
                                {sym.type === 'fn' ? 'ƒ' : sym.type === 'heading' ? '#' : 'v'}
                              </span>
                              <span className="truncate">{sym.name}</span>
                              <span className="ml-auto text-[9.5px] text-[#6e6e6e]">:{sym.line}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {/* Connections */}
                <button
                  type="button"
                  onClick={() => setConnectionsOpen((p) => !p)}
                  className="flex h-[24px] w-full items-center gap-1 px-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-[#cccccc] hover:bg-[#2a2d2e]"
                >
                  {connectionsOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>Connections</span>
                  <span className="ml-auto pr-1 font-mono text-[10px] font-normal text-[#7a7a7a]">
                    {edges.length}
                  </span>
                </button>
                {connectionsOpen && (
                  <div className="ide-scroll max-h-28 overflow-y-auto pb-1">
                    {edges.length === 0 ? (
                      <p className="px-4 py-1 text-[11px] text-[#7a7a7a]">
                        No active data wires.
                      </p>
                    ) : (
                      <ul>
                        {edges.map((edge) => {
                          const src = nodeTitleMap.get(edge.source) ?? edge.source;
                          const tgt = nodeTitleMap.get(edge.target) ?? edge.target;
                          return (
                            <li
                              key={edge.id}
                              className="group flex h-[21px] items-center justify-between gap-1 px-4 font-mono text-[10.5px] text-[#b0b0b0] hover:bg-[#2a2d2e]"
                            >
                              <span className="truncate" title={`${src} → ${tgt}`}>
                                {src} <span className="text-[#6e6e6e]">→</span> {tgt}
                              </span>
                              <button
                                type="button"
                                onClick={() => onRemoveEdge(edge.id)}
                                title="Disconnect"
                                aria-label={`Disconnect ${src} from ${tgt}`}
                                className="shrink-0 rounded-[2px] p-0.5 text-[#7a7a7a] opacity-0 hover:bg-[#3a3d41] hover:text-[#f48771] group-hover:opacity-100 focus-visible:opacity-100"
                              >
                                <Unlink className="h-3 w-3" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SOURCE CONTROL (GITHUB) */}
          <div
            role="tabpanel"
            aria-labelledby={gitId}
            hidden={activeTab !== 'git'}
            className="h-full overflow-hidden"
          >
            <GitHubPanel
              repoLink={githubRepo}
              branches={githubBranches}
              changes={githubChanges}
              githubToken={githubToken}
              githubUser={githubUser}
              busyAction={githubBusy}
              onSaveToken={onSaveGithubToken}
              onOpenRepo={onOpenGithubRepo}
              onForkRepo={onForkGithubRepo}
              onPull={onPullGithubRepo}
              onPush={onPushGithubRepo}
              onSwitchBranch={onSwitchGithubBranch}
              onDisconnect={onDisconnectGithub}
              onFocusNode={onFocusNode}
            />
          </div>

          {/* PACKAGES */}
          <div
            role="tabpanel"
            aria-labelledby={packagesId}
            hidden={activeTab !== 'packages'}
            className="h-full overflow-hidden"
          >
            <div className="flex h-full flex-col">
              <div className="flex h-[34px] shrink-0 items-center px-3">
                <h2 className="text-[11.5px] font-normal text-[#cccccc]">Python Packages</h2>
              </div>

              <div className="ide-scroll flex-1 space-y-3 overflow-y-auto px-2.5 pb-3">
                <div className="flex items-center justify-between rounded-[4px] border border-[#2b2b2b] bg-[#1f1f1f] px-2.5 py-2 text-[11.5px]">
                  <span className="flex items-center gap-2 text-[#cccccc]">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        pyodideState === 'ready'
                          ? 'bg-[#3fb950]'
                          : pyodideState === 'loading'
                          ? 'bg-[#cca700] animate-pulse'
                          : pyodideState === 'error'
                          ? 'bg-[#f85149]'
                          : 'bg-[#6e6e6e]'
                      }`}
                    />
                    Pyodide: <span className="capitalize">{pyodideState}</span>
                  </span>
                  {pyodideState !== 'ready' && (
                    <button
                      type="button"
                      onClick={onWarmupPython}
                      disabled={pyodideState === 'loading'}
                      className="inline-flex items-center gap-1 rounded-[3px] bg-[#2a2d2e] px-2 py-0.5 text-[10.5px] text-[#e5e5e5] hover:bg-[#37373d] disabled:opacity-50"
                    >
                      {pyodideState === 'loading' ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        'Load'
                      )}
                    </button>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runInstall(pkgInput);
                  }}
                  className="space-y-1.5"
                >
                  <label htmlFor={pkgInputId} className="block text-[11px] text-[#9d9d9d]">
                    Install via micropip
                  </label>
                  <div className="flex gap-1">
                    <input
                      id={pkgInputId}
                      type="text"
                      value={pkgInput}
                      onChange={(e) => setPkgInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                          void runInstall(pkgInput);
                        }
                      }}
                      placeholder="sympy, numpy..."
                      className="h-7 min-w-0 flex-1 rounded-[3px] border border-[#383838] bg-[#222222] px-2 font-mono text-[11.5px] text-[#e5e5e5] outline-none placeholder:text-[#6e6e6e] focus:border-[#007fd4]"
                    />
                    <button
                      type="submit"
                      disabled={installing || !pkgInput.trim()}
                      className="inline-flex h-7 shrink-0 items-center justify-center rounded-[3px] bg-[#0078d4] px-2.5 text-[11.5px] font-medium text-white hover:bg-[#026ec1] disabled:opacity-50"
                    >
                      {installing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Install'}
                    </button>
                  </div>
                </form>

                <div>
                  <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#858585]">
                    Popular Wheels
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {QUICK_PACKAGES.map((pkg) => {
                      const already = installedPackages.includes(pkg);
                      return (
                        <button
                          key={pkg}
                          type="button"
                          disabled={installing || already}
                          onClick={() => void runInstall(pkg)}
                          className={`rounded-[3px] border px-2 py-0.5 font-mono text-[11px] transition ${
                            already
                              ? 'border-[#2c4f35] bg-[#17281c] text-[#73c991]'
                              : 'border-[#383838] bg-[#252526] text-[#cccccc] hover:border-[#007fd4] hover:text-white'
                          } disabled:opacity-60`}
                        >
                          {already ? pkg : `+ ${pkg}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {pkgFeedback && (
                  <div
                    role="status"
                    className={`rounded-[3px] border p-2 text-[11px] ${
                      pkgFeedback.ok
                        ? 'border-[#2c4f35] bg-[#17281c] text-[#73c991]'
                        : 'border-[#5a2a2a] bg-[#2a1515] text-[#f48771]'
                    }`}
                  >
                    {pkgFeedback.message}
                  </div>
                )}

                <div>
                  <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#858585]">
                    Installed ({installedPackages.length})
                  </div>
                  <ul className="space-y-0.5 font-mono text-[11.5px] text-[#b0b0b0]">
                    {installedPackages.map((pkg) => (
                      <li key={pkg} className="rounded-[2px] px-1.5 py-0.5 hover:bg-[#2a2d2e]">
                        {pkg}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* TEMPLATES */}
          <div
            role="tabpanel"
            aria-labelledby={templatesId}
            hidden={activeTab !== 'templates'}
            className="h-full overflow-hidden"
          >
            <div className="flex h-full flex-col">
              <div className="flex h-[34px] shrink-0 items-center px-3">
                <h2 className="text-[11.5px] font-normal text-[#cccccc]">Templates</h2>
              </div>
              <div className="ide-scroll flex-1 space-y-2 overflow-y-auto px-2.5 pb-3">
                {DRAFT_TEMPLATES.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-[4px] border border-[#2b2b2b] bg-[#252526] p-2.5 transition hover:border-[#454545]"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-[#e5e5e5]">{tpl.name}</span>
                      <span className="font-mono text-[10px] text-[#7a7a7a]">
                        {tpl.nodes.length}f
                      </span>
                    </div>
                    <p className="mb-2.5 text-[11px] leading-snug text-[#9d9d9d]">
                      {tpl.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectTemplate(tpl.id)}
                      className="w-full rounded-[3px] border border-[#3e3e3e] bg-[#2c2c2c] px-2 py-1 text-[11px] font-medium text-[#e5e5e5] transition hover:border-[#0078d4] hover:bg-[#0078d4] hover:text-white"
                    >
                      Open Template
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
