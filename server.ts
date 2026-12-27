import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  checkRateLimit,
  generateNovaResponse,
  getNovaStatus,
  resolveCorsOrigin,
  verifyFirebaseIdToken,
  type NovaRequestBody,
  type VerifiedCaller,
} from './server/novaCore.ts';

const ROOT_DIR = path.resolve(import.meta.dirname);
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load public Firebase projectId for JWT audience/issuer verification
const firebaseConfigRaw = fs.readFileSync(path.join(ROOT_DIR, 'firebase-applet-config.json'), 'utf8');
const FIREBASE_PROJECT_ID: string =
  process.env.FIREBASE_PROJECT_ID || JSON.parse(firebaseConfigRaw).projectId;

async function verifyFirebaseBearer(req: Request, res: Response, next: NextFunction): Promise<void> {
  const result = await verifyFirebaseIdToken(req.headers.authorization, FIREBASE_PROJECT_ID);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  (req as Request & { caller?: VerifiedCaller }).caller = result.caller;
  next();
}

// ============================================================
// Express App & API Routes
// ============================================================
const app = express();
app.use(express.json({ limit: '1mb' }));

// CORS allowlist & no-store caching for /api/* (supports Netlify frontend -> external Express backend)
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Vary', 'Origin');

  const allowedOrigin = resolveCorsOrigin(req.headers.origin);
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if (req.method === 'OPTIONS') {
    res.status(allowedOrigin ? 204 : 403).end();
    return;
  }
  next();
});

app.get('/api/nova/status', (_req: Request, res: Response) => {
  res.json(getNovaStatus());
});

app.post('/api/nova/reply', verifyFirebaseBearer, async (req: Request, res: Response) => {
  const caller = (req as Request & { caller?: VerifiedCaller }).caller;
  if (!caller || !caller.emailVerified) {
    res.status(403).json({ error: 'Compte vérifié requis pour utiliser NOVA AI.' });
    return;
  }
  if (!checkRateLimit(caller.uid, 20)) {
    res.status(429).json({ error: 'Trop de requêtes envoyées à NOVA AI. Patientez une minute.' });
    return;
  }
  try {
    const result = await generateNovaResponse(req.body as NovaRequestBody);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur interne NOVA AI.';
    console.error('[NOVA AI Error]', message);
    const status = message.includes('GEMINI_API_KEY') || message.includes('non configuré') ? 503 : 502;
    res.status(status).json({ error: message });
  }
});

// Mount Vite dev middleware in development or static dist in production
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(DIST_DIR, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}sw.js`) || filePath.endsWith(`${path.sep}registerSW.js`)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith(`${path.sep}manifest.webmanifest`)) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Global Mark + NOVA AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
