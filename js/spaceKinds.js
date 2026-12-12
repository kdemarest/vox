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
	// An organizer stands a space of a kind as one of its own: the Massive, as one of the three spaces round its
	// hub (js/organizeMassive.js, MassiveDistricts, space; Ken, 12 Dec 2026: "maybe we should just make the
	// massive handle taking already sized spaces"). The space sizes itself (its row's size), the organizer finds
	// it room, builds what holds it up and reaches it (holds), and gives it its record and waypoints. (Till 12 Dec
	// 2026 organizers offered slots of open ground for the Finish to fill; Ken: "what is the point of a placement
	// if it appears in only one type of organizer?")
	//
	// A row:
	//   purpose     a Purposes entry (js/purposes.js), which lets its envelope
	//   envelope    carved, built or open (js/compose.js, Envelopes)
	//   deploys     where it goes (js/compose.js, Deploys); 'air': over ground the organizer gives it, raised by over
	//   over        [least, most] blocks from its ground's feet up to the space's own floor's feet
	//   size        { w: [least, most], d: [...], h: [...] }: its box, local x, y, z; odd where it says odd
	//   odd         true: its w and d are odd (a maze's cells and walls)
	//   holds       what holds it up: 'pillars' (pillars of rock under its floor, PillarEvery apart, down
	//               to its ground), or 'ground' (it stands on it)
	//   connectors  [ { kind: 'ladder', to: 'ground' } ]: a ladder from its ground up the outside of
	//               the pillar under its entrance (ctx.entrance) to its floor
	//   headroom    open blocks kept over its box (so one can stand on its walls' tops, or not: its own)
	//   build(ctx)  its blocks (SpaceCtx), its entrance and its waypoints
	//
	// After the build, the space is held to the area's walk check (js/finish.js, walk): its entrance and
	// every waypoint it marks must be walked to from the area's spawn.

	let { Mat, bk, Compass, Piece } = CarveParts;
	let { Envelopes, Deploys } = ComposeParts;
	let PillarEvery = 4;	// blocks between pillars along an edge of a space held up by pillars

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
			headroom: 1,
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
		for( let f of [ 'purpose', 'envelope', 'deploys', 'size', 'holds', 'connectors', 'headroom', 'build' ] ) if( k[f] === undefined ) throw why( 'no '+f );
		let p = Purposes.of( k.purpose );
		if( !Envelopes.includes( k.envelope ) || !p.envelopes.includes( k.envelope ) ) throw why( 'envelope '+k.envelope+': not one of '+Envelopes.join(', ')+' its purpose '+k.purpose+' allows' );
		if( !Deploys.includes( k.deploys ) ) throw why( 'deploys '+k.deploys+', not one of '+Deploys.join(', ') );
		if( k.deploys != 'air' ) throw why( 'deploys '+k.deploys+': only air is built yet (its ground, raised by over)' );
		if( !Array.isArray( k.over ) || k.over.length != 2 || !( k.over[0] >= 2 && k.over[1] >= k.over[0] ) ) throw why( 'over '+JSON.stringify(k.over)+', not [least, most] of 2 blocks or more (room under it to walk)' );
		for( let a of [ 'w', 'd', 'h' ] ) if( !Array.isArray( k.size[a] ) || !( k.size[a][0] >= ( a == 'h' ? 2 : 3 ) && k.size[a][1] >= k.size[a][0] ) ) throw why( 'size.'+a+' '+JSON.stringify(k.size[a])+', not [least, most] of '+( a == 'h' ? '2 (its floor and a layer over it)' : '3' )+' or more' );
		if( k.holds != 'pillars' && k.holds != 'ground' ) throw why( 'holds '+k.holds+', not pillars or ground' );
		if( k.deploys == 'air' && k.holds != 'pillars' ) throw why( 'it deploys in the air, held up by '+k.holds+', not pillars' );
		for( let c of k.connectors ) if( c.kind != 'ladder' || c.to != 'ground' ) throw why( 'connector '+JSON.stringify(c)+': only { kind: ladder, to: ground } is built yet' );
	}

	// What the organizers that stand spaces read (the Massive, beside its hub: js/organizeMassive.js, MassiveDistricts).
	let Spaces = {
		kinds: SpaceKinds,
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
	};

	return {
		SpaceKinds: SpaceKinds,
		Spaces: Spaces,
		SpaceParts: { SpaceCtx, Parts, PillarEvery },
	};
});
