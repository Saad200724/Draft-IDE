import type { DraftNodeKind } from '../types/draft';

export function defaultExtensionForKind(kind: DraftNodeKind): string {
  switch (kind) {
    case 'python':
      return '.py';
    case 'javascript':
      return '.js';
    case 'visualizer':
      return '.view.js';
    case 'note':
      return '.md';
  }
}

export function splitFilePath(path: string): {
  folder: string | null;
  basename: string;
  segments: string[];
} {
  const normalized = path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length <= 1) {
    return {
      folder: null,
      basename: parts[0] || path,
      segments: parts.length ? parts : [path],
    };
  }
  const basename = parts[parts.length - 1];
  const folder = parts.slice(0, -1).join('/');
  return { folder, basename, segments: parts };
}

function folderColorForName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('pipeline') || lower === 'src' || lower === 'backend') return '#66bb6a';
  if (lower.includes('view') || lower === 'ui' || lower === 'charts') return '#26a69a';
  if (lower.includes('solution') || lower === 'sim' || lower === 'core') return '#42a5f5';
  if (lower.includes('doc') || lower.includes('note')) return '#ab47bc';
  return '#dcb67a';
}

interface FolderIconProps {
  name: string;
  open: boolean;
  className?: string;
}

export function FolderIcon({ name, open, className = 'h-3.5 w-3.5 shrink-0' }: FolderIconProps) {
  const fill = folderColorForName(name);
  if (open) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <path
          d="M1.5 3.2C1.5 2.65 1.95 2.2 2.5 2.2H6.1L7.5 3.8H13.2C13.75 3.8 14.2 4.25 14.2 4.8V6H2.4L1.5 12.6V3.2Z"
          fill={fill}
          opacity="0.72"
        />
        <path
          d="M2.6 6.2H14.6L13.4 13.1C13.32 13.56 12.92 13.9 12.45 13.9H1.95C1.35 13.9 0.9 13.35 1.02 12.76L2.6 6.2Z"
          fill={fill}
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
      <path
        d="M1.5 3.5C1.5 2.95 1.95 2.5 2.5 2.5H6.2L7.7 4.2H13.5C14.05 4.2 14.5 4.65 14.5 5.2V12.5C14.5 13.05 14.05 13.5 13.5 13.5H2.5C1.95 13.5 1.5 13.05 1.5 12.5V3.5Z"
        fill={fill}
      />
    </svg>
  );
}

interface FileTypeIconProps {
  kind: DraftNodeKind;
  filename?: string;
  className?: string;
}

/**
 * VS Code-inspired file icons: dual-tone blue/gold Python, blue (i) README.md,
 * yellow JS badge, teal chart view, and crisp markdown icon.
 */
export function FileTypeIcon({
  kind,
  filename,
  className = 'h-3.5 w-3.5 shrink-0',
}: FileTypeIconProps) {
  if (kind === 'python') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <path
          d="M7.9 1.5C5.2 1.5 5.4 2.7 5.4 2.7V4.2H8.1V4.7H4.2C4.2 4.7 2.2 4.5 2.2 7.2C2.2 9.9 3.9 9.8 3.9 9.8H4.9V8.5C4.9 8.5 4.8 6.8 6.6 6.8H9.5C9.5 6.8 11.1 6.8 11.1 5.2V2.8C11.1 2.8 11.3 1.5 7.9 1.5ZM6.4 2.4C6.7 2.4 6.9 2.6 6.9 2.9C6.9 3.2 6.7 3.4 6.4 3.4C6.1 3.4 5.9 3.2 5.9 2.9C5.9 2.6 6.1 2.4 6.4 2.4Z"
          fill="#387eb8"
        />
        <path
          d="M8.1 14.5C10.8 14.5 10.6 13.3 10.6 13.3V11.8H7.9V11.3H11.8C11.8 11.3 13.8 11.5 13.8 8.8C13.8 6.1 12.1 6.2 12.1 6.2H11.1V7.5C11.1 7.5 11.2 9.2 9.4 9.2H6.5C6.5 9.2 4.9 9.2 4.9 10.8V13.2C4.9 13.2 4.7 14.5 8.1 14.5ZM9.6 13.6C9.3 13.6 9.1 13.4 9.1 13.1C9.1 12.8 9.3 12.6 9.6 12.6C9.9 12.6 10.1 12.8 10.1 13.1C10.1 13.4 9.9 13.6 9.6 13.6Z"
          fill="#ffd43b"
        />
      </svg>
    );
  }

  if (kind === 'javascript') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <rect x="1.5" y="1.5" width="13" height="13" rx="2" fill="#f1e05a" />
        <text
          x="8"
          y="11.5"
          textAnchor="middle"
          fill="#181818"
          fontSize="7.4"
          fontWeight="800"
          fontFamily="ui-monospace, Consolas, monospace"
        >
          JS
        </text>
      </svg>
    );
  }

  if (kind === 'visualizer') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <rect x="2" y="8.5" width="3" height="5.5" rx="0.6" fill="#4ec9b0" />
        <rect x="6.5" y="4.5" width="3" height="9.5" rx="0.6" fill="#26a69a" />
        <rect x="11" y="2" width="3" height="12" rx="0.6" fill="#80cbc4" />
      </svg>
    );
  }

  const base = (filename ?? '').split('/').pop()?.toLowerCase() ?? '';
  if (base === 'readme.md') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="6.2" fill="#42a5f5" />
        <rect x="7.2" y="6.8" width="1.6" height="4.4" rx="0.5" fill="#181818" />
        <circle cx="8" cy="4.9" r="0.95" fill="#181818" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
      <rect x="1.5" y="3" width="13" height="10" rx="1.5" stroke="#42a5f5" strokeWidth="1.2" />
      <path
        d="M4 10.2V5.8L6 8L8 5.8V10.2M11 5.8V10.2M11 10.2L9.5 8.7M11 10.2L12.5 8.7"
        stroke="#90caf9"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
