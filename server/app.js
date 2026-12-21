import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createDatabase } from './db/connection.js';
import { ensureAdminExists, seedIfEmpty } from './db/seed.js';
import { attachSession, resolveSessionSecret } from './middleware/auth.js';
import { createAdminRouter } from './routes/admin.js';
import { createAuthRouter } from './routes/auth.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { createMessagesRouter } from './routes/messages.js';
import { createResidentsRouter } from './routes/residents.js';
import { createSettingsRouter } from './routes/settings.js';
import { createTransactionsRouter } from './routes/transactions.js';
import { sendError } from './utils/errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

function configureCors(app, allowedOrigin) {
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin && allowedOrigin && origin !== allowedOrigin) {
      return sendError(res, 403, 'ORIGIN_NOT_ALLOWED', 'Origin tidak diizinkan.');
    }

    if (origin && allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.vary('Origin');
    }

    if (req.method === 'OPTIONS' && allowedOrigin) {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      return res.sendStatus(204);
    }

    return next();
  });
}

export function createApp(options = {}) {
  const db = options.db || createDatabase(options.dbPath || process.env.DB_PATH);
  if (
    process.env.NODE_ENV === 'production' &&
    (options.seed === 'demo' || process.env.DEMO_SEED === 'true')
  ) {
    throw new Error('DEMO_SEED tidak boleh diaktifkan pada environment production.');
  }

  if (options.seed === 'demo' || process.env.DEMO_SEED === 'true') {
    seedIfEmpty(db);
  } else if (options.seed !== false) {
    const initialAdmin =
      options.initialAdmin ||
      (process.env.NODE_ENV === 'production'
        ? {
            email: process.env.INITIAL_ADMIN_EMAIL,
            password: process.env.INITIAL_ADMIN_PASSWORD,
            name: process.env.INITIAL_ADMIN_NAME,
            houseNo: process.env.INITIAL_ADMIN_HOUSE_NO,
            requireConfig: true,
          }
        : undefined);
    ensureAdminExists(db, initialAdmin);
  }

  const sessionSecret = resolveSessionSecret(options.sessionSecret);
  const app = express();

  configureCors(app, options.frontendOrigin || process.env.FRONTEND_ORIGIN);
  app.use(express.json({ limit: '1mb' }));
  app.use(attachSession(db, sessionSecret));

  app.get('/api/health', (_req, res) => res.status(200).json({ ok: true }));

  app.use(
    '/api/auth',
    createAuthRouter(db, {
      sessionSecret,
      adminInviteCode: options.adminInviteCode,
      allowDemoAdminRegister: options.allowDemoAdminRegister,
    })
  );
  app.use('/api/dashboard', createDashboardRouter(db));
  app.use('/api/transactions', createTransactionsRouter(db));
  app.use('/api/residents', createResidentsRouter(db));
  app.use('/api/messages', createMessagesRouter(db));
  app.use('/api/admin', createAdminRouter(db));
  app.use('/api/settings', createSettingsRouter(db));

  if (typeof options.setupRoutes === 'function') {
    options.setupRoutes(app);
  }

  app.use('/api/*', (_req, res) => {
    return sendError(res, 404, 'NOT_FOUND', 'Endpoint API tidak ditemukan.');
  });

  if (options.serveStatic !== false && fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return sendError(res, 400, 'INVALID_JSON', 'Payload JSON tidak valid.');
    }
    return sendError(res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.');
  });

  app.locals.db = db;
  return app;
}
