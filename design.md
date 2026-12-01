# Dungeon design

How vox makes a dungeon: a Skyrim-like single main path with offshoots and stubs, built in layers from story to blocks. The ideas come from `archy.md` (a copy of the Google Doc "Flogue Area Maker"). This document settles how they fit together: who decides what, in what order, and what gives way when space runs short.

Decided with Ken, 29 Nov 2026:
- **Layers, top-down:** a story graph first, then the layout, then the rooms, then blocks. Each works in its own simple form, and only the last writes voxels.
- **Every dungeon loops back:** after the climax, a one-way shortcut returns to the entrance.
- **New code, beside the Wright.** The Wright (`js/dataWright.js`, `makerHall.js`, `makerStub.js`) stays until the new generator beats it. What is sound is reused: seeds, brushes, palettes, `Roller`, the rock seal, the walk test, and the renderer with its light.
- **The planning unit is u = 3 blocks.**
- **Rooms are claimed first, and halls are routed between them.**
- **When space is short,** drop optional features first, then try a smaller recipe.
- **The player always starts in a small start room** (the entry, R0), with no door to the outside.
- **Rooms are plugins:** shapes offer sites, features take them, ceilings top the room. Paint and lights are passes that read sites. Halls become plugins later (see 3. Rooms).
- **Room height is requested by the theme,** in blocks of wall, and each shape knows how to grow to keep its proportions. **Ceilings are configurable:** flat, beamed, barrel vault, groin vault, dome, corbelled, rough.
- **Every room declares its spine,** the centre line its ceiling and floor are laid along: a rectangle's runs from its entry to its far end, an L has one per arm, a circle's is a point.
- **Sites relate by tags,** keywords such as `mirror:<name>`, `twin:<name>`, `end`, `focus`; not by grouping them in arrays. A site may stand alone: a balcony at the end of a room needs no mirror.
- **Columns are rare,** kept for the biggest, most dramatic rooms and not always there, since they crowd the fighting. **Raised ledges along the walls are common.** Pilasters (half-columns set into a wall, with a capital) are offered by most rooms.
- **A dais sits at the centre of a round room and at the far end of a rectangle or L;** the doors and the path pull the player through the room toward it.

## Why layers

In the Wright, one moving head decides everything at once as it carves: the story (what comes next), the layout (where it goes) and the blocks. So everything negotiates with everything. A room can't know whether it fits, since nothing is reserved. A feature like columns has no point at which to ask for space. A hall's length is random, so the next room lands wherever the head stops. And the earlier builder silently wins every conflict. Both walkability bugs found in Ocular on 29 Nov 2026 were this:
- a stub took the cells where the hall was about to turn;
- a new hall segment couldn't overwrite the previous one, which left a 2-block step.

Separating the layers means each decision is made once, by the layer that has what it needs to make it, before anything below depends on it.

## Rules that run through every layer

- **Contents state their needs, size is chosen once, space is claimed before anything is built, then contents are placed by priority, and what doesn't fit is dropped.** Nothing grows after its space is claimed: growing would push into neighbours already placed.
- **Each layer is checked before the next runs,** and every failure is loud: it names what failed and where. Nothing is silently skipped or defaulted (`CLAUDE.md`, Loud errors).
- **Each beat has its own random seed,** derived from the dungeon's seed and the beat's number. Rerolling or changing one room doesn't reshuffle the rest, so tuning and debugging stay fast.
- **Each layer can be seen on its own:**
  - the graph as text;
  - the layout as a top-down map page;
  - each room as its cell grid.

  Most iteration happens there, in milliseconds, without loading 3D (`CLAUDE.md`, Toolchain speed).
- **A build log** says what each layer decided and what it dropped ("room 4: dropped columns, pool; paperclip → straight").

## 1. Story: the graph

The dungeon is first a list of beats with no geometry: pure data, printed and checked before any space is involved.

- **The main path:** entry → halls and rooms → climax → exit. Each room's difficulty comes from the pacing string (`archy.md`, Pacing: E easy, M medium, H hard, R rest with loot), e.g. `E E M E R M E H R`.
- **Spurs** branch off the main path (`archy.md`, Spurs): a corner spur, a tee spur or an edge spur, ending in a dead end, a seed (treasure), a small cluster of rooms, or a return.
- **Keylocks** (`archy.md`, KeyLocks): the lock sits on the main path and its key at the end of an earlier spur. The graph guarantees the key is reachable before the lock, so the dungeon is solvable by construction.
- **Previews** (`archy.md`, Previews): an early room is marked to look into a later one, through a window or a balcony with no floor, or from high above (an overlook).
- **The loop back:** after the climax comes a one-way shortcut to the entrance: a door barred from the far side (Barred doors, below). It turns a long walk out into a reward, and is what makes Skyrim's dungeons feel designed.
- **Height:** the story says where the dungeon descends and climbs. The usual shape is a descent for drama, then a climb out to the exit, which also brings the end near the entrance for the loop back.
- **Themes and sections** (`archy.md`, Themes, Areas): each stretch of beats names its theme, which sets the hall, room and stub controls, the palette, and the lighting. A theme change can happen mid-hall (Volskygge's crypt-to-caves).

**Each beat records** its kind (room, hall, spur, stub cluster), difficulty, theme, its intended rise or fall, and anything it must hold (a key, a lock, the focus, a preview window).

**Check:** the graph is connected; every key comes before its lock on some walk from the entrance; the loop back reaches the entrance.

## 2. Layout: claiming space on the grid

The layout places the graph in 3D on a grid of units (u = 3 blocks), which matches the default hall width of 3. The grid records **claims**: boxes of units, each owned by a beat, with every claim journaled so it can be undone (`archy.md`, Overview). Asking "is there room for a 6×4×2u room here?" is a cheap lookup, so the layout can try many positions and orientations.

Blocks are the truth for what is built; the grid is the truth only for who owns which space.

For each beat, in order along the main path, each room's spurs right after the hall onward from it, then the loop back, then previews:

1. **The room program** (see 3, Rooms) gives its minimum size. That includes its doors: a room the story gives more doors than its walls can hold grows before it is placed.
2. **Flood from the doors, then fit the room where a hall can end** (Ken, 30 Nov 2026: "why won't a flood fill figure it out?"). Each room shape knows its door spots, edge cells with a way out and a purpose (entry, exit, other). The hall and its room are placed together: a flood (Dijkstra, `Layout.flood`) spreads from every free door spot of the room already placed (its exits for the main path, any for a spur) through unclaimed units, by the hall's own rules (turns and landings, stairs at the rise or fall the story wants, the theme's `reach`), and every unit it reaches, with the way it arrived, is a place the hall could end. Those ends are ranked by a random aim ahead and to the side, and in the second half of the main path by nearness to the entrance, so the loop back stays short. At each end in turn, the new room's entry spot is turned to face the way the hall arrived and the room fitted there, for up to `plans` room plans, until one fits: the first that does is taken. Nothing is guessed: a hall is placed only where the flood proved it can run, and a room only where the flood reached a door of it. The flood runs on typed arrays with a bucket queue; a crypt takes about 0.3 s to lay out.
   - a preview needs its later room beside or below the earlier one (not yet).
