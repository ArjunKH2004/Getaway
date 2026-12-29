import { useEffect, useMemo, useState } from 'react';
import { db } from '../../db/powersync';
import type { PlanItem } from '../../db/schema';
import { formatDuration, type TravelMode } from '../../lib/geo';
import { supabase } from '../../lib/supabase';
import { uuidv4 } from '../../lib/uuid';
import { sortByKey } from '../../lib/order';

const k = (a: { lat: number; lng: number }) => `${a.lat.toFixed(5)},${a.lng.toFixed(5)}`;
const cacheKey = (from: PlanItem, to: PlanItem, mode: string) => `${mode}|${k({ lat: from.lat!, lng: from.lng! })}|${k({ lat: to.lat!, lng: to.lng! })}`;

/** Consecutive stops with coordinates on the same day. */
export function consecutivePairs(items: PlanItem[]): [PlanItem, PlanItem][] {
  const byDay = new Map<string, PlanItem[]>();
  for (const i of items) {
    if (i.lat == null || i.lng == null || !i.day) continue;
    byDay.set(i.day, [...(byDay.get(i.day) ?? []), i]);
  }
  const out: [PlanItem, PlanItem][] = [];
  for (const list of byDay.values()) {
    const sorted = sortByKey(list.map((x) => ({ ...x, sort_key: x.sort_key ?? '' })));
    for (let i = 1; i < sorted.length; i++) out.push([sorted[i - 1]!, sorted[i]!]);
  }
  return out;
}

/** Travel time labels between consecutive stops, keyed "<fromId>:<toId>". Cached on device. */
export function useTravelTimes(items: PlanItem[], mode: TravelMode): Map<string, string> {
  const pairs = useMemo(() => consecutivePairs(items), [items]);
  const [labels, setLabels] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!pairs.length) {
        if (alive) setLabels(new Map());
        return;
      }
      const keys = pairs.map(([a, b]) => cacheKey(a, b, mode));
      const cached = await db.getAll<{ cache_key: string; seconds: number; estimated: number }>(
        `SELECT cache_key, seconds, estimated FROM travel_cache WHERE cache_key IN (${keys.map(() => '?').join(',')})`,
        keys,
      );
      const have = new Map(cached.map((c) => [c.cache_key, c]));
      const verb = mode === 'walking' ? 'walk' : mode === 'cycling' ? 'ride' : 'drive';
      const build = () => {
        const m = new Map<string, string>();
        for (const [a, b] of pairs) {
          const c = have.get(cacheKey(a, b, mode));
          if (c) m.set(`${a.id}:${b.id}`, `${c.estimated ? '~' : ''}${formatDuration(c.seconds)} ${verb}`);
        }
        return m;
      };
      if (alive) setLabels(build());
      const missing = pairs.filter(([a, b]) => !have.has(cacheKey(a, b, mode)));
      if (!missing.length) return;
      const { data, error } = await supabase.functions.invoke('travel-times', {
        body: { mode, pairs: missing.map(([a, b]) => ({ from: { lat: a.lat, lng: a.lng }, to: { lat: b.lat, lng: b.lng } })) },
      });
      if (error || !data?.results) return; // offline: keep what we have
      const now = new Date().toISOString();
      await db.writeTransaction(async (tx) => {
        for (let i = 0; i < missing.length; i++) {
          const [a, b] = missing[i]!;
          const r = data.results[i];
          if (!r) continue;
          const ck = cacheKey(a, b, mode);
          await tx.execute('DELETE FROM travel_cache WHERE cache_key = ?', [ck]);
          await tx.execute('INSERT INTO travel_cache (id, cache_key, seconds, estimated, created_at) VALUES (?, ?, ?, ?, ?)', [uuidv4(), ck, r.seconds, r.estimated ? 1 : 0, now]);
          have.set(ck, { cache_key: ck, seconds: r.seconds, estimated: r.estimated ? 1 : 0 });
        }
      });
      if (alive) setLabels(build());
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [pairs, mode]);

  return labels;
}
