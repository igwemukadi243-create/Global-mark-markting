import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { MotionConfig } from 'framer-motion';
import { AccessDeniedPage } from './components/AccessDeniedPage';
import { AdminConsole } from './components/AdminConsole';
import { AppShell } from './components/AppShell';
import { AuthPage } from './components/AuthPage';
import { ChatView } from './components/ChatView';
import { ClientHome } from './components/ClientHome';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { LegalPage } from './components/LegalPage';
import { OrderForm } from './components/OrderForm';
import { OrdersList } from './components/OrdersList';
import { PWAInstallModal } from './components/PWAInstallModal';
import { PWAStatusBanner } from './components/PWAStatusBanner';
import { ProfilePage } from './components/ProfilePage';
import { BrandSplashScreen } from './components/motion/BrandSplashScreen';
import { CONFIG } from './config';
import { useCatalog } from './hooks/useCatalog';
import { useGeneralSettings, useNovaConfig, useNovaKnowledge } from './hooks/useSettings';
import { auth, db, resolveAdminSession, testConnection } from './lib/firebase';
import { ensureUserProfile } from './lib/firestoreApi';
import { PWAProvider } from './pwa/PWAContext';
import { clearPrivatePWACaches } from './pwa/pwaDetector';
import {
  canAccessAdminPage,
  firstAllowedAdminPage,
} from './lib/permissions';
import type {
  AdminPage,
  AdminSession,
  AdOrder,
  AppView,
  Conversation,
  OrderDraft,
  PackName,
  UserProfile,
} from './types';

function parseLocation(pathname: string): { view: AppView; adminPage: AdminPage } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean === '/admin/dashboard') {
    return { view: 'admin', adminPage: 'dashboard' };
  }
  if (clean === '/admin/clients') {
    return { view: 'admin', adminPage: 'clients' };
  }
  if (clean === '/admin/commandes') {
    return { view: 'admin', adminPage: 'orders' };
  }
  if (clean === '/admin/nova') {
    return { view: 'admin', adminPage: 'nova' };
  }
  if (clean === '/admin/operations') {
    return { view: 'admin', adminPage: 'operations' };
  }
  if (clean === '/admin/finances') {
    return { view: 'admin', adminPage: 'finance' };
  }
  if (clean === '/admin/equipe') {
    return { view: 'admin', adminPage: 'team' };
  }
  if (clean === '/admin/parametres') {
    return { view: 'admin', adminPage: 'settings' };
  }
  if (clean === '/connexion' || clean === '/auth') {
    return { view: 'auth', adminPage: 'dashboard' };
  }
  if (clean === '/espace' || clean === '/app') {
    return { view: 'app', adminPage: 'dashboard' };
  }
  if (clean === '/commander') {
    return { view: 'commande', adminPage: 'dashboard' };
  }
  if (clean === '/commandes') {
    return { view: 'commandes', adminPage: 'dashboard' };
  }
  if (clean === '/chat') {
    return { view: 'chat', adminPage: 'dashboard' };
  }
  if (clean === '/profil') {
    return { view: 'profil', adminPage: 'dashboard' };
  }
  if (clean === '/legal') {
    return { view: 'legal', adminPage: 'dashboard' };
  }
  return { view: 'landing', adminPage: 'dashboard' };
}

function buildPath(view: AppView, adminPage: AdminPage): string {
  switch (view) {
    case 'admin':
      if (adminPage === 'clients') return '/admin/clients';
      if (adminPage === 'orders') return '/admin/commandes';
      if (adminPage === 'nova') return '/admin/nova';
      if (adminPage === 'operations') return '/admin/operations';
      if (adminPage === 'finance') return '/admin/finances';
      if (adminPage === 'team') return '/admin/equipe';
      if (adminPage === 'settings') return '/admin/parametres';
      return '/admin/dashboard';
    case 'auth':
      return '/connexion';
    case 'app':
      return '/espace';
    case 'commande':
      return '/commander';
    case 'commandes':
      return '/commandes';
    case 'chat':
      return '/chat';
    case 'profil':
      return '/profil';
    case 'legal':
      return '/legal';
    default:
      return '/';
  }
}

