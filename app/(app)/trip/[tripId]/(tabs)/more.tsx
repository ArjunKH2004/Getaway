import { router, useLocalSearchParams } from 'expo-router';
import { CheckSquare, ChevronRight, Images, Lightbulb, Receipt, Settings, Sparkles, UserPlus, Users } from 'lucide-react-native';
import type { ComponentType } from 'react';
import { Pressable, View } from 'react-native';
import { useUserId } from '../../../../../src/features/auth/AuthProvider';
import { useTrip } from '../../../../../src/features/trips/queries';
import { TripGate } from '../../../../../src/features/trips/TripGate';
import { Card, Screen, Text, space, useTheme } from '../../../../../src/ui';

type Icon = ComponentType<{ size?: number; color?: string }>;

export default function MoreTab() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  const { trip } = useTrip(tripId);
  const { colors } = useTheme();
  const base = `/trip/${tripId}`;
  const items: { icon: Icon; title: string; href: string }[] = [
    { icon: Lightbulb, title: 'Ideas and votes', href: `${base}/ideas` },
    { icon: CheckSquare, title: 'To-dos', href: `${base}/todos` },
    { icon: Receipt, title: 'Expenses and settle up', href: `${base}/expenses` },
    { icon: Images, title: 'Memories', href: `${base}/memories` },
    { icon: Sparkles, title: 'Recap', href: `${base}/recap` },
    { icon: Users, title: 'People', href: `${base}/people` },
    { icon: UserPlus, title: 'Invite people', href: `${base}/invite` },
    { icon: Settings, title: 'Trip settings', href: `${base}/settings` },
  ];
  return (
    <TripGate tripId={tripId} userId={userId}>
      <Screen edges={['top']}>
        <Text variant="display" accessibilityRole="header">{trip?.name ?? 'More'}</Text>
        <Card padded={false}>
          {items.map((it, i) => (
            <Pressable
              key={it.href}
              accessibilityRole="button"
              onPress={() => router.push(it.href as never)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                minHeight: 56,
                paddingHorizontal: space.gutter,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: colors.border,
                backgroundColor: pressed ? colors.surfaceAlt : 'transparent',
              })}
            >
              <it.icon size={22} color={colors.text} />
              <Text variant="bodyStrong" style={{ flex: 1 }}>{it.title}</Text>
              <ChevronRight size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>
        <View style={{ height: space.lg }} />
      </Screen>
    </TripGate>
  );
}
