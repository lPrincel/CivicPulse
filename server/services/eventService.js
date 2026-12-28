const { getEnv } = require('../config/env');
const AppError = require('../utils/AppError');

const clients = new Set();

const PII_FIELDS = new Set(['reporterEmail', 'upvotedBy', 'hasUpvoted']);

const sanitizeForBroadcast = (value) => {
  if (Array.isArray(value)) {
    return value.map(sanitizeForBroadcast);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    // Handle Mongoose ObjectIds or Buffer-like values safely
    if (typeof value.toHexString === 'function') {
      return String(value);
    }
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (PII_FIELDS.has(key)) continue;
      clean[key] = sanitizeForBroadcast(val);
    }
    return clean;
  }
  return value;
};

const writeEvent = (res, event, data) => {
  const safePayload = sanitizeForBroadcast(data);
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(safePayload)}\n\n`);
};

const addClient = (req, res) => {
  const { SSE_MAX_CONNECTIONS, SSE_HEARTBEAT_MS } = getEnv();

  if (clients.size >= SSE_MAX_CONNECTIONS) {
    throw new AppError(503, 'Live event stream is at maximum capacity. Please retry shortly.', {
      code: 'SSE_CAPACITY_EXCEEDED'
    });
  }

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const client = { res, heartbeat: null, closed: false };

  const cleanup = () => {
    if (client.closed) return;
    client.closed = true;
    if (client.heartbeat) {
      clearInterval(client.heartbeat);
      client.heartbeat = null;
    }
    clients.delete(client);
  };

  client.heartbeat = setInterval(() => {
    if (client.closed || res.writableEnded) {
      cleanup();
      return;
    }
    try {
      res.write(': ping\n\n');
    } catch {
      cleanup();
    }
  }, SSE_HEARTBEAT_MS);

  if (typeof client.heartbeat.unref === 'function') {
    client.heartbeat.unref();
  }

  clients.add(client);

  req.on('close', cleanup);
  req.on('aborted', cleanup);
  res.on('error', cleanup);

  writeEvent(res, 'connected', {
    connectedAt: new Date().toISOString(),
    activeConnections: clients.size
  });

  return cleanup;
};

const broadcast = (event, data) => {
  if (clients.size === 0) return;

  const safePayload = JSON.stringify(sanitizeForBroadcast(data));
  const frame = `event: ${event}\ndata: ${safePayload}\n\n`;

  for (const client of clients) {
    if (client.closed || client.res.writableEnded) {
      clients.delete(client);
      if (client.heartbeat) clearInterval(client.heartbeat);
      continue;
    }
    try {
      client.res.write(frame);
    } catch {
      client.closed = true;
      if (client.heartbeat) clearInterval(client.heartbeat);
      clients.delete(client);
    }
  }
};

const getClientCount = () => clients.size;

const closeAll = () => {
  for (const client of clients) {
    client.closed = true;
    if (client.heartbeat) {
      clearInterval(client.heartbeat);
      client.heartbeat = null;
    }
    try {
      if (!client.res.writableEnded) {
        client.res.end();
      }
    } catch {
      // Ignore already-closed sockets during shutdown
    }
  }
  clients.clear();
};

module.exports = {
  addClient,
  broadcast,
  sanitizeForBroadcast,
  getClientCount,
  closeAll
};
