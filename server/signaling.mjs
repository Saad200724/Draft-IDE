import http from 'node:http';
import { attachYjsSignaling, getLanOriginUrls } from './yjsSignaling.mjs';

const port = Number(process.env.PORT || 4444);

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, lanOrigins: getLanOriginUrls(port) }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Draft y-webrtc signaling relay ready');
});

attachYjsSignaling(server, '/');

server.listen(port, '0.0.0.0', () => {
  console.log(`Draft signaling server running on ws://localhost:${port}`);
});
