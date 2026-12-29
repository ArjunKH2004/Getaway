import { addDays, format, isBefore, parseISO } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { Check, CheckSquare, GripVertical } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import ReorderableList, { useReorderableDrag } from 'react-native-reorderable-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserId } from '../../../../src/features/auth/AuthProvider';
import { addTodo, deleteTodo, editTodo, reorderTodo, STARTER_TODOS, toggleTodo } from '../../../../src/features/todos/api';
import { useMyTripRole, useTodos, useTripMembers, type TodoRow } from '../../../../src/features/trips/queries';
import { TripGate } from '../../../../src/features/trips/TripGate';
import { keyForIndex, sortByKey } from '../../../../src/lib/order';
import { BackHeader, Banners, Button, Chip, EmptyState, ListSkeleton, Row, Sheet, SyncStatus, Text, TextField, layout, space, useTheme } from '../../../../src/ui';

export default function TodosScreen() {
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const userId = useUserId();
  return (
    <TripGate tripId={tripId} userId={userId}>
      <Todos tripId={tripId} userId={userId} />
    </TripGate>
  );
}

function Todos({ tripId, userId }: { tripId: string; userId: string }) {
  const { colors } = useTheme();
  const { data, isLoading } = useTodos(tripId);
  const { data: members } = useTripMembers(tripId);
  const { isOrganizer } = useMyTripRole(tripId, userId);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<TodoRow | null>(null);
  const todos = useMemo(() => sortByKey(data.map((t) => ({ ...t, sort_key: t.sort_key ?? '' }))), [data]);
  const unusedStarters = STARTER_TODOS.filter((s) => !todos.some((t) => t.title?.toLowerCase() === s.toLowerCase()));

  const add = async (title: string) => {
    if (!title.trim()) return;
    await addTodo(tripId, userId, title);
    setText('');
  };

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <Row>
        <View style={{ flex: 1 }}>
          <TextField label="New to-do" value={text} onChangeText={setText} placeholder="Book the cab to the airport" onSubmitEditing={() => add(text)} returnKeyType="done" maxLength={200} />
        </View>
      </Row>
      <Button title="Add" size="small" onPress={() => add(text)} disabled={!text.trim()} />
      {unusedStarters.length ? (
        <View style={{ gap: space.sm }}>
          <Text variant="caption" tone="muted">Suggestions</Text>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {unusedStarters.map((s) => <Chip key={s} label={`+ ${s}`} active={false} role="button" onPress={() => add(s)} />)}
          </Row>
        </View>
      ) : null}
      {isLoading ? <ListSkeleton label="Loading to-dos" rows={4} kind="icon" /> : todos.length === 0 ? <EmptyState icon={CheckSquare} title="Nothing to do yet" body="Add the jobs that need doing before you go, and who’s doing them." /> : null}
    </View>
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <Banners />
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <BackHeader title="To-dos" />
        <ReorderableList
          data={todos}
          keyExtractor={(t) => t.id}
          initialNumToRender={Math.min(todos.length, 150)}
          onReorder={({ from, to }) => {
            const moved = todos[from];
            if (!moved) return;
            const rest = todos.filter((_, i) => i !== from).map((t) => t.sort_key);
            void reorderTodo(moved.id, keyForIndex(rest, to));
          }}
          renderItem={({ item }) => <TodoRowView todo={item} userId={userId} onPress={() => setEditing(item)} />}
          ListHeaderComponent={header}
          contentContainerStyle={{ padding: space.gutter, gap: space.sm, paddingBottom: 80 }}
        />
      </View>
      {editing ? (
        <EditTodo
          todo={editing}
          members={members.map((m) => ({ id: m.user_id, name: m.display_name || 'Member' }))}
          canEdit={editing.created_by === userId || isOrganizer}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}

function TodoRowView({ todo, userId, onPress }: { todo: TodoRow; userId: string; onPress: () => void }) {
  const drag = useReorderableDrag();
  const { colors } = useTheme();
  const done = !!todo.done;
  const overdue = !done && todo.due_date && isBefore(parseISO(todo.due_date), new Date(new Date().toDateString()));
  return (
    <Pressable
      onPress={onPress}
      onLongPress={drag}
      accessibilityRole="button"
      accessibilityLabel={`${todo.title}${todo.assignee_name ? `, assigned to ${todo.assignee_name}` : ''}${done ? ', done' : ''}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: space.sm, paddingRight: space.lg }}
    >
      <Pressable onPressIn={drag} accessibilityLabel="Drag to reorder" hitSlop={8} style={{ padding: space.sm }}>
        <GripVertical size={18} color={colors.textMuted} />
      </Pressable>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={`Mark ${todo.title} ${done ? 'not done' : 'done'}`}
        onPress={() => toggleTodo(todo.id, !done, userId)}
        hitSlop={10}
        style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: done ? colors.sage : colors.divider, backgroundColor: done ? colors.sage : 'transparent', alignItems: 'center', justifyContent: 'center' }}
      >
        {done ? <Check size={16} color={colors.textOnAccent} strokeWidth={3} /> : null}
      </Pressable>
      <View style={{ flex: 1, gap: 2, paddingVertical: space.xs }}>
        <Text style={done ? { textDecorationLine: 'line-through', color: colors.textMuted } : undefined}>{todo.title}</Text>
        <Row gap={space.md} style={{ flexWrap: 'wrap' }}>
          {todo.assignee_name ? <Text variant="caption" tone="muted">{todo.assignee_id === userId ? 'You' : todo.assignee_name}</Text> : null}
          {todo.due_date ? <Text variant="caption" tone={overdue ? 'sos' : 'muted'}>Due {format(parseISO(todo.due_date), 'EEE d MMM')}</Text> : null}
          <SyncStatus id={todo.id} />
        </Row>
      </View>
    </Pressable>
  );
}

function EditTodo({ todo, members, canEdit, onClose }: { todo: TodoRow; members: { id: string; name: string }[]; canEdit: boolean; onClose: () => void }) {
  const [title, setTitle] = useState(todo.title ?? '');
  const [assignee, setAssignee] = useState<string | null>(todo.assignee_id);
  const [due, setDue] = useState<string | null>(todo.due_date);
  const today = format(new Date(), 'yyyy-MM-dd');
  const dueOptions: { label: string; value: string | null }[] = [
    { label: 'No date', value: null },
    { label: 'Today', value: today },
    { label: 'Tomorrow', value: format(addDays(new Date(), 1), 'yyyy-MM-dd') },
    { label: 'In a week', value: format(addDays(new Date(), 7), 'yyyy-MM-dd') },
  ];
  return (
    <Sheet
      visible
      onClose={onClose}
      title="To-do"
      footer={
        canEdit ? (
          <Button title="Save" disabled={!title.trim()} onPress={async () => { await editTodo(todo.id, { title: title.trim(), assignee_id: assignee, due_date: due }); onClose(); }} />
        ) : undefined
      }
    >
      {canEdit ? (
        <>
          <TextField label="What" value={title} onChangeText={setTitle} maxLength={200} />
          <Text variant="label">Who’s doing it?</Text>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            <Chip label="Anyone" active={assignee === null} onPress={() => setAssignee(null)} />
            {members.map((m) => <Chip key={m.id} label={m.name} active={assignee === m.id} onPress={() => setAssignee(m.id)} />)}
          </Row>
          <Text variant="label">When by?</Text>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {dueOptions.map((d) => <Chip key={d.label} label={d.label} active={due === d.value || (d.value !== null && due === d.value)} onPress={() => setDue(d.value)} />)}
            {due && !dueOptions.some((d) => d.value === due) ? <Chip label={format(parseISO(due), 'EEE d MMM')} active onPress={() => {}} /> : null}
          </Row>
          <Button title="Delete to-do" variant="ghost" onPress={async () => { await deleteTodo(todo.id); onClose(); }} />
        </>
      ) : (
        <Text tone="muted">Only the person who added this or an organizer can change it. Anyone can tick it off.</Text>
      )}
    </Sheet>
  );
}
