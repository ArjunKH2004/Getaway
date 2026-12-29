import { router } from 'expo-router';
import { Radio } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { Text, space, useTheme } from '../../ui';
import { stopSharing } from './share';
import { useMyActiveShare } from './useLiveMembers';

/** Persistent "You're sharing your location · Stop" bar across the app while sharing. */
export function SharingBar() {
  const { userId } = useAuth();
  const { colors } = useTheme();
  const share = useMyActiveShare(userId ?? '');
  if (!userId || !share) return null;
  return (
    <View
      accessibilityRole="alert"
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.accent, paddingHorizontal: space.gutter, minHeight: 40 }}
    >
      <Radio size={16} color={colors.textOnAccent} />
      <Pressable accessibilityRole="button" onPress={() => router.push(`/trip/${share.trip_id}/map`)} style={{ flex: 1, paddingVertical: space.sm }}>
        <Text variant="label" tone="onAccent" numberOfLines={1}>You’re sharing your location{share.trip_name ? ` · ${share.trip_name}` : ''}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Stop sharing location" onPress={() => stopSharing(userId)} hitSlop={10} style={{ paddingVertical: space.sm, paddingLeft: space.md }}>
        <Text variant="label" tone="onAccent" style={{ textDecorationLine: 'underline' }}>Stop</Text>
      </Pressable>
    </View>
  );
}
