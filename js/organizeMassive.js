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
	let { Mat, Piece, Compass } = CarveParts;
	// The hub is open ground: no canyon between raised masses narrower than its envelope's rule (js/compose.js).
	let Canyon = ComposeParts.EnvelopeRules.open.canyon;
	let overlaps = (a,b,m) => a.x < b.x+b.w+m && b.x < a.x+a.w+m && a.y < b.y+b.h+m && b.y < a.y+a.h+m;
	let Out = [ [0,-1], [1,0], [0,1], [-1,0] ];
	let Attempts = 40;	// layouts tried, each with new sizes, before the seed is called broken
	let Count = 3;		// spaces round the hub (Ken, 12 Dec 2026: "any combination of three, non-identical")

	// The spaces a Massive may have round its hub, one row each (Ken, 12 Dec 2026: "let's make a massive take any
	// combination of three, non-identical room/district spaces around its hub"): every Massive draws Count
	// different ones (or takes those asked for, spec.districts), and every combination builds. Every behaviour is
	// the row's; no code asks a district's name.
	//   purpose     its Purposes entry (js/purposes.js)
	//   envelope    open or built
	//   place       'beside': its front along a side of the hub, joined across the edge they share by a stair or
	//               level ground (planStairs); 'along': the rising platforms, a strip by a side, its low end at
	//               the hub, its own steps up
	//   size        { w, d }: [least, most] of its footprint, local x and y ('beside', not a space)
	//   rise        [least, most] blocks its floor stands over the hub's ('beside', not sunk nor a space)
	//   sunk        its floor is the shell's floor, 1 to 4 under the hub: the wrap widens nothing of it, and floor
	//               joined to it is walked (pocketsPiece)
	//   stairWidth  its stair's width (planStairs), or null: none (a space's ground is level with the hub)
	//   walled      walls round it but at its gate: the wrap gives it nothing beyond them
	//   trapped     a stair into it has a trapped step (stairsPiece)
	//   alone       touches no mass but the hub (a space: under it is open ground, and no stair may rise there)
	//   keep(t,x,y) its columns kept clear of stairs, in its own frame (x 0..w-1, y 0..d-1, y 0 its front, at the hub)
	//   room        the purpose of a standing room on its mass (js/standingRoom.js), built whole by the room kit as a
	//               dungeon's room is, in its envelope (open: its sheath off; built: a building, its door to the hub), a
	//               ring of plain floor (ring) round it; its size its own
	//   space       the SpaceKinds row it is (js/spaceKinds.js): sized and built by that row, standing in the air
	//               over ground at the hub's feet (a row's front, y 0, before it, its ladder's), held up and
	//               reached as the row says; its rise, its over
	//   piece       the method that builds it, given its district
	let MassiveDistricts = {
		// A broad area up a flight of stairs, a vault with its door locked, the key on a plinth.
		puzzle:		{ purpose: 'puzzle district', envelope: 'open', place: 'beside', size: { w: [12,15], d: [10,13] }, rise: [1,4], stairWidth: 5, piece: 'puzzlePiece' },
		// Walled in bone (it rises 2 or more: its walls need a stair to pass them, and a rise of 1 is a step with none).
		ossuary:	{ purpose: 'ossuary', envelope: 'built', place: 'beside', size: { w: [10,13], d: [10,12] }, rise: [2,4], stairWidth: 3, walled: true, trapped: true,
			keep: (t,x,y) => x == 0 || y == 0 || x == t.w-1 || y == t.d-1, piece: 'ossuaryPiece' },
		// Half shore, half pool, down at the shell's floor; its pool and the monument on its shore kept clear (waterPiece).
		water:		{ purpose: 'shore', envelope: 'open', place: 'beside', size: { w: [14,19], d: [11,14] }, sunk: true, stairWidth: 3,
			keep: (t,x,y) => { let shore = t.d - (t.d >> 1), m = shore >> 1; return y >= shore-1 || ( y >= m-2 && Math.abs( x - (t.w >> 1) ) <= 3 ); }, piece: 'waterPiece' },
		strip:		{ purpose: 'rising platforms', envelope: 'open', place: 'along', stairWidth: null, piece: 'stripPiece' },
		// A maze one block thick in the air (K6, js/spaceKinds.js), up a ladder from its ground.
		maze:		{ purpose: 'maze', envelope: 'open', place: 'beside', space: 'maze', stairWidth: null, alone: true,
			keep: (t,x,y) => y > 0 || Math.abs( x - t.entry[0] ) <= 1, piece: 'spacePiece' },
	};
	// Every room that may stand open, and every one that may be a building (Ken, 12 Dec 2026: "nearly any room
	// without a sheath of wall, and nearly any district"; "you could always find a hermit blacksmith in a massive";
	// "let the massive be pretty random in its district selection"): a row each, room:<purpose> standing open and
	// building:<purpose> a building, as likely as any other row.
	// ring: blocks of plain floor round it on its mass: an open room's one, a building's two, so a stair's top step
	// (which takes the first) leaves a way round its walls to its door.
	for( let [prefix,envelope,ring] of [ [ 'room', 'open', 1 ], [ 'building', 'built', 2 ] ] ) for( let purpose of StandingRoom.purposes( envelope ) )
		MassiveDistricts[prefix+':'+purpose] = { purpose: purpose, envelope: envelope, ring: ring, place: 'beside', room: purpose, rise: [1,4], stairWidth: 3, piece: 'roomPiece' };
	class MassiveOrganizer extends Massive {
		constructor(spec) {
			for( let f of [ 'seed', 'areaKind' ] ) if( spec[f] === undefined ) throw new Error( 'MassiveOrganizer: the spec has no '+f+' (Compose.area)' );
			super( spec.seed, spec.areaKind );
			// spec.districts, optional: the Count spaces asked for (a tool's, a Test Box's, ?districts=), else drawn.
			this.asked = spec.districts === undefined ? null : spec.districts;
			if( this.asked !== null && !( Array.isArray( this.asked ) && this.asked.length == Count && new Set( this.asked ).size == Count && this.asked.every( n => MassiveDistricts[n] ) ) )
				throw new Error( 'MassiveOrganizer: districts '+JSON.stringify( this.asked )+', not '+Count+' different ones of '+Object.keys( MassiveDistricts ).join(', ')+' (MassiveDistricts)' );
		}

		// The spaces round the hub (Massive.lay): Count different rows of MassiveDistricts, drawn by the seed or as
		// asked, each sized now (a space built now, in its own frame, by its SpaceKinds row). r: the layout's
		// stream; k: the try.
		layDistricts(r,k) {
			let { H, F } = this, d = this.districts, names = this.asked;
			if( !names ) {
				// Every row alike; a room's only where the theme lays out rooms (LayoutPlans: the mines dig theirs).
				let pool = Object.keys( MassiveDistricts ).filter( n => !MassiveDistricts[n].room || LayoutPlans[this.plan] );
				for( let i=pool.length-1 ; i>0 ; --i ) { let j = r.intRange( 0, i+1 ); [ pool[i], pool[j] ] = [ pool[j], pool[i] ]; }
				names = pool.slice( 0, Count );
			}
			let roll = (range) => r.intRange( range[0], range[1]+1 );
			for( let name of names ) {
				let row = MassiveDistricts[name], t = d[name] = { name: name, row: row, stairWidth: row.stairWidth };
				if( row.place == 'along' ) {
					let n = r.intRange( 2, Math.min( 4, Math.floor( d.main.w/6 ) ) + 1 );
					Object.assign( t, { platforms: n, w: 6*n, d: 3, feet: H + n } );
				}
				else if( row.space ) {
					let sk = SpaceKinds[ row.space ], sr = this.rng( 'space', name, k );
					let pickOf = (a) => { let out = []; for( let v=sk.size[a][0] ; v<=sk.size[a][1] ; ++v ) if( !sk.odd || a == 'h' || v & 1 ) out.push(v); return out[ sr.intRange( 0, out.length ) ]; };
					let w = pickOf('w'), dd = pickOf('d'), h = pickOf('h'), over = sr.intRange( sk.over[0], sk.over[1]+1 );
					let ctx = new SpaceParts.SpaceCtx( row.space, w, dd, h, sr );
					sk.build( ctx );
					if( !ctx.entrance || ctx.entrance[1] != 0 ) throw new Error( 'MassiveOrganizer: the '+row.space+'\'s way in is '+JSON.stringify( ctx.entrance )+', not on its front edge (local y 0), where a Massive\'s ladder meets it' );
					// Its district: the space's footprint and a row before it, its ladder's, the ground at the hub's feet.
					Object.assign( t, { w: w, d: dd+1, feet: H, over: over, ctx: ctx, holds: Spaces.holds( ctx, w, dd ), entry: [ ctx.entrance[0], 0 ] } );
					t.top = H + over;	// its floor's feet: the ceiling clears it (ceiling)
				}
				else if( row.room ) {
					let o = StandingRoom.plan( { purpose: row.room, envelope: row.envelope, theme: this.plan, builders: 'human', seed: mixSeed( this.seed, 'massive room', name, k ), tables: this.tables } );
					Object.assign( t, { w: o.w + 2*row.ring, d: o.d + 2*row.ring, feet: H + roll( row.rise ), room: o, ring: row.ring } );
					t.top = t.feet + o.plan.program.wall + ( StandingRoom.Envelopes[row.envelope].roof ? StandingRoom.Envelopes[row.envelope].roof.steps + 1 : 0 );	// its walls' height, a roof's over them: the ceiling clears it (ceiling)
				}
				else {
					Object.assign( t, { w: roll( row.size.w ), d: roll( row.size.d ) } );
					t.feet = row.sunk ? F : H + roll( row.rise );
				}
				if( t.top === undefined ) t.top = t.feet;
			}
		}

		organize(comp) {
			let t0 = Date.now();
			this.tables = comp.tables;	// the area's (js/tables.js): its standing rooms' purposes, as updated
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
			for( let name of Object.keys(d).filter( k => d[k].row && d[k].row.place == 'beside' ) ) {
				let t = d[name], raised = t.feet > hub.feet, sw = t.stairWidth || 1, cands = [];
				for( let s of sides ) {
					let [cw,cd] = s.turns & 1 ? [t.d,t.w] : [t.w,t.d];
					let along = s.ny ? cw : cd, depth = s.ny ? cd : cw;
					for( let j=sw+2-along ; j<=s.len-sw-2 ; ++j ) {
						let child = this.beside( hub.rect, s.nx, s.ny, j, along, depth ), a0 = Math.max( 0, j ), a1 = Math.min( s.len, j+along );
						child.raised = raised;
						if( raised ) Object.assign( child, { district: name, lo: t.feet, hi: t.feet } );
						// Alone: no mass but the hub within a block of it.
						if( this.rects.some( o => o !== hub.rect && ( t.row.alone || o.alone ) && overlaps( child, o, 1 ) ) ) continue;
						cands.push( { rects: [ child ], child: child, side: s, aprons: [ this.inside( hub.rect, s.nx, s.ny, a0, a1-a0, 3 ) ] } );
					}
				}
				let c = pick( cands, 'the '+name );
				Object.assign( t, { rect: c.child, turns: c.side.turns, out: [ c.side.nx, c.side.ny ] } );
				this.put( name, c.child, raised );
				c.child.walled = !!t.row.walled;
				c.child.alone = !!t.row.alone;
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
			let names = [ 'main' ].concat( Object.keys(d).filter( k => d[k].row && d[k].row.place == 'beside' ) );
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
			// Each district's columns its row keeps clear (MassiveDistricts, keep), read in its own frame.
			for( let k of names.slice(1) ) {
				let t = d[k], R = t.rect;
				if( !t.row.keep ) continue;
				let q = new Piece( 'the '+k+', to find its frame', t.w, t.d, 1, Worked ).place( R.x, R.y, 0, t.turns );
				for( let x=R.x ; x<R.x+R.w ; ++x ) for( let y=R.y ; y<R.y+R.h ; ++y ) { let [lx,ly] = q.local( x, y, 0 ); if( t.row.keep( t, lx, ly ) ) used[y*W+x] = 3; }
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
				if( !s.between.some( k => k > 0 && this.districts[ names[k] ].row.trapped ) ) continue;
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
			for( let name in d ) if( name != 'main' ) add( this[ d[name].row.piece ]( d[name] ), name );
			add( this.stairsPiece(), 'stairs' );
			add( this.rampPiece(), 'ramp' );
			add( this.entryPiece() );
			add( this.sideRoomPiece() );
			if( this.pieces.length > 250 ) throw new Error( 'Massive: '+this.pieces.length+' pieces, more than the owner index holds (a byte)' );
			let c = this.carving = Object.create( Carving.prototype );
			let g = c.grid = new BlockGrid( -Band, -Band, F-6, W+2*Band, D+2*Band, this.Top+3-(F-6) );
			c.frames = new Uint8Array( g.mat.length );	// no doorway's lip framed the blu's way (Carving.hallDoorways): the kit's steps read it
			this.owner = new Uint8Array( g.mat.length );
			for( let p of this.pieces ) this.flatten( p );
			for( let make of [ () => this.wrapPiece(), () => this.pocketsPiece(), () => this.wallLightsPiece() ] ) this.flatten( add( make() ) );
		}
		// The ossuary (Massive.ossuaryPiece): bone walls round it but its gate, where a stair meets its
		// wall (each block of the wall a stair's step stands before).
		ossuaryPiece(t) {
			let r = this.rng( 'ossuary' ), feet = t.feet - (this.F-1), w = t.w, d = t.d;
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

		// A space of a kind beside the hub (MassiveDistricts, space; js/spaceKinds.js), in its district's frame
		// (x 0..w-1, y 0..d-1, y 0 the row before the space, at the hub): the ground at the hub's feet under it all,
		// the space over it as its row built it (its floor's feet over the ground's), its pillars (Spaces.holds) from
		// the ground up to its floor, and its ladder up the pillar under its way in, from the ground to its floor,
		// stepped off onto the way in. What it made is kept (t.built) for the carving's spaces (ready).
		spacePiece(t) {
			let { F, H } = this, base = F-1, ground = H - base, floor = ground + t.over - 1, ctx = t.ctx, name = t.row.space;
			let p = new Piece( 'the '+name, t.w, t.d, floor + ctx.h + 1, Worked ).place( t.rect.x, t.rect.y, base, t.turns );
			for( let x=0 ; x<t.w ; ++x ) for( let y=0 ; y<t.d ; ++y ) p.tower( x, y, ground );
			for( let [lx,ly] of t.holds.pillars ) for( let z=ground ; z<floor ; ++z ) p.set( lx, ly+1, z, Mat.WALL );
			for( let lx=0 ; lx<ctx.w ; ++lx ) for( let ly=0 ; ly<ctx.d ; ++ly ) for( let lz=0 ; lz<ctx.h ; ++lz ) {
				let m = ctx.piece.get( lx, ly, lz );
				if( m != Mat.VOID ) p.set( lx, ly+1, floor+lz, m );
			}
			let [ex,ey] = ctx.entrance, [lx,ly] = t.holds.ladder;
			if( ey != 0 || lx != ex || ly != -1 ) throw new Error( 'MassiveOrganizer: the '+name+'\'s ladder is at '+JSON.stringify( t.holds.ladder )+', not before its way in '+JSON.stringify( ctx.entrance )+' (Spaces.holds)' );
			let [ax,ay] = p.world( ex, 1, 0 ), [bx,by] = p.world( ex, 0, 0 );
			let side = { '-1,0': 'LEFT', '1,0': 'RIGHT', '0,-1': 'FRONT', '0,1': 'BACK' }[ (ax-bx)+','+(ay-by) ];
			if( !side ) throw new Error( 'MassiveOrganizer: the '+name+'\'s ladder faces ('+(ax-bx)+','+(ay-by)+'), no side' );
			for( let z=ground ; z<=floor ; ++z ) p.set( ex, 0, z, Mat['LADDER_'+side] );
			p.mark( 'waypoint', 'the '+name+'\'s way in', ex, 1, floor+1 );
			for( let wp of ctx.waypoints ) p.mark( 'waypoint', wp.what, wp.at[0], wp.at[1]+1, floor+wp.at[2] );
			let [x0,y0,z0] = p.world( 0, 1, floor ), [x1,y1] = p.world( ctx.w-1, ctx.d, floor );
			t.built = { kind: name, id: t.name, box: [ Math.min(x0,x1), Math.min(y0,y1), z0, Math.max(x0,x1)+1, Math.max(y0,y1)+1, z0+ctx.h ],
				entrance: p.world( ex, 1, floor+1 ), ladder: { foot: p.world( ex, 0, ground ), top: p.world( ex, 1, floor+1 ) } };
			return p;
		}

		// A standing room on its mass (MassiveDistricts, room; js/standingRoom.js), in its district's frame: its mass up
		// to its feet, the room built whole on it in its envelope, ring blocks in from the edge, its front (a building's
		// door) toward the hub.
		roomPiece(t) {
			let base = this.F-1, feet = t.feet - base, b = StandingRoom.build( t.room );
			let high = Math.max( 1, ...b.blocks.map( q => q[2]+1 ) );
			let p = new Piece( 'the '+t.room.purpose, t.w, t.d, feet + high + 1, Worked ).place( t.rect.x, t.rect.y, base, t.turns );
			for( let x=0 ; x<t.w ; ++x ) for( let y=0 ; y<t.d ; ++y ) p.tower( x, y, feet );
			for( let [x,y,dz,m] of b.blocks ) {
				if( feet+dz < 0 ) throw new Error( 'MassiveOrganizer: the '+t.room.purpose+' reaches '+(-dz)+' under its floor, under its mass ('+t.name+')' );
				p.set( x+t.ring, y+t.ring, feet+dz, m );
			}
			for( let wp of b.waypoints ) p.mark( 'waypoint', wp.what, wp.at[0]+t.ring, wp.at[1]+t.ring, feet+wp.at[2] );
			// Its entities, spawned as a dungeon room's (ready: the carving's layout.rooms), and where one stands in it.
			p.room = { purpose: t.room.purpose, entities: b.entities.map( q => ( { kind: q.kind, boss: q.boss, at: p.world( q.at[0]+t.ring, q.at[1]+t.ring, feet+q.at[2] ) } ) ),
				standAt: p.world( b.waypoints[0].at[0]+t.ring, b.waypoints[0].at[1]+t.ring, feet+b.waypoints[0].at[2] ) };
			// Each light whose wall was taken off: the way its wall was, in the world (ready: the carving's wallsGone).
			p.wallsGone = b.walls.map( ([x,y,dz,dx,dy]) => {
				let at = p.world( x+t.ring, y+t.ring, feet+dz ), to = p.world( x+t.ring+dx, y+t.ring+dy, feet+dz );
				return [ at, { x: to[0]-at[0], y: to[1]-at[1] } ];
			} );
			return p;
		}

		// The dome (Massive.ceiling), by the Cavern: Headroom over the highest feet where it meets the
		// wall, its crown a seeded rise above that, a third of the seeds low.
		ceiling() {
			let { E } = this, r = this.rng( 'ceiling' );
			let feet = Math.max( E, ...Object.values( this.districts ).map( d => d.top ) );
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
				lights: [0,0,0,0,0], lightsOut: 0, unlit: [], trapSites: [],	// no traps yet (its skips): none placed as one comes through a gate (js/areas.js, enter)
				blueprint: this,
			} );
			c.waypoints.push( { at: spawn[0].at, what: 'the entry, home' } );
			// Its standing rooms (roomPiece), each a room of the layout with its entities (js/entities.js spawns them: each
			// by its block column, here the column it stands on), as the mines' rooms are (js/organizeMine.js, columns).
			for( let p of this.pieces ) if( p.room ) {
				let id = p.name, cols = c.columns[id] = {};
				let entities = p.room.entities.map( q => { cols[ q.at[0]+','+q.at[1] ] = { x: q.at[0], y: q.at[1], feet: q.at[2] }; return { kind: q.kind, boss: q.boss, bx: q.at[0], by: q.at[1] }; } );
				c.layout.rooms[id] = { id: id, beat: { role: 'room', purpose: p.room.purpose, difficulty: 'M' }, z0: p.room.standAt[2], feet: p.room.standAt[2], dress: { entities: entities, loot: [], props: [] }, standAt: p.room.standAt };
			}
			c.standIn = (room) => room.standAt;
			c.spaces = Object.values( this.districts ).filter( t => t.built ).map( t => t.built );	// the spaces of a kind it stands (spacePiece)
			// Its rooms standing open's lights, each facing the way its wall was (roomPiece; Carving.wallSide).
			c.wallsGone = new Map();
			for( let p of this.pieces ) for( let [at,C] of p.wallsGone || [] ) {	// wallsGone: only a room's piece has any
				let side = Compass.find( q => q.x == C.x && q.y == C.y );
				if( !side ) throw new Error( 'MassiveOrganizer: '+p.name+'\'s light at ('+bk( ...at )+') hung on a wall ('+C.x+','+C.y+') away, not beside it' );
				c.wallsGone.set( bk( ...at ), side );
			}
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

		record(comp) {
			let { W, D, F, Top } = this, d = this.districts;
			comp.volume( { id: 'cavern', kind: 'cavern', box: [ 0, 0, F, W, D, Top ], parent: null, literal: false, wallLights: 'hang', wallLightsUpTo: 8, beyond: 'rock',
				cuts: { chasm: null, river: null, why: 'no cut is written for the Massive\'s cavern yet' },
				// Its own: what no piece owns (the shell's rock, Massive's owner 0). All wild: no one lives here.
				sites: Cavern.groundSites( () => this.carving.grid, [ 0, 0, F, W, D, Top ], (x,y,z) => { let g = this.carving.grid; return g.has(x,y,z) && this.owner[ g.index(x,y,z) ] == 0; }, 1 ) } );
			let piece = (name) => { let p = this.pieces.find( q => q.name == name ); if( !p ) throw new Error( 'MassiveOrganizer: no piece '+name+' (Massive.compose)' ); return p; };
			let id = (name) => name == 'main' ? 'hub' : name;
			for( let name in d ) {
				let t = d[name], R = t.rect;
				comp.space( { builders: 'human', dwellers: 'human', id: id(name), volume: 'cavern', envelope: t.row ? t.row.envelope : 'open', deploys: t.row && t.row.space ? 'air' : 'floor', purpose: t.row ? t.row.purpose : 'hub',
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
			for( let name in d ) {
				let t = d[name];
				if( t.row && t.row.place == 'along' ) comp.connector( { id: name+'\'s steps', kind: 'stair', joins: [ 'hub', name ], envelope: 'open', lock: null, piece: null, source: t } );
				if( t.built ) comp.connector( { id: name+'\'s ladder', kind: 'ladder', joins: [ 'hub', name ], envelope: null, lock: null, piece: this.byMass[name], source: t.built.ladder } );
			}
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
		'light spacing':	'not yet: its lights are laid by its own rules (js/massive.js), with no theme\'s lighting (js/room.js, RoomThemes) to space them by; the lighting pass is the dungeons\' rooms\' and halls\' (Ken, 16 Dec 2026, notes n12–n15)',
		doors:			'not yet (K3): its districts are open, its doorways not connectors',
		niches:			'not yet (K4): its pieces offer the kit no sites',
		oil:			'not yet (K4): its pieces offer the kit no sites',
		decor:			'not yet (K4): its pieces offer the kit no sites',
		traps:			'not yet (K4): its pieces offer the kit no sites',
		classical:		'not yet (K4): its pieces offer the kit no sites',
	};
	// Each row checked once, as loaded (after the class, whose methods its pieces name).
	for( let name in MassiveDistricts ) {
		let r = MassiveDistricts[name], why = (s) => new Error( 'MassiveDistricts.'+name+': '+s+' (js/organizeMassive.js)' );
		Purposes.of( r.purpose );
		if( !Purposes.of( r.purpose ).envelopes.includes( r.envelope ) ) throw why( 'its purpose '+r.purpose+' allows no envelope '+r.envelope );
		if( r.place != 'beside' && r.place != 'along' ) throw why( 'place '+r.place+', not beside or along' );
		if( typeof MassiveOrganizer.prototype[ r.piece ] != 'function' && typeof Massive.prototype[ r.piece ] != 'function' ) throw why( 'its piece '+r.piece+' is no method of the Massive' );
		if( r.space ) {
			let k = SpaceKinds[ r.space ];
			if( !k ) throw why( 'space '+r.space+' is no SpaceKinds row (js/spaceKinds.js)' );
			if( k.deploys != 'air' || k.holds != 'pillars' || k.connectors.length != 1 || k.connectors[0].kind != 'ladder' ) throw why( 'its space '+r.space+' isn\'t one in the air on pillars up a ladder, the only kind a Massive stands yet' );
			if( !r.alone || r.place != 'beside' ) throw why( 'a space stands beside the hub, alone' );
		}
		else if( r.room ) {
			if( !StandingRoom.purposes( r.envelope ).includes( r.room ) ) throw why( 'its room '+r.room+' is never '+r.envelope+' (js/purposes.js, envelopes)' );
			if( r.place != 'beside' || !r.rise || !( r.stairWidth >= 1 ) ) throw why( 'a room stands beside the hub, with a rise and a stairWidth' );
		}
		else if( r.place == 'beside' && !( r.size && ( r.sunk || r.rise ) && r.stairWidth >= 1 ) ) throw why( 'beside the hub, it needs a size, a rise or sunk, and a stairWidth' );
	}
	Organizers.massive = MassiveOrganizer;

	return {
		MassiveOrganizer: MassiveOrganizer,
		MassiveDistricts: MassiveDistricts,
	};
});
