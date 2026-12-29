import { useQuery } from '@powersync/react';
import { router } from 'expo-router';
import { CalendarDays, CheckSquare, ChevronRight, Download, Images, Lightbulb, ListPlus, MapPin, Receipt, Sparkles, UserPlus, Wallet } from 'lucide-react-native';
import type { ComponentType } from 'react';
import { Pressable, View } from 'react-native';
import type { PlanItem, Trip } from '../../db/schema';
import { Card, Text, space, useTheme } from '../../ui';
import type { TripStage } from './stage';
import { todayIn } from './stage';

type Icon = ComponentType<{ size?: number; color?: string }>;
interface Action {
  key: string;
  icon: Icon;
  title: string;
  detail?: string;
  href: string;
}

interface Counts {
  ideas: number;
  open_votes: number;
  open_todos: number;
  plan_items: number;
  members: number;
  not_joined: number;
}

/** "Show the next useful action for the trip's current stage, not a dashboard." */
export function WhatsNext({ trip, stage, userId }: { trip: Trip; stage: TripStage; userId: string }) {
  const { colors } = useTheme();
  const base = `/trip/${trip.id}`;
  const { data } = useQuery<Counts>(
    `SELECT
       (SELECT count(*) FROM ideas WHERE trip_id = ?1) AS ideas,
       (SELECT count(*) FROM ideas i WHERE i.trip_id = ?1 AND i.status = 'open'
          AND NOT EXISTS (SELECT 1 FROM plan_items p WHERE p.idea_id = i.id)
          AND NOT EXISTS (SELECT 1 FROM votes v WHERE v.idea_id = i.id AND v.user_id = ?2)) AS open_votes,
       (SELECT count(*) FROM todos WHERE trip_id = ?1 AND done = 0) AS open_todos,
       (SELECT count(*) FROM plan_items WHERE trip_id = ?1) AS plan_items,
       (SELECT count(*) FROM trip_members WHERE trip_id = ?1) AS members,
       (SELECT count(*) FROM group_members gm WHERE gm.group_id = ?3
          AND NOT EXISTS (SELECT 1 FROM trip_members tm WHERE tm.trip_id = ?1 AND tm.user_id = gm.user_id)) AS not_joined`,
    [trip.id, userId, trip.group_id],
  );
  const today = todayIn(trip.timezone ?? undefined);
  const { data: todayItems } = useQuery<PlanItem>(
    `SELECT * FROM plan_items WHERE trip_id = ? AND day = ? ORDER BY CASE WHEN time IS NULL THEN 1 ELSE 0 END, time, sort_key`,
    [trip.id, today],
  );
  const c = data[0];
  if (!c) return null;

  const actions: Action[] = [];
  if (stage === 'planning') {
    actions.push({ key: 'ideas', icon: Lightbulb, title: c.ideas ? 'Add more ideas' : 'Add ideas', detail: c.ideas ? `${c.ideas} so far` : 'Places, food, things to do', href: `${base}/ideas` });
    if (!trip.dates_fixed) actions.push({ key: 'dates', icon: CalendarDays, title: 'Pick dates', detail: 'Dates aren’t fixed yet', href: `${base}/settings` });
    if (c.members < 2 || c.not_joined > 0) actions.push({ key: 'invite', icon: UserPlus, title: 'Invite people', detail: c.not_joined ? `${c.not_joined} from the group not on this trip` : undefined, href: `${base}/invite` });
    if (c.open_votes) actions.push({ key: 'votes', icon: CheckSquare, title: 'Vote on ideas', detail: `${c.open_votes} waiting for you`, href: `${base}/ideas` });
    if (!c.plan_items) actions.push({ key: 'plan', icon: ListPlus, title: 'Build your plan', detail: 'Turn agreed ideas into days', href: `${base}/ideas` });
  } else if (stage === 'upcoming') {
    if (c.open_votes) actions.push({ key: 'votes', icon: CheckSquare, title: 'Open votes', detail: `${c.open_votes} waiting for you`, href: `${base}/ideas` });
    if (c.open_todos) actions.push({ key: 'todos', icon: CheckSquare, title: 'Open to-dos', detail: `${c.open_todos} left`, href: `${base}/todos` });
    actions.push({ key: 'maps', icon: Download, title: 'Download offline maps', detail: 'Before you lose signal', href: `${base}/map` });
    if (c.not_joined) actions.push({ key: 'joined', icon: UserPlus, title: 'Who hasn’t joined', detail: `${c.not_joined} from the group`, href: `${base}/people` });
  } else if (stage === 'active') {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const next = todayItems.find((i) => !i.time || i.time >= hhmm) ?? null;
    if (next) actions.push({ key: 'next', icon: MapPin, title: next.title ?? 'Next up', detail: [next.time, next.place_name].filter(Boolean).join(' · ') || 'Today', href: base });
    actions.push({ key: 'expense', icon: Receipt, title: 'Add an expense', href: `${base}/expenses/new` });
  } else {
    actions.push({ key: 'settle', icon: Wallet, title: 'Settle up', detail: 'See who owes what', href: `${base}/expenses` });
    actions.push({ key: 'memories', icon: Images, title: 'Add memories', href: `${base}/memories` });
    actions.push({ key: 'recap', icon: Sparkles, title: 'See recap', href: `${base}/recap` });
  }

  if (actions.length === 0) return null;
  return (
    <Card padded={false}>
      <View style={{ paddingHorizontal: space.gutter, paddingTop: space.lg, paddingBottom: space.sm }}>
        <Text variant="heading" accessibilityRole="header">What’s next?</Text>
      </View>
      {actions.map((a, i) => (
        <Pressable
          key={a.key}
          accessibilityRole="button"
          accessibilityLabel={`${a.title}${a.detail ? `, ${a.detail}` : ''}`}
          onPress={() => router.push(a.href as never)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.md,
            paddingHorizontal: space.gutter,
            paddingVertical: space.md,
            minHeight: 56,
            borderTopWidth: i === 0 ? 0 : 1,
            borderTopColor: colors.border,
            backgroundColor: pressed ? colors.surfaceAlt : 'transparent',
          })}
        >
          <a.icon size={22} color={colors.text} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Text variant="bodyStrong">{a.title}</Text>
              {i === 0 ? <View accessibilityLabel="Next up" style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.sun }} /> : null}
            </View>
            {a.detail ? <Text variant="caption" tone="muted">{a.detail}</Text> : null}
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </Pressable>
      ))}
    </Card>
  );
}
