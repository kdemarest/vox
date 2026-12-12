Module.add('organizeTown',function() {

	// The town's organizer (design.md, Composing areas; M2, 9 Dec 2026), for the composition
	// (js/compose.js): the springs. The town's districts are sprung together on a plan (Town, js/town.js:
	// districts, venues, springs, doorways, paths, shells, lights, gates, the sun, all as the old town
	// lays them), and the cavern (js/cavern.js) draws the rock round them: its wrap, its wall pulled in
	// (hug) and its ceiling are the cavern volume's, which the Massive's will share (M3). What the old
	// town did itself once its blocks were laid (Town.carve: the seal, the walk check) is the Finish's
	// (js/finish.js); what's left of it here is the town's own: where one stands in each district, the
	// signs and lanterns, the overview's labels, and what the game reads of a carving.
	//
	// The records: the cavern is the volume (no cut crosses it yet); each building a built space on its
	// floor, each open district (a plaza, the market, gardens, a lot, a venue's open place) an open space;
	// the market a volume too, its stalls built spaces in it (the stall packer: Town.marketPiece); each
	// spring a lane between its two districts; each building's doorway (and each pen's gate) onto its
	// lane; each gate a teleporter to its dungeon.

	let { LayoutMiss, Attempts, Pad, Gap, Blur, Threshold, Wobble, Close, HugReach, HoldFront } = TownParts;
	let { Mat, isOpen, bk } = CarveParts;

	class TownOrganizer extends Town {
		// spec: { areaKind (the theme's rock: crypt, sewer...), seed, region (optional: the region it opens
		// off, { spec, gate }, js/areas.js; regionGate) }.
		constructor(spec) {
			super( spec.seed, spec.areaKind );
			this.spec = spec;
			this.styleRoll();
		}
		// The town's style (Ken, 9 Dec 2026, d3: "a town rolls human or dwarven per seed"): drawn by Styles'
		// townShare on a stream of its own, so a human town's other draws are as they were. Its builders and
		// its dwellers are the one people. What its town says (Styles, js/purposes.js: builders.town,
		// dwellers.town) is laid over Town's own (Town's constructor); the human's says nothing.
		styleRoll() {
			let names = Object.keys( Styles.table ), total = names.reduce( (a,n) => a + Styles.table[n].townShare, 0 );
			let x = this.rng( 'style' ).floatRange( 0, total ), name = names[ names.length-1 ];
			for( let n of names ) { x -= Styles.table[n].townShare; if( x < 0 ) { name = n; break; } }
			let st = Styles.of( name );
			this.style = name;
			// Optional both: a style with nothing to say of a town (the human) leaves Town's own.
			this.townStyle = st.builders.town || {};
			let dw = st.dwellers.town || {};
			if( dw.sunShare !== undefined ) this.sunShare = dw.sunShare;
			if( dw.lanterns !== undefined ) this.lanternShare = dw.lanterns;
			if( this.townStyle.roofSteps !== undefined ) this.roofSteps = this.townStyle.roofSteps;
		}
		organize(comp) {
			this.comp = comp;
			this.build( {} );	// the Finish decides lookAnyway, not the layout
			let c = comp.carving = this.carving;
			comp.walk = 'check';
			comp.brokenTitle = 'Town seed '+this.seed+' is broken';
			comp.problems = this.problems2d.map( p => 'the lanes: '+p );
			this.record( comp, c );
		}

		// The old Town.build's order, but the arrival and the wall pulled in (hug) are part of each try: a try whose
		// wall can't be pulled to every building's back without cutting the lanes is a miss, and the next
		// try springs the districts anew (Ken, 9 Dec 2026: "lanes are not allowed between the cavern walls
		// and the buildings").
		build(options) {
			let t0 = performance.now();
			let misses = [];
			for( let attempt=0 ; attempt<Attempts ; ++attempt ) {
				this.attempt = attempt;
				try {
					this.districtsRoll();
					this.venuesRoll();
					this.spring();
					this.wrap();
					this.doorsPlan();
					this.arrival();
					this.hug();
					if( this.backLanes.length ) throw new LayoutMiss( 'lanes left between the wall and '+this.backLanes.join(', ')+': pulling the wall in there cut the lanes' );
					break;
				}
				catch( e ) {
					if( !(e instanceof LayoutMiss) ) throw e;
					misses.push( e.message );
				}
			}
			if( misses.length == Attempts ) throw new Error( 'Town seed '+this.seed+': no layout in '+Attempts+' tries; the last missed: '+misses[misses.length-1] );
			this.misses = misses;
			this.ceiling();
			this.liftNone();
			this.terraces();
			this.paths();
			this.reach2d();
			this.makeGrid();
			this.shells();
			this.terraceDecor();
			this.lights();
			this.gatesPlace();
			this.regionGatePlace();
			this.sunSite();
			this.carve( options );
			this.ms = Math.round( performance.now() - t0 );
			return this;
		}

		// A town that opens off a region (spec.region) has a gate back to it, a mouth cut into its wall
		// (js/gates.js, Gates.mouth) at the lane column against the rock nearest its arrival, paired with
		// the region's gate to it (back); one arrives in front of it, facing the town (the arrival moves
		// there). Most towns open off none: this.regionGate null, and nothing else changes.
		regionGatePlace() {
			this.regionGate = null;
			let reg = this.spec.region;
			if( reg === undefined ) return;	// genuinely optional: most towns open off no region
			let { W, D } = this, g = this.carving.grid, [sx,sy] = this.spawnAt;
			let rock = (u,v) => {
				if( u >= 0 && v >= 0 && u < W && v < D && !this.rock[u*D+v] ) return false;
				for( let z=-1 ; z<=3 ; ++z ) if( !g.has(u,v,z) || g.get(u,v,z) != Mat.VOID ) return false;
				return true;
			};
			let best = null;
			for( let x=Math.max( 0, sx-6 ) ; x<=Math.min( W-1, sx+6 ) ; ++x ) for( let y=Math.max( 0, sy-6 ) ; y<=Math.min( D-1, sy+6 ) ; ++y ) {
				let i = x*D+y;
				if( this.rock[i] || this.own[i] >= 0 || this.lift[i] || g.get(x,y,0) != Mat.OPEN ) continue;
				for( let c of CarveParts.Compass ) {
					if( !Gates.fits( x, y, c.x, c.y, rock ) ) continue;
					let d = Math.hypot( x-sx, y-sy );
					if( !best || d < best.d ) best = { x: x, y: y, c: c, d: d };
				}
			}
			if( !best ) throw new Error( 'Town seed '+this.seed+': it opens off a region, but no lane column within 6 of its arrival ('+bk(sx,sy,0)+') has rock behind it for the gate back (Gates.fits)' );
			let look = this.carving.looks.push( Gates.mouthLook( this.carving.resolve( { place: 'room', natural: true } ) ) ) - 1;
			let at = Gates.mouth( g, best.x, best.y, 0, best.c.x, best.c.y, look );
			let rk = RegionShapes[reg.spec.regionKind];
			if( !rk ) throw new Error( 'Town seed '+this.seed+': its region is of kind '+reg.spec.regionKind+', none of RegionShapes (js/organizeRegion.js)' );
			this.regionGate = Object.assign( { id: 'region', plan: reg.spec.plan, what: reg.spec.story && reg.spec.story.name ? reg.spec.story.name : rk.called, to: reg.spec, back: reg.gate }, at );
			this.spawnAt = [ best.x, best.y ];
		}

		// ---------- the cavern (js/cavern.js) ----------

		// The town's footprints, Gap blocks of lane round each forced open, and the cavern wrapped round
		// them (Cavern.wrap, close, join: Town.wrap's, block for block).
		wrap() {
			let list = this.districts, r = this.rng( 'wrap', this.attempt );
			let x0 = Math.min( ...list.map( d => d.x ) ) - Pad, y0 = Math.min( ...list.map( d => d.y ) ) - Pad;
			for( let d of list ) { d.x -= x0; d.y -= y0; }
			let W = this.W = Math.max( ...list.map( d => d.x+d.w ) ) + Pad, D = this.D = Math.max( ...list.map( d => d.y+d.h ) ) + Pad, n = W*D;
			let cavern = this.cavern = new Cavern( W, D );
			// Each plan column's district (its index), or -1: the lanes and yards.
			let own = this.own = new Int16Array( n ).fill( -1 );
			let occ = new Float32Array( n ), forced = new Uint8Array( n );
			list.forEach( (d,k) => {
				for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) {
					if( own[x*D+y] >= 0 ) throw new Error( 'Town: '+d.id+' overlaps '+list[ own[x*D+y] ].id+' at ('+x+','+y+') after the springs' );
					own[x*D+y] = k; occ[x*D+y] = 1;
				}
				for( let x=d.x-Gap ; x<d.x+d.w+Gap ; ++x ) for( let y=d.y-Gap ; y<d.y+d.h+Gap ; ++y ) forced[x*D+y] = 1;
			} );
			cavern.wrap( { occ: occ, forced: forced, blur: Blur, threshold: Threshold, wobble: Wobble, noise: cavern.noise( r, 6 ),
				edgeError: (x,y) => new Error( 'Town: the lanes round a footprint reach the plan\'s edge at ('+x+','+y+'); Pad ('+Pad+') too small' ) } );
			let rock = this.rock = cavern.rock;
			this.closedIn = cavern.close( Close );
			// Ground not joined to the main plaza: rock. A footprint or its lane cut off: a miss.
			let hub = list.indexOf( this.mainPlaza );
			this.pinched = cavern.join( this.mainPlaza.x*D + this.mainPlaza.y, (i) => {
				if( forced[i] ) throw new LayoutMiss( ( own[i] >= 0 ? list[ own[i] ].id : 'a lane at ('+Math.floor(i/D)+','+(i%D)+')' )+' is cut off from '+list[hub].id );
			} );
			this.vault = cavern.measure();	// each open column's blocks from the rock
			// The stalls' blocks, in the plan: 1 + the stall's index, by column.
			let m = this.market, stallAt = this.stallAt = new Int16Array( n );
			m.stalls.forEach( (s,k) => { for( let x=s.x ; x<s.x+s.w ; ++x ) for( let y=s.y ; y<s.y+s.d ; ++y ) stallAt[ (m.x+x)*D + m.y+y ] = k+1; } );
			if( rock !== this.cavern.rock ) throw new Error( 'TownOrganizer: the cavern\'s rock was replaced' );
		}
		// The wall pulled in to the districts on the town's edge (Cavern.hug), keeping HoldFront blocks of
		// lane before each doorway and Gap round the arrival, unless that cuts the lanes: from the main
		// plaza, the arrival, every public district whole and every doorway's front (Town.hug's rules). Then any lane
		// cut off is rock too. The cavern's roof stays where it was (ceiling reads the wrap's vault).
		hug() {
			let { W, D } = this, n = W*D, list = this.districts, rock = this.rock, own = this.own;
			let hold = new Uint8Array( n );
			let holdAt = (x,y) => { if( x >= 0 && y >= 0 && x < W && y < D ) hold[x*D+y] = 1; };
			for( let d of list ) if( d.door ) for( let [x,y] of d.door.front ) for( let k=0 ; k<HoldFront ; ++k ) holdAt( x + d.door.face[0]*k, y + d.door.face[1]*k );
			for( let dx=-Gap ; dx<=Gap ; ++dx ) for( let dy=-Gap ; dy<=Gap ; ++dy ) holdAt( this.spawnAt[0]+dx, this.spawnAt[1]+dy );
			let walkable = (i) => !rock[i] && !this.stallAt[i] && ( own[i] < 0 || list[ own[i] ].k.public );
			let hub = this.mainPlaza, seen = new Uint8Array( n ), queue = [];
			let reachable = () => {
				seen.fill( 0 ); queue.length = 0;
				let start = hub.x*D + hub.y;
				seen[start] = 1; queue.push( start );
				for( let k=0 ; k<queue.length ; ++k ) for( let j of Cavern.near4( queue[k], W, D ) ) if( walkable(j) && !seen[j] ) { seen[j] = 1; queue.push(j); }
				if( !seen[ this.spawnAt[0]*D + this.spawnAt[1] ] ) return false;	// the arrival too (a building's back pulled to the wall may cut it off)
				for( let d of list ) {
					if( d.door && !d.door.front.some( ([x,y]) => seen[x*D+y] ) ) return false;
					if( d.k.public ) for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) if( walkable(x*D+y) && !seen[x*D+y] ) return false;
				}
				return true;
			};
			if( !reachable() ) throw new Error( 'Town seed '+this.seed+': the lanes don\'t reach every public district and doorway before the wall is pulled in (hug)' );
			// A building's sides but its doorway's take all the ground behind them to the wall, however far
			// (Ken, 9 Dec 2026: "lanes are not allowed between the cavern walls and the buildings"); every
			// other side, the old town's: the lane within Gap of it, up to HugReach, the lanes between
			// districts kept.
			let side = (k,fx,fy) => {
				let d = list[k], back = d.k.shell && !( d.door && d.door.face[0] == fx && d.door.face[1] == fy );
				return back ? { own: 'nearest', reach: W+D } : { own: 'gap', reach: HugReach };
			};
			let h = this.cavern.hug( { spaces: list, owner: own, hold: hold, gap: Gap, side: side, reachable: reachable } );
			Object.assign( this, { hugged: h.hugged, hugSides: h.sides, hugKept: h.kept } );
			// A building's back side left with lane to the wall, because pulling the wall in cut the lanes
			// (a district reached only round it): a problem, held to as the walk check is.
			this.backLanes = h.keptWhich.filter( ([k,fx,fy]) => side( k, fx, fy ).own == 'nearest' ).map( ([k,fx,fy]) => list[k].id+'\'s '+( fx > 0 ? 'east' : fx < 0 ? 'west' : fy > 0 ? 'north' : 'south' )+' side' );
			if( !reachable() ) throw new Error( 'Town seed '+this.seed+': filling dead ends cut the lanes (hug)' );
			for( let i=0 ; i<n ; ++i ) if( !rock[i] && !seen[i] && !( own[i] >= 0 && !list[ own[i] ].k.public ) && !this.stallAt[i] ) { rock[i] = 1; this.hugged += 1; }
			this.vaultWrap = this.vault;
			this.vault = this.cavern.measure();
		}
		// A rough dome: 6 blocks of headroom at the wall, rising to 16 or so away from it (Cavern.rising,
		// by the wrap's vault: the wall pulled in is a cliff up to the roof).
		ceiling() {
			let r = this.rng( 'ceiling' );
			this.ceil = this.cavern.rising( { vault: this.vaultWrap, base: 6, per: 2, most: 10, amp: 2, noise: this.cavern.noise( r, 8 ) } );
			this.Top = Math.max( ...this.ceil );
		}

		// ---------- a dwarven town's homes in the wall (Styles, js/purposes.js: builders.town) ----------

		// Each building whose back meets the cavern's wall along half its length or more is cut into it
		// (d.intoWall: its walls but the front the rock's, the rock over its roof; shells). Each home so cut
		// stands as high on the rock as town.heights draws (Ken, 9 Dec 2026: "most are 0 to 4 up, but some
		// might be quite high, up to maybe 12"), a terrace town.terrace.deep blocks out before its front,
		// as wide as it, on the lanes. The terraces are spaces at their heights on the plan of the lanes and
		// the planner (js/planner.js) lays the stairs down from them, its steps on the lanes only, clear of
		// the open places, the doorways' fronts and the arrival. A terrace that would cut the lanes, or
		// that no stair reaches, is tried with narrower stairs, then half as high, then not at all. The
		// ceiling is raised over the terraces and stairs (town.terrace.headroom), easing off a block a
		// block for every 1/ease out; over a building cut into the wall it is its roof.
		// this.terraces: [{ id, house, rise, cells (plan indices x*D+y), width }]; this.planner.
		terraces() {
			let ts = this.townStyle;
			this.terraceList = [];
			this.planner = null;
			if( !ts.intoWall ) return;	// a style whose buildings stand free (the human)
			let { W, D } = this, list = this.districts, rock = this.rock, own = this.own, tr = ts.terrace;
			let r = this.rng( 'terraces' );
			let isRock = (x,y) => x < 0 || y < 0 || x >= W || y >= D || rock[x*D+y];
			for( let d of list ) {
				d.intoWall = false;
				if( !d.k.shell ) continue;
				let [fx,fy] = d.door.face, back = [];
				if( fy ) { let y = fy > 0 ? d.y-1 : d.y+d.h; for( let x=d.x ; x<d.x+d.w ; ++x ) back.push( [x,y] ); }
				else { let x = fx > 0 ? d.x-1 : d.x+d.w; for( let y=d.y ; y<d.y+d.h ; ++y ) back.push( [x,y] ); }
				d.intoWall = back.filter( ([x,y]) => isRock(x,y) ).length*2 >= back.length;
			}
			let total = ts.heights.reduce( (a,h) => a + h[2], 0 );
			let draw = () => {
				let x = r.floatRange( 0, total );
				for( let [lo,hi,wt] of ts.heights ) { x -= wt; if( x < 0 ) return r.intRange( lo, hi+1 ); }
				let [lo,hi] = ts.heights[ ts.heights.length-1 ];
				return r.intRange( lo, hi+1 );
			};
			// The lanes' columns a terrace may take: lane, not the market's stalls, not another's terrace.
			let taken = new Int16Array( W*D ).fill( -1 );
			let lane = (x,y) => !isRock(x,y) && own[x*D+y] < 0 && !this.stallAt[x*D+y] && taken[x*D+y] < 0;
			for( let d of list ) {
				if( !d.intoWall || !d.k.holds ) continue;
				let rise = draw();
				if( !rise ) continue;
				let [fx,fy] = d.door.face, cells = [];
				let ex = fx > 0 ? d.x+d.w-1 : d.x, ey = fy > 0 ? d.y+d.h-1 : d.y;
				for( let k=1 ; k<=tr.deep ; ++k ) {
					if( fy ) for( let x=d.x ; x<d.x+d.w ; ++x ) cells.push( [ x, ey+fy*k ] );
					else for( let y=d.y ; y<d.y+d.h ; ++y ) cells.push( [ ex+fx*k, y ] );
				}
				if( !cells.every( ([x,y]) => lane(x,y) ) ) continue;	// it meets something; the home stays on the ground
				let t = { id: d.id+' terrace', house: d, rise: rise, cells: cells.map( ([x,y]) => x*D+y ), width: tr.stairWidth };
				if( !this.lanesWithout( t ) ) continue;
				for( let i of t.cells ) taken[i] = this.terraceList.length;
				this.terraceList.push( t );
			}
			// The stairs: planned again, the terraces each try left out of being reached made easier, until all are.
			for( let round=0 ; ; ++round ) {
				let failed = this.terraceStairs( round );
				if( !failed ) break;
				if( failed.width > 1 ) failed.width = 1;
				else if( failed.rise > 1 ) failed.rise = Math.max( 1, failed.rise >> 1 );
				else throw new Error( 'TownOrganizer seed '+this.seed+': '+failed.id+', a block up, isn\'t reached from the lanes (a step should do it)' );
			}
			// The heights: the terraces', the stairs' steps', each home's on its terrace.
			for( let t of this.terraceList ) {
				for( let i of t.cells ) this.lift[i] = t.rise;
				t.house.feet = t.rise + 1;
			}
			let p = this.planner;
			for( let s of p ? p.stairs : [] ) for( let [x,y,top] of s.blocks ) { let i = x*D+y; this.lift[i] = top; this.stepAt.add( i ); }
			// The ceiling: headroom over the terraces and steps, easing off town.terrace.ease blocks a block out
			// (8 ways, two sweeps), so the roof over a high terrace is high and the view out from it open.
			let want = new Float32Array( W*D ), ease = tr.ease;
			for( let i=0 ; i<W*D ; ++i ) if( this.lift[i] ) want[i] = this.lift[i] + tr.headroom;
			for( let pass of [ 1, -1 ] ) {
				for( let k=0 ; k<W*D ; ++k ) {
					let i = pass > 0 ? k : W*D-1-k, x = Math.floor( i/D ), y = i % D;
					for( let [dx,dy] of [ [-1,-1], [-1,0], [-1,1], [0,-1] ] ) {
						let u = x + dx*pass, v = y + dy*pass;	// the neighbours this sweep has passed
						if( u < 0 || v < 0 || u >= W || v >= D ) continue;
						want[i] = Math.max( want[i], want[u*D+v] - ease );
					}
				}
			}
			for( let i=0 ; i<W*D ; ++i ) if( !rock[i] ) this.ceil[i] = Math.max( this.ceil[i], Math.ceil( want[i] ) );
			for( let d of list ) if( d.intoWall ) for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) this.ceil[x*D+y] = d.feet + d.k.shell.tall;
			this.Top = Math.max( ...this.ceil );
		}
		// Whether the lanes still join all they joined with terrace t (and those laid before it) taken out
		// of them: from the main plaza, the arrival, every public district whole, every other doorway's
		// front, and the lane beside each terrace (its stair's foot).
		lanesWithout(t) {
			let { W, D } = this, n = W*D, list = this.districts, own = this.own, rock = this.rock;
			let gone = new Set( t.cells );
			for( let o of this.terraceList ) for( let i of o.cells ) gone.add( i );
			let walkable = (i) => !rock[i] && !this.stallAt[i] && !gone.has(i) && ( own[i] < 0 || list[ own[i] ].k.public );
			let hub = this.mainPlaza, seen = new Uint8Array( n ), queue = [ hub.x*D + hub.y ];
			seen[ queue[0] ] = 1;
			for( let k=0 ; k<queue.length ; ++k ) for( let j of Cavern.near4( queue[k], W, D ) ) if( walkable(j) && !seen[j] ) { seen[j] = 1; queue.push(j); }
			if( !seen[ this.spawnAt[0]*D + this.spawnAt[1] ] ) return false;
			let terraced = new Set( this.terraceList.concat( [t] ).map( o => o.house ) );
			for( let d of list ) {
				if( d.door && !terraced.has(d) && !d.door.front.some( ([x,y]) => seen[x*D+y] ) ) return false;
				if( d.k.public ) for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) if( walkable(x*D+y) && !seen[x*D+y] ) return false;
			}
			for( let o of this.terraceList.concat( [t] ) ) if( !o.cells.some( i => Cavern.near4( i, W, D ).some( j => seen[j] ) ) ) return false;
			return true;
		}
		// The stairs down from the terraces (js/planner.js, stepsOn lower: built up from the lanes), on a plan
		// of the lanes' columns: the ground one space at 0 (its open places, the doorways' fronts and the
		// arrival kept clear), each terrace one at its rise. Returns the first terrace not joined, or null.
		terraceStairs(round) {
			let { W, D } = this, n = W*D, list = this.districts, own = this.own, rock = this.rock, ts = this.townStyle, tr = ts.terrace;
			let ts0 = this.terraceList.filter( t => t.rise > 0 );
			let width = new Map( ts0.map( (t,k) => [ k+1, t.width ] ) );
			let p = new SpacePlanner( { kinds: tr.stairs, extraPct: 0, width: (a,b) => width.get( Math.max( a, b ) ), stepsOn: 'lower', who: 'TownOrganizer.terraceStairs' } );
			Object.assign( p, { w: W, d: D, ox: 0, oy: 0, own: new Int16Array( n ).fill( -1 ), top: new Int16Array( n ), used: new Uint8Array( n ),
				rand: this.rng( 'terrace stairs', round ), stairs: [], joins: [], rims: [],
				districts: [ { id: 'the lanes', blocks: [], height: 0, edge: 0 } ].concat( ts0.map( t => ({ id: t.id, blocks: [], height: t.rise, edge: t.rise, terrace: t }) ) ) } );
			let pi = (i) => ( i % D )*W + Math.floor( i/D );	// the town's index (x*D+y) as the planner's (y*W+x)
			let hold = new Uint8Array( n );
			for( let d of list ) if( d.door ) for( let [x,y] of d.door.front ) for( let k=0 ; k<HoldFront ; ++k ) {
				let u = x + d.door.face[0]*k, v = y + d.door.face[1]*k;
				if( u >= 0 && v >= 0 && u < W && v < D ) hold[u*D+v] = 1;
			}
			for( let dx=-Gap ; dx<=Gap ; ++dx ) for( let dy=-Gap ; dy<=Gap ; ++dy ) {
				let u = this.spawnAt[0]+dx, v = this.spawnAt[1]+dy;
				if( u >= 0 && v >= 0 && u < W && v < D ) hold[u*D+v] = 1;
			}
			let terraceAt = new Map();
			ts0.forEach( (t,k) => { for( let i of t.cells ) terraceAt.set( i, k+1 ); } );
			for( let i=0 ; i<n ; ++i ) {
				if( rock[i] || this.stallAt[i] ) continue;
				let j = pi(i), k = terraceAt.get(i);
				if( k ) { p.own[j] = k; p.top[j] = p.districts[k].height; }
				else if( own[i] < 0 ) { p.own[j] = 0; if( hold[i] ) p.used[j] = 3; }
				else if( list[ own[i] ].k.public ) { p.own[j] = 0; p.used[j] = 3; }	// an open place: its things go in later
				else continue;
				p.districts[ p.own[j] ].blocks.push( [ Math.floor( i/D ), i % D ] );
			}
			this.planner = p;
			if( !ts0.length ) return null;
			p.findEdges();
			for( let k=1 ; k<p.districts.length ; ++k ) if( !Object.values( p.edges ).some( e => e.a == k || e.b == k ) ) return p.districts[k].terrace;
			let ok = p.connectAll(), comp = p.components().comp, ground = comp[ pi( this.mainPlaza.x*D + this.mainPlaza.y ) ];
			for( let k=1 ; k<p.districts.length ; ++k ) {
				let [x,y] = p.districts[k].blocks[0];
				if( comp[ y*W+x ] != ground ) return p.districts[k].terrace;
			}
			if( !ok ) throw new Error( 'TownOrganizer seed '+this.seed+': the planner joined no stair to a tree edge, yet every terrace is reached' );
			return null;
		}
		// Each terrace's decor (town.terrace.decor: an ancestor's statue, an urn) at the ends of its outer
		// row, each where it stands clear of the doorway's way and of the stairs' heads.
		terraceDecor() {
			let { W, D } = this, g = this.carving.grid, decor = this.townStyle.terrace ? this.townStyle.terrace.decor : [];
			for( let t of this.terraceList ) {
				if( !t.rise ) continue;
				let d = t.house, [fx,fy] = d.door.face, deep = this.townStyle.terrace.deep;
				let doorLine = new Set( d.door.front.map( ([x,y]) => fy ? x : y ) );
				let outer = t.cells.filter( i => { let x = Math.floor( i/D ), y = i % D; return fy ? y == ( fy > 0 ? d.y+d.h-1 : d.y ) + fy*deep : x == ( fx > 0 ? d.x+d.w-1 : d.x ) + fx*deep; } );
				outer.sort( (a,b) => a-b );
				let clear = (i) => {
					let x = Math.floor( i/D ), y = i % D;
					if( doorLine.has( fy ? x : y ) ) return false;
					return !Cavern.near4( i, W, D ).some( j => this.stepAt.has(j) ) && !this.stepAt.has(i);
				};
				let ends = [ outer[0], outer[ outer.length-1 ] ].filter( clear );
				ends.forEach( (i,k) => {
					let item = decor[k], x = Math.floor( i/D ), y = i % D;
					if( !item ) return;
					if( item.piece ) this.standInAt( d, x, y, t.rise, item.piece, pieceSideFacing( fx, fy ) );
					else {
						if( g.get( x, y, t.rise ) != Mat.OPEN ) throw new Error( 'TownOrganizer: '+t.id+'\'s '+item.block+' at ('+bk(x,y,t.rise)+') isn\'t in open space' );
						g.set( x, y, t.rise, Mat[ item.block ] );
					}
				} );
			}
		}

		// ---------- what's left of Town.carve: the town's own, before the Finish ----------

		// Where one stands in each district, the signs, the lanterns lying lit, the overview's labels, the
		// waypoints and what the game reads of a carving (the compatibility view: niches, doors, lights...
		// none of which a town has yet). The seal and the walk check are the Finish's.
		carve() {
			let c = this.carving, g = c.grid, list = this.districts, D = this.D;
			for( let i=0 ; i<g.mat.length ; ++i ) if( isOpen( g.mat[i] ) ) { g.cut[i] = 4; g.floor[i] = 0; }	// the overview cuts all over head height
			// Each district's middle, where one stands: a home's raised floor, a public district's
			// ground; in the market, the aisle column nearest its middle.
			for( let d of list ) {
				let cx = d.x + (d.w-1)/2, cy = d.y + (d.h-1)/2, feet = d.feet, best = null, bestD = Infinity;
				for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) {
					if( this.stallAt[x*D+y] || g.get(x,y,feet) != Mat.OPEN ) continue;
					let dd = Math.hypot( x-cx, y-cy );
					if( dd < bestD ) { bestD = dd; best = [x,y,feet]; }
				}
				if( !best ) throw new Error( 'Town: '+d.id+' has no open column to stand in' );
				d.standAt = best;
				c.layout.rooms[d.id] = { beat: { role: 'district', difficulty: d.label }, z0: 0, dress: { monsters: [], loot: [], props: [] }, standAt: best };
			}
			// The signs (signNear): at each building's doorway and each stand-in, what it is, in the world's blocks.
			this.signs = [];
			for( let d of list ) if( d.k.shell ) {
				let [x,y] = d.door.front[1], [wx,wy] = c.worldPos( [ x, y, 0 ] );
				this.signs.push( { x: wx+0.5, y: wy+0.5, text: d.signText } );
			}
			for( let s of this.standIns ) { let [wx,wy] = c.worldPos( s.at ); this.signs.push( { x: wx+0.5, y: wy+0.5, text: 'A stand-in for the '+s.what+' ('+s.id+')' } ); }
			for( let s of this.pieces ) { let [wx,wy] = c.worldPos( s.at ); this.signs.push( { x: wx+0.5, y: wy+0.5, text: s.what.charAt(0).toUpperCase()+s.what.slice(1)+' ('+s.id+')' } ); }
			// Lanterns lying about, lit (Ken, 9 Dec 2026): beside the doorway of lanternShare % of the buildings (Town's constructor; the dwellers' style's),
			// by the seed's hash of the place, a little to the side of its middle, on the lane (js/play.js, townLanterns).
			this.lanterns = [];
			for( let d of list ) if( d.k.shell ) {
				let [x,y] = d.door.front[0], [fx,fy] = d.door.face;
				if( CarveParts.hash100( x, y, this.seed+77003 ) >= this.lanternShare ) continue;
				let feet = this.lift[x*D+y];	// on a terrace, its height
				if( c.grid.get( x, y, feet ) != Mat.OPEN ) throw new Error( 'Town: '+d.id+'\'s doorway front ('+bk(x,y,feet)+') isn\'t open ground for a lantern' );
				let [wx,wy,wz] = c.worldPos( [ x, y, feet ] );
				this.lanterns.push( [ wx+0.5-fy*0.35, wy+0.5+fx*0.35, wz ] );
			}
			// The stand-ins, the pieces and the gates, each labelled with what it is.
			this.standIns.forEach( (s,k) => { c.layout.rooms['stand-in '+k] = { beat: { role: 'stand-in', difficulty: 'for the '+s.what }, z0: 0, dress: { monsters: [], loot: [], props: [] }, standAt: s.at }; } );
			this.pieces.forEach( (s,k) => { c.layout.rooms['piece '+k] = { beat: { role: 'piece', difficulty: 'the '+s.what }, z0: 0, dress: { monsters: [], loot: [], props: [] }, standAt: s.at }; } );
			for( let gate of this.gates ) c.layout.rooms['gate '+gate.plan] = { beat: { role: 'gate', difficulty: 'blue teleporter to the '+gate.plan }, z0: 0, dress: { monsters: [], loot: [], props: [] }, standAt: gate.front };
			let gates = this.regionGate ? this.gates.concat( [ this.regionGate ] ) : this.gates;	// the gates to its dungeons, and the one back to its region
			let spawn = [ this.spawnAt[0], this.spawnAt[1], 0 ];
			Object.assign( c, {
				spawn: spawn, spawnYaw: this.spawnYaw,
				waypoints: [ { at: spawn, what: 'the arrival' } ].concat( list.map( d => ({ at: d.standAt, what: d.id+'\'s middle ('+d.k.name+')' }) ), gates.map( gate => ({ at: gate.at, what: 'the gate to '+gate.what+'\'s blue teleporter' }) ) ),
				niches: [], fleshIn: {}, columns: {}, chasms: [], doors: [], barred: [], pull: null, river: null, rift: null,
				lights: [0,0,0,0,0], lightsOut: 0, unlit: [], trapSites: [],
				town: this, gates: gates,
			} );
			c.standIn = (room) => room.standAt;
			c.keyItems = () => [];
			c.markers = () => [];
			c.levels = () => [ 0, 0 ];
			c.whose = (x,y,z) => this.whose(x,y,z);
			c.text = () => this.text();
		}

		// ---------- the records ----------

		record(comp) {
			let { W, D } = this, list = this.districts, ceil = this.ceil;
			comp.volume( { id: 'cavern', kind: 'cavern', box: [ 0, 0, -1, W, D, this.Top ], parent: null, literal: false, wallLights: 'hang', beyond: 'rock',
				cuts: { chasm: null, river: null, why: 'no cut is written for a town\'s cavern yet' } } );
			let top = (d) => { let t = 1; for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) t = Math.max( t, ceil[x*D+y] ); return t; };
			for( let d of list ) {
				let built = !!d.k.shell;
				comp.space( { builders: this.style, dwellers: this.style, id: d.id, volume: 'cavern', envelope: built ? 'built' : 'open', deploys: 'floor', purpose: d.kind, role: d.main ? 'hub' : null,
					box: [ d.x, d.y, d.feet, d.x+d.w, d.y+d.h, top(d) ], piece: null, source: d } );
			}
			// The market: a space on the cavern's floor, and the volume its stalls are packed in (Town.marketPiece).
			let m = this.market;
			comp.volume( { id: 'market '+m.id, kind: 'district', box: [ m.x, m.y, 0, m.x+m.w, m.y+m.h, top(m) ], parent: 'cavern', literal: false, wallLights: 'hang', cuts: { chasm: null, river: null, why: 'the cavern lets none cross' } } );
			m.stalls.forEach( (s,k) => comp.space( { builders: this.style, dwellers: this.style, id: m.id+' stall '+k, volume: 'market '+m.id, envelope: 'built', deploys: 'floor', purpose: 'stall', role: null,
				box: [ m.x+s.x, m.y+s.y, 0, m.x+s.x+s.w, m.y+s.y+s.d, 1 ], piece: null, source: s } ) );
			// The springs: a lane between each district and what it's sprung to (the nearest of them).
			let laneOf = {};
			for( let l of this.links ) {
				if( !l.to ) throw new Error( 'TownOrganizer: '+l.a.id+'\'s spring has nothing it\'s sprung to (Town.spring)' );
				let id = 'lane '+l.a.id+' '+l.to.id;
				if( comp.byId[id] ) continue;
				comp.connector( { id: id, kind: 'lane', joins: [ l.a.id, l.to.id ], envelope: 'open', lock: null, piece: null, source: l } );
				if( !laneOf[l.a.id] ) laneOf[l.a.id] = id;
			}
			// A dwarven home's terrace (terraces): a space on the cavern's floor at its height; its stairs down to
			// the lane of its home's spring.
			let terraceOf = {};
			for( let t of this.terraceList ) if( t.rise ) {
				let xs = t.cells.map( i => Math.floor( i/D ) ), ys = t.cells.map( i => i % D );
				comp.space( { builders: this.style, dwellers: this.style, id: t.id, volume: 'cavern', envelope: 'open', deploys: 'floor', purpose: 'terrace', role: null,
					box: [ Math.min( ...xs ), Math.min( ...ys ), t.rise, Math.max( ...xs )+1, Math.max( ...ys )+1, t.rise + this.townStyle.terrace.headroom ], piece: null, source: t } );
				terraceOf[t.house.id] = t.id;
			}
			let p = this.planner;
			( p ? p.stairs : [] ).forEach( (s,k) => {
				let t = p.districts[ Math.max( ...s.between ) ].terrace;
				comp.connector( { id: 'stair '+k+' '+t.id, kind: 'stair', joins: [ t.id, laneOf[t.house.id] ], envelope: 'open', lock: null, piece: null, source: s } );
			} );
			// Each building's doorway, and each pen's gate in its fence (Town.doorsPlan), onto the lane its spring is,
			// or onto its terrace.
			for( let d of list ) if( d.door ) {
				if( !laneOf[d.id] ) throw new Error( 'TownOrganizer: '+d.id+' has a doorway but no lane of its spring' );
				comp.connector( { id: 'doorway '+d.id, kind: 'doorway', joins: [ d.id, terraceOf[d.id] || laneOf[d.id] ], envelope: null, lock: null, piece: null, source: d.door } );
			}
			for( let gate of this.gates ) comp.connector( { id: 'gate '+gate.plan, kind: 'teleporter', joins: [ this.mainPlaza.id, 'area:dungeon '+gate.plan ], envelope: null, lock: null, piece: null, source: gate } );
			// The gate back to its region, in a mouth of its own (regionGatePlace).
			let rg = this.regionGate;
			if( rg ) {
				let [fx,fy] = rg.front, [ax,ay] = rg.at, px = Math.abs( rg.face[1] ), py = Math.abs( rg.face[0] );
				comp.space( { builders: this.style, dwellers: this.style, id: 'region mouth', volume: 'cavern', envelope: 'carved', deploys: 'rock', purpose: 'gate mouth', role: null,
					box: [ Math.min( fx-px, ax ), Math.min( fy-py, ay ), 0, Math.max( fx+px, ax )+1, Math.max( fy+py, ay )+1, 3 ], piece: null, source: rg } );
				comp.connector( { id: 'gate region', kind: 'teleporter', joins: [ 'region mouth', 'area:region '+rg.to.regionKind ], envelope: null, lock: null, piece: null, source: rg } );
			}
		}
	}

	// The Finish's kit steps a town skips, and why (design.md, Kits, k2).
	TownOrganizer.prototype.skips = {
		locks:			'a town has no story, so no locks',
		'way home':		'a town is home: its gates lead out',
		'way to town':	'it is the town',
		spawn:			'one arrives at its gate or its plaza (the organizer\'s arrival)',
		doors:			'its buildings\' doorways stay open, 3 wide and 3 high, for monsters up to 2.8 tall',
		niches:			'no burial niches in a town',
		traps:			'no traps in a town',
		oil:			'not yet (K4): its spaces offer the kit no sites; it hangs its own lamps (lights)',
		decor:			'not yet (K4): its spaces offer the kit no sites',
		classical:		'not yet (K4): its spaces offer the kit no sites',
	};
	Organizers.town = TownOrganizer;

	return {
		TownOrganizer: TownOrganizer,
	};
});
