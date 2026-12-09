Module.add('specks',function() {

	// Specks drifting in the river (Ken, 1 Dec 2026, d3: "I want those specks to be contiguous,
	// flowing from one river block to the next in the direction of flow ... a uniform number of
	// them, maybe using the 'endless field' technique"). Every flowing water block near the eye
	// (World.flow; js/river.js) holds Lanes specks. Each lane runs along its block's main axis
	// (its current's larger part, or down for a fall) at a place across the block that depends only
	// on the block's place across that axis, so the same lane carries on through the next block
	// along; each speck's place along it is a phase that moves with the current and wraps at the
	// block's edge, the same phase in every block of a lane: an endless field, one speck a block a
	// lane, so as one leaves a block the next one enters it, and the count never changes.
	//
	//   new Specks( render, world )	draws them each frame (Renderer.drawSpecks), in the game's
	//									world only (not the overview's cut-away one)

	let SpeckLight = [ 0, 0, 0 ];	// a block's specks' light (World.cellLight)
	let Lanes = 3;			// specks a block
	let Reach = 12;			// blocks from the eye a block's specks show
	let Size = 0.07;		// a speck's width, in blocks
	let Color = [ 0.85, 0.92, 1.0 ];
	let CurrentStep = 0.15, FallStep = 0.1;	// blocks a second a unit of strength (js/body.js, Physics)

	let vertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform float uScale;
		attribute vec3 aPos;
		attribute vec3 aLight;
		varying vec3 vLight;
		varying float vDist;
		void main() {
			vec4 viewPos = uViewMatrix * vec4( aPos, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vDist = length( viewPos.xyz );
			gl_PointSize = max( 1.5, uScale / max( vDist, 0.1 ) );
			vLight = aLight;
		}
	`;
	let fragment = `
		precision highp float;
		uniform vec3 uColor;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform vec4 uBright;
		varying vec3 vLight;
		varying float vDist;
		BRIGHTEN
		void main() {
			vec2 p = gl_PointCoord - 0.5;
			float r = dot( p, p );
			if( r > 0.25 ) discard;
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			vec3 c = uColor * brighten( vLight, uBright );
			gl_FragColor = vec4( mix( c, uFogColor, fog ), 0.8 * ( 1.0 - r*3.0 ) );
		}
	`.replace( 'BRIGHTEN', BrightenSource );
	let Floats = 6;	// x, y, z, and the light's r, g, b

	// A number 0..1 from four integers, the same each time.
	let hash = (a,b,c,d) => {
		let h = Math.imul( a|0, 374761393 ) ^ Math.imul( b|0, 668265263 ) ^ Math.imul( c|0, 1274126177 ) ^ Math.imul( d|0, 2246822519 );
		h = Math.imul( h ^ (h >>> 15), 2246822507 );
		h = Math.imul( h ^ (h >>> 13), 3266489909 );
		return ( (h ^ (h >>> 16)) >>> 0 ) / 4294967296;
	};

	class Specks {
		constructor(render,world) {
			this.render = render;
			this.world = world;
			let gl = this.gl = render.gl;
			this.shaders = new ShaderSet().fetch( vertex, gl.VERTEX_SHADER ).fetch( fragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uScale', 'uColor', 'uFogColor', 'uFogRange', 'uBright' ] ) this[u] = gl.getUniformLocation( p, u );
			this.aPos = gl.getAttribLocation( p, 'aPos' );
			this.aLight = gl.getAttribLocation( p, 'aLight' );
			this.buffer = gl.createBuffer();
			this.data = new Float32Array( 1024*Floats );
			this.blocks = [];		// each flowing block near the eye: { x, y, z, axis, sign, speed, a, b }
			this.near = null;		// the eye's block when blocks was gathered
			render.drawSpecks = (r) => { if( r.world === this.world ) this.draw( r ); };
		}

		// The flowing blocks within Reach of the eye, gathered again when the eye moves a block.
		gather(eye) {
			let w = this.world, ex = Math.floor(eye[0]), ey = Math.floor(eye[1]), ez = Math.floor(eye[2]);
			let key = ex+','+ey+','+ez;
			if( this.near === key ) return;
			this.near = key;
			let out = this.blocks;
			out.length = 0;
			let flow = w.flow;
			for( let x=Math.max(0,ex-Reach) ; x<=Math.min(w.sx-1,ex+Reach) ; ++x ) for( let y=Math.max(0,ey-Reach) ; y<=Math.min(w.sy-1,ey+Reach) ; ++y ) {
				let i0 = w.index( x, y, 0 );
				for( let z=Math.max(0,ez-Reach) ; z<=Math.min(w.sz-1,ez+Reach) ; ++z ) {
					let f = flow[ i0+z ];
					if( !f ) continue;
					let b = { x: x, y: y, z: z, light: i0+z };
					if( f & 128 ) { b.axis = 2; b.sign = -1; b.speed = (f & 127) * FallStep; b.a = x; b.b = y; }
					else {
						let way = (f & 15) * Math.PI / 8, cx = Math.cos(way), cy = Math.sin(way), s = ((f >> 4) & 7) * CurrentStep;
						if( Math.abs(cx) >= Math.abs(cy) ) { b.axis = 0; b.sign = Math.sign(cx); b.speed = s*Math.abs(cx); b.a = y; b.b = z; }
						else { b.axis = 1; b.sign = Math.sign(cy); b.speed = s*Math.abs(cy); b.a = x; b.b = z; }
					}
					out.push( b );
				}
			}
		}

		draw(render) {
			let w = this.world;
			if( !w.flow ) return;
			this.gather( render.camPos );
			let blocks = this.blocks;
			if( !blocks.length ) return;
			let gl = this.gl, t = gameTime();
			let need = blocks.length*Lanes*Floats;
			if( this.data.length < need ) this.data = new Float32Array( need*2 );
			let d = this.data, k = 0;
			for( let b of blocks ) {
				let [lr,lg,lb] = w.cellLight( b.light, SpeckLight );	// the flood's and the lantern's
				for( let i=0 ; i<Lanes ; ++i ) {
					// Across: by the lane and the block's place across its axis only. Along: a phase
					// moving with the current, the same in every block of the lane.
					let u = 0.15 + 0.7*hash( b.a, b.b, i, 1 ), v = 0.1 + 0.65*hash( b.a, b.b, i, 2 );
					let along = hash( b.a, b.b, i, 3 ) + b.sign*b.speed*t;
					along -= Math.floor( along );
					if( b.axis == 0 ) { d[k++] = b.x+along; d[k++] = b.y+u; d[k++] = b.z+v; }
					else if( b.axis == 1 ) { d[k++] = b.x+u; d[k++] = b.y+along; d[k++] = b.z+v; }
					else { d[k++] = b.x+u; d[k++] = b.y+v; d[k++] = b.z+along; }
					d[k++] = lr; d[k++] = lg; d[k++] = lb;
				}
			}
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			gl.uniform1f( this.uScale, Size * gl.drawingBufferHeight / ( 2*Math.tan( render.fov*Math.PI/360 ) ) );	// gl_PointSize is in the drawing buffer's pixels (the canvas is sized to the page, so today the same as viewportHeight)
			gl.uniform3fv( this.uColor, Color );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			setBright( gl, this.uBright, render );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d.subarray(0,k), gl.DYNAMIC_DRAW );
			gl.enableVertexAttribArray( this.aPos );
			gl.enableVertexAttribArray( this.aLight );
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, Floats*4, 0 );
			gl.vertexAttribPointer( this.aLight, 3, gl.FLOAT, false, Floats*4, 3*4 );
			gl.drawArrays( gl.POINTS, 0, k/Floats );
			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aLight );
		}
	}

	return {
		Specks: Specks,
	};
});
