import { useQuery } from '@powersync/react';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { CloudUpload, ImagePlus, Images, RotateCcw, StickyNote, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { update } from '../../../../src/db/mutations';
import type { Memory, UploadJob } from '../../../../src/db/schema';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { addMemories, addNote, deleteMemory, photoCount } from '../../../../src/features/memories/api';
import { FREE_LIMITS, usePass } from '../../../../src/features/pass/entitlements';
import { usePaywall } from '../../../../src/features/pass/usePaywall';
import { usePhotoConsent } from '../../../../src/features/settings/PhotoConsent';
import { formatDay } from '../../../../src/features/trips/format';
import { useMyTripRole, useTrip, useMemberNames } from '../../../../src/features/trips/queries';
import { todayIn, tripDays } from '../../../../src/features/trips/stage';
import { TripGate } from '../../../../src/features/trips/TripGate';
import { pickPhotos } from '../../../../src/features/uploads/photos';
import { MAX_ATTEMPTS, retryUpload } from '../../../../src/features/uploads/queue';
import { useSignedUrl } from '../../../../src/features/uploads/useSignedUrl';
import { BackHeader, Button, Checkbox, Chip, EmptyState, ListSkeleton, Row, Screen, Sheet, Text, TextField, layout, space, useTheme } from '../../../../src/ui';

export default function MemoriesScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  return (
    <TripGate tripId={tripId} userId={userId}>
      <Memories tripId={tripId} userId={userId} />
    </TripGate>
  );
}

function Memories({ tripId, userId }: { tripId: string; userId: string }) {
  const { width } = useWindowDimensions();
  const { trip } = useTrip(tripId);
  const { isOrganizer } = useMyTripRole(tripId, userId);
  const names = useMemberNames(tripId);
  const pass = usePass(tripId, userId);
  const { data: memories, isLoading } = useQuery<Memory>('SELECT * FROM memories WHERE trip_id = ? ORDER BY day, created_at', [tripId]);
  const { data: jobs } = useQuery<UploadJob>("SELECT * FROM upload_queue WHERE target_table = 'memories'");
  const { data: settings } = useQuery<{ wifi_only_uploads: number }>('SELECT wifi_only_uploads FROM user_settings WHERE id = ?', [userId]);
  const wifiOnly = !!settings[0]?.wifi_only_uploads;
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState(false);
  const [open, setOpen] = useState<Memory | null>(null);
  const paywall = usePaywall(tripId, userId);
  const photoConsent = usePhotoConsent(userId);
  const days = useMemo(() => (trip ? tripDays(trip) : []), [trip]);
  const jobFor = useMemo(() => new Map(jobs.map((j) => [j.target_id, j])), [jobs]);
  const tile = Math.floor((Math.min(width, layout.maxWidth) - space.gutter * 2 - space.xs * 2) / 3);

  const groups = useMemo(() => {
    const m = new Map<string, Memory[]>();
    for (const x of memories) m.set(x.day ?? '', [...(m.get(x.day ?? '') ?? []), x]);
    return [...m.entries()];
  }, [memories]);

  const add = async () => {
    const count = await photoCount(tripId);
    const assets = await pickPhotos({ multiple: true });
    if (!assets.length) return;
    if (!pass.active && count + assets.length > FREE_LIMITS.photosPerTrip) {
      paywall.open('unlimited_photos');
      return;
    }
    setAdding(true);
    const today = todayIn();
    await addMemories(tripId, userId, assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height })), { day: days.includes(today) ? today : days.at(-1) ?? null, wifiOnly });
    setAdding(false);
  };

  return (
    <Screen
      header={<BackHeader title="Memories" />}
      footer={
        <Row>
          <View style={{ flex: 1 }}><Button title="Add photos" icon={ImagePlus} onPress={() => photoConsent.withConsent(add)} loading={adding} /></View>
          <Button title="Note" icon={StickyNote} variant="secondary" fullWidth={false} onPress={() => setNote(true)} />
        </Row>
      }
    >
      {isLoading ? (
        <ListSkeleton label="Loading memories" rows={2} kind="grid" />
      ) : memories.length === 0 ? (
        <EmptyState icon={Images} title="No memories yet" body="Add photos and notes from the trip. Only people on this trip can see them, and photo locations are removed." />
      ) : null}
      {groups.map(([day, list]) => (
        <View key={day} style={{ gap: space.sm }}>
          <Text variant="label">{day ? formatDay(day) : 'Other'}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {list.map((m) => (
              <Tile key={m.id} m={m} size={tile} job={jobFor.get(m.id)} onPress={() => setOpen(m)} />
            ))}
          </View>
        </View>
      ))}
      {!pass.active ? <Text variant="caption" tone="muted">Free plan: up to {FREE_LIMITS.photosPerTrip} photos per trip.</Text> : null}
      <Checkbox checked={wifiOnly} onChange={(v) => update('user_settings', userId, { wifi_only_uploads: v })} label="Upload photos on Wi-Fi only" />

      {open ? (
        <Sheet visible onClose={() => setOpen(null)} title={open.day ? formatDay(open.day) : 'Memory'}>
          <Big m={open} />
          {open.caption ? <Text>{open.caption}</Text> : null}
          <Text variant="caption" tone="muted">Added by {names.get(open.user_id ?? '') ?? 'someone'}</Text>
          {open.user_id === userId || isOrganizer ? (
            <Button title="Delete" icon={Trash2} variant="ghost" onPress={async () => { await deleteMemory({ id: open.id, photo_path: open.photo_path }); setOpen(null); }} />
          ) : null}
        </Sheet>
      ) : null}
      {note ? <NoteSheet tripId={tripId} userId={userId} days={days} onClose={() => setNote(false)} /> : null}
      {paywall.sheet}
      {photoConsent.sheet}
    </Screen>
  );
}

