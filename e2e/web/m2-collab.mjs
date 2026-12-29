// Milestone 2: two people plan together; one goes offline, edits, comes back and merges.
// Needs the local stack + seed. Usage: PLAYWRIGHT_PATH=... node e2e/web/m2-collab.mjs <baseUrl> <outDir>
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const [base = 'http://localhost:8081', out = '.'] = process.argv.slice(2);
const MUNNAR = 'c0000000-0000-4000-8000-000000000002';
const browser = await chromium.launch();
const errors = [];

async function signIn(email) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${email}: ${e}`));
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
    await Promise.all(pages.map((p, i) => p.screenshot({ path: `${out}/fail-${i}.png` }).catch(() => {})));
    throw e;
  }
};

const A = await signIn('arjun@demo.getaway.app');
const B = await signIn('priya@demo.getaway.app');
const pages = [A.page, B.page];
const ideaTitle = `Mattupetty boating ${Date.now() % 100000}`;
const cardOf = (page) => page.getByTestId(`idea:${ideaTitle}`);

await step('Arjun opens Getaway Home', async () => {
  await A.page.goto(`${base}/trip/${MUNNAR}`);
  await A.page.getByText('What’s next?').waitFor({ timeout: 20000 });
  await A.page.screenshot({ path: `${out}/m2-01-getaway-home.png`, fullPage: true });
});

await step('Arjun adds an idea', async () => {
  await A.page.goto(`${base}/trip/${MUNNAR}/ideas`);
  await A.page.getByRole('button', { name: 'Add an idea' }).click();
  await A.page.getByRole('radio', { name: 'Anything' }).click();
  await A.page.getByRole('textbox', { name: 'Idea' }).fill(ideaTitle);
  await A.page.getByRole('button', { name: 'Add idea' }).click();
  await A.page.getByText(ideaTitle).waitFor();
});

await step('Priya sees it sync and votes yes', async () => {
  await B.page.goto(`${base}/trip/${MUNNAR}/ideas`);
  const card = B.page.getByText(ideaTitle);
  await card.waitFor({ timeout: 20000 });
  await cardOf(B.page).getByRole('button', { name: /^Yes, 0 votes/ }).click();
  await cardOf(B.page).getByText('Yes: Priya').waitFor({ timeout: 10000 });
});

await step('Arjun sees the vote and approves as organizer', async () => {
  await cardOf(A.page).getByText('Yes: Priya').waitFor({ timeout: 20000 });
  await A.page.getByRole('button', { name: `More options for ${ideaTitle}` }).click();
  await A.page.getByRole('button', { name: 'Approve as organizer' }).click();
  await cardOf(A.page).getByText('Agreed · organizer').waitFor();
  await A.page.screenshot({ path: `${out}/m2-02-ideas.png`, fullPage: true });
});

await step('Arjun adds it to Day 2', async () => {
  await cardOf(A.page).getByRole('button', { name: 'Add to plan' }).click();
  await A.page.getByRole('button', { name: /^Day 2/ }).click();
  await A.page.getByText('Which day?').waitFor({ state: 'hidden', timeout: 10000 });
  await A.page.waitForTimeout(1000); // let the local write commit before reloading the page
  await A.page.goto(`${base}/trip/${MUNNAR}`);
  await A.page.getByText(ideaTitle).waitFor({ timeout: 10000 });
});

await step('Priya sees the plan change', async () => {
  await B.page.goto(`${base}/trip/${MUNNAR}`);
  await B.page.getByText(ideaTitle).waitFor({ timeout: 20000 });
});

await step('Priya goes offline and adds a to-do (pending)', async () => {
  await B.page.goto(`${base}/trip/${MUNNAR}/todos`);
  await B.page.getByText('Book travel').waitFor({ timeout: 20000 });
  await B.ctx.setOffline(true);
  await B.page.getByRole('textbox', { name: 'New to-do' }).fill('Buy rain jackets');
  await B.page.getByRole('button', { name: 'Add', exact: true }).click();
  await B.page.getByText('Buy rain jackets').waitFor();
  await B.page.getByText('Pending').first().waitFor({ timeout: 10000 });
  await B.page.screenshot({ path: `${out}/m2-03-offline-pending.png`, fullPage: true });
});

await step('Arjun adds a to-do meanwhile', async () => {
  await A.page.goto(`${base}/trip/${MUNNAR}/todos`);
  await A.page.getByRole('textbox', { name: 'New to-do' }).fill('Book the jeep');
  await A.page.getByRole('button', { name: 'Add', exact: true }).click();
  await A.page.getByText('Book the jeep').waitFor();
});

await step('Priya reconnects: both to-dos merge on both sides', async () => {
  await B.ctx.setOffline(false);
  await B.page.getByText('Book the jeep').waitFor({ timeout: 45000 });
  await A.page.getByText('Buy rain jackets').waitFor({ timeout: 45000 });
  await B.page.waitForFunction(() => !document.body.innerText.includes('Pending'), null, { timeout: 30000 });
  await B.page.screenshot({ path: `${out}/m2-04-merged.png`, fullPage: true });
});

console.log(JSON.stringify({ ok: true, errors: errors.slice(0, 10) }, null, 2));
await browser.close();
