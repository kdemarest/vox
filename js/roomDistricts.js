Module.add('roomDistricts',function() {

	// Districts in a room (design.md, 3. Rooms, Room add-ons, Districts in a room; Ken, 3 Dec 2026).
	// Works on a room's footprint alone, in blocks (design.md, Rooms in blocks): its outline, in the
	// room's own frame, as js/room.js plans give it. Blu dungeons' rooms take it (js/bluLayout.js
	// RoomOffer plans them, js/carve.js carveRoom builds them).
	//
	//   let d = planDistricts( footprint, seed, roomHeight, opts )
	//     footprint: a js/room.js Outline (w, d, has(x,y)), flat (floor 0).
	//     seed: an integer. roomHeight: the open blocks over the room's floor (its wall).
	//     opts.level0: blocks [x,y] whose district stays at the room's floor.
	//     opts.count: how many districts, in place of the draw.
	//     opts.dais: the blocks [x,y] of the room's dais (js/room.js, plan.dais): kept in one district,
	//		never rimmed, a block over it; the districts beside it no higher than its top, no stair on it.
	//     opts.axis: the room is mirrored across x = (w-1)/2 (its dais on that line: plan.axis): its
	//		districts are cut alike either side, each pair across it at one height.
	//     opts.sockets: the room's sockets (door spots, js/room.js: the floor's block just inside the
	//		doorway and the way its wall faces, {x,y,dir}); each is kept clear of stairs and rims, so
	//		the socket stands at its district's height.
	//   d.districts	[{ id, name, blocks, height, edge, drawn, rimmed, pit, floor }], blocks [x,y]
	//				in the room's block frame. height: its floor (a pit's bottom); edge: the level along
	//				its outline (0 for a pit, else its height); drawn: the height the draw gave; rimmed:
	//				a sunken district chosen to be a stepped pit; pit: a rimmed district's depth (0 if
	//				flat or plain); floor: true for the one forced to the room's floor
	//   d.stairs		[{ kind, between: [a,b], blocks: [[x,y,top,dir]] }], dir the way up (js/room.js Compass)
	//   d.rims		[{ district, level, blocks }], a pit's rings, outermost (level 0) first; its bottom
	//				(the district's height) is not among them
	//   d.joins		[{ between: [a,b], how }] the spanning tree that makes every district reachable:
	//				how is 'level', 'step' (a rise of one block, walkable anywhere), or a stair's index
	//   d.topAt(x,y)	the floor's level at a block column, relative to the room's floor: whatever
	//				stands there (a feature, a light, decor, a sill) moves up or down by it
	//   d.stairAt(x,y)	whether a block column is a stair's step; d.nearStair(x,y) a step or beside one
	//   d.flatAt(x,y)	a block column's height if nothing (a ring, a step or the block beside one) is on it, else null
	//   d.districtAt(x,y)	the district a block column is in
	//   d.socketHeight(x,y,dir)	a socket's height: its district's edge (Ken, 3 Dec 2026: "a raised or
	//				lowered district probably needs to adjust the height of adjacent sockets, or
	//				anything it covers"); throws if a stair or rim took the block inside it
	//   d.text()		the room from above, district letters beside heights and stairs
	//
	// The strategy:
	// 1. All in blocks: districts, stairs and rims (till 4 Dec 2026 districts were whole cells). A
	//    room with an axis (opts.axis) is cut alike either side of it; a dais is kept whole.
	// 2. Guillotine cuts: the largest region is cut by an axis line leaving both sides connected,
	//    MinBlocks or more, and MinSide or more across the cut; a cut along a step of the region's
	//    outline (an L's arm, a plus's centre)
	//    scores higher. How many: 2 to 3 + (the footprint's reflex corners)/2, at most MaxDistricts:
	//    a rectangle or an L up to 3, a T up to 4, a plus up to 5 (Ken: "an L shaped room might have
	//    two or three. a rectangle also two or three. a plus room up to five").
	// 3. Heights (Ken: "I recommend a poisson distribution where +0 is within a standard deviation"):
	//    the step's size is Poisson with mean Lambda, capped at 3, its sign even odds. With 0.7:
	//    0 49.7%, ±1 17.4% each, ±2 6.1% each, ±3 1.7% each; the standard deviation is 1.07, so 0
	//    and ±1 lie within it. Headroom clamps the top: a district keeps HeadRoom open blocks.
	//    One district, chosen by the seed, is forced to the room's floor (Ken: "force one randomly
	//    chosen district to zero"), as are those holding opts.level0's blocks.
	// 4. Sunken districts are rimmed or plain, by the seed, RimmedPct rimmed (Ken, 3 Dec 2026: "when
	//    you CHOOSE 'rimmed' for a sunken district, then I told you how rimmed should work. I did not
	//    say to eliminate the non rimmed choice"). A plain one keeps its drawn depth, its whole
	//    floor there, reached by stairs as any district. A rimmed one is a stepped pit (Ken: "that
	//    district starts at zero. then we shrink all edges by one. if xDim <= 1 || yDim <= 1 we
	//    stop. else we sink downward one tile. repeat. the height of adjacent district is
	//    irrelevant."): its outline is at 0, and each ring inward a block lower,
	//    down to the drawn depth or as deep as its size allows, whichever is less; one that can't
	//    sink at all stays at 0. Shrinking by one is an erosion: a block stays if all 8 blocks round
	//    it are in; then any block in no 2×2 square of what's left goes too (Ken: "The bottom of
	//    stepped rims should never be only one block in any horizontal dimension"). Nothing left:
	//    stop. For a rectangle that is Ken's rule exactly; an L, T or plus shrinks along its own
	//    outline, and a part that would be 1 wide stays on the ring above.
	// 5. Stairs: a spanning tree over neighbouring districts, walkable joins first (level, a
	//    one-block step), then the smallest rises between the levels along their outlines. Each
	//    tree edge still unjoined gets a stair: a meagre 1×1 run perpendicular to the edge (split
	//    across both districts if need be), or one lying parallel along it, or a band across the
	//    entire face; never on a pit's rings. Each placement must merge the two districts' walkable
	//    components and split none (step up at most one block, as the walk check: js/walkTest.js).
	//    A few extra stairs make loops.
	// 6. A last check walks the whole floor; an attempt that fails is redrawn, and after Attempts
	//    failures it throws, naming the seed: never a room with an unreachable district.

	let U = 3;					// blocks per unit, as in js/room.js
	let HeadRoom = 3;			// open blocks a district keeps over its floor: a hall's height
	let Lambda = 0.7;			// the Poisson mean of a district's step off the room's floor
	let MaxStep = 3;			// Ken: "-3 to +3"
	let RimmedPct = 50;			// of sunken districts, made stepped pits; the rest plain (as the old rims' 50%)
	let MinBlocks = 2*U*U;		// a district's least size in blocks
	let MinSide = U;			// and its least depth across the cut that made it
	let MaxDistricts = 5;
	let StairKinds = { perpendicular: 50, parallel: 30, face: 20 };	// Ken: "often ... meager 1x1 staircases, but sometimes across an entire face"
	let ExtraStairPct = 25;		// of the unjoined neighbours off the tree: a second way
	let Attempts = 40;

	let Dirs = [[0,1],[1,0],[0,-1],[-1,0]];	// js/room.js Compass: north, east, south, west
	let Letters = 'ABCDEFGHIJ';
	let ck = (x,y) => x+','+y;

	let poisson = (lambda,rand) => {
		let L = Math.exp(-lambda), k = 0, p = rand.floatRange(0,1);
		while( p > L ) { k += 1; p *= rand.floatRange(0,1); }
		return k;
	};
	let drawHeight = (rand) => {
		let k = Math.min( poisson(Lambda,rand), MaxStep );
		return rand.chance100(50) ? k : -k;
	};
	// The shares the draw gives each height, before headroom: { h: fraction }.
	let heightShares = () => {
		let p = [], sum = 0;
		for( let k=0 ; k<MaxStep ; ++k ) { p[k] = Math.exp(-Lambda) * Math.pow(Lambda,k) / [1,1,2,6,24][k]; sum += p[k]; }
		p[MaxStep] = 1-sum;
		let out = {};
		for( let h=-MaxStep ; h<=MaxStep ; ++h ) out[h] = h==0 ? p[0] : p[Math.abs(h)]/2;
		return out;
	};

	let shuffle = (list,rand) => {
		for( let i=list.length-1 ; i>0 ; --i ) { let j = rand.intRange(0,i+1); [list[i],list[j]] = [list[j],list[i]]; }
		return list;
	};
	let weightedOrder = (weights,rand) => {
		let left = Object.assign( {}, weights ), order = [];
		while( Object.keys(left).length ) {
			let total = 0;
			for( let k in left ) total += left[k];
			let r = rand.floatRange(0,total), pick = null;
			for( let k in left ) { r -= left[k]; if( r < 0 ) { pick = k; break; } }
			if( pick === null ) pick = Object.keys(left).pop();	// float rounding at the very top
			order.push(pick);
			delete left[pick];
		}
		return order;
	};

	let readOutline = (footprint) => {
		if( !footprint || typeof footprint.has != 'function' || !Number.isInteger(footprint.w) || !Number.isInteger(footprint.d) ) throw new Error( 'planDistricts: the footprint needs an outline (w, d, has(x,y): js/room.js, Outline)' );
		return footprint;
	};

	// A region is a list of block indices (y*w+x) on a grid w by d.
	let connected = (region,w,d) => {
		if( !region.length ) return false;
		let mark = new Uint8Array(w*d);
		for( let i of region ) mark[i] = 1;
		let stack = [region[0]], n = 1;
		mark[region[0]] = 2;
		while( stack.length ) {
			let i = stack.pop(), x = i%w;
			for( let j of [ x > 0 ? i-1 : -1, x < w-1 ? i+1 : -1, i-w, i+w ] ) if( j >= 0 && j < w*d && mark[j] == 1 ) { mark[j] = 2; n += 1; stack.push(j); }
		}
		return n == region.length;
	};
	// Grid points where three of the four blocks round them are in: the inner corners of an outline.
	let reflexPoints = (region,w,d) => {
		let mark = new Uint8Array(w*d), pts = [];
		for( let i of region ) mark[i] = 1;
		let at = (x,y) => x >= 0 && y >= 0 && x < w && y < d && mark[y*w+x];
		for( let px=0 ; px<=w ; ++px ) for( let py=0 ; py<=d ; ++py ) {
			if( at(px-1,py-1) + at(px,py-1) + at(px-1,py) + at(px,py) == 3 ) pts.push([px,py]);
		}
		return pts;
	};
	// whole: block indices no cut may part (a dais), or null.
	let parts = (whole,a) => { if( !whole ) return false; let n = 0; for( let i of a ) if( whole.has(i) ) ++n; return n > 0 && n < whole.size; };
	let bestCut = (region,w,d,rand,whole) => {
		let reflex = reflexPoints(region,w,d), best = null, bestScore = -1;
		let coord = [ (i) => i%w, (i) => Math.floor(i/w) ];
		for( let axis of [0,1] ) {
			let vs = region.map( coord[axis] ), lo = Math.min(...vs), hi = Math.max(...vs);
			for( let c=lo+MinSide ; c<=hi+1-MinSide ; ++c ) {
				let a = region.filter( i => coord[axis](i) < c ), b = region.filter( i => coord[axis](i) >= c );
				if( a.length < MinBlocks || b.length < MinBlocks || parts(whole,a) || !connected(a,w,d) || !connected(b,w,d) ) continue;
				let score = Math.min(a.length,b.length) / Math.max(a.length,b.length);
				if( reflex.some( p => p[axis] == c ) ) score += 1;	// along a step of the outline
				score += rand.floatRange(0,0.6);
				if( score > bestScore ) { best = [a,b]; bestScore = score; }
			}
		}
		return best;
	};
	// A region's mirror across the room's axis, x to w-1-x.
	let mirrorOf = (region,w) => region.map( i => { let x = i%w; return i - x + (w-1-x); } );
	// The best cut of a region that is its own mirror: across the axis (a line of y, both sides
	// their own mirrors), or a mirrored pair of lines of x (a side and its mirror, a pair, and what's
	// between them, its own mirror), the latter only with room for two more districts (room).
	let axisCut = (region,w,d,rand,whole,room) => {
		let reflex = reflexPoints(region,w,d), best = null, bestScore = -1;
		let ys = region.map( i => Math.floor(i/w) ), y0 = Math.min(...ys), y1 = Math.max(...ys);
		let fair = (score) => score + rand.floatRange(0,0.6);
		for( let c=y0+MinSide ; c<=y1+1-MinSide ; ++c ) {
			let a = region.filter( i => Math.floor(i/w) < c ), b = region.filter( i => Math.floor(i/w) >= c );
			if( a.length < MinBlocks || b.length < MinBlocks || parts(whole,a) || !connected(a,w,d) || !connected(b,w,d) ) continue;
			let score = fair( Math.min(a.length,b.length) / Math.max(a.length,b.length) + ( reflex.some( p => p[1] == c ) ? 1 : 0 ) );
			if( score > bestScore ) { best = [ { a: a }, { a: b } ]; bestScore = score; }
		}
		if( room >= 2 ) {
			let xs = region.map( i => i%w ), x0 = Math.min(...xs);
			for( let c=x0+MinSide ; w-2*c >= MinSide ; ++c ) {
				let side = region.filter( i => i%w < c ), mid = region.filter( i => i%w >= c && i%w < w-c );
				if( side.length < MinBlocks || mid.length < MinBlocks || parts(whole,mid) || !connected(side,w,d) || !connected(mid,w,d) ) continue;
				let score = fair( Math.min(side.length,mid.length) / Math.max(side.length,mid.length) + ( reflex.some( p => p[0] == c ) ? 1 : 0 ) );
				if( score > bestScore ) { best = [ { a: side, b: mirrorOf(side,w) }, { a: mid } ]; bestScore = score; }
			}
		}
		return best;
	};
	// Cuts a region into count districts or as near as it allows: pieces { a, b }, a its blocks and b,
	// for a piece of a room with an axis, its mirror (a pair of districts at one height), else none.
	let partition = (region,w,d,count,rand,whole,axis) => {
		let pieces = [ { a: region } ];
		let n = () => pieces.reduce( (k,p) => k + ( p.b ? 2 : 1 ), 0 );
		while( n() < count ) {
			let order = pieces.map( (p,i) => ({ i: i, size: p.a.length + rand.floatRange(0,0.5) }) ).sort( (a,b) => b.size - a.size );
			let cut = null, at = -1;
			for( let o of order ) {
				let p = pieces[o.i];
				if( !axis ) { let c = bestCut( p.a, w, d, rand, whole ); cut = c && [ { a: c[0] }, { a: c[1] } ]; }
				else if( p.b ) {
					// A pair: one side cut, its mirror alike; two districts more.
					if( n() + 2 > count ) continue;
					let c = bestCut( p.a, w, d, rand, whole );
					cut = c && c.map( a => ({ a: a, b: mirrorOf(a,w) }) );
				}
				else cut = axisCut( p.a, w, d, rand, whole, count - n() );
				if( cut ) { at = o.i; break; }
			}
			if( !cut ) break;	// nothing left can be cut: fewer districts, as small a footprint allows
			pieces.splice( at, 1, ...cut );
		}
		return pieces;
	};

	class Districts {
		constructor(outline,region,rand,roomHeight,opts) {
			this.outline = outline;
			this.region = region;	// its blocks' indices
			this.rand = rand;
			this.roomHeight = roomHeight;
			this.opts = opts;
			this.w = outline.w;
			this.d = outline.d;
			this.ox = 0; this.oy = 0;	// the grid's corner in the room's block frame
		}
		inside(x,y) { return x>=0 && y>=0 && x<this.w && y<this.d && this.own[y*this.w+x] >= 0; }
		idx(x,y) { return y*this.w+x; }

		attempt() {
			let rand = this.rand, w = this.w, d = this.d;
			let reflex = reflexPoints(this.region,w,d).length;
			let most = Math.min( MaxDistricts, 3 + Math.floor(reflex/2), Math.floor(this.region.length/MinBlocks) );
			let count = this.opts.count !== undefined ? this.opts.count : ( most < 2 ? 1 : rand.intRange(2,most+1) );
			let whole = this.opts.dais ? new Set( this.opts.dais.map( ([x,y]) => this.idx(x,y) ) ) : null;
			let pieces = partition( this.region, w, d, count, rand, whole, !!this.opts.axis );
			// Each piece's districts, a pair's two drawing one height (twin: the first's id).
			let regions = [], twin = [];
			for( let p of pieces ) {
				regions.push( p.a ); twin.push( -1 );
				if( p.b ) { regions.push( p.b ); twin.push( regions.length-2 ); }
			}

			this.own = new Int16Array(w*d).fill(-1);
			this.top = new Int8Array(w*d);
			this.used = new Uint8Array(w*d);	// 0 floor, 1 rim, 2 stair, 3 kept clear inside a socket
			let top = Math.min( MaxStep, this.roomHeight - HeadRoom );
			let level0 = new Set( (this.opts.level0 || []).map( ([x,y]) => ck(x,y) ) );
			let floorAt = rand.intRange(0,regions.length);	// Ken: "force one randomly chosen district to zero"
			if( twin[floorAt] >= 0 ) floorAt = twin[floorAt];	// a pair's: both
			let draws = [];
			this.districts = regions.map( (region,id) => {
				let keep = id == floorAt || twin[id] == floorAt && floorAt >= 0 || region.some( i => level0.has( ck( i%w, Math.floor(i/w) ) ) );
				let drawn = drawHeight(rand);	// drawn even when kept, so the forced one leaves the others' draws as they were
				let rim = rand.chance100(RimmedPct);	// likewise drawn for every district; it counts only for a sunken one
				if( twin[id] >= 0 ) [drawn,rim] = draws[twin[id]];	// a pair's second: its first's
				draws[id] = [drawn,rim];
				let height = keep ? 0 : Math.min( top, drawn );
				let blocks = [];
				for( let i of region ) {
					this.own[i] = id;
					this.top[i] = height;
					blocks.push( [ i%w, Math.floor(i/w) ] );
				}
				return { id: id, name: Letters[id], blocks: blocks, height: height, edge: height, drawn: drawn, rimmed: height < 0 && rim, pit: 0, floor: id == floorAt };
			});
			// The dais (Ken, 4 Dec 2026): a block over its district, which is never a stepped pit, and
			// no district beside it higher than its top; nothing else on it (no stair, kept clear).
			this.daisAt = new Set();
			if( whole ) {
				let under = this.districts[ this.own[ [...whole][0] ] ];
				for( let i of whole ) if( this.own[i] != under.id ) throw new Error( 'planDistricts: a cut parted the dais (js/roomDistricts.js, partition)' );
				under.rimmed = false;
				if( under.height + 1 > top ) { under.height = under.edge = top - 1; for( let [x,y] of under.blocks ) this.top[this.idx(x,y)] = under.height; }
				let crown = under.height + 1;
				for( let i of whole ) { this.top[i] = crown; this.used[i] = 3; this.daisAt.add(i); }
				let beside = new Set();
				for( let i of whole ) { let x = i%w, y = Math.floor(i/w); for( let [dx,dy] of Dirs ) if( this.inside(x+dx,y+dy) ) beside.add( this.own[this.idx(x+dx,y+dy)] ); }
				for( let id of beside ) {
					let s = this.districts[id];
					if( s == under || s.height <= crown ) continue;
					s.height = s.edge = crown;
					for( let [x,y] of s.blocks ) this.top[this.idx(x,y)] = crown;
				}
			}
			for( let sk of this.opts.sockets || [] ) {
				let [x,y] = this.insideSocket(sk);
				this.used[this.idx(x,y)] = 3;
			}
			for( let c of level0 ) if( !this.outline.has( ...c.split(',').map(Number) ) ) throw new Error( 'planDistricts: opts.level0 block '+c+' is not in the footprint' );

			// Neighbouring districts, and the block pairs across each one's edge.
			this.edges = {};
			for( let y=0 ; y<d ; ++y ) for( let x=0 ; x<w ; ++x ) {
				let a = this.own[this.idx(x,y)];
				if( a < 0 ) continue;
				for( let dir of [0,1] ) {
					let nx = x+Dirs[dir][0], ny = y+Dirs[dir][1];
					if( !this.inside(nx,ny) ) continue;
					let b = this.own[this.idx(nx,ny)];
					if( b == a ) continue;
					let key = Math.min(a,b)+'-'+Math.max(a,b);
					(this.edges[key] = this.edges[key] || { a: Math.min(a,b), b: Math.max(a,b), pairs: [] }).pairs.push( [this.idx(x,y), this.idx(nx,ny), dir] );
				}
			}

			this.rims = [];
			for( let s of this.districts ) if( s.rimmed ) this.makePit(s);	// a plain sunken one keeps its drawn floor

			this.stairs = [];
			this.joins = [];
			if( !this.connectAll() ) return false;
			let comps = this.components();
			if( comps.count != 1 ) return false;
			return true;
		}

		// A rimmed sunken district becomes a stepped pit (the strategy, 4): its outline at 0, each
		// ring inward a block lower, to its drawn depth or as deep as its size allows.
		makePit(s) {
			let w = this.w, want = -s.height, cur = new Set( s.blocks.map( ([x,y]) => this.idx(x,y) ) );
			let has = (set,x,y) => this.inside(x,y) && set.has(this.idx(x,y));
			let rings = [];
			while( rings.length < want ) {
				let eroded = new Set();
				for( let i of cur ) {
					let x = i%w, y = Math.floor(i/w), all = true;
					for( let dx=-1 ; dx<=1 && all ; ++dx ) for( let dy=-1 ; dy<=1 && all ; ++dy ) all = has(cur,x+dx,y+dy);
					if( all ) eroded.add(i);
				}
				let next = new Set();
				for( let i of eroded ) {
					let x = i%w, y = Math.floor(i/w);
					let inSquare = [[0,0],[-1,0],[0,-1],[-1,-1]].some( ([sx,sy]) => has(eroded,x+sx,y+sy) && has(eroded,x+sx+1,y+sy) && has(eroded,x+sx,y+sy+1) && has(eroded,x+sx+1,y+sy+1) );
					if( inSquare ) next.add(i);
				}
				if( !next.size ) break;	// Ken: "if xDim <= 1 || yDim <= 1 we stop"
				rings.push( [...cur].filter( i => !next.has(i) ) );
				cur = next;
			}
			s.pit = rings.length;
			s.height = -rings.length;
			s.edge = 0;
			for( let [k,ring] of rings.entries() ) {
				let blocks = [];
				for( let i of ring ) {
					this.top[i] = -k;
					if( this.used[i] != 3 ) this.used[i] = 1;	// a socket's block keeps its place on the outline, at the edge's level
					blocks.push( [i%w + this.ox, Math.floor(i/w) + this.oy] );
				}
				this.rims.push( { district: s.id, level: -k, blocks: blocks } );
			}
			for( let i of cur ) this.top[i] = s.height;
		}

		// The walkable components of the floor: 4-neighbours whose floors differ by a block or less.
		components() {
			let w = this.w, n = this.w*this.d, comp = new Int16Array(n).fill(-1), count = 0, stack = [];
			for( let s=0 ; s<n ; ++s ) {
				if( this.own[s] < 0 || comp[s] >= 0 ) continue;
				comp[s] = count; stack.push(s);
				while( stack.length ) {
					let i = stack.pop(), x = i%w, y = Math.floor(i/w);
					for( let [dx,dy] of Dirs ) {
						if( !this.inside(x+dx,y+dy) ) continue;
						let j = this.idx(x+dx,y+dy);
						if( comp[j] < 0 && Math.abs(this.top[j]-this.top[i]) <= 1 ) { comp[j] = count; stack.push(j); }
					}
				}
				count += 1;
			}
			return { comp: comp, count: count };
		}
		joined(e) {
			return e.pairs.some( ([p,q]) => Math.abs(this.top[p]-this.top[q]) <= 1 );
		}

		connectAll() {
			let rand = this.rand, edges = shuffle( Object.values(this.edges), rand );
			let inTree = new Set([0]), tree = new Set();
			let rise = (e) => this.joined(e) ? 0 : Math.abs( this.districts[e.a].edge - this.districts[e.b].edge );
			while( inTree.size < this.districts.length ) {
				let cand = edges.filter( e => inTree.has(e.a) != inTree.has(e.b) );
				if( !cand.length ) throw new Error( 'planDistricts: districts '+[...inTree].map( i => Letters[i] ).join('')+' touch no others; the partition left the footprint in pieces' );
				let e = cand.reduce( (m,c) => rise(c) < rise(m) ? c : m );
				tree.add(e);
				inTree.add(e.a); inTree.add(e.b);
			}
			for( let e of edges ) {
				let isTree = tree.has(e);
				if( this.joined(e) ) {
					if( isTree ) this.joins.push( { between: [e.a,e.b], how: this.districts[e.a].edge == this.districts[e.b].edge ? 'level' : 'step' } );
					continue;
				}
				if( !isTree && !rand.chance100(ExtraStairPct) ) continue;
				let placed = this.placeStair(e,isTree);
				if( placed === null ) {
					if( isTree ) return false;
					continue;	// an extra way that found no room is only a loop less
				}
				if( isTree ) this.joins.push( { between: [e.a,e.b], how: placed } );
			}
			return true;
		}

		// Tries the stair kinds in a weighted order for edge e; sets the steps and returns the stair's
		// index, or null if none fits. A placement must merge e's districts and split nothing.
		placeStair(e,isTree) {
			let rand = this.rand, before = this.components();
			let sameAlready = before.comp[e.pairs[0][0]] == before.comp[e.pairs[0][1]];
			let want = isTree && !sameAlready ? before.count-1 : before.count;
			for( let kind of weightedOrder(StairKinds,rand) ) {
				for( let steps of this.candidates(kind,e) ) {
					let saved = steps.map( ([i]) => [i, this.top[i], this.used[i]] );
					for( let [i,t] of steps ) { this.top[i] = t; this.used[i] = 2; }
					let after = this.components();
					let ok = after.count <= want && after.comp[e.pairs[0][0]] == after.comp[e.pairs[0][1]];
					if( ok ) {
						// Its way up now, while each step's head is as placed: a later stair may cut it.
						this.stairs.push( { kind: kind, between: [e.a,e.b], blocks: steps.map( ([i,t]) => [i%this.w+this.ox, Math.floor(i/this.w)+this.oy, t, this.upDir( i%this.w, Math.floor(i/this.w) )] ) } );
						return this.stairs.length-1;
					}
					for( let [i,t,u] of saved ) { this.top[i] = t; this.used[i] = u; }
				}
			}
			return null;
		}

		// Placements of a kind across edge e, each a list of [blockIndex, top], in a random order.
		candidates(kind,e) {
			let rand = this.rand, w = this.w, out = [];
			let at = (i,dx,dy,k) => { let x = i%w + dx*k, y = Math.floor(i/w) + dy*k; return this.inside(x,y) ? this.idx(x,y) : -1; };
			let free = (i,dist) => i >= 0 && this.own[i] == dist && this.used[i] == 0;
			let pairs = shuffle( e.pairs.map( ([p,q,dir]) => this.top[p] <= this.top[q] ? [p,q,dir] : [q,p,dir+2] ), rand );
			for( let [lo,hi,dir] of pairs ) {
				let L = this.top[lo], H = this.top[hi], n = H-L-1, A = this.own[lo], B = this.own[hi];
				let [dx,dy] = Dirs[dir%4];
				if( n < 1 ) continue;
				if( kind == 'perpendicular' ) {
					let splits = [n, ...shuffle( Array.from( {length: n}, (_,j) => j ), rand )];	// built up from below first
					for( let j of splits ) {
						let steps = [], good = true;
						for( let k=0 ; k<j && good ; ++k ) { let i = at(lo,-dx,-dy,k); good = free(i,A); steps.push([i,L+j-k]); }
						for( let k=0 ; k<n-j && good ; ++k ) { let i = at(hi,dx,dy,k); good = free(i,B); steps.push([i,L+j+1+k]); }
						let foot = at(lo,-dx,-dy,j), head = at(hi,dx,dy,n-j);
						if( good && foot >= 0 && this.own[foot] == A && this.top[foot] == L && head >= 0 && this.own[head] == B && this.top[head] == H ) out.push(steps);
					}
				}
				if( kind == 'parallel' ) {
					for( let side of shuffle([1,3],rand) ) {
						let [ex,ey] = Dirs[(dir+side)%4];
						// Along the low side's edge, climbing toward lo, stepping across to hi from the top.
						let steps = [], good = true;
						for( let k=0 ; k<n && good ; ++k ) { let i = at(lo,-ex,-ey,k); good = free(i,A) && this.own[at(i,dx,dy,1)] == B; steps.push([i,L+n-k]); }
						let foot = at(lo,-ex,-ey,n);
						if( good && foot >= 0 && this.own[foot] == A && this.top[foot] == L ) out.push(steps);
						// Cut down along the high side's edge, from across lo up to a landing on B.
						steps = []; good = true;
						for( let k=0 ; k<n && good ; ++k ) { let i = at(hi,ex,ey,k); good = free(i,B) && this.own[at(i,-dx,-dy,1)] == A; steps.push([i,L+1+k]); }
						let head = at(hi,ex,ey,n);
						if( good && head >= 0 && this.own[head] == B && this.top[head] == H ) out.push(steps);
					}
				}
			}
			if( kind == 'face' ) {
				let p = e.pairs[0], lo = this.top[p[0]] <= this.top[p[1]] ? p[0] : p[1], hi = lo == p[0] ? p[1] : p[0];
				let L = this.top[lo], H = this.top[hi], n = H-L-1, A = this.own[lo], B = this.own[hi];
				let flat = e.pairs.every( ([a,b]) => this.used[a] == 0 && this.used[b] == 0 );
				if( n >= 1 && flat ) {
					for( let [dist,other,from,step] of shuffle( [[A,B,L,-1],[B,A,H,1]], rand ) ) {
						// A band n deep across the whole edge: in A climbing toward B, or cut into B.
						let band = this.band( dist, other, n );
						if( !band || band.length > this.districts[dist].blocks.length/2 ) continue;
						out.push( band.map( ([i,k]) => [i, step < 0 ? H-1-k : L+1+k] ) );
					}
				}
			}
			return out;
		}
		// The blocks of district dist within n of its edge with district other: [[index, distance]].
		band(dist,other,n) {
			let w = this.w, seen = new Map(), front = [];
			for( let [x,y] of this.districts[dist].blocks ) {
				let i = this.idx(x,y);
				if( Dirs.some( ([dx,dy]) => this.inside(x+dx,y+dy) && this.own[this.idx(x+dx,y+dy)] == other ) ) { seen.set(i,0); front.push(i); }
			}
			for( let k=1 ; k<n ; ++k ) {
				let next = [];
				for( let i of front ) for( let [dx,dy] of Dirs ) {
					let x = i%w+dx, y = Math.floor(i/w)+dy;
					if( !this.inside(x,y) ) continue;
					let j = this.idx(x,y);
					if( this.own[j] == dist && !seen.has(j) ) { seen.set(j,k); next.push(j); }
				}
				front = next;
			}
			for( let i of seen.keys() ) if( this.used[i] ) return null;
			return [...seen];
		}
		// The block of a socket, local: the floor's just inside its doorway, on the footprint's
		// outline, facing a wall.
		insideSocket(sk) {
			if( !sk || !Number.isInteger(sk.x) || !Number.isInteger(sk.y) || ![0,1,2,3].includes(sk.dir) ) throw new Error( 'planDistricts: a socket needs a block x,y and dir 0-3 (js/room.js Compass), not '+JSON.stringify(sk) );
			if( !this.outline.has(sk.x,sk.y) ) throw new Error( 'planDistricts: socket '+JSON.stringify(sk)+' is on no block of the footprint' );
			if( this.outline.has( sk.x+Dirs[sk.dir][0], sk.y+Dirs[sk.dir][1] ) ) throw new Error( 'planDistricts: socket '+JSON.stringify(sk)+' faces another block of the room, not a wall' );
			return [ sk.x-this.ox, sk.y-this.oy ];
		}
		// The way up from a step: toward the neighbour a block higher (the head of its run), or, on
		// the top row of a band cut into the high side where a corner of it meets no landing, away
		// from the step below.
		upDir(x,y) {
			let t = this.top[this.idx(x,y)];
			for( let want of [1,-1] ) for( let dir=0 ; dir<4 ; ++dir ) {
				let nx = x+Dirs[dir][0], ny = y+Dirs[dir][1];
				if( this.inside(nx,ny) && this.top[this.idx(nx,ny)] == t+want ) return want > 0 ? dir : (dir+2)%4;
			}
			throw new Error( 'planDistricts: the step at '+ck(x+this.ox,y+this.oy)+' has no block a level higher beside it' );
		}

		result(seed,tries) {
			let self = this, w = this.w, d = this.d;
			let stairAt = new Map();
			for( let s of this.stairs ) for( let b of s.blocks ) stairAt.set( ck(b[0],b[1]), b[3] );
			let rimAt = new Set();
			for( let r of this.rims ) for( let b of r.blocks ) rimAt.add( ck(b[0],b[1]) );
			// A stair's steps and the blocks beside them (its foot, its head, its sides): kept clear.
			let nearStair = new Set();
			for( let k of stairAt.keys() ) { let [x,y] = k.split(',').map(Number); nearStair.add(k); for( let [dx,dy] of Dirs ) nearStair.add( ck(x+dx,y+dy) ); }
			return {
				seed: seed,
				tries: tries,
				size: [w,d],
				origin: [this.ox,this.oy],
				districts: this.districts.map( s => Object.assign( {}, s, { blocks: s.blocks.map( ([x,y]) => [x+self.ox,y+self.oy] ) } ) ),
				stairs: this.stairs,
				rims: this.rims,
				joins: this.joins,
				topAt(x,y) {
					let lx = x-self.ox, ly = y-self.oy;
					if( !self.inside(lx,ly) ) throw new Error( 'planDistricts topAt: block '+ck(x,y)+' is outside the footprint' );
					return self.top[self.idx(lx,ly)];
				},
				districtAt(x,y) {
					let lx = x-self.ox, ly = y-self.oy;
					if( !self.inside(lx,ly) ) throw new Error( 'planDistricts districtAt: block '+ck(x,y)+' is outside the footprint' );
					return self.districts[ self.own[self.idx(lx,ly)] ];
				},
				// Whether a block column is a step of a stair between districts, or beside one (its foot,
				// its head, its sides): what stands there, or raises the floor there, blocks the stair.
				stairAt(x,y) {
					return stairAt.has( ck(x,y) );
				},
				nearStair(x,y) {
					return nearStair.has( ck(x,y) );
				},
				// A block column's floor height if something may stand there: not a pit's ring, a
				// stair's step or beside one; else null (design.md, Rooms in blocks: js/room.js takes
				// a site only where all its blocks are flat at one height).
				flatAt(x,y) {
					if( nearStair.has( ck(x,y) ) || rimAt.has( ck(x,y) ) ) return null;
					return this.topAt(x,y);
				},
				socketHeight(x,y,dir) {
					let [lx,ly] = self.insideSocket( { x: x, y: y, dir: dir } );
					let h = self.districts[ self.own[self.idx(lx,ly)] ].edge, t = self.top[self.idx(lx,ly)];
					if( self.daisAt.has( self.idx(lx,ly) ) ) return t;	// a door onto the dais: at its top
					if( t != h ) throw new Error( 'planDistricts socketHeight: a stair took the block inside socket '+ck(x,y)+' dir '+dir+' (its floor '+t+', the district\'s edge '+h+'): pass the room\'s sockets in opts.sockets' );
					return h;
				},
				// Left: districts by letter. Right: floor heights (. level, 1-3 raised, a-c sunken
				// 1-3), rims in the same marks, stairs as arrows pointing up them. North is up.
				text() {
					let hc = (h) => h==0 ? '.' : h > 0 ? String(h) : 'abc'[-h-1];
					let arrows = '^>v<';
					let rows = [];
					for( let y=d-1 ; y>=0 ; --y ) {
						let left = '', right = '';
						for( let x=0 ; x<w ; ++x ) {
							let i = self.idx(x,y), k = ck(x+self.ox,y+self.oy);
							if( self.own[i] < 0 ) { left += ' '; right += ' '; continue; }
							left += Letters[self.own[i]];
							right += stairAt.has(k) ? arrows[stairAt.get(k)] : hc(self.top[i]);
						}
						rows.push( left+'   '+right );
					}
					let sign = (h) => h > 0 ? '+'+h : String(h);
					rows.push( this.districts.map( s => s.name+' '+sign(s.height)+(s.rimmed ? ( s.pit ? ' pit' : ' rimmed, too small to sink' ) : s.height < 0 ? ' plain' : '')+(s.floor ? ' (floor)' : '')+(s.drawn != s.height && !s.floor ? ' (drew '+sign(s.drawn)+')' : '') ).join(', ') );
					rows.push( 'joins: '+this.joins.map( j => Letters[j.between[0]]+Letters[j.between[1]]+' '+( typeof j.how == 'number' ? this.stairs[j.how].kind+' stair' : j.how ) ).join(', ') );
					let extra = this.stairs.filter( (s,i) => !this.joins.some( j => j.how === i ) );
					if( extra.length ) rows.push( 'extra: '+extra.map( s => Letters[s.between[0]]+Letters[s.between[1]]+' '+s.kind+' stair' ).join(', ') );
					return rows.join('\n');
				},
			};
		}
	}

	let planDistricts = (footprint,seed,roomHeight,opts={}) => {
		if( !Number.isInteger(seed) ) throw new Error( 'planDistricts: seed must be an integer, not '+seed );
		if( !Number.isInteger(roomHeight) ) throw new Error( 'planDistricts: roomHeight (open blocks over the floor) must be an integer, not '+roomHeight );
		if( roomHeight < HeadRoom ) throw new Error( 'planDistricts: a room '+roomHeight+' high has no room for districts; they keep '+HeadRoom+' open blocks' );
		let o = readOutline(footprint), region = [];
		for( let y=0 ; y<o.d ; ++y ) for( let x=0 ; x<o.w ; ++x ) if( o.has(x,y) ) region.push( y*o.w+x );
		if( !connected(region,o.w,o.d) ) throw new Error( 'planDistricts: the footprint is in pieces' );
		let rand = new Random.PseudoGenerator();
		rand.seed( seed );	// seeding scrambles the seed, so a small one's first draws are sound (js/utilities.js)
		for( let t=1 ; t<=Attempts ; ++t ) {
			let ds = new Districts( o, region, rand, roomHeight, opts );
			if( ds.attempt() ) return ds.result(seed,t);
		}
		throw new Error( 'planDistricts: seed '+seed+' found no districts all reachable in '+Attempts+' attempts ('+region.length+' blocks, room '+roomHeight+' high)' );
	};

	return {
		planDistricts: planDistricts,
		DistrictHeightShares: heightShares,
		DistrictLambda: Lambda,
	}
});
