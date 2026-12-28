const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { getEnv } = require('./config/env');
const { getDbStatus } = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const issueRoutes = require('./routes/issueRoutes');
const AppError = require('./utils/AppError');

const createApp = () => {
  const env = getEnv();
  const app = express();

  app.disable('x-powered-by');
  if (env.trustProxy !== false) {
    app.set('trust proxy', env.trustProxy);
  }

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  // Strict CORS allowlist
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        return callback(
          new AppError(403, 'Origin is not allowed by CORS policy.', {
            code: 'CORS_FORBIDDEN'
          })
        );
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control']
    })
  );

  // Serve local uploaded images safely with nosniff and no directory listing
  app.use(
    '/uploads',
    express.static(env.uploadDirPath, {
      fallthrough: true,
      index: false,
      dotfiles: 'ignore',
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Disposition', 'inline');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      }
    })
  );

  // Request body limits (photos use multipart POST /api/issues/upload, never Base64 JSON)
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  // Minimal request logger without query strings (avoids logging PII such as emails)
  if (env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        const ms = Date.now() - start;
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} ${res.statusCode} ${ms}ms`);
      });
      next();
    });
  }

  // Health / readiness check reporting real DB connectivity
  app.get(['/', '/health', '/api/health'], (req, res) => {
    const db = getDbStatus();
    const statusCode = db.isConnected ? 200 : 503;
    return res.status(statusCode).json({
      status: db.isConnected ? 'online' : 'degraded',
      database: db.state,
      timestamp: new Date().toISOString(),
      service: 'CivicPulse API'
    });
  });

  // Global rate limit on API routes
  app.use('/api', apiLimiter);

  // Feature routes
  app.use('/api/auth', authRoutes);
  app.use('/api/issues', issueRoutes);

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
