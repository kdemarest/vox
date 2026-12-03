# Decisions

Open questions for Ken. Answer under each one on its **Answer:** line, in Obsidian. Claude appends new questions at the end. Once a decision is answered and implemented, it is removed from this file; the result is recorded in design.md.

Each entry has an id (a topic letter and number), the question, the options, and Claude's recommendation.

## Answered, being implemented

- **h4.** Move the hall routines that `js/bluHall.js` borrows from dress.js and carve.js out into plain shared functions. **Answer:** yes. *Queued until the blueprint steps settle.*
- **r19.** **Answer:** wait.
- **r20.** **Answer:** yes, stepping up a whole block stays automatic, and so does stepping up half a block.

- **b26.** **Answer:** yes, a shared base for the 2D layouts, "when appropriate". *After migration step 1 and the rename.*

- **u3.** Then move the blu's placement and hall routes to blocks. **Answer:** "do it". *After u2.*
- **u4.** A room's cells only as an optional rhythm. *Decided with u3.*
- **b34.** The shaft's outline. Ken's "do it" to u3 makes the shaft round once routes are in blocks. *With u3.*

- **u5.** A chasm and a river in one dungeon. **Answer:** "as is": (a), each rolled on its own until they are Organizers. *Nothing to build; record in design.md.*
- **u6.** Chasm Method A. **Answer:** "as is": (a), delete it now, before u3 (read as the recommendation). *The u3 worker does it.*

## Open

### Days and the sun (added 3 Dec 2026)

- **s4. Cast shadows.** Ken asked: "If the far side is facing away from the Sun it will be dim. I think you meant the ground on a house's far side, where its shadow would normally be cast?" Yes, exactly. A face turned from the sun already gets about a third of the light, as from all round, so a house's far side is dimmer. What is missing is cast shadow: the ground (and anything else) behind a house is lit as if the house weren't there. Town buildings have no walls yet, so nothing casts one today. Leave cast shadows for later, when there are buildings to cast them? *Recommend yes.*
  **Answer:**

### The pit, a real dungeon (added 3 Dec 2026)

- **b35. How often the variants come.** These are first guesses: 2 ways down in 5 go behind a room through the rock (b31); 1 hall in 3 between two rooms of a level, above the bottom, crosses the shaft on a bridge; 2 pits in 3 have a waterfall. Over 40 crypt pits that gave 21 ways down behind a room, 8 bridges and 26 waterfalls. Options: (a) keep these; (b) give other numbers. Recommendation: (a) until you have walked a few.
  **Answer:**

### The sun as a thing (added 3 Dec 2026)

- **s5. Which towns get which sun.** Built: a very small town (12 districts or fewer, with paths) has the little sun (30%); every other town the town sun (80%, today's); the great sun (100%) no town has yet. Towns have 11 to 16 districts now. Options: (a) keep two in use; (b) a middling model (say 55%) for towns of 13 or 14 districts, keeping 80% for 15 and up (the home town, 14 districts, would grow dimmer); (c) the great sun for the biggest towns now. *Recommend (a) until cities come.*
  **Answer:**
- **s6. A sun in a dungeon.** Built: a sun put down under a ceiling 4.5 blocks or more over the floor hangs there and lights the dungeon by day, on a new council's hours (dark 22:00 to 06:00); it gives no light while carried. Options: (a) keep it, a reward for carrying it down; (b) suns hang only in towns, lying dark anywhere else; (c) in a dungeon it never covers, lit all day and night. *Recommend (a).*
  **Answer:**

### The chasm and the river in the blu (added 3 Dec 2026)


### The town's buildings (added 3 Dec 2026)

- **t41. Which venues every town has.** Built: every town has the palace (its first mansion), the tavern (the inn), the barracks with its training grounds, a well and the park with its fountain; everything else is picked as community picks it, by its shares and chances, so some towns have no temple, no doctor or no smithy (seeds 1 to 10: a doctor in 3, a smithy in 1, a temple in none, since wisdom's one worker goes to a library, school, temple or scriptorium alike). Options: (a) keep community's picks, so the port matches; (b) guarantee a doctor and a temple too, the places an adventurer back from a dungeon wants (and a smithy?), and ask community for the same (vox needs.md); (c) another list. *Recommend (b), if those matter to play; else (a).*
  **Answer:**
- **t42. Two of the same building.** Built as community does: a venue type picked again is a third as likely, but can come twice (town 3 has two armorers, a0 and a1, each with one armorer). Options: (a) keep it; (b) at most one of each building in a town of 20, the second pick adding a worker to the first. *Recommend (b).*
  **Answer:**
- **t43. "Palace" for a town of 20.** Community's ids are kept, so the first mansion is the palace (the ruler's household) and a second an estate (a noble's). Options: (a) keep community's words; (b) vox's own names for its small towns (the reeve's hall, say), keeping community's ids underneath. *Recommend (a) until community's culture data names them (vox needs.md).*
  **Answer:**
- **t44. Who lives at their work.** Community houses the ruler, nobles, priests and farmers at their venues (`houseAtWorkplace`). vox does so only for the mansions: a priest or farmer lives in a house or shack, and the temple and farm hold no beds, so the 20 stay in homes of 6, 4 and 2. Options: (a) keep it until the port; (b) a temple or farm holds its keeper's household now, taking a house's place. *Recommend (a).* Community answered (3 Dec 2026): `houseAtWorkplace` moves the worker's whole household into the venue: the farmer and farm hand, ruler, noble, peddler and priest. `houseAtWorkplaceIfSingle` (shepherd, cowboy, guard) never moves anyone; it only keeps them from sharing a home with friends. In vox the farm is open fungus fields and the peddler's is a wagon in a lot, so (b) would need a farmhouse and a wagon to sleep in.
  **Answer:**

### Places to see, and naming what's tapped (added 3 Dec 2026)

- **v1. Who may go where.** Built: a sight puts you anywhere the walk check reached from the entry, at once, the screen fading in from black: past a locked door, onto the far side of the chasm, into the climax beside its boss, whether you've been there or not. Options: (a) keep it, a way to look; (b) only places you've already walked to, the rest listed but greyed; (c) keep it, but only on Debug's page, so the pack stays the game's. *Recommend (a) while the dungeons are being built and looked at, then (b) or (c) once they are played for real.*
  **Answer:**
- **v2. What a tap on a monster says.** Built: its kind ("giant rat"), and its name if it has one (none has yet). Options: (a) keep it; (b) also what it's doing, as its Want says ("giant rat: eating the food", "ghoul: angry"). *Recommend (a): (b) is easy to add when it helps you read a fight.*
  **Answer:**
