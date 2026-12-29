import { Platform, View } from 'react-native';
import { useState } from 'react';
import { Button, Text, space } from '../../ui';
import { authMessage, signInWithOAuth, type OAuthProvider } from './oauth';

export function OAuthButtons({ next, disabled, onError }: { next?: string; disabled?: boolean; onError: (m: string) => void }) {
  const [busy, setBusy] = useState<OAuthProvider | null>(null);
  const go = async (p: OAuthProvider) => {
    setBusy(p);
    const r = await signInWithOAuth(p, next ?? '/');
    setBusy(null);
    if (!r.ok && r.error) onError(authMessage(r.error));
  };
  return (
    <View style={{ gap: space.md }}>
      <Button title="Continue with Google" variant="secondary" onPress={() => go('google')} loading={busy === 'google'} disabled={disabled || !!busy} />
      {Platform.OS !== 'android' ? (
        <Button title="Continue with Apple" variant="secondary" onPress={() => go('apple')} loading={busy === 'apple'} disabled={disabled || !!busy} />
      ) : null}
    </View>
  );
}

export function OrDivider() {
  return (
    <Text variant="caption" tone="muted" align="center">
      or use your email
    </Text>
  );
}
