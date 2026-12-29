import { format } from 'date-fns';
import { Eye, MapPin, Moon, Radio, Square } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import type { Trip } from '../../db/schema';
import { Avatar, Button, Card, Chip, Row, Sheet, Text, space, useTheme } from '../../ui';
import type { LiveMember } from '../map/live-types';
import type { TripStage } from '../trips/stage';
import { shareEndsAt, type ShareDuration } from './policy';
import { startSharing, stopSharing } from './share';
import { useMyActiveShare } from './useLiveMembers';

const DURATIONS: { key: string; label: string; value: ShareDuration }[] = [
  { key: 'today', label: 'Until the end of today', value: { kind: 'today' } },
  { key: 'trip', label: 'Until the trip ends', value: { kind: 'trip' } },
  { key: '1h', label: '1 hour', value: { kind: 'hours', hours: 1 } },
  { key: '3h', label: '3 hours', value: { kind: 'hours', hours: 3 } },
  { key: '8h', label: '8 hours', value: { kind: 'hours', hours: 8 } },
];

export function LiveLocationPanel({ trip, stage, userId, members }: { trip: Trip; stage: TripStage; userId: string; members: LiveMember[] }) {
  const { colors } = useTheme();
  const mine = useMyActiveShare(userId);
  const sharingHere = mine?.trip_id === trip.id;
  const [disclosure, setDisclosure] = useState(false);
  const others = members.filter((m) => !m.isMe);

  return (
    <Card style={{ gap: space.md }}>
      <Row>
        <Radio size={20} color={sharingHere ? colors.accent : colors.text} />
        <Text variant="heading" style={{ flex: 1 }}>Live location</Text>
      </Row>
      {others.length ? (
        <View style={{ gap: space.sm }}>
          {others.map((m) => (
            <Row key={m.userId}>
              <Avatar name={m.name} uri={m.avatarUrl} size={32} ring={m.stale ? colors.divider : colors.accent} />
              <Text style={{ flex: 1 }} numberOfLines={1}>{m.name}</Text>
              <Text variant="caption" tone="muted">
                {m.battery != null ? `${Math.round(m.battery * 100)}% · ` : ''}{m.moving ? 'moving' : 'stopped'} · {m.updatedLabel}
              </Text>
            </Row>
          ))}
        </View>
      ) : (
        <Text tone="muted">Nobody is sharing right now.</Text>
      )}
      {stage !== 'active' ? (
        <Text variant="caption" tone="muted">You can share your location with the group during the trip.</Text>
      ) : Platform.OS === 'web' ? (
        <Text variant="caption" tone="muted">Get the app to share your own location. You can still see who’s sharing here.</Text>
      ) : sharingHere ? (
        <>
          <Text>You’re sharing until {format(new Date(mine!.ends_at), 'EEE h:mm a')}.</Text>
          <Button title="Stop sharing" icon={Square} variant="secondary" onPress={() => stopSharing(userId)} />
        </>
      ) : (
        <Button title="Share my location with the group" icon={MapPin} onPress={() => setDisclosure(true)} />
      )}
      {disclosure ? <Disclosure trip={trip} userId={userId} onClose={() => setDisclosure(false)} /> : null}
    </Card>
  );
}

/** Prominent disclosure BEFORE any system permission prompt (Google Play policy, DPDP notice). */
function Disclosure({ trip, userId, onClose }: { trip: Trip; userId: string; onClose: () => void }) {
  const { colors } = useTheme();
  const [choice, setChoice] = useState(DURATIONS[0]!);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ends = shareEndsAt(choice.value, { end_date: trip.end_date });

  const go = async () => {
    setBusy(true);
    setError(null);
    const r = await startSharing(trip, userId, choice.value);
    setBusy(false);
    if (r.ok) onClose();
    else if (r.reason === 'denied') setError('Location permission is off. You can turn it on in your phone’s Settings.');
    else setError('Couldn’t start sharing. Try again.');
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Share your location"
      footer={
        <>
          <Button title="Continue" onPress={go} loading={busy} />
          {error ? <Button title="Open Settings" variant="ghost" onPress={() => Linking.openSettings()} /> : null}
        </>
      }
    >
      <Text>
        Getaway will share your <Text variant="bodyStrong">location</Text>, battery level and whether you’re moving with the people on{' '}
        <Text variant="bodyStrong">{trip.name}</Text>, so you can find each other.
      </Text>
      <Card tone="blue" style={{ gap: space.sm }}>
        <Row><Eye size={18} color={colors.text} /><Text style={{ flex: 1 }}>Only people on this trip can see it. Getaway keeps only your latest position, not a history.</Text></Row>
        <Row><Moon size={18} color={colors.text} /><Text style={{ flex: 1 }}>It keeps sharing <Text variant="bodyStrong">when the app is closed</Text>, until the time you pick or the end of the trip.</Text></Row>
        <Row><Square size={18} color={colors.text} /><Text style={{ flex: 1 }}>Stop any time from the trip screen, the notification, or Settings.</Text></Row>
      </Card>
      <Text variant="label">Share until</Text>
      <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
        {DURATIONS.map((d) => <Chip key={d.key} label={d.label} active={choice.key === d.key} onPress={() => setChoice(d)} />)}
      </Row>
      <Text variant="caption" tone="muted">Stops at {format(ends, 'EEE d MMM, h:mm a')}.</Text>
      {choice.value.kind === 'trip' && Platform.OS === 'android' ? (
        <Text variant="caption" tone="muted">
          Next, Android asks for location access. To keep sharing when the app is closed, choose “Allow all the time” on the settings page that opens.
        </Text>
      ) : null}
      {error ? <Text tone="sos">{error}</Text> : null}
    </Sheet>
  );
}
