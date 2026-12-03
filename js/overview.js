Module.add('overview',function() {

	// The game's menu (☰, top left), and its Overview (Ken, 29 Nov 2026): the whole dungeon seen
	// from above with every room and hall cut in half (js/carve.js, cutAway), so one can see what
	// it looks like. Drag to move, pinch or the wheel to zoom, twist to turn. Its only button is
	// Back (Ken, 2 Dec 2026: "all those buttons on the overview, except Back, I never use"): the
	// buttons to turn, tilt, zoom and show levels went, and the dropdown of dungeons moved to the
	// top of the menu's first page, the pack (looksElement).
	// The cut-away world is built the first time it's opened, and kept; the game's world keeps its
	// chunks meanwhile (Renderer.setWorld), so going back is instant.

	let PanEven = 30;	// blocks away, closer than which a drag pans further than the finger (pan)
	let Bright = 11;	// the overview's least light level (0..15), so dark halls still show from above

	// Dungeons to look at, in the dropdown at the top of the menu's first page, the pack (Ken, 1 Dec
	// 2026; moved there from the overview's top, Ken, 2 Dec 2026: "move the drop-down to pick
	// dungeons to the top of the pack menu, for ease of use"): a label and the page's query; picking
	// one loads it, opening in the overview (index.html, view=overview). Every dungeon is the blu's
	// since 3 Dec 2026 (u2: the old grid layout and its entries were deleted; each feature it showed
	// that still comes is shown here in a blu dungeon). Those that roll a chasm or a river say chasm=
	// and river=, so they open as their label says.
	let Looks = [
		// The blueprint's first Organizer, the Massive (js/massive.js; Ken, 2 Dec 2026).
		// Shrink-wrapped round a big hub; each district's access meets the hub. The entry's descent is laid back
		// from its foot at a side's middle (x24): ramp or stairs, over the hub's edge, outside the wall or in it,
		// one run round the corners, a switchback or a weave.
		{ label: 'Massive 34: stairs with landings cut into the wall all the way, one run from its foot at the hub\'s S side round a corner to its balcony on the E side, 9 in tunnel, low roof; ladders up 3 of the hub\'s broken columns', query: 'frame=massive&seed=34&plan=crypt' },
		{ label: 'Massive 16: the weave: stairs from its foot at the hub\'s W side out, in and out again: outside the wall, back in the wall behind (9 in tunnel, low roof), back outside the wall', query: 'frame=massive&seed=16&plan=crypt' },
		{ label: 'Massive 11: a ramp on the hub\'s own floor over its edge, one run from its foot at the E side round a corner to its balcony on the S side', query: 'frame=massive&seed=11&plan=crypt' },
		{ label: 'slab ramp (r18): Massive 5, the entry\'s ramp down 12 from the hub\'s S side, a weave out, in and out of the wall: each two blocks a slab then a full block, rising half a block at a time; the rising platforms\' steps each with a slab before', query: 'frame=massive&seed=5&plan=crypt' },
		{ label: 'Massive 3: a switchback of stairs with landings from its foot at the hub\'s E side, outside the wall, then back in the wall behind, its roof open up to the ceiling, 7 in tunnel; ladders up 3 of the hub\'s broken columns', query: 'frame=massive&seed=3&plan=crypt' },
		// The pit, the second Organizer (js/pit.js; design.md, The pit; Ken, 3 Dec 2026, b27, b32, b31), a real
		// dungeon: the story's rooms laid level by level round a shaft straight down, the entry at the top and the
		// climax at the bottom, the halls galleries round the shaft, the ways down round it or behind a room.
		{ label: 'Pit 28: L1\'s two rooms joined by a bridge of planks across the shaft; the way down from R2 behind it, through the rock (b31); a waterfall down the shaft\'s side to a pool in its floor', query: 'frame=pit&seed=28&plan=crypt' },
		{ label: 'Pit 1: a bridge across the shaft from the entry\'s level; the way down from L1 behind R2 through the rock, down 22; the bottom\'s gallery round the shaft\'s floor; a waterfall', query: 'frame=pit&seed=1&plan=crypt' },
		{ label: 'Pit 9: a wide shaft, 27 across, 36 deep; both ways down run round the ring, the levels spiralling; a waterfall', query: 'frame=pit&seed=9&plan=crypt' },
		{ label: 'Pit 5: 4 levels, 39 deep, every way down round the ring, a spiral clockwise from above; a waterfall', query: 'frame=pit&seed=5&plan=crypt' },
		// Greyboxes of the blu's step 3 prototype (js/greybox.js over js/bluLayout.js; design.md, The room ↔ layout
		// contract): stand-in rooms as plain boxes, their loggias, balconies and districts as ledges (a ladder up each), halls
		// 3 wide with their stairs. The places are floor blocks, as a tap shows them. Rooms on a straight spine,
		// wall to wall where a hall is none (Ken, 3 Dec 2026, b10, b11).
		{ label: 'greybox: crypt 16, the straight spine: R0 to R4 in one line due west, R0 (105,24,10) to R4 (9,18,4); the spurs S0 and S1 off either side; H1 7 units, and R4 entered on its loggia 7 up (18,21,10)', query: 'frame=greybox&seed=16&plan=crypt' },
		{ label: 'greybox: sewer 7, a long hall: H0 runs 14 units straight east from R0 (15,30,22) to R1 (57,30,19), down one stair; H3 and H4, 10 units each, further along', query: 'frame=greybox&seed=7&plan=sewer' },
		{ label: 'greybox: crypt 23, zero-length halls, each room opening straight into the next: R1 into R2 (54,27,10), R2 into R3 (42,27,10), R3 onto R4\'s balcony 6 up, sticking out a block (24,24,10)', query: 'frame=greybox&seed=23&plan=crypt' },
		{ label: 'greybox: crypt 8, balconies that stick out (b24): H1 arrives on R2\'s balcony 8 up, its front edge a block out over the room\'s floor (47,21,14); H2 on R3\'s, 7 up, its edge at (74,24,11); a ladder up in front of each edge', query: 'frame=greybox&seed=8&plan=crypt' },
		// Real dungeons laid out by the blu (migration steps 1 and 2, 3 Dec 2026): the story's real rooms on
		// the straight spine, each hall a piece built from its route (js/bluHall.js) with its add-ons.
		{ label: 'blu: sewer 27, hall pieces with every add-on: H3 a loggia 4 up by a ladder in a slot (161,23,16) and a triplet of alcoves (150,23,12); H4 a stub through an open doorway (115,29,12) and alcoves; SH1 a balcony 4 up over the hall, by a ladder (48,30,19)', query: 'plan=sewer&seed=27&chasm=0&river=0' },
		{ label: 'blu: mines 9, H0 off the entry has a loggia 4 up by a ladder (82,27,28) and a pair of alcoves facing across (63,27,21); H3 a stub behind a closed door, after a passage (38,103,15)', query: 'plan=mines&seed=9&chasm=0&river=0' },
		{ label: 'blu: sewer 30, H2 has a loggia 4 up by a narrow stair, 2 wide, turning back on itself in the rock (84,62,16), and a stub through an open doorway 3 across (97,60,15); H4 a pair of alcoves facing (27,79,12)', query: 'plan=sewer&seed=30&chasm=0&river=0' },
		{ label: 'blu: crypt 771, districts: R1 has stepped pits 2 and 1 deep, and its door to H1 on a district 1 up', query: 'plan=crypt&seed=771&chasm=0&river=0' },
		// Add-ons in short halls (b28: alcoves on a single unit, the others on a stretch of two), so crypts get them too.
		{ label: 'blu: crypt 20, short-hall add-ons (b28): H3, 4 units from R3 to R4, a stub on a stretch of two units, through an open doorway 2 across (standing in it at 50,63,12)', query: 'plan=crypt&seed=20&chasm=0&river=0' },
		{ label: 'blu: crypt 11, short-hall add-ons (b28): H3, 3 units from R3 to R4, a single alcove on its one unit between the doorways (standing in it at 46,27,15)', query: 'plan=crypt&seed=11&chasm=0&river=0' },
		// The Town, stage 1 (js/town.js; design.md, Towns and Areas): districts' footprints sprung together on flat
		// ground in a cavern, lanes between; each kind its own floor (plaza cobbles, market sand, gardens moss, empty
		// lot gravel), homes raised a block (shack planks, house brick, mansion polished stone), stalls a block high.
		// Stage 2 (js/townVenues.js; Ken, 3 Dec 2026): community's venues, every building walled and roofed with a
		// doorway 3 wide and 3 high, empty inside but for stand-ins (little diamonds) for objects not yet made.
		// The overview labels each district by its id (P0, M0, X0, I0, s0...) and what it is and who works there,
		// and each stand-in by what it stands for; north is +y. Every town has an inn (I0, the tavern) where the 3
		// traders lodge; a very small town (12 homes, plazas, market, inn, gardens and lots or fewer) has paths, not lanes:
		// a block of dirt between two of moss, over bare rock (Ken, 3 Dec 2026, t37, t40).
		{ label: 'Town 3, very small (12 districts before its venues): paths, not lanes, a block of dirt between two of moss over bare rock, from the main plaza P0 to every district and to every building\'s doorway; you arrive north of P0, the inn I0 (the tavern) west of it, the market M0 south; hunters work beyond the cave gate; its buildings the palace X0, the barracks b0, a studio o0, two armorers a0 and a1, a library l0', query: 'frame=town&seed=3&plan=crypt' },
		{ label: 'Town 4, two mansions: the palace X0 east of the main plaza P0, an estate X1 west; P1 just north of P0, a statue in its middle, the market M0 beyond; you arrive at the south edge by the barracks b0; fungus fields F0, a jeweler j0 and a doctor m0', query: 'frame=town&seed=4&plan=crypt' },
		{ label: 'Town 6, the inn: you arrive at the west edge by the inn I0 (the tavern, 14×14, where the 3 traders lodge), the main plaza P0 east of it, the palace X0 east of that, the market M0 south-east; an armorer a0, a library l0, a doctor m0; hunters work beyond the cave gate', query: 'frame=town&seed=6&plan=crypt' },
		// The town's gates (js/town.js, gatesPlace; js/areas.js; Ken, 3 Dec 2026: "start the player in town. from
		// there blue (not purple) teleporters lead to dungeons"): the home town, where a new game starts.
		{ label: 'Town with teleporters: the home town (crypt 1), where a new game starts; five blue teleporters in stone frames round the main plaza P0, the crypt\'s and the sewer\'s on its south edge, the cistern\'s north, the cave\'s west, the mines\' east; near one, a notice says where it leads; step in, and you are in its dungeon, made then, the same one each time; the barracks b0 just west of the plaza, a smithy s0 (a forge and an anvil, as stand-ins), a park K0 with a fountain', query: 'frame=town&seed=1&plan=crypt' },
		// The magic sun (js/sun.js; Ken, 3 Dec 2026, t37) on the game's clock (js/clock.js); 4 towns in 5 have one.
		{ label: 'Town 7, the magic sun (t37): a glowing orb over the main plaza P0\'s middle, north-west of where you arrive; hoisted to the cavern\'s ceiling 06:00 to 07:00, lowered and covered 21:00 to 22:00 (night 22:00 to 06:00, the town council\'s hours), lighting the town, its monsters, things and dust by day; a game day takes 48 minutes, the time is top right (tap it)', query: 'frame=town&seed=7&plan=crypt' },
		// The chasm and the river in the blu (u2, 3 Dec 2026; js/rift.js, Pull; js/river.js): the chasm a line across the
		// way the main path goes through one of its rooms, the far side pulled 4 apart; the river from its spring
		// down the spine through rooms and halls to RV, the vault at its end, with a chest and a teleporter home.
		{ label: 'river: sewer 3, from a shaft in R5, the lair, back up the spine through six rooms (R5, R4, R3, R2, S0, R1), turning aside into five, to RV, its vault (46,257,9)', query: 'plan=sewer&seed=3&chasm=0&river=1' },
		{ label: 'river: sewer 10, rimstone: pools behind calcite dams from R5, the lair, through R4, the storeroom, to RV (11,38,9)', query: 'plan=sewer&seed=10&chasm=0&river=1' },
		{ label: 'river: cistern 6, from R0\'s ceiling through R0, R1 the reservoir, R2 the pump room and R4 the filter beds to RV (45,10,12)', query: 'plan=cistern&seed=6&chasm=0&river=1' },
		{ label: 'climb: crypt 14, ribs under the cut edge where the chasm crosses R2, the guardroom: (57,78,11) and (56,85,11), up to z 13', query: 'plan=crypt&seed=14&chasm=1&river=0' },
		{ label: 'climb: mines 6, ribs under the cut edge where the chasm crosses R4, the miners\' bunks: (123,99,14) and (123,109,14), up to z 16', query: 'plan=mines&seed=6&chasm=1&river=0' },
		{ label: 'chasm vines: sewer 1, the chasm crosses R1, the junction, across the way through it; a column of vines either side of the gap, from the floor\'s rim 10 blocks down to the canyon floor: (46,130,5) and (49,130,5), up to z 14', query: 'plan=sewer&seed=1&chasm=1&river=0' },
		{ label: 'climb: crypt 8, calcite where the river runs under the floor: in H0 (28,23,18) and in R1, the ossuary (34,26,15), up to z 17', query: 'plan=crypt&seed=8&chasm=0&river=1' },
		// Traps placed by their kinds' rules (js/traps.js, TrapKinds; Ken, 2 Dec 2026, t12): ⚠ marks each;
		// the places are as a tap shows them (a plate's block; one stands a block over it).
		{ label: 'traps: sewer 11, fire gouts wrapped round the foot of R2\'s stair, the rat nest (11 plates, 34,63,11)', query: 'plan=sewer&seed=11&chasm=0&river=0' },
		{ label: 'traps: crypt 2, 13 gout plates in front of the door from H0 into R1, the guardroom (46,22,17), round its obelisks (47,21,18 and 47,23,18)', query: 'plan=crypt&seed=2&chasm=0&river=0' },
		{ label: 'traps: crypt 14, a fireball shooter in the back wall of a 1-wide alcove in H3, facing across the hall (22,64,16)', query: 'plan=crypt&seed=14&chasm=0&river=0' },
		{ label: 'traps: crypt 4, a wall spear mid-hall in SH0, its button at (94,73,11)', query: 'plan=crypt&seed=4&chasm=0&river=0' },
		// Decor (js/decor.js, DecorKinds; Ken, 2 Dec 2026): an obelisk either side of each main-path door into a
		// worked room, inside the room (none in a cave); the places are each obelisk's base block, as a tap shows them.
		{ label: 'obelisks: crypt 1, a pair at the entry\'s door to H0, either side of you as you start (39,129,18 and 41,129,18)', query: 'plan=crypt&seed=1&chasm=0&river=0' },
		// Doors in doorways (js/carve.js, hangDoors; Ken, 3 Dec 2026: "themes can specify door frequency"): the places
		// are each door's lower block, as a tap shows them.
		{ label: 'doors: crypt 1, plain doors where H0 meets R0 (40,128,18), at both ends of H1, into R1 (40,104,15) and R2 (40,96,12), H3 into R3 (40,44,16) and SH0 into R1 (48,112,15); portcullises where SH0 meets S0 (56,112,18) and SH1 meets S1 (24,31,18)', query: 'plan=crypt&seed=1&chasm=0&river=0' },
		// Moulding (js/decor.js, DecorKinds.moulding; Ken, 2 Dec 2026): round every worked room's walls, its top four
		// blocks up; the places are moulding blocks, as a tap shows them. The overview cuts it away with the walls it's
		// on, so from above only a room taller than the cut shows it: walk in to see the rest.
		{ label: 'moulding: crypt 2, R4 the tomb, a gallery, seen from above: a band round its walls and pilasters, 143 blocks, e.g. (36,84,18)', query: 'plan=crypt&seed=2&chasm=0&river=0' },
		// Ladders up columns (js/decor.js, DecorKinds.ladder; Ken, 3 Dec 2026: "put a ladder on 20% of columns"); the
		// places are each ladder's bottom block, as a tap shows them.
		{ label: 'ladders: crypt 2, R4 the tomb, a gallery, one of its columns laddered from the floor up, 13 rungs, its foot at (34,101,14)', query: 'plan=crypt&seed=2&chasm=0&river=0' },
		// Rough cave halls (js/dress.js, roughHall, squeezeHall; Ken, 2 Dec 2026): along a natural hall, round its turns
		// and by its stairs, its walls swerve a block in or out and its ceiling steps a block up or down, for short
		// stretches; its floor stays flat. Now and then a squeeze to crawl through, 1 high or 1×1, with a torch lying on
		// the floor at its mouth. The place is a floor block, as a tap shows it.
		{ label: 'rough halls: cave 4, H4 from R4 to R5, a squeeze to crawl through, its torch lying on the floor at its mouth (43,59,12)', query: 'plan=cave&seed=4&chasm=0&river=0' },
		// The way home (js/carve.js, homeDoor; Ken, 2 Dec 2026, o8: "make a spur room off the climax with a purple
		// teleporter in a faux doorway"): a spur off the climax to a small room, and in its wall a doorway a block wide
		// and two high, filled with the violet teleporter; step in and one is back at the entry. The place is the
		// teleporter's foot block, as a tap shows it.
		{ label: 'way home: crypt 5, from R4 the tomb along SH1 to S1, a foyer; the teleporter in its wall (19,83,15)', query: 'plan=crypt&seed=5&chasm=0&river=0' },
		{ label: 'way home: cave 4, from R5 the den along SH1 to S1, a foyer; the teleporter in its rough wall (19,23,12)', query: 'plan=cave&seed=4&chasm=0&river=0' },
		// Mines (Ken, 2 Dec 2026: "make Mines (a new theme) have timber regularly. mines count as worked."): a timber
		// set every second unit along every hall, a cap beam across under the ceiling on a post in each wall; and
		// either side of each door into a room, the doorway's lips are timbers one sees through ("gray white tan
		// timbers go inset to left and right of door"). The places are a lip's foot block, or the floor under a set.
		{ label: 'mines: door timbers: 1, the adit R0 where you start, its door to H0 with see-through timbers either side (39,24,21 and 41,24,21)', query: 'plan=mines&seed=1&chasm=0&river=0' },
		{ label: 'mines: hall timbering: 1, H0 a drift of 13 units from R0 down a stair to R1, with six timber sets, beam and wall posts', query: 'plan=mines&seed=1&chasm=0&river=0' },
			// Low rooms (js/room.js, LowWall; Ken, 2 Dec 2026: "let 4 empty blocks of room exist sometimes"): 4 open
			// blocks over the floor, a flat ceiling, or sometimes a shallow vault (LowVault; Ken, 2 Dec 2026, h1: "vault
			// sometimes"): walls 3 rising to a crown at 4. The place is a floor block near the room's middle, as a tap shows it.
			{ label: 'low ceilings: crypt 5, R3, the barracks, a low L, 4 blocks high, its moulding just under the ceiling (its floor about 88,91,12); S0, the library, a low vault', query: 'plan=crypt&seed=5&chasm=0&river=0' },
			{ label: 'low ceilings: cave 4, low caverns: R3 a grotto (46,97,12) and R4 the chasm room under a shallow vault (46,79,12)', query: 'plan=cave&seed=4&chasm=0&river=0' },
		// Stairs drawn as stairs (js/carve.js, stepFacing; Ken, 3 Dec 2026, r13): each step a full-width lower half and
		// a back half on top, up the stairs; still a full block to walk. The places are steps, as a tap shows them.
		{ label: 'stairs and half steps (r13, r14): crypt 1, H0\'s stair from R0 down to R1, each step a full-width lower half with a back half on top, a slab beside a step where it meets floor (40,124,15)', query: 'plan=crypt&seed=1&chasm=0&river=0' },
		{ label: 'test box: fire gout (step on, click, flame; a rat doesn\'t set it off, a ghoul does)', query: 'box=fire-gout' },
		{ label: 'test box: a patch of gout plates (only the plate stepped on flames)', query: 'box=gout-patch' },
		{ label: 'test box: fireball shooter (Pow! every 3 s; standing or crouching, hit; crawling, it flies over; a golden statue tapped into the nozzle plugs it, a tool is too big, the statue tapped again unplugs it)', query: 'box=fireball-shooter' },
		{ label: 'test box: wall spear (step on, spears out two blocks high, a sixth of a crawl; a jump from a pillar clears them; they stop the player and a ghoul, not a throw; gold or a golden treasure holds them out)', query: 'box=wall-spear' },
		{ label: 'test box: a ladder and a vine up a 4-high ledge (tap the wall through one to take hold; climb up and off onto the ledge, or down; walk through when not climbing)', query: 'box=ladder-vine' },
		{ label: 'test box: a plain door (shut, it stops you; a tap swings it open, no key, and you walk through; a tap on its leaf shuts it, not while you stand in the doorway; a ghoul opens it on its way to dead flesh)', query: 'box=plain-door' },
		{ label: 'test box: a portcullis (shut, it stops you; a tap lifts it up through the wall over it and you walk through; a tap on its points drops it, not while you stand under it; a rat can\'t lift it, a ghoul lifts it and drops it behind it)', query: 'box=portcullis' },
		{ label: 'test box: colors (each kind calm, then hostile)', query: 'box=colors' },
		{ label: 'test box: folk in a row facing you: an elf 1.95 tall, near white, ears out; a man about 1.5, tanned; a dwarf 1.2, dirty brown, broad, bearded', query: 'box=folk-row' },
		{ label: 'test box: a ghost, incorporeal: through a shut plain door and a crate at a walk, a stone wall at half speed, over a pool at three quarters and never into it; floating at your eye height, a block higher angry', query: 'box=ghost' },
		{ label: 'test box: rat keeps its distance', query: 'box=rat-keep' },
		{ label: 'test box: ghoul to dead flesh', query: 'box=ghoul-flesh' },
		{ label: 'test box: skeleton warns, angers, calms', query: 'box=skeleton-anger' },
		{ label: 'test box: ghoul finds the step up a ledge', query: 'box=ghoul-ledge' },
		{ label: 'test box: a rat cornered in a dead end', query: 'box=rat-cornered' },
		{ label: 'test box: ghoul through a door you stand by', query: 'box=ghoul-doorway' },
		{ label: 'test box: two ghouls pass in a narrow hall', query: 'box=ghouls-pass' },
		{ label: 'test box: a ghoul warns by a skull, angers when it is searched', query: 'box=ghoul-skull' },
		{ label: 'test box: a niche\'s dead rise beside it', query: 'box=skeleton-niche' },
	];

	// The dropdown of Looks, made afresh each time the menu's first page shows; the dungeon this
	// page is showing, if it's one of them, is picked in it.
	function looksElement() {
		let looks = document.createElement('select');
		looks.className = 'menuLooks';
		looks.innerHTML = '<option value="">Look at…</option>' +
			Looks.map( l => '<option value="'+l.query+'">'+l.label+'</option>' ).join('');
		for( let o of looks.options ) if( o.value && location.search.slice(1).startsWith(o.value+'&view') ) o.selected = true;
		// Its own taps: the pack's and the world's gestures never see them.
		looks.addEventListener( 'pointerdown', (event) => event.stopPropagation() );
		looks.addEventListener( 'touchstart', (event) => event.stopPropagation(), { passive: true } );
		looks.addEventListener( 'change', () => { if( looks.value ) location.search = '?'+looks.value+'&view=overview'; } );
		return looks;
	}

	// The menu (Ken, 30 Nov 2026): its button (☰, or the pack's icon when playing, setIcon) opens
	// its first page: the dropdown of dungeons to look at (looksElement; Ken, 2 Dec 2026), the pack
	// (js/play.js) and Debug; the button again closes it, whatever page it's on. Debug's page holds
	// the debug actions (the overview, Go to theme >). A page is its lines, made afresh each time it
	// shows.
	class GameMenu {
		constructor() {
			let root = document.createElement('div');
			root.id = 'gameMenu';
			root.innerHTML = '<button id="gameMenuButton" aria-label="menu">☰</button><div id="gameMenuItems"></div>';
			document.body.appendChild(root);
			this.items = document.getElementById('gameMenuItems');
			this.button = document.getElementById('gameMenuButton');
			this.pages = { main: [ { make: looksElement } ] };
			this.page = null;		// the page showing
			this.onButton( this.button, () => this.isOpen() ? this.close() : this.show('main') );
		}
		isOpen() { return this.items.classList.contains('open'); }
		close() { this.items.classList.remove('open'); }
		// A tap, by touch or mouse, on el does fn; the touch's own click doesn't do it again.
		onButton(el,fn) {
			let go = (event) => { event.preventDefault(); event.stopPropagation(); fn(); };
			el.addEventListener( 'click', go );
			el.addEventListener( 'touchstart', go, { passive: false } );
		}
		lines(page) {
			if( !this.pages[page] ) throw new Error( 'GameMenu: no page '+page+' (add to it, or link to it, first)' );
			return this.pages[page];
		}
		// The button shows the image at url instead of ☰.
		setIcon(url) {
			this.button.textContent = '';
			this.button.classList.add('icon');
			this.button.style.backgroundImage = 'url('+url+')';
		}
		// Lines of text on page, from fn (asked each time the page shows; it returns the lines).
		text(page,fn) { this.lines(page).push( { text: fn } ); }
		// An element on page, from fn (asked each time the page shows; it returns the element).
		element(page,fn) { this.lines(page).push( { make: fn } ); }
		// An action on page; label may be a function, asked each time the page shows. The menu
		// closes when it's tapped.
		add(page,label,fn) { this.lines(page).push( { label: label, fn: fn } ); }
		// A page, empty, to add to (its first: a button shows it, or show).
		addPage(name) {
			if( this.pages[name] ) throw new Error( 'GameMenu: there is a page '+name+' already' );
			this.pages[name] = [];
		}
		// A button on page that shows page to (made empty here).
		link(page,label,to) {
			this.pages[to] = this.pages[to] || [];
			this.lines(page).push( { label: label, to: to } );
		}
		show(page) {
			let box = this.items;
			box.textContent = '';
			this.page = page;
			for( let line of this.lines(page) ) {
				if( line.make ) { box.appendChild( line.make() ); continue; }
				if( line.text ) {
					for( let t of line.text() ) {
						let el = document.createElement('div');
						el.className = 'stat';
						el.textContent = t;
						box.appendChild(el);
					}
					continue;
				}
				let el = document.createElement('button');
				el.textContent = typeof line.label == 'function' ? line.label() : line.label;
				this.onButton( el, () => {
					if( line.to ) { this.show(line.to); return; }
					this.close();
					line.fn();
				} );
				box.appendChild(el);
			}
			box.classList.add('open');
		}
	}

	class Overview {
		// render: the Renderer; world: the game's World; carving: the Carving it was built from;
		// player: whose place is marked.
		constructor(render,world,carving,player) {
			Object.assign( this, { render: render, world: world, carving: carving, player: player } );
			this.on = false;
			this.cutWorld = null;
			this.makeOverlay();
		}

		makeOverlay() {
			let root = this.root = document.createElement('div');
			root.id = 'overview';
			root.innerHTML =
				'<div id="overviewLabels"></div>' +
				// Only Back (Ken, 2 Dec 2026: "all those buttons on the overview, except Back, I never
				// use"); the dropdown of dungeons is at the top of the pack now (looksElement).
				'<div id="overviewBar">' +
					'<button data-do="back">Back</button>' +
				'</div>';
			document.body.appendChild(root);
			this.labelsEl = root.querySelector('#overviewLabels');
			let acts = {
				back:	() => this.close(),
			};
			for( let b of root.querySelectorAll('#overviewBar button') ) {
				b.addEventListener( 'pointerdown', (event) => {
					event.preventDefault();
					event.stopPropagation();
					acts[b.dataset.do]();
				} );
			}
			// Drag, pinch and twist, by pointer events: a mouse and fingers alike.
			let pointers = {};
			let last = null;
			let gesture = () => {
				let ps = Object.values(pointers);
				if( ps.length == 1 ) return { x: ps[0].x, y: ps[0].y, n: 1 };
				let [a,b] = ps;
				return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, n: 2, span: Math.hypot(a.x-b.x, a.y-b.y), angle: Math.atan2(b.y-a.y, b.x-a.x) };
			};
			root.addEventListener( 'pointerdown', (event) => {
				if( event.target.tagName == 'BUTTON' ) return;
				root.setPointerCapture(event.pointerId);
				pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
				last = gesture();
			} );
			root.addEventListener( 'pointermove', (event) => {
				if( !pointers[event.pointerId] ) return;
				pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
				let now = gesture();
				if( last && now.n == last.n ) {
					this.pan( now.x - last.x, now.y - last.y );
					if( now.n == 2 ) {
						if( now.span > 10 && last.span > 10 ) this.zoom( last.span / now.span );
						this.yaw -= now.angle - last.angle;
					}
				}
				last = now;
			} );
			let up = (event) => {
				delete pointers[event.pointerId];
				last = Object.keys(pointers).length ? gesture() : null;
			};
			root.addEventListener( 'pointerup', up );
			root.addEventListener( 'pointercancel', up );
			root.addEventListener( 'wheel', (event) => {
				event.preventDefault();
				this.zoom( event.deltaY > 0 ? 1.15 : 1/1.15 );
			}, { passive: false } );
		}

		// In as close as a third of a block (Ken, 1 Dec 2026: "permit more zoom", twice; it was 4).
		zoom(f) {
			this.dist = Math.max( 0.3, Math.min( 2000, this.dist * f ) );
		}
		// Moves what's looked at with the drag: the ground follows the finger, zoomed out; zoomed in
		// (closer than PanEven) it moves further than the finger, as though from sqrt(dist*PanEven)
		// away (Ken, 1 Dec 2026: "pan faster when im zoomed in").
		pan(dx,dy) {
			let from = Math.max( this.dist, Math.sqrt( this.dist * PanEven ) );
			let scale = 1.15 * from / Math.max( 1, this.render.canvas.clientWidth );
			let s = Math.sin(this.yaw), c = Math.cos(this.yaw);
			// Right is (cos, -sin) of the yaw, ahead (sin, cos): a drag right moves the view left,
			// a drag down moves it ahead.
			this.target[0] += ( -c*dx + s*dy ) * scale;
			this.target[1] += (  s*dx + c*dy ) * scale;
		}

		// The cut-away world, built once: the carving's blocks less what the cut takes, lit by its
		// torches and never darker than Bright.
		buildCutWorld() {
			let t0 = performance.now();
			let w = new World();
			this.carving.toWorld( w, true, this.top );
			let n = w.sx*w.sy*w.sz;
			for( let level of w.light.level ) {
				for( let i=0 ; i<n ; ++i ) if( level[i] < Bright ) level[i] = Bright;
			}
			console.log( 'Overview: the cut-away world built in '+Math.round(performance.now()-t0)+' ms' );
			return w;
		}

		// Shows the spaces up to level top (from the lowest to all), rebuilding the cut-away world.
		// No button calls it since Levels − and + went (Ken, 2 Dec 2026); the console can
		// (overview.showTo(n)).
		showTo(top) {
			let [lo,hi] = this.carving.levels();
			top = Math.max( lo, Math.min( hi, top ) );
			if( top == this.top ) return;
			this.top = top;
			let old = this.cutWorld;
			this.cutWorld = this.buildCutWorld();
			this.render.setWorld( this.cutWorld, this.render.chunkSize );
			// The old world's chunks are drawn no more: free their buffers.
			let gl = this.render.gl;
			for( let chunk of old.renderChunks ) {
				if( chunk.bSolid ) gl.deleteBuffer( chunk.bSolid );
				if( chunk.bTrans ) gl.deleteBuffer( chunk.bTrans );
			}
		}

		open() {
			if( this.on ) return;
			if( !this.cutWorld ) {
				this.top = this.carving.levels()[1];	// all of it, at first
				this.cutWorld = this.buildCutWorld();
				let w = this.cutWorld;
				this.target = [ w.sx/2, w.sy/2, w.sz/2 ];
				this.yaw = this.player.body.yaw;
				this.pitch = -Math.PI*0.3;
				this.dist = Math.max( w.sx, w.sy ) * 1.1;
			}
			this.on = true;
			this.saved = { fog: this.render.fog, near: this.render.min, far: this.render.max };
			this.render.fog = { color: [ 0.06, 0.07, 0.09 ], near: 4000, far: 5000 };
			this.render.setPerspective( this.render.fov, 0.05, 5000 );	// near enough for zooming right in
			this.render.setWorld( this.cutWorld, this.render.chunkSize );
			this.root.style.display = 'block';
			document.body.classList.add('inOverview');
			this.makeLabels();
		}

		close() {
			if( !this.on ) return;
			this.on = false;
			this.render.fog = this.saved.fog;
			this.render.setPerspective( this.render.fov, this.saved.near, this.saved.far );
			this.render.setWorld( this.world, this.render.chunkSize );
			this.root.style.display = 'none';
			document.body.classList.remove('inOverview');
		}

		toggle() {
			if( this.on ) this.close(); else this.open();
		}

		// A label over each room, the dressing's markers, and one where the player is.
		makeLabels() {
			this.labelsEl.innerHTML = '';
			this.labels = [];
			let c = this.carving;
			let story = c.story;
			for( let id in c.layout.rooms ) {
				let room = c.layout.rooms[id];
				let beat = room.beat;
				let at = c.worldPos( c.standIn(room) );
				let name = beat.role=='entry' ? 'start' : beat.role=='climax' ? 'climax' : beat.role=='spurEnd' ? 'spur end' : beat.difficulty;
				this.addLabel( id+' '+name, [ at[0]+0.5, at[1]+0.5, at[2]+3 ], 'room', room.z0 );
			}
			// The dressing's markers (js/dress.js; js/carve.js, markers): what will act once the game
			// has monsters, traps and loot; small, so the rooms' names stay readable.
			let Mark = { monster: () => '☠', boss: (m) => '☠ '+m.text, loot: (m) => '◆ '+m.text, trap: (m) => '⚠ '+m.text, sleeper: () => '⚰' };
			for( let m of c.markers() ) {
				if( !Mark[m.kind] ) throw new Error( 'Overview: no mark for a marker of kind '+m.kind+' (js/overview.js, Mark)' );
				this.addLabel( Mark[m.kind](m), c.worldPos(m.at), 'mark '+m.kind, m.level );
			}
			// The river's end, RV, and its way back, HR (js/river.js), where the walk check goes to them.
			for( let w of ( c.river && c.river.waypoints ) || [] ) {
				let at = c.worldPos( w.at );
				this.addLabel( w.what, [ at[0]+0.5, at[1]+0.5, at[2]+2 ], 'room', Math.floor( w.at[2] / 3 ) );
			}
			// The walk check's problems, each a red ✕ where it is (Ken, 1 Dec 2026), the first 200.
			for( let p of ( c.problemAt || [] ).slice( 0, 200 ) ) {
				let at = c.worldPos( p.at );
				this.addLabel( '✕', [ at[0]+0.5, at[1]+0.5, at[2]+0.5 ], 'problem', Math.floor( p.at[2] / 3 ) ).el.title = p.what;
			}
			let p = this.player.body.pos;
			this.you = this.addLabel( 'you', [ p.x, p.y, p.z+2 ], 'you', Math.floor( (p.z + c.grid.z0) / 3 ) );
			this.story = story;
		}
		addLabel(text,pos,kind,level) {
			let el = document.createElement('div');
			el.className = 'overviewLabel '+kind;
			el.textContent = text;
			this.labelsEl.appendChild(el);
			let label = { el: el, pos: pos, level: level };
			this.labels.push(label);
			return label;
		}

		// Each frame while open: the camera, then the labels where the camera sees them.
		frame() {
			let f = [ Math.sin(this.yaw)*Math.cos(this.pitch), Math.cos(this.yaw)*Math.cos(this.pitch), Math.sin(this.pitch) ];
			let eye = [ this.target[0] - f[0]*this.dist, this.target[1] - f[1]*this.dist, this.target[2] - f[2]*this.dist ];
			this.render.setCamera( eye, [ this.pitch, this.yaw, 0 ] );
			let m = mat4.create();
			mat4.multiply( this.render.projMatrix, this.render.viewMatrix, m );
			let w = this.render.canvas.clientWidth, h = this.render.canvas.clientHeight;
			let v = [0,0,0,1];
			for( let label of this.labels ) {
				v[0] = label.pos[0]; v[1] = label.pos[1]; v[2] = label.pos[2]; v[3] = 1;
				let out = mat4.multiplyVec4( m, v, [0,0,0,0] );
				if( out[3] <= 0 || label.level > this.top ) { label.el.style.display = 'none'; continue; }
				label.el.style.display = 'block';
				label.el.style.left = ( (out[0]/out[3] + 1) / 2 * w ) + 'px';
				label.el.style.top  = ( (1 - out[1]/out[3]) / 2 * h ) + 'px';
			}
		}
	}

	return {
		GameMenu: GameMenu,
		Looks: Looks,	// js/sights.js puts the spots the loaded one's label names first in Places to see
		Overview: Overview,
	};
});
