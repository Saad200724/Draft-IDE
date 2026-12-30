import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Globe,
  Minus,
  PanelBottom,
  PanelLeft,
  Search,
  Square,
  Upload,
  X,
} from 'lucide-react';
import { getDesktopBridge } from '../engine/apiConfig';
import { CiprIcon } from './CiprIcon';
import type { PeerPresence, UserProfile } from '../types/draft';

interface NavbarProps {
  roomId: string;
  myProfile: UserProfile;
  peers: PeerPresence[];
  sidebarOpen: boolean;
  dockOpen: boolean;
  ciprOpen: boolean;
  previewOpen: boolean;
  hasWebFiles: boolean;
  statusMessage: string | null;
  onToggleSidebar: () => void;
  onToggleDock: () => void;
  onToggleCipr: () => void;
  onTogglePreview: () => void;
  onExportProject: () => void;
  onImportProject: (file: File) => void;
  onOpenPalette: () => void;
  onOpenProfile: () => void;
  onOpenShare: () => void;
  onOpenPro: () => void;
  showWires: boolean;
  onToggleWires: () => void;
  onNewFile: () => void;
  onOpenLocalFiles: () => void;
  onOpenFolder: () => void;
  onSaveWorkspace: () => void;
  onCloseWorkspace: () => void;
  onRunPipeline: () => void;
  onFitView: () => void;
}

