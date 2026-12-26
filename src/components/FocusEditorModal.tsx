import { useEffect, useId, useRef } from 'react';
import Editor from '@monaco-editor/react';
import type { Node } from '@xyflow/react';
import { ChevronRight, Loader2, Play, X } from 'lucide-react';
import { CiprIcon } from './CiprIcon';
import { CopyActionButton } from './CopyActionButton';
import { FileTypeIcon, getMonacoLanguage, splitFilePath } from './FileTypeIcon';
import { ModalDialog } from './ModalDialog';
import { isVisualOutputSpec, VisualPreview } from './VisualPreview';
import type { CiprMode, DraftNodeData, ExecutionResult } from '../types/draft';

interface FocusEditorModalProps {
  open: boolean;
  node: Node<DraftNodeData> | null;
  execution?: ExecutionResult;
  upstreamValues: unknown[];
  upstreamTitles: string[];
  onClose: () => void;
  onCodeChange: (id: string, code: string) => void;
  onTitleChange: (id: string, title: string) => void;
  onRunNode: (id: string) => void;
  onAskCipr?: (id: string, preset?: { mode: CiprMode; prompt?: string }) => void;
}

function formatJson(val: unknown): string {
  if (val === undefined) return '';
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

export function FocusEditorModal({
  open,
  node,
  execution,
  upstreamValues,
  upstreamTitles,
  onClose,
  onCodeChange,
  onTitleChange,
  onRunNode,
  onAskCipr,
}: FocusEditorModalProps) {
  const titleId = useId();
  const runRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    runRef.current = node ? () => onRunNode(node.id) : null;
  }, [node, onRunNode]);

  if (!node) return null;

  const isPython = node.data.kind === 'python';
  const monacoLanguage = getMonacoLanguage(node.data.kind, node.data.title);
  const isRunning = execution?.status === 'running';
  const visualSpec =
    execution?.status === 'success' && isVisualOutputSpec(execution.value)
      ? execution.value
      : null;

  const primaryInput =
    upstreamValues.length === 0
      ? null
      : upstreamValues.length === 1
      ? upstreamValues[0]
      : upstreamValues;

  const { basename, segments } = splitFilePath(node.data.title);
  const rawOutputText =
    execution?.status === 'error'
      ? [execution.stdout, execution.error].filter(Boolean).join('\n')
      : execution?.status === 'success'
      ? [
          execution.stdout,
          execution.value !== undefined && execution.value !== null
            ? formatJson(execution.value)
            : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      maxWidthClass="max-w-6xl"
      className="h-[86vh] max-h-[820px] overflow-hidden bg-[#1e1e1e]"
    >
      <div className="flex h-[86vh] max-h-[820px] flex-col">
        {/* VS Code 34px Tab Header */}
        <div className="flex h-[34px] shrink-0 items-center justify-between gap-3 border-b border-[#2b2b2b] bg-[#252526] pr-2">
          <div className="flex h-full min-w-0 flex-1 items-center">
            <div className="flex h-full min-w-0 max-w-[320px] items-center gap-2 border-r border-[#2b2b2b] border-t-2 border-t-[#0d99ff] bg-[#1e1e1e] px-3">
              <FileTypeIcon kind={node.data.kind} filename={node.data.title} className="h-3.5 w-3.5 shrink-0" />
              <h1 id={titleId} className="sr-only">
                Focus Editor: {basename}
              </h1>
              <input
                type="text"
                value={node.data.title}
                onChange={(e) => onTitleChange(node.id, e.target.value)}
                aria-label="File path"
                className="nokey min-w-0 flex-1 bg-transparent font-mono text-[12px] text-[#e5e5e5] outline-none focus:text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onAskCipr && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAskCipr(node.id);
                }}
                className="inline-flex h-6 items-center gap-1.5 rounded-[3px] border border-[#3c3c3c] bg-[#2c2c2c] px-2 text-[11px] text-[#e5e5e5] hover:border-[#0d99ff] hover:bg-[#333333]"
              >
                <CiprIcon className="h-3.5 w-3.5" />
                Ask Cipr
              </button>
            )}
            <CopyActionButton
              getText={() => node.data.code}
              label="Copy"
              ariaLabel="Copy file code"
              className="h-6 rounded-[3px] border border-[#3c3c3c] bg-[#2c2c2c] px-2 text-[11px] text-[#d4d4d4] hover:bg-[#383838]"
            />
            <button
              type="button"
              onClick={() => onRunNode(node.id)}
              disabled={isRunning}
              className="inline-flex h-6 items-center gap-1.5 rounded-[3px] bg-[#0078d4] px-2.5 text-[11px] font-medium text-white transition hover:bg-[#026ec1] disabled:opacity-50"
            >
              {isRunning ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Play className="h-3 w-3 fill-current" />
              )}
              Run (Ctrl+Enter)
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Focus Editor"
              className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#333333] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Split Workbench */}
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(280px,1fr)_minmax(200px,1fr)] md:grid-cols-[58%_42%] md:grid-rows-1">
          {/* Left: Breadcrumb + Monaco Editor */}
          <div className="nokey relative flex min-h-[280px] flex-col border-b border-[#2b2b2b] bg-[#1e1e1e] md:min-h-0 md:border-b-0 md:border-r">
            <div className="flex h-6 shrink-0 items-center gap-0.5 border-b border-[#252526] bg-[#1e1e1e] px-3 text-[11px] text-[#858585]">
              {segments.map((seg, i) => {
                const isLast = i === segments.length - 1;
                return (
                  <span key={`${seg}-${i}`} className="inline-flex min-w-0 items-center gap-0.5">
                    {i > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-[#5a5a5a]" />}
                    {isLast && (
                      <FileTypeIcon kind={node.data.kind} filename={node.data.title} className="mr-0.5 h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className={`truncate font-mono ${isLast ? 'text-[#cccccc]' : 'text-[#858585]'}`}>
                      {seg}
                    </span>
                  </span>
                );
              })}
            </div>
            <div className="min-h-0 flex-1">
            <Editor
              height="100%"
              language={monacoLanguage}
              theme="vs-dark"
              value={node.data.code}
              onChange={(val) => onCodeChange(node.id, val ?? '')}
              onMount={(editor, monaco) => {
                editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
                  runRef.current?.();
                });
              }}
              options={{
                minimap: { enabled: true },
                fontSize: 13,
                fontFamily: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
                lineNumbers: 'on',
                scrollBeyondLastLine: false,
                automaticLayout: true,
                tabSize: isPython ? 4 : 2,
                padding: { top: 12, bottom: 12 },
              }}
            />
            </div>
          </div>

          {/* Right: Upstream Input + Output */}
          <div className="ide-scroll flex min-h-0 flex-col gap-4 overflow-y-auto bg-[#181818] p-3.5">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-[#858585]">
                <span>
                  Upstream Input{' '}
                  <code className="ml-1 rounded-[2px] bg-[#2a2a2a] px-1 font-mono text-[10px] lowercase text-[#9cdcfe]">
                    {isPython ? 'input_data' : 'input'}
                  </code>
                </span>
                {upstreamTitles.length > 0 && (
                  <span className="truncate font-mono text-[10px] font-normal normal-case text-[#7a7a7a]">
                    ← {upstreamTitles.join(', ')}
                  </span>
                )}
              </div>
              {upstreamTitles.length === 0 ? (
                <p className="rounded-[3px] border border-[#2b2b2b] bg-[#1e1e1e] p-2.5 font-mono text-[11px] text-[#6e6e6e]">
                  No upstream connections.
                </p>
              ) : (
                <pre className="ide-scroll max-h-40 overflow-auto rounded-[3px] border border-[#2b2b2b] bg-[#1e1e1e] p-2.5 font-mono text-[11px] text-[#9cdcfe]">
                  {primaryInput !== null && primaryInput !== undefined
                    ? formatJson(primaryInput)
                    : 'null (run upstream frame first)'}
                </pre>
              )}
            </div>

            <div className="flex min-h-0 flex-1 flex-col">
              <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-[#858585]">
                <span>{visualSpec ? 'Preview & Output' : 'Output'}</span>
                <div className="flex items-center gap-2">
                  {execution?.durationMs !== undefined && execution.status !== 'running' && (
                    <span className="font-mono text-[10px] tabular-nums text-[#6e6e6e]">
                      {execution.durationMs} ms
                    </span>
                  )}
                  {rawOutputText && (
                    <CopyActionButton
                      getText={() => rawOutputText}
                      iconOnly
                      ariaLabel="Copy output"
                      className="rounded-[3px] p-0.5 text-[#858585] hover:bg-[#2a2d2e] hover:text-white"
                    />
                  )}
                </div>
              </div>

              {!execution || execution.status === 'idle' ? (
                <p className="rounded-[3px] border border-[#2b2b2b] bg-[#1e1e1e] p-3 font-mono text-[11px] text-[#6e6e6e]">
                  Press Ctrl+Enter or click Run to execute locally.
                </p>
              ) : execution.status === 'running' ? (
                <p className="rounded-[3px] border border-[#2b2b2b] bg-[#1e1e1e] p-3 font-mono text-[11px] text-[#0d99ff]">
                  Executing in local sandbox...
                </p>
              ) : execution.status === 'error' ? (
                <pre className="ide-scroll overflow-auto whitespace-pre-wrap rounded-[3px] border border-[#5a2a2a] bg-[#2a1515] p-3 font-mono text-[11.5px] text-[#f48771]">
                  {execution.stdout ? `${execution.stdout}\n` : ''}
                  {execution.error}
                </pre>
              ) : (
                <div className="space-y-3">
                  {visualSpec && <VisualPreview spec={visualSpec} expanded />}
                  {execution.stdout && (
                    <pre className="ide-scroll overflow-auto whitespace-pre-wrap rounded-[3px] border border-[#2b2b2b] bg-[#1e1e1e] p-3 font-mono text-[11.5px] text-[#cccccc]">
                      {execution.stdout}
                    </pre>
                  )}
                  {!visualSpec && execution.value !== undefined && execution.value !== null && (
                    <pre className="ide-scroll overflow-auto whitespace-pre-wrap rounded-[3px] border border-[#2b2b2b] bg-[#1e1e1e] p-3 font-mono text-[11.5px] text-[#9cdcfe]">
                      {formatJson(execution.value)}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
