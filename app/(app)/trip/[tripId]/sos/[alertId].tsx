import { useQuery } from '@powersync/react';
import { format } from 'date-fns';
import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { MessageSquare, Navigation, Phone, PhoneCall } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import type { SosAlert } from '../../../../../src/db/schema';
import { useRowSyncState } from '../../../../../src/db/sync-state';
import { useUserId } from '../../../../../src/features/auth/AuthProvider';
import { googleMapsDirections } from '../../../../../src/features/map/model';
import { TripMap } from '../../../../../src/features/map/TripMap';
import { markSeen, resolveAlert, respond, sendSms } from '../../../../../src/features/sos/api';
import { SOS_COPY } from '../../../../../src/features/sos/copy';
import { sosStatus } from '../../../../../src/features/sos/status';
import { useMyTripRole, useTripMembers } from '../../../../../src/features/trips/queries';
import { formatDistance, haversineMeters } from '../../../../../src/lib/geo';
import { BackHeader, Badge, Button, Card, Row, Screen, Text, space, useIsOnline, useTheme } from '../../../../../src/ui';

interface ReceiptRow {
  user_id: string;
  name: string | null;
  delivered_at: string | null;
  seen_at: string | null;
  responding_at: string | null;
}

export default function SosScreen() {
  const { tripId, alertId } = useLocalSearchParams<{ tripId: string; alertId: string }>();
  const userId = useUserId();
  const { data: alerts } = useQuery<SosAlert & { sender_name: string | null }>(
    `SELECT a.*, p.display_name AS sender_name FROM sos_alerts a LEFT JOIN profiles p ON p.id = a.user_id WHERE a.id = ?`,
    [alertId],
  );
  const a = alerts[0];
  if (!a) {
    return (
      <Screen header={<BackHeader title="SOS" />}>
        <Text tone="muted">Loading the alert…</Text>
        <CallButton />
      </Screen>
    );
  }
  return a.user_id === userId ? <SenderView alert={a} tripId={tripId} userId={userId} /> : <ReceiverView alert={a} tripId={tripId} userId={userId} />;
}

function CallButton() {
  return (
    <View style={{ gap: space.xs }}>
      <Button title={SOS_COPY.call112} icon={PhoneCall} variant="danger" onPress={() => Linking.openURL('tel:112')} />
      <Text variant="caption" tone="muted" align="center">{SOS_COPY.callHint} Getaway never calls for you.</Text>
    </View>
  );
}

function useReceipts(alertId: string) {
  return useQuery<ReceiptRow>(
    `SELECT r.user_id, p.display_name AS name, r.delivered_at, r.seen_at, r.responding_at
       FROM sos_receipts r LEFT JOIN profiles p ON p.id = r.user_id WHERE r.alert_id = ?`,
    [alertId],
  ).data;
}

function SenderView({ alert, tripId, userId }: { alert: SosAlert & { sender_name: string | null }; tripId: string; userId: string }) {
  const { colors } = useTheme();
  const online = useIsOnline();
  const sync = useRowSyncState(alert.id);
  const receipts = useReceipts(alert.id);
  const { data: members } = useTripMembers(tripId);
  const status = sosStatus({
    pendingUpload: sync === 'pending',
    online,
    dispatchedAt: alert.dispatched_at,
    resolvedAt: alert.resolved_at,
    receipts: receipts.map((r) => ({ ...r, name: r.name || 'Someone' })),
  });
  const phones = members.filter((m) => m.user_id !== userId && m.phone).map((m) => m.phone!);

  return (
    <Screen header={<BackHeader title={alert.is_test ? 'Test alert' : 'SOS'} />}>
      {alert.is_test ? <Badge label="TEST · only sent to you" tone="outline" /> : null}
      <Card tone={status.stage === 'queued' ? 'sos' : status.stage === 'resolved' ? 'sage' : 'accent'} style={{ gap: space.sm }}>
        <Text variant="title" accessibilityLiveRegion="polite">{status.title}</Text>
        {status.detail ? <Text>{status.detail}</Text> : null}
        <Text variant="caption" tone="muted">
          Started {alert.client_created_at ? format(new Date(alert.client_created_at), 'h:mm a') : ''}
          {alert.lat == null ? ' · Your location wasn’t available' : ''}
        </Text>
      </Card>
      <CallButton />
      {phones.length ? (
        <Button
          title={status.stage === 'queued' ? SOS_COPY.smsOffer : 'Also text my group'}
          icon={MessageSquare}
          variant={status.stage === 'queued' ? 'primary' : 'secondary'}
          onPress={() => sendSms(phones, { name: alert.sender_name || 'A friend', lat: alert.lat, lng: alert.lng, battery: alert.battery })}
        />
      ) : status.stage === 'queued' ? (
        <Text variant="caption" tone="muted">Nobody on this trip has added a phone number for SMS yet.</Text>
      ) : null}
      {receipts.length ? (
        <Card style={{ gap: space.sm }}>
          {receipts.map((r) => (
            <Row key={r.user_id}>
              <Text style={{ flex: 1 }}>{r.name || 'Someone'}</Text>
              <Text variant="caption" style={{ color: r.responding_at ? colors.success : colors.textMuted }}>
                {r.responding_at ? 'On the way' : r.seen_at ? 'Seen' : r.delivered_at ? 'Delivered' : 'Not yet'}
              </Text>
            </Row>
          ))}
        </Card>
      ) : null}
      {!alert.resolved_at ? <Button title="I’m OK now: mark resolved" variant="secondary" onPress={() => resolveAlert(alert.id, userId)} /> : null}
    </Screen>
  );
}

