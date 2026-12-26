/* A pretend young child. Path levels are played through the real pointer handlers and the real update(); on the star path
   only the choice of pads is played, not the finger. Runs inside the game.

   WHAT THIS IS WORTH: it compares levels with each other (is 9 harder than 8?). It does not know how hard a level
   feels to a real child. Only a real child can show that; when one plays, change the guesses below to match.

   A "try" is a bump (which starts the whole level again) or a go that got nowhere: a locked door, food nobody wanted,
   a wrong letter or number, or giving up half way. Goes that bring something are not counted.
   tries = 1 + the goes that got nowhere. On the star path a try is a dead end; backing up before one is not counted.

   KNOWN GAPS: he learns about bugs, dogs and grown-ups inside a level only, so late levels may be easier than shown for a
   child who has played the early ones. He does not notice a bug coming at the middle of his arm. Averages move by up to
   0.3 with other random numbers: use 100 children before you trust a small difference.

   1000 game units are about 205 mm on a 10.2 inch iPad, so 5 units are about 1 mm. */
const CHILD = {
  /* EVERY NUMBER HERE IS A GUESS. They were set before any level was tuned and are not changed to make a level look right.
     First version (December 2026): a careless beginner. Real play then went far better than it said, so the second version
     below is a practised player: steadier, looks before he goes, waits for things that move. Old and new levels are
     always compared with the same version. */
  react: .38, reactSd: .12,         // seconds before he answers something he sees
  choose: .9, chooseSd: .3,         // seconds to pick one of a few things
  speed: [400, 720],                // finger speed, units a second
  shake: 10,                        // how far the finger strays from where he wants it (about 2 mm)
  margin: [6, 22],                  // room he leaves beside things that bump, on top of touching them
  waits: .7,                        // chance he waits for something that moves, before it has bumped him
  learns: .2,                       // how much that chance grows with every bump
  retreat: .75,                     // chance he pulls back when a dog stirs, before he has been barked at
  rush: .25,                        // chance he goes straight for the treat although a new kind of thing is in the way
  used: .6,                         // that chance shrinks to this part with every earlier level that had the same idea
  rushLeast: .05,                   // but never below this
  spots: .8,                        // chance he sees that something is shut in
  wrongFood: .15,                   // chance he does not look at the bubble before he picks food up
  remembers: .9,                    // chance he does not repeat an idea that just failed
  goesOn: .4,                       // chance he keeps his finger down after a key or gem
  follows: .85,                     // chance he follows the firefly
  seesDark: .75,                    // chance he notices a wall far from the light
  misled: .15,                      // how fast the chance grows that he heads the wrong way first, when the real way is a long way round
  givesUp: .2,                      // chance he lets go when a wall stops him; otherwise he looks for another way from there
  sums: .8,                         // chance he picks numbers that really make the sum
  spells: [.8, .96],                // chance he knows the next letter: from the picture alone, and when the board shows it
  reads: .85,                       // chance he can read a word in a bubble
  looksOut: .85,                    // chance he keeps his hand off a letter, coin or button he does not want on the way
  figures: .65,                     // chance he sees which button helps; otherwise he tries one
  bell: .4,                         // chance he guesses that the bell should come last; after it went wrong he knows
  avoids: .75,                      // star path: chance he sees that a pad would leave a star on its own
  straight: .4,                     // star path: chance he just goes straight on
};
let kidSeed = 1;
const R = () => { kidSeed = (kidSeed * 48271) % 2147483647; return kidSeed / 2147483647; };
const gauss = () => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.2832 * R());
const span = ([a, b]) => a + (b - a) * R();
const reactTime = () => Math.max(.2, CHILD.react + CHILD.reactSd * gauss());
const chooseTime = () => Math.max(.4, CHILD.choose + CHILD.chooseSd * gauss());

