Module.add('spaceKinds',function() {

	// Space kinds (design.md, Kits, K6; Ken, 11 Dec 2026, from Community: "give the AI confident tools,
	// checked well enough that it can't break things"): a space of a new kind (a maze, a shrine, a vault)
	// is one row of SpaceKinds, as a decor is a row of DecorKinds. The row says what the space is for,
	// its envelope, where it deploys, its size, what holds it up and the connectors it needs, and its
	// build(ctx) lays its blocks with a few small verbs in its own frame (SpaceCtx). It never touches the
	// area's grid, never reads an organizer's records, and can't write outside its own box: everything
	// round it (finding room for it, its pillars, its ladder, its record, its waypoints) is done here,
	// from the row's data, the same for every kind.
	//
	// Organizers offer slots (their spaceSlots(carving, comp): what open ground they have room over), and the
	// Finish's spaces step (js/finish.js) fills each with a kind that fits, by its chance, or the kind
	// asked for (options.space, ?space=maze).
	//
	// A slot: { id, space: the id of the space it's in, feet: the z one stands at on its ground, columns:
	// [[x,y]...] of the ground (one stands at feet on each), the carving's blocks }. What's over them is
	// read from the grid: a kind goes only where its whole box and the room round it are open air.
	//
	// A row:
	//   purpose     a Purposes entry (js/purposes.js), which lets its envelope
	//   envelope    carved, built or open (js/compose.js, Envelopes)
	//   deploys     where it goes (js/compose.js, Deploys); 'air': over a slot's ground, raised by over
	//   over        [least, most] blocks from the slot's feet up to the space's own floor's feet
	//   size        { w: [least, most], d: [...], h: [...] }: its box, local x, y, z; odd where it says odd
	//   odd         true: its w and d are odd (a maze's cells and walls)
	//   holds       what holds it up: 'pillars' (pillars of rock under its floor, PillarEvery apart, down
	//               to the slot's ground), or 'ground' (it stands on it)
	//   connectors  [ { kind: 'ladder', to: 'ground' } ]: a ladder from the slot's ground up the outside of
	//               the pillar under its entrance (ctx.entrance) to its floor
	//   chance      % of the slots it fits that it fills, rolled per slot
	//   headroom    open blocks kept over its box (so one can stand on its walls' tops, or not: its own)
	//   build(ctx)  its blocks (SpaceCtx), its entrance and its waypoints
	//
	// After the build, the space is held to the area's walk check (js/finish.js, walk): its entrance and
	// every waypoint it marks must be walked to from the area's spawn.

	let { Mat, bk, Compass, isOpen, Piece } = CarveParts;
	let { Envelopes, Deploys } = ComposeParts;
	let PillarEvery = 4;	// blocks between pillars along an edge of a space held up by pillars
	let Margin = 1;			// open blocks kept round a space's box, beside it, so nothing it stands by walls it in

	// The parts a build may lay (ctx.set), each a carving material (Mat).
	let Parts = { floor: 'FLOOR', wall: 'WALL', open: 'OPEN', light: 'FONT_LARGE' };
	for( let p in Parts ) if( Mat[ Parts[p] ] === undefined ) throw new Error( 'SpaceKinds: part '+p+' is the material '+Parts[p]+', none (Mat, js/carve.js)' );

	// The verbs a kind's build lays its space with, in its own frame: x 0..w-1, y 0..d-1, z 0..h-1, its
	// floor's feet at z 1 (z 0 its floor). It refuses anything outside the box, or a part that isn't one.
	class SpaceCtx {
		constructor(kind,w,d,h,rand) {
			Object.assign( this, { kind: kind, w: w, d: d, h: h, rand: rand } );
			this.piece = new Piece( 'the '+kind, w, d, h, 0 );
			this.entrance = null;	// [x,y]: the edge block one comes in by, at feet 1 (its ladder's top steps off onto it)
			this.waypoints = [];	// { at: [x,y,z], what }
		}
		// Part p (Parts) at x,y,z.
		set(x,y,z,p) {
			if( !Parts[p] ) throw new Error( 'SpaceKinds.'+this.kind+': part '+p+' is not one of '+Object.keys(Parts).join(', ') );
			if( !this.piece.has(x,y,z) ) throw new Error( 'SpaceKinds.'+this.kind+': ('+bk(x,y,z)+') is outside its box, '+this.w+'×'+this.d+'×'+this.h );
			this.piece.set( x, y, z, Mat[ Parts[p] ] );
		}
		// Its floor under the rectangle x0..x1, y0..y1 (inclusive), at z 0.
		floor(x0,y0,x1,y1) { for( let x=x0 ; x<=x1 ; ++x ) for( let y=y0 ; y<=y1 ; ++y ) this.set( x, y, 0, 'floor' ); }
		// A wall at x,y from z 1 up through z top.
		wall(x,y,top) { for( let z=1 ; z<=top ; ++z ) this.set( x, y, z, 'wall' ); }
		// The air at x,y from z 1 up through z top (what a wall had there, gone).
		open(x,y,top) { for( let z=1 ; z<=top ; ++z ) this.set( x, y, z, 'open' ); }
		// The way in: edge block x,y at feet 1, open, its floor under it.
		enter(x,y) {
			if( x != 0 && y != 0 && x != this.w-1 && y != this.d-1 ) throw new Error( 'SpaceKinds.'+this.kind+': its entrance ('+x+','+y+') is not on its edge' );
			this.entrance = [x,y];
		}
		// A place walking must reach (the walk check holds it to it): x,y at feet z.
		waypoint(x,y,z,what) {
			if( !this.piece.has(x,y,z) ) throw new Error( 'SpaceKinds.'+this.kind+': its waypoint '+what+' at ('+bk(x,y,z)+') is outside its box' );
			this.waypoints.push( { at: [x,y,z], what: what } );
		}
	}

	let SpaceKinds = {
		// A maze one block thick (Ken, 11 Dec 2026, K6's test case: "a maze one block thick, inside a
		// Massive, raised six blocks above any floor"; 12 Dec 2026: "the maze is meant to be a maze floor
		// only, no walls"): a floor of ways a block wide in the air, nothing between them, a perfect maze
		// (every cell reached one way only: a backtracker over its cells), its way in on an edge and its
		// heart, a font lit, in the middle, which walking must reach. A misstep is a fall to the ground
		// below; a gap between two ways is a block, so a leap may cut across.
		maze: {
			purpose: 'maze', envelope: 'open', deploys: 'air', over: [6,6],
			size: { w: [11,17], d: [11,17], h: [2,2] }, odd: true,
			holds: 'pillars', connectors: [ { kind: 'ladder', to: 'ground' } ],
			chance: 50, headroom: 1,
			build(ctx) {
				let { w, d, rand } = ctx, cw = (w-1) >> 1, cd = (d-1) >> 1;
				let way = (x,y) => ctx.floor( x, y, x, y );
				let seen = new Uint8Array( cw*cd ), stack = [ [ cw >> 1, cd >> 1 ] ];
				seen[ (cw >> 1)*cd + (cd >> 1) ] = 1;
				while( stack.length ) {
					let [cx,cy] = stack[ stack.length-1 ];
					way( 2*cx+1, 2*cy+1 );
					let next = Compass.filter( c => cx+c.x >= 0 && cy+c.y >= 0 && cx+c.x < cw && cy+c.y < cd && !seen[ (cx+c.x)*cd + cy+c.y ] );
					if( !next.length ) { stack.pop(); continue; }
					let c = next[ rand.intRange( 0, next.length ) ], nx = cx+c.x, ny = cy+c.y;
					seen[ nx*cd + ny ] = 1;
					way( 2*cx+1+c.x, 2*cy+1+c.y );
					stack.push( [nx,ny] );
				}
				// The heart: its middle cell and the eight round it floored, a font at its centre.
				let hx = 2*(cw >> 1)+1, hy = 2*(cd >> 1)+1;
				ctx.floor( hx-1, hy-1, hx+1, hy+1 );
				ctx.set( hx, hy, 1, 'light' );
				ctx.waypoint( hx+1, hy, 1, 'the maze\'s heart' );
				// The way in: on the south edge, before a cell of its first row, chosen by the seed.
				let ex = 2*rand.intRange( 0, cw )+1;
				way( ex, 0 );
				ctx.enter( ex, 0 );
			},
		},
	};

	// Each row checked once, as loaded: what it says is what the steps after read.
	for( let name in SpaceKinds ) {
		let k = SpaceKinds[name], why = (s) => new Error( 'SpaceKinds.'+name+': '+s+' (js/spaceKinds.js)' );
		for( let f of [ 'purpose', 'envelope', 'deploys', 'size', 'holds', 'connectors', 'chance', 'headroom', 'build' ] ) if( k[f] === undefined ) throw why( 'no '+f );
		let p = Purposes.of( k.purpose );
		if( !Envelopes.includes( k.envelope ) || !p.envelopes.includes( k.envelope ) ) throw why( 'envelope '+k.envelope+': not one of '+Envelopes.join(', ')+' its purpose '+k.purpose+' allows' );
		if( !Deploys.includes( k.deploys ) ) throw why( 'deploys '+k.deploys+', not one of '+Deploys.join(', ') );
		if( k.deploys != 'air' ) throw why( 'deploys '+k.deploys+': only air is built yet (a slot\'s ground, raised by over)' );
		if( !Array.isArray( k.over ) || k.over.length != 2 || !( k.over[0] >= 2 && k.over[1] >= k.over[0] ) ) throw why( 'over '+JSON.stringify(k.over)+', not [least, most] of 2 blocks or more (room under it to walk)' );
		for( let a of [ 'w', 'd', 'h' ] ) if( !Array.isArray( k.size[a] ) || !( k.size[a][0] >= ( a == 'h' ? 2 : 3 ) && k.size[a][1] >= k.size[a][0] ) ) throw why( 'size.'+a+' '+JSON.stringify(k.size[a])+', not [least, most] of '+( a == 'h' ? '2 (its floor and a layer over it)' : '3' )+' or more' );
		if( k.holds != 'pillars' && k.holds != 'ground' ) throw why( 'holds '+k.holds+', not pillars or ground' );
		if( k.deploys == 'air' && k.holds != 'pillars' ) throw why( 'it deploys in the air, held up by '+k.holds+', not pillars' );
		for( let c of k.connectors ) if( c.kind != 'ladder' || c.to != 'ground' ) throw why( 'connector '+JSON.stringify(c)+': only { kind: ladder, to: ground } is built yet' );
		if( !( k.chance >= 0 && k.chance <= 100 ) ) throw why( 'chance '+k.chance+', not 0..100' );
	}

	// Filling slots (the Finish's spaces step).
	let Spaces = {
		kinds: SpaceKinds,
		// Each slot, filled by one kind that fits by its chance, or by the kind asked for (asked, optional:
		// options.space) in the first slot it fits, a loud error where it fits none. What was built, each
		// { kind, slot, box, entrance, ladder }; carving.spacesLeft says, per slot, what was tried and why
		// none went in.
		fill(c,comp,slots,asked) {
			if( asked !== undefined && !SpaceKinds[asked] ) throw new Error( 'Spaces: no space kind '+asked+' (SpaceKinds, js/spaceKinds.js): '+Object.keys(SpaceKinds).join(', ') );
			let built = [], left = [];
			for( let slot of slots ) {
				for( let f of [ 'id', 'space', 'feet', 'columns' ] ) if( slot[f] === undefined ) throw new Error( 'Spaces: a slot of organizer '+comp.spec.organizer+' has no '+f+' ('+JSON.stringify( Object.keys(slot) )+'; js/spaceKinds.js says what a slot is)' );
				let rand = c.story.rng( 'spaces', slot.id ), names = asked !== undefined ? ( built.length ? [] : [ asked ] ) : Object.keys( SpaceKinds );
				for( let name of names ) {
					if( asked === undefined && rand.intRange( 0, 100 ) >= SpaceKinds[name].chance ) { left.push( slot.id+': '+name+' not rolled' ); continue; }
					let b = this.build( c, comp, slot, name, rand );
					if( typeof b == 'string' ) { left.push( slot.id+': '+name+' '+b ); continue; }
					built.push( b );
					break;
				}
			}
			if( asked !== undefined && !built.length ) throw new Error( 'Spaces: the '+asked+' asked for (options.space, ?space=) fits no slot: '+left.join('; ') );
			c.spacesLeft = left;
			return built;
		},
		// Kind name built in slot: a size and a place that fit (the largest first, the place by rand), its
		// blocks, pillars and ladder written into the carving's grid, its record and connector put in comp,
		// its waypoints added to the carving's. A string, why it fits nowhere, where it doesn't.
		// What fits: every column under it and Margin round it the slot's ground, open from a block under
		// its floor to its headroom (what stands lower on the ground, a font, rubble, a broken column,
		// stays under it); its pillars' and its ladder's columns open from the ground up.
		build(c,comp,slot,name,rand) {
			let k = SpaceKinds[name], g = c.grid, feet = slot.feet;
			let ground = new Set( slot.columns.map( ([x,y]) => x+','+y ) );
			// Open air at x,y from z0 through z1, over ground of the slot's.
			let clear = (x,y,z0,z1) => {
				if( !ground.has( x+','+y ) ) return false;
				for( let z=z0 ; z<=z1 ; ++z ) if( !g.has(x,y,z) || g.get(x,y,z) != Mat.OPEN ) return false;
				return true;
			};
			let sizes = [];
			let range = (a) => { let out = []; for( let v=k.size[a][0] ; v<=k.size[a][1] ; ++v ) if( !k.odd || a == 'h' || v & 1 ) out.push(v); return out; };
			for( let w of range('w') ) for( let d of range('d') ) for( let h of range('h') ) sizes.push( [w,d,h] );
			sizes.sort( (a,b) => b[0]*b[1] - a[0]*a[1] || b[2]-a[2] );
			let over = rand.intRange( k.over[0], k.over[1]+1 ), z = feet+over-1;
			let xs = slot.columns.map( q => q[0] ), ys = slot.columns.map( q => q[1] );
			let X0 = Math.min( ...xs ), X1 = Math.max( ...xs ), Y0 = Math.min( ...ys ), Y1 = Math.max( ...ys );
			for( let [w,d,h] of sizes ) {
				let ctx = new SpaceCtx( name, w, d, h, rand );
				k.build( ctx );
				if( k.connectors.length && !ctx.entrance ) throw new Error( 'SpaceKinds.'+name+': it needs a '+k.connectors[0].kind+' but its build gave no entrance (ctx.enter)' );
				let { pillars, ladder } = this.holds( ctx, w, d );
				let top = z+h-1+k.headroom, probe = new Piece( 'where the '+name+' goes', w, d, 1, 0 );
				// Its box's corner at x,y, turned so its front (local y 0) faces each way: the places that fit.
				let fits = [];
				for( let turns=0 ; turns<4 ; ++turns ) {
					let [ww,dd] = turns & 1 ? [d,w] : [w,d];
					for( let x=X0+Margin ; x+ww+Margin-1<=X1 ; ++x ) for( let y=Y0+Margin ; y+dd+Margin-1<=Y1 ; ++y ) {
						let ok = true;
						for( let u=x-Margin ; u<x+ww+Margin && ok ; ++u ) for( let v=y-Margin ; v<y+dd+Margin && ok ; ++v ) ok = clear( u, v, z-1, top );
						probe.place( x, y, 0, turns );
						for( let [lx,ly] of pillars.concat( ladder ? [ ladder ] : [] ) ) if( ok ) { let [u,v] = probe.world( lx, ly, 0 ); ok = clear( u, v, feet, z-1 ); }
						if( ok ) fits.push( [x,y,turns] );
					}
				}
				if( !fits.length ) continue;
				let [x,y,turns] = fits[ rand.intRange( 0, fits.length ) ];
				return this.lay( c, comp, slot, name, k, ctx, [x,y,z,turns], pillars, ladder );
			}
			return 'fits nowhere: no '+k.size.w[0]+'×'+k.size.d[0]+' of its ground open from '+( over-2 )+' up to '+( over+k.size.h[0]-1+k.headroom )+' with '+Margin+' round, its pillars\' and ladder\'s columns open from the ground';
		},
		// What holds a space built in ctx (w×d) up, in its own frame: its pillars' columns (under its floor
		// on a grid PillarEvery apart, the nearest floored block to each grid point, and under its entrance),
		// and its ladder's column (the one before its entrance, outside it), or null.
		holds(ctx,w,d) {
			let seen = new Set(), pillars = [], at = (lx,ly) => { if( !seen.has( lx+','+ly ) ) { seen.add( lx+','+ly ); pillars.push( [lx,ly] ); } };
			let floored = (lx,ly) => lx >= 0 && ly >= 0 && lx < w && ly < d && ctx.piece.get( lx, ly, 0 ) == Mat.FLOOR;
			for( let gx=0 ; gx<w+PillarEvery-1 ; gx += PillarEvery ) for( let gy=0 ; gy<d+PillarEvery-1 ; gy += PillarEvery ) {
				let px = Math.min( gx, w-1 ), py = Math.min( gy, d-1 ), best = null;
				for( let r=0 ; r<PillarEvery && !best ; ++r ) for( let lx=px-r ; lx<=px+r && !best ; ++lx ) for( let ly=py-r ; ly<=py+r && !best ; ++ly ) if( floored( lx, ly ) ) best = [lx,ly];
				if( best ) at( ...best );
			}
			let ladder = null;
			if( ctx.entrance ) {
				let [ex,ey] = ctx.entrance;
				at( ex, ey );
				ladder = ex == 0 ? [-1,ey] : ex == w-1 ? [w,ey] : ey == 0 ? [ex,-1] : [ex,d];
			}
			return { pillars, ladder };
		},
		// Lays kind k (name), built in ctx, its corner at x,y, its floor at z, turned turns, in slot; its
		// pillars and ladder (holds) under it.
		lay(c,comp,slot,name,k,ctx,[x,y,z,turns],pillars,ladderAt) {
			let g = c.grid, { w, d, h } = ctx;
			let p = ctx.piece.place( x, y, z, turns );
			if( !ctx.piece.mat.some( m => m == Mat.FLOOR ) ) throw new Error( 'SpaceKinds.'+name+': its build laid no floor (ctx.floor)' );
			// Its look: the palette's for a room of its purpose.
			if( c.looks.length == 255 ) throw new Error( 'Spaces: more than 255 looks (BlockGrid.look is a byte)' );
			let look = c.looks.push( c.resolve( { place: 'room', purpose: k.purpose, natural: false } ) ) - 1;
			let put = (wx,wy,wz,m) => { let i = g.index(wx,wy,wz); g.mat[i] = m; g.look[i] = look; };
			for( let lx=0 ; lx<w ; ++lx ) for( let ly=0 ; ly<d ; ++ly ) for( let lz=0 ; lz<h ; ++lz ) {
				let m = p.get( lx, ly, lz );
				if( m != Mat.VOID ) put( ...p.world( lx, ly, lz ), m );
			}
			for( let [lx,ly] of pillars ) {
				let [wx,wy] = p.world( lx, ly, 0 );
				for( let wz=slot.feet ; wz<z ; ++wz ) put( wx, wy, wz, Mat.WALL );
			}
			// Its ladder, on the entrance's pillar, from the ground up to its floor; over its top one steps
			// off onto the entrance.
			let ladder = null;
			if( ladderAt ) {
				let [ax,ay] = p.world( ...ctx.entrance, 0 ), [bx,by] = p.world( ladderAt[0], ladderAt[1], 0 );
				let side = { '-1,0': 'LEFT', '1,0': 'RIGHT', '0,-1': 'FRONT', '0,1': 'BACK' }[ (ax-bx)+','+(ay-by) ];
				if( !side ) throw new Error( 'Spaces: the '+name+'\'s ladder faces ('+(ax-bx)+','+(ay-by)+'), no side' );
				for( let wz=slot.feet ; wz<=z ; ++wz ) {
					if( g.get( bx, by, wz ) != Mat.OPEN ) throw new Error( 'Spaces: the '+name+'\'s ladder at ('+bk(bx,by,wz)+') meets '+CarveParts.MatName[ g.get(bx,by,wz) ]+', not open air (build kept it clear)' );
					put( bx, by, wz, Mat['LADDER_'+side] );
				}
				ladder = { foot: [bx,by,slot.feet], top: [ax,ay,z+1] };
			}
			let id = 'the '+name+' over '+slot.id, box = [ Math.min( p.world(0,0,0)[0], p.world(w-1,d-1,0)[0] ), Math.min( p.world(0,0,0)[1], p.world(w-1,d-1,0)[1] ), z ];
			box.push( box[0] + ( turns & 1 ? d : w ), box[1] + ( turns & 1 ? w : d ), z+h );
			let host = comp.get( slot.space );
			comp.space( { id: id, volume: host.volume, envelope: k.envelope, deploys: k.deploys, purpose: k.purpose, role: null, box: box, piece: p,
				source: { kind: name, slot: slot.id }, builders: host.builders, dwellers: host.dwellers } );
			if( ladder ) comp.connector( { id: id+'\'s ladder', kind: 'ladder', joins: [ slot.space, id ], envelope: null, lock: null, piece: null, source: ladder } );
			if( !c.waypoints ) throw new Error( 'Spaces: the carving has no waypoints to add the '+name+'\'s to (its organizer sets them)' );
			if( ladder ) c.waypoints.push( { at: ladder.top, what: 'the '+name+'\'s way in' } );
			for( let wp of ctx.waypoints ) c.waypoints.push( { at: p.world( ...wp.at ), what: wp.what } );
			return { kind: name, slot: slot.id, id: id, box: box, entrance: ladder && ladder.top, ladder: ladder };
		},
	};

	return {
		SpaceKinds: SpaceKinds,
		Spaces: Spaces,
		SpaceParts: { SpaceCtx, Parts, PillarEvery, Margin },
	};
});
