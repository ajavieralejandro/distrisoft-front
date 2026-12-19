import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCopy,
  Edit3,
  History,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { services } from '@/services';
import { accessControlService } from '@/services/access-control.service';
import type {
  AccessProfileView,
  ActionDefinition,
  AppProfile,
  Commerce,
  IssuedUserCredentials,
  ManagedUser,
  PermissionOverrideEffect,
  SecurityAuditEntry,
  UserActionOverride,
} from '@/types';

const ROLE_LABELS: Record<AppProfile, string> = {
  ADMIN: 'Interno / Consola',
  DRIVER: 'Repartidor',
  COMMERCE: 'Comercio',
};

const AUDIT_LABELS: Record<string, string> = {
  PROFILE_CREATED: 'Perfil creado',
  PROFILE_UPDATED: 'Perfil actualizado',
  PROFILE_DELETED: 'Perfil eliminado',
  USER_CREATED: 'Usuario creado',
  USER_UPDATED: 'Usuario actualizado',
  USER_CREDENTIALS_ISSUED: 'Credenciales restablecidas',
  USER_SESSIONS_REVOKED: 'Sesiones cerradas',
  USER_HARD_DELETED: 'Usuario eliminado',
  USER_SOFT_DELETED: 'Usuario archivado',
};

export const AdminUsersPage: React.FC = () => {
  const { user: currentUser, can, refreshProfile } = useAuth();
  const canManage = can('users:manage');

  const [activeTab, setActiveTab] = useState<'users' | 'audit'>('users');

  // Users state
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [profileFilter, setProfileFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState<AppProfile | ''>('');
  const [includeArchived, setIncludeArchived] = useState(false);

  // Reference lists
  const [profiles, setProfiles] = useState<AccessProfileView[]>([]);
  const [commerces, setCommerces] = useState<Commerce[]>([]);

  // Audit state
  const [auditItems, setAuditItems] = useState<SecurityAuditEntry[]>([]);
  const [auditPage, setAuditPage] = useState(0);
  const [auditTotalPages, setAuditTotalPages] = useState(0);
  const [auditLoading, setAuditLoading] = useState(false);

  // Create / Edit user modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formProfileId, setFormProfileId] = useState('');
  const [formCommerceId, setFormCommerceId] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [formOverrides, setFormOverrides] = useState<UserActionOverride[]>([]);
  const [overridesOpen, setOverridesOpen] = useState(false);
  const [roleActions, setRoleActions] = useState<ActionDefinition[]>([]);
  const [overrideActionCode, setOverrideActionCode] = useState('');
  const [overrideEffect, setOverrideEffect] = useState<PermissionOverrideEffect>('GRANT');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Credentials modal
  const [credentialsModal, setCredentialsModal] = useState<IssuedUserCredentials | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const loadReferenceData = useCallback(async () => {
    try {
      const [profs, comms] = await Promise.all([
        accessControlService.listProfiles({ includeInactive: false }),
        can('commerces:read') ? services.listCommerces() : Promise.resolve([]),
      ]);
      setProfiles(profs);
      setCommerces(comms);
    } catch {
      // Non-blocking for initial render
    }
  }, [can]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await accessControlService.listUsers({
        page,
        size: 20,
        search: search.trim() || undefined,
        profileId: profileFilter || undefined,
        baseRole: roleFilter || undefined,
        includeArchived,
      });
      setUsers(res.items);
      setTotalItems(res.totalItems);
      setTotalPages(res.totalPages);
    } catch (err: any) {
      setError(err?.message || 'No se pudieron cargar los usuarios.');
    } finally {
      setLoading(false);
    }
  }, [page, search, profileFilter, roleFilter, includeArchived]);

  const loadAudit = useCallback(async () => {
    if (!canManage) return;
    setAuditLoading(true);
    try {
      const res = await accessControlService.listSecurityAudit({
        page: auditPage,
        size: 25,
      });
      setAuditItems(res.items);
      setAuditTotalPages(res.totalPages);
    } catch (err: any) {
      setError(err?.message || 'No se pudo cargar la bitácora de seguridad.');
    } finally {
      setAuditLoading(false);
    }
  }, [auditPage, canManage]);

  useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (activeTab === 'audit') {
      void loadAudit();
    }
  }, [activeTab, loadAudit]);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === formProfileId) || null,
    [profiles, formProfileId],
  );

  useEffect(() => {
    if (!modalOpen || !selectedProfile) return;
    let active = true;
    accessControlService
      .getActionsCatalog(selectedProfile.baseRole)
      .then((res) => {
        if (!active) return;
        setRoleActions(res.actions);
        if (res.actions.length > 0 && !overrideActionCode) {
          setOverrideActionCode(res.actions[0].code);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [modalOpen, selectedProfile, overrideActionCode]);

  const openCreateModal = () => {
    setEditingUser(null);
    setFormDisplayName('');
    setFormEmail('');
    setFormPassword('');
    const defaultProfile =
      profiles.find((p) => p.baseRole === 'ADMIN' && !p.isSystem) ||
      profiles.find((p) => p.baseRole === 'ADMIN') ||
      profiles[0];
    setFormProfileId(defaultProfile?.id || '');
    setFormCommerceId('');
    setFormActive(true);
    setFormOverrides([]);
    setOverridesOpen(false);
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (u: ManagedUser) => {
    setEditingUser(u);
    setFormDisplayName(u.displayName);
    setFormEmail(u.email);
    setFormPassword('');
    setFormProfileId(u.profile?.id || '');
    setFormCommerceId(u.commerceId || '');
    setFormActive(u.active);
    setFormOverrides(u.actionOverrides || []);
    setOverridesOpen((u.actionOverrides?.length ?? 0) > 0);
    setModalError(null);
    setModalOpen(true);
  };

  const handleAddOverride = () => {
    if (!overrideActionCode) return;
    setFormOverrides((prev) => {
      const filtered = prev.filter((item) => item.actionCode !== overrideActionCode);
      return [...filtered, { actionCode: overrideActionCode, effect: overrideEffect }];
    });
  };

  const handleRemoveOverride = (code: string) => {
    setFormOverrides((prev) => prev.filter((item) => item.actionCode !== code));
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setModalError(null);

    if (!formProfileId) {
      setModalError('Seleccioná un perfil de acceso para el usuario.');
      return;
    }

    if (selectedProfile?.baseRole === 'COMMERCE' && !formCommerceId) {
      setModalError('Un usuario de canal Comercio debe estar vinculado a un comercio.');
      return;
    }

    setSaving(true);
    try {
      if (editingUser) {
        const updated = await accessControlService.updateUser(editingUser.id, {
          displayName: formDisplayName.trim(),
          email: formEmail.trim(),
          ...(formPassword.trim() ? { password: formPassword.trim() } : {}),
          profileId: formProfileId,
          commerceId:
            selectedProfile?.baseRole === 'COMMERCE' ? formCommerceId : null,
          active: formActive,
          actionOverrides: formOverrides,
        });
        setFeedback(`Usuario "${updated.displayName}" actualizado correctamente.`);
        if (currentUser?.userId === updated.id) {
          await refreshProfile();
        }
      } else {
        const result = await accessControlService.createUser({
          displayName: formDisplayName.trim(),
          email: formEmail.trim(),
          ...(formPassword.trim() ? { password: formPassword.trim() } : {}),
          profileId: formProfileId,
          commerceId:
            selectedProfile?.baseRole === 'COMMERCE' ? formCommerceId : null,
          active: formActive,
          actionOverrides: formOverrides.length > 0 ? formOverrides : undefined,
        });
        setFeedback(`Usuario "${result.user.displayName}" creado correctamente.`);
        setCredentialsModal(result.credentials);
        setCopiedCreds(false);
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err: any) {
      setModalError(err?.message || 'No se pudo guardar el usuario.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetCredentials = async (u: ManagedUser) => {
    if (!canManage) return;
    if (
      !window.confirm(
        `¿Generar una nueva contraseña temporal para "${u.displayName}"? Se cerrarán sus sesiones activas.`,
      )
    ) {
      return;
    }
    setBusyUserId(u.id);
    setError(null);
    try {
      const creds = await accessControlService.issueUserCredentials(u.id);
      setCredentialsModal(creds);
      setCopiedCreds(false);
      setFeedback(`Credenciales restablecidas para "${u.displayName}".`);
    } catch (err: any) {
      setError(err?.message || 'No se pudieron restablecer las credenciales.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRevokeSessions = async (u: ManagedUser) => {
    if (!canManage) return;
    setBusyUserId(u.id);
    setError(null);
    try {
      const res = await accessControlService.revokeUserSessions(u.id);
      setFeedback(
        `Se cerraron ${res.revokedCount} sesión(es) activa(s) de "${u.displayName}".`,
      );
    } catch (err: any) {
      setError(err?.message || 'No se pudieron cerrar las sesiones.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (u: ManagedUser) => {
    if (!canManage) return;
    if (
      !window.confirm(
        `¿Eliminar a "${u.displayName}" (${u.email})? Si posee historial operativo será archivado (baja lógica) y sus sesiones se revocarán.`,
      )
    ) {
      return;
    }
    setBusyUserId(u.id);
    setError(null);
    try {
      const res = await accessControlService.deleteUser(u.id);
      setFeedback(res.message);
      await loadUsers();
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el usuario.');
    } finally {
      setBusyUserId(null);
    }
  };

  const copyCredentials = async () => {
    if (!credentialsModal) return;
    const text = `Distrisoft — Credenciales de acceso\nUsuario: ${credentialsModal.displayName}\nEmail: ${credentialsModal.email}\nContraseña temporal: ${credentialsModal.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 bg-teal-50 text-teal-700 rounded-2xl shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Usuarios y Accesos
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Administrá las cuentas del sistema, asignales perfiles personalizados y ajustá excepciones puntuales.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm shadow-teal-600/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nuevo Usuario
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            activeTab === 'users'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" />
          Usuarios ({totalItems})
        </button>

        {canManage && (
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <History className="w-4 h-4" />
            Bitácora de Seguridad
          </button>
        )}
      </div>

      {/* Feedback & Errors */}
      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 hover:bg-emerald-100 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="p-1 hover:bg-rose-100 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'users' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
            <div className="relative md:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Buscar por nombre o correo..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              />
            </div>

            <select
              value={profileFilter}
              onChange={(e) => {
                setProfileFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
            >
              <option value="">Todos los perfiles</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <div className="flex items-center justify-between gap-2">
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as AppProfile | '');
                  setPage(0);
                }}
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
              >
                <option value="">Todos los canales</option>
                <option value="ADMIN">Interno (ADMIN)</option>
                <option value="DRIVER">Repartidor (DRIVER)</option>
                <option value="COMMERCE">Comercio (COMMERCE)</option>
              </select>
              <button
                type="button"
                onClick={() => void loadUsers()}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                title="Actualizar"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <label className="md:col-span-4 inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => {
                  setIncludeArchived(e.target.checked);
                  setPage(0);
                }}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              Incluir usuarios archivados (baja lógica)
            </label>
          </div>

          {/* Table */}
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
            {loading ? (
              <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
                Cargando usuarios...
              </div>
            ) : users.length === 0 ? (
              <div className="py-14 text-center text-sm text-slate-500">
                No se encontraron usuarios con esos filtros.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100 text-sm">
                  <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Usuario</th>
                      <th className="px-5 py-3">Perfil asignado</th>
                      <th className="px-5 py-3">Permisos</th>
                      <th className="px-5 py-3">Estado</th>
                      {canManage && <th className="px-5 py-3 text-right">Acciones</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => {
                      const isArchived = Boolean(u.deletedAt);
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/60">
                          <td className="px-5 py-3.5">
                            <p className="font-bold text-slate-900">{u.displayName}</p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                            {u.commerceName && (
                              <p className="text-[11px] text-teal-700 font-semibold mt-0.5">
                                Comercio: {u.commerceName}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-col items-start gap-1">
                              <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 text-xs">
                                <Shield className="w-3.5 h-3.5 text-teal-600" />
                                {u.profile?.name || 'Sin perfil'}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {ROLE_LABELS[u.role]}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700">
                                {u.effectiveActions.length} acciones
                              </span>
                              {u.actionOverrides.length > 0 && (
                                <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                  {u.actionOverrides.length} ajuste(s)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            {isArchived ? (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-200 text-slate-700">
                                Archivado
                              </span>
                            ) : u.active ? (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Activo
                              </span>
                            ) : (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                Inactivo
                              </span>
                            )}
                          </td>
                          {canManage && (
                            <td className="px-5 py-3.5 text-right">
                              {!isArchived && (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(u)}
                                    title="Editar usuario y perfil"
                                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyUserId === u.id}
                                    onClick={() => void handleResetCredentials(u)}
                                    title="Restablecer contraseña"
                                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                                  >
                                    <KeyRound className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyUserId === u.id}
                                    onClick={() => void handleRevokeSessions(u)}
                                    title="Cerrar sesiones activas"
                                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                                  >
                                    <LogOut className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyUserId === u.id}
                                    onClick={() => void handleDeleteUser(u)}
                                    title="Eliminar o archivar usuario"
                                    className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 && (
              <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Página {page + 1} de {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={page + 1 >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Audit Log Tab */
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-black text-slate-900">
                Historial de cambios de perfiles y usuarios
              </h2>
              <p className="text-xs text-slate-500">
                Registro inmutable de altas, modificaciones de permisos, reseteos y revocaciones.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAudit()}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${auditLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          {auditLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
              Cargando auditoría...
            </div>
          ) : auditItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Todavía no hay eventos registrados.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {auditItems.map((entry) => (
                <div
                  key={entry.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-800">
                        {AUDIT_LABELS[entry.eventType] || entry.eventType}
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        por {entry.actor.displayName} ({entry.actor.email})
                      </span>
                    </div>
                    {entry.payload !== null && entry.payload !== undefined && (
                      <p className="text-[11px] font-mono text-slate-500 break-all">
                        {JSON.stringify(entry.payload)}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-slate-400 shrink-0">
                    {new Date(entry.createdAt).toLocaleString('es-AR')}
                  </span>
                </div>
              ))}
            </div>
          )}
          {auditTotalPages > 1 && (
            <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>
                Página {auditPage + 1} de {auditTotalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={auditPage === 0}
                  onClick={() => setAuditPage((p) => Math.max(0, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={auditPage + 1 >= auditTotalPages}
                  onClick={() => setAuditPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-lg font-black text-slate-900">
                {editingUser ? `Editar usuario: ${editingUser.displayName}` : 'Crear nuevo usuario'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveUser(e)}
              className="flex-1 flex flex-col min-h-0"
            >
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {modalError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {modalError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Nombre completo *
                    </label>
                    <input
                      type="text"
                      value={formDisplayName}
                      onChange={(e) => setFormDisplayName(e.target.value)}
                      placeholder="Ej. Laura Vega"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Correo electrónico *
                    </label>
                    <input
                      type="email"
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="usuario@distrisoft.com"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Perfil de acceso *
                    </label>
                    <select
                      value={formProfileId}
                      onChange={(e) => setFormProfileId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                      required
                    >
                      <option value="">Seleccionar perfil...</option>
                      {profiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({ROLE_LABELS[p.baseRole]} · {p.actions.length} acc.)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      {editingUser ? 'Nueva contraseña (opcional)' : 'Contraseña inicial (opcional)'}
                    </label>
                    <input
                      type="text"
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder={
                        editingUser
                          ? 'Dejar vacío para mantener la actual'
                          : 'Vacío = generar automáticamente'
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                    />
                  </div>
                </div>

                {selectedProfile?.baseRole === 'COMMERCE' && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Comercio vinculado *
                    </label>
                    <select
                      value={formCommerceId}
                      onChange={(e) => setFormCommerceId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                      required
                    >
                      <option value="">Seleccionar comercio...</option>
                      {commerces.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.tradeName} ({c.taxId})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  Usuario habilitado para iniciar sesión
                </label>

                {/* Excepciones puntuales GRANT/DENY */}
                {selectedProfile && selectedProfile.code !== 'SYSTEM_ADMIN' && (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOverridesOpen((v) => !v)}
                      className="w-full px-4 py-3 bg-slate-50 flex items-center justify-between text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <SlidersHorizontal className="w-4 h-4 text-teal-600" />
                        Ajustes puntuales por usuario (GRANT / DENY) — opcional ({formOverrides.length})
                      </span>
                      <span className="text-slate-400">{overridesOpen ? 'Ocultar' : 'Mostrar'}</span>
                    </button>

                    {overridesOpen && (
                      <div className="p-4 space-y-3 bg-white">
                        <p className="text-xs text-slate-500">
                          Permití o bloqueá una acción específica solo para este usuario sin modificar el perfil compartido.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <select
                            value={overrideActionCode}
                            onChange={(e) => setOverrideActionCode(e.target.value)}
                            className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                          >
                            {roleActions.map((a) => (
                              <option key={a.code} value={a.code}>
                                [{a.groupLabel}] {a.label} ({a.code})
                              </option>
                            ))}
                          </select>
                          <select
                            value={overrideEffect}
                            onChange={(e) =>
                              setOverrideEffect(e.target.value as PermissionOverrideEffect)
                            }
                            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white font-bold"
                          >
                            <option value="GRANT">GRANT (Permitir)</option>
                            <option value="DENY">DENY (Bloquear)</option>
                          </select>
                          <button
                            type="button"
                            onClick={handleAddOverride}
                            className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                          >
                            Agregar
                          </button>
                        </div>

                        {formOverrides.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {formOverrides.map((ov) => (
                              <span
                                key={ov.actionCode}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                                  ov.effect === 'GRANT'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-rose-50 text-rose-800 border-rose-200'
                                }`}
                              >
                                {ov.effect}: {ov.actionCode}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveOverride(ov.actionCode)}
                                  className="hover:opacity-70 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingUser ? 'Guardar cambios' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issued Credentials Modal */}
      {credentialsModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-black text-slate-900">Credenciales generadas</h3>
                <p className="text-xs text-slate-500">
                  Copiá estos datos ahora; la contraseña no volverá a mostrarse.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCredentialsModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
              <div>
                <span className="text-slate-400 font-bold uppercase block">Usuario</span>
                <span className="font-bold text-slate-900">{credentialsModal.displayName}</span>
              </div>
              <div>
                <span className="text-slate-400 font-bold uppercase block">Email</span>
                <span className="font-mono font-bold text-slate-900">{credentialsModal.email}</span>
              </div>
              <div>
                <span className="text-slate-400 font-bold uppercase block">Contraseña temporal</span>
                <span className="font-mono text-sm font-black text-teal-700">
                  {credentialsModal.password}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void copyCredentials()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
              >
                <ClipboardCopy className="w-4 h-4" />
                {copiedCreds ? '¡Copiado!' : 'Copiar credenciales'}
              </button>
              <button
                type="button"
                onClick={() => setCredentialsModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
