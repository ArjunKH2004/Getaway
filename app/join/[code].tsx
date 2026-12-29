import { router, useLocalSearchParams } from 'expo-router';
import { Download, Users } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import { useAuth } from '../../src/features/auth/AuthProvider';
import { OAuthButtons } from '../../src/features/auth/OAuthButtons';
import { analytics } from '../../src/lib/analytics';
import { formatDateRange } from '../../src/features/trips/format';
import { acceptInvite, fetchInvitePreview, isAdultConfirmed, waitForMembership, type InvitePreview } from '../../src/features/invites/join';
import { Button, Card, EmptyState, LogoWordmark, Screen, Text, space, useTheme } from '../../src/ui';

export default function Join() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, userId, loading: authLoading } = useAuth();
  const { colors } = useTheme();
  const [preview, setPreview] = useState<InvitePreview | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const next = `/join/${code}`;

  useEffect(() => {
    fetchInvitePreview(code)
      .then(setPreview)
      .catch(() => setError('Couldn’t load this invite. Check your connection and try again.'));
  }, [code]);

  const join = useCallback(async () => {
    if (!userId || !preview) return;
    setJoining(true);
    setError(null);
    try {
      if (!(await isAdultConfirmed(userId))) {
        router.push({ pathname: '/confirm-age', params: { next } });
        return;
      }
      const res = await acceptInvite(code);
      analytics.track('member_joined', { source: Platform.OS === 'web' ? 'web' : 'app', kind: preview.kind });
      const kind = res.trip_id ? 'trip' : 'group';
      await waitForMembership(kind, res.trip_id ?? res.group_id, userId);
      router.replace(res.trip_id ? `/trip/${res.trip_id}` : `/group/${res.group_id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t join. Try again.');
    } finally {
      setJoining(false);
    }
  }, [userId, preview, code, next]);

  if (preview === undefined && !error) {
    return (
      <Screen scroll={false}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.accent} accessibilityLabel="Loading invite" />
        </View>
      </Screen>
    );
  }

  if (!preview || !preview.valid) {
    return (
      <Screen>
        <LogoWordmark height={22} />
        <EmptyState
          icon={Users}
          title={preview && !preview.valid ? 'This invite has expired' : error ? 'Something went wrong' : 'Invite not found'}
          body={error ?? 'Ask the organizer to send you a fresh link.'}
          action={<Button title="Go to Getaway" variant="secondary" onPress={() => router.replace('/')} />}
        />
      </Screen>
    );
  }

  const title = preview.kind === 'trip' ? preview.trip_name ?? 'A getaway' : preview.group_name;
  const subtitle =
    preview.kind === 'trip'
      ? `${preview.group_name} · ${formatDateRange({ start_date: preview.start_date, end_date: preview.end_date, dates_fixed: preview.dates_fixed })}`
      : 'Travel group';

  return (
    <Screen>
      <LogoWordmark height={22} />
      <Text variant="subtitle" tone="muted">{preview.organizer_name ?? 'A friend'} invited you to</Text>
      <Card style={{ gap: space.sm }}>
        <Text variant="title">{title}</Text>
        <Text variant="subtitle">{subtitle}</Text>
        {preview.destination_name ? <Text tone="muted">{preview.destination_name}</Text> : null}
        <Text variant="label" tone="muted">{preview.member_count} {preview.member_count === 1 ? 'person' : 'people'} so far</Text>
      </Card>

      {authLoading ? null : session ? (
        <Button title={`Join ${preview.kind === 'trip' ? 'the trip' : 'the group'}`} onPress={join} loading={joining} />
      ) : (
        <View style={{ gap: space.md }}>
          <Text variant="bodyStrong">Join in a few seconds, no app needed</Text>
          <OAuthButtons next={next} onError={setError} />
          <Button title="Sign up with email" onPress={() => router.push({ pathname: '/sign-up', params: { next } })} />
          <Button title="I already have an account" variant="ghost" onPress={() => router.push({ pathname: '/sign-in', params: { next } })} />
        </View>
      )}
      {error ? <Text tone="sos" accessibilityLiveRegion="assertive">{error}</Text> : null}

      {Platform.OS === 'web' ? (
        <Card tone="blue" style={{ gap: space.sm }}>
          <Text variant="bodyStrong">Get the app for live location, SOS and offline</Text>
          <Text tone="muted">You can plan, vote, add expenses and settle up right here in your browser.</Text>
          <Button
            title="Get the app"
            icon={Download}
            variant="secondary"
            onPress={() => Linking.openURL(/android/i.test(navigator.userAgent) ? 'https://play.google.com/store/apps/details?id=app.getaway' : 'https://apps.apple.com/app/id0000000000')}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
