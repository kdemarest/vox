Module.add('bees',function() {

	// The bees (Ken, 6 Dec 2026: "dark adapted, blue striped bees will exist", their wax the candles';
	// 7 Dec: "make the bees"): round every block near the eye whose type has bees (a hive's: js/oilLights.js,
	// HiveKinds, KeptHive), its n bees fly, each on a path of its own round the hive's middle, out as far
	// as its reach and back, weaving and bobbing, now and then landing a moment at the comb. Each is a
	// point drawn as a bee: a dark body, two blue stripes, its wings a pale blur that flickers. They're
	// dark-adapted, so they need no light to fly; their stripes glow of themselves (Ken, 7 Dec 2026: "self
	// illuminating but not light casting"), the same bright in the dark as in the light, lighting
	// nothing round them, so one sees a swarm before one is in it. Drawn, not built: no blocks, no bodies, no chunk rebuilds; their
	// places are worked out each frame from the time, the same for everyone.
	//
	//   new Bees( render, world )	draws them each frame (Renderer.drawBees), in that world only

	let Reach = 16;				// blocks from the eye a hive's bees show
	let Size = 0.32;			// a bee's drawn width, in blocks (a point sprite, its wings in it): its body about 19 cm long and 11 thick, a softball (Ken, 7 Dec 2026: "baseball or softball sized")
	let BeeLight = [ 0, 0, 0 ];	// a bee's light (World.cellLight)
	let Floats = 7;				// x, y, z, light r, g, b, wing phase

	let vertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform float uScale;
		attribute vec3 aPos;
		attribute vec3 aLight;
		attribute float aWing;
		varying vec3 vLight;
		varying float vDist;
		varying float vWing;
		void main() {
			vec4 viewPos = uViewMatrix * vec4( aPos, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vDist = length( viewPos.xyz );
			gl_PointSize = max( 2.0, uScale / max( vDist, 0.1 ) );
			vLight = aLight;
			vWing = aWing;
		}
	`;
	let fragment = `
		precision highp float;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform vec4 uBright;
		varying vec3 vLight;
		varying float vDist;
		varying float vWing;
		BRIGHTEN
		void main() {
			vec2 p = gl_PointCoord - 0.5;			// x across, y down the screen
			vec3 lit = brighten( vLight, uBright );
			// Its body: an oval along x, the lower middle of the sprite.
			vec2 q = vec2( p.x / 0.3, ( p.y - 0.06 ) / 0.17 );
			float body = dot( q, q );
			// Its wings: two pale ovals over its back, beating (their size flickers with the phase).
			float beat = 0.55 + 0.45 * abs( sin( vWing ) );
			vec2 w1 = vec2( ( p.x + 0.1 ) / 0.17, ( p.y + 0.12 ) / ( 0.2 * beat ) );
			vec2 w2 = vec2( ( p.x - 0.1 ) / 0.17, ( p.y + 0.12 ) / ( 0.2 * beat ) );
			float wing = min( dot( w1, w1 ), dot( w2, w2 ) );
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			if( body < 1.0 ) {
				// Dark brown-black, two blue stripes across it, its head end darkest.
				float s = fract( ( p.x + 0.3 ) / 0.6 * 3.0 );
				bool stripe = p.x > -0.18 && p.x < 0.22 && s > 0.45 && s < 0.85;
				vec3 c = stripe ? vec3( 0.3, 0.62, 1.0 ) : vec3( 0.08, 0.06, 0.05 ) * lit;	// its stripes their own light, as they are whatever the light
				gl_FragColor = vec4( mix( c, uFogColor, fog ), 1.0 );
				return;
			}
			if( wing < 1.0 ) {
				vec3 c = vec3( 0.75, 0.82, 0.9 ) * lit;
				gl_FragColor = vec4( mix( c, uFogColor, fog ), 0.35 * ( 1.0 - wing ) * ( 1.0 - fog ) );
				return;
			}
			discard;
		}
	`.replace( 'BRIGHTEN', BrightenSource );

	// A number 0..1 from four integers, the same each time.
	let hash = (a,b,c,d) => {
		let h = Math.imul( a|0, 374761393 ) ^ Math.imul( b|0, 668265263 ) ^ Math.imul( c|0, 1274126177 ) ^ Math.imul( d|0, 2246822519 );
		h = Math.imul( h ^ (h >>> 15), 2246822507 );
		h = Math.imul( h ^ (h >>> 13), 3266489909 );
		return ( (h ^ (h >>> 16)) >>> 0 ) / 4294967296;
	};

	class Bees {
		constructor(render,world) {
			if( !render || !world ) throw new Error( 'Bees: needs the renderer and the world' );
			this.render = render;
			this.world = world;
			let gl = this.gl = render.gl;
			this.shaders = new ShaderSet().fetch( vertex, gl.VERTEX_SHADER ).fetch( fragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uScale', 'uFogColor', 'uFogRange', 'uBright' ] ) this[u] = gl.getUniformLocation( p, u );
			for( let a of [ 'aPos', 'aLight', 'aWing' ] ) {
				this[a] = gl.getAttribLocation( p, a );
				if( this[a] < 0 ) throw new Error( 'Bees: the shader has no attribute '+a );
			}
			this.buffer = gl.createBuffer();
			this.data = new Float32Array( 256*Floats );
			this.hives = [];		// each hive near the eye: { x, y, z, i (its cell), bees: its block's bees }
			this.near = null;		// the eye's block and the world's blocksSet when hives was gathered
			this.drawn = 0;			// bees drawn last frame (a Test Box reads it)
			world.bees = this;		// a Test Box reads world.bees
			render.drawBees = (r) => { if( r.world === this.world ) this.draw( r ); };
		}

		// The hives within Reach of the eye, gathered again when the eye moves a block or a block is set.
		gather(eye) {
			let w = this.world, ex = Math.floor(eye[0]), ey = Math.floor(eye[1]), ez = Math.floor(eye[2]);
			let key = ex+','+ey+','+ez+','+w.blocksSet;
			if( this.near === key ) return;
			this.near = key;
			let out = this.hives;
			out.length = 0;
			for( let x=Math.max(0,ex-Reach) ; x<=Math.min(w.sx-1,ex+Reach) ; ++x ) for( let y=Math.max(0,ey-Reach) ; y<=Math.min(w.sy-1,ey+Reach) ; ++y ) {
				let i0 = w.index( x, y, 0 );
				for( let z=Math.max(0,ez-Reach) ; z<=Math.min(w.sz-1,ez+Reach) ; ++z ) {
					let block = BlockList[ w.cells[i0+z] ];
					if( !block.bees ) continue;
					let b = block.bees;
					if( !( b.n > 0 ) || !Array.isArray( b.at ) || !( b.reach > 0 ) ) throw new Error( 'Bees: '+block.id+'\'s bees are '+JSON.stringify( b )+', not { n, at: [x,y,z] in 16ths, reach }' );
					out.push( { x: x, y: y, z: z, i: i0+z, bees: b } );
				}
			}
		}

		// Bee k of the hive at x,y,z, at time t: its place, by its own speeds and phases. Most of the
		// time it flies a loop round the middle, out to a part of the reach that breathes in and out;
		// a bee in five, a while in each turn, rests at the comb, crawling a little. A wall's hive's bees
		// (bees.out) keep to the room's side of its middle: a place behind it is turned out across it.
		place(h,k,t,out) {
			this.fly( h, k, t, out );
			let o = h.bees.out;
			if( !o ) return;
			let cx = h.x + h.bees.at[0]/16, cy = h.y + h.bees.at[1]/16, dot = ( out[0]-cx )*o[0] + ( out[1]-cy )*o[1];
			if( dot < 0 ) { out[0] -= 2*dot*o[0]; out[1] -= 2*dot*o[1]; }
		}
		fly(h,k,t,out) {
			let b = h.bees, cx = h.x + b.at[0]/16, cy = h.y + b.at[1]/16, cz = h.z + b.at[2]/16;
			let r1 = hash( h.x, h.y, h.z*31+k, 1 ), r2 = hash( h.x, h.y, h.z*31+k, 2 ), r3 = hash( h.x, h.y, h.z*31+k, 3 ), r4 = hash( h.x, h.y, h.z*31+k, 4 );
			// A hive's door (a hole in the rock: bees.door): each bee out of it and away, as far as the reach
			// at most, wandering, and back in, over and over, each on its own time; at the hole it's inside.
			if( b.door ) {
				let o = b.out, u = t*( 0.12 + 0.1*r1 ) + r2, f = u - Math.floor(u), d = b.reach * ( 0.5 + 0.5*r3 ) * Math.pow( Math.sin( Math.PI*f ), 0.8 );
				let side = Math.sin( 6.283*f*( 1 + r4 ) + 6.283*r1 ) * 0.5 * d, up = Math.sin( 6.283*f*( 1.5 + r3 ) + 3*r2 ) * 0.35 * d;
				out[0] = cx + o[0]*d - o[1]*side; out[1] = cy + o[1]*d + o[0]*side; out[2] = cz + up;
				return;
			}
			let spin = ( 0.7 + 1.1*r1 ) * ( r2 < 0.5 ? -1 : 1 ), a = t*spin + 6.283*r3;
			let cycle = t*( 0.08 + 0.06*r4 ) + r1, rest = k % 5 == 0 && ( cycle - Math.floor(cycle) ) < 0.35;
			if( rest ) {
				let c = 0.25 + 0.1*Math.sin( t*0.7 + 9*r2 );
				out[0] = cx + Math.cos( 6.283*r3 )*c; out[1] = cy + Math.sin( 6.283*r3 )*c; out[2] = cz + 0.15*Math.sin( t*0.5 + r4*7 );
				return;
			}
			// Out and back: its distance breathes slowly, weaves quickly, and swings wider on one side of its loop
			// than the other (its own lean), so no two loops are the same circle; never past the reach.
			let far = b.reach * ( 0.3 + 0.5 * ( 0.5 + 0.5*Math.sin( t*( 0.25 + 0.3*r2 ) + 6.283*r4 ) ) + 0.12*Math.cos( a - 6.283*r1 ) );
			let wob = 0.08*b.reach*Math.sin( t*( 3.1 + 2*r3 ) + 5*r1 );
			out[0] = cx + Math.cos(a)*( far + wob );
			out[1] = cy + Math.sin(a)*( far + wob );
			out[2] = cz + 0.45*b.reach*Math.sin( t*( 0.9 + 0.8*r4 ) + 6.283*r2 )*0.6 + 0.08*Math.sin( t*13 + k );
		}

		draw(render) {
			let w = this.world;
			this.gather( render.camPos );
			let hives = this.hives;
			this.drawn = 0;
			if( !hives.length ) return;
			let gl = this.gl, t = gameTime() % 10000;
			let n = 0;
			for( let h of hives ) n += h.bees.n;
			if( this.data.length < n*Floats ) this.data = new Float32Array( n*Floats*2 );
			let d = this.data, k = 0, at = [ 0, 0, 0 ];
			for( let h of hives ) {
				for( let j=0 ; j<h.bees.n ; ++j ) {
					this.place( h, j, t, at );
					let bx = Math.floor( at[0] ), by = Math.floor( at[1] ), bz = Math.floor( at[2] );
					let lit = w.inside( bx, by, bz ) ? w.index( bx, by, bz ) : h.i;	// the light where it is: the flood's and the lantern's
					d[k++] = at[0]; d[k++] = at[1]; d[k++] = at[2];
					let c = w.cellLight( lit, BeeLight );
					d[k++] = c[0]; d[k++] = c[1]; d[k++] = c[2];
					d[k++] = t*70 + j*1.3;
				}
			}
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			gl.uniform1f( this.uScale, Size * gl.drawingBufferHeight / ( 2*Math.tan( render.fov*Math.PI/360 ) ) );	// gl_PointSize is in the drawing buffer's pixels (the canvas is sized to the page, so today the same as viewportHeight)
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			setBright( gl, this.uBright, render );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d.subarray(0,k), gl.DYNAMIC_DRAW );
			let off = 0;
			for( let [a,size] of [ [ this.aPos, 3 ], [ this.aLight, 3 ], [ this.aWing, 1 ] ] ) {
				gl.enableVertexAttribArray( a );
				gl.vertexAttribPointer( a, size, gl.FLOAT, false, Floats*4, off*4 );
				off += size;
			}
			gl.drawArrays( gl.POINTS, 0, k/Floats );
			for( let a of [ this.aPos, this.aLight, this.aWing ] ) gl.disableVertexAttribArray( a );
			this.drawn = k/Floats;
		}
	}

	return {
		Bees: Bees,
	};
});
