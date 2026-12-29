import { describe, expect, it } from 'vitest';
import { keyAtEnd, keyAtStart, keyBetween, keyForIndex, keysForCount, sortByKey } from './order';

describe('fractional ordering', () => {
  it('appends and prepends', () => {
    const a = keyAtEnd([]);
    const b = keyAtEnd([a]);
    const z = keyAtStart([a, b]);
    expect(z < a && a < b).toBe(true);
  });
  it('moves an item between two others without touching them', () => {
    const [a, b, c] = keysForCount(3);
    const moved = keyForIndex([a!, b!], 1); // between a and b
    expect(a! < moved && moved < b!).toBe(true);
    expect(keyForIndex([a!, b!, c!], 99) > c!).toBe(true);
    expect(keyForIndex([a!, b!, c!], 0) < a!).toBe(true);
  });
  it('survives many inserts in the same gap', () => {
    let lo = keyAtEnd([]);
    const hi = keyAtEnd([lo]);
    for (let i = 0; i < 200; i++) {
      const k = keyBetween(lo, hi);
      expect(lo < k && k < hi).toBe(true);
      lo = k;
    }
  });
  it('tie-breaks equal keys by id', () => {
    const items = [{ id: 'b', sort_key: 'a0' }, { id: 'a', sort_key: 'a0' }, { id: 'c', sort_key: 'Zz' }];
    expect(sortByKey(items).map((i) => i.id)).toEqual(['c', 'a', 'b']);
  });
  it('handles concurrent identical keys', () => {
    const k = keyAtEnd([]);
    expect(keyBetween(k, k) > k).toBe(true);
  });
});
