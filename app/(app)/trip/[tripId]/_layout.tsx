import { Stack } from 'expo-router';
import { useTheme } from '../../../../src/ui';

export default function TripLayout() {
  const { colors } = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
