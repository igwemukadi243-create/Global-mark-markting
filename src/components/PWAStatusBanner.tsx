import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Download, Loader2, RefreshCw, WifiOff, X } from 'lucide-react';
import { OFFICIAL_LOGO_SRC } from './BrandMark';
import { GM_EASE } from './motion/MotionPrimitives';
import { usePWA } from '../pwa/PWAContext';

interface PWAStatusBannerProps {
  /** True when AppShell already renders its own top offline strip. */
  hideOfflineBanner?: boolean;
}

export const PWAStatusBanner: React.FC<PWAStatusBannerProps> = ({
  hideOfflineBanner = false,
}) => {
  const prefersReduced = useReducedMotion();
  const {
    isOnline,
    needRefresh,
    offlineReady,
    isUpdatingSW,
    shouldShowAutoInstallBanner,
    installStatus,
    triggerInstall,
    dismissAutoInstallBanner,
    updateApp,
    dismissUpdateBanner,
    dismissOfflineReady,
  } = usePWA();

  useEffect(() => {
    if (!offlineReady) return;
    const timer = window.setTimeout(() => {
      dismissOfflineReady();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [offlineReady, dismissOfflineReady]);

  const isInstalling = installStatus === 'installing';

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-[80] flex flex-col gap-2.5 pointer-events-none">
      <AnimatePresence>
        {needRefresh && (
          <motion.div
            key="pwa-update-toast"
            role="status"
            aria-live="polite"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.22, ease: GM_EASE }}
            className="pointer-events-auto rounded-xl bg-[#121218]/96 backdrop-blur-md border border-violet-500/45 shadow-2xl p-3.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <RefreshCw
                className={`w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5 ${
                  isUpdatingSW ? 'animate-spin' : ''
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4F4F5]">
                  Mise à jour disponible
                </p>
                <p className="text-[11px] text-[#A1A1AA] leading-snug mt-0.5">
                  Actualisez pour charger la dernière version de Global Mark.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isUpdatingSW}
                onClick={() => void updateApp()}
                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {isUpdatingSW ? 'Mise à jour…' : 'Actualiser'}
              </button>
              <button
                type="button"
                onClick={dismissUpdateBanner}
                aria-label="Ignorer la mise à jour"
                className="p-1.5 rounded-lg text-[#71717A] hover:text-white hover:bg-[#1C1C26] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}

        {!needRefresh && shouldShowAutoInstallBanner && (
          <motion.div
            key="pwa-auto-install-toast"
            role="region"
            aria-label="Installer l’application Global Mark"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.24, ease: GM_EASE }}
            className="pointer-events-auto rounded-xl bg-[#121218]/96 backdrop-blur-md border border-[#2A2A38] shadow-2xl p-3.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-7 rounded-md bg-white shrink-0 overflow-hidden flex items-center justify-center ring-1 ring-white/15">
                <img
                  src={OFFICIAL_LOGO_SRC}
                  alt="Global Mark"
                  width={975}
                  height={1024}
                  className="w-full h-full object-contain [transform:scale(1.52)_translate(-0.7%,13.4%)]"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4F4F5] truncate">
                  Application Global Mark
                </p>
                <p className="text-[11px] text-[#A1A1AA] truncate">
                  Installation rapide en 1 clic
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isInstalling}
                onClick={() => void triggerInstall()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {isInstalling ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{isInstalling ? 'Installation…' : 'Télécharger'}</span>
              </button>
              <button
                type="button"
                onClick={dismissAutoInstallBanner}
                aria-label="Fermer"
                className="p-1.5 rounded-lg text-[#71717A] hover:text-white hover:bg-[#1C1C26] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}

        {!needRefresh && !shouldShowAutoInstallBanner && offlineReady && (
          <motion.div
            key="pwa-offline-ready"
            role="status"
            aria-live="polite"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: GM_EASE }}
            className="pointer-events-auto rounded-xl bg-[#121218]/96 backdrop-blur-md border border-emerald-700/45 shadow-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Application prête pour un accès rapide et hors ligne.</span>
            </div>
            <button
              type="button"
              onClick={dismissOfflineReady}
              aria-label="Fermer"
              className="p-1 rounded text-[#71717A] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}

        {!hideOfflineBanner && !isOnline && (
          <motion.div
            key="pwa-offline-notice"
            role="status"
            aria-live="polite"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: GM_EASE }}
            className="pointer-events-auto rounded-xl bg-amber-950/92 backdrop-blur-md border border-amber-700/50 shadow-xl px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-amber-200"
          >
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Connexion hors ligne — ressources locales disponibles.</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
