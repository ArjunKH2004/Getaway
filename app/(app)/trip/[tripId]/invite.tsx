import { useLocalSearchParams } from 'expo-router';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { InvitePanel } from '../../../../src/features/invites/InvitePanel';
import { useTrip } from '../../../../src/features/trips/queries';
import { TripGate } from '../../../../src/features/trips/TripGate';
import { BackHeader, Screen, Text } from '../../../../src/ui';

export default function TripInvite() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  const { trip } = useTrip(tripId);
  return (
    <TripGate tripId={tripId} userId={userId}>
      <Screen header={<BackHeader title="Invite people" />}>
        <Text variant="display" accessibilityRole="header">Invite to {trip?.name}</Text>
        <Text variant="subtitle" tone="muted">
          Friends can join from the link in their phone browser. No app needed to see the plan, vote and split costs.
        </Text>
        {trip ? <InvitePanel target={{ kind: 'trip', id: tripId }} name={trip.name ?? ''} userId={userId} /> : null}
      </Screen>
    </TripGate>
  );
}
