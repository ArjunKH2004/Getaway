import { env } from '../../lib/env';

/** Plain-language drafts. Lawyer review required before launch (see docs/PRODUCT.md §13). */
export const LEGAL = {
  terms: {
    title: 'Terms',
    version: '2026-11-1',
    sections: [
      { heading: 'Who can use Getaway', body: 'You must be 18 or older.' },
      {
        heading: 'SOS alerts your group. It is not an emergency service.',
        body: 'SOS sends an alert to the people on your trip. It may not work without network, and nobody at Getaway monitors alerts. For emergencies, call 112.',
      },
      {
        heading: 'Money',
        body: 'Getaway never holds, pools or moves money. “Pay with UPI” opens your own UPI app; the payment happens there between you and your friend. Getaway only records what you tell it.',
      },
      { heading: 'Your content', body: 'Ideas, plans, expenses and photos you add are visible to the people on that trip. You can delete your own content at any time.' },
      { heading: 'Affiliate links', body: 'Some booking links may be affiliate links. They are always labelled.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    version: '2026-11-1',
    sections: [
      {
        heading: 'What we collect and why',
        body: 'Account: name, email. Trips: what you add. UPI ID (optional): shown only to people on your trips so they can pay you. Location: only while you choose to share it, only with your trip group. Photos: only the ones you add, visible to your trip group, location stripped by default.',
      },
      {
        heading: 'Consent',
        body: 'We ask separately for location sharing, photos, notifications and analytics. You can withdraw each one in Settings, as easily as you gave it.',
      },
      {
        heading: 'How long we keep it',
        body: 'Live positions are deleted 24 hours after a trip ends. Trips and photos stay until you or the organizer delete them. Accounts inactive for 3 years are deleted after 48 hours’ notice. Processing logs are kept for 1 year.',
      },
      {
        heading: 'Your rights',
        body: 'You can download your data, correct it, delete your account and nominate someone, from Settings. We reply to requests within 90 days, and aim for 7.',
      },
      { heading: 'Where data is stored', body: 'In India (Mumbai region) where our providers support it.' },
      { heading: 'Grievance officer', body: `Write to ${env.grievanceEmail}. If there’s a data breach that affects you, we’ll tell you and the Data Protection Board as the law requires.` },
    ],
  },
} as const;
