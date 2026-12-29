/**
 * Google / Apple sign-in through Supabase OAuth (PKCE).
 * Native: in-app auth session, then exchange the code. Web: normal redirect.
 */
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { supabase } from '../../lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export type OAuthProvider = 'google' | 'apple';

export async function signInWithOAuth(provider: OAuthProvider, returnPath = '/'): Promise<{ ok: boolean; error?: string }> {
  if (Platform.OS === 'web') {
    const redirectTo = `${window.location.origin}${returnPath}`;
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
    return error ? { ok: false, error: error.message } : { ok: true };
  }
  const redirectTo = Linking.createURL('auth/callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data.url) return { ok: false, error: error?.message ?? 'Could not start sign-in' };
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return { ok: false };
  const code = new URL(result.url).searchParams.get('code');
  if (!code) return { ok: false, error: 'Sign-in was cancelled' };
  const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
  return exErr ? { ok: false, error: exErr.message } : { ok: true };
}

/** Human error messages for common Supabase auth errors. */
export function authMessage(message: string | undefined): string {
  const m = (message ?? '').toLowerCase();
  if (m.includes('invalid login')) return 'That email and password don’t match.';
  if (m.includes('email not confirmed')) return 'Please verify your email first. Check your inbox.';
  if (m.includes('already registered')) return 'There’s already an account with this email. Sign in instead.';
  if (m.includes('password')) return 'Use at least 8 characters for your password.';
  if (m.includes('rate limit')) return 'Too many tries. Wait a minute and try again.';
  if (m.includes('network') || m.includes('fetch')) return 'No connection. Check your internet and try again.';
  return message || 'Something went wrong. Please try again.';
}
