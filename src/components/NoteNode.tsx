import { memo, useState, type ReactNode } from 'react';
import { type NodeProps } from '@xyflow/react';
import { CopyPlus, Eye, Pencil, X } from 'lucide-react';
import { FileTypeIcon, splitFilePath } from './FileTypeIcon';
import type { DraftNodeData } from '../types/draft';

export interface NoteCallbacks {
  onCodeChange: (id: string, code: string) => void;
  onTitleChange: (id: string, title: string) => void;
  onCloseNode: (id: string) => void;
  onDeleteNode?: (id: string) => void;
  onDuplicateNode: (id: string) => void;
}

type NoteNodeProps = NodeProps & {
  data: DraftNodeData & { callbacks?: NoteCallbacks };
};

function renderInlineMarkdown(line: string): ReactNode[] {
  const parts = line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-[3px] border border-[#383838] bg-[#2a2a2a] px-1 py-0.2 font-mono text-[11px] text-[#9cdcfe]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function SimpleNotePreview({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1 text-[12px] leading-[1.55] text-[#d4d4d4]">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1.5" />;
        if (line.startsWith('# ')) {
          return (
            <div key={idx} className="text-[13px] font-semibold text-white">
              {renderInlineMarkdown(line.slice(2))}
            </div>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <div key={idx} className="text-[12px] font-semibold text-[#e5e5e5]">
              {renderInlineMarkdown(line.slice(3))}
            </div>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#0d99ff]" />
              <span>{renderInlineMarkdown(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(rawLine)}</p>;
      })}
    </div>
  );
}

export const NoteNode = memo(function NoteNode({ id, data, selected }: NoteNodeProps) {
  const callbacks = data.callbacks;
  const [preview, setPreview] = useState(true);
  const [editingTitle, setEditingTitle] = useState(false);
  const { basename } = splitFilePath(data.title);

  return (
    <div className="relative w-[420px]">
      {/* External Figma Frame Label */}
      <div className="pointer-events-none absolute -top-5 left-0 right-0 flex select-none items-center justify-between text-[11px]">
        <span
          className={`truncate ${
            selected ? 'font-medium text-[#0d99ff]' : 'text-[#7a7a7a]'
          }`}
        >
          {basename}
        </span>
        <span className="font-mono text-[10px] text-[#5e5e5e]">Markdown</span>
      </div>

      {/* Frame Box */}
      <div
        className={`relative rounded-[4px] bg-[#1e1e1e] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors ${
          selected
            ? 'border-[1.5px] border-[#0d99ff]'
            : 'border border-[#303030] hover:border-[#454545]'
        }`}
      >
        {selected && (
          <>
            <span className="pointer-events-none absolute -left-[3.5px] -top-[3.5px] z-10 h-1.5 w-1.5 border border-[#0d99ff] bg-white" />
            <span className="pointer-events-none absolute -right-[3.5px] -top-[3.5px] z-10 h-1.5 w-1.5 border border-[#0d99ff] bg-white" />
            <span className="pointer-events-none absolute -bottom-[3.5px] -left-[3.5px] z-10 h-1.5 w-1.5 border border-[#0d99ff] bg-white" />
            <span className="pointer-events-none absolute -bottom-[3.5px] -right-[3.5px] z-10 h-1.5 w-1.5 border border-[#0d99ff] bg-white" />
          </>
        )}

        {/* VS Code 30px Tab Strip */}
        <div className="flex h-[30px] items-center justify-between border-b border-[#2b2b2b] bg-[#252526] pr-1">
          <div className="flex h-full min-w-0 max-w-[230px] items-center gap-1.5 border-r border-r-[#2b2b2b] border-t-2 border-t-[#0d99ff] bg-[#1e1e1e] px-2.5">
            <FileTypeIcon kind="note" filename={data.title} className="h-3.5 w-3.5 shrink-0" />
            <input
              type="text"
              value={editingTitle ? data.title : basename}
              onFocus={() => setEditingTitle(true)}
              onBlur={() => setEditingTitle(false)}
              onChange={(e) => callbacks?.onTitleChange(id, e.target.value)}
              className="nodrag nokey min-w-0 flex-1 truncate bg-transparent font-mono text-[11.5px] text-[#e5e5e5] outline-none focus:text-white"
              aria-label="Note filename"
              title={data.title}
            />
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => setPreview((prev) => !prev)}
              title={preview ? 'Edit Markdown' : 'Preview Markdown'}
              aria-label={preview ? 'Edit Markdown' : 'Preview Markdown'}
              className="nodrag flex h-[22px] w-[22px] items-center justify-center rounded-[3px] text-[#8c8c8c] transition hover:bg-[#333333] hover:text-[#e5e5e5]"
            >
              {preview ? <Pencil className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={() => callbacks?.onDuplicateNode(id)}
              title="Duplicate"
              aria-label={`Duplicate ${data.title}`}
              className="nodrag flex h-[22px] w-[22px] items-center justify-center rounded-[3px] text-[#8c8c8c] transition hover:bg-[#333333] hover:text-[#e5e5e5]"
            >
              <CopyPlus className="h-3 w-3" />
            </button>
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

        {preview ? (
          <div
            className="nodrag nowheel min-h-[104px] cursor-text p-3.5"
            onDoubleClick={() => setPreview(false)}
            title="Double-click to edit"
          >
            <SimpleNotePreview text={data.code} />
          </div>
        ) : (
          <textarea
            value={data.code}
            onChange={(e) => callbacks?.onCodeChange(id, e.target.value)}
            rows={5}
            placeholder="Write markdown notes..."
            className="nodrag nowheel nokey ide-scroll w-full resize-y rounded-b-[4px] bg-[#1e1e1e] p-3 font-mono text-[11.5px] leading-relaxed text-[#d4d4d4] outline-none placeholder:text-[#6e6e6e]"
          />
        )}
      </div>
    </div>
  );
});
