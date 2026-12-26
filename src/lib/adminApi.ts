import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { sanitizeDelegatedPermissions, SUPER_ADMIN_EMAIL } from './permissions';
import type {
  AdminPermissions,
  AdminRole,
  AuditCategory,
  AuditSeverity,
  ComplaintPriority,
  ComplaintStatus,
  GeneralSettings,
  NovaConfig,
  NovaKnowledgeCategory,
  PaymentMethod,
  RefundStatus,
  TeamMember,
  UserProfile,
} from '../types';

function clamp(val: string, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

function safeUrl(val: string, max = 500): string {
  const trimmed = clamp(val, max);
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ============================================================
// AUDIT & SECURITY LOGGING (Append-Only)
// ============================================================
export async function writeAuditLog(params: {
  actor: Pick<UserProfile, 'uid' | 'email' | 'name'>;
  actorRole: string;
  category: AuditCategory;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: string;
  severity?: AuditSeverity;
}): Promise<void> {
  const id = makeId('aud');
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      id,
      actorUid: params.actor.uid,
      actorEmail: clamp(params.actor.email, 200),
      actorName: clamp(params.actor.name || 'Utilisateur', 120),
      actorRole: clamp(params.actorRole || 'client', 60),
      category: params.category,
      action: clamp(params.action, 160),
      targetType: clamp(params.targetType || '', 80),
      targetId: clamp(params.targetId || '', 128),
      details: clamp(params.details || '', 1500),
      severity: params.severity || 'info',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking log write failure shouldn't halt user operation
  }
}

// ============================================================
// MULTI-ADMIN TEAM & PERMISSIONS (Super Admin only in rules!)
// ============================================================
export async function inviteOrUpdateTeamMember(params: {
  actor: UserProfile;
  email: string;
  name: string;
  role: Exclude<AdminRole, 'super_admin'>;
  status: 'active' | 'suspended' | 'revoked';
  permissions: AdminPermissions;
  isEdit?: boolean;
}): Promise<void> {
  const normalizedEmail = params.email.trim().toLowerCase();
  if (!normalizedEmail || !/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(normalizedEmail)) {
    throw new Error('Adresse email invalide.');
  }
  if (normalizedEmail === SUPER_ADMIN_EMAIL.toLowerCase()) {
    throw new Error('Le compte d’administration générale ne peut être ni modifié ni dupliqué.');
  }
  const path = `teamMembers/${normalizedEmail}`;
  const docRef = doc(db, 'teamMembers', normalizedEmail);
  try {
    const existing = await getDoc(docRef);
    const safePerms = sanitizeDelegatedPermissions(params.permissions);
    const payload: Record<string, unknown> = {
      email: normalizedEmail,
      name: clamp(params.name || normalizedEmail.split('@')[0], 120),
      role: params.role,
      status: params.status,
      permissions: safePerms,
      invitedBy: clamp(params.actor.email, 200),
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists() && existing.data().uid) {
      payload.uid = existing.data().uid;
    }
    if (existing.exists() && existing.data().lastLoginAt) {
      payload.lastLoginAt = existing.data().lastLoginAt;
    }
    await setDoc(docRef, payload);
    await writeAuditLog({
      actor: params.actor,
      actorRole: 'super_admin',
      category: 'team',
      action: params.isEdit || existing.exists() ? 'Mise à jour administrateur' : 'Invitation administrateur',
      targetType: 'teamMember',
      targetId: normalizedEmail,
      details: `Rôle: ${params.role} · Statut: ${params.status}`,
      severity: params.status === 'revoked' ? 'warning' : 'info',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeTeamMember(actor: UserProfile, email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === SUPER_ADMIN_EMAIL.toLowerCase()) {
    throw new Error('Le compte d’administration générale est protégé.');
  }
  const path = `teamMembers/${normalizedEmail}`;
  try {
    await deleteDoc(doc(db, 'teamMembers', normalizedEmail));
    await writeAuditLog({
      actor,
      actorRole: 'super_admin',
      category: 'team',
      action: 'Suppression compte administrateur',
      targetType: 'teamMember',
      targetId: normalizedEmail,
      details: 'Accès révoqué définitivement.',
      severity: 'critical',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================
// GENERAL SETTINGS
// ============================================================
export async function saveGeneralSettings(
  actor: UserProfile,
  actorRole: string,
  settings: Omit<GeneralSettings, 'updatedBy' | 'updatedAt'>
): Promise<void> {
  const path = 'settings/general';
  try {
    await setDoc(doc(db, 'settings', 'general'), {
      brandName: clamp(settings.brandName || 'Global Mark', 80),
      tagline: clamp(settings.tagline, 200),
      supportEmail: clamp(settings.supportEmail, 200),
      location: clamp(settings.location, 140),
      businessHours: clamp(settings.businessHours, 140),
      announcement: clamp(settings.announcement, 300),
      announcementActive: Boolean(settings.announcementActive),
      currency: clamp(settings.currency || 'USD', 10),
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actor,
      actorRole,
      category: 'admin',
      action: 'Modification paramètres généraux',
      targetType: 'settings',
      targetId: 'general',
      details: `Annonce active: ${settings.announcementActive ? 'oui' : 'non'}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================
// NOVA AI CONFIGURATION, KNOWLEDGE BASE & LOGS
// ============================================================
export async function saveNovaConfig(
  actor: UserProfile,
  actorRole: string,
  config: Omit<NovaConfig, 'updatedBy' | 'updatedAt'>
): Promise<void> {
  const path = 'settings/nova';
  try {
    await setDoc(doc(db, 'settings', 'nova'), {
      enabled: Boolean(config.enabled),
      mode: config.mode === 'manual' ? 'manual' : 'auto',
      provider: config.provider === 'compatible' ? 'compatible' : 'gemini',
      aiName: clamp(config.aiName || 'NOVA AI', 60),
      mentionMukadev: Boolean(config.mentionMukadev),
      personality: clamp(config.personality, 400),
      systemInstructions: clamp(config.systemInstructions, 4000),
      welcomeMessage: clamp(config.welcomeMessage, 500),
      handoffKeywords: clamp(config.handoffKeywords, 500),
      handoffMessage: clamp(config.handoffMessage, 500),
      updatedBy: actor.uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actor,
      actorRole,
      category: 'nova',
      action: 'Mise à jour configuration NOVA AI',
      targetType: 'settings',
      targetId: 'nova',
      details: `Actif: ${config.enabled ? 'oui' : 'non'} · Mode: ${config.mode} · Fournisseur: ${config.provider}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveNovaKnowledgeItem(params: {
  actor: UserProfile;
  actorRole: string;
  id?: string;
  title: string;
  category: NovaKnowledgeCategory;
  content: string;
  active: boolean;
}): Promise<void> {
  const id = params.id && /^[a-zA-Z0-9_-]+$/.test(params.id) ? params.id : makeId('kb');
  const path = `novaKnowledge/${id}`;
  try {
    await setDoc(doc(db, 'novaKnowledge', id), {
      id,
      title: clamp(params.title, 160),
      category: params.category,
      content: clamp(params.content, 3000),
      active: Boolean(params.active),
      updatedBy: params.actor.uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actor: params.actor,
      actorRole: params.actorRole,
      category: 'nova',
      action: params.id ? 'Article base de connaissances modifié' : 'Article base de connaissances ajouté',
      targetType: 'novaKnowledge',
      targetId: id,
      details: clamp(params.title, 160),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteNovaKnowledgeItem(
  actor: UserProfile,
  actorRole: string,
  id: string,
  title: string
): Promise<void> {
  const path = `novaKnowledge/${id}`;
  try {
    await deleteDoc(doc(db, 'novaKnowledge', id));
    await writeAuditLog({
      actor,
      actorRole,
      category: 'nova',
      action: 'Article base de connaissances supprimé',
      targetType: 'novaKnowledge',
      targetId: id,
      details: title,
      severity: 'warning',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logNovaInteraction(params: {
  conversationId: string;
  userId: string;
  userName: string;
  userPrompt: string;
  aiReply: string;
  mode: 'auto' | 'manual';
  model: string;
  escalated: boolean;
  handoffReason: string;
  latencyMs: number;
}): Promise<void> {
  const id = makeId('nl');
  try {
    await setDoc(doc(db, 'novaLogs', id), {
      id,
      conversationId: params.conversationId,
      userId: params.userId,
      userName: clamp(params.userName, 120),
      userPrompt: clamp(params.userPrompt, 2500),
      aiReply: clamp(params.aiReply, 3500),
      mode: params.mode,
      model: clamp(params.model, 80),
      escalated: Boolean(params.escalated),
      handoffReason: clamp(params.handoffReason, 300),
      latencyMs: Math.max(0, Math.min(120000, Math.round(params.latencyMs || 0))),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking
  }
}

export async function updateConversationAiState(
  conversationId: string,
  updates: {
    aiMode?: 'auto' | 'human';
    aiHandoffStatus?: 'none' | 'escalated' | 'resolved';
    aiHandoffReason?: string;
    aiAssignedAdmin?: string;
  }
): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.aiMode) payload.aiMode = updates.aiMode;
    if (updates.aiHandoffStatus) payload.aiHandoffStatus = updates.aiHandoffStatus;
    if (typeof updates.aiHandoffReason === 'string') {
      payload.aiHandoffReason = clamp(updates.aiHandoffReason, 300);
    }
    if (typeof updates.aiAssignedAdmin === 'string') {
      payload.aiAssignedAdmin = clamp(updates.aiAssignedAdmin, 200);
    }
    await updateDoc(doc(db, 'conversations', conversationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ============================================================
// COMPLAINTS (Réclamations)
// ============================================================
export async function saveComplaint(params: {
  id?: string;
  actor: UserProfile;
  actorRole: string;
  userId: string;
  userName: string;
  userEmail: string;
  orderId: string;
  subject: string;
  description: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  adminResponse: string;
  assignedTo: string;
}): Promise<void> {
  const id = params.id && /^[a-zA-Z0-9_-]+$/.test(params.id) ? params.id : makeId('rec');
  const path = `complaints/${id}`;
  const docRef = doc(db, 'complaints', id);
  try {
    const existing = params.id ? await getDoc(docRef) : null;
    await setDoc(docRef, {
      id,
      userId: params.userId,
      userName: clamp(params.userName, 120),
      userEmail: clamp(params.userEmail, 200),
      orderId: clamp(params.orderId, 40),
      subject: clamp(params.subject, 160),
      description: clamp(params.description, 2000),
      priority: params.priority,
      status: params.status,
      adminResponse: clamp(params.adminResponse, 1500),
      assignedTo: clamp(params.assignedTo, 200),
      createdAt: existing?.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actor: params.actor,
      actorRole: params.actorRole,
      category: 'support',
      action: params.id ? 'Réclamation mise à jour' : 'Réclamation créée',
      targetType: 'complaint',
      targetId: id,
      details: `${params.subject} · Statut: ${params.status}`,
      severity: params.priority === 'urgent' ? 'warning' : 'info',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteComplaint(actor: UserProfile, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'complaints', id));
    await writeAuditLog({
      actor,
      actorRole: 'super_admin',
      category: 'support',
      action: 'Réclamation supprimée',
      targetType: 'complaint',
      targetId: id,
      severity: 'warning',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `complaints/${id}`);
  }
}

// ============================================================
// REFUNDS (Remboursements)
// ============================================================
export async function saveRefund(params: {
  id?: string;
  actor: UserProfile;
  actorRole: string;
  userId: string;
  userName: string;
  userEmail: string;
  orderId: string;
  amountUsd: number;
  method: PaymentMethod;
  phoneNumber: string;
  reason: string;
  status: RefundStatus;
  adminNote: string;
  processedBy: string;
}): Promise<void> {
  const id = params.id && /^[a-zA-Z0-9_-]+$/.test(params.id) ? params.id : makeId('ref');
  const path = `refunds/${id}`;
  const docRef = doc(db, 'refunds', id);
  try {
    const existing = params.id ? await getDoc(docRef) : null;
    await setDoc(docRef, {
      id,
      userId: params.userId,
      userName: clamp(params.userName, 120),
      userEmail: clamp(params.userEmail, 200),
      orderId: clamp(params.orderId, 40),
      amountUsd: Math.max(0.01, Math.min(10000, Number(params.amountUsd) || 1)),
      method: params.method,
      phoneNumber: clamp(params.phoneNumber, 40),
      reason: clamp(params.reason, 1500),
      status: params.status,
      adminNote: clamp(params.adminNote, 1000),
      processedBy: clamp(params.processedBy, 200),
      createdAt: existing?.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actor: params.actor,
      actorRole: params.actorRole,
      category: 'finance',
      action: params.id ? 'Remboursement mis à jour' : 'Demande remboursement créée',
      targetType: 'refund',
      targetId: id,
      details: `${params.amountUsd}$ · ${params.method} · Statut: ${params.status}`,
      severity: params.status === 'processed' ? 'warning' : 'info',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRefund(actor: UserProfile, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'refunds', id));
    await writeAuditLog({
      actor,
      actorRole: 'super_admin',
      category: 'finance',
      action: 'Remboursement supprimé',
      targetType: 'refund',
      targetId: id,
      severity: 'warning',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `refunds/${id}`);
  }
}

// ============================================================
// PROMOTIONS
// ============================================================
export async function savePromotion(params: {
  id?: string;
  actor: UserProfile;
  actorRole: string;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderUsd: number;
  maxUses: number;
  usedCount?: number;
  active: boolean;
  expiresAt: string;
}): Promise<void> {
  const id = params.id && /^[a-zA-Z0-9_-]+$/.test(params.id) ? params.id : makeId('prm');
  const path = `promotions/${id}`;
  const docRef = doc(db, 'promotions', id);
  try {
    const existing = params.id ? await getDoc(docRef) : null;
    const cleanCode = clamp(params.code.toUpperCase().replace(/[^A-Z0-9_-]/g, ''), 40);
    if (cleanCode.length < 2) throw new Error('Code promo invalide (min. 2 caractères).');
    const maxVal = params.discountType === 'percent' ? 100 : 5000;
    await setDoc(docRef, {
      id,
      code: cleanCode,
      title: clamp(params.title, 160),
      discountType: params.discountType,
      discountValue: Math.max(1, Math.min(maxVal, Number(params.discountValue) || 1)),
      minOrderUsd: Math.max(0, Math.min(10000, Number(params.minOrderUsd) || 0)),
      maxUses: Math.max(0, Math.min(1000000, Math.round(Number(params.maxUses) || 0))),
      usedCount: existing?.exists() ? Number(existing.data().usedCount || 0) : Math.max(0, Number(params.usedCount || 0)),
      active: Boolean(params.active),
      expiresAt: clamp(params.expiresAt, 40),
      createdBy: existing?.exists() ? existing.data().createdBy : clamp(params.actor.email, 200),
      createdAt: existing?.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actor: params.actor,
      actorRole: params.actorRole,
      category: 'admin',
      action: params.id ? 'Promotion modifiée' : 'Promotion créée',
      targetType: 'promotion',
      targetId: cleanCode,
      details: `${params.discountValue}${params.discountType === 'percent' ? '%' : '$'} · Active: ${params.active ? 'oui' : 'non'}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePromotion(
  actor: UserProfile,
  actorRole: string,
  id: string,
  code: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'promotions', id));
    await writeAuditLog({
      actor,
      actorRole,
      category: 'admin',
      action: 'Promotion supprimée',
      targetType: 'promotion',
      targetId: code,
      severity: 'warning',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promotions/${id}`);
  }
}

// ============================================================
// BACKUP & RESTORE (Super Admin Only)
// ============================================================
export async function exportFullBackupJson(actor: UserProfile): Promise<Record<string, unknown>> {
  const collectionsToBackup = [
    'settings',
    'novaKnowledge',
    'promotions',
    'complaints',
    'refunds',
    'reports',
    'orders',
    'users',
    'teamMembers',
  ];
  const backup: Record<string, unknown> = {
    meta: {
      app: 'Global Mark',
      exportedAt: new Date().toISOString(),
      exportedBy: actor.email,
      version: '2.0',
    },
    data: {} as Record<string, unknown[]>,
  };
  const dataObj = backup.data as Record<string, { id: string; fields: Record<string, unknown> }[]>;

  for (const colName of collectionsToBackup) {
    try {
      const snap = await getDocs(collection(db, colName));
      dataObj[colName] = snap.docs.map((d) => ({
        id: d.id,
        fields: serializeForBackup(d.data()),
      }));
    } catch {
      dataObj[colName] = [];
    }
  }

  await writeAuditLog({
    actor,
    actorRole: 'super_admin',
    category: 'backup',
    action: 'Sauvegarde complète exportée',
    targetType: 'database',
    targetId: 'firestore',
    details: `Collections: ${collectionsToBackup.join(', ')}`,
    severity: 'info',
  });

  return backup;
}

function serializeForBackup(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object' && 'toDate' in v && typeof (v as { toDate?: unknown }).toDate === 'function') {
      out[k] = { __gmTimestamp: (v as { toDate: () => Date }).toDate().toISOString() };
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = serializeForBackup(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export async function restoreSafeBackupCollections(
  actor: UserProfile,
  backupJson: { data?: Record<string, { id: string; fields: Record<string, unknown> }[]> }
): Promise<{ restored: number; skipped: number }> {
  if (!backupJson?.data || typeof backupJson.data !== 'object') {
    throw new Error('Format de sauvegarde JSON invalide.');
  }
  const restorableCollections = ['novaKnowledge', 'promotions'];
  let restored = 0;
  let skipped = 0;

  for (const colName of restorableCollections) {
    const items = backupJson.data[colName];
    if (!Array.isArray(items)) continue;
    const batch = writeBatch(db);
    let count = 0;
    for (const item of items.slice(0, 100)) {
      if (!item?.id || !/^[a-zA-Z0-9_-]+$/.test(item.id) || !item.fields) {
        skipped += 1;
        continue;
      }
      const cleanFields: Record<string, unknown> = { ...item.fields };
      delete cleanFields.createdAt;
      cleanFields.updatedAt = serverTimestamp();
      if (colName === 'novaKnowledge') {
        cleanFields.updatedBy = actor.uid;
        cleanFields.id = item.id;
      } else if (colName === 'promotions') {
        cleanFields.createdAt = serverTimestamp();
        cleanFields.id = item.id;
      }
      batch.set(doc(db, colName, item.id), cleanFields, { merge: true });
      count += 1;
      restored += 1;
    }
    if (count > 0) await batch.commit();
  }

  // Also restore settings/general safely if present
  const settingsItems = backupJson.data.settings;
  if (Array.isArray(settingsItems)) {
    const gen = settingsItems.find((s) => s.id === 'general');
    if (gen?.fields) {
      await setDoc(doc(db, 'settings', 'general'), {
        brandName: clamp(String(gen.fields.brandName || 'Global Mark'), 80),
        tagline: clamp(String(gen.fields.tagline || ''), 200),
        supportEmail: clamp(String(gen.fields.supportEmail || ''), 200),
        location: clamp(String(gen.fields.location || ''), 140),
        businessHours: clamp(String(gen.fields.businessHours || ''), 140),
        announcement: clamp(String(gen.fields.announcement || ''), 300),
        announcementActive: Boolean(gen.fields.announcementActive),
        currency: clamp(String(gen.fields.currency || 'USD'), 10),
        updatedBy: actor.uid,
        updatedAt: serverTimestamp(),
      });
      restored += 1;
    }
  }

  await writeAuditLog({
    actor,
    actorRole: 'super_admin',
    category: 'backup',
    action: 'Restauration de sauvegarde exécutée',
    targetType: 'database',
    targetId: 'firestore',
    details: `${restored} document(s) restauré(s), ${skipped} ignoré(s).`,
    severity: 'warning',
  });

  return { restored, skipped };
}

// Re-export safeUrl and TeamMember check utility so unused warnings stay zero
export { safeUrl, limit };
export type { TeamMember };
