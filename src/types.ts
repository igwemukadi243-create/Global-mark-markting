import type { Timestamp } from 'firebase/firestore';

export type NetworkName = 'Facebook Ads' | 'Instagram Ads' | 'TikTok Ads' | 'YouTube Ads';
export type PackName = 'Starter' | 'Business' | 'Pro';
export type ObjectiveType =
  | 'Vendre'
  | 'Être connu'
  | 'Gagner des abonnés'
  | 'Remplir des inscriptions';
export type PaymentMethod = 'Orange Money' | 'Airtel Money' | 'M-Pesa';
export type OrderStatus =
  | 'En attente'
  | 'Paiement vérifié'
  | 'En cours'
  | 'Publiée'
  | 'Refusée';
export type SenderRole = 'client' | 'admin' | 'ai';
export type MessageType = 'text' | 'brief' | 'order' | 'attachment' | 'handoff';
export type AccountStatus = 'active' | 'suspended';

export type AdminRole =
  | 'super_admin'
  | 'admin'
  | 'client_manager'
  | 'orders_manager'
  | 'marketing_manager'
  | 'support';

export interface AdminPermissions {
  viewDashboard: boolean;
  manageClients: boolean;
  manageChat: boolean;
  manageOrders: boolean;
  manageCatalog: boolean;
  managePromotions: boolean;
  manageComplaints: boolean;
  manageRefunds: boolean;
  manageReports: boolean;
  manageNova: boolean;
  viewFinance: boolean;
  viewAudit: boolean;
  manageSettings: boolean;
  manageTeam: boolean;
  manageBackups: boolean;
}

export interface TeamMember {
  email: string;
  name: string;
  role: Exclude<AdminRole, 'super_admin'>;
  status: 'active' | 'suspended' | 'revoked';
  permissions: AdminPermissions;
  uid?: string;
  invitedBy: string;
  lastLoginAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type AdminPage =
  | 'dashboard'
  | 'clients'
  | 'orders'
  | 'nova'
  | 'operations'
  | 'finance'
  | 'team'
  | 'settings';

export type AppView =
  | 'landing'
  | 'auth'
  | 'app'
  | 'commande'
  | 'commandes'
  | 'chat'
  | 'profil'
  | 'legal'
  | 'admin'
  | 'denied';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  biz: string;
  whatsapp: string;
  photoURL: string;
  accountStatus?: AccountStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ClientNote {
  userId: string;
  note: string;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export interface CatalogSettings {
  whatsapp: string;
  services: {
    nom: NetworkName;
    shortLabel: string;
    desc: string;
    idealFor: string;
    format: string;
    accentHex: string;
  }[];
  prix: {
    nom: PackName;
    prix: number;
    reseaux: string;
    maxReseaux: number;
    duree: string;
    visuels: string;
    desc: string;
    populaire?: boolean;
  }[];
  paiement: {
    nom: PaymentMethod;
    num: string;
    titulaire: string;
  }[];
  updatedBy?: string;
  updatedAt?: Timestamp | null;
}

export interface GeneralSettings {
  brandName: string;
  tagline: string;
  supportEmail: string;
  location: string;
  businessHours: string;
  announcement: string;
  announcementActive: boolean;
  currency: string;
  updatedBy?: string;
  updatedAt?: Timestamp | null;
}

export interface NovaConfig {
  enabled: boolean;
  mode: 'auto' | 'manual';
  provider: 'gemini' | 'compatible';
  aiName: string;
  mentionMukadev: boolean;
  personality: string;
  systemInstructions: string;
  welcomeMessage: string;
  handoffKeywords: string;
  handoffMessage: string;
  updatedBy?: string;
  updatedAt?: Timestamp | null;
}

export type NovaKnowledgeCategory =
  | 'service'
  | 'pricing'
  | 'procedure'
  | 'faq'
  | 'policy'
  | 'custom';

export interface NovaKnowledgeItem {
  id: string;
  title: string;
  category: NovaKnowledgeCategory;
  content: string;
  active: boolean;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export interface NovaLog {
  id: string;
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
  createdAt?: Timestamp | null;
}

export type ComplaintPriority = 'low' | 'normal' | 'high' | 'urgent';
export type ComplaintStatus = 'open' | 'in_progress' | 'resolved' | 'rejected';

export interface Complaint {
  id: string;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type RefundStatus = 'requested' | 'approved' | 'processed' | 'rejected';

export interface Refund {
  id: string;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Promotion {
  id: string;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderUsd: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CampaignReport {
  id: string;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type AuditCategory =
  | 'admin'
  | 'security'
  | 'login'
  | 'nova'
  | 'order'
  | 'team'
  | 'backup'
  | 'finance'
  | 'support';

export type AuditSeverity = 'info' | 'warning' | 'critical';

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  category: AuditCategory;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  severity: AuditSeverity;
  createdAt?: Timestamp | null;
}

export interface AdOrder {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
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
  status: OrderStatus;
  adminNote: string;
  adLink: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Conversation {
  userId: string;
  userName: string;
  userEmail: string;
  userBiz: string;
  userWhatsapp: string;
  lastMessage: string;
  lastSenderRole: SenderRole;
  unreadForAdmin: number;
  unreadForClient: number;
  aiMode?: 'auto' | 'human';
  aiHandoffStatus?: 'none' | 'escalated' | 'resolved';
  aiHandoffReason?: string;
  aiAssignedAdmin?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BriefPayload {
  orderId?: string;
  pack?: string;
  product?: string;
  price?: string;
  city?: string;
  objective?: string;
  link?: string;
  networks?: string;
}

export interface ChatMessage {
  docId?: string;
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
  createdAt?: Timestamp | null;
}

export interface OrderDraft {
  nets: NetworkName[];
  pack?: PackName;
}

export interface AdminSession {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  role: AdminRole | null;
  permissions: AdminPermissions;
}
