import { describe, expect, it } from 'vitest';
import { buildRows, computeMove, moveArray, type PlanRow } from './ops';

const items = [
  { id: 'a', day: '2026-12-18', sort_key: 'a0' },
  { id: 'b', day: '2026-12-18', sort_key: 'a1' },
  { id: 'c', day: '2026-12-19', sort_key: 'a0' },
];
const days = ['2026-12-18', '2026-12-19', '2026-12-20'];
const { rows } = buildRows(days, items, (d) => d, { showUnscheduled: true });
// rows: [D18, a, b, D19, c, D20, Unscheduled]

const apply = (r: PlanRow[], from: number, to: number) => {
  const mv = computeMove(r, from, to)!;
  const next = moveArray(r, from, to);
  return { mv, next };
};

describe('plan moves', () => {
  it('lays out days, items and unscheduled', () => {
    expect(rows.map((r) => (r.kind === 'day' ? `#${r.day}` : r.id))).toEqual(['#2026-12-18', 'a', 'b', '#2026-12-19', 'c', '#2026-12-20', '#null']);
  });
  it('reorders within a day', () => {
    const { mv } = apply(rows, 2, 1); // b above a
    expect(mv.day).toBe('2026-12-18');
    expect(mv.sort_key < 'a0').toBe(true);
  });
  it('moves across days, between neighbours', () => {
    // final index 3: [D18, b, D19, a, c, ...] → before c
    const { mv } = apply(rows, 1, 3);
    expect(mv.day).toBe('2026-12-19');
    expect(mv.sort_key < 'a0').toBe(true);
    // final index 4: [D18, b, D19, c, a, D20, ...] → after c
    const { mv: mv2 } = apply(rows, 1, 4);
    expect(mv2.day).toBe('2026-12-19');
    expect(mv2.sort_key > 'a0').toBe(true);
  });
  it('moves into an empty day and to Unscheduled', () => {
    expect(apply(rows, 4, 5).mv.day).toBe('2026-12-20');
    expect(apply(rows, 4, 6).mv.day).toBe(null);
  });
  it('dropping above the first header lands first on day one', () => {
    const { mv } = apply(rows, 4, 0);
    expect(mv.day).toBe('2026-12-18');
    expect(mv.sort_key < 'a0').toBe(true);
  });
  it('ignores dragging headers', () => {
    expect(computeMove(rows, 0, 2)).toBeNull();
  });
  it('shows items on days outside the trip dates', () => {
    const r = buildRows(days, [...items, { id: 'z', day: '2026-12-25', sort_key: 'a0' }], (d) => d, { showUnscheduled: false });
    expect(r.rows.some((x) => x.kind === 'day' && x.day === '2026-12-25')).toBe(true);
  });
});
