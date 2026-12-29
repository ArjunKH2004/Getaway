/** Applies consent state to side-effecting SDKs (analytics stays off until consent). */
import { useQuery } from '@powersync/react';
import { useEffect } from 'react';
import { analytics } from '../../lib/analytics';
import { useAuth } from './AuthProvider';
import { NOTICE_VERSIONS } from './consent';

export function ConsentEffects() {
  const { userId } = useAuth();
  const { data } = useQuery<{ n: number }>(
    `SELECT count(*) AS n FROM consents WHERE user_id = ? AND purpose = 'analytics' AND notice_version = ? AND withdrawn_at IS NULL`,
    [userId ?? '', NOTICE_VERSIONS.analytics],
  );
  const on = !!userId && (data[0]?.n ?? 0) > 0;
  useEffect(() => analytics.setEnabled(on), [on]);
  return null;
}
