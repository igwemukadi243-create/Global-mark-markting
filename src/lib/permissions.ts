import type { AdminPage, AdminPermissions, AdminRole } from '../types';

export const SUPER_ADMIN_EMAIL = 'igwemukadi243@gmail.com';

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Administration générale',
  admin: 'Administrateur',
  client_manager: 'Responsable clientèle',
  orders_manager: 'Responsable commandes',
  marketing_manager: 'Responsable marketing',
  support: 'Support client',
};

export const ROLE_DESCRIPTIONS: Record<Exclude<AdminRole, 'super_admin'>, string> = {
  admin: 'Accès opérationnel complet (hors gestion de l’équipe et sauvegardes).',
  client_manager: 'Clients, chat en direct, transferts NOVA AI et réclamations.',
  orders_manager: 'Validation des commandes, paiements, remboursements et rapports.',
  marketing_manager: 'Services, tarifs, codes promotionnels, rapports et statistiques.',
  support: 'Support client en direct, réclamations et assistance NOVA AI.',
};

export const EMPTY_PERMISSIONS: AdminPermissions = {
  viewDashboard: false,
  manageClients: false,
  manageChat: false,
  manageOrders: false,
  manageCatalog: false,
  managePromotions: false,
  manageComplaints: false,
  manageRefunds: false,
  manageReports: false,
  manageNova: false,
  viewFinance: false,
  viewAudit: false,
  manageSettings: false,
  manageTeam: false,
  manageBackups: false,
};

export const FULL_SUPER_ADMIN_PERMISSIONS: AdminPermissions = {
  viewDashboard: true,
  manageClients: true,
  manageChat: true,
  manageOrders: true,
  manageCatalog: true,
  managePromotions: true,
  manageComplaints: true,
  manageRefunds: true,
  manageReports: true,
  manageNova: true,
  viewFinance: true,
  viewAudit: true,
  manageSettings: true,
  manageTeam: true,
  manageBackups: true,
};

export const DEFAULT_ROLE_PERMISSIONS: Record<Exclude<AdminRole, 'super_admin'>, AdminPermissions> = {
  admin: {
    viewDashboard: true,
    manageClients: true,
    manageChat: true,
    manageOrders: true,
    manageCatalog: true,
    managePromotions: true,
    manageComplaints: true,
    manageRefunds: true,
    manageReports: true,
    manageNova: true,
    viewFinance: true,
    viewAudit: true,
    manageSettings: true,
    manageTeam: false,
    manageBackups: false,
  },
  client_manager: {
    viewDashboard: true,
    manageClients: true,
    manageChat: true,
    manageOrders: false,
    manageCatalog: false,
    managePromotions: false,
    manageComplaints: true,
    manageRefunds: false,
    manageReports: false,
    manageNova: true,
    viewFinance: false,
    viewAudit: false,
    manageSettings: false,
    manageTeam: false,
    manageBackups: false,
  },
  orders_manager: {
    viewDashboard: true,
    manageClients: false,
    manageChat: true,
    manageOrders: true,
    manageCatalog: false,
    managePromotions: false,
    manageComplaints: false,
    manageRefunds: true,
    manageReports: true,
    manageNova: false,
    viewFinance: true,
    viewAudit: false,
    manageSettings: false,
    manageTeam: false,
    manageBackups: false,
  },
  marketing_manager: {
    viewDashboard: true,
    manageClients: false,
    manageChat: false,
    manageOrders: false,
    manageCatalog: true,
    managePromotions: true,
    manageComplaints: false,
    manageRefunds: false,
    manageReports: true,
    manageNova: false,
    viewFinance: false,
    viewAudit: false,
    manageSettings: false,
    manageTeam: false,
    manageBackups: false,
  },
  support: {
    viewDashboard: false,
    manageClients: false,
    manageChat: true,
    manageOrders: false,
    manageCatalog: false,
    managePromotions: false,
    manageComplaints: true,
    manageRefunds: false,
    manageReports: false,
    manageNova: false,
    viewFinance: false,
    viewAudit: false,
    manageSettings: false,
    manageTeam: false,
    manageBackups: false,
  },
};

