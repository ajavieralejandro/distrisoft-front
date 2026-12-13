import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import { Modal } from '@/components/Modal';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/Badge';
import { outstandingOf, paymentStatusOf } from '@/domain/payment';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type { DriverUser, Order, RouteManifest, Vehicle } from '@/types';

// Default center: Ciudad Autónoma de Buenos Aires
const DEFAULT_CENTER: [number, number] = [-34.6037, -58.3816];

export const AdminDistributionPage: React.FC = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());
  const [manifest, setManifest] = useState<RouteManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [manifestLoading, setManifestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'CARGA' | 'RUTA'>('CARGA');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CONFIRMED' | 'PREPARING'>('ALL');

  // Load to truck modal & trip creation states
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [loadSuccessBanner, setLoadSuccessBanner] = useState<{
    message: string;
    tripId: string;
    tripNumber: string;
  } | null>(null);

  const [availableVehicles, setAvailableVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<DriverUser[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [vehicleLabel, setVehicleLabel] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [driverName, setDriverName] = useState('');
  const [tripNotes, setTripNotes] = useState('');
  const [departImmediately, setDepartImmediately] = useState(false);

  // Map DOM reference
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const getOrderDisplay = (order: Order) => {
    if (order.orderNumber) {
      return order.orderNumber.startsWith('PED-')
        ? order.orderNumber
        : `PED-${order.orderNumber}`;
    }
    return order.id ? order.id.slice(0, 6).toUpperCase() : '—';
  };

  // Load available delivery orders
  const loadDeliveryOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await services.getDeliveryPool(0, 100);
      setOrders(res.items);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar los pedidos de reparto');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeliveryOrders();
  }, []);

  // Filter orders by search and status
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      const num = getOrderDisplay(o).toLowerCase();
      const client = o.commerceName.toLowerCase();
      const addr = (o.delivery.address || '').toLowerCase();
      const city = (o.delivery.city || '').toLowerCase();
      return num.includes(term) || client.includes(term) || addr.includes(term) || city.includes(term);
    });
  }, [orders, searchTerm, statusFilter]);

  // Orders selected as an ordered array
  const selectedOrdersList = useMemo(() => {
    return orders.filter((o) => selectedOrderIds.has(o.id));
  }, [orders, selectedOrderIds]);

  // Request manifest calculation whenever selection changes
  useEffect(() => {
    const ids = Array.from(selectedOrderIds);
    if (ids.length === 0) {
      setManifest(null);
      return;
    }

    let isCurrent = true;
    setManifestLoading(true);

    services
      .generateRouteManifest(ids)
      .then((data) => {
        if (isCurrent) setManifest(data);
      })
      .catch((err) => {
        console.error('Error generating manifest:', err);
      })
      .finally(() => {
        if (isCurrent) setManifestLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [selectedOrderIds]);

  // Initialize and update Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current).setView(DEFAULT_CENTER, 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const markersGroup = L.layerGroup().addTo(map);
      markersLayerRef.current = markersGroup;
      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;
    const markersGroup = markersLayerRef.current;
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();

    const bounds: [number, number][] = [];

    filteredOrders.forEach((order) => {
      const isSelected = selectedOrderIds.has(order.id);
      const selectedIndex = Array.from(selectedOrderIds).indexOf(order.id);

      // Resolve coordinates or fallback jitter around center for visual demonstration if unset
      let lat = order.delivery.latitude;
      let lng = order.delivery.longitude;

      if (lat == null || lng == null) {
        // Fallback: deterministic offset from center using order id hash so it displays on map
        const hash = order.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
        lat = DEFAULT_CENTER[0] + ((hash % 40) - 20) * 0.003;
        lng = DEFAULT_CENTER[1] + (((hash * 7) % 40) - 20) * 0.003;
      }

      bounds.push([lat, lng]);

      const markerHtml = isSelected
        ? `<div class="flex items-center justify-center w-8 h-8 rounded-full bg-emerald-600 text-white font-black text-xs shadow-lg ring-4 ring-white border-2 border-emerald-700 cursor-pointer animate-bounce">
             ${selectedIndex + 1}
           </div>`
        : `<div class="flex items-center justify-center w-7 h-7 rounded-full bg-amber-500 text-white font-black text-[10px] shadow-md ring-2 ring-white border border-amber-600 cursor-pointer hover:scale-110 transition-transform">
             <span class="truncate px-0.5">📦</span>
           </div>`;

      const icon = L.divIcon({
        className: 'custom-div-icon',
        html: markerHtml,
        iconSize: isSelected ? [32, 32] : [28, 28],
        iconAnchor: isSelected ? [16, 16] : [14, 14],
      });

      const marker = L.marker([lat, lng], { icon });

      const popupContent = `
        <div class="p-2 space-y-1.5 text-xs font-sans">
          <div class="flex items-center justify-between gap-2 font-bold text-slate-900 border-b pb-1">
            <span>${getOrderDisplay(order)}</span>
            <span class="text-amber-700 font-extrabold">${formatMoney(order.total)}</span>
          </div>
          <div>
            <p class="font-bold text-slate-800">${order.commerceName}</p>
            <p class="text-slate-500 text-[11px]">${order.delivery.address || 'Sin dirección'}, ${order.delivery.city || ''}</p>
            ${order.delivery.phone ? `<p class="text-slate-500 text-[11px]">📞 ${order.delivery.phone}</p>` : ''}
          </div>
          <div class="pt-1 flex items-center justify-between">
            <span class="text-slate-500">Pendiente: <b>${formatMoney(outstandingOf(order))}</b></span>
          </div>
        </div>
      `;

      marker.bindPopup(popupContent);
      marker.on('click', () => {
        toggleOrderSelection(order.id);
      });

      markersGroup.addLayer(marker);
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
    }

    return () => {
      // Keep map initialized across fast tab changes
    };
  }, [filteredOrders, selectedOrderIds]);

  const toggleOrderSelection = (id: string) => {
    setSelectedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    const allIds = new Set(filteredOrders.map((o) => o.id));
    setSelectedOrderIds(allIds);
  };

  const handleDeselectAll = () => {
    setSelectedOrderIds(new Set());
  };

  const handlePrint = () => {
    window.print();
  };

  const openLoadModal = async () => {
    setDispatchError(null);
    setSelectedVehicleId('');
    setVehicleLabel('');
    setSelectedDriverId('');
    setDriverName('');
    setTripNotes('');
    setDepartImmediately(false);
    setShowLoadModal(true);

    try {
      const [vehiclesRes, driversRes] = await Promise.all([
        services.listVehicles({ status: 'AVAILABLE' }),
        services.listDrivers(),
      ]);
      setAvailableVehicles(vehiclesRes);
      setDrivers(driversRes);
    } catch {
      // Opcional: si falla la carga auxiliar, igual se puede crear el viaje sin asignar
    }
  };

  const handleConfirmLoadToTruck = async () => {
    const orderedIds = Array.from(selectedOrderIds);
    if (orderedIds.length === 0) return;

    setIsDispatching(true);
    setDispatchError(null);
    try {
      const trip = await services.createTrip({
        orderIds: orderedIds,
        vehicleId: selectedVehicleId || undefined,
        vehicleLabel: !selectedVehicleId && vehicleLabel.trim() ? vehicleLabel.trim() : undefined,
        driverId: selectedDriverId || undefined,
        driverName: !selectedDriverId && driverName.trim() ? driverName.trim() : undefined,
        notes: tripNotes.trim() || undefined,
        departImmediately,
      });

      setShowLoadModal(false);
      setSelectedOrderIds(new Set());
      setManifest(null);
      setLoadSuccessBanner({
        message: `Viaje ${trip.number} creado: ${orderedIds.length} ${
          orderedIds.length === 1 ? 'pedido pasó' : 'pedidos pasaron'
        } a estado Despachado.${
          trip.vehicle ? ` Vehículo ${trip.vehicle.name} ahora figura En reparto.` : ''
        }`,
        tripId: trip.id,
        tripNumber: trip.number,
      });
      await loadDeliveryOrders();
    } catch (err: any) {
      setDispatchError(err?.message || 'Error al cargar pedidos en la camioneta');
    } finally {
      setIsDispatching(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top summary bar & refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Planificación y Carga en Camioneta
          </h2>
          <p className="text-xs text-slate-500">
            Seleccioná pedidos confirmados o en preparación. Al cargarlos, pasan automáticamente a Despachado.
          </p>
        </div>

        {/* Global summary badges & refresh */}
        <div className="flex items-center gap-3">
          <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-2 shadow-xs flex items-center gap-4 text-xs">
            <div>
              <span className="text-slate-400 block font-medium">Disponibles</span>
              <span className="font-black text-slate-800 text-sm">{orders.length} pedidos</span>
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div>
              <span className="text-teal-600 block font-bold">A Cargar</span>
              <span className="font-black text-teal-800 text-sm">
                {selectedOrderIds.size} {selectedOrderIds.size === 1 ? 'pedido' : 'pedidos'}
              </span>
            </div>
          </div>

          <button
            onClick={loadDeliveryOrders}
            title="Actualizar pedidos de reparto"
            className="p-2.5 bg-white border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shadow-xs"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loadSuccessBanner && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-emerald-900 text-sm">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-semibold text-xs sm:text-sm">{loadSuccessBanner.message}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                navigate(`/admin/reparto/viajes?tripId=${loadSuccessBanner.tripId}`)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer"
            >
              <span>Ver {loadSuccessBanner.tripNumber}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setLoadSuccessBanner(null)}
              className="p-1 text-emerald-600 hover:text-emerald-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-rose-800 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={loadDeliveryOrders}
            className="px-3 py-1 bg-white border border-rose-200 rounded-lg text-xs font-bold shadow-xs hover:bg-rose-100"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Main Grid: Left (Map & Orders) + Right (Truck Loading Sheet) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Map & Order Selector (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Interactive Map Box */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-teal-600" />
                <span className="font-bold text-slate-800">Mapa de Distribución</span>
                <span className="text-slate-400 font-normal">
                  (Clic en un punto para sumar a la ruta)
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> En ruta
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Pendiente
                </span>
              </div>
            </div>

            {/* Map Canvas */}
            <div
              ref={mapContainerRef}
              className="w-full h-80 sm:h-96 rounded-xl border border-slate-200 overflow-hidden z-10"
            />
          </div>

          {/* Orders Selector Section */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Pedidos Disponibles para Entrega ({filteredOrders.length})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSelectAll}
                  className="px-2.5 py-1 text-xs font-bold text-teal-700 hover:bg-teal-50 rounded-lg transition-colors cursor-pointer"
                >
                  Seleccionar todos
                </button>
                <span className="text-slate-300">|</span>
                <button
                  onClick={handleDeselectAll}
                  className="px-2.5 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Deseleccionar
                </button>
              </div>
            </div>

            {/* Filter Controls */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por cliente, pedido, calle o localidad..."
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:bg-white transition-all"
                />
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {(['ALL', 'CONFIRMED', 'PREPARING'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      statusFilter === st
                        ? 'bg-slate-800 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st === 'ALL' ? 'Todos' : st === 'CONFIRMED' ? 'Confirmados' : 'En prep.'}
                  </button>
                ))}
              </div>
            </div>

            {/* Orders List / Checklist */}
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto border border-slate-100 rounded-xl">
              {filteredOrders.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  <Package className="w-8 h-8 mx-auto mb-1 opacity-40" />
                  <p className="text-xs font-bold text-slate-600">No hay pedidos disponibles</p>
                  <p className="text-[11px] text-slate-400">
                    No se encontraron pedidos de entrega a domicilio con los filtros actuales.
                  </p>
                </div>
              ) : (
                filteredOrders.map((order) => {
                  const isChecked = selectedOrderIds.has(order.id);
                  const outstanding = outstandingOf(order);

                  return (
                    <div
                      key={order.id}
                      onClick={() => toggleOrderSelection(order.id)}
                      className={`p-3 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        isChecked ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}} // handled by parent div
                          className="mt-1 w-4 h-4 rounded text-teal-600 focus:ring-teal-500 border-slate-300 cursor-pointer"
                        />
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-xs text-slate-900 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                              {getOrderDisplay(order)}
                            </span>
                            <OrderStatusBadge status={order.status} />
                            <PaymentStatusBadge status={paymentStatusOf(order)} />
                          </div>
                          <p className="text-xs font-bold text-slate-800 truncate">
                            {order.commerceName}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                            {order.delivery.address || 'Sin dirección'}, {order.delivery.city || ''}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs font-black text-slate-800 block">
                          {formatMoney(order.total)}
                        </span>
                        {Number(outstanding) > 0 && (
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/60 block">
                            Cobrar: {formatMoney(outstanding)}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {order.items.length} {order.items.length === 1 ? 'ítem' : 'ítems'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Truck Manifest & Route Sheet (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs space-y-4">
            {/* Header with Print & Actions */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Hoja de Reparto</h3>
                  <p className="text-[11px] text-slate-400">
                    {selectedOrderIds.size} pedidos seleccionados
                  </p>
                </div>
              </div>

              {selectedOrderIds.size > 0 && (
                <button
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir
                </button>
              )}
            </div>

            {selectedOrderIds.size === 0 ? (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <Truck className="w-12 h-12 mx-auto text-slate-300 opacity-60" />
                <h4 className="text-sm font-bold text-slate-700">La camioneta está vacía</h4>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Seleccioná pedidos en el mapa o en el listado para calcular la carga de mercadería
                  y armar la ruta de paradas.
                </p>
              </div>
            ) : (
              <>
                {/* Primary Action Button: Proceder a Cargar en Camioneta */}
                <button
                  onClick={() => void openLoadModal()}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-teal-600 hover:bg-teal-700 text-white font-black text-xs sm:text-sm rounded-xl shadow-md shadow-teal-700/20 transition-all cursor-pointer"
                >
                  <Truck className="w-4 h-4" />
                  <span>Proceder a Cargar en la Camioneta ({selectedOrderIds.size})</span>
                </button>

                {/* Summary Metrics of the Route */}
                {manifest && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 bg-emerald-50/70 border border-emerald-200/80 rounded-xl">
                      <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                        Unidades a Cargar
                      </span>
                      <span className="text-xl font-black text-emerald-950 tabular-nums">
                        {manifest.summary.totalUnits}
                      </span>
                      <span className="text-[10px] text-emerald-700/90 block mt-0.5">
                        {manifest.loadItems.length} productos diferentes
                      </span>
                    </div>

                    <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl">
                      <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
                        Cobranzas en Destino
                      </span>
                      <span className="text-xl font-black text-amber-950 tabular-nums">
                        {manifest.summary.totalToCollect.formatted}
                      </span>
                      <span className="text-[10px] text-amber-700/90 block mt-0.5">
                        Total ruta: {manifest.summary.totalAmount.formatted}
                      </span>
                    </div>
                  </div>
                )}

                {/* Tabs: Picking / Route */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                  <button
                    onClick={() => setActiveTab('CARGA')}
                    className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeTab === 'CARGA'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    📦 Carga de Camioneta
                  </button>
                  <button
                    onClick={() => setActiveTab('RUTA')}
                    className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeTab === 'RUTA'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    📍 Hoja de Ruta ({selectedOrderIds.size})
                  </button>
                </div>

                {manifestLoading && (
                  <div className="p-6 text-center text-xs text-slate-400">
                    <RefreshCw className="w-5 h-5 mx-auto mb-2 animate-spin text-teal-600" />
                    Calculando consolidado de carga...
                  </div>
                )}

                {/* Tab 1: Loading / Picking Sheet */}
                {!manifestLoading && activeTab === 'CARGA' && manifest && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500 px-1 font-semibold">
                      <span>Producto / SKU</span>
                      <span>Total a Cargar</span>
                    </div>

                    <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl max-h-96 overflow-y-auto">
                      {manifest.loadItems.map((item) => (
                        <div
                          key={item.productId}
                          className="p-2.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 truncate">{item.name}</p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              SKU: {item.sku} · en {item.ordersCount}{' '}
                              {item.ordersCount === 1 ? 'pedido' : 'pedidos'}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-sm font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 tabular-nums">
                              {item.totalQuantity} {item.unit}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tab 2: Delivery Stops */}
                {!manifestLoading && activeTab === 'RUTA' && manifest && (
                  <div className="space-y-2">
                    <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl max-h-96 overflow-y-auto">
                      {manifest.stops.map((stop) => (
                        <div
                          key={stop.orderId}
                          className="p-3 text-xs hover:bg-slate-50 transition-colors space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                              <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] font-black">
                                {stop.stopNumber}
                              </span>
                              {stop.orderNumber}
                            </span>
                            {Number(stop.toCollect.amount) > 0 ? (
                              <span className="font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                Cobrar: {stop.toCollect.formatted}
                              </span>
                            ) : (
                              <span className="font-bold text-emerald-700 text-[11px]">
                                Ya Cobrado
                              </span>
                            )}
                          </div>

                          <div className="text-slate-800 font-semibold pl-6.5">
                            {stop.commerceName}
                          </div>
                          <div className="text-slate-500 text-[11px] pl-6.5">
                            📍 {stop.address || 'Sin dirección'}, {stop.city || ''}
                          </div>
                          {stop.phone && (
                            <div className="text-slate-500 text-[11px] pl-6.5">
                              📞 {stop.phone} {stop.recipient ? `(${stop.recipient})` : ''}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal: Load to Truck */}
      {showLoadModal && (
        <Modal
          isOpen={showLoadModal}
          onClose={() => setShowLoadModal(false)}
          title="Confirmar Carga en la Camioneta"
          subtitle="Preparación y despacho de pedidos seleccionados para entrega"
          maxWidth="lg"
        >
          <div className="space-y-4">
            <div className="p-4 bg-teal-50/70 border border-teal-200 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-teal-900 font-bold text-sm">
                <Truck className="w-5 h-5 text-teal-700" />
                <span>Resumen de la Carga</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="bg-white p-2.5 rounded-lg border border-teal-100">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Pedidos</span>
                  <span className="text-base font-black text-slate-800">{selectedOrdersList.length}</span>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-teal-100">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Bultos / Unidades</span>
                  <span className="text-base font-black text-emerald-700">{manifest?.summary.totalUnits ?? 0}</span>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-teal-100">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">A Cobrar en Ruta</span>
                  <span className="text-base font-black text-amber-700">{manifest?.summary.totalToCollect.formatted ?? '$ 0,00'}</span>
                </div>
              </div>
            </div>

            {dispatchError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{dispatchError}</span>
              </div>
            )}

            <div className="text-xs text-slate-600 space-y-1.5">
              <p>
                Al confirmar, se creará un <b>Viaje</b> y todos los pedidos seleccionados pasarán
                automáticamente de <b>Confirmado / En Preparación</b> al estado <b>Despachado</b>.
              </p>
              <p className="text-slate-400">
                La asignación de vehículo y repartidor es opcional: podés dejarlos sin asignar y
                completarlos luego desde la sección Viajes.
              </p>
            </div>

            {/* Asignación opcional de vehículo y chofer */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5">
                <label className="block font-bold uppercase tracking-wider text-slate-700">
                  Vehículo disponible (opcional)
                </label>
                <select
                  value={selectedVehicleId}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-teal-500 focus:bg-white"
                >
                  <option value="">Sin vehículo asignado</option>
                  {availableVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.plate ? `(${v.plate})` : ''}
                    </option>
                  ))}
                </select>
                {!selectedVehicleId && (
                  <input
                    type="text"
                    value={vehicleLabel}
                    onChange={(e) => setVehicleLabel(e.target.value)}
                    placeholder="O etiqueta libre (ej: Flete externo)"
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold uppercase tracking-wider text-slate-700">
                  Repartidor (opcional)
                </label>
                <select
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-teal-500 focus:bg-white"
                >
                  <option value="">Sin chofer asignado</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.displayName} ({d.email})
                    </option>
                  ))}
                </select>
                {!selectedDriverId && (
                  <input
                    type="text"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder="O nombre de chofer eventual"
                    className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500"
                  />
                )}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <input
                type="text"
                value={tripNotes}
                onChange={(e) => setTripNotes(e.target.value)}
                placeholder="Notas del viaje (opcional, ej: Zona Norte turno mañana)"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-teal-500 focus:bg-white"
              />
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={departImmediately}
                  onChange={(e) => setDepartImmediately(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                Iniciar viaje inmediatamente (estado En viaje)
              </label>
            </div>

            <div className="border border-slate-200 rounded-xl max-h-48 overflow-y-auto divide-y divide-slate-100">
              {selectedOrdersList.map((ord, idx) => (
                <div key={ord.id} className="p-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <span className="font-bold text-slate-800 truncate block">{ord.commerceName}</span>
                      <span className="text-[10px] text-slate-400 truncate block">
                        {ord.delivery.address || 'Sin dirección'}, {ord.delivery.city || ''}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold text-slate-700 block">{formatMoney(ord.total)}</span>
                    <span className="text-[10px] text-slate-400">{ord.items.length} ítems</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowLoadModal(false)}
                disabled={isDispatching}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl text-xs sm:text-sm cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmLoadToTruck}
                disabled={isDispatching}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs sm:text-sm transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isDispatching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Cargando en Camioneta...</span>
                  </>
                ) : (
                  <>
                    <Truck className="w-4 h-4" />
                    <span>Confirmar Carga en Camioneta</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
