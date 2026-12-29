import { format } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useUserId } from '../../../../../src/features/auth/AuthProvider';
import { ExpenseForm } from '../../../../../src/features/expenses/ExpenseForm';
import { useTrip, useTripMembers } from '../../../../../src/features/trips/queries';
import { tripDays, todayIn } from '../../../../../src/features/trips/stage';
import { TripGate } from '../../../../../src/features/trips/TripGate';
import { BackHeader, Screen } from '../../../../../src/ui';

export default function NewExpense() {
  const { tripId, description, amount } = useLocalSearchParams<{ tripId: string; description?: string; amount?: string }>();
  const userId = useUserId();
  const { trip } = useTrip(tripId);
  const { data: members } = useTripMembers(tripId);
  const days = useMemo(() => (trip ? tripDays(trip) : []), [trip]);
  const today = todayIn();
  const ready = trip && members.length > 0;
  return (
    <TripGate tripId={tripId} userId={userId}>
      <Screen header={<BackHeader title="Add expense" />}>
        {ready ? (
          <ExpenseForm
            tripId={tripId}
            userId={userId}
            members={members}
            days={days}
            initial={{
              description: description ?? '',
              amountText: amount ?? '',
              currency: 'INR',
              paidBy: userId,
              splitType: 'equal',
              participants: members.map((m) => m.user_id),
              exact: {},
              units: {},
              spentOn: days.includes(today) ? today : days[0] && today < days[0] ? today : format(new Date(), 'yyyy-MM-dd'),
            }}
            onSaved={() => (router.canGoBack() ? router.back() : router.replace(`/trip/${tripId}/expenses`))}
          />
        ) : null}
      </Screen>
    </TripGate>
  );
}
