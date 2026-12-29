import { describe, expect, it } from 'vitest';
import {
  computeBalances,
  formatINR,
  formatMoney,
  MoneyError,
  paiseToDecimalString,
  parseToPaise,
  personSummary,
  simplifyDebts,
  splitEqual,
  splitExact,
  splitShares,
  type ExpenseLike,
  type ShareLike,
} from './money';

const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

describe('splitEqual', () => {
  it('₹1,000 ÷ 3 adds up to the exact paise, remainder by id order', () => {
    const r = splitEqual(100000, ['c', 'a', 'b']);
    expect(r).toEqual({ a: 33334, b: 33333, c: 33333 });
    expect(sum(r)).toBe(100000);
  });
  it('is deterministic regardless of input order and ignores duplicates', () => {
    expect(splitEqual(1001, ['b', 'a', 'a'])).toEqual(splitEqual(1001, ['a', 'b']));
  });
  it('handles 1 paisa across many people', () => {
    const r = splitEqual(1, ['a', 'b', 'c']);
    expect(r).toEqual({ a: 1, b: 0, c: 0 });
  });
  it('rejects floats and empty participants', () => {
    expect(() => splitEqual(10.5, ['a'])).toThrow(MoneyError);
    expect(() => splitEqual(100, [])).toThrow(MoneyError);
  });
  it('always sums exactly for many random cases', () => {
    for (let i = 0; i < 500; i++) {
      const amt = 1 + Math.floor(Math.random() * 10_000_000);
      const n = 1 + Math.floor(Math.random() * 15);
      const people = Array.from({ length: n }, (_, k) => `u${k}`);
      const r = splitEqual(amt, people);
      expect(sum(r)).toBe(amt);
      const vals = Object.values(r);
      expect(Math.max(...vals) - Math.min(...vals)).toBeLessThanOrEqual(1);
    }
  });
});

describe('splitExact', () => {
  it('accepts amounts that add up', () => {
    expect(splitExact(1000, { a: 600, b: 400, c: 0 })).toEqual({ a: 600, b: 400 });
  });
  it('explains what is left or over', () => {
    expect(() => splitExact(1000, { a: 600, b: 300 })).toThrow('₹1 left to assign');
    expect(() => splitExact(1000, { a: 600, b: 500 })).toThrow('₹1 more than the total');
  });
});

describe('splitShares', () => {
  it('splits 2:1:1 exactly', () => {
    expect(splitShares(100000, { a: 2, b: 1, c: 1 })).toEqual({ a: 50000, b: 25000, c: 25000 });
  });
  it('uses largest remainder and adds up', () => {
    const r = splitShares(1000, { a: 1, b: 1, c: 1 });
    expect(sum(r)).toBe(1000);
    expect(r).toEqual({ a: 334, b: 333, c: 333 });
    const r2 = splitShares(99999, { a: 3, b: 5, c: 7 });
    expect(sum(r2)).toBe(99999);
  });
  it('random cases sum exactly', () => {
    for (let i = 0; i < 300; i++) {
      const amt = 1 + Math.floor(Math.random() * 5_000_000);
      const shares: Record<string, number> = {};
      for (let k = 0; k < 1 + Math.floor(Math.random() * 10); k++) shares[`u${k}`] = 1 + Math.floor(Math.random() * 5);
      expect(sum(splitShares(amt, shares))).toBe(amt);
    }
  });
});

