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
