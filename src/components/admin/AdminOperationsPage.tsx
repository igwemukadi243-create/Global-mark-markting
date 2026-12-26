import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  MessageSquare,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteComplaint,
  deletePromotion,
  deleteRefund,
  saveComplaint,
  savePromotion,
  saveRefund,
} from '../../lib/adminApi';
import type {
  AdminPermissions,
  AdOrder,
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  PaymentMethod,
  Promotion,
  Refund,
  RefundStatus,
  UserProfile,
} from '../../types';
import { SelectMenu, type SelectOption } from '../SelectMenu';
import { AnimatedCounter, GM_SPRING } from '../motion/MotionPrimitives';

interface AdminOperationsPageProps {
  adminProfile: UserProfile;
  actorRoleLabel: string;
  permissions: AdminPermissions;
  isSuperAdmin: boolean;
  complaints: Complaint[];
  refunds: Refund[];
  promotions: Promotion[];
  orders: AdOrder[];
  onOpenChat: (userId: string) => void;
}

type OpsTab = 'complaints' | 'refunds' | 'promotions';

const PRIORITY_OPTIONS: SelectOption<ComplaintPriority>[] = [
  { value: 'low', label: 'Faible' },
  { value: 'normal', label: 'Normale' },
  { value: 'high', label: 'Élevée' },
  { value: 'urgent', label: 'Urgente' },
];

const COMPLAINT_STATUS_OPTIONS: SelectOption<ComplaintStatus>[] = [
  { value: 'open', label: 'Ouverte' },
  { value: 'in_progress', label: 'En cours' },
  { value: 'resolved', label: 'Résolue' },
  { value: 'rejected', label: 'Rejetée' },
];

const REFUND_STATUS_OPTIONS: SelectOption<RefundStatus>[] = [
  { value: 'requested', label: 'Demandé' },
  { value: 'approved', label: 'Approuvé' },
  { value: 'processed', label: 'Remboursé' },
  { value: 'rejected', label: 'Refusé' },
];

const METHOD_OPTIONS: SelectOption<PaymentMethod>[] = [
  { value: 'Orange Money', label: 'Orange Money' },
  { value: 'Airtel Money', label: 'Airtel Money' },
  { value: 'M-Pesa', label: 'M-Pesa' },
];

