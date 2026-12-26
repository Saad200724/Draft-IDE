import { useEffect, useMemo, useState } from 'react';
import type { Edge, Node } from '@xyflow/react';
import {
  ExternalLink,
  Globe,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCw,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { buildWebPreviewDocument } from '../engine/webBundler';
import type { DraftNodeData } from '../types/draft';

interface WebPreviewPanelProps {
  open: boolean;
  nodes: Node<DraftNodeData>[];
  edges: Edge[];
  preferredHtmlId?: string | null;
  refreshTick: number;
  onConsoleEvent: (level: 'info' | 'error', message: string) => void;
  onClose: () => void;
}

type ViewportMode = 'desktop' | 'tablet' | 'mobile';

export function WebPreviewPanel({
  open,
  nodes,
  edges,
  preferredHtmlId,
  refreshTick,
  onConsoleEvent,
  onClose,
}: WebPreviewPanelProps) {
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [expanded, setExpanded] = useState(false);
  const [manualTick, setManualTick] = useState(0);

  const bundle = useMemo(
    () => buildWebPreviewDocument(nodes, edges, preferredHtmlId),
    [nodes, edges, preferredHtmlId]
  );

  // Debounce live srcDoc updates so typing stays buttery smooth
  const [debouncedDoc, setDebouncedDoc] = useState(bundle.srcDoc);
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedDoc(bundle.srcDoc), 180);
    return () => window.clearTimeout(t);
  }, [bundle.srcDoc]);

  useEffect(() => {
    if (!open) return;
    const onMessage = (event: MessageEvent) => {
      const payload = event.data as { source?: string; level?: string; args?: unknown[] } | null;
      if (!payload || payload.source !== 'draft-webview') return;
      const msg = Array.isArray(payload.args) ? payload.args.map(String).join(' ') : '';
      if (!msg) return;
      onConsoleEvent(payload.level === 'error' ? 'error' : 'info', msg);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open, onConsoleEvent]);

  if (!open) return null;

  const handleOpenInTab = () => {
    const blob = new Blob([bundle.srcDoc], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const iframeWidthClass =
    viewport === 'mobile'
      ? 'w-[375px] max-w-full rounded-[10px] border border-[#383838] shadow-2xl'
      : viewport === 'tablet'
      ? 'w-[768px] max-w-full rounded-[6px] border border-[#383838] shadow-2xl'
      : 'w-full';

  return (
    <aside
      aria-label="Live Web View"
      className={`nokey z-10 flex h-full shrink-0 flex-col border-l border-[#2b2b2b] bg-[#181818] transition-[width] duration-150 ${
        expanded ? 'w-[540px]' : 'w-[390px]'
      }`}
    >
      {/* 34px Header */}
      <div className="flex h-[34px] shrink-0 items-center justify-between border-b border-[#2b2b2b] px-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <Globe className="h-3.5 w-3.5 shrink-0 text-[#4ec9b0]" />
          <h2 className="text-[12px] font-semibold text-[#e5e5e5]">Web View</h2>
          <span className="truncate font-mono text-[10px] text-[#7a7a7a]">
            {bundle.htmlCount}H · {bundle.cssCount}C · {bundle.jsCount}J
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          {(
            [
              { id: 'desktop' as const, label: 'Desktop width', icon: Monitor },
              { id: 'tablet' as const, label: 'Tablet width', icon: Tablet },
              { id: 'mobile' as const, label: 'Mobile width', icon: Smartphone },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={viewport === id}
              aria-label={label}
              title={label}
              onClick={() => setViewport(id)}
              className={`flex h-6 w-6 items-center justify-center rounded-[3px] transition ${
                viewport === id
                  ? 'bg-[#2c2c2c] text-[#4ec9b0]'
                  : 'text-[#858585] hover:bg-[#2a2d2e] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}

          <span className="mx-0.5 h-3.5 border-l border-[#2e2e2e]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setManualTick((t) => t + 1)}
            title="Reload preview"
            aria-label="Reload web preview"
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleOpenInTab}
            title="Open in new tab"
            aria-label="Open web preview in new tab"
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((p) => !p)}
            title={expanded ? 'Narrow preview' : 'Widen preview'}
            aria-label={expanded ? 'Narrow preview' : 'Widen preview'}
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close Web View"
            aria-label="Close Web View"
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Preview Address Bar */}
      <div className="flex h-7 shrink-0 items-center border-b border-[#2b2b2b] bg-[#1e1e1e] px-2.5">
        <div className="flex h-5 w-full items-center gap-1.5 rounded-[3px] border border-[#2f2f2f] bg-[#141414] px-2 font-mono text-[10.5px] text-[#9d9d9d]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#3fb950]" />
          <span className="truncate">preview://draft/{bundle.entryTitle}</span>
        </div>
      </div>

      {/* Sandboxed Live Preview Frame (no allow-same-origin so localStorage keys stay isolated!) */}
      <div className="ide-scroll flex min-h-0 flex-1 justify-center overflow-auto bg-[#121212] p-0">
        <div
          className={`flex h-full min-h-[360px] justify-center ${
            viewport === 'desktop' ? 'w-full' : 'w-full p-3'
          }`}
        >
          <iframe
            key={`${refreshTick}-${manualTick}`}
            title="Live Web View Preview"
            sandbox="allow-scripts allow-forms allow-modals"
            srcDoc={debouncedDoc}
            className={`h-full bg-white ${iframeWidthClass}`}
          />
        </div>
      </div>
    </aside>
  );
}