/* the way as he sees it: round the walls he notices, close to the corners */
function childWay(from, to, near, see){          // careful at first; squeezes closer when that leaves no way
  for (const k of [1, .5, 0]){ const w = seeWay(from, to, near, see, k); if (w) return w; }
  return null;
}
/* a long way round: he may first try the way that points at it */
function straightAt(from, to, near, see, way){
  const detour = wayLen(way) / Math.max(120, dist(from.x, from.y, to.x, to.y));
  if (R() >= Math.min(.6, (detour - 1.25) * CHILD.misled)) return way;
  for (const b of [...cur()[li].blockers, ...G.gates.filter(g => !g.open)]) for (let q = 0; q <= 40; q++) if (inBox(b, from.x + (to.x - from.x) * q / 40, from.y + (to.y - from.y) * q / 40, 0)){ see.miss.add(b); break; }
  return seeWay(from, to, near, see, 1) || way;
}
const wayLen = w => w.reduce((n, p, i) => i ? n + dist(p.x, p.y, w[i - 1].x, w[i - 1].y) : 0, 0);
function seeWay(from, to, near, see, k){
  const pad = see.wall * k, bad = (x, y) => {
    if (y > FLOOR + 5) return true;
    for (const b of cur()[li].blockers) if (!see.miss.has(b) && inBox(b, x, y, 10 + pad)) return true;
    for (const g of G.gates) if (!g.open && !see.miss.has(g) && inBox(g, x, y, 10 + pad)) return true;
    for (const h of cur()[li].haz){
      if (see.miss.has(h)) continue;
      const m = (see.margin + Math.min(2, see.wary.get(h) || 0) * 12) * k;
      if (STATIC[h.type] || (h.type === 'pal' && !h.fed)){ const c = hazCircle(h); if (dist(x, y, c.x, c.y) < c.r + 10 + m) return true; }
      else if (h.type === 'dog' || h.type === 'parent'){ for (const b of hazBodies({ ...h, _st: 'safe' })) if (dist(x, y, b.x, b.y) < b.r + 6 + m) return true; }
    }
    return false;
  };
  const track = (x, y) => { let c = 0; for (const h of see.round) { if (h.type === 'bug'){
      const L2 = (h.x2 - h.x1) ** 2 + (h.y2 - h.y1) ** 2, k = Math.max(0, Math.min(1, ((x - h.x1) * (h.x2 - h.x1) + (y - h.y1) * (h.y2 - h.y1)) / L2));
      if (dist(x, y, h.x1 + (h.x2 - h.x1) * k, h.y1 + (h.y2 - h.y1) * k) < 54) c += 8; }
    else { const q = hazCircle(h); if (dist(x, y, q.x, q.y) < q.r + 14) c += 5; } } return c; };
  const C = 20, nx = W / C, ny = H / C, N = nx * ny, D = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), X = i => (i % nx) * C + C / 2, Y = i => Math.floor(i / nx) * C + C / 2;
  const cost = new Float64Array(N); for (let i = 0; i < N; i++){ cost[i] = bad(X(i), Y(i)) ? Infinity : 1 + track(X(i), Y(i)); for (const o of see.leave || []) if (!held && !o.got && o !== see.goal && dist(X(i), Y(i), o.x, o.y) < PICK_R + 12) cost[i] += 8;
    for (const q of see.off || []) if (dist(X(i), Y(i), q.x, q.y) < q.r) cost[i] += 14; }
  let s = -1; for (let i = 0; i < N; i++) if (dist(X(i), Y(i), from.x, from.y) < 45 && cost[i] < Infinity && (s < 0 || dist(X(i), Y(i), from.x, from.y) < dist(X(s), Y(s), from.x, from.y))) s = i;
  if (s < 0) return null;
  const heap = [[0, s]]; D[s] = 0; let end = -1;
  while (heap.length){
    const [d, i] = heap[0], z = heap.pop();
    if (heap.length){ heap[0] = z; for (let c = 0;;){ let m = c; for (const q of [2 * c + 1, 2 * c + 2]) if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (m === c) break; [heap[c], heap[m]] = [heap[m], heap[c]]; c = m; } }
    if (d > D[i]) continue;
    if (dist(X(i), Y(i), to.x, to.y) < near){ end = i; break; }
    const ix = i % nx, iy = (i / nx) | 0;
    for (let ax = -1; ax <= 1; ax++) for (let ay = -1; ay <= 1; ay++){ const jx = ix + ax, jy = iy + ay, j = jy * nx + jx;
      if ((!ax && !ay) || jx < 0 || jy < 0 || jx >= nx || jy >= ny || cost[j] === Infinity) continue;
      if (ax && ay && (cost[iy * nx + jx] === Infinity || cost[jy * nx + ix] === Infinity)) continue;
      const nd = d + (ax && ay ? 1.414 : 1) * cost[j]; if (nd < D[j] - 1e-9){ D[j] = nd; prev[j] = i; heap.push([nd, j]); for (let c = heap.length - 1; c;){ const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } } }
  }
  if (end < 0) return null;
  const all = [{ x: to.x, y: to.y }]; for (let i = end; i >= 0; i = prev[i]) all.push({ x: X(i), y: Y(i) });
  all.push({ x: from.x, y: from.y }); all.reverse();
  const free = (a, b) => { const n = Math.ceil(dist(a.x, a.y, b.x, b.y) / 8); for (let q = 1; q < n; q++){ const x = a.x + (b.x - a.x) * q / n, y = a.y + (b.y - a.y) * q / n; if (bad(x, y) || track(x, y) > Math.max(track(a.x, a.y), track(b.x, b.y)) || !held && (see.leave || []).some(o => !o.got && o !== see.goal && dist(x, y, o.x, o.y) < PICK_R + 12)) return false; if ((see.off || []).some(o => dist(x, y, o.x, o.y) < o.r && dist(a.x, a.y, o.x, o.y) >= o.r)) return false; } return true; };
  const out = [all[0]]; for (let a = 0; a < all.length - 1;){ let b = Math.min(all.length - 1, a + 60); while (b > a + 1 && !free(all[a], all[b])) b--; out.push(all[b]); a = b; }
  return out;
}
const hasIdea = { gate: L => L.gates && L.gates.length, pal: L => L.haz.some(h => h.type === 'pal'), dark: L => L.dark };
function rushChance(k, i, idea){ let n = 0; for (let j = 0; j < i; j++) if (hasIdea[idea](WORLDS[k].list[j])) n++; return Math.max(CHILD.rushLeast, CHILD.rush * CHILD.used ** n); }

