require('dotenv').config();
const { loadEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const eventService = require('./services/eventService');
const createApp = require('./app');

let server = null;

const shutdown = async (signal) => {
  console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
  eventService.closeAll();

  if (server) {
    server.close(async () => {
      await disconnectDB();
      console.log('[Server] Shutdown complete.');
      process.exit(0);
    });
    setTimeout(() => {
      console.error('[Server] Forced exit after timeout.');
      process.exit(1);
    }, 10000).unref();
  } else {
    await disconnectDB();
    process.exit(0);
  }
};

const startServer = async () => {
  const env = loadEnv();
  await connectDB(env.MONGO_URI);

  const app = createApp();
  server = app.listen(env.PORT, () => {
    console.log(`CivicPulse API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    console.error('[Unhandled Rejection]', reason);
    shutdown('unhandledRejection');
  });

  process.on('uncaughtException', (err) => {
    console.error('[Uncaught Exception]', err);
    shutdown('uncaughtException');
  });
};

startServer().catch((err) => {
  console.error(`[Startup Failed] ${err.message}`);
  process.exit(1);
});
