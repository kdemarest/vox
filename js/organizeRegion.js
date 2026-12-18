Module.add('organizeRegion',function() {

	// The region's organizer (design.md, "The region"; Ken, 12 Dec 2026, by Community: "a region IS a type
	// of area (a navigable map of blocks) ... it just happens to be a hub"). Its shape (Ken, 18 Dec 2026: "the
	// valley will have a trough leading from east to west ... and then there are valleys running North and South
	// off of the main Valley. and those are a little smaller and typically end in a door ... it is also permitted to
	// have humps in the middle of the valleys with a blue door in one side and the implication that they lead
	// underground"): a skeleton, all numbers of its row (RegionShapes):
	//   - the trough, along x from west to east, its floor lowest along its middle line (the spine);
	//   - side valleys (branches) off it to the north and south, by turns, each ending in a gate cut into its end wall;
	//   - humps, mounds of rock standing in the valleys, each with a gate cut into one face;
	//   - a gate at each end of the trough, to the next region along the atlas's chain (js/atlas.js).
	// The skeleton's strips are wrapped into rock (js/cavern.js: wrap, close, join), the ground's feet laid by
	// the blocks from the spine, the roof a dome over the wrap that follows the ground. Each gate is cut by the
	// gates kit (js/gates.js, Gates.mouth), a lit bowl either side before it.
	//
	// Where each gate leads is data too (GateLeads, below), drawn by the region's seed: the ends to the regions
	// either side, one side valley to a town (the home town, off the home region), the rest to dungeons, the
	// Massive and the pit. The home region has one of each (Ken: "we would want to make sure there was at least
	// one of each kind in our first generated area"). A spec's wants, optional, names leads to place first (Ken:
	// "understand what quests are in flight and do our best to at least Place doorways that will lead to their
	// matching dungeons"): community's areas off a region (Canon.areasOff) will give them; none do yet. They must
	// be the region's own, fixed with it, never the quests of the moment: a region is made again from its spec.
	// Everything after is the Finish's (js/finish.js); the kit steps it skips are in its skips.
	//
	// Each kind of region is a row of RegionShapes, by community's id for it (canon.js, Canon.regionKinds;
	// js/community.js, RegionKinds). A new kind is a row; what a row can't say, the organizer grows to say, for
	// every row. The subterranean valley is the one row so far.
	//
	// The plan is x 0..W-1, y 0..D-1, a column's index x*D+y, as the cavern's; north is +y. Feet are the first
	// open block over a column's ground, rising and falling a block at a time at most, but at a hump's sides.

	let { Mat, bk, Compass } = CarveParts;
	class LayoutMiss extends Error {}
	let Attempts = 8;
	let Band = 4;	// blocks of rock round the plan: a mouth cut into the wall at the plan's edge (Gates.fits: 3 deep)
	let Headroom = 4;	// blocks of open air over any feet at least
	let roll = (r,[a,b]) => r.intRange( a, b+1 );	// a whole number a..b (intRange's top is excluded)
	let shuffle = (r,list) => { for( let i=list.length-1 ; i>0 ; --i ) { let j = r.intRange( 0, i+1 ); [ list[i], list[j] ] = [ list[j], list[i] ]; } return list; };
	let compassOf = (dx,dy) => { let c = Compass.find( c => c.x == dx && c.y == dy ); if( !c ) throw new Error( 'RegionOrganizer: ('+dx+','+dy+') is no Compass step' ); return c; };

	// The kinds of region, by community's id (Canon.regionKinds). Each row:
	//   called    what a notice and an area's name call it
	//   theme     the rock's palette (CarvePalettes) when its spec names none (Community.specOf)
	//   trough    long, wide: its length along x and its width, ranges of blocks; meander, how far its spine swings
	//             either way (a range); wobble, how far its sides wander from the spine's width
	//   branches  n of them (a range), each long blocks from the trough's side to its end and wide; ends, blocks of the
	//             trough at either end with none; jitter, blocks either way each is moved from evenly spread; lean,
	//             its x moved per block of y at most (a share); wobble, as the trough's
	//   humps     n of them (a range), each wide along its gate's face and deep back from it, high blocks over the
	//             ground at most; clear, blocks of open ground round one at least; apart, blocks from another's
	//             and from a gate at least
	//   wrap      the skeleton's strips blurred, wobbled and cut (Cavern.wrap: margin blocks of rock round the plan
	//             at least, blur, threshold, wobble times a noise of cell blocks) and closed (Cavern.close)
	//   ground    feet over the lowest: up to valley more by spread blocks from the nearest spine (eased); a branch's
	//             ground rising rise a block along it, up to risesTo more; relief more by a noise of cell blocks
	//   roof      the dome (Cavern.dome): spring blocks over the ground at the wall, rise more at the trough's crown,
	//             amp of noise of cell blocks; following the ground under it, averaged follow blocks round
	//   glow      clusters of the theme's candles (a cave's glowing mushrooms) per 1000 columns of ground, size candles each
	let RegionShapes = {
		subterraneanValley: {
			called: 'the valley', theme: 'cave',
			trough: { long: [120,160], wide: [16,22], meander: [2,4], wobble: 2 },
			branches: { n: [5,7], long: [25,45], wide: [8,12], ends: 12, jitter: 3, lean: 0.25, wobble: 1 },
			humps: { n: [1,3], wide: [7,9], deep: [6,8], high: [5,6], clear: 3, apart: 12 },
			wrap: { margin: 6, blur: 2, threshold: 0.5, wobble: 0.3, cell: 8, close: 2 },
			ground: { valley: 3, spread: 8, rise: 0.12, risesTo: 4, relief: 2, cell: 9 },
			roof: { spring: [7,9], rise: [6,10], amp: 2, cell: 8, follow: 3 },
			glow: { clusters: 5, size: [3,6] },
		},
	};

	// A region's gate places: the trough's two ends, the end of each branch, the face of each hump.
	let Places = [ 'west end', 'east end', 'branch', 'hump' ];
	// What a region's gates lead to (Ken, 18 Dec 2026: "the East and west side be another blue teleporter to another
	// Valley, and then to the South and North you typically find one door to a town ... other side valleys also have
	// blue doors to dungeons, and there are humps leading to dungeons"). Each row, by its id, which names its gate (a
	// second one's id is its row's and 2, and so on: js/areas.js, gateSeed):
	//   to       the area: kind (js/areas.js, AreaKinds); plans, the themes it is drawn from, or 'own', the region's
	//            rock; layout, genuinely optional, a dungeon laid out otherwise than its plan's ('pit': js/pit.js);
	//            step, a region's place along the atlas's chain from this one's (js/atlas.js)
	//   called   what its notice names it, or null: its plan's (StoryPlans, called)
	//   places   the places (Places) it may stand at
	//   least, most   how many gates to it a region has
	//   first    the home region (js/atlas.js, the one the home town opens off) has one at least
	//   chained  only a region on the atlas's chain has it: its ends lead along the chain; a region off it (community's
	//            places, a Test Box's) has no gates at its ends
	//   back     a region's: the id of the gate one arrives before in the region it leads to, the one leading back
	//   home     the home region's leads to the atlas's home town (js/atlas.js, Atlas.home)
	let Blu = [ 'crypt', 'sewer', 'cistern', 'cave', 'deephall' ];	// the themes the blu lays out (LayoutPlans): the pit's, and the Massive's
	let GateLeads = {
		west:		{ to: { kind: 'region', step: -1 }, called: 'the valley to the west', places: [ 'west end' ], least: 1, most: 1, chained: true, back: 'east' },
		east:		{ to: { kind: 'region', step: 1 }, called: 'the valley to the east', places: [ 'east end' ], least: 1, most: 1, chained: true, back: 'west' },
		town:		{ to: { kind: 'town', plans: 'own' }, called: 'the town', places: [ 'branch' ], least: 1, most: 1, home: true },
		crypt:		{ to: { kind: 'dungeon', plans: [ 'crypt' ] }, called: null, places: [ 'branch', 'hump' ], least: 0, most: 2, first: true },
		sewer:		{ to: { kind: 'dungeon', plans: [ 'sewer' ] }, called: null, places: [ 'branch', 'hump' ], least: 0, most: 2, first: true },
		cistern:	{ to: { kind: 'dungeon', plans: [ 'cistern' ] }, called: null, places: [ 'branch', 'hump' ], least: 0, most: 2, first: true },
		cave:		{ to: { kind: 'dungeon', plans: [ 'cave' ] }, called: null, places: [ 'branch', 'hump' ], least: 0, most: 2, first: true },
		deephall:	{ to: { kind: 'dungeon', plans: [ 'deephall' ] }, called: null, places: [ 'branch', 'hump' ], least: 0, most: 2, first: true },
		mines:		{ to: { kind: 'dungeon', plans: [ 'mines' ] }, called: null, places: [ 'branch', 'hump' ], least: 0, most: 2, first: true },
		massive:	{ to: { kind: 'massive', plans: Blu }, called: 'the Massive', places: [ 'branch' ], least: 0, most: 1, first: true },
		pit:		{ to: { kind: 'dungeon', plans: Blu, layout: 'pit' }, called: 'the pit', places: [ 'hump', 'branch' ], least: 0, most: 1, first: true },
	};

	class RegionOrganizer {
		// spec: { areaKind (the rock's theme, CarvePalettes), regionKind (RegionShapes), seed, depth; chain, its place
		// along the atlas's chain (js/atlas.js), genuinely optional: a region off the chain has none; wants, genuinely
		// optional, GateLeads ids to place first; story, optional }.
		constructor(spec) {
			this.row = RegionShapes[spec.regionKind];
			if( !this.row ) throw new Error( 'RegionOrganizer: no region of kind '+spec.regionKind+' (RegionShapes: '+Object.keys( RegionShapes ).join(', ')+')' );
			if( !CarvePalettes[spec.areaKind] ) throw new Error( 'RegionOrganizer: no theme '+spec.areaKind+' (CarvePalettes, js/carve.js)' );
			if( !Number.isInteger( spec.seed ) ) throw new Error( 'RegionOrganizer: seed '+spec.seed+' is not a whole number' );
			if( spec.chain !== undefined && !Number.isInteger( spec.chain ) ) throw new Error( 'RegionOrganizer: its place along the chain is '+spec.chain+', not a whole number (js/atlas.js)' );
			let wants = spec.wants === undefined ? [] : spec.wants;	// genuinely optional: nothing yet asks for a region's gates
			for( let w of wants ) if( !GateLeads[w] ) throw new Error( 'RegionOrganizer: it wants a gate to '+w+', none of GateLeads ('+Object.keys( GateLeads ).join(', ')+')' );
			let chained = spec.chain !== undefined;
			Object.assign( this, { spec: spec, seed: spec.seed, plan: spec.areaKind, laid: false, wants: wants, chained: chained, home: chained && spec.chain == Atlas.homeChain } );
		}
		rng(...parts) { let r = new Random.PseudoGenerator(); r.seed( mixSeed( this.seed, 'region', this.spec.regionKind, ...parts ) ); return r; }
		// Its spec as Areas makes areas (js/areas.js): what the gates back to it name.
		areaSpec() {
			let s = { kind: 'region', plan: this.plan, regionKind: this.spec.regionKind, seed: this.seed, depth: this.spec.depth };
			if( this.chained ) s.chain = this.spec.chain;
			if( this.spec.story !== undefined ) s.story = this.spec.story;	// genuinely optional: no card sent the player here
			return s;
		}
		// The leads it must have gates to: each row's least, and in the home region each first row's one.
		musts() {
			let out = [];
			for( let id in GateLeads ) {
				let l = GateLeads[id];
				if( l.chained && !this.chained ) continue;
				for( let n=Math.max( l.least, l.first && this.home ? 1 : 0 ) ; n>0 ; --n ) out.push( id );
			}
			return out;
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
			let row = this.row, r = this.rng( 'lay', k ), tr = row.trough, br = row.branches, hu = row.humps, M = row.wrap.margin;
			// How many branches and humps: enough for the gates it must have off the trough.
			let need = this.musts().filter( id => GateLeads[id].places.some( p => p == 'branch' || p == 'hump' ) ).length;
			let nb = roll( r, br.n ), nh = roll( r, hu.n );
			while( nb + nh < need ) {
				if( nh < hu.n[1] ) nh += 1;
				else if( nb < br.n[1] ) nb += 1;
				else throw new Error( 'RegionShapes.'+this.spec.regionKind+': '+need+' gates must stand off its trough, but it has '+( br.n[1]+hu.n[1] )+' places at most (branches.n and humps.n)' );
			}
			// The skeleton: the trough, and the branches off it.
			let L = roll( r, tr.long ), T = this.T = roll( r, tr.wide );
			let lens = []; for( let b=0 ; b<nb ; ++b ) lens.push( roll( r, br.long ) );
			let W = this.W = L + 2*M, D = this.D = 2*( Math.ceil( T/2 ) + tr.meander[1] + tr.wobble + Math.max( ...lens ) + 1 + M ), n = W*D;
			let cav = this.cavern = new Cavern( W, D );
			let x0 = M, x1 = M+L-1, A = r.floatRange( tr.meander[0], tr.meander[1] ), lambda = L*r.floatRange( 0.8, 1.4 ), phase = r.floatRange( 0, 2*Math.PI );
			let side = cav.noise( r, 10 ), bwob = cav.noise( r, 6 );
			let yc = this.spineY = new Float32Array( W ), hw = new Float32Array( W );
			for( let x=0 ; x<W ; ++x ) { yc[x] = D/2 + A*Math.sin( 2*Math.PI*x/lambda + phase ); hw[x] = T/2 + tr.wobble*side( x, 0 ); }
			let s0 = r.randomFloat < 0.5 ? 1 : -1, span = x1 - x0 - 2*br.ends;
			this.branches = lens.map( (len,b) => {
				let bx = Math.round( x0 + br.ends + (b+0.5)*span/nb ) + r.intRange( -br.jitter, br.jitter+1 ), s = b % 2 ? -s0 : s0;
				let reach = T/2 + len, lean = r.floatRange( -br.lean, br.lean );
				let tx = Math.max( x0+4, Math.min( x1-4, Math.round( bx + lean*reach ) ) ), ty = Math.round( yc[bx] + s*reach );
				return { id: 'side valley '+b, k: b, base: [ bx, yc[bx] ], tip: [ tx, ty ], s: s, half: roll( r, br.wide )/2, len: len };
			} );
			// The columns of the skeleton: the trough's strip and each branch's, flat at their ends.
			let occ = new Float32Array( n ), forced = new Uint8Array( n );
			let inBranch = (b,x,y) => {
				let [ax,ay] = b.base, [ux,uy] = [ b.tip[0]-ax, b.tip[1]-ay ], ll = ux*ux + uy*uy;
				let t = ( (x-ax)*ux + (y-ay)*uy )/ll;
				if( t < 0 || t > 1 ) return false;
				let px = ax + t*ux - x, py = ay + t*uy - y;
				return Math.hypot( px, py ) <= b.half + br.wobble*bwob( x, y );
			};
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y, open = x >= x0 && x <= x1 && Math.abs( y+0.5-yc[x] ) <= hw[x];
				for( let b of this.branches ) open = open || inBranch( b, x+0.5, y+0.5 );
				occ[i] = open ? 1 : 0;
			}
			// Its gate places at the ends: the trough's two, each branch's; each forced: its pad (the ground before it,
			// 3 across and 2 out) open, its mouth's rock (Gates.fits) rock. And the skeleton's lines open, so it stays one.
			let places = [];
			let placeAt = (place,x,y,c,of) => {
				let px = -c.y, py = c.x, pad = [], rockCols = [];
				for( let back=0 ; back<=1 ; ++back ) for( let s=-1 ; s<=1 ; ++s ) pad.push( ( x - c.x*back + px*s )*D + ( y - c.y*back + py*s ) );
				for( let kk=1 ; kk<=Gates.MouthDepth+1 ; ++kk ) for( let s=-2 ; s<=2 ; ++s ) rockCols.push( [ x+c.x*kk+px*s, y+c.y*kk+py*s ] );
				let p = { place: place, x: x, y: y, c: c, pad: pad, of: of };
				places.push( p );
				return Object.assign( p, { rockCols: rockCols } );
			};
			placeAt( 'west end', x0, Math.floor( yc[x0] ), compassOf( -1, 0 ), 'the trough' );
			placeAt( 'east end', x1, Math.floor( yc[x1] ), compassOf( 1, 0 ), 'the trough' );
			for( let b of this.branches ) placeAt( 'branch', b.tip[0], b.tip[1], compassOf( 0, b.s ), b.id );
			let line = (ax,ay,bx,by) => { let steps = Math.ceil( Math.hypot( bx-ax, by-ay ) ), out = []; for( let s=0 ; s<=steps ; ++s ) { let t = steps ? s/steps : 0; out.push( Math.round( ax+(bx-ax)*t )*D + Math.round( ay+(by-ay)*t ) ); } return out; };
			let axes = [];
			for( let x=x0 ; x<=x1 ; ++x ) axes.push( x*D + Math.floor( yc[x] ) );
			for( let b of this.branches ) axes.push( ...line( b.base[0], b.base[1], b.tip[0], b.tip[1] ) );
			let force = () => {
				for( let i of axes ) forced[i] = 1;
				for( let p of places ) { for( let i of p.pad ) forced[i] = 1; for( let [u,v] of p.rockCols ) if( u >= 0 && v >= 0 && u < W && v < D ) forced[u*D+v] = 2; }
			};
			force();
			let o = row.wrap;
			cav.wrap( { occ: occ, forced: forced, blur: o.blur, threshold: o.threshold, wobble: o.wobble, noise: cav.noise( r, o.cell ),
				edgeError: (x,y) => new LayoutMiss( 'the skeleton reaches the plan\'s edge at ('+x+','+y+')' ) } );
			cav.close( o.close );
			for( let i=0 ; i<n ; ++i ) if( forced[i] ) cav.rock[i] = forced[i] == 2 ? 1 : 0;	// close may have filled a mouth's rock or a pad: forced again
			let mid = Math.round( (x0+x1)/2 )*D + Math.floor( yc[ Math.round( (x0+x1)/2 ) ] );
			cav.join( mid, (i) => { if( forced[i] == 1 ) throw new LayoutMiss( 'column ('+Math.floor( i/D )+','+( i % D )+') of the skeleton\'s lines or a gate\'s pad is cut off from the trough' ); } );
			this.rock = cav.rock;
			this.vault = cav.measure();
			this.groundLay( r );
			this.humpsLay( r, nh, places );
			// Each place's pad level, at its lowest; the ground relaxed round them.
			for( let p of places ) { let low = Math.min( ...p.pad.map( i => this.feet[i] ) ); for( let i of p.pad ) this.feet[i] = low; }
			this.relax();
			for( let p of places ) if( new Set( p.pad.map( i => this.feet[i] ) ).size != 1 ) throw new LayoutMiss( 'the ground before the gate at ('+bk(p.x,p.y,0)+') isn\'t level' );
			this.roofLay( k );
			this.humpsRaise( r );
			let rockAt = (u,v) => u > -Band && v > -Band && u < W+Band-1 && v < D+Band-1 && ( u < 0 || v < 0 || u >= W || v >= D || this.rock[u*D+v] == 1 );
			for( let p of places ) {
				let f = this.feet[ p.x*D+p.y ];
				let solid = (u,v) => rockAt(u,v) || this.hump[u*D+v] >= 0 && this.feet[u*D+v] >= f + Gates.MouthHigh + 1;
				if( !Gates.fits( p.x, p.y, p.c.x, p.c.y, solid ) ) throw new LayoutMiss( 'no rock for a mouth at the '+p.place+' place ('+bk(p.x,p.y,f)+')' );
			}
			this.places = places;
			this.leadsLay( k );
		}
		open(x,y) { return x >= 0 && y >= 0 && x < this.W && y < this.D && !this.rock[x*this.D+y]; }
		// The ground's feet: by the blocks from the nearest spine (the trough's, or a branch's past the trough's side),
		// a branch's rising along it; then relaxed. Each column's own space kept: the trough's, or a branch's (owner).
		groundLay(r) {
			let { W, D, rock } = this, gr = this.row.ground, n = W*D, x0 = this.row.wrap.margin, x1 = W - this.row.wrap.margin - 1;
			let dist = new Int16Array( n ).fill( -1 ), along = new Float32Array( n ), owner = this.owner = new Int16Array( n ).fill( -2 ), queue = [];
			let seed = (i,o,a) => { if( rock[i] || dist[i] >= 0 ) return; dist[i] = 0; owner[i] = o; along[i] = a; queue.push(i); };
			for( let x=x0 ; x<=x1 ; ++x ) seed( x*D + Math.floor( this.spineY[x] ), -1, 0 );
			for( let b of this.branches ) {
				let [ax,ay] = b.base, [tx,ty] = b.tip, steps = Math.ceil( Math.hypot( tx-ax, ty-ay ) );
				for( let s=0 ; s<=steps ; ++s ) {
					let x = Math.round( ax+(tx-ax)*s/steps ), y = Math.round( ay+(ty-ay)*s/steps ), out = Math.abs( y+0.5-this.spineY[x] ) - this.T/2;
					if( out > 0 ) seed( x*D+y, b.k, out );
				}
			}
			for( let q=0 ; q<queue.length ; ++q ) for( let j of Cavern.near4( queue[q], W, D ) ) if( !rock[j] && dist[j] < 0 ) { dist[j] = dist[queue[q]] + 1; owner[j] = owner[queue[q]]; along[j] = along[queue[q]]; queue.push(j); }
			let noise = this.cavern.noise( r, gr.cell ), feet = this.feet = new Int16Array( n );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( rock[i] ) continue;
				if( dist[i] < 0 ) throw new Error( 'RegionOrganizer: open column ('+x+','+y+') not joined to the spines (Cavern.join keeps all the open ground one)' );
				let s = Math.min( 1, dist[i]/gr.spread ); s = s*s*(3-2*s);
				feet[i] = 1 + Math.round( gr.valley*s + gr.relief*( noise(x,y) + 1 )/2 + Math.min( gr.risesTo, gr.rise*along[i] ) );
			}
			this.hump = new Int16Array( n ).fill( -1 );
			this.relax();
		}
		// Each column at most a block over each open neighbour: lowered till none is higher; a hump's columns as they are.
		relax() {
			let { W, D, rock, feet, hump } = this, n = W*D, changed = true;
			while( changed ) {
				changed = false;
				for( let i=0 ; i<n ; ++i ) {
					if( rock[i] || hump[i] >= 0 ) continue;
					for( let j of Cavern.near4( i, W, D ) ) if( !rock[j] && hump[j] < 0 && feet[j]+1 < feet[i] ) { feet[i] = feet[j]+1; changed = true; }
				}
			}
		}
		// The humps: each a block of ground wide along its face and deep back from it, open ground clear round it,
		// apart from the gate places and one another; its face's middle the place of its gate (raised: humpsRaise).
		humpsLay(r,nh,places) {
			let { W, D } = this, hu = this.row.humps, cols = [];
			for( let i=0 ; i<W*D ; ++i ) if( !this.rock[i] ) cols.push(i);
			shuffle( r, cols );
			this.humps = [];
			for( let i of cols ) {
				if( this.humps.length == nh ) break;
				let x = Math.floor( i/D ), y = i % D;
				if( places.concat( this.humps ).some( p => Math.hypot( p.x - x, p.y - y ) < hu.apart ) ) continue;
				let c = Compass[ r.intRange( 0, 4 ) ], px = -c.y, py = c.x, w = roll( r, hu.wide ) | 1, d = roll( r, hu.deep ), half = (w-1)/2, C = hu.clear, ok = true;
				for( let kk=1-C ; kk<=d+C && ok ; ++kk ) for( let s=-half-C ; s<=half+C && ok ; ++s ) ok = this.open( x+c.x*kk+px*s, y+c.y*kk+py*s ) && this.hump[ ( x+c.x*kk+px*s )*D + y+c.y*kk+py*s ] < 0;
				if( !ok ) continue;
				let h = { id: 'hump '+this.humps.length, x: x, y: y, c: c, w: w, d: d, high: roll( r, hu.high ), cols: [] };
				for( let kk=1 ; kk<=d ; ++kk ) for( let s=-half ; s<=half ; ++s ) {
					let j = ( x+c.x*kk+px*s )*D + y+c.y*kk+py*s;
					this.hump[j] = this.humps.length;
					// Its corners and back a block or two lower, its face's middle (the mouth's rock) at its height.
					h.cols.push( { i: j, raise: h.high - ( Math.abs(s) == half ? 1 : 0 ) - ( kk == d ? 1 : 0 ) - ( kk == 1 && Math.abs(s) == half ? 1 : 0 ) } );
				}
				this.humps.push( h );
				let p = { place: 'hump', x: x, y: y, c: c, pad: [], of: h.id, hump: h };
				for( let back=0 ; back<=1 ; ++back ) for( let s=-1 ; s<=1 ; ++s ) p.pad.push( ( x - c.x*back + px*s )*D + ( y - c.y*back + py*s ) );
				places.push( p );
			}
			if( this.humps.length < nh ) throw new LayoutMiss( 'room for '+this.humps.length+' humps of '+nh );
		}
		// Each hump raised over the highest ground under it, and its headroom checked.
		humpsRaise() {
			let { feet, ceil } = this;
			for( let h of this.humps ) {
				let base = Math.max( ...h.cols.map( q => feet[q.i] ) );
				for( let q of h.cols ) {
					feet[q.i] = base + q.raise;
					if( ceil[q.i] < feet[q.i] + Headroom ) throw new LayoutMiss( h.id+'\'s top at ('+bk( Math.floor( q.i/this.D ), q.i % this.D, feet[q.i] )+') has the roof at '+ceil[q.i] );
				}
				h.top = base + h.high;
			}
		}
		// The roof: the dome over the wrap (Cavern.dome), spring over the ground under it, averaged round.
		roofLay(k) {
			let { W, D, rock, feet } = this, rf = this.row.roof, r = this.rng( 'roof', k ), F = rf.follow;
			let spring = this.roofSpring = roll( r, rf.spring ), rise = this.roofRise = roll( r, rf.rise );
			let dome = this.cavern.dome( { vault: this.vault, spring: 0, rise: rise, amp: rf.amp, noise: this.cavern.noise( r, rf.cell ),
				tooSmall: new Error( 'Region seed '+this.seed+': its hollow is never more than a block from its wall' ) } );
			let ceil = this.ceil = new Int16Array( W*D );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( rock[i] ) continue;
				let sum = 0, m = 0;
				for( let u=x-F ; u<=x+F ; ++u ) for( let v=y-F ; v<=y+F ; ++v ) if( this.open(u,v) ) { sum += feet[u*D+v]; m += 1; }
				ceil[i] = Math.max( feet[i] + Headroom, Math.round( sum/m ) + spring + dome[i] );
			}
		}
		// Where each place's gate leads (GateLeads): first those it must have, the narrowest in places first, then those
		// it wants, as places are left; then each place left a lead drawn from those that may stand there.
		leadsLay(k) {
			let r = this.rng( 'leads', k ), free = shuffle( r, this.places.slice() ), count = {}, made = [];
			let rows = Object.keys( GateLeads ).filter( id => this.chained || !GateLeads[id].chained );
			// A gate to id at the place p, or else at the first free place it may stand at; false if none or at its most.
			let take = (id,p) => {
				let l = GateLeads[id];
				if( ( count[id] || 0 ) >= l.most ) return false;
				let at = p ? free.indexOf( p ) : free.findIndex( q => l.places.includes( q.place ) );
				if( at < 0 ) return false;
				count[id] = ( count[id] || 0 ) + 1;
				made.push( { lead: id, id: count[id] == 1 ? id : id+' '+count[id], p: free.splice( at, 1 )[0] } );
				return true;
			};
			let musts = this.musts().sort( (a,b) => GateLeads[a].places.length - GateLeads[b].places.length );
			for( let id of musts ) if( !take( id ) ) throw new LayoutMiss( 'no place left for its gate to '+id );
			this.unwanted = this.wants.filter( id => !take( id ) );	// done its best: those it had no place for, said in its text
			for( let p of free.slice() ) {
				let fits = rows.filter( id => GateLeads[id].places.includes( p.place ) && ( count[id] || 0 ) < GateLeads[id].most );
				if( fits.length ) { take( fits[ r.intRange( 0, fits.length ) ], p ); continue; }
				// A place only chained leads stand at (an end), in a region off the chain: no gate there.
				if( !this.chained && Object.keys( GateLeads ).every( id => !GateLeads[id].places.includes( p.place ) || GateLeads[id].chained ) ) continue;
				throw new Error( 'GateLeads: nothing left to lead from a '+p.place+' (each row\'s most reached): '+JSON.stringify( count ) );
			}
			this.leads = made;
		}
		// The area a lead's gate leads to (js/gates.js, a gate's to): a region's whole, from the atlas; the home town's
		// whole; else the kind and its plan, its seed fixed by this region's and the gate's (js/areas.js, gateSeed).
		toOf(lead,id) {
			let l = GateLeads[lead], t = l.to;
			if( t.kind == 'region' ) return Atlas.region( this.spec.chain + t.step );
			if( l.home && this.home ) return Atlas.home;
			let plan = t.plans == 'own' ? this.plan : t.plans[ this.rng( 'lead', id ).intRange( 0, t.plans.length ) ];
			let to = { kind: t.kind, plan: plan };
			if( t.layout !== undefined ) to.layout = t.layout;	// genuinely optional: most are laid out by their plan's organizer
			if( t.kind == 'town' ) to.region = { spec: this.areaSpec(), gate: id };	// a town opens off the region, with a gate back (js/organizeTown.js)
			return to;
		}

		// ---------- the blocks ----------

		build() {
			let { W, D, rock, feet, ceil, hump } = this, n = W*D;
			let Top = this.Top = Math.max( ...ceil );
			let c = this.carving = Object.create( Carving.prototype );
			let g = c.grid = new BlockGrid( -Band, -Band, -3, W+2*Band, D+2*Band, Top+5 );
			c.frames = new Uint8Array( g.mat.length );	// no doorway's lip framed the blu's way (Carving.hallDoorways): the kit's steps read it
			c.palette = CarvePalettes[this.plan];
			c.story = { seed: this.seed, plan: { name: this.plan, dilapidated: false }, rng: (...parts) => this.rng( 'story', ...parts ) };
			c.layout = { plan_: { rooms: this.plan }, rooms: {}, halls: {} };
			let base = c.resolve( { place: 'room', natural: true } );
			c.looks = [ base, Gates.mouthLook( base ) ];
			let set = (x,y,z,mat) => { let j = g.index(x,y,z); g.mat[j] = mat; g.look[j] = 0; return j; };
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( rock[i] ) continue;
				if( ceil[i] < feet[i]+Headroom ) throw new Error( 'Region seed '+this.seed+': the roof over ('+bk(x,y,feet[i])+') is at '+ceil[i]+', under '+Headroom+' blocks of headroom' );
				if( hump[i] < 0 && Cavern.near4( i, W, D ).some( j => !rock[j] && hump[j] < 0 && feet[j] < feet[i] ) ) set( x, y, feet[i]-1, Mat.STEP );	// a rise: a lone step, the half steps' (Carving.halfSteps)
				for( let z=feet[i] ; z<ceil[i] ; ++z ) set( x, y, z, Mat.OPEN );
			}
			// The gates, each in its mouth (Gates.mouth), a standing bowl lit at either side of the ground before it.
			this.gates = this.leads.map( ld => {
				let s = ld.p, f = feet[s.x*D+s.y], at = Gates.mouth( g, s.x, s.y, f, s.c.x, s.c.y, 1 ), px = -s.c.y, py = s.c.x;
				for( let sd of [ -2, 2 ] ) {
					let u = s.x + px*sd, v = s.y + py*sd;
					if( !this.open(u,v) || hump[u*D+v] >= 0 || g.get( u, v, feet[u*D+v] ) != Mat.OPEN || g.get( u, v, feet[u*D+v]+1 ) != Mat.OPEN ) continue;	// no ground there: that side unlit
					set( u, v, feet[u*D+v], Mat.BOWL ); set( u, v, feet[u*D+v]+1, Mat.BOWL_FLAME );
				}
				let l = GateLeads[ld.lead], to = this.toOf( ld.lead, ld.id );
				let what = l.called !== null ? l.called : StoryPlans[to.plan].called;
				let gate = Object.assign( { id: ld.id, lead: ld.lead, plan: to.plan, what: what, to: to }, at, { spot: s } );
				if( l.back !== undefined ) gate.back = l.back;	// genuinely optional: only a region's leads pair with a gate there
				return gate;
			} );
			// The glow: the theme's candles in clusters on the ground, clear of the humps and the gates.
			let gl = this.row.glow, rg = this.rng( 'glow' ), ground = [];
			for( let i=0 ; i<n ; ++i ) if( !rock[i] && hump[i] < 0 ) ground.push(i);
			let clusters = Math.round( ground.length/1000*gl.clusters );
			this.candles = 0;
			for( let k=0 ; k<clusters ; ++k ) {
				let i = ground[ rg.intRange( 0, ground.length ) ], cx = Math.floor( i/D ), cy = i % D;
				if( this.gates.some( gt => Math.hypot( gt.front[0]-cx, gt.front[1]-cy ) < 6 ) ) continue;	// none before a gate: that cluster not grown
				for( let m=roll( rg, gl.size ) ; m>0 ; --m ) {
					let u = cx + rg.intRange( -2, 3 ), v = cy + rg.intRange( -2, 3 );
					if( !this.open(u,v) || hump[u*D+v] >= 0 || g.get( u, v, feet[u*D+v] ) != Mat.OPEN ) continue;	// off the ground, or taken: one fewer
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

		// The carving's fields the Finish and the game read, as the town's and the Massive's: the arrival before the
		// town's gate, facing out of it; the walk check's places (each gate's teleporter); what a town or dungeon has
		// that a region hasn't yet, none.
		ready() {
			let c = this.carving, { D, feet } = this;
			let home = this.gates.find( gt => gt.lead == 'town' );
			if( !home ) throw new Error( 'Region seed '+this.seed+': no gate to a town, where one arrives (GateLeads.town, least)' );
			let s = home.spot, f = feet[s.x*D+s.y];
			let spawn = [ s.x, s.y, f ];
			for( let gt of this.gates ) c.layout.rooms['gate '+gt.id] = { beat: { role: 'gate', difficulty: 'blue teleporter to '+gt.what }, z0: 0, dress: { entities: [], loot: [], props: [] }, standAt: gt.front };
			Object.assign( c, {
				spawn: spawn, spawnYaw: Math.atan2( -s.c.x, -s.c.y ),
				waypoints: [ { at: spawn, what: 'the arrival, before the gate to the town' } ]
					.concat( this.gates.map( gt => ({ at: gt.at, what: 'the gate to '+gt.what+'\'s blue teleporter' }) ) ),
				niches: [], fleshIn: {}, columns: {}, chasms: [], doors: [], barred: [], pull: null, river: null, rift: null,
				lights: [0,0,0,0,0], lightsOut: 0, unlit: [], trapSites: [],
				gates: this.gates, region: this, problems: null,
			} );
			c.standIn = (room) => room.standAt;
			c.keyItems = () => [];
			c.markers = () => [];
			c.levels = () => [ 0, 0 ];
			c.whose = (x,y,z) => this.open(x,y) ? 'in '+this.row.called : 'in the rock round '+this.row.called;
			c.text = () => this.text();
		}

		// ---------- the records ----------

		record(comp) {
			let { W, D, Top, feet } = this;
			let style = 'human';	// no one built it: the styles of those who dwell round it come with Community's peoples (js/community.js)
			comp.volume( { id: 'cavern', kind: 'cavern', box: [ 0, 0, 0, W, D, Top ], parent: null, literal: false, wallLights: 'hang', beyond: 'rock',
				cuts: { chasm: null, river: null, why: 'a region\'s ground is a valley no cut crosses yet' },
				// Its own: its rock's look (0; a gate's mouth is 1: Gates.mouthLook). All wild: a valley no one tends.
				sites: Cavern.groundSites( () => this.carving.grid, [ 0, 0, 0, W, D, Top ], (x,y,z) => { let g = this.carving.grid; return g.has(x,y,z) && g.look[ g.index(x,y,z) ] == 0; }, 1 ) } );
			let boxOf = (cols) => { let xs = cols.map( i => Math.floor( i/D ) ), ys = cols.map( i => i % D ); return [ Math.min( ...xs ), Math.min( ...ys ), Math.min( ...cols.map( i => feet[i] ) ), Math.max( ...xs )+1, Math.max( ...ys )+1, Top ]; };
			let colsOf = (o) => { let out = []; for( let i=0 ; i<W*D ; ++i ) if( !this.rock[i] && this.owner[i] == o ) out.push(i); return out; };
			comp.space( { builders: style, dwellers: style, id: 'the trough', volume: 'cavern', envelope: 'open', deploys: 'floor', purpose: 'valley floor', role: 'hub', box: boxOf( colsOf( -1 ) ), piece: null, source: { spineY: this.spineY } } );
			for( let b of this.branches ) {
				comp.space( { builders: style, dwellers: style, id: b.id, volume: 'cavern', envelope: 'open', deploys: 'floor', purpose: 'side valley', role: null, box: boxOf( colsOf( b.k ) ), piece: null, source: b } );
				comp.connector( { id: b.id+'\'s opening', kind: 'passage', joins: [ 'the trough', b.id ], envelope: 'open', lock: null, piece: null, source: b } );
			}
			for( let h of this.humps ) comp.space( { builders: style, dwellers: style, id: h.id, volume: 'cavern', envelope: 'open', deploys: 'floor', purpose: 'hump', role: null, box: boxOf( h.cols.map( q => q.i ) ), piece: null, source: h } );
			for( let gt of this.gates ) {
				let s = gt.spot, px = Math.abs( s.c.y ), py = Math.abs( s.c.x ), [fx,fy] = gt.front, [ax,ay,az] = gt.at, mouth = 'mouth to '+gt.id;
				comp.space( { builders: style, dwellers: style, id: mouth, volume: 'cavern', envelope: 'carved', deploys: 'rock', purpose: 'gate mouth', role: null,
					box: [ Math.min( fx-px, ax ), Math.min( fy-py, ay ), az, Math.max( fx+px, ax )+1, Math.max( fy+py, ay )+1, az+3 ], piece: null, source: gt } );
				comp.connector( { id: mouth+'\'s opening', kind: 'passage', joins: [ s.place == 'hump' ? this.spaceOf( s.x, s.y ) : s.of, mouth ], envelope: null, lock: null, piece: null, source: s } );
				comp.connector( { id: 'gate '+gt.id, kind: 'teleporter', joins: [ mouth, 'area:'+gt.to.kind+' '+gt.to.plan ], envelope: null, lock: null, piece: null, source: gt } );
			}
		}
		spaceOf(x,y) { let o = this.owner[x*this.D+y]; return o == -1 ? 'the trough' : this.branches[o].id; }

		text() {
			let { W, D } = this;
			return [
				this.row.called+' ('+this.spec.regionKind+'), seed '+this.seed+( this.chained ? ', place '+this.spec.chain+' along the chain'+( this.home ? ' (the home region)' : '' ) : ', off the chain' )+', in '+this.plan+'\'s rock: '+W+'×'+D+', laid in '+( this.misses.length+1 )+' tr'+( this.misses.length ? 'ies' : 'y' )+( this.misses.length ? ' (missed: '+this.misses.join('; ')+')' : '' )+', '+this.ms+' ms',
				'  the trough: x '+this.row.wrap.margin+'..'+( W - this.row.wrap.margin - 1 )+'; '+this.branches.length+' side valleys ('+this.branches.map( b => ( b.s > 0 ? 'N' : 'S' )+' at x '+b.base[0]+', '+b.len+' long' ).join('; ')+'); '+this.humps.length+' humps',
				'  the roof: '+this.roofSpring+' over the ground, '+this.roofRise+' more at the crown, '+this.Top+' at the most',
				'  gates: '+this.gates.map( gt => gt.id+' ('+gt.spot.place+') to '+gt.what+( gt.to.layout ? ' ('+gt.to.plan+')' : gt.to.kind == 'massive' ? ' ('+gt.to.plan+')' : '' ) ).join(', ')+( this.unwanted.length ? '; wanted, no place: '+this.unwanted.join(', ') : '' ),
				'  '+this.candles+' candles of the theme\'s glowing in clusters',
				'  '+( this.carving.problems ? this.carving.problems : 'checked: walking from the arrival reaches every gate' ),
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
		for( let f of [ 'called', 'theme', 'trough', 'branches', 'humps', 'wrap', 'ground', 'roof', 'glow' ] ) if( row[f] === undefined ) throw why( 'no '+f );
		if( !CarvePalettes[row.theme] ) throw why( 'theme '+row.theme+' is no CarvePalettes theme (js/carve.js)' );
		if( row.humps.wide[0] < 7 || row.humps.high[0] < Gates.MouthHigh+2 || row.humps.deep[0] < Gates.MouthDepth+2 ) throw why( 'a hump must be 7 wide, '+( Gates.MouthHigh+2 )+' high and '+( Gates.MouthDepth+2 )+' deep at least, to hold a mouth (Gates.fits)' );
	}
	for( let id in GateLeads ) {
		let l = GateLeads[id], why = (s) => new Error( 'GateLeads.'+id+': '+s+' (js/organizeRegion.js)' );
		for( let f of [ 'to', 'called', 'places', 'least', 'most' ] ) if( l[f] === undefined ) throw why( 'no '+f );
		for( let p of l.places ) if( !Places.includes( p ) ) throw why( 'its place '+p+' is none of '+Places.join(', ') );
		if( l.to.kind == 'region' ) { if( !l.chained || !Number.isInteger( l.to.step ) || !l.back ) throw why( 'a region\'s lead is chained, with a step along the chain and the gate it pairs with (back)' ); continue; }
		let plans = l.to.plans == 'own' ? [] : l.to.plans;
		if( !Array.isArray( plans ) ) throw why( 'plans is '+l.to.plans+', not a list of themes or \'own\'' );
		for( let p of plans ) if( !CarvePalettes[p] || l.to.kind == 'dungeon' && !StoryPlans[p] ) throw why( 'its plan '+p+' is no '+( l.to.kind == 'dungeon' ? 'StoryPlans' : 'CarvePalettes' )+' theme' );
		if( l.to.layout !== undefined && ( l.to.layout != 'pit' || plans.some( p => !LayoutPlans[p] ) ) ) throw why( 'a layout of its own is the pit\'s, in a theme the blu lays out (LayoutPlans)' );
		if( l.called === null && l.to.kind != 'dungeon' ) throw why( 'only a dungeon is called by its plan (StoryPlans, called)' );
	}
	if( !GateLeads.town || GateLeads.town.least < 1 ) throw new Error( 'GateLeads: a region has a gate to a town, where one arrives (RegionOrganizer.ready)' );
	// Community's kinds of region (js/community.js, RegionKinds): each built one a row here, and each row one built.
	for( let k in Community.RegionKinds ) if( Community.RegionKinds[k].built != !!RegionShapes[k] ) throw new Error( 'Community.RegionKinds.'+k+' says built '+Community.RegionKinds[k].built+', but RegionShapes '+( RegionShapes[k] ? 'has' : 'has no' )+' row for it (js/organizeRegion.js)' );
	for( let k in RegionShapes ) if( !Community.RegionKinds[k] ) throw new Error( 'RegionShapes.'+k+': none of community\'s kinds of region (js/community.js, RegionKinds; canon.js, Canon.regionKinds)' );
	Organizers.region = RegionOrganizer;

	return {
		RegionOrganizer: RegionOrganizer,
		RegionShapes: RegionShapes,
		GateLeads: GateLeads,
	};
});
