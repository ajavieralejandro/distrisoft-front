import { mockStore } from '@/services/mock-store';
import type {
  AccountMovementKind,
  CurrentAccountList,
  CurrentAccountMovement,
  CurrentAccountMovementPage,
  CurrentAccountSummary,
  PaymentMethod,
} from '@/types';

/**
 * Cuenta corriente en modo demo: movimientos en memoria a partir del saldo
 * que ya traen los comercios de ejemplo. No se persiste entre recargas.
 */
const movements = new Map<string, CurrentAccountMovement[]>();

function toCents(value: string | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

function ensure(commerceId: string): CurrentAccountMovement[] {
  let list = movements.get(commerceId);
  if (!list) {
    const commerce = mockStore.getCommerce(commerceId);
    const opening = toCents(commerce?.balance);
    list = [];
    if (opening !== 0) {
      list.push({
        id: `mov-open-${commerceId}`,
        commerceId,
        date: new Date(Date.now() - 7 * 86_400_000).toISOString(),
        kind: 'ADJUSTMENT',
        type: opening > 0 ? 'DEBIT' : 'CREDIT',
        amount: fromCents(Math.abs(opening)),
        balanceAfter: fromCents(opening),
        description: 'Saldo inicial (demo)',
        notes: null,
        orderId: null,
        orderNumber: null,
        method: null,
        createdByName: 'Demo',
      });
    }
    movements.set(commerceId, list);
  }
  return list;
}

function summary(commerceId: string): CurrentAccountSummary {
  const commerce = mockStore.getCommerce(commerceId);
  if (!commerce) throw new Error('Comercio no encontrado');
  const list = ensure(commerceId);
  const balance = list.length > 0 ? toCents(list[0].balanceAfter) : toCents(commerce.balance);
  const limit = toCents(commerce.creditLimit);
  return {
    commerceId,
    tradeName: commerce.tradeName,
    businessName: commerce.businessName,
    commerceStatus: commerce.status,
    balance: fromCents(balance),
    creditLimit: fromCents(limit),
    availableCredit: limit > 0 ? fromCents(Math.max(limit - balance, 0)) : null,
    status: balance > 0 ? 'DEBT' : balance < 0 ? 'CREDIT_BALANCE' : 'CLEAR',
    overLimit: limit > 0 && balance > limit,
    lastMovementAt: list[0]?.date ?? null,
  };
}

function post(
  commerceId: string,
  kind: AccountMovementKind,
  signedCents: number,
  description: string,
  notes: string | null,
  method: PaymentMethod | null,
): { movement: CurrentAccountMovement; account: CurrentAccountSummary } {
  const list = ensure(commerceId);
  const previous = toCents(summary(commerceId).balance);
  const balance = previous + signedCents;
  const movement: CurrentAccountMovement = {
    id: `mov-${Date.now()}`,
    commerceId,
    date: new Date().toISOString(),
    kind,
    type: signedCents > 0 ? 'DEBIT' : 'CREDIT',
    amount: fromCents(Math.abs(signedCents)),
    balanceAfter: fromCents(balance),
    description,
    notes,
    orderId: null,
    orderNumber: null,
    method,
    createdByName: 'Demo',
  };
  list.unshift(movement);
  mockStore.updateCommerce(commerceId, { balance: fromCents(balance) });
  return { movement, account: summary(commerceId) };
}

export const mockCurrentAccounts = {
  list(search?: string, withDebt?: boolean): CurrentAccountList {
    const items = mockStore
      .getCommerces(search)
      .map((c) => summary(c.id))
      .filter((a) => !withDebt || toCents(a.balance) > 0)
      .sort((a, b) => toCents(b.balance) - toCents(a.balance));
    const totalDebt = items.reduce((acc, a) => acc + Math.max(toCents(a.balance), 0), 0);
    return { items, totalItems: items.length, totalPages: 1, totalDebt: fromCents(totalDebt) };
  },

  get: summary,

  movements(commerceId: string, page: number, size: number, kind?: AccountMovementKind): CurrentAccountMovementPage {
    const all = ensure(commerceId).filter((m) => !kind || m.kind === kind);
    return {
      items: all.slice(page * size, page * size + size),
      page,
      totalItems: all.length,
      totalPages: Math.ceil(all.length / size),
    };
  },

  payment(commerceId: string, amount: string, method: PaymentMethod, notes?: string) {
    const label = { CASH: 'efectivo', TRANSFER: 'transferencia', CARD: 'tarjeta' }[method];
    return post(commerceId, 'PAYMENT', -toCents(amount), `Pago a cuenta (${label})`, notes || null, method);
  },

  adjustment(commerceId: string, amount: string, direction: 'DEBIT' | 'CREDIT', reason: string) {
    const cents = toCents(amount);
    return post(
      commerceId,
      'ADJUSTMENT',
      direction === 'DEBIT' ? cents : -cents,
      direction === 'DEBIT' ? 'Nota de débito' : 'Nota de crédito',
      reason,
      null,
    );
  },
};
