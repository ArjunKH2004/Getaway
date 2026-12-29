import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from './theme';
import { layout, radius, space } from './tokens';

/**
 * Skeletons: grey bones in the shape of the screen that is loading.
 * - One shared fade for every bone on screen (one animation, opacity only, native driver).
 * - Still when the person has asked the OS to reduce motion.
 * - Hidden for the first 150 ms: local SQLite reads finish in a few ms and must not flash bones.
 *   Only real waits (first sync on a new phone, a slow device, an invite lookup) show them.
 */
const pulse = new Animated.Value(1);
let users = 0;
let loop: Animated.CompositeAnimation | null = null;
let reduceMotion = false;
void AccessibilityInfo.isReduceMotionEnabled?.().then((v) => (reduceMotion = v)).catch(() => {});

function startPulse() {
  users += 1;
  if (loop || reduceMotion) return;
  const ease = Easing.inOut(Easing.quad);
  loop = Animated.loop(
    Animated.sequence([
      Animated.timing(pulse, { toValue: 0.55, duration: 800, easing: ease, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1, duration: 800, easing: ease, useNativeDriver: true }),
    ]),
  );
  loop.start();
}

function stopPulse() {
  users -= 1;
  if (users > 0 || !loop) return;
  loop.stop();
  loop = null;
  pulse.setValue(1);
}

export interface BoneProps {
  width?: DimensionValue;
  height?: number;
  round?: boolean;
  r?: number;
  style?: StyleProp<ViewStyle>;
}

/** One grey block. Text bones are a little shorter than the line they stand for. */
export function Bone({ width = '100%', height = 16, round, r = radius.sm, style }: BoneProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        { width, height, borderRadius: round ? height / 2 : r, backgroundColor: colors.skeleton },
        style,
      ]}
    />
  );
}

/**
 * Wraps a skeleton: one "Loading …" label for screen readers (the bones are hidden from them),
 * the shared fade, and the short delay before anything shows.
 */
export function Skeleton({ label, children, delay = 150 }: { label: string; children: ReactNode; delay?: number }) {
  const [shown, setShown] = useState(delay === 0);
  useEffect(() => {
    if (shown) return;
    const t = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(t);
  }, [delay, shown]);
  useEffect(() => {
    if (!shown) return;
    startPulse();
    return stopPulse;
  }, [shown]);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} testID="skeleton">
      <Animated.View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ gap: space.lg, opacity: shown ? pulse : 0 }}
      >
        {children}
      </Animated.View>
    </View>
  );
}

function CardBones({ children, height, style }: { children?: ReactNode; height?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: space.gutter, gap: space.sm, minHeight: height, overflow: 'hidden' },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A trip card: text column on the left, picture on the right (as TripCard). */
export function TripCardBones() {
  return (
    <CardBones height={168} style={{ gap: space.md }}>
      <Bone width="55%" height={168} style={{ position: 'absolute', right: 0, top: 0, borderRadius: 0, opacity: 0.6 }} />
      <Bone width="38%" height={24} />
      <Bone width="40%" height={18} />
      <Bone width="34%" height={18} />
      <Bone width="28%" height={14} />
    </CardBones>
  );
}

/** A list row: optional leading icon, a title and a line of detail. */
export function RowBones({ icon = false, height = 72 }: { icon?: boolean; height?: number }) {
  return (
    <CardBones height={height} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      {icon ? <Bone width={22} height={22} r={6} /> : null}
      <View style={{ flex: 1, gap: space.sm }}>
        <Bone width="62%" height={16} />
        <Bone width="36%" height={12} />
      </View>
    </CardBones>
  );
}

/** Account Home: wordmark and avatar, greeting, the primary button, then trip cards. */
export function HomeSkeleton() {
  return (
    <Skeleton label="Loading your trips">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Bone width={112} height={22} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Bone width={24} height={24} round />
          <Bone width={52} height={52} round />
        </View>
      </View>
      <View style={{ gap: space.md }}>
        <Bone width="72%" height={28} />
        <Bone width="58%" height={16} />
      </View>
      <Bone height={layout.buttonHeight} r={radius.card} />
      <Bone width="44%" height={16} style={{ marginTop: space.sm }} />
      <TripCardBones />
      <TripCardBones />
    </Skeleton>
  );
}

/** Getaway Home: name, stage and dates, people, "What's next?", then the first plan rows. */
export function TripSkeleton() {
  return (
    <Skeleton label="Loading the getaway">
      <View style={{ gap: space.md }}>
        <Bone width="68%" height={28} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Bone width={92} height={28} round />
          <Bone width={112} height={16} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.xs }}>
          {[0, 1, 2, 3].map((i) => <Bone key={i} width={32} height={32} round />)}
        </View>
      </View>
      <CardBones style={{ gap: space.lg }}>
        <Bone width="40%" height={20} />
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Bone width={22} height={22} r={6} />
            <Bone width={i === 0 ? '46%' : '38%'} height={16} />
          </View>
        ))}
      </CardBones>
      <Bone width="24%" height={22} style={{ marginTop: space.sm }} />
      <Bone width="42%" height={18} />
      <RowBones />
      <RowBones />
    </Skeleton>
  );
}

/** A list of cards (ideas, to-dos, expenses, a group's trips) or a photo grid (memories). */
export function ListSkeleton({ label, rows = 4, kind = 'row' }: { label: string; rows?: number; kind?: 'row' | 'icon' | 'trip' | 'grid' }) {
  if (kind === 'grid') {
    return (
      <Skeleton label={label}>
        <Bone width="30%" height={18} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {Array.from({ length: rows * 3 }, (_, i) => (
            <Bone key={i} width="32.4%" height={0} r={radius.sm} style={{ aspectRatio: 1, height: undefined }} />
          ))}
        </View>
      </Skeleton>
    );
  }
  return (
    <Skeleton label={label}>
      {Array.from({ length: rows }, (_, i) => (kind === 'trip' ? <TripCardBones key={i} /> : <RowBones key={i} icon={kind === 'icon'} />))}
    </Skeleton>
  );
}

/** The join link while the invite is looked up: wordmark, "… invited you to", the invite card. */
export function InviteSkeleton() {
  return (
    <Skeleton label="Loading invite">
      <Bone width={112} height={22} />
      <Bone width="52%" height={16} />
      <CardBones style={{ gap: space.md }}>
        <Bone width="58%" height={24} />
        <Bone width="70%" height={18} />
        <Bone width="34%" height={14} />
      </CardBones>
      <Bone height={layout.buttonHeight} r={radius.card} />
    </Skeleton>
  );
}
