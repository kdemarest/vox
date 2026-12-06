Module.add('boxes',function() {

	// The Test Boxes by name (js/box.js says what a box holds): index.html?box=<name>, or
	// node tools/box.js <name>. Each tests one thing, and says what it expects.

	let TestBoxes = {
		// Each kind calm, then hostile, in a dim box: red must show on a dark monster (Ken, 2 Dec 2026:
		// "i can not see ghouls turn a color because they are so dark colored").
		colors: {
			light: 3,
			player: { at: [8,1], face: [8,7] },
			monsters: [
				{ name: 'ghoul', kind: 'ghoul', at: [7,7], activity: 'stand' },
				{ name: 'rat', kind: 'giant rat', at: [8,7], activity: 'stand' },
				{ name: 'skeleton', kind: 'skeleton', at: [9,7], activity: 'stand' },
			],
			steps: [
				{ shot: 'calm' },
				{ do: 'monsters.list.forEach( m => m.angry = { at: null, calm: 99 } )' },
				{ run: 0.1 },
				{ shot: 'hostile' },
			],
		},
		// The small kinds draw low (Ken, 2 Dec 2026, m3: small monsters draw low): each in a row in
		// the mouth of a gap a block high, under its ceiling, which every one fits under; turned
		// three quarters to one, then hostile (red).
		'small-row': {
			player: { at: [7,1], face: [7,12], pitch: -5 },
			terrain: [ { from: [2,12,1], to: [12,15,1], mat: 'FLOOR' } ],	// cobble, to show against the brick wall
			monsters: [
				{ name: 'rat', kind: 'giant rat', at: [4,12,0], activity: 'stand' },
				{ name: 'bat', kind: 'giant bat', at: [5,12,0], activity: 'stand' },
				{ name: 'swarm', kind: 'rat swarm', at: [6,12,0], activity: 'stand' },
				{ name: 'spider', kind: 'cave spider', at: [7,12,0], activity: 'stand' },
				{ name: 'slug', kind: 'giant slug', at: [8,12,0], activity: 'stand' },
				{ name: 'snake', kind: 'water snake', at: [9,12,0], activity: 'stand' },
				{ name: 'ooze', kind: 'sewer ooze', at: [10,12,0], activity: 'stand' },
			],
			steps: [
				{ expect: 'monsters.list.every( m => monsters.drawnTop( m.kind ) <= 0.8 )', say: 'every small kind draws under its crawling body\'s 0.8, so under a block' },
				{ expect: '( g => monsters.list.every( m => monsters.carving.solid( Math.floor(m.pos.x)+g.x0, Math.floor(m.pos.y)+g.y0, Math.floor(m.pos.z)+1+g.z0 ) && !monsters.carving.solid( Math.floor(m.pos.x)+g.x0, Math.floor(m.pos.y)+g.y0, Math.floor(m.pos.z)+g.z0 ) ) )( monsters.carving.grid )', say: 'each stands in a gap a block high: open where it is, its ceiling a block over its feet' },
				{ do: 'monsters.list.forEach( m => m.body.yaw = Math.PI*0.8 )' },
				{ shot: 'calm' },
				{ do: 'monsters.list.forEach( m => m.angry = { at: null, calm: 99 } )' },
				{ run: 0.1 },
				{ do: 'monsters.list.forEach( m => m.body.yaw = Math.PI*0.8 )' },
				{ shot: 'hostile' },
			],
		},
		// Folk, one of each standing in a row facing one (Ken, 3 Dec 2026: "elves, near white, have
		// ears, and 1.95 tall. men, somewhat tanned, average 1.5 and dwarves, dirty brown, 1.2"): their
		// drawn heights, each man's own within a twentieth of 1.5; people with minds and hands who
		// climb, tall for pathing, and not hostile, standing a while.
		'folk-row': {
			player: { at: [8,2], face: [8,7] },
			monsters: [
				{ name: 'elf', kind: 'elf', at: [6,7], activity: 'stand', set: { homeYaw: Math.PI } },
				{ name: 'man', kind: 'man', at: [8,7], activity: 'stand', set: { homeYaw: Math.PI } },
				{ name: 'dwarf', kind: 'dwarf', at: [10,7], activity: 'stand', set: { homeYaw: Math.PI } },
			],
			watch: [ 'monsters.drawnTop(\'elf\')', 'monsters.drawnTop(\'man\')*man.stature', 'monsters.drawnTop(\'dwarf\')' ],
			steps: [
				{ expect: 'Math.abs( monsters.drawnTop(\'elf\') - 1.95 ) < 0.005 && Math.abs( monsters.drawnTop(\'man\') - 1.5 ) < 0.005 && Math.abs( monsters.drawnTop(\'dwarf\') - 1.2 ) < 0.005', say: 'elves draw 1.95 tall, men 1.5 on average, dwarves 1.2' },
				{ expect: 'Math.abs( monsters.drawnTop(\'man\')*man.stature - 1.5 ) <= 0.075 && elf.stature == 1 && dwarf.stature == 1', say: 'this man is within a twentieth of 1.5; elves and dwarves are all their kind\'s height' },
				{ expect: 'monsters.list.every( m => Senses[m.kind].mind === true && Senses[m.kind].hands === true && m.nav.climbs && m.nav.size == \'tall\' && !Senses[m.kind].hostile )', say: 'each has a mind and hands, climbs, is tall for pathing, and isn\'t hostile' },
				{ run: 3 },
				{ expect: 'monsters.list.every( m => !m.angry && !m.panic && !m.warned && !m.strike )', say: 'standing a while, none angers, warns or strikes at one' },
			],
		},
		// A rat keeps 4 from one, drawn to the food in one's hand but wandering (Ken, 1 Dec 2026).
		'rat-keep': {
			player: { at: [8,2], holding: 'food' },
			monsters: [ { name: 'rat', kind: 'giant rat', distance: 8 } ],
			watch: [ 'dist(rat)', 'rat.want.doing' ],
			steps: [
				{ run: 15 },
				{ expect: 'dist(rat) > 3', say: 'the rat keeps its distance' },
				{ expect: 'dist(rat) < 8', say: 'the rat is drawn to the food' },
			],
		},
		// A ghoul walks right up to dead flesh in one's hand (Ken, 1 Dec 2026: "the ghoul has no
		// personal boundary and will walk right up to you").
		'ghoul-flesh': {
			player: { at: [8,2], holding: 'dead flesh' },
			monsters: [ { name: 'ghoul', kind: 'ghoul', distance: 9 } ],
			watch: [ 'dist(ghoul)', 'ghoul.want.doing' ],
			steps: [
				{ until: 'dist(ghoul) < 1.5', max: 20 },
				{ expect: '!ghoul.angry', say: 'it comes for the flesh, not angry' },
			],
		},
		// A risen skeleton rattles within 3.5, angers within 2, calms 5 off (Ken, 1 Dec 2026).
		'skeleton-anger': {
			player: { at: [8,2] },
			monsters: [ { name: 'skeleton', kind: 'skeleton', distance: 3, activity: 'stand' } ],
			watch: [ 'dist(skeleton)', 'skeleton.warned', '!!skeleton.angry' ],
			steps: [
				{ run: 0.5 },
				{ expect: 'skeleton.warned', say: 'within 3.5 it warns, yellow' },
				{ do: 'P.pos.y = skeleton.pos.y - 1.5' },
				{ run: 0.5 },
				{ expect: 'skeleton.angry', say: 'within 2 it angers' },
				{ do: 'P.pos.y = 14.5' },
				{ until: '!skeleton.angry', max: 5 },
			],
		},
		// Pathfinding up a ledge: one stands on a platform 2 high, its only way up a step at one end;
		// the ghoul must find the step to come to the flesh.
		'ghoul-ledge': {
			terrain: [
				{ from: [3,8,0], to: [12,12,1], mat: 'WALL' },
				{ from: [2,10,0], mat: 'WALL' },
			],
			player: { at: [11,10], holding: 'dead flesh' },
			monsters: [ { name: 'ghoul', kind: 'ghoul', at: [8,3] } ],
			watch: [ 'dist(ghoul)', 'up(ghoul)', 'ghoul.want.doing' ],
			steps: [
				{ until: 'dist(ghoul) < 1.5 && up(ghoul) == 2', max: 30 },
			],
		},
		// A rat cornered panics (Ken, 1 Dec 2026: "rats panic if you get within a square of them and
		// they can not escape"): a dead end a block wide, the rat in it, and one walks in. Its route out
		// past one is barred (Ken, 2 Dec 2026: pathfinding "strongly resists" slipping past), so it backs
		// to the end, cornered; one comes within a block, and it panics.
		'rat-cornered': {
			terrain: [
				{ from: [7,9,0], to: [7,15,3], mat: 'WALL' },
				{ from: [9,9,0], to: [9,15,3], mat: 'WALL' },
			],
			player: { at: [8,6] },
			monsters: [ { name: 'rat', kind: 'giant rat', at: [8,13], activity: 'stand' } ],
			watch: [ 'rat.pos.y', 'P.pos.y', 'monsters.cornered(rat)', '!!rat.panic', 'rat.want.doing' ],
			steps: [
				{ run: 1 },
				{ expect: '!rat.panic', say: 'far off, the rat is calm' },
				{ do: 'P.pos.y = rat.pos.y - 2.5' },	// in the dead end, short of the rat (drawn to food, it has come out a way)
				{ until: 'monsters.cornered(rat)', max: 5 },
				{ expect: 'rat.pos.y > P.pos.y', say: 'it never slipped past' },
				{ do: 'P.pos.y = rat.pos.y - 1.2' },
				{ run: 0.5 },
				{ expect: 'rat.panic', say: 'cornered, one within a block, it panics' },
			],
		},
		// Resisting isn't refusing: one stands beside the only door, and a ghoul still comes through it
		// for the dead flesh on the floor beyond.
		'ghoul-doorway': {
			terrain: [
				{ from: [0,8,0], to: [7,8,3], mat: 'WALL' },
				{ from: [9,8,0], to: [15,8,3], mat: 'WALL' },
			],
			player: { at: [7,7] },
			monsters: [ { name: 'ghoul', kind: 'ghoul', at: [8,14] } ],
			things: [ { item: 'dead flesh', at: [8,2] } ],
			watch: [ 'ghoul.pos.y', 'ghoul.want.doing' ],
			steps: [ { until: 'ghoul.eating', max: 30 } ],
		},
		// Sizes (Ken, 2 Dec 2026, w11: "rats are Small, so only one block is fine for them. skeletons
		// and ghouls are two tall"): a wall across the box, its only way through a gap a block high;
		// food and dead flesh beyond. The rat crawls through to the food; the ghoul has no way round,
		// so it stays on its side.
		'gap-low': {
			terrain: [
				{ from: [0,8,1], to: [15,8,3], mat: 'WALL' },
				{ from: [0,8,0], to: [7,8,0], mat: 'WALL' },
				{ from: [9,8,0], to: [15,8,0], mat: 'WALL' },
			],
			player: { at: [1,14], face: [8,9] },
			monsters: [
				{ name: 'rat', kind: 'giant rat', at: [10,12] },
				{ name: 'ghoul', kind: 'ghoul', at: [6,12] },
			],
			things: [ { item: 'food', at: [8,4] }, { item: 'dead flesh', at: [7,4] } ],
			watch: [ 'rat.pos.y', 'rat.body.crawl', 'ghoul.pos.y', 'rat.want.doing', 'ghoul.want.doing' ],
			steps: [
				{ until: 'rat.eating', max: 30 },
				{ expect: 'rat.pos.y < 9', say: 'the rat crawled through the gap to the food' },
				{ run: 10 },
				{ expect: 'ghoul.pos.y > 10 && !ghoul.eating', say: 'the ghoul, two tall, stays on its side' },
			],
		},
		// Climbers (Ken, 3 Dec 2026, c10: "a goblin or kobold should. a rat should not"; Senses,
		// climbs): a ledge 3 high from box x 9 on, its only way up a ladder on its face at box 8,6;
		// food on top, which the rat smells from the floor, and one up there with none. A goblin
		// only sees food, and loses sight of it under the ledge; this one is calm, and remembers
		// it (Ken, 3 Dec 2026, m12: monsters remember food they've seen until they reach it), so
		// at the ladder's foot, the food out of sight, it goes on to where it saw it. It takes hold
		// of the ladder, climbs it, steps off at the top, and eats the food; the rat never takes
		// hold of anything, and stays on the floor.
		'monster-climb': {
			size: [16,16,6],
			terrain: [
				{ from: [9,0,0], to: [15,15,2], mat: 'WALL' },
				{ from: [8,6,0], to: [8,6,2], mat: 'LADDER_RIGHT' },
			],
			player: { at: [12,10], face: [1,10], food: 0 },
			monsters: [
				{ name: 'goblin', kind: 'goblin', at: [1,10] },
				{ name: 'rat', kind: 'giant rat', at: [2,13] },
			],
			things: [ { item: 'food', at: [10,6] } ],
			watch: [ 'up(goblin)', '!!goblin.body.climb', 'goblin.want.doing', '!!( goblin.foodMem && !goblin.foodMem.sensed )', 'up(rat)', 'rat.want.doing' ],
			steps: [
				{ expect: 'goblin.nav.climbs && !rat.nav.climbs && goblin.nav.hang.some( h => h ) && !rat.nav.hang.some( h => h )', say: 'the goblin\'s map has holds on the ladder; the rat\'s has none' },
				{ until: '( play.goblinHeld = play.goblinHeld || !!goblin.body.climb, play.ratHeld = play.ratHeld || !!rat.body.climb, play.goblinRecalled = play.goblinRecalled || !!( goblin.foodMem && !goblin.foodMem.sensed && up(goblin) == 0 ), play.goblinAngry = play.goblinAngry || !!goblin.angry, goblin.eating )', max: 30 },
				{ expect: '!play.goblinAngry && play.goblinRecalled', say: 'the calm goblin lost sight of the food on the floor, and went on to where it saw it' },
				{ expect: 'play.goblinHeld && up(goblin) == 3 && !goblin.foodMem', say: 'the goblin climbed the ladder, 3 up, to the food, and forgot it once there' },
				{ run: 5 },
				{ expect: '!play.ratHeld && !rat.body.climb && up(rat) == 0 && !rat.eating', say: 'the rat never took hold, and stayed on the floor' },
			],
		},
		// Two ghouls patrolling a hall a block wide, each the other way: they must get past each other.
		'ghouls-pass': {
			terrain: [
				{ from: [7,0,0], to: [7,12,3], mat: 'WALL' },
				{ from: [9,0,0], to: [9,12,3], mat: 'WALL' },
			],
			player: { at: [3,14], face: 0 },
			monsters: [
				{ name: 'a', kind: 'ghoul', at: [8,1], activity: 'patrol', route: [ [8,1], [8,11] ] },
				{ name: 'b', kind: 'ghoul', at: [8,11], activity: 'patrol', route: [ [8,11], [8,1] ] },
			],
			watch: [ 'a.pos.y', 'b.pos.y' ],
			steps: [ { until: 'a.pos.y > 11 && b.pos.y < 4', max: 40 } ],
		},
		// A niche's skull counts as bones (Ken, 2 Dec 2026): near it, a ghoul that senses one warns,
		// yellow; searched, the skull is gone and the ghoul angers.
		'ghoul-skull': {
			terrain: [ { from: [8,4,0], mat: 'SKULL' } ],
			player: { at: [8,3] },
			monsters: [ { name: 'ghoul', kind: 'ghoul', at: [8,8], activity: 'stand' } ],
			watch: [ 'ghoul.warned', '!!ghoul.angry' ],
			steps: [
				{ run: 1 },
				{ expect: 'ghoul.warned', say: 'by the skull, the ghoul warns' },
				{ do: 'play.search( { x: 9, y: 5, z: 5, block: BlockType.BONES_SKULL, t: 1 } )' },
				{ run: 0.5 },
				{ expect: 'ghoul.angry', say: 'searched, the ghoul angers' },
				{ expect: 'play.world.getBlock( 9, 5, 5 ) === BlockType.AIR', say: 'the skull is gone' },
			],
		},
		// A niche's dead rise too (Ken, 2 Dec 2026), its bones and skull gone, the skeleton on the
		// closest square beside it: the floor before the niche, cut a block up in a wall.
		'skeleton-niche': {
			terrain: [ { from: [0,8,0], to: [15,8,3], mat: 'WALL' } ],
			player: { at: [8,5] },
			monsters: [],
			things: [ { niche: [ [7,8,1], [8,8,1], [9,8,1] ] } ],
			watch: [ 'monsters.list.length' ],
			steps: [
				{ do: 'Random.Play = { get randomFloat() { return 0; } }' },	// it rises for sure
				{ run: 0.2 },
				{ expect: 'monsters.list.some( m => m.kind == "skeleton" )', say: 'the niche\'s dead rise' },
				{ expect: '( s => Math.floor(s.pos.y) == 8 && s.pos.x > 8 && s.pos.x < 11 && up(s) == 0 )( monsters.list[0] )', say: 'on the floor before the niche' },
				{ expect: '[8,9,10].every( x => play.world.getBlock( x, 9, 6 ) === BlockType.AIR )', say: 'the bones and skull are gone' },
			],
		},
		// A key in the hand opens a locked door before one in the pack does (Ken, 2 Dec 2026: "keys
		// in hand also, preferentially, unlock a locked door"): two in the hand and one in the pack
		// open three doors, the hand's first; the fourth stays locked. Doors at x 3, 8, 13 (world
		// 4, 9, 14) and at 8,10 (world 9,11).
		keys: {
			terrain: [ [3,4], [8,4], [13,4], [8,10] ].map( ([x,y]) => ( { from: [x,y,0], to: [x,y,1], mat: 'DOOR' } ) ),
			player: { at: [8,1], holding: 'key' },
			monsters: [],
			steps: [
				{ expect: '[ [4,5], [9,5], [14,5], [9,11] ].every( ([x,y]) => play.world.getBlock( x, y, 5 ).door && play.world.getBlock( x, y, 6 ).door )', say: 'four locked doors' },
				{ do: 'play.held.count = 2, play.keys = 1' },
				{ do: 'play.unlock( { x: 9, y: 5, z: 5, block: play.world.getBlock( 9, 5, 5 ), t: 1 } )' },
				{ expect: 'play.held && play.held.name == "key" && play.held.count == 1 && play.keys == 1', say: 'the hand\'s pile gave the key, the pack\'s untouched' },
				{ expect: 'play.world.getBlock( 9, 5, 5 ) === BlockType.AIR && play.world.getBlock( 9, 5, 6 ) === BlockType.AIR', say: 'the whole door is gone' },
				{ do: 'play.unlock( { x: 4, y: 5, z: 6, block: play.world.getBlock( 4, 5, 6 ), t: 1 } )' },
				{ expect: 'play.held === null && play.keys == 1', say: 'the hand\'s last key spent, the hand empty' },
				{ do: 'play.unlock( { x: 14, y: 5, z: 5, block: play.world.getBlock( 14, 5, 5 ), t: 1 } )' },
				{ expect: 'play.keys == 0 && play.world.getBlock( 14, 5, 5 ) === BlockType.AIR', say: 'with none in the hand, the pack\'s key opens it' },
				{ do: 'play.unlock( { x: 9, y: 11, z: 5, block: play.world.getBlock( 9, 11, 5 ), t: 1 } )' },
				{ expect: 'play.world.getBlock( 9, 11, 5 ).door', say: 'with no key, the door stays locked' },
			],
		},
		// A plain door (Ken, 3 Dec 2026, h11: "yes, and make it work. player taps to open"): a wall
		// across the box, its one way through a plain door at x 8 (world 9,9, z 5 and 6). Shut, it
		// stops one walking into it; a tap opens it, no key spent, and one walks through; a tap on its
		// leaf from the doorway won't shut it on one, from beyond it does. Then, beyond (Ken, 3 Dec 2026:
		// "animals can not manipulate doors"; "ghouls do close doors, as a habit from life"): a rat,
		// smelling food on this side, can't get through the shut door; a ghoul swings it open on its way
		// to dead flesh on this side, passes, and shuts it behind it; the rat, smelling the food again,
		// can't follow. The player carries no food, so the rat is drawn only to what lies about.
		'plain-door': {
			terrain: [
				{ from: [0,8,0], to: [15,8,3], mat: 'WALL' },
				{ from: [8,8,0], mat: 'PLAIN_DOOR_LATCH' },
				{ from: [8,8,1], mat: 'PLAIN_DOOR' },
			],
			player: { at: [8,5], face: [8,12], food: 0 },
			monsters: [ { name: 'ghoul', kind: 'ghoul', at: [8,14], activity: 'stand' }, { name: 'rat', kind: 'giant rat', at: [13,14], activity: 'stand' } ],
			steps: [
				{ expect: 'play.world.getBlock( 9, 9, 5 ) === BlockType.PLAIN_DOOR_LATCH && play.world.getBlock( 9, 9, 6 ) === BlockType.PLAIN_DOOR && !play.world.getBlock( 9, 9, 5 ).passable', say: 'a plain door, two high, shut and solid' },
				{ expect: 'play.carving.reach( play.carving.spawn ).seen[ play.carving.grid.index( 9, 13, 5 ) ] == 1', say: 'the walk check goes through it' },
				{ do: 'play.debugName = () => {}, play.rayAt = () => [ [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], [ Math.sin(P.yaw)*Math.cos(P.pitch), Math.cos(P.yaw)*Math.cos(P.pitch), Math.sin(P.pitch) ] ], P.pitch = 0, play.keys = 1, P.forward = 1' },
				{ run: 1.5 },
				{ do: 'P.forward = 0' },
				{ expect: 'P.pos.y > 8.5 && P.pos.y < 9', say: 'shut, it stops one walking into it' },
				{ do: 'play.tap( 0, 0 )' },
				{ expect: 'play.world.getBlock( 9, 9, 5 ) === BlockType.OPEN_DOOR_LATCH_LEFT && play.world.getBlock( 9, 9, 6 ) === BlockType.OPEN_DOOR_LEFT && play.world.getBlock( 9, 9, 5 ).passable', say: 'a tap swings the whole door open, against its jamb, passable' },
				{ expect: 'play.keys == 1 && play.held === null', say: 'no key spent' },
				{ do: 'P.forward = 1' },
				{ until: 'P.pos.y > 11.5', max: 3 },
				{ do: 'P.forward = 0' },
				{ do: 'P.pos = new Vector( 9.5, 9.5, 5 ), P.velocity = new Vector( 0, 0, 0 ), P.yaw = -Math.PI/2' },
				{ run: 0.2 },
				{ do: 'play.noticeEl.textContent = "", play.tap( 0, 0 )' },
				{ expect: 'play.world.getBlock( 9, 9, 6 ).swung && /you/.test( play.noticeEl.textContent )', say: 'a tap on its leaf, standing in the doorway, won\'t shut it on one' },
				{ do: 'P.pos = new Vector( 9.5, 10.6, 5 ), P.velocity = new Vector( 0, 0, 0 ), P.yaw = Math.atan2( -0.5, -1.1 )' },
				{ run: 0.2 },
				{ do: 'play.tap( 0, 0 )' },
				{ expect: 'play.world.getBlock( 9, 9, 5 ) === BlockType.PLAIN_DOOR_LATCH && play.world.getBlock( 9, 9, 6 ) === BlockType.PLAIN_DOOR', say: 'from beyond, a tap on its leaf swings it shut' },
				{ do: 'P.pos = new Vector( 3.5, 13.5, 5 ), play.putDown( play.thing( "food", 3 ), [ 12.5, 6.5, 5 ] )' },	// within the rat's smell, 14
				{ run: 4 },
				{ expect: 'rat.pos.y > 10 && rat.noPath && !play.world.getBlock( 9, 9, 5 ).swung', say: 'a rat beyond, smelling food this side, can\'t get through the shut door' },
				{ do: 'play.gone( play.things.find( t => t.name == "food" ) )' },
				{ do: 'play.putDown( play.thing( "dead flesh", 1 ), [ 9.5, 6.5, 5 ] )' },	// within the ghoul's smell, 10
				{ until: 'play.world.getBlock( 9, 9, 5 ).swung', max: 30 },
				{ expect: 'ghoul.pos.y > 9', say: 'the ghoul swings it open on its way to the flesh' },
				{ until: 'ghoul.pos.y < 8.5', max: 5 },
				{ until: '!play.world.getBlock( 9, 9, 5 ).swung', max: 3 },
				{ expect: 'play.world.getBlock( 9, 9, 5 ) === BlockType.PLAIN_DOOR_LATCH && play.world.getBlock( 9, 9, 6 ) === BlockType.PLAIN_DOOR && ghoul.pos.y < 8.5', say: 'through it, the ghoul shuts it behind it' },
				{ until: 'ghoul.eating', max: 10 },
				{ do: 'play.putDown( play.thing( "food", 3 ), [ 12.5, 6.5, 5 ] )' },
				{ run: 4 },
				{ expect: 'rat.pos.y > 10 && !play.world.getBlock( 9, 9, 5 ).swung', say: 'the rat can\'t follow' },
			],
		},
		// A portcullis (Ken, 3 Dec 2026: "add a portcullis variant. three vertical beams with points on
		// bottom, and two horizontal. It lifts up, mindlessly intersecting anything above it (usually
		// stone blocks). tap to lift, tap to close."): plain-door's box with a portcullis in its
		// doorway (world 9,9, z 5 and 6), its bars along x, the wall over it its lintel. Shut, it stops
		// one; a tap lifts it, no key spent, solid as it rises, and once up one walks through; a tap on its points from under it
		// won't drop it on one, from beyond it does, solid at once, shut as it lands. Then the rat
		// can't lift it, and a ghoul lifts it on its way to dead flesh and drops it behind it.
		'portcullis': {
			terrain: [
				{ from: [0,8,0], to: [15,8,3], mat: 'WALL' },
				{ from: [8,8,0], mat: 'PORTCULLIS_TEETH_X' },
				{ from: [8,8,1], mat: 'PORTCULLIS_X' },
			],
			player: { at: [8,5], face: [8,12], food: 0 },
			monsters: [ { name: 'ghoul', kind: 'ghoul', at: [8,14], activity: 'stand' }, { name: 'rat', kind: 'giant rat', at: [13,14], activity: 'stand' } ],
			steps: [
				{ expect: 'play.world.getBlock( 9, 9, 5 ) === BlockType.PORTCULLIS_TEETH_X && play.world.getBlock( 9, 9, 6 ) === BlockType.PORTCULLIS_X && !play.world.getBlock( 9, 9, 5 ).passable && !play.world.getBlock( 9, 9, 6 ).passable', say: 'a portcullis, two high, shut and solid' },
				{ expect: 'play.carving.reach( play.carving.spawn ).seen[ play.carving.grid.index( 9, 13, 5 ) ] == 1', say: 'the walk check goes through it' },
				{ do: 'play.debugName = () => {}, play.rayAt = () => [ [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], [ Math.sin(P.yaw)*Math.cos(P.pitch), Math.cos(P.yaw)*Math.cos(P.pitch), Math.sin(P.pitch) ] ], P.pitch = 0, play.keys = 1, P.forward = 1' },
				{ run: 1.5 },
				{ do: 'P.forward = 0' },
				{ expect: 'P.pos.y > 8.5 && P.pos.y < 9', say: 'shut, it stops one walking into it' },
				{ do: 'play.noticeEl.textContent = "", play.tap( 0, 0 )' },
				{ expect: 'play.world.getBlock( 9, 9, 5 ) === BlockType.PORTCULLIS_MOVING && play.world.getBlock( 9, 9, 6 ) === BlockType.PORTCULLIS_MOVING && !play.world.getBlock( 9, 9, 5 ).passable && /rises/.test( play.noticeEl.textContent )', say: 'a tap lifts it: it rises, drawn apart from the grid, its doorway still solid' },
				{ expect: 'play.keys == 1 && play.held === null && play.portcullises.length == 1', say: 'no key spent' },
				{ do: 'play.noticeEl.textContent = "", play.tap( 0, 0 )' },
				{ expect: '/moving/.test( play.noticeEl.textContent ) && play.world.getBlock( 9, 9, 6 ) === BlockType.PORTCULLIS_MOVING', say: 'a tap while it rises lets it rise' },
				{ until: 'play.world.getBlock( 9, 9, 6 ) === BlockType.PORTCULLIS_UP_X', max: 1.5 },
				{ expect: 'play.world.getBlock( 9, 9, 5 ) === BlockType.AIR && play.world.getBlock( 9, 9, 6 ).passable && Math.abs( play.liftOf( play.portcullises[0], performance.now()/1000 ) - ( 2 - 3/16 ) ) < 1e-9', say: 'up: risen through the wall over it, its points hanging under the lintel, the doorway passable' },
				{ do: 'P.forward = 1' },
				{ until: 'P.pos.y > 11.5', max: 3 },
				{ do: 'P.forward = 0' },
				{ do: 'P.pos = new Vector( 9.5, 9.5, 5 ), P.velocity = new Vector( 0, 0, 0 ), P.pitch = Math.PI/2 - 0.01' },
				{ run: 0.2 },
				{ do: 'play.noticeEl.textContent = "", play.tap( 0, 0 )' },
				{ expect: 'play.world.getBlock( 9, 9, 6 ) === BlockType.PORTCULLIS_UP_X && /you/.test( play.noticeEl.textContent )', say: 'a tap on its points, standing under it, won\'t drop it on one' },
				{ do: 'P.pos = new Vector( 9.5, 10.6, 5 ), P.velocity = new Vector( 0, 0, 0 ), P.yaw = Math.PI, P.pitch = Math.atan2( 0.2, 1.1 )' },
				{ run: 0.2 },
				{ do: 'play.noticeEl.textContent = "", play.tap( 0, 0 )' },
				{ expect: 'play.world.getBlock( 9, 9, 5 ) === BlockType.PORTCULLIS_MOVING && play.world.getBlock( 9, 9, 6 ) === BlockType.PORTCULLIS_MOVING && !play.world.getBlock( 9, 9, 5 ).passable && /drops/.test( play.noticeEl.textContent )', say: 'from beyond, a tap on its points drops it, solid at once' },
				{ until: 'play.world.getBlock( 9, 9, 5 ) === BlockType.PORTCULLIS_TEETH_X', max: 1 },
				{ expect: 'play.world.getBlock( 9, 9, 6 ) === BlockType.PORTCULLIS_X && play.portcullises.length == 0', say: 'landed, shut, its own blocks again' },
				{ do: 'P.pos = new Vector( 3.5, 13.5, 5 ), play.putDown( play.thing( "food", 3 ), [ 12.5, 6.5, 5 ] )' },	// within the rat's smell, 14
				{ run: 4 },
				{ expect: 'rat.pos.y > 10 && rat.noPath && play.world.getBlock( 9, 9, 5 ) === BlockType.PORTCULLIS_TEETH_X', say: 'a rat beyond, smelling food this side, can\'t lift it' },
				{ do: 'play.gone( play.things.find( t => t.name == "food" ) )' },
				{ do: 'play.putDown( play.thing( "dead flesh", 1 ), [ 9.5, 6.5, 5 ] )' },	// within the ghoul's smell, 10
				{ until: 'play.world.getBlock( 9, 9, 6 ).swung', max: 30 },
				{ expect: 'ghoul.pos.y > 9', say: 'the ghoul lifts it on its way to the flesh' },
				{ until: 'ghoul.pos.y < 8.5', max: 5 },
				{ until: 'play.world.getBlock( 9, 9, 5 ) === BlockType.PORTCULLIS_TEETH_X', max: 4 },
				{ expect: 'play.world.getBlock( 9, 9, 6 ) === BlockType.PORTCULLIS_X && ghoul.pos.y < 8.5', say: 'through it, the ghoul drops it behind it' },
				{ until: 'ghoul.eating', max: 10 },
				{ do: 'play.putDown( play.thing( "food", 3 ), [ 12.5, 6.5, 5 ] )' },
				{ run: 4 },
				{ expect: 'rat.pos.y > 10 && play.world.getBlock( 9, 9, 5 ) === BlockType.PORTCULLIS_TEETH_X', say: 'the rat can\'t follow' },
			],
		},
		// Picking up while holding (Ken, 2 Dec 2026: "picking up any countable thing while holding
		// that thing simply increases the count in hand of that thing. while holding any thing,
		// picking up a new thing causes that new thing to go into the pack"): gold onto the hand's
		// gold; food and dead flesh, held gold, into the pack, each showing there only when its
		// flight lands, the flesh flying to its own square with the pack open; food past the pack's
		// 99 stays lying; with the hand empty, a key into the hand. play.fly is held back by hand
		// (flown) to see the flight land.
		pickup: {
			player: { at: [8,1], holding: 'gold', food: 10 },
			monsters: [],
			things: [
				{ item: 'gold', at: [8,3], count: 5 },
				{ item: 'food', at: [7,3], count: 3 },
				{ item: 'dead flesh', at: [9,3] },
				{ item: 'food', at: [6,3], count: 2 },
				{ item: 'key', at: [10,3] },
			],
			steps: [
				{ do: 'play.take( play.things.find( t => t.name == "gold" ), 0 )' },
				{ expect: 'play.held.name == "gold" && play.held.count == 6 && play.gold == 0', say: 'the gold joins the hand\'s gold, none to the pack' },
				{ expect: '!play.things.some( t => t.name == "gold" )', say: 'the gold is gone from the floor' },
				{ do: 'play.flown = [], ( find => play.packTarget = (place) => ( play.target = find(place) ) )( play.packTarget.bind(play) ), play.fly = (sprite,from,to,k,done) => play.flown.push( done )' },
				{ do: 'play.take( play.things.find( t => t.name == "food" && t.count == 3 ), 0 )' },
				{ expect: 'play.held.name == "gold" && play.held.count == 6', say: 'the hand still holds the gold' },
				{ expect: 'play.food == 13 && play.landing.food == 3 && play.flown.length == 1', say: 'the food is in the pack, flying there' },
				{ expect: 'play.target === play.menu.button', say: 'with the pack shut, it flies to the pack\'s icon' },
				{ expect: 'play.packElement().querySelector( \'[data-place="food"] span\' ).textContent == "10"', say: 'the pack shows the old count till it lands' },
				{ do: 'play.flown.shift()()' },
				{ expect: '!play.landing.food && play.packElement().querySelector( \'[data-place="food"] span\' ).textContent == "13"', say: 'landed, the pack shows 13 food' },
				{ do: 'play.menu.show("main")' },
				{ do: 'play.take( play.things.find( t => t.name == "dead flesh" ), 0 )' },
				{ expect: 'play.slots[0] && play.slots[0].name == "dead flesh" && play.landing[0] == 1', say: 'the flesh goes to the pack\'s first slot, flying' },
				{ expect: 'play.target !== play.menu.button && play.target.dataset.place == "0"', say: 'with the pack open, it flies to its own square' },
				{ expect: '!play.packRoot.querySelector( \'[data-place="0"]\' ).title', say: 'the square is empty till it lands' },
				{ do: 'play.flown.shift()()' },
				{ expect: 'play.packRoot.querySelector( \'[data-place="0"]\' ).title == "dead flesh"', say: 'landed, the square shows it' },
				{ do: 'play.menu.close(), delete play.fly, delete play.packTarget, play.food = 99' },
				{ do: 'play.take( play.things.find( t => t.name == "food" ), 0 )' },
				{ expect: 'play.food == 99 && play.things.some( t => t.name == "food" )', say: 'with the pack\'s food full, the food stays lying' },
				{ do: 'play.held = null' },
				{ do: 'play.take( play.things.find( t => t.name == "key" ), 0 )' },
				{ expect: 'play.held && play.held.name == "key" && play.held.count == 1 && play.keys == 0', say: 'with the hand empty, the key goes to the hand' },
			],
		},
		// What's dragged draws over the finger (Ken, 2 Dec 2026: "if I am dragging an item from hand
		// or pack, it should draw above my finger, scaled to the world size where it will drop"),
		// one element, and the stow or the take flies from where it was drawn. A pack slot's drag is
		// driven by its own pointer events (play.ev); the hand's moves and up are the window's,
		// which Node doesn't fire, so dragHeld is called as its pointermove would, and toPack as its
		// pointerup would. Node has no view, so the size a throw gives (the landing's, on screen) is
		// unchecked here; here it's DragSize, 48 px. Every rect is at 0,0 in Node: the pack's icon
		// and the hand both lie up and left.
		drag: {
			player: { at: [8,1] },
			monsters: [],
			steps: [
				{ do: 'play.slots[0] = play.thing( "dead flesh", 1, null, 0 ), play.menu.show("main"), play.flown = [], play.fly = (sprite,from,to,k,done) => { play.flown.push( from ); done(); }, play.ev = (el,type,x,y) => { let e = new document.defaultView.Event( type ); Object.assign( e, { clientX: x, clientY: y, pointerId: 3, pointerType: "touch" } ); el.dispatchEvent( e ); }' },
				{ do: 'play.slotEl = play.packRoot.querySelector( \'[data-place="0"]\' ), play.ev( play.slotEl, "pointerdown", 100, 200 ), play.ev( play.slotEl, "pointermove", 104, 203 )' },
				{ expect: 'play.dragId === null', say: 'a few px from the slot is a tap so far: nothing drawn' },
				{ do: 'play.ev( play.slotEl, "pointermove", 80, 160 )' },
				{ expect: 'play.dragEl.style.display == "block" && play.dragId === 3 && play.dragPos.x == 80 && play.dragPos.y == 160-40-24 && play.dragPos.scale == 1', say: 'dragged from the slot, it draws 48 px across, its bottom 40 px over the finger' },
				{ do: 'play.ev( play.slotEl, "pointerup", 50, 100 )' },
				{ expect: 'play.held && play.held.name == "dead flesh" && !play.slots[0]', say: 'let go toward the hand, it\'s taken into the hand' },
				{ expect: 'play.flown.length == 1 && play.flown[0].x == 80 && play.flown[0].y == 160-64 && play.flown[0].scale == 1', say: 'it flies to the hand from where it was drawn (at the last move)' },
				{ expect: 'play.dragEl.style.display == "none" && play.dragId === null', say: 'and the dragged picture is gone' },
				{ do: 'play.menu.close(), play.dragHeld( { x: 300, y: 300, t: performance.now() }, 304, 302, 4 )' },
				{ expect: 'play.dragId === null', say: 'a few px from the hand is a tap so far: nothing drawn' },
				{ do: 'play.dragHeld( { x: 300, y: 300, t: performance.now() }, 200, 200, 4 )' },
				{ expect: 'play.dragId === 4 && play.dragPos.y == 200-64 && play.dragPos.scale == 1', say: 'dragged quick from the hand toward the pack, it draws 48 px across' },
				{ do: 'play.toPack( play.dragFrom() ), play.dragHide()' },
				{ expect: '!play.held && play.slots[0] && play.slots[0].name == "dead flesh" && play.flown[1].x == 200 && play.flown[1].y == 136', say: 'stowed, it flies to the pack from where it was drawn' },
				{ expect: 'document.querySelectorAll(".playFly").length == 1', say: 'one element for every drag, kept' },
				{ do: 'play.held = play.slots[0], play.slots[0] = null, play.dragAt( "deadFlesh", 10, 10, 48, 5 ), play.ev( play.handEl, "pointerdown", 300, 300 ), play.ev( play.handEl, "pointercancel", 300, 300 )' },
				{ expect: 'play.dragId === null && play.dragEl.style.display == "none"', say: 'a cancelled drag\'s picture is gone' },
				{ expect: '( () => { try { play.dragHeld( { x: 300, y: 300, t: performance.now() }, 300, 500, 4 ); } catch( e ) { return /no canvas/.test( e.message ); } } )()', say: 'dragged away from the pack, Node has no view to size it by, and says so' },
				{ do: 'delete play.fly, delete play.ev, delete play.flown, delete play.slotEl' },
			],
		},
		// An urn, and piles (Ken, 2 Dec 2026: "urns now hold bone meal, and vanish when touched";
		// "bone meal is an inventory item, piled up to 20"; "sacks and tools never pile. dead flesh
		// piles to 5"): the urn tapped gives a bone meal and is gone; bone meal piles to 20 in the
		// hand and in a slot, the 21st going on in another slot, and stowed it tops up a slot's pile
		// first; dead flesh piles to 5; a sack and a torch never pile; past a full pile with the pack
		// full, the bone meal stays where it lies. The urn is at world block 9,3,5.
		'urn-piles': {
			player: { at: [8,1] },
			monsters: [],
			things: [
				{ urn: [8,2] },
				{ item: 'bone meal', at: [6,3], count: 2 },
				{ item: 'bone meal', at: [7,3] },
				{ item: 'bone meal', at: [4,3] },
				{ item: 'bone meal', at: [5,3] },
				{ item: 'dead flesh', at: [9,3], count: 2 },
				{ item: 'sack', at: [10,3] },
				{ item: 'torch', at: [11,3] },
			],
			steps: [
				{ expect: 'play.world.getBlock( 9, 3, 5 ) === BlockType.URN && play.isContainer( BlockType.URN )', say: 'an urn stands there, a container' },
				{ do: 'play.open( { x: 9, y: 3, z: 5, block: play.world.getBlock( 9, 3, 5 ), t: 1 } )' },
				{ expect: 'play.held && play.held.name == "bone meal" && play.held.count == 1', say: 'opened, the urn gives a bone meal, into the empty hand' },
				{ expect: 'play.world.getBlock( 9, 3, 5 ) === BlockType.AIR', say: 'the urn is gone' },
				{ do: 'play.held.count = 19' },
				{ do: 'play.take( play.things.find( t => t.name == "bone meal" && t.count == 2 ), 0 )' },
				{ expect: 'play.held.count == 20 && play.slots[0] && play.slots[0].name == "bone meal" && play.slots[0].count == 1', say: 'the hand piles to 20; the 21st goes to a slot' },
				{ do: 'play.take( play.things.find( t => t.name == "bone meal" ), 0 )' },
				{ expect: 'play.held.count == 20 && play.slots[0].count == 2 && !play.slots[1]', say: 'more piles onto the slot\'s bone meal' },
				{ do: 'play.slots[0].count = 20' },
				{ do: 'play.take( play.things.find( t => t.name == "bone meal" ), 0 )' },
				{ expect: 'play.slots[0].count == 20 && play.slots[1] && play.slots[1].name == "bone meal" && play.slots[1].count == 1', say: 'a slot piles to 20 too; the 21st goes on in the next' },
				{ do: 'play.held.count = 5, play.slots[1].count = 18, play.toPack()' },
				{ expect: '!play.held && play.slots[0].count == 20 && play.slots[1].count == 20 && play.slots[2] && play.slots[2].count == 3', say: 'stowed, the hand\'s 5 top up the slot\'s 18 to 20, the other 3 in a free slot' },
				{ do: 'play.slots.fill( null ), play.held = play.thing( "dead flesh", 4 )' },
				{ do: 'play.take( play.things.find( t => t.name == "dead flesh" ), 0 )' },
				{ expect: 'play.held.count == 5 && play.slots[0] && play.slots[0].name == "dead flesh" && play.slots[0].count == 1', say: 'dead flesh piles to 5 in the hand; the 6th goes to a slot' },
				{ do: 'play.slots.fill( null ), play.held = play.thing( "sack", 1 )' },
				{ do: 'play.take( play.things.find( t => t.name == "sack" ), 0 )' },
				{ expect: 'play.held.count == 1 && play.things.some( t => t.name == "sack" )', say: 'a sack never piles: the hand keeps one, and a second stays lying (one bag at most)' },
				{ do: 'play.held = play.thing( "torch", 1 )' },
				{ do: 'play.take( play.things.find( t => t.name == "torch" ), 0 )' },
				{ expect: 'play.held.count == 1 && play.slots[0] && play.slots[0].name == "torch" && play.slots[0].count == 1', say: 'a torch never piles: the second goes to a slot of its own' },
				{ do: 'play.slots.fill( null ), [0,1,2,3].forEach( i => play.slots[i] = play.thing( "rope", 1, null, i ) ), play.held = play.thing( "bone meal", 20 )' },
				{ do: 'play.take( play.things.find( t => t.name == "bone meal" ), 0 )' },
				{ expect: 'play.held.count == 20 && play.things.some( t => t.name == "bone meal" )', say: 'the hand\'s pile full and the pack full, the bone meal stays where it lies' },
			],
		},
		// Partial pickups (Ken, 2 Dec 2026, u3): a pile lying about that only partly fits gives what
		// fits and stays lying with the rest; food past the pack's 99 the same; a container whose
		// contents only partly fit opens and is gone all the same, the rest left lying on the floor
		// where it stood. Holding a torch, three slots hold rope and the fourth bone meal. The urn
		// (world block 9,3,5) is made to hold 5 bone meal (Containers), as none yet holds more than 1.
		partial: {
			player: { at: [8,1], holding: 'torch', food: 98 },
			monsters: [],
			things: [
				{ urn: [8,2] },
				{ item: 'bone meal', at: [6,3], count: 5 },
				{ item: 'food', at: [7,3], count: 3 },
			],
			steps: [
				{ do: '[0,1,2].forEach( i => play.slots[i] = play.thing( "rope", 1, null, i ) ), play.slots[3] = play.thing( "bone meal", 18, null, 3 )' },
				{ do: 'play.take( play.things.find( t => t.name == "bone meal" ), 0 )' },
				{ expect: 'play.slots[3].count == 20 && play.held.name == "torch"', say: 'the 2 that fit go onto the slot\'s pile' },
				{ expect: 'play.things.filter( t => t.name == "bone meal" ).length == 1 && play.things.find( t => t.name == "bone meal" ).count == 3', say: 'the other 3 stay lying, one pile' },
				{ do: 'play.take( play.things.find( t => t.name == "bone meal" ), 0 )' },
				{ expect: 'play.things.find( t => t.name == "bone meal" ).count == 3', say: 'with no room at all, it all stays' },
				{ do: 'play.take( play.things.find( t => t.name == "food" ), 0 )' },
				{ expect: 'play.food == 99 && play.things.find( t => t.name == "food" ).count == 2', say: 'one food fits the pack\'s 99; 2 stay lying' },
				{ do: 'play.gone( play.things.find( t => t.name == "bone meal" ) ), play.slots[3].count = 17, Containers.URN.was = Containers.URN.holds, Containers.URN.holds = (p) => p.thing( "bone meal", 5 )' },
				{ do: 'play.open( { x: 9, y: 3, z: 5, block: play.world.getBlock( 9, 3, 5 ), t: 1 } )' },
				{ do: 'Containers.URN.holds = Containers.URN.was, delete Containers.URN.was' },
				{ expect: 'play.world.getBlock( 9, 3, 5 ) === BlockType.AIR', say: 'the urn opened and is gone, though not all fit' },
				{ expect: 'play.slots[3].count == 20', say: 'the 3 that fit went onto the slot\'s pile' },
				{ expect: '( t => t && t.count == 2 && Math.floor( t.at[0] ) == 9 && Math.floor( t.at[1] ) == 3 && Math.abs( t.at[2] - 5 ) < 0.01 )( play.things.find( t => t.name == "bone meal" ) )', say: 'the other 2 lie on the floor where the urn stood' },
			],
		},
		// The pack's drags (Ken, 2 Dec 2026): a tap on a slot's pile takes one; a drag let go over the
		// world throws one, from the body's chest (Play.throwFrom), drawn while dragged at the size it
		// would lie there; a hold of 0.5 s first shows the slot's rim and moves the whole pile; a
		// quick swipe toward the hand goes to the hand wherever it's let go; a slow one let go over the
		// world throws, and so does a quick one that comes to rest before it's let go (Ken, 2 Dec
		// 2026: such drags went to the hand); let go in the open menu's box but on nothing it draws,
		// it's thrown, on a slot it stays (the box's and a slot's rects stubbed, as the real page's in
		// landscape); a tap on a count takes one, a hold first throws all of it. A throw leaves the
		// chest small and grows to full size as it lands (h1). A hold let go unmoved takes all of a
		// pile or count into the hand (h3). Driven by the
		// pack places' own pointer events (play.ev). Node has no view: the landing (throwLanding, 6
		// m ahead) and its size on screen (landingSize, 30 px) are stubbed, and every rect is at 0,0,
		// so the hand's box is the 24 px round 0,0 (HandDropMargin) and nothing is the menu.
		'pack-drag': {
			player: { at: [8,1], face: 0, food: 10, gold: 7 },
			monsters: [],
			steps: [
				{ do: 'play.slots[0] = play.thing( "bone meal", 5, null, 0 ), play.slots[1] = play.thing( "dead flesh", 2, null, 1 ), play.menu.show("main"), play.ev = (place,type,x,y) => { let e = new document.defaultView.Event( type ); Object.assign( e, { clientX: x, clientY: y, pointerId: 7, pointerType: "touch" } ); play.packRoot.querySelector( \'[data-place="\'+place+\'"]\' ).dispatchEvent( e ); }' },
				{ do: '( l => play.throwLanding = () => l.slice() )( [ P.pos.x, P.pos.y + 6, P.pos.z ] ), play.landingSize = () => 30' },
				{ do: 'play.ev( 0, "pointerdown", 100, 200 ), play.ev( 0, "pointerup", 100, 200 )' },
				{ expect: 'play.held && play.held.name == "bone meal" && play.held.count == 1 && play.slots[0].count == 4', say: 'a tap on a slot of 5 takes one into the hand' },
				{ do: 'play.ev( 0, "pointerdown", 100, 200 ), play.ev( 0, "pointermove", 200, 300 )' },
				{ expect: 'play.dragId === 7 && play.dragPos.scale == 30/48', say: 'dragged over the world, it draws at the size it would lie where it lands' },
				{ do: 'play.ev( 0, "pointerup", 200, 300 ), play.thrown = play.things.find( t => t.name == "bone meal" )' },
				{ expect: 'play.slots[0].count == 3 && play.thrown && play.thrown.count == 1 && play.held.count == 1', say: 'let go over the world, one is thrown; the hand is untouched' },
				{ expect: '( f => Math.abs( f[0] - P.pos.x ) < 0.01 && Math.abs( f[1] - P.pos.y - 1 ) < 0.01 && Math.abs( f[2] - P.pos.z - P.getEyeHeight()*0.75 ) < 0.01 )( play.thrown.flight.from )', say: 'it leaves from the chest, 1 m ahead toward the landing' },
				{ expect: 'Math.abs( play.thrown.at[1] - P.pos.y - 6 ) < 0.01 && play.dragId === null', say: 'it lands where it was let go over, and the picture is gone' },
				{ expect: '( f => Math.abs( play.sizeOf( play.thrown, f.t0 ) - 0.075 ) < 1e-9 && Math.abs( play.sizeOf( play.thrown, f.t0 + f.seconds/2 ) - 0.2875 ) < 1e-9 && play.sizeOf( play.thrown, f.t0 + f.seconds ) == 0.5 )( play.thrown.flight )', say: 'it leaves the chest small (0.075 m, about the hand picture\'s 48 px there), half grown half way, full size (0.5 m) as the arc ends (h1)' },
				{ run: 1 },
				{ expect: '!play.thrown.flight && play.sizeOf( play.thrown, 0 ) == 0.5 && play.drawList[ play.things.indexOf( play.thrown ) ].size == 0.5', say: 'landed, it draws at the size of things lying about, as it ended its flight: no pop' },
				{ do: 'play.held = null, play.ev( 0, "pointerdown", 100, 200 )' },
				{ run: 0.6 },
				{ do: 'play.ev( 0, "pointermove", 102, 201 )' },
				{ expect: 'play.packRoot.querySelector( \'[data-place="0"]\' ).style.boxShadow.includes( "255, 200, 60" )', say: 'held 0.5 s, the slot shows its rim' },
				{ do: 'play.ev( 0, "pointermove", 60, 120 ), play.ev( 0, "pointerup", 10, 10 )' },
				{ expect: 'play.held && play.held.name == "bone meal" && play.held.count == 3 && !play.slots[0]', say: 'held first, then let go on the hand\'s box, the whole pile goes to the hand' },
				{ do: 'play.ev( 1, "pointerdown", 300, 400 ), play.ev( 1, "pointerup", 200, 200 )' },
				{ expect: 'play.held.name == "dead flesh" && play.held.count == 1 && play.slots[1].count == 1', say: 'a quick swipe toward the hand, let go far from it, takes one into the hand' },
				{ expect: 'play.slots.some( s => s && s.name == "bone meal" && s.count == 3 )', say: 'and what was held goes back to the pack' },
				{ do: 'play.ev( 1, "pointerdown", 300, 400 ), play.ev( 1, "pointermove", 280, 360 )' },
				{ run: 0.5 },
				{ do: 'play.ev( 1, "pointerup", 200, 200 )' },
				{ expect: '!play.slots[1] && play.things.some( t => t.name == "dead flesh" )', say: 'the same way slowly, let go over the world, it is thrown' },
				{ do: 'play.held = null, play.ev( "food", "pointerdown", 100, 100 ), play.ev( "food", "pointerup", 100, 100 )' },
				{ expect: 'play.held.name == "food" && play.held.count == 1 && play.food == 9', say: 'a tap on the food takes one' },
				{ do: 'play.ev( "gold", "pointerdown", 100, 100 )' },
				{ run: 0.6 },
				{ do: 'play.ev( "gold", "pointermove", 100, 300 ), play.ev( "gold", "pointerup", 100, 300 )' },
				{ expect: 'play.gold == 0 && play.things.some( t => t.name == "gold" && t.count == 7 )', say: 'held first, then let go over the world, all 7 gold is thrown' },
				{ do: 'play.slots[3] = play.thing( "dead flesh", 3, null, 3 ), play.showPack(), play.ev( 3, "pointerdown", 300, 400 ), play.ev( 3, "pointermove", 200, 200 )' },
				{ run: 0.15 },
				{ do: 'play.ev( 3, "pointermove", 200, 200 ), play.ev( 3, "pointerup", 200, 200 )' },
				{ expect: 'play.slots[3].count == 2 && play.held.name == "food" && play.things.filter( t => t.name == "dead flesh" ).length == 2', say: 'a quick drag toward the hand that comes to rest over the world before it\'s let go is thrown there, not taken: only a swipe still moving as it lets go goes to the hand (in landscape the way to the hand crosses the world\'s middle)' },
				{ do: 'play.menu.items.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300 })' },
				{ do: 'play.ev( 3, "pointerdown", 300, 400 ), play.ev( 3, "pointermove", 250, 250 )' },
				{ run: 0.5 },
				{ do: 'play.ev( 3, "pointermove", 250, 250 ), play.ev( 3, "pointerup", 250, 250 )' },
				{ expect: 'play.slots[3].count == 1 && play.things.filter( t => t.name == "dead flesh" ).length == 3', say: 'let go over the world inside the open menu\'s box (400 by 300 here, as the real page\'s in landscape), but on nothing it draws, it is thrown' },
				{ do: 'play.packRoot.querySelector( \'[data-place="0"]\' ).getBoundingClientRect = () => ({ left: 10, top: 180, right: 70, bottom: 240, width: 60, height: 60 }), play.ev( 3, "pointerdown", 300, 400 ), play.ev( 3, "pointermove", 30, 200 )' },
				{ run: 0.5 },
				{ do: 'play.ev( 3, "pointermove", 30, 200 ), play.ev( 3, "pointerup", 30, 200 )' },
				{ expect: 'play.slots[3].count == 1 && play.things.filter( t => t.name == "dead flesh" ).length == 3', say: 'let go on a slot the menu draws, it stays' },
				{ do: 'delete play.menu.items.getBoundingClientRect, play.slots[3] = null' },
				{ do: 'play.slots[2] =play.thing( "bone meal", 4, null, 2 ), play.showPack(), play.ev( 2, "pointerdown", 100, 200 )' },
				{ run: 0.6 },
				{ do: 'play.ev( 2, "pointerup", 100, 200 )' },
				{ expect: 'play.held.name == "bone meal" && play.held.count == 4 && !play.slots[2] && play.food == 10', say: 'held 0.5 s and let go unmoved, the whole pile goes to the hand, and the food held goes back (h3)' },
				{ do: 'play.ev( "food", "pointerdown", 100, 100 )' },
				{ run: 0.6 },
				{ do: 'play.ev( "food", "pointerup", 100, 100 )' },
				{ expect: 'play.held.name == "food" && play.held.count == 10 && play.food == 0 && play.slots.reduce( (n,s) => n + ( s && s.name == "bone meal" ? s.count : 0 ), 0 ) == 7', say: 'the same on a count: all 10 food to the hand, the 4 bone meal back onto the pack\'s 3 (h3)' },
				{ do: 'delete play.ev, delete play.thrown, delete play.throwLanding, delete play.landingSize, play.menu.close()' },
			],
		},
		// A new dungeon fills the stomach but not the pack's food (Ken, 2 Dec 2026, h2: "a new dungeon
		// should fill the players belly, but not pack"; then: "you always start a dungeon with a full
		// belly and ten food"). A box never loads the saved game, so the saved game is handed to
		// Play.fromSave, as load does with what's in the browser's storage; and load with nothing
		// saved (a box's start, too) is a brand-new game: ten food, fed.
		'new-dungeon': {
			player: { at: [8,1], food: 10 },
			monsters: [],
			steps: [
				{ do: 'play.stomach = 1, play.fromSave( { food: 12, gold: 3, keys: 1, stomach: 1, held: null, slots: [], ills: {} } )' },
				{ expect: 'play.stomach == 5 && play.food == 10 && play.gold == 3 && play.keys == 1', say: 'a dungeon loaded from the saved game: the stomach full, ten food, the rest as saved' },
				{ do: 'play.stomach = 1, play.food = 4, play.load()' },
				{ expect: 'play.stomach == 5 && play.food == 10 && play.gold == 0', say: 'a brand-new game, nothing saved: ten food and a full stomach' },
			],
		},
		// The town's gates (Ken, 3 Dec 2026: "start the player in town. from there blue (not purple)
		// teleporters lead to dungeons"; js/areas.js): in the home town (crypt 1), five gates round the
		// main plaza; walking into the crypt's, one arrives at a crypt's spawn, made then, its seed the
		// gate's; the town kept, the player and the monsters knowing their area. In the crypt's entry room,
		// the blue teleporter in its wall (js/carve.js, cutTownDoor; Ken, 3 Dec 2026: "each dungeon's entry
		// room has such a teleporter set into its wall, returning player to that spot in town"): walking
		// into it (Play.toTown) puts one back before the crypt gate, facing out; through it again, the same
		// crypt as it was left; and its purple way home (homeDoor) still goes to the crypt's spawn.
		'town-gate': {
			area: { kind: 'town', plan: 'crypt', seed: 1 },
			monsters: [],
			steps: [
				{ expect: 'areas.current.spec.kind == "town" && areas.list.length == 1 && play.carving.town.gates.map( g => g.plan ).join() == "crypt,sewer,cistern,cave,mines"', say: 'in the town, alone: no dungeon made yet; its five gates, one of each theme' },
				{ expect: 'play.carving.town.gates.every( g => play.world.getBlock( ...play.carving.worldPos( g.at ) ) === BlockType.TELEPORTER_BLUE )', say: 'each gate a blue teleporter' },
				{ do: '( g => { let [x,y,z] = play.carving.worldPos( g.front ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( -g.face[0], -g.face[1] ); P.forward = 1; } )( play.carving.town.gates[0] )' },
				{ until: 'areas.current.spec.kind == "dungeon"', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: 'areas.current.spec.plan == "crypt" && areas.current.spec.seed == gateSeed( 1, "crypt" ) && areas.list.length == 2', say: 'through the crypt gate: a crypt, made now, its seed fixed by the town and the theme' },
				{ expect: '( s => Math.hypot( P.pos.x - s[0] - 0.5, P.pos.y - s[1] - 0.5 ) < 0.6 )( play.carving.worldPos( play.carving.spawn ) )', say: 'arrived at the crypt\'s spawn' },
				{ expect: 'areas.previous === areas.list[0] && areas.previous.world !== play.world && P.areaUid == areas.current.uid && monsters.list.length > 0 && monsters.list.every( m => m.areaUid == areas.current.uid )', say: 'the town kept, its own world; the player and the crypt\'s monsters know the crypt\'s area' },
				{ expect: 'play.townSpot.gate == "crypt" && play.townSpot.town.seed == 1', say: 'the spot before the crypt gate kept' },
				{ run: 1 },
				{ expect: '( (c,t) => t.room == c.story.entry.id && t.blocks.every( b => play.world.getBlock( ...c.worldPos( b ) ) === BlockType.TELEPORTER_BLUE ) )( play.carving, play.carving.townDoor )', say: 'the crypt\'s entry room has a blue teleporter, two high, in its wall' },
				{ do: '( (c,t) => { let f = t.facing, [x,y,z] = c.worldPos( [ t.at[0]+f.x, t.at[1]+f.y, t.at[2] ] ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( -f.x, -f.y ); P.forward = 1; } )( play.carving, play.carving.townDoor )' },
				{ until: 'areas.current.spec.kind == "town"', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: 'areas.current === areas.list[0] && P.areaUid == areas.list[0].uid && P.pos.x == play.townSpot.at[0] && P.pos.y == play.townSpot.at[1] && P.pos.z == play.townSpot.at[2] && P.yaw == play.townSpot.yaw', say: 'into the entry\'s blue teleporter: back in the same town, on the spot before the crypt gate, facing out' },
				{ run: 1 },
				{ expect: 'areas.current === areas.list[0]', say: 'standing there doesn\'t take one through again' },
				{ do: 'P.yaw += Math.PI, P.forward = 1' },
				{ until: 'areas.current.spec.kind == "dungeon"', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: 'areas.current === areas.list[1] && areas.list.length == 2', say: 'through it again: the same crypt, as it was left, not made anew' },
				{ do: '( (c,h) => { let f = h.facing, [x,y,z] = c.worldPos( [ h.at[0]+f.x, h.at[1]+f.y, h.at[2] ] ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( -f.x, -f.y ); P.forward = 1; } )( play.carving, play.carving.home )' },
				{ until: '( s => Math.hypot( P.pos.x - s[0] - 0.5, P.pos.y - s[1] - 0.5 ) < 0.6 )( play.carving.worldPos( play.carving.spawn ) )', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: 'areas.current === areas.list[1] && play.world.getBlock( ...play.carving.worldPos( play.carving.home.at ) ) === BlockType.TELEPORTER', say: 'the crypt\'s purple way home, off its climax, still goes to its spawn, in the crypt' },
			],
		},
		// The area left last goes on (Ken, 3 Dec 2026: "the players last area keeps ticking, then
		// their current area ticks as expected"; js/areas.js, stepPrevious). In the home town, before
		// the crypt gate, food lies two blocks before one, within a rat's keep (4), so the rat won't
		// come for it. Through the gate, the town goes on unseen: the rat goes to the food and eats it
		// up (two minutes, shortened here). Before going back, the crypt's monsters are angered and set right beside
		// one, and strike; back in town, none of them sees, strikes or hurts one, nor pushes one about.
		// The town has no monsters of its own yet: the box adds the rat (areas.list[0].monsters.list[0]).
		'area-tick': {
			area: { kind: 'town', plan: 'crypt', seed: 1 },
			monsters: [],
			steps: [
				{ do: '( (g,c) => { let f = g.face, at = (k) => [ g.front[0]+f[0]*k, g.front[1]+f[1]*k, g.front[2] ]; let [x,y,z] = c.worldPos( g.front ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( f[0], f[1] ); let rat = monsters.add( "giant rat", at(8), "wander" ); let [fx,fy,fz] = c.worldPos( at(2) ); rat.boxFood = play.thing( "food", 1, [ fx+0.5, fy+0.5, fz ] ); play.things.push( rat.boxFood ); } )( play.carving.town.gates[0], play.carving )' },
				{ run: 3 },
				{ expect: '( r => !r.eating && play.things.includes( r.boxFood ) && Math.hypot( r.pos.x - P.pos.x, r.pos.y - P.pos.y ) > 3 )( areas.list[0].monsters.list[0] )', say: 'in town: the food lies within the rat\'s keep of one, so it doesn\'t come for it' },
				{ do: '( r => { r.boxMark = [ r.pos.x, r.pos.y ]; } )( areas.list[0].monsters.list[0] ), P.yaw += Math.PI, P.forward = 1' },
				{ until: 'areas.current.spec.kind == "dungeon"', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: 'areas.previous === areas.list[0] && P.areaUid == areas.list[1].uid && areas.list[0].monsters.list[0].areaUid == areas.list[0].uid && !play.things.includes( areas.list[0].monsters.list[0].boxFood )', say: 'in the crypt: the town is the area left last, the rat its own; the town\'s food isn\'t among the crypt\'s things' },
				{ run: 5 },
				{ expect: '( r => r.eating && r.eating.thing === r.boxFood && Math.hypot( r.pos.x - r.boxMark[0], r.pos.y - r.boxMark[1] ) > 1 )( areas.list[0].monsters.list[0] )', say: 'meanwhile in town, unseen: the rat went to the food and is eating it' },
				{ do: 'areas.list[0].monsters.list[0].eating.until -= 118' },	// its two minutes of eating (EatTime), shortened for the box
				{ run: 1 },
				{ expect: '( r => !r.eating && !areas.list[0].state.things.includes( r.boxFood ) )( areas.list[0].monsters.list[0] )', say: 'its meal over, it has eaten it up: gone from the town\'s things, not the crypt\'s' },
				{ do: 'monsters.list.forEach( m => { m.body.pos.x = P.pos.x; m.body.pos.y = P.pos.y; m.body.pos.z = P.pos.z; m.angry = { at: null, calm: 1e9 }; } )' },
				{ until: 'monsters.list.some( m => m.strike )', max: 3 },
				{ do: 'play.boxHits = 0, ( n => { play.notice = (t) => { if( /Struck|Bitten/.test( t ) ) ++play.boxHits; n( t ); }; } )( play.notice ), play.toTown()' },
				{ expect: 'areas.previous === areas.list[1] && areas.list[1].monsters.list.every( m => !m.strike )', say: 'back in town: the crypt is the area left last, and every blow at one there ended as one left' },
				{ expect: '( r => Math.hypot( r.pos.x - r.boxMark[0], r.pos.y - r.boxMark[1] ) > 1 && !play.things.includes( r.boxFood ) )( areas.list[0].monsters.list[0] )', say: 'the town as it went on: the rat elsewhere, the food gone' },
				{ run: 5 },
				{ expect: 'play.boxHits == 0 && areas.list[1].monsters.list.every( m => !m.strike && !m.seeing ) && Math.hypot( P.pos.x - play.townSpot.at[0], P.pos.y - play.townSpot.at[1] ) < 0.01', say: 'the crypt\'s monsters, angry where one stood in the crypt, don\'t see, strike or push one in town' },
			],
		},
		// The game's clock and a town's magic sun (Ken, 3 Dec 2026, t37: "Let's start making days and
		// hours exist in game"; js/clock.js, js/sun.js): a box 24 across and 12 high, dark but for the
		// sun over its middle, on a new town's schedule (CouncilSunHours: night 22:00 to 06:00, s2). The
		// clock set to midnight, dawn (06:30), noon and dusk (21:30): the sun's height and the light it
		// adds to the floor under it and in the far corner at each; and to a skeleton standing 4 off
		// and gold lying 3 off (s3: the light each is drawn in, Monsters.lightOf, Play's drawList),
		// none at midnight. A game hour is a minute of play; the day turns over at midnight; the clock
		// goes into the saved game and comes back out; the HUD shows it. Last, its council decides on
		// a longer night (covered at 20:00), and the sun keeps the new hours.
		sun: {
			size: [24,24,12],
			light: 0,
			player: { at: [3,3] },
			sun: [12,12],
			clock: { day: 1, hour: 0 },
			monsters: [ { name: 'skeleton', kind: 'skeleton', at: [12,16], activity: 'stand' } ],
			things: [ { item: 'gold', at: [12,9] } ],
			steps: [
				{ run: 0.5 },
				{ expect: 'clock.day == 1 && clock.hour == 0', say: 'the box set the clock to midnight, day 1' },
				{ expect: 'sun.hours.rise == 6 && sun.hours.up == 7 && sun.hours.lower == 21 && sun.hours.down == 22', say: 'a new town\'s schedule: uncovered 06:00, up 07:00, lowered 21:00, covered 22:00: 8 hours of night' },
				{ expect: 'sun.model == \'town sun\' && sun.scale == 1', say: 'the town sun (80% of the most a sun gives), its light at the top 1' },
				{ expect: 'sun.height == 0 && sun.open == 0 && sun.z == sun.low && sun.strength == 0 && sunOn(12,12) == 0 && sunOn(0,0) == 0', say: 'midnight: the sun on the floor, covered, its light none' },
				{ do: 'play.boxDark = [ monsters.lightOf( skeleton )[0], play.drawList[0].light[0] ]' },
				{ expect: 'sun.towardAt( skeleton.pos.x, skeleton.pos.y, skeleton.pos.z ) == 0 && play.boxDark[0] < 0.3 && play.boxDark[1] < 0.3', say: 'midnight: the skeleton and the gold in the dark, the sun adding nothing' },
				{ do: 'clock.set( 1, 5.5 )' },
				{ run: 0.1 },
				{ expect: 'sun.height == 0 && sun.open == 0 && sun.strength == 0', say: '05:30: still night, the sun down and covered' },
				{ do: 'clock.set( 1, 6.5 )' },
				{ run: 0.1 },
				{ expect: 'Math.abs( sun.height - 0.5 ) < 0.01 && sun.open == 1 && Math.abs( sun.z - ( sun.low + sun.high )/2 ) < 0.1', say: 'dawn, 06:30: uncovered, half way up' },
				{ expect: 'sunOn(12,12) > 0.6 && sunOn(12,12) < 0.7 && sunOn(0,0) > 0.25 && sunOn(0,0) < 0.35', say: 'dawn: its light 0.64 on the floor under it, 0.30 in the far corner' },
				{ do: 'clock.set( 1, 12 )' },
				{ run: 0.1 },
				{ expect: 'sun.height == 1 && sun.z == sun.high && sun.strength == 1', say: 'noon: at the ceiling, its light full' },
				{ expect: 'sunOn(12,12) > 0.9 && sunOn(0,0) > 0.5 && sunOn(0,0) < 0.6', say: 'noon: its light 0.94 on the floor under it, 0.55 in the far corner' },
				{ expect: 'monsters.lightOf( skeleton )[0] - play.boxDark[0] > 0.85 && monsters.lightOf( skeleton )[2] < monsters.lightOf( skeleton )[0] && play.drawList[0].light[0] - play.boxDark[1] > 0.85', say: 'noon: the sun lights the skeleton and the gold too, over 0.85 more than at midnight, warm (less blue)' },
				{ expect: 'play.timeEl.textContent == clock.text() && clock.text() == \'Day 1, 12:00\'', say: 'the HUD shows the time: Day 1, 12:00' },
				{ run: 60 },
				{ expect: 'Math.abs( clock.hours - 12.5 ) < 0.01 && sun.height == 1', say: 'a minute of play is half a game hour (a day in 48 minutes): 12:30, the sun still up' },
				{ do: 'clock.set( 1, 21.5 )' },
				{ run: 0.1 },
				{ expect: 'Math.abs( sun.height - 0.5 ) < 0.01 && sun.open == 1 && sunOn(12,12) > 0.6 && sunOn(12,12) < 0.7', say: 'dusk, 21:30: half way down, still uncovered, its light as at dawn' },
				{ do: 'clock.set( 1, 22.5 )' },
				{ run: 0.1 },
				{ expect: 'sun.height == 0 && sun.open == 0 && sun.strength == 0', say: '22:30: night, the sun down and covered' },
				{ do: 'clock.set( 1, 23.99 )' },
				{ run: 2 },
				{ expect: 'clock.day == 2 && clock.hour == 0 && sun.height == 0 && sun.open == 0 && sunOn(12,12) == 0', say: 'the day turns over at midnight: day 2, the sun down and covered' },
				{ do: 'clock.set( 3, 14.25 )' },
				{ expect: '( s => ( clock.reset(), play.fromSave( s ), clock.day == 3 && clock.hour == 14 && clock.minute == 15 ) )( JSON.parse( JSON.stringify( play.toSave() ) ) )', say: 'the clock goes into the saved game and comes back out: day 3, 14:15' },
				{ do: 'Object.assign( sun.hours, { lower: 19, down: 20 } ), clock.set( 3, 20.5 )' },
				{ run: 0.1 },
				{ expect: 'sun.height == 0 && sun.open == 0 && sunOn(12,12) == 0', say: 'the council decides on 10 hours of night: at 20:30 the sun is down and covered' },
			],
		},
		// The sun as a thing (Ken, 3 Dec 2026: "the 'sun' our town has should be an item. when tapped
		// you can pick it up. when you drop it, it becomes what one currently sees, and rises and falls
		// automatically"; js/play.js, takeSun, hang): at noon the town sun hangs 7 over the floor, 2
		// off; tapped from its hoist's foot, it comes into the hand, the box dark. Put down under a
		// roof 3 high (box x 14 on), it lies dark; taken again and thrown into the open, it hangs where
		// it lands, on the ground, uncovering, hoisted over an hour of game (2 minutes), and at night
		// lowered and covered on its own.
		'sun-take': {
			size: [20,16,10],
			light: 0,
			player: { at: [4,8] },
			sun: [6,8],
			clock: { day: 1, hour: 12 },
			terrain: [ { from: [14,0,3], to: [19,15,9], mat: 'WALL' } ],
			monsters: [],
			steps: [
				{ run: 0.2 },
				{ expect: 'sun.model == \'town sun\' && sun.height == 1 && sun.strength == 1 && sun.z - P.pos.z > 7', say: 'noon: the town sun hoisted, its light full, over 7 above one' },
				{ do: 'play.debugName = () => {}, play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], s = play.sun, d = [ s.x-e[0], s.y-e[1], s.z-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }, play.tap( 0, 0 )' },
				{ run: 0.2 },
				{ expect: 'play.sun === null && play.render.sun === null && play.held && play.held.name == \'town sun\'', say: 'tapped from its hoist\'s foot, 2 off its column: lowered and taken into the hand; no sun lights the box' },
				{ do: 'play.putDown( play.fromHand(), [ P.pos.x + 12, P.pos.y, P.pos.z ] )' },
				{ run: 0.2 },
				{ expect: 'play.sun === null && play.things.some( t => t.name == \'town sun\' && !t.hang )', say: 'put down under the roof 3 high: it lies dark, too low to hoist' },
				{ do: 'play.take( play.things.find( t => t.name == \'town sun\' ), 0 )' },
				{ expect: 'play.held && play.held.name == \'town sun\' && !play.things.length', say: 'taken up again' },
				{ do: 'play.launch( play.fromHand(), [ P.pos.x + 4, P.pos.y + 2, P.pos.z ] )' },
				{ run: 1 },
				{ expect: 'sun && sun.model == \'town sun\' && sun.x == Math.floor( P.pos.x + 4 ) + 0.5 && sun.y == Math.floor( P.pos.y + 2 ) + 0.5 && sun.height < 0.01 && sun.open > 0 && sun.open < 0.2 && !play.things.length', say: 'thrown into the open at noon: it hangs over where it landed, on the ground, its cover coming off' },
				{ run: 125 },
				{ expect: 'sun.height == 1 && sun.z == sun.high && sun.strength == 1 && sunOn(9,10) > 0.9', say: 'an hour of game on (2 minutes): hoisted to the ceiling, its light full, 0.9 and more on the floor under it' },
				{ do: 'clock.set( 1, 22.5 )' },
				{ run: 0.1 },
				{ expect: 'sun.height == 0 && sun.open == 0 && sun.strength == 0 && sun.z == sun.low', say: '22:30: lowered and covered on its own, on the council\'s hours' },
			],
		},
		// Ladders and vines (Ken, 2 Dec 2026: "time to add ladders, and vines, that can be climbed.
		// both are air equivalent blocks that allow player to climb"; js/body.js, onWall): a ledge
		// 4 high from box x 8 on (world x 9; its top one stands on at box z 4, world z 9), a ladder
		// against its face at box 7,4 (world 8,5) and a vine at box 7,10 (world 8,11), 4 high, each
		// on the +x wall; nothing else climbs the ledge. One stands in front of the ladder, by tap
		// and by push. The walk check reaches the ledge's top; a tap on the wall through the ladder
		// takes hold; forward climbs it and steps off onto the ledge. In front of the vine, a tap
		// takes hold, forward climbs, back climbs down onto the floor. Walking along the wall through
		// the ladder's column, looking up, passes through it.
		'ladder-vine': {
			size: [16,16,7],
			terrain: [
				{ from: [8,0,0], to: [15,15,3], mat: 'WALL' },
				{ from: [7,4,0], to: [7,4,3], mat: 'LADDER_RIGHT' },
				{ from: [7,10,0], to: [7,10,3], mat: 'VINE_RIGHT' },
			],
			player: { at: [6,4], face: [8,4] },
			monsters: [],
			steps: [
				{ expect: 'play.world.getBlock( 8, 5, 5 ) === BlockType.LADDER_RIGHT && play.world.getBlock( 8, 11, 8 ) === BlockType.VINE_RIGHT && play.world.getBlock( 8, 5, 5 ).passable', say: 'a ladder and a vine on the ledge\'s face, passable' },
				{ expect: 'play.carving.reach( play.carving.spawn ).seen[ play.carving.grid.index( 9, 5, 9 ) ] == 1', say: 'the walk check reaches the ledge\'s top, 4 up, by the ladder' },
				{ do: 'P.climbByTap = true, P.climbByPush = true, play.debugName = () => {}, play.rayAt = () => [ [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], [ Math.sin(P.yaw)*Math.cos(P.pitch), Math.cos(P.yaw)*Math.cos(P.pitch), Math.sin(P.pitch) ] ], P.pitch = 0.3, play.tap( 0, 0 )' },
				{ expect: 'P.climb && P.climb.x == 1 && Math.floor( P.pos.x ) == 8', say: 'a tap on the wall through the ladder takes hold, the body in the ladder\'s column' },
				{ do: 'P.forward = 1' },
				{ until: '!P.climb && P.onGround', max: 6 },
				{ do: 'P.forward = 0' },
				{ expect: 'up(P) == 4 && P.pos.x > 8.7', say: 'climbed the ladder and stepped off onto the ledge, 4 up' },
				{ do: 'P.pos = new Vector( 7.5, 11.5, 5 ), P.yaw = Math.PI/2, P.pitch = 0.3, P.velocity = new Vector( 0, 0, 0 )' },
				{ run: 0.3 },
				{ do: 'play.tap( 0, 0 )' },
				{ expect: 'P.climb && P.climb.x == 1 && Math.floor( P.pos.x ) == 8', say: 'in front of the vine, a tap takes hold of it' },
				{ do: 'P.forward = 1' },
				{ run: 0.8 },
				{ expect: 'P.climb && up(P) >= 1', say: 'forward climbs it' },
				{ do: 'P.forward = -1' },
				{ until: '!P.climb && P.onGround', max: 4 },
				{ do: 'P.forward = 0' },
				{ expect: 'up(P) == 0 && Math.floor( P.pos.x ) == 8', say: 'back climbs down it onto the floor at its foot' },
				{ do: 'P.pos = new Vector( 8.5, 3.5, 5 ), P.yaw = 0, P.pitch = 0.5, play.climbed = false, P.forward = 1' },
				{ until: '( play.climbed = play.climbed || !!P.climb, P.pos.y > 7 )', max: 3 },
				{ do: 'P.forward = 0' },
				{ expect: '!play.climbed && P.onGround && up(P) == 0', say: 'walking through the ladder\'s column along the wall, looking up, never climbs' },
			],
		},
		// Bone meal spreads what grows (Ken, 2 Dec 2026: "while held in Use mode, touching a block
		// beside an existing mossy or green slimey or vegetative, spreads that block type. notably
		// glowing moss. but only converting the non vegetative to the vegetative of the identical
		// block"; js/play.js, Vegetates, grow). A climbing-stone wall at box y 4 (world y 5), one
		// glowing moss in it at world 9,5,6; one stands at world 9,3. In the dark, so the moss's own
		// light shows. The bone meal beside the moss, tapped through Use mode along a ray, turns to
		// moss, lights round it and spends one; a plain block with no moss by it, the moss itself and
		// the floor don't change; rough stone by glowing moss doesn't either (not its twin); a twin
		// touching only at an edge grows it, one touching only at a corner doesn't (b1); each other
		// pair, its twin beside it on any face, grows; the last bone meal spent, the hand is empty.
		'bone-meal': {
			light: 0,
			terrain: [
				{ from: [4,4,0], to: [12,4,2], mat: 'CLIMB' },
				{ from: [8,4,1], mat: 'CLIMB_GLOW' },
			],
			player: { at: [8,2], holding: 'bone meal' },
			monsters: [],
			steps: [
				{ expect: 'play.world.getBlock( 9, 5, 6 ) === BlockType.CLIMBING_MOSS && play.world.getBlock( 8, 5, 6 ) === BlockType.CLIMBING_STONE', say: 'a climbing-stone wall, glowing moss in it' },
				{ do: 'play.useHeld( null )' },
				{ expect: 'play.useMode', say: 'bone meal has a use: tapped in the pack, Use mode' },
				{ do: 'play.held.count = 5, play.lit = play.world.light.level[1][ play.world.light.index( 6, 4, 6 ) ]' },
				{ expect: '!play.world.light.sources.some( s => s.x == 8 && s.y == 5 && s.z == 6 )', say: 'the plain block gives no light' },
				{ do: 'play.use( [ 9.5, 3.5, 6.5 ], [ -1/Math.sqrt(5), 2/Math.sqrt(5), 0 ], 0, 0 )' },
				{ expect: 'play.world.getBlock( 8, 5, 6 ) === BlockType.CLIMBING_MOSS && play.held.count == 4', say: 'used on the block beside the moss, it turns to moss and one bone meal is spent' },
				{ expect: 'play.world.light.sources.some( s => s.x == 8 && s.y == 5 && s.z == 6 ) && play.world.light.level[1][ play.world.light.index( 6, 4, 6 ) ] > play.lit', say: 'the new moss is a light, and lights round it' },
				{ do: 'play.grow( { x: 5, y: 5, z: 6, block: play.world.getBlock( 5, 5, 6 ) }, 0, 0 )' },
				{ expect: 'play.world.getBlock( 5, 5, 6 ) === BlockType.CLIMBING_STONE && play.held.count == 4 && /No glowing moss beside it/.test( play.noticeEl.textContent )', say: 'with no moss beside it, nothing grows, and none is spent' },
				{ do: 'play.grow( { x: 9, y: 5, z: 6, block: play.world.getBlock( 9, 5, 6 ) }, 0, 0 )' },
				{ expect: 'play.world.getBlock( 9, 5, 6 ) === BlockType.CLIMBING_MOSS && play.held.count == 4 && /overgrown already/.test( play.noticeEl.textContent )', say: 'the moss itself is overgrown already' },
				{ do: 'play.grow( { x: 9, y: 3, z: 4, block: play.world.getBlock( 9, 3, 4 ) }, 0, 0 )' },
				{ expect: 'play.held.count == 4 && /Nothing grows on this/.test( play.noticeEl.textContent )', say: 'nothing grows on the floor' },
				{ do: 'play.world.setBlock( 13, 9, 6, BlockType.ROUGH_STONE ), play.world.setBlock( 14, 9, 6, BlockType.CLIMBING_MOSS ), play.grow( { x: 13, y: 9, z: 6, block: play.world.getBlock( 13, 9, 6 ) }, 0, 0 )' },
				{ expect: 'play.world.getBlock( 13, 9, 6 ) === BlockType.ROUGH_STONE && play.held.count == 4', say: 'rough stone by glowing moss stays: only its own twin spreads to it' },
				{ do: 'play.world.setBlock( 14, 9, 6, BlockType.MOSSY_ROCK ), play.grow( { x: 13, y: 9, z: 6, block: play.world.getBlock( 13, 9, 6 ) }, 0, 0 )' },
				{ expect: 'play.world.getBlock( 13, 9, 6 ) === BlockType.MOSSY_ROCK && play.held.count == 3', say: 'rough stone by mossy rock grows moss' },
				{ do: 'play.held.count = 4, play.world.setBlock( 6, 11, 6, BlockType.STONE_BRICKS ), play.world.setBlock( 7, 11, 7, BlockType.MOSSY_STONE_BRICKS ), play.grow( { x: 6, y: 11, z: 6, block: play.world.getBlock( 6, 11, 6 ) }, 0, 0 )' },
				{ expect: 'play.world.getBlock( 6, 11, 6 ) === BlockType.MOSSY_STONE_BRICKS && play.held.count == 3', say: 'stone bricks touching mossy stone bricks only at an edge grow moss (Ken, b1: face or edge)' },
				{ do: 'play.world.setBlock( 6, 8, 6, BlockType.STONE_BRICKS ), play.world.setBlock( 7, 9, 7, BlockType.MOSSY_STONE_BRICKS ), play.grow( { x: 6, y: 8, z: 6, block: play.world.getBlock( 6, 8, 6 ) }, 0, 0 )' },
				{ expect: 'play.world.getBlock( 6, 8, 6 ) === BlockType.STONE_BRICKS && play.held.count == 3 && /No moss beside it/.test( play.noticeEl.textContent )', say: 'touching only at a corner, they don\'t' },
				{ do: 'play.world.setBlock( 13, 11, 6, BlockType.STONE_BRICKS ), play.world.setBlock( 13, 11, 7, BlockType.MOSSY_STONE_BRICKS ), play.grow( { x: 13, y: 11, z: 6, block: play.world.getBlock( 13, 11, 6 ) }, 0, 0 )' },
				{ expect: 'play.world.getBlock( 13, 11, 6 ) === BlockType.MOSSY_STONE_BRICKS && play.held.count == 2', say: 'stone bricks under mossy stone bricks grow moss' },
				{ do: 'play.world.setBlock( 13, 13, 6, BlockType.GRIMY_BRICKS ), play.world.setBlock( 13, 14, 6, BlockType.SLIMY_BRICKS ), play.grow( { x: 13, y: 13, z: 6, block: play.world.getBlock( 13, 13, 6 ) }, 0, 0 )' },
				{ expect: 'play.world.getBlock( 13, 13, 6 ) === BlockType.SLIMY_BRICKS && play.held.count == 1', say: 'grimy bricks by slimy bricks grow slime' },
				{ do: 'play.world.setBlock( 4, 9, 6, BlockType.CISTERN_STONE ), play.world.setBlock( 4, 9, 5, BlockType.ALGAE_STONE ), play.grow( { x: 4, y: 9, z: 6, block: play.world.getBlock( 4, 9, 6 ) }, 0, 0 )' },
				{ expect: 'play.world.getBlock( 4, 9, 6 ) === BlockType.ALGAE_STONE', say: 'cistern stone over algae stone grows algae' },
				{ expect: 'play.held === null && !play.useMode', say: 'the last bone meal spent, the hand is empty and Use mode off' },
			],
		},
		// Drawing on the floor with bone meal (Ken, 2 Dec 2026: "drawing is meant to be fine work. you
		// can draw any arbitrary shape leaving yourself arrows, notes, anything"; js/floorPaint.js).
		// The pen's press, drags and release are called along rays from the eye, as js/touchControls.js
		// calls them along the finger's (Node has no view). One stands at world 9.5,3.5, the eye at
		// 6.6; the floor's blocks are at world z 4, their tops at 5. Each floor block drawn on gets a
		// mask, and only those; a line across a block's edge paints both; one bone meal is spent for
		// each 3 m of line, the rest carrying on; out of reach the pen lifts; out of bone meal the
		// line stops, with a notice; a floor dug away or covered loses its dust.
		// Walls too (Ken, 3 Dec 2026: "you can draw on walls as well. it just so happens that tapping
		// for moss also works, but those are taps on certain blocks only. otherwise tapping makes a
		// dot on the wall"): the box's north wall, blocks at world y 0, its face at y 1. A line along
		// it paints both wall blocks it crosses; a line from the floor onto it goes over the edge,
		// painting the floor's top and the wall's face and not the wall block under the floor's level;
		// a tap on the wall, or the floor, leaves a dot 12 cm across for a twentieth of a bone meal; a
		// tap on rough stone with no mossy rock by it leaves a dot, and with one by it grows moss.
		// A wall dug away loses its dust. Masks are keyed by the block and its face (paint.key).
		// The masks are 16x16 (Ken, w1: "16x16 is enough"), the line still about 8 cm wide (w4), and
		// what shows (paint.at: the field filtered, as the shader draws it, without the grain) is
		// the same either side of a block's edge, for a line crossing it at a slant. In Use mode with
		// bone meal, every touch is the pen's, off a floor too, so none moves or looks (w3); out of
		// Use mode, or out of bone meal, none is.
		'floor-draw': {
			player: { at: [8,2], holding: 'bone meal' },
			monsters: [],
			steps: [
				{ do: 'play.held.count = 5, play.setUse( true ), play.aim = (x,y,z=5) => { let o = [ 9.5, 3.5, 6.6 ], d = [ x-o[0], y-o[1], z-o[2] ], l = Math.hypot( ...d ); return [ o, d.map( v => v/l ) ]; }, play.ix = (x,y) => play.paint.key( x, y, 4, 4 ), play.wall = (x,z) => play.paint.key( x, 0, z, 2 )' },
				{ expect: 'play.paint.pressRay( ...play.aim( 9.5, 5.5 ) )', say: 'pressed on the floor in Use mode with bone meal, the touch is the pen\'s' },
				{ expect: 'play.paint.masks.size == 0 && play.held.count == 5', say: 'a press alone draws nothing (it may be a tap)' },
				{ do: 'play.paint.dragRay( ...play.aim( 10.5, 5.5 ) )' },
				{ expect: 'play.paint.masks.has( play.ix( 9, 5 ) ) && play.paint.masks.has( play.ix( 10, 5 ) ) && play.paint.masks.size == 2', say: 'a line across the edge of two blocks paints both, and only them' },
				{ expect: 'play.paint.masks.get( play.ix( 9, 5 ) ).mask.length == 18*18', say: 'a mask is 16x16, with a border of one texel round it' },
				{ expect: '[ 9.6, 9.75, 9.97, 10.0, 10.03, 10.45 ].every( x => play.paint.at( x, 5.5, 4 ) > 0.9 )', say: 'the dust lies thick all along the line, over the edge too' },
				{ expect: 'play.paint.at( 9.75, 5.535, 4 ) > 0.5 && play.paint.at( 9.75, 5.545, 4 ) < 0.5 && play.paint.at( 9.75, 5.455, 4 ) < 0.5 && play.paint.at( 9.75, 5.465, 4 ) > 0.5', say: 'the line is 8 cm wide, to its rim\'s middle' },
				{ expect: 'play.paint.at( 9.5, 5.553, 4 ) == 0 && play.paint.at( 9.5, 5.62, 4 ) == 0 && play.paint.at( 10.6, 5.5, 4 ) == 0', say: 'and nowhere a few cm off it: a fine line, its rim soft over 2.4 cm' },
				{ expect: 'play.held.count == 4', say: '1 m drawn: one bone meal spent' },
				{ do: 'play.paint.dragRay( ...play.aim( 10.5, 6.5 ) ), play.paint.dragRay( ...play.aim( 8.5, 6.5 ) )' },
				{ expect: 'play.paint.masks.size == 5 && [ [10,6], [9,6], [8,6] ].every( ([x,y]) => play.paint.masks.has( play.ix( x, y ) ) )', say: 'the line goes on from block to block' },
				{ expect: 'play.held.count == 3', say: '4 m drawn: two spent' },
				{ do: 'play.paint.dragRay( ...play.aim( 9.5, 9.5 ) )' },
				{ expect: '!play.paint.last.on && play.paint.masks.size == 5', say: 'out of reach, the pen lifts' },
				{ do: 'play.paint.dragRay( ...play.aim( 9.5, 6.8 ) ), play.paint.dragRay( ...play.aim( 9.5, 7.0 ) )' },
				{ expect: 'play.paint.at( 9.5, 6.9, 4 ) > 0.9 && play.paint.at( 9.0, 6.65, 4 ) == 0', say: 'back on the floor, it draws on from there, not joined to where it lifted' },
				{ do: 'play.paint.release()' },
				{ do: 'play.line = (a,b) => { play.paint.pressRay( ...play.aim( ...a ) ), play.paint.dragRay( ...play.aim( ...b ) ), play.paint.release(); }, play.edge = (x,y0,y1) => { let seam = 0, most = 0; for( let y=y0 ; y<=y1 ; y+=0.002 ) { seam = Math.max( seam, Math.abs( play.paint.at( x-1e-7, y, 4 ) - play.paint.at( x, y, 4 ) ) ); most = Math.max( most, play.paint.at( x, y, 4 ) ); } return most > 0.9 && seam < 0.02; }' },
				{ do: 'play.line( [ 8.7, 4.3 ], [ 9.3, 4.75 ] )' },
				{ expect: 'play.edge( 9, 4.4, 4.65 )', say: 'a line crossing a block\'s edge at a slant shows the same either side of it: no seam' },
				{ do: 'play.line( [ 8.06, 4.55 ], [ 8.06, 4.75 ] )' },
				{ expect: '!play.paint.masks.has( play.ix( 7, 4 ) ) && play.paint.masks.size == 8', say: 'a line 6 cm from a block\'s edge: its dust doesn\'t reach the next block, which gets no mask' },
				{ do: 'play.line( [ 7.985, 4.6 ], [ 7.985, 4.7 ] )' },
				{ expect: 'play.paint.masks.has( play.ix( 7, 4 ) ) && play.edge( 8, 4.5, 4.8 )', say: 'a line beside it, over the edge: the new mask takes the first line\'s field where they overlap, and the edge shows the same either side' },
				{ do: 'delete play.line, delete play.edge' },
				{ expect: 'play.paint.pressRay( ...play.aim( 9.5, 9.5 ) ) && ( play.paint.dragRay( ...play.aim( 9.6, 9.6 ) ), play.paint.masks.size == 9 )', say: 'a touch off the floor, out of reach, is still the pen\'s (no moving or looking), and draws nothing' },
				{ do: 'play.paint.dragRay( ...play.aim( 8.2, 6.2 ) ), play.paint.dragRay( ...play.aim( 8.2, 6.5 ) ), play.paint.release()' },
				{ expect: 'play.paint.at( 8.2, 6.35, 4 ) > 0.9', say: 'brought onto a floor in reach, it draws from there' },
				{ do: 'play.setUse( false )' },
				{ expect: '!play.paint.pressRay( ...play.aim( 9.5, 5.5 ) )', say: 'out of Use mode, a touch isn\'t the pen\'s: it moves, looks or taps' },
				{ do: 'play.setUse( true )' },
				{ do: 'play.was = play.paint.dust, play.use( ...play.aim( 10.5, 4.5 ), 0, 0 )' },
				{ expect: 'play.paint.masks.size == 10 && play.paint.masks.has( play.ix( 10, 4 ) ) && play.paint.at( 10.5, 4.5, 4 ) > 0.9 && play.paint.at( 10.5, 4.58, 4 ) == 0 && play.paint.at( 10.58, 4.5, 4 ) == 0', say: 'a tap on the floor, where nothing grows, leaves one dot, 12 cm across' },
				{ expect: 'play.held.count == 3 && Math.abs( play.was - play.paint.dust - 0.15 ) < 1e-9', say: 'a dot costs a twentieth of a bone meal (0.15 m of line\'s dust)' },
				// Walls (Ken, 3 Dec 2026): the north wall's face, at world y 1.
				{ do: 'play.held.count = 5, play.paint.dust = 0, play.paint.pressRay( ...play.aim( 9.2, 1, 6.2 ) ), play.paint.dragRay( ...play.aim( 10.2, 1, 6.2 ) ), play.paint.release()' },
				{ expect: 'play.paint.masks.has( play.wall( 9, 6 ) ) && play.paint.masks.has( play.wall( 10, 6 ) ) && play.paint.masks.size == 12', say: 'a line along a wall paints the faces of both wall blocks it crosses, and only them' },
				{ expect: '[ 9.3, 9.6, 9.98, 10.0, 10.02, 10.1 ].every( x => play.paint.dustAt( 2, x, 1, 6.2 ) > 0.9 ) && play.paint.dustAt( 2, 9.6, 1, 6.26 ) == 0 && play.paint.dustAt( 2, 9.6, 1, 6.14 ) == 0', say: 'on the wall, the dust lies thick along the line, over the blocks\' edge, and 8 cm wide' },
				{ expect: 'play.held.count == 4', say: '1 m on the wall: one bone meal spent' },
				{ do: 'play.paint.pressRay( ...play.aim( 8.5, 1.3 ) ), play.paint.dragRay( ...play.aim( 8.5, 1, 5.3 ) ), play.paint.release()' },
				{ expect: 'play.paint.masks.has( play.ix( 8, 1 ) ) && play.paint.masks.has( play.wall( 8, 5 ) ) && !play.paint.masks.has( play.wall( 8, 4 ) ) && play.paint.masks.size == 14', say: 'a line from the floor onto the wall paints the floor\'s top and the wall\'s face, and not the wall block under the floor\'s level' },
				{ expect: '[ 1.25, 1.1, 1.03, 1.0001 ].every( y => play.paint.at( 8.5, y, 4 ) > 0.9 ) && [ 5.0001, 5.03, 5.1, 5.25 ].every( z => play.paint.dustAt( 2, 8.5, 1, z ) > 0.9 )', say: 'it goes over the edge where floor meets wall, unbroken' },
				{ do: 'play.was = play.paint.dust, play.use( ...play.aim( 11.5, 1, 6.5 ), 0, 0 )' },
				{ expect: 'play.paint.masks.has( play.wall( 11, 6 ) ) && play.paint.dustAt( 2, 11.5, 1, 6.5 ) > 0.9 && play.paint.dustAt( 2, 11.5, 1, 6.58 ) == 0 && play.paint.dustAt( 2, 11.42, 1, 6.5 ) == 0', say: 'a tap on the wall leaves a dot there' },
				{ expect: 'play.held.count == 4 && Math.abs( play.was - play.paint.dust - 0.15 ) < 1e-9', say: 'paid from the dust in hand' },
				{ do: 'play.world.setBlock( 11, 2, 5, BlockType.ROUGH_STONE ), play.use( ...play.aim( 11, 2.5, 5.5 ), 0, 0 )' },
				{ expect: 'play.world.getBlock( 11, 2, 5 ) === BlockType.ROUGH_STONE && play.paint.masks.has( play.paint.key( 11, 2, 5, 1 ) ) && play.held.count == 4', say: 'a tap on rough stone with no mossy rock by it: a dot, no moss' },
				{ do: 'play.world.setBlock( 11, 2, 6, BlockType.MOSSY_ROCK ), play.was = play.paint.masks.size, play.use( ...play.aim( 11, 2.7, 5.5 ), 0, 0 )' },
				{ expect: 'play.world.getBlock( 11, 2, 5 ) === BlockType.MOSSY_ROCK && play.held.count == 3 && play.paint.masks.size == play.was && play.paint.dustAt( 1, 11, 2.7, 5.5 ) == 0', say: 'with mossy rock over it, a tap grows moss, one bone meal spent, and leaves no dot' },
				{ do: 'play.held.count = 1, play.paint.dust = 0' },
				{ expect: 'play.paint.pressRay( ...play.aim( 7.5, 4.5 ) )', say: 'with one bone meal left, a press' },
				{ do: 'play.paint.dragRay( ...play.aim( 11.5, 4.5 ) ), play.paint.dragRay( ...play.aim( 11.5, 5 ) )' },
				{ expect: 'play.held === null && !play.useMode && /Out of bone meal/.test( play.noticeEl.textContent )', say: 'the last bone meal spent, the hand is empty, and the line stops with a notice' },
				{ expect: 'play.paint.at( 10.4, 4.5, 4 ) > 0.9 && play.paint.at( 10.6, 4.5, 4 ) == 0 && play.paint.at( 11.5, 4.9, 4 ) == 0', say: 'it drew 3 m of line, to x 10.5, and no further' },
				{ expect: '!play.paint.pressRay( ...play.aim( 9.5, 5.5 ) )', say: 'with no bone meal, a touch isn\'t the pen\'s: moving and looking are back' },
				{ do: 'play.paint.release(), play.world.setBlock( 9, 5, 4, BlockType.AIR ), play.world.setBlock( 10, 6, 5, BlockType.ROUGH_STONE )' },
				{ expect: '!play.paint.masks.has( play.ix( 9, 5 ) ) && !play.paint.masks.has( play.ix( 10, 6 ) ) && play.paint.masks.has( play.ix( 10, 5 ) )', say: 'a floor dug away, or covered, loses its dust; the rest stays' },
				{ do: 'play.world.setBlock( 9, 0, 6, BlockType.AIR )' },
				{ expect: '!play.paint.masks.has( play.wall( 9, 6 ) ) && play.paint.masks.has( play.wall( 10, 6 ) )', say: 'a wall block dug away loses its dust; its neighbour keeps its' },
				{ do: 'delete play.aim, delete play.ix, delete play.wall, delete play.was' },
			],
		},
		// An arrow drawn on the floor with bone meal, through the touch controls as a finger would
		// (js/touchControls.js: touches on the canvas at where world points show), then shot: the
		// dust must show pale on the floor. A touch that doesn't move is a tap, which grows moss
		// where it can, and on the floor leaves one dot (Ken, 3 Dec 2026). One stands at world
		// 9.5,2.5, looking down the box; the floor's tops are at world z 5. Then a drag on each half
		// of the screen, high up where no floor or wall is in reach: in Use mode with bone meal it neither moves nor looks, nor
		// draws (Ken, 2 Dec 2026, w3: "if you put bone meal in Use mode, you can draw, and must leave
		// use mode to look and move"); out of Use mode (as a tap on the hand leaves it), it does both.
		'floor-arrow': {
			player: { at: [8,1], face: [8,7], pitch: -40, holding: 'bone meal' },
			monsters: [],
			steps: [
				{ do: 'play.held.count = 20, play.setUse( true )' },
				{ shot: 'before' },
				{ do: 'play.touch = (type,p) => { let s = play.toScreen( [ p[0], p[1], 5 ] ), e = new Event( type, { cancelable: true } ); e.changedTouches = [ { identifier: 9, clientX: s.x, clientY: s.y } ]; document.getElementById( "renderSurface" ).dispatchEvent( e ); }, play.stroke = (pts) => { play.touch( "touchstart", pts[0] ); for( let k=1 ; k<pts.length ; ++k ) for( let f=0.1 ; f<=1.0001 ; f+=0.1 ) play.touch( "touchmove", [ pts[k-1][0]+(pts[k][0]-pts[k-1][0])*f, pts[k-1][1]+(pts[k][1]-pts[k-1][1])*f ] ); play.touch( "touchend", pts[pts.length-1] ); }' },
				{ do: 'play.touch( "touchstart", [ 8.5, 4.5 ] ), play.touch( "touchend", [ 8.5, 4.5 ] )' },
				{ expect: 'play.paint.masks.size == 1 && play.paint.at( 8.5, 4.5, 4 ) > 0.9 && play.held.count == 19', say: 'a tap on the floor, where nothing grows, leaves one dot (a bone meal paid for 20 of them)' },
				{ do: 'play.stroke( [ [9.5,3.3], [9.5,5.8] ] ), play.stroke( [ [9.5,5.8], [8.85,5.15] ] ), play.stroke( [ [9.5,5.8], [10.15,5.15] ] )' },
				{ expect: '[ [9,3], [9,4], [9,5], [8,5], [10,5] ].every( ([x,y]) => play.paint.masks.has( play.paint.key( x, y, 4, 4 ) ) ) && play.paint.masks.size == 6', say: 'the arrow\'s shaft and head paint the five blocks they cross, and only them (the dot\'s block besides)' },
				{ expect: 'play.held.count == 18', say: 'about 4.3 m of line: one more bone meal spent' },
				{ shot: 'arrow' },
				{ do: 'play.finger = (type,id,x,y) => { let e = new Event( type, { cancelable: true } ); e.changedTouches = [ { identifier: id, clientX: x, clientY: y } ]; document.getElementById( "renderSurface" ).dispatchEvent( e ); }, play.fx = [ innerWidth*0.25, innerWidth*0.75 ], play.fy = innerHeight*0.2, play.was = [ P.yaw, P.pitch ], play.drags = () => { play.finger( "touchstart", 1, play.fx[0], play.fy ), play.finger( "touchstart", 2, play.fx[1], play.fy ), play.finger( "touchmove", 1, play.fx[0], play.fy-60 ), play.finger( "touchmove", 2, play.fx[1]+80, play.fy-40 ); }, play.lift = () => { play.finger( "touchend", 1, play.fx[0], play.fy-60 ), play.finger( "touchend", 2, play.fx[1]+80, play.fy-40 ); }' },
				{ expect: '!play.paint.faceHit( ...play.rayAt( play.fx[0], play.fy ) ) && !play.paint.faceHit( ...play.rayAt( play.fx[1], play.fy ) )', say: 'high on the screen, on either half, no floor or wall is in reach' },
				{ do: 'play.drags()' },
				{ expect: 'P.forward == 0 && P.sideways == 0 && P.yaw == play.was[0] && P.pitch == play.was[1] && play.paint.masks.size == 6 && play.held.count == 18', say: 'in Use mode with bone meal, a drag on either half neither moves nor looks, and out of reach draws nothing' },
				{ do: 'play.lift(), play.setUse( false ), play.drags()' },
				{ expect: 'P.forward > 0 && P.yaw != play.was[0] && P.pitch != play.was[1]', say: 'out of Use mode, the same drags move and look' },
				{ do: 'play.lift(), delete play.touch, delete play.stroke, delete play.finger, delete play.fx, delete play.fy, delete play.was, delete play.drags, delete play.lift' },
			],
		},
		// A tap on one's own block steps one to its edge the way one faces, snapped to 8 ways, the
		// footprint (0.3 each side) flush with the edge (Ken, 2 Dec 2026: "if I look down, and tap my
		// own block, I am moved to the very edge of it, with 8 main directions depending on my
		// facing"). From the block's middle each time, looking straight down: north (0°), east (90°),
		// a corner (45°), 30° (nearer the corner than north: the corner), 200° (south: across stays
		// mid-block), 225° and 270°. A step, not a leap. Then from the east edge facing west, it crosses
		// the whole block to the west edge. On the page (--page), the footprint's draw (FootDraw) runs
		// once without a GL error.
		footstep: {
			player: { at: [8,8], face: 0, pitch: -90 },
			monsters: [],
			steps: [
				{ run: 0.3 },
				{ do: 'play.rayAt = () => [ [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], [ 0, 0, -1 ] ], play.fly = (sprite,from,to,k,done) => done(), play.debugName = () => {}, play.bx = Math.floor( P.pos.x ), play.by = Math.floor( P.pos.y ), play.go = (deg,mid=true) => { if( mid ) { P.pos.x = play.bx + 0.5; P.pos.y = play.by + 0.5; } P.yaw = deg*Math.PI/180; play.tap( 0, 0 ); }, play.at = (x,y) => Math.abs( P.pos.x - play.bx - x ) < 0.002 && Math.abs( P.pos.y - play.by - y ) < 0.002 && P.onGround && Math.floor( P.pos.x ) == play.bx && Math.floor( P.pos.y ) == play.by' },
				{ expect: 'P.onGround', say: 'standing on the floor, mid-block' },
				{ do: 'play.go( 0 )' },
				{ expect: 'P.slide && !P.leap', say: 'the tap starts a step, not a leap' },
				{ until: '!P.slide', max: 1 },
				{ expect: 'play.at( 0.5, 0.7 ) && P.velocity.z == 0', say: 'north (0°): flush with the north edge, on the ground all along' },
				{ do: 'play.go( 90 )' }, { until: '!P.slide', max: 1 },
				{ expect: 'play.at( 0.7, 0.5 )', say: 'east (90°): flush with the east edge' },
				{ do: 'play.go( 45 )' }, { until: '!P.slide', max: 1 },
				{ expect: 'play.at( 0.7, 0.7 )', say: 'north-east (45°): in the corner' },
				{ do: 'play.go( 30 )' }, { until: '!P.slide', max: 1 },
				{ expect: 'play.at( 0.7, 0.7 )', say: '30°, nearer the corner than north: the corner' },
				{ do: 'play.go( 200 )' }, { until: '!P.slide', max: 1 },
				{ expect: 'play.at( 0.5, 0.3 )', say: 'south (200°): flush with the south edge, mid-block across' },
				{ do: 'play.go( 225 )' }, { until: '!P.slide', max: 1 },
				{ expect: 'play.at( 0.3, 0.3 )', say: 'south-west (225°): in the corner' },
				{ do: 'play.go( 90 )' }, { until: '!P.slide', max: 1 },
				{ do: 'play.go( 270, false )' }, { until: '!P.slide', max: 1 },
				{ expect: 'play.at( 0.3, 0.5 )', say: 'from the east edge, west (270°): across the block, flush with the west edge' },
				{ expect: '!play.render.gl || ( play.render.drawThings( play.render ), play.footDrawer && play.render.gl.getError() == 0 )', say: 'on the page, the footprint draws without a GL error' },
				{ do: 'delete play.rayAt, delete play.fly, delete play.debugName, delete play.bx, delete play.by, delete play.go, delete play.at' },
			],
		},
		// The fire gout (js/traps.js; Ken, 2 Dec 2026: "step on the block, it descends an eighth with a
		// 'Click!' and shoots up flame at whomever forever, or for up to two seconds after the weight
		// departs the block. small creatures do not trigger it"). The player walks on, is burned and
		// thrown back the way they came, a standing leap (Ken, 2 Dec 2026: "make the player
		// automatically jump backwards away from the flame in the direction they came from"); the
		// flame lingers and goes out; then a giant rat stands on it, too small; then a ghoul, which
		// fires it and stands in it burning ("mindless creatures like undead do not know to flee
		// fire and just burn"). The flame is drawn (js/flame.js); its light is GOUT_LIGHT.
		'fire-gout': {
			player: { at: [8,2], face: [8,8] },
			monsters: [
				{ name: 'rat', kind: 'giant rat', at: [3,12], activity: 'stand' },
				{ name: 'ghoul', kind: 'ghoul', at: [13,12], activity: 'stand' },
			],
			things: [ { trap: 'fire gout', at: [8,8] } ],
			watch: [ 'traps.list[0].pressed', 'traps.list[0].flaming', 'P.burns', 'traps.recoils', 'ghoul.body.burns' ],
			steps: [
				{ run: 0.5 },
				{ expect: '!traps.list[0].pressed && !traps.list[0].flaming && play.world.getBlock( traps.list[0].x, traps.list[0].y, traps.list[0].z ) === BlockType.PLATE', say: 'the plate is up, flush, and nothing burns' },
				{ do: 'P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 0.4, P.forward = 1' },	// just short of it, walking on
				{ until: 'traps.list[0].pressed', max: 1 },
				{ do: 'P.forward = 0' },
				{ expect: 'traps.list[0].clicks == 1 && play.world.getBlock( traps.list[0].x, traps.list[0].y, traps.list[0].z ) === BlockType.PLATE_DOWN', say: 'stepped on: Click!, the plate down an eighth' },
				{ expect: 'traps.list[0].flaming && play.world.getBlock( traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ) === BlockType.GOUT_LIGHT', say: 'the flame shoots up, its light over the nozzle' },
				{ expect: 'P.burns == 1 && traps.recoils == 1 && P.leap && P.leap.vy < 0', say: 'burned, the player is thrown back the way they came' },
				{ expect: 'traps.dips == 1 && traps.dipAt == traps.list[0].litAt && traps.eyeDip < 0.01', say: 'the plate clicked under the player: the view starts to dip' },
				{ until: 'traps.eyeDip > 0.12', max: 0.15 },
				{ expect: 'Math.abs( performance.now()/1000 - traps.dipAt - 0.08 ) < 0.03 && traps.eyeDip <= 0.125', say: 'dipped an eighth of a block in about 0.08 s' },
				{ until: 'traps.eyeDip == 0', max: 0.5 },
				{ expect: 'Math.abs( performance.now()/1000 - traps.dipAt - 0.33 ) < 0.03', say: 'eased back over about 0.25 s: the view is at the eye again' },
				{ until: '!P.leap && P.onGround', max: 1.5 },
				{ expect: 'Math.abs( Math.hypot( P.pos.x - traps.recoilFromX, P.pos.y - traps.recoilFromY ) - 1.4 ) < 0.25 && P.pos.y < traps.list[0].y - 1 && Math.abs( P.pos.x - traps.list[0].x - 0.5 ) < 0.05', say: 'landed about 1.4 blocks back, off the plate, on the side they came from' },
				{ expect: '!traps.list[0].pressed && traps.list[0].flaming && P.burns == 1', say: 'off it: the plate is up, the flame burns on, no second burn' },
				{ shot: 'flame' },	// from where they landed: the flame over the plate's nozzle
				{ run: 1 },
				{ expect: 'traps.list[0].flaming && performance.now()/1000 - traps.list[0].leftAt > 1.5', say: 'still burning 1.5 s after the weight left' },
				{ until: '!traps.list[0].flaming', max: 1 },
				{ expect: 'Math.abs( performance.now()/1000 - traps.list[0].leftAt - 2 ) < 0.1 && play.world.getBlock( traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ) === BlockType.AIR', say: 'out 2 s after, its light gone' },
				{ do: 'P.pos.y = traps.list[0].y - 6.5' },	// back, so the rat doesn't flee
				{ do: 'rat.pos.x = traps.list[0].x + 0.5, rat.pos.y = traps.list[0].y + 0.5, rat.home = [ traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ]' },
				{ run: 0.1 },
				{ expect: 'traps.on( traps.list[0], rat.body )', say: 'the rat stands on the plate (it ambles off soon after)' },
				{ expect: '!traps.list[0].pressed && !traps.list[0].flaming && traps.list[0].clicks == 1', say: 'the rat is too small: nothing' },
				{ do: 'rat.pos.x -= 4, rat.home = [ rat.home[0]-4, rat.home[1], rat.home[2] ]' },
				{ do: 'ghoul.pos.x = traps.list[0].x + 0.5, ghoul.pos.y = traps.list[0].y + 0.5, ghoul.home = [ traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ]' },
				{ run: 0.3 },
				{ expect: 'traps.on( traps.list[0], ghoul.body ) && traps.list[0].pressed && traps.list[0].clicks == 2 && traps.list[0].flaming', say: 'the ghoul, tall, fires it: Click!, the flame' },
				{ run: 1.5 },
				{ expect: 'ghoul.body.burns >= 2 && traps.inFlame( traps.list[0], ghoul.body ) && traps.list[0].flaming && traps.recoils == 1', say: 'the ghoul stays in the flame and burns, once a second; it is not thrown back' },
				{ shot: 'ghoul' },
				{ expect: 'traps.dips == 1', say: 'the ghoul\'s Click doesn\'t dip the player\'s view' },
				// The rat has a mind (Ken, 2 Dec 2026: "creatures with minds prioritize the flame and run from it").
				{ do: 'rat.pos.x = traps.list[0].x + 0.9, rat.pos.y = traps.list[0].y + 0.5, rat.home = [ traps.list[0].x - 4, traps.list[0].y, traps.list[0].z+1 ]' },
				{ run: 0.25 },
				{ expect: 'rat.fire && rat.want.doing == \'Fleeing the flame\' && rat.body.burns <= 1', say: 'the rat, at the flame\'s edge, flees it first' },
				{ until: '!rat.fire', max: 3 },
				{ expect: 'Math.hypot( rat.pos.x - traps.list[0].x - 0.5, rat.pos.y - traps.list[0].y - 0.5 ) >= 2.5 && !traps.inFlame( traps.list[0], rat.body ) && rat.body.burns <= 1', say: 'clear: 2.5 blocks from the nozzle, out of the column, burned once at most' },
				{ do: 'rat.pos.x = traps.list[0].x - 2.5, rat.pos.y = traps.list[0].y + 0.5, rat.home = [ traps.list[0].x + 3, traps.list[0].y, traps.list[0].z+1 ], play.food = 0' },	// home past the flame; no food to draw it to the player instead
				{ until: 'traps.inFlame( traps.list[0], rat.body ) || Math.hypot( rat.pos.x - traps.list[0].x - 3.5, rat.pos.y - traps.list[0].y - 0.5 ) < 0.7', max: 8 },	// stops the moment it's in the flame, if ever
				{ expect: '!traps.inFlame( traps.list[0], rat.body ) && Math.hypot( rat.pos.x - traps.list[0].x - 3.5, rat.pos.y - traps.list[0].y - 0.5 ) < 0.7 && !rat.fire && traps.list[0].flaming', say: 'home past the burning flame: the rat\'s route went round it, never into it, and never took fright' },
				{ expect: 'ghoul.body.burns >= 4 && traps.inFlame( traps.list[0], ghoul.body )', say: 'the ghoul, mindless, still stands in it and burns' },
				{ expect: 'play.noticeEl.textContent == \'Burned!\'', say: 'its burns tell no one (Ken: "anyone can look over and see the x being burned"): the last notice is still the player\'s' },
			],
		},
		// A patch of gout plates, 3 by 3 (Ken, 2 Dec 2026, t13: "no, just the triggered one flames"):
		// the player steps onto the patch's near middle plate; it alone clicks and flames, with its
		// own light; the plates round it stay cold. It goes out 2 s after the player, thrown back, has
		// left it; then set on the middle plate, that one alone flames.
		'gout-patch': {
			player: { at: [8,3], face: 0, food: 0 },
			monsters: [],
			things: [ { trap: 'fire gout', at: [8,8], around: 1 } ],
			watch: [ 'traps.list[0].flames', 'P.burns' ],
			steps: [
				{ run: 0.2 },
				{ expect: 'traps.list[0].plates.length == 9 && !traps.list[0].flaming', say: 'nine plates, none burning' },
				{ do: 'traps.near = traps.list[0].plates.find( p => p.x == traps.list[0].x && p.y == traps.list[0].y - 1 ), P.pos.x = traps.near.x + 0.5, P.pos.y = traps.near.y - 0.4, P.forward = 1' },
				{ until: 'traps.list[0].pressed', max: 1 },
				{ do: 'P.forward = 0' },
				{ expect: 'traps.near.down && traps.near.flaming && traps.list[0].flames == 1 && traps.list[0].clicks == 1', say: 'the plate stepped on clicks and flames: it alone' },
				{ expect: 'traps.list[0].plates.every( p => p === traps.near || ( !p.flaming && !p.down ) ) && traps.lit.length == 1', say: 'the plates round it stay cold' },
				{ expect: 'play.world.getBlock( traps.near.x, traps.near.y, traps.near.z+1 ) === BlockType.GOUT_LIGHT && play.world.getBlock( traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ) === BlockType.AIR', say: 'its own light over it; none over the middle plate' },
				{ expect: 'traps.flames.has( traps.near.x, traps.near.y, traps.near.z+1 ) && traps.flames.count == 1', say: 'filed in the flames by its block, alone' },
				{ until: '!traps.near.flaming', max: 4 },
				{ expect: 'traps.list[0].flames == 0 && traps.flames.count == 0 && play.world.getBlock( traps.near.x, traps.near.y, traps.near.z+1 ) === BlockType.AIR', say: 'out 2 s after the player left it, its light gone' },
				{ do: 'P.leap = null, P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y + 0.5' },	// on the middle plate
				{ run: 0.1 },
				{ expect: 'traps.list[0].plates[0].flaming && traps.list[0].flames == 1 && !traps.near.flaming', say: 'set straight on the middle plate: it alone flames' },
			],
		},
		// The fireball shooter (js/traps.js; Ken, 2 Dec 2026: "it shoots from the second block up from
		// the floor"; "the player avoids this simply by crawling. I'm not sure crouching is low enough.
		// so the fireball that shoots should reflect that"). A wall across the box, its nozzle in the
		// middle a block up, shooting down the box as a hall's turn shoots down the hall. Standing in
		// its lane wakes it: a fireball 0.1 s after ("Pow!"), then every 3 s (Ken, 2 Dec 2026, t15). Standing, it hits:
		// Burned!, thrown back the way it flew; crouching (1.3) it still hits; crawling (0.8) they
		// fly over. A ghoul in the lane is burned, counted, no notice; a rat (small, crawling) under
		// the same fireball isn't, and doesn't wake it. Last, the plug (Ken, 2 Dec 2026: "you're
		// sticking something in the hole ... gold statues work, but tools are too big. tap that item
		// again to pick it up and the trap reactivates"): taps on the nozzle through Play.tap, aimed
		// level from the eye (no screen in Node). Holding a pickaxe, "Too big"; a backpack, "Too
		// big"; empty handed, "Nothing to plug it with"; gold, or bone meal, nothing of the shooter's
		// (Ken, t30, t31): no notice of it, the gold kept, the tap as on any wall; a golden owl goes in,
		// "Plugged!" (t33), out of the hand, stuck in the face, and the shooter sleeps with the player
		// in its lane. A tap takes it back into the hand, and the shooter wakes and fires. Plugging
		// with one of three food leaves two held.
		'fireball-shooter': {
			terrain: [ { from: [0,13,0], to: [15,13,3], mat: 'WALL' } ],
			player: { at: [8,4], face: 0 },
			monsters: [
				{ name: 'ghoul', kind: 'ghoul', at: [2,9], activity: 'stand' },
				{ name: 'rat', kind: 'giant rat', at: [14,9], activity: 'stand' },
			],
			things: [ { trap: 'fireball shooter', at: [8,13,1], face: [0,-1] } ],
			watch: [ 'traps.list[0].awake', 'traps.list[0].shots', 'traps.list[0].hits', 'P.burns', 'ghoul.body.burns', 'rat.body.burns' ],
			steps: [
				{ run: 0.1 },
				{ expect: 'play.world.getBlock( traps.list[0].x, traps.list[0].y, traps.list[0].z ) === BlockType.NOZZLE && traps.list[0].lane == 12', say: 'the nozzle in the wall, a block up; its lane 12 blocks down the box' },
				{ expect: 'traps.list[0].awake && traps.list[0].shots == 0', say: 'the player stands in its lane: it wakes, and hasn\'t fired yet' },
				{ until: 'traps.list[0].shots == 1', max: 1 },
				{ expect: 't >= 0.1 && t < 0.2', say: 'it fired 0.1 s after it woke: Pow!' },
				{ expect: 'Math.abs( traps.balls[0].z - ( P.pos.z + 1.5 ) ) < 0.01', say: 'a fireball, its middle 1.5 over the floor, its bottom 1.2' },
				{ until: 'P.burns == 1', max: 3 },
				{ expect: 'traps.list[0].hits == 1 && traps.recoils == 1 && P.leap && P.leap.vy < 0 && !traps.balls[0].live', say: 'standing, hit: Burned!, thrown back the way it flew, the fireball gone' },
				{ until: '!P.leap && P.onGround', max: 1.5 },
				{ do: 'P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 8.5, P.crouch = true' },
				{ until: 'P.burns == 2', max: 6 },
				{ expect: 'P.crouch && traps.list[0].hits == 2', say: 'crouching (1.3 tall), it still hits' },
				{ until: '!P.leap && P.onGround', max: 1.5 },
				{ do: 'P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 8.5, P.crouch = false, P.crawl = true, traps.mark = traps.list[0].shots' },
				{ run: 6.5 },
				{ expect: 'P.crawl && P.burns == 2 && traps.list[0].hits == 2 && traps.list[0].shots >= traps.mark + 2', say: 'crawling (0.8 tall), the fireballs fly over: no burn' },
				{ do: 'P.crawl = false, P.pos.x = traps.list[0].x - 5.5, play.food = 0' },	// out of the lane; no food to draw the rat
				{ do: 'ghoul.pos.x = traps.list[0].x + 0.5, ghoul.pos.y = traps.list[0].y - 6.5, ghoul.home = [ traps.list[0].x, traps.list[0].y - 7, traps.list[0].z - 1 ]' },
				{ do: 'rat.pos.x = traps.list[0].x + 0.5, rat.pos.y = traps.list[0].y - 3.5, rat.home = [ traps.list[0].x, traps.list[0].y - 4, traps.list[0].z - 1 ]' },
				{ until: 'ghoul.body.burns >= 1', max: 6 },
				{ expect: 'rat.body.burns == 0 && P.burns == 2 && play.noticeEl.textContent == \'Burned!\'', say: 'the ghoul, tall, burned (counted, no notice); the rat between, under the fireball, not' },
				{ do: 'ghoul.pos.x = traps.list[0].x - 4.5, ghoul.home = [ traps.list[0].x - 5, traps.list[0].y - 7, traps.list[0].z - 1 ]' },
				{ run: 0.3 },
				{ expect: '!traps.list[0].awake && Math.abs( rat.pos.y - traps.list[0].y + 3.5 ) < 1.5', say: 'only the rat in the lane: small, it doesn\'t wake it' },
				{ do: 'rat.pos.x = traps.list[0].x + 5.5, rat.home = [ traps.list[0].x + 5, traps.list[0].y - 4, traps.list[0].z - 1 ], traps.mark = traps.list[0].shots' },
				// Taps aimed level from the eye straight at the nozzle; flights land at once; no debug
				// name shown (Node's DOM has no animations).
				{ do: 'play.rayAt = () => [ [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], [ 0, 1, 0 ] ], play.fly = (sprite,from,to,k,done) => done(), play.debugName = () => {}' },
				{ do: 'P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 1.5, play.held = play.thing( "pickaxe", 1 ), play.tap( 0, 0 )' },
				{ expect: '!traps.list[0].plug && play.held.name == "pickaxe" && play.noticeEl.textContent == "Too big"', say: 'a tool held, the nozzle tapped: "Too big", the pickaxe kept' },
				{ do: 'play.held = null, play.tap( 0, 0 )' },
				{ expect: '!traps.list[0].plug && play.noticeEl.textContent == "Nothing to plug it with"', say: 'empty handed: "Nothing to plug it with"' },
				{ do: 'play.held = play.thing( "backpack", 1 ), play.tap( 0, 0 )' },
				{ expect: '!traps.list[0].plug && play.held.name == "backpack" && play.noticeEl.textContent == "Too big"', say: 'a backpack: "Too big", kept' },
				// Gold and bone meal plug nothing (Ken, t30, t31): the tap isn't the shooter's, and goes
				// on as a tap on that wall would (here a leap toward it).
				{ do: 'play.noticeEl.textContent = "", play.held = play.thing( "gold", 5 ), play.tap( 0, 0 )' },
				{ expect: '!traps.list[0].plug && play.held.name == "gold" && play.held.count == 5 && !play.stuck.length && ![ "Too small", "Plugged!", "Nothing to plug it with" ].includes( play.noticeEl.textContent ) && P.leap', say: 'gold: nothing of the shooter\'s, no notice of it, the gold kept; the tap as on any wall, a leap toward it' },
				{ do: 'play.noticeEl.textContent = "", play.held = play.thing( "bone meal", 1 ), play.tap( 0, 0 )' },
				{ expect: '!traps.list[0].plug && play.held.name == "bone meal" && !play.stuck.length && ![ "Too big", "Plugged!", "Nothing to plug it with" ].includes( play.noticeEl.textContent )', say: 'bone meal: the same, nothing of the shooter\'s' },
				{ until: '!P.leap && P.onGround', max: 2 },
				{ do: 'P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 1.5, play.held = play.thing( "golden owl", 1 ), play.tap( 0, 0 )' },
				{ expect: 'traps.list[0].plug && traps.list[0].plug.name == "golden owl" && !play.held && play.stuck.length == 1 && !traps.list[0].awake && play.noticeEl.textContent == "Plugged!"', say: 'a golden owl: "Plugged!", into the hole, out of the hand, stuck in the nozzle\'s face, the shooter asleep' },
				{ do: 'P.pos.y = traps.list[0].y - 6.5, traps.mark = traps.list[0].shots' },
				{ run: 4 },
				{ expect: 'traps.list[0].shots == traps.mark && !traps.list[0].awake', say: 'plugged, with the player in its lane 4 s: it never wakes' },
				{ do: 'P.pos.y = traps.list[0].y - 1.5, play.tap( 0, 0 )' },
				{ expect: '!traps.list[0].plug && play.held && play.held.name == "golden owl" && !play.stuck.length', say: 'the plug tapped: the golden owl back in the hand' },
				{ until: 'traps.list[0].shots == traps.mark + 1', max: 0.5 },
				{ expect: 'traps.list[0].awake', say: 'unplugged, the shooter wakes and fires again: Pow!' },
				{ do: 'play.held = play.thing( "food", 3 ), play.tap( 0, 0 )' },
				{ expect: 'traps.list[0].plug && traps.list[0].plug.name == "food" && traps.list[0].plug.count == 1 && play.held.name == "food" && play.held.count == 2', say: 'plugged with one of three food: two stay in the hand' },
			],
		},
		// The wall spear (js/traps.js; Ken, 2 Dec 2026: "stepping on the button depresses the button,
		// and the spears project from the wall, slowing movement to 1/3 base crawl speed"; then
		// "halve the speed moving through spears": a sixth). A hall three blocks wide, as the
		// dungeons place it (t23: "mid hallway"; "in a three wide hallway the spears need to project
		// out 2.8 blocks total"): the button the middle of a row across it, the spears' wall the
		// row's east end, two blocks high with seven spears in each (t28: "vertical blocks high,
		// seven spears each"), the hall going on past it to a dead end. The box is six high, and a
		// pillar two blocks high stands a block short of the spears on the hall's west side, for a
		// natural jump over them (t27: "only if it is a natural jump, likely from a high point on my
		// side of the spears. There is no special exception"); from the floor a jump doesn't clear
		// them. A rat on
		// the button doesn't set it off ("hits small critters, but is not triggered by them"); the
		// player walking on does: Click!, the spears out across the hall, the player struck (the
		// view shakes, no notice: "no need to see 'Speared'"), the rat a block to the side too. They
		// go back 1 s after the weight leaves. Ten gold thrown onto the button hold them out ("placing
		// a golden idol or ten gold on the floor button triggers the spears"). In them (t26): a
		// sixth of a crawl whichever way, never stopped: on through, slowly; sideways into the next
		// speared block; backing out, half a block; from outside, from either side, stopped flush
		// ("player can not walk into already-extended spears"). Food thrown into the spears lands on
		// the button ("a thrown object, is not stopped"); a ghoul sent into them can't step in
		// ("monster movement is stopped"). The gold gone, the ghoul walks on, sets them off, and is
		// struck; a golden treasure on the button sets them off as gold does (Ken: the golden
		// treasures "are solid gold"); and a second food thrown onto the first ("a pile of two food
		// also triggers the hex button"). Last, plugs ("you can plug the spear holes with the same
		// set of objects, but the spears are too strong and push out the objects"): taps on the holed
		// wall through Play.tap: gold, nothing of the trap's (the tap as on any wall); a backpack,
		// "Too big"; a golden owl goes in, "Plugged!"; tapped empty handed it comes back; in again,
		// and one of three food in the next hole. The player steps on the button: the spears still
		// shoot out, push both plugs out, and they drop to the floor by the wall.
		'wall-spear': {
			size: [16,16,6],
			terrain: [
				{ from: [6,4,0], to: [6,15,5], mat: 'WALL' },
				{ from: [10,4,0], to: [10,15,5], mat: 'WALL' },
				{ from: [7,15,0], to: [9,15,5], mat: 'WALL' },
				{ from: [7,7,0], to: [7,8,1], mat: 'WALL' },	// the pillar, a high point a block short of the spears
			],
			player: { at: [8,1], face: 0, food: 0 },	// far enough off that the rat doesn't shy
			monsters: [
				{ name: 'rat', kind: 'giant rat', at: [8,10], activity: 'stand' },
				{ name: 'ghoul', kind: 'ghoul', at: [3,7], activity: 'stand' },
			],
			things: [ { trap: 'wall spear', at: [8,10], wall: [2,0] } ],
			watch: [ 'traps.list[0].down', 'traps.list[0].out', 'P.stabs', 'P.speared', 'rat.body.stabs', 'ghoul.body.stabs' ],
			steps: [
				{ run: 0.2 },
				{ expect: '!traps.list[0].down && !traps.list[0].out && play.world.getBlock( traps.list[0].x, traps.list[0].y, traps.list[0].z ) === BlockType.SPEAR_BUTTON && play.world.getBlock( traps.list[0].wx, traps.list[0].wy, traps.list[0].wz ) === BlockType.SPEAR_WALL && play.world.getBlock( traps.list[0].wx, traps.list[0].wy, traps.list[0].wz+1 ) === BlockType.SPEAR_WALL', say: 'the button up, the holed wall at the row\'s end two blocks high, the spears in' },
				{ expect: 'traps.list[0].span == 3 && traps.list[0].reach == 2.8 && traps.list[0].high == 2 && traps.list[0].spears == 14', say: 'across the three wide hall: three speared blocks, the spears reaching 2.8; fourteen of them, seven in each of the wall\'s two blocks' },
				{ expect: 'Math.abs( traps.list[0].lo - traps.list[0].wz - 0.2 ) < 1e-9 && Math.abs( traps.list[0].hi - traps.list[0].wz - 1.8 ) < 1e-9', say: 'the spears fill the hall from 0.2 to 1.8 over the floor: no crawling under, no standing over' },
				{ expect: 'traps.on( traps.list[0], rat.body ) && traps.list[0].clicks == 0', say: 'a rat on the button: too small, nothing' },
				// The rat to the button's west, in the span (it shies from the player, so as they come),
				// and the player just short of the button, walking on.
				{ do: 'rat.pos.x = traps.list[0].x - 0.5, rat.pos.y = traps.list[0].y + 0.3, rat.home = [ traps.list[0].x - 1, traps.list[0].y, traps.list[0].z+1 ], P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 0.45, P.yaw = 0, P.forward = 1' },
				{ until: 'traps.list[0].out', max: 1 },
				{ do: 'P.forward = 0' },
				{ expect: 'traps.list[0].clicks == 1 && play.world.getBlock( traps.list[0].x, traps.list[0].y, traps.list[0].z ) === BlockType.SPEAR_BUTTON_DOWN && [ -1, 0, 1 ].every( k => traps.bars.has( traps.list[0].x + k, traps.list[0].y, traps.list[0].z+1 ) && traps.bars.has( traps.list[0].x + k, traps.list[0].y, traps.list[0].z+2 ) )', say: 'the player\'s middle on it: Click!, the button down, the spears out across the hall, both blocks high' },
				{ expect: 'P.stabs == 1 && traps.shakes == 1 && play.noticeEl.textContent != \'Speared!\'', say: 'the player struck: the view shakes, no notice' },
				{ expect: 'rat.body.stabs == 1', say: 'the rat a block to the side, in the span, is struck too, though it didn\'t set them off' },
				{ do: 'rat.pos.x = 4.5, rat.pos.y = 2.5, rat.home = [ 4, 2, traps.list[0].z+1 ]' },	// out of the way
				{ run: 0.05 },
				{ expect: 'P.speared', say: 'the player is in the spears' },
				{ run: 0.4 },
				{ expect: 'traps.eyeShake == 0', say: 'the shake has died away' },
				{ do: 'P.pos.y = traps.list[0].y - 3' },	// off the button
				{ until: '!traps.list[0].out', max: 1.5 },
				{ expect: 'Math.abs( performance.now()/1000 - traps.list[0].leftAt - 1 ) < 0.1 && !traps.bars.has( traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ) && !traps.list[0].down', say: 'the spears go back 1 s after the weight left' },
				{ do: 'traps.gold = play.thing( \'gold\', 10 ), play.launch( traps.gold, [ traps.list[0].x + 0.5, traps.list[0].y + 0.5, traps.list[0].z + 1 ] )' },
				{ until: 'traps.list[0].out', max: 3 },
				{ expect: 'traps.list[0].springs == 2 && Math.floor( traps.gold.at[0] ) == traps.list[0].x && Math.floor( traps.gold.at[1] ) == traps.list[0].y', say: 'ten gold thrown onto the button: Click!, the spears out' },
				{ run: 3 },
				{ expect: 'traps.list[0].out && traps.list[0].down', say: 'they stay out while the gold lies there' },
				// Over them (t27): from the floor a jump at them peaks under their top, so it's stopped
				// flush; from the pillar two blocks up, a natural jump carries the feet over their top
				// and the player over, by ordinary physics, never struck or slowed.
				{ do: 'P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 1.5, P.yaw = 0, P.forward = 1, P.jump = true' },
				{ run: 0.8 },
				{ expect: 'Math.abs( P.pos.y - ( traps.list[0].y - 0.3 ) ) < 0.01 && !P.speared && P.stabs == 1', say: 'a jump from the floor at them: stopped flush, not struck' },
				{ do: 'P.forward = 0, P.pos.x = traps.list[0].x - 0.5, P.pos.y = traps.list[0].y - 1.4, P.pos.z = traps.list[0].z + 3' },
				{ run: 0.2 },
				{ expect: 'P.onGround && Math.abs( P.pos.z - ( traps.list[0].z + 3 ) ) < 0.01', say: 'on the pillar, two blocks up, a block short of the spears' },
				{ do: 'P.forward = 1, P.jump = true' },
				{ run: 1.2 },
				{ do: 'P.forward = 0' },
				{ expect: 'P.pos.y > traps.list[0].y + 1.3 && Math.abs( P.pos.z - ( traps.list[0].z + 1 ) ) < 0.01 && !P.speared && P.stabs == 1', say: 'a natural jump from the pillar: over the spears, landed past them, not struck' },
				// In the spears (t26), the gold holding them out: put in the span west of the button.
				{ do: 'P.pos.x = traps.list[0].x - 0.5, P.pos.y = traps.list[0].y + 0.5, P.yaw = 0, P.forward = 1, traps.mark = P.pos.y' },
				{ run: 0.5 },
				{ expect: 'P.speared && Math.abs( ( P.pos.y - traps.mark ) - 1.3/6*0.5 ) < 0.02', say: 'in the spears, going on through: a sixth of the base crawl (0.22 blocks a second)' },
				{ until: '!P.speared', max: 3 },
				{ expect: 'P.pos.y > traps.list[0].y + 1 && P.stabs == 1', say: 'through: its middle out the far side, never stopped' },
				{ do: 'P.pos.y = traps.list[0].y + 2, P.yaw = Math.PI' },
				{ run: 0.6 },
				{ expect: 'Math.abs( P.pos.y - ( traps.list[0].y + 1.3 ) ) < 0.01 && !P.speared', say: 'walking back at them from the far side: stopped flush' },
				{ do: 'P.pos.x = traps.list[0].x - 0.5, P.pos.y = traps.list[0].y + 0.5, P.yaw = Math.PI/2, traps.mark = P.pos.x' },
				{ run: 3 },
				{ expect: 'P.speared && Math.floor( P.pos.x ) == traps.list[0].x && Math.abs( ( P.pos.x - traps.mark ) - 1.3/6*3 ) < 0.06', say: 'sideways in the spears, into the next speared block: a sixth of a crawl, never stopped' },
				{ do: 'P.yaw = Math.PI, traps.mark = P.pos.y' },
				{ until: '!P.speared', max: 3 },
				{ expect: 'P.pos.y < traps.list[0].y && traps.mark - P.pos.y < 0.7 && P.stabs == 1', say: 'backing out: its middle out in half a block, slowed only till then' },
				{ do: 'P.yaw = 0' },
				{ run: 0.3 },
				{ expect: 'P.pos.y < traps.list[0].y && !P.speared && traps.list[0].out', say: 'it can\'t walk back into the spears' },
				{ do: 'P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 1.5, P.yaw = 0, P.forward = 1' },
				{ run: 0.6 },
				{ expect: 'Math.abs( P.pos.y - ( traps.list[0].y - 0.3 ) ) < 0.01 && !P.speared && P.stabs == 1', say: 'walking at the spears: stopped flush against them, not struck' },
				{ do: 'P.forward = 0, traps.food = play.thing( \'food\', 1 ), play.launch( traps.food, [ traps.list[0].x + 0.5, traps.list[0].y + 0.5, traps.list[0].z + 1 ] )' },
				{ run: 1.5 },
				{ expect: 'Math.floor( traps.food.at[0] ) == traps.list[0].x && Math.floor( traps.food.at[1] ) == traps.list[0].y && !( traps.food.flight && traps.food.flight.drop )', say: 'food thrown into the spears isn\'t stopped: it lands on the button' },
				{ do: 'P.pos.x = traps.list[0].x - 4.5, P.pos.y = traps.list[0].y - 6' },	// out of the corridor
				{ do: 'ghoul.pos.x = traps.list[0].x + 0.5, ghoul.pos.y = traps.list[0].y - 2.5, ghoul.home = [ traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ]' },
				{ run: 3 },
				{ expect: 'ghoul.pos.y <= traps.list[0].y - 0.29 && ghoul.body.stabs == 0 && traps.list[0].springs == 2', say: 'a ghoul sent into the spears can\'t step in' },
				{ do: 'play.gone( traps.gold )' },
				{ until: 'traps.list[0].springs == 3', max: 5 },
				{ run: 0.05 },
				{ expect: 'traps.on( traps.list[0], ghoul.body ) && ghoul.body.stabs == 1 && ghoul.body.speared', say: 'the gold gone, the spears go back; the ghoul walks on, sets them off, and is struck (the food on the button weighs nothing)' },
				{ do: 'ghoul.home = [ traps.list[0].x - 5, traps.list[0].y - 6, traps.list[0].z+1 ]' },
				{ until: '!traps.list[0].out', max: 8 },
				{ do: 'traps.owl = play.thing( \'golden owl\', 1 ), play.putDown( traps.owl, [ traps.list[0].x + 0.5, traps.list[0].y + 0.5, traps.list[0].z + 1 ] )' },
				{ until: 'traps.list[0].springs == 4', max: 1 },
				{ expect: 'traps.list[0].out && traps.list[0].down', say: 'a golden treasure on the button sets them off, as ten gold does' },
				{ do: 'play.gone( traps.owl )' },
				{ until: '!traps.list[0].out', max: 3 },
				{ expect: 'Math.floor( traps.food.at[0] ) == traps.list[0].x && Math.floor( traps.food.at[1] ) == traps.list[0].y && traps.food.count == 1', say: 'the owl gone, the spears go back: one food on the button doesn\'t hold it' },
				{ do: 'P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 3' },	// back in the hall, to throw
				{ run: 0.1 },
				{ do: 'traps.food2 = play.thing( \'food\', 1 ), play.launch( traps.food2, [ traps.list[0].x + 0.5, traps.list[0].y + 0.5, traps.list[0].z + 1 ] )' },
				{ until: 'traps.list[0].springs == 5', max: 3 },
				{ expect: 'traps.list[0].out && traps.list[0].down', say: 'a second food thrown onto the first: a pile of two food sets them off' },
				// Plugs (Ken, 2 Dec 2026: "you can plug the spear holes with the same set of objects, but
				// the spears are too strong and push out the objects"). Taps aimed level from the eye
				// straight at the wall (no screen in Node); flights to the hand land at once.
				{ do: 'play.gone( traps.food ), play.gone( traps.food2 )' },
				{ until: '!traps.list[0].out', max: 3 },
				{ do: 'play.rayAt = () => [ [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], [ traps.list[0].wx - traps.list[0].x, 0, 0 ] ], play.fly = (sprite,from,to,k,done) => done(), play.debugName = () => {}' },
				{ do: 'P.pos.x = traps.list[0].wx - 0.7, P.pos.y = traps.list[0].wy + 0.5, play.noticeEl.textContent = "", play.held = play.thing( "gold", 10 ), play.tap( 0, 0 )' },
				{ expect: '!traps.list[0].plugged && play.held.name == "gold" && play.held.count == 10 && !play.stuck.length && ![ "Too small", "Plugged!", "Nothing to plug it with" ].includes( play.noticeEl.textContent )', say: 'gold at the holed wall: nothing of the trap\'s, no notice of it; the tap as on any wall' },
				{ until: '!P.leap && P.onGround', max: 2 },
				{ do: 'P.pos.x = traps.list[0].wx - 0.7, P.pos.y = traps.list[0].wy + 0.5, play.held = play.thing( "backpack", 1 ), play.tap( 0, 0 )' },
				{ expect: '!traps.list[0].plugged && play.held.name == "backpack" && play.noticeEl.textContent == "Too big"', say: 'a backpack: "Too big", kept' },
				{ do: 'play.held = play.thing( "golden owl", 1 ), play.tap( 0, 0 )' },
				{ expect: 'traps.list[0].plugged == 1 && !play.held && play.stuck.length == 1 && play.stuck[0].name == "golden owl" && play.noticeEl.textContent == "Plugged!"', say: 'a golden owl: "Plugged!", into the hole nearest the tap, out of the hand, stuck there' },
				{ do: 'play.tap( 0, 0 )' },
				{ expect: '!traps.list[0].plugged && play.held && play.held.name == "golden owl" && !play.stuck.length', say: 'empty handed, the plug tapped: the owl back in the hand' },
				{ do: 'play.tap( 0, 0 ), traps.owl = play.stuck[0], play.held = play.thing( "food", 3 ), play.tap( 0, 0 ), traps.plug2 = play.stuck[1]' },
				{ expect: 'traps.list[0].plugged == 2 && play.stuck.length == 2 && traps.plug2.name == "food" && traps.plug2.count == 1 && play.held.count == 2 && traps.list[0].plugs.indexOf( traps.owl ) != traps.list[0].plugs.indexOf( traps.plug2 )', say: 'one of three food in the next hole: two holes plugged, two food held' },
				{ do: 'traps.mark = P.stabs, P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y + 0.5' },	// onto the button
				{ until: 'traps.list[0].springs == 6', max: 1 },
				{ expect: 'traps.list[0].out && !traps.list[0].plugged && !play.stuck.length && play.things.includes( traps.owl ) && play.things.includes( traps.plug2 )', say: 'the player on the button: the spears still shoot out, and push both plugs out, things lying about' },
				{ run: 1.5 },
				{ expect: '[ traps.owl, traps.plug2 ].every( t => Math.floor( t.at[0] ) == traps.list[0].wx - 1 && Math.floor( t.at[1] ) == traps.list[0].wy && Math.abs( t.at[2] - traps.list[0].wz ) < 0.01 && !( t.flight && play.flying( t.flight, performance.now()/1000 ) ) ) && P.stabs == traps.mark + 1', say: 'both dropped to the floor by the wall; the player on the button struck' },
			],
		},
		// A ghost's incorporeal movement (Ken, 3 Dec 2026: "they pass through closed doors ... primarily
		// wood objects are ignored. stone moves them 1/2 speed. water is forbidden to them, and coasting
		// over water reduces movement 25% ... prefer when peaceful to be at your eye height. when angry
		// they prefer to be up one block"; js/monsters.js, incorporeal). A wall across y 8 (world 9),
		// a shut plain door in it at x 3 and, on its far side, a crate; thick stone at x 6..10, y 7..9
		// (world y 8..11); a pool two deep at x 11..15, y 2..5 (world 12..16, 3..7, its top z 6). Its
		// eyes kept where they show (m14: "It is important for the ghost eyes to be visible anyway, so
		// it tries to keep them in non opaque substances"): a stone wall across y 10 at x 11..15 (world
		// y 11) with a gap a block over its eyes at x 13 (world 14, z 7), and a low ceiling (two blocks
		// of room) over x 11..15, y 14..15; and (m17: doors and opaque wood hide its eyes too) a plank
		// wall two high across y 13 at x 0..2 (world 1..3, y 14; laid as the run starts: the carving has
		// no plank), a shut plain door in it at x 1, open over them. The ghost is sent by its home (stand), and moved between runs. One walks 4.3
		// blocks a second.
		'ghost': {
			terrain: [
				{ from: [0,8,0], to: [10,8,3], mat: 'WALL' },
				{ from: [3,8,0], mat: 'PLAIN_DOOR_LATCH' },
				{ from: [3,8,1], mat: 'PLAIN_DOOR' },
				{ from: [6,7,0], to: [10,9,3], mat: 'WALL' },
				{ from: [11,2,-1], to: [15,5,0], mat: 'WATER' },
				{ from: [11,10,0], to: [15,10,3], mat: 'WALL' },
				{ from: [13,10,2], mat: 'OPEN' },
				{ from: [11,14,2], to: [15,15,3], mat: 'WALL' },
				{ from: [1,13,0], mat: 'PLAIN_DOOR_LATCH' },
				{ from: [1,13,1], mat: 'PLAIN_DOOR' },
			],
			things: [ { crate: [3,5] } ],
			player: { at: [7,2] },
			monsters: [ { name: 'ghost', kind: 'ghost', at: [3,12], activity: 'stand' } ],
			steps: [
				{ do: 'play.world.setBlock( 1, 14, 5, BlockType.PLANK ), play.world.setBlock( 1, 14, 6, BlockType.PLANK ), play.world.setBlock( 3, 14, 5, BlockType.PLANK ), play.world.setBlock( 3, 14, 6, BlockType.PLANK )' },
				{ run: 1 },
				{ expect: 'Math.abs( ghost.pos.z + 1.5 - ( 5 + P.getEyeHeight( true ) ) ) < 0.02', say: 'peaceful, it floats with its eyes at one\'s eye height over the floor' },
				// Through the door and the crate, at a walk, and neither opened.
				{ do: 'ghost.home = [ 4, 3, 5 ]' },
				{ until: 'ghost.pos.y < 9.9', max: 5 },
				{ do: 'ghost.y0 = ghost.pos.y' },
				{ run: 0.2 },
				{ expect: 'Math.abs( ( ghost.y0 - ghost.pos.y )/0.2 - 4.3 ) < 0.2 && ghost.ghost.meets == 0 && play.world.getBlock( 4, 9, 5 ) === BlockType.PLAIN_DOOR_LATCH && play.world.getBlock( 4, 9, 6 ) === BlockType.PLAIN_DOOR', say: 'it passes through the shut plain door as through air, at a walk, and leaves it shut' },
				{ until: 'ghost.pos.y < 6.9', max: 5 },
				{ do: 'ghost.y0 = ghost.pos.y' },
				{ run: 0.2 },
				{ expect: 'Math.abs( ( ghost.y0 - ghost.pos.y )/0.2 - 4.3 ) < 0.2 && ghost.ghost.meets == 0 && play.world.getBlock( 4, 6, 5 ) === BlockType.CRATE && Math.abs( ghost.pos.z - 5.2 ) < 0.02', say: 'it passes through the crate the same, at its height' },
				{ until: 'Math.hypot( ghost.pos.x - 4.5, ghost.pos.y - 3.5 ) < 0.6', max: 5 },
				// Through stone, at half a walk.
				{ do: 'ghost.body.pos.x = 9.5, ghost.body.pos.y = 13.5, ghost.home = [ 9, 3, 5 ]' },
				{ until: 'ghost.pos.y < 10.6', max: 5 },
				{ do: 'ghost.y0 = ghost.pos.y' },
				{ run: 0.4 },
				{ expect: 'Math.abs( ( ghost.y0 - ghost.pos.y )/0.4 - 4.3/2 ) < 0.15 && ( ghost.ghost.meets & 2 ) && Math.abs( ghost.pos.z - 5.2 ) < 0.02', say: 'it crosses the stone wall at half speed, holding its height' },
				{ until: 'Math.hypot( ghost.pos.x - 9.5, ghost.pos.y - 3.5 ) < 0.6', max: 8 },
				// Over the pool: never in it, at three quarters of a walk.
				{ do: 'ghost.body.pos.x = 14.5, ghost.body.pos.y = 9.5, ghost.home = [ 14, 1, 5 ], ghost.wet = false' },
				{ until: '( ghost.wet = ghost.wet || !!( ghost.ghost.meets & 1 ), ghost.pos.y < 5.5 )', max: 5 },
				{ do: 'ghost.y0 = ghost.pos.y' },
				{ run: 0.3 },
				{ expect: 'Math.abs( ( ghost.y0 - ghost.pos.y )/0.3 - 4.3*0.75 ) < 0.15 && ghost.ghost.over && ghost.pos.z >= 6', say: 'over the water it goes at three quarters of a walk, over its top' },
				{ until: '( ghost.wet = ghost.wet || !!( ghost.ghost.meets & 1 ), Math.hypot( ghost.pos.x - 14.5, ghost.pos.y - 1.5 ) < 0.6 )', max: 5 },
				{ expect: '!ghost.wet', say: 'crossing, it never entered the water' },
				// Sent into the pool, to its bottom: it stays over it.
				{ do: 'ghost.home = [ 14, 5, 4 ], ghost.t0 = t' },
				{ until: '( ghost.wet = ghost.wet || !!( ghost.ghost.meets & 1 ), t > ghost.t0 + 3 )', max: 4 },
				{ expect: '!ghost.wet && Math.hypot( ghost.pos.x - 14.5, ghost.pos.y - 5.5 ) < 0.6 && ghost.pos.z >= 6 && ghost.pos.z < 6.3', say: 'sent to the pool\'s bottom, it won\'t enter the water: it hangs just over it' },
				// Angry, a block higher.
				{ do: 'ghost.body.pos.x = 14.5, ghost.body.pos.y = 13.5, ghost.home = [ 14, 13, 5 ]' },
				{ run: 1 },
				{ expect: 'Math.abs( ghost.pos.z + 1.5 - ( 5 + P.getEyeHeight( true ) ) ) < 0.02', say: 'peaceful again, at one\'s eye height' },
				// Its eyes kept where they show (m14): through a stone wall with a gap a block over its eyes, it rises to the gap.
				{ do: 'ghost.home = [ 14, 9, 5 ]' },
				{ until: 'ghost.pos.y < 11.5', max: 5 },
				{ expect: 'Math.floor( ghost.pos.z + 1.5 ) == 7 && ( ghost.ghost.meets & 2 )', say: 'in the wall, it holds its eyes in the gap a block up, out of the stone' },
				{ until: 'Math.hypot( ghost.pos.x - 14.5, ghost.pos.y - 9.5 ) < 0.6', max: 5 },
				{ run: 0.5 },
				{ expect: 'Math.abs( ghost.pos.z + 1.5 - ( 5 + P.getEyeHeight( true ) ) ) < 0.02', say: 'past the wall, back at one\'s eye height' },
				{ do: 'ghost.body.pos.x = 14.5, ghost.body.pos.y = 13.5, ghost.home = [ 14, 13, 5 ]' },
				{ run: 1 },
				{ do: 'ghost.angry = { at: null, calm: 99 }' },
				{ run: 1 },
				{ expect: 'Math.abs( ghost.pos.z + 1.5 - ( 6 + P.getEyeHeight( true ) ) ) < 0.02', say: 'angry, a block higher' },
				// Under a low ceiling (two blocks of room), angry: its eyes drop under the stone, not into it.
				{ do: 'ghost.angry = null, ghost.body.pos.y = 15.5, ghost.home = [ 14, 15, 5 ]' },
				{ run: 1 },
				{ do: 'ghost.angry = { at: null, calm: 99 }, ghost.seenAt = null, ghost.heardAt = null' },
				{ run: 1 },
				{ expect: 'Math.abs( ghost.pos.y - 15.5 ) < 0.6 && Math.abs( ghost.pos.z + 1.5 - 6.85 ) < 0.02', say: 'angry under a low ceiling, its eyes just under the stone, where they show' },
				// A shut door and planks hide its eyes as stone does (m17): through each it rises to keep them over it, at a walk.
				{ do: 'ghost.angry = null, ghost.body.pos.x = 2.5, ghost.body.pos.y = 16.5, ghost.home = [ 2, 16, 5 ]' },
				{ run: 1 },
				{ do: 'ghost.home = [ 2, 11, 5 ]' },
				{ until: 'ghost.pos.y < 14.5', max: 5 },
				{ expect: 'Math.floor( ghost.pos.z + 1.5 ) == 7 && ghost.ghost.meets == 0 && play.world.getBlock( 2, 14, 6 ) === BlockType.PLAIN_DOOR', say: 'in the shut door, it holds its eyes over it, out of the wood, and passes at a walk; the door stays shut' },
				{ until: 'Math.hypot( ghost.pos.x - 2.5, ghost.pos.y - 11.5 ) < 0.6', max: 5 },
				{ run: 0.5 },
				{ expect: 'Math.abs( ghost.pos.z + 1.5 - ( 5 + P.getEyeHeight( true ) ) ) < 0.02', say: 'past the door, back at one\'s eye height' },
				{ do: 'ghost.body.pos.x = 3.5, ghost.body.pos.y = 16.5, ghost.home = [ 3, 16, 5 ]' },
				{ run: 1 },
				{ do: 'ghost.home = [ 3, 11, 5 ]' },
				{ until: 'ghost.pos.y < 14.5', max: 5 },
				{ expect: 'Math.floor( ghost.pos.z + 1.5 ) == 7 && ghost.ghost.meets == 0 && play.world.getBlock( 3, 14, 6 ) === BlockType.PLANK', say: 'in the plank wall, likewise: its eyes over the planks' },
			],
		},
		// A tap names what it fell on, one only: a monster, before a thing lying about, before the block
		// (js/play.js, tapName; Ken, 3 Dec 2026: "monsters, before items, before the block in priority
		// order we only show one"); and a tap still takes what it falls on.
		'tap-name': {
			things: [ { item: 'food', at: [9,8], count: 3 } ],
			player: { at: [3,8] },
			monsters: [ { name: 'rat', kind: 'giant rat', at: [7,8], activity: 'stand' } ],
			steps: [
				{ do: 'play.debugName = () => {}, play.fly = (sprite,from,to,k,done) => done(), play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], m = play.middle( play.things[0], performance.now()/1000 ), d = [ m[0]-e[0], m[1]-e[1], m[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }' },
				{ do: 'play.nameAt( 0, 0 )' },
				{ expect: 'play.tapped == "giant rat"', say: 'the rat in front of the food: the rat is named, not the food or the floor' },
				{ do: 'rat.name = "Squeaky", play.nameAt( 0, 0 )' },
				{ expect: 'play.tapped == "Squeaky the giant rat"', say: 'one with a name of its own: its name and its kind' },
				{ do: 'rat.body.pos.y += 5, play.nameAt( 0, 0 )' },
				{ expect: 'play.tapped == "food ×3"', say: 'the rat out of the way: the food, and how many' },
				{ do: 'play.rayAt = () => [ [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], [ 0, 0, -1 ] ], play.nameAt( 0, 0 )' },
				{ expect: '/^[A-Z_]+ \\(\\d+,\\d+,\\d+\\)$/.test( play.tapped )', say: 'the floor: the block\'s type and where, as before' },
				{ do: 'P.pos.x = play.things[0].at[0] - 1.5, play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], m = play.middle( play.things[0], performance.now()/1000 ), d = [ m[0]-e[0], m[1]-e[1], m[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }, play.tap( 0, 0 )' },
				{ expect: 'play.tapped == "food ×3" && play.held && play.held.name == "food" && !play.things.length', say: 'a tap within reach names the food and still takes it' },
			],
		},
		// Places to see (js/sights.js; Ken, 3 Dec 2026): the town's and then, through its crypt gate, the
		// crypt's, each gone to: one lands on solid footing out of every trap's way, facing it with
		// nothing between (Sights.seen), and stays there.
		'sights': {
			area: { kind: 'town', plan: 'crypt', seed: 1 },
			monsters: [],
			steps: [
				{ do: 'window.sightsList = Sights.of( play.carving, play ), window.sightsMiss = sightsList.map( s => ( Sights.go( play, s ) ? Sights.seen( play, s ) : "nowhere to stand" ) && s.what+": "+( Sights.seen( play, s ) || "nowhere to stand" ) ).filter( w => w ), sightsMiss.length && play.notice( sightsMiss.join( "; " ) )' },
				{ expect: 'sightsList.length >= 10 && [ "gates", "market", "inn", "park", "smithy" ].every( w => sightsList.some( s => s.what.includes( w ) ) )', say: 'the town\'s sights: its gates, market, inn, park, smithy and more' },
				{ expect: 'sightsMiss.length == 0', say: 'each one seen well from where one lands (a notice names any not)' },
				{ do: 'Sights.go( play, sightsList.find( s => s.what.includes( "smithy" ) ) ), window.sightsAt = [ P.pos.x, P.pos.y, P.pos.z ]' },
				{ run: 1 },
				{ expect: 'P.onGround && Math.hypot( P.pos.x - sightsAt[0], P.pos.y - sightsAt[1], P.pos.z - sightsAt[2] ) < 0.05', say: 'at the smithy, standing still on the ground a second on' },
				{ do: '( g => { let [x,y,z] = play.carving.worldPos( g.front ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( -g.face[0], -g.face[1] ); P.pitch = 0; P.forward = 1; } )( play.carving.town.gates[0] )' },
				{ until: 'areas.current.spec.kind == "dungeon"', max: 5 },
				{ do: 'P.forward = 0' },
				{ do: 'window.sightsList = Sights.of( play.carving, play ), window.sightsMiss = sightsList.map( s => ( Sights.go( play, s ) ? Sights.seen( play, s ) : "nowhere to stand" ) && s.what+": "+( Sights.seen( play, s ) || "nowhere to stand" ) ).filter( w => w ), sightsMiss.length && play.notice( sightsMiss.join( "; " ) )' },
				{ expect: 'sightsList.length >= 10 && [ "the climax", "the way home" ].every( w => sightsList.some( s => s.what.includes( w ) ) )', say: 'the crypt\'s sights: its climax first, the way home, and more' },
				{ expect: 'sightsMiss.length == 0', say: 'each one seen well from where one lands (a notice names any not)' },
			],
		},
		// The town's pieces (js/dataPieces.js; Ken, 5 Dec 2026: "town objects, any that seem easy"),
		// each laid out facing the player, in two rows, and a third of some turned the other ways: shots
		// of them from afar and near; then a wade into the fountain's basin, whose water is only seen (collide false), not met.
		'town-pieces': {
			size: [20,32,6], light: 13, monsters: [],
			player: { at: [10,1], face: [10,12], pitch: -14 },
			terrain: [].concat( ...[
				[ 'anvil', 2, 9 ], [ 'workbench', 4, 9 ], [ 'writingDesk', 6, 9 ], [ 'jewelersBench', 8, 9 ],
				[ 'bowRack', 10, 9 ], [ 'sickbed', 12, 9 ], [ 'easel', 14, 9 ], [ 'trainingDummy', 16, 9 ],
				[ 'brewingVat', 2, 14 ], [ 'well', 4, 14 ], [ 'statue', 6, 14 ], [ 'altar', 9, 14 ], [ 'fountain', 14, 14 ],
				// and some turned the other three ways, to see each cell turn with its piece
				[ 'sickbed', 3, 19, 'BACK' ], [ 'easel', 6, 19, 'LEFT' ], [ 'anvil', 9, 19, 'RIGHT' ], [ 'writingDesk', 13, 19, 'LEFT' ], [ 'trainingDummy', 16, 19, 'RIGHT' ],
				// and the fire: the forge, the bloomery, the glass furnace
				[ 'forge', 5, 24 ], [ 'bloomeryFurnace', 9, 24 ], [ 'glassFurnace', 13, 24 ],
				// and the scrounged trades: the spinning wheel, the peddler's wagon; the stage
				[ 'spinningWheel', 2, 29 ], [ 'peddlersWagon', 7, 29 ], [ 'stage', 14, 31 ],
			].map( ([key,x,y,side='FRONT']) => { let p = TownPieces[key]; return p.cells.map( cell => { let [dx,dy,dz] = pieceTurnAt( side, cell.at ); return { from: [ x+dx, y+dy, dz ], mat: cell.blocks[ p.symmetric ? 'FRONT' : side ] }; } ); } ) ),
			// look( x, y, pitch ): the player stood at box place x,y, facing north (yaw 0), pitched so.
			steps: [
				{ do: 'window.look = (x,y,pitch) => { let [wx,wy] = play.carving.worldPos( [ x, y, 0 ] ); P.pos.x = wx+0.5; P.pos.y = wy+0.5; P.yaw = 0; P.pitch = pitch*Math.PI/180; }' },
				{ shot: 'all' },
				{ do: 'look( 3, 5, -20 )' },
				{ shot: 'front-1' },
				{ do: 'look( 7, 5, -20 )' },
				{ shot: 'front-2' },
				{ do: 'look( 11, 5, -20 )' },
				{ shot: 'front-3' },
				{ do: 'look( 15, 5, -20 )' },
				{ shot: 'front-4' },
				{ do: 'look( 3, 10, -12 )' },
				{ shot: 'back-1' },
				{ do: 'look( 7, 10, -12 )' },
				{ shot: 'back-2' },
				{ do: 'look( 10, 10, -12 )' },
				{ shot: 'back-3' },
				{ do: 'look( 14, 10, -12 )' },
				{ shot: 'back-4' },
				{ do: 'look( 17, 5, -20 )' },
				{ shot: 'dummy' },
				{ do: 'look( 5, 15, -14 )' },
				{ shot: 'turned-1' },
				{ do: 'look( 12, 15, -14 )' },
				{ shot: 'turned-2' },
				{ do: 'look( 5, 21, -12 )' },
				{ shot: 'fire-1' },
				{ do: 'look( 9, 21, -12 )' },
				{ shot: 'fire-2' },
				{ do: 'look( 13, 21, -12 )' },
				{ shot: 'fire-3' },
				{ do: 'look( 3, 26, -14 )' },
				{ shot: 'spinning' },
				{ do: 'look( 7, 25, -10 )' },
				{ shot: 'wagon' },
				{ do: 'look( 14, 27, -8 )' },
				{ shot: 'stage' },
				{ do: '( ([x,y,z]) => { P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z+0.5; } )( play.carving.worldPos( [ 13, 14, 0 ] ) )' },
				{ run: 1 },
				{ expect: 'up(P) < 0.01 && P.onGround', say: 'in the fountain\'s basin, on its floor: its water is only seen, its rim and pedestal met' },
			],
		},
		// The classical dress's pieces (js/classical.js; Ken, 6 Dec 2026: "build all c objects except hard
		// ones"), laid out as the dress lays them in a crypt, facing the player: the columns, the
		// caryatid; along a wall, pilasters, a half column, a stele and a herm, the three niches, the two
		// cornices and the base course; on the floor, the vases, a balustrade and the crepidoma's steps;
		// a doorway dressed with a pediment and an aedicula's strips, a keystone and corbels by it; and
		// coffers under a slab. Shots near each; then the player steps up the crepidoma's two steps, over
		// the balustrade (low, so it never closes a way), and through the pediment's doorway.
		'classical': {
			size: [20,26,6], light: 13, monsters: [],
			player: { at: [10,1], face: [10,12], pitch: -14 },
			terrain: [].concat(
				[
					{ from: [1,11,0], to: [18,11,3], mat: 'WALL' },		// the wall for the pilasters, niches and bands
					{ from: [1,20,0], to: [18,20,3], mat: 'WALL' },		// the doorway's wall, a door 3 wide, 2 high
					{ from: [8,20,0], to: [10,20,1], mat: 'OPEN' },
					{ from: [13,23,4], to: [17,25,4], mat: 'WALL' },	// the slab the coffers are under
				],
				...[
					// free standing: a Doric column (plain shaft), a Roman one (fluted, Tuscan capital), the caryatid
					[ 'columnBase', 2, 6, 0 ], [ 'shaftPlain', 2, 6, 1 ], [ 'shaftPlain', 2, 6, 2 ], [ 'capitalDoric', 2, 6, 3 ],
					[ 'columnBase', 5, 6, 0 ], [ 'shaftFluted', 5, 6, 1 ], [ 'shaftFluted', 5, 6, 2 ], [ 'capitalTuscan', 5, 6, 3 ],
					[ 'caryatidPedestal', 8, 6, 0 ], [ 'caryatidLower', 8, 6, 1 ], [ 'caryatidUpper', 8, 6, 2 ], [ 'caryatidCapital', 8, 6, 3 ],
					[ 'columnBase', 11, 6, 0 ], [ 'shaftPlain', 11, 6, 1 ], [ 'impost', 11, 6, 2 ], [ 'capitalDoric', 11, 6, 3 ],
					[ 'pier', 14, 6, 3 ], [ 'caryatidCapital', 14, 6, 2 ], [ 'caryatidUpper', 14, 6, 1, 'LEFT' ], [ 'caryatidLower', 14, 6, 0, 'LEFT' ],
					// along the wall (y 11): pilaster, half column, stele, herm, the niches in it
					[ 'pilasterBase', 2, 10, 0 ], [ 'pilasterShaft', 2, 10, 1 ], [ 'pilasterCapital', 2, 10, 2 ],
					[ 'halfColumnBase', 4, 10, 0 ], [ 'halfColumnShaft', 4, 10, 1 ], [ 'halfColumnCapital', 4, 10, 2 ],
					[ 'stele', 6, 10, 0 ], [ 'herm', 8, 10, 0 ],
					[ 'nicheStatue', 11, 11, 0 ], [ 'nicheUrn', 13, 11, 0 ], [ 'nicheCandle', 15, 11, 0 ],
					// on the floor: the vases, a balustrade, the crepidoma's steps up to a block of wall (a dais)
					[ 'vaseUrn', 3, 14, 0 ], [ 'vaseAmphora', 5, 14, 0 ], [ 'vaseKrater', 7, 14, 0 ],
					[ 'balustradeRun', 10, 14, 0 ], [ 'balustradeRun', 11, 14, 0 ], [ 'balustradePair', 12, 14, 0 ], [ 'balustradeCorner', 13, 14, 0 ],
					[ 'crepidoma_run', 2, 17, 0 ], [ 'crepidoma_run', 3, 17, 0 ], [ 'crepidoma_run', 4, 17, 0 ], [ 'crepidoma_nub', 1, 17, 0 ],
					// the doorway (x 8 to 10 in the wall at y 20): the pediment over it, the aedicula's strips beside it
					[ 'pediment', 9, 19, 2 ], [ 'aediculaStrip', 7, 19, 0 ], [ 'aediculaStrip', 11, 19, 0 ],
					[ 'keystone', 14, 19, 3 ], [ 'corbel', 16, 19, 2 ],
					[ 'coffer', 14, 24, 3 ], [ 'coffer', 15, 24, 3 ], [ 'coffer', 16, 24, 3 ], [ 'coffer', 14, 23, 3 ], [ 'coffer', 15, 23, 3 ], [ 'coffer', 16, 23, 3 ],
				].map( ([key,x,y,z,side='FRONT']) => { let p = ClassicalPieces[key]; return p.cells.map( cell => { let [dx,dy,dz] = pieceTurnAt( side, cell.at ); return { from: [ x+dx, y+dy, z+dz ], mat: cell.blocks[ p.symmetric ? 'FRONT' : side ] }; } ); } ),
				// the bands along the wall's top and foot: the Doric cornice, the Roman one, the architrave under, the base course
				...[ [ 'corniceDoric_run', 1, 9, 3 ], [ 'corniceRoman_run', 10, 18, 3 ], [ 'architrave_run', 10, 18, 2 ], [ 'baseCourse_run', 16, 18, 0 ] ].map(
					([key,x0,x1,z]) => { let out = []; for( let x=x0 ; x<=x1 ; ++x ) out.push( { from: [ x, 10, z ], mat: ClassicalPieces[key].cells[0].blocks.FRONT } ); return out; } ),
				// a dais (wall, 1 high) behind the crepidoma
				[ { from: [1,18,0], to: [5,18,0], mat: 'DAIS' } ],
			),
			steps: [
				{ do: 'window.look = (x,y,pitch) => { let [wx,wy] = play.carving.worldPos( [ x, y, 0 ] ); P.pos.x = wx+0.5; P.pos.y = wy+0.5; P.yaw = 0; P.pitch = pitch*Math.PI/180; }' },
				{ shot: 'all' },
				{ do: 'look( 3, 2, -6 )' },
				{ shot: 'columns' },
				{ do: 'look( 11, 2, -6 )' },
				{ shot: 'caryatids' },
				{ do: 'look( 8, 3, 4 )' },
				{ shot: 'caryatid' },
				{ do: 'look( 14, 3, 4 )' },
				{ shot: 'caryatid-turned' },
				{ do: 'look( 4, 7, -6 )' },
				{ shot: 'wall-1' },
				{ do: 'look( 13, 7, -6 )' },
				{ shot: 'niches' },
				{ do: 'look( 5, 12, -18 )' },
				{ shot: 'vases' },
				{ do: 'look( 11, 12, -18 )' },
				{ shot: 'balustrade' },
				{ do: 'look( 9, 16, -2 )' },
				{ shot: 'doorway' },
				{ do: 'look( 15, 22, 40 )' },
				{ shot: 'coffers' },
				// up the crepidoma's steps onto the dais; into the balustrade; through the pediment's doorway
				{ do: 'window.at = (x,y) => play.carving.worldPos( play.carving.boxCell( [ x, y, 0 ], \'at\' ) ), window.walk = (x,y) => { let [wx,wy,wz] = at( x, y ); P.pos = new Vector( wx+0.5, wy+0.5, wz ), P.velocity = new Vector( 0, 0, 0 ), P.yaw = 0, P.pitch = 0, P.forward = 1; }' },
				{ do: 'walk( 3, 15 )' },
				{ until: 'P.pos.y > at( 3, 18 )[1] + 0.3', max: 3 },
				{ do: 'P.forward = 0' },
				{ expect: 'P.pos.z >= at( 3, 18 )[2] + 0.99', say: 'up the crepidoma\'s steps and onto the dais behind it' },
				{ do: 'walk( 11, 12 )' },
				{ run: 1.5 },
				{ do: 'P.forward = 0' },
				{ expect: 'P.pos.y > at( 11, 14 )[1] - 0.5', say: 'the balustrade is low (14.5/16, StepOverHigh), so one steps over it as over any block under one high: it never closes a way the walk check found' },
				{ expect: '( ([x,y,z]) => play.world.getBlock( x, y, z ).climbable )( at( 11, 14 ) ) && ( ([x,y,z]) => play.world.getBlock( x, y, z ).climbable )( at( 13, 14 ) )', say: 'and it is climbable terrain (Ken, 6 Dec 2026): one may take hold of it and climb over (js/body.js, isClimbable)' },
				{ do: 'walk( 9, 17 )' },
				{ until: 'P.pos.y > at( 9, 21 )[1] + 0.5', max: 4 },
				{ do: 'P.forward = 0' },
				{ expect: 'P.pos.y > at( 9, 21 )[1]', say: 'through the doorway under the pediment, between the aedicula\'s strips' },
			],
		},
		// The lantern (Ken, 6 Dec 2026: "make a dedicated item slot in the Pack, and put a range 8
		// lantern in it"; js/play.js, lanternFrame) in a dark hall with piers along its sides: its light
		// 8 at one's chest, a level less each block, warm; drawn by the shader, never in the flood, so
		// it goes with one and no chunk is redrawn for it (World.setLantern; design.md, "Light: the
		// flood, the chunk queue and the lantern"). The renderer's queue (js/render.js, buildChunksTimed):
		// a torch set behind one and taken away before those chunks' turn leaves them as they were,
		// dropped from the queue unredrawn. Out, its light goes; its slot in the pack puts it out.
		lantern: {
			size: [12,40,4], light: 0, monsters: [], lantern: true,
			player: { at: [6,2], face: [6,39] },
			terrain: [].concat( ...[ 4, 9, 14, 19, 24, 29, 34 ].map( y => [ { from: [1,y,0], to: [1,y,3], mat: 'WALL' }, { from: [10,y,0], to: [10,y,3], mat: 'WALL' } ] ) ),
			steps: [
				{ do: 'window.at = (x,y) => play.carving.worldPos( play.carving.boxCell( [ x, y, 0 ], \'at\' ) ), window.lit = (x,y,c=0) => { let [wx,wy,wz] = at( x, y ); return play.world.levelAt( c, wx, wy, wz+1 ); }, window.here = (c=0) => play.world.levelAt( c, Math.floor(P.pos.x), Math.floor(P.pos.y), Math.floor(P.pos.z)+1 ), window.flood = () => play.world.light.level[0][ play.world.index( Math.floor(P.pos.x), Math.floor(P.pos.y), Math.floor(P.pos.z)+1 ) ]' },
				{ run: 0.3 },
				{ expect: 'here() == 8 && lit(6,5) == 5 && lit(6,9) == 1 && lit(6,10) == 0', say: 'lit, at one\'s chest its light is 8, a level less each block: 5 three ahead, 1 seven ahead, none eight ahead (range 8)' },
				{ expect: 'here(1) == 6 && here(2) == 3', say: 'warm: green 6, blue 3' },
				{ expect: 'flood() == 0 && play.world.light.sources.length == 0', say: 'never in the flood: the shader draws it (World.setLantern)' },
				{ expect: '( ([x,y,z]) => play.world.levelAt( 0, x, y, z+1 ) == 0 && play.world.lanternLevel( 0, x, y, z+1 ) == 0 )( [ at(1,4)[0], at(1,4)[1], at(1,4)[2] ] )', say: 'a pier\'s own block is dark: the lantern\'s flood goes into no wall' },
				{ shot: 'lit' },
				{ do: 'window.before = render.chunkStats.builtAll, P.forward = 1' },
				{ run: 3 },
				{ do: 'P.forward = 0' },
				{ run: 0.3 },
				{ expect: 'P.pos.y > at(6,12)[1] && here() == 8 && lit(6,2) == 0', say: 'walked on, the light goes with one, and the dark is back where one stood' },
				{ expect: 'render.chunkStats.builtAll == before', say: 'and not one chunk was redrawn for it' },
				{ shot: 'walked' },
				// A torch set behind one (on the far pier's face) and taken away before its chunks' turn (they
				// wait ChunkBehindWait unchanged): they're as they were, dropped from the queue unredrawn.
				{ do: 'window.skipped = render.chunkStats.skippedAll, window.torchAt = ( ([x,y,z]) => [ x+1, y, z+1 ] )( at(1,4) ), play.world.setBlock( ...torchAt, BlockType.TORCH )' },
				{ run: 0.2 },
				{ do: 'play.world.setBlock( ...torchAt, BlockType.AIR )' },
				{ run: 1.5 },
				{ expect: 'render.chunkStats.skippedAll > skipped', say: 'the chunks behind one a torch lit for a moment were dropped from the queue unredrawn, back as they were' },
				{ expect: 'render.world.renderQueue.every( c => c.queued ) && render.chunks.every( c => !c.dirty || c.queued )', say: 'every chunk still to redraw is in the queue, and every one in it knows it' },
				{ do: 'play.menu.show( "main" ), window.lanternEl = play.packRoot.querySelector( \'[data-place="lantern"]\' ), lanternEl.dispatchEvent( new document.defaultView.Event( "pointerup" ) )' },
				{ expect: '!play.lantern.lit && !lanternEl.classList.contains( "lit" )', say: 'its own slot in the pack, a tap puts it out' },
				{ run: 0.2 },
				{ expect: 'here() == 0 && play.world.lantern === null', say: 'put out, its light is gone' },
				{ expect: 'play.toSave().lantern.lit === false', say: 'the saved game keeps it out' },
				{ shot: 'out' },
			],
		},
		// The shader's lantern against the lantern baked into the flood, as it was first made (design.md,
		// B7 and B8): a real crypt, dressed (cornices, columns, pilasters, obelisks: faces lit flat and
		// smooth), lit only by the lantern; each view shot both ways, then compared pixel by pixel
		// (tools/box.js leaves the shots; magick compares them).
		'lantern-compare': {
			area: { kind: 'dungeon', plan: 'crypt', seed: 4 }, monsters: [], lantern: true,
			steps: [
				{ do: 'window.view = (x,y,z,yaw,pitch) => { P.pos = new Vector( x+0.5, y+0.5, z ); P.velocity = new Vector( 0, 0, 0 ); P.yaw = yaw*Math.PI/180; P.pitch = pitch*Math.PI/180; }, window.baked = (on) => { play.lanternBaked = on; }' },
				{ run: 0.3 },
				// R2, the shrine: the crepidoma round its dais, steles, its cornice (js/overview.js, Looks)
				{ do: 'view( 77, 55, 15, 0, -15 )' }, { run: 0.05 }, { shot: 'shader-shrine' },
				{ do: 'baked( true )' }, { run: 0.05 }, { shot: 'baked-shrine' },
				{ expect: 'play.world.lantern === null && play.world.carriedAt >= 0', say: 'baked: in the flood, none for the shader' },
				{ do: 'baked( false ), view( 77, 55, 15, 180, 10 )' }, { run: 0.05 }, { shot: 'shader-shrine-back' },
				{ do: 'baked( true )' }, { run: 0.05 }, { shot: 'baked-shrine-back' },
				// R4's Doric columns
				{ do: 'baked( false ), view( 113, 55, 15, 90, 5 )' }, { run: 0.05 }, { shot: 'shader-hall' },
				{ do: 'baked( true )' }, { run: 0.05 }, { shot: 'baked-hall' },
				{ do: 'baked( false )' }, { run: 0.05 },
				{ expect: 'play.world.lantern !== null && play.world.carriedAt < 0', say: 'back to the shader\'s' },
			],
		},
	};

	// The classical pieces (box classical) lit by the lantern alone, the shader's and the baked
	// (design.md, B7 and B8): the faces of parts, tapered and flat, and whole blocks' smooth light.
	TestBoxes['lantern-pieces'] = {
		size: TestBoxes.classical.size, light: 0, monsters: [], lantern: true,
		player: { at: [10,2], face: [10,12], pitch: -10 },
		terrain: TestBoxes.classical.terrain,
		steps: [
			{ do: 'window.view = (x,y,yaw,pitch) => { let [wx,wy,wz] = play.carving.worldPos( play.carving.boxCell( [ x, y, 0 ], \'at\' ) ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); P.yaw = yaw*Math.PI/180; P.pitch = pitch*Math.PI/180; }, window.baked = (on) => { play.lanternBaked = on; }' },
			{ do: 'view( 6, 3, 0, -5 )' }, { run: 0.05 }, { shot: 'shader-columns' },
			{ do: 'baked( true )' }, { run: 0.05 }, { shot: 'baked-columns' },
			{ do: 'baked( false ), view( 11, 8, 0, -10 )' }, { run: 0.05 }, { shot: 'shader-wall' },
			{ do: 'baked( true )' }, { run: 0.05 }, { shot: 'baked-wall' },
			{ do: 'baked( false ), view( 9, 13, 0, -25 )' }, { run: 0.05 }, { shot: 'shader-floor' },
			{ do: 'baked( true )' }, { run: 0.05 }, { shot: 'baked-floor' },
			{ do: 'baked( false ), view( 9, 17, 0, 0 )' }, { run: 0.05 }, { shot: 'shader-doorway' },
			{ do: 'baked( true )' }, { run: 0.05 }, { shot: 'baked-doorway' },
			{ do: 'baked( false )' }, { run: 0.05 },
		],
	};

	// The oil lights (js/oilLights.js; Ken, 6 Dec 2026: "torches are old news ... for light it is the oil
	// that is found everywhere"), in a dark box: along a wall, a block up as a room hangs them, each role
	// a crypt's palette fills (a small and a large font, a dry one, vents amber, blue and green, each
	// turned by toWorld to face out from the wall), then the other themes' (the cistern's green gas lamp,
	// the mine's lantern on its bracket) and each vent's way (45 degrees up, straight out); round a pillar,
	// a font on each of its four sides, each turned to its own; on the floor, candles lit and burnt down,
	// a bowl of oil burning and a dry one, floor vents amber, blue and green, the glowing mushrooms; and
	// hung three blocks up in mid air, a lantern, a pan of oil and the cistern's green lantern. Checks
	// each wall light faces out from its wall, the flames are all drawn, and each light lights round it;
	// then one walks under the lantern hung in mid air.
	let OilAt = { FONT_SMALL: [2,7,1], FONT_LARGE: [4,7,1], FONT_DRY: [6,7,1], VENT_AMBER: [8,7,1], VENT_BLUE: [10,7,1], VENT_GREEN: [12,7,1] };
	let OilFaces = { LEFT: [15,4,1], RIGHT: [17,4,1], FRONT: [16,3,1], BACK: [16,5,1] };	// round the pillar at 16,4
	TestBoxes['oil-lights'] = {
		size: [22,12,5], light: 2, monsters: [],
		player: { at: [10,1], face: [10,6], pitch: -8 },
		terrain: [].concat(
			[ { from: [1,8,0], to: [20,8,4], mat: 'WALL' }, { from: [16,4,0], to: [16,4,4], mat: 'WALL' } ],
			Object.keys( OilAt ).map( m => ( { from: OilAt[m], mat: m } ) ),
			[ [ 'gasLampGreen', 14 ], [ 'oilLanternWall', 15 ], [ 'ventAmberOut', 17 ], [ 'ventPaleUp', 18 ], [ 'ventBlueOut', 19 ], [ 'ventPitch', 20 ] ].map( ([key,x]) => ( { from: [x,7,1], mat: OilPieces[key].cells[0].blocks.FRONT } ) ),
			Object.keys( OilFaces ).map( side => ( { from: OilFaces[side], mat: 'FONT_SMALL' } ) ),
			[ [ 'CANDLE', 2 ], [ 'CANDLE_SPENT', 3 ], [ 'BOWL', 5 ], [ 'BOWL_DRY', 7 ], [ 'FLOOR_VENT', 9 ], [ 'FLOOR_VENT_BLUE', 10 ], [ 'FLOOR_VENT_GREEN', 11 ], [ 'MUSHROOM', 13 ] ].map( ([m,x]) => ( { from: [x,5,0], mat: m } ) ),
			[ { from: [5,5,1], mat: 'BOWL_FLAME' }, { from: [12,5,0], mat: OilPieces.glowshroom.cells[0].blocks.FRONT } ],
			[ { from: [4,3,3], mat: 'LANTERN_HUNG' }, { from: [8,3,3], mat: 'PAN_HUNG' }, { from: [12,3,3], mat: OilPieces.gasLanternGreen.cells[0].blocks.FRONT } ],
		),
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.look = (x,y,pitch) => { let [wx,wy] = at( x, y, 0 ); P.pos.x = wx+0.5; P.pos.y = wy+0.5; P.yaw = 0; P.pitch = pitch*Math.PI/180; }' },
			{ do: 'window.oilAt = '+JSON.stringify( OilAt )+', window.oilFaces = '+JSON.stringify( OilFaces ) },
			{ expect: 'blockAt( ...oilAt.FONT_SMALL ) == OilBlocks.OIL_FONT_SMALL.FRONT && blockAt( ...oilAt.FONT_LARGE ) == OilBlocks.OIL_FONT_LARGE.FRONT && blockAt( ...oilAt.FONT_DRY ) == OilBlocks.OIL_FONT_DRY.FRONT', say: 'the crypt\'s fonts along the wall (y+ of them), each its family\'s block facing front, away from the wall' },
			{ expect: '[ \'VENT_AMBER_UP\', \'VENT_PALE_UP\', \'VENT_AMBER_OUT\' ].some( f => blockAt( ...oilAt.VENT_AMBER ) == OilBlocks[f].FRONT ) && blockAt( ...oilAt.VENT_GREEN ) == OilBlocks.VENT_GREEN_UP.FRONT', say: 'a vent role is one of its mix (VentAmber), facing front' },
			{ expect: 'Object.keys( oilFaces ).every( side => blockAt( ...oilFaces[side] ) == OilBlocks.OIL_FONT_SMALL[side] )', say: 'round the pillar, each font is turned to face out from it: its back to the pillar (Carving.wallSide)' },
			{ expect: 'blockAt( 2, 5, 0 ) == OilBlocks.CANDLES.FRONT && blockAt( 5, 5, 0 ) == OilBlocks.OIL_BOWL.FRONT && blockAt( 5, 5, 1 ) == \'AIR\' && blockAt( 4, 3, 3 ) == OilBlocks.OIL_LANTERN.FRONT && blockAt( 13, 5, 0 ) == OilBlocks.GLOW_CLUSTER.FRONT', say: 'candles, a bowl with open air over it for its flame, a lantern hung, the glowing mushrooms' },
			{ expect: 'play.world.levelAt( 0, ...at( 4, 6, 1 ) ) >= 11 && play.world.levelAt( 1, ...at( 10, 6, 1 ) ) <= play.world.levelAt( 2, ...at( 10, 6, 1 ) ) && play.world.levelAt( 1, ...at( 12, 6, 1 ) ) > play.world.levelAt( 0, ...at( 12, 6, 1 ) )', say: 'the large font lights the block before it warmly, the blue vent blue, the green one green' },
			{ shot: 'all' },
			{ expect: 'play.world.oilFlames.flames == 26', say: 'every flame drawn: 3 candles, 2 fonts, 7 vents on the wall (the pitch vent\'s too), the gas lamp, 4 round the pillar, 3 floor vents, the bowl\'s 3 and the pan\'s 3, and none of the dry ones' },
			{ do: 'look( 4, 4, -10 )' }, { shot: 'fonts' },
			{ do: 'look( 11, 4, -6 )' }, { shot: 'vents' },
			{ do: 'look( 17, 4, -6 )' }, { shot: 'others' },
			{ do: 'look( 20, 5, -12 )' }, { shot: 'pitch-vent' },
			{ do: 'look( 16, 1, 0 )' }, { shot: 'pillar' },
			{ do: 'look( 6, 2, -20 )' }, { shot: 'floor-1' },
			{ do: 'look( 11, 2, -20 )' }, { shot: 'floor-2' },
			{ do: 'look( 8, 0, 18 )' }, { shot: 'hung' },
			// under the lantern hung in mid air: it's passable, and three blocks up, over one's head
			{ do: '( ([x,y,z]) => { P.pos = new Vector( x+0.5, y+0.5, z ); P.velocity = new Vector( 0, 0, 0 ); P.yaw = Math.PI/2; P.pitch = 0; P.forward = 1; } )( at( 2, 3, 0 ) )' },
			{ until: 'P.pos.x > at( 6, 3, 0 )[0] + 0.5', max: 3 },
			{ do: 'P.forward = 0' },
			{ expect: 'P.pos.z < at( 2, 3, 0 )[2] + 0.1', say: 'walked under the hung lantern, on the floor all the way' },
		],
	};

	// The oils as matter (Ken, 6 Dec 2026: "a block of oil is much like a block of water - one can swim
	// in it, but its fog hues motor oil amber, at its own 3 block configurable fog distance. this is
	// Naphtha. also there is dark black oil ... a configurable fog distance of 1 block, called Pitch ...
	// Pitch acts like a solid block for light and shadows. both have a very glossy surface look.
	// Naphtha burns full torch bright ... Pitch half as bright"): a naphtha pool two deep (x 2..5), a
	// water one (x 7..8) for its sheen, a pitch pool two deep (x 10..13), a lantern hung over each oil;
	// along y 8 a strip of burning naphtha and one of burning pitch, a block deep.
	TestBoxes['oil-pools'] = {
		size: [16,10,5], light: 1, monsters: [],
		player: { at: [8,0], face: [8,5], pitch: -18 },
		terrain: [
			{ from: [2,2,-2], to: [5,6,-1], mat: 'NAPHTHA' },
			{ from: [7,2,-1], to: [8,6,-1], mat: 'WATER' },
			{ from: [10,2,-2], to: [13,6,-1], mat: 'PITCH' },
			{ from: [2,8,-1], to: [5,8,-1], mat: 'NAPHTHA_BURNING' },
			{ from: [10,8,-1], to: [13,8,-1], mat: 'PITCH_BURNING' },
			{ from: [3,4,3], mat: 'LANTERN_HUNG' }, { from: [11,4,3], mat: 'LANTERN_HUNG' },
		],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.look = (x,y,pitch) => { let [wx,wy] = at( x, y, 0 ); P.pos.x = wx+0.5; P.pos.y = wy+0.5; P.yaw = 0; P.pitch = pitch*Math.PI/180; }' },
			{ expect: 'blockAt( 3, 4, -2 ) == \'NAPHTHA\' && blockAt( 11, 4, -1 ) == \'PITCH\' && blockAt( 3, 8, -1 ) == \'NAPHTHA_BURNING\' && blockAt( 11, 8, -1 ) == \'PITCH_BURNING\'', say: 'the pools and the burning strips laid' },
			{ expect: 'play.world.light.passes[ BlockType.NAPHTHA.index ] == 1 && play.world.light.passes[ BlockType.PITCH.index ] == 0 && play.world.blocksLight( ...at( 11, 4, -1 ) ) && !play.world.blocksLight( ...at( 3, 4, -1 ) )', say: 'light passes through naphtha, not through pitch (blocksLight)' },
			{ expect: 'play.world.levelAt( 0, ...at( 3, 4, -2 ) ) > 0 && play.world.levelAt( 0, ...at( 11, 4, -2 ) ) <= 1 && play.world.levelAt( 0, ...at( 11, 4, -1 ) ) <= 1', say: 'the lantern over the naphtha lights its pool to the bottom; over the pitch, the pitch stays dark (the box\'s own 1)' },
			{ expect: 'play.world.levelAt( 0, ...at( 3, 8, 0 ) ) >= 13 && play.world.levelAt( 0, ...at( 11, 8, 0 ) ) <= 9 && play.world.levelAt( 0, ...at( 11, 8, 0 ) ) >= 6', say: 'burning naphtha lights the air over it as a torch does, burning pitch about half that' },
			{ shot: 'pools' },
			{ expect: 'play.world.oilFlames.flames == 40', say: 'a sheet of five flames over each burning block, eight blocks' },
			{ do: 'look( 3, 0, -40 )' }, { shot: 'naphtha' },
			{ do: 'look( 7, 0, -40 )' }, { shot: 'water' },
			{ do: 'look( 11, 0, -40 )' }, { shot: 'pitch' },
			{ do: 'look( 4, 5, -25 )' }, { shot: 'burning-naphtha' },
			{ do: 'look( 11, 5, -25 )' }, { shot: 'burning-pitch' },
			// into each pool: one swims in it as in water, and sees its own fog
			{ do: '( ([x,y,z]) => { P.pos = new Vector( x+0.5, y+0.5, z ); P.velocity = new Vector( 0, 0, 0 ); P.yaw = Math.PI/2; P.pitch = 0; } )( at( 2, 3, -2 ) )' },
			{ run: 0.3 },
			{ shot: 'in-naphtha' },
			{ expect: 'P.inFluid && render.underwater === BlockType.NAPHTHA && render.fogNow() === render.fluidFogs.naphtha && render.fogNow().far == 3', say: 'in the naphtha: swimming, its amber fog at 3 blocks (the frame just drawn set it: index.html, drawGame)' },
			{ do: 'P.y0 = P.pos.x, P.forward = 1' }, { run: 0.5 }, { do: 'P.forward = 0' },
			{ expect: 'P.pos.x - P.y0 > 0.5', say: 'one swims through it' },
			// the lantern carried into each (World.floodLantern): it shines in naphtha, smothered in pitch
			{ do: 'play.lantern.lit = true' }, { run: 0.1 },
			{ expect: 'play.world.lantern && play.world.lantern.reach.filter( e => e > 0 ).length > 20', say: 'the lantern lit in the naphtha shines through it' },
			{ do: '( ([x,y,z]) => { P.pos = new Vector( x+0.5, y+0.5, z ); P.velocity = new Vector( 0, 0, 0 ); P.yaw = Math.PI/2; P.pitch = 0; } )( at( 10, 3, -2 ) )' },
			{ run: 0.3 },
			{ shot: 'in-pitch' },
			{ expect: 'P.inFluid && render.underwater === BlockType.PITCH && render.fogNow() === render.fluidFogs.pitch && render.fogNow().far == 1', say: 'in the pitch: its black fog at a block' },
			{ expect: 'play.world.getBlock( ...play.lanternCell ) === BlockType.PITCH && play.world.lantern.reach.filter( e => e > 0 ).length == 1', say: 'the lantern carried down into the pitch lights only its own block: smothered' },
			{ do: 'play.lantern.lit = false' }, { run: 0.1 },
		],
	};

	return {
		TestBoxes: TestBoxes,
	};
});
