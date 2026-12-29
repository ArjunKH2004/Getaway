import { useQuery } from '@powersync/react';
import { useState } from 'react';
import { update } from '../../../src/db/mutations';
import type { Profile } from '../../../src/db/schema';
import { useUserId } from '../../../src/features/auth/AuthProvider';
import { useProfile } from '../../../src/features/groups/queries';
import { isValidVpa, normaliseVpa } from '../../../src/lib/upi';
import { BackHeader, Button, Card, Screen, SyncStatus, Text, TextField, space } from '../../../src/ui';

export default function ProfileSettings() {
  const userId = useUserId();
  const { data } = useProfile(userId);
  const { data: contacts } = useQuery<{ id: string; upi_vpa: string | null; phone: string | null }>(
    'SELECT id, upi_vpa, phone FROM profile_contacts WHERE id = ?',
    [userId],
  );
  const me = data[0];
  const c = contacts[0];
  return (
    <Screen header={<BackHeader title="Profile" />}>
      {me ? <NameForm key={me.id} me={me} /> : null}
      {c ? <ContactForm key={c.id + (c.upi_vpa ?? '') + (c.phone ?? '')} id={c.id} vpa={c.upi_vpa} phone={c.phone} /> : null}
    </Screen>
  );
}

function NameForm({ me }: { me: Profile }) {
  const [name, setName] = useState(me.display_name ?? '');
  return (
    <Card style={{ gap: space.md }}>
      <TextField label="Your name" value={name} onChangeText={setName} maxLength={80} />
      <Button title="Save name" size="small" disabled={!name.trim() || name === me.display_name} onPress={() => update('profiles', me.id, { display_name: name.trim() })} />
      <SyncStatus id={me.id} />
    </Card>
  );
}

function ContactForm({ id, vpa: initialVpa, phone: initialPhone }: { id: string; vpa: string | null; phone: string | null }) {
  const [vpa, setVpa] = useState(initialVpa ?? '');
  const [phone, setPhone] = useState(initialPhone ?? '');
  const vpaError = vpa.trim() && !isValidVpa(vpa) ? 'That doesn’t look like a UPI ID. It should look like name@bank' : undefined;
  const phoneError = phone.trim() && !/^\+?[0-9 ]{7,20}$/.test(phone.trim()) ? 'Use digits only, e.g. +91 98765 43210' : undefined;
  const changed = (vpa.trim() || null) !== initialVpa || (phone.trim() || null) !== initialPhone;
  return (
    <Card style={{ gap: space.md }}>
      <Text variant="heading">Getting paid back</Text>
      <TextField
        label="Your UPI ID"
        value={vpa}
        onChangeText={setVpa}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="yourname@okicici"
        error={vpaError}
        hint="Only people on your trips can see it, so they can pay you from their own UPI app."
      />
      <TextField
        label="Phone (optional)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="+91 98765 43210"
        error={phoneError}
        hint="Lets people on your trips text you an SOS when there’s no data connection."
      />
      <Button
        title="Save"
        size="small"
        disabled={!changed || !!vpaError || !!phoneError}
        onPress={() => update('profile_contacts', id, { upi_vpa: vpa.trim() ? normaliseVpa(vpa) : null, phone: phone.trim() || null })}
      />
      <SyncStatus id={id} />
    </Card>
  );
}
