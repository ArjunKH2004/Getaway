import { router } from 'expo-router';
import { Text } from '../../ui';

export function LegalLinks() {
  return (
    <Text>
      I agree to the{' '}
      <Text tone="accent" onPress={() => router.push('/legal/terms')} accessibilityRole="link">Terms</Text> and{' '}
      <Text tone="accent" onPress={() => router.push('/legal/privacy')} accessibilityRole="link">Privacy Policy</Text>
    </Text>
  );
}
