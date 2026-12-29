import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { rememberNext, safeNext } from '../../src/features/auth/next';
import { OAuthButtons, OrDivider } from '../../src/features/auth/OAuthButtons';
import { authMessage } from '../../src/features/auth/oauth';
import { supabase } from '../../src/lib/supabase';
import { Button, Screen, Text, TextField, space } from '../../src/ui';

export default function SignIn() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const target = safeNext(next);
  rememberNext(next);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) setError(authMessage(err.message));
    // On success the (auth) layout redirects to `next`.
  };

  return (
    <Screen>
      <Text variant="display" accessibilityRole="header">Welcome back</Text>
      <OAuthButtons next={target} onError={setError} />
      <OrDivider />
      <View style={{ gap: space.lg }}>
        <TextField label="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" value={email} onChangeText={setEmail} />
        <TextField label="Password" secureTextEntry autoComplete="current-password" textContentType="password" value={password} onChangeText={setPassword} onSubmitEditing={submit} />
      </View>
      {error ? <Text tone="sos" accessibilityLiveRegion="assertive">{error}</Text> : null}
      <Button title="Sign in" onPress={submit} loading={busy} disabled={!email || !password} />
      <Button title="Forgot password?" variant="ghost" onPress={() => router.push('/forgot-password')} />
      <Button title="Create an account" variant="ghost" onPress={() => router.replace({ pathname: '/sign-up', params: { next: target } })} />
    </Screen>
  );
}
