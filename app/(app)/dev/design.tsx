import { Redirect } from 'expo-router';
import { Heart, Inbox, PlusCircle } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import {
  Avatar, BackHeader, Badge, Button, Card, Checkbox, EmptyState, IconButton, LogoMark, LogoWordmark,
  Row, Screen, Sheet, Text, TextField, space, useTheme,
} from '../../../src/ui';

/** Design-system test screen (Milestone 0). Development builds only. */
export default function DesignSystem() {
  const { colors } = useTheme();
  const [sheet, setSheet] = useState(false);
  const [checked, setChecked] = useState(true);
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen header={<BackHeader title="Design system" />}>
      <Row><LogoMark size={56} /><LogoWordmark height={24} /></Row>
      <Text variant="display">Display 30</Text>
      <Text variant="title">Title 26</Text>
      <Text variant="heading">Heading 20</Text>
      <Text variant="subtitle">Subtitle 18</Text>
      <Text>Body 16: short and human.</Text>
      <Text variant="caption" tone="muted">Caption 13, muted</Text>
      <Row style={{ flexWrap: 'wrap' }}>
        {(['background', 'surface', 'accent', 'accentSoft', 'sage', 'sageSoft', 'blue', 'blueSoft', 'sos', 'border', 'textMuted'] as const).map((k) => (
          <View key={k} style={{ alignItems: 'center', gap: 2 }}>
            <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: colors[k], borderWidth: 1, borderColor: colors.border }} />
            <Text variant="caption" style={{ fontSize: 10 }}>{k}</Text>
          </View>
        ))}
      </Row>
      <Button title="Plan a new getaway" icon={PlusCircle} />
      <Button title="Secondary" variant="secondary" />
      <Button title="Ghost" variant="ghost" />
      <Button title="Alert your group" variant="danger" />
      <Button title="Loading" loading />
      <Row>
        <Badge label="Planning" />
        <Badge label="Agreed" tone="sage" />
        <Badge label="Organizer" tone="accent" />
        <Badge label="SOS" tone="sos" />
      </Row>
      <Row>
        <Avatar name="Arjun Menon" />
        <Avatar name="Priya" size={32} />
        <IconButton icon={Heart} accessibilityLabel="Like" filled />
      </Row>
      <Card><Text variant="heading">Card</Text><Text tone="muted">Radius 12, 1px border.</Text></Card>
      <Checkbox checked={checked} onChange={setChecked} label="I’m 18 or older" />
      <TextField label="Text field" placeholder="Placeholder" hint="Hint text" />
      <TextField label="With error" error="That UPI ID doesn’t look right" />
      <EmptyState icon={Inbox} title="Nothing here yet" body="Every list says what to do next." />
      <Button title="Open sheet" variant="secondary" onPress={() => setSheet(true)} />
      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Sheet">
        <Text>Bottom sheet content.</Text>
      </Sheet>
      <View style={{ height: space.xl }} />
    </Screen>
  );
}
