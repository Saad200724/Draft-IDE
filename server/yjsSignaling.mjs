import os from 'node:os';
import { WebSocketServer } from 'ws';

const WS_CONNECTING = 0;
const WS_OPEN = 1;
const PING_TIMEOUT_MS = 30_000;

/**
 * Computes non-internal IPv4 LAN origins for the given port so teammates on the
 * same Wi-Fi can join a live Draft room immediately.
 */
export function getLanOriginUrls(port = 5173, protocol = 'http') {
  const interfaces = os.networkInterfaces();
  const urls = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        urls.push(`${protocol}://${info.address}:${port}`);
      }
    }
  }
  return Array.from(new Set(urls));
}

/**
 * Attaches a y-webrtc compatible WebSocket signaling relay at `/yjs-signaling`
 * onto an existing Node HTTP server without interfering with Vite HMR upgrades.
 */
export function attachYjsSignaling(httpServer, pathPrefix = '/yjs-signaling') {
  if (!httpServer) return null;

  const wss = new WebSocketServer({ noServer: true });
  /** @type {Map<string, Set<import('ws').WebSocket>>} */
  const topics = new Map();

  const safeSend = (conn, message) => {
    if (conn.readyState !== WS_CONNECTING && conn.readyState !== WS_OPEN) {
      conn.close();
      return;
    }
    try {
      conn.send(JSON.stringify(message));
    } catch {
      conn.close();
    }
  };

  wss.on('error', () => {
    // Prevent unhandled WebSocketServer errors from crashing the host process
  });

  wss.on('connection', (conn) => {
    /** @type {Set<string>} */
    const subscribedTopics = new Set();
    let closed = false;
    let pongReceived = true;

    const pingInterval = setInterval(() => {
      if (closed) {
        clearInterval(pingInterval);
        return;
      }
      if (!pongReceived) {
        clearInterval(pingInterval);
        conn.close();
      } else {
        pongReceived = false;
        try {
          conn.ping();
        } catch {
          clearInterval(pingInterval);
          conn.close();
        }
      }
    }, PING_TIMEOUT_MS);

    conn.on('pong', () => {
      pongReceived = true;
    });

    conn.on('error', () => {
      closed = true;
      clearInterval(pingInterval);
    });

    conn.on('close', () => {
      closed = true;
      clearInterval(pingInterval);
      subscribedTopics.forEach((topicName) => {
        const subs = topics.get(topicName);
        if (!subs) return;
        subs.delete(conn);
        if (subs.size === 0) {
          topics.delete(topicName);
        }
      });
      subscribedTopics.clear();
    });

    conn.on('message', (raw) => {
      let message;
      try {
        message = JSON.parse(typeof raw === 'string' ? raw : raw.toString('utf8'));
      } catch {
        return;
      }
      if (!message || !message.type || closed) return;

      switch (message.type) {
        case 'subscribe':
          for (const topicName of message.topics || []) {
            if (typeof topicName !== 'string') continue;
            let subs = topics.get(topicName);
            if (!subs) {
              subs = new Set();
              topics.set(topicName, subs);
            }
            subs.add(conn);
            subscribedTopics.add(topicName);
          }
          break;
        case 'unsubscribe':
          for (const topicName of message.topics || []) {
            const subs = topics.get(topicName);
            if (subs) {
              subs.delete(conn);
              if (subs.size === 0) topics.delete(topicName);
            }
            subscribedTopics.delete(topicName);
          }
          break;
        case 'publish':
          if (typeof message.topic === 'string') {
            const receivers = topics.get(message.topic);
            if (receivers) {
              message.clients = receivers.size;
              receivers.forEach((receiver) => safeSend(receiver, message));
            }
          }
          break;
        case 'ping':
          safeSend(conn, { type: 'pong' });
          break;
        default:
          break;
      }
    });
  });

  const onUpgrade = (request, socket, head) => {
    const rawUrl = request.url || '';
    if (!rawUrl.startsWith(pathPrefix)) return;
    try {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      try {
        socket.destroy();
      } catch {
        // Ignore socket teardown errors
      }
    }
  };

  httpServer.on('upgrade', onUpgrade);

  return () => {
    httpServer.off('upgrade', onUpgrade);
    wss.close();
  };
}
