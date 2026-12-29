import { useQuery } from '@powersync/react';
import { useMemo } from 'react';
import type { Idea, PlanItem, Todo, Trip } from '../../db/schema';
import { tripStage, type TripStage } from './stage';

export interface TripMemberRow {
  id: string;
  user_id: string;
  role: string;
  display_name: string | null;
  avatar_url: string | null;
  upi_vpa: string | null;
  phone: string | null;
}

export function useTrip(tripId: string) {
  const { data, isLoading } = useQuery<Trip>('SELECT * FROM trips WHERE id = ?', [tripId]);
  const trip = data[0] ?? null;
  const stage: TripStage | null = trip ? tripStage(trip) : null;
  return { trip, stage, isLoading };
}

export function useTripMembers(tripId: string) {
  return useQuery<TripMemberRow>(
    `SELECT tm.id, tm.user_id, tm.role, p.display_name, p.avatar_url, c.upi_vpa, c.phone
       FROM trip_members tm
       LEFT JOIN profiles p ON p.id = tm.user_id
       LEFT JOIN profile_contacts c ON c.id = tm.user_id
      WHERE tm.trip_id = ?
      ORDER BY CASE tm.role WHEN 'organizer' THEN 0 ELSE 1 END, p.display_name`,
    [tripId],
  );
}

/** Membership + role for the current user. */
export function useMyTripRole(tripId: string, userId: string) {
  const { data } = useQuery<{ role: string }>('SELECT role FROM trip_members WHERE trip_id = ? AND user_id = ?', [tripId, userId]);
  const role = data[0]?.role ?? null;
  return { isMember: !!role, isOrganizer: role === 'organizer' };
}

export interface IdeaRow extends Idea {
  yes: number;
  no: number;
  my_vote: number | null;
  yes_names: string | null;
  no_names: string | null;
  plan_item_id: string | null;
  plan_day: string | null;
}

export function useIdeas(tripId: string, userId: string) {
  return useQuery<IdeaRow>(
    `SELECT i.*,
            (SELECT count(*) FROM votes v WHERE v.idea_id = i.id AND v.value > 0) AS yes,
            (SELECT count(*) FROM votes v WHERE v.idea_id = i.id AND v.value < 0) AS no,
            (SELECT v.value FROM votes v WHERE v.idea_id = i.id AND v.user_id = ?) AS my_vote,
            (SELECT group_concat(coalesce(p.display_name, 'Someone'), ', ') FROM votes v LEFT JOIN profiles p ON p.id = v.user_id
              WHERE v.idea_id = i.id AND v.value > 0) AS yes_names,
            (SELECT group_concat(coalesce(p.display_name, 'Someone'), ', ') FROM votes v LEFT JOIN profiles p ON p.id = v.user_id
              WHERE v.idea_id = i.id AND v.value < 0) AS no_names,
            (SELECT pi.id FROM plan_items pi WHERE pi.idea_id = i.id LIMIT 1) AS plan_item_id,
            (SELECT pi.day FROM plan_items pi WHERE pi.idea_id = i.id LIMIT 1) AS plan_day
       FROM ideas i
      WHERE i.trip_id = ?
      ORDER BY yes DESC, i.created_at DESC`,
    [userId, tripId],
  );
}

export function usePlanItems(tripId: string) {
  return useQuery<PlanItem>('SELECT * FROM plan_items WHERE trip_id = ? ORDER BY day, sort_key, id', [tripId]);
}

export interface TodoRow extends Todo {
  assignee_name: string | null;
}
export function useTodos(tripId: string) {
  return useQuery<TodoRow>(
    `SELECT t.*, p.display_name AS assignee_name FROM todos t LEFT JOIN profiles p ON p.id = t.assignee_id
      WHERE t.trip_id = ? ORDER BY t.sort_key, t.id`,
    [tripId],
  );
}

/** Group members who aren't on the trip yet ("who hasn't joined"). */
export function useNotJoined(trip: Trip | null) {
  const { data } = useQuery<{ user_id: string; display_name: string | null }>(
    `SELECT gm.user_id, p.display_name FROM group_members gm LEFT JOIN profiles p ON p.id = gm.user_id
      WHERE gm.group_id = ? AND NOT EXISTS (SELECT 1 FROM trip_members tm WHERE tm.trip_id = ? AND tm.user_id = gm.user_id)`,
    [trip?.group_id ?? '', trip?.id ?? ''],
  );
  return data;
}

export function useMemberNames(tripId: string): Map<string, string> {
  const { data } = useTripMembers(tripId);
  return useMemo(() => new Map(data.map((m) => [m.user_id, m.display_name || 'Someone'])), [data]);
}
