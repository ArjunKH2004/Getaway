import type { ComponentType } from 'react';
import { Pressable, type PressableProps } from 'react-native';
import { useTheme } from './theme';
import { layout, radius } from './tokens';

type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export interface IconButtonProps extends Omit<PressableProps, 'children'> {
  icon: IconType;
  /** Required: icon buttons must have a screen-reader label. */
  accessibilityLabel: string;
  color?: string;
  size?: number;
  filled?: boolean;
}

export function IconButton({ icon: Icon, color, size = 22, filled, style, ...rest }: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      style={(state) => [
        {
          width: layout.touch,
          height: layout.touch,
          borderRadius: radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: filled ? colors.surface : 'transparent',
          borderWidth: filled ? 1 : 0,
          borderColor: colors.border,
          opacity: state.pressed ? 0.6 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
    >
      <Icon size={size} color={color ?? colors.text} strokeWidth={2} />
    </Pressable>
  );
}