function ReceiverView({ alert, tripId, userId }: { alert: SosAlert & { sender_name: string | null }; tripId: string; userId: string }) {
  const { colors } = useTheme();
  const { isOrganizer } = useMyTripRole(tripId, userId);
  const { data: members } = useTripMembers(tripId);
  const receipts = useReceipts(alert.id);
  const mine = receipts.find((r) => r.user_id === userId);
  const sender = members.find((m) => m.user_id === alert.user_id);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const name = alert.sender_name || 'Someone';

  useEffect(() => {
    void markSeen(alert.id, userId);
    if (Platform.OS !== 'web') {
      Location.getLastKnownPositionAsync().then((p) => p && setMe({ lat: p.coords.latitude, lng: p.coords.longitude })).catch(() => undefined);
    }
  }, [alert.id, userId]);

  const distance = me && alert.lat != null && alert.lng != null ? formatDistance(haversineMeters(me, { lat: alert.lat, lng: alert.lng })) : null;

  return (
    <Screen header={<BackHeader title={alert.is_test ? 'Test alert' : 'SOS'} />}>
      {alert.is_test ? <Badge label="TEST" tone="outline" /> : null}
      <Card tone={alert.resolved_at ? 'sage' : 'sos'} style={{ gap: space.sm }}>
        <Text variant="title" style={{ color: alert.resolved_at ? colors.text : colors.sos }}>{alert.resolved_at ? `${name} is OK` : `${name} needs help`}</Text>
        {alert.message ? <Text variant="heading">“{alert.message}”</Text> : null}
        <Text>
          {alert.client_created_at ? format(new Date(alert.client_created_at), 'h:mm a') : ''}
          {alert.battery != null ? ` · Battery ${Math.round(alert.battery * 100)}%` : ''}
          {distance ? ` · ${distance} from you` : ''}
        </Text>
        {alert.lat == null ? <Text tone="muted">Their location wasn’t available when they sent this.</Text> : null}
      </Card>
      {alert.lat != null && alert.lng != null && Platform.OS !== 'web' ? (
        <View style={{ height: 220, borderRadius: 12, overflow: 'hidden' }}>
          <TripMap places={[{ id: alert.id, title: name, placeName: null, lat: alert.lat, lng: alert.lng, day: null, dayIndex: -1, color: colors.sos, time: null }]} center={{ lat: alert.lat, lng: alert.lng }} showMe />
        </View>
      ) : null}
      {alert.lat != null && alert.lng != null ? <Button title="Navigate" icon={Navigation} onPress={() => Linking.openURL(googleMapsDirections(alert.lat!, alert.lng!))} /> : null}
      {sender?.phone ? <Button title={`Call ${name}`} icon={Phone} variant="secondary" onPress={() => Linking.openURL(`tel:${sender.phone!.replace(/\s/g, '')}`)} /> : null}
      {mine && !mine.responding_at && !alert.resolved_at ? <Button title="I’m on my way" variant="secondary" onPress={() => respond(alert.id, userId)} /> : null}
      {mine?.responding_at ? <Text tone="success">You told {name} you’re on the way.</Text> : null}
      <CallButton />
      {!alert.resolved_at && isOrganizer ? <Button title="Mark resolved" variant="ghost" onPress={() => resolveAlert(alert.id, userId)} /> : null}
    </Screen>
  );
}
