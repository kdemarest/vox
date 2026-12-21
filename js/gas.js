Module.add('gas',function() {

	// Marsh gas (Ken, 9 Dec 2026: "using a wrench on the green gas lanterns does take them down, but then green
	// [gas] sprays out, and spreads. a room of such gas explodes in place when lit. it should accumulate"; d1 to
	// d5: a gas vent put out leaks too; the lantern behind its glass never lights it (undone 14 Dec 2026: a lit lantern
	// carried does, js/fire.js, flamesTouch); the wrench shuts a leak;
	// a blast breaks what it's forceful enough to; gas fades in about five minutes; "in the gas you get burned.
	// oil gets on fire"; ringing ears for all in it or near it; "the blast lights whatever is leaking").
	//
	// Gas fills volumes (Ken, 9 Dec 2026: "maybe gas should just be a big cube the size of the room that grows
	// downward ... the animation of gas escaping does the work of convincing the player, plus a screen effect
	// when inside the gas"; d1 yes; "for this [a chasm, a shaft], and even for hallways, we just choose a size
	// limit ... the arbitrary size is 12x12x12 centered on the leak"). A volume is a room (its own block
	// columns: js/carve.js, Carving.columns), or, a leak anywhere else, a box Box blocks across centred on it.
	// Its gas is one amount, blocks of it, which fills the volume's open blocks from the top down, as water
	// fills from the bottom up: so it has a level, its gas from there up. Each GasTick its leaks add to it
	// (as far as it holds), it fades (GasFade), and a room spills out of each opening of it whose top the gas
	// has come down below (a doorway: Room.openings), into a box at the opening, unless it's shut (a door).
	// A zone's box (below) stays full while its leak runs (steady).
	//
	// Leaks (an area's leaks: cell → { rate, vol, block }): a pipe left open (js/oilLights.js, Wrenched), a
	// gas vent put out (js/fire.js, douse), a seep (a zone's), each into the volume it's in.
	//
	// Gas zones (Ken, 9 Dec 2026: "in appropriate themes, we also simply pre-populate a few hallways with gas
	// leaks. we make sure all lights in that volume are glow sticks or otherwise non-igniting. we put one such
	// zone in every canyon just so I can see it. it touches the canyon bottom, and we can see the volume from
	// above or when approaching"): as an area is made (start), ZoneHalls of its halls (by theme) get a seep in
	// their floor at their middle, in a full box round it; and its chasm one at its bottom, the box resting on
	// it. Every light in a zone's box that would light the gas is made one that won't (calm): a vent or oil put
	// out, a lamp made a glow stick (standing, hung or on its wall as the lamp was).
	//
	// It burns where a volume's gas meets open fire (a candle, a font, a vent, a lit gas lamp, burning oil: a
	// block's flameAt or fire), an entity or the player burning, or a gout through it: the gas of it, and of
	// every volume with gas touching it, goes up, outward from the spark at BlastSpeed (blast): its blocks
	// flash (js/combat.js, flash) and it's gone; breakable blocks in and beside it take a blow as strong as the
	// blast (its force: how much gas, of RingFull); one whose head is in it is burned and knocked away, and
	// one soaked in oil catches; everyone in it or near it has ringing ears (ring); and whatever leaked into it
	// is lit (lightLeak).
	//
	// Shown (Ken, 9 Dec 2026: "In skyrim they made the world ripple and warp when looking through explosive gas.
	// i can not really see the front edge of the gas"; he chose "1 and 2"): the gas's underside, a sheet at its
	// level over a room's columns that reach it (walls hide the rest); a box's faces, its top, its sides from its
	// level up, its underside, the near ones only (from inside it, the far ones). Through each, (1) the world
	// ripples: the screen as drawn so far (solid and see-through) is copied once a frame, only while gas is in
	// view, and the gas's faces draw it again, each pixel taken from a little aside, by noise drifting in time,
	// so what's seen through the gas wobbles and its front edge shows where the wobble begins; and (2) the gas
	// itself swirls, slow drifting patches thicker and thinner, a light green over the rippled world, faintly
	// glowing. Wisps of it rising from each leak (js/combat.js, wisp), and over an opening spilling. With
	// one's eye in it, a green haze (js/render.js, fogNow; index.html) and "You smell marsh gas".
	//
	//   new Gas( play, render )	play.gas; draws the area's gas (Renderer.drawGas)
	//   start(world)			an area's gas, and its zones (js/fire.js, start)
	//   leak(g,i,rate) / unleak(g,i)	a leak begun or ended at cell i
	//   placed(x,y,z)			the block at x,y,z set: its leak begun or ended (js/play.js)
	//   frame(g,t)				an area's gas: leaking, spilling, fading, catching, its blasts going off
	//   at(x,y,z)				1 if block x,y,z of the area the player is in is in gas, else 0

	let { floor, min, max, hypot, exp, atan2 } = Math;
	let GasTick = 0.25;			// seconds between the gas's steps
	let GasFade = 100;			// seconds for gas to thin to a third of itself (d5: "fades over about 5 minutes")
	let GasLeast = 0.05;		// blocks of gas: less, it's gone
	let Box = 12;				// blocks a box is across, each way (Ken: "12x12x12 centered on the leak")
	let SpillRate = 0.6;		// blocks of gas a second an opening spills, a block of it under the gas
	let BlastSpeed = 24;		// blocks a second the burning goes out from the spark
	let BlastHurt = 2;			// the player's hp a full blast burns away, its head in it (a quarter of it at least)
	let BlastHarm = 3;			// an entity's, likewise
	let BlastType = damageType( 'burn', 'Gas: its blast (BlastType, js/gas.js)' );	// one's head in the burning gas
	let BlastKnock = 1;			// blocks one is knocked away from the spark
	let BlastBlow = 8;			// a blow's damage to what breaks in and beside the gas, a full blast (a crate 1.5, a door 5)
	// A blast seen (within BlastNear blocks of its spark, the eye's): time slows to BlastSlow of itself till its last block
	// burns, BlastSlowMost game seconds at most, and the view shakes hard all the while (Ken, 14 Dec 2026: "a much bigger
	// screen shake than what we have, and I would like to slow time to about 1/10 normal so that the player can see all
	// of the gas around them igniting block by block"; js/time.js, GameTime.slow; js/combat.js, shakeBy).
	let BlastNear = 24, BlastSlow = 0.1, BlastSlowMost = 2;
	let BlastShake = 0.12;		// blocks the eye jitters, a full blast's (a quarter of it at least: its force), fading as the slowing goes; 0.3 was too much (Ken, 15 Dec 2026, n18)
	let FlashMost = 300;		// blocks of a blast that flash at most (more: every so many)
	let FlashBits = 3;			// cubes of flame a block flashes
	// Ringing ears (ring): a blast's force is its gas, blocks of it, of RingFull; at its middle, RingMiddle
	// seconds times its force, at its edge RingEdge, out to RingReach blocks past its edge, down to RingLeast,
	// which every one within RingReach hears at least (Ken: "10 blocks from the edge ... 1 second"; "in the
	// center, up to 20 seconds").
	let RingFull = 100;
	let RingMiddle = 20, RingEdge = 10, RingLeast = 1, RingReach = 10;
	let RingStuns = 5;			// seconds of ringing or more: an entity stunned too
	let RingShakes = 3;			// seconds or more: the player's view shaken
	let SmellEvery = 30;		// seconds between "You smell marsh gas"
	let Haze = 0.55;			// the haze with one's eye in the gas (js/render.js, fogNow: 0..1)
	let WispNear = 28;			// blocks from the eye a leak's wisps show
	let WispEvery = 0.12;		// seconds between a leak's wisps
	let SpillWispEvery = 0.35;	// between an opening's, while it spills
	let Drawn = 64;				// blocks from the eye a volume's gas is drawn
	// The swirls: how much green over the rippled world, SwirlLeast where thin to SwirlMost where thick, times the
	// tint (a room's sheet, a box's faces; InsideTint the whole view's, the eye in gas). Ken, 9 Dec 2026:
	// "lets make them vary all the way to complete solidity. going over the top like that is often a good way to
	// start finding a workable middle ground" (they were 0.13 to 0.44: unseen).
	let SheetTint = 1, BoxTint = 1, InsideTint = 0.7;
	// The eye in a box's gas: the whole view ripples, but has no swirls of its own; the box's faces round it swirl
	// (Ken, 10 Dec 2026: "let's try commenting out the full screen effect of the palette cycle when you are inside the
	// box only"). In a room's, InsideTint still.
	let InsideBoxTint = 0;
	// Ken, 10 Dec 2026: "only go to half opaque instead of fully opaque"; and "it pulsates, which it should not ... at
	// any moment 25% translucency should be the average": clear to half, a quarter on average, the phases even (makeNoise).
	let SwirlLeast = 0, SwirlMost = 0.5;
	// A box's faces drawn solid green, unlit and unfogged (Ken, 10 Dec 2026: "I want you to draw the box that contains
	// the gas with solid color now. I want it to be a green solid box"): to see where a zone's box is. Off, they swirl.
	let SolidBoxes = false;	// true only to see the boxes (it showed the near faces weren't drawn: GasDraw.volume's culling)
	let SolidColour = [ 0.2, 0.85, 0.3 ];
	// The swirls stay in place and cycle (Ken, 10 Dec 2026: "pretty much stay in place and do ... a palette cycle ...
	// I don't think scrolling it is the right idea"): each spot's noise is a phase, and thin and thick come round
	// at every spot, one after another, once each SwirlCycle seconds.
	let SwirlCycle = 4;
	let SwirlScale = 0.25;		// the swirls' noise across the world (its units a block): patches about a block across, at most (Ken, 10 Dec 2026: at 0.025 they were "about 10 times as large as they should be")
	// The ripple (Ken: "if it is happening I can not detect it. i thought everything inside the gas would ripple,
	// in a noticeable way"): how far the world seen through the gas is pulled aside, at most, of the screen's
	// height (near; less far off); the noise's scale across the world (blocks to its unit: smaller is finer)
	// and how fast it drifts (units a second); the whole view's, the eye in gas, across the screen.
	// Then (Ken, 10 Dec 2026: "it should probably be about a third as much ... I would increase the scale three-fold"):
	// a third the pull, ripples three times as large, drifting as fast across the world.
	let Warp = 0.01;			// was 0.03
	let RippleScale = 0.35/3, RippleSpeed = 0.18/3;	// were 0.08 and 0.02 (broad and slow, so the world only slid), then 0.35 and 0.18
	let InsideWall = 2;		// the eye in gas: the view's ripples and swirls drawn as on a face this many blocks ahead (Ken, 10 Dec 2026: "as if they were two blocks in front of me, not six")
	let WarpNear = 6;			// blocks from the eye within which it's pulled aside fully; past it, less, as far off (down to a third)
	let NoiseSize = 64;			// texels across the noise the ripples and swirls are drawn from (made once: GasDraw.noise)
	let SheetColour = [ 0.32, 0.9, 0.42 ];
	let SheetGlow = 0.55;		// of its colour, what it shows in no light (marsh gas glows; was 0.3, and its thick patches read as shadow in a dark place)
	// The gas zones (above): halls by theme (the themes marsh gas belongs to: the green vents' too, js/carve.js,
	// oil), and one in each chasm. A zone's seep is a block (js/oilLights.js, gasSeep).
	let ZoneHalls = { sewer: 2, cave: 2, cistern: 2 };
	let Side = [ [1,0], [-1,0], [0,1], [0,-1] ];
	let Six = [ [0,0,0], [1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1] ];

	// Each lamp's place, for calm. (What lights gas is a flame's box: js/fire.js, Flames.)
	let LampPlace = null;
	// The blocks round a block, and it: a block's flame reaches a little out of its block (js/fire.js, OpenFlame).
	let Round = [];
	for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) Round.push( dx, dy, dz );
	let tables = () => {
		if( LampPlace ) return;
		LampPlace = new Map();	// a lamp's block → its side ('FRONT'...: on a wall), or null (it stands, or hangs, alone)
		for( let name in OilBlocks ) {
			let f = OilBlocks[name];
			for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) LampPlace.set( BlockType[ f[side] ].index, f.symmetric ? null : side );
		}
	};

	let vertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform float uLevel;
		uniform float uTop;
		uniform vec4 uBright;
		uniform vec3 uLight;
		uniform vec3 uColour;
		uniform float uGlow;
		uniform float uFull;
		uniform float uWarpNear;
		attribute vec3 aPos;
		attribute vec2 aSpan;
		varying float vDist;
		varying vec2 vPlane;
		varying vec3 vColour;
		BRIGHTEN
		void main() {
			// aPos.z: -1, a room's underside, at the level, shown where its column reaches it (aSpan, its
			// floor and its ceiling's top); else from the level (0) to the box's top (1). A column's quad not
			// shown is folded to a point off the screen: no discard in the fragment shader, which would cost
			// the depth test before it (early z), and so the whole shader under every wall the gas is behind.
			vColour = uColour * ( uGlow + ( 1.0 - uGlow ) * brighten( uLight, uBright ) );	// one light for the volume: here, not in each pixel
			if( uFull > 0.5 ) {	// the whole view (GasDraw.full): a quad over the screen, its noise read across it, near
				gl_Position = vec4( aPos.xy, 0.0, 1.0 );
				vDist = uWarpNear;
				// The screen read as a wall InsideWall blocks ahead (its half-width and half-height there, from the
				// projection), so its ripples and swirls are the size a face that near shows them (Ken, 10 Dec 2026:
				// the inside one "is zoomed out. try to make the inside act more like the outside does")
				vPlane = aPos.xy * INSIDE_WALL / vec2( uProjMatrix[0][0], uProjMatrix[1][1] );
				return;
			}
			float z = aPos.z < 0.0 ? uLevel : mix( uLevel, uTop, aPos.z );
			float show = aPos.z < 0.0 ? step( aSpan.x, uLevel ) * step( uLevel, aSpan.y ) : 1.0;
			vec4 viewPos = uViewMatrix * vec4( aPos.xy, z, 1.0 );
			gl_Position = show > 0.5 ? uProjMatrix * viewPos : vec4( 2.0, 2.0, 2.0, 1.0 );
			vDist = length( viewPos.xyz );
			// The point in its face's own plane, blocks square (Ken, 10 Dec 2026: the swirls were "stretched top left to
			// bottom right": read across x and y with z slanted in): a room's sheet and a box's top and underside,
			// x and y; a box's sides, along it and up (aSpan.x: the axis the face is square to, mesh).
			vPlane = aPos.z < 0.0 || aSpan.x > 1.5 ? aPos.xy : aSpan.x > 0.5 ? vec2( aPos.x, z ) : vec2( aPos.y, z );
		}
	`.replace( 'BRIGHTEN', BrightenSource ).replace( 'INSIDE_WALL', InsideWall.toFixed(4) );
	// The world seen through the gas (uScene: the screen as drawn before it, GasDraw.begin), each pixel taken
	// from a little aside (uWarp, of the screen, as near as it is: WarpNear) by the ripple noise (uNoise, drifting
	// in game time); over it the gas's green, as thick as the slow swirls make it there (uTint, SwirlLeast to
	// SwirlMost of it). Both fade into the fog. Its alpha is 1: what it draws is the world behind it, rippled.
	// The noise is read across the world's x and y, z slanting across both, so a box's sides swirl too.
	let fragment = `
		precision highp float;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform float uTime;
		uniform float uTint;
		uniform vec2 uSwirl;
		uniform vec2 uWarp;
		uniform float uWarpNear;
		uniform vec2 uScreen;
		uniform sampler2D uScene;
		uniform sampler2D uNoise;
		uniform float uSolid;
		uniform vec3 uSolidColour;
		varying float vDist;
		varying vec2 vPlane;
		varying vec3 vColour;
		void main() {
			if( uSolid > 0.5 ) { gl_FragColor = vec4( uSolidColour, 1.0 ); return; }	// SolidBoxes
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			if( fog >= 1.0 ) { gl_FragColor = vec4( uFogColor, 1.0 ); return; }	// lost in the fog, as all past it is: none of the work
			vec2 p = vPlane;
			float t = uTime;
			// the swirls: coarse noise drifting slowly, thicker and thinner; it also bends the ripple's noise
			// (read through it), so the ripple boils rather than slides; two reads of the noise in all
			vec4 s = texture2D( uNoise, p*SWIRL_SCALE );	// still: the swirls cycle in place (SwirlCycle)
			float phase = fract( s.b + t/SWIRL_CYCLE );
			// Thin to thick and back, smoothly round the cycle (Ken, 10 Dec 2026: "no color or 50% color, rather than a
			// beautiful gradient from zero to 50%": it was a steep step, kept from when they went to full solidity).
			float thick = 0.5 - 0.5*cos( phase*6.2832 );
			vec4 r = texture2D( uNoise, p*RIPPLE_SCALE + vec2( t*RIPPLE_SPEED, t*RIPPLE_SPEED*0.6 ) + ( s.rg - 0.5 )*( 0.6 + 0.2*sin( t*0.7 ) ) );
			vec2 wob = ( r.rg - 0.5 ) * 2.0;
			float near = clamp( uWarpNear / max( vDist, 0.001 ), 0.33, 1.0 );
			// The fog takes the gas only past most of its range (it took it evenly from the eye: at 10 blocks of
			// 20, half the green and the ripple were gone).
			float keep = 1.0 - smoothstep( 0.6, 1.0, fog );
			vec2 uv = gl_FragCoord.xy * uScreen + wob * uWarp * near * keep;
			vec3 seen = texture2D( uScene, uv ).rgb;
			vec3 c = mix( vColour, uFogColor, fog*fog );
			float tint = uTint * mix( uSwirl.x, uSwirl.y, thick ) * keep;
			gl_FragColor = vec4( mix( seen, c, clamp( tint, 0.0, 1.0 ) ), 1.0 );
		}
	`.replaceAll( 'SWIRL_SCALE', SwirlScale.toFixed(4) ).replaceAll( 'SWIRL_CYCLE', SwirlCycle.toFixed(4) ).replaceAll( 'RIPPLE_SCALE', RippleScale.toFixed(4) ).replaceAll( 'RIPPLE_SPEED', RippleSpeed.toFixed(4) );

	// A volume (above): kind 'room' or 'box', id; its bounds, world blocks x0..x1 and so on, inclusive; its
	// open blocks (cells: world indices, from the top down) and how many in each layer (layer[z-z0]); its gas
	// (amount, blocks) and its level (world z its gas comes down to; z1+1 with none), and n, its blocks in gas
	// (cells[0..n): those at or over its level's layer). A room: cols, its columns (x,y → [feet, top]), and its
	// openings (made at its first spill). steady: a zone's, full while its leak runs.
	class Volume {
		constructor(kind,id,w,list,cols) {
			if( !list.length ) throw new Error( 'Gas: the '+kind+' '+id+' has no open blocks to hold gas' );
			Object.assign( this, { kind: kind, id: id, world: w, cols: cols, openings: null, amount: 0, steady: false, mesh: null, n: 0 } );
			let lo = [ Infinity, Infinity, Infinity ], hi = [ -Infinity, -Infinity, -Infinity ];
			for( let p of list ) for( let k=0 ; k<3 ; ++k ) { lo[k] = min( lo[k], p[k] ); hi[k] = max( hi[k], p[k] ); }
			[ this.x0, this.y0, this.z0 ] = lo; [ this.x1, this.y1, this.z1 ] = hi;
			list.sort( (a,b) => b[2] - a[2] );
			this.cells = new Int32Array( list.length );
			this.layer = new Int32Array( this.z1 - this.z0 + 1 );
			list.forEach( (p,k) => { this.cells[k] = w.index( p[0], p[1], p[2] ); this.layer[ p[2] - this.z0 ] += 1; } );
			this.cap = list.length;
			this.level = this.z1 + 1;
		}
		// Its level and n from its amount: the layers filled from the top down.
		settle() {
			let left = this.amount, n = 0;
			for( let z=this.z1 ; z>=this.z0 ; --z ) {
				let c = this.layer[ z - this.z0 ];
				if( left >= c ) { left -= c; n += c; continue; }
				if( left <= 0 ) { this.level = z+1; this.n = n; return; }
				this.level = z + 1 - left/c; this.n = n + c;
				return;
			}
			this.level = this.z0; this.n = this.cap;
		}
		// Whether block x,y,z is one of its own (its bounds; a room's, in a column of it).
		has(x,y,z) {
			if( x < this.x0 || y < this.y0 || z < this.z0 || x > this.x1 || y > this.y1 || z > this.z1 ) return false;
			if( !this.cols ) return true;
			let c = this.cols.get( x*65536 + y );
			return !!c && z >= c[0] && z <= c[1];
		}
		// Whether world point x,y,z is in its gas.
		// Its bounds hold water and props too: only open air holds gas (Gas.open; Ken, 14 Dec 2026: "gas is assumed to not be
		// present where water or oil or pitch are"), and a point in a fluid is under its drawn top (World.fluidOver).
		inGas(x,y,z) { return this.amount > 0 && z >= this.level && this.has( floor(x), floor(y), floor(z) ) && !this.world.fluidOver( x, y, z ) && this.world.getBlock( floor(x), floor(y), floor(z) ).passable; }
	}

	class Gas {
		constructor(play,render) {
			if( !play || !render ) throw new Error( 'Gas: needs play and render' );
			this.play = play;
			this.smellAt = -1e9;
			this.drawer = null;		// made at the first draw: a Test Box in Node never draws
			this.flameBox = new Float64Array( 6 );	// a block's flame (js/fire.js, blockFlame), reused
			render.drawGas = (r) => this.draw( r );
			play.gas = this;
		}
		// An area's gas (js/fire.js, start), with world, the area made now (play.carving its carving): its
		// volumes, leaks, blasts, and its gas zones laid.
		start(world) {
			tables();
			let g = { world: world, carving: this.play.carving, volumes: [], rooms: new Map(), colRooms: null, leaks: new Map(), blasts: [], next: 0 };
			this.zones( g );
			return g;
		}
		// The gas of the area the player is in (js/fire.js keeps it with its fires).
		now() { return this.play.fire.fires().gas; }
		at(x,y,z) {
			let w = this.play.world;
			if( !this.open( w, x, y, z ) ) return 0;	// water, oil, pitch or a solid block: no gas (inGas)
			for( let v of this.now().volumes ) if( v.amount > 0 && z >= floor( v.level ) && v.has( x, y, z ) ) return 1;
			return 0;
		}
		// Block x,y,z of world w: gas can be in it (open: one walks through it, not a fluid).
		open(w,x,y,z) {
			if( !w.inside(x,y,z) ) return false;
			return w.getBlock(x,y,z).passable && !w.fluidAt(x,y,z);	// nor in water round what soaks (js/world.js, wet)
		}
		coords(w,i) { let x = floor( i/w.strideX ), r = i - x*w.strideX, y = floor( r/w.strideY ); return [ x, y, r - y*w.strideY ]; }

		// ---------- volumes ----------
		// The room whose columns hold world block x,y,z, or null; the rooms' columns filed at the first ask.
		roomAt(g,x,y,z) {
			let c = g.carving;
			if( !c.columns ) return null;	// genuinely optional: a town's carving has no rooms' columns
			if( !g.colRooms ) {
				g.colRooms = new Map();
				for( let id of Object.keys( c.columns ).sort() ) for( let col of Object.values( c.columns[id] ) ) {
					let [wx,wy,wz] = c.worldPos( [ col.x, col.y, col.feet ] ), top = col.top - c.grid.z0, k = wx*65536 + wy;
					if( !g.colRooms.has(k) ) g.colRooms.set( k, [] );
					g.colRooms.get(k).push( [ id, wz, top ] );
				}
			}
			let at = g.colRooms.get( x*65536 + y );
			if( !at ) return null;
			for( let [id,feet,top] of at ) if( z >= feet && z <= top ) return id;
			return null;
		}
		room(g,id) {
			let v = g.rooms.get(id);
			if( v ) return v;
			let c = g.carving, w = g.world, list = [], cols = new Map();
			for( let col of Object.values( c.columns[id] ) ) {
				let [x,y,feet] = c.worldPos( [ col.x, col.y, col.feet ] ), top = col.top - c.grid.z0;
				cols.set( x*65536 + y, [ feet, top ] );
				for( let z=feet ; z<=top ; ++z ) if( this.open( w, x, y, z ) ) list.push( [ x, y, z ] );
			}
			v = new Volume( 'room', id, w, list, cols );
			g.rooms.set( id, v ); g.volumes.push( v );
			return v;
		}
		// A box round world block x,y,z: Box across, centred on it (from z up, resting on it, if rest).
		box(g,x,y,z,rest) {
			let w = g.world, h = Box/2, list = [];
			let z0 = rest ? z : z - h;
			for( let bx=x-h ; bx<x+h ; ++bx ) for( let by=y-h ; by<y+h ; ++by ) for( let bz=z0 ; bz<z0+Box ; ++bz ) if( this.open( w, bx, by, bz ) ) list.push( [ bx, by, bz ] );
			let v = new Volume( 'box', 'box '+x+','+y+','+z, w, list, null );
			g.volumes.push( v );
			return v;
		}
		// The volume a leak at cell i fills: the room it's in (or beside: a vent in its wall), else a box it's
		// in already, else a new box round it.
		volumeFor(g,i) {
			let w = g.world, [x,y,z] = this.coords( w, i );
			for( let [dx,dy,dz] of Six ) { let id = this.roomAt( g, x+dx, y+dy, z+dz ); if( id ) return this.room( g, id ); }
			return this.boxFor( g, x, y, z );
		}
		boxFor(g,x,y,z) {
			for( let v of g.volumes ) if( v.kind == 'box' && v.has( x, y, z ) ) return v;
			return this.box( g, x, y, z, false );
		}
		// A room's openings: each column's side that meets open air (or a door) not its own, at the highest block
		// so there in the column's height: { x, y, z, i, dx, dy, vol: what it spills into (made at its first
		// spill: the room past it, a door between two, else a box at it) }.
		openings(g,v) {
			let w = g.world, out = [];
			let way = (x,y,z) => this.open( w, x, y, z ) || ( w.inside(x,y,z) && !!w.getBlock(x,y,z).door );
			for( let [k,[feet,top]] of v.cols ) {
				let x = floor( k/65536 ), y = k - x*65536;
				for( let [dx,dy] of Side ) {
					let nx = x+dx, ny = y+dy, own = v.cols.get( nx*65536 + ny );
					for( let z=top ; z>=feet ; --z ) {
						if( own && z >= own[0] && z <= own[1] ) continue;
						if( !way( nx, ny, z ) || !this.open( w, x, y, z ) ) continue;
						out.push( { x: nx, y: ny, z: z, i: w.index( nx, ny, z ), dx: dx, dy: dy, vol: null, wisp: 0, spilling: false } );
						break;
					}
				}
			}
			return out;
		}
		// What opening o of room v spills into: a room it opens on (at it, or just past it: a door between two), else a box at it.
		spillTo(g,v,o) {
			for( let s=0 ; s<=1 ; ++s ) {
				let id = this.roomAt( g, o.x+o.dx*s, o.y+o.dy*s, o.z );
				if( id && id !== v.id ) return this.room( g, id );
			}
			return this.boxFor( g, o.x, o.y, o.z );
		}

		// ---------- leaks ----------
		// block: a leak from a block (false: a spring under water, a zone's in its chasm); bed, a spring's: the block under the
		// water it rises from, its bubbles streaming up from there to the top (wisps). Genuinely optional: only springs have one.
		leak(g,i,rate,vol,block = true,bed = null) {
			if( !( rate > 0 ) ) throw new Error( 'Gas.leak: a leak of '+rate+' blocks a second' );
			g.leaks.set( i, { rate: rate, vol: vol || this.volumeFor( g, i ), block: block, wisp: 0, bed: bed } );
		}
		unleak(g,i) { g.leaks.delete( i ); }
		// The block at x,y,z of the area the player is in just set: its leak begun, if it leaks, or ended.
		placed(x,y,z) {
			let g = this.now(), w = this.play.world, b = w.getBlock(x,y,z), i = w.index(x,y,z);
			if( b.leaks > 0 ) this.leak( g, i, b.leaks ); else this.unleak( g, i );
		}
		// The blast lights what leaks at cell i (Ken, 9 Dec 2026: "the blast lights whatever is leaking"): a gas
		// vent put out, or a seep, lit (js/fire.js, light), an open pipe set burning (its lamp lit: relightsTo).
		lightLeak(g,w,i) {
			let rec = g.leaks.get(i);
			if( !rec.block ) return;	// a spring under water: it bubbles on
			let [x,y,z] = this.coords( w, i ), b = w.getBlock(x,y,z);
			if( b.lightsTo ) { this.play.fire.light( x, y, z ); return; }	// one that can't burn there now (no air over it: Fire.canLight) leaks on, as it would
			if( !b.relightsTo ) throw new Error( 'Gas.lightLeak: a '+b.id+' leaks gas but nothing lights it: give it lightsTo (a vent: js/dataBlocks.js, FireFamilies) or make it a lamp (js/oilLights.js, Lamps)' );
			w.setBlock( x, y, z, BlockType[ b.relightsTo ] );
			if( BlockType[ b.relightsTo ].leaks > 0 ) throw new Error( 'Gas.lightLeak: '+b.relightsTo+', a '+b.id+' lit, still leaks' );
			g.leaks.delete( i );
		}

		// ---------- zones ----------
		// The gas zones of the area of g (above): ZoneHalls of its halls, by its theme, and one in its chasm.
		zones(g) {
			let c = g.carving;
			this.pockets( g );
			if( !c.layout || !c.layout.plan_ ) return;	// genuinely optional: a town's carving and a Test Box's have no themed halls
			let theme = c.layout.plan_.rooms, want = ZoneHalls[theme] || 0;	// most themes have no marsh gas
			if( !want && !c.rift ) return;
			let rand = c.story.rng( 'gas', 'zones' ), said = [];
			let halls = Object.keys( c.layout.halls ).sort();
			for( let k=halls.length-1 ; k>0 ; --k ) { let j = rand.intRange( 0, k+1 ); [ halls[k], halls[j] ] = [ halls[j], halls[k] ]; }
			for( let id of halls ) {
				if( said.length >= want ) break;
				let line = c.layout.halls[id].line;
				if( line.length < 3 ) continue;
				let at = c.lineStandNear( line, line.length >> 1, id ), [x,y,z] = c.worldPos( at );
				if( this.zone( g, x, y, z, false ) ) said.push( id );
			}
			if( c.rift ) {
				let r = c.rift, u = floor( r.middle ), v = r.line(u) + floor( r.apart/2 ), [gx,gy] = r.alongX ? [ u, v ] : [ v, u ];
				let [x,y,z] = c.worldPos( [ gx, gy, r.bottom ] ), top = r.top - c.grid.z0, w = g.world;
				while( z <= top && !w.getBlock( x, y, z ).passable ) ++z;	// up to the chasm's air, from its bottom (js/rift.js, Pull: bottom, top)
				if( z > top ) throw new Error( 'Gas: the chasm has no air at ('+x+','+y+') from its bottom to its top: is its middle (js/rift.js, Pull: middle, line) in its gap?' );
				while( z > 0 && w.getBlock( x, y, z-1 ).passable ) --z;	// and down to its floor (under water too)
				if( this.zone( g, x, y, z, true ) ) said.push( 'the chasm' );
			}
			console.log( 'Gas zones: '+( said.join(', ') || 'none' )+' ('+theme+( want ? ', '+want+' halls wanted' : '' )+')' );
		}
		// A zone at world block x,y,z: its seep there (under water, a spring with no block), its box full round it
		// (resting on that block, rest), its lights calmed: each flame that would light it (js/fire.js, Flames), its box
		// meeting the zone's, in it or beside it. False if one can't be (lava, a forge).
		zone(g,x,y,z,rest) {
			let w = g.world, h = Box/2, calm = [], box = this.flameBox;
			// Under water, its gas comes up through it to the top (Ken, 14 Dec 2026: "search upwards through any water ...
			// and then originate there"); water up to the rock over it, no zone ("we probably simply don't make a gas box").
			let bed = null;
			if( w.fluidAt( x, y, z ) ) {
				bed = [ x, y, z ];
				while( z < w.sz-1 && w.fluidAt( x, y, z ) ) ++z;
				if( !this.open( w, x, y, z ) ) { console.log( 'Gas zone at '+bed+': refused, its water reaches the rock over it' ); return false; }
			}
			let z0 = rest ? z : z - h;
			for( let bx=max(0,x-h-1) ; bx<min(w.sx,x+h+1) ; ++bx ) for( let by=max(0,y-h-1) ; by<min(w.sy,y+h+1) ; ++by ) for( let bz=max(0,z0-1) ; bz<min(w.sz,z0+Box+1) ; ++bz ) {
				let b = w.getBlock( bx, by, bz );
				if( !( this.play.fire.blockFlame( b, bx, by, bz, box ) & Fire.Gas ) ) continue;
				if( box[3] <= x-h || box[0] >= x+h || box[4] <= y-h || box[1] >= y+h || box[5] <= z0 || box[2] >= z0+Box ) continue;	// beside it, its flame not reaching it
				let to = this.calmed( w, b, bx, by, bz );
				if( !to ) { console.log( 'Gas zone at '+x+','+y+','+z+': refused, a '+b.id+' in it can\'t be made safe' ); return false; }
				calm.push( [ bx, by, bz, to ] );
			}
			for( let [bx,by,bz,to] of calm ) w.setBlock( bx, by, bz, to );
			let i = w.index( x, y, z ), water = !!bed;
			if( !water ) w.setBlock( x, y, z, BlockType[ OilBlocks.GAS_SEEP.FRONT ] );	// a spring under water has no block: it bubbles up (wisps)
			let v = this.box( g, x, y, rest ? z0 : z, rest );
			v.steady = true; v.amount = v.cap; v.settle();
			this.leak( g, i, water ? 1 : BlockType[ OilBlocks.GAS_SEEP.FRONT ].leaks, v, !water, bed );
			return true;
		}
		// A mine's sealed gas chambers (Ken, 10 Dec 2026: "mines need gas chambers and water chambers one can
		// accidentally bust into"; js/carve.js, sealChambers: gasPockets): each a room volume of its own columns, full, a
		// seep in its floor keeping it so. Sealed, it has no openings; a block dug beside it (opened) has them
		// found again, and the gas spills out at the hole.
		pockets(g) {
			let c = g.carving, w = g.world;
			for( let p of c.gasPockets ) {	// the Finish's chambers step's (js/carve.js, sealChambers): none where it didn't run
				let list = [], cols = new Map();
				for( let [gx,gy,feet,top] of p.cols ) {
					let [x,y,z0] = c.worldPos( [ gx, gy, feet ] ), z1 = z0 + top - feet;
					cols.set( x*65536 + y, [ z0, z1 ] );
					for( let z=z0 ; z<=z1 ; ++z ) if( this.open( w, x, y, z ) ) list.push( [ x, y, z ] );
				}
				let v = new Volume( 'room', p.id, w, list, cols );
				g.volumes.push( v );
				let [x,y,z] = c.worldPos( p.seep ), seep = BlockType[ OilBlocks.GAS_SEEP.FRONT ];
				w.setBlock( x, y, z, seep );
				v.steady = true; v.amount = v.cap; v.settle();
				this.leak( g, w.index( x, y, z ), seep.leaks, v );
			}
		}
		// A block of the area the player is in dug out (js/play.js, dig): a room volume beside it has its
		// openings found again at its next step, so a sealed chamber broken into spills.
		opened(x,y,z) {
			for( let v of this.now().volumes ) {
				if( !v.cols ) continue;
				for( let [dx,dy] of Side ) {
					let c = v.cols.get( (x+dx)*65536 + (y+dy) );
					if( c && z >= c[0] && z <= c[1] ) { v.openings = null; break; }
				}
			}
		}
		// A light that would light the gas, made one that won't (calm): a vent or oil put out (its dousesTo), a
		// lamp a glow stick, as it was placed (on a wall, facing as it did; standing on a floor; else hung). Null:
		// it can't be (lava, a forge's fire).
		calmed(w,b,x,y,z) {
			if( b.dousesTo ) return BlockType[ b.dousesTo ];
			if( !b.snuffsTo ) return null;
			let side = LampPlace.get( b.index );
			if( side === undefined ) throw new Error( 'Gas.calmed: the lamp '+b.id+' is no oil light (js/oilLights.js, OilBlocks): where would its glow stick go?' );
			if( side ) return BlockType[ OilBlocks.GLOW_STICK_WALL[side] ];
			return BlockType[ OilBlocks[ z > 0 && !w.getBlock( x, y, z-1 ).passable ? 'GLOW_STICK' : 'GLOW_STICK_HUNG' ].FRONT ];
		}

		// ---------- each frame ----------
		frame(g,t) {
			if( g.blasts.length ) this.blastsFrame( g, t );
			let here = !this.play.elsewhere && this.now() === g;
			if( here && g.leaks.size ) this.wisps( g, t );
			if( !g.leaks.size && !g.volumes.some( v => v.amount > 0 ) ) return;
			if( t < g.next ) return;
			let dt = g.next ? min( 1, GasTick + t - g.next ) : GasTick;
			g.next = t + GasTick;
			this.step( g, dt );
			this.catches( g, t );
			if( here ) this.smell( t );
		}
		// One step, dt seconds: the leaks fill their volumes, the volumes fade, the rooms spill.
		step(g,dt) {
			let w = g.world, fade = exp( -dt/GasFade );
			let fed = new Set();
			for( let rec of g.leaks.values() ) { let v = rec.vol; v.amount = min( v.cap, v.amount + rec.rate*dt ); fed.add( v ); }
			for( let v of g.volumes ) {
				if( v.amount <= 0 ) continue;
				if( !( v.steady && fed.has( v ) ) ) v.amount *= fade;
				v.settle();
				if( v.kind == 'room' ) {
					if( !v.openings ) v.openings = this.openings( g, v );
					for( let o of v.openings ) {
						o.spilling = false;
						if( o.z < floor( v.level ) || !this.open( w, o.x, o.y, o.z ) ) continue;	// the gas not down to its top, or shut
						let m = min( v.amount, SpillRate*min( 1, o.z + 1 - v.level )*dt );
						if( !o.vol ) o.vol = this.spillTo( g, v, o );
						if( o.vol === v ) continue;
						o.vol.amount = min( o.vol.cap, o.vol.amount + m ); v.amount -= m;
						o.spilling = true;
					}
				}
			}
			for( let v of g.volumes ) { if( v.amount < GasLeast ) v.amount = 0; v.settle(); }
		}
		// What sets it off (above): any flame (js/fire.js, Flames) whose box meets a volume's gas, any part of it
		// (Ken, 10 Dec 2026: "what if any part of its complete extent is inside the box"): a block's, in its gas or
		// beside it; a gout, a trap's flame or fireball, one burning (Fire.flamesTouch).
		catches(g,t) {
			let play = this.play, w = g.world, fire = play.fire, box = this.flameBox, sx = w.strideX, sy = w.strideY;
			// Box x0,y0,z0..x1,y1,z1 in a volume's gas: a block of the volume within it, its part of the box over the level.
			let touches = (x0,y0,z0,x1,y1,z1) => {
				for( let v of g.volumes ) {
					if( v.amount <= 0 || x1 < v.x0 || y1 < v.y0 || z1 < v.z0 || x0 >= v.x1+1 || y0 >= v.y1+1 || z0 >= v.z1+1 ) continue;
					for( let x = floor(x0) ; x < x1 ; ++x ) for( let y = floor(y0) ; y < y1 ; ++y ) for( let z = floor(z0) ; z < z1 ; ++z ) {
						if( max( z0, z, v.level ) >= min( z1, z+1 ) || !v.has( x, y, z ) ) continue;
						this.blast( g, v, w.index( x, y, z ), t );
						return true;
					}
				}
				return false;
			};
			for( let v of g.volumes ) {
				if( v.amount <= 0 ) continue;
				for( let k=0 ; k<v.n ; ++k ) {
					let i = v.cells[k], x = floor( i/sx ), r = i - x*sx, y = floor( r/sy ), z = r - y*sy;
					for( let n=0 ; n<Round.length ; n+=3 ) {
						let bx = x+Round[n], by = y+Round[n+1], bz = z+Round[n+2];
						if( !w.inside( bx, by, bz ) || !( fire.blockFlame( w.getBlock( bx, by, bz ), bx, by, bz, box ) & Fire.Gas ) ) continue;
						if( touches( box[0], box[1], box[2], box[3], box[4], box[5] ) ) return;
					}
				}
			}
			fire.flamesTouch( w, t, Fire.Gas, touches );
		}
		// Volume v's gas goes up from cell i0, and every volume's with gas touching it (theirs too): its blocks,
		// each with when it burns (as far from the spark as it is, at BlastSpeed), taken from the volumes now.
		blast(g,v0,i0,t) {
			let w = g.world, [x0,y0,z0] = this.coords( w, i0 ), set = [ v0 ];
			let touch = (a,b) => a.x0 <= b.x1+1 && b.x0 <= a.x1+1 && a.y0 <= b.y1+1 && b.y0 <= a.y1+1 && a.z0 <= b.z1+1 && b.z0 <= a.z1+1;
			for( let k=0 ; k<set.length ; ++k ) for( let v of g.volumes ) if( v.amount > 0 && !set.includes(v) && touch( set[k], v ) ) set.push( v );
			let list = [], sum = 0;
			for( let v of set ) {
				sum += v.amount;
				for( let k=0 ; k<v.n ; ++k ) {
					let i = v.cells[k], [x,y,z] = this.coords( w, i );
					list.push( { i: i, x: x, y: y, z: z, at: t + hypot( x-x0, y-y0, z-z0 )/BlastSpeed } );
				}
				v.amount = 0; v.settle();
			}
			let all = new Set( list.map( c => c.i ) );
			let mid = [ 0, 0, 0 ], lo = [ Infinity, Infinity, Infinity ], hi = [ -Infinity, -Infinity, -Infinity ];
			for( let c of list ) {
				let p = [ c.x+0.5, c.y+0.5, c.z+0.5 ];
				for( let k=0 ; k<3 ; ++k ) { mid[k] += p[k]; lo[k] = min( lo[k], p[k] ); hi[k] = max( hi[k], p[k] ); }
			}
			for( let k=0 ; k<3 ; ++k ) mid[k] /= list.length;
			let wide = 0.5;
			for( let c of list ) wide = max( wide, hypot( c.x+0.5-mid[0], c.y+0.5-mid[1], c.z+0.5-mid[2] ) );
			list.sort( (p,q) => p.at - q.at );
			g.blasts.push( { g: g, world: w, list: list, all: all, force: min( 1, sum/RingFull ), flashEvery: Math.ceil( list.length/FlashMost ), mid: mid, wide: wide, lo: lo, hi: hi, near: new Map(), k: 0, burned: new Set(), hit: new Set(), broke: new Set(), at: [ x0+0.5, y0+0.5, z0+0.5 ], end: list[ list.length-1 ].at } );
			if( !this.play.elsewhere ) {
				this.play.sound( 'Boom' );
				let me = this.play.body.pos;
				let b = this.play.body, under = !!w.fluidOver( me.x, me.y, me.z + b.getEyeHeight() );	// under water, one sees it muffled: no slowing, no shake
				if( hypot( x0+0.5-me.x, y0+0.5-me.y, z0-me.z ) < BlastNear && !under ) {
					let last = min( list[ list.length-1 ].at, t + BlastSlowMost );
					this.play.flash();
					GameTime.slow( BlastSlow, last );
					this.play.combatNow().shakeBy( { amp: BlastShake*max( 0.25, min( 1, sum/RingFull ) ), len: last - t + 0.3 } );
				}
			}
		}
		// Each blast going off: the blocks whose time has come burn; then whoever it has reached is burned, or hears ringing, once.
		blastsFrame(g,t) {
			let play = this.play, here = !play.elsewhere && play.world;
			for( let k=g.blasts.length-1 ; k>=0 ; --k ) {
				let q = g.blasts[k];
				if( q.world !== play.world ) { if( t > q.end ) g.blasts.splice( k, 1 ); continue; }	// another area's, gone off unseen
				while( q.k < q.list.length && q.list[q.k].at <= t ) this.burn( q, q.list[q.k++], q.k );
				if( here ) this.reach( q, play.body, null, t );
				if( play.entities ) for( let m of play.entities.list ) if( !m.dead ) this.reach( q, m.body, m, t );
				if( q.k >= q.list.length ) g.blasts.splice( k, 1 );
			}
		}
		// Block c of blast q burns (the k-th): its flash (every so many), what leaked there lit, a blow to what breaks in and beside it.
		burn(q,c,k) {
			let play = this.play, w = q.world;
			q.burned.add( c.i );
			if( k % q.flashEvery == 0 ) play.combatNow().flash( [ c.x+0.5, c.y+0.5, c.z+0.5 ], FlashBits );
			for( let [dx,dy,dz] of Six ) {	// what leaks in or beside it, lit
				if( !w.inside( c.x+dx, c.y+dy, c.z+dz ) ) continue;
				let i = w.index( c.x+dx, c.y+dy, c.z+dz );
				if( q.g.leaks.has( i ) ) this.lightLeak( q.g, w, i );
			}
			if( play.elsewhere ) return;
			let f = max( 0.25, q.force );
			for( let [dx,dy,dz] of Six ) {
				let x = c.x+dx, y = c.y+dy, z = c.z+dz;
				if( !w.inside(x,y,z) ) continue;
				let b = w.getBlock(x,y,z), i = w.index(x,y,z);
				if( !b.breaks || q.broke.has(i) ) continue;
				q.broke.add(i);
				play.blow( { x: x, y: y, z: z, block: b }, BlastBlow*f, [ x+0.5, y+0.5, z+0.5 ], atan2( x+0.5-q.at[0], y+0.5-q.at[1] ) );
			}
		}
		// Whether blast q has reached body (m its entity, or null: the player's): its head in the gas, it's
		// burned as its block burns, and its ears ring as hard as it was near the middle; else, within RingReach
		// of the gas, its ears ring as the burning reaches the block of it nearest, as hard as that is near.
		// Once a blast.
		reach(q,body,m,t) {
			let who = m || body;
			if( q.hit.has( who ) ) return;
			let w = q.world, p = body.pos, ez = p.z + body.getHeadHeight() - 0.05;
			// Its head under water (or oil, or pitch): the blast passes it by, no burn, no ringing (Ken, 14 Dec 2026: "anyone
			// underwater when gas explodes is probably not affected").
			if( w.fluidOver( p.x, p.y, ez ) ) { q.hit.add( who ); return; }
			let ex = floor(p.x), ey = floor(p.y), head = w.inside( ex, ey, floor(ez) ) ? w.index( ex, ey, floor(ez) ) : -1;
			let way = atan2( p.x - q.at[0], p.y - q.at[1] ), at = [ p.x, p.y, ez ];
			let edge = RingEdge*q.force, middle = RingMiddle*q.force, f = max( 0.25, q.force );
			if( head >= 0 && q.all.has( head ) ) {	// its head in the gas: burned, once the burning reaches it
				if( !q.burned.has( head ) ) return;
				q.hit.add( who );
				let inner = max( 0, 1 - hypot( at[0]-q.mid[0], at[1]-q.mid[1], at[2]-q.mid[2] )/q.wide );
				if( m ) this.play.entities.burned( m, BlastHarm*f, way, BlastKnock, at, BlastType );
				else this.play.blasted( BlastHurt*f, way, BlastKnock, t );
				this.ring( m, edge + ( middle - edge )*inner, t );
				return;
			}
			let near = q.near.get( who );
			if( near === undefined ) {	// first seen: the block of gas nearest it, if within RingReach
				near = null;
				let out = 0;
				for( let k=0 ; k<3 ; ++k ) out = max( out, q.lo[k] - at[k], at[k] - q.hi[k] );
				if( out <= RingReach + 0.5 ) {
					let d = Infinity;
					for( let c of q.list ) {
						let e = hypot( c.x+0.5-at[0], c.y+0.5-at[1], c.z+0.5-at[2] ) - 0.5;	// from its side, about
						if( e < d ) { d = e; near = c; }
					}
					near = d <= RingReach ? { c: near, d: max( 0, d ) } : null;
				}
				q.near.set( who, near );
			}
			if( !near ) { q.hit.add( who ); return; }
			if( !q.burned.has( near.c.i ) ) return;
			q.hit.add( who );
			this.ring( m, edge + ( RingLeast - edge )*near.d/RingReach, t );
		}
		// Ears ringing, seconds (at least RingLeast): entity m deaf so long (stunned, if long), or (m null) the player.
		ring(m,seconds,t) {
			let s = max( RingLeast, seconds );
			if( !m ) { this.play.deafen( t + s, s >= RingShakes ); return; }
			let ms = this.play.entities, was = m.conditions.deafened;
			if( was === undefined || was < t + s ) ms.afflict( m, 'deafened', s );	// genuinely optional: not deaf yet; a shorter ringing doesn't cut a longer short
			if( s >= RingStuns ) ms.afflict( m, 'stunned' );
		}
		// Wisps rising from each leak near the eye, and over each opening spilling (js/combat.js, wisp).
		wisps(g,t) {
			let me = this.play.body.pos, w = g.world, combat = this.play.combatNow();
			for( let [i,rec] of g.leaks ) {
				if( t < rec.wisp ) continue;
				let [x,y,z] = this.coords( w, i );
				if( hypot( x+0.5-me.x, y+0.5-me.y, z-me.z ) > WispNear ) { rec.wisp = t + 1; continue; }
				rec.wisp = t + WispEvery;
				combat.wisp( [ x+0.5, y+0.5, z+0.3 ] );
				if( rec.bed ) combat.bubbles( [ rec.bed[0]+0.5, rec.bed[1]+0.5, rec.bed[2]+0.3 ], 1, z );	// a spring's: from its bed up through the water to the top (Ken, 14 Dec 2026)
			}
			for( let v of g.volumes ) if( v.openings ) for( let o of v.openings ) {
				if( !o.spilling || t < o.wisp ) continue;
				o.wisp = t + SpillWispEvery;
				if( hypot( o.x+0.5-me.x, o.y+0.5-me.y, o.z-me.z ) <= WispNear ) combat.wisp( [ o.x+0.5, o.y+0.5, o.z+0.8 ] );
			}
		}
		// With one's eye in the gas: now and then, "You smell marsh gas".
		smell(t) {
			let b = this.play.body, p = b.pos;
			if( t < this.smellAt + SmellEvery ) return;
			if( !this.haze( p.x, p.y, p.z + b.getEyeHeight() ) ) return;
			this.smellAt = t;
			this.play.notice( 'You smell marsh gas' );
		}
		// The haze with the eye at world point x,y,z (index.html; js/render.js, fogNow): Haze in the gas, else 0.
		haze(x,y,z) {
			for( let v of this.now().volumes ) if( v.inGas( x, y, z ) ) return Haze;
			return 0;
		}

		// ---------- drawing ----------
		// Each volume with gas near the eye and in view, in the area drawn: its mesh (made once: mesh), its
		// level; the screen copied first (GasDraw.begin), only when one is.
		draw(r) {
			let play = this.play;
			if( r.world !== play.world ) return;
			let g = this.now(), body = play.body, me = body.pos, w = g.world, d = null, n = 0, ez = me.z + body.getEyeHeight(), inside = null;
			for( let v of g.volumes ) {
				if( v.amount <= 0 ) continue;
				if( me.x < v.x0-Drawn || me.x > v.x1+1+Drawn || me.y < v.y0-Drawn || me.y > v.y1+1+Drawn || me.z < v.z0-Drawn || me.z > v.z1+1+Drawn ) continue;
				if( !d ) { if( !this.drawer ) this.drawer = new GasDraw( r.gl ); d = this.drawer; d.look( r ); }
				// The eye in its gas: the whole view ripples and swirls (full). A box's far faces don't do it: the walls
				// round one, nearer, hide them (Ken, 10 Dec 2026, in a cistern's zone: "this just isn't any sign that
				// this gas area has the effects you described").
				if( !inside && v.inGas( me.x, me.y, ez ) ) { inside = v; d.lookAll(); }
				if( !d.inView( v ) ) continue;
				if( n < d.shown.length ) d.shown[n] = v; else d.shown.push( v );	// grows to the most ever shown, never shrinks: no allocation once there
				n += 1;
			}
			if( !n && !inside ) return;
			d.begin( r );
			// The eye in gas: the whole view first, then the screen copied again, so the box's faces round the eye (its
			// far ones, the edge of the gas) show over it, swirling (Ken, 10 Dec 2026: "when I'm inside of the box I want
			// to see the inside faces as well so that I can know where the edge of the effect is"). Drawn after, the
			// whole view hid them.
			if( inside ) { d.full( w.cellLight( inside.cells[ max( 0, inside.n-1 ) ], d.light ), inside.kind == 'box' ? InsideBoxTint : InsideTint ); d.copy(); }
			// Farthest first, the screen copied again before each after the first, so a nearer one ripples and tints the gas
			// past it too, never the other way (Ken, 14 Dec 2026, in a zone's edge with another ahead: "it's probably some sort
			// of translucency sorting problem": each draws the screen as copied under it, so one drawn later, though farther,
			// painted over the nearer). The one the eye is in is 0 away: last. An insertion sort: a few, nothing allocated.
			let far = (v) => hypot( max( v.x0 - me.x, 0, me.x - v.x1 - 1 ), max( v.y0 - me.y, 0, me.y - v.y1 - 1 ), max( v.level - ez, 0, ez - v.z1 - 1 ) );
			for( let k=1 ; k<n ; ++k ) {
				let v = d.shown[k], f = far( v ), j = k-1;
				while( j >= 0 && far( d.shown[j] ) < f ) { d.shown[j+1] = d.shown[j]; --j; }
				d.shown[j+1] = v;
			}
			for( let k=0 ; k<n ; ++k ) {
				let v = d.shown[k];
				d.shown[k] = null;
				if( k > 0 ) d.copy();	// what's drawn so far, the farther gas in it, under this one
				if( !v.mesh ) v.mesh = d.mesh( v );
				let i = v.cells[ max( 0, v.n-1 ) ];	// its light: its lowest block in gas's
				d.volume( v, w.cellLight( i, d.light ), me.x, me.y, ez );
			}
			d.end();
		}
	}

	// A volume's mesh (its own buffer, made once): a room's, a quad over each of its columns, at the level
	// (aPos.z -1), with the column's floor and ceiling's top (aSpan); a box's, its six faces, from its level
	// (0) to its top (1), the underside at the level, each wound counterclockwise seen from outside (in the
	// world's x, y, z), so to GL they're front faces: volume culls back faces to draw the near ones only, front
	// faces to draw the far ones (from inside).
	//
	// The ripple (above) needs the world as drawn before the gas: begin copies the screen into a texture (unit
	// TexScene), only the part the gas in view covers on it (inView's rect, past it by the most the ripple
	// pulls aside), sized to the drawing buffer. The ripples and swirls read a noise made once (unit TexNoise).
	let TexScene = 3, TexNoise = 4;	// texture units: js/render.js uses 0 to 2
	class GasDraw {
		constructor(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( vertex, gl.VERTEX_SHADER ).fetch( fragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uFogColor', 'uFogRange', 'uBright', 'uLight', 'uColour', 'uGlow', 'uTime', 'uTint', 'uSwirl', 'uWarp', 'uWarpNear', 'uScreen', 'uScene', 'uNoise', 'uLevel', 'uTop', 'uFull', 'uSolid', 'uSolidColour' ] ) {
				this[u] = gl.getUniformLocation( p, u );
				if( this[u] === null ) throw new Error( 'GasDraw: the gas shader has no uniform '+u+' (js/gas.js, vertex, fragment): used, or optimised away?' );
			}
			for( let a of [ 'aPos', 'aSpan' ] ) this[a] = gl.getAttribLocation( p, a );
			gl.useProgram( p );
			gl.uniform1i( this.uScene, TexScene );
			gl.uniform1i( this.uNoise, TexNoise );
			this.light = [ 0, 0, 0 ];
			this.shown = [];						// the volumes in view this frame (Gas.draw)
			this.m = new Float32Array( 16 );		// projection times view, this frame (look)
			this.rect = new Float64Array( 4 );		// the screen the gas in view covers, NDC: x0, y0, x1, y1 (inView)
			this.scene = gl.createTexture(); this.sceneW = 0; this.sceneH = 0;
			this.noise = this.makeNoise();
			// The whole view's quad (full), made once: two triangles over the screen, its span unused.
			this.screenQuad = gl.createBuffer();
			gl.bindBuffer( gl.ARRAY_BUFFER, this.screenQuad );
			gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( [ -1,-1,0,0,0, 1,-1,0,0,0, 1,1,0,0,0, -1,-1,0,0,0, 1,1,0,0,0, -1,1,0,0,0 ] ), gl.STATIC_DRAW );
		}
		// The whole view as in the gas (the eye in a volume's: everything round one ripples and swirls, not only what's
		// past its sheet or faces), lit by its light. Over all drawn, so no depth test.
		full(light,tint) {
			let gl = this.gl;
			gl.uniform3fv( this.uLight, light );
			gl.uniform1f( this.uTint, tint );
			gl.uniform1f( this.uSolid, 0 );
			gl.uniform1f( this.uFull, 1 );
			gl.disable( gl.CULL_FACE );
			gl.disable( gl.DEPTH_TEST );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.screenQuad );
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, 20, 0 );
			gl.vertexAttribPointer( this.aSpan, 2, gl.FLOAT, false, 20, 12 );
			gl.drawArrays( gl.TRIANGLES, 0, 6 );
			gl.enable( gl.DEPTH_TEST );
			gl.uniform1f( this.uFull, 0 );
		}
		// The screen under the gas in view (rect) copied into the scene's texture (unit TexScene, bound by begin).
		copy() {
			let gl = this.gl, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
			let q = this.rect, pad = Warp*H + 2;	// past the gas by the most the ripple pulls aside (wob at most 1)
			let x0 = max( 0, floor( ( q[0]+1 )/2*W - pad ) ), y0 = max( 0, floor( ( q[1]+1 )/2*H - pad ) );
			let x1 = min( W, Math.ceil( ( q[2]+1 )/2*W + pad ) ), y1 = min( H, Math.ceil( ( q[3]+1 )/2*H + pad ) );
			gl.activeTexture( gl.TEXTURE0 + TexScene );
			if( x1 > x0 && y1 > y0 ) gl.copyTexSubImage2D( gl.TEXTURE_2D, 0, x0, y0, x0, y0, x1-x0, y1-y0 );
			gl.activeTexture( gl.TEXTURE0 );
		}
		// The whole screen to be copied (the eye in gas: full).
		lookAll() { let q = this.rect; q[0] = q[1] = -1; q[2] = q[3] = 1; }
		// The noise (made once): NoiseSize square, four channels of it, each smoothed (so the ripples and
		// swirls flow, read with LINEAR between its texels), tiling (REPEAT).
		makeNoise() {
			let gl = this.gl, N = NoiseSize, raw = new Float32Array( N*N*4 ), out = new Uint8Array( N*N*4 ), seed = 9127;
			for( let k=0 ; k<raw.length ; ++k ) { seed = ( seed*1103515245 + 12345 ) & 0x7fffffff; raw[k] = seed/0x7fffffff; }
			let lo = [ 1, 1, 1, 1 ], hi = [ 0, 0, 0, 0 ], sm = new Float32Array( raw.length );
			for( let y=0 ; y<N ; ++y ) for( let x=0 ; x<N ; ++x ) for( let c=0 ; c<4 ; ++c ) {
				let sum = 0;
				for( let dy=-1 ; dy<=1 ; ++dy ) for( let dx=-1 ; dx<=1 ; ++dx ) sum += raw[ ( ((y+dy+N)%N)*N + (x+dx+N)%N )*4 + c ] * ( dx || dy ? ( dx && dy ? 1 : 2 ) : 4 );
				let v = sm[ (y*N+x)*4 + c ] = sum/16;
				lo[c] = min( lo[c], v ); hi[c] = max( hi[c], v );
			}
			for( let k=0 ; k<sm.length ; ++k ) { let c = k & 3; out[k] = Math.round( 255*( sm[k] - lo[c] )/( hi[c] - lo[c] ) ); }	// stretched to the whole range again
			// Its blue, the swirls' phase (fragment), made even: each texel by its rank, so every phase is as common as
			// any other, and the swirls, cycling, are as thick on the whole at every moment: no pulsing (Ken, 10 Dec 2026).
			let order = Array.from( { length: N*N }, (_,i) => i ).sort( (a,b) => sm[a*4+2] - sm[b*4+2] );
			order.forEach( (i,rank) => { out[i*4+2] = Math.floor( 256*( rank + 0.5 )/( N*N ) ); } );
			let t = gl.createTexture();
			gl.activeTexture( gl.TEXTURE0 + TexNoise );
			gl.bindTexture( gl.TEXTURE_2D, t );
			gl.texImage2D( gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, out );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT );
			gl.activeTexture( gl.TEXTURE0 );
			return t;
		}
		// This frame's view (render's projection times its view), and nothing in view yet.
		look(render) {
			mat4.multiply( render.projMatrix, render.viewMatrix, this.m );
			let q = this.rect;
			q[0] = q[1] = Infinity; q[2] = q[3] = -Infinity;
		}
		// Whether volume v's gas is in view: its bounds (a room's, its sheet at its level; a box's, from its
		// level up) not all past one side of the view. In view, the screen it covers is added to rect (all of
		// it, if a corner is behind the eye).
		inView(v) {
			let m = this.m, q = this.rect, all = 63;
			let za = v.level, zb = v.kind == 'room' ? v.level : v.z1+1, behind = false;
			let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
			for( let c=0 ; c<8 ; ++c ) {
				let x = c & 1 ? v.x1+1 : v.x0, y = c & 2 ? v.y1+1 : v.y0, z = c & 4 ? zb : za;
				let cx = m[0]*x + m[4]*y + m[8]*z + m[12], cy = m[1]*x + m[5]*y + m[9]*z + m[13];
				let cz = m[2]*x + m[6]*y + m[10]*z + m[14], cw = m[3]*x + m[7]*y + m[11]*z + m[15];
				all &= ( cx < -cw ? 1 : 0 ) | ( cx > cw ? 2 : 0 ) | ( cy < -cw ? 4 : 0 ) | ( cy > cw ? 8 : 0 ) | ( cz < -cw ? 16 : 0 ) | ( cz > cw ? 32 : 0 );
				if( cw <= 0.01 ) { behind = true; continue; }
				let nx = cx/cw, ny = cy/cw;
				x0 = min( x0, nx ); y0 = min( y0, ny ); x1 = max( x1, nx ); y1 = max( y1, ny );
			}
			if( all ) return false;
			if( behind ) { x0 = y0 = -1; x1 = y1 = 1; }
			q[0] = min( q[0], x0 ); q[1] = min( q[1], y0 ); q[2] = max( q[2], x1 ); q[3] = max( q[3], y1 );
			return true;
		}
		mesh(v) {
			let out = [];
			let quad = (a,b,c,e,span) => { for( let p of [ a, b, c, a, c, e ] ) out.push( p[0], p[1], p[2], span[0], span[1] ); };
			if( v.kind == 'room' ) {
				for( let [k,[feet,top]] of v.cols ) {
					let x = floor( k/65536 ), y = k - x*65536, s = [ feet, top+1 ];
					quad( [ x, y, -1 ], [ x+1, y, -1 ], [ x+1, y+1, -1 ], [ x, y+1, -1 ], s );
				}
			}
			else {	// each face counterclockwise seen from outside, in the world (volume culls by it)
				// span: [ the axis the face is square to (0 x, 1 y, 2 z), 0 ], so its swirls lie square on it (vPlane)
				let x0 = v.x0, y0 = v.y0, x1 = v.x1+1, y1 = v.y1+1, X = [ 0, 0 ], Y = [ 1, 0 ], Z = [ 2, 0 ];
				quad( [ x0, y0, 0 ], [ x0, y1, 0 ], [ x1, y1, 0 ], [ x1, y0, 0 ], Z );		// its underside, at the level
				quad( [ x0, y0, 1 ], [ x1, y0, 1 ], [ x1, y1, 1 ], [ x0, y1, 1 ], Z );		// its top
				quad( [ x0, y0, 0 ], [ x1, y0, 0 ], [ x1, y0, 1 ], [ x0, y0, 1 ], Y );		// its sides: -y, +y, -x, +x
				quad( [ x0, y1, 0 ], [ x0, y1, 1 ], [ x1, y1, 1 ], [ x1, y1, 0 ], Y );
				quad( [ x0, y1, 0 ], [ x0, y0, 0 ], [ x0, y0, 1 ], [ x0, y1, 1 ], X );
				quad( [ x1, y0, 0 ], [ x1, y1, 0 ], [ x1, y1, 1 ], [ x1, y0, 1 ], X );
			}
			let gl = this.gl, buffer = gl.createBuffer();
			gl.bindBuffer( gl.ARRAY_BUFFER, buffer );
			gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( out ), gl.STATIC_DRAW );
			return { buffer: buffer, n: out.length/5 };
		}
		// The gas's state for the frame, and the screen under the gas in view copied (above).
		begin(render) {
			let gl = this.gl, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			setBright( gl, this.uBright, render );
			gl.uniform3fv( this.uColour, SheetColour );
			gl.uniform1f( this.uGlow, SheetGlow );
			gl.uniform1f( this.uTime, gameTime() % 1000 );
			gl.uniform2f( this.uSwirl, SwirlLeast, SwirlMost );
			gl.uniform2f( this.uWarp, Warp*H/W, Warp );
			gl.uniform1f( this.uWarpNear, WarpNear );
			gl.uniform2f( this.uScreen, 1/W, 1/H );
			gl.uniform1f( this.uFull, 0 );
			gl.uniform3fv( this.uSolidColour, SolidColour );
			gl.activeTexture( gl.TEXTURE0 + TexNoise );
			gl.bindTexture( gl.TEXTURE_2D, this.noise );
			gl.activeTexture( gl.TEXTURE0 + TexScene );
			gl.bindTexture( gl.TEXTURE_2D, this.scene );
			if( W != this.sceneW || H != this.sceneH ) {	// made, or the screen resized: allocated again (only then)
				gl.texImage2D( gl.TEXTURE_2D, 0, gl.RGB, W, H, 0, gl.RGB, gl.UNSIGNED_BYTE, null );
				gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR );
				gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR );
				gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
				gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
				this.sceneW = W; this.sceneH = H;
			}
			this.copy();
			this.blend = gl.isEnabled( gl.BLEND );
			gl.disable( gl.BLEND );		// it draws the world behind it, rippled, and its green over it: all of the pixel
			gl.depthMask( false );
			gl.enableVertexAttribArray( this.aPos );
			gl.enableVertexAttribArray( this.aSpan );
		}
		// Volume v drawn, in its light, the eye at ex,ey,ez: a room's sheet from either side; a box's near faces
		// (outside it), or its far ones (the eye in it: the gas between it and the world past them).
		volume(v,light,ex,ey,ez) {
			let gl = this.gl, level = v.level + ( v.level <= v.z0 ? 0.02 : 0 );	// full, just off the floor it rests on
			gl.uniform3fv( this.uLight, light );
			gl.uniform1f( this.uLevel, level );
			gl.uniform1f( this.uTop, v.z1+1 );
			gl.uniform1f( this.uTint, v.kind == 'room' ? SheetTint : BoxTint );
			gl.uniform1f( this.uSolid, v.kind == 'box' && SolidBoxes ? 1 : 0 );
			if( v.kind == 'room' ) gl.disable( gl.CULL_FACE );
			else {
				let inside = ex >= v.x0 && ex <= v.x1+1 && ey >= v.y0 && ey <= v.y1+1 && ez >= level && ez <= v.z1+1;
				gl.enable( gl.CULL_FACE );
				gl.cullFace( inside ? gl.FRONT : gl.BACK );	// the mesh is wound counterclockwise from outside, so GL's front faces are its outward ones: outside, the near faces are kept; inside, the far ones (Ken, 10 Dec 2026: "no face is drawing in front of me")
			}
			gl.bindBuffer( gl.ARRAY_BUFFER, v.mesh.buffer );
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, 20, 0 );
			gl.vertexAttribPointer( this.aSpan, 2, gl.FLOAT, false, 20, 12 );
			gl.drawArrays( gl.TRIANGLES, 0, v.mesh.n );
		}
		end() {
			let gl = this.gl;
			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aSpan );
			gl.enable( gl.CULL_FACE );
			gl.cullFace( gl.BACK );
			gl.depthMask( true );
			if( this.blend ) gl.enable( gl.BLEND );
		}
	}

	return {
		Gas: Gas,
	};
});
