// Climbing, tested in Node in a few milliseconds (Ken, 30 Nov 2026: the climbing mechanic, js/body.js).
// The body's own physics (js/body.js) runs in a small made-up world, frame by frame on a made-up
// clock, with keys and a gaze set the way a player would; each case says what it expects and what
// happened. No page, no Ocular.
//
// Two ways to climb (Body.climbByPush; js/settings.js, Climb; Ken, 2 Dec 2026: "don't lose the old
// climb code. I'm very uncertain about the new way. I will test."): by look, w climbs the way one
// looks; by push, forward (w, or the touch stick pushed up: the same forward, js/playerControls.js,
// js/touchControls.js) climbs up and back down, whatever the gaze. Every case in cases runs by look;
// those not in lookOnly run by push too; pushCases run by push only.
//
// Two ways a climb starts (Body.climbByTap; js/settings.js, Climb starts; Ken, 2 Dec 2026: "let's
// make climbing so that the player has to tap a climbable wall block. otherwise no matter what your
// angle is you don't start climbing. leave the old way in as an option just in case."): the cases
// above all run the old way, walking into a wall as well; tapCases run by tap, by look and by push,
// where only a tap (Body.takeHoldTapped, as js/play.js's tap calls it) or a jump or leap arriving
// at the wall takes hold ("we just tapped the wall in order to jump to it right?").
//
//   node tools/climb.js          every case; exits 1 if any fails
//   node tools/climb.js <name>   one case (each way it runs), printing the body each half second
//
// The world: a room whose floor one stands on at z 5, with a chasm through it, x 3..5 and y 0..9,
// down to a floor one stands on at z 1. Its sides (x 2 and x 6, z 1..4) are climbable rock. The +x
// side, from y 7 on, has a block of plain rock at z 2 in it: a gap one can't climb, only jump past.
// The -x side, from y 7 on, is plain rock all the way up: a wall one can't climb at all (but with a
// golden spider, perks.climbAny).
// Over the -x rim (x 0..2) the ceiling is a block up, so one crawls out there.

const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'time.js', 'helpers.js', 'body.js']);

const SOLID = { passable: false, isFluid: false, climbable: false };
const CLIMB = { passable: false, isFluid: false, climbable: true };
const AIR = { passable: true, isFluid: false, climbable: false };

// These worlds are dry: no fluid, in the wet layer either (js/world.js, fluidAt and fluidOver), which Body asks of any world.
const Dry = { fluidAt: () => null, fluidOver: () => null };

const world = {
	...Dry,
	spawnPoint: new vox.Vector(4.5, 4.5, 1),
	flow: null,		// no water here, so no currents (js/body.js)
	getBlock(x, y, z) {
		if (x < 0 || x > 9 || y < 0 || y > 9 || z < 0 || z > 8) return SOLID;
		if (x <= 2 && z >= 6) return SOLID;					// the low ceiling over the -x rim
		if (z >= 5) return AIR;									// the room
		if (x >= 3 && x <= 5 && z >= 1) return AIR;				// the chasm
		if ((x === 2 || x === 6) && z >= 1) {
			if (x === 6 && y >= 7 && z === 2) return SOLID;		// the gap
			if (x === 2 && y >= 7) return SOLID;				// the plain rock wall
			return CLIMB;
		}
		return SOLID;
	},
};

let now = 0;
vox.performance = { now: () => now };
const FRAME = 1000 / 60;
let byPush = false;		// the way the bodies made now climb (Body.climbByPush); the runner sets it
let byTap = false;		// and how their climbs start (Body.climbByTap)

// A body standing at x,y,z, facing yaw (0 is +y, PI/2 is +x), looking up (pitch > 0) or down.
const bodyAt = (x, y, z, yaw, pitch, w = world) => {
	const b = new vox.Body({});
	b.setWorld(w);
	b.pos = new vox.Vector(x, y, z);
	b.yaw = yaw;
	b.pitch = pitch;
	b.collide = true;
	b.climbByPush = byPush;
	b.climbByTap = byTap;
	b.update();					// the first update only starts the clock
	return b;
};
const run = (b, seconds, each) => {
	for (let t = 0; t < seconds * 60; t++) {
		now += FRAME;
		vox.GameTime.tick();	// game time (js/time.js) moves with the made-up clock, as stepGame moves it
		if (each) each(b, t);
		b.update();
		if (verbose && t % (process.env.EVERY || 30) === 0) console.log(`  ${(t / 60).toFixed(1)}s`, show(b));
	}
	return b;
};
const show = (b) => `at (${b.pos.x.toFixed(2)},${b.pos.y.toFixed(2)},${b.pos.z.toFixed(2)})` + (b.climb ? ` climbing ${JSON.stringify(b.climb)}` : '') + (b.onGround ? ' on the ground' : '') + (b.crawl ? ' crawling' : b.crouch ? ' crouching' : '');
const near = (a, b, by = 0.05) => Math.abs(a - b) <= by;

const EAST = Math.PI / 2, WEST = -Math.PI / 2;
const UP = 0.5, DOWN = -0.5;

