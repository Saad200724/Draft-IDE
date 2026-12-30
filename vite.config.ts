import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { createCiprMiddleware } from './server/ciprAgent.mjs';
import { createCompilerMiddleware } from './server/compilerProxy.mjs';
import { attachYjsSignaling, getLanOriginUrls } from './server/yjsSignaling.mjs';

function draftBackendPlugin(getGeminiKey: () => string | undefined): Plugin {
  const ciprMiddleware = createCiprMiddleware(getGeminiKey);
  const compilerMiddleware = createCompilerMiddleware();

  const registerMiddleware = (
    middlewares: {
      use: (
        path: string,
        handler: (
          req: Parameters<typeof ciprMiddleware>[0],
          res: Parameters<typeof ciprMiddleware>[1],
          next: () => void
        ) => void
      ) => void;
    },
    httpServer: Parameters<typeof attachYjsSignaling>[0],
    port: number
  ) => {
    attachYjsSignaling(httpServer, '/yjs-signaling');

    middlewares.use('/api/network-info', (_req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ lanOrigins: getLanOriginUrls(port) }));
    });

    middlewares.use('/api/agent', (req, res, next) => {
      void ciprMiddleware(req, res, next);
    });

    middlewares.use('/api/compile', (req, res, next) => {
      void compilerMiddleware(req, res, next);
    });
  };

  return {
    name: 'draft-backend-services',
    configureServer(server) {
      const port = server.config.server.port ?? 5173;
      registerMiddleware(server.middlewares, server.httpServer, port);
    },
    configurePreviewServer(server) {
      const port = server.config.preview.port ?? 4173;
      registerMiddleware(server.middlewares, server.httpServer, port);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const getGeminiKey = () =>
    env.GEMINI_API_KEY ||
    env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    undefined;

  return {
    plugins: [react(), tailwindcss(), draftBackendPlugin(getGeminiKey)],
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      watch: {
        ignored: ['**/release/**'],
      },
    },
    preview: {
      host: true,
      port: 4173,
      strictPort: true,
    },
  };
});
