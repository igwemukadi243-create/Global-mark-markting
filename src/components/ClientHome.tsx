import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, MessageSquare } from 'lucide-react';
import { CONFIG } from '../config';
import type { AppView, NetworkName, OrderDraft, PackName, UserProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { GM_EASE } from './motion/MotionPrimitives';

interface ClientHomeProps {
  profile: UserProfile;
  draft: OrderDraft;
  onUpdateDraft: (draft: OrderDraft) => void;
  onNavigate: (view: AppView) => void;
}

export const ClientHome: React.FC<ClientHomeProps> = ({
  profile,
  draft,
  onUpdateDraft,
  onNavigate,
}) => {
  const firstName = (profile.name || 'Client').split(' ')[0];
  const initial = (profile.name[0] || '?').toUpperCase();

  const toggleNetwork = (name: NetworkName) => {
    const exists = draft.nets.includes(name);
    const next = exists ? draft.nets.filter((n) => n !== name) : [...draft.nets, name];
    onUpdateDraft({ ...draft, nets: next });
  };

  const selectPack = (pack: PackName) => {
    onUpdateDraft({ ...draft, pack });
    onNavigate('commande');
  };

  return (
    <div className="space-y-12 max-w-5xl mx-auto">
      {/* Greeting header */}
      <section className="pb-7 border-b border-[#24242F] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {profile.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.name}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover shrink-0 ring-1 ring-white/15"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-violet-600 text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
              {initial}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-[-0.02em] text-[#F4F4F5] truncate">
              Bonjour {firstName}
            </h1>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Choisissez vos réseaux et votre pack, puis envoyez vos infos et prix dans le chat.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <PWAInstallButton
            variant="outline"
            label="Télécharger l’app"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#121218] border border-[#24242F] hover:border-violet-500/60 hover:bg-[#181822] text-[#F4F4F5] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            Ouvrir mon chat
          </button>
        </div>
      </section>

      {/* Step 1: Networks */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F4F4F5]">
              1. Où souhaitez-vous votre publicité ?
            </h2>
            <p className="text-sm text-[#A1A1AA] mt-1">
              Touchez un ou plusieurs réseaux pour pré-remplir votre commande.
            </p>
          </div>
          {draft.nets.length > 0 && (
            <span className="text-xs font-mono text-[#A78BFA] tabular-nums">
              {draft.nets.length} sélectionné{draft.nets.length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="divide-y divide-[#24242F] border-y border-[#24242F]">
          {CONFIG.services.map((service) => {
            const selected = draft.nets.includes(service.nom);
            return (
              <button
                key={service.nom}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleNetwork(service.nom)}
                className={`w-full text-left py-5 px-3 sm:px-4 transition-colors cursor-pointer flex items-start sm:items-center justify-between gap-4 sm:gap-6 ${
                  selected ? 'bg-[#171722]' : 'hover:bg-[#121218]'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <span
                    className="w-2 h-2 rounded-full shrink-0 mt-2"
                    style={{ backgroundColor: service.accentHex }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <h3 className="font-display text-base font-semibold text-[#F4F4F5]">
                        {service.nom}
                      </h3>
                      <span className="text-xs text-[#71717A]">{service.format}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#A1A1AA] leading-relaxed max-w-2xl">
                      {service.desc}
                    </p>
                  </div>
                </div>

                <span
                  className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border transition-colors ${
                    selected
                      ? 'bg-violet-600 border-violet-500 text-white'
                      : 'bg-transparent border-[#3F3F46] text-transparent'
                  }`}
                >
                  <Check
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      selected ? 'scale-100' : 'scale-50'
                    }`}
                    strokeWidth={3}
                  />
                </span>
              </button>
            );
          })}
        </div>

        <AnimatePresence>
          {draft.nets.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.99 }}
              transition={{ duration: 0.2, ease: GM_EASE }}
              className="mt-4 px-4 py-3 rounded-xl bg-[#14141D] border border-[#2B2B3A] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <p className="text-xs text-[#D4D4D8] truncate">
                Sélection : <span className="text-white font-medium">{draft.nets.join(', ')}</span>
              </p>
              <button
                type="button"
                onClick={() => onNavigate('commande')}
                className="group inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Passer à la commande
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Step 2: Packs */}
      <section>
        <div className="mb-5">
          <h2 className="font-display text-xl font-semibold text-[#F4F4F5]">
            2. Choisissez votre pack
          </h2>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Prix fixes, sans frais cachés. Cliquez pour passer au formulaire de commande.
          </p>
        </div>

        <div className="grid md:grid-cols-3 border border-[#24242F] rounded-xl overflow-hidden divide-y md:divide-y-0 md:divide-x divide-[#24242F] bg-[#121218]">
          {CONFIG.prix.map((pack) => (
            <div
              key={pack.nom}
              className={`p-6 lg:p-7 flex flex-col justify-between gap-6 relative min-w-0 transition-colors hover:bg-[#161620] ${
                pack.populaire ? 'bg-[#181822]' : ''
              }`}
            >
              {pack.populaire && (
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-violet-500" />
              )}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">{pack.nom}</h3>
                  {pack.populaire && (
                    <span className="text-xs font-medium text-amber-300 shrink-0">Populaire</span>
                  )}
                </div>
                <p className="mt-4 font-display text-4xl font-bold text-[#F4F4F5] tracking-[-0.03em] tabular-nums">
                  {pack.prix}
                  <span className="text-xl font-medium text-[#71717A] ml-0.5">$</span>
                </p>
                <p className="mt-2 text-xs text-[#A1A1AA]">
                  {pack.reseaux} · {pack.duree} · {pack.visuels}
                </p>
                <p className="mt-4 text-sm text-[#D4D4D8] leading-relaxed">{pack.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => selectPack(pack.nom)}
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  pack.populaire
                    ? 'bg-violet-600 hover:bg-violet-500 text-white'
                    : 'bg-[#20202C] hover:bg-[#2A2A39] text-[#F4F4F5]'
                }`}
              >
                Choisir {pack.nom}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Step 3: Brief in Chat */}
      <section className="pt-7 border-t border-[#24242F] flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#F4F4F5]">
            3. Parlez-nous de votre business
          </h2>
          <p className="mt-1.5 text-sm text-[#A1A1AA] max-w-xl leading-relaxed">
            Vous pouvez aussi tout nous envoyer directement dans le chat : produit ou service, prix
            de vente, ville cible, photos et lien WhatsApp ou page sociale.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('chat')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#181820] border border-[#2A2A36] hover:border-violet-500/60 text-[#F4F4F5] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Envoyer mon brief dans le chat
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
};
