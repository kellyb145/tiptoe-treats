/* Plays every level, old and new. Usage: node tests/solve.mjs [levels, e.g. a or cmafs or a31-35,f12]   Exit code 1 on any problem. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadGame } from './harness.mjs';
/* Adventure 18: the blue door leads to an empty room on purpose. */
const MEANT = { a18: 'door-b' };
const here = path.dirname(fileURLToPath(import.meta.url)), FILE = path.join(here, '..', 'index.html');
if (!isMainThread){
  const g = loadGame(FILE); g.run(fs.readFileSync(path.join(here, 'player.js'), 'utf8'));
  parentPort.on('message', ([k, i]) => {
    let r;
    if (k === 's') r = g.run(`playTrail(${i})`);
    else r = g.run(`(() => { const k = '${k}', i = ${i};
      const runs = [play(k, i), play(k, i, { v: 420, look: 2.3 }), play(k, i, { v: 950, look: .4 }), play(k, i, { v: 650, look: 3.1, shuffle: 1 }), play(k, i, { shuffle: 2, look: 1.7 })];
      return { win: runs.every(r => r.win), bumps: runs.map(r => r.bumps).join(' '), secs: runs[0].secs, steps: runs[0].steps.join(' > '), long: Math.max(...runs.map(r => r.long)), sneaky: sneaky(k, i), tap: hasty(k, i, 'tap'), straight: hasty(k, i, 'drag') }; })()`);
    parentPort.postMessage([k, i, JSON.parse(JSON.stringify(r))]);
  });
} else {
  const g = loadGame(FILE), jobs = [], out = {};
  for (const part of (process.argv[2] || 'cmafs').split(',')){ const m = part.match(/^(\w)(\d+)(?:-(\d+))?$/);
    if (m) for (let i = +m[2]; i <= +(m[3] || m[2]); i++) jobs.push([m[1], i - 1]);
    else for (const k of part) for (let i = 0; i < g.run(`WORLDS.${k}.list.length`); i++) jobs.push([k, i]); }
  const total = jobs.length, n = Math.min(total, Math.max(2, Math.floor(os.cpus().length / 2)));
  await new Promise(done => { let got = 0; for (let w = 0; w < n; w++){ const wk = new Worker(fileURLToPath(import.meta.url));
    const next = () => jobs.length ? wk.postMessage(jobs.shift()) : wk.terminate();
    wk.on('error', e => { console.error(e); process.exit(1); });
    wk.on('message', ([k, i, r]) => { out[`${k}${String(i + 1).padStart(2, '0')}`] = r; next(); if (++got === total) done(); }); next(); } });
  const puzzle = id => +id.slice(1) > g.run(`WORLDS.${id[0]}.hard`);        // a harder level may have a door that is a detour or a trick: shown, not a fault
  let bad = 0;
  for (const id of Object.keys(out).sort()){
    const r = out[id]; if (!r.win) bad++;
    if (r.sneaky?.length && String(r.sneaky) !== MEANT[id]){ if (!puzzle(id)) bad++; r.steps += `   CAN BE SNEAKED PAST: ${r.sneaky}`; }
    console.log(id, r.win ? 'ok  ' : 'FAIL', id[0] === 's' ? `stars ${r.stars}  finished by wandering ${(r.luck * 100).toFixed(1)}%` :
      `bumps [${r.bumps}]  ${r.secs}s  arm ${Math.round(r.long * 100)}%  tap ${Math.round(r.tap * 100)}%  straight ${Math.round(r.straight * 100)}%  ${r.steps}`);
  }
  console.log(`${total - bad} of ${total} levels finished, with no way round any door or pal`);
  process.exit(bad ? 1 : 0);
}
