import * as Sentry from '@sentry/react-native';
import { env } from './env';

export function initMonitoring() {
  if (!env.sentryDsn) return;
  Sentry.init({
    dsn: env.sentryDsn,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
    // Strip coordinates that could appear in breadcrumbs (e.g. URLs with lat/lng).
    beforeBreadcrumb(b) {
      if (b.data && typeof b.data.url === 'string') b.data.url = b.data.url.replace(/-?\d{1,3}\.\d{3,}/g, '<n>');
      return b;
    },
  });
}

export { Sentry };
