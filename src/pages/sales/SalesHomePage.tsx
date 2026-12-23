import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { AdminCreateOrderModal } from '@/components/AdminCreateOrderModal';
import { OrderStatusBadge } from '@/components/Badge';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type { Order } from '@/types';

export const SalesHomePage: React.FC = () => {
  const { user, can } = useAuth();
  const canCreateOrder = can('orders:create_on_behalf');
  const canReadOrders = can('orders:read_all');
  const canReadCommerces = can('commerces:read');
  const canReadCatalog = can('catalog:read');

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateOrder, setShowCreateOrder] = useState(false);

  const loadOrders = async () => {
    if (!canReadOrders) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await services.listOrders({ status: 'ALL' });
      setOrders(data);
    } catch (err: any) {
      setError(err?.message || 'No se pudieron cargar los pedidos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOrders();
  }, [canReadOrders]);

  const pendingOrders = useMemo(
    () => orders.filter((order) => order.status === 'PENDING').slice(0, 8),
    [orders],
  );

  const recentOrders = useMemo(
    () => orders.filter((order) => order.status !== 'CANCELLED').slice(0, 6),
    [orders],
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            {user?.profileMeta?.name || 'Encargado de Ventas'}
          </span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-2">
            Hola, {user?.displayName || 'Vendedor'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Operación comercial diaria: carga de pedidos, comercios y consulta de catálogo.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {canCreateOrder && (
            <button
              type="button"
              onClick={() => setShowCreateOrder(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Cargar nuevo pedido
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadOrders()}
            title="Actualizar pedidos"
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Accesos rápidos operativos (sin estadísticas ni facturación) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {canReadOrders && (
          <Link
            to="/ventas/pedidos"
            className="bg-white border border-slate-200/80 hover:border-emerald-300 rounded-2xl p-5 shadow-xs transition-all group flex items-center justify-between"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-700">
                  Pedidos
                </h2>
                <p className="text-xs text-slate-500">
                  Cargar, revisar y confirmar pedidos
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
          </Link>
        )}

        {canReadCommerces && (
          <Link
            to="/ventas/comercios"
            className="bg-white border border-slate-200/80 hover:border-emerald-300 rounded-2xl p-5 shadow-xs transition-all group flex items-center justify-between"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-700">
                  Comercios
                </h2>
                <p className="text-xs text-slate-500">
                  Cartera de clientes, alta y contacto
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
          </Link>
        )}

        {canReadCatalog && (
          <Link
            to="/ventas/catalogo"
            className="bg-white border border-slate-200/80 hover:border-emerald-300 rounded-2xl p-5 shadow-xs transition-all group flex items-center justify-between"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-700">
                  Catálogo comercial
                </h2>
                <p className="text-xs text-slate-500">
                  Precios de venta y stock disponible
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
          </Link>
        )}
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-800 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {canReadOrders && (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <h2 className="text-base font-extrabold text-slate-900">
                Pedidos pendientes ({pendingOrders.length})
              </h2>
            </div>
            <Link
              to="/ventas/pedidos"
              className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
            >
              Ir a gestión de pedidos
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="w-6 h-6 text-emerald-600 animate-spin mx-auto mb-2" />
              <p className="text-xs text-slate-500">Cargando pedidos...</p>
            </div>
          ) : pendingOrders.length === 0 ? (
            <div className="py-10 px-6 text-center text-sm text-slate-500">
              No hay pedidos pendientes por confirmar en este momento.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingOrders.map((order) => (
                <Link
                  key={order.id}
                  to="/ventas/pedidos"
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {order.orderNumber || order.id} · {order.commerceName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(order.createdAt)} · {order.items.length}{' '}
                      ítem{order.items.length === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <OrderStatusBadge status={order.status} />
                    <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                      {formatMoney(order.total)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {canReadOrders && recentOrders.length > 0 && (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900">
              Últimos pedidos activos
            </h2>
            <Link
              to="/ventas/pedidos"
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              Ver todos
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentOrders.map((order) => (
              <Link
                key={order.id}
                to="/ventas/pedidos"
                className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {order.orderNumber || order.id} · {order.commerceName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(order.createdAt)} · {order.items.length}{' '}
                    ítem{order.items.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <OrderStatusBadge status={order.status} />
                  <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {formatMoney(order.total)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {canCreateOrder && (
        <AdminCreateOrderModal
          isOpen={showCreateOrder}
          onClose={() => setShowCreateOrder(false)}
          onOrderCreated={() => {
            setShowCreateOrder(false);
            void loadOrders();
          }}
        />
      )}
    </div>
  );
};
