/* Smoothness check: measures the real game in a real browser.
   Usage: node tests/perf.mjs <file.html> [label]
   Needs a Playwright install; set PLAYWRIGHT_DIR to a node_modules/playwright folder. */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const dir = process.env.PLAYWRIGHT_DIR || 'C:/AI projects/picture-book-maker/app/node_modules/playwright';
const { chromium } = createRequire(import.meta.url)(dir);
const file = path.resolve(process.argv[2] || 'index.html');
const THROTTLE = +(process.env.THROTTLE || 6);

const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=0,0'] });
const ctx = await browser.newContext({ viewport: { width: 1080, height: 756 }, deviceScaleFactor: 2, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
const t0 = Date.now();
await page.goto(pathToFileURL(file).href);
await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const loadMs = Date.now() - t0;

const rows = [];
for (const [mode, i] of [['c', 9], ['c', 29], ['m', 9], ['m', 19]]) {
  rows.push(await page.evaluate(async ([mode, i]) => {
    doFail = () => {};                         // keep the long arm on screen for the whole measurement
    tryGrab = () => {};
    start(mode, i);
    resetArm(); arm.mode = 'extend';
    for (let k = 1; k <= 210; k++) {           // a long wiggly arm, about 1470 px
      const x = SHOULDER.x + k * 3.4, y = SHOULDER.y - 150 + Math.sin(k / 9) * 120;
      const p = arm.pts[arm.pts.length - 1];
      arm.pts.push({ x, y }); arm.len += Math.hypot(x - p.x, y - p.y);
    }
    const js = [], gaps = [];
    const u = update, d = draw; let cost = 0, prev = 0;
    update = dt => { const a = performance.now(); u(dt); cost += performance.now() - a; };
    draw = () => { const a = performance.now(); d(); cost += performance.now() - a; };
    await new Promise(done => {
      let n = 0;
      const tick = ts => {
        if (n > 10) { gaps.push(ts - prev); js.push(cost); }
        prev = ts; cost = 0;
        if (++n > 130) done(); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    update = u; draw = d;
    const q = (a, p) => +a.slice().sort((x, y) => x - y)[Math.floor(a.length * p)].toFixed(2);
    return { level: mode + (i + 1), jsMedian: q(js, .5), jsP95: q(js, .95), gapMedian: q(gaps, .5), gapP95: q(gaps, .95),
      fps: +(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)).toFixed(1), late: gaps.filter(g => g > 25).length };
  }, [mode, i]));
}
console.log(`${process.argv[3] || path.basename(file)}  (CPU slowed ${THROTTLE}x, 1080x756 at 2x)  load ${loadMs} ms, errors ${errors.length}`);
console.table(rows);
if (errors.length) console.log(errors);
await browser.close();
