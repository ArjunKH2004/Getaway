import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { insert } from '../../db/mutations';
import { BackHeader, Button, Card, EmptyState, Screen, Text, space, useTheme } from '../../ui';
import { useMyTripRole, useTrip } from './queries';
import { formatDateRange } from './format';

/** Loading / not found / "join this getaway" states shared by every trip screen. */
export function TripGate({ tripId, userId, children }: { tripId: string; userId: string; children: ReactNode }) {
  const { trip, isLoading } = useTrip(tripId);
  const { isMember } = useMyTripRole(tripId, userId);
  const { colors } = useTheme();
  if (!trip) {
    return (
      <Screen header={<BackHeader />}>
        {isLoading ? (
          <View style={{ paddingTop: space.xxl }}><ActivityIndicator color={colors.accent} /></View>
        ) : (
          <EmptyState title="Getaway not found" body="It may have been deleted, or you were removed from it." action={<Button title="Go home" variant="secondary" onPress={() => router.replace('/')} />} />
        )}
      </Screen>
    );
  }
  if (!isMember) {
    return (
      <Screen header={<BackHeader />}>
        <Text variant="display">{trip.name}</Text>
        <Card style={{ gap: space.sm }}>
          <Text variant="subtitle">{formatDateRange(trip)}</Text>
          <Text tone="muted">You’re in this group but not on this getaway yet.</Text>
        </Card>
        <Button
          title="Join this getaway"
          onPress={() => insert('trip_members', { trip_id: tripId, user_id: userId, role: 'member', joined_at: new Date().toISOString(), invited_by: null })}
        />
      </Screen>
    );
  }
  return <>{children}</>;
}
