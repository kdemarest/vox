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

	let U = 3;
	let ck = (x,y) => x+','+y;
	let wk = (x,y,dir) => x+','+y+'|'+dir;
	// Squeezes in rough natural halls (roughHall; Ken, 2 Dec 2026: "a true cave tends to require
	// crawling"): % of natural halls with one; its length in blocks, from and to; % of them 1 wide
	// as well as 1 high.
	let Squeeze = { chance: 30, from: 2, to: 3, narrow: 33 };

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
			for( let id in this.layout.halls ) this.dressHall( this.layout.halls[id] );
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
			let open = (x,y) => used[ck(x,y)] === undefined && !inside.blocked[ck(x,y)];
			// Loot: a chest for treasure, a plinth for a key; on the dais if the room has one, else on
			// the floor, its light beside it, rated (Ken, 4 Dec 2026: desirability, not rules): off the
			// path, far from the way in, by the wall rather than out on the floor, before a free wall
			// rather than a niche.
			let dais = inside.taken.find( t => t.feature == 'dais' );
			let daisBlocks = dais ? [].concat( ...dais.sites.map( s => s.blocks ) ) : [];
			let daisBack = null, daisMiddle = null;
			if( daisBlocks.length ) {
				// The loot's place on it: its back row's middle, or the nearest to it off the path
				// and clear of a door onto the dais and of a light.
				let yb = Math.max( ...daisBlocks.map( b => b[1] ) ), mid = daisBlocks.filter( b => b[1] == yb ).sort( (p,q) => p[0]-q[0] );
				mid = mid[ mid.length >> 1 ];
				let clear = ([x,y]) => !inside.path[ck(x,y)] && !lit[ck(x,y)] && !inside.doors.some( q => Math.abs(q.ix-x) <= 1 && Math.abs(q.iy-y) <= 1 );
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
				if( inside.blocked[ck(x,y)] || floor.flat(x,y) === null || ( x == entry.ix && y == entry.iy ) ) continue;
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
			dress.short = count - (dress.monsters.length - (beat.role == 'climax' && daisMiddle ? 1 : 0));
		}

		// A hall's lights (one every lighting.hallEvery units on alternate walls, never on a stair
		// or at its ends; spurs a step dimmer; the way on starting a step stronger; one at the foot
		// of each stair), and its niches on the walls left.
		dressHall(hall) {
			let beat = hall.beat, role = beat.role, path = hall.path;
			let rand = this.story.rng( 'dress', hall.id );
			hall.worked = this.hallWorked( hall );	// before its forms, so they (and the carving) can follow it
			let dress = hall.dress = { lights: [], niches: [], unlit: [], crawls: [], forms: this.formHall( hall, this.story.rng( 'hall forms', hall.id ) ) };
			let forms = dress.forms;
			let every = this.lighting.hallEvery[role];
			if( !every ) throw new Error( 'Dressing: RoomThemes lighting.hallEvery has nothing for hall role '+role+' (js/room.js)' );
			let base = role == 'spur' ? Math.max( 1, this.base-1 ) : this.base;
			let want = {};	// path index → strength
			for( let n=2 ; n<path.length-2 ; n+=every ) want[n] = base;
			if( role == 'main' ) {
				let n = path.findIndex( (p,i) => i >= 1 && !p.stair );
				if( n > 0 && n < path.length-1 ) { delete want[n+1]; delete want[n-1]; want[n] = Math.min( 3, base+1 ); }
			}
			for( let n=1 ; n<path.length ; ++n ) {
				let p = path[n];
				if( !p.stair ) continue;
				let foot = p.z > path[n-1].z ? n-1 : path.findIndex( (q,i) => i > n && !q.stair );
				if( foot <= 0 || foot >= path.length-1 || path[foot].stair ) continue;	// at a door: the room lights it
				if( want[foot-1] || want[foot+1] ) continue;	// one near enough already
				want[foot] = Math.max( want[foot] || 0, base );
			}
			// The walls of a level unit: the sides not toward the units before and after it.
			let wallsOf = (n) => {
				let p = path[n], q = path[n-1], r = path[n+1];
				let dir = Compass.findIndex( c => c.x==p.x-q.x && c.y==p.y-q.y );
				return [ (dir+3)%4, (dir+1)%4 ].filter( d => {
					let c = Compass[d];
					return !(r && r.x==p.x+c.x && r.y==p.y+c.y) && !(q.x==p.x+c.x && q.y==p.y+c.y);
				} );
			};
			let side = 0;
			let litSide = {};
			for( let n of Object.keys(want).map(Number).sort( (a,b) => a-b ) ) {
				if( path[n].stair ) continue;	// lights hang on level units only
				let sides = wallsOf(n);
				if( side ) sides.reverse();
				side ^= 1;
				if( !sides.length ) { dress.unlit.push( hall.id+': unit '+n+' has no wall to hang a light on' ); continue; }
				let out = this.ruined && rand.chance100( want[n] > base ? this.lighting.out.purpose : this.lighting.out.plain );
				// On a widened side the wall is a block further out, on dry floor. In flooded water a
				// light that stands on the floor (a candle, 1; a brazier, 4) would stand on the water,
				// so it is the nearest that hangs on the wall instead (a sconce, 2; a torch, 3:
				// js/carve.js, LightMat).
				let off = forms[n].wide.includes(sides[0]) ? 2 : 1;
				let strength = want[n];
				if( forms[n].water == 'flooded' && off == 1 ) strength = strength == 1 ? 2 : strength == 4 ? 3 : strength;
				dress.lights.push( { n: n, side: sides[0], strength: strength, out: out, off: off } );
				litSide[n+'|'+sides[0]] = true;
			}
			// Niches: on level units away from the doors, on walls with no light.
			let toRoom = this.layout.rooms[hall.to].beat;
			let sleepers = role == 'main' ? this.table('sleepers',toRoom) : this.theme.sleepers.spurEnd;
			let niched = {};
			let own = {};
			for( let q of path ) own[ck(q.x,q.y)] = true;
			for( let n=2 ; n<path.length-2 ; ++n ) {
				if( path[n].stair || path[n-1].stair || path[n+1].stair ) continue;
				if( forms[n].wide.length || forms[n].pit ) continue;	// no niche in a widened wall, or over a pit
				for( let d of wallsOf(n) ) {
					if( forms[n-1].wide.includes(d) || forms[n+1].wide.includes(d) ) continue;	// it would break into the widening beside it
					// A niche eats a block of the rock beside the hall; where the hall turns back past
					// it (a unit of its own beside or diagonal to it on that side), too little is left.
					let C = Compass[d], P = Compass[(d+1)%4], p = path[n];
					if( [0,1,-1].some( k => own[ck(p.x+C.x+P.x*k, p.y+C.y+P.y*k)] ) ) continue;
					if( litSide[n+'|'+d] || niched[(n-1)+'|'+d] || !rand.chance100(this.theme.niches.hall) ) continue;	// apart, as in rooms
					niched[n+'|'+d] = true;
					let broken = this.ruined && rand.chance100(this.theme.broken);
					dress.niches.push( { n: n, side: d, broken: broken, sleeper: !broken && rand.chance100(sleepers) } );
				}
			}
			// A natural hall is rough, last, round what's placed above, on its own rolls, so the
			// rest of its dressing comes out as it did before halls were rough.
			if( !hall.worked ) this.roughHall( hall, this.story.rng( 'hall rough', hall.id ) );
			if( !hall.worked ) this.squeezeHall( hall, this.story.rng( 'hall squeeze', hall.id ) );
		}

		// A natural hall's rough walls and ceiling (Ken, 2 Dec 2026: "if rough cave hallways don't
		// yet exist they should, with little one block swerves and plus or minus ceiling of block for
		// short stretches. leave their floor flat for now"). Along each stretch of level units, block
		// by block: its walls bulge out, pinch in, or jog a block to a side, for 2 to 4 blocks at a
		// time between plain stretches; and its ceiling rises or drops a block, the same. A wall's
		// pinch and the ceiling's drop may land on the same row (Ken, 2 Dec 2026, r7: "allow."). Never
		// both walls in at once, and the ceiling never under 2, so it's at least 2 wide and 2 high;
		// only a squeeze (squeezeHall) is less. Its floor stays flat. A wall swerves out only where a
		// widening could (the units beside are no one's) and not on a side already widened; the
		// ceiling rises only where a raised one could, and not on a unit already raised. Held
		// straight, so what's there still fits: a light's middle row on its side, an arch's middle
		// row, a niche's wall (and its neighbours' on that side swerve no further out), a pit's and a
		// flooded unit's walls.
		// Round turns and near stairs too (Ken, 2 Dec 2026, r5: "yes. when in doubt, widen."): the
		// walls' tracks run on through a turn, whose outer walls (the side it turns from, and the
		// wall ahead) follow the outer side's track, the wall ahead mirroring the side about the
		// corner; a turn's walls only bulge, never pinch (when in doubt, widen), and where both bulge
		// at the corner the corner's block opens too (js/carve.js, roughTop), and none bulges out on a
		// turn with a niche. A unit beside a stair or a hall's end (a landing) keeps its row against
		// it plain, for the stair's rising ceiling and the doorway; a turn beside one stays plain.
		// forms[n].rough: { walls: [ { side, along, rows } ], ceilAlong, ceil: rows }, each rows
		// three offsets, the rows from the unit's middle -1, 0, +1 along its along (a way): a wall's
		// -1 in, +1 out; the ceiling's -1 down, +1 up (js/carve.js, roughTop). A straight unit's two
		// walls are its sides, along its way; a turn's are its outer two.
		roughHall(hall,rand) {
			let path = hall.path, forms = hall.dress.forms, grid = this.layout.hallGrid( hall ), last = path.length-1;	// on the hall's own lattice (js/bluLayout.js, BluDungeon.hallGrid)
			let dirAt = (n) => Compass.findIndex( c => c.x==path[n].x-path[n-1].x && c.y==path[n].y-path[n-1].y );
			let edge = (n) => n == 0 || n == last || path[n].stair;	// a stair or an end, whose neighbours are landings
			let turn = (n) => dirAt(n) != dirAt(n+1);
			let roughs = (n) => n >= 1 && n <= last-1 && !path[n].stair && !( turn(n) && ( edge(n-1) || edge(n+1) ) );
			let open = (x,y,z) => { let c = grid.get(x,y,z); return !!c && (c.kind == 'room' || c.kind == 'hall'); };
			let clear = (x,y,z) => [-1,0,1].every( i => [-1,0,1].every( j => !open(x+i,y+j,z) ) );
			let canWiden = (n,side,along) => {
				let p = path[n], C = Compass[side], P = Compass[along];
				return [-1,0,1].every( k => [-1,0,1].every( dz => !open( p.x+C.x+P.x*k, p.y+C.y+P.y*k, p.z+dz ) ) );
			};
			let niched = (n,side) => hall.dress.niches.some( x => x.n == n && x.side == side );
			let lit = (n,side) => hall.dress.lights.some( l => l.n == n && l.side == side );
			// A track of offsets along L blocks: plain stretches of 2 to 5 between turns of 2 to 4,
			// each turn's offsets one of shapes.
			let track = (L,shapes,none) => {
				let out = [], plain = true;
				while( out.length < L ) {
					let len = plain ? rand.intRange(2,6) : rand.intRange(2,5);
					let v = plain ? none : shapes[ rand.intRange(0,shapes.length) ];
					for( let i=0 ; i<len && out.length < L ; ++i ) out.push( v );
					plain = !plain;
				}
				return out;
			};
			let runs = [], run = [];
			for( let n=0 ; n<path.length ; ++n ) {
				if( roughs(n) ) { run.push(n); continue; }
				if( run.length ) runs.push(run);
				run = [];
			}
			if( run.length ) runs.push(run);
			for( let r of runs ) {
				let L = r.length*U;
				// Bulge, pinch or jog, to either side: [ the right side's offset, the left's ], as one goes along.
				let walls = track( L, [ [1,0], [0,1], [-1,0], [0,-1], [1,-1], [-1,1] ], [0,0] );
				let ceil = track( L, [ 1, -1 ], 0 );
				r.forEach( (n,m) => {
					let f = forms[n], p = path[n], a = dirAt(n), b = dirAt(n+1), bends = a != b;
					let raise = !f.tall && clear( p.x, p.y, p.z+1 ) && clear( p.x, p.y, p.z+2 );
					// The row against a stair or an end stays plain (a landing).
					let plain = (k) => (k == 0 && edge(n-1)) || (k == U-1 && edge(n+1));
					// Its walls: a straight unit's sides (right, track 0; left, 1); a turn's outer two,
					// on the outer side's track (the right on a left turn), the wall ahead mirrored.
					let outer = b == (a+3)%4 ? 0 : 1;
					let list = !bends ? [ { side: (a+1)%4, along: a, track: 0 }, { side: (a+3)%4, along: a, track: 1 } ]
						: [ { side: (b+2)%4, along: a, track: outer }, { side: a, along: b, track: outer, mirror: true } ];
					let rough = { walls: list.map( w => ({ side: w.side, along: w.along, rows: [] }) ), ceilAlong: a, ceil: [] };
					let any = false;
					for( let k=0 ; k<U ; ++k ) {
						let c = plain(k) ? 0 : ceil[m*U+k];
						if( (c > 0 && !raise) || (k == 1 && f.arch) ) c = 0;
						rough.ceil.push( c );
						any = any || c != 0;
					}
					list.forEach( (w,i) => {
						for( let k=0 ; k<U ; ++k ) {
							let o = plain(k) ? 0 : walls[ m*U + (w.mirror ? U-1-k : k) ][ w.track ];
							if( bends && o < 0 ) o = 1;	// a turn only bulges: when in doubt, widen (r5)
							if( f.pit || f.water == 'flooded' || niched(n,w.side) || (k == 1 && (f.arch || lit(n,w.side))) ) o = 0;
							if( o > 0 && bends && hall.dress.niches.some( x => x.n == n ) ) o = 0;
							if( o > 0 && !( !f.wide.includes(w.side) && canWiden(n,w.side,w.along) && !niched(n-1,w.side) && !niched(n+1,w.side) ) ) o = 0;
							rough.walls[i].rows.push( o );
							any = any || o != 0;
						}
					} );
					if( any ) f.rough = rough;
				} );
			}
		}

		// A squeeze in a natural hall (Ken, 2 Dec 2026: "for a real cave feel, a 1 high or even 1x1
		// should be allowed, but it needs a torch laying on the ground flush with the floor. a true
		// cave tends to require crawling."): in Squeeze.chance% of them, a stretch of Squeeze.from to
		// .to blocks 1 high (the body crawls at 0.8, js/body.js), Squeeze.narrow% of them 1 wide too,
		// on a straight level stretch (no turn, no landing's row), on units with nothing on them (no
		// light, niche, arch, pit, water, widening or raised ceiling). Its walls elsewhere are
		// as roughHall left them. A torch lies on the floor (FLOOR_TORCH, js/bluHall.js) at
		// its first block from the hall's start, the way the story walks it, as a sign of the crawl.
		// hall.dress.crawls: [ { rows: [ [n,k] ], narrow, torch: { n, dx, dy } } ], each row a unit
		// and its row (0..2) along its way; the torch's column from its unit's middle.
		squeezeHall(hall,rand) {
			if( !rand.chance100( Squeeze.chance ) ) return;
			let path = hall.path, dress = hall.dress, forms = dress.forms, last = path.length-1;
			let dirAt = (n) => Compass.findIndex( c => c.x==path[n].x-path[n-1].x && c.y==path[n].y-path[n-1].y );
			let edge = (n) => n == 0 || n == last || path[n].stair;
			let bare = (n) => {
				let f = forms[n];
				return n >= 1 && n <= last-1 && !path[n].stair && dirAt(n) == dirAt(n+1) && !f.pit && !f.water && !f.arch && !f.tall && !f.wide.length
					&& !dress.lights.some( l => l.n == n ) && !dress.niches.some( x => x.n == n );
			};
			// Every row one might squeeze, in order along the path; a squeeze is rows in a line.
			let rows = [];
			for( let n=1 ; n<last ; ++n ) if( bare(n) ) for( let k=0 ; k<U ; ++k ) {
				if( (k == 0 && edge(n-1)) || (k == U-1 && edge(n+1)) ) continue;
				rows.push( [n,k] );
			}
			let len = rand.intRange( Squeeze.from, Squeeze.to+1 ), narrow = rand.chance100( Squeeze.narrow );
			let next = ([n,k],[m,j]) => (m == n && j == k+1) || (m == n+1 && k == U-1 && j == 0 && dirAt(m) == dirAt(n));
			// Where a squeeze of len rows can start: its rows in a line.
			let startsOf = (len) => {
				let out = [];
				for( let i=0 ; i+len <= rows.length ; ++i ) {
					let ok = true;
					for( let j=i+1 ; j<i+len && ok ; ++j ) ok = next( rows[j-1], rows[j] );
					if( ok ) out.push( i );
				}
				return out;
			};
			let starts = startsOf( len );
			while( !starts.length && len > Squeeze.from ) starts = startsOf( --len );	// shorter where it must be
			if( !starts.length ) { dress.unlit.push( hall.id+': no straight bare stretch of '+len+' blocks for a squeeze' ); return; }
			let at = starts[ rand.intRange( 0, starts.length ) ], squeeze = rows.slice( at, at+len );
			for( let [n,k] of squeeze ) {
				let f = forms[n], a = dirAt(n);
				if( !f.rough ) f.rough = { walls: [ (a+1)%4, (a+3)%4 ].map( s => ({ side: s, along: a, rows: [0,0,0] }) ), ceilAlong: a, ceil: [0,0,0] };
				f.rough.ceil[k] = 1-U;	// 1 high
				if( narrow ) for( let w of f.rough.walls ) w.rows[k] = -1;
			}
			let [n,k] = squeeze[0], P = Compass[dirAt(n)];
			dress.crawls.push( { rows: squeeze, narrow: narrow, torch: { n: n, dx: P.x*(k-1), dy: P.y*(k-1) } } );
		}

		// Whether a hall is worked, made by people (Ken, 2 Dec 2026: "only worked rooms, which get a
		// flag saying it is made by people. hallways need this too"), or a natural passage: the one
		// place that says it, read as hall.worked (decor, and rough natural halls: roughHall). Its theme's
		// hall forms say it (DressThemes halls.worked: a cave's are natural, the rest worked), and
		// its form must agree: a colonnade is built, so a natural theme can't have one. A room's
		// flag is its program.worked (js/room.js, planRoom).
		hallWorked(hall) {
			let h = this.theme.halls, where = 'DressThemes.'+this.layout.theme.name+'.halls';
			if( typeof h.worked != 'boolean' ) throw new Error( where+'.worked is '+h.worked+', not true or false (js/dress.js): whether its halls are made by people' );
			if( !h.worked && h.colonnade ) throw new Error( where+' is natural (worked: false) but has colonnades ('+h.colonnade+'%), which are built: one of them is wrong' );
			return h.worked;
		}

		// A hall's forms (DressThemes halls; Ken, 30 Nov 2026: hall variety), one per unit of its
		// path: { wide: [sides widened a block], colonnade, tall, arch, pit, water }. Only straight
		// level units away from the ends change shape, and only where the rock round them is no
		// one's space: a widening or a raised ceiling eats a block of the unit of rock beside it,
		// leaving two; a pit digs two blocks into the unit below.
		formHall(hall,rand) {
			let path = hall.path, h = this.theme.halls, grid = this.layout.hallGrid( hall );	// on the hall's own lattice (js/bluLayout.js, BluDungeon.hallGrid)
			for( let k of ['arches','tall','wide','colonnade','pit'] ) if( h[k] === undefined ) throw new Error( 'DressThemes.'+this.layout.theme.name+'.halls has no '+k+' (js/dress.js)' );
			let forms = path.map( () => ({ wide: [] }) );
			let dirAt = (n) => Compass.findIndex( c => c.x==path[n].x-path[n-1].x && c.y==path[n].y-path[n-1].y );
			let straight = (n) => n >= 2 && n <= path.length-3 && !path[n].stair && !path[n-1].stair && !path[n+1].stair && dirAt(n) == dirAt(n+1);
			let open = (x,y,z) => { let c = grid.get(x,y,z); return !!c && (c.kind == 'room' || c.kind == 'hall'); };
			let clear = (x,y,z) => [-1,0,1].every( i => [-1,0,1].every( j => !open(x+i,y+j,z) ) );
			let canWiden = (n,side) => {
				let p = path[n], C = Compass[side], P = Compass[dirAt(n)];
				return [-1,0,1].every( k => [-1,0,1].every( dz => !open( p.x+C.x+P.x*k, p.y+C.y+P.y*k, p.z+dz ) ) );
			};
			let sidesOf = (n) => [ (dirAt(n)+1)%4, (dirAt(n)+3)%4 ];
			let runs = [], run = [];
			for( let n=0 ; n<path.length ; ++n ) {
				if( straight(n) ) { run.push(n); continue; }
				if( run.length ) runs.push(run);
				run = [];
			}
			if( run.length ) runs.push(run);
			for( let r of runs ) {
				if( r.length >= 3 && rand.chance100(h.colonnade) && r.every( n => sidesOf(n).every( s => canWiden(n,s) ) ) ) {
					for( let n of r ) { forms[n].wide = sidesOf(n); forms[n].colonnade = true; }
				}
				else for( let n of r ) {
					if( !rand.chance100(h.wide) ) continue;
					let side = sidesOf(n)[ rand.intRange(0,2) ];
					if( canWiden(n,side) ) forms[n].wide = [side];
				}
				// Raised: the unit above and the one over it no one's, so no pit or pool dug down
				// from a space two up meets the raised ceiling.
				if( rand.chance100(h.tall) ) for( let n of r ) if( clear( path[n].x, path[n].y, path[n].z+1 ) && clear( path[n].x, path[n].y, path[n].z+2 ) ) forms[n].tall = true;
				// archShare: the % of halls with arches at all (optional: none says every hall), by the
				// hall's own id, so no roll of the dungeon's shifts.
				let arched = h.archShare === undefined || [...hall.id].reduce( (a,ch) => ( a*31 + ch.charCodeAt(0) ) % 1000003, 7 ) % 100 < h.archShare;
				if( h.arches && arched && !h.sets ) r.forEach( (n,i) => { if( i % h.arches == (h.arches >> 1) && !forms[n].colonnade ) forms[n].arch = true; } );
			}
			// sets (optional: none or false, an arch is two blocks hung at the ceiling's sides, on straight
			// runs only, above): a mine's timber sets (Ken, 2 Dec 2026: "have timber regularly"), every
			// 'arches' units along the whole hall, counted from its start, on each unit there that it
			// passes straight through, level, away from its ends: a cap beam across under the ceiling
			// on posts in the walls (js/carve.js, carveHallForm and timberPosts). Short runs between
			// turns and stairs get theirs too, which arches on runs would miss.
			if( h.sets && h.arches ) {
				for( let n=1 ; n<path.length-1 ; ++n ) {
					if( n % h.arches != 1 % h.arches || path[n].stair || dirAt(n) != dirAt(n+1) || forms[n].colonnade ) continue;
					forms[n].arch = true;
					forms[n].set = true;
				}
			}
			// A pit: one or two units of a straight run, crossed by a bridge.
			if( rand.chance100(h.pit) ) {
				let can = (n) => straight(n) && !forms[n].wide.length && !forms[n].tall && clear( path[n].x, path[n].y, path[n].z-1 ) && clear( path[n].x, path[n].y, path[n].z-2 );
				let starts = [];
				for( let n=0 ; n<path.length ; ++n ) if( can(n) ) starts.push(n);
				if( starts.length ) {
					let n = starts[ rand.intRange(0,starts.length) ];
					forms[n].pit = true;
					if( can(n+1) && rand.chance100(50) ) forms[n+1].pit = true;
				}
			}
			// Water last, so the forms above come out as they did before halls had water rules.
			let water = this.hallWater( hall, rand );
			if( water != 'none' ) {
				for( let n=1 ; n<path.length-1 ; ++n ) if( !path[n].stair && !forms[n].pit ) forms[n].water = water;
			}
			return forms;
		}

		// A hall's water by the theme's rules (DressThemes water): the last that matches it wins.
		hallWater(hall,rand) {
			let rules = this.theme.water, where = 'DressThemes.'+this.layout.theme.name+'.water';
			if( !Array.isArray(rules) ) throw new Error( where+' is not a list of rules (js/dress.js)' );
			let water = 'none';
			rules.forEach( (r,i) => {
				for( let k in r ) if( !['role','share','water'].includes(k) ) throw new Error( where+'['+i+'] has '+k+', not role, share or water' );
				if( !['channel','flooded','none'].includes(r.water) ) throw new Error( where+'['+i+'].water is '+r.water+', not channel, flooded or none' );
				for( let role of [].concat( r.role || [] ) ) if( !['main','spur'].includes(role) ) throw new Error( where+'['+i+'] names role '+role+', not main or spur' );
				if( r.role !== undefined && ![].concat(r.role).includes(hall.beat.role) ) return;
				if( r.share !== undefined && !rand.chance100(r.share) ) return;
				water = r.water;
			} );
			return water;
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
				let at = {};
				let place = (what,bx,by) => {
					if( !plan.outline.has(bx,by) ) problems.push( id+': '+what+' at ('+bx+','+by+') is outside the room' );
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
			for( let id in this.layout.halls ) {
				let hall = this.layout.halls[id], dress = hall.dress;
				if( !dress ) { problems.push( id+': not dressed' ); continue; }
				dress.forms.forEach( (f,n) => {
					let p = hall.path[n];
					if( (f.wide.length || f.pit || f.tall || f.arch || f.water) && (p.stair || n == 0 || n == hall.path.length-1) ) problems.push( id+': unit '+n+' changes shape, but it is a stair or an end' );
					if( f.pit && f.water ) problems.push( id+': unit '+n+' is both a pit and water' );
					if( f.pit && f.wide.length ) problems.push( id+': unit '+n+' is both widened and a pit' );
					if( f.colonnade && f.wide.length != 2 ) problems.push( id+': unit '+n+' has a colonnade, but is not widened both sides' );
					if( !f.rough ) return;
					if( hall.worked ) problems.push( id+': unit '+n+' is rough, but the hall is worked' );
					if( p.stair || n == 0 || n == hall.path.length-1 ) problems.push( id+': unit '+n+' is rough, but it is a stair or an end' );
					// A straight unit's walls are its two sides; a turn's, its outer two, which only bulge.
					let w = f.rough.walls, sides = w.length == 2 && w[0].side == (w[1].side+2)%4;
					for( let k=0 ; k<U ; ++k ) {
						if( !sides && w.some( x => x.rows[k] < 0 ) ) problems.push( id+': unit '+n+' turns, but a wall pinches in at its row '+k+': a turn only bulges (roughHall)' );
						let wide = sides ? U + f.wide.length + w[0].rows[k] + w[1].rows[k] : U;
						let high = U + (f.tall ? 1 : 0) + f.rough.ceil[k];
						if( wide < 1 || high < 1 ) problems.push( id+': unit '+n+' is rough down to '+wide+' wide and '+high+' high in its row '+k+': shut' );
						else if( (wide < 2 || high < 2) && !dress.crawls.some( c => c.rows.some( ([m,j]) => m == n && j == k ) ) ) problems.push( id+': unit '+n+' is rough down to '+wide+' wide and '+high+' high in its row '+k+', under 2 by 2, but is in no squeeze (squeezeHall)' );
					}
				} );
				// Each squeeze is 1 high on rough units, its torch at one of its rows.
				for( let c of dress.crawls ) {
					for( let [m,j] of c.rows ) if( !dress.forms[m].rough || dress.forms[m].rough.ceil[j] != 1-U ) problems.push( id+': a squeeze\'s row '+j+' of unit '+m+' is not 1 high' );
					let t = c.torch, f = dress.forms[t.n], P = f.rough ? Compass[f.rough.ceilAlong] : null;
					if( !P || !c.rows.some( ([m,j]) => m == t.n && j == t.dx*P.x + t.dy*P.y + 1 ) ) problems.push( id+': a squeeze\'s torch (unit '+t.n+', '+t.dx+','+t.dy+') is not in the squeeze' );
				}
				for( let n of dress.niches ) if( hall.path[n.n].stair ) problems.push( id+': a niche on a stair' );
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
