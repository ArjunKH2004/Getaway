import { Clock, GripVertical, MapPin, Plus, Sparkles } from 'lucide-react-native';
import { useCallback, useMemo, useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';
import ReorderableList, { useReorderableDrag, type ReorderableListReorderEvent } from 'react-native-reorderable-list';
import type { PlanItem, Trip } from '../../db/schema';
import { keyBetween } from '../../lib/order';
import { Badge, Row, SyncStatus, Text, space, useTheme } from '../../ui';
import { formatDay } from '../trips/format';
import { tripDays } from '../trips/stage';
import { movePlanItem } from './api';
import { ItemSheet } from './ItemSheet';
import { OptimizeSheet } from './OptimizeSheet';
import { buildRows, computeMove, type PlanRow } from './ops';

export interface PlanBoardProps {
  trip: Trip;
  items: PlanItem[];
  userId: string;
  isOrganizer: boolean;
  header: ReactElement;
  travelTimes?: Map<string, string>; // key "<fromId>:<toId>" -> "12 min"
  onNeedPass: () => void;
}

export function PlanBoard({ trip, items, userId, isOrganizer, header, travelTimes, onNeedPass }: PlanBoardProps) {
  const days = useMemo(() => tripDays(trip), [trip]);
  const { rows, byId } = useMemo(
    () =>
      buildRows(
        days,
        items.map((i) => ({ ...i, sort_key: i.sort_key ?? '' })),
        (d, i) => `Day ${i + 1} · ${formatDay(d)}`,
        { showUnscheduled: days.length === 0 },
      ),
    [days, items],
  );
  const dayOptions = useMemo(() => [...rows.filter((r) => r.kind === 'day').map((r) => (r as Extract<PlanRow, { kind: 'day' }>).day)], [rows]);
  const [sheet, setSheet] = useState<{ item: PlanItem | null; day: string | null } | null>(null);
  const [optimizing, setOptimizing] = useState<{ day: string; label: string } | null>(null);
  const stopsOn = (day: string | null) => items.filter((i) => i.day === day && i.lat != null && i.lng != null).length;

  const onReorder = useCallback(
    ({ from, to }: ReorderableListReorderEvent) => {
      const mv = computeMove(rows, from, to);
      if (mv) void movePlanItem(mv.id, mv.day, mv.sort_key);
    },
    [rows],
  );

  const nudge = (item: PlanItem, dir: -1 | 1) => {
    const same = rows.filter((r): r is Extract<PlanRow, { kind: 'item' }> => r.kind === 'item' && r.day === item.day);
    const i = same.findIndex((r) => r.id === item.id);
    const j = i + dir;
    if (j < 0 || j >= same.length) return;
    const before = dir < 0 ? same[j - 1]?.sort_key ?? null : same[j]!.sort_key;
    const after = dir < 0 ? same[j]!.sort_key : same[j + 1]?.sort_key ?? null;
    void movePlanItem(item.id, item.day, keyBetween(before, after));
  };

  const renderItem = ({ item: row, index }: { item: PlanRow; index: number }) => {
    if (row.kind === 'day') {
      const n = row.day ? stopsOn(row.day) : 0;
      return (
        <DayHeader
          label={row.label}
          onAdd={() => setSheet({ item: null, day: row.day })}
          optimize={n >= 3 ? (n > 12 ? 'too_many' : 'ok') : null}
          onOptimize={() => row.day && setOptimizing({ day: row.day, label: row.label })}
        />
      );
    }
    const it = byId.get(row.id)!;
    const prev = rows[index - 1];
    const tt = prev?.kind === 'item' ? travelTimes?.get(`${prev.id}:${it.id}`) : undefined;
    return <ItemRow item={it} travel={tt} onPress={() => setSheet({ item: it, day: it.day })} />;
  };

  return (
    <>
      <ReorderableList
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={renderItem}
        onReorder={onReorder}
        // Trip plans are short (tens of rows): render them all so offline reading and
        // screen readers see every day without scrolling-triggered rendering.
        initialNumToRender={Math.min(rows.length, 150)}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: 120, gap: space.sm }}
      />
      {optimizing ? (
        <OptimizeSheet
          tripId={trip.id}
          items={items.filter((i) => i.day === optimizing.day)}
          mode={trip.travel_mode ?? 'driving'}
          dayLabel={optimizing.label}
          onClose={() => setOptimizing(null)}
          onNeedPass={() => {
            setOptimizing(null);
            onNeedPass();
          }}
        />
      ) : null}
      {sheet ? (
        <ItemSheet
          visible
          onClose={() => setSheet(null)}
          tripId={trip.id}
          userId={userId}
          days={dayOptions}
          defaultDay={sheet.day}
          item={sheet.item}
          canEditContent={!sheet.item || sheet.item.created_by === userId || isOrganizer}
          bias={trip.destination_lat != null && trip.destination_lng != null ? { lat: trip.destination_lat, lng: trip.destination_lng } : null}
          onMoveUp={sheet.item ? () => nudge(sheet.item!, -1) : undefined}
          onMoveDown={sheet.item ? () => nudge(sheet.item!, 1) : undefined}
        />
      ) : null}
    </>
  );
}

