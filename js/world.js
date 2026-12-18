Module.add('world',function(){

let onMac = navigator.platform.toUpperCase().indexOf('MAC')>=0;

let LIT_SMOOTH = 0, LIT_FLAT = 1, LIT_FULL = 2, LIT_SHADED = 3;	// LIT_SHADED: full, but each face by its shade (a shape lit apart from the world: the weapon in one's hand, js/combat.js)
// Brightness of each light level (Ken, 7 Dec 2026: "is light really linear? because i feel like we
// could have just a bit more drama, not changing any ranges, but making, for example, a range 3
// light start at brightness 5, and a range 7 at 10, and like that, with non linear falloff from the
// center"). It was each level down 85% as bright, which the brightening (Renderer.brightness)
// flattened to 93% a block: unlit stone showed at 35%, a range 7 light at 57%, a range 15 at full,
// nearly flat across each light. Now made for the screen: at the default brightness (LightBrightness)
// a level l shows, above the floor, LightAmbient + (1-LightAmbient) * (l/15)^LightShape: unlit as
// before, a range 3 light about a third of the way from it to full, a range 7 about two thirds, a
// range 15 full, each fading faster toward its edge and into the unlit with no step. The curve is
// that undone through the brightening (BrightenSource, js/render.js), which gives it back. The
// lights' gain (Renderer.lightGain, a setting) lifts all of it over the unlit on the screen, and the
// unlit (Renderer.unlit, a setting; Ken, 7 Dec 2026: d1 yes) sets how the unlit shows, under it all.
let LightFloor = 0.03;		// the unlit floor, under which only shade (corners, AoShade) goes
let LightBrightness = 2.2;	// Renderer.brightness's default, the curve's made for (Ken, 30 Nov 2026: "pretty much everything needs to be much brighter")
let LightAmbient = 0.33;	// how unlit stone shows, above the floor, as it did (level 0 was 0.85^15, brightened)
let LightShape = 0.6;		// the falloff: under 1, slow near a light and faster to its edge
let lightCurveOf = (l) => LightFloor + (1-LightFloor) * Math.pow( LightAmbient + (1-LightAmbient) * Math.pow( l/15, LightShape ), LightBrightness );
let LightCurve = [];
for( let l=0 ; l<=15 ; ++l ) {
	LightCurve[l] = lightCurveOf(l);
}
// The lights' gain at its most: where a range 3 light's middle shows full (Ken: "a scalar that can
// make even a 3 range light start at 1.0 in its center"), however dark the unlit is set.
let LightGainMost = 1 / ( LightCurve[3] - LightCurve[0] );	// with the unlit black (0), what a range 3 light gives, times this, is full
// How unlit stone shows, of full, as the curve has it (Renderer.unlit's default; js/settings.js).
let LightUnlit = LightFloor + (1-LightFloor) * LightAmbient;
// The light that shows as shown (0..1, of full) at the brightness given: the brightening undone.
let lightShowing = (shown,brightness) => shown <= LightFloor ? shown : LightFloor + (1-LightFloor) * Math.pow( ( shown - LightFloor )/( 1 - LightFloor ), brightness );
// Sets a shader's uBright (BrightenSource): 1/brightness, the floor, the unlit's light (Renderer.unlit
// undone through the brightness), the lights' gain.
// A light, [r,g,b], as BrightenSource shows it (js/render.js), of full, before its texture and its
// relief: the same sums, for what reads it in JS (the light readout, js/play.js; the Test Boxes). Into out.
let brightenShown = (light,render,out) => {
	let c0 = LightCurve[0], u = lightShowing( render.unlit, render.brightness );
	let most = Math.max( light[0]-c0, light[1]-c0, light[2]-c0 );
	let gain = most > 0 ? Math.min( render.lightGain, Math.max( 1, ( 1 - u )/most ) ) : render.lightGain;
	for( let ch=0 ; ch<3 ; ++ch ) {
		let l = light[ch], b = l >= c0 ? Math.min( u + gain*( l - c0 ), Math.max( l, 1 ) ) : l * u/c0;
		out[ch] = b <= LightFloor ? b : LightFloor + (1-LightFloor) * Math.pow( Math.min( 1, ( b - LightFloor )/( 1 - LightFloor ) ), 1/render.brightness ) + Math.max( 0, b - 1 );
	}
	return out;
};
// And its uDim (BrightenSource): render.dim levels off every light (hidden in pitch: js/play.js,
// hiddenInPitch), its place looked up once a shader, by its uBright's.
let DimAt = new WeakMap();
let setBright = (gl,at,render) => {
	gl.uniform4f( at, 1 / render.brightness, LightFloor, lightShowing( render.unlit, render.brightness ), render.lightGain );
	let dim = DimAt.get( at );
	if( dim === undefined ) { dim = gl.getUniformLocation( gl.getParameter( gl.CURRENT_PROGRAM ), 'uDim' ); DimAt.set( at, dim ); }
	if( dim === null ) throw new Error( 'setBright: the shader using BrightenSource has no uDim (js/render.js): it brightens without dimming' );
	gl.uniform1f( dim, render.dim || 0 );	// genuinely optional: a renderer that never hid (the overview's, the Massive's) dims nothing
};
let lightAt = (level) => {
	let l0 = Math.floor(level);
	return l0 >= 15 ? LightCurve[15] : LightCurve[l0] + (LightCurve[l0+1]-LightCurve[l0]) * (level-l0);
};
// A cell's light, r, g, b, from its levels (Ken, 7 Dec 2026, d2: "why the red and green?"). A light's
// colour is its levels, and each channel reaches as far as its level, so a warm lamp (15, 12, 7) gives
// no blue past 7 blocks and only red past 12: the curve made its edge red, the gain its middle yellow.
// So the brightness is the brightest channel's (m), and the colour how far below it each other
// channel is: from one light that stays the same all the way out, so a light dims to its edge in its
// own colour. Each channel shows what it would at full brightness (level 15 less how far below m it
// is), times how bright the light is over the unlit. At a light's middle (m 15) it is the curve's,
// channel by channel, as before. A channel at 0 has lost how far below it was: it's taken as m below,
// so a light's edge whitens a little past its weakest channel's reach. Into out; no allocation.
let lightOfLevels = (r,g,b,out) => {
	let m = Math.max( r, g, b ), c0 = LightCurve[0], over = ( lightAt(m) - c0 ) / ( 1 - c0 );
	out[0] = c0 + over * ( lightAt( 15 - (m - r) ) - c0 );
	out[1] = c0 + over * ( lightAt( 15 - (m - g) ) - c0 );
	out[2] = c0 + over * ( lightAt( 15 - (m - b) ) - c0 );
	return out;
};
let LevelsLight = [ 0, 0, 0 ];	// vertexColor's lightOfLevels
let AoShade = [ 0.45, 0.65, 0.82, 1.0 ];	// by how open a vertex's corner is: 0 hemmed in .. 3 open
let QuadColor = new Float32Array(16);
// Each of a quad's vertices' lantern code (vertexColor; the block shader reads the lantern's light
// by it, js/render.js): which cells its light was read from, so the shader reads the lantern's there.
//   0          none: it glows (LIT_FULL), or nothing beyond it to read
//   1..15      smooth: a mask of the four cells round the vertex in the layer the face looks into, bit
//              b1 + 2*b2, b the cell along the face's first and second tangent axis (x before y
//              before z), 1 the cell from the vertex's rounded place on, 0 the one before; the layer
//              floor( pos - normal/2 ) + normal along the normal. Its ambient occlusion is the cells
//              less one (AoShade).
//   16..23     flat (LIT_FLAT): its own cell, floor( pos ) less bits 1, 2, 4 for x, y, z (a vertex on
//              its cell's far side, x+1, is still its cell's)
let QuadCode = new Uint8Array(4);
let LanternFlat = 16;
// The lantern drawn by the shader (World.setLantern; design.md, "Light: the flood, the chunk queue and
// the lantern"): its own flood in a box LanternBox blocks a side round its cell, enough for a light
// of LanternMost (8 at most: one reaches 7 blocks, so 7 each side and a margin).
let LanternBox = 17;
let LanternMost = 8;
// Which way the light comes from, at each of a quad's four vertices (World.lightDirection).
let QuadLight = new Float32Array(12);
// The lights that reach the face being built, by their index in World.chunkLights.
let FaceLights = new Int32Array(64);
// Each face's index in the renderer's tangent frames (js/render.js, FaceFrames), by its normal.
let faceOf = (dx,dy,dz) => dz > 0 ? 0 : dz < 0 ? 1 : dy < 0 ? 2 : dy > 0 ? 3 : dx < 0 ? 4 : 5;
// A face's lights are weighed by how near they are: 60% per block, much steeper than the flood's
// 85%, so the nearest light leads. Real light shades a bump by each light in turn and adds them;
// one averaged direction, as here, would have two lights on either side of a hall cancel, and lit
// head-on, the walls would show no relief at all.
let LightFall = Math.log(0.6);
// Each light's hot core (Ken, 7 Dec 2026: "I kind of expected to see a lot more brightness right next
// to each light source"; d1, yes, Skyrim's way): the flood is the fill, even across a light's reach,
// and on it each light a face sees adds, at each vertex, its own light falling off as a lamp's does,
// 1/(1+(d/HotCore)²), cut to nothing at HotReach blocks, by how square the face is to it (half
// Lambert, 0.5 + 0.5 cos: a floor right under a light is lit at a slant at its corners, the only
// places a face's light is laid, and full Lambert left it barely lit),
// in the light's colour (its levels over its brightest). At its middle HotPeak for the brightest
// lights, down to half that for the faintest (HotFaint): every light has a core, a candle's too. It
// may pass full (ColorMost holds it): stone right by a flame shows brighter than its own colour.
let HotPeak = 2.5, HotFaint = 0.5, HotCore = 1.2, HotReach = 5;
let HotCut = 1/( 1 + (HotReach/HotCore)*(HotReach/HotCore) );
let hotFall = (d) => d >= HotReach ? 0 : ( 1/( 1 + (d/HotCore)*(d/HotCore) ) - HotCut )/( 1 - HotCut );
// A world's mesh, packed (Ken, 5 Dec 2026: "are we using the smallest possible data structures";
// tools/memory.js): each vertex VertexBytes, each face 4 vertices drawn by a shared index list
// (js/render.js, drawBuffer: quadIndices), not 6 of 12 floats, 288 bytes a face, as till then.
//   bytes  0..11  x, y, z			3 floats
//          12..15 u, v				2 unsigned shorts, 0..1 normalized (the atlas's)
//          16..19 r, g, b, face	4 unsigned bytes: the light 0..ColorMost, as the square root of
//                                  its share of ColorMost (so past full, a light's hot core, fits,
//                                  and the dim keeps its steps); the face (0..5, +8
//                                  glowMask, +16 water, +32 or +64 gloss) as face/255, which the shader takes back
//          20..22 lx, ly, lz		3 signed bytes, -1..1 normalized: which way the light comes from
//          23     (pad, for 4-byte alignment)
let VertexBytes = 24;
let ColorMost = 2.5;	// the most light a vertex holds: full, and a light's hot core past it (HotPeak)
let MaxQuads = 16384;	// faces a mesh may hold: 4 vertices each, indexed by unsigned shorts (65536 vertices)
// A mesh being laid, its bytes in one buffer that grows (doubling) and is used again for the next
// chunk (reset), so laying a chunk allocates nothing once it's grown. quad() takes a face's four
// vertices in drawing order: triangles 0 1 2 and 2 3 0 (the renderer's quadIndices).
class Mesh {
	constructor( quads = 256 ) {
		this.quads = 0;
		this.alloc( quads );
	}
	alloc( quads ) {
		let old = this.u8;
		this.buffer = new ArrayBuffer( quads * 4 * VertexBytes );
		this.f32 = new Float32Array( this.buffer );
		this.u16 = new Uint16Array( this.buffer );
		this.u8 = new Uint8Array( this.buffer );
		this.i8 = new Int8Array( this.buffer );
		this.capacity = quads;
		if( old ) this.u8.set( old.subarray( 0, this.quads * 4 * VertexBytes ) );
	}
	reset() { this.quads = 0; }
	get vertices() { return this.quads * 4; }
	bytes() { return this.u8.subarray( 0, this.quads * 4 * VertexBytes ); }
	// One vertex: q = [x,y,z,u,v], its light colour c[k..k+2] (0..1), face, its light's way L[j..j+2]
	// (-1..1), and its lantern code (QuadCode[k/4]: which cells its light came from).
	vertex( n, q, c, k, face, L, j ) {
		let b = n * VertexBytes, f = b >> 2, h = b >> 1;
		this.f32[f] = q[0]; this.f32[f+1] = q[1]; this.f32[f+2] = q[2];
		if( !( q[3] >= 0 && q[3] <= 1 && q[4] >= 0 && q[4] <= 1 ) ) throw new Error( 'Mesh: a texture coordinate off the atlas ('+q[3]+', '+q[4]+') at '+q[0]+','+q[1]+','+q[2]+' (js/world.js, pushShape: the block\'s place in the atlas, Renderer.loadBlockAtlas)' );
		this.u16[h+6] = Math.round( q[3]*65535 ); this.u16[h+7] = Math.round( q[4]*65535 );
		this.u8[b+16] = Math.round( Math.sqrt( Math.min( 1, c[k]/ColorMost ) )*255 ); this.u8[b+17] = Math.round( Math.sqrt( Math.min( 1, c[k+1]/ColorMost ) )*255 ); this.u8[b+18] = Math.round( Math.sqrt( Math.min( 1, c[k+2]/ColorMost ) )*255 );
		this.u8[b+19] = face;
		this.i8[b+20] = Math.round( L[j]*127 ); this.i8[b+21] = Math.round( L[j+1]*127 ); this.i8[b+22] = Math.round( L[j+2]*127 );
		this.u8[b+23] = QuadCode[k>>2];
	}
	quad( qa, ka, qb, kb, qc, kc, qd, kd, c, face, L ) {
		if( this.quads == MaxQuads ) throw new Error( 'Mesh: more than '+MaxQuads+' faces in one mesh (a chunk: js/render.js, buildChunks), more than unsigned short indices reach' );
		if( this.quads == this.capacity ) this.alloc( Math.min( MaxQuads, 2*this.capacity ) );
		let n = this.quads * 4;
		this.vertex( n,   qa, c, ka, face, L, ka/4*3 );
		this.vertex( n+1, qb, c, kb, face, L, kb/4*3 );
		this.vertex( n+2, qc, c, kc, face, L, kc/4*3 );
		this.vertex( n+3, qd, c, kd, face, L, kd/4*3 );
		this.quads++;
	}
}

let PerfWorld = null;	// setBlock's sections in the performance log (js/perf.js): its light's update, and how many set
// The cells a cell's wet layer reads (World.rewet): itself, the four ways round, and over it. setBlock rewets the cells
// that read the changed one: it, less each of these.
let WetFrom = [ [0,0,0], [1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1] ];

class World extends Rect3d {
	static FluidTop = 0.8;	// a fluid's top block is drawn this high, with none over it (pushShape; fluidOver)
	get sx() { return this.xLen; }
	get sy() { return this.yLen; }
	get sz() { return this.zLen; }
	// Each cell is the index of its block in BlockList (js/dataBlocks.js), z running fastest;
	// its light is in this.light (js/voxelLight.js). Typed arrays: 192^3 cells take 35 MB, where
	// an object per cell, as before, ran out of memory.
	init( sx, sy, sz ) {
		this.set(0,0,0,sx,sy,sz);
		this.strideX = sy*sz;
		this.strideY = sz;
		this.cells = new Uint16Array( sx*sy*sz );
		// The wet layer (Ken, 14 Dec 2026: "if they find one block of water adjacent to them in a cardinal direction, then
		// they are considered to be water-filled blocks. I would like this to be true of all furniture as well"): by cell,
		// the index of the fluid that fills round what stands in it (a block that soaks, beside or under one that wets:
		// js/dataBlocks.js), 0 dry. Only for what one sees, the view, breath, swimming, gas and fire (fluidAt), never the
		// walk check or entities' paths. Kept by setBlock (rewet), all at once by bulkChangeEnd.
		this.wet = new Uint16Array( sx*sy*sz );
		this.cells.fill( BlockType.AIR.index );
		this.light = new VoxelLight( this );
		this.quadGlow = 0;		// 8 while pushVertices lays a block whose texture says what glows (glowMask)
		this.quadWater = 0;		// 16 while it lays water one sees into (js/render.js, its alpha by the view)
		this.quadGloss = 0;		// 32 (the oils) or 64 (water) while it lays a block with a sheen (gloss)
		this.flow = null;		// each cell's current (js/river.js), as its cells; a carved world's (Carving.toWorld), none in others
		this.bars = null;		// blocks of air no body walks into (a BlockIndex: a wall spear's spears, out); a world with traps has them (js/traps.js), others none
		this.paint = null;		// the bone-meal dust drawn on its floors (js/floorPaint.js), told of each change (setBlock); none until Play makes it
		this.bulk = false;
		this.lantern = null;	// the lantern the shader draws (setLantern), null none
		this.withLantern = false;	// vertexColor reads the lantern's light too (floor paint's quads, lit on the CPU: js/floorPaint.js); never the chunks'
		this.lanternVersion = 0;
		this.blocksSet = 0;		// counts setBlock's calls: what keeps a list of blocks near the eye (js/bees.js) gathers again when it changes
		this.carriedAt = -1;	// the cell a light is carried in, baked (carryLight), -1 none
		this.carriedLight = null;
		this.spawnPoint = new Vector( this.sx / 2 + 0.5, this.sy / 2 + 0.5, Math.floor(sz/2) );
		return this;
	}
	createFlatWorld( height ) {
		this.spawnPoint = new Vector( this.sx / 2 + 0.5, this.sy / 2 + 0.5, height+2 );
		this.bulkChangeBegin();
		for ( var x = 0; x < this.sx; x++ )
			for ( var y = 0; y < this.sy; y++ )
				for ( var z = 0; z < height && z < this.sz; z++ )
					this.setBlock( x, y, z, BlockType.DIRT );
		this.bulkChangeEnd();
	}
	inside( x, y, z ) {
		return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
	}
	index( x, y, z ) {
		return x*this.strideX + y*this.strideY + z;
	}
	// The fluid block world point x,y,z (floats) is under, or null: in a fluid block, below its drawn top
	// (World.FluidTop of a block, when no fluid is over it: pushShape). The eye's test for under water,
	// for the view, the breath and swimming alike (Ken, 14 Dec 2026: "if they are above water then the
	// player is not considered to be underwater").
	fluidOver( x, y, z ) {
		let bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z), b = this.fluidAt( bx, by, bz );
		if( !b ) return null;
		return this.fluidAt( bx, by, bz+1 ) || z - bz < World.FluidTop ? b : null;
	}
	// The fluid in the cell x,y,z (integers), or null: its own block if that's a fluid, else the fluid round what soaks
	// there (the wet layer: wet). Ken: "isn't this what a function call is for? if(isWater(block))".
	fluidAt( x, y, z ) {
		if( !this.inside( x, y, z ) ) return null;
		let i = x*this.strideX + y*this.strideY + z, b = BlockList[ this.cells[i] ];
		if( b.isFluid ) return b;
		return this.wet[i] ? BlockList[ this.wet[i] ] : null;
	}
	// The wet layer at x,y,z made right (wet): a block that soaks, with a fluid that wets beside it (the four ways round)
	// or over it, is filled with the first such found. Whether it changed.
	rewet( x, y, z ) {
		if( !this.inside( x, y, z ) ) return false;
		let i = x*this.strideX + y*this.strideY + z, was = this.wet[i], now = 0;
		if( BlockList[ this.cells[i] ].soaks ) for( let [dx,dy,dz] of WetFrom ) {
			if( !dx && !dy && !dz ) continue;
			let n = this.getBlock( x+dx, y+dy, z+dz );
			if( n.wets ) { now = n.index; break; }
		}
		this.wet[i] = now;
		return now != was;
	}
	// The whole wet layer, after the world is built (bulkChangeEnd).
	wetAll() {
		this.wet.fill( 0 );
		for( let x=0 ; x<this.sx ; ++x ) for( let y=0 ; y<this.sy ; ++y ) for( let z=0 ; z<this.sz ; ++z ) if( BlockList[ this.cells[ x*this.strideX + y*this.strideY + z ] ].soaks ) this.rewet( x, y, z );
	}
	// The water faces round what soaks in the cell x,y,z, after its own (Ken, 14 Dec 2026: "can't we just detect it in a
	// post process?"): the fluid drawn as if it filled the cell, each face where the fluid doesn't go on (faceOpen).
	pushWet( vSolid, vTrans, x, y, z ) {
		let i = x*this.strideX + y*this.strideY + z;
		if( !this.wet[i] ) return;
		let f = BlockList[ this.wet[i] ];
		this.pushVertices( vSolid, vTrans, x, y, z, f );
	}
	getBlock( x, y, z )
	{
		// Outside the world is air: nothing is there to stand on or to see. (The Wright seals its
		// dungeon in rock, so walking never gets there.)
		if ( !this.inside(x,y,z) ) return BlockType.AIR;
		return BlockList[ this.cells[ x*this.strideX + y*this.strideY + z ] ];
	}
	// Many changes at once (building the world): light and drawing catch up at bulkChangeEnd.
	bulkChangeBegin() {
		this.bulk = true;
	}
	bulkChangeEnd() {
		this.bulk = false;
		this.wetAll();
		this.light.computeAll();
		if( this.lantern ) this.floodLantern();
		console.log( 'World lit in '+this.light.ms+' ms' );
		if( this.renderer ) {
			this.renderer.onWorldChanged();
		}
	}
	setBlock( x, y, z, type )
	{
		if( !type || !Number.isInteger(type.index) ) {
			throw new Error( 'World.setBlock('+x+','+y+','+z+'): not a block type: '+(type && type.id) );
		}
		if( !this.inside(x,y,z) ) {
			throw new Error( 'World.setBlock: '+x+','+y+','+z+' is outside the '+this.sx+'x'+this.sy+'x'+this.sz+' world' );
		}
		this.cells[ this.index(x,y,z) ] = type.index;
		this.blocksSet++;
		if( this.bulk ) {
			return;
		}
		for( let [dx,dy,dz] of WetFrom ) this.rewet( x-dx, y-dy, z-dz );	// itself, and what it may wet or dry
		let P = PerfWorld || ( PerfWorld = { light: Perf.section( 'light' ), sets: Perf.section( '#setBlock' ) } );	// made at the first, once the modules are (js/perf.js)
		Perf.count( P.sets, 1 );
		Perf.start( P.light );
		let box = this.light.update(x,y,z);
		Perf.stop( P.light );
		if( this.renderer ) {
			this.renderer.onBlockChanged(x,y,z,box,this);
		}
		// In the lantern's box: its flood again (a door opened lets it through).
		let l = this.lantern;
		if( l && x >= l.x0 && y >= l.y0 && z >= l.z0 && x < l.x0+LanternBox && y < l.y0+LanternBox && z < l.z0+LanternBox ) this.floodLantern();
		if( this.paint ) {
			this.paint.blockChanged(x,y,z,box);
		}
	}
	// The lantern the shader draws (Ken, 6 Dec 2026; design.md, "Light: the flood, the chunk queue and
	// the lantern"): a light at block at ([x,y,z]), light [r,g,b] 0..LanternMost, or none (at null).
	// Never in the flood, so no chunk is redrawn for it: its own flood (floodLantern), by the flood's
	// rules, in a box round it, which the block shader reads (js/render.js) and takes the brighter of
	// it and the flood's, as do the things lit by levelAt. Flooded again when it moves a block, or a
	// block in its box changes (setBlock). lanternVersion counts its changes, for the renderer.
	setLantern( at, light )
	{
		if( !at ) {
			if( this.lantern ) { this.lantern = null; this.lanternVersion++; }
			return;
		}
		if( !this.inside( at[0], at[1], at[2] ) ) throw new Error( 'World.setLantern: '+at+' is outside the '+this.sx+'x'+this.sy+'x'+this.sz+' world' );
		if( !( Array.isArray(light) && light.length == 3 && light.every( v => Number.isInteger(v) && v >= 0 && v <= LanternMost ) && Math.max( ...light ) > 0 ) ) throw new Error( 'World.setLantern: light is [r,g,b], whole levels 0..'+LanternMost+' (LanternBox holds no more), one over 0, not '+light );
		let l = this.lantern;
		if( l && l.x == at[0] && l.y == at[1] && l.z == at[2] && l.light[0] == light[0] && l.light[1] == light[1] && l.light[2] == light[2] ) return;
		if( !l ) {
			let n = LanternBox*LanternBox*LanternBox;
			l = this.lantern = { x: 0, y: 0, z: 0, x0: 0, y0: 0, z0: 0, light: [ 0, 0, 0 ], most: 0, reach: new Uint8Array( n ), queue: new Int32Array( n ) };
		}
		l.x = at[0]; l.y = at[1]; l.z = at[2];
		l.light[0] = light[0]; l.light[1] = light[1]; l.light[2] = light[2];
		l.most = Math.max( light[0], light[1], light[2] );
		l.x0 = l.x - (LanternBox>>1); l.y0 = l.y - (LanternBox>>1); l.z0 = l.z - (LanternBox>>1);
		this.floodLantern();
	}
	// The lantern's own flood, as VoxelLight's: its level, most, in its cell whatever is there, and a
	// level less each block into cells light passes, till 1 (lights nothing beyond). reach holds what's
	// left of most in each cell of its box, x fastest, then y, then z (the shader's texture's layout).
	// Carried down into a fluid light doesn't pass (pitch: Ken, 6 Dec 2026, "Pitch acts like a solid
	// block for light"), it lights its own cell and no further: smothered, even where the pitch's
	// surface is a block over it. In water and naphtha it shines as in air.
	floodLantern()
	{
		let l = this.lantern, B = LanternBox, e = l.reach, q = l.queue, passes = this.light.passes, cells = this.cells;
		e.fill( 0 );
		let head = 0, tail = 0;
		let start = ( (l.z-l.z0)*B + (l.y-l.y0) )*B + (l.x-l.x0);
		e[start] = l.most;
		let inside = BlockList[ cells[ l.x*this.strideX + l.y*this.strideY + l.z ] ];
		if( inside.isFluid && !passes[ inside.index ] ) { this.lanternVersion++; return; }
		q[tail++] = start;
		while( head < tail ) {
			let c = q[head++], v = e[c];
			if( v <= 1 ) continue;
			let lx = c % B, ly = Math.floor( c/B ) % B, lz = Math.floor( c/(B*B) );
			for( let d=0 ; d<6 ; ++d ) {
				let nx = lx + ( d == 0 ? -1 : d == 1 ? 1 : 0 ), ny = ly + ( d == 2 ? -1 : d == 3 ? 1 : 0 ), nz = lz + ( d == 4 ? -1 : d == 5 ? 1 : 0 );
				if( nx < 0 || ny < 0 || nz < 0 || nx >= B || ny >= B || nz >= B ) continue;
				let wx = l.x0+nx, wy = l.y0+ny, wz = l.z0+nz;
				if( !this.inside( wx, wy, wz ) ) continue;
				let j = ( nz*B + ny )*B + nx;
				if( e[j] >= v-1 ) continue;
				if( !passes[ cells[ wx*this.strideX + wy*this.strideY + wz ] ] ) continue;
				e[j] = v-1;
				q[tail++] = j;
			}
		}
		this.lanternVersion++;
	}
	// The lantern's level in channel c at block x,y,z (0 outside its box or reach).
	lanternLevel( c, x, y, z )
	{
		let l = this.lantern;
		if( !l ) return 0;
		let lx = x-l.x0, ly = y-l.y0, lz = z-l.z0, B = LanternBox;
		if( lx < 0 || ly < 0 || lz < 0 || lx >= B || ly >= B || lz >= B ) return 0;
		let e = l.reach[ ( lz*B + ly )*B + lx ];
		return e > 0 ? Math.max( 0, l.light[c] - ( l.most - e ) ) : 0;
	}
	// The light level 0..15 in channel c at block x,y,z, as everything lit by it sees it: the brighter
	// of the flood's and the lantern's (design.md, B5). Outside the world, none.
	// Cell i's light, r, g, b (lightOfLevels), the flood's and the lantern's, into out.
	cellLight( i, out )
	{
		return lightOfLevels( this.levelAtIndex( 0, i ), this.levelAtIndex( 1, i ), this.levelAtIndex( 2, i ), out );
	}
	levelAt( c, x, y, z )
	{
		if( !this.inside( x, y, z ) ) return 0;
		let v = this.light.level[c][ x*this.strideX + y*this.strideY + z ];
		return this.lantern ? Math.max( v, this.lanternLevel( c, x, y, z ) ) : v;
	}
	// The same at cell index i (World.index), as levelAt.
	levelAtIndex( c, i )
	{
		let v = this.light.level[c][i];
		if( !this.lantern ) return v;
		let x = Math.floor( i/this.strideX ), y = Math.floor( ( i - x*this.strideX )/this.strideY ), z = i - x*this.strideX - y*this.strideY;
		return Math.max( v, this.lanternLevel( c, x, y, z ) );
	}
	// A light carried, baked into the flood (the lantern as it was first made; now only the reference
	// the shader's lantern is checked against: Test Box lantern-compare, design.md B7, B8): at block at
	// ([x,y,z]), light [r,g,b], or nowhere (at null). One a world. Relit round where it was and where it
	// is now, as setBlock relights round a changed block, and the chunks that light touches queued for
	// redrawing. Nothing happens while it stays in its block.
	carryLight( at, light )
	{
		let i = at ? this.index( at[0], at[1], at[2] ) : -1;
		if( at && !this.inside( at[0], at[1], at[2] ) ) throw new Error( 'World.carryLight: '+at+' is outside the '+this.sx+'x'+this.sy+'x'+this.sz+' world' );
		if( at && !( Array.isArray(light) && light.length == 3 ) ) throw new Error( 'World.carryLight: light is [r,g,b] 0..15, not '+light );
		if( i === this.carriedAt && light === this.carriedLight ) return;
		let L = this.light;
		if( this.carriedAt >= 0 ) {
			L.carried.delete( this.carriedAt );
			this.relight( this.carriedAt );
		}
		this.carriedAt = i;
		this.carriedLight = light;
		if( i >= 0 ) {
			L.carried.set( i, light );
			this.relight( i );
		}
	}
	// Relights round cell i (VoxelLight.update), and tells the renderer and the paint, as setBlock does.
	relight( i )
	{
		let x = Math.floor( i/this.strideX ), y = Math.floor( ( i - x*this.strideX )/this.strideY ), z = i - x*this.strideX - y*this.strideY;
		let box = this.light.update( x, y, z );
		if( this.renderer ) this.renderer.onBlockChanged( x, y, z, box, this );
		if( this.paint ) this.paint.blockChanged( x, y, z, box );
	}
	// A face shows when the block beyond it is see-through and not the same kind (water beside
	// water shows no face), or when it is the world's edge.
	faceOpen( x, y, z, id ) {
		if( !this.inside(x,y,z) ) return true;
		let i = x*this.strideX + y*this.strideY + z, n = BlockList[ this.cells[i] ];
		return n.transparent && n.id != id && !( this.wet[i] && BlockList[ this.wet[i] ].id == id );	// nor the same fluid round what soaks there
	}
	// The glowing blocks whose light can reach the box x0..x1, y0..y1, z0..z1 (inclusive): the
	// renderer sets chunkLights to these before building a chunk's faces.
	lightsNear( x0, y0, z0, x1, y1, z1 ) {
		let near = [];
		for( let s of this.light.sources ) {
			let m = Math.max(0,x0-s.x,s.x-x1) + Math.max(0,y0-s.y,s.y-y1) + Math.max(0,z0-s.z,s.z-z1);
			if( m < s.reach ) {
				near.push(s);
			}
		}
		return near;
	}
	// Whether light passes in a straight line from the point px,py,pz to source s's cell: the
	// flood goes round corners, but the direction a face is lit from is the lights it can see.
	// The point's own cell never blocks: a fluid's top is drawn inside its block (0.8 up), and pitch
	// stops light (blocksLight), yet its top sees the lights over it.
	sees( px, py, pz, s ) {
		let dx = s.x+0.5-px, dy = s.y+0.5-py, dz = s.z+0.5-pz;
		let n = Math.ceil( Math.sqrt(dx*dx+dy*dy+dz*dz) / 0.4 );
		let ox = Math.floor(px), oy = Math.floor(py), oz = Math.floor(pz);
		for( let k=1 ; k<n ; ++k ) {
			let t = k/n;
			let x = Math.floor(px+dx*t), y = Math.floor(py+dy*t), z = Math.floor(pz+dz*t);
			if( x == s.x && y == s.y && z == s.z ) {
				return true;
			}
			if( x == ox && y == oy && z == oz ) continue;
			if( this.blocksLight(x,y,z) ) {
				return false;
			}
		}
		return true;
	}
	blocksLight( x, y, z ) {
		if( !this.inside(x,y,z) ) return true;
		let b = BlockList[ this.cells[ x*this.strideX + y*this.strideY + z ] ];
		return !b.transparent || b.blocksLight;
	}

	// One vertex's colour into out[k..k+3] (r, g, b, and a brightness for choosing the diagonal).
	// Smooth: the average light of the four cells around the vertex, in the layer the face looks
	// into (the face's own neighbour, the two beside it, and the one diagonal), skipping solid ones;
	// a vertex hemmed in by solid blocks is shaded darker (ambient occlusion, as 0fps.net describes).
	vertexColor( out, k, x, y, z, dx, dy, dz, px, py, pz, mode ) {
		if( mode == LIT_FULL ) {
			out[k] = out[k+1] = out[k+2] = out[k+3] = 1.0;
			QuadCode[k>>2] = 0;
			return;
		}
		let shade = dz > 0 ? 1.0 : dz < 0 ? 0.55 : dx != 0 ? 0.8 : 0.7;	// sides a little darker, as if lit from above
		if( mode == LIT_SHADED ) {
			out[k] = out[k+1] = out[k+2] = shade;
			out[k+3] = 3*shade;
			QuadCode[k>>2] = 0;
			return;
		}
		let L = this.light.level;
		if( mode == LIT_FLAT ) {
			// Its own cell, from the vertex: floor( pos ), less one where it's on the cell's far side.
			let hx = Math.floor(px) - x, hy = Math.floor(py) - y, hz = Math.floor(pz) - z;
			if( hx < 0 || hx > 1 || hy < 0 || hy > 1 || hz < 0 || hz > 1 ) throw new Error( 'World.vertexColor: a vertex of the block at '+x+','+y+','+z+' lies outside its cell, at '+px+','+py+','+pz+' (a part beyond its block? js/dataBlocks.js): the shader\'s lantern would read the wrong cell' );
			QuadCode[k>>2] = LanternFlat + hx + 2*hy + 4*hz;
			let i = this.index(x,y,z);
			let lan = this.withLantern && this.lantern;
			let c = lan ? lightOfLevels( this.levelAtIndex( 0, i ), this.levelAtIndex( 1, i ), this.levelAtIndex( 2, i ), LevelsLight ) : lightOfLevels( L[0][i], L[1][i], L[2][i], LevelsLight );
			out[k]   = c[0] * shade;
			out[k+1] = c[1] * shade;
			out[k+2] = c[2] * shade;
			out[k+3] = out[k] + out[k+1] + out[k+2];
			return;
		}
		let fx = x+dx, fy = y+dy, fz = z+dz;
		// Toward the vertex's corner along the face's two tangent axes.
		let sx = dx != 0 ? 0 : ( px > x+0.5 ? 1 : -1 );
		let sy = dy != 0 ? 0 : ( py > y+0.5 ? 1 : -1 );
		let sz = dz != 0 ? 0 : ( pz > z+0.5 ? 1 : -1 );
		let ax, ay, az, bx, by, bz;
		if( dx != 0 )		{ ax=0;  ay=sy; az=0;  bx=0;  by=0;  bz=sz; }
		else if( dy != 0 )	{ ax=sx; ay=0;  az=0;  bx=0;  by=0;  bz=sz; }
		else				{ ax=sx; ay=0;  az=0;  bx=0;  by=sy; bz=0;  }
		let side1  = this.blocksLight( fx+ax, fy+ay, fz+az );
		let side2  = this.blocksLight( fx+bx, fy+by, fz+bz );
		let corner = side1 && side2 ? true : this.blocksLight( fx+ax+bx, fy+ay+by, fz+az+bz );
		let ao = side1 && side2 ? 0 : 3 - side1 - side2 - corner;
		let r = 0, g = 0, b = 0, count = 0, mask = 0, lan = this.withLantern && this.lantern;
		// The tangent axes, x before y before z, and the vertex's rounded place along each: a cell
		// there is bit 1 of its axis, the one before it 0 (QuadCode).
		let t1 = dx != 0 ? py : px, t2 = dz != 0 ? py : pz;
		let r1 = Math.floor( t1 + 0.5 ), r2 = Math.floor( t2 + 0.5 );
		let add = (cx,cy,cz) => {
			if( !this.inside(cx,cy,cz) ) return;
			let i = this.index(cx,cy,cz);
			if( lan ) { r += this.levelAtIndex( 0, i ); g += this.levelAtIndex( 1, i ); b += this.levelAtIndex( 2, i ); }
			else { r += L[0][i]; g += L[1][i]; b += L[2][i]; }
			count += 1;
			let b1 = ( dx != 0 ? cy : cx ) - r1 + 1, b2 = ( dz != 0 ? cy : cz ) - r2 + 1;
			if( b1 < 0 || b1 > 1 || b2 < 0 || b2 > 1 ) throw new Error( 'World.vertexColor: the vertex at '+px+','+py+','+pz+' reads cell '+cx+','+cy+','+cz+', not one of the four round it the shader\'s lantern reads' );
			mask |= 1 << ( b1 + 2*b2 );
		};
		add( fx, fy, fz );
		if( !side1 )  add( fx+ax, fy+ay, fz+az );
		if( !side2 )  add( fx+bx, fy+by, fz+bz );
		if( !corner ) add( fx+ax+bx, fy+ay+by, fz+az+bz );
		QuadCode[k>>2] = mask;
		if( count == 0 ) {
			// A face on the world's edge: nothing beyond it to take light from.
			out[k] = out[k+1] = out[k+2] = out[k+3] = 0;
			return;
		}
		// The layer the shader reads, along the normal, is this one's (QuadCode).
		let pn = dx != 0 ? px : dy != 0 ? py : pz, n = dx + dy + dz, cn = dx != 0 ? fx : dy != 0 ? fy : fz;
		if( Math.floor( pn - n/2 ) + n !== cn ) throw new Error( 'World.vertexColor: the vertex at '+px+','+py+','+pz+' (normal '+dx+','+dy+','+dz+') would have the shader\'s lantern read layer '+(Math.floor( pn - n/2 ) + n)+', not '+cn );
		let f = AoShade[ao] * shade;
		let c = lightOfLevels( r/count, g/count, b/count, LevelsLight );
		out[k]   = c[0] * f;
		out[k+1] = c[1] * f;
		out[k+2] = c[2] * f;
		out[k+3] = out[k] + out[k+1] + out[k+2];
	}

	// Lays a quad (q = [x,y,z,u,v], counter-clockwise) in the Mesh v, each vertex lit. The
	// quad is split along the diagonal whose ends are lit most alike, so a corner shadow stays
	// in its corner instead of streaking across the face.
	// Each vertex also carries its face (for the normal map's frame) and the direction its light
	// comes from (lightDirection).
	litQuad( v, x, y, z, dx, dy, dz, mode, q1, q2, q3, q4 ) {
		let c = QuadColor;
		this.vertexColor( c, 0,  x,y,z, dx,dy,dz, q1[0],q1[1],q1[2], mode );
		this.vertexColor( c, 4,  x,y,z, dx,dy,dz, q2[0],q2[1],q2[2], mode );
		this.vertexColor( c, 8,  x,y,z, dx,dy,dz, q3[0],q3[1],q3[2], mode );
		this.vertexColor( c, 12, x,y,z, dx,dy,dz, q4[0],q4[1],q4[2], mode );
		let L = QuadLight;
		if( mode == LIT_FULL || mode == LIT_SHADED ) {
			L.fill(0);	// it glows, or is lit apart from the world: nothing lights it from anywhere
		}
		else {
			this.lightDirection( x,y,z, dx,dy,dz, q1, q2, q3, q4 );
		}
		let face = faceOf(dx,dy,dz);
		face += this.quadGlow + this.quadWater + this.quadGloss;		// pushVertices sets them for the block, before its quads
		// Drawn as triangles 0 1 2 and 2 3 0 (Mesh.quad): starting at q1 splits it along q1-q3, at
		// q2 along q2-q4, the winding the same either way.
		if( Math.abs(c[3]-c[11]) <= Math.abs(c[7]-c[15]) ) v.quad( q1, 0, q2, 4, q3, 8, q4, 12, c, face, L );
		else v.quad( q2, 4, q3, 8, q4, 12, q1, 0, c, face, L );
	}

	// Which way the light falls on each of a quad's vertices, into QuadLight: the sum of the
	// directions to the lights the face sees, each weighed by its brightness and nearness (LightFall), over their
	// total weight. Its length says how much the light comes from one side (1: one light; near 0:
	// lit evenly from all round, or by no light at all), and the normal maps' relief with it.
	lightDirection( x, y, z, dx, dy, dz, q1, q2, q3, q4 ) {
		let lights = this.chunkLights;
		if( !lights ) {
			throw new Error( 'World.lightDirection: chunkLights is not set; the renderer sets it (lightsNear) before building a chunk' );
		}
		// The face's middle, just off it: where we look for the lights it can see.
		let fx = (q1[0]+q2[0]+q3[0]+q4[0])/4 + dx*0.05;
		let fy = (q1[1]+q2[1]+q3[1]+q4[1])/4 + dy*0.05;
		let fz = (q1[2]+q2[2]+q3[2]+q4[2])/4 + dz*0.05;
		let n = 0;
		for( let j=0 ; j<lights.length && n<FaceLights.length ; ++j ) {
			let s = lights[j];
			if( s.x == x && s.y == y && s.z == z ) continue;	// its own glow
			let lx = s.x+0.5-fx, ly = s.y+0.5-fy, lz = s.z+0.5-fz;
			if( lx*dx + ly*dy + lz*dz <= 0 ) continue;			// behind the face
			let m = Math.abs(s.x-(x+dx)) + Math.abs(s.y-(y+dy)) + Math.abs(s.z-(z+dz));
			if( m >= s.reach ) continue;						// too far for its light to come
			if( !this.sees( fx, fy, fz, s ) ) continue;
			FaceLights[n++] = j;
		}
		let c = QuadColor;
		let corner = (k,q) => {
			// The vertex, pulled a little toward the face's middle, so a light at a corner still
			// has a direction.
			let px = q[0]*0.8 + (fx-dx*0.05)*0.2, py = q[1]*0.8 + (fy-dy*0.05)*0.2, pz = q[2]*0.8 + (fz-dz*0.05)*0.2;
			let sx = 0, sy = 0, sz = 0, total = 0, ck = k/3*4;
			for( let a=0 ; a<n ; ++a ) {
				let s = lights[FaceLights[a]];
				let lx = s.x+0.5-px, ly = s.y+0.5-py, lz = s.z+0.5-pz;
				let d = Math.sqrt(lx*lx+ly*ly+lz*lz);
				let w = s.glow * Math.exp( LightFall*d );
				sx += w*lx/d; sy += w*ly/d; sz += w*lz/d;
				total += w;
				// Its hot core (HotPeak), at the vertex itself.
				let vx = s.x+0.5-q[0], vy = s.y+0.5-q[1], vz = s.z+0.5-q[2], vd = Math.sqrt(vx*vx+vy*vy+vz*vz);
				let hot = hotFall( vd );
				if( hot <= 0 ) continue;
				let square = vd > 0 ? 0.5 + 0.5*Math.max( 0, (vx*dx+vy*dy+vz*dz)/vd ) : 1;
				let col = this.light.lightOf( s.i ), most = Math.max( col[0], col[1], col[2] );
				hot *= square * HotPeak * ( HotFaint + (1-HotFaint)*most/15 ) / most;
				c[ck] += hot*col[0]; c[ck+1] += hot*col[1]; c[ck+2] += hot*col[2];
				c[ck+3] += hot*( col[0]+col[1]+col[2] );
			}
			let L = QuadLight;
			if( total == 0 ) {
				L[k] = L[k+1] = L[k+2] = 0;	// no light it can see: no relief (the flood's light is even)
				return;
			}
			L[k] = sx/total; L[k+1] = sy/total; L[k+2] = sz/total;
		};
		corner(0,q1); corner(3,q2); corner(6,q3); corner(9,q4);
	}

	// pushVertices
	//
	// Pushes the vertices for drawing the block at x,y,z: each face its neighbour shows. block, if
	// given, is drawn there instead of the grid's: a shape drawn apart from the grid, as it stood
	// there (a lifted portcullis: Renderer.shapeBuffers); genuinely optional, the grid's by default.
	pushVertices( vSolid, vTrans, x, y, z, block = this.getBlock(x,y,z), shaded = false )
	{
		let world = this;
		// How its faces are lit: glowing blocks at full brightness; small shapes (torches, slabs)
		// evenly by their own cell's light; whole blocks smoothly, with corner shadows. shaded: a
		// shape lit apart from the world (Renderer.shapeBuffers), each face by its shade only, its
		// light the shader's (uTint); genuinely optional, the world's light by default.
		let mode = shaded ? LIT_SHADED : block.isSelfLit ? LIT_FULL : block.isIndented ? LIT_FLAT : LIT_SMOOTH;
		// Its faces carry, with the face, whether its texture says what glows (litQuad; js/render.js).
		this.quadGlow = block.glowMask ? 8 : 0;
		this.quadWater = block.isFluid && block.hasTranslucentTextures ? 16 : 0;
		if( block.gloss && block.gloss != 'strong' && block.gloss != 'subtle' ) throw new Error( 'BlockData.'+block.id+'.gloss is '+block.gloss+', not strong or subtle' );
		this.quadGloss = block.gloss == 'strong' ? 32 : block.gloss == 'subtle' ? 64 : 0;

		// A block of several boxes (its parts, js/dataBlocks.js: the obelisk's): each its own shape.
		if( block.parts ) {
			for( let k=0 ; k<block.parts.length ; ++k ) {
				let part = block.parts[k];
				this.pushShape( vSolid, vTrans, x, y, z, block, mode, part.indent, part.top || null, part.skin || block, part.shift || null );	// skin: a part's own textures, if it has them; shift, moved past its cell (Block.partsBounds)
			}
			return;
		}
		this.pushShape( vSolid, vTrans, x, y, z, block, mode, block.indent, null );
	}

	// One box of the block at x,y,z: its faces each cropped from the face's texture by indent (in
	// the block, down, up, left, right, front, back). top, or null, is [left, right, front, back]
	// across its top: the box narrows to it, a taper (to a point, a pyramid; the obelisk's), its
	// sides leaning in, cropped and lit as if upright. skin is what its textures are: the block's,
	// or a part's own (js/dataBlocks.js, Block.partsBounds). shift, or null, is [x,y,z] blocks the box
	// is moved by, its textures cropped as unmoved (an open chest's lid, standing over its cell).
	pushShape( vSolid, vTrans, x, y, z, block, mode, indent, top, skin = block, shift = null )
	{
		let world = this;
		let hasTranslucentTextures = block.hasTranslucentTextures;
		let id = block.id;

		var bH = block.isFluid && !this.fluidAt(x,y,z+1) ? World.FluidTop : 1.0;
		let sx = shift ? shift[0] : 0, sy = shift ? shift[1] : 0, sz = shift ? shift[2] : 0;
		let zLo = z+sz+indent[0];	// Down
		let zHi = z+sz+indent[1]*bH;	// Up
		let xLo = x+sx+indent[2];	// Left
		let xHi = x+sx+indent[3];	// Right
		let yLo = y+sy+indent[4];	// Front
		let yHi = y+sy+indent[5];	// Back
		// Its top's corners: the same as its bottom's but for a taper.
		let txLo = top ? x+sx+top[0] : xLo, txHi = top ? x+sx+top[1] : xHi;
		let tyLo = top ? y+sy+top[2] : yLo, tyHi = top ? y+sy+top[3] : yHi;

		// Up
		if ( ( block.isIndented || this.faceOpen( x,y,z+1, id ) ) && txHi > txLo && tyHi > tyLo )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.UP );

			// A top's u runs along x and its v along y, as a full block's (render.js, FaceFrames),
			// so u is cropped by its left/right and v by its front/back. Until 3 Dec 2026 they were
			// crossed (u by front/back, v by left/right), stretching any top that wasn't square.
			let c0 = c[0]+(c[2]-c[0])*indent[2];	// c[0]/c[2] is u, along x: low is left(2)
			let c2 = c[0]+(c[2]-c[0])*indent[3];	// and high is right(3)
			let c1 = c[1]+(c[3]-c[1])*indent[4];	// c[1]/c[3] is v, along y: low is front(4)
			let c3 = c[1]+(c[3]-c[1])*indent[5];	// and high is back(5)

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}

			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 0,0,1, mode,
				[ txLo, tyLo, zHi,		c0, c1 ],
				[ txHi, tyLo, zHi,		c2, c1 ],
				[ txHi, tyHi, zHi, 		c2, c3 ],
				[ txLo, tyHi, zHi,		c0, c3 ]
			);
		}
		
		// Down
		if ( block.isIndented || this.faceOpen( x,y,z-1, id ) )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.DOWN );

			// As the top: u along x, cropped by left/right; v along y, by front/back.
			let c0 = c[0]+(c[2]-c[0])*indent[2];	// c[0]/c[2] is u, along x: low is left(2)
			let c2 = c[0]+(c[2]-c[0])*indent[3];	// and high is right(3)
			let c1 = c[1]+(c[3]-c[1])*indent[4];	// c[1]/c[3] is v, along y: low is front(4)
			let c3 = c[1]+(c[3]-c[1])*indent[5];	// and high is back(5)

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}
			
			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 0,0,-1, mode,
				[ xLo, yHi, zLo,		c0, c3 ],
				[ xHi, yHi, zLo,		c2, c3 ],
				[ xHi, yLo, zLo,		c2, c1 ],
				[ xLo, yLo, zLo,		c0, c1 ]
			);
		}
		
		// Front
		if ( block.isIndented || this.faceOpen( x,y-1,z, id ) )
		{
			// c is in this order: [ xPixel/this.width, yPixel/this.height, (xPixel+width)/this.width, (yPixel+height)/this.height ]
			let c = skin.getTx( world, x, y, z, BlockDir.FRONT );
			
			

			let c0 = c[0]+(c[2]-c[0])*indent[2];	// c[0]/c[2] is x, so low is left(2)
			let c2 = c[0]+(c[2]-c[0])*indent[3];	// and high is right(3)
			let c1 = c[1]+(c[3]-c[1])*(1-indent[1]);	// c[1]/c[3] is y, which is inverse, so use up(1) at bottom, AND use 1-indent
			let c3 = c[1]+(c[3]-c[1])*(1-indent[0]);	// c[1]/c[3] is y, which is inverse, so use down(0) at top, AND use 1-indent

			if( onMac && c2!=1.0 ) {
				//debugger;
			}

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}

			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 0,-1,0, mode,
				[ xLo, yLo, zLo,	c0, c3 ],
				[ xHi, yLo, zLo,	c2, c3 ],
				[ txHi, tyLo, zHi,	c2, c1 ],
				[ txLo, tyLo, zHi,	c0, c1 ]
			);
		}
		
		// Back
		if ( block.isIndented || this.faceOpen( x,y+1,z, id ) )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.BACK );
			

			let c0 = c[0]+(c[2]-c[0])*indent[2];	// c[0]/c[2] is x, so low is left(2)
			let c2 = c[0]+(c[2]-c[0])*indent[3];	// and high is right(3)
			let c1 = c[1]+(c[3]-c[1])*(1-indent[1]);	// c[1]/c[3] is y, which is inverse, so use up(1) at bottom, AND use 1-indent
			let c3 = c[1]+(c[3]-c[1])*(1-indent[0]);	// c[1]/c[3] is y, which is inverse, so use down(0) at top, AND use 1-indent
			
			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}

			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 0,1,0, mode,
				[ txLo, tyHi, zHi,	c2, c1 ],
				[ txHi, tyHi, zHi,	c0, c1 ],
				[ xHi, yHi, zLo,	c0, c3 ],
				[ xLo, yHi, zLo,	c2, c3 ]
			);
		}
		
		// Left
		if ( block.isIndented || this.faceOpen( x-1,y,z, id ) )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.LEFT );
			

			let c0 = c[0]+(c[2]-c[0])*indent[4];	// c[0]/c[2] is x, so low is front(4)
			let c2 = c[0]+(c[2]-c[0])*indent[5];	// c[0]/c[2] is x, so high is back(5)
			let c1 = c[1]+(c[3]-c[1])*(1-indent[1]);	// c[1]/c[3] is y, which is inverse, so use up(1) at bottom, AND use 1-indent
			let c3 = c[1]+(c[3]-c[1])*(1-indent[0]);	// c[1]/c[3] is y, which is inverse, so use down(0) at top, AND use 1-indent

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}
			
			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, -1,0,0, mode,
				[ txLo, tyLo, zHi,	c2, c1 ],
				[ txLo, tyHi, zHi,	c0, c1 ],
				[ xLo, yHi, zLo,	c0, c3 ],
				[ xLo, yLo, zLo,	c2, c3 ]
			);
		}
		
		// Right
		if ( block.isIndented || this.faceOpen( x+1,y,z, id ) )
		{
			let c = skin.getTx( world, x, y, z, BlockDir.RIGHT );
			

			let c0 = c[0]+(c[2]-c[0])*indent[4];	// c[0]/c[2] is x, so low is front(4)
			let c2 = c[0]+(c[2]-c[0])*indent[5];	// c[0]/c[2] is x, so high is back(5)
			let c1 = c[1]+(c[3]-c[1])*(1-indent[1]);	// c[1]/c[3] is y, which is inverse, so use up(1) at bottom, AND use 1-indent
			let c3 = c[1]+(c[3]-c[1])*(1-indent[0]);	// c[1]/c[3] is y, which is inverse, so use down(0) at top, AND use 1-indent

			if( onMac ) {
				c2 *= 0.999;
				c3 *= 0.999;
			}
			
			this.litQuad(
				hasTranslucentTextures ? vTrans : vSolid, x, y, z, 1,0,0, mode,
				[ xHi, yLo, zLo,	c0, c3 ],
				[ xHi, yHi, zLo,	c2, c3 ],
				[ txHi, tyHi, zHi,	c2, c1 ],
				[ txHi, tyLo, zHi,	c0, c1 ]
			);
		}
	}

	// pushPickingVertices
	//
	// Pushes vertices with the data needed for picking.

	pushPickingVertices( vertices, x, y, z )
	{
		var color = { r: x/255, g: y/255, b: z/255 };
		
		// Top
		pushQuad(
			vertices,
			[ x, y, z + 1, 0, 0, color.r, color.g, color.b, 1/255 ],
			[ x + 1, y, z + 1, 1, 0, color.r, color.g, color.b, 1/255 ],
			[ x + 1, y + 1, z + 1, 1, 1, color.r, color.g, color.b, 1/255 ],
			[ x, y + 1, z + 1, 0, 0, color.r, color.g, color.b, 1/255 ]
		);
		
		// Bottom
		pushQuad(
			vertices,
			[ x, y + 1, z, 0, 0, color.r, color.g, color.b, 2/255 ],
			[ x + 1, y + 1, z, 1, 0, color.r, color.g, color.b, 2/255 ],
			[ x + 1, y, z, 1, 1, color.r, color.g, color.b, 2/255 ],
			[ x, y, z, 0, 0, color.r, color.g, color.b, 2/255 ]
		);
		
		// Front
		pushQuad(
			vertices,
			[ x, y, z, 0, 0, color.r, color.g, color.b, 3/255 ],
			[ x + 1, y, z, 1, 0, color.r, color.g, color.b, 3/255 ],
			[ x + 1, y, z + 1, 1, 1, color.r, color.g, color.b, 3/255 ],
			[ x, y, z + 1, 0, 0, color.r, color.g, color.b, 3/255 ]
		);
		
		// Back
		pushQuad(
			vertices,
			[ x, y + 1, z + 1, 0, 0, color.r, color.g, color.b, 4/255 ],
			[ x + 1, y + 1, z + 1, 1, 0, color.r, color.g, color.b, 4/255 ],
			[ x + 1, y + 1, z, 1, 1, color.r, color.g, color.b, 4/255 ],
			[ x, y + 1, z, 0, 0, color.r, color.g, color.b, 4/255 ]
		);
		
		// Left
		pushQuad(
			vertices,
			[ x, y, z + 1, 0, 0, color.r, color.g, color.b, 5/255 ],
			[ x, y + 1, z + 1, 1, 0, color.r, color.g, color.b, 5/255 ],
			[ x, y + 1, z, 1, 1, color.r, color.g, color.b, 5/255 ],
			[ x, y, z, 0, 0, color.r, color.g, color.b, 5/255 ]
		);
		
		// Right
		pushQuad(
			vertices,
			[ x + 1, y, z, 0, 0, color.r, color.g, color.b, 6/255 ],
			[ x + 1, y + 1, z, 1, 0, color.r, color.g, color.b, 6/255 ],
			[ x + 1, y + 1, z + 1, 1, 1, color.r, color.g, color.b, 6/255 ],
			[ x + 1, y, z + 1, 0, 0, color.r, color.g, color.b, 6/255 ]
		);
	}

}

