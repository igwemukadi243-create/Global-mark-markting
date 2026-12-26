import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { CONFIG } from '../config';
import type { AppView } from '../types';
import { BrandMark } from './BrandMark';

interface LegalPageProps {
  onBack: () => void;
  onNavigate: (view: AppView) => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ onBack }) => {
  return (
    <div className="min-h-screen bg-[#0B0B0F] text-[#F4F4F5]">
      <header className="sticky top-0 z-30 bg-[#0B0B0F]/92 backdrop-blur-md border-b border-[#24242F]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <BrandMark variant="header" onClick={onBack} />
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 sm:px-8 py-14 grid md:grid-cols-12 gap-10">
        <aside className="hidden md:block md:col-span-3">
          <nav aria-label="Sections légales" className="sticky top-28 space-y-2.5 text-xs text-[#A1A1AA]">
            <p className="font-medium text-[#F4F4F5] mb-3">Sommaire</p>
            <a href="#conditions" className="block hover:text-white transition-colors">
              Conditions d’utilisation
            </a>
            <a href="#confidentialite" className="block hover:text-white transition-colors">
              Confidentialité
            </a>
            <a href="#remboursement" className="block hover:text-white transition-colors">
              Politique de remboursement
            </a>
          </nav>
        </aside>

        <article className="md:col-span-9 max-w-[65ch] space-y-10">
          <div>
            <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#F4F4F5]">
              Conditions, confidentialité et remboursement
            </h1>
            <p className="mt-2.5 text-xs text-[#71717A]">Dernière mise à jour : décembre 2026</p>
          </div>

          <section id="conditions" className="space-y-3 border-t border-[#24242F] pt-8 scroll-mt-24">
            <h2 className="font-display text-xl font-semibold text-[#F4F4F5]">
              Conditions d’utilisation
            </h2>
            <p className="text-[15px] text-[#A1A1AA] leading-[1.7]">
              Global Mark crée et gère des campagnes publicitaires en ligne (Facebook, Instagram,
              TikTok, YouTube) pour ses clients. Le client fournit les informations, prix, photos et
              liens nécessaires et garantit qu’il dispose des droits sur ces contenus. Nous pouvons
              refuser toute publicité illégale, trompeuse ou contraire aux règles des plateformes.
            </p>
            <p className="text-[15px] text-[#A1A1AA] leading-[1.7]">
              Chaque commande reçoit un numéro unique (GM-XXXXXX). La publicité démarre après
              vérification du paiement, en principe sous 24h. Les résultats (vues, clics, ventes)
              dépendent du produit, du prix et du marché : nous garantissons la mise en ligne et le
              suivi de la campagne achetée.
            </p>
          </section>

          <section id="confidentialite" className="space-y-3 border-t border-[#24242F] pt-8 scroll-mt-24">
            <h2 className="font-display text-xl font-semibold text-[#F4F4F5]">Confidentialité</h2>
            <p className="text-[15px] text-[#A1A1AA] leading-[1.7]">
              Nous collectons votre nom, votre adresse email, votre numéro WhatsApp, le nom de votre
              entreprise et les informations de vos commandes uniquement pour concevoir et suivre vos
              publicités. Votre fil de discussion avec notre équipe est strictement privé. Nous ne
              vendons jamais vos données. Vous pouvez modifier ou supprimer votre profil à tout
              moment depuis l’onglet Profil.
            </p>
          </section>

          <section id="remboursement" className="space-y-3 border-t border-[#24242F] pt-8 scroll-mt-24">
            <h2 className="font-display text-xl font-semibold text-[#F4F4F5]">
              Politique de remboursement
            </h2>
            <p className="text-[15px] text-[#A1A1AA] leading-[1.7]">
              Un remboursement est possible si la publicité n’a pas encore été lancée. Après le
              lancement, nous pouvons corriger le visuel ou le ciblage si nécessaire, mais un
              remboursement intégral n’est plus possible. Pour toute demande, écrivez-nous dans votre
              chat privé en précisant votre numéro de commande.
            </p>
          </section>

          <footer className="border-t border-[#24242F] pt-6 text-xs text-[#71717A]">
            Global Mark © 2026 · {CONFIG.parentCompany} · {CONFIG.location}
          </footer>
        </article>
      </main>
    </div>
  );
};
