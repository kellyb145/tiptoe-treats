/* How many tries does a pretend young child need? See tests/child.js: its numbers are guesses, good for comparing levels only.
   Also fails when the shape is lost: from level 4 on 1.6 to 4.4 tries, at most 4 in 10 need the firefly, and the last
   level of a place is its hardest. Takes about a minute for a, f and s.
   Usage: node tests/child.mjs [levels, e.g. a or a4-10,f or cmafs] [children per level, default 40] [other index.html] [seconds per level, default 12]
   The hard levels (purple in the menu) have their own rule: each kind starts at least as hard as its hardest older level (TOP),
   climbs, ends with its hardest five, and nearly every pretend child still finishes. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadGame } from './harness.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), FILE = path.resolve((isMainThread ? process.argv[4] : workerData) || path.join(here, '..', 'index.html'));
if (!isMainThread){
  const g = loadGame(FILE); for (const f of ['player.js', 'child.js']) g.run(fs.readFileSync(path.join(here, f), 'utf8'));
  parentPort.on('message', ([k, i, n, ms]) => parentPort.postMessage([k, i, JSON.parse(JSON.stringify(g.run(`childStats('${k}', ${i}, ${n}, ${ms})`)))]));
} else {
  const g = loadGame(FILE), jobs = [], out = {}, N = +(process.argv[3] || 40), MS = 1000 * (process.argv[5] || 12);
  for (const part of (process.argv[2] || 'afs').split(',')){ const m = part.match(/^(\w)(\d+)(?:-(\d+))?$/);
    if (m) for (let i = +m[2]; i <= +(m[3] || m[2]); i++) jobs.push([m[1], i - 1, N, MS]);
    else for (const k of part) for (let i = 0; i < g.run(`WORLDS.${k}.list.length`); i++) jobs.push([k, i, N, MS]); }
  const total = jobs.length;
  await new Promise(done => { let got = 0; for (let w = Math.min(total, Math.max(2, os.cpus().length - 3)); w > 0; w--){ const wk = new Worker(fileURLToPath(import.meta.url), { workerData: FILE });
    const next = () => jobs.length ? wk.postMessage(jobs.shift()) : wk.terminate();
    wk.on('error', e => { console.error(e); process.exit(1); });
    wk.on('message', ([k, i, r]) => { out[`${k}${String(i + 1).padStart(2, '0')}`] = r; next(); if (++got === total) done(); }); next(); } });
  console.log('level  tries: average  typical  slowest fifth   first go   needed firefly   finished   what went wrong, per child');
  for (const id of Object.keys(out).sort()){ const r = out[id], pc = x => `${Math.round(x * 100)}%`.padStart(4);
    console.log(`${id}    ${r.mean.toFixed(1).padStart(12)}  ${String(r.mid).padStart(7)}  ${String(r.p80).padStart(13)}   ${pc(r.first).padStart(8)}   ${pc(r.helped).padStart(14)}   ${pc(r.done).padStart(8)}   ${r.n < N ? `(${r.n} children) ` : ''}${r.why}   ${'#'.repeat(Math.round(r.mean * 4))}`); }
  const bad = [], PLACE = { a: 5, f: 5, s: 5 }, TOP = { c: 4, m: 4.4, a: 3.6, f: 2.8, s: 4.6 }, hard = {};
  for (const id of Object.keys(out)){ const r = out[id], k = id[0], n = +id.slice(1); if (r.done < .9) bad.push(`${id} is not finished`);
    if (g.run(`!!WORLDS.${k}.list[${n - 1}].hard`)){ (hard[k] = hard[k] || []).push([n, r.mean]); if (r.mean < TOP[k] - .3) bad.push(`${id} is easier than the older levels`); if (r.mean > 13) bad.push(`${id} is too hard`); continue; }
    if (!PLACE[k] || n < 4) continue;                          // Classic and Mazes are older and have their own shape
    if (r.mean < 1.6) bad.push(`${id} is too easy`); if (r.mean > 4.4 || r.helped > .4) bad.push(`${id} is too hard`);
    const last = out[k + String(Math.ceil(n / PLACE[k]) * PLACE[k]).padStart(2, '0')]; if (last && r.mean > last.mean + .4) bad.push(`${id} is harder than the last level of its place`); }
  for (const k in hard){ if (hard[k].length < 20) continue; const v = hard[k].sort((a, b) => a[0] - b[0]).map(q => q[1]), av = q => q.reduce((a, b) => a + b, 0) / q.length, five = [0, 5, 10, 15].map(q => av(v.slice(q, q + 5)));
    console.log(`${k}: ${five.map(q => q.toFixed(1)).join(' > ')} tries, five levels at a time (hardest older level ${TOP[k]})`); if (five.some((q, i) => i && q < five[i - 1])) bad.push(`${k} does not climb`); }
  console.log(bad.length ? '\nLOOK AT: ' + bad.join('; ') : '\nthe shape is right'); process.exit(bad.length ? 1 : 0);
}
