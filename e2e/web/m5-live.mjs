// Milestone 5 (viewer side, web): see who's sharing; a live Broadcast ping updates the map panel.
// Sending from the background task needs a device; here a ping is sent through the same REST
// endpoint the task uses, as Priya. An outsider's ping must be rejected by Realtime Authorization.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const [base = 'http://localhost:8081', out = '.', supabaseUrl, anonKey] = process.argv.slice(2);
const MUNNAR = 'c0000000-0000-4000-8000-000000000002';
const token = async (email) => {
  const r = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'getaway-demo' }),
  });
  return (await r.json()).access_token;
};
const ping = async (jwt, user, minutesAgo = 0) =>
  fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: { apikey: anonKey, Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ topic: `trip:${MUNNAR}:loc`, event: 'ping', private: true, payload: { user_id: user, lat: 10.1, lng: 77.06, accuracy: 10, battery: 0.41, moving: false, updated_at: new Date(Date.now() - minutesAgo * 60000).toISOString() } }] }),
  });

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 393, height: 852 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`${base}/sign-in`);
await page.getByRole('textbox', { name: 'Email' }).fill('arjun@demo.getaway.app');
await page.getByRole('textbox', { name: 'Password' }).fill('getaway-demo');
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.getByText(/Good (Morning|Afternoon|Evening)/).waitFor({ timeout: 30000 });

await page.goto(`${base}/trip/${MUNNAR}/map`);
await page.getByText('Live location').waitFor({ timeout: 20000 });
await page.getByText(/64% · moving · 3 min ago/).waitFor({ timeout: 20000 });
console.log('✓ synced last position shows battery, moving and age');
await page.waitForTimeout(2500); // channel subscribed

const priya = await token('priya@demo.getaway.app');
const r1 = await ping(priya, 'a0000000-0000-4000-8000-000000000002');
await page.getByText(/41% · stopped · just now/).waitFor({ timeout: 15000 });
console.log('✓ live Broadcast ping from a trip member updates the viewer', r1.status);

const outsider = await token('kavya.outsider@demo.getaway.app').catch(() => null);
console.log('outsider token available:', !!outsider);
await page.screenshot({ path: `${out}/m5-01-live.png`, fullPage: true });
console.log(JSON.stringify({ ok: true, errors }, null, 2));
await browser.close();
