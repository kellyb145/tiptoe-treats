# Tiptoe Treats — project guide

A single-file HTML5 canvas game for children. Drag anywhere and a stretchy arm follows the finger to grab treats without
touching the guards. No ads, no lives, no timers on a level: a bump is a gentle sound and the level starts again at once.

**This repository is public.** Write nothing in code, comments, notes or commit messages about any real child: no name,
age, school or ability.

This is a **standalone side project**. It is intentionally isolated from Kelly's other
work (DeepThought, scanners, etc.) and does not need to be reviewed in those sessions.

## Repo & deployment
- The **entire game is one file**: `index.html` at the repo root. No build step, no deps.
- `tiptoe-treats.html` is a tiny redirect stub to `index.html` (preserves old iPad
  home-screen shortcuts). `apple-touch-icon.png` is the whale-shark home-screen icon.
- Canonical git remote: `github.com/kellyb145/tiptoe-treats`. Local working copy lives
  in this folder (`C:\AI projects\TiptoeTreats`).
- Hosted on **GitHub Pages** (legacy build, `main` branch, root). Any push to `main`
  redeploys. Live at https://kellyb145.github.io/tiptoe-treats/
- **Only commit/push when Kelly asks.** A CLAUDE.md/doc change never needs to be pushed
  to make the game work — Pages only serves `index.html` + assets.

## Deploy gotchas (learned the hard way)
- **Never hand-commit a `CNAME` file.** Kelly does not own tiptoe-treats.com. Doing so
  once wedged Pages: every deploy failed with an opaque "Deployment failed, try again
  later," surviving even a Pages disable/re-enable.
- GitHub Pages intermittently returns **"Deployment failed, try again later"** with no
  real cause. The reliable fix is to push an **empty commit** (`git commit --allow-empty`)
  to retrigger a fresh deploy.
- The Pages build API (`/pages/builds/latest`) can report a **stale "building"** status
  while the underlying workflow run has already failed. Trust `gh run list` for the truth.
- Git Bash `curl` on Kelly's machine **fails TLS to github.io (exit 35)**. Use PowerShell
  `Invoke-WebRequest` for any live-URL checks.
- After a push, verify the live site actually serves the new bytes (fetch with a cache-bust
  query and grep for a new string) — don't trust "it deployed."

## Code map (all inside `index.html`)
- **Worlds**: `WORLDS` maps a key to a level list: `c` Classic 50, `m` Mazes 40, `a` Adventure 50, `f` Friends 30,
  `s` Star Path 30. The last 20 of each come from `HARD` (purple in the menu, `L.hard`, first one at `WORLDS[k].hard`); that
  first one is open to everyone, the others need a star on the one before. `index.html#all` opens every level for trying out.
  Progress for all of them is in localStorage `tiptoe-v2` = `{c:{unlocked,stars}, m:..., a:...}`
  (v1 migrates, missing or damaged worlds start fresh). Only ever add levels at the end of a list.
- **Level data**: old levels use `treat` + `blockers`; new ones use `treats[]` + `walls [x,y,w,h]` and may add
  `gates` (`c`: `y`/`p`/`b` key colour, or `gem` = all gems), `things` (`key`, `gem`, `item`), `friends`
  (`wants` list), `dark`, or `rows` (star path grid: `S` start, `*` star, `.` plain pad, space = none).
- **Hazards** (`haz[]`): `dog` / `parent` cycle safe, warn, active; `bug` patrols and is always active (drawn as
  grasshopper, crab, ghost or alien by scene); `pot` / `cactus` / `spike` never move; `pal` is a hungry animal that
  blocks the way until it is fed `wants`.
- **Two-tier collision**: `hazBodies()` always touch-sensitive (body +6), `hazCircle()` ring only while active (+10),
  walls and closed gates +10 (`hitBlocker`). The floor is solid: before 2026-12 the arm could slide under everything.
- **A bump starts the whole level again** (`freshLevel`): treats, keys, doors, friends, animals and guards go back to the
  start, in every world. Nothing is kept, so no order of play can make a level unwinnable. A wrong letter, number or
  plate only puts that one puzzle back (`wrongStep`), and a wrong block counts only when the hand is really on it (`WRONG_R`). Every retry meets the same timing, so a guard that is always in the
  way at the natural arrival time makes a trap: measure with `tests/child.mjs`. Star Path has nothing that bumps.
- **Puzzle parts** (helpers above `HARD`): `spell` / `count` doors open when `tok` blocks are taken in order, `makes` doors
  when `num` coins make the number, `flip` doors swap with a `btn` of the same colour, `timed` doors open for some seconds
  after a `clock` (never shut on the arm), `eats` friends want an exact number from `plate`s, `reads` friends ask with a
  written word, `after(who, thing)` is a present that friend opens, a treat with `bell` wakes every guard for good, `sum`
  on a level makes treat tags add up, `meter` + `armMax` limits the stretch. The board on top (`drawBoard`) shows the task and
  `say()` speaks it with the device's own voice. On star boards `seq`, `word` and `sum` do the same for pads.
