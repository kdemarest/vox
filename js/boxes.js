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
				{ name: 'ooze', kind: 'sewer ooze', at: [10,12,0], activity: 'stand', hang: false },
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
		// Combat (Ken, 7 Dec 2026; design.md, "Combat"). The bare hand in Use mode punches for 1; a club
		// strikes for 1.2, no oftener than every 0.625 s; the third blow kills a 3 HP kobold, its boxes flying.
		'combat-club': {
			monsterSpeed: 0.01,	// all but still, so what moves it is the blow
			player: { at: [8,5], holding: 'club' },
			monsters: [ { name: 'kob', kind: 'kobold miner', at: [8,7], activity: 'stand' } ],
			watch: [ 'kob.hp', 'kob.pos.y', 'play.combat.bits.length' ],
			steps: [
				{ run: 0.2 },	// on its feet (a strike from the air is a jump's)
				{ do: 'keep.y0 = kob.pos.y, play.setUse(true), aimAt(kob), play.held = null, play.tap( 0, 0 )' },
				{ expect: 'kob.hp == 2', say: 'the bare hand punches for 1' },
				{ expect: 'play.combat.shakeNow() > 0', say: 'the view shakes' },
				{ run: 0.05 },
				{ expect: 'play.combat.bits.length > 0', say: 'bits burst from where it was struck' },
				{ do: 'play.held = play.thing( "club", 1 ), aimAt(kob), play.tap( 0, 0 )' },
				{ expect: 'kob.hp == 2', say: 'too soon: no second blow within 0.625 s' },
				{ run: 0.6 },
				{ expect: 'kob.pos.y > keep.y0 + 0.8 && kob.body.onGround', say: 'knocked back a block, in a hop' },
				{ do: 'aimAt(kob), play.tap( 0, 0 )' },
				{ expect: 'Math.abs( kob.hp - 0.8 ) < 1e-6', say: 'a club strikes for 1.2, once 0.625 s are gone' },
				{ run: 0.7 },
				{ do: 'P.pos.y = kob.pos.y - 2, P.pos.x = kob.pos.x, aimAt(kob), play.tap( 0, 0 )' },
				{ expect: 'kob.dead', say: 'the third blow kills it' },
				{ run: 0.1 },
				{ expect: 'play.combat.bits.length >= 8', say: 'its boxes fly apart' },
				{ run: 12 },
				{ expect: 'play.combat.bits.length == 0', say: 'and are gone' },
			],
		},
		// A rat struck dead leaves food (Ken: "let the rat continue to turn into food"); a war hammer, 1.5.
		'combat-rat-food': {
			player: { at: [8,5], holding: 'war hammer' },
			monsters: [ { name: 'rat', kind: 'giant rat', at: [8,7], activity: 'stand' } ],
			steps: [
				{ run: 0.2 },	// on its feet (a strike from the air is a jump's)
				{ do: 'play.setUse(true), aimAt(rat), play.tap( 0, 0 )' },
				{ expect: 'Math.abs( rat.hp - 1.5 ) < 1e-6', say: 'a war hammer strikes for 1.5' },
				{ run: 0.7 },
				{ do: 'P.pos.x = rat.pos.x, P.pos.y = rat.pos.y - 1.5, aimAt(rat), play.tap( 0, 0 )' },
				{ expect: 'rat.dead', say: 'two blows kill it' },
				{ expect: 'play.things.some( t => t.name == "food" )', say: 'it leaves food' },
			],
		},
		// Townsfolk take no harm (Ken, d2), but are knocked back.
		'combat-folk': {
			player: { at: [8,5], holding: 'club' },
			monsters: [ { name: 'man', kind: 'man', at: [8,7], activity: 'stand' } ],
			steps: [
				{ run: 0.2 },	// on its feet (a strike from the air is a jump's)
				{ do: 'play.setUse(true), aimAt(man), play.tap( 0, 0 )' },
				{ run: 0.6 },
				{ expect: 'man.hp == 3 && !man.dead', say: 'no harm' },
				{ expect: 'dist(man) > 2.6', say: 'but knocked back' },
			],
		},
		// A goblin's swing lands (no block): the player hops back about a block, and the view shakes more.
		'combat-goblin-swings': {
			player: { at: [8,5] },
			monsters: [ { name: 'gob', kind: 'goblin', at: [8,9] } ],
			watch: [ 'gob.pos.y', 'P.pos.y', 'gob.strike && gob.strike.phase' ],
			steps: [
				{ until: 'gob.strike', max: 15 },
				{ do: 'keep.y0 = P.pos.y' },
				{ until: 'play.combat.shakeNow() > 0.05', max: 4 },
				{ run: 0.5 },
				{ expect: 'P.pos.y < keep.y0 - 0.5', say: 'knocked back' },
			],
		},
		// An ooze isn't knocked back, and touching one trembles the view (Ken: "as long as that is happening
		// you suffer camera shake").
		'combat-ooze': {
			monsterSpeed: 0.01,	// all but still: what moves it is the blow
			player: { at: [8,5], holding: 'club' },
			monsters: [ { name: 'ooze', kind: 'sewer ooze', at: [8,7], activity: 'stand', hang: false } ],
			steps: [
				{ run: 0.2 },	// on its feet (a strike from the air is a jump's)
				{ do: 'keep.y0 = ooze.pos.y, play.setUse(true), aimAt(ooze), play.tap( 0, 0 )' },
				{ run: 0.5 },
				{ expect: 'Math.abs( ooze.pos.y - keep.y0 ) < 0.2', say: 'not knocked back' },
				{ do: 'P.pos.y = ooze.pos.y - 0.5' },
				{ run: 0.1 },
				{ expect: 'play.combat.shakeNow() > 0', say: 'its touch shakes the view' },
			],
		},
		// A fall of 5 blocks drops one to a crawl; a monster's fall of 5 costs it a point.
		'combat-falls': {
			size: [16,16,8],
			terrain: [ { from: [0,0,0], to: [15,7,5], mat: 'WALL' } ],
			player: { at: [8,4] },
			monsters: [ { name: 'kob', kind: 'kobold miner', at: [3,4], activity: 'stand' } ],
			steps: [
				{ do: 'P.pos.y += 4, kob.pos.y += 4' },
				{ until: 'P.onGround && P.pos.z < 7.5', max: 4 },
				{ run: 0.3 },
				{ expect: 'P.crawl', say: 'five blocks down, one sprawls' },
				{ expect: 'kob.hp == 2', say: 'and a kobold loses a point' },
			],
		},
		// A chomp (a giant slug, a beast: it fights once struck, panicked) is blocked by a tap while it
		// shivers; unblocked, its dart bites, and one is knocked back.
		'combat-chomp': {
			player: { at: [8,5], holding: 'club' },
			monsters: [ { name: 'slug', kind: 'giant slug', at: [8,7], activity: 'stand' } ],
			watch: [ 'slug.strike && slug.strike.form+" "+slug.strike.phase', 'dist(slug)', 'slug.want && slug.want.doing' ],
			every: 0.5,
			steps: [
				{ run: 0.2 },
				{ do: 'play.setUse(true), aimAt(slug), play.tap( 0, 0 )' },
				{ until: 'slug.strike && slug.strike.form == "chomp" && slug.strike.phase == "shiver"', max: 15 },
				{ do: 'aimAt(slug), monsters.tap( 0, 0 )' },
				{ expect: '!slug.strike && monsters.under( slug, "staggered", gameTime() )', say: 'a tap while it shivers blocks it' },
				{ until: 'slug.strike && slug.strike.form == "chomp" && slug.strike.phase == "dart"', max: 15 },
				{ until: 'play.combat.shakeNow() > 0.05', max: 1 },
			],
		},
		// A charge (a cave bear, struck, panicked): its feint left and right, then its run; it knocks one
		// down to a crawl (Ken: "if a charge hits you, and the monster is larger than small").
		'combat-charge': {
			player: { at: [8,3], holding: 'club' },
			monsters: [ { name: 'bear', kind: 'cave bear', at: [8,5], activity: 'stand' } ],
			watch: [ 'bear.strike && bear.strike.form+" "+bear.strike.phase', 'dist(bear)', 'bear.want && bear.want.doing' ],
			every: 0.5,
			steps: [
				{ run: 0.2 },
				{ do: 'play.setUse(true), aimAt(bear), play.tap( 0, 0 )' },
				{ until: 'bear.strike && bear.strike.form == "charge"', max: 15 },
				{ until: 'P.crawl', max: 5 },
			],
		},
		// A jump at a monster, meeting it in the air, pushes it back two blocks (its kind's share), and
		// one's own motion along the ground stops (Ken).
		'combat-jump-bump': {
			monsterSpeed: 0.01,
			player: { at: [8,4] },
			monsters: [ { name: 'kob', kind: 'kobold miner', at: [8,6], activity: 'stand' } ],
			watch: [ 'kob.pos.y', 'P.pos.y', 'P.halt' ],
			every: 0.1,
			steps: [
				{ run: 0.2 },
				{ do: 'keep.y0 = kob.pos.y, P.yaw = 0, P.jump = true, P.forward = 1, P.sprint = true' },
				{ until: 'P.halt', max: 1 },
				{ do: 'P.forward = 0, P.sprint = false' },
				{ until: 'P.onGround && kob.body.onGround', max: 2 },
				{ expect: 'kob.pos.y > keep.y0 + 1.6', say: 'it is pushed back two blocks' },
				{ expect: 'kob.pos.y - P.pos.y > 1.5', say: 'and one landed short of it' },
			],
		},
		// A strike from a jump: 1.5 times the damage, two blocks of shove, and 0.3 s more before the next.
		'combat-jump-strike': {
			monsterSpeed: 0.01,
			player: { at: [8,5], holding: 'war hammer' },
			monsters: [ { name: 'kob', kind: 'kobold miner', at: [8,7], activity: 'stand' } ],
			steps: [
				{ run: 0.2 },
				{ do: 'keep.y0 = kob.pos.y, P.jump = true' },
				{ run: 0.1 },
				{ do: 'play.setUse(true), aimAt(kob), play.tap( 0, 0 )' },
				{ expect: 'Math.abs( kob.hp - 0.75 ) < 1e-6', say: '1.5 times 1.5' },
				{ expect: 'Math.abs( play.combat.waitLeft() - 0.925 ) < 0.02', say: 'the next strike 0.3 s later' },
				{ run: 1 },
				{ expect: 'kob.pos.y > keep.y0 + 1.6', say: 'shoved two blocks' },
			],
		},
		// Crawling, one strikes half as fast (Ken).
		'combat-crawl-strike': {
			monsterSpeed: 0.01,
			player: { at: [8,5], holding: 'club' },
			monsters: [ { name: 'kob', kind: 'kobold miner', at: [8,7], activity: 'stand' } ],
			steps: [
				{ run: 0.2 },
				{ do: 'P.crawl = true, play.setUse(true), aimAt(kob), play.tap( 0, 0 )' },
				{ expect: 'Math.abs( play.combat.waitLeft() - 1.25 ) < 0.02', say: 'the next strike 1.25 s later' },
			],
		},
		// A cave spider climbs a wall four blocks up and waits; one below within four blocks, it leaps.
		// The flags of Ken's 8 Dec 2026 list, on the monsters (Senses): up its wall, a spider struck
		// anywhere falls off it (perch struckOff); a bat is stunned by a blow anywhere (stunnedAnywhere);
		// ghouls and skeletons can't be stunned (unstunned); the ooze climbs any wall (climbs 'any': its
		// Nav has holds up every wall's face), and a rock thrown into it sticks there (engulfs).
		'monster-flags': {
			size: [16,16,7],
			player: { at: [8,2] },
			terrain: [ { from: [0,12,0], to: [15,15,6], mat: 'WALL' } ],
			monsters: [ { name: 'sp', kind: 'cave spider', at: [8,10] }, { name: 'ooze', kind: 'sewer ooze', at: [3,8], activity: 'stand', hang: false }, { name: 'bat', kind: 'giant bat', at: [13,4], activity: 'stand' } ],
			steps: [
				{ expect: '!monsters.afflict( { kind: "ghoul", conditions: {} }, "stunned" ) && !monsters.afflict( { kind: "skeleton", conditions: {} }, "stunned" ) && !monsters.afflict( { kind: "skeleton warrior", conditions: {} }, "stunned" )', say: 'ghouls and skeletons can\'t be stunned' },
				{ expect: 'ooze.nav.climbs === "any" && ooze.body.perks.climbAny && Array.from( ooze.nav.wallSide ).filter( k => k >= 0 ).length > 20', say: 'the ooze\'s routes hold to any wall: many holds up the walls\' faces' },
				{ until: 'sp.perch && sp.perch.phase == "wait"', max: 20 },
				{ do: 'monsters.struck( sp, 0.01, 0, [ sp.pos.x, sp.pos.y, sp.pos.z + 0.1 ] )' }, { run: 0.1 },
				{ expect: '!sp.perch', say: 'a blow anywhere on the spider, up its wall, knocks it off' },
				{ do: 'keep.rocks0 = ooze.stuck.filter( t => t.name == "rock" ).length' },
				{ do: 'play.held = play.thing( "rock", 2 ), play.setUse( true ), keep.aim = (m,dz) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ m.pos.x-e[0], m.pos.y-e[1], m.pos.z+dz-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, P.pos.x = ooze.pos.x, P.pos.y = ooze.pos.y - 3, keep.aim( ooze, 0.2 ), play.tap( 0, 0 )' }, { run: 1.5 },
				{ expect: 'ooze.hp == 3 && ooze.stuck.filter( t => t.name == "rock" ).length == keep.rocks0 + 1 && play.stuck.includes( ooze.stuck[ ooze.stuck.length-1 ] )', say: 'a rock thrown into the ooze sticks in it, harming it not' },
			],
		},
		// What a monster carries stuck in it, and how long it's stopped (Ken, 8 Dec 2026): half the oozes are
		// made with a rock, gold, or rarely a tool stuck in their top half ("on their top half, not bottom");
		// killed, all of it falls where it died, lying about ("not fly to pack"); struck up a wall, an ooze lets
		// go half the time ("oozes also drop from the wall half the time when hit"); a bear's stun lasts half
		// as long ("bear stun lasts half as long").
		'monsters-carry': {
			size: [16,16,4],
			player: { at: [8,2] },
			monsters: [0,1,2,3,4,5,6,7,8,9,10,11].map( i => ( { name: 'oz'+i, kind: 'sewer ooze', at: [ 2 + (i%6)*2, 8 + Math.floor(i/6)*3 ], activity: 'stand', hang: false } ) ).concat( [ { name: 'bear', kind: 'cave bear', at: [14,4], activity: 'stand' } ] ),
			steps: [
				{ do: 'keep.oz = monsters.list.filter( m => m.kind == "sewer ooze" ), keep.with = keep.oz.filter( m => m.stuck.length )' },
				{ expect: 'keep.with.length >= 3 && keep.with.length <= 9 && keep.oz.every( m => m.stuck.length <= 1 )', say: 'about half are made with something stuck in them, one thing each' },
				{ expect: 'keep.with.every( m => { let s = m.stuck[0].stuck; return s.in.local[2] >= 0.12 - 1e-9 && play.stuck.includes( m.stuck[0] ) && [ "rock", "gold", "wrench", "pickaxe", "hammer", "crowbar" ].includes( m.stuck[0].name ); } )', say: 'a rock, gold or a tool, in its top half (the blob is 0.24 high)' },
				{ do: 'keep.m = keep.with[0], keep.t = keep.m.stuck[0], keep.pack = play.slots.filter( x => x ).length, monsters.burned( keep.m, 100, 0, 0, [ keep.m.pos.x, keep.m.pos.y, keep.m.pos.z ] )' }, { run: 1 },
				{ expect: 'keep.m.dead && !play.stuck.includes( keep.t ) && play.things.includes( keep.t ) && !keep.t.flight && Math.hypot( keep.t.at[0] - keep.m.pos.x, keep.t.at[1] - keep.m.pos.y ) < 0.6 && play.slots.filter( x => x ).length == keep.pack', say: 'killed, what was stuck in it falls where it died, lying about, not into the pack' },
				{ do: '( () => { keep.w = keep.oz.find( m => !m.dead ); keep.w.body.climb = { x: 1, y: 0 }; keep.n = 0; while( keep.w.body.climb && keep.n < 30 ) { monsters.struck( keep.w, 1, 0, [ keep.w.pos.x, keep.w.pos.y, keep.w.pos.z+0.1 ] ); ++keep.n; } } )()' },
				{ expect: '!keep.w.body.climb && keep.n < 30', say: 'up a wall, struck, it lets go (half the time)' },
				{ do: 'monsters.afflict( bear, "stunned" ), keep.t0 = gameTime()' },
				{ until: '!monsters.under( bear, "stunned", gameTime() )', max: 3 },
				{ expect: 'Math.abs( gameTime() - keep.t0 - 1 ) < 0.1', say: 'the bear comes to in a second, half the 2 s of a stun' },
			],
		},
		// The ooze up a sheer wall, three high, to food on its top (Ken, 8 Dec 2026: "ooze can climb anything").
		'ooze-climbs': {
			size: [16,16,6],
			player: { at: [2,2], food: 0 },
			terrain: [ { from: [6,9,0], to: [10,13,2], mat: 'WALL' } ],
			monsters: [ { name: 'ooze', kind: 'sewer ooze', at: [8,6], activity: 'stand', hang: false } ],
			watch: [ 'ooze.pos.x.toFixed(2)+","+ooze.pos.y.toFixed(2)+","+ooze.pos.z.toFixed(2)', 'ooze.want && ooze.want.doing', 'ooze.body.climb' ],
			every: 1,
			steps: [
				{ do: 'keep.f = play.thing( "food", 1 ), play.putDown( keep.f, play.fall( ( ([x,y,z]) => [ x+0.5, y+0.5, z+3.5 ] )( play.carving.worldPos( play.carving.boxCell( [ 8, 11, 0 ], "at" ) ) ) ) )' },
				{ until: 'up( ooze ) >= 3', max: 25 },
				{ expect: 'up( ooze ) >= 3', say: 'it climbs the sheer wall onto the top, to the food' },
			],
		},
		'combat-spider-perch': {
			size: [16,16,7],
			player: { at: [8,2] },
			terrain: [ { from: [0,12,0], to: [15,15,6], mat: 'WALL' } ],
			monsters: [ { name: 'sp', kind: 'cave spider', at: [8,10] } ],
			watch: [ 'sp.pos.x.toFixed(2)+","+sp.pos.y.toFixed(2)+","+sp.pos.z.toFixed(2)', 'sp.perch && sp.perch.phase', 'sp.strike && sp.strike.phase', 'sp.want && sp.want.doing' ],
			every: 0.5,
			steps: [
				{ until: 'sp.perch && sp.perch.phase == "wait"', max: 20 },
				{ expect: 'up(sp) >= 4', say: 'four blocks up its wall' },
				{ do: 'P.pos.y = sp.pos.y - 3.5, P.pos.x = sp.pos.x' },
				{ until: 'sp.strike && sp.strike.phase == "leap"', max: 6 },
				{ until: 'play.combat.shakeNow() > 0.05', max: 3 },
			],
		},
		// A weapon rack holding a club (Play.racksOf, as a dungeon's one armed rack): a tap within reach
		// takes it into the hand; a tap again, the rack is empty.
		'combat-rack': {
			player: { at: [8,6] },
			terrain: [ { from: [8,8,0], to: [8,8,1], mat: 'RACK' } ],
			monsters: [],
			steps: [
				{ run: 0.2 },
				{ do: 'keep.at = [ Math.floor( P.pos.x ), Math.floor( P.pos.y ) + 2, Math.floor( P.pos.z + 0.01 ) ], keep.g = play.carving.grid' },
				{ expect: 'play.world.getBlock( ...keep.at ) === BlockType.WEAPON_RACK && play.world.getBlock( keep.at[0], keep.at[1], keep.at[2]-1 ) !== BlockType.WEAPON_RACK', say: 'the rack\'s lower block, two ahead' },
				{ do: 'play.racks[ (keep.at[0]+keep.g.x0)+","+(keep.at[1]+keep.g.y0)+","+(keep.at[2]+keep.g.z0) ] = { name: "club", at: keep.at, drawn: null }, play.debugName = () => {}, play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ keep.at[0]+0.5-e[0], keep.at[1]+0.3-e[1], keep.at[2]+0.5-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }, play.tap( 0, 0 )' },
				{ run: 1 },
				{ expect: 'play.held && play.held.name == "club"', say: 'the club is in the hand' },
				{ expect: 'Object.keys( play.racks ).length == 0', say: 'the rack holds nothing now' },
				{ do: 'play.tap( 0, 0 )' },
				{ expect: 'play.noticeEl.textContent.includes( "empty" )', say: 'a tap again: the rack is empty' },
			],
		},
		// The ceiling ooze (Ken, 7 Dec 2026): it starts on the ceiling and never moves; its ceiling 6
		// or less over one's feet, it drops the moment one is under it, "Squelch!", and lands on one.
		'ooze-ceiling-near': {
			player: { at: [8,4] },
			monsters: [ { name: 'ooze', kind: 'sewer ooze', at: [8,10], activity: 'stand' } ],
			watch: [ 'ooze.pos.z', '!!ooze.hang' ],
			steps: [
				{ do: 'keep.at = [ ooze.pos.x, ooze.pos.y, ooze.pos.z ]' },
				{ expect: 'ooze.hang && up(ooze) == 4', say: 'on the ceiling, 4 up' },
				{ do: 'P.pos.x = ooze.pos.x + 1.2, P.pos.y = ooze.pos.y' },
				{ run: 3 },
				{ expect: 'ooze.hang && ooze.pos.x == keep.at[0] && ooze.pos.y == keep.at[1] && ooze.pos.z == keep.at[2]', say: 'a block off, it stays, unmoved' },
				{ do: 'P.pos.x = ooze.pos.x + 0.2' },
				{ run: 0.05 },
				{ expect: '!ooze.hang', say: 'under it, it drops' },
				{ until: 'ooze.body.onGround', max: 2 },
				{ run: 0.1 },
				{ expect: 'play.combat.shakeNow() > 0', say: 'onto one: its touch trembles the view' },
				{ expect: 'ooze.hp == 3', say: 'its fall harms it not' },
			],
		},
		// Higher than 6 over one's feet, it drops once one looks toward where it would land, 2 blocks or
		// more ahead: one sees it fall. Looking away, or under it, it stays.
		'ooze-ceiling-high': {
			size: [16,16,9],
			player: { at: [8,3] },
			monsters: [ { name: 'ooze', kind: 'sewer ooze', at: [8,10], activity: 'stand' } ],
			steps: [
				{ expect: 'ooze.hang && up(ooze) == 9', say: 'on the ceiling, 9 up' },
				{ do: 'P.yaw = Math.PI, P.pitch = 0' },
				{ run: 1 },
				{ expect: 'ooze.hang', say: 'looking away, it stays' },
				{ do: 'P.pos.x = ooze.pos.x, P.pos.y = ooze.pos.y, P.yaw = 0, P.pitch = 1.5' },
				{ run: 1 },
				{ expect: 'ooze.hang', say: 'under it, 9 up, it stays' },
				{ do: 'P.pos.y = ooze.pos.y - 6, P.yaw = 0, P.pitch = Math.atan2( 4.5 - P.getEyeHeight(), 6 )' },
				{ run: 0.05 },
				{ expect: '!ooze.hang', say: 'looking where it would land, it drops' },
			],
		},
		// Struck on its ceiling, it may drop (Ken, 8 Dec 2026, d9: "50% chance"; Senses ceiling.struckDrops),
		// though no weapon hurts it (Ken, 7 Dec 2026: "no weapon hurts ooze, nor hands. it's response is to
		// bobble its top a bit, and it is never knocked back"; Senses shrugs): struck till it drops, it
		// does within a few blows, unharmed by any.
		'ooze-ceiling-struck': {
			player: { at: [8,8], holding: 'club' },
			monsters: [ { name: 'ooze', kind: 'sewer ooze', at: [8,10], activity: 'stand' } ],
			steps: [
				{ run: 0.2 },
				{ do: 'P.pos.y = ooze.pos.y - 1.2, play.setUse(true), aimAt(ooze), play.tap( 0, 0 ), keep.blows = 1' },
				{ expect: 'ooze.hp == 3 && ooze.bobbleAt > 0', say: 'struck, unharmed, its top bobbling' },
				{ do: '( () => { while( ooze.hang && keep.blows < 20 ) { monsters.struck( ooze, 1, 0, [ ooze.pos.x, ooze.pos.y, ooze.pos.z ] ); keep.blows += 1; } } )()' },
				{ expect: 'ooze.hp == 3 && !ooze.hang && keep.blows < 20', say: 'struck again till it drops, it drops within 20 blows (half of them, on the whole), still unharmed' },
			],
		},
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
				{ expect: 'play.world.getBlock( 9, 9, 5 ) === BlockType.AIR && play.world.getBlock( 9, 9, 6 ).passable && Math.abs( play.liftOf( play.portcullises[0], gameTime() ) - ( 2 - 3/16 ) ) < 1e-9', say: 'up: risen through the wall over it, its points hanging under the lintel, the doorway passable' },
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
				{ expect: 'play.packRoot.querySelector( \'[data-place="0"]\' ).title != "dead flesh"', say: 'the square is empty till it lands (its title the slot\'s hint)' },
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
				{ do: 'play.menu.close(), play.dragHeld( { x: 300, y: 300, t: wallTime()*1000 }, 304, 302, 4 )' },
				{ expect: 'play.dragId === null', say: 'a few px from the hand is a tap so far: nothing drawn' },
				{ do: 'play.dragHeld( { x: 300, y: 300, t: wallTime()*1000 }, 200, 200, 4 )' },
				{ expect: 'play.dragId === 4 && play.dragPos.y == 200-64 && play.dragPos.scale == 1', say: 'dragged quick from the hand toward the pack, it draws 48 px across' },
				{ do: 'play.toPack( play.dragFrom() ), play.dragHide()' },
				{ expect: '!play.held && play.slots[0] && play.slots[0].name == "dead flesh" && play.flown[1].x == 200 && play.flown[1].y == 136', say: 'stowed, it flies to the pack from where it was drawn' },
				{ expect: 'document.querySelectorAll(".playFly").length == 1', say: 'one element for every drag, kept' },
				{ do: 'play.held = play.slots[0], play.slots[0] = null, play.dragAt( "deadFlesh", 10, 10, 48, 5 ), play.ev( play.handEl, "pointerdown", 300, 300 ), play.ev( play.handEl, "pointercancel", 300, 300 )' },
				{ expect: 'play.dragId === null && play.dragEl.style.display == "none"', say: 'a cancelled drag\'s picture is gone' },
				{ expect: '( () => { try { play.dragHeld( { x: 300, y: 300, t: wallTime()*1000 }, 300, 500, 4 ); } catch( e ) { return /no canvas/.test( e.message ); } } )()', say: 'dragged away from the pack, Node has no view to size it by, and says so' },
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
		// A space of a kind (K6; js/spaceKinds.js, SpaceKinds.maze; Ken, 11 Dec 2026: "a maze one block thick,
		// inside a Massive, raised six blocks above any floor ... the walk check proving it reachable and
		// solvable"; a floor only, no walls; 12 Dec 2026: "maybe we should just make the massive handle taking
		// already sized spaces"): the Massive crypt 2 with the maze one of the three spaces round its hub
		// (js/organizeMassive.js, MassiveDistricts), beside it. Its walk check passed (its way in and its heart
		// reached from the spawn); it stands six over its ground, the hub's floor's height, on its pillars; and the
		// body takes hold of its ladder by a tap (the game's way, Settings climbStart), climbs it from its ground,
		// and steps off onto its way in.
		'maze': {
			area: { kind: 'massive', plan: 'crypt', seed: 2, districts: [ 'maze', 'puzzle', 'water' ] },
			monsters: [],
			steps: [
				{ expect: 'play.carving.problems === null && play.carving.spaces.length == 1 && play.carving.spaces[0].kind == "maze" && play.carving.waypoints.some( w => w.what == "the maze\'s heart" )', say: 'the maze built beside the hub, and the walk check passed: its way in and its heart walked to from the spawn' },
				{ expect: '( s => s.box[2] - s.ladder.foot[2] + 1 == 6 )( play.carving.spaces[0] )', say: 'its floor\'s feet six blocks over its ground\'s, the hub\'s height' },
				{ do: '( (c,l) => { let [x,y,z] = c.worldPos( l.foot ), [tx,ty] = c.worldPos( l.top ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( tx-x, ty-y ); P.pitch = 0.3; } )( play.carving, play.carving.spaces[0].ladder )' },
				{ run: 0.2 },
				{ do: 'P.climbByTap = true, P.climbByPush = true, play.debugName = () => {}, play.rayAt = () => [ [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], [ Math.sin(P.yaw)*Math.cos(P.pitch), Math.cos(P.yaw)*Math.cos(P.pitch), Math.sin(P.pitch) ] ], play.tap( 0, 0 )' },
				{ expect: '!!P.climb', say: 'at the ladder\'s foot, facing it, a tap takes hold' },
				{ do: 'P.forward = 1' },
				{ until: '( (c,l) => { let [x,y,z] = c.worldPos( l.top ); return Math.floor( P.pos.x ) == x && Math.floor( P.pos.y ) == y && Math.abs( P.pos.z - z ) < 0.1; } )( play.carving, play.carving.spaces[0].ladder )', max: 10 },
				{ do: 'P.forward = 0' },
				{ run: 0.5 },
				{ expect: '( (c,l) => { let [x,y,z] = c.worldPos( l.top ); return Math.abs( P.pos.z - z ) < 0.1; } )( play.carving, play.carving.spaces[0].ladder )', say: 'up its ladder from its ground, and stepped off onto its way in, standing there' },
				{ do: '( (c,l) => { let [fx,fy] = c.worldPos( l.foot ), [x,y,z] = c.worldPos( l.top ), dx = x-fx, dy = y-fy; P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( dx, dy ); P.pitch = -0.5; } )( play.carving, play.carving.spaces[0].ladder )' },
				{ run: 0.3 },
				{ shot: 'maze' },
			],
		},
		// Rooms standing open (js/standingRoom.js; Ken, 12 Dec 2026: a Massive takes "nearly any room without a sheath
		// of wall"; furnishings left where a stone room has them, "just put the sconce there ... in midair"): the
		// Massive crypt 3 with a shrine, a library and a reservoir round its hub, each on its mass, built by the room
		// kit as a dungeon's are, its walls and ceiling off. Its walk check passed (each room walked to from the
		// spawn); the shot from over the hub's side, the shrine before one.
		'open-rooms': {
			area: { kind: 'massive', plan: 'crypt', seed: 3, districts: [ 'room:shrine', 'room:library', 'room:reservoir' ] },
			monsters: [],
			steps: [
				{ expect: 'play.carving.problems === null && [ "the shrine", "the library", "the reservoir" ].every( n => play.carving.waypoints.some( w => w.what == n ) )', say: 'the three rooms stood open round the hub, and the walk check passed: each walked to from the spawn' },
				{ do: '( (c,t) => { let R = t.rect, [ox,oy] = t.out, cx = R.x + R.w/2, cy = R.y + R.h/2, back = ( ox ? R.w : R.h )/2 + 9, [x,y,z] = c.worldPos( [ Math.floor( cx - ox*back ), Math.floor( cy - oy*back ), t.feet + 5 ] ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( ox, oy ); P.pitch = -0.45; } )( play.carving, play.carving.blueprint.districts[ "room:shrine" ] )' },
				{ shot: 'shrine' },
			],
		},
		'town-gate': {
			area: { kind: 'town', plan: 'crypt', seed: 1 },
			monsters: [],
			steps: [
				{ expect: 'areas.current.spec.kind == "town" && areas.list.length == 1 && play.carving.town.gates.map( g => g.plan ).join() == "crypt,sewer,cistern,cave,mines,deephall"', say: 'in the town, alone: no dungeon made yet; its six gates, one of each theme' },
				{ expect: 'play.carving.town.gates.every( g => play.world.getBlock( ...play.carving.worldPos( g.at ) ) === BlockType.TELEPORTER_BLUE )', say: 'each gate a blue teleporter' },
				{ expect: '( l => l.length >= 4 && l.length == play.carving.town.lanterns.length && l.every( t => t.lit && play.world.getBlock( ...t.glowAt ) === BlockType.LANTERN_GLOW ) )( play.things.filter( t => t.name == "lantern" ) )', say: 'lanterns lying lit by the doorways, each shining (Ken, 9 Dec 2026: "a bunch of lanterns just sitting around")' },
				{ do: '( g => { let [x,y,z] = play.carving.worldPos( g.front ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( -g.face[0], -g.face[1] ); P.forward = 1; } )( play.carving.town.gates[0] )' },
				{ until: 'areas.current.spec.kind == "dungeon"', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: 'areas.current.spec.plan == "crypt" && areas.current.spec.seed == gateSeed( 1, "crypt" ) && areas.list.length == 2', say: 'through the crypt gate: a crypt, made now, its seed fixed by the town and the theme' },
				{ expect: '( s => Math.hypot( P.pos.x - s[0] - 0.5, P.pos.y - s[1] - 0.5 ) < 0.6 )( play.carving.worldPos( play.carving.spawn ) )', say: 'arrived at the crypt\'s spawn' },
				{ expect: 'areas.previous === areas.list[0] && areas.previous.world !== play.world && P.areaUid == areas.current.uid && monsters.list.length > 0 && monsters.list.every( m => m.areaUid == areas.current.uid )', say: 'the town kept, its own world; the player and the crypt\'s monsters know the crypt\'s area' },
				{ expect: 'play.townSpot.gate == "crypt" && play.townSpot.town.seed == 1', say: 'the spot before the crypt gate kept' },
				{ expect: 'play.render.drawThings && play.render.drawShapes && play.things.some( t => t.name == "key" )', say: 'the crypt\'s things lying about drawn: its key on its plinth (Play.hookRender; Ken, 9 Dec 2026: "keys no longer appear on their plinths")' },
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
		// The region (js/organizeRegion.js; design.md, The region): the subterranean valley, seed 1. One arrives
		// before its gate to the town. Into its gate to the cave: the cave, made now, its seed fixed by the
		// region's and the gate's; its way out leads back to the valley, before that gate. Into the gate to the
		// town: a town that opens off the valley, with a gate back cut in its wall by its arrival; into that,
		// back in the valley before the town's gate, facing out of it.
		'region': {
			area: { kind: 'region', plan: 'cave', regionKind: 'subterraneanValley', seed: 1 },
			monsters: [],
			steps: [
				{ do: 'keep.walkIn = (g) => { let [x,y,z] = play.carving.worldPos( g.front ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( -g.face[0], -g.face[1] ); P.forward = 1; }, keep.t = play.carving.gates.find( g => g.to.kind == "town" ), keep.d = play.carving.gates.find( g => g.to.kind == "dungeon" && g.plan == "cave" )' },
				{ expect: 'areas.current.spec.kind == "region" && play.carving.gates.length >= 5 && keep.t && keep.d && play.carving.gates.every( g => [ 0, 1 ].every( dz => play.world.getBlock( ...( ([x,y,z]) => [ x, y, z+dz ] )( play.carving.worldPos( g.at ) ) ) === BlockType.TELEPORTER_BLUE ) )', say: 'in the valley: five gates or more, each a blue teleporter two high, one to a town and one to a cave' },
				{ expect: '( (s,w) => Math.hypot( P.pos.x - w[0] - 0.5, P.pos.y - w[1] - 0.5 ) < 0.6 && Math.hypot( s[0] - keep.t.front[0], s[1] - keep.t.front[1] ) <= 1.5 )( play.carving.spawn, play.carving.worldPos( play.carving.spawn ) )', say: 'arrived before the gate to the town' },
				{ do: 'P.pitch = -0.2' },
				{ run: 0.3 },
				{ shot: 'valley' },
				{ do: 'keep.walkIn( keep.d )' },
				{ until: 'areas.current.spec.kind == "dungeon"', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: 'areas.current.spec.plan == "cave" && areas.current.spec.seed == gateSeed( 1, keep.d.id ) && play.townSpot.town.kind == "region" && play.townSpot.gate == keep.d.id', say: 'through the gate to the cave: a cave, made now, its seed fixed by the valley\'s and the gate\'s; the spot before the gate kept' },
				{ do: '( (c,t) => { let f = t.facing, [x,y,z] = c.worldPos( [ t.at[0]+f.x, t.at[1]+f.y, t.at[2] ] ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.yaw = Math.atan2( -f.x, -f.y ); P.forward = 1; } )( play.carving, play.carving.townDoor )' },
				{ until: 'areas.current.spec.kind == "region"', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: 'areas.current === areas.list[0] && P.pos.x == play.townSpot.at[0] && P.pos.y == play.townSpot.at[1] && P.pos.z == play.townSpot.at[2]', say: 'the cave\'s way out: back in the valley, before the gate to the cave' },
				{ do: 'keep.walkIn( keep.t )' },
				{ until: 'areas.current.spec.kind == "town"', max: 5 },
				{ do: 'P.forward = 0, keep.r = play.carving.gates.find( g => g.id == "region" )' },
				{ expect: 'areas.current.spec.region.gate == keep.t.id && keep.r && keep.r.what == "the valley" && play.world.getBlock( ...play.carving.worldPos( keep.r.at ) ) === BlockType.TELEPORTER_BLUE', say: 'through the gate to the town: a town off the valley, with a blue teleporter back to it' },
				{ expect: '( (s,w) => Math.hypot( P.pos.x - w[0] - 0.5, P.pos.y - w[1] - 0.5 ) < 0.6 && Math.hypot( s[0] - keep.r.front[0], s[1] - keep.r.front[1] ) <= 1.5 )( play.carving.spawn, play.carving.worldPos( play.carving.spawn ) )', say: 'arrived in the town before its gate back' },
				{ run: 0.5 },
				{ do: 'keep.walkIn( keep.r )' },
				{ until: 'areas.current.spec.kind == "region"', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: '( (w) => areas.current === areas.list[0] && Math.abs( P.pos.x - w[0] - 0.5 ) < 0.01 && Math.abs( P.pos.y - w[1] - 0.5 ) < 0.01 && Math.abs( P.yaw - Math.atan2( keep.t.face[0], keep.t.face[1] ) ) < 0.01 )( play.carving.worldPos( keep.t.front ) )', say: 'into it: back in the valley, before the gate to the town, facing out of it' },
			],
		},
		// The fetch quest (Ken, 9 Dec 2026; js/quests.js, Mechanics.md "The loop: the first quest"). In the
		// home town its people stand about; a plain tap on one gives the quest (made 3 honey through the
		// crypt gate here); another has nothing to give; the giver asks "Do you have 3 honey?", and No
		// shuts it. The compass points to the gate, then hides in the crypt till one carries enough,
		// then points home; the honey lies in three rooms, not the entry's; back in town it points to
		// the giver, and Yes takes the honey and pays 10 gold. A golden beast is laid as one; the quest
		// is kept in the save.
		'quest-fetch': {
			area: { kind: 'town', plan: 'crypt', seed: 1 },
			monsters: [],
			steps: [
				{ expect: '( f => f.length == 8 && f.every( m => Senses[m.kind].folk && m.person.job != "child" ) )( monsters.list.filter( m => m.person ) )', say: 'eight of the town\'s grown-ups stand about, each its household\'s folk' },
				{ do: 'keep.f = monsters.list.filter( m => m.person ), keep.g = keep.f[0], P.pos.x = keep.g.pos.x - 2, P.pos.y = keep.g.pos.y, P.pos.z = keep.g.pos.z, play.setUse(false), aimAt(keep.g), play.tap( 0, 0 )' },
				{ expect: 'play.quests.quest && /Fetch me/.test( play.quests.line ) && play.quests.panelEl.style.display == "block"', say: 'a plain tap on one in reach: they give a quest, "Fetch me ..."' },
				{ do: 'keep.g = keep.f.find( m => m.person.h == play.quests.quest.giver[0] && m.person.p == play.quests.quest.giver[1] ), keep.o = keep.f.find( m => m !== keep.g ), play.quests.choose( "I\'ll go" ), Object.assign( play.quests.quest, { thing: "honey", count: 3, gate: "crypt" } ), keep.gold = play.gold' },
				{ run: 0.1 },
				{ expect: '( (t,g) => play.quests.compassShown && t && Math.abs( t[0] - g[0] - 0.5 ) < 0.01 && Math.abs( t[1] - g[1] - 0.5 ) < 0.01 )( play.quests.target(), play.carving.worldPos( play.carving.town.gates.find( g => g.plan == "crypt" ).front ) )', say: 'the compass shows, pointing to the crypt gate' },
				{ do: 'play.quests.talk( keep.o )' },
				{ expect: '/errand already/.test( play.quests.line ) && play.quests.quest.giver[0] == keep.g.person.h', say: 'another has nothing more to give: one errand at a time' },
				{ do: 'play.quests.choose( "OK" ), play.quests.talk( keep.g )' },
				{ expect: 'play.quests.line == "The "+keep.g.person.job+": \\"Do you have 3 honey?\\"" && play.quests.choices.map( c => c[0] ).join() == "Yes,No"', say: 'the giver again: "Do you have 3 honey?", Yes or No' },
				{ do: 'play.quests.choose( "No" )' },
				{ expect: 'play.quests.quest && play.quests.panelEl.style.display == "none"', say: 'No: it shuts, the quest still open' },
				{ do: 'areas.throughGate( play.carving.town.gates.find( g => g.plan == "crypt" ) )' },
				{ run: 0.1 },
				{ expect: '( h => h.length == 3 && new Set( h.map( t => t.at.join() ) ).size == 3 && h.every( t => !play.world.getBlock( ...t.at.map( Math.floor ) ).isFluid && !play.world.getBlock( Math.floor(t.at[0]), Math.floor(t.at[1]), Math.floor(t.at[2])-1 ).passable ) )( play.things.filter( t => t.name == "honey" ) ) && play.carving.questLaid == play.quests.quest.id', say: 'through the crypt gate: three honey lie on its floors' },
				{ expect: '!play.quests.compassShown', say: 'the compass hides in the crypt while one carries too few' },
				{ do: 'play.things.filter( t => t.name == "honey" ).forEach( t => play.take( t, gameTime() ) )' },
				{ run: 0.1 },
				{ expect: 'play.carriedCount( "honey" ) == 3 && play.quests.compassShown', say: 'all three taken: the compass shows, pointing home' },
				{ do: 'areas.toTown(), areas.throughGate( play.carving.town.gates.find( g => g.plan == "crypt" ) )' },
				{ run: 0.1 },
				{ expect: 'play.things.filter( t => t.name == "honey" ).length == 0', say: 'the crypt kept, entered again: the honey isn\'t laid twice' },
				{ do: 'areas.toTown()' },
				{ run: 0.1 },
				{ expect: '( (t,g) => t && t[0] == g.pos.x && t[1] == g.pos.y )( play.quests.target(), play.quests.giverHere() ) && play.quests.giverHere().person.h == keep.g.person.h', say: 'back in town, carrying enough: the compass points to the giver' },
				{ do: 'play.quests.talk( play.quests.giverHere() ), play.quests.choose( "Yes" )' },
				{ expect: 'play.gold == keep.gold + 10 && play.carriedCount( "honey" ) == 0 && play.quests.quest === null && /My thanks/.test( play.quests.line )', say: 'Yes: the honey taken, 10 gold paid, the quest done' },
				{ run: 0.1 },
				{ expect: '!play.quests.compassShown', say: 'no quest: no compass' },
				{ do: 'play.quests.choose( "OK" ), play.quests.talk( keep.f[2] ), play.quests.choose( "I\'ll go" ), keep.q = play.quests.toSave(), play.quests.fromSave( JSON.parse( JSON.stringify( keep.q ) ) )' },
				{ expect: 'JSON.stringify( play.quests.toSave() ) == JSON.stringify( keep.q ) && keep.q.giver[0] == keep.f[2].person.h', say: 'anyone gives the next; the quest kept in the save as it was' },
				{ do: 'areas.throughGate( play.carving.town.gates.find( g => g.plan == "sewer" ) ), keep.n = play.things.length, play.quests.lay( "golden owl", 1 )' },
				{ expect: 'play.things.length == keep.n + 1 && play.things[ keep.n ].name == "golden owl" && play.things[ keep.n ].count == 1', say: 'a golden beast laid as one' },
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
				{ expect: '( r => !r.eating && play.things.includes( r.boxFood ) && Math.hypot( r.pos.x - P.pos.x, r.pos.y - P.pos.y ) > 3 )( areas.list[0].monsters.list.find( m => m.boxFood ) )', say: 'in town: the food lies within the rat\'s keep of one, so it doesn\'t come for it' },
				{ do: '( r => { r.boxMark = [ r.pos.x, r.pos.y ]; } )( areas.list[0].monsters.list.find( m => m.boxFood ) ), P.yaw += Math.PI, P.forward = 1' },
				{ until: 'areas.current.spec.kind == "dungeon"', max: 5 },
				{ do: 'P.forward = 0' },
				{ expect: 'areas.previous === areas.list[0] && P.areaUid == areas.list[1].uid && areas.list[0].monsters.list.find( m => m.boxFood ).areaUid == areas.list[0].uid && !play.things.includes( areas.list[0].monsters.list.find( m => m.boxFood ).boxFood )', say: 'in the crypt: the town is the area left last, the rat its own; the town\'s food isn\'t among the crypt\'s things' },
				{ run: 5 },
				{ expect: '( r => r.eating && r.eating.thing === r.boxFood && Math.hypot( r.pos.x - r.boxMark[0], r.pos.y - r.boxMark[1] ) > 1 )( areas.list[0].monsters.list.find( m => m.boxFood ) )', say: 'meanwhile in town, unseen: the rat went to the food and is eating it' },
				{ do: 'areas.list[0].monsters.list.find( m => m.boxFood ).eating.until -= 118' },	// its two minutes of eating (EatTime), shortened for the box
				{ run: 1 },
				{ expect: '( r => !r.eating && !areas.list[0].state.things.includes( r.boxFood ) )( areas.list[0].monsters.list.find( m => m.boxFood ) )', say: 'its meal over, it has eaten it up: gone from the town\'s things, not the crypt\'s' },
				{ do: 'monsters.list.forEach( m => { m.body.pos.x = P.pos.x; m.body.pos.y = P.pos.y; m.body.pos.z = P.pos.z; m.angry = { at: null, calm: 1e9 }; } )' },
				{ until: 'monsters.list.some( m => m.strike )', max: 3 },
				{ do: 'play.boxHits = 0, ( n => { play.notice = (t) => { if( /Struck|Bitten/.test( t ) ) ++play.boxHits; n( t ); }; } )( play.notice ), play.toTown()' },
				{ expect: 'areas.previous === areas.list[1] && areas.list[1].monsters.list.every( m => !m.strike )', say: 'back in town: the crypt is the area left last, and every blow at one there ended as one left' },
				{ expect: '( r => Math.hypot( r.pos.x - r.boxMark[0], r.pos.y - r.boxMark[1] ) > 1 && !play.things.includes( r.boxFood ) )( areas.list[0].monsters.list.find( m => m.boxFood ) )', say: 'the town as it went on: the rat elsewhere, the food gone' },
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
				{ do: 'play.launch( play.fromHand(), [ P.pos.x + 4, P.pos.y + 2, P.pos.z ], null )' },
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
				{ expect: 'P.burns == 1 && traps.recoils == 1 && P.leap && P.leap.vy < 0 && play.hp == 4.5', say: 'lit on them: half a point at once, and the player is thrown back the way they came (Ken, 8 Dec 2026: "when a gout first turns on, it does half a point right away")' },
				{ expect: 'traps.dips == 1 && traps.dipAt == traps.list[0].litAt && traps.eyeDip < 0.01', say: 'the plate clicked under the player: the view starts to dip' },
				{ until: 'traps.eyeDip > 0.12', max: 0.15 },
				{ expect: 'Math.abs( gameTime() - traps.dipAt - 0.08 ) < 0.03 && traps.eyeDip <= 0.125', say: 'dipped an eighth of a block in about 0.08 s' },
				{ until: 'traps.eyeDip == 0', max: 0.5 },
				{ expect: 'Math.abs( gameTime() - traps.dipAt - 0.33 ) < 0.03', say: 'eased back over about 0.25 s: the view is at the eye again' },
				{ until: '!P.leap && P.onGround', max: 1.5 },
				{ expect: 'Math.abs( Math.hypot( P.pos.x - traps.recoilFromX, P.pos.y - traps.recoilFromY ) - 1.4 ) < 0.25 && P.pos.y < traps.list[0].y - 1 && Math.abs( P.pos.x - traps.list[0].x - 0.5 ) < 0.05', say: 'landed about 1.4 blocks back, off the plate, on the side they came from' },
				{ expect: '!traps.list[0].pressed && traps.list[0].flaming && P.burns == 1 && play.hp == 4.5', say: 'off it: the plate is up, the flame burns on; the throw carried them out unburned' },
				{ shot: 'flame' },	// from where they landed: the flame over the plate's nozzle
				{ run: 1 },
				{ expect: 'traps.list[0].flaming && gameTime() - traps.list[0].leftAt > 1.5', say: 'still burning 1.5 s after the weight left' },
				{ until: '!traps.list[0].flaming', max: 1 },
				{ expect: 'Math.abs( gameTime() - traps.list[0].leftAt - 2 ) < 0.1 && play.world.getBlock( traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ) === BlockType.AIR', say: 'out 2 s after, its light gone' },
				{ do: 'P.pos.y = traps.list[0].y - 6.5' },	// back, so the rat doesn't flee
				{ do: 'rat.pos.x = traps.list[0].x + 0.5, rat.pos.y = traps.list[0].y + 0.5, rat.home = [ traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ]' },
				{ run: 0.1 },
				{ expect: 'traps.on( traps.list[0], rat.body )', say: 'the rat stands on the plate (it ambles off soon after)' },
				{ expect: '!traps.list[0].pressed && !traps.list[0].flaming && traps.list[0].clicks == 1', say: 'the rat is too small: nothing' },
				{ do: 'rat.pos.x -= 4, rat.home = [ rat.home[0]-4, rat.home[1], rat.home[2] ]' },
				{ do: 'ghoul.pos.x = traps.list[0].x + 0.5, ghoul.pos.y = traps.list[0].y + 0.5, ghoul.home = [ traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ], ghoul.hp = 8' },
				{ until: 'traps.list[0].clicks == 2', max: 0.5 }, 
				{ expect: 'traps.on( traps.list[0], ghoul.body ) && traps.list[0].pressed && traps.list[0].flaming && ghoul.hp == 7.5 && ghoul.body.burns == 1', say: 'the ghoul, tall, fires it: Click!, the flame; half a point as it lights' },
				{ run: 0.5 },
				{ expect: 'ghoul.hp == 7.5', say: 'spared its burning a moment, as one thrown back would be' },
				{ do: 'ghoul.hp = 1000, keep.hp = ghoul.hp' }, { run: 1 },	// it would die in under a second: hardy, to watch the rate and keep the plate down
				{ expect: 'Math.abs( keep.hp - ghoul.hp - 10 ) <= 0.5 && traps.inFlame( traps.list[0], ghoul.body ) && traps.list[0].flaming && traps.recoils == 1', say: 'the ghoul stays in the flame and burns, 10 hp a second; it is not thrown back' },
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
				{ do: 'ghoul.hp = 2' }, { until: 'ghoul.dead', max: 0.3 },
				{ expect: 'ghoul.dead', say: 'the ghoul, mindless, stood in it and burned till it died' },
				{ expect: 'play.noticeEl.textContent == \'The ghoul is dead\'', say: 'its burns tell no one (Ken: "anyone can look over and see the x being burned"): the last notice is its death' },
			],
		},
		// What weighs the wall spear's button down (Ken, 8 Dec 2026: "filled flasks weigh 4 gold, so not enough
		// to trigger the spear trap. empty flasks are one gold"): all lying on it together, in gold.
		'spear-weights': {
			size: [16,16,6],
			terrain: [ { from: [6,4,0], to: [6,15,5], mat: 'WALL' }, { from: [10,4,0], to: [10,15,5], mat: 'WALL' } ],
			player: { at: [8,3], food: 0 },
			monsters: [],
			things: [ { trap: 'wall spear', at: [8,10], wall: [2,0] } ],
			steps: [
				{ do: 'window.onButton = (name,n) => play.putDown( play.thing( name, n ), [ traps.list[0].x+0.5, traps.list[0].y+0.5, traps.list[0].z+1 ] )' },
				{ do: 'onButton( "flask of water", 1 )' }, { run: 0.6 },
				{ expect: '!traps.list[0].out', say: 'a full flask, 4 gold\'s weight: not enough' },
				{ do: 'onButton( "empty flask", 5 )' }, { run: 0.6 },
				{ expect: '!traps.list[0].out', say: 'and five empty, 5 more: 9, not enough' },
				{ do: 'onButton( "gold", 1 )' }, { run: 0.6 },
				{ expect: 'traps.list[0].out', say: 'a gold piece more, 10: the spears shoot out' },
			],
		},
		// What weighs the button down is taken back while the spears are out (Ken, 8 Dec 2026: "I put a heavy
		// object on the trigger for a spear trap, and then I could no longer remove that heavy object ... you
		// need to be able to pick up whatever it is that's on the spear trap trigger").
		'spear-take': {
			size: [16,16,6],
			terrain: [ { from: [6,4,0], to: [6,15,5], mat: 'WALL' }, { from: [10,4,0], to: [10,15,5], mat: 'WALL' } ],
			player: { at: [8,8], face: 0, food: 0 },
			monsters: [],
			things: [ { trap: 'wall spear', at: [8,10], wall: [2,0] } ],
			steps: [
				{ do: 'keep.food = play.thing( "food", 2 ), play.putDown( keep.food, [ traps.list[0].x+0.5, traps.list[0].y+0.5, traps.list[0].z+1 ] )' }, { run: 0.6 },
				{ expect: 'traps.list[0].out', say: 'two food on the button: the spears shoot out' },
				{ do: 'play.debugName = () => {}, play.rayAt = () => { let b = P, e = [ b.pos.x, b.pos.y, b.pos.z + b.getEyeHeight() ], c = play.middle( keep.food, gameTime() ), d = [ c[0]-e[0], c[1]-e[1], c[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }, play.tap( 0, 0 )' },
				{ run: 0.5 },
				{ expect: '!play.things.includes( keep.food )', say: 'tapped from beside the spears, the food is taken' },
				{ do: 'play.putDown( keep.food = play.thing( "food", 2 ), [ traps.list[0].x+0.5, traps.list[0].y+0.5, traps.list[0].z+1 ] ), play.food = 0, ( ([wx,wy,wz]) => { P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); } )( play.carving.worldPos( play.carving.boxCell( [ 7, 6, 0 ], \'at\' ) ) )' }, { run: 0.6 },
				{ do: 'play.tap( 0, 0 )' }, { run: 1.2 },
				{ do: 'play.tap( 0, 0 )' }, { run: 0.5 },
				{ expect: '!play.things.includes( keep.food )', say: 'from four blocks off and to the side: a leap beside the spears, then a tap takes it' },
				{ run: 1.6 },
				{ expect: '!traps.list[0].out', say: 'and the spears go back in' },
			],
		},
		// A gout already burning (Ken, 8 Dec 2026: "if you walk into or jump over a gout that is ALREADY on you
		// do not jump back, but it does 10 damage a second in 0.05 second increments. deadly. jumping over a
		// gout that is on does move the player through the damage area above it"): lit by no one, walked
		// into, it burns and doesn't throw; leapt over, it burns for the time one's in its flame.
		'gout-on': {
			player: { at: [8,4], face: 0, food: 0 },
			monsters: [],
			things: [ { trap: 'fire gout', at: [8,8] } ],
			steps: [
				{ run: 0.2 },
				{ do: 'window.light = () => { let tr = traps.list[0], pl = tr.plates[0]; tr.kind.press( traps, tr, pl, false, gameTime() ); }, light()' }, { run: 0.1 },
				{ expect: 'traps.list[0].flaming && P.burns == 0 && play.hp == 5', say: 'lit, no one in it' },
				{ do: 'P.pos.x = traps.list[0].x + 0.5, P.pos.y = traps.list[0].y - 0.45, P.forward = 1, keep.r = traps.recoils' },
				{ until: 'traps.inFlame( traps.list[0], P )', max: 1 }, { do: 'keep.in = gameTime(), keep.hp = play.hp' },
				{ run: 0.2 },
				{ expect: 'traps.recoils == keep.r && !P.leap && Math.abs( ( keep.hp - play.hp ) - 10*( gameTime() - keep.in ) ) <= 0.6 && play.hp < 3.5', say: 'walked into it: no throw back, 10 hp a second, in pieces' },
				{ do: 'P.forward = 0, play.hp = play.healTo = 5, P.pos.y = traps.list[0].y - 1.6, P.velocity = new Vector( 0, 0, 0 ), light()' }, { run: 0.3 },
				{ do: 'keep.hp = play.hp, keep.r = traps.recoils, P.leapTo( 0, 3.2, 0 )' },
				{ until: '!P.leap && P.onGround', max: 2 },
				{ expect: 'P.pos.y > traps.list[0].y + 1 && traps.recoils == keep.r && play.hp < keep.hp && play.hp > 0', say: 'leapt over it, through its flame: burned for the time in it, not thrown back' },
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
			things: [ { trap: 'fireball shooter', at: [8,13,1], face: [0,-1], aims: 'target' } ],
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
				{ expect: 'Math.abs( gameTime() - traps.list[0].leftAt - 1 ) < 0.1 && !traps.bars.has( traps.list[0].x, traps.list[0].y, traps.list[0].z+1 ) && !traps.list[0].down', say: 'the spears go back 1 s after the weight left' },
				{ do: 'traps.gold = play.thing( \'gold\', 10 ), play.launch( traps.gold, [ traps.list[0].x + 0.5, traps.list[0].y + 0.5, traps.list[0].z + 1 ], null )' },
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
				{ do: 'P.forward = 0, traps.food = play.thing( \'food\', 1 ), play.launch( traps.food, [ traps.list[0].x + 0.5, traps.list[0].y + 0.5, traps.list[0].z + 1 ], null )' },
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
				{ do: 'traps.food2 = play.thing( \'food\', 1 ), play.launch( traps.food2, [ traps.list[0].x + 0.5, traps.list[0].y + 0.5, traps.list[0].z + 1 ], null )' },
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
				{ expect: '[ traps.owl, traps.plug2 ].every( t => Math.floor( t.at[0] ) == traps.list[0].wx - 1 && Math.floor( t.at[1] ) == traps.list[0].wy && Math.abs( t.at[2] - traps.list[0].wz ) < 0.01 && !( t.flight && play.flying( t.flight, gameTime() ) ) ) && P.stabs == traps.mark + 1', say: 'both dropped to the floor by the wall; the player on the button struck' },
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
				{ do: 'play.debugName = () => {}, play.fly = (sprite,from,to,k,done) => done(), play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], m = play.middle( play.things[0], gameTime() ), d = [ m[0]-e[0], m[1]-e[1], m[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }' },
				{ do: 'play.nameAt( 0, 0 )' },
				{ expect: 'play.tapped == "giant rat"', say: 'the rat in front of the food: the rat is named, not the food or the floor' },
				{ do: 'rat.name = "Squeaky", play.nameAt( 0, 0 )' },
				{ expect: 'play.tapped == "Squeaky the giant rat"', say: 'one with a name of its own: its name and its kind' },
				{ do: 'rat.body.pos.y += 5, play.nameAt( 0, 0 )' },
				{ expect: 'play.tapped == "food ×3"', say: 'the rat out of the way: the food, and how many' },
				{ do: 'play.rayAt = () => [ [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], [ 0, 0, -1 ] ], play.nameAt( 0, 0 )' },
				{ expect: '/^[A-Z_]+ \\(\\d+,\\d+,\\d+\\)$/.test( play.tapped )', say: 'the floor: the block\'s type and where, as before' },
				{ do: 'P.pos.x = play.things[0].at[0] - 1.5, play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], m = play.middle( play.things[0], gameTime() ), d = [ m[0]-e[0], m[1]-e[1], m[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }, play.tap( 0, 0 )' },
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
				{ expect: 'sightsList.length >= 10 && [ "gates", "market", "inn", "park", "saltworks" ].every( w => sightsList.some( s => s.what.includes( w ) ) )', say: 'the town\'s sights: its gates, market, inn, park, saltworks and more' },
				{ expect: 'sightsMiss.length == 0', say: 'each one seen well from where one lands (a notice names any not)' },
				{ do: 'Sights.go( play, sightsList.find( s => s.what.includes( "saltworks" ) ) ), window.sightsAt = [ P.pos.x, P.pos.y, P.pos.z ]' },
				{ run: 1 },
				{ expect: 'P.onGround && Math.hypot( P.pos.x - sightsAt[0], P.pos.y - sightsAt[1], P.pos.z - sightsAt[2] ) < 0.05', say: 'at the saltworks, standing still on the ground a second on' },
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
				// The light slot (Ken, 7 Dec 2026: "a regular inventory slot that only light giving objects can
				// occupy. Therefore it is holdable in hand"): a tap on the light slot puts it out, and lights it
				// again, where it is (Ken, 8 Dec 2026: "tapping a lantern in the light slot toggles its litstate,
				// but only a swipe moves it to hand"); a swipe (takeFromPack) takes it into the hand, still lit;
				// a tap on its slot then puts it out; stowed, it goes back to the light slot.
				{ do: 'play.menu.show( "main" ), window.tapEl = (el) => { for( let type of [ "pointerdown", "pointerup" ] ) { let e = new document.defaultView.Event( type ); Object.assign( e, { clientX: 5, clientY: 5, pointerId: 9, pointerType: "touch" } ); el.dispatchEvent( e ); } }, window.lightEl = () => play.packRoot.querySelector( ".packLight" ), keep.slot = +lightEl().dataset.place' },
				{ expect: 'lightEl().classList.contains( "lit" ) && play.slots[keep.slot] === play.lantern', say: 'the lantern in the light slot, its rim gold, lit' },
				{ do: 'tapEl( lightEl() )' }, { run: 0.3 },
				{ expect: 'play.slots[keep.slot] === play.lantern && !play.held && !play.lantern.lit && here() == 0', say: 'a tap on the light slot puts it out, there: it stays in its slot' },
				{ do: 'tapEl( lightEl() )' }, { run: 0.3 },
				{ expect: 'play.slots[keep.slot] === play.lantern && !play.held && play.lantern.lit && here() == 8', say: 'another lights it again, still in its slot' },
				{ do: 'play.takeFromPack( keep.slot, lightEl() )' }, { run: 0.6 },
				{ expect: 'play.held === play.lantern && play.lantern.lit && !play.slots[keep.slot] && here() == 8', say: 'a swipe takes it into the hand, still lit, still shining' },
				{ do: 'tapEl( lightEl() )' }, { run: 0.2 },
				{ expect: '!play.lantern.lit && here() == 0 && play.world.lantern === null', say: 'a tap on its slot again puts it out, its light gone' },
				{ expect: 'play.toSave().held.lit === false', say: 'the saved game keeps it out' },
				{ do: 'play.toPack()' }, { run: 0.6 },
				{ expect: 'play.slots[keep.slot] === play.lantern && !play.held', say: 'stowed, it goes back to the light slot' },
				{ expect: '( () => { let t = play.thing( "rock", 1 ); play.held = t; let plan = play.packPlan( t ); play.held = null; return !plan.some( ([i]) => i == keep.slot ); } )()', say: 'a rock never goes in the light slot' },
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

	// The light's falloff (js/world.js, LightCurve; Ken, 7 Dec 2026: "a range 3 light start at brightness
	// 5, and a range 7 at 10, and like that, with non linear falloff from the center"; "a scalar that can
	// make even a 3 range light start at 1.0 in its center", Renderer.lightGain): in an unlit hall, white
	// lights of range 3, 7 and 15 on the floor, far enough apart that none reaches another's; each seen
	// as the curve has it, then with the lights' gain at its most, then with the unlit black (Renderer.unlit).
	TestBoxes['light-falloff'] = {
		size: [88,9,4], light: 0, monsters: [],
		player: { at: [4,1], face: [4,4], pitch: -30 },
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.look = (x,y,pitch) => { let [wx,wy] = at( x, y, 0 ); P.pos.x = wx+0.5; P.pos.y = wy+0.5; P.yaw = 0; P.pitch = pitch*Math.PI/180; }' },
			{ do: 'window.lights = [ [ 4, 3 ], [ 15, 7 ], [ 40, 15 ] ], lights.forEach( ([x,l]) => { let i = play.world.index( ...at( x, 4, 0 ) ); play.world.light.carried.set( i, [ l, l, l ] ); play.world.relight( i ); } ), ( (i) => { play.world.light.carried.set( i, [ 15, 12, 7 ] ); play.world.relight( i ); } )( play.world.index( ...at( 71, 4, 0 ) ) )' },	// and a warm one, a large font's colour
			{ expect: 'lights.every( ([x,l]) => play.world.levelAt( 0, ...at( x, 4, 0 ) ) == l && play.world.levelAt( 0, ...at( x+l, 4, 0 ) ) == 0 )', say: 'each light its range: its level in its cell, none at its range\'s end' },
			// How a level shows on the screen, as BrightenSource has it, at the default brightness, with the lights' gain and the unlit as shown.
			{ do: 'window.shown = (light,gain=1,unlit=LightUnlit) => brightenShown( light, { brightness: LightBrightness, lightGain: gain, unlit: unlit }, [0,0,0] ), window.show = (l,gain,unlit) => shown( [ LightCurve[l], LightCurve[l], LightCurve[l] ], gain, unlit )[0], window.way = (l,gain) => ( show(l,gain) - show(0,1) ) / ( 1 - show(0,1) )' },
			{ expect: 'Math.abs( show(0,1) - ( LightFloor + (1-LightFloor)*LightAmbient ) ) < 1e-9 && Math.abs( show(15,1) - 1 ) < 1e-9', say: 'unlit shows as it did; a range 15 light\'s middle full' },
			{ expect: 'way(3,1) > 0.3 && way(3,1) < 0.45 && way(7,1) > 0.55 && way(7,1) < 0.7', say: 'a range 3 light\'s middle about a third of the way from unlit to full, a range 7\'s about two thirds' },
			{ expect: '[...Array(15).keys()].every( l => show(l+1,1) > show(l,1) ) && show(1,1) - show(0,1) > show(15,1) - show(14,1)', say: 'brighter each level up, and it falls faster toward a light\'s edge than near its middle' },
			{ expect: 'show(3,LightGainMost) > 0.999 && show(3,LightGainMost,0) > 0.999 && show(2,LightGainMost,0) < 0.999 && Math.abs( show(0,LightGainMost) - show(0,1) ) < 1e-9', say: 'at the gain\'s most a range 3 light\'s middle shows full, even with the unlit black, and the unlit as it was' },
			{ expect: 'Math.abs( show(0,1) - LightUnlit ) < 1e-9 && Math.abs( show(0,1,0.1) - 0.1 ) < 1e-9 && show(0,1,0) == 0 && show(7,1,0) > 0.65 && show(15,1,0) > 0.9', say: 'the unlit shows as set (0.35 as it was, 0.1, black), and with it black a range 7 light\'s middle keeps most of its brightness, a range 15\'s nearly full' },
			// A light keeps its colour to its edge (lightOfLevels; Ken, 7 Dec 2026, d2), and the gain keeps it too (d1).
			{ do: 'window.warm = d => lightOfLevels( ...[ 15, 12, 7 ].map( l => Math.max( 0, l-d ) ), [0,0,0] ), window.hue = c => ( c[1]-LightCurve[0] )/( c[0]-LightCurve[0] )' },
			{ expect: '[ 0, 4, 8, 12 ].every( d => Math.abs( hue( warm(d) ) - hue( warm(0) ) ) < 1e-9 ) && play.world.levelAt( 2, ...at( 71+8, 4, 0 ) ) == 0', say: 'a warm light\'s green to its red the same at its middle and 4, 8 and 12 blocks out, where its blue no longer reaches' },
			{ expect: '( c => c[0] > 0.999 && c[1] < 0.99 && c[2] < c[1] )( shown( warm(4), LightGainMost ) )', say: 'at the gain\'s most the warm light\'s red is full and its green and blue stay under it: not yellow' },
			{ do: 'look( 4, 1, -30 )' }, { shot: 'range-3' },
			{ do: 'look( 15, 0, -25 )' }, { shot: 'range-7' },
			{ do: 'look( 40, 0, -20 )' }, { shot: 'range-15' },
			{ do: 'render.lightGain = LightGainMost, look( 4, 1, -30 )' }, { shot: 'range-3-most' },
			{ do: 'look( 15, 0, -25 )' }, { shot: 'range-7-most' },
			{ do: 'look( 40, 0, -20 )' }, { shot: 'range-15-most' },
			{ do: 'look( 71, 0, -20 )' }, { shot: 'warm-most' },
			{ do: 'render.lightGain = 1' }, { shot: 'warm' },
			{ do: 'render.unlit = 0, look( 4, 1, -30 )' }, { shot: 'range-3-black' },
			{ do: 'look( 15, 0, -25 )' }, { shot: 'range-7-black' },
			{ do: 'look( 40, 0, -20 )' }, { shot: 'range-15-black' },
			{ do: 'render.unlit = LightUnlit' },
		],
	};

	// The bees (js/bees.js; js/oilLights.js, its hives; Ken, 7 Dec 2026: "make the bees"; "lets make the bees
	// bigger, baseball or softball sized. bigger hives too. seeing a floor to ceiling hive on a wall would
	// be cool"), in a dark box, a glowing mushroom the only light: a hive of one block hung under the
	// ceiling and one three blocks long, as a cave's (Carving.hangHives); one on the back wall from the
	// floor to the ceiling, facing out; a town park's kept hive, two high (Town.shells); and a hive hung
	// under a low roof, in reach. Checks each block is its piece's, that every hive's bees are drawn
	// when one looks, that every bee keeps within its hive's reach all along its path and a wall's
	// hive's in front of its wall, and that one walks under the hung hive; then combs taken one tap
	// each (Play.takeComb; Ken: "1 wax and 1 honey per comb, and the comb changes visuals but doesn't
	// vanish"), the low hive's three and a comb of the wall's foot, the bees still round them; shots.
	let HiveB = (key,side) => OilBlocks[ key.replace( /([A-Z])/g, '_$1' ).toUpperCase() ][ side || 'FRONT' ];
	// A kept hive's honey (Ken, 11 Dec 2026: "tapping a kept hive collects honey, which respawns in, I dont
	// know, however long it respawns in valheim"; js/oilLights.js, KeptHoney: Valheim's one every 20
	// minutes, 4 at most): never tapped, a tap takes 4; then none, saying when; 20 minutes of the game's
	// clock later, one; long after, 4 again, no more.
	TestBoxes['kept-honey'] = {
		size: [8,8,4], light: 15, monsters: [],
		player: { at: [4,2], face: [4,5] },
		terrain: [ { from: [4,4,0], mat: KeptHive.cells[0].blocks.FRONT }, { from: [4,4,1], mat: KeptHive.cells[1].blocks.FRONT } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), play.fly = (sprite,from,to,k,done) => done(), play.debugName = () => {}, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (a,t) => a + t.count, 0 ), window.aim = (x,y,z) => { play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], m = at( x, y, z ), d = [ m[0]+0.5-e[0], m[1]+0.5-e[1], m[2]+0.5-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, ( ([x,y,z]) => { P.pos = new Vector( x+0.5, y+0.5, z ); } )( at( 4, 3, 0 ) ), aim( 4, 4, 1 )' },
			{ do: 'play.tap( 0, 0 )' },
			{ expect: 'has( "honey" ) == 4', say: 'never tapped, it holds 4: all taken' },
			{ do: 'play.tap( 0, 0 )' },
			{ expect: 'has( "honey" ) == 4 && play.noticeEl.textContent.startsWith( "No honey yet; more in about 20 minutes" )', say: 'then none, and it says when' },
			{ do: 'clock.advance( 1200 ), aim( 4, 4, 0 ), play.tap( 0, 0 )' },
			{ expect: 'has( "honey" ) == 5', say: '20 minutes of the game\'s clock later, one more (its foot tapped: the hive\'s, as its top)' },
			{ do: 'clock.advance( 1200*10 ), play.tap( 0, 0 )' },
			{ expect: 'has( "honey" ) == 9', say: 'long after, 4: no more than it holds' },
		],
	};
	TestBoxes['bees'] = {
		size: [14,10,5], light: 1, monsters: [],
		player: { at: [7,1], face: [7,6], pitch: 8 },
		terrain: [
			{ from: [4,6,4], mat: HiveB( 'hiveHang' ) },
			{ from: [7,4,4], mat: HiveB( 'hiveHangTop' ) }, { from: [7,4,3], mat: HiveB( 'hiveHangMid' ) }, { from: [7,4,2], mat: HiveB( 'hiveHangFoot' ) },
			{ from: [10,9,0], mat: HiveB( 'hiveWallFoot' ) }, { from: [10,9,1], to: [10,9,3], mat: HiveB( 'hiveWallMid' ) }, { from: [10,9,4], mat: HiveB( 'hiveWallTop' ) },
			{ from: [12,6,0], mat: KeptHive.cells[0].blocks.FRONT }, { from: [12,6,1], mat: KeptHive.cells[1].blocks.FRONT },
			{ from: [2,8,0], mat: OilPieces.glowshroom.cells[0].blocks.FRONT },
			{ from: [11,1,3], to: [13,3,3], mat: 'WALL' },		// a low roof, a hive under it in reach
			{ from: [12,2,2], mat: HiveB( 'hiveHang' ) },
		],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.look = (x,y,pitch,yaw) => { let [wx,wy] = at( x, y, 0 ); P.pos.x = wx+0.5; P.pos.y = wy+0.5; P.yaw = yaw || 0; P.pitch = pitch*Math.PI/180; }, window.hiveB = (key,side) => OilBlocks[ key.replace( /([A-Z])/g, "_$1" ).toUpperCase() ][ side || "FRONT" ]' },
			{ expect: 'blockAt( 4, 6, 4 ) == hiveB( "hiveHang" ) && blockAt( 7, 4, 3 ) == hiveB( "hiveHangMid" ) && blockAt( 10, 9, 0 ) == hiveB( "hiveWallFoot" ) && blockAt( 10, 9, 2 ) == hiveB( "hiveWallMid" ) && blockAt( 10, 9, 4 ) == hiveB( "hiveWallTop" ) && blockAt( 12, 6, 1 ) == KeptHive.cells[1].blocks.FRONT', say: 'the hung hives, the wall\'s from floor to ceiling, the kept hive two high' },
			{ shot: 'hives' },
			{ expect: 'play.world.bees.hives.length == 11 && play.world.bees.drawn == 120', say: 'every hive block\'s bees drawn: the hung ones\' 18 and 9+9+12, the wall\'s 8 a block, the kept one\'s 14, the low one\'s 18' },
			{ do: 'window.beesFar = ( () => { let b = play.world.bees, out = [ 0, 0, 0 ], worst = 0, behind = 0; for( let h of b.hives ) for( let k=0 ; k<h.bees.n ; ++k ) for( let t=0 ; t<600 ; t+=0.37 ) { b.place( h, k, t, out ); let c = [ h.x + h.bees.at[0]/16, h.y + h.bees.at[1]/16, h.z + h.bees.at[2]/16 ]; worst = Math.max( worst, Math.hypot( out[0]-c[0], out[1]-c[1] ) - h.bees.reach, Math.abs( out[2]-c[2] ) - h.bees.reach ); if( h.bees.out && ( out[0]-c[0] )*h.bees.out[0] + ( out[1]-c[1] )*h.bees.out[1] < -1e-6 ) behind++; } return [ worst, behind ]; } )()' },
			{ expect: 'beesFar[0] <= 0.3', say: 'every bee keeps within its hive\'s reach (a wobble\'s more at most) all along its path, ten minutes of it' },
			{ expect: 'beesFar[1] == 0', say: 'a wall hive\'s bees keep to the room\'s side of it, never in the rock behind' },
			{ do: 'look( 10, 4, 18 )' }, { shot: 'wall' },
			{ do: 'look( 6, 1, 22 )' }, { shot: 'hung' },
			{ do: 'look( 12, 3, -2 )' }, { shot: 'kept' },
			// under the hung hive: it's passable, four blocks up, over one's head
			{ do: '( ([x,y,z]) => { P.pos = new Vector( x+0.5, y+0.5, z ); P.velocity = new Vector( 0, 0, 0 ); P.yaw = Math.PI/2; P.pitch = 0; P.forward = 1; } )( at( 2, 6, 0 ) )' },
			{ until: 'P.pos.x > at( 6, 6, 0 )[0] + 0.5', max: 3 },
			{ do: 'P.forward = 0' },
			{ expect: 'P.pos.z < at( 2, 6, 0 )[2] + 0.1', say: 'walked under the hung hive, on the floor all the way' },
			// the low hive's combs, tapped from beside it
			{ do: 'play.fly = (sprite,from,to,k,done) => done(), window.stand = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }, window.aim = (x,y,z) => { play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], m = at( x, y, z ), d = [ m[0]+0.5-e[0], m[1]+0.5-e[1], m[2]+0.5-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (a,t) => a + t.count, 0 ), stand( 12, 1 ), aim( 12, 2, 2 )' },
			{ do: 'play.tap( 0, 0 )' },
			{ expect: 'blockAt( 12, 2, 2 ) == hiveB( "hiveHangTwo" ) && has( "wax" ) == 1 && has( "honey" ) == 1', say: 'a tap takes a comb: a wax and a honey, and the hive has two full combs left, the taken one drawn emptied' },
			{ do: 'play.tap( 0, 0 ), play.tap( 0, 0 )' },
			{ expect: 'blockAt( 12, 2, 2 ) == hiveB( "hiveHangEmpty" ) && has( "wax" ) == 3 && has( "honey" ) == 3', say: 'three taps, three combs: three wax and three honey, every comb emptied and still there' },
			{ do: 'play.tap( 0, 0 )' },
			{ expect: 'has( "wax" ) == 3 && has( "honey" ) == 3 && play.noticeEl.textContent == "The combs are emptied"', say: 'an emptied hive gives nothing more, and says so' },
			{ expect: 'play.world.bees.hives.some( h => h.x == at( 12, 2, 2 )[0] && h.y == at( 12, 2, 2 )[1] )', say: 'its bees go on round it, harmless' },
			// a comb of the wall's hive, its foot, from in front of it
			{ do: 'stand( 10, 7 ), aim( 10, 9, 0 ), play.tap( 0, 0 )' },
			{ expect: 'blockAt( 10, 9, 0 ) == hiveB( "hiveWallFootTwo" ) && blockAt( 10, 9, 1 ) == hiveB( "hiveWallMid" ) && has( "wax" ) == 4 && has( "honey" ) == 4', say: 'a tap on the wall\'s hive takes a comb of the block tapped, still facing out from the wall; the block over it keeps its combs' },
			{ do: 'look( 9, 3, 22, Math.PI/2 )' }, { shot: 'taken' },
			{ do: 'look( 10, 6, -10 )' }, { shot: 'wall-foot' },
		],
	};

	// A hive hidden in the rock (js/play.js, Hidden; Carving.hangHives; Ken, 7 Dec 2026: "an opening into
	// a wall, and you see bees go in and out. if you tap the wall, it crumbles away revealing hive. for
	// now that just means it vanishes"): a wall of rock across the back, and in it a column five high
	// that hides a wall hive, its face the rock's but for the bees' hole a block up. Checks the hole and
	// its bees, which go in and out of it and keep in front of the wall; a tap on the rock over it, in
	// reach, crumbles the whole column away to the hive behind, the hole's bees gone and the hive's
	// come; a tap then takes a comb as on any hive. Shots before and after.
	TestBoxes['bee-hole'] = {
		size: [9,6,5], light: 1, monsters: [],
		player: { at: [4,1], face: [4,4], pitch: 5 },
		terrain: [
			{ from: [0,5,0], to: [8,5,4], mat: 'WALL' },
			{ from: [4,5,1], mat: HiveB( 'hiveHole' ) },
			{ from: [1,4,0], mat: OilPieces.glowshroom.cells[0].blocks.FRONT },
		],
		hidden: [ { what: 'a wild hive', cells: [ 0, 1, 2, 3, 4 ].map( z => ( { at: [ 4, 5, z ], block: HiveB( z == 0 ? 'hiveWallFoot' : z == 4 ? 'hiveWallTop' : 'hiveWallMid' ) } ) ) } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.hiveB = (key,side) => OilBlocks[ key.replace( /([A-Z])/g, "_$1" ).toUpperCase() ][ side || "FRONT" ], window.stand = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); P.yaw = 0; P.pitch = 0.1; }, window.aim = (x,y,z) => { play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], m = at( x, y, z ), d = [ m[0]+0.5-e[0], m[1]+0.5-e[1], m[2]+0.5-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (a,t) => a + t.count, 0 ), play.fly = (sprite,from,to,k,done) => done()' },
			{ expect: 'blockAt( 4, 5, 1 ) == hiveB( "hiveHole" ) && blockAt( 4, 5, 2 ) == blockAt( 3, 5, 2 ) && blockAt( 4, 5, 0 ) == blockAt( 3, 5, 0 )', say: 'the hole in the rock, and over and under it the wall\'s own rock' },
			{ shot: 'hole' },
			{ expect: 'play.world.bees.hives.length == 1 && play.world.bees.drawn == 7', say: 'the hole\'s bees drawn' },
			{ do: 'window.doorWay = ( () => { let b = play.world.bees, h = b.hives[0], out = [ 0, 0, 0 ], c = [ h.x + h.bees.at[0]/16, h.y + h.bees.at[1]/16, h.z + h.bees.at[2]/16 ], least = 9, most = 0, behind = 0; for( let k=0 ; k<h.bees.n ; ++k ) for( let t=0 ; t<300 ; t+=0.13 ) { b.place( h, k, t, out ); let d = Math.hypot( out[0]-c[0], out[1]-c[1], out[2]-c[2] ); least = Math.min( least, d ); most = Math.max( most, d ); if( ( out[0]-c[0] )*h.bees.out[0] + ( out[1]-c[1] )*h.bees.out[1] < -1e-6 ) behind++; } return [ least, most, behind ]; } )()' },
			{ expect: 'doorWay[0] < 0.1 && doorWay[1] > 1.2 && doorWay[1] <= 2.4*1.2 && doorWay[2] == 0', say: 'its bees go into the hole and out of it, out over a block from it, and never into the rock' },
			{ do: 'stand( 4, 3 ), aim( 4, 5, 2 ), play.tap( 0, 0 )' },
			{ expect: '[ 0, 1, 2, 3, 4 ].every( z => blockAt( 4, 5, z ) == hiveB( z == 0 ? "hiveWallFoot" : z == 4 ? "hiveWallTop" : "hiveWallMid" ) ) && play.noticeEl.textContent == "The rock crumbles away: a wild hive"', say: 'a tap on the rock crumbles the whole column away: the hive behind it, floor to ceiling, the hole gone too' },
			{ expect: 'has( "wax" ) == 0 && !Object.keys( play.hiddenAt ).length', say: 'finding it takes nothing, and nothing is hidden there now' },
			{ do: 'P.yaw = 0, P.pitch = 0.15' }, { shot: 'revealed' },
			{ expect: 'play.world.bees.hives.length == 5 && play.world.bees.drawn == 40', say: 'the hive\'s bees, round each of its blocks; the hole\'s are gone with it' },
			{ do: 'aim( 4, 5, 1 ), play.tap( 0, 0 )' },
			{ expect: 'blockAt( 4, 5, 1 ) == hiveB( "hiveWallMidTwo" ) && has( "wax" ) == 1 && has( "honey" ) == 1', say: 'a tap then takes a comb, as on any hive' },
		],
	};

	// The oils as matter (Ken, 6 Dec 2026: "a block of oil is much like a block of water - one can swim
	// in it, but its fog hues motor oil amber, at its own 3 block configurable fog distance. this is
	// Naphtha. also there is dark black oil ... a configurable fog distance of 1 block, called Pitch ...
	// Pitch acts like a solid block for light and shadows. both have a very glossy surface look.
	// Naphtha burns full torch bright ... Pitch half as bright"): a naphtha pool two deep (x 2..5), a
	// water one (x 7..8) for its sheen, a pitch pool two deep (x 10..13), a lantern hung over each oil;
	// along y 8 a strip of burning naphtha and one of burning pitch, a block deep.
	// Lamps (Ken, 8 Dec 2026: "tapping a light source in the world, whether it's a candle or something
	// else, always puts it out or relights it"; js/oilLights.js, Lamps): candles, a font on the wall, a
	// lantern hung and a bowl, each tapped out and lit again; a vent and the glowing mushrooms aren't
	// lamps. Light 0: the lamps' own light is all there is.
	TestBoxes['lamps'] = {
		size: [12,10,5], light: 0, monsters: [],
		player: { at: [6,3], face: 0, food: 0 },
		terrain: [ { from: [1,7,0], to: [10,7,4], mat: 'WALL' },
			{ from: [2,5,0], mat: OilPieces.candles.cells[0].blocks.FRONT }, { from: [6,6,1], mat: OilPieces.oilFontSmall.cells[0].blocks.FRONT },
			{ from: [8,4,2], mat: OilPieces.oilLantern.cells[0].blocks.FRONT }, { from: [10,3,0], mat: OilPieces.oilBowl.cells[0].blocks.FRONT },
			{ from: [10,6,1], mat: OilPieces.ventAmberUp.cells[0].blocks.FRONT }, { from: [9,5,0], mat: OilPieces.glowshroom.cells[0].blocks.FRONT } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ), window.aim = (x,y,z) => { let b = blockAt( x, y, z ), n = b.tapBox || [ 0, 1, 0, 1, 0, 1 ], m = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ m[0]+(n[2]+n[3])/2-e[0], m[1]+(n[4]+n[5])/2-e[1], m[2]+(n[0]+n[1])/2-e[2] ], l = Math.hypot( ...d ); return [ e, d.map( v => v/l ) ]; }; }, window.lightAt = (x,y,z) => play.world.levelAt( 0, ...at( x, y, z ) ), window.stand = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			// a plain tap passes a lamp by (Ken, 8 Dec 2026: "a regular tap just isn't the right idea")
			{ do: 'stand( 3, 3 ), keep.lit = lightAt( 2, 5, 0 ), aim( 2, 5, 0 ), play.tap( 0, 0 )' }, { run: 0.5 },
			{ expect: 'blockAt( 2, 5, 0 ).id == OilPieces.candles.cells[0].blocks.FRONT', say: 'a plain tap on the candles: still lit' },
			{ do: 'stand( 3, 3 ), play.setUse( true ), aim( 2, 5, 0 ), play.tap( 0, 0 )' }, { run: 0.5 },
			{ expect: 'blockAt( 2, 5, 0 ).id == OilPieces.candlesSpent.cells[0].blocks.FRONT && !blockAt( 2, 5, 0 ).light && /put out the candles/.test( play.noticeEl.textContent ) && lightAt( 2, 5, 0 ) < keep.lit', say: 'candles tapped: put out, spent candles, the place darker' },
			{ do: 'play.tap( 0, 0 )' }, { run: 0.5 },
			{ expect: 'blockAt( 2, 5, 0 ).id == OilPieces.candles.cells[0].blocks.FRONT && /light the candles/.test( play.noticeEl.textContent ) && lightAt( 2, 5, 0 ) == keep.lit', say: 'tapped again: lit, as bright as before' },
			{ do: 'stand( 6, 4 ), aim( 6, 6, 1 ), play.tap( 0, 0 )' },
			{ expect: '!blockAt( 6, 6, 1 ).light && !blockAt( 6, 6, 1 ).flames && blockAt( 6, 6, 1 ).relightsTo == OilPieces.oilFontSmall.cells[0].blocks.FRONT', say: 'the font on the wall: out, no flame' },
			{ do: 'play.tap( 0, 0 )' },
			{ expect: 'blockAt( 6, 6, 1 ).id == OilPieces.oilFontSmall.cells[0].blocks.FRONT', say: 'and lit' },
			{ do: 'stand( 7, 3 ), aim( 8, 4, 2 ), play.tap( 0, 0 )' },
			{ expect: '!blockAt( 8, 4, 2 ).light && !blockAt( 8, 4, 2 ).glowMask && /lantern/.test( play.noticeEl.textContent )', say: 'the lantern hung over one: out, its glass dark' },
			{ do: 'stand( 10, 1 ), aim( 10, 3, 0 ), play.tap( 0, 0 )' },
			{ expect: '!blockAt( 10, 3, 0 ).light && blockAt( 10, 3, 0 ).relightsTo == OilPieces.oilBowl.cells[0].blocks.FRONT', say: 'the bowl: out' },
			{ do: 'stand( 10, 4 ), aim( 10, 6, 1 ), play.tap( 0, 0 )' },
			{ expect: 'blockAt( 10, 6, 1 ).id != OilPieces.ventAmberUp.cells[0].blocks.FRONT && !blockAt( 10, 6, 1 ).fire && /Put out/.test( play.noticeEl.textContent )', say: 'a vent isn\'t a lamp, but the hand puts it out, as a fire' },
			{ do: 'stand( 8, 3 ), aim( 9, 5, 0 ), play.tap( 0, 0 )' },
			{ expect: 'blockAt( 9, 5, 0 ).id == OilPieces.glowshroom.cells[0].blocks.FRONT && blockAt( 9, 5, 0 ).light', say: 'nor the glowing mushrooms' },
			// out of reach: too far, as any use
			{ do: 'stand( 2, 1 )' }, { run: 0.3 },
			{ do: 'keep.was = blockAt( 8, 4, 2 ).id, aim( 8, 4, 2 ), play.tap( 0, 0 )' }, { run: 0.3 },
			{ expect: 'blockAt( 8, 4, 2 ).id == keep.was && /Too far/.test( play.noticeEl.textContent )', say: 'the lantern hung, from afar: too far' },
		],
	};

	// Oil thrown (Ken, 8 Dec 2026): a flask of naphtha or pitch on an open fire bursts out in a gout, from the
	// fire's middle toward where it met it (a candle, the bowl, lava; never the lantern, behind its glass);
	// on a monster it soaks it, harming nothing, and soaked, touching a flame, it burns 6 s for 2 points.
	TestBoxes['oil'] = {
		size: [16,12,5], monsterSpeed: 0.01,
		player: { at: [3,2], face: 0, food: 0 },
		terrain: [ { from: [1,9,0], to: [14,9,4], mat: 'WALL' },
			{ from: [3,6,0], mat: OilPieces.candles.cells[0].blocks.FRONT }, { from: [8,6,0], mat: OilPieces.oilBowl.cells[0].blocks.FRONT },
			{ from: [12,6,2], mat: OilPieces.oilLantern.cells[0].blocks.FRONT } ],
		monsters: [ { name: 'r1', kind: 'giant rat', at: [6,7], activity: 'stand' }, { name: 'r2', kind: 'giant rat', at: [9,3], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ), window.aim = (x,y,z) => { let b = blockAt( x, y, z ), n = b.tapBox || [ 0, 1, 0, 1, 0, 1 ], m = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ m[0]+(n[2]+n[3])/2-e[0], m[1]+(n[4]+n[5])/2-e[1], m[2]+(n[0]+n[1])/2-e[2] ], l = Math.hypot( ...d ); return [ e, d.map( v => v/l ) ]; }; }, window.stand = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }, keep.gouts = 0, ( g0 => { play.fire.gout = (w,a,d) => { keep.gouts += 1; keep.way = d; return g0( w, a, d ); }; } )( play.fire.gout.bind( play.fire ) )' },
			{ do: 'stand( 3, 2 ), play.held = play.thing( "flask of naphtha", 3 ), play.setUse( true ), aim( 3, 6, 0 ), play.tap( 0, 0 )' }, { run: 0.1 },
			{ expect: 'play.held.count == 2 && keep.gouts == 0', say: 'thrown at the candles in Use mode: one flask in the air' },
			{ run: 1.2 },
			{ expect: 'keep.gouts == 1 && keep.way[1] < -0.5 && /bursts into flame/.test( play.noticeEl.textContent ) && !play.things.some( t => t.name == "flask of naphtha" ) && blockAt( 3, 6, 0 ).light', say: 'a gout out of the candles, back toward where it met them, the flask gone, the candles still lit' },
			{ do: 'keep.hp = r1.hp, play.fire.gout( play.world, ( c => [ c[0]+0.5, c[1]+0.5, c[2]+0.3 ] )( at( 4, 7, 0 ) ), [ 1, 0, 0 ] )' }, { run: 0.6 },
			{ expect: 'r1.hp == keep.hp - 0.5 && !play.fire.goutsLive', say: 'a gout passing through a rat burns it once, as burning oil does; half a second, and it\'s gone' },
			{ do: 'stand( 9, 1 ), play.held = play.thing( "flask of pitch", 2 ), keep.hp2 = r2.hp, keep.col = monsters.boxesOf( r2 )[0].color[0], aimAt( r2 ), play.tap( 0, 0 )' }, { run: 0.8 },
			{ expect: 'r2.conditions.oiled !== undefined && r2.hp == keep.hp2 && play.held.count == 1 && /soaking it/.test( play.noticeEl.textContent )', say: 'pitch on a rat: it\'s soaked, unharmed' },
			{ expect: '( u => { delete r2.conditions.oiled; let c = monsters.boxesOf( r2 )[0].color[0]; r2.conditions.oiled = u; return monsters.boxesOf( r2 )[0].color[0] < 0.6 * c; } )( r2.conditions.oiled )', say: 'and drawn darker' },
			{ do: 'r2.body.pos = new Vector( ...( c => [ c[0]+0.5, c[1]+0.5, c[2] ] )( at( 8, 6, 0 ) ) )' }, { run: 0.2 },
			{ expect: 'r2.conditions.burning !== undefined && r2.conditions.oiled === undefined && monsters.aflame.includes( r2 ) && /catches fire/.test( play.noticeEl.textContent )', say: 'soaked, at the bowl\'s flame: it catches' },
			{ do: 'r2.body.pos = new Vector( ...( c => [ c[0]+0.5, c[1]+0.5, c[2] ] )( at( 10, 3, 0 ) ) ), keep.hp2 = r2.hp' }, { run: 6.3 },
			{ expect: 'Math.abs( r2.hp - ( keep.hp2 - 2 ) ) < 1e-9 && monsters.aflameNow( gameTime() ).length == 0', say: 'six seconds burning: two points, then out' },
			{ do: 'r2.body.pos = new Vector( ...( c => [ c[0]+0.5, c[1]+0.5, c[2] ] )( at( 8, 6, 0 ) ) ), keep.hp2 = r2.hp' }, { run: 1 },
			{ expect: 'r2.conditions.burning === undefined || gameTime() > r2.conditions.burning', say: 'unsoaked, a flame doesn\'t light it again' },
			// The lantern: its flame behind glass. Thrown at by hand (a drag), the flask lands whole.
			{ do: 'r2.body.pos = new Vector( ...( c => [ c[0]+0.5, c[1]+0.5, c[2] ] )( at( 14, 3, 0 ) ) ), play.setUse( false ), stand( 12, 3 ), play.held = play.thing( "flask of naphtha", 1 ), aim( 12, 6, 2 ), play.throwAt( 0, 0 )' }, { run: 1.5 },
			{ expect: 'keep.gouts == 2 && play.things.some( t => t.name == "flask of naphtha" )', say: 'at the lantern: no gout, the flask lies whole' },
			{ do: 'stand( 8, 3 ), play.held = play.thing( "flask of naphtha", 1 ), aim( 8, 6, 0 ), play.throwAt( 0, 0 )' }, { run: 2.5 },
			{ expect: 'keep.gouts == 3', say: 'thrown by hand at the bowl: a gout' },
			{ do: '( ([x,y,z]) => play.world.setBlock( x, y, z-1, BlockType.LAVA ) )( at( 5, 3, 0 ) ), stand( 3, 1 ), play.held = play.thing( "flask of naphtha", 1 ), aim( 5, 3, -1 ), play.throwAt( 0, 0 )' }, { run: 2.5 },
			{ expect: 'keep.gouts == 4 && keep.way[2] > 0', say: 'thrown into lava: a gout, up out of it' },
		],
	};

	// Empty flasks lying about (Ken, 8 Dec 2026: "make them something that appears both on tables and
	// bookshelves"): in a crypt with bookcases, some on a bookcase's upper shelf, resting on it, inside its cell;
	// and lanterns (Ken, 9 Dec 2026), a fifth of what's on shelves.
	// Every plain block digs, in any area (Ken, 11 Dec 2026: "lets just make all plain blocks diggable"):
	// crypt 3's wall beside the spawn, struck its strikes with a pickaxe, is gone; past it, rock (the
	// area's beyond: js/compose.js, Volume), not air; the grid's edge bedrock, never dug.
	TestBoxes['dig-dungeon'] = {
		area: { kind: 'dungeon', plan: 'crypt', seed: 3 }, monsters: [],
		steps: [
			{ run: 0.3 },
			{ do: 'window.W = ( () => { let w = play.world, p = P.pos; for( let r=1 ; r<8 ; ++r ) for( let [dx,dy] of [ [1,0], [-1,0], [0,1], [0,-1] ] ) { let x = Math.floor( p.x ) + dx*r, y = Math.floor( p.y ) + dy*r, z = Math.floor( p.z ) + 1, b = w.getBlock( x, y, z ); if( !b.passable ) return b.digs && b.digs.tools.pickaxe ? { x: x, y: y, z: z, block: b, n: [ -dx, -dy, 0 ], past: [ x+dx, y+dy, z ] } : null; } return null; } )()' },
			{ expect: 'W && W.block.digs.tools.pickaxe', say: 'a wall near the spawn a pickaxe digs' },
			{ do: '( play.held = play.thing( "pickaxe", 1 ), Array.from( { length: W.block.digs.strikes }, () => play.dig( W ) ) )' },
			{ expect: 'play.world.getBlock( W.x, W.y, W.z ) === BlockType.AIR', say: 'dug out in its strikes' },
			{ expect: '!play.world.getBlock( ...W.past ).passable', say: 'past it, rock, not air' },
			{ expect: '( c => { let g = c.grid, [x,y,z] = c.worldPos( [ g.x0, g.y0, g.z0 ] ); return play.world.getBlock( x, y, z ) === BlockType.BEDROCK && BlockType.BEDROCK.digs === null; } )( play.carving )', say: 'the grid\'s edge bedrock, never dug' },
		],
	};
	TestBoxes['flasks-found'] = {
		area: { kind: 'dungeon', plan: 'crypt', seed: 3 }, monsters: [],
		steps: [
			{ do: 'keep.shelf = play.things.filter( t => ( t.name == "empty flask" || t.name == "lantern" ) && play.world.getBlock( ...t.at.map( Math.floor ) ).rests ), keep.table = play.things.filter( t => t.name == "empty flask" && t.pose && t.pose.flat ), play.notice( "shelves "+keep.shelf.length+", tables "+keep.table.length+", bookcases "+Object.values( play.carving.layout.rooms ).reduce( (n,r) => n + r.dress.props.filter( p => p.name == "BOOKSHELF" ).length, 0 ) )' },
			{ expect: 'keep.shelf.length > 0 && keep.shelf.every( t => Math.abs( t.at[2] - Math.floor( t.at[2] ) - 8.5/16 ) < 1e-6 )', say: 'flasks and lanterns on bookcases, each on its upper shelf' },
		],
	};

	// The gout and a monster burning, as they show (shots), in Ocular.
	TestBoxes['oil-look'] = {
		size: [12,12,5], monsterSpeed: 0.01, light: 4,
		player: { at: [6,2], face: 0, food: 0, pitch: -10 },
		terrain: [ { from: [1,9,0], to: [10,9,4], mat: 'WALL' }, { from: [6,7,0], mat: OilPieces.oilBowl.cells[0].blocks.FRONT } ],
		monsters: [ { name: 'rat', kind: 'giant rat', at: [3,6], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), keep.burst = null, ( g0 => { play.fire.gout = (w,a,d) => { keep.burst = gameTime(); return g0( w, a, d ); }; } )( play.fire.gout.bind( play.fire ) )' },
			{ do: '( m => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ m[0]+0.5-e[0], m[1]+0.3-e[1], m[2]+0.7-e[2] ], l = Math.hypot( ...d ); return [ e, d.map( v => v/l ) ]; }; } )( at( 6, 7, 0 ) ), play.held = play.thing( "flask of naphtha", 1 ), play.throwAt( 0, 0 )' },
			{ until: 'keep.burst', max: 3 }, { run: 0.2 },
			{ shot: 'gout' },
			{ do: '( ([x,y,z]) => { P.pos = new Vector( x+3.5, y+0.5, z ); P.yaw = -Math.PI/2; } )( at( 6, 6, 0 ) ), play.held = play.thing( "flask of naphtha", 1 ), play.throwAt( 0, 0 ), keep.burst = null' },
			{ until: 'keep.burst', max: 3 }, { run: 0.15 },
			{ shot: 'gout-side' },
			{ do: 'rat.hp = 10, monsters.afflict( rat, "oiled" ), monsters.ignite( rat ), P.yaw = Math.atan2( rat.pos.x - P.pos.x, rat.pos.y - P.pos.y )' }, { run: 1 },
			{ shot: 'burning' },
		],
	};

	// Salt (Ken, 8 Dec 2026): in Use mode on a slug or an ooze, three points over three seconds, half a
	// point each half second, no knock back, little cubes rising off it; on a rat, nothing, the salt kept.
	// And gold found is salt half the time (SaltForGold): here, always (salt: 100), a crate's and bones'.
	TestBoxes['salt'] = {
		monsterSpeed: 0.01, salt: 100,
		player: { at: [8,5], food: 0 },
		monsters: [ { name: 'slug', kind: 'giant slug', at: [8,7], activity: 'stand' }, { name: 'rat', kind: 'giant rat', at: [5,7], activity: 'stand' } ],
		things: [ { crate: [12,5] } ],
		steps: [
			{ run: 0.2 },
			{ do: 'play.held = play.thing( "salt", 3 ), play.setUse( true ), keep.hp = slug.hp = 10, keep.at = [ slug.pos.x, slug.pos.y ], aimAt( slug ), play.tap( 0, 0 )' },
			{ expect: 'play.held.count == 2 && /burns the giant slug/.test( play.noticeEl.textContent ) && slug.hp == 10', say: 'salt on the slug: one spent, no harm at once' },
			{ run: 0.55 },
			{ expect: 'slug.hp == 9.5 && play.combat.bits.some( q => q.rise )', say: 'half a second: half a point, and cubes rising off it' },
			{ run: 2.6 },
			{ expect: 'slug.hp == 7 && Math.hypot( slug.pos.x - keep.at[0], slug.pos.y - keep.at[1] ) < 0.3', say: 'three seconds: three points in all, and never knocked back' },
			{ run: 1 },
			{ expect: 'slug.hp == 7', say: 'and no more' },
			{ do: 'P.pos.x = rat.pos.x, P.pos.y = 5.5' }, { run: 0.2 },
			{ do: 'keep.rhp = rat.hp, aimAt( rat ), play.tap( 0, 0 )' }, { until: '/does nothing to the giant rat/.test( play.noticeEl.textContent )', max: 1 },
			{ expect: 'play.held.count == 1 && !rat.conditions.salted', say: 'a rat: thrown at it (not its head), the salt does nothing, and is spent' },
			{ run: 1 },
			{ expect: 'rat.hp == keep.rhp', say: 'nor harms it after' },
			{ do: 'play.setUse( false ), P.pos.x = 12.5, P.pos.y = 4.5, play.held = null' }, { run: 0.2 },
			{ do: '( ([x,y,z]) => play.open( { x: x, y: y, z: z, block: play.world.getBlock( x, y, z ) } ) )( play.carving.worldPos( play.carving.boxCell( [ 12, 5, 0 ], "at" ) ) )' }, { run: 1 },
			{ expect: 'play.carried().some( t => t.name == "salt" ) && /salt/.test( play.noticeEl.textContent )', say: 'the crate\'s gold: salt instead' },
		],
	};

	// Salt thrown and drawn (Ken, 8 Dec 2026): at a kobold's head, it's blinded 5 s, seeing nothing, and holds
	// its hands over its eyes 2 s, stopped; at a skeleton's, nothing (Ken, 9 Dec: "they detect you by noticing
	// your life force"); short of anyone, a patch of salt on the floor, which bars a slug's way; a line of salt
	// drawn across a gap in a wall bars it too, and so does salt lying in it. A kobold, with hands; a goblin has none.
	TestBoxes['salt-throw'] = {
		size: [18,12,4], monsterSpeed: 0.01, light: 15,
		player: { at: [6,2], face: 0, food: 0 },
		terrain: [ { from: [0,6,0], to: [17,6,3], mat: 'WALL' }, { from: [14,6,0], to: [14,6,1], mat: 'OPEN' } ],
		monsters: [ { name: 'gob', kind: 'kobold miner', at: [6,5], activity: 'stand' }, { name: 'skel', kind: 'skeleton', at: [3,4], activity: 'stand' }, { name: 'slug', kind: 'giant slug', at: [14,9], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.aimAt3 = (q) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ q[0]-e[0], q[1]-e[1], q[2]-e[2] ], l = Math.hypot( ...d ); return [ e, d.map( v => v/l ) ]; }; }, window.path = () => { let g = play.carving.grid, n = slug.nav, w = at( 14, 3, 0 ); return n.path( n.near( slug.pos.x+g.x0, slug.pos.y+g.y0, slug.pos.z+g.z0 ), n.near( w[0]+0.5+g.x0, w[1]+0.5+g.y0, w[2]+g.z0 ), monsters.inTheWay( slug ) ); }' },
			{ run: 0.3 },
			{ expect: '!!path()', say: 'the slug has a way through the gap in the wall' },
			{ do: 'play.held = play.thing( "salt", 6 ), play.setUse( true ), aimAt3( monsters.headAt( gob ) ), play.tap( 0, 0 )' }, { run: 0.6 },
			{ expect: 'monsters.under( gob, "blinded", gameTime() ) && monsters.stopped( gob, gameTime() ) && play.held.count == 5 && /in the kobold miner\'s eyes/.test( play.noticeEl.textContent )', say: 'salt thrown at a kobold\'s head: in its eyes, blinded, holding them, one salt spent' },
			{ run: 0.4 },
			{ expect: '!gob.seeing', say: 'blinded, it doesn\'t see one before it in the light' },
			{ run: 2 },
			{ expect: '!monsters.stopped( gob, gameTime() ) && monsters.under( gob, "blinded", gameTime() ) && !gob.seeing', say: 'two seconds: its hands down, still blind' },
			{ run: 2.6 },
			{ expect: '!monsters.under( gob, "blinded", gameTime() ) && gob.seeing', say: 'five seconds: it sees again' },
			{ do: 'aimAt3( monsters.headAt( skel ) ), play.tap( 0, 0 )' }, { run: 0.6 },
			{ expect: 'skel.conditions.blinded === undefined && play.held.count == 4 && /does nothing to the skeleton/.test( play.noticeEl.textContent )', say: 'at a skeleton\'s head: nothing (it has only eye sockets)' },
			{ do: 'keep.floor = at( 9, 2, 0 ), aimAt3( [ keep.floor[0]+0.5, keep.floor[1]+0.5, keep.floor[2] ] ), play.setUse( false ), play.throwAt( 0, 0 )' }, { run: 1.5 },
			{ expect: 'play.held.count == 3 && play.saltPaint.bars( ...keep.floor ) && play.saltPaint.at( keep.floor[0]+0.5, keep.floor[1]+0.5, keep.floor[2]-1 ) > 0.9 && !play.things.some( t => t.name == "salt" ) && /scatters/.test( play.noticeEl.textContent )', say: 'thrown by hand at the floor: a patch of salt where it came down, the cell barred, nothing left lying' },
			{ do: 'play.setUse( true ), keep.dot = at( 7, 2, 0 ), aimAt3( [ keep.dot[0]+0.5, keep.dot[1]+0.5, keep.dot[2] ] ), play.tap( 0, 0 )' },
			{ expect: 'play.held.count == 2 && play.saltPaint.bars( ...keep.dot ) && play.saltPaint.at( keep.dot[0]+0.5, keep.dot[1]+0.5, keep.dot[2]-1 ) > 0.9 && play.saltPaint.at( keep.dot[0]+0.58, keep.dot[1]+0.5, keep.dot[2]-1 ) == 0', say: 'tapped at the floor in Use mode, no one there: a dot of salt, as bone meal\'s (a salt\'s worth of dust paid)' },
			// A line of salt drawn across the gap, as bone meal draws (js/floorPaint.js).
			{ do: 'keep.gap = at( 14, 6, 0 ), P.pos = new Vector( keep.gap[0]+0.5, keep.gap[1]-1.5, keep.gap[2] ), keep.ray = (x,y) => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ x-e[0], y-e[1], keep.gap[2]-e[2] ], l = Math.hypot( ...d ); return [ e, d.map( v => v/l ) ]; }' },
			{ expect: 'play.pens.active() && play.pens.pen() === play.saltPaint', say: 'salt in Use mode: the touches are its pen\'s' },
			{ do: 'play.saltPaint.pressRay( ...keep.ray( keep.gap[0]+0.1, keep.gap[1]+0.5 ) ), play.saltPaint.dragRay( ...keep.ray( keep.gap[0]+0.9, keep.gap[1]+0.5 ) ), play.saltPaint.release()' },
			{ expect: 'play.saltPaint.bars( ...keep.gap ) && play.held.count == 2 && play.paint.masks.size == 0', say: 'a line of salt across the gap, from the dust paid for: its cell barred, no bone meal' },
			{ run: 0.3 },
			{ expect: '!path()', say: 'the slug has no way through now' },
			{ do: 'play.saltPaint.remove( play.saltPaint.masks.get( play.saltPaint.key( keep.gap[0], keep.gap[1], keep.gap[2]-1, 4 ) ) )' }, { run: 0.3 },
			{ expect: '!play.saltPaint.bars( ...keep.gap ) && !!path()', say: 'swept away (its dust gone), the way is open again' },
			{ do: 'play.putDown( play.thing( "salt", 1 ), [ keep.gap[0]+0.5, keep.gap[1]+0.5, keep.gap[2] ] )' }, { run: 0.3 },
			{ expect: 'monsters.salty( ...keep.gap )', say: 'salt lying in the gap bars it' }, { expect: '!path()', say: 'the slug has no way through' },
		],
	};

	// Fire and water (Ken, 8 Dec 2026; 9 Dec: "go build it all"): a rat alight runs to the pool, gets under
	// and is put out, and climbs out; a cultist oiled goes to wash it off, four seconds under, and out; a goblin
	// oiled doesn't bother, and lit with no water near, comes for one faster; a kobold lit with no water near
	// rolls, stopped, burning at half; a skeleton just burns. A spider in a deep pit can't get out: its
	// breath runs out, bubbles rise, it drowns. A blow on a slug under water knocks its breath to 5 s, ten
	// bubbles; water washes its salt off. A flask of water thrown on one alight puts it out.
	TestBoxes['fire-water'] = {
		size: [20,14,5], light: 1,	// dark, so the goblin and the kobold, hostile, don't see one from afar
		player: { at: [10,13], face: 0, food: 0 },
		terrain: [ { from: [2,9,-1], to: [4,11,-1], mat: 'WATER' }, { from: [15,9,-3], to: [16,10,-1], mat: 'WATER' } ],
		monsters: [ { name: 'rat', kind: 'giant rat', at: [3,6], activity: 'stand' }, { name: 'cult', kind: 'cultist', at: [7,7], activity: 'stand' },
			{ name: 'gob', kind: 'goblin', at: [19,1], activity: 'stand' }, { name: 'kob', kind: 'kobold miner', at: [11,1], activity: 'stand' },
			{ name: 'skel', kind: 'skeleton', at: [8,2], activity: 'stand' }, { name: 'spider', kind: 'cave spider', at: [1,1], activity: 'stand' },
			{ name: 'slug', kind: 'giant slug', at: [12,6], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.put = (m,x,y,z) => { let [wx,wy,wz] = at( x, y, z ); m.body.pos = new Vector( wx+0.5, wy+0.5, wz ); m.body.velocity = new Vector( 0, 0, 0 ); }, window.now = () => gameTime(), monsters.afflict( rat, "oiled" ), monsters.ignite( rat )' },
			{ expect: 'rat.wet && rat.wet.why == "fire" && rat.wet.phase == "to"', say: 'a rat alight, a pool in reach: it makes for the water' },
			{ until: '!monsters.under( rat, "burning", now() )', max: 5 },
			{ expect: 'rat.body.inFluid && rat.wet && rat.wet.phase == "out" && monsters.aflameNow( now() ).indexOf( rat ) < 0', say: 'under the water, long before its six seconds: put out, and getting out' },
			{ until: '!rat.wet', max: 8 },
			{ expect: '!rat.body.inFluid && rat.hp > 0', say: 'out of the water, on the floor again' },
			{ do: 'monsters.afflict( cult, "oiled" ), keep.t0 = now()' }, { run: 0.5 },
			{ expect: 'cult.wet && cult.wet.why == "oil"', say: 'a cultist oiled goes to wash it off' },
			{ until: 'cult.conditions.oiled === undefined', max: 14 },
			{ expect: 'now() - keep.t0 >= 4 && cult.wet && cult.wet.phase == "out" && cult.body.crawl', say: 'the oil washed off, four seconds under, crawling in the shallow pool' },
			{ until: '!cult.wet', max: 8 },
			{ expect: '!cult.body.inFluid && !cult.body.crawl', say: 'out, and standing again' },
			{ do: 'monsters.afflict( gob, "oiled" )' }, { run: 1 },
			{ expect: '!gob.wet', say: 'a goblin oiled doesn\'t bother washing' },
			{ do: 'monsters.ignite( gob )' }, { run: 0.5 },
			{ expect: '!gob.wet && gob.want.doing == "Coming for you, alight" && Math.abs( gob.body.pace - 1.3*MonsterSpeed.scale ) < 1e-9', say: 'lit, no water within reach: it comes for one, faster' },
			{ do: 'monsters.burnOut( gob ), gob.angry = null, gob.seenAt = null, gob.body.pos = new Vector( gob.home[0]+0.5, gob.home[1]+0.5, gob.home[2] ), keep.khp = kob.hp, monsters.afflict( kob, "oiled" ), monsters.ignite( kob )' },
			{ expect: '!kob.wet && monsters.under( kob, "rolling", now() ) && monsters.stopped( kob, now() )', say: 'a kobold lit with no water within reach: it drops and rolls, stopped' },
			{ run: 6.5 },
			{ expect: 'Math.abs( kob.hp - ( keep.khp - 1 ) ) < 1e-9 && !monsters.under( kob, "rolling", now() ) && !monsters.under( kob, "burning", now() )', say: 'six seconds rolling: half the burning\'s harm, a point, then up' },
			{ do: 'monsters.afflict( skel, "oiled" ), monsters.ignite( skel )' }, { run: 0.5 },
			{ expect: '!skel.wet && !monsters.under( skel, "rolling", now() ) && skel.want.doing != "Running about, alight"', say: 'a skeleton alight just burns' },
			{ do: 'play.held = play.thing( "flask of water", 1 ), play.setUse( true ), P.pos = new Vector( skel.pos.x, skel.pos.y + 3, skel.pos.z ), aimAt( skel ), play.tap( 0, 0 )' }, { run: 0.8 },
			{ expect: '!monsters.under( skel, "burning", now() ) && /putting it out/.test( play.noticeEl.textContent )', say: 'a flask of water thrown on it: put out' },
			// The deep pit: three deep, its sides the floor's rock. The spider sinks, and can't get out.
			{ do: 'put( spider, 15, 9, -3 ), spider.air = 2, keep.bubbles = 0' }, { run: 0.5 },
			{ expect: 'spider.body.inFluid && spider.wet && spider.wet.phase == "out" && !spider.body.atSurface', say: 'a spider in the deep pit: under, trying to get out' },
			{ until: 'spider.air == 0', max: 3 },
			{ expect: 'play.combat.bits.some( q => q.top !== undefined )', say: 'its breath running out, bubbles rise' },
			{ until: 'spider.dead', max: 6 },
			{ expect: '/drowned/.test( play.noticeEl.textContent )', say: 'with none left, it drowns' },
			{ do: 'monsters.afflict( slug, "salted" ), put( slug, 16, 10, -3 ), slug.air = 15' }, { run: 0.3 },
			{ expect: 'slug.conditions.salted === undefined', say: 'a salted slug in water: the salt washed off' },
			{ do: 'keep.bits = play.combat.bits.filter( q => q.top !== undefined ).length, keep.air = slug.air, monsters.struck( slug, 0.1, 0, [ slug.pos.x, slug.pos.y, slug.pos.z+0.2 ] )' },
			{ expect: 'Math.abs( slug.air - 5 ) < 1e-9 && play.combat.bits.filter( q => q.top !== undefined ).length - keep.bits == Math.round( keep.air - 5 )', say: 'struck under water: its breath down to 5 s, a bubble for each second lost' },
			{ do: 'slug.air = 3, keep.bits = play.combat.bits.filter( q => q.top !== undefined ).length, monsters.struck( slug, 0.1, 0, [ slug.pos.x, slug.pos.y, slug.pos.z+0.2 ] )' },
			{ expect: 'Math.abs( slug.air - 2 ) < 1e-9 && play.combat.bits.filter( q => q.top !== undefined ).length - keep.bits == 1', say: 'with less than 5, it loses one, one bubble' },
			{ do: 'slug.air = 10, keep.n = 0, keep.was = monsters.bubbles, monsters.bubbles = (m,n) => { if( m === slug ) keep.n += n; keep.was.call( monsters, m, n ); }' }, { run: 3.5 },
			{ expect: 'keep.n == 3 && Math.abs( slug.air - 6.5 ) < 0.1', say: 'under water, a bubble for each second of breath let go: three in 3.5 s' },
			{ do: 'slug.air = 0.5, keep.n = 0' }, { run: 2 },
			{ expect: 'keep.n == 1 && slug.air == 0', say: 'its last breath a last bubble; none left, none rise' },
		],
	};

	// Breath under water (Ken, 12 Dec 2026, d1: "it's the same check ... an adaptive walker through water";
	// "let drowning be -1 HP per two seconds"; "air vent is good"): the walk check (js/carve.js, Carving.reach,
	// Breath) swims a tunnel ten blocks under a ceiling on a breath, not one of twenty (a breath swims 19.5,
	// the walk check spends 18 of it), but one of twenty with an air vent half way (js/oilLights.js, airVent);
	// swims to the end of a dead end eight in and back out (16), not one ten in (20). Then one out of breath
	// in the long tunnel (crawling, as the body fits itself to a block of room: js/body.js, fitAt) loses a
	// point of hp two seconds after, another two later; out of the water, none, one's breath coming back;
	// over the vent, breathing, its bubbles rising. The box: a wall across it, its right part parted in
	// three, each reached only by its tunnel under the wall; the dead ends on the left.
	TestBoxes['breath'] = {
		size: [30,14,3],
		player: { at: [2,5], face: [6,5], food: 0 },
		terrain: [
			{ from: [13,0,0], to: [15,13,2], mat: 'WALL' }, { from: [16,4,0], to: [29,4,2], mat: 'WALL' }, { from: [16,9,0], to: [29,9,2], mat: 'WALL' },
			{ from: [8,2,-1], to: [19,2,-1], mat: 'WATER' }, { from: [9,2,0], to: [18,2,0], mat: 'WALL' },		// ten under: to the right's first part
			{ from: [3,6,-1], to: [24,6,-1], mat: 'WATER' }, { from: [4,6,0], to: [23,6,0], mat: 'WALL' },		// twenty under: to its second
			{ from: [3,12,-1], to: [24,12,-1], mat: 'WATER' }, { from: [4,12,0], to: [23,12,0], mat: 'WALL' },	// twenty under, a vent half way: to its third
			{ from: [14,12,-2], mat: 'AIR_VENT' },
			{ from: [2,10,-1], to: [10,10,-1], mat: 'WATER' }, { from: [3,10,0], to: [10,10,0], mat: 'WALL' },	// a dead end eight in
			{ from: [1,0,-1], to: [11,0,-1], mat: 'WATER' }, { from: [2,0,0], to: [11,0,0], mat: 'WALL' },		// a dead end ten in
		],
		monsters: [],
		steps: [
			{ do: 'window.cell = (x,y,z) => play.carving.grid.index( ...play.carving.boxCell( [ x, y, z ], "cell" ) ), window.walked = play.carving.reach( play.carving.spawn ).seen, window.put = (x,y,z) => { let [wx,wy,wz] = play.carving.worldPos( play.carving.boxCell( [ x, y, z ], "put" ) ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); P.setFit( P.fitAt( P.pos.x, P.pos.y, P.pos.z ) ); }' },
			{ expect: 'walked[ cell( 20, 1, 0 ) ] == 1 && walked[ cell( 20, 7, 0 ) ] == 0', say: 'the walk check swims ten blocks under the wall on a breath, not twenty' },
			{ expect: 'walked[ cell( 20, 11, 0 ) ] == 1 && play.carving.airVents.length == 1', say: 'but twenty with an air vent half way, breathing there' },
			{ expect: 'walked[ cell( 10, 10, -1 ) ] == 1 && walked[ cell( 11, 0, -1 ) ] == 0', say: 'to the end of a dead end eight in, with breath to swim out; not ten in' },
			{ do: 'keep.hp = play.hp, put( 14, 6, -1 ), play.air = 0.5' }, { run: 1 },
			{ expect: 'play.air == 0 && play.hp == keep.hp', say: 'out of breath in the long tunnel: no harm yet' },
			{ run: 1.6 },
			{ expect: 'play.hp == keep.hp - 1 && /drowning/.test( play.noticeEl.textContent )', say: 'two seconds out of breath: a point of hp, drowning' },
			{ run: 2 },
			{ expect: 'play.hp == keep.hp - 2', say: 'two seconds more: another' },
			{ do: 'put( 5, 5, 0 )' }, { run: 2.5 },
			{ expect: 'play.hp == keep.hp - 2 && play.air > 0', say: 'out of the water: no more harm, one\'s breath coming back' },
			{ do: 'put( 14, 12, -1 ), play.air = 0.5, keep.t = gameTime()' }, { run: 1 },
			{ expect: 'play.air > 0.5 && play.hp == keep.hp - 2', say: 'under the wall, over the air vent: breathing, one\'s breath coming back' },
			{ expect: 'play.combat.bits.some( q => q.top !== undefined && q.born >= keep.t )', say: 'its bubbles rising' },
		],
	};

	// An air vent as it shows (shot), in Ocular: in the floor of a pool three deep, cracked and glowing faintly,
	// its bubbles rising.
	TestBoxes['air-vent-look'] = {
		size: [8,8,3], light: 10,
		player: { at: [3,6], face: [3,3], food: 0, pitch: -65 },
		terrain: [ { from: [1,1,-3], to: [5,5,-1], mat: 'WATER' }, { from: [3,3,-4], mat: 'AIR_VENT' } ],
		monsters: [],
		steps: [ { run: 1.2 }, { shot: 'vent' } ],
	};

	// The look of it (shots), in Ocular: a cultist blinded, its eyes X's, its hand over them; a kobold rolling;
	// a rat under the water, a bubble rising.
	TestBoxes['fire-water-look'] = {
		size: [12,10,4], monsterSpeed: 0.01, light: 15, lantern: true,
		player: { at: [6,2], face: 0, food: 0, pitch: -5 },
		terrain: [ { from: [8,6,-2], to: [10,8,-1], mat: 'WATER' } ],
		monsters: [ { name: 'cult', kind: 'cultist', at: [6,4], activity: 'stand' }, { name: 'kob', kind: 'kobold miner', at: [3,5], activity: 'stand' }, { name: 'rat', kind: 'giant rat', at: [6,8], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), rat.body.pos = new Vector( ...( ([x,y,z]) => [ x+0.5, y+0.5, z ] )( at( 9, 7, -2 ) ) )' },
			{ run: 0.3 },
			{ do: 'cult.body.yaw = Math.atan2( P.pos.x - cult.pos.x, P.pos.y - cult.pos.y ), monsters.afflict( cult, "blinded" ), monsters.afflict( cult, "clutching" ), P.pos.y = cult.pos.y - 1.4, P.yaw = 0, P.pitch = 0' },
			{ run: 0.3 },
			{ shot: 'blind' },
			{ do: 'P.pos.y = cult.pos.y - 3.2, P.yaw = -0.35, P.pitch = -0.3, monsters.afflict( kob, "rolling", 6 )' },
			{ run: 0.4 },
			{ shot: 'roll' },
			{ do: 'P.pitch = -0.6, P.yaw = Math.atan2( rat.pos.x - P.pos.x, rat.pos.y - P.pos.y ), monsters.bubbles( rat, 6 )' }, { run: 0.5 },
			{ shot: 'bubbles' },
		],
	};

	// Oil sprayed from a vent put out (Ken, 9 Dec 2026: "stopping the flame of a naphtha or pitch wild vent, to me
	// seems like it will then spray out in a fan across perhaps 3 blocks distance. anyone in the spray gets covered
	// in oil"): a naphtha vent put out sprays; a rat in its fan is soaked, one beyond its reach and one off to its
	// side aren't; a gas vent put out only goes cold; lit again, it stops. The player, in a pitch vent's spray, is
	// soaked; touching fire, catches and burns 2 hp over 6 s; under water, the fire's out at once, the oil off in 4 s.
	// A floor's crack sprays all round, a block and a half.
	TestBoxes['vent-spray'] = {
		size: [16,12,5], light: 15, monsterSpeed: 0.01,
		player: { at: [8,2], face: 0, food: 0 },
		terrain: [
			{ from: [0,10,0], to: [15,10,4], mat: 'WALL' },
			{ from: [4,9,0], mat: OilBlocks.VENT_AMBER_UP.FRONT }, { from: [7,9,0], mat: OilBlocks.VENT_BLUE_UP.FRONT }, { from: [11,9,0], mat: OilBlocks.VENT_PITCH.FRONT },
			{ from: [3,2,0], mat: OilBlocks.FLOOR_VENT_AMBER.FRONT },
			{ from: [12,1,-3], to: [14,3,-1], mat: 'WATER' },
		],
		monsters: [ { name: 'rat', kind: 'giant rat', at: [4,7], activity: 'stand' }, { name: 'far', kind: 'giant rat', at: [4,4], activity: 'stand' },
			{ name: 'side', kind: 'giant rat', at: [1,8], activity: 'stand' }, { name: 'by', kind: 'giant rat', at: [4,2], activity: 'stand' }, { name: 'off', kind: 'giant rat', at: [6,2], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.put = (x,y,z) => { let [wx,wy,wz] = at( x, y, z ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }, window.now = () => gameTime(), window.oiled = (m) => monsters.under( m, "oiled", now() ), window.drops = () => play.combatNow().bits.filter( q => q.splat ).length' },
			{ do: 'play.fire.douse( ...at( 4, 9, 0 ) )' }, { run: 0.5 },
			{ expect: 'play.fires.sprays.size == 1 && drops() > 5', say: 'a naphtha vent put out: its oil sprays, drops flying' },
			{ expect: 'oiled( rat ) && !oiled( far ) && !oiled( side )', say: 'a rat two blocks before it soaked; one four off, and one off to its side, not' },
			{ do: 'play.fire.douse( ...at( 7, 9, 0 ) )' }, { run: 0.2 },
			{ expect: 'play.fires.sprays.size == 1', say: 'a gas vent put out only goes cold' },
			{ do: 'play.fire.light( ...at( 4, 9, 0 ) ), play.combatNow().bits = []' }, { run: 0.3 },
			{ expect: 'play.fires.sprays.size == 0 && drops() == 0', say: 'lit again, it burns its oil: no spray' },
			{ do: 'play.fire.douse( ...at( 11, 9, 0 ) ), put( 11, 7, 0 )' }, { run: 0.3 },
			{ expect: 'play.oiledNow( now() ) && /soaked in oil/.test( play.noticeEl.textContent ) && play.skinEl.className == "oiled"', say: 'the player in a pitch vent\'s spray: soaked, the view\'s edges dark' },
			{ do: 'put( 4, 9, 0 )' }, { run: 0.3 },
			{ expect: 'play.burningNow( now() ) && !play.oiledNow( now() ) && play.skinEl.className == "burning"', say: 'soaked, touching a vent\'s flame: one catches fire' },
			{ do: 'put( 8, 4, 0 ), keep.hp = play.hp, keep.left = play.burnsLeft' }, { run: 6.5 },
			{ expect: 'Math.abs( keep.hp - play.hp - keep.left*0.25 ) < 1e-6 && keep.left >= 7 && play.burnsLeft == 0 && !play.burningNow( now() ) && play.skinEl.className == ""', say: 'burning, a quarter point each three quarters of a second, till its six seconds are out (2 in all)' },
			{ do: 'play.oil( now() ), play.ignite( now() ), put( 13, 2, -3 )' }, { run: 0.3 },
			{ expect: '!play.burningNow( now() ) && /puts you out/.test( play.noticeEl.textContent )', say: 'burning, wholly under water: put out at once' },
			{ do: 'play.oil( now() ), keep.t0 = now()' },
			{ until: '!play.oiledNow( now() )', max: 6 },
			{ expect: 'now() - keep.t0 >= 4 && /washes off/.test( play.noticeEl.textContent )', say: 'soaked, four seconds under: the oil washed off' },
			{ do: 'play.fire.douse( ...at( 3, 2, 0 ) )' }, { run: 0.5 },
			{ expect: 'oiled( by ) && !oiled( off ) && drops() > 5', say: 'a floor\'s crack put out sprays all round: a rat beside it soaked, one three off not' },
		],
	};

	// Its look (a shot): a naphtha vent put out, spraying across the floor.
	TestBoxes['vent-spray-look'] = {
		size: [10,10,5], light: 15, lantern: true,
		player: { at: [2,3], face: [5,8], pitch: -10 },
		monsters: [],
		terrain: [ { from: [0,9,0], to: [9,9,4], mat: 'WALL' }, { from: [5,8,0], mat: OilBlocks.VENT_AMBER_UP.FRONT }, { from: [7,8,0], mat: OilBlocks.VENT_PITCH.FRONT } ],
		steps: [
			{ do: '( ([x,y,z]) => play.fire.douse( x, y, z ) )( play.carving.worldPos( play.carving.boxCell( [ 5, 8, 0 ], "at" ) ) ), ( ([x,y,z]) => play.fire.douse( x, y, z ) )( play.carving.worldPos( play.carving.boxCell( [ 7, 8, 0 ], "at" ) ) )' },
			{ run: 1 },
			{ shot: 'spray' },
		],
	};

	// Lanterns to be found (Ken, 9 Dec 2026): in every third crate, out; a lantern hung in a room, or on a mine's
	// or cave's wall on its bracket, taken down by a tap in reach, lit as it was (the wall's leaving its bracket);
	// one hung out of reach passed by; in Use mode, a tap still puts one out.
	TestBoxes['lanterns-found'] = {
		size: [12,10,5], light: 15,
		player: { at: [5,2], face: 0, food: 0 },
		terrain: [
			{ from: [0,9,0], to: [11,9,4], mat: 'WALL' },
			{ from: [1,1,0], to: [11,1,0], mat: 'CRATE' },
			{ from: [5,5,1], mat: OilBlocks.OIL_LANTERN.FRONT }, { from: [8,8,1], mat: OilBlocks.OIL_LANTERN_WALL.FRONT },
			{ from: [3,5,4], mat: OilBlocks.OIL_LANTERN.FRONT }, { from: [10,6,1], mat: OilBlocks.OIL_LANTERN.FRONT },
		],
		monsters: [],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }, window.aimCell = (x,y,z,h) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.lanterns = () => play.carried().filter( t => t.name == "lantern" )' },
			{ do: 'keep.n = ( ([wx,wy,wz]) => Array.from( { length: 300 }, (_,x) => play.crateLantern( { x: wx+x, y: wy+(x%7), z: wz } ) ).filter( t => t ).length )( at( 1, 1, 0 ) )' },
			{ expect: 'keep.n > 0.25*300 && keep.n < 0.42*300', say: 'about a third of crates hold a lantern' },
			{ do: 'keep.x = [ 1,2,3,4,5,6,7,8,9,10,11 ].find( x => { let [wx,wy,wz] = at( x, 1, 0 ); return play.crateLantern( { x: wx, y: wy, z: wz } ); } ), put( keep.x, 2 ), keep.c = lanterns().length, aimCell( keep.x, 1, 0, 0.4 ), play.tap( 0, 0 )' }, { run: 1.5 },
			{ expect: 'keep.x !== undefined && lanterns().length == keep.c + 1 && lanterns().some( t => !t.lit && t !== play.slots[ play.slots.length - 1 ] )', say: 'a crate with one: the lantern, out, taken with what else it held' },
			{ do: 'play.held = null, put( 5, 4 ), keep.c = lanterns().length, aimCell( 5, 5, 1, 0.4 ), play.tap( 0, 0 )' }, { run: 1 },
			{ expect: 'blockAt( 5, 5, 1 ) == "AIR" && lanterns().length == keep.c + 1 && play.held && play.held.name == "lantern" && play.held.lit && /take down the lantern/.test( play.noticeEl.textContent )', say: 'a hung lantern, tapped in reach: taken down, lit, into the hand' },
			{ do: 'play.held = null, put( 8, 7 ), aimCell( 8, 8, 1, 0.4 ), play.tap( 0, 0 )' }, { run: 1 },
			{ expect: 'blockAt( 8, 8, 1 ) == OilBlocks.LANTERN_BRACKET.FRONT && play.held && play.held.name == "lantern" && play.held.lit', say: 'a lantern on a wall\'s bracket: taken, its bracket left' },
			{ do: 'play.held = null, put( 3, 3 ), aimCell( 3, 5, 4, 0.4 ), play.tap( 0, 0 )' }, { run: 0.6 },
			{ expect: 'blockAt( 3, 5, 4 ) == OilBlocks.OIL_LANTERN.FRONT && !play.held', say: 'one hung out of reach: the tap passes it by' },
			{ do: 'play.held = null, play.showHand(), put( 10, 5 ), play.setUse( true ), aimCell( 10, 6, 1, 0.4 ), play.tap( 0, 0 )' }, { run: 0.3 },
			{ expect: 'blockAt( 10, 6, 1 ) == OilBlocks.OIL_LANTERN_OUT.FRONT', say: 'in Use mode, the bare hand puts it out, as before' },
			{ do: 'play.setUse( false ), play.tap( 0, 0 )' }, { run: 0.6 },
			{ expect: 'blockAt( 10, 6, 1 ) == "AIR" && play.held && play.held.name == "lantern" && !play.held.lit', say: 'out, taken down out' },
		],
	};

	// Its look (a shot): a town's lantern lying lit by a doorway.
	TestBoxes['town-lantern-look'] = {
		area: { kind: 'town', plan: 'crypt', seed: 1 }, monsters: [],
		steps: [
			{ do: '( t => { P.pos = new Vector( t.at[0] - 2.2, t.at[1] - 2.2, t.at[2] ); P.yaw = Math.atan2( t.at[0] - P.pos.x, t.at[1] - P.pos.y ); P.pitch = -0.35; } )( play.things.find( t => t.name == "lantern" ) )' },
			{ run: 0.5 },
			{ shot: 'doorway' },
		],
	};

	// Bears and honey (Ken, 9 Dec 2026: "bears are attracted to and eat honey that you drop on the floor or might
	// be in crates and so on just like food for other creatures"): honey one carries draws a bear; dropped, it goes
	// for it and eats it; a crate of honey it sniffs round; a rat, which likes food only, pays honey no heed.
	TestBoxes['bear-honey'] = {
		size: [18,14,4], light: 15,
		player: { at: [2,2], face: 0, food: 0 },
		things: [ { crate: [15,12], honey: true } ],
		monsters: [ { name: 'bear', kind: 'cave bear', at: [9,9], activity: 'stand' }, { name: 'rat', kind: 'giant rat', at: [3,12], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) )' },
			{ expect: 'monsters.crates.length == 1 && monsters.crates[0].holds == "honey"', say: 'a crate of honey, which a monster may smell' },
			{ run: 1 },
			{ expect: 'bear.want.doing == "Sniffing round a crate" && rat.want.doing != "Sniffing round a crate"', say: 'the bear smells the honey in the crate, and sniffs round it; the rat doesn\'t' },
			{ do: 'play.open( ( ([x,y,z]) => ( { x: x, y: y, z: z, block: play.world.getBlock( x, y, z ) } ) )( at( 15, 12, 0 ) ) )' }, { run: 1.5 },
			{ expect: 'play.carried().some( t => t.name == "honey" ) && /honey/.test( play.noticeEl.textContent )', say: 'the crate opened: honey, not gold, into the hand' },
			{ expect: 'play.held && play.held.name == "honey" && bear.want.doing == "Drawn to your honey" && !/honey/.test( rat.want.doing || "" )', say: 'honey in one\'s hand draws the bear (the crate gone)' },
			{ do: 'play.held.count = 2' },
			{ do: 'keep.h = play.held, play.held = null, play.showHand(), play.putDown( keep.h, ( ([x,y,z]) => [ x+0.5, y+0.5, z ] )( at( 6, 4, 0 ) ) )' }, { run: 0.5 },
			{ expect: 'bear.want.doing == "Going for the honey" && rat.want.doing != "Going for the honey"', say: 'dropped on the floor: the bear goes for it, the rat doesn\'t' },
			{ until: 'bear.eating && bear.eating.thing === keep.h', max: 15 }, { run: 0.3 },
			{ expect: 'bear.want.doing == "Eating the honey"', say: 'and eats it' },
			{ do: 'bear.eating.until = gameTime()' }, { run: 0.3 },
			{ expect: '!play.things.includes( keep.h )', say: 'eaten, it\'s gone' },
		],
	};

	// Marsh gas (Ken, 9 Dec 2026; js/gas.js): a wrench takes a green gas lantern off its pipe, and gas hisses out
	// into the room; it fills it from the ceiling down, none on the floor; a shut door holds it, an open one lets it
	// spill into the room past it; the wrench shuts the pipe; it fades. A gas vent put out leaks, lit again stops.
	// Gas down to a block over the floor, lit by a candle, goes up: a crate in it breaks; a kobold soaked in oil on a
	// step, its head in it, is burned and catches; a rat under it, and the player crawling under it, unhurt, their
	// ears ringing (the rat deaf, the player hearing nothing but ringing), and a rat past a shut door 8 blocks off, a
	// little, the ringing as long as the blast was strong and near. Again, standing in it: burned. A lantern carried
	// in it doesn't set it off (its flame is behind glass). A leak outside any room fills a box round it (12 across).
	TestBoxes['gas'] = {
		size: [24,10,5], light: 15, monsterSpeed: 0.01,
		rooms: [ { id: 'a', from: [0,0], to: [13,9] }, { id: 'b', from: [15,0], to: [23,7] } ],	// y 8 and 9 past the wall, in no room
		player: { at: [4,2], face: 0, food: 0, holding: 'wrench' },
		terrain: [
			{ from: [4,4,3], mat: OilBlocks.GAS_LANTERN_GREEN.FRONT },
			{ from: [12,9,0], mat: OilBlocks.VENT_GREEN_UP.FRONT },
			{ from: [8,6,0], mat: 'WALL' },
			{ from: [10,4,1], mat: 'CRATE' }, { from: [14,0,0], to: [14,9,4], mat: 'WALL' }, { from: [14,5,0], mat: 'PLAIN_DOOR_LATCH' }, { from: [14,5,1], mat: 'PLAIN_DOOR' },
		],
		monsters: [ { name: 'kob', kind: 'kobold miner', at: [8,6], activity: 'stand' }, { name: 'rat', kind: 'giant rat', at: [6,6], activity: 'stand' }, { name: 'far', kind: 'giant rat', at: [22,5], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.gasAt = (x,y,z) => play.gas.at( ...at( x, y, z ) ), window.g = () => play.gas.now(), window.now = () => gameTime(), window.room = (id) => play.gas.room( g(), id ), window.fill = (z) => { let v = room( "a" ), from = at( 0, 0, z )[2]; v.amount = 0; for( let k=from ; k<=v.z1 ; ++k ) v.amount += v.layer[ k - v.z0 ]; v.settle(); }, window.aimCell = (x,y,z,h) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }' },
			{ do: 'play.setUse( true ), aimCell( 4, 4, 3, 0.5 ), play.tap( 0, 0 )' }, { run: 1 },
			{ expect: 'blockAt( 4, 4, 3 ) == OilBlocks.GAS_PIPE.FRONT && play.carried().some( t => t.name == "gas lantern" ) && g().leaks.size == 1 && [ ...g().leaks.values() ][0].vol.id == "a" && /hisses out/.test( play.noticeEl.textContent )', say: 'the wrench takes the gas lantern off its pipe: carried, the pipe leaking into its room' },
			{ run: 25 },
			{ expect: 'gasAt( 4, 4, 4 ) && gasAt( 12, 8, 4 ) && !gasAt( 4, 4, 3 ) && !gasAt( 4, 4, 0 ) && !gasAt( 16, 5, 4 ) && room( "a" ).amount > 15', say: 'it fills the room from its ceiling down, all across it; none on the floor; a shut door holds it' },
			{ do: 'play.held = play.carried().find( t => t.name == "wrench" ) || play.held, play.setUse( true ), aimCell( 4, 4, 3, 0.7 ), play.tap( 0, 0 ), keep.sum = room( "a" ).amount' },
			{ expect: 'blockAt( 4, 4, 3 ) == OilBlocks.GAS_PIPE_SHUT.FRONT && g().leaks.size == 0', say: 'the wrench again: the pipe shut, its leak stopped' },
			{ run: 10 },
			{ expect: '( r => r > 0.85 && r < 0.95 )( room( "a" ).amount / keep.sum )', say: 'it fades, about a tenth in ten seconds (a third in a hundred)' },
			{ do: 'fill( 1 ), keep.sum = room( "a" ).amount, play.world.setBlock( ...at( 14, 5, 0 ), BlockType.AIR ), play.world.setBlock( ...at( 14, 5, 1 ), BlockType.AIR )' }, { run: 2 },
			{ expect: 'room( "b" ).amount > 0.3 && room( "a" ).amount < keep.sum*0.98 && gasAt( 16, 5, 4 )', say: 'down past the doorway\'s top, the door open: it spills into the room beyond' },
			{ do: 'play.world.setBlock( ...at( 14, 5, 0 ), BlockType.PLAIN_DOOR_LATCH ), play.world.setBlock( ...at( 14, 5, 1 ), BlockType.PLAIN_DOOR ), room( "b" ).amount = 0, room( "b" ).settle(), keep.sum = room( "a" ).amount' }, { run: 1 },
			{ expect: 'room( "b" ).amount == 0 && room( "a" ).amount > keep.sum*0.98', say: 'shut again, it holds' },
			{ do: 'play.fire.douse( ...at( 12, 9, 0 ) )' },
			{ expect: 'g().leaks.size == 1', say: 'a green vent put out leaks its gas' },
			{ do: 'play.fire.light( ...at( 12, 9, 0 ) )' },
			{ expect: 'g().leaks.size == 0', say: 'lit again, it stops' },
			{ do: 'play.fire.douse( ...at( 12, 9, 0 ) ), g().leaks.clear(), fill( 0 ), play.held = play.thing( "lantern", 1 ), play.held.lit = true, P.pos.z += 1' }, { run: 1 },
			{ expect: 'room( "a" ).amount > 100 && !g().blasts.length', say: 'a lantern carried in it, its flame behind glass, doesn\'t set it off (d2)' },
			// Gas from z 1 up, the kobold's head in it (it stands on a block), the rat's and the crawling player's under it.
			{ do: 'fill( 1 ), P.crawl = true, ( ([x,y,z]) => { P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; } )( at( 6, 4, 0 ) ), monsters.afflict( kob, "oiled" ), kob.hp = keep.khp = 20, keep.rhp = rat.hp, keep.hp = play.hp, play.world.setBlock( ...at( 4, 4, 3 ), BlockType[ OilBlocks.GAS_PIPE.FRONT ] ), play.gas.placed( ...at( 4, 4, 3 ) ), play.fire.light( ...at( 12, 9, 0 ) ), play.fire.douse( ...at( 12, 9, 0 ) ), keep.leaks = g().leaks.size, play.world.setBlock( ...at( 2, 2, 1 ), BlockType[ OilBlocks.CANDLES.FRONT ] )' },
			{ run: 1.2 },
			{ expect: 'room( "a" ).amount < 1 && blockAt( 10, 4, 1 ) != "CRATE"', say: 'a candle in it: it goes up, all of it (but a wisp the vent and pipe leaked before it reached them), and the crate in it breaks' },
			{ expect: 'kob.hp < keep.khp && monsters.under( kob, "burning", now() )', say: 'the kobold, its head in it, burned, and soaked in oil, alight' },
			{ expect: 'rat.hp == keep.rhp && ( s => s > 4 && s < 20 )( rat.conditions.deafened - now() )', say: 'the rat, under it, unhurt, deaf a while' },
			{ expect: '( s => s >= 1 && s < 3 )( far.conditions.deafened - now() ) && !monsters.under( far, "stunned", now() )', say: 'the rat past the door, 8 blocks from it, deaf a second or two, not stunned' },
			{ expect: 'kob.conditions.deafened - now() > rat.conditions.deafened - now()', say: 'the kobold, in it, deaf longer than the rat under it' },
			{ expect: 'play.hp == keep.hp && ( s => s > 4 && s < 20 )( play.deafUntil - now() )', say: 'the player crawling under it: unhurt, ears ringing (its *Ringing* above: in Node animations end at once, so the word is gone)' },
			{ do: 'keep.n = play.soundEl.children.length, play.sound( "Squeak" )' },
			{ expect: 'play.soundEl.children.length == keep.n', say: 'no other sound comes through' },
			{ expect: 'keep.leaks == 2 && g().leaks.size == 0 && blockAt( 4, 4, 3 ) == OilBlocks.GAS_PIPE_LIT.FRONT && blockAt( 12, 9, 0 ) == OilBlocks.VENT_GREEN_UP.FRONT', say: 'the blast lit what leaked (Ken: "the blast lights whatever is leaking"): the open pipe burns, the vent burns again' },
			{ do: 'play.held = null, play.setUse( true ), aimCell( 4, 4, 3, 0.4 ), play.tap( 0, 0 )' },
			{ expect: 'blockAt( 4, 4, 3 ) == OilBlocks.GAS_PIPE.FRONT && g().leaks.size == 1 && /hisses out/.test( play.noticeEl.textContent )', say: 'the burning pipe put out by hand: it leaks again' },
			{ do: 'play.tap( 0, 0 )' },
			{ expect: 'blockAt( 4, 4, 3 ) == OilBlocks.GAS_PIPE_LIT.FRONT && g().leaks.size == 0', say: 'lit by hand: it burns, leaking none' },
			{ do: 'play.held = play.thing( "wrench", 1 ), play.tap( 0, 0 )' },
			{ expect: 'blockAt( 4, 4, 3 ) == OilBlocks.GAS_PIPE_SHUT.FRONT && g().leaks.size == 0', say: 'the wrench shuts the burning pipe' },
			{ do: 'P.crawl = false, play.deafUntil = 0, fill( 1 ), keep.hp = play.hp' },
			{ run: 1.2 },
			{ expect: 'room( "a" ).amount == 0 && play.hp < keep.hp && play.deafUntil > now()', say: 'standing, one\'s head in it: burned, and ears ringing' },
			{ do: 'play.gas.leak( g(), play.world.index( ...at( 20, 9, 2 ) ), 1 )' },
			{ expect: ( 'g().volumes.some( v => v.kind == "box" && v.x1 - v.x0 <= 11 && v.has( ...at( 20, 9, 2 ) ) )' ), say: 'a leak in no room fills a box round it, at most 12 across' },
		],
	};

	// Its look (shots): gas down from a room's ceiling, its green underside seen from below; from in it, the haze;
	// and a box of gas (a leak in no room) seen from outside, its six faces.
	TestBoxes['gas-look'] = {
		size: [16,10,5], light: 12, monsterSpeed: 0.01,
		rooms: [ { id: 'a', from: [0,0], to: [7,9] } ],
		terrain: [ { from: [8,0,0], to: [8,9,4], mat: 'WALL' } ],
		player: { at: [2,2], face: [6,8], pitch: 10 },
		monsters: [],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), ( v => { v.amount = v.layer[ v.layer.length-1 ]*2.5; v.settle(); } )( play.gas.room( play.gas.now(), "a" ) )' },
			{ run: 0.1 },
			{ shot: 'under' },
			{ do: 'P.pos.z += 1.2, P.pitch = 0' }, { run: 0.1 },
			{ shot: 'in' },
			{ do: '( g => { let v = play.gas.box( g, ...at( 14, 5, 0 ), true ); v.amount = v.cap*0.6; v.settle(); } )( play.gas.now() ), ( ([x,y,z]) => { P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; } )( at( 10, 1, 0 ) ), P.yaw = Math.atan2( 4, 4 ), P.pitch = 0' }, { run: 0.1 },
			{ shot: 'box' },
		],
	};

	// A gas zone in a chasm (Ken, 9 Dec 2026: "we put one such zone in every canyon just so I can see it ... it touches the
	// canyon bottom, and we can see the volume from above"): a dungeon with a chasm, its zone's box full, resting on the
	// chasm's floor, no open flame in it; seen from above, as high over it as there's room (no test that there's
	// room to stand out of the gas: Ken, 12 Dec 2026, "I just needed to see the phenomenon of a gas zone").
	TestBoxes['gas-zone'] = {
		area: { kind: 'dungeon', plan: 'sewer', seed: 4 }, monsters: [], lantern: true,
		steps: [
			{ expect: 'play.carving.rift', say: 'the dungeon has a chasm' },
			{ expect: '( z => z && z.amount == z.cap && z.steady )( play.gas.now().volumes.find( v => v.kind == "box" && v.steady ) )', say: 'its zone: a box, full, kept full by its seep' },
			{ expect: '( (g,w) => g.volumes.filter( v => v.steady ).every( v => { for( let i of v.cells ) { let b = BlockList[ w.cells[i] ]; if( b.flameAt || b.fire ) return false; } return true; } ) )( play.gas.now(), play.world )', say: 'no open flame in any zone (its lights made glow sticks, its vents put out)' },
			{ do: 'window.zone = play.gas.now().volumes.filter( v => v.steady ).pop(), window.over = (up,dx,dy,pitch) => { let w = play.world, cx = ( zone.x0 + zone.x1 + 1 )/2, cy = ( zone.y0 + zone.y1 + 1 )/2, x = Math.floor( cx + dx ), y = Math.floor( cy + dy ), z = zone.z1 + 1; while( z < zone.z1 + up && w.getBlock( x, y, z+1 ).passable && w.getBlock( x, y, z+2 ).passable ) ++z; P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.velocity.x = P.velocity.y = P.velocity.z = 0; P.yaw = dx || dy ? Math.atan2( -dx, -dy ) : 0; P.pitch = pitch*Math.PI/180; return [ z - zone.z1, play.gas.haze( P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ) ]; }' },
			{ run: 0.05 }, { do: 'over( 6, 0, 0, -80 )' }, { run: 0.05 }, { shot: 'above' },
			{ do: 'play.carving.rift.alongX ? over( 4, -12, 0, -20 ) : over( 4, 0, -12, -20 )' }, { run: 0.05 }, { shot: 'along' },
			{ do: '( ([i,q]) => { let [x,y,z] = play.gas.coords( play.world, i ); P.pos.x = x+0.5; P.pos.y = y+0.5; P.pos.z = z; P.velocity.x = P.velocity.y = P.velocity.z = 0; P.pitch = -15*Math.PI/180; } )( [ ...play.gas.now().leaks ].find( ([i,q]) => q.vol !== zone ) )' }, { run: 0.3 },
			{ expect: 'play.gas.haze( P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ) > 0', say: 'at a hall\'s seep, in its gas' },
			{ shot: 'hall' },
		],
	};

	// Salt's fizz as it shows (shots), in Ocular: a slug salted, a second on.
	TestBoxes['salt-look'] = {
		monsterSpeed: 0.01, light: 15, lantern: true,
		player: { at: [8,4], food: 0, face: 'slug', pitch: -25 },
		monsters: [ { name: 'slug', kind: 'giant slug', at: [8,6], activity: 'stand' } ],
		steps: [
			{ run: 0.2 },
			{ do: 'play.held = play.thing( "salt", 3 ), play.setUse( true ), slug.hp = 10, aimAt( slug ), play.tap( 0, 0 )' },
			{ run: 1 },
			{ shot: 'fizz' },
		],
	};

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

	// Fire (Ken, 7 Dec 2026; js/fire.js; design.md, "Fire"): against a wall (y 8), a blue vent (4,7) and
	// a cold one (12,7); on the floor, an amber vent (8,4); a naphtha pool (x 2..5, y 1..2) a block
	// deep, cold. One walks into the floor vent: burned, hopped away. The bare hand in Use mode puts
	// each out, and lights nothing; the lantern held in Use mode, out, lights nothing but catches
	// light from a fire; lit, it lights the blue one blue again, the cold one amber, and the pool. Oil
	// under oil, no air over it, won't light. The pool's fire spreads till all of it burns; one block
	// put out, it catches again. A kobold set in the vent is burned, and its routes go round a vent.
	TestBoxes['fire'] = {
		size: [16,10,5], light: 2, monsterSpeed: 0.01,
		player: { at: [8,1], face: [8,5] },
		monsters: [ { name: 'kob', kind: 'kobold miner', at: [11,4], activity: 'stand' } ],
		terrain: [
			{ from: [1,8,0], to: [14,8,4], mat: 'WALL' },
			{ from: [4,7,0], mat: OilBlocks.VENT_BLUE_UP.FRONT }, { from: [12,7,0], mat: OilBlocks.VENT_DRY.FRONT },
			{ from: [8,4,0], mat: OilBlocks.FLOOR_VENT_AMBER.FRONT },
			{ from: [2,1,-1], to: [5,2,-1], mat: 'NAPHTHA' },
			{ from: [14,2,-2], to: [14,2,-1], mat: 'NAPHTHA' },
		],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y,dx,dy) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5+dx, wy+0.5+dy, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+0.6-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.tapCell = (x,y,z) => { aimCell( x, y, z ); play.tap( 0, 0 ); }, window.burning = () => { let n = 0; for( let x=2 ; x<=5 ; ++x ) for( let y=1 ; y<=2 ; ++y ) n += blockAt( x, y, -1 ) == \'NAPHTHA_BURNING\'; return n; }' },
			// the lantern, out of its slot, held or not (hold)
			{ do: 'keep.lan = play.lantern, play.slots[ play.slots.indexOf( keep.lan ) ] = null, window.hold = (on) => { play.held = on ? keep.lan : null; play.setUse( true ); }' },
			{ expect: 'blockAt( 8, 4, 0 ) == OilBlocks.FLOOR_VENT_AMBER.FRONT && play.fires.active.size == 0 && keep.lan && !keep.lan.lit', say: 'the vents laid; nothing that spreads burns yet; the lantern out (a box\'s is)' },
			// burned
			{ do: 'put( 8, 4, 0, 0.3 ), keep.y0 = P.pos.y' }, { run: 0.05 },
			{ expect: 'play.noticeEl.textContent == \'Burned!\' && play.combat.shakeNow() > 0', say: 'walking into the vent burns one: a notice, the view shaken' },
			{ run: 0.6 },
			{ expect: 'P.pos.y - keep.y0 > 0.2 && P.onGround', say: 'hopped away from it, about 0.3 blocks' },
			// put out, and lit
			{ do: 'put( 8, 2, 0, 0 ), hold( false ), tapCell( 8, 4, 0 )' },
			{ expect: 'blockAt( 8, 4, 0 ) == OilBlocks.FLOOR_VENT_DRY.FRONT && play.noticeEl.textContent == \'Put out\'', say: 'the bare hand in Use mode puts the floor vent out' },
			{ do: 'tapCell( 8, 4, 0 )' },
			{ expect: 'blockAt( 8, 4, 0 ) == OilBlocks.FLOOR_VENT_DRY.FRONT && /hand can only put out/.test( play.noticeEl.textContent )', say: 'the bare hand lights nothing' },
			{ do: 'hold( true ), tapCell( 8, 4, 0 )' },
			{ expect: 'blockAt( 8, 4, 0 ) == OilBlocks.FLOOR_VENT_DRY.FRONT && /lantern is out/.test( play.noticeEl.textContent )', say: 'the lantern held out, it won\'t light' },
			{ do: 'put( 4, 5, 0, 0 ), tapCell( 4, 7, 0 )' },
			{ expect: 'keep.lan.lit && blockAt( 4, 7, 0 ) == OilBlocks.VENT_BLUE_UP.FRONT && /catches light/.test( play.noticeEl.textContent )', say: 'held to the blue vent\'s fire, the lantern catches light' },
			{ do: 'put( 8, 2, 0, 0 ), tapCell( 8, 4, 0 )' },
			{ expect: 'blockAt( 8, 4, 0 ) == OilBlocks.FLOOR_VENT_AMBER.FRONT', say: 'the lantern lit, it lights the floor vent again, amber as it was' },
			{ do: 'put( 4, 5, 0, 0 ), hold( false ), tapCell( 4, 7, 0 )' },
			{ expect: 'blockAt( 4, 7, 0 ) == OilBlocks.VENT_DRY.FRONT', say: 'the blue wall vent put out' },
			{ do: 'hold( true ), tapCell( 4, 7, 0 )' },
			{ expect: 'blockAt( 4, 7, 0 ) == OilBlocks.VENT_BLUE_UP.FRONT', say: 'and lit blue again' },
			{ do: 'put( 12, 5, 0, 0 ), tapCell( 12, 7, 0 )' },
			{ expect: 'blockAt( 12, 7, 0 ) == OilBlocks.VENT_AMBER_UP.FRONT', say: 'a vent found cold lights amber' },
			{ do: 'hold( false ), tapCell( 12, 7, 0 ), hold( true ), tapCell( 12, 7, 0 )' },
			{ expect: 'blockAt( 12, 7, 0 ) == OilBlocks.VENT_AMBER_UP.FRONT', say: 'put out and lit again, amber still' },
			// a monster
			{ do: '( ([x,y,z]) => { kob.pos.x = x+0.5; kob.pos.y = y+0.8; kob.pos.z = z; } )( at( 8, 4, 0 ) ), keep.ky = kob.pos.y' }, { run: 0.05 },
			{ expect: 'Math.abs( kob.hp - 2.5 ) < 1e-6', say: 'a kobold in the vent is burned for 0.5' },
			{ run: 0.6 },
			{ expect: 'kob.pos.y - keep.ky > 0.15 && !kob.angry', say: 'hopped away from it, and angry at no one' },
			{ do: 'window.route = (avoid) => { let g = play.carving.grid, nav = kob.nav, w = (x,y) => { let [a,b,c] = at( x, y, 0 ); return nav.near( a+g.x0+0.5, b+g.y0+0.5, c+g.z0 ); }; let p = nav.path( w( 8, 6 ), w( 8, 2 ), avoid ? monsters.inTheWay( kob ) : null ); return p.map( q => { let [x,y,z] = nav.coords(q); return [ x-g.x0, y-g.y0, z-g.z0 ]; } ); }, window.through = (path) => { let v = at( 8, 4, 0 ); return path.some( c => c[0] == v[0] && c[1] == v[1] && c[2] == v[2] ); }' },
			{ expect: 'through( route( false ) ) && !through( route( true ) )', say: 'the straight route goes through the vent; the monster\'s own goes round it (FireBurden)' },
			// the oil
			{ expect: '!play.fire.light( ...at( 14, 2, -2 ) ) && blockAt( 14, 2, -2 ) == \'NAPHTHA\'', say: 'oil with oil over it, no air, won\'t light' },
			{ do: 'put( 3, 4, 0, 0 ), tapCell( 3, 2, -1 )' },
			{ expect: 'blockAt( 3, 2, -1 ) == \'NAPHTHA_BURNING\' && play.fires.active.size == 1', say: 'the lantern lights the pool where tapped' },
			{ do: 'hold( false ), tapCell( 3, 2, -1 )' },
			{ expect: 'blockAt( 3, 2, -1 ) == \'NAPHTHA\' && play.fires.active.size == 0', say: 'the bare hand puts it out' },
			{ do: 'hold( true ), tapCell( 3, 2, -1 )' },
			{ run: 400 },
			{ expect: 'burning() == 8 && play.fires.active.size == 0', say: 'the fire spread, 3% a second, till the whole pool burns; nothing left to catch, it rolls no more' },
			{ do: 'hold( false ), tapCell( 4, 2, -1 )' },
			{ expect: 'burning() == 7 && play.fires.active.size >= 2', say: 'a block put out: the fires beside it may spread to it again' },
			{ run: 400 },
			{ expect: 'burning() == 8', say: 'and it catches again' },
		],
	};

	// What blows break (Ken, 7 Dec 2026: "whacking a wooden (stalk) door with a weapon does regular
	// damage and doors have 5 hp. chests, crates, etc all have 1.5 hp ... all yield their treasure when
	// destroyed, as if you had tapped them"; js/dataBlocks.js, Breakables; js/play.js, blow): in a row
	// at y 5, a chest, a barrel, a crate, a sack, an urn and a bone pile; a weapon rack at the wall
	// (y 10), holding a war hammer; a plain door in it. A club (1.2 a blow) breaks each in two blows,
	// the door in five; each gives what a tap would, bits bursting where struck and its pieces flying.
	// The furniture and its things (Ken, 8 Dec 2026): a bookcase holds a book, a tap takes it and empties it
	// ("tapping a book case also picks up the book, and the book case visual changes"); its shelves are
	// real, and a thing dropped on one rests there, drawn smaller to fit ("if I drop an item on one, it
	// scales down a bit so that it vertically fits on the shelf"); a thing lies flat on a table, not
	// spinning, tappable; stalk furniture takes 5 hp and breaks into five stalk planks, what lay on it or
	// in it falling to the floor ("not into the pack"); a blow or a throw finds what's hidden in a wall
	// ("striking the wall with any tool, or basically for any damage like a rock or thrown spear, also
	// reveals whatever is hidden inside"); a spear in a rack; a rock or a spear breaks apart on a wall or
	// a head half the time, on the rest of a monster a tenth (breakRoll set for each).
	TestBoxes['furniture'] = {
		size: [16,14,4], light: 15,
		player: { at: [6,5], face: [6,9], food: 0 },
		monsters: [ { name: 'rat', kind: 'giant rat', at: [12,3], activity: 'stand' } ],
		terrain: [
			{ from: [0,10,0], to: [15,10,3], mat: 'WALL' },
			{ from: [4,9,0], to: [4,9,1], mat: 'BOOKSHELF' }, { from: [6,9,0], to: [6,9,1], mat: 'BOOKSHELF_EMPTY' }, { from: [8,9,0], to: [8,9,1], mat: 'BOOKSHELF' },
			{ from: [14,9,0], to: [14,9,1], mat: 'RACK' }, { from: [10,6,0], mat: 'TABLE' },
		],
		hidden: [ { what: 'a cache', cells: [ { at: [ 12, 10, 0 ], block: 'AIR' } ] }, { what: 'a hollow', cells: [ { at: [ 1, 10, 1 ], block: 'AIR' } ] } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3,fx=0.5) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+fx-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.lying = (name) => play.things.filter( t => t.name == name && !t.flight ), window.inCell = (t,x,y,z) => { let c = at( x, y, z ); return Math.floor( t.at[0] ) == c[0] && Math.floor( t.at[1] ) == c[1] && Math.floor( t.at[2] + 1e-6 ) == c[2]; }, play.fly = (sprite,from,to,k,done) => done()' },
			{ expect: 'blockAt( 4, 9, 0 ) == "BOOKCASE_FRONT" && blockAt( 4, 9, 1 ) == "BOOKCASE_FRONT" && blockAt( 6, 9, 0 ) == "BOOKCASE_EMPTY_FRONT" && BlockType.BOOKCASE_FRONT.breaks.hp == 5 && BlockType.TABLE.breaks.hp == 5', say: 'the bookcases stand with their backs to the wall, full and emptied; furniture takes 5' },
			// the book
			{ do: 'put( 4, 7 ), hit( 4, 9, 0, 0.3 )' }, { run: 0.1 },
			{ expect: 'has( "book" ) == 1 && blockAt( 4, 9, 0 ) == "BOOKCASE_EMPTY_FRONT" && blockAt( 4, 9, 1 ) == "BOOKCASE_EMPTY_FRONT"', say: 'a tap takes its one book, and the whole bookcase is emptied' },
			{ do: 'hit( 4, 9, 1, 0.3 )' }, { run: 0.1 },
			{ expect: 'has( "book" ) == 1 && play.noticeEl.textContent == "The shelves are empty"', say: 'a tap again: empty' },
			// a thing dropped onto a shelf
			{ do: 'put( 6, 5 ), play.held = play.thing( "gold", 1 ), aimCell( 6, 9, 0, 0.7 ), play.throwAt( 0, 0 )' }, { run: 2 },
			{ do: 'keep.s = lying( "gold" )[0]' },
			{ expect: 'keep.s && inCell( keep.s, 6, 9, 0 ) && Math.abs( keep.s.at[2] - at( 6, 9, 0 )[2] - 8.5/16 ) < 1e-6', say: 'gold thrown into the bookcase rests on its middle shelf (salt, thrown, would scatter)' },
			{ expect: 'play.sizeOf( keep.s, gameTime() ) < 0.5 && play.sizeOf( keep.s, gameTime() ) > 0.25 && play.middle( keep.s, gameTime() )[2] + play.sizeOf( keep.s, gameTime() )/2 < at( 6, 9, 0 )[2] + 15/16', say: 'drawn smaller, to fit the gap under the shelf over it' },
			// a thing flat on a table
			{ do: '( ([x,y,z]) => { keep.t = play.thing( "rock", 1, [ x+0.5, y+0.5, z+14/16+0.01 ] ); keep.t.pose = { c: keep.t.at, turn: 0.4, tilt: 0, size: 0.5, flat: true }; play.things.push( keep.t ); } )( at( 10, 6, 0 ) ), put( 10, 4 ), play.frame()' },
			{ expect: 'play.drawList.find( d => d.c === keep.t.at ).flat && play.middle( keep.t, 1 ) === play.middle( keep.t, 5 )', say: 'lying flat on the table, not spinning nor bobbing' },
			{ do: 'aimCell( 10, 6, 0, 14/16 ), play.tap( 0, 0 )' }, { run: 0.1 },
			{ expect: 'has( "rock" ) == 1 && !play.things.includes( keep.t )', say: 'tappable as ever' },
			{ do: '( ([x,y,z]) => { keep.t = play.thing( "salt", 1, [ x+0.5, y+0.5, z+14/16+0.01 ] ); keep.t.pose = { c: keep.t.at, turn: 0.4, tilt: 0, size: 0.5, flat: true }; play.things.push( keep.t ); } )( at( 10, 6, 0 ) ), keep.salt = has( "salt" )' },
			// stalk furniture broken
			{ do: 'play.setUse( true ), play.held = play.thing( "club", 1 ), hit( 10, 6, 0, 0.3 )' }, { run: 0.8 }, { do: 'hit( 10, 6, 0, 0.3 )' }, { run: 0.8 }, { do: 'hit( 10, 6, 0, 0.3 )' }, { run: 0.8 }, { do: 'hit( 10, 6, 0, 0.3 )' }, { run: 0.8 },
			{ expect: 'blockAt( 10, 6, 0 ) == "TABLE"', say: 'four blows of the club, 4.8: the table stands' },
			{ do: 'hit( 10, 6, 0, 0.3 )' }, { run: 1 },
			{ expect: 'blockAt( 10, 6, 0 ) == "AIR" && lying( "stalk plank" ).length == 1 && lying( "stalk plank" )[0].count == 4', say: 'the fifth: it breaks into the stalk planks it\'s built of, four (js/dataBlocks.js, Buildables)' },
			{ expect: 'play.things.includes( keep.t ) && !keep.t.pose && Math.abs( keep.t.at[2] - at( 10, 6, 0 )[2] ) < 1e-6 && has( "salt" ) == keep.salt', say: 'the salt on it fell to the floor, not into the pack' },
			{ do: '( ([x,y,z]) => { play.blow( { x: x, y: y, z: z, block: play.world.getBlock( x, y, z ) }, 5, [ x+0.5, y+0.5, z+0.5 ], 0 ); play.blow( { x: x+2, y: y, z: z, block: play.world.getBlock( x+2, y, z ) }, 5, [ x+2.5, y+0.5, z+0.5 ], 0 ); } )( at( 6, 9, 0 ) )' }, { run: 1 },
			{ expect: 'blockAt( 6, 9, 0 ) == "AIR" && blockAt( 6, 9, 1 ) == "AIR" && blockAt( 8, 9, 1 ) == "AIR" && !keep.s.pose && Math.abs( keep.s.at[2] - at( 6, 9, 0 )[2] ) < 1e-6 && play.fitOf( keep.s ) == 1', say: 'the bookcases broken: the salt on a shelf falls to the floor, full size again' },
			{ expect: 'lying( "book" ).length == 1 && inCell( lying( "book" )[0], 8, 9, 0 ) && lying( "stalk plank" ).length == 3', say: 'the full one\'s book falls to the floor, and each leaves its planks' },
			// what's hidden, found by a blow and by a throw
			{ do: 'put( 12, 8 ), hit( 12, 10, 0, 0.5 )' }, { run: 0.6 },
			{ expect: 'blockAt( 12, 10, 0 ) == "AIR" && /crumbles away: a cache/.test( play.noticeEl.textContent )', say: 'a blow of the club on the wall finds the cache in it' },
			{ do: 'put( 3, 6 ), play.held = play.thing( "rock", 1 ), aimCell( 1, 10, 1, 0.5 ), play.tap( 0, 0 )' }, { run: 2 },
			{ expect: 'blockAt( 1, 10, 1 ) == "AIR" && /crumbles away: a hollow/.test( play.noticeEl.textContent )', say: 'a rock thrown at the wall finds the hollow' },
			// breaking apart
			{ do: 'play.breakRoll = () => 0, keep.bits = play.combat.bits.length, keep.rocks = lying( "rock" ).length, put( 3, 6 ), play.held = play.thing( "rock", 1 ), play.setUse( true ), aimCell( 3, 10, 1, 0.5 ), play.tap( 0, 0 )' }, { run: 2 },
			{ expect: 'lying( "rock" ).length == keep.rocks && play.combat.bits.length > keep.bits && /The rock breaks apart/.test( play.noticeEl.textContent )', say: 'a rock against the wall, broken apart, its bits lying' },
			{ do: 'play.breakRoll = () => 30' },
			{ expect: 'play.breaks( "spear", true ) && !play.breaks( "spear", false ) && play.breaks( "rock", true ) && !play.breaks( "rock", false )', say: 'a head or a wall breaks it half the time, the rest of a monster a tenth' },
			{ do: 'rat.hp = 50, put( 12, 7 ), play.held = play.thing( "spear", 1 ), play.setUse( true ), aimAt( rat ), play.tap( 0, 0 )' }, { run: 1 },
			{ expect: 'rat.stuck.some( t => t.name == "spear" )', say: 'a spear into the rat\'s body, at 30: it sticks' },
			{ do: 'play.breakRoll = () => 5, keep.n = rat.stuck.length, play.held = play.thing( "spear", 1 ), play.setUse( true ), aimAt( rat ), play.tap( 0, 0 )' }, { run: 1 },
			{ expect: 'rat.stuck.length == keep.n && !lying( "spear" ).length && /The spear breaks apart/.test( play.noticeEl.textContent )', say: 'at 5: it breaks apart on the rat' },
			// a spear in a rack
			{ do: 'play.breakRoll = () => 100, play.setUse( false ), put( 14, 7 ), ( ([x,y,z]) => { play.racks[ play.gridKey( { x: x, y: y, z: z } ) ] = { name: "spear", at: [ x, y, z ], drawn: null, pose: { c: [ x+0.5, y+0.5, z+1 ], turn: 0, tilt: Math.PI/4, size: 1.1 } }; } )( at( 14, 9, 0 ) ), play.frame()' },
			{ expect: 'play.drawList.some( d => d.sprite == "spear" && d.size == 1.1 )', say: 'a spear stands in the rack' },
			{ do: 'hit( 14, 9, 0, 0.6 )' }, { run: 0.1 },
			{ expect: 'has( "spear" ) == 1 && /sticks in what it strikes/.test( play.noticeEl.textContent )', say: 'a tap takes it, saying what it is' },
		],
	};

	// How the furniture looks (Ken, 8 Dec 2026): bookcases with real shelves, one full, one emptied, things
	// dropped on their shelves drawn smaller to fit; the key's plinth shaped as the obelisk's base; salt
	// lying flat on a table; a spear standing in a rack.
	TestBoxes['furniture-look'] = {
		size: [12,10,4], light: 15, monsters: [],
		player: { at: [5,4], face: 0, pitch: -12 },
		terrain: [
			{ from: [0,8,0], to: [11,8,3], mat: 'WALL' },
			{ from: [3,7,0], to: [3,7,1], mat: 'BOOKSHELF' }, { from: [4,7,0], to: [4,7,1], mat: 'BOOKSHELF_EMPTY' },
			{ from: [6,6,0], mat: 'PLINTH' }, { from: [8,6,0], mat: 'TABLE' }, { from: [9,7,0], to: [9,7,1], mat: 'RACK' },
		],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) )' },
			{ do: '( ([x,y,z]) => { for( let [n,dx,h] of [ [ "gold", 0.6, 1/16 ], [ "salt", 0.3, 8.5/16 ], [ "flask of naphtha", 0.7, 1+1/16 ] ] ) play.things.push( play.thing( n, 1, [ x+1+dx, y+0.45, z+h ] ) ); } )( at( 3, 7, 0 ) )' },
			{ do: '( ([x,y,z]) => play.things.push( play.thing( "key", 1, [ x+0.5, y+0.5, z+12/16 ] ) ) )( at( 6, 6, 0 ) )' },
			{ do: '( ([x,y,z]) => { let t = play.thing( "salt", 1, [ x+0.5, y+0.5, z+14/16+0.01 ] ); t.pose = { c: t.at, turn: 0.5, tilt: 0, size: 0.5, flat: true }; play.things.push( t ); } )( at( 8, 6, 0 ) )' },
			{ do: '( ([x,y,z]) => { play.racks[ play.gridKey( { x: x, y: y, z: z } ) ] = { name: "spear", at: [ x, y, z ], drawn: null, pose: { c: [ x+0.5, y+0.5, z+1 ], turn: 0, tilt: Math.PI/4, size: 1.1 } }; } )( at( 9, 7, 0 ) )' },
			{ run: 0.3 },
			{ do: 'P.pos.x = at( 6, 1, 0 )[0]+0.5, P.pos.y = at( 6, 1, 0 )[1]+0.5, P.yaw = 0, P.pitch = -0.3' }, { run: 0.2 },
			{ shot: 'room' },
			{ do: 'P.pos.x = at( 4, 4, 0 )[0], P.pos.y = at( 4, 4, 0 )[1] + 0.5, P.yaw = 0, P.pitch = -0.25' }, { run: 0.2 },
			{ shot: 'shelves' },
			{ do: 'P.pos.x = at( 6, 4, 0 )[0]+0.5, P.pos.y = at( 6, 4, 0 )[1]+0.3, P.yaw = 0, P.pitch = -0.6' }, { run: 0.2 },
			{ shot: 'plinth' },
		],
	};

	// Building with a hammer (Ken, 8 Dec 2026: "if holding a hammer ... in use mode, and I tap a floor
	// location, a grid of buildables shows up on screen ... four stalk are always required ... except chest
	// and barrel require six ... a door requires a two high space, and a solid block below ... Anything
	// requiring a skilled trade to use requires ten planks. all such objects, when destroyed, yield the same
	// plank count required to build them"). A low place (a roof one block up) at x 11..15.
	TestBoxes['build'] = {
		size: [16,12,4], light: 15, monsters: [],
		player: { at: [6,3], face: 0, food: 0, holding: 'hammer' },
		terrain: [ { from: [11,0,1], to: [15,11,3], mat: 'WALL' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.lying = (name) => play.things.filter( t => t.name == name && !t.flight ), window.can = (name) => play.buildState( name ).can' },
			{ do: 'play.setUse( true ), put( 9, 3 ), aimCell( 11, 3, 1, 0.5 ), play.tap( 0, 0 ), put( 6, 3 )' },
			{ expect: '!play.building && /Tap the floor/.test( play.noticeEl.textContent )', say: 'the hammer on a wall\'s face, not a floor: it says where to tap' },
			{ do: 'aimCell( 6, 5, -1, 1 ), play.tap( 0, 0 )' },
			{ expect: 'play.building && play.building.side == "FRONT" && play.buildEl.style.display == "block" && play.buildEl.querySelectorAll( ".playBuildCell" ).length == Object.keys( Buildables ).length', say: 'the hammer on the floor: the grid of every buildable, facing one' },
			{ expect: 'Object.keys( Buildables ).every( n => can( n ) == "planks" ) && play.buildEl.querySelectorAll( ".playBuildCell.planks" ).length == Object.keys( Buildables ).length', say: 'no planks: every one faded' },
			{ do: 'play.slots[0] = play.thing( "stalk plank", 15 ), play.slots[1] = play.thing( "stalk plank", 3 )' },
			{ expect: 'can( "table" ) == "yes" && can( "chest" ) == "yes" && can( "workbench" ) == "yes" && Buildables.chest.planks == 6 && Buildables.barrel.planks == 6 && Buildables.table.planks == 4 && Buildables.workbench.planks == 10 && Buildables.easel.planks == 10', say: '18 planks: a table (4), a chest (6), a workbench (10) can' },
			{ do: 'play.build( "table" )' },
			{ expect: 'blockAt( 6, 5, 0 ) == "TABLE" && has( "stalk plank" ) == 14 && !play.building && /Built a table/.test( play.noticeEl.textContent )', say: 'a table built, four planks spent, the grid shut' },
			// a chest, built empty
			{ do: 'aimCell( 4, 5, -1, 1 ), play.tap( 0, 0 ), play.build( "chest" )' },
			{ expect: 'blockAt( 4, 5, 0 ) == "CHEST" && has( "stalk plank" ) == 8', say: 'a chest, six' },
			{ do: 'play.setUse( false ), aimCell( 4, 5, 0, 0.4 ), keep.gold = play.gold, play.tap( 0, 0 )' }, { run: 0.2 },
			{ expect: 'play.gold == keep.gold && /empty/.test( play.noticeEl.textContent )', say: 'built, it holds nothing' },
			// no room
			{ do: 'play.setUse( true ), put( 10, 5 ), aimCell( 11, 5, -1, 1 ), play.tap( 0, 0 )' },
			{ expect: 'play.building && can( "door" ) == "room" && can( "bookcase" ) == "room" && can( "brewing vat" ) == "room" && can( "crate" ) == "yes" && play.buildEl.querySelectorAll( ".playBuildCell.room" ).length >= 3', say: 'under a roof a block up: a door, a bookcase, a brewing vat, two high, red; a crate can' },
			{ do: 'play.build( "door" )' },
			{ expect: 'play.building && blockAt( 11, 5, 0 ) == "AIR" && /No room/.test( play.noticeEl.textContent )', say: 'a door there refused, saying why' },
			{ do: 'play.closeBuild(), put( 6, 3 ), aimCell( 6, 3, -1, 1 ), play.tap( 0, 0 )' },
			{ expect: 'can( "table" ) == "room" && /standing/.test( play.buildState( "table" ).why )', say: 'where one stands: red' },
			{ do: 'play.closeBuild(), aimCell( 8, 5, -1, 1 ), play.tap( 0, 0 ), play.build( "door" )' },
			{ expect: 'blockAt( 8, 5, 0 ) == "PLAIN_DOOR_LATCH" && blockAt( 8, 5, 1 ) == "PLAIN_DOOR" && has( "stalk plank" ) == 4', say: 'a door, two high, in the open' },
			{ do: 'put( 3, 2 ), aimCell( 2, 5, -1, 1 ), play.tap( 0, 0 )' },
			{ expect: 'can( "workbench" ) == "planks" && can( "table" ) == "yes"', say: 'four planks left: a workbench (10) faded, a table can' },
			{ do: 'play.closeBuild(), play.slots[2] = play.thing( "stalk plank", 10 ), aimCell( 2, 5, -1, 1 ), play.tap( 0, 0 ), play.build( "writing desk" )' },
			{ expect: 'blockAt( 2, 5, 0 ).startsWith( "PIECE_WRITING_DESK" ) && blockAt( 2, 4, 0 ).startsWith( "PIECE_WRITING_DESK" ) && has( "stalk plank" ) == 4', say: 'a writing desk, a trade\'s: ten planks, its stool before it, toward one' },
			// broken, each gives its planks back
			{ do: '( ([x,y,z]) => play.blow( { x: x, y: y, z: z, block: play.world.getBlock( x, y, z ) }, 5, [ x+0.5, y+0.5, z+0.5 ], 0 ) )( at( 2, 4, 0 ) )' }, { run: 1 },
			{ expect: 'blockAt( 2, 5, 0 ) == "AIR" && blockAt( 2, 4, 0 ) == "AIR" && lying( "stalk plank" ).some( t => t.count == 10 )', say: 'the desk struck at its stool: the whole of it broken, ten planks' },
			{ do: '( ([x,y,z]) => play.blow( { x: x, y: y, z: z, block: play.world.getBlock( x, y, z ) }, 5, [ x+0.5, y+0.5, z+0.5 ], 0 ) )( at( 8, 5, 1 ) )' }, { run: 1 },
			{ expect: 'blockAt( 8, 5, 0 ) == "AIR" && lying( "stalk plank" ).filter( t => t.count == 4 ).length == 1', say: 'the door: four' },
			{ do: '( ([x,y,z]) => play.blow( { x: x, y: y, z: z, block: play.world.getBlock( x, y, z ) }, 5, [ x+0.5, y+0.5, z+0.5 ], 0 ) )( at( 4, 5, 0 ) )' }, { run: 1 },
			{ expect: 'blockAt( 4, 5, 0 ) == "AIR" && lying( "stalk plank" ).some( t => t.count == 6 )', say: 'the chest: six' },
			{ do: 'play.held = play.thing( "club", 1 )' }, { run: 0.1 },
			{ expect: '!play.building', say: 'the grid shuts once the hammer isn\'t held' },
		],
	};
	// The build grid as it shows (shots), in Ocular: some can be built, some lacking planks, some with no room.
	TestBoxes['build-look'] = {
		size: [12,10,4], light: 15, monsters: [],
		player: { at: [5,4], face: 0, food: 0, holding: 'hammer' },
		terrain: [ { from: [0,6,1], to: [11,9,3], mat: 'WALL' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), play.slots[0] = play.thing( "stalk plank", 6 ), play.setUse( true ), P.pitch = -0.35' },
			{ do: '( ([wx,wy,wz]) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+1-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; } )( at( 5, 6, -1 ) ), play.tap( 0, 0 )' },
			{ run: 0.3 },
			{ expect: 'play.building && play.buildState( "chest" ).can == "yes" && play.buildState( "door" ).can == "room" && play.buildState( "workbench" ).can == "planks"', say: 'under a roof one up: the low things can, the tall red, the costly faded' },
			{ shot: 'grid' },
		],
	};

	// The pack's page (Ken, 8 Dec 2026): settings' button at the top right of the pack's own; food,
	// gold, keys, the light slot, then the bags carried, in the order they came, no empty frame for
	// one not carried; under them the ordinary slots, four tall; under the pack, Look at, Places to see,
	// Debug. The bags have their own places (BagSlots) and take no ordinary slot.
	TestBoxes['pack-bags'] = {
		size: [10,8,4], light: 15, monsters: [],
		player: { at: [4,3], face: 0, food: 0 },
		steps: [
			{ do: 'window.pack = () => Array.from( play.packRoot.querySelector( ".packCounts" ).children ).map( el => el.dataset.place ), window.bags = () => Array.from( play.packRoot.querySelectorAll( ".packBag" ) ).map( el => play.slots[ +el.dataset.place ].name ), window.ordinary = () => play.packRoot.querySelectorAll( ".packSlots > div" ).length, play.menu.show( "main" )' },
			{ expect: 'bags().length == 0 && pack().length == 4 && ordinary() == 4 && play.menu.besideEl.querySelector( ".packGear" ) && !play.packRoot.querySelector( ".packGear" )', say: 'no bags: food, gold, keys, the light slot, no empty frame; four ordinary slots; settings at the top' },
			{ do: 'play.held = play.thing( "sack", 1 ), play.toPack(), play.held = play.thing( "backpack", 1 ), play.toPack(), play.menu.show( "main" )' }, { run: 1 },
			{ expect: 'bags().join() == "sack,backpack" && play.capacity() == 10 && ordinary() == 10 && play.slots.slice( 0, 10 ).every( t => !t )', say: 'a sack, then a backpack: right of the light slot in that order; ten ordinary slots, all free' },
			{ do: 'play.slots[0] = play.thing( "rock", 1, null, 0 ), play.menu.show( "main" ), ( (i) => play.takeFromPack( i, play.packRoot.querySelector( \'[data-place="\'+i+\'"]\' ) ) )( play.slots.findIndex( t => t && t.name == "sack" ) )' }, { run: 1 },
			{ expect: 'play.held.name == "sack" && bags().join() == "backpack" && play.capacity() == 8', say: 'the sack taken out: the backpack moves up, no frame left' },
			{ do: 'play.toPack(), play.menu.show( "main" )' }, { run: 1 },
			{ expect: 'bags().join() == "backpack,sack"', say: 'put back: after the backpack, the order they came' },
			{ do: 'play.held = play.thing( "sack", 1 )' },
			{ expect: 'play.packPlan( play.held ) == "twice"', say: 'a second sack: one at most' },
			// a game saved before bags had places (8 Dec 2026): a backpack in an ordinary slot moves to its place
			{ do: 'keep.store = window.localStorage, keep.saved = JSON.stringify( Object.assign( play.toSave(), { held: null, slots: [ { name: "rock", count: 2, slot: 0 }, null, { name: "backpack", count: 1, slot: 2 }, null, null, null, null, null, null, null, { name: "lantern", count: 1, slot: 10, lit: true } ] } ) ), keep.boxed = play.carving.boxed, play.carving.boxed = null, window.localStorage = { getItem: () => keep.saved, setItem: () => {} }, play.load(), play.carving.boxed = keep.boxed, window.localStorage = keep.store' },
			{ expect: 'play.slots[2] === null && play.slots[11].name == "backpack" && play.slots[11].slot == 11 && play.slots[0].name == "rock" && play.capacity() == 8', say: 'an old save\'s backpack, in ordinary slot 2: moved to its place' },
		],
	};
	// The same, laid out, in Ocular: where each part sits on the screen.
	TestBoxes['pack-look'] = {
		size: [10,8,4], light: 15, monsters: [],
		player: { at: [4,3], face: 0, food: 0 },
		steps: [
			{ do: 'play.slots[0] = play.thing( "rock", 3, null, 0 ), play.held = play.thing( "backpack", 1 ), play.toPack(), play.menu.show( "main" )' }, { run: 1 },
			{ do: 'window.box_ = (el) => el.getBoundingClientRect(), keep.gear = box_( play.menu.besideEl.querySelector( ".packGear" ) ), keep.button = box_( play.menu.button ), keep.light = box_( play.packRoot.querySelector( ".packLight" ) ), keep.bag = box_( play.packRoot.querySelector( ".packBag" ) ), keep.slots = Array.from( play.packRoot.querySelectorAll( ".packSlots > div" ) ).map( box_ ), keep.looks = box_( play.menu.items.querySelector( "select" ) )' },
			{ expect: 'Math.abs( keep.gear.top - keep.button.top ) < 6 && keep.gear.left > keep.button.right', say: 'settings at the top, right of the pack\'s button' },
			{ expect: 'Math.abs( keep.bag.top - keep.light.top ) < 1 && keep.bag.left > keep.light.right', say: 'the backpack right of the light slot' },
			{ expect: 'keep.slots.length == 8 && new Set( keep.slots.map( r => Math.round( r.top ) ) ).size == 4 && new Set( keep.slots.map( r => Math.round( r.left ) ) ).size == 2 && keep.slots[0].top > keep.light.bottom', say: 'eight ordinary slots: four tall, two across, under them' },
			{ expect: 'keep.looks.top > Math.max( ...keep.slots.map( r => r.bottom ) )', say: 'Look at under the slots' },
			{ expect: '( (kids) => kids.indexOf( play.packRoot ) == 0 && kids[1].tagName == "SELECT" && /Places to see/.test( kids[2].textContent ) && /Debug/.test( kids[3].textContent ) )( Array.from( play.menu.items.children ) )', say: 'under the pack: Look at, Places to see, Debug (index.html adds them; Node\'s boxes have none)' },

			{ shot: 'pack' },
		],
	};

	TestBoxes['breaking'] = {
		size: [16,14,4], light: 15, monsters: [],
		player: { at: [8,2], face: [8,5], holding: 'club', food: 0 },
		terrain: [
			{ from: [0,10,0], to: [15,10,3], mat: 'WALL' },
			{ from: [11,10,0], mat: 'PLAIN_DOOR_LATCH' }, { from: [11,10,1], mat: 'PLAIN_DOOR' },
			{ from: [5,9,0], to: [5,9,1], mat: 'RACK' },
			{ from: [2,5,0], mat: 'CHEST' }, { from: [4,5,0], mat: 'BARREL' }, { from: [6,5,0], mat: 'CRATE' },
			{ from: [8,5,0], mat: 'SACK' }, { from: [10,5,0], mat: 'URN' }, { from: [12,5,0], mat: 'BONEPILE' },
		],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), play.setUse( true )' },
			{ expect: '[ "CHEST", "BARREL", "CRATE", "SACKS", "URN", "BONE_PILE" ].every( (id,i) => blockAt( 2+2*i, 5, 0 ) == id && BlockType[id].breaks.hp == 1.5 ) && BlockType.PLAIN_DOOR.breaks.hp == 5', say: 'the six laid; each takes 1.5, a door 5' },
			// the chest
			{ do: 'put( 2, 3 ), keep.n = play.carried().length' }, { run: 0.1 }, { do: 'hit( 2, 5, 0 )' }, { run: 0.1 },
			{ expect: 'blockAt( 2, 5, 0 ) == "CHEST"', say: 'one blow: it stands' },
			{ expect: 'Object.values( play.dents ).length == 1 && Math.abs( Object.values( play.dents )[0] - 0.3 ) < 1e-6', say: '0.3 left' },
			{ expect: 'play.combat.bits.length > 0', say: 'bits bursting where it was struck' },
			{ run: 0.6 }, { do: 'hit( 2, 5, 0 )' }, { run: 0.05 },
			{ expect: 'play.combat.bits.length >= 8', say: 'the second: broken, its pieces flying' },
			{ run: 1 },
			{ expect: 'blockAt( 2, 5, 0 ) == "AIR" && Object.keys( play.dents ).length == 0', say: 'gone, its dents forgotten' },
			{ expect: 'play.carried().length > keep.n || play.gold > 0', say: 'and what it held taken, as a tap would' },
			// the barrel, the crate, the sack, the urn
			{ do: 'put( 4, 3 )' }, { run: 0.1 }, { do: 'hit( 4, 5, 0 )' }, { run: 0.7 }, { do: 'hit( 4, 5, 0 )' }, { run: 1 },
			{ expect: 'blockAt( 4, 5, 0 ) == "AIR" && play.food == 1', say: 'the barrel broken: a food' },
			{ do: 'put( 6, 3 ), keep.g = play.gold, keep.f = has( "dead flesh" )' }, { run: 0.1 }, { do: 'hit( 6, 5, 0 )' }, { run: 0.7 }, { do: 'hit( 6, 5, 0 )' }, { run: 1 },
			{ expect: 'blockAt( 6, 5, 0 ) == "AIR" && ( play.gold > keep.g || has( "dead flesh" ) > keep.f )', say: 'the crate broken: its gold, or dead flesh' },
			{ do: 'put( 8, 3 )' }, { run: 0.1 }, { do: 'hit( 8, 5, 0 )' }, { run: 0.7 }, { do: 'hit( 8, 5, 0 )' }, { run: 1 },
			{ expect: 'blockAt( 8, 5, 0 ) == "AIR" && has( "sack" ) == 1', say: 'the sack broken: the sack' },
			// the urn, the pack full: what it held lies on the floor
			{ do: 'put( 10, 3 ), keep.full = [], ( () => { for( let i=0 ; i<play.capacity() ; ++i ) if( !play.slots[i] ) { play.slots[i] = play.thing( "rock", 20, null, i ); keep.full.push(i); } } )()' },
			{ do: 'hit( 10, 5, 0 )' }, { run: 0.7 }, { do: 'hit( 10, 5, 0 )' }, { run: 1 },
			{ expect: 'blockAt( 10, 5, 0 ) == "AIR" && play.things.some( t => t.name == "bone meal" && !t.flight && Math.floor( t.at[0] ) == at( 10, 5, 0 )[0] )', say: 'the urn broken, the pack full: its bone meal lies where it stood' },
			{ do: '( () => { for( let i of keep.full ) play.slots[i] = null; } )()' },
			// the bone pile
			{ do: 'put( 12, 3 )' }, { run: 0.1 }, { do: 'hit( 12, 5, 0, 0.2 )' }, { run: 0.7 }, { do: 'hit( 12, 5, 0, 0.2 )' }, { run: 1 },
			{ expect: 'blockAt( 12, 5, 0 ) == "AIR" && play.searched[ play.gridKey( { x: at( 12, 5, 0 )[0], y: at( 12, 5, 0 )[1], z: at( 12, 5, 0 )[2] } ) ]', say: 'the bone pile broken: searched, as a tap does' },
			// the rack
			{ do: '( ([x,y,z]) => { play.racks[ play.gridKey( { x: x, y: y, z: z } ) ] = { name: "war hammer", at: [ x, y, z ], drawn: null }; } )( at( 5, 9, 0 ) ), put( 5, 7 ), keep.wh = has( "war hammer" )' }, { run: 0.1 }, { do: 'hit( 5, 9, 1, 0.5 )' }, { run: 0.1 },
			{ expect: 'blockAt( 5, 9, 1 ) == "WEAPON_RACK" && Object.keys( play.dents ).length == 1', say: 'the rack struck high: it stands' }, { run: 0.6 }, { do: 'hit( 5, 9, 0, 0.8 )' }, { run: 0.7 }, { do: 'hit( 5, 9, 0, 0.8 )' }, { run: 1 },
			{ expect: 'blockAt( 5, 9, 0 ) == "AIR" && blockAt( 5, 9, 1 ) == "AIR" && has( "war hammer" ) == keep.wh + 1 && Object.keys( play.racks ).length == 0', say: 'the rack broken, both its blocks: its war hammer taken' },
			// the door: five blows
			{ do: 'put( 11, 8 )' }, { run: 0.1 },
			{ do: 'hit( 11, 10, 0, 0.8 )' }, { run: 0.7 }, { do: 'hit( 11, 10, 0, 0.8 )' }, { run: 0.7 }, { do: 'hit( 11, 10, 1, 0.5 )' }, { run: 0.7 }, { do: 'hit( 11, 10, 0, 0.8 )' }, { run: 0.7 },
			{ expect: 'blockAt( 11, 10, 0 ) == "PLAIN_DOOR_LATCH" && blockAt( 11, 10, 1 ) == "PLAIN_DOOR"', say: 'four blows (4.8): the door stands, struck high and low' },
			{ expect: 'Object.keys( play.dents ).length == 1 && Math.abs( Object.values( play.dents )[0] - 0.2 ) < 1e-6', say: 'one door, one hp: 0.2 left' },
			{ do: 'hit( 11, 10, 1, 0.5 )' }, { run: 1 },
			{ expect: 'blockAt( 11, 10, 0 ) == "AIR" && blockAt( 11, 10, 1 ) == "AIR" && Object.keys( play.dents ).length == 0', say: 'the fifth: the door breaks apart, both its blocks gone' },
					],
	};

	// Rocks (Ken, 7 Dec 2026: "a new object called a Rock. tap to pick up, piles of 20, appears in sacks
	// and when i hit a wall with a pick axe ... when wielded, and tap at a distance of up to 10, it is
	// thrown like any item to the spot, same arc and everything, but it does 1 damage with all the
	// usual effects. a rock can plug a wall shooter ... a rock csn plug it [a gout] as well ... Throwing
	// a rock into a pluggable hole works"): a pickaxe digs one out of the stone wall (Ken, 11 Dec 2026:
	// "lets just make all plain blocks diggable"), none out of brick; a rock thrown at a
	// kobold hurts it for 1; two at a crate six off break it; one thrown at a shooter's nozzle, and
	// one onto a gout's plate, plug them; a tap on the plate takes its rock back.
	TestBoxes['rocks'] = {
		size: [16,14,4], light: 15, monsterSpeed: 0.01,
		player: { at: [12,3], face: [12,8], holding: 'pickaxe' },
		monsters: [ { name: 'kob', kind: 'kobold miner', at: [6,7], activity: 'stand' } ],
		terrain: [ { from: [0,13,0], to: [15,13,3], mat: 'WALL' }, { from: [11,13,0], to: [13,13,3], mat: 'CLIMB' }, { from: [10,9,0], mat: 'CRATE' } ],
		things: [ { trap: 'fireball shooter', at: [8,13,1], face: [0,-1], aims: 'target' }, { trap: 'fire gout', at: [3,8] } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.trap = (kind) => traps.list.find( t => t.kindName == kind ), window.lying = () => play.things.filter( t => t.name == "rock" && !t.flight ).length, play.setUse( true )' },
			// the pickaxe
			{ do: 'put( 12, 11 )' }, { run: 0.1 },
			{ expect: 'play.world.getBlock( ...at( 12, 13, 1 ) ).digs.yields == "rock" && play.world.getBlock( ...at( 6, 13, 1 ) ).digs.yields === null', say: 'the climbable stone digs out a rock; the brick wall nothing (Ken, d2: no rock from brick)' },
			{ do: 'hit( 12, 13, 1, 0.5 )' }, { run: 0.2 }, { do: 'hit( 12, 13, 1, 0.5 )' }, { run: 0.2 },
			{ expect: 'blockAt( 12, 13, 1 ) != "AIR" && has( "rock" ) == 0', say: 'two strikes: it cracks, still there' },
			{ do: 'hit( 12, 13, 1, 0.5 )' }, { run: 1 },
			{ expect: 'blockAt( 12, 13, 1 ) == "AIR" && has( "rock" ) == 1', say: 'the third: dug out, a rock taken' },
			{ expect: '( () => { let n = 0; for( let i=0 ; i<60 ; ++i ) n += !!play.sackRocks( { x: i, y: 3, z: 1 } ); return n > 10 && n < 40; } )()', say: 'about four sacks in ten have rocks in them (SackRocks)' },
			// at a kobold
			{ do: 'play.held = play.thing( "rock", 5 ), put( 6, 3 )' }, { run: 0.1 },
			{ do: 'aimAt( kob ), play.tap( 0, 0 )' },
			{ expect: 'play.held.count == 4 && play.things.some( t => t.name == "rock" && t.flight && t.flight.hurt )', say: 'one rock thrown, the rest still held' },
			{ run: 1.5 },
			{ expect: 'Math.abs( kob.hp - 2 ) < 1e-6 && kob.angry', say: 'it hit the kobold for 1, and it\'s angry' },
			{ expect: 'lying() == 1', say: 'the rock lies where it fell' },
			// at a crate, six off
			{ do: 'put( 10, 3 )' }, { run: 0.1 },
			{ do: 'hit( 10, 9, 0 )' }, { run: 1.5 },
			{ expect: 'blockAt( 10, 9, 0 ) == "CRATE" && Object.values( play.dents ).length == 1', say: 'a rock at a crate six off: struck, it stands' },
			{ do: 'hit( 10, 9, 0 )' }, { run: 1.5 },
			{ expect: 'blockAt( 10, 9, 0 ) == "AIR"', say: 'a second: broken' },
			// a shooter's nozzle, from out of its lane
			{ do: 'put( 11, 9 )' }, { run: 0.1 },
			{ do: 'keep.n = play.held.count, hit( 8, 13, 1, 0.5 )' }, { run: 1.5 },
			{ expect: 'trap( "fireball shooter" ).plug && trap( "fireball shooter" ).plug.name == "rock" && play.held.count == keep.n - 1 && play.noticeEl.textContent == "Plugged!"', say: 'a rock thrown at the shooter\'s nozzle plugs it' },
			// a gout's plate
			{ do: 'put( 3, 4 ), keep.lying = lying()' }, { run: 0.1 },
			{ do: 'hit( 3, 8, -1, 1 )' }, { run: 1.5 },
			{ expect: 'trap( "fire gout" ).plates[0].plug && trap( "fire gout" ).plates[0].plug.name == "rock" && lying() == keep.lying', say: 'one thrown onto the gout\'s plate plugs it, no longer lying about' },
			{ do: 'play.held = null, play.setUse( false ), keep.r = has( "rock" ), put( 3, 7 )' }, { run: 0.1 },
			{ do: 'aimCell( 3, 8, -1, 1 ), play.tap( 0, 0 )' }, { run: 1 },
			{ expect: '!trap( "fire gout" ).plates[0].plug && has( "rock" ) == keep.r + 1', say: 'a tap on the plate takes its rock back' },
			{ shot: 'thrown' },
		],
	};

	// The wrench (Ken, 7 Dec 2026: "add a new tool called a wrench. this is the key tool for gnomish
	// activities. using it on any trap disassembles it. gouts and wall shooter yield a flask of naphtha.
	// spear trap yields five throwable spears ... the disassembled spear trap also yields a rock. The
	// wall holes and also the floor button disappear"): a shooter's nozzle in the wall at y 13, a gout
	// at 3,8, a wall spear in a hall of its own (x 11 to 13), its holed wall in the wall at y 13. Each
	// taken apart with a tap: gone from the traps, every block it made back as it was, its yield in
	// the pack. A tap on a plain wall says what a wrench is for.
	TestBoxes['wrench'] = {
		size: [16,14,4], light: 15, monsters: [],
		player: { at: [8,3], face: [8,8], holding: 'wrench' },
		terrain: [ { from: [0,13,0], to: [15,13,3], mat: 'WALL' }, { from: [10,6,0], to: [10,12,3], mat: 'WALL' }, { from: [14,6,0], to: [14,12,3], mat: 'WALL' } ],
		things: [ { trap: 'fireball shooter', at: [8,13,1], face: [0,-1], aims: 'target' }, { trap: 'fire gout', at: [3,8] }, { trap: 'wall spear', at: [12,11], wall: [0,2] } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.aimPoint = (w) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ w[0]-e[0], w[1]-e[1], w[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.trap = (kind) => traps.list.find( t => t.kindName == kind ), play.setUse( true )' },
			{ do: 'keep.p = {}, traps.list.forEach( t => keep.p[t.kindName] = t.parts.slice() ), window.restored = (kind) => keep.p[kind].length > 0 && keep.p[kind].every( ([x,y,z,b]) => play.world.getBlock( x, y, z ) === b && b.id.indexOf( "SPEAR" ) < 0 && b.id.indexOf( "PLATE" ) < 0 && b.id.indexOf( "NOZZLE" ) < 0 )' },
			{ expect: 'traps.list.length == 3 && play.held.name == "wrench"', say: 'three traps, the wrench in hand' },
			// the shooter
			{ do: 'put( 8, 10 )' }, { run: 0.1 }, { do: 'hit( 8, 13, 1, 0.5 )' }, { run: 0.3 },
			{ expect: '!trap( "fireball shooter" ) && restored( "fireball shooter" ) && has( "flask of naphtha" ) == 1 && play.held.name == "wrench"', say: 'the shooter taken apart: its nozzle wall again, a flask of naphtha' },
			// the gout
			{ do: 'put( 3, 6 )' }, { run: 0.1 }, { do: 'hit( 3, 8, -1, 1 )' }, { run: 0.3 },
			{ expect: '!trap( "fire gout" ) && restored( "fire gout" ) && has( "flask of naphtha" ) == 2', say: 'the gout taken apart: its plate floor again, a second flask' },
			// the wall spear
			{ do: 'put( 12, 10 )' }, { run: 0.1 }, { do: 'hit( 12, 13, 1, 0.5 )' }, { run: 0.3 },
			{ expect: '!trap( "wall spear" ) && restored( "wall spear" ) && has( "spear" ) == 5 && has( "rock" ) == 1 && traps.list.length == 0', say: 'the wall spear taken apart: its holes and its button gone, five spears and a rock' },
			{ do: 'put( 5, 10 )' }, { run: 0.6 }, { do: 'play.noticeEl.textContent = "", hit( 5, 13, 1, 0.5 )' }, { run: 0.1 },
			{ expect: '/A wrench can only/.test( play.noticeEl.textContent )', say: 'on a plain wall it says what it\'s for' },
		],
	};

	// Bulky things and shields, hp, and what flies (Ken, 8 Dec 2026): the wrench takes a door off its
	// hinges, into the hand (bulky: the pack won't take it, so it's set down ahead; crawling drops it),
	// and a chest's lid off; held, each is a shield toward a blow (the door all of it, "Thud!"; the lid
	// half). A spear thrown at a wall lodges in it at the angle it flew; a rock in water sinks, in pitch
	// floats; a throw goes through a portcullis. Hit to no hp, one drops what's held, the hand rimmed
	// red, and a thing one would take is tossed up and lands where it lay; healing waits 10 s, then
	// comes 20% each 2 s. A flask plugging a gout breaks as it's weighed: naphtha flares it, wide and fierce.
	TestBoxes['bulky'] = {
		size: [16,16,4], light: 15,
		player: { at: [8,10], face: [8,13], holding: 'wrench' },
		monsters: [ { name: 'gob', kind: 'goblin', at: [14,3], activity: 'stand' } ],
		terrain: [
			{ from: [0,13,0], to: [15,13,3], mat: 'WALL' }, { from: [8,13,0], mat: 'PLAIN_DOOR_LATCH' }, { from: [8,13,1], mat: 'PLAIN_DOOR' },
			{ from: [3,10,0], mat: 'CHEST' },
			{ from: [11,5,-1], to: [13,7,-1], mat: 'WATER' }, { from: [2,5,-1], to: [4,7,-1], mat: 'PITCH' },
			{ from: [0,1,0], to: [5,1,3], mat: 'WALL' }, { from: [2,1,0], mat: 'PORTCULLIS_TEETH_X' }, { from: [2,1,1], mat: 'PORTCULLIS_X' },
		],
		things: [ { trap: 'fire gout', at: [12,10] } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.aimPoint = (w) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ w[0]-e[0], w[1]-e[1], w[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.trap = (kind) => traps.list.find( t => t.kindName == kind ), play.setUse( true )' },
			{ do: 'keep.sounds = [], keep.snd = play.sound.bind( play ), play.sound = (w) => { keep.sounds.push( w ); keep.snd( w ); }, window.blowFrom = (m) => monsters.hitPlayer( m, Math.atan2( P.pos.x - m.pos.x, P.pos.y - m.pos.y ) )' },
			// the door
			{ do: 'hit( 8, 13, 0, 0.8 )' }, { run: 0.6 },
			{ expect: 'blockAt( 8, 13, 0 ) == "PLAIN_DOOR_LATCH" && play.held.name == "wrench"', say: 'shut, the door\'s hinges are out of the wrench\'s reach (Ken: "wrench only works on open doors")' },
			{ do: 'play.swingOpen( ...at( 8, 13, 0 ) )' }, { run: 0.3 },
			{ do: 'keep.leaf = at( 8, 13, 0 ), aimPoint( [ keep.leaf[0] + 0.06, keep.leaf[1] + 0.5, keep.leaf[2] + 0.8 ] ), play.tap( 0, 0 )' }, { run: 0.6 },	// its leaf, against the jamb at x-
			{ expect: 'blockAt( 8, 13, 0 ) == "AIR" && blockAt( 8, 13, 1 ) == "AIR" && play.held.name == "door" && has( "wrench" ) == 1', say: 'open, the wrench takes it off its hinges: in the hand; the wrench to the pack' },
			// held to the left (Ken: "if it comes from zero degrees, straight ahead, the shield would not actually catch it.
			// but if I rotate look to the right appropriately, then the shield would catch it")
			{ do: 'keep.hp = play.hp, gob.pos.x = P.pos.x, gob.pos.y = P.pos.y + 1.5, gob.body.lastUpdate = null, P.yaw = 0, blowFrom( gob )' },
			{ expect: 'play.hp == keep.hp - 1 && !keep.sounds.includes( "Thud" ) && !play.shieldHit', say: 'a blow from straight ahead misses the door, held to the left: one hp gone (Ken: "all monsters now do one damage on hit")' },
			{ do: 'keep.hp = play.hp, P.yaw = 50*Math.PI/180, P.velocity = new Vector( 0, 0, 0 ), blowFrom( gob )' },
			{ expect: 'play.hp == keep.hp && keep.sounds.includes( "Thud" ) && play.shieldHit.size == 2', say: 'turned 50° right, the door meets it: Thud!, no harm; it shivers, as big as the blow' },
			{ do: 'P.yaw = -60*Math.PI/180, P.velocity = new Vector( 0, 0, 0 ), blowFrom( gob )' },
			{ expect: 'play.hp == keep.hp - 1', say: 'turned left, it lands' },
			{ do: 'monsters.list = monsters.list.filter( m => m !== gob ), put( 8, 10 ), P.yaw = 0, play.toPack()' }, { run: 0.3 },
			{ expect: '!play.held && play.things.some( t => t.name == "door" ) && !play.slots.some( t => t && t.name == "door" )', say: 'the pack won\'t take the door: it\'s set down ahead' },
			{ do: 'play.take( play.things.find( t => t.name == "door" ), gameTime() )' }, { run: 0.6 },
			{ expect: 'play.held && play.held.name == "door"', say: 'taken up again, into the hand' },
			{ do: 'P.crawl = true' }, { run: 0.1 },
			{ expect: '!play.held && play.things.some( t => t.name == "door" )', say: 'crawling drops it' },
			{ do: 'P.crawl = false, play.held = play.thing( "wrench", 1 ), play.setUse( true ), put( 3, 8 )' }, { run: 0.2 }, { do: 'hit( 3, 10, 0, 0.4 )' }, { run: 0.6 },
			{ expect: 'blockAt( 3, 10, 0 ) == "CHEST_TOPLESS" && play.held.name == "chest lid"', say: 'the wrench on a chest: its lid in the hand, the chest topless' },
			{ do: 'keep.hp = play.hp, gob.pos.x = P.pos.x, gob.pos.y = P.pos.y + 1.5, P.yaw = 45*Math.PI/180, blowFrom( gob )' },
			{ expect: 'Math.abs( play.hp - ( keep.hp - 0.5 ) ) < 1e-9', say: 'turned right to it, the lid takes half a blow' },
			{ do: 'P.crawl = true' }, { run: 0.3 },
			{ expect: 'play.held && play.held.name == "chest lid"', say: 'the lid, but not the door, can be crawled with' },
			{ do: 'P.lastDrop = 5, P.falls += 1' }, { run: 0.1 },
			{ expect: '!play.held && play.things.some( t => t.name == "chest lid" ) && P.crawl && P.downed', say: 'forced down (a hard fall, as a knock-down), it\'s dropped; the posture button red (downed)' },
			{ do: 'P.crawl = false, play.held = play.thing( "chest lid", 1 )' }, { run: 0.1 },
			{ expect: '!P.downed', say: 'up again, the posture button is itself' },
			{ do: 'play.held = null, play.setUse( false ), put( 3, 8 )' }, { run: 0.6 }, { do: 'keep.n = play.noticeEl.textContent, hit( 3, 10, 0, 0.4 )' }, { run: 0.6 },
			{ expect: 'play.noticeEl.textContent != keep.n && blockAt( 3, 10, 0 ) == "CHEST_TOPLESS"', say: 'topless, still a chest: a tap opens it' },
			// what flies
			{ do: 'put( 6, 10 ), play.held = play.thing( "spear", 1 ), aimCell( 6, 13, 1, 0.5 ), play.throwAt( 0, 0 )' }, { run: 1 },
			{ expect: '( (t) => t && t.pose && !t.flight && Math.abs( t.pose.tilt ) > 0.1 && t.at[1] > at( 6, 12, 0 )[1] + 0.3 )( play.things.find( t => t.name == "spear" ) )', say: 'a spear thrown at the wall lodges in it, at the angle it flew' },
			{ do: 'keep.sp = play.things.find( t => t.name == "spear" ), play.take( keep.sp, gameTime() )' }, { run: 0.6 },
			{ expect: 'has( "spear" ) == 1 && !keep.sp.pose', say: 'a tap takes it back out' },
			{ do: 'put( 12, 3 ), play.held = play.thing( "rock", 1 ), aimCell( 12, 6, -1, 0.9 ), play.throwAt( 0, 0 )' }, { run: 2 },
			{ do: 'put( 3, 3 ), play.held = play.thing( "rock", 1 ), aimCell( 3, 6, -1, 0.9 ), play.throwAt( 0, 0 )' }, { run: 2 },
			{ do: 'keep.rw = play.things.find( t => t.name == "rock" && Math.floor( t.at[0] ) == at( 12, 6, 0 )[0] ), keep.rp = play.things.find( t => t.name == "rock" && Math.floor( t.at[0] ) == at( 3, 6, 0 )[0] )' },
			{ expect: 'keep.rw && keep.rp && !keep.rw.flight && !keep.rp.flight && keep.rw.at[2] <= at( 12, 6, -1 )[2] + 1e-6 && keep.rp.at[2] > at( 3, 6, -1 )[2] + 0.3', say: 'a rock thrown into water sinks to its bottom; one into pitch floats at its top' },
			{ do: 'keep.f = play.arc( [ at( 2, 3, 0 )[0]+0.5, at( 2, 3, 0 )[1]+0.5, at( 2, 3, 0 )[2]+1.2 ], [ at( 2, 0, 0 )[0]+0.5, at( 2, 0, 0 )[1]+0.5, at( 2, 0, 0 )[2] ], 0 ), keep.g = play.arc( [ at( 4, 3, 0 )[0]+0.5, at( 4, 3, 0 )[1]+0.5, at( 4, 3, 0 )[2]+1.2 ], [ at( 4, 0, 0 )[0]+0.5, at( 4, 0, 0 )[1]+0.5, at( 4, 0, 0 )[2] ], 0 )' },
			{ expect: '!keep.f.hit && keep.g.hit', say: 'a throw goes through the portcullis; at the wall beside it, it stops' },
			// no hp
			{ do: 'put( 8, 6 ), play.held = play.thing( "rock", 1 ), keep.r = play.thing( "rock", 1 ), play.putDown( keep.r, play.fall( [ at( 8, 8, 0 )[0]+0.5, at( 8, 8, 0 )[1]+0.5, at( 8, 8, 0 )[2]+0.5 ] ) ), keep.r0 = keep.r.at.slice(), play.hurt( 10 ), keep.t0 = gameTime()' }, { run: 0.1 },
			{ expect: 'play.hp == 0 && !play.held && play.handEl.classList.contains( "off" ) && play.hpEl.classList.contains( "shown" )', say: 'no hp: what\'s held dropped, the hand rimmed red, the bar shown' },
			{ do: 'keep.flash = 0, keep.anim = play.handEl.animate, play.handEl.animate = (k,o) => { if( /230,40,40/.test( k[0].backgroundColor ) ) ++keep.flash; return keep.anim ? keep.anim.call( play.handEl, k, o ) : null; }, play.take( keep.r, gameTime() ), play.setUse( true )' }, { run: 0.1 },
			{ expect: 'keep.r.flight && !play.useMode && play.things.includes( keep.r ) && keep.flash == 2 && /Too hurt/.test( play.noticeEl.textContent )', say: 'a thing one would take is tossed up, and Use mode refused, the hand flashing red each time and saying why' },
			{ run: 0.6 },
			{ expect: '!keep.r.flight && Math.hypot( ...keep.r.at.map( (v,i) => v - keep.r0[i] ) ) < 1e-6', say: 'it lands where it lay' },
			// The red is one's hp (Ken, 8 Dec 2026: "the actual health is what the red bar shows"): a heal shows
			// green first and the red rises to it; a hurt halts it ("progress towards green is halted if any yellow appears").
			{ until: 'play.healTo > 0', max: 13 },
			{ expect: 'play.hp < play.healTo && Math.abs( gameTime() - keep.t0 - 12 ) < 0.2', say: 'the first heal, 12 s after the hurt: green to 20% at once, the red only beginning to rise' },
			{ until: 'play.hp >= play.healTo', max: 1 },
			{ expect: 'Math.abs( play.hp - 1 ) < 1e-9 && !play.handEl.classList.contains( "off" )', say: 'the red rises to it: hp 1, the hand of use again' },
			{ until: 'play.healTo > play.hp', max: 3 }, { run: 0.2 },
			{ expect: 'play.hp > 1 && play.hp < 2 && play.healTo == 2', say: 'the next pulse: green to 40%, the red on its way' },
			{ do: 'keep.h = play.hp, play.hurt( 0.1 ), keep.t0 = gameTime()' }, { run: 0.5 },
			{ expect: 'Math.abs( play.hp - ( keep.h - 0.1 ) ) < 1e-9 && play.healTo == play.hp', say: 'a hurt halts it: the green gone, the red where the hurt left it' },
			{ until: 'play.hp >= 5', max: 25 },
			{ expect: 'Math.abs( gameTime() - keep.t0 - 18.6 ) < 0.2 && play.hpEl.classList.contains( "shown" )', say: 'healing again 12 s on, full in four more pulses of 20% each 2 s; the bar still shown' },
			{ run: 3.2 },
			{ expect: '!play.hpEl.classList.contains( "shown" )', say: 'hidden 3 s after it\'s full' },
			// a flask in a gout
			{ do: 'put( 12, 9 ), play.setUse( false ), play.held = play.thing( "flask of naphtha", 1 )' }, { run: 0.1 }, { do: 'hit( 12, 10, -1, 1 )' }, { run: 0.2 },
			{ expect: 'traps.list[0].plates[0].plug && traps.list[0].plates[0].plug.name == "flask of naphtha"', say: 'a flask of naphtha plugs the gout' },
			{ do: 'keep.hp = play.hp, keep.sounds = [], put( 12, 10 )' }, { run: 0.3 },
			{ expect: 'keep.sounds.includes( "Smash" ) && !traps.list[0].plates[0].plug && traps.list[0].flaming && traps.flaring( traps.list[0].plates[0], gameTime() ) && Math.abs( play.hp - ( keep.hp - 1 ) ) < 1e-9', say: 'weighed, it breaks: Smash!, and the gout flares: lit, it burns for twice its half point' },
			{ run: 1 },
			{ expect: '!traps.flaring( traps.list[0].plates[0], gameTime() )', say: 'its flare is over in a second' },
		],
	};

	// How they look (Ken, 8 Dec 2026): a chest opened, its lid swung back; a door held, see-through,
	// before one; a spear lodged in a wall at the angle it flew; the jammed portcullis's brass wedge.
	TestBoxes['bulky-look'] = {
		size: [12,12,4], light: 15, monsters: [],
		player: { at: [6,4], face: [6,9] },
		terrain: [
			{ from: [0,9,0], to: [11,9,3], mat: 'WALL' }, { from: [4,7,0], mat: 'CHEST' }, { from: [8,7,0], mat: 'CHEST' },
			{ from: [6,9,0], mat: 'PORTCULLIS_TEETH_X' }, { from: [6,9,1], mat: 'PORTCULLIS_X' },
		],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }, window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }' },
			{ do: 'put( 4, 5 ), P.yaw = 0' }, { run: 0.3 }, { do: 'hit( 4, 7, 0, 0.5 )' }, { run: 0.6 },
			{ expect: '/CHEST_OPEN/.test( play.world.getBlock( ...at( 4, 7, 0 ) ).id )', say: 'opened, the chest stays, its lid swung back' },
			{ do: 'play.jam( { x: at( 6, 9, 0 )[0], y: at( 6, 9, 0 )[1], z: at( 6, 9, 0 )[2], block: play.world.getBlock( ...at( 6, 9, 0 ) ) } ), put( 2, 7 ), play.held = play.thing( "spear", 2 ), aimCell( 2, 9, 1, 0.6 ), play.throwAt( 0, 0 )' }, { run: 1 },
			{ do: 'play.held = play.thing( "spear", 1 ), aimCell( 3, 9, 0, 0.3 ), play.throwAt( 0, 0 )' }, { run: 1 },
			{ do: 'put( 6, 4 ), P.yaw = 0, P.pitch = -0.2, play.held = play.thing( "door", 1 ), play.hurt( 2 )' }, { run: 0.8 },
			{ shot: 'held door' },
			{ do: 'play.shieldStruck( 1 )' }, { run: 0.03 },
			{ shot: 'door shivers, least' },
			{ do: 'play.shieldStruck( 2 )' }, { run: 0.03 },
			{ shot: 'door shivers, more' },
			{ do: 'play.held = play.thing( "chest lid", 1 )' }, { run: 0.2 },
			{ shot: 'held lid' },
			{ do: 'play.held = null, put( 3, 5 ), P.yaw = 0.25, P.pitch = -0.15' }, { run: 0.3 },
			{ shot: 'chest and spears' },
		],
	};

	// A shield meets a fireball, not a gout (Ken, 8 Dec 2026: "shield blocks fireballs, but not floor gouts");
	// a shooter in an alcove shoots straight out of its hole, not at one ("when in an alcove/niche, it
	// always shoots straight ahead from its hole, not at the player").
	TestBoxes['shield-fire'] = {
		size: [16,16,4], light: 15, monsters: [],
		terrain: [ { from: [0,13,0], to: [15,13,3], mat: 'WALL' } ],
		player: { at: [8,6], face: 0 },
		things: [ { trap: 'fireball shooter', at: [8,13,1], face: [0,-1], aims: 'target' }, { trap: 'fire gout', at: [3,4] } ],
		steps: [
			{ do: 'keep.sounds = [], keep.snd = play.sound.bind( play ), play.sound = (w) => { keep.sounds.push( w ); keep.snd( w ); }, play.held = play.thing( "door", 1 ), P.yaw = 50*Math.PI/180' },
			{ until: 'traps.list[0].hits == 1', max: 3 },
			{ expect: 'play.hp == 5 && keep.sounds.includes( "Thud" ) && !P.leap && play.shieldHit', say: 'the door held toward it: Thud!, no harm, no throw' },
			{ do: 'play.held = play.thing( "chest lid", 1 ), P.yaw = 45*Math.PI/180' },
			{ until: 'traps.list[0].hits == 2', max: 4 },
			{ expect: 'play.hp == 4.5 && P.leap', say: 'the lid: half the harm, and half the throw' },
			{ until: '!P.leap && P.onGround', max: 1.5 },
			{ do: 'play.hp = play.healTo = 5, play.held = play.thing( "door", 1 ), P.pos.x = traps.list[1].plates[0].x + 0.5, P.pos.y = traps.list[1].plates[0].y - 0.45, P.yaw = 0, P.forward = 1' },
			{ until: 'traps.list[1].flaming', max: 1 }, { do: 'P.forward = 0' },
			{ expect: 'play.hp == 4.5', say: 'a gout lighting under one: the shield does nothing' },
			{ until: '!P.leap && P.onGround', max: 1.5 },
			// Straight ahead from an alcove's: one off its line isn't aimed at
			{ do: 'traps.list[0].aims = "ahead", P.pos.x = traps.list[0].x + 1.5, P.pos.y = traps.list[0].y - 5.5, play.held = null, traps.mark = traps.list[0].shots' },
			{ until: 'traps.list[0].shots > traps.mark', max: 4 },
			{ expect: 'traps.balls.some( b => b.live && b.dx == 0 && b.dy == -1 )', say: 'from an alcove, it shoots straight out of its hole' },
		],
	};

	// The wrench on a portcullis (Ken, 7 Dec 2026: "The wrench can jam, or unjam, a portcullis.
	// monsters capable of manipulating doors can not move a jammed portcullis"): the portcullis box's
	// doorway; jammed shut, a ghoul smelling dead flesh this side can't lift it, nor can one; freed,
	// the ghoul lifts it and comes through. And the sewer ooze (Ken: "oozes go right through any closed
	// portcullis"), beyond it, smelling food this side, seeps through it shut and jammed.
	TestBoxes['wrench-jam'] = {
		terrain: [
			{ from: [0,8,0], to: [15,8,3], mat: 'WALL' },
			{ from: [8,8,0], mat: 'PORTCULLIS_TEETH_X' },
			{ from: [8,8,1], mat: 'PORTCULLIS_X' },
		],
		player: { at: [8,5], face: [8,12], holding: 'wrench', food: 0 },
		monsters: [ { name: 'ghoul', kind: 'ghoul', at: [8,14], activity: 'stand' }, { name: 'ooze', kind: 'sewer ooze', at: [3,11], activity: 'stand', hang: false } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.aimPoint = (w) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ w[0]-e[0], w[1]-e[1], w[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.trap = (kind) => traps.list.find( t => t.kindName == kind ), play.setUse( true )' },
			{ do: 'aimCell( 8, 8, 0, 0.5 ), play.tap( 0, 0 )' }, { run: 0.1 },
			{ expect: 'blockAt( 8, 8, 0 ) == "PORTCULLIS_TEETH_JAMMED_X" && blockAt( 8, 8, 1 ) == "PORTCULLIS_JAMMED_X" && play.world.getBlock( ...at( 8, 8, 0 ) ).jammed', say: 'a tap with the wrench jams it, a wedge under its points' },
			{ do: 'play.setUse( false ), play.held = null, aimCell( 8, 8, 1, 0.5 ), play.noticeEl.textContent = "", play.tap( 0, 0 )' }, { run: 0.1 },
			{ expect: 'blockAt( 8, 8, 1 ) == "PORTCULLIS_JAMMED_X" && play.portcullises.length == 0', say: 'jammed, a tap won\'t lift it' },
			{ do: 'play.putDown( play.thing( "dead flesh", 1 ), at( 8, 6, 0 ).map( (v,i) => v + ( i < 2 ? 0.5 : 0 ) ) )' },
			{ run: 8 },
			{ expect: 'ghoul.pos.y > at( 8, 9, 0 )[1] && blockAt( 8, 8, 1 ) == "PORTCULLIS_JAMMED_X"', say: 'the ghoul, smelling the flesh, can\'t lift it' },
			{ do: 'play.held = play.thing( "wrench", 1 ), play.setUse( true ), aimCell( 8, 8, 0, 0.5 ), play.tap( 0, 0 )' }, { run: 0.1 },
			{ expect: 'blockAt( 8, 8, 0 ) == "PORTCULLIS_TEETH_X" && blockAt( 8, 8, 1 ) == "PORTCULLIS_X"', say: 'a second tap frees it' },
			// Its wedge tapped, bare-handed (Ken, 8 Dec 2026: "tapping the wedge unjams it")
			{ do: 'play.tap( 0, 0 )' }, { run: 0.1 },
			{ do: 'play.setUse( false ), play.held = null, aimCell( 8, 8, 0, 0.6 ), play.tap( 0, 0 )' }, { run: 0.1 },
			{ expect: 'blockAt( 8, 8, 0 ) == "PORTCULLIS_TEETH_JAMMED_X" && /tap the brass wedge/.test( play.noticeEl.textContent )', say: 'jammed again, a tap on its grate says to tap the wedge' },
			{ do: 'aimCell( 8, 8, 0, 0.06 ), play.tap( 0, 0 )' }, { run: 0.1 },
			{ expect: 'blockAt( 8, 8, 0 ) == "PORTCULLIS_TEETH_X" && blockAt( 8, 8, 1 ) == "PORTCULLIS_X"', say: 'a tap on the wedge knocks it out: freed' },
			{ do: 'put( 2, 3 )' },
			{ until: 'ghoul.pos.y < at( 8, 8, 0 )[1]', max: 30 },
			{ expect: 'true', say: 'freed, the ghoul lifts it and comes through' },
		],
	};

	// The ooze seeps through what doesn't fill its block (Ken, 7 Dec 2026: "oozes go right through any
	// closed portcullis. They also walk through the door adjacent timbers. things that do not actually
	// fully fill their space as a block are basically walkable by ooze"; js/dataBlocks.js, fillsCell,
	// seepable): a wall at y 8 with a shut portcullis in it; food this side; the ooze beyond comes
	// through it, a rat beyond can't. A crate is no wall to it either, but it stands on one's top.
	TestBoxes['ooze-seeps'] = {
		terrain: [
			{ from: [0,8,0], to: [15,8,3], mat: 'WALL' },
			{ from: [8,8,0], mat: 'PORTCULLIS_TEETH_X' },
			{ from: [8,8,1], mat: 'PORTCULLIS_X' },
		],
		player: { at: [2,2], food: 0 },
		monsters: [ { name: 'ooze', kind: 'sewer ooze', at: [8,11], activity: 'stand', hang: false }, { name: 'rat', kind: 'giant rat', at: [12,11], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.aimPoint = (w) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ w[0]-e[0], w[1]-e[1], w[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.trap = (kind) => traps.list.find( t => t.kindName == kind ), play.setUse( true )' },
			{ expect: '!BlockType.PORTCULLIS_X.fillsCell && BlockType.PORTCULLIS_X.seepable && BlockType.MINE_TIMBER.seepable && BlockType.STONE.fillsCell && !BlockType.STONE.seepable && !BlockType.BRIDGE.fillsCell', say: 'a portcullis and a timber don\'t fill their blocks, stone does (fillsCell)' },
			{ do: 'play.putDown( play.thing( "food", 3 ), at( 8, 6, 0 ).map( (v,i) => v + ( i < 2 ? 0.5 : 0 ) ) )' },
			{ until: 'ooze.pos.y < at( 8, 8, 0 )[1]', max: 20 },
			{ expect: 'blockAt( 8, 8, 0 ) == "PORTCULLIS_TEETH_X" && rat.pos.y > at( 8, 9, 0 )[1]', say: 'the ooze seeps through the shut portcullis; the rat stays beyond' },
		],
	};

	// Thrown (Ken, 7 Dec 2026: "spear trap yields five throwable spears, like rocks but they just look
	// different, and does no damage to skeletons ... spears that hit stick in their target at the point
	// of impact and do no knockback. rocks that hit also do no knockback, but an hit on the 'head' ...
	// stuns eligible monsters for two seconds"): a spear at a cultist sticks in it, goes where it
	// goes, and falls when it dies; one at a skeleton glances off unharmed; a rock at another's head
	// hurts it for 1, unmoved, and stuns it two seconds.
	TestBoxes['thrown'] = {
		size: [16,14,4], light: 15, monsterSpeed: 0.01,
		player: { at: [8,2], face: [8,8] },
		monsters: [ { name: 'cult', kind: 'cultist', at: [5,8], activity: 'stand' }, { name: 'sk', kind: 'skeleton', at: [11,8], activity: 'stand' }, { name: 'cult2', kind: 'cultist', at: [8,9], activity: 'stand' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.aimPoint = (w) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ w[0]-e[0], w[1]-e[1], w[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.trap = (kind) => traps.list.find( t => t.kindName == kind ), play.setUse( true )' },
			{ do: 'play.held = play.thing( "spear", 5 ), keep.hp = cult.hp, keep.sk = sk.hp, keep.knocks = 0, keep.knock = monsters.knock, monsters.knock = function(...a) { keep.knocks += 1; return keep.knock.apply( this, a ); }' }, { run: 0.1 },
			{ do: 'aimAt( cult ), play.tap( 0, 0 )' }, { run: 1.5 },
			{ expect: 'cult.hp == keep.hp - 1 && play.held.count == 4', say: 'a spear hurts the cultist for 1' },
			{ expect: 'play.stuck.some( t => t.name == "spear" && t.stuck.in && t.stuck.in.m === cult ) && !play.things.some( t => t.name == "spear" )', say: 'and sticks in it' },
			{ expect: 'keep.knocks == 0 && !cult.conditions.stunned', say: 'no knock back, no stun' },
			{ do: 'keep.c0 = play.stuck.find( t => t.stuck.in ).stuck.c[0], keep.x0 = cult.pos.x, cult.pos.x += 1' }, { run: 0.1 },
			{ expect: 'Math.abs( play.stuck.find( t => t.stuck.in ).stuck.c[0] - keep.c0 - ( cult.pos.x - keep.x0 ) ) < 0.1 && cult.pos.x - keep.x0 > 0.9', say: 'it goes where the cultist goes' },
			{ do: 'monsters.struck( cult, 10, 0, [ cult.pos.x, cult.pos.y, cult.pos.z + 1 ] )' }, { run: 1 },
			{ expect: 'cult.dead && !play.stuck.some( t => t.stuck.in ) && play.things.some( t => t.name == "spear" && !t.flight )', say: 'dead, the spear falls where it was' },
			{ do: 'aimAt( sk ), play.tap( 0, 0 )' }, { run: 1.5 },
			{ expect: 'sk.hp == keep.sk && play.things.filter( t => t.name == "spear" && !t.flight ).length == 2 && !play.stuck.some( t => t.stuck.in )', say: 'one at the skeleton passes through it as if it weren\'t there, unharmed, onto the floor beyond (Hurled, passes)' },
			{ do: 'play.held = play.thing( "rock", 3 ), keep.hp2 = cult2.hp, aimPoint( monsters.headAt( cult2 ) ), play.tap( 0, 0 )' }, { run: 1.2 },
			{ expect: 'cult2.hp == keep.hp2 - 1 && monsters.under( cult2, "stunned", gameTime() ) && keep.knocks == 0', say: 'a rock on the head hurts it for 1, stuns it, knocks it not back' },
			{ run: 1.5 },
			{ expect: '!monsters.under( cult2, "stunned", gameTime() )', say: 'two seconds later it comes to' },
			{ expect: '!monsters.afflict( { kind: "ghost", conditions: {} }, "stunned" ) && !monsters.afflict( { kind: "sewer ooze", conditions: {} }, "stunned" )', say: 'a ghost can\'t be stunned, nor an ooze, which has no head' },
		],
	};

	// The empty flask and the lantern on the ground (Ken, 7 Dec 2026: "there is an item Empty Vial. Use
	// mode on naptha, pitch, or water removes said block ... and give a Vial of X"; d4: "a lantern
	// not in hand or the light slot can be lit, but in ordinary slots it is always both put out and
	// can not be lit"): pools of naphtha, pitch and water a block deep; a flask filled from each,
	// the block gone. A lit lantern put down glows where it lies; stowed in a plain slot, it's out.
	TestBoxes['vials'] = {
		size: [16,12,4], light: 15, monsters: [],
		player: { at: [8,2], face: [8,6] },
		terrain: [
			{ from: [3,6,-1], to: [4,7,-1], mat: 'NAPHTHA' }, { from: [7,6,-1], to: [8,7,-1], mat: 'PITCH' }, { from: [11,6,-1], to: [12,7,-1], mat: 'WATER' },
		],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.aimPoint = (w) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ w[0]-e[0], w[1]-e[1], w[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.trap = (kind) => traps.list.find( t => t.kindName == kind ), play.setUse( true )' },
			{ do: 'play.held = play.thing( "empty flask", 3 ), put( 3, 4 )' }, { run: 0.1 }, { do: 'hit( 3, 6, -1, 0.8 )' }, { run: 0.1 },
			{ expect: 'blockAt( 3, 6, -1 ) == "AIR" && has( "flask of naphtha" ) == 1 && has( "empty flask" ) == 2', say: 'naphtha: the block taken, a flask of naphtha' },
			{ do: 'put( 7, 4 )' }, { run: 0.6 }, { do: 'hit( 7, 6, -1, 0.8 )' }, { run: 0.1 },
			{ expect: 'blockAt( 7, 6, -1 ) == "AIR" && has( "flask of pitch" ) == 1', say: 'pitch: a flask of pitch' },
			{ do: 'put( 11, 4 )' }, { run: 0.6 }, { do: 'hit( 11, 6, -1, 0.8 )' }, { run: 0.1 },
			{ expect: 'blockAt( 11, 6, -1 ) == "AIR" && has( "flask of water" ) == 1 && has( "empty flask" ) == 0 && play.held && play.held.name == "flask of water"', say: 'water: the last empty flask, in the hand, is the flask of water' },
			// the lantern
			{ do: 'put( 8, 3 ), play.held = play.thing( "lantern", 1 ), play.held.lit = true' }, { run: 0.1 },
			{ do: 'keep.l = play.held, play.held = null, play.putDown( keep.l, at( 6, 3, 0 ).map( (v,i) => v + ( i < 2 ? 0.5 : 0 ) ) )' }, { run: 0.5 },
			{ expect: 'keep.l.lit && blockAt( 6, 3, 0 ) == "LANTERN_GLOW"', say: 'a lit lantern put down glows where it lies' },
			{ do: 'play.take( keep.l )' }, { run: 1 },
			{ expect: 'blockAt( 6, 3, 0 ) == "AIR" && keep.l.lit && ( play.held === keep.l || play.slots.includes( keep.l ) )', say: 'taken up, its glow gone with it, still lit' },
			{ do: '( play.held === keep.l ? ( play.held = null ) : ( play.slots[ keep.l.slot ] = null ) ), keep.l.slot = null, keep.l.lit = true, keep.free = play.slots.findIndex( (s,i) => !s && i < play.capacity() ), play.stow( keep.l, [ [ keep.free, 1 ] ] )' },
			{ expect: 'keep.free >= 0 && play.slots[ keep.free ] === keep.l && !keep.l.lit', say: 'stowed in a plain slot, it\'s out' },
		],
	};

	// Hidden in pitch (Ken, 7 Dec 2026: "a player in a two high set of pitch blocks can not be seen by
	// anyone. a crawling player in a single ... pitch block also can not be seen ... all light levels
	// outside are, for rendering purposes, reduced by four"): a pit of pitch two deep, a shelf of it
	// one deep; a hostile kobold watching. In the two deep, hidden, unseen, the world dimmed four;
	// out, seen; in the one deep standing, seen; crawling, hidden.
	TestBoxes['pitch-hide'] = {
		size: [16,12,4], light: 15, monsterSpeed: 0.01,
		player: { at: [8,2], face: [8,9] },
		monsters: [ { name: 'kob', kind: 'kobold miner', at: [8,9], activity: 'stand' } ],
		terrain: [ { from: [7,4,-2], to: [9,5,-1], mat: 'PITCH' }, { from: [3,4,-1], to: [4,5,-1], mat: 'PITCH' } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.put = (x,y) => { let [wx,wy,wz] = at( x, y, 0 ); P.pos = new Vector( wx+0.5, wy+0.5, wz ); P.velocity = new Vector( 0, 0, 0 ); }' },
			{ do: 'window.aimCell = (x,y,z,h=0.3) => { let [wx,wy,wz] = at( x, y, z ); play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ wx+0.5-e[0], wy+0.5-e[1], wz+h-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.aimPoint = (w) => { play.debugName = () => {}; play.rayAt = () => { let e = [ P.pos.x, P.pos.y, P.pos.z + P.getEyeHeight() ], d = [ w[0]-e[0], w[1]-e[1], w[2]-e[2] ], n = Math.hypot( ...d ); return [ e, d.map( v => v/n ) ]; }; }, window.hit = (x,y,z,h) => { aimCell( x, y, z, h ); play.tap( 0, 0 ); }, window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (n,t) => n + t.count, 0 ), window.trap = (kind) => traps.list.find( t => t.kindName == kind ), play.setUse( true )' },
			{ do: 'kob.homeYaw = kob.body.yaw = Math.atan2( P.pos.x - kob.pos.x, P.pos.y - kob.pos.y )' }, { run: 0.5 },
			{ expect: 'kob.seeing && !play.hidden', say: 'out in the open, the kobold sees one' },
			{ do: 'P.pos = new Vector( ...at( 8, 4, -2 ).map( (v,i) => v + ( i < 2 ? 0.5 : 0 ) ) ), P.velocity = new Vector( 0, 0, 0 )' }, { run: 0.5 },
			{ expect: 'play.hidden && !kob.seeing && play.render.dim == 4 && /Hidden/.test( play.noticeEl.textContent )', say: 'in the pitch two deep: hidden, unseen, the world four levels darker' },
			{ do: 'P.pos = new Vector( ...at( 3, 4, -1 ).map( (v,i) => v + ( i < 2 ? 0.5 : 0 ) ) ), P.velocity = new Vector( 0, 0, 0 ), P.crawl = false, P.crouch = false' }, { run: 0.5 },
			{ expect: '!play.hidden && play.render.dim == 0', say: 'standing in it a block deep: seen' },
			{ do: 'P.crawl = true' }, { run: 0.3 },
			{ expect: 'play.hidden', say: 'crawling in it: hidden' },
		],
	};

	// The bat flies (Ken, 7 Dec 2026: "the bat should continuously fly, never pausing. a stunned bat
	// falls from the air"; "a minimum bat height that, when below such, the bat rises. the bat is
	// permitted to fly at any altitude"): a giant bat wandering rises to its least height and never
	// stands; set higher, it stays there; stunned, it falls.
	TestBoxes['bat-flies'] = {
		size: [16,16,4], light: 15,
		player: { at: [2,2], face: [8,8] },
		monsters: [ { name: 'bat', kind: 'giant bat', at: [8,8], activity: 'wander' } ],
		watch: [ 'bat.lift', 'bat.mem.until' ],
		steps: [
			{ expect: 'bat.lift == 0', say: 'it starts on the floor' },
			{ run: 0.5 },
			{ expect: 'bat.lift > 0.2 && bat.lift < 1.2', say: 'moving, it climbs, a little at a time' },
			{ run: 2 },
			{ expect: 'Math.abs( bat.lift - 1.2 ) < 1e-6', say: 'at its least height, it climbs no more' },
			{ do: 'bat.lift = 1.8' }, { run: 1 },
			{ expect: 'Math.abs( bat.lift - 1.8 ) < 1e-6', say: 'higher, it keeps its height' },
			{ do: 'keep.still = 0, keep.last = [ bat.pos.x, bat.pos.y ]' },
			{ run: 6 },
			{ expect: '!bat.mem.until || bat.mem.until <= gameTime()', say: 'it never pauses between spots (Pauses: null)' },
			{ do: 'monsters.afflict( bat, "stunned" )' }, { run: 0.6 },
			{ expect: 'bat.lift == 0', say: 'stunned, it falls from the air' },
		],
	};

	// What the new things look like (Ken, 7 Dec 2026): a barrel opened, its lid askew (it doesn't
	// vanish: Containers, opened); a niche's bones, the skull at its end looking out (p5: "niche bones
	// ... an appropriate bone mix"); a portcullis jammed by the wrench, its wedge; six rocks, each its
	// own two cubes by its id (Varies); a spear, a flask of naphtha, the flasks (Ken, 8 Dec 2026: "merge flasks and vials into glass flask only").
	TestBoxes['looks-new'] = {
		size: [14,12,4], light: 15, monsters: [],
		player: { at: [6,1], face: [6,7], pitch: -32, food: 0 },
		terrain: [ { from: [0,8,0], to: [13,8,3], mat: 'WALL' }, { from: [9,8,0], mat: 'PORTCULLIS_TEETH_X' }, { from: [9,8,1], mat: 'PORTCULLIS_X' }, { from: [3,6,0], mat: 'BARREL' } ],
		things: [ { niche: [ [4,8,1], [5,8,1], [6,8,1] ] } ],
		steps: [
			{ do: 'window.at = (x,y,z) => play.carving.worldPos( play.carving.boxCell( [ x, y, z ], \'at\' ) ), window.blockAt = (x,y,z) => play.world.getBlock( ...at( x, y, z ) ).id, window.lay = (name,x,y,dx=0,dy=0) => play.putDown( play.thing( name, 1 ), at( x, y, 0 ).map( (v,i) => v + ( i == 0 ? 0.5+dx : i == 1 ? 0.5+dy : 0 ) ) )' },
			{ do: 'keep.food = play.food, ( ([x,y,z]) => play.open( { x: x, y: y, z: z, block: play.world.getBlock( x, y, z ), t: 1 } ) )( at( 3, 6, 0 ) ), ( ([x,y,z]) => play.jam( { x: x, y: y, z: z, block: play.world.getBlock( x, y, z ), t: 1 } ) )( at( 9, 8, 0 ) )' }, { run: 0.2 },
			{ expect: 'blockAt( 9, 8, 0 ) == "PORTCULLIS_TEETH_JAMMED_X"', say: 'the portcullis jammed' },
			{ expect: 'blockAt( 6, 8, 1 ).indexOf( "BONES_SKULL" ) == 0 && blockAt( 5, 8, 1 ) == "BONES"', say: 'the niche: bones, the skull at its end' },
			{ do: '[ [5,4,-0.25,0], [5,4,0.1,0.2], [6,4,-0.2,-0.1], [6,4,0.25,0.2], [7,4,0,0], [7,4,0.3,0.25] ].forEach( ([x,y,dx,dy]) => lay( "rock", x, y, dx, dy ) ), lay( "spear", 6, 3, 0, 0.2 ), lay( "flask of naphtha", 5, 3, -0.2 ), lay( "flask of naphtha", 5, 3, 0.25, -0.2 ), lay( "flask of pitch", 7, 3, -0.25, -0.2 ), lay( "empty flask", 7, 3, 0.1, 0.2 ), lay( "flask of water", 6, 3, 0.3, -0.3 ), lay( "wrench", 6, 3, -0.3, -0.3 )' },
			{ run: 1 },
			{ do: 'window.look = (x,y,pitch) => { let w = at( x, y, 0 ); P.yaw = Math.atan2( w[0]+0.5-P.pos.x, w[1]+0.5-P.pos.y ); P.pitch = pitch*Math.PI/180; }, look( 3, 6, -30 )' }, { run: 0.1 }, { shot: 'barrel' },
			{ do: 'look( 9, 8, -5 )' }, { run: 0.1 }, { shot: 'portcullis' },
			{ do: 'look( 6, 7, -32 )' }, { run: 0.1 },
			{ expect: 'blockAt( 3, 6, 0 ) == "BARREL_OPEN" && play.emptied[ Object.keys( play.emptied )[0] ]', say: 'the barrel opened: a food, and it stands, its lid askew' },
			{ expect: 'new Set( play.things.filter( t => t.name == "rock" ).map( t => t.id ) ).size == 6', say: 'six rocks, six ids' },
			{ shot: 'things' },
		],
	};
	// A working mine's gate and talk (js/organizeMine.js; Ken, 10 Dec 2026: "the civilized mine has a gated
	// (probably portcullis) entrance with a foreman standing beside it. chat with the foreman before
	// entering, but nobody attacks you. give miners interesting barks"): the gate held shut till one talks
	// with the foreman (Play.mineGateHeld), then raised by his choice (Play.mineTalk); near a miner, a bark.
	// Then the other states, their dwellers made and running.
	TestBoxes['mine-gate'] = {
		area: { kind: 'dungeon', plan: 'mines', seed: 5 },
		monsters: [],
		steps: [
			{ run: 0.5 },
			{ do: 'window.Gw = play.carving.worldPos( play.carving.gate.blocks[1] ), window.F = monsters.list.find( m => m.mine == "foreman" )' },
			{ expect: 'play.carving.mine.state == "working" && F && play.world.getBlock( ...Gw ).portcullis && !play.world.getBlock( ...Gw ).swung', say: 'a working mine: its foreman, and its gate shut' },
			{ expect: 'play.mineGateHeld( { x: Gw[0], y: Gw[1], z: Gw[2] } )', say: 'the gate held before talking' },
			{ do: 'play.mineTalk( { m: F, t: 1 } )' },
			{ expect: 'play.quests.line.startsWith( "The foreman" ) && play.quests.choices.length == 2', say: 'the foreman talks, two choices' },
			{ do: '( f => ( play.quests.shut(), f() ) )( play.quests.choices[0][1] )' },
			{ run: 3 },
			{ expect: '!play.world.getBlock( ...Gw ).portcullis || play.world.getBlock( ...Gw ).swung', say: 'raised: the foreman\'s choice' },
			{ do: 'play.mineTalk( { m: F, t: 1 } )' },
			{ expect: 'play.quests.line === null && play.noticeEl.textContent.includes( "Gate\'s up" )', say: 'talked to again, he says so in passing: nothing to answer' },
			{ do: '( m => { P.pos.x = m.pos.x+1; P.pos.y = m.pos.y; P.pos.z = m.pos.z; } )( monsters.list.find( m => m.mine == "miners" ) )' },
			{ run: 1 },
			{ expect: 'monsters.list.some( m => m.mine == "miners" && m.barked !== undefined )', say: 'a miner near barks' },
		],
	};
	// Its wildcatters men and dwarves, hostile by being wildcatters (Ken, 11 Dec 2026).
	TestBoxes['mine-unsanctioned'] = {
		area: { kind: 'dungeon', plan: 'mines', seed: 7, state: 'unsanctioned' },
		monsters: [],
		steps: [
			{ run: 5 },
			{ expect: '( w => w.length > 3 && w.every( m => /^(man|dwarf)$/.test( m.kind ) && m.hostile ) )( monsters.list.filter( m => m.mine == "wildcatters" ) )', say: 'its wildcatters men and dwarves, hostile' },
			{ expect: '!play.carving.gate', say: 'no gate' },
		],
	};
	// A flooded level (Ken, 10 Dec 2026: "the lower levels of a mine often flood, and sometimes an entire level
	// or two could be flooded, with air pockets in rooms or on the ceiling"): abandoned mine 7, its
	// bottom level full to its tunnels' tops: its dwellers swimmers, some in the water, running.
	TestBoxes['mine-flooded'] = {
		area: { kind: 'dungeon', plan: 'mines', seed: 7, state: 'abandoned' },
		monsters: [],
		steps: [
			{ run: 5 },
			{ expect: '( lv => lv.flood == "whole" && lv.waterTop > lv.base )( play.carving.mine.levels[ play.carving.mine.levels.length-1 ] )', say: 'its bottom level flooded whole' },
			{ expect: '( w => w.length > 0 && w.some( m => play.world.getBlock( Math.floor( m.pos.x ), Math.floor( m.pos.y ), Math.floor( m.pos.z ) + 1 ).isFluid ) )( monsters.list.filter( m => m.mine == "drowned" ) )', say: 'its dwellers the drowned, some under water' },
		],
	};
	// Digging in a mine (Ken, 10 Dec 2026: "the walls need to be mineable with pickaxe, and dirt diggable with
	// shovel. shovel doesnt work on rock, pickaxe does work on dirt"; rock 3 strikes, salt 2; rock salt stacks
	// 1; "an edge limit"): mine 5. A block of rock salt (Play.dig takes a tap's hit) struck by a shovel:
	// it cracks, then it's gone and a rock salt is taken; a shovel on stone does nothing; the digging data
	// (js/dataBlocks.js, DigKinds): bedrock never, salt 2 strikes, ore and rock 3, dirt anywhere.
	TestBoxes['mine-dig'] = {
		area: { kind: 'dungeon', plan: 'mines', seed: 5 },
		monsters: [],
		steps: [
			{ run: 0.3 },
			{ do: 'window.salt = ( () => { let c = play.carving, g = c.grid; for( let x=0 ; x<g.sx ; ++x ) for( let y=0 ; y<g.sy ; ++y ) for( let z=0 ; z<g.sz ; ++z ) { let [X,Y,Z] = c.worldPos( [ x+g.x0, y+g.y0, z+g.z0 ] ); if( play.world.getBlock(X,Y,Z).id.startsWith( "ROCK_SALT" ) ) return { x: X, y: Y, z: Z, block: play.world.getBlock(X,Y,Z), n: [0,0,1] }; } } )()' },
			{ do: 'window.has = (name) => play.carried().filter( t => t.name == name ).reduce( (a,t) => a + t.count, 0 ), play.fly = (sprite,from,to,k,done) => done()' },
			{ do: 'play.held = play.thing( "shovel", 1 ), play.dig( salt )' },
			{ expect: 'play.world.getBlock( salt.x, salt.y, salt.z ) === salt.block && play.noticeEl.textContent.includes( "1 of 2" )', say: 'a shovel on rock salt: it cracks, one of two' },
			{ do: 'play.dig( salt )' },
			{ expect: 'play.world.getBlock( salt.x, salt.y, salt.z ) === BlockType.AIR && has( "rock salt" ) == 1', say: 'the second strike: gone, a rock salt taken' },
			{ do: 'window.rock = ( b => ({ x: 0, y: 0, z: 0, block: b, n: [0,0,1] }) )( BlockType.STONE ), play.dig( rock )' },
			{ expect: 'play.noticeEl.textContent == "A shovel can\'t dig that"', say: 'a shovel won\'t dig rock' },
			{ expect: 'BlockType.BEDROCK.digs === null && BlockType.ROCK_SALT.digs.strikes == 2 && BlockType.GOLD.digs.strikes == 3 && BlockType.STONE.digs.strikes == 3 && BlockType.STONE_BRICKS.digs.strikes == 3 && BlockType.DIRT.digs.strikes == 1', say: 'bedrock never dug; salt 2 strikes, ore, rock and brick 3; dirt 1' },
		],
	};
	// A sealed gas chamber broken into (Ken, 10 Dec 2026: "mines need gas chambers ... one can accidentally bust
	// into"; js/gas.js, pockets and opened): mine 2's, full and sealed; the block of rock between it and
	// its tunnel dug out with a pickaxe (its strikes); then its gas spills out at the hole, or a flame there
	// sets it off.
	TestBoxes['mine-gas'] = {
		area: { kind: 'dungeon', plan: 'mines', seed: 2 },
		monsters: [],
		steps: [
			{ run: 0.5 },
			{ do: 'window.G = play.gas.now(), window.V = G.volumes.find( v => v.id == "gas chamber 0" ), play.fly = (sprite,from,to,k,done) => done()' },
			{ expect: 'V && V.amount == V.cap && V.steady && ( !V.openings || V.openings.length == 0 )', say: 'a gas chamber, full and sealed' },
			// The rock between: a solid block beside one of its columns with open air past it.
			{ do: 'window.R = ( () => { let w = play.world; for( let [k,[z0]] of V.cols ) { let x = Math.floor( k/65536 ), y = k - x*65536; for( let [dx,dy] of [ [1,0], [-1,0], [0,1], [0,-1] ] ) { let b = w.getBlock( x+dx, y+dy, z0 ), past = w.getBlock( x+2*dx, y+2*dy, z0 ); if( b.digs && b.digs.tools.pickaxe && past.passable && !V.cols.has( (x+2*dx)*65536 + y+2*dy ) ) return { x: x+dx, y: y+dy, z: z0, block: b, n: [ dx, dy, 0 ] }; } } return null; } )()' },
			{ expect: 'R && R.block.digs && R.block.digs.tools.pickaxe', say: 'a block of rock (salt) between it and its tunnel' },
			{ do: '( play.held = play.thing( "pickaxe", 1 ), Array.from( { length: R.block.digs.strikes }, () => play.dig( R ) ) )' },
			{ expect: 'play.world.getBlock( R.x, R.y, R.z ) === BlockType.AIR', say: 'dug through in its strikes' },
			{ run: 2 },
			{ expect: 'V.openings && V.openings.length > 0 && ( G.volumes.some( v => v !== V && v.amount > 0 ) || G.blasts.length > 0 || V.amount == 0 )', say: 'its gas spills out at the hole (or goes up)' },
		],
	};
	// The saltworks (Ken, 10 Dec 2026: rock salt "is heavy and worth little until refined ... towns need a
	// refiner"; js/townVenues.js, saltworks; js/dataPieces.js, saltPan; js/play.js, refine): every town has
	// one, a salt pan in it. Tapped carrying none, it says what it's for; carrying 2 rock salt, they're boiled
	// down to 8 salt.
	TestBoxes['town-saltworks'] = {
		area: { kind: 'town', plan: 'crypt', seed: 1 },
		monsters: [],
		steps: [
			{ run: 0.3 },
			{ do: 'window.S = play.carving.town.pieces.find( s => s.what == "salt pan" ), window.at = S && play.carving.worldPos( S.cells[0] ), window.pan = at && { x: at[0], y: at[1], z: at[2], block: play.world.getBlock( ...at ) }, play.fly = (sprite,from,to,k,done) => done()' },
			{ expect: 'play.carving.town.venues.some( v => v.type.id == "saltworks" && v.workers.length ) && pan && pan.block.refines == "salt"', say: 'a saltworks, staffed, its salt pan there' },
			{ do: '( window.salt0 = play.carriedCount( "salt" ), play.refine( pan ) )' },
			{ expect: 'play.carriedCount( "salt" ) == salt0', say: 'tapped carrying no rock salt, nothing' },
			{ do: '( play.pickUp( play.thing( "rock salt", 1 ), [ at[0], at[1], at[2]+1 ] ), play.pickUp( play.thing( "rock salt", 1 ), [ at[0], at[1], at[2]+1 ] ) )' },
			{ expect: 'play.carriedCount( "rock salt" ) == 2', say: 'carrying 2 rock salt' },
			{ do: 'play.refine( pan )' },
			{ expect: 'play.carriedCount( "rock salt" ) == 0 && play.carriedCount( "salt" ) == salt0 + 8', say: 'boiled down to 8 salt' },
		],
	};
	// The lift (Ken, 10 Dec 2026: "such elevators are notorious for making everything jitter ... make sure that
	// such a thing does not happen"; 11 Dec: no talk, "a button adjacent to the left that calls the lift to you.
	// and then on the lift itself I would make an up button and a down button"; js/play.js, liftFrame and
	// liftTap): mine 5's. Stood on its deck, its down button pressed (the ray from the eye to it): it carries one
	// down a level, the feet on its deck every frame of the way (after each body's step, as the eye is
	// drawn), and stops there; its up button is out of its way meanwhile. From level 1's landing, its call
	// button pressed: it comes back up.
	TestBoxes['mine-lift'] = {
		area: { kind: 'dungeon', plan: 'mines', seed: 5 },
		monsters: [],
		steps: [
			{ run: 0.3 },
			{ do: 'window.L = play.carving.liftNow, window.dev = 0, ( u => { P.update = () => { u(); if( L.to !== null ) dev = Math.max( dev, Math.abs( P.pos.z - L.z ) ); }; } )( P.update.bind( P ) )' },
			{ expect: 'L && L.level == 0 && L.stops.length >= 2 && play.world.movers[0] === L.box', say: 'its deck at level 1, a box the bodies meet' },
			{ do: '( P.pos.x = ( L.box[0] + L.box[3] )/2, P.pos.y = ( L.box[1] + L.box[4] )/2, P.pos.z = L.z + 0.5 )' },
			{ run: 0.5 },
			{ expect: 'Math.abs( P.pos.z - L.z ) < 1e-6', say: 'one stands on its deck' },
			{ do: 'window.press = (x,y,z) => { let o = [ P.pos.x, P.pos.y, P.pos.z + 1.6 ], d = [ x - o[0], y - o[1], z - o[2] ], n = Math.hypot( ...d ); return play.liftTap( o, d.map( v => v/n ), 40 ); }' },
			{ expect: 'press( L.panel[0] + 0.5, L.panel[1] + 0.1, L.z + 1 + 4.5/16 ) && L.to === 1', say: 'its down button sends it down a level' },
			{ run: 1 },
			{ expect: 'press( L.panel[0] + 0.5, L.panel[1] + 0.1, L.z + 1 + 8.5/16 ) && L.to === 1', say: 'its up button does nothing while it moves' },
			{ until: 'L.to === null', max: 15 },
			{ expect: 'L.level == 1 && Math.abs( P.pos.z - L.stops[1] ) < 1e-6 && dev < 1e-6', say: 'carried to level 2, its feet on the deck every frame of the way' },
			{ do: '( P.pos.x = L.panel[0] + 1.5, P.pos.y = L.box[4] + 1.5, P.pos.z = L.stops[0] )' },
			{ run: 0.3 },
			{ expect: 'play.world.getBlock( L.panel[0] + 1, Math.floor( L.box[4] ) + 1, L.stops[0] + 1 ) === BlockType.LIFT_CALL', say: 'a call button by the shaft at level 1' },
			{ expect: 'press( L.panel[0] + 1.5, Math.floor( L.box[4] ) + 1.08, L.stops[0] + 1 + 6/16 ) && L.to === 0', say: 'pressed, it calls the lift up' },
			{ until: 'L.to === null', max: 15 },
			{ expect: 'L.level == 0 && L.z == L.stops[0]', say: 'it comes' },
		],
	};
	for( let state of [ 'kobold', 'abandoned', 'ancient' ] ) TestBoxes['mine-'+state] = {
		area: { kind: 'dungeon', plan: 'mines', seed: 7, state: state },
		monsters: [],
		steps: [
			{ run: 5 },
			{ expect: 'play.carving.mine.state == "'+state+'" && !play.carving.gate && monsters.list.length > 3', say: 'a '+state+' mine, ungated, its dwellers about' },
		],
	};

	// The cold (js/frost.js; Ken, 13 Dec 2026): a cave at level 4, -30 °F, its shallows frozen over, giant icicles
	// and frozen drips hung from its rock. Shot standing on the ice by a giant icicle, the lantern lit.
	TestBoxes['frost'] = {
		area: { kind: 'dungeon', plan: 'cave', seed: 3, level: 4 }, monsters: [], lantern: true,
		steps: [
			{ do: 'window.frostView = () => { let c = play.carving, g = c.grid, M = CarveParts.Mat, best = null, ice = c.frost.cells.filter( k => play.world.getBlock( ...k.at ) === k.frozen ); g.forEach( (x,y,z,m) => { if( m != M.ICICLE_TOP ) return; let w = c.worldPos( [ x, y, z ] ); for( let k of ice ) { let d = Math.hypot( k.at[0]-w[0], k.at[1]-w[1] ); if( d > 3 && d < 8 && w[2] - k.at[2] < 7 && ( !best || d < best.d ) && seen( [ k.at[0]+0.5, k.at[1]+0.5, k.at[2]+2.1 ], [ w[0]+0.5, w[1]+0.5, w[2]-0.5 ] ) ) best = { d: d, ice: k.at, ic: w }; } } ); return best; }, window.seen = (a,b) => { let n = Math.ceil( Math.hypot( b[0]-a[0], b[1]-a[1], b[2]-a[2] )*4 ); for( let t=1 ; t<n ; ++t ) { let p = a.map( (v,j) => Math.floor( v + ( b[j]-v )*t/n ) ), bl = play.world.getBlock( ...p ); if( !bl.transparent && !bl.passable ) return false; } return true; }, window.frostAt = frostView()' },
			{ expect: 'frostAt !== null', say: 'a giant icicle hangs in sight of the ice, within 8 blocks' },
			{ do: '( P.pos = new Vector( frostAt.ice[0]+0.5, frostAt.ice[1]+0.5, frostAt.ice[2]+0.5 ), P.velocity = new Vector( 0, 0, 0 ), P.yaw = Math.atan2( frostAt.ic[0]-frostAt.ice[0], frostAt.ic[1]-frostAt.ice[1] ), P.pitch = Math.atan2( frostAt.ic[2] - frostAt.ice[2] - 2.1, frostAt.d ) )' },
			{ run: 0.3 },
			{ shot: 'frost' },
			{ do: 'P.pitch = -35*Math.PI/180' }, { run: 0.05 },
			{ expect: 'P.pos.z >= frostAt.ice[2] + 0.5 - 1e-6', say: 'one stands on the ice, not in the water under it' },
			{ shot: 'ice' },
		],
	};
	// The ice through a day (js/settle.js, Settlers.frost; Ken, 13 Dec 2026, d1, d2): a sewer at level 6, 30 °F, its
	// shallows frozen at noon; the Squall's +10 °F at night (21:00) thaws them; the Zephyr's -10 °F at dawn (05:00)
	// freezes them again. Settled as the clock crosses each wind's hour, not before.
	TestBoxes['frost-day'] = {
		area: { kind: 'dungeon', plan: 'sewer', seed: 1, level: 6 }, monsters: [], clock: { day: 1, hour: 12 },
		steps: [
			{ do: 'window.frozen = () => play.carving.frost.cells.filter( k => play.world.getBlock( ...k.at ) === k.frozen ).length, window.cells = play.carving.frost.cells.length' },
			{ run: 0.2 },
			{ expect: 'cells > 50 && frozen() == cells', say: 'noon, 30 °F: every shallow frozen over' },
			{ do: 'clock.set( 1, 20.9 )' }, { run: 0.2 },
			{ expect: 'frozen() == cells', say: 'just before nine at night, still frozen' },
			{ do: 'clock.set( 1, 21.1 )' }, { run: 0.2 },
			{ expect: 'frozen() == 0', say: 'the Squall, 40 °F: all thawed' },
			{ do: 'clock.set( 2, 5.2 )' }, { run: 0.2 },
			{ expect: 'frozen() == cells', say: 'the Zephyr at dawn, 20 °F: frozen again' },
			{ do: 'clock.set( 2, 10 )' }, { run: 0.2 },
			{ expect: 'frozen() == cells', say: 'the still day, 30 °F: still frozen' },
		],
	};

	return {
		TestBoxes: TestBoxes,
	};
});
