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
	//     opts.kinds: the stair kinds by weight, a builders' style's (Styles, js/purposes.js); optional,
	//		StairKinds where the style says none (a human's) or no style is asked (tools/districts.js).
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

	let HeadRoom = 3;			// open blocks a district keeps over its floor: a hall's height
	let Lambda = 0.7;			// the Poisson mean of a district's step off the room's floor
	let MaxStep = 3;			// Ken: "-3 to +3"
	let RimmedPct = 50;			// of sunken districts, made stepped pits; the rest plain (as the old rims' 50%)
	let MinBlocks = 18;			// a district's least size in blocks
	let MinSide = 3;			// and its least depth across the cut that made it, in blocks
	let MaxDistricts = 5;
	let StairKinds = { perpendicular: 50, parallel: 30, face: 20 };	// Ken: "often ... meager 1x1 staircases, but sometimes across an entire face"
	let ExtraStairPct = 25;		// of the unjoined neighbours off the tree: a second way
	let Attempts = 40;
	// The space planner's (js/planner.js): the compass, the letters, the shuffles.
	let { Dirs, Letters, ck } = PlannerParts;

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

	// A room's districts: the footprint cut and the heights drawn here; the joining (stairs, pits,
	// the walk between them) the space planner's (js/planner.js, SpacePlanner), as the Massive's.
	class Districts extends SpacePlanner {
		constructor(outline,region,rand,roomHeight,opts) {
			// opts.kinds is optional: a builders' style's stairs (js/purposes.js), else the room's own.
			super( { kinds: opts.kinds || StairKinds, extraPct: ExtraStairPct, width: () => 1, stepsOn: 'either', who: 'planDistricts' } );
			this.outline = outline;
			this.region = region;	// its blocks' indices
			this.rand = rand;
			this.roomHeight = roomHeight;
			this.opts = opts;
			this.w = outline.w;
			this.d = outline.d;
			this.ox = 0; this.oy = 0;	// the grid's corner in the room's block frame
		}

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

			this.findEdges();
			this.rims = [];
			for( let s of this.districts ) if( s.rimmed ) this.makePit(s);	// a plain sunken one keeps its drawn floor

			this.stairs = [];
			this.joins = [];
			if( !this.connectAll() ) return false;
			let comps = this.components();
			if( comps.count != 1 ) return false;
			return true;
		}

		// The block of a socket, local: the floor's just inside its doorway, on the footprint's
		// outline, facing a wall.
		insideSocket(sk) {
			if( !sk || !Number.isInteger(sk.x) || !Number.isInteger(sk.y) || ![0,1,2,3].includes(sk.dir) ) throw new Error( 'planDistricts: a socket needs a block x,y and dir 0-3 (js/room.js Compass), not '+JSON.stringify(sk) );
			if( !this.outline.has(sk.x,sk.y) ) throw new Error( 'planDistricts: socket '+JSON.stringify(sk)+' is on no block of the footprint' );
			if( this.outline.has( sk.x+Dirs[sk.dir][0], sk.y+Dirs[sk.dir][1] ) ) throw new Error( 'planDistricts: socket '+JSON.stringify(sk)+' faces another block of the room, not a wall' );
			return [ sk.x-this.ox, sk.y-this.oy ];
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

	// ---- Placed districts (Ken, 12 Dec 2026: "rooms can have districts right? why is each stall not a district?") ----
	// A room's districts of kinds its purpose names (js/purposes.js, room.places: { kind: [least, most] }), each a
	// rectangle of its kind's size at its kind's height off the room's floor, its floor's top its kind's block (cap),
	// packed in rows on the floor (the rest one district at 0, the floor): PlaceAisle blocks apart in a row,
	// PlaceRowAisle between rows, PlaceMargin from the room's edge, so its doorways and an aisle round them stay clear.
	// Each is furnished as its kind says (dress.must, Props names: js/dress.js, Dressing.dressRoom), inside it, as a
	// room's purpose furnishes a room: a district is a room without walls. A row of DistrictKinds is all a new kind
	// takes. high: blocks off the room's floor (a stair's or a step's kit, js/room.js canStep, to reach it past 1).
	// The market's stalls (Ken, 13 Dec 2026: "I don't know why districts within a market should be raised. I would
	// understand putting a countertop"; no tarps: "we're underground. there is no rain, and the Sun is weak not
	// harsh"): at the floor, planked (DAIS: the market's look), a counter in each.
	//   small: a small seller's; trader: a visiting trader's stall (js/town.js, Traders); shop: a small shop.
	let DistrictKinds = {
		small:  { w: 1, d: 2, high: 0, cap: 'DAIS', letter: '1', what: 'small seller', dress: { must: [ 'counter' ] } },
		trader: { w: 2, d: 3, high: 0, cap: 'DAIS', letter: '2', what: 'trader\'s stall', dress: { must: [ 'counter', 'CRATE', 'BARREL' ] } },
		shop:   { w: 3, d: 5, high: 0, cap: 'DAIS', letter: '3', what: 'small shop', dress: { must: [ 'counter', 'cupboard', 'CRATE', 'SACK', 'BARREL' ] } },
	};
	let PlaceAisle = 2, PlaceRowAisle = 3, PlaceMargin = 2, PlaceTurned = 30;	// PlaceTurned: of 100, a kind's turned a quarter
	// counts: { kind: n }, as the room's program rolled them (js/room.js, planRoom). Its districts, or null when they
	// don't all fit (js/room.js, lacks: the room grows). The same interface as planDistricts'.
	let placeDistricts = (footprint,seed,counts) => {
		if( !Number.isInteger(seed) ) throw new Error( 'placeDistricts: seed must be an integer, not '+seed );
		let o = readOutline(footprint), w = o.w, d = o.d;
		let rand = new Random.PseudoGenerator();
		rand.seed( seed );
		let list = [];
		for( let kind in counts ) {
			if( !DistrictKinds[kind] ) throw new Error( 'placeDistricts: no district kind '+kind+' (DistrictKinds, js/roomDistricts.js)' );
			for( let n=0 ; n<counts[kind] ; ++n ) list.push( kind );
		}
		for( let i=list.length-1 ; i>0 ; --i ) { let j = rand.intRange( 0, i+1 ); [ list[i], list[j] ] = [ list[j], list[i] ]; }
		let own = new Int16Array( w*d ).fill(-1), idx = (x,y) => y*w+x;
		for( let y=0 ; y<d ; ++y ) for( let x=0 ; x<w ; ++x ) if( o.has(x,y) ) own[idx(x,y)] = 0;
		let inside = (x,y) => x >= 0 && y >= 0 && x < w && y < d && own[idx(x,y)] >= 0;
		let districts = [ { id: 0, name: 'floor', kind: null, blocks: [], height: 0, edge: 0, drawn: 0, rimmed: false, pit: 0, floor: true } ];
		let n = {};
		for( let kind of list ) {
			let k = DistrictKinds[kind], turned = rand.chance100( PlaceTurned ), kw = turned ? k.d : k.w, kd = turned ? k.w : k.d;
			// The first place, row by row, where it and its margin are on the floor and its aisles hold no other.
			let fits = (x0,y0) => {
				for( let y=y0-PlaceMargin ; y<y0+kd+PlaceMargin ; ++y ) for( let x=x0-PlaceMargin ; x<x0+kw+PlaceMargin ; ++x ) if( !inside(x,y) ) return false;
				for( let y=y0-PlaceRowAisle ; y<y0+kd+PlaceRowAisle ; ++y ) for( let x=x0-PlaceAisle ; x<x0+kw+PlaceAisle ; ++x ) if( inside(x,y) && own[idx(x,y)] > 0 ) return false;
				return true;
			};
			let at = null;
			for( let y=0 ; y<d && !at ; ++y ) for( let x=0 ; x<w && !at ; ++x ) if( fits(x,y) ) at = [x,y];
			if( !at ) return null;
			n[kind] = ( n[kind] || 0 ) + 1;
			let s = { id: districts.length, name: kind+' '+n[kind], kind: kind, what: k.what, cap: k.cap, dress: k.dress, blocks: [], height: k.high, edge: k.high, drawn: k.high, rimmed: false, pit: 0, floor: false, rect: [ at[0], at[1], kw, kd ] };
			for( let y=at[1] ; y<at[1]+kd ; ++y ) for( let x=at[0] ; x<at[0]+kw ; ++x ) { own[idx(x,y)] = s.id; s.blocks.push( [x,y] ); }
			districts.push( s );
		}
		for( let y=0 ; y<d ; ++y ) for( let x=0 ; x<w ; ++x ) if( own[idx(x,y)] == 0 ) districts[0].blocks.push( [x,y] );
		let at = (x,y,who) => {
			if( !inside(x,y) ) throw new Error( 'placeDistricts '+who+': block '+ck(x,y)+' is outside the footprint' );
			return districts[ own[idx(x,y)] ];
		};
		return {
			seed: seed, tries: 1, size: [w,d], origin: [0,0], placed: true,
			districts: districts, stairs: [], rims: [], joins: [],
			topAt: (x,y) => at(x,y,'topAt').height,
			districtAt: (x,y) => at(x,y,'districtAt'),
			stairAt: () => false,	// placed districts are a step up, no stair
			nearStair: () => false,
			flatAt: (x,y) => at(x,y,'flatAt').height,
			socketHeight(x,y,dir) {
				let s = at(x,y,'socketHeight');
				if( !s.floor ) throw new Error( 'placeDistricts socketHeight: the '+s.name+' took the block inside socket '+ck(x,y)+' dir '+dir+' (PlaceMargin keeps the edge clear)' );
				return s.height;
			},
			text() {
				let rows = [];
				for( let y=d-1 ; y>=0 ; --y ) {
					let row = '';
					for( let x=0 ; x<w ; ++x ) row += own[idx(x,y)] < 0 ? ' ' : own[idx(x,y)] == 0 ? '.' : DistrictKinds[ districts[ own[idx(x,y)] ].kind ].letter;
					rows.push( row.replace( /\s+$/, '' ) );
				}
				rows.push( districts.slice(1).map( s => s.name+( s.height ? ' +'+s.height : '' ) ).join(', ') );
				return rows.join('\n');
			},
		};
	};

	return {
		planDistricts: planDistricts,
		placeDistricts: placeDistricts,
		DistrictKinds: DistrictKinds,
		DistrictHeightShares: heightShares,
		DistrictLambda: Lambda,
	}
});
