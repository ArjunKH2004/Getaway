import { Image } from 'expo-image';
import { View } from 'react-native';
import { Text } from './Text';
import { useTheme } from './theme';

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return ((parts[0]![0] ?? '') + (parts.length > 1 ? parts.at(-1)![0] ?? '' : '')).toUpperCase();
}

const TONES = ['accentSoft', 'sageSoft', 'blueSoft'] as const;

export function Avatar({ name, uri, size = 40, ring }: { name?: string | null; uri?: string | null; size?: number; ring?: string }) {
  const { colors } = useTheme();
  const tone = TONES[(name ?? '').length % TONES.length]!;
  return (
    <View
      accessible
      accessibilityLabel={name ?? 'Member'}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors[tone],
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: ring ? 2 : 0,
        borderColor: ring,
      }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} contentFit="cover" />
      ) : (
        <Text variant="label" style={{ fontSize: size * 0.38, lineHeight: size * 0.5 }}>
          {initials(name)}
        </Text>
      )}
    </View>
  );
}
