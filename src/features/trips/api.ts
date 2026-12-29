import { insertSql, transaction, updateSql } from '../../db/mutations';
import { analytics } from '../../lib/analytics';
import { uuidv4 } from '../../lib/uuid';

export interface NewTrip {
  groupId: string;
  userId: string;
  name: string;
  destination: { placeId: string | null; name: string; lat: number | null; lng: number | null; photoUrl: string | null };
  start: string | null;
  end: string | null;
  memberIds: string[];
}

/** Creates the trip, makes the creator organizer, and adds the chosen group members — one upload transaction. */
export async function createTrip(t: NewTrip): Promise<string> {
  const tripId = uuidv4();
  const datesFixed = !!t.start && !!t.end;
  const now = new Date().toISOString();
  await transaction(async (tx) => {
    await tx.execute(
      ...insertSql('trips', {
        id: tripId,
        group_id: t.groupId,
        name: t.name.trim(),
        destination_place_id: t.destination.placeId,
        destination_name: t.destination.name,
        destination_lat: t.destination.lat,
        destination_lng: t.destination.lng,
        cover_photo_url: t.destination.photoUrl,
        start_date: datesFixed ? t.start : null,
        end_date: datesFixed ? t.end : null,
        dates_fixed: datesFixed,
        timezone: 'Asia/Kolkata',
        travel_mode: 'driving',
        pass_active: false,
        created_by: t.userId,
      }),
    );
    await tx.execute(
      ...insertSql('trip_members', { id: uuidv4(), trip_id: tripId, user_id: t.userId, role: 'organizer', joined_at: now, invited_by: t.userId }),
    );
    for (const uid of t.memberIds) {
      if (uid === t.userId) continue;
      await tx.execute(
        ...insertSql('trip_members', { id: uuidv4(), trip_id: tripId, user_id: uid, role: 'member', joined_at: now, invited_by: t.userId }),
      );
    }
  });
  analytics.track('trip_created', { dates_fixed: datesFixed, members: t.memberIds.length });
  return tripId;
}

export async function updateTrip(tripId: string, patch: Parameters<typeof updateSql>[2]) {
  await transaction(async (tx) => {
    await tx.execute(...updateSql('trips', tripId, patch));
  });
}
