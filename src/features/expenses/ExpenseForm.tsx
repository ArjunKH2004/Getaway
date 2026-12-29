import { format } from 'date-fns';
import { Camera, Image as ImageIcon, Minus, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { formatMoney, MoneyError, parseToPaise, split, type SplitType } from '../../lib/money';
import { Avatar, Button, Card, Chip, Row, Text, TextField, fonts, space, useTheme } from '../../ui';
import { formatDay } from '../trips/format';
import type { TripMemberRow } from '../trips/queries';
import { compress, pickPhotos } from '../uploads/photos';
import { enqueueUpload } from '../uploads/queue';
import { saveExpense } from './api';
import { usePhotoConsent } from '../settings/PhotoConsent';

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'THB', 'AED', 'SGD', 'NPR', 'LKR'];

export interface ExpenseFormValue {
  id?: string;
  description: string;
  amountText: string;
  currency: string;
  paidBy: string;
  splitType: SplitType;
  participants: string[];
  exact: Record<string, string>;
  units: Record<string, number>;
  spentOn: string;
}

export function ExpenseForm({
  tripId,
  userId,
  members,
  days,
  initial,
  onSaved,
}: {
  tripId: string;
  userId: string;
  members: TripMemberRow[];
  days: string[];
  initial: ExpenseFormValue;
  onSaved: () => void;
}) {
  const { colors } = useTheme();
  const [v, setV] = useState<ExpenseFormValue>(initial);
  const [receipt, setReceipt] = useState<{ uri: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const photoConsent = usePhotoConsent(userId);
  const set = <K extends keyof ExpenseFormValue>(k: K, val: ExpenseFormValue[K]) => setV((x) => ({ ...x, [k]: val }));
  const amount = parseToPaise(v.amountText);
  const name = (id: string) => members.find((m) => m.user_id === id)?.display_name || 'Member';

  const result = useMemo(() => {
    if (!amount) return { error: v.amountText ? 'Enter an amount like 850 or 850.50' : null, shares: null };
    try {
      const exact: Record<string, number> = {};
      for (const p of v.participants) exact[p] = parseToPaise(v.exact[p] ?? '') ?? 0;
      const units: Record<string, number> = {};
      for (const p of v.participants) units[p] = v.units[p] ?? 1;
      const shares = split(v.splitType, amount, { participants: v.participants, amounts: exact, shares: units });
      return { error: null, shares };
    } catch (e) {
      return { error: e instanceof MoneyError ? e.message.replace('₹', v.currency === 'INR' ? '₹' : `${v.currency} `) : 'Check the split', shares: null };
    }
  }, [amount, v]);

  const toggle = (id: string) =>
    set('participants', v.participants.includes(id) ? v.participants.filter((p) => p !== id) : [...v.participants, id]);

  const addReceipt = async (camera: boolean) => {
    const [asset] = await pickPhotos({ camera });
    if (!asset) return;
    const photo = await compress(asset.uri, { width: asset.width, height: asset.height }, 1600, 0.7);
    setReceipt({ uri: photo.uri });
  };

  const save = async () => {
    if (!amount || !result.shares) return;
    setBusy(true);
    const id = await saveExpense({
      id: v.id,
      tripId,
      userId,
      description: v.description,
      amountPaise: amount,
      currency: v.currency,
      paidBy: v.paidBy,
      splitType: v.splitType,
      spentOn: v.spentOn,
      shares: result.shares,
      shareUnits: v.splitType === 'shares' ? v.units : undefined,
    });
    if (receipt) {
      await enqueueUpload({
        bucket: 'receipts',
        path: `${tripId}/${userId}/${id}.jpg`,
        localUri: receipt.uri,
        contentType: 'image/jpeg',
        target: { table: 'expenses', id, column: 'receipt_path' },
      });
    }
    setBusy(false);
    onSaved();
  };

  const dayChoices = Array.from(new Set([...days, format(new Date(), 'yyyy-MM-dd'), v.spentOn])).sort();

  return (
    <View style={{ gap: space.lg }}>
      <Card style={{ gap: space.md }}>
        <TextField
          label={`Amount (${v.currency})`}
          value={v.amountText}
          onChangeText={(t) => set('amountText', t)}
          keyboardType="decimal-pad"
          placeholder="0"
          style={{ fontSize: 28, fontFamily: fonts.medium, fontVariant: ['tabular-nums'], minHeight: 64 }}
          autoFocus={!v.id}
        />
        <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
          {CURRENCIES.slice(0, 6).map((c) => <Chip key={c} label={c} active={v.currency === c} onPress={() => set('currency', c)} />)}
        </Row>
        <TextField label="What for?" value={v.description} onChangeText={(t) => set('description', t)} placeholder="Dinner at Thalassa" maxLength={200} />
      </Card>

      <View style={{ gap: space.sm }}>
        <Text variant="label">Paid by</Text>
        <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
          {members.map((m) => <Chip key={m.user_id} label={m.user_id === userId ? 'You' : m.display_name || 'Member'} active={v.paidBy === m.user_id} onPress={() => set('paidBy', m.user_id)} />)}
        </Row>
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="label">Split</Text>
        <Row gap={space.sm}>
          <Chip label="Equally" active={v.splitType === 'equal'} onPress={() => set('splitType', 'equal')} />
          <Chip label="Exact amounts" active={v.splitType === 'exact'} onPress={() => set('splitType', 'exact')} />
          <Chip label="By shares" active={v.splitType === 'shares'} onPress={() => set('splitType', 'shares')} />
        </Row>
        <Card padded={false}>
          {members.map((m, i) => {
            const on = v.participants.includes(m.user_id);
            const share = result.shares?.[m.user_id];
            return (
              <View key={m.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 60, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Include ${name(m.user_id)}`} onPress={() => toggle(m.user_id)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, flex: 1, minHeight: 44 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: on ? colors.accent : colors.divider, backgroundColor: on ? colors.accent : 'transparent' }} />
                  <Avatar name={m.display_name} size={28} />
                  <Text numberOfLines={1} style={{ flex: 1 }}>{m.user_id === userId ? 'You' : m.display_name || 'Member'}</Text>
                </Pressable>
                {on && v.splitType === 'exact' ? (
                  <View style={{ width: 110 }}>
                    <TextField label="" accessibilityLabel={`Amount for ${name(m.user_id)}`} value={v.exact[m.user_id] ?? ''} onChangeText={(t) => set('exact', { ...v.exact, [m.user_id]: t })} keyboardType="decimal-pad" placeholder="0" style={{ minHeight: 40, textAlign: 'right' }} />
                  </View>
                ) : null}
                {on && v.splitType === 'shares' ? (
                  <Row gap={space.xs}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Fewer shares for ${name(m.user_id)}`} hitSlop={8} onPress={() => set('units', { ...v.units, [m.user_id]: Math.max(1, (v.units[m.user_id] ?? 1) - 1) })} style={{ padding: 8 }}><Minus size={16} color={colors.text} /></Pressable>
                    <Text variant="bodyStrong">{v.units[m.user_id] ?? 1}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={`More shares for ${name(m.user_id)}`} hitSlop={8} onPress={() => set('units', { ...v.units, [m.user_id]: (v.units[m.user_id] ?? 1) + 1 })} style={{ padding: 8 }}><Plus size={16} color={colors.text} /></Pressable>
                  </Row>
                ) : null}
                {on && share !== undefined && v.splitType !== 'exact' ? <Text variant="label" tone="muted">{formatMoney(share, v.currency)}</Text> : null}
              </View>
            );
          })}
        </Card>
        {result.error ? <Text tone="sos" variant="caption" accessibilityLiveRegion="polite">{result.error}</Text> : null}
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="label">Day</Text>
        <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
          {dayChoices.map((d) => <Chip key={d} label={formatDay(d, 'EEE d MMM')} active={v.spentOn === d} onPress={() => set('spentOn', d)} />)}
        </Row>
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="label">Receipt (optional)</Text>
        {receipt ? (
          <Row>
            <Text tone="muted" style={{ flex: 1 }}>Receipt photo added. It uploads when you’re online.</Text>
            <Button title="Remove" size="small" variant="ghost" fullWidth={false} onPress={() => setReceipt(null)} />
          </Row>
        ) : (
          <Row>
            {Platform.OS !== 'web' ? <Button title="Camera" icon={Camera} size="small" variant="secondary" fullWidth={false} onPress={() => photoConsent.withConsent(() => void addReceipt(true))} /> : null}
            <Button title="Photo" icon={ImageIcon} size="small" variant="secondary" fullWidth={false} onPress={() => photoConsent.withConsent(() => void addReceipt(false))} />
          </Row>
        )}
      </View>

      {photoConsent.sheet}
      <Button title={v.id ? 'Save changes' : 'Add expense'} onPress={save} loading={busy} disabled={!amount || !result.shares || !v.description.trim()} />
    </View>
  );
}
