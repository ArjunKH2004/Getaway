import { Link } from 'expo-router';
import { Screen, Text } from '../src/ui';

export default function NotFound() {
  return (
    <Screen>
      <Text variant="display">Nothing here</Text>
      <Text tone="muted">This page doesn’t exist.</Text>
      <Link href="/" style={{ marginTop: 16 }}>
        <Text tone="accent" variant="bodyStrong">Go home</Text>
      </Link>
    </Screen>
  );
}
