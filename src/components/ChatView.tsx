import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  ArrowRightLeft,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { CONFIG } from '../config';
import {
  logNovaInteraction,
  updateConversationAiState,
  writeAuditLog,
} from '../lib/adminApi';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ensureConversation,
  markConversationRead,
  sendChatMessage,
  uploadChatFile,
} from '../lib/firestoreApi';
import { requestNovaReply } from '../lib/novaClient';
import type {
  AdOrder,
  CatalogSettings,
  ChatMessage,
  Conversation,
  NovaConfig,
  NovaKnowledgeItem,
  ObjectiveType,
  SenderRole,
  UserProfile,
} from '../types';
import { SelectMenu, type SelectOption } from './SelectMenu';
import { GM_EASE, TypingDots } from './motion/MotionPrimitives';

interface ChatViewProps {
  conversationId: string;
  currentUser: UserProfile;
  role: SenderRole;
  headerTitle: string;
  headerSubtitle: string;
  targetProfileSnapshot?: Pick<Conversation, 'userEmail' | 'userName' | 'userBiz' | 'userWhatsapp'>;
  compact?: boolean;
  onBack?: () => void;
  novaConfig?: NovaConfig;
  novaKnowledge?: NovaKnowledgeItem[];
  catalog?: CatalogSettings;
  clientOrders?: AdOrder[];
  conversationMeta?: Conversation | null;
  actorRoleLabel?: string;
}

