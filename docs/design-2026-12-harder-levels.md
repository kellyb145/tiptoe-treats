# Design: 100 harder levels and a full reset (2026-12-26)

**Why.** The last batch turned out too easy, and a bump that only sent the arm home cost nothing. Asked for: 20 new
levels in each of the five worlds, clearly harder, and a bump that starts the whole level again.

**The reset.** A bump puts back everything: treats, keys, coins, doors, friends, animals, guards. It takes under a second,
with a soft sound and a small puff where things return. It holds in every world, old levels included. Star Path has
nothing that bumps, so nothing changes there. A wrong letter, number or plate is not a bump: only that puzzle goes back.
- Because every retry now starts with the same timing, a guard can always be in the way at the natural moment. Six old
  levels were like that and were softened: Classic 10, 19, 20 and 30, Mazes 16 and 19 (calmer dogs, slower bugs). To undo: git history.
- The firefly counts goes that got no further than ever before, so it still comes when someone is stuck.

**How hard, measured.** `tests/child.mjs` plays every level with a pretend child and counts tries. Old and new levels were
measured with the same version after the reset. The first new level of a world is at least about as hard as its hardest
older one; the numbers climb five by five. They compare levels; they do not prove how hard one feels.

**The table** (average tries of the pretend child, 1 = first go; 50 children a level).

| World | Older levels: average | Older: hardest | New: first five | next five | next five | last five |
|---|---|---|---|---|---|---|
| Classic | 2.3 | 4.0 | 4.5 | 4.8 | 5.5 | 6.8 |
| Mazes | 1.9 | 4.4 | 4.7 | 4.9 | 5.5 | 7.6 |
| Adventure | 2.1 | 3.6 | 4.3 | 5.0 | 6.2 | 8.7 |
| Friends | 1.9 | 2.8 | 3.8 | 4.9 | 5.7 | 7.4 |
| Star Path | 2.5 | 4.6 | 5.6 | 6.8 | 8.0 | 9.6 |

Level by level:
- Classic 31 to 50: 4.6, 5.5, 4.5, 4.1, 4.0, 3.8, 5.7, 4.8, 4.9, 4.6, 4.8, 5.0, 6.4, 6.3, 4.8, 6.4, 6.4, 8.0, 6.8, 6.3
- Mazes 21 to 40: 5.7, 4.3, 4.2, 4.7, 4.6, 4.3, 5.9, 5.3, 4.5, 4.7, 4.6, 4.5, 4.6, 6.2, 7.7, 7.0, 7.1, 8.6, 7.1, 8.2
- Adventure 31 to 50: 4.5, 4.9, 4.2, 4.2, 3.7, 5.3, 5.7, 5.2, 4.2, 4.8, 5.6, 6.0, 6.1, 5.4, 8.1, 8.5, 8.3, 8.6, 9.1, 9.2
- Friends 11 to 30: 3.1, 3.1, 3.6, 5.3, 3.8, 4.5, 4.9, 4.8, 5.1, 5.1, 4.7, 6.1, 5.7, 6.5, 5.7, 6.1, 6.6, 6.9, 8.7, 8.6
- Star Path 11 to 30: 4.7, 5.6, 5.7, 5.6, 6.3, 6.4, 6.5, 6.3, 7.7, 7.1, 8.5, 7.1, 7.8, 8.3, 8.3, 9.8, 8.7, 9.7, 9.6, 10.3

The older levels were measured before 10 (Classic), 16 and 19 (Mazes) were softened as well.

**Hard from planning.** New parts: letters that spell a word, numbers in order, coins or plates that make a number, doors
that swap with a button, doors on a clock, presents a friend opens, a treat with a bell that wakes everyone (take it
last), a stretch limit. Walls and wrong blocks always leave the usual room for a finger; crossing a patrol at the right moment is allowed
in these levels only. Words are three or four letters, shown as a picture or written, and spoken by the device.

**Unlocking.** The first new level of each world is open to everyone (purple in the menu). Old stars and unlocks stay.

**How the levels were made.** Adventure, Friends and Classic by hand. Mazes and Star Path boards were found by a search
that threw away every board the game's own solver could not finish, then checked and sorted by the measured tries.

**Considered and dropped.** Mixing the new levels into the old lists (would move saved stars); starting over after a wrong
letter too (a slip of the finger would cost too much); smaller gaps (hard for the hand, not for the head).
