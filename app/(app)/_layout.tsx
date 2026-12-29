import { useQuery, useStatus } from '@powersync/react';
import { Redirect, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../../src/features/auth/AuthProvider';
import { grantConsent, hasConsent, NOTICE_VERSIONS } from '../../src/features/auth/consent';
import { useTheme } from '../../src/ui';

export default function AppLayout() {
  const { session, loading, userId } = useAuth();
  const pathname = usePathname();
  const { colors } = useTheme();
  const status = useStatus();
  const { data: profile } = useQuery<{ is_adult_confirmed: number }>(
    'SELECT is_adult_confirmed FROM profiles WHERE id = ?',
    [userId ?? ''],
  );

  // Email sign-ups accepted the terms in the form: record that consent once synced.
  const termsVersion = session?.user.user_metadata?.terms_version as string | undefined;
  useEffect(() => {
    if (!userId || termsVersion !== NOTICE_VERSIONS.terms) return;
    void hasConsent(userId, 'terms').then((has) => (has ? undefined : grantConsent(userId, 'terms')));
  }, [userId, termsVersion]);

  if (loading) return null;
  if (!session) return <Redirect href={{ pathname: '/welcome', params: { next: pathname } }} />;

  const p = profile[0];
  if (!p && !status.hasSynced) {
    // First launch on this device: wait for the first sync (works offline afterwards).
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.accent} accessibilityLabel="Loading your trips" />
      </View>
    );
  }
  if (p && !p.is_adult_confirmed && pathname !== '/confirm-age') {
    return <Redirect href={{ pathname: '/confirm-age', params: { next: pathname } }} />;
  }
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
