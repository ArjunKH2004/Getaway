import { useLocalSearchParams } from 'expo-router';
import { BackHeader, Screen, Text, space } from '../../src/ui';
import { LEGAL } from '../../src/features/legal/content';

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const page = LEGAL[doc as keyof typeof LEGAL] ?? LEGAL.terms;
  return (
    <Screen header={<BackHeader title={page.title} />}>
      <Text variant="caption" tone="muted">Draft {page.version}. To be reviewed by a lawyer before launch.</Text>
      {page.sections.map((s) => (
        <Text key={s.heading} style={{ marginBottom: space.sm }}>
          <Text variant="bodyStrong">{s.heading}{'\n'}</Text>
          {s.body}
        </Text>
      ))}
    </Screen>
  );
}
