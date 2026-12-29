import { useQuery } from '@powersync/react';
import type { Group, Profile, Trip } from '../../db/schema';

export interface TripCardRow extends Trip {
  group_name: string;
  member_count: number;
  is_member: number;
}

/** Trips the user is on, plus trips in their groups (to join). */
export function useMyTrips(userId: string) {
  return useQuery<TripCardRow>(
    `SELECT t.*, g.name AS group_name,
            (SELECT count(*) FROM trip_members m WHERE m.trip_id = t.id) AS member_count,
            EXISTS (SELECT 1 FROM trip_members m WHERE m.trip_id = t.id AND m.user_id = ?) AS is_member
       FROM trips t LEFT JOIN groups g ON g.id = t.group_id
      WHERE t.archived_at IS NULL
        AND (EXISTS (SELECT 1 FROM trip_members m WHERE m.trip_id = t.id AND m.user_id = ?)
             OR EXISTS (SELECT 1 FROM group_members gm WHERE gm.group_id = t.group_id AND gm.user_id = ?))
      ORDER BY CASE WHEN t.start_date IS NULL THEN 1 ELSE 0 END, t.start_date, t.created_at`,
    [userId, userId, userId],
  );
}

export interface GroupRow extends Group {
  member_count: number;
  trip_count: number;
}

export function useMyGroups(userId: string) {
  return useQuery<GroupRow>(
    `SELECT g.*,
            (SELECT count(*) FROM group_members m WHERE m.group_id = g.id) AS member_count,
            (SELECT count(*) FROM trips t WHERE t.group_id = g.id AND t.archived_at IS NULL) AS trip_count
       FROM groups g
      WHERE EXISTS (SELECT 1 FROM group_members gm WHERE gm.group_id = g.id AND gm.user_id = ?)
      ORDER BY g.created_at`,
    [userId],
  );
}

export function useGroup(groupId: string) {
  return useQuery<Group>('SELECT * FROM groups WHERE id = ?', [groupId]);
}

export interface MemberRow {
  user_id: string;
  role: string;
  display_name: string | null;
  avatar_url: string | null;
}

export function useGroupMembers(groupId: string) {
  return useQuery<MemberRow>(
    `SELECT gm.user_id, gm.role, p.display_name, p.avatar_url
       FROM group_members gm LEFT JOIN profiles p ON p.id = gm.user_id
      WHERE gm.group_id = ? ORDER BY gm.role DESC, p.display_name`,
    [groupId],
  );
}

export function useGroupTrips(groupId: string) {
  return useQuery<TripCardRow>(
    `SELECT t.*, '' AS group_name,
            (SELECT count(*) FROM trip_members m WHERE m.trip_id = t.id) AS member_count, 0 AS is_member
       FROM trips t WHERE t.group_id = ? AND t.archived_at IS NULL
      ORDER BY CASE WHEN t.start_date IS NULL THEN 1 ELSE 0 END, t.start_date`,
    [groupId],
  );
}

export function useProfile(userId: string) {
  return useQuery<Profile>('SELECT * FROM profiles WHERE id = ?', [userId]);
}
