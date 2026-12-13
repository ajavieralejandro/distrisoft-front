import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Loader2,
  MapPin,
  Play,
  RefreshCw,
  Route as RouteIcon,
  Settings2,
  Trash2,
  Truck,
  User,
  XCircle,
} from 'lucide-react';

import {
  PaymentStatusBadge,
  TripStatusBadge,
  TripStopStatusBadge,
} from '@/components/Badge';
import { Modal } from '@/components/Modal';
import { formatDateTime } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type {
  DeliveryTripDetail,
  DeliveryTripStatus,
  DeliveryTripSummary,
  DriverUser,
  PaymentMethod,
  TripStop,
  Vehicle,
} from '@/types';

export const AdminTripsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [trips, setTrips] = useState<DeliveryTripSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | DeliveryTripStatus>('ALL');
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedTripId, setSelectedTripId] = useState<string | null>(
    searchParams.get('tripId'),
  );
  const [detail, setDetail] = useState<DeliveryTripDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<'STOPS' | 'STOCK'>('STOPS');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modales de operación sobre paradas y viaje
  const [deliverStop, setDeliverStop] = useState<TripStop | null>(null);
  const [deliverAmount, setDeliverAmount] = useState('');
  const [deliverMethod, setDeliverMethod] = useState<PaymentMethod>('CASH');

  const [failStopTarget, setFailStopTarget] = useState<TripStop | null>(null);
  const [failReason, setFailReason] = useState('');

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<DriverUser[]>([]);
  const [assignVehicleId, setAssignVehicleId] = useState('');
  const [assignVehicleLabel, setAssignVehicleLabel] = useState('');
  const [assignDriverId, setAssignDriverId] = useState('');
  const [assignDriverName, setAssignDriverName] = useState('');

  const loadTrips = async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const res = await services.listTrips({
        status: statusFilter,
        size: 50,
      });
      setTrips(res.items);
      if (!selectedTripId && res.items.length > 0) {
        setSelectedTripId(res.items[0].id);
      }
    } catch (err: any) {
      setListError(err?.message || 'Error al cargar los viajes.');
    } finally {
      setLoadingList(false);
    }
  };

  const loadTripDetail = async (id: string) => {
    setLoadingDetail(true);
    setActionError(null);
    try {
      const data = await services.getTrip(id);
      setDetail(data);
    } catch (err: any) {
      setActionError(err?.message || 'No se pudo cargar el detalle del viaje.');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    void loadTrips();
  }, [statusFilter]);

  useEffect(() => {
    const paramTripId = searchParams.get('tripId');
    if (paramTripId && paramTripId !== selectedTripId) {
      setSelectedTripId(paramTripId);
    }
  }, [searchParams]);

  useEffect(() => {
    if (selectedTripId) {
      void loadTripDetail(selectedTripId);
    } else {
      setDetail(null);
    }
  }, [selectedTripId]);

  const handleSelectTrip = (id: string) => {
    setSelectedTripId(id);
    setActionMessage(null);
    setActionError(null);
    setSearchParams({ tripId: id });
  };

  const refreshBoth = async (tripId?: string) => {
    await loadTrips();
    const targetId = tripId ?? selectedTripId;
    if (targetId) {
      await loadTripDetail(targetId);
    }
  };

  const handleDepart = async () => {
    if (!detail) return;
    setActionBusy(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const updated = await services.departTrip(detail.id);
      setDetail(updated);
      setActionMessage(`Viaje ${updated.number} iniciado (En viaje).`);
      await loadTrips();
    } catch (err: any) {
      setActionError(err?.message || 'No se pudo iniciar el viaje.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCompleteTrip = async () => {
    if (!detail) return;
    setActionBusy(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const updated = await services.completeTrip(detail.id);
      setDetail(updated);
      setActionMessage(
        `Viaje ${updated.number} finalizado.${
          updated.vehicle ? ` Vehículo ${updated.vehicle.name} liberado a Disponible.` : ''
        }`,
      );
      await loadTrips();
    } catch (err: any) {
      setActionError(err?.message || 'No se pudo finalizar el viaje.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelTrip = async () => {
    if (!detail) return;
    if (
      !window.confirm(
        `¿Cancelar ${detail.number}? Todos los pedidos despachados volverán a En Preparación.`,
      )
    ) {
      return;
    }
    setActionBusy(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const updated = await services.cancelTrip(detail.id);
      setDetail(updated);
      setActionMessage(`Viaje ${updated.number} cancelado. Pedidos devueltos al pool.`);
      await loadTrips();
    } catch (err: any) {
      setActionError(err?.message || 'No se pudo cancelar el viaje.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleLoadCheck = async (productId: string, currentChecked: boolean) => {
    if (!detail) return;
    try {
      const updated = await services.updateTripLoadCheck(detail.id, [
        { productId, checked: !currentChecked },
      ]);
      setDetail(updated);
    } catch (err: any) {
      setActionError(err?.message || 'No se pudo actualizar el checklist de carga.');
    }
  };

  const handleRemoveStop = async (orderId: string, orderNumber: string) => {
    if (!detail) return;
    if (!window.confirm(`¿Quitar ${orderNumber} de ${detail.number} y devolverlo al pool?`)) {
      return;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      const updated = await services.removeOrderFromTrip(detail.id, orderId);
      setDetail(updated);
      setActionMessage(`${orderNumber} retirado del viaje y devuelto a En Preparación.`);
      await loadTrips();
    } catch (err: any) {
      setActionError(err?.message || 'No se pudo quitar el pedido del viaje.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmDeliverStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverStop || !detail) return;
    setActionBusy(true);
    setActionError(null);
    try {
      await services.completeDelivery(
        deliverStop.orderId,
        deliverAmount.trim() || undefined,
        deliverMethod,
      );
      setDeliverStop(null);
      setDeliverAmount('');
      setActionMessage(`Entrega de ${deliverStop.orderNumber} completada.`);
      await refreshBoth(detail.id);
    } catch (err: any) {
      setActionError(err?.message || 'No se pudo completar la entrega.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmFailStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!failStopTarget || !detail || !failReason.trim()) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const updated = await services.failTripStop(
        detail.id,
        failStopTarget.orderId,
        failReason.trim(),
      );
      setDetail(updated);
      setFailStopTarget(null);
      setFailReason('');
      setActionMessage(
        `${failStopTarget.orderNumber} marcado como no entregado. Volvió a sucursal (En Preparación) y quedó registrado en su historial.`,
      );
      await loadTrips();
    } catch (err: any) {
      setActionError(err?.message || 'No se pudo registrar el intento fallido.');
    } finally {
      setActionBusy(false);
    }
  };

  const openAssignModal = async () => {
    if (!detail) return;
    setAssignVehicleId(detail.vehicle?.id || '');
    setAssignVehicleLabel(detail.vehicle ? '' : detail.vehicleLabel || '');
    setAssignDriverId(detail.driver?.id || '');
    setAssignDriverName(detail.driver ? '' : detail.driverName || '');
    setAssignModalOpen(true);

    try {
      const [vehList, drvList] = await Promise.all([
        services.listVehicles(),
        services.listDrivers(),
      ]);
      setVehicles(
        vehList.filter(
          (v) => v.status === 'AVAILABLE' || v.id === detail.vehicle?.id,
        ),
      );
      setDrivers(drvList);
    } catch {
      // ignore auxiliary load failure
    }
  };

  const handleSubmitAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const updated = await services.assignTrip(detail.id, {
        vehicleId: assignVehicleId || null,
        vehicleLabel: !assignVehicleId ? assignVehicleLabel.trim() || null : undefined,
        driverId: assignDriverId || null,
        driverName: !assignDriverId ? assignDriverName.trim() || null : undefined,
      });
      setDetail(updated);
      setAssignModalOpen(false);
      setActionMessage(`Asignación de ${updated.number} actualizada.`);
      await loadTrips();
    } catch (err: any) {
      setActionError(err?.message || 'No se pudo actualizar la asignación.');
    } finally {
      setActionBusy(false);
    }
  };

  const openGoogleMaps = (stop: TripStop) => {
    const query =
      stop.latitude != null && stop.longitude != null
        ? `${stop.latitude},${stop.longitude}`
        : encodeURIComponent(`${stop.address || ''} ${stop.city || ''}`.trim());
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  };

  return (
    <div className="space-y-4">
      {/* Filtros superiores */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: 'Todos' },
              { id: 'LOADING', label: 'En carga' },
              { id: 'IN_TRANSIT', label: 'En viaje' },
              { id: 'COMPLETED', label: 'Finalizados' },
              { id: 'CANCELLED', label: 'Cancelados' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                statusFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => void refreshBoth()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-bold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {listError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{listError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Lista de Viajes (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Viajes ({trips.length})
            </h2>
          </div>

          {loadingList ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              <Loader2 className="w-5 h-5 mx-auto mb-2 animate-spin text-teal-600" />
              Cargando viajes...
            </div>
          ) : trips.length === 0 ? (
            <div className="p-8 text-center text-slate-400 space-y-1.5">
              <RouteIcon className="w-8 h-8 mx-auto opacity-40" />
              <p className="text-xs font-bold text-slate-600">No hay viajes en este estado</p>
              <p className="text-[11px]">
                Armá un viaje cargando pedidos desde "Planificar y Cargar".
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[650px] overflow-y-auto">
              {trips.map((trip) => {
                const isSelected = trip.id === selectedTripId;
                return (
                  <button
                    key={trip.id}
                    onClick={() => handleSelectTrip(trip.id)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer space-y-2 ${
                      isSelected ? 'bg-teal-50/80 border-l-4 border-teal-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-black text-sm text-slate-900">
                        {trip.number}
                      </span>
                      <TripStatusBadge status={trip.status} />
                    </div>

                    <div className="text-xs text-slate-600 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate font-semibold">
                          {trip.vehicle
                            ? `${trip.vehicle.name}${trip.vehicle.plate ? ` (${trip.vehicle.plate})` : ''}`
                            : trip.vehicleLabel || 'Sin vehículo asignado'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {trip.driver?.displayName || trip.driverName || 'Sin chofer asignado'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                      <span className="text-slate-500 font-semibold">
                        {trip.counts.deliveredStops}/{trip.counts.totalStops} entregadas ·{' '}
                        {trip.counts.unitsOnVehicle} u. en ruta
                      </span>
                      <span className="font-bold text-amber-700">
                        {formatMoney(trip.totals.totalToCollect)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Detalle del Viaje (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {!selectedTripId ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-12 text-center text-slate-400 space-y-2">
              <Truck className="w-10 h-10 mx-auto opacity-40" />
              <p className="text-sm font-bold text-slate-700">Seleccioná un viaje</p>
              <p className="text-xs">
                Elegí un viaje del listado para ver sus paradas, controlar stock arriba de la
                camioneta y registrar entregas o devoluciones.
              </p>
            </div>
          ) : loadingDetail && !detail ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-12 text-center text-slate-400 text-xs">
              <Loader2 className="w-6 h-6 mx-auto mb-2 animate-spin text-teal-600" />
              Cargando detalle del viaje...
            </div>
          ) : detail ? (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs space-y-5">
              {/* Cabecera viaje */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-xl font-black font-mono text-slate-900">
                      {detail.number}
                    </h2>
                    <TripStatusBadge status={detail.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    Creado: {formatDateTime(detail.createdAt)}
                    {detail.dispatchedAt ? ` · Salió: ${formatDateTime(detail.dispatchedAt)}` : ''}
                    {detail.completedAt ? ` · Cerrado: ${formatDateTime(detail.completedAt)}` : ''}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-xs pt-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 font-semibold text-slate-700">
                      <Truck className="w-3.5 h-3.5 text-teal-600" />
                      {detail.vehicle
                        ? `${detail.vehicle.name}${detail.vehicle.plate ? ` (${detail.vehicle.plate})` : ''}`
                        : detail.vehicleLabel || 'Sin vehículo asignado'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 font-semibold text-slate-700">
                      <User className="w-3.5 h-3.5 text-teal-600" />
                      {detail.driver?.displayName || detail.driverName || 'Sin chofer asignado'}
                    </span>
                  </div>
                  {detail.notes && (
                    <p className="text-xs text-slate-500 italic pt-1">Nota: {detail.notes}</p>
                  )}
                </div>

                {/* Acciones principales */}
                <div className="flex flex-wrap items-center gap-2">
                  {(detail.status === 'LOADING' || detail.status === 'IN_TRANSIT') && (
                    <button
                      onClick={() => void openAssignModal()}
                      disabled={actionBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      Asignar
                    </button>
                  )}

                  {detail.status === 'LOADING' && (
                    <>
                      <button
                        onClick={() => void handleDepart()}
                        disabled={actionBusy || detail.counts.pendingStops === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Salir a repartir
                      </button>
                      <button
                        onClick={() => void handleCancelTrip()}
                        disabled={actionBusy}
                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancelar
                      </button>
                    </>
                  )}

                  {(detail.status === 'LOADING' || detail.status === 'IN_TRANSIT') &&
                    detail.counts.pendingStops === 0 && (
                      <button
                        onClick={() => void handleCompleteTrip()}
                        disabled={actionBusy}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Finalizar Viaje y Liberar Vehículo
                      </button>
                    )}
                </div>
              </div>

              {actionMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{actionMessage}</span>
                </div>
              )}

              {actionError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Resumen numérico */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Paradas
                  </span>
                  <span className="text-lg font-black text-slate-900">
                    {detail.counts.deliveredStops}/{detail.counts.totalStops}
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    {detail.counts.pendingStops} pend. · {detail.counts.failedStops} fallidas
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/80">
                  <span className="text-[10px] font-bold uppercase text-sky-700 block">
                    Stock en Camioneta
                  </span>
                  <span className="text-lg font-black text-sky-950">
                    {detail.counts.unitsOnVehicle} u.
                  </span>
                  <span className="block text-[11px] text-sky-700">
                    {detail.counts.unitsDelivered} entreg. · {detail.counts.unitsReturned} devueltas
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                  <span className="text-[10px] font-bold uppercase text-amber-700 block">
                    Pendiente Cobro
                  </span>
                  <span className="text-lg font-black text-amber-950">
                    {formatMoney(detail.totals.totalToCollect)}
                  </span>
                  <span className="block text-[11px] text-amber-700">
                    Total carga: {formatMoney(detail.totals.totalAmount)}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                  <span className="text-[10px] font-bold uppercase text-emerald-700 block">
                    Cobrado en Viaje
                  </span>
                  <span className="text-lg font-black text-emerald-950">
                    {formatMoney(detail.totals.collectedDuringTrip)}
                  </span>
                  <span className="block text-[10px] text-emerald-800">
                    Ef: {formatMoney(detail.totals.collectedByMethod.CASH)} · Tr:{' '}
                    {formatMoney(detail.totals.collectedByMethod.TRANSFER)}
                  </span>
                </div>
              </div>

              {/* Sub-tabs: Paradas vs Stock y Checklist */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  onClick={() => setDetailTab('STOPS')}
                  className={`flex-1 py-2 rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    detailTab === 'STOPS'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Puntos de Despacho ({detail.stops.length})
                </button>
                <button
                  onClick={() => setDetailTab('STOCK')}
                  className={`flex-1 py-2 rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    detailTab === 'STOCK'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Control de Stock y Carga ({detail.loadItems.length})
                </button>
              </div>

              {/* Tab 1: Paradas */}
              {detailTab === 'STOPS' && (
                <div className="space-y-3">
                  {detail.stops.map((stop) => (
                    <div
                      key={stop.id}
                      className="p-4 border border-slate-200 rounded-2xl space-y-2.5 bg-slate-50/40"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-black inline-flex items-center justify-center">
                            {stop.stopNumber}
                          </span>
                          <span className="font-mono font-bold text-xs px-2 py-0.5 bg-white border border-slate-200 rounded">
                            {stop.orderNumber}
                          </span>
                          <span className="font-black text-sm text-slate-900">
                            {stop.commerceName}
                          </span>
                          <TripStopStatusBadge status={stop.status} />
                          <PaymentStatusBadge status={stop.paymentStatus} />
                        </div>

                        <div className="text-right text-xs">
                          <span className="font-black text-slate-900 block">
                            Total: {formatMoney(stop.total)}
                          </span>
                          {Number(stop.toCollect) > 0 && stop.status === 'PENDING' && (
                            <span className="font-bold text-amber-700">
                              A cobrar: {formatMoney(stop.toCollect)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1 pl-8">
                        <span>
                          📍 {stop.address || 'Sin dirección'}
                          {stop.city ? `, ${stop.city}` : ''}
                        </span>
                        {stop.phone && <span>📞 {stop.phone}</span>}
                        {stop.references && <span>Ref: {stop.references}</span>}
                        <span>{stop.itemsCount} ítems</span>
                      </div>

                      {stop.status === 'FAILED' && stop.failureReason && (
                        <div className="ml-8 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
                          <b>No recibido (devuelto a sucursal):</b> {stop.failureReason}
                          {stop.failedAt ? ` · ${formatDateTime(stop.failedAt)}` : ''}
                        </div>
                      )}

                      <div className="pl-8 flex flex-wrap items-center gap-2 pt-1">
                        <button
                          onClick={() => openGoogleMaps(stop)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Maps
                        </button>

                        {stop.status === 'PENDING' &&
                          (detail.status === 'LOADING' || detail.status === 'IN_TRANSIT') && (
                            <>
                              <button
                                onClick={() => {
                                  setDeliverStop(stop);
                                  setDeliverAmount(stop.toCollect);
                                  setDeliverMethod('CASH');
                                }}
                                disabled={actionBusy}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Entregar y Cobrar
                              </button>

                              <button
                                onClick={() => {
                                  setFailStopTarget(stop);
                                  setFailReason('');
                                }}
                                disabled={actionBusy}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                No entregado
                              </button>

                              {detail.status === 'LOADING' && (
                                <button
                                  onClick={() =>
                                    void handleRemoveStop(stop.orderId, stop.orderNumber)
                                  }
                                  disabled={actionBusy}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg text-xs font-bold ml-auto cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Quitar del viaje
                                </button>
                              )}
                            </>
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 2: Stock y Checklist */}
              {detailTab === 'STOCK' && (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="p-3">Cargado</th>
                        <th className="p-3">Producto / SKU</th>
                        <th className="p-3 text-right">Total Carga</th>
                        <th className="p-3 text-right">En Camioneta</th>
                        <th className="p-3 text-right">Entregado</th>
                        <th className="p-3 text-right">A Devolver</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detail.loadItems.map((item) => (
                        <tr key={item.productId} className="hover:bg-slate-50/70">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={item.checked}
                              disabled={
                                detail.status === 'COMPLETED' || detail.status === 'CANCELLED'
                              }
                              onChange={() =>
                                void handleToggleLoadCheck(item.productId, item.checked)
                              }
                              className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                            />
                          </td>
                          <td className="p-3">
                            <p
                              className={`font-bold text-slate-800 ${
                                item.checked ? 'line-through text-slate-400' : ''
                              }`}
                            >
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {item.sku} · {item.unit} · {item.ordersCount} pedido(s)
                            </p>
                          </td>
                          <td className="p-3 text-right font-bold text-slate-700 tabular-nums">
                            {item.loadedQuantity}
                          </td>
                          <td className="p-3 text-right font-black text-sky-700 tabular-nums">
                            {item.onVehicleQuantity}
                          </td>
                          <td className="p-3 text-right font-bold text-emerald-700 tabular-nums">
                            {item.deliveredQuantity}
                          </td>
                          <td className="p-3 text-right font-bold text-rose-700 tabular-nums">
                            {item.returnedQuantity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Modal Entregar Parada */}
      {deliverStop && (
        <Modal
          isOpen={Boolean(deliverStop)}
          onClose={() => setDeliverStop(null)}
          title={`Entregar ${deliverStop.orderNumber}`}
          subtitle={deliverStop.commerceName}
          maxWidth="md"
        >
          <form onSubmit={handleConfirmDeliverStop} className="space-y-4 text-xs">
            <p className="text-slate-600">
              Al confirmar, el pedido pasará a <b>Entregado</b> y se descontará del stock arriba de
              la camioneta.
            </p>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Importe cobrado en entrega (opcional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={deliverAmount}
                onChange={(e) => setDeliverAmount(e.target.value)}
                placeholder="0.00 si queda en cuenta corriente"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Pendiente del pedido: {formatMoney(deliverStop.toCollect)}
              </span>
            </div>

            {Number(deliverAmount) > 0 && (
              <div>
                <label className="block font-bold uppercase text-slate-700 mb-1">
                  Medio de pago
                </label>
                <select
                  value={deliverMethod}
                  onChange={(e) => setDeliverMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold"
                >
                  <option value="CASH">Efectivo</option>
                  <option value="TRANSFER">Transferencia</option>
                  <option value="CARD">Tarjeta</option>
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeliverStop(null)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {actionBusy ? 'Guardando...' : 'Confirmar Entrega'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Parada No Entregada */}
      {failStopTarget && (
        <Modal
          isOpen={Boolean(failStopTarget)}
          onClose={() => setFailStopTarget(null)}
          title={`Marcar ${failStopTarget.orderNumber} como No Entregado`}
          subtitle={failStopTarget.commerceName}
          maxWidth="md"
        >
          <form onSubmit={handleConfirmFailStop} className="space-y-4 text-xs">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
              El pedido volverá a la sucursal en estado <b>En Preparación</b> y quedará asentado en
              su historial que pasaron a entregarlo y no fue recibido. La mercadería figurará como{' '}
              <b>A devolver</b> en este viaje.
            </div>
            <div>
              <label className="block font-bold uppercase text-slate-700 mb-1">
                Motivo del intento fallido *
              </label>
              <textarea
                rows={3}
                required
                minLength={3}
                value={failReason}
                onChange={(e) => setFailReason(e.target.value)}
                placeholder="Ej: Local cerrado, no había persona responsable para recibir..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setFailStopTarget(null)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={actionBusy || failReason.trim().length < 3}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {actionBusy ? 'Registrando...' : 'Registrar Devolución a Sucursal'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal Asignar Vehículo / Chofer */}
      {assignModalOpen && detail && (
        <Modal
          isOpen={assignModalOpen}
          onClose={() => setAssignModalOpen(false)}
          title={`Asignar Transporte y Chofer — ${detail.number}`}
          subtitle="Podés dejar sin asignar o cambiar vehículo/repartidor en cualquier momento"
          maxWidth="md"
        >
          <form onSubmit={handleSubmitAssign} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="block font-bold uppercase text-slate-700">
                Vehículo (disponibles o actual)
              </label>
              <select
                value={assignVehicleId}
                onChange={(e) => setAssignVehicleId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold"
              >
                <option value="">Sin vehículo asignado</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} {v.plate ? `(${v.plate})` : ''}
                  </option>
                ))}
              </select>
              {!assignVehicleId && (
                <input
                  type="text"
                  value={assignVehicleLabel}
                  onChange={(e) => setAssignVehicleLabel(e.target.value)}
                  placeholder="Etiqueta libre opcional (ej: Flete externo)"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold uppercase text-slate-700">
                Repartidor (DRIVER)
              </label>
              <select
                value={assignDriverId}
                onChange={(e) => setAssignDriverId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold"
              >
                <option value="">Sin chofer asignado</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.displayName} ({d.email})
                  </option>
                ))}
              </select>
              {!assignDriverId && (
                <input
                  type="text"
                  value={assignDriverName}
                  onChange={(e) => setAssignDriverName(e.target.value)}
                  placeholder="Nombre libre opcional"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                />
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl cursor-pointer disabled:opacity-50"
              >
                {actionBusy ? 'Guardando...' : 'Guardar Asignación'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
