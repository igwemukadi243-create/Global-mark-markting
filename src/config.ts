import type { NetworkName, ObjectiveType, OrderStatus, PackName, PaymentMethod } from './types';

export interface ServiceConfig {
  nom: NetworkName;
  shortLabel: string;
  desc: string;
  idealFor: string;
  format: string;
  accentHex: string;
}

export interface PricingPack {
  nom: PackName;
  prix: number;
  reseaux: string;
  maxReseaux: number;
  duree: string;
  visuels: string;
  desc: string;
  populaire?: boolean;
}

export interface PaymentConfig {
  nom: PaymentMethod;
  num: string;
  titulaire: string;
}

export const CONFIG = {
  brandName: 'Global Mark',
  parentCompany: 'Mukadev',
  location: 'Kinshasa, RDC',
  whatsapp: '243992014344',
  adminEmail: 'igwemukadi243@gmail.com',

  services: [
    {
      nom: 'Facebook Ads',
      shortLabel: 'Facebook',
      desc: 'Touche un large public local à Kinshasa et partout en RDC. Idéal pour vendre rapidement via WhatsApp et Messenger.',
      idealFor: 'Boutiques, immobilier, écoles, services locaux',
      format: 'Fil d’actualité, Stories et Reels',
      accentHex: '#3B82F6',
    },
    {
      nom: 'Instagram Ads',
      shortLabel: 'Instagram',
      desc: 'Mets en valeur tes produits visuels : mode, beauté, cosmétiques, restaurants et marques lifestyle.',
      idealFor: 'Mode, cosmétiques, restauration, marques',
      format: 'Posts carrousel, Reels et Stories',
      accentHex: '#EC4899',
    },
    {
      nom: 'TikTok Ads',
      shortLabel: 'TikTok',
      desc: 'Génère un fort volume de vues chez les 18–35 ans. Parfait pour clips, lancements produits et notoriété rapide.',
      idealFor: 'Artistes, créateurs, produits tendance',
      format: 'Vidéos verticales plein écran',
      accentHex: '#06B6D4',
    },
    {
      nom: 'YouTube Ads',
      shortLabel: 'YouTube',
      desc: 'Renforce la crédibilité de ton entreprise ou promeus tes clips vidéo devant une audience attentive.',
      idealFor: 'Entreprises, églises, formations, clips musicaux',
      format: 'Pré-roll vidéo et bannières',
      accentHex: '#EF4444',
    },
  ] as ServiceConfig[],

  prix: [
    {
      nom: 'Starter',
      prix: 30,
      reseaux: '1 réseau',
      maxReseaux: 1,
      duree: '3 jours',
      visuels: '1 affiche incluse',
      desc: 'Pour tester ta première campagne et recevoir des premiers messages clients.',
    },
    {
      nom: 'Business',
      prix: 60,
      reseaux: '2 réseaux',
      maxReseaux: 2,
      duree: '7 jours',
      visuels: '2 affiches ou 1 vidéo courte',
      desc: 'Le pack le plus choisi pour vendre chaque semaine et convertir sur WhatsApp.',
      populaire: true,
    },
    {
      nom: 'Pro',
      prix: 120,
      reseaux: '4 réseaux',
      maxReseaux: 4,
      duree: '14 jours',
      visuels: 'Visuels + vidéo + rapport complet',
      desc: 'Couverture maximale sur Facebook, Instagram, TikTok et YouTube avec suivi prioritaire.',
    },
  ] as PricingPack[],

  paiement: [
    { nom: 'Orange Money', num: '+243 890 503 737', titulaire: 'Global Mark / Mukadev' },
    { nom: 'Airtel Money', num: '+243 890 503 737', titulaire: 'Global Mark / Mukadev' },
    { nom: 'M-Pesa', num: '+243 890 503 737', titulaire: 'Global Mark / Mukadev' },
  ] as PaymentConfig[],

  objectives: [
    'Vendre',
    'Être connu',
    'Gagner des abonnés',
    'Remplir des inscriptions',
  ] as ObjectiveType[],

  orderStages: [
    'En attente',
    'Paiement vérifié',
    'En cours',
    'Publiée',
  ] as OrderStatus[],

  clientQuickChips: [
    'Quels sont les prix ?',
    'Combien de temps avant le lancement ?',
    'Vous créez le visuel et le texte ?',
    'Comment se passe le paiement Mobile Money ?',
  ],

  adminQuickReplies: [
    'Brief bien reçu. Pouvez-vous me confirmer votre prix de vente final et vos photos produit ?',
    'Paiement vérifié. Nous commençons la création de votre visuel publicitaire maintenant.',
    'Votre visuel est prêt pour validation. Dites-nous si tout vous convient avant le lancement.',
    'Votre campagne publicitaire est maintenant publiée et en cours de diffusion.',
  ],

  results: [
    {
      metric: '+40 clients',
      summary: 'Boutique de vêtements à Kinshasa — Pub Facebook 7 jours (Pack Business 60$)',
      outcome: 'Vente directe WhatsApp',
    },
    {
      metric: '+12K vues',
      summary: 'Artiste indépendant — Clip TikTok 3 jours (Pack Starter 30$)',
      outcome: 'Visibilité & découvrabilité',
    },
    {
      metric: '+850 abonnés',
      summary: 'Restaurant urbain — Campagne Instagram 14 jours (Pack Pro 120$)',
      outcome: 'Croissance de communauté',
    },
  ],

  testimonials: [
    {
      quote: 'Ma boutique a reçu 40 clients en une semaine. Je ne savais pas configurer une publicité, ils ont géré le visuel et le ciblage du début à la fin.',
      author: 'Grâce M.',
      role: 'Fondatrice, Boutique mode',
      city: 'Kinshasa',
    },
    {
      quote: 'Tout s’est fait dans l’application sans rendez-vous. J’ai envoyé mon titre, mes liens et mon budget dans le chat, et la pub était en ligne le lendemain.',
      author: 'David K.',
      role: 'Artiste & créateur',
      city: 'Kinshasa',
    },
    {
      quote: 'Avec le pack à 60$, j’ai eu des demandes WhatsApp tous les jours. Pouvoir envoyer mes prix et suivre ma commande en direct rassure vraiment.',
      author: 'Sarah L.',
      role: 'Gérante, Cosmétiques',
      city: 'Lubumbashi',
    },
  ],

  faqs: [
    {
      q: 'Je dois venir vous voir face à face ?',
      a: 'Non. Tout se passe en ligne dans votre espace privé : envoi de vos informations, prix, photos, paiement Mobile Money et suivi de la campagne.',
    },
    {
      q: 'Comment fonctionne le paiement ?',
      a: 'Vous payez par Orange Money, Airtel Money ou M-Pesa, puis vous saisissez votre code de transaction dans le formulaire de commande pour vérification.',
    },
    {
      q: 'Quand ma publicité commence-t-elle ?',
      a: 'Après vérification de votre paiement, la campagne démarre sous 24h maximum. Vous suivez chaque étape dans Mes commandes.',
    },
    {
      q: 'Et si je n’ai pas de logo ni d’affiche prête ?',
      a: 'Nous créons le visuel et le texte publicitaire pour vous. Envoyez-nous simplement ce que vous vendez, votre prix et quelques photos si vous en avez.',
    },
    {
      q: 'Puis-je être remboursé si je change d’avis ?',
      a: 'Oui, tant que la publicité n’a pas encore été lancée. Une fois diffusée, nous ajustons le ciblage ou le visuel si besoin, mais le remboursement intégral n’est plus possible.',
    },
  ],
} as const;
