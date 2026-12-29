import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { PlanItem } from '../../db/schema';
import { Badge, Button, Row, Sheet, Text, TextField, space } from '../../ui';
import { PlaceSearch } from '../places/PlaceSearch';
import type { Place } from '../places/api';
import { formatDay } from '../trips/format';
import { addPlanItem, deletePlanItem, editPlanItem, moveToDay, normaliseTime } from './api';

export interface ItemSheetProps {
  visible: boolean;
  onClose: () => void;
  tripId: string;
  userId: string;
  days: (string | null)[];
  defaultDay: string | null;
  item?: PlanItem | null;
  canEditContent: boolean;
  bias?: { lat: number; lng: number } | null;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

export function ItemSheet(props: ItemSheetProps) {
  // Remount the form whenever a different item (or "new") is opened.
  return <ItemSheetInner key={`${props.item?.id ?? 'new'}:${props.visible}`} {...props} />;
}

function ItemSheetInner({ visible, onClose, tripId, userId, days, defaultDay, item, canEditContent, bias, onMoveUp, onMoveDown }: ItemSheetProps) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [time, setTime] = useState(item?.time ?? '');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [place, setPlace] = useState<Place | null>(
    item?.place_name ? { placeId: item.place_id, name: item.place_name, address: '', lat: item.lat, lng: item.lng, photoUrl: null } : null,
  );
  const [day, setDay] = useState<string | null>(item ? item.day : defaultDay);
  const timeOk = !time.trim() || normaliseTime(time) !== null;
  const editing = !!item;

  const save = async () => {
    const t = normaliseTime(time);
    if (editing) {
      if (canEditContent) await editPlanItem(item.id, { title, time: t, notes: notes.trim() || null, place });
      if (day !== item.day) await moveToDay(tripId, item.id, day);
    } else {
      await addPlanItem(tripId, userId, { title, day, time: t, notes: notes.trim() || null, place });
    }
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={editing ? 'Activity' : 'Add an activity'}
      footer={<Button title={editing ? 'Save' : 'Add to plan'} onPress={save} disabled={!title.trim() || !timeOk} />}
    >
      {canEditContent ? (
        <>
          <TextField label="What" value={title} onChangeText={setTitle} placeholder="Sunset at Chapora Fort" maxLength={200} />
          <TextField label="Time (optional)" value={time} onChangeText={setTime} placeholder="16:30" keyboardType="numbers-and-punctuation" maxLength={5} error={timeOk ? undefined : 'Use 24-hour time, like 16:30'} />
          <PlaceSearch label="Place (optional)" onSelect={setPlace} bias={bias} initialText={place?.name ?? ''} />
          <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} multiline maxLength={1000} />
        </>
      ) : (
        <View style={{ gap: space.xs }}>
          <Text variant="heading">{item?.title}</Text>
          <Text tone="muted">Only the person who added this or an organizer can edit it. You can still move it.</Text>
        </View>
      )}
      <View style={{ gap: space.sm }}>
        <Text variant="label">Day</Text>
        <Row style={{ flexWrap: 'wrap' }} gap={space.sm}>
          {days.map((d) => (
            <Pressable key={d ?? 'none'} accessibilityRole="radio" accessibilityState={{ selected: d === day }} onPress={() => setDay(d)} hitSlop={4}>
              <Badge label={d ? formatDay(d, 'EEE d MMM') : 'Unscheduled'} tone={d === day ? 'accent' : 'outline'} />
            </Pressable>
          ))}
        </Row>
      </View>
      {editing ? (
        <View style={{ gap: space.sm }}>
          <Row>
            {onMoveUp ? <Button title="Move up" size="small" variant="secondary" fullWidth={false} onPress={() => { onMoveUp(); onClose(); }} /> : null}
            {onMoveDown ? <Button title="Move down" size="small" variant="secondary" fullWidth={false} onPress={() => { onMoveDown(); onClose(); }} /> : null}
          </Row>
          {canEditContent ? (
            <Button
              title="Delete activity"
              variant="ghost"
              onPress={async () => {
                await deletePlanItem(item.id);
                onClose();
              }}
            />
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}
