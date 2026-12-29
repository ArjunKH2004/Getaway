// Web smoke test against a running local stack (supabase start + powersync + serve-web).
// Usage: PLAYWRIGHT_PATH=... node e2e/web/smoke.mjs [baseUrl] [outDir]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const base = process.argv[2] ?? 'http://localhost:8081';
const out = process.argv[3] ?? '.';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto(`${base}/`);
await page.getByText('Go together.').waitFor({ timeout: 30000 });
await page.screenshot({ path: `${out}/01-welcome.png` });

await page.getByRole('button', { name: 'I already have an account' }).click();
await page.getByRole('textbox', { name: 'Email' }).fill('arjun@demo.getaway.app');
await page.getByRole('textbox', { name: 'Password' }).fill('getaway-demo');
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.getByText(/Good (Morning|Afternoon|Evening) Arjun!/).waitFor({ timeout: 30000 });
await page.getByText('Munnar').first().waitFor({ timeout: 30000 });
await page.screenshot({ path: `${out}/02-account-home.png`, fullPage: true });

console.log(JSON.stringify({ ok: true, errors: errors.slice(0, 10) }, null, 2));
await browser.close();
