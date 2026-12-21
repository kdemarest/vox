# Creatures: making a new kind

A creature is rows of data in `js/entities.js`, never code keyed to its kind. To add one:

1. **Senses** (its row): size, sight, hearing, `hostile` or `beast`, `attack` (a row of Attacks), and what sets it apart:
   - `shape`: its boxes in Shapes (colour numbers 0 its own, 1 a red eye, 2 its own darker, 7 teeth); `ShapeTop` and `Heads` say its height and its head. A kind with none is `upright`, which has arms: give a beast its own shape (the giant frog's `frog`), or it is drawn as a man-shaped figure.
   - Arms: a shape in `Arms` (shoulder, length) has two, the right's shoulder as given, the left's mirrored across. Both hang, both clutch salted eyes; a blow moves as many as its `arms` says (below), the right first. A shape not in `Arms` has none, and its blows must be ones with `arms: 0`.
   - `segments`: a row of Segmented, for a long body that follows its head (below).
   - `glides: 'water'`: it moves itself through water in 3D (`glide`); `habitat: 'water'`: it never leaves the water. `lurks: n`: hunting no one, it walks into water n deep or more within 8 blocks and hangs there waiting; `retreats`: struck on land, it goes back there and waits till one is in the water.
   - `flies`, and `soars: { radius, over, speed }`: it circles one (or its home) in the air.
   - `flock`: a row of Flocks (the pale bats' `vultures`), for one that soars: it comes as a whole flock of `n` [least, most] to a room, circling round its middle (`share` of its narrower span out, from `least` to `most` blocks) at its height (`aim.high` over the floor, below), each `spread` higher or lower, at `speed`. Every `every` [least, most] s one is sent down, yellow, to sweep the room (`sweep: { stops, speed }`: stops of its open floor, at its low height, `aim.low` over the floor there); seeing one on its way, it turns red and hunts one (its `soars` and its swoop); not seeing one for `forget` s, it goes back up. One away at a time. Its room must be tall and broad (`Roomy` in js/dress.js: the pale bat's, 8 high and 14 across; drawn for a smaller room, another kind is). `Entities.flockIn(kind, map, most, r)` makes one over a flight map (`flockMap`, below), its chances `r` seeded; a Test Box's `{ name, kind, flock: <room id> }` too.
   - `waterHides: n`: it never sees one whose eyes are under water, unless it hunts one already and one's eyes are n blocks under the top or less (`Entities.underWater`); hunting one under water, it circles over the top and dives in.
   - A bigger copy of a shape is a row of `ScaledShapes` (`{ of, by }`: the great bat, the bat 2.2 times over), its lowest point kept, its head and marks scaled with it.
   - `ceiling: { near, ahead, look, says, onto }`: it starts on the ceiling and drops; `onto`, as soon as one is under it.
   - `floats`: stunned in water, it rises to the top and lies there.
   - `relentless`: once it has seen one, it always knows where one is.
2. **Pauses**, a [least, most] or null, and **Looks**, its colour, for every kind. Its colour never changes with its mood: hostile, it shows three red Alarm Marks over its head; warning, two yellow ones (`AlarmMarks`, drawn from `MarkAt`: its head box's top, from `Heads`; brought toward the eye by its shape's half width, `MarkFront`, so its own body never hides them, and drawn as big to the eye as from there). Seen from `AlarmBelow` blocks or more under its head, looking up `AlarmSteep` degrees or more, they lie flat, fanned forward from its face (`MarkFace`), facing down. A shape's colour 10 is its kind's `Markings` (the night hawk's white wing patches).
3. **Where it lives**: a theme's `kinds` in `js/dress.js` put it on a room's floor; a theme's `swimmers: { kinds, n }` put n in each room's water once the water is known. A kind with `habitat: 'water'` can only be a swimmer.

## Fighters, foes and factions

Every entity has one core (Ken, 16 Dec 2026: "being a Town's person is an aspect of an entity ... the core of monsters and townspeople be unified"). Townsfolk have a blow like any kind with arms, and nothing in the code is keyed to `folk`. `folk` only says a kind is a clothed people, for its look and its activities.

- **A fighter** is anything that can be fought: an entity, or the player as `Entities.you` (`{ you: true, body, pos, faction }`).
- **`m.foe`** is the fighter it fights. Every blow, hold, latch and swoop reads it: `hit(m, way)`, `hurtFoe(m, damage)`, `beforeFoe(m, deg)`, `faceSpot(m, a)`.
- **Factions** (`Factions`, `FactionOf`; d2): settlers, wild, dead, raiders, and outlaws (the cultists, smugglers and cutthroats). Each row has:
  - `foes`: the factions it fights on sight;
  - `kin`: whether all its members are allies. The wild aren't: a creature is allied only with its own kind, so a bear may hunt a slug;
  - `one`: what a member is called. A tap names it: "goblin, raider" (Ken, 17 Dec 2026, f1);
  - `sign`: the colour of the band its members wear on the upper left arm, or null where their look already says it (beasts, the dead). A member whose shape has no arm, in a faction with a sign, is a loud error.
  - A kind gets its faction from `FactionOf`, wild where none is named. `m.faction` overrides it where what it is there says otherwise: a mine's wildcatters, men who are raiders (`Dwellers.faction`, js/organizeMine.js).
  - An ally's harm does no harm and angers not: the player's tap on a townsperson.
  - A faction's `foes` makes its members hostile to those factions on sight (`hostileNow`).
- **Struck by someone:** `struck(m, damage, shove, at, by)`, `harm(..., by)` and `angerOf(m, t, by)` say who did it, a fighter or null (drowning). A missing `by` throws.

- **Keeping a foe** (`chooseFoe`, each think; Ken, 17 Dec 2026): a creature keeps the foe it's engaged with. An entity foe stays its foe until it is dead or down. The player stays its foe while it knows where the player is (`seenAt`, `heardAt`). Only then does it look again.
- **Choosing a foe:** the nearest fighter it fights on sight (`fightsOnSight`) that it **perceives** (`perceive`), the player among them.
  - `perceive(m, f, t)` returns what each of its senses gives: sight (cone, light, line of sight, sneaking, a carried light, pitch, water), hearing (running, walking, muffled), the dead's life sense, the relentless' knowing. It changes nothing: `sense` keeps the result for the current foe.
  - It fights a fighter on sight when:
    - the fighter isn't its ally;
    - its blow is one dealt to entities (`Attacks`, `onEntities`; holds and the ooze's touch are the player's only);
    - and either its faction's `foes` names the fighter's faction, or its kind is hostile by nature and the fighter is a settler.
  - **Only near the player** (`FightNear`, 24 blocks): entities take each other as foes only that near the player, so the player comes upon a fight in progress (Ken: Flogue's "creatures didn't fight much if the player couldn't see or hear it").
- **Blows between entities:** `hit` on an entity foe is `struck(foe, damage, knock, at, m)`, as the player's weapon is. A hold's harm (`hurtFoe`) goes through `harm`.
- **Disabled** (`Disables`, `disable`, `downStep`): an entity's blow that brings one to zero disables it. Nobody dies of it; the player's blows, fire and water still kill. It lies prone, still, and can talk (Ken).
  - A creature stays down 12 game hours (`clock.time`), then gets up whole (d3).
  - A follower (`m.leader`) stays down 30 game seconds, and longer while danger is near (`dangerNow`: any entity showing Alarm Marks whose foe is the player or a follower, and that knows where it is). It gets up at no hp and heals (d4).
  - Those fighting it look for another foe.
- **Natures** (`Natures`, every kind a row; Ken, 17 Dec 2026, f2): `is` (its classes: people, undead, vermin, beast, slime, amphibian, reptile, fish, bird, flier), `diet`, `preys` (classes or diets it hunts, most wanted first), `hunger` (game hours between meals), and optional `might` (times its blow's damage on an entity; the player always takes 1).
  - **Hunting is not hating.** A hungry predator (`hungryNow`) is against what it preys on (`against`), and takes the most wanted prey it perceives as its foe. It never preys on its own kind.
  - When it brings its prey down, it feeds there (the eat activity) and isn't hungry again for `hunger` hours.
  - Hunters today: water snake, cave spider, cave bear, giant bat, gar. The night hawk's prey comes with the chickens (P4).
- **Grudges** (`grudge`, `grudgeOf`): an entity harmed by another that isn't its ally remembers it for 24 game hours and fights it on sight. A beast set on whoever struck it, by a grudge or as prey, fights back instead of panicking.
- **Fear** (`fears`, Intents `afraid`): one with a mind that perceives a hunter after it fears that hunter, apart from its own foe. It runs about 9 blocks from it for 6 s after it last perceived it. A creature that is asleep or eating fears nothing.
- **When a fight ends:** when its foe goes down, a fighter calms down (panic and anger cleared) and looks again.
- **Healing** (`Healing`), every entity's, as the player's: 10 s after the last harm, a fifth of its hp every 2 s; not while down.
- **What it senses** of its foe comes from `signalsOf(f)`: running, sneaking, hidden, muffled, carrying a light, in water. The player's come from the play; an entity's from its own body.
- Boxes: `entity-fight`, `fight-near`, `follower-down`, `predation`, `faction-signs`.

- **Hunting, feeding, retiring and fleeing are shared** (P4, Ken, 16 Dec 2026: "the hawks behavior should NOT be a one off"). Any kind gets them from its row:
  - **Prowl** (Intents `prowl`): a hungry walker that perceives no prey goes to the prey it knows of (`preyKnown`, within 30 blocks).
  - **A flock's hunt** (`huntFor`, `flockStep`): a hungry member is sent down first. Its sweep goes to its prey wherever the prey is, stays over it up to 3 s, then circles round it. Out of the player's range, it flies there too, slowly (`farStep`). How far a happening's flock goes hunting is its row's `hunts`.
  - **Feeding** (`disable`): a hunter that brings its prey down eats beside it. A flier comes down to it first (`alight`).
  - **Retiring** (Natures `sated: 'retire'`): fed, a flock's member flies to its roost (up to its flock's height first), and a walker goes home, until its next time out. The night hawk's meal lasts the night.
  - **Fleeing** (Intents `afraid`): a hunted one with a home, a town's person, runs home (`refugeOf`). Others run away.
  - A soarer's wings are heard (`signalsOf`, `moving`): it flies itself, so its body never moves.
  - A flier hunting sees what's below it, not only what's ahead.
  - What a hunter takes is its own (Ken, 17 Dec 2026: "who cares what the hawk takes? as long as they are causing trouble"): a hawk sent for the pen's chickens may take a man it meets on the way.
  - A swoop kept from before its foe (`fromFront`) for `frontWait` seconds (6) comes from anywhere, that once; the wait starts again after each swoop. A fleeing hen with its back to a hawk is still struck.
- **Nobody rests in a flame:** an activity's spot is never where a fire burns at the feet or (tall) the head (`activitySpot`). A man resting in the home town's tavern burned to death beside a wall vent.
- **Livestock** (a purpose's `dress.lives`, js/purposes.js): what lives in a space of that purpose, whatever the theme's creatures. The pasture's is chickens: 5 to 7 in a dungeon room (js/dress.js), or in a town's pen (`livestock`), where they wander only inside the fence (`m.within`). The pen's goat stand-in is gone.
- **The chicken:** the settlers' livestock, white, a red comb. It pecks if cornered or struck, sleeps the night, and runs from a hunter. Its shape is `hen`.
- **The night hawks** hunt chickens before people (Natures `preys: ['fowl', 'people']`). They live in the home town (crypt 1), whose pen is there because their happening needs one (Happenings `needs`, js/happenings.js; Town.venuesRoll places it). Box `town-hawk-hunts`.

The moods stay as they are, each a field of its own (`angry`, `panic`, `warned`; the kind's `hostile`). Each one says whom it's about: the foe, or `fear.of`.

All four phases (P1–P4, approved 16 Dec 2026) are built.

## Memorials: who is important, and how big each kind is
When someone important dies, they burst into bits as every creature does, and a memorial is also left where they fell (Ken, 18 Dec 2026).
- **Who is important** is `Important` in `js/entities.js`: any entity with one of its fields. That is a person of a town (`person`), one of the cast with a name (`name`: the quest figures), or a dungeon's boss (`boss`, set from its room's dressing). Anything else, a rat or a ghoul, leaves only its bits.
- **How big each kind is** is `Bulk`: `small`, `medium` (a person's size) or `large`. Every kind of `Natures` is listed, and so are the bosses that use the default rows (the troll, the barrow lord). A new kind needs its size, or vox won't load.
- **What each size leaves** is `Memorials` in `js/play.js`:
  - small: a little memorial stone, which goes in the pack;
  - medium: a headstone, carried only in the hand (`Bulky`);
  - large: a stone that fills its block (`MEMORIAL_STONE`), which can't be moved, and is read by a tap.
- Each memorial says whom it remembers and the day they died ("In memory of the baker, who died on day 3"). A thing keeps it in its `of` field, which is saved; a stone keeps it in the area's `memorials`. Community keeps only the area someone died in (`diedAt`).

## Segments

A row of `Segmented`: `n` boxes, each `gap` long, from its head's attach point `at` (in its own frame) back along its trail, `size` [wide, high] tapering to `taper` of it, swinging `wave` either side as it moves, `swings` whole swings along its length (1: two bends, the gar's; 1.5: the water snake's S). `hang`, n+1 points in its own frame, poses it while it hangs from a ceiling. `beat` (optional) `{ wave, hz, dart }`: its tail beats side to side all the while about its still head, `wave` blocks at the tail, `hz` a second, `dart` times as fast in a lunge's dart (the gar's); `wind` (optional) `{ still, freeze, wave, hz }`: through a lunge's wait it freezes (its beat dying away over `freeze` s) for the `still` share of the wait, then beats ever harder, up to `wave` at `hz`, as the dart comes. `relax` (optional): still or turning in place, its body swings round straight behind its head, as 1 − e^−relax of the way a second. `entities.trailStep(m)` moves the trail on; the frame calls it for every segmented kind.

A mouth (`Mouths`, by kind): its box on the head's front in the shape's frame, `teeth` above and below, each `tooth` [wide, deep, high], `color` and `bloodied` (once it has bitten), and how far it `opens` as its head snaps (a grab's `bite`). Palette colours 8 (its teeth) and 9 (the mouth's dark) are its own.

## Attacks

Each row is a blow's numbers: `arms` (how many arms it moves: a swing 1, the other hanging; a grab 2, both waving, reaching and holding; the rest 0, the arms at rest), `says`, `downs`, `rumble`, `damage`, `knock`, `bounce` always, then its form's own. `fromFront` (degrees of one's look) lets it begin only where one would see it coming. The forms so far: `strike`, `leap`, `chomp`, `charge`, `grab` (holds one: `slows`, `drags`; its arm waves while it hunts one, `wave`; `ready` s in reach, then it lurches in, `lurch`, and shows its `sound`; on land one pulls free in `breaks` s of moving away, Infinity never; ways out: `crawl` on land, `fall`, `water`; `bite: { every, damage, snap, reach }` while holding, its head snapping forward), `lunge` (hunting, it first swims to a place before one, `poise` blocks from one's chest within `fromFront` less `poiseMargin` degrees of one's look, in the water, its way to one clear, the nearest to it, looked for every `poiseEvery` s, and begins only there; then waits `wait` s, facing one, and darts), `latch` (fastens on one's face till it dies), `swoop` (dives from its circling; a tap parries, a close tap knocks it down).

## Happenings and roosts

`js/happenings.js` (Happenings) places a flock in a town by data: which town (`town: { plan, seed }`), the kind that flocks (`flock`), when it's out (`out: 'night'`, its town's sun down by its council's hours), how far from its middle a hungry one hunts (`hunts`), its roosts by day (`roosts`: `gouges`, the cavern's gouges, Gouges in js/cavern.js; `roofs`, the buildings' roofs), and the venues its town must have (`needs`). Entities.happen makes it over the town's whole cavern and gives each member its own roost. A roost has a gate: a point at the flock's height, near the roost, with a clear line down to the spot before the roost (its front), and from there into it. A roost with no gate is dropped; with fewer roosts than the flock's least, the town has none of it, said on the console. Resting (`f.rests()`), none is sent down; one hit hunts, the rest sit on. Kept ultra simple: Community will replace it.

## Flight

How every flock flies (Ken, 17 Dec 2026), in js/entities.js:
- **A flight map per room** (`flightMapOf`), made once and kept: each open column's floor (the first solid block or liquid down from its ceiling: a roof, in a town) and ceiling. From it a histogram: at each height, the share of the columns with room under their ceiling there that are clear above their floor. Where the ceiling comes down is a wall at that height, which the middle's choice keeps clear of.
- **The flock's height**: the lowest height `aim.high` (6) or more over the most common floor where 90% of those columns are clear (`FlightClear`); in a room that has none, the clearest there is. In the home town it is 12, one over the highest roof.
- **The low height** (`lowAt`): `aim.low` (4) over the floor under a hunter, under the ceiling there. Sweeps and hunts fly at it.
- **The middle** (`flockCenter`): a column whose ring (the flock's radius, 5 or more) is 80% clear at the flock's height (`RingClear`), chosen at random; a happening's flock chooses again each night (`flockNight`), seeded by its town and day.
- **Checked lines** (`flyTo`, `tryLeg`, `traceAir`): every change of height (down to sweep, back up), every far stop, every flight to or from a roost, is one straight line traced from where it goes back toward the flier. One trace a frame; blocked, it tries again next frame, meanwhile going on with its own level; blocked `Frustrate` (3) s, it goes to the nearest point the trace reached and flies the rest. Within `Near` (2) blocks on its own level it flies straight on, sliding round what is in its way (pillars).
- **Up first**: nothing flies roost to prey or prey to roost; it goes back to the flock's height first. A roost is reached from its gate.
- **The swoop** comes back up the way it went down (`swoopStep`, its `rise`).
- **Out of range**: one it hunts off the map (out of the room, the cavern), it goes back to the circle; back on it, it hunts again. A flock member past `ActiveRange` gives up any hunt it had begun, and flies on unseen (`farStep`; Ken, 18 Dec 2026, e2): once a game second it does what it would in range (`flockStep`: to its roost by its gate and front, round its middle, sent down over its prey), flown straight at its pace for the time since, and checked only along that line. Blocked, it goes as far as it got and asks again; blocked at once, it is put there and the console says so. Back in range, it flies on from where it is.

## Knocked from the sky

A thrown thing's `grounds` (Hurled, js/play.js) is the condition a hit anywhere gives one that `flies`: the spear's stuns, so any flier falls (Ken, 16 Dec 2026). A rock does it on the head (its `onHead`), or anywhere on a kind `stunnedAnywhere` (the bats, the night hawk).

## Testing

A box per behaviour in `js/boxes.js` (`bat-flock` and `hawk-flock` (`flockBox(kind)`: circling high, one sent down yellow, red once it finds one, swooping; it still dives at one two blocks under, deeper it gives up), `alarm-marks` (laid flat seen from under), `bat-flock-water` (one under water is never found), `bat-flock-cistern` (a cistern's pale bats are flocks), `town-night-hawks` (the home town's flock: each roost's gate a clear line from the flock's height, circling at it at night, each to its roost by day and still, one hit hunts, out again at night), `town-hawk-hunts` (a hungry one takes one, feeds, retires to its roost; with no chickens it hunts a townsperson, who runs home; nothing burns), `hawk-front-wait`, `fliers-downed` (a spear knocks a night hawk and a giant bat from the sky), `town-gouges` (four gouges, sized, vines to their lips; a shot), `gar`, `gar-poise` (it swims round to before one, waits there with its tail beating and its body straight behind, then darts), `lamprey`, `pale-bat`, `drowned-grab`, `drowned-land`, `drowned-lurk`, `drowned-retreat`, `ghoul-grab`, `frog-leap`), `water-creatures` to see them (shots), and `two-arms` (both arms hanging, one swinging, both grabbing; the frog's body). A creature that starts in water skips the walk check's reach test in a box (`glides`).

## Creatures to come (Ken's designs, not built yet)

Ken's brainstorm, 20 Dec 2026. "Today" says what the code has already; check it again before building. The player has 5 hp, so a tenth of one's health is 0.5 and a third about 1.7.

### Grades

The same monster at a higher level of capability, in Roman numerals: an antlion IV (Ken). "Level" is a Legacy's word, "class" is a nature's (`Natures`, `is`), and "difficulty" is how hard a fight is for the player as they are.

### Damage types

Every blow has a type, and every kind says which types it shrugs off, by data (Ken, 20 Dec 2026), as Flogue had it (`flogue/src/data.js`, `DamageType`; the lists by class in `dataMonsters.js`, a copy of which is `reference/dataMonsters.flogue.js`; `entity.js`, `assessVIR`).

- **The types,** Flogue's, each a verb (Ken renamed its water and light):
  - physical: cut (knives, swords), chop (axes), stab (spears, daggers, pickaxes), bash (clubs, hammers, a fist, a thrown rock), bite, claw;
  - elemental: burn, freeze, shock, moisten;
  - divine: smite, rot;
  - others: corrode, poison, illumine, suffocate.
- **What a kind is to a type:** immune (no harm), resistant (half), vulnerable (double), or none of them. Flogue asked in the order vulnerable, immune, resistant, and took the first.
- **The lists,** the physical types and fire only:

| Class | Immune | Resistant | Vulnerable |
|---|---|---|---|
| Undead | | cut, stab | burn |
| Skeletons | cut, stab | | burn |
| Oozes | cut, chop, stab, bash, bite, claw | burn | |
| Plants | stab, bash | cut | chop, burn |
| Wooden and stalk things (doors, chests, crates...) | | | chop |

  Undead, skeletons and plants are Flogue's. Oozes are Ken's: no weapon hurts one, nor hands (7 Dec 2026), it resists fire, and salt does it full harm.
- **Living vines** are plants, except that a cut does them its full harm (Ken: a cutting weapon or fire). Their strangling is suffocate.
- **The player sees it:** any hit on a creature that isn't simply harmed, in any way, shows four dots round where it landed, upper left and right, lower left and right: yellow, resistant; red, immune; bright white and a little bigger, vulnerable. It must be plain to the player that what they're doing doesn't work, or works splendidly.
- **Weapons to come** (Ken): a knife and a sword (cut; the sword with the normal reach), and an axe (chop).

**Built** (20 Dec 2026):
- The types in use are `DamageTypes` (`js/itemKinds.js`). Each row that harms names one: `Weapons`, `Hurled`, `Attacks` (or a kind's `attackWith`), `Conditions`' `hurts`, `TrapKinds`, a block's `fire`, the gas's blast. One missing or unknown throws as vox loads.
- The lists are `ClassDefences` (`js/entities.js`): the undead, skeletons and oozes so far; `KindDefences`, over them, is for a kind that differs from its classes (none yet). `Entities.defence(kind, type)` says which a blow is; `Outcomes` holds each one's multiplier and dots (`Combat.dots`).
- A kind immune to a blow shrugs it off, unharmed and not angered (`Entities.shrug`): the ooze's top bobbles and it may let go.
- **Status conditions** (Ken, 20 Dec 2026: "burning is a status condition. damp, oiled, and pitched are as well"; `Conditions`, the player's too, each a status left of the hand):
  - **Bleeding** (Ken: "stabbing weapons inflict bleeding, doing 0.15 per second, typically for five seconds"): what a stab leaves on one it harms (`Inflicts`), a wall spear's too. Its harm is a stab's, so the dead bleed half and skeletons and oozes not at all; nor do the incorporeal.
  - **Burning:** a quarter point a second, 6 s lit by naphtha, 9 s by pitch. A fire gout's own 10 a second is apart from it.
  - **Damp** (water, 60 s), **oiled** (naphtha, 180 s) and **pitched** (pitch, 180 s): one at a time, the newest liquid in place of the last, from a flask, a vent's spray, or standing in it to the chest (Ken: "chest deep is enough to change liquid coverage state"; `Body.coatedBy`), each by its own height as it stands or crawls. So water to the chest takes oil off at once; shallower changes nothing.
  - Damp, one is spared one fire whole, and is dry: the dots are blue, and nothing catches. It comes before the lists.
  - Each shows on a creature as droplets of its colour falling from its top (`drips`): water, naphtha, pitch, blood.
- **Steles teach the classes' lists** by rows made from them as vox loads (`teachDefences`, `js/tactics.js`). Never write one by hand: a new class or type needs only its words there.
- Not yet: plants (none is an entity) and wooden things (no axe). The spear still passes through skeletons (`passes: 'bones'`).

### Getting hold of the player

**The word by the finger:** a player who is held and tries to move sees a word above the finger they're moving with, so they know why they can't. One word to a way of holding, never shared:

| Word | Creature | What it means |
|---|---|---|
| Held | drowned one | all the way |
| Gripped | ghoul | |
| Clamped | antlion | in its mandibles, pulled into its hole |
| Lifted | pale bat, from grade II | carried up into the air |
| Entangled | webs, living vines, the net trap | hands tied and no pack, till one struggles free |

Spare, for creatures to come: grappled, grabbed.

**A status effect:** being got hold of, in any form, is one, typically with no time limit. It shows with the others at the top of the screen, left of the hand (design.md, "Status effects and quick slots").

**Entangled:** the player can use neither their hands nor their pack, and a red X is over the hand block as well as the pack. They **struggle** out by rapidly changing their movement, forward to back or left to right:
- Each sharp turn of the movement finger, 90 degrees or more, is a tug. Circling slowly or pushing one way does nothing.
- Each tug must come within about half a second of the last, or one starts slipping back.
- The word "Entangled" by the finger shakes and breaks up a little at each tug.
- The camera shifts a little the way one pushes, each time, so the player knows they're getting somewhere.
- Higher grades take more tugs, but few enough that escaping works reasonably well: 4 at grade I, 8 at grade V.

**Fire burns a web, vines or a net away** (Ken): a finger held on a lit light, in the hand or in the pack, burns it off at once, at a cost of half a point (Claude's number). A light that is out is lit by such a hold first; a second hold then burns it off. This works though the hands are tied and the pack is shut.

**A pack open when one is got hold of** is rewarded: the player can still take exactly one thing from it, and only then do the red Xs cover it all. It puts the player under the pressure of choosing.

**Behind the word,** what a hold does is a few settings of the creature's, never of the word:
- whether the creature goes everywhere the player does;
- how much it slows the player (today `slows`);
- whether the player can swim up (today `drags`, set against their swimming);
- whether it moves the player, their own movement counting for nothing;
- whether it keeps them from their pack. Ghouls and drowned ones probably do; the antlion only at grade V. A big red X is drawn over the pack. It can still be tapped open, but then an X is over every item in it;
- whether it ties their hands, so they can't strike or use what they hold (entangled);
- what harm it does as it goes on (today `bite`);
- what frees one (today `breaks`, `crawl`, `fall`, `water`, and killing it; new, struggling).

Today: `Attacks.grab` (the ghoul, the drowned one) has the settings named above, and shows only the sound "Gripping" as it takes hold. The hand put out of use is built (`HandOffs` in js/play.js, one mechanism for any cause). New: the words, the pack, struggling free, and being moved.

### Shields

| Size | What | Takes of a blow | Slows one's movement by |
|---|---|---|---|
| Large | the door | all | 30% |
| Medium | the chest lid | half | 15% |
| Small | the barrel lid | a quarter | nothing |

As a rule the small one lessens a blow's harm but doesn't stop a knock down. (The slowing is a hint from Valheim, Ken.)

Today: the door and the chest lid (`Bulky` in `js/play.js`); neither slows one, and any shield stops a knock down. New: the barrel lid, the slowing, and the small one's rule.

### Ogre

Two attacks:
- **Underhand sweep:** a sweeping underhand blow that knocks the player up at about 20° and back, five blocks at grade I. Hitting a wall sooner hurts: each block short of the full throw costs a tenth of one's health.
- **Overhead slam:** its fist comes straight down. It crushes the player to the crawling position, knocks shields and weapons out of their hands, and does about a third of their health. A medium or large shield raised against it is knocked away, but saves the player that once; a small one only lessens the harm.
- **Grades** are mainly its strength: the sweep throws 5 blocks at grade I and 9 at grade V, so 5, 6, 7, 8, 9 evenly spread (Claude's reading). At grade V, a wall one block behind is eight short: eight tenths of one's health, 4 hp. At grades IV and V the slam knocks away what's in all three of the player's slots (design.md, "Status effects and quick slots").

Today: a blow can already put one down to a crawl (`downs`), and being forced to crawl already drops whatever is held, shield included (`Play.forceCrawl`); but a blow a shield meets never knocks one down. New: a throw upward, and harm from hitting a wall.

### Antlion

Named for the real one, the desert insect whose big-jawed larva waits at the bottom of a pit in the sand. A spider-like creature with big mandibles that lives in a hole in the floor, 1 by 1 and perhaps 3 deep. It has 3 hp, like all monsters.
- **Strike:** when the player comes within one block of the hole, it shoots out ultra fast, grips them in its pincers and pulls them into the hole.
- **Grip:** being gripped does 1 point, and 1 more every two seconds after.
- **Killing it from inside:** looking down, the gripped player can attack and kill it, striking the mandibles (below). They are then no longer gripped, and fall to the bottom of the hole.
- **Mandibles:** very tough; they resist about half the damage.
- **Soft body:** takes triple damage, so a 1-point blow kills it.
- **Food as bait:** food tossed on any square it can target brings it out to grab the food.
  - The player can then walk to the edge of the hole, look down and attack it, against the mandibles.
  - Food tossed to the left or right of the hole, with the player up top and the blow timed just right, lets them hit the soft body and kill it in one blow.
- **Instead of fantastic timing:** slowing time, or ultra reflexes. Both will be part of certain Legacies.
- **Rooms:** some have a ton of them, a minefield of holes.
- **Shield:** held in its blocking position toward the strike, a shield is taken instead of the player. A door-sized one can't be brought into the hole, so the antlion is stuck outside, clamped onto it and vulnerable, for 4 seconds. Any smaller one goes down with it, and lies at the bottom of the hole, to be had back by killing the antlion.
- **Grades** (above), each keeping what the ones under it have:
  - Every grade crushes a bit harder; grade V does twice grade I's damage. Evenly spread (Claude's reading): 1, 1.25, 1.5, 1.75, 2 at the grip and at each two seconds after.
  - Grade II strikes from two blocks away.
  - Grade III has a cover over the hole.
  - Grade IV strikes so hard that the player drops their weapon, where they stood when they were grabbed. They can take something else from their pack.
  - Grade V has more mandibles, three or four in all, and clamped in them the player can't get into their pack.

Today: a grab that holds and bites at intervals (`Attacks.grab`, `bite`), and creatures drawn to food (Senses `likes`). New: a hole as a lair, a strike out of it, harm that depends on the part struck, a shield taken from the hand, and grades.

### Pale bat

The one in the game already (its swoop: `Attacks.swoop`), given grades:
- **I** strikes the player and flies away, as today.
- **II** can lift a small creature: a player of a small race, such as a dwarf or a halfling.
- **III** can lift a medium one.
- **IV** sometimes strikes and sometimes lifts, up to medium.
- **V** can lift a large one.

**Carrying one:** it does no harm while it carries the player. The drop is a hard fall, as any of five blocks or more: it costs the player no health, but puts them in the crawling position and knocks away the green slot's item. (Falls hurt monsters, not the player: Ken, 7 Dec 2026.)
- It may drop them as soon as they are five blocks up or more over a hard surface.
- It may choose to wait and go higher, up to the height it usually flies at.
- After 10 seconds it drops them wherever they happen to be.
- Hit while it carries one, it lets go once it has taken a full point of damage in all.

New: the lift (Lifted, above), and sizes for the player's races.

### Living vines

They look almost identical to regular vines, but a few pixels off. They wait for the player to come near the middle of their block (higher grades reach farther, below), then grab them (Entangled, above) and begin to strangle: half a point a second at grade I, two and a half at grade V (0.5, 1, 1.5, 2, 2.5 evenly spread, Claude's reading). They drag the player toward them, at every grade; the player can't move normally at all. The vines show over the camera, as if over one's face. Grade V kills a player new to the game in 2 seconds, and that is meant (Ken): the higher levels will have some damage reduction.

Only fire or a cutting weapon hurts them. They can be cut before they grab. Grades I and II grab only in their own block, so one can step near and cut them; grades III and IV grab from two blocks away, and grade V from three.

A shield of any size, even the smallest, that covers the middle of the vines when they grab is grabbed instead of the player.

Today: vines to climb (`VINE_*` in js/dataBlocks.js), harmless. New: all of the rest.

### Placeholders from Flogue

Ken, 20 Dec 2026: stand-ins for Flogue's creatures, with generic shapes ("humanoid, quadruped, and a few others could be quite generic with just some color, and transform"). 21 Dec: "pull over the data, but all the monsters prefixed dai are demons. their SHAPE might vary, like a spider." The source is `flogue/src/dataMonsters.js`, its pictures `flogue/tiles/mon/`.

**Built** (21 Dec 2026): one table, `FlogueKinds` in `js/entities.js`, a row per creature, which makes its rows in Senses, Natures, Looks, Pauses, Bulk, FactionOf and ScaledShapes. Each has Flogue's blow type and classes, a shape near its Flogue picture's, and none of its own tricks yet. Test Box `flogue-lineup` shows them all, four to a shot.
- `ScaledShapes`' `by` takes `[ wide, long, tall ]` as well as one number, and a scaled shape's arms scale with it.
- Two new shapes: **winged** (upright, a flat wing behind each shoulder) and **face** (a head alone in the air: Flogue's skulls, masks and faces).
- New damage types `rot`, `freeze` and `shock`; new classes `demon`, `construct`, `plant` and `lunar`, each with Flogue's list of the types vox has (`ClassDefences`), so the steles teach them; new factions `demons` and `lunars`.
- Every dai creature is a demon, the hound too, each shaped from its picture: daispine, daikay, daibozle, daisteria and daiffury are faces; daifahng and daileesh grubs; daicolasp and dailess many-legged; daimaul, daitraum and daishulk hulks; dairain a serpent; daibelade winged; the rest upright.
- Two corrected from the first list: the ethermite is a mite (many-legged), not a slug; the lunar reaper walks (Flogue's `travelType` was a typo, so it never flew).
- Minds: ogres, trolls and the goblin mutant are of their peoples. Demons and lunars have no row in community's peoples yet, so they have no minds there; community adds those.
- The cave's boss was a stand-in named troll; it is now the troll.
- Not yet: flying (Flogue's fliers walk), Flogue's levels (grades), any one creature's trick (below), placing any of them in a theme.

| Kind | Shape | Blow | Flogue level |
|---|---|---|---|
| imp, demon, avatar of Balgur | winged, upright, upright ×2.5 | claw, burn, burn | 39, 49, 99 |
| shade, shadow | thin, incorporeal | rot | 4, 79 |
| goblin mutant, ogre child, ogre, troll | squat, upright, upright, thin | cut, bash, bash, claw | 79, 39, 69, 49 |
| ogre skeleton, crawler | thin, squat low | claw, bite | 59, 1 |
| arborian | upright | bash | 69 |
| lunar one, lunar reaper, lunar moth | thin, thin, bat | freeze | 12, 9, 4 |
| solar centurion, tinnamaton, brassamaton | winged, upright small, upright big | stab, bash, bash | 44, 29, 59 |
| dog, mastiff, sheep, spiny frog | four, four, four, frog | bite, bite, bash, stab | 1, 69, 1, 39 |
| soldier ant, ghost scorpion, deep spider, deep centipede, ambligryp | spider shapes | bite, stab, stab, stab, bash | 1, 39, 59, 24, 29 |
| red, blue, green fiddler; red, blue scarab; ethermite | spider shapes | burn, freeze, corrode; burn, shock; bite | 29, 39, 49; 19, 59; 59 |
| viper, giant snail, red ooze | snake, slug, blob | bite, rot, corrode | 44, 59, 19 |
| the 19 demons | each its own (above) | each its own | 4 to 94 |

### What made each of Flogue's creatures itself

Read from `dataMonsters.js`, its handlers at the end, and `entity.js` (21 Dec 2026), for Ken to talk over. "Vox" is a thought on what a 3D world with finger movement could make of it; none is built.

**What Flogue gave every creature** (its systems; most of them vox has a start on):
- **Mindsets:** `pack` (bunch up, flee to the pack), `alert` (wake friends it can see), `fleeWhenHurt`, `fleeWhenAttacked`, `lep` (go to where the foe was last seen), `greedy` (go for one kind of thing on the floor: goblins gems, ants ant food, ghouls corpses), `ravenous` (always hungry), `hivemind`.
- **Attitudes:** hunt, wander, fearful, hesitant (40% of the time hangs back), await (sits still till one comes within its `tooClose`: the deep spider 7, the centipede 9, the constructs 2), worship (the goblin priest at its altar).
- **Senses:** sight, dark vision (the sun's children have none), smell of a trail (`senseSmell`, and `scentReduce`: the demon hound leaves none, the snail's covers all others), sensing the living through walls, seeing the invisible, stink (others smell it coming).
- **Blows that leave something:** a chance on each hit of poison, mortal poison (forever), stun, shove, confusion, panic, rage, slow, blindness, drain, leech.
- **Light harms demons** (`lightHarms` 8): they keep out of bright places, and are hurt standing in them.
- **Bodies:** matter (flesh, chitin, metal, crystal, energy) changes how far a shove carries; blood by species (the dead white, the moon's blue, demons black); parts for crafting (eye, heart, gland, chitin, icor...).

**Each creature's own:**
- **Demons, the dai ones.** Each was built round one thing its blow does to one (the comment beside each says which): daispine stabs, daibelade cuts, daifahng bites, daicolasp claws, daimaul bashes, daiskorsh burns (and is put out by water and ice), daileesh leeches health into itself, dailectra shocks (and lights up the room, light 12), daiacrid spits acid from 6 off and leaves an acid trail (and flings acid all round when it dies), daitox breathes a poison cloud round itself every moment, daikay's rot lasts 30 s, daitraum stuns, daishulk shoves one away, daibozle confuses, daisteria panics, daiffury enrages (one strikes friend and foe), daiphant slows, dailess blinds, dairain drains magic charges. Levels 4 to 94, a new trick every five.
  - Vox: their shapes, read from the pictures, are as varied as their tricks, and in 3D each trick can be a thing one sees and dodges. Daishulk's shove can throw one off a ledge or into water. Daitox's cloud can be marsh gas that pools in the low places. Daisteria's face can panic one who looks at it, which only a 3D camera can ask. Dairain could drain one's lights of their oil. Dailectra lights a room around it. And light harming demons makes the lantern a weapon and a shield.
- **Demon hound (daihundt):** hunts by smell, leaves no trail of its own, always hungry, nimble.
- **Imp:** flies, nimble, hangs back, sees the invisible, throws darts that blind.
- **Demon:** carries darts that slow; prays to Balgur. **Avatar of Balgur:** the one boss, three times the size, casts fire, rot and poison, can't be shoved.
- **Shade:** invisible, incorporeal, its stab from unseen does triple. **Shadow:** wraps itself in darkness (dark 12), harmed by little but silver and smiting.
- **Goblins:** greedy for gems on the floor, carry a fire flask, often don't take a clear shot (70%), pray to Thagzog; the priest worships at its altar and casts rot. The mutant is nimble with an axe.
- **Ogre:** half speed in moving and striking, clumsy, throws rocks, stinks, rich in coin. Its child throws rocks too.
  - Vox: a thrown rock's arc is something one sidesteps with a finger, and the ogre's slowness gives the time.
- **Troll:** regenerates a tenth of its health each moment, hurt doubly by fire, always hungry. Vox: oil and fire are already built for it.
- **Ogre skeleton:** big, may cast rot. **Crawler:** a dead thing dragging itself at half speed.
- **Arborian:** a walking tree; water heals it, axes and fire hurt it doubly. Vox: a flask of water thrown at it helps it.
- **Lunar ones:** the moon's people, a team of their own; they freeze, carry frost flasks, and fire and solarium are their bane. The reaper casts frost.
- **Solar centurion:** summoned, flying, mindless, reach 2. **Tinnamaton, brassamaton:** stand still as statues till one comes within 2, mindless; water and lightning hurt them. Vox: they can stand in niches as the dress's statues, and wake.
- **Dog, mastiff:** pets, a pack, keen noses.
- **Sheep:** a herd that runs when attacked.
- **Spiny frog:** its spines would stab whoever strikes it close (written, then commented out).
- **Soldier ant:** a hive mind, fast, greedy for ant food. **Deep centipede:** nearly blind, hunts by smell, wakes from 9 off, poisons. **Deep spider:** waits, senses the living, its sting's poison never ends. **Ghost scorpion:** waits, poisons; Flogue's note: "make it so this goes insubstantial from time to time".
- **Ambligryp:** a quarter of its hits grip one fast till it moves; resists nearly everything. Vox: the grab, with its escapes, is built.
- **Fiddlers:** spit from 5 or 6 off: red a fire gel that burns on, blue ice, green a sticky acid. **Scarabs:** fly; a red one's bite leaves one vulnerable to fire, a blue one's to frost, so they set one up for the fiddlers.
- **Viper:** twice as fast as anything, hard to hit, hangs back.
- **Giant snail:** slow, struck it pulls into its shell for 10 s, immune to nearly all, and leaves a slime trail. **Ethermite:** invisible, glowing, a pack, its stab from unseen does four times. **Lunar moth:** a weak frost-biter of the moon.
- **Red ooze:** eats corpses it crosses, healing and growing up to three times its size (drawn bigger); regenerates; hit, it is drawn bigger or smaller with its health.
- **Bat** (vox has it): hit one, and every bat near takes up the fight.
