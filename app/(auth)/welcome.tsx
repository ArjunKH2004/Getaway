import { router, useLocalSearchParams } from 'expo-router';
import { rememberNext } from '../../src/features/auth/next';
import { View } from 'react-native';
import { Button, LogoMark, Screen, Text, space } from '../../src/ui';

export default function Welcome() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  rememberNext(next);
  return (
    <Screen
      scroll={false}
      footer={
        <>
          <Button title="Get started" onPress={() => router.push({ pathname: '/sign-up', params: next ? { next } : {} })} />
          <Button title="I already have an account" variant="ghost" onPress={() => router.push({ pathname: '/sign-in', params: next ? { next } : {} })} />
        </>
      }
    >
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: space.gutter, gap: space.xl }}>
        <LogoMark size={120} />
        <View style={{ gap: space.md }}>
          <Text variant="display" accessibilityRole="header">
            Go somewhere.{'\n'}Go together.
          </Text>
          <Text variant="subtitle" tone="muted">
            Plan with your people, split costs over UPI, and keep everyone safe on the way.
          </Text>
        </View>
      </View>
    </Screen>
  );
}
