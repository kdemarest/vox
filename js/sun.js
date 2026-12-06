Module.add('sun',function() {

	// The town's magic sun (Ken, 3 Dec 2026, t37: "the antique flogue design calls for a sort of
	// magic sun thing, and most towns have one. For a little town they just hoist it to the ceiling
	// each dawn. To make night they hoist it down again and cover it - 6 hours of night per 24 hours
	// ... It just rises and descends on its own"). A bright glowing orb over the town's middle (the
	// main plaza's: js/town.js, sunSite), on the game's clock (js/clock.js), by its town's schedule
	// (Ken, 3 Dec 2026, s2: "8 hours of night, because night is often inconvenient for the player.
	// This is a town council decision, and can be changed per town"): each town keeps its own
	// (Town.council.sunHours, { rise, up, lower, down }, game hours), which its council starts from
	// CouncilSunHours, and may change; the sun reads it each frame. By default:
	//
	//   06:00 dawn (rise): uncovered on the ground (CoverHours to take the cover off), hoisted up
	//   07:00 (up) at the cavern's ceiling, its middle SunRadius+0.5 under the rock there; all day
	//   21:00 dusk (lower): lowered, an hour, covered as it lands
	//   22:00 (down) to 06:00 night, 8 hours: on the ground, covered, its light gone: the braziers
	//         and torches alone
	//
	// The hoist is eased (slow off the ground and into the top), so dawn at 06:30 has it half way.
	//
	// Its light is a moving point light, not the flood's (js/voxelLight.js): every block face in the
	// world adds it in the block shader (js/render.js, SunLightSource), by its distance from the
	// sun's middle (falling to half at SunReach blocks) and which way it faces (Lambert's cosine over
	// SunWrap from all round: a cavern's walls throw the light about). So a frame costs four floats
	// of uniform and nothing is relit or rebuilt as it moves; the flood's own light (the braziers'
	// and torches') adds to it as ever. It casts no shadows: the town has no buildings yet, only
	// footprints a block high. Its strength scales with its height (SunLow on the ground, all at the
	// top), so the town brightens as it rises; covered, none. MagicSun.lightAt is the same sum in JS,
	// for the checks (js/boxes.js, sun; tools/town.js).
	//
	// It lights what isn't a block too (Ken, 3 Dec 2026, s3): the bone-meal dust in its own shader
	// (js/floorPaint.js: SunLightSource, by the face it lies on), and the things lying about and the
	// monsters, whose light is worked out for each as it is drawn (js/play.js, ThingDraw;
	// js/monsters.js, MonsterDraw), from sunOn: the sun's light on a thing at a place, as on a face
	// turned to it (a thing or a monster is seen from all round; its stand-in boxes' shades do the
	// rest). A sqrt for each, nothing allocated.
	//
	//   new MagicSun( render, world, play, { x, y, low, high, hours, model, since, home, place } )
	//		world blocks: its middle's column, its middle's z on the ground (low) and hoisted (high);
	//		hours, its town's schedule (the town's own object, so a change to it holds from the next
	//		frame); model, which sun (SunModels); the rest, a sun put down (the constructor's own
	//		comment). sun.remove(play) takes it down (picked up). play.frame moves it
	//		each frame (after the clock); render.sun is it, for the light; render.drawSun draws it (SunDraw).
	//
	// It is a thing one can take (Ken, 3 Dec 2026: "the 'sun' our town has should be an item. when
	// tapped you can pick it up. when you drop it, it becomes what one currently sees, and rises and
	// falls automatically"): tapped within reach, or from under its hoist whatever its height, it
	// goes into the hand by its model's name (SunModels), covered and dark while carried; dropped
	// under a ceiling high enough to hoist it, it hangs there (js/play.js, takeSun, hang), keeping
	// that town's council's hours (a dungeon's, a new council's), hoisted from the ground if it's day.
	//
	// Drawn as a camera-facing disc (SunDraw): white-hot to gold, shimmering, a halo round it; covered,
	// a dark cloth with a thin glow leaking at its hem. Made once, a draw of one quad; nothing is
	// allocated in a frame.

	// What a town's council sets unless it decides otherwise (s2): night 22:00 to 06:00, 8 hours in 24,
	// the hours most folk sleep, so the town is lit from dawn to bedtime; a new game starts at 08:00,
	// the sun up. Game hours (js/clock.js). Each town copies it (js/town.js, council).
	let CouncilSunHours = { rise: 6, up: 7, lower: 21, down: 22 };
	let CoverHours = 0.1;	// the cover taken off as the hoist begins, put on as it lands (6 game minutes)
	let SunRadius = 1;		// blocks: the orb is 2 across
	let SunReach = 40;		// blocks from its middle at which its light has fallen to half (1/(1+(d/SunReach)²))
	let SunWrap = 0.35;		// light a face turned away from it still gets: the cavern throws it about
	let SunLow = 0.3;		// its light on the ground, uncovered, against at the top
	let SunColor = [ 1.0, 0.93, 0.78 ];	// a warm white
	let Halo = 2.4;			// the drawn quad's half-width, in the orb's radii: the halo round it

	// The models of sun, by brightness (Ken, 3 Dec 2026: "the brightness of the current one is
	// probably 80% of max, but for a little town they probably only got a 30% model"): power, of the
	// most a sun can give. A sun is a thing one carries by its model's name (js/play.js, Things); its
	// light's strength at the top is its power over SunMostIs, so the town sun gives the light the
	// first sun gave (strength 1), the little sun 0.375 of it. Which town gets which: js/town.js,
	// sunSite. The great sun no town has yet: it is the scale's top, for a city one day.
	let SunMostIs = 0.8;	// the power whose light is strength 1: the town sun's, the first sun's
	let SunModels = {
		'little sun':	{ power: 0.3, says: 'a little town\'s sun, 30% of the most a sun gives' },
		'town sun':		{ power: 0.8, says: 'a town\'s sun, 80% of the most a sun gives' },
		'great sun':	{ power: 1.0, says: 'the brightest sun there is' },
	};
	// Its light's strength at the top, of model name (SunModels), or a loud error naming it.
	let sunScale = (name) => {
		let m = SunModels[name];
		if( !m ) throw new Error( 'MagicSun: no model of sun "'+name+'" (SunModels, js/sun.js: '+Object.keys(SunModels).join(', ')+')' );
		return m.power / SunMostIs;
	};
	let ease = (u) => u*u*( 3 - 2*u );	// the hoist: slow off the ground and into the top

	// A schedule h ({ rise, up, lower, down }, game hours) a sun can keep, or a loud error naming who
	// set it: within one day, each after the last, the hoist longer than the cover's taking off.
	let checkSunHours = (h,who) => {
		if( !h ) throw new Error( 'MagicSun: '+who+' has no schedule for its sun ({ rise, up, lower, down }; a town\'s council.sunHours, js/town.js)' );
		for( let k of [ 'rise', 'up', 'lower', 'down' ] ) if( typeof h[k] != 'number' || !isFinite( h[k] ) ) throw new Error( 'MagicSun: '+who+'\'s schedule for its sun needs '+k+' (a game hour), not '+h[k] );
		if( !( 0 <= h.rise && h.rise + CoverHours < h.up && h.up <= h.lower && h.lower + CoverHours < h.down && h.down <= 24 ) ) throw new Error( 'MagicSun: '+who+'\'s schedule for its sun ('+h.rise+', '+h.up+', '+h.lower+', '+h.down+') must run rise < up <= lower < down within the day, each hoist over '+CoverHours+' hours' );
		return h;
	};
	// Its height (0 on the ground, 1 at the top), how uncovered it is (0..1) and its light's strength
	// (0..1) at hour hours (0 to under 24), by schedule h (checkSunHours), into out.
	let sunState = (hours,h,out) => {
		let up = hours < h.rise ? 0 : hours < h.up ? ( hours-h.rise )/( h.up-h.rise ) : hours < h.lower ? 1 : hours < h.down ? 1 - ( hours-h.lower )/( h.down-h.lower ) : 0;
		out.height = ease( up );
		out.open = hours < h.rise || hours >= h.down ? 0 : Math.min( 1, ( hours-h.rise )/CoverHours, ( h.down-hours )/CoverHours );
		out.strength = out.open * ( SunLow + ( 1-SunLow )*out.height );
		return out;
	};
	// The light sun s ({ x, y, z, strength }) adds to a face at x,y,z facing nx,ny,nz (a unit
	// vector): as the block shader's sunLight (SunLightSource), before the colour.
	let sunLightAt = (s,x,y,z,nx,ny,nz) => {
		if( !s.strength ) return 0;
		let dx = s.x-x, dy = s.y-y, dz = s.z-z, d = Math.sqrt( dx*dx + dy*dy + dz*dz );
		let facing = d > 1e-6 ? SunWrap + ( 1-SunWrap )*Math.max( 0, ( nx*dx + ny*dy + nz*dz )/d ) : 1;
		return s.strength * facing / ( 1 + d*d/( SunReach*SunReach ) );
	};
	// The light sun s adds to a thing or a monster at x,y,z: as on a face turned to it (sunLightAt's
	// facing 1), seen from all round. One channel: times SunColor for each.
	let sunTowardAt = (s,x,y,z) => {
		if( !s.strength ) return 0;
		let dx = s.x-x, dy = s.y-y, dz = s.z-z;
		return s.strength / ( 1 + ( dx*dx + dy*dy + dz*dz )/( SunReach*SunReach ) );
	};
	// The sun lighting world (render.sun, if it's that world's), or null: a dungeon, the overview's world.
	let sunOf = (render,world) => render.sun && render.sun.world === world ? render.sun : null;
	// The block shader's part (js/render.js puts it before its main; js/floorPaint.js too): uSun is
	// the sun's middle and its strength, 0 in every dungeon (and the overview's world), which costs a
	// branch. setSunUniform sets it for what's drawn in world.
	let SunLightSource = `
		uniform vec4 uSun;
		vec3 sunLight( vec3 p, vec3 n ) {
			if( uSun.w <= 0.0 ) return vec3( 0.0 );
			vec3 d = uSun.xyz - p;
			float dist = max( length( d ), 1e-3 );
			float facing = ${SunWrap.toFixed(3)} + ${(1-SunWrap).toFixed(3)} * max( dot( n, d / dist ), 0.0 );
			return vec3( ${SunColor.map( c => c.toFixed(3) ).join(', ')} ) * ( uSun.w * facing / ( 1.0 + dist*dist / ${(SunReach*SunReach).toFixed(1)} ) );
		}
	`;

	let setSunUniform = (gl,loc,render,world) => {
		let sun = sunOf( render, world );
		if( sun ) gl.uniform4f( loc, sun.x, sun.y, sun.z, sun.strength );
		else gl.uniform4f( loc, 0, 0, 0, 0 );		// none: a dungeon, or the overview's world
	};

	let vertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform vec3 uCenter;	// the orb's middle
		uniform float uSize;	// the quad's half-width, blocks
		attribute vec2 aCorner;	// -1..1 each way
		varying vec2 vUV;
		varying float vDist;
		void main() {
			vec4 v = uViewMatrix * vec4( uCenter, 1.0 );
			v.xy += aCorner * uSize;	// facing the eye
			gl_Position = uProjMatrix * v;
			vDist = length( v.xyz );
			vUV = aCorner;
		}
	`;
	let fragment = `
		precision highp float;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform float uOpen;	// 0 covered, 1 uncovered
		uniform float uPower;	// its model's light at the top (sunScale): the little sun's 0.375, the town sun's 1
		uniform float uTime;
		uniform vec3 uLight;	// the flood's light where it is: what lights the cloth
		varying vec2 vUV;
		varying float vDist;
		void main() {
			vec2 q = vUV * ${Halo.toFixed(2)};	// in the orb's radii: its rim at 1
			float r = length( q );
			// The orb: white-hot at its core to gold at its rim, shimmering slowly.
			// A dimmer model's core is smaller and its orb a little duller.
			float k = clamp( uPower, 0.0, 1.25 );
			vec3 orb = mix( vec3( 1.0, 0.99, 0.92 ), vec3( 1.0, 0.74, 0.3 ), smoothstep( 0.1, 0.4 + 0.6 * min( k, 1.0 ), r ) ) * ( 0.93 + 0.07 * sin( uTime * 1.7 - r * 5.0 ) ) * ( 0.8 + 0.2 * min( k, 1.0 ) );
			// The cover: dark cloth, lit by what's round it, a glow leaking at its hem.
			vec3 cloth = vec3( 0.2, 0.14, 0.09 ) * ( 0.25 + uLight ) + vec3( 1.0, 0.55, 0.2 ) * 0.5 * smoothstep( 0.75, 0.98, -q.y );
			float body = 1.0 - smoothstep( 0.96, 1.04, r );	// the disc, its rim soft
			float halo = uOpen * 0.6 * k * pow( clamp( 1.0 - ( r - 1.0 ) / ${(Halo-1).toFixed(2)}, 0.0, 1.0 ), 2.5 ) * ( 1.0 - body );
			vec3 c = mix( cloth, orb, uOpen ) * body + vec3( 1.0, 0.85, 0.55 ) * ( 1.0 - body );
			float a = body + halo;
			if( a <= 0.003 ) discard;
			// A light seen through the fog: uncovered, it fades only half as much as a block; covered, as one.
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 ) * ( 1.0 - 0.5 * uOpen );
			gl_FragColor = vec4( mix( c, uFogColor, fog ), a * ( 1.0 - fog * uOpen ) );
		}
	`;

	class SunDraw {
		constructor(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( vertex, gl.VERTEX_SHADER ).fetch( fragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uCenter', 'uSize', 'uOpen', 'uPower', 'uTime', 'uLight', 'uFogColor', 'uFogRange' ] ) this[u] = gl.getUniformLocation( p, u );
			this.aCorner = gl.getAttribLocation( p, 'aCorner' );
			this.buffer = gl.createBuffer();
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( [ -1,-1, 1,-1, 1,1,  -1,-1, 1,1, -1,1 ] ), gl.STATIC_DRAW );
		}
		draw(render,sun) {
			let gl = this.gl, world = sun.world;
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.uniform3f( this.uCenter, sun.x, sun.y, sun.z );
			gl.uniform1f( this.uSize, SunRadius*Halo );
			gl.uniform1f( this.uOpen, sun.open );
			gl.uniform1f( this.uPower, sun.scale );
			gl.uniform1f( this.uTime, ( performance.now()/1000 ) % 1000 );	// kept small, so the shader's floats stay fine
			let k = world.index( Math.floor(sun.x), Math.floor(sun.y), Math.floor(sun.z) );
			gl.uniform3f( this.uLight, lightAt( world.levelAtIndex( 0, k ) ), lightAt( world.levelAtIndex( 1, k ) ), lightAt( world.levelAtIndex( 2, k ) ) );	// the flood's and the lantern's
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.enableVertexAttribArray( this.aCorner );
			gl.vertexAttribPointer( this.aCorner, 2, gl.FLOAT, false, 8, 0 );
			gl.depthMask( false );		// its halo hides nothing behind it
			gl.disable( gl.CULL_FACE );
			gl.drawArrays( gl.TRIANGLES, 0, 6 );
			gl.enable( gl.CULL_FACE );
			gl.depthMask( true );
			gl.disableVertexAttribArray( this.aCorner );
		}
	}

	class MagicSun {
		// render: the Renderer (a Test Box's stand-in, in Node); world: the World it's in; play: the
		// Play whose frame moves it; at: world blocks, { x, y } its middle's column, low its middle's
		// z resting on the ground, high hoisted under the ceiling; hours, the schedule it keeps (a
		// town's council.sunHours itself); model, its model's name (SunModels). Optional: since, the
		// clock's time (clock.time) it was put down, when it lands on the ground covered and is
		// hoisted from there, uncovered first, as a sun put up at dawn is, if it's day (left out: a
		// town's own, or one the saved game puts back, which is just where its hours say); home, the
		// town's area it is the sun of (js/areas.js spec), and place, the saved game's record of
		// where it was put down (js/play.js, suns), each for Play to keep when it is taken.
		constructor(render,world,play,at) {
			checkSunHours( at.hours, 'the town' );
			for( let k of [ 'x', 'y', 'low', 'high' ] ) if( typeof at[k] != 'number' || !isFinite( at[k] ) ) throw new Error( 'MagicSun: where it hangs needs '+k+' (world blocks), not '+at[k] );
			if( !( at.high > at.low ) ) throw new Error( 'MagicSun: hoisted ('+at.high+') must be above its place on the ground ('+at.low+')' );
			if( !play ) throw new Error( 'MagicSun: needs the Play, whose frame moves it on the clock (js/play.js)' );
			if( play.sun ) throw new Error( 'MagicSun: a sun hangs here already (play.sun); Play.hang lays a second one down dark' );
			Object.assign( this, { world: world, render: render, x: at.x, y: at.y, low: at.low, high: at.high, hours: at.hours, model: at.model, scale: sunScale( at.model ),
				since: at.since === undefined ? -Infinity : at.since, home: at.home || null, place: at.place || null,
				z: at.low, height: 0, open: 0, strength: 0, radius: SunRadius, drawer: null } );
			render.sun = this;		// its light, for the block shader (js/render.js, draw)
			render.drawSun = (r) => { if( r.world === this.world ) ( this.drawer || ( this.drawer = new SunDraw( r.gl ) ) ).draw( r, this ); };	// made at the first draw: a Test Box run in Node never draws
			play.sun = this;
			this.frame();
		}
		// Where it is and how bright, by the clock now and its town's schedule (checked each frame, as
		// a council may change it); just put down (since), no higher or more open than its hoist from
		// the ground has come since: as long as the schedule's hoist (up - rise), the cover's taking
		// off first (CoverHours). Allocates nothing.
		frame() {
			let h = checkSunHours( this.hours, 'the town' );
			sunState( clock.hours, h, this );
			if( this.since > -Infinity ) {
				let u = Math.max( 0, clock.time - this.since ), hoist = h.up - h.rise;
				if( u >= hoist ) this.since = -Infinity;	// hoisted: the schedule alone from now on
				else {
					this.height = Math.min( this.height, ease( u/hoist ) );
					this.open = Math.min( this.open, u/CoverHours );
					this.strength = this.open * ( SunLow + ( 1-SunLow )*this.height );
				}
			}
			this.strength *= this.scale;
			this.z = this.low + ( this.high - this.low )*this.height;
		}
		// Taken down (js/play.js, takeSun): its light and its drawing gone from the world, and from play.
		remove(play) {
			if( play.sun !== this ) throw new Error( 'MagicSun.remove: the '+this.model+' isn\'t the sun hanging here (play.sun)' );
			play.sun = null;
			if( this.render.sun !== this ) throw new Error( 'MagicSun.remove: the renderer lights another sun than the '+this.model+' (render.sun); it hangs in the area one is in' );
			this.render.sun = null;
			this.render.drawSun = null;
		}
		// The light it adds to a face at x,y,z facing nx,ny,nz (world blocks; a unit vector).
		lightAt(x,y,z,nx,ny,nz) {
			return sunLightAt( this, x, y, z, nx, ny, nz );
		}
		// The light it adds to a thing or a monster at x,y,z (sunTowardAt).
		towardAt(x,y,z) {
			return sunTowardAt( this, x, y, z );
		}
	}

	return {
		MagicSun: MagicSun,
		SunLightSource: SunLightSource,
		sunState: sunState,
		sunLightAt: sunLightAt,
		sunTowardAt: sunTowardAt,
		sunOf: sunOf,
		setSunUniform: setSunUniform,
		checkSunHours: checkSunHours,
		CouncilSunHours: CouncilSunHours,
		SunColor: SunColor,
		SunRadius: SunRadius,
		SunModels: SunModels,
		sunScale: sunScale,
	};
});
