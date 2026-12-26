import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { writeAuditLog } from '../lib/adminApi';
import { db } from '../lib/firebase';
import { canAccessAdminPage, ROLE_LABELS } from '../lib/permissions';
import type {
  AdminPage,
  AdminSession,
  AdOrder,
  AppView,
  AuditLog,
  CampaignReport,
  CatalogSettings,
  Complaint,
  Conversation,
  GeneralSettings,
  NovaConfig,
  NovaKnowledgeItem,
  NovaLog,
  Promotion,
  Refund,
  TeamMember,
  UserProfile,
} from '../types';
import { AdminClientsChatPage } from './admin/AdminClientsChatPage';
import { AdminDashboardPage } from './admin/AdminDashboardPage';
import { AdminFinancePage } from './admin/AdminFinancePage';
import {
  AdminLayout,
  buildAdminNotifications,
  type AdminNotificationItem,
} from './admin/AdminLayout';
import { AdminNovaPage } from './admin/AdminNovaPage';
import { AdminOperationsPage } from './admin/AdminOperationsPage';
import { AdminOrdersPage } from './admin/AdminOrdersPage';
import { AdminSettingsAuditPage } from './admin/AdminSettingsAuditPage';
import { AdminTeamPage } from './admin/AdminTeamPage';

interface AdminConsoleProps {
  adminProfile: UserProfile;
  adminSession: AdminSession;
  currentPage: AdminPage;
  catalog: CatalogSettings;
  generalSettings: GeneralSettings;
  novaConfig: NovaConfig;
  novaKnowledge: NovaKnowledgeItem[];
  onSelectPage: (page: AdminPage) => void;
  onNavigatePublic: (view: AppView) => void;
}

function playNotificationBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  } catch {
    // Ignore audio restrictions before user gesture
  }
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  adminProfile,
  adminSession,
  currentPage,
  catalog,
  generalSettings,
  novaConfig,
  novaKnowledge,
  onSelectPage,
  onNavigatePublic,
}) => {
  const [orders, setOrders] = useState<AdOrder[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [clients, setClients] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<CampaignReport[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [novaLogs, setNovaLogs] = useState<NovaLog[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [focusClientId, setFocusClientId] = useState<string | null>(null);
  const [orderSearchSeed, setOrderSearchSeed] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const prevUnreadRef = useRef<number | null>(null);
  const prevPendingRef = useRef<number | null>(null);
  const loggedLoginRef = useRef<string | null>(null);

  const { isSuperAdmin, permissions, role } = adminSession;
  const safeRoleKey = role || (isSuperAdmin ? 'super_admin' : 'support');
  const actorRoleLabel = ROLE_LABELS[safeRoleKey] || safeRoleKey;

  // Record admin login once per session
  useEffect(() => {
    const key = `${adminProfile.uid}_${safeRoleKey}`;
    if (loggedLoginRef.current === key) return;
    loggedLoginRef.current = key;
    void writeAuditLog({
      actor: adminProfile,
      actorRole: safeRoleKey,
      category: 'login',
      action: 'Connexion espace administrateur',
      targetType: 'session',
      targetId: adminProfile.uid,
      details: `Rôle: ${actorRoleLabel}`,
      severity: 'info',
    });
  }, [adminProfile, safeRoleKey, actorRoleLabel]);

  // Core collections (accessible to all active admins per firestore.rules)
  useEffect(() => {
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => setOrders(snap.docs.map((d) => d.data() as AdOrder)),
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'conversations'), orderBy('updatedAt', 'desc'), limit(200)),
        (snap) => setConversations(snap.docs.map((d) => d.data() as Conversation)),
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => setClients(snap.docs.map((d) => d.data() as UserProfile)),
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => setReports(snap.docs.map((d) => d.data() as CampaignReport)),
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'complaints'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => setComplaints(snap.docs.map((d) => d.data() as Complaint)),
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'refunds'), orderBy('createdAt', 'desc'), limit(150)),
        (snap) => setRefunds(snap.docs.map((d) => d.data() as Refund)),
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'promotions'), orderBy('updatedAt', 'desc'), limit(100)),
        (snap) => setPromotions(snap.docs.map((d) => d.data() as Promotion)),
        () => {}
      )
    );

    // Permission-guarded collections
    if (isSuperAdmin || permissions.manageNova || permissions.manageChat || permissions.viewAudit) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'novaLogs'), orderBy('createdAt', 'desc'), limit(150)),
          (snap) => setNovaLogs(snap.docs.map((d) => d.data() as NovaLog)),
          () => {}
        )
      );
    }

    if (isSuperAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'teamMembers'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => setTeamMembers(snap.docs.map((d) => d.data() as TeamMember)),
          () => {}
        )
      );
    }

    if (isSuperAdmin || permissions.viewAudit) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(250)),
          (snap) => setAuditLogs(snap.docs.map((d) => d.data() as AuditLog)),
          () => {}
        )
      );
    }

    return () => {
      for (const fn of unsubs) fn();
    };
  }, [isSuperAdmin, permissions.manageNova, permissions.manageChat, permissions.viewAudit]);

  const unreadMessagesCount = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unreadForAdmin || 0), 0),
    [conversations]
  );

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'En attente').length,
    [orders]
  );

  const escalatedCount = useMemo(
    () => conversations.filter((c) => c.aiHandoffStatus === 'escalated').length,
    [conversations]
  );

  const openComplaintsCount = useMemo(
    () => complaints.filter((c) => c.status === 'open' || c.status === 'in_progress').length,
    [complaints]
  );

  const pendingRefundsCount = useMemo(
    () => refunds.filter((r) => r.status === 'requested' || r.status === 'approved').length,
    [refunds]
  );

  useEffect(() => {
    if (
      prevUnreadRef.current !== null &&
      unreadMessagesCount > prevUnreadRef.current &&
      soundEnabled
    ) {
      playNotificationBeep();
    }
    prevUnreadRef.current = unreadMessagesCount;
  }, [unreadMessagesCount, soundEnabled]);

  useEffect(() => {
    if (
      prevPendingRef.current !== null &&
      pendingOrdersCount > prevPendingRef.current &&
      soundEnabled
    ) {
      playNotificationBeep();
    }
    prevPendingRef.current = pendingOrdersCount;
  }, [pendingOrdersCount, soundEnabled]);

  const notifications = useMemo(
    () => buildAdminNotifications(orders, conversations, clients, complaints, refunds),
    [orders, conversations, clients, complaints, refunds]
  );

  const handleNavigateFromChild = (page: AdminPage, focusId?: string) => {
    if (!canAccessAdminPage(page, permissions, isSuperAdmin)) return;
    if (page === 'clients' && focusId) {
      setFocusClientId(focusId);
    } else if (page === 'orders' && focusId) {
      setOrderSearchSeed(focusId);
    }
    onSelectPage(page);
  };

  const handleNotificationClick = (item: AdminNotificationItem) => {
    handleNavigateFromChild(item.targetPage, item.targetId);
  };

  return (
    <AdminLayout
      adminProfile={adminProfile}
      adminSession={adminSession}
      currentPage={currentPage}
      onSelectPage={onSelectPage}
      onNavigatePublic={onNavigatePublic}
      pendingOrdersCount={pendingOrdersCount}
      unreadMessagesCount={unreadMessagesCount}
      escalatedCount={escalatedCount}
      openComplaintsCount={openComplaintsCount}
      pendingRefundsCount={pendingRefundsCount}
      notifications={notifications}
      onNotificationClick={handleNotificationClick}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((prev) => !prev)}
    >
      {currentPage === 'dashboard' && (
        <AdminDashboardPage
          orders={orders}
          clients={clients}
          onNavigatePage={handleNavigateFromChild}
        />
      )}

      {currentPage === 'clients' && (
        <AdminClientsChatPage
          adminProfile={adminProfile}
          clients={clients}
          conversations={conversations}
          orders={orders}
          catalog={catalog}
          novaConfig={novaConfig}
          novaKnowledge={novaKnowledge}
          actorRoleLabel={actorRoleLabel}
          canManageClients={isSuperAdmin || permissions.manageClients}
          isSuperAdmin={isSuperAdmin}
          focusClientId={focusClientId}
          onClearFocus={() => setFocusClientId(null)}
          onOpenOrdersForClient={(queryText) => {
            setOrderSearchSeed(queryText);
            onSelectPage('orders');
          }}
          onNavigatePage={handleNavigateFromChild}
        />
      )}

      {currentPage === 'orders' && (
        <AdminOrdersPage
          adminProfile={adminProfile}
          orders={orders}
          reports={reports}
          catalog={catalog}
          initialSearch={orderSearchSeed}
          onClearInitialSearch={() => setOrderSearchSeed('')}
          onOpenChat={(userId) => {
            setFocusClientId(userId);
            onSelectPage('clients');
          }}
        />
      )}

      {currentPage === 'nova' && (
        <AdminNovaPage
          adminProfile={adminProfile}
          actorRoleLabel={actorRoleLabel}
          novaConfig={novaConfig}
          knowledge={novaKnowledge}
          logs={novaLogs}
          conversations={conversations}
          orders={orders}
          catalog={catalog}
          canEditNova={isSuperAdmin || permissions.manageNova}
          onOpenChat={(userId) => {
            setFocusClientId(userId);
            onSelectPage('clients');
          }}
        />
      )}

      {currentPage === 'operations' && (
        <AdminOperationsPage
          adminProfile={adminProfile}
          actorRoleLabel={actorRoleLabel}
          permissions={permissions}
          isSuperAdmin={isSuperAdmin}
          complaints={complaints}
          refunds={refunds}
          promotions={promotions}
          orders={orders}
          onOpenChat={(userId) => {
            setFocusClientId(userId);
            onSelectPage('clients');
          }}
        />
      )}

      {currentPage === 'finance' && (
        <AdminFinancePage orders={orders} refunds={refunds} />
      )}

      {currentPage === 'team' && (
        <AdminTeamPage
          adminProfile={adminProfile}
          isSuperAdmin={isSuperAdmin}
          teamMembers={teamMembers}
          auditLogs={auditLogs}
        />
      )}

      {currentPage === 'settings' && (
        <AdminSettingsAuditPage
          adminProfile={adminProfile}
          actorRoleLabel={actorRoleLabel}
          permissions={permissions}
          isSuperAdmin={isSuperAdmin}
          generalSettings={generalSettings}
          auditLogs={auditLogs}
        />
      )}
    </AdminLayout>
  );
};
