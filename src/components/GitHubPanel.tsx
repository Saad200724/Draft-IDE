import { useId, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FileDiff,
  GitBranch,
  GitFork,
  KeyRound,
  Loader2,
  ShieldCheck,
  Unlink,
} from 'lucide-react';
import { buildLineDiff } from '../engine/githubClient';
import type { GitFileChange, GithubRepoLink, GithubUser } from '../types/draft';

interface GitHubPanelProps {
  repoLink: GithubRepoLink | null;
  branches: string[];
  changes: GitFileChange[];
  githubToken: string;
  githubUser: GithubUser | null;
  busyAction: string | null;
  onSaveToken: (token: string) => Promise<void>;
  onOpenRepo: (rawInput: string) => Promise<void>;
  onForkRepo: (rawInput: string) => Promise<void>;
  onPull: () => Promise<void>;
  onPush: (message: string, includeLayout: boolean) => Promise<string | null>;
  onSwitchBranch: (branch: string) => Promise<void>;
  onDisconnect: () => void;
  onFocusNode: (nodeId: string) => void;
}

export function GitHubPanel({
  repoLink,
  branches,
  changes,
  githubToken,
  githubUser,
  busyAction,
  onSaveToken,
  onOpenRepo,
  onForkRepo,
  onPull,
  onPush,
  onSwitchBranch,
  onDisconnect,
  onFocusNode,
}: GitHubPanelProps) {
  const [tokenOpen, setTokenOpen] = useState(false);
  const [tokenDraft, setTokenDraft] = useState(githubToken);
  const [showToken, setShowToken] = useState(false);
  const [repoInput, setRepoInput] = useState(repoLink ? `${repoLink.owner}/${repoLink.repo}` : '');
  const [commitMsg, setCommitMsg] = useState('');
  const [includeLayout, setIncludeLayout] = useState(true);
  const [expandedDiffPath, setExpandedDiffPath] = useState<string | null>(null);
  const [lastCommitUrl, setLastCommitUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const tokenInputId = useId();
  const repoInputId = useId();
  const commitInputId = useId();

  const runAction = async (fn: () => Promise<string | void>) => {
    setFeedback(null);
    try {
      const msg = await fn();
      if (msg) setFeedback({ ok: true, message: msg });
    } catch (err) {
      setFeedback({
        ok: false,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex h-[34px] shrink-0 items-center justify-between px-3">
        <h2 className="text-[11.5px] font-normal text-[#cccccc]">Source Control</h2>
        <button
          type="button"
          onClick={() => {
            setTokenDraft(githubToken);
            setTokenOpen((p) => !p);
          }}
          aria-pressed={tokenOpen}
          title="GitHub Token settings"
          aria-label="GitHub Token settings"
          className={`flex h-5 w-5 items-center justify-center rounded-[3px] transition ${
            tokenOpen
              ? 'bg-[#2a2d2e] text-white'
              : githubUser
              ? 'text-[#73c991] hover:bg-[#2a2d2e]'
              : 'text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="ide-scroll flex-1 space-y-3 overflow-y-auto px-2.5 pb-3">
        {/* Account Status / Token Drawer */}
        {githubUser && !tokenOpen && (
          <div className="flex items-center justify-between rounded-[4px] border border-[#2b2b2b] bg-[#1f1f1f] px-2 py-1.5 text-[11px]">
            <span className="flex min-w-0 items-center gap-1.5 text-[#d4d4d4]">
              <img
                src={githubUser.avatarUrl}
                alt=""
                className="h-4 w-4 rounded-full"
              />
              <span className="truncate font-mono">@{githubUser.login}</span>
            </span>
            <span className="shrink-0 text-[10px] text-[#73c991]">Connected</span>
          </div>
        )}

        {tokenOpen && (
          <div className="space-y-2 rounded-[4px] border border-[#323232] bg-[#1f1f1f] p-2.5">
            <label htmlFor={tokenInputId} className="block text-[10.5px] text-[#b0b0b0]">
              GitHub PAT (<code>repo</code> scope for Fork &amp; Push)
            </label>
            <div className="flex gap-1">
              <div className="relative min-w-0 flex-1">
                <input
                  id={tokenInputId}
                  type={showToken ? 'text' : 'password'}
                  value={tokenDraft}
                  onChange={(e) => setTokenDraft(e.target.value)}
                  placeholder="ghp_..."
                  autoComplete="off"
                  className="nokey h-7 w-full rounded-[3px] border border-[#383838] bg-[#181818] pl-2 pr-7 font-mono text-[11px] text-white outline-none focus:border-[#007fd4]"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((s) => !s)}
                  aria-label={showToken ? 'Hide token' : 'Show token'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#7a7a7a] hover:text-[#cccccc]"
                >
                  {showToken ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                </button>
              </div>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() =>
                  void runAction(async () => {
                    await onSaveToken(tokenDraft);
                    setTokenOpen(false);
                    return tokenDraft.trim() ? 'GitHub token verified.' : 'GitHub token cleared.';
                  })
                }
                className="h-7 rounded-[3px] bg-[#0078d4] px-2.5 text-[11px] font-medium text-white hover:bg-[#026ec1] disabled:opacity-50"
              >
                Save
              </button>
            </div>
            <p className="flex items-center gap-1 text-[10px] text-[#7a7a7a]">
              <ShieldCheck className="h-3 w-3 shrink-0 text-[#73c991]" />
              Stored only in localStorage. Public Pull needs no token.
            </p>
          </div>
        )}

        {/* Open / Fork Repo Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runAction(() => onOpenRepo(repoInput));
          }}
          className="space-y-1.5"
        >
          <label htmlFor={repoInputId} className="block text-[10.5px] font-medium text-[#9d9d9d]">
            GitHub Repository
          </label>
          <input
            id={repoInputId}
            type="text"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                void runAction(() => onOpenRepo(repoInput));
              }
            }}
            placeholder="owner/repo or URL"
            className="nokey h-7 w-full rounded-[3px] border border-[#383838] bg-[#222222] px-2 font-mono text-[11.5px] text-white outline-none placeholder:text-[#6e6e6e] focus:border-[#007fd4]"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="submit"
              disabled={Boolean(busyAction) || !repoInput.trim()}
              className="inline-flex h-7 items-center justify-center gap-1 rounded-[3px] border border-[#3c3c3c] bg-[#252526] text-[11px] font-medium text-[#e5e5e5] transition hover:border-[#007fd4] hover:text-white disabled:opacity-45"
            >
              {busyAction === 'open' ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <ArrowDownToLine className="h-3 w-3" />
              )}
              Open / Pull
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction) || !repoInput.trim()}
              onClick={() =>
                void runAction(async () => {
                  await onForkRepo(repoInput);
                })
              }
              className="inline-flex h-7 items-center justify-center gap-1 rounded-[3px] bg-[#0078d4] text-[11px] font-medium text-white transition hover:bg-[#026ec1] disabled:opacity-45"
            >
              {busyAction === 'fork' ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <GitFork className="h-3 w-3" />
              )}
              Fork &amp; Open
            </button>
          </div>
        </form>

        {feedback && (
          <div
            role="status"
            className={`rounded-[3px] border p-2 text-[11px] ${
              feedback.ok
                ? 'border-[#2c4f35] bg-[#17281c] text-[#73c991]'
                : 'border-[#5a2a2a] bg-[#2a1515] text-[#f48771]'
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* Linked Repository Section */}
        {repoLink && (
          <>
            <div className="space-y-2 rounded-[4px] border border-[#2b2b2b] bg-[#1f1f1f] p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-mono text-[11.5px] font-medium text-white">
                    <GitBranch className="h-3 w-3 shrink-0 text-[#0d99ff]" />
                    <span className="truncate">
                      {repoLink.owner}/{repoLink.repo}
                    </span>
                  </div>
                  {repoLink.forkedFrom && (
                    <div className="mt-0.5 text-[10px] text-[#7a7a7a]">
                      forked from {repoLink.forkedFrom}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <a
                    href={`https://github.com/${repoLink.owner}/${repoLink.repo}/tree/${repoLink.branch}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Open on GitHub"
                    className="flex h-5 w-5 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#333333] hover:text-white"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={onDisconnect}
                    title="Unlink repo"
                    aria-label="Unlink GitHub repository"
                    className="flex h-5 w-5 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#333333] hover:text-[#f48771]"
                  >
                    <Unlink className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="flex gap-1.5">
                <select
                  aria-label="Branch"
                  value={repoLink.branch}
                  onChange={(e) => void runAction(() => onSwitchBranch(e.target.value))}
                  disabled={Boolean(busyAction)}
                  className="h-6 min-w-0 flex-1 rounded-[3px] border border-[#383838] bg-[#181818] px-1.5 font-mono text-[11px] text-[#e5e5e5] outline-none focus:border-[#007fd4]"
                >
                  {branches.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => void runAction(() => onPull())}
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-[3px] border border-[#383838] bg-[#252526] px-2 text-[10.5px] text-[#e5e5e5] hover:border-[#007fd4] disabled:opacity-45"
                >
                  {busyAction === 'pull' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ArrowDownToLine className="h-3 w-3" />
                  )}
                  Pull
                </button>
              </div>
            </div>

            {/* Commit & Push */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runAction(async () => {
                  const url = await onPush(commitMsg, includeLayout);
                  setCommitMsg('');
                  if (url) setLastCommitUrl(url);
                  return 'Pushed commit to GitHub.';
                });
              }}
              className="space-y-1.5"
            >
              <label htmlFor={commitInputId} className="sr-only">
                Commit message
              </label>
              <input
                id={commitInputId}
                type="text"
                value={commitMsg}
                onChange={(e) => setCommitMsg(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                    void runAction(async () => {
                      const url = await onPush(commitMsg, includeLayout);
                      setCommitMsg('');
                      if (url) setLastCommitUrl(url);
                      return 'Pushed commit to GitHub.';
                    });
                  }
                }}
                placeholder="Commit message (Ctrl+Enter)"
                className="nokey h-7 w-full rounded-[3px] border border-[#383838] bg-[#222222] px-2 text-[11.5px] text-white outline-none placeholder:text-[#6e6e6e] focus:border-[#007fd4]"
              />
              <label className="flex cursor-pointer items-center gap-1.5 text-[10.5px] text-[#9d9d9d]">
                <input
                  type="checkbox"
                  checked={includeLayout}
                  onChange={(e) => setIncludeLayout(e.target.checked)}
                  className="accent-[#0d99ff]"
                />
                <span>Include .draft-canvas.json layout</span>
              </label>
              <button
                type="submit"
                disabled={
                  Boolean(busyAction) ||
                  !commitMsg.trim() ||
                  (changes.length === 0 && !includeLayout)
                }
                className="inline-flex h-7 w-full items-center justify-center gap-1.5 rounded-[3px] bg-[#0d99ff] text-[11.5px] font-medium text-white transition hover:bg-[#0b87e3] disabled:opacity-45"
              >
                {busyAction === 'push' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowUpFromLine className="h-3.5 w-3.5" />
                )}
                Commit &amp; Push ({changes.length})
              </button>
              {lastCommitUrl && (
                <a
                  href={lastCommitUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-[10.5px] text-[#4fc1ff] hover:underline"
                >
                  <Check className="h-3 w-3 text-[#73c991]" />
                  View last commit on GitHub
                </a>
              )}
            </form>

            {/* Changes List (M / A / D) */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#858585]">
                <span>Changes</span>
                <span className="font-mono">{changes.length}</span>
              </div>
              {changes.length === 0 ? (
                <p className="py-1 text-[11px] text-[#6e6e6e]">Working tree clean.</p>
              ) : (
                <ul className="space-y-0.5">
                  {changes.map((ch) => {
                    const isOpen = expandedDiffPath === ch.path;
                    const badgeCls =
                      ch.status === 'M'
                        ? 'text-[#e2c08d]'
                        : ch.status === 'A'
                        ? 'text-[#73c991]'
                        : 'text-[#f48771]';
                    return (
                      <li key={ch.path} className="rounded-[3px] border border-transparent hover:border-[#2b2b2b]">
                        <div className="flex h-[22px] items-center gap-1 px-1 hover:bg-[#2a2d2e]">
                          <button
                            type="button"
                            onClick={() => ch.nodeId && onFocusNode(ch.nodeId)}
                            className="min-w-0 flex-1 truncate text-left font-mono text-[11px] text-[#cccccc]"
                            title={ch.path}
                          >
                            {ch.path.split('/').pop()}
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedDiffPath(isOpen ? null : ch.path)}
                            title="Toggle inline diff"
                            aria-label={`Toggle diff for ${ch.path}`}
                            className="flex h-4 w-4 items-center justify-center rounded-[2px] text-[#858585] hover:bg-[#3a3d41] hover:text-white"
                          >
                            <FileDiff className="h-3 w-3" />
                          </button>
                          <span className={`w-3 text-center font-mono text-[10.5px] font-bold ${badgeCls}`}>
                            {ch.status}
                          </span>
                        </div>
                        {isOpen && (
                          <pre className="ide-scroll max-h-32 overflow-auto border-t border-[#2b2b2b] bg-[#141414] p-1.5 font-mono text-[10px] leading-snug">
                            {buildLineDiff(ch.oldContent, ch.newContent).map((line, idx) => (
                              <div
                                key={idx}
                                className={
                                  line.type === 'add'
                                    ? 'bg-[#1a3322]/60 text-[#73c991]'
                                    : line.type === 'del'
                                    ? 'bg-[#361c1c]/60 text-[#f48771]'
                                    : 'text-[#858585]'
                                }
                              >
                                {line.type === 'add' ? '+' : line.type === 'del' ? '-' : ' '}{' '}
                                {line.text}
                              </div>
                            ))}
                          </pre>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
