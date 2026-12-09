Module.add('flame',function() {

	// A fire gout's flame, drawn (Ken, 2 Dec 2026: "the flame needs to be an arbitrary renderable, a
	// translucent Flame, not a bunch of boxes"). Three upright quads crossed on the nozzle's axis,
	// each shaded in the fragment shader with value noise scrolling upward: a flame that rises out
	// of the vent narrow, swells, and tapers to licking tongues, white-yellow at its core, orange,
	// then red at its edges. It is added to what's behind it (additive blending) and writes no
	// depth, so it hides nothing; fog fades it as it does the blocks. Its light is a block's
	// (GOUT_LIGHT, js/traps.js), since the blocks' lighting is per block.
	//
	//   new FlameDraw( render, world, traps )	draws every burning plate's flame (traps.lit), every
	//											fireball in flight (traps.balls) and every wall spear's
	//											spears while out (traps.spears) each frame
	//											(Renderer.drawGlows), in the game's world only
	//
	// A fireball (the fireball shooter's, js/traps.js) is the same three quads, as tall as wide,
	// round about its middle (uBall): a ball of the flame's colours, its rim ragged with the same
	// noise. Its light would mean a block lit and put out every step it moves, so it has none: it
	// glows only of itself.
	//
	// The quads are one buffer made once; each flame is a draw of it with its nozzle, height and
	// how far it has risen as uniforms. Nothing is allocated in a frame.
	//
	// A wall spear's spears (js/traps.js, WallSpear) are drawn here too, solid (SpearDraw): seven
	// iron shafts, square, at the holes of each of its wall's blocks (SpearHoles; SpearHigh blocks
	// stacked, so fourteen; tools/makeTextures.py, spear_wall), shooting out across the speared
	// span in SpearOut s, as far as its reach (2.8 blocks across a three wide hall), lit by the
	// light at its button.

	let FlameLight = new Float32Array(3);	// the light over a spear's button (World.cellLight)
	let Quads = 3;			// crossed about the axis, 60 degrees apart
	let HalfWidth = 0.45;	// blocks from the axis to a quad's side
	let RiseTime = 0.15;	// seconds a flame takes to shoot up to its full height
	let Floats = 4;			// a corner's x, y across (blocks from the axis), u and v (0..1 across and up)
	let AflameOver = 0.35;	// blocks a burning monster's flame rises over its head
	let AflameWide = 1.6;	// a burning monster's flame's half width, times its body's
	let GoutFade = 0.4;		// the share of a gout's time, at its end, it narrows away over
	let BallDrawn = 1.6;	// a fireball is drawn this much bigger than it hits: its ragged rim is mostly dark

	let vertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform vec3 uBase;		// the nozzle: the middle of the plate's top
		uniform vec3 uAxis;		// the way it burns, a unit vector: up, but a gout out of an open fire (js/fire.js)
		uniform float uHigh;	// blocks tall now
		uniform float uWide;	// times the quads' width (a fireball's is its own)
		attribute vec4 aCorner;	// x, y across; u, v
		varying vec2 vUV;
		varying float vSeed;
		varying float vDist;
		void main() {
			// Across it: for one burning up, x and y as they are; else two ways square to its axis.
			vec3 s = abs( uAxis.z ) > 0.999 ? vec3( 1.0, 0.0, 0.0 ) : normalize( vec3( -uAxis.y, uAxis.x, 0.0 ) );
			vec3 t = cross( uAxis, s );
			vec3 p = uBase + ( s * aCorner.x + t * aCorner.y ) * uWide + uAxis * aCorner.w * uHigh;
			vec4 viewPos = uViewMatrix * vec4( p, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vDist = length( viewPos.xyz );
			vUV = aCorner.zw;
			vSeed = aCorner.x * 3.1 + aCorner.y * 7.3;	// each quad its own noise
		}
	`;
	let fragment = `
		precision highp float;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform float uTime;
		uniform float uHigh;
		uniform float uBall;	// 1: a fireball, round, its noise churning; 0: a gout's flame
		varying vec2 vUV;
		varying float vSeed;
		varying float vDist;
		float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
		float noise( vec2 p ) {
			vec2 i = floor( p ), f = fract( p );
			f = f*f*( 3.0 - 2.0*f );
			return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
		}
		void main() {
			float v = vUV.y;
			// Noise flowing upward, faster in its fine octave: the flame's tongues and flicker.
			vec2 q = vec2( vUV.x * 2.5 + vSeed, v * uHigh * 1.6 );
			float n = 0.6 * noise( q - vec2( 0.0, uTime * 2.2 ) ) + 0.4 * noise( q * 2.3 - vec2( 0.0, uTime * 4.5 ) );
			// Its width at this height: out of the vent narrow, swelling, tapering to the top.
			float w = mix( 0.22, 0.85, smoothstep( 0.0, 0.25, v ) ) * ( 1.0 - 0.75 * pow( v, 1.4 ) );
			float x = abs( vUV.x - 0.5 ) * 2.0 + ( n - 0.5 ) * 0.55 * v;	// swayed by the noise, more higher up
			float heat = ( 1.0 - x / w ) * ( 1.15 - 0.8 * v ) + ( n - 0.5 ) * 0.7;
			// A fireball: hottest at its middle, ragged at its rim by the same noise.
			if( uBall > 0.5 ) heat = ( 1.0 - length( vUV - 0.5 ) * 2.0 ) * 1.6 + ( n - 0.5 ) * 0.8;
			if( heat <= 0.0 ) discard;
			heat = clamp( heat, 0.0, 1.0 );
			vec3 c = mix( vec3( 0.7, 0.12, 0.02 ), vec3( 1.0, 0.48, 0.08 ), smoothstep( 0.0, 0.45, heat ) );
			c = mix( c, vec3( 1.0, 0.9, 0.55 ), smoothstep( 0.5, 0.95, heat ) );
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			// Added to what's behind: fog fades it to nothing, as it fades a block to the fog.
			// Three quads overlap at the core, so each adds only part: the sum is bright, not blown out.
			gl_FragColor = vec4( c * 0.7 * smoothstep( 0.0, 0.35, heat ) * ( 1.0 - fog ), 1.0 );
		}
	`;

	// The spears: where each comes out of its wall's face (WallSpear.holes, js/traps.js, where a
	// plug goes in too), as tools/makeTextures.py's spear_wall has its holes; their thickness, their
	// length made (the most any reaches: WallSpear.reach, js/traps.js), and their points' length
	// (blocks). Each trap's reach (uReach) slides them back so only that much is out of the wall;
	// the rest is pressed flat into its face.
	if( typeof TrapKinds == 'undefined' || !TrapKinds['wall spear'] || !TrapKinds['wall spear'].holes ) throw new Error( 'flame.js: the spears come out of WallSpear.holes (js/traps.js, TrapKinds), which isn\'t loaded: load js/traps.js before js/flame.js' );
	let SpearHoles = TrapKinds['wall spear'].holes;
	let SpearThick = 0.06, SpearMost = 2.8, SpearPoint = 0.12, SpearOut = 0.08;
	let SpearHigh = 2;	// the wall's blocks, each with SpearHoles' spears (WallSpear.high, js/traps.js; Ken, t28)
	let spearVertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform vec3 uFace;		// the wall's face, at the middle of its foot
		uniform vec2 uOut;		// the way the spears go, out of the wall
		uniform float uExt;		// how far out, 0..1
		uniform float uReach;	// how far their points reach out, fully out
		attribute vec4 aSpear;	// along (0 at the wall), across, up; its face's shade
		varying float vShade;
		varying float vDist;
		void main() {
			vec2 across = vec2( -uOut.y, uOut.x );
			float along = max( 0.0, aSpear.x - ${SpearMost.toFixed(2)} + uExt * uReach );
			vec3 p = uFace + vec3( uOut * along + across * aSpear.y, aSpear.z );
			vec4 viewPos = uViewMatrix * vec4( p, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vDist = length( viewPos.xyz );
			vShade = aSpear.w;
		}
	`;
	let spearFragment = `
		precision highp float;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform vec3 uLight;
		varying float vShade;
		varying float vDist;
		void main() {
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			vec3 iron = vec3( 0.55, 0.56, 0.6 ) * vShade * uLight;
			gl_FragColor = vec4( mix( iron, uFogColor, fog ), 1.0 );
		}
	`;

	class SpearDraw {
		constructor(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( spearVertex, gl.VERTEX_SHADER ).fetch( spearFragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uFace', 'uOut', 'uExt', 'uReach', 'uLight', 'uFogColor', 'uFogRange' ] ) this[u] = gl.getUniformLocation( p, u );
			this.aSpear = gl.getAttribLocation( p, 'aSpear' );
			// Each spear a long box (its end at the wall left open: it's in the wall), its point
			// tapered; SpearHoles' in each of the wall's SpearHigh blocks.
			let d = [], h = SpearThick/2;
			this.spears = SpearHoles.length * SpearHigh;
			for( let j=0 ; j<SpearHigh ; ++j ) for( let [u,hole] of SpearHoles ) {
				let v = hole + j;
				let a = u-0.5;
				let quad = (p0,p1,p2,p3,shade) => { for( let q of [ p0, p1, p2, p0, p2, p3 ] ) d.push( q[0], q[1], q[2], shade ); };
				let c = (al,da,dv) => [ al, a+da, v+dv ];
				let tip = SpearMost, L = tip - SpearPoint;
				quad( c(0,-h,h), c(L,-h,h), c(L,h,h), c(0,h,h), 1.0 );		// top
				quad( c(0,h,-h), c(L,h,-h), c(L,-h,-h), c(0,-h,-h), 0.45 );	// under
				quad( c(0,-h,-h), c(L,-h,-h), c(L,-h,h), c(0,-h,h), 0.7 );	// sides
				quad( c(0,h,h), c(L,h,h), c(L,h,-h), c(0,h,-h), 0.7 );
				// the point: four triangles to the tip, as degenerate quads
				let t = c(tip,0,0);
				quad( c(L,-h,h), t, t, c(L,h,h), 0.95 );
				quad( c(L,h,-h), t, t, c(L,-h,-h), 0.5 );
				quad( c(L,-h,-h), t, t, c(L,-h,h), 0.75 );
				quad( c(L,h,h), t, t, c(L,h,-h), 0.75 );
			}
			this.vertices = d.length/4;
			this.buffer = gl.createBuffer();
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( d ), gl.STATIC_DRAW );
		}
		// Every wall spear whose spears are out, or going back in SpearOut s.
		draw(render,world,spears,t) {
			let gl = this.gl, any = false;
			for( let i=0 ; i<spears.length && !any ; ++i ) any = spears[i].out;
			if( !any ) return;
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.enableVertexAttribArray( this.aSpear );
			gl.vertexAttribPointer( this.aSpear, 4, gl.FLOAT, false, 16, 0 );
			for( let i=0 ; i<spears.length ; ++i ) {
				let s = spears[i];
				if( !s.out ) continue;
				let k = world.index( s.x, s.y, s.z+1 );	// the light over its button
				gl.uniform3fv( this.uLight, world.cellLight( k, FlameLight ) );	// the flood's and the lantern's
				gl.uniform3f( this.uFace, s.wx + 0.5 + s.fx*0.5, s.wy + 0.5 + s.fy*0.5, s.wz );
				gl.uniform2f( this.uOut, s.fx, s.fy );
				gl.uniform1f( this.uExt, Math.min( 1, ( t - s.outAt ) / SpearOut ) );
				if( s.high != SpearHigh || s.spears != this.spears ) throw new Error( 'SpearDraw: the wall spear at '+s.x+','+s.y+','+s.z+' is '+s.high+' blocks high with '+s.spears+' spears; drawn are '+SpearHigh+' blocks of '+SpearHoles.length+' (js/flame.js, SpearHigh and SpearHoles: as WallSpear.high and spears, js/traps.js)' );
				if( !( s.reach > 0 && s.reach <= SpearMost ) ) throw new Error( 'SpearDraw: the wall spear at '+s.x+','+s.y+','+s.z+' reaches '+s.reach+' blocks; its spears are made '+SpearMost+' long (js/flame.js, SpearMost: as long as WallSpear.reach, js/traps.js)' );
				gl.uniform1f( this.uReach, s.reach );
				gl.drawArrays( gl.TRIANGLES, 0, this.vertices );
			}
			gl.disableVertexAttribArray( this.aSpear );
		}
	}

	// The oil lights' flames (js/oilLights.js; Ken, 6 Dec 2026: "with a vibe much like the flame of a
	// stove"): every block in the world whose type has flames (a piece's, turned with it) is a light,
	// so the flood's sources (js/voxelLight.js) list them all; each of their flames is three quads
	// crossed on its axis, any way the axis points (up from a font, 45 degrees out of a wall's vent,
	// straight out), all in one buffer, drawn in one call. The buffer is made again only when the
	// sources change (a block set or the world lit again): a flame costs no chunk rebuilds, and its
	// light, in the flood, never changes. The fragment shader is the gout's, steadier: a teardrop,
	// narrow at its root, widest a third up, a point at its tip; a bright inner cone low down, blue at
	// its root as a real flame's is; its colours by its hue: amber, pale yellow, blue, marsh-gas green.
	// A still flame (a candle's) doesn't move. Added to what's behind, hiding nothing.
	let OilQuads = 3, OilFloats = 14;	// a vertex: root (3), axis (3), side (3), u v (2), hue seed still (3)
	let OilHues = { amber: 0, pale: 1, blue: 2, green: 3 };
	let OilSideOver = 1.25;		// a quad's half width over the flame's (wide): the teardrop's widest is inside its quad
	let oilVertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform float uTime;
		attribute vec3 aRoot;
		attribute vec3 aAxis;	// root to tip
		attribute vec3 aSide;	// the axis to the quad's side
		attribute vec2 aUV;		// across 0..1, up 0..1
		attribute vec3 aLook;	// hue (OilHues), seed, still (1) or not (0)
		varying vec2 vUV;
		varying float vSeed;
		varying float vHue;
		varying float vStill;
		varying float vDist;
		void main() {
			float moves = 1.0 - aLook.z;
			float t = uTime * moves;
			// Its height breathes a little, each flame its own way.
			float breathe = 1.0 + ( 0.07 * sin( t * 9.0 + aLook.y * 5.0 ) + 0.04 * sin( t * 23.0 + aLook.y * 11.0 ) ) * moves;
			vec3 p = aRoot + aSide * ( aUV.x * 2.0 - 1.0 ) + aAxis * ( aUV.y * breathe );
			vec4 viewPos = uViewMatrix * vec4( p, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vDist = length( viewPos.xyz );
			vUV = aUV;
			vSeed = aLook.y;
			vHue = aLook.x;
			vStill = aLook.z;
		}
	`;
	let oilFragment = `
		precision highp float;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform float uTime;
		varying vec2 vUV;
		varying float vSeed;
		varying float vHue;
		varying float vStill;
		varying float vDist;
		float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
		float noise( vec2 p ) {
			vec2 i = floor( p ), f = fract( p );
			f = f*f*( 3.0 - 2.0*f );
			return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
		}
		void main() {
			float v = vUV.y;
			float moves = 1.0 - vStill;
			float t = uTime * moves;
			vec2 q = vec2( vUV.x * 2.5 + vSeed, v * 2.2 );
			float n = 0.6 * noise( q - vec2( 0.0, t * 2.6 ) ) + 0.4 * noise( q * 2.3 - vec2( 0.0, t * 5.0 ) );
			n = mix( 0.5, n, 0.35 + 0.65 * moves );		// a still flame's edge only a little ragged
			// The teardrop: narrow at its root, widest a third up, to a point at its tip.
			float w = mix( 0.35, 1.0, smoothstep( 0.0, 0.3, v ) ) * ( 1.0 - pow( v, 1.6 ) );
			float x = abs( vUV.x - 0.5 ) * 2.0 + ( n - 0.5 ) * 0.3 * v;
			float heat = ( 1.0 - x / max( w, 0.001 ) ) * ( 1.1 - 0.7 * v ) + ( n - 0.5 ) * 0.35;
			if( heat <= 0.0 ) discard;
			heat = clamp( heat, 0.0, 1.0 );
			// The inner cone: low and narrow, brightest.
			float inner = clamp( 1.0 - x / ( 0.45 * max( w, 0.001 ) ), 0.0, 1.0 ) * ( 1.0 - smoothstep( 0.12, 0.5, v ) );
			vec3 edge, mid, core, root;
			if( vHue < 0.5 ) { edge = vec3( 0.85, 0.26, 0.03 ); mid = vec3( 1.0, 0.56, 0.13 ); core = vec3( 1.0, 0.88, 0.58 ); root = vec3( 0.35, 0.45, 1.0 ); }
			else if( vHue < 1.5 ) { edge = vec3( 0.9, 0.5, 0.12 ); mid = vec3( 1.0, 0.84, 0.42 ); core = vec3( 1.0, 0.97, 0.86 ); root = vec3( 0.45, 0.6, 1.0 ); }
			else if( vHue < 2.5 ) { edge = vec3( 0.04, 0.1, 0.55 ); mid = vec3( 0.16, 0.4, 1.0 ); core = vec3( 0.7, 0.88, 1.0 ); root = vec3( 0.5, 0.95, 1.0 ); }
			else { edge = vec3( 0.03, 0.32, 0.07 ); mid = vec3( 0.22, 0.82, 0.28 ); core = vec3( 0.78, 1.0, 0.68 ); root = vec3( 0.6, 1.0, 0.85 ); }
			vec3 c = mix( edge, mid, smoothstep( 0.0, 0.45, heat ) );
			c = mix( c, core, smoothstep( 0.5, 0.95, heat ) );
			c = mix( c, root, inner * ( 1.0 - smoothstep( 0.0, 0.25, v ) ) * 0.6 );	// blue at the root, inside
			c += core * inner * 0.35;
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			gl_FragColor = vec4( c * 0.75 * smoothstep( 0.0, 0.35, heat ) * ( 1.0 - fog ), 1.0 );
		}
	`;

	class OilFlames {
		constructor(gl,world) {
			this.gl = gl;
			this.world = world;
			this.shaders = new ShaderSet().fetch( oilVertex, gl.VERTEX_SHADER ).fetch( oilFragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uTime', 'uFogColor', 'uFogRange' ] ) this[u] = gl.getUniformLocation( p, u );
			for( let a of [ 'aRoot', 'aAxis', 'aSide', 'aUV', 'aLook' ] ) {
				this[a] = gl.getAttribLocation( p, a );
				if( this[a] < 0 ) throw new Error( 'OilFlames: the shader has no attribute '+a );
			}
			this.buffer = gl.createBuffer();
			this.sources = null;	// the flood's sources the buffer was made from
			this.vertices = 0;
			this.flames = 0;
		}
		// Every flame of every block that has flames, from the flood's sources (each light-giving block).
		build() {
			let w = this.world, sources = w.light.sources, list = [];
			for( let i=0 ; i<sources.length ; ++i ) {
				let s = sources[i], block = BlockList[ w.cells[s.i] ];
				if( block.flames ) list.push( s, block );
			}
			let n = 0;
			for( let k=1 ; k<list.length ; k+=2 ) n += list[k].flames.length;
			let d = new Float32Array( n * OilQuads * 6 * OilFloats ), j = 0;
			for( let k=0 ; k<list.length ; k+=2 ) {
				let s = list[k], flames = list[k+1].flames;
				for( let f of flames ) {
					let hue = OilHues[f.hue];
					if( hue === undefined ) throw new Error( 'OilFlames: a flame of '+list[k+1].id+' has hue '+f.hue+', not one of '+Object.keys(OilHues).join(', ') );
					let [dx,dy,dz] = f.dir, len = Math.hypot( dx, dy, dz );
					if( !( len > 0 ) ) throw new Error( 'OilFlames: a flame of '+list[k+1].id+' burns no way (dir '+f.dir+')' );
					dx /= len; dy /= len; dz /= len;
					// Two sides square to the axis: across the axis from whichever world axis it's least along.
					let [ax,ay,az] = Math.abs(dz) < 0.9 ? [0,0,1] : [1,0,0];
					let e1x = dy*az - dz*ay, e1y = dz*ax - dx*az, e1z = dx*ay - dy*ax, l1 = Math.hypot( e1x, e1y, e1z );
					e1x /= l1; e1y /= l1; e1z /= l1;
					let e2x = dy*e1z - dz*e1y, e2y = dz*e1x - dx*e1z, e2z = dx*e1y - dy*e1x;
					let rx = s.x + f.at[0]/16, ry = s.y + f.at[1]/16, rz = s.z + f.at[2]/16;
					let seed = ( ( s.x*73 + s.y*151 + s.z*37 + f.at[0]*7 ) % 97 ) / 9.7;
					let still = f.still ? 1 : 0, half = f.wide * OilSideOver;
					for( let q=0 ; q<OilQuads ; ++q ) {
						let a = q*Math.PI/OilQuads, c = Math.cos(a)*half, sn = Math.sin(a)*half;
						let sx = e1x*c + e2x*sn, sy = e1y*c + e2y*sn, sz = e1z*c + e2z*sn;
						for( let [u,v] of [ [0,0], [1,0], [1,1], [0,0], [1,1], [0,1] ] ) {
							d[j++] = rx; d[j++] = ry; d[j++] = rz;
							d[j++] = dx*f.long; d[j++] = dy*f.long; d[j++] = dz*f.long;
							d[j++] = sx; d[j++] = sy; d[j++] = sz;
							d[j++] = u; d[j++] = v;
							d[j++] = hue; d[j++] = seed + q*1.7; d[j++] = still;
						}
					}
				}
			}
			let gl = this.gl;
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d, gl.STATIC_DRAW );
			this.vertices = j / OilFloats;
			this.flames = n;
			this.sources = sources;
		}
		draw(render,t) {
			if( this.sources !== this.world.light.sources ) this.build();
			if( !this.vertices ) return;
			let gl = this.gl;
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.uniform1f( this.uTime, t % 1000 );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			let at = 0;
			for( let [a,n] of [ [ this.aRoot, 3 ], [ this.aAxis, 3 ], [ this.aSide, 3 ], [ this.aUV, 2 ], [ this.aLook, 3 ] ] ) {
				gl.enableVertexAttribArray( a );
				gl.vertexAttribPointer( a, n, gl.FLOAT, false, OilFloats*4, at*4 );
				at += n;
			}
			gl.blendFunc( gl.ONE, gl.ONE );
			gl.depthMask( false );
			gl.disable( gl.CULL_FACE );
			gl.drawArrays( gl.TRIANGLES, 0, this.vertices );
			gl.enable( gl.CULL_FACE );
			gl.depthMask( true );
			gl.blendFunc( gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA );	// as the renderer's (js/render.js, draw)
			for( let a of [ this.aRoot, this.aAxis, this.aSide, this.aUV, this.aLook ] ) gl.disableVertexAttribArray( a );
		}
	}

	class FlameDraw {
		constructor(render,world,traps) {
			if( !render || !world || !traps ) throw new Error( 'FlameDraw: needs the renderer, the world and the traps' );
			this.world = world;
			this.traps = traps;
			let gl = this.gl = render.gl;
			this.shaders = new ShaderSet().fetch( vertex, gl.VERTEX_SHADER ).fetch( fragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uBase', 'uAxis', 'uHigh', 'uWide', 'uBall', 'uTime', 'uFogColor', 'uFogRange' ] ) this[u] = gl.getUniformLocation( p, u );
			this.aCorner = gl.getAttribLocation( p, 'aCorner' );
			// The crossed quads, two triangles each, about the axis at 0,0.
			let d = new Float32Array( Quads*6*Floats ), k = 0;
			for( let i=0 ; i<Quads ; ++i ) {
				let a = i*Math.PI/Quads, ax = Math.cos(a)*HalfWidth, ay = Math.sin(a)*HalfWidth;
				let put = (s,v) => { d[k++] = s*ax; d[k++] = s*ay; d[k++] = (s+1)/2; d[k++] = v; };
				put( -1, 0 ); put( 1, 0 ); put( 1, 1 );
				put( -1, 0 ); put( 1, 1 ); put( -1, 1 );
			}
			this.vertices = Quads*6;
			this.buffer = gl.createBuffer();
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d, gl.STATIC_DRAW );
			this.spears = new SpearDraw( gl );
			this.oil = world.oilFlames = new OilFlames( gl, world );	// the oil lights' flames (js/oilLights.js); a Test Box reads world.oilFlames
			render.drawGlows = (r) => { if( r.world === this.world ) this.draw( r ); };
		}

		draw(render) {
			let lit = this.traps.lit, balls = this.traps.balls, gl = this.gl, t = gameTime();
			this.spears.draw( render, this.world, this.traps.spears, t );	// solid, so first, writing depth
			this.oil.draw( render, t );
			let fire = this.traps.play.fire, ms = this.traps.monsters, aflame = ms ? ms.aflameNow( t ) : null;
			if( !fire ) throw new Error( 'FlameDraw: play has no fire (js/fire.js): new Fire( play ) makes it, before the flames are drawn' );
			if( !lit.length && !this.traps.flying && !fire.goutsLive && !( aflame && aflame.length ) ) return;	// nothing burning, nothing in flight
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.uniform1f( this.uTime, t % 1000 );	// kept small, so the shader's floats stay fine
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.enableVertexAttribArray( this.aCorner );
			gl.vertexAttribPointer( this.aCorner, 4, gl.FLOAT, false, Floats*4, 0 );
			gl.blendFunc( gl.ONE, gl.ONE );		// added: light, not paint
			gl.depthMask( false );
			gl.disable( gl.CULL_FACE );			// seen from either side
			// Each burning plate's flame, rising from its nozzle; flared, twice as wide (js/traps.js, Flare).
			gl.uniform1f( this.uBall, 0 );
			gl.uniform3f( this.uAxis, 0, 0, 1 );
			for( let i=0 ; i<lit.length ; ++i ) {
				let plate = lit[i];
				gl.uniform1f( this.uWide, this.traps.flaring( plate, t ) ? this.traps.flareWide : 1 );
				let rise = Math.min( 1, ( t - plate.litAt ) / RiseTime );
				let top = plate.down ? plate.z + 1 - 2/16 : plate.z + 1;	// the plate's top, down an eighth while weighed
				gl.uniform3f( this.uBase, plate.x + 0.5, plate.y + 0.5, top );
				gl.uniform1f( this.uHigh, plate.high * rise );
				gl.drawArrays( gl.TRIANGLES, 0, this.vertices );
			}
			// Each monster burning (js/monsters.js, Conditions aflame): a flame from its feet a little over its head, as wide as it.
			if( aflame ) for( let i=0 ; i<aflame.length ; ++i ) {
				let b = aflame[i].body;
				gl.uniform3f( this.uBase, b.pos.x, b.pos.y, b.pos.z + 0.05 );
				gl.uniform1f( this.uHigh, b.getHeadHeight() + AflameOver );
				gl.uniform1f( this.uWide, b.halfWidth() * AflameWide / HalfWidth );
				gl.drawArrays( gl.TRIANGLES, 0, this.vertices );
			}
			// Each gout out of an open fire (js/fire.js, gout): along its way, shooting out in Gout.rise s,
			// narrowing away over its last part.
			let G = fire.gout_;
			if( fire.goutsLive ) for( let g of fire.gouts ) {
				if( !g.live || g.world !== this.world ) continue;
				let age = t - g.t0;
				if( age >= G.seconds ) continue;
				let fade = Math.min( 1, ( G.seconds - age ) / ( G.seconds * GoutFade ) );
				gl.uniform3f( this.uAxis, g.dx, g.dy, g.dz );
				gl.uniform3f( this.uBase, g.x, g.y, g.z );
				gl.uniform1f( this.uHigh, g.long * Math.min( 1, age / G.rise ) );
				gl.uniform1f( this.uWide, G.wide * fade );
				gl.drawArrays( gl.TRIANGLES, 0, this.vertices );
			}
			gl.uniform3f( this.uAxis, 0, 0, 1 );
			// Each fireball in flight: the same quads, a ball's height and width, round (uBall).
			gl.uniform1f( this.uBall, 1 );
			for( let i=0 ; i<balls.length ; ++i ) {
				let b = balls[i];
				if( !b.live ) continue;
				let size = b.radius * BallDrawn;
				gl.uniform3f( this.uBase, b.x, b.y, b.z - size );
				gl.uniform1f( this.uHigh, size*2 );
				gl.uniform1f( this.uWide, size*2 / ( HalfWidth*2 ) );
				gl.drawArrays( gl.TRIANGLES, 0, this.vertices );
			}
			gl.enable( gl.CULL_FACE );
			gl.depthMask( true );
			gl.blendFunc( gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA );	// as the renderer's (js/render.js, draw)
			gl.disableVertexAttribArray( this.aCorner );
		}
	}

	return {
		FlameDraw: FlameDraw,
		OilFlames: OilFlames,
	};
});
