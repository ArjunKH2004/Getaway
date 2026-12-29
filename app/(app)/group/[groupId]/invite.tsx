import { router, useLocalSearchParams } from 'expo-router';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { useGroup } from '../../../../src/features/groups/queries';
import { InvitePanel } from '../../../../src/features/invites/InvitePanel';
import { BackHeader } from '../../../../src/ui/BackHeader';
import { Button, Screen, Text } from '../../../../src/ui';

export default function GroupInvite() {
  const { groupId, first } = useLocalSearchParams<{ groupId: string; first?: string }>();
  const userId = useUserId();
  const { data } = useGroup(groupId);
  const group = data[0];
  const done = () => router.replace(`/group/${groupId}`);
  return (
    <Screen
      header={first ? undefined : <BackHeader title="Invite people" />}
      footer={<Button title={first ? 'Skip for now' : 'Done'} variant={first ? 'ghost' : 'secondary'} onPress={done} />}
    >
      <Text variant="display" accessibilityRole="header">Invite your people</Text>
      <Text variant="subtitle" tone="muted">
        Anyone with the link can join {group?.name ?? 'your group'}, even without the app.
      </Text>
      {group ? <InvitePanel target={{ kind: 'group', id: groupId }} name={group.name ?? ''} userId={userId} /> : null}
    </Screen>
  );
}
