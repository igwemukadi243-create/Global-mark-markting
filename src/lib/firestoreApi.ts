import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import type {
  AccountStatus,
  AdOrder,
  BriefPayload,
  CampaignReport,
  CatalogSettings,
  Conversation,
  MessageType,
  NetworkName,
  ObjectiveType,
  OrderStatus,
  PackName,
  PaymentMethod,
  SenderRole,
  UserProfile,
} from '../types';

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function safeUrl(val: string, max = 400): string {
  const trimmed = clamp(val, max);
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

function safeDocId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function isOfflineFirestoreError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code || '') : '';
  const message =
    error instanceof Error ? error.message : String((error as { message?: unknown }).message || '');
  if (
    code === 'permission-denied' ||
    /missing or insufficient permissions/i.test(message)
  ) {
    return false;
  }
  return (
    code === 'unavailable' ||
    /the client is offline|could not reach cloud firestore backend|failed to fetch|network/i.test(
      message
    )
  );
}

function buildFallbackProfile(firebaseUser: User): UserProfile {
  const safeName =
    clamp(firebaseUser.displayName || '', 120) ||
    clamp(firebaseUser.email?.split('@')[0] || '', 120) ||
    'Client';
  return {
    uid: firebaseUser.uid,
    name: safeName,
    email: clamp(firebaseUser.email || '', 200),
    biz: '',
    whatsapp: '',
    photoURL: safeUrl(firebaseUser.photoURL || '', 500),
    createdAt: null,
    updatedAt: null,
  };
}

