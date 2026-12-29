import { View } from 'react-native';
import { Text } from './Text';
import { useTheme } from './theme';
import { fonts, radius, space } from './tokens';

export type BadgeTone = 'neutral' | 'accent' | 'sage' | 'blue' | 'sos' | 'outline';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const { colors } = useTheme();
  const map = {
    neutral: [colors.surfaceAlt, colors.text],
    accent: [colors.accentSoft, colors.text],
    sage: [colors.sageSoft, colors.text],
    blue: [colors.blueSoft, colors.text],
    sos: [colors.sosSoft, colors.sos],
    outline: ['transparent', colors.textMuted],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View
      style={{
        backgroundColor: bg,
        borderRadius: radius.pill,
        paddingHorizontal: space.md,
        paddingVertical: 3,
        alignSelf: 'flex-start',
        borderWidth: tone === 'outline' ? 1 : 0,
        borderColor: colors.border,
      }}
    >
      <Text variant="caption" style={{ color: fg, fontFamily: fonts.medium }}>
        {label}
      </Text>
    </View>
  );
}
