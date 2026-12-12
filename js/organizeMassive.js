Module.add('organizeMassive',function() {

	// The Massive's organizer in the new composition (design.md, Composing areas; M3, 9 Dec 2026): the
	// blueprint's Massive (js/massive.js), its masses clustered round the hub, standing in the cavern
	// volume of js/cavern.js as a town's districts do (Ken, 7 Dec 2026: "a massive cavern and a town
	// cavern are in many ways the exact same thing, with a different Organizer"). What is the Massive's
	// own stays its own (the cluster, the entry's descent, the pieces, the slots and the walled
	// ossuary); what is the cavern's (the wrap's rock, the joining, the vault, the dome) is the
	// Cavern's; and what the old carve did after the pieces (the seal, the hollow, the lanterns hung,
	// the walk check, the wall lights) is the Finish's (js/finish.js), by the cavern volume's rules.
	// Its districts sit beside the hub and the space planner (js/planner.js) lays the stairs between them
	// (M5); the half steps are the Finish's, as on every volume that isn't literal.
	//
	//   Compose.area( { organizer: 'massive', areaKind: 'crypt', seed: 7 }, { lookAnyway: true } )
	//
	// Records: the cavern is the volume (no cut crosses it yet); the hub, each raised district, the
	// strip and the sunken water open spaces on their masses (the ossuary, walled in bone, built); the
	// entry and the side room carved into the rock; the entry's descent and each district's stair the
	// connectors between them; the way to town a teleporter from the entry.

	let { bk } = CarveParts;
	let { LayoutMiss, Headroom, Blur, Threshold, Wobble, Worked, Band } = MassiveParts;
	let { Mat, Piece } = CarveParts;
	// The hub is open ground: no canyon between raised masses narrower than its envelope's rule (js/compose.js).
	let Canyon = ComposeParts.EnvelopeRules.open.canyon;
	let overlaps = (a,b,m) => a.x < b.x+b.w+m && b.x < a.x+a.w+m && a.y < b.y+b.h+m && b.y < a.y+a.h+m;
	let Out = [ [0,-1], [1,0], [0,1], [-1,0] ];
	let Attempts = 40;	// layouts tried, each with new sizes, before the seed is called broken
	// Each district's purpose (js/purposes.js), by its name in Massive.districts.
	let MassivePurposes = { main: 'hub', puzzle: 'puzzle district', ossuary: 'ossuary', strip: 'rising platforms', water: 'shore' };

	class MassiveOrganizer extends Massive {
		constructor(spec) {
			for( let f of [ 'seed', 'areaKind' ] ) if( spec[f] === undefined ) throw new Error( 'MassiveOrganizer: the spec has no '+f+' (Compose.area)' );
			super( spec.seed, spec.areaKind );
		}

		organize(comp) {
			let t0 = Date.now();
			this.misses = [];
			for( let k=0 ; k<Attempts && !this.laid ; ++k ) {
				try { this.lay(k); this.laid = true; }
				catch( e ) { if( !(e instanceof LayoutMiss) ) throw e; this.misses.push( e.message ); }
			}
			if( !this.laid ) throw new Error( 'Massive seed '+this.seed+': no layout fits in '+Attempts+' tries; the last: '+this.misses.slice(-3).join('; ') );
			this.compose();
			this.ready();
			this.ms = Date.now() - t0;
			comp.carving = this.carving;
			comp.walk = 'check';
			this.record( comp );
		}

		// The wrap (Massive.wrap), its rock drawn by the Cavern: the masses' footprints blurred, wobbled
		// and cut, the rows behind the ramp rock, what the cut pinches off from the hub filled; then the
		// Massive's own: each open column to the mass nearest it, the walled ossuary nothing beyond its
		// walls, the hub's slots narrower than Gap given to a raised mass or rock.
		wrap() {
			let { W, D } = this, n = W*D, r = this.rng( 'outline' );
			let cav = this.cavern = new Cavern( W, D );
			let occ = new Float32Array( n ), forced = new Uint8Array( n ), src = new Int16Array( n ).fill( -1 );
			this.rects.forEach( (o,k) => {
				for( let x=o.x ; x<o.x+o.w ; ++x ) for( let y=o.y ; y<o.y+o.h ; ++y ) {
					let i = x*D+y;
					if( o.reserve ) { if( !forced[i] ) forced[i] = 2; }
					else { forced[i] = 1; occ[i] = 1; src[i] = k; }
				}
			} );
			cav.wrap( { occ: occ, forced: forced, blur: Blur, threshold: Threshold, wobble: Wobble, noise: cav.noise( r, 5 ),
				edgeError: (x,y) => new Error( 'Massive seed '+this.seed+': a mass reaches the plan\'s edge at ('+x+','+y+')' ) } );
			let rock = cav.rock;
			let hubAt = src.findIndex( (k,i) => k == 0 && forced[i] == 1 );
			let joined = () => cav.join( hubAt, (i) => {
				if( forced[i] == 1 ) throw new Error( 'Massive seed '+this.seed+': '+this.rects[ src[i] ].name+' at ('+bk( Math.floor(i/D), i % D, 0 )+') is cut off from the hub' );
			} );
			this.pinched = joined();
			let from = new Int32Array( n ).fill( -1 ), queue = [];
			for( let i=0 ; i<n ; ++i ) if( forced[i] == 1 ) { from[i] = i; queue.push(i); }
			for( let k=0 ; k<queue.length ; ++k ) for( let j of Cavern.near4( queue[k], W, D ) ) if( !rock[j] && from[j] < 0 ) { from[j] = from[queue[k]]; src[j] = src[queue[k]]; queue.push(j); }
			for( let i=0 ; i<n ; ++i ) if( src[i] >= 0 && this.rects[ src[i] ].walled && forced[i] != 1 ) rock[i] = 1;
			let high = (i) => rock[i] || ( src[i] >= 0 && this.rects[ src[i] ].raised );
			let slots = 0;
			for( let pass=0 ; pass<2 ; ++pass ) {
				let [A,B] = pass ? [W,D] : [D,W];	// pass 0: rows (along x); pass 1: columns (along y)
				for( let a=0 ; a<A ; ++a ) {
					let idx = (b) => pass ? a*D+b : b*D+a;
					for( let b=0 ; b<B ; ) {
						if( rock[idx(b)] || src[idx(b)] != 0 ) { ++b; continue; }
						let e = b, own = false;
						while( e < B && !rock[idx(e)] && src[idx(e)] == 0 ) { own = own || forced[idx(e)] == 1; ++e; }
						if( !own && e-b < Canyon && b > 0 && e < B && high( idx(b-1) ) && high( idx(e) ) ) {
							let ends = [ idx(b-1), idx(e) ].filter( j => !rock[j] && !this.rects[ src[j] ].walled );
							for( let q=b ; q<e ; ++q ) {
								let i = idx(q);
								if( ends.length ) { let j = ends[ q-b < e-q ? 0 : ends.length-1 ]; src[i] = src[j]; from[i] = from[j]; }
								else rock[i] = 1;
								slots += 1;
							}
						}
						b = e;
					}
				}
			}
			this.slots = slots;
			let hubSeen = new Uint8Array( n ), list = [hubAt];
			hubSeen[hubAt] = 1;
			for( let k=0 ; k<list.length ; ++k ) for( let j of Cavern.near4( list[k], W, D ) ) if( !rock[j] && src[j] == 0 && !hubSeen[j] ) { hubSeen[j] = 1; list.push(j); }
			for( let i=0 ; i<n ; ++i ) if( !rock[i] && src[i] == 0 && !hubSeen[i] ) { rock[i] = 1; this.pinched += 1; }
			this.pinched += joined();
			let vault = cav.measure();
			for( let i=0 ; i<n ; ++i ) if( rock[i] ) { src[i] = -1; from[i] = -1; }
			Object.assign( this, { rock: rock, vault: vault, src: src, from: from, forced: forced } );
			this.filled = rock.reduce( (a,b) => a+b, 0 );
			this.walking = 0;
			for( let i=0 ; i<n ; ++i ) if( src[i] == 0 && forced[i] != 1 ) this.walking += 1;
			this.planStairs();
		}

		// The districts round the hub (M5, 9 Dec 2026): each right beside a side of the hub, its front to
		// it (the water's front its shore), no stair rect between: the space planner lays the stairs
		// after the wrap (planStairs), anywhere along the edge they share, so the front must share
		// stairWidth+2 blocks of the hub's side. The ossuary rises 2 or more (its walls need a stair to
		// pass through them, and a rise of 1 is a step with none).
		clusterDistricts(sides,pick) {
			let d = this.districts, hub = d.main;
			for( let name of [ 'puzzle', 'ossuary', 'water' ] ) {
				let t = d[name];
				if( !t ) continue;
				if( name == 'ossuary' && t.rise < 2 ) { t.rise = 2; t.feet = hub.feet + 2; }
				let water = name == 'water', sw = t.stairWidth, cands = [];
				for( let s of sides ) {
					let [cw,cd] = s.turns & 1 ? [t.d,t.w] : [t.w,t.d];
					let along = s.ny ? cw : cd, depth = s.ny ? cd : cw;
					for( let j=sw+2-along ; j<=s.len-sw-2 ; ++j ) {
						let child = this.beside( hub.rect, s.nx, s.ny, j, along, depth ), a0 = Math.max( 0, j ), a1 = Math.min( s.len, j+along );
						child.raised = !water;
						if( !water ) Object.assign( child, { district: name, lo: t.feet, hi: t.feet } );
						cands.push( { rects: [ child ], child: child, side: s, aprons: [ this.inside( hub.rect, s.nx, s.ny, a0, a1-a0, 3 ) ] } );
					}
				}
				let c = pick( cands, 'the '+name );
				Object.assign( t, { rect: c.child, turns: c.side.turns, out: [ c.side.nx, c.side.ny ] } );
				this.put( name, c.child, !water );
				c.child.walled = !!t.walled;
			}
		}
		// Massive.raisedOk, by the open ground's canyon in place of Gap.
		raisedOk(rect) {
			if( !rect.raised ) return true;
			return this.rects.every( o => {
				if( !o.raised || !overlaps( rect, o, Canyon ) ) return true;
				if( !overlaps( rect, o, 1 ) || overlaps( rect, o, 0 ) ) return false;
				if( rect.district && o.district && rect.district != o.district ) return rect.lo - o.hi > 1 || o.lo - rect.hi > 1;
				return true;
			} );
		}

		// The stairs between the hub and its districts, and between districts that touch, by the space
		// planner (js/planner.js): each district's columns (its own and what the wrap widened it by) at
		// its feet over the hub's, a spanning tree over them joined by level ground, a step, or a stair
		// as wide as the narrower district's stairWidth, its steps built up from the lower district,
		// never cut into the higher. The ossuary's bone walls and the water's pool are kept clear, so a
		// stair meets the ossuary at its wall (its gate, ossuaryPiece) and the water on its shore. No
		// way found: the layout is tried anew.
		planStairs() {
			let { W, D, H } = this, n = W*D, d = this.districts;
			let names = [ 'main', 'puzzle', 'ossuary', 'water' ].filter( k => d[k] );
			let planner = this.planner = new SpacePlanner( { kinds: { perpendicular: 1 }, extraPct: 0, stepsOn: 'lower', who: 'MassiveOrganizer seed '+this.seed,
				width: (a,b) => Math.min( ...[ a, b ].map( k => d[ names[k] ].stairWidth || Infinity ) ) } );
			let own = new Int16Array( n ).fill( -1 ), top = new Int8Array( n ), used = new Uint8Array( n );
			let ids = names.map( k => this.rects.indexOf( d[k].rect ) );
			if( ids.includes( -1 ) ) throw new Error( 'MassiveOrganizer: a district\'s rect is not among the masses (cluster)' );
			let blocks = names.map( () => [] );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let k = this.src[x*D+y] < 0 ? -1 : ids.indexOf( this.src[x*D+y] );
				if( k < 0 ) continue;
				let j = y*W+x;
				own[j] = k; top[j] = d[ names[k] ].feet - H;
				blocks[k].push( [x,y] );
			}
			let keep = (R,f) => { for( let x=R.x ; x<R.x+R.w ; ++x ) for( let y=R.y ; y<R.y+R.h ; ++y ) if( f(x,y) ) used[y*W+x] = 3; };
			if( d.ossuary ) { let R = d.ossuary.rect; keep( R, (x,y) => x == R.x || y == R.y || x == R.x+R.w-1 || y == R.y+R.h-1 ); }
			if( d.water ) {	// the pool and the bowls' row before it, and the monument on the shore (waterPiece), in the water's own frame
				let t = d.water, shore = t.d - (t.d >> 1), m = shore >> 1, c = t.w >> 1;
				let q = new Piece( 'the water, to find its frame', t.w, t.d, 1, Worked ).place( t.rect.x, t.rect.y, 0, t.turns );
				keep( t.rect, (x,y) => { let [lx,ly] = q.local( x, y, 0 ); return ly >= shore-1 || ( ly >= m-2 && Math.abs( lx-c ) <= 3 ); } );
			}
			Object.assign( planner, { w: W, d: D, ox: 0, oy: 0, own: own, top: top, used: used, rand: this.rng( 'stairs' ), stairs: [], joins: [], rims: [],
				districts: names.map( (k,i) => ({ id: i, name: k, blocks: blocks[i], height: d[k].feet - H, edge: d[k].feet - H, rimmed: false, pit: 0 }) ) } );
			planner.findEdges();
			if( !planner.connectAll() || planner.components().count != 1 ) throw new LayoutMiss( 'no stairs fit between the hub and its districts' );
			this.stairNames = names;
		}
		// Each stair's steps and the columns beside them: the hub's broken columns and the like keep off.
		hubKept() {
			let { W, D } = this, out = [];
			for( let s of this.planner.stairs ) for( let [x,y] of s.blocks ) for( let [dx,dy] of [ [0,0], [1,0], [-1,0], [0,1], [0,-1] ] ) {
				if( x+dx >= 0 && y+dy >= 0 && x+dx < W && y+dy < D ) out.push( (x+dx)*D + y+dy );
			}
			return out;
		}
		// The stairs, as the planner laid them: each step a tower to its tread, a STEP on top; on a stair
		// into the ossuary, its second step from the bottom trapped, in the middle of the run.
		stairsPiece() {
			let { W, D, H, F } = this, base = F-1, names = this.stairNames;
			let most = Math.max( 1, ...this.planner.stairs.flatMap( s => s.blocks.map( b => b[2] ) ) );
			let p = new Piece( 'the stairs', W, D, H + most - base + 2, Worked ).place( 0, 0, base, 0 );
			for( let s of this.planner.stairs ) {
				for( let [x,y,t] of s.blocks ) { p.tower( x, y, H+t-base ); p.set( x, y, H+t-base-1, Mat.STEP ); }
				if( !s.between.some( k => names[k] == 'ossuary' ) ) continue;
				let low = Math.min( ...s.blocks.map( b => b[2] ) ), second = s.blocks.filter( b => b[2] == low+1 );
				let row = second.length ? second : s.blocks.filter( b => b[2] == low );
				row.sort( (a,b) => a[0]-b[0] || a[1]-b[1] );
				let [x,y,t] = row[ row.length >> 1 ];
				p.mark( 'trap', 'trapped step', x, y, H+t-base );
			}
			return p;
		}
		// The pieces, as Massive.compose makes them, the stairs one piece the planner laid.
		compose() {
			let { W, D, F } = this, d = this.districts;
			this.pieces = [];
			this.byMass = {};
			let add = (p,mass) => { this.pieces.push( p ); if( mass ) this.byMass[mass] = p; return p; };
			add( this.massivePiece() );
			add( this.mainPiece(), 'main' );
			if( d.strip ) add( this.stripPiece(), 'strip' );
			if( d.puzzle ) add( this.puzzlePiece(), 'puzzle' );
			if( d.ossuary ) add( this.ossuaryPiece(), 'ossuary' );
			add( this.waterPiece(), 'water' );
			add( this.stairsPiece(), 'stairs' );
			add( this.rampPiece(), 'ramp' );
			add( this.entryPiece() );
			add( this.sideRoomPiece() );
			if( this.pieces.length > 250 ) throw new Error( 'Massive: '+this.pieces.length+' pieces, more than the owner index holds (a byte)' );
			let c = this.carving = Object.create( Carving.prototype );
			let g = c.grid = new BlockGrid( -Band, -Band, F-6, W+2*Band, D+2*Band, this.Top+3-(F-6) );
			this.owner = new Uint8Array( g.mat.length );
			for( let p of this.pieces ) this.flatten( p );
			for( let make of [ () => this.wrapPiece(), () => this.pocketsPiece(), () => this.wallLightsPiece() ] ) this.flatten( add( make() ) );
		}
		// The ossuary (Massive.ossuaryPiece): bone walls round it but its gate, where a stair meets its
		// wall (each block of the wall a stair's step stands before).
		ossuaryPiece() {
			let t = this.districts.ossuary, r = this.rng( 'ossuary' ), feet = t.feet - (this.F-1), w = t.w, d = t.d;
			let p = new Piece( 'the ossuary', w, d, feet+4, Worked );
			p.place( t.rect.x, t.rect.y, this.F-1, t.turns );
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) p.tower( x, y, feet );
			let steps = new Set();
			for( let s of this.planner.stairs ) for( let [x,y] of s.blocks ) steps.add( x+','+y );
			let gate = new Set();
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) {
				if( x > 0 && y > 0 && x < w-1 && y < d-1 ) continue;
				let [wx,wy] = p.world( x, y, 0 );
				if( Out.some( ([dx,dy]) => steps.has( (wx+dx)+','+(wy+dy) ) ) ) gate.add( x+','+y );
			}
			if( gate.size < 3 ) throw new Error( 'MassiveOrganizer: the ossuary\'s wall has a gate of '+gate.size+' blocks, not a stair\'s 3 (planStairs)' );
			let rows = [ Mat.BONEWALL, Mat.SKULLBAND, Mat.BONEWALL ];
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) {
				if( x > 0 && y > 0 && x < w-1 && y < d-1 ) continue;
				if( gate.has( x+','+y ) ) continue;
				for( let k=0 ; k<3 ; ++k ) p.set( x, y, feet+k, rows[k] );
			}
			let nearGate = (x,y) => [ ...gate ].some( g => { let [gx,gy] = g.split(',').map(Number); return Math.abs(gx-x) <= 1 && Math.abs(gy-y) <= 1; } );
			let cx = w >> 1, cy = d >> 1;
			for( let [x,y] of [ [1,1], [w-2,1], [1,d-2], [w-2,d-2] ] ) if( !nearGate(x,y) ) p.set( x, y, feet+1, Mat.FONT_LARGE );
			let piles = 0;
			for( let n=0 ; n<30 && piles<4 ; ++n ) {
				let x = r.intRange( 2, w-2 ), y = r.intRange( 3, d-2 );
				if( x == cx || y == cy || p.get( x, y, feet ) != Mat.VOID ) continue;
				p.set( x, y, feet, Mat.BONEPILE );
				piles += 1;
			}
			p.set( 1, cy, feet, Mat.URN ); p.set( w-2, cy, feet, Mat.URN );
			p.mark( 'loot', 'urn', 1, cy, feet );
			p.mark( 'waypoint', 'the ossuary', cx, cy, feet );
			t.piles = piles;
			return p;
		}

		// The dome (Massive.ceiling), by the Cavern: Headroom over the highest feet where it meets the
		// wall, its crown a seeded rise above that, a third of the seeds low.
		ceiling() {
			let { E } = this, r = this.rng( 'ceiling' );
			let feet = Math.max( E, ...Object.values( this.districts ).map( d => d.feet ) );
			let spring = feet + Headroom, low = r.chance100(35), rise = low ? r.intRange( 2, 6 ) : r.intRange( 8, 23 );
			let ceil = this.cavern.dome( { vault: this.vault, spring: spring, rise: rise, amp: rise/4, noise: this.cavern.noise( r, 6 ),
				tooSmall: new Error( 'Massive seed '+this.seed+': the hollow is never more than a block from its wall' ) } );
			Object.assign( this, { ceil: ceil, Top: Math.max( ...ceil ), ceilingRise: rise, ceilingLow: low, ceilingSpring: spring } );
		}

		// The carving's fields, as Massive.carve sets them, for the Finish to seal, hollow, hang, walk and
		// check: the theme, the overview's cut, the marks (spawn, waypoints, keys, markers), the way to
		// town and the rock round it.
		ready() {
			let c = this.carving, g = c.grid, { E } = this;
			c.palette = CarvePalettes[this.plan];
			c.story = { seed: this.seed, plan: { name: this.plan, dilapidated: false }, rng: (...parts) => this.rng( 'story', ...parts ) };
			c.layout = { plan_: { rooms: this.plan }, rooms: {}, halls: {} };
			c.looks = [ c.resolve( { place: 'hall' } ), c.resolve( { place: 'room', natural: true } ), c.resolve( { place: 'room', purpose: 'tomb', natural: false } ) ];
			let tops = Object.values( this.districts ).map( t => t.feet );
			let cut = Math.max( ...tops ) + 4, mat = g.mat;
			for( let k=0 ; k<mat.length ; ++k ) if( CarveParts.isOpen( mat[k] ) ) { g.cut[k] = cut; g.floor[k] = cut-2; }
			let marks = [];
			for( let p of this.pieces ) for( let m of p.marks ) marks.push( Object.assign( {}, m, { at: p.world( ...m.at ), piece: p } ) );
			let spawn = marks.filter( m => m.kind == 'spawn' );
			if( spawn.length != 1 ) throw new Error( 'Massive: '+spawn.length+' spawns, not one (entryPiece)' );
			if( spawn[0].at[2] != E ) throw new Error( 'Massive: the spawn\'s feet are at '+spawn[0].at[2]+', not the entry\'s '+E );
			let [ix,iy] = this.ramp.out.map( v => -v );	// facing the hub
			Object.assign( c, {
				spawn: spawn[0].at, spawnYaw: Math.atan2( ix, iy ),
				waypoints: [ { at: spawn[0].at, what: 'the entry' } ].concat( marks.filter( m => m.kind == 'waypoint' ).map( m => ({ at: m.at, what: m.what }) ) ),
				niches: [], fleshIn: {}, columns: {}, chasms: [], doors: [], pull: null, river: null, rift: null,
				lights: [0,0,0,0,0], lightsOut: 0, unlit: [],
				blueprint: this,
			} );
			c.waypoints.push( { at: spawn[0].at, what: 'the entry, home' } );
			let keys = marks.filter( m => m.kind == 'key' ).map( m => { let [x,y,z] = c.worldPos( m.at ); return { name: 'key', at: [ x+0.5, y+0.5, z+12/16 ] }; } );
			c.keyItems = () => keys;
			let markers = marks.filter( m => m.kind == 'trap' || m.kind == 'loot' ).map( m => ({ kind: m.kind, text: m.what, at: [ m.at[0]+0.5, m.at[1]+0.5, m.at[2]+( m.kind == 'trap' ? 0.3 : 1.2 ) ], level: 0 }) );
			c.markers = () => markers;
			c.levels = () => [ 0, 0 ];
			c.whose = (x,y,z) => { let o = g.has(x,y,z) ? this.owner[ g.index(x,y,z) ] : 0; return o ? 'in '+this.pieces[o-1].name : 'in the shell\'s rock'; };
			c.text = () => this.text();
			let town = marks.filter( m => m.kind == 'town' ), front = marks.filter( m => m.kind == 'town front' );
			if( town.length != 1 || front.length != 1 ) throw new Error( 'Massive: '+town.length+' ways to town and '+front.length+' places before one, not one each (entryPiece)' );
			let [tx,ty,tz] = town[0].at, f = { x: front[0].at[0]-tx, y: front[0].at[1]-ty };
			for( let [dx,dy,dz,what] of [ [-f.x,-f.y,0,'rock behind'], [-f.x,-f.y,1,'rock behind'], [f.y,f.x,0,'a lip'], [f.y,f.x,1,'a lip'], [-f.y,-f.x,0,'a lip'], [-f.y,-f.x,1,'a lip'], [0,0,2,'its lintel'], [0,0,-1,'floor under'] ] ) {
				if( CarveParts.isOpen( g.get( tx+dx, ty+dy, tz+dz ) ) ) throw new Error( 'Massive: the way to town at ('+bk(tx,ty,tz)+') has '+what+' open at ('+bk(tx+dx,ty+dy,tz+dz)+') '+c.whose( tx+dx, ty+dy, tz+dz )+', not rock (entryPiece)' );
			}
			c.townDoor = { room: 'the entry', at: [tx,ty,tz], blocks: [ [tx,ty,tz], [tx,ty,tz+1] ], facing: f };
			c.waypoints.push( { at: c.townDoor.at, what: town[0].what } );
			c.problems = null;
			this.marks = marks;
		}

		// The open ground it offers spaces of a kind (js/spaceKinds.js; K6): the hub's, at its feet, but the
		// stairs' steps and the columns beside them (hubKept). What stands on it, and how high it's open, the
		// grid says.
		spaceSlots() {
			let { W, D } = this, kept = new Set( this.hubKept() ), columns = [];
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( !this.rock[i] && this.src[i] == 0 && !kept.has(i) ) columns.push( [x,y] );
			}
			return [ { id: 'the hub', space: 'hub', feet: this.districts.main.feet, columns: columns } ];
		}

		record(comp) {
			let { W, D, F, Top } = this, d = this.districts;
			comp.volume( { id: 'cavern', kind: 'cavern', box: [ 0, 0, F, W, D, Top ], parent: null, literal: false, wallLights: 'hang', beyond: 'rock',
				cuts: { chasm: null, river: null, why: 'no cut is written for the Massive\'s cavern yet' } } );
			let piece = (name) => { let p = this.pieces.find( q => q.name == name ); if( !p ) throw new Error( 'MassiveOrganizer: no piece '+name+' (Massive.compose)' ); return p; };
			let id = (name) => name == 'main' ? 'hub' : name;
			for( let name in d ) {
				let t = d[name], R = t.rect;
				if( !MassivePurposes[name] ) throw new Error( 'MassiveOrganizer: no purpose for the district '+name+' (MassivePurposes)' );
				comp.space( { builders: 'human', dwellers: 'human', id: id(name), volume: 'cavern', envelope: t.walled ? 'built' : 'open', deploys: 'floor', purpose: MassivePurposes[name],
					role: name == 'main' ? 'hub' : null, box: [ R.x, R.y, t.feet, R.x+R.w, R.y+R.h, Top ], piece: this.byMass[name], source: t } );
			}
			for( let [sid,name] of [ [ 'entry', 'the entry' ], [ 'side room', 'the side room' ] ] ) {
				let p = piece( name );
				comp.space( { builders: 'human', dwellers: 'human', id: sid, volume: 'cavern', envelope: 'carved', deploys: 'rock', purpose: sid == 'entry' ? 'entry tunnel' : sid, role: sid == 'entry' ? 'arrival' : null,
					box: [ p.at.x, p.at.y, p.at.z, p.at.x+p.w, p.at.y+p.d, p.at.z+p.h ], piece: p, source: p } );
			}
			comp.connector( { id: 'ramp', kind: 'stair', joins: [ 'entry', 'hub' ], envelope: 'open', lock: null, piece: this.byMass.ramp, source: this.ramp } );
			comp.connector( { id: 'side room\'s opening', kind: 'passage', joins: [ 'side room', 'ramp' ], envelope: null, lock: null, piece: null, source: null } );
			// The planner's joins (planStairs): a stair, a step up, or level ground between two districts.
			for( let j of this.planner.joins ) {
				let [a,b] = j.between.map( k => id( this.stairNames[k] ) ), stair = typeof j.how == 'number';
				comp.connector( { id: a+' to '+b, kind: stair || j.how == 'step' ? 'stair' : 'passage', joins: [ a, b ], envelope: 'open', lock: null,
					piece: stair ? this.byMass.stairs : null, source: stair ? this.planner.stairs[j.how] : j } );
			}
			if( d.strip ) comp.connector( { id: 'strip\'s steps', kind: 'stair', joins: [ 'hub', 'strip' ], envelope: 'open', lock: null, piece: null, source: d.strip } );
			comp.connector( { id: 'the way to town', kind: 'teleporter', joins: [ 'entry', 'area:town' ], envelope: null, lock: null, piece: null, source: this.carving.townDoor } );
		}
	}

	// The Finish's kit steps the Massive skips, and why (design.md, Kits, k2): it has its own spawn and
	// way to town (massive.js, the entry piece's marks) and none of the rest yet.
	MassiveOrganizer.prototype.skips = {
		locks:			'not yet: its story has no locks on its connectors',
		'way home':		'not yet (K2): its entry\'s teleporter to town is the way out',
		'way to town':	'not yet (K2): its entry piece cuts its own (massive.js, entryPiece)',
		spawn:			'not yet (K2): its entry piece marks its own',
		doors:			'not yet (K3): its districts are open, its doorways not connectors',
		niches:			'not yet (K4): its pieces offer the kit no sites',
		oil:			'not yet (K4): its pieces offer the kit no sites',
		decor:			'not yet (K4): its pieces offer the kit no sites',
		traps:			'not yet (K4): its pieces offer the kit no sites',
		classical:		'not yet (K4): its pieces offer the kit no sites',
	};
	Organizers.massive = MassiveOrganizer;

	return {
		MassiveOrganizer: MassiveOrganizer,
	};
});
