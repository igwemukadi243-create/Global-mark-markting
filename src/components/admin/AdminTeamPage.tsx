import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Edit3,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  X,
} from 'lucide-react';
import { inviteOrUpdateTeamMember, removeTeamMember } from '../../lib/adminApi';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_ITEMS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  sanitizeDelegatedPermissions,
  SUPER_ADMIN_EMAIL,
} from '../../lib/permissions';
import type {
  AdminPermissions,
  AdminRole,
  AuditLog,
  TeamMember,
  UserProfile,
} from '../../types';
import { SelectMenu, type SelectOption } from '../SelectMenu';
import { AnimatedCounter } from '../motion/MotionPrimitives';

interface AdminTeamPageProps {
  adminProfile: UserProfile;
  isSuperAdmin: boolean;
  teamMembers: TeamMember[];
  auditLogs: AuditLog[];
}

type DelegatedRole = Exclude<AdminRole, 'super_admin'>;

const DELEGATED_ROLE_OPTIONS: SelectOption<DelegatedRole>[] = [
  { value: 'admin', label: ROLE_LABELS.admin, description: ROLE_DESCRIPTIONS.admin },
  { value: 'client_manager', label: ROLE_LABELS.client_manager, description: ROLE_DESCRIPTIONS.client_manager },
  { value: 'orders_manager', label: ROLE_LABELS.orders_manager, description: ROLE_DESCRIPTIONS.orders_manager },
  { value: 'marketing_manager', label: ROLE_LABELS.marketing_manager, description: ROLE_DESCRIPTIONS.marketing_manager },
  { value: 'support', label: ROLE_LABELS.support, description: ROLE_DESCRIPTIONS.support },
];

const STATUS_OPTIONS: SelectOption<'active' | 'suspended' | 'revoked'>[] = [
  { value: 'active', label: 'Actif' },
  { value: 'suspended', label: 'Suspendu temporairement' },
  { value: 'revoked', label: 'Accès révoqué' },
];

