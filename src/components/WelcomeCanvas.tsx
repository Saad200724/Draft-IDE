import { FolderOpen, GitBranch, Users } from 'lucide-react';
import { DRAFT_TEMPLATES } from '../data/templates';
import type { DraftNodeKind, DraftTemplate } from '../types/draft';
import { FileTypeIcon, LANGUAGE_META_MAP } from './FileTypeIcon';

interface WelcomeCanvasProps {
  roomId: string;
  onCreateFile: (kind: DraftNodeKind) => void;
  onOpenFolder: () => void;
  onOpenLocalFiles: () => void;
  onOpenGithub: () => void;
  onOpenShare: () => void;
  onSelectTemplate: (template: DraftTemplate) => void;
}

const NEW_FILE_KINDS: DraftNodeKind[] = [
  'python',
  'javascript',
  'html',
  'css',
  'cpp',
  'c',
  'csharp',
  'java',
  'note',
];

const OPTIONAL_TEMPLATES = DRAFT_TEMPLATES.filter((t) => t.id !== 'blank-canvas');

export function WelcomeCanvas({
  roomId,
  onCreateFile,
  onOpenFolder,
  onOpenLocalFiles,
  onOpenGithub,
  onOpenShare,
  onSelectTemplate,
}: WelcomeCanvasProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[66px] top-0 z-10 flex overflow-y-auto px-5 py-3">
      <div className="pointer-events-auto m-auto w-full max-w-[780px] rounded-[8px] border border-[#2a2a2a] bg-[#181818]/95 px-5 py-4 shadow-2xl backdrop-blur-sm">
        {/* Header */}
        <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-[#262626] pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/draft-bolt-white.png"
              alt="Draft Logo"
              className="h-8 w-8 shrink-0 rounded-[6px] border border-[#2f2f2f] bg-[#141414] object-contain p-1.5"
            />
            <div className="min-w-0">
              <h1 className="text-[17px] font-semibold leading-tight tracking-tight text-white">
                Draft
              </h1>
              <p className="truncate text-[11px] text-[#8f8f8f]">
                Spatial Multiplayer IDE · Local-First · Room:{' '}
                <span className="font-mono text-[#cccccc]">{roomId}</span>
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 text-[10px] text-[#7a7a7a] lg:flex">
            <span>
              <kbd className="rounded-[2px] border border-[#323232] bg-[#222222] px-1.5 py-0.5 font-mono text-[9.5px] text-[#cccccc]">
                Ctrl+K
              </kbd>{' '}
              Palette
            </span>
            <span>
              <kbd className="rounded-[2px] border border-[#323232] bg-[#222222] px-1.5 py-0.5 font-mono text-[9.5px] text-[#cccccc]">
                Ctrl+I
              </kbd>{' '}
              Cipr
            </span>
            <span>
              <kbd className="rounded-[2px] border border-[#323232] bg-[#222222] px-1.5 py-0.5 font-mono text-[9.5px] text-[#cccccc]">
                Space+Drag
              </kbd>{' '}
              Pan
            </span>
          </div>
        </div>

        {/* Two-column Workbench */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[1.15fr_1fr]">
          {/* Left column: Start */}
          <div className="space-y-3.5">
            <div>
              <h2 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#858585]">
                New File
              </h2>
              <div className="grid grid-cols-3 gap-1.5">
                {NEW_FILE_KINDS.map((kind) => {
                  const meta = LANGUAGE_META_MAP[kind];
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => onCreateFile(kind)}
                      className="flex items-center gap-2 rounded-[4px] border border-[#2c2c2c] bg-[#1e1e1e] px-2 py-1.5 text-left transition hover:border-[#0d99ff]/60 hover:bg-[#252526]"
                    >
                      <FileTypeIcon kind={kind} className="h-3.5 w-3.5 shrink-0" />
                      <div className="min-w-0 leading-tight">
                        <div className="truncate text-[11px] font-medium text-[#e5e5e5]">
                          {meta.label}
                        </div>
                        <div className="truncate font-mono text-[9px] text-[#787878]">
                          {meta.extension}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#858585]">
                Start
              </h2>
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={onOpenFolder}
                  className="flex w-full items-center gap-2.5 rounded-[4px] px-2 py-1.5 text-left transition hover:bg-[#252526]"
                >
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#0d99ff]" />
                  <div className="min-w-0 leading-tight">
                    <div className="text-[11.5px] font-medium text-[#e5e5e5]">
                      Open Project Folder...
                    </div>
                    <div className="truncate text-[10px] text-[#7a7a7a]">
                      Load a local folder tree into Explorer (skips node_modules / .git)
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onOpenLocalFiles}
                  className="flex w-full items-center gap-2.5 rounded-[4px] px-2 py-1.5 text-left transition hover:bg-[#252526]"
                >
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#4ec9b0]" />
                  <div className="min-w-0 leading-tight">
                    <div className="text-[11.5px] font-medium text-[#e5e5e5]">
                      Open Files...
                    </div>
                    <div className="truncate text-[10px] text-[#7a7a7a]">
                      .py, .js, .html, .css, .cpp, .c, .cs, .java, .md, .draft.json
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onOpenGithub}
                  className="flex w-full items-center gap-2.5 rounded-[4px] px-2 py-1.5 text-left transition hover:bg-[#252526]"
                >
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#0d99ff]" />
                  <div className="min-w-0 leading-tight">
                    <div className="text-[11.5px] font-medium text-[#e5e5e5]">
                      Clone / Open from GitHub...
                    </div>
                    <div className="truncate text-[10px] text-[#7a7a7a]">
                      Pull, fork, branch-switch, and push directly from Source Control
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onOpenShare}
                  className="flex w-full items-center gap-2.5 rounded-[4px] px-2 py-1.5 text-left transition hover:bg-[#252526]"
                >
                  <Users className="h-3.5 w-3.5 shrink-0 text-[#0d99ff]" />
                  <div className="min-w-0 leading-tight">
                    <div className="text-[11.5px] font-medium text-[#e5e5e5]">
                      Join or Share Multiplayer Room...
                    </div>
                    <div className="truncate text-[10px] text-[#7a7a7a]">
                      Real-time P2P cursors and code sync over WebRTC
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Right column: Optional Starter Templates */}
          <div className="min-w-0">
            <h2 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#858585]">
              Starter Templates (Optional)
            </h2>
            <div className="space-y-1">
              {OPTIONAL_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => onSelectTemplate(template)}
                  className="flex w-full items-center justify-between gap-2 rounded-[4px] border border-[#2a2a2a] bg-[#1e1e1e] px-2.5 py-1.5 text-left transition hover:border-[#0d99ff]/50 hover:bg-[#252526]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[11.5px] font-medium leading-tight text-[#e5e5e5]">
                      {template.name}
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-[#858585]">
                      {template.description}
                    </p>
                  </div>
                  <div className="hidden shrink-0 gap-1 sm:flex">
                    {(template.tags ?? []).slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-[2px] bg-[#2a2a2a] px-1.5 py-0.5 text-[9px] text-[#a6a6a6]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
