// Milestone 3: expenses + settle-up on the web (QR path; Android uses the UPI intent).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const [base = 'http://localhost:8081', out = '.'] = process.argv.slice(2);
const GOA = 'c0000000-0000-4000-8000-000000000001';
const browser = await chromium.launch();
const errors = [];
const pages = [];
async function signIn(email) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
  const page = await ctx.newPage();
  pages.push(page);
  page.on('pageerror', (e) => errors.push(`${email}: ${e}`));
  page.on('dialog', (d) => d.accept());
  await page.goto(`${base}/sign-in`);
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill('getaway-demo');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByText(/Good (morning|afternoon|evening)/).waitFor({ timeout: 30000 });
  return { ctx, page };
}
const step = async (name, fn) => {
  try {
    await fn();
    console.log('✓', name);
  } catch (e) {
    console.log('✗', name, String(e).split('\n')[0]);
    await Promise.all(pages.map((p, i) => p.screenshot({ path: `${out}/fail-${i}.png`, fullPage: true }).catch(() => {})));
    throw e;
  }
};

const S = await signIn('sneha@demo.getaway.app');
const A = await signIn('arjun@demo.getaway.app');
const R = await signIn('rahul@demo.getaway.app');

await step('Sneha sees what she owes', async () => {
  await S.page.goto(`${base}/trip/${GOA}/expenses`);
  await S.page.getByText('You owe ₹8,445.95').first().waitFor({ timeout: 20000 });
  await S.page.getByText('3 payments settle everything').waitFor();
  await S.page.screenshot({ path: `${out}/m3-01-expenses.png`, fullPage: true });
});

await step('Sneha pays Arjun (QR + copy on web) and confirms', async () => {
  await S.page.getByText('You owe Arjun ₹8,445.95').waitFor();
  await S.page.getByRole('button', { name: 'Settle up' }).click();
  await S.page.getByText('arjun@okicici').waitFor();
  await S.page.getByRole('button', { name: 'Pay with a UPI app' }).click();
  await S.page.getByLabel(/UPI QR code to pay ₹8,445.95 to Arjun/).waitFor();
  await S.page.getByRole('button', { name: 'Copy UPI ID' }).waitFor();
  await S.page.screenshot({ path: `${out}/m3-02-qr.png` });
  await S.page.getByRole('button', { name: 'I’ve paid' }).click();
  await S.page.getByRole('button', { name: 'Yes, it went through' }).click();
  await S.page.getByText('Recorded').waitFor();
  await S.page.getByRole('button', { name: 'Done' }).click();
  await S.page.getByText('You’re all square').waitFor({ timeout: 10000 });
});

await step('Arjun confirms he received it', async () => {
  await A.page.goto(`${base}/trip/${GOA}/expenses`);
  await A.page.getByText('Sneha says they paid you ₹8,445.95').waitFor({ timeout: 30000 });
  await A.page.getByRole('button', { name: 'Received', exact: true }).click();
  await A.page.getByText('Sneha says they paid you').waitFor({ state: 'hidden', timeout: 10000 });
});

await step('Rahul adds ₹1,000 split three ways (exact paise)', async () => {
  await R.page.goto(`${base}/trip/${GOA}/expenses/new`);
  await R.page.getByRole('textbox', { name: /Amount/ }).fill('1000');
  await R.page.getByRole('textbox', { name: 'What for?' }).fill('Cab to the airport');
  await R.page.getByRole('checkbox', { name: 'Include Sneha' }).click();
  await R.page.getByText('₹333.34').waitFor();
  await R.page.getByText('₹333.33').first().waitFor();
  await R.page.screenshot({ path: `${out}/m3-03-split.png`, fullPage: true });
  await R.page.getByRole('button', { name: 'Add expense' }).click();
  await R.page.getByText('Cab to the airport').waitFor({ timeout: 10000 });
});

await step('Exact split must add up', async () => {
  await R.page.goto(`${base}/trip/${GOA}/expenses/new`);
  await R.page.getByRole('textbox', { name: /Amount/ }).fill('500');
  await R.page.getByRole('textbox', { name: 'What for?' }).fill('Snacks');
  await R.page.getByRole('radio', { name: 'Exact amounts' }).click();
  await R.page.getByRole('textbox', { name: 'Amount for Arjun' }).fill('300');
  await R.page.getByText('₹200 left to assign').waitFor();
  await R.page.goto(`${base}/trip/${GOA}/expenses`);
});

await new Promise((r) => setTimeout(r, 4000)); // let uploads land
console.log(JSON.stringify({ ok: true, errors: errors.slice(0, 10) }, null, 2));
await browser.close();
