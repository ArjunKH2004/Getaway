import { useCallback, useState } from 'react';
import { Button, Sheet, Text } from '../../ui';
import { grantConsent, hasConsent } from '../auth/consent';

/** Consent for photos (DPDP: one notice per purpose), asked the first time someone adds a photo. */
export function usePhotoConsent(userId: string) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const withConsent = useCallback(
    async (fn: () => void) => {
      if (await hasConsent(userId, 'photos')) fn();
      else setPending(() => fn);
    },
    [userId],
  );
  const sheet = pending ? (
    <Sheet visible onClose={() => setPending(null)} title="Adding photos">
      <Text>
        Photos you add are visible only to the people on that trip. Getaway removes the location saved inside each photo, and you can delete your photos at any time.
      </Text>
      <Button
        title="Continue"
        onPress={async () => {
          await grantConsent(userId, 'photos');
          const fn = pending;
          setPending(null);
          fn();
        }}
      />
      <Button title="Not now" variant="ghost" onPress={() => setPending(null)} />
    </Sheet>
  ) : null;
  return { withConsent, sheet };
}
