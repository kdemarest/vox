<!-- Copy of the Google Doc "Flogue Area Maker" (https://docs.google.com/document/d/1qlmy5clqKtRvlGcuqq-bH39zOgknJLH9-v0x5CQXeLU), exported as Markdown on 29 Nov 2026; the doc was last edited 20 Mar 2024. -->

# Room Generation

**Key concept**: make it to the map where we assemble all of the flags for everything that the room is doing. And only after that is created build it all.

And even before all that just generate a bunch of flags: isSquare, isLShaped, isCavern, hasStubs, hasBalconies, hasPreviews, roofType, hasPit, hasWater, hasWaterfalls (at edges, inCenter), featuredSpot (farEnd, raisedMiddle), edgesRaised, riverRusThruIt, bridges, hasSpurs

\* Keep the idea that there is still a single, main path.  
\* Creating a room:

1. Pick theme \- this tweaks the random generators  
2. Choose x,y dimensions  
3. Choose the path recipe (limited by applicability to room size)  
4. Choose zTall and zDeep based on the path recipe  
5. Execute the path recipe, taking the room xLen,yLen into consideration  
6. Make Focus, if the path recipe defines one  
7. Respecting symmetry, if the path recipe set it...  
8. Make Spurs, if any  
9. Fill under paths, as appropriate  
10. Make Trim, expanding room dimensions as needed and as possible  
11. Make membrane  
12. Make Stubs  
13. Make Balconies  
14. Make Previews  
15. Make Roof  
16. Make Entry, and Exit  
17. Make post-process fills, crossings, etc, respecting the path

\* Path styles are responsive to room dimensions:  
   \* paperclip goes forward to wall, left to wall, left a bit, then left crossing what is below  
   \* longclip does the same, but either the first or second left extends beyond the bounds of the  
     room, quite a bit, ending in a Seed that flips the passage back towards the room  
   \* That means passage can have a specified length, or it can have a destination  
\* Is bloat really still a useful concept? Trim might be far more useful an idea. Try Trim only.  
\* once the membrane is made (tight/loose/varying) extra floor space might be created  
\* once the path is established through the room, you can:  
   \* create a "focus" for rooms where that is appropriate, like raised dias with coffin  
   \* fill in corners, edges (possibly by expanding the edge), the center, pools and rivers and such.  
   \* As long as the main path exists it hardly matters where a river winds, nor where a waterfalls springs from  
   \* extend both corner and tee Spurs as needed, and especially spurs that cling to the interior  
     wall and wind around it, ending in treasure, in-the-wall stubs, or brief hall/room setups  
   \* add stubs   
   \* add adjacent open-to-room corridors, either open-to, fenced-from, or collonaded to main room  
   \* Remember, stubs, spurs, and adjacent corridors might be on different levels  
   \* create separate high-level bridges internal to the room that lead places, eg spurs at altitude

# To Dos...

**Bugs**

* Put cap on entry corridor  
* Fix edge case of fillUntilKnown at end of corridors. Maybe the reach gets limited by how near the corridor's end you are.  
* When a rise or fall happens, limit hall segment length to a tweakable number, like 5+cornerSize. Wild places wouldn't restrict this, but many civilized ones would.  
* Change ctRoof to ctLoft.  
* Make the roof gap fill at corridor linkages.  
* Stubs that are an even width need to get offset by 1, for half the cardinal directions.  
* When I removed isWall, I made it so that 1-deep stubs have free reign to spawn into the last corridor.  
* Better box [intersection](https://github.com/mikolalysenko/box-intersect) 

**Rough-outs**

* Rooms  
* Post Effects (vein, scatter and ponds)  
* In-hall stubs and liners, with eligibility per the hall width.  
* Side Routes? These would connect distant rooms, or shortcuts, etc.  
* DONE Painting first draft

**Stubs**

* Stubs that have through-flags can be put just before or just after rooms; they can also be flagged as isRoom and used instead of calling the room generator. Especially seeds that have mayCluster.  
* There should be a stub flag that makes a stub directly ahead of you in the same hallway, as if the hall continues, or in a way that points you directly into the door of the stub. This flag can be independent of any other stub   
* Imagine a stub that "is" edge columns. It likes to repeat along an entire wall of a room.

**Halls**:

* Make in-hall decor. Arches, river passage. Can halls have a zDeep? And can they have a width smaller than the passage itself?

**Seeds**:

* Make seeds with waterfalls.  
* zFluid and also bFluid; the seed should be able to ask the theme about this.  
* Make a stub you crawl into, then wade through.  
* Edge staircase climbs the hall wall... with attic.  
* Free-standing square arch  
* Free-standing blocks statue  
* Roof holes to an outer, encapsulating membrane around the room

**BlockTypes**

* Table  
* Hanging lantern  
* Waterfall  
* Vertical bars (directional). On edge of block, like door.  
* Door (directional) \- needs 'E' to use  
* Brine water  
* Thin glass (directional)  
* Bookshelf End Caps  
* Pressure plate

Models

* Table, altar, bed, end table, wide shelves, jar tall, bowl, brazier, cup, book, tray, candle, sack, bench, dresser, tent, campfire, tusk, bone, throne, fireplace, tattered cloth, web, tattered parchment,   
* Pick, bucket, shovel

Ideas

* Huge columns in huge rooms, so big that stubs can exist inside them.

**Pacing**  
Fractal pacing. E E M E R M E H R E M E M E H  
E \- easy room  
M \- medium difficulty room  
H \- hard room  
R \- rest room, with loot 

**Lighting**  
Less at entry to room  
More at room's Focus.  
More in the hall you should exit from.  
Some at significant treasure.  
Some at each exit, bottom of stairs

# Overview

An overall planner called the Frame decides where everything can be generated on the level. It then spawns Halls and Rooms. From those may jut Stubs.

All construction keeps a journal and can be undone if the map maker gets itself into a snarl.

Phases

1. Frame  
2. Fill out the frame with rooms, halls, and stubs  
3. Post effects  
4. Decor, traps, spawners, monsters, treasure

**ZoneType**

* Frame  
* Room  
* Hall  
* Stub  
* PostEffects

**FrameType**

* Linear  
* Road (after creation it might get hollowed into a big open cavern)  
* River  
* Aqueduct (3, 5 or 7 wide)  
* Canyon  
  * The canyon frametype often has a dungeon winding across it left and right, with in-canyon balcones (with enemies) or resources. 

**Definitions**  
Theme			\- describes all aspects of a dungeon: halls, rooms, stubs, etc.  
Section		\- a section of a dungeon, describing the theme in that area  
Seed			\- a prefab of blocks that can be placed anywhere  
Hall			\- as it says  
Sheath			\- the wrapper around a hall  
Preview		\- an opening that looks into a later room; likely impassable  
Overlook		\- a preview that is very high looking into a room, with no path  
Room			\- an area with a membrane and contents  
Conjoins		\- additional room(s), fully open to the current room on one side.  
Membrane		\- the wrapper around a room.  
Vestibule		\- a seed that precedes a room and has openings on both sides.  
Roof			\- the top of a room or hall  
Stub			\- A seed set into a wall  
Balcony		\- A seed high on a wall with no floor/path leading directly to it  
Liner			\- lines the farthest left or right edge of a room, along the wall; like coffins  
CornerSpur		\- at a corner, either straight ahead or opposite of the turn  
TeeSpur		\- from middle of a path  
EdgeSpur		\- a spur that erupts from the edge of a room  
Cluster			\- a group of halls, rooms and/or stubs  
Trim			\- terrain in a room, from a seed or elastic.  
Keylocks		\- A blocking device and the key that opens it

# !Themes

Dictates absolutely everything from the hall controls and room controls to treasure density and even the sine wave of threat-vs-reward (big monster followed by big treasure)

A theme informs the FrameType as to how it might be laid out, for example crossing and re-crossing a chasm, or making sure that a regular dungeon can switch to a different visual theme (tomb vs glacial vs natural cave) to keep things spicy.

Specific Themes

* Salt Mine  
* Ore Mine  
* Ant hive  
* Braidr tombs  
* Elven trade route  
* Jungle river  
* Aqueduct life  
* Village in big cave  
* Village inset into cave walls, or cavern walls  
* Glacial chasm, pit, city

# !Areas

When an area is being created, it uses the Theme, but it also keeps an BuildPlan around. That is where decisions are made about what to make next, and also where something can queue up a series of rooms, halls, stubs and so on.

**BuildPlan**  
If you're making a hall-room-hall that brings you to a different room-crosser (like a high bridge) this is where you put the sequence. It will make them, and is capable of understanding how to connect halls back to a specific (x,y,z) location.

It keeps a buildStack for this purpose, and executes the most recent demand until complete, then pops out and executes the prior stack command.

**AreaControls**

* FrameType  
* A frame may include 1 or more Sections (below)

**SectionDefinition**

* HallControls  
* StubControls  
* RoomControls  
* PaintControls  
* RequiredRooms  
* MonsterSelection  
* ItemSelection

# !Rooms

**RoomThemes**

* These come from the area controls, but might include anything from a simplistic cube room, to a huge lake  
* You can set 100% chance for certain features, to theme the room set, like all pits, all tall, never change floor height, etc  
* Nord Ruin Profile (Folgunthur)  
  * NOTE: Each stride is 2m and a 4x4m area is a 'unit' marked 'u'  
  * Big old external area that adds drama. In flogue probably a big natural cavern, or glacial pit from the surface world, with a dramatic in-wall built entrance.   
  * 1x1u entrance room  
  * 7u passage descending, trapped, straight, long and descending for drama  
  * 3x4u spinning whale puzzle  
  * Simple 6u passage with traps  
  * 7x5u hairpin room, with extruded passage to get upstairs.  
  * Grouping of six 2x2u rooms \- some treasure, some puzzle  
  * Tricky four-story descent that had rolling rocks in a parallel passage.  
  * 3x3u downward gate puzzle, with a 4x4 supporting room and a 1x2 stub blasting gem  
  * Spiral stair  
  * 7u passage half water  
  * 8u hall to climax puzzle (claw)  
  * 2x passages about 3u-4u long  
  * Really huge room is 18u x 8u (or rather that many skyrim strides)  
  * Post-climax treasure room  
  * Exit passage  
* Volskygge  
  * Dramatic exterior ruins  
  * Simple, safe entry room, with door  
  * If you think to look up, you'll get a distant preview of where you'll fight the dragon priest on the mountain side.  
  * 3u passage  
  * 9x8u room with raised areas on wall and trap/badguy throne  
  * 12u descending passage  
  * Room that looks like passage, 3x3 areas each 2x2u in size or so, trap  
  * 12u passage that bifurcates.   
  * Left to interesting stub room 4x4u with gated lever that leads to a spur passage to dead-end treasure  
  * Right to a downward 6u passage with a stub before the next room populated with healing potions  
  * 9x5u long dining hall, with significant side-rooms \- 2x passages, connecting 2x side rooms, like a little loop with modest room stubs  
  * 6u passage \*\* Most passages have 1 turn at the most  
  * 4x4u room with quad-symmetric platforms and a centerpiece of 4x coffins. Simple puzzle.  
  * 5x5u room with spiral descent  
  * 3u passage with door and area change  
  * 9u single-turn passage  
  * 5x5u room with the double-gate lever thing  
  * 4x5u double-raised-dias room with a treasure table on it  
  * Triplet of 4x4u faux downward gate rooms. A bandit body leads you near a lever that opens a secret door airlock, into a trapped room with treasure. Interesting.  
  * 5u passage/hall lined with coffin alcoves, with a single turn.  
    * There is a second hall that leads to the same place  
  * 6x4u room, with one corner collapsed  
  * 6u passage with single turn, lined with stub coffins  
  * 4x4u room with raised area, symmetric coffin alcoves left, right, and on the dias straight ahead.  
  * 5u trapped passage, with passage-like stubs to the right.  
  * CHANGE TO NATURAL CAVES  
  * 4u passage, to  
  * a winding, 11u spider-infested passage (probably a room equivalent)  
  * 20u natural winding passage, with lots of stubs with elevation rises and decorative web, blocked by web at the end  
  * 10x3u long room or passage, with more risers, and a one-shot river passage with 3 waterfalls from above. Blocked by web at the end  
  * 6u rising passage, blocked by web at the end. Single turn. Has a couple stubs  
  * 10u double-turn passage, with 2x stairs up at the end  
  * CHANGE BACK TO NORD CRYPT (halfway down the passage, so it is a passage-to-passage transition back.)  
  * Tiny 3x3 treasure room, for getting through the spiders.  
    * Chest is straight-ahead, and trapped. Obvious treasure is often trapped in this way  
  * 4u hall  
  * Hall expands just before the room to enter via a triple-door entrance. Center door is open, and left is rubble blocked.  
  * Room is complex  
    * 5x3u initial entry comes to  
    * 7x4u crossing river with twin bridges left and right, and twin columns on the near and far sides of the river  
    * Thence to upward stairs also 5u wide, with raised stubs  
    * Then an extra-wide open doorway with wooden support beams  
    * Then a roughly 5x5u area with big up-staircase exiting to the right  
    * NOTE: This looks like a sequenced set of open-front and open-back stubs, eg:  
      * Triple entrance  
      * River w/columns  
      * Broad staircase  
      * Wide door with paired diases left and right both before and after  
      * 5x5 room with stair climb exit.  
    * Down river it flows into a dead-end passage (a spur) with a chest and some mineable ore  
  * 6x4u room with throne and big bad. L and R of the entry are a symmetric pair of small diases, but each with its own treasure setup  
  * Out a centered back door to a 4u hall and the exit to the dungeon.  
  * Exit to peak with word wall, tall nord arches and lots of snow, howling wind. Before the word wall is the coffin of the dragon priest Volsung, who has a mask of Volsung  
    * Our equivalent of this is probably glacial chasms or pits, and sometimes balconies high up in the wildlands caves.

**RoomControls**  
Is always an array, and the various room controls can be picked amongst

* rgDimension (for xlen and ylen) \- maybe always a multiple of 3 or 4  
* stdRoof  
* ctTall \+ rgRoof  
* ctDeep \+ rgDepth  
* ctLowRoof \+ rgLowRoof (if not deep or tall)  
* ctFloorStyle  
* ctWallStyle  
* ctRoofStyle  
* ctFill \+ ctAbovePath (from floor to min path height, unless abovePath)  
* PathControls (see HallPathControls)  
* ctStub \+ rgStubCount

**RoomShapes**  
MAYBE do this. But maybe we start with a center nugget, and the expand outward building AROUND that nugget instead.  
Always starts as a rect, then:

* CornerFill \- (50% in 1 corner) \|\| (33% in 1, 2 or 4\)  
* CenterEdgeFill \- (50% in 1 center edge) \|\| (33% in 1 or 2 opposing center edges)  
* Round it into a circle or oval  
* Fill corners into a morph

Starting at entry, wrap around: near edge, near and left and/or right, all the way around, all the way but one interruption, etc.

**RoomPathControls**  
Same as the HallPathControls, except different criteria for when to stop.

**RoomPathRecipes**

* Paperclip  
* Bridge, solid below, with stairs down one side and passages through to the other side  
* Trapdoor pit, to room/halls with enemies, to spiral up return to room.

**RoomTrim**

* columns, statues, water pool \- all are isCentral  
* Fencing \- isCrossing  
* Risers \- isCorner, isEdge or isCenter  
* Waterfall \- isEdge or isIsolated  
* Reservoir (drain to enable access to lower level)  
* River \- isWinding  
* oil reserve leak  
* Pit \- might be isCorner, isEdge, isWinding, or isCentral

# !Halls

**PathControls**  
ct means 'chance to'  
rg means a min-max range plus a curve linear or bell  
pk means "pick from among" and can assign % chance to each pickable

* rgDist  
* ctTurn (else straight; there is always a flat rect at any turn)  
* ctRise \+ rgSlope \+ rgDistToSlope  
* ctFall \+ rgSlope \+ rgDistToSlope  
* ctWinding (else rectilinear)  
* ctWiden \+ rgWidth  
* roofMin  
* ctEnclose (enclosedBy eg glass, fencing, etc)  
* ctFillBelow (else hollow below; rooms only)  
* ctStub (with exclusions for being near start or end)  
* ctFeatures \+ possibleFeatures

**HallFeatures**

* FlatFloor  
* BowedWalls  
* ShelvedWalls  
* Riverbed  
* FilledBy  
* RoundedVerticality

**Head**

* distance  
* facing (on right-angle turns drop a flat rectangle)  
* width  
* vspace  
* slope  
* vspaceMin

**EntryType**

* width  
* vspace  
* style \- empty, wood, iron, rubble, web, secret

**Hall Algorithm**

1. Pick theme \- this tweaks the random generators  
2. Make passage, turning or rising  
3. Make risers/balconies, respecting the path  
4. Make stubs  
5. Make fluid fills, drips, respecting the path  
6. Make decor per the theme

# !Spurs

These are passages, canyons, rivers and so on that dead end, or end in a single or small series of rooms. Such passages might be behind secret doors (with clickable pull-openers) and might have different themed walls, like a natural wall in a civilized place.

NOTE: Spurs are often less well-lit than the main path, for obvious reasons.

**SpurBranchTypes**

* CornerSpur \- ejects from a turning of the main path  
* TeeSpur \- ejects from the middle of the main path, typically to the edge of the room  
* EdgeSpur \- when a path or spur reaches the wall of a room, an EdgeSpur might erupt

**SpurTrailTypes**

* Short \- this type of spur just goes a little way and stops within the room  
* Penetrating \- this spur pokes through the wall of the room, often far  
* WrappingSpur \- when a spur reached the edge of a room it may decide to trace the edge of the room, thus "wrapping" around the edge, creating a colonnade, fence, or just open space to the rest of the room.

**SpurTerminus**

* DeadEnd \- the spur simply ends  
* Seed \- the spur ends, outside the room, in a seed  
* Cluster \- the spur ends in a cluster of rooms  
* Returning \- the spur turns around an leads back to the room

**SpurContents**

* Nothing special  
* A treasure (hidden) at the end  
* A keylock allowing progression through the main path  
* Monsters of course

# !Previews

When a room has been sheathed, those edges project outward looking for a nearby room. If found, a preview is built in the current room (either a balcony with no floor, or a window) and a spur is made that seeks an appropriate place in the target room. Now the target room, previously made, has a passage leading to the preview.

# !Stubs

Stubs are all pre-generated little areas, entered from the south. They can be any size. Before a stub is chosen, the area available to the stub is determined and only stubs of appropriate size are considered.

Examples

* Chamber with bookshelves  
* Chamber with a table  
* Simple alcove, with statue, chest, water pool, etc.

## !StubControls

Maybe this is just totally custom according to the theme.

* StubLayout  
  * Needs criteria for when to use each type of layout  
  * Repeating: (down the whole hall at an interval defined by the seed  
  * Partial: Centered, 33/67, 25/50/75, 20/40/60/80  
  * Symmetric:  or not  
* StubSelection  
* StubFlags (the stub gets to define how it acts)  
  * isUsuallySymmetric  
  * isUsuallyRepeating  
* ctFluid (only when zDeep \< 0, or seed.mayFluid )  
* pkFluid (picks among a list of possible fluids)

# !Trim

These are things that appear in a room. The might be pre-fab seed, or they might be elastic, stretching to cover a defined area. They come in:

Room Construction

- We need a lot of methods.   
- BuildOrder  
  - Side to side  
  - front to back  
  - inside to outside  
  - most-intrusive (a winding TrimStyle element) to least-intrusive (a central element)  
- Symmetric or non-symmetric (mirror symmetry or quad symmetry)

Room Creation Example

- Use front to back, and turn on mirroring  
- Raised near edge  
- Water complete ring around remaining territory  
- Add a pair of symmetric waterfalls, and another pair  
- Add a very raised area with enemy, left and right edges  
- Moving forward, raise 1 level in remaining area for 1-2u  
- Raise again for remaining entire area, with columns.

**TrimStyle**

* Central (pit, dias and table)  
* Corner (dias)  
* Edge (waterfall)  
* Crossing (fence)  
* Winding(river)

**Mirroring** is an important way to create rooms. That is, you start up 1 block, brush 1u, to floor, brush 1u, up 1, bush 2u with columns L and R, up 1 and brush 1u. In the center is a pedestal. You enter from the side and leave to the other side. That is, rooms might be constructed 'straight ahead' or 'left to right' with mirroring.

Thoughts

* Pit that leads down to water, right at the start of the dungeon. The whole rest of the dungeon is ascending to get out.

# !KeyLocks

Locks can include

* Door  
* Iron bar gate  
* Rising spear bars  
* Bowl(s)  
* Drawbridge  
* Rubble  
* Jammed, ruined door  
* Lectern (remove object or place object to activate)  
* Secret stone door

Keys can include

* An actual physical key  
* Lever  
* Pull tab  
* Oil, water or potions for bowls  
* Pickaxe (for rubble)  
* Hammer (for ruined door)

# !Puzzles

A puzzle shouldn't be too taxing. For example:

* N levers controlling G gates

 

# !Roofing

**\!RoofControls**

* Bend (flat, arched, bowls, peaked)  
* Lighting

# Shared Styles

**FloorStyle**

* Risers  
* ctFloorUneven \+ ctFloorVary (chance to vary by \-1 to \+1) from adjacents  
* ctBowl (depth is automatically from entry to floor)

**WallStyle**

* Flat  
* Shelves (1, 2 or 3 tall)  
* Balcony (above if taller than 8, at entrance level if deeper than 5, and below is deeper than 10; width proportional to room; can be 1,2 or 4 walls.)  
* RuggedCliff (1,2 or 4 walls)

**FillStyle**  
If in a hallway, and it is shallow, then it might also get a trench with max depth proportional to width.

* Fluid: Water, Brine, Lava, Acid  
* Gas: Air, Poison Gas, Combustible Methane

# !Painting

**PaintControls**

* from start of hall, or center of room  
* stone lintels over doors  
* borders around doors or windows  
* materials for floor wall roof  
* water stains fr above or where water used to be before draining

Various patterns of tiles, like a columnar design, decorative squares, some random mossiness and so on

# !Rendering

* Fog  
* Self-illumination above brightness x eg if max(r,g,b)\>192 r=g=b=1;  
* Faux glinting metallics using color as fake vectors

# !Seeds

Add a simple closet.

# !PostEffects

Most post effects are allowed to intersect with built areas, for example, a check for a vein may overlap 20% with built areas, hinting nicely to the player that there is ore to be found.

* Scattering: ore, water, oil, hollow (random positions in a cubic area)  
* Vein: ore, oil, hollow (never generates in air)  
* Pond: water, brine, oil, explosive gas, hollow  
* Stream: water, oil, hollow (when it finds air below it, it drops until floor)  
  * Has a slope, chance to waver, and knows if it is generally a sine wave  
  * Very vertical slope can be used for vertical drips from above.  
* Chasm  
* Crawl tunnels connecting room to room  
* Cavity: natural areas that just exist  
* Convert all wall to air, water, whatever up to a height

# !BlockTypes

* Unknown  
* Air  
* Floor (transforms to bridge if hollow below)  
* Wall  
* Stair  
* Door  
* Window  
* Fluid

# Features

Lets start by just building a decent room.

# Implementation Notes

* Scales  
  * Hall defaults to 4 wide, but can be 1 to 9 wide  
  * Room size: small 6x6, Medium room is 10x10, large 40x24  
  * Roofs 5, 10 or 15, or sometimes more.  
* Hall  
  * Before turning, raycast the entire distance and width first. For hall, it should be infinite. For rooms, the distance can be trimmed, but only to a certain point before denying the turn.  
  * Always puts a square down before turning  
  * Makes the air above it.  
* After a room or hall or stub is made, to keep the footprint trim, all walls that are surrounded by only wall or unknown should be pruned.  
* Every single location in the map gets it's tile, but it also gets flags, like: isEdge, isMiddle, isDoor.  
* Every segment also is given a zoneId, and every zone is remembered and gets more flags, like what it is filled with, how many stubs it has and their entries, etc.  
* Stubs \- when you shoot a ray, it always has a width and tells you when it runs into anything

## Worker Threads

The following things could be in worker threads:

* Put chunk vertex assembly in a worker thread.  
* Map creation  
* Chunk processing to create vertex lists  
* Light casting  
* Pathfinding

Sending data between the main and the workers is likely best accomplished using the Worker Transferable interface.

# Flogue Model Builder

It is like turtle graphics, but each time you "draw" a cube is made. But not quite a cube. Instead, prior commands have defined exactly how the shape is to be formed.

The turtle proceeds generally towards the "Front", meaning there are four "back" points and four "front" points, as follows:

btl (back top left)  
btr (back top right)  
Bbl (back bottom left)  
bbr (back bottom right)  
ftl  
ftr  
fbl  
fbr

If there is no other way of getting the shape you want, you can manipulate each of these discreetly, but generally you never do.

There are two important movement commands:  
Go n		\- means to move the front points forward, and connect them to the back points, making a six sided object.   
Jump		\- means to move forward, but NOT connect the points.

Dim		\- sets 1, 2 or three dimensions of the object in the x, y or z dimensions. The object is constructed first, and then this dimensionality is applied after the fact.

* The idea here is that, if you want to make the sword longer, just change the dim but not all the movements *within* the sword's construction.  
* It is a lot easier to relate the sword pieces to each other when you're using small numeric distances like 2 long pommel, 1 long guard and 8 long blade, than, for example 2/1.8 for the pommel, 1/1.8 for the guard and 8/1.8 for the blade.

**Commands**  
In general all commands impact both back and front unless otherwise clearly stated. The **sides** are always abbreviated L, R, T and B. Combinations are LR, TB and LRTB. When needs, the front is F and the back is P (for posterior).

Fat v w		make left/right v and front/back w; if w is omitted, all become v  
Tall v		add 1/2v to top and bottom  
Wide v		add 1/2v to left and right  
Diag v  w	makes the two diagonal dimensions v and w  
Spin a		spins around the forward axis *a* degrees  
Nod a		rotates the cursor a degrees toward the front  
Turn a		rotates the cursor a degrees toward the right		  
Pyramid b f	make a pyramid shape. b=dimension of back; f=front.  
Retreat n	walks back n units  
Advance n	walks forward n units  
Converge s	upon 'go', converges side(s) s ; same as Grow s 0  
Grow s v	upon 'go', grows side(s) s to distance from center v (front only)  
Juke n f t r	shifts the origin f to the front, t to the top, and r towards the right.

Hinge		makes a hinge point at the current origin

Material s m	the file name of the texture map to use on side(s) s of the object. If side  
is omitted then all size

\<symbol\>:	gives this cube within the model the name "symbol"

Sword  
Dim z 0.7m  
Handle: fat 1, go 3  
Guard: wide 3, go 1  
Blade: diag 0.5 2, spin 45, go 18

Mace  
Dim z 0.6  
Handle: fat 2, go 20  
Head: pyramid 1 2, go 2, pyramid 2 1, go 2

Axe, single blade  
Dim z 0.7  
Handle: material wood, fat 1, go 10  
Blade: material iron,  retreat 1.5, rotate 90, fat 1, grow bottom 2,   
Converge leftRight  
go 3

let c \= new Cuboid();  
c	.name('handle')  
	.material('wood,jpg')  
	.fat(1)  
	.go(10);  
c	.name('blade')  
	.material('iron.jpg')  
	.retreat(1.5)  
	.rotate(90)  
	.fat(1)  
	.grow('B',2)  
	.converge('LR')  
	.go(3);

Person  
Dim z 1.8  
Head: fat 3, go 3  
Body: fat 2 5, go 9  
LeftArm: juke Body 1 \-2.5 0.5, hinge, retreat 0.5, fat 1, go 5  
RightArm: juke Body 1 2.5 0.5, hinge, retreat 0.5, fat 1, go 5  
LeftLeg: juke Body 1 \-2 9, hinge, fat 1, go 5  
RightArm: juke Body 1 \-2 9, hinge, fat 1, go 5