// Each case: a body, what it does, and whether what happened is what is meant.
const cases = {
	'climbs out': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 4, (b) => { b.forward = 1; });
		return [!b.climb && b.onGround && near(b.pos.z, 5) && b.pos.x > 6 && !b.crouch && !b.crawl, 'standing on the +x rim at z 5', show(b)];
	},
	'over the top is smooth: no step farther than climbing goes, standing as soon as the footprint is over the rim': () => {
		const b = bodyAt(5.5, 2.5, 3.5, EAST, UP);
		run(b, 0.2, (b) => { b.forward = 1; });
		const step = 4.3 * 0.5 / 60 + 1e-3;		// climbing's speed, a frame's worth
		let worst = 0, stood = null, p = b.pos;
		run(b, 1.5, (b, t) => {
			b.forward = b.climb ? 1 : 0;
			if (b.pos !== p) worst = Math.max(worst, Math.hypot(b.pos.x - p.x, b.pos.y - p.y, b.pos.z - p.z));
			p = b.pos;
			if (stood === null && !b.climb) stood = b.pos.x + 0.3 - 6;
		});
		return [!b.climb && b.onGround && near(b.pos.z, 5) && worst <= step * 1.5 && stood > 0 && stood <= step, 'on the rim, each frame at most ' + step.toFixed(3) + ' on, standing at its first overlap', `worst frame ${worst.toFixed(3)}, standing ${stood && stood.toFixed(3)} over the rim, ${show(b)}`];
	},
	'a jump over the top goes on over it at the jump\'s speed': () => {
		const b = run(bodyAt(5.5, 2.5, 3.5, EAST, UP), 0.2, (b) => { b.forward = 1; });
		b.forward = 0;
		b.jump = true;
		let worst = 0, p = b.pos;
		run(b, 0.5, (b) => {
			worst = Math.max(worst, Math.hypot(b.pos.x - p.x, b.pos.y - p.y, b.pos.z - p.z));
			p = b.pos;
		});
		return [!b.climb && b.onGround && near(b.pos.z, 5) && b.pos.x + 0.3 > 6 && worst <= 6 / 60 * 1.5, 'on the rim, no frame farther than the jump goes', `worst frame ${worst.toFixed(3)}, ${show(b)}`];
	},
	'climbs at half the walking speed': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.2, (b) => { b.forward = 1; });
		const z0 = b.pos.z;
		run(b, 1, (b) => { b.forward = 1; });
		return [b.climb && near(b.pos.z - z0, 4.3 / 2, 0.06), 'up 2.15 blocks in a second', `up ${(b.pos.z - z0).toFixed(2)}, ${show(b)}`];
	},
	'sprints faster on the wall': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.2, (b) => { b.forward = 1; b.sprint = true; });
		const z0 = b.pos.z;
		run(b, 0.5, (b) => { b.forward = 1; b.sprint = true; });
		return [b.climb && near(b.pos.z - z0, 1.5, 0.06), 'up 1.5 blocks in half a second (3 a second)', `up ${(b.pos.z - z0).toFixed(2)}, ${show(b)}`];
	},
	'climbs down onto the floor': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 1, (b) => { b.forward = 1; });
		run(b, 3, (b) => { b.forward = b.climb ? -1 : 0; });	// looking up, s: down
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'off the wall on the chasm floor', show(b)];
	},
	'w looking down climbs down': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 1, (b) => { b.forward = 1; });
		run(b, 3, (b) => { b.forward = b.climb ? 1 : 0; b.pitch = DOWN; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'off the wall on the chasm floor', show(b)];
	},
	'no key, a jump goes up half a ground jump': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.3, (b) => { b.forward = 1; });
		b.forward = 0;
		const z0 = b.pos.z;
		run(b, 1, (b, t) => { b.jump = t === 0; });
		const want = 4.3 * 2 * 8 / 25 / 2;
		return [b.climb && near(b.pos.z - z0, want, 0.02), `up ${want.toFixed(2)} blocks`, `up ${(b.pos.z - z0).toFixed(2)}, ${show(b)}`];
	},
	'climbing stops at a gap': () => {
		const b = run(bodyAt(5.5, 8.5, 1, EAST, UP), 3, (b) => { b.forward = 1; });
		// holding at block 1, its holding point (feet + 0.5) goes no higher than the top of block 1
		return [b.climb && b.pos.z <= 1.5 + 1e-6 && b.pos.z > 1.4, 'held below the gap, feet at 1.5', show(b)];
	},
	'a jump carries past the gap': () => {
		const b = run(bodyAt(5.5, 8.5, 1, EAST, UP), 3, (b) => { b.forward = 1; });
		run(b, 0.5, (b, t) => { b.forward = 1; b.jump = t === 0; });
		return [b.climb && b.pos.z >= 2.5, 'above the gap, still on the wall', show(b)];
	},
	'sideways stops at the wall\'s edge': () => {
		// on the +x wall at y 2, moving toward -y (along the wall) for long: the wall ends at y 0
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.5, (b) => { b.forward = 1; });
		run(b, 6, (b) => { b.forward = 0; b.sideways = -1; });		// a and d: -1 is toward -y here
		return [b.climb && b.pos.y >= 0.3 - 1e-6 && b.pos.y < 0.32, 'held at the world\'s side, y 0.3', show(b)];
	},
	'sideways stops where the gap begins': () => {
		// a little up, its holding point in block 2; toward +y the wall's block 2 is plain rock from y 7
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.6, (b) => { b.forward = 1; });
		run(b, 6, (b) => { b.forward = 0; b.sideways = 1; });
		return [b.climb && b.pos.y <= 7 && b.pos.y > 6.95, 'held with its middle at the gap\'s edge, y 7', show(b)];
	},
	'nothing pulls it off the wall': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.6, (b) => { b.forward = 1; });
		let off = null;
		const moves = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [0, 0]];
		run(b, 6, (b, t) => {
			const [f, s] = moves[(t >> 4) % moves.length];
			b.forward = f; b.sideways = s; b.pitch = (t >> 6) % 2 ? UP : DOWN;
			b.jump = t % 37 === 0;		// set before each update, as a key press would
			if (!b.climb && !off) off = show(b);
		});
		// It may leave only onto the floor below or over the top.
		return [!off || /on the ground/.test(off), 'never off the wall but onto a floor', off || show(b)];
	},
	'crawls out under a low ceiling': () => {
		const b = run(bodyAt(3.5, 2.5, 1, WEST, UP), 4, (b) => { b.forward = 1; });
		return [!b.climb && b.onGround && near(b.pos.z, 5) && b.pos.x < 3 && b.crawl, 'crawling on the -x rim at z 5', show(b)];
	},
	'pushing into the wall in the air grabs it': () => {
		const b = bodyAt(5.5, 4.5, 3.5, EAST, UP);
		run(b, 0.1, (b) => { b.forward = 1; });
		return [b.climb && b.climb.x === 1 && b.pos.z > 3, 'holding the +x wall', show(b)];
	},
	'facing away, w with the gaze down climbs down': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 1, (b) => { b.forward = 1; });
		run(b, 3, (b) => { b.yaw = WEST; b.pitch = DOWN; b.forward = b.climb ? 1 : 0; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'off the wall on the chasm floor', show(b)];
	},
	'facing away, w with the gaze up climbs up and out': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.5, (b) => { b.forward = 1; });
		run(b, 3, (b) => { b.yaw = WEST; b.forward = b.climb ? 1 : 0; });
		return [!b.climb && b.onGround && near(b.pos.z, 5), 'out on the +x rim', show(b)];
	},
	'a gaze within 20° of level keeps the way it climbs': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.3, (b) => { b.forward = 1; });
		const z0 = b.pos.z;
		run(b, 0.5, (b, t) => { b.forward = 1; b.pitch = (t % 20 < 10 ? 1 : -1) * 15 * Math.PI / 180; });
		const z1 = b.pos.z;
		run(b, 0.3, (b) => { b.forward = 1; b.pitch = -25 * Math.PI / 180; });
		return [z1 > z0 + 0.9 && b.pos.z < z1, 'up through the wobble, then down past -20°', `up ${(z1 - z0).toFixed(2)} wobbling, then down ${(z1 - b.pos.z).toFixed(2)}`];
	},
	'from the floor, facing the wall 60° off, pushing into it doesn\'t take hold': () => {
		const b = run(bodyAt(5.5, 4.5, 1, EAST - Math.PI / 3, UP), 1, (b) => { b.forward = 1; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'standing against it', show(b)];
	},
	'in the air, wanting toward the wall takes hold whichever way one faces': () => {
		const b = bodyAt(5.5, 4.5, 3.5, EAST - Math.PI / 3, UP);
		run(b, 0.3, (b) => { b.forward = 1; });
		return [!!b.climb && b.climb.x === 1 && b.pos.z > 3, 'holding the +x wall', show(b)];
	},
	'walking off the rim with w, then a tap of s, takes hold': () => {
		const b = run(bodyAt(6.5, 4.5, 5, WEST, 0), 0.5, (b, t) => { b.forward = t < 14 ? 1 : t < 16 ? -1 : 0; });
		return [!!b.climb && b.climb.x === 1 && b.pos.z > 4.5 && b.pos.x > 5.69, 'hanging on the +x wall at its top, flush', show(b)];
	},
	'walking off the rim with w, then holding s, climbs back onto it': () => {
		// looking level, s climbs against the gaze: up
		const b = run(bodyAt(6.5, 4.5, 5, WEST, 0), 0.5, (b, t) => { b.forward = t < 14 ? 1 : b.onGround && t > 20 ? 0 : -1; });
		return [!b.climb && b.onGround && near(b.pos.z, 5) && b.pos.x + 0.3 > 6, 'back on the +x rim', show(b)];
	},
	'a hold half a block off closes on the wall': () => {
		const b = bodyAt(5.25, 4.5, 3.5, EAST, UP);	// its side 0.45 from the wall
		run(b, 0.5, (b, t) => { b.forward = t < 1 ? 1 : 0; });
		return [!!b.climb && near(b.pos.x, 5.7, 0.01), 'flush against the +x wall', show(b)];
	},
	'looking level, walking into the wall from the floor doesn\'t take hold': () => {
		const b = run(bodyAt(4.5, 2.5, 1, EAST, 0), 1, (b) => { b.forward = 1; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'standing against it', show(b)];
	},
	'walking off the rim is a fall': () => {
		const b = run(bodyAt(6.5, 4.5, 5, WEST, 0), 1, (b, t) => { b.forward = t < 20 ? 1 : 0; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'on the chasm floor', show(b)];
	},

	// Ken, 2 Dec 2026: "if the player jumps at a wall they can climb, when they arrive at the wall they start climbing".
	'a leap at the wall from two steps off takes hold on arrival': () => {
		const b = run(bodyAt(3.5, 4.5, 1, EAST, 0), 0.1);		// on the chasm floor, its side 1.9 from the +x wall
		b.leapAlong(1, 0, 4.3);									// a tap ahead, walking: no key held in the air
		let arrived = null;
		run(b, 1, (b) => { if (arrived === null && b.pos.x > 5.69) arrived = !!b.climb; });
		return [arrived === true && !!b.climb && b.climb.x === 1 && b.pos.z > 1.5, 'holding the +x wall the frame it arrives, and hanging there', `climbing on arrival: ${arrived}, ${show(b)}`];
	},
	'a jump at the wall with w, looking level, climbs it': () => {
		const b = run(bodyAt(3.5, 4.5, 1, EAST, 0), 0.1);
		let arrived = null;
		run(b, 1, (b, t) => { b.forward = 1; b.jump = t === 0; if (arrived === null && b.pos.x > 5.69) arrived = !!b.climb; });
		return [arrived === true && !!b.climb && b.pos.z > 2.5, 'holding the +x wall on arrival, climbing up', `climbing on arrival: ${arrived}, ${show(b)}`];
	},
	'a leap at plain rock doesn\'t take hold': () => {
		const b = run(bodyAt(4.5, 8.5, 1, WEST, 0), 0.1);		// its side 1.2 from the -x wall, plain rock here
		b.leapAlong(-1, 0, 4.3);
		let touched = false;
		run(b, 1.5, (b) => { b.forward = 1; if (b.pos.x < 3.31) touched = true; });
		return [touched && !b.climb && b.onGround && near(b.pos.z, 1), 'against the rock, then on the chasm floor', `touched it: ${touched}, ${show(b)}`];
	},
	'jumping in falls to the floor': () => {
		const b = run(bodyAt(6.5, 4.5, 5, WEST, 0), 0.1);		// on the ground first: a jump needs it
		run(b, 2, (b, t) => { b.forward = t < 15 ? 1 : 0; b.jump = t === 0; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'on the chasm floor', show(b)];
	},
	// Half blocks (Ken, 3 Dec 2026, r14: "real half-height blocks, so ramps and stairs can rise half a
	// block at a time and feel smooth underfoot"): the halfWorld below.
	'walks up slabs half a block at a time': () => {
		const b = run(bodyAt(1.5, 2.5, 1, EAST, 0, halfWorld), 0.1);
		const rise = climbAlong(b, 3, 1);
		return [b.onGround && near(b.pos.z, 3) && b.pos.x > 8 && rise <= 0.5 + 1e-3, 'on the top at z 3, no step more than half a block', `largest step up ${rise.toFixed(3)}, ${show(b)}`];
	},
	'walks down slabs to the floor': () => {
		const b = run(bodyAt(10.5, 2.5, 3, WEST, 0, halfWorld), 0.1);
		run(b, 3, (b) => { b.forward = 1; });
		return [b.onGround && near(b.pos.z, 1) && b.pos.x < 4, 'on the floor at z 1', show(b)];
	},
	'stands on a slab half a block up': () => {
		const b = run(bodyAt(4.5, 2.5, 2.2, EAST, 0, halfWorld), 1);
		return [b.onGround && near(b.pos.z, 1.5, 0.001), 'standing at z 1.5', show(b)];
	},
	'walks up stairs half a block at a time, their halves real': () => {
		const b = run(bodyAt(1.5, 7.5, 1, EAST, 0, halfWorld), 0.1);
		const rise = climbAlong(b, 3, 1);
		return [b.onGround && near(b.pos.z, 4) && b.pos.x > 8 && rise <= 0.5 + 1e-3, 'on the stairs\' top at z 4, no step more than half a block', `largest step up ${rise.toFixed(3)}, ${show(b)}`];
	},
	'stands on a stair\'s lower half, half a block up': () => {
		const b = run(bodyAt(4.2, 7.5, 2.2, EAST, 0, halfWorld), 1);
		return [b.onGround && near(b.pos.z, 1.5, 0.001), 'standing at z 1.5 on the stair\'s front', show(b)];
	},
	'walks down stairs to the floor': () => {
		const b = run(bodyAt(10.5, 7.5, 4, WEST, 0, halfWorld), 0.1);
		run(b, 3, (b) => { b.forward = 1; });
		return [b.onGround && near(b.pos.z, 1) && b.pos.x < 4, 'on the floor at z 1', show(b)];
	},
	'headroom counts half blocks: on a slab under a ceiling two blocks up, one crouches': () => {
		const b = bodyAt(4.5, 12.5, 1.5, EAST, 0, halfWorld);
		const onSlab = b.fitAt(4.5, 12.5, 1.5), onFloor = b.fitAt(2.5, 12.5, 1);
		return [onSlab === 'crouch' && onFloor === 'stand', 'crouching on the slab, standing on the floor beside', `on the slab ${onSlab}, on the floor ${onFloor}`];
	},
};

// Half blocks' world (r14): a floor one stands on at z 1. Along y 0..4, rising east: a slab at x 4
// (its top 1.5), a block at x 5..6 (top 2), a slab on it at x 7 (2.5), blocks from x 8 (3). Along
// y 5..9, stairs rising east (js/dataBlocks.js, STAIR_RIGHT's boxes: a lower half, and a back half on
// top at x+), one a block from x 4, on rock, up to a floor at z 4 from x 7. Along y 10..14, a slab at
// x 4 under a ceiling at z 3: room of a block and a half on it, two beside it.
const slab = (z0, z1) => ({ passable: false, isFluid: false, climbable: false, boxes: Float64Array.from([z0, z1, 0, 1, 0, 1]) });
const SLAB = slab(0, 0.5);
const STAIR = { passable: false, isFluid: false, climbable: false, boxes: Float64Array.from([0, 0.5, 0, 1, 0, 1, 0.5, 1, 0.5, 1, 0, 1]) };
const halfWorld = {
	...Dry,
	spawnPoint: new vox.Vector(1.5, 2.5, 1),
	flow: null,
	getBlock(x, y, z) {
		if (x < 0 || x > 12 || y < 0 || y > 14 || z <= 0 || z > 7) return SOLID;
		if (y <= 4) {
			if (z === 1) return x === 4 ? SLAB : x >= 5 ? SOLID : AIR;
			if (z === 2) return x === 7 ? SLAB : x >= 8 ? SOLID : AIR;
			return AIR;
		}
		if (y <= 9) {
			if (x >= 4 && x <= 6) { const sz = x - 3; return z < sz ? SOLID : z === sz ? STAIR : AIR; }
			return x >= 7 && z <= 3 ? SOLID : AIR;
		}
		if (z >= 3) return SOLID;
		return z === 1 && x === 4 ? SLAB : AIR;
	},
};
// Walks b forward for seconds, returning the largest rise of its feet in a frame.
const climbAlong = (b, seconds) => {
	let rise = 0, z = b.pos.z;
	run(b, seconds, (b) => { b.forward = 1; rise = Math.max(rise, b.pos.z - z); z = b.pos.z; });
	return Math.max(rise, b.pos.z - z);
};

// The cases above whose meaning is the gaze's choice of way: by look only.
const lookOnly = new Set([
	'w looking down climbs down',
	'facing away, w with the gaze down climbs down',
	'a gaze within 20° of level keeps the way it climbs',
	'walking off the rim with w, then holding s, climbs back onto it',
]);
for (const name of lookOnly) if (!cases[name]) throw new Error(`climb.js: lookOnly names '${name}', which isn't a case`);

// By push (Ken, 2 Dec 2026: "pushing up with my finger, on the left side of the phone, always
// climb up no matter the look direction, and pushing down always climbs down").
const pushCases = {
	'pushing up while looking down climbs up and out': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.5, (b) => { b.forward = 1; });
		run(b, 4, (b) => { b.forward = b.climb ? 1 : 0; b.pitch = DOWN; });
		return [!b.climb && b.onGround && near(b.pos.z, 5) && b.pos.x + 0.3 > 6, 'out on the +x rim', show(b)];
	},
	'pushing down while looking up climbs down': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 1, (b) => { b.forward = 1; });
		run(b, 3, (b) => { b.forward = b.climb ? -1 : 0; b.pitch = UP; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'off the wall on the chasm floor', show(b)];
	},
	'the stick pushed part way up, looking down, climbs up slower': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.2, (b) => { b.forward = 1; });
		const z0 = b.pos.z;
		run(b, 1, (b) => { b.forward = 0.5; b.pitch = DOWN; });
		return [b.climb && near(b.pos.z - z0, 4.3 / 4, 0.06), 'up 1.08 blocks in a second', `up ${(b.pos.z - z0).toFixed(2)}, ${show(b)}`];
	},
	'facing away, s with the gaze up climbs down': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 1, (b) => { b.forward = 1; });
		run(b, 3, (b) => { b.yaw = WEST; b.pitch = UP; b.forward = b.climb ? -1 : 0; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'off the wall on the chasm floor', show(b)];
	},
	'facing away, w with the gaze down climbs up and out': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.5, (b) => { b.forward = 1; });
		run(b, 3, (b) => { b.yaw = WEST; b.pitch = DOWN; b.forward = b.climb ? 1 : 0; });
		return [!b.climb && b.onGround && near(b.pos.z, 5), 'out on the +x rim', show(b)];
	},
	'the gaze never turns the way it climbs': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.3, (b) => { b.forward = 1; });
		const z0 = b.pos.z;
		const swing = (t) => (t % 20 < 10 ? 1 : -1) * 60 * Math.PI / 180;
		run(b, 0.5, (b, t) => { b.forward = 1; b.pitch = swing(t); });
		const z1 = b.pos.z;
		run(b, 0.3, (b, t) => { b.forward = -1; b.pitch = swing(t); });
		return [near(z1 - z0, 4.3 / 4, 0.06) && near(z1 - b.pos.z, 4.3 * 0.15, 0.06), 'up 1.08 with w, then down 0.65 with s, the gaze swinging 60° up and down', `up ${(z1 - z0).toFixed(2)}, then down ${(z1 - b.pos.z).toFixed(2)}`];
	},
	'walking off the rim with w, then holding s, climbs down to the floor': () => {
		// s takes hold, then climbs down, as back always does on the wall
		const b = run(bodyAt(6.5, 4.5, 5, WEST, 0), 3, (b, t) => { b.forward = t < 14 ? 1 : b.onGround && t > 20 ? 0 : -1; });
		return [!b.climb && b.onGround && near(b.pos.z, 1) && b.pos.x > 5.69, 'down the +x wall onto the chasm floor', show(b)];
	},
	'walking off the rim with w, a tap of s to take hold, then w, climbs back onto it': () => {
		const b = run(bodyAt(6.5, 4.5, 5, WEST, 0), 1, (b, t) => { b.forward = t < 14 ? 1 : t < 16 ? -1 : b.climb ? 1 : 0; });
		return [!b.climb && b.onGround && near(b.pos.z, 5) && b.pos.x + 0.3 > 6, 'back on the +x rim', show(b)];
	},
	'a jump at the wall with w, looking well down, climbs it': () => {
		const b = run(bodyAt(3.5, 4.5, 1, EAST, -1), 0.1);		// 57° down
		let arrived = null;
		run(b, 1, (b, t) => { b.forward = 1; b.jump = t === 0; if (arrived === null && b.pos.x > 5.69) arrived = !!b.climb; });
		return [arrived === true && !!b.climb && b.pos.z > 2.5, 'holding the +x wall on arrival, climbing up', `climbing on arrival: ${arrived}, ${show(b)}`];
	},
};
for (const name in pushCases) if (cases[name]) throw new Error(`climb.js: '${name}' is both a case and a push case`);

