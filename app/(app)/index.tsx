import { useQuery } from '@powersync/react';
import { router } from 'expo-router';
import { PlusCircle, Settings, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useUserId } from '../../src/features/auth/AuthProvider';
import { useMyGroups, useMyTrips, useProfile } from '../../src/features/groups/queries';
import { greeting } from '../../src/features/trips/format';
import { tripStage } from '../../src/features/trips/stage';
import { TripCard } from '../../src/features/trips/TripCard';
import { Avatar, Button, Card, Divider, EmptyState, HomeSkeleton, LogoWordmark, Row, Screen, Sheet, Text, space, useTheme } from '../../src/ui';

export default function AccountHome() {
  const userId = useUserId();
  const { colors } = useTheme();
  const { data: profile } = useProfile(userId);
  const { data: trips, isLoading } = useMyTrips(userId);
  const { data: groups } = useMyGroups(userId);
  const [chooseGroup, setChooseGroup] = useState(false);
  const me = profile[0];

  const { present, past, joinable } = useMemo(() => {
    const mine = trips.filter((t) => t.is_member);
    return {
      present: mine.filter((t) => tripStage(t) !== 'completed'),
      past: mine.filter((t) => tripStage(t) === 'completed'),
      joinable: trips.filter((t) => !t.is_member && tripStage(t) !== 'completed'),
    };
  }, [trips]);

  const planNew = () => {
    if (groups.length === 0) router.push('/onboarding');
    else if (groups.length === 1) router.push(`/group/${groups[0]!.id}/new-trip`);
    else setChooseGroup(true);
  };

  if (isLoading) {
    return (
      <Screen>
        <HomeSkeleton />
      </Screen>
    );
  }

  if (trips.length === 0 && groups.length === 0) {
    return (
      <Screen>
        <Header name={me?.display_name} avatar={me?.avatar_url} />
        <EmptyState
          icon={Users}
          title="Who do you travel with?"
          body="Start a travel group for the people you go away with, or join one with a link from a friend."
          action={<Button title="Get started" onPress={() => router.push('/onboarding')} />}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header name={me?.display_name} avatar={me?.avatar_url} />
      <Text variant="subtitle">Here are your present getaways</Text>
      {present.length === 0 ? (
        <Card tone="sage">
          <Text variant="bodyStrong">No getaways planned yet</Text>
          <Text tone="muted">Pick a place with your group and start collecting ideas.</Text>
        </Card>
      ) : (
        present.map((t) => (
          <TripCard key={t.id} trip={t} groupName={t.group_name} memberCount={t.member_count} onPress={() => router.push(`/trip/${t.id}`)} />
        ))
      )}
      <Button title="Plan a new getaway" icon={PlusCircle} onPress={planNew} />

      {joinable.length > 0 ? (
        <>
          <Divider />
          <Text variant="subtitle">Getaways in your groups</Text>
          {joinable.map((t) => (
            <TripCard key={t.id} trip={t} groupName={t.group_name} memberCount={t.member_count} onPress={() => router.push(`/trip/${t.id}`)} />
          ))}
        </>
      ) : null}

      <Divider />
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="subtitle">Your travel groups</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/onboarding')} hitSlop={12}>
          <Text tone="accent" variant="label">New group</Text>
        </Pressable>
      </Row>
      {groups.map((g) => (
        <Card key={g.id} onPress={() => router.push(`/group/${g.id}`)} accessibilityLabel={`${g.name}, ${g.member_count} members`}>
          <Text variant="heading">{g.name}</Text>
          <Text tone="muted">
            {g.member_count} {g.member_count === 1 ? 'member' : 'members'} · {g.trip_count} {g.trip_count === 1 ? 'getaway' : 'getaways'}
          </Text>
        </Card>
      ))}

      <ArchivedTrips userId={userId} />

      {past.length > 0 ? (
        <>
          <Divider />
          <Text variant="subtitle">Past getaways</Text>
          {past.map((t) => (
            <TripCard key={t.id} trip={t} groupName={t.group_name} memberCount={t.member_count} onPress={() => router.push(`/trip/${t.id}`)} />
          ))}
        </>
      ) : null}

      <Sheet visible={chooseGroup} onClose={() => setChooseGroup(false)} title="Which group is going?">
        {groups.map((g) => (
          <Button
            key={g.id}
            title={g.name ?? ''}
            variant="secondary"
            onPress={() => {
              setChooseGroup(false);
              router.push(`/group/${g.id}/new-trip`);
            }}
          />
        ))}
      </Sheet>
      <View style={{ height: space.lg }} />
      <Text variant="caption" tone="muted" align="center" style={{ color: colors.textMuted }}>
        Getaway · Go somewhere. Go together.
      </Text>
    </Screen>
  );
}

function ArchivedTrips({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const { data } = useQuery<{ id: string; name: string | null }>(
    `SELECT t.id, t.name FROM trips t JOIN trip_members m ON m.trip_id = t.id AND m.user_id = ? WHERE t.archived_at IS NOT NULL ORDER BY t.start_date DESC`,
    [userId],
  );
  if (!data.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} hitSlop={8}>
        <Text tone="muted" variant="label">{open ? 'Hide' : 'Show'} archived getaways ({data.length})</Text>
      </Pressable>
      {open ? data.map((t) => <Button key={t.id} title={t.name ?? 'Getaway'} variant="secondary" onPress={() => router.push(`/trip/${t.id}`)} />) : null}
    </View>
  );
}

function Header({ name, avatar }: { name?: string | null; avatar?: string | null }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <LogoWordmark height={22} />
        <Row gap={space.xs}>
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} hitSlop={8} style={{ padding: 10 }}>
            <Settings size={22} color={colors.textMuted} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => router.push('/settings/profile')} hitSlop={8}>
            <Avatar name={name} uri={avatar} size={52} />
          </Pressable>
        </Row>
      </Row>
      <Text variant="display" accessibilityRole="header">{greeting(name)}</Text>
    </View>
  );
}
