Module.add('body',function(){

	// Blocks and seconds.
	let Physics = {
		gravity: -25,			// jumpSpeed 8 clears one block (8*8/50 = 1.28)
		floatStill: 4,			// in water, idle: how fast a rise or fall dies away (a share a second)
		jumpSpeed: 8,
		fallMax: 40,
		swimUp: 3,
		swimOut: 6,
		walk: 4.3,				// blocks a second, walking
		sprint: 6,
		crouch: 1.3,			// crouching or crawling
		swim: 1.3,
		surfaceDive: -Math.PI/4,	// at the surface, looking down less steeply than this swims on along it; more, one dives (Ken, 14 Dec 2026: "look down about 45° and not actually descend")
		sink: 2,				// blocks a second a body that sinks (Body.sinks: an entity that can't swim) goes down through water
		// The river's current (js/river.js, BlockGrid.flow), added to one's own swimming (Ken, 1 Dec
		// 2026: "additive not multiplicative"): a level current's strength 1..7 in these blocks per
		// second each, so the tunnel's 3 is a third of a swim (1.3): upstream 2/3 of it, downstream
		// 4/3; a falling one's strength in tenths of a block per second, above swimUp in a shaft or
		// a fall, so one can't swim up them.
		currentStep: 0.15,
		fallStep: 0.1,
		halfWidth: 0.3,
		stepHeight: 1,			// the hall's slopes rise a block at a time
		stepSmooth: 6,			// blocks per second the eye catches up after a step
		maxStep: 0.4,			// sweep sub-step, under a block, so nothing tunnels
		maxDelta: 0.1,
		voidZ: -10,
		// Climbing a climbable wall (BlockData's climbable; Body.updateClimb says how, Ken, 30 Nov 2026).
		climbRate: 0.5,			// up and down, of the speed one would walk (or sprint, or crouch) at (Ken: "climb speed is half of move speed")
		climbSideRate: 0.5,		// and along the wall, the same
		climbJump: 0.5,			// a jump along the wall goes this much of a jump's reach on the ground
		climbJumpSpeed: 6,		// blocks per second a jump along the wall travels
		grabInto: 0.3,			// pushing into a wall at this much of one's speed or more grabs it
		grabFacing: Math.cos( Math.PI/4 ),	// and only facing it within 45° (Ken: accidental climbing kept to a minimum)
		climbLook: 20 * Math.PI/180,	// gaze within this of level keeps the way it climbed (Ken: 20°)
		jumpClimbDown: 30 * Math.PI/180,	// a grab from a jump climbs up unless the gaze is down past this (Ken, 2 Dec 2026: "lets make the down threshold 30 degrees")
		grabGap: 0.5,			// blocks between body and wall face, at most, to take hold of it in mid air, or hold it (Ken: "within about a half block")
		climbFlush: 3,			// blocks per second the body closes on the wall it holds
		standHeights: [ 'stand', 'crouch', 'crawl' ],
		// With one's middle in a wall spear's speared blocks while its spears are out (world.bars,
		// js/traps.js), its box meeting the band they fill, one moves at this much of the base
		// crawl, whichever way (Ken, 2 Dec 2026: "slowing movement to 1/3 base crawl speed, really
		// slow"; then "halve the speed moving through spears"), never stopped by them, and can't
		// leap; and no body walks into them from outside, unless it's over them (feet over their top).
		speared: 1/6,
	};
	// How far a jump carries one along the ground at a speed: up at jumpSpeed and down again under
	// gravity, moving the while.
	let jumpReach = (speed) => speed * 2 * Physics.jumpSpeed / -Physics.gravity;
	let ChestAt = 0.75;	// of the eye's height: one's chest (coatedBy)
	// What Body.meets is asked.
	let Meet = { any: 0, top: 1, flush: 2 };
	// The four ways into a wall.
	let WallWays = [ { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 } ];

	class Body {
		constructor(owner) {
			this.owner = owner;
			this.burns = 0;			// times a trap's fire has burned it (js/traps.js: each scorch, each piece of a roast)
			this.sparedUntil = -1e9;	// s till a gout's flame doesn't burn it, thrown back as it lit (js/traps.js, scorch, roast)
			this.roastNext = 0; this.roastLast = -1e9;	// in a gout's flame: s its next burn's due, and s it was last in one (roast)
			this.stabs = 0;			// times a trap's spears have struck it (js/traps.js, strike)
			this.stabbedAt = -1e9;	// when last
			this.speared = false;	// its middle in a wall spear's speared blocks now (Physics.speared)
			this.sinks = false;		// in water it sinks, at Physics.sink, and walks the bottom: an entity that doesn't swim (js/entities.js, Senses swims)
			this.seeps = false;		// it seeps through blocks that don't fill their cell (an ooze: js/entities.js, Senses seeps; js/dataBlocks.js, seepable)
		}
		// setWorld( world )
		//
		// Assign the local player to a world.

		setWorld( world )
		{
			this.world = world;
			this.pos = world.spawnPoint;
			this.velocity = new Vector( 0, 0, 0 );
			this.angles = [ 0, Math.PI, 0 ];
			this.falling = false;
			this.inFluid = false;
			this.crawl = false;
			this.downed = false;	// forced down to a crawl (js/play.js, forceCrawl), till out of it
			this.crouch = false;
			this.sprite = false;
			this.climb = null;		// while climbing: the way into the wall, {x,y}, a compass step
			this.climbUp = true;	// while climbing: whether w climbs up (looking up) or down; kept while the gaze is near level
			// Which way forward climbs (Ken, 2 Dec 2026, to test both: "don't lose the old climb code"):
			// true, by push: forward (w, the stick pushed up) up, back down, whatever the gaze; false,
			// by look: climbUp's way, from the gaze. The settings set the player's (js/settings.js,
			// Climb); any other body (an entity's) climbs by look, as before.
			this.climbByPush = false;
			// How a climb starts (Ken, 2 Dec 2026: "let's make climbing so that the player has to tap a
			// climbable wall block. otherwise no matter what your angle is you don't start climbing.
			// leave the old way in as an option just in case."): true, by tap: a tap on a climbable
			// wall (takeHoldTapped), or a jump or leap arriving at one (a tap's leap toward a wall out
			// of reach is one: "we just tapped the wall in order to jump to it right?"); walking or
			// pushing into a wall, on the ground or in the air, never does. False, the old way: those
			// too (update). The settings set the player's (js/settings.js, Climb starts); any other
			// body (an entity's) starts the old way.
			this.climbByTap = false;
			this.lunge = null;		// a jump along the wall under way: { to: the z it lands at, top: the wall top it carries over, or null }
			this.forward = 0;
			this.sideways = 0;
			this.up = 0;
			this.pace = 1;
			// Held by an entity's grab (js/entities.js, Attacks.grab), or null: { slows, drags }: one moves at slows of one's
			// speed, no jump or leap out of water, and in water is dragged down drags blocks a second (Ken, 14 Dec 2026, n9).
			this.held = null;
			// What carried treasure does to the body (js/play.js, Treasures; Play.frame sets them): none, to start.
			this.perks = { swimAsWalk: false, climbAny: false, leapMore: 0, sprintMore: 0, breathTimes: 1, crawlAs: 0, darkSight: 0 };
			this.swept = false;	// out of air under water: no headway against the current (Play.frame)
			this.slide = null;		// a step under way to a spot on one's own block (slideTo): { x, y }
			this.leap = null;		// a leap under way (leapTo): { vx, vy, frames }, its speed along the ground till it lands			// all movement's speed is times this: hunger halves it (js/play.js, Play.frame)
			this.awry = 0;			// the chance a leap goes awry (leapTo): a disease sets it (js/play.js, Diseases)
			this.jumped = false;	// in the air from a jump or a leap, till it lands or takes hold: reaching a climbable wall then takes hold (update)
			this.halt = false;		// its way along the ground stopped till it lands (a jump into an entity: js/entities.js, separate): it only falls
			// Its falls (js/entities.js and js/play.js read them: Ken, 7 Dec 2026, a fall of 5 blocks or
			// more hurts an entity and drops one to a crawl): the highest its feet were since it left the
			// ground (null on it, in a fluid or on a wall), and, on landing, falls counts one more and
			// lastDrop is how far it came down, feet to feet.
			this.fallTop = null;
			this.falls = 0;
			this.lastDrop = 0;
			this.yaw = 0;
			this.yawRate = Math.PI/100.0;
			this.pitch = 0;
			this.pitchRate = Math.PI/100.0;
			this.pitchMin = -Math.PI/2;
			this.pitchMax = Math.PI/2;
		}

		addYaw(value) {
			this.yaw += value*this.yawRate;
		}

		addPitch(value) {
			this.pitch = Math.clamp( this.pitch+value*this.pitchRate, this.pitchMin, this.pitchMax );
		}

		doBlockAction( x, y, destroy, pickAtFn )
		{
			var bPos = new Vector( Math.floor( this.pos.x ), Math.floor( this.pos.y ), Math.floor( this.pos.z ) );
			var block = pickAtFn( new Vector( bPos.x - 4, bPos.y - 4, bPos.z - 4 ), new Vector( bPos.x + 4, bPos.y + 4, bPos.z + 4 ), x, y );
			
			if ( block != false )
			{
				var obj = this.world;
				
				if ( destroy )
					obj.setBlock( block.x, block.y, block.z, BlockType.AIR );
				else
					obj.setBlock( block.x + block.n.x, block.y + block.n.y, block.z + block.n.z, this.owner.viewMaterial.buildMaterial );
			}
		}

		getEyeHeight(forceStand) {
			return forceStand ? 1.7 : this.crawl ? 0.8 : this.crouch ? 1.3 : 1.7;		// as headFor
		}

		// A leap (js/play.js, a tap on the world): a jump that carries one dx,dy along the ground and
		// lands dz higher (or lower), whatever the keys say meanwhile. False if a jump can't rise dz.
		// The frames step gravity a little coarsely, so it lands a few centimetres short.
		leapTo(dx,dy,dz) {
			let v = Physics.jumpSpeed, g = Physics.gravity;
			let disc = v*v + 2*g*dz;
			if( disc < 0 ) return false;
			let t = (-v - Math.sqrt(disc)) / g;	// the later of the two times the jump is dz up: coming down
			// Awry (a disease, js/play.js, Diseases): now and then it veers 40 to 100 degrees either
			// way and carries 60% to 120% as far.
			let awry = Random.Play.randomFloat < this.awry;
			if( awry ) {
				let a = ( 40 + 60*Random.Play.randomFloat ) * Math.PI/180 * ( Random.Play.randomFloat < 0.5 ? -1 : 1 ), k = 0.6 + 0.6*Random.Play.randomFloat;
				[ dx, dy ] = [ ( dx*Math.cos(a) - dy*Math.sin(a) )*k, ( dx*Math.sin(a) + dy*Math.cos(a) )*k ];
			}
			this.leap = { vx: dx/t, vy: dy/t, frames: 0, awry: awry, flight: t, age: 0 };
			this.jumped = true;
			this.velocity.z = v;
			this.onGround = false;
			return true;
		}
		// A hop (Ken, 7 Dec 2026: knockback "should look like a hop and not like merely sliding"): thrown
		// dx,dy along the ground, rise blocks up at its height, landing level (or falling on, past an
		// edge), whatever the keys say meanwhile; walls stop it. Not a jump: nothing it reaches takes hold.
		hop(dx,dy,rise) {
			let v = Math.sqrt( -2*Physics.gravity*rise ), t = 2*v / -Physics.gravity;
			this.climb = null;
			this.slide = null;
			this.leap = { vx: dx/t, vy: dy/t, frames: 0, awry: false, flight: t, age: 0 };
			this.jumped = false;
			this.velocity.z = v;
			this.onGround = false;
		}
		// How high a jump rises, in blocks.
		leapHeight() {
			return Physics.jumpSpeed*Physics.jumpSpeed / (-2*Physics.gravity);
		}
		// A leap at speed along the unit way ux,uy, landing level.
		// more: blocks further (a golden frog's, perks).
		leapAlong(ux,uy,speed,more=0) {
			let t = 2*Physics.jumpSpeed / -Physics.gravity;
			return this.leapTo( ux*(speed*t+more), uy*(speed*t+more), 0 );
		}
		// A short step on the ground to x,y (js/play.js, tap: one's own block's edge), at walking
		// speed, whatever the keys say meanwhile till one presses them (update). No leap: one stays on the ground.
		slideTo(x,y) {
			this.leap = null;
			this.slide = { x: x, y: y };
		}
		// Where on the block bx,by the body's footprint lies flush with its edge or corner nearest the
		// way it faces (yaw), snapped to the 8 ways (the 4 sides and the 4 corners): { x, y } (Ken,
		// 2 Dec 2026: "if I look down, and tap my own block, I am moved to the very edge of it, with
		// 8 main directions depending on my facing"). Toward a side, it keeps its place along that
		// side, but wholly on the block. A hair inside the edge, as a sweep stops flush (sweep), so
		// the box never reaches into the next column.
		edgeOf(bx,by) {
			let hw = Physics.halfWidth, eps = 1e-4;
			let oct = Math.round( Math.atan2( Math.cos(this.yaw), Math.sin(this.yaw) ) / (Math.PI/4) );	// 0 east (+x), 2 north (+y)
			let wx = Math.round( Math.cos( oct*Math.PI/4 ) ), wy = Math.round( Math.sin( oct*Math.PI/4 ) );
			let lo = (b) => b + hw + eps, hi = (b) => b + 1 - hw - eps;
			let at = (w,b,p) => w > 0 ? hi(b) : w < 0 ? lo(b) : Math.clamp( p, lo(b), hi(b) );
			return { x: at( wx, bx, this.pos.x ), y: at( wy, by, this.pos.y ) };
		}
		// Blocks from the body's middle to each side of its footprint (js/play.js draws it, FootDraw).
		halfWidth() { return Physics.halfWidth; }
		// The speed one moves at, walking or sprinting: a golden cheetah sprints faster (perks).
		walkSpeed() { return Physics.walk; }
		sprintSpeed() { return Physics.sprint + this.perks.sprintMore; }

		// The wetness (js/entities.js, Conditions) the fluid at one's chest gives, or null: none there, or one that gives none
		// (burning oil). Ken, 20 Dec 2026: "chest deep is enough to change liquid coverage state"; so shallower changes
		// nothing. The chest is as high as one stands, crouches or crawls now.
		coatedBy() {
			let f = this.world.fluidOver( this.pos.x, this.pos.y, this.pos.z + this.getEyeHeight()*ChestAt );
			return f && f.coats;
		}

		getHeadHeight(forceStand) {
			return this.getEyeHeight(forceStand)+0.1;
		}

		getEyePos()
		{
			return this.pos.add( new Vector( 0.0, 0.0, this.getEyeHeight() - (this.eyeLag || 0) ) );
		}

		// A body is a box: hw blocks to each side of pos, and getHeadHeight() tall from pos (its feet).
		// Movement is swept one axis at a time in sub-steps under a block, so no frame, however slow,
		// can carry it through a floor or wall (the old per-frame test did: Ocular, 29 Nov 2026,
		// a jump on a stair fell out of the world). Walking into a one-block rise steps up onto it.
		update()
		{
			let now = gameTime()*1000;	// game time (js/time.js), in ms
			if( this.lastUpdate == null ) {
				this.lastUpdate = now;
				return;
			}
			// A long stall (a hidden page, a breakpoint) is taken as a short one, not a launch.
			let delta = Math.min( (now - this.lastUpdate) / 1000, Physics.maxDelta );
			this.lastUpdate = now;

			this.angles[0] = this.pitch;
			this.angles[1] = this.yaw;

			let swim = this.perks.swimAsWalk ? Physics.walk : Physics.swim;	// a golden fish swims as fast as one walks
			// A golden mouse crawls at crawlAs of the walk (Ken, 1 Dec 2026: "80% the speed of walking").
			let crawl = this.crawl && this.perks.crawlAs ? Physics.walk * this.perks.crawlAs : Physics.crouch;
			let maxSpeed = ( this.inFluid ? swim : this.crawl ? crawl : this.crouch ? Physics.crouch : this.sprint ? this.sprintSpeed() : Physics.walk ) * this.pace;
			// The blocks no body walks into (js/traps.js: a wall spear's spears, out), if this world
			// has traps; in one, in the band its spears fill, a sixth of the base crawl, and no leap.
			let bars = this.world.bars;
			this.speared = !!bars && bars.count > 0 && this.barred( Math.floor(this.pos.x), Math.floor(this.pos.y), this.pos.z, this.getHeadHeight() );
			if( this.speared ) { maxSpeed = Physics.crouch * Physics.speared * this.pace; this.leap = null; }
			if( this.held ) { maxSpeed *= this.held.slows; this.leap = null; if( !this.inFluid ) this.jump = false; }
			let fx = Math.cos( Math.PI / 2 - this.yaw );
			let fy = Math.sin( Math.PI / 2 - this.yaw );
			let sx = Math.cos( Math.PI - this.yaw );
			let sy = Math.sin( Math.PI - this.yaw );
			// In water one swims the way one looks, up or down too (Ken, 1 Dec 2026: "if i look up while
			// swimming i should swim up in the look direction"): forward's part along the ground.
			let level = this.inFluid ? Math.cos( this.pitch ) : 1;
			let vx = (fx * this.forward * level + sx * this.sideways) * maxSpeed;
			let vy = (fy * this.forward * level + sy * this.sideways) * maxSpeed;
			let speed = Math.sqrt( vx*vx + vy*vy );
			if( speed > maxSpeed ) {
				vx *= maxSpeed / speed;
				vy *= maxSpeed / speed;
			}
			let velocity = this.velocity;
			velocity.x = vx;
			velocity.y = vy;
			// A leap carries on as it began, whatever the keys say, till it lands.
			if( this.leap && (this.collide === false || this.climb) ) this.leap = null;
			// In a fluid a leap carries one no longer than its flight would have (flight, s): water lands nothing, so a hop
			// that came down in it went on at its speed across the whole pool (Ken, 15 Dec 2026, n18: a gas blast's knock,
			// "pushed back ... all the way to the far side of the room").
			if( this.leap && ( this.leap.age += delta ) > this.leap.flight && this.inFluid ) this.leap = null;
			if( this.leap ) {
				velocity.x = this.leap.vx;
				velocity.y = this.leap.vy;
			}
			if( this.halt ) { velocity.x = 0; velocity.y = 0; }	// stopped by what it jumped into: it only falls, till it lands
			// A step to a spot on one's own block (slideTo) goes on at walking speed till it's there;
			// a key or stick, a leap, or leaving the ground ends it where it is.
			if( this.slide ) {
				let s = this.slide, dx = s.x - this.pos.x, dy = s.y - this.pos.y, dist = Math.hypot( dx, dy );
				if( dist < 1e-6 || this.forward || this.sideways || this.leap || this.climb || this.inFluid || !this.onGround || this.collide === false ) this.slide = null;
				else {
					let v = Math.min( Physics.walk, dist/delta );	// arriving exactly, not past it
					velocity.x = dx/dist*v;
					velocity.y = dy/dist*v;
				}
			}

			if( this.climb && this.collide !== false ) {
				this.fallTop = null;	// on a wall: a fall starts from where it lets go
				this.halt = false;
				this.updateClimb( delta, vx, vy, maxSpeed );
				return;
			}

			if( this.collide === false ) {
				// Flying: no gravity, no walls; r and f (or the touch buttons) rise and sink.
				this.climb = null;
				this.lunge = null;
				this.jumped = false;
				velocity.z = (this.up || 0) * maxSpeed;
				this.jump = false;
				this.pos = new Vector( this.pos.x + velocity.x*delta, this.pos.y + velocity.y*delta, this.pos.z + velocity.z*delta );
				this.falling = false;
				return;
			}

			let feet = this.world.getBlock( Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z) );
			this.inFluid = !!this.world.fluidAt( Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z) );	// the wet layer too (js/world.js, fluidAt)
			this.atSurface = !this.world.fluidOver( this.pos.x, this.pos.y, this.pos.z + this.getEyeHeight() );	// the eye over the fluid's drawn top

			if( this.inFluid && this.sinks ) velocity.z = Math.max( velocity.z + Physics.gravity*delta, -Physics.sink );	// it can't swim: down, slowly, to the bottom
			else if( this.inFluid ) {
				let look = this.forward * Math.sin( this.pitch ) * maxSpeed;	// swimming up or down the way one looks
				if( this.atSurface && look < 0 && this.pitch > Physics.surfaceDive ) look = 0;	// along the surface, seeing what's under one
				// Looking up lifts one to the surface and no higher: only a jump (swimOut) lifts one out, onto a bank (Ken, 14 Dec
				// 2026, n8: rising out and dropping back in, one went at a walk's speed, not a swim's).
				if( this.atSurface && look > 0 ) look = 0;
				if( this.jump ) velocity.z = this.atSurface ? Physics.swimOut : Physics.swimUp;
				else if( Math.abs(look) > 0.01 ) velocity.z = look;
				// Idle, one floats where one is (Ken, 1 Dec 2026: "one does not sink in water by
				// default"): whatever rise or fall one had dies away.
				else velocity.z *= Math.max( 0, 1 - Physics.floatStill * delta );
				// Held: one's own swimming slowed (look, by maxSpeed), and dragged down, harder than one swims up (Ken: "it does so
				// more strongly than the player can swim upward"), till the floor stops it.
				if( this.held ) velocity.z = ( this.jump ? Physics.swimUp*this.held.slows : look ) - this.held.drags;
				// The current where one's feet are, if this world has currents (a carved one's;
				// js/carve.js, toWorld): level, added to one's swimming, so idle it drifts one;
				// falling, it carries one down faster than one swims up.
				let flow = this.world.flow ? this.world.flow[ this.world.index( Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z) ) ] : 0;
				if( flow & 128 ) {
					velocity.z = ( this.jump ? Physics.swimUp : look > 0 ? look : Math.min( velocity.z, 0 ) ) - (flow & 127) * Physics.fallStep;
				}
				else if( flow ) {
					let way = (flow & 15) * Math.PI / 8, speed = ((flow >> 4) & 7) * Physics.currentStep;
					let cx = Math.cos(way), cy = Math.sin(way);
					velocity.x += cx * speed;
					velocity.y += cy * speed;
					// Out of air, one makes no headway against it; every other way still swims (Ken, 1 Dec 2026).
					let against = velocity.x*cx + velocity.y*cy;
					if( this.swept && against < 0 ) { velocity.x -= against*cx; velocity.y -= against*cy; }
				}
			}
			else {
				if( this.jump && this.onGround ) {
					velocity.z = Physics.jumpSpeed;
					this.jumped = true;
				}
				velocity.z = Math.max( velocity.z + Physics.gravity * delta, -Physics.fallMax );
			}
			this.jump = false;

			let p = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
			let h = this.getHeadHeight();
			let wasOnGround = this.onGround;
			let grab = null;

			for( let axis of ['x','y'] ) {
				let want = velocity[axis] * delta;
				if( want == 0 ) continue;
				let from = p[axis];
				let blocked = this.sweep( p, axis, want, h );
				if( blocked && (wasOnGround || this.inFluid) && this.tryStepUp( p, axis, want, h ) ) {
					blocked = false;
				}
				if( bars && bars.count && this.keepOut( p, axis, from, h ) ) blocked = true;
				if( blocked ) {
					// From the ground, pushing into a climbable wall grabs it, facing it within 45° and
					// looking up (looking down, one would climb down at once onto the floor). In the air
					// from a jump or a leap, the body's motion into it grabs it on contact, whatever the
					// keys or the facing (Ken, 2 Dec 2026: "if the player jumps at a wall they can climb,
					// when they arrive at the wall they start climbing").
					let n = axis == 'x' ? { x: Math.sign(want), y: 0 } : { x: 0, y: Math.sign(want) };
					let facing = fx*n.x + fy*n.y >= Physics.grabFacing;
					let into = Math.abs(velocity[axis]) >= Physics.grabInto * maxSpeed;
					let fromGround = !this.climbByTap && wasOnGround && facing && this.pitch > 0;	// by tap, walking in never takes hold
					let jumpedAt = !wasOnGround && this.jumped;
					if( !this.inFluid && into && ( fromGround || jumpedAt ) && this.onWall( p, n ) ) grab = n;
					velocity[axis] = 0;
				}
			}

			let landed = false;
			if( velocity.z != 0 ) {
				let blocked = this.sweep( p, 'z', velocity.z * delta, h );
				if( blocked ) {
					landed = velocity.z < 0;
					velocity.z = 0;
				}
			}
			this.onGround = landed || !this.boxFree( p.x, p.y, p.z - 0.02, h );
			this.falling = !this.onGround;
			if( this.onGround || this.inFluid ) { this.jumped = false; this.halt = false; }
			// Its fall (fallTop, falls, lastDrop): how far it came down, counted as it lands.
			if( !this.onGround && !this.inFluid ) this.fallTop = this.fallTop === null ? p.z : Math.max( this.fallTop, p.z );
			else {
				if( this.fallTop !== null && this.onGround && this.fallTop > p.z ) { this.falls += 1; this.lastDrop = this.fallTop - p.z; }
				this.fallTop = null;
			}
			// A leap ends on landing (or if, a few frames on, it never left the ground: a low ceiling).
			if( this.leap && this.onGround && ( this.leap.frames++ > 0 && velocity.z <= 0 ) ) this.leap = null;
			// Walking off an edge is a fall. In the air, wanting to move toward a climbable wall
			// within half a block takes hold of it at once, whichever way one faces (Ken, 30 Nov
			// 2026: "if I walk off an edge with W and immediately change to S, I grab the wall"):
			// the keys' way, not the body's motion, is what counts. By tap, only in a jump or leap: a
			// walk off an edge is a fall.
			if( !grab && !this.onGround && !this.inFluid && ( !this.climbByTap || this.jumped ) ) {
				let best = Physics.grabInto * maxSpeed;
				for( let n of WallWays ) {
					let toward = vx*n.x + vy*n.y;
					if( toward >= best && this.onWall( p, n ) ) { grab = n; best = toward; }
				}
			}
			if( grab ) {
				// From a jump, w climbs up unless the gaze is down past 30° (jumpClimbDown): one jumped
				// at the wall to climb it. Otherwise up only looking up (a walk off an edge, s climbs back up).
				// (By look only: by push, forward always climbs up; updateClimb.)
				this.takeHold( grab, this.jumped ? this.pitch >= -Physics.jumpClimbDown : this.pitch > 0 );
			}

			this.eyeLag = Math.max( 0, (this.eyeLag || 0) - delta * Physics.stepSmooth );
			this.pos = new Vector( p.x, p.y, p.z );

			if( this.pos.z < Physics.voidZ ) {
				// The dungeon is sealed in rock (Membrane.vacPak), so this is a bug: say where, then go back.
				let msg = 'Fell out of the world at '+this.pos.x.toFixed(1)+','+this.pos.y.toFixed(1)+': collision let the body through. Back to the spawn point.';
				console.error( msg );
				if( window.voxShowError ) window.voxShowError( msg );
				this.pos = new Vector( this.world.spawnPoint.x, this.world.spawnPoint.y, this.world.spawnPoint.z );
				this.velocity = new Vector( 0, 0, 0 );
			}
		}

		// Whether a box from z, h tall, meets the spears in block x,y,bz (world.bars: each entry a
		// wall spear, js/traps.js, whose lo and hi are the heights its spears fill). Feet over hi
		// are over them (Ken, t27: "a natural jump ... no special exception").
		barAt( x, y, bz, z, h ) {
			let list = this.world.bars.at( x, y, bz );
			for( let i=0 ; i<list.length ; ++i ) if( z < list[i].hi && z+h > list[i].lo ) return true;
			return false;
		}
		// Whether a box from z, h tall, in column x,y meets the spears there, in any block it's in.
		barred( x, y, z, h ) {
			for( let bz=Math.floor(z) ; bz<=Math.floor(z+h-1e-6) ; ++bz ) if( this.barAt( x, y, bz, z, h ) ) return true;
			return false;
		}

		// Keeps the box out of the spears in world.bars (js/traps.js: a wall spear's spears, out,
		// the band of heights they fill in its speared blocks): moving along axis (from: where it was
		// along it) into one it wasn't in, its box meeting the band, it stops flush against the face
		// it would cross; a box whose feet are over the band passes over. A body whose middle is in
		// one, in the band, is free, only slowed (Physics.speared), any way it goes, into the
		// speared blocks beside it too (Ken, 2 Dec 2026, t26: backing out is quick, going on through
		// slow, never blocked); one only overlapping one's edge (it has just stepped out, or the
		// spears came out beside it) may move only away from it. True if it was stopped.
		keepOut( p, axis, from, h ) {
			let hw = Physics.halfWidth, stopped = false;
			let ox = axis == 'x' ? from : p.x, oy = axis == 'y' ? from : p.y, d = p[axis] - from;
			let z0 = Math.floor(p.z), z1 = Math.floor(p.z+h-1e-6);
			if( this.barred( Math.floor(ox), Math.floor(oy), p.z, h ) ) return false;	// its middle in the spears
			for( let bx=Math.floor(p.x-hw) ; bx<=Math.floor(p.x+hw) ; ++bx )
				for( let by=Math.floor(p.y-hw) ; by<=Math.floor(p.y+hw) ; ++by )
					for( let bz=z0 ; bz<=z1 ; ++bz ) {
						if( !this.barAt( bx, by, bz, p.z, h ) ) continue;
						if( ox+hw > bx && ox-hw < bx+1 && oy+hw > by && oy-hw < by+1 ) {	// in it before
							if( Math.floor(ox) == bx && Math.floor(oy) == by ) continue;	// its middle in it: in the spears
							let c = ( axis == 'x' ? bx : by ) + 0.5;
							if( Math.abs( p[axis] - c ) >= Math.abs( from - c ) ) continue;	// away from it
							p[axis] = from;
							stopped = true;
							continue;
						}
						let face = axis == 'x' ? bx : by;
						p[axis] = d > 0 ? face - hw - 1e-4 : face + 1 + hw + 1e-4;
						stopped = true;
					}
			return stopped;
		}

		// The lowest block z a seeping body (seeps: an ooze) passes through what doesn't fill its cell:
		// its feet's, and up. What's under its feet it stands on, a bridge or a crate's top as a floor.
		seepsFrom() { return this.seeps ? Math.floor( this.pos.z + 1e-3 ) : Infinity; }

		isSolid( x, y, z ) {
			let block = this.world.getBlock( x, y, z );
			return !block.passable && !block.isFluid && !( block.seepable && z >= this.seepsFrom() );
		}

		boxFree( x, y, z, h ) {
			return this.meets( x, y, z, h, Meet.any, null, 0 ) == 0;
		}

		// The solid the body's box at x,y,z, h tall, meets: each block's whole, or its boxes, a
		// slab's or a stair's halves (js/dataBlocks.js, Block.boxes; Ken, 3 Dec 2026, r14: "real
		// half-height blocks"). What it says, by ask: Meet.any, 1 if it meets any, else 0; Meet.top,
		// the highest top it meets (-Infinity if none); Meet.flush, where along axis the box stands
		// flush against what it meets, come the way s (its sign), meeting none of it. A whole block
		// meets the box whenever the box reaches into its cell (touching an x or y face counts, so
		// sweep stops 1e-4 clear); a box only where they overlap by more than a hair, so feet on a
		// slab's top stand on it. No allocation: it runs every sub-step.
		meets( x, y, z, h, ask, axis, s ) {
			let hw = Physics.halfWidth, e = 1e-6, eps = 1e-4;
			let x0 = Math.floor(x-hw), x1 = Math.floor(x+hw);
			let y0 = Math.floor(y-hw), y1 = Math.floor(y+hw);
			let z0 = Math.floor(z), z1 = Math.floor(z+h-1e-6);
			let best = ask == Meet.flush && s > 0 ? Infinity : -Infinity, seepZ = this.seepsFrom();
			for( let bx=x0 ; bx<=x1 ; ++bx )
				for( let by=y0 ; by<=y1 ; ++by )
					for( let bz=z0 ; bz<=z1 ; ++bz ) {
						let block = this.world.getBlock( bx, by, bz );
						if( block.passable || block.isFluid || ( block.seepable && bz >= seepZ ) ) continue;	// an ooze seeps through what doesn't fill its cell (js/dataBlocks.js, seepable)
						let b = block.boxes, n = b ? b.length : 6;
						for( let k=0 ; k<n ; k+=6 ) {
							let lz = bz, hz = bz+1, lx = bx, hx = bx+1, ly = by, hy = by+1;
							if( b ) {
								lz = bz+b[k]; hz = bz+b[k+1]; lx = bx+b[k+2]; hx = bx+b[k+3]; ly = by+b[k+4]; hy = by+b[k+5];
								if( !( z < hz-e && z+h > lz+e && x-hw < hx-e && x+hw > lx+e && y-hw < hy-e && y+hw > ly+e ) ) continue;
							}
							if( ask == Meet.any ) return 1;
							if( ask == Meet.top ) { if( hz > best ) best = hz; continue; }
							let at = axis == 'z' ? ( s < 0 ? hz : lz - h - eps ) : axis == 'x' ? ( s < 0 ? hx + hw + eps : lx - hw - eps ) : ( s < 0 ? hy + hw + eps : ly - hw - eps );
							if( s < 0 ? at > best : at < best ) best = at;
						}
					}
			// What moves apart from the blocks (world.movers: a lift's deck, js/play.js, liftFrame): each a box,
			// [ x0, y0, z0, x1, y1, z1 ] in world blocks, met as a slab's box is. Genuinely optional: most worlds have none.
			let mv = this.world.movers;
			if( mv ) for( let k=0 ; k<mv.length ; ++k ) {
				let m = mv[k];
				if( !( z < m[5]-e && z+h > m[2]+e && x-hw < m[3]-e && x+hw > m[0]+e && y-hw < m[4]-e && y+hw > m[1]+e ) ) continue;
				if( ask == Meet.any ) return 1;
				if( ask == Meet.top ) { if( m[5] > best ) best = m[5]; continue; }
				let at = axis == 'z' ? ( s < 0 ? m[5] : m[2] - h - eps ) : axis == 'x' ? ( s < 0 ? m[3] + hw + eps : m[0] - hw - eps ) : ( s < 0 ? m[4] + hw + eps : m[1] - hw - eps );
				if( s < 0 ? at > best : at < best ) best = at;
			}
			return ask == Meet.any ? 0 : best;
		}

		// Moves p along axis by d, in sub-steps under Physics.maxStep, stopping flush against the
		// first solid block. Returns true if it was stopped.
		sweep( p, axis, d, h ) {
			let n = Math.max( 1, Math.ceil( Math.abs(d) / Physics.maxStep ) );
			let s = d / n;
			for( let i=0 ; i<n ; ++i ) {
				let next = p[axis] + s;
				let q = { x: p.x, y: p.y, z: p.z };
				q[axis] = next;
				if( this.boxFree( q.x, q.y, q.z, h ) ) {
					p[axis] = next;
					continue;
				}
				// Flush against the face that stopped us: a block's, or a slab's or stair's half's (meets).
				p[axis] = this.meets( q.x, q.y, q.z, h, Meet.flush, axis, s );
				if( !isFinite( p[axis] ) || !this.boxFree( p.x, p.y, p.z, h ) ) {
					// Never leave the body inside a block: undo this sub-step.
					p[axis] = next - s;
				}
				return true;
			}
			return false;
		}

		// Blocked walking along axis: if the rise ahead is one block or less and there is headroom,
		// climb onto it and carry on. The rise is the top of what's in the way a few hundredths on
		// (meets): a block's, or half a block, a slab's or a stair's lower half, so a stair is
		// climbed half a block at a time (Ken, 3 Dec 2026, r14: "rise half a block at a time and
		// feel smooth underfoot").
		tryStepUp( p, axis, want, h ) {
			let d = Math.sign(want) * Math.min( Math.abs(want), 0.05 );
			let top = this.meets( axis == 'x' ? p.x + d : p.x, axis == 'y' ? p.y + d : p.y, p.z, h, Meet.top, null, 0 );
			if( top <= p.z + 1e-6 || top - p.z > Physics.stepHeight + 1e-6 ) return false;
			if( !this.boxFree( p.x, p.y, top, h ) ) return false;
			let q = { x: p.x, y: p.y, z: top };
			if( this.sweep( q, axis, want, h ) && q[axis] == p[axis] ) return false;
			this.eyeLag = Math.min( 1, (this.eyeLag || 0) + (top - p.z) );
			p.x = q.x; p.y = q.y; p.z = q.z;
			return true;
		}

		// ---- Climbing (Ken, 30 Nov 2026) ----
		// On a climbable wall the body hangs where it is, out of gravity's reach. Moving, it climbs:
		// by push (climbByPush), w (or the stick pushed up) up and s down, whatever the gaze; by look,
		// w the way it looks (up or down), s the other way. Either way at half the speed it would walk
		// (sprinting faster, as on the ground); along the wall the same. A jump goes along the wall, up or down the same way (up when no key is held),
		// half as far as a jump along the ground carries, so it can pass a block of wall one can't
		// climb. Nothing takes it off the wall but two things: climbing down onto a floor, or climbing
		// up over the wall's top onto a floor with room to stand, crouch or crawl; either way it
		// crouches or crawls if the room is low.
		//
		// Where it holds the wall is the middle of the body's bottom block: its centre across, half
		// a block up from its feet. A move or jump that would take that point off climbable wall goes
		// as far as the wall's edge and no farther, but the wall's top lets the body climb till its
		// feet are level with it, then over.

		// The wall block beside the body's holding point, one step n into the wall, if the body is
		// close enough to it.
		wallAt( p, n, z ) {
			if( this.wallGap( p, n ) > Physics.grabGap ) return null;
			return { x: Math.floor(p.x) + n.x, y: Math.floor(p.y) + n.y, z: Math.floor( z + 0.5 ) };
		}

		// Blocks between the body's side and the face of the wall n of it (the column beside the
		// one its centre is in); below zero once its footprint is over that column.
		wallGap( p, n ) {
			let hw = Physics.halfWidth;
			let wx = Math.floor(p.x) + n.x, wy = Math.floor(p.y) + n.y;
			return n.x > 0 ? wx - (p.x+hw) : n.x < 0 ? (p.x-hw) - (wx+1) : n.y > 0 ? wy - (p.y+hw) : (p.y-hw) - (wy+1);
		}

		// Climbing stone; or with a golden spider (perks), any solid block (Ken, 1 Dec 2026: "lets you climb any wall").
		isClimbable( x, y, z ) {
			let b = this.world.getBlock( x, y, z );
			return !!b.climbable || ( this.perks.climbAny && !b.passable && !b.isFluid );
		}

		// Whether the block at height z in the column the body at p is in is a ladder or vine on wall
		// n of it (BlockData climbIn; Ken, 2 Dec 2026: "air equivalent blocks that allow player to
		// climb"): one in it holds that wall as if it were climbable rock.
		rungAt( p, n, z ) {
			let r = this.world.getBlock( Math.floor(p.x), Math.floor(p.y), z ).climbIn;
			return !!r && r.x == n.x && r.y == n.y;
		}

		// Whether a body at p holds climbable wall n of it: its holding point on a climbable block, or
		// in a ladder or vine on that wall (rungAt), or just over the top of either with its feet no
		// higher than that top. Over a ladder's top the wall may go on up (a ladder up through a
		// hole): one climbs till one's feet are level with the top, to step off there (overRungs).
		onWall( p, n, z = p.z ) {
			let w = this.wallAt( p, n, z );
			if( !w ) return false;
			if( this.isClimbable( w.x, w.y, w.z ) || this.rungAt( p, n, w.z ) ) return true;
			if( z > w.z ) return false;
			if( this.rungAt( p, n, w.z-1 ) ) return true;
			return !this.isSolid( w.x, w.y, w.z ) && this.isClimbable( w.x, w.y, w.z-1 );
		}
		// Whether the body at p holds wall n by a ladder or vine (or just over one's top), not rock.
		onRungs( p, n ) {
			let z = Math.floor( p.z + 0.5 );
			return this.rungAt( p, n, z ) || ( this.rungAt( p, n, z-1 ) && p.z <= z );
		}

		// The tallest of standing, crouching and crawling that fits at (x,y,z), or null.
		fitAt( x, y, z ) {
			for( let how of Physics.standHeights ) {
				let h = this.headFor( how );
				if( this.boxFree( x, y, z, h ) ) return how;
			}
			return null;
		}

		headFor( how ) {
			return (how == 'crawl' ? 0.8 : how == 'crouch' ? 1.3 : 1.7) + 0.1;
		}

		setFit( how ) {
			this.crouch = how == 'crouch';
			this.crawl = how == 'crawl';
		}

		updateClimb( delta, vx, vy, maxSpeed ) {
			let n = this.climb, velocity = this.velocity;
			let p = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
			let side = { x: -n.y, y: n.x };
			let moving = vx != 0 || vy != 0;
			let along = vx*side.x + vy*side.y;
			// By push: forward climbs up and back climbs down, whatever the gaze and whichever way one
			// faces the wall (Ken, 2 Dec 2026: "pushing up with my finger, on the left side of the
			// phone, always climb up no matter the look direction, and pushing down always climbs
			// down"). The touch stick and w and s set the same forward (js/touchControls.js,
			// js/playerControls.js).
			// By look: w climbs the way one looks, s the other way, whichever way one faces the wall (Ken,
			// 30 Nov 2026, in place of "toward the wall"); a gaze within 20° of level keeps the way
			// it went, so a wobble at the horizon doesn't turn it. Moving only along the wall (a, d)
			// climbs neither way.
			if( this.pitch > Physics.climbLook ) this.climbUp = true;
			else if( this.pitch < -Physics.climbLook ) this.climbUp = false;
			let climbDir = this.forward == 0 ? 0 : this.climbByPush ? Math.sign( this.forward ) : (this.climbUp == (this.forward > 0)) ? 1 : -1;
			// The body fits itself to the room beside the wall: crouching or crawling where it is low.
			let fit = this.fitAt( p.x, p.y, p.z );
			if( fit ) this.setFit( fit );
			let h = this.getHeadHeight();
			if( this.jump && !this.lunge ) this.lunge = this.climbJumpTo( p, n, moving && climbDir ? climbDir : 1 );
			this.jump = false;

			let goingDown = climbDir < 0;
			let over = false;		// gone on over the wall's top this step
			if( this.lunge ) {
				// A jump along the wall, to where climbJumpTo found it lands, passing any gap; one
				// that carries over the wall's top goes on over it at the same speed, onto the floor.
				let l = this.lunge;
				let go = Physics.climbJumpSpeed * delta;
				if( l.top !== null && p.z + go >= l.top ) {
					over = this.overTop( p, n, l.top, p.z + go - l.top );
					if( !over ) {
						this.lunge = null;
						if( l.top - 1e-3 > p.z ) this.sweep( p, 'z', l.top - 1e-3 - p.z, h );
					}
				}
				else {
					let dz = Math.sign( l.to - p.z ) * Math.min( Math.abs( l.to - p.z ), go );
					goingDown = dz < 0;
					let blocked = dz != 0 && this.sweep( p, 'z', dz, h );
					if( blocked || Math.abs( l.to - p.z ) < 1e-6 ) this.lunge = null;
				}
			}
			else if( climbDir ) {
				// Climbing, never off the wall's edge but over its top.
				let dz = climbDir * Physics.climbRate * Math.min( 1, Math.abs(this.forward) ) * maxSpeed * delta;
				if( dz > 0 ) {
					let top = this.wallTop( p, n );
					if( top !== null && p.z + dz >= top ) {
						over = this.overTop( p, n, top, p.z + dz - top );
						// No room up there: up to just under the top, holding on.
						dz = over ? 0 : Math.max( 0, top - 1e-3 - p.z );
					}
					else dz = this.toEdge( p, n, dz );
				}
				else dz = this.toEdge( p, n, dz );
				if( dz ) this.sweep( p, 'z', dz, h );
			}
			h = this.getHeadHeight();	// overTop may have crouched it
			let ds = this.lunge ? 0 : along * Physics.climbSideRate * delta;
			if( ds ) {
				let axis = side.x ? 'x' : 'y';
				let s = ds * (side.x || side.y);
				// Along the wall, stopping at its side edge; in an inside corner, pushing on into a
				// climbable wall there turns onto it.
				let q = { x: p.x, y: p.y, z: p.z };
				q[axis] += s;
				if( this.onWall( q, n ) ) this.sweep( p, axis, s, h );
				// Off a ladder or vine's side one lets go (Ken: "or by moving away off it"), to fall
				// or stand where one is (below): it's no edge to hold at, as rock is.
				else if( this.onRungs( p, n ) ) this.sweep( p, axis, s, h );
				else {
					let edge = this.edgeAlong( p, n, axis, s );
					if( edge ) this.sweep( p, axis, edge, h );
					else if( this.roundCorner( p, n, axis, s, h ) ) n = this.climb;	// at the edge, the wall wrapping round it: onto its side
				}
				let m = { x: axis == 'x' ? Math.sign(s) : 0, y: axis == 'y' ? Math.sign(s) : 0 };
				if( this.onWall( p, m ) && !this.boxFree( p.x + m.x*0.05, p.y + m.y*0.05, p.z, h ) ) this.climb = n = m;
			}
			// Closing on the wall till flush against it (taken hold of from up to half a block off), and
			// no farther: level with the wall's top nothing would stop it, and only climbing on
			// carries the body over (overTop).
			let close = Math.min( this.wallGap( p, n ) - 1e-4, Physics.climbFlush * delta );
			if( close > 0 ) this.sweep( p, n.x ? 'x' : 'y', (n.x || n.y) * close, h );
			// Down onto a floor, or on over the wall's top till some of the footprint is over the
			// floor there, as on any edge: standing, off the wall.
			if( (goingDown || over) && !this.boxFree( p.x, p.y, p.z - 0.02, h ) ) {
				this.leaveWall( p, true );
				return;
			}
			if( !this.lunge && !this.onWall( p, n ) ) {
				// The wall is gone from under one's hands (dug away), or one moved off a ladder's
				// side: fall, or stand if one is on a floor. (A jump may pass a gap: it was sure of
				// wall where it lands.)
				this.leaveWall( p, !this.boxFree( p.x, p.y, p.z - 0.02, h ) );
				return;
			}
			velocity.x = velocity.y = velocity.z = 0;
			this.onGround = false;
			this.falling = false;
			this.eyeLag = Math.max( 0, (this.eyeLag || 0) - delta * Physics.stepSmooth );
			this.pos = new Vector( p.x, p.y, p.z );
		}

		// Where a jump along the wall, up (dir 1) or down (-1), lands: half as far as a jump carries
		// one along the ground at the speed one would walk or sprint, or less if the wall ends
		// first, but over a gap if there is wall beyond it. { to, top }: top is the wall's top when
		// the jump carries over it, to climb out onto.
		climbJumpTo( p, n, dir ) {
			let reach = jumpReach( this.sprint ? this.sprintSpeed() : Physics.walk ) * Physics.climbJump;
			let to = p.z + this.toEdge( p, n, dir * reach );
			let top = null;
			if( dir > 0 ) {
				let t = this.wallTop( { x: p.x, y: p.y, z: to }, n );
				if( t !== null && p.z + reach >= t ) top = to = t;
			}
			return { to: to, top: top };
		}

		// The height of the wall's top above the body's holding point, if the wall ends there with
		// open air over it: the floor one would climb out onto. Null if the wall goes on up.
		wallTop( p, n ) {
			let w = this.wallAt( p, n, p.z );
			if( !w ) return null;
			if( this.isClimbable( w.x, w.y, w.z ) && !this.isSolid( w.x, w.y, w.z+1 ) ) return w.z + 1;
			if( !this.isSolid( w.x, w.y, w.z ) && this.isClimbable( w.x, w.y, w.z-1 ) ) return w.z;
			// A ladder's or vine's top, with room over it in its own column.
			let cx = Math.floor(p.x), cy = Math.floor(p.y);
			if( this.rungAt( p, n, w.z ) && !this.rungAt( p, n, w.z+1 ) && !this.isSolid( cx, cy, w.z+1 ) ) return w.z + 1;
			if( !this.rungAt( p, n, w.z ) && this.rungAt( p, n, w.z-1 ) && !this.isSolid( cx, cy, w.z ) ) return w.z;
			return null;
		}

		// How far of dz (up or down) the body may climb and still hold the wall at the end: all of
		// it if it ends on the wall (even past a gap), else as far as the wall's edge.
		toEdge( p, n, dz ) {
			if( this.onWall( p, n, p.z + dz ) ) return dz;
			let step = 1/32 * Math.sign(dz);
			let best = 0;
			for( let d=step ; Math.abs(d) <= Math.abs(dz) ; d+=step ) if( this.onWall( p, n, p.z + d ) ) best = d;
			return best;
		}

		// At the side edge of wall n, moving on along axis toward s: round an outside corner onto the wall block's own side
		// face, where it is climbable and there is room round the corner (Ken, 14 Dec 2026, n5: "the climbing stones kind of
		// go around a corner, I don't have any way to go around that corner myself"), as an inside corner turns onto the wall
		// one pushes into. The body moves a quarter turn round the block, flush against its side, and its look turns with
		// it, so the same push goes on along the new face. False, and nothing moved, if it can't.
		roundCorner( p, n, axis, s, h ) {
			let hw = Physics.halfWidth, m = { x: axis == 'x' ? Math.sign(s) : 0, y: axis == 'y' ? Math.sign(s) : 0 };
			let cx = Math.floor(p.x), cy = Math.floor(p.y), wx = cx + n.x, wy = cy + n.y, z = Math.floor( p.z + 0.5 );
			if( !this.isClimbable( wx, wy, z ) ) return false;	// a ladder or vine has no side to go round
			let tx = wx + m.x, ty = wy + m.y, nn = { x: -m.x, y: -m.y };	// the column beside the block's side face, facing it
			if( !this.boxFree( cx + m.x + 0.5, cy + m.y + 0.5, p.z, h ) ) return false;	// the corner's column, to pass through
			let q = { x: tx + 0.5, y: ty + 0.5, z: p.z };
			if( m.x ) q.x = m.x > 0 ? tx + hw + 1e-3 : tx + 1 - hw - 1e-3;
			else q.y = m.y > 0 ? ty + hw + 1e-3 : ty + 1 - hw - 1e-3;
			if( !this.boxFree( q.x, q.y, q.z, h ) || !this.onWall( q, nn ) ) return false;
			this.yaw += Math.atan2( nn.x, nn.y ) - Math.atan2( n.x, n.y );
			p.x = q.x; p.y = q.y;
			this.climb = nn;
			return true;
		}

		// How far along axis, toward s, the body may move and still hold the wall.
		edgeAlong( p, n, axis, s ) {
			let step = 1/32 * Math.sign(s);
			let best = 0;
			let q = { x: p.x, y: p.y, z: p.z };
			for( let d=step ; Math.abs(d) <= Math.abs(s) ; d+=step ) {
				q[axis] = p[axis] + d;
				if( this.onWall( q, n ) ) best = d;
			}
			return best;
		}

		// Over the wall's top, as Minecraft does it (Ken, 30 Nov 2026): no snap. The body rises to the
		// top, and what the rise leaves of this step's climb, rest, carries it on toward the wall,
		// over the floor there, at the same speed; it stands once any of its footprint is over that
		// floor (updateClimb). It crouches or crawls if the room beside the top, or over the floor
		// just past the edge, is low. False, and nothing moved, if there is no room for crawling.
		// Over a ladder's or vine's top (onRungs) one steps off onto a floor there: the wall's top
		// if one can, else beside, either side, or behind (a ladder up through a hole in a floor:
		// Ken, 2 Dec 2026, "off at its top onto a floor or at its bottom").
		overTop( p, n, top, rest ) {
			if( !this.onRungs( p, n ) ) return this.overTo( p, n, top, rest );
			let side = { x: -n.y, y: n.x };
			for( let d of [ n, side, { x: -side.x, y: -side.y }, { x: -n.x, y: -n.y } ] ) if( this.overTo( p, d, top, rest ) ) return true;
			return false;
		}
		// overTop, onto the floor the way d (a compass step) from the body's column.
		overTo( p, d, top, rest ) {
			let hw = Physics.halfWidth;
			let w = { x: Math.floor(p.x) + d.x, y: Math.floor(p.y) + d.y };
			if( !this.isSolid( w.x, w.y, top-1 ) ) return false;	// no floor there (a wall's top always is)
			let q = { x: p.x, y: p.y, z: top };
			if( d.x ) q.x = d.x > 0 ? w.x + hw + 0.05 : w.x + 1 - hw - 0.05;
			else q.y = d.y > 0 ? w.y + hw + 0.05 : w.y + 1 - hw - 0.05;
			let here = this.fitAt( p.x, p.y, top ), there = this.fitAt( q.x, q.y, q.z );
			if( !here || !there ) return false;
			let order = Physics.standHeights;
			let fit = order[ Math.max( order.indexOf( here ), order.indexOf( there ) ) ];
			this.setFit( fit );
			p.z = top;
			// Something in the way over the floor (fitAt above should have seen it): the jump that
			// carried it here ends, and climbing on goes no farther.
			if( this.sweep( p, d.x ? 'x' : 'y', (d.x || d.y) * rest, this.headFor( fit ) ) ) this.lunge = null;
			return true;
		}

		// Onto climbable wall n (a compass step into it), hanging still; up: whether w then climbs up
		// by look (climbUp).
		takeHold( n, up ) {
			this.climbUp = up;
			this.jumped = false;
			this.leap = null;
			this.climb = n;
			this.lunge = null;
			this.velocity.x = this.velocity.y = this.velocity.z = 0;
			this.onGround = false;
			this.falling = false;
		}

		// A tap on the climbable block x,y,z's face toward the body, n the compass step into it
		// (js/play.js, tap; climbByTap): takes hold of the wall at once if it's within reach, its
		// face the wall beside the body (within grabGap, as any hold), the block no more than one
		// along the wall from the body's own column and from a block under its feet to a block over
		// its head, and the body's holding point on climbable wall there. True if it took hold;
		// false if not (climbing already, flying, swimming, or out of reach), for the tap to do
		// what it otherwise does: a leap toward the wall, which takes hold on arrival (update).
		// By look, w then climbs up unless the gaze is down past jumpClimbDown, as from a jump:
		// one tapped the wall to climb it.
		takeHoldTapped( x, y, z, n ) {
			if( this.climb || this.collide === false || this.inFluid ) return false;
			// A tap passes through a ladder or vine (passable: js/play.js, castRay) to the wall it's on.
			let r = this.world.getBlock( x - n.x, y - n.y, z ).climbIn;
			if( r && r.x == n.x && r.y == n.y ) return this.takeHoldRungs( x - n.x, y - n.y, z, n );
			if( !this.isClimbable( x, y, z ) ) return false;
			let p = this.pos, cx = Math.floor(p.x), cy = Math.floor(p.y);
			let beside = n.x ? x == cx + n.x && Math.abs( y - cy ) <= 1 : y == cy + n.y && Math.abs( x - cx ) <= 1;
			let high = z >= Math.floor(p.z) - 1 && z <= Math.floor( p.z + this.getHeadHeight() ) + 1;
			if( !beside || !high || !this.onWall( p, n ) ) return false;
			this.takeHold( n, this.pitch >= -Physics.jumpClimbDown );
			return true;
		}

		// takeHoldTapped for the ladder or vine block x,y,z on wall n: within reach (the body in its
		// column, or the column beside it, along the wall or out from it, and the block from under its
		// feet to over its head), the body steps into its column, against the wall (a step of a
		// block at most, through open space only), and holds it at the height it's at, if that is
		// on the ladder or vine (onWall). False if not, for the tap to do what it otherwise does.
		takeHoldRungs( x, y, z, n ) {
			let p = this.pos, cx = Math.floor(p.x), cy = Math.floor(p.y);
			if( Math.abs( x - cx ) + Math.abs( y - cy ) > 1 ) return false;
			if( z < Math.floor(p.z) - 1 || z > Math.floor( p.z + this.getHeadHeight() ) + 1 ) return false;
			let hw = Physics.halfWidth, h = this.getHeadHeight();
			// Where it holds: its column's middle along the wall, a whisker off the wall.
			let to = { x: x + 0.5, y: y + 0.5, z: p.z };
			if( n.x ) to.x = n.x > 0 ? x + 1 - hw - 1e-3 : x + hw + 1e-3;
			else to.y = n.y > 0 ? y + 1 - hw - 1e-3 : y + hw + 1e-3;
			if( !this.onWall( to, n ) ) return false;
			let q = { x: p.x, y: p.y, z: p.z };
			for( let axis of ['x','y'] ) if( to[axis] != q[axis] && this.sweep( q, axis, to[axis] - q[axis], h ) ) return false;
			this.pos = new Vector( q.x, q.y, q.z );
			this.takeHold( n, this.pitch >= -Physics.jumpClimbDown );
			return true;
		}

		// Off the wall: onto the floor below (crouching or crawling if it is low), or falling.
		leaveWall( p, onFloor ) {
			this.climb = null;
			this.lunge = null;
			if( onFloor ) {
				let fit = this.fitAt( p.x, p.y, p.z );
				if( fit ) this.setFit( fit );
			}
			this.velocity.x = this.velocity.y = this.velocity.z = 0;
			this.onGround = onFloor;
			this.falling = !onFloor;
			this.pos = new Vector( p.x, p.y, p.z );
		}

		mayExitCrawl() {
			console.assert( this.crawl );
			return this.boxFree( this.pos.x, this.pos.y, this.pos.z, this.getHeadHeight(true) );
		}
	}

	return {
		Body: Body,
		Physics: Physics,	// the walk check's breath under water is checked against its swim (js/play.js, Play; js/carve.js, Breath)
	}

});



