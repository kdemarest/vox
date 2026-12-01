// Climbing, tested in Node in a few milliseconds (Ken, 30 Nov 2026: the climbing mechanic, js/body.js).
// The body's own physics (js/body.js) runs in a small made-up world, frame by frame on a made-up
// clock, with keys and a gaze set the way a player would; each case says what it expects and what
// happened. No page, no Ocular.
//
//   node tools/climb.js          every case; exits 1 if any fails
//   node tools/climb.js <name>   one case, printing the body each half second
//
// The world: a room whose floor one stands on at z 5, with a chasm through it, x 3..5 and y 0..9,
// down to a floor one stands on at z 1. Its sides (x 2 and x 6, z 1..4) are climbable rock. The +x
// side, from y 7 on, has a block of plain rock at z 2 in it: a gap one can't climb, only jump past.
// Over the -x rim (x 0..2) the ceiling is a block up, so one crawls out there.

const voxload = require('./voxload.js');
const vox = voxload(['utilities.js', 'helpers.js', 'body.js']);

const SOLID = { passable: false, isFluid: false, climbable: false };
const CLIMB = { passable: false, isFluid: false, climbable: true };
const AIR = { passable: true, isFluid: false, climbable: false };

const world = {
	spawnPoint: new vox.Vector(4.5, 4.5, 1),
	flow: null,		// no water here, so no currents (js/body.js)
	getBlock(x, y, z) {
		if (x < 0 || x > 9 || y < 0 || y > 9 || z < 0 || z > 8) return SOLID;
		if (x <= 2 && z >= 6) return SOLID;					// the low ceiling over the -x rim
		if (z >= 5) return AIR;									// the room
		if (x >= 3 && x <= 5 && z >= 1) return AIR;				// the chasm
		if ((x === 2 || x === 6) && z >= 1) {
			if (x === 6 && y >= 7 && z === 2) return SOLID;		// the gap
			return CLIMB;
		}
		return SOLID;
	},
};

let now = 0;
vox.performance = { now: () => now };
const FRAME = 1000 / 60;

// A body standing at x,y,z, facing yaw (0 is +y, PI/2 is +x), looking up (pitch > 0) or down.
const bodyAt = (x, y, z, yaw, pitch) => {
	const b = new vox.Body({});
	b.setWorld(world);
	b.pos = new vox.Vector(x, y, z);
	b.yaw = yaw;
	b.pitch = pitch;
	b.collide = true;
	b.update();					// the first update only starts the clock
	return b;
};
const run = (b, seconds, each) => {
	for (let t = 0; t < seconds * 60; t++) {
		now += FRAME;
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

	'jumping in falls to the floor': () => {
		const b = run(bodyAt(6.5, 4.5, 5, WEST, 0), 0.1);		// on the ground first: a jump needs it
		run(b, 2, (b, t) => { b.forward = t < 15 ? 1 : 0; b.jump = t === 0; });
		return [!b.climb && b.onGround && near(b.pos.z, 1), 'on the chasm floor', show(b)];
	},
};

const verbose = process.argv[2] !== undefined;
const only = process.argv[2];
if (only && !cases[only]) {
	console.error(`climb.js: no case '${only}'; the cases: ${Object.keys(cases).join(', ')}`);
	process.exit(1);
}
let failed = 0;
const t0 = Date.now();
for (const name of only ? [only] : Object.keys(cases)) {
	now = 0;
	const [ok, want, got] = cases[name]();
	if (!ok) failed++;
	console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${ok ? got : `wanted ${want}; ${got}`}`);
}
const ran = only ? 1 : Object.keys(cases).length;
console.log(`${ran - failed} of ${ran} as meant, in ${Date.now() - t0} ms`);
process.exit(failed ? 1 : 0);
