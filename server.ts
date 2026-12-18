import 'dotenv/config';
import express, { type Express } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase, isMongoConnected } from './backend/config/db.ts';
import { errorHandler } from './backend/middleware/validation.ts';
import interviewRoutes from './backend/routes/interviewRoutes.ts';
import { getConfiguredModel } from './backend/services/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbInitPromise: Promise<boolean> | null = null;

function ensureDatabase(): Promise<boolean> {
  if (!dbInitPromise) {
    dbInitPromise = connectDatabase();
  }
  return dbInitPromise;
}

export async function createApp(): Promise<Express> {
  await ensureDatabase();

  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      model: getConfiguredModel(),
      database: isMongoConnected() ? 'mongodb' : 'local-json',
    });
  });

  app.use('/api', interviewRoutes);
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });
  app.use(errorHandler);

  const distPath = path.resolve(__dirname, 'dist');
  const isDevMode = process.argv.includes('--dev') || process.env.NODE_ENV === 'development';
  const hasDist = fs.existsSync(distPath);
  const serveStatic = !isDevMode && (process.env.NODE_ENV === 'production' || hasDist);

  if (serveStatic && !process.env.VERCEL) {
    if (!hasDist) {
      throw new Error('Production build missing (dist/ not found). Run "npm run build" first.');
    }
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  } else if (!process.env.VERCEL) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  return app;
}

async function startServer(): Promise<void> {
  const app = await createApp();
  const PORT = Number(process.env.PORT) || 3000;

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`InterviewX AI server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start InterviewX AI server:', err);
    process.exit(1);
  });
}
