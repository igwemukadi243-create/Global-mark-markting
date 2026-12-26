import React, { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { LogOut, MessageCircle, Trash2 } from 'lucide-react';
import { CONFIG } from '../config';
import { auth } from '../lib/firebase';
import { deleteUserData, updateUserProfile } from '../lib/firestoreApi';
import { clearPrivatePWACaches } from '../pwa/pwaDetector';
import type { AppView, UserProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfilePageProps {
  profile: UserProfile;
  onProfileUpdated: (next: UserProfile) => void;
  onNavigate: (view: AppView) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  onProfileUpdated,
  onNavigate,
}) => {
  const [name, setName] = useState(profile.name);
  const [biz, setBiz] = useState(profile.biz);
  const [whatsapp, setWhatsapp] = useState(profile.whatsapp);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!confirmDelete) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmDelete(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmDelete]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ text: 'Le nom complet est obligatoire.', ok: false });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await updateUserProfile(profile.uid, { name, biz, whatsapp });
      onProfileUpdated({
        ...profile,
        name: name.trim(),
        biz: biz.trim(),
        whatsapp: whatsapp.trim(),
      });
      setFeedback({ text: 'Profil mis à jour.', ok: true });
    } catch {
      setFeedback({ text: 'Impossible d’enregistrer les modifications.', ok: false });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await clearPrivatePWACaches();
    await signOut(auth);
    onNavigate('landing');
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteUserData(profile.uid);
      await signOut(auth);
      onNavigate('landing');
    } catch {
      setFeedback({ text: 'Suppression impossible pour le moment.', ok: false });
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500 transition-colors';

  return (
    <div className="max-w-3xl mx-auto divide-y divide-[#24242F]">
      {/* Header identity */}
      <div className="pb-8 flex items-center gap-4">
        {profile.photoURL ? (
          <img
            src={profile.photoURL}
            alt={profile.name}
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-full object-cover shrink-0 ring-1 ring-white/15"
          />
        ) : (
          <div className="w-14 h-14 rounded-full bg-violet-600 text-white font-display font-bold text-xl flex items-center justify-center shrink-0">
            {(profile.name[0] || '?').toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-[#F4F4F5] truncate">
            {profile.name}
          </h1>
          <p className="text-xs text-[#A1A1AA] truncate">{profile.email}</p>
        </div>
      </div>

      {/* Personal info section */}
      <form onSubmit={handleSave} className="py-8 grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4">
          <h2 className="font-display text-base font-semibold text-[#F4F4F5]">
            Informations du compte
          </h2>
          <p className="mt-1 text-xs text-[#71717A] leading-relaxed">
            Utilisées pour préparer vos campagnes et faciliter les échanges dans le chat.
          </p>
        </div>

        <div className="md:col-span-8 space-y-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Nom complet
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              required
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-biz" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Nom de mon entreprise
              </label>
              <input
                id="prof-biz"
                type="text"
                value={biz}
                maxLength={140}
                onChange={(e) => setBiz(e.target.value)}
                placeholder="Ex: Ma Boutique Kinshasa"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="prof-wa" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Numéro WhatsApp
              </label>
              <input
                id="prof-wa"
                type="text"
                value={whatsapp}
                maxLength={40}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="Ex: +243 81 000 00 00"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-email" className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Email (non modifiable)
            </label>
            <input
              id="prof-email"
              type="email"
              value={profile.email}
              disabled
              className={`${inputClass} opacity-55 cursor-not-allowed`}
            />
          </div>

          {feedback && (
            <p
              role="status"
              className={`text-xs px-4 py-2.5 rounded-lg border animate-fade-in ${
                feedback.ok
                  ? 'bg-emerald-950/50 border-emerald-800/60 text-emerald-200'
                  : 'bg-rose-950/50 border-rose-800/60 text-rose-200'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </button>
          </div>
        </div>
      </form>

      {/* Application & Support */}
      <section className="py-8 grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4">
          <h2 className="font-display text-base font-semibold text-[#F4F4F5]">
            Application &amp; aide
          </h2>
          <p className="mt-1 text-xs text-[#71717A] leading-relaxed">
            Installez Global Mark sur votre écran d’accueil ou contactez le support.
          </p>
        </div>

        <div className="md:col-span-8 flex flex-wrap gap-3">
          <PWAInstallButton label="Télécharger l’application" showInstalledBadge />
          <a
            href={`https://wa.me/${CONFIG.whatsapp}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-medium transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Aide par WhatsApp
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#181820] border border-[#2A2A36] hover:border-[#3F3F46] text-[#F4F4F5] text-sm font-medium transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Se déconnecter
          </button>
        </div>
      </section>

      {/* Danger zone */}
      <section className="py-8 grid md:grid-cols-12 gap-6">
        <div className="md:col-span-4">
          <h2 className="font-display text-base font-semibold text-rose-300">
            Suppression du profil
          </h2>
          <p className="mt-1 text-xs text-[#71717A] leading-relaxed">
            Efface définitivement vos informations personnelles enregistrées dans Global Mark.
          </p>
        </div>

        <div className="md:col-span-8">
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-rose-950/40 border border-rose-900/60 hover:bg-rose-900/50 text-rose-200 text-sm font-medium transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Supprimer mon profil
          </button>
        </div>
      </section>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-profile-title"
        >
          <div className="w-full max-w-sm bg-[#121218] border border-[#24242F] rounded-xl p-6 space-y-4">
            <h3
              id="delete-profile-title"
              className="font-display text-lg font-semibold text-[#F4F4F5]"
            >
              Supprimer votre profil ?
            </h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Vos informations personnelles enregistrées dans Global Mark seront effacées et vous
              serez déconnecté.
            </p>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 py-2.5 rounded-lg bg-[#181820] border border-[#2A2A36] text-sm text-[#F4F4F5] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-sm font-semibold text-white cursor-pointer"
              >
                {deleting ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
