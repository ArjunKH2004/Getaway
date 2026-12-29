import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { transaction, updateSql } from '../../db/mutations';
import type { PlanItem } from '../../db/schema';
import { formatDuration, optimizeReason } from '../../lib/geo';
import { keysForCount, sortByKey } from '../../lib/order';
import { supabase } from '../../lib/supabase';
import { Button, Card, Row, Sheet, Text, space, useIsOnline, useTheme } from '../../ui';

interface Result {
  order: string[];
  originalSeconds: number;
  optimizedSeconds: number;
  estimated: boolean;
}

/** Suggest a better order. Nothing changes unless the person accepts (spec 9.7). */
export function OptimizeSheet({ tripId, items, mode, dayLabel, onClose, onNeedPass }: { tripId: string; items: PlanItem[]; mode: string; dayLabel: string; onClose: () => void; onNeedPass: () => void }) {
  const { colors } = useTheme();
  const online = useIsOnline();
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sorted = sortByKey(items.map((i) => ({ ...i, sort_key: i.sort_key ?? '' })));
  const stops = sorted.filter((i) => i.lat != null && i.lng != null);

  useEffect(() => {
    if (!online) return;
    let alive = true;
    supabase.functions
      .invoke('optimize-day', { body: { tripId, mode, stops: stops.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng })) } })
      .then(async ({ data, error: err }) => {
        if (!alive) return;
        if (err) {
          const body = await (err as { context?: Response }).context?.json?.().catch(() => null);
          if (body?.error === 'trip_pass_required') onNeedPass();
          else setError(body?.error ?? 'Couldn’t optimize right now. Try again later.');
          return;
        }
        setResult(data as Result);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  const accept = async () => {
    if (!result) return;
    // Places without coordinates keep their relative position at the end.
    const byId = new Map(sorted.map((s) => [s.id, s]));
    const newOrder = [...result.order, ...sorted.filter((s) => s.lat == null || s.lng == null).map((s) => s.id)];
    const keys = keysForCount(newOrder.length);
    await transaction(async (tx) => {
      for (let i = 0; i < newOrder.length; i++) {
        if (byId.get(newOrder[i]!)?.sort_key !== keys[i]) await tx.execute(...updateSql('plan_items', newOrder[i]!, { sort_key: keys[i]! }));
      }
    });
    onClose();
  };

  const saved = result ? result.originalSeconds - result.optimizedSeconds : 0;
  const changed = result ? result.order.some((id, i) => stops[i]?.id !== id) : false;

  return (
    <Sheet visible onClose={onClose} title={`Optimize my day · ${dayLabel}`}>
      {!online ? <Text tone="muted">Optimizing needs a connection. Your plan is unchanged.</Text> : null}
      {online && !result && !error ? <ActivityIndicator color={colors.accent} accessibilityLabel="Working out the quickest order" /> : null}
      {error ? <Text tone="sos">{error}</Text> : null}
      {result ? (
        <>
          <Text variant="bodyStrong">{optimizeReason(saved, stops.map((_, i) => i), result.order.map((id) => stops.findIndex((s) => s.id === id)))}</Text>
          {result.estimated ? <Text variant="caption" tone="muted">Times are estimates.</Text> : null}
          <Row style={{ alignItems: 'flex-start' }}>
            <Column title={`Now · ${formatDuration(result.originalSeconds)}`} names={stops.map((s) => s.title ?? '')} />
            <Column title={`Suggested · ${formatDuration(result.optimizedSeconds)}`} names={result.order.map((id) => stops.find((s) => s.id === id)?.title ?? '')} highlight />
          </Row>
          {changed ? (
            <>
              <Button title="Use this order" onPress={accept} />
              <Button title="Edit it myself" variant="secondary" onPress={onClose} />
              <Button title="Keep my order" variant="ghost" onPress={onClose} />
            </>
          ) : (
            <Button title="Done" onPress={onClose} />
          )}
        </>
      ) : null}
    </Sheet>
  );
}

function Column({ title, names, highlight }: { title: string; names: string[]; highlight?: boolean }) {
  return (
    <Card tone={highlight ? 'sage' : 'surface'} style={{ flex: 1, gap: space.xs }}>
      <Text variant="label">{title}</Text>
      {names.map((n, i) => (
        <View key={`${n}-${i}`} style={{ flexDirection: 'row', gap: space.xs }}>
          <Text variant="caption" tone="muted">{i + 1}.</Text>
          <Text variant="caption" style={{ flex: 1 }}>{n}</Text>
        </View>
      ))}
    </Card>
  );
}
