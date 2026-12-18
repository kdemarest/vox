# Mechanics: few components, many uses

*Opened 9 Dec 2026, a discussion with Ken. Nothing here is built or decided unless it says so. `design.md` records what's built; this file is for thinking ahead.*

## The aim

Ken, 9 Dec 2026: "a relatively small number of components with a high number of uses is a key goal ... do you see the theme? deepen mechanics we already have. more uses for salt, food, jump, crawl, crouch, shields, lateral movement, look, and so on."

So the test for any idea:
- **It deepens what exists.** It gives a verb or a thing we have a new use, or makes two of them work together.
- **A new component earns its place.** It needs at least three uses, and every use must be through verbs we already have. Otherwise it waits.
- **Every space asks for a verb.** Low room asks for a crawl, a high one for a climb, a gap for a jump or a climb along the wall. A ceiling asks you to look up. A shut way asks for a key, a tool or force.
- **Every creature has several answers,** each through a different verb. Each creature leans the player toward a different verb than the last one did.

## The kit so far

Ken likes these:
- salt;
- jumping;
- a physical dodge;
- a physical shield;
- pushing;
- ambient hazards;
- the spider and the ooze.

What each part does today, briefly:

- **The body.**
  - It leaps where you tap.
  - It climbs climbing stone and vines, up and along the wall. It can jump along a wall.
  - It crouches (1.3 m) and crawls (0.8 m), and it swims.
    - Under water means the eye below the water's drawn top (`World.fluidOver`), for the view, the breath and swimming alike. At the surface, swimming on while looking down less than 45° stays at the surface; steeper dives (Ken, 14 Dec 2026). Looking up at the surface swims along it, never out; a jump climbs out at an edge (n8).
    - A lit light carried with a flame (`Lights`, `flame`) goes out once one's eyes are under water, never wading (Ken, 14 Dec 2026, d6). It won't light there.
    - What stands in water with water beside it (the four ways) or over it is water-filled, for the view, breath, swimming, gas and fire, never the walk check (`World.fluidAt`, the wet layer). Ice wets nothing.
  - A knockdown or a hard fall forces a crawl and drops what's held.
