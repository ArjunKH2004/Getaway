import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { getKv, setKv } from '../../db/mutations';
import { Button, Chip, Row, Sheet, Text, space, useTheme } from '../../ui';
import { createAlert } from './api';
import { SOS_COPY } from './copy';

const HOLD_MS = 3000;
const CANCEL_WINDOW_S = 5;
const QUICK = ['Need help', 'I’m lost', 'Medical'];

const haptic = (kind: 'light' | 'heavy' | 'success') => {
  if (Platform.OS === 'web') return;
  if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  else void Haptics.impactAsync(kind === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
};

/** Press and hold 3 s (ring fills; release early cancels) → 5 s "Sending… Cancel" window → alert. */
export function SosButton({ tripId, userId }: { tripId: string; userId: string }) {
  const { colors } = useTheme();
  const [progress] = useState(() => new Animated.Value(0));
  const anim = useRef<Animated.CompositeAnimation | null>(null);
  const [explainer, setExplainer] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const start = async () => {
    if (!(await getKv('sos_explainer_seen'))) {
      setExplainer(true);
      return;
    }
    haptic('light');
    anim.current = Animated.timing(progress, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false });
    anim.current.start(({ finished }) => {
      if (finished) {
        haptic('success');
        progress.setValue(0);
        setConfirming(true);
      }
    });
  };
  const cancel = () => {
    anim.current?.stop();
    Animated.timing(progress, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  };

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <>
      <Pressable
        onPressIn={start}
        onPressOut={cancel}
        // Banners (offline, sharing) can appear mid-hold and shift the button: don't cancel for that.
        pressRetentionOffset={{ top: 120, bottom: 120, left: 60, right: 60 }}
        accessibilityRole="button"
        accessibilityLabel="SOS. Press and hold for 3 seconds to alert your trip group"
        accessibilityHint={SOS_COPY.callHint}
        style={{ borderRadius: 12, overflow: 'hidden', backgroundColor: colors.sosSoft, borderWidth: 1.5, borderColor: colors.sos, minHeight: 56, justifyContent: 'center' }}
      >
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width, backgroundColor: colors.sos }} />
        <View style={{ alignItems: 'center', paddingHorizontal: space.lg }}>
          <Text variant="button" tone="sos" style={{ color: colors.sos }}>SOS · Alert your group</Text>
          <Text variant="caption" tone="muted" align="center">{SOS_COPY.holdHint}</Text>
        </View>
      </Pressable>

      {explainer ? (
        <Sheet visible onClose={() => setExplainer(false)} title={SOS_COPY.explainerTitle}>
          <Text>{SOS_COPY.explainerBody}</Text>
          <Text tone="muted">If there’s no connection, Getaway keeps the alert and sends it when you’re back online, and offers to text your group from your own SIM.</Text>
          <Button title="Got it" onPress={async () => { await setKv('sos_explainer_seen', '1'); setExplainer(false); }} />
          <Button
            title={SOS_COPY.test}
            variant="secondary"
            onPress={async () => {
              await setKv('sos_explainer_seen', '1');
              setExplainer(false);
              const id = await createAlert(tripId, userId, 'Test', true);
              router.push(`/trip/${tripId}/sos/${id}`);
            }}
          />
          <Text variant="caption" tone="muted">{SOS_COPY.testNote}</Text>
        </Sheet>
      ) : null}
      {confirming ? <SendWindow tripId={tripId} userId={userId} onClose={() => setConfirming(false)} /> : null}
    </>
  );
}

function SendWindow({ tripId, userId, onClose }: { tripId: string; userId: string; onClose: () => void }) {
  const [left, setLeft] = useState(CANCEL_WINDOW_S);
  const [message, setMessage] = useState<string | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (left > 0 || sent.current) return;
    sent.current = true;
    haptic('heavy');
    void createAlert(tripId, userId, message).then((id) => {
      onClose();
      router.push(`/trip/${tripId}/sos/${id}`);
    });
  }, [left, message, tripId, userId, onClose]);

  return (
    <Sheet visible onClose={onClose} title={SOS_COPY.sending}>
      <Text variant="display" align="center" accessibilityLiveRegion="assertive">{Math.max(left, 0)}</Text>
      <Text align="center" tone="muted">Your group gets your location and battery level.</Text>
      <Text variant="label">Add a message (optional)</Text>
      <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
        {QUICK.map((q) => <Chip key={q} label={q} active={message === q} onPress={() => setMessage(message === q ? null : q)} />)}
      </Row>
      <Button title="Cancel" variant="secondary" onPress={() => { sent.current = true; onClose(); }} />
    </Sheet>
  );
}
