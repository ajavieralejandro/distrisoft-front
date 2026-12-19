import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Landmark,
  Loader2,
  RefreshCw,
  Search,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AccountStatusBadge, CurrentAccountModal } from '@/components/CurrentAccountModal';
import { balanceColor } from '@/lib/account';
import { StatCard } from '@/components/StatCard';
import { formatDateTime } from '@/lib/datetime';
import { formatMoney } from '@/lib/money';
import { services } from '@/services';
import type { CurrentAccountSummary } from '@/types';

export const AdminCurrentAccountsPage: React.FC = () => {
  const [accounts, setAccounts] = useState<CurrentAccountSummary[]>([]);
  const [totalDebt, setTotalDebt] = useState('0.00');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [onlyDebt, setOnlyDebt] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);

  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = useState(1);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await services.listCurrentAccounts({ withDebt: onlyDebt });
      setAccounts(res.items);
      setTotalDebt(res.totalDebt);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar las cuentas corrientes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlyDebt]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return accounts;
    return accounts.filter(
      (a) => a.tradeName.toLowerCase().includes(s) || a.businessName.toLowerCase().includes(s),
    );
  }, [accounts, search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, onlyDebt]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginatedAccounts = useMemo(
    () => filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filtered, currentPage],
  );

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const debtors = accounts.filter((a) => a.status === 'DEBT').length;
  const overLimit = accounts.filter((a) => a.overLimit).length;

  const handleChanged = (updated: CurrentAccountSummary) => {
    setAccounts((prev) => prev.map((a) => (a.commerceId === updated.commerceId ? updated : a)));
    // El total adeudado se recalcula al cerrar la ficha.
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Cuentas corrientes</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Saldos, pagos a cuenta y estado de cuenta de cada comercio
          </p>
        </div>
        <button
          onClick={load}
          className="self-start md:self-auto p-2.5 bg-white hover:bg-slate-50 text-slate-700 rounded-xl border border-slate-200/90 shadow-xs cursor-pointer"
          title="Refrescar"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total adeudado"
          value={formatMoney(totalDebt)}
          subtitle="Suma de saldos deudores"
          icon={<Landmark className="w-5 h-5" />}
          iconBg="bg-rose-50 text-rose-600"
          accentColor="text-rose-700"
        />
        <StatCard
          title="Comercios con deuda"
          value={String(debtors)}
          subtitle={onlyDebt ? 'En el listado actual' : `De ${accounts.length} comercios`}
          icon={<Users className="w-5 h-5" />}
          iconBg="bg-amber-50 text-amber-600"
        />
        <StatCard
          title="Exceden su límite"
          value={String(overLimit)}
          subtitle="Saldo mayor al límite de crédito"
          icon={<AlertTriangle className="w-5 h-5" />}
          iconBg="bg-rose-50 text-rose-600"
          accentColor={overLimit > 0 ? 'text-rose-700' : undefined}
        />
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Buscar comercio..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyDebt}
            onChange={(e) => setOnlyDebt(e.target.checked)}
            className="w-4 h-4 accent-teal-600"
          />
          Solo comercios con deuda
        </label>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-800 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center">
            <Loader2 className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-3" />
            <p className="text-sm text-slate-500">Cargando cuentas corrientes...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center px-4">
            <Wallet className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700">
              {onlyDebt ? 'Ningún comercio tiene deuda' : 'No se encontraron comercios'}
            </h3>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Comercio</th>
                    <th className="py-3 px-4 text-right">Saldo</th>
                    <th className="py-3 px-4 text-right">Límite</th>
                    <th className="py-3 px-4 text-right">Disponible</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4">Último movimiento</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedAccounts.map((a) => (
                    <tr
                      key={a.commerceId}
                      onClick={() => setOpenId(a.commerceId)}
                      className={`transition-colors cursor-pointer group ${
                        a.overLimit ? 'bg-rose-50/50 hover:bg-rose-50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 group-hover:text-teal-600 text-sm">
                          {a.tradeName}
                        </div>
                        <div className="text-[11px] text-slate-400">{a.businessName}</div>
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-extrabold tabular-nums ${balanceColor(
                          a.balance,
                        )}`}
                      >
                        {formatMoney(a.balance)}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-slate-700">
                        {Number(a.creditLimit) > 0 ? formatMoney(a.creditLimit) : 'Sin límite'}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-slate-700">
                        {a.availableCredit !== null ? formatMoney(a.availableCredit) : '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <AccountStatusBadge status={a.status} overLimit={a.overLimit} />
                      </td>
                      <td className="py-3.5 px-4 text-slate-500">
                        {a.lastMovementAt ? formatDateTime(a.lastMovementAt) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenId(a.commerceId);
                          }}
                          className="p-1.5 text-slate-500 hover:text-teal-600 hover:bg-teal-50 rounded-lg cursor-pointer"
                          title="Ver estado de cuenta"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filtered.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3.5 bg-slate-50/70 border-t border-slate-200/80 text-xs text-slate-600">
                <div>
                  Mostrando{' '}
                  <span className="font-bold text-slate-900">
                    {(currentPage - 1) * PAGE_SIZE + 1}
                  </span>{' '}
                  a{' '}
                  <span className="font-bold text-slate-900">
                    {Math.min(currentPage * PAGE_SIZE, filtered.length)}
                  </span>{' '}
                  de{' '}
                  <span className="font-bold text-slate-900">{filtered.length}</span> comercios
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Anterior</span>
                  </button>

                  <div className="flex items-center gap-1 mx-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((p) => {
                        if (totalPages <= 7) return true;
                        return (
                          p === 1 ||
                          p === totalPages ||
                          Math.abs(p - currentPage) <= 1
                        );
                      })
                      .reduce<(number | string)[]>((acc, p, idx, arr) => {
                        if (idx > 0 && typeof arr[idx - 1] === 'number') {
                          const prev = arr[idx - 1] as number;
                          if (p - prev > 1) {
                            acc.push(`dots-${p}`);
                          }
                        }
                        acc.push(p);
                        return acc;
                      }, [])
                      .map((item) => {
                        if (typeof item === 'string') {
                          return (
                            <span
                              key={item}
                              className="px-2 py-1 text-slate-400 select-none"
                            >
                              ...
                            </span>
                          );
                        }
                        const pageNum = item;
                        const isActive = pageNum === currentPage;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setCurrentPage(pageNum)}
                            className={`min-w-8 h-8 px-2 rounded-lg font-bold transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-teal-600 text-white shadow-xs'
                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {openId && (
        <CurrentAccountModal
          commerceId={openId}
          isOpen={Boolean(openId)}
          onClose={() => {
            setOpenId(null);
            load();
          }}
          onChanged={handleChanged}
        />
      )}
    </div>
  );
};
