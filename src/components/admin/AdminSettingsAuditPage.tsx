import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  DatabaseBackup,
  Download,
  History,
  Loader2,
  Save,
  Search,
  Settings,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  exportFullBackupJson,
  restoreSafeBackupCollections,
  saveGeneralSettings,
} from '../../lib/adminApi';
import { downloadCsv } from '../../lib/csvExport';
import type {
  AdminPermissions,
  AuditCategory,
  AuditLog,
  AuditSeverity,
  GeneralSettings,
  UserProfile,
} from '../../types';
import { SelectMenu, type SelectOption } from '../SelectMenu';
import { GM_SPRING } from '../motion/MotionPrimitives';

interface AdminSettingsAuditPageProps {
  adminProfile: UserProfile;
  actorRoleLabel: string;
  permissions: AdminPermissions;
  isSuperAdmin: boolean;
  generalSettings: GeneralSettings;
  auditLogs: AuditLog[];
}

type SettingsTab = 'general' | 'audit' | 'backup';

const CATEGORY_OPTIONS: SelectOption<AuditCategory | 'all'>[] = [
  { value: 'all', label: 'Toutes catégories' },
  { value: 'admin', label: 'Administration' },
  { value: 'team', label: 'Équipe & rôles' },
  { value: 'nova', label: 'NOVA AI' },
  { value: 'security', label: 'Sécurité' },
  { value: 'login', label: 'Connexions' },
  { value: 'order', label: 'Commandes' },
  { value: 'finance', label: 'Finances' },
  { value: 'support', label: 'Support' },
  { value: 'backup', label: 'Sauvegardes' },
];

const SEVERITY_OPTIONS: SelectOption<AuditSeverity | 'all'>[] = [
  { value: 'all', label: 'Tous niveaux' },
  { value: 'info', label: 'Info' },
  { value: 'warning', label: 'Avertissement' },
  { value: 'critical', label: 'Critique' },
];

