import { useEffect, useRef } from 'react';
import { Hand, Loader2, Maximize, MousePointer2, Play } from 'lucide-react';
import { CiprIcon } from './CiprIcon';
import { FileTypeIcon } from './FileTypeIcon';
import type { DraftNodeKind } from '../types/draft';

export type CanvasToolMode = 'select' | 'pan';

interface CanvasToolbarProps {
  toolMode: CanvasToolMode;
  ciprOpen: boolean;
  isRunningPipeline: boolean;
  onToolModeChange: (mode: CanvasToolMode) => void;
  onAddNode: (kind: DraftNodeKind) => void;
  onFitView: () => void;
  onToggleCipr: () => void;
  onRunPipeline: () => void;
}

/**
 * Figma UI3-inspired floating canvas toolbar following modern-web-guidance (toolbar):
 * - Single composite tab stop using focusgroup="toolbar wrap" with roving-tabindex fallback.
 * - aria-pressed strictly on Select/Hand toggles; action buttons never use aria-pressed.
 * - Uses aria-disabled on Run instead of disabled so arrow-key traversal stays intact.
 */
export function CanvasToolbar({
  toolMode,
  ciprOpen,
  isRunningPipeline,
  onToolModeChange,
  onAddNode,
  onFitView,
  onToggleCipr,
  onRunPipeline,
}: CanvasToolbarProps) {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    if ('focusGroup' in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>('button[type="button"]'));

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

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label="Canvas tools"
      {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
      className="absolute bottom-3.5 left-1/2 z-20 flex h-10 max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-0.5 rounded-[8px] border border-[#3c3c3c] bg-[#2c2c2c] px-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.55)]"
    >
      {/* Pointer mode group */}
      <div role="group" aria-label="Pointer mode" className="flex items-center gap-0.5">
        <button
          type="button"
          aria-pressed={toolMode === 'select'}
          aria-label="Select and move (V)"
          title="Select (V)"
          onClick={() => onToolModeChange('select')}
          className="flex min-h-7 min-w-7 items-center justify-center rounded-[5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff] [&[aria-pressed='true']]:bg-[#0d99ff] [&[aria-pressed='true']]:text-white"
        >
          <MousePointer2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-pressed={toolMode === 'pan'}
          aria-label="Hand pan tool (H)"
          title="Hand tool (H)"
          onClick={() => onToolModeChange('pan')}
          className="flex min-h-7 min-w-7 items-center justify-center rounded-[5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff] [&[aria-pressed='true']]:bg-[#0d99ff] [&[aria-pressed='true']]:text-white"
        >
          <Hand className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <span role="separator" aria-orientation="vertical" className="mx-0.5 h-4 border-l border-[#424242]" />

      {/* Insert frame group */}
      <div role="group" aria-label="Insert frame" className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => onAddNode('python')}
          title="Add Python file"
          className="inline-flex min-h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2 text-[11.5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff]"
        >
          <FileTypeIcon kind="python" className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden lg:inline">Python</span>
        </button>
        <button
          type="button"
          onClick={() => onAddNode('javascript')}
          title="Add JavaScript file"
          className="inline-flex min-h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2 text-[11.5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff]"
        >
          <FileTypeIcon kind="javascript" className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden lg:inline">JS</span>
        </button>
        <button
          type="button"
          onClick={() => onAddNode('visualizer')}
          title="Add Visual chart/table frame"
          className="inline-flex min-h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2 text-[11.5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff]"
        >
          <FileTypeIcon kind="visualizer" className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden xl:inline">View</span>
        </button>
        <button
          type="button"
          onClick={() => onAddNode('note')}
          title="Add Markdown note"
          className="inline-flex min-h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2 text-[11.5px] text-[#d4d4d4] outline-none transition hover:bg-[#383838] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0d99ff]"
        >
          <FileTypeIcon kind="note" className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden xl:inline">Note</span>
        </button>
      </div>

      <span role="separator" aria-orientation="vertical" className="mx-0.5 h-4 shrink-0 border-l border-[#424242]" />

      {/* Execution and view group */}
      <div role="group" aria-label="Execution and view" className="flex shrink-0 items-center gap-1">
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
          <span>Cipr</span>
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
