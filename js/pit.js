Module.add('pit',function() {

	// The pit, an Organizer (design.md, Blueprint, and The pit), a real dungeon (Ken, 3 Dec 2026, b32:
	// "make the pit a real dungeon. The story's rooms are laid level by level, the entry at the top
	// and the climax at the bottom"): a shaft straight down through a stack of levels, the story's
	// rooms round it, and its halls the galleries along the shaft's edge.
	// - The shaft is a disc of units (a unit is 3 blocks), the same in every level's plan. The ring is
	//   the loop of units round it. A hall that runs along the ring is a gallery: the shaft, cut
	//   after (cut, below), takes the wall on its inner side, so it opens onto the shaft.
	// - The story's rooms on the main path are cut into levels, in order: the entry alone or with
	//   another at the top level, the climax at the bottom, 1 to 3 to a level, 3 to 5 levels. A spur's
	//   end is on its room's level. A level is as high as its tallest room, with a unit of rock
	//   (sometimes two) between it and the level over it.
	// - Each room on the main path is placed off the ring, its way in facing the ring a little way
	//   out from it, further round the ring than the last (all one way round, by seed). Its hall from
	//   the last room is routed (A* on units) from a way out of that room to its way in, along the
	//   ring where it can (a ring unit is cheaper than rock). So a level's halls are galleries round
	//   the shaft, and the hall down to the next level runs on round the ring and down, its stairs
	//   its own (js/bluHall.js, planClimb), so the way down spirals. A hall down is laid at least a
	//   quarter of the ring round, and longer until its straight units hold its stairs.
	// - The way down behind a room (b31): 2 halls down in 5 leave their room by a way out facing away
	//   from the shaft and keep off the ring down to the next level's room (layMain).
	// - A bridge: 1 hall in 3 between two rooms of a level over the bottom crosses the shaft, straight
	//   and level; the cut floors it with planks.
	// - The bottom's gallery: a hall between two rooms of the bottom level runs beside the shaft's
	//   floor, a block at most off it, so one who falls down the shaft walks out.
	// - A spur's end is placed out from a free way out of its room, and its hall keeps off the ring
	//   if it can.
	// - Everything keeps a unit of rock from everything else of a height near its own (occupancy,
	//   clashAt): rooms from rooms, halls from halls, rooms from the ring and the shaft. So a level's
	//   galleries may run over another's, a level apart, but never into them.
	// - Laid out, the dungeon is an ordinary blu one (blu: true, a BluDungeon, js/bluLayout.js: pitDungeon): the
	//   rooms are real (js/bluLayout.js, RoomOffer), the halls pieces (js/bluHall.js), interiors,
	//   dressing, traps and monsters as every dungeon's. The carving calls cut() once its blocks are
	//   carved (js/carve.js: layout.organizer), and the shaft is cut: open from the bottom level's
	//   floor to Mouth blocks over the top level's, with a waterfall down its side to a pool in its
	//   floor. Lights that hung on the walls it took go.
	// A try that doesn't fit is a PitMiss, and the next try rolls the pit anew.
	//
	//   let pit = new Pit( story, 'crypt' ).build();	// pit.layout: a Layout for Interiors
	//   index.html?frame=pit&seed=N&plan=crypt; node tools/pit.js [seed ...] [--plan]
	//
	// Units: the shaft's middle is unit 0,0; the top level's floor is at unit 0 (z), the others below.

	let { U, Mat, isOpen, bk, Compass } = CarveParts;

	let Attempts = 40;			// layouts tried, each rolled anew, before the seed is called broken
	// The shaft's radius in units, drawn: a unit is in it if |x|³+|y|³ <= (r+½)³, a rounded square 7 or 9
	// units across (21 or 27 blocks), so the ring has straight sides 7 or 9 units long, where a way down's
	// stairs go (js/bluHall.js: a stair never on a turn); a round one's diagonals turn at every unit.
	let Radii = [ 3, 3, 4 ];
	let LevelsLeast = 3, LevelsMost = 5;
	let BottomBay = 6;		// blocks up from the shaft's floor where it is cut to its whole units, not round (b34; cut)
	let LevelRoomsMost = 3;		// rooms of the main path on one level, at most
	let SlabMore = 30;			// % of levels with two units of rock over them, not one
	let RingCost = 1, RockCost = 3, TurnCost = 1;	// a hall's route: a ring unit, any other, a turn
	let Reach = 22;				// units out from the shaft's edge anything may lie
	let Expand = 5000;			// A* states tried per route, at most
	let Greed = 2;				// the A*'s distance to go counts this much (weighted: quicker, its routes a little longer than the shortest)
	let SpotsTried = 4;			// ways out of a room a hall is routed from, at most (the nearest its far room's way in)
	let Mouth = 9;				// blocks the shaft is open over the top level's floor
	let FlightMost = 5;			// stair units in a row at most (js/bluHall.js, FlightMost)
	let FallStrength = 6;		// the waterfall's (js/river.js, flowDown)
	let BridgeChance = 35;		// % of halls between two rooms of a level, over the bottom, that bridge the shaft (a first guess)
	let BehindChance = 40;		// % of halls down that go behind their room, through the rock (b31; a first guess)
	let RoutesPerTry = 150;		// routes one try makes at most before it is a miss (time: a route is the costly part)
	let RoutesMost = 16;
	let SpurPlacings = 60;		// places drawn for a spur's end, at most, each way (off the ring, then on)		// placings of a hall's far room routed to, at most, before the try is a miss

	// A miss: this try's rolls don't fit; the next try rolls anew. Anything else thrown is a bug.
	class PitMiss extends Error {}

	let key = (x,y) => (x+2048)*4096 + (y+2048);
	let unkey = (k) => [ Math.floor(k/4096)-2048, k % 4096 - 2048 ];
	let mod = (a,n) => ((a % n) + n) % n;
	let holds = (L,R) => L - Math.floor( L/(R+1) );	// as js/bluHall.js: stairs a straight run of L holds, R in a row
	let flowAlong = (dx,dy,strength) => ( Math.round( Math.atan2(dy,dx) / (2*Math.PI) * 16 ) & 15 ) | (strength << 4);
	let flowDown = (strength) => 128 | strength;
	let shuffle = (list,r) => { let a = list.slice(); for( let i=a.length-1 ; i>0 ; --i ) { let j = r.intRange(0,i+1); [a[i],a[j]] = [a[j],a[i]]; } return a; };

	class Heap {
		constructor() { this.k = []; this.v = []; }
		get size() { return this.k.length; }
		push(k,v) {
			let a = this.k, b = this.v, i = a.length;
			a.push(k); b.push(v);
			while( i > 0 ) { let p = (i-1) >> 1; if( a[p] <= a[i] ) break; [a[p],a[i]] = [a[i],a[p]]; [b[p],b[i]] = [b[i],b[p]]; i = p; }
		}
		pop() {
			let a = this.k, b = this.v, top = b[0], lk = a.pop(), lv = b.pop();
			if( a.length ) {
				a[0] = lk; b[0] = lv;
				let i = 0, n = a.length;
				for(;;) {
					let l = 2*i+1, r = l+1, m = i;
					if( l < n && a[l] < a[m] ) m = l;
					if( r < n && a[r] < a[m] ) m = r;
					if( m == i ) break;
					[a[m],a[i]] = [a[i],a[m]]; [b[m],b[i]] = [b[i],b[m]]; i = m;
				}
			}
			return top;
		}
	}

	class Pit {
		constructor(story,themeName) {
			if( !story || !Array.isArray(story.main) || !story.entry ) throw new Error( 'Pit: needs a built Story (js/story.js), with its main path and entry' );
			if( !LayoutPlans[themeName] ) throw new Error( 'Pit: no theme "'+themeName+'" in LayoutPlans (js/bluLayout.js)' );
			if( typeof BluRoomOffer === 'undefined' ) throw new Error( 'Pit: needs js/bluLayout.js loaded first (BluRoomOffer, its real rooms)' );
			this.story = story;
			this.seed = story.seed;
			this.themeName = themeName;
		}
		rng(...parts) { let g = new Random.PseudoGenerator(); g.seed( mixSeed( this.seed, this.themeName, 'pit', ...parts ) ); return g; }

		build() {
			let t0 = Date.now(), story = this.story;
			let doorsOf = (b) => story.doors.filter( d => d.a == b.id || d.b == b.id ).length;
			this.rooms = story.beats.filter( b => b.kind == 'room' ).map( b => new BluRoomOffer( b, this.themeName, this.seed, doorsOf(b), { unitGrid: true } ) );
			this.byId = {};
			for( let room of this.rooms ) this.byId[room.id] = room;
			this.halls = story.beats.filter( b => b.kind == 'hall' ).map( beat => {
				let from = story.doors.find( d => d.b == beat.id ), to = story.doors.find( d => d.a == beat.id );
				if( !from || !to || !this.byId[from.a] || !this.byId[to.b] ) throw new Error( 'Pit: hall '+beat.id+' does not join two rooms (js/story.js)' );
				return { id: beat.id, beat, role: beat.role, a: this.byId[from.a], b: this.byId[to.b] };
			} );
			this.main = story.main.filter( b => b.kind == 'room' ).map( b => this.byId[b.id] );
			if( this.main[0].beat !== story.entry ) throw new Error( 'Pit: the story\'s main path doesn\'t begin at its entry' );
			this.misses = [];
			this.tries = 0;
			for( let k=0 ; k<Attempts && !this.tries ; ++k ) {
				try { this.lay(k); this.tries = k+1; }
				catch( e ) { if( !(e instanceof PitMiss) ) throw e; this.misses.push( e.message ); }
			}
			if( !this.tries ) throw new Error( 'Pit seed '+this.seed+' '+this.themeName+': no layout fits in '+Attempts+' tries; the last missed: '+this.misses.slice(-3).join('; ') );
			this.layout = pitDungeon( this );
			this.ms = Date.now() - t0;
			this.layout.ms = this.ms;
			return this;
		}

		lay(k) {
			let r = this.rng( 'lay', k );
			this.sgn = r.chance100(50) ? 1 : -1;	// the way round the ring the rooms go, and the way down spirals
			this.shaftOf( Radii[ r.intRange( 0, Radii.length ) ] );
			this.levelsOf( r );
			this.occ = new Map();
			this.undo = [];
			this.routesLeft = RoutesPerTry;
			for( let room of this.rooms ) { room.placed = false; room.used = new Set(); room.x = 0; room.y = 0; room.turns = 0; }
			for( let hall of this.halls ) { hall.path = null; hall.sa = hall.sb = null; hall.behind = false; hall.bridge = false; }
			this.fallOf( this.rng( 'fall', k ) );
			this.notes = [];
			// The entry, its way on facing the ring.
			let entry = this.main[0], N = this.ring.length;
			entry.port = r.intRange( 0, N );
			let pl = null;
			for( let s of shuffle( [1,2], r ) ) {
				pl = this.placeOnRing( entry, entry.port, s, this.levels[0].z*U, sp => sp.takes == 'out' || sp.takes == 'both', r );
				if( pl ) break;
			}
			if( !pl ) throw new PitMiss( 'the entry '+entry.id+' has no place off the ring' );
			this.commitRoom( entry, pl, this.levels[0].z*U );
			entry.prefer = pl.sp;
			// Each main hall, then the spurs off the room it left (its ways in and out laid first, the next
			// rooms not yet crowding it); the climax's spurs last.
			let spursOff = (room) => { for( let hall of this.halls ) if( hall.role != 'main' && hall.a == room ) this.laySpur( hall, r ); };
			for( let beat of this.story.main ) {
				if( beat.kind != 'hall' ) continue;
				let hall = this.halls.find( h => h.id == beat.id );
				this.layMain( hall, r );
				spursOff( hall.a );
			}
			spursOff( this.main[ this.main.length-1 ] );
			for( let hall of this.halls ) if( hall.role != 'main' && !hall.path ) this.laySpur( hall, r );	// a spur off a spur's end
			for( let room of this.rooms ) if( !room.placed ) throw new Error( 'Pit: '+room.id+' was never placed (no hall leads to it?)' );
		}

		// The shaft: a disc of units of radius rad; the ring: the units round it, in order round.
		shaftOf(rad) {
			let lim = Math.pow( rad+0.5, 3 );
			this.rad = rad;
			this.shaft = new Set();
			for( let x=-rad-1 ; x<=rad+1 ; ++x ) for( let y=-rad-1 ; y<=rad+1 ; ++y ) if( Math.pow( Math.abs(x), 3 ) + Math.pow( Math.abs(y), 3 ) <= lim ) this.shaft.add( key(x,y) );
			let ring = [];
			for( let x=-rad-2 ; x<=rad+2 ; ++x ) for( let y=-rad-2 ; y<=rad+2 ; ++y ) {
				if( this.shaft.has( key(x,y) ) ) continue;
				let by = false;
				for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) if( this.shaft.has( key(x+i,y+j) ) ) by = true;
				if( by ) ring.push( { x, y, a: Math.atan2( y, x ) } );
			}
			ring.sort( (p,q) => p.a - q.a );
			ring.forEach( (p,i) => {
				let q = ring[ (i+1) % ring.length ];
				if( Math.abs(p.x-q.x) + Math.abs(p.y-q.y) != 1 ) throw new Error( 'Pit: the ring round a shaft of radius '+rad+' isn\'t a loop: ('+p.x+','+p.y+') then ('+q.x+','+q.y+')' );
				// Its way out from the shaft: the facing most along the radius.
				let best = -1e9;
				Compass.forEach( (c,d) => { let dot = c.x*p.x + c.y*p.y; if( dot > best ) { best = dot; p.out = d; } } );
				p.i = i;
			} );
			this.ring = ring;
			this.ringAt = new Map( ring.map( p => [ key(p.x,p.y), p ] ) );
		}
		// Whether block x,y is the shaft's, cut open (b34, with u3: the shaft reads as round). Its units
		// are a disc of units, which the rooms and halls are laid round; its blocks, within them, a
		// circle about unit 0,0's middle block, reaching the middle of each axis's outermost unit's far
		// edge (rad units and a half: 3*rad + 1.5 blocks). Where it doesn't fill a unit (the diagonals),
		// the rest stays rock: the gallery there looks into the shaft only where the circle reaches it.
		inShaft(x,y) {
			if( !this.shaft.has( key( Math.floor(x/U), Math.floor(y/U) ) ) ) return false;
			return Math.hypot( x+0.5-1.5, y+0.5-1.5 ) <= this.rad*U + 1.5;
		}

		// The waterfall (2 pits in 3, by seed): in a shaft unit beside the ring, a column a block in from
		// the shaft's edge, falling from a spring of two blocks in the ring's rock under the roof to a pool
		// 2 deep in the shaft's floor (cut). No bridge crosses its unit.
		fallOf(r) {
			this.fall = null; this.fallUnit = null;
			if( !r.chance100(65) ) return;
			let edges = [];
			for( let k of this.shaft ) {
				let [ux,uy] = unkey(k);
				// Its column a block in from the unit's edge: inside the round cut (inShaft), the block
				// past it, where the spring is, not (the shaft's rock, or the ring's).
				for( let C of Compass ) if( this.ringAt.has( key(ux+C.x,uy+C.y) ) && this.inShaft( ux*U+1+C.x, uy*U+1+C.y ) && !this.inShaft( ux*U+1+2*C.x, uy*U+1+2*C.y ) ) edges.push( { ux, uy, C } );
			}
			if( !edges.length ) throw new Error( 'Pit seed '+this.seed+': no place for the waterfall at the round shaft\'s edge (radius '+this.rad+')' );
			let e = edges[ r.intRange( 0, edges.length ) ];
			let x = e.ux*U + 1 + e.C.x, y = e.uy*U + 1 + e.C.y;
			this.fall = { x, y, spring: [ x + e.C.x, y + e.C.y ], C: e.C };
			this.fallUnit = key( e.ux, e.uy );
		}

		// The main path's rooms cut into levels in order, the entry's at the top and the climax's at the
		// bottom; a spur's end on its room's; each level's floor (z, units) under the one over it.
		levelsOf(r) {
			let M = this.main, n = M.length;
			if( n < LevelsLeast+1 ) throw new Error( 'Pit: the story has '+n+' rooms on its main path; a pit needs '+(LevelsLeast+1)+' or more (two at the bottom)' );
			let groups = null;
			for( let t=0 ; t<20 && !groups ; ++t ) {
				let L = r.intRange( LevelsLeast, Math.min( LevelsMost, n-1 ) + 1 );
				let cuts = shuffle( [...Array(n-1).keys()].map( i => i+1 ), r ).slice( 0, L-1 ).sort( (a,b) => a-b );
				let g = [], at = 0;
				for( let c of cuts.concat( [n] ) ) { g.push( M.slice( at, c ) ); at = c; }
				if( !g.every( x => x.length <= LevelRoomsMost ) || g[g.length-1].length < 2 ) continue;
				// The bottom's gallery (layMain): two rooms of the bottom level in a row, each with a way (out of
				// the first, into the second) a block at most off its floor.
				let last = g[g.length-1], near = (room,takes) => room.spots.some( sp => takes.includes( sp.takes ) && Math.abs( sp.height ) <= 1 );
				let k = last.findIndex( (room,i) => i+1 < last.length && near( room, ['out','both'] ) && near( last[i+1], ['in','both'] ) );
				if( k < 0 ) continue;
				this.bottomHall = this.halls.find( h => h.role == 'main' && h.a == last[k] && h.b == last[k+1] );
				groups = g;
			}
			if( !groups ) throw new PitMiss( 'no cut of '+n+' rooms into levels of '+LevelRoomsMost+' at most, two at the bottom with ways between them near their floors' );
			for( let room of this.rooms ) room.pitLevel = undefined;
			this.levels = groups.map( (g,k) => { g.forEach( room => room.pitLevel = k ); return { k, main: g, rooms: g.slice() }; } );
			for( let more = true ; more ; ) {
				more = false;
				for( let hall of this.halls ) {
					if( hall.role == 'main' || hall.a.pitLevel === undefined || hall.b.pitLevel !== undefined ) continue;
					hall.b.pitLevel = hall.a.pitLevel;
					this.levels[ hall.a.pitLevel ].rooms.push( hall.b );
					more = true;
				}
			}
			for( let room of this.rooms ) if( room.pitLevel === undefined ) throw new Error( 'Pit: '+room.id+' is on no level: no hall leads to it from a room that is' );
			this.levels.forEach( (L,k) => {
				L.h = Math.max( 2, ...L.rooms.map( room => room.plan.h ) );
				L.z = k == 0 ? 0 : this.levels[k-1].z - L.h - ( r.chance100(SlabMore) ? 2 : 1 );
			} );
			let last = this.levels[ this.levels.length-1 ];
			this.bottom = last.z;					// the shaft's floor (units)
			this.top = this.levels[0].z*U + Mouth;	// the shaft's roof (blocks): open under it
		}

		// ---- Occupancy: what each unit column holds, from which unit to which ----
		occupy(x,y,lo,hi,who) {
			let k = key(x,y), a = this.occ.get(k);
			if( !a ) this.occ.set( k, a = [] );
			a.push( { lo, hi, who } );
			this.undo.push( k );
		}
		rollBack(n) { while( this.undo.length > n ) this.occ.get( this.undo.pop() ).pop(); }
		// Who holds something within a unit of x,y (across) between lo-1 and hi+1 (up), but ignore.
		clashAt(x,y,lo,hi,ignore) {
			for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) {
				let a = this.occ.get( key(x+i,y+j) );
				if( a ) for( let e of a ) if( e.who !== ignore && e.lo <= hi+1 && lo <= e.hi+1 ) return e.who;
			}
			return null;
		}
		// Whether nothing of the shaft or the ring is within a unit of x,y.
		offRing(x,y) {
			for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) {
				let k = key(x+i,y+j);
				if( this.shaft.has(k) || this.ringAt.has(k) ) return false;
			}
			return true;
		}
		roomSpan(room,feet) { let z0 = Math.floor(feet/U); return [ z0-1, z0 + room.plan.h - 1 ]; }

		// Room placed so its spot sp (one ok says) faces into, its unit beyond at e, its floor at feet:
		// { sp, cells } or null if nothing fits clear.
		placeAt(room,e,into,feet,ok,r) {
			let [lo,hi] = this.roomSpan( room, feet );
			let spots = shuffle( room.spots.filter( sp => ok(sp) && !room.used.has(sp) ), r ).sort( (p,q) => (p.height ? 1 : 0) - (q.height ? 1 : 0) );
			for( let sp of spots ) for( let t of shuffle( [0,1,2,3], r ) ) {
				room.turns = t; room.x = 0; room.y = 0;
				let A = room.spotAt( sp );
				if( A.dir != into ) continue;
				room.x = e.x - A.ox; room.y = e.y - A.oy;
				let cells = room.worldCells();
				if( !this.opens( room, sp, cells ) ) continue;
				if( cells.every( ([x,y]) => this.offRing(x,y) && !this.clashAt( x, y, lo, hi, null ) ) ) return { sp, cells };
			}
			room.x = 0; room.y = 0; room.turns = 0;
			return null;
		}
		// Whether a hall can reach room's spot sp as placed (cells: its world cells): a unit past the one
		// beyond it (on, or to a side) is clear of the room by a unit. A spot in a notch of its room (an
		// L's inner corner, a plus's) has none: every hall would brush the room's wall.
		opens(room,sp,cells) {
			let A = room.spotAt(sp), at = new Set( ( cells || room.worldCells() ).map( ([x,y]) => key(x,y) ) );
			return [ A.dir, (A.dir+1)%4, (A.dir+3)%4 ].some( d => {
				let x = A.ox+Compass[d].x, y = A.oy+Compass[d].y;
				for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) if( at.has( key(x+i,y+j) ) ) return false;
				return true;
			} );
		}
		// Room placed out from ring unit p, its spot's unit beyond s units out, the spot facing the ring.
		placeOnRing(room,p,s,feet,ok,r) {
			let ru = this.ring[p], D = Compass[ru.out];
			let e = { x: ru.x + D.x*s, y: ru.y + D.y*s };
			if( this.shaft.has( key(e.x,e.y) ) ) return null;
			return this.placeAt( room, e, (ru.out+2)%4, feet, ok, r );
		}
		commitRoom(room,pl,feet) {
			let [lo,hi] = this.roomSpan( room, feet );
			room.z = feet;
			room.placed = true;
			for( let [x,y] of pl.cells ) this.occupy( x, y, lo, hi, room.id );
		}

		// The spots of room that hall may use at its end there (as js/bluLayout.js, eligible).
		eligible(hall,room) {
			let ok = hall.role == 'main'
				? ( room == hall.a ? (s) => s.takes == 'out' || s.takes == 'both' : (s) => s.takes == 'in' || s.takes == 'both' )
				: ( room == hall.a ? (s) => s.takes != 'in' : (s) => s.takes != 'out' );
			return room.spots.filter( s => ok(s) && !room.used.has(s) );
		}

		// A* on units from a's spot sa to b's spot sb, the hall between lo and hi (units, its floors
		// and the unit over them); noRing keeps off the ring; bridge lets it cross the shaft, straight
		// and clear of the waterfall's unit. [ {x,y} ] or null.
		route(a,sa,b,sb,lo,hi,noRing,bridge) {
			let A = a.spotAt(sa), B = b.spotAt(sb);
			let gx = B.ox, gy = B.oy, far = this.rad + 2 + Reach;
			if( --this.routesLeft < 0 ) throw new PitMiss( 'routed '+RoutesPerTry+' halls without laying the pit' );
			if( A.ox == gx && A.oy == gy ) return null;	// a hall of none: not here
			let ok = (x,y) => {
				let k = key(x,y);
				if( Math.abs(x) > far || Math.abs(y) > far || ( noRing && this.ringAt.has(k) ) ) return false;
				if( this.shaft.has(k) && !( bridge && k !== this.fallUnit ) ) return false;
				return !this.clashAt( x, y, lo, hi, x == gx && y == gy ? b.id : x == A.ox && y == A.oy ? a.id : null );
			};
			if( !ok( A.ox, A.oy ) || !ok( gx, gy ) ) return null;
			let heap = new Heap(), best = new Map(), from = new Map();
			let sk = (x,y,d) => key(x,y)*4 + d;
			let s0 = sk( A.ox, A.oy, A.dir );
			best.set( s0, 0 );
			heap.push( Greed*( Math.abs(gx-A.ox) + Math.abs(gy-A.oy) ), [ A.ox, A.oy, A.dir, 0 ] );
			let end = null;
			for( let n=0 ; heap.size && n<Expand ; ++n ) {
				let [x,y,d,g] = heap.pop();
				let s = sk(x,y,d);
				if( g > best.get(s) ) continue;
				if( x == gx && y == gy ) { end = s; break; }
				let inShaft = this.shaft.has( key(x,y) );
				for( let nd=0 ; nd<4 ; ++nd ) {
					if( nd == (d+2)%4 || ( inShaft && nd != d ) ) continue;	// a bridge runs straight
					let nx = x + Compass[nd].x, ny = y + Compass[nd].y;
					if( !ok( nx, ny ) ) continue;
					let nk = key(nx,ny), ng = g + ( this.ringAt.has(nk) || this.shaft.has(nk) ? RingCost : RockCost ) + ( nd != d ? TurnCost : 0 );
					let t = sk( nx, ny, nd );
					if( best.has(t) && best.get(t) <= ng ) continue;
					best.set( t, ng ); from.set( t, s );
					heap.push( ng + Greed*( Math.abs(gx-nx) + Math.abs(gy-ny) ), [ nx, ny, nd, ng ] );
				}
			}
			if( end === null ) return null;
			let path = [];
			for( let s=end ; s !== undefined ; s = from.get(s) ) { let [x,y] = unkey( Math.floor(s/4) ); path.push( { x, y } ); }
			path.reverse();
			let seen = new Set( path.map( p => key(p.x,p.y) ) );
			if( seen.size != path.length ) return null;	// it crossed itself: a hall can't
			return path;
		}

		// The straight units of a path that a stair may take (js/bluHall.js, straights): never an end, never a turn.
		straights(path) {
			let dir = (k) => Compass.findIndex( c => c.x == path[k].x-path[k-1].x && c.y == path[k].y-path[k-1].y );
			let out = [], run = null;
			for( let k=1 ; k<=path.length-2 ; ++k ) {
				if( dir(k) == dir(k+1) ) { if( !run ) out.push( run = [] ); run.push(k); }
				else run = null;
			}
			return out;
		}

		// The hall from a to b laid: tries a's spots, each routed to b's way in sb; the shortest whose
		// straights hold its stairs wins. Returns true and lays it, or false.
		// opts (each optional): noRing, keep off the ring; which, which of a's spots to try (all if none);
		// must, a rule the hall's units and its climb keep; bridge, it may cross the shaft (route).
		tryHall(hall,sb,lo,hi,opts) {
			let a = hall.a, b = hall.b, best = null, { noRing, which, must, bridge } = opts;
			// The SpotsTried nearest the way in (the one preferred first), each routed; the shortest wins.
			let B = b.spotAt(sb), far = (s) => { let A = a.spotAt(s); return ( s == a.prefer ? -1e6 : 0 ) + Math.abs( A.ox-B.ox ) + Math.abs( A.oy-B.oy ); };
			let spots = this.eligible( hall, a ).filter( s => ( !which || which(s) ) && this.opens( a, s ) ).sort( (p,q) => far(p) - far(q) ).slice( 0, SpotsTried );
			let fb = b.z + sb.height;
			for( let sa of spots ) {
				let path = this.route( a, sa, b, sb, lo, hi, noRing, bridge );
				if( !path ) continue;
				let fa = a.z + sa.height, need = Math.ceil( Math.abs( fb-fa )/U );
				let st = this.straights( path );
				if( st.reduce( (sum,s) => sum + holds( s.length, FlightMost ), 0 ) < need ) continue;
				// Its units' levels, for the layout's grid (its real stairs are the piece's): the level
				// changes on its first straight units.
				let za = Math.floor( fa/U ), zb = Math.floor( fb/U ), dz = zb - za;
				let at = new Set( [].concat( ...st ).slice( 0, Math.abs(dz) ) );
				if( at.size < Math.abs(dz) ) continue;
				if( must && !must( path, fb-fa ) ) continue;
				let z = za;
				let units = path.map( (p,k) => { let stair = at.has(k); if( stair ) z += Math.sign(dz); return { x: p.x, y: p.y, z, stair }; } );
				if( !best || units.length < best.units.length ) best = { sa, units };
			}
			if( !best ) return false;
			hall.sa = best.sa; hall.sb = sb; hall.path = best.units;
			hall.lo = lo; hall.hi = hi;
			a.used.add( best.sa ); b.used.add( sb );
			for( let p of best.units ) this.occupy( p.x, p.y, lo, hi, hall.id );
			return true;
		}

		// A hall of the main path: its far room placed off the ring further round, then the hall routed.
		layMain(hall,r) {
			let a = hall.a, b = hall.b, N = this.ring.length;
			if( !a.placed ) throw new Error( 'Pit: main hall '+hall.id+' leaves '+a.id+', not yet placed' );
			let same = a.pitLevel == b.pitLevel;
			if( b.pitLevel < a.pitLevel ) throw new Error( 'Pit: main hall '+hall.id+' climbs from level '+a.pitLevel+' to '+b.pitLevel );
			let feet = this.levels[ b.pitLevel ].z*U, za = this.levels[ a.pitLevel ].z, zb = this.levels[ b.pitLevel ].z;
			let lo = Math.min( za, zb ), hi = Math.max( za, zb ) + 1;
			let ok = (sp) => sp.takes == 'in' || sp.takes == 'both';
			let flat = (sp) => sp.height == 0, okFlat = (sp) => ok(sp) && flat(sp);
			let near = (sp) => Math.abs( sp.height ) <= 1, okNear = (sp) => ok(sp) && near(sp);
			let touches = (path) => path.some( p => Compass.some( C => this.shaft.has( key(p.x+C.x,p.y+C.y) ) ) );
			let bottom = hall === this.bottomHall;
			// The way down behind a room (Ken, 3 Dec 2026, b31: "a stair through the rock behind a room,
			// down to the next level's room, so the way down leaves the shaft for a while"): in BehindChance
			// of 100 halls down, the hall leaves its room by a way out facing away from the shaft and keeps
			// off the ring all the way down to the next level's first room, which is placed off the ring
			// as any. Where none fits, it goes down round the ring after all, and the text says so.
			if( !same && r.chance100( BehindChance ) ) {
				let away = (sp) => { let A = a.spotAt(sp); return Compass[A.dir].x*A.ox + Compass[A.dir].y*A.oy > 0; };
				if( this.layDown( hall, r, 2, N-3, feet, lo, hi, ok, { noRing: true, which: away } ) ) { hall.behind = true; return; }
				this.notes.push( hall.id+' found no way down behind '+a.id+', so goes down round the ring' );
			}
			// A bridge (Ken, of the greybox: the way on "must allow variety, such as bridges across the
			// pit"): in BridgeChance of 100 halls between two rooms of a level over the bottom, the far room
			// is placed across the shaft and the hall may cross it, straight, level (its doorways on their
			// rooms' floors), clear of the waterfall; the cut floors it with planks (cut). Where none fits,
			// it goes round.
			if( same && b.pitLevel < this.levels.length-1 && r.chance100( BridgeChance ) ) {
				let crosses = (path,climb) => climb == 0 && path.some( p => this.shaft.has( key(p.x,p.y) ) );
				let half = Math.floor( N/2 );
				if( this.layDown( hall, r, half-3, half+3, feet, lo, hi, okFlat, { which: flat, must: crosses, bridge: true } ) ) { hall.bridge = true; return; }
				this.notes.push( hall.id+' found no bridge across the shaft, so goes round' );
			}
			// The bottom's gallery: a hall between two rooms of the bottom level runs beside the shaft's
			// floor somewhere, its doorways a block at most off their rooms' floors, so all of it is (a
			// hall climbs one way only), and one who falls (or jumps) down the shaft steps out.
			let g0 = same ? 3 : Math.ceil( N/4 ), g1 = same && !bottom ? Math.floor( N/2 ) : N-3;
			let opts = bottom ? { which: near, must: touches } : {};
			if( this.layDown( hall, r, g0, g1, feet, lo, hi, bottom ? okNear : ok, opts ) ) return;
			throw new PitMiss( hall.id+' found no way from '+a.id+' to a place for '+b.id+( same ? '' : ', a level down' ) );
		}
		// Hall's far room placed off the ring g0 to g1 units on round it from the near room's, its way in
		// one ok says, then the hall routed to it (tryHall, with opts' noRing, which, must and bridge);
		// RoutesMost placings routed at most. Whether it was laid.
		layDown(hall,r,g0,g1,feet,lo,hi,ok,opts) {
			let a = hall.a, b = hall.b, N = this.ring.length, routes = 0;
			for( let g=g0 ; g<=g1 && routes < RoutesMost ; ++g ) for( let s of shuffle( [1,2,3], r ) ) {
				let p = mod( a.port + this.sgn*g, N ), mark = this.undo.length;
				let pl = this.placeOnRing( b, p, s, feet, ok, r );
				if( !pl ) continue;
				this.commitRoom( b, pl, feet );
				++routes;
				if( this.tryHall( hall, pl.sp, lo, hi, opts ) ) { b.port = p; return true; }
				this.rollBack( mark );
				b.placed = false;
				if( routes >= RoutesMost ) break;
			}
			return false;
		}

		// A spur: its end placed out from a free way out of its room (one whose next unit is free), 1 to
		// 6 units on and up to 3 aside, its way in facing back or aside, any way it fits; then its hall
		// routed from the nearest free ways out. Off the ring first; the ring only if that fails.
		laySpur(hall,r) {
			let a = hall.a, b = hall.b;
			if( !a.placed ) throw new Error( 'Pit: spur '+hall.id+' leaves '+a.id+', not yet placed' );
			let feet = a.z, z = Math.floor( feet/U ), lo = z, hi = z+1;
			let ok = (sp) => sp.takes != 'out';
			for( let noRing of [ true, false ] ) {
				let free = (x,y) => !this.shaft.has( key(x,y) ) && !( noRing && this.ringAt.has( key(x,y) ) );
				let exits = this.eligible( hall, a ).filter( sa => {
					let A = a.spotAt(sa);
					if( !free( A.ox, A.oy ) || this.clashAt( A.ox, A.oy, lo, hi, a.id ) ) return false;
					return [ A.dir, (A.dir+1)%4, (A.dir+3)%4 ].some( d => { let x = A.ox+Compass[d].x, y = A.oy+Compass[d].y; return free(x,y) && !this.clashAt( x, y, lo, hi, null ); } );
				} );
				if( !exits.length ) continue;
				let routes = 0;
				for( let t=0 ; t<SpurPlacings && routes < RoutesMost ; ++t ) {
					let A = a.spotAt( exits[ r.intRange( 0, exits.length ) ] ), C = Compass[A.dir], S = Compass[(A.dir+1)%4];
					let len = r.intRange( 1, 7 ), off = t < SpurPlacings/4 ? 0 : r.intRange( -3, 4 );
					let e = { x: A.ox + C.x*len + S.x*off, y: A.oy + C.y*len + S.y*off };
					if( !free( e.x, e.y ) ) continue;
					let mark = this.undo.length;
					let pl = this.placeAt( b, e, off == 0 ? (A.dir+2)%4 : r.intRange( 0, 4 ), feet, ok, r );
					if( !pl ) continue;
					this.commitRoom( b, pl, feet );
					++routes;
					if( this.tryHall( hall, pl.sp, lo, hi, { noRing, which: s => exits.includes(s) } ) ) return;
					this.rollBack( mark );
					b.placed = false;
				}
			}
			throw new PitMiss( 'spur '+hall.id+' found no place for '+b.id+' off '+a.id );
		}

		// ---- The cut: the shaft into the carved blocks (js/carve.js calls it, layout.organizer) ----
		cut(c) {
			let g = c.grid, style = 0;	// the halls' style (Carving.styles[0])
			let lo = this.bottom*U, top = this.top;
			let opened = [];
			let isShaft = (x,y) => this.inShaft(x,y);
			let open = (x,y,z,m,flow) => {
				let i = g.index(x,y,z), lv = Math.floor( z/U );
				g.mat[i] = m; g.flow[i] = flow; g.style[i] = style;
				g.cut[i] = lv*U + 2; g.level[i] = lv;
				opened.push( x, y, z );
			};
			let fallAt = this.fall;
			if( fallAt ) for( let z=top-2 ; z<=top ; ++z ) if( isOpen( g.get( ...fallAt.spring, z ) ) ) throw new Error( 'Pit seed '+this.seed+': the waterfall\'s spring at ('+bk( ...fallAt.spring, z )+') meets '+c.whose( ...fallAt.spring, z )+', not rock under the roof' );
			// Each bridge's floor (its hall's, as the piece laid it: js/carve.js, buildHallPiece), by shaft unit.
			let bridged = new Map();
			for( let id in c.layout.halls ) for( let p of c.layout.halls[id].path ) {
				let ux = Math.floor( p.bx/U ), uy = Math.floor( p.by/U );	// the pit's units are the world's (pitDungeon)
				if( !this.shaft.has( key(ux,uy) ) ) continue;
				if( p.stair ) throw new Error( 'Pit seed '+this.seed+': hall '+id+' has a stair over the shaft at unit '+ux+','+uy+'; a bridge is level' );
				bridged.set( key(ux,uy), p.feet );
			}
			let pool = new Set();
			if( fallAt ) for( let k of this.shaft ) {
				let [ux,uy] = unkey(k);
				for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let x = ux*U+i, y = uy*U+j;
					if( this.inShaft(x,y) && Math.hypot( x-fallAt.x, y-fallAt.y ) <= 2.3 ) pool.add( key(x,y) );
				}
			}
			for( let k of this.shaft ) {
				let [ux,uy] = unkey(k), bf = bridged.get(k);
				for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let x = ux*U+i, y = uy*U+j;
					// Round (b34): the unit's rest stays as it was, a bridge's hall in it too, but at the
					// bottom (BottomBay blocks up from its floor): there its whole units are cut, so the
					// bottom's galleries open onto its floor all round, and one who falls walks out.
					let round = this.inShaft(x,y);
					for( let z=lo ; z<top ; ++z ) {
						if( !round && z >= lo+BottomBay ) break;
						let m = g.get(x,y,z);
						// A bridge: planks at its hall's floor, its air kept; its walls, its ceiling and all under it go.
						if( bf !== undefined && z == bf-1 ) { g.set( x, y, z, Mat.BRIDGE ); g.style[ g.index(x,y,z) ] = style; continue; }
						if( bf !== undefined && z >= bf && isOpen(m) ) continue;
						if( bf === undefined && isOpen(m) ) throw new Error( 'Pit seed '+this.seed+': the shaft at ('+bk(x,y,z)+') meets '+c.whose(x,y,z)+', open before the shaft was cut (nothing is laid in a shaft unit: pitDungeon)' );
						let falls = fallAt && x == fallAt.x && y == fallAt.y;
						open( x, y, z, falls ? Mat.WATER : Mat.OPEN, falls ? flowDown( FallStrength ) : 0 );
					}
					if( pool.has( key(x,y) ) ) for( let z=lo-2 ; z<lo ; ++z ) open( x, y, z, Mat.WATER, 0 );
				}
			}
			if( fallAt ) for( let z=top-2 ; z<top ; ++z ) open( ...fallAt.spring, z, Mat.WATER, flowAlong( -fallAt.C.x, -fallAt.C.y, FallStrength ) );
			// The seal round it, as the chasm's (js/rift.js, finish): rock no open block touched before.
			let sz = g.sz, sy = g.sy, mat = g.mat, near26 = [];
			for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) if( dx || dy || dz ) near26.push( (dx*sy + dy)*sz + dz );
			for( let k=0 ; k<opened.length ; k+=3 ) {
				let [x,y,z] = [ opened[k], opened[k+1], opened[k+2] ];
				if( x <= g.x0 || y <= g.y0 || z <= g.z0 || x >= g.x0+g.sx-1 || y >= g.y0+g.sy-1 || z >= g.z0+g.sz-1 ) throw new Error( 'Pit: the shaft at ('+bk(x,y,z)+') reaches the edge of the grid (pitDungeon: BluDungeon.finish, its bounds)' );
				let i = g.index(x,y,z);
				for( let o of near26 ) {
					let n = i+o;
					if( mat[n] != Mat.VOID ) continue;
					mat[n] = isOpen( mat[n+1] ) ? Mat.FLOOR : isOpen( mat[n-1] ) ? Mat.CEILING : Mat.WALL;
					g.style[n] = style;
				}
			}
			// Lights that hung on a wall the shaft took, or stood on a floor it took, go.
			let hangs = new Set( [ Mat.TORCH, Mat.SCONCE ] ), stands = new Set( [ Mat.CANDLE, Mat.BRAZIER, Mat.FLOOR_TORCH, Mat.SPENT, Mat.FLAME ] );
			let solid = (x,y,z) => !isOpen( g.get(x,y,z) );
			let lightsGone = 0;
			for( let k=0 ; k<opened.length ; k+=3 ) {
				let [x,y,z] = [ opened[k], opened[k+1], opened[k+2] ];
				for( let C of Compass ) {
					let lx = x+C.x, ly = y+C.y, m = g.get( lx, ly, z );
					let held = hangs.has(m) ? Compass.some( D => solid( lx+D.x, ly+D.y, z ) ) : stands.has(m) ? solid( lx, ly, z-1 ) : true;
					if( !held ) { g.set( lx, ly, z, Mat.OPEN ); ++lightsGone; }
				}
			}
			// A hall's niche the shaft cut into is no niche (js/monsters.js raises the dead from them).
			let niches = c.niches.length;
			c.niches = c.niches.filter( n => !n.blocks.some( ([x,y]) => isShaft(x,y) ) );
			this.cutDone = { blocks: opened.length/3, lightsGone, nichesGone: niches - c.niches.length, fall: fallAt ? [ fallAt.x, fallAt.y ] : null };
			return this.cutDone;
		}

		text() {
			let lines = [ 'pit seed '+this.seed+' '+this.themeName+' (js/pit.js): a shaft '+(2*this.rad+1)+' units across ('+(2*this.rad+1)*U+' blocks), its ring '+this.ring.length+' units, '+this.levels.length+' levels, the spiral '+( this.sgn > 0 ? 'anticlockwise' : 'clockwise' )+' from above; laid in '+this.tries+' tr'+( this.tries == 1 ? 'y' : 'ies' )+', '+this.ms+' ms' ];
			for( let L of this.levels ) lines.push( '  L'+L.k+' floor '+L.z*U+', '+L.h*U+' high: '+L.rooms.map( room => room.id+( room.beat === this.story.entry ? ' (entry)' : '' )+( room.beat.role == 'climax' ? ' (climax)' : '' ) ).join(', ') );
			for( let hall of this.halls ) {
				let ring = hall.path.filter( p => this.ringAt.has( key(p.x,p.y) ) ).length;
				let dz = hall.b.z + hall.sb.height - hall.a.z - hall.sa.height;
				lines.push( '  '+hall.id.padEnd(4)+' '+hall.a.id+' to '+hall.b.id+': '+hall.path.length+' units, '+ring+' on the ring'+( dz ? ', '+( dz < 0 ? 'down ' : 'up ' )+Math.abs(dz) : '' )+( hall.behind ? ', behind '+hall.a.id+' through the rock' : '' )+( hall.bridge ? ', across the shaft on a bridge' : '' ) );
			}
			for( let n of this.notes ) lines.push( '  '+n );
			if( this.cutDone ) lines.push( '  the shaft cut: '+this.cutDone.blocks+' blocks, '+( this.cutDone.fall ? 'a waterfall at '+this.cutDone.fall.join(',') : 'no waterfall' )+', '+this.cutDone.lightsGone+' lights gone with its walls, '+this.cutDone.nichesGone+' niches' );
			return lines.join('\n');
		}

		// Level k from above, in units: O the shaft, . the ring, the level's rooms by the first letter
		// of their id (lower case for spur ends), # its halls, + a hall passing through it.
		levelPlan(k) {
			let L = this.levels[k], z = L.z, cells = new Map();
			for( let room of L.rooms ) for( let [x,y] of room.worldCells() ) cells.set( key(x,y), room.beat.role == 'spur' ? room.id[0].toLowerCase() : room.id[0] );
			for( let hall of this.halls ) for( let p of hall.path ) {
				if( hall.lo > z || hall.hi < z ) continue;
				cells.set( key(p.x,p.y), hall.lo == hall.hi-1 ? '#' : '+' );
			}
			let xs = [...cells.keys()].map( k => unkey(k)[0] ), ys = [...cells.keys()].map( k => unkey(k)[1] );
			let x0 = Math.min( -this.rad-2, ...xs ), x1 = Math.max( this.rad+2, ...xs ), y0 = Math.min( -this.rad-2, ...ys ), y1 = Math.max( this.rad+2, ...ys );
			let out = [ 'L'+k+', floor '+z*U+':' ];
			for( let y=y1 ; y>=y0 ; --y ) {
				let row = '';
				for( let x=x0 ; x<=x1 ; ++x ) {
					let k2 = key(x,y);
					row += cells.get(k2) || ( this.shaft.has(k2) ? 'O' : this.ringAt.has(k2) ? '.' : ' ' );
				}
				out.push( row.trimEnd() );
			}
			return out.join('\n');
		}
	}

	// The pit laid out as a BluDungeon (js/bluLayout.js; in blocks since u3): a blu dungeon, its rooms
	// real and its halls pieces. The pit lays them on its units, so each room's frame stands at its
	// units' blocks (X, Y: x*3, y*3) and each hall on the lattice of the world's units (its units'
	// middles x*3+1, y*3+1). Its shaft's units are spaces of their own, from its floor's level to its
	// roof's, which nothing else may take: near every hall by it, so no hall widens or builds into it
	// (js/bluHall.js). organizer, the Pit, cuts the shaft after the carving (js/carve.js).
	let pitDungeon = (pit) => {
		let out = new BluDungeon( pit.story, LayoutPlans[pit.themeName], pit );
		out.organizer = pit;
		for( let room of pit.rooms ) {
			if( !Number.isInteger( room.x ) ) throw new Error( 'Pit: room '+room.id+' was never placed on the ring\'s units' );
			room.X = room.x*U; room.Y = room.y*U;
			out.addRoom( room );
		}
		for( let hall of pit.halls ) out.addHall( hall.id, hall.beat, hall.a, hall.sa, hall.b, hall.sb, hall.path.map( p => ({ cx: p.x*U+1, cy: p.y*U+1, feet: p.z*U }) ), [0,0], U, 0 );
		let roof = Math.floor( (pit.top-1)/U ), shaft = [];
		for( let k of pit.shaft ) {
			let [x,y] = unkey(k);
			shaft.push( { owner: 'the shaft', kind: 'shaft', box: [ x*U, y*U, pit.bottom*U, x*U+U, y*U+U, (roof+1)*U ] } );
		}
		return out.finish( shaft );
	};

	return {
		Pit: Pit,
	};
});
