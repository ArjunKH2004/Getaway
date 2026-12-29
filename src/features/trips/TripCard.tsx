import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';
import { Card, LogoMark, Text, fonts, space, useTheme } from '../../ui';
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
          <View style={{ flex: 1, backgroundColor: colors.sageSoft, alignItems: 'flex-end', justifyContent: 'center', paddingRight: space.xl }}>
            <View style={{ opacity: 0.35 }}>
              <LogoMark size={88} color={colors.sage} />
            </View>
          </View>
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
