import { useQuery } from '@powersync/react';
import { useMemo } from 'react';
import type { Expense, ExpenseShare, Settlement } from '../../db/schema';
import { computeBalances, simplifyDebts, type Balances, type Payment } from '../../lib/money';

export interface ExpenseRow extends Expense {
  payer_name: string | null;
}

export function useTripMoney(tripId: string) {
  const { data: expenses, isLoading } = useQuery<ExpenseRow>(
    `SELECT e.*, p.display_name AS payer_name FROM expenses e LEFT JOIN profiles p ON p.id = e.paid_by
      WHERE e.trip_id = ? ORDER BY e.spent_on DESC, e.created_at DESC`,
    [tripId],
  );
  const { data: shares } = useQuery<ExpenseShare>('SELECT * FROM expense_shares WHERE trip_id = ?', [tripId]);
  const { data: settlements } = useQuery<Settlement>('SELECT * FROM settlements WHERE trip_id = ? ORDER BY created_at DESC', [tripId]);

  return useMemo(() => {
    const exp = expenses.map((e) => ({ id: e.id, amount_paise: e.amount_paise ?? 0, currency: e.currency ?? 'INR', paid_by: e.paid_by ?? '' }));
    const sh = shares.map((s) => ({ expense_id: s.expense_id ?? '', user_id: s.user_id ?? '', amount_paise: s.amount_paise ?? 0 }));
    const st = settlements.map((s) => ({
      from_user: s.from_user ?? '',
      to_user: s.to_user ?? '',
      amount_paise: s.amount_paise ?? 0,
      currency: s.currency ?? 'INR',
      status: s.status ?? 'initiated',
    }));
    const { balances, invalidExpenseIds } = computeBalances(exp, sh, st);
    let payments: Payment[] = [];
    try {
      payments = simplifyDebts(balances);
    } catch {
      payments = [];
    }
    return { isLoading, expenses, shares, settlements, balances, payments, invalidExpenseIds, plainExpenses: exp, plainShares: sh };
  }, [isLoading, expenses, shares, settlements]);
}

export type TripMoney = ReturnType<typeof useTripMoney>;
export type { Balances, Payment };