function Tile({ m, size, job, onPress }: { m: Memory; size: number; job?: UploadJob; onPress: () => void }) {
  const { colors } = useTheme();
  const url = useSignedUrl('memories', m.photo_path);
  const src = url ?? job?.local_uri ?? null;
  const failed = !!job && (job.attempts ?? 0) >= MAX_ATTEMPTS;
  return (
    <Pressable onPress={onPress} accessibilityRole="imagebutton" accessibilityLabel={m.caption ?? 'Trip photo'} style={{ width: size, height: size, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.surfaceAlt }}>
      {src ? (
        <Image source={{ uri: src }} style={{ width: size, height: size }} contentFit="cover" transition={150} />
      ) : (
        <View style={{ flex: 1, padding: space.sm, justifyContent: 'center' }}>
          <Text variant="caption" numberOfLines={4}>{m.caption ?? ''}</Text>
        </View>
      )}
      {job ? (
        <Pressable
          onPress={failed ? () => retryUpload(job.id) : undefined}
          accessibilityLabel={failed ? 'Upload failed. Tap to retry' : 'Waiting to upload'}
          style={{ position: 'absolute', right: 4, bottom: 4, backgroundColor: colors.surface, borderRadius: 12, padding: 4 }}
        >
          {failed ? <RotateCcw size={14} color={colors.sos} /> : <CloudUpload size={14} color={colors.textMuted} />}
        </Pressable>
      ) : null}
    </Pressable>
  );
}

function Big({ m }: { m: Memory }) {
  const url = useSignedUrl('memories', m.photo_path);
  if (!url) return null;
  return <Image source={{ uri: url }} style={{ width: '100%', aspectRatio: 1, borderRadius: 12 }} contentFit="contain" />;
}

function NoteSheet({ tripId, userId, days, onClose }: { tripId: string; userId: string; days: string[]; onClose: () => void }) {
  const [text, setText] = useState('');
  const [day, setDay] = useState<string | null>(days.includes(todayIn()) ? todayIn() : days[0] ?? null);
  return (
    <Sheet visible onClose={onClose} title="Add a note" footer={<Button title="Save" disabled={!text.trim()} onPress={async () => { await addNote(tripId, userId, text, day); onClose(); }} />}>
      <TextField label="What happened?" value={text} onChangeText={setText} multiline maxLength={500} />
      <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
        {days.map((d) => <Chip key={d} label={formatDay(d, 'EEE d MMM')} active={day === d} onPress={() => setDay(d)} />)}
      </Row>
    </Sheet>
  );
}
