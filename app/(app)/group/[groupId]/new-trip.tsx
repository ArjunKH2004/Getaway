import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { useGroup, useGroupMembers } from '../../../../src/features/groups/queries';
import type { Place } from '../../../../src/features/places/api';
import { PlaceSearch } from '../../../../src/features/places/PlaceSearch';
import { createTrip } from '../../../../src/features/trips/api';
import { defaultTripName, formatDateRange } from '../../../../src/features/trips/format';
import { todayIn } from '../../../../src/features/trips/stage';
import { BackHeader, Button, Card, Checkbox, DateRangePicker, Screen, Text, TextField, space, type DateRange } from '../../../../src/ui';

export default function NewTrip() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const userId = useUserId();
  const { data: groupRows } = useGroup(groupId);
  const { data: members } = useGroupMembers(groupId);
  const [place, setPlace] = useState<Place | null>(null);
  const [range, setRange] = useState<DateRange>({ start: null, end: null });
  const [unfixed, setUnfixed] = useState(false);
  const [name, setName] = useState('');
  const [nameEdited, setNameEdited] = useState(false);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const tripName = nameEdited ? name : place ? defaultTripName(place.name) : '';
  const datesOk = unfixed || (!!range.start && !!range.end);
  const canCreate = !!place && datesOk && tripName.trim().length > 0;

  const create = async () => {
    if (!place) return;
    setBusy(true);
    const id = await createTrip({
      groupId,
      userId,
      name: tripName,
      destination: place,
      start: unfixed ? null : range.start,
      end: unfixed ? null : range.end,
      memberIds: members.map((m) => m.user_id).filter((u) => !excluded.has(u)),
    });
    setBusy(false);
    router.replace(`/trip/${id}`);
  };

  return (
    <Screen
      header={<BackHeader title={groupRows[0]?.name ?? 'Plan a getaway'} />}
      footer={<Button title="Create getaway" onPress={create} disabled={!canCreate} loading={busy} />}
    >
      <Text variant="display" accessibilityRole="header">Plan a getaway</Text>

      <PlaceSearch label="Where are you going?" placeholder="Goa, Munnar, Manali…" onSelect={setPlace} />
      {place ? (
        <Card tone="sage">
          <Text variant="bodyStrong">{place.name}</Text>
          {place.address ? <Text tone="muted">{place.address}</Text> : null}
        </Card>
      ) : null}

      <View style={{ gap: space.md }}>
        <Text variant="heading">When are you going?</Text>
        {!unfixed ? (
          <Card>
            <DateRangePicker value={range} onChange={setRange} minDate={todayIn()} />
            <Text tone="muted" align="center">
              {range.start && range.end
                ? formatDateRange({ start_date: range.start, end_date: range.end, dates_fixed: true })
                : range.start
                  ? 'Now pick the last day'
                  : 'Pick the first day'}
            </Text>
          </Card>
        ) : null}
        <Checkbox checked={unfixed} onChange={setUnfixed} label="Dates aren’t fixed yet" />
      </View>

      {members.length > 1 ? (
        <View style={{ gap: space.sm }}>
          <Text variant="heading">Who’s going?</Text>
          <Text tone="muted" variant="caption">You can invite more people, including friends outside the group, later.</Text>
          {members.map((m) => (
            <Checkbox
              key={m.user_id}
              checked={m.user_id === userId || !excluded.has(m.user_id)}
              onChange={(v) => {
                if (m.user_id === userId) return;
                setExcluded((s) => {
                  const n = new Set(s);
                  if (v) n.delete(m.user_id);
                  else n.add(m.user_id);
                  return n;
                });
              }}
              label={`${m.display_name || 'Member'}${m.user_id === userId ? ' (you)' : ''}`}
            />
          ))}
        </View>
      ) : null}

      <TextField
        label="Name"
        value={tripName}
        onChangeText={(t) => {
          setName(t);
          setNameEdited(true);
        }}
        maxLength={80}
        placeholder="Goa Getaway"
      />
    </Screen>
  );
}
