Module.add('dress',function() {

	// Dressing: the fifth layer of the dungeon generator (design.md, 5. Dressing). After the rooms
	// are furnished and have decided their lights (js/room.js), before the blocks (js/carve.js), it
	// decides what dresses each room and hall:
	//   - loot: a chest for each treasure a room holds, a plinth for each key, with a light;
	//   - decor: what lies in the burial niches (a room's are its feature, js/room.js; a hall's are
	//     chosen here, as halls have no shapes yet): the dead, some a sleeper who wakes (a spawner);
	//     in a dilapidated dungeon some niches broken open, and rubble along the walls;
	//   - the halls' lights (rooms decide their own);
	//   - monsters by each beat's difficulty. map.html and the overview show them. (Traps are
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
	//   purposes: by room purpose (js/story.js, StoryPlans purposes): props, { prop: weight } along
	//     its free walls, on % of each 3 blocks of them (walls); kinds, its monsters in place of the theme's; a runner
	//     down its path (runner). Every purpose a theme's story names must be here.
	// The way home's room, a foyer in every theme (Ken, 3 Dec 2026, l3: "nope it is a foyer."; js/story.js,
	// HomePurposes): a modest, tidy entrance hall, a bench or two and maybe a table, nothing to loot.
	let Foyer = { props: { BENCH: 3, TABLE: 1 }, walls: 25 };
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
			monsters:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,0], spurEnd: [0,1] },	// least and most standing in a room
			kinds:		[ 'ghoul', 'giant rat' ],	// no skeletons: they rise from bone piles (Ken, 1 Dec 2026; js/monsters.js, rise)
			boss:		'barrow lord',				// on the climax's dais
			rubble:		30,							// % of 3 blocks of free wall with rubble, when dilapidated
			halls:		{ arches: 3, tall: 30, wide: 10, colonnade: 20, pit: 15, worked: true },
			water:		[],
			purposes: {
				vestibule:	{ props: { URN: 1 }, walls: 30 },
				ossuary:	{ props: { BONEPILE: 3, URN: 1, CRATE: 0.15 }, walls: 50, kinds: [ 'ghoul' ] },	// a crate rare, here and in a tomb (Ken, 1 Dec 2026: dead flesh for ghouls, js/play.js)
				guardroom:	{ props: { RACK: 3, TABLE: 1, BARREL: 1 }, walls: 60 },
				library:	{ props: { BOOKSHELF: 1 }, walls: 85, kinds: [ 'ghost' ] },
				barracks:	{ props: { BED: 4, RACK: 1, BARREL: 1 }, walls: 70 },
				shrine:		{ props: { ALTAR: 1, URN: 2 }, walls: 30, runner: true, kinds: [ 'ghoul', 'wraith' ] },
				treasury:	{ props: { URN: 2, CRATE: 1 }, walls: 50 },
				tomb:		{ props: { URN: 2, BONEPILE: 1, CRATE: 0.1 }, walls: 40, runner: true },
				foyer:		Foyer,
			},
		},
		sewer: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			monsters:	{ entry: [0,0], E: [1,3], M: [2,3], H: [3,5], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'giant rat', 'sewer ooze', 'cultist' ],
			boss:		'rat king',
			rubble:		25,
			halls:		{ arches: 4, tall: 10, wide: 5, colonnade: 0, pit: 10, worked: true },
			water:		[ { water: 'channel' } ],
			purposes: {
				outfall:			{ props: { BARREL: 1 }, walls: 20 },
				junction:			{ props: { BARREL: 1, CRATE: 1 }, walls: 25 },
				sluice:				{ props: { BARREL: 1 }, walls: 20 },
				'rat nest':			{ props: { NEST: 3, BONEPILE: 1 }, walls: 70, kinds: [ 'giant rat', 'giant rat', 'rat swarm' ] },
				'smugglers\' den':	{ props: { CRATE: 3, BARREL: 2, SACK: 2, TABLE: 1 }, walls: 80, kinds: [ 'smuggler', 'cutthroat' ] },
				storeroom:			{ props: { CRATE: 2, BARREL: 2, SACK: 1 }, walls: 75 },
				lair:				{ props: { NEST: 2, BONEPILE: 1 }, walls: 50 },
				foyer:				Foyer,
			},
		},
		cistern: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			monsters:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'drowned one', 'giant frog', 'water snake' ],
			boss:		'the thing beneath',
			rubble:		25,
			halls:		{ arches: 2, tall: 45, wide: 15, colonnade: 40, pit: 5, worked: true },
			water:		[ { water: 'channel' }, { share: 50, water: 'flooded' } ],
			purposes: {
				gatehouse:		{ props: { BARREL: 1 }, walls: 20 },
				reservoir:		{ props: { URN: 1 }, walls: 15 },
				'pump room':	{ props: { WHEEL: 2, BARREL: 1, CRATE: 1 }, walls: 60, kinds: [ 'drowned one', 'clockwork guardian' ] },
				'filter beds':	{ props: { URN: 1, SACK: 1 }, walls: 25 },
				shrine:			{ props: { ALTAR: 1, URN: 2 }, walls: 30, runner: true, kinds: [ 'drowned priest', 'drowned one' ] },
				storeroom:		{ props: { CRATE: 2, BARREL: 2 }, walls: 70 },
				'drowned hall':	{ props: { URN: 1 }, walls: 15 },
				foyer:			Foyer,
			},
		},
		cave: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			monsters:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'cave spider', 'goblin', 'cave bear' ],
			boss:		'troll',
			rubble:		45,
			halls:		{ arches: 3, archShare: 50, tall: 35, wide: 40, colonnade: 0, pit: 25, worked: false },	// timber arches in half the halls (Ken, 2 Dec 2026, o10: "fifty fifty")
			water:		[],
			purposes: {
				mouth:				{ props: { MUSHROOM: 1, BONEPILE: 1 }, walls: 25 },
				grotto:				{ props: { MUSHROOM: 2, STALAGMITE: 2 }, walls: 40 },
				'mushroom garden':	{ props: { MUSHROOM: 1 }, walls: 90, kinds: [ 'myconid', 'giant slug' ] },
				'bat roost':		{ props: { BONEPILE: 1, STALAGMITE: 1 }, walls: 40, kinds: [ 'giant bat', 'giant bat', 'cave spider' ] },
				camp:				{ props: { CRATE: 1, SACK: 2, BED: 2, BARREL: 1 }, walls: 70, kinds: [ 'goblin', 'goblin archer' ] },
				'ore vein':			{ props: { ORE: 3, CRATE: 1 }, walls: 60, kinds: [ 'kobold miner', 'goblin' ] },
				chasm:				{ props: { STALAGMITE: 1 }, walls: 30, kinds: [ 'giant bat', 'cave spider' ] },
				den:				{ props: { BONEPILE: 2, NEST: 1 }, walls: 50 },
				foyer:				Foyer,
			},
		},
		// Mines (Ken, 2 Dec 2026: "make Mines (a new theme) have timber regularly. mines count as
		// worked."): a timber set every second unit of every hall's straight runs (arches with sets),
		// shafts under bridges (pits), ore, carts' loads in crates and barrels, winches.
		mines: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			monsters:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'kobold miner', 'goblin', 'giant rat', 'cave spider' ],
			boss:		'kobold foreman',
			rubble:		40,
			halls:		{ arches: 2, sets: true, tall: 10, wide: 15, colonnade: 0, pit: 20, worked: true },	// every hall timbered, no archShare
			water:		[],
			purposes: {
				adit:				{ props: { CRATE: 1, BARREL: 1 }, walls: 25 },
				gallery:			{ props: { ORE: 2, CRATE: 1, BARREL: 1 }, walls: 40 },
				'tool store':		{ props: { RACK: 2, CRATE: 2, BARREL: 1, SACK: 1 }, walls: 75 },
				'ore face':			{ props: { ORE: 3, CRATE: 1, SACK: 1 }, walls: 70, kinds: [ 'kobold miner', 'kobold miner', 'goblin' ] },
				'winch room':		{ props: { WHEEL: 2, BARREL: 1, CRATE: 1 }, walls: 50 },
				'miners\' bunks':	{ props: { BED: 4, TABLE: 1, BARREL: 1 }, walls: 70, kinds: [ 'goblin', 'kobold miner' ] },
				'deep working':		{ props: { ORE: 2, BONEPILE: 1, CRATE: 1 }, walls: 50 },
				foyer:				Foyer,
			},
		},
	};

	// What stands against a wall (js/carve.js names each block in its palette): its height in
	// blocks; row: it fills all three blocks of the wall (a bookshelf), not one.
	let Props = {
		BOOKSHELF:	{ tall: 2, row: true },
		RACK:		{ tall: 2 },
		BED:		{ tall: 1, row: true },
		TABLE:		{ tall: 1 },
		BENCH:		{ tall: 1, row: true },
		BARREL:		{ tall: 1 },
		CRATE:		{ tall: 1 },
		SACK:		{ tall: 1 },
		URN:		{ tall: 1 },
		ALTAR:		{ tall: 1 },
		BONEPILE:	{ tall: 1 },
		NEST:		{ tall: 1 },
		WHEEL:		{ tall: 2 },
		MUSHROOM:	{ tall: 1 },
		STALAGMITE:	{ tall: 2 },
		ORE:		{ tall: 2 },
	};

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
			this.theme = DressThemes[name];
			if( !this.theme ) throw new Error( 'Dressing: no DressThemes.'+name+' (js/dress.js)' );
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
			// A hall's dressing is its own (js/hall.js, built by the carving); here only whether it is worked.
			for( let id in this.layout.halls ) this.layout.halls[id].worked = this.hallWorked( this.layout.halls[id] );
			this.ms = Date.now() - t0;
			this.check();
			this.interiors.dressed = this;
			return this;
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
			let dress = room.dress = { loot: [], lights: [], niches: [], rubble: [], monsters: [], props: [], runner: !!purpose.runner };	// no runner named: none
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
			for( let r of runs ) {
				for( let i=0 ; i<r.blocks.length ; ++i ) {
					if( !rand.chance100(purpose.walls/3) ) continue;
					let name = pickWeighted( purpose.props, rand ), prop = Props[name];
					let blocks = r.blocks.slice( i, i + ( prop.row ? 3 : 1 ) );
					if( blocks.length < ( prop.row ? 3 : 1 ) ) continue;
					let ok = (x,y) => open(x,y) && !inside.path[ck(x,y)] && !cornered(x,y,r.d);
					let ends = [ r.blocks[i-1], r.blocks[i+blocks.length] ].filter( b => b );
					if( !blocks.every( ([x,y],k) => ok(x,y) && !r.niche[i+k] ) || ends.some( ([x,y]) => used[ck(x,y)] !== undefined ) ) continue;
					for( let [x,y] of blocks ) {
						dress.props.push( { bx: x, by: y, name: name, tall: prop.tall } );
						take( x, y, r.d );
					}
					i += blocks.length;	// and the block clear after it
				}
			}
			// Monsters: a boss on the climax's dais; the rest on the floor, each the best rated of a few
			// blocks drawn (Ken, 4 Dec 2026: desirability, not rules): away from the way in (within 4
			// of it, poor), and room apart from one another (within 2, poor).
			if( beat.role == 'climax' && daisMiddle ) {
				dress.monsters.push( { bx: daisMiddle[0], by: daisMiddle[1], kind: this.theme.boss, boss: true } );
			}
			let [lo,hi] = this.table('monsters',beat);
			let count = rand.intRange( lo, hi+1 );
			let floorBlocks = [];
			for( let [x0,y0,x1,y1] of o.rects ) for( let y=y0 ; y<y1 ; ++y ) for( let x=x0 ; x<x1 ; ++x ) {
				if( inside.blocked[ck(x,y)] || floor.flat(x,y) === null || ( x == entry.ix && y == entry.iy ) || inside.stubFront[ck(x,y)] ) continue;
				floorBlocks.push( [x,y] );
			}
			let kinds = purpose.kinds || this.theme.kinds;	// a purpose with no monsters of its own has the theme's
			let rateMonster = ([x,y]) => {
				let rate = Math.min( 0, ( Math.abs(x-entry.ix) + Math.abs(y-entry.iy) - 5 )/3 );
				for( let m of dress.monsters ) { let g = Math.max( Math.abs(m.bx-x), Math.abs(m.by-y) ); if( g <= 2 ) rate -= g <= 1 ? 2 : 1; }
				return rate;
			};
			for( let i=0 ; i<count && floorBlocks.length ; ++i ) {
				let best = null;
				for( let k=0 ; k<12 ; ++k ) {
					let at = rand.intRange( 0, floorBlocks.length ), rate = rateMonster( floorBlocks[at] ) + rand.floatRange( 0, 0.3 );
					if( !best || rate > best.rate ) best = { rate: rate, at: at };
				}
				let [x,y] = floorBlocks.splice( best.at, 1 )[0];
				dress.monsters.push( { bx: x, by: y, kind: kinds[ rand.intRange(0,kinds.length) ] } );
			}
			this.dressStubs( room, rand );
			dress.short = count - (dress.monsters.length - (beat.role == 'climax' && daisMiddle ? 1 : 0));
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
					dress.props.push( { bx: b[0], by: b[1], name: name, tall: prop.tall } );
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
				for( let p of dress.props ) place( 'a '+p.name, p.bx, p.by );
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
			let n = { chests: 0, keys: 0, niches: 0, sleepers: 0, broken: 0, rubble: 0, monsters: 0, short: 0, props: 0, arch: 0, tall: 0, wide: 0, colonnade: 0, pit: 0, rough: 0, crawls: 0, narrow: 0 };
			for( let id in this.layout.rooms ) {
				let d = this.layout.rooms[id].dress;
				for( let l of d.loot ) l.kind == 'chest' ? n.chests++ : n.keys++;
				for( let x of d.niches ) { n.niches++; if( x.sleeper ) n.sleepers++; if( x.broken ) n.broken++; }
				n.rubble += d.rubble.length;
				n.props += d.props.length;
				n.monsters += d.monsters.length;
				n.short += d.short;
			}
			for( let id in this.layout.halls ) {
				let d = this.layout.halls[id].dress;
				for( let x of d.niches ) { n.niches++; if( x.sleeper ) n.sleepers++; if( x.broken ) n.broken++; }
				for( let f of d.forms ) for( let k of ['arch','tall','colonnade','pit'] ) if( f[k] ) n[k]++;
				for( let f of d.forms ) if( f.wide.length && !f.colonnade ) n.wide++;
				for( let f of d.forms ) if( f.rough ) n.rough++;
				for( let c of d.crawls ) { n.crawls++; if( c.narrow ) n.narrow++; }
			}
			let many = (k,one,more) => k+' '+(k==1 ? one : more);
			return 'dressing'+(this.ruined ? ' (dilapidated)' : '')+': '+many(n.chests,'chest','chests')+', '+many(n.keys,'key','keys')+' on plinths, '+n.niches+' burial niches ('+n.sleepers+' with sleepers who wake'+(n.broken ? ', '+n.broken+' broken open' : '')+')'
				+ (n.rubble ? ', '+n.rubble+' heaps of rubble' : '')+', '+n.props+' props, '+n.monsters+' monsters'+(n.short ? ' ('+n.short+' short: no floor left)' : '')
				+ '; halls: '+n.arch+' arches, '+n.tall+' units raised, '+n.wide+' widened, '+n.colonnade+' in colonnades, '+n.pit+' over pits'+(n.rough ? ', '+n.rough+' rough' : '')+(n.crawls ? ', '+many(n.crawls,'squeeze','squeezes')+' to crawl ('+n.narrow+' 1×1)' : '')+', in '+this.ms+' ms';
		}
	}

	return {
		DressThemes: DressThemes,
		Props: Props,
		Dressing: Dressing,
	};
});
