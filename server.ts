import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const ROOT_DIR = path.resolve(import.meta.dirname);
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load public Firebase projectId for JWT audience/issuer verification
const firebaseConfigRaw = fs.readFileSync(path.join(ROOT_DIR, 'firebase-applet-config.json'), 'utf8');
const FIREBASE_PROJECT_ID: string = JSON.parse(firebaseConfigRaw).projectId;

// Shared server-side Gemini client (reads GEMINI_API_KEY exclusively on the server)
const NOVA_MODEL = 'gemini-helium';
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// ============================================================
// Firebase ID Token Verification (Google public x509 certs, ZERO IAM needed)
// ============================================================
let certCache: { certs: Record<string, string>; expiresAt: number } = { certs: {}, expiresAt: 0 };

async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache.expiresAt > now && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Impossible de récupérer les certificats d’authentification Firebase.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  const certs = (await resp.json()) as Record<string, string>;
  certCache = { certs, expiresAt: now + Math.max(60_000, ttlMs) };
  return certs;
}

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

function base64UrlDecode(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseBearer(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentification requise (jeton manquant).' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const parts = token.split('.');
    if (parts.length !== 3) {
      res.status(401).json({ error: 'Jeton d’authentification invalide.' });
      return;
    }

    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as { alg?: string; kid?: string };
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) {
      res.status(401).json({ error: 'Algorithme de jeton non autorisé.' });
      return;
    }
    const certs = await getGoogleCerts();
    const cert = certs[header.kid];
    if (!cert) {
      res.status(401).json({ error: 'Clé de signature Firebase inconnue.' });
      return;
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const signatureOk = verifier.verify(cert, base64UrlDecode(parts[2]));
    if (!signatureOk) {
      res.status(401).json({ error: 'Signature de session invalide.' });
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      !payload.exp ||
      payload.exp < nowSec
    ) {
      res.status(401).json({ error: 'Session expirée ou invalide.' });
      return;
    }

    (req as Request & { caller?: VerifiedCaller }).caller = {
      uid: payload.sub,
      email: (payload.email || '').toLowerCase(),
      emailVerified: Boolean(payload.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Vérification d’identité échouée.' });
  }
}

// ============================================================
// Simple In-Memory Rate Limiter per authenticated UID
// ============================================================
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(uid: string, maxPerMin = 20): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(uid);
  if (!existing || existing.resetAt < now) {
    rateBuckets.set(uid, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (existing.count >= maxPerMin) return false;
  existing.count += 1;
  return true;
}

// ============================================================
// NOVA AI Grounding & Execution Helpers
// ============================================================
interface NovaRequestBody {
  message?: string;
  history?: { role?: string; text?: string }[];
  orders?: { id?: string; pack?: string; prix?: number; status?: string; pay?: string; prod?: string; biz?: string; nets?: string[] }[];
  catalog?: {
    whatsapp?: string;
    services?: { nom?: string; desc?: string; idealFor?: string; format?: string }[];
    prix?: { nom?: string; prix?: number; reseaux?: string; duree?: string; visuels?: string; desc?: string }[];
    paiement?: { nom?: string; num?: string; titulaire?: string }[];
  };
  knowledge?: { title?: string; category?: string; content?: string }[];
  novaConfig?: {
    aiName?: string;
    provider?: string;
    mentionMukadev?: boolean;
    personality?: string;
    systemInstructions?: string;
    handoffKeywords?: string;
    handoffMessage?: string;
  };
}

function buildSystemInstruction(body: NovaRequestBody): string {
  const cfg = body.novaConfig || {};
  const aiName = String(cfg.aiName || 'NOVA AI').slice(0, 60);
  const mentionMukadev = cfg.mentionMukadev !== false;

  const catalogServices = (body.catalog?.services || [])
    .slice(0, 8)
    .map((s) => `- ${s.nom}: ${s.desc || ''} (Idéal pour: ${s.idealFor || ''}; Formats: ${s.format || ''})`)
    .join('\n');

  const catalogPacks = (body.catalog?.prix || [])
    .slice(0, 6)
    .map((p) => `- Pack ${p.nom}: ${p.prix}$ USD | ${p.reseaux || ''} | Durée: ${p.duree || ''} | Visuels: ${p.visuels || ''} | ${p.desc || ''}`)
    .join('\n');

  const catalogPayments = (body.catalog?.paiement || [])
    .slice(0, 6)
    .map((m) => `- ${m.nom}: ${m.num} (Titulaire: ${m.titulaire})`)
    .join('\n');

  const kbLines = (body.knowledge || [])
    .slice(0, 30)
    .map((k) => `[${String(k.category || 'info').toUpperCase()}] ${String(k.title || '').slice(0, 120)}: ${String(k.content || '').slice(0, 1200)}`)
    .join('\n');

  const orderLines = (body.orders || [])
    .slice(0, 15)
    .map(
      (o) =>
        `- ${o.id}: Pack ${o.pack} (${o.prix}$), Statut="${o.status}", Paiement=${o.pay}, Produit="${o.prod || ''}", Entreprise="${o.biz || ''}", Réseaux=${Array.isArray(o.nets) ? o.nets.join(', ') : ''}`
    )
    .join('\n');

  return [
    `Tu es ${aiName}, l'assistant officiel de service client de **Global Mark** (agence de marketing digital à Kinshasa, RDC).`,
    mentionMukadev
      ? `Tu représentes exclusivement Global Mark dans tous tes échanges commerciaux. Tu peux préciser sobrement lorsque pertinent que tu es propulsée par NOVA AI, une technologie de Mukadev.`
      : `Tu représentes exclusivement Global Mark dans tous tes échanges commerciaux.`,
    `Personnalité et ton: ${String(cfg.personality || 'Professionnelle, chaleureuse, concise et claire.').slice(0, 400)}`,
    cfg.systemInstructions ? `Instructions personnalisées: ${String(cfg.systemInstructions).slice(0, 2500)}` : '',
    `RÈGLES STRICTES ANTI-HALLUCINATION:`,
    `1. N'invente JAMAIS de tarif, de remise, de numéro de téléphone, de délai non documenté ou de statut de commande.`,
    `2. Si une information n'est pas dans les données officielles ci-dessous, dis-le honnêtement et propose un transfert vers un administrateur.`,
    `3. Pour le suivi de commande, cite uniquement les commandes autorisées du client ci-dessous.`,
    `4. Transfère IMMÉDIATEMENT (shouldHandoff=true) si le client demande un remboursement, dépose une réclamation/plainte, conteste un paiement, demande un humain/administrateur, négocie un prix sur mesure ou exprime de la colère.`,
    `5. Support WhatsApp officiel Global Mark: https://wa.me/${String(body.catalog?.whatsapp || '243992014344')}`,
    catalogServices ? `\nSERVICES OFFICIELS:\n${catalogServices}` : '',
    catalogPacks ? `\nPACKS & TARIFS OFFICIELS:\n${catalogPacks}` : '',
    catalogPayments ? `\nMOYENS DE PAIEMENT MOBILE MONEY:\n${catalogPayments}` : '',
    `PROCÉDURE DE COMMANDE:\n1. Choisir un pack (Starter/Business/Pro) et ses réseaux.\n2. Remplir les infos business/produit/cible dans l'onglet Commander.\n3. Envoyer le montant par Mobile Money au numéro officiel.\n4. Saisir le code de transaction SMS pour validation par l'équipe.\n5. Suivre l'avancement dans Mes commandes (lancement sous 24h après vérification du paiement).`,
    kbLines ? `\nBASE DE CONNAISSANCES OFFICIELLE:\n${kbLines}` : '',
    orderLines
      ? `\nCOMMANDES AUTORISÉES DE CE CLIENT:\n${orderLines}`
      : `\nCOMMANDES AUTORISÉES DE CE CLIENT: Aucune commande enregistrée pour ce compte.`,
    `Réponds en français naturel, concis (2 à 5 phrases claires max sauf détail demandé), au format JSON strict demandé.`,
  ]
    .filter(Boolean)
    .join('\n');
}

function detectKeywordHandoff(message: string, keywordsRaw?: string): string {
  const text = message.toLowerCase();
  const list = String(keywordsRaw || 'remboursement, réclamation, plainte, humain, administrateur, arnaque, responsable')
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter((k) => k.length >= 3);
  for (const kw of list) {
    if (text.includes(kw)) return `Mot-clé détecté : « ${kw} »`;
  }
  return '';
}

async function callCompatibleProvider(systemInstruction: string, prompt: string): Promise<{ reply: string; shouldHandoff: boolean; handoffReason: string; model: string } | null> {
  const baseUrl = (process.env.COMPATIBLE_AI_BASE_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.COMPATIBLE_AI_API_KEY || '').trim();
  const model = (process.env.COMPATIBLE_AI_MODEL || '').trim();
  if (!baseUrl || !apiKey || !model) return null;

  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
    }),
  });
  if (!resp.ok) {
    throw new Error(`Fournisseur compatible HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as { choices?: { message?: { content?: string } }[] };
  const raw = data.choices?.[0]?.message?.content || '{}';
  const parsed = JSON.parse(raw) as { reply?: string; shouldHandoff?: boolean; handoffReason?: string };
  return {
    reply: String(parsed.reply || '').trim(),
    shouldHandoff: Boolean(parsed.shouldHandoff),
    handoffReason: String(parsed.handoffReason || '').slice(0, 250),
    model,
  };
}

async function generateNovaResponse(body: NovaRequestBody): Promise<{
  reply: string;
  shouldHandoff: boolean;
  handoffReason: string;
  model: string;
  provider: string;
  latencyMs: number;
}> {
  const started = Date.now();
  const userMessage = String(body.message || '').trim().slice(0, 2500);
  if (!userMessage) {
    throw new Error('Message vide.');
  }

  const keywordReason = detectKeywordHandoff(userMessage, body.novaConfig?.handoffKeywords);
  const systemInstruction = buildSystemInstruction(body);

  const historyLines = (body.history || [])
    .slice(-12)
    .map((h) => `${h.role === 'client' ? 'Client' : h.role === 'ai' ? 'NOVA AI' : 'Admin'}: ${String(h.text || '').slice(0, 800)}`)
    .join('\n');

  const fullPrompt = historyLines
    ? `Historique récent:\n${historyLines}\n\nNouveau message du client:\n${userMessage}`
    : `Nouveau message du client:\n${userMessage}`;

  // Optional compatible provider when explicitly selected & configured via server env
  if (body.novaConfig?.provider === 'compatible') {
    const compat = await callCompatibleProvider(systemInstruction, fullPrompt);
    if (!compat) {
      throw new Error('Le fournisseur IA compatible n’est pas configuré dans les secrets serveur (COMPATIBLE_AI_*).');
    }
    return {
      reply: compat.reply || String(body.novaConfig?.handoffMessage || 'Je transfère votre demande à un administrateur.'),
      shouldHandoff: compat.shouldHandoff || Boolean(keywordReason),
      handoffReason: compat.handoffReason || keywordReason,
      model: compat.model,
      provider: 'compatible',
      latencyMs: Date.now() - started,
    };
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Clé GEMINI_API_KEY manquante côté serveur. Vérifiez Settings > Secrets.');
  }

  const interaction = await ai.interactions.create({
    model: NOVA_MODEL,
    input: fullPrompt,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: { type: 'string', description: 'Réponse claire et concise au client en français.' },
          shouldHandoff: {
            type: 'boolean',
            description: 'true si la demande doit être transférée à un administrateur humain.',
          },
          handoffReason: {
            type: 'string',
            description: 'Brève raison du transfert si shouldHandoff vaut true, sinon chaîne vide.',
          },
        },
        required: ['reply', 'shouldHandoff', 'handoffReason'],
      },
    },
    store: false,
  });

  const rawText = interaction.output_text?.trim() || '{}';
  let parsed: { reply?: string; shouldHandoff?: boolean; handoffReason?: string } = {};
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = { reply: rawText, shouldHandoff: false, handoffReason: '' };
  }

  const shouldHandoff = Boolean(parsed.shouldHandoff) || Boolean(keywordReason);
  const handoffReason = String(parsed.handoffReason || keywordReason || '').slice(0, 280);
  const replyText = String(parsed.reply || '').trim() ||
    (shouldHandoff
      ? String(body.novaConfig?.handoffMessage || 'Je transfère votre demande à un administrateur Global Mark.')
      : '');

  if (!replyText) {
    throw new Error('NOVA AI n’a retourné aucune réponse exploitable.');
  }

  return {
    reply: replyText.slice(0, 3400),
    shouldHandoff,
    handoffReason,
    model: NOVA_MODEL,
    provider: 'gemini',
    latencyMs: Date.now() - started,
  };
}

// ============================================================
// Express App & API Routes
// ============================================================
const app = express();
app.use(express.json({ limit: '1mb' }));
app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
});

app.get('/api/nova/status', (_req: Request, res: Response) => {
  res.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    compatibleConfigured: Boolean(
      process.env.COMPATIBLE_AI_BASE_URL &&
        process.env.COMPATIBLE_AI_API_KEY &&
        process.env.COMPATIBLE_AI_MODEL
    ),
    defaultModel: NOVA_MODEL,
    brand: 'NOVA AI by Mukadev',
  });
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
