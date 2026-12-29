import { insertSql, transaction, update, updateSql } from '../../db/mutations';
import { analytics } from '../../lib/analytics';
import type { Paise, SplitType } from '../../lib/money';
import { supabase } from '../../lib/supabase';
import { ids, uuidv4 } from '../../lib/uuid';

export interface ExpenseInput {
  id?: string;
  tripId: string;
  userId: string;
  description: string;
  amountPaise: Paise;
  currency: string;
  paidBy: string;
  splitType: SplitType;
  spentOn: string;
  shares: Record<string, Paise>;
  shareUnits?: Record<string, number>;
}

/** Expense + shares in one local transaction (uploaded together, in order). */
export async function saveExpense(input: ExpenseInput): Promise<string> {
  const id = input.id ?? uuidv4();
  const isNew = !input.id;
  await transaction(async (tx) => {
    if (isNew) {
      await tx.execute(
        ...insertSql('expenses', {
          id,
          trip_id: input.tripId,
          description: input.description.trim(),
          amount_paise: input.amountPaise,
          currency: input.currency,
          paid_by: input.paidBy,
          split_type: input.splitType,
          spent_on: input.spentOn,
          created_by: input.userId,
        }),
      );
    } else {
      await tx.execute(
        ...updateSql('expenses', id, {
          description: input.description.trim(),
          amount_paise: input.amountPaise,
          currency: input.currency,
          paid_by: input.paidBy,
          split_type: input.splitType,
          spent_on: input.spentOn,
        }),
      );
    }
    const keep = Object.keys(input.shares);
    // Remove people no longer in the split
    const existing = (await tx.getAll<{ id: string; user_id: string }>('SELECT id, user_id FROM expense_shares WHERE expense_id = ?', [id])).filter(
      (s) => !keep.includes(s.user_id),
    );
    for (const s of existing) await tx.execute('DELETE FROM expense_shares WHERE id = ?', [s.id]);
    for (const [userId, amount] of Object.entries(input.shares)) {
      await tx.execute(
        ...insertSql('expense_shares', {
          id: ids.expenseShare(id, userId),
          expense_id: id,
          trip_id: input.tripId,
          user_id: userId,
          amount_paise: amount,
          shares: input.shareUnits?.[userId] ?? null,
        }),
      );
    }
  });
  if (isNew) analytics.track('expense_added', { split: input.splitType, currency: input.currency });
  return id;
}

export async function deleteExpense(id: string) {
  await transaction(async (tx) => {
    await tx.execute('DELETE FROM expense_shares WHERE expense_id = ?', [id]);
    await tx.execute('DELETE FROM expenses WHERE id = ?', [id]);
  });
}

// ---------------------------------------------------------------------------
// Settlements. Getaway records what people say happened; money moves in their own UPI apps.
// ---------------------------------------------------------------------------

export async function startSettlement(p: { tripId: string; from: string; to: string; amountPaise: Paise; currency: string; method: 'upi' | 'cash' | 'other'; createdBy: string }) {
  const id = uuidv4();
  const status = p.method === 'cash' ? (p.createdBy === p.to ? 'confirmed' : 'paid') : 'initiated';
  await transaction(async (tx) => {
    await tx.execute(
      ...insertSql('settlements', {
        id,
        trip_id: p.tripId,
        from_user: p.from,
        to_user: p.to,
        amount_paise: p.amountPaise,
        currency: p.currency,
        status,
        method: p.method,
        created_by: p.createdBy,
      }),
    );
  });
  analytics.track('settlement_initiated', { method: p.method });
  return id;
}

export const markPaid = (id: string) => update('settlements', id, { status: 'paid' });
export const cancelSettlement = (id: string) => update('settlements', id, { status: 'cancelled' });
export async function confirmReceived(id: string) {
  await update('settlements', id, { status: 'confirmed' });
  analytics.track('settlement_confirmed');
}
/** Receiver says it didn't arrive: back to initiated so the payer can try again. */
export const notReceived = (id: string) => update('settlements', id, { status: 'cancelled' });

/** Push the payer a reminder (server checks they really owe you; once per 12 h). Needs a connection. */
export async function remindPayer(tripId: string, fromUser: string): Promise<'sent' | 'too_soon' | 'offline'> {
  const { data, error } = await supabase.rpc('remind_payment', { p_trip: tripId, p_from: fromUser });
  if (error) return 'offline';
  return data ? 'sent' : 'too_soon';
}