export const AdminSettingsAuditPage: React.FC<AdminSettingsAuditPageProps> = ({
  adminProfile,
  actorRoleLabel,
  permissions,
  isSuperAdmin,
  generalSettings,
  auditLogs,
}) => {
  const canSettings = isSuperAdmin || permissions.manageSettings;
  const canAudit = isSuperAdmin || permissions.viewAudit;
  const canBackup = isSuperAdmin;

  const defaultTab: SettingsTab = canSettings ? 'general' : canAudit ? 'audit' : 'backup';
  const [tab, setTab] = useState<SettingsTab>(defaultTab);

  // General settings state
  const [draft, setDraft] = useState<Omit<GeneralSettings, 'updatedBy' | 'updatedAt'>>({
    brandName: generalSettings.brandName,
    tagline: generalSettings.tagline,
    supportEmail: generalSettings.supportEmail,
    location: generalSettings.location,
    businessHours: generalSettings.businessHours,
    announcement: generalSettings.announcement,
    announcementActive: generalSettings.announcementActive,
    currency: generalSettings.currency,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  // Audit filters
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<AuditCategory | 'all'>('all');
  const [sevFilter, setSevFilter] = useState<AuditSeverity | 'all'>('all');

  // Backup state
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft({
      brandName: generalSettings.brandName,
      tagline: generalSettings.tagline,
      supportEmail: generalSettings.supportEmail,
      location: generalSettings.location,
      businessHours: generalSettings.businessHours,
      announcement: generalSettings.announcement,
      announcementActive: generalSettings.announcementActive,
      currency: generalSettings.currency,
    });
  }, [generalSettings]);

  const filteredLogs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (catFilter !== 'all' && l.category !== catFilter) return false;
      if (sevFilter !== 'all' && l.severity !== sevFilter) return false;
      if (!term) return true;
      return (
        l.action.toLowerCase().includes(term) ||
        l.actorEmail.toLowerCase().includes(term) ||
        l.actorName.toLowerCase().includes(term) ||
        l.details.toLowerCase().includes(term) ||
        l.targetId.toLowerCase().includes(term)
      );
    });
  }, [auditLogs, catFilter, sevFilter, search]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSettings) return;
    setSaving(true);
    setErrMsg('');
    try {
      await saveGeneralSettings(adminProfile, actorRoleLabel, draft);
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportAudit = () => {
    downloadCsv(
      `globalmark-audit-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Date', 'Catégorie', 'Niveau', 'Action', 'Auteur', 'Email', 'Rôle', 'Cible', 'Détails'],
      filteredLogs.map((l) => [
        l.createdAt?.toDate?.()?.toISOString() || '',
        l.category,
        l.severity,
        l.action,
        l.actorName,
        l.actorEmail,
        l.actorRole,
        l.targetId,
        l.details,
      ])
    );
  };

  const handleDownloadBackup = async () => {
    setBackupBusy(true);
    setBackupFeedback('');
    try {
      const json = await exportFullBackupJson(adminProfile);
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `globalmark-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupFeedback('Sauvegarde JSON complète téléchargée avec succès.');
    } catch (err) {
      setBackupFeedback(err instanceof Error ? err.message : 'Erreur lors de l’export.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupBusy(true);
    setBackupFeedback('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await restoreSafeBackupCollections(adminProfile, parsed);
      setBackupFeedback(
        `Restauration terminée : ${res.restored} document(s) restauré(s) (${res.skipped} ignoré(s)).`
      );
    } catch (err) {
      setBackupFeedback(
        err instanceof Error ? err.message : 'Fichier JSON invalide ou erreur de restauration.'
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500 disabled:opacity-60';

  return (
    <div className="space-y-6">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#121218] border border-[#24242F] w-fit">
        {canSettings && (
          <button
            type="button"
            onClick={() => setTab('general')}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              tab === 'general' ? 'text-[#F4F4F5]' : 'text-[#8E8E9E] hover:text-white'
            }`}
          >
            {tab === 'general' && (
              <motion.span
                layoutId="settingsTabPill"
                transition={GM_SPRING}
                className="absolute inset-0 rounded-lg bg-[#222232]"
              />
            )}
            <Settings className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">Paramètres généraux</span>
          </button>
        )}
        {canAudit && (
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              tab === 'audit' ? 'text-[#F4F4F5]' : 'text-[#8E8E9E] hover:text-white'
            }`}
          >
            {tab === 'audit' && (
              <motion.span
                layoutId="settingsTabPill"
                transition={GM_SPRING}
                className="absolute inset-0 rounded-lg bg-[#222232]"
              />
            )}
            <History className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">Audit &amp; sécurité ({auditLogs.length})</span>
          </button>
        )}
        {canBackup && (
          <button
            type="button"
            onClick={() => setTab('backup')}
            className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              tab === 'backup' ? 'text-[#F4F4F5]' : 'text-[#8E8E9E] hover:text-white'
            }`}
          >
            {tab === 'backup' && (
              <motion.span
                layoutId="settingsTabPill"
                transition={GM_SPRING}
                className="absolute inset-0 rounded-lg bg-[#222232]"
              />
            )}
            <DatabaseBackup className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">Sauvegarde &amp; restauration</span>
          </button>
        )}
      </div>

      {/* GENERAL SETTINGS */}
      {tab === 'general' && canSettings && (
        <form
          onSubmit={handleSaveGeneral}
          className="bg-[#121218] border border-[#24242F] rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div>
            <h2 className="font-display text-base font-bold text-[#F4F4F5]">
              Identité et paramètres de Global Mark
            </h2>
            <p className="text-xs text-[#8E8E9E] mt-1">
              Ces informations sont synchronisées en temps réel sur l’espace client.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-[#A1A1AA] mb-1">Nom de la marque</label>
              <input
                type="text"
                maxLength={80}
                value={draft.brandName}
                onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[#A1A1AA] mb-1">Email de support</label>
              <input
                type="email"
                maxLength={200}
                value={draft.supportEmail}
                onChange={(e) => setDraft((p) => ({ ...p, supportEmail: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[#A1A1AA] mb-1">Slogan commercial</label>
              <input
                type="text"
                maxLength={200}
                value={draft.tagline}
                onChange={(e) => setDraft((p) => ({ ...p, tagline: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[#A1A1AA] mb-1">Localisation</label>
              <input
                type="text"
                maxLength={140}
                value={draft.location}
                onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[#A1A1AA] mb-1">Horaires de service</label>
              <input
                type="text"
                maxLength={140}
                value={draft.businessHours}
                onChange={(e) => setDraft((p) => ({ ...p, businessHours: e.target.value }))}
                className={inputClass}
              />
            </div>
          </div>

          <div className="border-t border-[#24242F] pt-5 space-y-3">
            <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[#F4F4F5] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.announcementActive}
                onChange={(e) => setDraft((p) => ({ ...p, announcementActive: e.target.checked }))}
                className="accent-violet-600 w-4 h-4"
              />
              <span>Afficher une bannière d’annonce en haut du site</span>
            </label>
            <input
              type="text"
              maxLength={300}
              value={draft.announcement}
              onChange={(e) => setDraft((p) => ({ ...p, announcement: e.target.value }))}
              placeholder="Ex: Offre spéciale cette semaine : -15% avec le code KIN15 !"
              className={inputClass}
            />
          </div>

          {errMsg && (
            <p role="alert" className="text-xs text-rose-200 bg-rose-950/60 border border-rose-800/60 rounded-lg px-4 py-2">
              {errMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#24242F]">
            {saved && (
              <span className="animate-badge-pop inline-flex items-center gap-1 text-xs text-emerald-300">
                <Check className="w-3.5 h-3.5" /> Enregistré
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Sauvegarder
            </button>
          </div>
        </form>
      )}

      {/* AUDIT & SECURITY */}
      {tab === 'audit' && canAudit && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Action, email, cible..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#121218] border border-[#24242F] text-xs text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500"
                />
              </div>
              <div className="w-44">
                <SelectMenu size="sm" value={catFilter} options={CATEGORY_OPTIONS} onChange={setCatFilter} />
              </div>
              <div className="w-40">
                <SelectMenu size="sm" value={sevFilter} options={SEVERITY_OPTIONS} onChange={setSevFilter} />
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportAudit}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#121218] border border-[#24242F] hover:border-violet-500/60 text-xs font-medium text-[#E4E4E7] disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exporter CSV
            </button>
          </div>

          <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden">
            {filteredLogs.length === 0 ? (
              <p className="p-10 text-center text-xs text-[#71717A]">
                Aucun événement d’audit ne correspond à ces filtres.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0E0E14] text-[#71717A] border-b border-[#24242F]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 font-medium">Niveau</th>
                      <th className="px-4 py-3 font-medium">Action &amp; détails</th>
                      <th className="px-4 py-3 font-medium">Auteur</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#24242F]">
                    {filteredLogs.map((l, idx) => (
                      <tr
                        key={l.id}
                        style={{ animationDelay: `${Math.min(idx * 18, 180)}ms` }}
                        className="animate-row-in hover:bg-[#161620]"
                      >
                        <td className="px-4 py-3 font-mono text-[11px] text-[#71717A] whitespace-nowrap">
                          {l.createdAt?.toDate?.()?.toLocaleString('fr-FR', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          }) || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${
                              l.severity === 'critical'
                                ? 'bg-rose-950/50 border-rose-800/50 text-rose-300'
                                : l.severity === 'warning'
                                  ? 'bg-amber-950/50 border-amber-700/50 text-amber-300'
                                  : 'bg-[#181822] border-[#2C2C3B] text-[#A1A1AA]'
                            }`}
                          >
                            {l.category}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#F4F4F5]">{l.action}</p>
                          {(l.details || l.targetId) && (
                            <p className="text-[11px] text-[#8E8E9E] mt-0.5">
                              {l.targetId ? `[${l.targetId}] ` : ''}
                              {l.details}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-[#D4D4D8]">{l.actorName}</p>
                          <p className="font-mono text-[10px] text-[#71717A]">
                            {l.actorEmail} · {l.actorRole}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* BACKUP & RESTORE (Super Admin Only) */}
      {tab === 'backup' && canBackup && (
        <div className="grid md:grid-cols-2 gap-5">
          <div className="bg-[#121218] border border-[#24242F] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Download className="w-5 h-5 text-[#A78BFA]" />
              <h2 className="font-display text-base font-bold text-[#F4F4F5]">
                Exporter une sauvegarde JSON
              </h2>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Télécharge un instantané complet de vos paramètres, base de connaissances NOVA AI, promotions, réclamations, remboursements, rapports, commandes, clients et membres d’équipe.
            </p>
            <button
              type="button"
              disabled={backupBusy}
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {backupBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Télécharger la sauvegarde
            </button>
          </div>

          <div className="bg-[#121218] border border-[#24242F] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Upload className="w-5 h-5 text-amber-300" />
              <h2 className="font-display text-base font-bold text-[#F4F4F5]">
                Restauration sécurisée
              </h2>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Importe un fichier de sauvegarde JSON Global Mark pour restaurer sans risque les paramètres généraux, les codes promotionnels et la base de connaissances NOVA AI (les journaux d’audit restent intouchables).
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleRestoreFile}
            />
            <button
              type="button"
              disabled={backupBusy}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#181822] border border-[#2C2C3B] hover:border-amber-500/50 text-xs font-semibold text-[#F4F4F5] cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-4 h-4 text-amber-300" />
              Importer un fichier JSON
            </button>
          </div>

          {backupFeedback && (
            <div className="animate-fade-in md:col-span-2 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#161622] border border-violet-500/35 text-xs text-[#E4E4E7]">
              <ShieldAlert className="w-4 h-4 text-[#A78BFA] shrink-0" />
              <span>{backupFeedback}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
