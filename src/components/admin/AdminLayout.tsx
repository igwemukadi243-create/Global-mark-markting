import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRightLeft,
  Bell,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCog,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { canAccessAdminPage, ROLE_LABELS } from '../../lib/permissions';
import type {
  AdminPage,
  AdminSession,
  AdOrder,
  AppView,
  Complaint,
  Conversation,
  Refund,
  UserProfile,
} from '../../types';
import { BrandMark } from '../BrandMark';
import { GM_EASE, GM_SPRING, PageTransition } from '../motion/MotionPrimitives';

export interface AdminNotificationItem {
  id: string;
  type: 'message' | 'order' | 'signup' | 'handoff' | 'complaint' | 'refund';
  title: string;
  subtitle: string;
  timestampMs: number;
  targetPage: AdminPage;
  targetId?: string;
}

interface AdminLayoutProps {
  adminProfile: UserProfile;
  adminSession: AdminSession;
  currentPage: AdminPage;
  onSelectPage: (page: AdminPage) => void;
  onNavigatePublic: (view: AppView) => void;
  pendingOrdersCount: number;
  unreadMessagesCount: number;
  escalatedCount: number;
  openComplaintsCount: number;
  pendingRefundsCount: number;
  notifications: AdminNotificationItem[];
  onNotificationClick: (item: AdminNotificationItem) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  adminProfile,
  adminSession,
  currentPage,
  onSelectPage,
  onNavigatePublic,
  pendingOrdersCount,
  unreadMessagesCount,
  escalatedCount,
  openComplaintsCount,
  pendingRefundsCount,
  notifications,
  onNotificationClick,
  soundEnabled,
  onToggleSound,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const opsAlertCount = openComplaintsCount + pendingRefundsCount;
  const totalAlerts = unreadMessagesCount + pendingOrdersCount + escalatedCount + opsAlertCount;

  useEffect(() => {
    const baseTitle = 'Global Mark Admin';
    document.title = totalAlerts > 0 ? `(${totalAlerts}) ${baseTitle}` : `${baseTitle} — Studio`;
    return () => {
      document.title = 'Global Mark — Publicité digitale clé en main à Kinshasa';
    };
  }, [totalAlerts]);

  useEffect(() => {
    if (!notifOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [notifOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const navGroups: {
    heading: string;
    items: {
      id: AdminPage;
      label: string;
      subtitle: string;
      Icon: React.ElementType;
      badge?: number;
      badgeTone?: string;
    }[];
  }[] = [
    {
      heading: 'Principal',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          subtitle: 'KPIs & graphiques',
          Icon: LayoutDashboard,
        },
        {
          id: 'clients',
          label: 'Clients & Chat',
          subtitle: 'Profils & messages live',
          Icon: Users,
          badge: unreadMessagesCount,
        },
        {
          id: 'orders',
          label: 'Commandes',
          subtitle: 'Paiements, tarifs & rapports',
          Icon: Package,
          badge: pendingOrdersCount,
        },
      ],
    },
    {
      heading: 'IA & Opérations',
      items: [
        {
          id: 'nova',
          label: 'NOVA AI',
          subtitle: 'Assistant Mukadev & transferts',
          Icon: Sparkles,
          badge: escalatedCount,
          badgeTone: 'bg-amber-500 text-black',
        },
        {
          id: 'operations',
          label: 'Opérations',
          subtitle: 'Réclamations, remb. & promos',
          Icon: Layers,
          badge: opsAlertCount,
          badgeTone: 'bg-rose-600 text-white',
        },
        {
          id: 'finance',
          label: 'Finances',
          subtitle: 'Revenus nets & grand livre',
          Icon: Wallet,
        },
      ],
    },
    {
      heading: 'Système',
      items: [
        {
          id: 'team',
          label: 'Équipe & rôles',
          subtitle: 'Multi-admin & permissions',
          Icon: UserCog,
        },
        {
          id: 'settings',
          label: 'Paramètres',
          subtitle: 'Config, audit & sauvegardes',
          Icon: Settings,
        },
      ],
    },
  ];

  const pageMeta: Record<AdminPage, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Dashboard Admin',
      subtitle: 'Vue d’ensemble en temps réel des inscriptions, commandes et revenus confirmés.',
    },
    clients: {
      title: 'Clients & Chat',
      subtitle: 'Gérez les comptes inscrits, consultez les profils et répondez avec l’aide de NOVA AI.',
    },
    orders: {
      title: 'Commandes, Tarifs & Rapports',
      subtitle: 'Validez les paiements Mobile Money, pilotez le catalogue et publiez vos rapports.',
    },
    nova: {
      title: 'NOVA AI — Service Client Intelligent',
      subtitle: 'Technologie Mukadev : configuration, base de connaissances, tests et transferts vers l’équipe.',
    },
    operations: {
      title: 'Opérations commerciales & Support',
      subtitle: 'Suivez les réclamations clients, les remboursements et vos codes promotionnels.',
    },
    finance: {
      title: 'Rapports financiers',
      subtitle: 'Suivi net des encaissements Mobile Money, remboursements et export du grand livre.',
    },
    team: {
      title: 'Équipe et permissions',
      subtitle: 'Pilotez vos administrateurs délégués et protégez le compte d’administration générale.',
    },
    settings: {
      title: 'Paramètres, Audit & Sauvegardes',
      subtitle: 'Identité Global Mark, journal de sécurité immuable et export/restauration JSON.',
    },
  };

