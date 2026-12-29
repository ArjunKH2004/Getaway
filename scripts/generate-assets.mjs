// Renders app icon, Android adaptive icon layers, splash and favicon from the logo mark.
// Usage: node scripts/generate-assets.mjs   (needs Playwright + Chromium)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
import { writeFileSync } from 'node:fs';

const INK = '#111111';
const WARM = '#F7F4F0';
const SUN = '#CB6541';
// The mark from docs/design/logo-mark-*.svg (145×145 artboard), without the tile.
const mark = (fg) => `
  <path d="M25.2819 93.0883H44.2508C44.5019 93.0883 44.7437 92.9939 44.9283 92.8239L71.856 68.0221C74.2562 65.8114 77.4 64.5842 80.6632 64.5842L87.211 64.5842C88.1218 64.5842 88.5584 63.4657 87.8885 62.8486L79.1724 54.8207C74.9612 50.942 68.479 50.942 64.2679 54.8207L24.6044 91.3528C23.9345 91.9699 24.3711 93.0883 25.2819 93.0883Z" fill="${fg}"/>
  <path d="M120.72 93.0883H101.141C99.6351 93.0883 98.1841 92.5219 97.0763 91.5016L87.1444 82.3538C86.0957 81.3879 85.4991 80.0272 85.4991 78.6015C85.4991 77.1528 86.115 75.7724 87.1932 74.8048L91.0407 71.3519C92.7868 69.7849 95.4379 69.8021 97.1636 71.3915L120.72 93.0883Z" fill="${fg}"/>
  <circle cx="103.22" cy="58.4568" r="6.5" fill="${SUN}"/>`;

// scale: how much of the canvas the 145 artboard occupies (1 = full).
function svg({ size, bg, fg, scale = 1, sun = true }) {
  const box = 145 / scale;
  const off = (box - 145) / 2;
  const m = sun ? mark(fg) : mark(fg).replace(SUN, fg);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-off} ${-off + 0.5} ${box} ${box}">
    ${bg ? `<rect x="${-off}" y="${-off}" width="${box}" height="${box + 1}" fill="${bg}"/>` : ''}${m}</svg>`;
}

const outputs = [
  ['assets/icon.png', svg({ size: 1024, bg: WARM, fg: INK, scale: 1.0 })],
  ['assets/android-icon-foreground.png', svg({ size: 1024, bg: null, fg: INK, scale: 0.62 })],
  ['assets/android-icon-background.png', svg({ size: 1024, bg: WARM, fg: WARM, scale: 1, sun: false })],
  ['assets/android-icon-monochrome.png', svg({ size: 1024, bg: null, fg: '#000000', scale: 0.62, sun: false })],
  ['assets/splash-icon.png', svg({ size: 1024, bg: null, fg: INK, scale: 1 })],
  ['assets/splash-icon-dark.png', svg({ size: 1024, bg: null, fg: WARM, scale: 1 })],
  ['assets/favicon.png', svg({ size: 96, bg: WARM, fg: INK, scale: 1.05 })],
  ['assets/notification-icon.png', svg({ size: 96, bg: null, fg: '#FFFFFF', scale: 1.1, sun: false })],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, markup] of outputs) {
  const size = Number(/width="(\d+)"/.exec(markup)[1]);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
  const buf = await page.locator('svg').screenshot({ omitBackground: true });
  writeFileSync(file, buf);
  console.log('wrote', file, size);
}
await browser.close();
