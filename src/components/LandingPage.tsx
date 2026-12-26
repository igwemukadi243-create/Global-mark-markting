import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  ChevronDown,
  GraduationCap,
  Menu,
  MessageCircle,
  Mic2,
  ShoppingBag,
  X,
} from 'lucide-react';
import { CONFIG } from '../config';
import type { AppView, CatalogSettings } from '../types';
import { BrandMark } from './BrandMark';
import { PWAInstallButton } from './PWAInstallButton';
import { AnimatedCounter, GM_EASE, ScrollReveal } from './motion/MotionPrimitives';

interface LandingPageProps {
  isAuthenticated: boolean;
  catalog: CatalogSettings;
  onNavigate: (view: AppView) => void;
  onPickPack: (packName: 'Starter' | 'Business' | 'Pro') => void;
}

const AUDIENCES = [
  {
    index: '01',
    title: 'Boutique & Vendeur',
    desc: 'Habits, nourriture, téléphones, cosmétiques : nous amenons des acheteurs qualifiés vers votre WhatsApp.',
    goal: 'Vendre',
    Icon: ShoppingBag,
  },
  {
    index: '02',
    title: 'Artiste & Créateur',
    desc: 'Musique, clip ou contenu : augmentez vos vues et faites grandir votre communauté sur les bons réseaux.',
    goal: 'Être connu',
    Icon: Mic2,
  },
  {
    index: '03',
    title: 'Entreprise & Startup',
    desc: 'Attirez des clients sérieux avec des annonces claires, ciblées et une image professionnelle.',
    goal: 'Grandir',
    Icon: Building2,
  },
  {
    index: '04',
    title: 'École, ONG & Église',
    desc: 'Inscriptions, événements ou sensibilisation dans votre ville et auprès de la bonne tranche d’âge.',
    goal: 'Remplir',
    Icon: GraduationCap,
  },
];

