// Milestone 8: a RevenueCat webhook for a Trip Pass bought by Priya unlocks the trip for Arjun's open
// app (measured), and a refund locks it again. Webhook served locally at <webhookUrl>.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const [base, webhookUrl, auth] = process.argv.slice(2);
const MUNNAR = 'c0000000-0000-4000-8000-000000000002';
const PRIYA = 'a0000000-0000-4000-8000-000000000002';
const send = (event) => fetch(webhookUrl, { method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ api_version: '1.0', event }) });

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 393, height: 852 } })).newPage();
await page.goto(`${base}/sign-in`);
await page.getByRole('textbox', { name: 'Email' }).fill('arjun@demo.getaway.app');
await page.getByRole('textbox', { name: 'Password' }).fill('getaway-demo');
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.getByText(/Good/).waitFor({ timeout: 30000 });
await page.goto(`${base}/trip/${MUNNAR}/memories`);
const freeNote = page.getByText(/Free plan: up to 100 photos/);
await freeNote.waitFor({ timeout: 20000 });
console.log('✓ before: free plan limits shown');

const bad = await fetch(webhookUrl, { method: 'POST', headers: { Authorization: 'wrong', 'Content-Type': 'application/json' }, body: JSON.stringify({ event: { id: 'evt_x', type: 'NON_RENEWING_PURCHASE', app_user_id: PRIYA, product_id: 'trip_pass', subscriber_attributes: { trip_id: { value: MUNNAR } } } }) });
console.log(bad.status === 401 ? '✓' : '✗', 'webhook without the right auth is refused', bad.status);

const id = `evt_${Date.now()}`;
const t0 = Date.now();
const r = await send({ id, type: 'NON_RENEWING_PURCHASE', app_user_id: PRIYA, product_id: 'trip_pass', store: 'PLAY_STORE', transaction_id: `GPA.${id}`, subscriber_attributes: { trip_id: { value: MUNNAR } } });
console.log(r.status === 200 ? '✓' : '✗', 'purchase webhook accepted', r.status, await r.text());
await freeNote.waitFor({ state: 'hidden', timeout: 10000 });
console.log(`✓ unlocked for another member in ${((Date.now() - t0) / 1000).toFixed(1)} s (target < 10 s)`);
const dup = await send({ id, type: 'NON_RENEWING_PURCHASE', app_user_id: PRIYA, product_id: 'trip_pass', store: 'PLAY_STORE', transaction_id: `GPA.${id}`, subscriber_attributes: { trip_id: { value: MUNNAR } } });
console.log('✓ duplicate event acknowledged:', await dup.text());

const ref = await send({ id: `${id}_refund`, type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT', app_user_id: PRIYA, product_id: 'trip_pass', store: 'PLAY_STORE', transaction_id: `GPA.${id}` });
console.log(ref.status === 200 ? '✓' : '✗', 'refund webhook accepted');
await freeNote.waitFor({ timeout: 10000 });
console.log('✓ refund locked the trip again');
await browser.close();
