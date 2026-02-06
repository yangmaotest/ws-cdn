# ws-cdn

A lightweight VLESS-over-WebSocket proxy server for Node.js.

## Features

- VLESS over WebSocket with UUID allowlist
- Optional upstream IP override (`PROXYIP`)
- Subscription endpoint with base64-encoded link
- Health endpoint for platform checks

## Environment Variables

| Name | Default | Description |
| --- | --- | --- |
| `PORT` | `8000` | HTTP/WebSocket listen port |
| `UUID` | `a2056d0d-c98e-4aeb-9aab-37f64edd5710` | Comma-separated UUID allowlist |
| `PROXYIP` | empty | Override target host |
| `SUB_PATH` | `sub` | Subscription endpoint path |
| `WS_PATH` | `/` | WebSocket upgrade path |
| `PUBLIC_HOST` | empty | Public host override in subscription |
| `PUBLIC_PORT` | `443` | Public port for subscription |
| `PUBLIC_TLS` | `tls` | Security mode for subscription |
| `SOCKET_IDLE_TIMEOUT` | `120000` | TCP idle timeout in ms |

## Quick Start

```bash
npm install
npm start
```

Visit `http://localhost:8000/sub` to get the base64 subscription.

## Docker

```bash
docker build -t ws-cdn .
docker run -p 8000:8000 -e UUID=your-uuid ws-cdn
```
