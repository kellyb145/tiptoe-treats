/* Runs inside the game. Plays with the real pointer handlers and the real update(), nothing is skipped. */
const DT = 1 / 60;
const touch = (n, x, y) => cv.listeners[n === 'up' ? '_' : n]?.({ pointerId: 1, clientX: x, clientY: y, preventDefault(){} });
const lift = () => endPtr({ pointerId: 1 });
const pass = s => { for (let n = Math.ceil(s / DT); n > 0 && !win; n--) update(DT); };
const homeAgain = () => { for (let n = 0; n < 400 && !win && arm.mode !== 'idle'; n++) update(DT); };
/* one drag along pts at a child's speed; returns true when something new happened */
let LONG = 0;                                  // the longest arm so far, as a part of what the level allows
function drag(pts, v){
  touch('pointerdown', pts[0].x, pts[0].y);
  let i = 1, p = { ...pts[0] };
  while (i < pts.length && !win){
    let go = v * DT;
    while (go > 0 && i < pts.length){
      const d = dist(p.x, p.y, pts[i].x, pts[i].y);
      if (d <= go){ p = { ...pts[i++] }; go -= d; } else { p.x += (pts[i].x - p.x) * go / d; p.y += (pts[i].y - p.y) * go / d; go = 0; }
    }
    touch('pointermove', p.x, p.y); update(DT); LONG = Math.max(LONG, arm.len / cur()[li].armMax);
    if (arm.mode === 'fail' || arm.mode === 'grabbed') break;
  }
}
/* patient player who follows the way the game itself would show; waits a different time after every bump */
function play(k, i, { v = 650, look = 1, shuffle = 0, max = 60 } = {}){
  const L = WORLDS[k].list[i];
  const keep = L.things;
  if (shuffle && keep) L.things = keep.map((o, n) => [rnd(shuffle * 31 + n * 7), o]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
  start(k, i);
  const r = { win: false, bumps: 0, long: 0, steps: [], secs: 0 };
  const name = o => o.k === 'key' ? 'key-' + o.c : o.k === 'gem' ? 'gem' : o.k === 'item' ? o.t + (o.n || '') : o.k === 'tok' ? o.v : o.k === 'num' ? '+' + o.n : o.k === 'btn' ? 'button' + o.s : o.k === 'clock' ? 'clock' : o.who ? 'feed-' + o.who : o.type;
  LONG = 0; pass(look);
  for (let n = 0; n < max && !win; n++){
    const way = findRoute(SHOULDER);
    if (!way){ r.stuck = true; break; }
    const left = () => -gained(), before = left(), was = G.presses;
    drag(way.pts, v);
    for (let q = 0; q < 4 && held && arm.mode === 'extend'; q++){       // carry it on to whoever is hungry, past a button if need be
      const on = findRoute(hand());
      if (on){ const what = held; r.steps.push(what.t); dragOn(on.pts, v); if (what.got || on.goal.k) r.steps.push(name(on.goal)); } else break;
    }
    if (way.goal.k === 'clock' && arm.mode === 'extend' && G.presses > was){ r.steps.push('clock'); const on = findRoute(hand()); if (on){ dragOn(on.pts, v, true); if (on.goal.k === 'item' && held){ const f = findRoute(hand()); if (f) dragOn(f.pts, v); } } }
    pass(.12); lift();
    const bumped = arm.mode === 'fail';
    homeAgain();
    if (left() < before || (G.presses > was && way.goal.k !== 'clock')){ if (way.goal.k !== 'item' && way.goal.k !== 'clock') r.steps.push(name(way.goal)); }
    else { r.bumps++; }
    if (!win) pass(bumped ? .3 + (n * .37) % 3.3 : .3 + (n * .61) % 2.9);
  }
  r.long = +LONG.toFixed(2); r.win = win; r.secs = +t.toFixed(1); L.things = keep;
  return r;
}
function dragOn(pts, v, free){
  let i = 0, p = { ...hand() };
  while (i < pts.length && !win && arm.mode === 'extend' && (held || free)){
    let go = v * DT;
    while (go > 0 && i < pts.length){
      const d = dist(p.x, p.y, pts[i].x, pts[i].y);
      if (d <= go){ p = { ...pts[i++] }; go -= d; } else { p.x += (pts[i].x - p.x) * go / d; p.y += (pts[i].y - p.y) * go / d; go = 0; }
    }
    touch('pointermove', p.x, p.y); update(DT);
  }
}
/* the child who does not look: taps, or drags straight, at each thing that is wanted */
function hasty(k, i, how){
  let wins = 0; const N = 12;
  for (let n = 0; n < N; n++){
    start(k, i); pass(.4 + n * .45);
    for (let j = 0; j < 8 && !win; j++){
      const tr = G.treats.find(o => !o.got), f = G.friends.find(o => wishes(o).length);
      const spots = tr ? [treatCenterOf(tr)] : f ? [G.things.find(o => o.t === wishes(f)[0]), feedSpot(f)] : [];
      if (!spots.length) break;
      const b = goalsLeft();
      if (how === 'tap'){ touch('pointerdown', spots[0].x, spots[0].y); pass(.7); if (spots[1]){ touch('pointermove', spots[1].x, spots[1].y); pass(.7); } }
      else { drag([SHOULDER, spots[0]], 650); if (spots[1] && held) dragOn([spots[1]], 650); }
      pass(.1); lift(); homeAgain();
      if (goalsLeft() === b && !win) break;
    }
    if (win) wins++;
  }
  return wins / N;
}
function playTrail(i){
  start('s', i); pass(.5);
  const way = trailSolve(G.grid, 4e6);
  if (!way) return { win: false };
  touch('pointerdown', G.grid.path[0].x, G.grid.path[0].y);
  let p = { ...G.grid.path[0] };
  for (const c of way){ for (let k = 1; k <= 8; k++) { touch('pointermove', p.x + (c.x - p.x) * k / 8, p.y + (c.y - p.y) * k / 8); update(DT); } p = c; }
  lift(); pass(1);
  /* how often does wandering without a plan finish it? */
  let ok = 0; const N = 1500;
  const g = makeGrid(TRAILS[i]);
  for (let n = 0; n < N; n++){
    const on = new Set(g.path); let c = g.path[0], left = g.cells.filter(q => q.star).length, ord = 0, sum = 0;
    for (;;){ const f = c.near.filter(q => !on.has(q) && stepOk(g, q, ord, sum)); if (!f.length) break; c = f[Math.floor(rnd(n * 97 + on.size * 13 + i) * f.length)]; on.add(c); if (c.ord) ord++; sum += c.n; if (c.star && !--left){ ok++; break; } }
  }
  return { win, stars: g.cells.filter(q => q.star).length, luck: ok / N };
}
/* Is every door and every hungry pal really in the way? Fills the room in 4 px steps with the exact collision sizes. */
function sneaky(k, i){
  const L = WORLDS[k].list[i], out = [];
  const locks = () => [...G.gates.map((g, n, all) => ['door-' + g.c + (all.filter(q => q.c === g.c).length > 1 ? n + 1 : ''), () => { g.open = false; }]), ...L.haz.filter(h => h.type === 'pal').map(h => ['pal-' + h.who, () => { h.fed = false; }])];
  start(k, i);
  for (let n = 0; n < locks().length; n++){
    start(k, i); for (const g of G.gates) g.open = true; for (const h of L.haz) if (h.type === 'pal') h.fed = true;
    const [name, shut] = locks()[n]; shut();
    const S = 4, w = W / S, seen = new Uint8Array(w * (H / S)), q = [Math.round(SHOULDER.y / S) * w + Math.round(SHOULDER.x / S)], P = [];
    seen[q[0]] = 1;
    while (q.length){ const c = q.pop(), x = c % w * S, y = Math.floor(c / w) * S; P.push([x, y]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ const nx = x + dx * S, ny = y + dy * S, j = ny / S * w + nx / S;
        if (nx < 6 || ny < 6 || nx > W - 6 || seen[j] || hitBlocker(nx, ny)) continue;
        if (L.haz.some(h => (STATIC[h.type] || (h.type === 'pal' && !h.fed)) && dist(nx, ny, hazCircle(h).x, hazCircle(h).y) < hazCircle(h).r + 10)) continue;
        seen[j] = 1; q.push(j); } }
    const can = (c, r) => P.some(([x, y]) => dist(x, y, c.x, c.y) < r && clearLine({ x, y }, c));
    const all = G.treats.every(o => can(treatCenterOf(o), GRAB_R)) && G.things.every(o => can(o, PICK_R)) && G.friends.every(f => can(feedSpot(f), 88));
    if (all) out.push(name);
  }
  return out;
}
