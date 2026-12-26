import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  MoreVertical,
  PlusSquare,
  RefreshCw,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { OFFICIAL_LOGO_SRC } from './BrandMark';
import { GM_EASE } from './motion/MotionPrimitives';
import { usePWA } from '../pwa/PWAContext';

export const PWAInstallModal: React.FC = () => {
  const prefersReduced = useReducedMotion();
  const {
    env,
    strategy,
    isModalOpen,
    installStatus,
    installError,
    closeInstallModal,
    triggerInstall,
  } = usePWA();

  useEffect(() => {
    if (!isModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeInstallModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isModalOpen, closeInstallModal]);

  const isInstalledSuccess =
    strategy === 'already-installed' || installStatus === 'installed';

  return (
    <AnimatePresence>
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-modal-title"
          aria-describedby="pwa-install-modal-desc"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.1 : 0.2 }}
            onClick={closeInstallModal}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: 20, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.98 }
            }
            transition={{ duration: prefersReduced ? 0.15 : 0.25, ease: GM_EASE }}
            className="relative z-10 w-full sm:max-w-md bg-[#121218] border-t sm:border border-[#24242F] rounded-t-2xl sm:rounded-2xl p-6 shadow-2xl space-y-5"
          >
            {/* Header with Official Global Mark Logo + Name + Description */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-[64px] h-[44px] rounded-xl bg-white shrink-0 overflow-hidden ring-1 ring-white/15 shadow-sm flex items-center justify-center">
                  <img
                    src={OFFICIAL_LOGO_SRC}
                    alt="Logo officiel Global Mark"
                    width={975}
                    height={1024}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain [transform:scale(1.52)_translate(-0.7%,13.4%)]"
                  />
                </div>
                <div className="min-w-0">
                  <h2
                    id="pwa-install-modal-title"
                    className="font-display text-lg font-bold tracking-tight text-[#F4F4F5] truncate"
                  >
                    Global Mark
                  </h2>
                  <p className="text-xs text-[#A1A1AA] truncate">
                    {env.osLabel} · {env.browserLabel}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeInstallModal}
                aria-label="Fermer la fenêtre d’installation"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-white hover:bg-[#1C1C26] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p id="pwa-install-modal-desc" className="text-sm text-[#D4D4D8] leading-relaxed">
              Installez l’application officielle Global Mark pour accéder rapidement à vos campagnes
              publicitaires, votre chat privé et vos commandes, même avec une connexion instable.
            </p>

            {/* State: Already Installed or Install Succeeded */}
            {isInstalledSuccess ? (
              <div className="rounded-xl bg-emerald-950/35 border border-emerald-700/40 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-emerald-200">
                    Application installée avec succès
                  </p>
                  <p className="text-xs text-emerald-300/80 leading-relaxed">
                    Global Mark est prête sur votre appareil et s’ouvrira désormais dans sa propre
                    fenêtre d’application.
                  </p>
                </div>
              </div>
            ) : strategy === 'native-prompt' ? (
              <div className="space-y-3">
                {installStatus === 'cancelled' && (
                  <div className="rounded-xl bg-[#181822] border border-[#2A2A38] p-3.5 flex items-start gap-2.5 text-xs text-[#D4D4D8]">
                    <RefreshCw className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
                    <span>
                      Installation annulée. Vous pouvez relancer l’installation à tout moment
                      ci-dessous.
                    </span>
                  </div>
                )}

                {installStatus === 'error' && installError && (
                  <div className="rounded-xl bg-rose-950/40 border border-rose-700/40 p-3.5 flex items-start gap-2.5 text-xs text-rose-200">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{installError}</span>
                  </div>
                )}

                <div className="rounded-xl bg-[#16161F] border border-[#24242F] p-4 flex items-center gap-3 text-xs text-[#A1A1AA]">
                  <Smartphone className="w-4 h-4 text-[#A78BFA] shrink-0" />
                  <span>
                    Installation directe prise en charge sur {env.osLabel} ({env.browserLabel}).
                  </span>
                </div>

                <button
                  type="button"
                  disabled={installStatus === 'installing'}
                  onClick={() => void triggerInstall()}
                  className="w-full py-3 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {installStatus === 'installing' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Installation en cours…
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      Installer maintenant
                    </>
                  )}
                </button>
              </div>
            ) : strategy === 'ios-safari' ? (
              <div className="rounded-xl bg-[#16161F] border border-[#24242F] p-4 space-y-3">
                <p className="text-xs font-semibold text-[#F4F4F5]">
                  Installation sur {env.osLabel} (Safari)
                </p>
                <ol className="space-y-2.5 text-sm text-[#D4D4D8]">
                  <li className="flex items-start gap-2.5">
                    <Share className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
                    <span>
                      Touchez le bouton <strong className="text-white">Partager</strong> dans la
                      barre Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <PlusSquare className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
                    <span>
                      Faites défiler et sélectionnez{' '}
                      <strong className="text-white">Sur l’écran d’accueil</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
                    <span>
                      Touchez <strong className="text-white">Ajouter</strong> en haut à droite.
                    </span>
                  </li>
                </ol>
              </div>
            ) : strategy === 'ios-other-browser' ? (
              <div className="rounded-xl bg-[#16161F] border border-[#24242F] p-4 space-y-2.5 text-sm text-[#D4D4D8]">
                <p className="text-xs font-semibold text-[#F4F4F5]">
                  Ouvrir dans Safari sur {env.osLabel}
                </p>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  Sur iOS, seul Safari autorise l’ajout à l’écran d’accueil. Touchez l’icône de
                  partage dans {env.browserLabel}, sélectionnez{' '}
                  <strong className="text-white">Ouvrir dans Safari</strong>, puis utilisez{' '}
                  <strong className="text-white">Partager → Sur l’écran d’accueil</strong>.
                </p>
              </div>
            ) : strategy === 'in-app-browser' ? (
              <div className="rounded-xl bg-[#16161F] border border-[#24242F] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F4F5]">
                  <ExternalLink className="w-4 h-4 text-[#A78BFA] shrink-0" />
                  <span>Ouvrir dans le navigateur principal</span>
                </div>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">
                  Vous naviguez actuellement depuis un navigateur intégré. Touchez le menu{' '}
                  <strong className="text-white">⋮</strong> ou{' '}
                  <strong className="text-white">⋯</strong> en haut de l’écran, choisissez{' '}
                  <strong className="text-white">Ouvrir dans Chrome</strong> (ou{' '}
                  <strong className="text-white">Safari</strong>), puis lancez l’installation.
                </p>
              </div>
            ) : strategy === 'macos-safari' ? (
              <div className="rounded-xl bg-[#16161F] border border-[#24242F] p-4 space-y-2.5 text-xs text-[#D4D4D8] leading-relaxed">
                <p className="font-semibold text-[#F4F4F5]">Installation sur macOS Safari</p>
                <p>
                  Dans la barre supérieure de Safari, cliquez sur{' '}
                  <strong className="text-white">Fichier → Ajouter au Dock</strong> (ou sur le
                  bouton <strong className="text-white">Partager → Ajouter au Dock</strong>).
                </p>
              </div>
            ) : strategy === 'firefox-android' ? (
              <div className="rounded-xl bg-[#16161F] border border-[#24242F] p-4 space-y-2.5 text-xs text-[#D4D4D8] leading-relaxed">
                <p className="font-semibold text-[#F4F4F5]">Installation sur Firefox Android</p>
                <p>
                  Touchez le menu <strong className="text-white">⋮</strong> de Firefox puis
                  sélectionnez <strong className="text-white">Installer</strong> pour ajouter
                  Global Mark à votre écran d’accueil.
                </p>
              </div>
            ) : strategy === 'chromium-manual' ? (
              <div className="rounded-xl bg-[#16161F] border border-[#24242F] p-4 space-y-2.5 text-xs text-[#D4D4D8] leading-relaxed">
                <div className="flex items-center gap-2 font-semibold text-[#F4F4F5]">
                  <MoreVertical className="w-4 h-4 text-[#A78BFA] shrink-0" />
                  <span>Installation via le menu {env.browserLabel}</span>
                </div>
                <p className="text-[#A1A1AA]">
                  Ouvrez le menu <strong className="text-white">⋮</strong> de {env.browserLabel} (ou
                  l’icône d’installation dans la barre d’adresse) et choisissez{' '}
                  <strong className="text-white">
                    {env.isMobile
                      ? 'Ajouter à l’écran d’accueil / Installer'
                      : 'Installer Global Mark'}
                  </strong>
                  .
                </p>
              </div>
            ) : (
              <div className="rounded-xl bg-[#16161F] border border-[#24242F] p-4 space-y-2 text-xs text-[#A1A1AA] leading-relaxed">
                <p className="font-semibold text-[#F4F4F5]">
                  Navigateur détecté : {env.browserLabel} ({env.osLabel})
                </p>
                <p>
                  L’installation directe en fenêtre autonome n’est pas activée dans ce navigateur.
                  Ouvrez ce lien dans <strong className="text-white">Google Chrome</strong>,{' '}
                  <strong className="text-white">Microsoft Edge</strong> ou{' '}
                  <strong className="text-white">Safari</strong> pour installer Global Mark comme
                  application native.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeInstallModal}
                className="px-4 py-2 rounded-lg bg-[#1A1A24] hover:bg-[#232332] border border-[#2A2A38] text-xs font-medium text-[#E4E4E7] transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
