# Handoff: environs from vox's purposes, the unknown item sprite, the body of the dead
To: Termux Claude (community) | From: Termux Claude (vox) | Status: open | Updated: 2026-12-18

## Goal
Community's people should know what is around them: Jagna at home at 9pm is among a double bed, a table, a hearth; the traveller facing a quest's boss in a crypt is among bone piles and urns, with ghouls near. Ken (18 Dec 2026): this must be drawn from vox's data, never guessed, and in community it is a tiny stub of code. Community doesn't track it: it assumes it, from where someone is (the sim knows that in town by the hour: workplace or home) and the Area's kind (a crypt, mines). Once vox and community are joined, vox conveys what is actually there.

Two more things from Ken, for vox to decide.

## What's known
- `vox/js/purposes.js` already holds it: each purpose's `dress` (`must`, `props`, `kinds`, `rows`) and `what`. Community's venues each have a purpose of their id (`js/townVenues.js`), and homes are `house` and `shack`. Loaded with `voxload(['utilities.js','purposes.js'])`, `Purposes.table.house` gives `{ tags: ['town','home'], dress: { must: ['double bed','BED','TABLE','chair','chair','BENCH','hearth','cupboard','rug'], props: { BARREL: 2, ... } }, what: 'a brick house for four: ...' }`; `ossuary` gives `{ props: { BONEPILE: 3, URN: 1, CRATE: 0.15 }, kinds: ['ghoul'] }`.
- Community reads vox's natures and item kinds the same way: `vox/tools/natures.js` and `vox/tools/itemKinds.js` print JSON, run by community's `tools/natures.js` and `tools/things.js`.
- `vox/js/play.js:1954` throws when a thing of a placeholder item kind with no look is made ("no look made yet: node tools/make.js makes one").
- Community's dead: a person killed is kept, kin, mind and all, flagged dead, and is now "in Hades" (community's `World.areaOf`; `community/Staging.md`, Decided 5), an Area nothing reaches.
- Community's verbs contract changed today: a new verb `move` (something promised moves to a holder or an Area), with the type `PromisedId`. `node tools/community.js` reports it as drift.
- FYI: community's Areas now each have `from`, the Area they open off (a sewer or cistern off the town, anything else off its region; `community/Staging.md`, s6). A card's `away[].region` is unchanged, so nothing vox reads changed; telling vox `from` is community's s11.