function GlobalMarkApp() {
  const initial = parseLocation(window.location.pathname);
  const catalog = useCatalog();
  const generalSettings = useGeneralSettings();

  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [view, setView] = useState<AppView>(initial.view);
  const [adminPage, setAdminPage] = useState<AdminPage>(initial.adminPage);
  const [prevView, setPrevView] = useState<AppView>('landing');
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [clientConvMeta, setClientConvMeta] = useState<Conversation | null>(null);
  const [clientOrders, setClientOrders] = useState<AdOrder[]>([]);
  const [draft, setDraft] = useState<OrderDraft>({ nets: [] });
  const [splashDone, setSplashDone] = useState(false);

  const isAdmin = Boolean(adminSession?.isAdmin);
  const novaConfig = useNovaConfig(Boolean(profile));
  const novaKnowledge = useNovaKnowledge(Boolean(profile));

  const syncUrl = useCallback((nextView: AppView, nextAdminPage: AdminPage, replace = false) => {
    const targetPath = buildPath(nextView, nextAdminPage);
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState(null, '', targetPath);
      } else {
        window.history.pushState(null, '', targetPath);
      }
    }
  }, []);

  useEffect(() => {
    testConnection().catch(() => {});
  }, []);

  // Listen to browser back/forward URL changes and enforce RBAC guards
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocation(window.location.pathname);
      if (parsed.view === 'admin') {
        if (!profile) {
          setView('auth');
        } else if (!adminSession?.isAdmin) {
          setView('denied');
        } else {
          const allowed = canAccessAdminPage(
            parsed.adminPage,
            adminSession.permissions,
            adminSession.isSuperAdmin
          );
          const safePage = allowed
            ? parsed.adminPage
            : firstAllowedAdminPage(adminSession.permissions, adminSession.isSuperAdmin);
          setAdminPage(safePage);
          if (!allowed) syncUrl('admin', safePage, true);
          setView('admin');
        }
        return;
      }
      setAdminPage(parsed.adminPage);
      if (
        (parsed.view === 'app' ||
          parsed.view === 'commande' ||
          parsed.view === 'commandes' ||
          parsed.view === 'chat' ||
          parsed.view === 'profil') &&
        !profile
      ) {
        setView('auth');
        return;
      }
      setView(parsed.view);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [profile, adminSession, syncUrl]);

  useEffect(() => {
    let cleanupOnlineRetry: (() => void) | null = null;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (cleanupOnlineRetry) {
        cleanupOnlineRetry();
        cleanupOnlineRetry = null;
      }
      if (!firebaseUser) {
        setProfile(null);
        setAdminSession(null);
        setUnreadChatCount(0);
        setClientConvMeta(null);
        setClientOrders([]);
        setAuthReady(true);
        setView((current) => {
          if (current === 'landing' || current === 'legal' || current === 'auth') {
            return current;
          }
          if (current === 'admin') {
            syncUrl('auth', 'dashboard', true);
            return 'auth';
          }
          syncUrl('landing', 'dashboard', true);
          return 'landing';
        });
        return;
      }

      try {
        const { profile: userProfile, synced } = await ensureUserProfile(firebaseUser);
        const session = await resolveAdminSession(
          firebaseUser.uid,
          firebaseUser.email,
          firebaseUser.emailVerified
        );
        setProfile(userProfile);
        setAdminSession(session);

        if (!synced) {
          const retryOnOnline = () => {
            ensureUserProfile(firebaseUser)
              .then((res) => {
                setProfile(res.profile);
                if (res.synced) {
                  window.removeEventListener('online', retryOnOnline);
                }
              })
              .catch(() => {});
          };
          window.addEventListener('online', retryOnOnline);
          cleanupOnlineRetry = () => window.removeEventListener('online', retryOnOnline);
        }

        setView((current) => {
          if (current === 'admin') {
            if (!session.isAdmin) {
              return 'denied';
            }
            setAdminPage((currentPage) => {
              if (
                canAccessAdminPage(currentPage, session.permissions, session.isSuperAdmin)
              ) {
                return currentPage;
              }
              const fallback = firstAllowedAdminPage(
                session.permissions,
                session.isSuperAdmin
              );
              syncUrl('admin', fallback, true);
              return fallback;
            });
            return 'admin';
          }
          if (current === 'auth') {
            if (session.isAdmin) {
              const targetPage = firstAllowedAdminPage(
                session.permissions,
                session.isSuperAdmin
              );
              setAdminPage(targetPage);
              syncUrl('admin', targetPage, true);
              return 'admin';
            }
            syncUrl('app', 'dashboard', true);
            return 'app';
          }
          return current;
        });
      } catch (err) {
        console.error('Failed loading user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => {
      if (cleanupOnlineRetry) cleanupOnlineRetry();
      unsubscribe();
    };
  }, [syncUrl]);

  // Keep current user's profile (including accountStatus) live-synced
  useEffect(() => {
    if (!authReady || !profile?.uid) return;
    const unsub = onSnapshot(
      doc(db, 'users', profile.uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      () => {}
    );
    return unsub;
  }, [authReady, profile?.uid]);

  // Live unread chat badge + conversation metadata for client (for NOVA AI mode)
  useEffect(() => {
    if (!authReady || !profile || isAdmin) {
      setUnreadChatCount(0);
      setClientConvMeta(null);
      return;
    }
    const convRef = doc(db, 'conversations', profile.uid);
    const unsub = onSnapshot(
      convRef,
      (snap) => {
        if (!snap.exists()) {
          setUnreadChatCount(0);
          setClientConvMeta(null);
          return;
        }
        const data = snap.data() as Conversation;
        setClientConvMeta(data);
        setUnreadChatCount(data.unreadForClient || 0);
      },
      () => {}
    );
    return unsub;
  }, [authReady, profile, isAdmin]);

  // Live client orders (strictly own orders — passed as authorized context to NOVA AI)
  useEffect(() => {
    if (!authReady || !profile || isAdmin) {
      setClientOrders([]);
      return;
    }
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', profile.uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => setClientOrders(snap.docs.map((d) => d.data() as AdOrder)),
      () => {}
    );
    return unsub;
  }, [authReady, profile, isAdmin]);

  const navigate = (next: AppView) => {
    if (next === 'legal') {
      setPrevView(view);
      setView('legal');
      syncUrl('legal', adminPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (
      (next === 'app' ||
        next === 'commande' ||
        next === 'commandes' ||
        next === 'chat' ||
        next === 'profil' ||
        next === 'admin') &&
      !profile
    ) {
      setView('auth');
      syncUrl('auth', adminPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (next === 'admin') {
      if (!adminSession?.isAdmin) {
        setView('denied');
        return;
      }
      const targetPage = canAccessAdminPage(
        adminPage,
        adminSession.permissions,
        adminSession.isSuperAdmin
      )
        ? adminPage
        : firstAllowedAdminPage(adminSession.permissions, adminSession.isSuperAdmin);
      setAdminPage(targetPage);
      setView('admin');
      syncUrl('admin', targetPage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setView(next);
    syncUrl(next, 'dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAdminPage = (page: AdminPage) => {
    if (!adminSession?.isAdmin) {
      setView('denied');
      return;
    }
    if (!canAccessAdminPage(page, adminSession.permissions, adminSession.isSuperAdmin)) {
      const fallback = firstAllowedAdminPage(
        adminSession.permissions,
        adminSession.isSuperAdmin
      );
      setAdminPage(fallback);
      syncUrl('admin', fallback, true);
      return;
    }
    setAdminPage(page);
    setView('admin');
    syncUrl('admin', page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePickPackFromLanding = (packName: PackName) => {
    setDraft((prev) => ({ ...prev, pack: packName }));
    if (profile) {
      navigate('commande');
    } else {
      navigate('auth');
    }
  };

  const handleSignOut = async () => {
    await clearPrivatePWACaches();
    await signOut(auth);
    navigate('landing');
  };

  const splashOverlay = !splashDone ? (
    <BrandSplashScreen appReady={authReady} onFinished={() => setSplashDone(true)} />
  ) : null;

  const announcementBanner =
    generalSettings.announcementActive && generalSettings.announcement.trim() ? (
      <div className="w-full bg-violet-600 text-white text-xs font-medium px-4 py-2 text-center">
        {generalSettings.announcement}
      </div>
    ) : null;

  let activeContent: React.ReactNode;

  if (!authReady) {
    activeContent = <div className="min-h-screen bg-[#0B0B0F]" aria-hidden="true" />;
  } else if (view === 'legal') {
    activeContent = <LegalPage onBack={() => setView(prevView)} onNavigate={navigate} />;
  } else if (view === 'denied') {
    activeContent = (
      <AccessDeniedPage
        mode="denied"
        whatsapp={catalog.whatsapp}
        userEmail={profile?.email}
        onBackHome={() => navigate(profile ? 'app' : 'landing')}
        onSignOut={profile ? handleSignOut : undefined}
      />
    );
  } else if (profile && !isAdmin && profile.accountStatus === 'suspended' && view !== 'landing') {
    activeContent = (
      <AccessDeniedPage
        mode="suspended"
        whatsapp={catalog.whatsapp}
        userEmail={profile.email}
        onBackHome={() => navigate('landing')}
        onSignOut={handleSignOut}
      />
    );
  } else if (view === 'landing') {
    activeContent = (
      <>
        {announcementBanner}
        <LandingPage
          isAuthenticated={Boolean(profile)}
          catalog={catalog}
          onNavigate={navigate}
          onPickPack={handlePickPackFromLanding}
        />
      </>
    );
  } else if (view === 'auth' || !profile) {
    activeContent = <AuthPage onNavigate={navigate} />;
  } else if (view === 'admin' && adminSession?.isAdmin) {
    activeContent = (
      <AdminConsole
        adminProfile={profile}
        adminSession={adminSession}
        currentPage={adminPage}
        catalog={catalog}
        generalSettings={generalSettings}
        novaConfig={novaConfig}
        novaKnowledge={novaKnowledge}
        onSelectPage={handleSelectAdminPage}
        onNavigatePublic={navigate}
      />
    );
  } else {
    activeContent = (
      <>
        {announcementBanner}
        <AppShell
          currentView={view}
          isAdmin={isAdmin}
          unreadChatCount={unreadChatCount}
          onNavigate={navigate}
        >
          {view === 'app' && (
            <ClientHome
              profile={profile}
              draft={draft}
              onUpdateDraft={setDraft}
              onNavigate={navigate}
            />
          )}

          {view === 'commande' && (
            <OrderForm
              profile={profile}
              draft={draft}
              catalog={catalog}
              onClearDraft={() => setDraft({ nets: [] })}
              onNavigate={navigate}
            />
          )}

          {view === 'commandes' && <OrdersList profile={profile} onNavigate={navigate} />}

          {view === 'chat' && (
            <ChatView
              conversationId={profile.uid}
              currentUser={profile}
              role="client"
              headerTitle={
                novaConfig.enabled ? `${CONFIG.brandName} · ${novaConfig.aiName}` : `Équipe ${CONFIG.brandName}`
              }
              headerSubtitle={
                novaConfig.enabled && novaConfig.mode === 'auto'
                  ? novaConfig.mentionMukadev
                    ? 'Assistant NOVA AI (Mukadev) · équipe disponible'
                    : 'Assistance instantanée 24/7'
                  : 'Chat privé · réponse sous 24h'
              }
              novaConfig={novaConfig}
              novaKnowledge={novaKnowledge}
              catalog={catalog}
              clientOrders={clientOrders}
              conversationMeta={clientConvMeta}
            />
          )}

          {view === 'profil' && (
            <ProfilePage
              profile={profile}
              onProfileUpdated={setProfile}
              onNavigate={navigate}
            />
          )}
        </AppShell>
      </>
    );
  }

  const showAppShellOfflineStrip = Boolean(
    authReady &&
      profile &&
      view !== 'landing' &&
      view !== 'legal' &&
      view !== 'auth' &&
      view !== 'admin' &&
      view !== 'denied'
  );

  return (
    <>
      {activeContent}
      {splashOverlay}
      <PWAInstallModal />
      <PWAStatusBanner hideOfflineBanner={showAppShellOfflineStrip} />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <PWAProvider>
          <GlobalMarkApp />
        </PWAProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
