import { describe, expect, it } from 'vitest';
import { buildUpiUri, isValidVpa } from './upi';

describe('UPI', () => {
  it('validates VPAs', () => {
    expect(isValidVpa('priya@okicici')).toBe(true);
    expect(isValidVpa('9876543210@ybl')).toBe(true);
    expect(isValidVpa('first.last-1@oksbi')).toBe(true);
    expect(isValidVpa('nope')).toBe(false);
    expect(isValidVpa('a@1')).toBe(false);
    expect(isValidVpa('x y@ybl')).toBe(false);
  });
  it('builds an encoded pay intent', () => {
    const uri = buildUpiUri({ vpa: ' Priya@OKICICI ', name: 'Priya S & Co', amountPaise: 85000, note: 'Getaway: Goa trip' });
    expect(uri).toBe('upi://pay?pa=priya%40okicici&pn=Priya%20S%20%26%20Co&am=850.00&tn=Getaway%3A%20Goa%20trip&cu=INR');
  });
  it('refuses bad input', () => {
    expect(() => buildUpiUri({ vpa: 'bad', name: 'x', amountPaise: 100, note: '' })).toThrow();
    expect(() => buildUpiUri({ vpa: 'a@ybl', name: 'x', amountPaise: 0, note: '' })).toThrow();
  });
});
