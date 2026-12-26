import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import {
  detectPWAEnvironment,
  detectStandaloneMode,
  resolveInstallStrategy,
  type PWAEnvironment,
  type PWAInstallStrategy,
} from './pwaDetector';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PWAInstallStatus =
  | 'idle'
  | 'available'
  | 'installing'
  | 'installed'
  | 'cancelled'
  | 'error';

export interface PWAContextValue {
  env: PWAEnvironment;
  strategy: PWAInstallStrategy;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isOnline: boolean;
  isModalOpen: boolean;
  shouldShowAutoInstallBanner: boolean;
  installStatus: PWAInstallStatus;
  installError: string | null;
  needRefresh: boolean;
  offlineReady: boolean;
  isUpdatingSW: boolean;
  openInstallModal: () => void;
  closeInstallModal: () => void;
  dismissAutoInstallBanner: () => void;
  triggerInstall: () => Promise<boolean>;
  updateApp: () => Promise<void>;
  dismissUpdateBanner: () => void;
  dismissOfflineReady: () => void;
}

const DISMISS_STORAGE_KEY = 'gm_pwa_prompt_dismissed_at';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const OFFLINE_TOAST_SEEN_KEY = 'gm_pwa_offline_ready_seen';

function isWithinDismissCooldown(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export const PWAContext = createContext<PWAContextValue | null>(null);

export const PWAProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [env, setEnv] = useState<PWAEnvironment>(() => detectPWAEnvironment());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandaloneMode());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [autoBannerAllowed, setAutoBannerAllowed] = useState(false);
  const [autoBannerDismissed, setAutoBannerDismissed] = useState<boolean>(() =>
    isWithinDismissCooldown()
  );
  const [installStatus, setInstallStatus] = useState<PWAInstallStatus>(() =>
    detectStandaloneMode() ? 'installed' : 'idle'
  );
  const [installError, setInstallError] = useState<string | null>(null);
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [isUpdatingSW, setIsUpdatingSW] = useState(false);

  const updateSwFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  // Sync OS/browser environment, standalone state, and install events
  useEffect(() => {
    const refreshEnv = () => {
      const detected = detectPWAEnvironment();
      setEnv(detected);
      if (detected.isStandalone) {
        setIsInstalled(true);
        setInstallStatus('installed');
      }
    };

    refreshEnv();

    // Also inspect Chromium installed related apps API when available
    const navWithRelated = navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ id?: string; platform?: string }>>;
    };
    if (typeof navWithRelated.getInstalledRelatedApps === 'function') {
      navWithRelated
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setIsInstalled(true);
            setInstallStatus('installed');
          }
        })
        .catch(() => {});
    }

    const mediaStandalone = window.matchMedia('(display-mode: standalone)');
    const onDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsInstalled(true);
        setInstallStatus('installed');
        setDeferredPrompt(null);
      }
    };

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(promptEvt);
      setInstallError(null);
      setInstallStatus((prev) => (prev === 'installed' ? 'installed' : 'available'));
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstallError(null);
      setInstallStatus('installed');
    };

    const onOnline = () => {
      setIsOnline(true);
      swRegRef.current?.update().catch(() => {});
    };
    const onOffline = () => setIsOnline(false);

    if (typeof mediaStandalone.addEventListener === 'function') {
      mediaStandalone.addEventListener('change', onDisplayModeChange);
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      if (typeof mediaStandalone.removeEventListener === 'function') {
        mediaStandalone.removeEventListener('change', onDisplayModeChange);
      }
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Delay subtle auto-install invite until after initial splash screen settles
  useEffect(() => {
    if (isInstalled || autoBannerDismissed || !deferredPrompt) {
      setAutoBannerAllowed(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoBannerAllowed(true);
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [isInstalled, autoBannerDismissed, deferredPrompt]);

  // Register Service Worker safely with periodic update checks
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let intervalId: number | undefined;
    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          setNeedRefresh(true);
        },
        onOfflineReady() {
          try {
            if (!window.sessionStorage.getItem(OFFLINE_TOAST_SEEN_KEY)) {
              window.sessionStorage.setItem(OFFLINE_TOAST_SEEN_KEY, '1');
              setOfflineReady(true);
            }
          } catch {
            setOfflineReady(true);
          }
        },
        onRegisteredSW(_swUrl, registration) {
          if (!registration) return;
          swRegRef.current = registration;
          intervalId = window.setInterval(() => {
            if (navigator.onLine) {
              registration.update().catch(() => {});
            }
          }, 60 * 60 * 1000);
        },
        onRegisterError() {
          // Graceful fallback when running inside restrictive sandboxes
        },
      });
      updateSwFnRef.current = updateSW;
    } catch {
      // Ignore registration failure in restricted environments
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        swRegRef.current?.update().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (intervalId) window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const openInstallModal = useCallback(() => {
    setInstallError(null);
    setInstallStatus((prev) => {
      if (isInstalled) return 'installed';
      if (deferredPrompt) return 'available';
      return prev === 'cancelled' ? 'idle' : prev;
    });
    setIsModalOpen(true);
  }, [isInstalled, deferredPrompt]);

  const dismissAutoInstallBanner = useCallback(() => {
    setAutoBannerDismissed(true);
    setAutoBannerAllowed(false);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage quota issues
    }
  }, []);

  const closeInstallModal = useCallback(() => {
    setIsModalOpen(false);
    setAutoBannerDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage quota issues
    }
  }, []);

  const triggerInstall = useCallback(async (): Promise<boolean> => {
    if (isInstalled) {
      setInstallStatus('installed');
      return true;
    }
    if (!deferredPrompt) {
      setIsModalOpen(true);
      return false;
    }

    setInstallError(null);
    setInstallStatus('installing');
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        setInstallStatus('installed');
        setAutoBannerAllowed(false);
        return true;
      }
      setInstallStatus('cancelled');
      return false;
    } catch (err) {
      setInstallError(
        err instanceof Error
          ? 'L’installation native a été interrompue. Utilisez le menu de votre navigateur pour installer l’application.'
          : 'Impossible de lancer l’installation sur ce navigateur.'
      );
      setInstallStatus('error');
      return false;
    }
  }, [deferredPrompt, isInstalled]);

  const updateApp = useCallback(async () => {
    if (!updateSwFnRef.current) {
      window.location.reload();
      return;
    }
    setIsUpdatingSW(true);
    try {
      await updateSwFnRef.current(true);
    } catch {
      window.location.reload();
    } finally {
      setIsUpdatingSW(false);
      setNeedRefresh(false);
    }
  }, []);

  const dismissUpdateBanner = useCallback(() => {
    setNeedRefresh(false);
  }, []);

  const dismissOfflineReady = useCallback(() => {
    setOfflineReady(false);
  }, []);

  const strategy = useMemo(
    () => resolveInstallStrategy(env, Boolean(deferredPrompt), isInstalled),
    [env, deferredPrompt, isInstalled]
  );

  const shouldShowAutoInstallBanner =
    autoBannerAllowed &&
    !autoBannerDismissed &&
    !isInstalled &&
    !isModalOpen &&
    Boolean(deferredPrompt);

  const value = useMemo<PWAContextValue>(
    () => ({
      env,
      strategy,
      isInstallable: Boolean(deferredPrompt),
      isInstalled,
      isIOS: env.os === 'ios' || env.os === 'ipados',
      isOnline,
      isModalOpen,
      shouldShowAutoInstallBanner,
      installStatus,
      installError,
      needRefresh,
      offlineReady,
      isUpdatingSW,
      openInstallModal,
      closeInstallModal,
      dismissAutoInstallBanner,
      triggerInstall,
      updateApp,
      dismissUpdateBanner,
      dismissOfflineReady,
    }),
    [
      env,
      strategy,
      deferredPrompt,
      isInstalled,
      isOnline,
      isModalOpen,
      shouldShowAutoInstallBanner,
      installStatus,
      installError,
      needRefresh,
      offlineReady,
      isUpdatingSW,
      openInstallModal,
      closeInstallModal,
      dismissAutoInstallBanner,
      triggerInstall,
      updateApp,
      dismissUpdateBanner,
      dismissOfflineReady,
    ]
  );

  return <PWAContext.Provider value={value}>{children}</PWAContext.Provider>;
};

export function usePWA(): PWAContextValue {
  const ctx = useContext(PWAContext);
  if (!ctx) {
    throw new Error('usePWA must be used within PWAProvider');
  }
  return ctx;
}
