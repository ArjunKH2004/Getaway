import { describe, expect, it } from 'vitest';
import { ideaStatus, isAgreed, tally, votesNeeded } from './agreement';

describe('voting rule', () => {
  it('needs a strict majority of members', () => {
    expect(isAgreed({ yes: 2, no: 0 }, 4, false)).toBe(false);
    expect(isAgreed({ yes: 3, no: 0 }, 4, false)).toBe(true);
    expect(isAgreed({ yes: 2, no: 1 }, 3, false)).toBe(true);
    expect(votesNeeded({ yes: 1, no: 0 }, 4)).toBe(2);
  });
  it('organizer approval wins; rejection and planned take priority', () => {
    expect(isAgreed({ yes: 0, no: 3 }, 4, true)).toBe(true);
    const t = tally([{ value: 1 }, { value: 1 }, { value: 1 }]);
    expect(ideaStatus({ status: 'rejected', approved_by: null, tally: t, memberCount: 4, inPlan: false })).toBe('rejected');
    expect(ideaStatus({ status: 'open', approved_by: null, tally: t, memberCount: 4, inPlan: true })).toBe('planned');
    expect(ideaStatus({ status: 'open', approved_by: null, tally: t, memberCount: 4, inPlan: false })).toBe('agreed');
  });
});
