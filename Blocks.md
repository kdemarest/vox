# Out of units, into blocks: progress and plan

Ken, 5 Dec 2026: "just keep going and do your best. make the calls, and just get us out of units and into blocks everywhere, typically preferring rewrites, and keeping the goals in mind. output progress for me, and for you, from time to time, along with a plan for next steps."

This file is the running log for that work: what's done, what's next, and what's left on units. The design itself goes in `design.md`, as before. The goals: navigable and fun, not identical to before. Ratings, not hard rules: only what is impossible is denied. Grow rooms rather than add rules. Rewrite a part fresh against its contract rather than patch it.

Nothing here is committed until Ken says so. Checkpoint diffs are kept outside the repo, in the session's scratchpad.

## Where units still are (5 Dec 2026)

`U = 3` is still declared in `js/bluLayout.js`, `js/carve.js`, `js/room.js`, `js/roomDistricts.js` and `js/greybox.js` (gone from `js/dress.js`, and `js/bluHall.js` is deleted, with H1).

1. **Halls: the routing.**
   - The layout routes a hall as units on a lattice of 3, anchored at its first unit: `unitsFrom`, `flood`, `fits`, `keepsWayOn`.
   - ~~The builder~~: done in H1, `js/hall.js` builds in blocks from a line; the carving converts the unit route (`lineOfUnits`).
   - Readers of `hall.path`'s units (feet, z, stair written back from the line): the river (`js/river.js`, which hall a block is in), the monsters' patrols, the sights, the chasm, the pit, the walk's `unitStand`. Locks read `hall.line` now.
2. **Levels of 3.** `asLayout` hands on `z0`, `h` and a hall path's `z` and `stair` as levels, beside `feet` in blocks. Readers still use levels in some places: `carve.js` `open(..., level)`, the grid's `level`, the overview's cuts, the chasm.
3. **The pit** (`js/pit.js`) lays out on its own unit grid: a shaft of units, the ring, A* on units. Its rooms ask for whole units (`unitGrid`), so they get no stubs or ledges.
4. **Leftovers.**
   - `js/room.js`: door spots' unit `x`, `y`, the `unitGrid` option, `plan.h` in levels.
   - `js/roomDistricts.js`: the least district is `2*U*U` blocks.
   - The greybox view (`js/greybox.js`) still reads room cells.

## The plan

- **H1. Halls in blocks, the builder** (done 5 Dec 2026) (a rewrite: a new hall module in place of `bluHall.js`, the hall half of `dress.js` and `carveHallForm`).
  - A hall is a centreline of blocks, each step with its feet and the way it goes, 3 or 5 wide.
  - Stairs climb a block a step on straight stretches, with a landing at each doorway.
  - Forms come in bays along straight stretches; a 3-block bay is a rhythm, not a grid.
  - Rough walls swerve by the block.
  - Add-ons go on straight stretches of any length.
  - At first it takes the current router's unit paths, converted to centrelines. The tests must pass on them before the router changes.
- **H2. The router in blocks.** The layout routes halls on blocks: legs of any length and a turn at any block, rated (shorter, fewer turns, straight where it climbs, spurs' doors weighed with the main path's).
  - This should also fix the "spur end found no place" failures: about 1 seed in 12 on the long crypt, already there in the committed code.
- **H3. Levels gone.** Every reader takes feet in blocks; `z0`, `h` and the path's `z` and `stair` are deleted.
- **H4. The pit in blocks.** Its shaft round on a real outline, its ring and halls routed by the H2 router, and its rooms like any others (stubs and ledges included).
- **H5. Leftovers deleted.** Every `U` goes, and the greybox view reads outlines or goes too.

## Log

### 5 Dec 2026
- **Floor stubs rewritten** (Ken, 4 Dec 2026, on "garage" stubs; `placeStubs`, `js/room.js`):
  - Shape: a stub runs 3 wide up to the whole wall but a block, and 3 to 5 deep, never deeper than wide.
  - Join: half are open to the room. Of the rest, half get a doorway with doorposts and a lintel (a door in half of those), half a bare doorway 1 to 3 wide.
  - Rating: centred is better; side walls of the room's length rate higher; a width is drawn for each wall, often 3. The layout rates a way in or out lower on a wall with a stub (`doorWorth`, `stubWall`).
  - Pairs: half the time two on one wall, mirrored about its middle, or one alone if only one fits. Now and then a stub's mirror across the room.
  - Over 50 dungeons: 252 floor stubs; widths 161 at 3, 71 at 4, 18 at 5, 2 at 6. Mean room floor 171 blocks.
- **Ledges** (loggia, balcony) are stubs with a ladder in a wall slot. Pits get none: the pit's layout keeps no rock round stubs.
- **The walk check** aims at a stub's front's middle. A wide stub's corner can be boxed in by its props.
- **A hall's porch is checked whole wherever its first unit is tried** (`BluLayout.leaves`). The flood used to try thousands of routes whose porch ran within Gap of another hall; `fits` then refused every one.
- **Spur end failures examined.** Long 9's spur room found no place because its room's free spots all sat between its own halls. Every route out ran within Gap of them. Laying spurs first made the main path fail instead. Requiring a free way out for each spur when laying the main path made layouts 3 to 5 times slower and still failed. Both were backed out: H2 is the fix.
- **Tests:** `node tools/layout.js --test 10`: 89 of 90 (long 9, a spur end); `node tools/pit.js 1-6`: 6 of 6.
- **Next:** H1.

### 5 Dec 2026, later: H1 done
- **`js/hall.js` builds every hall in blocks** (design.md, Halls in blocks). Deleted: `js/bluHall.js`, `dressHall` and its forms, rough walls, squeezes and water in `js/dress.js`, `carveHallForm`, `roughTop` and `timberPosts` in `js/carve.js`, `tools/bluhall.js` (now `tools/hall.js`).
- **Ken agreed (d1):** rough walls swerve only on straight stretches, not at turns; niches only in bays.
- **Stairs:** worked halls climb in flights of 3 or more, dealt whole to straight runs; steps may stand right after a turn's rows. The pits' spiral halls needed that.
- **Fixed on the way:** a pit hall turning back past itself put a niche a block from its own widening; widenings now count as the hall's own before niches and bulges are placed. A natural hall in a worked theme took a loud error it shouldn't have.
- **Tests:** `node tools/hall.js --test 10` 800 built, none broke; `node tools/layout.js --test 10` 89 of 90 (long 9's spur end, as before), every break caught; `node tools/pit.js 1-6` 6 of 6; `node tools/box.js --all` every box passes, Ocular's too.
- **Next: H2, the router in blocks.** Plan:
  1. Route a hall as a block line directly: legs of any length, turns at any block (3 apart), rated (shorter, fewer turns, straight runs where it climbs, kept Gap from others), in place of `unitsFrom`/`flood`/`fits` on the lattice.
  2. Spurs: weigh their doors with the main path's (Ken: high-level navigation first), and let a spur leave through a stub's wall (the stub takes on the door spots it covers).
  3. Move `hall.path`'s readers (river, monsters, sights, rift, pit, `unitStand`, tools/layout.js breaks) to `hall.line`, then delete the unit path and `lineOfUnits`.
