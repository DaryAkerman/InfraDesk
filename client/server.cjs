/**
 * Production server for the frontend webapp on Azure App Service (Linux).
 *
 * Serves the built Vite/React static files and proxies all /api and /socket.io
 * traffic to the backend webapp through VNet (private endpoint).
 *
 * Runtime env vars:
 *   PORT        — set automatically by Azure App Service (default 8080)
 *   BACKEND_URL — internal URL of the backend webapp (e.g. https://backend.azurewebsites.net)
 */

'use strict';

const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const http = require('http');
const path = require('path');

const PORT = process.env.PORT || 8080;
const BACKEND_URL = process.env.BACKEND_URL;

if (!BACKEND_URL) {
  console.error('❌ BACKEND_URL environment variable is required');
  process.exit(1);
}

const app = express();

// Proxy REST API calls to the backend
app.use(
  '/api',
  createProxyMiddleware({
    target: BACKEND_URL,
    changeOrigin: true,
    on: {
      error: (err, _req, res) => {
        console.error('[proxy] /api error:', err.message);
        res.status(502).json({ error: 'Backend unavailable' });
      },
    },
  })
);

// Proxy Socket.IO (HTTP polling + WebSocket upgrade)
const socketProxy = createProxyMiddleware({
  target: BACKEND_URL,
  changeOrigin: true,
  ws: true,
  on: {
    error: (err) => console.error('[proxy] /socket.io error:', err.message),
  },
});

app.use('/socket.io', socketProxy);

// Serve the built React app
app.use(express.static(path.join(__dirname, 'dist')));

// SPA fallback — all unmatched routes return index.html
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

const server = http.createServer(app);

// Forward WebSocket upgrade events to the Socket.IO proxy
server.on('upgrade', socketProxy.upgrade);

server.listen(PORT, () => {
  console.log(`✅ Frontend server running on port ${PORT}`);
  console.log(`   Proxying /api and /socket.io → ${BACKEND_URL}`);
});
