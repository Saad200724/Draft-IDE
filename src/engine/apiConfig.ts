/**
 * Shared endpoint & signaling helpers so Draft works identically across:
 * - Web (relative `/api/*`, optional `VITE_SIGNALING_URL` on Vercel)
 * - Windows Desktop Electron (embedded local HTTP/WS server on 127.0.0.1:41730)
 * - Mobile Capacitor builds (absolute `VITE_API_BASE_URL` pointing to deployed backend)
 */

export interface DesktopOpenFolderResult {
  canceled: boolean;
  rootName?: string;
  rootPath?: string;
  files?: Array<{ relativePath: string; content: string }>;
  skippedCount?: number;
}

export interface DesktopSaveFileResult {
  ok: boolean;
  error?: string;
}

export interface DraftDesktopBridge {
  isDesktop?: boolean;
  platform?: string;
  versions?: {
    electron?: string;
    node?: string;
  };
  minimize?: () => void;
  toggleMaximize?: () => void;
  close?: () => void;
  isMaximized?: () => Promise<boolean>;
  onMaximizedChange?: (callback: (isMax: boolean) => void) => () => void;
  openFolder?: () => Promise<DesktopOpenFolderResult>;
  saveFile?: (payload: {
    rootPath: string;
    relativePath: string;
    content: string;
  }) => Promise<DesktopSaveFileResult>;
}

export function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
  return raw.trim().replace(/\/+$/, '');
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalized}`;
}

export function getConfiguredSignalingUrls(): string[] {
  const raw = (import.meta.env.VITE_SIGNALING_URL as string | undefined) ?? '';
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.startsWith('ws://') || entry.startsWith('wss://'));
}

export function getDesktopBridge(): DraftDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as Window & { draftDesktop?: DraftDesktopBridge }).draftDesktop;
  return bridge?.isDesktop ? bridge : null;
}

export function isElectronDesktop(): boolean {
  return Boolean(getDesktopBridge());
}

export function isLocalOrLanHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (isElectronDesktop()) return true;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  if (/^192\.168\.\d+\.\d+$/.test(host)) return true;
  if (/^10\.\d+\.\d+\.\d+$/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host)) return true;
  return false;
}
