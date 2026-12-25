/* Pictures of levels, to look at. Usage: node tests/shots.mjs <out folder> a1-30 f1-10 ...
   Writes one overview sheet per nine levels, and menu.png. Levels are taken four at a time. */
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_DIR || 'C:/AI projects/picture-book-maker/app/node_modules/playwright');
const [out, ...sets] = process.argv.slice(2);
const url = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html')).href;
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
const jobs = [], pics = {};
for (const s of sets){ const [, k, a, b] = s.match(/^(\w)(\d+)(?:-(\d+))?$/); for (let i = +a; i <= +(b || a); i++) jobs.push([k, i]); }
const todo = jobs.slice();
await Promise.all([0, 1, 2, 3].map(async n => {
  const page = await ctx.newPage();
  page.on('pageerror', e => { console.error('PAGE ERROR', e.message); process.exitCode = 1; });
  await page.goto(url); await page.waitForTimeout(200);
  if (!n) await page.screenshot({ path: path.join(out, 'menu.png') });
  for (let j; (j = todo.shift());){
    await page.evaluate(([k, i]) => { start(k, i - 1); bubbleT = 0; hintDone = i > 1; for (let n = 0; n < 9; n++) update(1 / 60); draw(); }, j);
    pics[j] = (await page.screenshot({ type: 'jpeg', quality: 88 })).toString('base64');
  }
}));
const sheet = await ctx.newPage(); await sheet.setViewportSize({ width: 1998, height: 1400 });
for (let n = 0; n < jobs.length; n += 9){
  const part = jobs.slice(n, n + 9);
  await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,666px)">${part.map(j => `<img width=666 height=466 src="data:image/jpeg;base64,${pics[j]}">`).join('')}`);
  await sheet.screenshot({ path: path.join(out, `sheet-${part[0].join('')}.png`) });
}
await browser.close();
