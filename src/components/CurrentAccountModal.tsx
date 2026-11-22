import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileMinus,
  Loader2,
  Wallet,
} from 'lucide-react';
import { Modal } from '@/components/Modal';
import { balanceColor } from '@/lib/account';
import { formatDateTime } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type {
  AccountMovementKind,
  AccountStatus,
  CurrentAccountMovement,
  CurrentAccountSummary,
  PaymentMethod,
} from '@/types';

const PAGE_SIZE = 15;

const KIND_LABEL: Record<AccountMovementKind, string> = {
  SALE: 'Venta',
  PAYMENT: 'Pago',
  ADJUSTMENT: 'Ajuste',
};

const METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
  CARD: 'Tarjeta',
};

const ACCOUNT_STATUS_CONFIG: Record<
  AccountStatus,
  { label: string; className: string }
> = {
  DEBT: { label: 'Con deuda', className: 'bg-rose-50 text-rose-700 border-rose-200/80' },
  CLEAR: { label: 'Al día', className: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' },
  CREDIT_BALANCE: {
    label: 'Saldo a favor',
    className: 'bg-sky-50 text-sky-700 border-sky-200/80',
  },
};

export const AccountStatusBadge: React.FC<{ status: AccountStatus; overLimit?: boolean }> = ({
  status,
  overLimit,
}) => (
  <span className="inline-flex items-center gap-1 flex-wrap">
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${ACCOUNT_STATUS_CONFIG[status].className}`}
    >
      {ACCOUNT_STATUS_CONFIG[status].label}
    </span>
    {overLimit && (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold bg-rose-600 text-white border-rose-700">
        <AlertTriangle className="w-3 h-3" />
        Excede límite
      </span>
    )}
  </span>
);

type FormMode = 'payment' | 'adjustment' | null;

type Props = {
  commerceId: string;
  isOpen: boolean;
  onClose: () => void;
  /** Se llama cada vez que cambia el saldo (pago o ajuste registrado). */
  onChanged?: (account: CurrentAccountSummary) => void;
};

export const CurrentAccountModal: React.FC<Props> = ({ commerceId, isOpen, onClose, onChanged }) => {
  const [account, setAccount] = useState<CurrentAccountSummary | null>(null);
  const [movements, setMovements] = useState<CurrentAccountMovement[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [kind, setKind] = useState<AccountMovementKind | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formMode, setFormMode] = useState<FormMode>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'TRANSFER' | 'CARD'>('CASH');
  const [direction, setDirection] = useState<'DEBIT' | 'CREDIT'>('CREDIT');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summary, list] = await Promise.all([
        services.getCurrentAccount(commerceId),
        services.listAccountMovements(commerceId, {
          page,
          size: PAGE_SIZE,
          kind: kind || undefined,
        }),
      ]);
      setAccount(summary);
      setMovements(list.items);
      setTotalPages(list.totalPages);
    } catch (err: any) {
      setError(err?.message || 'No se pudo cargar la cuenta corriente');
    } finally {
      setLoading(false);
    }
  }, [commerceId, page, kind]);

  useEffect(() => {
    if (isOpen) load();
  }, [isOpen, load]);

  const openForm = (mode: FormMode) => {
    setFormMode(mode);
    setAmount('');
    setText('');
    setMethod('CASH');
    setDirection('CREDIT');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount.trim() || Number(amount.replace(',', '.')) <= 0) {
      setFormError('Ingresá un importe mayor a cero.');
      return;
    }
    if (formMode === 'adjustment' && text.trim().length < 3) {
      setFormError('Indicá el motivo del ajuste.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const result =
        formMode === 'payment'
          ? await services.registerAccountPayment(commerceId, {
              amount,
              method,
              notes: text,
            })
          : await services.registerAccountAdjustment(commerceId, {
              amount,
              direction,
              reason: text,
            });
      setAccount(result.account);
      onChanged?.(result.account);
      setFormMode(null);
      if (page !== 0 || kind) {
        setPage(0);
        setKind('');
      } else {
        await load();
      }
    } catch (err: any) {
      setFormError(err?.message || 'No se pudo registrar el movimiento');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cuenta corriente${account ? `: ${account.tradeName}` : ''}`}
      subtitle={account?.businessName}
      maxWidth="4xl"
    >
      <div className="space-y-5 text-xs">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {account && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Saldo</p>
              <p className={`text-lg font-black tabular-nums ${balanceColor(account.balance)}`}>
                {formatMoney(account.balance)}
              </p>
              <AccountStatusBadge status={account.status} overLimit={account.overLimit} />
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Límite de crédito
              </p>
              <p className="text-lg font-black tabular-nums text-slate-900">
                {Number(account.creditLimit) > 0 ? formatMoney(account.creditLimit) : 'Sin límite'}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Crédito disponible
              </p>
              <p
                className={`text-lg font-black tabular-nums ${
                  account.overLimit ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {account.availableCredit !== null ? formatMoney(account.availableCredit) : '—'}
              </p>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Último movimiento
              </p>
              <p className="text-sm font-bold text-slate-800 mt-1">
                {account.lastMovementAt ? formatDateTime(account.lastMovementAt) : 'Sin movimientos'}
              </p>
            </div>
          </div>
        )}

        {account?.overLimit && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-800">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Este comercio supera su límite de crédito. Los pedidos se pueden seguir cargando, pero
              conviene gestionar el cobro.
            </span>
          </div>
        )}

        {/* Acciones */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => openForm(formMode === 'payment' ? null : 'payment')}
            className={`inline-flex items-center gap-2 px-4 py-2 font-bold rounded-xl transition-colors cursor-pointer ${
              formMode === 'payment'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            <Wallet className="w-4 h-4" />
            Registrar pago a cuenta
          </button>
          <button
            onClick={() => openForm(formMode === 'adjustment' ? null : 'adjustment')}
            className={`inline-flex items-center gap-2 px-4 py-2 font-bold rounded-xl border transition-colors cursor-pointer ${
              formMode === 'adjustment'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <FileMinus className="w-4 h-4" />
            Nota de débito / crédito
          </button>
        </div>

        {formMode && (
          <form
            onSubmit={handleSubmit}
            className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-xs"
          >
            <p className="font-bold text-slate-800 text-sm">
              {formMode === 'payment' ? 'Nuevo pago a cuenta' : 'Nueva nota de débito / crédito'}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Importe (ARS)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </label>
              {formMode === 'payment' ? (
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600">Medio de pago</span>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as typeof method)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                  >
                    <option value="CASH">Efectivo</option>
                    <option value="TRANSFER">Transferencia</option>
                    <option value="CARD">Tarjeta</option>
                  </select>
                </label>
              ) : (
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600">Tipo</span>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as typeof direction)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                  >
                    <option value="CREDIT">Nota de crédito (resta deuda)</option>
                    <option value="DEBIT">Nota de débito (suma deuda)</option>
                  </select>
                </label>
              )}
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">
                  {formMode === 'payment' ? 'Referencia (opcional)' : 'Motivo'}
                </span>
                <input
                  type="text"
                  maxLength={200}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    formMode === 'payment' ? 'Ej: transferencia op. 12345' : 'Ej: bonificación'
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500 focus:bg-white"
                />
              </label>
            </div>
            {formError && (
              <p className="text-rose-700 font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                {formError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormMode(null)}
                className="px-4 py-2 bg-white border border-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-bold rounded-xl cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Registrar
              </button>
            </div>
          </form>
        )}

        {/* Movimientos */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold uppercase tracking-wider text-slate-500">Movimientos</h4>
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as AccountMovementKind | '');
                setPage(0);
              }}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500"
            >
              <option value="">Todos</option>
              <option value="SALE">Ventas</option>
              <option value="PAYMENT">Pagos</option>
              <option value="ADJUSTMENT">Ajustes</option>
            </select>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-2 px-3">Fecha</th>
                  <th className="py-2 px-3">Concepto</th>
                  <th className="py-2 px-3 text-right">Debe</th>
                  <th className="py-2 px-3 text-right">Haber</th>
                  <th className="py-2 px-3 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center">
                      <Loader2 className="w-6 h-6 text-teal-600 animate-spin mx-auto" />
                    </td>
                  </tr>
                ) : movements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No hay movimientos registrados.
                    </td>
                  </tr>
                ) : (
                  movements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">
                        {formatDateTime(m.date)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                          {m.type === 'DEBIT' ? (
                            <ArrowUpRight className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          ) : (
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                          {m.description}
                        </div>
                        <div className="text-[11px] text-slate-400 pl-5">
                          {KIND_LABEL[m.kind]}
                          {m.method ? ` · ${METHOD_LABEL[m.method]}` : ''}
                          {m.notes ? ` · ${m.notes}` : ''}
                          {m.createdByName ? ` · ${m.createdByName}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-bold text-rose-700">
                        {m.type === 'DEBIT' ? formatMoney(m.amount) : ''}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-bold text-emerald-700">
                        {m.type === 'CREDIT' ? formatMoney(m.amount) : ''}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right tabular-nums font-extrabold ${balanceColor(
                          m.balanceAfter,
                        )}`}
                      >
                        {formatMoney(m.balanceAfter)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2">
              <button
                disabled={page === 0 || loading}
                onClick={() => setPage((p) => Math.max(p - 1, 0))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
                aria-label="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-slate-500">
                Página {page + 1} de {totalPages}
              </span>
              <button
                disabled={page + 1 >= totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
                aria-label="Página siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
