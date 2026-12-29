/** Only allow in-app relative redirects (prevents open redirects via ?next=). */
export function safeNext(next: string | string[] | undefined | null): string {
  const n = Array.isArray(next) ? next[0] : next;
  if (!n || !n.startsWith('/') || n.startsWith('//') || n.includes('://')) return '/';
  return n;
}

/**
 * Where to go once signed in. Auth screens record their `next` here because a layout's
 * params aren't reliable at the moment the session appears.
 */
let pendingNext: string | null = null;
export const rememberNext = (next: string | string[] | undefined) => {
  const n = safeNext(next);
  if (n !== '/') pendingNext = n;
};
export const consumeNext = (): string => {
  const n = pendingNext ?? '/';
  pendingNext = null;
  return n;
};