export const PERMISSION_ITEMS: {
  key: keyof AdminPermissions;
  label: string;
  description: string;
  superAdminOnly?: boolean;
}[] = [
  { key: 'viewDashboard', label: 'Dashboard & statistiques', description: 'KPIs, graphiques et dernières activités.' },
  { key: 'manageClients', label: 'Gestion clients', description: 'Profils, notes internes et suspension de comptes.' },
  { key: 'manageChat', label: 'Chat & support direct', description: 'Lire et répondre aux conversations clients.' },
  { key: 'manageOrders', label: 'Commandes & paiements', description: 'Valider, refuser et mettre à jour les statuts.' },
  { key: 'manageCatalog', label: 'Services & tarifs', description: 'Modifier les packs, réseaux et numéros Mobile Money.' },
  { key: 'managePromotions', label: 'Promotions', description: 'Créer, activer ou désactiver les codes promo.' },
  { key: 'manageComplaints', label: 'Réclamations', description: 'Traiter et clôturer les réclamations clients.' },
  { key: 'manageRefunds', label: 'Remboursements', description: 'Approuver, rejeter et tracer les remboursements.' },
  { key: 'manageReports', label: 'Rapports campagnes', description: 'Publier et exporter les rapports de performance.' },
  { key: 'manageNova', label: 'NOVA AI', description: 'Configurer l’IA, base de connaissances et transferts.' },
  { key: 'viewFinance', label: 'Rapports financiers', description: 'Suivi net revenus, remboursements et exports.' },
  { key: 'viewAudit', label: 'Audit & sécurité', description: 'Consulter les journaux d’activités et connexions.' },
  { key: 'manageSettings', label: 'Paramètres généraux', description: 'Informations marque, horaires et bannières.' },
  { key: 'manageTeam', label: 'Équipe & rôles', description: 'Réservé exclusivement à l’administration générale.', superAdminOnly: true },
  { key: 'manageBackups', label: 'Sauvegarde & restauration', description: 'Réservé exclusivement à l’administration générale.', superAdminOnly: true },
];

export function canAccessAdminPage(page: AdminPage, perms: AdminPermissions, isSuperAdmin: boolean): boolean {
  if (isSuperAdmin) return true;
  switch (page) {
    case 'dashboard':
      return perms.viewDashboard;
    case 'clients':
      return perms.manageClients || perms.manageChat;
    case 'orders':
      return perms.manageOrders || perms.manageCatalog || perms.manageReports;
    case 'nova':
      return perms.manageNova || perms.manageChat;
    case 'operations':
      return perms.manageComplaints || perms.manageRefunds || perms.managePromotions;
    case 'finance':
      return perms.viewFinance || perms.manageRefunds || perms.manageReports;
    case 'team':
      return false; // Strictly super admin only
    case 'settings':
      return perms.manageSettings || perms.viewAudit;
    default:
      return false;
  }
}

export function firstAllowedAdminPage(perms: AdminPermissions, isSuperAdmin: boolean): AdminPage {
  const order: AdminPage[] = [
    'dashboard',
    'clients',
    'orders',
    'nova',
    'operations',
    'finance',
    'team',
    'settings',
  ];
  return order.find((p) => canAccessAdminPage(p, perms, isSuperAdmin)) || 'clients';
}

export function sanitizeDelegatedPermissions(perms: Partial<AdminPermissions>): AdminPermissions {
  return {
    viewDashboard: Boolean(perms.viewDashboard),
    manageClients: Boolean(perms.manageClients),
    manageChat: Boolean(perms.manageChat),
    manageOrders: Boolean(perms.manageOrders),
    manageCatalog: Boolean(perms.manageCatalog),
    managePromotions: Boolean(perms.managePromotions),
    manageComplaints: Boolean(perms.manageComplaints),
    manageRefunds: Boolean(perms.manageRefunds),
    manageReports: Boolean(perms.manageReports),
    manageNova: Boolean(perms.manageNova),
    viewFinance: Boolean(perms.viewFinance),
    viewAudit: Boolean(perms.viewAudit),
    manageSettings: Boolean(perms.manageSettings),
    manageTeam: false,
    manageBackups: false,
  };
}
