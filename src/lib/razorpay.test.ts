import { describe, expect, it } from 'vitest';
import { safeEqual, verifyPaymentSignature } from './razorpay';

describe('razorpay signature', () => {
  it('accepts the right signature and rejects others', async () => {
    const good = '15656b40fea6f2159b578efa459e969de9f5e223fb8a08393e274ac578d9d005';
    expect(await verifyPaymentSignature({ orderId: 'order_ABC', paymentId: 'pay_XYZ', signature: good, secret: 'test_secret' })).toBe(true);
    expect(await verifyPaymentSignature({ orderId: 'order_ABC', paymentId: 'pay_OTHER', signature: good, secret: 'test_secret' })).toBe(false);
    expect(await verifyPaymentSignature({ orderId: 'order_ABC', paymentId: 'pay_XYZ', signature: good, secret: 'wrong' })).toBe(false);
  });
  it('compares safely', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'ab')).toBe(false);
  });
});
