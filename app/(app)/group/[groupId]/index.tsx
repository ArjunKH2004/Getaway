import { router, useLocalSearchParams } from 'expo-router';
import { PlusCircle, UserPlus } from 'lucide-react-native';
import { View } from 'react-native';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { useGroup, useGroupMembers, useGroupTrips } from '../../../../src/features/groups/queries';
import { TripCard } from '../../../../src/features/trips/TripCard';
import { Avatar, BackHeader, Badge, Button, Card, EmptyState, IconButton, ListSkeleton, Row, Screen, Text, space } from '../../../../src/ui';
import { SyncStatus } from '../../../../src/ui/SyncStatus';

export default function GroupHome() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const userId = useUserId();
  const { data: groupRows, isLoading } = useGroup(groupId);
  const { data: members } = useGroupMembers(groupId);
  const { data: trips } = useGroupTrips(groupId);
  const group = groupRows[0];

  if (!group) {
    return (
      <Screen header={<BackHeader />}>
        {isLoading ? <ListSkeleton label="Loading the group" rows={2} kind="trip" /> : <EmptyState title="Group not found" body="You may have left this group, or it hasn’t synced yet." />}
      </Screen>
    );
  }

  return (
    <Screen
      header={
        <BackHeader
          right={<IconButton icon={UserPlus} accessibilityLabel="Invite people" onPress={() => router.push(`/group/${groupId}/invite`)} />}
        />
      }
      footer={<Button title="Plan a getaway" icon={PlusCircle} onPress={() => router.push(`/group/${groupId}/new-trip`)} />}
    >
      <View style={{ gap: space.xs }}>
        <Text variant="display" accessibilityRole="header">{group.name}</Text>
        <SyncStatus id={group.id} />
      </View>

      <Card style={{ gap: space.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="heading">{members.length} {members.length === 1 ? 'member' : 'members'}</Text>
          <Button title="Invite" size="small" variant="secondary" fullWidth={false} onPress={() => router.push(`/group/${groupId}/invite`)} />
        </Row>
        {members.map((m) => (
          <Row key={m.user_id}>
            <Avatar name={m.display_name} uri={m.avatar_url} size={36} />
            <Text style={{ flex: 1 }} numberOfLines={1}>
              {m.display_name || 'Member'}{m.user_id === userId ? ' (you)' : ''}
            </Text>
            {m.role === 'organizer' ? <Badge label="Organizer" tone="accent" /> : null}
          </Row>
        ))}
      </Card>

      <Text variant="subtitle">Getaways</Text>
      {trips.length === 0 ? (
        <EmptyState title="No getaways yet" body="Plan your first getaway: pick a place, then add ideas and vote together." />
      ) : (
        trips.map((t) => <TripCard key={t.id} trip={t} memberCount={t.member_count} onPress={() => router.push(`/trip/${t.id}`)} />)
      )}
    </Screen>
  );
}
