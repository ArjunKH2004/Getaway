/**
 * UPI hand-off. Getaway never holds, pools or moves money and never sends collect requests:
 * it only builds a `upi://pay` intent that opens the payer's own UPI app.
 */
import { paiseToDecimalString, type Paise } from './money';

/** name@handle. Handles are letters (some include digits/dots); names allow letters, digits, . _ - */
export const VPA_PATTERN = /^[A-Za-z0-9._-]{2,200}@[A-Za-z][A-Za-z0-9.-]{1,63}$/;

export function normaliseVpa(vpa: string): string {
  return vpa.trim().toLowerCase();
}

export function isValidVpa(vpa: string): boolean {
  return VPA_PATTERN.test(normaliseVpa(vpa));
}

export interface UpiPayParams {
  vpa: string;
  name: string;
  amountPaise: Paise;
  note: string;
}

/** upi://pay?pa=<vpa>&pn=<name>&am=<850.50>&tn=<note>&cu=INR — every value URL-encoded. */
export function buildUpiUri({ vpa, name, amountPaise, note }: UpiPayParams): string {
  const v = normaliseVpa(vpa);
  if (!isValidVpa(v)) throw new Error('That UPI ID doesn’t look right');
  if (amountPaise <= 0) throw new Error('Amount must be more than zero');
  const params: [string, string][] = [
    ['pa', v],
    ['pn', name.trim().slice(0, 50) || 'Getaway friend'],
    ['am', paiseToDecimalString(amountPaise)],
    // UPI notes are short; many apps truncate around 50 characters.
    ['tn', note.trim().slice(0, 50)],
    ['cu', 'INR'],
  ];
  return `upi://pay?${params.map(([k, val]) => `${k}=${encodeURIComponent(val)}`).join('&')}`;
}

export const settlementNote = (tripName: string) => `Getaway: ${tripName}`;
