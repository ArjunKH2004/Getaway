import { router } from 'expo-router';
import { ChevronLeft, UserPlus } from 'lucide-react-native';
import { View } from 'react-native';
import type { Trip } from '../../db/schema';
import { Avatar, Badge, IconButton, Row, Text, space } from '../../ui';
import { formatDateRange, STAGE_LABEL } from './format';
import type { TripMemberRow } from './queries';
import type { TripStage } from './stage';

export function TripHeader({ trip, stage, members }: { trip: Trip; stage: TripStage; members: TripMemberRow[] }) {
  return (
    <View style={{ gap: space.sm, paddingTop: space.xs }}>
      <Row style={{ justifyContent: 'space-between', marginHorizontal: -space.md }}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Back to home" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <IconButton icon={UserPlus} accessibilityLabel="Invite people" onPress={() => router.push(`/trip/${trip.id}/invite`)} />
      </Row>
      <Text variant="display" accessibilityRole="header" numberOfLines={2}>{trip.name}</Text>
      <Row style={{ flexWrap: 'wrap' }} gap={space.sm}>
        <Badge label={STAGE_LABEL[stage]} tone={stage === 'active' ? 'accent' : stage === 'completed' ? 'outline' : 'sage'} />
        <Text tone="muted">{formatDateRange(trip)}</Text>
      </Row>
      <Row gap={-8}>
        {members.slice(0, 7).map((m) => (
          <Avatar key={m.user_id} name={m.display_name} uri={m.avatar_url} size={32} />
        ))}
        {members.length > 7 ? <Text variant="caption" tone="muted" style={{ marginLeft: space.md }}>+{members.length - 7}</Text> : null}
      </Row>
    </View>
  );
}