export function Navbar({
  roomId,
  myProfile,
  peers,
  sidebarOpen,
  dockOpen,
  ciprOpen,
  previewOpen,
  hasWebFiles,
  statusMessage,
  onToggleSidebar,
  onToggleDock,
  onToggleCipr,
  onTogglePreview,
  onExportProject,
  onImportProject,
  onOpenPalette,
  onOpenProfile,
  onOpenShare,
  onOpenPro,
  showWires,
  onToggleWires,
  onNewFile,
  onOpenLocalFiles,
  onOpenFolder,
  onSaveWorkspace,
  onCloseWorkspace,
  onRunPipeline,
  onFitView,
}: NavbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const desktop = getDesktopBridge();
  const [isMaximized, setIsMaximized] = useState(false);
  const [openMenu, setOpenMenu] = useState<'file' | 'view' | 'run' | null>(null);
  const menuBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!desktop) return;
    let active = true;
    void desktop.isMaximized?.().then((val) => {
      if (active) setIsMaximized(Boolean(val));
    });
    const unsubscribe = desktop.onMaximizedChange?.((val) => setIsMaximized(val));
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [desktop]);

  return (
    <header
      className={`z-20 flex h-[38px] shrink-0 items-center justify-between gap-2 border-b border-[#2b2b2b] bg-[#181818] pl-3 ${
        desktop ? 'electron-drag pr-0' : 'pr-3'
      }`}
    >
      {/* Left: Draft logo + VS Code File / View / Run menus */}
      <div className="flex min-w-0 items-center gap-2">
        <img
          src="/draft-logo-white.png"
          alt="Draft"
          className="h-[20px] w-auto shrink-0 select-none object-contain"
        />

        <div ref={menuBarRef} className="electron-no-drag relative hidden items-center gap-0.5 md:flex">
          {(
            [
              { id: 'file' as const, label: 'File' },
              { id: 'view' as const, label: 'View' },
              { id: 'run' as const, label: 'Run' },
            ] as const
          ).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setOpenMenu((prev) => (prev === id ? null : id))}
              onMouseEnter={() => {
                if (openMenu) setOpenMenu(id);
              }}
              className={`flex h-[24px] items-center rounded-[4px] px-2 text-[12px] transition ${
                openMenu === id
                  ? 'bg-[#2c2c2c] text-white'
                  : 'text-[#cccccc] hover:bg-[#2a2a2a] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}

          {openMenu === 'file' && (
            <div
              role="menu"
              className="absolute left-0 top-[29px] z-50 w-[236px] rounded-[6px] border border-[#3a3a3a] bg-[#252526] py-1 shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onNewFile();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>New File...</span>
                <span className="font-mono text-[10.5px] text-[#8f8f8f]">Ctrl+N</span>
              </button>
              <div className="my-1 border-t border-[#3a3a3a]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenLocalFiles();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Open File...</span>
                <span className="font-mono text-[10.5px] text-[#8f8f8f]">Ctrl+O</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenFolder();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Open Folder...</span>
                <span className="font-mono text-[10.5px] text-[#8f8f8f]">Ctrl+Shift+O</span>
              </button>
              <div className="my-1 border-t border-[#3a3a3a]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onSaveWorkspace();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Save All</span>
                <span className="font-mono text-[10.5px] text-[#8f8f8f]">Ctrl+S</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  fileInputRef.current?.click();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Import .draft.json...</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onExportProject();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Export .draft.json...</span>
              </button>
              <div className="my-1 border-t border-[#3a3a3a]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenShare();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Share Room...</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onCloseWorkspace();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Close Folder</span>
              </button>
              {desktop && (
                <>
                  <div className="my-1 border-t border-[#3a3a3a]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      desktop.close?.();
                    }}
                    className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
                  >
                    <span>Exit</span>
                    <span className="font-mono text-[10.5px] text-[#8f8f8f]">Alt+F4</span>
                  </button>
                </>
              )}
            </div>
          )}

          {openMenu === 'view' && (
            <div
              role="menu"
              className="absolute left-[38px] top-[29px] z-50 w-[228px] rounded-[6px] border border-[#3a3a3a] bg-[#252526] py-1 shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenPalette();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Command Palette...</span>
                <span className="font-mono text-[10.5px] text-[#8f8f8f]">Ctrl+K</span>
              </button>
              <div className="my-1 border-t border-[#3a3a3a]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onToggleSidebar();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>{sidebarOpen ? 'Hide Explorer' : 'Show Explorer'}</span>
                <span className="font-mono text-[10.5px] text-[#8f8f8f]">Ctrl+B</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onToggleDock();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>{dockOpen ? 'Hide Panel' : 'Show Panel'}</span>
                <span className="font-mono text-[10.5px] text-[#8f8f8f]">Ctrl+`</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onTogglePreview();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>{previewOpen ? 'Hide Web View' : 'Show Web View'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onToggleCipr();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>{ciprOpen ? 'Hide Cipr AI' : 'Show Cipr AI'}</span>
                <span className="font-mono text-[10.5px] text-[#8f8f8f]">Ctrl+I</span>
              </button>
              <div className="my-1 border-t border-[#3a3a3a]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onToggleWires();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>{showWires ? 'Hide Pipeline Wires' : 'Show Pipeline Wires (IN/OUT)'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onFitView();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Zoom to Fit All</span>
              </button>
            </div>
          )}

          {openMenu === 'run' && (
            <div
              role="menu"
              className="absolute left-[80px] top-[29px] z-50 w-[224px] rounded-[6px] border border-[#3a3a3a] bg-[#252526] py-1 shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onRunPipeline();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>Run All Frames</span>
                <span className="font-mono text-[10.5px] text-[#8f8f8f]">Ctrl+Shift+Enter</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenu(null);
                  onToggleWires();
                }}
                className="flex h-7 w-full items-center justify-between px-3 text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white"
              >
                <span>{showWires ? 'Disable Pipeline Mode' : 'Enable Pipeline Mode'}</span>
              </button>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.draft.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportProject(file);
              e.target.value = '';
            }
          }}
        />

        <div className="electron-no-drag ml-0.5 hidden items-center gap-0.5 xl:flex">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import .draft.json"
            aria-label="Import workspace JSON"
            className="flex h-6 w-6 items-center justify-center rounded-[4px] text-[#858585] transition hover:bg-[#2a2a2a] hover:text-[#e5e5e5]"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onExportProject}
            title="Export .draft.json"
            aria-label="Export workspace JSON"
            className="flex h-6 w-6 items-center justify-center rounded-[4px] text-[#858585] transition hover:bg-[#2a2a2a] hover:text-[#e5e5e5]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Center: vscode.dev Command Center */}
      <button
        type="button"
        onClick={onOpenPalette}
        className="electron-no-drag flex h-[24px] w-[190px] min-w-0 items-center justify-between gap-2 rounded-[5px] border border-[#383838] bg-[#242424] px-2.5 text-[11.5px] text-[#9d9d9d] transition hover:border-[#4f4f4f] hover:bg-[#2a2a2a] hover:text-[#d4d4d4] sm:w-[280px] md:w-[360px]"
        title="Search or run command (Ctrl+K)"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <Search className="h-3 w-3 shrink-0 text-[#7a7a7a]" aria-hidden="true" />
          <span className="truncate">
            {statusMessage ? statusMessage : `${roomId} — Search or run command`}
          </span>
        </span>
        <kbd className="hidden shrink-0 font-mono text-[10px] text-[#7a7a7a] sm:inline">
          Ctrl+K
        </kbd>
      </button>

      {/* Right: Layout Toggles, Avatar Stack, Plans, Share (opens ShareModal), Desktop Controls */}
      <div className="electron-no-drag flex h-full shrink-0 items-center gap-1.5">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleSidebar}
            title="Toggle Sidebar (Ctrl+B)"
            aria-label="Toggle Sidebar"
            aria-pressed={sidebarOpen}
            className={`flex h-6 w-6 items-center justify-center rounded-[4px] transition ${
              sidebarOpen
                ? 'bg-[#2c2c2c] text-[#e5e5e5]'
                : 'text-[#858585] hover:bg-[#2a2a2a] hover:text-[#d4d4d4]'
            }`}
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleDock}
            title="Toggle Panel (Ctrl+`)"
            aria-label="Toggle Panel"
            aria-pressed={dockOpen}
            className={`flex h-6 w-6 items-center justify-center rounded-[4px] transition ${
              dockOpen
                ? 'bg-[#2c2c2c] text-[#e5e5e5]'
                : 'text-[#858585] hover:bg-[#2a2a2a] hover:text-[#d4d4d4]'
            }`}
          >
            <PanelBottom className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onTogglePreview}
            title="Toggle Live Web View"
            aria-label="Toggle Live Web View"
            aria-pressed={previewOpen}
            className={`relative inline-flex h-6 items-center gap-1 rounded-[4px] px-1.5 text-[11px] font-medium transition ${
              previewOpen
                ? 'bg-[#2c2c2c] text-[#4ec9b0]'
                : 'text-[#9d9d9d] hover:bg-[#2a2a2a] hover:text-[#e5e5e5]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Web</span>
            {hasWebFiles && !previewOpen && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ec9b0]" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleCipr}
            title="Toggle Cipr AI Agent (Ctrl+I)"
            aria-label="Toggle Cipr AI Agent"
            aria-pressed={ciprOpen}
            className={`inline-flex h-6 items-center gap-1 rounded-[4px] px-1.5 text-[11px] font-medium transition ${
              ciprOpen
                ? 'bg-[#2c2c2c] text-white'
                : 'text-[#9d9d9d] hover:bg-[#2a2a2a] hover:text-[#e5e5e5]'
            }`}
          >
            <CiprIcon className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Cipr</span>
          </button>
        </div>

        <span className="h-3.5 border-l border-[#2e2e2e]" aria-hidden="true" />

        <button
          type="button"
          onClick={onOpenProfile}
          className="inline-flex h-6 items-center gap-1 rounded-[4px] px-1 transition hover:bg-[#2a2a2a]"
          title={`Signed in as ${myProfile.name} (${peers.length + 1} in room)`}
          aria-label="Open collaborator profile"
        >
          <span className="flex -space-x-1.5">
            <span
              className="flex h-[20px] w-[20px] items-center justify-center rounded-full text-[10px] font-semibold text-white ring-[1.5px] ring-[#181818]"
              style={{ backgroundColor: myProfile.color }}
            >
              {(myProfile.name[0] || 'U').toUpperCase()}
            </span>
            {peers.slice(0, 2).map((peer) => (
              <span
                key={peer.clientId}
                className="flex h-[20px] w-[20px] items-center justify-center rounded-full text-[10px] font-semibold text-white ring-[1.5px] ring-[#181818]"
                style={{ backgroundColor: peer.color }}
              >
                {(peer.name[0] || 'P').toUpperCase()}
              </span>
            ))}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenPro}
          className="hidden h-6 items-center rounded-[4px] px-2 text-[11.5px] font-medium text-[#9d9d9d] transition hover:bg-[#2a2a2a] hover:text-white md:inline-flex"
        >
          Plans
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          className="inline-flex h-[24px] items-center gap-1.5 rounded-[4px] bg-[#0d99ff] px-2.5 text-[11.5px] font-medium text-white transition hover:bg-[#0b87e3]"
        >
          <span>Share</span>
          {peers.length > 0 && (
            <span className="rounded bg-white/20 px-1 text-[10px] tabular-nums">
              {peers.length + 1}
            </span>
          )}
        </button>

        {desktop && (
          <div className="ml-1 flex h-full items-stretch border-l border-[#2a2a2a]">
            <button
              type="button"
              onClick={() => desktop.minimize?.()}
              title="Minimize window"
              aria-label="Minimize window"
              className="flex w-[42px] items-center justify-center text-[#b5b5b5] transition hover:bg-[#2c2c2c] hover:text-white"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => desktop.toggleMaximize?.()}
              title={isMaximized ? 'Restore window' : 'Maximize window'}
              aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
              className="flex w-[42px] items-center justify-center text-[#b5b5b5] transition hover:bg-[#2c2c2c] hover:text-white"
            >
              {isMaximized ? (
                <Copy className="h-3 w-3" />
              ) : (
                <Square className="h-3 w-3" />
              )}
            </button>
            <button
              type="button"
              onClick={() => desktop.close?.()}
              title="Close window"
              aria-label="Close window"
              className="flex w-[44px] items-center justify-center text-[#b5b5b5] transition hover:bg-[#e81123] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
