import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CarFront,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react';

import { VehicleStatusBadge } from '@/components/Badge';
import { Modal } from '@/components/Modal';
import { services } from '@/services';
import type { Vehicle, VehicleStatus } from '@/types';

export const AdminVehiclesPage: React.FC = () => {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | VehicleStatus>('ALL');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [search, setSearch] = useState('');

  // Modal crear/editar
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<VehicleStatus>('AVAILABLE');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadVehicles = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await services.listVehicles({ includeInactive });
      setVehicles(data);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar los vehículos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadVehicles();
  }, [includeInactive]);

  const stats = useMemo(() => {
    const activeList = vehicles.filter((v) => v.active);
    return {
      total: activeList.length,
      available: activeList.filter((v) => v.status === 'AVAILABLE').length,
      inDelivery: activeList.filter((v) => v.status === 'IN_DELIVERY').length,
    };
  }, [vehicles]);

  const filtered = useMemo(() => {
    return vehicles.filter((v) => {
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        v.name.toLowerCase().includes(q) ||
        (v.plate || '').toLowerCase().includes(q) ||
        (v.notes || '').toLowerCase().includes(q)
      );
    });
  }, [vehicles, statusFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setPlate('');
    setNotes('');
    setStatus('AVAILABLE');
    setActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (vehicle: Vehicle) => {
    setEditing(vehicle);
    setName(vehicle.name);
    setPlate(vehicle.plate || '');
    setNotes(vehicle.notes || '');
    setStatus(vehicle.status);
    setActive(vehicle.active);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Ingresá un nombre o identificación para el vehículo.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await services.updateVehicle(editing.id, {
          name: name.trim(),
          plate: plate.trim() || null,
          notes: notes.trim() || null,
          status: editing.activeTrip ? undefined : status,
          active: editing.activeTrip ? undefined : active,
        });
      } else {
        await services.createVehicle({
          name: name.trim(),
          plate: plate.trim() || undefined,
          notes: notes.trim() || undefined,
        });
      }
      setModalOpen(false);
      await loadVehicles();
    } catch (err: any) {
      setFormError(err?.message || 'No se pudo guardar el vehículo.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleStatus = async (vehicle: Vehicle) => {
    if (vehicle.activeTrip) return;
    const nextStatus: VehicleStatus =
      vehicle.status === 'AVAILABLE' ? 'IN_DELIVERY' : 'AVAILABLE';
    try {
      await services.updateVehicle(vehicle.id, { status: nextStatus });
      await loadVehicles();
    } catch (err: any) {
      setError(err?.message || 'No se pudo actualizar el estado del vehículo.');
    }
  };

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Flota Activa
            </span>
            <span className="text-2xl font-black text-slate-900 tabular-nums">
              {stats.total}
            </span>
          </div>
          <div className="p-2.5 bg-slate-100 text-slate-600 rounded-xl">
            <CarFront className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-emerald-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 block">
              Disponibles
            </span>
            <span className="text-2xl font-black text-emerald-900 tabular-nums">
              {stats.available}
            </span>
          </div>
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-sky-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-sky-700 block">
              En Reparto
            </span>
            <span className="text-2xl font-black text-sky-900 tabular-nums">
              {stats.inDelivery}
            </span>
          </div>
          <div className="p-2.5 bg-sky-50 text-sky-600 rounded-xl">
            <Truck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'AVAILABLE', 'IN_DELIVERY'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === 'ALL'
                ? 'Todos'
                : st === 'AVAILABLE'
                  ? 'Disponibles'
                  : 'En reparto'}
            </button>
          ))}

          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 ml-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
              className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            Mostrar inactivos
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre o patente..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-teal-500 focus:bg-white"
            />
          </div>

          <button
            onClick={() => void loadVehicles()}
            className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl cursor-pointer"
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Vehículo</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-800 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Listado */}
      {loading ? (
        <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center text-slate-400 text-sm">
          <Loader2 className="w-6 h-6 mx-auto mb-2 animate-spin text-teal-600" />
          Cargando vehículos...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center space-y-2">
          <CarFront className="w-10 h-10 mx-auto text-slate-300" />
          <h3 className="text-sm font-bold text-slate-800">
            No hay vehículos registrados con estos filtros
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Podés dar de alta camionetas, furgones o motos aquí para controlar cuáles están
            disponibles y cuáles están en reparto. Recordá que también podés crear viajes sin
            vehículo asignado.
          </p>
          <button
            onClick={openCreate}
            className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Registrar primer vehículo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((vehicle) => (
            <div
              key={vehicle.id}
              className={`bg-white border rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-4 ${
                vehicle.active ? 'border-slate-200/90' : 'border-slate-200 opacity-65'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-slate-900 truncate">
                      {vehicle.name}
                    </h3>
                    {vehicle.plate ? (
                      <span className="inline-block mt-1 font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                        {vehicle.plate}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Sin patente</span>
                    )}
                  </div>
                  <VehicleStatusBadge status={vehicle.status} />
                </div>

                {!vehicle.active && (
                  <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-200 text-slate-600">
                    Inactivo
                  </span>
                )}

                {vehicle.notes && (
                  <p className="text-xs text-slate-500">{vehicle.notes}</p>
                )}

                {vehicle.activeTrip && (
                  <button
                    onClick={() =>
                      navigate(`/admin/reparto/viajes?tripId=${vehicle.activeTrip?.id}`)
                    }
                    className="w-full p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold flex items-center justify-between hover:bg-sky-100 transition-colors cursor-pointer"
                  >
                    <span>Asignado a {vehicle.activeTrip.number}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  onClick={() => void handleQuickToggleStatus(vehicle)}
                  disabled={Boolean(vehicle.activeTrip) || !vehicle.active}
                  title={
                    vehicle.activeTrip
                      ? 'Liberá el vehículo finalizando o cancelando el viaje activo'
                      : 'Cambiar estado operativo'
                  }
                  className="text-xs font-bold text-slate-600 hover:text-teal-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {vehicle.status === 'AVAILABLE'
                    ? 'Marcar en reparto'
                    : 'Marcar disponible'}
                </button>

                <button
                  onClick={() => openEdit(vehicle)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Crear / Editar Vehículo */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editing ? 'Editar Vehículo' : 'Registrar Nuevo Vehículo'}
          subtitle="Control de flota disponible o en reparto"
          maxWidth="md"
        >
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl font-semibold">
                {formError}
              </div>
            )}

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Nombre / Identificación *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Camioneta Kangoo 1, Furgón Blanco"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Patente (opcional)
              </label>
              <input
                type="text"
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder="Ej: AB123CD"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono uppercase focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                Notas / Capacidad (opcional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej: Capacidad 800 kg, refrigerada..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
              />
            </div>

            {editing && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Estado
                  </label>
                  <select
                    value={status}
                    disabled={Boolean(editing.activeTrip)}
                    onChange={(e) => setStatus(e.target.value as VehicleStatus)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold disabled:opacity-50"
                  >
                    <option value="AVAILABLE">Disponible</option>
                    <option value="IN_DELIVERY">En reparto</option>
                  </select>
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={active}
                      disabled={Boolean(editing.activeTrip)}
                      onChange={(e) => setActive(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    Vehículo activo
                  </label>
                </div>
              </div>
            )}

            {editing?.activeTrip && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-medium">
                Este vehículo está asignado al viaje {editing.activeTrip.number}. Para liberarlo o
                desactivarlo, finalizá o cancelá el viaje primero.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{editing ? 'Guardar Cambios' : 'Registrar Vehículo'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
