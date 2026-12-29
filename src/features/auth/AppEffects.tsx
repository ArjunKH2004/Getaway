import { useEffect } from 'react';
import { db } from '../../db/powersync';
import type { Trip } from '../../db/schema';
import { registerBanner } from '../../ui';
import { enforceShareEnd } from '../location/share';
import { SharingBar } from '../location/SharingBar';
import { refreshTokenIfGranted, setupChannels } from '../notifications/push';
import { useNotificationRouting } from '../notifications/useNotificationRouting';
import { configurePurchases } from '../pass/purchase';
import { tripStage } from '../trips/stage';
import { startUploadWorker } from '../uploads/queue';
import { useAuth } from './AuthProvider';
import { ConsentEffects } from './ConsentEffects';
import { IncomingSosWatcher } from '../sos/IncomingSosWatcher';

registerBanner(SharingBar);

const stageOf = async (tripId: string) => {
  const t = await db.getOptional<Trip>('SELECT * FROM trips WHERE id = ?', [tripId]);
  return t ? tripStage(t) : null;
};

/** Side effects that need a signed-in user: consents → SDKs, push token refresh, uploads, share expiry, notification taps. */
export function AppEffects() {
  const { userId } = useAuth();
  useNotificationRouting();
  useEffect(() => {
    void setupChannels();
  }, []);
  useEffect(() => {
    if (!userId) return;
    void refreshTokenIfGranted(userId);
    void configurePurchases(userId).catch(() => undefined);
    void enforceShareEnd(stageOf);
    const timer = setInterval(() => void enforceShareEnd(stageOf), 60_000);
    const stopUploads = startUploadWorker();
    return () => {
      clearInterval(timer);
      stopUploads();
    };
  }, [userId]);
  return (
    <>
      <ConsentEffects />
      {userId ? <IncomingSosWatcher userId={userId} /> : null}
    </>
  );
}
