import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { analytics } from '../../lib/analytics';
import type { PassFeature } from './entitlements';
import { PaywallSheet } from './PaywallSheet';
import { buyTripPass, getPassPrice, purchasesAvailable } from './purchase';

const say = (m: string) => (Platform.OS === 'web' ? window.alert(m) : Alert.alert(m));

/** Opens the Trip Pass paywall for a feature; one person pays, the whole trip unlocks (via the server). */
export function usePaywall(tripId: string, userId: string) {
  const [feature, setFeature] = useState<PassFeature | null>(null);
  const [price, setPrice] = useState<{ label: string; paise: number | null } | null>(null);
  const [buying, setBuying] = useState(false);

  const open = useCallback((f: PassFeature) => {
    setFeature(f);
    analytics.track('paywall_viewed', { feature: f });
    void getPassPrice().then(setPrice).catch(() => setPrice(null));
  }, []);

  const buy = async () => {
    setBuying(true);
    const r = await buyTripPass(tripId, userId);
    setBuying(false);
    if (r === 'purchased') {
      setFeature(null);
      say('Trip Pass bought. It unlocks for everyone on this trip in a few seconds.');
    } else if (r === 'failed') say('The payment didn’t go through. You haven’t been charged twice; try again.');
    else if (r === 'unavailable') say('Purchases aren’t available right now.');
  };

  const addAsExpense = () => {
    setFeature(null);
    router.push({ pathname: '/trip/[tripId]/expenses/new', params: { tripId, description: 'Trip Pass', amount: price?.paise ? String(price.paise / 100) : '' } });
  };

  const sheet = feature ? (
    <PaywallSheet
      feature={feature}
      priceLabel={price?.label ?? null}
      onBuy={purchasesAvailable() ? buy : undefined}
      buying={buying}
      onAddAsExpense={addAsExpense}
      onClose={() => setFeature(null)}
    />
  ) : null;

  return { open, sheet };
}
