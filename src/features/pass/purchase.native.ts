/** Store purchases via RevenueCat. Entitlements are granted on the server by the webhook, never here. */
import { Platform } from 'react-native';
import Purchases, { PRODUCT_CATEGORY, type PurchasesPackage, type PurchasesStoreProduct } from 'react-native-purchases';
import { env } from '../../lib/env';
import { analytics } from '../../lib/analytics';

const apiKey = () => (Platform.OS === 'ios' ? env.revenueCatIosKey : env.revenueCatAndroidKey);
let configuredFor: string | null = null;

export function purchasesAvailable(): boolean {
  return !!apiKey();
}

export async function configurePurchases(userId: string) {
  if (!apiKey() || configuredFor === userId) return;
  if (!configuredFor) Purchases.configure({ apiKey: apiKey(), appUserID: userId });
  else await Purchases.logIn(userId);
  configuredFor = userId;
}

async function passProduct(): Promise<PurchasesStoreProduct | null> {
  const [p] = await Purchases.getProducts(['trip_pass'], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  return p ?? null;
}

/** Localized price from the store (never hard-coded). */
export async function getPassPrice(): Promise<{ label: string; paise: number | null } | null> {
  if (!purchasesAvailable()) return null;
  const p = await passProduct().catch(() => null);
  if (!p) return null;
  return { label: p.priceString, paise: p.currencyCode === 'INR' ? Math.round(p.price * 100) : null };
}

export type BuyResult = 'purchased' | 'cancelled' | 'unavailable' | 'failed';

export async function buyTripPass(tripId: string, _userId: string): Promise<BuyResult> {
  if (!purchasesAvailable()) return 'unavailable';
  const product = await passProduct().catch(() => null);
  if (!product) return 'unavailable';
  try {
    // The webhook reads this attribute to know which trip to unlock.
    await Purchases.setAttributes({ trip_id: tripId });
    await Purchases.purchaseStoreProduct(product);
    analytics.track('pass_purchased', { store: Platform.OS });
    return 'purchased';
  } catch (e) {
    return (e as { userCancelled?: boolean }).userCancelled ? 'cancelled' : 'failed';
  }
}

export async function getPlusPackages(): Promise<PurchasesPackage[]> {
  if (!purchasesAvailable()) return [];
  const o = await Purchases.getOfferings().catch(() => null);
  return (o?.current?.availablePackages ?? []).filter((p) => p.product.identifier.startsWith('plus_'));
}

export async function buyPlus(pkg: PurchasesPackage): Promise<BuyResult> {
  try {
    await Purchases.purchasePackage(pkg);
    return 'purchased';
  } catch (e) {
    return (e as { userCancelled?: boolean }).userCancelled ? 'cancelled' : 'failed';
  }
}

export async function restorePurchases() {
  if (purchasesAvailable()) await Purchases.restorePurchases();
}

export async function manageSubscriptions() {
  if (purchasesAvailable()) await Purchases.showManageSubscriptions();
}
