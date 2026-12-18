Module.add('decor',function() {

	// Decor: pieces that dress the dungeon and do nothing, set where each kind's rules put them. Each
	// kind is one entry of DecorKinds, carrying its look and its placement (as the traps' kinds do,
	// js/traps.js, TrapKinds), so the next decor is a new entry. The first is the obelisk (Ken, 2 Dec
	// 2026: "make a new three high piece called the obelisk ... I want to try putting these to the left
	// and right of every door and every entrance where feasible").
	//
	//   Decor.place( carving )	every kind's pieces into the carving's blocks, as materials (Mat,
	//							js/carve.js); the Finish (js/finish.js) calls it once the blocks are cut and before
	//							the walk check, so the check walks round them. Returns carving.decor.
	//   Decor.text( decor )		a line for the carving's summary
	//
	// A kind is { mats, why, sites(carving, fit) }:
	//   mats   its blocks' materials, bottom to top, a block each (each a block, js/dataBlocks.js,
	//          by the palettes' things, js/carve.js, CommonThings);
	//   sites  where it goes: [{ why, at: [[x,y,feet]...] }] in the carving's blocks, each set of
	//          pieces all or none; and [{ why, skipped }] for each place it couldn't go, and why.
	//          fit(x,y,feet) says whether one piece can stand there, or why not.
	//          Or, for a kind whose blocks aren't one stack (the moulding's, one of mats each by how
	//          it faces), [{ why, set: [[x,y,z,mat]...] }]: each block and its material, all set.
	//   whole  optional, for a set kind: true when each set is one piece (a ladder, however many
	//          blocks high), so the summary counts sets; else it counts blocks (the moulding's).
	//   site.fit  optional, for a set: [x,y,feet,high] each, pieces standing in the way, fitted again as
	//          they're set (fit, below), so two of a kind found apart never close a way between them.
	//   band   optional, for a set kind: true when a set is a run of blocks each fine alone (a cornice),
	//          so a kept block (Decor.dress) drops only that block, not the set.
	//
	// Order with the traps: decor first. The traps are placed last of all (the Finish (js/finish.js), trapSites)
	// and a plate needs plain floor under open air (js/traps.js, plateable), so a fire gout's patch in
	// front of a door simply has no plate under an obelisk.
	//
	// Never in the way (Ken: "an obelisk must never block a path"): a piece stands only where the
	// eight blocks round its feet are each level floor with room to stand, or wall, and the level
	// ones beside it (not at its corners) are all joined round it: so any way through its block goes
	// round it instead. The walk check, after, proves it.

	let parts = () => {
		if( typeof CarveParts === 'undefined' ) throw new Error( 'Decor: CarveParts (js/carve.js) isn\'t loaded: load carve.js before placing decor' );
		return CarveParts;
	};

	// The eight blocks round a block, in order round it, the four beside it at the even places.
	let Ring = [ [1,0], [1,1], [0,1], [-1,1], [-1,0], [-1,-1], [0,-1], [1,-1] ];
	let RingKind = new Uint8Array( 8 );	// 0 wall, 1 level floor; reused, as fit runs once per spot
	let WALL = 0, LEVEL = 1;

	// The moulding's (DecorKinds.moulding): its block three over the room's floor, so its top is four up.
	let MouldingUp = 3;
	// The sides a block's wall may be on, each a bit of its mask, as js/dataBlocks.js names them
	// (MouldingSides there): left x-, right x+, front y-, back y+.
	let MouldingSides = [ { x: -1, y: 0, name: 'LEFT' }, { x: 1, y: 0, name: 'RIGHT' }, { x: 0, y: -1, name: 'FRONT' }, { x: 0, y: 1, name: 'BACK' } ];
	// Each mask's material: a run, or an inside corner (an x side and a y side); none for walls on
	// opposite sides.
	let MouldingMat = [];
	MouldingSides.forEach( (s,b) => { MouldingMat[1<<b] = 'MOULDING_'+s.name; } );
	for( let xb=0 ; xb<2 ; ++xb ) for( let yb=2 ; yb<4 ; ++yb ) MouldingMat[ (1<<xb) | (1<<yb) ] = 'MOULDING_'+MouldingSides[xb].name+'_'+MouldingSides[yb].name;
	// The outside corners: the wall diagonal at x,y; the run beside it in x has the wall on its y side
	// (ybit), the one beside it in y on its x side (xbit).
	let MouldingNubs = [];
	for( let xb=0 ; xb<2 ; ++xb ) for( let yb=2 ; yb<4 ; ++yb ) MouldingNubs.push( { x: MouldingSides[xb].x, y: MouldingSides[yb].y, xbit: 1<<xb, ybit: 1<<yb,
		mat: 'MOULDING_NUB_'+MouldingSides[xb].name+'_'+MouldingSides[yb].name } );
	let MouldingNames = MouldingMat.filter( m => m ).concat( MouldingNubs.map( n => n.mat ) );
	// What it runs on: the rooms' rock (as sealed: wall, and the ceiling over a hall's end or the
	// floor under one, beside it at its height) and an ossuary's bonework.
	let MouldingWalls = [ 'WALL', 'CEILING', 'FLOOR', 'BONEWALL', 'SKULLBAND', 'SKULLS' ];
	// And the pillars: a pilaster's faces and a free-standing column's, wrapped as a wall's (Ken,
	// 2 Dec 2026, o15: "give it a try"). A column's block is inset (2/16 each side; js/dataBlocks.js,
	// COLUMN), so moulding laid against it would float off its face: where the band wraps a pillar,
	// the pillar's block at the band's height becomes its capital's stone, a full block (an impost,
	// as a cornice carried across a pilaster has), and the band runs flush on it.
	let MouldingPillars = [ 'COLUMN', 'CAPITAL' ];
	let MouldingImpost = 'CAPITAL';

	// The ladder's (DecorKinds.ladder): % of free-standing columns with one (Ken, 3 Dec 2026: "20%"),
	// and the floors it stands on in front of its column.
	let LadderChance = 20;
	let LadderFloors = [ 'FLOOR', 'RUNNER', 'DAIS' ];

	let DecorKinds = {
		// The obelisk (Ken, 2 Dec 2026): three blocks high, a base, a middle and a top (js/dataBlocks.js,
		// OBELISK_*), "to the left and right of every door and every entrance where feasible. not in the
		// wall for example of the door, but set just in front of it. if there's something blocking one
		// of those obelisks then neither one of them appears". In front means inside the room, the
		// block in from the doorway's lips. Only on the main path and only into worked rooms (Ken,
		// 2 Dec 2026: "spurs no longer get obelisks, only main path"; "only worked rooms, which get a
		// flag saying it is made by people"): a hall of story.main (js/story.js) into a room whose
		// program.worked is true (js/room.js), so none in a cave.
		obelisk: {
			mats: [ 'OBELISK_BASE', 'OBELISK_MIDDLE', 'OBELISK_TOP' ],
			sites(c,fit) {
				let out = [];
				for( let d of c.kit.doorways ) {	// the kit's (js/finish.js, Sites)
					let why = 'beside the door from '+d.hall+' into '+d.room;
					if( !d.mainPath ) { out.push( { why: why, skipped: 'off the main path' } ); continue; }
					if( !d.worked ) { out.push( { why: why, skipped: 'into a room not worked' } ); continue; }
					if( d.cols.length != 3 ) throw new Error( 'Decor: the doorway from '+d.hall+' into '+d.room+' is '+d.cols.length+' wide: an obelisk stands either side of a doorway 3 wide' );
					// A doorway the chasm took (js/rift.js, Pull.unframe): its lips are gone.
					if( d.blocks.some( ([x,y,z]) => !c.frames[ c.grid.index(x,y,z) ] ) ) { out.push( { why: why, skipped: 'the chasm took its doorway' } ); continue; }
					let [sx,sy] = d.into, rx = Math.abs(sy), ry = Math.abs(sx);	// into the room; along the doorway's row
					let [L,M,R] = d.cols;
					// The chasm's pull may part a doorway's columns: then its sides aren't beside its door.
					if( L[0]+rx != M[0] || L[1]+ry != M[1] || M[0]+rx != R[0] || M[1]+ry != R[1] ) { out.push( { why: why, skipped: 'the chasm parted its doorway' } ); continue; }
					let at = [ [ L[0]+sx, L[1]+sy, d.feet ], [ R[0]+sx, R[1]+sy, d.feet ] ];
					let no = fit( ...at[0] ) || fit( ...at[1] );
					out.push( no ? { why: why, skipped: no } : { why: why, at: at } );
				}
				return out;
			},
		},
		// The ladder (Ken, 3 Dec 2026: "put a ladder on 20% of columns", the free-standing pillars in
		// ordinary rooms included, "there are reasons"): on a fifth of the rooms' free-standing columns
		// (a room's columns feature, js/carve.js, carveFeatures; not a pilaster, nor a hall's
		// colonnade), each by the seed, a ladder (js/dataBlocks.js, LADDER_*, on the side its column
		// is) up one face of the column, from the floor to the top of its shaft: under its capital, or
		// the ceiling where the shaft runs up to it. It needn't lead anywhere (Ken's call). Its face
		// is tried in an order the seed shuffles, and taken if it has floor in front and open air all
		// the way up (no obelisk, prop, light or doorway there); none, and the column has none.
		// None in a classical theme (CarvePalettes' classical; Ken, 6 Dec 2026: "we can un-ladder the
		// columns, and make 50% of columns caryatid"): its columns are the dress's (js/classical.js).
		// Order: after the obelisks, which so keep their places, and before the moulding, which so
		// stops at the ladder where its ring crosses it ("something in its way"), leaving its ring
		// open on that face; the ladder runs past the band, against the pillar's impost there.
		ladder: {
			mats: MouldingSides.map( s => 'LADDER_'+s.name ),
			whole: true,
			sites(c) {
				let { Mat, MatName } = parts(), g = c.grid, out = [];
				if( typeof c.palette.classical != 'boolean' ) throw new Error( 'Decor: the theme has no classical (CarvePalettes, js/carve.js)' );
				if( c.palette.classical ) return out;
				let floorOf = new Uint8Array( MatName.length );	// 1: floor a ladder stands on
				for( let m of LadderFloors ) {
					if( Mat[m] === undefined ) throw new Error( 'Decor: the ladder\'s floor '+m+' is no material (Mat, js/carve.js)' );
					floorOf[ Mat[m] ] = 1;
				}
				for( let room of c.kit.rooms ) {	// the kit's (js/finish.js, Sites)
					let id = room.id;
					for( let col of room.pillars ) {
						let r = c.story.rng( 'ladder', id, col.bx, col.by );
						if( !r.chance100( LadderChance ) ) continue;
						let why = 'up a column in '+id;
						let x = col.x, y = col.y, foot = col.feet;
						if( g.get( x, y, foot ) != Mat.CAPITAL || g.get( x, y, foot+1 ) != Mat.COLUMN ) {
							out.push( { why: why, skipped: 'ladder: its column isn\'t whole (the chasm took it?)' } );
							continue;
						}
						let top = foot+1;
						while( g.get( x, y, top+1 ) == Mat.COLUMN ) ++top;	// the shaft's top block
						let sides = Array.shuffle( MouldingSides.slice(), r ), no = null, set = null;
						for( let side of sides ) {
							let lx = x+side.x, ly = y+side.y;
							let fits = (() => {
								if( !g.has( lx, ly, foot-1 ) || !g.has( lx, ly, top ) ) return 'ladder: off the grid';
								if( !floorOf[ g.get( lx, ly, foot-1 ) ] ) return 'ladder: no floor in front';
								for( let z=foot ; z<=top ; ++z ) {
									let m = g.get( lx, ly, z );
									if( m != Mat.OPEN ) return 'ladder: something in front ('+MatName[m]+')';
									if( c.frames[ g.index( lx, ly, z ) ] ) return 'ladder: in a doorway';
								}
								return null;
							})();
							if( fits ) { no = no || fits; continue; }
							// Its block's side the column is on: opposite the step out to it.
							let on = MouldingSides.find( o => o.x == -side.x && o.y == -side.y );
							set = [];
							for( let z=foot ; z<=top ; ++z ) set.push( [ lx, ly, z, 'LADDER_'+on.name ] );
							break;
						}
						out.push( set ? { why: why, set: set } : { why: why, skipped: no } );
					}
				}
				return out;
			},
		},
		// Moulding (Ken, 2 Dec 2026: "around four blocks up, we need moulding on built rooms. do them
		// all for now. I think moulding is an oriented block that has no collision, built from
		// rectangles like the obelisks ... molding same material as obelisks"): a cornice round the
		// walls of every worked room, in the room's air against the wall, its block's top four blocks
		// over the room's floor (MouldingUp). A low room (4 high) has it just under its ceiling, which
		// is where that puts it; were a room lower, under its ceiling still. Its blocks
		// (js/dataBlocks.js, MOULDING_*) are oriented by which sides the wall is on: a run, an inside
		// corner, and an outside corner's nub where the runs either side of a wall's corner meet.
		// A pillar (MouldingPillars) is wall to it: the band wraps a pilaster, inside corners where
		// it leaves the wall and nubs at its front corners, and rings a free-standing column at the
		// same height (four runs and four nubs), the pillar's block there an impost (MouldingImpost).
		// Skipped: a doorway's lips and lintel (no wall to run on), any block not open air (a
		// balcony, a torch: it stops at them), a floor raised to within two blocks under it (a
		// stair, a terrace, a dais: never at head height), and a gap a block wide (walls or pillars
		// both sides: a column a block off the wall, or two a block apart, are ringed only where
		// there's room).
		moulding: {
			mats: MouldingNames.concat( [ MouldingImpost ] ),
			sites(c) {
				let { Mat, MatName } = parts(), g = c.grid, out = [];
				let wall = new Uint8Array( MatName.length );	// 1: a material moulding runs on, 2: a pillar it wraps, looked up
				for( let m of MouldingWalls ) {
					if( Mat[m] === undefined ) throw new Error( 'Decor: the moulding\'s wall '+m+' is no material (Mat, js/carve.js)' );
					wall[ Mat[m] ] = 1;
				}
				for( let m of MouldingPillars ) {
					if( Mat[m] === undefined ) throw new Error( 'Decor: the moulding\'s pillar '+m+' is no material (Mat, js/carve.js)' );
					wall[ Mat[m] ] = 2;
				}
				let wallAt = (x,y,z) => g.has(x,y,z) && wall[ g.get(x,y,z) ] !== 0 && !c.frames[ g.index(x,y,z) ];
				let pillarAt = (x,y,z) => g.has(x,y,z) && wall[ g.get(x,y,z) ] === 2 && !c.frames[ g.index(x,y,z) ];
				for( let room of c.kit.rooms ) {	// the kit's (js/finish.js, Sites)
					let id = room.id, why = 'round '+id;
					if( !room.worked ) { out.push( { why: why, skipped: 'moulding: a room not worked' } ); continue; }
					let cols = room.columns;
					let z = room.feet + Math.min( MouldingUp, room.wallHigh-1 );
					let laid = new Map(), set = [];	// grid index → the sides its wall is on (bits, MouldingSides)
					let wrapped = new Map();	// grid index → [x,y]: each pillar a laid block lies against
					// Whether the column can hold moulding at z: null, or why not.
					let clear = (col) => {
						if( col.feet > z-2 ) return 'moulding: a raised floor under it';
						let m = g.get( col.x, col.y, z );
						if( m != Mat.OPEN ) return 'moulding: something in its way';
						return null;
					};
					for( let k of Object.keys( cols ).sort() ) {	// by its local block, whatever order the carving made them in
						let col = cols[k], mask = 0, door = false;
						if( pillarAt( col.x, col.y, z ) ) continue;	// a pillar itself: the band wraps it, from the blocks round it
						MouldingSides.forEach( (s,b) => {
							let nx = col.x+s.x, ny = col.y+s.y;
							if( wallAt( nx, ny, z ) ) mask |= 1<<b;
							else if( g.has(nx,ny,z) && c.frames[ g.index(nx,ny,z) ] ) door = true;
						} );
						if( !mask ) { if( door ) out.push( { why: why, skipped: 'moulding: a doorway' } ); continue; }
						let no = clear( col );
						if( !no && ( (mask & 3) == 3 || (mask & 12) == 12 ) ) no = 'moulding: a gap a block wide';
						if( no ) { out.push( { why: why, skipped: no } ); continue; }
						set.push( [ col.x, col.y, z, MouldingMat[mask] ] );
						laid.set( g.index( col.x, col.y, z ), mask );
						MouldingSides.forEach( (s,b) => {
							let nx = col.x+s.x, ny = col.y+s.y;
							if( (mask & (1<<b)) && pillarAt( nx, ny, z ) ) wrapped.set( g.index( nx, ny, z ), [ nx, ny ] );
						} );
					}
					// An outside corner: a wall diagonal from an open block with none beside it, and the runs
					// either side of that corner laid, each on the side toward the wall.
					for( let k in cols ) {
						let col = cols[k];
						if( laid.has( g.index( col.x, col.y, z ) ) || clear( col ) ) continue;
						if( MouldingSides.some( s => wallAt( col.x+s.x, col.y+s.y, z ) ) ) continue;
						for( let n of MouldingNubs ) {
							if( !wallAt( col.x+n.x, col.y+n.y, z ) ) continue;
							if( !( laid.get( g.index( col.x+n.x, col.y, z ) ) & n.ybit ) || !( laid.get( g.index( col.x, col.y+n.y, z ) ) & n.xbit ) ) continue;
							set.push( [ col.x, col.y, z, n.mat ] );
							break;
						}
					}
					// Each wrapped pillar's block at the band: its impost, unless it is a capital already
					// (a low room's band is at its pillars' capitals).
					for( let [x,y] of wrapped.values() ) {
						if( g.get( x, y, z ) == Mat.COLUMN ) set.push( [ x, y, z, MouldingImpost ] );
					}
					out.push( { why: why, room: id, set: set } );
				}
				return out;
			},
		},
	};

	// The classical dress (js/classical.js, ClassicalKinds; Ken, 6 Dec 2026), laid by Decor.dress after
	// everything else is placed (js/carve.js, build), the same way as these.
	if( typeof ClassicalKinds == 'undefined' ) throw new Error( 'Decor: no ClassicalKinds: load js/classical.js before js/decor.js (index.html, tools/box.js, the tools\' voxload lists)' );
	for( let name in ClassicalKinds ) if( DecorKinds[name] ) throw new Error( 'Decor: '+name+' is a decor kind and a classical one' );
	// And the caves' formations (js/formations.js; Ken, 13 Dec 2026), laid after the dress (Decor.formations).
	if( typeof FormationKinds == 'undefined' ) throw new Error( 'Decor: no FormationKinds: load js/formations.js before js/decor.js (index.html, tools/box.js, the tools\' voxload lists)' );
	for( let name in FormationKinds ) if( DecorKinds[name] || ClassicalKinds[name] ) throw new Error( 'Decor: '+name+' is a formation and a decor or classical kind' );

	// Lays kinds into the carving's blocks: each kind's sites, set as they come, in order, so a later kind
	// sees an earlier one's blocks (and ctx.placed, what each laid: { kind, why, room, at }; ctx.before,
	// what an earlier lay did, the dress's the decor's). kept(x,y,z):
	// blocks nothing may be set in (the dress's: the spawn, the waypoints, the traps), a site with one
	// skipped whole; null, none.
	let lay = (c,kinds,kept,before) => {
		let { Mat, MatName } = parts(), g = c.grid;
		for( let name in kinds ) for( let m of kinds[name].mats ) {
			if( Mat[m] === undefined ) throw new Error( 'Decor: '+name+'\'s block '+m+' is no material (Mat, js/carve.js)' );
		}
		let placed = [], skipped = {};
		for( let name in kinds ) {
			let kind = kinds[name], kindHigh = kind.mats.length, mats = new Set( kind.mats );
			// Whether a piece of this kind can stand with its feet at x,y,feet, high blocks of it (a kind of
			// stacks: its mats' count): null, or why not.
			let fit = (x,y,feet,high=kindHigh) => {
				if( !g.has(x,y,feet-1) || !g.has(x,y,feet+high-1) ) return 'off the grid';
				let floor = g.get(x,y,feet-1);
				if( floor != Mat.FLOOR && floor != Mat.RUNNER ) return 'no floor ('+MatName[floor]+')';
				for( let z=feet ; z<feet+high ; ++z ) {
					let m = g.get(x,y,z);
					if( m != Mat.OPEN ) return 'something there ('+MatName[m]+')';
					if( c.frames[ g.index(x,y,z) ] ) return 'in a doorway';
				}
				for( let k=0 ; k<8 ; ++k ) {
					let nx = x+Ring[k][0], ny = y+Ring[k][1];
					if( c.climbable(nx,ny,feet) || c.climbable(nx,ny,feet+1) ) return 'climbable rock beside it';
					if( c.solid(nx,ny,feet) && c.solid(nx,ny,feet+1) ) { RingKind[k] = WALL; continue; }
					if( c.solid(nx,ny,feet-1) && !c.solid(nx,ny,feet) && !c.solid(nx,ny,feet+1) ) { RingKind[k] = LEVEL; continue; }
					return 'uneven ground beside it (a step, a pit or water)';
				}
				// The level blocks beside it (even places) must all be in one run of level blocks round it.
				let start = -1;
				for( let k=0 ; k<8 ; ++k ) if( RingKind[k] == WALL ) { start = k; break; }
				if( start < 0 ) return null;	// level all round
				let run = 0, runOf = -1;
				for( let j=1 ; j<=8 ; ++j ) {
					let k = (start+j) % 8;
					if( RingKind[k] == WALL ) { ++run; continue; }
					if( k % 2 == 0 ) {
						if( runOf >= 0 && runOf != run ) return 'it would cut a way past it';
						runOf = run;
					}
				}
				return null;
			};
			for( let site of kind.sites( c, fit, { placed: placed, before: before } ) ) {
				let s = site;
				if( s.skipped ) { skipped[s.skipped] = ( skipped[s.skipped] || 0 ) + 1; continue; }
				if( s.set ) {
					// A piece that stands in the way (s.fit: [x,y,feet,high] each) is fitted again as it's
					// set, since its kind's earlier pieces, set after its sites were found, may now be beside it.
					let no = s.fit && s.fit.map( f => fit( ...f ) ).find( w => w );
					if( no ) { let w = name+': '+no+' (by one just set)'; skipped[w] = ( skipped[w] || 0 ) + 1; continue; }
					if( kept && s.set.some( ([x,y,z]) => kept(x,y,z) ) ) {
						let w = name+': by the spawn, a waypoint or a trap';
						skipped[w] = ( skipped[w] || 0 ) + 1;
						if( !kind.band ) continue;	// a piece, all or none
						s = Object.assign( {}, s, { set: s.set.filter( ([x,y,z]) => !kept(x,y,z) ) } );	// a band, but those blocks
					}
					for( let [x,y,z,m] of s.set ) {
						if( !mats.has(m) ) throw new Error( 'Decor: '+name+' set '+m+', which isn\'t among its mats' );
						g.set( x, y, z, Mat[m] );
					}
					placed.push( { kind: name, why: s.why, room: s.room, at: s.set.map( ([x,y,z]) => [x,y,z] ) } );
					continue;
				}
				for( let [x,y,feet] of s.at ) {
					for( let k=0 ; k<kindHigh ; ++k ) g.set( x, y, feet+k, Mat[ kind.mats[k] ] );
				}
				placed.push( { kind: name, why: s.why, room: s.room, at: s.at } );
			}
		}
		return { placed: placed, skipped: skipped };
	};

	// The blocks a late lay (the dress, the formations) leaves alone: the spawn and the blocks round it, every waypoint
	// and the two over it, and every trap's blocks and those round them, so nothing placed before moves or changes.
	let keptOf = (c,trapSites) => {
		let g = c.grid, keep = new Uint8Array( g.mat.length );
		let hold = (x,y,z,r) => {
			for( let dx=-r ; dx<=r ; ++dx ) for( let dy=-r ; dy<=r ; ++dy ) for( let dz=-r ; dz<=r ; ++dz ) if( g.has( x+dx, y+dy, z+dz ) ) keep[ g.index( x+dx, y+dy, z+dz ) ] = 1;
		};
		if( !c.spawn || !c.waypoints ) throw new Error( 'Decor.dress: no spawn or waypoints: dress after Carving.findSpawn (js/carve.js, build)' );
		if( !Array.isArray( trapSites ) ) throw new Error( 'Decor.dress: no trap sites: dress after Traps.sites (js/carve.js, build)' );
		hold( c.spawn[0], c.spawn[1], c.spawn[2], 1 ); hold( c.spawn[0], c.spawn[1], c.spawn[2]+1, 1 );
		for( let w of c.waypoints ) for( let dz=0 ; dz<=2 ; ++dz ) if( g.has( w.at[0], w.at[1], w.at[2]+dz ) ) keep[ g.index( w.at[0], w.at[1], w.at[2]+dz ) ] = 1;
		for( let t of trapSites ) for( let p of [].concat( t.plates || [], t.nozzle ? [ t.nozzle ] : [], t.button ? [ t.button ] : [], t.wall ? [ t.wall ] : [] ) ) {
			hold( p[0], p[1], p[2]+1, 1 );
		}
		return (x,y,z) => keep[ g.index(x,y,z) ] === 1;
	};

	let Decor = {
		DecorKinds: DecorKinds,
		place(c) {
			return lay( c, DecorKinds, null, [] );
		},
		// The classical dress (js/classical.js), last of all: kept off the spawn and the blocks round it,
		// every waypoint and the two over it, and every trap's blocks and those round them, so nothing
		// placed before moves or changes. The carving walks again after it (js/carve.js, build).
		dress(c,trapSites) {
			if( !c.decor ) throw new Error( 'Decor.dress: no decor: dress after Decor.place (js/carve.js, build)' );
			return lay( c, ClassicalKinds, keptOf( c, trapSites ), c.decor.placed );
		},
		// The caves' formations (js/formations.js), after the dress, kept off the same blocks: all passable, so the walk
		// is the same with them.
		// before: what was laid before them (the decor's and the dress's, where those steps ran: js/finish.js).
		formations(c,trapSites,before) {
			if( !Array.isArray( before ) ) throw new Error( 'Decor.formations: before is '+before+', not what the decor and the dress laid' );
			return lay( c, FormationKinds, keptOf( c, trapSites ), before );
		},
		text(decor,label='decor') {	// label: optional, 'decor' unless the dress's
			if( !decor ) return label+': none placed (a carving build() didn\'t make)';
			let by = {};
			for( let p of decor.placed ) { let k = DecorKinds[p.kind] || ClassicalKinds[p.kind] || FormationKinds[p.kind]; by[p.kind] = ( by[p.kind] || 0 ) + ( k.whole ? 1 : p.at.length ); }
			let skip = Object.keys( decor.skipped ).map( w => decor.skipped[w]+' '+w ).join(', ');
			return label+': '+( Object.keys(by).map( k => by[k]+' '+k ).join(', ') || 'none' )+( skip ? '; not placed: '+skip : '' );
		},
	};

	return {
		Decor: Decor,
		DecorKinds: DecorKinds,
	};
});
