import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform } from 'react-native';
import { db } from '../../../../src/db/powersync';
import { remove, update } from '../../../../src/db/mutations';
import type { Trip } from '../../../../src/db/schema';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { formatDateRange } from '../../../../src/features/trips/format';
import { useMyTripRole, useTrip } from '../../../../src/features/trips/queries';
import { todayIn, tripStage } from '../../../../src/features/trips/stage';
import { TripGate } from '../../../../src/features/trips/TripGate';
import { BackHeader, Button, Card, Checkbox, Chip, DateRangePicker, Row, Screen, Text, TextField, space, type DateRange } from '../../../../src/ui';

function confirm(title: string, message: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: 'Yes', style: 'destructive', onPress: onYes }]);
}

export default function TripSettings() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  const { trip } = useTrip(tripId);
  return (
    <TripGate tripId={tripId} userId={userId}>
      {trip ? <Settings key={trip.id} trip={trip} userId={userId} /> : null}
    </TripGate>
  );
}

function Settings({ trip, userId }: { trip: Trip; userId: string }) {
  const { isOrganizer } = useMyTripRole(trip.id, userId);
  const [name, setName] = useState(trip.name ?? '');
  const [unfixed, setUnfixed] = useState(!trip.dates_fixed);
  const [range, setRange] = useState<DateRange>({ start: trip.start_date, end: trip.end_date });
  const stage = tripStage(trip);

  const saveDates = () =>
    update('trips', trip.id, unfixed ? { dates_fixed: false, start_date: null, end_date: null } : { dates_fixed: true, start_date: range.start, end_date: range.end });

  const leave = () =>
    confirm('Leave this getaway?', 'You’ll stop seeing its plan and expenses.', async () => {
      const me = await db.getOptional<{ id: string }>('SELECT id FROM trip_members WHERE trip_id = ? AND user_id = ?', [trip.id, userId]);
      if (me) await remove('trip_members', me.id);
      router.replace('/');
    });

  if (!isOrganizer) {
    return (
      <Screen header={<BackHeader title="Trip settings" />}>
        <Text variant="heading">{trip.name}</Text>
        <Text tone="muted">{formatDateRange(trip)}</Text>
        <Text tone="muted">Only organizers can change the trip.</Text>
        <Button title="Leave this getaway" variant="secondary" onPress={leave} />
      </Screen>
    );
  }

  return (
    <Screen header={<BackHeader title="Trip settings" />}>
      <TextField label="Trip name" value={name} onChangeText={setName} maxLength={80} />
      <Button title="Save name" size="small" variant="secondary" disabled={!name.trim() || name === trip.name} onPress={() => update('trips', trip.id, { name: name.trim() })} />

      <Text variant="heading">Dates</Text>
      {!unfixed ? (
        <Card>
          <DateRangePicker value={range} onChange={setRange} />
          <Text tone="muted" align="center">{range.start && range.end ? formatDateRange({ start_date: range.start, end_date: range.end, dates_fixed: true }) : 'Pick the first and last day'}</Text>
        </Card>
      ) : null}
      <Checkbox checked={unfixed} onChange={setUnfixed} label="Dates aren’t fixed yet" />
      <Button title="Save dates" size="small" variant="secondary" disabled={!unfixed && !(range.start && range.end)} onPress={saveDates} />

      <Text variant="heading">How you’ll get around</Text>
      <Row gap={space.sm}>
        {(['driving', 'walking', 'cycling'] as const).map((m) => (
          <Chip key={m} label={m === 'driving' ? 'Car / cab' : m === 'walking' ? 'Walking' : 'Two-wheeler / cycle'} active={trip.travel_mode === m} onPress={() => update('trips', trip.id, { travel_mode: m })} />
        ))}
      </Row>

      <Text variant="heading">Trip stage</Text>
      <Text tone="muted">Getaway moves the trip along by date: now “{stage}”. You can change it.</Text>
      <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
        <Chip label="By date" active={!trip.stage_override} onPress={() => update('trips', trip.id, { stage_override: null })} />
        {stage !== 'active' && trip.dates_fixed && (trip.start_date ?? '') <= todayIn() ? null : null}
        <Chip label="Start trip now" active={trip.stage_override === 'active'} onPress={() => update('trips', trip.id, { stage_override: 'active' })} />
        <Chip label="End trip" active={trip.stage_override === 'completed'} onPress={() => confirm('End this trip?', 'Live location sharing stops for everyone.', () => update('trips', trip.id, { stage_override: 'completed' }))} />
      </Row>

      <Button title="Archive trip" variant="secondary" onPress={() => update('trips', trip.id, { archived_at: new Date().toISOString() }).then(() => router.replace('/'))} />
      <Button title="Leave this getaway" variant="ghost" onPress={leave} />
      <Button
        title="Delete trip"
        variant="ghost"
        onPress={() => confirm('Delete this trip for everyone?', 'Ideas, plan, expenses and photos will be deleted. This can’t be undone.', async () => {
          await remove('trips', trip.id);
          router.replace('/');
        })}
      />
    </Screen>
  );
}
