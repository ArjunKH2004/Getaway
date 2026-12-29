/**
 * Product analytics (PostHog), OFF until the user consents (DPDP). Never send location,
 * UPI IDs, phone numbers, message text or photo data in events.
 */
import PostHog from 'posthog-react-native';
import { env } from './env';

export type AnalyticsEvent =
  | 'sign_up'
  | 'group_created'
  | 'trip_created'
  | 'member_joined'
  | 'idea_added'
  | 'vote_cast'
  | 'plan_item_added'
  | 'expense_added'
  | 'settlement_initiated'
  | 'settlement_confirmed'
  | 'location_share_started'
  | 'sos_sent'
  | 'memory_added'
  | 'recap_shared'
  | 'paywall_viewed'
  | 'pass_purchased'
  | 'invite_shared';

let client: PostHog | null = null;
let enabled = false;
let pendingId: string | null = null;

export const analytics = {
  /** Called when the analytics consent changes. */
  setEnabled(on: boolean) {
    enabled = on && !!env.posthogKey;
    if (enabled && !client) {
      client = new PostHog(env.posthogKey, { host: env.posthogHost, captureAppLifecycleEvents: false });
      if (pendingId) client.identify(pendingId);
    }
    if (!enabled && client) {
      client.optOut();
    } else if (enabled && client) {
      client.optIn();
    }
  },
  identify(userId: string) {
    pendingId = userId;
    if (enabled) client?.identify(userId);
  },
  track(event: AnalyticsEvent, props?: Record<string, string | number | boolean | null>) {
    if (!enabled || !client) return;
    client.capture(event, props ?? {});
  },
  reset() {
    pendingId = null;
    client?.reset();
  },
};
