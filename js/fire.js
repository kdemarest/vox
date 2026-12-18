Module.add('fire',function() {

	// Fire (Ken, 7 Dec 2026; design.md, "Fire"): the lit vents and the burning oil.
	//   - A body touching a fire's block (its fire: js/dataBlocks.js, Burn) is burned: an entity
	//     loses Burn.hurt of its HP (Entities.burned), any body hops Burn.knock blocks away from it,
	//     no oftener than BurnEvery seconds; the player loses it from their hp (Play.hurt), and the view shakes.
	//   - Entities' routes count a step whose body would be in a fire's block longer (js/entities.js,
	//     FireBurden, Nav.burns): they go round when they can, through when they must.
	//   - The bare hand in Use mode puts out what burns (its dousesTo); the lantern held in Use mode,
	//     lit, lights what can be lit (its lightsTo), oil only with air over it (kindleNeedsAir), and,
	//     out, catches light from a fire (js/play.js, Uses, kindle). A vent put out
	//     lights again as it burned before (doused); one found cold lights as its family's lightsTo says.
	//   - Burning oil spreads (its spreads, a chance each second) to a burnable block beside it, level
	//     or a block up or down, or right over or under it, with air over it.
	//
	// Cost (Ken: "watch out for this getting expensive"): the burning blocks that can spread are a
	// Set made once when an area is made (one walk of its cells, start) and kept as fires come and
	// go; one roll each FireTick seconds each, and at most SpreadMost new fires a tick, since each
	// relights round it and redraws its chunks. A fire with nothing left beside it to catch leaves
	// the Set, and comes back if a neighbour is put out. The touch asks only the blocks each body's
	// box is in, each frame.
	//
	//   new Fire( play )		play.fire; Play keeps each area's own (start, its AreaFields' fires)
	//   start(world)			an area's fires: { active (Set of cells), doused (Map cell → block index), sprays (Map cell → spray), next }
	//   frame(t)				spreads and burns, in the area Play has now
	//   douse(x,y,z), light(x,y,z)	a block put out, or lit; false if it can't be
	//   gout(world,at,dir)		a gout of flame out of an open fire, a flask of oil broken on it (js/play.js,
	//							flameMet): from at along dir, a unit vector, for Gout.seconds; drawn by
	//							js/flame.js (gouts), burning who it passes through once, as burning oil does,
	//							and lighting one soaked in oil (js/entities.js, oiled)
	//
	// Oil on an entity (js/entities.js, Conditions: oiled, burning; Ken, 8 Dec 2026: "if I throw oil on the
	// entity, oil of either type, and then that entity touches a flame, it gets lit for probably 6 seconds,
	// losing a total of 2 HP"): one soaked whose body is in a block of open fire (flameAt: a candle, a font, a
	// bowl, lava) or of fire (burned, as any fire's touch, a trap's too) catches (Entities.ignite).

	// Flames (Ken, 10 Dec 2026: "once you have a box ... for each of these flame types, it kind of feels to me
	// like you should be using the same box for damaging entities or other detections that flame exists, as
	// well as for setting off this gas"; d1, d2 agreed). Every fire has one shape, a box (x0,y0,z0,x1,y1,z1,
	// world blocks), and says what it does to what touches it: Burns (a body is burned), Oil (one soaked in oil
	// catches), Gas (marsh gas goes up: js/gas.js, catches). Each test of a fire asks its box:
	//   - a block on fire (its fire: a lit vent, burning oil): its whole block; a fluid's (burning oil) up
	//     FluidFlame over its top too, its flames. Burns, Oil, Gas.
	//   - a block's open fire (flameAt: a candle, a lamp, a font, a bowl, a forge's or a furnace's mouth): OpenFlame
	//     blocks round its middle each way, so a forge's reaches out of its face (d1). Oil, Gas.
	//   - lava (a fluid with an open fire): its top, FluidFlame under it to FluidFlame over it (d2). Oil, Gas.
	//   - a gout of oil (gouts): a box round each point GoutStep apart along it, GoutHalf each way. Burns, Oil, Gas.
	//   - a fire gout trap's flame, its column; a fireball (js/traps.js, columnBox, ballBox). Burns, Oil, Gas.
	//   - an entity or the player burning: its body. Gas.
	// A block's (blockFlame) are asked round where they're looked for (a body: touch; the gas: js/gas.js); the
	// rest are walked (flamesTouch). Burning (Burns) and catching (Oil) by the moving ones are their own (a gout's
	// goutBurns, a trap's roast and scorch), each by its box.
	let FlameBurns = 1, FlameOil = 2, FlameGas = 4;
	let OpenFlame = 0.3, FluidFlame = 0.25;
	let LanternHalf = 0.15;	// a carried lantern's flame: blocks each way of where it is (Play.flameAt; flamesTouch)
	let { floor, hypot, atan2, sin, cos } = Math;
	let GoutStep = 0.2;			// blocks between the points along a gout a body is looked for at (goutBurns)
	let GoutHalf;				// blocks each way of a point along a gout its flame reaches (Gout.wide, below)
	let FireTick = 1;			// seconds between spread's rolls
	let SpreadMost = 4;			// new fires a tick at most
	let BurnEvery = 1;			// seconds a body touching fire waits before it's burned again
	let BurnRise = 0.25;		// blocks high the hop away from a fire goes
	// A gout of flame out of an open fire a flask of oil broke on (Ken, 8 Dec 2026: "the gout goes from the
	// centroid towards that object and shoots out of it. probably over the course of only a half second"):
	// how long it burns, how fast it shoots out, blocks long at most (up to the first block not open), its
	// width (times a trap gout's flame's: js/flame.js), and how many burn at once at most (made once).
	let Gout = { seconds: 0.5, rise: 0.12, long: 2, wide: 1.8, most: 8 };
	GoutHalf = Gout.wide*0.3;
	// Oil sprayed from a vent put out (sprays): seconds between its drops, their size, how near it one must be
	// for them to be made, its least slant up (radians), its drops' wobble in slant, the nearest share of its
	// reach they come down at; a fountain's slants (a floor's crack: straight up), and how high it reaches
	// times its reach; how far over and under its root a body is in it.
	let SprayEvery = 0.02, SprayDrop = 0.022, SprayDrawn = 24, SprayUp = 0.45, SprayWobble = 0.3, SprayNear = 0.3;
	let SprayFountain = [ 1.25, 1.45 ], SprayHigh = 1.4, SprayTop = 1.2, SprayBelow = 0.5;
	// Fire's facts by block index, for the frame's lookups: whether it burns one touching it, and
	// what spreads.
	let Flames = new Uint8Array( BlockList.length ), Spreads = new Float32Array( BlockList.length );	// Flames: a block's (FlameBurns...)
	let PerfGas = Perf.section( 'gas' ), PerfGasVolumes = Perf.section( '#gas' );	// the marsh gas's time, and its volumes (js/perf.js)
	let Leaks = new Float32Array( BlockList.length );	// blocks of marsh gas a second it leaks (js/gas.js): a gas pipe left open
	for( let b of BlockList ) { Flames[b.index] = b.fire ? FlameBurns|FlameOil|FlameGas : b.flameAt ? FlameOil|FlameGas : 0; Spreads[b.index] = b.spreads; Leaks[b.index] = b.leaks; }
	// What a gout burns one with: burning oil's touch (js/dataBlocks.js, Burn).
	let GoutBurn = BlockType.NAPHTHA_BURNING.fire;
	if( !GoutBurn ) throw new Error( 'Fire: burning naphtha has no fire (js/dataBlocks.js, Burn): a gout burns as it does' );
	// Where fire spreads from a block (Ken: "any burnable ... block adjacent up or down one"): beside
	// it, level or a block up or down; and right over and under it.
	let Beside = [];
	for( let [dx,dy] of [ [1,0], [-1,0], [0,1], [0,-1] ] ) for( let dz of [ -1, 0, 1 ] ) Beside.push( [ dx, dy, dz ] );
	Beside.push( [ 0, 0, 1 ], [ 0, 0, -1 ] );

	class Fire {
		constructor(play) {
			if( !play ) throw new Error( 'Fire: needs play' );
			this.play = play;
			this.lit = [];			// a tick's new fires, their cells (reused)
			this.near = [];			// a spread's places, [x,y,z] (reused)
			// The gouts, made once (Gout.most): each { live, world, x, y, z its root, dx, dy, dz its way, long,
			// t0, burned: the bodies it has burned (at most GoutBodies) }; js/flame.js draws the live ones.
			this.gouts = [];
			for( let i=0 ; i<Gout.most ; ++i ) this.gouts.push( { live: false, world: null, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, long: 0, t0: 0, burned: [], n: 0 } );
			this.goutsLive = 0;
			this.gout_ = Gout;		// js/flame.js draws by it
			this.box = new Float64Array( 6 );	// a block's flame (blockFlame), reused
			this.at = [ 0, 0, 0 ];	// where one was found (blockFlameAt), reused
			play.fire = this;
		}
		start(world) {
			let cells = world.cells, active = new Set();
			let gas = this.play.gas.start( world );	// its marsh gas (js/gas.js), its zones laid, and what leaks it (a gas pipe left open, a seep: Leaks)
			for( let i=0 ; i<cells.length ; ++i ) {
				if( Spreads[ cells[i] ] > 0 ) active.add(i);
				if( Leaks[ cells[i] ] > 0 && !gas.leaks.has(i) ) this.play.gas.leak( gas, i, Leaks[ cells[i] ] );	// a zone's seep has its leak already
			}
			return { active: active, doused: new Map(), sprays: new Map(), gas: gas, next: 0 };
		}
		fires() {
			let f = this.play.fires;
			if( !f ) throw new Error( 'Fire: the area has no fires: Play.areaNew makes them (fire.start)' );
			return f;
		}
		coords(w,i) { let x = floor( i/w.strideX ), r = i - x*w.strideX, y = floor( r/w.strideY ); return [ x, y, r - y*w.strideY ]; }
		// ---------- flames (above) ----------
		// Block b's flame at x,y,z, if it has one: what it does (FlameBurns...), its box put in box; else 0.
		blockFlame(b,x,y,z,box) {
			let does = Flames[b.index];
			if( !does ) return 0;
			if( b.fire ) { box[0] = x; box[1] = y; box[2] = z; box[3] = x+1; box[4] = y+1; box[5] = z+1 + ( b.isFluid ? FluidFlame : 0 ); }
			else if( b.isFluid ) { box[0] = x; box[1] = y; box[2] = z+1-FluidFlame; box[3] = x+1; box[4] = y+1; box[5] = z+1+FluidFlame; }
			else { let f = b.flameAt; box[0] = x+f[0]-OpenFlame; box[1] = y+f[1]-OpenFlame; box[2] = z+f[2]-OpenFlame; box[3] = x+f[0]+OpenFlame; box[4] = y+f[1]+OpenFlame; box[5] = z+f[2]+OpenFlame; }
			return does;
		}
		// Whether body's box (its width each way, feet to head) meets box x0..z1.
		bodyIn(body,x0,y0,z0,x1,y1,z1) {
			let p = body.pos, hw = body.halfWidth();
			return p.x+hw > x0 && p.x-hw < x1 && p.y+hw > y0 && p.y-hw < y1 && p.z + body.getHeadHeight() > z0 && p.z < z1;
		}
		// The first block flame in world w that does what (FlameBurns...) and meets body's box, its block put in at
		// ([x,y,z]); false if none. Its own blocks and those round them: a flame reaches a little out of its block.
		blockFlameAt(w,body,what,at) {
			let p = body.pos, hw = body.halfWidth(), h = body.getHeadHeight(), box = this.box;
			for( let x=floor(p.x-hw)-1 ; x<=floor(p.x+hw)+1 ; ++x ) for( let y=floor(p.y-hw)-1 ; y<=floor(p.y+hw)+1 ; ++y ) for( let z=floor(p.z)-1 ; z<=floor(p.z+h)+1 ; ++z ) {
				if( !w.inside(x,y,z) || !( Flames[ w.cells[ w.index(x,y,z) ] ] & what ) ) continue;
				this.blockFlame( w.getBlock(x,y,z), x, y, z, box );
				if( !this.bodyIn( body, box[0], box[1], box[2], box[3], box[4], box[5] ) ) continue;
				at[0] = x; at[1] = y; at[2] = z;
				return true;
			}
			return false;
		}
		// Each moving flame in world w at time t that does what (FlameBurns...): gouts, a trap's (js/traps.js,
		// flamesTouch), one burning or carrying a lit lantern (FlameGas only), each box to touches( x0,y0,z0,x1,y1,z1 ), till it says true.
		flamesTouch(w,t,what,touches) {
			let play = this.play;
			for( let g of this.gouts ) {
				if( !g.live || g.world !== w ) continue;
				for( let s=0 ; s<=g.long ; s+=GoutStep ) {
					let x = g.x+g.dx*s, y = g.y+g.dy*s, z = g.z+g.dz*s;
					if( touches( x-GoutHalf, y-GoutHalf, z-GoutHalf, x+GoutHalf, y+GoutHalf, z+GoutHalf ) ) return true;
				}
			}
			if( play.traps && play.traps.world === w && play.traps.flamesTouch( t, touches ) ) return true;
			if( !( what & FlameGas ) || w !== play.world ) return false;
			let body = (b) => { let p = b.pos, hw = b.halfWidth(); return touches( p.x-hw, p.y-hw, p.z, p.x+hw, p.y+hw, p.z + b.getHeadHeight() ); };
			if( play.entities ) for( let m of play.entities.list ) if( !m.dead && play.entities.under( m, 'burning', t ) && body( m.body ) ) return true;
			if( play.elsewhere ) return false;
			if( play.burningNow( t ) && body( play.body ) ) return true;
			// A lit lantern carried (Play.shiningLightsGas): its flame at one's chest (Play.flameAt: Lights, flame).
			if( !play.shiningLightsGas() ) return false;
			let [x,y,z] = play.flameAt();
			return touches( x-LanternHalf, y-LanternHalf, z-LanternHalf, x+LanternHalf, y+LanternHalf, z+LanternHalf );
		}
		// Whether one could stand in, or burn over, the block at x,y,z: passable and no fluid (Ken: "air like space").
		airy(w,x,y,z) { return w.getBlock(x,y,z).passable && !w.fluidAt(x,y,z); }	// the wet layer too (js/world.js, fluidAt)
		// Whether a lantern's touch, or a fire's spread, can light the block at x,y,z now.
		canLight(w,x,y,z) {
			let b = w.getBlock(x,y,z);
			return !!b.lightsTo && ( !b.kindleNeedsAir || this.airy( w, x, y, z+1 ) );
		}
		douse(x,y,z) {
			let w = this.play.world, b = w.getBlock(x,y,z), f = this.fires();
			if( !b.dousesTo ) return false;
			let i = w.index(x,y,z);
			f.doused.set( i, b.index );
			f.active.delete( i );
			if( b.sprays ) f.sprays.set( i, this.sprayOf( b, x, y, z ) );	// the oil that fed it sprays out (sprays)
			if( b.gasWhenOut ) this.play.gas.leak( f.gas, i, b.gasWhenOut );	// the gas that fed it leaks out (js/gas.js)
			w.setBlock( x, y, z, BlockType[ b.dousesTo ] );
			// What burns beside it may spread to it again.
			for( let [dx,dy,dz] of Beside ) if( w.inside( x+dx, y+dy, z+dz ) && Spreads[ w.cells[ w.index( x+dx, y+dy, z+dz ) ] ] > 0 ) f.active.add( w.index( x+dx, y+dy, z+dz ) );
			return true;
		}
		light(x,y,z) {
			let w = this.play.world, f = this.fires();
			if( !this.canLight( w, x, y, z ) ) return false;
			let i = w.index(x,y,z), b = w.getBlock(x,y,z), to = BlockType[ b.lightsTo ];
			let was = f.doused.get(i);
			f.sprays.delete(i);	// lit, it burns its oil again
			this.play.gas.unleak( f.gas, i );	// and its gas
			if( was !== undefined ) {
				f.doused.delete(i);
				if( BlockType[ BlockList[was].dousesTo ] === b ) to = BlockList[was];	// as it burned before; else something else came to be there
			}
			w.setBlock( x, y, z, to );
			if( Spreads[ to.index ] > 0 ) f.active.add(i);
			return true;
		}
		// ---------- oil sprayed from a vent put out ----------
		// (Ken, 9 Dec 2026: "stopping the flame of a naphtha or pitch wild vent, to me seems like it will then spray
		// out in a fan across perhaps 3 blocks distance. anyone in the spray gets covered in oil"; js/dataBlocks.js,
		// Sprays.) Lit block b's spray, put out at x,y,z: from its flame's root, out the way its flame burned (its
		// yaw, or none for one burning straight up, which falls all round), up at its flame's slant (at least
		// SprayUp), long blocks at most, in a fan of fan degrees.
		sprayOf(b,x,y,z) {
			let s = b.sprays, f = b.flames[0], [dx,dy,dz] = f.dir, flat = hypot( dx, dy );
			return { at: [ x + f.at[0]/16, y + f.at[1]/16, z + f.at[2]/16 ], yaw: flat > 0.05 ? atan2( dx, dy ) : null,
				up: Math.max( SprayUp, atan2( dz, flat ) ), long: s.long, half: s.fan*Math.PI/360, color: s.color, next: 0 };
		}
		// Each spray of the area, at time t: its drops flying (js/combat.js, drop), SprayEvery apart, while one is
		// within SprayDrawn of it; and anyone in it soaked (inSpray): an entity oiled (js/entities.js, oiled), the
		// player too (js/play.js, oil).
		spraysFrame(f,t) {
			let play = this.play, me = play.body.pos;
			for( let s of f.sprays.values() ) {
				if( hypot( s.at[0]-me.x, s.at[1]-me.y, s.at[2]-me.z ) < SprayDrawn ) {
					if( s.next < t - 0.25 ) s.next = t;	// not drawn a while: no burst of what it missed
					let combat = play.combatNow();
					for( ; s.next <= t ; s.next += SprayEvery ) {
						let r = Random.True.randomFloat, a = s.yaw === null ? r*2*Math.PI : s.yaw + ( 2*r - 1 )*s.half;
						let up = s.yaw === null ? SprayFountain[0] + Random.True.randomFloat*( SprayFountain[1]-SprayFountain[0] ) : s.up + ( Random.True.randomFloat - 0.5 )*SprayWobble;
						let d = s.long*( s.yaw === null ? Random.True.randomFloat : SprayNear + ( 1-SprayNear )*Random.True.randomFloat );
						combat.drop( s.at, a, up, Math.max( 0.05, d ), SprayDrop*( 0.7 + 0.6*Random.True.randomFloat ), s.color );
					}
				}
				if( !play.elsewhere && this.inSpray( s, play.body ) ) play.oil( t );
				if( play.entities ) for( let m of play.entities.list ) if( !m.dead && !m.hang && this.inSpray( s, m.body ) && !play.entities.under( m, 'oiled', t ) ) play.entities.afflict( m, 'oiled' );
			}
		}
		// Whether body is in spray s: within its reach and its fan (its width counted), between a little below
		// its root and the top of its arc, and nothing solid between.
		inSpray(s,body) {
			let p = body.pos, hw = body.halfWidth(), h = body.getHeadHeight();
			let dx = p.x - s.at[0], dy = p.y - s.at[1], d = hypot( dx, dy );
			if( d > s.long + hw ) return false;
			if( s.yaw !== null && d > hw ) {
				let off = Math.abs( ( ( atan2( dx, dy ) - s.yaw ) % ( 2*Math.PI ) + 3*Math.PI ) % ( 2*Math.PI ) - Math.PI );
				if( off > s.half + Math.atan( hw/d ) ) return false;
			}
			let top = s.at[2] + ( s.yaw === null ? s.long*SprayHigh : SprayTop );
			if( p.z + h < s.at[2] - SprayBelow || p.z > top ) return false;
			let w = this.play.world, z = Math.min( top, Math.max( s.at[2], p.z + h/2 ) ), n = Math.ceil( d/0.25 );
			for( let k=1 ; k<n ; ++k ) {
				let x = s.at[0] + dx*k/n, y = s.at[1] + dy*k/n, b = w.inside( floor(x), floor(y), floor(z) ) ? w.getBlock( floor(x), floor(y), floor(z) ) : null;
				if( !b || !( b.passable || b.isFluid ) ) return false;
			}
			return true;
		}
		// A gout out of an open fire in world, from at along dir (a unit vector): as long as Gout.long, or up
		// to the first block that isn't open (its own fire's block aside: a forge's), so it never burns
		// through a wall. The oldest gives way if Gout.most burn.
		gout(world,at,dir) {
			if( !( Math.abs( Math.hypot( ...dir ) - 1 ) < 1e-6 ) ) throw new Error( 'Fire.gout: its way must be a unit vector, not '+dir );
			let g = this.gouts[0];
			for( let q of this.gouts ) if( !q.live || q.t0 < g.t0 ) { g = q; if( !q.live ) break; }
			let x0 = floor( at[0] ), y0 = floor( at[1] ), z0 = floor( at[2] ), long = 0;
			for( let s=0.1 ; s<=Gout.long ; s+=0.1 ) {
				let x = floor( at[0]+dir[0]*s ), y = floor( at[1]+dir[1]*s ), z = floor( at[2]+dir[2]*s );
				if( x == x0 && y == y0 && z == z0 ) { long = s; continue; }
				let b = world.inside( x, y, z ) ? world.getBlock( x, y, z ) : null;
				if( !b || !( b.passable || b.isFluid ) ) break;
				long = s;
			}
			if( !g.live ) this.goutsLive += 1;
			Object.assign( g, { live: true, world: world, x: at[0], y: at[1], z: at[2], dx: dir[0], dy: dir[1], dz: dir[2], long: long, t0: gameTime(), n: 0 } );
			this.play.sound( 'Whoosh' );
		}
		// The live gouts, at time t: done ones go; a body each passes through is burned, once a gout.
		goutsFrame(t) {
			let play = this.play;
			for( let g of this.gouts ) {
				if( !g.live ) continue;
				if( t - g.t0 >= Gout.seconds ) { g.live = false; this.goutsLive -= 1; continue; }
				if( g.world !== play.world ) continue;	// another area's, not here now
				let reach = g.long * Math.min( 1, ( t - g.t0 ) / Gout.rise );
				if( !play.elsewhere ) this.goutBurns( g, play.body, null, reach, t );
				if( play.entities ) for( let m of play.entities.list ) if( !m.dead ) this.goutBurns( g, m.body, m, reach, t );
			}
		}
		// Whether gout g, reach blocks out so far, passes through body (m its entity, or null for the
		// player): a point along it every GoutStep in its box, widened by the gout's width; burned if so,
		// once a gout, as burning oil burns (GoutBurn), hopped along the gout's way.
		goutBurns(g,body,m,reach,t) {
			let who = m || body;
			for( let i=0 ; i<g.n ; ++i ) if( g.burned[i] === who ) return;
			for( let s=0 ; s<=reach ; s+=GoutStep ) {
				let x = g.x+g.dx*s, y = g.y+g.dy*s, z = g.z+g.dz*s;
				if( !this.bodyIn( body, x-GoutHalf, y-GoutHalf, z-GoutHalf, x+GoutHalf, y+GoutHalf, z+GoutHalf ) ) continue;	// its box (flamesTouch's)
				g.burned[g.n++] = who;
				let way = hypot( g.dx, g.dy ) > 0.05 ? atan2( g.dx, g.dy ) : body.yaw + Math.PI;
				if( m ) { this.play.entities.burned( m, GoutBurn.hurt, way, GoutBurn.knock, [ x, y, z ] ); return; }
				who.burnAt = t;
				this.play.combatNow().struck();
				if( !body.climb ) body.hop( sin(way)*GoutBurn.knock, cos(way)*GoutBurn.knock, BurnRise );
				this.play.notice( 'Burned!' );
				this.play.ignite( t );	// soaked in oil, one catches (js/play.js, oil)
				this.play.hurt( GoutBurn.hurt );
				return;
			}
		}
		// One burned by an entity alight that touches one (js/entities.js, OnFire scorches), from way (radians,
		// as yaw: toward one), as burning oil burns (GoutBurn), once each BurnEvery seconds at most.
		scorch(way) {
			let body = this.play.body, t = gameTime();
			if( body.burnAt !== undefined && t < body.burnAt + BurnEvery ) return;
			body.burnAt = t;
			this.play.combatNow().struck();
			if( !body.climb ) body.hop( sin(way)*GoutBurn.knock, cos(way)*GoutBurn.knock, BurnRise );
			this.play.notice( 'Burned!' );
			this.play.ignite( t );	// soaked in oil, one catches (js/play.js, oil)
			this.play.hurt( GoutBurn.hurt );
		}
		frame(t) {
			let f = this.fires(), play = this.play;
			if( this.goutsLive ) this.goutsFrame( t );
			if( f.sprays.size ) this.spraysFrame( f, t );
			Perf.start( PerfGas );
			this.play.gas.frame( f.gas, t );	// its marsh gas spreading, and going up (js/gas.js)
			Perf.stop( PerfGas ); Perf.count( PerfGasVolumes, f.gas.volumes.length );
			if( t >= f.next ) {
				if( f.next ) this.spread( f );
				f.next = t + FireTick;
			}
			if( !play.elsewhere ) {
				this.touch( play.body, null, t );
				if( play.oiledNow( t ) && this.inFlame( play.body ) ) play.ignite( t );	// soaked in oil, one catches as an entity does
			}
			if( play.entities ) for( let m of play.entities.list ) {
				if( m.dead || m.hang ) continue;
				this.touch( m.body, m, t );
				if( !m.dead && m.conditions.oiled !== undefined && play.entities.under( m, 'oiled', t ) ) this.catches( m, t );
			}
		}
		// Entity m, soaked in oil (js/entities.js, oiled): its body in a block's flame that lights oil (blockFlame:
		// a candle's, a bowl's, a forge's mouth, lava's top, a fire), it catches (Entities.ignite).
		catches(m,t) {
			if( this.inFlame( m.body ) ) this.play.entities.ignite( m, t );
		}
		// Whether body is in a block's flame that lights oil (catches; the player soaked: js/play.js, oil). The
		// moving ones (gouts, a trap's) light it as they burn it.
		inFlame(body) { return this.blockFlameAt( this.play.world, body, FlameOil, this.at ); }
		// A tick's spreading: each burning block that can spread rolls; at most SpreadMost catch.
		spread(f) {
			let w = this.play.world, lit = this.lit, near = this.near;
			lit.length = 0;
			for( let i of f.active ) {
				if( lit.length >= SpreadMost ) break;
				let s = Spreads[ w.cells[i] ];
				if( !( s > 0 ) ) { f.active.delete(i); continue; }	// put out or changed meanwhile
				let [x,y,z] = this.coords( w, i );
				near.length = 0;
				for( let [dx,dy,dz] of Beside ) if( w.inside( x+dx, y+dy, z+dz ) && w.getBlock( x+dx, y+dy, z+dz ).burnable && this.canLight( w, x+dx, y+dy, z+dz ) ) near.push( x+dx, y+dy, z+dz );
				if( !near.length ) { f.active.delete(i); continue; }	// nothing left to catch
				if( Random.Play.randomFloat >= s*FireTick ) continue;
				let k = 3*Random.Play.intRange( 0, near.length/3 );
				lit.push( near[k], near[k+1], near[k+2] );
			}
			for( let k=0 ; k<lit.length ; k+=3 ) this.light( lit[k], lit[k+1], lit[k+2] );
		}
		// body (an entity m's, or the player's with m null) touching a fire's flame (blockFlame): burned, once each BurnEvery seconds.
		touch(body,m,t) {
			let who = m || body;
			if( who.burnAt !== undefined && t < who.burnAt + BurnEvery ) return;
			let w = this.play.world, p = body.pos, h = body.getHeadHeight(), at = this.at;
			if( this.blockFlameAt( w, body, FlameBurns, at ) ) {
				let [x,y,z] = at;
				who.burnAt = t;
				let burn = w.getBlock(x,y,z).fire, dx = p.x - (x+0.5), dy = p.y - (y+0.5);
				// Away from the block's middle; from right over it, back the way one faces.
				let way = hypot( dx, dy ) > 0.05 ? atan2( dx, dy ) : body.yaw + Math.PI;
				if( m ) { this.play.entities.burned( m, burn.hurt, way, burn.knock, [ p.x, p.y, p.z + h/2 ] ); return; }
				this.play.combatNow().struck();
				if( !body.climb ) body.hop( sin(way)*burn.knock, cos(way)*burn.knock, BurnRise );
				this.play.notice( 'Burned!' );
				this.play.ignite( t );	// soaked in oil, one catches (js/play.js, oil)
				this.play.hurt( burn.hurt );	// its hurt off one's hp (js/play.js; Ken, 8 Dec 2026)
				return;
			}
		}
	}

	Fire.Burns = FlameBurns; Fire.Oil = FlameOil; Fire.Gas = FlameGas;	// what a flame does (above)
	return {
		Fire: Fire,
	};
});
