Module.add('dress',function() {

	// Dressing: the fifth layer of the dungeon generator (design.md, 5. Dressing). After the rooms
	// are furnished and have decided their lights (js/room.js), before the blocks (js/carve.js), it
	// decides what dresses each room and hall:
	//   - loot: a chest for each treasure a room holds, a plinth for each key, with a light;
	//   - decor: what lies in the burial niches (a room's are its feature, js/room.js; a hall's are
	//     chosen here, as halls have no shapes yet): the dead, some a sleeper who wakes (a spawner);
	//     in a dilapidated dungeon some niches broken open, and rubble along the walls;
	//   - the halls' lights (rooms decide their own);
	//   - monsters and traps by each beat's difficulty. These are markers only: nothing in the game
	//     acts yet (js/entity.js is a stub). map.html and the overview show them.
	// A room's places are block columns in its own frame (bx, by; js/room.js); a hall's are units
	// of its path (n) and a side (a direction). It writes no blocks: js/carve.js does.
	//
	//   new Dressing( interiors ).build()	sets room.dress and hall.dress, and interiors.dressed

	let U = 3;
	let ck = (x,y) => x+','+y;
	let wk = (x,y,dir) => x+','+y+'|'+dir;

	// What each theme dresses with (RoomThemes names the theme, js/room.js). Counts and chances are
	// by a room's difficulty (E, M, H, R) or its role (entry, spurEnd).
	//   halls: the halls' forms (Ken, 30 Nov 2026: hall variety): an arch every so many units of a
	//     straight run (0: none); % of straight runs raised a block (tall); % of straight units
	//     widened a block to one side (wide); % of runs of 3 or more widened both sides behind a
	//     row of columns (colonnade); % of halls with a pit crossed by a bridge.
	//   water: the halls' water, as rules (Ken, 30 Nov 2026: "all hallways have a central water
	//     channel, or half of hallways have water"), read top to bottom, the last that matches a
	//     hall winning: { role, share, water }. role: a hall's role or a list of them (main, spur,
	//     loopBack), share: % of those halls, each decided by the hall's own seed; water: 'channel',
	//     a block deep down the middle, 'flooded', a block deep across the whole hall, or 'none'.
	//     Either is on every level unit but the ends and pits; a hall no rule matches has none.
	//   purposes: by room purpose (js/story.js, StoryPlans purposes): props, { prop: weight } along
	//     its free walls, on % of them (walls); kinds, its monsters in place of the theme's; a runner
	//     down its path (runner). Every purpose a theme's story names must be here.
	let DressThemes = {
		crypt: {
			niches:		{ hall: 45 },				// % of a hall's free walls (a unit's side) with a burial niche
			sleepers:	{ entry: 0, E: 10, M: 20, H: 35, R: 0, spurEnd: 15 },	// % of niches whose dead wake
			broken:		40,							// % of niches broken open and empty, when dilapidated
			monsters:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,0], spurEnd: [0,1] },	// least and most standing in a room
			kinds:		[ 'ghoul', 'giant rat' ],	// no skeletons: they rise from bone piles (Ken, 1 Dec 2026; js/monsters.js, rise)
			boss:		'barrow lord',				// on the climax's dais
			traps:		{ E: 15, M: 30, H: 50, R: 0 },	// % chance the hall into a room of that difficulty holds a trap
			trapKinds:	[ 'pressure plate and darts', 'swinging blade', 'falling floor' ],
			rubble:		30,							// % of free walls with rubble, when dilapidated
			halls:		{ arches: 3, tall: 30, wide: 10, colonnade: 20, pit: 15 },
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
			},
		},
		sewer: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			monsters:	{ entry: [0,0], E: [1,3], M: [2,3], H: [3,5], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'giant rat', 'sewer ooze', 'cultist' ],
			boss:		'rat king',
			traps:		{ E: 15, M: 30, H: 45, R: 0 },
			trapKinds:	[ 'rotten boards', 'gas pocket', 'tripwire and net' ],
			rubble:		25,
			halls:		{ arches: 4, tall: 10, wide: 5, colonnade: 0, pit: 10 },
			water:		[ { water: 'channel' } ],
			purposes: {
				outfall:			{ props: { BARREL: 1 }, walls: 20 },
				junction:			{ props: { BARREL: 1, CRATE: 1 }, walls: 25 },
				sluice:				{ props: { BARREL: 1 }, walls: 20 },
				'rat nest':			{ props: { NEST: 3, BONEPILE: 1 }, walls: 70, kinds: [ 'giant rat', 'giant rat', 'rat swarm' ] },
				'smugglers\' den':	{ props: { CRATE: 3, BARREL: 2, SACK: 2, TABLE: 1 }, walls: 80, kinds: [ 'smuggler', 'cutthroat' ] },
				storeroom:			{ props: { CRATE: 2, BARREL: 2, SACK: 1 }, walls: 75 },
				lair:				{ props: { NEST: 2, BONEPILE: 1 }, walls: 50 },
			},
		},
		cistern: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			monsters:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'drowned one', 'giant frog', 'water snake' ],
			boss:		'the thing beneath',
			traps:		{ E: 10, M: 25, H: 40, R: 0 },
			trapKinds:	[ 'slick stones', 'sudden sluice', 'falling grate' ],
			rubble:		25,
			halls:		{ arches: 2, tall: 45, wide: 15, colonnade: 40, pit: 5 },
			water:		[ { water: 'channel' }, { share: 50, water: 'flooded' } ],
			purposes: {
				gatehouse:		{ props: { BARREL: 1 }, walls: 20 },
				reservoir:		{ props: { URN: 1 }, walls: 15 },
				'pump room':	{ props: { WHEEL: 2, BARREL: 1, CRATE: 1 }, walls: 60, kinds: [ 'drowned one', 'clockwork guardian' ] },
				'filter beds':	{ props: { URN: 1, SACK: 1 }, walls: 25 },
				shrine:			{ props: { ALTAR: 1, URN: 2 }, walls: 30, runner: true, kinds: [ 'drowned priest', 'drowned one' ] },
				storeroom:		{ props: { CRATE: 2, BARREL: 2 }, walls: 70 },
				'drowned hall':	{ props: { URN: 1 }, walls: 15 },
			},
		},
		cave: {
			niches:		{ hall: 0 },
			sleepers:	{ entry: 0, E: 0, M: 0, H: 0, R: 0, spurEnd: 0 },
			broken:		40,
			monsters:	{ entry: [0,0], E: [1,2], M: [2,3], H: [3,4], R: [0,1], spurEnd: [0,1] },
			kinds:		[ 'cave spider', 'goblin', 'cave bear' ],
			boss:		'troll',
			traps:		{ E: 15, M: 30, H: 45, R: 0 },
			trapKinds:	[ 'loose rocks', 'pit under leaves', 'spider web' ],
			rubble:		45,
			halls:		{ arches: 3, tall: 35, wide: 40, colonnade: 0, pit: 25 },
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

	// A side of a cell: the middle block column against that wall, and the three along it.
	let edgeBlocks = (cx,cy,d) => {
		let C = Compass[d], P = Compass[(d+1)%4];
		let mx = cx*U+1 + C.x, my = cy*U+1 + C.y;
		return [ [mx-P.x, my-P.y], [mx, my], [mx+P.x, my+P.y] ];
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
			let plan = room.plan, inside = room.inside, beat = room.beat;
			let rand = this.story.rng( 'dress', room.id );
			let purpose = this.theme.purposes[beat.purpose];
			let dress = room.dress = { loot: [], lights: [], niches: [], rubble: [], monsters: [], props: [], runner: !!purpose.runner };	// no runner named: none
			let doorOn = {};
			for( let d of inside.doors ) doorOn[wk(d.x,d.y,d.dir)] = true;
			let lit = {};
			for( let l of inside.lights ) lit[ck(l.bx,l.by)] = true;
			let used = {};	// block columns something stands in
			// Free walls: a cell's side against rock, with no door, no feature on it, no light by it.
			// Wall art (an ossuary's bones, js/room.js RoomFeatures art) is only the wall's face:
			// things stand before it.
			let walls = [];
			for( let c of plan.cells ) {
				let at = inside.at[ck(c.x,c.y)];
				if( at.stairUp !== undefined ) continue;
				for( let d=0 ; d<4 ; ++d ) {
					if( plan.at[ck(c.x+Compass[d].x, c.y+Compass[d].y)] || doorOn[wk(c.x,c.y,d)] ) continue;
					let held = inside.walls[wk(c.x,c.y,d)+'@'+at.floor];
					if( held && !RoomFeatures[held].art ) continue;
					let blocks = edgeBlocks(c.x,c.y,d);
					if( blocks.some( ([x,y]) => lit[ck(x,y)] ) ) continue;
					walls.push( { cx: c.x, cy: c.y, d: d, blocks: blocks, path: !!inside.path[ck(c.x,c.y)], blocked: !!inside.blocked[ck(c.x,c.y)] } );
				}
			}
			let entry = inside.doors.find( d => d.inward ) || inside.doors[0];
			let far = (w) => Math.abs(w.cx-entry.x) + Math.abs(w.cy-entry.y);
			// Loot: a chest for treasure, a plinth for a key; on the dais if the room has one, else
			// against the wall farthest from the way in, off the path if it can be.
			let dais = inside.taken.find( t => t.feature == 'dais' );
			let daisCells = dais ? [].concat( ...dais.sites.map( s => s.cells ) ).sort( (p,q) => p[0]-q[0] || p[1]-q[1] ) : [];
			let wallsForLoot = walls.filter( w => !w.blocked ).sort( (p,q) => (p.path?1:0) - (q.path?1:0) || far(q) - far(p) || p.cx-q.cx || p.cy-q.cy || p.d-q.d );
			for( let h of beat.holds ) {
				let what = h == 'treasure' ? { kind: 'chest', name: 'treasure' } : h.startsWith('key:') ? { kind: 'plinth', name: this.story.keyLocks.find( k => k.id == h.slice(4) ).key } : null;
				if( !what ) continue;	// 'entrance' and 'focus' are no loot
				let place = null;
				if( daisCells.length ) {
					let [x,y] = daisCells[ daisCells.length >> 1 ];
					if( !used[ck(x*U+1, y*U+2)] ) place = { bx: x*U+1, by: y*U+2, on: 'the dais' };
				}
				if( !place ) {
					let w = wallsForLoot.find( w => !used[ck(w.blocks[1][0],w.blocks[1][1])] );
					if( !w ) throw new Error( 'Dressing '+room.id+': no wall free for its '+what.name+' ('+plan.text+')' );
					place = { bx: w.blocks[1][0], by: w.blocks[1][1], on: 'a wall' };
					w.taken = true;
					// Some light at treasure (archy.md, Lighting): beside it, on the floor.
					dress.lights.push( { bx: w.blocks[0][0], by: w.blocks[0][1], strength: this.base, why: 'at the '+what.name } );
					used[ck(w.blocks[0][0],w.blocks[0][1])] = true;
				}
				used[ck(place.bx,place.by)] = true;
				dress.loot.push( Object.assign( place, what ) );
			}
			// What lies in the room's niches (its feature, js/room.js): the dead, some a sleeper; when
			// dilapidated, some broken open. A niche's blocks are the block columns against its wall,
			// along its cells: three for one cell; across two (behind a wide dais), the middle four.
			let sleepers = this.table('sleepers',beat);
			let niches = inside.taken.find( t => t.feature == 'niches' );
			for( let site of niches ? niches.sites : [] ) {
				let d = site.wall, P = Compass[(d+1)%4];
				let blocks = [].concat( ...site.cells.map( ([x,y]) => edgeBlocks(x,y,d) ) ).sort( (p,q) => (p[0]-q[0])*P.x + (p[1]-q[1])*P.y );
				if( site.cells.length > 1 ) blocks = blocks.slice( 1, -1 );
				let broken = this.ruined && rand.chance100(this.theme.broken);
				dress.niches.push( { cells: site.cells, d: d, blocks: blocks, focus: site.tags.includes('focus'), broken: broken, sleeper: !broken && rand.chance100(sleepers) } );
			}
			if( this.ruined ) {
				for( let w of walls ) {
					if( w.taken || w.path || w.blocked ) continue;
					let k = rand.intRange(0,3);
					let [x,y] = w.blocks[k];
					if( used[ck(x,y)] || !rand.chance100(this.theme.rubble) ) continue;
					dress.rubble.push( { bx: x, by: y } );
					used[ck(x,y)] = true;
				}
			}
			// Props by the room's purpose, against the free walls left: a bookshelf fills its wall,
			// a barrel takes one block of it (a tall one its middle). One wall of a cell at most, so
			// two never shut a corner's block in between them.
			let propped = {};
			for( let w of walls ) {
				if( w.taken || w.path || w.blocked || propped[ck(w.cx,w.cy)] || !rand.chance100(purpose.walls) ) continue;
				let name = pickWeighted( purpose.props, rand );
				let prop = Props[name];
				let blocks = prop.row ? w.blocks : [ w.blocks[ prop.tall > 1 ? 1 : rand.intRange(0,3) ] ];
				if( blocks.some( ([x,y]) => used[ck(x,y)] ) ) continue;
				for( let [x,y] of blocks ) {
					dress.props.push( { bx: x, by: y, name: name, tall: prop.tall } );
					used[ck(x,y)] = true;
				}
				w.taken = true;
				propped[ck(w.cx,w.cy)] = true;
			}
			// Monsters: a boss on the climax's dais; the rest on the floor, a cell each.
			if( beat.role == 'climax' && daisCells.length ) {
				let [x,y] = daisCells[ daisCells.length >> 1 ];
				dress.monsters.push( { bx: x*U+1, by: y*U+1, kind: this.theme.boss, boss: true } );
			}
			let [lo,hi] = this.table('monsters',beat);
			let count = rand.intRange( lo, hi+1 );
			let floor = plan.cells.filter( c => !inside.blocked[ck(c.x,c.y)] && inside.at[ck(c.x,c.y)].stairUp === undefined && Math.abs(c.x-entry.x)+Math.abs(c.y-entry.y) > 1 );
			let kinds = purpose.kinds || this.theme.kinds;	// a purpose with no monsters of its own has the theme's
			for( let i=0 ; i<count && floor.length ; ++i ) {
				let c = floor.splice( rand.intRange(0,floor.length), 1 )[0];
				dress.monsters.push( { bx: c.x*U+1, by: c.y*U+1, kind: kinds[ rand.intRange(0,kinds.length) ] } );
			}
			dress.short = count - (dress.monsters.length - (beat.role == 'climax' && daisCells.length ? 1 : 0));
		}

		// A hall's lights (one every lighting.hallEvery units on alternate walls, never on a stair
		// or at its ends; spurs a step dimmer; the way on starting a step stronger; one at the foot
		// of each stair), its niches on the walls left, and a trap on the way into a hard room.
		dressHall(hall) {
			let beat = hall.beat, role = beat.role, path = hall.path;
			let rand = this.story.rng( 'dress', hall.id );
			let dress = hall.dress = { lights: [], niches: [], traps: [], unlit: [], forms: this.formHall( hall, this.story.rng( 'hall forms', hall.id ) ) };
			let forms = dress.forms;
			let every = this.lighting.hallEvery[role];
			if( !every ) throw new Error( 'Dressing: RoomThemes lighting.hallEvery has nothing for hall role '+role+' (js/room.js)' );
			let base = role == 'spur' ? Math.max( 1, this.base-1 ) : this.base;
			let want = {};	// path index → strength
			for( let n=2 ; n<path.length-2 ; n+=every ) want[n] = base;
			if( role == 'main' || role == 'loopBack' ) {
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
			// A trap on the way into a room, by its difficulty: on a level unit in the hall's middle half.
			if( role == 'main' ) {
				let chance = this.theme.traps[toRoom.difficulty];
				if( chance === undefined ) throw new Error( 'DressThemes.'+this.layout.theme.name+'.traps has nothing for '+toRoom.difficulty );
				if( rand.chance100(chance) ) {
					let units = [];
					for( let n=Math.floor(path.length/4) ; n<=Math.floor(path.length*3/4) ; ++n ) if( n > 0 && n < path.length-1 && !path[n].stair && !forms[n].pit ) units.push(n);
					if( units.length ) dress.traps.push( { n: units[ rand.intRange(0,units.length) ], kind: this.theme.trapKinds[ rand.intRange(0,this.theme.trapKinds.length) ] } );
					else dress.unlit.push( hall.id+': no level unit in its middle for a trap' );
				}
			}
		}

		// A hall's forms (DressThemes halls; Ken, 30 Nov 2026: hall variety), one per unit of its
		// path: { wide: [sides widened a block], colonnade, tall, arch, pit, water }. Only straight
		// level units away from the ends change shape, and only where the rock round them is no
		// one's space: a widening or a raised ceiling eats a block of the unit of rock beside it,
		// leaving two; a pit digs two blocks into the unit below.
		formHall(hall,rand) {
			let path = hall.path, h = this.theme.halls, grid = this.layout.grid;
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
				if( h.arches ) r.forEach( (n,i) => { if( i % h.arches == (h.arches >> 1) && !forms[n].colonnade ) forms[n].arch = true; } );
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
				for( let role of [].concat( r.role || [] ) ) if( !['main','spur','loopBack'].includes(role) ) throw new Error( where+'['+i+'] names role '+role+', not main, spur or loopBack' );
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
					let cx = Math.floor(bx/U), cy = Math.floor(by/U);
					if( !plan.at[ck(cx,cy)] ) problems.push( id+': '+what+' at ('+bx+','+by+') is outside the room' );
					if( at[ck(bx,by)] ) problems.push( id+': '+what+' and '+at[ck(bx,by)]+' share block column ('+bx+','+by+')' );
					at[ck(bx,by)] = what;
				};
				for( let l of inside.lights ) at[ck(l.bx,l.by)] = 'a light';
				for( let l of dress.loot ) place( 'the '+l.name, l.bx, l.by );
				for( let l of dress.lights ) place( 'a light '+l.why, l.bx, l.by );
				for( let r of dress.rubble ) place( 'rubble', r.bx, r.by );
				for( let p of dress.props ) place( 'a '+p.name, p.bx, p.by );
				let doorOn = {};
				for( let d of inside.doors ) doorOn[wk(d.x,d.y,d.dir)] = true;
				for( let n of dress.niches ) for( let [cx,cy] of n.cells ) {
					if( doorOn[wk(cx,cy,n.d)] ) problems.push( id+': a niche in the door at ('+cx+','+cy+')' );
					if( plan.at[ck(cx+Compass[n.d].x, cy+Compass[n.d].y)] ) problems.push( id+': a niche at ('+cx+','+cy+') faces into the room, not a wall' );
				}
			}
			for( let id in this.layout.halls ) {
				let hall = this.layout.halls[id], dress = hall.dress;
				if( !dress ) { problems.push( id+': not dressed' ); continue; }
				for( let t of dress.traps ) if( hall.path[t.n].stair ) problems.push( id+': a trap on a stair' );
				dress.forms.forEach( (f,n) => {
					let p = hall.path[n];
					if( (f.wide.length || f.pit || f.tall || f.arch || f.water) && (p.stair || n == 0 || n == hall.path.length-1) ) problems.push( id+': unit '+n+' changes shape, but it is a stair or an end' );
					if( f.pit && f.water ) problems.push( id+': unit '+n+' is both a pit and water' );
					if( f.pit && f.wide.length ) problems.push( id+': unit '+n+' is both widened and a pit' );
					if( f.colonnade && f.wide.length != 2 ) problems.push( id+': unit '+n+' has a colonnade, but is not widened both sides' );
				} );
				for( let n of dress.niches ) if( hall.path[n.n].stair ) problems.push( id+': a niche on a stair' );
			}
			if( problems.length ) throw new Error( 'Dressing seed '+this.story.seed+' is broken:\n  '+problems.join('\n  ') );
			this.checked = true;
			return this;
		}

		text() {
			let n = { chests: 0, keys: 0, niches: 0, sleepers: 0, broken: 0, rubble: 0, monsters: 0, traps: 0, short: 0, props: 0, arch: 0, tall: 0, wide: 0, colonnade: 0, pit: 0 };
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
				n.traps += d.traps.length;
				for( let f of d.forms ) for( let k of ['arch','tall','colonnade','pit'] ) if( f[k] ) n[k]++;
				for( let f of d.forms ) if( f.wide.length && !f.colonnade ) n.wide++;
			}
			let many = (k,one,more) => k+' '+(k==1 ? one : more);
			return 'dressing'+(this.ruined ? ' (dilapidated)' : '')+': '+many(n.chests,'chest','chests')+', '+many(n.keys,'key','keys')+' on plinths, '+n.niches+' burial niches ('+n.sleepers+' with sleepers who wake'+(n.broken ? ', '+n.broken+' broken open' : '')+')'
				+ (n.rubble ? ', '+n.rubble+' heaps of rubble' : '')+', '+n.props+' props, '+n.monsters+' monsters'+(n.short ? ' ('+n.short+' short: no floor left)' : '')+', '+n.traps+' traps'
				+ '; halls: '+n.arch+' arches, '+n.tall+' units raised, '+n.wide+' widened, '+n.colonnade+' in colonnades, '+n.pit+' over pits, in '+this.ms+' ms';
		}
	}

	return {
		DressThemes: DressThemes,
		Props: Props,
		Dressing: Dressing,
	};
});
