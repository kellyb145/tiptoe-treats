/* Is there always a safe way that is wide enough for a small finger, wherever the moving things are?
   Usage: node tests/lanes.mjs [worlds, default af] [other index.html]   Exit code 1 when a lane is too narrow.
   "Room" is how far the middle of the arm can move sideways at the tightest spot of the best way; the gap a child sees
   is about 20 wider. Moving bugs count as filling their whole patrol. Sleeping dogs and grown-ups count with their body
   only, because their ring is a matter of timing. On the hard levels crossing a patrol at the right moment is part of
   the puzzle, so there the walls alone must leave the room; the number with full patrols is only shown. Doors are open and animals fed: solve.mjs checks those. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGame } from './harness.mjs';
const MIN = 72;                       // about 15 mm on a 10.2 inch iPad, and 19 mm to the eye
const g = loadGame(path.resolve(process.argv[3] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html')));
g.run(`function lane(k, i, calm, wrong, goal){           // wrong: blocks to keep off; goal: the one block to reach
  if (!goal){ start(k, i); update(1 / 60); } const L = cur()[li], C = 5, nx = W / C, ny = H / C, N = nx * ny, room = new Float32Array(N);
  const box = (b, x, y) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
  const seg = (h, x, y) => { const L2 = (h.x2 - h.x1) ** 2 + (h.y2 - h.y1) ** 2 || 1, q = Math.max(0, Math.min(1, ((x - h.x1) * (h.x2 - h.x1) + (y - h.y1) * (h.y2 - h.y1)) / L2)); return dist(x, y, h.x1 + (h.x2 - h.x1) * q, h.y1 + (h.y2 - h.y1) * q); };
  for (let n = 0; n < N; n++){ const x = (n % nx) * C, y = Math.floor(n / nx) * C; let r = Math.min(FLOOR - y, y, x, W - x);
    for (const b of L.blockers) r = Math.min(r, box(b, x, y) - 10);
    for (const h of L.haz){ if (h.type === 'pal' || calm && h.type === 'bug') continue; if (h.type === 'bug') r = Math.min(r, seg(h, x, y) - 44);
      else if (STATIC[h.type]){ const c = hazCircle(h); r = Math.min(r, dist(x, y, c.x, c.y) - c.r - 10); }
      else for (const b of hazBodies({ ...h, _st: 'safe' })) r = Math.min(r, dist(x, y, b.x, b.y) - b.r - 6); }
    if (goal){ for (const q of G.gates) if (!q.open) r = Math.min(r, box(q, x, y) - 10); for (const o of wrong) r = Math.min(r, dist(x, y, o.x, o.y) - WRONG_R); }
    room[n] = 2 * r; }
  const best = new Float32Array(N).fill(-1), done = new Uint8Array(N), s = Math.round(SHOULDER.y / C) * nx + Math.round(SHOULDER.x / C); best[s] = 1e3;
  const bins = Array.from({ length: 401 }, () => []); bins[400].push(s);
  for (let b = 400; b > 0; b--) while (bins[b].length){ const n = bins[b].pop(); if (done[n]) continue; done[n] = 1;
    for (const m of [n - 1, n + 1, n - nx, n + nx]){ if (m < 0 || m >= N || done[m] || Math.abs(m % nx - n % nx) > 1) continue; const v = Math.min(best[n], room[m]); if (v > best[m]){ best[m] = v; if (v > 0) bins[Math.min(b, Math.max(1, Math.ceil(v)))].push(m); } } }
  const goals = goal ? [[goal.v || goal.n, goal, 44]] : [...(G.treats || []).map(o => [o.type, treatCenterOf(o), 50]), ...G.things.map(o => [o.t || o.k + (o.c || o.v || o.n || ''), o, 44]), ...eaters().map(o => ['feed ' + o.who, feedSpot(o), feedR(o) - 4])];
  let low = [1e3, ''];
  for (const [name, c, r] of goals){ let v = 0; for (let n = 0; n < N; n++) if (best[n] > v && dist((n % nx) * C, Math.floor(n / nx) * C, c.x, c.y) < r) v = best[n]; if (v < low[0]) low = [Math.round(v), name]; }
  return low; }
/* letters, numbers and coins taken in a right order: how much room is there beside the wrong ones? */
function blocks(k, i){
  start(k, i); update(1 / 60); let low = [1e3, ''];
  for (let n = 0; n < 40; n++){
    const plans = plansNow(), way = findRoute(SHOULDER), o = way && way.goal; if (!o) break;
    if (o.k === 'tok' || o.k === 'num'){
      const plan = plans.find(p => o.k === 'tok' || p.nums.includes(o)), wrong = G.things.filter(q => q !== o && !q.got && (q.k === 'tok' ? q.v !== o.v : q.k === 'num' && !(plan && plan.nums.includes(q))));
      const r = lane(k, i, true, wrong, o); if (r[0] < low[0]) low = r;
      o.got = true; partOf(o).have.push(o); openGates(); }
    else if (o.k === 'key' || o.k === 'gem'){ o.got = true; openGates(); }
    else if (o.k === 'btn'){ press(o); for (const q of G.gates) if (q.c === 'flip') q.open = q.want; }
    else break;
  }
  return low; }`);
let bad = 0;
const jobs = [];
for (const part of (process.argv[2] || 'af').split(',')){ const m = part.match(/^(\w)(\d+)(?:-(\d+))?$/);
  if (m) for (let i = +m[2]; i <= +(m[3] || m[2]); i++) jobs.push([m[1], i - 1]);
  else for (const k of part) for (let i = 0; i < g.run(`WORLDS.${k}.list.length`); i++) jobs.push([k, i]); }
for (const [k, i] of jobs){ const hard = g.run(`!!WORLDS.${k}.list[${i}].hard`), all = g.run(`lane('${k}', ${i})`), [room, at] = hard ? g.run(`lane('${k}', ${i}, true)`) : all, b = hard ? g.run(`blocks('${k}', ${i})`) : [1e3], ok = room >= MIN && b[0] >= MIN; if (!ok) bad++;
  console.log(`${k}${String(i + 1).padStart(2, '0')} ${ok ? 'ok    ' : 'NARROW'} ${String(room).padStart(4)}  on the way to: ${at}${hard ? `   (${all[0]} with full patrols, ${all[1]})` : ''}${b[0] < 1e3 ? `   beside wrong blocks ${b[0]}, ${b[1]}` : ''}`); }
console.log(bad ? `${bad} levels have a lane under ${MIN}` : `every lane has ${MIN} or more`); process.exit(bad ? 1 : 0);
