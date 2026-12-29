/** Public runtime config (EXPO_PUBLIC_* are inlined at build time; never put secrets here). */
function read(name: string, value: string | undefined, fallback?: string): string {
  const v = value ?? fallback;
  if (v === undefined || v === '') {
    if (__DEV__) console.warn(`[env] ${name} is not set. Copy .env.example to .env.`);
    return '';
  }
  return v;
}

export const env = {
  supabaseUrl: read('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: read('EXPO_PUBLIC_SUPABASE_ANON_KEY', process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),
  powersyncUrl: read('EXPO_PUBLIC_POWERSYNC_URL', process.env.EXPO_PUBLIC_POWERSYNC_URL),
  appDomain: read('EXPO_PUBLIC_APP_DOMAIN', process.env.EXPO_PUBLIC_APP_DOMAIN, 'getaway.app'),
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN ?? '',
  posthogKey: process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '',
  posthogHost: process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com',
  mapboxToken: process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '',
  revenueCatIosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
  revenueCatAndroidKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '',
  grievanceEmail: process.env.EXPO_PUBLIC_GRIEVANCE_EMAIL ?? 'grievance@example.com',
};

export const joinUrl = (code: string) => `https://${env.appDomain}/join/${code}`;
