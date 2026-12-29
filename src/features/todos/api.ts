import { db } from '../../db/powersync';
import { insert, remove, update } from '../../db/mutations';
import { keyAtEnd, sortByKey } from '../../lib/order';

export const STARTER_TODOS = ['Book stay', 'Book travel', 'Download offline maps', 'Share ID copies'];

export async function addTodo(tripId: string, userId: string, title: string, assigneeId: string | null = null, dueDate: string | null = null) {
  const rows = await db.getAll<{ id: string; sort_key: string }>('SELECT id, sort_key FROM todos WHERE trip_id = ?', [tripId]);
  return insert('todos', {
    trip_id: tripId,
    title: title.trim(),
    assignee_id: assigneeId,
    due_date: dueDate,
    done: false,
    sort_key: keyAtEnd(sortByKey(rows).map((r) => r.sort_key)),
    created_by: userId,
  });
}

export const toggleTodo = (id: string, done: boolean, userId: string) => update('todos', id, { done, done_by: done ? userId : null });
export const editTodo = (id: string, patch: { title?: string; assignee_id?: string | null; due_date?: string | null }) => update('todos', id, patch);
export const reorderTodo = (id: string, sortKey: string) => update('todos', id, { sort_key: sortKey });
export const deleteTodo = (id: string) => remove('todos', id);