function DayHeader({ label, onAdd, optimize, onOptimize }: { label: string; onAdd: () => void; optimize: 'ok' | 'too_many' | null; onOptimize: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingTop: space.lg, gap: 2 }}>
    <Row style={{ justifyContent: 'space-between' }}>
      <Text variant="heading" accessibilityRole="header">{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Add an activity to ${label}`} onPress={onAdd} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 }}>
        <Plus size={18} color={colors.accent} />
        <Text tone="accent" variant="label">Add</Text>
      </Pressable>
    </Row>
    {optimize === 'ok' ? (
      <Pressable accessibilityRole="button" onPress={onOptimize} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 32 }}>
        <Sparkles size={14} color={colors.textMuted} />
        <Text variant="caption" tone="muted">Optimize my day</Text>
      </Pressable>
    ) : optimize === 'too_many' ? (
      <Text variant="caption" tone="muted">More than 12 stops: split the day to optimize it.</Text>
    ) : null}
    </View>
  );
}

function ItemRow({ item, travel, onPress }: { item: PlanItem; travel?: string; onPress: () => void }) {
  const drag = useReorderableDrag();
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      {travel ? (
        <Text variant="caption" tone="muted" style={{ paddingLeft: space.xl }}>↓ {travel}</Text>
      ) : null}
      <Pressable
        onPress={onPress}
        onLongPress={drag}
        delayLongPress={250}
        accessibilityRole="button"
        accessibilityLabel={`${item.time ? `${item.time}, ` : ''}${item.title}${item.place_name ? `, at ${item.place_name}` : ''}`}
        accessibilityHint="Opens the activity. Long press and drag to move it."
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 12,
          paddingVertical: space.md,
          paddingRight: space.lg,
          paddingLeft: space.xs,
          opacity: pressed ? 0.9 : 1,
        })}
      >
        <Pressable onPressIn={drag} accessibilityLabel="Drag to reorder" hitSlop={8} style={{ padding: space.sm }}>
          <GripVertical size={18} color={colors.textMuted} />
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong">{item.title}</Text>
          <Row gap={space.md} style={{ flexWrap: 'wrap' }}>
            {item.time ? (
              <Row gap={4}><Clock size={14} color={colors.textMuted} /><Text variant="caption" tone="muted">{item.time}</Text></Row>
            ) : null}
            {item.place_name ? (
              <Row gap={4}><MapPin size={14} color={colors.textMuted} /><Text variant="caption" tone="muted" numberOfLines={1}>{item.place_name}</Text></Row>
            ) : null}
            {item.idea_id ? <Badge label="From ideas" tone="sage" /> : null}
            <SyncStatus id={item.id} />
          </Row>
        </View>
      </Pressable>
    </View>
  );
}
