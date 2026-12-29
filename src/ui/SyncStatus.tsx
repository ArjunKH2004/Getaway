import { Check, CloudOff, RotateCcw } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useRowSyncState, useSyncState } from '../db/sync-state';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

/** Small inline indicator: Pending / Synced / Failed (tap to retry). */
export function SyncStatus({ id, showSynced = false }: { id: string; showSynced?: boolean }) {
  const state = useRowSyncState(id);
  const { colors } = useTheme();
  const { failures, retry } = useSyncState();
  if (state === 'synced' && !showSynced) return null;
  if (state === 'failed') {
    const f = failures.find((x) => x.row_id === id);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Not saved. Tap to retry"
        onPress={() => f && retry(f.id)}
        hitSlop={10}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
      >
        <RotateCcw size={14} color={colors.sos} />
        <Text variant="caption" tone="sos">Not saved · Retry</Text>
      </Pressable>
    );
  }
  return (
    <View
      accessibilityLabel={state === 'pending' ? 'Waiting to sync' : 'Synced'}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}
    >
      {state === 'pending' ? <CloudOff size={14} color={colors.textMuted} /> : <Check size={14} color={colors.success} />}
      <Text variant="caption" tone="muted">{state === 'pending' ? 'Pending' : 'Synced'}</Text>
    </View>
  );
}
