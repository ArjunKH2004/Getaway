import { useEffect, useState } from 'react';
import { signedUrl } from './queue';

const cache = new Map<string, { url: string; expires: number }>();
const fresh = (key: string) => {
  const c = cache.get(key);
  return c && c.expires > Date.now() ? c.url : null;
};

/** Signed URL for a private photo, cached for most of its lifetime. */
export function useSignedUrl(bucket: string, path: string | null | undefined): string | null {
  const key = path ? `${bucket}/${path}` : '';
  const [url, setUrl] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    const cached = fresh(key);
    if (cached) {
      queueMicrotask(() => alive && setUrl({ key, url: cached }));
    } else {
      void signedUrl(bucket, path, 3600).then((u) => {
        if (!u) return;
        cache.set(key, { url: u, expires: Date.now() + 50 * 60_000 });
        if (alive) setUrl({ key, url: u });
      });
    }
    return () => {
      alive = false;
    };
  }, [bucket, path, key]);
  return url && url.key === key ? url.url : null;
}
