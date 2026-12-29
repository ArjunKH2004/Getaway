/** Razorpay payment signature: HMAC-SHA256(order_id + "|" + payment_id, key_secret), hex. Web Crypto (Node, Deno, browsers). */
const enc = new TextEncoder();

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyPaymentSignature(p: { orderId: string; paymentId: string; signature: string; secret: string }): Promise<boolean> {
  const expected = await hmacSha256Hex(p.secret, `${p.orderId}|${p.paymentId}`);
  return safeEqual(expected, p.signature.toLowerCase());
}
