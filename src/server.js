'use strict';

const http = require('http');
const net = require('net');
const { WebSocketServer } = require('ws');
const { parseVlessHeader } = require('./vless');

const CONFIG = {
  port: Number(process.env.PORT || 8000),
  uuids: (process.env.UUID || 'a2056d0d-c98e-4aeb-9aab-37f64edd5710')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
  proxyIp: process.env.PROXYIP || '',
  subPath: `/${process.env.SUB_PATH || 'sub'}`,
  wsPath: process.env.WS_PATH || '/',
  publicHost: process.env.PUBLIC_HOST || '',
  publicPort: process.env.PUBLIC_PORT || '443',
  publicTls: process.env.PUBLIC_TLS || 'tls',
  socketIdleTimeout: Number(process.env.SOCKET_IDLE_TIMEOUT || 120000),
};

const server = http.createServer((req, res) => {
  const baseURL = `http://${req.headers.host || 'localhost'}`;
  const url = new URL(req.url, baseURL);

  if (url.pathname === CONFIG.subPath) {
    const host = CONFIG.publicHost || req.headers.host || 'localhost';
    const link = `vless://${CONFIG.uuids[0]}@${host}:${CONFIG.publicPort}`
      + `?encryption=none&security=${CONFIG.publicTls}`
      + `&type=ws&host=${host}&path=${encodeURIComponent(CONFIG.wsPath)}`
      + `#WS-${host.split('.')[0]}`;

    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(Buffer.from(link).toString('base64'));
    return;
  }

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', connections: wss.clients.size }));
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Node WS VLESS proxy is running.');
});

const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });

function createRemoteConnection({ host, port, onData, onClose, onError }) {
  const socket = net.createConnection({ host, port });
  socket.setTimeout(CONFIG.socketIdleTimeout);
  socket.on('data', onData);
  socket.on('close', onClose);
  socket.on('error', onError);
  socket.on('timeout', () => {
    socket.destroy();
  });
  return socket;
}

function handleConnection(ws) {
  let isHeaderParsed = false;
  let remote = null;

  ws.on('message', (data) => {
    const chunk = Buffer.isBuffer(data) ? data : Buffer.from(data);

    if (remote && !remote.destroyed) {
      remote.write(chunk);
      return;
    }

    if (!isHeaderParsed) {
      const parsed = parseVlessHeader(chunk);
      if (parsed.hasError) {
        ws.close(1003, parsed.msg);
        return;
      }

      if (!CONFIG.uuids.includes(parsed.userId)) {
        ws.close(1008, 'Unauthorized');
        return;
      }

      isHeaderParsed = true;
      const targetHost = CONFIG.proxyIp || parsed.hostname;
      const targetPort = parsed.port;

      remote = createRemoteConnection({
        host: targetHost,
        port: targetPort,
        onData: (payload) => {
          if (ws.readyState === ws.OPEN) {
            ws.send(payload);
          }
        },
        onClose: () => {
          if (ws.readyState === ws.OPEN) {
            ws.close();
          }
        },
        onError: (err) => {
          if (ws.readyState === ws.OPEN) {
            ws.close(1011, err.message);
          }
        },
      });

      const responseHeader = Buffer.from([parsed.version, 0x00]);
      ws.send(responseHeader);

      if (chunk.length > parsed.rawIndex) {
        remote.write(chunk.subarray(parsed.rawIndex));
      }
    }
  });

  ws.on('close', () => {
    if (remote && !remote.destroyed) {
      remote.destroy();
    }
  });

  ws.on('error', () => {
    if (remote && !remote.destroyed) {
      remote.destroy();
    }
  });
}

server.on('upgrade', (request, socket, head) => {
  if (CONFIG.wsPath !== '/' && request.url !== CONFIG.wsPath) {
    socket.destroy();
    return;
  }

  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

wss.on('connection', (ws) => {
  handleConnection(ws);
});

server.listen(CONFIG.port, () => {
  console.log(`WS VLESS server listening on ${CONFIG.port}`);
});
