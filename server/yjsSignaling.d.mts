import type { HttpServer } from 'vite';

export function getLanOriginUrls(port?: number, protocol?: string): string[];
export function attachYjsSignaling(
  httpServer: HttpServer | null | undefined,
  pathPrefix?: string
): (() => void) | null;
