import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/Badge';
import { PAYMENT_METHOD_LABEL, paymentStatusOf } from '@/domain/payment';
import { formatDateTime } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type { Order } from '@/types';

const PAGE_SIZE = 8;

export const PortalOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const handleDownloadPdf = async (order: Order) => {
    setDownloadingPdfId(order.id);
    setPdfError(null);
    try {
      await services.downloadOrderPdf(order.id, order.orderNumber, 'download');
    } catch (err: any) {
      setPdfError(err?.message || 'No se pudo descargar el comprobante PDF');
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const fetchOrders = (targetPage = page) => {
    setIsLoading(true);
    setError(null);
    services
      .listOrdersPaginated({ page: targetPage, size: PAGE_SIZE })
      .then((data) => {
        setOrders(data.items);
        setPage(data.page);
        setTotalPages(data.totalPages);
        setTotalItems(data.totalItems);
      })
      .catch((err: any) => {
        setError(err?.message || 'Error al obtener tus pedidos');
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    fetchOrders(0);
  }, []);

  const handlePageChange = (newPage: number) => {
    if (newPage < 0 || newPage >= totalPages || newPage === page) return;
    setPage(newPage);
    fetchOrders(newPage);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Mis Pedidos
          </h1>
          <p className="text-xs text-slate-500">
            Seguimiento de compras y estado de entrega de tu comercio
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchOrders(page)}
            className="p-2.5 bg-white border border-slate-200 text-slate-600 hover:text-slate-900 rounded-xl shadow-xs transition-colors cursor-pointer"
            title="Refrescar pedidos"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            to="/portal"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Pedido</span>
          </Link>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <p className="font-semibold">{error}</p>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="py-20 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-500">Cargando tus pedidos...</p>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && orders.length === 0 && (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-xs space-y-4 max-w-md mx-auto">
          <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900">Aún no registrás pedidos</h3>
            <p className="text-xs text-slate-500">
              Podés recorrer el catálogo y realizar tu primer pedido mayorista.
            </p>
          </div>
          <div>
            <Link
              to="/portal"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
            >
              <span>Hacer un pedido</span>
            </Link>
          </div>
        </div>
      )}

      {/* Orders List / Table */}
      {!isLoading && !error && orders.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold text-[10px]">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">Nº Pedido</th>
                  <th className="py-3.5 px-4">Fecha</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4">Pago</th>
                  <th className="py-3.5 px-4">Entrega</th>
                  <th className="py-3.5 px-4 text-right">Total</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => {
                  const paymentStatus = paymentStatusOf(order);
                  return (
                    <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-4 sm:px-6 font-mono font-bold text-slate-900">
                        #{order.orderNumber || order.id.slice(0, 8)}
                      </td>
                      <td className="py-4 px-4 text-slate-600 whitespace-nowrap">
                        {formatDateTime(order.createdAt)}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="space-y-0.5">
                          <PaymentStatusBadge status={paymentStatus} />
                          <span className="block text-[10px] text-slate-400">
                            {order.paymentMethod ? PAYMENT_METHOD_LABEL[order.paymentMethod] : 'A convenir'}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-slate-600 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-slate-400" />
                          <span className="capitalize text-xs">
                            {order.delivery.mode === 'DELIVERY' ? 'A Domicilio' : 'Retiro en depósito'}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-black text-slate-900 text-sm whitespace-nowrap">
                        {formatMoney(order.total)}
                      </td>
                      <td className="py-4 px-4 sm:px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Detalle</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
              <span>
                Mostrando pedidos <span className="font-bold">{page * PAGE_SIZE + 1}</span> al{' '}
                <span className="font-bold">{Math.min((page + 1) * PAGE_SIZE, totalItems)}</span> de{' '}
                <span className="font-bold">{totalItems}</span> totales
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => handlePageChange(page - 1)}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  title="Página anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: totalPages }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handlePageChange(i)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      i === page
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'border border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages - 1}
                  onClick={() => handlePageChange(page + 1)}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  title="Página siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in-95">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Detalle del Pedido
                </span>
                <h3 className="text-xl font-black text-slate-900">
                  #{selectedOrder.orderNumber || selectedOrder.id.slice(0, 8)}
                </h3>
                <p className="text-xs text-slate-500">
                  Creado el {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedOrder(null);
                  setPdfError(null);
                }}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Badges row */}
            <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-100">
              <OrderStatusBadge status={selectedOrder.status} />
              <PaymentStatusBadge status={paymentStatusOf(selectedOrder)} />
              <span className="text-xs font-semibold text-slate-600 ml-auto">
                {selectedOrder.items.length} artículos
              </span>
            </div>

            {/* Items list */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Artículos
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl p-2 bg-slate-50/50">
                {selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="p-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{item.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.quantity} {item.unit} × {formatMoney(item.unitPrice)}
                      </p>
                    </div>
                    <p className="font-bold text-slate-900">{formatMoney(item.lineTotal)}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Delivery & notes */}
            <div className="space-y-2 text-xs text-slate-600 p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <p>
                <span className="font-bold text-slate-900">Destino:</span>{' '}
                {selectedOrder.delivery.mode === 'DELIVERY'
                  ? `${selectedOrder.delivery.address || ''}, ${selectedOrder.delivery.city || ''}`
                  : 'Retiro en depósito mayorista'}
              </p>
              {selectedOrder.delivery.recipient && (
                <p>
                  <span className="font-bold text-slate-900">Contacto:</span>{' '}
                  {selectedOrder.delivery.recipient} {selectedOrder.delivery.phone ? `(${selectedOrder.delivery.phone})` : ''}
                </p>
              )}
              {selectedOrder.observations && (
                <p>
                  <span className="font-bold text-slate-900">Observaciones:</span>{' '}
                  {selectedOrder.observations}
                </p>
              )}
            </div>

            {/* Total y PDF */}
            <div className="pt-2 border-t border-slate-200 space-y-3">
              <div className="flex justify-between items-baseline">
                <span className="text-sm font-bold text-slate-700">Total del Pedido</span>
                <span className="text-2xl font-black text-slate-900">
                  {formatMoney(selectedOrder.total)}
                </span>
              </div>

              {pdfError && (
                <p className="text-xs font-semibold text-rose-700">{pdfError}</p>
              )}

              <button
                type="button"
                disabled={downloadingPdfId === selectedOrder.id}
                onClick={() => void handleDownloadPdf(selectedOrder)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                {downloadingPdfId === selectedOrder.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generando PDF...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Descargar Comprobante PDF</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
