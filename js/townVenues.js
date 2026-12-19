Module.add('townVenues',function() {

	// The Town's buildings and open places, and who works in them (Ken, 3 Dec 2026: building types
	// come from community, ../community, whose code moves into vox later: "the buildings that
	// specifies are the ones that we should be creating"). design.md, Towns and Areas: Town, stage 2.
	//
	// TownVenues is keyed by community's venue ids (community/dataAspect.js, each aspect's
	// venueInitHash), with community's own aspect, chance, workforceMax, district and jobs (their ids
	// and flags: mustPickFirst, useIfSingular, onePerVenue, chance), so the port can join the two by
	// id. What community doesn't say and a town of blocks needs is vox's own, and marked so:
	//   form:   'building' (walls, a roof, a doorway; js/town.js, shells), 'open' (a district one walks
	//           across), or what it is in vox instead: 'mansion' (a home of 6 and a venue: the palace,
	//           the estate), 'inn' (the tavern is the inn, where the traders lodge), 'traders' (the 3
	//           visiting traders' stalls in the market), 'gardens' (one of the town's gardens), 'lot'
	//           (a wagon in an empty lot), 'gate' (they work beyond a gate: the miners through the
	//           mines'), or null: not in a cavern town (no river, lake
	//           or fishing; vox needs.md, in community, asks for a cavern town's list);
	//   w, h:   its footprint in blocks, walls included (turned at random); the smallest, 6×6, leaves
	//           4×4 inside, room for an entity 2.8×2.8 through its doorway (3 wide, 3 high);
	//   tall:   blocks of headroom inside (4; 6 for a hall), the roof over it;
	//   floor, wall, roof: its blocks (js/dataBlocks.js); an open place's floor is flush with the lanes;
	//   letter: its letter in the ASCII map (node tools/town.js); a building's, lower case;
	//   standIns: what in it would be a 3D object of its own, each a stand-in block (STAND_IN) for now;
	//   near:   what it is sprung to, from community's district: 'market', 'wealthy' (the mansions and
	//           the main plaza), 'industrial' (the market and other industry), 'residential' (the
	//           homes), 'military' (the main plaza, whose gates open on the dungeons), 'outlier' (the
	//           homes, far off), 'any' (a plaza).
	// A fake venue of community's (isFakeVenue: the adventurers', a family's, the beggars' "around") is form
	// 'none': no place of its own, so a vox town builds nothing for it and puts no one to work at it yet.
	// A venue's people are the town's residents (TownResidents in js/town.js): each adult a job at one.
	let Building = (o) => Object.assign( { form: 'building', tall: 4 }, o );
	let TownVenues = {
		// water: a well, always; community's river and lake (most of its towns') have no place in a cavern.
		well:        { aspect: 'water', form: 'open', w: 5, h: 5, floor: 'STONE_BRICKS', letter: 'O', near: 'residential', standIns: [ 'well' ], always: true },
		river:       { aspect: 'water', form: null },
		lake:        { aspect: 'water', form: null },
		// food: the town is fed by trade (its traders, below); fields of fungus under the magic sun and a
		// pen are its own.
		farm:        { aspect: 'food', chance: 1, workforceMax: 50, form: 'open', w: 12, h: 10, floor: 'DIRT', letter: 'F', near: 'outlier', crops: 'MUSHROOMS', name: 'fungus fields',
			jobs: { farmer: { onePerVenue: true, useIfSingular: true, mustPickFirst: true }, farmHand: {} } },
		pasture:     { aspect: 'food', chance: 1, workforceMax: 20, form: 'open', w: 10, h: 10, floor: 'GRAVEL', letter: 'N', near: 'outlier', fence: 'COBBLESTONE', name: 'pen', standIns: [],
			jobs: { shepherd: {}, cowboy: {} } },
		// the hunters' yard at the town's edge (Ken, 18 Dec 2026, v1: "no venue gaps"); they hunt beyond its gates.
		hunting:     { aspect: 'food', chance: 1, workforceMax: 3, form: 'open', w: 8, h: 8, floor: 'GRAVEL', letter: 'U', near: 'outlier', name: 'hunters\' yard', standIns: [], jobs: { hunter: {} } },
		fishing:     { aspect: 'food', form: null, jobs: { fisher: {} } },
		foodCaravan: { aspect: 'food', form: 'traders', jobs: { foodTrader: {} } },
		garden:      { aspect: 'food', chance: 1, workforceMax: 5, form: 'gardens', neverPickFirst: true, jobs: { botanist: {}, beeKeeper: {} } },
		grocery:     Building( { aspect: 'food', chance: 1, workforceMax: 10, neverPickFirst: true, w: 8, h: 8, floor: 'PLANK', wall: 'PLANK', roof: 'JUNGLE_PLANKS', letter: 'g', near: 'market',
			jobs: { grocer: {} } } ),
		// building
		builder:     Building( { aspect: 'venue', chance: 1, workforceMax: 15, w: 10, h: 8, floor: 'GRAVEL', wall: 'STONE_BRICKS', roof: 'JUNGLE_PLANKS', letter: 'c', near: 'wealthy', standIns: [ 'workbench' ],
			jobs: { mason: {}, carpenter: {} } } ),
		// security: the barracks, always, by the gates; and its training grounds (community's venueAlso).
		barracks:    Building( { aspect: 'security', w: 10, h: 8, floor: 'STONE', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 'b', near: 'military', always: true, also: 'trainingGrounds',
			jobs: { captain: { onePerVenue: true }, guard: { useIfSingular: true }, medic: { chance: 0.10 } } } ),
		trainingGrounds: { aspect: 'security', form: 'open', w: 8, h: 8, floor: 'SAND', letter: 'Y', near: 'barracks', standIns: [ 'training dummy', 'training dummy' ], name: 'training grounds' },
		// entertainment: the tavern is the inn (js/town.js, Kinds.inn).
		studio:      Building( { aspect: 'entertainment', chance: 1, workforceMax: 3, w: 6, h: 8, floor: 'PLANK', wall: 'BRICK', roof: 'JUNGLE_PLANKS', letter: 'o', near: 'any', standIns: [ 'easel' ],
			jobs: { artist: {} } } ),
		tavern:      { aspect: 'entertainment', form: 'inn', always: true, jobs: { bartender: { mustPickFirst: true, onePerVenue: true }, bard: { onePerVenue: true }, server: {} } },
		theater:     Building( { aspect: 'entertainment', chance: 1, workforceMax: 8, w: 14, h: 12, tall: 6, floor: 'WOOD', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 't', near: 'any', standIns: [ 'stage' ],
			jobs: { director: { onePerVenue: true }, actor: { useIfSingular: true } } } ),
		// leadership: the palace is the first mansion, an estate the second (js/town.js, homesFor).
		palace:      { aspect: 'leadership', form: 'mansion', always: true, jobs: { ruler: { onePerVenue: true, mustPickFirst: true }, planner: { onePerVenue: true }, functionary: {}, servant: {} } },
		estate:      { aspect: 'leadership', form: 'mansion', jobs: { noble: { onePerVenue: true, mustPickFirst: true }, servant: {} } },
		// gear: the visiting traders are community's caravans; the miners go through the mines' gate.
		caravan:     { aspect: 'gear', form: 'traders', jobs: { trader: {} } },
		peddlerWagon: { aspect: 'gear', chance: 1, workforceMax: 2, form: 'lot', standIns: [ 'peddler\'s wagon' ], jobs: { peddler: {} } },
		bloomery:    Building( { aspect: 'gear', chance: 1, workforceMax: 12, w: 8, h: 8, floor: 'STONE', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 'f', near: 'industrial', standIns: [ 'bloomery furnace' ],
			jobs: { smelterForeman: { onePerVenue: true }, smelter: { useIfSingular: true } } } ),
		brewery:     Building( { aspect: 'gear', chance: 1, workforceMax: 12, w: 10, h: 8, floor: 'CRACKED_COBBLESTONE', wall: 'BRICK', roof: 'JUNGLE_PLANKS', letter: 'k', near: 'any', standIns: [ 'brewing vat' ],
			jobs: { brewer: {} } } ),
		clothier:    Building( { aspect: 'gear', chance: 1, workforceMax: 4, w: 8, h: 6, floor: 'PLANK', wall: 'BRICK', roof: 'JUNGLE_PLANKS', letter: 'y', near: 'market', standIns: [ 'spinning wheel' ],	// not a loom (Ken, 5 Dec 2026: "loom might be a big ask in a world that is kind of scroungy")
			jobs: { clothier: {}, tailor: {}, haberdasher: {}, cobbler: {} } } ),
		armorer:     Building( { aspect: 'gear', chance: 1, workforceMax: 8, w: 8, h: 8, floor: 'STONE', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 'a', near: 'market', standIns: [ 'armorer\'s anvil' ],
			jobs: { armorer: { mustPickFirst: true }, gaunter: {} } } ),
		bowyery:     Building( { aspect: 'gear', chance: 1, workforceMax: 6, w: 8, h: 6, floor: 'PLANK', wall: 'PLANK', roof: 'JUNGLE_PLANKS', letter: 'w', near: 'market', standIns: [ 'bow rack' ],
			jobs: { bowyer: { mustPickFirst: true }, fletcher: {} } } ),
		jeweler:     Building( { aspect: 'gear', chance: 1, workforceMax: 4, w: 6, h: 6, floor: 'POLISHED_STONE', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 'j', near: 'wealthy', standIns: [ 'jeweler\'s bench' ],
			jobs: { jeweler: { mustPickFirst: true }, lapidary: {} } } ),
		glassBlower: Building( { aspect: 'gear', chance: 1, workforceMax: 8, w: 8, h: 8, floor: 'STONE', wall: 'BRICK', roof: 'GRIMY_BRICKS', letter: 'v', near: 'industrial', standIns: [ 'glass furnace' ], name: 'glassworks',
			jobs: { glassBlower: {} } } ),
		// community's enchanter (12 Dec 2026: a quest about enchanting gives the town one).
		enchantery:  Building( { aspect: 'gear', chance: 0.3, workforceMax: 2, w: 6, h: 6, floor: 'POLISHED_STONE', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 'n', near: 'wealthy', standIns: [ 'enchanter\'s bench' ],
			jobs: { enchanter: {} } } ),
		// vox's own, not community's (Ken, 10 Dec 2026: rock salt "is heavy and worth little until refined
		// ... towns need a refiner"): the saltworks, every town's, where rock salt from the mines is
		// boiled down to salt at its salt pan (js/dataPieces.js, saltPan; js/play.js, refine).
		saltworks:   Building( { aspect: 'gear', always: true, w: 8, h: 8, floor: 'STONE', wall: 'BRICK', roof: 'GRIMY_BRICKS', letter: 'z', near: 'industrial', standIns: [ 'salt pan' ],
			jobs: { saltBoiler: { onePerVenue: true, mustPickFirst: true }, saltHand: {} } } ),
		mine:        { aspect: 'gear', chance: 1, workforceMax: 40, form: 'gate', gate: 'mines', jobs: { mineForeman: { mustPickFirst: true, onePerVenue: true }, miner: { useIfSingular: true } } },
		smithy:      Building( { aspect: 'gear', chance: 1, workforceMax: 6, w: 8, h: 8, floor: 'GRIMY_BRICKS', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 's', near: 'industrial', standIns: [ 'forge', 'anvil' ],
			jobs: { blacksmith: { mustPickFirst: true }, smithApprentice: {} } } ),
		// wisdom
		library:     Building( { aspect: 'wisdom', chance: 1, workforceMax: 20, w: 10, h: 8, floor: 'WOOD', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 'l', near: 'residential',
			jobs: { librarian: {} } } ),
		school:      Building( { aspect: 'wisdom', chance: 1, workforceMax: 20, w: 10, h: 8, floor: 'PLANK', wall: 'BRICK', roof: 'JUNGLE_PLANKS', letter: 'e', near: 'residential',
			jobs: { principle: {}, teacher: { useIfSingular: true } } } ),
		temple:      Building( { aspect: 'wisdom', chance: 1, workforceMax: 12, w: 12, h: 14, tall: 6, floor: 'POLISHED_STONE', wall: 'STONE_BRICKS', roof: 'OBSIDIAN', letter: 'p', near: 'wealthy', standIns: [ 'altar' ],
			jobs: { priest: { mustPickFirst: true }, acolyte: {} } } ),
		scriptorium: Building( { aspect: 'wisdom', chance: 1, workforceMax: 8, w: 8, h: 6, floor: 'WOOD', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 'r', near: 'wealthy', standIns: [ 'writing desk' ],
			jobs: { scribe: {} } } ),
		// health
		doctor:      Building( { aspect: 'health', chance: 80, workforceMax: 2, w: 8, h: 6, floor: 'POLISHED_STONE', wall: 'BRICK', roof: 'GRIMY_BRICKS', letter: 'm', near: 'any', standIns: [ 'sickbed' ],
			jobs: { doctor: { mustPickFirst: true }, nurse: {} } } ),
		// community's alchemist (12 Dec 2026: a quest about alchemy gives the town one), rare by chance.
		apothecary:  Building( { aspect: 'health', chance: 15, workforceMax: 2, w: 6, h: 6, floor: 'POLISHED_STONE', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 'q', near: 'any', standIns: [ 'alchemist\'s still' ],
			jobs: { alchemist: {} } } ),
		hospital:    Building( { aspect: 'health', chance: 20, workforceMax: 20, w: 14, h: 10, floor: 'POLISHED_STONE', wall: 'STONE_BRICKS', roof: 'GRIMY_BRICKS', letter: 'h', near: 'wealthy', standIns: [ 'sickbed', 'sickbed' ],
			jobs: { doctor: {}, nurse: {} } } ),
		// community's fake venues (above: form 'none').
		adventureVenue: { aspect: 'adventure', form: 'none', jobs: { adventurer: {} } },
		family:      { aspect: 'family', form: 'none', jobs: { child: {}, domestic: {} } },
		around:      { aspect: 'indigent', form: 'none', jobs: { bum: {} } },
	};
	// The open places vox adds of its own (Ken, 3 Dec 2026: "the things I mentioned earlier such as a
	// park or a fountain"): a park, every town, with a fountain in its middle; a statue in the middle
	// of a second plaza (js/town.js, standInsPlace).
	// Community's flags on its venues (community/dataAspect.js), copied for its routines (js/activities.js, Places):
	// isShop, where townsfolk go shopping (and beg); servesLiquor, where they go drinking.
	let ShopVenues = [ 'garden', 'grocery', 'caravan', 'peddlerWagon', 'bloomery', 'brewery', 'clothier', 'armorer', 'bowyery', 'jeweler', 'glassBlower', 'enchantery', 'smithy', 'library', 'temple', 'scriptorium', 'doctor', 'apothecary' ];
	let LiquorVenues = [ 'tavern', 'brewery' ];
	for( let id of ShopVenues ) { if( !TownVenues[id] ) throw new Error( 'TownVenues: ShopVenues names '+id+', no venue (js/townVenues.js)' ); TownVenues[id].isShop = true; }
	for( let id of LiquorVenues ) { if( !TownVenues[id] ) throw new Error( 'TownVenues: LiquorVenues names '+id+', no venue (js/townVenues.js)' ); TownVenues[id].servesLiquor = true; }
	let TownPark = { form: 'open', w: 12, h: 12, floor: 'MOSSY_ROCK', letter: 'K', near: 'residential', standIns: [ 'fountain' ], name: 'park', glow: 'GLOWSHROOM' };

	// Community's share of a town's people working for each aspect (dataAspect.js, percentOfPopulation),
	// for the residents left once the always-there venues are staffed (js/town.js, venuesRoll).
	let AspectShare = { food: 20, venue: 5, entertainment: 5, gear: 18, wisdom: 5, health: 2 };

	// Each venue's name for people (community's id, uncamelled, unless vox names it).
	for( let id in TownVenues ) {
		let v = TownVenues[id];
		v.id = id;
		if( !v.name ) v.name = id.replace( /([A-Z])/g, ' $1' ).toLowerCase();
		if( v.form === undefined ) throw new Error( 'TownVenues.'+id+': no form' );
		if( v.form == 'building' || v.form == 'open' ) for( let key of [ 'w', 'h', 'floor', 'letter', 'near' ] ) if( v[key] === undefined ) throw new Error( 'TownVenues.'+id+': a '+v.form+' needs '+key );
		if( v.form == 'building' ) for( let key of [ 'wall', 'roof' ] ) if( !v[key] ) throw new Error( 'TownVenues.'+id+': a building needs '+key );
		if( v.also && !TownVenues[v.also] ) throw new Error( 'TownVenues.'+id+'.also is '+v.also+', no venue' );
	}

	return {
		TownVenues: TownVenues,
		TownPark: TownPark,
		AspectShare: AspectShare,
	};
});