function getDateLabel(msg: ChatMessage): string {
  if (!msg.createdAt) return 'Aujourd’hui';
  const d = msg.createdAt.toDate();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (msgDay === today) return 'Aujourd’hui';
  if (today - msgDay === 86400000) return 'Hier';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

export const ChatView: React.FC<ChatViewProps> = ({
  conversationId,
  currentUser,
  role,
  headerTitle,
  headerSubtitle,
  targetProfileSnapshot,
  compact = false,
  onBack,
  novaConfig,
  novaKnowledge = [],
  catalog,
  clientOrders = [],
  conversationMeta = null,
  actorRoleLabel = 'admin',
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [chatError, setChatError] = useState('');
  const [aiThinking, setAiThinking] = useState(false);
  const [aiBusyAdmin, setAiBusyAdmin] = useState(false);

  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [briefOpen, setBriefOpen] = useState(false);
  const [briefProd, setBriefProd] = useState('');
  const [briefPrice, setBriefPrice] = useState('');
  const [briefCity, setBriefCity] = useState('Kinshasa');
  const [briefObj, setBriefObj] = useState<ObjectiveType>('Vendre');
  const [briefLink, setBriefLink] = useState(currentUser.whatsapp || '');
  const [briefPack, setBriefPack] = useState('Business (60$)');
  const [briefNote, setBriefNote] = useState('');

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [extUrl, setExtUrl] = useState('');
  const [extName, setExtName] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const attachRef = useRef<HTMLDivElement | null>(null);

  const briefPackOptions: SelectOption<string>[] = useMemo(
    () =>
      (catalog?.prix || CONFIG.prix).map((p) => ({
        value: `${p.nom} (${p.prix}$)`,
        label: `Pack ${p.nom}`,
        meta: `${p.prix}$`,
        description: `${p.reseaux} · ${p.duree}`,
      })),
    [catalog]
  );

  const objectiveOptions: SelectOption<ObjectiveType>[] = useMemo(
    () => CONFIG.objectives.map((o) => ({ value: o, label: o })),
    []
  );

  useEffect(() => {
    if (!briefOpen && !linkModalOpen && !attachMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBriefOpen(false);
        setLinkModalOpen(false);
        setAttachMenuOpen(false);
      }
    };
    const onOutside = (e: MouseEvent) => {
      if (attachMenuOpen && attachRef.current && !attachRef.current.contains(e.target as Node)) {
        setAttachMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [briefOpen, linkModalOpen, attachMenuOpen]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setChatError('');

    const init = async () => {
      if (role === 'client') {
        await ensureConversation(currentUser);
      }
      if (active) {
        markConversationRead(conversationId, role).catch(() => {});
      }
    };
    init().catch(() => {});

    const path = `conversations/${conversationId}/messages`;
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'asc'),
      limit(150)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          docId: d.id,
          ...(d.data() as ChatMessage),
        }));
        setMessages(list);
        setLoading(false);
        markConversationRead(conversationId, role).catch(() => {});
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [conversationId, role, currentUser]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const triggerClientNovaAutoReply = async (
    clientText: string,
    historySnapshot: ChatMessage[]
  ) => {
    if (
      role !== 'client' ||
      !novaConfig?.enabled ||
      novaConfig.mode !== 'auto' ||
      !catalog ||
      conversationMeta?.aiMode === 'human'
    ) {
      return;
    }

    setAiThinking(true);
    try {
      const result = await requestNovaReply({
        message: clientText,
        history: historySnapshot,
        orders: clientOrders,
        catalog,
        knowledge: novaKnowledge,
        novaConfig,
      });

      const aiLabel = novaConfig.aiName || 'NOVA AI';
      if (result.reply) {
        await sendChatMessage({
          conversationId,
          senderId: currentUser.uid,
          senderRole: 'ai',
          senderName: aiLabel,
          type: 'text',
          text: result.reply,
        });
      }

      await logNovaInteraction({
        conversationId,
        userId: currentUser.uid,
        userName: currentUser.name,
        userPrompt: clientText,
        aiReply: result.reply,
        mode: 'auto',
        model: result.model,
        escalated: result.shouldHandoff,
        handoffReason: result.handoffReason,
        latencyMs: result.latencyMs,
      });

      if (result.shouldHandoff) {
        const handoffText =
          novaConfig.handoffMessage ||
          'Je transfère immédiatement votre demande à un administrateur Global Mark pour une prise en charge personnalisée.';
        await updateConversationAiState(conversationId, {
          aiMode: 'human',
          aiHandoffStatus: 'escalated',
          aiHandoffReason: result.handoffReason || 'Transfert automatique demandé',
        });
        await sendChatMessage({
          conversationId,
          senderId: currentUser.uid,
          senderRole: 'ai',
          senderName: aiLabel,
          type: 'handoff',
          text: handoffText,
        });
        await writeAuditLog({
          actor: currentUser,
          actorRole: 'client',
          category: 'nova',
          action: 'Transfert conversation vers admin',
          targetType: 'conversation',
          targetId: conversationId,
          details: result.handoffReason || 'Escalade automatique détectée par NOVA AI',
          severity: 'warning',
        });
      }
    } catch {
      // Silently fail so human admins still see the client message normally
    } finally {
      setAiThinking(false);
    }
  };

  const handleToggleAiMode = async () => {
    if (role !== 'admin' || aiBusyAdmin) return;
    const nextMode = conversationMeta?.aiMode === 'human' ? 'auto' : 'human';
    setAiBusyAdmin(true);
    setChatError('');
    try {
      await updateConversationAiState(conversationId, {
        aiMode: nextMode,
        aiAssignedAdmin: nextMode === 'human' ? currentUser.email : '',
        ...(nextMode === 'auto' ? { aiHandoffStatus: 'none', aiHandoffReason: '' } : {}),
      });
      await writeAuditLog({
        actor: currentUser,
        actorRole: actorRoleLabel,
        category: 'nova',
        action: nextMode === 'human' ? 'Prise en main manuelle du chat' : 'Réactivation NOVA AI auto',
        targetType: 'conversation',
        targetId: conversationId,
        details: `Client: ${headerTitle}`,
      });
    } catch {
      setChatError('Impossible de modifier le mode NOVA AI pour cette conversation.');
    } finally {
      setAiBusyAdmin(false);
    }
  };

  const handleResolveHandoff = async () => {
    if (role !== 'admin' || aiBusyAdmin) return;
    setAiBusyAdmin(true);
    setChatError('');
    try {
      await updateConversationAiState(conversationId, {
        aiHandoffStatus: 'resolved',
        aiAssignedAdmin: currentUser.email,
      });
    } catch {
      setChatError('Impossible de marquer le transfert comme résolu.');
    } finally {
      setAiBusyAdmin(false);
    }
  };

  const handleSuggestNovaDraft = async () => {
    if (role !== 'admin' || aiBusyAdmin || !novaConfig || !catalog) return;
    const lastClientMsg = [...messages].reverse().find((m) => m.senderRole === 'client');
    const promptText =
      lastClientMsg?.text ||
      (lastClientMsg?.brief ? `Brief produit: ${lastClientMsg.brief.product || ''}` : '') ||
      'Bonjour, comment puis-je aider ce client ?';
    setAiBusyAdmin(true);
    setChatError('');
    try {
      const result = await requestNovaReply({
        message: promptText,
        history: messages,
        orders: clientOrders,
        catalog,
        knowledge: novaKnowledge,
        novaConfig,
      });
      setText(result.reply);
      await logNovaInteraction({
        conversationId,
        userId: conversationId,
        userName: headerTitle,
        userPrompt: promptText,
        aiReply: result.reply,
        mode: 'manual',
        model: result.model,
        escalated: result.shouldHandoff,
        handoffReason: result.handoffReason,
        latencyMs: result.latencyMs,
      });
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Suggestion NOVA AI indisponible pour le moment.'
      );
    } finally {
      setAiBusyAdmin(false);
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setChatError('');
    try {
      await sendChatMessage({
        conversationId,
        senderId: currentUser.uid,
        senderRole: role,
        senderName: currentUser.name,
        type: 'text',
        text: clean,
        profileSnapshot: targetProfileSnapshot || {
          userEmail: currentUser.email,
          userName: currentUser.name,
          userBiz: currentUser.biz,
          userWhatsapp: currentUser.whatsapp,
        },
      });
      setText('');
      if (role === 'client') {
        void triggerClientNovaAutoReply(clean, messages);
      }
    } catch {
      setChatError('Envoi impossible. Vérifiez votre connexion et réessayez.');
    } finally {
      setSending(false);
    }
  };

  const handleSendBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!briefProd.trim() || !briefPrice.trim() || sending) {
      setChatError('Indiquez au moins le produit/service et son prix.');
      return;
    }
    setSending(true);
    setChatError('');
    try {
      await sendChatMessage({
        conversationId,
        senderId: currentUser.uid,
        senderRole: role,
        senderName: currentUser.name,
        type: 'brief',
        text: briefNote.trim() || 'Voici les informations pour préparer ma publicité.',
        brief: {
          pack: briefPack,
          product: briefProd.trim(),
          price: briefPrice.trim(),
          city: briefCity.trim(),
          objective: briefObj,
          link: briefLink.trim(),
        },
        profileSnapshot: targetProfileSnapshot || {
          userEmail: currentUser.email,
          userName: currentUser.name,
          userBiz: currentUser.biz,
          userWhatsapp: currentUser.whatsapp,
        },
      });
      setBriefOpen(false);
      setBriefProd('');
      setBriefPrice('');
      setBriefNote('');
    } catch {
      setChatError('Impossible d’envoyer le brief publicitaire.');
    } finally {
      setSending(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setChatError('');
    try {
      const uploaded = await uploadChatFile(conversationId, file);
      await sendChatMessage({
        conversationId,
        senderId: currentUser.uid,
        senderRole: role,
        senderName: currentUser.name,
        type: 'attachment',
        text: '',
        attachmentUrl: uploaded.url,
        attachmentName: uploaded.name,
        attachmentMime: uploaded.mime,
        profileSnapshot: targetProfileSnapshot || {
          userEmail: currentUser.email,
          userName: currentUser.name,
          userBiz: currentUser.biz,
          userWhatsapp: currentUser.whatsapp,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setChatError(
        msg.includes('5 Mo')
          ? msg
          : 'Le téléversement direct est indisponible. Vous pouvez coller un lien Drive ou photo.'
      );
      setLinkModalOpen(true);
    } finally {
      setUploading(false);
    }
  };

  const handleSendLinkAttachment = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = extUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      setChatError('Entrez un lien complet commençant par https://');
      return;
    }
    setSending(true);
    setChatError('');
    try {
      await sendChatMessage({
        conversationId,
        senderId: currentUser.uid,
        senderRole: role,
        senderName: currentUser.name,
        type: 'attachment',
        text: extName.trim() || 'Lien vers visuel / média',
        attachmentUrl: url,
        attachmentName: extName.trim() || 'Ouvrir la ressource',
        attachmentMime: 'text/uri-list',
        profileSnapshot: targetProfileSnapshot || {
          userEmail: currentUser.email,
          userName: currentUser.name,
          userBiz: currentUser.biz,
          userWhatsapp: currentUser.whatsapp,
        },
      });
      setExtUrl('');
      setExtName('');
      setLinkModalOpen(false);
    } catch {
      setChatError('Impossible d’envoyer ce lien.');
    } finally {
      setSending(false);
    }
  };

  const formatTime = (msg: ChatMessage) => {
    if (!msg.createdAt) return 'Envoi...';
    return msg.createdAt.toDate().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const chips = role === 'admin' ? CONFIG.adminQuickReplies : CONFIG.clientQuickChips;
  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500 transition-colors';

  return (
    <div
      className={`flex flex-col bg-[#121218] overflow-hidden min-h-0 ${
        compact
          ? 'h-[600px] sm:h-[640px] border border-[#24242F] rounded-xl'
          : 'flex-1 h-full w-full md:h-[calc(100dvh-160px)] md:min-h-[520px] md:max-h-[760px] md:border md:border-[#24242F] md:rounded-xl md:max-w-4xl md:mx-auto'
      }`}
    >
      {/* Chat header */}
      <div className="shrink-0 px-4 sm:px-5 py-3 bg-[#16161F] border-b border-[#24242F] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Retour aux conversations"
              className="lg:hidden -ml-1 w-9 h-9 rounded-lg hover:bg-[#222230] text-[#D4D4D8] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div className="w-9 h-9 rounded-full bg-[#242433] border border-[#343448] text-[#F4F4F5] font-display font-semibold text-xs flex items-center justify-center shrink-0">
            {headerTitle.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-[#F4F4F5] truncate leading-snug">
              {headerTitle}
            </h2>
            <p className="text-[11px] text-[#8E8E9E] truncate leading-snug">{headerSubtitle}</p>
          </div>
        </div>

        {role === 'client' && (
          <button
            type="button"
            onClick={() => setBriefOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>Brief pub</span>
          </button>
        )}
      </div>

      {/* Admin NOVA AI Control Bar */}
      {role === 'admin' && novaConfig && (
        <div className="shrink-0 px-4 py-2 bg-[#12121A] border-b border-[#24242F] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles
              className={`w-3.5 h-3.5 shrink-0 ${
                conversationMeta?.aiMode === 'human' ? 'text-amber-300' : 'text-[#A78BFA]'
              }`}
            />
            <span className="text-[#D4D4D8] truncate">
              {conversationMeta?.aiMode === 'human'
                ? 'Mode humain actif (NOVA en pause)'
                : novaConfig.enabled && novaConfig.mode === 'auto'
                  ? 'NOVA AI en réponse automatique'
                  : 'NOVA AI en mode manuel'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={aiBusyAdmin || !catalog}
              onClick={handleSuggestNovaDraft}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-violet-600/20 border border-violet-500/40 hover:bg-violet-600/30 text-[#C4B5FD] text-[11px] font-medium disabled:opacity-40 cursor-pointer"
            >
              {aiBusyAdmin ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              <span>Suggérer NOVA</span>
            </button>

            <button
              type="button"
              disabled={aiBusyAdmin}
              onClick={handleToggleAiMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 ${
                conversationMeta?.aiMode === 'human'
                  ? 'bg-[#181822] border-[#2C2C3B] text-[#E4E4E7] hover:border-violet-500/50'
                  : 'bg-amber-950/40 border-amber-700/50 text-amber-200 hover:bg-amber-900/40'
              }`}
            >
              {conversationMeta?.aiMode === 'human' ? (
                <>
                  <Sparkles className="w-3 h-3" />
                  <span>Activer auto</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3 h-3" />
                  <span>Reprendre</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Escalated Handoff Banner for Admin */}
      <AnimatePresence>
        {role === 'admin' && conversationMeta?.aiHandoffStatus === 'escalated' && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: GM_EASE }}
            className="shrink-0 px-4 py-2.5 bg-amber-950/45 border-b border-amber-700/50 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100"
          >
            <div className="flex items-center gap-2 min-w-0">
              <ArrowRightLeft className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">
                <strong>Transfert NOVA AI :</strong>{' '}
                {conversationMeta.aiHandoffReason || 'Demande nécessitant un administrateur'}
              </span>
            </div>
            <button
              type="button"
              disabled={aiBusyAdmin}
              onClick={handleResolveHandoff}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-600/30 text-[11px] font-medium cursor-pointer shrink-0"
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>Marquer résolu</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Message thread */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 sm:px-5 py-5 space-y-2.5 bg-[#0B0B0F]">
        {role === 'client' && (
          <div className="max-w-[90%] sm:max-w-[78%] bg-[#14141C] border border-[#24242F] rounded-2xl rounded-bl-sm px-4 py-3 text-sm text-[#E4E4E7] leading-relaxed mb-3 animate-fade-in">
            {novaConfig?.enabled && novaConfig.welcomeMessage
              ? novaConfig.welcomeMessage
              : 'Bienvenue sur Global Mark. Pour préparer votre publicité, envoyez ici : ce que vous vendez, votre prix, votre ville cible, votre lien ou WhatsApp, et vos photos.'}
          </div>
        )}

        {loading ? (
          <div className="space-y-3 py-6">
            <div className="h-12 w-2/3 rounded-xl gm-skeleton" />
            <div className="h-12 w-1/2 ml-auto rounded-xl gm-skeleton" />
            <div className="h-10 w-3/5 rounded-xl gm-skeleton" />
          </div>
        ) : messages.length === 0 ? (
          <p className="text-center text-xs text-[#71717A] py-12">
            Aucun message pour le moment.
          </p>
        ) : (
          messages.map((msg, idx) => {
            const isMine = msg.senderRole === role;
            const isAi = msg.senderRole === 'ai';
            const isHandoff = msg.type === 'handoff';
            const prev = idx > 0 ? messages[idx - 1] : null;
            const dateLabel = getDateLabel(msg);
            const showDate = !prev || getDateLabel(prev) !== dateLabel;
            const isSameSender =
              !showDate && prev && prev.senderRole === msg.senderRole && prev.type !== 'handoff';
            const isImage =
              msg.attachmentUrl && msg.attachmentMime && msg.attachmentMime.startsWith('image/');

            if (isHandoff) {
              return (
                <React.Fragment key={msg.docId || `${msg.senderId}_${idx}`}>
                  {showDate && (
                    <div className="py-3 flex items-center justify-center">
                      <span className="text-[11px] text-[#71717A] font-medium px-3 py-1 rounded-full bg-[#121218] border border-[#20202B]">
                        {dateLabel}
                      </span>
                    </div>
                  )}
                  <div className="py-2 flex justify-center">
                    <div className="max-w-md flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-amber-950/35 border border-amber-700/45 text-xs text-amber-100 leading-relaxed">
                      <ArrowRightLeft className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                      <span>{msg.text}</span>
                    </div>
                  </div>
                </React.Fragment>
              );
            }

            return (
              <React.Fragment key={msg.docId || `${msg.senderId}_${idx}`}>
                {showDate && (
                  <div className="py-3 flex items-center justify-center">
                    <span className="text-[11px] text-[#71717A] font-medium px-3 py-1 rounded-full bg-[#121218] border border-[#20202B]">
                      {dateLabel}
                    </span>
                  </div>
                )}

                <motion.div
                  initial={{ opacity: 0, x: isMine ? 8 : -8, y: 4 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  transition={{ duration: 0.2, ease: GM_EASE }}
                  className={`flex flex-col ${
                    isMine ? 'items-end' : 'items-start'
                  } ${isSameSender ? 'mt-1' : 'mt-3'}`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[74%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed space-y-2 ${
                      isMine
                        ? `bg-violet-600 text-white ${isSameSender ? 'rounded-tr-md' : 'rounded-br-sm'}`
                        : isAi
                          ? `bg-[#161326] border border-violet-500/35 text-[#F4F4F5] ${isSameSender ? 'rounded-tl-md' : 'rounded-bl-sm'}`
                          : `bg-[#14141C] border border-[#24242F] text-[#F4F4F5] ${isSameSender ? 'rounded-tl-md' : 'rounded-bl-sm'}`
                    }`}
                  >
                    {isAi && !isSameSender && (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#C4B5FD] pb-0.5">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span>{msg.senderName || 'NOVA AI'}</span>
                        {novaConfig?.mentionMukadev !== false && (
                          <span className="text-[10px] text-[#8E8E9E] font-normal">
                            · technologie Mukadev
                          </span>
                        )}
                      </div>
                    )}

                    {msg.brief && (
                      <dl
                        className={`rounded-xl p-3 text-xs grid grid-cols-1 gap-1.5 ${
                          isMine
                            ? 'bg-black/25 text-violet-50'
                            : 'bg-[#0B0B0F] border border-[#24242F] text-[#D4D4D8]'
                        }`}
                      >
                        <div className="pb-1.5 mb-0.5 border-b border-white/10 font-semibold text-white">
                          {msg.type === 'order' && msg.brief.orderId
                            ? `Commande ${msg.brief.orderId}`
                            : 'Brief publicitaire'}
                          {msg.brief.pack ? ` · ${msg.brief.pack}` : ''}
                        </div>
                        {msg.brief.product && (
                          <div className="flex gap-2">
                            <dt className="opacity-65 shrink-0">Produit :</dt>
                            <dd className="font-medium text-white break-words min-w-0">
                              {msg.brief.product}
                            </dd>
                          </div>
                        )}
                        {msg.brief.price && (
                          <div className="flex gap-2">
                            <dt className="opacity-65 shrink-0">Prix :</dt>
                            <dd className="font-mono font-semibold text-white tabular-nums">
                              {msg.brief.price}
                            </dd>
                          </div>
                        )}
                        {msg.brief.city && (
                          <div className="flex gap-2">
                            <dt className="opacity-65 shrink-0">Cible :</dt>
                            <dd className="break-words min-w-0">{msg.brief.city}</dd>
                          </div>
                        )}
                        {msg.brief.objective && (
                          <div className="flex gap-2">
                            <dt className="opacity-65 shrink-0">Objectif :</dt>
                            <dd>{msg.brief.objective}</dd>
                          </div>
                        )}
                        {msg.brief.networks && (
                          <div className="flex gap-2">
                            <dt className="opacity-65 shrink-0">Réseaux :</dt>
                            <dd className="break-words min-w-0">{msg.brief.networks}</dd>
                          </div>
                        )}
                        {msg.brief.link && (
                          <div className="flex gap-2">
                            <dt className="opacity-65 shrink-0">Lien :</dt>
                            <dd className="break-all min-w-0">{msg.brief.link}</dd>
                          </div>
                        )}
                      </dl>
                    )}

                    {isImage && msg.attachmentUrl && (
                      <a
                        href={msg.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block rounded-xl overflow-hidden border border-white/10"
                      >
                        <img
                          src={msg.attachmentUrl}
                          alt={msg.attachmentName || 'Image envoyée'}
                          referrerPolicy="no-referrer"
                          className="max-h-60 w-full object-cover"
                        />
                      </a>
                    )}

                    {!isImage && msg.attachmentUrl && (
                      <a
                        href={msg.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`inline-flex items-center gap-2 text-xs underline break-all ${
                          isMine ? 'text-white' : 'text-[#A78BFA]'
                        }`}
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        {msg.attachmentName || msg.attachmentUrl}
                      </a>
                    )}

                    {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}

                    <p
                      className={`text-[10px] font-mono tabular-nums ${
                        isMine ? 'text-violet-100/75 text-right' : 'text-[#71717A]'
                      }`}
                    >
                      {!isSameSender && (
                        <>
                          {msg.senderRole === 'admin'
                            ? 'Global Mark'
                            : isAi
                              ? msg.senderName || 'NOVA AI'
                              : msg.senderName.split(' ')[0]}{' '}
                          ·{' '}
                        </>
                      )}
                      {formatTime(msg)}
                    </p>
                  </div>
                </motion.div>
              </React.Fragment>
            );
          })
        )}
        <AnimatePresence>
          {aiThinking && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.18, ease: GM_EASE }}
              className="flex items-start mt-3"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-[#161326] border border-violet-500/35 text-xs text-[#C4B5FD]">
                <TypingDots label={`${novaConfig?.aiName || 'NOVA AI'} rédige une réponse...`} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={scrollEndRef} />
      </div>

      {/* Quick chips strip */}
      <div className="shrink-0 px-3 sm:px-4 py-2 border-t border-[#24242F] bg-[#111118] flex gap-2 overflow-x-auto no-scrollbar">
        {chips.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => setText(chip)}
            className="text-xs px-3 py-1.5 rounded-lg bg-[#181822] border border-[#24242F] hover:border-[#3F3F52] text-[#D4D4D8] hover:text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            {chip.length > 42 ? `${chip.slice(0, 42)}…` : chip}
          </button>
        ))}
      </div>

      {chatError && (
        <div
          role="alert"
          className="shrink-0 px-4 py-2 bg-rose-950/60 border-t border-rose-800/60 text-xs text-rose-200 flex items-center justify-between gap-2"
        >
          <span className="min-w-0 break-words">{chatError}</span>
          <button
            type="button"
            aria-label="Fermer l’alerte"
            onClick={() => setChatError('')}
            className="text-rose-200 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Composer with clean animated attachment menu */}
      <form
        onSubmit={handleSendText}
        className="shrink-0 p-2.5 sm:p-3 bg-[#16161F] border-t border-[#24242F] flex items-center gap-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf"
          hidden
          onChange={handleFileChange}
        />

        <div ref={attachRef} className="relative shrink-0">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={attachMenuOpen}
            aria-label="Actions et pièces jointes"
            disabled={uploading}
            onClick={() => setAttachMenuOpen((prev) => !prev)}
            className={`w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              attachMenuOpen
                ? 'bg-[#252534] border-violet-500 text-white'
                : 'bg-[#121218] border-[#24242F] hover:border-[#3F3F52] text-[#A1A1AA] hover:text-white'
            }`}
          >
            <Plus className={`w-4 h-4 transition-transform duration-200 ${attachMenuOpen ? 'rotate-45' : ''}`} />
          </button>

          <AnimatePresence>
            {attachMenuOpen && (
              <motion.div
                role="menu"
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 6 }}
                transition={{ duration: 0.16, ease: GM_EASE }}
                style={{ transformOrigin: 'bottom left' }}
                className="absolute bottom-full left-0 mb-2 w-56 rounded-xl bg-[#181822] border border-[#2C2C3B] shadow-[0_18px_48px_-12px_rgba(0,0,0,0.85)] p-1.5 z-40"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-xs font-medium text-[#E4E4E7] hover:bg-[#242434] hover:text-white transition-colors cursor-pointer"
                >
                  <Paperclip className="w-4 h-4 text-[#A78BFA] shrink-0" />
                  <div>
                    <p>Photo ou PDF</p>
                    <p className="text-[11px] font-normal text-[#8E8E9E]">Max. 5 Mo</p>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAttachMenuOpen(false);
                    setLinkModalOpen(true);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-xs font-medium text-[#E4E4E7] hover:bg-[#242434] hover:text-white transition-colors cursor-pointer"
                >
                  <Link2 className="w-4 h-4 text-[#A78BFA] shrink-0" />
                  <div>
                    <p>Lien média / Drive</p>
                    <p className="text-[11px] font-normal text-[#8E8E9E]">Google Drive, photo, vidéo</p>
                  </div>
                </button>
                {role === 'client' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      setBriefOpen(true);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-xs font-medium text-[#E4E4E7] hover:bg-[#242434] hover:text-white transition-colors cursor-pointer border-t border-[#262635] mt-1 pt-2.5"
                  >
                    <FileText className="w-4 h-4 text-[#A78BFA] shrink-0" />
                    <div>
                      <p>Fiche brief pub</p>
                      <p className="text-[11px] font-normal text-[#8E8E9E]">Produit, prix, cible</p>
                    </div>
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <input
          type="text"
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            uploading
              ? 'Envoi du fichier...'
              : role === 'admin'
                ? 'Répondre au client...'
                : 'Écrivez votre message, prix ou infos...'
          }
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500"
        />

        <button
          type="submit"
          disabled={sending || !text.trim()}
          aria-label="Envoyer le message"
          className="w-10 h-10 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

      {/* Brief Drawer Modal */}
      {briefOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="brief-modal-title"
        >
          <form
            onSubmit={handleSendBrief}
            className="w-full max-w-md bg-[#121218] border border-[#24242F] rounded-xl p-6 space-y-4 max-h-[90dvh] overflow-y-auto studio-scroll"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="brief-modal-title" className="font-display text-lg font-semibold text-[#F4F4F5]">
                  Envoyer mon brief publicitaire
                </h3>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  L’admin reçoit toutes ces infos structurées pour créer votre pub.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setBriefOpen(false)}
                className="text-[#A1A1AA] hover:text-white p-1 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label htmlFor="br-prod" className="block text-[#A1A1AA] mb-1">
                  Produit ou service *
                </label>
                <input
                  id="br-prod"
                  type="text"
                  value={briefProd}
                  maxLength={240}
                  onChange={(e) => setBriefProd(e.target.value)}
                  placeholder="Ex: Sacs à main en cuir"
                  className={inputClass}
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="br-price" className="block text-[#A1A1AA] mb-1">
                    Prix de vente *
                  </label>
                  <input
                    id="br-price"
                    type="text"
                    value={briefPrice}
                    maxLength={80}
                    onChange={(e) => setBriefPrice(e.target.value)}
                    placeholder="Ex: 35$"
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="br-pack" className="block text-[#A1A1AA] mb-1">
                    Pack envisagé
                  </label>
                  <SelectMenu
                    id="br-pack"
                    value={briefPack}
                    options={briefPackOptions}
                    onChange={setBriefPack}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="br-city" className="block text-[#A1A1AA] mb-1">
                    Ville / cible
                  </label>
                  <input
                    id="br-city"
                    type="text"
                    value={briefCity}
                    maxLength={180}
                    onChange={(e) => setBriefCity(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="br-obj" className="block text-[#A1A1AA] mb-1">
                    Objectif
                  </label>
                  <SelectMenu
                    id="br-obj"
                    value={briefObj}
                    options={objectiveOptions}
                    onChange={setBriefObj}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="br-link" className="block text-[#A1A1AA] mb-1">
                  WhatsApp / lien page
                </label>
                <input
                  id="br-link"
                  type="text"
                  value={briefLink}
                  maxLength={400}
                  onChange={(e) => setBriefLink(e.target.value)}
                  placeholder="+243... ou https://..."
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="br-note" className="block text-[#A1A1AA] mb-1">
                  Détails supplémentaires
                </label>
                <textarea
                  id="br-note"
                  value={briefNote}
                  maxLength={1500}
                  rows={2}
                  onChange={(e) => setBriefNote(e.target.value)}
                  placeholder="Promo, livraison, slogan souhaité..."
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setBriefOpen(false)}
                className="flex-1 py-2.5 rounded-lg bg-[#181820] border border-[#2A2A36] text-sm text-[#D4D4D8] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={sending}
                className="flex-1 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white cursor-pointer"
              >
                {sending ? 'Envoi...' : 'Envoyer le brief'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Link Attachment Modal */}
      {linkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="link-modal-title"
        >
          <form
            onSubmit={handleSendLinkAttachment}
            className="w-full max-w-sm bg-[#121218] border border-[#24242F] rounded-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <h3 id="link-modal-title" className="font-display text-lg font-semibold text-[#F4F4F5]">
                Partager un lien média
              </h3>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setLinkModalOpen(false)}
                className="text-[#A1A1AA] hover:text-white p-1 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Collez un lien Google Drive, Dropbox, Facebook, Instagram ou image directe pour vos
              photos et vidéos.
            </p>
            <input
              type="url"
              value={extUrl}
              onChange={(e) => setExtUrl(e.target.value)}
              placeholder="https://..."
              className={inputClass}
              required
            />
            <input
              type="text"
              value={extName}
              maxLength={120}
              onChange={(e) => setExtName(e.target.value)}
              placeholder="Titre (ex: Photos robes pagne)"
              className={inputClass}
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="flex-1 py-2.5 rounded-lg bg-[#181820] border border-[#2A2A36] text-sm text-[#D4D4D8] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={sending}
                className="flex-1 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white cursor-pointer"
              >
                Partager
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
