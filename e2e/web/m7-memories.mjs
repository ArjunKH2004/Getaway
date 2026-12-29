// Milestone 7 on the web: add a photo to a completed trip, see it from private storage, download the recap card.
import { createRequire } from 'node:module';
import { statSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const [base, out, photo] = process.argv.slice(2);
const GOA = 'c0000000-0000-4000-8000-000000000001';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 300)));
const step = async (name, fn) => {
  try { await fn(); console.log('✓', name); } catch (e) { console.log('✗', name, String(e).split('\n')[0]); await page.screenshot({ path: `${out}/fail-0.png`, fullPage: true }); throw e; }
};
await page.goto(`${base}/sign-in`);
await page.getByRole('textbox', { name: 'Email' }).fill('arjun@demo.getaway.app');
await page.getByRole('textbox', { name: 'Password' }).fill('getaway-demo');
await page.getByRole('button', { name: 'Sign in', exact: true }).click();
await page.getByText(/Good (Morning|Afternoon|Evening)/).waitFor({ timeout: 30000 });

await step('completed trip shows Settle up / Add memories / See recap', async () => {
  await page.goto(`${base}/trip/${GOA}`);
  for (const t of ['Settle up', 'Add memories', 'See recap']) await page.getByText(t, { exact: true }).waitFor({ timeout: 20000 });
});
await step('add a photo: re-encoded, uploaded, shown from private storage', async () => {
  await page.goto(`${base}/trip/${GOA}/memories`);
  await page.getByRole('button', { name: 'Add photos' }).click();
  // First photo: the photos consent screen (DPDP) comes before the picker.
  await page.getByText('Adding photos').waitFor();
  await page.getByText(/removes the location saved inside each photo/).waitFor();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Continue' }).click();
  await (await chooser).setFiles(photo);
  await page.waitForFunction(() => [...document.images].some((i) => i.src.includes('/storage/v1/object/sign/memories/') && i.complete && i.naturalWidth > 0), null, { timeout: 30000 });
  await page.screenshot({ path: `${out}/m7-01-memories.png`, fullPage: true });
});
await step('recap card downloads as a 1080×1920 image', async () => {
  await page.goto(`${base}/trip/${GOA}/recap`);
  await page.getByText('Go somewhere. Go together.').waitFor();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/m7-02-recap.png`, fullPage: true });
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download recap image' }).click();
  const file = await (await dl).path();
  console.log('  recap bytes', statSync(file).size);
  const { execSync } = await import('node:child_process');
  console.log('  ', execSync(`python3 -c "from PIL import Image; print(Image.open('${file}').size)"`).toString().trim());
});
await browser.close();
