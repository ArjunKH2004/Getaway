import { router } from 'expo-router';
import { useState } from 'react';
import { authMessage } from '../src/features/auth/oauth';
import { supabase } from '../src/lib/supabase';
import { Button, Screen, Text, TextField } from '../src/ui';

/** Landing page for the password-reset email link (Supabase signs the user in via the link). */
export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) setError(authMessage(err.message));
    else router.replace('/');
  };
  return (
    <Screen>
      <Text variant="display">Choose a new password</Text>
      <TextField label="New password" secureTextEntry autoComplete="new-password" value={password} onChangeText={setPassword} hint="At least 8 characters" />
      {error ? <Text tone="sos">{error}</Text> : null}
      <Button title="Save password" onPress={submit} loading={busy} disabled={password.length < 8} />
    </Screen>
  );
}
