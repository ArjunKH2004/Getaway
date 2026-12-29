import type { ComponentType, ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** Every list gets one: say what to do next. */
export function EmptyState({ icon: Icon, title, body, action }: { icon?: IconType; title: string; body?: string; action?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xxl, paddingHorizontal: space.xl, gap: space.md }}>
      {Icon ? <Icon size={32} color={colors.textMuted} strokeWidth={1.75} /> : null}
      <Text variant="heading" align="center">
        {title}
      </Text>
      {body ? (
        <Text tone="muted" align="center">
          {body}
        </Text>
      ) : null}
      {action ? <View style={{ alignSelf: 'stretch', marginTop: space.sm }}>{action}</View> : null}
    </View>
  );
}
