import { useContext, useEffect, useState } from 'react';
import { PWAContext, type PWAContextValue } from '../pwa/PWAContext';
import { detectPWAEnvironment, detectStandaloneMode, resolveInstallStrategy } from '../pwa/pwaDetector';

export function usePWAInstall() {
  const ctx = useContext(PWAContext);
  const [fallbackOnline, setFallbackOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (ctx) return;
    const on = () => setFallbackOnline(true);
    const off = () => setFallbackOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [ctx]);

  if (ctx) {
    return {
      ...ctx,
      install: ctx.triggerInstall,
    };
  }

  const env = detectPWAEnvironment();
  const isInstalled = detectStandaloneMode();
  const strategy = resolveInstallStrategy(env, false, isInstalled);

  const fallback: PWAContextValue & { install: () => Promise<boolean> } = {
    env,
    strategy,
    isInstallable: false,
    isInstalled,
    isIOS: env.os === 'ios' || env.os === 'ipados',
    isOnline: fallbackOnline,
    isModalOpen: false,
    shouldShowAutoInstallBanner: false,
    installStatus: isInstalled ? 'installed' : 'idle',
    installError: null,
    needRefresh: false,
    offlineReady: false,
    isUpdatingSW: false,
    openInstallModal: () => {},
    closeInstallModal: () => {},
    dismissAutoInstallBanner: () => {},
    triggerInstall: async () => false,
    install: async () => false,
    updateApp: async () => {},
    dismissUpdateBanner: () => {},
    dismissOfflineReady: () => {},
  };

  return fallback;
}

export function useOnlineStatus(): boolean {
  const ctx = useContext(PWAContext);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (ctx) return;
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [ctx]);

  return ctx ? ctx.isOnline : isOnline;
}