3. **Claim the room and its hall**, with a margin: the rock membrane, plus a **stub band**, a strip of wall deep enough for the stubs the program asks for. Stubs then never compete with halls for leftover rock. A hall never crosses itself (a stair opens two levels, so a hall that circled could land on its own stair).
4. **The loop back**, last: one A* search from every free door spot of the climax to every free door spot of the entrance at once (it was twelve searches, pair by pair, each failing slowly: one seed spent four minutes on them; its budget is 40,000 nodes, where those that succeed take at most 16,000). If none can be routed once the layout has backed up as far as it may, the dungeon is still made, with no loop back (Ken, 30 Nov 2026: "let those exist so I can look at them and decide"): `layout.noLoopBack` says why, the layout's text, the map's summary and the game's console say NO LOOP BACK, and the way home is back the way one came. `tools/layout.js` counts them.
5. **If no place can be found:**
   1. drop the program's optional features from the lowest priority up, recompute the minimum, and search again;
   2. then try the theme's smaller recipe;
   3. then back up and place earlier beats elsewhere: one step the first time a beat fails, two the second, and so on, up to a limit in all.

   If that still fails, it's a loud error naming the beat and the search box.

**Check:** no two claims overlap; every door is reached by its hall; each preview has a line of sight.

## 3. Rooms: shapes, sites and features

Decided with Ken, 29 Nov 2026: rooms are built from plugins. A **shape** makes the base room and offers **sites**. **Features** take sites. A **ceiling** tops the room. Nothing guesses where it fits: the shape knows its own geometry, so it says where things can go.

### The four kinds of plugin

Each registers itself as vox's modules do (`RoomShapes.add('L', {...})`), and the theme lists which it allows, with weights.

1. **Shapes** make the base room: rectangle, square, L, circle, donut, irregular cave, and more later. Given a size, a shape produces:
   - **its cells:** which units are open, with each one's floor level;
   - **door spots:** where on its edge a door can go;
   - **its spine:** the centre line from its entry toward its focus, which symmetry is measured against and a vault or a floor pattern runs along. A rectangle's runs down its middle; an L has a segment per arm; a circle's is its centre point;
   - **its sites** (below).
2. **Features** take sites and change the room: columns, pilasters, dais, ledge, balcony, alcove, pool, stub. Each says:
   - which site types it takes, and how many;
   - what it needs (a balcony or a ledge needs walls at least 6 blocks high);
   - its priority, and whether it takes a site's mirror too.

   It changes the cells in layer 3, and its blocks in layer 4.
3. **Ceilings** top the room (see Ceilings).
4. **Hall shapes:** plain now; later river (no bank, one bank or two), canyon and bridge. They work like room shapes, with sites such as "bank" and "crossing". *Not yet:* until then, halls stay as layer 2 routes them.

   **A river through a room** (Ken, 29 Nov 2026: dramatic, especially with waterfalls springing from above into it) is a feature that crosses the room rather than a site in it: a channel of cells from one wall to another that the walk can't enter, which the path crosses by a bridge or ford; a waterfall takes a high wall site above it. It fits once a feature can lay a strip of its own across the shape (as a ledge does along a wall) and the blocks layer has fluids. *Not yet.*

### Sites

A site is a spot a shape offers: a type, the cells it covers, the way it faces, and its relations to other sites.
- **Types:** column, pilaster, dais, ledge, balcony, niche, alcove wall, pool, stub wall, wall run, door frame, and more as features need them.
- **Niches and alcoves are two kinds** (Ken, 29 Nov 2026). A **niche** is a burial shelf a block deep in the wall, a block above the floor, as long as a cell's wall: a wall site, the `niches` feature. *Built:* the rectangle offers facing pairs on its side walls between the pilasters, and one in the far wall on the spine, behind the dais (`over:dais`); the L offers pairs along both arms, clear of the inner corner. A niche may stand over a ledge (`over:ledge`), never in the cell beside a door on its wall (`doorGap`), nor on a dais under a balcony. An **alcove** is a walk-in recess a unit deep (a statue, a chest, a pool): *not yet*.
- **The rock round a room is its membrane.** Rooms keep a band of rock a unit (3 blocks) deep (2. Layout). A niche eats a block of it, leaving two, and the seal needs one, so niches fit anywhere on a wall but where a hall crosses the band to a door: hence `doorGap`. A hall's niches keep off walls its own turns run past. Carving throws if a niche would break through, or faces anything but open air: that is a placement bug, not something to drop quietly. An alcove, a unit deep, will need the band deeper where it stands, or a claim of its own in the layout.
- **Examples by shape:**
  - The rectangle offers a column grid set in from its walls, pilaster pairs on its long walls, a dais at the far end of its spine, ledges along its side walls and across its far end, and balconies a level up.
  - The L offers its outer corner, ahead of the player, for a dais, and a ledge along each arm.
  - The donut offers its inner ring wall.
  - A room two levels tall offers balcony walls.
- **Sites talk to each other through tags,** keywords on each site (decided with Ken, 29 Nov 2026), not arrays of grouped sites:
  - **`mirror:<name>`:** the sites either side of the spine that stand together or not at all. A feature never takes half of one;
  - **`twin:<name>`:** sites that may go together, each fine alone: a ledge on one wall, sometimes its twin across the room too;
  - **`row:<name>`, `ring:<name>`:** spots in a line, or round a centre as under a dome;
  - **describing tags:** `end` (the far end of the spine), `focus`, `side`, `corner`. Features choose by them; a dais prefers `focus`.

  A site with no relation stands alone: a balcony across the end of a room. This is archy.md's Mirroring, made explicit.
- **Faces:** a site can name what it faces. A dais faces the entry door along the spine; a balcony faces the room's centre; a wall site names its wall.
- **Overlap needs no relation:** two sites that share cells exclude each other, through the cells themselves.

Paint and lights read sites too, but they are not room plugins: they are passes over the finished blocks (4. Blocks, 5. Dressing).

### The room program and its size

Before a room is placed, its program is written from its beat (difficulty, theme, what it holds):
- **a path recipe:** straight through, paperclip, longclip, bridge, trapdoor-pit (`archy.md`, RoomPathRecipes). It fixes only which walls the doors are on and the levels the room spans.
- **a shape and a ceiling,** picked from the theme's weights;
- **a height,** requested by the theme (below);
- **defining features:** what the room is *about*, such as a pillared hall or a throne dais;
- **optional features,** in priority order.

**Sizing is a question to the shape.** The program asks, for example, "at what smallest size can you offer three mirror pairs of column sites, a dais site, and these doors?" The shape knows how it grows:
- the rectangle lengthens its shorter side;
- the L lengthens an arm;
- the circle widens its radius.

The answer, plus a slack roll from the theme, is the room's size. **This is the only point where a room's size is decided.**

**Height comes from the theme, and from the ceiling.**
- The theme asks for a wall height in blocks by difficulty or role (decided with Ken, 29 Nov 2026): the crypt's easy rooms have 6, its climax 8, its start room 4. One level is 3 blocks.
- The ceiling adds its rise above the walls, which depends on the span it covers (see Ceilings). Wall height plus rise, rounded up to whole levels, is the room's height in the layout.
- **Rooms keep their proportions:** a tall room on a narrow floor is a shaft, not a hall. Each shape gives a least floor for a height, and the room grows its floor to match before it is placed, as it does for its doors.

### The path, then features

Inside its box, a room is a 2.5D grid of cells, one per unit.
1. **The shape lays out its cells** and its sites.
2. **The path is routed through the shape's cells** from the entry door to the exit door, at the recipe's levels, with stairs where it changes level. So a paperclip works in an L or a cave as well as in a rectangle. Path cells are protected, and sites on them drop out.
3. **Features take sites,** defining features first, then optional ones by priority. A feature that finds no site it can take is dropped, and the log says so.
4. **A walk check runs after each feature:** the path still reaches the exit, rising at most one level per stair cell. A feature that breaks the path is undone and dropped.
5. **Stubs and liners** take stub-wall sites in the room's band (layer 2), measured and fitted as the Wright's stubs are today (`Seed.fitsReach`).

