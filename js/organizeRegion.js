Module.add('organizeRegion',function() {

	// The region's organizer (design.md, "The region"; Ken, 12 Dec 2026, by Community: "a region IS a type
	// of area (a navigable map of blocks) ... it just happens to be a hub"; "a region is just another area,
	// but it tends to be very open, like a valley, but it may well have a roof, and all kinds of entrances
	// are placed off of it leading to adventure areas and towns"). Its shape: one wide cavern (js/cavern.js:
	// the wrap, the dome), its ground rolling down to a river along it, the river's bridges, and gates cut
	// into its wall (js/gates.js, Gates.mouth), each to an area of a kind it lets onto: a town, which has a
	// gate back (js/organizeTown.js, regionGatePlace), and dungeons, whose way out leads back here (js/areas.js,
	// toTown). Everything after is the Finish's (js/finish.js); the kit steps it skips are in its skips.
	//
	// Each kind of region is a row of RegionShapes, by community's id for it (canon.js, Canon.regionKinds;
	// js/community.js, RegionKinds): its sizes and its ground, roof, river, gates and glow as numbers. A new
	// kind is a row; what a row can't say, the organizer grows to say, for every row. Only the subterranean
	// valley, the first Community asked for, is a row so far. Regions will get inset districts too (Ken,
	// 12 Dec 2026: "regions will almost certainly get a few inset districts eventually").
	//
	// The plan is x 0..W-1, y 0..D-1, a column's index x*D+y, as the cavern's. Feet are the first open block
	// over a column's ground: the river's banks stand at 1, its water brimming to them (z -1 and 0, so one
	// swims out onto a bank: Carving.swim climbs out a block up at most), the ground rising from there a
	// block at a time at most.

	let { Mat, bk, Compass } = CarveParts;
	class LayoutMiss extends Error {}
	let Attempts = 6;
	let Band = 4;	// blocks of rock round the plan: a mouth cut into the wall at the plan's edge (Gates.fits: 3 deep)
	let roll = (r,[a,b]) => r.intRange( a, b+1 );	// a whole number a..b (intRange's top is excluded)
	let shuffle = (r,list) => { for( let i=list.length-1 ; i>0 ; --i ) { let j = r.intRange( 0, i+1 ); [ list[i], list[j] ] = [ list[j], list[i] ]; } return list; };
	let flowAlong = (dx,dy,strength) => ( Math.round( Math.atan2(dy,dx) / (2*Math.PI) * 16 ) & 15 ) | (strength << 4);	// js/river.js's, a current's way and strength

	// The kinds of region, by community's id (Canon.regionKinds). Each row:
	//   called    what a notice and an area's name call it
	//   theme     the rock's palette (CarvePalettes) when its spec names none (Community.specOf)
	//   size      the plan's width (along its river) and depth, ranges of blocks
	//   wrap      its outline: an ellipse margin from the plan's edge, wrapped by Cavern.wrap (blur,
	//             threshold, wobble times a noise of cell blocks) and closed (Cavern.close)
	//   ground    feet over the river's banks: up to valley more toward the wall (eased over spread of the
	//             plan's depth), and relief more by a noise of cell blocks
	//   roof      the dome (Cavern.dome): spring blocks over the highest ground at the wall, rise more at its crown, amp of noise
	//   river     width, meander (its swing, a share of the depth), bridges, current (its strength, js/river.js)
	//   gates     count, spacing (blocks apart at least), clear (blocks from the river at least), letsOnto:
	//             the kinds of area its gates lead to, 'town' and StoryPlans' themes; one town, the rest drawn
	//   glow      clusters of the theme's candles (a cave's glowing mushrooms) per 1000 columns of ground, size candles each
	let RegionShapes = {
		subterraneanValley: {
			called: 'the valley', theme: 'cave',
			size: { w: [100,124], d: [64,80] },
			wrap: { margin: 5, blur: 4, threshold: 0.5, wobble: 0.35, cell: 10, close: 3 },
			ground: { valley: 4, spread: 0.35, relief: 3, cell: 9 },
			roof: { spring: [11,14], rise: [8,14], amp: 3, cell: 8 },
			river: { width: [4,6], meander: [0.06,0.12], bridges: [2,3], current: 1 },
			gates: { count: [5,6], spacing: 16, clear: 5, letsOnto: [ 'town', 'cave', 'mines', 'crypt', 'cistern', 'deephall' ] },
			glow: { clusters: 5, size: [3,6] },
		},
	};

	class RegionOrganizer {
		// spec: { areaKind (the rock's theme, CarvePalettes), regionKind (RegionShapes), seed, story (optional) }.
		constructor(spec) {
			this.row = RegionShapes[spec.regionKind];
			if( !this.row ) throw new Error( 'RegionOrganizer: no region of kind '+spec.regionKind+' (RegionShapes: '+Object.keys( RegionShapes ).join(', ')+')' );
			if( !CarvePalettes[spec.areaKind] ) throw new Error( 'RegionOrganizer: no theme '+spec.areaKind+' (CarvePalettes, js/carve.js)' );
			if( !Number.isInteger( spec.seed ) ) throw new Error( 'RegionOrganizer: seed '+spec.seed+' is not a whole number' );
			Object.assign( this, { spec: spec, seed: spec.seed, plan: spec.areaKind, laid: false } );
		}
		rng(...parts) { let r = new Random.PseudoGenerator(); r.seed( mixSeed( this.seed, 'region', this.spec.regionKind, ...parts ) ); return r; }
		// Its spec as Areas makes areas (js/areas.js): what its town's gate back names.
		areaSpec() {
			let s = { kind: 'region', plan: this.plan, regionKind: this.spec.regionKind, seed: this.seed, depth: this.spec.depth };
			if( this.spec.story !== undefined ) s.story = this.spec.story;	// genuinely optional: no card sent the player here
			return s;
		}
		organize(comp) {
			let t0 = Date.now();
			this.misses = [];
			for( let k=0 ; k<Attempts && !this.laid ; ++k ) {
				try { this.lay(k); this.laid = true; }
				catch( e ) { if( !(e instanceof LayoutMiss) ) throw e; this.misses.push( e.message ); }
			}
			if( !this.laid ) throw new Error( 'Region '+this.spec.regionKind+' seed '+this.seed+': no layout in '+Attempts+' tries; the last: '+this.misses.slice(-3).join('; ') );
			this.build();
			this.ready();
			this.ms = Date.now() - t0;
			comp.carving = this.carving;
			comp.walk = 'check';
			comp.brokenTitle = 'Region '+this.spec.regionKind+' seed '+this.seed+' is broken';
			this.record( comp );
		}

		// ---------- the plan ----------

		lay(k) {
			let row = this.row, r = this.rng( 'lay', k ), o = row.wrap;
			let W = this.W = roll( r, row.size.w ), D = this.D = roll( r, row.size.d ), n = W*D;
			let cav = this.cavern = new Cavern( W, D );
			let occ = new Float32Array( n ), forced = new Uint8Array( n );
			let cx = W/2, cy = D/2, ax = W/2 - o.margin, ay = D/2 - o.margin;
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) { let u = (x+0.5-cx)/ax, v = (y+0.5-cy)/ay; occ[x*D+y] = u*u + v*v < 1 ? 1 : 0; }
			cav.wrap( { occ: occ, forced: forced, blur: o.blur, threshold: o.threshold, wobble: o.wobble, noise: cav.noise( r, o.cell ),
				edgeError: (x,y) => new Error( 'RegionOrganizer: column ('+x+','+y+') forced open on the plan\'s edge, but it forces none' ) } );
			cav.close( o.close );
			let mid = Math.floor( cx )*D + Math.floor( cy );
			if( cav.rock[mid] ) throw new LayoutMiss( 'the wrap left the plan\'s middle rock' );
			cav.join( mid, () => {} );	// ground the wrap cut off from the middle: rock; it holds nothing yet
			this.rock = cav.rock;
			this.vault = cav.measure();
			this.riverLay( r );
			this.bridgesLay( r );
			this.groundLay( r );
			this.gatesLay( r );
			this.relax();
			for( let s of this.gateSpots ) if( new Set( s.pad.map( i => this.feet[i] ) ).size != 1 ) throw new LayoutMiss( 'the ground before the gate at ('+bk(s.x,s.y,0)+') isn\'t level' );
		}
		open(x,y) { return x >= 0 && y >= 0 && x < this.W && y < this.D && !this.rock[x*this.D+y]; }
		// The river: a band width wide along x, swinging about the middle, wherever there is open ground.
		riverLay(r) {
			let { W, D, rock } = this, rv = this.row.river;
			let width = this.riverWidth = roll( r, rv.width ), A = D*r.floatRange( rv.meander[0], rv.meander[1] );
			let lambda = W*r.floatRange( 0.6, 1.1 ), phase = r.floatRange( 0, 2*Math.PI ), wob = this.cavern.noise( r, 12 );
			let yc = this.riverY = new Float32Array( W );
			for( let x=0 ; x<W ; ++x ) yc[x] = D/2 + A*Math.sin( 2*Math.PI*x/lambda + phase ) + 2*wob( x, 0 );
			let river = this.river = new Uint8Array( W*D ), xs = [];
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) if( !rock[x*D+y] && Math.abs( y+0.5-yc[x] ) <= width/2 ) { river[x*D+y] = 1; xs.push(x); }
			if( !xs.length ) throw new LayoutMiss( 'the river found no open ground' );
			this.riverX = [ Math.min( ...xs ), Math.max( ...xs ) ];
			for( let x=this.riverX[0] ; x<=this.riverX[1] ; ++x ) {
				let has = false;
				for( let y=0 ; y<D && !has ; ++y ) has = river[x*D+y] == 1;
				if( !has ) throw new LayoutMiss( 'the river is broken at x '+x+' (rock across its line)' );
			}
		}
		// The bridges: decks over the river, 3 wide, spread along it, each with open ground at both ends.
		bridgesLay(r) {
			let { D, river } = this, nb = roll( r, this.row.river.bridges ), [x0,x1] = this.riverX;
			let deck = this.deck = new Uint8Array( this.W*D );
			this.bridges = [];
			let span = (x) => {	// the river's columns at x, if one run with open ground at both its ends
				let ys = [];
				for( let y=0 ; y<D ; ++y ) if( river[x*D+y] ) ys.push(y);
				if( !ys.length || ys[ys.length-1] - ys[0] + 1 != ys.length ) return null;
				let a = ys[0]-1, b = ys[ys.length-1]+1;
				return this.open(x,a) && this.open(x,b) && !river[x*D+a] && !river[x*D+b] ? [ ys[0], ys[ys.length-1] ] : null;
			};
			for( let k=0 ; k<nb ; ++k ) {
				let target = Math.round( x0 + (k+1)*(x1-x0)/(nb+1) ), found = null;
				for( let s of [ 0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5 ] ) {
					let bx = target + s;
					if( this.bridges.some( b => Math.abs( b.x - bx ) < 8 ) ) continue;
					let spans = [ bx-1, bx, bx+1 ].map( span );
					if( spans.every( Boolean ) ) { found = { x: bx, spans: spans }; break; }
				}
				if( !found ) throw new LayoutMiss( 'no place for bridge '+k+' near x '+target );
				found.spans.forEach( ([a,b],j) => { for( let y=a ; y<=b ; ++y ) deck[ (found.x-1+j)*D+y ] = 1; } );
				let [a,b] = found.spans[1];
				this.bridges.push( { x: found.x, ends: [ a-1, b+1 ], mid: [ found.x, Math.round( (a+b)/2 ), 2 ] } );
			}
		}
		// The ground's feet: the river 0, its decks 2, the banks rising from 1 toward the wall, then relaxed.
		groundLay(r) {
			let { W, D, rock, river, deck } = this, gr = this.row.ground, n = W*D;
			let dist = this.riverDist = new Int16Array( n ).fill( -1 ), queue = [];
			for( let i=0 ; i<n ; ++i ) if( river[i] ) { dist[i] = 0; queue.push(i); }
			for( let k=0 ; k<queue.length ; ++k ) for( let j of Cavern.near4( queue[k], W, D ) ) if( !rock[j] && dist[j] < 0 ) { dist[j] = dist[queue[k]] + 1; queue.push(j); }
			let noise = this.cavern.noise( r, gr.cell ), spread = D*gr.spread;
			let feet = this.feet = new Int16Array( n );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( rock[i] ) continue;
				if( dist[i] < 0 ) throw new Error( 'RegionOrganizer: open column ('+x+','+y+') not joined to the river (Cavern.join keeps all the open ground one)' );
				if( deck[i] ) { feet[i] = 2; continue; }
				if( river[i] ) { feet[i] = 0; continue; }
				let s = Math.min( 1, dist[i]/spread ); s = s*s*(3-2*s);
				feet[i] = 1 + Math.round( gr.valley*s + gr.relief*( noise(x,y) + 1 )/2 );
			}
			this.relax();
		}
		// Each bank column at most a block over each open neighbour: lowered till none is higher, the river
		// and its decks as they are; so the ground rises and falls a block at a time at most.
		relax() {
			let { W, D, rock, river, deck, feet } = this, n = W*D, changed = true;
			while( changed ) {
				changed = false;
				for( let i=0 ; i<n ; ++i ) {
					if( rock[i] || river[i] ) continue;
					for( let j of Cavern.near4( i, W, D ) ) if( !rock[j] && feet[j]+1 < feet[i] ) { feet[i] = feet[j]+1; changed = true; }
				}
			}
			for( let i=0 ; i<n ; ++i ) if( deck[i] && feet[i] != 2 ) throw new Error( 'RegionOrganizer: a deck\'s feet moved to '+feet[i] );
		}
		// The gates: wall columns clear of the river with rock behind for a mouth (Gates.fits), the ground
		// before each (3 across, 2 out) open and level; spread spacing apart; one to a town, the rest to kinds
		// drawn from letsOnto.
		gatesLay(r) {
			let { W, D, rock, river, deck, feet } = this, gt = this.row.gates;
			let rockAt = (u,v) => u > -Band && v > -Band && u < W+Band-1 && v < D+Band-1 && ( u < 0 || v < 0 || u >= W || v >= D || rock[u*D+v] == 1 );
			let ground = (u,v) => this.open(u,v) && !river[u*D+v] && !deck[u*D+v];
			let cands = [];
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( !ground(x,y) || this.vault[i] != 1 || this.riverDist[i] < gt.clear ) continue;
				for( let c of Compass ) {
					if( !Gates.fits( x, y, c.x, c.y, rockAt ) ) continue;
					let px = -c.y, py = c.x, pad = [];
					for( let back=0 ; back<=1 ; ++back ) for( let s=-1 ; s<=1 ; ++s ) pad.push( [ x - c.x*back + px*s, y - c.y*back + py*s ] );
					if( pad.every( ([u,v]) => ground(u,v) ) ) cands.push( { x: x, y: y, c: c, pad: pad.map( ([u,v]) => u*D+v ) } );
				}
			}
			shuffle( r, cands );
			let count = roll( r, gt.count ), picked = [];
			for( let s of cands ) {
				if( picked.every( p => Math.hypot( p.x - s.x, p.y - s.y ) >= gt.spacing ) ) picked.push( s );
				if( picked.length == count ) break;
			}
			if( picked.length < gt.count[0] ) throw new LayoutMiss( 'only '+picked.length+' places for gates, '+gt.spacing+' apart, of '+gt.count[0]+' at least' );
			let kinds = [ 'town' ].concat( shuffle( r, gt.letsOnto.filter( k => k != 'town' ) ) );
			picked.forEach( (s,k) => {
				s.kind = kinds[k];
				let low = Math.min( ...s.pad.map( i => feet[i] ) );
				for( let i of s.pad ) feet[i] = low;
			} );
			this.gateSpots = picked;
		}

		// ---------- the blocks ----------

		build() {
			let { W, D, rock, river, deck, feet } = this, rf = this.row.roof, r = this.rng( 'roof' ), n = W*D;
			let high = 0;
			for( let i=0 ; i<n ; ++i ) if( !rock[i] ) high = Math.max( high, feet[i] );
			let spring = high + roll( r, rf.spring ), rise = roll( r, rf.rise );
			let ceil = this.ceil = this.cavern.dome( { vault: this.vault, spring: spring, rise: rise, amp: rf.amp, noise: this.cavern.noise( r, rf.cell ),
				tooSmall: new Error( 'Region seed '+this.seed+': its hollow is never more than a block from its wall' ) } );
			let Top = this.Top = Math.max( ...ceil );
			Object.assign( this, { roofSpring: spring, roofRise: rise } );
			let c = this.carving = Object.create( Carving.prototype );
			let g = c.grid = new BlockGrid( -Band, -Band, -3, W+2*Band, D+2*Band, Top+5 );
			c.frames = new Uint8Array( g.mat.length );	// no doorway's lip framed the blu's way (Carving.hallDoorways): the kit's steps read it
			c.palette = CarvePalettes[this.plan];
			c.story = { seed: this.seed, plan: { name: this.plan, dilapidated: false }, rng: (...parts) => this.rng( 'story', ...parts ) };
			c.layout = { plan_: { rooms: this.plan }, rooms: {}, halls: {} };
			let base = c.resolve( { place: 'room', natural: true } );
			c.looks = [ base, Gates.mouthLook( base ) ];
			let current = this.row.river.current, yc = this.riverY;
			let set = (x,y,z,mat) => { let j = g.index(x,y,z); g.mat[j] = mat; g.look[j] = 0; return j; };
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( rock[i] ) continue;
				if( ceil[i] < feet[i]+4 ) throw new Error( 'Region seed '+this.seed+': the roof over ('+bk(x,y,feet[i])+') is at '+ceil[i]+', under 4 blocks of headroom' );
				if( river[i] ) {
					let way = flowAlong( 1, ( yc[ Math.min( W-1, x+1 ) ] - yc[ Math.max( 0, x-1 ) ] )/2, current );
					for( let z=-1 ; z<=0 ; ++z ) g.flow[ set( x, y, z, Mat.WATER ) ] = way;
					if( deck[i] ) set( x, y, 1, Mat.BRIDGE );
				}
				else if( Cavern.near4( i, W, D ).some( j => !rock[j] && !river[j] && feet[j] < feet[i] ) ) set( x, y, feet[i]-1, Mat.STEP );	// a rise: a lone step, the half steps' (Carving.halfSteps)
				for( let z=( river[i] ? ( deck[i] ? 2 : 1 ) : feet[i] ) ; z<ceil[i] ; ++z ) set( x, y, z, Mat.OPEN );
			}
			// The gates, each in its mouth (Gates.mouth), a standing bowl lit at either side of the ground before it.
			this.gates = this.gateSpots.map( (s,k) => {
				let f = feet[s.x*D+s.y], at = Gates.mouth( g, s.x, s.y, f, s.c.x, s.c.y, 1 ), px = -s.c.y, py = s.c.x;
				for( let side of [ -2, 2 ] ) {
					let u = s.x + px*side, v = s.y + py*side;
					if( !this.open(u,v) || river[u*D+v] || deck[u*D+v] || g.get( u, v, feet[u*D+v] ) != Mat.OPEN || g.get( u, v, feet[u*D+v]+1 ) != Mat.OPEN ) continue;	// no ground there: that side unlit
					set( u, v, feet[u*D+v], Mat.BOWL ); set( u, v, feet[u*D+v]+1, Mat.BOWL_FLAME );
				}
				let id = 'mouth '+k, town = s.kind == 'town';
				let to = town ? { kind: 'town', plan: this.plan, region: { spec: this.areaSpec(), gate: id } } : { kind: 'dungeon', plan: s.kind };
				let what = town ? 'the town' : StoryPlans[s.kind].called;
				return Object.assign( { id: id, plan: to.plan, what: what, to: to }, at, { spot: s } );
			} );
			// The glow: the theme's candles in clusters on the ground, clear of the river and the gates.
			let gl = this.row.glow, rg = this.rng( 'glow' ), ground = [];
			for( let i=0 ; i<n ; ++i ) if( !rock[i] && !river[i] && !deck[i] && this.riverDist[i] >= 2 ) ground.push(i);
			let clusters = Math.round( ground.length/1000*gl.clusters );
			this.candles = 0;
			for( let k=0 ; k<clusters ; ++k ) {
				let i = ground[ rg.intRange( 0, ground.length ) ], cx = Math.floor( i/D ), cy = i % D;
				if( this.gates.some( gt => Math.hypot( gt.front[0]-cx, gt.front[1]-cy ) < 6 ) ) continue;	// none before a gate: that cluster not grown
				for( let m=roll( rg, gl.size ) ; m>0 ; --m ) {
					let u = cx + rg.intRange( -2, 3 ), v = cy + rg.intRange( -2, 3 );
					if( !this.open(u,v) || river[u*D+v] || deck[u*D+v] || g.get( u, v, feet[u*D+v] ) != Mat.OPEN ) continue;	// off the ground, or taken: one fewer
					set( u, v, feet[u*D+v], Mat.CANDLE );
					this.candles += 1;
				}
			}
			// The overview cuts each column's space away from 4 over its lowest open block.
			for( let x=g.x0 ; x<g.x0+g.sx ; ++x ) for( let y=g.y0 ; y<g.y0+g.sy ; ++y ) {
				let low = null;
				for( let z=g.z0 ; z<g.z0+g.sz ; ++z ) {
					let j = g.index(x,y,z);
					if( !CarveParts.isOpen( g.mat[j] ) ) continue;
					if( low === null ) low = z;
					g.cut[j] = low+4; g.floor[j] = low;
				}
			}
		}

		// The carving's fields the Finish and the game read, as the town's and the Massive's: the arrival
		// before the town's gate, facing out of it; the walk check's places (each gate's teleporter, each
		// bridge, the far end of each bank); what a town or dungeon has that a region hasn't yet, none.
		ready() {
			let c = this.carving, { D, feet } = this;
			let home = this.gates.find( gt => gt.to.kind == 'town' );
			let s = home.spot, f = feet[s.x*D+s.y];
			let spawn = [ s.x, s.y, f ];
			for( let gt of this.gates ) c.layout.rooms['gate '+gt.id] = { beat: { role: 'gate', difficulty: 'blue teleporter to '+gt.what }, z0: 0, dress: { entities: [], loot: [], props: [] }, standAt: gt.front };
			this.bridges.forEach( (b,k) => { c.layout.rooms['bridge '+k] = { beat: { role: 'bridge', difficulty: 'over the river' }, z0: 0, dress: { entities: [], loot: [], props: [] }, standAt: b.mid }; } );
			let far = this.banks().map( bank => {
				let best = null, bestD = -1;
				for( let i of bank.cols ) { let x = Math.floor( i/D ), y = i % D, d = Math.hypot( x-s.x, y-s.y ); if( d > bestD ) { bestD = d; best = [ x, y, feet[i] ]; } }
				return { at: best, what: 'the far end of the '+bank.id };
			} );
			Object.assign( c, {
				spawn: spawn, spawnYaw: Math.atan2( -s.c.x, -s.c.y ),
				waypoints: [ { at: spawn, what: 'the arrival, before the gate to the town' } ]
					.concat( this.gates.map( gt => ({ at: gt.at, what: 'the gate to '+gt.what+'\'s blue teleporter' }) ), this.bridges.map( (b,k) => ({ at: b.mid, what: 'bridge '+k }) ), far ),
				niches: [], fleshIn: {}, columns: {}, chasms: [], doors: [], barred: [], pull: null, river: null, rift: null,
				lights: [0,0,0,0,0], lightsOut: 0, unlit: [], trapSites: [],
				gates: this.gates, region: this, problems: null,
			} );
			c.standIn = (room) => room.standAt;
			c.keyItems = () => [];
			c.markers = () => [];
			c.levels = () => [ 0, 0 ];
			c.whose = (x,y,z) => { let [u,v] = [ x, y ]; return this.open(u,v) ? 'in '+this.row.called : 'in the rock round '+this.row.called; };
			c.text = () => this.text();
		}
		// Its two banks: each open column but the river's on the side of the river's line it's on (the decks the river's).
		banks() {
			let { W, D, rock, river } = this, out = [ { id: 'left bank', cols: [] }, { id: 'right bank', cols: [] } ];
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) { let i = x*D+y; if( !rock[i] && !river[i] ) out[ y+0.5 > this.riverY[x] ? 0 : 1 ].cols.push(i); }
			return out;
		}

		// ---------- the records ----------

		record(comp) {
			let { W, D, Top, feet } = this;
			let style = 'human';	// no one built it: the styles of those who dwell round it come with Community's peoples (js/community.js)
			comp.volume( { id: 'cavern', kind: 'cavern', box: [ 0, 0, -2, W, D, Top ], parent: null, literal: false, wallLights: 'hang', beyond: 'rock',
				cuts: { chasm: null, river: null, why: 'a region\'s river is its own shape (RegionShapes.river), its ground a valley no cut crosses yet' },
				// Its own: its rock's look (0; a gate's mouth is 1: Gates.mouthLook). All wild: a valley no one tends.
				sites: Cavern.groundSites( () => this.carving.grid, [ 0, 0, -2, W, D, Top ], (x,y,z) => { let g = this.carving.grid; return g.has(x,y,z) && g.look[ g.index(x,y,z) ] == 0; }, 1 ) } );
			let boxOf = (cols,z0) => { let xs = cols.map( i => Math.floor( i/D ) ), ys = cols.map( i => i % D ); return [ Math.min( ...xs ), Math.min( ...ys ), z0, Math.max( ...xs )+1, Math.max( ...ys )+1, Top ]; };
			let banks = this.banks(), bankOf = (x,y) => banks.find( b => b.cols.includes( x*D+y ) );
			for( let b of banks ) comp.space( { builders: style, dwellers: style, id: b.id, volume: 'cavern', envelope: 'open', deploys: 'floor', purpose: 'valley floor',
				role: b.cols.includes( this.carving.spawn[0]*D + this.carving.spawn[1] ) ? 'hub' : null, box: boxOf( b.cols, Math.min( ...b.cols.map( i => feet[i] ) ) ), piece: null, source: b } );
			let rc = [];
			for( let i=0 ; i<W*D ; ++i ) if( this.river[i] ) rc.push(i);
			comp.space( { builders: style, dwellers: style, id: 'the river', volume: 'cavern', envelope: 'open', deploys: 'floor', purpose: 'river', role: null, box: boxOf( rc, -1 ), piece: null, source: { width: this.riverWidth } } );
			this.bridges.forEach( (b,k) => comp.connector( { id: 'bridge '+k, kind: 'bridge', joins: [ 'left bank', 'right bank' ], envelope: 'open', lock: null, piece: null, source: b } ) );
			for( let gt of this.gates ) {
				let s = gt.spot, px = Math.abs( s.c.y ), py = Math.abs( s.c.x ), [fx,fy] = gt.front, [ax,ay,az] = gt.at;
				comp.space( { builders: style, dwellers: style, id: gt.id, volume: 'cavern', envelope: 'carved', deploys: 'rock', purpose: 'gate mouth', role: null,
					box: [ Math.min( fx-px, ax ), Math.min( fy-py, ay ), az, Math.max( fx+px, ax )+1, Math.max( fy+py, ay )+1, az+3 ], piece: null, source: gt } );
				comp.connector( { id: gt.id+'\'s opening', kind: 'passage', joins: [ bankOf( s.x, s.y ).id, gt.id ], envelope: null, lock: null, piece: null, source: s } );
				comp.connector( { id: 'gate '+gt.id, kind: 'teleporter', joins: [ gt.id, 'area:'+gt.to.kind+' '+gt.to.plan ], envelope: null, lock: null, piece: null, source: gt } );
			}
		}

		text() {
			let { W, D } = this;
			return [
				this.row.called+' ('+this.spec.regionKind+'), seed '+this.seed+', in '+this.plan+'\'s rock: '+W+'×'+D+', laid in '+( this.misses.length+1 )+' tr'+( this.misses.length ? 'ies' : 'y' )+( this.misses.length ? ' (missed: '+this.misses.join('; ')+')' : '' )+', '+this.ms+' ms',
				'  the roof: '+this.roofSpring+' at the wall, '+this.Top+' at the most (rising '+this.roofRise+')',
				'  the river: '+this.riverWidth+' wide, x '+this.riverX.join('..')+', '+this.bridges.length+' bridges (x '+this.bridges.map( b => b.x ).join(', ')+')',
				'  gates: '+this.gates.map( gt => gt.what+' ('+gt.at.slice( 0, 2 )+')' ).join(', '),
				'  '+this.candles+' candles of the theme\'s glowing in clusters',
				'  '+( this.carving.problems ? this.carving.problems : 'checked: walking from the arrival reaches every gate, every bridge\'s deck and both banks\' far ends' ),
			].join('\n');
		}
	}

	// The Finish's kit steps a region skips, and why (design.md, Kits, k2).
	RegionOrganizer.prototype.skips = {
		locks:			'a region has no story, so no locks',
		'way home':		'a region is a hub: its gates lead out, and each area off it leads back',
		'way to town':	'its gates lead to its town and dungeons',
		spawn:			'one arrives before its town\'s gate (the organizer\'s arrival), or before the gate one comes back through',
		'light spacing':	'not yet: its lights are laid by its own rules (js/organizeRegion.js), with no theme\'s lighting (js/room.js, RoomThemes) to space them by; the lighting pass is the dungeons\' rooms\' and halls\' (Ken, 16 Dec 2026, notes n12–n15)',
		doors:			'its gates\' mouths stay open',
		niches:			'no burial niches in open ground',
		traps:			'not yet: its ground offers the kit no sites',
		oil:			'not yet (K4): its ground offers the kit no sites; it stands its own bowls at its gates',
		decor:			'not yet (K4): its ground offers the kit no sites',
		classical:		'not yet (K4): its ground offers the kit no sites',
	};
	// Each row checked once, as loaded.
	for( let name in RegionShapes ) {
		let row = RegionShapes[name], why = (s) => new Error( 'RegionShapes.'+name+': '+s+' (js/organizeRegion.js)' );
		for( let f of [ 'called', 'theme', 'size', 'wrap', 'ground', 'roof', 'river', 'gates', 'glow' ] ) if( row[f] === undefined ) throw why( 'no '+f );
		if( !CarvePalettes[row.theme] ) throw why( 'theme '+row.theme+' is no CarvePalettes theme (js/carve.js)' );
		let lo = row.gates.letsOnto;
		if( !lo.includes( 'town' ) ) throw why( 'its gates let onto no town; one leads to a town, where one arrives (RegionOrganizer.ready)' );
		for( let k of lo ) if( k != 'town' && !StoryPlans[k] ) throw why( 'its gates let onto '+k+', no town or StoryPlans theme (js/story.js)' );
		if( row.gates.count[1] > lo.length ) throw why( 'up to '+row.gates.count[1]+' gates, but only '+lo.length+' kinds to let onto (one each)' );
	}
	// Community's kinds of region (js/community.js, RegionKinds): each built one a row here, and each row one built.
	for( let k in Community.RegionKinds ) if( Community.RegionKinds[k].built != !!RegionShapes[k] ) throw new Error( 'Community.RegionKinds.'+k+' says built '+Community.RegionKinds[k].built+', but RegionShapes '+( RegionShapes[k] ? 'has' : 'has no' )+' row for it (js/organizeRegion.js)' );
	for( let k in RegionShapes ) if( !Community.RegionKinds[k] ) throw new Error( 'RegionShapes.'+k+': none of community\'s kinds of region (js/community.js, RegionKinds; canon.js, Canon.regionKinds)' );
	Organizers.region = RegionOrganizer;

	return {
		RegionOrganizer: RegionOrganizer,
		RegionShapes: RegionShapes,
	};
});
