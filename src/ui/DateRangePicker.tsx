import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

export interface DateRange {
  start: string | null;
  end: string | null;
}

/** Month calendar: tap start, then end. Dates are local calendar days (YYYY-MM-DD). */
export function DateRangePicker({ value, onChange, minDate }: { value: DateRange; onChange: (r: DateRange) => void; minDate?: string }) {
  const { colors } = useTheme();
  const [month, setMonth] = useState(() => startOfMonth(value.start ? new Date(`${value.start}T00:00:00`) : new Date()));
  const days = useMemo(
    () => eachDayOfInterval({ start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) }),
    [month],
  );

  const tap = (d: string) => {
    if (!value.start || value.end || d < value.start) onChange({ start: d, end: null });
    else onChange({ start: value.start, end: d });
  };

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Previous month" onPress={() => setMonth((m) => addMonths(m, -1))} />
        <Text variant="heading" align="center" style={{ flex: 1 }} accessibilityRole="header">{format(month, 'MMMM yyyy')}</Text>
        <IconButton icon={ChevronRight} accessibilityLabel="Next month" onPress={() => setMonth((m) => addMonths(m, 1))} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={i} variant="caption" tone="muted" align="center" style={{ flex: 1 }}>{d}</Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {days.map((day) => {
          const d = iso(day);
          const inMonth = isSameMonth(day, month);
          const disabled = !!minDate && d < minDate;
          const isStart = d === value.start;
          const isEnd = d === value.end;
          const inRange = !!value.start && !!value.end && d > value.start && d < value.end;
          const selected = isStart || isEnd;
          return (
            <Pressable
              key={d}
              disabled={disabled}
              onPress={() => tap(d)}
              accessibilityRole="button"
              accessibilityLabel={format(day, 'EEEE d MMMM yyyy')}
              accessibilityState={{ selected, disabled }}
              style={{ width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: inRange ? colors.accentSoft : 'transparent' }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selected ? colors.accent : 'transparent',
                }}
              >
                <Text
                  variant="label"
                  style={{ color: selected ? colors.textOnAccent : disabled || !inMonth ? colors.border : colors.text }}
                >
                  {format(day, 'd')}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
