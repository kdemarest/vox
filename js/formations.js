Module.add('formations',function() {

	// The caves' formations (Ken, 13 Dec 2026: "the trim we have been using, like the molding and the tops of columns ...
	// we need that kind of decoration on the walls of caves. maybe things that look like cave bacon, or flowstone ... even
	// on the floor I think there would be some value with small amounts of rimstone"; "if you use the XY location you can
	// probably still get a nice deterministic result"). What water leaves in a cave as it drips and runs:
	//   flowstone     sheets of calcite flowing down a wall's foot onto the floor, in ripples;
	//   popcorn       knobbly nodules crusting a wall a block up;
	//   cave bacon    thin draperies hanging from where the wall meets the ceiling, folded, banded cream, orange and rust;
	//   stalactites   clusters hanging from the ceiling, and soda straws, thin hollow tubes;
	//   rimstone      little terraced pools on the floor, their rims a tenth of a block high, now and then a cave pearl.
	// (The stalagmites stand as a cave room's prop: js/dataPieces.js, CavePieces.)
	//
	// Every formation is passable (no collision, open to the walk check: js/carve.js, OpenOf): one walks through a
	// drapery's hem and stands in a pool's rim, as Ken asked. So they are laid last (Decor.formations, after the
	// classical dress), kept off the spawn, the waypoints and the traps, and move nothing generation placed.
	//
	// Where: a theme's rooms where no one made it (a room's site natural: js/finish.js, SiteNames), and the caverns round
	// a town, a Massive or a region, on their own rock (SiteNames' cavern; Ken, 13 Dec 2026: "the giant cave around a town
	// or a massive is natural"), at the shares the theme's row asks (CarvePalettes' formations: js/carve.js, { rooms,
	// cavern }, each null for none), times a cavern's wild (a town's folk knock most of it down). Which cells is decided by
	// the cell's own place, hashed with the area's seed and the formation's name (cellRoll), never by a random draw: the
	// same cave has the same formations every time, and nothing else's draws move. A patch's roll and the cell's
	// together give runs along a wall and patches on a floor, not a scatter.
	//
	// A row of Formations: { site, patch, pieces, faces, minHigh, why }:
	//   site     where it goes (SiteFinders): wallFoot (a wall beside the floor), wallMid (a block up it), wallTop (the
	//            last open block under the ceiling, against a wall), ceiling (under the ceiling, off the walls), floor
	//   patch    blocks across a patch: the size of its runs and patches
	//   pieces   its looks (FormationPieces' keys), one per cell by its roll
	//   faces    'wall': its back to the wall it's on; 'any': turned by its roll
	//   minHigh  the least open blocks from floor to ceiling a column needs (stalactites hang over one's head)
	// A theme's formations: { <row>: % of its site's cells }.

	let { b, T, round } = pieceParts;
	let Flow = T('flowstone'), Bacon = T('cave_bacon'), Rim = T('rimstone'), Pool = T('cistern_water'), Pearl = T('quartz'), Drip = T('sandstone');

	// A fixed little generator for the pieces' shapes, so each look is the same every load.
	let shapeRng = (seed) => { let s = seed; return () => { s = ( Math.imul( s, 1103515245 ) + 12345 ) >>> 0; return ( s >>> 8 ) / 16777216; }; };
	// An octagon tapering from bottom (d across at x,y, at z0) to top (at z1): a box and four side boxes (as js/dataPieces.js
	// spire's), so its sides run smooth. A top wider than its bottom hangs (a stalactite).
	let oct = (z0,z1,a,e,tex) => {
		let box = (d,x,y,k0,k1,m0,m1) => [ x-d/2+d*k0, x-d/2+d*k1, y-d/2+d*m0, y-d/2+d*m1 ];
		return [ [ 0.15, 0.85, 0.15, 0.85 ], [ 0, 0.15, 0.3, 0.7 ], [ 0.85, 1, 0.3, 0.7 ], [ 0.3, 0.7, 0, 0.15 ], [ 0.3, 0.7, 0.85, 1 ] ].map( ([k0,k1,m0,m1]) => {
			let [x0,x1,y0,y1] = box( a.d, a.x, a.y, k0, k1, m0, m1 );
			return b( z0, z1, x0, x1, y0, y1, tex, { top: box( e.d, e.x, e.y, k0, k1, m0, m1 ) } );
		} );
	};
	// A spire hanging from z top down len, d0 across at the ceiling, to a blunt tip.
	let hanging = (cx,cy,top,len,d0,tex) => {
		let out = [], n = Math.max( 2, Math.ceil( len/2.5 ) ), at = (f) => ( { d: Math.max( 0.6, d0*Math.pow( 1-f, 0.8 ) ), x: cx, y: cy } );
		for( let k=0 ; k<n ; ++k ) out.push( ...oct( top - len*(k+1)/n, top - len*k/n, at( (k+1)/n ), at( k/n ), tex ) );
		return out;
	};

	// ---- the looks, each drawn with the wall at its back (y 16), as the pieces are (js/dataPieces.js) ----
	// Flowstone: lobes side by side across the block, each a sheet on the wall sloping back into it at its top, and an
	// apron on the floor before it; its lobes' heights and swell by seed.
	let flowstone = (seed) => {
		let r = shapeRng( seed ), out = [], x = 0;
		while( x < 16 ) {
			let w = 2.5 + r()*3, h = 7 + r()*8, d = 1.4 + r()*2.2;
			if( 16-x-w < 2.5 ) w = 16-x;	// no sliver at the block's end: the last lobe takes the rest
			out.push( b( 0, h*0.6, x, x+w, 16-d, 16, Flow, { top: [ x+0.15, x+w-0.15, 16-d*0.8, 16 ] } ) );	// a lobe: swelling at its foot,
			out.push( b( h*0.6, h, x+0.15, x+w-0.15, 16-d*0.8, 16, Flow, { top: [ x+0.5, x+w-0.5, 16-d*0.15, 16 ] } ) );	// rolling back into the wall
			let a = d + 1.5 + r()*2.5;	// the apron, flowing out over the floor
			out.push( b( 0, 0.5+r()*0.5, x+0.4, x+w-0.4, 16-a, 16-d+0.2, Flow, { top: [ x+0.8, x+w-0.8, 16-a+0.8, 16-d+0.2 ] } ) );
			x += w;
		}
		return out;
	};
	// Popcorn: nodules in a crust on the wall, a block up.
	let popcorn = (seed) => {
		let r = shapeRng( seed ), out = [], cx = 4 + r()*8, cz = 5 + r()*6;
		for( let k=0 ; k<16 ; ++k ) {
			let s = 0.8 + r()*1.2, x = Math.max( 0, Math.min( 16-s, cx + (r()-0.5)*11 ) ), z = Math.max( 0, Math.min( 16-s, cz + (r()-0.5)*9 ) );
			out.push( b( z, z+s, x, x+s, 16-s*0.9, 16, r() < 0.5 ? Flow : Rim ) );
		}
		return out;
	};
	// Cave bacon: a drapery under the ceiling, folded back and forth along the wall, its hem waving; banded.
	let bacon = (seed) => {
		let r = shapeRng( seed ), out = [], x = 0.5, fold = 0;
		while( x < 15.5 ) {
			let w = 1.5 + r()*1.5, hem = 0.5 + r()*6, y = fold ? 13.6 : 15.1;	// most of a block long, its hem waving
			if( 15.5-x-w < 1.5 ) w = 15.5-x;	// no sliver at its end
			out.push( b( hem, 16, x, x+w, y, y+0.6, Bacon ) );
			out.push( b( hem+0.6, 16, x+w-0.3, x+w, 13.6, 15.7, Bacon ) );	// the fold's turn to the next
			x += w; fold = 1-fold;
		}
		out.push( b( 15.2, 16, 0, 16, 13.2, 16, Flow ) );	// where it grows from, along the wall's top
		return out;
	};
	// Stalactites: a cluster hanging from a boss on the ceiling; or soda straws, thin tubes.
	let stalactites = (seed) => {
		let r = shapeRng( seed ), out = [ ...round( 10, 15.3, 16, Drip, 8, 8 ) ];
		out.push( ...hanging( 7 + r()*2, 7 + r()*2, 15.3, 12 + r()*3, 6, Drip ) );
		for( let k=0 ; k<3 ; ++k ) out.push( ...hanging( 3.5 + r()*9, 3.5 + r()*9, 15.6, 3 + r()*5, 2.2 + r()*1.5, Drip ) );
		return out;
	};
	let sodaStraws = (seed) => {
		let r = shapeRng( seed ), out = [];
		for( let k=0 ; k<9 ; ++k ) {
			let x = 2 + r()*11.5, y = 2 + r()*11.5, len = 2 + r()*7;
			out.push( b( 16-len, 16, x, x+0.7, y, y+0.7, Flow ), b( 16-len-0.4, 16-len, x+0.1, x+0.6, y+0.1, y+0.6, Pool ) );	// a drop at its end
		}
		return out;
	};
	// Rimstone: a thin flow over the floor and pools on it, each ringed by a rim a tenth of a block high, water standing
	// in it, a cave pearl in one now and then.
	let rimstone = (seed) => {
		let r = shapeRng( seed ), out = [ b( 0, 0.3, 0, 16, 0, 16, Rim ) ];
		let pools = 2 + Math.floor( r()*2 );
		for( let k=0 ; k<pools ; ++k ) {
			let rx = 2.2 + r()*2.3, ry = 1.8 + r()*2, cx = rx + 0.8 + r()*( 14.4 - 2*rx ), cy = ry + 0.8 + r()*( 14.4 - 2*ry ), h = 1 + r()*0.8;	// its rim within the block
			for( let a=0 ; a<14 ; ++a ) {	// the rim, a ring of short stones
				let t = a/14*2*Math.PI, x = cx + Math.cos(t)*rx, y = cy + Math.sin(t)*ry;
				out.push( b( 0.3, 0.3 + h*( 0.8 + 0.2*Math.cos( t*3 ) ), x-0.65, x+0.65, y-0.65, y+0.65, Rim ) );
			}
			out.push( b( 0.3, 0.3 + h*0.7, cx-rx*0.75, cx+rx*0.75, cy-ry*0.75, cy+ry*0.75, Pool ) );
			if( r() < 0.35 ) out.push( b( 0.3 + h*0.7, 0.3 + h*0.7 + 0.7, cx-0.35, cx+0.35, cy-0.35, cy+0.35, Pearl ) );
		}
		return out;
	};
	let one = (parts) => ( { cells: [ { at: [0,0,0], passable: true, parts: parts } ] } );
	let FormationPieces = {
		flowstoneA: one( flowstone( 11 ) ), flowstoneB: one( flowstone( 23 ) ), flowstoneC: one( flowstone( 37 ) ),
		popcornA: one( popcorn( 5 ) ), popcornB: one( popcorn( 9 ) ),
		baconA: one( bacon( 3 ) ), baconB: one( bacon( 17 ) ),
		stalactitesA: one( stalactites( 7 ) ), stalactitesB: one( stalactites( 29 ) ), sodaStraws: one( sodaStraws( 13 ) ),
		rimstoneA: one( rimstone( 2 ) ), rimstoneB: one( rimstone( 19 ) ), rimstoneC: one( rimstone( 31 ) ),
	};
	for( let key in FormationPieces ) buildPiece( 'FormationPieces', key, FormationPieces[key] );

	let Formations = {
		flowstone:	{ site: 'wallFoot', patch: 3, pieces: [ 'flowstoneA', 'flowstoneB', 'flowstoneC' ], faces: 'wall', why: 'flowstone down a wall' },
		popcorn:	{ site: 'wallMid', patch: 2, pieces: [ 'popcornA', 'popcornB' ], faces: 'wall', why: 'popcorn on a wall' },
		bacon:		{ site: 'wallTop', patch: 3, pieces: [ 'baconA', 'baconB' ], faces: 'wall', why: 'cave bacon under the ceiling' },
		stalactites: { site: 'ceiling', patch: 2, minHigh: 3, pieces: [ 'stalactitesA', 'stalactitesB', 'sodaStraws' ], faces: 'any', why: 'stalactites from the ceiling' },
		rimstone:	{ site: 'floor', patch: 4, pieces: [ 'rimstoneA', 'rimstoneB', 'rimstoneC' ], faces: 'any', why: 'rimstone pools on the floor' },
	};
	let Sides4 = [ { x: 0, y: 1 }, { x: 0, y: -1 }, { x: -1, y: 0 }, { x: 1, y: 0 } ];	// a wall's side from its cell; the piece's front faces away from it
	for( let name in Formations ) {
		let f = Formations[name], bad = (why) => new Error( 'Formations.'+name+': '+why+' (js/formations.js)' );
		if( !( f.patch >= 1 ) ) throw bad( 'patch '+f.patch );
		if( f.faces != 'wall' && f.faces != 'any' ) throw bad( 'faces '+f.faces+', not wall or any' );
		for( let p of f.pieces ) if( !FormationPieces[p] ) throw bad( 'no piece '+p+' (FormationPieces)' );
		if( typeof f.why != 'string' ) throw bad( 'no why' );
	}

	// A cell's roll for a formation, 0..1: its place hashed with the area's seed and the formation's name, and a salt.
	let nameHash = (s) => { let h = 2166136261; for( let i=0 ; i<s.length ; ++i ) h = Math.imul( h ^ s.charCodeAt(i), 16777619 ); return h >>> 0; };
	let cellRoll = (seed,name,salt,x,y,z) => {
		let h = ( seed ^ nameHash( name ) ^ Math.imul( salt, 0x27d4eb2d ) ) >>> 0;
		for( let v of [ x, y, z ] ) { h = Math.imul( h ^ ( v | 0 ), 0x85ebca6b ); h ^= h >>> 13; h = Math.imul( h, 0xc2b2ae35 ); h ^= h >>> 16; }
		return ( h >>> 0 ) / 4294967296;
	};

	// Where each kind of site is in a room: its cells, each { x, y, z, wall (the side the wall is on, Sides4's, or
	// null) }, from the room's floor columns (SiteNames' columns) and the blocks round them. c: the carving; col: a column;
	// ceil: the first block over its feet not open (its ceiling); isWall(x,y,z): rock a formation grows on.
	let walls = (c,col,z,isWall) => Sides4.filter( s => isWall( col.x+s.x, col.y+s.y, z ) );
	// Each site: find(c, col, ceil, isWall) its cells; ceiling: it needs rock over the column (hung from it); floor: it
	// needs a floor of Floors under the column (lies on it).
	let SiteFinders = {
		wallFoot:	{ ceiling: false, floor: false, find: (c,col,ceil,isWall) => walls( c, col, col.feet, isWall ).filter( s => isWall( col.x+s.x, col.y+s.y, col.feet+1 ) ).map( s => ( { x: col.x, y: col.y, z: col.feet, wall: s } ) ) },
		wallMid:	{ ceiling: false, floor: false, find: (c,col,ceil,isWall) => ceil - col.feet < 3 ? [] : walls( c, col, col.feet+1, isWall ).map( s => ( { x: col.x, y: col.y, z: col.feet+1, wall: s } ) ) },
		wallTop:	{ ceiling: true, floor: false, find: (c,col,ceil,isWall) => ceil - col.feet < 3 ? [] : walls( c, col, ceil-1, isWall ).filter( s => isWall( col.x+s.x, col.y+s.y, ceil ) ).map( s => ( { x: col.x, y: col.y, z: ceil-1, wall: s } ) ) },
		ceiling:	{ ceiling: true, floor: false, find: (c,col,ceil,isWall) => walls( c, col, ceil-1, isWall ).length ? [] : [ { x: col.x, y: col.y, z: ceil-1, wall: null } ] },
		floor:		{ ceiling: false, floor: true, find: (c,col) => [ { x: col.x, y: col.y, z: col.feet, wall: null } ] },
	};
	for( let name in Formations ) if( !SiteFinders[ Formations[name].site ] ) throw new Error( 'Formations.'+name+': no site '+Formations[name].site+' (SiteFinders, js/formations.js)' );
	let Rocks = [ 'WALL', 'CEILING', 'FLOOR' ];	// what formations grow on (Mat, js/carve.js)
	let Floors = [ 'FLOOR', 'RUNNER' ];	// what rimstone lies on

	// The formations as Decor's kinds (js/decor.js: { mats, sites }), laid by Decor.formations.
	let FormationKinds = {};
	for( let name in Formations ) {
		let f = Formations[name];
		FormationKinds[name] = {
			mats: f.pieces.flatMap( p => Object.values( FormationPieces[p].cells[0].blocks ) ),
			whole: true,
			sites(c) {
				let { Mat, MatName } = CarveParts, g = c.grid, out = [], shares = c.palette.formations;
				if( shares === undefined ) throw new Error( 'Formations: the theme has no formations (CarvePalettes, js/carve.js): { rooms, cavern }, each a share for each or null for none' );
				for( let k of [ 'rooms', 'cavern' ] ) if( shares[k] === undefined ) throw new Error( 'Formations: the theme\'s formations have no '+k+' (CarvePalettes, js/carve.js): a share for each, or null for none' );
				if( !Number.isInteger( c.story.seed ) ) throw new Error( 'Formations: the area\'s seed is '+c.story.seed+', not a whole number (js/story.js)' );
				let rock = new Uint8Array( MatName.length ), floor = new Uint8Array( MatName.length );
				for( let m of Rocks ) rock[ Mat[m] ] = 1;
				for( let m of Floors ) floor[ Mat[m] ] = 1;
				let seed = c.story.seed, site = SiteFinders[f.site];
				// Each place it may grow: a natural room's (its rock's every block) or a cavern's (only its own: SiteNames).
				let places = [];
				if( shares.rooms ) for( let room of c.kit.rooms ) if( room.natural ) places.push( { id: room.id, share: shares.rooms[name], wild: 1, own: null, cols: Object.keys( room.columns ).sort().map( k => room.columns[k] ) } );	// a room someone made: its dress is the moulding's and the classical's
				if( shares.cavern ) for( let cav of c.kit.caverns ) places.push( { id: cav.id, share: shares.cavern[name], wild: cav.wild, own: cav.own, cols: cav.columns } );
				for( let at of places ) {
					if( at.share === undefined ) continue;	// genuinely optional: a theme names only the formations it has
					if( !( at.share > 0 && at.share <= 100 ) ) throw new Error( 'Formations: the theme\'s share of '+name+' is '+at.share+', not a percent' );
					let p = Math.sqrt( at.share*at.wild/100 ), own = at.own;
					let isWall = (x,y,z) => g.has(x,y,z) && rock[ g.get(x,y,z) ] === 1 && !c.frames[ g.index(x,y,z) ] && ( !own || own( x, y, z ) );
					for( let col of at.cols ) {
						let ceil = col.feet;
						if( site.floor && !( floor[ g.get( col.x, col.y, col.feet-1 ) ] && ( !own || own( col.x, col.y, col.feet-1 ) ) ) ) continue;
						while( g.has( col.x, col.y, ceil ) && g.get( col.x, col.y, ceil ) == Mat.OPEN ) ++ceil;
						if( f.minHigh && ceil - col.feet < f.minHigh ) continue;	// genuinely optional: only what hangs over one's head needs a height
						if( site.ceiling && !isWall( col.x, col.y, ceil ) ) continue;	// open sky over it, or a roof someone built: nothing to hang from
						for( let s of site.find( c, col, ceil, isWall ) ) {
							let P = f.patch;
							if( cellRoll( seed, name, 1, Math.floor( s.x/P ), Math.floor( s.y/P ), Math.floor( s.z/P ) ) >= p ) continue;
							if( cellRoll( seed, name, 2, s.x, s.y, s.z ) >= p ) continue;
							if( g.get( s.x, s.y, s.z ) != Mat.OPEN || c.frames[ g.index( s.x, s.y, s.z ) ] ) continue;	// taken (a prop, a light, a doorway)
							let piece = FormationPieces[ f.pieces[ Math.floor( cellRoll( seed, name, 3, s.x, s.y, s.z )*f.pieces.length ) ] ];
							let side = f.faces == 'wall' ? pieceSideFacing( -s.wall.x, -s.wall.y ) : [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ][ Math.floor( cellRoll( seed, name, 4, s.x, s.y, s.z )*4 ) ];
							out.push( { why: f.why+' in '+at.id, room: at.id, set: [ [ s.x, s.y, s.z, piece.cells[0].blocks[side] ] ] } );
						}
					}
				}
				return out;
			},
		};
	}

	return {
		Formations: Formations,
		FormationPieces: FormationPieces,
		FormationKinds: FormationKinds,
	};
});
