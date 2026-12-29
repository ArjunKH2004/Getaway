import { useState } from 'react';
import { update } from '../../../src/db/mutations';
import type { Profile } from '../../../src/db/schema';
import { useUserId } from '../../../src/features/auth/AuthProvider';
import { useProfile } from '../../../src/features/groups/queries';
import { BackHeader, Button, Screen, TextField } from '../../../src/ui';
import { SyncStatus } from '../../../src/ui/SyncStatus';

export default function ProfileSettings() {
  const userId = useUserId();
  const { data } = useProfile(userId);
  const me = data[0];
  return (
    <Screen header={<BackHeader title="Profile" />}>
      {me ? <ProfileForm key={me.id} me={me} /> : null}
      <SyncStatus id={userId} />
    </Screen>
  );
}

function ProfileForm({ me }: { me: Profile }) {
  const [name, setName] = useState(me.display_name ?? '');
  return (
    <>
      <TextField label="Your name" value={name} onChangeText={setName} maxLength={80} />
      <Button
        title="Save"
        disabled={!name.trim() || name === me.display_name}
        onPress={() => update('profiles', me.id, { display_name: name.trim() })}
      />
    </>
  );
}