const NAV_LINKS = [
  { href: '#services', label: 'Services' },
  { href: '#comment', label: 'Méthode' },
  { href: '#prix', label: 'Prix' },
  { href: '#avis', label: 'Avis' },
  { href: '#faq', label: 'FAQ' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  isAuthenticated,
  catalog,
  onNavigate,
  onPickPack,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [scrolled, setScrolled] = useState(false);

  const primaryLabel = isAuthenticated ? 'Mon espace' : 'Créer un compte';
  const primaryTarget: AppView = isAuthenticated ? 'app' : 'auth';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = cleanUrl;
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = cleanUrl;
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-[#F4F4F5] overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-violet-600 focus:text-white focus:text-sm"
      >
        Aller au contenu principal
      </a>

      {/* Modernized Header — Strict 3-zone contract */}
      <header
        className={`sticky top-0 z-40 transition-colors duration-200 ${
          scrolled || menuOpen
            ? 'bg-[#0B0B0F]/94 backdrop-blur-md border-b border-[#24242F]'
            : 'bg-[#0B0B0F] border-b border-transparent'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-5">
          <BrandMark
            variant="header"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          />

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#121218]/90 border border-[#24242F]"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="px-3.5 py-1.5 rounded-lg text-sm text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1C1C26] transition-colors whitespace-nowrap shrink-0"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(primaryTarget)}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F4F4F5] hover:bg-white text-[#0B0B0F] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {primaryLabel}
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={menuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#24242F] bg-[#121218] text-[#F4F4F5] cursor-pointer"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Smooth Overlay Mobile Menu */}
      <AnimatePresence>
        {menuOpen && (
          <div className="md:hidden fixed inset-0 top-16 z-30">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
              onClick={() => setMenuOpen(false)}
            />
            <motion.nav
              aria-label="Menu mobile"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: GM_EASE }}
              className="relative bg-[#121218] border-b border-[#24242F] px-5 pt-3 pb-6 flex flex-col shadow-2xl"
            >
              {NAV_LINKS.map((item, idx) => (
                <motion.a
                  key={item.href}
                  href={item.href}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: idx * 0.03, ease: GM_EASE }}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between py-3.5 text-[15px] font-medium text-[#E4E4E7] hover:text-white border-b border-[#24242F]/70"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#71717A]" />
                </motion.a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate(primaryTarget);
                }}
                className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold cursor-pointer"
              >
                {primaryLabel}
                <ArrowRight className="w-4 h-4" />
              </button>
              <PWAInstallButton
                variant="outline"
                label="Télécharger l’application"
                onBeforeOpen={() => setMenuOpen(false)}
                className="mt-2.5 w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#181820] border border-[#2A2A36] hover:border-violet-500/60 text-[#F4F4F5] text-sm font-medium cursor-pointer"
              />
            </motion.nav>
          </div>
        )}
      </AnimatePresence>

      <main id="main-content" className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Hero — Balanced editorial split */}
        <section className="pt-12 pb-16 sm:pt-16 sm:pb-20 lg:pt-24 lg:pb-24 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-7 flex flex-col justify-center animate-fade-up min-w-0">
            <p className="text-xs font-medium tracking-wide text-[#A1A1AA] mb-5">
              Agence marketing digital Kinshasa · Publicité RDC · Par {CONFIG.parentCompany}
            </p>
            <h1
              className="font-display font-bold tracking-[-0.03em] text-[#F4F4F5] leading-[1.04] text-balance"
              style={{ fontSize: 'clamp(2.25rem, 4.8vw, 4rem)' }}
            >
              Agence de publicité digitale à Kinshasa et en RDC.
            </h1>
            <p className="mt-6 text-[15px] sm:text-base lg:text-[17px] text-[#A1A1AA] leading-[1.65] max-w-[54ch]">
              Envoyez vos produits, vos prix, votre ville et vos photos dans notre chat privé. Nous assurons la gestion de vos campagnes publicitaires sur les réseaux sociaux (Facebook Ads, Instagram Ads, TikTok Ads et YouTube Ads) pour vous permettre de sponsoriser facilement une publication en République démocratique du Congo.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5 sm:gap-4">
              <button
                type="button"
                onClick={() => onNavigate(primaryTarget)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Lancer ma publicité
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <PWAInstallButton
                variant="outline"
                label="Télécharger l’application"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#121218] border border-[#24242F] hover:border-violet-500/60 hover:bg-[#181822] text-[#F4F4F5] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              />
            </div>

            <div className="mt-4">
              <a
                href="#comment"
                className="inline-flex items-center text-sm font-medium text-[#D4D4D8] hover:text-white transition-colors whitespace-nowrap border-b border-[#3F3F46] hover:border-white pb-0.5"
              >
                Voir comment ça marche
              </a>
            </div>

            <p className="mt-8 text-xs text-[#71717A]">
              4.9/5 · Réponse en moins de 24h · Paiement Mobile Money tracé
            </p>
          </div>

          <div className="lg:col-span-5 animate-fade-up delay-1 min-w-0">
            <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#24242F] flex items-center justify-between text-xs gap-3">
                <span className="text-[#A1A1AA] font-medium truncate">Dossier campagne</span>
                <span className="font-mono tabular-nums text-[#D4D4D8] shrink-0">GM-482910</span>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div>
                  <p className="text-[11px] font-medium text-[#71717A] mb-1.5">
                    Message client · Chat privé
                  </p>
                  <p className="text-sm text-[#E4E4E7] leading-relaxed">
                    « Je vends des robes en pagne à 25$ à Kinshasa. Objectif : commandes directes
                    sur WhatsApp. »
                  </p>
                </div>

                <div className="border-t border-[#24242F] pt-5">
                  <p className="text-[11px] font-medium text-[#A78BFA] mb-1.5">
                    Campagne préparée par Global Mark
                  </p>
                  <p className="text-sm font-semibold text-[#F4F4F5]">
                    Facebook Ads &amp; Instagram Ads — 7 jours
                  </p>
                  <p className="mt-1 text-xs text-[#A1A1AA] leading-relaxed">
                    Ciblage Kinshasa, femmes 20–38 ans · 2 visuels inclus
                  </p>
                </div>

                <div className="border-t border-[#24242F] pt-5">
                  <div className="grid grid-cols-4 gap-1.5 mb-2.5">
                    {[0, 1, 2, 3].map((stepIdx) => (
                      <motion.div
                        key={stepIdx}
                        className="h-1 rounded-full bg-violet-500 origin-left"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: 0.45,
                          delay: 0.25 + stepIdx * 0.1,
                          ease: GM_EASE,
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#D4D4D8] font-medium">Statut : Publiée</span>
                    <span className="font-mono tabular-nums text-[#A1A1AA]">&lt; 24h</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Perfectly aligned KPI Strip (hairline gap grid) */}
        <ScrollReveal>
          <section className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[#24242F] border border-[#24242F] rounded-xl overflow-hidden">
            {[
              { value: 50, suffix: '+', label: 'Entrepreneurs accompagnés' },
              { value: 120, suffix: '+', label: 'Publicités lancées' },
              { value: 500, suffix: 'K+', label: 'Personnes touchées' },
              { value: 24, suffix: 'h', label: 'Délai moyen de démarrage' },
            ].map((stat) => (
              <div key={stat.label} className="bg-[#0E0E14] px-5 py-7 sm:px-7 sm:py-8 min-w-0">
                <p className="font-display font-bold text-3xl lg:text-[40px] text-[#F4F4F5] tabular-nums tracking-[-0.03em] leading-none">
                  <AnimatedCounter value={stat.value} suffix={stat.suffix} formatLocale={false} />
                </p>
                <p className="mt-2 text-xs text-[#A1A1AA] leading-snug">{stat.label}</p>
              </div>
            ))}
          </section>
        </ScrollReveal>

        {/* Audiences */}
        <section className="py-20 lg:py-24">
          <ScrollReveal className="grid lg:grid-cols-12 gap-5 lg:gap-8 items-end mb-12">
            <div className="lg:col-span-7">
              <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#F4F4F5] text-balance leading-tight">
                Conçu pour votre activité, quel que soit votre niveau
              </h2>
            </div>
            <p className="lg:col-span-5 text-sm text-[#A1A1AA] leading-relaxed">
              Vous n’avez pas besoin de maîtriser la régie publicitaire. Vous envoyez vos
              informations, nous exécutons la campagne.
            </p>
          </ScrollReveal>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10">
            {AUDIENCES.map(({ index, title, desc, goal, Icon }, idx) => (
              <ScrollReveal
                key={title}
                delay={idx * 0.06}
                className="border-t border-[#24242F] pt-6 flex flex-col justify-between gap-6 min-w-0 group"
              >
                <div>
                  <div className="flex items-center justify-between text-[#71717A]">
                    <span className="font-mono text-xs tabular-nums">{index}</span>
                    <Icon
                      className="w-4 h-4 text-[#A1A1AA] transition-transform duration-200 group-hover:scale-110 group-hover:text-[#A78BFA]"
                      strokeWidth={1.6}
                    />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-[#F4F4F5]">
                    {title}
                  </h3>
                  <p className="mt-2.5 text-sm text-[#A1A1AA] leading-relaxed">{desc}</p>
                </div>
                <p className="text-xs font-medium text-[#A78BFA]">Objectif : {goal}</p>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* Problem / Solution comparison ledger */}
        <ScrollReveal>
          <section className="py-2">
          <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#24242F]">
            <div className="p-7 sm:p-9 lg:p-12 min-w-0">
              <p className="text-xs font-medium text-[#71717A] mb-3">Avant</p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F4F5]">
                Vous connaissez ce blocage ?
              </h2>
              <ul className="mt-7 space-y-4 text-sm text-[#A1A1AA] leading-relaxed">
                {[
                  'Vous publiez régulièrement mais presque personne ne voit vos offres.',
                  'Vous payez des boosts sans recevoir de messages d’acheteurs sérieux.',
                  'Vous manquez de temps pour préparer les affiches, textes et vidéos.',
                  'Vous ne savez pas comment cibler exactement votre ville et votre public.',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3">
                    <X className="w-4 h-4 text-rose-400/90 shrink-0 mt-0.5" strokeWidth={2} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-7 sm:p-9 lg:p-12 flex flex-col justify-between gap-8 bg-[#15151E] min-w-0">
              <div>
                <p className="text-xs font-medium text-[#A78BFA] mb-3">Avec Global Mark</p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F4F5]">
                  Une méthode claire, du brief au lancement
                </h2>
                <ul className="mt-7 space-y-4 text-sm text-[#E4E4E7] leading-relaxed">
                  {[
                    'Ciblage précis par ville, tranche d’âge et centres d’intérêt.',
                    'Création de l’affiche ou de la vidéo courte et du texte qui convertit.',
                    'Lancement, suivi des 4 étapes et rapport clair dans votre espace.',
                    'Chat privé direct avec l’équipe pour ajuster prix et visuels.',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-3">
                      <Check
                        className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                        strokeWidth={2.2}
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onNavigate(primaryTarget)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  Passer à l’action
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
          </section>
        </ScrollReveal>

        {/* Services — Ruled index list (zero negative horizontal margins) */}
        <section id="services" className="py-20 lg:py-24 scroll-mt-20">
          <ScrollReveal className="grid lg:grid-cols-12 gap-5 lg:gap-8 items-end mb-10">
            <div className="lg:col-span-7">
              <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#F4F4F5]">
                Nos services de publicité sur les réseaux sociaux
              </h2>
            </div>
            <p className="lg:col-span-5 text-sm text-[#A1A1AA] leading-relaxed">
              Gestion des campagnes publicitaires en RDC : publicité Facebook RDC, publicité
              Instagram Kinshasa, TikTok Ads et YouTube Ads selon votre objectif.
            </p>
          </ScrollReveal>

          <ScrollReveal className="divide-y divide-[#24242F] border-y border-[#24242F]">
            {catalog.services.map((service, idx) => (
              <div
                key={service.nom}
                className="group py-6 sm:py-7 px-3 sm:px-4 grid md:grid-cols-12 gap-4 md:gap-6 items-start md:items-center transition-colors hover:bg-[#121218]"
              >
                <div className="md:col-span-4 flex items-center gap-3.5 min-w-0">
                  <span className="font-mono text-xs text-[#71717A] tabular-nums w-5 shrink-0">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: service.accentHex }}
                        aria-hidden="true"
                      />
                      <h3 className="font-display text-xl lg:text-[22px] font-semibold text-[#F4F4F5] tracking-tight truncate">
                        {service.nom}
                      </h3>
                    </div>
                    <p className="text-xs text-[#71717A] mt-0.5 pl-[18px] truncate">
                      {service.format}
                    </p>
                  </div>
                </div>

                <div className="md:col-span-6 pl-8 md:pl-0 min-w-0">
                  <p className="text-sm text-[#D4D4D8] leading-relaxed">{service.desc}</p>
                  <p className="mt-1.5 text-xs text-[#71717A]">Idéal pour : {service.idealFor}</p>
                </div>

                <div className="md:col-span-2 pl-8 md:pl-0 flex md:justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate(primaryTarget)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4D4D8] group-hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Commander
                    <ArrowUpRight className="w-4 h-4 text-[#71717A] group-hover:text-[#A78BFA] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </div>
              </div>
            ))}
          </ScrollReveal>
        </section>

        {/* 4 Steps Method */}
        <section id="comment" className="py-16 lg:py-20 scroll-mt-20">
          <ScrollReveal>
            <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#F4F4F5] mb-12">
              Comment sponsoriser une publication en 4 étapes
            </h2>
          </ScrollReveal>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-6">
            {[
              {
                num: '01',
                title: 'Créez votre compte',
                desc: 'Connexion rapide en un clic avec Google. Aucun rendez-vous physique requis.',
              },
              {
                num: '02',
                title: 'Envoyez votre brief',
                desc: 'Dans le formulaire ou le chat : produit, prix, ville cible, objectif, lien et photos.',
              },
              {
                num: '03',
                title: 'Payez par Mobile Money',
                desc: 'Orange Money, Airtel Money ou M-Pesa. Indiquez simplement votre code de transaction.',
              },
              {
                num: '04',
                title: 'Suivez le lancement',
                desc: 'En attente, Paiement vérifié, En cours, Publiée — tout est visible en temps réel.',
              },
            ].map((step, idx) => (
              <ScrollReveal key={step.num} delay={idx * 0.07} className="relative pt-7 min-w-0">
                <div className="absolute top-0 left-0 right-0 h-px bg-[#24242F]" />
                <motion.div
                  className="absolute top-0 left-0 w-10 h-px bg-violet-500 origin-left"
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={{ duration: 0.45, delay: 0.1 + idx * 0.08, ease: GM_EASE }}
                />
                <span className="font-mono text-xs text-[#A78BFA] tabular-nums">{step.num}</span>
                <h3 className="mt-3 font-display text-lg font-semibold text-[#F4F4F5]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-[#A1A1AA] leading-relaxed">{step.desc}</p>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* Results */}
        <section className="py-16 lg:py-20 border-t border-[#24242F]">
          <ScrollReveal>
            <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#F4F4F5] mb-10">
              Exemples de résultats obtenus
            </h2>
          </ScrollReveal>

          <div className="grid md:grid-cols-3 gap-8 lg:gap-10">
            {CONFIG.results.map((item, idx) => (
              <ScrollReveal
                key={item.metric}
                delay={idx * 0.07}
                className="border-b border-[#24242F] pb-7 flex flex-col justify-between gap-5 min-w-0"
              >
                <div>
                  <p className="font-display text-4xl lg:text-[44px] font-bold text-[#F4F4F5] tracking-[-0.03em] tabular-nums">
                    {item.metric}
                  </p>
                  <p className="mt-3 text-sm text-[#D4D4D8] leading-relaxed">{item.summary}</p>
                </div>
                <p className="text-xs font-medium text-[#A78BFA]">{item.outcome}</p>
              </ScrollReveal>
            ))}
          </div>
          <p className="mt-6 text-xs text-[#71717A] max-w-2xl leading-relaxed">
            Les résultats varient selon le produit, le prix et le marché. Nous garantissons la
            préparation et l’exécution complète de la campagne achetée.
          </p>
        </section>

        {/* Pricing */}
        <section id="prix" className="py-20 lg:py-24 scroll-mt-20">
          <ScrollReveal className="max-w-2xl mb-12">
            <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#F4F4F5]">
              Prix fixes, sans surprise
            </h2>
            <p className="mt-3 text-sm lg:text-base text-[#A1A1AA] leading-relaxed">
              Vous savez exactement ce que vous payez et ce que vous recevez avant le lancement.
            </p>
          </ScrollReveal>

          <ScrollReveal className="grid md:grid-cols-3 border border-[#24242F] rounded-xl overflow-hidden divide-y md:divide-y-0 md:divide-x divide-[#24242F] bg-[#121218]">
            {catalog.prix.map((pack) => (
              <div
                key={pack.nom}
                className={`p-7 lg:p-8 flex flex-col justify-between gap-8 relative min-w-0 transition-colors hover:bg-[#161620] ${
                  pack.populaire ? 'bg-[#181822]' : ''
                }`}
              >
                {pack.populaire && (
                  <div className="absolute top-0 left-0 right-0 h-[2px] bg-violet-500" />
                )}
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-xl font-semibold text-[#F4F4F5]">
                      {pack.nom}
                    </h3>
                    {pack.populaire && (
                      <span className="text-xs font-medium text-amber-300 shrink-0">
                        Le plus choisi
                      </span>
                    )}
                  </div>
                  <p className="mt-5 font-display text-5xl font-bold text-[#F4F4F5] tracking-[-0.03em] tabular-nums">
                    {pack.prix}
                    <span className="text-2xl font-medium text-[#71717A] ml-0.5">$</span>
                  </p>
                  <p className="mt-3 text-xs text-[#A1A1AA]">
                    {pack.reseaux} · {pack.duree} · {pack.visuels}
                  </p>
                  <p className="mt-5 text-sm text-[#D4D4D8] leading-relaxed">{pack.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onPickPack(pack.nom)}
                  className={`w-full py-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    pack.populaire
                      ? 'bg-violet-600 hover:bg-violet-500 text-white'
                      : 'bg-[#20202C] hover:bg-[#2A2A39] text-[#F4F4F5]'
                  }`}
                >
                  Choisir {pack.nom}
                </button>
              </div>
            ))}
          </ScrollReveal>
        </section>

        {/* Testimonials */}
        <section id="avis" className="py-16 lg:py-20 scroll-mt-20 border-t border-[#24242F]">
          <ScrollReveal>
            <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#F4F4F5] mb-12">
              Ils nous font confiance
            </h2>
          </ScrollReveal>

          <div className="grid md:grid-cols-3 gap-8 lg:gap-10">
            {CONFIG.testimonials.map((t, idx) => (
              <ScrollReveal
                key={t.author}
                delay={idx * 0.07}
                className="flex flex-col justify-between gap-6 min-w-0"
              >
                <figure className="flex flex-col justify-between gap-6 min-w-0 h-full">
                  <blockquote className="text-[15px] text-[#E4E4E7] leading-[1.7]">
                    « {t.quote} »
                  </blockquote>
                  <figcaption className="text-xs text-[#A1A1AA] pt-4 border-t border-[#24242F]">
                    <span className="font-semibold text-[#F4F4F5]">{t.author}</span> · {t.role} ·{' '}
                    {t.city}
                  </figcaption>
                </figure>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* Smooth CSS-Grid FAQ Accordion */}
        <section
          id="faq"
          className="py-20 scroll-mt-20 border-t border-[#24242F] grid lg:grid-cols-12 gap-10"
        >
          <ScrollReveal className="lg:col-span-4 space-y-3">
            <h2 className="font-display text-3xl font-bold tracking-[-0.025em] text-[#F4F4F5]">
              Questions fréquentes
            </h2>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Une question sur la sponsorisation de publication à Kinshasa ou le marketing digital
              en RDC ?
            </p>
            <a
              href={`https://wa.me/${catalog.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A78BFA] hover:text-white transition-colors"
            >
              Écrire sur WhatsApp
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </ScrollReveal>

          <ScrollReveal delay={0.06} className="lg:col-span-8 divide-y divide-[#24242F] border-y border-[#24242F]">
            {CONFIG.faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              const panelId = `faq-panel-${idx}`;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-6 text-left cursor-pointer"
                  >
                    <span className="text-[15px] font-medium text-[#F4F4F5] leading-snug">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#A1A1AA] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#F4F4F5]' : ''
                      }`}
                    />
                  </button>
                  <div id={panelId} className="faq-content" data-open={isOpen}>
                    <div className="faq-inner">
                      <p className="pb-5 text-sm text-[#A1A1AA] leading-relaxed max-w-2xl">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </ScrollReveal>
        </section>

        {/* Closing CTA */}
        <ScrollReveal>
          <section className="my-12 lg:my-16 bg-[#121218] border border-[#24242F] rounded-xl px-7 py-10 sm:px-10 sm:py-14 lg:px-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl lg:text-4xl font-bold tracking-[-0.025em] text-[#F4F4F5] text-balance leading-tight">
                Votre activité mérite d’être vue par plus de clients.
              </h2>
              <p className="mt-3 text-sm lg:text-base text-[#A1A1AA] leading-relaxed">
                Ouvrez votre espace gratuit, envoyez vos informations et prix dans le chat privé, et
                lancez votre première publicité aujourd’hui.
              </p>
            </div>
            <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate(primaryTarget)}
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Commencer maintenant
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
              <PWAInstallButton
                variant="outline"
                label="Télécharger l’application"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-[#181820] border border-[#2A2A36] hover:border-violet-500/60 hover:bg-[#1E1E29] text-[#F4F4F5] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              />
            </div>
          </section>
        </ScrollReveal>
      </main>

      {/* Multi-column footer */}
      <footer className="border-t border-[#24242F] bg-[#0B0B0F] mt-10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10 text-xs">
          <div className="col-span-2 lg:col-span-1 space-y-3">
            <BrandMark size="sm" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
            <p className="text-[#71717A] leading-relaxed max-w-xs">
              Application créée par {CONFIG.parentCompany} — {CONFIG.location}.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="font-medium text-[#F4F4F5]">Navigation</p>
            <div className="flex flex-col gap-2 text-[#A1A1AA]">
              {NAV_LINKS.map((l) => (
                <a key={l.href} href={l.href} className="hover:text-white transition-colors w-fit">
                  {l.label}
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="font-medium text-[#F4F4F5]">Réseaux couverts</p>
            <div className="flex flex-col gap-2 text-[#A1A1AA]">
              {catalog.services.map((s) => (
                <span key={s.nom}>{s.nom}</span>
              ))}
            </div>
          </div>

          <div className="col-span-2 lg:col-span-1 space-y-2.5">
            <p className="font-medium text-[#F4F4F5]">Informations</p>
            <div className="flex flex-col gap-2 text-[#A1A1AA]">
              <button
                type="button"
                onClick={() => onNavigate('legal')}
                className="hover:text-white transition-colors text-left cursor-pointer w-fit"
              >
                Conditions, confidentialité &amp; remboursement
              </button>
              <a
                href={`https://wa.me/${catalog.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-white transition-colors w-fit"
              >
                Support WhatsApp
              </a>
              <PWAInstallButton variant="link" label="Télécharger l’application" />
            </div>
          </div>
        </div>

        <div className="border-t border-[#24242F] py-5">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#71717A] text-center sm:text-left">
            <span>Global Mark © 2026 · {CONFIG.parentCompany}</span>
            <span>Paiements tracés : Orange Money · Airtel Money · M-Pesa</span>
          </div>
        </div>
      </footer>

      <a
        href={`https://wa.me/${catalog.whatsapp}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Contacter Global Mark sur WhatsApp"
        className="fixed bottom-5 right-5 z-20 w-12 h-12 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105"
      >
        <MessageCircle className="w-5 h-5" />
      </a>
    </div>
  );
};
