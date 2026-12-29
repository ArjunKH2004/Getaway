import type { ComponentType } from 'react';
import { OfflineBanner } from './OfflineBanner';

/** App-wide banners shown at the top of every screen. Features register extra ones (e.g. location sharing). */
const extra: ComponentType[] = [];
export function registerBanner(c: ComponentType) {
  if (!extra.includes(c)) extra.push(c);
}

export function Banners() {
  return (
    <>
      <OfflineBanner />
      {extra.map((C, i) => (
        <C key={i} />
      ))}
    </>
  );
}
