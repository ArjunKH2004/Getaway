/** Web: Trip Pass through Razorpay Checkout. The server sets the price and grants the pass after verifying. */
import { analytics } from '../../lib/analytics';
import { supabase } from '../../lib/supabase';

export type BuyResult = 'purchased' | 'cancelled' | 'unavailable' | 'failed';

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

export const purchasesAvailable = () => true;
export async function configurePurchases(_userId: string) {}

export async function getPassPrice(): Promise<{ label: string; paise: number | null } | null> {
  const { data, error } = await supabase.functions.invoke('razorpay-order', { method: 'GET' });
  if (error || !data) return null;
  return { label: data.label, paise: data.amount };
}

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export async function buyTripPass(tripId: string, _userId: string): Promise<BuyResult> {
  const { data: order, error } = await supabase.functions.invoke('razorpay-order', { body: { tripId } });
  if (error || !order?.orderId) return 'unavailable';
  if (!(await loadCheckout()) || !window.Razorpay) return 'failed';
  return new Promise<BuyResult>((resolve) => {
    const rzp = new window.Razorpay!({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: 'INR',
      name: 'Getaway',
      description: 'Trip Pass: unlocks for everyone on this trip',
      theme: { color: '#CB6541' },
      handler: async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        const { error: vErr } = await supabase.functions.invoke('razorpay-verify', {
          body: { orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature },
        });
        if (!vErr) analytics.track('pass_purchased', { store: 'razorpay' });
        resolve(vErr ? 'failed' : 'purchased');
      },
      modal: { ondismiss: () => resolve('cancelled') },
    });
    rzp.on('payment.failed', () => resolve('failed'));
    rzp.open();
  });
}

export const getPlusPackages = async () => [] as never[];
export const buyPlus = async (_pkg: never): Promise<BuyResult> => 'unavailable';
export async function restorePurchases() {}
export async function manageSubscriptions() {}
