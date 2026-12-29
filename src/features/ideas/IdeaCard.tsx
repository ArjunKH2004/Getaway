import { ExternalLink, MapPin, MoreHorizontal, ThumbsDown, ThumbsUp } from 'lucide-react-native';
import { Linking, Pressable, View } from 'react-native';
import { formatDistanceToNowStrict, isPast } from 'date-fns';
import { Badge, Button, Card, IconButton, Row, SyncStatus, Text, space, useTheme } from '../../ui';
import { formatDay } from '../trips/format';
import type { IdeaRow } from '../trips/queries';
import { ideaStatus, votesNeeded } from './agreement';
import { castVote } from './api';

const TYPE_LABEL: Record<string, string> = { place: 'Place', restaurant: 'Food', activity: 'Activity', link: 'Link', text: 'Idea' };

export function IdeaCard({
  idea,
  userId,
  memberCount,
  onAddToPlan,
  onMore,
}: {
  idea: IdeaRow;
  userId: string;
  memberCount: number;
  onAddToPlan: () => void;
  onMore: () => void;
}) {
  const { colors } = useTheme();
  const status = ideaStatus({
    status: idea.status,
    approved_by: idea.approved_by,
    tally: { yes: idea.yes, no: idea.no },
    memberCount,
    inPlan: !!idea.plan_item_id,
  });
  const deadline = idea.vote_deadline ? new Date(idea.vote_deadline) : null;
  const closed = deadline ? isPast(deadline) : false;
  const need = votesNeeded({ yes: idea.yes, no: idea.no }, memberCount);

  return (
    <Card testID={`idea:${idea.title}`} style={{ gap: space.md, opacity: status === 'rejected' ? 0.6 : 1 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: space.xs }}>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            <Badge label={TYPE_LABEL[idea.type ?? 'text'] ?? 'Idea'} tone="outline" />
            {status === 'agreed' ? <Badge label={idea.approved_by ? 'Agreed · organizer' : 'Agreed'} tone="sage" /> : null}
            {status === 'planned' ? <Badge label={idea.plan_day ? `In plan · ${formatDay(idea.plan_day, 'EEE d')}` : 'In plan'} tone="blue" /> : null}
            {status === 'rejected' ? <Badge label="Not doing" tone="outline" /> : null}
          </Row>
          <Text variant="heading">{idea.title}</Text>
          {idea.place_name ? (
            <Row gap={4}><MapPin size={14} color={colors.textMuted} /><Text variant="caption" tone="muted">{idea.place_name}</Text></Row>
          ) : null}
          {idea.url ? (
            <Pressable accessibilityRole="link" onPress={() => Linking.openURL(idea.url!)} hitSlop={8}>
              <Row gap={4}><ExternalLink size={14} color={colors.accent} /><Text variant="caption" tone="accent" numberOfLines={1}>{idea.url.replace(/^https?:\/\//, '')}</Text></Row>
            </Pressable>
          ) : null}
          {idea.notes ? <Text tone="muted">{idea.notes}</Text> : null}
        </View>
        <IconButton icon={MoreHorizontal} accessibilityLabel={`More options for ${idea.title}`} onPress={onMore} />
      </Row>

      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={space.sm}>
          <VoteButton icon={ThumbsUp} count={idea.yes} active={idea.my_vote === 1} label="Yes" onPress={() => castVote(idea, userId, 1, idea.my_vote)} />
          <VoteButton icon={ThumbsDown} count={idea.no} active={idea.my_vote === -1} label="No" onPress={() => castVote(idea, userId, -1, idea.my_vote)} />
        </Row>
        <SyncStatus id={idea.id} />
      </Row>
      {idea.yes_names || idea.no_names ? (
        <Text variant="caption" tone="muted">
          {idea.yes_names ? `Yes: ${idea.yes_names}` : ''}
          {idea.yes_names && idea.no_names ? '  ·  ' : ''}
          {idea.no_names ? `No: ${idea.no_names}` : ''}
        </Text>
      ) : null}
      {status === 'open' ? (
        <Text variant="caption" tone="muted">
          {need > 0 ? `${need} more yes ${need === 1 ? 'vote' : 'votes'} to agree` : ''}
          {deadline ? `${need > 0 ? ' · ' : ''}${closed ? 'Voting closed' : `Closes in ${formatDistanceToNowStrict(deadline)}`}` : ''}
        </Text>
      ) : null}
      {status === 'agreed' ? <Button title="Add to plan" size="small" onPress={onAddToPlan} /> : null}
    </Card>
  );
}

function VoteButton({ icon: Icon, count, active, label, onPress }: { icon: typeof ThumbsUp; count: number; active: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label}, ${count} ${count === 1 ? 'vote' : 'votes'}${active ? ', your vote' : ''}`}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        minHeight: 44,
        minWidth: 64,
        paddingHorizontal: space.md,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? colors.accent : colors.border,
        backgroundColor: active ? colors.accentSoft : colors.surface,
      }}
    >
      <Icon size={18} color={active ? colors.accent : colors.text} />
      <Text variant="label">{count}</Text>
    </Pressable>
  );
}
