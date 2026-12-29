import Mapbox, { offlineManager } from '@rnmapbox/maps';
import { Download, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import type { PlanItem, Trip } from '../../db/schema';
import { env } from '../../lib/env';
import { Button, Card, Row, Text, space, useIsOnline, useTheme } from '../../ui';
import { offlineArea } from './model';

type State = { kind: 'none' } | { kind: 'downloading'; pct: number } | { kind: 'ready'; mb: number; full: boolean } | { kind: 'error'; message: string };

const packName = (tripId: string) => `trip:${tripId}`;

/** Download / delete an offline map pack for the trip (Mapbox). */
export function OfflineMaps({ trip, items, passActive, onNeedPass }: { trip: Trip; items: PlanItem[]; passActive: boolean; onNeedPass: () => void }) {
  const { colors } = useTheme();
  const online = useIsOnline();
  const [state, setState] = useState<State>({ kind: 'none' });
  const small = offlineArea(trip, items, false);
  const full = offlineArea(trip, items, true);

  const refresh = useCallback(async () => {
    const pack = await offlineManager.getPack(packName(trip.id)).catch(() => undefined);
    if (!pack) {
      setState({ kind: 'none' });
      return;
    }
    const s = await pack.status();
    const meta = (pack.metadata ?? {}) as { full?: boolean };
    // `state` is a platform-specific number; a finished pack reports 100%.
    if (s.percentage >= 100) setState({ kind: 'ready', mb: Math.max(1, Math.round((s.completedResourceSize ?? 0) / 1048576)), full: !!meta.full });
    else setState({ kind: 'downloading', pct: Math.round(s.percentage ?? 0) });
  }, [trip.id]);

  useEffect(() => {
    const t = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(t);
  }, [refresh]);

  const download = async (wantFull: boolean) => {
    if (wantFull && !passActive) return onNeedPass();
    const area = wantFull ? full : small;
    if (!area) return setState({ kind: 'error', message: 'Add the destination or a place first.' });
    await offlineManager.deletePack(packName(trip.id)).catch(() => undefined);
    setState({ kind: 'downloading', pct: 0 });
    await offlineManager
      .createPack(
        {
          name: packName(trip.id),
          styleURL: Mapbox.StyleURL.Outdoors,
          bounds: [area.bounds[1], area.bounds[0]],
          minZoom: area.minZoom,
          maxZoom: area.maxZoom,
          metadata: { tripId: trip.id, full: wantFull },
        },
        (_pack, status) => {
          if (status.state === 'complete') void refresh();
          else setState({ kind: 'downloading', pct: Math.round(status.percentage ?? 0) });
        },
        (_pack, err) => setState({ kind: 'error', message: err.message || 'Download failed. Try again on Wi-Fi.' }),
      )
      .catch((e: Error) => setState({ kind: 'error', message: e.message }));
  };

  const remove = async () => {
    await offlineManager.deletePack(packName(trip.id)).catch(() => undefined);
    setState({ kind: 'none' });
  };

  if (!env.mapboxToken) return null;
  return (
    <Card style={{ gap: space.md }}>
      <Text variant="heading">Offline maps</Text>
      {state.kind === 'ready' ? (
        <>
          <Text>{state.full ? 'The whole trip area' : 'The area around your stay'} is saved on this phone ({state.mb} MB).</Text>
          {!state.full ? <Button title="Download the whole trip area" icon={Download} variant="secondary" onPress={() => download(true)} disabled={!online} /> : null}
          <Button title="Delete offline map" icon={Trash2} variant="ghost" onPress={remove} />
        </>
      ) : state.kind === 'downloading' ? (
        <>
          <Text>Downloading… {state.pct}%</Text>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt }}>
            <View style={{ width: `${state.pct}%`, height: 6, borderRadius: 3, backgroundColor: colors.accent }} />
          </View>
          <Button title="Cancel" variant="ghost" onPress={remove} />
        </>
      ) : (
        <>
          <Text tone="muted">Save the map on this phone before you lose signal.</Text>
          {state.kind === 'error' ? <Text tone="sos">{state.message}</Text> : null}
          {!online ? <Text variant="caption" tone="muted">Connect to download.</Text> : null}
          {small ? (
            <Button title={`Around your stay · about ${small.megabytes} MB`} icon={Download} variant="secondary" onPress={() => download(false)} disabled={!online} />
          ) : null}
          {full ? (
            <Row>
              <Button title={`Whole trip area · about ${full.megabytes} MB${passActive ? '' : ' · Trip Pass'}`} icon={Download} onPress={() => download(true)} disabled={!online} />
            </Row>
          ) : null}
        </>
      )}
    </Card>
  );
}
