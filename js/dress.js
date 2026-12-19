Module.add('dress',function() {

	// Dressing: the fifth layer of the dungeon generator (design.md, 5. Dressing). After the rooms
	// are furnished and have decided their lights (js/room.js), before the blocks (js/carve.js), it
	// decides what dresses each room and hall:
	//   - loot: a chest for each treasure a room holds, a plinth for each key, with a light;
	//   - decor: what lies in the burial niches (a room's are its feature, js/room.js; a hall's are
	//     chosen here, as halls have no shapes yet): the dead, some a sleeper who wakes (a spawner);
	//     in a dilapidated dungeon some niches broken open, and rubble along the walls;
	//   - the halls' lights (rooms decide their own);
	//   - entities by each beat's difficulty. map.html and the overview show them. (Traps are
	//     js/traps.js's, placed by the carving: Ken, 3 Dec 2026, h7, dropped the themes' older trap
	//     markers that were here.)
	// A room's places are block columns in its own frame (bx, by; js/room.js); a hall's are units
	// of its path (n) and a side (a direction). It writes no blocks: js/carve.js does.
	//
	//   new Dressing( interiors ).build()	sets room.dress and hall.dress, and interiors.dressed

	let ck = (x,y) => x+','+y;
	let wk = (x,y,dir) => x+','+y+'|'+dir;

	// What each theme dresses with (RoomThemes names the theme, js/room.js). Counts and chances are
	// by a room's difficulty (E, M, H, R) or its role (entry, spurEnd).
	//   halls: the halls' forms (Ken, 30 Nov 2026: hall variety): an arch every so many units of a
	//     straight run (0: none); % of straight runs raised a block (tall); % of straight units
	//     widened a block to one side (wide); % of runs of 3 or more widened both sides behind a
	//     row of columns (colonnade); % of halls with a pit crossed by a bridge; worked: whether the
	//     theme's halls are made by people (true) or natural passages (false: a cave's), the one
	//     place a hall's flag comes from (hallWorked); archShare (optional), % of halls with arches
	//     at all; sets (optional), each arch a full timber set, beam and posts (a mine's).
	//   water: the halls' water, as rules (Ken, 30 Nov 2026: "all hallways have a central water
	//     channel, or half of hallways have water"), read top to bottom, the last that matches a
	//     hall winning: { role, share, water }. role: a hall's role or a list of them (main,
	//     spur), share: % of those halls, each decided by the hall's own seed; water: 'channel',
	//     a block deep down the middle, 'flooded', a block deep across the whole hall, or 'none'.
	//     Either is on every level unit but the ends and pits; a hall no rule matches has none.
	//   purposes: by room purpose, made from the one Purposes table (js/purposes.js, dress) after the
	//     themes: props, { prop: weight } along its free walls, on % of each 3 blocks of them (walls);
	//     kinds, its entities in place of the theme's; a runner down its path (runner).
	//   swimmers (optional: most themes have none): { kinds, n: [ least, most ] }, what lives in a room's water, each room
	//     n of them, put in its water when the entities are made (js/entities.js, Entities: the flood comes after the
	//     dressing); a room that has none has none of them.
	// What a stub is for (js/room.js, RoomThemes purposes stubs, placeStubs; Ken, 4 Dec 2026: "here's
	// where bodies are dressed or here's where we store our linens or antiquities"): its props, and
	// % of the blocks along its walls they stand on (full).
	let StubKinds = {
		dressing:		{ props: { TABLE: 2, URN: 1 }, full: 50 },		// where the dead are dressed
		linens:			{ props: { RACK: 2, CRATE: 1 }, full: 60 },
		antiquities:	{ props: { URN: 2, BOOKSHELF: 1 }, full: 50 },
		vestry:			{ props: { RACK: 1, URN: 1, TABLE: 1 }, full: 50 },
		reading:		{ props: { BOOKSHELF: 2, TABLE: 1 }, full: 60 },
		armoury:		{ props: { RACK: 3, BARREL: 1 }, full: 60 },
		store:			{ props: { CRATE: 2, BARREL: 2, SACK: 1 }, full: 60 },
		strongroom:		{ props: { CRATE: 2, URN: 1 }, full: 50 },
		bones:			{ props: { BONEPILE: 1 }, full: 60 },
		cloakroom:		{ props: { BENCH: 1, RACK: 1 }, full: 40 },
		'sluice store':	{ props: { BARREL: 2, CRATE: 1 }, full: 50 },
		'ore store':	{ props: { ORE: 2, CRATE: 1 }, full: 50 },
		'tool store':	{ props: { RACK: 2, CRATE: 1, BARREL: 1 }, full: 60 },
		loggia:			{ props: { URN: 1 }, full: 0 },	// a ledge up the wall (js/room.js, placeStubs): its light, nothing on it
		balcony:		{ props: { URN: 1 }, full: 0 },
	};
	let DressThemes = {
		crypt: {
			niches:		{ hall: 45 },				// % of a hall's free walls (a unit's side) with a burial niche
			sleepers:	{ entry: 0, E: 10, M: 20, H: 35, R: 0, spurEnd: 15 },	// % of niches whose dead wake
			broken:		40,							// % of niches broken open and empty, when dilapidated
			entities:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,0], spurEnd: [0,1] },	// least and most standing in a room
			kinds:		[ 'ghoul', 'giant rat' ],	// no skeletons: they rise from bone piles (Ken, 1 Dec 2026; js/entities.js, rise)
			boss:		'barrow lord',				// on the climax's dais
			rubble:		30,							// % of 3 blocks of free wall with rubble, when dilapidated
			halls:		{ arches: 3, tall: 30, wide: 10, colonnade: 20, pit: 15, worked: true },
			water:		[],
		},
		sewer: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			entities:	{ entry: [0,0], E: [1,3], M: [2,3], H: [3,5], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'giant rat', 'sewer ooze', 'cultist' ],
			boss:		'rat king',
			rubble:		25,
			halls:		{ arches: 4, tall: 10, wide: 5, colonnade: 0, pit: 10, worked: true },
			water:		[ { water: 'channel' } ],
		},
		cistern: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			entities:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'drowned one', 'giant frog', 'water snake', 'cave lamprey', 'pale bat' ],	// the last two: Ken, 14 Dec 2026 (n1)
			swimmers:	{ kinds: [ 'gar' ], n: [ 1, 1 ] },	// the gar: Ken, 14 Dec 2026 (n1), "an underwater foe"
			boss:		'the thing beneath',
			rubble:		25,
			halls:		{ arches: 2, tall: 45, wide: 15, colonnade: 40, pit: 5, worked: true },
			water:		[ { water: 'channel' }, { share: 50, water: 'flooded' } ],
		},
		cave: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			entities:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'cave spider', 'goblin', 'cave bear' ],
			boss:		'troll',
			rubble:		45,
			halls:		{ arches: 3, archShare: 50, tall: 35, wide: 40, colonnade: 0, pit: 25, worked: false },	// timber arches in half the halls (Ken, 2 Dec 2026, o10: "fifty fifty")
			water:		[],
		},
		// Mines (Ken, 2 Dec 2026: "make Mines (a new theme) have timber regularly. mines count as
		// worked."): a timber set every second unit of every hall's straight runs (arches with sets),
		// shafts under bridges (pits), ore, carts' loads in crates and barrels, winches. The Deep Halls
		// since 10 Dec 2026 (the old mines: js/story.js, StoryPlans.deephall).
		deephall: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			entities:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'kobold miner', 'goblin', 'giant rat', 'cave spider' ],
			boss:		'kobold foreman',
			rubble:		40,
			halls:		{ arches: 2, sets: true, tall: 10, wide: 15, colonnade: 0, pit: 20, worked: true },	// every hall timbered, no archShare
			water:		[],
		},
	};
	// Each theme's purposes (props, walls, kinds, runner by what a room is for) are the area's Purposes table's
	// (js/tables.js), seen through the theme's recipe (StoryPlans purposes): Dressing takes them from the tables its
	// layout's theme carries (Styles.roomTheme), so DressThemes holds none.

	// The kinds that want a tall, broad room (Ken, 17 Dec 2026: "only really big tall rooms get hawks or bats"; "both tall
	// and broad are requirements of the room"): a flock circling over it (Flocks, js/entities.js) at its height, high
	// blocks of wall at least (js/room.js, program.wall), its narrower span broad blocks at least (a ring five out round its
	// middle). Drawn for a room short of that, another kind is (dressRoom).
	let Roomy = {
		'pale bat':	{ high: 8, broad: 14 },
	};
	// What furnishes a room: its height in blocks (tall); row: it fills all three blocks of the wall (a bookshelf),
	// not one; sticks: it hangs on the wall it stands at, so no window goes behind it (js/standingRoom.js; Ken,
	// 12 Dec 2026: "a shelf alone sticks to the wall"); stands: 'wall' (its back to a wall, the default) or
	// 'middle' (out on the floor, as near the middle as it fits: a well, a fountain). A thing of several blocks is
	// a piece (js/dataPieces.js, TownPieces: an anvil, a forge, a well; a kept hive), its prop named as what it
	// stands for (PieceOf), added below: piece, the piece; it faces into the room from its wall, or toward the room's first
	// doorway out in the middle. name: what people call it (Ken, 18 Dec 2026, v2: "a name for each block and piece as people
	// say it", for community's people: tools/purposes.js prints them); a piece's its own.
	let Props = {
		BOOKSHELF:	{ tall: 2, row: true, name: 'bookshelf' },
		RACK:		{ tall: 2, name: 'rack' },
		BED:		{ tall: 1, row: true, name: 'bed' },
		TABLE:		{ tall: 1, name: 'table' },
		BENCH:		{ tall: 1, row: true, name: 'bench' },
		BARREL:		{ tall: 1, name: 'barrel' },
		CRATE:		{ tall: 1, name: 'crate' },
		SACK:		{ tall: 1, name: 'sack' },
		URN:		{ tall: 1, name: 'urn' },
		ALTAR:		{ tall: 1, name: 'altar' },
		BONEPILE:	{ tall: 1, name: 'bone pile' },
		NEST:		{ tall: 1, name: 'nest' },
		WHEEL:		{ tall: 2, name: 'valve wheel' },
		MUSHROOM:	{ tall: 1, name: 'glowing mushrooms' },
		ORE:		{ tall: 2, name: 'ore' },
	};
	// Where a piece stands, if not against a wall.
	let PieceStands = { well: 'middle', fountain: 'middle', statue: 'middle', 'training dummy': 'middle', 'peddler\'s wagon': 'middle', 'kept hive': 'middle', rug: 'middle' };
	let pieceProp = (what,p) => {
		if( Props[what] ) throw new Error( 'Props: '+what+' is a prop and a piece (PieceOf, js/dataPieces.js)' );
		Props[what] = { name: what, piece: p, tall: Math.max( ...p.cells.map( c => c.at[2] ) ) + 1, stands: PieceStands[what] || 'wall', sticks: !!p.sticks };	// sticks: a piece that says so (a wall shelf)
	};
	for( let what in PieceOf ) pieceProp( what, PieceOf[what] );
	pieceProp( 'kept hive', KeptHive );	// a park's (js/oilLights.js; Ken, 7 Dec 2026: "make the bees")
	for( let name in Props ) if( typeof Props[name].name != 'string' || !Props[name].name ) throw new Error( 'Props.'+name+' has no name, what people call it (js/dress.js, Props)' );
	for( let what in PieceStands ) if( !Props[what] ) throw new Error( 'PieceStands names '+what+', no piece (PieceOf, js/dataPieces.js)' );
	for( let name in Props ) if( Props[name].stands && Props[name].stands != 'wall' && Props[name].stands != 'middle' ) throw new Error( 'Props.'+name+'.stands is '+Props[name].stands+', not wall or middle' );

	// What the one rack with a weapon holds (Dressing.racks), by weight: a club most often, else a war hammer,
	// or a spear (Ken, 8 Dec 2026: "a spear may be found in a weapon rack").
	let RackWeapons = { club: 50, 'war hammer': 25, spear: 25 };
	// The furniture's own things (Dressing.furnish; Ken, 8 Dec 2026): BookcaseFull % of bookcases keep their
	// book ("70% of book cases are empty"), the rest emptied; TableLaid % of tables have a thing lying on
	// them ("50% of tables have something lying on them"), by weight ("10% a tool, 50% salt, and 40% a
	// rock"), a tool one of TableTools.
	// And empty flasks (Ken, 8 Dec 2026: "make them something that appears both on tables and bookshelves"):
	// a fifth of what lies on tables, the rest as Ken weighed it; and on a shelf of ShelfLaid % of bookcases,
	// by ShelfThings (js/play.js, liesOf: on its upper shelf, beside its books).
	let BookcaseFull = 30, TableLaid = 50, ShelfLaid = 30;
	// And lanterns (Ken, 9 Dec 2026: "perhaps we put a few on tables, in bookshelves"): a twelfth of what
	// lies on tables, a fifth of what's on shelves, out.
	let TableThings = { tool: 10, salt: 40, rock: 30, 'empty flask': 20, lantern: 9 }, TableTools = [ 'pickaxe', 'hammer', 'crowbar', 'wrench' ];
	let ShelfThings = { 'empty flask': 80, lantern: 20 };

	// Picks a key from { key: weight }.
	let pickWeighted = (weights,rand) => {
		let total = 0;
		for( let k in weights ) total += weights[k];
		let r = rand.floatRange( 0, total );
		for( let k in weights ) if( (r -= weights[k]) < 0 ) return k;
		return Object.keys(weights).pop();	// rounding left a sliver
	};

	class Dressing {
		constructor(interiors) {
			if( !interiors || !interiors.checked ) throw new Error( 'Dressing: needs built, checked Interiors (js/room.js)' );
			this.interiors = interiors;
			this.layout = interiors.layout;
			this.story = this.layout.story;
			let name = this.layout.theme.name;
			if( !DressThemes[name] ) throw new Error( 'Dressing: no DressThemes.'+name+' (js/dress.js)' );
			if( !this.layout.theme.tables ) throw new Error( 'Dressing: the layout\'s theme carries no area tables (Styles.roomTheme, js/purposes.js)' );
			this.theme = Object.assign( {}, DressThemes[name], { purposes: Purposes.view( name, 'dress', this.layout.theme.tables.purposes ) } );
			this.lighting = this.layout.theme.lighting;
			this.base = LightMoods[this.lighting.mood];
			this.ruined = this.story.plan.dilapidated;
			if( typeof this.ruined != 'boolean' ) throw new Error( 'StoryPlans.'+this.story.plan.name+'.dilapidated must be true or false (js/story.js)' );
			for( let k of ['halls','purposes'] ) if( !this.theme[k] ) throw new Error( 'DressThemes.'+name+' has no '+k+' (js/dress.js)' );
			for( let role in this.story.plan.purposes ) for( let p in this.story.plan.purposes[role] ) {
				let d = this.theme.purposes[p];
				if( !d ) throw new Error( 'DressThemes.'+name+'.purposes has no '+p+', which StoryPlans.'+this.story.plan.name+'.purposes.'+role+' names (js/dress.js)' );
				for( let prop in d.props ) if( !Props[prop] ) throw new Error( 'DressThemes.'+name+'.purposes.'+p+' names prop '+prop+', which is not in Props (js/dress.js)' );
				if( !(d.walls >= 0 && d.walls <= 100) ) throw new Error( 'DressThemes.'+name+'.purposes.'+p+'.walls must be a % of free walls, not '+d.walls );
			}
		}

		build() {
			let t0 = Date.now();
			for( let id in this.layout.rooms ) this.dressRoom( this.layout.rooms[id] );
			this.racks();
			this.furnish();
			// A hall's dressing is its own (js/hall.js, built by the carving); here only whether it is worked.
			for( let id in this.layout.halls ) this.layout.halls[id].worked = this.hallWorked( this.layout.halls[id] );
			this.ms = Date.now() - t0;
			this.check();
			this.interiors.dressed = this;
			return this;
		}

		// Weapon racks (Ken, 7 Dec 2026: "I just feel like I see weapon racks all over the place. how about
		// at most one room has weapon racks, and then only one of them has a weapon"): of the rooms
		// dressed with racks, one, picked by the story's seed, keeps them; the others' are taken out,
		// their places left clear. One of its racks holds a weapon (prop.weapon: js/play.js, racksOf),
		// by RackWeapons.
		racks() {
			let rand = this.story.rng( 'racks' );
			let ids = Object.keys( this.layout.rooms ).filter( id => this.layout.rooms[id].dress.props.some( p => p.name == 'RACK' ) );
			if( !ids.length ) return;
			let keep = ids[ rand.intRange( 0, ids.length ) ];
			for( let id of ids ) if( id != keep ) { let d = this.layout.rooms[id].dress; d.props = d.props.filter( p => p.name != 'RACK' ); }
			let racks = this.layout.rooms[keep].dress.props.filter( p => p.name == 'RACK' );
			racks[ rand.intRange( 0, racks.length ) ].weapon = pickWeighted( RackWeapons, rand );
		}
		// The furniture's things, by the story's seed: each bookcase kept with its book or emptied (prop.look,
		// the carving's material: BOOKSHELF or BOOKSHELF_EMPTY), maybe a thing on its shelf, and on a table,
		// maybe, a thing lying (prop.lies: js/play.js, liesOf), by BookcaseFull, ShelfLaid, ShelfThings, TableLaid, TableThings.
		furnish() {
			let rand = this.story.rng( 'furnish' );
			for( let id of Object.keys( this.layout.rooms ).sort() ) for( let prop of this.layout.rooms[id].dress.props ) {
				if( prop.name == 'BOOKSHELF' && !rand.chance100( BookcaseFull ) ) prop.look = 'BOOKSHELF_EMPTY';
				if( prop.name == 'BOOKSHELF' && rand.chance100( ShelfLaid ) ) prop.lies = pickWeighted( ShelfThings, rand );
				if( prop.name != 'TABLE' || !rand.chance100( TableLaid ) ) continue;
				let what = pickWeighted( TableThings, rand );
				prop.lies = what == 'tool' ? TableTools[ rand.intRange( 0, TableTools.length ) ] : what;
			}
		}

		// What a room or hall is, for the theme's tables: its role, or its difficulty.
		kindOf(beat) {
			return beat.role == 'entry' || beat.role == 'spurEnd' ? beat.role : beat.difficulty;
		}
		table(name,beat) {
			let v = this.theme[name][this.kindOf(beat)];
			if( v === undefined ) throw new Error( 'DressThemes.'+this.layout.theme.name+'.'+name+' has nothing for '+this.kindOf(beat)+' ('+beat.id+')' );
			return v;
		}

		dressRoom(room) {
			let plan = room.plan, inside = room.inside, beat = room.beat, o = plan.outline, floor = inside.floor;
			let rand = this.story.rng( 'dress', room.id );
			let purpose = this.theme.purposes[beat.purpose];
			let dress = room.dress = { loot: [], lights: [], niches: [], rubble: [], entities: [], props: [], runner: !!purpose.runner };	// no runner named: none
			let lit = {};
			for( let l of inside.lights ) lit[ck(l.bx,l.by)] = true;
			let used = {};	// block column → the way the wall is that something stands against there (-1: none)
			// Wall blocks (design.md, Rooms in blocks): each floor block against the room's wall at its
			// floor, against rock, with no door, no light by it, no feature on its face but a niche or wall
			// art (niche: a niche's face, which a chest may stand before, rated lower); in runs along each
			// wall at one floor. No rhythm of 3: what stands there takes the blocks it needs. Nothing stands
			// on a stair, beside one, or on a pit's rings (floor.flat: js/room.js, js/roomDistricts.js).
			let doorFace = (x,y,d) => inside.doors.some( q => q.dir == d && (x-q.ix)*Compass[d].x + (y-q.iy)*Compass[d].y == 0 && Math.abs( (x-q.ix)*Compass[(d+1)%4].x + (y-q.iy)*Compass[(d+1)%4].y ) <= 1 );
			let faceOf = (x,y,d) => {
				if( !o.has(x,y) || o.has( x+Compass[d].x, y+Compass[d].y ) || floor.flat(x,y) === null || doorFace(x,y,d) || lit[ck(x,y)] ) return null;
				let held = inside.walls[x+','+y+'|'+d+'@'+plan.floor.base(x,y)];
				if( held == 'stub' ) return null;	// a stub's doorway (js/room.js, placeStubs)
				return !held || RoomFeatures[held].art ? 'free' : held == 'niches' ? 'niche' : null;
			};
			let runs = [];
			for( let d=0 ; d<4 ; ++d ) {
				let P = Compass[(d+1)%4], seen = {};
				let blocks = [];
				for( let [x0,y0,x1,y1] of o.rects ) for( let y=y0 ; y<y1 ; ++y ) for( let x=x0 ; x<x1 ; ++x ) if( faceOf(x,y,d) ) blocks.push( [x,y] );
				let on = new Set( blocks.map( ([x,y]) => ck(x,y) ) );
				for( let [x,y] of blocks ) {
					if( seen[ck(x,y)] || on.has( ck(x-P.x,y-P.y) ) && floor.feet(x-P.x,y-P.y) == floor.feet(x,y) ) continue;	// not a run's first
					let run = [];
					for( let k=0 ; on.has( ck(x+k*P.x,y+k*P.y) ) && floor.feet(x+k*P.x,y+k*P.y) == floor.feet(x,y) ; ++k ) { run.push( [x+k*P.x,y+k*P.y] ); seen[ck(x+k*P.x,y+k*P.y)] = true; }
					runs.push( { d: d, blocks: run, niche: run.map( ([a,b]) => faceOf(a,b,d) == 'niche' ) } );
				}
			}
			let entry = inside.doors.find( d => d.inward ) || inside.doors[0];
			let far = ([x,y]) => ( Math.abs(x-entry.ix) + Math.abs(y-entry.iy) ) / ( o.w + o.d );
			let take = (x,y,d) => { used[ck(x,y)] = d; };
			let open = (x,y) => used[ck(x,y)] === undefined && !inside.blocked[ck(x,y)] && !inside.stubFront[ck(x,y)];
			// Loot: a chest for treasure, a plinth for a key; on the dais if the room has one, else on
			// the floor, its light beside it, rated (Ken, 4 Dec 2026: desirability, not rules): off the
			// path, far from the way in, by the wall rather than out on the floor, before a free wall
			// rather than a niche.
			let dais = inside.taken.find( t => t.feature == 'dais' );
			let daisBlocks = dais ? [].concat( ...dais.sites.map( s => s.blocks ) ) : [];
			let daisBack = null, daisMiddle = null;
			if( daisBlocks.length ) {
				// The loot's place on it: its back row's middle, or the nearest to it off the path
				// and clear of a door onto the dais, a stub's doorway and a light.
				let yb = Math.max( ...daisBlocks.map( b => b[1] ) ), mid = daisBlocks.filter( b => b[1] == yb ).sort( (p,q) => p[0]-q[0] );
				mid = mid[ mid.length >> 1 ];
				let clear = ([x,y]) => !inside.path[ck(x,y)] && !lit[ck(x,y)] && !inside.stubFront[ck(x,y)] && !inside.doors.some( q => Math.abs(q.ix-x) <= 1 && Math.abs(q.iy-y) <= 1 );
				daisBack = daisBlocks.filter( clear ).sort( (p,q) => Math.abs(p[0]-mid[0])+Math.abs(p[1]-mid[1]) - Math.abs(q[0]-mid[0])-Math.abs(q[1]-mid[1]) )[0] || null;
				let xs = daisBlocks.map( b => b[0] ), ys = daisBlocks.map( b => b[1] );
				let mx = Math.round( (Math.min(...xs)+Math.max(...xs))/2 ), my = Math.round( (Math.min(...ys)+Math.max(...ys))/2 );
				daisMiddle = daisBlocks.find( b => b[0] == mx && b[1] == my ) || daisBlocks[ daisBlocks.length >> 1 ];
			}
			for( let h of beat.holds ) {
				let what = h == 'treasure' ? { kind: 'chest', name: 'treasure' } : h.startsWith('key:') ? { kind: 'plinth', name: this.story.keyLocks.find( k => k.id == h.slice(4) ).key } : null;
				if( !what ) continue;	// 'entrance' and 'focus' are no loot
				let place = null;
				if( daisBack && used[ck(...daisBack)] === undefined ) place = { bx: daisBack[0], by: daisBack[1], on: 'the dais' };
				if( !place ) {
					let best = null;
					for( let r of runs ) for( let i=0 ; i<r.blocks.length ; ++i ) {
						let b = r.blocks[i];
						if( !open(...b) ) continue;
						for( let j of [i-1,i+1] ) {
							let l = r.blocks[j];
							if( !l || !open(...l) ) continue;
							let rate = 2*( inside.path[ck(...b)] ? -1 : 1 ) + ( 2*far(b) - 1 ) + 0.5*( r.niche[i] ? -1 : 1 ) + rand.floatRange( 0, 0.3 );
							if( !best || rate > best.rate ) best = { rate: rate, b: b, l: l, d: r.d };
						}
					}
					for( let [x0,y0,x1,y1] of o.rects ) for( let y=y0 ; y<y1 ; ++y ) for( let x=x0 ; x<x1 ; ++x ) {
						if( !open(x,y) || floor.flat(x,y) === null || lit[ck(x,y)] ) continue;
						for( let C of Compass ) {
							let lx = x+C.x, ly = y+C.y;
							if( !o.has(lx,ly) || !open(lx,ly) || floor.flat(lx,ly) !== floor.flat(x,y) || lit[ck(lx,ly)] ) continue;
							let rate = 2*( inside.path[ck(x,y)] ? -1 : 1 ) + ( 2*far([x,y]) - 1 ) - 1.5 + rand.floatRange( 0, 0.3 );
							if( !best || rate > best.rate ) best = { rate: rate, b: [x,y], l: [lx,ly], d: -1 };
						}
					}
					if( !best ) throw new Error( 'Dressing '+room.id+': no open block of floor, with one beside it for a light, for its '+what.name+' ('+plan.text+')' );
					place = { bx: best.b[0], by: best.b[1], on: best.d >= 0 ? 'a wall' : 'the floor' };
					// Some light at treasure (archy.md, Lighting): beside it, on the floor.
					dress.lights.push( { bx: best.l[0], by: best.l[1], strength: this.base, why: 'at the '+what.name } );
					take( best.l[0], best.l[1], best.d );
				}
				take( place.bx, place.by, -1 );
				dress.loot.push( Object.assign( place, what ) );
			}
			// What lies in the room's niches (its feature, js/room.js): the dead, some a sleeper; when
			// dilapidated, some broken open. A niche's blocks are the block columns before its wall
			// faces: three for one, four for one across a wide dais.
			let sleepers = this.table('sleepers',beat);
			let niches = inside.taken.find( t => t.feature == 'niches' );
			for( let site of niches ? niches.sites : [] ) {
				let d = site.faces[0][2], P = Compass[(d+1)%4];
				let blocks = site.faces.map( ([x,y]) => [x,y] ).sort( (p,q) => (p[0]-q[0])*P.x + (p[1]-q[1])*P.y );
				let broken = this.ruined && rand.chance100(this.theme.broken);
				dress.niches.push( { d: d, blocks: blocks, focus: site.tags.includes('focus'), broken: broken, sleeper: !broken && rand.chance100(sleepers) } );
			}
			// Rubble, in a ruin: here and there along the walls, off the path (theme.rubble: % a 3 blocks
			// of wall, as it was when walls came in threes).
			if( this.ruined ) {
				for( let r of runs ) for( let [x,y] of r.blocks ) {
					if( !open(x,y) || inside.path[ck(x,y)] || !rand.chance100(this.theme.rubble/3) ) continue;
					dress.rubble.push( { bx: x, by: y } );
					take( x, y, r.d );
				}
			}
			// Props by the room's purpose, along the walls off the path (purpose.walls: % a 3 blocks of
			// wall): a row prop (a bookshelf) takes 3 blocks of it, another one; a block clear between
			// two; never at a corner beside one against the other wall, so two never shut a corner's
			// block in between them; not before a niche.
			let cornered = (x,y,d) => { for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) { let u = used[ck(x+dx,y+dy)]; if( u !== undefined && u >= 0 && u != d ) return true; } return false; };
			// First what every room of its purpose has (purpose.must), each where it stands (Props stands), then
			// its rows (purpose.rows), then the props by chance. A thing that finds no place is a loud error: the
			// room is too small for its purpose (its room plan's min, js/purposes.js).
			// Each placed district (js/roomDistricts.js: a market's stalls) first, furnished as its kind says, inside it.
			let ds = plan.districts;
			if( ds && ds.placed ) for( let s of ds.districts ) if( !s.floor ) {
				let within = new Set( s.blocks.map( b => ck(...b) ) );
				for( let name of s.dress.must ) this.placeThing( room, name, { runs, used, take, open, cornered, entry, rand, within, district: s.name } );
			}
			for( let name of Dressing.mustOf( purpose, beat ) ) this.placeThing( room, name, { runs, used, take, open, cornered, entry, rand } );
			if( purpose.rows ) this.placeRows( room, purpose.rows, { used, take, open } );
			for( let r of runs ) {
				for( let i=0 ; i<r.blocks.length ; ++i ) {
					if( !rand.chance100(purpose.walls/3) ) continue;
					let name = pickWeighted( purpose.props, rand ), prop = Props[name];
					if( prop.piece || prop.stands == 'middle' ) { this.placeThing( room, name, { runs, used, take, open, cornered, entry, rand, at: { r, i }, chance: true } ); continue; }
					let blocks = r.blocks.slice( i, i + ( prop.row ? 3 : 1 ) );
					if( blocks.length < ( prop.row ? 3 : 1 ) ) continue;
					let ok = (x,y) => open(x,y) && !inside.path[ck(x,y)] && !cornered(x,y,r.d);
					let ends = [ r.blocks[i-1], r.blocks[i+blocks.length] ].filter( b => b );
					if( !blocks.every( ([x,y],k) => ok(x,y) && !r.niche[i+k] ) || ends.some( ([x,y]) => used[ck(x,y)] !== undefined ) ) continue;
					for( let [x,y] of blocks ) {
						dress.props.push( { bx: x, by: y, name: name, tall: prop.tall, look: prop.look || name, lies: null } );	// look, lies: furnish
						take( x, y, r.d );
					}
					i += blocks.length;	// and the block clear after it
				}
			}
			// Entities: a boss on the climax's dais; the rest on the floor, each the best rated of a few
			// blocks drawn (Ken, 4 Dec 2026: desirability, not rules): away from the way in (within 4
			// of it, poor), and room apart from one another (within 2, poor).
			if( beat.role == 'climax' && daisMiddle ) {
				dress.entities.push( { bx: daisMiddle[0], by: daisMiddle[1], kind: this.theme.boss, boss: true } );
			}
			let [lo,hi] = this.table('entities',beat);
			let count = rand.intRange( lo, hi+1 );
			let floorBlocks = [];
			for( let [x0,y0,x1,y1] of o.rects ) for( let y=y0 ; y<y1 ; ++y ) for( let x=x0 ; x<x1 ; ++x ) {
				if( inside.blocked[ck(x,y)] || floor.flat(x,y) === null || ( x == entry.ix && y == entry.iy ) || inside.stubFront[ck(x,y)] ) continue;
				floorBlocks.push( [x,y] );
			}
			let kinds = purpose.kinds || this.theme.kinds;	// a purpose with no entities of its own has the theme's
			// A kind that wants a tall, broad room (Roomy: a flock) drawn for one that isn't: another, of those that fit.
			let fits = (k) => !Roomy[k] || ( plan.program.wall >= Roomy[k].high && Math.min( o.w, o.d ) >= Roomy[k].broad );
			let fitting = kinds.filter( fits );
			let rateEntity = ([x,y]) => {
				let rate = Math.min( 0, ( Math.abs(x-entry.ix) + Math.abs(y-entry.iy) - 5 )/3 );
				for( let m of dress.entities ) { let g = Math.max( Math.abs(m.bx-x), Math.abs(m.by-y) ); if( g <= 2 ) rate -= g <= 1 ? 2 : 1; }
				return rate;
			};
			for( let i=0 ; i<count && floorBlocks.length ; ++i ) {
				let best = null;
				for( let k=0 ; k<12 ; ++k ) {
					let at = rand.intRange( 0, floorBlocks.length ), rate = rateEntity( floorBlocks[at] ) + rand.floatRange( 0, 0.3 );
					if( !best || rate > best.rate ) best = { rate: rate, at: at };
				}
				let [x,y] = floorBlocks.splice( best.at, 1 )[0];
				let kind = kinds[ rand.intRange(0,kinds.length) ];
				if( !fits( kind ) ) { if( !fitting.length ) continue; kind = fitting[ rand.intRange( 0, fitting.length ) ]; }	// none fits: no one there
				dress.entities.push( { bx: x, by: y, kind: kind } );
			}
			// What lives in it by its purpose (purpose.lives: a pasture's chickens), whatever the theme's creatures, as they are laid.
			if( purpose.lives ) {
				let lv = purpose.lives, n = rand.intRange( lv.n[0], lv.n[1]+1 );
				for( let i=0 ; i<n ; ++i ) {
					if( !floorBlocks.length ) throw new Error( 'Dress: '+room.id+' has no floor left for its '+lv.kind+' ('+(i+1)+' of '+n+'; its purpose\'s lives)' );
					let [x,y] = floorBlocks.splice( rand.intRange( 0, floorBlocks.length ), 1 )[0];
					dress.entities.push( { bx: x, by: y, kind: lv.kind } );
				}
			}
			// Its swimmers (the theme's: swimmers), how many; where, once its water is known (js/entities.js).
			let sw = this.theme.swimmers;
			if( sw ) dress.swimmers = { kinds: sw.kinds, n: rand.intRange( sw.n[0], sw.n[1]+1 ) };
			this.dressStubs( room, rand );
			dress.short = count - (dress.entities.length - (beat.role == 'climax' && daisMiddle ? 1 : 0));
		}

		// What things (Props names) need of a room, for its plan to grow till they fit (js/room.js, lacks): wall,
		// blocks along its walls (each as wide as it is, and a block clear); middle, blocks of its floor (each with a
		// block all round it).
		// What a room of a purpose (its dress) must have: its must, and in a home whose household is past what it sleeps
		// (dress.sleeps: { n, more, each }; Ken, 18 Dec 2026, v3: "just making more beds or bunk beds"), a more for each
		// each more of them. beat.household: the household's size, a home's only (js/standingRoom.js; js/town.js gives
		// it); a purpose that says nothing of sleeping (no sleeps) is furnished as it is, whoever lives there.
		static mustOf(dress,beat) {
			let must = dress.must || [], n = beat.household, sl = dress.sleeps;
			if( n === undefined || n === null || !sl ) return must;
			if( !Number.isInteger(n) || n < 1 ) throw new Error( 'Dressing.mustOf: the '+beat.id+'\'s household is '+n+', not a count of people' );
			if( !( Number.isInteger( sl.n ) && sl.n > 0 && Number.isInteger( sl.each ) && sl.each > 0 && Props[sl.more] ) ) throw new Error( 'Dressing.mustOf: the '+beat.purpose+'\'s dress.sleeps is '+JSON.stringify( sl )+', not { n, more (a Props name), each } (js/purposes.js)' );
			let past = n - sl.n;
			return past > 0 ? must.concat( Array( Math.ceil( past/sl.each ) ).fill( sl.more ) ) : must;
		}
		static needs(names) {
			let out = { wall: 0, middle: 0 };
			for( let name of names ) {
				let prop = Props[name];
				if( !prop ) throw new Error( 'Dressing.needs: '+name+' is not in Props (js/dress.js)' );
				let xs = prop.piece ? prop.piece.cells.map( c => c.at[0] ) : [ 0, prop.row ? 2 : 0 ], ys = prop.piece ? prop.piece.cells.map( c => c.at[1] ) : [ 0 ];
				let w = Math.max( ...xs ) - Math.min( ...xs ) + 1, d = Math.max( ...ys ) - Math.min( ...ys ) + 1;
				if( prop.stands == 'middle' ) out.middle += (w+2)*(d+2);
				else out.wall += w+1;
			}
			return out;
		}

		// One thing (Props name) placed in a room: a piece's blocks, or a prop's column, where it stands. Against a
		// wall: on a run of free wall (dressRoom's runs), its back to the wall, every block it takes open, off the
		// path, on one floor, a block clear at either end along the wall, no corner shut; at ctx.at ({ r, i }) only,
		// when a chance put it there (ctx.chance: no place there is no error). In the middle: as near the middle of
		// the floor as it fits, facing the way in, every block round it free, so one walks all round it.
		// ctx: dressRoom's runs, used, take, open, cornered, entry, rand; within (a Set of block keys) and district (its
		// name): a placed district's, where it stands inside, the path's margin a block either side of its line no bar.
		placeThing(room,name,ctx) {
			let prop = Props[name], inside = room.inside, floor = inside.floor, o = room.plan.outline, dress = room.dress;
			if( !prop ) throw new Error( 'Dressing '+room.id+': its purpose '+room.beat.purpose+' names '+name+', not in Props (js/dress.js)' );
			let lit = {};
			for( let l of inside.lights ) lit[ck(l.bx,l.by)] = true;
			for( let l of dress.lights ) lit[ck(l.bx,l.by)] = true;
			// Its blocks at anchor x,y facing side: [bx, by, dz, look].
			let cellsAt = (x,y,side) => prop.piece
				? prop.piece.cells.map( c => { let [dx,dy,dz] = pieceTurnAt( side, c.at ); return [ x+dx, y+dy, dz, c.blocks[ prop.piece.symmetric ? 'FRONT' : side ] ]; } )
				: Array.from( { length: prop.tall }, (_,dz) => [ x, y, dz, prop.look || name ] );
			let columns = (cells) => [ ...new Set( cells.map( c => ck(c[0],c[1]) ) ) ].map( k => k.split(',').map( Number ) );
			let line = ctx.within ? new Set( inside.line.map( b => ck(...b) ) ) : null;
			let pathAt = (k) => ctx.within ? line.has(k) : inside.path[k];
			let fits = (cells,d) => {
				let cols = columns( cells ), feet = null;
				for( let [x,y] of cols ) {
					if( ctx.within && !ctx.within.has( ck(x,y) ) ) return false;
					if( !o.has(x,y) || !ctx.open(x,y) || pathAt( ck(x,y) ) || lit[ck(x,y)] || floor.flat(x,y) === null ) return false;
					if( d !== undefined && ctx.cornered(x,y,d) ) return false;
					if( feet === null ) feet = floor.feet(x,y); else if( floor.feet(x,y) != feet ) return false;
				}
				return true;
			};
			let put = (cells,d,side) => {
				let [bx,by] = cells.find( c => !c[2] ) || cells[0];
				let p = { bx: bx, by: by, name: name, tall: prop.tall, look: prop.look || name, lies: null };
				if( prop.piece ) Object.assign( p, { piece: prop.piece.key, side: prop.piece.symmetric ? 'FRONT' : side, cells: cells } );
				dress.props.push( p );
				for( let [x,y] of columns( cells ) ) ctx.take( x, y, d === undefined ? -1 : d );
				return true;
			};
			let middle = () => {
				// The floor's blocks: the room's, or its district's.
				let floorBlocks = [];
				if( ctx.within ) for( let k of ctx.within ) floorBlocks.push( k.split(',').map( Number ) );
				else for( let [x0,y0,x1,y1] of o.rects ) for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) floorBlocks.push( [x,y] );
				let cx = 0, cy = 0;
				for( let [x,y] of floorBlocks ) { cx += x; cy += y; }
				cx /= floorBlocks.length; cy /= floorBlocks.length;
				let cands = floorBlocks.map( ([x,y]) => [ x, y, (x-cx)*(x-cx) + (y-cy)*(y-cy) ] );
				cands.sort( (a,b) => a[2]-b[2] );
				// Facing the way in, else turned another way; with a block free all round it, else (a crowded floor) not.
				for( let roundOnly of [ true, false ] ) for( let [x,y] of cands ) {
					let dx = ctx.entry.ix - x, dy = ctx.entry.iy - y;
					let toward = !dx && !dy ? 'FRONT' : Math.abs(dx) >= Math.abs(dy) ? pieceSideFacing( Math.sign(dx), 0 ) : pieceSideFacing( 0, Math.sign(dy) );
					for( let side of [ toward ].concat( Compass.map( C => pieceSideFacing( C.x, C.y ) ).filter( q => q != toward ) ) ) {
						let cells = cellsAt( x, y, side );
						if( !fits( cells ) ) continue;
						let round = columns( cells ).every( ([u,v]) => { for( let a=-1 ; a<=1 ; ++a ) for( let b=-1 ; b<=1 ; ++b ) { let k = ck(u+a,v+b); if( ctx.used[k] !== undefined && !cells.some( c => ck(c[0],c[1]) == k ) ) return false; } return true; } );
						if( round || !roundOnly ) return put( cells, undefined, side );
					}
				}
				return false;
			};
			if( prop.stands == 'middle' ) {
				if( ctx.at ) return false;	// a chance along a wall: a thing of the middle stands only there
				if( middle() ) return true;
				throw new Error( 'Dressing '+room.id+': no place out on '+( ctx.district ? 'its '+ctx.district+'\'s floor (js/roomDistricts.js, DistrictKinds: its size)' : 'its floor' )+' for its '+name+' (a '+room.beat.purpose+' '+o.w+'×'+o.d+'; its room plan\'s min, js/purposes.js)' );
			}
			// Against a wall: its back to it, facing in.
			let tries = [];
			for( let r of ctx.at ? [ ctx.at.r ] : ctx.runs ) for( let i = ctx.at ? ctx.at.i : 0 ; i < ( ctx.at ? ctx.at.i+1 : r.blocks.length ) ; ++i ) {
				let C = Compass[r.d], side = pieceSideFacing( -C.x, -C.y ), [x,y] = r.blocks[i];
				let cells = cellsAt( x, y, side ), cols = columns( cells );
				if( r.niche[i] || !fits( cells, r.d ) ) continue;
				// A block clear at either end along the wall.
				let P = Compass[(r.d+1)%4], along = cols.map( ([u,v]) => (u-x)*P.x + (v-y)*P.y ), lo = Math.min( ...along ), hi = Math.max( ...along );
				let ends = [ [ x+(lo-1)*P.x, y+(lo-1)*P.y ], [ x+(hi+1)*P.x, y+(hi+1)*P.y ] ];
				if( ends.some( ([u,v]) => ctx.used[ck(u,v)] !== undefined ) ) continue;
				tries.push( { cells, d: r.d, side } );
			}
			if( tries.length ) { let t = tries[ ctx.rand.intRange( 0, tries.length ) ]; return put( t.cells, t.d, t.side ); }
			if( ctx.chance ) return false;
			// No straight wall long enough (a cavern's, a round room's): what doesn't stick to its wall stands out on the
			// floor instead (Ken, 12 Dec 2026: a bookcase doesn't stick to the wall; a shelf does).
			if( !prop.sticks && middle() ) return true;
			if( ctx.district ) {
				// What took each of its blocks.
				let why = [ ...ctx.within ].map( k => { let [x,y] = k.split(',').map( Number ); return k+' '+( !ctx.open(x,y) ? ( ctx.used[k] !== undefined ? 'taken' : 'blocked' ) : pathAt(k) ? 'the path' : lit[k] ? 'a light' : floor.flat(x,y) === null ? 'not flat' : 'free' ); } );
				throw new Error( 'Dressing '+room.id+': no place in its '+ctx.district+' for its '+name+( prop.sticks ? ', which sticks to a wall: a district has none' : '' )+' ('+why.join(', ')+'; js/roomDistricts.js, DistrictKinds: its size and dress)' );
			}
			throw new Error( 'Dressing '+room.id+': no free wall for its '+name+( prop.sticks ? ', which sticks to one' : ', nor floor' )+' (a '+room.beat.purpose+' '+o.w+'×'+o.d+'; its room plan\'s min, js/purposes.js)' );
		}
		// Rows of a prop (purpose.rows: a field's crops) across the floor along its longer side, every other row, off
		// the path, on flat floor, where nothing stands.
		placeRows(room,name,ctx) {
			let prop = Props[name], inside = room.inside, floor = inside.floor, o = room.plan.outline, alongX = o.w >= o.d;
			if( !prop || prop.piece || prop.tall != 1 ) throw new Error( 'Dressing '+room.id+': its rows of '+name+' are no prop a block high (Props, js/dress.js)' );
			let lit = new Set( inside.lights.concat( room.dress.lights ).map( l => ck(l.bx,l.by) ) );
			for( let [x0,y0,x1,y1] of o.rects ) for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) {
				if( ( alongX ? y : x ) % 2 == 0 || !ctx.open(x,y) || inside.path[ck(x,y)] || lit.has( ck(x,y) ) || floor.flat(x,y) === null ) continue;
				room.dress.props.push( { bx: x, by: y, name: name, tall: 1, look: prop.look || name, lies: null } );
				ctx.take( x, y, -1 );
			}
		}

		// A room's stubs (js/room.js, placeStubs): each furnished as what it is for (StubKinds), props
		// against its walls but the one with its doorway, a block clear before the doorway, and a
		// light on its floor at the back.
		dressStubs(room,rand) {
			let plan = room.plan, dress = room.dress;
			for( let st of plan.stubs ) {
				let kind = StubKinds[st.kind];
				if( !kind ) throw new Error( 'Dressing '+room.id+': no StubKinds.'+st.kind+' (js/dress.js) for its stub (RoomThemes purposes '+room.beat.purpose+' stubs, js/room.js)' );
				let C = Compass[st.d], inside = new Set( st.blocks.map( b => ck(...b) ) ), clear = new Set();
				for( let [x,y] of st.door ) clear.add( ck( x+C.x, y+C.y ) );	// before its doorway
				// Its back: the blocks farthest in; the light there, in the middle.
				let depth = ([x,y]) => (x-st.ix)*C.x + (y-st.iy)*C.y, deep = Math.max( ...st.blocks.map( depth ) );
				let back = st.blocks.filter( b => depth(b) == deep ).sort( (p,q) => (p[0]-q[0]) + (p[1]-q[1]) );
				let light = back[ back.length >> 1 ];
				dress.lights.push( { bx: light[0], by: light[1], strength: this.base, why: 'in the '+st.kind+' stub' } );
				// Against a wall: a block of it with the stub's wall beside it, not the doorway's row.
				let walled = ([x,y]) => Compass.some( c => !inside.has( ck(x+c.x,y+c.y) ) ) && depth([x,y]) > 2;
				let spots = st.blocks.filter( b => walled(b) && !clear.has( ck(...b) ) && !( b[0] == light[0] && b[1] == light[1] ) );
				for( let b of spots ) {
					if( !rand.chance100( kind.full ) ) continue;
					let name = pickWeighted( kind.props, rand ), prop = Props[name];
					if( !prop ) throw new Error( 'Dressing: StubKinds.'+st.kind+' names prop '+name+', not in Props (js/dress.js)' );
					dress.props.push( { bx: b[0], by: b[1], name: name, tall: prop.tall, look: name, lies: null } );	// look, lies: furnish
				}
			}
		}

		// Whether a hall is worked, made by people (Ken, 2 Dec 2026: "only worked rooms, which get a
		// flag saying it is made by people. hallways need this too"), or a natural passage: the one
		// place that says it, read as hall.worked (decor, and rough natural halls: js/hall.js). Its theme's
		// hall forms say it (DressThemes halls.worked: a cave's are natural, the rest worked), and
		// its form must agree: a colonnade is built, so a natural theme can't have one. A room's
		// flag is its program.worked (js/room.js, planRoom).
		hallWorked(hall) {
			let h = this.theme.halls, where = 'DressThemes.'+this.layout.theme.name+'.halls';
			if( typeof h.worked != 'boolean' ) throw new Error( where+'.worked is '+h.worked+', not true or false (js/dress.js): whether its halls are made by people' );
			if( !h.worked && h.colonnade ) throw new Error( where+' is natural (worked: false) but has colonnades ('+h.colonnade+'%), which are built: one of them is wrong' );
			return h.worked;
		}

		// Checks what it decided, trusting nothing build meant.
		check() {
			let problems = [];
			for( let id in this.layout.rooms ) {
				let room = this.layout.rooms[id], plan = room.plan, inside = room.inside, dress = room.dress;
				if( !dress ) { problems.push( id+': not dressed' ); continue; }
				for( let h of room.beat.holds ) {
					if( h == 'treasure' && !dress.loot.some( l => l.kind == 'chest' ) ) problems.push( id+': holds treasure but has no chest' );
					if( h.startsWith('key:') && !dress.loot.some( l => l.kind == 'plinth' ) ) problems.push( id+': holds a key but has no plinth' );
				}
				let at = {}, stubAt = new Set( [].concat( ...plan.stubs.map( st => st.blocks ) ).map( b => ck(...b) ) );	// a stub's inside is the room's too (js/room.js, placeStubs)
				let place = (what,bx,by) => {
					if( !plan.outline.has(bx,by) && !stubAt.has( ck(bx,by) ) ) problems.push( id+': '+what+' at ('+bx+','+by+') is outside the room' );
					if( at[ck(bx,by)] ) problems.push( id+': '+what+' and '+at[ck(bx,by)]+' share block column ('+bx+','+by+')' );
					at[ck(bx,by)] = what;
				};
				for( let l of inside.lights ) at[ck(l.bx,l.by)] = 'a light';
				for( let l of dress.loot ) place( 'the '+l.name, l.bx, l.by );
				for( let l of dress.lights ) place( 'a light '+l.why, l.bx, l.by );
				for( let r of dress.rubble ) place( 'rubble', r.bx, r.by );
				for( let p of dress.props ) {
					if( !p.cells ) { place( 'a '+p.name, p.bx, p.by ); continue; }
					for( let k of new Set( p.cells.map( c => ck(c[0],c[1]) ) ) ) place( 'a '+p.name, ...k.split(',').map( Number ) );
				}
				// A niche is in the room's wall, never in a door's row (its middle and lips).
				for( let n of dress.niches ) for( let [x,y] of n.blocks ) {
					let C = Compass[n.d], P = Compass[(n.d+1)%4];
					if( inside.doors.some( q => q.dir == n.d && (x-q.ix)*C.x + (y-q.iy)*C.y == 0 && Math.abs( (x-q.ix)*P.x + (y-q.iy)*P.y ) <= 1 ) ) problems.push( id+': a niche in the door at ('+x+','+y+')' );
					if( plan.outline.has( x+C.x, y+C.y ) ) problems.push( id+': a niche at ('+x+','+y+') faces into the room, not a wall' );
				}
			}
			if( problems.length ) throw new Error( 'Dressing seed '+this.story.seed+' is broken:\n  '+problems.join('\n  ') );
			this.checked = true;
			return this;
		}

		text() {
			let n = { chests: 0, keys: 0, niches: 0, sleepers: 0, broken: 0, rubble: 0, entities: 0, short: 0, props: 0 };	// a hall's dressing is its piece's (js/hall.js), told with the carving
			for( let id in this.layout.rooms ) {
				let d = this.layout.rooms[id].dress;
				for( let l of d.loot ) l.kind == 'chest' ? n.chests++ : n.keys++;
				for( let x of d.niches ) { n.niches++; if( x.sleeper ) n.sleepers++; if( x.broken ) n.broken++; }
				n.rubble += d.rubble.length;
				n.props += d.props.length;
				n.entities += d.entities.length;
				n.short += d.short;
			}
			let many = (k,one,more) => k+' '+(k==1 ? one : more);
			return 'dressing'+(this.ruined ? ' (dilapidated)' : '')+': '+many(n.chests,'chest','chests')+', '+many(n.keys,'key','keys')+' on plinths, '+n.niches+' burial niches ('+n.sleepers+' with sleepers who wake'+(n.broken ? ', '+n.broken+' broken open' : '')+')'
				+ (n.rubble ? ', '+n.rubble+' heaps of rubble' : '')+', '+n.props+' props, '+n.entities+' entities'+(n.short ? ' ('+n.short+' short: no floor left)' : '')
				+ ', in '+this.ms+' ms';
		}
	}

	return {
		DressThemes: DressThemes,
		Props: Props,
		StubKinds: StubKinds,	// what a stub is for: tools/purposes.js prints it for community
		Dressing: Dressing,
	};
});
