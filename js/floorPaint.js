Module.add('floorPaint',function() {

	// Drawing on floors and walls with bone meal (Ken, 2 Dec 2026: "drawing is meant to be fine
	// work. you can draw any arbitrary shape leaving yourself arrows, notes, anything. maybe
	// summoning at some point"; 3 Dec 2026: "you can draw on walls as well. it just so happens that
	// tapping for moss also works, but those are taps on certain blocks only. otherwise tapping
	// makes a dot on the wall"). Fine strokes of pale bone-meal dust, like chalk, on any solid
	// block's top or side face, at a resolution well finer than a block.
	//
	//   - The gesture (js/touchControls.js routes it): in Use mode with bone meal held (active),
	//     every touch on the world is the pen's, and none moves or looks (Ken, 2 Dec 2026, w3:
	//     "let's just make look and move not happen when drawing. if you put bone meal in Use mode,
	//     you can draw, and must leave use mode to look and move"). One that goes down (press) and
	//     moves past the tap's slop draws along the finger's path (drag) wherever it's on a face
	//     one can paint (a floor's top or a wall's side, with open air before it) within PaintReach,
	//     following the ray's hit from block to block; up (release) ends the stroke. Onto a face at
	//     right angles (floor to wall, wall round a corner, over a ledge's lip) within JoinGap of
	//     their shared edge, the line goes on over that edge, the shortest way across it as if the
	//     two faces were unfolded flat (across); onto a parallel face (a floor a level up or down,
	//     the facing wall), or farther, it starts a new line there. Off a face or out of reach the
	//     pen lifts, and goes on where the finger comes back onto one.
	//   - A touch that doesn't move past the slop is a tap (js/play.js, use): on a block bone meal
	//     can grow moss on (Vegetates, with its twin beside it, within its reach) it grows moss;
	//     anywhere else on a face in reach it leaves one dot of chalk (dot), DotRadius round (12 cm
	//     across), for a twentieth of its ink's metres (Inks): 20 dots a bone meal.
	//   - The masks (Ken, 2 Dec 2026, w1: "16x16 is enough"): each painted face has a
	//     MaskSize x MaskSize mask, with a border of Pad texels round it (Cell across in all), kept
	//     in masks (a Map by key: the block's World.index and the face), made only when a dab's dust
	//     first reaches that face. Each texel holds how far its middle lies inside the line's rim (a
	//     distance field: negative outside it), so linear filtering between texels puts the rim
	//     where it truly is, even with a line only 1.3 texels wide. A stroke is round dabs
	//     (DabRadius) every DabStep along the path, each texel keeping the most any dab gave it (the
	//     union of the dabs), so a line is even and smooth however slowly or quickly it's drawn. A
	//     dab lies in its face's plane, and reaches the faces in that plane round it; the border
	//     holds the field just past the face's edges, as the neighbours' own texels there do, so
	//     the filtering at an edge blends both sides alike: no seam, and nothing read from the next
	//     cell of the atlas. Where a face meets one at right angles the dust stops at the edge, as
	//     chalk would, and a line crossing it dabs the edge on both.
	//   - A face's plane: its face f (FaceAxis, FaceSign: 0 +x, 1 -x, 2 +y, 3 -y, 4 top; a ceiling,
	//     5, is never drawn on), and c, where the plane lies along that axis; a point on it is u, v,
	//     its world coordinates along FaceU and FaceV, the mask's columns and rows.
	//   - Chalk (Ken, 2 Dec 2026, w2: "chalk"): the dust thins over Soft either side of the rim,
	//     and a faint grain (Grain, a fixed hash of where it lies, so a drawing always looks the
	//     same) speckles it and roughens its rim near the eye, fading by GrainFar.
	//   - The cost: one bone meal (one of its ink: Inks) for each metres of line drawn, and a twentieth of that for a
	//     dot; what's paid for and not yet drawn (dust) carries to the next stroke. With none left
	//     in the hand, the line stops and a notice says so.
	//   - Drawing (Renderer.drawPaint): a quad Lift out from each painted face, textured from one
	//     atlas texture holding a Cell for each painted face, filtered linearly, lit as the face is
	//     lit (World.vertexColor), and by a town's magic sun as the face is (js/sun.js: a uniform,
	//     so nothing is rebuilt as it moves; Ken, 3 Dec 2026, s3), and fading into the fog. A changed mask rewrites only its own cell
	//     (texSubImage2D); the quads' buffer is rebuilt only when a face is first painted, a
	//     painted face goes, or the light near one changes (blockChanged). With nothing painted it
	//     costs nothing, and once painted it allocates nothing each frame.
	//   - A block that is dug away, or a face covered (no open air before it now), loses its dust:
	//     the dust lay on it (blockChanged).
	//   - Not saved: like grown moss, drawings last till the dungeon is built again.

	let MaskSize = 16;			// texels across a face (Ken, 2 Dec 2026, w1: "16x16 is enough"): 6 cm a texel, the field between them filtered
	let Pad = 1;				// texels of border round each mask: the field just past the face's edges, for the filtering there
	let Cell = MaskSize + 2*Pad;	// texels across a mask, and its cell in the atlas
	let PaintReach = 4;			// m from the eye along the ray, to where the finger draws
	// The inks (Ken, 8 Dec 2026: "would it be too complicated to let the player draw symbols with salt just as
	// well as with bone meal, and then have such locations stop the motion of slugs and oozes?"): what's held
	// that draws, each its own FloorPaint (Pens): dust, its colour and how opaque it lies thickest; metres, m
	// of line one draws (a dot a twentieth of that: 20 dots one); out, the notice when the hand runs
	// out; bars, its dust bars a slug or an ooze from the cell before each face it lies on (barred:
	// js/monsters.js, salty).
	let Inks = {
		'bone meal': { dust: [ 0.99, 0.98, 0.95, 0.92 ], metres: 3, out: 'Out of bone meal: the line ends here', bars: false },	// near white bone dust, barely see-through (Ken, 2 Dec 2026: "should look whiter")
		salt: { dust: [ 0.9, 0.95, 1, 0.97 ], metres: 3, out: 'Out of salt: the line ends here', bars: true },	// a cool white, crystals' (js/play.js, the salt's sprite)
	};
	let SpillRadius = 0.16;	// m: a thrown handful's patch on the floor where it lands (spill)
	let JoinGap = 0.5;			// m: a drag from one face onto one at right angles goes on over their edge if each point is within this of it
	let DabRadius = 0.04;		// m: the line's half width, to the middle of its rim (about 8 cm wide, 1.3 texels; Ken, w4)
	let Soft = 0.012;			// m either side of the rim over which the dust thins to none: the chalk's soft edge
	let FieldOut = 0.11;		// m outside the rim a dab's field is kept: the texels filtering blends (1 texel off, 1.4 diagonally) where the dust thins must all hold true distances
	let FieldScale = 255/(DabRadius+FieldOut);	// a mask's byte per m of field: 0 is FieldOut or more outside the rim, 255 a dab's middle
	let Grain = 0.15;		// how much of the dust a grain may take (halved, Ken, 2 Dec 2026: "drawing with bone meal should look whiter")
	let GrainRough = 0.008;		// m a grain moves the rim in or out
	let GrainPerMetre = 128;	// grains across a metre (8 a texel)
	let GrainNear = 2, GrainFar = 6;	// m from the eye the grain starts fading, and is gone: further, grains smaller than a pixel would shimmer
	let DotRadius = 0.06;		// m: a tap's dot's radius (12 cm across): a lone dab as fine as a line's would fall between the texels' middles, and filter faint
	let Overrun = Pad/MaskSize;	// m a line over an edge goes on past it on each face (dabbed, not paid for): the border then holds what a line going on would, and the edge filters as unbroken as the line
	let DabStep = DabRadius/4;	// m between dabs along a stroke (1 cm), so they overlap into a smooth line: the field between two dabs dips under 1 mm
	let Lift = 0.01;			// m out from the face the dust is drawn, so it doesn't fight the face itself for depth
	let AtlasStart = 256;		// px across the mask atlas to start (196 cells); it doubles when full
	let AtlasMax = 2048;		// px across at most (12769 painted faces): every WebGL has at least this
	let Floats = 13;			// a vertex: x, y, z, u, v, the light's r, g, b, the grain's place on the face, and the face's way out (for the sun)
	let LitSmooth = 0, LitFull = 2;	// World.vertexColor's modes (js/world.js, LIT_SMOOTH, LIT_FULL)

	// The faces one draws on (a ceiling, 5, is never drawn on): the axis each faces along, which
	// way, and the two axes across it (a mask's columns and rows).
	let Faces = 5, Top = 4;
	let FaceAxis = [ 0, 0, 1, 1, 2 ];
	let FaceSign = [ 1, -1, 1, -1, 1 ];
	let FaceU = [ 1, 1, 2, 2, 0 ];
	let FaceV = [ 2, 2, 0, 0, 1 ];
	let FaceN = [ [1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1] ];
	let QuadCorner = [ 0,0, 1,0, 1,1, 0,1 ];	// a quad's corners, du, dv across the face

	let vertexSource = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		attribute vec3 aPos;
		attribute vec2 aTexCoord;
		attribute vec3 aLight;
		attribute vec2 aGrain;
		attribute vec3 aNormal;		// the face's way out
		varying vec2 vTexCoord;
		varying vec3 vLight;
		varying vec3 vSun;
		varying float vDist;
		varying vec2 vWorld;
		SUNLIGHT
		void main() {
			vec4 viewPos = uViewMatrix * vec4( aPos, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vTexCoord = aTexCoord;
			vLight = aLight;
			vDist = length( viewPos.xyz );
			vWorld = aGrain;
			vSun = sunLight( aPos, aNormal );	// a town's magic sun, as on the face it lies on (js/sun.js; none in a dungeon): at its corners, a quad being small beside the sun's reach
		}
	`.replace( 'SUNLIGHT', SunLightSource );
	let fragmentSource = `
		precision highp float;
		uniform sampler2D uMask;
		uniform vec4 uDust;			// the dust's colour, and how opaque it is where it lies thickest
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform vec4 uBright;
		uniform float uDarkSight;
		varying vec2 vTexCoord;
		varying vec3 vLight;
		varying vec3 vSun;
		varying float vDist;
		varying vec2 vWorld;
		BRIGHTEN
		// 0 to 1, fixed by p (Dave Hoskins's hash12, which needs no sin): the same grain wherever it's drawn.
		float hash( vec2 p ) {
			vec3 q = fract( vec3( p.xyx ) * 0.1031 );
			q += dot( q, q.yzx + 33.33 );
			return fract( ( q.x + q.y ) * q.z );
		}
		void main() {
			float field = texture2D( uMask, vTexCoord ).a * ${(1/FieldScale*255).toFixed(6)} - ${FieldOut.toFixed(6)};	// m inside the rim, filtered (FieldScale)
			float g = ( hash( floor( vWorld * ${GrainPerMetre.toFixed(1)} ) ) - 0.5 ) * clamp( ( ${GrainFar.toFixed(2)} - vDist ) / ${(GrainFar-GrainNear).toFixed(2)}, 0.0, 1.0 );	// a grain, -0.5 to 0.5, none far off
			float m = smoothstep( -${Soft.toFixed(6)}, ${Soft.toFixed(6)}, field + g * ${GrainRough.toFixed(6)} ) * ( 1.0 - ${Grain.toFixed(3)} * ( 0.5 + g ) );
			if( m < 0.01 ) discard;
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );	// linear, as the blocks' (js/render.js)
			vec3 light = uDarkSight > 0.0 ? max( vLight, vec3( 0.55 * clamp( 1.0 - vDist / uDarkSight, 0.0, 1.0 ) ) ) : vLight;	// as the blocks see in the dark
			light += vSun;	// and the sun's added, as on the blocks (js/render.js)
			gl_FragColor = vec4( mix( uDust.rgb * brighten( light, uBright ), uFogColor, fog ), m * uDust.a );
		}
	`.replace( 'BRIGHTEN', BrightenSource );	// as bright as the face under it (js/render.js)

	let Corner = new Float32Array(16);	// World.vertexColor's out, for a quad's four corners
	let Spot = new Float64Array(3);		// a quad's corner, in the world

	// A point on a face's plane: on (whether it's there at all), f, c, u, v (see the plane, above).
	let facePoint = () => ({ on: false, f: 0, c: 0, u: 0, v: 0 });

	class FloorPaint {
		// render: the Renderer (or a Test Box's stand-in in Node, never drawn); world: the World;
		// play: the Play whose hand holds the ink; name, the ink's (Inks). Pens makes one of each.
		constructor(render,world,play,name) {
			if( !Inks[name] ) throw new Error( 'FloorPaint: no ink "'+name+'" (Inks, js/floorPaint.js): '+Object.keys( Inks ).join(', ') );
			Object.assign( this, { render: render, world: world, play: play, name: name, ink: Inks[name] } );
			this.barred = this.ink.bars ? new Map() : null;	// World.index of a cell → its faces with this dust before it (bars)
			this.barredVersion = 0;		// counts the changes to barred: the monsters' routes plan again (js/monsters.js)
			this.masks = new NativeMap();	// key (World.index*6 + face) → { x, y, z, f, c, bi, bj, key, cell, mask, dirty, gone }
			this.side = AtlasStart;		// px across the atlas
			this.next = 0;				// the next cell never given out
			this.free = [];				// cells given back (a painted face gone)
			this.dirty = [];			// masks changed since the atlas last heard
			this.quadsDirty = false;	// the quads' buffer needs building again
			this.lanternSeen = -1;		// the world's lanternVersion the quads were lit by (buildQuads)
			this.dust = 0;				// m of line paid for, not yet drawn
			// The stroke under way: whether a press began it, where the press went down (off: off a
			// face or out of reach), the last point drawn (off: the pen is lifted), whether it has
			// begun, and whether it ran out of bone meal. hit: the ray's last hit (faceHit).
			this.pressed = false;
			this.down = facePoint();
			this.last = facePoint();
			this.hit = facePoint();
			this.drawing = false;
			this.stopped = false;
			this.block = new Int32Array(3);		// a face's block, worked out (blockOf)
			this.from = new Float64Array(3);	// a line over an edge: its two ends, and where it crosses (across)
			this.to = new Float64Array(3);
			this.edge = new Float64Array(3);
			this.gl = null;				// made at the first draw: a Test Box run in Node never draws (tools/box.js)
		}

		// ---------- the gesture ----------
		// Whether the pen has the touches on the world: Use mode, with its ink in the hand. Then
		// none moves or looks (Ken, 2 Dec 2026, w3; js/touchControls.js).
		active() {
			let p = this.play;
			return p.useMode && !!p.held && p.held.name == this.name;
		}
		// A touch went down at the screen point x,y: true if the pen is active, and the touch is the
		// pen's, wherever it went down (on a face in reach, its line starts there); false, it's the
		// touch's own (moving, looking, a tap).
		press(x,y) {
			let [o,d] = this.play.rayAt( x, y );
			return this.pressRay( o, d );
		}
		pressRay(o,d) {
			this.release();
			if( !this.active() ) return false;
			this.faceHit( o, d, this.down );	// off: the line starts where the finger comes onto a face in reach
			this.pressed = true;
			return true;
		}
		// The pen's touch, past a tap's slop, is at x,y: the line goes on to there.
		drag(x,y) {
			let [o,d] = this.play.rayAt( x, y );
			this.dragRay( o, d );
		}
		dragRay(o,d) {
			if( !this.pressed ) throw new Error( 'FloorPaint.drag: no press began this stroke (press first, as js/touchControls.js does)' );
			if( this.stopped ) return;
			if( !this.drawing ) {
				this.drawing = true;
				if( this.down.on && !this.start( this.down ) ) return;
			}
			let q = this.hit, l = this.last;
			if( !this.faceHit( o, d, q ) ) { l.on = false; return; }	// lifted: off a face or out of reach, till the finger comes back onto one
			if( !l.on ) { this.start( q ); return; }	// back on a face: a new line from here
			if( l.f == q.f && l.c == q.c ) { this.line( l.f, l.c, l.u, l.v, q.u, q.v ); return; }
			if( FaceAxis[l.f] != FaceAxis[q.f] && this.across( l, q ) ) return;
			this.start( q );	// a parallel face (a level up or down, the facing wall), or one far from the edge: a new line
		}
		// The touch is up: the stroke is over.
		release() {
			this.pressed = false;
			this.down.on = false;
			this.last.on = false;
			this.drawing = false;
			this.stopped = false;
		}
		// A tap (js/play.js, use) along the ray from o along d: one dot of dust where it hits a face
		// one can paint within PaintReach, for a twentieth of its ink (Ken, 3 Dec 2026: "otherwise tapping makes a
		// dot on the wall"). False if there's no such face there.
		dot(o,d) {
			let q = this.hit;
			if( !this.faceHit( o, d, q ) ) return false;
			let cost = this.ink.metres/20;	// 20 dots an ink's worth
			if( this.dust < cost && !this.spend() ) return true;	// it said why
			this.dust -= cost;
			this.dab( q.f, q.c, q.u, q.v, DotRadius );
			return true;
		}
		// A line begins at p: its first dab. False if there's no bone meal to draw it with.
		start(p) {
			if( !( this.dust > 0 ) && !this.spend() ) return false;
			this.dab( p.f, p.c, p.u, p.v );
			this.penAt( p.f, p.c, p.u, p.v );
			return true;
		}
		// The pen is at u,v on the plane f,c.
		penAt(f,c,u,v) {
			let l = this.last;
			l.on = true; l.f = f; l.c = c; l.u = u; l.v = v;
		}
		// The line from au,av to bu,bv on the plane f,c: dabs every DabStep or less, paid for as it
		// goes. False if it ran out of bone meal on the way.
		line(f,c,au,av,bu,bv) {
			let len = Math.hypot( bu-au, bv-av );
			let n = Math.max( 1, Math.ceil( len/DabStep ) ), step = len/n;
			for( let k=1 ; k<=n ; ++k ) {
				if( this.dust < step - 1e-9 && !this.spend() ) return false;
				this.dust -= step;
				let s = k/n, u = au+(bu-au)*s, v = av+(bv-av)*s;
				this.dab( f, c, u, v );
				this.penAt( f, c, u, v );
			}
			return true;
		}
		// From point l on one face to q on a face at right angles to it: if each is within JoinGap of
		// the line where their planes meet, the line goes over that edge, crossing it where the two
		// faces unfolded flat would put a straight line, and true; else false (a new line).
		across(l,q) {
			let a1 = FaceAxis[l.f], a2 = FaceAxis[q.f], k = 3 - a1 - a2;
			let P = this.from, Q = this.to, E = this.edge;
			P[a1] = l.c; P[FaceU[l.f]] = l.u; P[FaceV[l.f]] = l.v;
			Q[a2] = q.c; Q[FaceU[q.f]] = q.u; Q[FaceV[q.f]] = q.v;
			let dp = Math.abs( P[a2] - q.c ), dq = Math.abs( Q[a1] - l.c );	// m from each to the edge, on its own face
			if( dp > JoinGap || dq > JoinGap ) return false;
			E[a1] = l.c; E[a2] = q.c;
			E[k] = dp+dq > 0 ? P[k] + (Q[k]-P[k])*dp/(dp+dq) : P[k];
			let f = l.f, c = l.c;
			if( !this.line( f, c, P[FaceU[f]], P[FaceV[f]], E[FaceU[f]], E[FaceV[f]] ) ) return true;
			this.overrun( f, c, a2, Math.sign( q.c - P[a2] ) );
			f = q.f; c = q.c;
			let eu = E[FaceU[f]], ev = E[FaceV[f]];
			this.dab( f, c, eu, ev );	// the edge on this face too: it was paid for on the other
			this.overrun( f, c, a1, Math.sign( l.c - Q[a1] ) );
			this.penAt( f, c, eu, ev );
			this.line( f, c, eu, ev, q.u, q.v );
			return true;
		}
		// From the edge this.edge on the plane f,c, dabs on past it Overrun along axis b, the way s
		// (-1 or 1; 0, it came along the edge: none).
		overrun(f,c,b,s) {
			if( !s ) return;
			let E = this.edge, U = FaceU[f], n = Math.ceil( Overrun/DabStep );
			for( let k=1 ; k<=n ; ++k ) {
				let o = s*Overrun*k/n;
				this.dab( f, c, E[U] + ( b == U ? o : 0 ), E[FaceV[f]] + ( b == U ? 0 : o ) );
			}
		}
		// One of the ink from the hand for its metres more of line (Inks); with none, the line stops and
		// a notice says so (false).
		spend() {
			let p = this.play, h = p.held;
			if( !h || h.name != this.name ) {
				this.stopped = true;
				p.notice( this.ink.out );
				return false;
			}
			h.count -= 1;
			if( !h.count ) p.held = null;	// Use mode goes off with it (Play.showHand); the dust paid for still draws
			this.dust += this.ink.metres;
			p.save();
			p.showHand();
			p.showPack();
			return true;
		}
		// Whether a ray from o along d hits, within PaintReach, a face one can paint: if so, out
		// (a facePoint; this.hit if none is given) is where (on), else it's off.
		faceHit(o,d,out=this.hit) {
			out.on = false;
			let hit = castRay( this.world, o, d, PaintReach );
			if( !hit || !hit.n ) return false;
			let n = hit.n, f = n[0] ? ( n[0] > 0 ? 0 : 1 ) : n[1] ? ( n[1] > 0 ? 2 : 3 ) : n[2] > 0 ? Top : -1;
			if( f < 0 || !this.paintable( hit.x, hit.y, hit.z, f ) ) return false;
			let a = FaceAxis[f], U = FaceU[f], V = FaceV[f];
			out.on = true;
			out.f = f;
			out.c = ( a == 0 ? hit.x : a == 1 ? hit.y : hit.z ) + ( FaceSign[f] > 0 ? 1 : 0 );
			out.u = o[U] + d[U]*hit.t;
			out.v = o[V] + d[V]*hit.t;
			return true;
		}
		// Whether face f of the block at x,y,z is one to paint: a whole solid block (no smaller
		// shape, as a chest's), not water, with open air before that face.
		paintable(x,y,z,f) {
			let n = FaceN[f];
			let b = this.world.getBlock( x, y, z ), a = this.world.getBlock( x+n[0], y+n[1], z+n[2] );
			return !b.passable && !b.isFluid && !b.isIndented && !b.transparent && a.passable && !a.isFluid;
		}
		// The key of face f of the block at x,y,z in masks.
		key(x,y,z,f) {
			return this.world.index( x, y, z )*6 + f;
		}
		// The block whose face f lies on plane c at bi,bj across it, into this.block.
		blockOf(f,c,bi,bj) {
			let B = this.block;
			B[FaceAxis[f]] = FaceSign[f] > 0 ? c-1 : c;
			B[FaceU[f]] = bi;
			B[FaceV[f]] = bj;
			return B;
		}

		// ---------- the masks ----------
		// A round dab of dust r across (DabRadius, a line's) at u,v on the plane f,c: its field goes into every mask on that plane
		// it reaches, border and all, and a face its dust itself reaches gets a mask if it has none.
		dab(f,c,u,v,r=DabRadius) {
			let reach = r + FieldOut + Pad/MaskSize;	// m: its field's reach, to a mask's border
			let shows = r + Soft;	// m: its dust's own reach
			let w = this.world;
			for( let bi=Math.floor(u-reach) ; bi<=Math.floor(u+reach) ; ++bi ) {
				for( let bj=Math.floor(v-reach) ; bj<=Math.floor(v+reach) ; ++bj ) {
					let B = this.blockOf( f, c, bi, bj ), x = B[0], y = B[1], z = B[2];
					let e = w.inside( x, y, z ) ? this.masks.get( this.key( x, y, z, f ) ) : undefined;
					if( !e ) {
						// No mask yet: its field may reach this face's border, but if no dust shows on
						// the face it needs none, and a face one can't paint (the floor under a wall, a
						// pit, a chest) takes none: the dab stops at its edge, as chalk would.
						let nu = u - Math.max( bi, Math.min( bi+1, u ) ), nv = v - Math.max( bj, Math.min( bj+1, v ) );
						if( Math.hypot( nu, nv ) >= shows ) continue;
						e = this.entry( x, y, z, f );
						if( !e ) continue;
					}
					this.stamp( e, (u-bi)*MaskSize + Pad, (v-bj)*MaskSize + Pad, r );
				}
			}
		}
		// A dab r across whose middle is at cx,cy in mask e's texels (border included; it may lie off
		// the face): each texel takes the dab's field at its middle, if that's more than it has (at
		// most 255, DabRadius inside the rim: deeper is all dust alike).
		stamp(e,cx,cy,r) {
			let out = (r+FieldOut)*MaskSize, P = Cell, changed = false;	// texels from the middle to where the field is lost
			let c0 = Math.max( 0, Math.floor(cx-out) ), c1 = Math.min( P-1, Math.floor(cx+out) );
			let r0 = Math.max( 0, Math.floor(cy-out) ), r1 = Math.min( P-1, Math.floor(cy+out) );
			for( let row=r0 ; row<=r1 ; ++row ) {
				for( let col=c0 ; col<=c1 ; ++col ) {
					let d = Math.hypot( col+0.5-cx, row+0.5-cy ) / MaskSize;	// m
					let v = Math.min( 255, Math.round( ( r - d + FieldOut )*FieldScale ) );
					if( v <= 0 ) continue;	// further than FieldOut outside its rim: the field there is none of its
					let k = row*P + col;
					if( e.mask[k] < v ) { e.mask[k] = v; changed = true; }
				}
			}
			if( changed && !e.dirty ) { e.dirty = true; this.dirty.push( e ); }
		}
		// The mask of face f of the block at x,y,z, made if it's a face one can paint not yet
		// painted; null if it isn't one.
		entry(x,y,z,f) {
			if( !this.paintable( x, y, z, f ) ) return null;
			let key = this.key( x, y, z, f );
			let e = this.masks.get( key );
			if( e ) return e;
			let a = FaceAxis[f], U = FaceU[f], V = FaceV[f], p = [ x, y, z ];
			e = { x: x, y: y, z: z, f: f, c: p[a] + ( FaceSign[f] > 0 ? 1 : 0 ), bi: p[U], bj: p[V], key: key, cell: this.cell(), mask: new Uint8Array( Cell*Cell ), dirty: true, gone: false };
			// Its border, and the texels next to it, lie under the borders and edges of the masks
			// round it on its plane: what those already hold there (dabs that came near before this
			// face had a mask) is its too, so the two sides of an edge filter alike.
			for( let dj=-1 ; dj<=1 ; ++dj ) {
				for( let di=-1 ; di<=1 ; ++di ) {
					if( !di && !dj ) continue;
					let nx = x + ( U == 0 ? di : V == 0 ? dj : 0 ), ny = y + ( U == 1 ? di : V == 1 ? dj : 0 ), nz = z + ( U == 2 ? di : V == 2 ? dj : 0 );
					let n = this.world.inside( nx, ny, nz ) ? this.masks.get( this.key( nx, ny, nz, f ) ) : undefined;
					if( n ) this.overlap( e, n, di, dj );
				}
			}
			this.masks.set( key, e );
			this.dirty.push( e );
			this.quadsDirty = true;
			this.bar( e, 1 );
			return e;
		}
		// The cell before mask e's face barred (one that bars: Inks), or no longer (by -1).
		bar(e,by) {
			if( !this.barred ) return;
			let n = FaceN[e.f], i = this.world.index( e.x+n[0], e.y+n[1], e.z+n[2] ), c = ( this.barred.get( i ) || 0 ) + by;
			if( c > 0 ) this.barred.set( i, c ); else this.barred.delete( i );
			this.barredVersion += 1;
		}
		// Whether this dust lies on a face of the cell at world x,y,z (ints), barring it (Inks, bars).
		bars(x,y,z) {
			return !!this.barred && this.world.inside( x, y, z ) && this.barred.has( this.world.index( x, y, z ) );
		}
		// A handful spilt (js/play.js, a throw of salt): a patch SpillRadius round on the floor under world
		// point p, free. Whether there was a floor there to take it.
		spill(p) {
			let x = Math.floor( p[0] ), y = Math.floor( p[1] ), z = Math.floor( p[2] - 0.05 );
			for( let k=0 ; k<3 && this.world.getBlock( x, y, z ).passable ; ++k ) z -= 1;	// down to the floor it lies on
			if( !this.paintable( x, y, z, Top ) ) return false;
			this.dab( Top, z+1, p[0], p[1], SpillRadius );
			return true;
		}
		// Mask e takes the most of its own and its neighbour n's (di,dj faces off) where they overlap.
		overlap(e,n,di,dj) {
			let S = MaskSize, P = Cell;
			let c0 = Math.max( 0, di*S ), c1 = Math.min( P-1, P-1+di*S );
			let r0 = Math.max( 0, dj*S ), r1 = Math.min( P-1, P-1+dj*S );
			for( let row=r0 ; row<=r1 ; ++row ) {
				for( let col=c0 ; col<=c1 ; ++col ) {
					let v = n.mask[ (row-dj*S)*P + col-di*S ], k = row*P + col;
					if( e.mask[k] < v ) e.mask[k] = v;
				}
			}
		}
		// A free cell in the atlas; the atlas doubles when it's full.
		cell() {
			if( this.free.length ) return this.free.pop();
			let per = Math.floor( this.side/Cell );
			if( this.next >= per*per ) {
				if( this.side*2 > AtlasMax ) throw new Error( 'FloorPaint: more than '+per*per+' painted faces, all the mask atlas holds at '+AtlasMax+' px (AtlasMax, js/floorPaint.js)' );
				// Each cell's place moves, so every cell is written again, and every quad's texture place.
				this.side *= 2;
				for( let e of this.masks.values() ) if( !e.dirty ) { e.dirty = true; this.dirty.push( e ); }
				this.quadsDirty = true;
			}
			return this.next++;
		}
		// The block at x,y,z changed, and the light within box (World.setBlock): its painted faces,
		// if it's dug away, and its neighbours' faces toward it, if it covers them, lose their dust;
		// and the quads are lit again if a painted face's light may have changed.
		blockChanged(x,y,z,box) {
			if( !this.masks.size ) return;
			let w = this.world;
			for( let f=0 ; f<Faces ; ++f ) {
				let n = FaceN[f];
				for( let s=0 ; s<=1 ; ++s ) {	// the block's own face f, then the face f of the block whose open air it was
					let bx = x - s*n[0], by = y - s*n[1], bz = z - s*n[2];
					let e = w.inside( bx, by, bz ) ? this.masks.get( this.key( bx, by, bz, f ) ) : undefined;
					if( e && !this.paintable( bx, by, bz, f ) ) this.remove( e );
				}
			}
			for( let e of this.masks.values() ) {
				// A face's light comes from the cell before it and those round that (World.vertexColor).
				let n = FaceN[e.f], ax = e.x+n[0], ay = e.y+n[1], az = e.z+n[2];
				if( ax >= box.x0-1 && ax <= box.x1+1 && ay >= box.y0-1 && ay <= box.y1+1 && az >= box.z0-1 && az <= box.z1+1 ) {
					this.quadsDirty = true;
					break;
				}
			}
		}
		remove(e) {
			this.bar( e, -1 );
			this.masks.delete( e.key );
			e.gone = true;		// a write still waiting for it is dropped (draw)
			this.free.push( e.cell );
			this.quadsDirty = true;
		}
		// How much dust shows at world x,y,z on face f (the point on that face's plane), as the
		// shader filters it, but with no grain: 0 (none) to 1 (thickest); for the Test Boxes.
		dustAt(f,x,y,z) {
			let p = [ x, y, z ], a = FaceAxis[f], u = p[FaceU[f]], v = p[FaceV[f]];
			let bi = Math.floor(u), bj = Math.floor(v), B = this.blockOf( f, Math.round( p[a] ), bi, bj );
			let e = this.world.inside( B[0], B[1], B[2] ) ? this.masks.get( this.key( B[0], B[1], B[2], f ) ) : undefined;
			if( !e ) return 0;
			let fx = (u-bi)*MaskSize + Pad - 0.5, fy = (v-bj)*MaskSize + Pad - 0.5;	// in texels, from the first texel's middle
			let col = Math.floor(fx), r = Math.floor(fy), tx = fx-col, ty = fy-r, m = e.mask, k = r*Cell + col;
			let val = ( m[k]*(1-tx) + m[k+1]*tx )*(1-ty) + ( m[k+Cell]*(1-tx) + m[k+Cell+1]*tx )*ty;
			let t = Math.min( 1, Math.max( 0, ( val/FieldScale - FieldOut + Soft )/(2*Soft) ) );
			return t*t*(3-2*t);		// smoothstep, as the shader's
		}
		// The same on the tops of the floor blocks at level z (their tops at z+1).
		at(x,y,z) {
			return this.dustAt( Top, x, y, z+1 );
		}

		// ---------- drawing ----------
		makeGl(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( vertexSource, gl.VERTEX_SHADER ).fetch( fragmentSource, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uMask', 'uDust', 'uFogColor', 'uFogRange', 'uBright', 'uDarkSight', 'uSun' ] ) this[u] = gl.getUniformLocation( p, u );
			this.aPos = gl.getAttribLocation( p, 'aPos' );
			this.aTexCoord = gl.getAttribLocation( p, 'aTexCoord' );
			this.aLight = gl.getAttribLocation( p, 'aLight' );
			this.aGrain = gl.getAttribLocation( p, 'aGrain' );
			this.aNormal = gl.getAttribLocation( p, 'aNormal' );
			this.buffer = gl.createBuffer();
			this.data = new Float32Array( 64*6*Floats );	// grows as the painted faces do
			this.vertices = 0;
			this.texture = null;
			this.texSide = 0;
		}
		// The atlas texture, this.side across, every mask written to it again.
		makeTexture() {
			let gl = this.gl;
			if( this.texture ) gl.deleteTexture( this.texture );
			this.texture = gl.createTexture();
			this.texSide = this.side;
			gl.bindTexture( gl.TEXTURE_2D, this.texture );
			gl.texImage2D( gl.TEXTURE_2D, 0, gl.ALPHA, this.side, this.side, 0, gl.ALPHA, gl.UNSIGNED_BYTE, null );	// all clear
			// Linear, so the field between texels is a smooth line (Ken, 2 Dec 2026, w2: "chalk"); a
			// cell's border (Pad) is all it reads past the face's edge, never the next cell.
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
			for( let e of this.masks.values() ) if( !e.dirty ) { e.dirty = true; this.dirty.push( e ); }
		}
		// Each painted face's quad, Lift out from it, lit as the face is (World.vertexColor), its
		// texture its cell.
		buildQuads() {
			let gl = this.gl, w = this.world, S = MaskSize, per = Math.floor( this.side/Cell );
			let need = this.masks.size*6*Floats;
			if( this.data.length < need ) this.data = new Float32Array( need*2 );
			let c = Corner, k = 0;
			// Lit by the lantern too (World.setLantern): the blocks' shader adds it, this one is lit here.
			w.withLantern = true;
			this.lanternSeen = w.lanternVersion;
			for( let e of this.masks.values() ) {
				let f = e.f, n = FaceN[f], a = FaceAxis[f], U = FaceU[f], V = FaceV[f];
				let mode = w.getBlock( e.x, e.y, e.z ).isSelfLit ? LitFull : LitSmooth;
				for( let q=0 ; q<4 ; ++q ) {
					Spot[a] = e.c; Spot[U] = e.bi + QuadCorner[q*2]; Spot[V] = e.bj + QuadCorner[q*2+1];
					w.vertexColor( c, q*4, e.x, e.y, e.z, n[0], n[1], n[2], Spot[0], Spot[1], Spot[2], mode );
				}
				// The face's own texels, inside the cell's border: linear filtering at its edge reads the border.
				let u0 = ( (e.cell % per)*Cell + Pad )/this.side, v0 = ( Math.floor( e.cell/per )*Cell + Pad )/this.side, t = S/this.side;
				// Split along the diagonal whose ends are lit most alike, as the face itself is (World.litQuad).
				if( Math.abs( c[3]-c[11] ) <= Math.abs( c[7]-c[15] ) ) {
					k = this.put( k, e, 0, u0, v0, t ); k = this.put( k, e, 1, u0, v0, t ); k = this.put( k, e, 2, u0, v0, t );
					k = this.put( k, e, 2, u0, v0, t ); k = this.put( k, e, 3, u0, v0, t ); k = this.put( k, e, 0, u0, v0, t );
				}
				else {
					k = this.put( k, e, 0, u0, v0, t ); k = this.put( k, e, 1, u0, v0, t ); k = this.put( k, e, 3, u0, v0, t );
					k = this.put( k, e, 1, u0, v0, t ); k = this.put( k, e, 2, u0, v0, t ); k = this.put( k, e, 3, u0, v0, t );
				}
			}
			w.withLantern = false;
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, this.data.subarray( 0, k ), gl.STATIC_DRAW );
			this.vertices = k/Floats;
			this.quadsDirty = false;
		}
		// Corner q of mask e's quad into this.data at k (its light in Corner, its cell at u0,v0, t
		// across): the next k.
		put(k,e,q,u0,v0,t) {
			let d = this.data, f = e.f, du = QuadCorner[q*2], dv = QuadCorner[q*2+1];
			Spot[FaceAxis[f]] = e.c + FaceSign[f]*Lift; Spot[FaceU[f]] = e.bi + du; Spot[FaceV[f]] = e.bj + dv;
			d[k++] = Spot[0]; d[k++] = Spot[1]; d[k++] = Spot[2];
			d[k++] = u0 + du*t; d[k++] = v0 + dv*t;
			d[k++] = Corner[q*4]; d[k++] = Corner[q*4+1]; d[k++] = Corner[q*4+2];
			d[k++] = e.bi + du; d[k++] = e.bj + dv;
			let n = FaceN[f];
			d[k++] = n[0]; d[k++] = n[1]; d[k++] = n[2];
			return k;
		}
		// Each frame, after the solid blocks (Renderer.draw): the painted faces, if any.
		draw(r) {
			if( !this.masks.size ) return;
			if( !this.gl ) this.makeGl( r.gl );
			let gl = this.gl;
			if( this.texSide != this.side ) this.makeTexture();
			gl.activeTexture( gl.TEXTURE0 );
			gl.bindTexture( gl.TEXTURE_2D, this.texture );
			if( this.dirty.length ) {
				gl.pixelStorei( gl.UNPACK_ALIGNMENT, 1 );
				gl.pixelStorei( gl.UNPACK_FLIP_Y_WEBGL, false );
				let per = Math.floor( this.side/Cell );
				for( let j=0 ; j<this.dirty.length ; ++j ) {
					let e = this.dirty[j];
					e.dirty = false;
					if( e.gone ) continue;	// its face lost its dust (remove): nothing to write
					gl.texSubImage2D( gl.TEXTURE_2D, 0, (e.cell % per)*Cell, Math.floor( e.cell/per )*Cell, Cell, Cell, gl.ALPHA, gl.UNSIGNED_BYTE, e.mask );
				}
				this.dirty.length = 0;
				gl.pixelStorei( gl.UNPACK_ALIGNMENT, 4 );
			}
			if( this.quadsDirty || this.lanternSeen !== this.world.lanternVersion ) this.buildQuads();	// the lantern moved: lit again
			if( !this.vertices ) return;
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, r.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, r.viewMatrix );
			let fog = r.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			setBright( gl, this.uBright, r );
			gl.uniform1f( this.uDarkSight, r.darkSight );
			let dust = this.ink.dust;
			gl.uniform4f( this.uDust, dust[0], dust[1], dust[2], dust[3] );
			setSunUniform( gl, this.uSun, r, this.world );	// js/sun.js
			gl.uniform1i( this.uMask, 0 );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.enableVertexAttribArray( this.aPos );
			gl.enableVertexAttribArray( this.aTexCoord );
			gl.enableVertexAttribArray( this.aLight );
			gl.enableVertexAttribArray( this.aGrain );
			gl.enableVertexAttribArray( this.aNormal );
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, Floats*4, 0 );
			gl.vertexAttribPointer( this.aTexCoord, 2, gl.FLOAT, false, Floats*4, 3*4 );
			gl.vertexAttribPointer( this.aLight, 3, gl.FLOAT, false, Floats*4, 5*4 );
			gl.vertexAttribPointer( this.aGrain, 2, gl.FLOAT, false, Floats*4, 8*4 );
			gl.vertexAttribPointer( this.aNormal, 3, gl.FLOAT, false, Floats*4, 10*4 );
			gl.depthMask( false );		// see-through dust: it hides nothing drawn after it
			gl.disable( gl.CULL_FACE );	// each face's quad winds its own way; it lies on a solid face, so only its front is ever seen
			gl.drawArrays( gl.TRIANGLES, 0, this.vertices );
			gl.enable( gl.CULL_FACE );
			gl.depthMask( true );
			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aTexCoord );
			gl.disableVertexAttribArray( this.aLight );
			gl.disableVertexAttribArray( this.aGrain );
			gl.disableVertexAttribArray( this.aNormal );
		}
	}

	// The pens (Ken, 8 Dec 2026: salt draws "just as well as with bone meal"): a FloorPaint for each ink
	// (Inks), the world's paint (World.setBlock tells each what changed: blockChanged), each drawn in turn,
	// and the touches' pen (js/touchControls.js): the one whose ink is held in Use mode has them.
	class Pens {
		constructor(render,world,play) {
			this.inks = {};
			for( let name in Inks ) this.inks[name] = new FloorPaint( render, world, play, name );
			this.world = world;
			this.held = null;			// the ink whose stroke is under way (press)
			if( world.paint ) throw new Error( 'Pens: the world has its paint already' );
			world.paint = this;
			render.drawPaint = (r) => { if( r.world === this.world ) for( let name in this.inks ) this.inks[name].draw( r ); };	// not in the overview's cut-away world
		}
		// The FloorPaint of ink name (Inks), or a loud error.
		of(name) {
			let p = this.inks[name];
			if( !p ) throw new Error( 'Pens.of: no ink "'+name+'" (Inks, js/floorPaint.js)' );
			return p;
		}
		blockChanged(x,y,z,box) { for( let name in this.inks ) this.inks[name].blockChanged( x, y, z, box ); }
		// The ink held in Use mode, or null.
		pen() {
			for( let name in this.inks ) if( this.inks[name].active() ) return this.inks[name];
			return null;
		}
		active() { return !!this.pen(); }
		press(x,y) {
			this.held = this.pen();
			return !!this.held && this.held.press( x, y );
		}
		drag(x,y) {
			if( !this.held ) throw new Error( 'Pens.drag: no press began this stroke (press first, as js/touchControls.js does)' );
			this.held.drag( x, y );
		}
		release() {
			for( let name in this.inks ) this.inks[name].release();
			this.held = null;
		}
	}

	return {
		FloorPaint: FloorPaint,
		Pens: Pens,
	};
});
