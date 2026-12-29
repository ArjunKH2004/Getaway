import { Check } from 'lucide-react-native';
import { View } from 'react-native';
import { Button, Card, Row, Sheet, Text, space, useTheme } from '../../ui';
import type { PassFeature } from './entitlements';

const FEATURE_LINE: Record<PassFeature, string> = {
  optimize: 'Optimize my day finds the quickest order for your stops.',
  offline_full: 'Download maps for the whole trip area, not just around your stay.',
  unlimited_photos: 'Add unlimited photos at full resolution.',
  recap_video: 'Get your recap as a short video.',
  export: 'Export expenses and the plan as a PDF or spreadsheet.',
  members_30: 'Bring up to 30 people on this trip.',
};

export const PASS_BENEFITS = [
  'Offline maps for the whole trip area',
  'Optimize my day',
  'Unlimited photos at full resolution',
  'Recap video',
  'PDF and expense export',
  'Up to 30 people',
];

/**
 * "Unlock for everyone on this trip". One person pays for the whole group; they can add the
 * Trip Pass as a shared expense. Purchase wiring lives in Milestone 8 (RevenueCat / Razorpay).
 */
export function PaywallSheet({
  feature,
  priceLabel,
  onBuy,
  onAddAsExpense,
  buying,
  onClose,
}: {
  feature: PassFeature;
  priceLabel: string | null;
  onBuy?: () => void;
  onAddAsExpense?: () => void;
  buying?: boolean;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Sheet visible onClose={onClose} title="Trip Pass">
      <Text variant="heading">Unlock for everyone on this trip{priceLabel ? `: ${priceLabel}` : ''}</Text>
      <Text tone="muted">{FEATURE_LINE[feature]}</Text>
      <Card style={{ gap: space.sm }}>
        {PASS_BENEFITS.map((b) => (
          <Row key={b}>
            <Check size={18} color={colors.sage} />
            <Text style={{ flex: 1 }}>{b}</Text>
          </Row>
        ))}
      </Card>
      <Text variant="caption" tone="muted">
        One person pays and it unlocks for the whole group. Live location and SOS are always free.
      </Text>
      <View style={{ gap: space.sm }}>
        {onBuy ? <Button title={priceLabel ? `Get Trip Pass · ${priceLabel}` : 'Get Trip Pass'} onPress={onBuy} loading={buying} /> : <Text tone="muted">Purchases aren’t available on this device yet.</Text>}
        {onAddAsExpense ? <Button title="Add Trip Pass as a shared expense" variant="secondary" onPress={onAddAsExpense} /> : null}
        <Button title="Not now" variant="ghost" onPress={onClose} />
      </View>
    </Sheet>
  );
}