return {
	World: World,
	VertexBytes: VertexBytes,
	ColorMost: ColorMost,	// the most light a vertex holds (the shader takes the bytes back by it)
	HotPeak: HotPeak, HotFaint: HotFaint, HotCore: HotCore, HotReach: HotReach, hotFall: hotFall,	// the hot cores (the shader's lantern)
	MaxQuads: MaxQuads,
	Mesh: Mesh,
	lightAt: lightAt,		// a light level's brightness (js/play.js lights the things lying about by it)
	LightFloor: LightFloor,	// the unlit's brightness, which Renderer.brightness leaves be
	LightBrightness: LightBrightness,	// Renderer.brightness's default, the curve's made for
	LightAmbient: LightAmbient,	// the curve's terms, for the shader's lantern (js/render.js)
	LightShape: LightShape,
	LightCurve: LightCurve,
	LightGainMost: LightGainMost,	// the lights' gain at its most (js/settings.js)
	LightUnlit: LightUnlit,	// how the unlit shows as the curve has it (Renderer.unlit's default)
	lightShowing: lightShowing,	// the light that shows as a share of full, at a brightness
	brightenShown: brightenShown,	// a light as the shader shows it
	lightOfLevels: lightOfLevels,	// a cell's light from its levels, its colour kept to its edge
	setBright: setBright,	// a shader's uBright, for the shaders that brighten
	AoShade: AoShade,		// by how open a vertex's corner is (the shader's lantern)
	LanternBox: LanternBox,	// the lantern's box's side (the shader's lantern)
	LanternFlat: LanternFlat	// QuadCode's flat codes from here
}

});