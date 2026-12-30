import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrowserWindow, app, dialog, ipcMain, screen, shell } from 'electron';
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

function logCrash(label, detail) {
  try {
    const logPath = path.join(app.getPath('userData'), 'draft-crash.log');
    const text =
      detail instanceof Error
        ? `${detail.name}: ${detail.message}\n${detail.stack || ''}`
        : typeof detail === 'string'
        ? detail
        : JSON.stringify(detail);
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${label}: ${text}\n`, 'utf8');
  } catch {
    // Never throw inside crash logger
  }
}

process.on('uncaughtException', (err) => {
  logCrash('uncaughtException', err);
});

process.on('unhandledRejection', (reason) => {
  logCrash('unhandledRejection', reason);
});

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
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(reqPath || '/');
  } catch {
    res.statusCode = 400;
    res.end('Bad Request');
    return;
  }

  const safePath = path.normalize(decodedPath).replace(/^(\.\.(\/|\\|$))+/, '');
  let target = path.join(distDir, safePath === '/' || safePath === '\\' ? 'index.html' : safePath);

  if (!target.startsWith(distDir)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  try {
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      target = path.join(distDir, 'index.html');
    }
  } catch {
    res.statusCode = 404;
    res.end('Not Found');
    return;
  }

  const ext = path.extname(target).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');

  const stream = fs.createReadStream(target);
  stream.on('error', (err) => {
    logCrash('staticStreamError', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end('Internal Server Error');
    } else {
      res.end();
    }
  });
  stream.pipe(res);
}

function startEmbeddedServer(distDir) {
  const ciprMiddleware = createCiprMiddleware(getGeminiApiKey);
  const compilerMiddleware = createCompilerMiddleware();
  let boundPort = DEFAULT_PORT;

  const server = http.createServer((req, res) => {
    req.on('error', () => {});
    res.on('error', () => {});

    const rawUrl = req.url || '/';
    const [pathname, query = ''] = rawUrl.split('?');

    try {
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
    } catch (err) {
      logCrash('httpHandlerError', err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.end('Internal Server Error');
      }
    }
  });

  server.on('clientError', (_err, socket) => {
    try {
      if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    } catch {
      // Ignore socket close error
    }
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
        server.on('error', (err) => {
          logCrash('serverRuntimeError', err);
        });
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
let mainWindow = null;

function createMainWindow() {
  const iconPath = path.join(app.getAppPath(), 'build', 'icon.ico');
  const { workAreaSize } = screen.getPrimaryDisplay();
  const winWidth = Math.max(960, Math.min(1360, workAreaSize.width - 40));
  const winHeight = Math.max(620, Math.min(840, workAreaSize.height - 40));

  const win = new BrowserWindow({
    width: winWidth,
    height: winHeight,
    minWidth: 920,
    minHeight: 580,
    title: 'Draft IDE',
    backgroundColor: '#141414',
    frame: true,
    titleBarStyle: 'hidden',
    autoHideMenuBar: true,
    minimizable: true,
    maximizable: true,
    closable: true,
    resizable: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow = win;

  win.on('maximize', () => {
    if (!win.isDestroyed()) win.webContents.send('draft-win:maximized-changed', true);
  });
  win.on('unmaximize', () => {
    if (!win.isDestroyed()) win.webContents.send('draft-win:maximized-changed', false);
  });
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  const localOrigin = `http://127.0.0.1:${serverPort}`;
  const altLocalOrigin = `http://localhost:${serverPort}`;

  win.webContents.on('render-process-gone', (_event, details) => {
    logCrash('render-process-gone', details);
    if (details.reason !== 'clean-exit' && !win.isDestroyed()) {
      setTimeout(() => {
        if (!win.isDestroyed()) {
          void win.loadURL(localOrigin);
        }
      }, 500);
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(localOrigin) || url.startsWith(altLocalOrigin) || url.startsWith('blob:')) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: Math.min(1200, workAreaSize.width - 80),
          height: Math.min(780, workAreaSize.height - 80),
          backgroundColor: '#141414',
          autoHideMenuBar: true,
          minimizable: true,
          maximizable: true,
          closable: true,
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

// Register IPC handlers for custom frameless desktop window controls
ipcMain.on('draft-win:minimize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  win?.minimize();
});

ipcMain.on('draft-win:maximize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return;
  if (win.isMaximized()) {
    win.unmaximize();
  } else {
    win.maximize();
  }
});

ipcMain.on('draft-win:close', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  win?.close();
});

ipcMain.handle('draft-win:is-maximized', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  return Boolean(win?.isMaximized());
});