export async function ensureUserProfile(
  firebaseUser: User
): Promise<{ profile: UserProfile; synced: boolean }> {
  const path = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (firstError) {
    if (isOfflineFirestoreError(firstError)) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      try {
        snap = await getDoc(userRef);
      } catch (retryError) {
        if (isOfflineFirestoreError(retryError)) {
          return { profile: buildFallbackProfile(firebaseUser), synced: false };
        }
        handleFirestoreError(retryError, OperationType.GET, path);
      }
    } else {
      handleFirestoreError(firstError, OperationType.GET, path);
    }
  }

  if (snap.exists()) {
    return { profile: snap.data() as UserProfile, synced: true };
  }

  const fallback = buildFallbackProfile(firebaseUser);
  const newProfile = {
    uid: fallback.uid,
    name: fallback.name,
    email: fallback.email,
    biz: fallback.biz,
    whatsapp: fallback.whatsapp,
    photoURL: fallback.photoURL,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, newProfile);
    return { profile: fallback, synced: true };
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return { profile: fallback, synced: false };
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { name: string; biz: string; whatsapp: string; photoURL?: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const cleanName = clamp(updates.name, 120);
    const cleanBiz = clamp(updates.biz, 140);
    const cleanWhatsapp = clamp(updates.whatsapp, 40);
    const payload: Record<string, unknown> = {
      name: cleanName,
      biz: cleanBiz,
      whatsapp: cleanWhatsapp,
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.photoURL === 'string') {
      payload.photoURL = safeUrl(updates.photoURL, 500);
    }
    await updateDoc(userRef, payload);

    // Keep conversation metadata synchronized if it exists
    const convRef = doc(db, 'conversations', uid);
    const convSnap = await getDoc(convRef);
    if (convSnap.exists()) {
      await updateDoc(convRef, {
        userName: cleanName,
        userBiz: cleanBiz,
        userWhatsapp: cleanWhatsapp,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserData(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function ensureConversation(profile: UserProfile): Promise<void> {
  const path = `conversations/${profile.uid}`;
  const convRef = doc(db, 'conversations', profile.uid);
  try {
    const snap = await getDoc(convRef);
    if (snap.exists()) return;
    const batch = writeBatch(db);
    batch.set(convRef, {
      userId: profile.uid,
      userName: clamp(profile.name || 'Client', 120),
      userEmail: clamp(profile.email || '', 200),
      userBiz: clamp(profile.biz || '', 140),
      userWhatsapp: clamp(profile.whatsapp || '', 40),
      lastMessage: 'Conversation ouverte — envoyez vos infos et prix pour votre publicité.',
      lastSenderRole: 'admin',
      unreadForAdmin: 0,
      unreadForClient: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `conversations/${profile.uid}/messages`, safeDocId()), {
      conversationId: profile.uid,
      senderId: profile.uid,
      senderRole: 'client',
      senderName: clamp(profile.name || 'Client', 120),
      type: 'text',
      text: 'Bonjour équipe Global Mark, je souhaite lancer une publicité digitale.',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createOrderWithMessage(params: {
  profile: UserProfile;
  pack: PackName;
  prix: number;
  nets: NetworkName[];
  biz: string;
  prod: string;
  productPrice: string;
  city: string;
  obj: ObjectiveType;
  link: string;
  note: string;
  pay: PaymentMethod;
  code: string;
  promoCode?: string;
  discountUsd?: number;
}): Promise<AdOrder> {
  const orderId = `GM-${Math.floor(100000 + Math.random() * 900000)}`;
  const path = `orders/${orderId}`;
  const cleanBiz = clamp(params.biz, 140);
  const cleanProd = clamp(params.prod, 240);
  const cleanProdPrice = clamp(params.productPrice, 80);
  const cleanCity = clamp(params.city, 180);
  const cleanLink = clamp(params.link, 400);
  const cleanNote = clamp(params.note, 1500);
  const cleanCode = clamp(params.code, 80);
  const cleanPromo = clamp(params.promoCode || '', 40);
  const cleanDiscount = Math.max(0, Math.min(5000, Number(params.discountUsd) || 0));

  const orderData = {
    id: orderId,
    userId: params.profile.uid,
    userName: clamp(params.profile.name || 'Client', 120),
    userEmail: clamp(params.profile.email || '', 200),
    pack: params.pack,
    prix: Math.max(0, params.prix),
    nets: params.nets.slice(0, 4),
    biz: cleanBiz,
    prod: cleanProd,
    productPrice: cleanProdPrice,
    city: cleanCity,
    obj: params.obj,
    link: cleanLink,
    note: cleanNote,
    pay: params.pay,
    code: cleanCode,
    ...(cleanPromo ? { promoCode: cleanPromo, discountUsd: cleanDiscount } : {}),
    status: 'En attente' as OrderStatus,
    adminNote: '',
    adLink: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const convRef = doc(db, 'conversations', params.profile.uid);
    const convSnap = await getDoc(convRef);
    const batch = writeBatch(db);

    batch.set(doc(db, 'orders', orderId), orderData);

    const previewText = `Commande ${orderId} · Pack ${params.pack} (${params.prix}$)`;
    if (convSnap.exists()) {
      batch.update(convRef, {
        userName: clamp(params.profile.name || 'Client', 120),
        userBiz: cleanBiz,
        userWhatsapp: clamp(params.profile.whatsapp || '', 40),
        lastMessage: clamp(previewText, 300),
        lastSenderRole: 'client',
        unreadForAdmin: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(convRef, {
        userId: params.profile.uid,
        userName: clamp(params.profile.name || 'Client', 120),
        userEmail: clamp(params.profile.email || '', 200),
        userBiz: cleanBiz,
        userWhatsapp: clamp(params.profile.whatsapp || '', 40),
        lastMessage: clamp(previewText, 300),
        lastSenderRole: 'client',
        unreadForAdmin: 1,
        unreadForClient: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const msgRef = doc(collection(db, `conversations/${params.profile.uid}/messages`), safeDocId());
    const brief: BriefPayload = {
      orderId,
      pack: `${params.pack} (${params.prix}$)`,
      product: cleanProd,
      price: cleanProdPrice || 'Non précisé',
      city: cleanCity,
      objective: params.obj,
      link: cleanLink,
      networks: params.nets.join(', '),
    };
    const msgLines = [
      `Nouvelle commande ${orderId} (${params.pay} · code ${cleanCode})`,
      cleanNote ? `Note : ${cleanNote}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    batch.set(msgRef, {
      conversationId: params.profile.uid,
      senderId: params.profile.uid,
      senderRole: 'client',
      senderName: clamp(params.profile.name || 'Client', 120),
      type: 'order',
      text: clamp(msgLines, 2500),
      brief,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      ...orderData,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOrderByAdmin(
  orderId: string,
  updates: { status: OrderStatus; adminNote: string; adLink: string }
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: updates.status,
      adminNote: clamp(updates.adminNote, 1000),
      adLink: safeUrl(updates.adLink, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendChatMessage(params: {
  conversationId: string;
  senderId: string;
  senderRole: SenderRole;
  senderName: string;
  type: MessageType;
  text: string;
  brief?: BriefPayload;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentMime?: string;
  profileSnapshot?: Pick<Conversation, 'userEmail' | 'userName' | 'userBiz' | 'userWhatsapp'>;
}): Promise<void> {
  const convRef = doc(db, 'conversations', params.conversationId);
  const path = `conversations/${params.conversationId}/messages`;
  const cleanText = clamp(params.text, 2500);
  const previewRaw =
    params.type === 'brief'
      ? `Brief pub : ${params.brief?.product || 'Nouveau brief'}${params.brief?.price ? ` (${params.brief.price})` : ''}`
      : params.type === 'attachment'
        ? `Pièce jointe : ${params.attachmentName || 'Fichier'}`
        : params.type === 'handoff'
          ? `Transfert IA : ${cleanText || 'Reprise par un administrateur'}`
          : cleanText || 'Nouveau message';
  const cleanPreview = clamp(previewRaw, 300);

  try {
    const convSnap = await getDoc(convRef);
    const batch = writeBatch(db);

    if (convSnap.exists()) {
      const updatePayload: Record<string, unknown> = {
        lastMessage: cleanPreview,
        lastSenderRole: params.senderRole,
        updatedAt: serverTimestamp(),
      };
      if (params.senderRole === 'client') {
        updatePayload.unreadForAdmin = increment(1);
        updatePayload.unreadForClient = 0;
      } else if (params.senderRole === 'admin') {
        updatePayload.unreadForAdmin = 0;
        updatePayload.unreadForClient = increment(1);
      } else if (params.type === 'handoff') {
        updatePayload.unreadForAdmin = increment(1);
      }
      batch.update(convRef, updatePayload);
    } else if (params.profileSnapshot) {
      batch.set(convRef, {
        userId: params.conversationId,
        userName: clamp(params.profileSnapshot.userName || 'Client', 120),
        userEmail: clamp(params.profileSnapshot.userEmail || '', 200),
        userBiz: clamp(params.profileSnapshot.userBiz || '', 140),
        userWhatsapp: clamp(params.profileSnapshot.userWhatsapp || '', 40),
        lastMessage: cleanPreview,
        lastSenderRole: params.senderRole,
        unreadForAdmin: params.senderRole === 'client' || params.type === 'handoff' ? 1 : 0,
        unreadForClient: params.senderRole === 'admin' ? 1 : 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const msgPayload: Record<string, unknown> = {
      conversationId: params.conversationId,
      senderId: params.senderId,
      senderRole: params.senderRole,
      senderName: clamp(params.senderName || 'Utilisateur', 120),
      type: params.type,
      text: cleanText,
      createdAt: serverTimestamp(),
    };

    if (params.brief) {
      const cleanBrief: Record<string, string> = {};
      if (params.brief.orderId) cleanBrief.orderId = clamp(params.brief.orderId, 40);
      if (params.brief.pack) cleanBrief.pack = clamp(params.brief.pack, 60);
      if (params.brief.product) cleanBrief.product = clamp(params.brief.product, 240);
      if (params.brief.price) cleanBrief.price = clamp(params.brief.price, 80);
      if (params.brief.city) cleanBrief.city = clamp(params.brief.city, 180);
      if (params.brief.objective) cleanBrief.objective = clamp(params.brief.objective, 80);
      if (params.brief.link) cleanBrief.link = clamp(params.brief.link, 400);
      if (params.brief.networks) cleanBrief.networks = clamp(params.brief.networks, 200);
      msgPayload.brief = cleanBrief;
    }

    if (params.attachmentUrl) {
      msgPayload.attachmentUrl = safeUrl(params.attachmentUrl, 500);
    }
    if (params.attachmentName) {
      msgPayload.attachmentName = clamp(params.attachmentName, 180);
    }
    if (params.attachmentMime) {
      msgPayload.attachmentMime = clamp(params.attachmentMime, 100);
    }

    batch.set(doc(db, path, safeDocId()), msgPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markConversationRead(
  conversationId: string,
  role: SenderRole
): Promise<void> {
  const path = `conversations/${conversationId}`;
  try {
    const convRef = doc(db, 'conversations', conversationId);
    const snap = await getDoc(convRef);
    if (!snap.exists()) return;
    const data = snap.data() as Conversation;
    if (role === 'admin' && data.unreadForAdmin === 0) return;
    if (role === 'client' && data.unreadForClient === 0) return;
    await updateDoc(convRef, {
      ...(role === 'admin' ? { unreadForAdmin: 0 } : { unreadForClient: 0 }),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function uploadChatFile(
  conversationId: string,
  file: File
): Promise<{ url: string; name: string; mime: string }> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Fichier trop lourd (maximum 5 Mo).');
  }
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const storageRef = ref(storage, `chat/${conversationId}/${Date.now()}_${cleanName}`);
  await uploadBytes(storageRef, file, { contentType: file.type || 'application/octet-stream' });
  const url = await getDownloadURL(storageRef);
  return { url, name: file.name.slice(0, 180), mime: file.type || 'application/octet-stream' };
}

export async function updateClientAccountStatus(
  userId: string,
  accountStatus: AccountStatus
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveClientAdminNote(
  userId: string,
  adminUid: string,
  note: string
): Promise<void> {
  const path = `clientNotes/${userId}`;
  try {
    await setDoc(doc(db, 'clientNotes', userId), {
      userId,
      note: clamp(note, 2000),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteOrderByAdmin(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCatalogSettings(
  adminUid: string,
  settings: Pick<CatalogSettings, 'whatsapp' | 'services' | 'prix' | 'paiement'>
): Promise<void> {
  const path = 'settings/catalog';
  const cleanWhatsapp = settings.whatsapp.replace(/\D/g, '').slice(0, 20);
  if (cleanWhatsapp.length < 8) {
    throw new Error('Le numéro WhatsApp doit contenir au moins 8 chiffres.');
  }
  try {
    await setDoc(doc(db, 'settings', 'catalog'), {
      whatsapp: cleanWhatsapp,
      services: settings.services.slice(0, 8).map((s) => ({
        nom: s.nom,
        shortLabel: clamp(s.shortLabel, 40),
        desc: clamp(s.desc, 400),
        idealFor: clamp(s.idealFor, 200),
        format: clamp(s.format, 200),
        accentHex: /^#[0-9a-fA-F]{6}$/.test(s.accentHex) ? s.accentHex : '#7C3AED',
      })),
      prix: settings.prix.slice(0, 6).map((p) => ({
        nom: p.nom,
        prix: Math.max(1, Math.min(10000, Number(p.prix) || 1)),
        reseaux: clamp(p.reseaux, 60),
        maxReseaux: Math.max(1, Math.min(4, Number(p.maxReseaux) || 1)),
        duree: clamp(p.duree, 60),
        visuels: clamp(p.visuels, 160),
        desc: clamp(p.desc, 300),
        populaire: Boolean(p.populaire),
      })),
      paiement: settings.paiement.slice(0, 6).map((m) => ({
        nom: m.nom,
        num: clamp(m.num, 40),
        titulaire: clamp(m.titulaire, 120),
      })),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCampaignReport(params: {
  id?: string;
  orderId: string;
  userId: string;
  userName: string;
  title: string;
  impressions: number;
  clicks: number;
  leads: number;
  spendUsd: number;
  summary: string;
  reportUrl: string;
}): Promise<CampaignReport> {
  const reportId = params.id && /^[a-zA-Z0-9_-]+$/.test(params.id) ? params.id : `rpt_${safeDocId()}`;
  const path = `reports/${reportId}`;
  const docRef = doc(db, 'reports', reportId);
  const existing = params.id ? await getDoc(docRef) : null;

  const payload = {
    id: reportId,
    orderId: clamp(params.orderId, 32),
    userId: clamp(params.userId, 128),
    userName: clamp(params.userName || 'Client', 120),
    title: clamp(params.title || 'Rapport de campagne', 160),
    impressions: Math.max(0, Math.min(100000000, Math.round(Number(params.impressions) || 0))),
    clicks: Math.max(0, Math.min(100000000, Math.round(Number(params.clicks) || 0))),
    leads: Math.max(0, Math.min(10000000, Math.round(Number(params.leads) || 0))),
    spendUsd: Math.max(0, Math.min(100000, Number(params.spendUsd) || 0)),
    summary: clamp(params.summary, 1500),
    reportUrl: safeUrl(params.reportUrl, 500),
    createdAt: existing?.exists() ? existing.data().createdAt : serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
    return {
      ...payload,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCampaignReport(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

