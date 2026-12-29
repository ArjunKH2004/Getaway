/**
 * Money: integer paise only. Never floats.
 *
 * JS numbers are exact for integers up to 2^53 (≈ ₹90 trillion), far beyond any trip,
 * so paise are plain `number`s here and `bigint` in Postgres. Every function asserts
 * safe integers so a float never sneaks in.
 *
 * Mirrors the server's `public.trip_balances()`; the server is authoritative.
 */

export type Paise = number;
export type UserId = string;
export type SplitType = 'equal' | 'exact' | 'shares';

export class MoneyError extends Error {}

function assertPaise(n: number, label = 'amount'): void {
  if (!Number.isSafeInteger(n)) throw new MoneyError(`${label} must be a whole number of paise`);
}

/** Deterministic order so remainder paise always go to the same people. */
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Split equally. Remainder paise go one each to participants in id order. ₹1,000 ÷ 3 → 33334, 33333, 33333. */
export function splitEqual(amount: Paise, participants: UserId[]): Record<UserId, Paise> {
  assertPaise(amount);
  const people = [...new Set(participants)].sort(byId);
  if (people.length === 0) throw new MoneyError('Pick at least one person');
  if (amount <= 0) throw new MoneyError('Amount must be more than zero');
  const base = Math.floor(amount / people.length);
  let remainder = amount - base * people.length;
  const out: Record<UserId, Paise> = {};
  for (const p of people) {
    out[p] = base + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
  }
  return out;
}

/** Exact amounts: must add up to the total, to the paisa. */
export function splitExact(amount: Paise, amounts: Record<UserId, Paise>): Record<UserId, Paise> {
  assertPaise(amount);
  let sum = 0;
  const out: Record<UserId, Paise> = {};
  for (const [user, a] of Object.entries(amounts)) {
    assertPaise(a, 'share');
    if (a < 0) throw new MoneyError('Shares can’t be negative');
    if (a === 0) continue;
    out[user] = a;
    sum += a;
  }
  if (Object.keys(out).length === 0) throw new MoneyError('Pick at least one person');
  if (sum !== amount) {
    const diff = amount - sum;
    throw new MoneyError(
      diff > 0 ? `${formatINR(diff)} left to assign` : `${formatINR(-diff)} more than the total`,
    );
  }
  return out;
}

/**
 * Split by shares (e.g. 2 : 1 : 1) using the largest-remainder method.
 * Ties on the remainder go to participants in id order.
 */
export function splitShares(amount: Paise, shares: Record<UserId, number>): Record<UserId, Paise> {
  assertPaise(amount);
  if (amount <= 0) throw new MoneyError('Amount must be more than zero');
  const entries = Object.entries(shares)
    .filter(([, s]) => s > 0)
    .sort(([a], [b]) => byId(a, b));
  for (const [, s] of entries) {
    if (!Number.isSafeInteger(s)) throw new MoneyError('Shares must be whole numbers');
  }
  const total = entries.reduce((t, [, s]) => t + s, 0);
  if (total === 0) throw new MoneyError('Pick at least one person');

  const rows = entries.map(([user, s]) => {
    // amount * s fits comfortably in 2^53 for any realistic trip; integer division via floor.
    const exact = amount * s;
    const floor = Math.floor(exact / total);
    return { user, floor, rem: exact - floor * total };
  });
  let left = amount - rows.reduce((t, r) => t + r.floor, 0);
  const order = [...rows].sort((a, b) => b.rem - a.rem || byId(a.user, b.user));
  for (const r of order) {
    if (left === 0) break;
    r.floor += 1;
    left--;
  }
  const out: Record<UserId, Paise> = {};
  for (const r of rows) if (r.floor > 0) out[r.user] = r.floor;
  return out;
}

export function split(
  type: SplitType,
  amount: Paise,
  input: { participants?: UserId[]; amounts?: Record<UserId, Paise>; shares?: Record<UserId, number> },
): Record<UserId, Paise> {
  switch (type) {
    case 'equal':
      return splitEqual(amount, input.participants ?? []);
    case 'exact':
      return splitExact(amount, input.amounts ?? {});
    case 'shares':
      return splitShares(amount, input.shares ?? {});
  }
}

// ---------------------------------------------------------------------------
// Balances
// ---------------------------------------------------------------------------

export interface ExpenseLike {
  id: string;
  amount_paise: Paise;
  currency: string;
  paid_by: UserId;
}
export interface ShareLike {
  expense_id: string;
  user_id: UserId;
  amount_paise: Paise;
}
export interface SettlementLike {
  from_user: UserId;
  to_user: UserId;
  amount_paise: Paise;
  currency: string;
  status: 'initiated' | 'paid' | 'confirmed' | 'cancelled' | string;
}

/** currency -> user -> net paise. Positive = is owed; negative = owes. */
export type Balances = Record<string, Record<UserId, Paise>>;

/** Settlements count once the payer marks them paid (paid or confirmed), as on the server. */
export const COUNTED_SETTLEMENT = new Set(['paid', 'confirmed']);

