import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { CONFIG } from '../config';
import { createOrderWithMessage } from '../lib/firestoreApi';
import type {
  AppView,
  CatalogSettings,
  NetworkName,
  ObjectiveType,
  OrderDraft,
  PackName,
  PaymentMethod,
  UserProfile,
} from '../types';
import { SelectMenu, type SelectOption } from './SelectMenu';

interface OrderFormProps {
  profile: UserProfile;
  draft: OrderDraft;
  catalog: CatalogSettings;
  onClearDraft: () => void;
  onNavigate: (view: AppView) => void;
}

export const OrderForm: React.FC<OrderFormProps> = ({
  profile,
  draft,
  catalog,
  onClearDraft,
  onNavigate,
}) => {
  const [pack, setPack] = useState<PackName>(draft.pack || 'Business');
  const [nets, setNets] = useState<NetworkName[]>(
    draft.nets.length ? draft.nets : ['Facebook Ads']
  );
  const [biz, setBiz] = useState(profile.biz || '');
  const [prod, setProd] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [city, setCity] = useState('Kinshasa');
  const [obj, setObj] = useState<ObjectiveType>('Vendre');
  const [link, setLink] = useState(profile.whatsapp || '');
  const [note, setNote] = useState('');
  const [pay, setPay] = useState<PaymentMethod>('Orange Money');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedNum, setCopiedNum] = useState(false);

  const selectedPack = catalog.prix.find((p) => p.nom === pack) || catalog.prix[1] || catalog.prix[0];
  const selectedPay = catalog.paiement.find((p) => p.nom === pay) || catalog.paiement[0];

  const packOptions: SelectOption<PackName>[] = useMemo(
    () =>
      catalog.prix.map((p) => ({
        value: p.nom,
        label: `Pack ${p.nom}`,
        meta: `${p.prix}$`,
        description: `${p.reseaux} · ${p.duree} · ${p.visuels}`,
      })),
    [catalog.prix]
  );

  const objectiveOptions: SelectOption<ObjectiveType>[] = useMemo(
    () =>
      CONFIG.objectives.map((o) => ({
        value: o,
        label: o,
      })),
    []
  );

  const paymentOptions: SelectOption<PaymentMethod>[] = useMemo(
    () =>
      catalog.paiement.map((m) => ({
        value: m.nom,
        label: m.nom,
        description: m.num,
      })),
    [catalog.paiement]
  );

  const toggleNet = (name: NetworkName) => {
    setNets((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(selectedPay.num.replace(/\s+/g, ''));
      setCopiedNum(true);
      setTimeout(() => setCopiedNum(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!nets.length) {
      setError('Choisissez au moins un réseau publicitaire.');
      return;
    }
    if (nets.length > selectedPack.maxReseaux) {
      setError(
        `Le pack ${selectedPack.nom} inclut ${selectedPack.reseaux} maximum. Retirez un réseau ou choisissez un pack supérieur.`
      );
      return;
    }
    if (!biz.trim() || !prod.trim() || !city.trim()) {
      setError('Remplissez le nom de l’entreprise, le produit/service et la ville cible.');
      return;
    }
    if (code.trim().length < 4) {
      setError('Saisissez le code de transaction reçu par SMS après votre paiement.');
      return;
    }

    setSubmitting(true);
    try {
      await createOrderWithMessage({
        profile,
        pack: selectedPack.nom,
        prix: selectedPack.prix,
        nets,
        biz,
        prod,
        productPrice,
        city,
        obj,
        link,
        note,
        pay,
        code,
      });
      onClearDraft();
      onNavigate('commandes');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible d’envoyer la commande. Réessayez dans quelques instants.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500 transition-colors';

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl mx-auto">
      <div className="mb-8 pb-6 border-b border-[#24242F]">
        <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-[-0.02em] text-[#F4F4F5]">
          Nouvelle commande
        </h1>
        <p className="mt-1.5 text-sm text-[#A1A1AA]">
          Complétez les informations de votre campagne, effectuez le paiement Mobile Money puis
          validez avec votre code de transaction.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7 space-y-10 min-w-0">
          {/* Step 1 */}
          <section className="space-y-5 pb-8 border-b border-[#24242F]">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F5]">
              1. Pack et réseaux
            </h2>

            <div>
              <label htmlFor="order-pack" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Pack choisi
              </label>
              <SelectMenu
                id="order-pack"
                value={pack}
                options={packOptions}
                onChange={setPack}
              />
            </div>

            <div>
              <p className="text-xs font-medium text-[#A1A1AA] mb-2">
                Réseaux ({nets.length}/{selectedPack.maxReseaux} autorisés pour {selectedPack.nom})
              </p>
              <div className="flex flex-wrap gap-2">
                {catalog.services.map((s) => {
                  const active = nets.includes(s.nom);
                  return (
                    <button
                      key={s.nom}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleNet(s.nom)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-violet-600/20 border-violet-500 text-white'
                          : 'bg-[#121218] border-[#24242F] text-[#A1A1AA] hover:text-white hover:border-[#3F3F46]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-[#A78BFA] animate-badge-pop" />}
                      {s.nom}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Step 2 */}
          <section className="space-y-4 pb-8 border-b border-[#24242F]">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F5]">
              2. Votre business
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor="order-biz" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Entreprise / marque *
                </label>
                <input
                  id="order-biz"
                  type="text"
                  value={biz}
                  maxLength={140}
                  onChange={(e) => setBiz(e.target.value)}
                  placeholder="Ex: Ma Boutique Kinshasa"
                  className={inputClass}
                  required
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="order-prod-price" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Prix de votre produit / service
                </label>
                <input
                  id="order-prod-price"
                  type="text"
                  value={productPrice}
                  maxLength={80}
                  onChange={(e) => setProductPrice(e.target.value)}
                  placeholder="Ex: 25$ / 70 000 FC"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="order-prod" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Produit ou service à promouvoir *
              </label>
              <input
                id="order-prod"
                type="text"
                value={prod}
                maxLength={240}
                onChange={(e) => setProd(e.target.value)}
                placeholder="Ex: robes en pagne, mixtape, cours d’anglais, smartphones"
                className={inputClass}
                required
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor="order-city" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Ville / public visé *
                </label>
                <input
                  id="order-city"
                  type="text"
                  value={city}
                  maxLength={180}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ex: Kinshasa, femmes 20–35 ans"
                  className={inputClass}
                  required
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="order-obj" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                  Objectif
                </label>
                <SelectMenu
                  id="order-obj"
                  value={obj}
                  options={objectiveOptions}
                  onChange={setObj}
                />
              </div>
            </div>

            <div>
              <label htmlFor="order-link" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Lien (page, WhatsApp, site) — optionnel
              </label>
              <input
                id="order-link"
                type="text"
                value={link}
                maxLength={400}
                onChange={(e) => setLink(e.target.value)}
                placeholder="Ex: +243... ou https://..."
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="order-note" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Autres infos — optionnel
              </label>
              <textarea
                id="order-note"
                value={note}
                maxLength={1500}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Promo en cours, couleurs souhaitées, message à mettre sur l’affiche... Vous pourrez envoyer vos photos dans le chat."
                className={inputClass}
              />
            </div>
          </section>

          {/* Step 3 */}
          <section className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F5]">
              3. Validation du paiement
            </h2>

            <div>
              <label htmlFor="order-pay" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Mode de paiement
              </label>
              <SelectMenu
                id="order-pay"
                value={pay}
                options={paymentOptions}
                onChange={setPay}
              />
            </div>

            <div>
              <label htmlFor="order-code" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Code de la transaction *
              </label>
              <input
                id="order-code"
                type="text"
                value={code}
                maxLength={80}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Code reçu par SMS après votre paiement"
                className={`${inputClass} font-mono`}
                required
              />
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs text-rose-200 bg-rose-950/60 border border-rose-800/60 rounded-lg px-4 py-3 animate-fade-in"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="lg:hidden w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Envoi...' : `Envoyer ma commande (${selectedPack.prix}$)`}
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        </div>

        {/* Sticky summary panel */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-[#121218] border border-[#24242F] rounded-xl p-6 space-y-6 min-w-0">
          <div>
            <p className="text-xs font-medium text-[#71717A]">Récapitulatif</p>
            <div className="mt-3 flex items-baseline justify-between gap-4">
              <h3 className="font-display text-xl font-bold text-[#F4F4F5] truncate">
                Pack {selectedPack.nom}
              </h3>
              <p className="font-display text-3xl font-bold text-[#F4F4F5] tabular-nums shrink-0">
                {selectedPack.prix}$
              </p>
            </div>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              {selectedPack.duree} · {selectedPack.visuels}
            </p>
          </div>

          <div className="border-t border-[#24242F] pt-5 space-y-2.5 text-xs">
            <div className="flex justify-between gap-4">
              <span className="text-[#71717A] shrink-0">Réseaux</span>
              <span className="text-[#F4F4F5] text-right truncate">
                {nets.length ? nets.join(', ') : 'Aucun'}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#71717A] shrink-0">Objectif</span>
              <span className="text-[#F4F4F5] text-right">{obj}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#71717A] shrink-0">Ville / cible</span>
              <span className="text-[#F4F4F5] text-right truncate">{city || '—'}</span>
            </div>
          </div>

          <div className="border-t border-[#24242F] pt-5 space-y-3">
            <p className="text-xs font-medium text-[#F4F4F5]">Instructions {selectedPay.nom}</p>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Envoyez <span className="font-mono text-[#F4F4F5]">{selectedPack.prix}$</span> au
              numéro ci-dessous ({selectedPay.titulaire}), puis saisissez le code reçu par SMS.
            </p>
            <div className="flex items-center justify-between gap-2 bg-[#0B0B0F] border border-[#24242F] rounded-lg px-3.5 py-2.5">
              <span className="font-mono text-sm text-[#F4F4F5] tabular-nums truncate">
                {selectedPay.num}
              </span>
              <button
                type="button"
                onClick={handleCopyNumber}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#A78BFA] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedNum ? (
                  <Check className="w-3.5 h-3.5 animate-badge-pop text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedNum ? 'Copié' : 'Copier'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="hidden lg:inline-flex w-full items-center justify-center gap-2 py-3.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Envoi en cours...' : `Envoyer ma commande (${selectedPack.prix}$)`}
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </form>
  );
};
