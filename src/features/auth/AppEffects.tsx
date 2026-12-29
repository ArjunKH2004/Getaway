import { useEffect } from 'react';
import { refreshTokenIfGranted, setupChannels } from '../notifications/push';
import { useNotificationRouting } from '../notifications/useNotificationRouting';
import { useAuth } from './AuthProvider';
import { ConsentEffects } from './ConsentEffects';

/** Side effects that need a signed-in user: consents → SDKs, push token refresh, notification taps. */
export function AppEffects() {
  const { userId } = useAuth();
  useNotificationRouting();
  useEffect(() => {
    void setupChannels();
  }, []);
  useEffect(() => {
    if (userId) void refreshTokenIfGranted(userId);
  }, [userId]);
  return <ConsentEffects />;
}
