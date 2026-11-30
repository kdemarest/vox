Module.add('rift',function() {

	// The chasm (Ken, 30 Nov 2026), a meta feature: called the rift in the code, since rooms' small
	// chasms (js/carve.js, carveFeatures) took the name first. A crack through the whole dungeon,
	// splitting it in two:
	//   - from RiftAbove blocks over the dungeon's highest block to RiftBelow under its lowest;
	//   - RiftTop blocks wide at its top, widening to RiftWide by half way down, and that wide from
	//     there to its floor ("it narrows at the top, but not at the bottom");
	//   - from room to room (Ken, 1 Dec 2026: "the chasm algorithm makes a bee line to the first,
	//     then a line to that room's matching other side point, then continues. artificial, but it
	//     will work"): each room offers crossings, straight across it from one side to the other,
	//     north to south or east to west, near each end of its sides and at their middle; the chasm
	//     crosses a room on the main path past the entry, then runs in bee lines to the nearest room
	//     ahead and across it, each way, till no room lies ahead, then on to the dungeon's edge;
	//   - ahead: each bee line turns at most RiftTurn from the way the last crossing ran, and
	//     everything moves on along the first crossing's way, never back, so it reads as one crack
	//     across the dungeon, if a crooked one;
	//   - a crossing is struck that would cut what matters in its room (Important: a chest, a key's
	//     plinth, a barrel, a dais, an altar) or that would run along the way between two doors,
	//     ending beside a door (Ken: "if the rooms doors are east to west, we might eliminate east
	//     and west crossings near said door set"); stairs and doors don't matter;
	//   - wandering a little either side of its line (RiftWiggle).
	// It is cut last, into the finished blocks, so rooms and their furnishing never need to know of
	// it (Ken, 30 Nov 2026: "not making every furnishing chasm and river aware"). One course, cut as
	// it falls (Ken: "lets do only one line attempt and let the problems surface as i look at it"):
	//   - the ways one walks (halls, and each room's path from door to door) cross it on wooden
	//     bridges at their floor's height ("a wooden bridge crosses it as needed"); a stair it cuts
	//     goes, and one climbs its cut edge (Ken: "if the chasm cuts, the wall there is climbable");
	//   - Notables (what gives treasure: chests, keys' plinths, barrels; BlockData's notable) move
	//     to free floor in their room, or, with none, hang in mid air on the block under them;
	//   - lights left with nothing to hang on or stand on go;
	//   - every block its cut leaves beside it is climbing stone, with glowing moss here and there,
	//     as rooms' chasms' are, so one who falls in climbs out (Ken: "d6 yes").
	// The walk check (Carving.check) follows; if it fails, the build throws, saying where, or the
	// game shows it and plays on (Carving.build, lookAnyway).
	//
	//   new Rift( carving ).cut()	once the carving is dressed, before the spawn and the walk check

	let { U, Mat, MatName, isOpen, hash100, bk, ck, Compass } = CarveParts;
	let { sin, cos, abs, PI } = Math;	// here, not looked up as globals per block (slow in Node's vm, tools/voxload.js)

	let RiftAbove = 5, RiftBelow = 5;	// blocks it reaches over the highest block and under the lowest
	let RiftTop = 1, RiftWide = 4;		// blocks wide at its top; from half way down to its floor
	let RiftWiggle = 1.5;				// blocks it wanders either side of its line
	let RiftWave = [ 24, 40 ];			// blocks along it a wander takes, from..to
	let RiftTurn = 75;					// degrees a bee line to the next room may turn from the last crossing's way
	let RiftInset = 3;					// blocks from a room's side to its crossings near the ends
	// Blocks across from a crossing's line within which what matters strikes it: half its width
	// and its wander, and half a block more.
	let RiftBand = RiftWide/2 + RiftWiggle + 0.5;
	// Blocks across from a door's middle within which a crossing ending beside it is struck: half
	// a door's unit, half the chasm's width, and half a block (not its wander: that struck most).
	let RiftDoorClear = U/2 + RiftWide/2 + 0.5;
	let RiftGlow = 8;					// % of its side blocks with glowing moss (Ken: half rooms' chasms' 16)
	// What its cut leaves beside it that turns to climbing stone.
	let Climbable = [ Mat.FLOOR, Mat.WALL, Mat.CEILING, Mat.STEP, Mat.DAIS, Mat.RUNNER, Mat.BALCONY ];
	// The grid's rock over its highest space and under its lowest, beyond its usual unit, for the
	// rift's reach and its seal (Carving.build).
	let RiftMargin = 2*U;
	let Opened = 32767;	// BlockGrid.cut for the blocks it opens: the overview never cuts round them

	let Notable = [ Mat.CHEST, Mat.PLINTH, Mat.BARREL ];
	let Important = [ ...Notable, Mat.DAIS, Mat.ALTAR ];	// what strikes a crossing that would cut it	// as BlockData's notable (js/dataBlocks.js); Carving.toWorld checks they agree
	let Hanging = [ Mat.SCONCE, Mat.TORCH, Mat.SPENT ];	// lights on a wall
	let Standing = [ Mat.CANDLE, Mat.BRAZIER, Mat.COLD ];	// lights on the floor

	class Rift {
		constructor(carving) {
			this.c = carving;
			this.g = carving.grid;
		}

		// The rift's height, from the blocks built: [bottom, top].
		extent() {
			let g = this.g, lo = Infinity, hi = -Infinity;
			g.forEach( (x,y,z,m) => {
				if( m == Mat.VOID ) return;
				if( z < lo ) lo = z;
				if( z > hi ) hi = z;
			} );
			this.bottom = lo - RiftBelow;
			this.top = hi + RiftAbove;
			if( this.bottom-1 < g.z0 || this.top+1 > g.z0+g.sz-1 ) {
				throw new Error( 'Rift: '+this.bottom+'..'+this.top+' and its seal don\'t fit the grid\'s '+g.z0+'..'+(g.z0+g.sz-1)+'; raise RiftMargin (js/rift.js)' );
			}
			this.mid = (this.bottom + this.top) / 2;
		}

		// Its width at height z, in blocks.
		width(z) {
			if( z <= this.mid ) return RiftWide;
			return RiftTop + (RiftWide-RiftTop) * (this.top - z) / (this.top - this.mid);
		}

		// What the cut needs to know, by grid index: the floor blocks one walks on (bridged where cut;
		// 2 on the main path), each room's floor (its number in rooms, plus one), and the Notables.
		survey() {
			let c = this.c, g = this.g;
			this.walk = new Uint8Array( g.mat.length );
			this.floor = new Int16Array( g.mat.length );
			this.rooms = Object.keys( c.layout.rooms ).sort();
			let main = {};
			for( let beat of c.story.main ) main[beat.id] = true;
			for( let id in c.layout.halls ) {
				for( let p of c.layout.halls[id].path ) {
					if( p.stair ) continue;	// a stair isn't bridged: cut, one climbs its edge
					for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) this.walk[ g.index( p.x*U+i, p.y*U+j, p.z*U-1 ) ] = main[id] ? 2 : 1;
				}
			}
			this.rooms.forEach( (id,n) => {
				let room = c.layout.rooms[id], columns = c.columns[id];
				for( let k in columns ) {
					let col = columns[k];
					this.floor[ g.index( col.x, col.y, col.feet-1 ) ] = n+1;
				}
				for( let k in room.inside.path ) {
					let [cx,cy] = k.split(',').map(Number);
					for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
						let col = columns[ck(cx*U+i,cy*U+j)];
						if( !col ) throw new Error( 'Rift: '+id+'\'s path cell ('+k+') has no block column at ('+i+','+j+')' );
						if( !col.stair ) this.walk[ g.index( col.x, col.y, col.feet-1 ) ] = main[id] ? 2 : 1;
					}
				}
			} );
			// Each Notable, with what to change when it moves: a loot's or a prop's local block.
			this.notables = [];
			for( let id of this.rooms ) {
				let room = c.layout.rooms[id], columns = c.columns[id];
				let add = (item,mat) => {
					let col = columns[ck(item.bx,item.by)];
					if( !col ) throw new Error( 'Rift: '+id+'\'s '+MatName[mat]+' at local ('+ck(item.bx,item.by)+') has no block column' );
					if( g.get( col.x, col.y, col.feet ) != mat ) throw new Error( 'Rift: '+id+'\'s '+MatName[mat]+' isn\'t at ('+bk(col.x,col.y,col.feet)+'), where its column says' );
					this.notables.push( { room: room, item: item, mat: mat, at: [ col.x, col.y, col.feet ] } );
				};
				for( let l of room.dress.loot ) add( l, l.kind == 'chest' ? Mat.CHEST : Mat.PLINTH );
				for( let p of room.dress.props ) if( Notable.includes( Mat[p.name] ) ) add( p, Mat[p.name] );
			}
		}

		// Each room's crossings (blocks, x and y): { room, ns (true: north–south), a, b }, a and b the
		// middle of its two ends at the room's sides, and why some were struck: { room: [reason...] }.
		// A door on a room's north or south side strikes the north–south crossings ending near it,
		// one on its east or west side the east–west ones.
		crossings() {
			let c = this.c, g = this.g, out = [], struck = {};
			for( let id of this.rooms ) {
				let room = c.layout.rooms[id], columns = Object.values( c.columns[id] );
				let doors = room.doors.map( d => ({ x: d.x*U + U/2, y: d.y*U + U/2, out: Compass[d.dir] }) );	// out: the way through it from the room
				for( let ns of [ true, false ] ) {
					// ns: across x, from the least y to the most; else across y, from the least x.
					let u = (col) => ns ? col.x : col.y, v = (col) => ns ? col.y : col.x;
					let lo = Infinity, hi = -Infinity;
					for( let col of columns ) { lo = Math.min( lo, u(col) ); hi = Math.max( hi, u(col) ); }
					let at = [ lo+RiftInset, Math.floor( (lo+hi)/2 ), hi-RiftInset ].filter( (w,k,all) => w >= lo && w <= hi && all.indexOf(w) == k );
					for( let w of at ) {
						let line = columns.filter( col => u(col) == w );
						if( !line.length ) continue;
						let v0 = Math.min( ...line.map(v) ), v1 = Math.max( ...line.map(v) ) + 1;
						let mid = w + 0.5;
						let why = null;
						for( let col of columns ) {
							if( abs( u(col)+0.5 - mid ) > RiftBand ) continue;
							for( let z = col.feet-1 ; z <= col.feet+1 && !why ; ++z ) {
								let m = g.get( col.x, col.y, z );
								if( Important.includes(m) ) why = 'it would cut the '+MatName[m]+' at ('+bk(col.x,col.y,z)+')';
							}
							if( why ) break;
						}
						for( let d of doors ) {
							if( why ) break;
							if( ( ns ? d.out.y : d.out.x ) == 0 ) continue;	// on a side it doesn't end at
							if( abs( ( ns ? d.x : d.y ) - mid ) <= RiftDoorClear ) why = 'it would end beside the door at ('+d.x+','+d.y+')';
						}
						let name = (ns ? 'north–south' : 'east–west')+' at '+w;
						if( why ) { (struck[id] = struck[id] || []).push( name+': '+why ); continue; }
						out.push( { room: id, ns: ns, a: ns ? [ mid, v0 ] : [ v0, mid ], b: ns ? [ mid, v1 ] : [ v1, mid ], name: name } );
					}
				}
			}
			return { all: out, struck: struck };
		}

		// The course: crossings and the bee lines between them, as a line of points, and each
		// column's distance across from it, wandering, in blocks: off[column].
		course(rand) {
			let c = this.c, g = this.g;
			let { all, struck } = this.crossings();
			this.struck = struck;
			let mains = c.story.main.filter( b => b.kind == 'room' && b !== c.story.entry ).map( b => b.id );
			let first = all.filter( k => mains.includes( k.room ) );
			// With no crossing left on the main path, any room's will do, and the text says it misses
			// the main path; with none anywhere, there's no chasm to cut.
			this.missesMain = !first.length;
			if( this.missesMain ) first = all;
			if( !first.length ) throw new Error( 'Rift: no room has a crossing left: '+Object.keys(struck).map( id => id+': '+struck[id].join('; ') ).join(' / ') );
			let start = first[ rand.intRange( 0, first.length ) ];
			let flip = rand.intRange( 0, 2 ) == 1;
			let [a0,b0] = flip ? [ start.b, start.a ] : [ start.a, start.b ];
			let unit = (p,q) => { let l = Math.hypot( q[0]-p[0], q[1]-p[1] ); return [ (q[0]-p[0])/l, (q[1]-p[1])/l ]; };
			let way = unit( a0, b0 );	// the first crossing's way, onward
			let used = { [start.room]: true };
			let rooms = [ start.room ];
			let turn = cos( RiftTurn*PI/180 );
			// Onward from p, the last crossing having run along h, everything moving on along w: the
			// nearest crossing ahead, entered at its end nearer p, and so on.
			let onward = (p,h,w,list,add) => {
				for( ;; ) {
					let best = null, bestD = Infinity;
					for( let k of all ) {
						if( used[k.room] ) continue;
						let [e,x] = Math.hypot( k.a[0]-p[0], k.a[1]-p[1] ) <= Math.hypot( k.b[0]-p[0], k.b[1]-p[1] ) ? [ k.a, k.b ] : [ k.b, k.a ];
						let vx = e[0]-p[0], vy = e[1]-p[1], d = Math.hypot( vx, vy );
						if( d < 1e-6 || (vx*h[0] + vy*h[1]) / d < turn ) continue;	// turns too far
						if( vx*w[0] + vy*w[1] <= 0 || (x[0]-e[0])*w[0] + (x[1]-e[1])*w[1] < 0 ) continue;	// goes back
						if( d < bestD ) { best = { k: k, e: e, x: x }; bestD = d; }
					}
					if( !best ) return [ p, h ];
					used[best.k.room] = true;
					add( best.k.room );
					list.push( best.e, best.x );
					p = best.x;
					h = unit( best.e, best.x );
				}
			};
			let ahead = [], behind = [];
			let back = [ -way[0], -way[1] ];
			let [pEnd,hEnd] = onward( b0, way, way, ahead, (id) => rooms.push(id) );
			let [pStart,hStart] = onward( a0, back, back, behind, (id) => rooms.unshift(id) );
			let far = g.sx + g.sy;	// past the grid's edge either way, as the last crossing ran
			let points = [ [ pStart[0]+hStart[0]*far, pStart[1]+hStart[1]*far ], ...behind.reverse(), a0, b0, ...ahead, [ pEnd[0]+hEnd[0]*far, pEnd[1]+hEnd[1]*far ] ];
			// The segments, and each one's start along the line.
			let n = points.length-1;
			let seg = new Float64Array( n*6 );	// ax, ay, dx, dy (unit), len, s0
			let s0 = 0;
			for( let i=0 ; i<n ; ++i ) {
				let [ax,ay] = points[i], [bx,by] = points[i+1];
				let len = Math.hypot( bx-ax, by-ay );
				seg.set( [ ax, ay, (bx-ax)/len, (by-ay)/len, len, s0 ], i*6 );
				s0 += len;
			}
			let wave = rand.floatRange( RiftWave[0], RiftWave[1] ), phase = rand.floatRange( 0, 2*PI );
			let off = new Float32Array( g.sx*g.sy ).fill( Infinity );
			// A block of rock between it and the grid's edge on every side, for its seal.
			for( let x=g.x0+1 ; x<g.x0+g.sx-1 ; ++x ) for( let y=g.y0+1 ; y<g.y0+g.sy-1 ; ++y ) {
				let px = x+0.5, py = y+0.5, best = Infinity, across = 0, along = 0;
				for( let i=0 ; i<n ; ++i ) {
					let o = i*6, ax = seg[o], ay = seg[o+1], dx = seg[o+2], dy = seg[o+3], len = seg[o+4];
					let t = (px-ax)*dx + (py-ay)*dy;
					t = t < 0 ? 0 : t > len ? len : t;
					let qx = px-ax-dx*t, qy = py-ay-dy*t;
					let d2 = qx*qx + qy*qy;
					if( d2 < best ) { best = d2; across = dx*qy - dy*qx; along = seg[o+5] + t; }
				}
				if( best > (RiftWide + 2*RiftWiggle) ** 2 ) continue;
				off[ (x-g.x0)*g.sy + (y-g.y0) ] = abs( across - RiftWiggle*sin( 2*PI*along/wave + phase ) );
			}
			return { rooms: rooms, points: points, off: off };
		}

		// Calls fn( x, y, z, index ) for each block a course opens, each column bottom up.
		each(course,fn) {
			let g = this.g, half = RiftWide/2;
			for( let x=g.x0 ; x<g.x0+g.sx ; ++x ) for( let y=g.y0 ; y<g.y0+g.sy ; ++y ) {
				let d = course.off[ (x-g.x0)*g.sy + (y-g.y0) ];
				if( d > half ) continue;
				for( let z=this.bottom ; z<=this.top ; ++z ) {
					if( d <= this.width(z)/2 ) fn( x, y, z, g.index(x,y,z) );
				}
			}
		}
		inside(course,x,y,z) {
			let g = this.g;
			if( !g.has(x,y,z) || z < this.bottom || z > this.top ) return false;
			return course.off[ (x-g.x0)*g.sy + (y-g.y0) ] <= this.width(z)/2;
		}

		cut() {
			this.extent();
			this.survey();
			this.chosen = this.course( this.c.story.rng( 'rift' ) );
			this.apply( this.chosen );
			return this;
		}

		apply(course) {
			let c = this.c, g = this.g;
			let keep = new Uint8Array( g.mat.length );
			let r = course.result = { bridges: 0, mainBridges: 0, stairs: 0, moved: 0, hung: 0, lightsLost: 0 };
			// Notables move to free floor in their room, or hang on the block under them.
			for( let n of this.notables ) {
				let [x,y,z] = n.at;
				if( !this.inside(course,x,y,z) && !this.inside(course,x,y,z-1) ) continue;
				let to = this.freeFloor( course, n, keep );
				if( to ) {
					g.set( x, y, z, Mat.OPEN );
					g.set( to.col.x, to.col.y, to.col.feet, n.mat );
					[ n.item.bx, n.item.by ] = to.local;
					r.moved += 1;
				}
				else {
					keep[ g.index(x,y,z) ] = 1;
					keep[ g.index(x,y,z-1) ] = 1;
					c.unreachable[ bk(x,y,z+1) ] = 'a '+MatName[n.mat]+' hanging in the chasm, reached by a leap or a tap';
					r.hung += 1;
				}
			}
			// The cut: open, but bridges where one walks and what's kept.
			let opened = [];
			this.each( course, (x,y,z,i) => {
				if( keep[i] ) return;
				if( this.walk[i] ) {
					g.mat[i] = Mat.BRIDGE;
					r.bridges += 1;
					if( this.walk[i] == 2 ) r.mainBridges += 1;
					return;
				}
				if( g.mat[i] == Mat.STEP ) r.stairs += 1;
				if( g.mat[i] != Mat.OPEN ) {
					g.mat[i] = Mat.OPEN;
					g.cut[i] = Opened;
					g.level[i] = Math.floor( z/U );
				}
				opened.push( x, y, z );
			} );
			// Lights with nothing left to hang on or stand on go, near the cut: within a block and a
			// half of its widest.
			for( let pass of [ Hanging.concat(Standing), [Mat.FLAME] ] ) {
				for( let x=g.x0 ; x<g.x0+g.sx ; ++x ) for( let y=g.y0 ; y<g.y0+g.sy ; ++y ) {
					if( course.off[ (x-g.x0)*g.sy + (y-g.y0) ] > RiftWide/2 + 1.5 ) continue;
					for( let z=this.bottom ; z<=this.top ; ++z ) {
						let i = g.index(x,y,z), m = g.mat[i];
						if( !pass.includes(m) ) continue;
						let held = m == Mat.FLAME ? g.get(x,y,z-1) == Mat.BRAZIER
							: Standing.includes(m) ? !isOpen( g.get(x,y,z-1) )
							: Compass.some( d => !isOpen( g.get(x+d.x,y+d.y,z) ) );
						if( held ) continue;
						g.mat[i] = Mat.OPEN;
						if( m != Mat.FLAME ) r.lightsLost += 1;
					}
				}
			}
			// Its seal (as Carving.seal), and its sides climbing stone (as Carving.climbWalls).
			for( let k=0 ; k<opened.length ; k+=3 ) {
				let x = opened[k], y = opened[k+1], z = opened[k+2], style = g.style[ g.index(x,y,z) ];
				for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
					let nx = x+dx, ny = y+dy, nz = z+dz;
					if( g.get(nx,ny,nz) != Mat.VOID ) continue;
					if( !g.has(nx,ny,nz) ) throw new Error( 'Rift: open at ('+bk(x,y,z)+') reaches the edge of the grid' );
					let n = g.index(nx,ny,nz);
					g.mat[n] = isOpen(g.get(nx,ny,nz+1)) ? Mat.FLOOR : isOpen(g.get(nx,ny,nz-1)) ? Mat.CEILING : Mat.WALL;
					g.style[n] = style;
				}
			}
			for( let k=0 ; k<opened.length ; k+=3 ) {
				let x = opened[k], y = opened[k+1], z = opened[k+2];
				for( let d of Compass ) {
					let n = g.index( x+d.x, y+d.y, z ), m = g.mat[n];
					if( keep[n] || !Climbable.includes(m) ) continue;
					g.mat[n] = m == Mat.WALL && hash100( x+d.x, y+d.y, z+1000 ) < RiftGlow ? Mat.CLIMB_GLOW : Mat.CLIMB;
				}
			}
		}

		// Free floor in a Notable's room for it, nearest where it was: a block column off the rift,
		// off the path, not a stair, open where it would stand and above, on solid floor.
		freeFloor(course,n,keep) {
			let c = this.c, g = this.g, room = n.room;
			let best = null;
			for( let k in c.columns[room.id] ) {
				let col = c.columns[room.id][k];
				let [lbx,lby] = k.split(',').map(Number);
				if( col.stair || room.inside.path[ ck( Math.floor(lbx/U), Math.floor(lby/U) ) ] ) continue;
				if( [-1,0,1].some( dz => this.inside( course, col.x, col.y, col.feet+dz ) ) ) continue;
				if( g.get(col.x,col.y,col.feet) != Mat.OPEN || !isOpen( g.get(col.x,col.y,col.feet+1) ) || isOpen( g.get(col.x,col.y,col.feet-1) ) ) continue;
				if( keep[ g.index(col.x,col.y,col.feet) ] ) continue;
				let d = Math.hypot( col.x-n.at[0], col.y-n.at[1] ) + Math.abs( col.feet-n.at[2] )*U;
				if( !best || d < best.d ) best = { d: d, col: col, local: [lbx,lby] };
			}
			return best;
		}

		text() {
			let k = this.chosen, r = k.result;
			return 'chasm: across '+k.rooms.join(', ')+(this.missesMain ? ' (no room on the main path had a crossing left)' : '')+', '+this.bottom+'..'+this.top+' high, '+r.bridges+' blocks of bridge ('+r.mainBridges+' on the main path), '+r.stairs+' steps cut, Notables '+r.moved+' moved and '+r.hung+' hanging, '+r.lightsLost+' lights lost';
		}
	}
	Rift.margin = RiftMargin;
	Rift.notable = Notable;

	return {
		Rift: Rift,
	};
});
