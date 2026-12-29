import { router, useLocalSearchParams } from 'expo-router';
import { Plus, Receipt, Wallet } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { useUserId } from '../../../../../src/features/auth/AuthProvider';
import { confirmReceived, markPaid, cancelSettlement, notReceived, remindPayer, startSettlement } from '../../../../../src/features/expenses/api';
import { useTripMoney, type Payment } from '../../../../../src/features/expenses/queries';
import { SettleSheet } from '../../../../../src/features/expenses/SettleSheet';
import { formatDay } from '../../../../../src/features/trips/format';
import { useTrip, useTripMembers } from '../../../../../src/features/trips/queries';
import { TripGate } from '../../../../../src/features/trips/TripGate';
import { formatMoney, personSummary } from '../../../../../src/lib/money';
import { BackHeader, Badge, Button, Card, EmptyState, ListSkeleton, Row, Screen, SyncStatus, Text, space, useTheme } from '../../../../../src/ui';

export default function ExpensesScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  return (
    <TripGate tripId={tripId} userId={userId}>
      <Expenses tripId={tripId} userId={userId} />
    </TripGate>
  );
}

function notify(msg: string) {
  if (Platform.OS === 'web') window.alert(msg);
  else Alert.alert(msg);
}

function Expenses({ tripId, userId }: { tripId: string; userId: string }) {
  const { colors } = useTheme();
  const { trip } = useTrip(tripId);
  const { data: members } = useTripMembers(tripId);
  const money = useTripMoney(tripId);
  const [paying, setPaying] = useState<Payment | null>(null);
  const name = (id: string) => (id === userId ? 'You' : members.find((m) => m.user_id === id)?.display_name || 'Someone');
  const vpa = (id: string) => members.find((m) => m.user_id === id)?.upi_vpa ?? null;

  const currencies = Object.keys(money.balances).length ? Object.keys(money.balances).sort() : ['INR'];
  const awaitingMe = money.settlements.filter((s) => s.to_user === userId && s.status === 'paid');
  const myOpen = money.settlements.filter((s) => s.from_user === userId && s.status === 'initiated');
  const otherPaid = money.settlements.filter((s) => s.status === 'paid' && s.to_user !== userId);

  const expenseList = money.expenses;
  const byDay = useMemo(() => {
    const m = new Map<string, typeof expenseList>();
    for (const e of expenseList) m.set(e.spent_on ?? '', [...(m.get(e.spent_on ?? '') ?? []), e]);
    return [...m.entries()];
  }, [expenseList]);

  return (
    <Screen
      header={<BackHeader title="Expenses" />}
      footer={<Button title="Add expense" variant="secondary" icon={Plus} onPress={() => router.push(`/trip/${tripId}/expenses/new`)} />}
    >
      {currencies.map((cur) => {
        const s = personSummary(userId, cur, money.plainExpenses, money.plainShares, money.balances);
        return (
          <Card key={cur} style={{ gap: space.md }}>
            {currencies.length > 1 ? <Badge label={cur} tone="outline" /> : null}
            <Row style={{ justifyContent: 'space-between' }}>
              <Stat label="You paid" value={formatMoney(s.paid, cur)} />
              <Stat label="Your share" value={formatMoney(s.share, cur)} />
            </Row>
            <View style={{ height: 1, backgroundColor: colors.border }} />
            {s.owes > 0 ? <Text variant="heading">You owe {formatMoney(s.owes, cur)}</Text> : null}
            {s.owed > 0 ? <Text variant="heading" style={{ color: colors.success }}>You’re owed {formatMoney(s.owed, cur)}</Text> : null}
            {s.owes === 0 && s.owed === 0 ? <Text variant="heading">You’re all square</Text> : null}
          </Card>
        );
      })}

      {awaitingMe.map((s) => (
        <Card key={s.id} tone="accent" style={{ gap: space.md }}>
          <Text variant="bodyStrong">{name(s.from_user!)} says they paid you {formatMoney(s.amount_paise ?? 0, s.currency ?? 'INR')}</Text>
          <Text variant="caption" tone="muted">{s.method === 'cash' ? 'In cash or another way' : 'Check your UPI app or bank'}</Text>
          <Row>
            <Button title="Received" size="small" fullWidth={false} onPress={() => confirmReceived(s.id)} />
            <Button title="Not received" size="small" variant="secondary" fullWidth={false} onPress={() => notReceived(s.id)} />
          </Row>
        </Card>
      ))}
      {myOpen.map((s) => (
        <Card key={s.id} tone="blue" style={{ gap: space.md }}>
          <Text variant="bodyStrong">Did your payment of {formatMoney(s.amount_paise ?? 0, s.currency ?? 'INR')} to {name(s.to_user!)} go through?</Text>
          <Row>
            <Button title="Yes" size="small" fullWidth={false} onPress={() => markPaid(s.id)} />
            <Button title="No" size="small" variant="secondary" fullWidth={false} onPress={() => cancelSettlement(s.id)} />
          </Row>
        </Card>
      ))}

      <Text variant="title" accessibilityRole="header">Settle up</Text>
      {money.payments.length === 0 ? (
        <Text tone="muted">{money.expenses.length ? 'Everyone is settled. Nice.' : 'Add expenses and Getaway works out who owes whom.'}</Text>
      ) : (
        <>
          <Text tone="muted">
            {money.payments.length} {money.payments.length === 1 ? 'payment settles' : 'payments settle'} everything
          </Text>
          {money.payments.map((p) => {
            const mine = p.from === userId;
            const toMe = p.to === userId;
            const amt = formatMoney(p.amount_paise, p.currency);
            return (
              <Card key={`${p.from}-${p.to}-${p.currency}`} style={{ gap: space.md, opacity: mine || toMe ? 1 : 0.75 }}>
                <Text variant="bodyStrong">
                  {mine ? `You owe ${name(p.to)} ${amt}` : toMe ? `${name(p.from)} owes you ${amt}` : `${name(p.from)} owes ${name(p.to)} ${amt}`}
                </Text>
                {mine ? <Button title="Settle up" icon={Wallet} size="small" onPress={() => setPaying(p)} /> : null}
                {toMe ? (
                  <Row>
                    <Button
                      title="Remind"
                      size="small"
                      variant="secondary"
                      fullWidth={false}
                      onPress={async () => {
                        const r = await remindPayer(tripId, p.from);
                        notify(r === 'sent' ? `Reminder sent to ${name(p.from)}` : r === 'too_soon' ? 'You reminded them recently. Try again later.' : 'Reminders need a connection.');
                      }}
                    />
                    <Button
                      title="Got it in cash"
                      size="small"
                      variant="ghost"
                      fullWidth={false}
                      onPress={() => startSettlement({ tripId, from: p.from, to: userId, amountPaise: p.amount_paise, currency: p.currency, method: 'cash', createdBy: userId })}
                    />
                  </Row>
                ) : null}
              </Card>
            );
          })}
        </>
      )}
      {otherPaid.length ? (
        <Text variant="caption" tone="muted">{otherPaid.length} payment{otherPaid.length > 1 ? 's' : ''} waiting for confirmation.</Text>
      ) : null}
      {money.invalidExpenseIds.length ? (
        <Text variant="caption" tone="muted">{money.invalidExpenseIds.length} expense{money.invalidExpenseIds.length > 1 ? 's are' : ' is'} still syncing and not counted yet.</Text>
      ) : null}

      <Text variant="title" accessibilityRole="header">Expenses</Text>
      {money.isLoading ? (
        <ListSkeleton label="Loading expenses" rows={3} />
      ) : money.expenses.length === 0 ? (
        <EmptyState icon={Receipt} title="No expenses yet" body="Add what you spend. There’s no daily limit, and it works offline." />
      ) : (
        byDay.map(([day, list]) => {
          const totals = new Map<string, number>();
          for (const e of list) totals.set(e.currency ?? 'INR', (totals.get(e.currency ?? 'INR') ?? 0) + (e.amount_paise ?? 0));
          return (
            <View key={day} style={{ gap: space.sm }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text variant="label">{day ? formatDay(day) : 'No date'}</Text>
                <Text variant="label" tone="muted">{[...totals.entries()].map(([c, t]) => formatMoney(t, c)).join(' · ')}</Text>
              </Row>
              {list.map((e) => {
                const myShare = money.shares.find((s) => s.expense_id === e.id && s.user_id === userId)?.amount_paise ?? 0;
                return (
                  <Pressable
                    key={e.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${e.description}, ${formatMoney(e.amount_paise ?? 0, e.currency ?? 'INR')}, paid by ${name(e.paid_by!)}`}
                    onPress={() => router.push(`/trip/${tripId}/expenses/${e.id}`)}
                  >
                    <Card style={{ gap: space.xs }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>{e.description}</Text>
                        <Text variant="bodyStrong">{formatMoney(e.amount_paise ?? 0, e.currency ?? 'INR')}</Text>
                      </Row>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <Text variant="caption" tone="muted">{name(e.paid_by!)} paid{myShare ? ` · your share ${formatMoney(myShare, e.currency ?? 'INR')}` : ''}</Text>
                        <SyncStatus id={e.id} />
                      </Row>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          );
        })
      )}

      {paying && trip ? (
        <SettleSheet
          payment={paying}
          tripId={tripId}
          tripName={trip.name ?? 'Getaway'}
          userId={userId}
          payeeName={name(paying.to)}
          payeeVpa={vpa(paying.to)}
          onClose={() => setPaying(null)}
        />
      ) : null}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="caption" tone="muted">{label}</Text>
      <Text variant="heading">{value}</Text>
    </View>
  );
}
