Module.add('purposes',function() {

	// Purposes (design.md, Composing areas; M4, 9 Dec 2026): what a space is for, one table for every
	// area: a dungeon's rooms, a town's districts and buildings, the Massive's districts, a Test Box's
	// spaces. Each space of a composition (js/compose.js, Space) names its purpose here, and the
	// composition's check refuses one that isn't, or one in an envelope its purpose doesn't allow.
	//
	// A purpose:
	//   envelopes  the envelopes a space of it may have (carved, built, open)
	//   room       a dungeon room's plan for it (js/room.js, planRoom): shapes, ceilings, defining, want,
	//              drop, light, stubs
	//   dress      a dungeon room's dressing for it (js/dress.js): props, walls, kinds, runner
	//   by         a theme's own room or dress, each in place of the purpose's whole (a cistern's shrine)
	//   what       a word on it, where no table above says
	// Which purposes a dungeon of a theme has is its recipe's (StoryPlans.<theme>.purposes, js/story.js,
	// by role), so RoomThemes and DressThemes hold none: each theme's view is made here (Purposes.view).
	// A town's venues (js/townVenues.js, community's) are purposes as they are: each is taken as built or
	// open by its form, when first asked for (purposeOf); one whose id is a dungeon's purpose too (a
	// library, barracks) is that purpose, built as well as carved. How a town lays its kinds out is the town's
	// (js/town.js, Kinds), and the Massive's districts the Massive's.
	//
	// Styles (Ken, 7 Dec 2026: "builders' and dwellers' Style per space: try it"; M6, 9 Dec 2026): each
	// space names the style of those who built it and of those who dwell in it now (a dwarven hall goblins
	// live in). A style is data only, laid over the theme's own tables where it says something; what it
	// leaves out is the theme's. The builders' part decides the structure (blocks, rooms, stairs, heights,
	// doors, a town's buildings); the dwellers' what is in it now (a town's light). From the canon
	// (guidance/Core Canon.md): humans' ways are surface ways, wood, livestock, grain, little iron;
	// dwarves dig fast, see in very low light, and remember slavery.
	//   builders.blocks    rules (CarvePalettes' kind) laid after the theme's own plain rules, before its
	//                      rules for a purpose or for ruin (an ore face stays ore; a ruin's floor gravel)
	//   builders.doorMix   in place of the theme's (CarvePalettes doorMix)
	//   builders.rooms     for the rooms of roles (RoomThemes rooms): ceilings in place of theirs, chance
	//                      merged into theirs, optional added to theirs, low (% of them low) in place
	//   builders.stairs    a room's districts' stair kinds by weight (js/roomDistricts.js, StairKinds)
	//   builders.terraces  times a theme's chance of districts in a room (BluThemes districts), at most 1
	//   builders.town      a town (js/organizeTown.js, js/town.js; Ken, 9 Dec 2026, on dwarven towns: "the
	//                      lanes are fairly open, and there is a big open space in the middle with many of
	//                      the non building districts. but then a dwarven house would tend to be set into the
	//                      cave wall. most are 0 to 4 up, but some might be quite high, up to maybe 12. any
	//                      such house might have a terrace in front of it with decor. most shops would tend
	//                      to be at lower altitudes ... Residences tend to be more at the edge, or fairly
	//                      high up for defence. but not all."):
	//                        shell { wall, roof, raised }, each its block in place of every kind's own;
	//                        roofSteps in place of RoofSteps (0: flat);
	//                        intoWall { face, jamb }: a building whose back meets the cavern's wall is cut
	//                          into it, the rock over it, its walls but the front the rock's, its front a
	//                          carved face (face) with a pillar (jamb) either side of its doorway;
	//                        homesOut, % of the homes sprung homesGap [lo, hi] blocks from the main plaza,
	//                          out to the edge; openMiddle, the open places sprung to the plazas;
	//                          laneExtra in place of LaneExtra (wider lanes);
	//                        heights [[lo, hi, weight]]: a home cut into the wall stands that high on the
	//                          rock, a terrace before its door (shops and the inn stay on the ground);
	//                        terrace { deep, top (its paving and treads), stair (their masonry), headroom
	//                          over it, ease (the roof's fall, blocks a block out from it), stairs (kinds by weight, js/planner.js), stairWidth, decor [{ piece }
	//                          or { block }] at its outer corners }
	//   dwellers.town      sunShare, % of such towns with a magic sun; lanterns, % of buildings with a
	//                      lantern lit beside the door
	//   townShare          weight of a town drawing this style (builders and dwellers alike)
	// Human is today's look: it says nothing over the themes and the town (Ken, 9 Dec 2026, d4: "as
	// before" retired, human being today's look).
	let Styles = {
		human: {
			what: 'surface ways: timber and brick, plank floors, pitched roofs, narrow stairs, lanterns: the themes and towns as they are',
			builders: {}, dwellers: {}, townShare: 50,
		},
		dwarven: {
			what: 'cut and polished stone, rooms cut true, high vaults, columns, broad stairs and terraces, iron gates; dim',
			builders: {
				blocks: [
					{ block: 'STONE_BRICKS' },
					{ part: ['FLOOR','STEP','DAIS'], block: 'POLISHED_STONE' },
					{ part: ['COLUMN'], block: 'COLUMN' },
					{ part: ['CAPITAL','ARCH','BALCONY'], block: 'STONE' },
					{ place: 'doorpost', part: 'WALL', block: 'POLISHED_STONE' },
					{ place: 'lintel x', part: 'WALL', block: 'POLISHED_STONE' },
					{ place: 'lintel y', part: 'WALL', block: 'POLISHED_STONE' },
				],
				doorMix: { plain: 35, portcullis: 65 },	// iron gates more than doors
				rooms: { roles: [ 'spurEnd', 'E', 'M', 'R', 'H' ], ceilings: { barrel: 2, flat: 1 }, optional: [ 'columns', 'pilasters' ], chance: { columns: 60, pilasters: 90 }, low: 0 },
				stairs: { perpendicular: 20, parallel: 20, face: 60 },	// a whole face often
				terraces: 1.6,
				town: {
					shell: { wall: 'STONE_BRICKS', roof: 'STONE', raised: 'POLISHED_STONE' }, roofSteps: 0,
					intoWall: { face: 'POLISHED_STONE', jamb: 'COLUMN' },
					homesOut: 75, homesGap: [ 12, 20 ], openMiddle: true, laneExtra: 5,
					heights: [ [ 0, 0, 20 ], [ 1, 4, 55 ], [ 5, 8, 15 ], [ 9, 12, 10 ] ],
					terrace: { deep: 2, top: 'POLISHED_STONE', stair: 'STONE_BRICKS', headroom: 6, ease: 0.5, stairs: { perpendicular: 45, parallel: 35, face: 20 }, stairWidth: 2,
						decor: [ { piece: 'statue' }, { block: 'URN' } ] },	// an ancestor's statue
				},
			},
			dwellers: { town: { sunShare: 20, lanterns: 25 } },	// they see in the dark
			townShare: 50,
		},
	};
	let StyleParts = { builders: [ 'blocks', 'doorMix', 'rooms', 'stairs', 'terraces', 'town' ], dwellers: [ 'town' ] };
	for( let name in Styles ) {
		let st = Styles[name];
		for( let k in st ) if( ![ 'what', 'builders', 'dwellers', 'townShare' ].includes(k) ) throw new Error( 'Styles.'+name+' has '+k+' (js/purposes.js)' );
		for( let side in StyleParts ) {
			if( !st[side] ) throw new Error( 'Styles.'+name+' has no '+side+' (js/purposes.js)' );
			for( let k in st[side] ) if( !StyleParts[side].includes(k) ) throw new Error( 'Styles.'+name+'.'+side+' has '+k+', not one of '+StyleParts[side].join(', ') );
		}
		if( !( st.townShare >= 0 ) ) throw new Error( 'Styles.'+name+'.townShare is '+st.townShare+', not a weight' );
	}

	let Purposes = {
		// ---- A dungeon's rooms, by theme (StoryPlans purposes names which) ----
		vestibule: {
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 1 ], kinds: { cloakroom: 1 } } },
			dress: { props: { URN: 1 }, walls: 30 },
		},
		// Bones stacked on its walls first, then niches where the walls are free. A crate rare, here and in a
		// tomb (Ken, 1 Dec 2026: dead flesh for ghouls, js/play.js). Built: the Massive's, walled in bone.
		ossuary: {
			envelopes: [ 'carved', 'built' ],
			room: { want: [ 'bonework', 'boneCorners', 'niches' ], stubs: { n: [ 0, 2 ], kinds: { bones: 1 } } },
			dress: { props: { BONEPILE: 3, URN: 1, CRATE: 0.15 }, walls: 50, kinds: [ 'ghoul' ] },
		},
		guardroom: {
			envelopes: [ 'carved' ],
			room: { drop: [ 'niches' ], light: 1, stubs: { n: [ 0, 2 ], kinds: { armoury: 1 } } },
			dress: { props: { RACK: 3, TABLE: 1, BARREL: 1 }, walls: 60 },
		},
		library: {
			envelopes: [ 'carved', 'built' ],	// built: a town's venue of that id (js/townVenues.js)
			room: { drop: [ 'niches', 'balcony' ], shapes: { rectangle: 3, L: 1, gallery: 1 }, stubs: { n: [ 0, 2 ], kinds: { reading: 1 } } },
			dress: { props: { BOOKSHELF: 1 }, walls: 85, kinds: [ 'ghost' ] },
		},
		barracks: {
			envelopes: [ 'carved', 'built' ],	// built: a town's venue of that id (js/townVenues.js)
			room: { drop: [ 'niches' ], shapes: { rectangle: 2, L: 1 }, stubs: { n: [ 0, 2 ], kinds: { store: 1 } } },
			dress: { props: { BED: 4, RACK: 1, BARREL: 1 }, walls: 70 },
		},
		shrine: {
			envelopes: [ 'carved' ],
			room: { defining: [ 'dais' ], shapes: { round: 3, cross: 2, rectangle: 1 }, ceilings: { dome: 3, barrel: 1 }, stubs: { n: [ 1, 2 ], kinds: { vestry: 2, antiquities: 1 } } },
			dress: { props: { ALTAR: 1, URN: 2 }, walls: 30, runner: true, kinds: [ 'ghoul', 'wraith' ] },
			by: {
				cistern: { room: { defining: [ 'dais' ], shapes: { round: 2, rectangle: 1 }, ceilings: { dome: 1 }, stubs: { n: [ 1, 2 ], kinds: { vestry: 2, antiquities: 1 } } }, dress: { props: { ALTAR: 1, URN: 2 }, walls: 30, runner: true, kinds: [ 'drowned priest', 'drowned one' ] } },
			},
		},
		treasury: {
			envelopes: [ 'carved' ],
			room: { want: [ 'dais' ], stubs: { n: [ 0, 2 ], kinds: { strongroom: 1 } } },
			dress: { props: { URN: 2, CRATE: 1 }, walls: 50 },
		},
		tomb: {
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 2 ], kinds: { dressing: 1, linens: 1, antiquities: 1 } } },
			dress: { props: { URN: 2, BONEPILE: 1, CRATE: 0.1 }, walls: 40, runner: true },
		},
		// The way home's room in every theme (Ken, 3 Dec 2026, l3: "nope it is a foyer."; js/story.js,
		// HomePurposes): a modest, tidy entrance hall, a step brighter, plain walls, a bench or two and
		// maybe a table, nothing to loot.
		foyer: {
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ], light: 1, stubs: { n: [ 0, 1 ], kinds: { cloakroom: 1 } } },
			dress: { props: { BENCH: 3, TABLE: 1 }, walls: 25 },
			by: {
				crypt: { room: { drop: [ 'niches' ], light: 1, shapes: { rectangle: 1 }, stubs: { n: [ 0, 1 ], kinds: { cloakroom: 1 } } } },
				cistern: { room: { drop: [ 'pool' ], light: 1, shapes: { rectangle: 1 }, stubs: { n: [ 0, 1 ], kinds: { cloakroom: 1 } } } },
			},
		},
		outfall: {
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { BARREL: 1 }, walls: 20 },
		},
		junction: {
			envelopes: [ 'carved' ],
			room: { shapes: { cross: 3, T: 2, round: 1 }, ceilings: { barrel: 1, dome: 1 } },
			dress: { props: { BARREL: 1, CRATE: 1 }, walls: 25 },
		},
		sluice: {
			envelopes: [ 'carved' ],
			room: { want: [ 'pool' ], stubs: { n: [ 0, 2 ], kinds: { 'sluice store': 1 } } },
			dress: { props: { BARREL: 1 }, walls: 20 },
		},
		'rat nest': {
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ] },
			dress: { props: { NEST: 3, BONEPILE: 1 }, walls: 70, kinds: [ 'giant rat', 'giant rat', 'rat swarm' ] },
		},
		'smugglers\' den': {
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ], light: 1, stubs: { n: [ 0, 2 ], kinds: { store: 1 } } },
			dress: { props: { CRATE: 3, BARREL: 2, SACK: 2, TABLE: 1 }, walls: 80, kinds: [ 'smuggler', 'cutthroat' ] },
		},
		storeroom: {
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ], stubs: { n: [ 0, 2 ], kinds: { store: 1 } } },
			dress: { props: { CRATE: 2, BARREL: 2, SACK: 1 }, walls: 75 },
			by: {
				cistern: { dress: { props: { CRATE: 2, BARREL: 2 }, walls: 70 } },
			},
		},
		lair: {
			envelopes: [ 'carved' ],
			room: { want: [ 'pool' ] },
			dress: { props: { NEST: 2, BONEPILE: 1 }, walls: 50 },
		},
		gatehouse: {
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 1 ], kinds: { store: 1 } } },
			dress: { props: { BARREL: 1 }, walls: 20 },
		},
		reservoir: {
			envelopes: [ 'carved' ],
			room: { want: [ 'columns', 'pool' ], shapes: { gallery: 2, rectangle: 2, round: 1 } },
			dress: { props: { URN: 1 }, walls: 15 },
		},
		'pump room': {
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ], light: 1, stubs: { n: [ 0, 2 ], kinds: { 'sluice store': 1 } } },
			dress: { props: { WHEEL: 2, BARREL: 1, CRATE: 1 }, walls: 60, kinds: [ 'drowned one', 'clockwork guardian' ] },
		},
		'filter beds': {
			envelopes: [ 'carved' ],
			room: { want: [ 'pool' ] },
			dress: { props: { URN: 1, SACK: 1 }, walls: 25 },
		},
		'drowned hall': {
			envelopes: [ 'carved' ],
			room: { want: [ 'columns', 'pool' ] },
			dress: { props: { URN: 1 }, walls: 15 },
		},
		mouth: {
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { MUSHROOM: 1, BONEPILE: 1 }, walls: 25 },
		},
		grotto: {
			envelopes: [ 'carved' ],
			room: { want: [ 'pool' ] },
			dress: { props: { MUSHROOM: 2, STALAGMITE: 2 }, walls: 40 },
		},
		'mushroom garden': {
			envelopes: [ 'carved' ],
			room: { drop: [ 'chasm' ] },
			dress: { props: { MUSHROOM: 1 }, walls: 90, kinds: [ 'myconid', 'giant slug' ] },
		},
		'bat roost': {
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { BONEPILE: 1, STALAGMITE: 1 }, walls: 40, kinds: [ 'giant bat', 'giant bat', 'cave spider' ] },
		},
		camp: {
			envelopes: [ 'carved' ],
			room: { drop: [ 'chasm', 'pool' ], light: 1, stubs: { n: [ 0, 1 ], kinds: { store: 1 } } },
			dress: { props: { CRATE: 1, SACK: 2, BED: 2, BARREL: 1 }, walls: 70, kinds: [ 'goblin', 'goblin archer' ] },
		},
		'ore vein': {
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { ORE: 3, CRATE: 1 }, walls: 60, kinds: [ 'kobold miner', 'goblin' ] },
		},
		chasm: {
			envelopes: [ 'carved' ],
			room: { want: [ 'chasm' ], drop: [ 'pool' ] },
			dress: { props: { STALAGMITE: 1 }, walls: 30, kinds: [ 'giant bat', 'cave spider' ] },
		},
		den: {
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { BONEPILE: 2, NEST: 1 }, walls: 50 },
		},
		adit: {
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 1 ], kinds: { 'tool store': 1 } } },
			dress: { props: { CRATE: 1, BARREL: 1 }, walls: 25 },
		},
		gallery: {
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 1 ], kinds: { 'ore store': 1 } } },
			dress: { props: { ORE: 2, CRATE: 1, BARREL: 1 }, walls: 40 },
		},
		'tool store': {
			envelopes: [ 'carved' ],
			room: { drop: [ 'chasm', 'balcony' ], light: 1, stubs: { n: [ 0, 2 ], kinds: { 'tool store': 1 } } },
			dress: { props: { RACK: 2, CRATE: 2, BARREL: 1, SACK: 1 }, walls: 75 },
		},
		'ore face': {
			envelopes: [ 'carved' ],
			room: { drop: [ 'balcony' ] },
			dress: { props: { ORE: 3, CRATE: 1, SACK: 1 }, walls: 70, kinds: [ 'kobold miner', 'kobold miner', 'goblin' ] },
		},
		// The winch over its shaft.
		'winch room': {
			envelopes: [ 'carved' ],
			room: { want: [ 'chasm' ], drop: [ 'columns' ] },
			dress: { props: { WHEEL: 2, BARREL: 1, CRATE: 1 }, walls: 50 },
		},
		'miners\' bunks': {
			envelopes: [ 'carved' ],
			room: { drop: [ 'chasm', 'columns' ], light: 1, shapes: { rectangle: 2, L: 1 }, stubs: { n: [ 0, 2 ], kinds: { store: 1 } } },
			dress: { props: { BED: 4, TABLE: 1, BARREL: 1 }, walls: 70, kinds: [ 'goblin', 'kobold miner' ] },
		},
		'deep working': {
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { ORE: 2, BONEPILE: 1, CRATE: 1 }, walls: 50 },
		},
		// ---- The mines' own (js/organizeMine.js; Ken, 9–10 Dec 2026): dug, not laid out, so no room plan ----
		landing:			{ envelopes: [ 'carved' ], dress: { props: { CRATE: 2, BARREL: 1, WHEEL: 1 }, walls: 30 }, what: 'a level\'s shaft station, where its ladder and lift arrive; never a monster in it' },
		crossing:			{ envelopes: [ 'carved' ], dress: { props: { CRATE: 1, SACK: 1, ORE: 1 }, walls: 15 }, what: 'a small room where a mine\'s tunnels meet' },
		compartment:		{ envelopes: [ 'carved' ], dress: { props: { CRATE: 3, BARREL: 2, SACK: 2, RACK: 1 }, walls: 90 }, what: 'a storage compartment off a tunnel, behind a door (the mines\' only doors)' },
		'salt chamber':		{ envelopes: [ 'carved' ], dress: { props: { SACK: 2, CRATE: 1, BARREL: 1 }, walls: 10 }, what: 'a salt mine\'s big chamber, cut room and pillar' },
		vault:				{ envelopes: [ 'carved' ], dress: { props: { URN: 2, CRATE: 1 }, walls: 40 }, what: 'an ancient mine\'s sealed store' },
		// ---- A town's districts and buildings (js/town.js, Kinds; its venues, below, purposeOf) ----
		plaza:		{ envelopes: [ 'open' ], what: 'a paved square; the main one the town\'s hub' },
		market:		{ envelopes: [ 'open' ], what: 'stalls packed on sand (its volume, the stalls its spaces)' },
		stall:		{ envelopes: [ 'built' ], what: 'a market\'s stall, its kind the town\'s (StallKinds)' },
		gardens:	{ envelopes: [ 'open' ], what: 'mossy ground' },
		lot:		{ envelopes: [ 'open' ], what: 'an empty lot, gravel' },
		park:		{ envelopes: [ 'open' ], what: 'the town\'s park (TownPark, js/townVenues.js)' },
		shack:		{ envelopes: [ 'built' ], what: 'a plank shack for two' },
		house:		{ envelopes: [ 'built' ], what: 'a brick house for four' },
		mansion:	{ envelopes: [ 'built' ], what: 'a stone mansion for six' },
		inn:		{ envelopes: [ 'built' ], what: 'where traders lodge' },
		terrace:	{ envelopes: [ 'open' ], what: 'a ledge before a dwarven home cut high in the wall, its stair down to the lanes' },
		// ---- The Massive's (js/massive.js, js/organizeMassive.js); its ossuary is the dungeons', above ----
		hub:				{ envelopes: [ 'open' ], what: 'the Massive\'s hub, the masses round it' },
		'puzzle district':	{ envelopes: [ 'open' ], what: 'a raised district of broken columns, some laddered' },
		'rising platforms':	{ envelopes: [ 'open' ], what: 'the strip: platforms each a block higher' },
		shore:				{ envelopes: [ 'open' ], what: 'the sunken water and its shore' },
		maze:				{ envelopes: [ 'open' ], what: 'a maze in the air, its heart to find (js/spaceKinds.js, SpaceKinds.maze)' },
		'entry tunnel':		{ envelopes: [ 'carved' ], what: 'the Massive\'s way in, the way to town in its wall' },
		'side room':		{ envelopes: [ 'carved' ], what: 'a room off the entry\'s descent' },
		// ---- A region's (js/organizeRegion.js), and a town's mouth back to its region ----
		'valley floor':		{ envelopes: [ 'open' ], what: 'a region\'s open ground, a bank of its river' },
		river:				{ envelopes: [ 'open' ], what: 'a region\'s river, its channel brimming to its banks' },
		'gate mouth':		{ envelopes: [ 'carved' ], what: 'a mouth cut into a cavern\'s wall, a gate to another area at its back (js/gates.js)' },
		// ---- A Test Box's (js/box.js) ----
		test:		{ envelopes: [ 'carved' ], what: 'a Test Box\'s inside, as its spec lays it' },
		'test room':	{ envelopes: [ 'open' ], what: 'a room a Test Box\'s spec names' },
	};

	let Fields = [ 'envelopes', 'room', 'dress', 'by', 'what' ];
	let Envelopes = [ 'carved', 'built', 'open' ];
	for( let name in Purposes ) {
		let p = Purposes[name];
		for( let k in p ) if( !Fields.includes(k) ) throw new Error( 'Purposes.'+name+' has '+k+', not one of '+Fields.join(', ')+' (js/purposes.js)' );
		if( !Array.isArray(p.envelopes) || !p.envelopes.length || p.envelopes.some( e => !Envelopes.includes(e) ) ) throw new Error( 'Purposes.'+name+'.envelopes must list some of '+Envelopes.join(', ')+', not '+JSON.stringify(p.envelopes) );
		for( let theme in p.by || {} ) for( let k in p.by[theme] ) if( k != 'room' && k != 'dress' ) throw new Error( 'Purposes.'+name+'.by.'+theme+' has '+k+', not room or dress' );
	}

	// The purpose of that name: Purposes', or a town venue's, made as built or open by its form. A
	// name neither knows throws.
	let purposeOf = (name) => {
		if( Purposes[name] ) {
			let v = window.TownVenues && TownVenues[name], e = v && ( v.form == 'building' ? 'built' : 'open' );
			if( e && !Purposes[name].envelopes.includes(e) ) throw new Error( 'Purposes.'+name+' is a town venue too, '+e+', which its envelopes don\'t list (js/purposes.js)' );
			return Purposes[name];
		}
		let v = window.TownVenues && TownVenues[name];
		if( !v ) throw new Error( 'Purposes: no purpose '+name+' (js/purposes.js), nor a town venue of that id (js/townVenues.js)' );
		if( v.form != 'building' && v.form != 'open' ) throw new Error( 'Purposes: the venue '+name+' is of form '+v.form+', neither building nor open (js/townVenues.js)' );
		return Purposes[name] = { envelopes: [ v.form == 'building' ? 'built' : 'open' ], what: v.name+' (a venue, js/townVenues.js)' };
	};

	// A theme's purposes, for one layer (room or dress): each its recipe names (StoryPlans.<theme>.purposes,
	// every role's), that layer of it, the theme's own where by says. As RoomThemes.<theme>.purposes and
	// DressThemes.<theme>.purposes were.
	let view = (theme,layer) => {
		let plan = StoryPlans[theme];
		if( !plan ) throw new Error( 'Purposes.view: no theme '+theme+' in StoryPlans (js/story.js)' );
		let out = {};
		for( let role in plan.purposes ) for( let name in plan.purposes[role] ) {
			let p = Purposes[name];
			if( !p ) throw new Error( 'Purposes: no '+name+', which StoryPlans.'+theme+'.purposes.'+role+' names (js/purposes.js)' );
			let own = p.by && p.by[theme] && p.by[theme][layer];
			let part = own || p[layer];
			if( !part ) throw new Error( 'Purposes.'+name+' has no '+layer+', which a '+theme+' room of it needs (js/purposes.js)' );
			out[name] = part;
		}
		return out;
	};
	let style = (name) => { if( !Styles[name] ) throw new Error( 'Styles: no style '+name+' (js/purposes.js): '+Object.keys(Styles).join(', ') ); return Styles[name]; };
	// A theme's palette (CarvePalettes) as builders of that style build: their block rules after the
	// theme's plain ones, before its rules for a purpose or for ruin; their door mix.
	let palette = (pal,builders) => {
		let b = style( builders ).builders;
		if( !b.blocks && !b.doorMix ) return pal;
		let plain = pal.blocks.filter( r => r.purpose === undefined && r.dilapidated === undefined ), rest = pal.blocks.filter( r => !plain.includes(r) );
		return Object.assign( {}, pal, { blocks: plain.concat( b.blocks || [], rest ), doorMix: b.doorMix || pal.doorMix, builders: builders } );
	};
	// A theme's rooms (RoomThemes) as builders of that style plan them (builders.rooms).
	let roomTheme = (theme,builders) => {
		let o = style( builders ).builders.rooms;
		if( !o ) return theme;
		let rooms = Object.assign( {}, theme.rooms ), low = Object.assign( {}, theme.low );
		for( let role of o.roles ) {
			let r = theme.rooms[role];
			if( !r ) throw new Error( 'Styles.'+builders+'.builders.rooms names role '+role+', which RoomThemes.'+theme.name+'.rooms hasn\'t' );
			rooms[role] = Object.assign( {}, r, {
				ceilings: o.ceilings || r.ceilings,
				optional: [ ...new Set( r.optional.concat( o.optional || [] ) ) ],
				chance: Object.assign( {}, r.chance, o.chance ),
			} );
			if( o.low !== undefined && low[role] !== undefined ) low[role] = o.low;
		}
		return Object.assign( {}, theme, { rooms: rooms, low: low, builders: builders } );
	};

	return {
		Purposes: { table: Purposes, of: purposeOf, view: view },
		Styles: { table: Styles, of: style, palette: palette, roomTheme: roomTheme },
	};
});
