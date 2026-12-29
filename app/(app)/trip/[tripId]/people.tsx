import { router, useLocalSearchParams } from 'expo-router';
import { UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { remove, insert } from '../../../../src/db/mutations';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { useMyTripRole, useNotJoined, useTrip, useTripMembers, type TripMemberRow } from '../../../../src/features/trips/queries';
import { TripGate } from '../../../../src/features/trips/TripGate';
import { Avatar, BackHeader, Badge, Button, Card, IconButton, Row, Screen, Sheet, Text, space } from '../../../../src/ui';

export default function PeopleScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  return (
    <TripGate tripId={tripId} userId={userId}>
      <People tripId={tripId} userId={userId} />
    </TripGate>
  );
}

function People({ tripId, userId }: { tripId: string; userId: string }) {
  const { trip } = useTrip(tripId);
  const { data: members } = useTripMembers(tripId);
  const notJoined = useNotJoined(trip);
  const { isOrganizer } = useMyTripRole(tripId, userId);
  const [selected, setSelected] = useState<TripMemberRow | null>(null);

  return (
    <Screen header={<BackHeader title="People" right={<IconButton icon={UserPlus} accessibilityLabel="Invite people" onPress={() => router.push(`/trip/${tripId}/invite`)} />} />}>
      <Text variant="subtitle">{members.length} on this getaway</Text>
      <Card style={{ gap: space.md }}>
        {members.map((m) => (
          <Row key={m.user_id}>
            <Avatar name={m.display_name} uri={m.avatar_url} size={40} />
            <Text style={{ flex: 1 }} numberOfLines={1} onPress={isOrganizer && m.user_id !== userId ? () => setSelected(m) : undefined}>
              {m.display_name || 'Member'}{m.user_id === userId ? ' (you)' : ''}
            </Text>
            {m.role === 'organizer' ? <Badge label="Organizer" tone="accent" /> : null}
          </Row>
        ))}
      </Card>
      {notJoined.length ? (
        <>
          <Text variant="subtitle">In the group, not on this trip</Text>
          <Card style={{ gap: space.md }}>
            {notJoined.map((m) => (
              <Row key={m.user_id}>
                <Avatar name={m.display_name} size={40} />
                <Text style={{ flex: 1 }}>{m.display_name || 'Member'}</Text>
                {isOrganizer ? (
                  <Button
                    title="Add"
                    size="small"
                    variant="secondary"
                    fullWidth={false}
                    onPress={() => insert('trip_members', { trip_id: tripId, user_id: m.user_id, role: 'member', joined_at: new Date().toISOString(), invited_by: userId })}
                  />
                ) : null}
              </Row>
            ))}
          </Card>
        </>
      ) : null}
      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected?.display_name ?? 'Member'}>
        {selected && selected.role !== 'organizer' ? (
          <Button
            title="Make co-organizer"
            variant="secondary"
            onPress={async () => {
              const { update } = await import('../../../../src/db/mutations');
              await update('trip_members', selected.id, { role: 'organizer' });
              setSelected(null);
            }}
          />
        ) : null}
        {selected ? (
          <Button title="Remove from trip" variant="ghost" onPress={async () => { await remove('trip_members', selected.id); setSelected(null); }} />
        ) : null}
      </Sheet>
    </Screen>
  );
}