const FS_IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dist-ssr',
  'build',
  'release',
  'out',
  '.next',
  '.nuxt',
  '__pycache__',
  '.venv',
  'venv',
  'target',
  'bin',
  'obj',
  '.idea',
  '.vscode',
  '.gradle',
  'coverage',
]);

const FS_SUPPORTED_EXTS = [
  '.py',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.html',
  '.htm',
  '.css',
  '.scss',
  '.cpp',
  '.cc',
  '.cxx',
  '.hpp',
  '.c',
  '.h',
  '.cs',
  '.java',
  '.json',
  '.md',
  '.markdown',
  '.txt',
  '.yml',
  '.yaml',
  '.xml',
  '.svg',
  '.sh',
  '.bat',
  '.kt',
  '.kts',
  '.gradle',
  '.properties',
  '.toml',
];

const FS_MAX_FILES = 250;
const FS_MAX_BYTES = 262_144;

function isSupportedDiskFile(name) {
  const lower = name.toLowerCase();
  if (lower === '.env.example') return true;
  if (lower.endsWith('.min.js') || lower.endsWith('.min.css') || lower === 'package-lock.json') {
    return false;
  }
  return FS_SUPPORTED_EXTS.some((ext) => lower.endsWith(ext));
}

ipcMain.handle('draft-fs:open-folder', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const result = await dialog.showOpenDialog(win ?? undefined, {
    title: 'Open Project Folder',
    properties: ['openDirectory'],
  });

  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { canceled: true };
  }

  const rootPath = result.filePaths[0];
  const rootName = path.basename(rootPath);
  const files = [];
  let skippedCount = 0;

  const walk = (dir) => {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (files.length >= FS_MAX_FILES) {
        skippedCount += 1;
        continue;
      }
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (FS_IGNORED_DIRS.has(entry.name)) continue;
        walk(fullPath);
      } else if (entry.isFile()) {
        if (!isSupportedDiskFile(entry.name)) {
          skippedCount += 1;
          continue;
        }
        try {
          const stat = fs.statSync(fullPath);
          if (stat.size > FS_MAX_BYTES) {
            skippedCount += 1;
            continue;
          }
          const content = fs.readFileSync(fullPath, 'utf8');
          const relativePath = path.relative(rootPath, fullPath).replace(/\\/g, '/');
          files.push({ relativePath, content });
        } catch {
          skippedCount += 1;
        }
      }
    }
  };

  walk(rootPath);
  return { canceled: false, rootName, rootPath, files, skippedCount };
});

ipcMain.handle('draft-fs:save-file', async (_event, payload) => {
  try {
    const rootPath = payload?.rootPath;
    const relativePath = payload?.relativePath;
    const content = typeof payload?.content === 'string' ? payload.content : '';
    if (!rootPath || !relativePath) {
      return { ok: false, error: 'Missing rootPath or relativePath' };
    }
    const resolvedRoot = path.resolve(rootPath);
    const targetPath = path.resolve(resolvedRoot, relativePath);
    if (!targetPath.startsWith(resolvedRoot + path.sep)) {
      return { ok: false, error: 'Blocked path traversal outside workspace folder' };
    }
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, content, 'utf8');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});

// Single-instance lock prevents LevelDB / IndexedDB lock crashes on double-launch
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.on('child-process-gone', (_event, details) => {
    logCrash('child-process-gone', details);
  });

  app.whenReady().then(async () => {
    try {
      const distDir = path.join(app.getAppPath(), 'dist');
      const started = await startEmbeddedServer(distDir);
      embeddedServer = started.server;
      serverPort = started.port;

      createMainWindow();
    } catch (err) {
      logCrash('startupFailure', err);
      app.quit();
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });
}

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