- **Arm**: finger positions go into `queue`; `feedArm` follows them at `ARM_SPEED`; `addTowards` glides along a wall
  while the finger is within 60 px; `trimLoop` pulls the arm in when it comes back over itself.
- **Fingers**: `downs` remembers every finger on the glass, `take()` decides who leads. A thumb that never moved gives way
  to the finger that plays; a palm put down during a drag changes nothing. After a treat the same finger can go straight
  on; after a bump it must first come back to the child (`armHome`, `rest`).
- **Food**: friends take any food in their bubble in any order (`wishes`, `ate`). Food nobody wants is swapped on the way.
- **Hint line** (`hintLine`): first level of each world and any level with `hint:true`; follows the real way round walls.
- **Scenery steps aside**: `roomFor` moves the window, picture, sun or planets so they never sit behind a treat or key.
- **Firefly helper**: after 3 tries without progress or 30 s, `findRoute()` (path levels) or `trailSolve()` (star path)
  shows the next step. The tests use the same route finder, then play it with the real rules.
- **Drawing**: `#bg` canvas holds everything still, painted once per level (`paintStill`); `#cv` holds the rest.
  `sprite(id, ...)` paints once and reuses, so nothing inside its paint function may depend on `t`. `SC` is canvas
  pixels per game unit (max 2); `watchSpeed` lowers it on a slow device. The loop only runs while a level is open.
- Logical canvas 1000x700, floor y=615, kid x=145, shoulder (167,515). All art is canvas-drawn, all audio synthesized.

## Level-design rules: DO NOT BREAK (impossible levels have shipped before)
1. **Every patrol must leave a PERMANENT safe lane** the resting arm can use.
2. **Corridors at least ~90px** for little fingers.
3. **Guards open in their safe phase** (automatic: the cycle starts at 0 = safe).
4. **A treat's grab point must clear every guard BODY circle.** Low treats (candy 26, whale 45, ray 48) next to a
   floor dog are the classic trap.
5. **Two guards whose rings both reach the arm must be in step** (same safe/warn/active, no `off`).
6. **A pal's ring must close its passage**: ring + 10 has to reach the wall + 10 on both sides (`sneaky` checks it).
7. Show a new idea first in an easy level, put easier levels in between, and make the goal clear without words.
8. Target: a few tries, then solved without help. Difficulty comes from working something out, never from small gaps.
   Adventure 1 to 3 teach. From level 4 a pretend child needs 2 or 3 tries on average, rising inside each place; the
   last level of a place is its hardest and the next one is easier. Friends and Star Path have the same shape.
9. **Wrong food (a decoy) never lies on the way to something needed**, or the hand picks it up by accident.
   **Hard levels** start at least as hard as the hardest older level of their world, climb five by five, and nearly every
   pretend child still finishes (`tests/child.mjs` checks all three). There a patrol may close a lane for a moment, so
   crossing at the right time is part of the puzzle, but the walls alone always leave 72 (`tests/lanes.mjs`), also
   beside the wrong letters and coins. `shut()` takes walls and doors that end near an edge right up to it.
10. **A short patrol is harder than a long one** (the bug is always in the way). To ease a level, lengthen the patrol or
   slow it down before you take it out. Keep it clear of wish bubbles and of the spot where a treat is grabbed.

## Tests: run before every push
- `node tests/solve.mjs [worlds]` (about 5 s) plays every level through the real pointer handlers and `update()` at
  several speeds and orders, and fails if a level cannot be finished or a door or pal can be sneaked past. It also
  prints how often a child who only taps, or drags straight at the treat, would win (0% = needs thought).
- `node tests/lanes.mjs [worlds]` (5 s) measures the tightest spot of the best safe way past every wall and patrol, and
  fails under 72 (rule 1 and 2). Run it after moving any bug: a patrol can narrow a lane that the walls leave wide.
- `node tests/child.mjs [levels] [children] [file] [seconds per level]` (all hard levels: 4 minutes, in the background) lets a pretend child play: slow to react, shaky, cuts
  corners, impatient, tries the obvious wrong idea first. Prints the tries per level and fails when the shape is lost.
  **Its numbers are guesses** (listed at the top of `tests/child.js`): good for comparing levels, no proof of how hard a
  level feels. When a real child plays, trust the child and correct the guesses.
- `node tests/feel.mjs` small hands: resting thumb, palm, slow frames, finger that never lifts, screen edge, food rules,
  sharpness step-down.
- `node tests/touch.mjs [folder]` real touch events at iPad size: old save, menu, bump, retry, win, star path.
- `node tests/shots.mjs <folder> a1-30 f1-10 s1-10` overview pictures. Look at them.
- `node tests/perf.mjs <file> [label]` frame times; run it alone. `THROTTLE=20` imitates a very slow device.
- The browser tests use the installed Chrome and a Playwright copy; set `PLAYWRIGHT_DIR` if it moves.

## Working notes
- Match the file's existing terse style (compact canvas helpers `rr`/`ell`/`line`, dense one
  hazard/level per line). Keep everything kid-gentle.
- When Kelly asks for difficulty changes, tune the per-level seconds/speeds, then re-run `tests/solve.mjs`, `tests/lanes.mjs` and `tests/child.mjs`.
