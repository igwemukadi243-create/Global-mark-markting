import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { doc, getDoc } from 'firebase/firestore';
import {
  Ban,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  MessageCircle,
  MessageSquare,
  Package,
  Save,
  Search,
  StickyNote,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { downloadCsv } from '../../lib/csvExport';
import { db } from '../../lib/firebase';
import {
  deleteUserData,
  saveClientAdminNote,
  updateClientAccountStatus,
} from '../../lib/firestoreApi';
import type {
  AdminPage,
  AdOrder,
  CatalogSettings,
  Conversation,
  NovaConfig,
  NovaKnowledgeItem,
  UserProfile,
} from '../../types';
import { ChatView } from '../ChatView';
import { SelectMenu, type SelectOption } from '../SelectMenu';
import { GM_SPRING } from '../motion/MotionPrimitives';

interface AdminClientsChatPageProps {
  adminProfile: UserProfile;
  clients: UserProfile[];
  conversations: Conversation[];
  orders: AdOrder[];
  catalog: CatalogSettings;
  novaConfig: NovaConfig;
  novaKnowledge: NovaKnowledgeItem[];
  actorRoleLabel: string;
  canManageClients: boolean;
  isSuperAdmin: boolean;
  focusClientId: string | null;
  onClearFocus: () => void;
  onOpenOrdersForClient: (queryText: string) => void;
  onNavigatePage: (page: AdminPage) => void;
}

type ClientFilter = 'all' | 'active' | 'suspended' | 'unread' | 'escalated';
type DetailTab = 'chat' | 'profile';

export const AdminClientsChatPage: React.FC<AdminClientsChatPageProps> = ({
  adminProfile,
  clients,
  conversations,
  orders,
  catalog,
  novaConfig,
  novaKnowledge,
  actorRoleLabel,
  canManageClients,
  isSuperAdmin,
  focusClientId,
  onClearFocus,
  onOpenOrdersForClient,
}) => {
  const [selectedUid, setSelectedUid] = useState<string | null>(focusClientId);
  const [detailTab, setDetailTab] = useState<DetailTab>('chat');
  const [mobileShowDetail, setMobileShowDetail] = useState(Boolean(focusClientId));
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<ClientFilter>('all');

  // Admin private note state (stored in /clientNotes/{uid})
  const [noteText, setNoteText] = useState('');
  const [noteLoading, setNoteLoading] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);

  // Account action state
  const [actionBusy, setActionBusy] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [actionError, setActionError] = useState('');

  const convMap = useMemo(() => {
    const map = new Map<string, Conversation>();
    for (const c of conversations) {
      map.set(c.userId, c);
    }
    return map;
  }, [conversations]);

  const orderStatsMap = useMemo(() => {
    const map = new Map<string, { count: number; confirmedSpend: number; orders: AdOrder[] }>();
    for (const o of orders) {
      const entry = map.get(o.userId) || { count: 0, confirmedSpend: 0, orders: [] };
      entry.count += 1;
      if (o.status !== 'En attente' && o.status !== 'Refusée') {
        entry.confirmedSpend += Number(o.prix) || 0;
      }
      entry.orders.push(o);
      map.set(o.userId, entry);
    }
    return map;
  }, [orders]);

  // Unified client list combining users + any conversation without a user doc
  const unifiedClients = useMemo(() => {
    const byId = new Map<string, UserProfile>();
    for (const c of clients) {
      byId.set(c.uid, c);
    }
    for (const conv of conversations) {
      if (!byId.has(conv.userId)) {
        byId.set(conv.userId, {
          uid: conv.userId,
          name: conv.userName,
          email: conv.userEmail,
          biz: conv.userBiz,
          whatsapp: conv.userWhatsapp,
          photoURL: '',
          accountStatus: 'active',
          createdAt: conv.createdAt,
          updatedAt: conv.updatedAt,
        });
      }
    }
    return Array.from(byId.values()).sort((a, b) => {
      const ua = convMap.get(a.uid)?.unreadForAdmin || 0;
      const ub = convMap.get(b.uid)?.unreadForAdmin || 0;
      if (ua !== ub) return ub - ua;
      const ta = Math.max(
        convMap.get(a.uid)?.updatedAt?.toMillis?.() || 0,
        a.createdAt?.toMillis?.() || 0
      );
      const tb = Math.max(
        convMap.get(b.uid)?.updatedAt?.toMillis?.() || 0,
        b.createdAt?.toMillis?.() || 0
      );
      return tb - ta;
    });
  }, [clients, conversations, convMap]);

  useEffect(() => {
    if (focusClientId) {
      setSelectedUid(focusClientId);
      setMobileShowDetail(true);
      setDetailTab('chat');
      onClearFocus();
    } else if (!selectedUid && unifiedClients.length > 0) {
      setSelectedUid(unifiedClients[0].uid);
    }
  }, [focusClientId, unifiedClients, selectedUid, onClearFocus]);

  const filteredClients = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return unifiedClients.filter((client) => {
      const isSuspended = client.accountStatus === 'suspended';
      const conv = convMap.get(client.uid);
      const unread = conv?.unreadForAdmin || 0;
      const isEscalated = conv?.aiHandoffStatus === 'escalated';
      if (filter === 'active' && isSuspended) return false;
      if (filter === 'suspended' && !isSuspended) return false;
      if (filter === 'unread' && unread === 0) return false;
      if (filter === 'escalated' && !isEscalated) return false;
      if (!term) return true;
      return (
        client.name.toLowerCase().includes(term) ||
        client.email.toLowerCase().includes(term) ||
        client.biz.toLowerCase().includes(term) ||
        client.whatsapp.toLowerCase().includes(term) ||
        (conv?.lastMessage || '').toLowerCase().includes(term)
      );
    });
  }, [unifiedClients, convMap, filter, searchTerm]);

  const selectedClient = useMemo(
    () => unifiedClients.find((c) => c.uid === selectedUid) || null,
    [unifiedClients, selectedUid]
  );

  const selectedConv = selectedClient ? convMap.get(selectedClient.uid) || null : null;
  const selectedOrders = selectedClient
    ? orderStatsMap.get(selectedClient.uid)?.orders || []
    : [];
  const selectedSpend = selectedClient
    ? orderStatsMap.get(selectedClient.uid)?.confirmedSpend || 0
    : 0;

  // Load private admin note whenever selected client changes
  useEffect(() => {
    if (!selectedUid) {
      setNoteText('');
      return;
    }
    let cancelled = false;
    setNoteLoading(true);
    setActionError('');
    getDoc(doc(db, 'clientNotes', selectedUid))
      .then((snap) => {
        if (cancelled) return;
        setNoteText(snap.exists() ? String(snap.data().note || '') : '');
      })
      .catch(() => {
        if (!cancelled) setNoteText('');
      })
      .finally(() => {
        if (!cancelled) setNoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedUid]);

  const filterOptions: SelectOption<ClientFilter>[] = useMemo(
    () => [
      { value: 'all', label: `Tous (${unifiedClients.length})` },
      {
        value: 'escalated',
        label: `Escaladés IA (${unifiedClients.filter((c) => convMap.get(c.uid)?.aiHandoffStatus === 'escalated').length})`,
      },
      {
        value: 'unread',
        label: `Non lus (${unifiedClients.filter((c) => (convMap.get(c.uid)?.unreadForAdmin || 0) > 0).length})`,
      },
      {
        value: 'active',
        label: `Actifs (${unifiedClients.filter((c) => c.accountStatus !== 'suspended').length})`,
      },
      {
        value: 'suspended',
        label: `Suspendus (${unifiedClients.filter((c) => c.accountStatus === 'suspended').length})`,
      },
    ],
    [unifiedClients, convMap]
  );

  const handleSaveNote = async () => {
    if (!selectedClient) return;
    setNoteSaving(true);
    setActionError('');
    try {
      await saveClientAdminNote(selectedClient.uid, adminProfile.uid, noteText);
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 2000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setNoteSaving(false);
    }
  };

  const handleToggleSuspend = async () => {
    if (!selectedClient) return;
    if (selectedClient.uid === adminProfile.uid) {
      setActionError('Impossible de suspendre votre propre compte administrateur.');
      return;
    }
    const nextStatus = selectedClient.accountStatus === 'suspended' ? 'active' : 'suspended';
    setActionBusy(true);
    setActionError('');
    try {
      await updateClientAccountStatus(selectedClient.uid, nextStatus);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Impossible de modifier le statut.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteClient = async () => {
    if (!selectedClient) return;
    if (selectedClient.uid === adminProfile.uid) {
      setActionError('Impossible de supprimer votre propre compte administrateur.');
      setConfirmDeleteOpen(false);
      return;
    }
    setActionBusy(true);
    setActionError('');
    try {
      await deleteUserData(selectedClient.uid);
      setConfirmDeleteOpen(false);
      setSelectedUid(null);
      setMobileShowDetail(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Suppression impossible.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleExportClients = () => {
    downloadCsv(
      `globalmark-clients-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Nom', 'Email', 'Entreprise', 'WhatsApp', 'Statut', 'Commandes', 'Dépenses confirmées $'],
      unifiedClients.map((c) => {
        const st = orderStatsMap.get(c.uid);
        return [
          c.name,
          c.email,
          c.biz,
          c.whatsapp,
          c.accountStatus === 'suspended' ? 'Suspendu' : 'Actif',
          st?.count || 0,
          st?.confirmedSpend || 0,
        ];
      })
    );
  };

  const formatDate = (ms?: number) => {
    if (!ms) return '—';
    return new Date(ms).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const cleanWaLink = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    return digits.length >= 8 ? `https://wa.me/${digits}` : null;
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs text-[#A1A1AA]">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121218] border border-[#24242F] font-mono tabular-nums">
            <Users className="w-3.5 h-3.5 text-[#A78BFA]" />
            {unifiedClients.length} client{unifiedClients.length > 1 ? 's' : ''}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121218] border border-[#24242F] font-mono tabular-nums">
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            {conversations.reduce((s, c) => s + (c.unreadForAdmin || 0), 0)} non lu
            {conversations.reduce((s, c) => s + (c.unreadForAdmin || 0), 0) > 1 ? 's' : ''}
          </span>
        </div>

        <button
          type="button"
          onClick={handleExportClients}
          disabled={unifiedClients.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#121218] border border-[#24242F] hover:border-violet-500/60 text-xs font-medium text-[#E4E4E7] disabled:opacity-40 transition-colors cursor-pointer w-fit"
        >
          <Download className="w-3.5 h-3.5" />
          Exporter les clients (CSV)
        </button>
      </div>

      {/* Master-Detail Workspace */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <section
          className={`lg:col-span-4 bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden flex flex-col lg:h-[calc(100dvh-210px)] lg:min-h-[560px] max-h-[760px] ${
            mobileShowDetail ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-[#24242F] space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Nom, email, entreprise, WhatsApp..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-xs text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500"
              />
            </div>
            <SelectMenu
              size="sm"
              value={filter}
              options={filterOptions}
              onChange={setFilter}
              ariaLabel="Filtrer les clients"
            />
          </div>

          <div className="flex-1 overflow-y-auto studio-scroll divide-y divide-[#24242F]">
            {filteredClients.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#71717A]">
                Aucun client ne correspond à ce filtre.
              </div>
            ) : (
              filteredClients.map((client, idx) => {
                const active = client.uid === selectedUid;
                const conv = convMap.get(client.uid);
                const unread = conv?.unreadForAdmin || 0;
                const ordCount = orderStatsMap.get(client.uid)?.count || 0;
                const isSuspended = client.accountStatus === 'suspended';
                return (
                  <button
                    key={client.uid}
                    type="button"
                    onClick={() => {
                      setSelectedUid(client.uid);
                      setMobileShowDetail(true);
                    }}
                    style={{ animationDelay: `${Math.min(idx * 20, 180)}ms` }}
                    className={`animate-row-in w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      active ? 'bg-[#1D1D2B]' : 'hover:bg-[#161620]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {client.photoURL ? (
                          <img
                            src={client.photoURL}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#2A2A36]"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#242433] border border-[#343448] text-[#F4F4F5] font-display font-semibold text-[11px] flex items-center justify-center shrink-0">
                            {client.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F4F4F5] truncate flex items-center gap-1.5">
                            <span className="truncate">{client.name}</span>
                            {conv?.aiHandoffStatus === 'escalated' && (
                              <span className="animate-badge-pop text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-700/50 text-amber-300 shrink-0">
                                IA → Admin
                              </span>
                            )}
                            {isSuspended && (
                              <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-rose-950/60 border border-rose-700/50 text-rose-300 shrink-0">
                                Suspendu
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[#71717A] truncate">
                            {client.biz || client.email}
                          </p>
                        </div>
                      </div>
                      {unread > 0 && (
                        <span
                          key={unread}
                          className="animate-badge-pop font-mono text-[10px] font-semibold bg-violet-600 text-white px-1.5 py-0.5 rounded-full tabular-nums shrink-0 mt-0.5"
                        >
                          {unread}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#71717A] truncate">
                        {conv ? conv.lastMessage : 'Aucune conversation démarrée'}
                      </span>
                      {ordCount > 0 && (
                        <span className="font-mono text-[#A78BFA] shrink-0 tabular-nums">
                          {ordCount} cmd
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Detail Panel */}
        <section
          className={`lg:col-span-8 space-y-4 min-w-0 ${
            mobileShowDetail ? 'block' : 'hidden lg:block'
          }`}
        >
          {!selectedClient ? (
            <div className="h-[520px] bg-[#121218] border border-[#24242F] rounded-xl flex flex-col items-center justify-center p-8 text-center">
              <Users className="w-8 h-8 text-[#52525B] mb-3" strokeWidth={1.6} />
              <p className="text-sm font-medium text-[#F4F4F5]">Sélectionnez un client</p>
              <p className="text-xs text-[#71717A] mt-1 max-w-xs">
                Consultez son profil, son historique de commandes ou répondez directement dans le chat en temps réel.
              </p>
            </div>
          ) : (
            <>
              {/* Client Detail Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121218] border border-[#24242F] rounded-xl px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowDetail(false)}
                    className="lg:hidden px-2.5 py-1.5 rounded-lg bg-[#1A1A24] border border-[#2A2A36] text-xs font-medium text-[#E4E4E7] cursor-pointer shrink-0"
                  >
                    ← Liste
                  </button>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4F4F5] truncate">
                      {selectedClient.name}
                    </p>
                    <p className="text-[11px] text-[#71717A] truncate">
                      {selectedClient.email}
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center p-1 rounded-lg bg-[#0B0B0F] border border-[#24242F] shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailTab('chat')}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      detailTab === 'chat'
                        ? 'text-[#F4F4F5]'
                        : 'text-[#71717A] hover:text-[#D4D4D8]'
                    }`}
                  >
                    {detailTab === 'chat' && (
                      <motion.span
                        layoutId="clientDetailTabPill"
                        transition={GM_SPRING}
                        className="absolute inset-0 rounded-md bg-[#222232]"
                      />
                    )}
                    <MessageSquare className="relative z-10 w-3.5 h-3.5" />
                    <span className="relative z-10">Chat live</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTab('profile')}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      detailTab === 'profile'
                        ? 'text-[#F4F4F5]'
                        : 'text-[#71717A] hover:text-[#D4D4D8]'
                    }`}
                  >
                    {detailTab === 'profile' && (
                      <motion.span
                        layoutId="clientDetailTabPill"
                        transition={GM_SPRING}
                        className="absolute inset-0 rounded-md bg-[#222232]"
                      />
                    )}
                    <Users className="relative z-10 w-3.5 h-3.5" />
                    <span className="relative z-10">Profil &amp; compte</span>
                  </button>
                </div>
              </div>

              {detailTab === 'chat' ? (
                <div className="space-y-4">
                  <ChatView
                    conversationId={selectedClient.uid}
                    currentUser={adminProfile}
                    role="admin"
                    headerTitle={selectedClient.name}
                    headerSubtitle={[
                      selectedClient.biz,
                      selectedClient.whatsapp || selectedClient.email,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    targetProfileSnapshot={{
                      userEmail: selectedClient.email,
                      userName: selectedClient.name,
                      userBiz: selectedClient.biz,
                      userWhatsapp: selectedClient.whatsapp,
                    }}
                    novaConfig={novaConfig}
                    novaKnowledge={novaKnowledge}
                    catalog={catalog}
                    clientOrders={selectedOrders}
                    conversationMeta={selectedConv}
                    actorRoleLabel={actorRoleLabel}
                    onBack={() => setMobileShowDetail(false)}
                    compact
                  />

                  {selectedOrders.length > 0 && (
                    <div className="bg-[#121218] border border-[#24242F] rounded-xl p-4">
                      <p className="text-xs font-medium text-[#A1A1AA] mb-2.5">
                        Historique commandes ({selectedOrders.length} · {selectedSpend}$ confirmés)
                      </p>
                      <div className="flex flex-wrap gap-2 text-xs">
                        {selectedOrders.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => onOpenOrdersForClient(o.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#181820] border border-[#24242F] hover:border-violet-500/60 text-[#D4D4D8] transition-colors cursor-pointer"
                          >
                            <span className="font-mono text-[#A78BFA]">{o.id}</span> · {o.pack} (
                            {o.prix}$) · {o.status}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Profile Overview Card */}
                  <div className="bg-[#121218] border border-[#24242F] rounded-xl p-6 space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        {selectedClient.photoURL ? (
                          <img
                            src={selectedClient.photoURL}
                            alt=""
                            className="w-14 h-14 rounded-full object-cover border border-[#2A2A36] shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full bg-[#242433] border border-[#343448] text-[#F4F4F5] font-display font-bold text-lg flex items-center justify-center shrink-0">
                            {selectedClient.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="font-display text-xl font-bold text-[#F4F4F5] truncate">
                              {selectedClient.name}
                            </h2>
                            {selectedClient.accountStatus === 'suspended' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-rose-950/60 border border-rose-700/50 text-rose-300">
                                <Ban className="w-3 h-3" />
                                Suspendu
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-950/50 border border-emerald-700/40 text-emerald-300">
                                <CheckCircle2 className="w-3 h-3" />
                                Actif
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#A1A1AA] mt-1">
                            Inscrit le {formatDate(selectedClient.createdAt?.toMillis?.())}
                          </p>
                        </div>
                      </div>

                      {selectedClient.uid !== adminProfile.uid &&
                        canManageClients &&
                        selectedClient.email.toLowerCase() !== 'igwemukadi243@gmail.com' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={handleToggleSuspend}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                              selectedClient.accountStatus === 'suspended'
                                ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300 hover:bg-emerald-900/40'
                                : 'bg-amber-950/40 border-amber-700/50 text-amber-300 hover:bg-amber-900/40'
                            }`}
                          >
                            {selectedClient.accountStatus === 'suspended' ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                Réactiver le compte
                              </>
                            ) : (
                              <>
                                <Ban className="w-3.5 h-3.5" />
                                Suspendre le compte
                              </>
                            )}
                          </button>

                          {isSuperAdmin && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() => setConfirmDeleteOpen(true)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-950/40 border border-rose-800/50 text-rose-300 hover:bg-rose-900/50 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Supprimer
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {actionError && (
                      <p
                        role="alert"
                        className="text-xs text-rose-200 bg-rose-950/60 border border-rose-800/60 rounded-lg px-4 py-2.5"
                      >
                        {actionError}
                      </p>
                    )}

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#24242F] border border-[#24242F] rounded-lg overflow-hidden">
                      <div className="bg-[#0B0B0F] p-3.5">
                        <p className="text-[11px] text-[#71717A]">Entreprise</p>
                        <p className="text-sm font-medium text-[#F4F4F5] mt-1 truncate">
                          {selectedClient.biz || '—'}
                        </p>
                      </div>
                      <div className="bg-[#0B0B0F] p-3.5">
                        <p className="text-[11px] text-[#71717A]">Commandes</p>
                        <p className="font-mono text-sm font-semibold text-[#F4F4F5] mt-1 tabular-nums">
                          {selectedOrders.length}
                        </p>
                      </div>
                      <div className="bg-[#0B0B0F] p-3.5">
                        <p className="text-[11px] text-[#71717A]">Total confirmé</p>
                        <p className="font-mono text-sm font-semibold text-emerald-300 mt-1 tabular-nums">
                          {selectedSpend}$
                        </p>
                      </div>
                      <div className="bg-[#0B0B0F] p-3.5">
                        <p className="text-[11px] text-[#71717A]">Messages</p>
                        <p className="text-sm font-medium text-[#F4F4F5] mt-1">
                          {selectedConv
                            ? `${selectedConv.unreadForAdmin} non lu${selectedConv.unreadForAdmin > 1 ? 's' : ''}`
                            : 'Aucun fil'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs">
                      <a
                        href={`mailto:${selectedClient.email}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#181822] border border-[#24242F] hover:border-violet-500/50 text-[#E4E4E7] transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5 text-[#A78BFA]" />
                        {selectedClient.email}
                      </a>
                      {selectedClient.whatsapp && cleanWaLink(selectedClient.whatsapp) ? (
                        <a
                          href={cleanWaLink(selectedClient.whatsapp)!}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#16A34A]/15 border border-[#16A34A]/40 hover:bg-[#16A34A]/25 text-emerald-300 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp : {selectedClient.whatsapp}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : selectedClient.whatsapp ? (
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#181822] border border-[#24242F] text-[#D4D4D8] font-mono">
                          {selectedClient.whatsapp}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Private Admin Internal Notes */}
                  <div className="bg-[#121218] border border-[#24242F] rounded-xl p-6 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <StickyNote className="w-4 h-4 text-[#A78BFA]" />
                        <h3 className="font-display text-sm font-semibold text-[#F4F4F5]">
                          Notes internes privées (visibles uniquement par l’admin)
                        </h3>
                      </div>
                      {noteSaved && (
                        <span className="animate-badge-pop inline-flex items-center gap-1 text-xs text-emerald-300">
                          <Check className="w-3.5 h-3.5" />
                          Enregistrée
                        </span>
                      )}
                    </div>

                    <textarea
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      maxLength={2000}
                      rows={4}
                      disabled={noteLoading}
                      placeholder={
                        noteLoading
                          ? 'Chargement...'
                          : 'Préférences du client, historique de négociation, suivi de paiement...'
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={noteSaving || noteLoading}
                        onClick={handleSaveNote}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {noteSaving ? 'Sauvegarde...' : 'Enregistrer la note'}
                      </button>
                    </div>
                  </div>

                  {/* Client Order History */}
                  <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#24242F] flex items-center gap-2">
                      <Package className="w-4 h-4 text-[#A78BFA]" />
                      <h3 className="font-display text-sm font-semibold text-[#F4F4F5]">
                        Historique des commandes ({selectedOrders.length})
                      </h3>
                    </div>
                    {selectedOrders.length === 0 ? (
                      <p className="p-8 text-center text-xs text-[#71717A]">
                        Aucune commande soumise par ce client.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#24242F]">
                        {selectedOrders.map((order) => (
                          <div
                            key={order.id}
                            className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#F4F4F5]">
                                <span className="font-mono text-xs text-[#A78BFA] mr-2">
                                  {order.id}
                                </span>
                                {order.pack} · {order.prod}
                              </p>
                              <p className="text-xs text-[#71717A] mt-0.5">
                                {formatDate(order.createdAt?.toMillis?.())} · {order.pay} · Code{' '}
                                <span className="font-mono text-[#D4D4D8]">{order.code}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="font-mono text-sm font-semibold text-[#F4F4F5] tabular-nums">
                                {order.prix}$
                              </span>
                              <button
                                type="button"
                                onClick={() => onOpenOrdersForClient(order.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#181822] border border-[#24242F] hover:border-violet-500/50 text-xs text-[#E4E4E7] transition-colors cursor-pointer"
                              >
                                Ouvrir
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Confirm Delete Client Modal */}
      {confirmDeleteOpen && selectedClient && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-md bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
                  Supprimer la fiche client ?
                </h3>
                <p className="mt-1.5 text-xs text-[#A1A1AA] leading-relaxed">
                  La fiche profil de <strong className="text-white">{selectedClient.name}</strong> ({selectedClient.email}) sera supprimée de la base de données. Ses commandes historiques resteront conservées pour votre comptabilité.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="text-[#71717A] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs font-medium text-[#E4E4E7] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleDeleteClient}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {actionBusy ? 'Suppression...' : 'Confirmer la suppression'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
