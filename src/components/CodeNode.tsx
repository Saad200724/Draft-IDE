import { memo, useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CopyPlus,
  Link2,
  Loader2,
  Maximize2,
  Minus,
  Play,
  X,
} from 'lucide-react';
import { CiprIcon } from './CiprIcon';
import { CopyActionButton } from './CopyActionButton';
import { FileTypeIcon, getMonacoLanguage, getRuntimeLabel, splitFilePath } from './FileTypeIcon';
import { isVisualOutputSpec, VisualPreview } from './VisualPreview';
import type { CiprMode, DraftNodeData, DraftNodeKind } from '../types/draft';

export interface ConnectTargetOption {
  id: string;
  title: string;
  kind: DraftNodeKind;
  connected: boolean;
}

export interface CodeNodeCallbacks {
  onCodeChange: (id: string, code: string) => void;
  onTitleChange: (id: string, title: string) => void;
  onRunNode: (id: string) => void;
  onCloseNode: (id: string) => void;
  onDeleteNode?: (id: string) => void;
  onDuplicateNode: (id: string) => void;
  onExpandNode: (id: string) => void;
  onAskCipr?: (id: string, preset?: { mode: CiprMode; prompt?: string }) => void;
  onToggleConnection?: (sourceId: string, targetId: string) => void;
}

type CodeNodeProps = NodeProps & {
  data: DraftNodeData & {
    callbacks?: CodeNodeCallbacks;
    connectTargets?: ConnectTargetOption[];
    showPorts?: boolean;
  };
};

