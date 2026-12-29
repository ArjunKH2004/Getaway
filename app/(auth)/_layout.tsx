import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/features/auth/AuthProvider';
import { consumeNext } from '../../src/features/auth/next';
import { useTheme } from '../../src/ui';

export default function AuthLayout() {
  const { session, loading } = useAuth();
  const { colors } = useTheme();
  if (loading) return null;
  if (session) return <Redirect href={consumeNext() as never} />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
