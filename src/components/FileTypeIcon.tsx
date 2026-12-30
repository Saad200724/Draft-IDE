import type { DraftNodeKind } from '../types/draft';

export interface LanguageMeta {
  kind: DraftNodeKind;
  label: string;
  shortTag: string;
  runtimeLabel: string;
  defaultFolder: string;
  baseName: string;
  extension: string;
  starterCode: string;
}

export const LANGUAGE_META: LanguageMeta[] = [
  {
    kind: 'python',
    label: 'Python',
    shortTag: 'PY',
    runtimeLabel: 'Python 3.12',
    defaultFolder: 'pipelines',
    baseName: 'script',
    extension: '.py',
    starterCode: `# Python (Pyodide WASM)\nprint("Ready")\nresult = {"input": input_data}`,
  },
  {
    kind: 'javascript',
    label: 'JavaScript',
    shortTag: 'JS',
    runtimeLabel: 'Worker JS',
    defaultFolder: 'pipelines',
    baseName: 'module',
    extension: '.js',
    starterCode: `// JavaScript (Web Worker)\nconsole.log("input:", input);\nreturn { ok: true, input };`,
  },
  {
    kind: 'html',
    label: 'HTML',
    shortTag: 'HTML',
    runtimeLabel: 'HTML5',
    defaultFolder: 'web',
    baseName: 'index',
    extension: '.html',
    starterCode: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Draft Web App</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <main class="card">
    <h1>Hello from Draft</h1>
    <p>Edit HTML, CSS, or JS frames to update this live preview.</p>
    <button id="btn" type="button">Click me</button>
  </main>
  <script src="app.js"></script>
</body>
</html>`,
  },
  {
    kind: 'css',
    label: 'CSS',
    shortTag: 'CSS',
    runtimeLabel: 'CSS3',
    defaultFolder: 'web',
    baseName: 'styles',
    extension: '.css',
    starterCode: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, -apple-system, sans-serif;
  background: #0f172a;
  color: #f8fafc;
}
.card {
  max-width: 420px;
  padding: 24px;
  border-radius: 12px;
  background: #1e293b;
  border: 1px solid #334155;
}
button {
  margin-top: 12px;
  padding: 8px 14px;
  border: none;
  border-radius: 8px;
  background: #0d99ff;
  color: white;
  font-weight: 600;
  cursor: pointer;
}`,
  },
  {
    kind: 'cpp',
    label: 'C++',
    shortTag: 'C++',
    runtimeLabel: 'C++ (GCC 13)',
    defaultFolder: 'systems',
    baseName: 'main',
    extension: '.cpp',
    starterCode: `#include <iostream>
#include <vector>
#include <numeric>

int main() {
    std::vector<int> scores = {88, 92, 95, 84, 91};
    double avg = std::accumulate(scores.begin(), scores.end(), 0.0) / scores.size();
    std::cout << "Count: " << scores.size() << " | Average: " << avg << std::endl;
    return 0;
}`,
  },
  {
    kind: 'c',
    label: 'C',
    shortTag: 'C',
    runtimeLabel: 'C (GCC 13)',
    defaultFolder: 'systems',
    baseName: 'program',
    extension: '.c',
    starterCode: `#include <stdio.h>

int main(void) {
    int sum = 0;
    for (int i = 1; i <= 10; i++) {
        sum += i;
    }
    printf("Sum 1..10 = %d\\n", sum);
    return 0;
}`,
  },
  {
    kind: 'csharp',
    label: 'C#',
    shortTag: 'C#',
    runtimeLabel: 'C# (Mono 6)',
    defaultFolder: 'systems',
    baseName: 'Program',
    extension: '.cs',
    starterCode: `using System;

public class Program {
    public static void Main() {
        int[] values = { 10, 20, 30, 40 };
        int total = 0;
        foreach (var v in values) total += v;
        Console.WriteLine($"Total from C#: {total}");
    }
}`,
  },
  {
    kind: 'java',
    label: 'Java',
    shortTag: 'Java',
    runtimeLabel: 'Java 21',
    defaultFolder: 'systems',
    baseName: 'Main',
    extension: '.java',
    starterCode: `public class Main {
    public static void main(String[] args) {
        String message = "Hello from Java inside Draft!";
        System.out.println(message);
    }
}`,
  },
  {
    kind: 'visualizer',
    label: 'View',
    shortTag: 'VIS',
    runtimeLabel: 'View',
    defaultFolder: 'views',
    baseName: 'chart',
    extension: '.view.js',
    starterCode: `// Return __visual: 'bar' | 'plot' | 'table'
return {
  __visual: 'bar',
  title: 'Metrics',
  bars: [
    { label: 'Q1', value: 72 },
    { label: 'Q2', value: 88 },
    { label: 'Q3', value: 94 },
  ],
};`,
  },
  {
    kind: 'note',
    label: 'Note',
    shortTag: 'MD',
    runtimeLabel: 'Markdown',
    defaultFolder: '',
    baseName: 'NOTES',
    extension: '.md',
    starterCode: `# Notes\n- Double-click to edit markdown\n- Use \`inline code\` and **bold**`,
  },
];

