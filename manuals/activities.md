# Manual: activities, modes and routines

This manual covers how to add an activity, a fixture to do it at, a mode, or a routine in vox.
- Code: `js/activities.js` (activities, affordances, routines, places) and `js/entities.js` (Modes, `begin`, `end`, `wake`, `sleepyNow`, `cycleTick`, the routine mode, `activitySpot`, `fixturesIn`, `settleRoutines`, `wordsFrame`).
- What the player does: `js/play.js` (`perform`, `performFrame`).
- Check: `node tools/community.js`.
- Test Boxes: `activities`, `sleep`.

## The words
- An **activity** is what someone does somewhere for a while: sleeping, eating, stirring a pot. It is a row of `Activities`.
- A **mode** is how an entity goes about its day: guard, stand, wander, patrol, follow, goTo, routine. It is a row of `Modes` in `js/entities.js`. A mode is not an activity, but it chooses them (its `chooses`). Until 13 Dec 2026 the entities' modes were called activities.
- **Any entity can have a mode and an activity** (Ken, 13 Dec 2026: "any entity basically can have a mode and an activity"): a rat eating what it found, a bear asleep in its den, a townsperson at work. All of them are one record, `m.doing`.
- A **routine** is a person's day, by the hour, copied from Community. The `routine` mode is the one that does activities.
- An **affordance** is what a fixture lets be done at it: `sleep`, `eat`, `sit`, `work`... A block's or piece's row lists its `affords`.

