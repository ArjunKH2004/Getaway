import { useQuery } from '@powersync/react';
import { useEffect, useState } from 'react';
import { Alert, Platform, Switch, View } from 'react-native';
import { update } from '../../../src/db/mutations';
import { useUserId } from '../../../src/features/auth/AuthProvider';
import { enablePush, notificationStatus } from '../../../src/features/notifications/push';
import { NOTIFICATION_TYPES } from '../../../src/features/settings/api';
import { BackHeader, Button, Card, Row, Screen, Text, space, useTheme } from '../../../src/ui';

const confirm = (msg: string, yes: () => void) => {
  if (Platform.OS === 'web') {
    if (window.confirm(msg)) yes();
  } else Alert.alert('Turn off SOS alerts?', msg, [{ text: 'Keep on', style: 'cancel' }, { text: 'Turn off', style: 'destructive', onPress: yes }]);
};

export default function NotificationSettings() {
  const userId = useUserId();
  const { colors } = useTheme();
  const { data } = useQuery<{ notification_prefs: string | null }>('SELECT notification_prefs FROM user_settings WHERE id = ?', [userId]);
  const prefs: Record<string, boolean> = (() => {
    try {
      return JSON.parse(data[0]?.notification_prefs ?? '{}') ?? {};
    } catch {
      return {};
    }
  })();
  const [status, setStatus] = useState<string>('unsupported');
  useEffect(() => {
    void notificationStatus().then(setStatus);
  }, []);
  const set = (key: string, on: boolean) => update('user_settings', userId, { notification_prefs: JSON.stringify({ ...prefs, [key]: on }) });

  return (
    <Screen header={<BackHeader title="Notifications" />}>
      {status === 'undetermined' || status === 'denied' ? (
        <Card tone="blue" style={{ gap: space.sm }}>
          <Text>Notifications are off on this phone.</Text>
          <Button title="Turn on notifications" size="small" onPress={async () => { await enablePush(userId); setStatus(await notificationStatus()); }} />
        </Card>
      ) : null}
      <Card padded={false}>
        {NOTIFICATION_TYPES.map((t, i) => {
          const on = prefs[t.key] !== false;
          return (
            <Row key={t.key} style={{ paddingHorizontal: space.gutter, minHeight: 60, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
              <View style={{ flex: 1, paddingVertical: space.sm }}>
                <Text variant="bodyStrong">{t.label}</Text>
                {t.detail ? <Text variant="caption" tone="muted">{t.detail}</Text> : null}
              </View>
              <Switch
                accessibilityLabel={t.label}
                value={on}
                trackColor={{ true: colors.accent, false: colors.border }}
                onValueChange={(v) =>
                  t.key === 'sos' && !v
                    ? confirm('You won’t be alerted when someone on your trip sends an SOS. You can turn it back on any time.', () => set('sos', false))
                    : set(t.key, v)
                }
              />
            </Row>
          );
        })}
      </Card>
    </Screen>
  );
}
