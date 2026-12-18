import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { healthRoutes } from './routes/health.routes.js';
import { apiRoutes } from './routes/api.routes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));

// Builds the app without starting it or touching the database, so tests can use it.
export function createApp({ clientOrigin, getDbStatus, config = {}, store, ai = null, tts = null, mailer = null }) {
  const app = express();

  // blob: lets the browser play the audio it has just received.
  app.use(helmet({ contentSecurityPolicy: { directives: { mediaSrc: ["'self'", 'blob:'] } } }));
  app.use(cors({ origin: clientOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRoutes(getDbStatus));
  app.use('/api', apiRoutes({ config, store, ai, tts, mailer }));

  // In production the same server also serves the built React app.
  if (config.production && existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