export const AdminOperationsPage: React.FC<AdminOperationsPageProps> = ({
  adminProfile,
  actorRoleLabel,
  permissions,
  isSuperAdmin,
  complaints,
  refunds,
  promotions,
  orders,
  onOpenChat,
}) => {
  const canComplaints = isSuperAdmin || permissions.manageComplaints;
  const canRefunds = isSuperAdmin || permissions.manageRefunds;
  const canPromotions = isSuperAdmin || permissions.managePromotions;

  const defaultTab: OpsTab = canComplaints
    ? 'complaints'
    : canRefunds
      ? 'refunds'
      : 'promotions';
  const [tab, setTab] = useState<OpsTab>(defaultTab);

  // Complaint modal
  const [cmpOpen, setCmpOpen] = useState(false);
  const [cmpId, setCmpId] = useState<string | undefined>(undefined);
  const [cmpUserId, setCmpUserId] = useState(adminProfile.uid);
  const [cmpUserName, setCmpUserName] = useState('');
  const [cmpUserEmail, setCmpUserEmail] = useState('');
  const [cmpOrderId, setCmpOrderId] = useState('');
  const [cmpSubject, setCmpSubject] = useState('');
  const [cmpDesc, setCmpDesc] = useState('');
  const [cmpPriority, setCmpPriority] = useState<ComplaintPriority>('normal');
  const [cmpStatus, setCmpStatus] = useState<ComplaintStatus>('open');
  const [cmpResponse, setCmpResponse] = useState('');

  // Refund modal
  const [refOpen, setRefOpen] = useState(false);
  const [refId, setRefId] = useState<string | undefined>(undefined);
  const [refUserId, setRefUserId] = useState(adminProfile.uid);
  const [refUserName, setRefUserName] = useState('');
  const [refUserEmail, setRefUserEmail] = useState('');
  const [refOrderId, setRefOrderId] = useState('');
  const [refAmount, setRefAmount] = useState('25');
  const [refMethod, setRefMethod] = useState<PaymentMethod>('Orange Money');
  const [refPhone, setRefPhone] = useState('');
  const [refReason, setRefReason] = useState('');
  const [refStatus, setRefStatus] = useState<RefundStatus>('requested');
  const [refNote, setRefNote] = useState('');

  // Promo modal
  const [prmOpen, setPrmOpen] = useState(false);
  const [prmId, setPrmId] = useState<string | undefined>(undefined);
  const [prmCode, setPrmCode] = useState('');
  const [prmTitle, setPrmTitle] = useState('');
  const [prmType, setPrmType] = useState<'percent' | 'fixed'>('percent');
  const [prmValue, setPrmValue] = useState('10');
  const [prmMin, setPrmMin] = useState('0');
  const [prmMaxUses, setPrmMaxUses] = useState('0');
  const [prmExpires, setPrmExpires] = useState('');
  const [prmActive, setPrmActive] = useState(true);

  const [busy, setBusy] = useState(false);
  const [modalErr, setModalErr] = useState('');

  const orderSelectOptions: SelectOption<string>[] = useMemo(
    () => [
      { value: '', label: 'Aucune commande liée' },
      ...orders.slice(0, 60).map((o) => ({
        value: o.id,
        label: `${o.id} · ${o.userName}`,
        meta: `${o.prix}$`,
      })),
    ],
    [orders]
  );

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500';

  const openNewComplaint = () => {
    setCmpId(undefined);
    setCmpUserId(adminProfile.uid);
    setCmpUserName('');
    setCmpUserEmail('');
    setCmpOrderId('');
    setCmpSubject('');
    setCmpDesc('');
    setCmpPriority('normal');
    setCmpStatus('open');
    setCmpResponse('');
    setModalErr('');
    setCmpOpen(true);
  };

  const openEditComplaint = (c: Complaint) => {
    setCmpId(c.id);
    setCmpUserId(c.userId);
    setCmpUserName(c.userName);
    setCmpUserEmail(c.userEmail);
    setCmpOrderId(c.orderId);
    setCmpSubject(c.subject);
    setCmpDesc(c.description);
    setCmpPriority(c.priority);
    setCmpStatus(c.status);
    setCmpResponse(c.adminResponse);
    setModalErr('');
    setCmpOpen(true);
  };

  const handleSaveComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setModalErr('');
    try {
      const linked = orders.find((o) => o.id === cmpOrderId);
      await saveComplaint({
        id: cmpId,
        actor: adminProfile,
        actorRole: actorRoleLabel,
        userId: linked?.userId || cmpUserId || adminProfile.uid,
        userName: cmpUserName || linked?.userName || 'Client',
        userEmail: cmpUserEmail || linked?.userEmail || '',
        orderId: cmpOrderId,
        subject: cmpSubject,
        description: cmpDesc,
        priority: cmpPriority,
        status: cmpStatus,
        adminResponse: cmpResponse,
        assignedTo: adminProfile.email,
      });
      setCmpOpen(false);
    } catch (err) {
      setModalErr(err instanceof Error ? err.message : 'Erreur de sauvegarde.');
    } finally {
      setBusy(false);
    }
  };

  const openNewRefund = () => {
    setRefId(undefined);
    setRefUserId(adminProfile.uid);
    setRefUserName('');
    setRefUserEmail('');
    setRefOrderId('');
    setRefAmount('25');
    setRefMethod('Orange Money');
    setRefPhone('');
    setRefReason('');
    setRefStatus('requested');
    setRefNote('');
    setModalErr('');
    setRefOpen(true);
  };

  const openEditRefund = (r: Refund) => {
    setRefId(r.id);
    setRefUserId(r.userId);
    setRefUserName(r.userName);
    setRefUserEmail(r.userEmail);
    setRefOrderId(r.orderId);
    setRefAmount(String(r.amountUsd));
    setRefMethod(r.method);
    setRefPhone(r.phoneNumber);
    setRefReason(r.reason);
    setRefStatus(r.status);
    setRefNote(r.adminNote);
    setModalErr('');
    setRefOpen(true);
  };

  const handleSaveRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setModalErr('');
    try {
      const linked = orders.find((o) => o.id === refOrderId);
      await saveRefund({
        id: refId,
        actor: adminProfile,
        actorRole: actorRoleLabel,
        userId: linked?.userId || refUserId || adminProfile.uid,
        userName: refUserName || linked?.userName || 'Client',
        userEmail: refUserEmail || linked?.userEmail || '',
        orderId: refOrderId,
        amountUsd: Number(refAmount) || 1,
        method: refMethod,
        phoneNumber: refPhone,
        reason: refReason,
        status: refStatus,
        adminNote: refNote,
        processedBy: refStatus === 'processed' || refStatus === 'approved' ? adminProfile.email : '',
      });
      setRefOpen(false);
    } catch (err) {
      setModalErr(err instanceof Error ? err.message : 'Erreur de sauvegarde.');
    } finally {
      setBusy(false);
    }
  };

  const openNewPromo = () => {
    setPrmId(undefined);
    setPrmCode('');
    setPrmTitle('');
    setPrmType('percent');
    setPrmValue('10');
    setPrmMin('0');
    setPrmMaxUses('0');
    setPrmExpires('');
    setPrmActive(true);
    setModalErr('');
    setPrmOpen(true);
  };

  const openEditPromo = (p: Promotion) => {
    setPrmId(p.id);
    setPrmCode(p.code);
    setPrmTitle(p.title);
    setPrmType(p.discountType);
    setPrmValue(String(p.discountValue));
    setPrmMin(String(p.minOrderUsd));
    setPrmMaxUses(String(p.maxUses));
    setPrmExpires(p.expiresAt);
    setPrmActive(p.active);
    setModalErr('');
    setPrmOpen(true);
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setModalErr('');
    try {
      await savePromotion({
        id: prmId,
        actor: adminProfile,
        actorRole: actorRoleLabel,
        code: prmCode,
        title: prmTitle,
        discountType: prmType,
        discountValue: Number(prmValue) || 1,
        minOrderUsd: Number(prmMin) || 0,
        maxUses: Number(prmMaxUses) || 0,
        active: prmActive,
        expiresAt: prmExpires,
      });
      setPrmOpen(false);
    } catch (err) {
      setModalErr(err instanceof Error ? err.message : 'Erreur de sauvegarde.');
    } finally {
      setBusy(false);
    }
  };

  const openComplaintsCount = complaints.filter(
    (c) => c.status === 'open' || c.status === 'in_progress'
  ).length;
  const pendingRefundsSum = refunds
    .filter((r) => r.status === 'requested' || r.status === 'approved')
    .reduce((s, r) => s + Number(r.amountUsd || 0), 0);

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#24242F] border border-[#24242F] rounded-xl overflow-hidden">
        <div className="bg-[#121218] p-4">
          <p className="text-[11px] text-[#71717A]">Réclamations ouvertes</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            <AnimatedCounter value={openComplaintsCount} formatLocale={false} />
          </p>
        </div>
        <div className="bg-[#121218] p-4">
          <p className="text-[11px] text-[#71717A]">Remboursements en attente</p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-300 tabular-nums">
            <AnimatedCounter value={pendingRefundsSum} suffix="$" formatLocale={false} />
          </p>
        </div>
        <div className="bg-[#121218] p-4">
          <p className="text-[11px] text-[#71717A]">Codes promo actifs</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            <AnimatedCounter value={promotions.filter((p) => p.active).length} formatLocale={false} />
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#121218] border border-[#24242F] w-fit">
        {canComplaints && (
          <button
            type="button"
            onClick={() => setTab('complaints')}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              tab === 'complaints' ? 'text-[#F4F4F5]' : 'text-[#8E8E9E] hover:text-white'
            }`}
          >
            {tab === 'complaints' && (
              <motion.span
                layoutId="opsTabPill"
                transition={GM_SPRING}
                className="absolute inset-0 rounded-lg bg-[#222232]"
              />
            )}
            <AlertCircle className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">Réclamations ({complaints.length})</span>
          </button>
        )}
        {canRefunds && (
          <button
            type="button"
            onClick={() => setTab('refunds')}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              tab === 'refunds' ? 'text-[#F4F4F5]' : 'text-[#8E8E9E] hover:text-white'
            }`}
          >
            {tab === 'refunds' && (
              <motion.span
                layoutId="opsTabPill"
                transition={GM_SPRING}
                className="absolute inset-0 rounded-lg bg-[#222232]"
              />
            )}
            <RotateCcw className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">Remboursements ({refunds.length})</span>
          </button>
        )}
        {canPromotions && (
          <button
            type="button"
            onClick={() => setTab('promotions')}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              tab === 'promotions' ? 'text-[#F4F4F5]' : 'text-[#8E8E9E] hover:text-white'
            }`}
          >
            {tab === 'promotions' && (
              <motion.span
                layoutId="opsTabPill"
                transition={GM_SPRING}
                className="absolute inset-0 rounded-lg bg-[#222232]"
              />
            )}
            <Tag className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">Promotions ({promotions.length})</span>
          </button>
        )}
      </div>

      {/* COMPLAINTS */}
      {tab === 'complaints' && canComplaints && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewComplaint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvelle réclamation
            </button>
          </div>
          <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden">
            {complaints.length === 0 ? (
              <p className="p-10 text-center text-xs text-[#71717A]">
                Aucune réclamation enregistrée.
              </p>
            ) : (
              <div className="divide-y divide-[#24242F]">
                {complaints.map((c, idx) => (
                  <div
                    key={c.id}
                    style={{ animationDelay: `${Math.min(idx * 30, 180)}ms` }}
                    className="animate-row-in p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[#F4F4F5]">{c.subject}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#181822] border border-[#2C2C3B] text-[#A78BFA]">
                          {COMPLAINT_STATUS_OPTIONS.find((s) => s.value === c.status)?.label || c.status}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                            c.priority === 'urgent' || c.priority === 'high'
                              ? 'bg-rose-950/45 border-rose-800/45 text-rose-300'
                              : 'bg-[#181822] border-[#2C2C3B] text-[#A1A1AA]'
                          }`}
                        >
                          {PRIORITY_OPTIONS.find((p) => p.value === c.priority)?.label || c.priority}
                        </span>
                      </div>
                      <p className="text-xs text-[#A1A1AA]">
                        {c.userName} {c.orderId ? `· Commande ${c.orderId}` : ''}
                      </p>
                      <p className="text-xs text-[#D4D4D8] leading-relaxed">{c.description}</p>
                      {c.adminResponse && (
                        <p className="text-xs text-emerald-200 bg-emerald-950/25 border border-emerald-700/35 rounded-lg px-3 py-2 mt-2">
                          <strong>Réponse équipe :</strong> {c.adminResponse}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenChat(c.userId)}
                        title="Ouvrir le chat client"
                        className="p-2 rounded-lg bg-[#181822] border border-[#2C2C3B] hover:border-violet-500/50 text-[#C4B5FD] cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditComplaint(c)}
                        className="p-2 rounded-lg bg-[#181822] border border-[#2C2C3B] hover:border-violet-500/50 text-[#E4E4E7] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => deleteComplaint(adminProfile, c.id)}
                          className="p-2 rounded-lg bg-rose-950/35 border border-rose-800/45 text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* REFUNDS */}
      {tab === 'refunds' && canRefunds && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewRefund}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Enregistrer un remboursement
            </button>
          </div>
          <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden">
            {refunds.length === 0 ? (
              <p className="p-10 text-center text-xs text-[#71717A]">
                Aucun remboursement enregistré.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0E0E14] text-[#71717A] border-b border-[#24242F]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Client / Commande</th>
                      <th className="px-5 py-3 font-medium">Montant</th>
                      <th className="px-5 py-3 font-medium">Opérateur</th>
                      <th className="px-5 py-3 font-medium">Statut</th>
                      <th className="px-5 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#24242F]">
                    {refunds.map((r, idx) => (
                      <tr
                        key={r.id}
                        style={{ animationDelay: `${Math.min(idx * 25, 180)}ms` }}
                        className="animate-row-in hover:bg-[#161620]"
                      >
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#F4F4F5]">{r.userName}</p>
                          <p className="text-[11px] text-[#71717A]">
                            {r.orderId || 'Sans réf.'} · {r.reason}
                          </p>
                        </td>
                        <td className="px-5 py-3.5 font-mono font-bold text-[#F4F4F5] tabular-nums">
                          {r.amountUsd}$
                        </td>
                        <td className="px-5 py-3.5 text-[#D4D4D8]">
                          {r.method}
                          {r.phoneNumber && (
                            <span className="block font-mono text-[11px] text-[#71717A]">
                              {r.phoneNumber}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] ${
                              r.status === 'processed'
                                ? 'bg-emerald-950/45 border-emerald-700/45 text-emerald-300'
                                : r.status === 'rejected'
                                  ? 'bg-rose-950/45 border-rose-800/45 text-rose-300'
                                  : 'bg-amber-950/45 border-amber-700/45 text-amber-300'
                            }`}
                          >
                            {r.status === 'processed' && <CheckCircle2 className="w-3 h-3" />}
                            {REFUND_STATUS_OPTIONS.find((s) => s.value === r.status)?.label || r.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditRefund(r)}
                              className="p-2 rounded-lg bg-[#181822] border border-[#2C2C3B] hover:border-violet-500/50 text-[#E4E4E7] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => deleteRefund(adminProfile, r.id)}
                                className="p-2 rounded-lg bg-rose-950/35 border border-rose-800/45 text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PROMOTIONS */}
      {tab === 'promotions' && canPromotions && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewPromo}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Créer un code promo
            </button>
          </div>
          {promotions.length === 0 ? (
            <div className="bg-[#121218] border border-[#24242F] rounded-xl p-10 text-center text-xs text-[#71717A]">
              Aucun code promotionnel configuré.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {promotions.map((p, idx) => (
                <div
                  key={p.id}
                  style={{ animationDelay: `${Math.min(idx * 35, 180)}ms` }}
                  className="animate-row-in bg-[#121218] border border-[#24242F] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-base font-bold text-[#C4B5FD] tracking-wider">
                        {p.code}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                          p.active
                            ? 'bg-emerald-950/45 border-emerald-700/45 text-emerald-300'
                            : 'bg-[#181822] border-[#2C2C3B] text-[#71717A]'
                        }`}
                      >
                        {p.active ? 'Actif' : 'Inactif'}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#F4F4F5]">{p.title}</p>
                    <p className="font-mono text-xs text-[#A1A1AA]">
                      Remise :{' '}
                      <strong className="text-white">
                        {p.discountValue}
                        {p.discountType === 'percent' ? '%' : '$'}
                      </strong>{' '}
                      · Min. {p.minOrderUsd}$
                    </p>
                    <p className="text-[11px] text-[#71717A]">
                      Utilisations : {p.usedCount}
                      {p.maxUses > 0 ? ` / ${p.maxUses}` : ' (illimité)'}
                      {p.expiresAt ? ` · Exp. ${p.expiresAt}` : ''}
                    </p>
                  </div>
                  <div className="flex justify-end gap-2 pt-3 border-t border-[#24242F]">
                    <button
                      type="button"
                      onClick={() => openEditPromo(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#181822] border border-[#2C2C3B] text-xs text-[#E4E4E7] cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePromotion(adminProfile, actorRoleLabel, p.id, p.code)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-950/35 border border-rose-800/45 text-xs text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* COMPLAINT MODAL */}
      {cmpOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form onSubmit={handleSaveComplaint} className="w-full max-w-lg bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-4 max-h-[90dvh] overflow-y-auto studio-scroll">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
                {cmpId ? 'Traiter la réclamation' : 'Nouvelle réclamation'}
              </h3>
              <button type="button" onClick={() => setCmpOpen(false)} className="text-[#71717A] hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#A1A1AA] mb-1">Commande liée</label>
                <SelectMenu value={cmpOrderId} options={orderSelectOptions} onChange={setCmpOrderId} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Nom client</label>
                  <input type="text" value={cmpUserName} onChange={(e) => setCmpUserName(e.target.value)} placeholder="Auto depuis commande" className={inputClass} />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Email client</label>
                  <input type="email" value={cmpUserEmail} onChange={(e) => setCmpUserEmail(e.target.value)} className={inputClass} />
                </div>
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Objet *</label>
                <input type="text" required value={cmpSubject} onChange={(e) => setCmpSubject(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Description *</label>
                <textarea rows={3} required value={cmpDesc} onChange={(e) => setCmpDesc(e.target.value)} className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Priorité</label>
                  <SelectMenu value={cmpPriority} options={PRIORITY_OPTIONS} onChange={setCmpPriority} />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Statut</label>
                  <SelectMenu value={cmpStatus} options={COMPLAINT_STATUS_OPTIONS} onChange={setCmpStatus} />
                </div>
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Réponse administrateur</label>
                <textarea rows={3} value={cmpResponse} onChange={(e) => setCmpResponse(e.target.value)} className={inputClass} />
              </div>
            </div>
            {modalErr && <p className="text-xs text-rose-300">{modalErr}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCmpOpen(false)} className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs text-[#E4E4E7] cursor-pointer">Annuler</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer">{busy ? '...' : 'Enregistrer'}</button>
            </div>
          </form>
        </div>
      )}

      {/* REFUND MODAL */}
      {refOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form onSubmit={handleSaveRefund} className="w-full max-w-lg bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-4 max-h-[90dvh] overflow-y-auto studio-scroll">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
                {refId ? 'Mettre à jour le remboursement' : 'Nouveau remboursement'}
              </h3>
              <button type="button" onClick={() => setRefOpen(false)} className="text-[#71717A] hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#A1A1AA] mb-1">Commande liée</label>
                <SelectMenu value={refOrderId} options={orderSelectOptions} onChange={setRefOrderId} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Nom client</label>
                  <input type="text" value={refUserName} onChange={(e) => setRefUserName(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Montant ($) *</label>
                  <input type="number" step="0.01" min="1" required value={refAmount} onChange={(e) => setRefAmount(e.target.value)} className={inputClass} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Opérateur Mobile Money</label>
                  <SelectMenu value={refMethod} options={METHOD_OPTIONS} onChange={setRefMethod} />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Numéro de remboursement</label>
                  <input type="text" value={refPhone} onChange={(e) => setRefPhone(e.target.value)} placeholder="+243..." className={inputClass} />
                </div>
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Motif *</label>
                <textarea rows={2} required value={refReason} onChange={(e) => setRefReason(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Statut</label>
                <SelectMenu value={refStatus} options={REFUND_STATUS_OPTIONS} onChange={setRefStatus} />
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Note interne / référence transaction</label>
                <textarea rows={2} value={refNote} onChange={(e) => setRefNote(e.target.value)} className={inputClass} />
              </div>
            </div>
            {modalErr && <p className="text-xs text-rose-300">{modalErr}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefOpen(false)} className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs text-[#E4E4E7] cursor-pointer">Annuler</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer">{busy ? '...' : 'Enregistrer'}</button>
            </div>
          </form>
        </div>
      )}

      {/* PROMO MODAL */}
      {prmOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form onSubmit={handleSavePromo} className="w-full max-w-md bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
                {prmId ? 'Modifier la promotion' : 'Nouveau code promo'}
              </h3>
              <button type="button" onClick={() => setPrmOpen(false)} className="text-[#71717A] hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#A1A1AA] mb-1">Code promo *</label>
                <input type="text" required maxLength={40} value={prmCode} onChange={(e) => setPrmCode(e.target.value.toUpperCase())} placeholder="EX: LAUNCH15" className={`${inputClass} font-mono uppercase`} />
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Libellé *</label>
                <input type="text" required maxLength={160} value={prmTitle} onChange={(e) => setPrmTitle(e.target.value)} placeholder="Offre lancement Kinshasa" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Type</label>
                  <SelectMenu
                    value={prmType}
                    options={[
                      { value: 'percent', label: 'Pourcentage (%)' },
                      { value: 'fixed', label: 'Montant fixe ($)' },
                    ]}
                    onChange={setPrmType}
                  />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Valeur *</label>
                  <input type="number" min="1" required value={prmValue} onChange={(e) => setPrmValue(e.target.value)} className={inputClass} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Commande min. ($)</label>
                  <input type="number" min="0" value={prmMin} onChange={(e) => setPrmMin(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Limite d’usage (0=∞)</label>
                  <input type="number" min="0" value={prmMaxUses} onChange={(e) => setPrmMaxUses(e.target.value)} className={inputClass} />
                </div>
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Date d’expiration</label>
                <input type="date" value={prmExpires} onChange={(e) => setPrmExpires(e.target.value)} className={inputClass} />
              </div>
              <label className="inline-flex items-center gap-2 text-[#D4D4D8] cursor-pointer">
                <input type="checkbox" checked={prmActive} onChange={(e) => setPrmActive(e.target.checked)} className="accent-violet-600" />
                <span>Code promo actif</span>
              </label>
            </div>
            {modalErr && <p className="text-xs text-rose-300">{modalErr}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPrmOpen(false)} className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs text-[#E4E4E7] cursor-pointer">Annuler</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer">{busy ? '...' : 'Enregistrer'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
