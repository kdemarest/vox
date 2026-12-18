Module.add('frost',function() {

	// Frost (Ken, 13 Dec 2026: "on upper levels, giant icicles and frozen drips are decor. obviously ice freezes over";
	// guidance/Core Canon.md, "What freezes"): what the cold does to an area, a step of the Finish (js/finish.js,
	// frost), for any organizer's area. It reads only the grid and the composition's spaces, each space's warmth its
	// own (Climate.ofSpace, js/depths.js: the area's, and the fires its purpose must have), so a house warm enough
	// with its hearth stays as it was. What freezes can thaw: Balgur's breath swings the warmth through the day
	// (Breath, js/depths.js), so the step records each block that may freeze at some hour, and settles them to the
	// area's own warmth (settleGrid); play settles them again to the hour as one arrives and as the winds turn
	// (js/settle.js, Settlers.frost), from the records the carving's world keeps (Carving.toWorld: frost.cells).
	//   freezes  each fluid frozen where the warmth is below its point (°F): to, what it becomes; top, only its top
	//            block in each column (a pool freezes over, the water under the ice stays water), else all of it;
	//            headroom, the open blocks over its top it freezes only under (one walks on its ice): a flood up near
	//            the rock stays open, so the swim through it keeps its air (the walk check's breath, js/carve.js);
	//            deepest, the deepest run of it that freezes (vox's rule, 13 Dec 2026: the shallows freeze, deep water
	//            holds its warmth, so what lies at a pool's bottom is never sealed under ice)
	//   hangs    icicles from the rock overhead where the area's own warmth is below below (decor that lasts the
	//            day: a night's thaw only drips them): share % of the blocks under rock with clear blocks of air
	//            under them (a body's room, entities to 2.8 tall: out of reach) take a frozen drip; giant % of those
	//            with room for two blocks a giant icicle, its top and tip. ceilings: what is rock overhead (VOID, the
	//            rock past the area's walls). Never in a doorway.
	// Its blocks are the carving's materials (js/carve.js, FrostMats), each its block (js/dataBlocks.js, ICE...).

	let Freezes = [
		{ mat: 'WATER', below: 32, to: 'ICE_SLAB', top: true, headroom: 2, deepest: 1 },
		{ mat: 'PITCH', below: 32, to: 'FROZEN_PITCH', top: false, headroom: 2, deepest: 1 },	// pitch sets solid (Ken, 13 Dec 2026, d3)
		{ mat: 'NAPHTHA', below: -130, to: 'FROZEN_NAPHTHA', top: false, headroom: 2, deepest: 1 },	// naphtha only on the mountain tops
	];
	let Hangs = { below: 32, share: 7, giant: 30, clear: 3, ceilings: [ 'VOID', 'WALL', 'CEILING', 'FLOOR', 'CLIMB', 'CLIMB_GLOW', 'CALCITE' ], drip: 'FROZEN_DRIP', top: 'ICICLE_TOP', tip: 'ICICLE_TIP' };
	let Freezing = Math.max( Hangs.below, ...Freezes.map( f => f.below ) );	// the warmest anything freezes below
	let Chill = Math.min( ...Breath.Swings );	// the most the breath cools

	let parts = () => {
		if( typeof CarveParts === 'undefined' ) throw new Error( 'Frost: CarveParts (js/carve.js) isn\'t loaded: load carve.js before frost.js runs' );
		return CarveParts;
	};
	let matOf = (name) => {
		let m = parts().Mat[name];
		if( m === undefined ) throw new Error( 'Frost: '+name+' is no material (Mat, js/carve.js)' );
		return m;
	};
	// Whether a record is frozen at a swing of the breath.
	let frozenAt = (r,swing) => r.warmth + swing < r.below;

	let Frost = {
		Freezes: Freezes,
		Hangs: Hangs,
		// Why the step is left out, or null: an area too warm to freeze at any hour (its spaces' fires only warm them).
		skip(conditions) { return conditions.warmth + Chill < Freezing ? null : 'the area is '+conditions.warmth+' °F ('+conditions.band+'), '+( conditions.warmth + Chill )+' °F at the breath\'s coldest: nothing freezes above '+Freezing+' °F'; },
		// The cold's work on the carving c of the composition comp: c.frost, { records: [{ i (its grid index), fluid,
		// frozen (materials), below, warmth (its space's own, °F) }], spaces: [{ id, warmth, band }] (each space warmer
		// than the area), frozen: { fluid: blocks frozen at the area's own warmth }, hung: { drip, giant }, cells
		// (Carving.toWorld's: the records in the world) }.
		run(c,comp) {
			let { Mat, isOpen } = parts(), g = c.grid, area = comp.tables.conditions, cold = Chill;
			// Each block's warmth: the area's, or the space's it's in where its fires make it other (the space's box).
			let warmthAt = new Float32Array( g.mat.length ).fill( area.warmth ), spaces = [];
			for( let s of comp.spaces ) {
				let sc = Climate.ofSpace( area, comp.tables.purpose( s.purpose ) );
				if( sc.warmth == area.warmth ) continue;
				spaces.push( { id: s.id, warmth: sc.warmth, band: sc.band } );
				let [x0,y0,z0,x1,y1,z1] = s.box;
				for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) for( let z=z0 ; z<z1 ; ++z ) if( g.has(x,y,z) ) warmthAt[ g.index(x,y,z) ] = sc.warmth;
			}
			let out = c.frost = { records: [], spaces: spaces, frozen: {}, hung: { drip: 0, giant: 0 }, cells: null };
			// The fluids that freeze at some hour.
			let rules = Freezes.map( f => ( { from: matOf( f.mat ), to: matOf( f.to ), below: f.below, top: f.top, headroom: f.headroom, deepest: f.deepest } ) );
			let openOver = (x,y,z,n) => { for( let k=1 ; k<=n ; ++k ) if( !g.has( x, y, z+k ) || g.get( x, y, z+k ) != Mat.OPEN ) return false; return true; };
			for( let x=g.x0 ; x<g.x0+g.sx ; ++x ) for( let y=g.y0 ; y<g.y0+g.sy ; ++y ) for( let z=g.z0+g.sz-1 ; z>=g.z0 ; --z ) {
				let i = g.index(x,y,z), f = rules.find( q => q.from == g.mat[i] );
				if( !f ) continue;
				// A run of it, its top here: what of it freezes, if there's room over it to walk on its ice.
				let bottom = z;
				while( bottom-1 >= g.z0 && g.get( x, y, bottom-1 ) == f.from ) --bottom;
				if( warmthAt[i] + cold < f.below && openOver( x, y, z, f.headroom ) && z - bottom + 1 <= f.deepest )
					for( let k=z ; k>=( f.top ? z : bottom ) ; --k ) { let j = g.index( x, y, k ); out.records.push( { i: j, fluid: f.from, frozen: f.to, below: f.below, warmth: warmthAt[j] } ); }
				z = bottom;
			}
			// The icicles: under rock, out of reach, by the seed, where the area's own warmth is below freezing.
			let ceiling = new Uint8Array( parts().MatName.length );
			for( let name of Hangs.ceilings ) ceiling[ matOf( name ) ] = 1;
			let drip = matOf( Hangs.drip ), top = matOf( Hangs.top ), tip = matOf( Hangs.tip );
			if( !isOpen( drip ) || !isOpen( top ) || !isOpen( tip ) ) throw new Error( 'Frost: an icicle isn\'t open to the walk check (OpenOf, js/carve.js): it would stand in the way' );
			let r = new Random.PseudoGenerator();
			r.seed( mixSeed( comp.spec.seed, comp.spec.areaKind, 'frost' ) );
			// The halls' doorways' blocks (Carving.hallDoorways); genuinely none in an area laid with no halls (a cavern's).
			let frames = c.frames || new Uint8Array( g.mat.length );
			let clearUnder = (x,y,z,n) => {
				for( let k=1 ; k<=n ; ++k ) {
					if( !g.has( x, y, z-k ) ) return false;
					let j = g.index( x, y, z-k );
					if( g.mat[j] != Mat.OPEN || frames[j] ) return false;
				}
				return true;
			};
			for( let x=g.x0 ; x<g.x0+g.sx ; ++x ) for( let y=g.y0 ; y<g.y0+g.sy ; ++y ) for( let z=g.z0 ; z<g.z0+g.sz-1 ; ++z ) {
				let i = g.index(x,y,z);
				if( g.mat[i] != Mat.OPEN || frames[i] || !ceiling[ g.get(x,y,z+1) ] || !( warmthAt[i] < Hangs.below ) ) continue;
				if( !clearUnder( x, y, z, Hangs.clear ) ) continue;
				if( !r.chance100( Hangs.share ) ) continue;
				if( r.chance100( Hangs.giant ) && clearUnder( x, y, z, Hangs.clear+1 ) ) {
					g.mat[i] = top; g.mat[ g.index( x, y, z-1 ) ] = tip; ++out.hung.giant;
				}
				else { g.mat[i] = drip; ++out.hung.drip; }
			}
			Frost.settleGrid( c, 0 );
			for( let rec of out.records ) if( frozenAt( rec, 0 ) ) { let n = parts().MatName[rec.fluid]; out.frozen[n] = ( out.frozen[n] || 0 ) + 1; }
			return out;
		},
		// The records' blocks in the grid as the breath's swing leaves them (°F over each one's own warmth).
		settleGrid(c,swing) {
			for( let rec of c.frost.records ) c.grid.mat[rec.i] = frozenAt( rec, swing ) ? rec.frozen : rec.fluid;
		},
		// The swings that freeze or thaw a block the area's own warmth doesn't: what the walk is checked at again.
		otherSwings(f) { return Breath.Swings.filter( s => s != 0 && f.records.some( r => frozenAt( r, s ) != frozenAt( r, 0 ) ) ); },
		frozenAt: frozenAt,
		text(f) {
			if( !f ) return 'frost: none (too warm)';
			let frozen = Object.keys( f.frozen ).map( k => f.frozen[k]+' '+k ).join(', ') || 'nothing';
			let other = Frost.otherSwings( f );
			return 'frost: '+f.records.length+' blocks may freeze, at its own warmth '+frozen+' frozen'+( other.length ? ', others at the breath\'s '+other.map( s => ( s > 0 ? '+' : '' )+s+' °F' ).join(' and ') : ', the same all day' )+
				'; hung '+f.hung.drip+' frozen drips, '+f.hung.giant+' giant icicles'+( f.spaces.length ? '; warmer: '+f.spaces.map( s => s.id+' '+s.warmth+' °F' ).join(', ') : '' );
		},
	};

	return { Frost: Frost };
});
