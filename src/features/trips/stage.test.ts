import { describe, expect, it } from 'vitest';
import { todayIn, tripDays, tripStage } from './stage';

const goa = { start_date: '2026-09-27', end_date: '2026-10-01', dates_fixed: true };
describe('trip stage', () => {
  it('follows dates', () => {
    expect(tripStage({ ...goa, dates_fixed: false }, '2026-09-28')).toBe('planning');
    expect(tripStage(goa, '2026-09-20')).toBe('upcoming');
    expect(tripStage(goa, '2026-09-27')).toBe('active');
    expect(tripStage(goa, '2026-10-01')).toBe('active');
    expect(tripStage(goa, '2026-10-02')).toBe('completed');
  });
  it('honours the organizer override', () => {
    expect(tripStage({ ...goa, stage_override: 'completed' }, '2026-09-28')).toBe('completed');
  });
  it('lists days', () => {
    expect(tripDays(goa)).toEqual(['2026-09-27', '2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01']);
    expect(tripDays({ ...goa, dates_fixed: false })).toEqual([]);
  });
  it('today in India', () => {
    expect(todayIn('Asia/Kolkata', new Date('2026-11-23T20:00:00Z'))).toBe('2026-11-24');
  });
});