describe('balances and debt simplification: 4 people, 10 mixed expenses', () => {
  const [A, B, C, D] = ['arjun', 'priya', 'rahul', 'sneha'];
  const all = [A, B, C, D];
  const expenses: ExpenseLike[] = [];
  const shares: ShareLike[] = [];
  const add = (id: string, paid_by: string, amount: number, split: Record<string, number>) => {
    expenses.push({ id, paid_by, amount_paise: amount, currency: 'INR' });
    for (const [user_id, amount_paise] of Object.entries(split)) shares.push({ expense_id: id, user_id, amount_paise });
  };
  add('e1', A, 1200000, splitEqual(1200000, all)); // stay ₹12,000
  add('e2', B, 345050, splitEqual(345050, all)); // dinner ₹3,450.50
  add('e3', C, 100000, splitEqual(100000, [A, B, C])); // ₹1,000 ÷ 3
  add('e4', D, 80000, splitExact(80000, { [A]: 20000, [D]: 60000 }));
  add('e5', A, 250000, splitShares(250000, { [A]: 2, [B]: 1, [C]: 1, [D]: 1 }));
  add('e6', B, 9999, splitEqual(9999, all));
  add('e7', C, 640000, splitEqual(640000, all)); // scooters
  add('e8', D, 15000, splitEqual(15000, [B, D]));
  add('e9', A, 33333, splitEqual(33333, [C, D]));
  add('e10', B, 120000, splitShares(120000, { [A]: 1, [B]: 1, [C]: 2, [D]: 2 }));

  const { balances, invalidExpenseIds } = computeBalances(expenses, shares);
  const inr = balances.INR!;

  it('every expense is valid and balances sum to zero', () => {
    expect(invalidExpenseIds).toEqual([]);
    expect(sum(inr)).toBe(0);
  });

  it('matches hand-computed nets', () => {
    // paid - owed per person, computed independently
    const paid: Record<string, number> = { [A]: 0, [B]: 0, [C]: 0, [D]: 0 };
    const owed: Record<string, number> = { [A]: 0, [B]: 0, [C]: 0, [D]: 0 };
    for (const e of expenses) paid[e.paid_by]! += e.amount_paise;
    for (const s of shares) owed[s.user_id]! += s.amount_paise;
    for (const u of all) expect(inr[u] ?? 0).toBe(paid[u]! - owed[u]!);
  });

  it('simplifies to at most n-1 payments that clear everything', () => {
    const payments = simplifyDebts(balances);
    expect(payments.length).toBeLessThanOrEqual(3);
    const after = { ...inr };
    for (const p of payments) {
      expect(p.amount_paise).toBeGreaterThan(0);
      after[p.from] = (after[p.from] ?? 0) + p.amount_paise;
      after[p.to] = (after[p.to] ?? 0) - p.amount_paise;
    }
    for (const u of all) expect(after[u] ?? 0).toBe(0);
  });

  it('counts settlements once paid, not when only initiated', () => {
    const [p] = simplifyDebts(balances);
    const initiated = computeBalances(expenses, shares, [{ from_user: p!.from, to_user: p!.to, amount_paise: p!.amount_paise, currency: 'INR', status: 'initiated' }]);
    expect(initiated.balances).toEqual(balances);
    const paid = computeBalances(expenses, shares, [{ from_user: p!.from, to_user: p!.to, amount_paise: p!.amount_paise, currency: 'INR', status: 'paid' }]);
    expect(simplifyDebts(paid.balances).length).toBeLessThan(simplifyDebts(balances).length + 1);
    expect(sum(paid.balances.INR!)).toBe(0);
  });

  it('per-person summary', () => {
    const s = personSummary(A, 'INR', expenses, shares, balances);
    expect(s.paid).toBe(1200000 + 250000 + 33333);
    expect(s.net).toBe(inr[A] ?? 0);
    expect(s.owes === 0 || s.owed === 0).toBe(true);
  });
});

describe('balances edge cases', () => {
  it('excludes expenses whose shares do not add up (still syncing)', () => {
    const r = computeBalances(
      [{ id: 'x', paid_by: 'a', amount_paise: 1000, currency: 'INR' }],
      [{ expense_id: 'x', user_id: 'b', amount_paise: 400 }],
    );
    expect(r.invalidExpenseIds).toEqual(['x']);
    expect(r.balances).toEqual({});
  });
  it('keeps currencies separate', () => {
    const r = computeBalances(
      [
        { id: '1', paid_by: 'a', amount_paise: 1000, currency: 'INR' },
        { id: '2', paid_by: 'b', amount_paise: 500, currency: 'THB' },
      ],
      [
        { expense_id: '1', user_id: 'b', amount_paise: 1000 },
        { expense_id: '2', user_id: 'a', amount_paise: 500 },
      ],
    );
    expect(simplifyDebts(r.balances)).toEqual([
      { from: 'b', to: 'a', amount_paise: 1000, currency: 'INR' },
      { from: 'a', to: 'b', amount_paise: 500, currency: 'THB' },
    ]);
  });
});

describe('formatting and parsing', () => {
  it('formats Indian grouping', () => {
    expect(formatINR(85000)).toBe('₹850');
    expect(formatINR(85050)).toBe('₹850.50');
    expect(formatINR(123456789)).toBe('₹12,34,567.89');
    expect(formatINR(-1500)).toBe('−₹15');
    expect(formatMoney(100000000, 'USD')).toBe('$1,000,000');
  });
  it('parses without floats', () => {
    expect(parseToPaise('850')).toBe(85000);
    expect(parseToPaise('850.5')).toBe(85050);
    expect(parseToPaise('₹1,234.56')).toBe(123456);
    expect(parseToPaise('0.1')).toBe(10);
    expect(parseToPaise('1.234')).toBeNull();
    expect(parseToPaise('abc')).toBeNull();
    expect(parseToPaise('')).toBeNull();
  });
  it('UPI amount string', () => {
    expect(paiseToDecimalString(85000)).toBe('850.00');
    expect(paiseToDecimalString(5)).toBe('0.05');
  });
});
