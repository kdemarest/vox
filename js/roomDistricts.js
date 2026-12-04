Module.add('roomDistricts',function() {

	// Districts in a room (design.md, 3. Rooms, Room add-ons, Districts in a room; Ken, 3 Dec 2026).
	// Works on a room's footprint alone: its cells on the unit grid (3 blocks), in the room's own
	// frame, as js/room.js plans give them. Blu dungeons' rooms take it (the blueprint's migration
	// step 3: js/bluLayout.js RoomOffer plans them, js/carve.js carveRoom builds them).
	//
	//   let d = planDistricts( footprint, seed, roomHeight, opts )
	//     footprint: a js/room.js plan, or its cells ({x,y} or [x,y]), flat (floor 0).
	//     seed: an integer. roomHeight: the open blocks over the room's floor (its wall).
	//     opts.level0: cells whose district stays at the room's floor (its doors' cells).
	//     opts.count: how many districts, in place of the draw.
	//     opts.sockets: the room's sockets (door spots, js/room.js: a cell and the way its wall
	//		faces, {x,y,dir}); the block just inside each is kept clear of stairs and rims, so the
	//		socket stands at its district's height.
	//   d.districts	[{ id, name, cells, blocks, height, edge, drawn, rimmed, pit, floor }], blocks [x,y]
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
	//   d.cellHeight(x,y)	the height of the district a cell is in
	//   d.stairAt(x,y)	whether a block column is a stair's step; d.nearStair(x,y) a step or beside one
	//   d.flatCell(x,y)	a cell's height if its 9 blocks are one height with no ring, step or block beside
	//				a step, else null
	//   d.flatAt(x,y)	a block column's height if nothing (a ring, a step or the block beside one) is on it, else null
	//   d.districtAt(x,y)	the district a block column is in
	//   d.socketHeight(x,y,dir)	a socket's height: its district's edge (Ken, 3 Dec 2026: "a raised or
	//				lowered district probably needs to adjust the height of adjacent sockets, or
	//				anything it covers"); throws if a stair or rim took the block inside it
	//   d.text()		the room from above, district letters beside heights and stairs
	//
	// The strategy:
	// 1. Districts are whole cells, so their edges keep the room's 3-block grid; stairs and rims are
	//    per block.
	// 2. Guillotine cuts: the largest region is cut by an axis line leaving both sides connected and
	//    MinCells or more; a cut along a step of the region's outline (an L's arm, a plus's centre)
	//    scores higher. How many: 2 to 3 + (the footprint's reflex corners)/2, at most MaxDistricts:
	//    a rectangle or an L up to 3, a T up to 4, a plus up to 5 (Ken: "an L shaped room might have
	//    two or three. a rectangle also two or three. a plus room up to five").
	// 3. Heights (Ken: "I recommend a poisson distribution where +0 is within a standard deviation"):
	//    the step's size is Poisson with mean Lambda, capped at 3, its sign even odds. With 0.7:
	//    0 49.7%, ±1 17.4% each, ±2 6.1% each, ±3 1.7% each; the standard deviation is 1.07, so 0
	//    and ±1 lie within it. Headroom clamps the top: a district keeps HeadRoom open blocks.
	//    One district, chosen by the seed, is forced to the room's floor (Ken: "force one randomly
	//    chosen district to zero"), as are those holding opts.level0's cells.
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
	let MinCells = 2;			// a district's least size in cells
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

	let readCells = (footprint) => {
		let list = Array.isArray(footprint) ? footprint : footprint && footprint.cells;
		if( !Array.isArray(list) || !list.length ) throw new Error( 'planDistricts: the footprint needs cells, an array of {x,y} or [x,y] (a js/room.js plan, or its .cells)' );
		let seen = new Set();
		return list.map( c => {
			let x = Array.isArray(c) ? c[0] : c.x, y = Array.isArray(c) ? c[1] : c.y;
			if( !Number.isInteger(x) || !Number.isInteger(y) ) throw new Error( 'planDistricts: a footprint cell has no integer x,y: '+JSON.stringify(c) );
			if( c.floor ) throw new Error( 'planDistricts: cell '+ck(x,y)+' has floor '+c.floor+'; districts work on a flat footprint and make its levels themselves' );
			if( seen.has(ck(x,y)) ) throw new Error( 'planDistricts: cell '+ck(x,y)+' is in the footprint twice' );
			seen.add(ck(x,y));
			return [x,y];
		});
	};

	let connected = (cells) => {
		if( !cells.length ) return false;
		let set = new Set( cells.map( c => ck(c[0],c[1]) ) );
		let seen = new Set([ck(cells[0][0],cells[0][1])]), stack = [cells[0]];
		while( stack.length ) {
			let [x,y] = stack.pop();
			for( let [dx,dy] of Dirs ) {
				let k = ck(x+dx,y+dy);
				if( set.has(k) && !seen.has(k) ) { seen.add(k); stack.push([x+dx,y+dy]); }
			}
		}
		return seen.size == cells.length;
	};
	// Grid points where three of the four cells round them are in: the inner corners of an outline.
	let reflexPoints = (cells) => {
		let set = new Set( cells.map( c => ck(c[0],c[1]) ) ), pts = [];
		let xs = cells.map( c => c[0] ), ys = cells.map( c => c[1] );
		for( let px=Math.min(...xs) ; px<=Math.max(...xs)+1 ; ++px ) for( let py=Math.min(...ys) ; py<=Math.max(...ys)+1 ; ++py ) {
			let n = [[px-1,py-1],[px,py-1],[px-1,py],[px,py]].filter( ([x,y]) => set.has(ck(x,y)) ).length;
			if( n == 3 ) pts.push([px,py]);
		}
		return pts;
	};
	let bestCut = (cells,rand) => {
		let reflex = reflexPoints(cells), best = null, bestScore = -1;
		for( let axis of [0,1] ) {
			let vs = cells.map( c => c[axis] ), lo = Math.min(...vs), hi = Math.max(...vs);
			for( let c=lo+1 ; c<=hi ; ++c ) {
				let a = cells.filter( p => p[axis] < c ), b = cells.filter( p => p[axis] >= c );
				if( a.length < MinCells || b.length < MinCells || !connected(a) || !connected(b) ) continue;
				let score = Math.min(a.length,b.length) / Math.max(a.length,b.length);
				if( reflex.some( p => p[axis] == c ) ) score += 1;	// along a step of the outline
				score += rand.floatRange(0,0.6);
				if( score > bestScore ) { best = [a,b]; bestScore = score; }
			}
		}
		return best;
	};
	let partition = (cells,count,rand) => {
		let regions = [cells];
		while( regions.length < count ) {
			let order = regions.map( (r,i) => ({ i: i, size: r.length + rand.floatRange(0,0.5) }) ).sort( (a,b) => b.size - a.size );
			let cut = null, at = -1;
			for( let o of order ) { cut = bestCut( regions[o.i], rand ); if( cut ) { at = o.i; break; } }
			if( !cut ) break;	// nothing left can be cut: fewer districts, as small a footprint allows
			regions.splice( at, 1, cut[0], cut[1] );
		}
		return regions;
	};

	class Districts {
		constructor(cells,rand,roomHeight,opts) {
			this.cells = cells;
			this.rand = rand;
			this.roomHeight = roomHeight;
			this.opts = opts;
			let xs = cells.map( c => c[0] ), ys = cells.map( c => c[1] );
			this.cx0 = Math.min(...xs); this.cy0 = Math.min(...ys);
			this.w = (Math.max(...xs)-this.cx0+1)*U;	// blocks
			this.d = (Math.max(...ys)-this.cy0+1)*U;
			this.ox = this.cx0*U; this.oy = this.cy0*U;	// the grid's corner in the room's block frame
		}
		inside(x,y) { return x>=0 && y>=0 && x<this.w && y<this.d && this.own[y*this.w+x] >= 0; }
		idx(x,y) { return y*this.w+x; }

		attempt() {
			let rand = this.rand, w = this.w, d = this.d;
			let reflex = reflexPoints(this.cells).length;
			let most = Math.min( MaxDistricts, 3 + Math.floor(reflex/2), Math.floor(this.cells.length/MinCells) );
			let count = this.opts.count !== undefined ? this.opts.count : ( most < 2 ? 1 : rand.intRange(2,most+1) );
			let regions = partition( this.cells, count, rand );

			this.own = new Int16Array(w*d).fill(-1);
			this.top = new Int8Array(w*d);
			this.used = new Uint8Array(w*d);	// 0 floor, 1 rim, 2 stair, 3 kept clear inside a socket
			let top = Math.min( MaxStep, this.roomHeight - HeadRoom );
			let level0 = new Set( (this.opts.level0 || []).map( c => Array.isArray(c) ? ck(c[0],c[1]) : ck(c.x,c.y) ) );
			let floorAt = rand.intRange(0,regions.length);	// Ken: "force one randomly chosen district to zero"
			this.districts = regions.map( (cells,id) => {
				let keep = id == floorAt || cells.some( c => level0.has(ck(c[0],c[1])) );
				let drawn = drawHeight(rand);	// drawn even when kept, so the forced one leaves the others' draws as they were
				let rim = rand.chance100(RimmedPct);	// likewise drawn for every district; it counts only for a sunken one
				let height = keep ? 0 : Math.min( top, drawn );
				let blocks = [];
				for( let [cx,cy] of cells ) for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let x = (cx-this.cx0)*U+i, y = (cy-this.cy0)*U+j;
					this.own[this.idx(x,y)] = id;
					this.top[this.idx(x,y)] = height;
					blocks.push([x,y]);
				}
				return { id: id, name: Letters[id], cells: cells, blocks: blocks, height: height, edge: height, drawn: drawn, rimmed: height < 0 && rim, pit: 0, floor: id == floorAt };
			});
			for( let sk of this.opts.sockets || [] ) {
				let [x,y] = this.insideSocket(sk);
				this.used[this.idx(x,y)] = 3;
			}
			for( let c of level0 ) if( !this.cells.some( p => ck(p[0],p[1]) == c ) ) throw new Error( 'planDistricts: opts.level0 cell '+c+' is not in the footprint' );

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
		// The block just inside a socket, local: the middle of its cell's edge on the wall it faces.
		// The socket must be on the footprint's outline.
		insideSocket(sk) {
			if( !sk || !Number.isInteger(sk.x) || !Number.isInteger(sk.y) || ![0,1,2,3].includes(sk.dir) ) throw new Error( 'planDistricts: a socket needs a cell x,y and dir 0-3 (js/room.js Compass), not '+JSON.stringify(sk) );
			if( !this.cells.some( c => c[0]==sk.x && c[1]==sk.y ) ) throw new Error( 'planDistricts: socket '+JSON.stringify(sk)+' is on no cell of the footprint' );
			if( this.cells.some( c => c[0]==sk.x+Dirs[sk.dir][0] && c[1]==sk.y+Dirs[sk.dir][1] ) ) throw new Error( 'planDistricts: socket '+JSON.stringify(sk)+' faces another cell of the room, not a wall' );
			let m = (U-1)/2, off = [[m,U-1],[U-1,m],[m,0],[0,m]][sk.dir];
			return [ (sk.x-this.cx0)*U + off[0], (sk.y-this.cy0)*U + off[1] ];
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
				cellHeight(x,y) {
					return this.districtAt( x*U, y*U ).height;
				},
				// Whether a block column is a step of a stair between districts, or beside one (its foot,
				// its head, its sides): what stands there, or raises the floor there, blocks the stair.
				stairAt(x,y) {
					return stairAt.has( ck(x,y) );
				},
				nearStair(x,y) {
					return nearStair.has( ck(x,y) );
				},
				// A cell's floor height if it is flat: its 9 blocks at one height, none a pit's ring, a
				// stair's step or beside one; else null. What stands on a cell (a feature, a prop) takes
				// only a flat one (the blu's migration step 3, design.md).
				flatCell(cx,cy) {
					let h = null;
					for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
						let x = cx*U+i, y = cy*U+j;
						if( nearStair.has( ck(x,y) ) || rimAt.has( ck(x,y) ) ) return null;
						let t = this.topAt(x,y);
						if( h === null ) h = t;
						else if( t != h ) return null;
					}
					return h;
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
		let cells = readCells(footprint);
		if( !connected(cells) ) throw new Error( 'planDistricts: the footprint is in pieces' );
		let rand = new Random.PseudoGenerator();
		rand.seed( seed );	// seeding scrambles the seed, so a small one's first draws are sound (js/utilities.js)
		for( let t=1 ; t<=Attempts ; ++t ) {
			let ds = new Districts( cells, rand, roomHeight, opts );
			if( ds.attempt() ) return ds.result(seed,t);
		}
		throw new Error( 'planDistricts: seed '+seed+' found no districts all reachable in '+Attempts+' attempts ('+cells.length+' cells, room '+roomHeight+' high)' );
	};

	return {
		planDistricts: planDistricts,
		DistrictHeightShares: heightShares,
		DistrictLambda: Lambda,
	}
});
