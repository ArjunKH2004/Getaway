import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BANNED_SOS_PHRASES, smsMessage } from './copy';
import { sosStatus } from './status';

const base = { pendingUpload: false, online: true, dispatchedAt: null, resolvedAt: null, receipts: [] };
const r = (name: string, d = false, s = false, c = false) => ({ name, delivered_at: d ? 'x' : null, seen_at: s ? 'x' : null, responding_at: c ? 'x' : null });

describe('SOS status', () => {
  it('queued offline, sending online, never "sent" before the server confirms', () => {
    expect(sosStatus({ ...base, pendingUpload: true, online: false }).title).toBe('Not sent yet: no connection');
    expect(sosStatus({ ...base, pendingUpload: true }).stage).toBe('sending');
    expect(sosStatus({ ...base, receipts: [r('A')] }).stage).toBe('sending'); // uploaded but not dispatched
  });
  it('delivered → seen → on the way', () => {
    const d = '2026-01-01';
    expect(sosStatus({ ...base, dispatchedAt: d, receipts: [r('A'), r('B')] }).title).toBe('Sent to your group');
    expect(sosStatus({ ...base, dispatchedAt: d, receipts: [r('A', true), r('B')] }).title).toBe('Delivered to 1 of 2');
    const seen = sosStatus({ ...base, dispatchedAt: d, receipts: [r('Arjun', true, true, true), r('B', true)] });
    expect(seen.title).toBe('Seen by Arjun');
    expect(seen.detail).toBe('Arjun is on the way · Delivered to 2 of 2');
    expect(sosStatus({ ...base, dispatchedAt: d, resolvedAt: d }).stage).toBe('resolved');
  });
  it('SMS text', () => {
    expect(smsMessage({ name: 'Priya', lat: 10.08891, lng: 77.05952, battery: 0.23 })).toBe(
      "SOS from Priya on Getaway. I'm at 10.08891,77.05952 https://maps.google.com/?q=10.08891,77.05952. Battery 23%.",
    );
  });
});

describe('wording rules', () => {
  it('no banned SOS phrases anywhere in the app', () => {
    const roots = ['app', 'src'];
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx?|json)$/.test(f) && !p.endsWith('copy.ts')) {
          const text = readFileSync(p, 'utf8').toLowerCase();
          for (const phrase of BANNED_SOS_PHRASES) if (text.includes(phrase)) offenders.push(`${p}: ${phrase}`);
        }
      }
    };
    roots.forEach(walk);
    expect(offenders).toEqual([]);
  });
});
