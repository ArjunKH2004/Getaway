import { Pressable } from 'react-native';
import { Badge } from './Badge';

export function Chip({ label, active, onPress, role = 'radio' }: { label: string; active: boolean; onPress: () => void; role?: 'radio' | 'checkbox' | 'button' }) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'checkbox' ? { checked: active } : { selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={{ minHeight: 36, justifyContent: 'center' }}
    >
      <Badge label={label} tone={active ? 'accent' : 'outline'} />
    </Pressable>
  );
}
