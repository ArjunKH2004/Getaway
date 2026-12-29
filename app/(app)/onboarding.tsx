import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { transaction, insertSql } from '../../src/db/mutations';
import { useUserId } from '../../src/features/auth/AuthProvider';
import { analytics } from '../../src/lib/analytics';
import { uuidv4 } from '../../src/lib/uuid';
import { Button, Card, Screen, Text, TextField, space } from '../../src/ui';

export async function createGroup(name: string, userId: string): Promise<string> {
  const groupId = uuidv4();
  await transaction(async (tx) => {
    await tx.execute(...insertSql('groups', { id: groupId, name: name.trim(), created_by: userId }));
    await tx.execute(
      ...insertSql('group_members', { id: uuidv4(), group_id: groupId, user_id: userId, role: 'organizer', joined_at: new Date().toISOString() }),
    );
  });
  analytics.track('group_created');
  return groupId;
}

export default function Onboarding() {
  const userId = useUserId();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    const id = await createGroup(name, userId);
    setBusy(false);
    router.replace({ pathname: '/group/[groupId]/invite', params: { groupId: id, first: '1' } });
  };

  const cleanCode = (code.match(/join\/([A-Za-z0-9]+)/)?.[1] ?? code).trim();

  return (
    <Screen>
      <Text variant="display" accessibilityRole="header">Who do you travel with?</Text>
      <Text variant="subtitle" tone="muted">A travel group is the people you go away with. You can plan many getaways in one group.</Text>
      <Card style={{ gap: space.lg }}>
        <Text variant="heading">Start a travel group</Text>
        <TextField label="Group name" placeholder="The Usual Suspects" value={name} onChangeText={setName} maxLength={60} returnKeyType="done" onSubmitEditing={() => name.trim() && create()} />
        <Button title="Create group" onPress={create} disabled={!name.trim()} loading={busy} />
      </Card>
      <Card style={{ gap: space.lg }}>
        <Text variant="heading">Got an invite?</Text>
        <TextField label="Invite code or link" autoCapitalize="none" autoCorrect={false} value={code} onChangeText={setCode} placeholder="e.g. Xk3pQ9wa" />
        <Button title="Join" variant="secondary" disabled={cleanCode.length < 6} onPress={() => router.push(`/join/${cleanCode}`)} />
      </Card>
      <View style={{ height: space.lg }} />
    </Screen>
  );
}
