import Mapbox, { Camera, CircleLayer, MapView, MarkerView, ShapeSource, SymbolLayer, UserLocation } from '@rnmapbox/maps';
import { BatteryLow, Navigation } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { env } from '../../lib/env';
import { bboxOf } from '../../lib/geo';
import { Avatar, Button, Card, Row, Sheet, Text, space, useTheme } from '../../ui';
import { formatDay } from '../trips/format';
import type { LiveMember } from './live-types';
import { googleMapsDirections, type MapPlace } from './model';
import { TripMap as ListFallback } from './TripMap';

if (env.mapboxToken) Mapbox.setAccessToken(env.mapboxToken);

/** Trip places colour-coded by day + members who are sharing their location. */
export function TripMap({ places, members = [], center, showMe = false }: { places: MapPlace[]; members?: LiveMember[]; center?: { lat: number; lng: number } | null; showMe?: boolean }) {
  const { colors, isDark } = useTheme();
  const [selected, setSelected] = useState<MapPlace | null>(null);
  const [member, setMember] = useState<LiveMember | null>(null);

  const shape = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: places.map((p) => ({
        type: 'Feature',
        id: p.id,
        properties: { id: p.id, color: p.color, label: p.dayIndex >= 0 ? String(p.dayIndex + 1) : '' },
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      })),
    }),
    [places],
  );
  const bounds = useMemo(() => bboxOf([...places, ...members, ...(center ? [center] : [])], 1), [places, members, center]);

  if (!env.mapboxToken) return <ListFallback places={places} members={members} />;

  return (
    <View style={{ flex: 1 }}>
      <MapView
        style={{ flex: 1 }}
        styleURL={isDark ? Mapbox.StyleURL.Dark : Mapbox.StyleURL.Outdoors}
        scaleBarEnabled={false}
        compassEnabled
        logoPosition={{ bottom: 8, left: 8 }}
        attributionPosition={{ bottom: 8, right: 8 }}
        accessibilityLabel="Trip map"
      >
        {bounds ? (
          <Camera bounds={{ ne: bounds[1], sw: bounds[0], paddingTop: 60, paddingBottom: 60, paddingLeft: 40, paddingRight: 40 }} animationDuration={0} />
        ) : center ? (
          <Camera centerCoordinate={[center.lng, center.lat]} zoomLevel={11} animationDuration={0} />
        ) : null}
        {showMe ? <UserLocation visible /> : null}
        <ShapeSource
          id="places"
          shape={shape}
          onPress={(e) => {
            const id = e.features[0]?.properties?.id as string | undefined;
            const p = places.find((x) => x.id === id);
            if (p) setSelected(p);
          }}
        >
          <CircleLayer id="place-dots" style={{ circleRadius: 11, circleColor: ['get', 'color'], circleStrokeColor: '#FFFFFF', circleStrokeWidth: 2 }} />
          <SymbolLayer id="place-labels" style={{ textField: ['get', 'label'], textColor: '#FFFFFF', textSize: 11, textAllowOverlap: true }} />
        </ShapeSource>
        {members.map((m) => (
          <MarkerView key={m.userId} coordinate={[m.lng, m.lat]} allowOverlap>
            <View
              accessible
              accessibilityLabel={`${m.name}, ${m.updatedLabel}`}
              onTouchEnd={() => setMember(m)}
              style={{ alignItems: 'center', opacity: m.stale ? 0.5 : 1 }}
            >
              <Avatar name={m.name} uri={m.avatarUrl} size={36} ring={m.stale ? colors.divider : m.isMe ? colors.blue : colors.accent} />
              <View style={{ backgroundColor: colors.surface, borderRadius: 8, paddingHorizontal: 6, marginTop: 2 }}>
                <Text variant="caption" style={{ fontSize: 11 }}>{m.isMe ? 'You' : m.name.split(' ')[0]}</Text>
              </View>
            </View>
          </MarkerView>
        ))}
      </MapView>

      {selected ? (
        <Sheet visible onClose={() => setSelected(null)} title={selected.title}>
          <Text tone="muted">{[selected.placeName, selected.day ? formatDay(selected.day) : 'Unscheduled', selected.time].filter(Boolean).join(' · ')}</Text>
          <Button title="Open in Google Maps" icon={Navigation} onPress={() => Linking.openURL(googleMapsDirections(selected.lat, selected.lng))} />
        </Sheet>
      ) : null}
      {member ? (
        <Sheet visible onClose={() => setMember(null)} title={member.isMe ? 'You' : member.name}>
          <Card style={{ gap: space.sm }}>
            <Text>Updated {member.updatedLabel}{member.stale ? ' (may be out of date)' : ''}</Text>
            <Row>
              {member.battery != null && member.battery < 0.2 ? <BatteryLow size={18} color={colors.sos} /> : null}
              <Text tone="muted">{member.battery != null ? `Battery ${Math.round(member.battery * 100)}%` : 'Battery unknown'} · {member.moving ? 'Moving' : 'Stopped'}</Text>
            </Row>
          </Card>
          {!member.isMe ? <Button title="Navigate to them" icon={Navigation} onPress={() => Linking.openURL(googleMapsDirections(member.lat, member.lng))} /> : null}
        </Sheet>
      ) : null}
    </View>
  );
}
