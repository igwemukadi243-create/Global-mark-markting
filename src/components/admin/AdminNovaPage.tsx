import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRightLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Edit3,
  Loader2,
  MessageSquare,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteNovaKnowledgeItem,
  saveNovaConfig,
  saveNovaKnowledgeItem,
  updateConversationAiState,
} from '../../lib/adminApi';
import { fetchNovaStatus, requestNovaReply, type NovaServerStatus } from '../../lib/novaClient';
import type {
  AdOrder,
  CatalogSettings,
  Conversation,
  NovaConfig,
  NovaKnowledgeCategory,
  NovaKnowledgeItem,
  NovaLog,
  UserProfile,
} from '../../types';
import { SelectMenu, type SelectOption } from '../SelectMenu';
import { AnimatedCounter, GM_SPRING, TypingDots } from '../motion/MotionPrimitives';

interface AdminNovaPageProps {
  adminProfile: UserProfile;
  actorRoleLabel: string;
  novaConfig: NovaConfig;
  knowledge: NovaKnowledgeItem[];
  logs: NovaLog[];
  conversations: Conversation[];
  orders: AdOrder[];
  catalog: CatalogSettings;
  canEditNova: boolean;
  onOpenChat: (userId: string) => void;
}

type NovaTab = 'config' | 'knowledge' | 'sandbox' | 'logs';

const KB_CATEGORIES: SelectOption<NovaKnowledgeCategory>[] = [
  { value: 'service', label: 'Service / Offre' },
  { value: 'pricing', label: 'Tarifs & packs' },
  { value: 'procedure', label: 'Procédure commande' },
  { value: 'faq', label: 'FAQ' },
  { value: 'policy', label: 'Politique & garanties' },
  { value: 'custom', label: 'Information personnalisée' },
];

const PROVIDER_OPTIONS: SelectOption<'gemini' | 'compatible'>[] = [
  {
    value: 'gemini',
    label: 'Google Gemini (recommandé)',
    description: 'Clé gérée côté serveur via GEMINI_API_KEY',
  },
  {
    value: 'compatible',
    label: 'Fournisseur compatible OpenAI',
    description: 'Endpoint configuré côté serveur (COMPATIBLE_AI_*)',
  },
];

const MODE_OPTIONS: SelectOption<'auto' | 'manual'>[] = [
  {
    value: 'auto',
    label: 'Automatique (24h/24 · 7j/7)',
    description: 'NOVA répond immédiatement et transfère si nécessaire',
  },
  {
    value: 'manual',
    label: 'Manuel (suggestions admin)',
    description: 'NOVA propose des brouillons sans répondre seule aux clients',
  },
];

