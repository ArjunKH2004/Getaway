import { Platform } from 'react-native';
import { supabase } from '../../lib/supabase';

export const NOTIFICATION_TYPES: { key: string; label: string; detail?: string }[] = [
  { key: 'sos', label: 'SOS alerts', detail: 'When someone on your trip asks the group for help' },
  { key: 'member_joined', label: 'Someone joined' },
  { key: 'idea_added', label: 'New ideas to vote on' },
  { key: 'vote_closing', label: 'Votes closing soon' },
  { key: 'plan_changed', label: 'Plan changes' },
  { key: 'todo_assigned', label: 'To-dos assigned to you' },
  { key: 'expense_added', label: 'Expenses that include you' },
  { key: 'settle_reminder', label: 'Settle-up reminders' },
  { key: 'settlement_paid', label: 'Payments to confirm' },
  { key: 'sos_update', label: 'SOS updates', detail: '“On the way” and resolved' },
];

export async function exportMyData(): Promise<'downloaded' | 'shared' | 'failed'> {
  const { data, error } = await supabase.functions.invoke('export-data', { method: 'POST', body: {} });
  if (error || !data) return 'failed';
  const text = JSON.stringify(data, null, 2);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'getaway-my-data.json';
    a.click();
    URL.revokeObjectURL(url);
    return 'downloaded';
  }
  const { File, Paths } = await import('expo-file-system');
  const Sharing = await import('expo-sharing');
  const f = new File(Paths.cache, 'getaway-my-data.json');
  if (f.exists) f.delete();
  f.create();
  f.write(text);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Your Getaway data' });
  return 'shared';
}

export async function deleteMyAccount(): Promise<boolean> {
  const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: 'DELETE' } });
  return !error;
}
