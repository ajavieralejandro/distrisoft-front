import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ProfileActionMatrix } from '@/components/ProfileActionMatrix';
import { useAuth } from '@/context/AuthContext';
import { accessControlService } from '@/services/access-control.service';
import type {
  AccessProfileView,
  ActionsCatalogResponse,
  AppProfile,
} from '@/types';

const BASE_ROLE_META: Record<
  AppProfile,
  { label: string; description: string; badgeClass: string }
> = {
  ADMIN: {
    label: 'Interno / Consola',
    description: 'Personal interno de la distribuidora (consola web y app admin).',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  DRIVER: {
    label: 'Repartidor',
    description: 'Operación móvil de viajes, entregas y cobros en ruta.',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  COMMERCE: {
    label: 'Comercio Cliente',
    description: 'Portal de autogestión y pedidos de comercios clientes.',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
};

export const AdminProfilesPage: React.FC = () => {
  const { user, can, refreshProfile } = useAuth();
  const canManage = can('profiles:manage');

  const [profiles, setProfiles] = useState<AccessProfileView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [roleFilter, setRoleFilter] = useState<AppProfile | 'ALL'>('ALL');
  const [includeInactive, setIncludeInactive] = useState(false);

  // Modal state (create / edit / view)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<AccessProfileView | null>(null);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formBaseRole, setFormBaseRole] = useState<AppProfile>('ADMIN');
  const [formActive, setFormActive] = useState(true);
  const [formActions, setFormActions] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<ActionsCatalogResponse | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Clone modal
  const [cloneSource, setCloneSource] = useState<AccessProfileView | null>(null);
  const [cloneName, setCloneName] = useState('');
  const [cloneDescription, setCloneDescription] = useState('');
  const [cloning, setCloning] = useState(false);

  // Delete busy id
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadProfiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await accessControlService.listProfiles({
        includeInactive,
      });
      setProfiles(data);
    } catch (err: any) {
      setError(err?.message || 'No se pudieron cargar los perfiles de acceso.');
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  const loadCatalogForRole = useCallback(async (role: AppProfile) => {
    setCatalogLoading(true);
    try {
      const data = await accessControlService.getActionsCatalog(role);
      setCatalog(data);
    } catch (err: any) {
      setModalError(err?.message || 'No se pudo cargar el catálogo de acciones.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const openCreateModal = () => {
    setEditingProfile(null);
    setFormName('');
    setFormDescription('');
    setFormBaseRole('ADMIN');
    setFormActive(true);
    setFormActions([]);
    setModalError(null);
    setModalOpen(true);
    void loadCatalogForRole('ADMIN');
  };

  const openEditModal = (profile: AccessProfileView) => {
    setEditingProfile(profile);
    setFormName(profile.name);
    setFormDescription(profile.description || '');
    setFormBaseRole(profile.baseRole);
    setFormActive(profile.active);
    setFormActions(profile.actions);
    setModalError(null);
    setModalOpen(true);
    void loadCatalogForRole(profile.baseRole);
  };

  const handleBaseRoleChange = (nextRole: AppProfile) => {
    if (editingProfile) return;
    setFormBaseRole(nextRole);
    setFormActions([]);
    void loadCatalogForRole(nextRole);
  };

  const isSystemAdminEditing = Boolean(
    editingProfile && editingProfile.code === 'SYSTEM_ADMIN' && editingProfile.isSystem,
  );
  const isModalReadOnly = !canManage || isSystemAdminEditing;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isModalReadOnly) return;
    setModalError(null);

    if (formName.trim().length < 2) {
      setModalError('El nombre del perfil debe tener al menos 2 caracteres.');
      return;
    }

    setSaving(true);
    try {
      if (editingProfile) {
        const updated = await accessControlService.updateProfile(editingProfile.id, {
          name: formName.trim(),
          description: formDescription.trim() || null,
          active: editingProfile.isSystem ? true : formActive,
          actions: formActions,
        });
        setFeedback(
          `Perfil "${updated.name}" actualizado (v${updated.version}). Los permisos ya están activos en tiempo real.`,
        );
        if (user?.profileMeta?.id === updated.id) {
          await refreshProfile();
        }
      } else {
        const created = await accessControlService.createProfile({
          name: formName.trim(),
          description: formDescription.trim() || undefined,
          baseRole: formBaseRole,
          actions: formActions,
        });
        setFeedback(`Perfil "${created.name}" creado con ${created.actions.length} acciones.`);
      }
      setModalOpen(false);
      await loadProfiles();
    } catch (err: any) {
      setModalError(err?.message || 'No se pudo guardar el perfil.');
    } finally {
      setSaving(false);
    }
  };

  const openCloneModal = (profile: AccessProfileView) => {
    setCloneSource(profile);
    setCloneName(`${profile.name} (Copia)`);
    setCloneDescription(profile.description || '');
  };

  const handleCloneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloneSource || cloneName.trim().length < 2) return;
    setCloning(true);
    setError(null);
    try {
      const cloned = await accessControlService.cloneProfile(cloneSource.id, {
        name: cloneName.trim(),
        description: cloneDescription.trim() || undefined,
      });
      setCloneSource(null);
      setFeedback(`Perfil "${cloned.name}" clonado correctamente.`);
      await loadProfiles();
    } catch (err: any) {
      setError(err?.message || 'No se pudo clonar el perfil.');
    } finally {
      setCloning(false);
    }
  };

  const handleDeleteProfile = async (profile: AccessProfileView) => {
    if (!canManage || profile.isSystem) return;
    if (
      !window.confirm(
        `¿Eliminar el perfil "${profile.name}"? Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }
    setDeletingId(profile.id);
    setError(null);
    try {
      const res = await accessControlService.deleteProfile(profile.id);
      setFeedback(res.message);
      await loadProfiles();
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el perfil.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredProfiles = useMemo(() => {
    if (roleFilter === 'ALL') return profiles;
    return profiles.filter((p) => p.baseRole === roleFilter);
  }, [profiles, roleFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 bg-teal-50 text-teal-700 rounded-2xl shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Perfiles y Permisos
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Creá perfiles a medida eligiendo las acciones reales del sistema. Los cambios aplican en tiempo real sin reiniciar sesiones.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadProfiles()}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm shadow-teal-600/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nuevo Perfil
            </button>
          )}
        </div>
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

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'ADMIN', 'DRIVER', 'COMMERCE'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRoleFilter(tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                roleFilter === tab
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab === 'ALL' ? 'Todos los canales' : BASE_ROLE_META[tab].label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          Mostrar perfiles inactivos
        </label>
      </div>

      {/* Profiles Grid */}
      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-slate-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
          Cargando perfiles...
        </div>
      ) : filteredProfiles.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700">No hay perfiles en este filtro</p>
          <p className="text-xs text-slate-500">
            Creá un perfil personalizado combinando las acciones que necesite tu equipo.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProfiles.map((profile) => {
            const roleMeta = BASE_ROLE_META[profile.baseRole];
            const isSystemAdmin = profile.code === 'SYSTEM_ADMIN' && profile.isSystem;
            return (
              <div
                key={profile.id}
                className={`bg-white border rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4 transition-shadow hover:shadow-md ${
                  profile.active ? 'border-slate-200/90' : 'border-slate-200 opacity-70'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.label}
                        </span>
                        {profile.isSystem ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            <Lock className="w-2.5 h-2.5" />
                            Sistema
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                            Personalizado
                          </span>
                        )}
                        {!profile.active && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Inactivo
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-black text-slate-900 truncate">
                        {profile.name}
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      v{profile.version}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed min-h-[32px]">
                    {profile.description || 'Sin descripción configurada.'}
                  </p>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                      <span className="block text-[10px] font-bold uppercase text-slate-400">
                        Acciones
                      </span>
                      <span className="text-lg font-black text-slate-800">
                        {profile.actions.length}
                      </span>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                      <span className="block text-[10px] font-bold uppercase text-slate-400">
                        Usuarios
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-lg font-black text-slate-800">
                        <Users className="w-4 h-4 text-teal-600" />
                        {profile.usersCount}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openEditModal(profile)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                  >
                    {canManage && !isSystemAdmin ? (
                      <>
                        <Edit3 className="w-3.5 h-3.5" />
                        Configurar permisos
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        Ver permisos
                      </>
                    )}
                  </button>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openCloneModal(profile)}
                      title="Clonar perfil"
                      className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  )}

                  {canManage && !profile.isSystem && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteProfile(profile)}
                      disabled={deletingId === profile.id || profile.usersCount > 0}
                      title={
                        profile.usersCount > 0
                          ? 'Reasigná los usuarios antes de eliminar'
                          : 'Eliminar perfil'
                      }
                      className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {deletingId === profile.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {editingProfile
                    ? isModalReadOnly
                      ? `Detalle del perfil: ${editingProfile.name}`
                      : `Configurar perfil: ${editingProfile.name}`
                    : 'Crear perfil personalizado'}
                </h2>
                <p className="text-xs text-slate-500">
                  Seleccioná las acciones concretas que podrá ejecutar cualquier usuario asignado a este perfil.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="flex-1 flex flex-col min-h-0"
            >
              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {modalError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {modalError}
                  </div>
                )}

                {isSystemAdminEditing && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                    El perfil base <strong>Administrador General</strong> está protegido para evitar bloqueos y siempre posee todas las acciones del sistema. Podés clonarlo para crear variantes restringidas.
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Nombre del perfil *
                    </label>
                    <input
                      type="text"
                      value={formName}
                      disabled={isModalReadOnly}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Ej. Encargado de Depósito, Ventas, Caja..."
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 disabled:bg-slate-50"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Canal base {editingProfile ? '(inmutable)' : '*'}
                    </label>
                    <select
                      value={formBaseRole}
                      disabled={Boolean(editingProfile) || isModalReadOnly}
                      onChange={(e) => handleBaseRoleChange(e.target.value as AppProfile)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 disabled:bg-slate-50"
                    >
                      <option value="ADMIN">Interno / Consola (ADMIN)</option>
                      <option value="DRIVER">Repartidor Móvil (DRIVER)</option>
                      <option value="COMMERCE">Comercio Cliente (COMMERCE)</option>
                    </select>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {BASE_ROLE_META[formBaseRole].description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Descripción
                    </label>
                    <input
                      type="text"
                      value={formDescription}
                      disabled={isModalReadOnly}
                      onChange={(e) => setFormDescription(e.target.value)}
                      placeholder="Breve resumen del alcance operativo de este perfil"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 disabled:bg-slate-50"
                    />
                  </div>

                  {editingProfile && !editingProfile.isSystem && !isModalReadOnly && (
                    <div className="pt-6">
                      <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formActive}
                          onChange={(e) => setFormActive(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                        Perfil activo
                      </label>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Matriz de acciones disponibles
                  </h3>
                  {catalogLoading || !catalog ? (
                    <div className="py-10 flex items-center justify-center gap-2 text-sm text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                      Cargando catálogo de acciones...
                    </div>
                  ) : (
                    <ProfileActionMatrix
                      groups={catalog.groups}
                      allActions={catalog.actions}
                      selectedActions={formActions}
                      onChange={setFormActions}
                      readOnly={isModalReadOnly}
                    />
                  )}
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer"
                >
                  {isModalReadOnly ? 'Cerrar' : 'Cancelar'}
                </button>
                {!isModalReadOnly && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm cursor-pointer"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    {editingProfile ? 'Guardar cambios' : 'Crear perfil'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clone Modal */}
      {cloneSource && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                Clonar perfil &quot;{cloneSource.name}&quot;
              </h3>
              <button
                type="button"
                onClick={() => setCloneSource(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCloneSubmit(e)} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Nombre del nuevo perfil *
                </label>
                <input
                  type="text"
                  value={cloneName}
                  onChange={(e) => setCloneName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Descripción
                </label>
                <input
                  type="text"
                  value={cloneDescription}
                  onChange={(e) => setCloneDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCloneSource(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={cloning}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {cloning && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Clonar perfil
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
