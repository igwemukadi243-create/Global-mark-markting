import React from 'react';
import { CheckCircle2, Download, Loader2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  label?: string;
  variant?: 'default' | 'outline' | 'link';
  showInstalledBadge?: boolean;
  onBeforeOpen?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className,
  label = 'Télécharger l’application',
  variant = 'default',
  showInstalledBadge = false,
  onBeforeOpen,
}) => {
  const { isInstallable, isInstalled, installStatus, openInstallModal, triggerInstall } =
    usePWAInstall();

  if (isInstalled) {
    if (!showInstalledBadge) return null;
    return (
      <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-950/35 border border-emerald-700/40 text-xs font-medium text-emerald-300 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        Application installée
      </span>
    );
  }

  const isInstalling = installStatus === 'installing';

  const handleClick = async () => {
    onBeforeOpen?.();
    if (isInstallable) {
      const accepted = await triggerInstall();
      if (!accepted) {
        openInstallModal();
      }
      return;
    }
    openInstallModal();
  };

  const defaultStyles =
    variant === 'link'
      ? 'inline-flex items-center gap-1.5 text-left text-[#A1A1AA] hover:text-white transition-colors cursor-pointer w-fit'
      : variant === 'outline'
        ? 'inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#181820] border border-[#2A2A36] hover:border-violet-500/60 hover:bg-[#1E1E29] text-[#F4F4F5] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        : 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#181820] border border-[#2A2A36] hover:border-violet-500/60 text-[#F4F4F5] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <button
      type="button"
      disabled={isInstalling}
      onClick={() => void handleClick()}
      className={className || defaultStyles}
    >
      {variant !== 'link' &&
        (isInstalling ? (
          <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
        ) : (
          <Download className="w-4 h-4 shrink-0" />
        ))}
      <span>{isInstalling ? 'Installation…' : label}</span>
    </button>
  );
};
