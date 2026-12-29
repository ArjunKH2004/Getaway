/**
 * Session state + PowerSync lifecycle: connect when signed in, disconnect AND clear the
 * local database on sign-out (another person may use the device next).
 */
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { db } from '../../db/powersync';
import { SupabaseConnector } from '../../db/connector';
import { supabase } from '../../lib/supabase';
import { analytics } from '../../lib/analytics';

interface AuthState {
  session: Session | null;
  userId: string | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({ session: null, userId: null, loading: true, signOut: async () => {} });
const connector = new SupabaseConnector();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (userId) {
      void db.init().then(() => db.connect(connector));
      analytics.identify(userId);
    }
  }, [userId]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      userId,
      loading,
      signOut: async () => {
        analytics.reset();
        if (userId) {
          const { stopSharing } = await import('../location/share');
          await stopSharing(userId).catch(() => undefined);
        }
        await supabase.auth.signOut();
        await db.disconnectAndClear();
      },
    }),
    [session, userId, loading],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** The signed-in user's id; only call inside the (app) group where a session is guaranteed. */
export function useUserId(): string {
  const { userId } = useAuth();
  if (!userId) throw new Error('useUserId called without a session');
  return userId;
}
