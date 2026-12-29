import { useState } from 'react';
import { useAuth } from '../../../src/features/auth/AuthProvider';
import { deleteMyAccount } from '../../../src/features/settings/api';
import { BackHeader, Button, Card, Screen, Text, TextField, space } from '../../../src/ui';

export default function DeleteAccount() {
  const { signOut } = useAuth();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Screen header={<BackHeader title="Delete my account" />}>
      <Card tone="sos" style={{ gap: space.sm }}>
        <Text variant="heading">This can’t be undone</Text>
        <Text>We delete your profile, UPI ID, photos, receipts, locations, votes, to-dos and expenses you paid for, and your consents.</Text>
        <Text>Trips and groups you organize pass to another member. If nobody else is on them, they’re deleted.</Text>
      </Card>
      <Text tone="muted">Want a copy first? Use “Download my data” in Settings.</Text>
      <TextField label="Type DELETE to confirm" value={text} onChangeText={setText} autoCapitalize="characters" />
      {error ? <Text tone="sos">{error}</Text> : null}
      <Button
        title="Delete my account"
        variant="danger"
        disabled={text.trim() !== 'DELETE'}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          const ok = await deleteMyAccount();
          setBusy(false);
          if (ok) await signOut();
          else setError('Couldn’t delete your account right now. Check your connection and try again.');
        }}
      />
    </Screen>
  );
}