export const AdminTeamPage: React.FC<AdminTeamPageProps> = ({
  adminProfile,
  isSuperAdmin,
  teamMembers,
  auditLogs,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<DelegatedRole>('support');
  const [status, setStatus] = useState<'active' | 'suspended' | 'revoked'>('active');
  const [perms, setPerms] = useState<AdminPermissions>(DEFAULT_ROLE_PERMISSIONS.support);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<TeamMember | null>(null);

  const teamAuditLogs = useMemo(
    () => auditLogs.filter((l) => l.category === 'team' || l.category === 'login').slice(0, 30),
    [auditLogs]
  );

  if (!isSuperAdmin) {
    return (
      <div className="bg-[#121218] border border-[#24242F] rounded-xl p-10 text-center space-y-3">
        <Lock className="w-8 h-8 text-rose-400 mx-auto" />
        <h2 className="font-display text-lg font-bold text-[#F4F4F5]">
          Réservé à l’administration générale
        </h2>
        <p className="text-xs text-[#8E8E9E] max-w-md mx-auto">
          Seul le compte propriétaire ({SUPER_ADMIN_EMAIL}) peut ajouter, modifier ou révoquer des administrateurs et gérer les permissions.
        </p>
      </div>
    );
  }

  const openInviteModal = () => {
    setIsEdit(false);
    setEmail('');
    setName('');
    setRole('support');
    setStatus('active');
    setPerms({ ...DEFAULT_ROLE_PERMISSIONS.support });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (member: TeamMember) => {
    setIsEdit(true);
    setEmail(member.email);
    setName(member.name);
    setRole(member.role);
    setStatus(member.status);
    setPerms(sanitizeDelegatedPermissions(member.permissions));
    setFormError('');
    setModalOpen(true);
  };

  const handleRoleChange = (nextRole: DelegatedRole) => {
    setRole(nextRole);
    setPerms({ ...DEFAULT_ROLE_PERMISSIONS[nextRole] });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await inviteOrUpdateTeamMember({
        actor: adminProfile,
        email,
        name,
        role,
        status,
        permissions: perms,
        isEdit,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (
    member: TeamMember,
    nextStatus: 'active' | 'suspended' | 'revoked'
  ) => {
    if (member.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) return;
    await inviteOrUpdateTeamMember({
      actor: adminProfile,
      email: member.email,
      name: member.name,
      role: member.role,
      status: nextStatus,
      permissions: member.permissions,
      isEdit: true,
    });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await removeTeamMember(adminProfile, confirmDelete.email);
      setConfirmDelete(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Suppression impossible.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0F] border border-[#24242F] text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none focus:border-violet-500 disabled:opacity-60';

  const formatDateTime = (ts: TeamMember['lastLoginAt']) => {
    if (!ts?.toDate) return 'Jamais connecté';
    return ts.toDate().toLocaleString('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      {/* Immutable Super Admin Protection Banner */}
      <div className="bg-[#141222] border border-violet-500/40 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-violet-600/25 border border-violet-500/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#C4B5FD]" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-sm font-bold text-[#F4F4F5]">
                Administration générale protégée
              </h2>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-violet-600/25 text-[#C4B5FD]">
                Immuable
              </span>
            </div>
            <p className="text-xs text-[#C4B5FD] font-mono mt-1 truncate">{SUPER_ADMIN_EMAIL}</p>
            <p className="text-[11px] text-[#A1A1AA] mt-1">
              Protégé côté backend : aucun administrateur délégué ne peut supprimer, modifier, rétrograder ce compte ni créer un autre Super Admin.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openInviteModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Inviter un administrateur
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#24242F] border border-[#24242F] rounded-xl overflow-hidden">
        <div className="bg-[#121218] p-4">
          <p className="text-[11px] text-[#71717A]">Total équipe</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#F4F4F5] tabular-nums">
            <AnimatedCounter value={teamMembers.length + 1} formatLocale={false} />
          </p>
        </div>
        <div className="bg-[#121218] p-4">
          <p className="text-[11px] text-[#71717A]">Actifs</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            <AnimatedCounter
              value={teamMembers.filter((m) => m.status === 'active').length + 1}
              formatLocale={false}
            />
          </p>
        </div>
        <div className="bg-[#121218] p-4">
          <p className="text-[11px] text-[#71717A]">Suspendus</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            <AnimatedCounter
              value={teamMembers.filter((m) => m.status === 'suspended').length}
              formatLocale={false}
            />
          </p>
        </div>
        <div className="bg-[#121218] p-4">
          <p className="text-[11px] text-[#71717A]">Révoqués</p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-300 tabular-nums">
            <AnimatedCounter
              value={teamMembers.filter((m) => m.status === 'revoked').length}
              formatLocale={false}
            />
          </p>
        </div>
      </div>

      {/* Team Members Table */}
      <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#24242F] flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#F4F4F5] flex items-center gap-2">
            <UserCog className="w-4 h-4 text-[#A78BFA]" />
            Administrateurs délégués ({teamMembers.length})
          </h3>
        </div>

        {teamMembers.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#F4F4F5]">Aucun administrateur invité</p>
            <p className="text-xs text-[#71717A] max-w-md mx-auto">
              Ajoutez un Responsable clientèle, Responsable commandes, Responsable marketing ou agent Support par son email Google/Global Mark.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0E0E14] text-[#71717A] border-b border-[#24242F]">
                <tr>
                  <th className="px-5 py-3 font-medium">Membre</th>
                  <th className="px-5 py-3 font-medium">Rôle</th>
                  <th className="px-5 py-3 font-medium">Statut</th>
                  <th className="px-5 py-3 font-medium">Dernière connexion</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24242F]">
                {teamMembers.map((member, idx) => (
                  <tr
                    key={member.email}
                    style={{ animationDelay: `${Math.min(idx * 30, 180)}ms` }}
                    className="animate-row-in hover:bg-[#161620] transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#F4F4F5]">{member.name}</p>
                      <p className="font-mono text-[11px] text-[#71717A]">{member.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex px-2.5 py-1 rounded-md bg-[#181822] border border-[#2C2C3B] text-[#C4B5FD] font-medium">
                        {ROLE_LABELS[member.role] || member.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {member.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/45 border border-emerald-700/45 text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" /> Actif
                        </span>
                      ) : member.status === 'suspended' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/45 border border-amber-700/45 text-amber-300">
                          <Clock className="w-3 h-3" /> Suspendu
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-950/45 border border-rose-800/45 text-rose-300">
                          <Ban className="w-3 h-3" /> Révoqué
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-[#8E8E9E]">
                      {formatDateTime(member.lastLoginAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(member)}
                          title="Modifier rôle et permissions"
                          className="p-2 rounded-lg bg-[#181822] border border-[#2C2C3B] hover:border-violet-500/50 text-[#D4D4D8] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {member.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(member, 'suspended')}
                            title="Suspendre"
                            className="p-2 rounded-lg bg-amber-950/35 border border-amber-700/45 text-amber-300 hover:bg-amber-900/45 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(member, 'active')}
                            title="Réactiver"
                            className="p-2 rounded-lg bg-emerald-950/35 border border-emerald-700/45 text-emerald-300 hover:bg-emerald-900/45 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(member)}
                          title="Supprimer définitivement"
                          className="p-2 rounded-lg bg-rose-950/35 border border-rose-800/45 text-rose-300 hover:bg-rose-900/45 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Team Login & Action History */}
      <div className="bg-[#121218] border border-[#24242F] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#24242F]">
          <h3 className="font-display text-sm font-bold text-[#F4F4F5]">
            Historique des connexions et actions d’équipe
          </h3>
        </div>
        {teamAuditLogs.length === 0 ? (
          <p className="p-8 text-center text-xs text-[#71717A]">
            Aucun événement d’équipe enregistré pour le moment.
          </p>
        ) : (
          <div className="divide-y divide-[#24242F]">
            {teamAuditLogs.map((log, idx) => (
              <div
                key={log.id}
                style={{ animationDelay: `${Math.min(idx * 20, 180)}ms` }}
                className="animate-row-in px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="text-[#F4F4F5] font-medium">
                    {log.action}{' '}
                    {log.targetId && (
                      <span className="font-mono text-[#A78BFA] text-[11px]">· {log.targetId}</span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#71717A]">
                    Par {log.actorName} ({log.actorEmail}) {log.details ? `· ${log.details}` : ''}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-[#71717A] shrink-0">
                  {log.createdAt?.toDate?.()?.toLocaleString('fr-FR', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  }) || '—'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Invite / Edit Admin Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-5 max-h-[90dvh] overflow-y-auto studio-scroll"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
                  {isEdit ? 'Modifier l’administrateur' : 'Inviter un administrateur'}
                </h3>
                <p className="text-xs text-[#8E8E9E] mt-1">
                  L’utilisateur accèdera automatiquement à ses modules autorisés dès sa connexion avec son email vérifié.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#71717A] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[#A1A1AA] mb-1">Adresse email *</label>
                <input
                  type="email"
                  required
                  disabled={isEdit}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="membre@exemple.com"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Nom complet *</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Sarah Kabongo"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Rôle</label>
                <SelectMenu value={role} options={DELEGATED_ROLE_OPTIONS} onChange={handleRoleChange} />
              </div>
              <div>
                <label className="block text-[#A1A1AA] mb-1">Statut du compte</label>
                <SelectMenu value={status} options={STATUS_OPTIONS} onChange={setStatus} />
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#F4F4F5]">
                Permissions granulaires
              </p>
              <div className="grid sm:grid-cols-2 gap-2">
                {PERMISSION_ITEMS.map((item) => {
                  const locked = Boolean(item.superAdminOnly);
                  const checked = locked ? false : Boolean(perms[item.key]);
                  return (
                    <label
                      key={item.key}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs ${
                        locked
                          ? 'bg-[#0E0E14] border-[#1F1F2B] opacity-55 cursor-not-allowed'
                          : checked
                            ? 'bg-violet-950/25 border-violet-500/40 cursor-pointer'
                            : 'bg-[#0B0B0F] border-[#24242F] hover:border-[#3A3A4A] cursor-pointer'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={locked}
                        checked={checked}
                        onChange={(e) =>
                          setPerms((prev) => ({ ...prev, [item.key]: e.target.checked }))
                        }
                        className="accent-violet-600 mt-0.5 shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block font-medium text-[#F4F4F5]">{item.label}</span>
                        <span className="block text-[11px] text-[#71717A]">{item.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs text-rose-200 bg-rose-950/60 border border-rose-800/60 rounded-lg px-3.5 py-2">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#24242F]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs text-[#E4E4E7] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Enregistrement...' : isEdit ? 'Mettre à jour' : 'Enregistrer et autoriser'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="w-full max-w-md bg-[#14141C] border border-[#2C2C3B] rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#F4F4F5]">
              Supprimer cet accès administrateur ?
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              <strong className="text-white">{confirmDelete.name}</strong> ({confirmDelete.email}) perdra immédiatement tout accès à l’espace administrateur Global Mark.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg bg-[#1C1C26] border border-[#2C2C3B] text-xs text-[#E4E4E7] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Confirmer la suppression
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
