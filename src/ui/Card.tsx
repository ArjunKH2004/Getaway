import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from './theme';
import { radius, space } from './tokens';

export interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  tone?: 'surface' | 'sage' | 'blue' | 'accent' | 'sos';
  testID?: string;
}

export function Card({ children, onPress, accessibilityLabel, style, padded = true, tone = 'surface', testID }: CardProps) {
  const { colors } = useTheme();
  const bg = { surface: colors.surface, sage: colors.sageSoft, blue: colors.blueSoft, accent: colors.accentSoft, sos: colors.sosSoft }[tone];
  const base: ViewStyle = {
    backgroundColor: bg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: tone === 'surface' ? colors.border : 'transparent',
    padding: padded ? space.gutter : 0,
    overflow: 'hidden',
  };
  if (!onPress) return <View testID={testID} style={[base, style]}>{children}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [base, { opacity: pressed ? 0.9 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}
