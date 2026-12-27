import { getNovaStatus, resolveCorsOrigin } from '../../server/novaCore';

function buildHeaders(originHeader: string | null): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    Vary: 'Origin',
  };
  const allowedOrigin = resolveCorsOrigin(originHeader);
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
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
  if (req.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Méthode non autorisée.' }), { status: 405, headers });
  }

  return new Response(JSON.stringify(getNovaStatus()), { status: 200, headers });
}
