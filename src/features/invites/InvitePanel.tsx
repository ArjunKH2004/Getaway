import * as Clipboard from 'expo-clipboard';
import { Check, Copy, Share2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import type { Invite } from '../../db/schema';
import { useRowSyncState } from '../../db/sync-state';
import { analytics } from '../../lib/analytics';
import { joinUrl } from '../../lib/env';
import { Button, Card, Text, space, useTheme } from '../../ui';
import { getOrCreateInvite, shareText, type InviteTarget } from './invite';

export function InvitePanel({ target, name, userId }: { target: InviteTarget; name: string; userId: string }) {
  const { colors } = useTheme();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [copied, setCopied] = useState(false);
  const sync = useRowSyncState(invite?.id);

  const { kind, id } = target;
  useEffect(() => {
    void getOrCreateInvite({ kind, id } as InviteTarget, userId).then(setInvite);
  }, [kind, id, userId]);

  if (!invite) return null;
  const link = joinUrl(invite.code!);
  const text = shareText(name, link, target.kind);

  return (
    <View style={{ gap: space.md }}>
      <Card style={{ gap: space.xs }}>
        <Text variant="caption" tone="muted">Invite link</Text>
        <Text variant="bodyStrong" selectable accessibilityLabel={`Invite link ${link}`}>{link}</Text>
        <Text variant="caption" tone="muted">Code: {invite.code}</Text>
        {sync !== 'synced' ? (
          <Text variant="caption" style={{ color: colors.blue }}>
            {sync === 'failed' ? 'This link couldn’t be saved. Try again.' : 'The link starts working once you’re back online.'}
          </Text>
        ) : null}
      </Card>
      <Button
        title="Share to WhatsApp or anywhere"
        icon={Share2}
        onPress={async () => {
          analytics.track('invite_shared', { kind: target.kind });
          await Share.share({ message: text });
        }}
      />
      <Button
        title={copied ? 'Copied' : 'Copy link'}
        icon={copied ? Check : Copy}
        variant="secondary"
        onPress={async () => {
          await Clipboard.setStringAsync(link);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      />
    </View>
  );
}
