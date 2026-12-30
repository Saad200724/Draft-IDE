import { useEffect, useRef, useState } from 'react';
import { ChevronUp, Hand, Link2, Loader2, Maximize, MousePointer2, Play, Plus } from 'lucide-react';
import { CiprIcon } from './CiprIcon';
import { FileTypeIcon, LANGUAGE_META } from './FileTypeIcon';
import type { DraftNodeKind } from '../types/draft';

export type CanvasToolMode = 'select' | 'pan';

interface CanvasToolbarProps {
  toolMode: CanvasToolMode;
  ciprOpen: boolean;
  showWires: boolean;
  isRunningPipeline: boolean;
  onToolModeChange: (mode: CanvasToolMode) => void;
  onAddNode: (kind: DraftNodeKind) => void;
  onFitView: () => void;
  onToggleWires: () => void;
  onToggleCipr: () => void;
  onRunPipeline: () => void;
}

const PRIMARY_KINDS: DraftNodeKind[] = ['python', 'javascript', 'html', 'css'];
const MORE_KINDS: DraftNodeKind[] = ['cpp', 'c', 'csharp', 'java', 'visualizer', 'note'];

export function CanvasToolbar({
  toolMode,
  ciprOpen,
  showWires,
  isRunningPipeline,
  onToolModeChange,
  onAddNode,
  onFitView,
  onToggleWires,
  onToggleCipr,
  onRunPipeline,
}: CanvasToolbarProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [moreOpen]);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    if ('focusGroup' in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>(':scope > div > button[type="button"]'));

    const items = getItems();
    items.forEach((b, i) => {
      b.tabIndex = i === 0 ? 0 : -1;
    });

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLButtonElement | null;
      const list = getItems();
      if (target && list.includes(target)) {
        list.forEach((b) => {
          b.tabIndex = b === target ? 0 : -1;
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const list = getItems();
      const idx = list.indexOf(document.activeElement as HTMLButtonElement);
      if (idx === -1) return;

      const rtl = getComputedStyle(bar).direction === 'rtl';
      let nextIdx = -1;
      if (e.key === 'ArrowRight') {
        nextIdx = (idx + (rtl ? -1 : 1) + list.length) % list.length;
      } else if (e.key === 'ArrowLeft') {
        nextIdx = (idx + (rtl ? 1 : -1) + list.length) % list.length;
      } else if (e.key === 'Home') {
        nextIdx = 0;
      } else if (e.key === 'End') {
        nextIdx = list.length - 1;
      }

      if (nextIdx !== -1) {
        e.preventDefault();
        list[nextIdx].focus();
      }
    };

    bar.addEventListener('focusin', onFocusIn);
    bar.addEventListener('keydown', onKeyDown);
    return () => {
      bar.removeEventListener('focusin', onFocusIn);
      bar.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const metaByKind = new Map(LANGUAGE_META.map((m) => [m.kind, m]));

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label="Canvas tools"
      {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
      className="absolute bottom-3.5 left-1/2 z-20 flex h-10 max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-0.5 rounded-[8px] border border-[#3c3c3c] bg-[#2c2c2c] px-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.55)]"
    >
      {/* Pointer mode */}
      <div role="group" aria-label="Pointer mode" className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          aria-pressed={toolMode === 'select'}
          aria-label="Select and move (V)"
          title="Select (V)"
          onClick={() => onToolModeChange('select')}
          className="flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-[5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff] [&[aria-pressed='true']]:bg-[#0d99ff] [&[aria-pressed='true']]:text-white"
        >
          <MousePointer2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-pressed={toolMode === 'pan'}
          aria-label="Hand pan tool (H)"
          title="Hand tool (H)"
          onClick={() => onToolModeChange('pan')}
          className="flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-[5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff] [&[aria-pressed='true']]:bg-[#0d99ff] [&[aria-pressed='true']]:text-white"
        >
          <Hand className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <span role="separator" aria-orientation="vertical" className="mx-0.5 h-4 shrink-0 border-l border-[#424242]" />

      {/* Insert languages */}
      <div role="group" aria-label="Insert frame" className="relative flex shrink-0 items-center gap-0.5">
        {PRIMARY_KINDS.map((kind) => {
          const meta = metaByKind.get(kind)!;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => onAddNode(kind)}
              title={`Add ${meta.label} file (${meta.extension})`}
              className="inline-flex min-h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[5px] px-1.5 text-[11.5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff]"
            >
              <FileTypeIcon kind={kind} className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xl:inline">{meta.label}</span>
            </button>
          );
        })}

        <div ref={moreRef} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((p) => !p)}
            title="More languages (C++, C, C#, Java, View, Note)"
            className="inline-flex min-h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[5px] px-1.5 text-[11px] font-medium text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff]"
          >
            <Plus className="h-3 w-3" />
            <span className="hidden sm:inline">More</span>
            <ChevronUp className={`h-3 w-3 transition ${moreOpen ? 'rotate-180' : ''}`} />
          </button>

          {moreOpen && (
            <div
              role="menu"
              aria-label="More languages"
              className="absolute bottom-full left-1/2 mb-2 w-40 -translate-x-1/2 rounded-[6px] border border-[#3c3c3c] bg-[#252526] p-1 shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
            >
              {MORE_KINDS.map((kind) => {
                const meta = metaByKind.get(kind)!;
                return (
                  <button
                    key={kind}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onAddNode(kind);
                      setMoreOpen(false);
                    }}
                    className="flex h-7 w-full items-center justify-between gap-2 rounded-[4px] px-2 text-left text-[11.5px] text-[#d4d4d4] hover:bg-[#04395e] hover:text-white"
                  >
                    <span className="flex items-center gap-2">
                      <FileTypeIcon kind={kind} className="h-3.5 w-3.5 shrink-0" />
                      <span>{meta.label}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#858585]">{meta.extension}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <span role="separator" aria-orientation="vertical" className="mx-0.5 h-4 shrink-0 border-l border-[#424242]" />

      {/* Execution and view */}
      <div role="group" aria-label="Execution and view" className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          aria-pressed={showWires}
          onClick={onToggleWires}
          aria-label="Toggle pipeline wires (IN/OUT)"
          title={showWires ? 'Hide pipeline wires (clean IDE view)' : 'Show pipeline wires (IN/OUT)'}
          className="flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-[5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff] [&[aria-pressed='true']]:bg-[#0d99ff]/20 [&[aria-pressed='true']]:text-[#4db8ff]"
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onFitView}
          aria-label="Fit canvas to view"
          title="Fit canvas to view"
          className="flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-[5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff]"
        >
          <Maximize className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-pressed={ciprOpen}
          onClick={onToggleCipr}
          aria-label="Ask Cipr AI Agent (Ctrl+I)"
          title="Ask Cipr AI Agent (Ctrl+I)"
          className="inline-flex min-h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2 text-[11.5px] font-medium text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff] [&[aria-pressed='true']]:bg-[#3d3d3d] [&[aria-pressed='true']]:text-white"
        >
          <CiprIcon className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Cipr</span>
        </button>
        <button
          type="button"
          aria-disabled={isRunningPipeline}
          onClick={() => {
            if (!isRunningPipeline) onRunPipeline();
          }}
          title="Run pipeline (Ctrl+Shift+Enter)"
          className="inline-flex min-h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] bg-[#0d99ff] px-2.5 text-[11.5px] font-medium text-white outline-none transition hover:bg-[#0b87e3] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white aria-disabled:opacity-55"
        >
          {isRunningPipeline ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
          )}
          <span>Run</span>
        </button>
      </div>
    </div>
  );
}
