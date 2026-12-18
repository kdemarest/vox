Module.add('cavern',function() {

	// The cavern (design.md, Composing areas): the volume a town's districts, and the Massive's (M3),
	// stand in, under rock. Ken, 7 Dec 2026: "a massive cavern and a town cavern are in many ways the
	// exact same thing, with a different Organizer." So what makes the cavern is here, once, for any
	// organizer that springs or clusters its spaces on a plan: the organizer gives the footprints,
	// the cavern draws the rock round them.
	//   wrap     the footprints blurred, wobbled and cut: what's near them open ground, the rest rock
	//   close    rock notches narrower than twice close filled with ground, and rock the ground encloses opened
	//   join     open ground not joined to the hub made rock (a footprint cut off: the organizer's miss)
	//   measure  each open column's blocks from the rock (its vault)
	//   hug      the wall pulled in, late, to meet the spaces on the edge, keeping the ways between them
	//   rising   a ceiling rising from the wall with the vault, rough (the town's)
	//   dome     a ceiling domed over the wrap, low or high (the Massive's)
	// Ported from the town (js/town.js: wrap, hug, ceiling; 9 Dec 2026, M2). The hug now also takes all
	// the ground behind a building to the wall where the organizer says (Ken, 9 Dec 2026: "lanes are not
	// allowed between the cavern walls and the buildings"), so a town of the new composition is not the
	// old one's, block for block.
	//
	// The plan is x 0..W-1, y 0..D-1, a column's index x*D+y; rock[i] 1 where the column is rock.

	let near4 = (i,W,D) => { let x = Math.floor(i/D), y = i % D, out = []; if( x > 0 ) out.push(i-D); if( x < W-1 ) out.push(i+D); if( y > 0 ) out.push(i-1); if( y < D-1 ) out.push(i+1); return out; };

	class Cavern {
		constructor(W,D) {
			if( !( Number.isInteger(W) && Number.isInteger(D) && W > 0 && D > 0 ) ) throw new Error( 'Cavern: a plan '+W+'×'+D+', not whole blocks' );
			Object.assign( this, { W: W, D: D, n: W*D, rock: new Uint8Array( W*D ) } );
		}
		static near4(i,W,D) { return near4( i, W, D ); }
		// A cavern's sites (SiteNames' cavern, js/finish.js), for its volume's record: own(x,y,z), true where the block is
		// the cavern's own, as its organizer knows it (a town's owned by no district or lane, a Massive's by no piece, a
		// region's in its rock's look); wild, 0..1. Its columns, every open block over a solid one in its box, are found
		// when first asked (after the cuts). grid: () => the carving's grid, read then.
		static groundSites(grid,box,own,wild) {
			if( typeof own != 'function' ) throw new Error( 'Cavern.groundSites: own is '+own+', not (x,y,z) => true where the cavern\'s own' );
			if( !( wild >= 0 && wild <= 1 ) ) throw new Error( 'Cavern.groundSites: wild is '+wild+', not 0..1' );
			return {
				own: () => own,
				wild: () => wild,
				columns: () => {
					let g = grid(), out = [], open = CarveParts.Mat.OPEN, [ x0, y0, z0, x1, y1, z1 ] = box;
					for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) for( let z=z0+1 ; z<z1 ; ++z ) {
						if( g.has( x, y, z ) && g.get( x, y, z ) == open && g.has( x, y, z-1 ) && !CarveParts.isOpen( g.get( x, y, z-1 ) ) ) out.push( { x: x, y: y, feet: z } );
					}
					return out;
				},
			};
		}
		// A coarse seeded noise over the plan, -1..1: a value every cell blocks, eased between.
		noise(r,cell) {
			let { W, D } = this;
			let cw = Math.floor( W/cell ) + 2, ch = Math.floor( D/cell ) + 2, knots = new Float32Array( cw*ch );
			for( let k=0 ; k<knots.length ; ++k ) knots[k] = r.floatRange( -1, 1 );
			let ease = (t) => t*t*(3-2*t), lerp = (a,b,t) => a + (b-a)*t;
			return (x,y) => {
				let u = x/cell, v = y/cell, i = Math.floor(u), j = Math.floor(v), fu = ease( u-i ), fv = ease( v-j );
				let k = (a,b) => knots[ (i+a)*ch + j+b ];
				return lerp( lerp( k(0,0), k(0,1), fv ), lerp( k(1,0), k(1,1), fv ), fu );
			};
		}
		// The rock: occ (1 where a footprint is) blurred by a box of blur each way, twice, wobbled by
		// noise(x,y) times wobble, and cut at threshold; forced[i] 1, open whatever; 2, rock whatever; the
		// plan's edge rock. A forced-open column on the edge: edgeError(x,y), thrown.
		wrap(o) {
			for( let f of [ 'occ', 'forced', 'blur', 'threshold', 'wobble', 'noise', 'edgeError' ] ) if( o[f] === undefined ) throw new Error( 'Cavern.wrap: no '+f );
			let { W, D, n, rock } = this, Blur = o.blur, a = o.occ, forced = o.forced;
			let blur = (src) => {
				let b = new Float32Array( n ), c = new Float32Array( n ), k = 2*Blur+1;
				for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) { let s = 0; for( let u=x-Blur ; u<=x+Blur ; ++u ) if( u >= 0 && u < W ) s += src[u*D+y]; b[x*D+y] = s/k; }
				for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) { let s = 0; for( let v=y-Blur ; v<=y+Blur ; ++v ) if( v >= 0 && v < D ) s += b[x*D+v]; c[x*D+y] = s/k; }
				return c;
			};
			let field = blur( blur( a ) );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y, edge = x == 0 || y == 0 || x == W-1 || y == D-1;
				if( forced[i] == 1 && edge ) throw o.edgeError( x, y );
				rock[i] = forced[i] == 1 ? 0 : forced[i] == 2 || edge ? 1 : field[i] + o.wobble*o.noise(x,y) > o.threshold ? 0 : 1;
			}
			return this;
		}
		// No rock tongues or islands: the open ground closed (dilated by close, then eroded by as much:
		// every notch of rock narrower than 2×close filled), and rock the ground encloses (not joined to
		// the plan's edge) opened. How many columns of rock were opened.
		close(Close) {
			let { W, D, n, rock } = this;
			let box = (a,want) => {	// each column: whether every (want 1) or any (want 0) column within Close is open
				let b = new Uint8Array( n ), c = new Uint8Array( n );
				let pass = (src,dst,alongX) => { for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
					let hit = want;
					for( let t=-Close ; t<=Close ; ++t ) {
						let u = alongX ? x+t : x, v = alongX ? y : y+t;
						let o = u >= 0 && v >= 0 && u < W && v < D ? src[u*D+v] : 0;
						if( want ? !o : o ) { hit = 1-want; break; }
					}
					dst[x*D+y] = hit;
				} };
				pass( a, b, true ); pass( b, c, false );
				return c;
			};
			let open = new Uint8Array( n );
			for( let i=0 ; i<n ; ++i ) open[i] = rock[i] ? 0 : 1;
			let closed = box( box( open, 0 ), 1 ), opened = 0;
			for( let i=0 ; i<n ; ++i ) if( rock[i] && closed[i] ) { rock[i] = 0; opened += 1; }
			let outside = new Uint8Array( n ), edgeQ = [];
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) if( ( x == 0 || y == 0 || x == W-1 || y == D-1 ) && rock[x*D+y] ) { outside[x*D+y] = 1; edgeQ.push( x*D+y ); }
			for( let k=0 ; k<edgeQ.length ; ++k ) for( let j of near4( edgeQ[k], W, D ) ) if( rock[j] && !outside[j] ) { outside[j] = 1; edgeQ.push(j); }
			for( let i=0 ; i<n ; ++i ) if( rock[i] && !outside[i] ) { rock[i] = 0; opened += 1; }
			return opened;
		}
		// Open ground not joined to column start (the hub's): rock, each such column first given to
		// cutOff(i), which throws for one that mustn't be lost (a footprint, its lane). How many were filled.
		join(start,cutOff) {
			let { W, D, n, rock } = this;
			let seen = new Uint8Array( n ), queue = [start];
			seen[start] = 1;
			for( let k=0 ; k<queue.length ; ++k ) for( let j of near4( queue[k], W, D ) ) if( !rock[j] && !seen[j] ) { seen[j] = 1; queue.push(j); }
			let filled = 0;
			for( let i=0 ; i<n ; ++i ) if( !rock[i] && !seen[i] ) { cutOff(i); rock[i] = 1; filled += 1; }
			return filled;
		}
		// Each open column's blocks from the rock (1 against it), by a search out from the rock.
		measure() {
			let { W, D, n, rock } = this;
			let vault = new Int16Array( n ), front = [];
			for( let i=0 ; i<n ; ++i ) if( !rock[i] && near4( i, W, D ).some( j => rock[j] ) ) { vault[i] = 1; front.push(i); }
			for( let k=0 ; k<front.length ; ++k ) for( let j of near4( front[k], W, D ) ) if( !rock[j] && !vault[j] ) { vault[j] = vault[front[k]] + 1; front.push(j); }
			return vault;
		}
		// The wall pulled in, late, to meet the spaces on the edge (Ken, 3 Dec 2026, of the town: "you can
		// always pull the walls in late in the process"). For each side of each footprint (spaces: { x, y,
		// w, h }), each column along it is scanned straight out to the rock; where every column between is
		// free ground (no footprint: owner[i] < 0, none held: hold[i] 0) and the side's own, the side's
		// columns all become rock, unless reachable() then says the ways between the spaces are cut, when
		// the side is left as it was. What's a side's own, and how far it reaches: side(k, fx, fy) gives
		// { reach, own }, own 'gap' (each column within gap of this footprint and no other's: the lanes
		// between spaces stay) or 'nearest' (each column nearer this footprint than any other, over the
		// ground, however far: all the ground behind it, to the wall). Then any free column left a dead end
		// a block wide is rock too. { hugged: columns made rock, sides: sides pulled to, kept: sides left as
		// they were, keptWhich: [ [k, fx, fy] ] each of those }.
		hug(o) {
			for( let f of [ 'spaces', 'owner', 'hold', 'gap', 'side', 'reachable' ] ) if( o[f] === undefined ) throw new Error( 'Cavern.hug: no '+f );
			let { W, D, n, rock } = this, list = o.spaces, own = o.owner, hold = o.hold, Gap = o.gap;
			// Each column's footprint within gap, -1 none, -2 two or more.
			let nearBy = new Int16Array( n ).fill( -1 );
			list.forEach( (d,k) => {
				for( let x=Math.max( 0, d.x-Gap ) ; x<Math.min( W, d.x+d.w+Gap ) ; ++x ) for( let y=Math.max( 0, d.y-Gap ) ; y<Math.min( D, d.y+d.h+Gap ) ; ++y ) {
					let i = x*D+y;
					nearBy[i] = nearBy[i] == -1 || nearBy[i] == k ? k : -2;
				}
			} );
			// Each open column's nearest footprint over the ground (steps along x and y), -2 two as near.
			let nearest = new Int16Array( n ).fill( -1 ), dist = new Int32Array( n ).fill( -1 ), queue = [];
			list.forEach( (d,k) => { for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) { let i = x*D+y; nearest[i] = k; dist[i] = 0; queue.push(i); } } );
			for( let q=0 ; q<queue.length ; ++q ) {
				let i = queue[q];
				for( let j of near4( i, W, D ) ) {
					if( rock[j] ) continue;
					if( dist[j] < 0 ) { dist[j] = dist[i] + 1; nearest[j] = nearest[i]; queue.push(j); }
					else if( dist[j] == dist[i] + 1 && nearest[j] != nearest[i] ) nearest[j] = -2;
				}
			}
			let out = { hugged: 0, sides: 0, kept: 0, keptWhich: [] };
			list.forEach( (d,k) => {
				for( let [fx,fy] of [ [1,0], [-1,0], [0,1], [0,-1] ] ) {
					let rule = o.side( k, fx, fy );
					if( !rule ) continue;
					if( rule.own != 'gap' && rule.own != 'nearest' ) throw new Error( 'Cavern.hug: a side\'s own is '+rule.own+', not gap or nearest' );
					let mine = rule.own == 'gap' ? nearBy : nearest;
					let cols = [];	// the side's columns that reach the rock: each its free columns to fill
					let along = fx ? d.h : d.w;
					for( let a=0 ; a<along ; ++a ) {
						let x = fx > 0 ? d.x+d.w : fx < 0 ? d.x-1 : d.x+a, y = fy > 0 ? d.y+d.h : fy < 0 ? d.y-1 : d.y+a;
						let run = [], ok = false;
						for( let s=0 ; s<=rule.reach ; ++s, x+=fx, y+=fy ) {
							if( x < 0 || y < 0 || x >= W || y >= D ) break;
							let i = x*D+y;
							if( rock[i] ) { ok = run.length > 0; break; }
							if( own[i] >= 0 || hold[i] || mine[i] != k ) break;
							run.push(i);
						}
						if( ok ) cols.push( run );
					}
					if( !cols.length ) continue;
					for( let run of cols ) for( let i of run ) rock[i] = 1;
					if( o.reachable() ) { out.sides += 1; out.hugged += cols.reduce( (a,r) => a + r.length, 0 ); }
					else { for( let run of cols ) for( let i of run ) rock[i] = 0; out.kept += 1; out.keptWhich.push( [ k, fx, fy ] ); }
				}
			} );
			// Dead ends a block wide, left between a corner and the rock, filled.
			for( let again=true ; again ; ) {
				again = false;
				for( let i=0 ; i<n ; ++i ) {
					if( rock[i] || own[i] >= 0 || hold[i] ) continue;
					let x = Math.floor(i/D), y = i % D, walls = ( x == 0 || rock[i-D] ) + ( x == W-1 || rock[i+D] ) + ( y == 0 || rock[i-1] ) + ( y == D-1 || rock[i+1] );
					if( walls >= 3 ) { rock[i] = 1; out.hugged += 1; again = true; }
				}
			}
			return out;
		}
		// A ceiling rising from the wall (the town's: Ken, 3 Dec 2026): over each open column, base blocks
		// of headroom, plus a block for every per blocks of vault (its blocks from the rock), up to most
		// more, plus noise(x,y) times amp, rounded. The lowest block of rock over each open column (x*D+y).
		rising(o) {
			for( let f of [ 'vault', 'base', 'per', 'most', 'amp', 'noise' ] ) if( o[f] === undefined ) throw new Error( 'Cavern.rising: no '+f );
			let { W, D, rock } = this, ceil = new Int16Array( W*D );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( rock[i] ) continue;
				ceil[i] = o.base + Math.min( o.most, Math.floor( o.vault[i]/o.per ) ) + Math.round( o.amp*o.noise(x,y) );
			}
			return ceil;
		}
		// A rough dome (the Massive's: Ken, 2 Dec 2026, x7: "think about a roughly domed ceiling, and not
		// making the ceiling too terribly high sometimes"): over each open column the ceiling rises from
		// spring at the wall toward the middle by its vault, so it follows the wrap, a parabola steepest at
		// the wall, rise at the crown; noise(x,y) times amp, fading out toward the wall, makes it rough;
		// nowhere below spring. The lowest block of rock over each open column (x*D+y).
		dome(o) {
			for( let f of [ 'vault', 'spring', 'rise', 'amp', 'noise', 'tooSmall' ] ) if( o[f] === undefined ) throw new Error( 'Cavern.dome: no '+f );
			let { W, D, rock } = this, most = 0;
			for( let i=0 ; i<W*D ; ++i ) most = Math.max( most, o.vault[i] );
			if( most < 2 ) throw o.tooSmall;
			let ceil = new Int16Array( W*D );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( rock[i] ) continue;
				// s: 0 at the wall, 1 at the crown; the dome's profile a parabola, steepest at the wall.
				let s = ( o.vault[i] - 1 )/( most - 1 ), dome = 1 - (1-s)*(1-s);
				ceil[i] = o.spring + Math.max( 0, Math.round( o.rise*dome + o.amp*o.noise(x,y)*Math.min( 1, 4*s ) ) );
			}
			return ceil;
		}
	}

	// Gouges (Ken, 16 Dec 2026: "town caverns now get four gouges in their walls suitable for roosts, 3-6 blocks deep and
	// 3-8 wide always more wide than deep. all have vines running up to them"): a cavern volume's `gouges` (Volume, js/compose.js)
	// names a row: n of them, each deep [least, most] blocks into the rock and wide [least, most] along it, always wider than
	// deep, tall blocks high, its floor over [least, most] blocks above the ground at its foot, apart blocks or more from
	// another's middle; light, the class of light at its back (js/carve.js, LightKinds and Carving.light), or null for none
	// (Ken, 16 Dec 2026: "make sure gouges get a minor natural light, like a glowing mushroom, so they are dramatic and
	// visible from below"). Dug by the Finish's gouges step (Carving.gouge, js/carve.js).
	let Gouges = {
		town: { n: 4, deep: [ 3, 6 ], wide: [ 3, 8 ], tall: 3, over: [ 4, 8 ], apart: 12, light: { strength: 'faint', origin: 'natural' } },
	};

	return {
		Gouges: Gouges,
		Cavern: Cavern,
	};
});
