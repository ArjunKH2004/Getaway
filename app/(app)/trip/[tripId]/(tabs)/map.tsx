import { useLocalSearchParams } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useUserId } from '../../../../../src/features/auth/AuthProvider';
import { formatDay } from '../../../../../src/features/trips/format';
import { usePlanItems } from '../../../../../src/features/trips/queries';
import { TripGate } from '../../../../../src/features/trips/TripGate';
import { Card, EmptyState, Row, Screen, Text, space, useTheme } from '../../../../../src/ui';

// The interactive map (Mapbox, live location, offline packs) lands in Milestones 4–5.
// Until then this tab lists the trip's places by day so it's useful offline.
export default function MapTab() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  const { colors } = useTheme();
  const { data } = usePlanItems(tripId);
  const places = data.filter((p) => p.place_name);
  return (
    <TripGate tripId={tripId} userId={userId}>
      <Screen edges={['top']}>
        <Text variant="display" accessibilityRole="header">Places</Text>
        {places.length === 0 ? (
          <EmptyState icon={MapPin} title="No places yet" body="Add places to your plan and they’ll show up here." />
        ) : (
          places.map((p) => (
            <Card key={p.id} style={{ gap: space.xs }}>
              <Row><MapPin size={18} color={colors.accent} /><Text variant="bodyStrong" style={{ flex: 1 }}>{p.place_name}</Text></Row>
              <Text tone="muted">{p.title}{p.day ? ` · ${formatDay(p.day)}` : ''}</Text>
            </Card>
          ))
        )}
      </Screen>
    </TripGate>
  );
}
