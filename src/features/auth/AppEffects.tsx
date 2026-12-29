import { useEffect } from 'react';
import { refreshTokenIfGranted, setupChannels } from '../notifications/push';
import { useNotificationRouting } from '../notifications/useNotificationRouting';
import { startUploadWorker } from '../uploads/queue';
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
    if (!userId) return;
    void refreshTokenIfGranted(userId);
    return startUploadWorker();
  }, [userId]);
  return <ConsentEffects />;
}
