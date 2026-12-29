import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { PurchasesPackage } from 'react-native-purchases';
import { useUserId } from '../../../src/features/auth/AuthProvider';
import { useProfile } from '../../../src/features/groups/queries';
import { PASS_BENEFITS } from '../../../src/features/pass/PaywallSheet';
import { buyPlus, getPlusPackages, manageSubscriptions, purchasesAvailable, restorePurchases } from '../../../src/features/pass/purchase';
import { BackHeader, Button, Card, Screen, Text, space } from '../../../src/ui';

export default function Purchases() {
  const userId = useUserId();
  const { data } = useProfile(userId);
  const plus = !!data[0]?.plus_active;
  const [pkgs, setPkgs] = useState<PurchasesPackage[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    void getPlusPackages().then((p) => setPkgs(p as PurchasesPackage[]));
  }, []);
  return (
    <Screen header={<BackHeader title="Getaway Plus" />}>
      <Card style={{ gap: space.sm }}>
        <Text variant="heading">{plus ? 'You have Getaway Plus' : 'Getaway Plus'}</Text>
        <Text tone="muted">Trip Pass benefits on every trip you’re on:</Text>
        {PASS_BENEFITS.map((b) => <Text key={b}>• {b}</Text>)}
        <Text variant="caption" tone="muted">Live location and SOS are always free.</Text>
      </Card>
      {!plus && pkgs.length ? pkgs.map((p) => (
        <Button key={p.identifier} title={`${p.product.title || 'Plus'} · ${p.product.priceString}`} onPress={async () => setMsg((await buyPlus(p as never)) === 'purchased' ? 'Thanks! Plus turns on in a few seconds.' : null)} />
      )) : null}
      {!plus && !pkgs.length ? <Text tone="muted">{Platform.OS === 'web' ? 'Plus is available in the Getaway app.' : 'Plus isn’t available on this device yet.'}</Text> : null}
      {msg ? <Text>{msg}</Text> : null}
      {Platform.OS !== 'web' && purchasesAvailable() ? (
        <>
          <Button title="Restore purchases" variant="secondary" onPress={async () => { await restorePurchases(); setMsg('Purchases restored.'); }} />
          {plus ? <Button title="Manage subscription" variant="ghost" onPress={manageSubscriptions} /> : null}
        </>
      ) : null}
    </Screen>
  );
}
