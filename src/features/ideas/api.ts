import { db } from '../../db/powersync';
import { insert, insertSql, remove, transaction, update } from '../../db/mutations';
import { analytics } from '../../lib/analytics';
import { ids, uuidv4 } from '../../lib/uuid';
import { addPlanItem } from '../plan/api';
import type { IdeaRow } from '../trips/queries';
import type { IdeaInput } from './parse';

export { parseIdeaList } from './parse';
export type { IdeaInput, IdeaType } from './parse';

export async function addIdea(tripId: string, userId: string, input: IdeaInput): Promise<string> {
  const id = await insert('ideas', {
    trip_id: tripId,
    type: input.type,
    title: input.title.trim(),
    place_id: input.place?.placeId ?? null,
    place_name: input.place?.name ?? null,
    lat: input.place?.lat ?? null,
    lng: input.place?.lng ?? null,
    url: input.url?.trim() || null,
    notes: input.notes?.trim() || null,
    status: 'open',
    vote_deadline: input.voteDeadline ?? null,
    created_by: userId,
  });
  analytics.track('idea_added', { type: input.type });
  return id;
}

export async function addIdeas(tripId: string, userId: string, inputs: IdeaInput[]) {
  await transaction(async (tx) => {
    for (const i of inputs) {
      await tx.execute(
        ...insertSql('ideas', {
          id: uuidv4(),
          trip_id: tripId,
          type: i.type,
          title: i.title,
          url: i.url ?? null,
          status: 'open',
          created_by: userId,
        }),
      );
    }
  });
  analytics.track('idea_added', { type: 'pasted', count: inputs.length });
}

/** Tap the same thumb again to take your vote back. */
export async function castVote(idea: { id: string; trip_id: string | null }, userId: string, value: 1 | -1, current: number | null) {
  const id = ids.vote(idea.id, userId);
  if (current === value) {
    await remove('votes', id);
    return;
  }
  await insert('votes', { id, idea_id: idea.id, trip_id: idea.trip_id, user_id: userId, value });
  analytics.track('vote_cast');
}

export async function setIdeaStatus(ideaId: string, status: 'open' | 'agreed' | 'rejected', userId: string) {
  await update('ideas', ideaId, { status, approved_by: status === 'agreed' ? userId : null });
}

export async function deleteIdea(ideaId: string) {
  await remove('ideas', ideaId);
}

export async function addIdeaToPlan(idea: IdeaRow, tripId: string, userId: string, day: string | null) {
  return addPlanItem(tripId, userId, {
    title: idea.title ?? 'Idea',
    day,
    time: null,
    place: idea.place_name ? { placeId: idea.place_id, name: idea.place_name, lat: idea.lat, lng: idea.lng } : null,
    notes: idea.notes,
    ideaId: idea.id,
  });
}

export async function memberCount(tripId: string): Promise<number> {
  const r = await db.get<{ n: number }>('SELECT count(*) AS n FROM trip_members WHERE trip_id = ?', [tripId]);
  return r.n;
}
