import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Boxes,
  ExternalLink,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  Truck,
} from 'lucide-react';

import { TripStatusBadge } from '@/components/Badge';
import { services } from '@/services';
import type { StockInTransitSummary } from '@/types';

export const AdminStockInTransitPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<StockInTransitSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'BY_TRANSPORT' | 'BY_PRODUCT'>('BY_TRANSPORT');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await services.getStockInTransit();
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar el control de stock en transporte.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Viajes Activos
            </span>
            <span className="text-2xl font-black text-slate-900 tabular-nums">
              {data?.activeTripsCount ?? 0}
            </span>
          </div>
          <div className="p-2.5 bg-slate-100 text-slate-600 rounded-xl">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-sky-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-sky-700 block">
              Unidades en Transporte
            </span>
            <span className="text-2xl font-black text-sky-950 tabular-nums">
              {data?.totalUnitsOnVehicles ?? 0}
            </span>
          </div>
          <div className="p-2.5 bg-sky-50 text-sky-600 rounded-xl">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-rose-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-rose-700 block">
              Devolución a Sucursal
            </span>
            <span className="text-2xl font-black text-rose-900 tabular-nums">
              {data?.totalUnitsReturning ?? 0}
            </span>
          </div>
          <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
            <RotateCcw className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Switch de vistas */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setViewMode('BY_TRANSPORT')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              viewMode === 'BY_TRANSPORT'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Por Medio de Transporte / Viaje
          </button>
          <button
            onClick={() => setViewMode('BY_PRODUCT')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              viewMode === 'BY_PRODUCT'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Consolidado por Producto vs. Depósito
          </button>
        </div>

        <button
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-bold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center text-slate-400 text-xs">
          <Loader2 className="w-6 h-6 mx-auto mb-2 animate-spin text-teal-600" />
          Calculando mercadería en tránsito...
        </div>
      ) : !data || data.activeTripsCount === 0 ? (
        <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center space-y-2">
          <Package className="w-10 h-10 mx-auto text-slate-300" />
          <h3 className="text-sm font-bold text-slate-800">
            No hay stock en tránsito actualmente
          </h3>
          <p className="text-xs text-slate-500">
            Cuando cargues pedidos en un viaje, vas a poder controlar acá las unidades arriba de
            cada camioneta o transporte en tiempo real.
          </p>
        </div>
      ) : viewMode === 'BY_TRANSPORT' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {data.byTransport.map((transport) => (
            <div
              key={transport.tripId}
              className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs space-y-4"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-black text-base text-slate-900">
                      {transport.tripNumber}
                    </span>
                    <TripStatusBadge status={transport.status} />
                  </div>
                  <p className="text-xs font-bold text-slate-700">
                    🚚 {transport.vehicleName || 'Sin vehículo asignado'}
                    {transport.vehiclePlate ? ` (${transport.vehiclePlate})` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Chofer: {transport.driverName || 'Sin chofer asignado'} ·{' '}
                    {transport.pendingStops} parada(s) pendientes · {transport.failedStops}{' '}
                    devolución(es)
                  </p>
                </div>

                <button
                  onClick={() =>
                    navigate(`/admin/reparto/viajes?tripId=${transport.tripId}`)
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded-xl text-xs font-bold cursor-pointer shrink-0"
                >
                  Ver viaje
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl">
                {transport.products.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400 text-center">
                    Sin mercadería pendiente arriba del transporte.
                  </p>
                ) : (
                  transport.products.map((prod) => (
                    <div
                      key={prod.productId}
                      className="p-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">{prod.name}</p>
                        <p className="text-[10px] font-mono text-slate-400">
                          {prod.sku} · {prod.unit}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 font-black tabular-nums">
                          {prod.onVehicleQuantity} en ruta
                        </span>
                        {prod.returnedQuantity > 0 && (
                          <span className="px-2 py-0.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-black tabular-nums">
                            {prod.returnedQuantity} dev.
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
              <tr>
                <th className="p-3.5">Producto / SKU</th>
                <th className="p-3.5 text-right">Stock Depósito</th>
                <th className="p-3.5 text-right">En Transporte</th>
                <th className="p-3.5 text-right">A Devolver</th>
                <th className="p-3.5">Distribución por Viaje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.byProduct.map((prod) => (
                <tr key={prod.productId} className="hover:bg-slate-50/70">
                  <td className="p-3.5">
                    <p className="font-bold text-slate-900">{prod.name}</p>
                    <p className="text-[11px] font-mono text-slate-400">
                      {prod.sku} · {prod.unit}
                    </p>
                  </td>
                  <td className="p-3.5 text-right font-bold text-slate-700 tabular-nums">
                    {prod.warehouseStock}
                  </td>
                  <td className="p-3.5 text-right font-black text-sky-700 tabular-nums">
                    {prod.totalOnVehicles}
                  </td>
                  <td className="p-3.5 text-right font-bold text-rose-700 tabular-nums">
                    {prod.totalReturning}
                  </td>
                  <td className="p-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {prod.trips.map((t) => (
                        <button
                          key={t.tripId}
                          onClick={() =>
                            navigate(`/admin/reparto/viajes?tripId=${t.tripId}`)
                          }
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-semibold cursor-pointer"
                        >
                          {t.tripNumber} ({t.vehicleName || 'Sin vehículo'}):{' '}
                          <b>{t.onVehicleQuantity}</b>
                          {t.returnedQuantity > 0 ? ` / ${t.returnedQuantity} dev.` : ''}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
