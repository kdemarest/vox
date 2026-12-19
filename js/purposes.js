Module.add('purposes',function() {

	// Purposes (design.md, Composing areas; M4, 9 Dec 2026): what a space is for, one table for every
	// area: a dungeon's rooms, a town's districts and buildings, the Massive's districts, a Test Box's
	// spaces. Each space of a composition (js/compose.js, Space) names its purpose here, and the
	// composition's check refuses one that isn't, or one in an envelope its purpose doesn't allow.
	//
	// A purpose:
	//   tags       which of Tags it is, one or more: what the tables' updates pick rows by (js/tables.js; a frozen
	//              area's shops get a hearth: { tags: 'shop' })
	//   envelopes  the envelopes a space of it may have (carved, built, open)
	//   room       a dungeon room's plan for it (js/room.js, planRoom): shapes, ceilings, defining, want,
	//              drop, light, stubs
	//   dress      a dungeon room's dressing for it (js/dress.js): props, walls, kinds, runner; lives, { kind, n: [ least, most ] },
	//              what lives in a space of it whatever the theme's creatures (a pasture's chickens: Ken, 16 Dec 2026, d5),
	//              laid in a dungeon room's dressing (js/dress.js) and in a town's district of it (js/entities.js, livestock)
	//              sleeps, a home's: { n, more, each }: its must sleeps n; a household past n gets a more (a piece) for each
	//              each more of them (a house's bunk beds: Ken, 18 Dec 2026, v3; Dressing.mustOf, js/town.js passes the
	//              household's size)
	//   by         a theme's own room or dress, each in place of the purpose's whole (a cistern's shrine)
	//   what       a word on it, where no table above says
	//   stall      where it stands instead of a space of its own: a kind of the market's placed districts (js/roomDistricts.js,
	//              DistrictKinds), furnished as that is (the visiting traders' caravans: js/town.js checks it names one)
	//   sheathed   why a room of it is only ever carved (js/standingRoom.js; Ken, 12 Dec 2026: a Massive takes "nearly
	//              any room without a sheath of wall"): every other purpose with a room plan may stand open or be a
	//              building, and so its envelopes take open and built too (below)
	// Which purposes a dungeon of a theme has is its recipe's (StoryPlans.<theme>.purposes, js/story.js,
	// by role), so RoomThemes and DressThemes hold none: each theme's view is made here (Purposes.view).
	// A town's venues (js/townVenues.js, community's) each have a purpose of their id, its furnishing vox's; one
	// whose id is a dungeon's purpose too (a library, barracks) is that purpose, built as well as carved. How a
	// town lays its kinds out is the town's (js/town.js, Kinds), and the Massive's districts the Massive's.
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

	// A town's room plan (TownPurposes below): a room as wide and deep as min at least (blocks of floor), walls wall
	// high (4: a doorway 3 high and its lintel), none of a dungeon's features but what it must have.
	let TownDrop = [ 'pool', 'pilasters', 'columns', 'dais', 'niches', 'chasm', 'balcony', 'bonework', 'boneCorners' ];
	let townRoom = (min,wall) => ( { min: min, wall: wall || 4, drop: TownDrop, light: 1 } );
	let Purposes = {
		// ---- A dungeon's rooms, by theme (StoryPlans purposes names which) ----
		vestibule: { tags: [ 'dungeon' ],
			sheathed: 'an entrance hall: its walls and doorways are what it is',
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 1 ], kinds: { cloakroom: 1 } } },
			dress: { props: { URN: 1 }, walls: 30 },
		},
		// Bones stacked on its walls first, then niches where the walls are free. A crate rare, here and in a
		// tomb (Ken, 1 Dec 2026: dead flesh for ghouls, js/play.js). Built: the Massive's, walled in bone.
		ossuary: { tags: [ 'dungeon' ],
			envelopes: [ 'carved', 'built' ],
			room: { want: [ 'bonework', 'boneCorners', 'niches' ], stubs: { n: [ 0, 2 ], kinds: { bones: 1 } } },
			dress: { props: { BONEPILE: 3, URN: 1, CRATE: 0.15 }, walls: 50, kinds: [ 'ghoul' ] },
		},
		guardroom: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'niches' ], light: 1, stubs: { n: [ 0, 2 ], kinds: { armoury: 1 } } },
			dress: { props: { RACK: 3, TABLE: 1, BARREL: 1 }, walls: 60 },
		},
		library: { tags: [ 'dungeon' ],
			envelopes: [ 'carved', 'built' ],	// built: a town's venue of that id (js/townVenues.js)
			room: { drop: [ 'niches', 'balcony' ], shapes: { rectangle: 3, L: 1, gallery: 1 }, stubs: { n: [ 0, 2 ], kinds: { reading: 1 } } },
			dress: { props: { BOOKSHELF: 1 }, walls: 85, kinds: [ 'ghost' ] },
		},
		barracks: { tags: [ 'dungeon' ],
			envelopes: [ 'carved', 'built' ],	// built: a town's venue of that id (js/townVenues.js)
			room: { drop: [ 'niches' ], shapes: { rectangle: 2, L: 1 }, stubs: { n: [ 0, 2 ], kinds: { store: 1 } } },
			dress: { props: { BED: 4, RACK: 1, BARREL: 1 }, walls: 70 },
		},
		shrine: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { defining: [ 'dais' ], shapes: { round: 3, cross: 2, rectangle: 1 }, ceilings: { dome: 3, barrel: 1 }, stubs: { n: [ 1, 2 ], kinds: { vestry: 2, antiquities: 1 } } },
			dress: { props: { ALTAR: 1, URN: 2 }, walls: 30, runner: true, kinds: [ 'ghoul', 'wraith' ] },
			by: {
				cistern: { room: { defining: [ 'dais' ], shapes: { round: 2, rectangle: 1 }, ceilings: { dome: 1 }, stubs: { n: [ 1, 2 ], kinds: { vestry: 2, antiquities: 1 } } }, dress: { props: { ALTAR: 1, URN: 2 }, walls: 30, runner: true, kinds: [ 'drowned priest', 'drowned one' ] } },
			},
		},
		treasury: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { want: [ 'dais' ], stubs: { n: [ 0, 2 ], kinds: { strongroom: 1 } } },
			dress: { props: { URN: 2, CRATE: 1 }, walls: 50 },
		},
		tomb: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 2 ], kinds: { dressing: 1, linens: 1, antiquities: 1 } } },
			dress: { props: { URN: 2, BONEPILE: 1, CRATE: 0.1 }, walls: 40, runner: true },
		},
		// The way home's room in every theme (Ken, 3 Dec 2026, l3: "nope it is a foyer."; js/story.js,
		// HomePurposes): a modest, tidy entrance hall, a step brighter, plain walls, a bench or two and
		// maybe a table, nothing to loot.
		foyer: { tags: [ 'dungeon' ],
			sheathed: 'the way home\'s hall: its walls and doorways are what it is',
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ], light: 1, stubs: { n: [ 0, 1 ], kinds: { cloakroom: 1 } } },
			dress: { props: { BENCH: 3, TABLE: 1 }, walls: 25 },
			by: {
				crypt: { room: { drop: [ 'niches' ], light: 1, shapes: { rectangle: 1 }, stubs: { n: [ 0, 1 ], kinds: { cloakroom: 1 } } } },
				cistern: { room: { drop: [ 'pool' ], light: 1, shapes: { rectangle: 1 }, stubs: { n: [ 0, 1 ], kinds: { cloakroom: 1 } } } },
			},
		},
		outfall: { tags: [ 'dungeon' ],
			sheathed: 'where a sewer\'s water leaves through its wall',
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { BARREL: 1 }, walls: 20 },
		},
		junction: { tags: [ 'dungeon' ],
			sheathed: 'where halls cross: nothing without them',
			envelopes: [ 'carved' ],
			room: { shapes: { cross: 3, T: 2, round: 1 }, ceilings: { barrel: 1, dome: 1 } },
			dress: { props: { BARREL: 1, CRATE: 1 }, walls: 25 },
		},
		sluice: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { want: [ 'pool' ], stubs: { n: [ 0, 2 ], kinds: { 'sluice store': 1 } } },
			dress: { props: { BARREL: 1 }, walls: 20 },
		},
		'rat nest': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ] },
			dress: { props: { NEST: 3, BONEPILE: 1 }, walls: 70, kinds: [ 'giant rat', 'giant rat', 'rat swarm' ] },
		},
		'smugglers\' den': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ], light: 1, stubs: { n: [ 0, 2 ], kinds: { store: 1 } } },
			dress: { props: { CRATE: 3, BARREL: 2, SACK: 2, TABLE: 1 }, walls: 80, kinds: [ 'smuggler', 'cutthroat' ] },
		},
		storeroom: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ], stubs: { n: [ 0, 2 ], kinds: { store: 1 } } },
			dress: { props: { CRATE: 2, BARREL: 2, SACK: 1 }, walls: 75 },
			by: {
				cistern: { dress: { props: { CRATE: 2, BARREL: 2 }, walls: 70 } },
			},
		},
		lair: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { want: [ 'pool' ] },
			dress: { props: { NEST: 2, BONEPILE: 1 }, walls: 50 },
		},
		gatehouse: { tags: [ 'dungeon' ],
			sheathed: 'a gate\'s: nothing without its walls',
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 1 ], kinds: { store: 1 } } },
			dress: { props: { BARREL: 1 }, walls: 20 },
		},
		reservoir: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { want: [ 'columns', 'pool' ], shapes: { gallery: 2, rectangle: 2, round: 1 } },
			dress: { props: { URN: 1 }, walls: 15 },
		},
		'pump room': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'pool' ], light: 1, stubs: { n: [ 0, 2 ], kinds: { 'sluice store': 1 } } },
			dress: { props: { WHEEL: 2, BARREL: 1, CRATE: 1 }, walls: 60, kinds: [ 'drowned one', 'clockwork guardian' ] },
		},
		'filter beds': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { want: [ 'pool' ] },
			dress: { props: { URN: 1, SACK: 1 }, walls: 25 },
		},
		'drowned hall': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { want: [ 'columns', 'pool' ] },
			dress: { props: { URN: 1 }, walls: 15 },
		},
		mouth: { tags: [ 'dungeon' ],
			sheathed: 'a cave\'s way in: its walls are the rock',
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { MUSHROOM: 1, BONEPILE: 1 }, walls: 25 },
		},
		grotto: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { want: [ 'pool' ] },
			dress: { props: { MUSHROOM: 2, stalagmites: 2 }, walls: 40 },
		},
		'mushroom garden': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'chasm' ] },
			dress: { props: { MUSHROOM: 1 }, walls: 90, kinds: [ 'myconid', 'giant slug' ] },
		},
		'bat roost': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { BONEPILE: 1, stalagmites: 1 }, walls: 40, kinds: [ 'giant bat', 'giant bat', 'cave spider' ] },
		},
		camp: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'chasm', 'pool' ], light: 1, stubs: { n: [ 0, 1 ], kinds: { store: 1 } } },
			dress: { props: { CRATE: 1, SACK: 2, BED: 2, BARREL: 1 }, walls: 70, kinds: [ 'goblin', 'goblin archer' ] },
		},
		'ore vein': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { ORE: 3, CRATE: 1 }, walls: 60, kinds: [ 'kobold miner', 'goblin' ] },
		},
		chasm: { tags: [ 'dungeon' ],
			sheathed: 'its chasm needs the rock under a dungeon',
			envelopes: [ 'carved' ],
			room: { want: [ 'chasm' ], drop: [ 'pool' ] },
			dress: { props: { stalagmites: 1 }, walls: 30, kinds: [ 'giant bat', 'cave spider' ] },
		},
		den: { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { BONEPILE: 2, NEST: 1 }, walls: 50 },
		},
		adit: { tags: [ 'dungeon' ],
			sheathed: 'a mine\'s way in: its walls are the rock',
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 1 ], kinds: { 'tool store': 1 } } },
			dress: { props: { CRATE: 1, BARREL: 1 }, walls: 25 },
		},
		gallery: { tags: [ 'dungeon' ],
			sheathed: 'a mine\'s tunnel: its walls are the rock',
			envelopes: [ 'carved' ],
			room: { stubs: { n: [ 0, 1 ], kinds: { 'ore store': 1 } } },
			dress: { props: { ORE: 2, CRATE: 1, BARREL: 1 }, walls: 40 },
		},
		'tool store': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'chasm', 'balcony' ], light: 1, stubs: { n: [ 0, 2 ], kinds: { 'tool store': 1 } } },
			dress: { props: { RACK: 2, CRATE: 2, BARREL: 1, SACK: 1 }, walls: 75 },
		},
		'ore face': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'balcony' ] },
			dress: { props: { ORE: 3, CRATE: 1, SACK: 1 }, walls: 70, kinds: [ 'kobold miner', 'kobold miner', 'goblin' ] },
		},
		// The winch over its shaft.
		'winch room': { tags: [ 'dungeon' ],
			sheathed: 'its winch stands over a shaft in the rock',
			envelopes: [ 'carved' ],
			room: { want: [ 'chasm' ], drop: [ 'columns' ] },
			dress: { props: { WHEEL: 2, BARREL: 1, CRATE: 1 }, walls: 50 },
		},
		'miners\' bunks': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: { drop: [ 'chasm', 'columns' ], light: 1, shapes: { rectangle: 2, L: 1 }, stubs: { n: [ 0, 2 ], kinds: { store: 1 } } },
			dress: { props: { BED: 4, TABLE: 1, BARREL: 1 }, walls: 70, kinds: [ 'goblin', 'kobold miner' ] },
		},
		'deep working': { tags: [ 'dungeon' ],
			envelopes: [ 'carved' ],
			room: {},
			dress: { props: { ORE: 2, BONEPILE: 1, CRATE: 1 }, walls: 50 },
		},
		// ---- The mines' own (js/organizeMine.js; Ken, 9–10 Dec 2026): dug, not laid out, so no room plan ----
		landing:			{ tags: [ 'mine' ], envelopes: [ 'carved' ], dress: { props: { CRATE: 2, BARREL: 1, WHEEL: 1 }, walls: 30 }, what: 'a level\'s shaft station, where its ladder and lift arrive; never an entity in it' },
		crossing:			{ tags: [ 'mine' ], envelopes: [ 'carved' ], dress: { props: { CRATE: 1, SACK: 1, ORE: 1 }, walls: 15 }, what: 'a small room where a mine\'s tunnels meet' },
		compartment:		{ tags: [ 'mine' ], envelopes: [ 'carved' ], dress: { props: { CRATE: 3, BARREL: 2, SACK: 2, RACK: 1 }, walls: 90 }, what: 'a storage compartment off a tunnel, behind a door (the mines\' only doors)' },
		'salt chamber':		{ tags: [ 'mine' ], envelopes: [ 'carved' ], dress: { props: { SACK: 2, CRATE: 1, BARREL: 1 }, walls: 10 }, what: 'a salt mine\'s big chamber, cut room and pillar' },
		vault:				{ tags: [ 'mine' ], envelopes: [ 'carved' ], dress: { props: { URN: 2, CRATE: 1 }, walls: 40 }, what: 'an ancient mine\'s sealed store' },
		// ---- A town's districts and buildings (js/town.js), each a standing room of its purpose (js/standingRoom.js;
		// Ken, 12 Dec 2026: "all of the town's districts should have absolutely just be another sheathless room"),
		// a building built, an open place open, a pen fenced; the venues' (js/townVenues.js, community's) by their
		// ids. What each must have (dress.must) is what one goes there for; the rest by chance along its walls. ----
		plaza:		{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [12,12] ), dress: { props: {}, walls: 0 }, what: 'a paved square; the main one the town\'s hub, its gates round its edge and its sun over it: nothing stands in it' },
		square:		{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [8,8] ), dress: { must: [ 'statue' ], props: { BENCH: 2, URN: 1 }, walls: 40 }, what: 'a town\'s second plaza, its statue in the middle' },
		// Its stalls its placed districts (js/roomDistricts.js, DistrictKinds): a stall for each visiting trader (js/town.js,
		// Traders), a small shop or two, small sellers.
		market:		{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: Object.assign( townRoom( [12,12] ), { places: { trader: [3,3], shop: [1,2], small: [4,7] } } ), dress: { props: { CRATE: 2, BARREL: 2, SACK: 2 }, walls: 30 }, what: 'stalls packed on sand, crates and barrels round its edge' },
		// The visiting traders' (Ken, 18 Dec 2026, v1: "no venue gaps"): community's caravans, of goods or of food, each at a
		// trader's stall of the market (stall: a placed district's kind, js/roomDistricts.js, DistrictKinds), furnished as
		// that stall is, so no room plan or dressing of their own.
		caravan:	{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], stall: 'trader', what: 'a visiting trader\'s stall in the market: a counter, crates and barrels of goods' },
		foodCaravan: { tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], stall: 'trader', what: 'a visiting food trader\'s stall in the market: a counter, crates and barrels of preserves' },
		// The hunters' yard (v1), at the town's edge, by the way out to the caves they hunt in.
		hunting:	{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [7,7] ), dress: { must: [ 'RACK', 'RACK', 'TABLE', 'BARREL' ], props: { SACK: 2, CRATE: 1, BARREL: 1 }, walls: 40 }, what: 'the hunters\' yard at the edge of town: racks of spears, a table where the catch is dressed, barrels of salted meat' },
		gardens:	{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [6,6] ), dress: { props: { MUSHROOM: 3, BENCH: 1, URN: 1 }, walls: 50 }, what: 'mossy ground, glowing fungus along its edges' },
		garden:		{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [6,6] ), dress: { rows: 'MUSHROOM', props: { SACK: 1, BARREL: 1 }, walls: 20 }, what: 'a gardener\'s gardens: rows of fungus' },
		lot:		{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [6,6] ), dress: { props: { CRATE: 1, BARREL: 1, SACK: 1 }, walls: 15 }, what: 'an empty lot, some junk at its edges' },
		peddlerWagon: { tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [6,6] ), dress: { must: [ 'peddler\'s wagon' ], props: { CRATE: 2, BARREL: 1, SACK: 1 }, walls: 40 }, what: 'a lot where a peddler\'s wagon stands' },
		park:		{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [10,10] ), dress: { must: [ 'fountain', 'kept hive', 'kept hive' ], props: { BENCH: 3, URN: 1, MUSHROOM: 1 }, walls: 50 }, what: 'the town\'s park, its fountain and its kept hives (the candles\' wax is theirs)' },
		well:		{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [5,5] ), dress: { must: [ 'well' ], props: { BARREL: 1 }, walls: 20 }, what: 'the town\'s well (a cavern has no river or lake)' },
		farm:		{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [10,8] ), dress: { rows: 'MUSHROOM', props: { SACK: 2, BARREL: 1, CRATE: 1 }, walls: 15 }, what: 'fungus fields under the magic sun, in rows' },
		trainingGrounds: { tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], room: townRoom( [7,7] ), dress: { must: [ 'training dummy', 'training dummy', 'RACK' ], props: { RACK: 1, BARREL: 1 }, walls: 30 }, what: 'the watch\'s training grounds, by the barracks' },
		pasture:	{ tags: [ 'town', 'outdoors' ], envelopes: [ 'fenced' ], room: townRoom( [8,8] ), dress: { lives: { kind: 'chicken', n: [ 5, 7 ] }, props: { BARREL: 1, SACK: 2 }, walls: 30 }, what: 'a pen, chickens in it, a trough and feed' },
		shack:		{ tags: [ 'town', 'home' ], envelopes: [ 'built' ], room: townRoom( [5,6] ), dress: { must: [ 'BED', 'TABLE', 'chair', 'hearth' ], props: { BARREL: 2, CRATE: 1, SACK: 2, cupboard: 1, 'wall shelf': 1 }, walls: 70 }, what: 'a plank shack for two: a bed, a table and chair, a hearth, their stores' },
		house:		{ tags: [ 'town', 'home' ], envelopes: [ 'built' ], room: townRoom( [7,8] ), dress: { must: [ 'double bed', 'BED', 'TABLE', 'chair', 'chair', 'BENCH', 'hearth', 'cupboard', 'rug' ], sleeps: { n: 4, more: 'bunk bed', each: 2 }, props: { BARREL: 2, CRATE: 1, SACK: 1, BOOKSHELF: 1, 'wall shelf': 2, RACK: 0.5 }, walls: 70 }, what: 'a brick house for four: the parents\' bed and the children\'s, a table, chairs and a bench, a hearth, a cupboard, a rug, their stores' },
		mansion:	{ tags: [ 'town', 'home' ], envelopes: [ 'built' ], room: townRoom( [10,12], 5 ), dress: { must: [ 'double bed', 'BED', 'BED', 'TABLE', 'TABLE', 'chair', 'chair', 'BENCH', 'BOOKSHELF', 'hearth', 'cupboard', 'rug' ], props: { URN: 2, BOOKSHELF: 1, chair: 1, 'wall shelf': 1, BARREL: 1 }, walls: 60 }, what: 'a stone mansion for six' },
		palace:		{ tags: [ 'town', 'home' ], envelopes: [ 'built' ], room: townRoom( [12,14], 6 ), dress: { must: [ 'statue', 'rug', 'writing desk', 'TABLE', 'TABLE', 'chair', 'chair', 'chair', 'BENCH', 'BOOKSHELF', 'hearth', 'double bed', 'BED', 'BED', 'cupboard' ], props: { URN: 3, BOOKSHELF: 1, RACK: 1, 'wall shelf': 1 }, walls: 60 }, what: 'the ruler\'s mansion: a hall with a statue and a rug, the planner\'s desk, a hearth, the household\'s beds' },
		estate:		{ tags: [ 'town', 'home' ], envelopes: [ 'built' ], room: townRoom( [10,12], 5 ), dress: { must: [ 'writing desk', 'TABLE', 'chair', 'chair', 'BENCH', 'BOOKSHELF', 'hearth', 'double bed', 'BED', 'cupboard', 'rug' ], props: { URN: 2, BOOKSHELF: 1, BARREL: 1, 'wall shelf': 1 }, walls: 60 }, what: 'a noble\'s mansion' },
		inn:		{ tags: [ 'town', 'lodging' ], envelopes: [ 'built' ], room: townRoom( [12,14], 5 ), dress: { must: [ 'counter', 'brewing vat', 'hearth', 'cauldron', 'oven', 'TABLE', 'TABLE', 'TABLE', 'BENCH', 'BENCH', 'BENCH', 'BARREL', 'BARREL', 'BED', 'BED', 'BED' ], props: { BARREL: 2, CRATE: 1, SACK: 1, chair: 2, 'wall shelf': 1 }, walls: 70 }, what: 'where traders lodge: tables and benches, the barrels, a bed for each trader' },
		tavern:		{ tags: [ 'town', 'lodging' ], envelopes: [ 'built' ], room: townRoom( [12,14], 5 ), dress: { must: [ 'counter', 'brewing vat', 'hearth', 'cauldron', 'oven', 'TABLE', 'TABLE', 'TABLE', 'BENCH', 'BENCH', 'BENCH', 'BARREL', 'BARREL', 'BED', 'BED', 'BED' ], props: { BARREL: 2, CRATE: 1, SACK: 1, chair: 2, 'wall shelf': 1 }, walls: 70 }, what: 'the inn\'s tavern (community\'s): its bartender\'s barrels and vat, tables, benches, the traders\' beds' },
		grocery:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [6,6] ), dress: { must: [ 'counter', 'SACK', 'SACK', 'BARREL', 'CRATE', 'CRATE' ], props: { SACK: 2, BARREL: 2, CRATE: 2, 'wall shelf': 1 }, walls: 90 }, what: 'a grocer\'s: a counter, sacks, barrels and crates of food' },
		builder:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [8,6] ), dress: { must: [ 'workbench', 'workbench', 'CRATE' ], props: { CRATE: 2, BARREL: 1, SACK: 1, RACK: 1 }, walls: 70 }, what: 'a builder\'s workshop: workbenches, timber and tools' },
		studio:		{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [5,6] ), dress: { must: [ 'easel', 'TABLE' ], props: { CRATE: 1, URN: 2, BENCH: 1 }, walls: 60 }, what: 'an artist\'s studio' },
		theater:	{ tags: [ 'town', 'public' ], envelopes: [ 'built' ], room: townRoom( [12,10], 6 ), dress: { must: [ 'stage', 'BENCH', 'BENCH', 'BENCH', 'BENCH' ], props: { BENCH: 2, URN: 1, CRATE: 1 }, walls: 60 }, what: 'a theater: a stage, benches' },
		bloomery:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [7,7] ), dress: { must: [ 'bloomery furnace', 'anvil', 'ORE' ], props: { ORE: 1, CRATE: 1, BARREL: 1, SACK: 1 }, walls: 60 }, what: 'a bloomery: a furnace, an anvil, ore' },
		brewery:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [8,6] ), dress: { must: [ 'brewing vat', 'brewing vat', 'cauldron', 'BARREL', 'BARREL', 'BARREL' ], props: { BARREL: 3, SACK: 2 }, walls: 80 }, what: 'a brewery: vats, a cauldron for the wort, barrels, sacks of grain' },
		clothier:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [7,5] ), dress: { must: [ 'counter', 'spinning wheel', 'loom', 'TABLE' ], props: { CRATE: 1, SACK: 2, chair: 1, RACK: 1, 'wall shelf': 1 }, walls: 70 }, what: 'a clothier\'s: a counter, a spinning wheel, a loom, a cutting table, bolts and wool' },	// the loom: Ken, 13 Dec 2026, "go ahead and put it in the clothier. I'll see how I feel about it"
		armorer:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [7,7], 5 ), dress: { must: [ 'counter', 'forge', 'armorer\'s anvil', 'RACK', 'RACK' ], props: { BARREL: 1, CRATE: 1 }, walls: 60 }, what: 'an armorer\'s: a counter, a forge, an anvil, racks of arms' },
		bowyery:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [7,5] ), dress: { must: [ 'counter', 'bow rack', 'bow rack', 'workbench' ], props: { CRATE: 1, RACK: 1, BARREL: 1 }, walls: 60 }, what: 'a bowyer\'s: a counter, bow racks, a workbench' },
		jeweler:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [5,5] ), dress: { must: [ 'jeweler\'s bench', 'counter', 'chair' ], props: { URN: 2, CRATE: 1, 'wall shelf': 1 }, walls: 60 }, what: 'a jeweler\'s: a bench, a display table' },
		glassBlower: { tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [7,7] ), dress: { must: [ 'counter', 'glass furnace', 'TABLE' ], props: { SACK: 2, CRATE: 1, URN: 1, 'wall shelf': 1 }, walls: 60 }, what: 'a glassworks: a counter, a furnace, a table, sacks of sand' },
		// Community's, since 12 Dec 2026 (a quest about enchanting or alchemy gives a town one; its dataAspect.js):
		// furnished as a placeholder from what vox has, until their own furniture is made (design.md, the placeholder plan).
		enchantery:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [5,5] ), dress: { must: [ 'counter', 'TABLE', 'chair' ], props: { URN: 2, BOOKSHELF: 1, 'wall shelf': 1 }, walls: 60 }, what: 'an enchanter\'s: a counter, a working table (a placeholder\'s furnishing)' },
		apothecary:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [5,5] ), dress: { must: [ 'counter', 'cauldron', 'TABLE' ], props: { URN: 3, 'wall shelf': 2, CRATE: 1 }, walls: 60 }, what: 'an alchemist\'s: a counter, a cauldron, jars (a placeholder\'s furnishing)' },
		saltworks:	{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [7,7] ), dress: { must: [ 'salt pan', 'SACK', 'BARREL' ], props: { SACK: 2, BARREL: 1, CRATE: 1 }, walls: 60 }, what: 'the saltworks: a salt pan, sacks of salt' },
		smithy:		{ tags: [ 'town', 'shop' ], envelopes: [ 'built' ], room: townRoom( [7,7], 5 ), dress: { must: [ 'forge', 'anvil', 'RACK' ], props: { BARREL: 1, CRATE: 1, ORE: 1 }, walls: 60 }, what: 'a smithy: a forge, an anvil, a rack of tools' },
		school:		{ tags: [ 'town', 'public' ], envelopes: [ 'built' ], room: townRoom( [8,8] ), dress: { must: [ 'writing desk', 'TABLE', 'TABLE', 'BENCH', 'BENCH', 'BOOKSHELF' ], props: { BOOKSHELF: 1, chair: 2, 'wall shelf': 1, CRATE: 1 }, walls: 60 }, what: 'a school: the teacher\'s desk, tables and benches, books' },
		temple:		{ tags: [ 'town', 'public' ], envelopes: [ 'built' ], room: townRoom( [10,12], 6 ), dress: { must: [ 'altar', 'BENCH', 'BENCH', 'BENCH', 'BENCH', 'URN', 'URN' ], props: { URN: 1, BENCH: 1 }, walls: 50, runner: true }, what: 'a temple: an altar, pews, urns, a runner' },
		scriptorium: { tags: [ 'town', 'public' ], envelopes: [ 'built' ], room: townRoom( [7,5] ), dress: { must: [ 'writing desk', 'writing desk', 'BOOKSHELF' ], props: { BOOKSHELF: 2, 'wall shelf': 2, CRATE: 1 }, walls: 70 }, what: 'a scriptorium: desks, shelves of books' },
		doctor:		{ tags: [ 'town', 'public' ], envelopes: [ 'built' ], room: townRoom( [7,5] ), dress: { must: [ 'sickbed', 'sickbed', 'TABLE', 'cauldron' ], props: { URN: 2, BOOKSHELF: 1, 'wall shelf': 2, chair: 1 }, walls: 60 }, what: 'a doctor\'s: sickbeds, a table, a cauldron for the brews, jars on shelves' },
		hospital:	{ tags: [ 'town', 'public' ], envelopes: [ 'built' ], room: townRoom( [12,8] ), dress: { must: [ 'sickbed', 'sickbed', 'sickbed', 'sickbed', 'TABLE', 'URN' ], props: { URN: 2, BOOKSHELF: 1, CRATE: 1 }, walls: 60 }, what: 'a hospital: rows of sickbeds' },
		terrace:	{ tags: [ 'town', 'outdoors' ], envelopes: [ 'open' ], what: 'a ledge before a dwarven home cut high in the wall, its stair down to the lanes' },
		// ---- The Massive's (js/massive.js, js/organizeMassive.js); its ossuary is the dungeons', above ----
		hub:				{ tags: [ 'massive' ], envelopes: [ 'open' ], what: 'the Massive\'s hub, the masses round it' },
		'puzzle district':	{ tags: [ 'massive' ], envelopes: [ 'open' ], what: 'a raised district of broken columns, some laddered' },
		'rising platforms':	{ tags: [ 'massive' ], envelopes: [ 'open' ], what: 'the strip: platforms each a block higher' },
		shore:				{ tags: [ 'massive' ], envelopes: [ 'open' ], what: 'the sunken water and its shore' },
		maze:				{ tags: [ 'massive' ], envelopes: [ 'open' ], what: 'a maze in the air, its heart to find (js/spaceKinds.js, SpaceKinds.maze)' },
		'entry tunnel':		{ tags: [ 'massive' ], envelopes: [ 'carved' ], what: 'the Massive\'s way in, the way to town in its wall' },
		'side room':		{ tags: [ 'massive' ], envelopes: [ 'carved' ], what: 'a room off the entry\'s descent' },
		// ---- A region's (js/organizeRegion.js), and a town's mouth back to its region ----
		'valley floor':		{ tags: [ 'region' ], envelopes: [ 'open' ], what: 'a region\'s open ground: its trough, the valley its side valleys branch off' },
		'side valley':		{ tags: [ 'region' ], envelopes: [ 'open' ], what: 'a smaller valley off a region\'s trough, a gate at its end' },
		hump:				{ tags: [ 'region' ], envelopes: [ 'open' ], what: 'a mound of rock standing in a region\'s valley, a gate cut into one face' },
		river:				{ tags: [ 'region' ], envelopes: [ 'open' ], what: 'a region\'s river, its channel brimming to its banks' },
		'placeholder floor': { tags: [ 'region' ], envelopes: [ 'carved' ], what: 'a placeholder\'s bare floor, for a kind of area vox doesn\'t build yet, its doors round it (js/organizePlaceholder.js)' },
		'gate mouth':		{ tags: [ 'region' ], envelopes: [ 'carved' ], what: 'a mouth cut into a cavern\'s wall, a gate to another area at its back (js/gates.js)' },
		// ---- A Test Box's (js/box.js) ----
		test:		{ tags: [ 'test' ], envelopes: [ 'carved' ], what: 'a Test Box\'s inside, as its spec lays it' },
		'test room':	{ tags: [ 'test' ], envelopes: [ 'open' ], what: 'a room a Test Box\'s spec names' },
	};

	// What a purpose may be tagged (Ken, 13 Dec 2026: updates pick rows by them, so a new purpose an AI adds picks
	// up every update to its kind once tagged).
	let Tags = {
		dungeon:	'a room of a dungeon\'s theme',
		mine:		'a mine\'s own, dug',
		town:		'a town\'s district or building',
		outdoors:	'an open place: a plaza, a market, a pen',
		home:		'where a household lives',
		lodging:	'where travellers eat and sleep',
		shop:		'where something is made or sold',
		public:		'where townsfolk gather, learn, worship or are tended',
		massive:	'the Massive\'s own',
		region:		'a region\'s own',
		test:		'a Test Box\'s own',
	};
	let Fields = [ 'tags', 'envelopes', 'room', 'dress', 'by', 'what', 'sheathed', 'stall' ];
	let Envelopes = [ 'carved', 'built', 'open', 'fenced' ];	// as js/compose.js's
	// A purpose's row checked: as loaded, and again as a table's updates leave it (js/tables.js).
	let check = (name,p,where) => {
		for( let k in p ) if( !Fields.includes(k) ) throw new Error( where+': Purposes.'+name+' has '+k+', not one of '+Fields.join(', ')+' (js/purposes.js)' );
		if( !Array.isArray(p.tags) || !p.tags.length || p.tags.some( t => !Tags[t] ) ) throw new Error( where+': Purposes.'+name+'.tags must list some of '+Object.keys(Tags).join(', ')+', not '+JSON.stringify(p.tags)+' (js/purposes.js, Tags)' );
		for( let layer of [ 'room', 'dress' ] ) if( p[layer] !== undefined && ( !p[layer] || typeof p[layer] != 'object' || Array.isArray( p[layer] ) ) ) throw new Error( where+': Purposes.'+name+'.'+layer+' is '+JSON.stringify(p[layer])+', no object' );
		if( p.dress && p.dress.must !== undefined && ( !Array.isArray( p.dress.must ) || p.dress.must.some( n => typeof n != 'string' ) ) ) throw new Error( where+': Purposes.'+name+'.dress.must is '+JSON.stringify(p.dress.must)+', not a list of names' );
	};
	for( let name in Purposes ) {
		let p = Purposes[name];
		check( name, p, 'as loaded' );
		if( !Array.isArray(p.envelopes) || !p.envelopes.length || p.envelopes.some( e => !Envelopes.includes(e) ) ) throw new Error( 'Purposes.'+name+'.envelopes must list some of '+Envelopes.join(', ')+', not '+JSON.stringify(p.envelopes) );
		for( let theme in p.by || {} ) for( let k in p.by[theme] ) if( k != 'room' && k != 'dress' ) throw new Error( 'Purposes.'+name+'.by.'+theme+' has '+k+', not room or dress' );
		if( p.sheathed !== undefined && ( typeof p.sheathed != 'string' || !p.room ) ) throw new Error( 'Purposes.'+name+'.sheathed must say why, on a purpose with a room plan' );
		// A room of it may stand open, or be a building (js/standingRoom.js), unless it's sheathed: what a room is for
		// is its furnishing, not its walls (Ken, 12 Dec 2026).
		if( p.room && !p.sheathed ) for( let e of [ 'open', 'built' ] ) if( !p.envelopes.includes( e ) ) p.envelopes = p.envelopes.concat( [ e ] );
	}

	// The purpose of that name. Every venue a town stands (js/townVenues.js: form building or open) has its own,
	// by its id, in its envelope (js/town.js checks, as loaded).
	let purposeOf = (name) => {
		if( !Purposes[name] ) throw new Error( 'Purposes: no purpose '+name+' (js/purposes.js)' );
		return Purposes[name];
	};

	// A theme's purposes, for one layer (room or dress): each its recipe names (StoryPlans.<theme>.purposes,
	// every role's), that layer of it, the theme's own where by says; then every other purpose that has that
	// layer, for a standing room of it in an area of the theme (js/standingRoom.js: a library in a sewer's
	// Massive). As RoomThemes.<theme>.purposes and DressThemes.<theme>.purposes were.
	// table: the area's purposes (js/tables.js, the Purposes table as its updates left it).
	let view = (theme,layer,table) => {
		let plan = StoryPlans[theme];
		if( !plan ) throw new Error( 'Purposes.view: no theme '+theme+' in StoryPlans (js/story.js)' );
		if( !table || typeof table != 'object' || !Object.keys( table ).length ) throw new Error( 'Purposes.view: no table of purposes (the area\'s, js/tables.js) for '+theme+' '+layer );
		let out = {};
		let partOf = (name) => { let p = table[name], own = p.by && p.by[theme] && p.by[theme][layer]; return own || p[layer]; };
		for( let role in plan.purposes ) for( let name in plan.purposes[role] ) {
			if( !table[name] ) throw new Error( 'Purposes: no '+name+', which StoryPlans.'+theme+'.purposes.'+role+' names (js/purposes.js)' );
			let part = partOf( name );
			if( !part ) throw new Error( 'Purposes.'+name+' has no '+layer+', which a '+theme+' room of it needs (js/purposes.js)' );
			out[name] = part;
		}
		for( let name in table ) if( !out[name] && partOf( name ) ) out[name] = partOf( name );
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
	// A theme's rooms (RoomThemes) as builders of that style plan them (builders.rooms), in an area whose tables
	// are tables (js/tables.js): its purposes' room plans the area's (Purposes.view), and the tables kept on it, for
	// all that reads the theme after (the dressing's purposes, js/dress.js; what a room must have, js/room.js).
	let roomTheme = (theme,builders,tables) => {
		if( !tables || !tables.purposes || !tables.conditions ) throw new Error( 'Styles.roomTheme: no area tables (js/tables.js, Tables.forArea) for RoomThemes.'+theme.name );
		theme = Object.assign( {}, theme, { purposes: view( theme.name, 'room', tables.purposes ), tables: tables } );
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
		Purposes: { table: Purposes, of: purposeOf, view: view, check: check, Tags: Tags },
		Styles: { table: Styles, of: style, palette: palette, roomTheme: roomTheme },
	};
});