function childPlay(k, i, seed){
  kidSeed = 1 + (seed * 7919 + i * 104729 + k.charCodeAt(0) * 1299709) % 2147483000; for (let n = 0; n < 5; n++) R();
  start(k, i); pass(1 + 2 * R());
  const L = cur()[li], wary = new Map(), round = new Set(), wrong = new Set(), failed = new Map(), r = { tries: 1, bumps: 0, helped: false, win: false, why: {} };
  const speed = span(CHILD.speed);
  const known = new Map(), doors = () => G.gates.map(g => +g.open).join('') + L.haz.map(h => +!!h.fed).join('');       // worked out once for every state of the doors
  const reached = (o, spot, near) => { const id = doors() + '|' + Math.round(spot.x) + ',' + Math.round(spot.y) + ',' + near; if (!known.has(id)) known.set(id, !!childWay(SHOULDER, spot, near, { wall: 2, margin: 0, miss: new Set(), wary: new Map(), round: [] })); return known.get(id); };
  const ways = new Map(), helpWay = () => { const id = doors() + '|' + G.things.map(o => +!!o.got).join('') + G.treats.map(o => +!!o.got).join('') + (G.awakeT ? 'w' : ''); if (!ways.has(id)) ways.set(id, findRoute(SHOULDER)); return ways.get(id); };
  const count = () => -gained();
  const flop = why => { r.tries++; r.why[why] = (r.why[why] || 0) + 1; };
  let falls = 0; const shut = new Set();        // shut: this food was no use while the doors stood like that
  for (let go = 0; go < 90 && r.tries < 26 && !win; go++){
    const before = count(), led = guide && R() < CHILD.follows, miss = new Set();
    if (led) r.helped = true;
    let goal = null, spot, near;
    const see = { wall: 2 + 10 * R(), margin: led ? 14 : span(CHILD.margin), miss, wary, round };
    if (L.dark && !led) for (const b of [...L.blockers, ...G.gates]) if (Math.min(Math.abs(b.x - SHOULDER.x), Math.abs(b.x + b.w - SHOULDER.x)) > 200 && R() > CHILD.seesDark && !failed.has(b)) miss.add(b);
    if (led){ const w = helpWay(); if (w) goal = w.goal; }
    if (!goal){
      const ideas = [];
      const left = G.treats.filter(o => !o.got), sumTreats = L.sum && R() < CHILD.sums ? any(picks(left, L.sum - total(G.treats.filter(o => o.got)))) : null;
      for (const o of left){
        if (sumTreats && !sumTreats.includes(o)) continue;
        if (o.bell && left.length > 1 && !L.sum && (r.knowsBell || R() < CHILD.bell)) continue;
        const c = treatCenterOf(o), open = reached(o, c, 40), shut = !open && (G.gates.some(g => !g.open) ? 'gate' : L.haz.some(h => h.type === 'pal' && !h.fed) ? 'pal' : null);
        if (open) ideas.push([o, 700 - dist(c.x, c.y, SHOULDER.x, SHOULDER.y) * .5]);
        else if (R() < rushChance(k, i, shut || 'gate')) ideas.push([o, 900, shut]);      // straight for the treat, whatever is in the way
      }
      const sumGate = G.gates.find(g => g.c === 'sum' && !g.open), nums = G.things.filter(o => o.k === 'num' && !o.got), coins = sumGate && (R() < CHILD.sums ? any(picks(nums, sumGate.n - total(sumGate.have))) : nums.filter(o => o.n <= sumGate.n - total(sumGate.have)));
      const word = G.gates.find(g => g.c === 'seq' && !g.open), nextUp = word && word.seq[word.have.length], knows = word && R() < CHILD.spells[word.have.length < word.show ? 1 : 0];
      for (const o of G.things) if (!o.got && ready(o) && o.k !== 'btn' && o.k !== 'clock'){
        if (o.k === 'num' && !(coins || []).includes(o)) continue;
        if (o.k === 'tok' && knows !== (o.v === nextUp)) continue;
        if (o.k === 'item' && o.n && (R() < CHILD.sums ? !mayFeed(o).length : !wanted(o))) continue;
        if (o.k === 'item' && !o.n && !wanted(o) && R() > (G.friends.some(f => f.read && !f.told) ? 1 - CHILD.reads : CHILD.wrongFood)) continue;
        const open = reached(o, o, 36);
        if (!open && R() < CHILD.spots) continue;
        if (o.k === 'item' && wanted(o) && !eaters().some(e => wishes(e).includes(o.t) && reached(e, feedSpot(e), feedR(e))) && R() < CHILD.spots) continue;
        ideas.push([o, 640 - dist(o.x, o.y, SHOULDER.x, SHOULDER.y) * .6]);
      }
      if (!ideas.some(q => !q[2]) && G.things.some(o => o.k === 'btn' || o.k === 'clock')){           // nothing within reach: a button?
        const w = R() < CHILD.figures ? helpWay() : null, all = G.things.filter(o => (o.k === 'btn' || o.k === 'clock') && reached(o, o, 40));
        const o = w && (w.goal.k === 'btn' || w.goal.k === 'clock') ? w.goal : any(all); if (o) ideas.push([o, 860]);
      }
      const fresh = ideas.filter(([o]) => !(((failed.get(o) || 0) > 0 || shut.has(doors() + G.things.indexOf(o))) && R() < CHILD.remembers));
      const pick = (fresh.length ? fresh : ideas).map(q => [q, q[1] + 130 * gauss()]).sort((a, b) => b[1] - a[1])[0];
      if (!pick){ pass(1); continue; }
      goal = pick[0][0];
    }
    see.goal = goal; see.leave = led ? G.things.filter(o => o.k === 'item') : [...wrong];      // food he does not want
    see.off = [...G.things.filter(o => !o.got && o.k !== 'item' && o.k !== 'key' && o.k !== 'gem' && (o.k !== 'tok' && o.k !== 'num' || !partOf(o).open)), ...(L.sum ? G.treats.filter(o => !o.got) : [])]
      .filter(o => o !== goal && (led || R() < CHILD.looksOut)).map(o => o.k ? { x: o.x, y: o.y, r: PICK_R + 12 } : { ...treatCenterOf(o), r: GRAB_R + 12 });
    const spotOf = o => o.k ? [o, 36] : o.who ? [feedSpot(o), 30] : [treatCenterOf(o), 40];
    [spot, near] = spotOf(goal);
    let way = childWay(SHOULDER, spot, near, see);
    if (!way){ for (const g of G.gates) miss.add(g); for (const h of L.haz) if (h.type === 'pal') miss.add(h); way = childWay(SHOULDER, spot, near, see); }   // heads into the door or the dog
    if (!way) way = [SHOULDER, spot];
    else if (!led && !miss.size && !(failed.get('way') > 0 && R() < CHILD.remembers)) way = straightAt(SHOULDER, spot, near, see, way);
    /* does something moving stand in the way right now? */
    const asleep = () => !L.haz.some(h => (h.type === 'dog' || h.type === 'parent') && h._st !== 'safe' && way.some((p, a) => a && nearSeg(h._c, way[a - 1], p) < h._c.r + 14));
    if (!asleep() && R() < (led ? 1 : CHILD.waits + .25)){ for (let n = 0; n < 600 && !asleep(); n++) update(DT); pass(reactTime()); }
    const wrongs = G.wrongs, presses = G.presses;
    let res = childDrag(way, speed, see, led, r);
    let holding = held;
    if (arm.mode === 'extend' && goal.k === 'clock' && G.presses > presses){     // quick, before the door shuts
      pass(reactTime() * .6);
      const next = [...G.treats.filter(o => !L.sum || !sumT(o)), ...G.things.filter(o => o.k === 'key' || o.k === 'gem' || o.k === 'item' && ready(o) && (wanted(o) || R() < CHILD.wrongFood))].filter(o => !o.got).map(o => [o, childWay(hand(), ...spotOf(o), see)]).filter(q => q[1]);
      const p = next.sort((a, b) => wayLen(a[1]) - wayLen(b[1]))[0];
      if (p){ res = childDrag(p[1], speed * 1.15, { ...see, goal: p[0] }, led, r); holding = held; }
    }
    if (arm.mode === 'extend' && held){                       // food in the hand: who gets it?
      if (!wanted(held) && R() < CHILD.remembers) wrong.add(held);
      pass(reactTime());
      const stay = held;
      if (held && wanted(held) && G.things.some(o => o.k === 'btn') && !eaters().some(e => wishes(e).includes(held.t) && childWay(hand(), feedSpot(e), feedR(e) - 6, see)) && R() < CHILD.figures){      // past a button with it?
        const w = findRoute(hand()); if (w && w.goal.k === 'btn'){ res = childDrag(w.pts, speed, { ...see, goal: w.goal }, led, r); pass(reactTime()); } }
      for (let n = 0; n < 2 && held === stay && held && arm.mode === 'extend'; n++){
        const es = eaters().filter(e => wishes(e).length), right = held.n && R() < CHILD.sums ? mayFeed(held) : es.filter(e => wishes(e).includes(held.t));
        const e = right.length ? right[0] : es[0]; if (!e) break;
        if (!right.length) miss.add(e);
        const look = { ...see, miss: new Set([...miss].filter(q => q !== e || !right.length)) };
        let w = childWay(hand(), feedSpot(e), feedR(e) - 6, look);
        w = !w ? [hand(), feedSpot(e)] : led ? w : straightAt(hand(), feedSpot(e), feedR(e) - 6, look, w);
        res = childDrag(w, speed, look, led, r);
      }
    } else if (arm.mode === 'extend' && count() < before && !G.grid && R() < CHILD.goesOn && !led && !G.things.some(o => o.k === 'tok' || o.k === 'num') && !L.sum){   // on to the next without letting go
      const next = [...G.treats, ...G.things].filter(o => !o.got && childWay(hand(), spotOf(o)[0], spotOf(o)[1], see));
      if (next.length){ pass(reactTime()); const o = next[Math.floor(R() * next.length)], was = count(); res = childDrag(childWay(hand(), ...spotOf(o), see), speed, see, led, r);
      }
    }
    function bumped(){ r.bumps++; const h = G.hitBy; if (h){ wary.set(h, (wary.get(h) || 0) + 1); if ((h.type === 'bug' || h.type === 'dog' || h.type === 'parent') && R() < .5) round.add(h); return h.type; } return 'bump'; }
    pass(.1);
    const got = count() < before || (G.presses > presses && goal.k === 'btn') || arm.mode === 'grabbed' || arm.mode === 'cheer' || win;
    lift(); if (!win) homeAgain();
    const bump = G.falls > falls; falls = G.falls;          // a bump sends the whole level back, whatever this go had brought
    if (bump && G.awakeT0) r.knowsBell = true;
    if (!bump && !got && holding) shut.add(doors() + G.things.indexOf(goal));
    if (bump || !got || G.wrongs > wrongs){ flop(bump ? bumped() : G.wrongs > wrongs ? 'wrong' : res || (holding ? 'food' : 'stuck')); if (!bump) failed.set(goal, (failed.get(goal) || 0) + 1); for (const b of [...miss, 'way']) if (R() < CHILD.remembers) failed.set(b, 1); }
    else { failed.clear(); }
    if (!win) pass((bump ? .5 : .2) + chooseTime());
  }
  r.win = win; r.secs = t; return r;
}
const any = list => list && list.length ? list[Math.floor(R() * list.length)] : null;
const sumT = () => false;
const nearSeg = (c, a, b) => { const L2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1, k = Math.max(0, Math.min(1, ((c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y)) / L2)); return dist(c.x, c.y, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k); };
/* one go with a shaky finger; returns a reason when it ended badly without a bump */
function childDrag(way, v, see, led, r){
  let p = { ...way[0] }, i = 1, wx = 0, wy = 0, jam = 0, jams = 0, hold = 0, waited = 0; const L = cur()[li], decided = new Map(), past = [];
  const had = G.things.filter(o => o.got).length, hadHeld = held, hadP = G.presses, hadW = G.wrongs, late = Math.round(reactTime() / DT);
  const send = () => touch(activePtr === null ? 'pointerdown' : 'pointermove', p.x + wx, p.y + wy);
  send();
  for (let n = 0; n < 60 * 25; n++){
    if (win || arm.mode !== 'extend') return null;
    if (G.things.filter(o => o.got).length > had || held !== hadHeld || G.presses > hadP || G.wrongs > hadW) return null;            // got it
    past.push(L.haz.map(h => ({ c: h._c, st: h._st }))); const seen = past[Math.max(0, past.length - 1 - late)];   // he sees the world a moment late
    let stop = false;
    L.haz.forEach((h, q) => {
      const c = seen[q].c, st = seen[q].st, w = Math.min(.95, CHILD.waits + CHILD.learns * (see.wary.get(h) || 0));
      if (!c) return;
      if (h.type === 'bug'){
        const ahead = i < way.length ? nearSeg(c, p, { x: p.x + (way[i].x - p.x) * Math.min(1, 170 / (dist(p.x, p.y, way[i].x, way[i].y) || 1)), y: p.y + (way[i].y - p.y) * Math.min(1, 170 / (dist(p.x, p.y, way[i].x, way[i].y) || 1)) }) : 999;
        if (ahead < c.r + 34){ if (!decided.has(h)) decided.set(h, led || R() < w); if (decided.get(h) && waited < 5) stop = true; }
        else if (ahead > c.r + 120) decided.delete(h);
      } else if ((h.type === 'dog' || h.type === 'parent') && (st === 'warn' || st === 'active') && armHits(c.x, c.y, c.r + 12)){
        if (!decided.has(h)) decided.set(h, R() < (led ? 1 : CHILD.retreat + CHILD.learns * (see.wary.get(h) || 0)));
        if (decided.get(h)) hold = -1;
      }
    });
    if (hold < 0) return 'pulled back';
    wx += (gauss() * CHILD.shake * .5 - wx) * .12 * 1; wy += (gauss() * CHILD.shake * .5 - wy) * .12;
    wx = Math.max(-34, Math.min(34, wx + gauss() * CHILD.shake * .09)); wy = Math.max(-34, Math.min(34, wy + gauss() * CHILD.shake * .09));
    if (stop) waited += DT;
    else { let go = v * DT; while (go > 0 && i < way.length){ const d = dist(p.x, p.y, way[i].x, way[i].y); if (d <= go){ p = { ...way[i++] }; go -= d; } else { p.x += (way[i].x - p.x) * go / d; p.y += (way[i].y - p.y) * go / d; go = 0; } } }
    send(); update(DT);
    if (arm.mode !== 'extend' || win) return null;
    const h = hand(), off = dist(h.x, h.y, p.x + wx, p.y + wy);
    jam = off > 45 || i >= way.length ? jam + DT : 0;
    if (jam > 1){                                              // the hand is stuck, or he is there and nothing happens
      if (++jams > 3 || R() < CHILD.givesUp) return 'stuck';
      for (const b of [...see.miss]) if (b.w && inBox(b, h.x, h.y, 40)) see.miss.delete(b);           // now he sees that wall
      const to = way[way.length - 1], w = childWay(h, to, 30, { ...see, wall: 2 }); if (!w) return 'stuck';
      way = w; p = { ...h }; i = 1; jam = 0;
    }
  }
  return 'too long';
}