export function computeBalances(
  expenses: ExpenseLike[],
  shares: ShareLike[],
  settlements: SettlementLike[] = [],
): { balances: Balances; invalidExpenseIds: string[] } {
  const sharesByExpense = new Map<string, ShareLike[]>();
  for (const s of shares) {
    const list = sharesByExpense.get(s.expense_id) ?? [];
    list.push(s);
    sharesByExpense.set(s.expense_id, list);
  }
  const balances: Balances = {};
  const add = (cur: string, user: UserId, delta: Paise) => {
    assertPaise(delta);
    const b = (balances[cur] ??= {});
    b[user] = (b[user] ?? 0) + delta;
  };
  const invalidExpenseIds: string[] = [];

  for (const e of expenses) {
    const es = sharesByExpense.get(e.id) ?? [];
    const sum = es.reduce((t, s) => t + s.amount_paise, 0);
    if (sum !== e.amount_paise) {
      // Shares still syncing or inconsistent: leave it out rather than show wrong numbers.
      invalidExpenseIds.push(e.id);
      continue;
    }
    add(e.currency, e.paid_by, e.amount_paise);
    for (const s of es) add(e.currency, s.user_id, -s.amount_paise);
  }
  for (const s of settlements) {
    if (!COUNTED_SETTLEMENT.has(s.status)) continue;
    add(s.currency, s.from_user, s.amount_paise);
    add(s.currency, s.to_user, -s.amount_paise);
  }
  for (const cur of Object.keys(balances)) {
    for (const [u, v] of Object.entries(balances[cur]!)) if (v === 0) delete balances[cur]![u];
  }
  return { balances, invalidExpenseIds };
}

export interface Payment {
  from: UserId;
  to: UserId;
  amount_paise: Paise;
  currency: string;
}

/**
 * Debt simplification: settle everything with at most n-1 payments by repeatedly
 * matching the largest debtor with the largest creditor. Deterministic (ties by id).
 */
export function simplifyDebts(balances: Balances): Payment[] {
  const payments: Payment[] = [];
  for (const currency of Object.keys(balances).sort()) {
    const entries = Object.entries(balances[currency]!);
    const total = entries.reduce((t, [, v]) => t + v, 0);
    if (total !== 0) throw new MoneyError(`Balances in ${currency} don’t add up to zero`);
    const creditors = entries.filter(([, v]) => v > 0).map(([u, v]) => ({ u, v }));
    const debtors = entries.filter(([, v]) => v < 0).map(([u, v]) => ({ u, v: -v }));
    const sort = (list: { u: string; v: number }[]) => list.sort((a, b) => b.v - a.v || byId(a.u, b.u));
    sort(creditors);
    sort(debtors);
    while (creditors.length && debtors.length) {
      const c = creditors[0]!;
      const d = debtors[0]!;
      const amt = Math.min(c.v, d.v);
      payments.push({ from: d.u, to: c.u, amount_paise: amt, currency });
      c.v -= amt;
      d.v -= amt;
      if (c.v === 0) creditors.shift();
      if (d.v === 0) debtors.shift();
      sort(creditors);
      sort(debtors);
    }
  }
  return payments;
}

/** Per-person summary for one currency: "You paid / Your share / You owe / You're owed". */
export function personSummary(
  user: UserId,
  currency: string,
  expenses: ExpenseLike[],
  shares: ShareLike[],
  balances: Balances,
) {
  const valid = new Set(
    expenses.filter((e) => e.currency === currency).map((e) => e.id),
  );
  const paid = expenses
    .filter((e) => e.currency === currency && e.paid_by === user)
    .reduce((t, e) => t + e.amount_paise, 0);
  const share = shares
    .filter((s) => s.user_id === user && valid.has(s.expense_id))
    .reduce((t, s) => t + s.amount_paise, 0);
  const net = balances[currency]?.[user] ?? 0;
  return { paid, share, owes: net < 0 ? -net : 0, owed: net > 0 ? net : 0, net };
}

// ---------------------------------------------------------------------------
// Formatting and parsing (no floats)
// ---------------------------------------------------------------------------

/** Indian digit grouping: 12,34,567. */
function groupIndian(intPart: string): string {
  if (intPart.length <= 3) return intPart;
  const last3 = intPart.slice(-3);
  const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

const SYMBOLS: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£', THB: '฿', AED: 'AED ' };

/** formatINR(85000) → "₹850"; formatINR(85050) → "₹850.50". Pass alwaysDecimals for UPI-style output. */
export function formatMoney(paise: Paise, currency = 'INR', opts: { alwaysDecimals?: boolean } = {}): string {
  assertPaise(paise);
  const neg = paise < 0;
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100).toString();
  const p = (abs % 100).toString().padStart(2, '0');
  const sym = SYMBOLS[currency] ?? `${currency} `;
  const grouped = currency === 'INR' ? groupIndian(rupees) : rupees.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const dec = p === '00' && !opts.alwaysDecimals ? '' : `.${p}`;
  return `${neg ? '−' : ''}${sym}${grouped}${dec}`;
}
export const formatINR = (paise: Paise) => formatMoney(paise, 'INR');

/** "850.5" → 85050. Accepts commas and an optional ₹. Returns null if invalid. Pure string maths. */
export function parseToPaise(input: string): Paise | null {
  const s = input.replace(/[₹,\s]/g, '');
  const m = /^(\d{1,11})(?:\.(\d{0,2}))?$/.exec(s);
  if (!m) return null;
  const rupees = Number(m[1]);
  const p = Number((m[2] ?? '').padEnd(2, '0'));
  const v = rupees * 100 + p;
  return Number.isSafeInteger(v) ? v : null;
}

/** Rupees with exactly two decimals, as UPI's `am` parameter expects: 85050 → "850.50". */
export function paiseToDecimalString(paise: Paise): string {
  assertPaise(paise);
  if (paise < 0) throw new MoneyError('Amount must be positive');
  return `${Math.floor(paise / 100)}.${(paise % 100).toString().padStart(2, '0')}`;
}
