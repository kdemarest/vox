Module.add('rift',function() {

	// The chasm (Ken, 30 Nov 2026), a meta feature: called the rift in the code, since rooms' small
	// chasms (js/carve.js, carveFeatures) took the name first. A crack through the whole dungeon,
	// splitting it in two:
	//   - from a head's height over the highest floor to RiftAbove blocks over the dungeon's highest
	//     block, and from RiftBelow under its lowest up to a little under the average floor, by
	//     chasm (extent);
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
	//   - nothing strikes a crossing (Ken, 1 Dec 2026): what it cuts is mended after (below);
	//   - wandering a little either side of its line (RiftWiggle).
	// It is cut last, into the finished blocks, so rooms and their furnishing never need to know of
	// it (Ken, 30 Nov 2026: "not making every furnishing chasm and river aware"). One course, cut as
	// it falls (Ken: "lets do only one line attempt and let the problems surface as i look at it"):
	//   - halls cross it on wooden bridges a block wide at their floor's height (Ken, 1 Dec 2026:
	//     "the floor collapsed, and they rebuilt clinging to the nearest wall, only crossing the
	//     chasm when necessary"): each level stretch of a hall gets one path, from its end by a door
	//     or a stair to its other end, over the floor the cut left where it can, and where it must
	//     cross the cut, a bridge against a wall, turning as little as it can, and on the side away
	//     from the chasm's line when both would do (d2); in a room, a path one block wide runs from each door to each other, straight
	//     on till it must turn, and wherever the chasm opened it, it is a bridge (Ken, 1 Dec 2026:
	//     "now doors always connect and the existence of a door does not halt a chasm"); a stair
	//     it cuts goes otherwise, and one climbs its cut edge (Ken: "if the chasm cuts, the wall
	//     there is climbable");
	//   - a Notable (what gives treasure: a chest, a key's plinth, a barrel, a crate; BlockData's notable)
	//     it cuts round is mended after the walk (mend; Ken, 1 Dec 2026, d3): it stays if a tap
	//     reaches it from where one walks to and back from; else it moves to such floor in its
	//     room; else a bridge one block wide runs to it from such floor, straight on till it must
	//     turn; a dais is no matter, only a Notable on it;
	//   - lights left with nothing to hang on or stand on go;
	//   - every block its cut leaves beside it is climbing stone, with glowing moss here and there,
	//     as rooms' chasms' are, so one who falls in climbs out (Ken: "d6 yes").
	// The walk check (Carving.check) follows; if it fails, the build throws, saying where, or the
	// game shows it and plays on (Carving.build, lookAnyway).
	//
	//   new Rift( carving ).cut()	once the carving is dressed, before the spawn and the walk check

	let { U, Mat, MatName, isOpen, hash100, bk, ck, Compass } = CarveParts;
	let { sin, cos, atan2, abs, sqrt, hypot, floor, ceil, max, min, PI } = Math;	// here, not looked up as globals per block (slow in Node's vm, tools/voxload.js)

	let RiftLeast = 6;					// blocks from its floor to its top, at least
	let RiftHead = 4;					// blocks over the highest floor its top is, at least: a body (2), and room to climb over a rim
	let RiftAbove = 5, RiftBelow = 5;	// blocks it reaches over the highest block and under the lowest
	let RiftTop = 1, RiftWide = 4;		// blocks wide at its top; from half way down to its floor
	let RiftWiggle = 1.5;				// blocks it wanders either side of its line
	let RiftWave = [ 24, 40 ];			// blocks along it a wander takes, from..to
	let Behind = 8;						// blocks behind the river's spring a room it runs through must be, for the river to miss it
	let Across = [ 60, 90 ];			// degrees off the river's way it runs, when the river leads (js/river.js; Ken, 1 Dec 2026)
	let RiftTurn = 75;					// degrees a bee line to the next room may turn from the last crossing's way
	let RiftInset = 3;					// blocks from a room's side to its crossings near the ends
	let RiftGlow = 8;					// % of its side blocks with glowing moss (Ken: half rooms' chasms' 16)
	// What its cut leaves beside it that turns to climbing stone.
	let Climbable = [ Mat.FLOOR, Mat.WALL, Mat.CEILING, Mat.STEP, Mat.DAIS, Mat.RUNNER, Mat.BALCONY ];
	let ClimbableOf = new Uint8Array( MatName.length );	// the same, looked up (finish asks it per block)
	for( let m of Climbable ) ClimbableOf[m] = 1;
	// The grid's rock over its highest space and under its lowest, beyond its usual unit, for the
	// rift's reach and its seal (Carving.build).
	let RiftMargin = 2*U;
	let Opened = 32767;	// BlockGrid.cut for the blocks it opens: the overview never cuts round them

	let Notable = [ Mat.CHEST, Mat.PLINTH, Mat.BARREL, Mat.CRATE ];
	// as BlockData's notable (js/dataBlocks.js); Carving.toWorld checks they agree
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
			for( let id in c.layout.rooms ) feet.push( c.layout.rooms[id].z0*U );
			for( let id in c.layout.halls ) for( let p of c.layout.halls[id].path ) feet.push( p.z*U );
			let highest = max( ...feet ), average = feet.reduce( (a,b) => a+b, 0 ) / feet.length;
			let rand = c.story.rng( 'rift depth' );
			// Never lower than RiftHead over the highest floor: room to climb over a rim out of it
			// (cistern 6: a low roof left a place one climbed to and never got back from).
			let topLo = highest + RiftHead, topHi = max( topLo, hi + RiftAbove );
			let bottomLo = lo - RiftBelow, bottomHi = max( bottomLo, floor( average ) - 2 );
			this.top = rand.intRange( topLo, topHi+1 );
			this.bottom = min( rand.intRange( bottomLo, bottomHi+1 ), this.top - RiftLeast );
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
			this.main = main;
			this.at = {};	// grid x,y → { room id, and the room's block column }
			this.rooms.forEach( (id,n) => {
				let room = c.layout.rooms[id], columns = c.columns[id];
				for( let k in columns ) {
					let col = columns[k];
					this.floor[ g.index( col.x, col.y, col.feet-1 ) ] = n+1;
					this.at[ ck(col.x,col.y) ] = Object.assign( { room: id, local: k }, col );
				}
				for( let [x,y] of this.doorPaths( room, columns ) ) {
					let col = this.at[ ck(x,y) ];
					this.walk[ g.index( x, y, col.feet-1 ) ] = main[id] ? 2 : 1;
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

		// The block columns (grid x,y) of a path one block wide from each of a room's doors to each
		// other: from the room's block just inside the door, straight on till it must turn.
		doorPaths(room,columns) {
			let ins = room.doors.map( d => {
				let out = Compass[d.dir];
				let x = d.x*U + 1 + out.x, y = d.y*U + 1 + out.y;	// the room's edge, in the door's middle
				let col = this.at[ck(x,y)];
				if( !col || col.room != room.id ) throw new Error( 'Rift: '+room.id+'\'s door to '+d.hall+' at ('+x+','+y+') has no block column of the room inside it' );
				return { x: x, y: y, way: { x: -out.x, y: -out.y } };
			} );
			let out = [];
			for( let i=0 ; i<ins.length ; ++i ) for( let j=i+1 ; j<ins.length ; ++j ) {
				let path = this.straightPath( [ins[i].x,ins[i].y], ins[i].way, (x,y) => x == ins[j].x && y == ins[j].y, (x,y) => { let a = this.at[ck(x,y)]; return a && a.room == room.id; } );
				if( !path ) throw new Error( 'Rift: no path through '+room.id+' from its door at ('+ins[i].x+','+ins[i].y+') to the one at ('+ins[j].x+','+ins[j].y+')' );
				out.push( ...path );
			}
			return out;
		}

		// A path of block columns from p, first along way (a compass step, or null), to a column
		// where done(x,y), through columns where may(x,y): straight on till it must turn, at each
		// turn the way that nears the goal (Ken, 1 Dec 2026: "continues in its direction until it
		// MUST turn"); found by search, each turn costing as much as a long way straight, so the
		// fewest turns win, then the shortest. Null if there's none within the columns.
		straightPath(p,way,done,may) {
			let TurnCost = 1000;
			let start = way ? Compass.findIndex( c => c.x == way.x && c.y == way.y ) : -1;
			return this.cheapestPath( [ [ p[0], p[1], start ] ], done, may, (x,y,turned) => 1 + ( turned ? TurnCost : 0 ) );
		}

		// The cheapest path (Dijkstra, over block columns and the way one came in) from any of starts
		// ([x, y, way: a Compass index, or -1 for none]) to a column done(x,y), through columns
		// may(x,y), each step costing cost(x, y, turned). [[x,y]...] from its start, or null.
		cheapestPath(starts,done,may,cost) {
			let key = (x,y,d) => x+','+y+','+d;
			let open = starts.map( ([x,y,d]) => ({ x: x, y: y, d: d, cost: 0, prev: null }) );
			let seen = {};
			while( open.length ) {
				// The cheapest next (paths are short: a room's width or two, a hall's stretch).
				let bi = 0;
				for( let k=1 ; k<open.length ; ++k ) if( open[k].cost < open[bi].cost ) bi = k;
				let n = open.splice( bi, 1 )[0];
				if( seen[key(n.x,n.y,n.d)] ) continue;
				seen[key(n.x,n.y,n.d)] = true;
				if( done(n.x,n.y) ) {
					let path = [];
					for( let m = n ; m ; m = m.prev ) path.push( [m.x,m.y] );
					return path.reverse();
				}
				Compass.forEach( (c,d) => {
					let x = n.x+c.x, y = n.y+c.y;
					if( !may(x,y) || seen[key(x,y,d)] ) return;
					open.push( { x: x, y: y, d: d, cost: n.cost + cost( x, y, n.d >= 0 && n.d != d ), prev: n } );
				} );
			}
			return null;
		}

		// Each hall's bridges (Ken, 1 Dec 2026): per level stretch of it (its units between stairs),
		// one path from its first unit's way in to its last unit's way out (a door's middle block,
		// or a stair's whole edge), free over the floor the cut left, and where it must cross the
		// cut a bridge, dearer away from a wall, dearer for each turn, and dearer near the chasm's
		// line. The blocks of it the cut opened become bridge. A stair isn't bridged: one climbs
		// its cut edge.
		hallBridges(course) {
			let c = this.c, g = this.g, r = course.result;
			// Each column of a stretch is floor the cut left (Floor), cut (Cut), or neither: a
			// channel's water one wades (Wade), dearer than any bridge.
			let Floor = 0, Cut = 1, Wade = 2;
			let FloorCost = 0.01, BridgeCost = 1, OffWall = 4, TurnCost = 3, NearLine = 0.5, WadeCost = 20;
			let half = RiftWide/2;
			for( let id of Object.keys( c.layout.halls ).sort() ) {
				let path = c.layout.halls[id].path, ends = c.layout.ends[id];
				// Where a room's door meets the hall's unit p: the middle block of p's side toward it.
				let doorEdge = (p,roomId) => {
					let d = c.layout.rooms[roomId].doors.find( d => d.hall == id && d.x+Compass[d.dir].x == p.x && d.y+Compass[d.dir].y == p.y );
					if( !d ) throw new Error( 'Rift: '+id+'\'s unit ('+bk(p.x,p.y,p.z)+') is beside no door of '+roomId );
					let out = Compass[d.dir];
					return [ [ p.x*U+1-out.x, p.y*U+1-out.y ] ];
				};
				// The blocks of p's side toward the unit q (a stair).
				let sideEdge = (p,q) => {
					let dx = q.x-p.x, dy = q.y-p.y, out = [];
					for( let k=0 ; k<U ; ++k ) out.push( dx ? [ p.x*U + (dx > 0 ? U-1 : 0), p.y*U+k ] : [ p.x*U+k, p.y*U + (dy > 0 ? U-1 : 0) ] );
					return out;
				};
				for( let a=0 ; a<path.length ; ++a ) {
					if( path[a].stair ) continue;
					let b = a;
					while( b+1 < path.length && !path[b+1].stair ) ++b;
					let run = path.slice( a, b+1 ), z = run[0].z*U-1;
					if( run.some( p => p.z != run[0].z ) ) throw new Error( 'Rift: '+id+'\'s units '+a+'..'+b+' change level with no stair' );
					let cells = {}, anyCut = false;
					for( let p of run ) for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
						let x = p.x*U+i, y = p.y*U+j, k = g.index(x,y,z);
						let kind = g.mat[k] == Mat.OPEN && g.cut[k] == Opened ? Cut : isOpen( g.mat[k] ) ? Wade : Floor;
						cells[ ck(x,y) ] = kind;
						anyCut = anyCut || kind == Cut;
					}
					let from = a == 0 ? doorEdge( run[0], ends.from ) : sideEdge( run[0], path[a-1] );
					let to = b == path.length-1 ? doorEdge( run[run.length-1], ends.to ) : sideEdge( run[run.length-1], path[b+1] );
					a = b;
					if( !anyCut ) continue;
					let goal = {};
					for( let [x,y] of to ) goal[ ck(x,y) ] = true;
					let wall = (x,y) => Compass.some( d => cells[ ck(x+d.x,y+d.y) ] === undefined && !isOpen( g.get( x+d.x, y+d.y, z+1 ) ) );
					let line = this.cheapestPath( from.map( ([x,y]) => [ x, y, -1 ] ), (x,y) => goal[ck(x,y)], (x,y) => cells[ck(x,y)] !== undefined, (x,y,turned) => {
						let kind = cells[ck(x,y)];
						if( kind == Floor ) return FloorCost;
						if( kind == Wade ) return WadeCost + ( turned ? TurnCost : 0 );
						let off = course.off[ (x-g.x0)*g.sy + (y-g.y0) ];
						return BridgeCost + ( wall(x,y) ? 0 : OffWall ) + ( turned ? TurnCost : 0 ) + NearLine*( half - min( off, half ) );
					} );
					if( !line ) throw new Error( 'Rift: no way across '+id+'\'s units '+(b-run.length+1)+'..'+b );
					for( let [x,y] of line ) {
						if( cells[ck(x,y)] != Cut ) continue;
						let i = g.index(x,y,z);
						g.mat[i] = Mat.BRIDGE;
						r.bridges += 1;
						if( this.main[id] ) r.mainBridges += 1;
					}
				}
			}
		}

		// Each room's crossings (blocks, x and y): { room, ns (true: north–south), a, b, name }, a and
		// b the middle of its two ends at the room's sides.
		crossings() {
			let c = this.c, out = [];
			for( let id of this.rooms ) {
				let columns = Object.values( c.columns[id] );
				for( let ns of [ true, false ] ) {
					// ns: across x, from the least y to the most; else across y, from the least x.
					let u = (col) => ns ? col.x : col.y, v = (col) => ns ? col.y : col.x;
					let lo = Infinity, hi = -Infinity;
					for( let col of columns ) { lo = min( lo, u(col) ); hi = max( hi, u(col) ); }
					let at = [ lo+RiftInset, floor( (lo+hi)/2 ), hi-RiftInset ].filter( (w,k,all) => w >= lo && w <= hi && all.indexOf(w) == k );
					for( let w of at ) {
						let line = columns.filter( col => u(col) == w );
						if( !line.length ) continue;
						let v0 = min( ...line.map(v) ), v1 = max( ...line.map(v) ) + 1, mid = w + 0.5;
						out.push( { room: id, ns: ns, a: ns ? [ mid, v0 ] : [ v0, mid ], b: ns ? [ mid, v1 ] : [ v1, mid ], name: (ns ? 'north–south' : 'east–west')+' at '+w } );
					}
				}
			}
			return out;
		}

		// The course: crossings and the bee lines between them, as a line of points, and each
		// column's distance across from it, wandering, in blocks: off[column].
		course(rand,across) {
			let c = this.c, g = this.g;
			let all = this.crossings();
			let mains = c.story.main.filter( b => b.kind == 'room' && b !== c.story.entry ).map( b => b.id );
			let first = all.filter( k => mains.includes( k.room ) );
			if( !first.length ) throw new Error( 'Rift: no room on the main path past the entry ('+mains.join(', ')+') offers a crossing' );
			// Missing the river (across.behind, js/river.js): through a room behind its spring, if any is.
			let pool = first;
			if( across && across.behind ) {
				let behind = all.filter( k => ( (k.a[0]+k.b[0])/2 - across.from.x ) * across.way[0] + ( (k.a[1]+k.b[1])/2 - across.from.y ) * across.way[1] < -Behind );
				if( behind.length ) pool = behind;
			}
			let start = pool[ rand.intRange( 0, pool.length ) ];
			let flip = rand.intRange( 0, 2 ) == 1;
			let [a0,b0] = flip ? [ start.b, start.a ] : [ start.a, start.b ];
			let unit = (p,q) => { let l = hypot( q[0]-p[0], q[1]-p[1] ); return [ (q[0]-p[0])/l, (q[1]-p[1])/l ]; };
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
						let [e,x] = hypot( k.a[0]-p[0], k.a[1]-p[1] ) <= hypot( k.b[0]-p[0], k.b[1]-p[1] ) ? [ k.a, k.b ] : [ k.b, k.a ];
						let vx = e[0]-p[0], vy = e[1]-p[1], d = hypot( vx, vy );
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
			let far = g.sx + g.sy;	// past the grid's edge either way, as the last crossing ran
			let points, pStart, pEnd;
			if( across ) {
				// Straight through the middle of the first crossing, 60 to 90 degrees off the river.
				let a = atan2( across.way[1], across.way[0] ) + rand.floatRange( Across[0], Across[1] ) * PI/180 * ( rand.intRange( 0, 2 ) ? 1 : -1 );
				let d = [ cos(a), sin(a) ], m = [ (a0[0]+b0[0])/2, (a0[1]+b0[1])/2 ];
				pStart = [ m[0]-d[0], m[1]-d[1] ]; pEnd = [ m[0]+d[0], m[1]+d[1] ];
				points = [ [ m[0]-d[0]*far, m[1]-d[1]*far ], [ m[0]+d[0]*far, m[1]+d[1]*far ] ];
			}
			else {
				let ahead = [], behind = [];
				let back = [ -way[0], -way[1] ];
				let hEnd, hStart;
				[pEnd,hEnd] = onward( b0, way, way, ahead, (id) => rooms.push(id) );
				[pStart,hStart] = onward( a0, back, back, behind, (id) => rooms.unshift(id) );
				points = [ [ pStart[0]+hStart[0]*far, pStart[1]+hStart[1]*far ], ...behind.reverse(), a0, b0, ...ahead, [ pEnd[0]+hEnd[0]*far, pEnd[1]+hEnd[1]*far ] ];
			}
			// Its wandering line: points along the course every half block, each moved across it by
			// the wander there. Each column's off is its distance from the nearest point of that line,
			// stamped round each point within RiftWide/2+1 (what the lights' pass looks at); half a
			// block apart, a point's distance is within a sixtieth of a block of the line's. An
			// unsigned distance from the drawn line, so a bend makes no slivers, as a signed one from
			// the nearest segment did (Ken, 1 Dec 2026: a 1×1 shaft beside a bend). Only points
			// within reach of the grid are stamped: the course runs far past it either way.
			let wave = rand.floatRange( RiftWave[0], RiftWave[1] ), phase = rand.floatRange( 0, 2*PI );
			let reach = RiftWide/2 + 1, reach2 = reach*reach;
			let gx0 = g.x0, gy0 = g.y0, sy = g.sy;
			let off2 = new Float32Array( g.sx*g.sy ).fill( Infinity );
			// A block of rock between it and the grid's edge on every side, for its seal.
			let xLo = g.x0+1, xHi = g.x0+g.sx-2, yLo = g.y0+1, yHi = g.y0+g.sy-2;
			let along = 0;
			for( let i=0 ; i+1<points.length ; ++i ) {
				let [ax,ay] = points[i], [bx,by] = points[i+1];
				let len = hypot( bx-ax, by-ay ), dx = (bx-ax)/len, dy = (by-ay)/len;
				for( let t=0 ; t<len ; t+=0.5 ) {
					let w = RiftWiggle*sin( 2*PI*(along+t)/wave + phase );
					let px = ax + dx*t - dy*w, py = ay + dy*t + dx*w;
					let xa = max( xLo, floor(px-reach) ), xb = min( xHi, ceil(px+reach) );
					let ya = max( yLo, floor(py-reach) ), yb = min( yHi, ceil(py+reach) );
					for( let x=xa ; x<=xb ; ++x ) {
						let ex = x+0.5-px, k0 = (x-gx0)*sy - gy0;
						for( let y=ya ; y<=yb ; ++y ) {
							let ey = y+0.5-py, d2 = ex*ex + ey*ey;
							if( d2 < off2[k0+y] ) off2[k0+y] = d2;
						}
					}
				}
				along += len;
			}
			// A column at its full width with at most one such beside it is a nub, a one-block nook
			// off its side: not cut.
			let half = RiftWide/2, half2 = half*half, nubs = [];
			for( let x=xLo ; x<=xHi ; ++x ) for( let y=yLo ; y<=yHi ; ++y ) {
				let k = (x-gx0)*sy + (y-gy0);
				if( off2[k] > half2 ) continue;
				let n = (off2[k-sy] <= half2) + (off2[k+sy] <= half2) + (off2[k-1] <= half2) + (off2[k+1] <= half2);
				if( n <= 1 ) nubs.push(k);
			}
			for( let k of nubs ) off2[k] = Infinity;
			// Each column's distance, and the columns it cuts (cols) and those within reach (near),
			// as x,y pairs, so the passes over the cut visit only those.
			let off = new Float32Array( g.sx*g.sy ).fill( Infinity ), cols = [], near = [];
			for( let x=xLo ; x<=xHi ; ++x ) for( let y=yLo ; y<=yHi ; ++y ) {
				let k = (x-gx0)*sy + (y-gy0);
				if( off2[k] > reach2 ) continue;
				off[k] = sqrt( off2[k] );
				near.push( x, y );
				if( off[k] <= half ) cols.push( x, y );
			}
			// Its way, overall: from its first crossing's start to its last's end (js/river.js runs
			// off it).
			let overall = unit( pStart, pEnd );
			// Running straight, the rooms it crosses are whichever its cut meets.
			if( across ) {
				rooms = Object.keys( c.layout.rooms ).filter( id => Object.values( c.columns[id] ).some( col => off[ (col.x-gx0)*sy + (col.y-gy0) ] <= half ) );
			}
			return { rooms: rooms, points: points, off: off, cols: cols, near: near, way: overall, at: pStart };
		}

		// Calls fn( x, y, z, index ) for each block a course opens, each column bottom up.
		each(course,fn) {
			let g = this.g, cols = course.cols, halves = [];
			for( let z=this.bottom ; z<=this.top ; ++z ) halves.push( this.width(z)/2 );
			for( let k=0 ; k<cols.length ; k+=2 ) {
				let x = cols[k], y = cols[k+1];
				let d = course.off[ (x-g.x0)*g.sy + (y-g.y0) ], i = g.index(x,y,this.bottom);
				for( let z=this.bottom ; z<=this.top ; ++z, ++i ) {
					if( d <= halves[z-this.bottom] ) fn( x, y, z, i );
				}
			}
		}
		inside(course,x,y,z) {
			let g = this.g;
			if( !g.has(x,y,z) || z < this.bottom || z > this.top ) return false;
			return course.off[ (x-g.x0)*g.sy + (y-g.y0) ] <= this.width(z)/2;
		}

		// across: { way, from, behind }, when the river leads (js/river.js, River.prepare): the chasm
		// then runs straight, 60 to 90 degrees off its way, through a main room (one behind its
		// spring at from, if behind and there is one), crossing whatever else it meets (Ken, 1 Dec
		// 2026: "it is ok if the chasm only intersects a few rooms"). Else it leads, from room to
		// room, and the river runs off it.
		cut(across) {
			this.across = across || null;
			this.extent();
			this.survey();
			this.chosen = this.course( this.c.story.rng( 'rift' ), this.across );
			this.apply( this.chosen );
			return this;
		}

		apply(course) {
			let c = this.c, g = this.g;
			let keep = new Uint8Array( g.mat.length );
			let r = course.result = { bridges: 0, mainBridges: 0, stairs: 0, reached: 0, moved: 0, bridged: 0, bridgedBlocks: 0, unmended: 0, lightsLost: 0 };
			// Notables it cuts round keep their place and the block under it, till mend has walked.
			let cutRound = [];
			for( let n of this.notables ) {
				let [x,y,z] = n.at;
				if( !this.inside(course,x,y,z) && !this.inside(course,x,y,z-1) ) continue;
				keep[ g.index(x,y,z) ] = 1;
				keep[ g.index(x,y,z-1) ] = 1;
				cutRound.push(n);
			}
			this.cutRound = cutRound;
			this.keep = keep;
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
					g.level[i] = floor( z/U );
				}
				opened.push( x, y, z );
			} );
			this.hallBridges( course );
			// Lights with nothing left to hang on or stand on go, near the cut: within a block and a
			// half of its widest.
			for( let pass of [ Hanging.concat(Standing), [Mat.FLAME] ] ) {
				let inPass = new Uint8Array( MatName.length );	// looked up per block, not searched
				for( let m of pass ) inPass[m] = 1;
				for( let k=0 ; k<course.near.length ; k+=2 ) {
					let x = course.near[k], y = course.near[k+1], i = g.index(x,y,this.bottom);
					for( let z=this.bottom ; z<=this.top ; ++z, ++i ) {
						let m = g.mat[i];
						if( !inPass[m] ) continue;
						let held = m == Mat.FLAME ? g.get(x,y,z-1) == Mat.BRAZIER
							: Standing.includes(m) ? !isOpen( g.get(x,y,z-1) )
							: Compass.some( d => !isOpen( g.get(x+d.x,y+d.y,z) ) );
						if( held ) continue;
						g.mat[i] = Mat.OPEN;
						if( m != Mat.FLAME ) r.lightsLost += 1;
					}
				}
			}
			this.finish( opened );
		}

		// Round the blocks it opened (opened: x, y, z in threes), its seal (as Carving.seal), and its
		// sides climbing stone (as Carving.climbWalls). Every opened block is a block inside the
		// grid's edge (course and extent keep it so), so its neighbours are found by index, unchecked.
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
				let i = g.index(x,y,z), style = g.style[i];
				for( let o of near26 ) {
					let n = i+o;
					if( mat[n] != Mat.VOID ) continue;
					// Outside the grid, above its top or below its bottom, is void (BlockGrid.get).
					let up = n%sz == sz-1 ? Mat.VOID : mat[n+1], down = n%sz == 0 ? Mat.VOID : mat[n-1];
					mat[n] = isOpen(up) ? Mat.FLOOR : isOpen(down) ? Mat.CEILING : Mat.WALL;
					g.style[n] = style;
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

		// Each Notable no tap reaches from where one walks to and back from (walk: Carving.walkAll's),
		// cut round or left on a ledge the cut cut off (ruined seed 77: a plinth on a strip of floor
		// beside the chasm), is mended (Ken, 1 Dec 2026, d3): moved to the nearest floor in its room
		// one walks to and back from; else a bridge a block wide to it from such floor; else left,
		// for the check to report. Whether it changed anything.
		mend(walk) {
			let c = this.c, g = this.g, r = this.chosen.result;
			let changed = false, opened = [];
			let ok = (x,y,z) => { let i = g.index(x,y,z); return walk.reached.seen[i] && walk.back[i]; };
			for( let n of this.notables ) {
				let [x,y,z] = n.at;
				if( c.tapped( walk, x, y, z ) ) { r.reached += 1; continue; }
				changed = true;
				let to = this.freeFloor( n, ok );
				if( to ) {
					for( let dz of [0,-1] ) {
						let i = g.index(x,y,z+dz);
						if( !this.keep[i] ) continue;	// the floor under it, outside the cut, stays
						this.keep[i] = 0;
						g.mat[i] = Mat.OPEN;
						g.cut[i] = Opened;
						opened.push( x, y, z+dz );
					}
					if( g.get(x,y,z) == n.mat ) g.set( x, y, z, Mat.OPEN );
					g.set( to.col.x, to.col.y, to.col.feet, n.mat );
					[ n.item.bx, n.item.by ] = to.local;
					n.at = [ to.col.x, to.col.y, to.col.feet ];
					r.moved += 1;
					continue;
				}
				let mine = (px,py) => { let a = this.at[ck(px,py)]; return a && a.room == n.room.id; };
				let path = this.straightPath( [x,y], null, (px,py) => (px != x || py != y) && ok( px, py, z ), mine );
				if( path ) {
					for( let [px,py] of path.slice( 1, -1 ) ) {
						let i = g.index( px, py, z-1 );
						// Floor already there (walking didn't reach it: the check will say so) needs no bridge.
						if( isOpen( g.mat[i] ) && g.mat[i] != Mat.OPEN ) throw new Error( 'Rift: a bridge to the '+MatName[n.mat]+' at ('+bk(x,y,z)+') meets '+MatName[g.mat[i]]+' at ('+bk(px,py,z-1)+'), not the open cut' );
						if( g.mat[i] == Mat.OPEN ) { g.mat[i] = Mat.BRIDGE; r.bridgedBlocks += 1; }
					}
					r.bridged += 1;
					continue;
				}
				r.unmended += 1;
			}
			if( opened.length ) this.finish( opened );
			return changed;
		}

		// Free floor in a Notable's room for it, nearest where it was: a block column one walks to
		// and back from (ok), with a place beside it one does too, off the room's path, not a stair
		// nor a bridge, open over it.
		freeFloor(n,ok) {
			let c = this.c, g = this.g, room = n.room;
			let best = null;
			for( let k in c.columns[room.id] ) {
				let col = c.columns[room.id][k];
				let [lbx,lby] = k.split(',').map(Number);
				if( col.stair || room.inside.path[ ck( floor(lbx/U), floor(lby/U) ) ] ) continue;
				if( g.get(col.x,col.y,col.feet) != Mat.OPEN || !isOpen( g.get(col.x,col.y,col.feet+1) ) ) continue;
				let under = g.get(col.x,col.y,col.feet-1);
				if( isOpen(under) || under == Mat.BRIDGE || this.keep[ g.index(col.x,col.y,col.feet) ] ) continue;
				if( !ok( col.x, col.y, col.feet ) ) continue;
				if( !Compass.some( d => ok( col.x+d.x, col.y+d.y, col.feet ) ) ) continue;
				let d = hypot( col.x-n.at[0], col.y-n.at[1] ) + abs( col.feet-n.at[2] )*U;
				if( !best || d < best.d ) best = { d: d, col: col, local: [lbx,lby] };
			}
			return best;
		}

		text() {
			let k = this.chosen, r = k.result;
			return 'chasm: across '+k.rooms.join(', ')+', '+this.bottom+'..'+this.top+' high, '+r.bridges+' blocks of bridge ('+r.mainBridges+' on the main path), '+r.stairs+' steps cut, Notables: '+r.reached+' reached, '+r.moved+' moved, '+r.bridged+' bridged to ('+r.bridgedBlocks+' blocks), '+r.unmended+' not mended, '+r.lightsLost+' lights lost';
		}
	}
	Rift.margin = RiftMargin;
	Rift.notable = Notable;
	Rift.opened = Opened;

	return {
		Rift: Rift,
	};
});
