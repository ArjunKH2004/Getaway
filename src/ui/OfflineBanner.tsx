import NetInfo from '@react-native-community/netinfo';
import { WifiOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSyncState } from '../db/sync-state';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

export function useIsOnline(): boolean {
  const web = Platform.OS === 'web' && typeof window !== 'undefined';
  const [online, setOnline] = useState(() => (web ? navigator.onLine : true));
  useEffect(() => {
    if (!web) return NetInfo.addEventListener((s) => setOnline(s.isConnected !== false && s.isInternetReachable !== false));
    // Browsers report connectivity directly (NetInfo's cached web state can lag behind).
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, [web]);
  return online;
}

export function OfflineBanner() {
  const online = useIsOnline();
  const { pendingCount } = useSyncState();
  const { colors } = useTheme();
  if (online) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        backgroundColor: colors.blueSoft,
        paddingHorizontal: space.gutter,
        paddingVertical: space.sm,
      }}
    >
      <WifiOff size={16} color={colors.text} />
      <Text variant="caption" style={{ flex: 1 }}>
        You’re offline. Changes will sync when you’re back.{pendingCount > 0 ? ` ${pendingCount} waiting.` : ''}
      </Text>
    </View>
  );
}