export const AdminNovaPage: React.FC<AdminNovaPageProps> = ({
  adminProfile,
  actorRoleLabel,
  novaConfig,
  knowledge,
  logs,
  conversations,
  orders,
  catalog,
  canEditNova,
  onOpenChat,
}) => {
  const [tab, setTab] = useState<NovaTab>('config');
  const [serverStatus, setServerStatus] = useState<NovaServerStatus | null>(null);
  const [statusError, setStatusError] = useState('');

  // Editable config state
  const [draft, setDraft] = useState<Omit<NovaConfig, 'updatedBy' | 'updatedAt'>>({
    enabled: novaConfig.enabled,
    mode: novaConfig.mode,
    provider: novaConfig.provider,
    aiName: novaConfig.aiName,
    mentionMukadev: novaConfig.mentionMukadev,
    personality: novaConfig.personality,
    systemInstructions: novaConfig.systemInstructions,
    welcomeMessage: novaConfig.welcomeMessage,
    handoffKeywords: novaConfig.handoffKeywords,
    handoffMessage: novaConfig.handoffMessage,
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [savedConfig, setSavedConfig] = useState(false);
  const [configError, setConfigError] = useState('');

  // Knowledge base modal
  const [kbModalOpen, setKbModalOpen] = useState(false);
  const [kbEditId, setKbEditId] = useState<string | undefined>(undefined);
  const [kbTitle, setKbTitle] = useState('');
  const [kbCategory, setKbCategory] = useState<NovaKnowledgeCategory>('faq');
  const [kbContent, setKbContent] = useState('');
  const [kbActive, setKbActive] = useState(true);
  const [kbSaving, setKbSaving] = useState(false);
  const [kbError, setKbError] = useState('');

  // Sandbox tester
  const [sandboxPrompt, setSandboxPrompt] = useState('');
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [sandboxError, setSandboxError] = useState('');
  const [sandboxResult, setSandboxResult] = useState<{
    reply: string;
    shouldHandoff: boolean;
    handoffReason: string;
    model: string;
    latencyMs: number;
  } | null>(null);

  // Logs filter
  const [logFilter, setLogFilter] = useState<'all' | 'escalated' | 'auto' | 'manual'>('all');

  useEffect(() => {
    setDraft({
      enabled: novaConfig.enabled,
      mode: novaConfig.mode,
      provider: novaConfig.provider,
      aiName: novaConfig.aiName,
      mentionMukadev: novaConfig.mentionMukadev,
      personality: novaConfig.personality,
      systemInstructions: novaConfig.systemInstructions,
      welcomeMessage: novaConfig.welcomeMessage,
      handoffKeywords: novaConfig.handoffKeywords,
      handoffMessage: novaConfig.handoffMessage,
    });
  }, [novaConfig]);

  useEffect(() => {
    fetchNovaStatus()
      .then((st) => {
        setServerStatus(st);
        setStatusError('');
      })
      .catch(() => {
        setStatusError('Serveur NOVA AI inaccessible pour le moment.');
      });
  }, []);

  const escalatedConversations = useMemo(
    () => conversations.filter((c) => c.aiHandoffStatus === 'escalated'),
    [conversations]
  );

  const filteredLogs = useMemo(() => {
    if (logFilter === 'escalated') return logs.filter((l) => l.escalated);
    if (logFilter === 'auto') return logs.filter((l) => l.mode === 'auto');
    if (logFilter === 'manual') return logs.filter((l) => l.mode === 'manual');
    return logs;
  }, [logs, logFilter]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditNova) return;
    setSavingConfig(true);
    setConfigError('');
    try {
      await saveNovaConfig(adminProfile, actorRoleLabel, draft);
      setSavedConfig(true);
      setTimeout(() => setSavedConfig(false), 2400);
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSavingConfig(false);
    }
  };

  const openNewKb = () => {
    setKbEditId(undefined);
    setKbTitle('');
    setKbCategory('faq');
    setKbContent('');
    setKbActive(true);
    setKbError('');
    setKbModalOpen(true);
  };

  const openEditKb = (item: NovaKnowledgeItem) => {
    setKbEditId(item.id);
    setKbTitle(item.title);
    setKbCategory(item.category);
    setKbContent(item.content);
    setKbActive(item.active);
    setKbError('');
    setKbModalOpen(true);
  };

  const handleSaveKb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kbTitle.trim() || !kbContent.trim()) {
      setKbError('Titre et contenu sont requis.');
      return;
    }
    setKbSaving(true);
    setKbError('');
    try {
      await saveNovaKnowledgeItem({
        actor: adminProfile,
        actorRole: actorRoleLabel,
        id: kbEditId,
        title: kbTitle,
        category: kbCategory,
        content: kbContent,
        active: kbActive,
      });
      setKbModalOpen(false);
    } catch (err) {
      setKbError(err instanceof Error ? err.message : 'Impossible d’enregistrer cet article.');
    } finally {
      setKbSaving(false);
    }
  };

  const handleDeleteKb = async (item: NovaKnowledgeItem) => {
    try {
      await deleteNovaKnowledgeItem(adminProfile, actorRoleLabel, item.id, item.title);
    } catch {
      // Handled via error boundary or UI toast
    }
  };

  const handleRunSandbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sandboxPrompt.trim() || sandboxBusy) return;
    setSandboxBusy(true);
    setSandboxError('');
    try {
      const res = await requestNovaReply({
        message: sandboxPrompt.trim(),
        history: [],
        orders: orders.slice(0, 3),
        catalog,
        knowledge,
        novaConfig: { ...draft, updatedBy: '', updatedAt: null },
      });
      setSandboxResult({
        reply: res.reply,
        shouldHandoff: res.shouldHandoff,
        handoffReason: res.handoffReason,
        model: res.model,
        latencyMs: res.latencyMs,
      });
    } catch (err) {
      setSandboxError(err instanceof Error ? err.message : 'Test NOVA AI impossible.');
    } finally {
      setSandboxBusy(false);
    }
  };

  const handleResolveEscalation = async (convId: string) => {
    await updateConversationAiState(convId, {
      aiHandoffStatus: 'resolved',
      aiAssignedAdmin: adminProfile.email,
    });
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500 transition-colors disabled:opacity-60';

  const providerReady =
    draft.provider === 'gemini'
      ? Boolean(serverStatus?.geminiConfigured)
      : Boolean(serverStatus?.compatibleConfigured);

  return (
    <div className="space-y-6">
      {/* KPI Header Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#24242F] border border-[#24242F] rounded-xl overflow-hidden">
        <div className="bg-[#121218] p-4 sm:p-5">
          <p className="text-[11px] font-medium text-[#71717A]">Statut NOVA AI</p>
          <p className="mt-1.5 text-lg font-display font-bold text-[#F4F4F5] flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                draft.enabled && providerReady ? 'bg-emerald-400' : draft.enabled ? 'bg-amber-400' : 'bg-[#52525B]'
              }`}
            />
            {draft.enabled ? (draft.mode === 'auto' ? 'Actif · Auto' : 'Actif · Manuel') : 'Désactivé'}
          </p>
        </div>
        <div className="bg-[#121218] p-4 sm:p-5">
          <p className="text-[11px] font-medium text-[#71717A]">Base de connaissances</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#F4F4F5] tabular-nums">
            <AnimatedCounter value={knowledge.filter((k) => k.active).length} formatLocale={false} />
            <span className="text-xs font-sans font-normal text-[#71717A] ml-1.5">
              / {knowledge.length} actifs
            </span>
          </p>
        </div>
        <div className="bg-[#121218] p-4 sm:p-5">
          <p className="text-[11px] font-medium text-[#71717A]">Réponses enregistrées</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#A78BFA] tabular-nums">
            <AnimatedCounter value={logs.length} formatLocale={false} />
          </p>
        </div>
        <div className="bg-[#121218] p-4 sm:p-5">
          <p className="text-[11px] font-medium text-[#71717A]">Transferts en attente</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            <AnimatedCounter value={escalatedConversations.length} formatLocale={false} />
          </p>
        </div>
      </div>

      {/* Server Provider Status Banner (NO API KEY INPUTS!) */}
      <div
        className={`rounded-xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
          statusError
            ? 'bg-rose-950/35 border-rose-800/50 text-rose-200'
            : providerReady
              ? 'bg-emerald-950/25 border-emerald-700/40 text-emerald-200'
              : 'bg-amber-950/30 border-amber-700/45 text-amber-200'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            {statusError ? (
              statusError
            ) : providerReady ? (
              <>
                <strong>Connexion serveur active</strong> ({draft.provider === 'gemini' ? serverStatus?.defaultModel : 'endpoint compatible'}). Les clés API restent protégées exclusivement côté serveur.
              </>
            ) : (
              <>
                <strong>Clé serveur requise :</strong> configurez{' '}
                <code className="font-mono">
                  {draft.provider === 'gemini' ? 'GEMINI_API_KEY' : 'COMPATIBLE_AI_API_KEY'}
                </code>{' '}
                dans l’environnement serveur pour activer les réponses en direct.
              </>
            )}
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-black/30 shrink-0">
          Mukadev Engine
        </span>
      </div>

      {/* Escalated Conversations Quick Alert */}
      {escalatedConversations.length > 0 && (
        <div className="bg-[#121218] border border-amber-700/45 rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
            <ArrowRightLeft className="w-4 h-4 text-amber-300" />
            <span>Conversations transférées par NOVA AI ({escalatedConversations.length})</span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {escalatedConversations.map((conv) => (
              <div
                key={conv.userId}
                className="rounded-lg bg-[#0B0B0F] border border-[#24242F] p-3 flex flex-col justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F4F4F5] truncate">{conv.userName}</p>
                  <p className="text-[11px] text-amber-200/90 mt-0.5 line-clamp-2">
                    {conv.aiHandoffReason || conv.lastMessage}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenChat(conv.userId)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <MessageSquare className="w-3 h-3" />
                    Ouvrir chat
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResolveEscalation(conv.userId)}
                    className="px-2.5 py-1.5 rounded-md bg-[#181822] border border-[#2C2C3B] hover:border-emerald-500/50 text-[#D4D4D8] text-[11px] cursor-pointer"
                    title="Marquer résolu"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#121218] border border-[#24242F] w-fit">
        {(
          [
            { id: 'config', label: 'Configuration', Icon: Sparkles },
            { id: 'knowledge', label: `Base de connaissances (${knowledge.length})`, Icon: BookOpen },
            { id: 'sandbox', label: 'Tester NOVA', Icon: Send },
            { id: 'logs', label: `Journal IA (${logs.length})`, Icon: ArrowRightLeft },
          ] as { id: NovaTab; label: string; Icon: React.ElementType }[]
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              tab === id
                ? 'text-[#F4F4F5]'
                : 'text-[#8E8E9E] hover:text-[#F4F4F5]'
            }`}
          >
            {tab === id && (
              <motion.span
                layoutId="novaTabPill"
                transition={GM_SPRING}
                className="absolute inset-0 rounded-lg bg-[#222232]"
              />
            )}
            <Icon className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: CONFIGURATION */}
      {tab === 'config' && (
        <form
          onSubmit={handleSaveConfig}
          className="bg-[#121218] border border-[#24242F] rounded-xl p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#24242F] pb-5">
            <div>
              <h2 className="font-display text-base font-bold text-[#F4F4F5]">
                Paramètres comportementaux de NOVA AI
              </h2>
              <p className="text-xs text-[#8E8E9E] mt-1">
                NOVA représente exclusivement Global Mark et répond uniquement à partir des tarifs officiels, procédures et commandes autorisées.
              </p>
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.enabled}
                disabled={!canEditNova}
                onChange={(e) => setDraft((p) => ({ ...p, enabled: e.target.checked }))}
                className="sr-only peer"
              />
              <span className="w-10 h-6 bg-[#24242F] peer-checked:bg-violet-600 rounded-full relative transition-colors after:content-[''] after:absolute after:top-1 after:left-1 after:w-4 after:h-4 after:bg-white after:rounded-full after:transition-transform peer-checked:after:translate-x-4" />
              <span className="text-xs font-semibold text-[#F4F4F5]">
                {draft.enabled ? 'Activée' : 'Désactivée'}
              </span>
            </label>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1.5">Mode de fonctionnement</label>
              <SelectMenu
                value={draft.mode}
                options={MODE_OPTIONS}
                onChange={(val) => setDraft((p) => ({ ...p, mode: val }))}
                disabled={!canEditNova}
              />
            </div>

            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1.5">Fournisseur IA côté serveur</label>
              <SelectMenu
                value={draft.provider}
                options={PROVIDER_OPTIONS}
                onChange={(val) => setDraft((p) => ({ ...p, provider: val }))}
                disabled={!canEditNova}
              />
            </div>

            <div>
              <label htmlFor="nova-name" className="block text-xs text-[#A1A1AA] mb-1.5">
                Nom affiché de l’assistant
              </label>
              <input
                id="nova-name"
                type="text"
                maxLength={60}
                disabled={!canEditNova}
                value={draft.aiName}
                onChange={(e) => setDraft((p) => ({ ...p, aiName: e.target.value }))}
                className={inputClass}
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2.5 text-xs text-[#D4D4D8] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEditNova}
                  checked={draft.mentionMukadev}
                  onChange={(e) => setDraft((p) => ({ ...p, mentionMukadev: e.target.checked }))}
                  className="accent-violet-600 w-4 h-4 rounded"
                />
                <span>Mentionner « propulsée par NOVA AI, une technologie de Mukadev »</span>
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="nova-personality" className="block text-xs text-[#A1A1AA] mb-1.5">
              Ton et personnalité
            </label>
            <input
              id="nova-personality"
              type="text"
              maxLength={400}
              disabled={!canEditNova}
              value={draft.personality}
              onChange={(e) => setDraft((p) => ({ ...p, personality: e.target.value }))}
              placeholder="Ex: Professionnel, chaleureux, concis et orienté conversion..."
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="nova-instructions" className="block text-xs text-[#A1A1AA] mb-1.5">
              Instructions système complémentaires
            </label>
            <textarea
              id="nova-instructions"
              rows={5}
              maxLength={4000}
              disabled={!canEditNova}
              value={draft.systemInstructions}
              onChange={(e) => setDraft((p) => ({ ...p, systemInstructions: e.target.value }))}
              placeholder="Précisez les règles commerciales, les horaires de réponse, ce que NOVA ne doit jamais promettre..."
              className={inputClass}
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="nova-welcome" className="block text-xs text-[#A1A1AA] mb-1.5">
                Message d’accueil dans le chat client
              </label>
              <textarea
                id="nova-welcome"
                rows={3}
                maxLength={500}
                disabled={!canEditNova}
                value={draft.welcomeMessage}
                onChange={(e) => setDraft((p) => ({ ...p, welcomeMessage: e.target.value }))}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="nova-handoff-msg" className="block text-xs text-[#A1A1AA] mb-1.5">
                Message envoyé lors d’un transfert vers un admin
              </label>
              <textarea
                id="nova-handoff-msg"
                rows={3}
                maxLength={500}
                disabled={!canEditNova}
                value={draft.handoffMessage}
                onChange={(e) => setDraft((p) => ({ ...p, handoffMessage: e.target.value }))}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="nova-keywords" className="block text-xs text-[#A1A1AA] mb-1.5">
              Mots-clés déclenchant un transfert automatique vers un administrateur (séparés par virgule)
            </label>
            <input
              id="nova-keywords"
              type="text"
              maxLength={500}
              disabled={!canEditNova}
              value={draft.handoffKeywords}
              onChange={(e) => setDraft((p) => ({ ...p, handoffKeywords: e.target.value }))}
              placeholder="remboursement, réclamation, plainte, humain, responsable, arnaque, litige"
              className={inputClass}
            />
          </div>

          {configError && (
            <p role="alert" className="text-xs text-rose-200 bg-rose-950/60 border border-rose-800/60 rounded-lg px-4 py-2.5">
              {configError}
            </p>
          )}

          {canEditNova && (
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#24242F]">
              {savedConfig && (
                <span className="animate-badge-pop inline-flex items-center gap-1 text-xs text-emerald-300">
                  <Check className="w-3.5 h-3.5" />
                  Configuration enregistrée
                </span>
              )}
              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{savingConfig ? 'Enregistrement...' : 'Enregistrer la configuration'}</span>
              </button>
            </div>
          )}
        </form>
      )}

      {/* TAB 2: KNOWLEDGE BASE */}
      {tab === 'knowledge' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#8E8E9E]">
              Ajoutez vos FAQ, procédures Mobile Money, délais de création ou politiques de remboursement. NOVA s’appuie strictement sur ces articles et le catalogue officiel.
            </p>
            {canEditNova && (
              <button
                type="button"
                onClick={openNewKb}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter un article
              </button>
            )}
          </div>

          {knowledge.length === 0 ? (
            <div className="bg-[#121218] border border-[#24242F] rounded-xl p-10 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-[#52525B] mx-auto" />
              <p className="text-sm font-medium text-[#F4F4F5]">Aucun article personnalisé</p>
              <p className="text-xs text-[#71717A] max-w-md mx-auto">
                NOVA connaît déjà automatiquement vos services, packs, tarifs et numéros Mobile Money depuis le catalogue. Ajoutez ici des réponses FAQ et règles supplémentaires.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {knowledge.map((item, idx) => (
                <article
                  key={item.id}
                  style={{ animationDelay: `${Math.min(idx * 30, 200)}ms` }}
                  className="animate-row-in bg-[#121218] border border-[#24242F] rounded-xl p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#A78BFA]">
                          {KB_CATEGORIES.find((c) => c.value === item.category)?.label || item.category}
                        </span>
                        <h3 className="text-sm font-semibold text-[#F4F4F5] mt-0.5">{item.title}</h3>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border shrink-0 ${
                          item.active
                            ? 'bg-emerald-950/40 border-emerald-700/40 text-emerald-300'
                            : 'bg-[#181822] border-[#2C2C3B] text-[#71717A]'
                        }`}
                      >
                        {item.active ? 'Actif' : 'Inactif'}
                      </span>
                    </div>
                    <p className="text-xs text-[#A1A1AA] whitespace-pre-wrap leading-relaxed line-clamp-4">
                      {item.content}
                    </p>
                  </div>

                  {canEditNova && (
                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#24242F]">
                      <button
                        type="button"
                        onClick={() => openEditKb(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#181822] border border-[#2C2C3B] hover:border-violet-500/50 text-xs text-[#E4E4E7] cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        Modifier
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteKb(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-950/35 border border-rose-800/45 hover:bg-rose-900/45 text-xs text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Supprimer
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SANDBOX */}
      {tab === 'sandbox' && (
        <div className="bg-[#121218] border border-[#24242F] rounded-xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#F4F4F5]">
              Simulateur NOVA AI
            </h2>
            <p className="text-xs text-[#8E8E9E] mt-1">
              Testez comment NOVA répond à une question client avec vos instructions et votre catalogue réels.
            </p>
          </div>

          <form onSubmit={handleRunSandbox} className="space-y-3">
            <textarea
              rows={3}
              value={sandboxPrompt}
              onChange={(e) => setSandboxPrompt(e.target.value)}
              placeholder="Ex: Bonjour, combien coûte le pack Business et comment payer par Orange Money ?"
              className={inputClass}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {[
                  'Quels sont vos tarifs ?',
                  'Comment payer par M-Pesa ?',
                  'Je veux un remboursement immédiat',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setSandboxPrompt(sample)}
                    className="text-[11px] px-2.5 py-1 rounded-md bg-[#181822] border border-[#24242F] hover:border-[#3A3A4A] text-[#D4D4D8] cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={sandboxBusy || !sandboxPrompt.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                {sandboxBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Lancer le test
              </button>
            </div>
          </form>

          {sandboxError && (
            <p role="alert" className="text-xs text-rose-200 bg-rose-950/55 border border-rose-800/55 rounded-lg px-4 py-2.5">
              {sandboxError}
            </p>
          )}

          {sandboxBusy && (
            <div className="animate-fade-in rounded-xl bg-[#0B0B0F] border border-[#24242F] px-4 py-3 text-xs text-[#C4B5FD]">
              <TypingDots label="NOVA AI prépare sa réponse..." />
            </div>
          )}

          {sandboxResult && !sandboxBusy && (
            <div className="animate-fade-in rounded-xl bg-[#0B0B0F] border border-[#24242F] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#71717A] font-mono">
                <span className="inline-flex items-center gap-1.5 text-[#C4B5FD]">
                  <Sparkles className="w-3.5 h-3.5" />
                  {sandboxResult.model}
                </span>
                <span>{sandboxResult.latencyMs} ms</span>
              </div>

              {sandboxResult.shouldHandoff && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-950/40 border border-amber-700/45 text-xs text-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    <strong>Transfert déclenché :</strong> {sandboxResult.handoffReason || 'Escalade humaine recommandée'}
                  </span>
                </div>
              )}

              <p className="text-sm text-[#F4F4F5] whitespace-pre-wrap leading-relaxed">
                {sandboxResult.reply}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: LOGS */}
      {tab === 'logs' && (
        <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#24242F] flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-sm font-bold text-[#F4F4F5]">
              Historique des réponses NOVA AI
            </h2>
            <div className="w-48">
              <SelectMenu
                size="sm"
                value={logFilter}
                options={[
                  { value: 'all', label: `Toutes (${logs.length})` },
                  { value: 'escalated', label: `Transferts (${logs.filter((l) => l.escalated).length})` },
                  { value: 'auto', label: `Auto (${logs.filter((l) => l.mode === 'auto').length})` },
                  { value: 'manual', label: `Manuel (${logs.filter((l) => l.mode === 'manual').length})` },
                ]}
                onChange={setLogFilter}
              />
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <p className="p-10 text-center text-xs text-[#71717A]">
              Aucune interaction enregistrée pour ce filtre.
            </p>
          ) : (
            <div className="divide-y divide-[#24242F]">
              {filteredLogs.map((entry, idx) => (
                <div
                  key={entry.id}
                  style={{ animationDelay: `${Math.min(idx * 25, 180)}ms` }}
                  className="animate-row-in p-4 sm:p-5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[#F4F4F5]">{entry.userName || 'Client'}</span>
                      <span className="font-mono px-1.5 py-0.5 rounded bg-[#181822] border border-[#24242F] text-[#A78BFA]">
                        {entry.mode}
                      </span>
                      {entry.escalated && (
                        <span className="font-mono px-1.5 py-0.5 rounded bg-amber-950/55 border border-amber-700/45 text-amber-300">
                          Escaladé
                        </span>
                      )}
                      <span className="font-mono text-[#71717A]">
                        {entry.model} · {entry.latencyMs} ms
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[#71717A]">
                        {entry.createdAt?.toDate?.()?.toLocaleString('fr-FR', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        }) || '—'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenChat(entry.conversationId)}
                        className="text-[#A78BFA] hover:underline cursor-pointer"
                      >
                        Voir chat
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#A1A1AA]">
                    <strong className="text-[#D4D4D8]">Client :</strong> {entry.userPrompt}
                  </p>
                  <p className="text-xs text-[#E4E4E7] bg-[#0B0B0F] border border-[#24242F] rounded-lg px-3 py-2">
                    <strong className="text-[#C4B5FD]">NOVA :</strong> {entry.aiReply}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Knowledge Base Editor Modal */}
      {kbModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSaveKb}
            className="w-full max-w-lg bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-4 max-h-[90dvh] overflow-y-auto studio-scroll"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
                {kbEditId ? 'Modifier l’article' : 'Nouvel article de connaissances'}
              </h3>
              <button
                type="button"
                onClick={() => setKbModalOpen(false)}
                className="text-[#71717A] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#A1A1AA] mb-1">Titre *</label>
                <input
                  type="text"
                  maxLength={160}
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  placeholder="Ex: Délai de lancement d’une campagne"
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Catégorie</label>
                <SelectMenu value={kbCategory} options={KB_CATEGORIES} onChange={setKbCategory} />
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Contenu officiel *</label>
                <textarea
                  rows={5}
                  maxLength={3000}
                  value={kbContent}
                  onChange={(e) => setKbContent(e.target.value)}
                  placeholder="Rédigez la réponse exacte et validée que NOVA doit utiliser..."
                  className={inputClass}
                  required
                />
              </div>
              <label className="inline-flex items-center gap-2 text-[#D4D4D8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={kbActive}
                  onChange={(e) => setKbActive(e.target.checked)}
                  className="accent-violet-600"
                />
                <span>Article actif (inclus dans le contexte de NOVA AI)</span>
              </label>
            </div>

            {kbError && <p className="text-xs text-rose-300">{kbError}</p>}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setKbModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs text-[#E4E4E7] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={kbSaving}
                className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {kbSaving ? 'Sauvegarde...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
