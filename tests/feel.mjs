/* How the game feels under small hands: resting thumbs, slow frames, fingers that never lift, the screen edge.
   Runs the real game code in Node. Usage: node tests/feel.mjs */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { loadGame } from './harness.mjs';
const file = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html');
const setup = `
  const ev = (id, x, y) => ({ pointerId: id, clientX: x, clientY: y, preventDefault(){} });
  const down = (id, x, y) => cv.listeners.pointerdown(ev(id, x, y)), move = (id, x, y) => cv.listeners.pointermove(ev(id, x, y)), up = id => endPtr(ev(id, 0, 0));
  const wait = (s, dt = 1 / 60) => { for (let n = Math.round(s / dt); n > 0; n--) update(dt); };
  /* finger from a to b at v units a second, on a device that shows fps frames a second */
  const slide = (id, a, b, v = 700, fps = 60) => { const n = Math.max(1, Math.ceil(dist(a[0], a[1], b[0], b[1]) / v * fps));
    for (let i = 1; i <= n; i++){ move(id, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); update(Math.min(.033, 1 / fps)); } };
  /* an empty room for testing one rule */
  const room = L => { WORLDS.t = { list: [{ scene: 'garden', treats: [], things: [], friends: [], walls: [], blockers: [], gates: [], haz: [], ...L }] }; prog.t = { unlocked: 0, stars: {} }; };
`;
const tests = {
  'a resting thumb does not block the playing finger': `
    start('a', 0); wait(.5); down(1, 60, 660); wait(.6); down(2, 200, 480); slide(2, [200, 480], [410, 300]); wait(.3); check(G.gates[0].open, 'the key was not taken');`,
  'a thumb that was down first and a finger that only then starts to move': `
    start('a', 0); wait(.5); down(1, 60, 660); down(2, 200, 480); wait(.1); slide(2, [200, 480], [410, 300]); wait(.3); check(G.gates[0].open, 'the key was not taken');`,
  'the same on a star path': `
    start('s', 0); wait(.3); down(1, 60, 660); wait(.6); const c = G.grid.cells; down(2, c[0].x, c[0].y); slide(2, [c[0].x, c[0].y], [c[1].x, c[1].y]); check(G.grid.path.length > 1, 'no star lit');`,
  'a palm put down while playing does not steal the arm': `
    start('a', 0); wait(.5); down(1, 200, 480); slide(1, [200, 480], [400, 420]); wait(.8); const x = hand().x; down(2, 900, 660); wait(.3); move(2, 906, 664); wait(.3);
    check(arm.mode === 'extend' && Math.abs(hand().x - x) < 5, 'the arm moved'); up(2); slide(1, [400, 420], [410, 300]); check(G.gates[0].open, 'the first finger lost the arm');`,
  'feeding a pal never also bumps, on fast and slow devices': `
    let bad = 0, fed = 0;
    for (const fps of [60, 40, 30, 20]) for (let n = 0; n < 60; n++){
      start('a', 10); const h = cur()[li].haz.find(h => h.type === 'pal'), from = [h.x - 330, h.y - 150 + n]; wait(.2);
      cur()[li].haz.length = 1; cur()[li].haz[0] = h; held = G.things.find(o => o.t === h.wants); const f = held;
      down(1, 200, 480); held = f; slide(1, [200, 480], [h.x - 40, h.y - 90], 500 + n * 10, fps); if (h.fed){ fed++; if (arm.mode === 'fail') bad++; } up(1); wait(.8);
    }
    check(fed > 150, 'only fed ' + fed); check(!bad, bad + ' of ' + fed + ' feeds also bumped');`,
  'the right food is welcome from every side, the wrong food and the bare hand are not': `
    for (const [what, ok] of [['fish', true], ['bone', false], [null, false]]) for (const from of [[500, 500], [440, 300], [600, 120]]){
      start('a', 12); const cat = cur()[li].haz[0]; wait(.2); beginStretch(); held = G.things.find(o => o.t === what) || null; arm.pts.push({ x: from[0], y: from[1] }); arm.pts.push({ x: 529, y: 432 }); collide();
      check((arm.mode === 'fail') === !ok, (what || 'bare hand') + ' ' + arm.mode); arm.mode = 'idle'; }`,
  'after one treat is home the finger can go straight on to the next': `
    room({ treats: [tr('donut', 430, 250, 'shelf'), tr('cookie', 850, 452, 'table')], armMax: 4200 }); start('t', 0); wait(.3); const [a] = G.treats.map(treatCenterOf); down(1, 200, 480); slide(1, [200, 480], [a.x, a.y]); wait(1.2); check(G.treats.some(o => o.got), 'first treat not home');
    slide(1, [a.x, a.y], [a.x - 90, a.y + 40], 300); check(arm.mode === 'extend', 'arm is ' + arm.mode);`,
  'after a bump the arm waits until the finger comes back to the child': `
    start('a', 2); wait(.3); down(1, 200, 480); slide(1, [200, 480], [573, 210]); wait(1.2); check(arm.mode === 'idle', 'no bump');
    slide(1, [573, 210], [520, 260]); check(arm.mode === 'idle', 'it shot off again'); slide(1, [520, 260], [200, 500]); slide(1, [200, 500], [260, 440]); check(arm.mode === 'extend', 'arm is ' + arm.mode);`,
  'a finger along the bottom edge still leads the hand': `
    start('f', 0); wait(.3); down(1, 200, 520); slide(1, [200, 520], [230, 690]); slide(1, [230, 690], [640, 690]); wait(.3); check(hand().x > 600, 'hand stuck at ' + Math.round(hand().x));`,
  'a friend takes any food in the bubble, in any order': `
    for (const order of [['honey', 'cupcake'], ['cupcake', 'honey']]){
      start('f', 7); const f = G.friends[0]; wait(.2);
      for (const food of order){ beginStretch(); held = G.things.find(o => o.t === food); const s = feedSpot(f); arm.pts.push({ x: s.x - 60, y: s.y }); touchThings(); check(!(f.nope > 0), food + ' was refused'); resetArm(); arm.mode = 'idle'; }
      check(win, 'not finished after both foods');
    }`,
  'food nobody wants is still refused, and food is not counted twice': `
    start('f', 7); const f = G.friends[0]; beginStretch(); held = G.things.find(o => o.t === 'banana'); const s = feedSpot(f); arm.pts.push({ x: s.x - 60, y: s.y }); touchThings(); check(f.nope > 0 && goalsLeft() === 2, 'banana accepted');`,
  'the firefly still helps while the wrong food is in the hand': `
    start('f', 7); wait(.2); down(1, 200, 480); held = G.things.find(o => o.t === 'banana'); stuckN = 3; guideAge = 9; const keep = held; update(1 / 60); check(held === keep, 'lost the food'); check(guide && guide.pts.length > 2, 'no firefly');`,
  'food nobody wants is swapped on the way, wanted food is kept': `
    start('a', 12); const [bone, fish] = G.things; beginStretch(); held = bone; arm.pts.push({ x: fish.x, y: fish.y }); touchThings(); check(held === fish && !bone.got, 'not swapped');
    arm.pts.push({ x: bone.x, y: bone.y }); touchThings(); check(held === fish, 'good food was lost');`,
  'a key can be picked up with food in the hand': `
    start('a', 29); const k = G.things.find(o => o.k === 'key'); beginStretch(); held = G.things.find(o => o.k === 'item'); arm.pts.push({ x: k.x, y: k.y }); touchThings(); check(k.got && held, 'key not taken');`,
  'star path: a dead end soon shows how to back up': `
    start('s', 1); const c = G.grid.cells; const go = q => trailTouch(q); go(c[1]); go(c[4]); go(c[3]); check(!c[3].near.some(q => !q.on) && starsLeft(G.grid), 'not a dead end'); wait(6.5); check(guide, 'no help');`,
  'sharpness: keeps the last step that helped, goes back when none did': `
    const feed = ms => { for (let n = 0; n < 90; n++) watchSpeed(ms); };
    const again = () => { Object.assign(speed, { n: 0, sum: 0, before: 0, off: false }); quality = 1; };
    again(); feed(50); feed(33); feed(33); check(speed.off && Math.abs(quality - .72) < .01, 'ended at ' + quality);
    again(); feed(33); feed(33); check(speed.off && quality === 1, 'battery saver ended at ' + quality);
    again(); feed(16.7); check(quality === 1 && !speed.off, 'touched a fast device');`,
};
let bad = 0;
for (const [name, code] of Object.entries(tests)){
  try { loadGame(file).run(`(() => { const check = (ok, why) => { if (!ok) throw new Error(why); }; ${setup} ${code} })()`); console.log('ok   ', name); }
  catch (e) { bad++; console.log('FAIL ', name, '\n       ', e.message); }
}
assert.equal(bad, 0, `${bad} of ${Object.keys(tests).length} failed`);
console.log(`${Object.keys(tests).length} of ${Object.keys(tests).length} passed`);
