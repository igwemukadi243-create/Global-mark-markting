import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { CONFIG } from '../config';
import { db } from '../lib/firebase';
import type { GeneralSettings, NovaConfig, NovaKnowledgeItem } from '../types';

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  brandName: CONFIG.brandName,
  tagline: 'Votre publicité digitale clé en main à Kinshasa et partout en RDC.',
  supportEmail: CONFIG.adminEmail,
  location: CONFIG.location,
  businessHours: 'Lun – Sam · 08h00 à 20h00 (WAT)',
  announcement: '',
  announcementActive: false,
  currency: 'USD',
};

export const DEFAULT_NOVA_CONFIG: NovaConfig = {
  enabled: true,
  mode: 'auto',
  provider: 'gemini',
  aiName: 'NOVA AI',
  mentionMukadev: true,
  personality:
    'Professionnelle, chaleureuse, concise et orientée action. Réponds en français simple et clair, adapté aux entrepreneurs de Kinshasa et de la RDC.',
  systemInstructions:
    'Tu représentes exclusivement Global Mark. Tu peux préciser sobrement que tu es propulsée par NOVA AI, une technologie de Mukadev. Ne invente JAMAIS de tarif, de délai, de code promo ou de statut de commande. Si un client demande un remboursement, dépose une réclamation, signale un problème de paiement, souhaite négocier un tarif sur mesure ou demande un conseiller humain, transfère immédiatement la conversation vers un administrateur.',
  welcomeMessage:
    'Bonjour ! Je suis NOVA AI (technologie Mukadev), l’assistant officiel de Global Mark. Comment puis-je vous aider pour votre publicité ?',
  handoffKeywords:
    'remboursement, réclamation, plainte, arnaque, humain, administrateur, responsable, urgent, erreur paiement, bloqué',
  handoffMessage:
    'Je transfère immédiatement votre demande à un administrateur Global Mark qui prendra le relais ici très rapidement.',
};

export function useGeneralSettings(): GeneralSettings {
  const [settings, setSettings] = useState<GeneralSettings>(DEFAULT_GENERAL_SETTINGS);
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'general'),
      (snap) => {
        if (!snap.exists()) {
          setSettings(DEFAULT_GENERAL_SETTINGS);
          return;
        }
        setSettings({ ...DEFAULT_GENERAL_SETTINGS, ...(snap.data() as Partial<GeneralSettings>) });
      },
      () => {
        setSettings(DEFAULT_GENERAL_SETTINGS);
      }
    );
    return unsub;
  }, []);
  return settings;
}

export function useNovaConfig(enabled: boolean): NovaConfig {
  const [config, setConfig] = useState<NovaConfig>(DEFAULT_NOVA_CONFIG);
  useEffect(() => {
    if (!enabled) return;
    const unsub = onSnapshot(
      doc(db, 'settings', 'nova'),
      (snap) => {
        if (!snap.exists()) {
          setConfig(DEFAULT_NOVA_CONFIG);
          return;
        }
        setConfig({ ...DEFAULT_NOVA_CONFIG, ...(snap.data() as Partial<NovaConfig>) });
      },
      () => {
        setConfig(DEFAULT_NOVA_CONFIG);
      }
    );
    return unsub;
  }, [enabled]);
  return config;
}

export function useNovaKnowledge(enabled: boolean, activeOnly = false): NovaKnowledgeItem[] {
  const [items, setItems] = useState<NovaKnowledgeItem[]>([]);
  useEffect(() => {
    if (!enabled) return;
    const q = activeOnly
      ? query(collection(db, 'novaKnowledge'), where('active', '==', true))
      : collection(db, 'novaKnowledge');
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as NovaKnowledgeItem);
        list.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
        setItems(list);
      },
      () => setItems([])
    );
    return unsub;
  }, [enabled, activeOnly]);
  return items;
}