export const LANGUAGE_META_MAP: Record<DraftNodeKind, LanguageMeta> = LANGUAGE_META.reduce(
  (acc, item) => {
    acc[item.kind] = item;
    return acc;
  },
  {} as Record<DraftNodeKind, LanguageMeta>
);

export function defaultExtensionForKind(kind: DraftNodeKind): string {
  return LANGUAGE_META_MAP[kind]?.extension ?? '.js';
}

export function getRuntimeLabel(kind: DraftNodeKind): string {
  return LANGUAGE_META_MAP[kind]?.runtimeLabel ?? 'Runtime';
}

export function isCompiledKind(kind: DraftNodeKind): kind is 'c' | 'cpp' | 'csharp' | 'java' {
  return kind === 'c' || kind === 'cpp' || kind === 'csharp' || kind === 'java';
}

export function inferKindFromPath(path: string): DraftNodeKind {
  const lower = path.toLowerCase();
  if (lower.endsWith('.view.js')) return 'visualizer';
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'html';
  if (lower.endsWith('.css')) return 'css';
  if (
    lower.endsWith('.cpp') ||
    lower.endsWith('.cc') ||
    lower.endsWith('.cxx') ||
    lower.endsWith('.hpp')
  ) {
    return 'cpp';
  }
  if (lower.endsWith('.c') || lower.endsWith('.h')) return 'c';
  if (lower.endsWith('.cs')) return 'csharp';
  if (lower.endsWith('.java')) return 'java';
  if (lower.endsWith('.md') || lower.endsWith('.markdown') || lower.endsWith('.txt')) return 'note';
  return 'javascript';
}

