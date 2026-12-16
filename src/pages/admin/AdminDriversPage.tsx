import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  X,
} from 'lucide-react';

import { Modal } from '@/components/Modal';
import { services } from '@/services';
import type { DriverCredentials, DriverUser } from '@/types';

export const AdminDriversPage: React.FC = () => {
  const navigate = useNavigate();
  const [drivers, setDrivers] = useState<DriverUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal crear
  const [createOpen, setCreateOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modal editar
  const [editingDriver, setEditingDriver] = useState<DriverUser | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Modal eliminar
  const [deleteTarget, setDeleteTarget] = useState<DriverUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Modal credenciales generadas
  const [issuedCredentials, setIssuedCredentials] = useState<DriverCredentials | null>(null);
  const [copied, setCopied] = useState(false);

  const loadDrivers = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await services.listDrivers();
      setDrivers(list);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar los repartidores.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDrivers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const res = await services.createDriver({
        displayName: displayName.trim(),
        email: email.trim(),
        password: password.trim() || undefined,
      });
      setCreateOpen(false);
      setDisplayName('');
      setEmail('');
      setPassword('');
      setIssuedCredentials(res.credentials);
      await loadDrivers();
    } catch (err: any) {
      setFormError(err?.message || 'No se pudo crear la cuenta del repartidor.');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (driver: DriverUser) => {
    setEditingDriver(driver);
    setEditDisplayName(driver.displayName);
    setEditEmail(driver.email);
    setEditPassword('');
    setEditError(null);
  };

  const closeEditModal = () => {
    if (editSaving) return;
    setEditingDriver(null);
    setEditPassword('');
    setEditError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDriver) return;

    const trimmedName = editDisplayName.trim();
    const trimmedEmail = editEmail.trim().toLowerCase();
    const trimmedPassword = editPassword.trim();

    if (trimmedName.length < 2) {
      setEditError('El nombre del repartidor debe tener al menos 2 caracteres.');
      return;
    }
    if (trimmedPassword.length > 0 && trimmedPassword.length < 6) {
      setEditError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }

    const payload: { displayName?: string; email?: string; password?: string } = {};
    if (trimmedName !== editingDriver.displayName) {
      payload.displayName = trimmedName;
    }
    if (trimmedEmail && trimmedEmail !== editingDriver.email.toLowerCase()) {
      payload.email = trimmedEmail;
    }
    if (trimmedPassword.length > 0) {
      payload.password = trimmedPassword;
    }

    if (Object.keys(payload).length === 0) {
      setEditingDriver(null);
      return;
    }

    setEditSaving(true);
    setEditError(null);
    setError(null);
    try {
      const updated = await services.updateDriver(editingDriver.id, payload);
      setEditingDriver(null);
      setEditPassword('');
      setNotice(
        payload.password
          ? `Datos y contraseña de "${updated.displayName}" actualizados correctamente.`
          : `Repartidor "${updated.displayName}" actualizado correctamente.`,
      );
      await loadDrivers();
    } catch (err: any) {
      setEditError(err?.message || 'No se pudo actualizar el repartidor.');
    } finally {
      setEditSaving(false);
    }
  };

  const openDeleteModal = (driver: DriverUser) => {
    setDeleteTarget(driver);
    setDeleteError(null);
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    setError(null);
    try {
      const res = await services.deleteDriver(deleteTarget.id);
      setDeleteTarget(null);
      setNotice(res.message);
      await loadDrivers();
    } catch (err: any) {
      setDeleteError(err?.message || 'No se pudo eliminar el repartidor.');
    } finally {
      setDeleting(false);
    }
  };

  const handleResetPassword = async (driver: DriverUser) => {
    if (!window.confirm(`¿Generar una nueva contraseña para ${driver.displayName}?`)) {
      return;
    }
    try {
      const creds = await services.issueDriverCredentials(driver.id);
      setIssuedCredentials(creds);
    } catch (err: any) {
      setError(err?.message || 'No se pudieron restablecer las credenciales.');
    }
  };

  const handleCopyCredentials = async () => {
    if (!issuedCredentials) return;
    const text = `Acceso Repartidor Distrisoft\nNombre: ${issuedCredentials.displayName}\nEmail: ${issuedCredentials.email}\nContraseña: ${issuedCredentials.password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Repartidores (Rol DRIVER)
          </h2>
          <p className="text-xs text-slate-500">
            Cuentas operativas para la app móvil de reparto. Si aún no hay choferes creados, los
            viajes pueden operar sin chofer asignado.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => void loadDrivers()}
            className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl cursor-pointer"
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Repartidor
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{notice}</span>
          </div>
          <button
            onClick={() => setNotice(null)}
            className="p-1 text-emerald-700 hover:bg-emerald-100 rounded-lg cursor-pointer"
            aria-label="Cerrar aviso"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center text-slate-400 text-xs">
          <Loader2 className="w-6 h-6 mx-auto mb-2 animate-spin text-teal-600" />
          Cargando repartidores...
        </div>
      ) : drivers.length === 0 ? (
        <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center space-y-2">
          <Users className="w-10 h-10 mx-auto text-slate-300" />
          <h3 className="text-sm font-bold text-slate-800">
            Todavía no hay repartidores registrados
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Creá cuentas con rol Repartidor cuando quieras que ingresen desde la app móvil a ver y
            entregar sus viajes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {drivers.map((driver) => (
            <div
              key={driver.id}
              className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <h3 className="text-sm font-black text-slate-900">{driver.displayName}</h3>
                <p className="text-xs text-slate-500 font-mono">{driver.email}</p>
                {driver.activeTrip ? (
                  <button
                    onClick={() =>
                      navigate(`/admin/reparto/viajes?tripId=${driver.activeTrip?.id}`)
                    }
                    className="mt-2 w-full p-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold flex items-center justify-between hover:bg-sky-100 cursor-pointer"
                  >
                    <span>En ruta: {driver.activeTrip.number}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="inline-block mt-2 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Disponible
                  </span>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                <button
                  onClick={() => openEditModal(driver)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editar
                </button>
                <button
                  onClick={() => void handleResetPassword(driver)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Restablecer clave
                </button>
                <button
                  onClick={() => openDeleteModal(driver)}
                  disabled={Boolean(driver.activeTrip)}
                  title={
                    driver.activeTrip
                      ? `Tiene el viaje activo ${driver.activeTrip.number}. Reasigná, finalizá o cancelá el viaje primero.`
                      : 'Eliminar repartidor'
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 text-xs font-bold rounded-xl cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Nuevo Repartidor */}
      {createOpen && (
        <Modal
          isOpen={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Nuevo Repartidor"
          subtitle="Se creará una cuenta con rol DRIVER para la app móvil"
          maxWidth="md"
        >
          <form onSubmit={handleCreate} className="space-y-4 text-xs">
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl font-semibold">
                {formError}
              </div>
            )}

            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Nombre completo *
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ej: Carlos Gómez"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Correo electrónico *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="carlos@distrisoft.com"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Contraseña inicial (opcional)
              </label>
              <input
                type="text"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Dejar vacío para generar automáticamente"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Creando...' : 'Crear Cuenta'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Editar Repartidor */}
      {editingDriver && (
        <Modal
          isOpen={Boolean(editingDriver)}
          onClose={closeEditModal}
          title="Editar Repartidor"
          subtitle="Modificá los datos del repartidor o asignale una nueva contraseña"
          maxWidth="md"
        >
          <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
            {editError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl font-semibold">
                {editError}
              </div>
            )}

            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Nombre completo *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={editDisplayName}
                onChange={(e) => setEditDisplayName(e.target.value)}
                placeholder="Ej: Carlos Gómez"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                maxLength={120}
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="carlos@distrisoft.com"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Nueva contraseña (opcional)
              </label>
              <input
                type="password"
                minLength={6}
                maxLength={64}
                autoComplete="new-password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Dejar vacío para mantener la actual"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                La contraseña no se mostrará en pantalla. Si la modificás o cambiás el correo, se
                cerrarán las sesiones activas del repartidor.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={closeEditModal}
                disabled={editSaving}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {editSaving ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Confirmar Eliminación */}
      {deleteTarget && (
        <Modal
          isOpen={Boolean(deleteTarget)}
          onClose={closeDeleteModal}
          title="Eliminar Repartidor"
          subtitle="Confirmá la baja de esta cuenta de reparto"
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            {deleteError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <p className="text-sm font-black text-slate-900">{deleteTarget.displayName}</p>
              <p className="text-xs text-slate-500 font-mono">{deleteTarget.email}</p>
            </div>

            <p className="text-slate-600 leading-relaxed">
              Si el repartidor no registró viajes ni entregas, su cuenta se eliminará
              definitivamente. Si posee historial operativo, se dará de baja y archivará para
              conservar la auditoría, cerrando todas sus sesiones activas.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {deleting ? 'Eliminando...' : 'Eliminar repartidor'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Credenciales Generadas */}
      {issuedCredentials && (
        <Modal
          isOpen={Boolean(issuedCredentials)}
          onClose={() => setIssuedCredentials(null)}
          title="Credenciales de Repartidor"
          subtitle="Compartí estos datos de acceso. La contraseña solo se muestra una vez."
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 font-mono">
              <div>
                <span className="text-slate-400 block font-sans">Nombre</span>
                <span className="font-bold text-slate-900">{issuedCredentials.displayName}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-sans">Email</span>
                <span className="font-bold text-slate-900">{issuedCredentials.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-sans">Contraseña</span>
                <span className="font-black text-teal-800 text-sm">
                  {issuedCredentials.password}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => void handleCopyCredentials()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copiado' : 'Copiar credenciales'}
              </button>
              <button
                onClick={() => setIssuedCredentials(null)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
