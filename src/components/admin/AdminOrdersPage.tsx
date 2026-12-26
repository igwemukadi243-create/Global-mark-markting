import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MessageSquare,
  Package,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { DEFAULT_CATALOG } from '../../hooks/useCatalog';
import { downloadCsv } from '../../lib/csvExport';
import {
  deleteCampaignReport,
  deleteOrderByAdmin,
  saveCampaignReport,
  saveCatalogSettings,
  updateOrderByAdmin,
} from '../../lib/firestoreApi';
import type {
  AdOrder,
  CampaignReport,
  CatalogSettings,
  OrderStatus,
  PackName,
  PaymentMethod,
  UserProfile,
} from '../../types';
import { SelectMenu, type SelectOption } from '../SelectMenu';
import { AnimatedCounter, GM_SPRING } from '../motion/MotionPrimitives';

interface AdminOrdersPageProps {
  adminProfile: UserProfile;
  orders: AdOrder[];
  reports: CampaignReport[];
  catalog: CatalogSettings;
  initialSearch: string;
  onClearInitialSearch: () => void;
  onOpenChat: (userId: string) => void;
}

type OrdersSubTab = 'orders' | 'catalog' | 'reports';

const ALL_STATUSES: OrderStatus[] = [
  'En attente',
  'Paiement vérifié',
  'En cours',
  'Publiée',
  'Refusée',
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  'En attente': 'bg-amber-950/50 border-amber-700/40 text-amber-300',
  'Paiement vérifié': 'bg-sky-950/50 border-sky-700/40 text-sky-300',
  'En cours': 'bg-violet-950/60 border-violet-600/50 text-[#C4B5FD]',
  Publiée: 'bg-emerald-950/50 border-emerald-700/40 text-emerald-300',
  Refusée: 'bg-rose-950/50 border-rose-700/40 text-rose-300',
};

