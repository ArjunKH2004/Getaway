import { describe, expect, it } from 'vitest';
import { bboxOf, bestOrder, estimateMegabytes, estimateSeconds, formatDuration, haversineMeters, optimizeReason, routeCost, tileCount } from './geo';

describe('geo', () => {
  it('haversine: Panaji to Margao ≈ 28 km', () => {
    const d = haversineMeters({ lat: 15.4909, lng: 73.8278 }, { lat: 15.2832, lng: 73.9862 });
    expect(d / 1000).toBeGreaterThan(26);
    expect(d / 1000).toBeLessThan(30);
  });
  it('durations', () => {
    expect(formatDuration(30)).toBe('1 min');
    expect(formatDuration(40 * 60)).toBe('40 min');
    expect(formatDuration(95 * 60)).toBe('1 h 35 min');
    expect(estimateSeconds({ lat: 0, lng: 0 }, { lat: 0, lng: 0.1 }, 'walking')).toBeGreaterThan(estimateSeconds({ lat: 0, lng: 0 }, { lat: 0, lng: 0.1 }, 'driving'));
  });
  it('bbox pads and tile estimate grows with zoom', () => {
    const b = bboxOf([{ lat: 10.08, lng: 77.05 }, { lat: 10.17, lng: 77.22 }], 2)!;
    expect(b[0][0]).toBeLessThan(77.05);
    expect(b[1][1]).toBeGreaterThan(10.17);
    expect(tileCount(b, 10, 16)).toBeGreaterThan(tileCount(b, 10, 14));
    expect(estimateMegabytes(tileCount(b, 10, 16))).toBeGreaterThan(1);
    expect(bboxOf([])).toBeNull();
  });
  it('finds the optimal order for a 10-stop day and keeps the start', () => {
    // Stops on a line, shuffled: optimal is to sweep left to right.
    const xs = [0, 7, 2, 9, 4, 1, 8, 3, 6, 5];
    const cost = xs.map((a) => xs.map((b) => Math.abs(a - b)));
    const order = bestOrder(cost);
    expect(order[0]).toBe(0);
    expect(order.map((i) => xs[i])).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(routeCost(order, cost)).toBe(9);
    expect(routeCost([...xs.keys()], cost)).toBeGreaterThan(9);
  });
  it('matches brute force on random asymmetric instances', () => {
    const perms = (a: number[]): number[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
    for (let t = 0; t < 20; t++) {
      const n = 6;
      const cost = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.floor(Math.random() * 100)));
      const brute = Math.min(...perms([1, 2, 3, 4, 5]).map((p) => routeCost([0, ...p], cost)));
      expect(routeCost(bestOrder(cost), cost)).toBe(brute);
    }
  });
  it('explains the saving', () => {
    expect(optimizeReason(40 * 60, [0, 1, 2, 3], [0, 2, 1, 3])).toBe('Your day has unnecessary backtracking: this order saves 40 min by moving 2 stops.');
    expect(optimizeReason(60, [0, 1], [0, 1])).toMatch(/already close/);
  });
});
