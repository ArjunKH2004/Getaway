import type { ComponentRef, Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { Text } from './Text';
import { useTheme } from './theme';
import { fonts, layout, radius, space } from './tokens';

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function TextField({ label, error, hint, style, multiline, ref, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={colors.textMuted}
        maxFontSizeMultiplier={1.6}
        multiline={multiline}
        style={[
          {
            minHeight: multiline ? 96 : layout.buttonHeight - 4,
            borderWidth: 1,
            borderColor: error ? colors.sos : colors.border,
            borderRadius: radius.card,
            backgroundColor: colors.surface,
            paddingHorizontal: space.lg,
            paddingVertical: multiline ? space.md : 0,
            fontFamily: fonts.regular,
            fontSize: 17,
            color: colors.text,
            textAlignVertical: multiline ? 'top' : 'center',
          },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text variant="caption" tone="sos" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
