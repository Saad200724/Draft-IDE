import { useId, useState } from 'react';
import { Check, X } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface ProModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProModal({ open, onClose }: ProModalProps) {
  const titleId = useId();
  const [joined, setJoined] = useState(false);

  return (
    <ModalDialog open={open} onClose={onClose} titleId={titleId} maxWidthClass="max-w-xl">
      <div className="relative p-5">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#333333] hover:text-white"
          aria-label="Close plans dialog"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div className="mb-4">
          <h1 id={titleId} className="text-[15px] font-semibold text-white">
            Draft Plans
          </h1>
          <p className="mt-0.5 text-[12px] text-[#9d9d9d]">
            Free forever for students and study groups. Classroom management for schools and tutors.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-[5px] border border-[#333333] bg-[#252526] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[13px] font-medium text-white">Student</span>
              <span className="rounded-[3px] bg-[#1a3322] px-1.5 py-0.5 text-[10px] font-medium text-[#73c991]">
                Current
              </span>
            </div>
            <div className="mb-3 text-xl font-semibold tabular-nums text-white">
              $0 <span className="text-[11px] font-normal text-[#858585]">/ month</span>
            </div>
            <ul className="space-y-2 text-[11.5px] text-[#b8b8b8]">
              {[
                'Spatial canvas & Monaco Focus Editor',
                'Python WASM (micropip) & Worker JS',
                'Bar charts, line plots & table views',
                'P2P cursors & IndexedDB offline sync',
                '.draft.json workspace import / export',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#73c991]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col rounded-[5px] border border-[#0d99ff]/60 bg-[#252526] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[13px] font-medium text-white">Classroom Pro</span>
              <span className="rounded-[3px] bg-[#04395e] px-1.5 py-0.5 text-[10px] font-medium text-[#4fc1ff]">
                Schools
              </span>
            </div>
            <div className="mb-3 text-xl font-semibold tabular-nums text-white">
              $12 <span className="text-[11px] font-normal text-[#858585]">/ classroom / mo</span>
            </div>
            <ul className="mb-4 flex-1 space-y-2 text-[11.5px] text-[#cccccc]">
              {[
                'Live Teacher View for 30+ student boards',
                'Cloud snapshots & version history replay',
                'Guided AI hints inside code frames',
                'Assignment submission & rubric grading',
                'Private school room domains',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0d99ff]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            {joined ? (
              <div
                role="status"
                className="flex h-8 items-center justify-center gap-1.5 rounded-[4px] border border-[#2c4f35] bg-[#17281c] text-[11.5px] font-medium text-[#73c991]"
              >
                <Check className="h-3.5 w-3.5" /> Added to Waitlist
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setJoined(true)}
                className="h-8 w-full rounded-[4px] bg-[#0d99ff] text-[12px] font-medium text-white transition hover:bg-[#0b87e3]"
              >
                Request Classroom Access
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
