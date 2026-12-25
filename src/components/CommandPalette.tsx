import { useEffect, useId, useMemo, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

export interface PaletteCommand {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  keywords?: string;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  commands: PaletteCommand[];
  onClose: () => void;
}

export function CommandPalette({ open, commands, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const titleId = useId();
  const inputId = useId();

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.keywords ?? '').toLowerCase().includes(q)
    );
  }, [commands, query]);

  const clampedIndex = filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);

  const execute = (cmd: PaletteCommand | undefined) => {
    if (!cmd) return;
    onClose();
    cmd.action();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      maxWidthClass="max-w-[560px]"
      className="mt-[42px] overflow-hidden bg-[#252526]"
    >
      <div className="flex flex-col bg-[#252526]">
        <h1 id={titleId} className="sr-only">
          Command Center
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            execute(filtered[clampedIndex]);
          }}
          className="flex items-center gap-2 border-b border-[#333333] p-2"
        >
          <div className="flex flex-1 items-center gap-2 rounded-[3px] border border-[#007fd4] bg-[#1e1e1e] px-2 py-1">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#858585]" aria-hidden="true" />
            <label htmlFor={inputId} className="sr-only">
              Search commands and files
            </label>
            <input
              id={inputId}
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActiveIndex((prev) =>
                    filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
                  );
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  execute(filtered[clampedIndex]);
                }
              }}
              placeholder="Type a command, template, or filename..."
              className="min-w-0 flex-1 bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#7a7a7a]"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Command Center"
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#333333] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </form>

        <div className="ide-scroll max-h-[340px] overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <p className="px-3 py-5 text-center text-[12px] text-[#7a7a7a]">
              No matching commands for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul role="listbox" aria-label="Available commands">
              {filtered.map((cmd, idx) => {
                const active = idx === clampedIndex;
                return (
                  <li key={cmd.id} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => execute(cmd)}
                      className={`flex h-7 w-full items-center justify-between gap-3 rounded-[3px] px-2.5 text-left text-[12px] ${
                        active ? 'bg-[#04395e] text-white' : 'text-[#cccccc] hover:bg-[#2a2d2e]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="shrink-0 rounded-[2px] bg-[#333333] px-1.5 py-0.2 text-[10px] text-[#bbbbbb]">
                          {cmd.category}
                        </span>
                        <span className="truncate">{cmd.label}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {cmd.shortcut && (
                          <kbd className="font-mono text-[10px] text-[#9d9d9d]">
                            {cmd.shortcut}
                          </kbd>
                        )}
                        {active && <CornerDownLeft className="h-3 w-3 text-[#cccccc]" />}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
