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
		grabGap: 0.5,			// blocks between body and wall face, at most, to take hold of it in mid air, or hold it (Ken: "within about a half block")
		climbFlush: 3,			// blocks per second the body closes on the wall it holds
		standHeights: [ 'stand', 'crouch', 'crawl' ],
	};
	// How far a jump carries one along the ground at a speed: up at jumpSpeed and down again under
	// gravity, moving the while.
	let jumpReach = (speed) => speed * 2 * Physics.jumpSpeed / -Physics.gravity;
	// The four ways into a wall.
	let WallWays = [ { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 } ];

	class Body {
		constructor(owner) {
			this.owner = owner;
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
			this.crouch = false;
			this.sprite = false;
			this.climb = null;		// while climbing: the way into the wall, {x,y}, a compass step
			this.climbUp = true;	// while climbing: whether w climbs up (looking up) or down; kept while the gaze is near level
			this.lunge = null;		// a jump along the wall under way: { to: the z it lands at, top: the wall top it carries over, or null }
			this.forward = 0;
			this.sideways = 0;
			this.up = 0;
			this.pace = 1;
			// What carried treasure does to the body (js/play.js, Treasures; Play.frame sets them): none, to start.
			this.perks = { swimAsWalk: false, climbAny: false, leapMore: 0, sprintMore: 0, breathTimes: 1, crawlAs: 0, darkSight: 0 };
			this.swept = false;	// out of air under water: no headway against the current (Play.frame)
			this.leap = null;		// a leap under way (leapTo): { vx, vy, frames }, its speed along the ground till it lands			// all movement's speed is times this: hunger halves it (js/play.js, Play.frame)
			this.awry = 0;			// the chance a leap goes awry (leapTo): a disease sets it (js/play.js, Diseases)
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
			let awry = Math.random() < this.awry;
			if( awry ) {
				let a = ( 40 + 60*Math.random() ) * Math.PI/180 * ( Math.random() < 0.5 ? -1 : 1 ), k = 0.6 + 0.6*Math.random();
				[ dx, dy ] = [ ( dx*Math.cos(a) - dy*Math.sin(a) )*k, ( dx*Math.sin(a) + dy*Math.cos(a) )*k ];
			}
			this.leap = { vx: dx/t, vy: dy/t, frames: 0, awry: awry };
			this.velocity.z = v;
			this.onGround = false;
			return true;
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
		// The speed one moves at, walking or sprinting: a golden cheetah sprints faster (perks).
		walkSpeed() { return Physics.walk; }
		sprintSpeed() { return Physics.sprint + this.perks.sprintMore; }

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
			let now = performance.now();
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
			if( this.leap ) {
				velocity.x = this.leap.vx;
				velocity.y = this.leap.vy;
			}

			if( this.climb && this.collide !== false ) {
				this.updateClimb( delta, vx, vy, maxSpeed );
				return;
			}

			if( this.collide === false ) {
				// Flying: no gravity, no walls; r and f (or the touch buttons) rise and sink.
				this.climb = null;
				this.lunge = null;
				velocity.z = (this.up || 0) * maxSpeed;
				this.jump = false;
				this.pos = new Vector( this.pos.x + velocity.x*delta, this.pos.y + velocity.y*delta, this.pos.z + velocity.z*delta );
				this.falling = false;
				return;
			}

			let feet = this.world.getBlock( Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z) );
			this.inFluid = !!feet.isFluid;
			let eye = this.world.getBlock( Math.floor(this.pos.x), Math.floor(this.pos.y), Math.floor(this.pos.z + this.getEyeHeight()) );
			this.atSurface = !eye.isFluid;

			if( this.inFluid ) {
				let look = this.forward * Math.sin( this.pitch ) * maxSpeed;	// swimming up or down the way one looks
				if( this.jump ) velocity.z = this.atSurface ? Physics.swimOut : Physics.swimUp;
				else if( Math.abs(look) > 0.01 ) velocity.z = look;
				// Idle, one floats where one is (Ken, 1 Dec 2026: "one does not sink in water by
				// default"): whatever rise or fall one had dies away.
				else velocity.z *= Math.max( 0, 1 - Physics.floatStill * delta );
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
				let blocked = this.sweep( p, axis, want, h );
				if( blocked && (wasOnGround || this.inFluid) && this.tryStepUp( p, axis, want, h ) ) {
					blocked = false;
				}
				if( blocked ) {
					// From the ground, pushing into a climbable wall grabs it, facing it within 45° and
					// looking up (looking down, one would climb down at once onto the floor).
					let n = axis == 'x' ? { x: Math.sign(want), y: 0 } : { x: 0, y: Math.sign(want) };
					let facing = fx*n.x + fy*n.y >= Physics.grabFacing;
					if( !this.inFluid && wasOnGround && facing && this.pitch > 0 && Math.abs(velocity[axis]) >= Physics.grabInto * maxSpeed && this.onWall( p, n ) ) grab = n;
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
			// A leap ends on landing (or if, a few frames on, it never left the ground: a low ceiling).
			if( this.leap && this.onGround && ( this.leap.frames++ > 0 && velocity.z <= 0 ) ) this.leap = null;
			// Walking off an edge is a fall. In the air, wanting to move toward a climbable wall
			// within half a block takes hold of it at once, whichever way one faces (Ken, 30 Nov
			// 2026: "if I walk off an edge with W and immediately change to S, I grab the wall"):
			// the keys' way, not the body's motion, is what counts.
			if( !grab && !this.onGround && !this.inFluid ) {
				let best = Physics.grabInto * maxSpeed;
				for( let n of WallWays ) {
					let toward = vx*n.x + vy*n.y;
					if( toward >= best && this.onWall( p, n ) ) { grab = n; best = toward; }
				}
			}
			if( grab ) {
				this.leap = null;
				this.climb = grab;
				this.climbUp = this.pitch > 0;
				this.lunge = null;
				velocity.x = velocity.y = velocity.z = 0;
				this.onGround = false;
				this.falling = false;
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

		isSolid( x, y, z ) {
			let block = this.world.getBlock( x, y, z );
			return !block.passable && !block.isFluid;
		}

		boxFree( x, y, z, h ) {
			let hw = Physics.halfWidth;
			let x0 = Math.floor(x-hw), x1 = Math.floor(x+hw);
			let y0 = Math.floor(y-hw), y1 = Math.floor(y+hw);
			let z0 = Math.floor(z), z1 = Math.floor(z+h-1e-6);
			for( let bx=x0 ; bx<=x1 ; ++bx )
				for( let by=y0 ; by<=y1 ; ++by )
					for( let bz=z0 ; bz<=z1 ; ++bz )
						if( this.isSolid(bx,by,bz) ) return false;
			return true;
		}

		// Moves p along axis by d, in sub-steps under Physics.maxStep, stopping flush against the
		// first solid block. Returns true if it was stopped.
		sweep( p, axis, d, h ) {
			let n = Math.max( 1, Math.ceil( Math.abs(d) / Physics.maxStep ) );
			let s = d / n;
			let hw = Physics.halfWidth;
			let eps = 1e-4;
			for( let i=0 ; i<n ; ++i ) {
				let next = p[axis] + s;
				let q = { x: p.x, y: p.y, z: p.z };
				q[axis] = next;
				if( this.boxFree( q.x, q.y, q.z, h ) ) {
					p[axis] = next;
					continue;
				}
				// Flush against the block face that stopped us.
				if( axis == 'z' ) {
					p.z = s < 0 ? Math.floor(next) + 1 : Math.floor(next + h) - h - eps;
				}
				else {
					p[axis] = s < 0 ? Math.floor(next - hw) + 1 + hw + eps : Math.floor(next + hw) - hw - eps;
				}
				if( !this.boxFree( p.x, p.y, p.z, h ) ) {
					// Never leave the body inside a block: undo this sub-step.
					p[axis] = next - s;
				}
				return true;
			}
			return false;
		}

		// Blocked walking along axis: if the rise ahead is one block or less and there is headroom,
		// climb onto it and carry on.
		tryStepUp( p, axis, want, h ) {
			let top = Math.floor(p.z) + 1;		// standing on the next block up
			if( top - p.z > Physics.stepHeight + 1e-6 ) return false;
			if( !this.boxFree( p.x, p.y, top, h ) ) return false;
			let q = { x: p.x, y: p.y, z: top };
			if( this.sweep( q, axis, want, h ) && q[axis] == p[axis] ) return false;
			this.eyeLag = Math.min( 1, (this.eyeLag || 0) + (top - p.z) );
			p.x = q.x; p.y = q.y; p.z = q.z;
			return true;
		}

		// ---- Climbing (Ken, 30 Nov 2026) ----
		// On a climbable wall the body hangs where it is, out of gravity's reach. Moving, it climbs:
		// w the way it looks (up or down), s the other way, at half the speed it would walk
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

		// Whether a body at p holds climbable wall n of it: its holding point on a climbable block, or
		// just over the wall's top with its feet no higher than that top.
		onWall( p, n, z = p.z ) {
			let w = this.wallAt( p, n, z );
			if( !w ) return false;
			if( this.isClimbable( w.x, w.y, w.z ) ) return true;
			return !this.isSolid( w.x, w.y, w.z ) && this.isClimbable( w.x, w.y, w.z-1 ) && z <= w.z;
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
			// W climbs the way one looks, s the other way, whichever way one faces the wall (Ken,
			// 30 Nov 2026, in place of "toward the wall"); a gaze within 20° of level keeps the way
			// it went, so a wobble at the horizon doesn't turn it. Moving only along the wall (a, d)
			// climbs neither way.
			if( this.pitch > Physics.climbLook ) this.climbUp = true;
			else if( this.pitch < -Physics.climbLook ) this.climbUp = false;
			let climbDir = this.forward == 0 ? 0 : (this.climbUp == (this.forward > 0)) ? 1 : -1;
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
				else {
					let edge = this.edgeAlong( p, n, axis, s );
					if( edge ) this.sweep( p, axis, edge, h );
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
				// The wall is gone from under one's hands (dug away): fall. (A jump may pass a gap:
				// it was sure of wall where it lands.)
				this.leaveWall( p, false );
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
		overTop( p, n, top, rest ) {
			let hw = Physics.halfWidth;
			let w = this.wallAt( p, n, p.z );
			let q = { x: p.x, y: p.y, z: top };
			if( n.x ) q.x = n.x > 0 ? w.x + hw + 0.05 : w.x + 1 - hw - 0.05;
			else q.y = n.y > 0 ? w.y + hw + 0.05 : w.y + 1 - hw - 0.05;
			let here = this.fitAt( p.x, p.y, top ), there = this.fitAt( q.x, q.y, q.z );
			if( !here || !there ) return false;
			let order = Physics.standHeights;
			let fit = order[ Math.max( order.indexOf( here ), order.indexOf( there ) ) ];
			this.setFit( fit );
			p.z = top;
			// Something in the way over the floor (fitAt above should have seen it): the jump that
			// carried it here ends, and climbing on goes no farther.
			if( this.sweep( p, n.x ? 'x' : 'y', (n.x || n.y) * rest, this.headFor( fit ) ) ) this.lunge = null;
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
		Body: Body
	}

});



