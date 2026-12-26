import React from 'react';
import { ArrowLeft, Ban, MessageCircle, ShieldAlert } from 'lucide-react';
import { BrandMark } from './BrandMark';

interface AccessDeniedPageProps {
  mode: 'denied' | 'suspended';
  whatsapp: string;
  userEmail?: string;
  onBackHome: () => void;
  onSignOut?: () => void;
}

export const AccessDeniedPage: React.FC<AccessDeniedPageProps> = ({
  mode,
  whatsapp,
  userEmail,
  onBackHome,
  onSignOut,
}) => {
  const isSuspended = mode === 'suspended';

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-[#F4F4F5] flex flex-col">
      <header className="border-b border-[#24242F] h-16 flex items-center px-4 sm:px-6 lg:px-8">
        <BrandMark variant="header" onClick={onBackHome} />
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-14">
        <div className="w-full max-w-md bg-[#121218] border border-[#24242F] rounded-2xl p-8 text-center space-y-5">
          <div
            className={`w-12 h-12 rounded-xl mx-auto flex items-center justify-center border ${
              isSuspended
                ? 'bg-amber-950/40 border-amber-700/40 text-amber-300'
                : 'bg-rose-950/40 border-rose-700/40 text-rose-300'
            }`}
          >
            {isSuspended ? (
              <Ban className="w-6 h-6" strokeWidth={1.8} />
            ) : (
              <ShieldAlert className="w-6 h-6" strokeWidth={1.8} />
            )}
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#F4F4F5]">
              {isSuspended ? 'Compte suspendu' : 'Accès refusé'}
            </h1>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              {isSuspended
                ? 'Votre compte client a été temporairement suspendu par l’administration Global Mark. Contactez notre support pour plus d’informations.'
                : 'Cet espace d’administration est strictement réservé au compte administrateur vérifié de Global Mark. Les accès non autorisés sont bloqués côté serveur.'}
            </p>
            {userEmail && (
              <p className="text-xs font-mono text-[#71717A] pt-1">
                Compte connecté : {userEmail}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
            {!isSuspended ? (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Retour à mon espace
              </button>
            ) : (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Contacter le support
              </a>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#181820] border border-[#2A2A36] hover:border-[#3F3F46] text-[#E4E4E7] text-sm font-medium transition-colors cursor-pointer"
              >
                Se déconnecter
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
