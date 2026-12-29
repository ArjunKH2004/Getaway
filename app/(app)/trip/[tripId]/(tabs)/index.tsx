import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserId } from '../../../../../src/features/auth/AuthProvider';
import { PushPrompt } from '../../../../../src/features/notifications/PushPrompt';
import { useTravelTimes } from '../../../../../src/features/map/travel';
import { PaywallSheet } from '../../../../../src/features/pass/PaywallSheet';
import { PlanBoard } from '../../../../../src/features/plan/PlanBoard';
import { useState } from 'react';
import type { TravelMode } from '../../../../../src/lib/geo';
import { useMyTripRole, usePlanItems, useTrip, useTripMembers } from '../../../../../src/features/trips/queries';
import { TripGate } from '../../../../../src/features/trips/TripGate';
import { TripHeader } from '../../../../../src/features/trips/TripHeader';
import { WhatsNext } from '../../../../../src/features/trips/WhatsNext';
import { SosButton } from '../../../../../src/features/sos/SosButton';
import { Banners, Text, layout, space, useTheme } from '../../../../../src/ui';

export default function PlanTab() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  return (
    <TripGate tripId={tripId} userId={userId}>
      <PlanTabInner tripId={tripId} userId={userId} />
    </TripGate>
  );
}

function PlanTabInner({ tripId, userId }: { tripId: string; userId: string }) {
  const { colors } = useTheme();
  const { trip, stage } = useTrip(tripId);
  const { data: members } = useTripMembers(tripId);
  const { data: items } = usePlanItems(tripId);
  const { isOrganizer } = useMyTripRole(tripId, userId);
  const travel = useTravelTimes(items, (trip?.travel_mode as TravelMode) ?? 'driving');
  const [paywall, setPaywall] = useState(false);
  if (!trip || !stage) return null;

  const header = (
    <View style={{ gap: space.lg, paddingBottom: space.sm }}>
      <TripHeader trip={trip} stage={stage} members={members} />
      {stage === 'active' ? <SosButton tripId={tripId} userId={userId} /> : null}
      <WhatsNext trip={trip} stage={stage} userId={userId} />
      <PushPrompt userId={userId} reason="We’ll tell you when friends join, add ideas, change the plan or assign you a to-do." />
      <Text variant="title" accessibilityRole="header" style={{ marginTop: space.sm }}>Plan</Text>
      {items.length === 0 ? (
        <Text tone="muted">Nothing planned yet. Add activities to a day, or move agreed ideas into the plan.</Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <Banners />
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <PlanBoard trip={trip} items={items} userId={userId} isOrganizer={isOrganizer} header={header} travelTimes={travel} onNeedPass={() => setPaywall(true)} />
      </View>
      {paywall ? <PaywallSheet feature="optimize" priceLabel={null} onClose={() => setPaywall(false)} /> : null}
    </SafeAreaView>
  );
}
