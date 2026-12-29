import { MapPin, Search } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text, TextField, space, useIsOnline, useTheme } from '../../ui';
import { autocomplete, newSessionToken, placeDetails, type Place, type PlaceSuggestion } from './api';

export interface PlaceSearchProps {
  label: string;
  placeholder?: string;
  onSelect: (place: Place) => void;
  bias?: { lat: number; lng: number } | null;
  initialText?: string;
}

/** Debounced Google Places search through the edge function; works as free text when offline. */
export function PlaceSearch({ label, placeholder, onSelect, bias, initialText = '' }: PlaceSearchProps) {
  const { colors } = useTheme();
  const online = useIsOnline();
  const [text, setText] = useState(initialText);
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = useRef(newSessionToken());
  const lastQuery = useRef('');

  useEffect(() => {
    const q = text.trim();
    if (!online || q.length < 2) return;
    const t = setTimeout(() => {
      lastQuery.current = q;
      setBusy(true);
      autocomplete(q, session.current, bias ?? undefined)
        .then((r) => {
          if (lastQuery.current === q) {
            setResults(r);
            setError(null);
          }
        })
        .catch(() => setError('Place search isn’t working right now. You can type the name instead.'))
        .finally(() => setBusy(false));
    }, 300);
    return () => clearTimeout(t);
  }, [text, online, bias]);

  const pick = async (s: PlaceSuggestion) => {
    setBusy(true);
    try {
      const p = await placeDetails(s.placeId, session.current);
      session.current = newSessionToken(); // session ends with a details call
      setText(p.name);
      setResults([]);
      onSelect(p);
    } catch {
      onSelect({ placeId: s.placeId, name: s.primary, address: s.secondary, lat: null, lng: null, photoUrl: null });
      setResults([]);
    } finally {
      setBusy(false);
    }
  };

  const submitTyped = () => {
    const name = text.trim();
    if (name) onSelect({ placeId: null, name, address: '', lat: null, lng: null, photoUrl: null });
    setResults([]);
  };

  return (
    <View style={{ gap: space.sm }}>
      <TextField
        label={label}
        placeholder={placeholder}
        value={text}
        onChangeText={(t) => {
          setText(t);
          if (t.trim().length < 2) setResults([]);
        }}
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={() => (results[0] ? pick(results[0]) : submitTyped())}
        hint={!online ? 'You’re offline. Type the name; you can pick the exact place later.' : undefined}
      />
      {busy ? <ActivityIndicator color={colors.accent} accessibilityLabel="Searching" /> : null}
      {error ? <Text variant="caption" tone="muted">{error}</Text> : null}
      {results.map((r) => (
        <Pressable
          key={r.placeId}
          accessibilityRole="button"
          accessibilityLabel={`${r.primary}, ${r.secondary}`}
          onPress={() => pick(r)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            gap: space.md,
            alignItems: 'center',
            paddingVertical: space.md,
            paddingHorizontal: space.sm,
            borderRadius: 10,
            backgroundColor: pressed ? colors.surfaceAlt : 'transparent',
          })}
        >
          <MapPin size={20} color={colors.textMuted} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong" numberOfLines={1}>{r.primary}</Text>
            {r.secondary ? <Text variant="caption" tone="muted" numberOfLines={1}>{r.secondary}</Text> : null}
          </View>
        </Pressable>
      ))}
      {text.trim().length >= 2 && !busy && (results.length === 0 || !online) ? (
        <Pressable accessibilityRole="button" onPress={submitTyped} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', paddingVertical: space.sm }}>
          <Search size={18} color={colors.accent} />
          <Text tone="accent" variant="label">Use “{text.trim()}”</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
