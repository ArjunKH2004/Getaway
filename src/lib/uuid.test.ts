import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { ids, isUuid, sha1, uuidv4, uuidv5 } from './uuid';

describe('uuid', () => {
  it('v4 is valid and unique', () => {
    const s = new Set(Array.from({ length: 1000 }, uuidv4));
    expect(s.size).toBe(1000);
    for (const u of s) expect(isUuid(u)).toBe(true);
  });
  it('sha1 matches node', () => {
    for (const m of ['', 'abc', 'x'.repeat(55), 'y'.repeat(64), 'Getaway ✈️ गोवा'.repeat(9)]) {
      const ours = Buffer.from(sha1(new TextEncoder().encode(m))).toString('hex');
      expect(ours).toBe(createHash('sha1').update(m).digest('hex'));
    }
  });
  it('v5 matches the RFC test vector', () => {
    // DNS namespace + "www.example.com"
    expect(uuidv5('www.example.com', '6ba7b810-9dad-11d1-80b4-00c04fd430c8')).toBe('2ed6657d-e927-568b-95e1-2665a8aea6a2');
  });
  it('matches public.natural_id() in Postgres (server and client must agree)', () => {
    // select public.natural_id('vote:i1:u1')
    expect(ids.vote('i1', 'u1')).toBe('b648edab-5c68-542c-8368-40e320d777bf');
  });
  it('deterministic ids are stable per natural key', () => {
    expect(ids.vote('i1', 'u1')).toBe(ids.vote('i1', 'u1'));
    expect(ids.vote('i1', 'u1')).not.toBe(ids.vote('i1', 'u2'));
    expect(isUuid(ids.lastLocation('t', 'u'))).toBe(true);
  });
});