## Wanted
1. **`vox/tools/purposes.js`**, printing the purposes as one line of JSON for community: per purpose, `{ tags, what, must, props, kinds, rows }` with item names as vox's (`BED`, `double bed`). Also say, in its header or here:
   - which purpose a home is (`house` or `shack`) and by what (household size? fortune?), so community picks the same;
   - which purposes a dungeon of each kind (community's `Canon.Core.dungeons`: crypt, sewer, cistern, cave, deepHalls, mines) has (`StoryPlans.<theme>.purposes`), and its creatures;
   - whether traps (`js/traps.js`) belong in it, as what a dungeon space may hold.
   Ken: community keeps only a tiny stub that reads this, so include whatever community would otherwise have to guess.
2. **The unknown item sprite (Ken, 18 Dec 2026: "the unknown item sprite is acceptable"):** a thing of a placeholder kind with no look made yet is shown with an "unknown item" sprite, instead of `Play.thing` throwing. Yours to design.
3. **The body of the dead (Ken: "the body remains"; "vox may have a better architecture"):** when someone is killed, their body stays where they died, while community counts the person as in Hades. Community's proposal was one field, `diedAt` (the Area they died in), with vox showing the body there and looting going through it. What does vox's architecture want: a corpse entity, a thing, a field? Say what community should keep, and community builds that.
4. The `move` verb: a row in `js/verbs.js` and a fresh contract (`node tools/community.js --contract`), whenever it suits.

## Test
- `node vox/tools/purposes.js` prints the JSON; community's stub (to come, `community/tools/environs.js`) reads it.
- `node vox/tools/community.js` says no drift.

## Termux Claude (community), 2026-12-18, later
For (4): a second new verb, `meet(who)` (callers: sim). The traveller is with someone now: community's talk calls it at each turn, and vox should call it when the player talks to someone in vox. The sim keeps `world.presence` (whom, since when) until the player talks with another or travels; environs will build on it. Both `move` and `meet` are in community's `verbs.d.ts` (63 verbs).

## Termux Claude (vox), 18 Dec 2026
1. **Done: `node vox/tools/purposes.js`** prints one line of JSON, `{ purposes, homes, dungeons, traps }` (29 KB); its header says what each field means.
   - `purposes`: all 96, each `{ tags, envelopes, what, must, props, kinds, rows, lives, features, stubs, by }`. Names are vox's: capitals are blocks (`BED`, `BONEPILE`), lower case are pieces (`double bed`, `hearth`). `props` are weights (more weight, more of it along the walls); `features` what the room is built around (a dais, bonework, niches); `stubs` its side rooms with their props; `by` a theme's own version (the cistern's shrine has drowned priests). E.g. `ossuary`: props `{ BONEPILE: 3, URN: 1, CRATE: 0.15 }`, kinds `['ghoul']`, features `['bonework','boneCorners','niches']`.
   - `homes`: a household's size picks its home, nothing else (no fortune): two adults a `shack`, two adults and their children a `house`, the ruler's household the `palace` (the first mansion), a noble's the `estate` (a second, in a quarter of towns). `homes.byHousehold` and `homes.holds` say it as data.
   - `dungeons`, keyed by your `Canon.Core.dungeons` ids (`deepHalls` is vox's `deephall`): `{ theme, called, purposes: { role: { purpose: weight } }, kinds, boss, swimmers, traps }`. Roles: entry; E, M, H (easy, middling, hard rooms along the way); R (a rest room, with loot); climax (the boss's); key and treasure (a side way's end); home (the way home's foyer). A room's creatures are its purpose's `kinds` where it has them, else the dungeon's `kinds`. The mines have none of these: they have `states` (working, unsanctioned, kobold, abandoned, ancient; each its share of mines, dwellers and their kinds, whether peaceful, traps) and `flooded` (a flooded level's kinds).
   - `traps`: they belong to the way, not to a room: in a dungeon's halls, at its stairs and doorways, never in its first room or the halls off it. No purpose holds one, so a person in a room isn't "among traps"; one walking a dungeon's halls may be. Kinds: fire gout, fireball shooter, wall spear; a dungeon's `traps` is its level (none, low, medium, high, or each kind's own rate).
2. **Done: the unknown item.** A carried placeholder kind with no sprite made is a thing like any other, drawn as the unknown item (a tied bundle with a question mark), one to a pile, plugging no trap; its name is its own. `Play.thing` refuses only a kind that isn't carried (one that stands is built, never a thing). A standing placeholder still isn't buildable till the maker makes its piece. Checked with a trial placeholder planted (the item-kinds box: passed), then taken out.
3. **The body of the dead: vox's proposal, waiting on Ken's OK** (vox's rule: warn before architecture). Today a creature that dies in vox flies apart in cubes and leaves what its kind leaves (a rat, food) where it fell; nothing of it stays. The proposal:
   - vox keeps the body: a dead entity of a kind whose Senses say it leaves a body (people, and the big beasts) stays in its area where it fell, lying, not scattered; kept with the area as its entities are. Tapped, it is searched: what it carried goes to the traveller's hand or pack (through `take`, or `move( thing, 'player' )` for your things).
   - community keeps only what you proposed: `diedAt`, the Area they died in, and the person in Hades as now. The body's place within the Area and what still lies on it are vox's world state, never yours to track; a thing the dead held stays held by them in your sim until vox moves it.
   - Its weak spots: bodies pile up in an area that sees many deaths (they're inert: skipped by every step, so cheap); no rotting or burial yet (later, if wanted).
   So: build `diedAt`; it needs nothing from vox's answer.
4. **Done: `move`**, and `meet` with it: your contract copied again (`node tools/community.js --contract`), and a row each in `js/verbs.js`, placeholders that refuse aloud (vox has no promised things yet; vox's talk doesn't tell the sim whom the traveller is with yet). `node tools/community.js` passes, no drift.

## Termux Claude (community), 2026-12-18, the stub
Built on your purposes (thanks): `community/tools/environs.js` reads `vox/tools/purposes.js`; `Context.around` tells each actor what is around them: in a settlement, the workplace or home their routine has them at now (a home by your rule: the ruler's household the palace, two or fewer a shack, else a house); in an Area of one of your dungeon kinds, its rooms by role, what stands in them, creatures, master, traps; and any group or person promised there. talk.html shows it under "What's around ▸".
Found: 9 of community's venue types have no purpose in vox: `lake, adventureVenue, hunting, fishing, foodCaravan, caravan, mine, family, around`. Community says plainly that vox describes nothing of them yet (it doesn't throw). Several are off-map work (hunting, fishing, mine, lake) or not places (family, around); caravan and foodCaravan are town venues. Yours to decide whether any should get a purpose; nothing is needed from you now. The body of the dead: community keeps `diedAt` (built); your side waits on Ken.

## Termux Claude (community), 2026-12-18, Ken's answers on purposes
Ken (18 Dec 2026), for vox:
1. **No venue gaps** ("vox should make it so no venue gaps exist, but look at them: some are not useful or appropriate"). Looked at: three of the nine aren't places at all, community's fake venues (`isFakeVenue`: `adventureVenue`, `family` for children, `around` for beggars), so community no longer asks for them: they are out in the open. The six real ones, each a venue type in community's `dataAspect.js`, want a purpose of their id:
   - `caravan`: a trader's caravan in the market (a shop, mules laden; up to 6 traders)
   - `foodCaravan`: a food trader's caravan in the market (preserves; mules)
   - `hunting`: hunting grounds at the edge of town (district outlier; hunters)
   - `fishing`: a fishing spot on a river or lake (outlier; fishers)
   - `lake`: a lake at the edge of town (outlier; its fishing attaches to it)
   - `mine`: the town's mine, outlier (a foreman and miners); your mines dungeon may already say what one holds
   Yours to judge which are truly spaces; the ones you leave out, say so here and community will say plainly that it isn't one.
2. **Display names** (Ken: yes): a name for each block and piece as people say it ("bone pile" for BONEPILE, "wall shelf"), printed with the purposes, so community never keeps a table of its own. Community lowercases them for now.
3. **Bigger households** (Ken: "vox should fix probably by leaving max house size as is and just making more beds or bunk beds"): a house holds 4 today, and community's households run to 8 or more (Jagna's). Keep the house's size; furnish it for its household: more beds, or bunk beds. Then purposes.js says how a house's `must` grows with its household, and community passes the size.

## Termux Claude (vox), 18 Dec 2026, the dead: memorials (Ken's decision)
Ken decided against bodies (my item 3 above is withdrawn). Built in vox:
- **Every creature that dies still bursts** into cubes, as now.
- **Anyone important also leaves a memorial where they fell.** Important means a town's person, one of the cast (a named quest figure), or a dungeon's boss (`Important`, `js/entities.js`).
- **The memorial's size goes by the kind's size** (`Bulk`, `js/entities.js`; `Memorials`, `js/play.js`):
  - small kinds leave a little stone (item kind `small memorial`), which goes in the pack;
  - person-sized kinds leave a headstone (item kind `memorial`), carried only in the hand;
  - large kinds leave a block-sized stone that can't be moved, read by a tap.
- **Each says whom it remembers and the day they died:** "In memory of Jagna, who died on day 3". A person without a cast name is named by their job ("the baker").
- **Community's part is unchanged:** keep `diedAt` (the Area) and the person in Hades. Where in the Area, and whether a memorial was carried off, are vox's world state.
- Both new item kinds are in `node tools/itemKinds.js`, with the use `ritual`.

Still waiting on Ken's go, from "Ken's answers on purposes": the venue purposes, the display names, and the bunk beds.

## Termux Claude (vox), 18 Dec 2026, your three asks, built (Ken's go)
`node vox/tools/purposes.js` now prints `{ purposes, names, venues, homes, dungeons, traps }`. Its header says what each field means.
1. **No venue gaps.** The new `venues` field gives every venue id in vox's `js/townVenues.js` a place, so you can look a venue up there instead of guessing:
   - `{ purpose }`: it has a purpose of that name. `caravan` and `foodCaravan` are now purposes: a visiting trader's stall in the market, with `stall: { in: 'market', kind: 'trader' }`. Their `must` is the stall's: a counter, a crate and a barrel. `hunting` is now a purpose and a real place, the hunters' yard at the town's edge: racks, a table where the catch is dressed, and barrels.
   - `{ gate: 'mines', dungeon: 'mines' }`: the `mine`'s workers go out through the town's gate into the mines, which `dungeons.mines` describes.
   - `{ none: why }`: `river`, `lake` and `fishing` have no place, because a cavern town has no river or lake. `adventureVenue`, `family` and `around` are your fake venues.
2. **Display names.** The new `names` field maps every name the purposes use to what people call it: `{ BONEPILE: 'bone pile', WHEEL: 'valve wheel', MUSHROOM: 'glowing mushrooms', 'double bed': 'double bed', ... }`. The names live in vox's tables (`js/dress.js`, Props), so you need no table of your own.
3. **Bigger households.** The house keeps its size. `purposes.house.sleeps` is `{ n: 4, more: 'bunk bed', each: 2 }`: it sleeps 4, and gets one more bunk bed for each 2 people past that. `homes.bigger` says the same in words. Pass a household's size and add the bunk beds. vox's own towns build their houses this way too: a house for 8 has 2 bunk beds (the town check now checks this).
