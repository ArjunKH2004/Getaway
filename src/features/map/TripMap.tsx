// Web (and fallback): a list of the trip's places by day, each opening Google Maps.
import { MapPin, Navigation } from 'lucide-react-native';
import { Linking, View } from 'react-native';
import { Button, Card, EmptyState, Row, Text, space, useTheme } from '../../ui';
import { formatDay } from '../trips/format';
import { googleMapsDirections, type MapPlace } from './model';
import type { LiveMember } from './live-types';

export function TripMap({ places, members }: { places: MapPlace[]; members?: LiveMember[]; center?: { lat: number; lng: number } | null; showMe?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.md }}>
      {members && members.length ? (
        <Card style={{ gap: space.sm }}>
          <Text variant="bodyStrong">Sharing location</Text>
          {members.map((m) => (
            <Row key={m.userId}>
              <Text style={{ flex: 1 }}>{m.name}</Text>
              <Text variant="caption" tone={m.stale ? 'muted' : 'default'}>{m.updatedLabel}</Text>
            </Row>
          ))}
        </Card>
      ) : null}
      {places.length === 0 ? (
        <EmptyState icon={MapPin} title="No places yet" body="Add places to your plan and they’ll show up here." />
      ) : (
        places.map((p) => (
          <Card key={p.id} style={{ gap: space.sm }}>
            <Row>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: p.color }} />
              <Text variant="bodyStrong" style={{ flex: 1 }}>{p.title}</Text>
            </Row>
            <Text tone="muted">{[p.placeName, p.day ? formatDay(p.day) : 'Unscheduled', p.time].filter(Boolean).join(' · ')}</Text>
            <Button title="Open in Google Maps" icon={Navigation} size="small" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(googleMapsDirections(p.lat, p.lng))} />
          </Card>
        ))
      )}
      <Text variant="caption" tone="muted" style={{ color: colors.textMuted }}>Get the app for the live map, offline maps and SOS.</Text>
    </View>
  );
}
