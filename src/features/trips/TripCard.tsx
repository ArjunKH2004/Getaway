import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Card, Text, fonts, useTheme, type ColorScheme, space } from '../../ui';
import { formatDateRange, tripMeta } from './format';
import type { TripDates } from './stage';

export interface TripCardProps {
  trip: TripDates & { id: string; name: string | null; destination_name: string | null; cover_photo_url: string | null };
  groupName?: string | null;
  memberCount: number;
  onPress: () => void;
}

/**
 * Reference: docs/design/screen-account-home.webp.
 * Text column on the left; destination photo on the right ~45% fading into the card.
 */
export function TripCard({ trip, groupName, memberCount, onPress }: TripCardProps) {
  const { colors } = useTheme();
  const title = trip.destination_name?.split(',')[0] || trip.name;
  const meta = tripMeta(trip, memberCount);
  const dates = formatDateRange(trip);
  return (
    <Card
      padded={false}
      onPress={onPress}
      accessibilityLabel={`${title}${groupName ? `, ${groupName}` : ''}, ${dates}, ${meta}`}
      style={{ minHeight: 168 }}
    >
      <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '55%' }}>
        {trip.cover_photo_url ? (
          <Image source={{ uri: trip.cover_photo_url }} style={{ flex: 1 }} contentFit="cover" transition={200} />
        ) : (
          <RidgeArt seed={trip.id} colors={colors} />
        )}
        <LinearGradient
          colors={[colors.surface, `${colors.surface}00`]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 0.55, y: 0.5 }}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
        />
      </View>
      <View style={{ padding: space.gutter, gap: space.sm, maxWidth: '74%' }}>
        <Text variant="title" numberOfLines={1}>{title}</Text>
        {groupName ? <Text variant="subtitle" numberOfLines={1} style={{ fontSize: 18, lineHeight: 24 }}>{groupName}</Text> : null}
        <Text variant="subtitle" numberOfLines={1}>{dates}</Text>
        <Text variant="label" style={{ fontFamily: fonts.regular }} numberOfLines={1}>{meta}</Text>
      </View>
    </Card>
  );
}

/** No cover photo yet: two ridgelines and the logo's sun, tinted per trip so cards tell apart. */
function RidgeArt({ seed, colors }: { seed: string; colors: ColorScheme }) {
  const tints = [
    { sky: colors.sageSoft, far: colors.sage, near: colors.sage },
    { sky: colors.accentSoft, far: colors.accent, near: colors.accent },
    { sky: colors.blueSoft, far: colors.blue, near: colors.blue },
  ];
  const t = tints[(seed.charCodeAt(0) + seed.charCodeAt(seed.length - 1)) % tints.length]!;
  return (
    <View style={{ flex: 1, backgroundColor: t.sky }}>
      <Svg width="100%" height="100%" viewBox="0 0 200 168" preserveAspectRatio="xMaxYMax slice">
        <Path d="M0 148 L58 94 Q66 87 74 94 L102 118 L130 92 Q138 85 146 92 L200 140 L200 168 L0 168 Z" fill={t.far} opacity={0.35} />
        <Path d="M30 168 L80 122 Q88 115 96 122 L146 168 Z" fill={t.near} opacity={0.7} />
        <Circle cx={140} cy={56} r={9} fill={colors.sun} />
      </Svg>
    </View>
  );
}