**Check:** the room's path walks from its entry door to its exit door on cells, and every feature it holds sits on a site it took.

**Doors pull the player through.** A straight room's doors stand on its spine, in at one end and out at the other, so the path runs the room's length past what it holds. Where a dais stands at the far end, the way out is beside it, never on its cell. A door behind a dais would be fine in principle (Ken, 29 Nov 2026), but for now cells a defining feature needs take no door; it keeps the cases few.

**Ledges lift the floor.** A ledge raises a strip of cells along a wall by a level, its near end a stair up; the walk treats those cells as raised floor, so the path can't step onto one sideways, only up its stair. Features after it see the lifted floor: a balcony can't hang over a ledge.

**Odd shapes claim only their own cells.** An L or a donut claims the cells it uses, not its whole bounding box. The grid already allows that; only the layout's "does it fit" test changes.

### Ceilings

Each room has a ceiling, configured by the theme and the room's program. Ceilings are built at block level in layer 4, on top of the walls. Each says how much rise it needs for a given span.
- **Flat:** at the top of the walls. It needs no rise.
- **Beamed:** flat, with beams across it in another block. The beams line up with the column sites, when the room has them.
- **Barrel vault (arched):** a half-cylinder running along the room's long axis. In blocks it is a stepped arc across the short span, rising about half the span: about 4 blocks over a 9-block room. Its offers:
  - **rib sites:** one every few blocks, where an arch of another stone can cross;
  - **a ridge line,** for hanging lights.
- **Groin vault:** two barrels crossing, in square bays. It pairs with columns: each bay springs from four column sites, so it is offered only where the column grid exists.
- **Dome:** over a square or round room, a hemisphere (or a squashed one, to save height), rising about half the span. In blocks it is round in plan and stepped in section. It offers:
  - **a ring of sites at its base:** windows, lamps, statues;
  - **a crown site:** an oculus, a light shaft, or a hanging chandelier.

  Over a long room, it becomes a dome on the central square, with barrel ends.
- **Corbelled:** each course of blocks steps in one block until the sides meet. It's easy in voxels and looks ancient, so it suits crypts.
- **Rough (cave):** a noisy height field over the room, with no sites, as Ken said. Stalactites come from the post effects scatter.

**Ceilings shape what's below them.** A balcony needs wall height under the springing of a vault, so it asks for that height. Light from a crown site or a ridge falls straight down the axis.

### Recipes as turtle programs

Path recipes are written in the turtle style of the Model Builder (`archy.md`, Flogue Model Builder), so rooms and models share one language. The paperclip:

    forward 3+a, left, forward 1+b, left, up 1, forward 2, left, forward 2+b, exit

A recipe reads the room's size, so the same paperclip fits a small room or a large one. Where a shape's cells can't hold the recipe's turns, the path is routed instead, through the shape's cells.

## 4. Blocks

Cells and hall routes become voxels:

1. **Carve:** a cell's role picks its block pattern through brushes (`brushHall.js`, `brushSeed.js`, `dataSeedTile.js`), and the theme's palette picks the materials.
2. **Seeds** for stubs, balconies and the focus (`archy.md`, Seeds), placed in their claimed space.
3. **The rock seal** (`Membrane.vacPak`): every empty cell touching open space turns to rock.
4. **Ceilings** (3. Rooms, Ceilings) over each room's walls.
5. **Painting** (`archy.md`, Painting): a pass over the blocks that reads sites: lintels on door-frame sites, borders on wall-run sites; then moss and water stains.
6. **Post effects** (`archy.md`, PostEffects): veins, scatter, ponds. They may cut into rock, but never into the path.

**Check:** the block-level walk test (`js/walkTest.js`, `tools/walk.js`) walks the main path end to end, including the loop back, and finds no leak in the seal.

