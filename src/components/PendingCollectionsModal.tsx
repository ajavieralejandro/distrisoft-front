import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Search,
} from 'lucide-react';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/Badge';
import { Modal } from '@/components/Modal';
import { outstandingOf, PAYMENT_METHOD_LABEL, paymentStatusOf } from '@/domain/payment';
import { formatDateTime } from '@/lib/datetime';
import { formatMoney, sumMoney } from '@/lib/money';
import { services } from '@/services';
import type { Order, PaymentMethod } from '@/types';

type PendingCollectionsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  onPaymentRegistered: () => void;
  totalAccountDebt?: string;
  accountsWithDebtCount?: number;
};

export const PendingCollectionsModal: React.FC<PendingCollectionsModalProps> = ({
  isOpen,
  onClose,
  orders,
  onPaymentRegistered,
  totalAccountDebt = '0.00',
  accountsWithDebtCount = 0,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Selected order for payment registration
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('TRANSFER');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filter orders that have pending balance and are not cancelled
  const pendingOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status === 'CANCELLED') return false;
      const outstanding = Number(outstandingOf(o));
      return outstanding > 0;
    });
  }, [orders]);

  // Compute total pending amount from orders
  const totalPendingFromOrders = useMemo(() => {
    return sumMoney(pendingOrders.map((o) => outstandingOf(o)));
  }, [pendingOrders]);

  const getOrderDisplay = (order: Order) => {
    if (order.orderNumber) {
      return order.orderNumber.startsWith('PED-')
        ? order.orderNumber
        : `PED-${order.orderNumber}`;
    }
    return order.id ? order.id.slice(0, 6).toUpperCase() : '—';
  };

  // Filter by search term and status
  const filteredOrders = useMemo(() => {
    return pendingOrders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      const orderNum = getOrderDisplay(o).toLowerCase();
      const commerce = o.commerceName.toLowerCase();
      return orderNum.includes(term) || commerce.includes(term);
    });
  }, [pendingOrders, searchTerm, statusFilter]);

  const handleStartPayment = (order: Order) => {
    setPayingOrder(order);
    setPaymentAmount(outstandingOf(order));
    setPaymentMethod('TRANSFER');
    setActionError(null);
    setSuccessMessage(null);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingOrder || !paymentAmount.trim()) return;

    setIsSubmitting(true);
    setActionError(null);
    try {
      await services.registerOrderPayment(payingOrder.id, paymentAmount.trim(), paymentMethod);
      setSuccessMessage(
        `Cobro de ${formatMoney(paymentAmount.trim())} registrado exitosamente para ${getOrderDisplay(payingOrder)}. Se acreditó en su cuenta corriente.`,
      );
      setPayingOrder(null);
      setPaymentAmount('');
      onPaymentRegistered();
      setTimeout(() => {
        setSuccessMessage(null);
      }, 5000);
    } catch (err: any) {
      setActionError(err?.message || 'Error al registrar el cobro');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Gestión de Cobranzas y Saldos Pendientes"
      subtitle="Reconciliación de pedidos pendientes de cobro y cuentas corrientes mayoristas"
      maxWidth="4xl"
    >
      <div className="space-y-5">
        {/* Source of Truth / Reconciliation Banner */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Card 1: Pedidos con Saldo Pendiente */}
          <div className="p-4 bg-gradient-to-br from-amber-50 to-amber-100/50 border border-amber-200/90 rounded-2xl">
            <div className="flex items-center justify-between text-amber-900 mb-1.5">
              <span className="text-xs font-bold uppercase tracking-wider">
                Compromisos de Cobro (Pedidos)
              </span>
              <span className="px-2 py-0.5 bg-amber-200/80 text-amber-900 rounded-md text-[11px] font-black">
                {pendingOrders.length} {pendingOrders.length === 1 ? 'pedido' : 'pedidos'}
              </span>
            </div>
            <div className="text-2xl font-black text-amber-950 tabular-nums">
              {formatMoney(totalPendingFromOrders)}
            </div>
            <p className="text-xs text-amber-800/90 mt-1">
              Suma de importes impagos en pedidos activos (confirmados o en preparación).
            </p>
          </div>

          {/* Card 2: Deuda en Cuenta Corriente */}
          <div className="p-4 bg-gradient-to-br from-indigo-50 to-indigo-100/50 border border-indigo-200/90 rounded-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-indigo-900 mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider">
                  Deuda en Cuenta Corriente (Ledger)
                </span>
                <span className="px-2 py-0.5 bg-indigo-200/80 text-indigo-900 rounded-md text-[11px] font-black">
                  {accountsWithDebtCount} {accountsWithDebtCount === 1 ? 'comercio' : 'comercios'}
                </span>
              </div>
              <div className="text-2xl font-black text-indigo-950 tabular-nums">
                {formatMoney(totalAccountDebt)}
              </div>
              <p className="text-xs text-indigo-800/90 mt-1">
                Saldo deudor neto de mercadería entregada o facturada a crédito.
              </p>
            </div>
            <div className="mt-2.5 pt-2 border-t border-indigo-200/60 flex items-center justify-between">
              <span className="text-[11px] font-medium text-indigo-700">
                Pagos globales a cuenta
              </span>
              <Link
                to="/admin/cuentas-corrientes"
                onClick={onClose}
                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 underline underline-offset-2"
              >
                Ir a Cuentas Corrientes
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Informational Guidance Callout */}
        <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl flex items-start gap-2.5 text-xs text-slate-600">
          <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-slate-800">Criterio contable unificado: </span>
            Los pedidos confirmados constituyen compromisos comerciales de venta pendientes de cobro.
            Al registrar el cobro directamente sobre el pedido aquí mismo, el pago cancela el pedido y
            se acredita en la cuenta corriente del cliente en la misma operación.
          </div>
        </div>

        {/* Success or Error feedback */}
        {successMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}
        {actionError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Search & Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por n° pedido (PED-...) o nombre de comercio..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:bg-white transition-all"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: 'ALL', label: 'Todos' },
              { id: 'CONFIRMED', label: 'Confirmados' },
              { id: 'PREPARING', label: 'En Preparación' },
              { id: 'DELIVERED', label: 'Entregados' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Orders List / Table */}
        <div className="border border-slate-200/90 rounded-2xl overflow-hidden bg-white shadow-xs">
          {filteredOrders.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500 opacity-80" />
              <p className="text-sm font-bold text-slate-700">No hay cobros pendientes</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {searchTerm || statusFilter !== 'ALL'
                  ? 'No se encontraron pedidos con los filtros aplicados.'
                  : 'Todos los pedidos activos se encuentran 100% cobrados.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {filteredOrders.map((order) => {
                const outstanding = outstandingOf(order);
                const isSelected = payingOrder?.id === order.id;

                return (
                  <div
                    key={order.id}
                    className={`p-3.5 transition-colors ${
                      isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {/* Left: Order info */}
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-black text-xs text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md">
                            {getOrderDisplay(order)}
                          </span>
                          <OrderStatusBadge status={order.status} />
                          <PaymentStatusBadge status={paymentStatusOf(order)} />
                          <span className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDateTime(order.createdAt)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>{order.commerceName}</span>
                          <span className="text-slate-400 font-normal">
                            ({order.items.length} {order.items.length === 1 ? 'producto' : 'productos'})
                          </span>
                        </div>
                      </div>

                      {/* Right: Amounts and Action button */}
                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-right">
                          <div className="text-[11px] text-slate-400">
                            Total: <span className="font-semibold text-slate-600">{formatMoney(order.total)}</span>
                          </div>
                          <div className="text-sm font-black text-amber-700 tabular-nums">
                            Pendiente: {formatMoney(outstanding)}
                          </div>
                        </div>

                        <button
                          onClick={() => handleStartPayment(order)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 shadow-xs ${
                            isSelected
                              ? 'bg-teal-700 text-white'
                              : 'bg-teal-600 hover:bg-teal-700 text-white'
                          }`}
                        >
                          <Banknote className="w-4 h-4" />
                          Registrar Cobro
                        </button>
                      </div>
                    </div>

                    {/* Integrated Payment Form when this order is selected */}
                    {isSelected && (
                      <div className="mt-3.5 p-3.5 bg-white border border-teal-200 rounded-xl shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-teal-950 uppercase tracking-wider flex items-center gap-1.5">
                            <Banknote className="w-4 h-4 text-teal-600" />
                            Registrar Cobro para Pedido {getOrderDisplay(order)}
                          </h4>
                          <button
                            type="button"
                            onClick={() => setPayingOrder(null)}
                            className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                          >
                            Cerrar formulario
                          </button>
                        </div>

                        <form onSubmit={handleConfirmPayment} className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                                Importe a cobrar (ARS) *
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                max={outstanding}
                                value={paymentAmount}
                                onChange={(e) => setPaymentAmount(e.target.value)}
                                placeholder="Ej: 5000.00"
                                required
                                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-teal-500 focus:bg-white"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                                Medio de Pago *
                              </label>
                              <select
                                value={paymentMethod}
                                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-teal-500 focus:bg-white cursor-pointer"
                              >
                                <option value="TRANSFER">Transferencia bancaria</option>
                                <option value="CASH">Efectivo</option>
                                <option value="CARD">Tarjeta</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setPayingOrder(null)}
                              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={isSubmitting}
                              className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-xs"
                            >
                              {isSubmitting ? 'Registrando...' : 'Confirmar Cobro'}
                            </button>
                          </div>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
          <span>
            Mostrando {filteredOrders.length} de {pendingOrders.length} pedidos con saldo pendiente
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  );
};
