import { useQuery, useStatus } from '@powersync/react';
import { Redirect, Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { useAuth } from '../../src/features/auth/AuthProvider';
import { grantConsent, hasConsent, NOTICE_VERSIONS } from '../../src/features/auth/consent';
import { BackHeader, HomeSkeleton, Screen, TripSkeleton, useTheme } from '../../src/ui';

export default function AppLayout() {
  const { session, loading, userId } = useAuth();
  const pathname = usePathname();
  const { colors } = useTheme();
  const status = useStatus();
  const { data: terms } = useQuery<{ n: number }>(
    `SELECT count(*) AS n FROM consents WHERE user_id = ? AND purpose = 'terms' AND notice_version = ? AND withdrawn_at IS NULL`,
    [userId ?? '', NOTICE_VERSIONS.terms],
  );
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

  if (loading) return <ShellSkeleton pathname={pathname} />;
  if (!session) return <Redirect href={{ pathname: '/welcome', params: { next: pathname } }} />;

  const p = profile[0];
  if (!p && !status.hasSynced) {
    // First launch on this device: wait for the first sync (works offline afterwards).
    return <ShellSkeleton pathname={pathname} />;
  }
  if (p && !p.is_adult_confirmed && pathname !== '/confirm-age') {
    return <Redirect href={{ pathname: '/confirm-age', params: { next: pathname } }} />;
  }
  // The terms notice changed since this person agreed: ask again (email sign-ups agreed in the form).
  const agreedInForm = termsVersion === NOTICE_VERSIONS.terms;
  if (p && p.is_adult_confirmed && status.hasSynced && (terms[0]?.n ?? 0) === 0 && !agreedInForm && pathname !== '/confirm-age') {
    return <Redirect href={{ pathname: '/confirm-age', params: { next: pathname, updated: '1' } }} />;
  }
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}

/** While auth restores or the first sync runs, show the shape of the screen being opened. */
function ShellSkeleton({ pathname }: { pathname: string }) {
  if (pathname.startsWith('/trip/')) {
    return (
      <Screen header={<BackHeader />}>
        <TripSkeleton />
      </Screen>
    );
  }
  return (
    <Screen>
      <HomeSkeleton />
    </Screen>
  );
}
