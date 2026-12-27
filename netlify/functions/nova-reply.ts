import firebaseConfig from '../../firebase-applet-config.json';
import {
  checkRateLimit,
  generateNovaResponse,
  resolveCorsOrigin,
  verifyFirebaseIdToken,
  type NovaRequestBody,
} from '../../server/novaCore';

const MAX_BODY_BYTES = 1024 * 1024;
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId;

function buildHeaders(originHeader: string | null): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Vary: 'Origin',
  };
  const allowedOrigin = resolveCorsOrigin(originHeader);
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
  }
  return headers;
}

export default async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get('origin');
  const headers = buildHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Méthode non autorisée.' }), { status: 405, headers });
  }

  const authCheck = await verifyFirebaseIdToken(req.headers.get('authorization'), FIREBASE_PROJECT_ID);
  if (!authCheck.ok) {
    return new Response(JSON.stringify({ error: authCheck.error }), { status: authCheck.status, headers });
  }
  if (!authCheck.caller.emailVerified) {
    return new Response(
      JSON.stringify({ error: 'Compte vérifié requis pour utiliser NOVA AI.' }),
      { status: 403, headers }
    );
  }
  if (!checkRateLimit(authCheck.caller.uid, 20)) {
    return new Response(
      JSON.stringify({ error: 'Trop de requêtes envoyées à NOVA AI. Patientez une minute.' }),
      { status: 429, headers }
    );
  }

  const rawBody = await req.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ error: 'Requête trop volumineuse.' }), { status: 413, headers });
  }

  let payload: NovaRequestBody;
  try {
    payload = JSON.parse(rawBody || '{}') as NovaRequestBody;
  } catch {
    return new Response(JSON.stringify({ error: 'Corps JSON invalide.' }), { status: 400, headers });
  }

  try {
    const result = await generateNovaResponse(payload);
    return new Response(JSON.stringify(result), { status: 200, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur interne NOVA AI.';
    console.error('[NOVA AI Netlify Error]', message);
    const status = message.includes('GEMINI_API_KEY') || message.includes('non configuré') ? 503 : 502;
    return new Response(JSON.stringify({ error: message }), { status, headers });
  }
}
