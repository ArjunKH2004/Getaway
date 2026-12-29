import { router } from 'expo-router';
import { Bell, ChevronRight, Download, FileText, Mail, Shield, Sparkles, Trash2, User } from 'lucide-react-native';
import type { ComponentType } from 'react';
import { Alert, Linking, Platform, Pressable } from 'react-native';
import { useAuth } from '../../../src/features/auth/AuthProvider';
import { exportMyData } from '../../../src/features/settings/api';
import { env } from '../../../src/lib/env';
import { BackHeader, Button, Card, Screen, Text, space, useTheme } from '../../../src/ui';

type Icon = ComponentType<{ size?: number; color?: string }>;

export default function Settings() {
  const { signOut } = useAuth();
  const { colors } = useTheme();
  const rows: { icon: Icon; title: string; onPress: () => void }[] = [
    { icon: User, title: 'Profile and UPI ID', onPress: () => router.push('/settings/profile') },
    { icon: Bell, title: 'Notifications', onPress: () => router.push('/settings/notifications') },
    { icon: Shield, title: 'Privacy and permissions', onPress: () => router.push('/settings/privacy') },
    { icon: Sparkles, title: 'Getaway Plus and purchases', onPress: () => router.push('/settings/purchases') },
    {
      icon: Download,
      title: 'Download my data',
      onPress: async () => {
        const r = await exportMyData();
        if (r === 'failed') (Platform.OS === 'web' ? window.alert : Alert.alert)('Couldn’t prepare your data. Check your connection.');
      },
    },
    { icon: FileText, title: 'Terms', onPress: () => router.push('/legal/terms') },
    { icon: FileText, title: 'Privacy Policy', onPress: () => router.push('/legal/privacy') },
    { icon: Mail, title: 'Grievance officer', onPress: () => Linking.openURL(`mailto:${env.grievanceEmail}?subject=Getaway%20grievance`) },
    { icon: Trash2, title: 'Delete my account', onPress: () => router.push('/settings/delete') },
  ];
  return (
    <Screen header={<BackHeader title="Settings" />}>
      <Card padded={false}>
        {rows.map((r, i) => (
          <Pressable
            key={r.title}
            accessibilityRole="button"
            onPress={r.onPress}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.gutter, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' })}
          >
            <r.icon size={20} color={r.title.startsWith('Delete') ? colors.sos : colors.text} />
            <Text variant="bodyStrong" style={{ flex: 1, color: r.title.startsWith('Delete') ? colors.sos : colors.text }}>{r.title}</Text>
            <ChevronRight size={18} color={colors.textMuted} />
          </Pressable>
        ))}
      </Card>
      <Text variant="caption" tone="muted">Grievance contact: {env.grievanceEmail}. We reply within 90 days and aim for 7.</Text>
      <Button title="Sign out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}
