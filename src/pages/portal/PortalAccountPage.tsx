import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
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

export const PortalAccountPage: React.FC = () => {
  const { user } = useAuth();
  const [account, setAccount] = useState<CurrentAccountSummary | null>(null);
  const [movements, setMovements] = useState<CurrentAccountMovement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const commerceId = user?.commerceId;

  const fetchAccountData = () => {
    if (!commerceId) return;
    setIsLoading(true);
    setError(null);

    Promise.all([
      services.getCurrentAccount(commerceId),
      services.listAccountMovements(commerceId, { size: 50 }),
    ])
      .then(([accData, movData]) => {
        setAccount(accData);
        setMovements(movData.items);
      })
      .catch((err: any) => {
        setError(err?.message || 'Error al obtener la información de tu cuenta corriente');
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    fetchAccountData();
  }, [commerceId]);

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
          onClick={fetchAccountData}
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
                  Historial de compras, acreditación de pagos y ajustes
                </p>
              </div>
              <span className="text-xs font-bold text-slate-400">
                {movements.length} movimientos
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
          </div>
        </>
      )}
    </div>
  );
};