**How it's built now** (`js/carve.js`, slice step 4). A unit is 3×3×3 blocks; a space at level z stands on the block at 3z−1, its feet at 3z.
- **Rooms** open each cell from the room's floor up to its walls (the theme's height in blocks) plus the ceiling's profile over that block. Raised cells (a ledge, a paperclip's high half) are filled up a level; a stair cell climbs one block per block toward the cell it rises to.
- **Halls** are 3 blocks wide and 3 high. A stair unit climbs one block per block, its ceiling climbing with it a block ahead of the steps, so it rises a block at a time with no edge hanging down; over the stair's bottom landing, the row of blocks next to the stair is a block higher (Ken, 30 Nov 2026: "the space above stairways needs to be hollowed out. not just above the stairway itself, but leading up to it"). Headroom is 5 blocks at the foot, 4 on the lower steps, 3 at the top.
- **Every stair starts and ends on a landing** as wide as itself, a unit (3 blocks) across (Ken, 30 Nov 2026):
  - A hall turns only on a level unit, never at a stair's top or bottom: "the moment it turns, there must be a landing equal in width to the stairs width". A flight may rise any number of levels while it runs straight ("a staircase is allowed to rise any amount while traveling straight"; `LayoutPlans.landings`, now off, would rest every level), but never up and then down again.
  - A hall's first and last units are level, so no door opens onto a stair: "a hallway never intersects stairs from the left or right, it only connects to the landing".
  - In rooms, a stair is come onto and left only at its ends (the walk's `canStep`), no feature that blocks or lifts the floor takes a stair's landing, and a ledge or mezzanine is offered only where its stair's foot is open floor. The mezzanine's stairs moved from the corners, where they climbed along the wall from nothing, to beside each gallery's near end, climbing onto it from the room; the gallery is floored whole where the stair lands. Mezzanines are taken about half as often as before (144 against 302 in 800 dungeons), since a stair now needs its cell and the one before it free.
  - `Layout.check` and `Interiors.check` fail any stair without its landings.
- **A hall never runs beside itself:** no unit it opens touches one it opened before, even at a corner or above or below, but for the two just before (`Layout.touches`). It used to be only that it never opened the same unit twice; a hall could double back alongside itself or pass just over its own stair, with no rock between.
- **Ceilings:** each shape names its vault lines (`plan.vaults`: down a rectangle's length, down each arm of an L, crossing where they meet). A ceiling's profile says how high it stands at a distance off them: flat stays at the walls; a barrel is a segmental arc across the short span.
- **Features as blocks:** a column stands floor to vault on a plinth under a capital; a pilaster rises against its wall to where the vault springs, under a capital; a dais is one block up over its cells, carved before the rest, so whatever stands at a wall over it (a pilaster, a column, a niche, a light, a prop) stands on it, a block up (Ken, 1 Dec 2026: "if dias starts covering wall sites then those sites need to rise in altitude when the dias is built"); a balcony is a floor a level up, two blocks deep from its wall.
- **The seal** turns every block touching open space (all 26 ways) to floor, wall or ceiling, and each block takes the style of the space it closes: a hall's, or its room's.
- **Blocks by rules** (Ken, 30 Nov 2026: "a general rule, and then exceptions below"): a theme's `CarvePalettes.<theme>.blocks` is a list of rules, each naming where it applies (a part such as FLOOR or WALL, room or hall, natural or not, a room purpose, dilapidated or not) and the block that goes there; read top to bottom, the last match wins. A rule with no part sets the whole structure (floors, walls, ceilings, steps, columns, dais, balconies, arches); lights, props and water come from the theme's `things` over the shared ones. So the cave is `{ block: 'ROUGH_STONE' }`, then `{ part: 'FLOOR', block: 'DIRT' }`, then a mouth's and a bat roost's floors of gravel, and so on. A block may be a mix (`{ GRIMY_BRICKS: 75, SLIMY_BRICKS: 25 }`), picked per block by position so a seed always looks the same, but a mix is variants of one material, never different materials (dirt among stone read as noise: Ken, 30 Nov 2026); those come from rules. A room is natural when its shape is (the cavern) or its purpose says so (`RoomThemes.<theme>.purposes`, `natural: true`); each worked theme already has natural rules, dug rock with an earth floor, waiting for a natural room. A rule naming a part, purpose or key that doesn't exist throws.
- **Wall sites and an ossuary's bones** (Ken, 30 Nov 2026: "center of this wall is probably a site, corners are probably sites"; "patterns of skulls, like paris catacombs"): every room plan also has each wall's middle (`wallMiddle`: a straight run of two or more cells at one floor; its middle cell, or middle two) and each corner where two such walls meet (`corner`, holding both walls) as sites, found from its cells (js/room.js, wallSites). An ossuary takes them first with `bonework` and `boneCorners`, wall art that dresses only the wall's face (things still stand before it; nothing lifts the floor or puts a stair beside it after): long bones stacked ends out four blocks up from the floor, a band of skulls a block up and another along the top; in each free wall's middle a pattern of skulls (a cross across one way of the room, a heart or a ring across the other, the same on facing walls; 3 or 6 blocks wide); skulls up each corner. Niches take what walls are left (js/carve.js, bonework).
- **Water one sees into** (as Canopy's sea, Ken, 30 Nov 2026): nearly clear looking straight down into it from close by, thicker the more slantwise one looks across it and with distance, up to its texture's alpha (js/render.js, Renderer.water: clear 0.25, slant, hold 2 blocks, thick by 10).
- **Lights:** where each room decided, and along the halls (5. Dressing, Lights).
- **The check** runs in Node too (`node tools/layout.js --blocks`, and `--test`), by the player's own rules (`js/walkTest.js`): nothing leaks; walking from the start reaches every main room, the loop back, home, and both ends of every hall (a spur walled up shows, chest or none); every Notable (chest, plinth, barrel) is within a tap's reach (2.5 m from the standing eye to its block) of somewhere one walks to and back from; and nowhere one walks to is a trap (Ken, 1 Dec 2026, d1, d2, d4). Other floor needn't be reached: a ledge the chasm cut off is only a ledge, and a brazier's top or a balcony nothing climbs to is no matter. The walk keeps where it has been by grid index, in typed arrays, and remembers the steps it took so the walk back needs no second search (Ken, 1 Dec 2026: building a crypt's blocks had gone from 86 ms before the chasm to 334 ms; now about 170 ms in Node, the check 117 ms → 37, the chasm's course 71 → 6 and its cut 77 → about 40, which visits only the columns it opens).
- **Relief** (Ken, 30 Nov 2026: so the space can be felt). `tools/makeTextures.py` draws each texture with its height (mortar and joints low, bricks and cobbles proud, cracks deepest) and writes its normal map beside it (`<name>_n.png`); heights come from the drawing, never guessed from brightness, and the textures are all our own. Stone is rough (Ken, 30 Nov 2026: "a bit more rough"): each brick and cobble has lumps at three sizes, pits, a tilt of its own and chipped edges. The renderer keeps a normal atlas with each map where its colour is (`js/render.js`).
- **Textures are 32×32 and compressed** (Ken, 30 Nov 2026). Shapes are laid out on a 16-step grid scaled by 2, so a block's `indent` (in 16ths) crops the same part; noise, bricks and cracks are drawn at the full 32. `tools/makeTextures.py` also packs every texture into two atlases, colour in BC3 (DXT5) and normals in BC5 (x and y; the shader rebuilds z), with `atlas.json` saying where each is; the game loads those three files at start (`Renderer.loadBlockAtlas`) and nothing while playing, and throws, naming it, if WebGL lacks either format. Each tile is whole 4×4 blocks, so nothing bleeds. BC, not ASTC: Termux has no ASTC encoder and BC's are short enough to write in the script; the phone's Adreno and desktops have both. Colour comes back at about 35 dB, normals 42 dB. Brightness is still the flood's (`js/voxelLight.js`); the relief only says which way the light comes from: `VoxelLight` keeps the list of glowing blocks, each chunk takes those that can reach it, and each face takes those it can see in a straight line, the nearest leading (`World.lightDirection`). The shader shades each pixel's normal against that direction, as a ratio to a flat face's, so a light grazing a wall shows its bricks most and one straight on least. A light carried by the player would be the one moving light, added later.
- **Playing** (`js/play.js`; Ken, 30 Nov 2026), after Canopy's Layout (`can/layout/web/play.js`). Everything picked up goes to the hand first (the box at the top right): a tap within 2.5 m on a thing lying about (for now the keys on their plinths), on a chest (its gold: its dungeon level, 1 at the entrance's level and above, one more per level below), or on a barrel (one food); the chest or barrel is gone after, and the held thing goes where the new one was. What's taken flies to the hand at the size it was. A drag from the hand toward the pack (the menu's icon, top left; within 30° of its way, quick or let go on it) puts it in the pack: gold, food and keys into their counts (food 99 at most), anything else into the pack's four slots, the one it was last kept in if free. A drag any other way throws it where the finger lets go, within 10 m: onto a block's top, or from a wall or nothing down to the floor; it flies there in an arc, spinning, its top under any ceiling, and a wall in the way stops it and it drops. A tap on the hand is Use mode (a green rim) till the next: a tap on the world uses the held thing on it (a pickaxe digs a dirt block within 2 blocks). Out of Use mode, a tap that takes nothing leaps toward it (`Body.leapTo`), the view unturned: onto the very spot of a block's top within 4 blocks and a jump's height; beside a chest, barrel or thing out of reach (on it if no floor beside); else at one's speed, or 1.4 blocks standing. On a wall, a tap on a spot one can leap onto lets go and leaps there; any other tap shows a red dot where it fell and one stays on the wall (Ken, 30 Nov 2026). The Jump and Fly buttons are gone; one button at the lower right changes posture, kept till the next tap: a down arrow crouches, a down arrow with a second head half way crawls, an up arrow stands (it flashes red if there's no room to rise; out of a crawl with room only to crouch, it crouches); a click is a tap at the screen's middle, and the old breaking and placing of blocks is gone. A new game starts with full food. The pack's page: food, gold and keys, each an icon with its count inside, then the slots; a tap on food eats one (full: it flashes green), on a slot takes it into the hand. The stomach holds 5 and empties in 10 minutes; empty, all movement is half speed (`Body.pace`). Statuses left of the hand: hunger (the food icon with how full, at 25% or less; a red X empty) and wet (a block deep in water, then 60 s), whose clock's red rim shrinks with its time. Things lying about draw as Minecraft draws dropped items: a flat sprite, spinning and bobbing, lit where it is. The pack's gear opens the settings (`js/settings.js`, kept in the browser): Brightness raises every light above the unlit floor by a power (`BrightenSource`, js/render.js), so the dark stays dark and full light stays full while all between rises (default 2.2); Fog says how many blocks away the fog hides everything (default 20; Ken, 30 Nov 2026). Fog is linear, from the eye to there, in every shader that draws the world (the blocks' and the things'), fading to a dim grey (Ken, 1 Dec 2026: "distant fog gray instead of black"; `Renderer.fog.color`). Water looking straight down keeps 45% of its texture's opacity. A debug aid: each tap shows at the top of the screen for a second what it fell on, a thing's name or a block's type (js/dataBlocks.js) and where (Ken, 1 Dec 2026: "so i can refer to it").
- **The overview** (the game's menu, the pack → Debug → Overview; Ken, 29 Nov 2026) shows the dungeon from above with every room and hall cut in half: a solid block goes if it touches open space at or above the space's cut, which is half a room's walls up, or two blocks up in a hall. Drag to move, pinch or the wheel to zoom, twist or ⟲ ⟳ to turn, ▲ ▼ to tilt. A space under another would be hidden by the upper one's floor, so Levels − hides the spaces above a level, whole, and + brings them back.

## Themes, purposes and height (Ken, 30 Nov 2026)

Ken: the dungeons lacked variety; "do it all", and with no seed, a theme at random (crypt, sewer, cistern, cave with chambers).
- **Four themes,** each a plan in every layer under one name: `StoryPlans` (pacing, locks and keys, purposes), `LayoutPlans` (how halls wind: a sewer's run long and straight, a cave's wind), `RoomThemes` (shapes, ceilings, features, lighting), `DressThemes` (props, monsters, hall forms) and `CarvePalettes` (blocks). The crypt is stone and bone; the sewer grimy brick, slime, lanterns and foul water; the cistern pale stone and algae, columns, pools and green lamps; the cave rough rock, earth, ragged caverns under domes, glowing mushrooms and timber arches.
- **Room purposes:** the story gives each room a job by its role (entry, a room's difficulty, the climax, a spur's end by what it holds): an ossuary, a library, a guardroom, a shrine, a rat nest, a smugglers' den, a pump room, a mushroom garden, a camp... A purpose can change the room's shapes and ceilings, want or drop features, light it more, and give it props against its free walls (one wall of a cell at most, so two never shut a corner block in) (bookshelves, weapon racks, beds, barrels, crates, sacks, urns, an altar, nests, a valve wheel, ore), its own monsters, a runner down its path, and its own floor and walls (block rules naming its purpose: a library's planks). Every purpose a story names must have an entry in the rooms' and the dressing's tables, or the build throws.
- **New room shapes:** octagon (with a dome), cross, T, a pillared gallery, and the cave's cavern (an oval with a ragged edge from the room's seed). Niche sites that would break round an inner corner are dropped with their mirror. A purpose weights only the shapes its role allows (a library at a spur's end stays small). An octagon is at least 5×5, and it and the cross take half the slack. Octagons are in every crypt room again since the layout floods for a place (2. Layout): with the old guesser they made one long crypt in twenty fail.
- **Height drama:** a mezzanine (a gallery a level up along a great hall's long walls, each side reached by a stair beside its near end, climbing onto it from the room, the other side its twin); a chasm (the room's inner cells sunk: two blocks, or five or eight where the rock below is no one's, kept off the path, the doors and the dais's front; its sides and rim are climbing stone, so one who falls in climbs out: The player: climbing, below); a pool (water a block deep, two in its middle); and the overlook recipe (one enters on a terrace a level up over the room and goes down a stair).
- **Hall forms** (`Dressing.formHall`): on straight level runs, an arch every few units; a raised ceiling; a unit widened a block to one side; a colonnade (widened both sides behind a row of columns); a pit crossed by a plank bridge, with rubble at each end to climb out by. **Water** is by rules too (`DressThemes.<theme>.water`, last match wins: a hall role, a share of halls, and channel, flooded or none): every sewer hall has a channel a block deep down its middle; every cistern hall a channel, and half of them are flooded instead, a block deep wall to wall, leaving dry only a row against a stair or the hall's end (a step out, so the water is never two below a stair's first step) and a widened side. A flooded unit's lights hang on the wall rather than stand in the water. Each changes the rock beside it only where that rock is no one's, and a raised ceiling or a pit keeps two units clear so nothing dug from another space meets it. Landing units next to a stair keep their plain form.
- **The checks learned them:** the rooms' walk now also finds floor stranded (a cell the walk from the way in never reaches), and a sunk feature that strands floor gives up the cells beside it and tries again; the blocks' walk checks that one can walk back from every place one can walk to, a chasm's floor too, by climbing. `tools/layout.js --test` breaks each on purpose.

## 5. Dressing

- **Lights** by `archy.md`, Lighting, placed on sites (entry, focus, exit, a dome's crown, a vault's ridge): dim at a room's entry, bright at its focus, brighter in the hall to take out, some at treasure, at each exit and at the bottom of stairs. Spurs are dimmer than the main path. The renderer's flood-fill colour light (`js/voxelLight.js`) does the rest.

  *Built, 29 Nov 2026:*
  - **The theme sets the mood** (Ken asked whether it talks about bright and gloomy): `RoomThemes.<theme>.lighting.mood` is gloomy, dim or bright, the strength of its ordinary lights; `hallEvery` says how often a hall is lit, by its role. The crypt is gloomy.
  - **Four strengths** (`Light` in `js/room.js`): faint, a candle on the floor; dim, a sconce on the wall; lit, a torch on the wall; blaze, a brazier on the floor with its flame above it. Hung lights are a block above the floor.
  - **Rooms decide their lights** (`Interiors.light`, kept in `room.inside.lights`): none by the way in; at the mood's strength in corners where two walls meet and no door opens; a step stronger either side of the door one leaves by (on along the main path, or from the climax the loop back), at the mood's strength beside other doors; braziers at the front corners of the dais, or, in a room with none, a step stronger in its far corners. A spur's end is a step dimmer. A light with no place (no wall of the room beside a door) is listed, not dropped silently.
  - **Halls** (`Dressing.dressHall`, js/dress.js): every `hallEvery` units, on alternate walls, never on a stair or at the ends or on the open side of a turn; a step stronger at the start of the way on; one at the foot of each stair; spurs a step dimmer.
  - `map.html` shows rooms' lights as dots, bigger for stronger; a light at treasure comes with the loot (below).
- **Decor, traps, spawners, monsters and loot,** by each beat's difficulty and the theme.

  *Built, 29 Nov 2026:* `js/dress.js` (`Dressing`, `DressThemes`), after the rooms and before the blocks; Carving requires it. By the theme's tables, by a room's difficulty or role:
  - **Loot as blocks:** a chest for each treasure, a plinth for each key (the key itself a marker); on the dais if the room has one, else against the wall farthest from the way in, with a light beside it.
  - **Niches:** what lies in each, the room's (its feature, above) and the halls' (chosen here, as halls have no shapes yet): bones, or a shrouded sleeper who wakes (a spawner, by difficulty).
  - **Monsters and traps as markers** (nothing in the game acts yet): monsters on the floor by difficulty, the boss on the climax's dais, a trap on a main hall by the difficulty of the room it leads to. `map.html` and the Overview show them.
- **Dilapidated** (Ken, 29 Nov 2026), `StoryPlans.<plan>.dilapidated`, `?dilapidated=1` in `index.html` and `map.html`, `--dilapidated` in `tools/layout.js`: lights gone out (a bare charred stick, a cold brazier; fewer of those with a purpose), more cracked and mossy walls, cracked floors and gravel, niches broken open with rubble in them, and rubble along the walls. Every texture has relief (4. Blocks, Relief), so the cracks and the broken floor feel uneven.

## 6. Meta features: what runs through the whole dungeon (Ken, 30 Nov 2026)

Two things may cross a dungeon, each in a fifth of them by its seed (Ken, 1 Dec 2026: "a chasm 20% chance per dungeon, and a river a separate 20% chance"; `?chasm=1`, `?river=1` or `0` to say; the tools' tests always build both). They are cut last, into the finished blocks, so the rooms and their furnishing never need to know of them (Ken: "not making every furnishing chasm and river aware"). The chasm takes one course, from room to room, and spares only what its crossings steer round; the rest of its problems show (Ken, 30 Nov 2026: "lets do only one line attempt and let the problems surface as i look at it").

**The chasm** (`js/rift.js`, `Rift`; "the rift" in the code, since rooms' small chasms took the name first). *Built, 30 Nov 2026.*
- A crack across the whole dungeon, splitting it in two, along its course, wandering a block and a half either side. Its width is measured from the wandering line itself (each column's distance to the nearest point of it), so a bend in the course leaves no sliver; a one-block nook off its side isn't cut (Ken, 1 Dec 2026: a 1×1 shaft beside a bend, "no code should ever do that"). Its height differs from chasm to chasm (Ken, 1 Dec 2026: "not all are deep and dramatic"; `Rift.extent`): its roof anywhere from 4 blocks over the highest floor one stands on (room to climb over a rim; a lower roof trapped one in cistern 6) to 5 over the dungeon's highest block, and its floor anywhere from 5 under its lowest block to 2 under the rooms' average floor, at least 6 high; 7 to 28 blocks in a test of 32; it is 1 block wide at its top, widens to 4 by half way down, and stays 4 wide to its floor ("it narrows at the top, but not at the bottom"). The grid keeps two more units of rock over and under the spaces for it (`Rift.margin`).
- **Its course runs from room to room** (Ken, 1 Dec 2026: "a bee line to the first, then a line to that room's matching other side point, then continues. artificial, but it will work"). Each room offers **crossings**: straight across it, north to south or east to west, 3 blocks in from each end of its sides and at their middle (`Rift.crossings`). The chasm crosses a room on the main path past the entry, chosen by the seed (any room if none on the main path has a crossing left; the text says so), then runs on each way: a bee line to the nearest crossing ahead, across it, and on, till no room lies ahead, then to the dungeon's edge. Ahead means the bee line turns at most 75° from the way the last crossing ran, and nothing goes back along the first crossing's way, so it reads as one crooked crack. A crypt's chasm crosses two or three rooms.
- **Nothing strikes a crossing** (Ken, 1 Dec 2026): what it cuts is mended after. **Doors:** in each room a path one block wide runs from each door to each other (`Rift.doorPaths`, `Rift.straightPath`: straight on from the door till it must turn, fewest turns, then shortest), and wherever the chasm opened it, it is a wooden bridge at its floor's height (Ken: "now doors always connect and the existence of a door does not halt a chasm"). The bee lines between rooms cut whatever they meet; halls are bridged their whole width.
- **Bridges:** a hall's are a block wide (Ken, 1 Dec 2026: "the floor collapsed, and they rebuilt clinging to the nearest wall, only crossing the chasm when necessary"; `Rift.hallBridges`). Each level stretch of a hall (its units between stairs) gets one path from its way in (a door's middle block, or a stair's edge) to its way out: free over the floor the cut left, wading a channel only if nothing else will do, and where it must cross the cut a bridge, against a wall where there is one, turning as little as it can, and on the side away from the chasm's line when both would do (d2). Where the chasm crosses a hall square on, that is a straight span; where it runs along a hall, cutting part of it, one walks the floor that's left. In rooms, the door paths above.
- **Stairs and doors are cut** like anything else; the sides they leave are climbable (Ken: "if the chasm cuts, the wall there is climbable"). **Notables** (what gives treasure: chests, keys' plinths, barrels; `BlockData`'s `notable`, which the carving checks agrees with the rift's list) it cuts round and every other Notable (ruined seed 77: a plinth on a strip of floor the cut cut off) are mended after the walk (Ken, 1 Dec 2026, d3; `Rift.mend`, with `Carving.walkAll`'s result): one stays if a tap reaches it from where one walks to and back from; else it moves to the nearest floor in its room one walks to and back from, with such a place beside it, off the path and not on a bridge; else a bridge one block wide runs to it from such floor in its room at its height, straight on till it must turn; else it stays for the check to report. The check walks again only if mending changed anything. A dais is no matter, only a Notable on it. Lights left with nothing to hang on or stand on go. Where one stands in a room (`Carving.standIn`: the spawn, the walk check's waypoints) skips blocks the chasm took.
- **A failed walk check** throws in the tools (`tools/layout.js`), but the game builds anyway (`build({ lookAnyway: true })`) and shows what failed, so Ken can go and look (none of the quick test's 80 fails now, with the check of d1–d4).
- **Its sides** are climbing stone (smooth brown rock with three deep handholds a block, staggered up it, each black at its back with its lower lip lit; Ken, 1 Dec 2026), with glowing moss on 8% of their wall blocks (halved from 16, Ken), so one who falls in climbs out. The moss is a tuft in the middle of its block with forking tendrils, never reaching an edge (Ken: "centered in its tile, and maybe more spidery, never cut off at an edge").
- **The walk check learned** (`Carving.steps`): drops of any height (nothing hurts yet); climbing along a wall as well as up it (as the body does); and leaps (`js/play.js`, LeapReach 4) over one to three blocks of air to a place to stand level or a block down, with headroom. `WalkTest` (which drives the body) doesn't leap or climb sideways yet.
- **Cost:** the blocks take about twice as long in Node (about 200–240 ms for a crypt, from about 100), mostly the walk check's larger climb; the grid is 12 blocks taller.

**Keys and locked doors** (`Carving.lockDoors`, `Play.unlock`). *Built, 30 Nov 2026.*
- Each of the story's locks (`story.keyLocks`: a main hall's far door, its key at the end of a spur before it) is a door across that hall's last unit at the room it enters: dark planks with iron bands, filling every open block of the row from the floor up, its middle block a brass plate with a huge keyhole.
- Each key's plinth holds a key, which the pack counts like gold (Ken: "tapping it should give a key, and that is also a countable resource like gold"). The story's named tool (a lever, a hammer) lies on the floor beside it, a thing to find (d3); an iron key would be the key again, so none lies beside it. A theme's lock (an iron gate, a jammed door) is only its name for now.
- A tap on the door within reach, with a key, spends it and the whole door is gone; without, "Locked: it needs a key, from a plinth". The walk check counts a door as open: the key always comes first.

**The river, redesigned** (Ken, 1 Dec 2026, answering its constraints c1–c22). *Built (below), but HR, which Ken dropped for a teleporter.* The river is alternative navigation through the dungeon and architectural drama, not a thing fitted round it:
- **Its start** (c5, c7): a shaft that can't be swum up, or a natural cavern where water comes out of a high wall, the ceiling, or at floor level past impassable rocks: a spring from an origin one can't pass. Its first place is high and watery, as before.
- **Its course** (c8, c9, c11): only level or falling, one block at a time in a simple line, never looping back on itself.
- **Through anything** (c10, c15, c16, c18, c20): rooms, halls, walls, ceilings, floors. It springs from walls and ceilings and enters anywhere; grooves down stairs or flows under them, slips under a dais, leaves down a corridor; falls freely off a cliff or from a room's ceiling, onto things or over them, maybe never reaching the floor.
- **In a passage**: usually a groove 1–2 wide and 1–2 deep beside walkable floor ("players love to walk along a babbling brook"), sometimes flooding the passage.
- **Its size** (c12, c21): big enough to swim anywhere, 1×1 at least where it must, generally wider; a groove 1–3 deep.
- **Air** (c13): varies from river to river: one with a high ceiling and air all along, one with none till it reaches a room, one with shores, narrow or wide, to climb out on anywhere.
- **What's in its way** (c19, c22): props taken off; a Notable sinks to its bed, still to be tapped from the water.
- **Rooms it crosses** (c14): no fixed number.
- **Its end, RV** (c1, c3): built after the river, where it has run far enough from the rest of the dungeon: a room of the theme holding treasure. HR back to the entry (c2): a pathfind through solid rock, straight runs across and climbable shafts up, never near enough to another space to join it; one block first, then widened to 3×3, still clear of every other room's and hall's envelope; no limit on how far it climbs. Its door at the entry is barred. *Dropped, 1 Dec 2026* (Ken: "let's abandon HR and instead make a one way teleporter that returns player to starting position"): it was built, and found its way in 16 of 32 dungeons; the entry's sides were too often all taken by its halls.
- **The chasm** (c4): no rule about RV.
- **Margin** (c6): rock enough round the dungeon that a spring can always be placed.

**The underground river as built** (`js/river.js`, Ken, 1 Dec 2026). *Built, 1 Dec 2026.* Cut after the chasm, into the finished blocks.
- **Its end, RV** (`River.planVault`): 3 by 3 units round its end, 6 blocks high, its floor a block over its end's surface so its pool is a groove in it; where its end lies, 8 blocks past the layout's edge, or a unit off that, whichever is all rock no one used with nothing within a block. A chest in the corner farthest from its water, two torches, and a **teleporter**: a shimmering violet column two blocks high (`TELEPORTER`); stepping into it puts one back at the spawn, facing the way on (`Play.frame`), one way. With no room for RV, the teleporter alone stands over its end's pool, and one swims up into it (Ken: "just put the teleporter at rivers end"). The walk check takes a teleporter as a step to the spawn, and RV as a waypoint.
- **Who leads** (`River.prepare`, before the chasm): half the time the river leads, taking the way from its spring room along which most rooms lie (24 ways tried), and the chasm runs straight 60 to 90 degrees off it through a room (`Rift.cut(across)`); else the chasm leads, room to room as before, and the river runs 60 to 90 degrees off its overall way (Ken: the two "often run the same way ... i dont really think this is desireable").
- **Its course:** a sine wave (5 to 14 blocks either side, 36 to 70 blocks a wave) from its spring toward an end 5 blocks past the layout's edge. About 30% of its wave's points it turns aside into a room or hall within 18 blocks ahead: across a room from the side it came in by, or along that side a block in from the wall; across a hall, or along it 2 to 6 units beside the walkway. Then a fresh wave from where that left it (Ken's option b). Its water stays level but where it meets a space, then descends a block at a time over its last third. It never touches its own water from more than 8 steps back.
- **Through anything:** its water never hangs in air or rests on it: where its blocks meet a room's or hall's air, or would lie on it, it falls to the floor below and cuts a groove there, its surface at the floor. A fall from a ceiling is one column (Ken: "1x1, to make them read properly"). A fall onto a column or pilaster eats 20 to 80% down it and spills off. Props it meets go; a Notable over its groove sinks to its bed; doors stay.
- **Its size:** in rock 1 to 3 wide and 2 to 3 deep, in a room 1 to 3, in a hall 1 or 2 beside the walkway or 3, flooding it; never deeper than wide (Ken).
- **Its spring:** by a high room, watery ones first: out of its wall high up, at its floor, through its ceiling (1×1), or a shaft beside it one can't swim up.
- **Air:** in rock, by river: none, pockets every 10 to 18 steps, 2 or 3 blocks all along, or all along with a shore.
- **The chasm** (Ken: "we only drop into it about 20% of the time"): 20% drop into it; 40% cross in a trough of climbing stone; 40% keep clear of it (the way that misses its line, or the chasm through a room behind the spring), else a trough.
- **Rimstone** (half of rivers; Ken, of O9 Well in Texas): still pools behind calcite dams. Choosing dams (70% of its wave's points in rock) it turns at once to the cardinal way nearest its end and runs straight, no winding: 3 to 6 pools of 3 to 4 blocks, each ending in a dam across it, calcite (`CALCITE`, climbable) up to the pool's surface with an eighth of a block of water over its top (`WATER_SHEET`, walked through, no current). A dam is built only where the next pool is lower (Ken: a level one "they dont really form in a horizontal line"), only under rock no one used, three blocks of it over its pool (room for its sheet and for one standing on it; Ken, of sewer 5); each drops 1 or 2 blocks to the next pool till the river is at its end's level; about one in six 4 to 8, never more than 4 below the rooms' average floor. 4 to 6 blocks of headroom, half with shores. Rooms and halls get a groove, not dams. It keeps its level but at dams till its last 15%.
- **Current** (`BlockGrid.flow`, a byte a block; `World.flow` in the game): 0 still; else 16 ways round and a strength 1 to 7, or falling with a strength. It adds to one's own swimming (Ken: "additive not multiplicative"): swimming 1.3 blocks a second, the tunnel's current 0.45, so upstream about 2/3 and downstream 4/3. A fall is faster than one swims up.
- **Specks** (`js/specks.js`; Ken, 1 Dec 2026, d3): three in every flowing block within 12 of the eye, pale points drifting with its current. Each lane runs along its block's main axis at a place across it fixed by the block's place across that axis, so it carries on block to block; each speck's place along is a phase moving with the current, wrapping at the block's edge, the same in every block of the lane ("endless field"): one leaves a block as the next enters, and their number never changes. Lit by the light where they are; under the water's surface, drawn before it.
- **The walk check swims:** in water one sinks, rises but where it falls, swims any way, climbs out at one's level or a block up, and climbs calcite. Containers are no obstacle (Ken: "tappable containers ARE NOT OBSTACLES").
- **Room to run:** 6 units of rock round the layout every side (`GridMargin`; Ken: "false savings"), room for RV past the layout.
- **The walk follows it:** rock tunnels are 2 or 3 wide (1 was too low to swim), and where a groove goes into rock its first steps have a block of air over them (its mouth), so one swimming fits in.
- **Looking at rivers:** the overview's dropdown (`Looks`, `js/overview.js`) loads chosen dungeons straight into the overview (`?view=overview`); the walk check's problems show there as red ✕ (`Carving.problemAt`).

**Barred doors** (`Carving.barDoors`, `Play.unbar`). *Built, 1 Dec 2026.* The loop back ends in a door across the hall at the entry, barred from the hall's side (Ken: Skyrim's; "so from the entry room there is only one passage forward"). Its middle block bears a heavy bar in iron brackets. From the hall's side a tap lifts the bar and the whole door opens, no key needed; from the entry it says "Barred from the other side". The walk check passes it only from its hall's units. (The loop back's themed doors, a grate, a sluice gate, a rope ladder, a boulder, are gone for now: every loop back is barred.)

**What containers hold** (`Play.open`, Ken, 1 Dec 2026):
- **Chests hold the main treasures** (`Treasures`), carried in the hand or the pack for what they do (`Body.perks`): a **golden fish** swims as fast as one walks (4.3 blocks a second, not 1.3); a **golden spider** climbs any wall, not only climbing stone; a **golden frog** leaps 2 blocks further (tapped leaps: their reach and their length); a **golden cheetah** sprints 2 faster (8, not 6); a **golden dolphin** holds its breath twice as long; a **golden mouse** crawls at 80% of the walk; a **backpack**, kept in a pack slot, adds 4 slots (net 3, since it takes one). A dungeon's chests hold them in an order its seed picks, no two alike; a chest past the six holds its level's gold. Their sprites are 12×12 pixel art in `js/play.js`, as the others are.
- **Crates** always hold their level's gold, so they are Notables now (the walk check reaches them; the chasm and the river spare them).
- **Barrels** hold a food.
- **Sacks:** tapping one picks it up whole, a thing for the hand; kept in a pack slot it adds 2 slots (net 1). Half of them hold a food too (the same sack the same each game, by where it stands), which goes to the pack's food. Carrying a sack already, tapping another opens it for its food and leaves it. One sack and one backpack at most go in the pack; taking a bag out of its slot moves what its slots held to free slots, or says it can't.

**Breath** (`Play.frame`): 15 s under water, as Minecraft's, twice that with a golden dolphin; a status with a clock shows it running out, and it fills again in 4 s out of the water. Out of it, one makes no headway upstream, though every other way still swims (Ken, 1 Dec 2026).

**Swimming** (`js/body.js`) goes the way one looks, up and down too (Ken, 1 Dec 2026): forward's part along the ground and its part up or down by the gaze's pitch; with no key, one floats where one is (Ken, 1 Dec 2026: "one does not sink in water by default"); jump swims straight up. Under water the fog is blue, 8 blocks unless the settings say (Water fog), and water's faces show from inside it.

**Keys and doors.** *Planned (Ken, 30 Nov 2026), not built:* tapping a key's plinth gives a key, counted like gold. A door with a huge, obvious keyhole blocks an exit deeper into the dungeon than its plinth; tapping it with a key spends the key and removes the door. A queue of plinths in walking order says which doors may be locked: one may be only if more keys come before it than locked doors.

## The player: climbing (Ken, 30 Nov 2026)

Climbing stone (`BlockData.CLIMBING_STONE`, `climbable`) is rock one can climb: rough, brown, broken into ledges. The carving makes a chasm's sides and rim of it (`Carving.climbWalls`). About one side block in six below the rim is climbing moss instead (`CLIMBING_MOSS`): the same rock with tufts of whitish green moss that glow, lighting a few blocks round (light 7, 10, 7), so a chasm isn't black. Its texture's alpha says what glows (`glowMask`: 255 lit as usual, 128 fully bright), and the block shader shows that part at full brightness (`js/render.js`). Ken's rules, in `js/body.js` (`updateClimb`):
- **On the wall** the body hangs, out of gravity's reach. W climbs the way one looks, up or down, and s the other way, whichever way one faces the wall. A gaze within 20° of level keeps the way it last climbed, so a wobble at the horizon doesn't turn it. Moving only along the wall (a, d) moves along it and climbs neither way.
- **Speed** is half the move speed (Ken: "climb speed is half of move speed"): 2.15 blocks a second walking, 3 sprinting, 0.65 crouched or crawling; along the wall the same.
- **A jump** goes along the wall, the way w would climb, and straight up with no key held, half as far as a jump carries one along the ground (1.4 blocks; 1.9 sprinting), at 6 blocks a second, so it can pass a block of wall one can't climb.
- **Nothing takes the body off the wall** but two things: climbing down onto a floor, and climbing up over the wall's top onto a floor with room to stand. Low room crouches the body, or, a block high, crawls it, on the wall, over the top, or onto the floor below.
- **Where it holds** is the middle of the body's bottom block (its centre across, half a block above its feet). A move or jump that would take that point off climbable rock goes to the edge and no farther; climbing up still works with only the feet's block against the wall's top.
- **Taking hold from the ground** needs facing the wall within 45°, looking up, and pushing into it (Ken: accidental climbing kept to a minimum). **In the air**, wanting to move toward a climbable wall within half a block of it takes hold at once, whichever way one faces: the keys' way counts, not the body's motion (Ken: "if I walk off an edge with W and immediately change to S, I grab the wall"). The body then closes on the wall at 3 blocks a second. Walking off an edge is otherwise a fall. (Looking level, s held on past the grab climbs back out, since s climbs against the gaze.)
- **In a corner** the body keeps its face until pushed along the wall into the other, then turns onto it.
- **The reticle** (a small cross mid view, `index.html` and `style/main.css`) shows, while climbing, a caret over it when w climbs up and under it when w climbs down.
- **The walk check** climbs too (`Carving.steps`, `WalkTest.neighbours`): up a block while the rock beside goes on, and over its top onto a place to stand. `node tools/climb.js` tests the body's rules in Node in a moment (26 cases); `node tools/walk.js <seed> --plan cave --chasm` walks into a chasm in Ocular and climbs out.
- **Over the top**, as Minecraft does it (Ken, 30 Nov 2026): no snap. The body rises till its feet are level with the top, and whatever that leaves of each step's climb (or jump) carries it on toward the wall at the same speed. It stands, off the wall, as soon as any of its footprint (a 0.6-block square, as on any edge) is over the floor there; walking takes over from that point.
- **Not yet:** a way to let go of the wall mid climb.

## Not yet

These are all in `archy.md` and all good, but they wait until the basic loop works:
- frame types other than Linear (road, river, aqueduct, canyon);
- monsters, traps and props that do anything;
- puzzles;
- conjoined rooms and vestibules;
- worker threads;
- the Model Builder itself, beyond sharing its turtle language.

## The first vertical slice

Each step stands alone and is checked before the next.

1. **Story:** a graph of five rooms, with one spur, one key and its lock, and the loop back. Printed as text, and checked. *Done, 29 Nov 2026:* `js/story.js` (the `Story` class, and `StoryPlans` for each kind of dungeon); `node tools/story.js [seed ...]` prints stories, and `--test` checks 2,000 of them and breaks five on purpose to show the check catches each. `tools/voxload.js` loads vox's modules into Node for such tools.
2. **Layout:** the grid with claims and the journal; rooms placed and halls routed. Shown on a top-down map page. *Done, 29 Nov 2026:* `js/layout.js` (`Layout`, `LayoutPlans`); `node tools/layout.js [seed ...]` prints layouts, and `--test` lays out 400 in four shapes of dungeon and breaks five on purpose; `map.html?seed=N` draws one from above. Room sizes come from a table in `LayoutPlans` until step 3's room programs replace it. Rooms keep one unit of band round them, so any two spaces have at least 3 blocks of rock between them.
3. **Rooms:** the plugin framework (shapes, sites with their tags, features, the walk check after each); two shapes (rectangle, L); features (columns, pilasters, dais, ledge, balcony); the theme's heights, with rooms growing to match; two recipes (straight through, paperclip). Shown per room as its cell grid with its sites. Ceilings come in step 4, as blocks. *Done, 29 Nov 2026:* `js/room.js` (`RoomThemes`, `RoomShapes`, `RoomFeatures`, `Ceilings`, `planRoom`, which the layout calls to plan each room before placing it, and `Interiors`, which furnishes the placed rooms and checks them); the layout places rooms by their cells, turned to fit. `node tools/layout.js [seed ...] --rooms` prints each room's grid; `--test` builds 400 dungeons in four shapes and breaks eight on purpose (five layout, three interior); `map.html` draws each room's cells, raised floor, stairs, path, spine and features.
4. **Blocks:** one theme, flat and barrel-vault ceilings, the rock seal, lights; then the walk test end to end, including the shortcut home. *Done, 29 Nov 2026:* `js/carve.js` (`Carving`, `CarvePalettes`), checked in Node by the player's rules; the game (`index.html`) builds the layers' dungeon by default (`?maker=wright` for the Wright), with an Overview in its menu (`js/overview.js`). `tools/walk.js` walks it in Ocular with the body's physics, down the main path to the climax and home by the loop back. `tools/layout.js --test` is a spot test of 10 seeds per shape; `--test 100` before calling a step done (Ken, 29 Nov 2026). *Faster, 30 Nov 2026:* the test builds its seeds on every core (`--test 100`: 8 minutes to 2); the flood asks which units a hall may open once per flood from the claims nearby, not of the grid per step; footprints key by number; a redone step keeps its floods (they save little: 599 floods against 674). Speeding it found an old bug: undoing a room before its hall left the room's band units under the hall claimed forever (`UnitGrid.release` now takes an owner's unit out from under another's claim), and the check now fails on claims left by anything not placed.

Everything after that grows on this skeleton without changing it: stubs and balconies, previews, more recipes and features, themes and sections, fluids, post effects.
