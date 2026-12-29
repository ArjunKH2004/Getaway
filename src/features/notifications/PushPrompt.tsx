import { Bell } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Button, Card, Row, Text, space, useTheme } from '../../ui';
import { enablePush, notificationStatus } from './push';
import { getKv, setKv } from '../../db/mutations';

/** Contextual ask: shown on a trip once, explains what we'll notify about. */
export function PushPrompt({ userId, reason }: { userId: string; reason: string }) {
  const { colors } = useTheme();
  const [show, setShow] = useState(false);
  useEffect(() => {
    let alive = true;
    void Promise.all([notificationStatus(), getKv('push_prompt_dismissed')]).then(([s, dismissed]) => {
      if (alive) setShow(s === 'undetermined' && !dismissed);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!show) return null;
  return (
    <Card tone="blue" style={{ gap: space.md }}>
      <Row>
        <Bell size={20} color={colors.text} />
        <Text variant="bodyStrong" style={{ flex: 1 }}>Get trip updates?</Text>
      </Row>
      <Text tone="muted">{reason} You can choose which ones in Settings.</Text>
      <Row>
        <Button title="Turn on" size="small" fullWidth={false} onPress={async () => { await enablePush(userId); setShow(false); }} />
        <Button title="Not now" size="small" variant="ghost" fullWidth={false} onPress={async () => { await setKv('push_prompt_dismissed', '1'); setShow(false); }} />
      </Row>
    </Card>
  );
}
