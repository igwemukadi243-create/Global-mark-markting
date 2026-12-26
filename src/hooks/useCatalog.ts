import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { CONFIG } from '../config';
import { db } from '../lib/firebase';
import type { CatalogSettings } from '../types';

export const DEFAULT_CATALOG: CatalogSettings = {
  whatsapp: CONFIG.whatsapp,
  services: CONFIG.services.map((s) => ({ ...s })),
  prix: CONFIG.prix.map((p) => ({ ...p })),
  paiement: CONFIG.paiement.map((m) => ({ ...m })),
};

export function useCatalog(): CatalogSettings {
  const [catalog, setCatalog] = useState<CatalogSettings>(DEFAULT_CATALOG);

  useEffect(() => {
    const ref = doc(db, 'settings', 'catalog');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setCatalog(DEFAULT_CATALOG);
          return;
        }
        const data = snap.data() as Partial<CatalogSettings>;
        setCatalog({
          whatsapp:
            typeof data.whatsapp === 'string' && /^[0-9]{8,20}$/.test(data.whatsapp)
              ? data.whatsapp
              : DEFAULT_CATALOG.whatsapp,
          services:
            Array.isArray(data.services) && data.services.length > 0
              ? (data.services as CatalogSettings['services'])
              : DEFAULT_CATALOG.services,
          prix:
            Array.isArray(data.prix) && data.prix.length > 0
              ? (data.prix as CatalogSettings['prix'])
              : DEFAULT_CATALOG.prix,
          paiement:
            Array.isArray(data.paiement) && data.paiement.length > 0
              ? (data.paiement as CatalogSettings['paiement'])
              : DEFAULT_CATALOG.paiement,
          updatedBy: data.updatedBy,
          updatedAt: data.updatedAt,
        });
      },
      () => {
        setCatalog(DEFAULT_CATALOG);
      }
    );
    return unsub;
  }, []);

  return catalog;
}
