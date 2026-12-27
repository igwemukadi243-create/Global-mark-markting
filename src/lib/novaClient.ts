import { auth } from './firebase';
import type { AdOrder, CatalogSettings, ChatMessage, NovaConfig, NovaKnowledgeItem } from '../types';

export interface NovaReplyResult {
  reply: string;
  shouldHandoff: boolean;
  handoffReason: string;
  model: string;
  provider: string;
  latencyMs: number;
}

export interface NovaServerStatus {
  geminiConfigured: boolean;
  compatibleConfigured: boolean;
  defaultModel: string;
  brand: string;
}

function buildApiUrl(apiPath: string): string {
  const rawBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!rawBase) return apiPath;
  if (/^https:\/\/[^/\s]+$/i.test(rawBase) || /^http:\/\/localhost(:\d+)?$/i.test(rawBase)) {
    return `${rawBase}${apiPath}`;
  }
  return apiPath;
}

export async function fetchNovaStatus(): Promise<NovaServerStatus> {
  const resp = await fetch(buildApiUrl('/api/nova/status'));
  if (!resp.ok) {
    throw new Error('Impossible de vérifier le statut serveur de NOVA AI.');
  }
  return (await resp.json()) as NovaServerStatus;
}

export async function requestNovaReply(params: {
  message: string;
  history: ChatMessage[];
  orders: AdOrder[];
  catalog: CatalogSettings;
  knowledge: NovaKnowledgeItem[];
  novaConfig: NovaConfig;
}): Promise<NovaReplyResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Utilisateur non authentifié.');
  }
  const idToken = await currentUser.getIdToken();

  const resp = await fetch(buildApiUrl('/api/nova/reply'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      message: params.message,
      history: params.history.slice(-12).map((m) => ({
        role: m.senderRole,
        text: m.text || (m.brief ? `Brief: ${m.brief.product || ''}` : ''),
      })),
      orders: params.orders.slice(0, 15).map((o) => ({
        id: o.id,
        pack: o.pack,
        prix: o.prix,
        status: o.status,
        pay: o.pay,
        prod: o.prod,
        biz: o.biz,
        nets: o.nets,
      })),
      catalog: {
        whatsapp: params.catalog.whatsapp,
        services: params.catalog.services,
        prix: params.catalog.prix,
        paiement: params.catalog.paiement,
      },
      knowledge: params.knowledge
        .filter((k) => k.active)
        .slice(0, 30)
        .map((k) => ({
          title: k.title,
          category: k.category,
          content: k.content,
        })),
      novaConfig: {
        aiName: params.novaConfig.aiName,
        provider: params.novaConfig.provider,
        mentionMukadev: params.novaConfig.mentionMukadev,
        personality: params.novaConfig.personality,
        systemInstructions: params.novaConfig.systemInstructions,
        handoffKeywords: params.novaConfig.handoffKeywords,
        handoffMessage: params.novaConfig.handoffMessage,
      },
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as Partial<NovaReplyResult> & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || `Erreur serveur NOVA AI (${resp.status}).`);
  }
  return {
    reply: String(data.reply || ''),
    shouldHandoff: Boolean(data.shouldHandoff),
    handoffReason: String(data.handoffReason || ''),
    model: String(data.model || 'gemini-helium'),
    provider: String(data.provider || 'gemini'),
    latencyMs: Number(data.latencyMs || 0),
  };
}
