Module.add('pit',function() {

	// The pit, an Organizer (design.md, Blueprint, and The pit), a real dungeon (Ken, 3 Dec 2026, b32:
	// "make the pit a real dungeon. The story's rooms are laid level by level, the entry at the top
	// and the climax at the bottom"): a shaft straight down through a stack of levels, the story's
	// rooms round it, and its halls the galleries along the shaft's edge. In blocks throughout (H4,
	// Ken, 5 Dec 2026: "get us out of units and into blocks everywhere").
	// - The shaft is a round square of blocks about block 0,0 (|x|³+|y|³ within its radius and a half),
	//   the same at every level. The ring is the square loop of blocks RingOut outside its radius: a
	//   hall that runs along it is a gallery, its inner wall in the shaft's edge, so where the shaft
	//   reaches it (the middle of each side) the cut (below) takes that wall and it opens onto the shaft.
	// - The story's rooms on the main path are cut into levels, in order: the entry alone or with
	//   another at the top level, the climax at the bottom, 1 to 3 to a level, 3 to 5 levels. A spur's
	//   end is on its room's level. A level is as high as its tallest room, with a slab of rock
	//   (sometimes a thicker one) between it and the level over it.
	// - Each room on the main path is placed off the ring, its way in facing the ring a few blocks out
	//   from it, further round the ring than the last (all one way round, by seed). Its hall from the
	//   last room is routed (A* on blocks: a step on, or a turn and three on, so legs run 3 or more)
	//   from a way out of that room to its way in, along the ring where it can (a ring block is cheaper
	//   than rock). So a level's halls are galleries round the shaft, and the hall down to the next
	//   level runs on round the ring and down, its stairs its own (js/hall.js, climbOf), so the way
	//   down spirals. A hall down is laid at least a quarter of the ring round, and further until its
	//   straight blocks hold its stairs.
	// - The way down behind a room (b31): 2 halls down in 5 leave their room by a way out facing away
	//   from the shaft and keep off the ring down to the next level's room (layMain).
	// - A bridge: 1 hall in 3 between two rooms of a level over the bottom crosses the shaft, straight
	//   and level; the cut floors it with planks.
	// - The bottom's gallery: a hall between two rooms of the bottom level runs beside the shaft's
	//   floor, a block at most off it, so one who falls down the shaft walks out.
	// - A spur's end is placed out from a free way out of its room, and its hall keeps off the ring
	//   if it can.
	// - Everything keeps Gap blocks of rock from everything else of a height near its own (Occupancy):
	//   rooms from rooms, halls from halls, rooms from the ring. A hall keeps a block (a wall) from its
	//   own two rooms. So a level's galleries may run over another's, a level apart, but never into them.
	// - The rooms are real rooms (js/bluLayout.js, RoomOffer), stubs and ledges and all, placed at any
	//   block. Laid out, the dungeon is an ordinary blu one (a BluDungeon, js/bluLayout.js: pitDungeon),
	//   the halls pieces (js/hall.js), interiors, dressing, traps and monsters as every dungeon's. The
	//   carving calls cut() once its blocks are carved (js/carve.js: layout.organizer), and the shaft is
	//   cut: open from the bottom level's floor to Mouth blocks over the top level's, with a waterfall
	//   down its side to a pool in its floor. Lights that hung on the walls it took go.
	// A try that doesn't fit is a PitMiss, and the next try rolls the pit anew.
	//
	//   let pit = new Pit( story, 'crypt' ).build();	// pit.layout: a Layout for Interiors
	//   index.html?frame=pit&seed=N&plan=crypt; node tools/pit.js [seed ...] [--plan]
	//
	// Blocks: the shaft's middle is block 0,0; the top level's floor is at feet 0, the others below.

	let { Mat, OilMats, WallLightOf, isOpen, bk, Compass } = CarveParts;

	let Attempts = 40;			// layouts tried, each rolled anew, before the seed is called broken
	let Radii = [ 10, 10, 13 ];	// the shaft's radius in blocks: 21 or 27 across
	let RingOut = 2;			// blocks from the shaft's radius out to the ring's line: a gallery's inner wall is the shaft's edge
	let LevelsLeast = 3, LevelsMost = 5;
	let BottomBay = 6;			// blocks up from the shaft's floor where the whole square inside the ring is cut, not only the round (b34; cut)
	let LevelRoomsMost = 3;		// rooms of the main path on one level, at most
	let Slab = 3, SlabThick = 6, SlabMore = 30;	// blocks from a level's top to the floor of the one over it; % of levels with the thicker
	let RingCost = 1, RockCost = 3, TurnCost = 3;	// a hall's route: a block on the ring, any other, a turn
	let Reach = 2;				// a hall's end piece: blocks straight out of its doorway's row (js/bluLayout.js, Reach)
	let Far = 70;				// blocks from the shaft's middle anything may lie
	let Expand = 40000;			// A* states tried per route, at most
	let Greed = 2;				// the A*'s distance to go counts this much (weighted: quicker, its routes a little longer than the shortest)
	let SpotsTried = 4;			// ways out of a room a hall is routed from, at most (the nearest its far room's way in)
	let Mouth = 9;				// blocks the shaft is open over the top level's floor
	let FallStrength = 6;		// the waterfall's (js/river.js, flowDown)
	let BridgeChance = 35;		// % of halls between two rooms of a level, over the bottom, that bridge the shaft (a first guess)
	let BehindChance = 40;		// % of halls down that go behind their room, through the rock (b31; a first guess)
	let RoutesPerTry = 150;		// routes one try makes at most before it is a miss (time: a route is the costly part)
	let RoutesMost = 16;		// placings of a hall's far room routed to, at most
	let SpurPlacings = 60;		// places drawn for a spur's end, at most, each way (off the ring, then on)
	let Gap = 3;				// blocks of rock across between spaces of near heights (as the blu's GapWant)
	let HallHigh = 4;			// a hall's ceiling, blocks over its feet (its air 3 high: js/hall.js)
	let RoomOut = [ 5, 8, 11 ];	// blocks from the ring's line out to a room's doorway (its floor Gap and more off the ring's air)
	let Step = 3;				// blocks round the ring between placings tried

	// A miss: this try's rolls don't fit; the next try rolls anew. Anything else thrown is a bug.
	class PitMiss extends Error {}

	let key = (x,y) => (x+2048)*4096 + (y+2048);
	let unkey = (k) => [ Math.floor(k/4096)-2048, k % 4096 - 2048 ];
	let mod = (a,n) => ((a % n) + n) % n;
	let cheb = (x,y) => Math.max( Math.abs(x), Math.abs(y) );
	let flowAlong = (dx,dy,strength) => ( Math.round( Math.atan2(dy,dx) / (2*Math.PI) * 16 ) & 15 ) | (strength << 4);
	let flowDown = (strength) => 128 | strength;
	let shuffle = (list,r) => { let a = list.slice(); for( let i=a.length-1 ; i>0 ; --i ) { let j = r.intRange(0,i+1); [a[i],a[j]] = [a[j],a[i]]; } return a; };
	// Rectangles of blocks [x0,y0,x1,y1): the blocks of rock between two (negative where they overlap).
	let gapOf = (a,b) => Math.max( b[0]-a[2], a[0]-b[2], b[1]-a[3], a[1]-b[3] );
	let squareAt = (x,y) => [ x-1, y-1, x+2, y+2 ];	// a hall block's air, across its way and on along it
	let turnAt = (line,i) => i > 0 && i < line.length-1 && line[i+1].dir != line[i].dir;
	let turnsOf = (line) => line.map( (p,i) => turnAt( line, i ) );
	// Whether a hall's end piece's square r, its doorway's row (on its room's side, the way out) taken off,
	// keeps a block of rock (the room's wall) from all the room's space: only its doorway opens the room.
	let offOwn = (r,out,rects) => {
		let t = r.slice(), C = Compass[out];
		if( C.x > 0 ) t[0] += 1; if( C.x < 0 ) t[2] -= 1; if( C.y > 0 ) t[1] += 1; if( C.y < 0 ) t[3] -= 1;
		return rects.every( q => gapOf( t, q ) >= 1 );
	};
	// Whether a line keeps clear of itself: blocks k apart along it at least min(Gap+3, k/2) apart.
	let selfClear = (line) => {
		for( let i=0 ; i<line.length ; ++i ) for( let j=i+4 ; j<line.length ; ++j ) {
			if( cheb( line[i].x-line[j].x, line[i].y-line[j].y ) < Math.min( Gap+3, Math.ceil( (j-i)/2 ) ) ) return false;
		}
		return true;
	};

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

	// What the pit holds so far: rectangles of blocks across, each from block lo to block hi up
	// (a room's floor block to its ceiling's, a hall's floor to its ceiling), filed by bucket.
	let BucketSide = 16;
	class Occupancy {
		constructor() { this.buckets = new Map(); this.list = []; }
		each(r,grow,f) {
			for( let bx=Math.floor((r[0]-grow)/BucketSide) ; bx<=Math.floor((r[2]-1+grow)/BucketSide) ; ++bx ) for( let by=Math.floor((r[1]-grow)/BucketSide) ; by<=Math.floor((r[3]-1+grow)/BucketSide) ; ++by ) f( key(bx,by) );
		}
		add(r,lo,hi,who) {
			let e = { r, lo, hi, who };
			this.list.push( e );
			this.each( r, 0, k => { let a = this.buckets.get(k); if( a ) a.push(e); else this.buckets.set( k, [e] ); } );
		}
		mark() { return this.list.length; }
		rollBack(n) {
			while( this.list.length > n ) {
				let e = this.list.pop();
				this.each( e.r, 0, k => { let a = this.buckets.get(k); if( a.pop() !== e ) throw new Error( 'Pit: Occupancy rolled back out of order' ); } );
			}
		}
		// The first owner whose space comes within gapFor(owner) of r across (its rock between them less),
		// at heights from lo to hi or a block of them, else null. gapFor: a number, or owner → blocks.
		clash(r,lo,hi,gapFor) {
			let found = null, gf = typeof gapFor == 'number' ? () => gapFor : gapFor;
			this.each( r, Gap, k => {
				if( found ) return;
				let a = this.buckets.get(k);
				if( a ) for( let e of a ) if( e.lo <= hi+1 && lo <= e.hi+1 && gapOf( e.r, r ) < gf( e.who ) ) { found = e.who; return; }
			} );
			return found;
		}
	}

	class Pit {
		constructor(story,areaKind) {
			if( !story || !Array.isArray(story.main) || !story.entry ) throw new Error( 'Pit: needs a built Story (js/story.js), with its main path and entry' );
			if( !LayoutPlans[areaKind] ) throw new Error( 'Pit: no area kind "'+areaKind+'" in LayoutPlans (js/bluLayout.js)' );
			if( typeof BluRoomOffer === 'undefined' ) throw new Error( 'Pit: needs js/bluLayout.js loaded first (BluRoomOffer, its real rooms)' );
			if( typeof Hall === 'undefined' ) throw new Error( 'Pit: needs js/hall.js loaded first (Hall.capacityOf, Hall.climbOf: its halls\' climbs)' );
			this.story = story;
			this.seed = story.seed;
			this.areaKind = areaKind;
			let t = DressThemes[ LayoutPlans[areaKind].rooms ];
			if( !t || typeof t.halls.worked != 'boolean' ) throw new Error( 'Pit: DressThemes.'+LayoutPlans[areaKind].rooms+'.halls.worked is not true or false (js/dress.js)' );
			this.hallKind = t.halls.worked ? 'worked' : 'natural';
		}
		rng(...parts) { let g = new Random.PseudoGenerator(); g.seed( mixSeed( this.seed, this.areaKind, 'pit', ...parts ) ); return g; }

		build() {
			let t0 = Date.now(), story = this.story;
			let doorsOf = (b) => story.doors.filter( d => d.a == b.id || d.b == b.id ).length;
			this.rooms = story.beats.filter( b => b.kind == 'room' ).map( b => new BluRoomOffer( b, this.areaKind, this.seed, doorsOf(b), story.plan.builders ) );	// as its builders plan rooms (Styles, js/purposes.js)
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
			if( !this.tries ) throw new Error( 'Pit seed '+this.seed+' '+this.areaKind+': no layout fits in '+Attempts+' tries; the last missed: '+this.misses.slice(-3).join('; ') );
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
			this.occ = new Occupancy();
			this.routesLeft = RoutesPerTry;
			for( let room of this.rooms ) { room.placed = false; room.used = new Set(); room.X = 0; room.Y = 0; room.turns = 0; room.port = undefined; room.prefer = null; }
			for( let hall of this.halls ) { hall.line = null; hall.ends = null; hall.sa = hall.sb = null; hall.behind = false; hall.bridge = false; }
			this.fallOf( this.rng( 'fall', k ) );
			this.notes = [];
			// The entry, its way on facing the ring.
			let entry = this.main[0], N = this.ring.length;
			do entry.port = r.intRange( 0, N ); while( this.ring[entry.port].corner );
			let sp = null;
			for( let s of shuffle( RoomOut, r ) ) {
				sp = this.placeOnRing( entry, entry.port, s, this.levels[0].z, sp => sp.takes == 'out' || sp.takes == 'both', r );
				if( sp ) break;
			}
			if( !sp ) throw new PitMiss( 'the entry '+entry.id+' has no place off the ring' );
			this.commitRoom( entry, this.levels[0].z );
			entry.prefer = sp;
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
			for( let hall of this.halls ) if( hall.role != 'main' && !hall.line ) this.laySpur( hall, r );	// a spur off a spur's end
			for( let room of this.rooms ) if( !room.placed ) throw new Error( 'Pit: '+room.id+' was never placed (no hall leads to it?)' );
		}

		// The shaft (radius rad blocks) and the ring: the square loop of blocks Q = rad + RingOut from its
		// middle, in order round, each with its way out from the shaft (out) and whether it is a corner.
		shaftOf(rad) {
			let Q = this.Q = rad + RingOut;
			this.rad = rad;
			this.lim = Math.pow( rad+0.5, 3 );
			let ring = [], x = Q, y = -Q;
			for( let way of [ 0, 3, 2, 1 ] ) for( let k=0 ; k<2*Q ; ++k ) { ring.push( { x, y } ); x += Compass[way].x; y += Compass[way].y; }
			ring.forEach( (p,i) => {
				p.i = i;
				p.corner = Math.abs(p.x) == Q && Math.abs(p.y) == Q;
				let best = -1e9;
				Compass.forEach( (c,d) => { let dot = c.x*p.x + c.y*p.y; if( dot > best ) { best = dot; p.out = d; } } );
			} );
			this.ring = ring;
			this.onRing = new Set( ring.map( p => key(p.x,p.y) ) );
		}
		// Whether block x,y is the shaft's, cut open: a round square about block 0,0.
		inShaft(x,y) { return Math.pow( Math.abs(x), 3 ) + Math.pow( Math.abs(y), 3 ) <= this.lim; }

		// The waterfall (2 pits in 3, by seed): a column at the shaft's edge, falling from a spring of two
		// blocks in the rock past it, under the roof, to a pool 2 deep in the shaft's floor (cut). No
		// bridge crosses it.
		fallOf(r) {
			this.fall = null;
			if( !r.chance100(65) ) return;
			let edges = [], R = this.rad;
			for( let x=-R ; x<=R ; ++x ) for( let y=-R ; y<=R ; ++y ) {
				if( !this.inShaft(x,y) ) continue;
				for( let C of Compass ) if( !this.inShaft( x+C.x, y+C.y ) && cheb( x+C.x, y+C.y ) <= this.Q-2 ) edges.push( { x, y, C } );
			}
			if( !edges.length ) throw new Error( 'Pit seed '+this.seed+': no place for the waterfall at the shaft\'s edge (radius '+this.rad+')' );
			let e = edges[ r.intRange( 0, edges.length ) ];
			this.fall = { x: e.x, y: e.y, spring: [ e.x + e.C.x, e.y + e.C.y ], C: e.C };
		}

		// The main path's rooms cut into levels in order, the entry's at the top and the climax's at the
		// bottom; a spur's end on its room's; each level's floor (z, blocks) under the one over it.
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
				L.high = Math.max( HallHigh, ...L.rooms.map( room => room.plan.high ) );
				L.z = k == 0 ? 0 : this.levels[k-1].z - L.high - ( r.chance100(SlabMore) ? SlabThick : Slab );
			} );
			this.bottom = this.levels[ this.levels.length-1 ].z;	// the shaft's floor (feet)
			this.top = this.levels[0].z + Mouth;					// the shaft's roof: open under it
		}

		// Whether space r (a room's) comes within Gap of the ring's air, or inside it.
		nearRing(r) { let Q = this.Q; return gapOf( r, [ -Q-1, -Q-1, Q+2, Q+2 ] ) < Gap; }

		// Whether room's spot sp's end piece (Reach blocks out of its doorway's row) clears what's
		// placed, keeps off its own room but its doorway, and stays out of the ring's inside.
		leaves(room,sp) {
			let D = room.doorAt(sp), C = Compass[D.dir], feet = room.z + sp.height, mine = room.spaceRects();
			for( let k=1 ; k<=Reach ; ++k ) {
				let x = D.x + C.x*k, y = D.y + C.y*k, sq = squareAt( x, y );
				if( cheb( x, y ) < this.Q || cheb( x, y ) > Far ) return false;
				if( !offOwn( sq, D.dir, mine ) ) return false;
				if( this.occ.clash( sq, feet-1, feet+HallHigh, (who) => who == room.id ? -1e9 : Gap ) ) return false;
			}
			return true;
		}

		// Room placed so its spot sp's doorway (room.doorAt) is at block e, the way out of the room into, its
		// floor at feet: the spot (room turned and set at X, Y, not yet committed), or null if none fits.
		placeAt(room,e,into,feet,ok,r) {
			let lo = feet-1, hi = feet + room.plan.high;
			let spots = room.spots.filter( sp => ok(sp) && !room.used.has(sp) ).map( sp => ({ sp, score: sp.at - ( sp.height ? 2 : 0 ) + r.floatRange( 0, 1.5 ) }) ).sort( (p,q) => q.score - p.score ).map( q => q.sp );
			for( let sp of spots ) for( let t of shuffle( [0,1,2,3], r ) ) {
				room.turns = t; room.X = 0; room.Y = 0;
				let D = room.doorAt( sp );
				if( D.dir != into ) continue;
				room.X = e.x - D.x; room.Y = e.y - D.y;
				room.z = feet;
				if( room.spaceRects().some( q => this.nearRing(q) || cheb( q[0], q[1] ) > Far || cheb( q[2], q[3] ) > Far || this.occ.clash( q, lo, hi, Gap ) ) ) continue;
				if( !this.leaves( room, sp ) ) continue;
				return sp;
			}
			return null;
		}
		// Room placed out from ring block p, its doorway s blocks out, facing the ring.
		placeOnRing(room,p,s,feet,ok,r) {
			let ru = this.ring[p], D = Compass[ru.out];
			if( ru.corner ) return null;
			return this.placeAt( room, { x: ru.x + D.x*s, y: ru.y + D.y*s }, (ru.out+2)%4, feet, ok, r );
		}
		commitRoom(room,feet) {
			room.z = feet;
			room.placed = true;
			for( let q of room.spaceRects() ) this.occ.add( q, feet-1, feet + room.plan.high, room.id );
		}

		// The spots of room that hall may use at its end there (as js/bluLayout.js, oks).
		eligible(hall,room) {
			let ok = hall.role == 'main'
				? ( room == hall.a ? (s) => s.takes == 'out' || s.takes == 'both' : (s) => s.takes == 'in' || s.takes == 'both' )
				: ( room == hall.a ? (s) => s.takes != 'in' : (s) => s.takes != 'out' );
			return room.spots.filter( s => ok(s) && !room.used.has(s) );
		}

		// A* on blocks for hall from a's spot sa to b's spot sb, its air between lo and hi: from the end of
		// sa's end piece to the start of sb's, a step on or a turn and three on, every block's air (its 3
		// by 3) clear of what's placed (a block, a wall, from its own two rooms; Gap from all else), on or
		// outside the ring (noRing: off it), crossing the shaft only straight (bridge) and clear of the
		// waterfall. Its whole line [ { x, y, dir } ], doorway to doorway, or null.
		route(hall,sa,sb,lo,hi,noRing,bridge) {
			let a = hall.a, b = hall.b, A = a.doorAt(sa), B = b.doorAt(sb), Q = this.Q, fall = this.fall;
			if( --this.routesLeft < 0 ) throw new PitMiss( 'routed '+RoutesPerTry+' halls without laying the pit' );
			let CA = Compass[A.dir], CB = Compass[B.dir], gd = (B.dir+2)%4;
			let sx = A.x + CA.x*Reach, sy = A.y + CA.y*Reach, gx = B.x + CB.x*Reach, gy = B.y + CB.y*Reach;
			let gapFor = (who) => who == a.id || who == b.id ? 1 : Gap;
			let seen = new Map();
			// 0: no; 1: rock or the ring; 2: inside the ring, over the shaft (a bridge's only).
			let kind = (x,y) => {
				let k = key(x,y);
				if( seen.has(k) ) return seen.get(k);
				let c = cheb(x,y), v;
				if( c > Far ) v = 0;
				else if( c < Q ) v = bridge && !( fall && Math.abs( x-fall.x ) <= 2 && Math.abs( y-fall.y ) <= 2 ) ? 2 : 0;
				else if( noRing && c <= Q+2 ) v = 0;
				else v = 1;
				if( v && this.occ.clash( squareAt(x,y), lo, hi, gapFor ) ) v = 0;
				seen.set( k, v );
				return v;
			};
			if( !kind( sx, sy ) || !kind( gx, gy ) ) return null;
			let heap = new Heap(), best = new Map(), from = new Map();
			let sk = (x,y,d) => key(x,y)*4 + d;
			let s0 = sk( sx, sy, A.dir ), goal = sk( gx, gy, gd );
			best.set( s0, 0 );
			heap.push( Greed*( Math.abs(gx-sx) + Math.abs(gy-sy) ), [ sx, sy, A.dir, 0 ] );
			let end = null;
			for( let n=0 ; heap.size && n<Expand ; ++n ) {
				let [x,y,d,g] = heap.pop(), s = sk(x,y,d);
				if( g > best.get(s) ) continue;
				if( s == goal ) { end = s; break; }
				let over = kind(x,y) == 2;
				for( let turnBy of [0,1,3] ) {
					if( turnBy && over ) continue;	// a bridge runs straight
					let nd = (d+turnBy)%4, C = Compass[nd], steps = turnBy ? 3 : 1, cost = turnBy ? TurnCost : 0, ok = true;
					for( let m=1 ; m<=steps && ok ; ++m ) {
						let v = kind( x+C.x*m, y+C.y*m );
						ok = v == 1 || ( v == 2 && !turnBy );
						cost += this.onRing.has( key( x+C.x*m, y+C.y*m ) ) ? RingCost : RockCost;
					}
					if( !ok ) continue;
					let nx = x + C.x*steps, ny = y + C.y*steps, t = sk( nx, ny, nd ), ng = g + cost;
					if( best.has(t) && best.get(t) <= ng ) continue;
					best.set( t, ng ); from.set( t, s );
					heap.push( ng + Greed*( Math.abs(gx-nx) + Math.abs(gy-ny) ), [ nx, ny, nd, ng ] );
				}
			}
			if( end === null ) return null;
			let states = [];
			for( let s=end ; s !== undefined ; s = from.get(s) ) states.push( s );
			states.reverse();
			let line = [ { x: A.x, y: A.y, dir: A.dir } ];
			let walk = (x,y,dir,n) => { let C = Compass[dir]; for( let k=0 ; k<n ; ++k ) { x += C.x; y += C.y; line.push( { x, y, dir } ); } };
			walk( A.x, A.y, A.dir, Reach );
			for( let k=1 ; k<states.length ; ++k ) {
				let [px,py] = unkey( Math.floor( states[k-1]/4 ) ), [x,y] = unkey( Math.floor( states[k]/4 ) ), d = states[k] & 3;
				walk( px, py, d, Math.abs(x-px) + Math.abs(y-py) );
			}
			walk( gx, gy, gd, Reach );
			let last = line[line.length-1];
			if( last.x != B.x || last.y != B.y ) throw new Error( 'Pit: hall '+hall.id+'\'s route ends at ('+last.x+','+last.y+'), not its doorway into '+b.id+' at ('+B.x+','+B.y+')' );
			if( new Set( line.map( p => key(p.x,p.y) ) ).size != line.length || !selfClear( line ) ) return null;	// it crossed or crowded itself: a hall can't
			return line;
		}

		// The hall from a to b laid: tries a's spots, each routed to b's way in sb; the shortest whose
		// straights hold its climb wins. Returns true and lays it, or false.
		// opts (each optional): noRing, keep off the ring; which, which of a's spots to try (all if none);
		// must, a rule its line and its climb keep; bridge, it may cross the shaft (route).
		tryHall(hall,sb,opts) {
			let a = hall.a, b = hall.b, best = null, { noRing, which, must, bridge } = opts;
			// The SpotsTried nearest the way in (the one preferred first), each routed; the shortest wins.
			let B = b.doorAt(sb), far = (s) => { let A = a.doorAt(s); return ( s == a.prefer ? -1e6 : 0 ) + Math.abs( A.x-B.x ) + Math.abs( A.y-B.y ); };
			let spots = this.eligible( hall, a ).filter( s => ( !which || which(s) ) && this.leaves( a, s ) ).sort( (p,q) => far(p) - far(q) ).slice( 0, SpotsTried );
			let fb = b.z + sb.height;
			for( let sa of spots ) {
				let fa = a.z + sa.height, lo = Math.min( fa, fb ) - 1, hi = Math.max( fa, fb ) + HallHigh;
				let line = this.route( hall, sa, sb, lo, hi, noRing, bridge );
				if( !line ) continue;
				if( fb != fa && Hall.capacityOf( turnsOf( line ), this.hallKind, Math.sign( fb-fa ) ) < Math.abs( fb-fa ) ) continue;
				if( must && !must( line, fb-fa ) ) continue;
				if( !best || line.length < best.line.length ) best = { sa, line, lo, hi };
			}
			if( !best ) return false;
			hall.sa = best.sa; hall.sb = sb; hall.line = best.line; hall.ends = [ Reach, Reach ];
			hall.lo = best.lo; hall.hi = best.hi;
			a.used.add( best.sa ); b.used.add( sb );
			for( let p of best.line ) this.occ.add( squareAt( p.x, p.y ), best.lo, best.hi, hall.id );
			return true;
		}

		// A hall of the main path: its far room placed off the ring further round, then the hall routed.
		layMain(hall,r) {
			let a = hall.a, b = hall.b, N = this.ring.length;
			if( !a.placed ) throw new Error( 'Pit: main hall '+hall.id+' leaves '+a.id+', not yet placed' );
			let same = a.pitLevel == b.pitLevel;
			if( b.pitLevel < a.pitLevel ) throw new Error( 'Pit: main hall '+hall.id+' climbs from level '+a.pitLevel+' to '+b.pitLevel );
			let feet = this.levels[ b.pitLevel ].z;
			let ok = (sp) => sp.takes == 'in' || sp.takes == 'both';
			let flat = (sp) => sp.height == 0, okFlat = (sp) => ok(sp) && flat(sp);
			let near = (sp) => Math.abs( sp.height ) <= 1, okNear = (sp) => ok(sp) && near(sp);
			let touches = (line) => line.some( p => Compass.some( C => this.inShaft( p.x+2*C.x, p.y+2*C.y ) ) );
			let bottom = hall === this.bottomHall;
			// The way down behind a room (Ken, 3 Dec 2026, b31: "a stair through the rock behind a room,
			// down to the next level's room, so the way down leaves the shaft for a while"): in BehindChance
			// of 100 halls down, the hall leaves its room by a way out facing away from the shaft and keeps
			// off the ring all the way down to the next level's first room, which is placed off the ring
			// as any. Where none fits, it goes down round the ring after all, and the text says so.
			if( !same && r.chance100( BehindChance ) ) {
				let away = (sp) => { let A = a.doorAt(sp); return Compass[A.dir].x*A.x + Compass[A.dir].y*A.y > 0; };
				if( this.layDown( hall, r, 2*Step, N-3*Step, feet, ok, { noRing: true, which: away } ) ) { hall.behind = true; return; }
				this.notes.push( hall.id+' found no way down behind '+a.id+', so goes down round the ring' );
			}
			// A bridge (Ken, of the greybox: the way on "must allow variety, such as bridges across the
			// pit"): in BridgeChance of 100 halls between two rooms of a level over the bottom, the far room
			// is placed across the shaft and the hall may cross it, straight, level (its doorways on their
			// rooms' floors), clear of the waterfall; the cut floors it with planks (cut). Where none fits,
			// it goes round.
			if( same && b.pitLevel < this.levels.length-1 && r.chance100( BridgeChance ) ) {
				let crosses = (line,climb) => climb == 0 && line.some( p => this.inShaft( p.x, p.y ) );
				let half = Math.floor( N/2 );
				if( this.layDown( hall, r, half-3*Step, half+3*Step, feet, okFlat, { which: flat, must: crosses, bridge: true } ) ) { hall.bridge = true; return; }
				this.notes.push( hall.id+' found no bridge across the shaft, so goes round' );
			}
			// The bottom's gallery: a hall between two rooms of the bottom level runs beside the shaft's
			// floor somewhere, its doorways a block at most off their rooms' floors, so all of it is (a
			// hall climbs one way only), and one who falls (or jumps) down the shaft steps out.
			let g0 = same ? 3*Step : Math.ceil( N/4 ), g1 = same && !bottom ? Math.floor( N/2 ) : N-3*Step;
			let opts = bottom ? { which: near, must: touches } : {};
			if( this.layDown( hall, r, g0, g1, feet, bottom ? okNear : ok, opts ) ) return;
			throw new PitMiss( hall.id+' found no way from '+a.id+' to a place for '+b.id+( same ? '' : ', a level down' ) );
		}
		// Hall's far room placed off the ring g0 to g1 blocks on round it from the near room's, its way in
		// one ok says, then the hall routed to it (tryHall, with opts' noRing, which, must and bridge);
		// RoutesMost placings routed at most. Whether it was laid.
		layDown(hall,r,g0,g1,feet,ok,opts) {
			let a = hall.a, b = hall.b, N = this.ring.length, routes = 0;
			for( let g=g0 ; g<=g1 && routes < RoutesMost ; g += Step ) for( let s of shuffle( RoomOut, r ) ) {
				let p = mod( a.port + this.sgn*g, N );
				let sp = this.placeOnRing( b, p, s, feet, ok, r );
				if( !sp ) continue;
				let mark = this.occ.mark();
				this.commitRoom( b, feet );
				++routes;
				if( this.tryHall( hall, sp, opts ) ) { b.port = p; return true; }
				this.occ.rollBack( mark );
				b.placed = false;
				if( routes >= RoutesMost ) break;
			}
			return false;
		}

		// A spur: its end placed out from a free way out of its room, 6 to 20 blocks on and up to 9 aside,
		// its way in facing back or aside, any way it fits; then its hall routed from the nearest free ways
		// out. Off the ring first; the ring only if that fails.
		laySpur(hall,r) {
			let a = hall.a, b = hall.b;
			if( !a.placed ) throw new Error( 'Pit: spur '+hall.id+' leaves '+a.id+', not yet placed' );
			let feet = a.z, Q = this.Q;
			let ok = (sp) => sp.takes != 'out';
			for( let noRing of [ true, false ] ) {
				let exits = this.eligible( hall, a ).filter( sa => this.leaves( a, sa ) );
				if( !exits.length ) continue;
				let routes = 0;
				for( let t=0 ; t<SpurPlacings && routes < RoutesMost ; ++t ) {
					let A = a.doorAt( exits[ r.intRange( 0, exits.length ) ] ), C = Compass[A.dir], S = Compass[(A.dir+1)%4];
					let len = r.intRange( 6, 21 ), off = t < SpurPlacings/4 ? 0 : r.intRange( -9, 10 );
					let e = { x: A.x + C.x*len + S.x*off, y: A.y + C.y*len + S.y*off };
					if( cheb( e.x, e.y ) <= Q + ( noRing ? 2 : 0 ) ) continue;
					let sp = this.placeAt( b, e, off == 0 ? (A.dir+2)%4 : r.intRange( 0, 4 ), feet, ok, r );
					if( !sp ) continue;
					let mark = this.occ.mark();
					this.commitRoom( b, feet );
					++routes;
					if( this.tryHall( hall, sp, { noRing, which: s => exits.includes(s) } ) ) return;
					this.occ.rollBack( mark );
					b.placed = false;
				}
			}
			throw new PitMiss( 'spur '+hall.id+' found no place for '+b.id+' off '+a.id );
		}

		// ---- The cut: the shaft into the carved blocks (js/carve.js calls it, layout.organizer) ----
		cut(c) {
			let g = c.grid, look = 0;	// the halls' look (Carving.looks[0])
			let lo = this.bottom, top = this.top, Q = this.Q, inner = Q-2;	// inner: the square inside the ring's air, its walls on it
			let opened = [], took = new Set();
			let open = (x,y,z,m,flow) => {
				let i = g.index(x,y,z), floor = lo + 3*Math.floor( (z-lo)/3 );	// the overview cuts it in 3s from the floor
				g.mat[i] = m; g.flow[i] = flow; g.look[i] = look;
				g.cut[i] = floor + 2; g.floor[i] = floor;
				opened.push( x, y, z );
				took.add( x+','+y+','+z );
			};
			let fallAt = this.fall;
			if( fallAt ) for( let z=top-2 ; z<=top ; ++z ) if( isOpen( g.get( ...fallAt.spring, z ) ) ) throw new Error( 'Pit seed '+this.seed+': the waterfall\'s spring at ('+bk( ...fallAt.spring, z )+') meets '+c.whose( ...fallAt.spring, z )+', not rock under the roof' );
			// Each bridge's floor (its hall's line, as the piece laid it: js/carve.js, buildHallPiece) by block
			// across it, inside the ring.
			let bridged = new Map();
			for( let id in c.layout.halls ) c.layout.halls[id].line.forEach( (p,i,line) => {
				let P = Compass[ (p.dir+1)%4 ];
				for( let o=-1 ; o<=1 ; ++o ) {
					let x = p.x + P.x*o, y = p.y + P.y*o;
					if( cheb( x, y ) > inner ) continue;
					if( ( line[i-1] && line[i-1].feet != p.feet ) || ( line[i+1] && line[i+1].feet != p.feet ) ) throw new Error( 'Pit seed '+this.seed+': hall '+id+' has a step over the shaft at block '+i+' ('+p.x+','+p.y+'); a bridge is level' );
					bridged.set( key(x,y), p.feet );
				}
			} );
			let pool = new Set();
			if( fallAt ) for( let x=-inner ; x<=inner ; ++x ) for( let y=-inner ; y<=inner ; ++y ) if( this.inShaft(x,y) && Math.hypot( x-fallAt.x, y-fallAt.y ) <= 2.3 ) pool.add( key(x,y) );
			for( let x=-inner ; x<=inner ; ++x ) for( let y=-inner ; y<=inner ; ++y ) {
				let bf = bridged.get( key(x,y) );
				// Round (b34): the rest of the square stays as it was, a bridge's hall in it too, but at the
				// bottom (BottomBay blocks up from its floor): there all of it is cut, so the bottom's
				// galleries open onto its floor all round, and one who falls walks out.
				let round = this.inShaft(x,y);
				for( let z=lo ; z<top ; ++z ) {
					if( !round && z >= lo+BottomBay ) break;
					let m = g.get(x,y,z);
					// A bridge: planks at its hall's floor, its air kept; its walls, its ceiling and all under it go.
					if( bf !== undefined && z == bf-1 ) { g.set( x, y, z, Mat.BRIDGE ); g.look[ g.index(x,y,z) ] = look; continue; }
					if( bf !== undefined && z >= bf && isOpen(m) ) continue;
					if( bf === undefined && isOpen(m) ) throw new Error( 'Pit seed '+this.seed+': the shaft at ('+bk(x,y,z)+') meets '+c.whose(x,y,z)+', open before the shaft was cut (nothing is laid inside the ring but a bridge: route)' );
					let falls = fallAt && x == fallAt.x && y == fallAt.y;
					open( x, y, z, falls ? Mat.WATER : Mat.OPEN, falls ? flowDown( FallStrength ) : 0 );
				}
				if( pool.has( key(x,y) ) ) for( let z=lo-2 ; z<lo ; ++z ) open( x, y, z, Mat.WATER, 0 );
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
					g.look[n] = look;
				}
			}
			// Lights that hung on a wall the shaft took, or stood on a floor it took, go.
			let hangs = { has: (m) => WallLightOf[m] === 1 }, stands = new Set( [ Mat.CANDLE, Mat.CANDLE_SPENT, Mat.BOWL, Mat.BOWL_DRY, Mat.FLOOR_VENT, Mat.FLOOR_VENT_BLUE, Mat.FLOOR_VENT_GREEN, Mat.BOWL_FLAME ] );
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
			c.niches = c.niches.filter( n => !n.blocks.some( ([x,y,z]) => took.has( x+','+y+','+z ) ) );
			this.cutDone = { shaft: opened, blocks: opened.length/3, lightsGone, nichesGone: niches - c.niches.length, fall: fallAt ? [ fallAt.x, fallAt.y ] : null };
			return this.cutDone;
		}

		text() {
			let lines = [ 'pit seed '+this.seed+' '+this.areaKind+' (js/pit.js): a shaft '+(2*this.rad+1)+' blocks across, its ring '+this.ring.length+' blocks, '+this.levels.length+' levels, the spiral '+( this.sgn > 0 ? 'anticlockwise' : 'clockwise' )+' from above; laid in '+this.tries+' tr'+( this.tries == 1 ? 'y' : 'ies' )+', '+this.ms+' ms' ];
			for( let L of this.levels ) lines.push( '  L'+L.k+' floor '+L.z+', '+L.high+' high: '+L.rooms.map( room => room.id+( room.beat === this.story.entry ? ' (entry)' : '' )+( room.beat.role == 'climax' ? ' (climax)' : '' ) ).join(', ') );
			for( let hall of this.halls ) {
				let ring = hall.line.filter( p => this.onRing.has( key(p.x,p.y) ) ).length;
				let dz = hall.b.z + hall.sb.height - hall.a.z - hall.sa.height;
				lines.push( '  '+hall.id.padEnd(4)+' '+hall.a.id+' to '+hall.b.id+': '+hall.line.length+' blocks, '+ring+' on the ring'+( dz ? ', '+( dz < 0 ? 'down ' : 'up ' )+Math.abs(dz) : '' )+( hall.behind ? ', behind '+hall.a.id+' through the rock' : '' )+( hall.bridge ? ', across the shaft on a bridge' : '' ) );
			}
			for( let n of this.notes ) lines.push( '  '+n );
			if( this.cutDone ) lines.push( '  the shaft cut: '+this.cutDone.blocks+' blocks, '+( this.cutDone.fall ? 'a waterfall at '+this.cutDone.fall.join(',') : 'no waterfall' )+', '+this.cutDone.lightsGone+' lights gone with its walls, '+this.cutDone.nichesGone+' niches' );
			return lines.join('\n');
		}

		// Level k from above, a character a block: O the shaft, . the ring, the level's rooms by the first
		// letter of their id (lower case for spur ends), # its halls, + a hall passing through it.
		levelPlan(k) {
			let L = this.levels[k], z = L.z, cells = new Map();
			for( let room of L.rooms ) for( let [x0,y0,x1,y1] of room.worldRects() ) for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) cells.set( key(x,y), room.beat.role == 'spurEnd' ? room.id[0].toLowerCase() : room.id[0] );
			for( let hall of this.halls ) {
				if( hall.lo > z+HallHigh || hall.hi < z ) continue;
				let level = hall.a.pitLevel == k && hall.b.pitLevel == k;
				for( let p of hall.line ) cells.set( key(p.x,p.y), level ? '#' : '+' );
			}
			let xs = [...cells.keys()].map( k2 => unkey(k2)[0] ), ys = [...cells.keys()].map( k2 => unkey(k2)[1] );
			let Q = this.Q, x0 = Math.min( -Q, ...xs ), x1 = Math.max( Q, ...xs ), y0 = Math.min( -Q, ...ys ), y1 = Math.max( Q, ...ys );
			let out = [ 'L'+k+', floor '+z+':' ];
			for( let y=y1 ; y>=y0 ; --y ) {
				let row = '';
				for( let x=x0 ; x<=x1 ; ++x ) {
					let k2 = key(x,y);
					row += cells.get(k2) || ( this.inShaft(x,y) ? 'O' : this.onRing.has(k2) ? '.' : ' ' );
				}
				out.push( row.trimEnd() );
			}
			return out.join('\n');
		}
	}

	// The pit laid out as a BluDungeon (js/bluLayout.js): a blu dungeon, its rooms real and its halls
	// pieces, all in blocks. Each hall's floor climbs block by block as any hall's (js/hall.js,
	// Hall.climbOf). The square inside the ring, the shaft and its rock, is a space of its own from below
	// its pool to its roof, which nothing else may take (its galleries' inner walls stand on its edge, and
	// a bridge crosses it): no hall widens or builds into it (js/hall.js). organizer, the Pit, cuts the
	// shaft after the carving (js/carve.js).
	let pitDungeon = (pit) => {
		let out = new BluDungeon( pit.story, LayoutPlans[pit.areaKind], pit );
		out.organizer = pit;
		out.hallsAlongRooms = true;	// its galleries run along its rooms' sides (Carving.buildHallPiece: their walls are taken)
		for( let room of pit.rooms ) {
			if( !room.placed ) throw new Error( 'Pit: room '+room.id+' was never placed' );
			out.addRoom( room );
		}
		for( let hall of pit.halls ) {
			let line = hall.line.map( p => ({ x: p.x, y: p.y }) );
			let feet = Hall.climbOf( turnsOf( hall.line ), hall.a.z + hall.sa.height, hall.b.z + hall.sb.height, pit.hallKind, pit.rng( 'climb', hall.id ), 'Pit seed '+pit.seed+': hall '+hall.id+' ('+hall.a.id+' to '+hall.b.id+')' );
			line.forEach( (p,i) => { p.feet = feet[i]; } );
			out.addHall( hall.id, hall.beat, hall.a, hall.sa, hall.b, hall.sb, line, hall.ends, 3 );
		}
		let n = pit.Q-2;
		return out.finish( [ { owner: 'the shaft', kind: 'shaft', box: [ -n, -n, pit.bottom-2, n+1, n+1, pit.top+1 ] } ] );
	};

	return {
		Pit: Pit,
	};
});
