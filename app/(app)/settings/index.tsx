import { router } from 'expo-router';
import { useAuth } from '../../../src/features/auth/AuthProvider';
import { BackHeader, Button, Screen, Text } from '../../../src/ui';

// Full settings (consents, notifications, data export, delete account) arrive in Milestone 9.
export default function Settings() {
  const { signOut } = useAuth();
  return (
    <Screen header={<BackHeader title="Settings" />}>
      <Button title="Profile and UPI ID" variant="secondary" onPress={() => router.push('/settings/profile')} />
      <Button title="Terms" variant="ghost" onPress={() => router.push('/legal/terms')} />
      <Button title="Privacy Policy" variant="ghost" onPress={() => router.push('/legal/privacy')} />
      <Text tone="muted" variant="caption">More settings are coming.</Text>
      <Button title="Sign out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}