  const formatRelativeTime = (ms: number) => {
    if (!ms) return '';
    const diffSec = Math.floor((Date.now() - ms) / 1000);
    if (diffSec < 60) return 'À l’instant';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `Il y a ${diffH} h`;
    return new Date(ms).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onNavigatePublic('landing');
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 sm:px-5 flex items-center justify-between gap-3 border-b border-[#24242F] shrink-0">
        <BrandMark variant="header" onClick={() => onSelectPage(currentPage)} />
        {isMobile && (
          <button
            type="button"
            aria-label="Fermer le menu admin"
            onClick={() => setDrawerOpen(false)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-white hover:bg-[#1C1C26] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="px-4 pt-4 pb-1">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-violet-600/15 border border-violet-500/30 text-[11px] font-medium text-[#C4B5FD] max-w-full">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {adminSession.role ? ROLE_LABELS[adminSession.role] : 'Administrateur'}
          </span>
        </div>
      </div>

      <nav aria-label="Navigation administration" className="flex-1 px-3 py-3 space-y-4 overflow-y-auto studio-scroll">
        {navGroups.map((group) => {
          const allowedItems = group.items.filter((item) =>
            canAccessAdminPage(item.id, adminSession.permissions, adminSession.isSuperAdmin)
          );
          if (allowedItems.length === 0) return null;
          return (
            <div key={group.heading} className="space-y-1">
              <p className="px-3 text-[10px] font-mono uppercase tracking-wider text-[#52525B] mb-1">
                {group.heading}
              </p>
              {allowedItems.map(({ id, label, subtitle, Icon, badge, badgeTone }) => {
                const active = currentPage === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      onSelectPage(id);
                      setDrawerOpen(false);
                    }}
                    className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer border ${
                      active
                        ? 'text-[#F4F4F5] border-violet-500/35'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#15151E] border-transparent'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={isMobile ? 'adminMobileSidebarPill' : 'adminSidebarPill'}
                        transition={GM_SPRING}
                        className="absolute inset-0 rounded-xl bg-[#1D1D2B]"
                      />
                    )}
                    <span
                      className={`relative z-10 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        active ? 'bg-violet-600/25 text-[#C4B5FD]' : 'bg-[#16161F] text-[#71717A]'
                      }`}
                    >
                      <Icon className="w-4 h-4" strokeWidth={active ? 2.1 : 1.75} />
                    </span>
                    <span className="relative z-10 min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold truncate leading-tight">
                        {label}
                      </span>
                      <span className="block text-[10px] text-[#71717A] truncate mt-0.5">
                        {subtitle}
                      </span>
                    </span>
                    {badge && badge > 0 ? (
                      <span
                        key={badge}
                        className={`relative z-10 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums shrink-0 animate-badge-pop ${
                          badgeTone || 'bg-violet-600 text-white'
                        }`}
                      >
                        {badge > 99 ? '99+' : badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#24242F] space-y-2 shrink-0">
        <div className="px-3 py-2.5 rounded-xl bg-[#121218] border border-[#24242F]">
          <p className="text-xs font-semibold text-[#F4F4F5] truncate">{adminProfile.name}</p>
          <p className="text-[11px] font-mono text-[#71717A] truncate mt-0.5">
            {adminProfile.email}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            onNavigatePublic('landing');
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#A1A1AA] hover:text-white hover:bg-[#16161F] transition-colors cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          <span>Voir le site public</span>
        </button>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-950/40 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>Déconnexion</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-[#F4F4F5] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 bg-[#0D0D13] border-r border-[#24242F] sticky top-0 h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile / Tablet Overlay Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: GM_EASE }}
              className="relative w-72 max-w-[85vw] bg-[#0D0D13] border-r border-[#24242F] h-full shadow-2xl"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-[#0B0B0F]/92 backdrop-blur-md border-b border-[#24242F] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Ouvrir la navigation admin"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden w-9 h-9 rounded-lg bg-[#121218] border border-[#24242F] flex items-center justify-center text-[#D4D4D8] hover:text-white shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold tracking-[-0.02em] text-[#F4F4F5] truncate">
                {pageMeta[currentPage].title}
              </h1>
              <p className="hidden sm:block text-xs text-[#71717A] truncate">
                {pageMeta[currentPage].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? 'Désactiver le son des notifications' : 'Activer le son des notifications'}
              aria-label={soundEnabled ? 'Désactiver le son des notifications' : 'Activer le son des notifications'}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                soundEnabled
                  ? 'bg-[#121218] border-[#24242F] text-[#A78BFA] hover:text-white'
                  : 'bg-[#121218] border-[#24242F] text-[#71717A] hover:text-[#D4D4D8]'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <div ref={notifRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative h-9 px-3 rounded-lg bg-[#121218] border border-[#24242F] hover:border-[#3A3A4A] flex items-center gap-2 text-xs font-medium text-[#E4E4E7] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#A1A1AA]" />
                <span className="hidden sm:inline">Alertes</span>
                {totalAlerts > 0 && (
                  <span
                    key={totalAlerts}
                    className="font-mono text-[10px] font-semibold bg-violet-600 text-white px-1.5 py-0.5 rounded-full tabular-nums leading-none animate-badge-pop"
                  >
                    {totalAlerts > 99 ? '99+' : totalAlerts}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, scale: 0.96, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -4 }}
                    transition={{ duration: 0.18, ease: GM_EASE }}
                    style={{ transformOrigin: 'top right' }}
                    className="absolute right-0 top-full mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-xl bg-[#14141C] border border-[#2C2C3B] shadow-[0_24px_56px_-16px_rgba(0,0,0,0.85)] overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-[#24242F] flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#F4F4F5]">
                        Notifications internes
                      </span>
                      <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
                        {escalatedCount} IA · {unreadMessagesCount} msg · {pendingOrdersCount} cmd
                      </span>
                    </div>

                    <div className="max-h-80 overflow-y-auto studio-scroll divide-y divide-[#24242F]">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-xs text-[#71717A]">
                          Aucune alerte en attente. Tout est à jour.
                        </div>
                      ) : (
                        notifications.map((item, idx) => {
                          const Icon =
                            item.type === 'handoff'
                              ? ArrowRightLeft
                              : item.type === 'complaint'
                                ? AlertCircle
                                : item.type === 'refund'
                                  ? RotateCcw
                                  : item.type === 'message'
                                    ? MessageSquare
                                    : item.type === 'order'
                                      ? Package
                                      : UserPlus;
                          const tone =
                            item.type === 'handoff'
                              ? 'bg-amber-500/20 text-amber-300'
                              : item.type === 'complaint' || item.type === 'refund'
                                ? 'bg-rose-500/20 text-rose-300'
                                : item.type === 'message'
                                  ? 'bg-violet-600/20 text-[#C4B5FD]'
                                  : item.type === 'order'
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : 'bg-emerald-500/15 text-emerald-300';
                          return (
                            <motion.button
                              key={item.id}
                              type="button"
                              role="menuitem"
                              initial={{ opacity: 0, x: -6 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ duration: 0.18, delay: Math.min(idx * 0.025, 0.15), ease: GM_EASE }}
                              onClick={() => {
                                setNotifOpen(false);
                                onNotificationClick(item);
                              }}
                              className="w-full px-4 py-3 flex items-start gap-3 text-left hover:bg-[#1C1C28] transition-colors cursor-pointer"
                            >
                              <span
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${tone}`}
                              >
                                <Icon className="w-4 h-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                                    {item.title}
                                  </span>
                                  <span className="text-[10px] font-mono text-[#71717A] shrink-0 tabular-nums">
                                    {formatRelativeTime(item.timestampMs)}
                                  </span>
                                </span>
                                <span className="block text-[11px] text-[#A1A1AA] truncate mt-0.5">
                                  {item.subtitle}
                                </span>
                              </span>
                            </motion.button>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 min-w-0">
          <PageTransition transitionKey={currentPage}>
            {children}
          </PageTransition>
        </main>
      </div>
    </div>
  );
};

export function buildAdminNotifications(
  orders: AdOrder[],
  conversations: Conversation[],
  clients: UserProfile[],
  complaints: Complaint[] = [],
  refunds: Refund[] = []
): AdminNotificationItem[] {
  const items: AdminNotificationItem[] = [];

  for (const conv of conversations) {
    if (conv.aiHandoffStatus === 'escalated') {
      items.push({
        id: `ho_${conv.userId}`,
        type: 'handoff',
        title: `Transfert NOVA AI · ${conv.userName}`,
        subtitle: conv.aiHandoffReason || conv.lastMessage || 'Prise en charge requise',
        timestampMs: conv.updatedAt?.toMillis?.() || 0,
        targetPage: 'clients',
        targetId: conv.userId,
      });
    } else if (conv.unreadForAdmin > 0) {
      items.push({
        id: `msg_${conv.userId}`,
        type: 'message',
        title: `${conv.userName} (${conv.unreadForAdmin} non lu${conv.unreadForAdmin > 1 ? 's' : ''})`,
        subtitle: conv.lastMessage || 'Nouveau message client',
        timestampMs: conv.updatedAt?.toMillis?.() || 0,
        targetPage: 'clients',
        targetId: conv.userId,
      });
    }
  }

  for (const c of complaints) {
    if (c.status === 'open') {
      items.push({
        id: `cmp_${c.id}`,
        type: 'complaint',
        title: `Réclamation · ${c.subject}`,
        subtitle: `${c.userName}${c.orderId ? ` · ${c.orderId}` : ''}`,
        timestampMs: c.createdAt?.toMillis?.() || 0,
        targetPage: 'operations',
      });
    }
  }

  for (const r of refunds) {
    if (r.status === 'requested') {
      items.push({
        id: `ref_${r.id}`,
        type: 'refund',
        title: `Demande remboursement · ${r.amountUsd}$`,
        subtitle: `${r.userName} · ${r.method}`,
        timestampMs: r.createdAt?.toMillis?.() || 0,
        targetPage: 'operations',
      });
    }
  }

  for (const order of orders) {
    if (order.status === 'En attente') {
      items.push({
        id: `ord_${order.id}`,
        type: 'order',
        title: `Paiement à vérifier · ${order.id}`,
        subtitle: `${order.userName} · Pack ${order.pack} (${order.prix}$) · ${order.pay}`,
        timestampMs: order.createdAt?.toMillis?.() || 0,
        targetPage: 'orders',
        targetId: order.id,
      });
    }
  }

  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  for (const client of clients) {
    const ms = client.createdAt?.toMillis?.() || 0;
    if (ms >= weekAgo) {
      items.push({
        id: `usr_${client.uid}`,
        type: 'signup',
        title: `Nouveau client · ${client.name}`,
        subtitle: client.biz ? `${client.biz} · ${client.email}` : client.email,
        timestampMs: ms,
        targetPage: 'clients',
        targetId: client.uid,
      });
    }
  }

  items.sort((a, b) => b.timestampMs - a.timestampMs);
  return items.slice(0, 25);
}
