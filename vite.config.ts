import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { attachYjsSignaling, getLanOriginUrls } from './server/yjsSignaling.mjs';

function yjsSignalingPlugin(): Plugin {
  const registerMiddleware = (
    middlewares: { use: (path: string, handler: (req: unknown, res: { setHeader: (k: string, v: string) => void; end: (s: string) => void }) => void) => void },
    httpServer: Parameters<typeof attachYjsSignaling>[0],
    port: number
  ) => {
    attachYjsSignaling(httpServer, '/yjs-signaling');
    middlewares.use('/api/network-info', (_req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ lanOrigins: getLanOriginUrls(port) }));
    });
  };

  return {
    name: 'draft-yjs-signaling',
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

export default defineConfig({
  plugins: [react(), tailwindcss(), yjsSignalingPlugin()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 4173,
    strictPort: true,
  },
});
