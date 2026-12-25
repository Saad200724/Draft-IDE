import { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import { PEER_COLORS } from '../sync/useYjsSync';
import type { PeerPresence, UserProfile } from '../types/draft';
import { ModalDialog } from './ModalDialog';

interface ProfileModalProps {
  open: boolean;
  myProfile: UserProfile;
  peers: PeerPresence[];
  onClose: () => void;
  onSaveProfile: (next: UserProfile) => void;
}

export function ProfileModal({
  open,
  myProfile,
  peers,
  onClose,
  onSaveProfile,
}: ProfileModalProps) {
  const [name, setName] = useState(myProfile.name);
  const [color, setColor] = useState(myProfile.color);
  const titleId = useId();
  const nameInputId = useId();

  useEffect(() => {
    if (open) {
      setName(myProfile.name);
      setColor(myProfile.color);
    }
  }, [open, myProfile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({ name, color });
    onClose();
  };

  return (
    <ModalDialog open={open} onClose={onClose} titleId={titleId} maxWidthClass="max-w-sm">
      <div className="p-4">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className="h-3.5 w-3.5 rounded-full"
              style={{ backgroundColor: color }}
            />
            <h1 id={titleId} className="text-[14px] font-semibold text-white">
              Collaborator Profile
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#333333] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor={nameInputId} className="mb-1 block text-[11.5px] text-[#b0b0b0]">
              Display Name
            </label>
            <input
              id={nameInputId}
              type="text"
              autoFocus
              maxLength={24}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  onSaveProfile({ name, color });
                  onClose();
                }
              }}
              className="h-8 w-full rounded-[4px] border border-[#3c3c3c] bg-[#181818] px-2.5 text-[12.5px] text-white outline-none focus:border-[#007fd4]"
            />
          </div>

          <div>
            <div className="mb-1.5 text-[11.5px] text-[#b0b0b0]">Cursor Color</div>
            <div className="flex flex-wrap gap-2">
              {PEER_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`h-6 w-6 rounded-full transition ${
                    color === swatch
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1f1f1f]'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-7 rounded-[4px] border border-[#3c3c3c] px-3 text-[11.5px] text-[#cccccc] hover:bg-[#2a2d2e]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-7 rounded-[4px] bg-[#0d99ff] px-3.5 text-[11.5px] font-medium text-white hover:bg-[#0b87e3]"
            >
              Save
            </button>
          </div>
        </form>

        <div className="mt-4 border-t border-[#2e2e2e] pt-3">
          <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-[#858585]">
            In This Room ({peers.length + 1})
          </div>
          <ul className="space-y-1 text-[12px]">
            <li className="flex items-center gap-2 rounded-[3px] bg-[#252526] px-2.5 py-1 text-[#e5e5e5]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: myProfile.color }} />
              <span>{myProfile.name}</span>
              <span className="ml-auto text-[10.5px] text-[#7a7a7a]">you</span>
            </li>
            {peers.map((peer) => (
              <li
                key={peer.clientId}
                className="flex items-center gap-2 rounded-[3px] bg-[#252526] px-2.5 py-1 text-[#cccccc]"
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: peer.color }} />
                <span>{peer.name}</span>
                <span className="ml-auto text-[10.5px] text-[#3fb950]">active</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </ModalDialog>
  );
}
