/**
 * Incoming links (Universal Links / App Links / getaway:// scheme) → router paths.
 * https://<domain>/join/<code> and getaway://join/<code> both open the join screen.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const match = /\/?join\/([A-Za-z0-9]{6,16})/.exec(path);
    if (match) return `/join/${match[1]}`;
    if (path.includes('auth/callback')) return '/';
    return path;
  } catch {
    return '/';
  }
}
