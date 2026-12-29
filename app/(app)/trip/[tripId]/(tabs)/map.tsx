import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserId } from '../../../../../src/features/auth/AuthProvider';
import { LiveLocationPanel } from '../../../../../src/features/location/LiveLocationPanel';
import { useLiveMembers } from '../../../../../src/features/location/useLiveMembers';
import { mapPlaces } from '../../../../../src/features/map/model';
import { OfflineMaps } from '../../../../../src/features/map/OfflineMaps';
import { TripMap } from '../../../../../src/features/map/TripMap';
import { usePass } from '../../../../../src/features/pass/entitlements';
import { PaywallSheet } from '../../../../../src/features/pass/PaywallSheet';
import { usePlanItems, useTrip } from '../../../../../src/features/trips/queries';
import { TripGate } from '../../../../../src/features/trips/TripGate';
import { SosButton } from '../../../../../src/features/sos/SosButton';
import { Banners, Text, layout, space, useTheme } from '../../../../../src/ui';

export default function MapTab() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  return (
    <TripGate tripId={tripId} userId={userId}>
      <MapScreen tripId={tripId} userId={userId} />
    </TripGate>
  );
}

function MapScreen({ tripId, userId }: { tripId: string; userId: string }) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const { trip, stage } = useTrip(tripId);
  const { data: items } = usePlanItems(tripId);
  const pass = usePass(tripId, userId);
  const members = useLiveMembers(tripId, userId);
  const [paywall, setPaywall] = useState(false);
  const places = useMemo(() => (trip ? mapPlaces(trip, items) : []), [trip, items]);
  if (!trip || !stage) return null;
  const center = trip.destination_lat != null && trip.destination_lng != null ? { lat: trip.destination_lat, lng: trip.destination_lng } : null;
  const native = Platform.OS !== 'web';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <Banners />
      <ScrollView contentContainerStyle={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingBottom: space.xxl }}>
        <View style={{ paddingHorizontal: space.gutter, paddingVertical: space.md }}>
          <Text variant="display" accessibilityRole="header">Map</Text>
        </View>
        {native ? (
          <View style={{ height: Math.round(height * 0.5), marginHorizontal: space.gutter, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
            <TripMap places={places} members={members} center={center} showMe={stage === 'active'} />
          </View>
        ) : null}
        <View style={{ padding: space.gutter, gap: space.lg }}>
          {stage === 'active' ? <SosButton tripId={tripId} userId={userId} /> : null}
          <LiveLocationPanel trip={trip} stage={stage} userId={userId} members={members} />
          {!native ? <TripMap places={places} members={members} center={center} /> : null}
          <OfflineMaps trip={trip} items={items} passActive={pass.active} onNeedPass={() => setPaywall(true)} />
        </View>
      </ScrollView>
      {paywall ? <PaywallSheet feature="offline_full" priceLabel={null} onClose={() => setPaywall(false)} /> : null}
    </SafeAreaView>
  );
}