function formatValue(val: unknown): string {
  if (val === undefined) return '';
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

export const CodeNode = memo(function CodeNode({ id, data, selected }: CodeNodeProps) {
  const isPython = data.kind === 'python';
  const isVisualizer = data.kind === 'visualizer';
  const isWebFile = data.kind === 'html' || data.kind === 'css';
  const exec = data.execution;
  const isRunning = exec?.status === 'running';
  const callbacks = data.callbacks;
  const connectTargets = data.connectTargets ?? [];
  const connectedCount = connectTargets.filter((t) => t.connected).length;
  const showPorts = Boolean(data.showPorts);
  const [tall, setTall] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const connectRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!connectOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (connectRef.current && !connectRef.current.contains(e.target as Node)) {
        setConnectOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [connectOpen]);

  const runRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    runRef.current = () => callbacks?.onRunNode(id);
  }, [callbacks, id]);

  const editorHeight = tall ? 330 : isVisualizer ? 172 : 212;
  const visualSpec =
    exec?.status === 'success' && isVisualOutputSpec(exec.value) ? exec.value : null;
  const upstreamList =
    data.upstreamTitles && data.upstreamTitles.length > 0
      ? data.upstreamTitles
      : data.upstreamTitle
      ? [data.upstreamTitle]
      : [];

  const runtimeLabel = getRuntimeLabel(data.kind);
  const monacoLanguage = getMonacoLanguage(data.kind, data.title);
  const { basename, segments } = splitFilePath(data.title);
  const [editingTitle, setEditingTitle] = useState(false);

  const rawOutputText =
    exec?.status === 'error'
      ? [exec.stdout, exec.error].filter(Boolean).join('\n')
      : exec?.status === 'success'
      ? [
          exec.stdout,
          exec.value !== undefined && exec.value !== null ? formatValue(exec.value) : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

  return (
    <div className="relative w-[450px]">
      {/* External Figma Frame Label */}
      <div className="pointer-events-none absolute -top-5 left-0 right-0 flex select-none items-center justify-between text-[11px]">
        <span
          className={`truncate ${
            selected ? 'font-medium text-[#0d99ff]' : 'text-[#7a7a7a]'
          }`}
        >
          {basename}
        </span>
        <span className="font-mono text-[10px] text-[#5e5e5e]">{runtimeLabel}</span>
      </div>

      {/* Frame Container */}
      <div
        className={`relative rounded-[4px] bg-[#1e1e1e] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors ${
          selected
            ? 'border-[1.5px] border-[#0d99ff]'
            : 'border border-[#303030] hover:border-[#454545]'
        }`}
      >
        {/* Figma Selection Corner Handles */}
        {selected && (
          <>
            <span className="pointer-events-none absolute -left-[3.5px] -top-[3.5px] z-10 h-1.5 w-1.5 border border-[#0d99ff] bg-white" />
            <span className="pointer-events-none absolute -right-[3.5px] -top-[3.5px] z-10 h-1.5 w-1.5 border border-[#0d99ff] bg-white" />
            <span className="pointer-events-none absolute -bottom-[3.5px] -left-[3.5px] z-10 h-1.5 w-1.5 border border-[#0d99ff] bg-white" />
            <span className="pointer-events-none absolute -bottom-[3.5px] -right-[3.5px] z-10 h-1.5 w-1.5 border border-[#0d99ff] bg-white" />
          </>
        )}

        {/* Labeled Target (IN) Handle (visible in Pipeline Mode) */}
        <Handle
          type="target"
          position={Position.Left}
          title="IN — Drop a wire here from another frame's OUT port"
          className={
            showPorts
              ? '!h-3.5 !w-3.5 !rounded-full !border-2 !border-[#7a7a7a] !bg-[#141414] hover:!border-[#0d99ff] hover:!bg-[#0d99ff]'
              : '!pointer-events-none !opacity-0'
          }
        />
        {showPorts && (
          <span
            className="pointer-events-none absolute -left-[31px] top-1/2 -translate-y-1/2 select-none rounded-[2px] border border-[#2d2d2d] bg-[#181818]/90 px-1 py-[1px] font-mono text-[8.5px] font-semibold tracking-wider text-[#7a7a7a]"
            aria-hidden="true"
          >
            IN
          </span>
        )}

        {/* VS Code 30px Editor Tab Strip */}
        <div
          className={`flex h-[30px] items-center justify-between bg-[#252526] pr-1 ${
            minimized ? 'rounded-[3px]' : 'rounded-t-[3px] border-b border-[#2b2b2b]'
          }`}
        >
          <div className="flex h-full min-w-0 max-w-[235px] items-center gap-1.5 border-r border-r-[#2b2b2b] border-t-2 border-t-[#0d99ff] bg-[#1e1e1e] px-2.5">
            <FileTypeIcon kind={data.kind} filename={data.title} className="h-3.5 w-3.5 shrink-0" />
            <input
              type="text"
              value={editingTitle ? data.title : basename}
              onFocus={() => setEditingTitle(true)}
              onBlur={() => setEditingTitle(false)}
              onChange={(e) => callbacks?.onTitleChange(id, e.target.value)}
              className="nodrag nokey min-w-0 flex-1 truncate bg-transparent font-mono text-[11.5px] text-[#e5e5e5] outline-none focus:text-white"
              aria-label="Node file path"
              title={data.title}
            />
            {isRunning ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-[#0d99ff]" />
            ) : exec?.status === 'success' ? (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3fb950]"
                title="Last run succeeded"
              />
            ) : exec?.status === 'error' ? (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#f85149]"
                title="Last run failed"
              />
            ) : null}
          </div>

          {upstreamList.length > 0 && (
            <div
              className="min-w-0 flex-1 truncate px-2 font-mono text-[10px] text-[#808080]"
              title={`Input from: ${upstreamList.join(', ')}`}
            >
              ← {upstreamList.map((u) => splitFilePath(u).basename).join(', ')}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-0.5 pl-1">
            <button
              type="button"
              onClick={() => callbacks?.onRunNode(id)}
              disabled={isRunning}
              title={isWebFile ? 'Open Live Web View (Ctrl+Enter)' : 'Run (Ctrl+Enter)'}
              aria-label={`Run ${data.title}`}
              className="nodrag flex h-[22px] w-[22px] items-center justify-center rounded-[3px] text-[#89d185] transition hover:bg-[#333333] disabled:opacity-45"
            >
              {isRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0d99ff]" />
              ) : (
                <Play className="h-3 w-3 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => callbacks?.onAskCipr?.(id)}
              title="Ask Cipr about this file"
              aria-label={`Ask Cipr about ${data.title}`}
              className="nodrag flex h-[22px] w-[22px] items-center justify-center rounded-[3px] opacity-80 transition hover:bg-[#333333] hover:opacity-100"
            >
              <CiprIcon className="h-3.5 w-3.5" />
            </button>
            <div ref={connectRef} className="nodrag relative">
              <button
                type="button"
                onClick={() => setConnectOpen((prev) => !prev)}
                title="Connect output (OUT → IN) to another frame"
                aria-label={`Connect ${data.title} to another frame`}
                aria-expanded={connectOpen}
                className={`relative flex h-[22px] items-center gap-0.5 rounded-[3px] px-1 text-[10px] transition ${
                  connectOpen || connectedCount > 0
                    ? 'bg-[#0d99ff]/15 text-[#4db8ff] hover:bg-[#0d99ff]/25'
                    : 'text-[#8c8c8c] hover:bg-[#333333] hover:text-[#e5e5e5]'
                }`}
              >
                <Link2 className="h-3 w-3" />
                {connectedCount > 0 && (
                  <span className="font-mono text-[9.5px] font-semibold tabular-nums">
                    {connectedCount}
                  </span>
                )}
              </button>

              {connectOpen && (
                <div className="nodrag nowheel absolute right-0 top-[28px] z-50 w-[264px] rounded-[6px] border border-[#3a3a3a] bg-[#202021] p-2 shadow-[0_12px_32px_rgba(0,0,0,0.6)]">
                  <div className="mb-1.5 flex items-center justify-between border-b border-[#2e2e2e] pb-1">
                    <span className="text-[10.5px] font-semibold text-[#e5e5e5]">
                      Connect output →
                    </span>
                    <span className="truncate font-mono text-[9.5px] text-[#7a7a7a]">
                      {basename}
                    </span>
                  </div>

                  {connectTargets.length === 0 ? (
                    <p className="py-2 text-[11px] text-[#858585]">
                      Add another frame on the canvas to wire them together.
                    </p>
                  ) : (
                    <div className="ide-scroll max-h-40 space-y-0.5 overflow-y-auto">
                      {connectTargets.map((target) => {
                        const targetBase = splitFilePath(target.title).basename;
                        return (
                          <button
                            key={target.id}
                            type="button"
                            onClick={() => callbacks?.onToggleConnection?.(id, target.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-[4px] px-2 py-1.5 text-left text-[11px] transition ${
                              target.connected
                                ? 'bg-[#0d99ff]/15 text-white hover:bg-[#0d99ff]/25'
                                : 'text-[#cccccc] hover:bg-[#2c2c2e]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <FileTypeIcon
                                kind={target.kind}
                                filename={target.title}
                                className="h-3.5 w-3.5 shrink-0"
                              />
                              <span className="truncate font-mono">{targetBase}</span>
                            </span>
                            {target.connected ? (
                              <Check className="h-3.5 w-3.5 shrink-0 text-[#4db8ff]" />
                            ) : (
                              <span className="shrink-0 text-[9.5px] text-[#7a7a7a]">Wire</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="mt-2 border-t border-[#2e2e2e] pt-1.5 text-[9.5px] leading-snug text-[#808080]">
                    Drag <strong className="text-[#a6a6a6]">OUT</strong> (right) →{' '}
                    <strong className="text-[#a6a6a6]">IN</strong> (left), or click above. Output
                    passes into <code className="text-[#9cdcfe]">input_data</code> (Python),{' '}
                    <code className="text-[#9cdcfe]">input</code> (JS), or{' '}
                    <code className="text-[#9cdcfe]">stdin</code> (C/C++/Java/C#).
                  </p>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMinimized((prev) => !prev)}
              title={minimized ? 'Expand frame' : 'Minimize frame'}
              aria-label={minimized ? `Expand ${data.title}` : `Minimize ${data.title}`}
              className="nodrag flex h-[22px] w-[22px] items-center justify-center rounded-[3px] text-[#8c8c8c] transition hover:bg-[#333333] hover:text-[#e5e5e5]"
            >
              {minimized ? <ChevronDown className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => callbacks?.onExpandNode(id)}
              title="Open Focus Editor"
              aria-label={`Open ${data.title} in Focus Editor`}
              className="nodrag flex h-[22px] w-[22px] items-center justify-center rounded-[3px] text-[#8c8c8c] transition hover:bg-[#333333] hover:text-[#e5e5e5]"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
            {!minimized && (
              <button
                type="button"
                onClick={() => setTall((prev) => !prev)}
                title={tall ? 'Compact height' : 'Expand height'}
                aria-label="Toggle editor height"
                className="nodrag flex h-[22px] w-[22px] items-center justify-center rounded-[3px] text-[#8c8c8c] transition hover:bg-[#333333] hover:text-[#e5e5e5]"
              >
                <ChevronsUpDown className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => callbacks?.onDuplicateNode(id)}
              title="Duplicate"
              aria-label={`Duplicate ${data.title}`}
              className="nodrag flex h-[22px] w-[22px] items-center justify-center rounded-[3px] text-[#8c8c8c] transition hover:bg-[#333333] hover:text-[#e5e5e5]"
            >
              <CopyPlus className="h-3 w-3" />
            </button>
            <CopyActionButton
              getText={() => data.code}
              iconOnly
              ariaLabel={`Copy code from ${data.title}`}
              className="nodrag h-[22px] w-[22px] rounded-[3px] text-[#8c8c8c] hover:bg-[#333333] hover:text-[#e5e5e5]"
            />
            <button
              type="button"
              onClick={() => callbacks?.onCloseNode(id)}
              title="Close tab (keeps file in Explorer)"
              aria-label={`Close ${data.title}`}
              className="nodrag flex h-[22px] w-[22px] items-center justify-center rounded-[3px] text-[#8c8c8c] transition hover:bg-[#333333] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {!minimized && (
          <>
            {/* VS Code Breadcrumb Strip */}
        <div className="flex h-5 items-center gap-0.5 overflow-hidden border-b border-[#252526] bg-[#1e1e1e] px-2.5 text-[10.5px] text-[#858585]">
          {segments.map((seg, i) => {
            const isLast = i === segments.length - 1;
            return (
              <span key={`${seg}-${i}`} className="inline-flex min-w-0 items-center gap-0.5">
                {i > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-[#5a5a5a]" />}
                {isLast && (
                  <FileTypeIcon kind={data.kind} filename={data.title} className="mr-0.5 h-3 w-3 shrink-0" />
                )}
                <span className={`truncate font-mono ${isLast ? 'text-[#cccccc]' : 'text-[#858585]'}`}>
                  {seg}
                </span>
              </span>
            );
          })}
        </div>

        {/* Monaco Editor (#1e1e1e matches vs-dark 1:1) — .nokey prevents React Flow stealing Spacebar */}
        <div
          className="nodrag nowheel nokey w-full overflow-hidden bg-[#1e1e1e]"
          style={{ height: `${editorHeight}px` }}
        >
          <Editor
            height={`${editorHeight}px`}
            language={monacoLanguage}
            theme="vs-dark"
            value={data.code}
            onChange={(val) => callbacks?.onCodeChange(id, val ?? '')}
            onMount={(editor, monaco) => {
              editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
                runRef.current?.();
              });
            }}
            options={{
              minimap: { enabled: false },
              fontSize: 12,
              fontFamily: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
              lineNumbers: 'on',
              lineNumbersMinChars: 3,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: isPython || data.kind === 'cpp' || data.kind === 'c' || data.kind === 'csharp' || data.kind === 'java' ? 4 : 2,
              padding: { top: 8, bottom: 8 },
              renderLineHighlight: 'line',
              overviewRulerBorder: false,
              scrollbar: {
                verticalScrollbarSize: 6,
                horizontalScrollbarSize: 6,
              },
            }}
          />
        </div>

        {/* Compact VS Code Output Drawer */}
        <div className="nodrag nowheel rounded-b-[4px] border-t border-[#2b2b2b] bg-[#181818]">
          {!exec || exec.status === 'idle' ? (
            <div className="flex h-6 items-center justify-between px-2.5 font-mono text-[10.5px] text-[#6e6e6e]">
              <span>{isWebFile ? 'Live Web View synced' : 'Ready'}</span>
              <span>Ctrl+Enter</span>
            </div>
          ) : (
            <div className="px-2.5 py-1.5">
              <div className="mb-1 flex items-center justify-between text-[10px] tracking-wider text-[#858585]">
                <span className="font-semibold uppercase">
                  {visualSpec ? 'Preview' : 'Output'}
                </span>
                <div className="flex items-center gap-2">
                  {exec.durationMs !== undefined && exec.status !== 'running' && (
                    <span className="font-mono tabular-nums text-[#6e6e6e]">
                      {exec.durationMs} ms
                    </span>
                  )}
                  {rawOutputText && (
                    <CopyActionButton
                      getText={() => rawOutputText}
                      iconOnly
                      bubbleSide="top"
                      ariaLabel={`Copy output from ${data.title}`}
                      className="rounded-[3px] p-0.5 text-[#858585] hover:bg-[#2a2d2e] hover:text-[#e5e5e5]"
                    />
                  )}
                </div>
              </div>

              {exec.status === 'running' ? (
                <p className="py-0.5 font-mono text-[11px] text-[#0d99ff]">Running...</p>
              ) : exec.status === 'error' ? (
                <div className="space-y-1.5">
                  <pre className="ide-scroll max-h-28 overflow-auto whitespace-pre-wrap rounded-[3px] border border-[#5a2a2a] bg-[#2a1515] p-2 font-mono text-[11px] text-[#f48771]">
                    {exec.stdout ? `${exec.stdout}\n` : ''}
                    {exec.error}
                  </pre>
                  {callbacks?.onAskCipr && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          callbacks.onAskCipr?.(id, {
                            mode: 'agent',
                            prompt:
                              'Fix the runtime error in this file while preserving its upstream/downstream data contract.',
                          })
                        }
                        className="nodrag inline-flex h-6 items-center gap-1.5 rounded-[3px] border border-[#383838] bg-[#252526] px-2 text-[10.5px] font-medium text-[#e5e5e5] transition hover:border-[#0d99ff] hover:bg-[#2c2c2c]"
                      >
                        <CiprIcon className="h-3 w-3" />
                        Fix with Cipr
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          callbacks.onAskCipr?.(id, {
                            mode: 'hint',
                            prompt:
                              'Explain why this error happened and drop a short Study Hint note without modifying my code.',
                          })
                        }
                        className="nodrag inline-flex h-6 items-center rounded-[3px] border border-[#2f2f2f] bg-[#1e1e1e] px-2 text-[10.5px] text-[#9d9d9d] transition hover:border-[#4a4a4a] hover:text-[#e5e5e5]"
                      >
                        Study Hint
                      </button>
                    </div>
                  )}
                </div>
              ) : visualSpec ? (
                <div className="space-y-1.5">
                  <VisualPreview spec={visualSpec} />
                  {exec.stdout && (
                    <pre className="ide-scroll max-h-16 overflow-auto whitespace-pre-wrap font-mono text-[10.5px] text-[#cccccc]">
                      {exec.stdout}
                    </pre>
                  )}
                </div>
              ) : (
                <pre className="ide-scroll max-h-28 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-[17px]">
                  {exec.stdout && <span className="text-[#cccccc]">{exec.stdout}{exec.value !== undefined && exec.value !== null ? '\n' : ''}</span>}
                  {exec.value !== undefined && exec.value !== null ? (
                    <span className="text-[#9cdcfe]">{formatValue(exec.value)}</span>
                  ) : !exec.stdout ? (
                    <span className="text-[#6e6e6e]">(no output)</span>
                  ) : null}
                </pre>
              )}
            </div>
          )}
        </div>
          </>
        )}

        {/* Labeled Source (OUT) Handle (visible in Pipeline Mode) */}
        <Handle
          type="source"
          position={Position.Right}
          title="OUT — Drag to another frame's IN port to pass output"
          className={
            showPorts
              ? '!h-3.5 !w-3.5 !rounded-full !border-2 !border-[#0d99ff] !bg-[#141414] hover:!bg-[#0d99ff]'
              : '!pointer-events-none !opacity-0'
          }
        />
        {showPorts && (
          <span
            className="pointer-events-none absolute -right-[38px] top-1/2 -translate-y-1/2 select-none rounded-[2px] border border-[#0d99ff]/40 bg-[#181818]/90 px-1 py-[1px] font-mono text-[8.5px] font-semibold tracking-wider text-[#4db8ff]"
            aria-hidden="true"
          >
            OUT
          </span>
        )}
      </div>
    </div>
  );
});
