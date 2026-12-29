import { useQuery } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image } from 'expo-image';
import type { Expense, ExpenseShare } from '../../../../../src/db/schema';
import { useUserId } from '../../../../../src/features/auth/AuthProvider';
import { deleteExpense } from '../../../../../src/features/expenses/api';
import { ExpenseForm } from '../../../../../src/features/expenses/ExpenseForm';
import { useMyTripRole, useTrip, useTripMembers } from '../../../../../src/features/trips/queries';
import { tripDays } from '../../../../../src/features/trips/stage';
import { TripGate } from '../../../../../src/features/trips/TripGate';
import { signedUrl } from '../../../../../src/features/uploads/queue';
import { formatMoney, paiseToDecimalString } from '../../../../../src/lib/money';
import { BackHeader, Button, Card, Screen, Text, space } from '../../../../../src/ui';

export default function EditExpense() {
  const { tripId, expenseId } = useLocalSearchParams<{ tripId: string; expenseId: string }>();
  const userId = useUserId();
  const { trip } = useTrip(tripId);
  const { data: members } = useTripMembers(tripId);
  const { isOrganizer } = useMyTripRole(tripId, userId);
  const { data: rows } = useQuery<Expense>('SELECT * FROM expenses WHERE id = ?', [expenseId]);
  const { data: shares } = useQuery<ExpenseShare>('SELECT * FROM expense_shares WHERE expense_id = ?', [expenseId]);
  const e = rows[0];
  const days = useMemo(() => (trip ? tripDays(trip) : []), [trip]);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  useEffect(() => {
    if (e?.receipt_path) void signedUrl('receipts', e.receipt_path).then(setReceiptUrl);
  }, [e?.receipt_path]);

  if (!e || !trip || members.length === 0) return <Screen header={<BackHeader title="Expense" />}>{null}</Screen>;
  const canEdit = e.created_by === userId || e.paid_by === userId || isOrganizer;

  return (
    <TripGate tripId={tripId} userId={userId}>
      <Screen header={<BackHeader title={canEdit ? 'Edit expense' : 'Expense'} />}>
        {canEdit ? (
          <ExpenseForm
            key={e.updated_at ?? e.id}
            tripId={tripId}
            userId={userId}
            members={members}
            days={days}
            initial={{
              id: e.id,
              description: e.description ?? '',
              amountText: paiseToDecimalString(e.amount_paise ?? 0),
              currency: e.currency ?? 'INR',
              paidBy: e.paid_by ?? userId,
              splitType: (e.split_type as 'equal' | 'exact' | 'shares') ?? 'equal',
              participants: shares.map((s) => s.user_id!),
              exact: Object.fromEntries(shares.map((s) => [s.user_id!, paiseToDecimalString(s.amount_paise ?? 0)])),
              units: Object.fromEntries(shares.map((s) => [s.user_id!, s.shares ?? 1])),
              spentOn: e.spent_on ?? days[0] ?? '',
            }}
            onSaved={() => (router.canGoBack() ? router.back() : router.replace(`/trip/${tripId}/expenses`))}
          />
        ) : (
          <Card style={{ gap: space.sm }}>
            <Text variant="heading">{e.description}</Text>
            <Text variant="amount">{formatMoney(e.amount_paise ?? 0, e.currency ?? 'INR')}</Text>
            <Text tone="muted">Only the person who added it, the payer or an organizer can change it.</Text>
          </Card>
        )}
        {receiptUrl ? <Image source={{ uri: receiptUrl }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 12 }} contentFit="cover" accessibilityLabel="Receipt photo" /> : null}
        {canEdit ? (
          <Button title="Delete expense" variant="ghost" onPress={async () => { await deleteExpense(e.id); if (router.canGoBack()) router.back(); else router.replace(`/trip/${tripId}/expenses`); }} />
        ) : null}
      </Screen>
    </TripGate>
  );
}
