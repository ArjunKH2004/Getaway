// Milestone 1 web join: a brand-new person opens an invite link in a phone browser,
// signs up and joins without installing anything. Measures the time taken (target < 60 s).
// Usage: PLAYWRIGHT_PATH=... node e2e/web/join.mjs <baseUrl> <inviteCode> [outDir]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const [base = 'http://localhost:8081', code, out = '.'] = process.argv.slice(2);
if (!code) throw new Error('invite code required');
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

const t0 = Date.now();
await page.goto(`${base}/join/${code}`);
await page.getByText('invited you to').waitFor({ timeout: 30000 });
await page.screenshot({ path: `${out}/join-01-preview.png` });
await page.getByRole('button', { name: 'Sign up with email' }).click();
await page.getByRole('checkbox', { name: /18 or older/ }).click();
await page.getByRole('checkbox', { name: /Terms/ }).click();
const email = `newfriend+${Date.now()}@demo.getaway.app`;
await page.getByRole('textbox', { name: 'Your name' }).fill('Kavya');
await page.getByRole('textbox', { name: 'Email' }).fill(email);
await page.getByRole('textbox', { name: 'Password' }).fill('getaway-demo');
await page.getByRole('button', { name: 'Create account' }).click();
try {
  await page.getByRole('button', { name: /Join the (trip|group)/ }).click({ timeout: 30000 });
} catch (e) {
  await page.screenshot({ path: `${out}/join-fail.png` });
  console.log('URL at failure:', page.url(), errors);
  throw e;
}
await page.waitForURL(/\/(trip|group)\//, { timeout: 30000 });
const seconds = (Date.now() - t0) / 1000;
await page.screenshot({ path: `${out}/join-02-joined.png` });
console.log(JSON.stringify({ ok: true, email, seconds, url: page.url(), errors }, null, 2));
await browser.close();
