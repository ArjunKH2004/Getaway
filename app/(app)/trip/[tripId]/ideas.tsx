import { addDays, addHours } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { Lightbulb, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { addIdea, addIdeaToPlan, addIdeas, deleteIdea, parseIdeaList, setIdeaStatus, type IdeaType } from '../../../../src/features/ideas/api';
import { IdeaCard } from '../../../../src/features/ideas/IdeaCard';
import { ideaStatus } from '../../../../src/features/ideas/agreement';
import type { Place } from '../../../../src/features/places/api';
import { PlaceSearch } from '../../../../src/features/places/PlaceSearch';
import { formatDay } from '../../../../src/features/trips/format';
import { useIdeas, useMyTripRole, useTrip, useTripMembers, type IdeaRow } from '../../../../src/features/trips/queries';
import { tripDays } from '../../../../src/features/trips/stage';
import { TripGate } from '../../../../src/features/trips/TripGate';
import { BackHeader, Button, Chip, EmptyState, ListSkeleton, Row, Screen, Sheet, Text, TextField, space } from '../../../../src/ui';

const TYPES: { key: IdeaType; label: string }[] = [
  { key: 'place', label: 'Place' },
  { key: 'restaurant', label: 'Food' },
  { key: 'activity', label: 'Activity' },
  { key: 'link', label: 'Link' },
  { key: 'text', label: 'Anything' },
];
const DEADLINES = [
  { key: 'none', label: 'No deadline' },
  { key: '1d', label: 'Tomorrow' },
  { key: '3d', label: '3 days' },
  { key: '7d', label: 'A week' },
] as const;

export default function IdeasScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  return (
    <TripGate tripId={tripId} userId={userId}>
      <Ideas tripId={tripId} userId={userId} />
    </TripGate>
  );
}