// By tap: the +x wall's block beside a body at x 5.5, y 2.5 on the chasm floor, its face toward
// -x, so the way into it is +x.
const INTO_EAST = { x: 1, y: 0 }, INTO_WEST = { x: -1, y: 0 };
const tapCases = {
	'by tap, walking into the wall looking up doesn\'t take hold': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 1, (b) => { b.forward = 1; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'standing against it', show(b)];
	},
	'by tap, a tap on the wall beside takes hold at once, and w climbs out': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.1);
		const took = b.takeHoldTapped(6, 2, 2, INTO_EAST);
		const held = !!b.climb && b.climb.x === 1;
		run(b, 4, (b) => { b.forward = b.climb ? 1 : 0; });
		return [took && held && !b.climb && b.onGround && near(b.pos.z, 5) && b.pos.x + 0.3 > 6, 'holding the +x wall at once, then out on its rim', `took hold: ${took && held}, ${show(b)}`];
	},
	'by tap, a tap on the wall looking level, then w, climbs up': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, 0), 0.1);
		const took = b.takeHoldTapped(6, 3, 1, INTO_EAST);		// a block along the wall, at the feet
		const z0 = b.pos.z;
		run(b, 0.5, (b) => { b.forward = 1; });
		return [took && !!b.climb && b.pos.z > z0 + 0.9, 'holding the +x wall, up a block', `took hold: ${took}, up ${(b.pos.z - z0).toFixed(2)}, ${show(b)}`];
	},
	'by tap, a tap on the wall hangs still till a key moves it': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.1);
		b.takeHoldTapped(6, 2, 2, INTO_EAST);
		const z0 = b.pos.z;
		run(b, 1);
		return [!!b.climb && near(b.pos.z, z0, 1e-6), 'hanging where it took hold', show(b)];
	},
	'by tap, a tap on plain rock doesn\'t take hold': () => {
		const b = run(bodyAt(3.5, 8.5, 1, WEST, UP), 0.1);		// its side 0.2 from the -x wall, plain rock here
		const took = b.takeHoldTapped(2, 8, 2, INTO_WEST);
		return [!took && !b.climb && b.onGround, 'standing, not holding', `took hold: ${took}, ${show(b)}`];
	},
	'by tap, a tap on the wall from across the chasm doesn\'t take hold at once': () => {
		const b = run(bodyAt(3.5, 4.5, 1, EAST, 0), 0.1);		// its side 1.9 from the +x wall
		const took = b.takeHoldTapped(6, 4, 1, INTO_EAST);
		return [!took && !b.climb, 'not holding (the tap leaps at it instead: the next case)', `took hold: ${took}, ${show(b)}`];
	},
	'by tap, a tap on the wall too high over one\'s head doesn\'t take hold': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.1);
		const took = b.takeHoldTapped(6, 2, 4, INTO_EAST);		// feet at 1, head at 2.8: reach to block 3
		return [!took && !b.climb, 'not holding', `took hold: ${took}, ${show(b)}`];
	},
	'by tap, a tap while climbing does nothing more': () => {
		const b = run(bodyAt(5.5, 2.5, 1, EAST, UP), 0.1);
		b.takeHoldTapped(6, 2, 2, INTO_EAST);
		const again = b.takeHoldTapped(6, 2, 2, INTO_EAST);
		return [!again && !!b.climb, 'still holding, the second tap refused', `again: ${again}, ${show(b)}`];
	},
	'by tap, a leap at the wall from two steps off takes hold on arrival': () => {
		const b = run(bodyAt(3.5, 4.5, 1, EAST, 0), 0.1);		// the leap a tap out of reach makes (js/play.js, leapToward)
		b.leapAlong(1, 0, 4.3);
		let arrived = null;
		run(b, 1, (b) => { if (arrived === null && b.pos.x > 5.69) arrived = !!b.climb; });
		return [arrived === true && !!b.climb && b.climb.x === 1 && b.pos.z > 1.5, 'holding the +x wall the frame it arrives, and hanging there', `climbing on arrival: ${arrived}, ${show(b)}`];
	},
	'by tap, a jump at the wall with w takes hold on arrival': () => {
		const b = run(bodyAt(3.5, 4.5, 1, EAST, 0), 0.1);
		let arrived = null;
		run(b, 1, (b, t) => { b.forward = 1; b.jump = t === 0; if (arrived === null && b.pos.x > 5.69) arrived = !!b.climb; });
		return [arrived === true && !!b.climb && b.pos.z > 2.5, 'holding the +x wall on arrival, climbing up', `climbing on arrival: ${arrived}, ${show(b)}`];
	},
	'by tap, pushing into the wall in the air doesn\'t take hold': () => {
		const b = bodyAt(5.5, 4.5, 3.5, EAST, UP);
		run(b, 1.5, (b) => { b.forward = 1; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'on the chasm floor', show(b)];
	},
	'by tap, walking off the rim with w, then a tap of s, is a fall': () => {
		const b = run(bodyAt(6.5, 4.5, 5, WEST, 0), 1.5, (b, t) => { b.forward = t < 14 ? 1 : t < 16 ? -1 : 0; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'on the chasm floor', show(b)];
	},
	'by tap, falling past the wall, a tap on it takes hold': () => {
		const b = run(bodyAt(6.5, 4.5, 5, WEST, 0), 0.4, (b, t) => { b.forward = t < 14 ? 1 : 0; });
		const falling = !b.onGround && b.pos.z < 5 && b.pos.z > 2;
		const took = b.takeHoldTapped(6, 4, Math.floor(b.pos.z), INTO_EAST);
		run(b, 0.5);
		return [falling && took && !!b.climb && b.pos.z > 1.5, 'holding the +x wall in mid fall, hanging there', `falling: ${falling}, took hold: ${took}, ${show(b)}`];
	},
	'by tap, with climb-any, walking into plain rock looking up doesn\'t take hold': () => {
		const b = bodyAt(3.5, 8.5, 1, WEST, UP);
		b.perks.climbAny = true;
		run(b, 1, (b) => { b.forward = 1; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'standing against it', show(b)];
	},
	'by tap, with climb-any, walking along a wall at 40° to it doesn\'t take hold': () => {
		// along the chasm floor beside the plain rock, looking up, turned 40° into it: the old way
		// takes hold of it (within 45°), which made climb-any grab every wall
		const b = bodyAt(3.5, 7.2, 1, WEST + 40 * Math.PI / 180, UP);
		b.perks.climbAny = true;
		run(b, 0.5, (b) => { b.forward = 1; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'walking on the chasm floor', show(b)];
	},
	'by tap, with climb-any, a tap on plain rock takes hold, and w climbs out': () => {
		const b = run(bodyAt(3.5, 8.5, 1, WEST, UP), 0.1);
		b.perks.climbAny = true;
		const took = b.takeHoldTapped(2, 8, 2, INTO_WEST);
		run(b, 4, (b) => { b.forward = b.climb ? 1 : 0; });
		return [took && !b.climb && b.onGround && near(b.pos.z, 5) && b.pos.x - 0.3 < 3 && b.crawl, 'crawling out on the -x rim', `took hold: ${took}, ${show(b)}`];
	},
	'by tap, with climb-any, a leap at plain rock takes hold on arrival': () => {
		const b = run(bodyAt(4.5, 8.5, 1, WEST, 0), 0.1);
		b.perks.climbAny = true;
		b.leapAlong(-1, 0, 4.3);
		run(b, 1);
		return [!!b.climb && b.climb.x === -1 && b.pos.z > 1.5, 'holding the -x wall', show(b)];
	},
};
for (const name in tapCases) if (cases[name] || pushCases[name]) throw new Error(`climb.js: '${name}' is a tap case and another`);

// Ladders and vines (Ken, 2 Dec 2026: "time to add ladders, and vines, that can be climbed. both are
// air equivalent blocks that allow player to climb"; BlockData climbIn, js/body.js onWall). Their
// own world: a floor one stands on at z 1, a ledge from x 6 on whose top one stands on at z 5 (its
// face at x 6, plain rock, z 1..4), a ceiling at z 8. At x 5, against the ledge's face, z 1..4: a
// ladder at y 2 and a vine at y 6, both on the +x wall. And at x 1, y 8, a ladder up through a hole
// in a floor: the -x wall beside it plain rock all the way up, a floor (z 4) round the hole, one
// stands on at z 5; the ladder from z 1 to 4, in the hole.
// Every ladder case runs four ways: by look and by push, starting the old way and by tap.
const PASS = { passable: true, isFluid: false, climbable: false };
const RUNG_EAST = Object.assign({ climbIn: { x: 1, y: 0 } }, PASS), RUNG_WEST = Object.assign({ climbIn: { x: -1, y: 0 } }, PASS);
const ladderWorld = {
	...Dry,
	spawnPoint: new vox.Vector(4.5, 4.5, 1),
	flow: null,
	getBlock(x, y, z) {
		if (x < 0 || x > 9 || y < 0 || y > 9 || z < 1 || z > 7) return SOLID;
		if (x >= 6 && z <= 4) return SOLID;								// the ledge
		if (x === 5 && (y === 2 || y === 6) && z <= 4) return RUNG_EAST;	// the ladder and the vine
		if (x === 0 && y >= 7) return SOLID;								// the hole's wall
		if (x === 1 && y === 8) return z <= 4 ? RUNG_WEST : AIR;			// the ladder in the hole
		if (x <= 2 && y >= 7 && z === 4) return SOLID;						// the floor round the hole
		return AIR;
	},
};
const NORTH = 0, SOUTH = Math.PI;
// Takes hold of the +x ladder or vine at y from in front of it (x 4.5, on the floor), as each way
// starts a climb: by tap, a tap on the wall through it; the old way, walking in, facing the wall,
// looking up. True if it holds.
const grabRungs = (y) => {
	const b = run(bodyAt(4.5, y + 0.5, 1, EAST, UP, ladderWorld), 0.1);
	if (byTap) b.takeHoldTapped(6, y, 2, INTO_EAST);
	else run(b, 0.6, (b) => { b.forward = b.climb ? 0 : 1; });
	return b;
};
const ladderCases = {};
for (const [kind, y] of [['ladder', 2], ['vine', 6]]) {
	Object.assign(ladderCases, {
		[`${kind}: takes hold from in front, and climbs up at half the walking speed`]: () => {
			const b = grabRungs(y);
			const held = !!b.climb && b.climb.x === 1 && b.pos.x > 5 && b.pos.x < 6;
			const z0 = b.pos.z;
			run(b, 1, (b) => { b.forward = 1; });
			return [held && !!b.climb && near(b.pos.z - z0, 4.3 / 2, 0.06), 'holding the +x wall in its column, up 2.15 in a second', `held: ${held}, up ${(b.pos.z - z0).toFixed(2)}, ${show(b)}`];
		},
		[`${kind}: climbs down onto the floor`]: () => {
			const b = grabRungs(y);
			run(b, 1.2, (b) => { b.forward = 1; });
			const up = b.pos.z;
			run(b, 2, (b) => { b.forward = b.climb ? -1 : 0; });
			return [up > 3 && !b.climb && b.onGround && near(b.pos.z, 1) && b.pos.x > 5, 'up past z 3, then back down on the floor at its foot', `up to ${up.toFixed(2)}, ${show(b)}`];
		},
		[`${kind}: gets off at the top onto the ledge`]: () => {
			const b = grabRungs(y);
			run(b, 4, (b) => { b.forward = b.climb ? 1 : 0; });
			return [!b.climb && b.onGround && near(b.pos.z, 5) && b.pos.x + 0.3 > 6 && !b.crouch && !b.crawl, 'standing on the ledge at z 5', show(b)];
		},
		[`${kind}: moving sideways off it lets go`]: () => {
			const b = grabRungs(y);
			run(b, 1, (b) => { b.forward = 1; });
			const z0 = b.pos.z;
			run(b, 2, (b) => { b.forward = 0; b.sideways = b.climb ? 1 : 0; });
			return [z0 > 2.5 && !b.climb && b.onGround && near(b.pos.z, 1) && Math.floor(b.pos.y) !== y, 'off its side, fallen to the floor beside it', `from ${z0.toFixed(2)}, ${show(b)}`];
		},
		[`${kind}: walking through it along the wall, looking up, doesn't climb`]: () => {
			let climbed = false;
			const b = run(bodyAt(5.5, y - 1.5, 1, NORTH, UP, ladderWorld), 1, (b) => { b.forward = 1; climbed = climbed || !!b.climb; });
			return [!climbed && b.onGround && near(b.pos.z, 1) && b.pos.y > y + 1.5, 'walked on past it on the floor', `climbed: ${climbed}, ${show(b)}`];
		},
		[`${kind}: dropped into it from above, falls through it to the floor`]: () => {
			let climbed = false;
			const b = run(bodyAt(5.5, y + 0.5, 4, EAST, 0, ladderWorld), 1.5, (b) => { climbed = climbed || !!b.climb; });
			return [!climbed && b.onGround && near(b.pos.z, 1), 'on the floor at its foot', `climbed: ${climbed}, ${show(b)}`];
		},
	});
}
Object.assign(ladderCases, {
	'ladder up through a hole: off at its top onto the floor round it': () => {
		const b = run(bodyAt(2.5, 8.5, 1, WEST, UP, ladderWorld), 0.1);
		if (byTap) b.takeHoldTapped(0, 8, 2, INTO_WEST);
		else run(b, 0.6, (b) => { b.forward = b.climb ? 0 : 1; });
		const held = !!b.climb;
		run(b, 4, (b) => { b.forward = b.climb ? 1 : 0; });
		return [held && !b.climb && b.onGround && near(b.pos.z, 5), 'standing on the floor round the hole at z 5', `held: ${held}, ${show(b)}`];
	},
});
for (const name in ladderCases) if (cases[name] || pushCases[name] || tapCases[name]) throw new Error(`climb.js: '${name}' is a ladder case and another`);

// Each run: [by push, by tap, its name, the case].
const runs = [];
for (const name in cases) runs.push([false, false, name, cases[name]]);
for (const name in cases) if (!lookOnly.has(name)) runs.push([true, false, name, cases[name]]);
for (const name in pushCases) runs.push([true, false, name, pushCases[name]]);
for (const name in tapCases) runs.push([false, true, name, tapCases[name]]);
for (const name in tapCases) runs.push([true, true, name, tapCases[name]]);
for (const name in ladderCases) for (const push of [false, true]) for (const tap of [false, true]) runs.push([push, tap, name, ladderCases[name]]);

const verbose = process.argv[2] !== undefined;
const only = process.argv[2];
if (only && !runs.some((r) => r[2] === only)) {
	console.error(`climb.js: no case '${only}'; the cases: ${Object.keys(cases).concat(Object.keys(pushCases), Object.keys(tapCases), Object.keys(ladderCases)).join(', ')}`);
	process.exit(1);
}
let failed = 0, ran = 0, ranPush = 0, ranTap = 0;
const t0 = Date.now();
for (const [push, tap, name, test] of runs) {
	if (only && name !== only) continue;
	now = 0;
	byPush = push;
	byTap = tap;
	const [ok, want, got] = test();
	ran++;
	if (push) ranPush++;
	if (tap) ranTap++;
	if (!ok) failed++;
	console.log(`${ok ? 'ok  ' : 'FAIL'} [${push ? 'by push' : 'by look'}${tap ? ', by tap' : ''}] ${name}: ${ok ? got : `wanted ${want}; ${got}`}`);
}
console.log(`${ran - failed} of ${ran} as meant (${ran - ranPush} by look, ${ranPush} by push; ${ran - ranTap} starting the old way, ${ranTap} by tap), in ${Date.now() - t0} ms`);
process.exit(failed ? 1 : 0);
