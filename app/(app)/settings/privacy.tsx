import { useQuery } from '@powersync/react';
import { Platform, Switch, View } from 'react-native';
import { useUserId } from '../../../src/features/auth/AuthProvider';
import { grantConsent, NOTICE_VERSIONS, withdrawConsent, type ConsentPurpose } from '../../../src/features/auth/consent';
import { stopSharing, withdrawLocationConsent } from '../../../src/features/location/share';
import { useMyActiveShare } from '../../../src/features/location/useLiveMembers';
import { unregisterDevicePush } from '../../../src/features/notifications/push';
import { BackHeader, Button, Card, Row, Screen, Text, space, useTheme } from '../../../src/ui';

const PURPOSES: { key: ConsentPurpose; title: string; body: string; canGrantHere: boolean }[] = [
  { key: 'location', title: 'Location sharing', body: 'Share your live location with a trip group when you choose to. Withdrawing stops all sharing and deletes your last position.', canGrantHere: false },
  { key: 'photos', title: 'Photos', body: 'Add photos to trip memories, visible only to the trip. Withdrawing stops new photos; you can delete existing ones in Memories.', canGrantHere: false },
  { key: 'notifications', title: 'Notifications', body: 'Trip updates and SOS alerts on this phone.', canGrantHere: false },
  { key: 'analytics', title: 'Product analytics', body: 'Anonymous usage events that help us improve Getaway. Never your location, messages, UPI ID or photos.', canGrantHere: true },
];

export default function PrivacySettings() {
  const userId = useUserId();
  const { colors } = useTheme();
  const share = useMyActiveShare(userId);
  const { data } = useQuery<{ purpose: string }>(
    `SELECT DISTINCT purpose FROM consents WHERE user_id = ? AND withdrawn_at IS NULL AND notice_version IN (${Object.values(NOTICE_VERSIONS).map(() => '?').join(',')})`,
    [userId, ...Object.values(NOTICE_VERSIONS)],
  );
  const given = new Set(data.map((d) => d.purpose));

  const toggle = async (p: ConsentPurpose, on: boolean) => {
    if (on) return grantConsent(userId, p);
    if (p === 'location') return withdrawLocationConsent(userId);
    if (p === 'notifications') await unregisterDevicePush(userId);
    return withdrawConsent(userId, p);
  };

  return (
    <Screen header={<BackHeader title="Privacy and permissions" />}>
      {share ? (
        <Card tone="accent" style={{ gap: space.sm }}>
          <Text variant="bodyStrong">You’re sharing your location with {share.trip_name ?? 'a trip'}.</Text>
          <Button title="Stop sharing" size="small" onPress={() => stopSharing(userId)} />
        </Card>
      ) : (
        <Text tone="muted">You’re not sharing your location with anyone.</Text>
      )}
      {PURPOSES.map((p) => {
        const on = given.has(p.key);
        return (
          <Card key={p.key} style={{ gap: space.sm }}>
            <Row>
              <Text variant="heading" style={{ flex: 1 }}>{p.title}</Text>
              <Switch
                accessibilityLabel={p.title}
                value={on}
                disabled={!on && !p.canGrantHere}
                trackColor={{ true: colors.accent, false: colors.border }}
                onValueChange={(v) => toggle(p.key, v)}
              />
            </Row>
            <Text tone="muted">{p.body}</Text>
            {!on && !p.canGrantHere ? <Text variant="caption" tone="muted">We’ll ask when you first use it.</Text> : null}
          </Card>
        );
      })}
      <View style={{ gap: space.xs }}>
        <Text variant="caption" tone="muted">Phone permissions (location, photos, notifications) can also be changed in your phone’s Settings{Platform.OS === 'web' ? ' or browser' : ''}.</Text>
      </View>
    </Screen>
  );
}
