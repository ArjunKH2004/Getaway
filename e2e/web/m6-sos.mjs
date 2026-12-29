// Milestone 6 on the web: hold SOS → cancel window → alert; dispatch; a member sees it, marks seen and
// "on my way"; the sender's status follows. Then an offline alert stays queued with 112 + SMS offered.
// Dispatch is called at <dispatchUrl> (sos-dispatch served by Deno locally; in production the app calls it).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const [base, out, supabaseUrl, anonKey, dispatchUrl] = process.argv.slice(2);
const MUNNAR = 'c0000000-0000-4000-8000-000000000002';
const browser = await chromium.launch();
const pages = [];
const tokenOf = async (page) =>
  page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.includes('auth-token')) return JSON.parse(localStorage.getItem(k)).access_token;
    }
    return null;
  });
async function signIn(email) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, permissions: ['geolocation'], geolocation: { latitude: 10.0889, longitude: 77.0595 } });
  const page = await ctx.newPage();
  pages.push(page);
  page.on('pageerror', (e) => console.log(`[${email}] pageerror`, String(e.stack ?? e).slice(0, 600)));
  page.on('framenavigated', (f) => f === page.mainFrame() && console.log(`[${email}] nav`, f.url()));
  await page.goto(`${base}/sign-in`);
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill('getaway-demo');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByText(/Good (Morning|Afternoon|Evening)/).waitFor({ timeout: 30000 });
  return { ctx, page };
}
const step = async (name, fn) => {
  try { await fn(); console.log('✓', name); } catch (e) {
    console.log('✗', name, String(e).split('\n')[0]);
    await Promise.all(pages.map((p, i) => p.screenshot({ path: `${out}/fail-${i}.png`, fullPage: true }).catch(() => {})));
    throw e;
  }
};
const hold = async (page, ms) => {
  const box = await page.getByRole('button', { name: /^SOS\. Press and hold/ }).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
};
const dispatch = async (page, alertId) => {
  const jwt = await tokenOf(page);
  const r = await fetch(dispatchUrl, { method: 'POST', headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ alertId }) });
  return r.json();
};

const P = await signIn('priya@demo.getaway.app');
const A = await signIn('arjun@demo.getaway.app');
await A.page.goto(`${base}/trip/${MUNNAR}`);
let alertId;

await step('first press shows the explainer (alert your group, 112)', async () => {
  await P.page.goto(`${base}/trip/${MUNNAR}`);
  await hold(P.page, 300);
  await P.page.getByText('SOS alerts your trip group. It may not work without network. For emergencies, call 112.').waitFor();
  await P.page.getByRole('button', { name: 'Got it' }).click();
});

await step('a short press does nothing', async () => {
  await hold(P.page, 1200);
  await P.page.waitForTimeout(500);
  if (await P.page.getByText('Sending alert to your group…').count()) throw new Error('triggered too early');
});

await step('cancel window can stop it', async () => {
  await hold(P.page, 3300);
  await P.page.getByText('Sending alert to your group…').waitFor();
  await P.page.getByRole('button', { name: 'Cancel' }).click();
  await P.page.waitForTimeout(6000);
  if (P.page.url().includes('/sos/')) throw new Error('sent after cancel');
});

await step('hold 3 s → 5 s window → alert screen, honest status', async () => {
  await hold(P.page, 3300);
  await P.page.getByRole('radio', { name: 'I’m lost' }).click();
  await P.page.waitForURL(/\/sos\//, { timeout: 15000 });
  alertId = P.page.url().split('/sos/')[1];
  await P.page.getByText(/Sending…|Sent to your group/).waitFor();
  await P.page.getByRole('button', { name: 'Call 112' }).waitFor();
  await P.page.screenshot({ path: `${out}/m6-01-sender.png`, fullPage: true });
});

await step('server dispatch → receipts; Arjun’s app opens the alert', async () => {
  for (let i = 0; i < 20; i++) {
    const r = await dispatch(P.page, alertId);
    if (r.recipients || r.skipped) break;
    await new Promise((res) => setTimeout(res, 1000));
  }
  await A.page.waitForURL(new RegExp(`/sos/${alertId}`), { timeout: 30000 });
  await A.page.getByText('Priya needs help').waitFor();
  await A.page.getByText('“I’m lost”').waitFor();
  await A.page.screenshot({ path: `${out}/m6-02-receiver.png`, fullPage: true });
});

await step('sender sees "Seen by Arjun", then "on the way"', async () => {
  await P.page.getByText(/Seen by Arjun/).waitFor({ timeout: 30000 });
  await A.page.getByRole('button', { name: 'I’m on my way' }).click();
  await P.page.getByText(/Arjun is on the way/).waitFor({ timeout: 30000 });
  await P.page.screenshot({ path: `${out}/m6-03-seen.png`, fullPage: true });
});

await step('sender marks resolved', async () => {
  await P.page.getByRole('button', { name: 'I’m OK now: mark resolved' }).click();
  await P.page.getByText('Resolved').first().waitFor();
});

await step('offline: alert is queued, 112 and SMS offered, then sends when back', async () => {
  await P.page.goto(`${base}/trip/${MUNNAR}`);
  await P.page.getByRole('button', { name: /^SOS\. Press and hold/ }).waitFor();
  await P.ctx.setOffline(true);
  await P.page.getByText(/You’re offline/).waitFor();
  await hold(P.page, 3300);
  await P.page.waitForURL(/\/sos\//, { timeout: 20000 });
  await P.page.getByText('Not sent yet: no connection').waitFor();
  await P.page.getByRole('button', { name: 'Send by SMS instead' }).waitFor();
  await P.page.getByRole('button', { name: 'Call 112' }).waitFor();
  await P.page.screenshot({ path: `${out}/m6-04-offline.png`, fullPage: true });
  await P.ctx.setOffline(false);
  await P.page.getByText(/Sending…|Sent to your group/).waitFor({ timeout: 45000 });
});

console.log(JSON.stringify({ ok: true }));
await browser.close();
