import { describe, expect, it } from 'vitest';
import { ageLabel, isMoving, shareEndsAt, shouldSend, STILL_INTERVAL_MS } from './policy';

describe('live location policy', () => {
  it('throttles: 30 s moving, minutes when still, immediate on state change', () => {
    const now = 1_000_000;
    expect(shouldSend({ now, lastSentAt: null, moving: false, lastMoving: null })).toBe(true);
    expect(shouldSend({ now, lastSentAt: now - 10_000, moving: true, lastMoving: true })).toBe(false);
    expect(shouldSend({ now, lastSentAt: now - 30_000, moving: true, lastMoving: true })).toBe(true);
    expect(shouldSend({ now, lastSentAt: now - 60_000, moving: false, lastMoving: false })).toBe(false);
    expect(shouldSend({ now, lastSentAt: now - STILL_INTERVAL_MS, moving: false, lastMoving: false })).toBe(true);
    expect(shouldSend({ now, lastSentAt: now - 5_000, moving: false, lastMoving: true })).toBe(true);
  });
  it('detects movement from speed or distance', () => {
    expect(isMoving(null, { lat: 0, lng: 0, at: 0, speed: 3 })).toBe(true);
    expect(isMoving(null, { lat: 0, lng: 0, at: 0, speed: 0.1 })).toBe(false);
    expect(isMoving({ lat: 0, lng: 0, at: 0 }, { lat: 0, lng: 0.001, at: 30_000 })).toBe(true); // 111 m in 30 s
    expect(isMoving({ lat: 0, lng: 0, at: 0 }, { lat: 0, lng: 0.00001, at: 30_000 })).toBe(false);
  });
  it('ends sharing no later than the end of the trip (IST)', () => {
    const now = new Date('2026-12-19T06:00:00Z'); // 11:30 IST
    const trip = { end_date: '2026-12-21' };
    expect(shareEndsAt({ kind: 'today' }, trip, now).toISOString()).toBe('2026-12-19T18:29:59.000Z');
    expect(shareEndsAt({ kind: 'trip' }, trip, now).toISOString()).toBe('2026-12-21T18:29:59.000Z');
    expect(shareEndsAt({ kind: 'hours', hours: 3 }, trip, now).toISOString()).toBe('2026-12-19T09:00:00.000Z');
    expect(shareEndsAt({ kind: 'hours', hours: 200 }, trip, now).toISOString()).toBe('2026-12-21T18:29:59.000Z');
  });
  it('labels freshness and staleness', () => {
    const now = Date.parse('2026-12-19T06:00:00Z');
    expect(ageLabel('2026-12-19T05:58:00Z', now)).toEqual({ label: '2 min ago', stale: false });
    expect(ageLabel('2026-12-19T05:45:00Z', now)).toEqual({ label: '15 min ago', stale: true });
    expect(ageLabel('2026-12-19T03:00:00Z', now).label).toBe('3 h ago');
  });
});
