import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { createSite } from './lib/site.js';
import { requireAuth, sameOrigin } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errors.js';
import authRoutes from './routes/auth.js';
import accountRoutes from './routes/account.js';
import subjectRoutes from './routes/subjects.js';
import classRoutes from './routes/classes.js';
import taskRoutes from './routes/tasks.js';
import blockRoutes from './routes/blocks.js';
import examRoutes from './routes/exams.js';
import focusRoutes from './routes/focus.js';
import noteRoutes from './routes/notes.js';
import deckRoutes from './routes/decks.js';
import cardRoutes from './routes/cards.js';
import calendarRoutes from './routes/calendar.js';
import plannerRoutes from './routes/planner.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.use(
    helmet({
      contentSecurityPolicy: {
        // Allows plain http on a local machine; HTTPS hosts are unaffected.
        directives: { 'upgrade-insecure-requests': null },
      },
    }),
  );
  app.use(express.json({ limit: '600kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', sameOrigin);
  app.use('/api/auth', authRoutes);

  app.use('/api', requireAuth);
  app.use('/api/account', accountRoutes);
  app.use('/api/subjects', subjectRoutes);
  app.use('/api/classes', classRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/blocks', blockRoutes);
  app.use('/api/exams', examRoutes);
  app.use('/api/focus', focusRoutes);
  app.use('/api/planner', plannerRoutes);
  app.use('/api/notes', noteRoutes);
  app.use('/api/decks', deckRoutes);
  app.use('/api/cards', cardRoutes);
  app.use('/api/calendar', calendarRoutes);
  app.use('/api', notFound);

  // In production the API also serves the built React app.
  if (config.production && existsSync(path.join(config.clientDist, 'pages'))) app.use(createSite(config.clientDist, config.clientUrl));

  app.use(errorHandler);
  return app;
}
