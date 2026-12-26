# Design: 100 harder levels and a full reset (2026-12-26)

**Why.** The last batch turned out too easy, and a bump that only sent the arm home cost nothing. Asked for: 20 new
levels in each of the five worlds, clearly harder, and a bump that starts the whole level again.

**The reset.** A bump puts back everything: treats, keys, coins, doors, friends, animals, guards. It takes under a second,
with a soft sound and a small puff where things return. It holds in every world, old levels included. Star Path has
nothing that bumps, so nothing changes there. A wrong letter, number or plate is not a bump: only that puzzle goes back.
- Because every retry now starts with the same timing, a guard can always be in the way at the natural moment. Three old
  Classic levels had become such traps and were softened: 19 (second dog), 20 and 30 (the bug). To undo: git history.
- The firefly counts goes that got no further than ever before, so it still comes when someone is stuck.

**How hard, measured.** `tests/child.mjs` plays every level with a pretend child and counts tries. Old and new levels were
measured with the same version after the reset. The first new level of a world is at least about as hard as its hardest
older one; the numbers climb five by five. They compare levels; they do not prove how hard one feels.

**Hard from planning.** New parts: letters that spell a word, numbers in order, coins or plates that make a number, doors
that swap with a button, doors on a clock, presents a friend opens, a treat with a bell that wakes everyone (take it
last), a stretch limit. Walls always leave the usual room for a finger; crossing a patrol at the right moment is allowed
in these levels only. Words are three or four letters, shown as a picture or written, and spoken by the device.

**Unlocking.** The first new level of each world is open to everyone (purple in the menu). Old stars and unlocks stay.

**How the levels were made.** Adventure, Friends and Classic by hand. Mazes and Star Path boards were found by a search
that threw away every board the game's own solver could not finish, then checked and sorted by the measured tries.

**Considered and dropped.** Mixing the new levels into the old lists (would move saved stars); starting over after a wrong
letter too (a slip of the finger would cost too much); smaller gaps (hard for the hand, not for the head).