- **The hands.**
  - A tap takes or leaps. A drag throws.
  - A long press (1 s, held still) lights or puts out anything that burns, wherever it is (Ken, 14 Dec 2026):
    - in the world, within 3 blocks: a lamp, a vent, burning oil, a light lying on the floor (nothing need be carried to light any of them: Ken, 14 Dec 2026, d2);
    - in the hand or the light slot: the light there (a light in another slot can't burn).
  - A tap on the hand turns Use mode on and off, a light in the hand too. A tap on the light slot takes its light to the hand.
  - In Use mode, a tap uses what's held:
    - the pickaxe digs out any plain block (stone gives a rock), in every area;
    - the wrench takes traps apart, jams portcullises, takes doors and lids off and shuts gas pipes;
    - the hammer builds;
    - bone meal and salt paint the floor;
    - a flask fills from naphtha, pitch or water.
- **Carried.**
  - Food, honey, wax and dead flesh.
  - Salt: it bars slugs and oozes, it blinds when thrown and it fizzes on them.
  - Rocks and spears to throw, and weapons.
  - A door or a chest lid, as a shield.
  - Lights (`Lights`): the lantern, and the oil lamps and candles taken off walls and floors. A tap in reach takes a lantern, a wall font's cup (an oil lamp, its bracket left) or the candles (three, their puddle left). Lying, each is drawn as its own 3D model; lit, it burns where it lies.
  - Flasks of naphtha, pitch and water.
  - Stalk planks.
- **The world.**
  - Fire, oil, sprays, marsh gas and its blasts.
  - Water and the river.
  - Doors, locked doors and keys, and portcullises.
  - The chasm and its vines.
  - Traps: gout plates, fireball shooters and wall spears.
  - Bees and hives.
- **The creatures.**
  - Rats: shy, drawn to food, they swim.
  - The cave spider: it perches and leaps.
  - The sewer ooze: it hangs on the ceiling, engulfs, carries things, climbs anything and is killed by salt.
  - The cave bear: it charges, smells food and honey from far off, and rages on fire.
  - The giant slug: killed by salt.
  - The giant bat: it flies, and is stunned anywhere.
  - Kobolds and goblins: they climb and work doors.
  - Skeletons: they guard bones and calm when you back off.
  - Ghouls: blind, they smell dead flesh and shut doors behind them.

## Ken's ideas (9 Dec 2026)

- **K1. The bear stands.** It rears up, then does massive knockback and knockdown.
- **K2. A rat, antagonized, goes and gets a swarm.** Ken: "which we have lovely options for: climb to escape, blow up a leak for AoE damage, back into a corner and use a big shield, maybe others."
- **K3. Locks and keys are shallow** right now.
- **K4. More jumpable chasms.** Gouts already make you jump, at least.
- **K5. More "climb horizontally"** to pass gaps in the floor.
- **K6. More uses for crawling,** which is mostly in caves now. Some ideas:
  - rat holes high in walls;
  - warrens, now and then leading to a hidden room;
  - a room behind a busted portcullis or a collapse that you otherwise can't pass.
- **K7. A portcullis with one block of room under it.** Either it's stuck there for good, or it only rises that high.

## Proposals, by what they deepen

Each idea lists the verbs it uses, and what it reuses. **Bold** marks where two of Ken's ideas meet.

### Crawl
1. **Warrens are the rats' own** (K2, K6). They're crawl tunnels a block high, entered by holes in walls, some of them high up (climb, then crawl). A swarm comes out of them, and a rare one leads to a hidden room. **One component serves K2 and K6:** where the swarm comes from is where you crawl.
2. **Crawl under the gas.** Gas fills a room from its ceiling down, so crawling keeps your head out of it. This works today (the `gas` box). Zones could leave a low gap on purpose, so you can cross a gas-filled hall by crawling.
3. **The stuck portcullis** (K7): crawl under it. Small creatures (rats, slugs, spiders) pass too, but tall ones and the bear don't. **The wrench already jams a portcullis,** so let it jam one at a block up. You then make your own crawl-only gate. It shuts out the bear, but not the swarm.
4. **A collapse:** rubble across a hall, with a crawl gap at its top. The pickaxe digs through slowly, or you crawl over in seconds.

### Crouch
5. **Crouch behind a shield,** and it covers all of you. Shield plus crouch plus a corner is Ken's answer to the swarm in K2: they can only come from the front.
6. **Crouch to be quiet.** Creatures that hear well (rats 1.5, bats 2.5) notice a crouching player at half the distance. You sneak past a warren's mouth.
7. **Crouch under what hangs at head height:** low beams, and spider webs strung across a hall.

### Jump
8. **More chasms you can leap** (K4): narrow cracks 2 to 3 blocks across, in halls and rooms, where a missed leap drops you into a climb back out. It costs time, not life.
9. **Gouts set the rhythm** (K4). A row of plates timed out of step makes a jumping lane.
10. **Drop onto a creature from above** to knock it down. It reuses the knockdown (K1) from the other side: a climb, then a leap onto an entity.

### Climb along the wall
11. **Ledges of climbing stone along a wall over a floor you can't cross** (K5): a pit, deep water, a gas zone, a slime floor or a gout lane.
12. **Climbing is the answer to the swarm and the bear** (K2): rats and bears don't climb, but oozes do, and so do kobolds and goblins. So which creatures can climb becomes something you play against.

### Shields
13. **Shields stop more:**
    - gouts, fireballs and sprays;
    - a gas blast's knockback;
    - the bear's charge, if you're braced (crouching) behind one.
14. **A door laid across a crack is a bridge** (Ken, d3: yes). You carry it, and it spans a crack a block wide (a door is two blocks long). No plank bridges (Ken: "no to plank bridges"): the door is shield, bridge and door, and nothing else bridges.
14b. **A door or chest lid leaned against a rat hole blocks it** (Ken, d3: "lean a door, or chest lid, against a rat hole via Use and click the floor of the hole"). Hold it, go to Use mode, and tap the hole's floor. Rats can't come out while it's there; take it up again with a tap.

### Lateral movement and dodge
15. **The bear's charge runs straight,** and it can't turn mid-charge. Step aside and it hits the wall, stunned (`lasts.stunned` exists). With a chasm or gas behind you, its knockback becomes your weapon.
16. **The spider's leap and the fireball** are dodged the same way, sideways, at the moment the creature tells you it's coming.

### Look
17. **Look up:**
    - the ooze on the ceiling (exists);
    - the spider perched;
    - a high rat hole;
    - the gas's front edge (the warp, being built).
18. **Clues to hidden rooms:**
    - a draft: wisps or dust drifting toward a crack;
    - light leaking through a seam;
    - a rat vanishing into a wall.

### Salt
19. **A ring of salt is a safe camp** against slugs and oozes. It works today, but nothing makes you need it yet.
20. **Salt is a scarcity** (Core Canon: stalk, oil, salt). Towns trade for it.
21. **Salt an ooze that carries the key** (K3, below).

### Food
22. **Food is bait.**
    - Throw food to pull the swarm away from you, or into a gas room, then light it.
    - Honey draws the bear across a gout plate, or into a stuck portcullis's gap where it can't follow.
23. **Feeding a beast calms it.** A rat that's fed doesn't go for the swarm.
24. ~~Food spoils~~ (Ken, d5: no).

### Locks and keys (K3)
25. **The key moves.**
    - It's carried by an ooze (oozes already carry tools and gold): kill it, or salt it.
    - Or it's in a nest at the end of a warren.
    - Or it's at the bottom of the canyon, in the gas zone.
26. **Ways past without the key:**
    - pry with the crowbar, which makes noise;
    - jam the portcullis with the wrench;
    - burn a wooden door, which costs oil and draws attention;
    - knock it down (doors have 5 hp).
27. **A lever on the far side of bars:** hit it with a thrown rock. Throwing gets a precise use.
28. **A key you can see through a portcullis:** knock it within reach with a spear through the bars, or send a rat after it with food.

### Gas, fire and throwing together
29. **A thrown lit lantern shatters and burns where it lands** (Ken, d4: "yes, two blocks long"). Its oil spills and burns two blocks long, along the way it was thrown, and the lantern is lost. Thrown things already break, and planks do. You set off a gas room from a safe distance. That's Ken's "blow up a leak for AoE damage" in K2, with nothing new added.
30. **Gas blows open a cracked wall** (blasts already break what they're forceful enough to). It's a door to a hidden room that you make yourself.

### The creatures, each leaning on different verbs

| creature | its threat | answers (the verbs) |
|---|---|---|
| bear (K1) | stands, then knocks you back and down; charges | dodge sideways, braced shield, climb, honey bait, fire |
| rat swarm (K2) | many small biters from a warren | climb, gas blast, corner and shield, food bait, plug the hole with a rock (Plugs exist) |
| spider | perches above, leaps | look up, dodge, shield up, burn its web |
| ooze | drops from the ceiling, engulfs, carries things | look up, salt, jump over it (it's slow), fire |
| slug | slow, persistent | salt, outpace it |
| bat | flies, hears keenly | crouch to be quiet, light |
| skeleton | guards bones | back off (they calm), crawl past their sight |
| ghoul | blind, smells flesh | bait it with dead flesh, shut doors on it (it shuts them itself) |

## Decided (Ken, 9 Dec 2026)

- **d1. The bear's knockdown drops what you hold:** yes.
- **d2. Only a rat near a warren fetches a swarm:** yes. The warren is the tell.
- **d3. A door laid across a crack is a bridge:** yes. Plank bridges: no. A door or chest lid leaned against a rat hole blocks it: Use mode, tap the hole's floor.
- **d4. A thrown lit lantern shatters and burns:** yes, two blocks long.
- **d5. Food spoils:** no.

## Spaces that ask for verbs

What the generator would lay, each asking for a verb. Each one sits where the verb has more than one answer.

| space | asks for | other ways past | where |
|---|---|---|---|
| a crack a block or two across (K4) | a leap | a door laid across it; climb down and out | halls and rooms of any theme; a chasm's narrow end |
| a ledge run along a wall (K5) | climb along | a leap, if the gap's short enough; none, if it's long | over pits, deep water, gas zones, gout lanes |
| a warren (K6) | crawl | none: it's the warren's | in walls, some holes high up; caves, sewers, mines |
| a stuck portcullis (K7) | crawl | the wrench lifts it no further; a key or lever opens it fully | any theme with portcullises |
| a collapse (K6) | crawl over its top | dig through with the pickaxe, slowly | mines, caves |
| a gas zone | crawl under it, or climb over it | put out what burns, cross in the gas; or set it off from afar | sewer, cave and cistern halls; every chasm |
| a low beam, a web | crouch | burn the web | mines (beams), caves (webs) |
| a hole high in a wall | look up, then climb | throw a rock in to hear what's there | rooms near warrens |
| a gout lane (K4) | leap, in rhythm | the wrench disarms each plate; a shield takes a gout | trapped halls |

Rules for laying them:
- **Each dungeon has several, of different kinds,** so one verb never carries a whole dungeon.
- **The main path never needs a verb you can fail forever.** A missed leap means a climb back out, not death. A warren's hidden room is a reward, off the path.
- **Their places are filed once, at generation,** like the chasm's and the gas zones'. No sweeps at play.

## The rat swarm, worked out (K2, d2)

- **A warren is a rat's home.** Rats near one are its rats. A rat with no warren near stays shy, as now.
- **Antagonized** (struck, or cornered, or its food taken), a warren's rat runs for the nearest hole. It squeaks as it goes. A few seconds after it vanishes, the swarm pours out of the holes: every hole of that warren.
- **The tell:** a rat running *away* from you, toward a wall. Look for the hole it's making for.
- **Heading it off:** kill the rat before it reaches the hole, or block the hole first (a door or chest lid leaned against it, d3; a rock plug, as for trap nozzles). A blocked hole lets nothing out, and the swarm comes from the others.
- **Answers once it's out:**
  - climb: rats don't;
  - a gas room: lead it in, then throw a lit lantern (d4) or step out and light a leak;
  - a corner, crouched behind a shield: only the front is open;
  - food thrown away from you: the swarm goes for it a while;
  - fire on the floor between you: they bolt from fire;
  - water: no use, they swim.
- **The swarm goes home** after a while away from you, or when its rat is dead and nothing angers it.

## The bear, worked out (K1, d1)

- **It rears up** before its big blow: it stands, roars, a second's tell. Look at it and you see it coming.
- **The blow:** a huge knockback, several blocks, and a knockdown (forced to crawl, and you drop what you hold, d1).
- **Its charge runs straight,** and it can't turn mid-charge. Step aside and it hits what's behind you: a wall stuns it. A ledge or chasm edge behind you is a trap for it, or for you.
- **Answers:**
  - dodge sideways at the rear-up, or the charge;
  - a braced shield (crouched behind a door or chest lid) halves the knockback, and you keep your feet;
  - climb: bears don't;
  - honey, thrown, draws it off;
  - fire makes it rage, not flee: a poor answer, on purpose.
- **Where:** caves and mines, near hives (it likes honey).

## Shields, worked out

The door and the chest lid now have four uses: a shield held, a shield braced (crouched), a bridge laid across a crack, and a block leaned against a rat hole.
- **Held:** stops thrown things, sprays, gouts and fireballs from the front.
- **Braced** (crouched behind it): covers all of you from the front; takes a charge or a blast's knockback at half.
- **Laid** (Use mode, tap the floor across a crack): a bridge, until taken up.
- **Leaned** (Use mode, tap a rat hole's floor): the hole is shut, until taken up.
- Only one is carried at a time, in the hand (bulky). Choosing where it goes is the play.

## Scenarios: several verbs at once

How the pieces meet, as a player would meet them.

1. **The sewer warren.** A rat by a hole in the wall; you want the chest behind it. You throw food away from the hole, and the rat goes for it. You lean the chest lid you carry against the hole, and take the chest. Or you strike the rat, it bolts for a second hole you missed, and the swarm comes. You climb the hall's ledge run and wait them out, or lead them into the gas zone two halls back and throw your lantern.
2. **The bear at the chasm.** The bear stands between you and the vines. It rears; you step aside, and its charge carries it to the edge. Or you climb along the chasm's lining past it, where it can't follow.
3. **The key in the ooze.** The key isn't on its plinth: an ooze took it and hangs on a ceiling somewhere near. You look up in each room until you see its glint. You salt it, and it drops the key.
4. **The jammed gate.** A portcullis stuck a block up. You crawl under; the bear behind you can't. A rat can, so you're not safe from the swarm.
5. **The gas hall.** A seep fills a hall with gas, its lights glow sticks. You crawl under the gas, or climb the ledge over it. Set a rat alight behind you, and it bolts after you into the gas.

## From the Flogue sources (read 9 Dec 2026)

Ken: "review our flogue sources that we already downloaded. what ideas in there dovetail with what we already have?" Three readers went through the downloads of 5 Dec (`gdd.txt`, the Flogue GDD; `story.txt`, Flogue - Story; `issues.txt`, the Feature And Issue List; `minetest.txt`, the Minetest notes and Flogue2 design; `cave.txt`, CaveCraft). Each idea below gives something we have a new use. The quote is the source's; grep it to find it there. F-numbers are for discussion.

### Gas, smoke, oil and fire
- **F1. Smoke is a second gas.** Burning pitch or vines makes smoke that fills a room from the ceiling down, as gas does: it hides what's behind it and chokes you, so you crawl under it. It reuses the gas volumes whole. "This makes smoke that is hard to see through ... the smoke makes your max HP half" (issues, "Plants that light on fire"); "Smokey tunnels from oil fires exist" (story, Dwarves).
- **F2. Oil makes the floor slip.** A creature running over a naphtha or pitch pool, or a thrown flask's splash, can fall: the knockdown we have. Pitch slows what wades in it. A pitch flask thrown before the bear's charge. "Oily Floor - chance to slip and fall, becoming isOilCovered" (gdd, Hazardous Decor); "Hindrances ... brambles, tar, mud" (gdd, Tactical Decor).
- **F3. The held lantern is fragile.** Knocked down, or struck hard, while holding it lit, it shatters and burns on you (d4's fire), so in a fight it belongs in the light slot. A set piece: spilled oil, a lantern standing beside it, set off by a thrown rock. "Getting struck while wearing or holding has 20% chance to break it ... Bash ... it shatters" (gdd, isFragile); "Oily Floor - An oil spill on the floor. A fragile lantern sits nearby" (gdd, Condition Traps).
- **F4. Dig into a pocket.** Rock can hide gas, oil or water; the pickaxe breaks in, on purpose or not: gas floods out onto what's below, a pool drains. A tell gives it away to one who looks. "Gas Pocket - When you dig into one of these it explodes. It looks like regular rock, but there are ways to discern the difference" (gdd, Hazardous Decor); "checks for water, oil, and gas pockets that might get mined into" (story, Water Listener).
- **F5. The pickaxe sparks.** Digging in marsh gas can set it off. "Ceramic Picks to avoid explosive sparks" (gdd, Mining).
- **F6. A blast crumbles rock.** Gas set off beside a wall leaves it quick to dig. "turns all stone-like types to quickly-shovelable gravel" (minetest, Explosives).
- **F7. Burn the vine behind you,** so kobolds and goblins can't climb after. "Plant you can't pass. Have to chop it once, or cut/burn it twice" (issues, Plants).

### Shields, doors and leaning (d3)
- **F8. Lean it over a trap or a vent.** The door or lid leaned before a fireball shooter or wall spears blocks them; laid over a vent, it stops the spray. "pushing a boulder in front of a dart shooter" (gdd, Traps); "Fumarole ... Cover with a boulder to stop it" (gdd, Hazardous Decor).
- **F9. Shields wear.** A thrown spear sticks in the door, halving it till you pull it out (and then you have a spear); the bear's blow knocks it from your hands; fire chars a wooden one. "a thrown weapon might get caught up in a shield ... Or a powerful bash might lose your shield" (gdd, Shield).
- **F10. Slam a door on a small flier** (the bat, a rat, a spider): stunned. Push a crate into a creature's legs: down. "I slammed the door on that small flying enemy, stunning it" (gdd, Maneuvering).
- **F11. A spear braces a door shut** against those with hands (kobolds, goblins, ghouls), and braced, meets a charge. "you can brace the door with an object you have for example a spear" (gdd, Terrain > Door).

### Throwing, noise and light
- **F12. A thrown rock trips a trap** as a creature crosses it, from where you stand clear. "you can toss things onto the plate" (gdd, Barred Gate); "Pushables are handy for triggering traps without endangering yourself" (gdd).
- **F13. Decoys.** Creatures that hunt by hearing go where a thrown thing lands; stand still and they lose you. "if you don't move, it forgets about you, or if you throw something it remembers where the thing landed" (issues, senseMovement).
- **F14. Noise by how you move.** Walking is heard, sprinting further, crouching or crawling barely; digging and hammering carry far. Bones and broken glass crunch underfoot unless you crouch. A river hides your noise. "Action.Sneak ... 1m noise; standing still while sneaking is hiding" (minetest); "Crunchy Bones ... Stepping upon them causes a crunch" (gdd, Movement Traps); "any isNoisy here is swallowed up" (gdd, Waterfall).
- **F15. Lights out beats eyes.** Put out a room's lights, by hand or with a thrown rock, and what hunts by sight is blind; wall spears too. "Disable light sources with ranged or manual" (gdd, Sneak); "They use senseSight so ... making the area totally dark" (gdd, Spear Wall).
- **F16. The rock you see coming.** A goblin lifts a rock and aims at where you stand; you step aside, and lure what's chasing you onto the spot. "lifts rock above head and targets your current location ... lure enemies to follow onto the space where you were" (issues, Hobgoblin).

### Food, salt and wax
- **F17. Knocked down, the beast eats your food first.** Food carried is insurance against the bear (d1). "they always eat your carried food first, so keep some meat around" (gdd, Eaten).
- **F18. A body as bait** draws a beast onto a trap. "you throw the goblin body. This lures the yeti, the fire trap works" (minetest, Yeti Encounter).
- **F19. Salt carried wards.** Slugs and oozes keep off one holding salt, till one attacks; a salt line across a doorway stops an ooze seeping under its door. "Avoidance will check what you are carrying" (gdd, Factions); "mayOoze - used for Oozes and others seeping under doors" (gdd, Pathfinding).
- **F20. Wax plugs your ears** against a blast's ringing; rubbed on, it resists an ooze's acid till heat melts it. "the Mayor says they figured out that wax helps" (story, Sleepless Insanity); "Rubbing wax on yourself and weapons makes them resistant to acid ... Heat melts it off" (story, Ants).

### Moving
- **F21. A running leap goes a block further,** so some cracks are crossed only at a run. "If you have moved at least 3 squares in a straight line ... +1 square" (gdd, Jump).
- **F22. Hang from an edge,** out of the bear's or the swarm's reach. "Crouch and walk to edge. While pushing towards edge hit space to hang" (gdd, MOVEMENT).
- **F23. A squeeze that won't take what you carry:** leave the door or the war hammer, or don't pass; a spear jabs through. "Crack - Medium creatures must shed all gear" (gdd, Movement Decor).
- **F24. A floor that holds only the light:** rats cross, the bear breaks through and falls. "'thin' lava that only small things can walk upon" (minetest, Lava); "Block.IceThin ... fall through it if Medium or larger" (minetest).
- **F25. Carve handholds with the pickaxe.** "Use a pick to carve your own handholds in walls or ceiling. Perfect!" (minetest, Handhold Redo).

### Hiding places, traps and keys
- **F26. Hiding places, each opened by a verb:** dug up, melted, climbed to, heaved out, behind, under, on high. "buried treasure (dig) - iced over nook (pick or fire) - high ledge (climb) - in hole under rock (heave)" (minetest, Search); "a barrel might be wax sealed so melt/smash, a jar smash, a sack cut, coffin pry" (minetest).
- **F27. A disarmed trap goes in your pack** and is set again where you choose. "Action.SetTrap" and "Action.GetTrap" (minetest).
- **F28. A trap that brings the roof down** makes a collapse (K6); the wrench disarms it. "Their traps often use pressure and weight to make rock collapses" (story, Trap Maker).
- **F29. Bash a locked chest** open with a club or war hammer; what's breakable inside breaks, and a naphtha flask spills (K3). "Second bash breaks potions. Fourth bash you open it" (issues, Chests locked).
- **F30. Goblin drums knock you down** on a beat: you move between beats, or break the drum. "every fourth round enemies fall prone with an earth-shaking boom" (story, Goblins).

### Need new systems (later, if ever)
Capture instead of death; taming by feeding; rope; tracks in salt or bone meal; hiding in chests; the Squall blowing out flames (canon, but a system of its own); bear cubs; burrowers; resting; cold.

### Where the sources disagree with vox
- **Oozes and water:** the story's oozes are hurt by water and shun light; vox's is a sewer ooze.
- **Animals flee open flame** in all three; vox's bear rages. Fire is a poor answer to the bear on purpose.
- **Gas seeps under doors** in the GDD; in vox a shut door holds it.
- **Lamp fuel:** the GDD calls fuel "Too boring to bother managing"; the Minetest notes refill a lamp in oil. vox has no fuel, which agrees with the GDD.
- **Plank and rope bridges, food spoiling:** ruled out (d3, d5).
- **Turn-based timings** ("rounds") need retiming in game time.

## Decided on the Flogue ideas (Ken, 9 Dec 2026)

- **F1. Vines yes; smoke needs refinement.**
  - **Vines:** plant vines block a way, drawn as crossed textures (as Minecraft draws plants). You clear them with a machete, or with a gas blast. A machete is a new tool.
  - **Smoke:** "interesting". Perhaps one of the gas types makes it, or we add sulphurous fumaroles. Sulphur gas makes you hold your breath. Smoke does too, but crawling gets you below it. Burning pitch may be smoky by nature.
- **F2. Oil makes the floor slip: yes.**
  - Legs resist slipping: creatures with 2, 4 or 8 legs. (To settle: does each leg count resist more than the last?)
  - **Jumping into a creature that stands on oil** slides it back double the distance, whatever its legs.
  - **Rushing with a shield** bumps a creature back even without oil: a small one 4 blocks, a medium one 3, a large one 2. On oil, each slides 2 blocks further.
- **F3. Big hits shatter the lantern however it's held,** in the hand or the light slot. Two things count as big:
  - a fall hard enough to make you crawl;
  - a knockback of 3 or more blocks, the bear's, even if a wall stops you after one block or none.
- **F8. Leaning the door or lid:**
  - Before a fireball shooter: yes. Over a gout: yes.
  - Wall spears go right through it and destroy the door or lid.
  - **A held object has hp.** Five bear strikes and the door is gone. Ordinary strikes, a goblin's, about 20.
- **F12 and F13. A thrown rock trips a trap: yes.** The bear sets a gout plate off by itself anyway. The rock matters when a goblin deliberately steps round a trigger, or a beast happens to miss it.
- **F14. Noise by how you move: yes, with a noise meter.** It shouldn't be too realistic:
  - a blue bar, filling left to right, shows the ambient noise;
  - inside it, cyan shows your own noise;
  - your noise above the ambient shows yellow, then red once it carries about 8 blocks.
  - Bone meal and salt crunch underfoot.
- **F17. Knocked down, the beast eats your food first: yes** ("interesting"). Creatures bigger than a rat eat a unit of food faster: a medium one in a minute, a large one (the bear) in 30 seconds.
- **F20. Wax, simplified for now.** Ears, eyes and mouth would want a body UI one day; not yet. For now, with wax in hand, a tap in Use mode plugs your ears, and a status indicator shows "ears plugged with wax". (The acid-resisting coat waits.)
- **Taps in the pack mean Use.** A tap on a thing in the pack uses it, always; only a swipe right, or a drag, puts it in the hand.
- **F21. A running leap goes a block further: yes.** So a sprint indicator is needed, just above the reticle.
- **A sneak indicator, as Skyrim's.** Crouched, it behaves as Skyrim's does, with similar timeouts (an eye that opens as something notices you).
- **F26. Hiding places, by the pickaxe.**
  - **Treasure buried in rock, dirt or sand** shows a big X on its spot, for now. Dig it, and the treasure appears. Such spots can be in walls too, treated the same.
  - **Gold ore** is the exception: dug, it gives a gold piece and the block vanishes.
  - **Climbed to:** on certain very high walls, a single block is missing just below the ceiling, with treasure in it.
  - **Wax seals:** no.
- **Tools must be trivial,** not a festival of swapping tools. Ken asked for the list of tools there are now, to respond to (below, "Tools now").
- **Spears stick in shields: yes** (F9). Better than destroying the shield.
  - **Goblins throw spears.**
  - **A dart trap:** triggered as the wall spear trap is, from the floor, but its darts shoot down from the hall's ceiling. Holding a shield and looking up catches them: very generous, any look more than 45 degrees up, and every ceiling dart stops, at a random spot in the shield.
  - **A hit on the shield turns you a little to the left,** forcibly, so keeping your guard takes a bit more skill.
- **F10. Slamming doors: no.** But closing a door standing makes noise; crouched or crawling, you close it over three seconds, silently.
- **F11. A spear braces a door.** Spear in hand, Use mode, tap the door within 2.5 m. Tap the spear again to take it away.
  - **Braced shut:** the spear runs at 45 degrees from the floor to the shut door.
  - **Braced open:** the spear lies level, from the wall beside the open door to the door itself.
- **F4. Digging into pockets: yes,** though digging that removes blocks and flowing water don't exist yet. So:
  - **Liquids get eight levels** and rebalance over time.
  - **Water flowing over an edge** (at level 2 or more) always becomes the waterfall block: turnable, clinging to the wall, filling about a quarter of its block.
  - **The pickaxe opens things up:** three strikes in Use mode remove any basic block. Only the block being dug remembers its strikes, so you can't strike a block twice, walk away, and come back to finish it with one.
  - **Pockets of oil, water and gas,** 2x2 to 3x3, in the rock of levels.
- **F22. Hanging from an edge:** ignore.
- **F23. Squeezes take your shield: yes.** Three shields, by size:
  - **the door** (large): left behind at any passage one block high;
  - **the chest lid** (medium): left behind at any 1x1 passage too;
  - **the barrel lid** (small, new): noticeably less to cover you, but it goes anywhere.
- **F24. Thin floors: stalk slabs at the chasm.** There are none now (the chasm's Method B lays no bridges). Make some: stalk slabs along the chasm's edges, and some that cross the chasm where it splits a volume (a room).
- **F27 (carry and reset a trap):** later. **F29 (bash a locked chest):** no. **F30 (goblin drums):** later.
- **Where the sources disagree with vox:** ignore those.
- **Rope needs a use** (below, "Rope").
- **d6. Crouching with a shield braces it:** yes; braced, it reduces knockback.
- **d7. A warren's hidden room:** once in every dungeon.
- **d8. Webs: yes, and they block a hall fully.** Burn them away with fire, or remove them a block at a time with any weapon.
- **Waterfalls** (for F14's river and falling water): they must look good, not like a stack of Minecraft water blocks. They can be built from a stack of "falling water" blocks.

## Tools now (9 Dec 2026)

What one holds and uses (Use mode, `Uses` in `js/play.js`), what else is carried, and the story's lock-and-key tools:

| tool | what it does now |
|---|---|
| hand (empty) | punches (1); lighting and putting out are a long press now, for anything (14 Dec 2026) |
| any light (lantern, oil lamp, candle) | lit, lights a lamp, a vent or oil; out, catches light from a fire or a lit lamp; lights the way (light slot) |
| pickaxe | digs out dirt, stone (a rock), brick, salt and ore, in any area; opens a rockfall or collapsed tunnel (story) |
| wrench | takes a trap apart; jams or frees a portcullis; takes a door off its hinges, a chest's lid off, a gas lamp off its pipe; shuts or opens a gas pipe |
| hammer | builds on a floor from stalk planks |
| empty flask | takes up naphtha, pitch or water, then is thrown |
| salt | burns a slug or ooze; thrown, blinds; draws on the floor |
| bone meal | grows moss, slime or algae; draws on the floor |
| club, war hammer | weapons (1.2, 1.5) |
| rock, spear | thrown (rocks also plug a trap's nozzle) |
| door, chest lid | shields, held in the hand (bulky) |
| crowbar | the story's key to a rusted hatch or boarded drift |
| rope | the story's key to a narrow squeeze |
| gate wheel, drain lever, iron key | the story's keys to a sluice gate, a flooded passage, a locked door or grate |
| torch | the story's key to a web-choked passage (torches are otherwise gone: oil lights) |

Coming from the decisions above: a machete (vines, F1); wax (plug your ears, F20).

## Rope

**What the sources say:**
- **vox now:** the rope is only a story key, to the "narrow squeeze" lock (`js/story.js`); the magic sun's hoist works by a rope (`js/sun.js`).
- **The GDD:**
  - "Magic Rope - You can throw it across a pit for whatever distance the rope is, and it will stay. You can then 'walk' across it (really clasping it). It fills your hands, and no attack or item use is possible while doing this."
  - "You can tether a creature to a binding location. Rope binding locations should probably be placed all over as decor."
  - A pit is defeated "by flying, having a long jump, or using magic rope"; "tie up the bat. It only stays tied for 50 rounds"; ropes as "Restrictors ... that make attacking impossible"; rope in the "Adventure Kit - hammer, water vials, rope, light source".
- **The issue list:** "When you toss rope somewhere moving across it actually only moves you 1 square every 3 turns, also it forces your hands to always be empty ... things can attack you while you're on the rope ... But you can cross a pit."
- **The Minetest notes:** rope bridges; "Rope boxes can be placed which lower rope 50m+. Useful!"
- **The story:** goblins make rope from the Ormur's intestines; the Mundril word "zhig - rope, noose, bonds".

**Decided (Ken, 9 Dec 2026): the rope is a vine you carry.**
- **Getting it:** a machete on a vine collects rope, a unit at a time. It piles to 50.
- **Down an edge:** Use mode, tap a floor's edge. A spike appears in the rock there, out of nowhere, so one can see where the rope hangs from. The rope hangs to the floor below; one climbs it as one climbs vines, up and down. Tap its top to take it up.
- **Across a gap:** Use mode, tap an anchor across the gap; the rope spans it, and one crosses hand over hand, hands full, open to attack. On a span there's no climbing up or down, but a tap to leap anywhere still works.
- **Anchors:** any wall sconce (a wall light); for now any container or furniture; a door; and a spear thrown into a distant wall.
- **Tethering an entity** (Ken: "I'd like to try this"): Use mode, rope to an anchor, then tap any entity. A visible rope runs between them, and the entity can go no further from the anchor than the rope's length.
- **Destroying either anchor** (a door broken, a crate smashed) drops the rope as vine items, and the rope is gone.

## The loop: the first quest (Ken, 9 Dec 2026)

Ken: "to get the full game loop going, we need a quest giver, in a town, who says 'Fetch n of item x' and then points you at a dungeon. if you talk to him again, he says Do you have n of x? you can say yes or no. if yes he takes them and gives 10 gold. that means we need a pointer to the quest area, and the quest area has to put the objective in the area."

**What exists:**
- A town's gates, round its main plaza, each lead to a dungeon of a theme; a gate's dungeon has a seed fixed by the town's seed and the theme (`gateSeed`, `js/areas.js`), and is made the first time one goes through. So "that dungeon" is already a stable thing to point at: the town and the gate's theme.
- Things one carries and counts (`Play.carriedCount`), and gold.
- Townsfolk are only data now: the town rolls 20 residents in households (`js/town.js`), and the folk kinds exist (man, elf, dwarf: `js/entities.js`, harmless when struck), but none are placed walking in a town. The giver would be the first.
- No talk yet: no speech panel, no choices.
- community's `Quests.md` holds the rich quest design (leads, hooks, an author model). This fetch quest is the floor under it: the loop working end to end, the plainest quest type, before any of that.

**What it needs:**
1. **The giver:** one person in each town, standing at a fixed place, marked so one knows to talk to them.
2. **Talk:** a tap on the giver opens a speech panel: a line, and the choices as buttons (Yes, No).
3. **The quest:** { giver, thing, count, the gate's theme, reward 10 gold, state }, kept with the saved game.
4. **The pointer:** the giver names the gate ("through the cistern gate"); while in town, an arrow points to that gate.
5. **The objective:** when the quest's dungeon is made, it lays n of the thing in it, in places one can reach (the walk check's places: off the main path, rooms one walks to and back from). A dungeon already made when the quest is given lays them on the next entry, since areas are kept.
6. **Turning in:** "Do you have n of x?" Yes: if one carries n, he takes them and gives 10 gold; else he says so. No: he waits.

**Decided (Ken, 9 Dec 2026):**
- **d10. The thing:** either a golden beast (one), or a count of a commodity (honey, wax, salt, food and the like).
- **d11. The giver:** literally anyone in town. No mark overhead.
- **d12. The pointer:** a compass, left of the hand slot. Pointing up means straight ahead (it turns with one's view).
- Build with care not to touch Vox's work in progress (below).

**What building it touches,** so it keeps clear of Vox's rewrite (Vox, 9 Dec: `js/carve.js`, `js/box.js`, `js/areas.js`, `index.html`, `tools/samehash.js`, and its new `js/compose.js`, `js/finish.js`, `js/organizers.js`, `tools/gensame.js`):
- **Clear of it:** the quest's state and save (`js/play.js`), the speech panel and its Yes/No (a new `js/talk.js`, `style/main.css`), the compass (`js/play.js` beside the hand slot), the turn-in (`Play.carriedCount`, gold).
- **Needs Vox's files:** a new script tag (`index.html`); townsfolk placed walking in a town (the town's entities are made with the area: `js/areas.js`, `js/town.js`); laying the objective as a dungeon is made (`js/areas.js`, the carving). These wait for M1, or go through Vox.

Coordination: the objective's laying is in area generation, which Vox is rewriting now (`js/areas.js`, `js/carve.js`); it waits for that, or goes in through Vox.

## Flogue's legacies (9 Dec 2026)

Everything vox has, or has decided to have, from Flogue: Ken's and Will's earlier game, which vox began as a fork of.

### Built
- **vox itself began as a fork of Flogue.** Its files were removed on 3 Dec 2026; `../flogue` stays for reference (design.md).
- **The dungeon's design** comes from the "Flogue Area Maker" (`archy.md`): a single main path with offshoots and stubs, built in layers from story to blocks; path recipes in the turtle style of its Model Builder.
- **Areas made lazily:** the far side of a gate is made when first reached, as Flogue's `Area` (`js/areas.js`; design.md, "Areas, after Flogue"). Flogue's Places were studied for reference (design.md, "Places, after Flogue").
- **Entities:** each kind's senses (sight in light and dark, hearing, smell) after Flogue's `dataMonsters.js` (`Senses`, `js/entities.js`); the kinds drawn over time from Flogue's list, kept whole in `reference/dataMonsters.flogue.js`; one carrying a light is seen from further, half its reach (`LightSeen`).
- **The town's magic sun,** hoisted each dawn (Ken, t37: "the antique flogue design calls for a sort of magic sun thing"; `js/sun.js`).
- **A town of about 20 people and 3 visiting traders** (Flogue's community design).

### The world (guidance/Core Canon.md, from the Flogue Story, GDD and Changes)
- **The cataclysm,** the Spearing of the Sun: Balgur spears Solarus, the surface freezes and scalds, refugees flee below; a generation ago.
- **The gods:** Solarus, Ilargia, Balgur, Jerdh; the Incarnations; Morrella; the Twelve (a statue of one stands in towns).
- **The ages, the lineages** (the Children: Sun, Earth, Moon), **the peoples** (man, elf, dwarf in vox's towns), and what every culture keeps.
- **Mana makes caves.**
- **The winds,** Balgur's breath: the Zephyr at dawn, the Squall at night.
- **The scarcities:** stalk (wood), oil and salt. Salt as the dwarves' money.
- **The layers of place.**
- **The world's name, Delkus,** shares a root with the Story's first day, "Delk".

### Decided today, from the Flogue sources (above)
- **Vines across halls,** cleared by a machete or a blast; **smoke,** to refine (F1).
- **Oil makes the floor slip;** shield rushes and jumps knock creatures back (F2).
- **Big hits shatter the lantern** (F3).
- **Pockets of gas, oil and water in the rock; the pickaxe removes any block in three strikes; liquids in eight levels; waterfalls** (F4).
- **Leaning the door or lid** before fireball shooters and over gouts; spears go through (F8).
- **Spears stick in shields; a shield hit turns you; goblins throw spears; the ceiling dart trap** (F9, and the GDD's dart shooter).
- **Closing a door quietly** crouched or crawling (F10, in place of slamming).
- **A spear braces a door,** shut or open (F11).
- **A thrown rock trips a trap; decoys** (F12, F13).
- **Noise by how you move, and the noise meter; bone meal and salt crunch** (F14).
- **The beast eats your food first,** faster the bigger it is (F17).
- **Wax plugs your ears** (F20).
- **The running leap,** with a sprint indicator (F21).
- **Squeezes take your shield;** three shields: door, chest lid, barrel lid (F23).
- **Stalk slabs at the chasm,** along its edges and across it where it splits a room (F24).
- **Treasure dug from rock, dirt and sand** under a big X; gold ore; treasure in a high wall's niche (F26).
- **Rope,** the GDD's "magic rope": hung down an edge, spanned across a gap, and tethering an entity.
- **The bear's charge into a wall** has the GDD behind it ("Dodging a charge and letting them hit the wall, or enter a pit").

### Later, or not at all
- **Later:** carrying and resetting a trap (F27); goblin drums (F30).
- **Ignored:** hanging from an edge (F22).
- **No:** slamming doors (F10), bashing a locked chest (F29), wax seals (F26), plank and rope bridges (d3), food spoiling (d5).
- **Need new systems, parked:** capture instead of death; taming by feeding; tracks; hiding in chests; the Squall blowing out flames; bear cubs; burrowers; resting; cold.
- **Where the sources disagree with vox:** ignored (Ken).

## Not doing

- **Plank bridges** (Ken, d3).
- **Food spoiling** (Ken, d5).

## Open questions

- **d6. The braced shield:** is crouching behind a shield enough to brace, or is it its own act (a tap on the shield in Use mode)? I'd say crouching is enough: fewer controls.
- **d7. A warren's hidden room:** about one dungeon in five? I'd say one in five, so finding one feels lucky.
- **d8. Webs:** spiders spin webs across halls at head height (crouch under, or burn them, slow if you walk into one)? That's a new component with three uses (crouch, fire, a spider's tell), so it qualifies. I'd say yes, in caves.
- **d9. Which Flogue ideas go in?** I'd take F1 (smoke), F2 (oil slips), F3 (fragile held lantern), F8 (lean over traps and vents), F12 and F13 (throws trip traps, decoys), F14 (noise by gait), F17 (the bear eats your food), F20 (wax), F21 (running leap) and F26 (hiding places by verb): each reuses what we have, and most join two things. The rest wait.
