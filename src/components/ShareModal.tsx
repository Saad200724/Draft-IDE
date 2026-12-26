import { useEffect, useId, useState } from 'react';
import { ExternalLink, Radio, Users, Wifi, X } from 'lucide-react';
import { apiUrl } from '../engine/apiConfig';
import type { PeerPresence, UserProfile } from '../types/draft';
import { CopyActionButton } from './CopyActionButton';
import { ModalDialog } from './ModalDialog';

interface ShareModalProps {
  open: boolean;
  roomId: string;
  myProfile: UserProfile;
  peers: PeerPresence[];
  signalingConnected: boolean;
  onClose: () => void;
  onSwitchRoom: (nextRoom: string) => void;
}

export function ShareModal({
  open,
  roomId,
  myProfile,
  peers,
  signalingConnected,
  onClose,
  onSwitchRoom,
}: ShareModalProps) {
  const titleId = useId();
  const roomInputId = useId();
  const inviteInputId = useId();

  const [joinInput, setJoinInput] = useState(roomId);
  const [lanOrigins, setLanOrigins] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setJoinInput(roomId);

    fetch(apiUrl('/api/network-info'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { lanOrigins?: string[] } | null) => {
        if (data && Array.isArray(data.lanOrigins)) {
          setLanOrigins(data.lanOrigins);
        }
      })
      .catch(() => {
        setLanOrigins([]);
      });
  }, [open, roomId]);

  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomId)}`;
  const primaryLanUrl =
    lanOrigins.length > 0
      ? `${lanOrigins[0]}${window.location.pathname}?room=${encodeURIComponent(roomId)}`
      : null;

  const submitRoomSwitch = () => {
    const cleaned = joinInput
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    if (!cleaned) return;
    onSwitchRoom(cleaned);
    onClose();
  };

  return (
    <ModalDialog open={open} onClose={onClose} titleId={titleId} maxWidthClass="max-w-md">
      <div className="p-4">
        <div className="mb-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h1 id={titleId} className="text-[14px] font-semibold text-white">
              Share &amp; Collaborate
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10px] font-medium ${
                signalingConnected
                  ? 'bg-[#17281c] text-[#73c991]'
                  : 'bg-[#2e2612] text-[#e2c08d]'
              }`}
            >
              <Radio className="h-2.5 w-2.5" />
              {signalingConnected ? 'Signaling Connected' : 'Local Tab Sync Active'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[#858585] hover:bg-[#333333] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Invite Link */}
        <div className="space-y-3">
          <div>
            <label htmlFor={inviteInputId} className="mb-1 block text-[11px] font-medium text-[#9d9d9d]">
              Room Invite Link
            </label>
            <div className="flex gap-1.5">
              <input
                id={inviteInputId}
                type="text"
                readOnly
                value={inviteUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="h-8 min-w-0 flex-1 rounded-[4px] border border-[#383838] bg-[#181818] px-2.5 font-mono text-[11.5px] text-[#e5e5e5] outline-none"
              />
              <CopyActionButton
                getText={() => inviteUrl}
                label="Copy"
                ariaLabel="Copy room invite link"
                className="h-8 rounded-[4px] bg-[#0d99ff] px-3 text-[11.5px] font-medium text-white hover:bg-[#0b87e3]"
              />
            </div>
            <button
              type="button"
              onClick={() => window.open(inviteUrl, '_blank')}
              className="mt-2 inline-flex h-7 w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#3c3c3c] bg-[#252526] text-[11.5px] font-medium text-[#e5e5e5] transition hover:border-[#0d99ff] hover:bg-[#2c2c2c]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#0d99ff]" />
              Open Peer Tab (Test Live Sync)
            </button>
          </div>

          {/* LAN / Same Wi-Fi URL */}
          {primaryLanUrl && (
            <div className="rounded-[4px] border border-[#2b2b2b] bg-[#181818] p-2.5">
              <div className="mb-1 flex items-center gap-1.5 text-[10.5px] font-medium text-[#9d9d9d]">
                <Wifi className="h-3 w-3 text-[#4fc1ff]" />
                Same Wi-Fi / LAN Join Link
              </div>
              <div className="flex items-center gap-1.5">
                <code className="min-w-0 flex-1 truncate rounded-[3px] bg-[#222222] px-2 py-1 font-mono text-[10.5px] text-[#9cdcfe]">
                  {primaryLanUrl}
                </code>
                <CopyActionButton
                  getText={() => primaryLanUrl}
                  iconOnly
                  ariaLabel="Copy LAN room link"
                  className="h-6 w-6 rounded-[3px] border border-[#383838] bg-[#252526] text-[#cccccc] hover:bg-[#333333] hover:text-white"
                />
              </div>
            </div>
          )}

          {/* Switch / Join Room ID */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitRoomSwitch();
            }}
            className="border-t border-[#2b2b2b] pt-3"
          >
            <label htmlFor={roomInputId} className="mb-1 block text-[11px] font-medium text-[#9d9d9d]">
              Join or Create Room Code
            </label>
            <div className="flex gap-1.5">
              <input
                id={roomInputId}
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                    submitRoomSwitch();
                  }
                }}
                placeholder="e.g. cosmo-team"
                className="h-8 min-w-0 flex-1 rounded-[4px] border border-[#383838] bg-[#181818] px-2.5 font-mono text-[12px] text-white outline-none focus:border-[#007fd4]"
              />
              <button
                type="submit"
                className="h-8 rounded-[4px] border border-[#3c3c3c] bg-[#2c2c2c] px-3 text-[11.5px] font-medium text-[#e5e5e5] hover:border-[#0078d4] hover:bg-[#0078d4] hover:text-white"
              >
                Join Room
              </button>
            </div>
          </form>

          {/* Active Collaborators */}
          <div className="border-t border-[#2b2b2b] pt-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#858585]">
              <Users className="h-3 w-3" />
              Active Collaborators ({peers.length + 1})
            </div>
            <ul className="space-y-1 text-[11.5px]">
              <li className="flex items-center gap-2 rounded-[3px] bg-[#252526] px-2.5 py-1 text-[#e5e5e5]">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: myProfile.color }} />
                <span>{myProfile.name}</span>
                <span className="ml-auto text-[10px] text-[#7a7a7a]">you</span>
              </li>
              {peers.map((peer) => (
                <li
                  key={peer.clientId}
                  className="flex items-center gap-2 rounded-[3px] bg-[#252526] px-2.5 py-1 text-[#cccccc]"
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: peer.color }} />
                  <span>{peer.name}</span>
                  <span className="ml-auto text-[10px] text-[#3fb950]">synced</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
