import { HardDrive, Users, Wifi, WifiOff } from 'lucide-react';
import type { PeerPresence, PyodideState, UserProfile } from '../types/draft';

interface StatusBarProps {
  roomId: string;
  isOnline: boolean;
  localSynced: boolean;
  myProfile: UserProfile;
  peers: PeerPresence[];
  pyodideState: PyodideState;
  nodeCount: number;
  edgeCount: number;
  cursorCoords: { x: number; y: number } | null;
  onWarmupPython: () => void;
  onOpenProfile: () => void;
  onOpenPalette: () => void;
}

export function StatusBar({
  roomId,
  isOnline,
  localSynced,
  myProfile,
  peers,
  pyodideState,
  nodeCount,
  edgeCount,
  cursorCoords,
  onWarmupPython,
  onOpenProfile,
  onOpenPalette,
}: StatusBarProps) {
  return (
    <footer className="z-20 flex h-[22px] shrink-0 items-center justify-between border-t border-[#2b2b2b] bg-[#181818] pr-2.5 text-[11px] text-[#cccccc]">
      <div className="flex h-full items-center gap-3 overflow-hidden">
        {/* Flush vscode.dev Remote Segment */}
        <span
          className={`inline-flex h-full items-center gap-1.5 px-2.5 font-medium text-white ${
            isOnline ? 'bg-[#0078d4]' : 'bg-[#6c5100]'
          }`}
        >
          {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          <span className="font-mono text-[10.5px]">
            {isOnline ? `P2P · ${roomId}` : `Offline · ${roomId}`}
          </span>
        </span>

        <span className="hidden items-center gap-1 text-[#9d9d9d] sm:inline-flex">
          <HardDrive className="h-3 w-3" />
          {localSynced ? 'IndexedDB' : 'Syncing...'}
        </span>

        <button
          type="button"
          onClick={onOpenProfile}
          className="inline-flex h-full items-center gap-1.5 px-1.5 text-[#cccccc] hover:bg-[#2a2d2e]"
          title="Edit collaborator profile"
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: myProfile.color }}
          />
          <span>{myProfile.name}</span>
          <Users className="h-3 w-3 text-[#858585]" />
          <span className="tabular-nums">{peers.length + 1}</span>
        </button>

        <span className="hidden font-mono text-[10.5px] text-[#858585] lg:inline">
          {nodeCount} frames · {edgeCount} wires
        </span>
      </div>

      <div className="flex h-full items-center gap-2.5 text-[10.5px] text-[#9d9d9d]">
        {cursorCoords && (
          <span className="hidden font-mono tabular-nums text-[#7a7a7a] xl:inline">
            X {Math.round(cursorCoords.x)}, Y {Math.round(cursorCoords.y)}
          </span>
        )}

        <button
          type="button"
          onClick={onWarmupPython}
          className="inline-flex h-full items-center gap-1.5 px-1.5 hover:bg-[#2a2d2e] hover:text-white"
          title="Click to preload Pyodide Python WASM runtime"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              pyodideState === 'ready'
                ? 'bg-[#3fb950]'
                : pyodideState === 'loading'
                ? 'bg-[#cca700] animate-pulse'
                : pyodideState === 'error'
                ? 'bg-[#f85149]'
                : 'bg-[#6e6e6e]'
            }`}
          />
          <span>Python 3.12 ({pyodideState})</span>
        </button>

        <span className="hidden text-[#7a7a7a] md:inline">UTF-8</span>

        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden h-full px-1.5 font-mono text-[#9d9d9d] hover:bg-[#2a2d2e] hover:text-white sm:inline"
        >
          Ctrl+K
        </button>
      </div>
    </footer>
  );
}