/* star path: goes from pad to pad, sees one step ahead, backs up a little when there is no way on */
function childTrail(i, seed){
  kidSeed = 1 + (seed * 7919 + i * 104729) % 2147483000; for (let n = 0; n < 5; n++) R();
  start('s', i); const g = G.grid, r = { tries: 1, helped: false, win: false, why: {} }, bad = new Map(); let undo = 0, show = [];
  const id = () => g.path.map(c => g.cells.indexOf(c)).join();
  const back = n => { for (const c of g.path.splice(Math.max(1, g.path.length - n))) c.on = false; };
  for (let n = 0; n < 900 && r.tries < 26; n++){
    if (!starsLeft(g)){ r.win = true; break; }
    const end = g.path[g.path.length - 1], open = waysOn(g);
    if (show.length){ const c = show.shift(); if (open.includes(c)){ c.on = true; g.path.push(c); continue; } show = []; }
    const lonely = c => { c.on = true; const l = g.cells.some(q => q.star && !q.on && q !== c && !q.near.some(m => !m.on || m === c)); c.on = false; return l; };
    let opts = open.filter(c => !(bad.get(id()) || []).includes(c)); if (!opts.length && open.length && g.path.length === 1){ bad.clear(); opts = open; }
    const good = opts.filter(c => !(R() < CHILD.avoids && lonely(c)) || starsLeft(g) === 1); if (good.length) opts = good;
    if (!opts.length){
      if (!open.length || true){ if (!open.length) r.tries++; }
      if (!open.length) undo++;
      if (undo >= (cur()[i].hard ? 10 : 5) && R() < CHILD.follows){                   // the firefly: back to where it still works, then the next pads
        r.helped = true; undo = 0; while (!trailSolve(g)) back(1); show = trailSolve(g).slice(0, 4); continue; }
      const n = 1 + Math.floor(R() * Math.min(5, 1 + r.tries)), from = g.path.length; const cut = g.path[Math.max(1, from - n)]; back(n);
      if (cut && R() < CHILD.remembers) bad.set(id(), [...(bad.get(id()) || []), cut]);
      continue;
    }
    const pre = g.path[g.path.length - 2], on = pre && opts.find(c => c.r - end.r === end.r - pre.r && c.c - end.c === end.c - pre.c);
    const c = on && R() < CHILD.straight ? on : opts[Math.floor(R() * opts.length)]; c.on = true; g.path.push(c);
  }
  return r;
}
function childStats(k, i, n, budget = 12000){
  const rs = [], t0 = Date.now();              // n children, or as many as fit in the time; at least 8
  for (let s = 0; s < n && (s < 8 || Date.now() - t0 < budget); s++) rs.push(k === 's' ? childTrail(i, s + 1) : childPlay(k, i, s + 1));
  n = rs.length;
  const tr = rs.map(r => r.tries).sort((a, b) => a - b), why = {};
  for (const r of rs) for (const w in r.why) why[w] = (why[w] || 0) + r.why[w];
  return { n, mean: tr.reduce((a, b) => a + b, 0) / n, mid: tr[n >> 1], first: tr.filter(x => x === 1).length / n, p80: tr[Math.floor(n * .8)], helped: rs.filter(r => r.helped).length / n, done: rs.filter(r => r.win).length / n,
    why: Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([w, c]) => `${w} ${(c / n).toFixed(1)}`).join(', ') };
}
