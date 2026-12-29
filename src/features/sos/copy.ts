/**
 * SOS wording rules (spec 9.9): "Alert your group", "May not work without network",
 * "For emergencies, call 112". Never promise help or imply an emergency service.
 */
export const SOS_COPY = {
  button: 'SOS',
  holdHint: 'Press and hold for 3 seconds to alert your group',
  explainerTitle: 'SOS alerts your trip group',
  explainerBody: 'SOS alerts your trip group. It may not work without network. For emergencies, call 112.',
  sending: 'Sending alert to your group…',
  call112: 'Call 112',
  callHint: 'For emergencies, call 112.',
  queued: 'Not sent yet: no connection',
  smsOffer: 'Send by SMS instead',
  test: 'Send a test alert',
  testNote: 'Test alerts only go to your own phone so nobody is alarmed.',
} as const;

/** Phrases that must never appear in the app (tested across the codebase). */
export const BANNED_SOS_PHRASES = ['emergency service', 'rescue', 'guaranteed', 'we’ll send help', "we'll send help", 'connects to police'];

export function smsMessage(p: { name: string; lat: number | null; lng: number | null; battery: number | null }): string {
  const where = p.lat != null && p.lng != null ? `I'm at ${p.lat.toFixed(5)},${p.lng.toFixed(5)} https://maps.google.com/?q=${p.lat.toFixed(5)},${p.lng.toFixed(5)}` : 'My location is unavailable';
  const battery = p.battery != null ? ` Battery ${Math.round(p.battery * 100)}%.` : '';
  return `SOS from ${p.name} on Getaway. ${where}.${battery}`;
}
