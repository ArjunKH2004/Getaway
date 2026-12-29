// Web: offline map packs aren't available in the browser.
import { Card, Text } from '../../ui';
import type { PlanItem, Trip } from '../../db/schema';

export function OfflineMaps(_: { trip: Trip; items: PlanItem[]; passActive: boolean; onNeedPass: () => void }) {
  return (
    <Card tone="blue">
      <Text>Offline maps are in the Getaway app. Your plan and expenses already work offline in the app.</Text>
    </Card>
  );
}
