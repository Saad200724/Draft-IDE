import { useEffect, useId, useState } from 'react';
import {
  ArrowUp,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { CiprMessage, CiprMode, CiprScope } from '../types/draft';
import { CiprIcon } from './CiprIcon';

interface CiprPanelProps {
  open: boolean;
  scope: CiprScope;
  mode: CiprMode;
  contextSummary: string;
  messages: CiprMessage[];
  busy: boolean;
  canUndo: boolean;
  hasServerKey: boolean;
  byokKey: string;
  model: string;
  draftPrompt?: string;
  onDraftConsumed?: () => void;
  onScopeChange: (scope: CiprScope) => void;
  onModeChange: (mode: CiprMode) => void;
  onSaveKey: (key: string) => void;
  onModelChange: (model: string) => void;
  onSubmitPrompt: (prompt: string) => void;
  onUndo: () => void;
  onClearChat: () => void;
  onFocusNode: (nodeId: string) => void;
  onClose: () => void;
}

const QUICK_PROMPTS: Array<{
  label: string;
  scope: CiprScope;
  mode: CiprMode;
  prompt: string;
}> = [
  {
    label: 'Optimize or fix active file',
    scope: 'file',
    mode: 'agent',
    prompt: 'Review the active file for bugs or edge cases and improve it while keeping its wire contract intact.',
  },
  {
    label: 'Drop a Socratic study hint card',
    scope: 'file',
    mode: 'hint',
    prompt: 'Explain the key concept in this file and drop a short Study Hint note without rewriting my code.',
  },
  {
    label: 'Build a Tuition & Loan pipeline',
    scope: 'canvas',
    mode: 'agent',
    prompt:
      'Create a new 3-frame Student Tuition & Loan Calculator pipeline: a Python frame computing loan repayment, a JS frame summarizing debt ratio, and a Visualizer bar chart comparing principal vs interest, all wired together.',
  },
  {
    label: 'Add edge-case tests + table view',
    scope: 'pipeline',
    mode: 'agent',
    prompt:
      'Inspect the wired pipeline and add a new visualizer table frame showing key metrics and edge-case checks connected to the last step.',
  },
];

export function CiprPanel({
  open,
  scope,
  mode,
  contextSummary,
  messages,
  busy,
  canUndo,
  hasServerKey,
  byokKey,
  model,
  draftPrompt,
  onDraftConsumed,
  onScopeChange,
  onModeChange,
  onSaveKey,
  onModelChange,
  onSubmitPrompt,
  onUndo,
  onClearChat,
  onFocusNode,
  onClose,
}: CiprPanelProps) {
  const [input, setInput] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState(byokKey);
  const [showKey, setShowKey] = useState(false);

  const keyInputId = useId();
  const modelSelectId = useId();
  const promptId = useId();

  useEffect(() => {
    setKeyDraft(byokKey);
  }, [byokKey]);

  useEffect(() => {
    if (draftPrompt) {
      setInput(draftPrompt);
      onDraftConsumed?.();
    }
  }, [draftPrompt, onDraftConsumed]);

  if (!open) return null;

  const isKeyReady = hasServerKey || Boolean(byokKey.trim());

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (!trimmed || busy) return;
    setInput('');
    onSubmitPrompt(trimmed);
  };

  return (
    <aside
      aria-label="Cipr AI Agent"
      className="nokey z-10 flex h-full w-[320px] shrink-0 flex-col border-l border-[#2b2b2b] bg-[#181818]"
    >
      {/* 34px Header */}
      <div className="flex h-[34px] shrink-0 items-center justify-between border-b border-[#2b2b2b] px-2.5">
        <div className="flex items-center gap-2">
          <CiprIcon className="h-4 w-4" />
          <h2 className="text-[12px] font-semibold text-[#e5e5e5]">Cipr</h2>
          <span
            className={`h-1.5 w-1.5 rounded-full ${isKeyReady ? 'bg-[#3fb950]' : 'bg-[#cca700]'}`}
            title={
              isKeyReady
                ? hasServerKey
                  ? 'Server Gemini key active'
                  : 'Browser BYOK key configured'
                : 'Add a Gemini API key to activate'
            }
          />
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo last Cipr canvas change"
            aria-label="Undo last Cipr change"
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#9d9d9d] transition hover:bg-[#2a2d2e] hover:text-white disabled:opacity-35"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen((p) => !p)}
            aria-pressed={settingsOpen}
            title="Gemini API key & model settings"
            aria-label="Cipr API key settings"
            className={`flex h-6 w-6 items-center justify-center rounded-[3px] transition ${
              settingsOpen
                ? 'bg-[#2a2d2e] text-white'
                : isKeyReady
                ? 'text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white'
                : 'text-[#cca700] hover:bg-[#2a2d2e]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              title="Clear conversation"
              aria-label="Clear Cipr conversation"
              className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#9d9d9d] transition hover:bg-[#2a2d2e] hover:text-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Close Cipr (Ctrl+I)"
            aria-label="Close Cipr"
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#9d9d9d] transition hover:bg-[#2a2d2e] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible BYOK / Model Settings Drawer */}
      {settingsOpen && (
        <div className="shrink-0 space-y-2.5 border-b border-[#2b2b2b] bg-[#1f1f1f] p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-[#d4d4d4]">Gemini Configuration</span>
            <span
              className={`rounded-[3px] px-1.5 py-0.5 text-[9.5px] font-medium ${
                hasServerKey
                  ? 'bg-[#17281c] text-[#73c991]'
                  : byokKey
                  ? 'bg-[#04395e] text-[#4fc1ff]'
                  : 'bg-[#2e2612] text-[#e2c08d]'
              }`}
            >
              {hasServerKey ? 'Server Proxy Ready' : byokKey ? 'BYOK Active' : 'Key Required'}
            </span>
          </div>

          <div>
            <label htmlFor={keyInputId} className="mb-1 block text-[10.5px] text-[#9d9d9d]">
              Gemini API Key (saved only in browser localStorage)
            </label>
            <div className="flex gap-1">
              <div className="relative min-w-0 flex-1">
                <input
                  id={keyInputId}
                  type={showKey ? 'text' : 'password'}
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="AIza..."
                  autoComplete="off"
                  className="nokey h-7 w-full rounded-[3px] border border-[#383838] bg-[#181818] pl-2 pr-7 font-mono text-[11px] text-white outline-none focus:border-[#007fd4]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#7a7a7a] hover:text-[#cccccc]"
                >
                  {showKey ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSaveKey(keyDraft);
                  setSettingsOpen(false);
                }}
                className="h-7 shrink-0 rounded-[3px] bg-[#0078d4] px-2.5 text-[11px] font-medium text-white hover:bg-[#026ec1]"
              >
                Save
              </button>
            </div>
            <p className="mt-1 flex items-center gap-1 text-[10px] text-[#7a7a7a]">
              <ShieldCheck className="h-3 w-3 shrink-0 text-[#73c991]" />
              Never synced to Yjs peers or committed to Git.
            </p>
          </div>

          <div>
            <label htmlFor={modelSelectId} className="mb-1 block text-[10.5px] text-[#9d9d9d]">
              Model
            </label>
            <select
              id={modelSelectId}
              value={model}
              onChange={(e) => onModelChange(e.target.value)}
              className="h-7 w-full rounded-[3px] border border-[#383838] bg-[#181818] px-2 font-mono text-[11px] text-[#e5e5e5] outline-none focus:border-[#007fd4]"
            >
              <option value="gemini-3.8-flash">gemini-3.8-flash (Recommended)</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast Lite)</option>
            </select>
          </div>
        </div>
      )}

      {/* Scoped Context + Permission Mode Strip */}
      <div className="shrink-0 space-y-2 border-b border-[#2b2b2b] bg-[#1c1c1c] px-2.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Context scope"
            className="grid flex-1 grid-cols-3 rounded-[4px] border border-[#323232] bg-[#141414] p-0.5"
          >
            {(['file', 'pipeline', 'canvas'] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scope === s}
                onClick={() => onScopeChange(s)}
                className={`h-6 rounded-[3px] text-[10.5px] font-medium capitalize transition ${
                  scope === s
                    ? 'bg-[#2c2c2c] text-white'
                    : 'text-[#858585] hover:text-[#cccccc]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Permission mode"
            className="grid w-[148px] grid-cols-2 rounded-[4px] border border-[#323232] bg-[#141414] p-0.5"
          >
            <button
              type="button"
              aria-pressed={mode === 'agent'}
              onClick={() => onModeChange('agent')}
              className={`h-5 rounded-[3px] text-[10px] font-medium transition ${
                mode === 'agent'
                  ? 'bg-[#04395e] text-[#4fc1ff]'
                  : 'text-[#858585] hover:text-[#cccccc]'
              }`}
            >
              Agent
            </button>
            <button
              type="button"
              aria-pressed={mode === 'hint'}
              onClick={() => onModeChange('hint')}
              className={`h-5 rounded-[3px] text-[10px] font-medium transition ${
                mode === 'hint'
                  ? 'bg-[#17281c] text-[#73c991]'
                  : 'text-[#858585] hover:text-[#cccccc]'
              }`}
            >
              Hint
            </button>
          </div>

          <span
            className="min-w-0 flex-1 truncate text-right font-mono text-[10px] text-[#7a7a7a]"
            title={contextSummary}
          >
            {contextSummary}
          </span>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="ide-scroll min-h-0 flex-1 overflow-y-auto p-3">
        {messages.length === 0 ? (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <CiprIcon className="h-6 w-6" />
                <div className="text-[13px] font-semibold text-[#e5e5e5]">
                  Ask Cipr
                </div>
              </div>
              <p className="text-[11.5px] leading-relaxed text-[#9d9d9d]">
                Scoped spatial agent for Draft. Use{' '}
                <strong className="font-medium text-[#d4d4d4]">Agent</strong> to fix code and wire
                multi-node pipelines, or{' '}
                <strong className="font-medium text-[#d4d4d4]">Hint</strong> for read-only study
                guidance.
              </p>
            </div>

            {!isKeyReady && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="flex w-full items-center justify-between rounded-[4px] border border-[#544420] bg-[#241e10] px-2.5 py-2 text-left text-[11px] text-[#e2c08d] transition hover:border-[#78602c]"
              >
                <span className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 shrink-0" />
                  Connect a Gemini API key
                </span>
                <span className="text-[10px] underline">Setup</span>
              </button>
            )}

            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6e6e6e]">
                Quick Actions
              </div>
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  onClick={() => {
                    onScopeChange(qp.scope);
                    onModeChange(qp.mode);
                    setInput(qp.prompt);
                  }}
                  className="flex w-full items-center justify-between rounded-[4px] border border-[#2b2b2b] bg-[#1f1f1f] px-2.5 py-2 text-left text-[11.5px] text-[#cccccc] transition hover:border-[#3e3e3e] hover:bg-[#252526] hover:text-white"
                >
                  <span className="truncate">{qp.label}</span>
                  <span className="ml-2 shrink-0 font-mono text-[9.5px] uppercase text-[#6e6e6e]">
                    {qp.scope}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => (
              <div key={msg.id} className="space-y-1.5">
                {msg.role === 'user' ? (
                  <div className="ml-4 rounded-[5px] border border-[#2e2e2e] bg-[#252526] px-2.5 py-2 text-[12px] leading-relaxed text-[#e5e5e5]">
                    <div className="mb-1 flex items-center justify-between text-[9.5px] uppercase tracking-wider text-[#7a7a7a]">
                      <span>
                        You · {msg.scope} · {msg.mode}
                      </span>
                      <span className="font-mono">{msg.timestamp}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  </div>
                ) : (
                  <div
                    className={`rounded-[5px] border px-2.5 py-2 text-[12px] leading-relaxed ${
                      msg.isError
                        ? 'border-[#5a2a2a] bg-[#241414] text-[#f48771]'
                        : 'border-[#2b2b2b] bg-[#1e1e1e] text-[#d4d4d4]'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] text-[#858585]">
                      <CiprIcon className="h-3.5 w-3.5" />
                      <span className="font-semibold text-[#cccccc]">Cipr</span>
                      <span className="ml-auto font-mono text-[9.5px]">{msg.timestamp}</span>
                    </div>

                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {msg.needsKey && (
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="mt-2 inline-flex items-center gap-1 rounded-[3px] bg-[#0078d4] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#026ec1]"
                      >
                        <KeyRound className="h-3 w-3" />
                        Add Gemini API Key
                      </button>
                    )}

                    {msg.thought && (
                      <details className="mt-2 rounded-[3px] border border-[#2b2b2b] bg-[#161616] px-2 py-1 text-[11px] text-[#9d9d9d]">
                        <summary className="cursor-pointer select-none text-[10.5px] text-[#7a7a7a] hover:text-[#cccccc]">
                          Reasoning
                        </summary>
                        <p className="mt-1 whitespace-pre-wrap leading-snug">{msg.thought}</p>
                      </details>
                    )}

                    {msg.badges && msg.badges.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {msg.badges.map((b, idx) => (
                          <button
                            key={`${b.label}-${idx}`}
                            type="button"
                            onClick={() => b.nodeId && onFocusNode(b.nodeId)}
                            className={`rounded-[3px] border px-1.5 py-0.5 font-mono text-[10px] transition ${
                              b.kind === 'created'
                                ? 'border-[#2c4f35] bg-[#17281c] text-[#73c991] hover:border-[#3fb950]'
                                : b.kind === 'updated'
                                ? 'border-[#1d4d73] bg-[#0e2436] text-[#4fc1ff] hover:border-[#0d99ff]'
                                : 'border-[#383838] bg-[#252526] text-[#cccccc] hover:border-[#6e6e6e]'
                            }`}
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {busy && (
              <div className="flex items-center gap-2 rounded-[5px] border border-[#2b2b2b] bg-[#1e1e1e] px-2.5 py-2 text-[11.5px] text-[#9d9d9d]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0d99ff]" />
                <span>Cipr is analyzing {scope} context...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* IME-Safe Prompt Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="shrink-0 border-t border-[#2b2b2b] bg-[#181818] p-2.5"
      >
        <div className="rounded-[5px] border border-[#383838] bg-[#1e1e1e] p-1.5 focus-within:border-[#007fd4]">
          <label htmlFor={promptId} className="sr-only">
            Ask Cipr
          </label>
          <textarea
            id={promptId}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                handleSubmit();
              }
            }}
            placeholder={
              mode === 'hint'
                ? 'Ask Cipr for a study hint...'
                : scope === 'canvas'
                ? 'Build a new pipeline on the canvas...'
                : 'Fix bugs, refactor, or explain code...'
            }
            className="nokey w-full resize-none bg-transparent px-1 text-[12px] leading-relaxed text-[#e5e5e5] outline-none placeholder:text-[#6e6e6e]"
          />
          <div className="mt-1 flex items-center justify-between px-1">
            <span className="font-mono text-[9.5px] text-[#6e6e6e]">
              {model.replace('gemini-', '')} · Enter to send
            </span>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send prompt to Cipr"
              className="flex h-6 w-6 items-center justify-center rounded-[4px] bg-[#0d99ff] text-white transition hover:bg-[#0b87e3] disabled:bg-[#2c2c2c] disabled:text-[#6e6e6e]"
            >
              {busy ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <ArrowUp className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
}
