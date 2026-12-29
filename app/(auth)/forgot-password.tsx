import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Platform } from 'react-native';
import { authMessage } from '../../src/features/auth/oauth';
import { supabase } from '../../src/lib/supabase';
import { Button, Screen, Text, TextField } from '../../src/ui';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setState('busy');
    setError(null);
    const redirectTo = Platform.OS === 'web' ? `${window.location.origin}/reset-password` : Linking.createURL('/reset-password');
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (err) {
      setError(authMessage(err.message));
      setState('idle');
    } else setState('sent');
  };

  return (
    <Screen>
      <Text variant="display" accessibilityRole="header">Reset your password</Text>
      {state === 'sent' ? (
        <Text variant="subtitle" tone="muted">If there’s an account for {email}, a reset link is on its way.</Text>
      ) : (
        <>
          <TextField label="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} />
          {error ? <Text tone="sos">{error}</Text> : null}
          <Button title="Send reset link" onPress={submit} loading={state === 'busy'} disabled={!email} />
        </>
      )}
    </Screen>
  );
}
