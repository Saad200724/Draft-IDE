import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, app, shell } from 'electron';
import { createCiprMiddleware } from '../server/ciprAgent.mjs';
import { createCompilerMiddleware } from '../server/compilerProxy.mjs';
import { attachYjsSignaling, getLanOriginUrls } from '../server/yjsSignaling.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PORT = 41730;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
};

function readDotEnvKey(filePath) {
  try {
    if (!fs.existsSync(filePath)) return undefined;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const match = /^(GEMINI_API_KEY|GOOGLE_API_KEY)\s*=\s*(.+)$/.exec(trimmed);
      if (match) {
        return match[2].trim().replace(/^["']|["']$/g, '');
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function getGeminiApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (process.env.GOOGLE_API_KEY) return process.env.GOOGLE_API_KEY;
  try {
    const userDataDir = app.getPath('userData');
    return (
      readDotEnvKey(path.join(userDataDir, '.env.local')) ||
      readDotEnvKey(path.join(userDataDir, '.env'))
    );
  } catch {
    return undefined;
  }
}

function sendStaticFile(distDir, reqPath, res) {
  const safePath = path.normalize(decodeURIComponent(reqPath)).replace(/^(\.\.(\/|\\|$))+/, '');
  let target = path.join(distDir, safePath === '/' || safePath === '\\' ? 'index.html' : safePath);

  if (!target.startsWith(distDir)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(distDir, 'index.html');
  }

  const ext = path.extname(target).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  fs.createReadStream(target).pipe(res);
}

function startEmbeddedServer(distDir) {
  const ciprMiddleware = createCiprMiddleware(getGeminiApiKey);
  const compilerMiddleware = createCompilerMiddleware();
  let boundPort = DEFAULT_PORT;

  const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    const [pathname, query = ''] = rawUrl.split('?');

    if (pathname === '/api/network-info' && req.method === 'GET') {
      res.statusCode = 200;
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ lanOrigins: getLanOriginUrls(boundPort) }));
      return;
    }

    if (pathname === '/api/agent' || pathname === '/api/agent/status') {
      req.url = pathname.endsWith('/status') ? '/status' : query ? `/?${query}` : '/';
      void ciprMiddleware(req, res);
      return;
    }

    if (pathname === '/api/compile') {
      void compilerMiddleware(req, res);
      return;
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      sendStaticFile(distDir, pathname, res);
      return;
    }

    res.statusCode = 404;
    res.end('Not Found');
  });

  attachYjsSignaling(server, '/yjs-signaling');

  return new Promise((resolve, reject) => {
    const listen = (port, allowFallback) => {
      const onError = (err) => {
        if (allowFallback && err && err.code === 'EADDRINUSE') {
          server.off('error', onError);
          listen(0, false);
          return;
        }
        reject(err);
      };
      server.once('error', onError);
      server.listen(port, '0.0.0.0', () => {
        server.off('error', onError);
        const addr = server.address();
        boundPort = typeof addr === 'object' && addr ? addr.port : port;
        resolve({ server, port: boundPort });
      });
    };
    listen(DEFAULT_PORT, true);
  });
}

let embeddedServer = null;
let serverPort = DEFAULT_PORT;

function createMainWindow() {
  const iconPath = path.join(app.getAppPath(), 'build', 'icon.ico');
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    title: 'Draft IDE',
    backgroundColor: '#141414',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const localOrigin = `http://127.0.0.1:${serverPort}`;
  const altLocalOrigin = `http://localhost:${serverPort}`;

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(localOrigin) || url.startsWith(altLocalOrigin) || url.startsWith('blob:')) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 1200,
          height: 780,
          backgroundColor: '#141414',
          autoHideMenuBar: true,
          icon: fs.existsSync(iconPath) ? iconPath : undefined,
          webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  void win.loadURL(localOrigin);
}

app.whenReady().then(async () => {
  const distDir = path.join(app.getAppPath(), 'dist');
  const started = await startEmbeddedServer(distDir);
  embeddedServer = started.server;
  serverPort = started.port;

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('before-quit', () => {
  if (embeddedServer) {
    try {
      embeddedServer.close();
    } catch {
      // Ignore shutdown error
    }
    embeddedServer = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
