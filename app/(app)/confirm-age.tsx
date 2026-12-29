import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { update } from '../../src/db/mutations';
import { grantConsent } from '../../src/features/auth/consent';
import { LegalLinks } from '../../src/features/auth/LegalLinks';
import { safeNext } from '../../src/features/auth/next';
import { useAuth, useUserId } from '../../src/features/auth/AuthProvider';
import { Button, Card, Checkbox, Screen, Text, space } from '../../src/ui';

/** Shown once to people who signed up with Google/Apple (the email form asks inline). */
export default function ConfirmAge() {
  const userId = useUserId();
  const { signOut } = useAuth();
  const { next, updated } = useLocalSearchParams<{ next?: string; updated?: string }>();
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    await update('profiles', userId, { is_adult_confirmed: true });
    await grantConsent(userId, 'terms');
    setBusy(false);
    const n = safeNext(next);
    router.replace((n === '/confirm-age' ? '/' : n) as never);
  };

  return (
    <Screen
      footer={
        <>
          <Button title="Continue" onPress={confirm} disabled={!adult || !terms} loading={busy} />
          <Button title="Sign out" variant="ghost" onPress={signOut} />
        </>
      }
    >
      <Text variant="display" accessibilityRole="header">{updated ? 'We’ve updated our terms' : 'One quick thing'}</Text>
      <Text variant="subtitle" tone="muted">
        Getaway is for people 18 and older for now.
      </Text>
      <Card style={{ gap: space.sm }}>
        <Checkbox checked={adult} onChange={setAdult} label="I’m 18 or older" />
        <Checkbox checked={terms} onChange={setTerms} label={<LegalLinks />} />
      </Card>
    </Screen>
  );
}