## A row of Activities
`{ text, word, at, who, seconds, needs, does, look, from, pose, busy, alert, wakes, leaves }`:
- `text`: what it is in words, as Community's log says it ("sleeping").
- `word`: the word that floats over the doer. It is `text` if left out.
- `at`: the affordance a fixture must offer for the activity to be done there, or `null` for anywhere at its place (play, beg).
- `who`: `folk`, `creature` (any entity, by its own wish), `player`, or several.
- `seconds`: how long one turn takes when the player does it. Folk keep at it for as long as their routine's package lasts.
- `needs`: the things the doer must carry. It is empty for now.
- `does`: the verbs run as the player's turn ends (`js/verbs.js`), each `{ verb, args }`. An argument `{ untilHour: h }` is the hours from now until the clock's next h:00. Sleep's is `wait` until 06:00, so the player's bed sleeps till morning and the area is settled to the hour (Ken, 13 Dec 2026, d3). The rest are empty for now.
- `look`: how the doer shows the activity: `{ bob, hz }`. Most activities use `Look`: a bounce of 0.15 block, twice a second, and the floating word (Ken: "a placeholder activity always make the doer kind of bounce up and down… the floating word is also beautiful"). A sleeper only breathes (`Breath`).
- `pose`: `stand`, `lie` (on its side, on the fixture if it sleeps at one: `m.doing.on`), or `hold` (the thing over its head, spinning: a creature's meal).
- `busy`: `true` means it stays where it is, strikes at no one, and minds nothing else (`BusyIntents`: fight, doing, mode). Fleeing fire still comes first.
- `alert`: `{ notice, sight, hear }`. `notice` is the distance in blocks within which it still notices someone; `null` means as ever. Eating notices within 1.5 blocks; asleep, none. `sight` and `hear` are shares of its kind's own senses. Asleep, it hears at 0.35, and a noise it hears wakes it.
- `wakes`: what breaks it off: `blow` (it is harmed), `noise` (it hears the player), `talk` (it is spoken to). Woken, it stays awake `WokeFor` (one game hour).
- `leaves`: what becomes of the thing it does the activity with. `eaten` means gone at the end; broken off, it drops where the doer is.
Rows that say nothing of these are `Plain`: standing, not busy, as alert as ever.
- `from`: `community` (Community's `Routine.activityHash`) or `vox`.

**To add an activity:** add its row. If it needs a new affordance, add it to `Affordances` and give some fixtures that affordance. Nothing is keyed to an activity's name.

## Fixtures: affords
- A block: `affords: [ 'sleep' ]` in its `BlockData` row (`js/dataBlocks.js`). COT, TABLE, BENCH and BARREL have it.
- A piece: `affords: [ ... ]` beside its `what` in `js/dataPieces.js`. Every cell of the piece gets it, for example the double bed, the cauldron and the counter.
- `js/play.js` checks every block's affords against `Activity.Affordances` as it loads.
- Folk do an activity standing beside a fixture that affords it, facing it (`activitySpot`). A district with no such fixture has them stand on its floor.

## Routines
`Routines`, `RoutineForJob` and `ActivityPlaces` are copied whole from Community's `routine.js`:
- Each routine is a list of packages, `{ from, to, do, at, if, unless }`.
- For each hour, the first package that covers the hour and whose condition holds wins (`Activity.at`).
- `node tools/community.js` fails, naming the difference, whenever the copies stop matching Community's. When that happens, copy Community's again; never let them drift apart.

`Places` turn a kind of place (home, work, eatery, tavern, shop, temple, school, entertainment, kin) into a district of the vox town:
- The district is the nearest venue of that kind to the person's home, as Community's `venueNearHome` picks it.
- Where the town has none, the district is the person's home. That is Community's own answer, not a stand-in.
- `kin` is home for now, because vox's towns keep no kin yet.
- A venue beyond a gate (a farm, a mine) is worked from the main plaza.
- `isShop` and `servesLiquor` are Community's flags, copied onto `TownVenues` (`js/townVenues.js`, ShopVenues and LiquorVenues).

## The routine mode
A townsperson's `m.person` (`{ h, p, job }`) names their person in `town.households`. Their routine works like this:
- When a new block of the day begins, the routine picks the place and the spot, seeded by the person and the block, so they are the same every time.
- The person walks to the spot. Once there, they do the activity (`m.doing = { activity, since }`), bouncing, with the word over them.
- **Settling.** The Settle row `routine` (`js/settle.js`) runs when the player enters the area and at every hour while they stay. It puts each townsperson more than `RoutineSight` (24 blocks) from the player straight at the routine's spot, already doing the activity. Those in sight walk there, so no one is seen to jump.

## How an entity does an activity
- `entities.begin( m, act, { until, thing, by, on } )` starts it as `m.doing`. `until` is game seconds, or `null` when whatever chose the activity ends it. `thing` is what the activity is done with. `by` is `routine`, `cycle` or `want`. `on` is where it lies. Starting a new activity ends whatever it was doing.
- `entities.end( m, why )` ends it.
  - It ends when its time is up, when its thing is taken back, or when its chooser chooses otherwise (the routine's hour turns, the sleep cycle wakes it).
  - A wake also ends it, and so do a new mode or death.
  - Then the mode chooses again. There is no table of what follows what.
- **Eating:** a creature that reaches the food it went for begins `eat` (by `want`), for `EatTime` or its kind's `eatFor`. Its meal is over its head, and eaten at the end.
- **Sleep cycles:** each kind's `Senses` row says `sleep: { awake, asleep }` in game hours, or `null` (Ken, 13 Dec 2026: undead, oozes and slugs never sleep; the bear sleeps 14 hours of 20).
  - There is no night underground ("things just sleep when they wish"), so each creature keeps its own cycle, its phase taken from its id (`sleepyNow`). It is read from the clock's hours, so an area is right the moment one enters it.
  - A mode whose `chooses` is `cycle` (guard, stand, patrol, wander): when sleepy and nothing else moves it, it walks home and sleeps there (`cycleTick`), or sleeps where it is if it can't get home.
  - Townsfolk sleep by their routines instead.
- Test Boxes keep their creatures awake unless the box says `sleeps: true`.

## Modes
A row of `Modes` is `{ chooses, needs, start(m), tick(m, want, t) }`. `chooses` is what picks its activities: `cycle` (the kind's sleep, as it wishes), `routine` (the town's day), or `null` (it's going somewhere: follow, goTo). `needs` says what the mode must be given, which also marks a mode the cast can't use. The modes that come with activities:
- `follow`: keeps near `m.leader` (an entity, or `'player'`), and runs when far behind.
- `goTo`: goes to `m.goTo` (a world block) and stays there.
- `routine`: as described above.

`entities.modeSet( m, mode )` changes an entity's mode. `m.ownMode` is the mode `resume` goes back to.

## Verbs
These are Community's verbs (`js/verbs.js`):
- `doing` answers `{ activity, mode, until, at }`, for the player too.
- `goTo` takes a person, whom it follows, or a block.
- `follow` follows the player only, as Community's does. The follower must be a person of the town and within reach.
- `resume` returns the entity to its own mode.

Vox's own verb `perform` is the player's bare hand, in Use mode, on a fixture. Each tap there does the next activity the fixture affords that the player can do, for that activity's `seconds`. Walking away breaks it off.

## Checks
- `node tools/box.js activities`. In the town at 10:00, the folk out of sight are at their spots doing that hour's activity, and the word floats over one, shot in a page. At 23:00 most are asleep at home, some by a bed. The box also covers `doing`, `follow` (catching up across the plaza), `resume`, `goTo` (to a block) and the player's `perform`.
- `node tools/community.js`: the inventory's activities, activity places and routines, and the routines' drift.
