/**
 * Design tokens. Founder references (docs/design) override the generic spec values:
 * - orange and warm white come from the logo (#CB6541, #F7F4F0), see docs/DECISIONS.md.
 * - card radius 12, 1px border, full-width 56pt primary button, Inter type scale from the
 *   Account Home reference screen.
 */
export const palette = {
  ink: '#111111',
  warmWhite: '#F7F4F0',
  surface: '#FFFFFF',
  orange: '#CB6541',
  peach: '#F3D8CA',
  sage: '#7C8B72',
  paleSage: '#E3E8DE',
  dustyBlue: '#667C8A',
  paleBlue: '#DFE7EB',
  border: '#DDD9D1',
  muted: '#706E69',
  sosRed: '#C94A45',
  white: '#FFFFFF',
} as const;

export interface ColorScheme {
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  textOnAccent: string;
  border: string;
  divider: string;
  accent: string; // Getaway Orange: primary CTA and "destination markers" only
  accentSoft: string;
  sage: string;
  sageSoft: string;
  blue: string;
  blueSoft: string;
  sos: string;
  sosSoft: string;
  success: string;
  overlay: string;
}

export const light: ColorScheme = {
  background: palette.warmWhite,
  surface: palette.surface,
  surfaceAlt: '#EFECE6',
  text: palette.ink,
  textMuted: palette.muted,
  textOnAccent: palette.white,
  border: palette.border,
  divider: '#B8B4AC',
  accent: palette.orange,
  accentSoft: palette.peach,
  sage: palette.sage,
  sageSoft: palette.paleSage,
  blue: palette.dustyBlue,
  blueSoft: palette.paleBlue,
  sos: palette.sosRed,
  sosSoft: '#F6DEDC',
  success: '#4F7A4A',
  overlay: 'rgba(17,17,17,0.45)',
};

// Dark mode derived from the same tokens: Ink becomes the background, Warm White the text.
export const dark: ColorScheme = {
  background: palette.ink,
  surface: '#1C1B19',
  surfaceAlt: '#262522',
  text: palette.warmWhite,
  textMuted: '#A9A59E',
  textOnAccent: palette.white,
  border: '#34322E',
  divider: '#4A4842',
  accent: '#D9714A',
  accentSoft: '#3A2A22',
  sage: '#9AA98F',
  sageSoft: '#2A3027',
  blue: '#8EA3B0',
  blueSoft: '#24303A',
  sos: '#E0605A', // stays clearly red on dark
  sosSoft: '#3D2322',
  success: '#7FAF78',
  overlay: 'rgba(0,0,0,0.6)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, gutter: 20 } as const;
export const radius = { sm: 8, card: 12, sheet: 20, pill: 999 } as const;
export const layout = { maxWidth: 480, touch: 44, buttonHeight: 56 } as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** Type scale extracted from the reference screen (≈393pt wide). */
export const type = {
  display: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  title: { fontFamily: fonts.medium, fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  heading: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  subtitle: { fontFamily: fonts.regular, fontSize: 18, lineHeight: 24, letterSpacing: -0.1 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  button: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 22, letterSpacing: -0.2 },
  amount: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
} as const;
export type TypeVariant = keyof typeof type;
