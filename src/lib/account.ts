/** Color del saldo de cuenta corriente: rojo si debe, celeste si tiene saldo a favor. */
export function balanceColor(balance: string): string {
  const n = Number(balance);
  if (n > 0) return 'text-rose-700';
  if (n < 0) return 'text-sky-700';
  return 'text-slate-900';
}
