Module.add('planner',function() {

	// The space planner (design.md, Composing areas; M5, 9 Dec 2026): open spaces at heights, on a plan
	// of block columns, joined so one can walk among them all: by level ground, a block's step, or a
	// stair laid across the edge between two (a spanning tree over the neighbours, the smallest rises
	// first, then a few loops), and a sunken space made a stepped pit where asked. Each placement must
	// join its two and part nothing (a step up at most a block, as the walk check). It plans heights
	// only; the organizer builds the blocks.
	//
	// A room's districts (js/roomDistricts.js) and the Massive's districts round its hub
	// (js/organizeMassive.js) are both planned here. The planner was the room's (till M5): its
	// placements are as they were, block for block, for a room.
	//
	// A user extends SpacePlanner, or makes one and fills it, then calls findEdges and connectAll:
	//   w, d          the plan, columns x 0..w-1, y 0..d-1, index y*w+x (idx); ox, oy its corner in the user's frame
	//   own[i]        the space a column is in (an index into districts), -1 none (rock, or what the planner leaves be)
	//   top[i]        its floor's height; used[i] 0 free, 1 a pit's ring, 2 a stair's step, 3 kept clear
	//   districts     [{ id, name, blocks [[x,y]], height, edge, rimmed, pit }]
	//   rand          a seeded Random.PseudoGenerator
	// Options (the constructor's): kinds, the stair kinds by weight (perpendicular, parallel, face);
	// extraPct, % of the neighbours off the tree given a second way; width(a,b), how many blocks wide a
	// stair between spaces a and b is; stepsOn, 'either' (a stair's steps on both spaces, cut into the
	// higher as need be) or 'lower' (only on the lower: built up from it, never cut down); who, its
	// user's name, for errors. Then stairs [{ kind, between, blocks [[x,y,top,dir]] }], joins
	// [{ between, how }] and rims [{ district, level, blocks }].

	let Dirs = [[0,1],[1,0],[0,-1],[-1,0]];	// js/room.js Compass: north, east, south, west
	let Letters = 'ABCDEFGHIJ';
	let ck = (x,y) => x+','+y;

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

	class SpacePlanner {
		constructor(o) {
			for( let f of [ 'kinds', 'extraPct', 'width', 'stepsOn', 'who' ] ) if( o[f] === undefined ) throw new Error( 'SpacePlanner: no option '+f+' (js/planner.js)' );
			if( o.stepsOn != 'either' && o.stepsOn != 'lower' ) throw new Error( 'SpacePlanner: stepsOn is '+o.stepsOn+', not either or lower' );
			Object.assign( this, o );
		}
		inside(x,y) { return x>=0 && y>=0 && x<this.w && y<this.d && this.own[y*this.w+x] >= 0; }
		idx(x,y) { return y*this.w+x; }

		// Neighbouring districts, and the block pairs across each one's edge.
		findEdges() {
			let w = this.w, d = this.d;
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
				if( !cand.length ) throw new Error( this.who+': districts '+[...inTree].map( i => Letters[i] ).join('')+' touch no others; the partition left the footprint in pieces' );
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
				if( !isTree && !rand.chance100(this.extraPct) ) continue;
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
			for( let kind of weightedOrder(this.kinds,rand) ) {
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
					// Built up from below first; where the steps must stand on the lower space, only so.
					let splits = this.stepsOn == 'lower' ? [n] : [n, ...shuffle( Array.from( {length: n}, (_,j) => j ), rand )];
					let kw = this.width(A,B), [ex,ey] = Dirs[(dir+1)%4];
					for( let j of splits ) {
						let steps = [], good = true;
						for( let k=0 ; k<j && good ; ++k ) { let i = at(lo,-dx,-dy,k); good = free(i,A); steps.push([i,L+j-k]); }
						for( let k=0 ; k<n-j && good ; ++k ) { let i = at(hi,dx,dy,k); good = free(i,B); steps.push([i,L+j+1+k]); }
						let foot = at(lo,-dx,-dy,j), head = at(hi,dx,dy,n-j);
						let ends = (f,h) => f >= 0 && this.own[f] == A && this.top[f] == L && h >= 0 && this.own[h] == B && this.top[h] == H;
						if( !good || !ends(foot,head) ) continue;
						// k wide: the run beside it, k-1 times across the edge, each as it.
						let wide = steps.slice();
						for( let m=1 ; m<kw && good ; ++m ) {
							for( let [i,t] of steps ) { let s = at(i,ex,ey,m); good = good && s >= 0 && free(s,this.own[i]) && this.top[s] == this.top[i]; wide.push([s,t]); }
							good = good && ends( at(foot,ex,ey,m), at(head,ex,ey,m) );
						}
						if( good ) out.push(wide);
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
						if( this.stepsOn == 'lower' ) continue;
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
					for( let [dist,other,from,step] of this.stepsOn == 'lower' ? [[A,B,L,-1]] : shuffle( [[A,B,L,-1],[B,A,H,1]], rand ) ) {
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
		// The way up from a step: toward the neighbour a block higher (the head of its run), or, on
		// the top row of a band cut into the high side where a corner of it meets no landing, away
		// from the step below.
		upDir(x,y) {
			let t = this.top[this.idx(x,y)];
			for( let want of [1,-1] ) for( let dir=0 ; dir<4 ; ++dir ) {
				let nx = x+Dirs[dir][0], ny = y+Dirs[dir][1];
				if( this.inside(nx,ny) && this.top[this.idx(nx,ny)] == t+want ) return want > 0 ? dir : (dir+2)%4;
			}
			throw new Error( this.who+': the step at '+ck(x+this.ox,y+this.oy)+' has no block a level higher beside it' );
		}
	}

	return {
		SpacePlanner: SpacePlanner,
		PlannerParts: { Dirs: Dirs, Letters: Letters, ck: ck, shuffle: shuffle, weightedOrder: weightedOrder },
	};
});
