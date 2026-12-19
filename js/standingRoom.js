Module.add('standingRoom',function() {

	// A standing room (design.md, A room is a purpose in an envelope; Ken, 12 Dec 2026: "a district is simply an
	// unsheathed room"; "building a building is no different from making a room ... just a matter of its
	// envelope"; "the entire building should have been built before being handed off to the town to be
	// arranged"): a room of any purpose built whole on its own, then handed to an organizer to stand where it
	// likes, turned as it likes. The room kit plans, furnishes, dresses and builds it as it does a dungeon's
	// (js/room.js, planRoom and Interiors; js/dress.js, Dressing; js/carve.js, Carving.roomBuilt), its layout (a
	// BluDungeon, js/bluLayout.js) holding it alone, no halls: its doorways are openings onto ground of its own
	// (BluDungeon.addOpening). Then its envelope (Envelopes) makes its walls what they are.
	//
	//   let plan = StandingRoom.plan( { purpose, envelope, theme, builders, seed } )
	//   let room = StandingRoom.build( plan )
	//     room.w × room.d    its footprint in blocks, its walls' line round its floor too (an open room's gone, its
	//                        sills and what hung there left); its front the row y 0 (where a building's door is)
	//     room.blocks        [[x,y,dz,mat]]: x,y in that frame, dz from its floor's feet (0 the first block over the
	//                        floor, -1 the floor's own block); materials as the carving's (Mat: parts resolved by
	//                        the look the organizer gives it, and things)
	//     room.walls         [[x,y,dz,dx,dy]]: each light whose wall the envelope took off, and the way its wall was
	//                        (the organizer's Carving.wallsGone: it hangs on, facing so)
	//     room.door          the built envelope's: { cols: [[x,y]...] } its doorway's columns in the front row
	//     room.waypoints     [{ at: [x,y,dz], what }]: where walking must reach (inside its first opening)
	//     room.pieces, room.standIns, room.entities   what it holds, in that frame: { what, piece, side, cells },
	//                        { what, at }, { kind, boss, at }
	//     room.places        its placed districts (a market's stalls): [{ kind, name, high, cells: [[x,y]] }]
	//
	// What a purpose is, its furnishing, is its own (Purposes, js/purposes.js); what its walls are is its
	// envelope's. Which purposes may stand in an envelope: those whose envelopes list it (sheathed: never open).

	let { Mat, MatName, Compass, WallLightOf } = CarveParts;
	let Role = 'M';	// the role whose room spec a standing room is planned by (RoomThemes rooms): a middling room

	// The envelopes (js/compose.js, Envelopes), each a row: what its room is planned without (drops: features;
	// stubs: none if false), its ceilings (null: its theme's), its sheath (keep: as built, the rock's; off: its walls
	// and ceiling taken off, everything else left just where it was, Ken: "do not try to reposition furnishings",
	// "just put the sconce there ... in midair"; shell: its walls and ceiling a building's, the organizer's look
	// naming their blocks), its openings (every side: one on each side with a door spot; front: one, its door, on
	// the front, y 0), its door (wide × high, cut through its wall), its windows (in its walls apart blocks apart,
	// sill blocks over its floor, high blocks high, never behind what sticks to the wall: Ken, "they can go behind
	// certain things ... just not things that stick to the wall") and its roof (steps in from the eaves, a block
	// each, then flat).
	let Envelopes = {
		carved:	{ drops: [], stubs: true, shapes: null, ceilings: null, sheath: 'keep', openings: 'every side', door: null, windows: null, roof: null },
		open:	{ drops: [ 'balcony', 'bonework', 'boneCorners', 'chasm' ], stubs: false, shapes: null, ceilings: null, sheath: 'off', openings: 'every side', door: null, windows: null, roof: null },
		built:	{ drops: [ 'balcony', 'bonework', 'boneCorners', 'chasm', 'niches' ], stubs: false, shapes: { rectangle: 1 }, ceilings: { flat: 1 }, sheath: 'shell', openings: 'front',
			fence: null, door: { wide: 3, high: 3 }, windows: { apart: 3, sill: 1, high: 2 }, roof: { steps: 3 } },
		fenced:	{ drops: [ 'balcony', 'bonework', 'boneCorners', 'chasm', 'niches' ], stubs: false, shapes: { rectangle: 1 }, ceilings: null, sheath: 'shell', openings: 'front',
			fence: 1, door: { wide: 3, high: 1 }, windows: null, roof: null },
	};
	// Why each drop: a balcony and stubs can't be in the open ("those can't exist in the open air district version
	// of a room"), nor in a building's single room; bonework and skulls in the corners are the wall's own bones;
	// a chasm needs a dungeon's rock under it; niches are cut in rock. shapes: a building's or a pen's square,
	// whatever its theme's rooms (null: its theme's). fence: a pen's shell, its walls this high (a fence), no roof;
	// what hung on the wall over it hangs on in the air (walls).
	let FrontDir = Compass.findIndex( C => C.x == 0 && C.y == -1 );	// a room's front faces y- (js/room.js: its entry on the south wall)
	// How high over its floor a light hangs in the air where its wall was taken off (an open room's): out of the walk
	// (Ken, 6 Dec 2026, of a town's lights in the air: "3 blocks up is better, because two will feel like it is too close").
	let AirLightUp = 3;
	// What a window never goes behind: the wall's lights and what stands stuck to it (Props sticks), and a pilaster.
	let StickMats = new Set( Object.keys( Props ).filter( n => Props[n].sticks ).map( n => Mat[n] ) );
	let Sticks = (m) => WallLightOf[m] || m == Mat.COLUMN || StickMats.has( m );

	// Its theme as its builders plan rooms, every purpose's room plan in it (Purposes.view), with what its envelope
	// never has taken out of its role's spec and its purpose's, and a purpose's shapes the theme's where the
	// theme's rooms have none of them (Ken: what a room is for is its furnishing; a library in a cave is a cavern).
	let themeOf = (theme,builders,envelope,tables) => {
		let lp = LayoutPlans[theme];
		if( !lp ) throw new Error( 'StandingRoom: no LayoutPlans.'+theme+' (js/bluLayout.js): a theme that lays out no rooms (the mines dig theirs) has none to stand' );
		let t = Styles.roomTheme( RoomThemes[lp.rooms], builders, tables ), r = t.rooms[Role], e = Envelopes[envelope];
		if( !r ) throw new Error( 'StandingRoom: RoomThemes.'+lp.rooms+'.rooms has no '+Role+' (js/room.js)' );
		let keep = (list) => list && list.filter( f => !e.drops.includes(f) );
		let roleShapes = e.shapes || r.shapes, overlapping = (sh) => sh && Object.keys(sh).some( k => roleShapes[k] ) ? sh : undefined;
		let purposes = {};
		for( let n in t.purposes ) {
			let q = t.purposes[n];
			purposes[n] = Object.assign( {}, q, { want: keep( q.want ), defining: keep( q.defining ), shapes: overlapping( q.shapes ) }, e.stubs ? {} : { stubs: undefined }, e.ceilings ? { ceilings: e.ceilings } : {} );
		}
		let spec = Object.assign( {}, r, { shapes: roleShapes, recipes: { straight: 1 }, optional: keep( r.optional ), defining: keep( r.defining ) }, e.ceilings ? { ceilings: e.ceilings } : {} );
		return Object.assign( {}, t, { purposes: purposes, rooms: Object.assign( {}, t.rooms, { [Role]: spec } ), low: Object.assign( {}, t.low, { [Role]: 0 } ) } );
	};

	let StandingRoom = {
		Envelopes: Envelopes,
		// The purposes that may stand in an envelope.
		purposes: (envelope) => Object.keys( Purposes.table ).filter( n => Purposes.table[n].room && Purposes.table[n].envelopes.includes( envelope ) ),
		// Planned (planRoom): its shape, size and features. spec: { purpose, envelope, theme (a dungeon theme),
		// builders (a style), seed, tables (the area's, js/tables.js), and household for a home (how many live in it) }.
		plan(spec) {
			for( let f of [ 'purpose', 'envelope', 'theme', 'builders', 'seed', 'tables' ] ) if( spec[f] === undefined ) throw new Error( 'StandingRoom.plan: no '+f );
			let { purpose, envelope, theme, builders, seed, tables } = spec, p = tables.purpose( purpose ), e = Envelopes[envelope];
			if( !p || !p.room ) throw new Error( 'StandingRoom: '+purpose+' has no room plan (js/purposes.js)' );
			if( !e ) throw new Error( 'StandingRoom: envelope '+envelope+', not one of '+Object.keys(Envelopes).join(', ') );
			if( !p.envelopes.includes( envelope ) ) throw new Error( 'StandingRoom: a '+purpose+' is never '+envelope+( p.sheathed ? ' ('+p.sheathed+')' : '' )+' (js/purposes.js)' );
			// household: a home's, how many live in it, its furnishing grown for them (js/dress.js, Dressing.mustOf); only a
			// home has one, so it's genuinely optional (null: no one's home).
			let household = spec.household === undefined ? null : spec.household;
			let beat = { id: 'the '+purpose, kind: 'room', role: 'main', difficulty: Role, level: 0, holds: [], seed: seed, feet: 0, purpose: purpose, household: household };
			let r = new Random.PseudoGenerator(); r.seed( mixSeed( seed, 'standing room', purpose ) );
			let plan = planRoom( beat, themeOf( theme, builders, envelope, tables ), r, e.openings == 'front' ? 1 : 4 );
			for( let f of plan.program.features ) if( e.drops.includes(f) ) throw new Error( 'StandingRoom: the '+envelope+' '+purpose+' has a '+f+', which it never has (Envelopes.'+envelope+'.drops)' );
			if( !e.stubs && plan.stubs.length ) throw new Error( 'StandingRoom: the '+envelope+' '+purpose+' has '+plan.stubs.length+' stubs' );
			let ring = 1;	// a footprint takes its walls' line: a building's walls, an open room's sills and what hung there
			return { purpose, envelope, theme, builders, seed, tables, beat, plan, w: plan.outline.w + 2*ring, d: plan.outline.d + 2*ring };
		},
		// Built: its layout of it alone, its openings, its interiors, dressing and carving; then its envelope.
		build(o) {
			let { plan, beat, theme, builders, envelope } = o, e = Envelopes[envelope], ow = plan.outline.w, od = plan.outline.d;
			// The area's story as the room kit reads it: a standing room is on no main way, holds no key, and no
			// way home leaves it.
			let story = { seed: o.seed, plan: Object.assign( {}, StoryPlans[theme], { builders: builders } ), tables: o.tables, beats: [beat], main: [], keyLocks: [], home: { hall: null },
				rng: (...parts) => { let g = new Random.PseudoGenerator(); g.seed( mixSeed( o.seed, 'standing room', o.purpose, ...parts ) ); return g; } };
			let L = new BluDungeon( story, LayoutPlans[theme], { feedback: [], ms: 0 } );
			let lr = L.addRoom( Object.assign( Object.create( BluRoomOffer.prototype ), { id: beat.id, beat: beat, plan: plan, outline: plan.outline, turns: 0, X: 0, Y: 0, z: 0 } ) );
			// Its openings, at its plan's own door spots (js/room.js, doorSpots: where a doorway fits), each the spot
			// nearest its side's middle; none on a dais or in a notch, which take only some halls.
			let openings = [];
			Compass.forEach( (C,dir) => {
				if( e.openings == 'front' && dir != FrontDir ) return;
				let mid = C.x ? od/2 : ow/2, best = null;
				for( let sp of plan.spots ) {
					if( sp.dir != dir || sp.onDais || sp.notch || sp.feet ) continue;
					let off = Math.abs( ( C.x ? sp.by : sp.bx ) + 0.5 - mid );
					if( !best || off < best.off ) best = { sp: sp, off: off };
				}
				if( best ) { L.addOpening( lr, 'opening '+'NESW'[dir], best.sp.bx, best.sp.by, dir ); openings.push( best.sp ); }
			} );
			if( !openings.length ) throw new Error( 'StandingRoom: the '+o.purpose+'\'s plan has no door spot '+( e.openings == 'front' ? 'on its front' : 'on any side' )+' ('+plan.text+')' );
			L.finish();
			let interiors = new Interiors( L ).build();
			new Dressing( interiors ).build();
			let c = new Carving( interiors );
			c.roomsBegin();
			let p = c.roomBuilt( lr );
			let out = e.sheath == 'shell' ? this.shell( o, p, openings[0] ) : this.unsheathed( o, p );
			let d0 = lr.inside.doors[0], ring = 1;
			out.waypoints = [ { at: [ d0.ix + ring, d0.iy + ring, 0 ], what: 'the '+o.purpose } ];
			out.dress = lr.dress;
			out.text = plan.text;
			// Its pieces (an anvil, a well) and stand-ins, each a thing to name (an organizer's signs): what, and where,
			// in its frame, dz from its floor.
			out.pieces = lr.dress.props.filter( q => q.cells ).map( q => ( { what: q.name, piece: q.piece, symmetric: Props[q.name].piece.symmetric, side: q.side, cells: q.cells.map( ([x,y,dz]) => [ x+ring, y+ring, dz ] ) } ) );
			out.standIns = lr.dress.props.filter( q => q.look == 'STAND_IN' ).map( q => ( { what: q.name, at: [ q.bx+ring, q.by+ring, 0 ] } ) );
			out.inner = plan.program.wall;
			// The entities its dressing chose (by its purpose and difficulty, as a dungeon room's): an organizer whose rooms
			// hold entities spawns them (the Massive's: MassiveOrganizer.ready); a town's hold none.
			// Its placed districts (js/roomDistricts.js, placeDistricts: a market's stalls), each its blocks.
			let ds = plan.districts;
			out.places = ds && ds.placed ? ds.districts.filter( s => s.kind ).map( s => ( { kind: s.kind, name: s.name, high: s.height, cells: s.blocks.map( ([x,y]) => { let [wx,wy] = p.world( x, y, 0 ); return [ wx+ring, wy+ring ]; } ) } ) ) : [];
			let doorCol = p.columns[ d0.ix+','+d0.iy ];
			if( !doorCol ) throw new Error( 'StandingRoom: the '+o.purpose+'\'s first doorway\'s inside ('+d0.ix+','+d0.iy+') has no block column' );
			let doorFeet = doorCol.feet;
			out.entities = lr.dress.entities.map( q => {
				let col = p.columns[ q.bx+','+q.by ];	// its own grid's (RoomPiece)
				if( !col ) throw new Error( 'StandingRoom: the '+o.purpose+'\'s '+q.kind+' at ('+q.bx+','+q.by+') has no block column' );
				let [x,y] = p.world( col.x, col.y, 0 );	// its feet from the first doorway's, which are its floor's (dz 0)
				return { kind: q.kind, boss: !!q.boss, at: [ x+ring, y+ring, col.feet - doorFeet ] };
			} );
			return out;
		},
		// Its blocks as built (keep), or with its walls and ceiling off (off): each light that hung on them kept,
		// facing the way its wall was. Its frame its footprint's, its walls' line round its floor, the corner at 0,0.
		unsheathed(o,p) {
			let off = Envelopes[o.envelope].sheath == 'off', blocks = [], walls = [], taken = new Set();
			for( let lx=0 ; lx<p.w ; ++lx ) for( let ly=0 ; ly<p.d ; ++ly ) for( let lz=0 ; lz<p.h ; ++lz ) {
				let m = p.get( lx, ly, lz );
				if( m == Mat.VOID || m == Mat.OPEN || ( off && ( m == Mat.WALL || m == Mat.CEILING ) ) ) continue;
				let [x,y,z] = p.world( lx, ly, lz );
				if( off && WallLightOf[m] ) {
					// In the air, out of the walk: no lower than AirLightUp over the floor (its wall's height), so no one
					// walks into its flame (it burns: a town's plaza's sconces stood in the gates' fronts).
					let [ , , , dx, dy ] = this.wallOf( o, p, lx, ly, lz, x, y, z ), hz = Math.max( z, AirLightUp );
					if( hz >= p.h ) throw new Error( 'StandingRoom: the '+o.purpose+'\'s '+MatName[m]+' at ('+x+','+y+','+z+') would hang '+AirLightUp+' up in the air, over its room\'s '+p.h+' blocks' );
					walls.push( [ x+1, y+1, hz, dx, dy ] );
					blocks.push( [ x+1, y+1, hz, m ] );
					taken.add( (x+1)+','+(y+1)+','+hz );
					continue;
				}
				blocks.push( [ x+1, y+1, z, m ] );
			}
			for( let [x,y,z,m] of blocks ) if( !WallLightOf[m] && taken.has( x+','+y+','+z ) ) throw new Error( 'StandingRoom: the '+o.purpose+'\'s light hung up in the air at ('+x+','+y+','+z+') meets its '+MatName[m] );
			return { w: o.w, d: o.d, blocks, walls, door: null, high: o.plan.high, windows: 0 };
		},
		// The wall a light hung on in its own grid: [x,y,z, dx,dy] the way to it.
		wallOf(o,p,lx,ly,lz,x,y,z) {
			let C = Compass.find( C => [ Mat.WALL, Mat.CEILING ].includes( p.get( lx+C.x, ly+C.y, lz ) ) );
			if( !C ) throw new Error( 'StandingRoom: the '+o.purpose+'\'s '+MatName[ p.get(lx,ly,lz) ]+' at ('+x+','+y+','+z+') hung on no wall' );
			let [ax,ay] = p.world( lx+C.x, ly+C.y, lz );
			return [ x, y, z, ax-x, ay-y ];
		},
		// A building (the built envelope): its walls a block round its floor, as high as its room's, its doorway
		// cut through the front wall at its opening, its windows in its walls, its roof over them stepping in from
		// the eaves. Its frame is its footprint's, the walls' corner at 0,0.
		shell(o,p,door) {
			let e = Envelopes[o.envelope], { plan } = o, has = (x,y) => plan.outline.has(x,y);
			let ow = plan.outline.w, od = plan.outline.d, W = ow+2, D = od+2;
			let inner = plan.program.wall;	// open blocks over its floor; its walls rise through dz wall-1, a roof's eaves at dz wall
			let wall = e.fence || inner;
			if( !e.fence && wall < e.door.high + 1 ) throw new Error( 'StandingRoom: the '+o.purpose+'\'s walls are '+wall+' high, too low for its doorway '+e.door.high+' high and a lintel' );
			let blocks = new Map(), key = (x,y,z) => x+','+y+','+z, lights = [];
			let set = (x,y,z,m) => blocks.set( key(x,y,z), [ x, y, z, m ] );
			// What stands inside, as built (its floor, its furnishing, its lights), but its walls and ceiling.
			for( let lx=0 ; lx<p.w ; ++lx ) for( let ly=0 ; ly<p.d ; ++ly ) for( let lz=0 ; lz<p.h ; ++lz ) {
				let m = p.get( lx, ly, lz );
				if( m == Mat.VOID || m == Mat.OPEN || m == Mat.WALL || m == Mat.CEILING ) continue;
				let [x,y,z] = p.world( lx, ly, lz );
				if( !has(x,y) ) continue;	// a light on its wall's own face is inside it
				if( z >= inner ) throw new Error( 'StandingRoom: the '+o.purpose+'\'s '+MatName[m]+' at ('+x+','+y+','+z+') stands over its walls\' '+inner );
				set( x+1, y+1, z, m );
				if( WallLightOf[m] && z >= wall ) lights.push( [ lx, ly, lz, x+1, y+1, z ] );	// over a fence: it hangs on in the air
			}
			// Its walls: every column round its floor, from its floor's block up through its eaves.
			let wallCol = (x,y) => !has(x-1,y-1) && [ [1,0], [-1,0], [0,1], [0,-1], [1,1], [1,-1], [-1,1], [-1,-1] ].some( ([a,b]) => has( x-1+a, y-1+b ) );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) if( wallCol(x,y) ) for( let z=-1 ; z<wall ; ++z ) set( x, y, z, Mat.WALL );
			// Its doorway: its opening's middle and a column either side of it, through the front wall.
			let cols = [];
			for( let k=-( e.door.wide >> 1 ) ; k<=( e.door.wide >> 1 ) ; ++k ) cols.push( [ door.bx + k + 1, door.by + 1 ] );
			for( let [x,y] of cols ) {
				if( !wallCol(x,y) ) throw new Error( 'StandingRoom: the '+o.purpose+'\'s doorway at ('+x+','+y+') isn\'t in its wall' );
				for( let z=0 ; z<e.door.high ; ++z ) blocks.delete( key(x,y,z) );
			}
			// Its windows: in each straight run of wall, every apart blocks, clear of the corners and the doorway, where
			// the floor inside at the window's height holds nothing stuck to the wall.
			let w = e.windows || { apart: 0 }, windows = 0, nearDoor = (x,y) => cols.some( ([a,b]) => Math.abs(a-x) + Math.abs(b-y) <= 1 );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				if( !w.apart || !wallCol(x,y) || nearDoor(x,y) ) continue;
				let C = Compass.find( C => has( x-1+C.x, y-1+C.y ) );	// the floor inside it, straight in
				if( !C || Compass.filter( q => has( x-1+q.x, y-1+q.y ) ).length != 1 ) continue;	// a corner, or a wall between two floors
				let along = C.x ? y : x;
				if( along % w.apart != 1 ) continue;
				let ix = x+C.x, iy = y+C.y, clear = true;
				for( let z=w.sill ; z<w.sill+w.high ; ++z ) { let b = blocks.get( key(ix,iy,z) ); if( b && Sticks( b[3] ) ) clear = false; }
				if( !clear ) continue;
				for( let z=w.sill ; z<w.sill+w.high && z<wall ; ++z ) set( x, y, z, Mat.WINDOW );
				windows += 1;
			}
			// Its roof: over the whole footprint at its eaves, then each layer a block in, up to steps, then flat.
			let steps = e.roof ? Math.min( e.roof.steps, Math.floor( Math.min( W, D )/2 ) - 1 ) : -1;
			for( let s=0 ; s<=steps ; ++s ) for( let x=s ; x<W-s ; ++x ) for( let y=s ; y<D-s ; ++y ) set( x, y, wall+s, Mat.CEILING );
			let walls = lights.map( ([lx,ly,lz,x,y,z]) => { let [,,,dx,dy] = this.wallOf( o, p, lx, ly, lz, x-1, y-1, z ); return [ x, y, z, dx, dy ]; } );
			return { w: W, d: D, blocks: [ ...blocks.values() ], walls: walls, door: { cols: cols }, windows: windows, high: Math.max( inner, wall + steps + 1 ) };
		},
	};

	// Each piece block (js/dataPieces.js; the kept hive, js/oilLights.js) by its material: its piece, its cell, the side
	// it faces; so a room turned turns its pieces (turn).
	let PieceBlock = new Map();
	for( let piece of new Set( Object.values( PieceOf ).concat( [ KeptHive ] ) ) ) piece.cells.forEach( (cell,k) => {
		for( let side in cell.blocks ) {
			let m = Mat[ cell.blocks[side] ];
			if( m === undefined ) throw new Error( 'StandingRoom: no material for the piece block '+cell.blocks[side]+' (js/carve.js, Mat)' );
			PieceBlock.set( m, { piece: piece, k: k, side: side } );
		}
	} );
	// A side turned k quarter turns (counterclockwise, x east, y north), and a step so turned.
	let stepTurned = (x,y,k) => { for( let n=0 ; n<k ; ++n ) [x,y] = [ -y, x ]; return [ x, y ]; };
	let sideTurned = (side,k) => {
		if( side == 'FRONT' && !k ) return side;
		let C = Compass.find( C => pieceSideFacing( C.x, C.y ) == side );
		if( !C ) throw new Error( 'StandingRoom: a piece faces '+side+', no side of Compass (pieceSideFacing, js/dataPieces.js)' );
		return pieceSideFacing( ...stepTurned( C.x, C.y, k ) );
	};
	// The quarter turns that bring a room's front (y-) to face (a Compass step).
	let turnsTo = (face) => {
		let k = [ [0,-1], [1,0], [0,1], [-1,0] ].findIndex( ([x,y]) => x == face[0] && y == face[1] );
		if( k < 0 ) throw new Error( 'StandingRoom.turn: '+face+' is no compass step' );
		return k;
	};
	// A built room turned so its front faces face ([dx,dy]): its footprint, blocks, lights' walls, doorway, waypoints and
	// pieces in the turned frame, its corner still at 0,0, each piece block the block of the side it now faces.
	StandingRoom.turn = (b,face) => {
		let k = turnsTo( face ), W = k % 2 ? b.d : b.w, D = k % 2 ? b.w : b.d;
		let at = (x,y) => k == 0 ? [ x, y ] : k == 1 ? [ b.d-1-y, x ] : k == 2 ? [ b.w-1-x, b.d-1-y ] : [ y, b.w-1-x ];
		let blocks = b.blocks.map( ([x,y,z,m]) => {
			let pb = PieceBlock.get( m );
			if( pb && !pb.piece.symmetric ) m = Mat[ pb.piece.cells[pb.k].blocks[ sideTurned( pb.side, k ) ] ];
			return [ ...at(x,y), z, m ];
		} );
		return {
			w: W, d: D, face: face, blocks: blocks, high: b.high, inner: b.inner,
			walls: b.walls.map( ([x,y,z,dx,dy]) => [ ...at(x,y), z, ...stepTurned( dx, dy, k ) ] ),
			door: b.door && { cols: b.door.cols.map( ([x,y]) => at(x,y) ) },
			waypoints: b.waypoints.map( wp => ( { at: [ ...at( wp.at[0], wp.at[1] ), wp.at[2] ], what: wp.what } ) ),
			pieces: b.pieces.map( p => Object.assign( {}, p, { side: p.side == 'FRONT' && p.symmetric ? 'FRONT' : sideTurned( p.side, k ), cells: p.cells.map( ([x,y,z]) => [ ...at(x,y), z ] ) } ) ),
			standIns: b.standIns.map( s => Object.assign( {}, s, { at: [ ...at( s.at[0], s.at[1] ), s.at[2] ] } ) ),
			entities: b.entities.map( q => Object.assign( {}, q, { at: [ ...at( q.at[0], q.at[1] ), q.at[2] ] } ) ),
			places: b.places.map( s => Object.assign( {}, s, { cells: s.cells.map( ([x,y]) => at(x,y) ) } ) ),
		};
	};

	for( let name in Envelopes ) if( !ComposeParts.Envelopes.includes( name ) ) throw new Error( 'StandingRoom: Envelopes.'+name+' is no envelope (js/compose.js, Envelopes)' );
	// Each purpose checked once, as loaded: what an envelope never has, a purpose of it never must have.
	for( let name in Purposes.table ) {
		let p = Purposes.table[name];
		if( !p.room ) continue;
		for( let e of p.envelopes ) for( let f of p.room.defining || [] ) if( Envelopes[e] && Envelopes[e].drops.includes(f) ) throw new Error( 'Purposes.'+name+' must have a '+f+', which a '+e+' room never has (js/standingRoom.js, Envelopes): take '+e+' from its envelopes' );
	}

	return { StandingRoom: StandingRoom };
});