function Ideas({ tripId, userId }: { tripId: string; userId: string }) {
  const { trip } = useTrip(tripId);
  const { data: ideas, isLoading } = useIdeas(tripId, userId);
  const { data: members } = useTripMembers(tripId);
  const { isOrganizer } = useMyTripRole(tripId, userId);
  const [adding, setAdding] = useState(false);
  const [planFor, setPlanFor] = useState<IdeaRow | null>(null);
  const [menuFor, setMenuFor] = useState<IdeaRow | null>(null);
  const days = useMemo(() => (trip ? tripDays(trip) : []), [trip]);
  const memberCount = members.length;

  const sections = useMemo(() => {
    const withStatus = ideas.map((i) => ({
      i,
      s: ideaStatus({ status: i.status, approved_by: i.approved_by, tally: { yes: i.yes, no: i.no }, memberCount, inPlan: !!i.plan_item_id }),
    }));
    return {
      agreed: withStatus.filter((x) => x.s === 'agreed').map((x) => x.i),
      open: withStatus.filter((x) => x.s === 'open').map((x) => x.i),
      done: withStatus.filter((x) => x.s === 'planned' || x.s === 'rejected').map((x) => x.i),
    };
  }, [ideas, memberCount]);

  const card = (i: IdeaRow) => (
    <IdeaCard key={i.id} idea={i} userId={userId} memberCount={memberCount} onAddToPlan={() => setPlanFor(i)} onMore={() => setMenuFor(i)} />
  );

  return (
    <Screen header={<BackHeader title="Ideas" />} footer={<Button title="Add an idea" icon={Plus} onPress={() => setAdding(true)} />}>
      {isLoading ? (
        <ListSkeleton label="Loading ideas" rows={3} />
      ) : ideas.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="No ideas yet"
          body="Add places, food and things to do. Everyone votes, and agreed ideas go into the plan. You can paste a list from WhatsApp or ChatGPT."
        />
      ) : null}
      {sections.agreed.length ? <Text variant="subtitle">Agreed: add to the plan</Text> : null}
      {sections.agreed.map(card)}
      {sections.open.length ? <Text variant="subtitle">Vote</Text> : null}
      {sections.open.map(card)}
      {sections.done.length ? <Text variant="subtitle">Planned or not doing</Text> : null}
      {sections.done.map(card)}

      {adding && trip ? (
        <AddIdeaSheet
          onClose={() => setAdding(false)}
          tripId={tripId}
          userId={userId}
          bias={trip.destination_lat != null && trip.destination_lng != null ? { lat: trip.destination_lat, lng: trip.destination_lng } : null}
        />
      ) : null}

      <Sheet visible={!!planFor} onClose={() => setPlanFor(null)} title="Which day?">
        {(days.length ? days : [null]).map((d, idx) => (
          <Button
            key={d ?? 'none'}
            title={d ? `Day ${idx + 1} · ${formatDay(d)}` : 'Unscheduled'}
            variant="secondary"
            onPress={async () => {
              if (planFor) await addIdeaToPlan(planFor, tripId, userId, d);
              setPlanFor(null);
            }}
          />
        ))}
        {days.length ? (
          <Button
            title="Not sure yet (Unscheduled)"
            variant="ghost"
            onPress={async () => {
              if (planFor) await addIdeaToPlan(planFor, tripId, userId, null);
              setPlanFor(null);
            }}
          />
        ) : null}
      </Sheet>

      <Sheet visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.title ?? ''}>
        {isOrganizer && menuFor ? (
          <>
            {menuFor.status !== 'agreed' ? (
              <Button title="Approve as organizer" variant="secondary" onPress={async () => { await setIdeaStatus(menuFor.id, 'agreed', userId); setMenuFor(null); }} />
            ) : null}
            {menuFor.status !== 'rejected' ? (
              <Button title="Mark as not doing" variant="secondary" onPress={async () => { await setIdeaStatus(menuFor.id, 'rejected', userId); setMenuFor(null); }} />
            ) : null}
            {menuFor.status !== 'open' ? (
              <Button title="Reopen for voting" variant="secondary" onPress={async () => { await setIdeaStatus(menuFor.id, 'open', userId); setMenuFor(null); }} />
            ) : null}
          </>
        ) : null}
        {menuFor && (menuFor.created_by === userId || isOrganizer) ? (
          <Button title="Delete idea" variant="ghost" onPress={async () => { await deleteIdea(menuFor.id); setMenuFor(null); }} />
        ) : null}
        {menuFor && !isOrganizer && menuFor.created_by !== userId ? (
          <Text tone="muted">Only the organizer can approve or reject ideas.</Text>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function AddIdeaSheet({ onClose, tripId, userId, bias }: { onClose: () => void; tripId: string; userId: string; bias: { lat: number; lng: number } | null }) {
  const [mode, setMode] = useState<'one' | 'list'>('one');
  const [type, setType] = useState<IdeaType>('place');
  const [title, setTitle] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [deadline, setDeadline] = useState<(typeof DEADLINES)[number]['key']>('none');
  const [list, setList] = useState('');
  const parsed = useMemo(() => parseIdeaList(list), [list]);
  const usesPlace = type === 'place' || type === 'restaurant' || type === 'activity';
  const effectiveTitle = title.trim() || place?.name || '';

  const save = async () => {
    if (mode === 'list') {
      await addIdeas(tripId, userId, parsed);
    } else {
      const now = new Date();
      const d = deadline === 'none' ? null : addHours(addDays(now, Number(deadline[0])), 0).toISOString();
      await addIdea(tripId, userId, { type, title: effectiveTitle, place, url: url || null, notes, voteDeadline: d });
    }
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={mode === 'one' ? 'Add an idea' : 'Paste a list'}
      footer={
        <Button
          title={mode === 'list' ? `Add ${parsed.length} ${parsed.length === 1 ? 'idea' : 'ideas'}` : 'Add idea'}
          onPress={save}
          disabled={mode === 'list' ? parsed.length === 0 : !effectiveTitle || (type === 'link' && !/^https?:\/\//.test(url))}
        />
      }
    >
      <Row gap={space.sm}>
        <Chip label="One idea" active={mode === 'one'} onPress={() => setMode('one')} />
        <Chip label="Paste a list" active={mode === 'list'} onPress={() => setMode('list')} />
      </Row>
      {mode === 'list' ? (
        <>
          <TextField label="One idea per line" multiline value={list} onChangeText={setList} placeholder={'Dudhsagar Falls\nFort Aguada at sunset\nThalassa for dinner'} />
          {parsed.length ? <Text variant="caption" tone="muted">{parsed.length} ideas: {parsed.slice(0, 3).map((p) => p.title).join(', ')}{parsed.length > 3 ? '…' : ''}</Text> : null}
        </>
      ) : (
        <>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {TYPES.map((t) => <Chip key={t.key} label={t.label} active={type === t.key} onPress={() => setType(t.key)} />)}
          </Row>
          {usesPlace ? <PlaceSearch label="Search for it" onSelect={setPlace} bias={bias} /> : null}
          <TextField label={usesPlace ? 'Title (optional)' : 'Idea'} value={title} onChangeText={setTitle} placeholder={place?.name ?? 'Sunrise trek'} maxLength={200} />
          {type === 'link' ? <TextField label="Link" value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" placeholder="https://" /> : null}
          <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} multiline maxLength={1000} />
          <View style={{ gap: space.sm }}>
            <Text variant="label">Vote by</Text>
            <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
              {DEADLINES.map((d) => <Chip key={d.key} label={d.label} active={deadline === d.key} onPress={() => setDeadline(d.key)} />)}
            </Row>
            {deadline !== 'none' ? <Text variant="caption" tone="muted">We’ll remind people who haven’t voted before it closes.</Text> : null}
          </View>
        </>
      )}
    </Sheet>
  );
}
