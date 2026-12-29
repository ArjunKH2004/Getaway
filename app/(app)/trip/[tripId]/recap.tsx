import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { Share2 } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { useRecap } from '../../../../src/features/memories/recap';
import { formatDateRange } from '../../../../src/features/trips/format';
import { useTrip } from '../../../../src/features/trips/queries';
import { TripGate } from '../../../../src/features/trips/TripGate';
import { useSignedUrl } from '../../../../src/features/uploads/useSignedUrl';
import { analytics } from '../../../../src/lib/analytics';
import { formatMoney } from '../../../../src/lib/money';
import { Avatar, BackHeader, Button, Checkbox, LogoWordmark, Screen, Text, palette, space } from '../../../../src/ui';

const CARD_W = 300;
const CARD_H = Math.round((CARD_W * 16) / 9);

export default function RecapScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  return (
    <TripGate tripId={tripId} userId={userId}>
      <Recap tripId={tripId} />
    </TripGate>
  );
}

function Recap({ tripId }: { tripId: string }) {
  const { trip } = useTrip(tripId);
  const r = useRecap(tripId);
  const [showSpend, setShowSpend] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const card = useRef<ComponentRef<typeof View>>(null);
  if (!trip) return null;

  const share = async () => {
    setBusy(true);
    setError(null);
    try {
      // Story size (1080×1920) for WhatsApp / Instagram.
      const uri = await captureRef(card as never, { format: 'png', quality: 1, width: 1080, height: 1920, result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile' });
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = uri;
        a.download = `${(trip.name ?? 'getaway').replace(/\W+/g, '-')}-recap.png`;
        a.click();
      } else {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your recap' });
      }
      analytics.track('recap_shared');
    } catch {
      setError('Couldn’t make the image. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<BackHeader title="Recap" />} footer={<Button title={Platform.OS === 'web' ? 'Download recap image' : 'Share recap'} icon={Share2} onPress={share} loading={busy} />}>
      <View style={{ alignItems: 'center' }}>
        <View
          ref={card}
          collapsable={false}
          style={{ width: CARD_W, height: CARD_H, backgroundColor: palette.warmWhite, borderRadius: 16, overflow: 'hidden', padding: 20, gap: 10, borderWidth: 1, borderColor: palette.border }}
        >
          <LogoWordmark height={16} color={palette.ink} />
          <Text variant="caption" style={{ color: palette.muted, marginTop: 8 }}>{formatDateRange(trip)}</Text>
          <Text variant="display" style={{ color: palette.ink, fontSize: 28 }} numberOfLines={2}>{trip.destination_name?.split(',')[0] || trip.name}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
            {r.photos.slice(0, 6).map((p) => <Photo key={p.id} path={p.photo_path!} />)}
          </View>
          {r.places.length || r.activities ? (
            <Text style={{ color: palette.ink }}>
              {r.places.length} {r.places.length === 1 ? 'place' : 'places'} · {r.activities} {r.activities === 1 ? 'activity' : 'activities'}
            </Text>
          ) : null}
          {r.places.length ? <Text variant="caption" style={{ color: palette.muted }} numberOfLines={3}>{r.places.slice(0, 6).join(' · ')}</Text> : null}
          {showSpend && r.totalsByCurrency.length ? (
            <Text variant="caption" style={{ color: palette.ink }}>Spent together: {r.totalsByCurrency.map((t) => formatMoney(t.total, t.currency)).join(' + ')}</Text>
          ) : null}
          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
            {r.members.map((m) => <Avatar key={m.user_id} name={m.display_name} size={28} />)}
          </View>
          <Text variant="caption" style={{ color: palette.orange }}>Go somewhere. Go together.</Text>
        </View>
      </View>
      <Checkbox checked={showSpend} onChange={setShowSpend} label="Show how much we spent" />
      {error ? <Text tone="sos">{error}</Text> : null}
      <Text variant="caption" tone="muted">Only you decide where this image goes. Photos stay private to the trip otherwise.</Text>
      <View style={{ height: space.lg }} />
    </Screen>
  );
}

function Photo({ path }: { path: string }) {
  const url = useSignedUrl('memories', path);
  const size = (CARD_W - 40 - 8) / 3;
  return <View style={{ width: size, height: size, borderRadius: 6, overflow: 'hidden', backgroundColor: palette.paleSage }}>{url ? <Image source={{ uri: url }} style={{ width: size, height: size }} contentFit="cover" /> : null}</View>;
}
