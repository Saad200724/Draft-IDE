import { useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Edge, Node } from '@xyflow/react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Maximize2,
  Minimize2,
  Trash2,
} from 'lucide-react';
import { CopyActionButton } from './CopyActionButton';
import type { ConsoleLogEntry, DraftNodeData, ExecutionResult } from '../types/draft';

export type DockTab = 'console' | 'inspector' | 'repl';

interface ReplItem {
  id: string;
  lang: 'python' | 'javascript';
  code: string;
  result: ExecutionResult;
}

interface BottomDockProps {
  open: boolean;
  activeTab: DockTab;
  nodes: Node<DraftNodeData>[];
  edges: Edge[];
  executions: Record<string, ExecutionResult>;
  logs: ConsoleLogEntry[];
  onToggleOpen: () => void;
  onTabChange: (tab: DockTab) => void;
  onClearLogs: () => void;
  onFocusNode: (nodeId: string) => void;
  onRunRepl: (lang: 'python' | 'javascript', code: string) => Promise<ExecutionResult>;
}

const DOCK_TABS: DockTab[] = ['console', 'inspector', 'repl'];

function formatJson(val: unknown): string {
  if (val === undefined) return 'undefined';
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

export function BottomDock({
  open,
  activeTab,
  nodes,
  edges,
  executions,
  logs,
  onToggleOpen,
  onTabChange,
  onClearLogs,
  onFocusNode,
  onRunRepl,
}: BottomDockProps) {
  const [expanded, setExpanded] = useState(false);
  const [replLang, setReplLang] = useState<'python' | 'javascript'>('javascript');
  const [replInput, setReplInput] = useState('');
  const [replRunning, setReplRunning] = useState(false);
  const [replHistory, setReplHistory] = useState<ReplItem[]>([]);
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const consoleTabId = useId();
  const inspectorTabId = useId();
  const replTabId = useId();
  const replInputId = useId();
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = DOCK_TABS.indexOf(activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onTabChange(DOCK_TABS[(idx + 1) % DOCK_TABS.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onTabChange(DOCK_TABS[(idx - 1 + DOCK_TABS.length) % DOCK_TABS.length]);
    }
  };

  const submitRepl = async () => {
    const snippet = replInput.trim();
    if (!snippet || replRunning) return;

    setReplRunning(true);
    setCmdHistory((prev) => [snippet, ...prev.slice(0, 49)]);
    setHistoryIndex(-1);
    setReplInput('');

    const result = await onRunRepl(replLang, snippet);
    setReplHistory((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, lang: replLang, code: snippet, result },
    ]);
    setReplRunning(false);
    requestAnimationFrame(() => scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' }));
  };

  const handleReplKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      void submitRepl();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx = Math.min(historyIndex + 1, cmdHistory.length - 1);
      setHistoryIndex(nextIdx);
      setReplInput(cmdHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setReplInput('');
      } else {
        const nextIdx = historyIndex - 1;
        setHistoryIndex(nextIdx);
        setReplInput(cmdHistory[nextIdx]);
      }
    }
  };

  const executedEntries = nodes
    .filter((n) => n.data.kind !== 'note' && executions[n.id]?.status === 'success')
    .map((n) => ({
      node: n,
      exec: executions[n.id],
      targets: edges
        .filter((e) => e.source === n.id)
        .map((e) => nodes.find((x) => x.id === e.target)?.data.title ?? e.target),
    }));

  const dockHeightClass = !open ? 'h-7' : expanded ? 'h-[320px]' : 'h-[190px]';

  return (
    <section
      aria-label="Panel"
      className={`z-10 flex shrink-0 flex-col border-t border-[#2b2b2b] bg-[#181818] transition-[height] duration-150 ${dockHeightClass}`}
    >
      {/* VS Code 28px Panel Header */}
      <div className="flex h-7 shrink-0 items-center justify-between border-b border-[#2b2b2b] bg-[#181818] px-3">
        <div
          role="tablist"
          aria-label="Bottom Panel"
          onKeyDown={handleTabKeyDown}
          className="flex h-full items-center gap-4"
        >
          <button
            id={consoleTabId}
            type="button"
            role="tab"
            aria-selected={open && activeTab === 'console'}
            tabIndex={activeTab === 'console' ? 0 : -1}
            onClick={() => {
              onTabChange('console');
              if (!open) onToggleOpen();
            }}
            className={`ide-tab inline-flex h-full items-center gap-1.5 text-[11px] uppercase tracking-wide transition ${
              open && activeTab === 'console'
                ? 'text-[#e7e7e7]'
                : 'text-[#858585] hover:text-[#cccccc]'
            }`}
          >
            Output
            {logs.length > 0 && (
              <span className="font-mono text-[10px] text-[#7a7a7a]">{logs.length}</span>
            )}
          </button>

          <button
            id={inspectorTabId}
            type="button"
            role="tab"
            aria-selected={open && activeTab === 'inspector'}
            tabIndex={activeTab === 'inspector' ? 0 : -1}
            onClick={() => {
              onTabChange('inspector');
              if (!open) onToggleOpen();
            }}
            className={`ide-tab inline-flex h-full items-center gap-1.5 text-[11px] uppercase tracking-wide transition ${
              open && activeTab === 'inspector'
                ? 'text-[#e7e7e7]'
                : 'text-[#858585] hover:text-[#cccccc]'
            }`}
          >
            Data Inspector
            {executedEntries.length > 0 && (
              <span className="font-mono text-[10px] text-[#7a7a7a]">
                {executedEntries.length}
              </span>
            )}
          </button>

          <button
            id={replTabId}
            type="button"
            role="tab"
            aria-selected={open && activeTab === 'repl'}
            tabIndex={activeTab === 'repl' ? 0 : -1}
            onClick={() => {
              onTabChange('repl');
              if (!open) onToggleOpen();
            }}
            className={`ide-tab inline-flex h-full items-center gap-1.5 text-[11px] uppercase tracking-wide transition ${
              open && activeTab === 'repl'
                ? 'text-[#e7e7e7]'
                : 'text-[#858585] hover:text-[#cccccc]'
            }`}
          >
            Debug Console
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          {open && activeTab === 'console' && logs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              title="Clear Output"
              aria-label="Clear Output"
              className="flex h-5 w-5 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#2a2d2e] hover:text-[#e5e5e5]"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
          {open && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              title={expanded ? 'Restore Panel Size' : 'Maximize Panel Size'}
              aria-label={expanded ? 'Restore Panel Size' : 'Maximize Panel Size'}
              className="flex h-5 w-5 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#2a2d2e] hover:text-[#e5e5e5]"
            >
              {expanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleOpen}
            title={open ? 'Hide Panel (Ctrl+`)' : 'Show Panel (Ctrl+`)'}
            aria-label={open ? 'Hide Panel' : 'Show Panel'}
            className="flex h-5 w-5 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#2a2d2e] hover:text-[#e5e5e5]"
          >
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Tab Panels */}
      {open && (
        <div className="min-h-0 flex-1 overflow-hidden">
          {/* Output (Dense unboxed VS Code lines) */}
          <div
            role="tabpanel"
            aria-labelledby={consoleTabId}
            hidden={activeTab !== 'console'}
            className="h-full overflow-hidden"
          >
            <div className="ide-scroll h-full overflow-y-auto py-1 font-mono text-[11.5px] leading-[18px]">
              {logs.length === 0 ? (
                <p className="px-3 py-2 text-[#6e6e6e]">
                  No output yet. Run a frame or press Ctrl+Shift+Enter to run the pipeline.
                </p>
              ) : (
                <ul>
                  {logs.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-baseline gap-2.5 px-3 py-0.5 hover:bg-[#202020]"
                    >
                      <span className="shrink-0 tabular-nums text-[10.5px] text-[#6e6e6e]">
                        {entry.timestamp}
                      </span>
                      {entry.nodeId ? (
                        <button
                          type="button"
                          onClick={() => onFocusNode(entry.nodeId!)}
                          className="shrink-0 text-[#4fc1ff] hover:underline"
                        >
                          [{entry.sourceTitle}]
                        </button>
                      ) : (
                        <span className="shrink-0 text-[#858585]">[{entry.sourceTitle}]</span>
                      )}
                      <span
                        className={`min-w-0 flex-1 whitespace-pre-wrap break-words ${
                          entry.level === 'error'
                            ? 'text-[#f48771]'
                            : entry.level === 'success'
                            ? 'text-[#cccccc]'
                            : 'text-[#9d9d9d]'
                        }`}
                      >
                        {entry.message}
                      </span>
                      {entry.durationMs !== undefined && (
                        <span className="shrink-0 tabular-nums text-[10.5px] text-[#6e6e6e]">
                          {entry.durationMs}ms
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Data Inspector */}
          <div
            role="tabpanel"
            aria-labelledby={inspectorTabId}
            hidden={activeTab !== 'inspector'}
            className="h-full overflow-hidden"
          >
            <div className="ide-scroll h-full overflow-y-auto p-2.5">
              {executedEntries.length === 0 ? (
                <p className="px-1 py-1 font-mono text-[11.5px] text-[#6e6e6e]">
                  No frame outputs captured yet.
                </p>
              ) : (
                <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
                  {executedEntries.map(({ node, exec, targets }) => {
                    const serialized = formatJson(exec.value);
                    return (
                      <div
                        key={node.id}
                        className="flex flex-col rounded-[4px] border border-[#2b2b2b] bg-[#1e1e1e] p-2"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onFocusNode(node.id)}
                            className="truncate font-mono text-[11.5px] text-[#4fc1ff] hover:underline"
                          >
                            {node.data.title}
                          </button>
                          <CopyActionButton
                            getText={() => serialized}
                            iconOnly
                            bubbleSide="top"
                            ariaLabel={`Copy JSON from ${node.data.title}`}
                            className="rounded-[3px] p-0.5 text-[#858585] hover:bg-[#2a2d2e] hover:text-[#e5e5e5]"
                          />
                        </div>
                        {targets.length > 0 && (
                          <div className="mb-1 truncate font-mono text-[10px] text-[#7a7a7a]">
                            → {targets.join(', ')}
                          </div>
                        )}
                        <pre className="ide-scroll max-h-24 overflow-auto font-mono text-[10.5px] text-[#9cdcfe]">
                          {serialized}
                        </pre>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Debug Console (REPL) */}
          <div
            role="tabpanel"
            aria-labelledby={replTabId}
            hidden={activeTab !== 'repl'}
            className="h-full overflow-hidden"
          >
            <div className="flex h-full flex-col">
              <div className="ide-scroll flex-1 overflow-y-auto divide-y divide-[#232323] font-mono text-[11.5px]">
                {replHistory.length === 0 ? (
                  <p className="px-3 py-2 text-[#6e6e6e]">
                    Evaluate JavaScript or Python expressions directly in the browser runtime.
                  </p>
                ) : (
                  replHistory.map((item) => (
                    <div key={item.id} className="px-3 py-1 hover:bg-[#202020]">
                      <div className="flex items-center gap-2 text-[#d4d4d4]">
                        <span className="text-[10.5px] text-[#0d99ff]">
                          {item.lang === 'python' ? 'py>' : 'js>'}
                        </span>
                        <span>{item.code}</span>
                      </div>
                      {item.result.status === 'error' ? (
                        <div className="pl-6 whitespace-pre-wrap text-[#f48771]">
                          {item.result.error}
                        </div>
                      ) : (
                        <div className="pl-6 whitespace-pre-wrap text-[#9cdcfe]">
                          {item.result.stdout ? `${item.result.stdout}\n` : ''}
                          {item.result.value !== undefined && item.result.value !== null
                            ? formatJson(item.result.value)
                            : item.result.stdout
                            ? ''
                            : 'undefined'}
                        </div>
                      )}
                    </div>
                  ))
                )}
                <div ref={scrollEndRef} />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitRepl();
                }}
                className="flex h-8 shrink-0 items-center border-t border-[#2b2b2b] bg-[#1e1e1e]"
              >
                <select
                  aria-label="REPL language"
                  value={replLang}
                  onChange={(e) => setReplLang(e.target.value as 'python' | 'javascript')}
                  className="h-full border-r border-[#2b2b2b] bg-[#252526] px-2 font-mono text-[11px] text-[#cccccc] outline-none"
                >
                  <option value="javascript">JS</option>
                  <option value="python">Python</option>
                </select>
                <span className="pl-2.5 font-mono text-[12px] text-[#0d99ff]" aria-hidden="true">
                  &gt;
                </span>
                <label htmlFor={replInputId} className="sr-only">
                  Debug Console expression
                </label>
                <input
                  id={replInputId}
                  type="text"
                  value={replInput}
                  onChange={(e) => setReplInput(e.target.value)}
                  onKeyDown={handleReplKeyDown}
                  placeholder={
                    replLang === 'python'
                      ? 'Evaluate Python (e.g. sum([1, 2, 3]))'
                      : 'Evaluate JS (e.g. 2 + 2)'
                  }
                  className="h-full min-w-0 flex-1 bg-transparent px-2 font-mono text-[11.5px] text-[#e5e5e5] outline-none placeholder:text-[#6e6e6e]"
                />
                <button
                  type="submit"
                  disabled={replRunning || !replInput.trim()}
                  className="mr-1.5 inline-flex h-5 shrink-0 items-center gap-1 rounded-[3px] bg-[#0078d4] px-2 text-[10.5px] font-medium text-white hover:bg-[#026ec1] disabled:opacity-45"
                >
                  {replRunning ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Eval'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
