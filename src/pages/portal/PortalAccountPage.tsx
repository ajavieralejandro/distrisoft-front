import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { formatDateTime } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type { CurrentAccountMovement, CurrentAccountSummary } from '@/types';

const PAGE_SIZE = 10;

export const PortalAccountPage: React.FC = () => {
  const { user } = useAuth();
  const [account, setAccount] = useState<CurrentAccountSummary | null>(null);
  const [movements, setMovements] = useState<CurrentAccountMovement[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const commerceId = user?.commerceId;

  const fetchAccountData = (targetPage = page) => {
    if (!commerceId) return;
    setIsLoading(true);
    setError(null);

    Promise.all([
      services.getCurrentAccount(commerceId),
      services.listAccountMovements(commerceId, { page: targetPage, size: PAGE_SIZE }),
    ])
      .then(([accData, movData]) => {
        setAccount(accData);
        setMovements(movData.items);
        setPage(movData.page);
        setTotalPages(movData.totalPages);
        setTotalItems(movData.totalItems);
      })
      .catch((err: any) => {
        setError(err?.message || 'Error al obtener la información de tu cuenta corriente');
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    fetchAccountData(0);
  }, [commerceId]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 0 || newPage >= totalPages || newPage === page) return;
    setPage(newPage);
    fetchAccountData(newPage);
  };

  const debt = parseFloat(account?.balance || '0') || 0;
  const limit = parseFloat(account?.creditLimit || '0') || 0;
  const availableCredit = account?.availableCredit
    ? parseFloat(account.availableCredit)
    : Math.max(0, limit - debt);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Mi Cuenta Corriente
          </h1>
          <p className="text-xs text-slate-500">
            Estado de deuda, límite de crédito y extracto de movimientos
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchAccountData(page)}
          className="p-2.5 bg-white border border-slate-200 text-slate-600 hover:text-slate-900 rounded-xl shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
          title="Refrescar estado"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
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
          <p className="text-xs font-bold text-slate-500">Cargando estado de cuenta...</p>
        </div>
      )}

      {!isLoading && !error && (
        <>
          {/* Financial Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Saldo / Deuda */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Saldo Deudor Actual
                </span>
                <div
                  className={`p-2 rounded-xl ${
                    debt > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
              <p
                className={`text-2xl sm:text-3xl font-black ${
                  debt > 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {formatMoney(account?.balance || '0.00')}
              </p>
              <p className="text-[11px] text-slate-400">
                {debt > 0 ? 'Importe pendiente de pago por tu comercio' : 'Cuenta al día, sin deuda pendiente'}
              </p>
            </div>

            {/* Límite de crédito */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Límite de Crédito
                </span>
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-slate-900">
                {formatMoney(account?.creditLimit || '0.00')}
              </p>
              <p className="text-[11px] text-slate-400">
                Monto máximo autorizado para pedidos a cuenta corriente
              </p>
            </div>

            {/* Crédito disponible */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Crédito Disponible
                </span>
                <div className="p-2 bg-teal-50 text-teal-600 rounded-xl">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-teal-700">
                {formatMoney(availableCredit)}
              </p>
              <p className="text-[11px] text-slate-400">
                Margen disponible para nuevos pedidos a crédito
              </p>
            </div>
          </div>

          {/* Movements List */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden space-y-4 p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Extracto de Movimientos
                </h3>
                <p className="text-xs text-slate-500">
                  Historial de compras, acreditación de pagos y notas de ajuste
                </p>
              </div>
              <span className="text-xs font-bold text-slate-400">
                {totalItems} movimientos totales
              </span>
            </div>

            {movements.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-500">
                  Aún no registrás movimientos en tu cuenta corriente
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-bold text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Fecha</th>
                      <th className="py-3 px-4">Concepto / Tipo</th>
                      <th className="py-3 px-4">Referencia</th>
                      <th className="py-3 px-4 text-right">Importe</th>
                      <th className="py-3 px-4 text-right">Saldo Posterior</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movements.map((mov) => {
                      const isDebit = mov.type === 'DEBIT';
                      return (
                        <tr key={mov.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                            {formatDateTime(mov.date)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span
                                className={`p-1 rounded-md ${
                                  isDebit
                                    ? 'bg-rose-50 text-rose-600'
                                    : 'bg-emerald-50 text-emerald-600'
                                }`}
                              >
                                {isDebit ? (
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                ) : (
                                  <ArrowDownLeft className="w-3.5 h-3.5" />
                                )}
                              </span>
                              <div>
                                <p className="font-bold text-slate-900">{mov.description || mov.notes}</p>
                                <span className="text-[10px] text-slate-400">
                                  {mov.kind === 'SALE'
                                    ? 'Pedido Facturado'
                                    : mov.kind === 'PAYMENT'
                                    ? `Pago Acreditado (${mov.method || 'Efectivo'})`
                                    : 'Ajuste de Saldo'}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {mov.orderNumber ? `#${mov.orderNumber}` : mov.orderId ? `#${mov.orderId.slice(0, 8)}` : '—'}
                          </td>
                          <td
                            className={`py-3.5 px-4 text-right font-black whitespace-nowrap ${
                              isDebit ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                          >
                            {isDebit ? `+${formatMoney(mov.amount)}` : `-${formatMoney(mov.amount)}`}
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-slate-800 whitespace-nowrap">
                            {formatMoney(mov.balanceAfter)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="px-2 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
                <span>
                  Mostrando movimientos <span className="font-bold">{page * PAGE_SIZE + 1}</span> al{' '}
                  <span className="font-bold">{Math.min((page + 1) * PAGE_SIZE, totalItems)}</span> de{' '}
                  <span className="font-bold">{totalItems}</span>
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
        </>
      )}
    </div>
  );
};