export function getMonacoLanguage(kind: DraftNodeKind, path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'typescript';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.xml') || lower.endsWith('.svg')) return 'xml';
  if (lower.endsWith('.yml') || lower.endsWith('.yaml')) return 'yaml';
  if (lower.endsWith('.sh')) return 'shell';
  if (lower.endsWith('.kt') || lower.endsWith('.kts')) return 'kotlin';
  if (lower.endsWith('.gradle')) return 'groovy';
  if (lower.endsWith('.properties') || lower.endsWith('.toml')) return 'ini';

  switch (kind) {
    case 'python':
      return 'python';
    case 'html':
      return 'html';
    case 'css':
      return 'css';
    case 'cpp':
      return 'cpp';
    case 'c':
      return 'c';
    case 'csharp':
      return 'csharp';
    case 'java':
      return 'java';
    case 'note':
      return 'markdown';
    case 'javascript':
    case 'visualizer':
    default:
      return 'javascript';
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
  if (lower.includes('web') || lower === 'public' || lower === 'client') return '#e3795b';
  if (lower.includes('system') || lower.includes('cpp') || lower.includes('java')) return '#519aba';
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

export function FileTypeIcon({
  kind,
  filename,
  className = 'h-3.5 w-3.5 shrink-0',
}: FileTypeIconProps) {
  const lowerName = (filename ?? '').split('/').pop()?.toLowerCase() ?? '';

  if (lowerName.endsWith('.xml') || lowerName.endsWith('.svg')) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <path
          d="M5.2 4.3L1.9 8L5.2 11.7M10.8 4.3L14.1 8L10.8 11.7M9.2 3L6.8 13"
          stroke="#e37933"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (lowerName.endsWith('.kt') || lowerName.endsWith('.kts')) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <path d="M2.5 2.5H13.5L8 8L13.5 13.5H2.5V2.5Z" fill="#a97bff" />
      </svg>
    );
  }

  if (lowerName.endsWith('.gradle') || lowerName.endsWith('.properties')) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="2.2" stroke="#6ea8b8" strokeWidth="1.3" />
        <path
          d="M8 2.2V4M8 12V13.8M2.2 8H4M12 8H13.8M3.9 3.9L5.2 5.2M10.8 10.8L12.1 12.1M12.1 3.9L10.8 5.2M5.2 10.8L3.9 12.1"
          stroke="#6ea8b8"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (lowerName.endsWith('.json')) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <path
          d="M6 3C4.8 3 4.5 3.8 4.5 4.8V6.4C4.5 7.2 4 7.7 3.2 8C4 8.3 4.5 8.8 4.5 9.6V11.2C4.5 12.2 4.8 13 6 13M10 3C11.2 3 11.5 3.8 11.5 4.8V6.4C11.5 7.2 12 7.7 12.8 8C12 8.3 11.5 8.8 11.5 9.6V11.2C11.5 12.2 11.2 13 10 13"
          stroke="#cbcb41"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (lowerName.endsWith('.ts') || lowerName.endsWith('.tsx')) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <rect x="1.5" y="1.5" width="13" height="13" rx="2" fill="#3178c6" />
        <text
          x="8"
          y="11.4"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="7.4"
          fontWeight="800"
          fontFamily="ui-monospace, Consolas, monospace"
        >
          TS
        </text>
      </svg>
    );
  }

  if (lowerName.endsWith('.yml') || lowerName.endsWith('.yaml') || lowerName.endsWith('.toml')) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <path
          d="M3.5 4.5H12.5M3.5 8H10.5M3.5 11.5H12.5"
          stroke="#cc6b73"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (lowerName.endsWith('.sh') || lowerName.endsWith('.bat')) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <rect x="1.5" y="2.5" width="13" height="11" rx="1.6" stroke="#89e051" strokeWidth="1.2" />
        <path d="M4.5 6L7 8L4.5 10M8.2 10H11.5" stroke="#89e051" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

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

  if (kind === 'html') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <path
          d="M5.5 4.5L2 8L5.5 11.5M10.5 4.5L14 8L10.5 11.5M9 3.5L7 12.5"
          stroke="#e34f26"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === 'css') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <path
          d="M6.2 2.5L4.8 13.5M11.2 2.5L9.8 13.5M3 6H13.5M2.5 10H13"
          stroke="#42a5f5"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === 'cpp') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <rect x="1.2" y="2" width="13.6" height="12" rx="2" fill="#519aba" />
        <text
          x="8"
          y="10.7"
          textAnchor="middle"
          fill="#141414"
          fontSize="6.7"
          fontWeight="800"
          fontFamily="ui-monospace, Consolas, monospace"
        >
          C+
        </text>
      </svg>
    );
  }

  if (kind === 'c') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <rect x="1.5" y="1.5" width="13" height="13" rx="2" fill="#5c9ce6" />
        <text
          x="8"
          y="11.3"
          textAnchor="middle"
          fill="#141414"
          fontSize="8.2"
          fontWeight="800"
          fontFamily="ui-monospace, Consolas, monospace"
        >
          C
        </text>
      </svg>
    );
  }

  if (kind === 'csharp') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <rect x="1.2" y="2" width="13.6" height="12" rx="2" fill="#9b6ad6" />
        <text
          x="8"
          y="10.7"
          textAnchor="middle"
          fill="#141414"
          fontSize="6.6"
          fontWeight="800"
          fontFamily="ui-monospace, Consolas, monospace"
        >
          C#
        </text>
      </svg>
    );
  }

  if (kind === 'java') {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
        <rect x="1.2" y="2" width="13.6" height="12" rx="2" fill="#f89820" />
        <text
          x="8"
          y="10.7"
          textAnchor="middle"
          fill="#141414"
          fontSize="6.7"
          fontWeight="800"
          fontFamily="ui-monospace, Consolas, monospace"
        >
          Jv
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
