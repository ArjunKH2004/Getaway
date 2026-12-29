/**
 * The voting rule lives in ONE place so it's easy to change after research (spec 9.3).
 * Current rule: an idea is agreed when more than half of the trip's members voted yes,
 * or when an organizer approved it. Rejected by an organizer wins over votes.
 */
export type IdeaDisplayStatus = 'open' | 'agreed' | 'rejected' | 'planned';

export interface VoteTally {
  yes: number;
  no: number;
}

export function tally(votes: { value: number }[]): VoteTally {
  let yes = 0;
  let no = 0;
  for (const v of votes) {
    if (v.value > 0) yes++;
    else if (v.value < 0) no++;
  }
  return { yes, no };
}

export function isAgreed(t: VoteTally, memberCount: number, approvedByOrganizer: boolean): boolean {
  if (approvedByOrganizer) return true;
  return memberCount > 0 && t.yes * 2 > memberCount;
}

export function ideaStatus(input: {
  status: string | null;
  approved_by: string | null;
  tally: VoteTally;
  memberCount: number;
  inPlan: boolean;
}): IdeaDisplayStatus {
  if (input.inPlan) return 'planned';
  if (input.status === 'rejected') return 'rejected';
  if (input.status === 'agreed' || isAgreed(input.tally, input.memberCount, !!input.approved_by)) return 'agreed';
  return 'open';
}

/** Votes still needed for a majority. */
export function votesNeeded(t: VoteTally, memberCount: number): number {
  return Math.max(0, Math.floor(memberCount / 2) + 1 - t.yes);
}
