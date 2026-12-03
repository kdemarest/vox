Module.add('greybox',function() {

	// A greybox of the blu's step 3 prototype (js/bluLayout.js; design.md, The room ↔ layout
	// contract): its layout turned into blocks the game plays, so one walks the layout instead of
	// reading its plan. index.html?frame=greybox&seed=N&plan=crypt; node tools/greybox.js <seed...>.
	//
	//   let gb = new Greybox( seed, 'crypt' ).build( { lookAnyway: true } );	// the walk check's problems in gb.carving.problems
	//   gb.carving: a Carving the game plays, as the Massive's is (js/massive.js)
	//
	// Strategy: read the prototype, never change it (another worker revises it; anything more it
	// needs is read here). Mark only open space in one BlockGrid, then let Carving.seal put floor,
	// walls and ceiling round it in the theme's plain blocks, and Carving.check walk it:
	// - each stand-in room a hollow box: its cells' blocks (cell cx,cy of its frame is local blocks
	//   cx*3..cx*3+2, cy*3..cy*3+2, put in the world by room.blockAt), from its floor (room.z) up its
	//   height (room.h), its blocks the theme's room style;
	// - each district spot a plain ledge on its cell, solid from the floor to the spot's height, planks
	//   on top (a door on its cell rides it: the prototype raises it to the district's height); each
	//   loggia spot a slab of planks on its cell at its height, open under it, so a doorway on the same
	//   cell opens beneath it (the prototype keeps every loggia's and balcony's ledge 2 blocks over the
	//   room's highest lintel); a balcony spot the same slab with a row of planks more, its front edge
	//   projecting a block into the room over the floor (Ken, 3 Dec 2026, b24). A ledge more than a
	//   step up has a ladder up its face from the floor (a balcony's in front of its projecting edge):
	//   the prototype doesn't model how one gets up to a loggia or balcony (the design's "stairs up"),
	//   and with none the walk check would only say, of every room placed lower for one, that one
	//   can't get back out;
	// - each hall its width (3, or 5 for a gallery) and 3 high, unit by unit at the prototype's
	//   heights: each unit's 3 by 3 round its middle block, grown across its way to its width (a turn's
	//   both ways), a stair unit climbing its step evenly across its 3 blocks along the way; its end
	//   units reach on through their stretch to the doorway's row in the room's wall (room.doorAt), the
	//   doorway itself 3 wide whatever the hall's width. Unused spots stay wall;
	// - torches: a few per room on its walls, one every few hall units; no dressing, no decor.
	// The spawn is the entry room's middle, facing its way out; the waypoints the walk check must
	// reach are every room's middle and both ends of every hall.
	//
	// Coordinates are blocks throughout (u3): a room's local blocks go to the world by its blockAt, its
	// local facings by its turns (worldDir); a hall's units are its path's middle blocks (cx, cy), 3
	// apart; heights are blocks.

	let { Mat, isOpen, bk } = CarveParts;
	let U = 3;
	let HallHigh = BluDoorHigh;	// open blocks over a hall's feet, as the prototype's doorways
	let Band = 2;			// blocks of rock round everything, for the seal
	let CellsPerTorch = 10;	// a room's torches: one per this many units of floor, two at least
	let HallTorchEvery = 4;	// hall units between torches
	let Compass = [ { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 } ];
	// The ladder whose wall is the way of Compass[dir] from it (js/carve.js, RungSides).
	let LadderToward = [ 'LADDER_BACK', 'LADDER_RIGHT', 'LADDER_FRONT', 'LADDER_LEFT' ];
	// A local facing of a room's frame in the world, by where its blockAt takes a step that way.
	let worldDir = (room,d) => {
		let [ax,ay] = room.blockAt( 0, 0 ), [bx,by] = room.blockAt( Compass[d].x, Compass[d].y );
		let w = Compass.findIndex( c => c.x == bx-ax && c.y == by-ay );
		if( w < 0 ) throw new Error( 'Greybox: '+room.id+'\'s blockAt takes a step '+'NESW'[d]+' to ('+(bx-ax)+','+(by-ay)+'), no compass step' );
		return w;
	};
	let cellKey = (x,y) => x+','+y;

	class Greybox {
		constructor(seed,plan) {
			if( !CarvePalettes[plan] ) throw new Error( 'Greybox: no theme '+plan+' in CarvePalettes (js/carve.js): '+Object.keys(CarvePalettes).join(', ') );
			this.seed = seed;
			this.plan = plan;
		}

		// options.lookAnyway: a failed walk check is kept in carving.problems, not thrown, so the game
		// can still be played to look at it (as the Massive's and the layers' carvings do).
		build(options) {
			let t0 = performance.now();
			let blu = this.blu = new BluLayout( this.seed, this.plan ).build();
			this.notes = [];	// what the conversion found in the layout that the walk check may trip on
			this.hallCols = blu.halls.map( hall => this.columns( hall ) );
			this.makeGrid();
			this.rooms();
			this.halls();
			this.torches();
			this.carve( options );
			this.ms = Math.round( performance.now() - t0 );
			return this;
		}

		// A hall's open columns, each { x, y, feet, n: its unit }: every unit's 3 by 3 round its middle,
		// grown (width-3)/2 either side across its way (a turn's, across the way on too), a stair unit's
		// feet climbing evenly along its way; the end units on through their stretch, level, to the
		// doorway's row in the room's wall, where only the doorway's 3 blocks open.
		columns(hall) {
			let path = hall.path, last = path.length-1;
			if( !(hall.width >= U && hall.width % 2 == 1) ) throw new Error( 'Greybox: '+hall.id+' is '+hall.width+' wide; a hall is 3 or more, odd, across its middle' );
			if( !hall.stretch || hall.stretch.length != 2 ) throw new Error( 'Greybox: '+hall.id+' has no stretch [r0, r1] (js/bluLayout.js, take)' );
			let wl = (hall.width-U) >> 1, cols = [];
			for( let n=0 ; n<=last ; ++n ) {
				let p = path[n], f = Compass[p.dir], next = path[n+1];
				let before = n ? path[n-1].z : p.z;
				if( Math.abs( p.z - before ) > U ) throw new Error( 'Greybox: '+hall.id+'\'s unit '+n+' climbs '+(p.z-before)+' blocks, more than a stair unit\'s '+U );
				if( p.z != before && !p.stair ) throw new Error( 'Greybox: '+hall.id+'\'s unit '+n+' changes height ('+before+' to '+p.z+') but isn\'t a stair' );
				let r = [ p.cx-1, p.cy-1, p.cx+2, p.cy+2 ];
				for( let d of next && next.dir != p.dir ? [p.dir,next.dir] : [p.dir] ) {
					if( Compass[d].x ) { r[1] = p.cy-1-wl; r[3] = p.cy+2+wl; } else { r[0] = p.cx-1-wl; r[2] = p.cx+2+wl; }
				}
				let grow = (d,by) => { let C = Compass[d]; if( C.x > 0 ) r[2] += by; if( C.x < 0 ) r[0] -= by; if( C.y > 0 ) r[3] += by; if( C.y < 0 ) r[1] -= by; };
				if( n == 0 ) grow( (p.dir+2)%4, hall.stretch[0] );
				if( n == last ) grow( p.dir, hall.stretch[1] );
				for( let x=r[0] ; x<r[2] ; ++x ) for( let y=r[1] ; y<r[3] ; ++y ) {
					let along = (x-p.cx)*f.x + (y-p.cy)*f.y, across = Math.abs( (x-p.cx)*f.y - (y-p.cy)*f.x );
					let doorRow = ( n == 0 && along == -(1+hall.stretch[0]) ) || ( n == last && along == 1+hall.stretch[1] );
					if( doorRow && across > 1 ) continue;
					// How far along the way it goes this block is: 0, 1, 2 (the stretch's blocks level with the end unit).
					let k = Math.max( -1, Math.min( 1, along ) ) + 1;
					cols.push( { x, y, feet: before + Math.round( (p.z-before)*(k+1)/U ), n } );
				}
			}
			return cols;
		}

		// The grid: every room's and hall's blocks, plus the band, and the owner of each open block.
		makeGrid() {
			let blu = this.blu;
			let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
			// x1, y1 exclusive.
			let grow = (r,zLo,zHi) => { x0 = Math.min(x0,r[0]); y0 = Math.min(y0,r[1]); x1 = Math.max(x1,r[2]); y1 = Math.max(y1,r[3]); z0 = Math.min(z0,zLo); z1 = Math.max(z1,zHi); };
			for( let room of blu.rooms ) for( let r of room.worldRects() ) grow( r, room.z, room.z+room.h );
			for( let cols of this.hallCols ) for( let c of cols ) grow( [ c.x, c.y, c.x+1, c.y+1 ], c.feet-U, c.feet+U+HallHigh );
			let g = this.grid = new BlockGrid( x0-Band, y0-Band, z0-Band, x1-x0+2*Band, y1-y0+2*Band, z1-z0+1+2*Band );
			this.owner = new Int16Array( g.mat.length ).fill( -1 );	// by grid index: the room's index, or 1000 + the hall's; -1 none
			this.style = { hall: 0, room: 1 };
		}
		open(x,y,z,who,style,m) {
			let g = this.grid, i = g.index(x,y,z);
			g.mat[i] = m === undefined ? Mat.OPEN : m;
			g.style[i] = style;
			this.owner[i] = who;
		}

		// Each room a hollow box at its floor, its ledges on their spots. Ledges and ladders are worked
		// out in the room's frame (local cells and blocks), then put in the world by blockAt.
		rooms() {
			let g = this.grid, blu = this.blu;
			blu.rooms.forEach( (room,ri) => {
				let at = (lx,ly) => room.blockAt( lx, ly );
				let mine = new Set( room.cells.map( ([x,y]) => cellKey(x,y) ) );
				for( let [cx,cy] of room.cells ) for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let [x,y] = at( cx*U+i, cy*U+j );
					for( let z=room.z ; z<room.z+room.h ; ++z ) this.open( x, y, z, ri, this.style.room );
				}
				room.ledges = [];
				// Every ledge first, then the ladders, so no ladder stands where a ledge comes later.
				for( let s of room.spots ) {
					if( s.height <= 0 || s.on ) continue;	// on the floor, or riding a district's ledge
					let top = room.z + s.height;	// the ledge's top: one stands at top
					// Its solid blocks, bottom to top: a district from the floor, a loggia or balcony only its planks.
					let bottom = BluUpTheWall(s) ? top-1 : room.z;
					for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
						let [x,y] = at( s.x*U+i, s.y*U+j );
						for( let z=bottom ; z<top-1 ; ++z ) g.set( x, y, z, Mat.DAIS );
						g.set( x, y, top-1, Mat.BALCONY );
					}
					// A balcony's front edge: a row of planks on, a block into the cell before it (b24). The
					// prototype keeps that cell the room's free floor; anything there already is a loud error.
					let f = Compass[s.dir], mx = s.x*U+1, my = s.y*U+1;
					let project = s.kind == 'balcony' ? 1 : 0;
					for( let k=-1 ; k<=1 && project ; ++k ) {
						let [x,y] = at( mx-2*f.x + k*Math.abs(f.y), my-2*f.y + k*Math.abs(f.x) );
						if( g.get( x, y, top-1 ) != Mat.OPEN ) throw new Error( 'Greybox: '+room.id+'\'s balcony '+s.id+' projects onto ('+bk(x,y,top-1)+'), which isn\'t open: '+g.get( x, y, top-1 ) );
						g.set( x, y, top-1, Mat.BALCONY );
					}
					room.ledges.push( { spot: s, cell: [ s.x, s.y ], top, bottom, project, ladder: null, ladderLocal: null } );
				}
				for( let ledge of room.ledges ) {
					let s = ledge.spot, top = ledge.top;
					if( s.height <= 1 ) continue;	// a step up
					// The ladder up its face: in front of the ledge's middle block (a balcony's projecting
					// edge's) if that's the room's floor, else beside the ledge along the wall; its blocks
					// open from the floor to the ledge's top, so never under another's ledge or ladder.
					// Local: cell and block in the room's frame; dir the local facing from the ladder to its wall.
					let f = Compass[s.dir], mx = s.x*U+1, my = s.y*U+1, front = 2+ledge.project;
					let tries = [
						{ cell: [ s.x-f.x, s.y-f.y ], block: [ mx-front*f.x, my-front*f.y ], dir: s.dir },
						{ cell: [ s.x+f.y, s.y-f.x ], block: [ mx+2*f.y, my-2*f.x ], dir: (s.dir+3)%4 },
						{ cell: [ s.x-f.y, s.y+f.x ], block: [ mx-2*f.y, my+2*f.x ], dir: (s.dir+1)%4 },
					];
					let clear = (t) => { let [x,y] = at( ...t.block ); for( let z=room.z ; z<top ; ++z ) if( g.get( x, y, z ) != Mat.OPEN ) return false; return true; };
					let t = tries.find( t => mine.has( cellKey(...t.cell) ) && !room.ledges.some( l => l != ledge && l.cell[0] == t.cell[0] && l.cell[1] == t.cell[1] ) && clear(t) );
					if( !t ) { this.notes.push( room.id+'\'s '+s.kind+' '+s.id+' ('+s.height+' up) has no floor of the room before or beside it for a ladder up' ); continue; }
					let [bx,by] = at( ...t.block );
					for( let z=room.z ; z<top ; ++z ) this.open( bx, by, z, ri, this.style.room, Mat[ LadderToward[ worldDir( room, t.dir ) ] ] );
					ledge.ladder = [ bx, by, room.z ];
					ledge.ladderLocal = t.block;
				}
				// Where one stands in the room: the cell nearest its middle that no ledge or ladder takes.
				let cx = room.w/2 - 0.5, cy = room.d/2 - 0.5;
				let taken = ([x,y]) => room.ledges.some( l => ( l.cell[0] == x && l.cell[1] == y ) || ( l.ladderLocal && l.ladderLocal[0] == x*U+1 && l.ladderLocal[1] == y*U+1 ) );
				let free = room.cells.filter( c => !taken(c) ).sort( (a,b) => Math.hypot(a[0]-cx,a[1]-cy) - Math.hypot(b[0]-cx,b[1]-cy) );
				if( !free.length ) throw new Error( 'Greybox: '+room.id+' has no cell of floor free of its ledges' );
				room.standAt = [ ...at( free[0][0]*U+1, free[0][1]*U+1 ), room.z ];
			} );
		}

		// Each hall its width, 3 high, column by column (columns); it opens its rooms' walls at the
		// doorways of the spots it uses.
		halls() {
			let blu = this.blu, g = this.grid;
			blu.halls.forEach( (hall,hi) => {
				for( let c of this.hallCols[hi] ) for( let z=c.feet ; z<c.feet+HallHigh ; ++z ) this.open( c.x, c.y, z, 1000+hi, this.style.hall );
				// What it opens into: a ledge's top or the room's floor, at the spot's height. A spot on
				// another ledge's cell is blocked if that ledge's solid blocks stand in its doorway.
				let path = hall.path;
				for( let [room,s,end] of [ [hall.a,hall.sa,path[0]], [hall.b,hall.sb,path[path.length-1]] ] ) {
					let feet = room.z + s.height, door = room.doorAt(s);
					// The doorway (the prototype's, in the room's wall) must be this hall's: a loud error if
					// the columns above missed it.
					if( this.owner[ g.index( door.x, door.y, end.z ) ] != 1000+hi ) throw new Error( 'Greybox: '+hall.id+'\'s doorway into '+room.id+' at its spot '+s.id+' ('+bk(door.x,door.y,end.z)+') isn\'t in the hall\'s blocks (columns)' );
					for( let ledge of room.ledges ) {
						if( ledge.spot == s || ledge.cell[0] != s.x || ledge.cell[1] != s.y ) continue;
						if( ledge.bottom < feet+HallHigh && ledge.top > feet ) this.notes.push( hall.id+' meets '+room.id+' at '+s.kind+' '+s.id+' ('+s.height+' up), on the cell of its '+ledge.spot.kind+' '+ledge.spot.id+' ('+ledge.spot.height+' up): the ledge stands in its doorway' );
					}
					if( end.z != feet ) this.notes.push( hall.id+' arrives at '+room.id+'.'+s.id+' at '+end.z+', not the spot\'s '+feet );
				}
			} );
		}

		// A few torches on each room's walls, at head height, away from doorways and ledges; one every
		// few hall units on a side wall.
		torches() {
			let g = this.grid, blu = this.blu;
			let wallBeside = (x,y,z) => Compass.some( c => g.get(x+c.x,y+c.y,z) == Mat.VOID );
			blu.rooms.forEach( (room,ri) => {
				let z = room.z + 2;
				let ok = [];
				let ledgeMids = room.ledges.map( l => room.blockAt( l.cell[0]*U+1, l.cell[1]*U+1 ) );
				for( let [cx,cy] of room.cells ) for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let [x,y] = room.blockAt( cx*U+i, cy*U+j );
					if( g.get(x,y,z) != Mat.OPEN || !wallBeside(x,y,z) ) continue;
					// Not over a ledge's top or a doorway: no hall's block within 2.
					if( ledgeMids.some( ([lx,ly]) => Math.abs( x-lx ) <= 2 && Math.abs( y-ly ) <= 2 ) ) continue;
					let nearHall = false;
					for( let dx=-2 ; dx<=2 && !nearHall ; ++dx ) for( let dy=-2 ; dy<=2 && !nearHall ; ++dy ) for( let dz=-3 ; dz<=3 ; ++dz ) {
						if( !g.has(x+dx,y+dy,z+dz) ) continue;
						if( this.owner[ g.index(x+dx,y+dy,z+dz) ] >= 1000 ) { nearHall = true; break; }
					}
					if( !nearHall ) ok.push( [x,y] );
				}
				if( !ok.length ) { this.notes.push( room.id+': no wall for a torch' ); return; }
				let want = Math.max( 2, Math.round( room.cells.length/CellsPerTorch ) );
				// Spread out: each next the one farthest from those chosen.
				let chosen = [ ok[0] ];
				while( chosen.length < Math.min( want, ok.length ) ) {
					let best = null, bestD = -1;
					for( let c of ok ) { let d = Math.min( ...chosen.map( q => Math.hypot( c[0]-q[0], c[1]-q[1] ) ) ); if( d > bestD ) { bestD = d; best = c; } }
					chosen.push( best );
				}
				for( let [x,y] of chosen ) this.open( x, y, z, ri, this.style.room, Mat.TORCH );
			} );
			blu.halls.forEach( (hall,hi) => {
				let side = 1 + ((hall.width-U) >> 1);	// the side block's distance from the middle
				hall.path.forEach( (p,n) => {
					if( n % HallTorchEvery != 2 || p.stair || n == hall.path.length-1 ) return;
					// The side block of the unit's middle row, left of the way it goes.
					let f = Compass[p.dir], x = p.cx - side*f.y, y = p.cy + side*f.x, z = p.z+1;
					if( g.get(x,y,z) == Mat.OPEN && wallBeside(x,y,z) ) this.open( x, y, z, 1000+hi, this.style.hall, Mat.TORCH );
				} );
			} );
		}

		// The carving the game reads, as the Massive's (js/massive.js, carve): sealed, walked, checked.
		carve(options) {
			let blu = this.blu, g = this.grid;
			let c = this.carving = Object.create( Carving.prototype );
			c.grid = g;
			c.palette = CarvePalettes[this.plan];
			c.story = { seed: this.seed, plan: { name: this.plan, dilapidated: false }, rng: (...parts) => { let r = new Random.PseudoGenerator(); r.seed( mixSeed( this.seed, this.plan, 'greybox', ...parts ) ); return r; } };
			// The rooms, as the overview labels them (js/overview.js, makeLabels) and the monsters read
			// them (none: no dressing). One level: the overview shows it all.
			let rooms = {};
			for( let room of blu.rooms ) rooms[room.id] = { beat: room.beat, z0: 0, dress: { monsters: [], loot: [] }, standAt: room.standAt };
			c.layout = { plan_: { rooms: this.plan }, rooms: rooms, halls: {} };
			let natural = this.plan == 'cave';
			c.styles = [ c.resolve( { place: 'hall' } ), c.resolve( { place: 'room', natural: natural } ) ];
			c.seal();
			// The overview's cut: each room's walls cut half way up, each hall's at its head.
			for( let i=0 ; i<g.mat.length ; ++i ) {
				if( !isOpen( g.mat[i] ) ) continue;
				let o = this.owner[i];
				if( o < 0 ) throw new Error( 'Greybox: an open block at ('+bk(...g.coords(i))+') that no room or hall opened' );
				let room = o < 1000 ? blu.rooms[o] : null;
				g.cut[i] = room ? room.z + Math.min( 4, Math.ceil( room.h/2 ) ) : g.coords(i)[2] + 2;
				g.level[i] = 0;
			}
			let entry = blu.rooms[0];
			if( entry.beat.role != 'entry' ) throw new Error( 'Greybox: the prototype\'s first room is '+entry.id+', a '+entry.beat.role+', not the entry' );
			let out = blu.halls.find( h => h.a == entry );
			if( !out ) throw new Error( 'Greybox: no hall leaves the entry '+entry.id );
			let door = entry.doorAt( out.sa ), [sx,sy] = entry.standAt;
			let waypoints = [];
			for( let room of blu.rooms ) waypoints.push( { at: room.standAt, what: room.id+'\'s middle' } );
			for( let hall of blu.halls ) {
				let p = hall.path[0], q = hall.path[hall.path.length-1];
				waypoints.push( { at: [ p.cx, p.cy, p.z ], what: hall.id+'\'s start, by '+hall.a.id } );
				waypoints.push( { at: [ q.cx, q.cy, q.z ], what: hall.id+'\'s end, by '+hall.b.id } );
			}
			Object.assign( c, {
				spawn: entry.standAt, spawnYaw: Math.atan2( door.x - sx, door.y - sy ),
				waypoints: waypoints,
				niches: [], fleshIn: {}, columns: {}, chasms: [], doors: [], barred: [], pull: null, river: null, rift: null,
				lights: [0,0,0,0,0], lightsOut: 0, unlit: [], trapSites: [],
				greybox: this,
			} );
			c.standIn = (room) => room.standAt;
			c.keyItems = () => [];
			c.markers = () => [];
			c.levels = () => [ 0, 0 ];
			c.whose = (x,y,z) => this.whose(x,y,z);
			c.text = () => this.text();
			c.problems = null;
			try { c.check(); }
			catch( e ) {
				if( !(options && options.lookAnyway) ) throw e;
				c.problems = e.message;
			}
		}

		// Which room or hall opened a block, or is beside it, for the walk check's messages.
		whose(x,y,z) {
			let g = this.grid;
			for( let r=0 ; r<=1 ; ++r ) for( let dx=-r ; dx<=r ; ++dx ) for( let dy=-r ; dy<=r ; ++dy ) for( let dz=-r ; dz<=r ; ++dz ) {
				if( !g.has(x+dx,y+dy,z+dz) ) continue;
				let o = this.owner[ g.index(x+dx,y+dy,z+dz) ];
				if( o < 0 ) continue;
				if( o < 1000 ) return 'in '+this.blu.rooms[o].id;
				let hall = this.blu.halls[o-1000];
				// Its unit: the one whose middle is nearest (a stretch's blocks are their end unit's).
				let n = 0, best = 1e9;
				hall.path.forEach( (p,k) => { let d = Math.max( Math.abs( p.cx-(x+dx) ), Math.abs( p.cy-(y+dy) ) ); if( d < best ) { best = d; n = k; } } );
				return 'in '+hall.id+' (unit '+n+' of '+hall.path.length+', '+hall.a.id+' → '+hall.b.id+')';
			}
			return 'in rock';
		}

		text() {
			let blu = this.blu, c = this.carving, g = this.grid, lines = [];
			let ledges = blu.rooms.reduce( (a,r) => a+r.ledges.length, 0 ), ladders = blu.rooms.reduce( (a,r) => a+r.ledges.filter( l => l.ladder ).length, 0 );
			lines.push( blu.text() );
			lines.push( 'greybox: blocks '+g.sx+'×'+g.sy+'×'+g.sz+', '+c.sealed+' sealing, '+ledges+' ledges ('+ladders+' with a ladder), '+this.ms+' ms' );
			for( let n of this.notes ) lines.push( '  note: '+n );
			if( c.problems ) lines.push( '  walk check: '+c.problems.replace( /\n/g, '\n  ' ) );
			else lines.push( '  walk check: passed: sealed; walking from '+blu.rooms[0].id+' reaches all '+c.checked.waypoints+' waypoints (every room\'s middle, both ends of every hall), '+c.checked.reached+' places walked to; one can walk back from every place' );
			return lines.join('\n');
		}
	}

	return {
		Greybox: Greybox,
	};
});
