Module.add('rift',function() {

	// The chasm (Ken, 30 Nov 2026), a meta feature: called the rift in the code, since rooms' small
	// chasms (js/carve.js, carveFeatures) took the name first. A crack through the whole dungeon,
	// splitting it in two, made by Method B (Pull, below): a line across it, the blocks on its far side
	// pulled apart. Rift holds what any chasm needs: its height (extent), from a head's height over the
	// highest floor to RiftAbove over the dungeon's highest block, and from RiftBelow under its lowest
	// up to a little under the average floor; and its finish, the seal round what it opened and the
	// climbing stone beside it, so one who falls in climbs out (Ken: "d6 yes").
	// Method A, a course from room to room across each room it met with bridges and mending, was set
	// aside on 2 Dec 2026 and deleted in u3 (Ken, 3 Dec 2026, u6: "as is", delete it); ?chasm=A is a
	// loud error naming Method B (js/carve.js).
	// It is cut last, into the finished blocks, so rooms and their furnishing never need to know of
	// it (Ken, 30 Nov 2026: "not making every furnishing chasm and river aware"). The walk check
	// (Carving.check) follows; if it fails, the build throws, saying where, or the game shows it and
	// plays on (the Finish (js/finish.js), lookAnyway).

	let { Mat, MatName, isOpen, hash100, bk, ck, Compass } = CarveParts;
	let { abs, hypot, floor, max, min, PI } = Math;	// here, not looked up as globals per block (slow in Node's vm, tools/voxload.js)

	let RiftLeast = 6;					// blocks from its floor to its top, at least
	let RiftHead = 4;					// blocks over the highest floor its top is, at least: a body (2), and room to climb over a rim
	let RiftAbove = 5, RiftBelow = 5;	// blocks it reaches over the highest block and under the lowest
	let RiftGlow = 8;					// % of its side blocks with glowing moss (Ken: half rooms' chasms' 16)
	// What its cut leaves beside it that turns to climbing stone.
	let Climbable = [ Mat.FLOOR, Mat.WALL, Mat.CEILING, Mat.STEP, Mat.DAIS, Mat.RUNNER, Mat.BALCONY ];
	let ClimbableOf = new Uint8Array( MatName.length );	// the same, looked up (finish asks it per block)
	for( let m of Climbable ) ClimbableOf[m] = 1;
	// The grid's rock over its highest space and under its lowest, beyond its usual margin, for the
	// rift's reach and its seal (the Finish (js/finish.js)), in blocks.
	let RiftMargin = 6;
	let Opened = 32767;	// BlockGrid.cut for the blocks it opens: the overview never cuts round them

	// Every container is a Notable (Ken, 2 Dec 2026: "all containers are notables"; js/play.js, Containers),
	// and a key's plinth.
	let Notable = [ Mat.CHEST, Mat.PLINTH, Mat.BARREL, Mat.CRATE, Mat.SACK, Mat.URN ];
	// as BlockData's notable (js/dataBlocks.js); Carving.toWorld checks they agree

	class Rift {
		constructor(carving) {
			this.c = carving;
			this.g = carving.grid;
		}

		// The rift's height, from the blocks built: [bottom, top].
		extent() {
			let g = this.g, lo = Infinity, hi = -Infinity;
			// One pass by index: each block's height is its index mod the grid's height.
			let mat = g.mat, sz = g.sz;
			for( let i=0 ; i<mat.length ; ++i ) {
				if( mat[i] == Mat.VOID ) continue;
				let z = i % sz + g.z0;
				if( z < lo ) lo = z;
				if( z > hi ) hi = z;
			}
			// How deep and how high, chasm to chasm (Ken, 1 Dec 2026: "a chasm can be 0 to n blocks
			// above the highest normal standing point ... a relatively low roof is possible. further
			// the floor can be fairly high resulting in a range of canyon heights - not all are deep
			// and dramatic"): its top from a head's height over the highest floor one stands on up
			// to RiftAbove over the highest block; its floor from RiftBelow under the lowest block
			// up to a couple of blocks under the rooms' average floor.
			let c = this.c, feet = [];
			for( let id in c.layout.rooms ) feet.push( c.roomFeet( c.layout.rooms[id] ) );
			for( let id in c.layout.halls ) for( let p of c.layout.halls[id].line ) {
				if( !Number.isInteger( p.feet ) ) throw new Error( 'Rift: '+id+'\'s block ('+p.x+','+p.y+') has no feet (js/bluLayout.js, BluDungeon)' );
				feet.push( p.feet );
			}
			let highest = max( ...feet ), average = feet.reduce( (a,b) => a+b, 0 ) / feet.length;
			let rand = c.story.rng( 'rift depth' );
			// Never lower than RiftHead over the highest floor: room to climb over a rim out of it
			// (cistern 6: a low roof left a place one climbed to and never got back from).
			let topLo = highest + RiftHead, topHi = max( topLo, hi + RiftAbove );
			let bottomLo = lo - RiftBelow, bottomHi = max( bottomLo, floor( average ) - 2 );
			this.top = rand.intRange( topLo, topHi+1 );
			this.bottom = min( rand.intRange( bottomLo, bottomHi+1 ), this.top - RiftLeast );
			this.mid = (this.bottom + this.top) / 2;
		}

		// Round the blocks it opened (opened: x, y, z in threes), its seal (as Carving.seal), and its
		// sides climbing stone (as Carving.climbWalls). Every opened block is a block inside the
		// grid's edge (Pull.gap keeps it so), so its neighbours are found by index, unchecked.
		finish(opened) {
			let g = this.g, keep = this.keep;
			let near26 = [], sz = g.sz, sy = g.sy;
			for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
				if( dx || dy || dz ) near26.push( (dx*sy + dy)*sz + dz );
			}
			let mat = g.mat;
			for( let k=0 ; k<opened.length ; k+=3 ) {
				let x = opened[k], y = opened[k+1], z = opened[k+2];
				if( x <= g.x0 || y <= g.y0 || z <= g.z0 || x >= g.x0+g.sx-1 || y >= g.y0+g.sy-1 || z >= g.z0+g.sz-1 ) throw new Error( 'Rift: open at ('+bk(x,y,z)+') reaches the edge of the grid' );
				let i = g.index(x,y,z), look = g.look[i];
				for( let o of near26 ) {
					let n = i+o;
					if( mat[n] != Mat.VOID ) continue;
					// Outside the grid, above its top or below its bottom, is void (BlockGrid.get).
					let up = n%sz == sz-1 ? Mat.VOID : mat[n+1], down = n%sz == 0 ? Mat.VOID : mat[n-1];
					mat[n] = isOpen(up) ? Mat.FLOOR : isOpen(down) ? Mat.CEILING : Mat.WALL;
					g.look[n] = look;
				}
			}
			let near4 = Compass.map( d => (d.x*sy + d.y)*sz );
			for( let k=0 ; k<opened.length ; k+=3 ) {
				let x = opened[k], y = opened[k+1], z = opened[k+2], i = g.index(x,y,z);
				for( let c=0 ; c<4 ; ++c ) {
					let d = Compass[c], n = i + near4[c], m = mat[n];
					if( keep[n] || !ClimbableOf[m] ) continue;
					g.mat[n] = m == Mat.WALL && hash100( x+d.x, y+d.y, z+1000 ) < RiftGlow ? Mat.CLIMB_GLOW : Mat.CLIMB;
				}
			}
		}
	}

	// Chasm Method B (Ken, 2 Dec 2026: "simply choose a single cut line, and pull apart the squares.
	// for example, a chasm running roughly east to west, all northerly squares simply move north four
	// squares. no rearrangement of any squares. no overwriting except one lining of solid squares to
	// make the chasm's climbable edge"). The only method since u3 (Method A, from room to room, deleted).
	//   - One straight line across the whole dungeon, running east–west or north–south, leaning up to
	//     PullTilt off it ("roughly"), through the middle half of the layout. With a river (cut
	//     first, js/river.js), the line runs the way more across the river's.
	//   - Every block on the line's far side (greater y, or greater x) moves PullApart blocks away;
	//     the grid grows by as much. Nothing else moves, and nothing is rearranged.
	//   - The gap is the chasm: open from its floor to its roof (extent), and above
	//     that wherever both sides are open (a room's air goes on over it); rock elsewhere. Its
	//     rock is sealed (finish), and every block beside it that one could climb is
	//     climbing stone (finish): the one lining, with a rib down the gap's edge wherever it hangs
	//     over air (ribs; Ken, 2 Dec 2026, f2). Nothing else is overwritten: no bridges, no
	//     mending; a hall or a door the line cuts is cut, and one climbs down and out; a doorway
	//     it cuts loses its lips and lintel (unframe; Ken, f1).
	//   - Everything the carving knows by grid block moves with its block (columns, niches, the
	//     rooms' chasms, doors, the river's waypoints), and what it works out
	//     from the layout's blocks goes through Carving.pullAt (blockOf, lineStand, markers).
	//
	//   new Pull( carving ).cut( riverWay )	once the river is cut, before the spawn and the walk check
	let PullApart = 4;		// blocks the far side moves (Ken: "move north four squares")
	// A broken bridge across each room it splits (bridges; Ken, 14 Dec 2026: "When a chasm splits a room, I think we need
	// to build a wooden bridge from one side of the Gap to the other. But having said that, skipping two blocks in that
	// process would add some drama for the player had to jump across"): a block wide, its middle BridgeGap blocks gone,
	// a leap (js/play.js, LeapReach) across them.
	let BridgeGap = 2;
	let PullTilt = 20;		// degrees the line may lean off east–west or north–south
	let PullTries = 12;		// lines tried through the main path's rooms, the best kept (Pull.aim)

	class Pull extends Rift {
		// riverWay: the river's way when it leads ([dx,dy], js/river.js, leads), or null.
		cut(riverWay) {
			let c = this.c, g = this.g, rand = c.story.rng( 'rift' );
			this.extent();
			// alongX: the line runs east–west (along x) and the far side moves +y; else north–south, +x.
			this.apart = PullApart;
			let crosses = (cols) => cols.some( ([x,y]) => this.far(x,y) ) && cols.some( ([x,y]) => !this.far(x,y) );
			this.aim( rand, crosses, riverWay );
			// What the line crosses, before anything moves: rooms with columns either side of it.
			this.rooms = Object.keys( c.layout.rooms ).sort().filter( id => crosses( Object.values( c.columns[id] ).map( col => [ col.x, col.y ] ) ) );
			this.halls = Object.keys( c.layout.halls ).sort().filter( id => crosses( c.layout.halls[id].line.map( p => [ p.x, p.y ] ) ) );
			this.move();
			this.unframe();
			this.gap();
			this.ribs();
			this.vines();
			this.bridges();
			return this;
		}
		// Where the line runs and which way (u2, 3 Dec 2026: on the blu's straight spine a line through
		// the layout's middle half, either way, often ran down the spine through every doorway, or
		// crossed only a hall): through a room of the main path past the entry, splitting it, across the
		// way the path goes through that room (its way in to its way out, or to its middle for the
		// climax), so one climbs down and out once; across the river's way instead when the river leads
		// (it runs where most rooms lie, along the path: Ken, 1 Dec 2026, not the same way as the chasm).
		// PullTries lines, each through the middle half of one such room along v, leaning up to
		// PullTilt; the best: one that splits its room, then one that keeps out of the entry (where one
		// starts), then the fewest halls it cuts where they climb (no level floor to climb out from), then the fewest doorways beside its gap (each one unframe would take), then the seed. Sets alongX, middle, at0, tilt, slope, and aimed.
		aim(rand,crosses,riverWay) {
			let c = this.c, main = c.story.main;
			let rooms = main.filter( b => b.kind == 'room' && b !== c.story.entry );
			if( !rooms.length ) throw new Error( 'Pull: the story\'s main path has no room past the entry to cross (js/story.js)' );
			// The middle block of the doorway between room id and hall h.
			let door = (id,h) => {
				let d = c.doorways.find( d => d.room == id && d.hall == h.id );
				if( !d ) throw new Error( 'Pull: no doorway between '+id+' and '+h.id+' (Carving.doorways)' );
				return d.cols[1];
			};
			let entry = Object.values( c.columns[ c.story.entry.id ] ).map( col => [ col.x, col.y ] );
			let best = null;
			for( let k=0 ; k<PullTries ; ++k ) {
				let beat = rooms[ rand.intRange( 0, rooms.length ) ], id = beat.id, cols = c.columns[id];
				if( !cols ) throw new Error( 'Pull: room '+id+' has no block columns (Carving.columns)' );
				let n = main.indexOf( beat ), xy = [], mx = 0, my = 0;
				for( let k2 in cols ) { xy.push( [ cols[k2].x, cols[k2].y ] ); mx += cols[k2].x; my += cols[k2].y; }
				let from = door( id, main[n-1] ), to = main[n+1] ? door( id, main[n+1] ) : [ mx/xy.length, my/xy.length ];
				// alongX: the line runs east–west (along x) and the far side moves +y; else north–south, +x.
				let alongX = riverWay ? abs( riverWay[1] ) > abs( riverWay[0] ) : abs( to[1]-from[1] ) >= abs( to[0]-from[0] );
				let uv = (x,y) => alongX ? [x,y] : [y,x];
				let uLo = Infinity, uHi = -Infinity, vLo = Infinity, vHi = -Infinity;
				for( let [x,y] of xy ) { let [u,v] = uv(x,y); uLo = min( uLo, u ); uHi = max( uHi, u ); vLo = min( vLo, v ); vHi = max( vHi, v ); }
				let aim = { aimed: id, alongX: alongX, middle: ( uLo + uHi + 1 ) / 2, at0: vLo + rand.floatRange( 0.25, 0.75 ) * ( vHi - vLo + 1 ), tilt: rand.floatRange( -PullTilt, PullTilt ) };
				aim.slope = Math.tan( aim.tilt * PI/180 );
				Object.assign( this, aim );
				let near = 0;
				for( let d of c.doorways ) if( d.cols.some( ([x,y]) => { let [u,v] = uv(x,y), L = this.line(u); return v >= L-1 && v <= L; } ) ) near += 1;
				// A hall cut where it climbs leaves no level floor either side to climb down and out from (ruined
				// 9, once halls stepped a block at a time): each such cut costs more than a doorway.
				let stairCut = 0;
				for( let hid in c.layout.halls ) {
					let l = c.layout.halls[hid].line;
					for( let k=1 ; k<l.length ; ++k ) {
						if( this.far( l[k-1].x, l[k-1].y ) == this.far( l[k].x, l[k].y ) ) continue;
						let near3 = l.slice( Math.max( 0, k-4 ), k+4 );
						if( near3.some( q => q.feet != l[k].feet ) ) ++stairCut;
					}
				}
				aim.score = ( crosses( xy ) ? 0 : 1000 ) + ( crosses( entry ) ? 100 : 0 ) + 30*stairCut + 10*near + rand.floatRange( 0, 1 );
				if( !best || aim.score < best.score ) best = aim;
			}
			delete best.score;
			Object.assign( this, best );
		}
		// The line at u (x, running east–west; else y): the first v (y; else x) on its far side.
		line(u) { return floor( this.at0 + this.slope * ( u + 0.5 - this.middle ) ); }
		// Whether block column x,y, before the pull, lies on the far side.
		far(x,y) { return this.alongX ? y >= this.line(x) : x >= this.line(y); }
		// A block column's place after the pull, from its place before.
		at(x,y) {
			if( !this.far(x,y) ) return [ x, y ];
			return this.alongX ? [ x, y+this.apart ] : [ x+this.apart, y ];
		}
		// A block column's place before the pull, from its place after; null in the gap.
		back(x,y) {
			let [u,v] = this.alongX ? [x,y] : [y,x], cut = this.line(u);
			if( v >= cut && v < cut+this.apart ) return null;
			if( v >= cut ) v -= this.apart;
			return this.alongX ? [ u, v ] : [ v, u ];
		}

		// The grid, pulled apart: a new grid PullApart wider, each column copied to its place.
		move() {
			let c = this.c, g = this.g, P = this.apart;
			// Its floor's seal and its roof's within the grid, a block inside its edge (Rift.finish).
			let z0 = Math.min( g.z0, this.bottom-2 ), z1 = Math.max( g.z0+g.sz-1, this.top+2 );
			let n = new BlockGrid( g.x0, g.y0, z0, g.sx + ( this.alongX ? 0 : P ), g.sy + ( this.alongX ? P : 0 ), z1-z0+1 );
			let frames = new Uint8Array( n.mat.length ), sz = g.sz;
			for( let x=g.x0 ; x<g.x0+g.sx ; ++x ) for( let y=g.y0 ; y<g.y0+g.sy ; ++y ) {
				let i = g.index(x,y,g.z0), [nx,ny] = this.at(x,y), j = n.index(nx,ny,g.z0);
				for( let a of [ 'mat', 'cut', 'floor', 'look', 'flow' ] ) n[a].set( g[a].subarray( i, i+sz ), j );
				frames.set( c.frames.subarray( i, i+sz ), j );
			}
			c.grid = this.g = n;
			c.frames = frames;
			// What the carving knows by grid block moves with its block.
			let move = (b) => { [ b[0], b[1] ] = this.at( b[0], b[1] ); };
			for( let id in c.columns ) for( let k in c.columns[id] ) { let col = c.columns[id][k]; [ col.x, col.y ] = this.at( col.x, col.y ); }
			for( let ch of c.chasms ) move( ch );
			for( let { blocks } of c.niches ) blocks.forEach( move );
			for( let d of c.doors ) d.blocks.forEach( move );
			for( let d of c.doorways ) { d.cols.forEach( move ); d.blocks.forEach( move ); }
			if( c.river ) {
				for( let w of c.river.waypoints || [] ) move( w.at );
				if( c.river.teleport ) move( c.river.teleport );
			}
			c.pull = this;
		}

		// The gap: open from the floor to the roof, and over that where both its sides are open;
		// sealed, and lined with climbing stone (finish).
		gap() {
			let g = this.g, P = this.apart, opened = [], rock = [];
			let [uLo,uHi] = this.alongX ? [ g.x0, g.x0+g.sx-1 ] : [ g.y0, g.y0+g.sy-1 ];
			let [vLo,vHi] = this.alongX ? [ g.y0, g.y0+g.sy-1 ] : [ g.x0, g.x0+g.sx-1 ];
			let xy = (u,v) => this.alongX ? [u,v] : [v,u];
			for( let u=uLo+1 ; u<uHi ; ++u ) {
				let cut = this.line(u);
				let [sx,sy] = xy( u, cut-1 ), [nx,ny] = xy( u, cut+P );
				for( let v=max( cut, vLo+1 ) ; v<=min( cut+P-1, vHi-1 ) ; ++v ) {
					let [x,y] = xy(u,v);
					for( let z=g.z0+1 ; z<g.z0+g.sz-1 ; ++z ) {
						let s = g.get(sx,sy,z), n = g.get(nx,ny,z), i = g.index(x,y,z);
						if( !( z >= this.bottom && z <= this.top ) && !( isOpen(s) && isOpen(n) ) ) { rock.push(i); continue; }
						g.mat[i] = Mat.OPEN;
						g.cut[i] = Opened;
						g.floor[i] = z;
						g.look[i] = s != Mat.VOID ? g.look[ g.index(sx,sy,z) ] : n != Mat.VOID ? g.look[ g.index(nx,ny,z) ] : 0;
						opened.push( x, y, z );
					}
				}
			}
			// The gap's rock beside open space is sealed: where the line leans, a column's gap is
			// beside the next column's blocks that didn't move, a room's air over the roof among them.
			let mat = g.mat, sz = g.sz;
			for( let i of rock ) {
				let [x,y,z] = g.coords(i), look = -1;
				for( let dx=-1 ; dx<=1 && look < 0 ; ++dx ) for( let dy=-1 ; dy<=1 && look < 0 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
					if( isOpen( g.get(x+dx,y+dy,z+dz) ) ) { look = g.look[ g.index(x+dx,y+dy,z+dz) ]; break; }
				}
				if( look < 0 ) continue;
				mat[i] = isOpen( mat[i+1] ) ? Mat.FLOOR : isOpen( mat[i-1] ) ? Mat.CEILING : Mat.WALL;	// the gap is inside the grid's top and bottom
				g.look[i] = look;
			}
			this.opened = opened.length/3;
			this.keep = new Uint8Array( g.mat.length );	// finish's: nothing kept from the lining
			this.finish( opened );
		}

		// A doorway (js/carve.js, hallDoorways) the line cuts, or whose row the gap is beside (Ken,
		// 2 Dec 2026, f1: "yes, take the lips and lintel with it"): its lips and lintel go, back to
		// the hall's open air they were, as if the doorway were plain wall the chasm cut through;
		// the gap's lining (finish) follows as usual. (Sewer 74: the line cut SH0's doorway, and a
		// lip left standing on the far side, three high and lined, filled the one place one could
		// climb out.)
		unframe() {
			let c = this.c, g = this.g;
			this.unframed = [];
			this.unframedCols = [];	// [x,y] each taken doorway's columns: vines keep clear of them
			let inGap = (x,y) => this.back(x,y) === null;
			for( let d of c.doorways ) {
				let sides = d.cols.map( ([x,y]) => {
					let b = this.back(x,y);
					if( !b ) throw new Error( 'Pull: '+d.hall+'\'s doorway into '+d.room+' has its column ('+x+','+y+') in the gap, where nothing moves to' );
					return this.far( b[0], b[1] );
				} );
				let cut = sides.some( s => s != sides[0] );
				let beside = d.cols.some( ([x,y]) => Compass.some( e => inGap( x+e.x, y+e.y ) ) );
				if( !cut && !beside ) continue;
				for( let [x,y,z,look] of d.blocks ) {
					let i = g.index(x,y,z);
					if( !c.frames[i] || isOpen( g.mat[i] ) ) throw new Error( 'Pull: '+d.hall+'\'s doorway into '+d.room+' at ('+bk(x,y,z)+') is '+MatName[ g.mat[i] ]+( c.frames[i] ? '' : ', unmarked' )+', not its lip or lintel (js/carve.js, hallDoorways; something after it changed it)' );
					g.mat[i] = Mat.OPEN;
					g.look[i] = look;
					c.frames[i] = 0;
				}
				this.unframed.push( d.hall+' into '+d.room );
				this.unframedCols.push( ...d.cols );
			}
		}

		// A cut edge hanging over open air (Ken, 2 Dec 2026, f2, option a): where the line cuts a
		// hall or a room right over another space (a room, a hall, the river's channel), the gap is
		// open on both sides under it and has no lining there, so the climbing stone at the upper
		// one's cut edge hangs over air, and nothing reaches it from below (deep 71, with the loop back HB it had then: HB's edge over
		// R5). So a rib one block wide runs down the gap's edge column, beside that side, from the
		// bottom of the lining to the floor below (that side's, which the lining covers, or the
		// chasm's own): climbing stone standing in the gap's edge, part of the one lining.
		//   - It hangs: the side's block is climbing stone, the gap beside it open, and under both
		//     open air.
		//   - It leads somewhere: the lining's run goes up to a space on that side (the upper hall
		//     or room, its cut floor); a ceiling's lining, running up to the chasm's roof, needs none.
		//   - One rib for each stretch of such edge, the columns along the line where it hangs at
		//     heights that meet, in the stretch's middle column (the first of the middle two): a
		//     climber goes along the lining from there (Carving.stepsFrom, along the wall).
		//   - The rib is only ever in the gap, at heights where the gap is open (it stops at the
		//     chasm's floor), never in the space beside.
		ribs() {
			let g = this.g, P = this.apart;
			let [uLo,uHi] = this.alongX ? [ g.x0, g.x0+g.sx-1 ] : [ g.y0, g.y0+g.sy-1 ];
			let xy = (u,v) => this.alongX ? [u,v] : [v,u];
			let open = (x,y,z) => isOpen( g.get(x,y,z) );
			let climb = (x,y,z) => { let m = g.get(x,y,z); return m == Mat.CLIMB || m == Mat.CLIMB_GLOW; };
			this.ribbed = [];	// [x, y, zLo, zHi] each rib
			for( let far of [ false, true ] ) {
				let active = [];	// stretches still running: { cols: [ { x, y, sx, sy, lo, z, top } ], last }
				let close = (s) => this.rib( s.cols[ floor( (s.cols.length-1)/2 ) ] );
				for( let u=uLo+1 ; u<uHi ; ++u ) {
					let cut = this.line(u);
					let [sx,sy] = xy( u, far ? cut+P : cut-1 ), [ex,ey] = xy( u, far ? cut+P-1 : cut );
					let next = [];
					for( let z=g.z0+1 ; z<g.z0+g.sz-1 ; ++z ) {
						if( !( climb(sx,sy,z) && open(ex,ey,z) && open(sx,sy,z-1) && open(ex,ey,z-1) ) ) continue;
						let top = z;
						while( climb(sx,sy,top+1) && open(ex,ey,top+1) ) ++top;
						if( !( open(sx,sy,top+1) && open(ex,ey,top+1) ) ) { z = top; continue; }
						// Down the gap's edge column: to the side's floor (it, beside the lining, too),
						// or to the chasm's floor (not it).
						let lo = z;
						for( let zz=z-1 ; zz>g.z0 && open(ex,ey,zz) ; --zz ) {
							lo = zz;
							if( !open(sx,sy,zz) ) break;
						}
						let col = { x: ex, y: ey, sx: sx, sy: sy, lo: lo, z: z, top: top };
						let s = active.find( s => s.last.z <= top && s.last.top >= z && !next.includes(s) );
						if( s ) { s.cols.push( col ); s.last = col; }
						else s = { cols: [ col ], last: col };
						next.push( s );
						z = top;
					}
					for( let s of active ) if( !next.includes(s) ) close(s);
					active = next;
				}
				for( let s of active ) close(s);
			}
		}
		// A rib: the gap's edge column at x,y climbing stone from lo up to under the lining at z.
		rib({ x, y, sx, sy, lo, z }) {
			let g = this.g, look = g.look[ g.index(sx,sy,z) ];
			for( let zz=lo ; zz<z ; ++zz ) {
				let i = g.index(x,y,zz);
				if( g.mat[i] != Mat.OPEN || g.cut[i] != Opened ) throw new Error( 'Pull: a rib at ('+bk(x,y,zz)+') meets '+MatName[ g.mat[i] ]+', not the gap\'s open air' );
				g.mat[i] = hash100( x, y, zz+1000 ) < RiftGlow ? Mat.CLIMB_GLOW : Mat.CLIMB;
				g.look[i] = look;
			}
			this.ribbed.push( [ x, y, lo, z-1 ] );
		}

		// Vines down the chasm's wall in each room it crosses (Ken, 3 Dec 2026: "put vines from each
		// room crossing to a canyon floor"), so one climbs down into the canyon and back up: on each
		// side of the gap, one column of vines in the gap's edge column, against the lining (VINE_*,
		// its climbIn into that wall, js/dataBlocks.js), from beside the room's floor rim down to the
		// chasm's floor. A climber at its top steps off onto the room's floor (js/body.js).
		//   - Where: the room's columns along that side of the gap, from the middle of them outward,
		//     the first that fits: a level floor (no stair), its rim lined with room over it; the
		//     gap's open air beside it all the way down to the chasm's floor, the lining behind it
		//     all the way; not beside a doorway the chasm took (unframe), nor where a rib stands
		//     (it fills the gap's edge column). None fits: none on that side (text says so).
		//   - Only ever the gap's open air (Opened), never the lining or the space beside.
		vines() {
			let c = this.c, g = this.g, P = this.apart;
			let [uLo,uHi] = this.alongX ? [ g.x0, g.x0+g.sx-1 ] : [ g.y0, g.y0+g.sy-1 ];
			let xy = (u,v) => this.alongX ? [u,v] : [v,u];
			let climb = (x,y,z) => { let m = g.get(x,y,z); return m == Mat.CLIMB || m == Mat.CLIMB_GLOW; };
			let gapAir = (x,y,z) => { let i = g.index(x,y,z); return g.mat[i] == Mat.OPEN && g.cut[i] == Opened; };
			let taken = (x,y) => this.unframedCols.some( ([dx,dy]) => abs(dx-x) <= 1 && abs(dy-y) <= 1 );
			this.vined = [];	// [room, x, y, zLo, zHi] each vine
			this.unvined = [];	// 'room side' where none fit
			for( let id of this.rooms ) {
				let mine = {};	// the room's columns, by their place after the pull
				for( let k in c.columns[id] ) { let col = c.columns[id][k]; mine[ ck(col.x,col.y) ] = col; }
				for( let far of [ false, true ] ) {
					let side = this.alongX ? ( far ? 'BACK' : 'FRONT' ) : ( far ? 'RIGHT' : 'LEFT' );	// the wall's side of the vine's block
					let spots = [];
					for( let u=uLo+1 ; u<uHi ; ++u ) {
						let cut = this.line(u), [sx,sy] = xy( u, far ? cut+P : cut-1 );
						if( mine[ ck(sx,sy) ] ) spots.push(u);
					}
					let mid = (spots.length-1)/2;
					let order = spots.map( (u,k) => [ abs(k-mid), k, u ] ).sort( (a,b) => a[0]-b[0] || a[1]-b[1] ).map( a => a[2] );
					let fit = null;
					for( let u of order ) {
						let cut = this.line(u), [sx,sy] = xy( u, far ? cut+P : cut-1 ), [ex,ey] = xy( u, far ? cut+P-1 : cut );
						let col = mine[ ck(sx,sy) ], rim = col.feet-1;
						if( col.stair || taken(sx,sy) || taken(ex,ey) ) continue;
						if( !climb(sx,sy,rim) || !isOpen( g.get(sx,sy,rim+1) ) || !isOpen( g.get(sx,sy,rim+2) ) ) continue;	// the floor's rim, lined, room over it
						if( !gapAir(ex,ey,rim+1) || !gapAir(ex,ey,rim+2) ) continue;	// room to step off the vine's top onto it
						let lo = null;
						for( let zz=rim ; zz>g.z0 ; --zz ) {
							if( !gapAir(ex,ey,zz) || !climb(sx,sy,zz) ) break;
							if( !isOpen( g.get(ex,ey,zz-1) ) ) { lo = zz; break; }	// the chasm's floor under it
						}
						if( lo === null || lo == rim ) continue;	// it didn't reach the floor, or the floor is the rim's height
						fit = { x: ex, y: ey, lo: lo, hi: rim };
						break;
					}
					if( !fit ) { this.unvined.push( id+' '+( far ? 'far' : 'near' ) ); continue; }
					for( let zz=fit.lo ; zz<=fit.hi ; ++zz ) g.mat[ g.index(fit.x,fit.y,zz) ] = Mat[ 'VINE_'+side ];
					this.vined.push( [ id, fit.x, fit.y, fit.lo, fit.hi ] );
				}
			}
		}

		// A broken bridge (BridgeGap, above) across the gap in each room the line crosses, at the room's floor: its planks the
		// floor's own height, in the gap's open air (Opened), its middle BridgeGap gone.
		//   - Where: along the room's columns either side of the gap, from the middle of them outward, the first that fits:
		//     a level floor (no stair) on both sides at one height, the gap's open air across it from that floor down a block
		//     (the planks) up to two over it (one walks and leaps); not beside a doorway the chasm took, nor a vine's column
		//     or beside it (vines). None fits: none (text says so); the vines still lead down and up.
		bridges() {
			let c = this.c, g = this.g, P = this.apart;
			let [uLo,uHi] = this.alongX ? [ g.x0, g.x0+g.sx-1 ] : [ g.y0, g.y0+g.sy-1 ];
			let xy = (u,v) => this.alongX ? [u,v] : [v,u];
			let gapAir = (x,y,z) => { let i = g.index(x,y,z); return g.mat[i] == Mat.OPEN && g.cut[i] == Opened; };
			let taken = (x,y) => this.unframedCols.some( ([dx,dy]) => abs(dx-x) <= 1 && abs(dy-y) <= 1 );
			let vined = (x,y) => this.vined.some( ([id,vx,vy]) => abs(vx-x) <= 1 && abs(vy-y) <= 1 );
			let lo = ( P - BridgeGap ) >> 1;	// planks either side of the gap
			if( lo < 1 ) throw new Error( 'Pull: a gap of '+P+' leaves no plank either side of a bridge\'s '+BridgeGap+' missing' );
			this.bridged = [];		// [room, x, y, z] each bridge: its first plank
			this.unbridged = [];	// rooms where none fit
			for( let id of this.rooms ) {
				let mine = {};
				for( let k in c.columns[id] ) { let col = c.columns[id][k]; mine[ ck(col.x,col.y) ] = col; }
				let spots = [];
				for( let u=uLo+1 ; u<uHi ; ++u ) {
					let cut = this.line(u);
					if( mine[ ck( ...xy( u, cut-1 ) ) ] && mine[ ck( ...xy( u, cut+P ) ) ] ) spots.push(u);
				}
				let mid = (spots.length-1)/2;
				let order = spots.map( (u,k) => [ abs(k-mid), k, u ] ).sort( (a,b) => a[0]-b[0] || a[1]-b[1] ).map( a => a[2] );
				let fit = null;
				for( let u of order ) {
					let cut = this.line(u), near = mine[ ck( ...xy( u, cut-1 ) ) ], far = mine[ ck( ...xy( u, cut+P ) ) ];
					if( near.stair || far.stair || near.feet != far.feet ) continue;
					let z = near.feet - 1, ok = !taken( near.x, near.y ) && !taken( far.x, far.y );
					for( let v=cut ; v<cut+P && ok ; ++v ) {
						let [x,y] = xy( u, v );
						if( vined(x,y) || !gapAir(x,y,z) || !gapAir(x,y,z+1) || !gapAir(x,y,z+2) ) ok = false;
					}
					if( ok ) { fit = { u: u, cut: cut, z: z }; break; }
				}
				if( !fit ) { this.unbridged.push( id ); continue; }
				for( let v=fit.cut ; v<fit.cut+P ; ++v ) {
					let k = v - fit.cut;
					if( k >= lo && k < lo + BridgeGap ) continue;	// its broken middle
					g.mat[ g.index( ...xy( fit.u, v ), fit.z ) ] = Mat.BRIDGE;
				}
				this.bridged.push( [ id, ...xy( fit.u, fit.cut ), fit.z ] );
			}
		}

		text() {
			let way = this.alongX ? 'east–west' : 'north–south';
			return 'chasm (method B): a line '+way+', leaning '+Math.round( this.tilt )+'°, '+( this.alongX ? 'y' : 'x' )+' '+Math.round( this.at0 )+' at its middle (through '+this.aimed+'), the far side pulled '+this.apart+' apart; '+this.bottom+'..'+this.top+' high, '+this.opened+' blocks opened; across rooms '+( this.rooms.join(', ') || 'none' )+', halls '+( this.halls.join(', ') || 'none' )+
				'; doorways taken: '+( this.unframed.join(', ') || 'none' )+'; ribs: '+( this.ribbed.map( ([x,y,lo,hi]) => '('+x+','+y+') '+lo+'..'+hi ).join(', ') || 'none' )+
				'; vines: '+( this.vined.map( ([id,x,y,lo,hi]) => id+' ('+x+','+y+') '+lo+'..'+hi ).join(', ') || 'none' )+( this.unvined.length ? ' (none fit: '+this.unvined.join(', ')+')' : '' )+
				'; broken bridges: '+( this.bridged.map( ([id,x,y,z]) => id+' ('+x+','+y+','+z+')' ).join(', ') || 'none' )+( this.unbridged.length ? ' (none fit: '+this.unbridged.join(', ')+')' : '' );
		}
	}

	Rift.margin = RiftMargin;
	Rift.notable = Notable;
	Rift.opened = Opened;

	return {
		Rift: Rift,
		Pull: Pull,
	};
});
