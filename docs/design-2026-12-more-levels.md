# Design: smoother play, 30 Adventure levels, two new kinds of game (2026-12-24)

**Why.** Kelly asked for a smoother game, 30 new levels a 5-year-old solves alone after a couple of
tries, better graphics, and new objectives. Difficulty must come from working something out.

**Approach picked.** Keep one self-contained `index.html` (no build step, opens by double-click, no risk
of an iPad holding a mix of old and new files). Add rules that make a level a small puzzle:
key and door, bring home several treats, feed the hungry pal who blocks the way, gems that fill a door,
and lights out. Considered and dropped: splitting into modules (caching risk, no gain for play) and
painted AI backgrounds (would not match the drawn characters, heavy to download).

**New worlds** (Classic and Maze keep their levels, order and saved progress)
- `a` Adventure, 30 levels in six places of five. A new idea opens each place in an easy form, and
  easier levels sit in between.
- `f` Feed the Friends, 10 levels: carry each friend the food in the thought bubble.
- `s` Star Path, 10 levels: light every star with one arm that cannot cross itself. Backing up undoes.

**Kind rules**
- Anything that has happened stays: opened doors, collected gems, fed pals. A bump only drops what is
  in the hand. So no order of play can leave a level unwinnable, and a retry costs a second.
- After 3 tries without progress, or 30 quiet seconds, a firefly shows the way to the next step.
- A restart button is always on screen.

**Controls.** The arm follows the finger's real path at a top speed instead of jumping, slides along
walls instead of sticking, and pulls back when the finger goes back over it.

**Smoothness.** Still things are drawn once and reused; nothing runs while the menu is open; the
picture is drawn at the screen's own sharpness and steps down by itself on a slow device.

**After review** (a fresh code reviewer, and Gemini on the look and the levels, 2026-12-24)
- Taken: resting thumb, bump while feeding on slow devices, finger that never lifts, bottom edge, sharpness step-down,
  food in any order, food swap, whole-trip hint, green ring, clearer dark levels, castle colours, scenery moved off
  treats, Adventure 20 and 28 redesigned (too close to 17 and 24).
- Not taken then: Adventure 15, 19 and 24 stay easier on purpose, as rests (changed below); the emoji on the level buttons stay.

**Harder, after the first real play** (2026-12-25). Kelly played Adventure 1 to 6 and found them easy even for a 5-year-old.
- A pretend young child (`tests/child.js`) now plays every level and counts tries, so difficulty is compared, not guessed
  level by level. A try is a go that got nowhere; goes that bring a key or a treat home do not count.
- Its numbers are guesses. The four times (0.43 s to react, 1.09 s to choose) come from a web search summary for ages
  4 to 6; the source page could not be opened to check them.
- Adventure from 5 (not 8 and 11 to 13), Friends from 5 and Star Path from 3 were retuned with moving things in a readable rhythm, order, and
  wrong food off to the side. A fresh reviewer found that six of the new patrols left
  too narrow a lane; they were moved, and `tests/lanes.mjs` now measures every lane (72 or more, about 19 mm to the eye). Star Path 5 to 10 became easier: they were far too hard.
- The hand that carries the right food may now come at the hungry animal from any side.
- Maze 18 (an old level): the bug hung over the lollipop and hardly anyone could pass; its patrol is now shorter.
- Undo: `git revert` this one commit; level numbers and saved progress are not touched by it.

**Undo.** All on the branch `more-levels-smoother`; `main` is the live game, untouched.
