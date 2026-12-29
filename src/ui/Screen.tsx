import type { ReactNode } from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { OfflineBanner } from './OfflineBanner';
import { useTheme } from './theme';
import { layout, space } from './tokens';

export interface ScreenProps extends Omit<ScrollViewProps, 'children'> {
  children: ReactNode;
  /** Pinned at the bottom (thumb zone), e.g. the primary action. */
  footer?: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  header?: ReactNode;
}

/** Phone-width column (centered on web), warm background, offline banner, optional bottom action. */
export function Screen({ children, footer, scroll = true, edges = ['top', 'bottom'], header, contentContainerStyle, ...rest }: ScreenProps) {
  const { colors } = useTheme();
  const column = { width: '100%' as const, maxWidth: layout.maxWidth, alignSelf: 'center' as const };
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.background }}>
      <OfflineBanner />
      {header ? <View style={column}>{header}</View> : null}
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[column, { padding: space.gutter, gap: space.lg, paddingBottom: space.xxl }, contentContainerStyle]}
          {...rest}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[column, { flex: 1 }]}>{children}</View>
      )}
      {footer ? <View style={[column, { paddingHorizontal: space.gutter, paddingTop: space.sm, paddingBottom: space.md, gap: space.sm }]}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: 2, backgroundColor: colors.border, borderRadius: 1, marginVertical: space.sm }} />;
}

export function Row({ children, gap = space.md, style }: { children: ReactNode; gap?: number; style?: object }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}
