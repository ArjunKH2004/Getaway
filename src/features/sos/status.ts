/** What the sender sees. Never claims "sent" or "delivered" before the server says so. */
export type SosStage = 'queued' | 'sending' | 'sent' | 'delivered' | 'seen' | 'resolved';

export interface SosStatusInput {
  pendingUpload: boolean; // row still in the local upload queue
  online: boolean;
  dispatchedAt: string | null; // set by the server after pushes were handed to Apple/Google
  resolvedAt: string | null;
  receipts: { name: string; delivered_at: string | null; seen_at: string | null; responding_at: string | null }[];
}

export function sosStatus(s: SosStatusInput): { stage: SosStage; title: string; detail: string | null } {
  const total = s.receipts.length;
  const delivered = s.receipts.filter((r) => r.delivered_at || r.seen_at).length;
  const seen = s.receipts.filter((r) => r.seen_at).map((r) => r.name);
  const coming = s.receipts.filter((r) => r.responding_at).map((r) => r.name);
  if (s.resolvedAt) return { stage: 'resolved', title: 'Resolved', detail: null };
  if (s.pendingUpload) {
    return s.online
      ? { stage: 'sending', title: 'Sending…', detail: null }
      : { stage: 'queued', title: 'Not sent yet: no connection', detail: 'It sends by itself when you’re back online. You can text your group now.' };
  }
  if (!s.dispatchedAt) return { stage: 'sending', title: 'Sending…', detail: null };
  const comingLine = coming.length ? `${coming.join(', ')} ${coming.length === 1 ? 'is' : 'are'} on the way` : null;
  if (seen.length) return { stage: 'seen', title: `Seen by ${seen.join(', ')}`, detail: [comingLine, `Delivered to ${delivered} of ${total}`].filter(Boolean).join(' · ') };
  if (delivered) return { stage: 'delivered', title: `Delivered to ${delivered} of ${total}`, detail: comingLine };
  return { stage: 'sent', title: 'Sent to your group', detail: 'Waiting for their phones to receive it' };
}
