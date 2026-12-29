import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@powersync/react';
import type { Trip } from '../../../../src/db/schema';
import { BackHeader, Screen, Text } from '../../../../src/ui';

// Replaced by Getaway Home (Plan / Map / More) in Milestone 2.
export default function TripPlaceholder() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { data } = useQuery<Trip>('SELECT * FROM trips WHERE id = ?', [tripId]);
  return (
    <Screen header={<BackHeader title={data[0]?.name ?? 'Getaway'} />}>
      <Text>Getaway Home arrives in Milestone 2.</Text>
    </Screen>
  );
}
