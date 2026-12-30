import type { Edge, Node } from '@xyflow/react';
import { splitFilePath } from '../components/FileTypeIcon';
import type { DraftNodeData } from '../types/draft';

export function hasWebProjectFiles(nodes: Node<DraftNodeData>[]): boolean {
  return nodes.some((n) => n.data.kind === 'html' || n.data.kind === 'css');
}

export interface WebPreviewBundle {
  srcDoc: string;
  entryTitle: string;
  htmlCount: number;
  cssCount: number;
  jsCount: number;
}

const CONSOLE_BRIDGE_SCRIPT = `<script>
(function() {
  function serialize(arg) {
    if (typeof arg === 'string') return arg;
    try { return JSON.stringify(arg); } catch (e) { return String(arg); }
  }
  ['log', 'warn', 'error'].forEach(function(level) {
    var orig = console[level];
    console[level] = function() {
      var args = Array.prototype.slice.call(arguments).map(serialize);
      try {
        window.parent.postMessage({ source: 'draft-webview', level: level, args: args }, '*');
      } catch (e) {}
      if (orig) orig.apply(console, arguments);
    };
  });
  window.addEventListener('error', function(e) {
    try {
      window.parent.postMessage({ source: 'draft-webview', level: 'error', args: [e.message || 'Runtime error'] }, '*');
    } catch (err) {}
  });
})();
</script>`;

function normalizeBasename(path: string): string {
  return splitFilePath(path).basename.toLowerCase();
}

export function buildWebPreviewDocument(
  nodes: Node<DraftNodeData>[],
  edges: Edge[],
  preferredHtmlId?: string | null
): WebPreviewBundle {
  const htmlNodes = nodes.filter((n) => n.data.kind === 'html');
  const cssNodes = nodes.filter((n) => n.data.kind === 'css');
  const jsNodes = nodes.filter((n) => n.data.kind === 'javascript');

  const entryNode =
    (preferredHtmlId ? htmlNodes.find((n) => n.id === preferredHtmlId) : undefined) ??
    htmlNodes.find((n) => normalizeBasename(n.data.title) === 'index.html') ??
    htmlNodes[0] ??
    null;

  const entryFolder = entryNode ? splitFilePath(entryNode.data.title).folder : null;

  // Prefer files wired to the entry HTML or in the same folder
  const wiredToEntry = new Set(
    entryNode
      ? edges
          .filter((e) => e.target === entryNode.id || e.source === entryNode.id)
          .flatMap((e) => [e.source, e.target])
      : []
  );

  const pickOrdered = (list: Node<DraftNodeData>[]) => {
    const prioritized = list.filter(
      (n) => wiredToEntry.has(n.id) || (entryFolder !== null && splitFilePath(n.data.title).folder === entryFolder)
    );
    const rest = list.filter((n) => !prioritized.includes(n));
    return [...prioritized, ...rest];
  };

  const activeCss = pickOrdered(cssNodes);
  const activeJs = entryNode
    ? jsNodes.filter((n) => {
        const base = normalizeBasename(n.data.title);
        if (
          base.includes('.config.') ||
          base.endsWith('.min.js') ||
          /\bmodule\.exports\b|\bexports\.\w+\s*=/.test(n.data.code)
        ) {
          return false;
        }
        return (
          wiredToEntry.has(n.id) ||
          (entryFolder !== null && splitFilePath(n.data.title).folder === entryFolder) ||
          splitFilePath(n.data.title).folder === 'web'
        );
      })
    : [];

  const cssNames = new Set(activeCss.map((n) => normalizeBasename(n.data.title)));
  const jsNames = new Set(activeJs.map((n) => normalizeBasename(n.data.title)));

  let htmlSource =
    entryNode?.data.code ||
    `<!doctype html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Draft Preview</title></head>
<body>
  <div style="font-family:system-ui,sans-serif;padding:24px;color:#334155;">
    <h2 style="margin:0 0 8px;">No HTML entry file yet</h2>
    <p style="margin:0;font-size:14px;">Add an <code>index.html</code> frame from the canvas toolbar or load the <strong>Interactive Web App</strong> template.</p>
  </div>
</body>
</html>`;

  // Strip local <link rel="stylesheet" href="..."> and <script src="..."> that we inline
  htmlSource = htmlSource.replace(
    /<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi,
    (match, href: string) => {
      const base = normalizeBasename(href.split('?')[0]);
      if (cssNames.has(base)) return '';
      return match;
    }
  );
  htmlSource = htmlSource.replace(
    /<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi,
    (match, src: string) => {
      const base = normalizeBasename(src.split('?')[0]);
      if (jsNames.has(base)) return '';
      return match;
    }
  );

  const styleTags = activeCss
    .map(
      (n) =>
        `<style data-draft-file="${n.data.title.replace(/"/g, '&quot;')}">\n${n.data.code}\n</style>`
    )
    .join('\n');

  const scriptTags = activeJs
    .map(
      (n) =>
        `<script data-draft-file="${n.data.title.replace(/"/g, '&quot;')}">\n${n.data.code.replace(
          /<\/script>/gi,
          '<\\/script>'
        )}\n</script>`
    )
    .join('\n');

  // Inject bridge + CSS into <head> and JS before </body>
  if (/<head[^>]*>/i.test(htmlSource)) {
    htmlSource = htmlSource.replace(/<head[^>]*>/i, (m) => `${m}\n${CONSOLE_BRIDGE_SCRIPT}`);
  } else {
    htmlSource = `${CONSOLE_BRIDGE_SCRIPT}\n${htmlSource}`;
  }

  if (styleTags) {
    if (/<\/head>/i.test(htmlSource)) {
      htmlSource = htmlSource.replace(/<\/head>/i, `${styleTags}\n</head>`);
    } else {
      htmlSource = `${styleTags}\n${htmlSource}`;
    }
  }

  if (scriptTags) {
    if (/<\/body>/i.test(htmlSource)) {
      htmlSource = htmlSource.replace(/<\/body>/i, `${scriptTags}\n</body>`);
    } else {
      htmlSource = `${htmlSource}\n${scriptTags}`;
    }
  }

  return {
    srcDoc: htmlSource,
    entryTitle: entryNode ? entryNode.data.title : 'preview.html',
    htmlCount: htmlNodes.length,
    cssCount: activeCss.length,
    jsCount: activeJs.length,
  };
}
