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
  'a bump starts the whole level again, in every world that has bumps': `
    for (const [k, i] of [['c', 32], ['c', 48], ['m', 25], ['a', 14], ['a', 29], ['a', 44], ['f', 9], ['f', 28]]){
      start(k, i); const L = cur()[li], name = k + (i + 1); wait(1.3); const look = () => JSON.stringify([G.treats.map(o => o.got), G.things.map(o => o.got), G.gates.map(g => [g.open, g.have.length, g.left]), G.friends.map(f => wishes(f).length), L.haz.map(h => [h.fed, h.x])]);
      start(k, i); const fresh = look(); wait(2.2);
      for (const o of [...G.treats.slice(1), ...G.things]) o.got = true; for (const g of G.gates){ g.open = g.want = !g.on; g.openT = 1; } for (const h of L.haz) if (h.type === 'pal') h.fed = true;
      for (const f of G.friends) f.ate[0] = true; check(look() !== fresh, name + ' nothing was changed'); beginStretch(); arm.pts.push({ x: 300, y: 300 }); doFail(L.haz[0]); check(arm.mode === 'fail', name + ' no bump'); wait(1.6);
      for (const h of L.haz) h._c = null; check(arm.mode === 'idle', name + ' arm is ' + arm.mode); check(JSON.stringify(JSON.parse(look()).slice(0, 4)) === JSON.stringify(JSON.parse(fresh).slice(0, 4)), name + ' is not back at the start: ' + look()); check(t < 1.6, name + ' the clock ran on'); check(!held && !carried && !win, name + ' something in the hand');
      check(!L.haz.some(h => h.fed), name + ' an animal is still fed');
    }`,
  'the reset is quick and the next go can start at once': `
    start('a', 2); wait(.3); down(1, 200, 480); slide(1, [200, 480], [573, 210]); check(arm.mode === 'fail', 'no bump'); up(1); let s = 0; while (arm.mode !== 'idle' && s < 3){ update(1 / 60); s += 1 / 60; }
    check(s < .9, 'took ' + s.toFixed(2) + ' s'); down(1, 200, 480); slide(1, [200, 480], [260, 440]); check(arm.mode === 'extend', 'arm is ' + arm.mode);`,
  'a bump right after a wrong letter does not leave the arm waiting': `
    room({ gates: [spell('cat', 640, 330, 26, 285)], things: [tok('c', 520, 150), tok('a', 300, 200), tok('t', 520, 450)] }); start('t', 0); wait(.2); wrongStep([], 300, 200); check(arm.wait, 'not waiting'); freshLevel(); check(!arm.wait, 'still waiting');`,
  'letters: right order opens, a wrong one puts only the word back': `
    room({ gates: [spell('cat', 640, 330, 26, 285)], things: [tok('c', 520, 150), tok('a', 300, 200), tok('t', 520, 450), key('y', 800, 200)] }); start('t', 0); const [c, a, tt, k] = G.things, take = o => { resetArm(); beginStretch(); arm.pts.push({ x: o.x, y: o.y }); touchThings(); };
    take(k); take(c); check(c.got, 'c not taken'); take(tt); check(!c.got && !tt.got && k.got, 'the word did not go back, or the key did'); wait(1.5); take(c); take(a); check(!G.gates[0].want && !G.gates[0].open, 'open too early'); take(tt); wait(.2); check(G.gates[0].open, 'cat does not open the door');`,
  'sums: any way of making the number opens, one that can not does not': `
    room({ gates: [makes(9, 640, 330, 26, 285)], things: [num(4, 520, 150), num(5, 300, 200), num(6, 520, 450), num(3, 430, 300), num(8, 300, 350)] }); start('t', 0); const n = G.things, take = o => { resetArm(); beginStretch(); arm.pts.push({ x: o.x, y: o.y }); touchThings(); };
    take(n[4]); check(!n[4].got, '8 can never make 9 here'); wait(1.5); take(n[3]); take(n[2]); wait(.2); check(G.gates[0].open, '3 + 6'); start('t', 0); take(G.things[0]); take(G.things[1]); wait(.2); check(G.gates[0].open, '4 + 5');`,
  'a button swaps its doors, a clock door shuts by itself but never on the arm': `
    room({ gates: [flip(false, 500, 0, 26, 615), flip(true, 700, 0, 26, 615), timed(3, 850, 0, 26, 615)], things: [btn(300, 200), clock(300, 400)] }); start('t', 0); const [b, c] = G.things, take = o => { resetArm(); beginStretch(); arm.pts.push({ x: o.x, y: o.y }); touchThings(); };
    take(b); resetArm(); arm.mode = 'idle'; wait(.4); check(G.gates[0].open && !G.gates[1].open, 'the doors did not swap'); take(c); resetArm(); arm.mode = 'idle'; wait(1); check(G.gates[2].open, 'clock door shut'); wait(3); check(!G.gates[2].open, 'clock door stayed open');
    take(c); resetArm(); wait(.3); beginStretch(); arm.pts.push({ x: 863, y: 300 }, { x: 930, y: 300 }); G.gates[2].left = .1; for (let n = 0; n < 30; n++) update(1 / 60); check(G.gates[2].open, 'it shut on the arm');`,
  'a treat with a bell wakes everyone, a bump lets them sleep again': `
    room({ treats: [tr('cookie', 400, 230, 'shelf', { bell: true }), tr('donut', 880, 230, 'shelf')], haz: [guard('rusty', 640, 3, 2, 0, 110)] }); start('t', 0); wait(.1); const a = treatCenterOf(G.treats[0]); beginStretch(); arm.pts.push({ x: a.x, y: a.y }); tryGrab(); check(G.awakeT > 0, 'no bell'); wait(2); check(hazState(WORLDS.t.list[0].haz[0]) === 'active', 'still asleep');
    doFail(WORLDS.t.list[0].haz[0]); wait(1.6); check(!G.awakeT && hazState(WORLDS.t.list[0].haz[0]) === 'safe', 'still awake');`,
  'a tap on a friend with a word reads it out': `
    room({ friends: [reads('cat', 870, 615, 'fish')], things: [{ k: 'item', t: 'fish', x: 400, y: 300 }] }); start('t', 0); let said = ''; const V = window.speechSynthesis, U = globalThis.SpeechSynthesisUtterance;
    globalThis.SpeechSynthesisUtterance = function(x){ this.text = x; }; window.speechSynthesis = { cancel(){}, getVoices: () => [], speak: u => { said = u.text; } }; muted = false; down(1, 800, 480); up(1); window.speechSynthesis = V; globalThis.SpeechSynthesisUtterance = U; check(said === 'fish', 'said ' + said);`,
  'a dead end on every star level: the firefly shows the way back and nothing breaks': `
    let seed = 5; const rnd = n => (seed = seed * 48271 % 2147483647) % n;
    for (let i = 0; i < WORLDS.s.list.length; i++) for (let k = 0; k < 4; k++){ start('s', i); const g = G.grid; let w;
      while ((w = waysOn(g)).length && starsLeft(g)){ const c = w[rnd(w.length)]; c.on = true; g.path.push(c); }
      if (!starsLeft(g)) continue; wait(14); check(!!guide && guide.pts.length > 1, 'no firefly on s' + (i + 1)); }`,
  'one mistake in a frame does not stop the clock for good': `
    let asked = 0; const old = requestAnimationFrame; globalThis.requestAnimationFrame = () => { asked++; }; const u = update; update = () => { throw new Error('test'); };
    state = 'play'; let hit = false; try { loop(1000); } catch (e) { hit = true; } update = u; globalThis.requestAnimationFrame = old; check(hit && asked === 1, 'the next frame was not asked for');`,
  'brushing past a wrong block is not a mistake, putting the hand on it is': `
    room({ treats: [tr('cookie', 900, 230, 'none')], gates: [spell('cat', 800, 100, 26, 200)], things: [tok('t', 420, 400), tok('c', 420, 250), tok('a', 600, 300)] }); start('t', 0);
    down(1, 200, 480); slide(1, [200, 480], [378, 480]); slide(1, [378, 480], [378, 330]); wait(.5); check(G.wrongs === 0 && hand().y < 360, 'a brush counted'); slide(1, [378, 330], [420, 400]); wait(.5); check(G.wrongs === 1, 'the hand on it did not count');`,
  'a wrong sum of treats calms the bell again': `
    room({ sum: 5, treats: [tr('donut', 400, 230, 'none', { n: 3 }), tr('cookie', 400, 400, 'none', { n: 4, bell: true }), tr('candy', 700, 300, 'none', { n: 2 })], haz: [guard('rusty', 850, 3, 2, 0, 60)] }); start('t', 0);
    for (const [x, y] of [[400, 400], [400, 230]]){ down(1, 200, 480); slide(1, [200, 480], [x, y]); wait(.3); up(1); wait(2); } check(G.wrongs === 1, 'wrongs ' + G.wrongs); check(!G.awakeT, 'still awake');`,
  'a drag that starts on a friend still moves the arm': `
    room({ friends: [reads('cat', 870, 615, 'fish')], things: [{ k: 'item', t: 'fish', x: 400, y: 300 }] }); start('t', 0); down(1, 800, 480); wait(.2); check(arm.mode === 'idle', 'a tap moved the arm'); slide(1, [800, 480], [600, 420]); wait(.5); check(hand().x > 300, 'the arm did not come'); up(1);`,
  'the hard levels start open, and the old progress does not change': `
    prog.a = { unlocked: 3, stars: { 0: 3, 1: 2 } }; for (const k of 'cmafs'){ const h = WORLDS[k].hard; check(h > 0 && WORLDS[k].list.length === h + 20, k + ' has no 20 hard levels'); check(canPlay(k, h) && !canPlay(k, h + 1), k + ' opens wrongly'); check(WORLDS[k].list.every((l, i) => !!l.hard === i >= h), k + ' marks'); }
    check(canPlay('a', 3) && !canPlay('a', 4), 'old levels opened'); prog.a.stars[30] = 3; check(canPlay('a', 31), 'the second hard level stays shut');`,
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