export const AdminOrdersPage: React.FC<AdminOrdersPageProps> = ({
  adminProfile,
  orders,
  reports,
  catalog,
  initialSearch,
  onClearInitialSearch,
  onOpenChat,
}) => {
  const [subTab, setSubTab] = useState<OrdersSubTab>('orders');
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [packFilter, setPackFilter] = useState<'all' | PackName>('all');
  const [payFilter, setPayFilter] = useState<'all' | PaymentMethod>('all');

  const [editingNotes, setEditingNotes] = useState<
    Record<string, { status: OrderStatus; adminNote: string; adLink: string }>
  >({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [savedOrderId, setSavedOrderId] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<AdOrder | null>(null);
  const [orderActionError, setOrderActionError] = useState('');

  // Services & Pricing editor state
  const [catalogDraft, setCatalogDraft] = useState<CatalogSettings>(() => ({
    whatsapp: catalog.whatsapp,
    services: catalog.services.map((s) => ({ ...s })),
    prix: catalog.prix.map((p) => ({ ...p })),
    paiement: catalog.paiement.map((m) => ({ ...m })),
  }));
  const [catalogSaving, setCatalogSaving] = useState(false);
  const [catalogSaved, setCatalogSaved] = useState(false);
  const [catalogError, setCatalogError] = useState('');

  // Reports editor state
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportForm, setReportForm] = useState<{
    id?: string;
    orderId: string;
    title: string;
    impressions: string;
    clicks: string;
    leads: string;
    spendUsd: string;
    summary: string;
    reportUrl: string;
  }>({
    orderId: '',
    title: '',
    impressions: '0',
    clicks: '0',
    leads: '0',
    spendUsd: '0',
    summary: '',
    reportUrl: '',
  });
  const [reportSaving, setReportSaving] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportToDelete, setReportToDelete] = useState<CampaignReport | null>(null);

  useEffect(() => {
    if (initialSearch) {
      setSubTab('orders');
      setSearchTerm(initialSearch);
      onClearInitialSearch();
    }
  }, [initialSearch, onClearInitialSearch]);

  useEffect(() => {
    setCatalogDraft({
      whatsapp: catalog.whatsapp,
      services: catalog.services.map((s) => ({ ...s })),
      prix: catalog.prix.map((p) => ({ ...p })),
      paiement: catalog.paiement.map((m) => ({ ...m })),
    });
  }, [catalog]);

  const statusFilterOptions: SelectOption<'all' | OrderStatus>[] = useMemo(
    () => [
      { value: 'all', label: 'Tous les statuts' },
      ...ALL_STATUSES.map((s) => ({
        value: s,
        label: `${s} (${orders.filter((o) => o.status === s).length})`,
      })),
    ],
    [orders]
  );

  const stageOptions: SelectOption<OrderStatus>[] = useMemo(
    () => ALL_STATUSES.map((s) => ({ value: s, label: s })),
    []
  );

  const packFilterOptions: SelectOption<'all' | PackName>[] = useMemo(
    () => [
      { value: 'all', label: 'Tous les packs' },
      { value: 'Starter', label: 'Starter' },
      { value: 'Business', label: 'Business' },
      { value: 'Pro', label: 'Pro' },
    ],
    []
  );

  const payFilterOptions: SelectOption<'all' | PaymentMethod>[] = useMemo(
    () => [
      { value: 'all', label: 'Tous paiements' },
      { value: 'Orange Money', label: 'Orange Money' },
      { value: 'Airtel Money', label: 'Airtel Money' },
      { value: 'M-Pesa', label: 'M-Pesa' },
    ],
    []
  );

  const filteredOrders = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (packFilter !== 'all' && o.pack !== packFilter) return false;
      if (payFilter !== 'all' && o.pay !== payFilter) return false;
      if (!term) return true;
      return (
        o.id.toLowerCase().includes(term) ||
        o.biz.toLowerCase().includes(term) ||
        o.prod.toLowerCase().includes(term) ||
        o.userName.toLowerCase().includes(term) ||
        o.userEmail.toLowerCase().includes(term) ||
        o.code.toLowerCase().includes(term)
      );
    });
  }, [orders, statusFilter, packFilter, payFilter, searchTerm]);

  const getOrderEditState = (order: AdOrder) =>
    editingNotes[order.id] || {
      status: order.status,
      adminNote: order.adminNote || '',
      adLink: order.adLink || '',
    };

  const applyOrderUpdate = async (
    order: AdOrder,
    next: { status: OrderStatus; adminNote: string; adLink: string }
  ) => {
    setSavingOrderId(order.id);
    setOrderActionError('');
    try {
      await updateOrderByAdmin(order.id, next);
      setEditingNotes((prev) => ({ ...prev, [order.id]: next }));
      setSavedOrderId(order.id);
      setTimeout(() => {
        setSavedOrderId((prev) => (prev === order.id ? null : prev));
      }, 2200);
    } catch (err) {
      setOrderActionError(
        err instanceof Error ? err.message : 'Impossible de mettre à jour la commande.'
      );
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleCopyCode = async (orderId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeId(orderId);
      setTimeout(() => setCopiedCodeId((prev) => (prev === orderId ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDeleteOrder = async () => {
    if (!orderToDelete) return;
    setSavingOrderId(orderToDelete.id);
    setOrderActionError('');
    try {
      await deleteOrderByAdmin(orderToDelete.id);
      setOrderToDelete(null);
    } catch (err) {
      setOrderActionError(
        err instanceof Error ? err.message : 'Suppression de la commande impossible.'
      );
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleExportOrders = () => {
    downloadCsv(
      `globalmark-commandes-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'ID',
        'Date',
        'Client',
        'Email',
        'Entreprise',
        'Produit',
        'Prix Produit',
        'Réseaux',
        'Pack',
        'Montant USD',
        'Opérateur',
        'Code transaction',
        'Statut',
        'Note admin',
      ],
      filteredOrders.map((o) => [
        o.id,
        o.createdAt ? o.createdAt.toDate().toISOString() : '',
        o.userName,
        o.userEmail,
        o.biz,
        o.prod,
        o.productPrice,
        o.nets.join(' | '),
        o.pack,
        o.prix,
        o.pay,
        o.code,
        o.status,
        o.adminNote,
      ])
    );
  };

  const handleSaveCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatalogSaving(true);
    setCatalogError('');
    setCatalogSaved(false);
    try {
      await saveCatalogSettings(adminProfile.uid, catalogDraft);
      setCatalogSaved(true);
      setTimeout(() => setCatalogSaved(false), 2500);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setCatalogSaving(false);
    }
  };

  const openNewReportModal = (preselectOrder?: AdOrder) => {
    const order = preselectOrder || orders[0];
    setReportError('');
    setReportForm({
      orderId: order?.id || '',
      title: order ? `Rapport ${order.pack} — ${order.biz}` : '',
      impressions: '0',
      clicks: '0',
      leads: '0',
      spendUsd: order ? String(order.prix) : '0',
      summary: '',
      reportUrl: '',
    });
    setReportModalOpen(true);
  };

  const openEditReportModal = (report: CampaignReport) => {
    setReportError('');
    setReportForm({
      id: report.id,
      orderId: report.orderId,
      title: report.title,
      impressions: String(report.impressions),
      clicks: String(report.clicks),
      leads: String(report.leads),
      spendUsd: String(report.spendUsd),
      summary: report.summary,
      reportUrl: report.reportUrl,
    });
    setReportModalOpen(true);
  };

  const handleSaveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrder = orders.find((o) => o.id === reportForm.orderId);
    if (!targetOrder) {
      setReportError('Sélectionnez une commande valide.');
      return;
    }
    if (reportForm.title.trim().length < 2) {
      setReportError('Ajoutez un titre de rapport.');
      return;
    }
    setReportSaving(true);
    setReportError('');
    try {
      await saveCampaignReport({
        id: reportForm.id,
        orderId: targetOrder.id,
        userId: targetOrder.userId,
        userName: targetOrder.userName,
        title: reportForm.title,
        impressions: Number(reportForm.impressions) || 0,
        clicks: Number(reportForm.clicks) || 0,
        leads: Number(reportForm.leads) || 0,
        spendUsd: Number(reportForm.spendUsd) || 0,
        summary: reportForm.summary,
        reportUrl: reportForm.reportUrl,
      });
      setReportModalOpen(false);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setReportSaving(false);
    }
  };

  const handleDeleteReport = async () => {
    if (!reportToDelete) return;
    setReportSaving(true);
    try {
      await deleteCampaignReport(reportToDelete.id);
      setReportToDelete(null);
    } finally {
      setReportSaving(false);
    }
  };

  const handleExportReports = () => {
    downloadCsv(
      `globalmark-rapports-${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID Rapport', 'Commande', 'Client', 'Titre', 'Vues', 'Clics', 'Leads/Messages', 'Budget USD', 'Résumé'],
      reports.map((r) => [
        r.id,
        r.orderId,
        r.userName,
        r.title,
        r.impressions,
        r.clicks,
        r.leads,
        r.spendUsd,
        r.summary,
      ])
    );
  };

  const reportTotals = useMemo(
    () =>
      reports.reduce(
        (acc, r) => ({
          impressions: acc.impressions + (Number(r.impressions) || 0),
          clicks: acc.clicks + (Number(r.clicks) || 0),
          leads: acc.leads + (Number(r.leads) || 0),
          spendUsd: acc.spendUsd + (Number(r.spendUsd) || 0),
        }),
        { impressions: 0, clicks: 0, leads: 0, spendUsd: 0 }
      ),
    [reports]
  );

  const reportOrderOptions: SelectOption<string>[] = useMemo(
    () =>
      orders.map((o) => ({
        value: o.id,
        label: `${o.id} — ${o.userName}`,
        meta: `${o.prix}$`,
        description: `${o.biz} · Pack ${o.pack}`,
      })),
    [orders]
  );

  const inputClass =
    'w-full px-3 py-2 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-xs text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500 transition-colors';

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#24242F] pb-3">
        <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'orders', label: `Commandes (${orders.length})`, Icon: Package },
              { id: 'catalog', label: 'Services & Tarifs', Icon: Settings2 },
              { id: 'reports', label: `Rapports (${reports.length})`, Icon: BarChart3 },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setSubTab(id)}
                className={`relative pb-2.5 -mb-3 inline-flex items-center gap-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
                {active && (
                  <motion.span
                    layoutId="ordersSubTabLine"
                    transition={GM_SPRING}
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-violet-500 rounded-full"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: COMMANDES & PAIEMENTS */}
      {subTab === 'orders' && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 xl:grid-cols-12 gap-3">
            <div className="sm:col-span-2 xl:col-span-4 relative">
              <Search className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ID GM-, client, entreprise, code Mobile Money..."
                className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#121218] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500"
              />
            </div>
            <div className="xl:col-span-2">
              <SelectMenu
                value={statusFilter}
                options={statusFilterOptions}
                onChange={setStatusFilter}
                ariaLabel="Filtrer par statut"
              />
            </div>
            <div className="xl:col-span-2">
              <SelectMenu
                value={packFilter}
                options={packFilterOptions}
                onChange={setPackFilter}
                ariaLabel="Filtrer par pack"
              />
            </div>
            <div className="xl:col-span-2">
              <SelectMenu
                value={payFilter}
                options={payFilterOptions}
                onChange={setPayFilter}
                ariaLabel="Filtrer par opérateur"
              />
            </div>
            <div className="xl:col-span-2 flex">
              <button
                type="button"
                onClick={handleExportOrders}
                disabled={filteredOrders.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#121218] border border-[#24242F] hover:border-violet-500/60 text-xs font-medium text-[#E4E4E7] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {orderActionError && (
            <p
              role="alert"
              className="text-xs text-rose-200 bg-rose-950/60 border border-rose-800/60 rounded-lg px-4 py-3"
            >
              {orderActionError}
            </p>
          )}

          {filteredOrders.length === 0 ? (
            <div className="bg-[#121218] border border-[#24242F] rounded-xl p-12 text-center text-sm text-[#71717A]">
              Aucune commande ne correspond à votre recherche.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order, idx) => {
                const draft = getOrderEditState(order);
                const isSaving = savingOrderId === order.id;
                const isSaved = savedOrderId === order.id;
                const orderReportsCount = reports.filter((r) => r.orderId === order.id).length;

                return (
                  <article
                    key={order.id}
                    style={{ animationDelay: `${Math.min(idx * 30, 180)}ms` }}
                    className="animate-row-in bg-[#121218] border border-[#24242F] rounded-xl p-5 sm:p-6 space-y-5"
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-sm font-semibold text-[#A78BFA] tabular-nums">
                            {order.id}
                          </span>
                          <span
                            key={order.status}
                            className={`animate-badge-pop text-[11px] font-medium px-2.5 py-0.5 rounded-md border ${STATUS_BADGE[order.status]}`}
                          >
                            {order.status}
                          </span>
                          <span className="font-mono text-sm font-bold text-[#F4F4F5] tabular-nums">
                            {order.prix}$
                          </span>
                          <span className="text-xs text-[#71717A]">Pack {order.pack}</span>
                        </div>
                        <p className="text-xs text-[#A1A1AA] mt-1.5 break-words">
                          <strong className="text-[#E4E4E7]">{order.userName}</strong> (
                          {order.userEmail}) ·{' '}
                          {order.createdAt
                            ? order.createdAt.toDate().toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'À l’instant'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {order.status === 'En attente' && (
                          <>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                applyOrderUpdate(order, {
                                  ...draft,
                                  status: 'Paiement vérifié',
                                  adminNote:
                                    draft.adminNote ||
                                    'Paiement vérifié avec succès. Lancement sous 24h.',
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Valider paiement
                            </button>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                applyOrderUpdate(order, {
                                  ...draft,
                                  status: 'Refusée',
                                  adminNote:
                                    draft.adminNote ||
                                    'Code de paiement invalide ou introuvable. Contactez-nous dans le chat.',
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-950/60 border border-rose-700/60 hover:bg-rose-900/60 text-rose-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Refuser
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenChat(order.userId)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1A24] border border-[#2A2A36] hover:border-violet-500/60 text-xs font-medium text-[#E4E4E7] transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            openNewReportModal(order);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1A24] border border-[#2A2A36] hover:border-violet-500/60 text-xs font-medium text-[#E4E4E7] transition-colors cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          Rapport{orderReportsCount > 0 ? ` (${orderReportsCount})` : ''}
                        </button>
                        <button
                          type="button"
                          aria-label={`Supprimer ${order.id}`}
                          onClick={() => setOrderToDelete(order)}
                          className="w-8 h-8 rounded-lg bg-[#1A1A24] border border-[#2A2A36] hover:border-rose-700/60 hover:text-rose-300 text-[#71717A] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Details Grid */}
                    <div className="grid md:grid-cols-2 gap-4 text-xs bg-[#0B0B0F] border border-[#24242F] rounded-lg p-4">
                      <div className="space-y-1.5 min-w-0">
                        <p className="text-[#D4D4D8] break-words">
                          <span className="text-[#71717A]">Entreprise : </span>
                          {order.biz}
                        </p>
                        <p className="text-[#D4D4D8] break-words">
                          <span className="text-[#71717A]">Produit / service : </span>
                          {order.prod}
                        </p>
                        <p className="text-[#D4D4D8]">
                          <span className="text-[#71717A]">Prix produit : </span>
                          <span className="font-mono font-semibold text-white">
                            {order.productPrice || 'Non précisé'}
                          </span>
                        </p>
                        <p className="text-[#D4D4D8] break-words">
                          <span className="text-[#71717A]">Réseaux : </span>
                          {order.nets.join(', ')}
                        </p>
                      </div>
                      <div className="space-y-1.5 min-w-0">
                        <p className="text-[#D4D4D8] break-words">
                          <span className="text-[#71717A]">Cible &amp; objectif : </span>
                          {order.city} · {order.obj}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[#D4D4D8]">
                          <span className="text-[#71717A]">Paiement : </span>
                          <span>{order.pay}</span>
                          <span className="font-mono text-amber-300 bg-amber-950/40 border border-amber-800/40 px-2 py-0.5 rounded">
                            {order.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(order.id, order.code)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#A78BFA] hover:text-white cursor-pointer"
                          >
                            {copiedCodeId === order.id ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedCodeId === order.id ? 'Copié' : 'Copier'}
                          </button>
                        </div>
                        {order.link && (
                          <p className="text-[#D4D4D8] break-all">
                            <span className="text-[#71717A]">Lien client : </span>
                            {order.link}
                          </p>
                        )}
                      </div>
                      {order.note && (
                        <p className="md:col-span-2 text-[#A1A1AA] pt-2.5 border-t border-[#24242F] break-words">
                          <span className="text-[#71717A]">Note client : </span>
                          {order.note}
                        </p>
                      )}
                    </div>

                    {/* Status & Notes Editor */}
                    <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                      <div className="lg:col-span-3">
                        <label className="block text-[11px] text-[#71717A] mb-1">
                          Statut de la commande
                        </label>
                        <SelectMenu
                          size="sm"
                          value={draft.status}
                          options={stageOptions}
                          onChange={(nextStatus) =>
                            setEditingNotes((prev) => ({
                              ...prev,
                              [order.id]: { ...draft, status: nextStatus },
                            }))
                          }
                        />
                      </div>
                      <div className="lg:col-span-4">
                        <label className="block text-[11px] text-[#71717A] mb-1">
                          Note visible par le client
                        </label>
                        <input
                          type="text"
                          value={draft.adminNote}
                          maxLength={1000}
                          onChange={(e) =>
                            setEditingNotes((prev) => ({
                              ...prev,
                              [order.id]: { ...draft, adminNote: e.target.value },
                            }))
                          }
                          placeholder="Confirmation, motif de refus, heure de lancement..."
                          className={inputClass}
                        />
                      </div>
                      <div className="lg:col-span-3">
                        <label className="block text-[11px] text-[#71717A] mb-1">
                          Lien visuel / campagne
                        </label>
                        <input
                          type="url"
                          value={draft.adLink}
                          maxLength={400}
                          onChange={(e) =>
                            setEditingNotes((prev) => ({
                              ...prev,
                              [order.id]: { ...draft, adLink: e.target.value },
                            }))
                          }
                          placeholder="https://..."
                          className={inputClass}
                        />
                      </div>
                      <div className="lg:col-span-2">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => applyOrderUpdate(order, draft)}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isSaved ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              OK
                            </>
                          ) : isSaving ? (
                            '...'
                          ) : (
                            'Enregistrer'
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: SERVICES, TARIFS & PAIEMENTS */}
      {subTab === 'catalog' && (
        <form onSubmit={handleSaveCatalog} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121218] border border-[#24242F] rounded-xl p-4">
            <p className="text-xs text-[#A1A1AA]">
              Toute modification enregistrée ici met immédiatement à jour la page d’accueil, l’espace client et le formulaire de commande.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCatalogDraft(DEFAULT_CATALOG)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A1A24] border border-[#2A2A36] text-xs font-medium text-[#D4D4D8] hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Valeurs par défaut
              </button>
              <button
                type="submit"
                disabled={catalogSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {catalogSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                {catalogSaved ? 'Catalogue enregistré' : catalogSaving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </div>

          {catalogError && (
            <p
              role="alert"
              className="text-xs text-rose-200 bg-rose-950/60 border border-rose-800/60 rounded-lg px-4 py-3"
            >
              {catalogError}
            </p>
          )}

          {/* Support & Payments */}
          <section className="bg-[#121218] border border-[#24242F] rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F4F4F5]">
              Support WhatsApp &amp; numéros Mobile Money
            </h2>
            <div className="max-w-sm">
              <label className="block text-[11px] text-[#71717A] mb-1">
                Numéro WhatsApp support (chiffres uniquement, ex : 243992014344)
              </label>
              <input
                type="text"
                value={catalogDraft.whatsapp}
                onChange={(e) =>
                  setCatalogDraft((prev) => ({
                    ...prev,
                    whatsapp: e.target.value.replace(/\D/g, ''),
                  }))
                }
                className={`${inputClass} font-mono`}
                required
              />
            </div>

            <div className="grid md:grid-cols-3 gap-4 pt-2">
              {catalogDraft.paiement.map((m, idx) => (
                <div
                  key={m.nom}
                  className="bg-[#0B0B0F] border border-[#24242F] rounded-lg p-4 space-y-3"
                >
                  <p className="text-xs font-semibold text-[#F4F4F5]">{m.nom}</p>
                  <div>
                    <label className="block text-[11px] text-[#71717A] mb-1">Numéro</label>
                    <input
                      type="text"
                      value={m.num}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCatalogDraft((prev) => ({
                          ...prev,
                          paiement: prev.paiement.map((item, i) =>
                            i === idx ? { ...item, num: val } : item
                          ),
                        }));
                      }}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#71717A] mb-1">Titulaire</label>
                    <input
                      type="text"
                      value={m.titulaire}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCatalogDraft((prev) => ({
                          ...prev,
                          paiement: prev.paiement.map((item, i) =>
                            i === idx ? { ...item, titulaire: val } : item
                          ),
                        }));
                      }}
                      className={inputClass}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Pricing Packs */}
          <section className="bg-[#121218] border border-[#24242F] rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F4F4F5]">
              Packs tarifaires
            </h2>
            <div className="grid lg:grid-cols-3 gap-4">
              {catalogDraft.prix.map((pack, idx) => (
                <div
                  key={pack.nom}
                  className="bg-[#0B0B0F] border border-[#24242F] rounded-lg p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-base font-bold text-[#F4F4F5]">
                      Pack {pack.nom}
                    </p>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(pack.populaire)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setCatalogDraft((prev) => ({
                            ...prev,
                            prix: prev.prix.map((item, i) =>
                              i === idx ? { ...item, populaire: checked } : item
                            ),
                          }));
                        }}
                        className="accent-violet-600"
                      />
                      Populaire
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[#71717A] mb-1">Prix (USD)</label>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={pack.prix}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setCatalogDraft((prev) => ({
                            ...prev,
                            prix: prev.prix.map((item, i) =>
                              i === idx ? { ...item, prix: val } : item
                            ),
                          }));
                        }}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#71717A] mb-1">Max réseaux</label>
                      <input
                        type="number"
                        min={1}
                        max={4}
                        value={pack.maxReseaux}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(4, Number(e.target.value) || 1));
                          setCatalogDraft((prev) => ({
                            ...prev,
                            prix: prev.prix.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    maxReseaux: val,
                                    reseaux: `${val} réseau${val > 1 ? 'x' : ''}`,
                                  }
                                : item
                            ),
                          }));
                        }}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#71717A] mb-1">Durée</label>
                    <input
                      type="text"
                      value={pack.duree}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCatalogDraft((prev) => ({
                          ...prev,
                          prix: prev.prix.map((item, i) =>
                            i === idx ? { ...item, duree: val } : item
                          ),
                        }));
                      }}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#71717A] mb-1">Visuels inclus</label>
                    <input
                      type="text"
                      value={pack.visuels}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCatalogDraft((prev) => ({
                          ...prev,
                          prix: prev.prix.map((item, i) =>
                            i === idx ? { ...item, visuels: val } : item
                          ),
                        }));
                      }}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#71717A] mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={pack.desc}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCatalogDraft((prev) => ({
                          ...prev,
                          prix: prev.prix.map((item, i) =>
                            i === idx ? { ...item, desc: val } : item
                          ),
                        }));
                      }}
                      className={inputClass}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Services */}
          <section className="bg-[#121218] border border-[#24242F] rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#F4F4F5]">
              Services publicitaires
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {catalogDraft.services.map((service, idx) => (
                <div
                  key={service.nom}
                  className="bg-[#0B0B0F] border border-[#24242F] rounded-lg p-4 space-y-3"
                >
                  <p className="text-sm font-semibold text-[#F4F4F5]">{service.nom}</p>
                  <div>
                    <label className="block text-[11px] text-[#71717A] mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={service.desc}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCatalogDraft((prev) => ({
                          ...prev,
                          services: prev.services.map((item, i) =>
                            i === idx ? { ...item, desc: val } : item
                          ),
                        }));
                      }}
                      className={inputClass}
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[#71717A] mb-1">Idéal pour</label>
                      <input
                        type="text"
                        value={service.idealFor}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCatalogDraft((prev) => ({
                            ...prev,
                            services: prev.services.map((item, i) =>
                              i === idx ? { ...item, idealFor: val } : item
                            ),
                          }));
                        }}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#71717A] mb-1">Format</label>
                      <input
                        type="text"
                        value={service.format}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCatalogDraft((prev) => ({
                            ...prev,
                            services: prev.services.map((item, i) =>
                              i === idx ? { ...item, format: val } : item
                            ),
                          }));
                        }}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </form>
      )}

      {/* SUB-TAB 3: RAPPORTS */}
      {subTab === 'reports' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#A1A1AA]">
              Publiez les résultats réels de vos campagnes. Chaque rapport devient visible dans l’espace « Mes commandes » du client concerné.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportReports}
                disabled={reports.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#121218] border border-[#24242F] hover:border-violet-500/60 text-xs font-medium text-[#E4E4E7] disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => openNewReportModal()}
                disabled={orders.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Nouveau rapport
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#24242F] border border-[#24242F] rounded-xl overflow-hidden">
            {[
              { label: 'Impressions / vues', raw: reportTotals.impressions, suffix: '', formatLocale: true },
              { label: 'Clics enregistrés', raw: reportTotals.clicks, suffix: '', formatLocale: true },
              { label: 'Messages / leads', raw: reportTotals.leads, suffix: '', formatLocale: true },
              { label: 'Budget déclaré', raw: reportTotals.spendUsd, suffix: '$', formatLocale: false },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-[#121218] p-4 min-w-0">
                <p className="text-[11px] text-[#71717A] truncate">{kpi.label}</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#F4F4F5] tabular-nums">
                  <AnimatedCounter
                    value={kpi.raw}
                    suffix={kpi.suffix}
                    formatLocale={kpi.formatLocale}
                  />
                </p>
              </div>
            ))}
          </div>

          {reports.length === 0 ? (
            <div className="bg-[#121218] border border-[#24242F] rounded-xl p-12 text-center space-y-3">
              <BarChart3 className="w-7 h-7 text-[#52525B] mx-auto" strokeWidth={1.6} />
              <p className="text-sm font-medium text-[#F4F4F5]">Aucun rapport publié</p>
              <p className="text-xs text-[#71717A] max-w-sm mx-auto">
                Créez un rapport dès qu’une campagne génère des résultats réels pour le partager avec le client.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {reports.map((report, idx) => (
                <article
                  key={report.id}
                  style={{ animationDelay: `${Math.min(idx * 35, 180)}ms` }}
                  className="animate-row-in bg-[#121218] border border-[#24242F] rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[#A78BFA]">{report.orderId}</p>
                      <h3 className="font-display text-base font-semibold text-[#F4F4F5] truncate mt-0.5">
                        {report.title}
                      </h3>
                      <p className="text-xs text-[#71717A] mt-0.5">{report.userName}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditReportModal(report)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#1A1A24] border border-[#2A2A36] text-[11px] font-medium text-[#E4E4E7] hover:border-violet-500/50 cursor-pointer"
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        aria-label="Supprimer le rapport"
                        onClick={() => setReportToDelete(report)}
                        className="w-7 h-7 rounded-lg bg-[#1A1A24] border border-[#2A2A36] text-[#71717A] hover:text-rose-300 hover:border-rose-700/60 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center bg-[#0B0B0F] border border-[#24242F] rounded-lg p-3">
                    <div>
                      <p className="text-[10px] text-[#71717A]">Vues</p>
                      <p className="font-mono text-xs font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
                        {report.impressions.toLocaleString('fr-FR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#71717A]">Clics</p>
                      <p className="font-mono text-xs font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
                        {report.clicks.toLocaleString('fr-FR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#71717A]">Leads</p>
                      <p className="font-mono text-xs font-semibold text-emerald-300 tabular-nums mt-0.5">
                        {report.leads.toLocaleString('fr-FR')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#71717A]">Budget</p>
                      <p className="font-mono text-xs font-semibold text-[#F4F4F5] tabular-nums mt-0.5">
                        {report.spendUsd}$
                      </p>
                    </div>
                  </div>

                  {report.summary && (
                    <p className="text-xs text-[#A1A1AA] leading-relaxed break-words">
                      {report.summary}
                    </p>
                  )}

                  {report.reportUrl && (
                    <a
                      href={report.reportUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#A78BFA] hover:text-white underline"
                    >
                      Ouvrir le rapport externe
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Report Create/Edit Modal */}
      {reportModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSaveReport}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto studio-scroll bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
                  {reportForm.id ? 'Modifier le rapport' : 'Publier un rapport de campagne'}
                </h3>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Visible par vous et par le client propriétaire de la commande.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="text-[#71717A] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!reportForm.id && (
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">Commande liée *</label>
                <SelectMenu
                  value={reportForm.orderId}
                  options={reportOrderOptions}
                  onChange={(val) => setReportForm((prev) => ({ ...prev, orderId: val }))}
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1">Titre du rapport *</label>
              <input
                type="text"
                required
                maxLength={160}
                value={reportForm.title}
                onChange={(e) => setReportForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Ex: Bilan campagne Facebook — Semaine 1"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">Impressions / vues</label>
                <input
                  type="number"
                  min={0}
                  value={reportForm.impressions}
                  onChange={(e) =>
                    setReportForm((prev) => ({ ...prev, impressions: e.target.value }))
                  }
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">Clics</label>
                <input
                  type="number"
                  min={0}
                  value={reportForm.clicks}
                  onChange={(e) => setReportForm((prev) => ({ ...prev, clicks: e.target.value }))}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">Leads / messages</label>
                <input
                  type="number"
                  min={0}
                  value={reportForm.leads}
                  onChange={(e) => setReportForm((prev) => ({ ...prev, leads: e.target.value }))}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs text-[#A1A1AA] mb-1">Budget dépensé ($)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={reportForm.spendUsd}
                  onChange={(e) =>
                    setReportForm((prev) => ({ ...prev, spendUsd: e.target.value }))
                  }
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1">
                Lien externe (PDF, Drive, Meta Ads) — optionnel
              </label>
              <input
                type="url"
                maxLength={500}
                value={reportForm.reportUrl}
                onChange={(e) => setReportForm((prev) => ({ ...prev, reportUrl: e.target.value }))}
                placeholder="https://..."
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs text-[#A1A1AA] mb-1">Résumé &amp; recommandations</label>
              <textarea
                rows={3}
                maxLength={1500}
                value={reportForm.summary}
                onChange={(e) => setReportForm((prev) => ({ ...prev, summary: e.target.value }))}
                placeholder="Analyse des résultats et prochaines actions..."
                className={inputClass}
              />
            </div>

            {reportError && (
              <p className="text-xs text-rose-200 bg-rose-950/60 border border-rose-800/60 rounded-lg px-3.5 py-2.5">
                {reportError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs font-medium text-[#E4E4E7] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={reportSaving}
                className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {reportSaving ? 'Enregistrement...' : 'Publier le rapport'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Order Confirm Modal */}
      {orderToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-md bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
                Supprimer la commande {orderToDelete.id} ?
              </h3>
              <p className="mt-1.5 text-xs text-[#A1A1AA] leading-relaxed">
                Cette action supprime définitivement la commande de {orderToDelete.userName} ({orderToDelete.prix}$).
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOrderToDelete(null)}
                className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs font-medium text-[#E4E4E7] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={savingOrderId === orderToDelete.id}
                onClick={handleDeleteOrder}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Report Confirm Modal */}
      {reportToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-md bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
                Supprimer ce rapport ?
              </h3>
              <p className="mt-1.5 text-xs text-[#A1A1AA] leading-relaxed">
                « {reportToDelete.title} » ne sera plus visible ni pour vous ni pour le client.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportToDelete(null)}
                className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs font-medium text-[#E4E4E7] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={reportSaving}
                onClick={handleDeleteReport}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
