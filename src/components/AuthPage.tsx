import React, { useState } from 'react';
import { ArrowLeft, ArrowUpRight, Lock, MessageSquare, Smartphone } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { CONFIG } from '../config';
import { auth, googleProvider } from '../lib/firebase';
import type { AppView } from '../types';
import { BrandMark } from './BrandMark';

interface AuthPageProps {
  onNavigate: (view: AppView) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const [agreed, setAgreed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    if (!agreed) {
      setError('Veuillez accepter les conditions et la politique de confidentialité.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      // Routing is handled by onAuthStateChanged in App.tsx after identity & admin verification
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setError('Fenêtre de connexion fermée avant la validation.');
      } else if (msg.includes('network-request-failed')) {
        setError('Problème de connexion réseau. Vérifiez votre accès internet.');
      } else {
        setError('Connexion impossible pour le moment. Réessayez.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-[#F4F4F5] flex flex-col">
      <header className="border-b border-[#24242F]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <BrandMark variant="header" onClick={() => onNavigate('landing')} />
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Retour</span>
            <span className="hidden sm:inline">Retour à l’accueil</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-12 lg:py-20 grid md:grid-cols-12 gap-12 lg:gap-16 items-center">
        <section className="md:col-span-6 space-y-8 animate-fade-up">
          <div>
            <p className="text-xs font-medium text-[#A1A1AA] mb-4">Rejoignez +50 entrepreneurs</p>
            <h1 className="font-display text-4xl lg:text-5xl font-bold tracking-[-0.03em] text-[#F4F4F5] leading-[1.04] text-balance">
              Créez votre espace en un clic.
            </h1>
            <p className="mt-4 text-sm lg:text-[15px] text-[#A1A1AA] leading-relaxed max-w-md">
              Après connexion, vous choisissez votre réseau, vous envoyez vos produits, vos prix et
              vos photos dans le chat privé, et vous suivez chaque étape de votre publicité.
            </p>
          </div>

          <div className="grid grid-cols-3 border-y border-[#24242F] py-5 gap-4">
            {[
              { step: '01', label: 'Connexion' },
              { step: '02', label: 'Brief & pack' },
              { step: '03', label: 'Pub lancée' },
            ].map((item) => (
              <div key={item.step}>
                <p className="font-mono text-xs text-[#A78BFA] tabular-nums">{item.step}</p>
                <p className="mt-1 text-xs font-medium text-[#F4F4F5]">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3.5 text-sm text-[#D4D4D8]">
            <div className="flex items-center gap-3">
              <Lock className="w-4 h-4 text-[#A1A1AA] shrink-0" strokeWidth={1.75} />
              <span>Vos données et conversations restent strictement privées</span>
            </div>
            <div className="flex items-center gap-3">
              <MessageSquare className="w-4 h-4 text-[#A1A1AA] shrink-0" strokeWidth={1.75} />
              <span>Chat direct en temps réel avec l’équipe Global Mark</span>
            </div>
            <div className="flex items-center gap-3">
              <Smartphone className="w-4 h-4 text-[#A1A1AA] shrink-0" strokeWidth={1.75} />
              <span>Paiement Mobile Money tracé par numéro de commande</span>
            </div>
          </div>
        </section>

        <section className="md:col-span-6 animate-fade-up delay-1">
          <div className="bg-[#121218] border border-[#24242F] rounded-xl p-8 lg:p-10 space-y-6">
            <div>
              <div className="mb-5 inline-flex items-center rounded-xl bg-white px-4 py-2.5 shadow-[0_8px_24px_-10px_rgba(124,58,237,0.5)] ring-1 ring-violet-400/25">
                <span className="relative block w-[190px] sm:w-[216px] aspect-[975/430] overflow-hidden">
                  <img
                    src="/assets/aistudio/1797946888113_8ed036bf.jpg"
                    alt="Global Mark — Service rapide et fiable"
                    width={975}
                    height={1024}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[50%_26.7%]"
                  />
                </span>
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F4F5]">
                Bienvenue sur Global Mark
              </h2>
              <p className="mt-2 text-sm text-[#A1A1AA] leading-relaxed">
                Connectez-vous ou créez votre compte gratuit avec Google pour accéder à votre chat
                privé et à vos commandes.
              </p>
            </div>

            <label className="flex items-start gap-3 text-xs text-[#A1A1AA] leading-relaxed cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-[#3F3F46] bg-[#0B0B0F] text-violet-600 focus:ring-violet-500 accent-violet-600 shrink-0 cursor-pointer"
              />
              <span>
                J’accepte les{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('legal')}
                  className="text-[#E4E4E7] underline hover:text-white cursor-pointer"
                >
                  conditions d’utilisation et la politique de confidentialité
                </button>{' '}
                de Global Mark.
              </span>
            </label>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 rounded-lg bg-[#F4F4F5] hover:bg-white text-[#0B0B0F] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              {loading ? 'Connexion en cours...' : 'Continuer avec Google'}
            </button>

            {error && (
              <p
                role="alert"
                className="text-xs text-rose-200 bg-rose-950/60 border border-rose-800/60 rounded-lg px-4 py-3 animate-fade-in"
              >
                {error}
              </p>
            )}

            <div className="pt-5 border-t border-[#24242F] flex items-center justify-between text-xs text-[#71717A]">
              <span>Besoin d’aide ?</span>
              <a
                href={`https://wa.me/${CONFIG.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#D4D4D8] hover:text-white transition-colors"
              >
                Écrire sur WhatsApp
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
