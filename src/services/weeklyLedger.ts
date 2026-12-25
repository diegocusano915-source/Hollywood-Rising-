/**
 * Weekly money ledger (2026-12-25, Peter's phone test).
 * Week Complete net change must equal the exact sum of visible money lines.
 * Known components are itemised by GameContext; anything settled by the
 * smaller weekly engines (drama, challenges, society dues, market, legacy
 * retainers…) is gathered into ONE labelled residual line so the maths
 * always reconciles to the real cash movement — no mystery money.
 */
export interface WeeklyLedgerLine { label: string; amount: number }

export function buildWeeklyLedger(
  lines: WeeklyLedgerLine[],
  actualNetChange: number,
): { ledger: WeeklyLedgerLine[]; income: number; expenses: number; net: number } {
  const clean = lines.filter((l) => l && Math.round(l.amount) !== 0)
    .map((l) => ({ label: l.label, amount: Math.round(l.amount) }));
  const known = clean.reduce((sum, l) => sum + l.amount, 0);
  const residual = Math.round(actualNetChange) - known;
  const ledger = residual !== 0
    ? [...clean, { label: 'Other weekly settlements (drama, challenges, society, market, retainers)', amount: residual }]
    : clean;
  const income = ledger.filter((l) => l.amount > 0).reduce((s, l) => s + l.amount, 0);
  const expenses = ledger.filter((l) => l.amount < 0).reduce((s, l) => s - l.amount, 0);
  return { ledger, income, expenses, net: income - expenses };
}
