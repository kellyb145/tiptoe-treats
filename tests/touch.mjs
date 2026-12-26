/* Real finger touches (Chrome touch events) at iPad size on the real page: menu, levels, bump, retry, win, saving.
   Usage: node tests/touch.mjs [out folder for pictures] */
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_DIR || 'C:/AI projects/picture-book-maker/app/node_modules/playwright');
const out = process.argv[2], url = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html')).href;
const browser = await chromium.launch({ channel: 'chrome' });
async function open(size, save, hash = ''){
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  if (save) await ctx.addInitScript(s => { if (!localStorage.getItem('tiptoe-v2')) for (const k in s) localStorage.setItem(k, s[k]); }, save);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url + hash);
  const cdp = await ctx.newCDPSession(page);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const css = async p => page.evaluate(p => { const r = cv.getBoundingClientRect(); return [r.left + p.x * r.width / W, r.top + p.y * r.height / H]; }, p);
  const drag = async (pts, ms = 12) => {
    await send('touchStart', [await css(pts[0])]);
    for (let i = 1; i < pts.length; i++){ const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 14)); for (let k = 1; k <= n; k++){ await send('touchMove', [await css({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n })]); await page.waitForTimeout(ms); } }
    await page.waitForTimeout(120);
  };
  const shot = n => out ? page.screenshot({ path: path.join(out, `${n}.png`) }) : 0;
  return { page, errors, send, drag, lift: () => send('touchEnd', []), shot, ctx };
}
const oldSave = { 'tiptoe-v2': JSON.stringify({ c: { unlocked: 12, stars: { 0: 3, 1: 3, 11: 3 } }, m: { unlocked: 4, stars: { 0: 3 } } }), 'tiptoe-avatar': 'girl' };
const tests = {
  async 'old saved progress is kept and new worlds start open'(){
    const g = await open({ width: 1080, height: 810 }, oldSave);
    const p = await g.page.evaluate(() => ({ c: prog.c.unlocked, s: Object.keys(prog.c.stars).length, m: prog.m.unlocked, a: prog.a.unlocked, avatar }));
    assert.deepEqual(p, { c: 12, s: 3, m: 4, a: 0, avatar: 'girl' });
    await g.shot('1-menu'); await g.page.tap('[data-world=c]'); await g.page.waitForTimeout(100); await g.shot('2-levels');
    assert.equal(await g.page.locator('.lv:not(.locked)').count(), 14);           // 13 as before, and the first hard one
    assert.equal(await g.page.locator('.lv.hard:not(.locked)').count(), 1); assert.equal(await g.page.locator('.lv').count(), 50);
    return g;
  },
  async 'key, door, treat, win, next level, saved'(){
    const g = await open({ width: 1080, height: 810 });
    await g.page.tap('[data-world=a]'); await g.page.locator('.lv').first().tap({ force: true });
    await g.drag([{ x: 200, y: 500 }, { x: 560, y: 470 }, { x: 700, y: 470 }]);              // straight at the door
    assert.equal(await g.page.evaluate(() => G.gates[0].open), false); assert.ok(await g.page.evaluate(() => G.gates[0].shake > 0));
    await g.shot('3-door'); await g.lift(); await g.page.waitForTimeout(500);
    await g.drag([{ x: 200, y: 480 }, { x: 410, y: 300 }]); assert.equal(await g.page.evaluate(() => G.gates[0].open), true);
    await g.drag([{ x: 410, y: 300 }]).catch(() => {}); await g.lift(); await g.page.waitForTimeout(500);
    await g.drag([{ x: 200, y: 480 }, { x: 600, y: 450 }, { x: 820, y: 410 }]); await g.lift(); await g.page.waitForSelector('#winov:not(.hidden)', { timeout: 4000 });
    await g.shot('4-win'); await g.page.tap('#nextBtn'); assert.equal(await g.page.evaluate(() => li), 1);
    assert.equal(await g.page.evaluate(() => JSON.parse(localStorage['tiptoe-v2']).a.unlocked), 1);
    return g;
  },
  async 'bump is gentle and quick, pressing early still counts, a palm does not steal the arm'(){
    const g = await open({ width: 1080, height: 810 });
    await g.page.evaluate(() => start('a', 2));
    await g.drag([{ x: 200, y: 480 }, { x: 573, y: 210 }]);
    assert.equal(await g.page.evaluate(() => G.falls), 1); await g.shot('5-bump'); await g.lift();
    await g.send('touchStart', [[300, 400]]); await g.page.waitForTimeout(900);
    assert.equal(await g.page.evaluate(() => arm.mode), 'extend');
    await g.send('touchMove', [[330, 420]]); await g.page.waitForTimeout(200);                 // playing, so a palm may not take over
    const before = await g.page.evaluate(() => hand().x);
    await g.send('touchStart', [[330, 420], [900, 700]]); await g.page.waitForTimeout(200);
    assert.ok(Math.abs(await g.page.evaluate(() => hand().x) - before) < 5);
    await g.lift(); return g;
  },
  async 'a bump puts the coins and doors back too, then the level still works'(){
    const g = await open({ width: 1080, height: 810 });
    await g.page.evaluate(() => { WORLDS.a.list[WORLDS.a.hard] = { scene: 'garden', emoji: 'x', hard: true, treats: [tr('donut', 830, 452, 'table')], haz: [hop(420, 140, 420, 141, 1)], walls: [[620, 0, 26, 340]], blockers: [{ x: 620, y: 0, w: 26, h: 340, kind: 'wall' }], gates: [makes(5, 620, 340, 26, 275)], things: [num(2, 400, 420), num(3, 500, 480)] }; });
    await g.page.tap('[data-world=a]'); await g.page.locator('.lv.hard').first().tap({ force: true });
    const got = () => g.page.evaluate(() => G.things.map(o => o.got) + ' ' + G.gates[0].open);
    await g.drag([{ x: 200, y: 480 }, { x: 400, y: 420 }]); assert.equal(await got(), 'true,false false');
    await g.drag([{ x: 400, y: 420 }, { x: 420, y: 180 }]); assert.equal(await g.page.evaluate(() => G.falls), 1); await g.lift(); await g.page.waitForTimeout(900);
    assert.equal(await got(), 'false,false false'); assert.equal(await g.page.evaluate(() => arm.mode), 'idle'); await g.shot('5b-again');
    await g.drag([{ x: 200, y: 480 }, { x: 400, y: 420 }, { x: 500, y: 480 }, { x: 640, y: 480 }, { x: 820, y: 410 }]); await g.lift(); await g.page.waitForSelector('#winov:not(.hidden)', { timeout: 4000 });
    assert.equal(await g.page.evaluate(() => { const p = JSON.parse(localStorage['tiptoe-v2']).a; return [p.unlocked, p.stars[WORLDS.a.hard] > 0, canPlay('a', WORLDS.a.hard + 1)].join(); }), '0,true,true'); return g;
  },
  async 'every hard level draws, and #all opens every level'(){
    const g = await open({ width: 1080, height: 810 }, null, '#all');
    for (const k of 'cmafs'){ await g.page.tap(`[data-world=${k}]`); assert.equal(await g.page.locator('.lv.locked').count(), 0); assert.ok(await g.page.evaluate(() => { const b = document.querySelector('.lv:last-child').getBoundingClientRect(); return b.width >= 44 && b.height >= 44; }), 'buttons too small'); await g.shot(`9-levels-${k}`);
      await g.page.evaluate(k => { for (let i = WORLDS[k].hard; i < WORLDS[k].list.length; i++){ start(k, i); for (let n = 0; n < 40; n++) update(1 / 60); draw(); } }, k); await g.page.tap('#homeBtn'); await g.page.waitForTimeout(80); if (await g.page.locator('[data-world=c]').isVisible() === false) await g.page.reload(); }
    return g;
  },
  async 'dragging back pulls the arm in'(){
    const g = await open({ width: 1080, height: 810 });
    await g.page.evaluate(() => start('m', 0));
    await g.drag([{ x: 190, y: 500 }, { x: 300, y: 250 }, { x: 420, y: 200 }]); const long = await g.page.evaluate(() => arm.len);
    for (const p of [[300, 250], [190, 480]]) { const [x, y] = await g.page.evaluate(p => { const r = cv.getBoundingClientRect(), h = hand(); window._h = { x: h.x, y: h.y }; return [r.left + p[0] * r.width / W, r.top + p[1] * r.height / H]; }, p);
      const h = await g.page.evaluate(() => { const r = cv.getBoundingClientRect(); return [r.left + _h.x * r.width / W, r.top + _h.y * r.height / H]; });
      for (let k = 1; k <= 20; k++){ await g.send('touchMove', [[h[0] + (x - h[0]) * k / 20, h[1] + (y - h[1]) * k / 20]]); await g.page.waitForTimeout(12); } }
    await g.page.waitForTimeout(200); const short = await g.page.evaluate(() => arm.len);
    assert.ok(short < long * .35, `${long} -> ${short}`); await g.lift(); return g;
  },
  async 'feeding a friend, then the firefly after three tries that got nowhere'(){
    const g = await open({ width: 1180, height: 820 });
    await g.page.evaluate(() => start('f', 0));
    await g.drag([{ x: 200, y: 480 }, { x: 440, y: 260 }]); assert.equal(await g.page.evaluate(() => held && held.t), 'carrot'); await g.lift(); await g.page.waitForTimeout(500);
    await g.page.evaluate(() => { start('a', 10); stuckN = 3; }); await g.page.waitForTimeout(3000);
    assert.ok(await g.page.evaluate(() => guide && guide.pts.length > 2)); await g.shot('6-firefly');
    await g.page.evaluate(() => start('f', 0));
    await g.drag([{ x: 200, y: 480 }, { x: 440, y: 260 }, { x: 800, y: 540 }]); await g.lift();
    await g.page.waitForSelector('#winov:not(.hidden)', { timeout: 4000 }); return g;
  },
  async 'star path: light, back up, letting go keeps it, win'(){
    const g = await open({ width: 1080, height: 810 });
    await g.page.evaluate(() => start('s', 1));
    const at = i => g.page.evaluate(i => ({ x: G.grid.cells[i].x, y: G.grid.cells[i].y }), i);
    const c = []; for (let i = 0; i < 5; i++) c.push(await at(i));                           // S * * / * *
    await g.drag([c[0], c[1], c[2]]); assert.equal(await g.page.evaluate(() => starsLeft(G.grid)), 2); await g.shot('7-star');
    await g.lift(); await g.page.waitForTimeout(200); assert.equal(await g.page.evaluate(() => G.grid.path.length), 3);
    await g.drag([c[0]]); assert.equal(await g.page.evaluate(() => G.grid.path.length), 1); await g.lift();
    await g.drag([c[0], c[3], c[4], c[1], c[2]]); await g.lift(); await g.page.waitForSelector('#winov:not(.hidden)', { timeout: 4000 }); return g;
  },
  async 'fits a small phone; nothing runs behind the menu; damaged save still opens'(){
    const g = await open({ width: 667, height: 375 }, { 'tiptoe-v2': '{"c":{"unlocked":"x","stars":7},"m":null}' });
    await g.shot('8-phone'); assert.equal(await g.page.evaluate(() => prog.c.unlocked), 0);
    await g.page.evaluate(() => { start('c', 0); }); await g.page.waitForTimeout(200); assert.equal(await g.page.evaluate(() => looping), true);
    await g.page.tap('#homeBtn'); await g.page.waitForTimeout(150); assert.equal(await g.page.evaluate(() => looping), false); return g;
  },
};
let bad = 0;
await Promise.all(Object.entries(tests).map(async ([name, fn]) => {
  try { const g = await fn(); assert.deepEqual(g.errors, []); console.log('ok   ', name); await g.ctx.close(); }
  catch (e) { bad++; console.log('FAIL ', name, '\n      ', e.message.split('\n').slice(0, 6).join('\n       ')); }
}));
await browser.close();
process.exit(bad ? 1 : 0);
