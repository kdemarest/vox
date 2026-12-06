Module.add('monsters',function() {

	// Monsters, the first slice (design.md, Monsters; Ken, 1 Dec 2026):
	//   - each moves in a Body of its own (js/body.js), the player's, driven by the same inputs:
	//     forward, its yaw, sprint; so it walks, steps up, drops and collides as one does (d1);
	//   - where it can go is the walk check's map for its size (Nav, from Carving.walked): places
	//     with room for it and the moves between them it may make (this slice: a walk, a step up, a drop);
	//   - it moves smoothly: A* over the map, waypoints skipped where a straight walk is clear,
	//     steered toward the next at a limited turn rate;
	//   - a mind thinks a few times a second: its intents, highest first (a blow, eating, drawn to
	//     what one carries, then, hostile only, pursue and investigate, then its activity), each fill
	//     the master state's fields still empty, the Want (d2);
	//   - nothing is hostile to the player by default (Ken, 1 Dec 2026); a kind may be drawn to
	//     what it likes, lying about or carried, and keeps its own distance (Senses: likes, keep);
	//   - activities are plugins, each with its own memory (guard, wander);
	//   - it stands where the dressing put the room's monsters (Dressing; Carving.markers);
	//   - boxes stand in for the 3D models to come (d3);
	//   - hostile, within reach it strikes (Ken, 1 Dec 2026, d2a): it readies, its arm moving to where the
	//     blow starts, then sweeps it, slowly, across in front of it; a tap in that arc while it
	//     sweeps blocks the blow (Monsters.tap): the blow stops and it staggers a moment. A blow
	//     not blocked only says so for now ("Struck"): no health yet.
	//
	//   new Monsters( render, world, carving, playerBody, play )	then frame() each frame

	let { Mat, Compass, ck } = CarveParts;
	let { atan2, sin, cos, hypot, floor, abs, min, max, PI } = Math;

	let ThinkEvery = 0.2;		// seconds between a mind's thoughts (staggered)
	let ActiveRange = 48;		// blocks from the player a monster moves in; farther, it waits
	// Its senses and nature, by kind (Ken, 1 Dec 2026, d1, after Flogue's: js/dataMonsters.js
	// there): sight, blocks it sees in light; dark, blocks it sees in the dark (light under DarkLevel
	// of 15: the undead and beasts see in it, people don't); hear, times the usual reach of hearing;
	// smell, blocks it smells what it likes; blind, none of sight. Its nature (Ken, 1 Dec 2026: "by
	// default nothing is hostile to the player"): hostile, whether it chases and strikes one (none
	// is, yet); likes, the thing that draws it, lying about or carried ("rats are attracted to your
	// food", "a ghoul however is attracted to rotten meat"; skeletons and ghouls don't eat); keep,
	// blocks it stays from one, drawn ("the ghoul has no personal boundary and will walk right up to
	// you. the rat is too scared and will stay four blocks away, wandering a bit while still being
	// attracted"; others KeepUsual, a guess); shy, it keeps that far off anyway. Rats (Ken, 1 Dec
	// 2026): attack 'leap', they jump at one's chest (others sweep an arm); dies, the blows blocked
	// that kill it; leaves, what it becomes then; bite, the disease its hit may give (js/play.js,
	// Diseases). angeredBy 'bones': seeing one search a bone pile angers it (disturbed). warn,
	// blocks within which it draws yellow, warning one is disturbing it (Ken, 1 Dec 2026: a rat
	// within 3); warnBones, it draws yellow while it sees one within that of a bone pile, which a
	// search would anger it at ("nearby ghouls draw yellow when you're within 1.5 of any bone pile").
	// life, blocks it senses one's life force, any way, through anything, in light or dark: the
	// dead don't see (Ken, 1 Dec 2026: "ghouls are dead, so they do not 'see'. they sense your life
	// force"). patrols, it walks up and down a hall near a bone pile (Patrol). bones, it rises from
	// a bone pile and a leap into it lays it back down as one (Ken: "skeletons do not exist
	// organically"; Monsters.rise, lay). warnSound, the word it makes in the sound area (js/play.js,
	// sound) as it starts to warn, and every WarnEvery seconds after (Ken: "threatened rats
	// 'Squeak', while warning ghouls 'groan'"). angerNear, blocks within which one angers it;
	// calmBeyond, blocks from where it rose one must get for it to calm and go back there (Ken:
	// "getting within 2 squares angers skeletons. retreating five calms them and they return to
	// their spawn point"; with skeletons at 0.7 of one's speed, one can get that far from it).
	// speed, times one's own (Ken: "skeleton is 0.7 human speed"); else one's own. mind, whether
	// it has one (Ken, 2 Dec 2026: "creatures with minds prioritize the flame and run from it";
	// "mindless creatures like undead do not know to flee fire and just burn"): with one, it runs
	// clear of a lit flame first and its routes keep out of one (fireNear, flee); without (the
	// undead, oozes, slugs), it stands in it and burns. Every kind says which.
	let WarnEvery = 4;
	let KeepUsual = 2;
	let Rat = { warn: 3, warnSound: 'Squeak', sight: 6, dark: 6, hear: 1.5, smell: 14, likes: 'food', keep: 4, shy: true, attack: 'leap', dies: 2, leaves: 'food', bite: { ill: 'rat bite', chance: 0.3 }, shape: 'beast', size: 'small', mind: true };
	// Kobolds tall and thin, goblins short and squat (Ken, 2 Dec 2026; Shapes: thin, squat). Kobolds
	// and the goblin archer sense as the default does; only their shape is theirs. climbs: it goes
	// up ladders and vines (Ken, 3 Dec 2026, c10: "a goblin or kobold should. a rat should not";
	// climbsOf, Nav's hangs, Monsters.climb); no other kind does, so none says so.
	// hands: it works a plain door, opening it as it reaches it (Ken, 3 Dec 2026: "animals can not
	// manipulate doors"; handsOf, Monsters.move): the folk, goblins and kobolds, and the dead that
	// were people (skeletons, ghouls, ghosts, wraiths, the drowned). Beasts (rats, oozes, frogs,
	// snakes, spiders, bears, bats, slugs) say nothing: to them a shut plain door is a wall (Nav.trapped,
	// Monsters.straight). closes: it shuts a plain door behind it, as it passes through (Ken, 3 Dec
	// 2026: "ghouls do close doors, as a habit from life"; Monsters.closeBehind): ghouls only; the
	// rest with hands open one and leave it so.
	let Kobold = { mind: true, hands: true, size: 'tall', shape: 'thin', sight: 14, dark: 3, hear: 1, smell: 0, climbs: true };
	let Senses = {
		default:			{ mind: true, hands: true, size: 'tall', sight: 14, dark: 3, hear: 1, smell: 0 },
		'kobold miner':		Kobold,
		'kobold foreman':	Kobold,
		'goblin archer':	{ mind: true, hands: true, size: 'tall', shape: 'squat', sight: 14, dark: 3, hear: 1, smell: 0, climbs: true },
		skeleton:			{ mind: false, hands: true, size: 'tall', speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 14, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5 },
		'skeleton warrior':	{ mind: false, hands: true, size: 'tall', speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 14, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5 },
		'skeleton archer':	{ mind: false, hands: true, size: 'tall', speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 18, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5 },
		ghoul:				{ mind: false, hands: true, closes: true, size: 'tall', sight: 0, dark: 0, blind: true, life: 8, hear: 1, smell: 10, likes: 'dead flesh', keep: 0, angeredBy: 'bones', warnBones: 1.5, warnSound: 'Groan', patrols: true },
		ghost:				{ mind: false, hands: true, incorporeal: true, size: 'tall', sight: 12, dark: 12, hear: 0.5, smell: 0 },
		wraith:				{ mind: false, hands: true, incorporeal: true, size: 'tall', sight: 14, dark: 14, hear: 0.5, smell: 0 },
		'giant rat':		Rat,
		'rat swarm':		Object.assign( {}, Rat, { sight: 5, dark: 5 } ),
		'sewer ooze':		{ mind: false, size: 'small', shape: 'blob', sight: 0, dark: 0, hear: 1, smell: 6, likes: 'food', blind: true },
		cultist:			{ mind: true, hands: true, size: 'tall', sight: 14, dark: 0, hear: 1, smell: 0 },
		smuggler:			{ mind: true, hands: true, size: 'tall', sight: 14, dark: 0, hear: 1, smell: 0 },
		cutthroat:			{ mind: true, hands: true, size: 'tall', sight: 14, dark: 0, hear: 1.2, smell: 0 },
		'drowned one':		{ mind: false, hands: true, size: 'tall', sight: 10, dark: 6, hear: 1, smell: 0 },
		'giant frog':		{ mind: true, size: 'tall', sight: 10, dark: 6, hear: 1, smell: 6, likes: 'food' },
		'water snake':		{ mind: true, size: 'small', shape: 'snake', sight: 6, dark: 6, hear: 1, smell: 10, likes: 'food' },
		'cave spider':		{ mind: true, size: 'small', shape: 'spider', sight: 8, dark: 10, hear: 1.5, smell: 8, likes: 'food' },
		goblin:				{ mind: true, size: 'tall', shape: 'squat', sight: 14, dark: 8, hear: 1, smell: 0, likes: 'food', climbs: true },
		'cave bear':		{ mind: true, size: 'tall', sight: 8, dark: 6, hear: 1, smell: 16, likes: 'food' },
		'giant bat':		{ mind: true, size: 'small', shape: 'bat', sight: 3, dark: 3, hear: 2.5, smell: 0 },
		'giant slug':		{ mind: false, size: 'small', shape: 'slug', sight: 2, dark: 2, hear: 0.5, smell: 8, likes: 'food' },
		// Folk (Ken, 3 Dec 2026: "Create three new classes of creature: Man, Elf, Dwarf with obvious
		// characteristics"; Shapes: man, elf, dwarf): people, with minds (they flee fire) and hands
		// (doors), climbing ladders, tall for pathing. Not hostile, as nothing is by default, nor drawn
		// to anything (no likes). Elves see a little in the dark and hear keenly; dwarves see in it as
		// goblins do; men not at all. vary: each one's height differs from its kind's by up to that
		// fraction either way (Monsters.add, stature): men only ("1.5 on average").
		man:				{ mind: true, hands: true, size: 'tall', shape: 'man', vary: 0.05, sight: 14, dark: 0, hear: 1, smell: 0, climbs: true },
		elf:				{ mind: true, hands: true, size: 'tall', shape: 'elf', sight: 16, dark: 3, hear: 1.5, smell: 0, climbs: true },
		dwarf:				{ mind: true, hands: true, size: 'tall', shape: 'dwarf', sight: 12, dark: 8, hear: 1, smell: 0, climbs: true },
	};
	let sensesOf = (kind) => Senses[kind] || Senses.default;
	let mindOf = (kind) => {
		let mind = sensesOf( kind ).mind;
		if( mind !== true && mind !== false ) throw new Error( 'Monsters: the '+kind+' has no mind (true or false) in Senses (js/monsters.js)' );
		return mind;
	};
	// Fleeing a flame (Ken, 2 Dec 2026: "creatures with minds prioritize the flame and run from
	// it"): one with a mind within FireNear blocks of a lit nozzle's middle, either way along the
	// ground (a square: its body in the column, or just touching it), its feet within a block and
	// a half of the plate's top, drops what it's doing and runs FireClear blocks from it; FireDone
	// blocks off, it's clear, and back to what it was doing. Its routes don't step into a lit
	// flame's block (inTheWay), nor cut a corner through it (straight), so one going round a flame
	// a block off doesn't take fright (FireNear under the 0.8 its body's edge is from the middle there).
	let FireNear = 0.75, FireClear = 3, FireDone = 2.5;
	// Its size (Ken, 2 Dec 2026, w11: "depends on the monster. rats are Small, so only one block is
	// fine for them. skeletons and ghouls are two tall"): small, a block of room, its body crawling
	// (js/body.js); tall, two. Each kind says which: where it can go is its size's Nav.
	let sizeOf = (kind) => {
		let size = sensesOf( kind ).size;
		if( size != 'small' && size != 'tall' ) throw new Error( 'Monsters: the '+kind+' has no size (small or tall) in Senses (js/monsters.js)' );
		return size;
	};
	// Its eye, blocks over its feet, by size (Ken, 2 Dec 2026, m2: small monsters see from their own
	// height): small, 0.7, under its crawling body's 0.8; tall, 1.5. Its sight and line of sight
	// to one and to food start there (Monsters.sense, foodFor).
	let EyeHeight = { small: 0.7, tall: 1.5 };
	let eyeOf = (kind) => EyeHeight[ sizeOf( kind ) ];
	// Whether it climbs ladders and vines (Senses, climbs): genuinely optional, false unless it says so.
	let climbsOf = (kind) => sensesOf( kind ).climbs === true;
	// Whether it works plain doors, and shuts them behind it (Senses, hands, closes): genuinely
	// optional, false unless it says so, since a beast has no hands to say anything about.
	let handsOf = (kind) => sensesOf( kind ).hands === true;
	let closesOf = (kind) => sensesOf( kind ).closes === true;
	// incorporeal: it flies, through much (Ken, 3 Dec 2026: ghosts and wraiths "pass through closed
	// doors. incorporeal will not mean unlimited. primarily wood objects are ignored. stone moves them
	// 1/2 speed. water is forbidden to them, and coasting over water reduces movement 25%. they can fly
	// freely through air, but prefer when peaceful to be at your eye height. when angry they prefer to
	// be up one block"). No Nav route and no body physics (Monsters.drift): each frame it steers
	// straight at its Want's goal in 3D, through air, anything passable and wood (js/dataBlocks.js,
	// wood) or any door at its speed, through anything else solid (stone, iron) at GhostStone of it,
	// never into a fluid (water, lava): held off one, it slides along it or rises. Over a fluid it goes
	// at GhostOverWater. It floats with its eyes at one's standing eye height over the ground under it
	// (what a walker stands on, or a fluid's top; kept while its feet are in a solid, so it holds its
	// height through a wall), a block higher hostile; within GhostNear of its goal, over the goal's own
	// floor; nudged within a block of that so its eyes show (eyeSpot, m14). Genuinely optional: false
	// unless it says so.
	let incorporealOf = (kind) => sensesOf( kind ).incorporeal === true;
	let GhostStone = 0.5, GhostOverWater = 0.75;
	let GhostTall = 1.7;		// blocks its box stands over its feet, as separate's
	let GhostNear = 1.5;		// blocks from its goal, along the ground, within which it floats over the goal's floor
	let GhostDeep = 40;			// blocks it looks down for the ground under it; none (a void, past the world), it keeps the floor it had
	// What an incorporeal box (Radius across, GhostTall high) at x,y,z meets in world w: Wet, a fluid;
	// Stony, a solid that's neither wood nor a door. A bit each, so no allocation.
	let Wet = 1, Stony = 2;
	let ghostly = (w,x,y,z) => {
		let hw = Radius, out = 0;
		for( let bx=floor(x-hw) ; bx<=floor(x+hw) ; ++bx ) for( let by=floor(y-hw) ; by<=floor(y+hw) ; ++by ) for( let bz=floor(z) ; bz<=floor(z+GhostTall-1e-6) ; ++bz ) {
			let b = w.getBlock( bx, by, bz );
			if( b.isFluid ) out |= Wet;
			else if( !b.passable && !b.wood && !b.door ) out |= Stony;
		}
		return out;
	};
	// Its eyes kept where they show (Ken, 3 Dec 2026, m14: "It is important for the ghost eyes to be
	// visible anyway, so it tries to keep them in non opaque substances"). A block its eye point may
	// be in: never a fluid (it never enters one), else anything passable or see-through
	// (transparent: glass, crates, furniture, a portcullis's bars, a door swung open). A shut door and
	// opaque wood (planks, logs, timber) hide them as stone does (m17: "count doors and opaque wood
	// as solid"), though it still passes through them as through air (ghostly).
	let eyeShows = (b) => !b.isFluid && ( b.passable || b.transparent );
	let eyeShowsAt = (w,x0,y0,x1,y1,bz) => eyeShows( w.getBlock( floor(x0), floor(y0), bz ) ) && eyeShows( w.getBlock( floor(x1), floor(y1), bz ) );
	let GhostEyeIn = 0.15;	// blocks inside a clear block it puts its eye, nudged into one
	let GhostLook = 1;		// blocks ahead, along the ground, it looks for where its eyes will be
	// The height for feet z, its eye eye over them, so its eye shows (eyeShows) both where it is
	// (x0,y0) and GhostLook ahead (x1,y1): z itself if its eye's block shows; else the nearer of the
	// blocks just over and just under, GhostEyeIn into it, the one under only if its feet stay at or
	// over base (the ground under it); none, z (inside a thick wall it holds its height). Two to six
	// block lookups, no allocation.
	let eyeSpot = (w,x0,y0,x1,y1,z,eye,base) => {
		let e = z + eye, bz = floor( e );
		if( eyeShowsAt( w, x0, y0, x1, y1, bz ) ) return z;
		let up = bz + 1 + GhostEyeIn - e, down = e - ( bz - GhostEyeIn );
		let upOk = eyeShowsAt( w, x0, y0, x1, y1, bz+1 );
		let downOk = z - down >= base && eyeShowsAt( w, x0, y0, x1, y1, bz-1 );
		if( upOk && !( downOk && down < up ) ) return z + up;
		if( downOk ) return z - down;
		return z;
	};
	// Whether world block x,y,z is a plain door standing shut (js/dataBlocks.js, PLAIN_DOOR: plain,
	// not swung), asked of the world itself, so it's never out of date as doors swing: a wall to one
	// without hands (Nav.trapped, Monsters.straight).
	let shutDoorAt = (w,x,y,z) => { let b = w.getBlock( x, y, z ); return b.plain && !b.swung; };
	let CloseGiveUp = 3;		// blocks past a door it went through one that closes it stops trying, someone staying in the doorway
	// Ladders and vines by the carving's material (js/carve.js, LADDER_*, VINE_*): the compass step
	// into the wall each is on, the climbIn of the block of its name (js/dataBlocks.js), which the
	// body climbs by (js/body.js, rungAt); null for every other material. A climber's Nav climbs them.
	let RungIn = CarveParts.MatName.map( name => {
		if( !/^(LADDER|VINE)_/.test( name ) ) return null;
		let b = BlockType[name];
		if( !b || !b.climbIn ) throw new Error( 'Monsters: the carving\'s '+name+' has no block of that name with a climbIn (js/dataBlocks.js), for climbers to climb by' );
		return b.climbIn;
	} );
	if( !RungIn.some( r => r ) ) throw new Error( 'Monsters: no LADDER_* or VINE_* in the carving\'s materials (js/carve.js, Mat): climbers have nothing to climb' );
	let ClimbLook = 0.6;	// radians a climber looks up or down on a ladder, past the body's climbLook (js/body.js), so forward climbs that way
	let keepOf = (sn) => sn.keep === undefined ? KeepUsual : sn.keep;
	// Hostile now: by nature (none yet), angered (bones disturbed), or panicked (a rat).
	let hostileNow = (m) => !!( sensesOf( m.kind ).hostile || m.angry || m.panic );
	let SightCone = 65*PI/180, DarkLevel = 3;	// it sees one within its cone; dark is light under DarkLevel (of 15)
	let Sneak = 0.6;			// of its sight one crouching or crawling is seen within
	let LightSeen = 6;			// blocks farther one carrying a light is seen, lit (Flogue: half a light's reach)
	let Lights = { torch: true };	// things that give light in the hand
	let HearSprint = 10, HearWalk = 4;	// blocks it hears one sprinting, walking (not crouched), times its hear
	let DrawnWander = [ 2, 4 ];	// seconds one keeping off (a rat) stays at a spot round one before another
	let EatTime = 120;			// seconds it eats what it likes, busy, hardly heeding anything (Ken: "occupied for a while, and probably vulnerable"; "it takes most creatures two full minutes to eat their food type"); a kind's eatFor, if any
	let HeadTop = { upright: 1.7 };	// blocks over its feet what it eats shows, spinning (Ken: "said food appears above their head"); a low shape's, 0.15 over its top (Shapes)
	// Rats' leaps (Ken, 1 Dec 2026): it panics within PanicCornered of one if it can't get away,
	// or, hurt, within PanicHurt; panicked, it runs about near one (Dart seconds, hurt; DartNear
	// blocks from one), readies, and leaps at one's chest; a tap in the leap's arc knocks it back;
	// beyond QuietBeyond it goes quiet.
	let PanicCornered = 1.5, PanicHurt = 3, QuietBeyond = 4;
	let Dart = [ 2, 5 ], DartNear = [ 1.5, 3 ];
	let LeapFrom = 2.8;			// blocks from one it leaps from, at most
	let LeapReady = 0.8, LeapFlight = 0.7, Knocked = 0.35, LeapStagger = 1, LeapRecover = 0.5;	// seconds
	let LeapHop = 0.5, KnockHop = 0.3;	// blocks its arc rises over the straight line
	let Chest = 0.75;			// of one's eye height, where a leap aims
	let HitNear = 0.8;			// blocks from where it aimed one must still be to be hit
	let RiseNear = 4, RiseChance = 0.1;	// a bone pile one comes within RiseNear of rises as a skeleton, that chance, once (Ken, 1 Dec 2026)
	let PatrolReach = 30;		// blocks from its home to the bone pile whose hall it patrols, at most; farther, it wanders
	let PatrolBlocks = 9;		// hall blocks either side of the one nearest the bone pile its patrol spans
	let PatrolPause = [ 1, 3 ];	// seconds it stands at each end
	let AngerReach = 6;			// blocks from the bones disturbed one must get for an angered one to calm (Ken)
	let Busy = 1.5;				// blocks within which one eating still notices one
	let Radius = 0.3;			// a body's half width (js/body.js, Physics.halfWidth): monsters are solid (Ken, d2)
	let RememberSeen = 10, RememberHeard = 8;	// seconds it goes on looking
	let TurnRate = 5;			// radians a second it turns
	let Arrive = 0.35;			// blocks from a waypoint that count as there
	let LookAhead = 6;			// waypoints ahead it may cut straight to
	let DoorReach = 1.2;		// blocks from a shut plain door's middle, across, at which one swings it open (move)
	// Passing others (Ken, 2 Dec 2026: "monsters need to be able to slip past player and each other in
	// actual movement code, but their pathfind strongly resists and disincentivizes it"): a route's
	// step within PassReach of the player costs PassPlayer more, of another monster PassMonster more;
	// one that's shy (a rat) and not fighting may not step nearer the player within its reach at all,
	// only away. Routes are planned again every Repath s, as everyone moves.
	let PassReach = 1.5, PassPlayer = 12, PassMonster = 4, Repath = 0.5;
	let ReachLimit = 400;		// places looked through for the farthest one gets to (spotRound)
	let GiveWay = 0.8;			// of a push between a monster and the player, the monster's share (Ken, d1: "80/20")
	let StrikeReach = 1.9;		// blocks from the player (middle to middle, along the ground) it strikes from
	let Ready = 0.7, Sweep = 1.1, Recover = 0.6, Stagger = 1.2;	// seconds: readying the blow, sweeping it ("pretty slowly"), back to rest; staggered by a block
	// Its arm by its shape (Shapes), from its shoulder (its own frame: x right, y forward, z up), so
	// long; a shape with none strikes without one (a leap). The squat goblin's is shorter, its rest
	// clear of the floor; the thin kobold's sits narrower and higher.
	let Arms = {
		upright: { shoulder: [ 0.34, 0, 1.15 ], length: 0.8 },
		thin: { shoulder: [ 0.22, 0, 1.32 ], length: 0.85 },
		squat: { shoulder: [ 0.36, 0, 0.64 ], length: 0.55 },
		man: { shoulder: [ 0.28, 0, 1.14 ], length: 0.62 },
		elf: { shoulder: [ 0.23, 0, 1.56 ], length: 0.85 },
		dwarf: { shoulder: [ 0.38, 0, 0.82 ], length: 0.55 },
	};
	// m's shoulder, raised or lowered with its own height (stature: Monsters.add).
	let shoulderOf = (m,arm) => m.stature == 1 ? arm.shoulder : [ arm.shoulder[0], arm.shoulder[1], arm.shoulder[2]*m.stature ];
	let BlockNear = 0.35;		// blocks a tap's ray may pass from the arc and block it
	let TapWide = 0.45;		// blocks to each side of a monster's middle a tap names it within (onRay): a little wider than its body, to be easy to hit
	let Calm = 2.5;				// seconds after a blow lands it stands off
	let WanderReach = 8, WanderPause = [ 2, 6 ];
	let Looks = {	// its stand-in boxes' colours, by kind; others by a hash of the name
		skeleton: [ 0.86, 0.84, 0.76 ], zombie: [ 0.45, 0.55, 0.38 ], ghoul: [ 0.5, 0.48, 0.42 ], rat: [ 0.45, 0.38, 0.32 ],
		// Ken, 2 Dec 2026: "Kobolds tall thin and light tan. goblins obviously short and sallow green."
		'kobold miner': [ 0.84, 0.72, 0.54 ], 'kobold foreman': [ 0.84, 0.72, 0.54 ],
		goblin: [ 0.6, 0.66, 0.34 ], 'goblin archer': [ 0.6, 0.66, 0.34 ],
		// Ken, 3 Dec 2026: "elves, near white ... men, somewhat tanned ... dwarves, dirty brown".
		elf: [ 0.93, 0.92, 0.88 ], man: [ 0.76, 0.56, 0.4 ], dwarf: [ 0.47, 0.37, 0.25 ],
	};

	// ---------- where one can go: the walk check's map ----------

	// Places one is in (reached and walked back from, on solid footing, not in water) and the moves
	// between them a walker makes: to a place beside, level, a block up, or any way down. By size
	// (Ken, 2 Dec 2026, w11: "rats are Small, so only one block is fine for them. skeletons and
	// ghouls are two tall"; Sizes): a small one's places have a block of room (Carving.rests) and
	// it takes every such move the walk does, crawling; a tall one's have two (standable), and its
	// moves keep two all the way: a step up has two blocks over the higher place in both columns,
	// a step or drop down two over the place it leaves from in the column it drops down (no
	// passing under a lip a block high), as its body's box (js/body.js, tryStepUp, sweep) needs.
	// Kept by grid index (id: place number or -1) and as lists of moves out (CSR: first, to).
	// A climber's (climbs: Senses; Ken, 3 Dec 2026, c10: "a goblin or kobold should. a rat should
	// not") has holds too (hang, 1 by place): in a ladder or vine, or just over its top, with room
	// for its body, and the walk's move up one a block; over the top it steps off onto the floor
	// there, as the walk does. Down, it drops, as everyone may (the walk's drops). A hold is no
	// place to stand: placeAt, and so the spots it's sent to and its straight walks, skip them.
	class Nav {
		constructor(carving,size,climbs) {
			let g = carving.grid, walk = carving.walked;
			if( !walk ) throw new Error( 'Nav: the carving has no walk (Carving.walked, set by its check)' );
			if( size != 'small' && size != 'tall' ) throw new Error( 'Nav: no size "'+size+'" (small or tall: Sizes)' );
			if( climbs !== true && climbs !== false ) throw new Error( 'Nav: climbs must be true or false, not '+climbs );
			let tall = size == 'tall';
			this.g = g;
			this.size = size;
			this.climbs = climbs;
			this.id = new Int32Array( g.mat.length ).fill(-1);
			let list = walk.reached.list, at = new Int32Array( list.length ), hang = new Uint8Array( list.length ), n = 0;	// place → grid index; 1 a hold
			for( let i of list ) {
				if( !walk.back[i] ) continue;
				let m = g.mat[i];
				if( m == Mat.WATER || m == Mat.TELEPORT || m == Mat.TELEPORT_TOWN ) continue;
				let [x,y,z] = g.coords(i);
				if( !( tall ? carving.standable( x, y, z ) : carving.rests( x, y, z ) ) ) {
					if( !climbs || !( RungIn[m] || RungIn[ g.get( x, y, z-1 ) ] ) || ( tall && carving.solid( x, y, z+1 ) ) ) continue;
					hang[n] = 1;
				}
				this.id[i] = n;
				at[n++] = i;
			}
			this.at = at.subarray( 0, n );
			this.hang = hang.subarray( 0, n );
			// Twice over the walk's moves: counting each place's moves out, then filling them in.
			let e = walk.reached.edges, count = new Int32Array( n+1 ), to = null, fill = null;
			for( let pass=0 ; pass<2 ; ++pass ) {
				for( let k=0 ; k<e.length ; k+=2 ) {
					let a = this.id[ e[k] ], b = this.id[ e[k+1] ];
					if( a < 0 || b < 0 || a == b ) continue;
					let [ax,ay,az] = g.coords( e[k] ), [bx,by,bz] = g.coords( e[k+1] );
					let up = climbs && ax == bx && ay == by && bz == az+1 && RungIn[ g.mat[ e[k] ] ];	// a climber up a ladder or vine
					if( !up && ( abs(ax-bx) + abs(ay-by) != 1 || bz - az > 1 ) ) continue;	// a leap, a climb but that: not this slice's
					// In half blocks (Carving.feetHalf; r14: a slab's place is half a block up), a tall
					// one's two blocks are four halves.
					let ha = tall ? carving.feetHalf( ax, ay, az ) : 0, hb = tall ? carving.feetHalf( bx, by, bz ) : 0;
					if( tall && hb > ha && !carving.clearHalves( ax, ay, ha, hb+4 ) ) continue;	// no room to rise standing
					if( tall && hb < ha && !carving.clearHalves( bx, by, ha, ha+4 ) ) continue;	// a lip over the way down
					if( pass == 0 ) count[a+1] += 1;
					else to[ fill[a]++ ] = b;
				}
				if( pass == 0 ) {
					for( let i=0 ; i<n ; ++i ) count[i+1] += count[i];
					to = new Int32Array( count[n] );
					fill = count.slice( 0, n );
				}
			}
			this.first = count;
			this.to = to;
		}
		get places() { return this.at.length; }
		coords(p) { return this.g.coords( this.at[p] ); }
		// The place to stand at grid x,y,z, or -1 (a climber's hold is none: holdAt).
		placeAt(x,y,z) {
			let p = this.holdAt( x, y, z );
			return p >= 0 && this.hang[p] ? -1 : p;
		}
		// The wall a climber's hold p is on: the compass step into it of the ladder or vine it's in,
		// or just over the top of.
		wallOf(p) {
			let [x,y,z] = this.coords(p), g = this.g;
			let n = RungIn[ g.get( x, y, z ) ] || RungIn[ g.get( x, y, z-1 ) ];
			if( !this.hang[p] || !n ) throw new Error( 'Nav.wallOf: place ('+x+','+y+','+z+') is no hold on a ladder or vine' );
			return n;
		}
		// The place at grid x,y,z, a climber's hold included, or -1.
		holdAt(x,y,z) {
			let g = this.g;
			if( !g.has(x,y,z) ) return -1;
			return this.id[ g.index(x,y,z) ];
		}
		// The place nearest grid point x,y,z (floats): its block, the one under it, then beside. In
		// its own column a climber's hold counts (a climber on a ladder is at its hold), beside none.
		near(x,y,z) {
			let bx = floor(x), by = floor(y), bz = floor(z+0.01);
			for( let dz of [ 0, -1, 1 ] ) {
				let p = this.holdAt( bx, by, bz+dz );
				if( p >= 0 ) return p;
			}
			for( let dz of [ 0, -1, 1 ] ) for( let c of Compass ) {
				let p = this.placeAt( bx+c.x, by+c.y, bz+dz );
				if( p >= 0 ) return p;
			}
			return -1;
		}
		// What a step from place p to q costs more for the bodies in the way (avoid: path's), or
		// Infinity if it can't be taken: into a trap's block that's out of bounds (avoid.blocks).
		passing(p,q,avoid) {
			if( !avoid ) return 0;
			if( avoid.blocks && this.trapped( q, avoid.blocks ) ) return Infinity;
			if( !avoid.length ) return 0;
			let [px,py] = this.coords(p), [qx,qy,qz] = this.coords(q), more = 0;
			for( let [ax,ay,az,ac,hard,reach] of avoid ) {
				if( abs( qz-az ) > 1.5 ) continue;
				let dq = hypot( qx+0.5-ax, qy+0.5-ay );
				if( dq >= reach ) continue;
				if( hard && dq < hypot( px+0.5-ax, py+0.5-ay ) ) return Infinity;
				more += ac;
			}
			return more;
		}
		// Whether place q is in a trap's block that b (Monsters.blocksFor) keeps one out of: a lit
		// flame's (to a mind), its feet in the flame's first block or the one over or under it; or
		// the wall spear's spears, out, where its feet or (tall) its head would be. Asked of the
		// traps' BlockIndexes (js/blockIndex.js) at q alone: no list of traps walked. And, to one
		// without hands (b.doors, the world), a plain door standing shut where its feet or (tall) its
		// head would be: the walk, and so this Nav, has every plain door open (js/carve.js, OpenOf),
		// so a beast's routes ask the world at each step whether it's shut now (shutDoorAt).
		trapped(q,b) {
			let [qx,qy,qz] = this.coords(q), x = qx-b.x0, y = qy-b.y0, z = qz-b.z0;
			if( b.doors && ( shutDoorAt( b.doors, x, y, z ) || ( this.size == 'tall' && shutDoorAt( b.doors, x, y, z+1 ) ) ) ) return true;
			if( b.flames && ( b.flames.has( x, y, z ) || b.flames.has( x, y, z-1 ) || b.flames.has( x, y, z+1 ) ) ) return true;
			return b.bars.has( x, y, z ) || ( this.size == 'tall' && b.bars.has( x, y, z+1 ) );
		}
		// The places reachable from place a (avoid: path's), at most limit of them.
		reachable(a,avoid,limit) {
			if( a < 0 ) return [];
			let seen = new Set( [a] ), out = [a];
			for( let i=0 ; i<out.length && out.length<limit ; ++i ) {
				let p = out[i];
				for( let k=this.first[p] ; k<this.first[p+1] ; ++k ) {
					let q = this.to[k];
					if( seen.has(q) || this.passing( p, q, avoid ) === Infinity ) continue;
					seen.add(q); out.push(q);
				}
			}
			return out;
		}
		// The cheapest moves from place a to place b (A*), a's next first, b last; null if none.
		// avoid: the bodies in the way, [x, y, z, cost, hard, reach] each (grid floats): a step within
		// reach of one (PassReach for a body) costs cost more, or, hard, can't come nearer it
		// (Passing, above); avoid.blocks, the traps' blocks it can't step into (trapped).
		path(a,b,avoid) {
			if( a < 0 || b < 0 ) return null;
			if( a == b ) return [];
			let n = this.places;
			if( !this.cost || this.cost.length != n ) { this.cost = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n); this.marks = 0; }
			let cost = this.cost, from = this.from, mark = this.mark, stamp = ++this.marks;
			let [bx,by,bz] = this.coords(b);
			let h = (p) => { let [x,y,z] = this.coords(p); return hypot( x-bx, y-by ) + abs(z-bz); };
			let open = [ a ], f = [ h(a) ];
			mark[a] = stamp; cost[a] = 0; from[a] = -1;
			while( open.length ) {
				let best = 0;
				for( let i=1 ; i<open.length ; ++i ) if( f[i] < f[best] ) best = i;
				let p = open[best];
				open[best] = open[open.length-1]; open.pop();
				f[best] = f[f.length-1]; f.pop();
				if( p == b ) {
					let out = [];
					for( let q=b ; q!=a ; q=from[q] ) out.push(q);
					return out.reverse();
				}
				for( let k=this.first[p] ; k<this.first[p+1] ; ++k ) {
					let q = this.to[k], c = cost[p] + 1 + this.passing( p, q, avoid );
					if( c === Infinity ) continue;
					if( mark[q] == stamp && c >= cost[q] ) continue;
					mark[q] = stamp; cost[q] = c; from[q] = p;
					open.push(q); f.push( c + h(q) );
				}
			}
			return null;
		}
	}

	// ---------- activities: plugins, each with its own memory (mem) ----------

	let Activities = {
		// Stays at its post facing out; now and then looks about.
		guard: {
			start(m) { m.mem = { face: m.homeYaw }; },
			tick(m,want,t) {
				want.doing = want.doing || 'Guarding';
				let [hx,hy,hz] = m.home;
				if( hypot( m.pos.x-hx-0.5, m.pos.y-hy-0.5 ) > 1.5 ) { fill( want, 'goal', [hx+0.5,hy+0.5,hz] ); fill( want, 'pace', 'walk' ); return; }
				if( !m.mem.until || t > m.mem.until ) { m.mem.until = t + 3 + 4*Random.Play.randomFloat; m.mem.face = m.homeYaw + (Random.Play.randomFloat-0.5)*1.6; }
				fill( want, 'faceYaw', m.mem.face );
			},
		},
		// Stands still where it rose, facing as it rose (Ken, 1 Dec 2026: "a risen skeleton stands
		// still, no wandering"); away from there (calmed after a chase), back to it.
		stand: {
			start(m) { m.mem = {}; },
			tick(m,want) {
				want.doing = want.doing || 'Standing';
				let [hx,hy,hz] = m.home;
				if( hypot( m.pos.x-hx-0.5, m.pos.y-hy-0.5 ) > 0.6 ) { fill( want, 'goal', [hx+0.5,hy+0.5,hz] ); fill( want, 'near', 0.4 ); fill( want, 'pace', 'walk' ); return; }
				fill( want, 'faceYaw', m.homeYaw );
			},
		},
		// Up and down a stretch of hall near a bone pile (Ken, 1 Dec 2026: "give ghouls a patrol
		// route up and down hallway near bone piles"): to one end, a pause, to the other.
		patrol: {
			start(m) { m.mem = { at: 0, until: 0 }; },
			tick(m,want,t) {
				want.doing = want.doing || 'Patrolling';
				let mem = m.mem;
				if( m.arrived && m.goalWas === m.route[mem.at] && !mem.until ) mem.until = t + PatrolPause[0] + Random.Play.randomFloat*(PatrolPause[1]-PatrolPause[0]);
				if( mem.until && t >= mem.until ) { mem.at = 1 - mem.at; mem.until = 0; }
				fill( want, 'goal', m.route[mem.at] ); fill( want, 'pace', 'walk' );
			},
		},
		// Walks to a place near home, pauses, walks to another.
		wander: {
			start(m) { m.mem = { spot: null, until: 0 }; },
			tick(m,want,t) {
				want.doing = want.doing || 'Wandering';
				let mem = m.mem;
				if( mem.spot && m.arrived ) { mem.spot = null; mem.until = t + WanderPause[0] + Random.Play.randomFloat*(WanderPause[1]-WanderPause[0]); }
				// A spot it can't get to now (beyond a shut plain door, to a beast): it pauses, then picks another.
				if( mem.spot && m.noPath && m.goalWas === mem.spot ) { mem.spot = null; mem.until = t + WanderPause[0]; }
				if( !mem.spot && t >= mem.until ) mem.spot = m.monsters.spotNear( m, m.home, WanderReach );
				if( mem.spot ) { fill( want, 'goal', mem.spot ); fill( want, 'pace', 'walk' ); }
			},
		},
	};

	// Its arm's way from the shoulder (its own frame), by the blow's phase: hanging at rest; raised
	// up, out and back, ready; swept across in front, high right to low left, along a curve through
	// AcrossMid. armAt(0) is ready, armAt(1) the blow's end.
	let Rest = [ 0, 0.1, -1 ], Raised = [ 0.55, -0.35, 0.75 ], AcrossMid = [ 0.05, 1, 0.25 ], Low = [ -0.65, 0.6, -0.45 ];
	let unit3 = (v) => { let l = hypot( v[0], v[1], v[2] ) || 1; return [ v[0]/l, v[1]/l, v[2]/l ]; };
	let mix3 = (a,b,f) => [ a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f ];
	let armAt = (f) => unit3( mix3( mix3( Raised, AcrossMid, f ), mix3( AcrossMid, Low, f ), f ) );
	// Its arm's way now, from its blow (strike: { phase, t0, from }) at time t.
	let armNow = (m,t) => {
		let k = m.strike;
		if( !k ) return Rest;
		let f = min( 1, (t - k.t0) / ( k.phase == 'ready' ? Ready : k.phase == 'sweep' ? Sweep : k.phase == 'recover' ? Recover : Stagger ) );
		if( k.phase == 'ready' ) return unit3( mix3( Rest, Raised, f ) );
		if( k.phase == 'sweep' ) return armAt(f);
		if( k.phase == 'recover' ) return unit3( mix3( k.from, Rest, f ) );
		return k.from;	// staggered: the arm stays where the block stopped it
	};
	// In the air on a leap's arc, or knocked back along one: its arc moves it, not its body.
	let flying = (m) => !!( m.strike && m.strike.leap && ( m.strike.phase == 'leap' || m.strike.phase == 'knocked' ) );
	// A point on the arc from a to b (world) at f (0..1), hop blocks over the straight line midway.
	let onArc = (a,b,f,hop) => [ a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f + hop*4*f*(1-f) ];
	// A point of its own frame in the world: x right, y forward (its yaw), z up, from its feet.
	let toWorld = (m,v) => {
		let s = sin( m.body.yaw ), c = cos( m.body.yaw ), p = m.pos;
		return [ p.x + v[0]*c + v[1]*s, p.y - v[0]*s + v[1]*c, p.z + v[2] ];
	};

	// A field of the Want filled only if still empty (d2: each intent adds, none overrides).
	let fill = (want,field,value) => { if( want[field] === null ) want[field] = value; };
	// The Want: goal, where to go (world floats); near, how near it is near enough (blocks, along
	// the ground); pace (creep, walk, run); face, a point to face, or faceYaw, a way; doing, words.
	let freshWant = () => ( { goal: null, near: null, pace: null, face: null, faceYaw: null, doing: null } );

	// ---------- intents, highest first ----------

	// Fleeing a flame (fireNear): before every intent, a blow, eating, anything: it runs to a spot
	// FireClear from the nozzle, away from it, and another if it gets there and isn't clear yet.
	let fleeFire = (m,want,t,ms) => {
		let f = m.fire, c = f.at;
		if( !f.spot || m.arrived || m.noPath || t >= f.until ) {
			f.spot = ms.spotRound( m, c, FireClear, atan2( m.pos.x-c[0], m.pos.y-c[1] ), true );
			f.until = t + 1.5;
		}
		want.doing = 'Fleeing the flame';
		if( f.spot ) { fill( want, 'goal', f.spot ); fill( want, 'pace', 'run' ); }
	};

	let Intents = [
		// A blow or a leap under way: it stands its ground, facing the one it strikes.
		function fight(m,want,t,ms) {
			if( !m.strike ) return;
			let p = ms.player.pos;
			fill( want, 'goal', [ m.pos.x, m.pos.y, m.pos.z ] ); fill( want, 'face', [ p.x, p.y ] );
			want.doing = want.doing || ( m.strike.phase == 'stagger' ? 'Staggered' : m.strike.leap ? 'Leaping at you' : 'Striking' );
		},
		// Eating what it likes: it stays, the thing over its head (Ken, 1 Dec 2026: lured, "occupied
		// for a while, and probably vulnerable"). What it likes lying about, smelled or seen: to it.
		// Out of its senses, one with a mind goes on to where it last sensed it (rememberFood).
		function feed(m,want,t,ms) {
			if( m.eating ) {
				fill( want, 'goal', [ m.pos.x, m.pos.y, m.pos.z ] );
				want.doing = want.doing || 'Eating the '+m.eating.thing.name;
				return;
			}
			let food = ms.foodFor( m );
			if( food ) ms.rememberFood( m, food );
			let at = food ? food.at.slice() : ms.foodRemembered( m );
			if( !at ) return;
			let r = m.foodMem;
			fill( want, 'goal', at ); fill( want, 'near', 0.7 ); fill( want, 'pace', 'walk' ); fill( want, 'face', [ at[0], at[1] ] );
			want.doing = want.doing || 'Going for the '+( food || r.thing ).name;
			m.lure = food || ( r.there ? r.thing : null );	// remembered and still there: it eats it on reaching it
		},
		// Panicked (a rat): it runs about near one a while (hurt), then comes in to leap (think
		// starts the leap).
		function panic(m,want,t,ms) {
			if( !m.panic ) return;
			let p = ms.player.pos;
			want.doing = want.doing || 'Panicking';
			fill( want, 'pace', 'run' );
			if( t < m.panic.dartUntil ) {
				if( !m.dart || m.arrived || t >= m.dart.until ) {
					let r = DartNear[0] + Random.Play.randomFloat*(DartNear[1]-DartNear[0]);
					m.dart = { spot: ms.spotRound( m, [ p.x, p.y, p.z ], r, Random.Play.randomFloat*2*PI, false ), until: t + 1.2 };
				}
				if( m.dart.spot ) { fill( want, 'goal', m.dart.spot ); return; }
			}
			fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', LeapFrom - 0.6 ); fill( want, 'face', [ p.x, p.y ] );
		},
		// Hostile, one seen: after one, fast.
		function pursue(m,want,t,ms) {
			if( !m.seeing || !hostileNow(m) || m.panic ) return;
			let p = ms.player.pos;
			fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', StrikeReach - 0.5 ); fill( want, 'pace', 'run' ); fill( want, 'face', [ p.x, p.y ] );
			want.doing = want.doing || 'Chasing you';
		},
		// Hostile, one seen or heard lately: to where, looking.
		function investigate(m,want,t) {
			if( !hostileNow(m) || m.panic ) return;
			let at = null;
			if( m.seenAt && t - m.seenTime < RememberSeen ) at = m.seenAt;
			else if( m.heardAt && t - m.heardTime < RememberHeard ) at = m.heardAt;
			if( !at ) return;
			if( m.arrived && m.goalWas == at ) { m.seenAt = null; m.heardAt = null; return; }	// looked there: nothing
			fill( want, 'goal', at ); fill( want, 'pace', 'walk' );
			want.doing = want.doing || 'Looking for you';
		},
		// A crate holding what it likes, smelled: it hangs about it, a spot beside it, then another,
		// unable to open it (Ken, 1 Dec 2026: ghouls "can hang around containers, like crates, but
		// not open them"). Below what's lying about, above what one carries.
		function crate(m,want,t,ms) {
			let c = ms.crateFor( m );
			if( !c ) { m.haunt = null; return; }
			want.doing = want.doing || 'Sniffing round a crate';
			if( !m.haunt || m.haunt.crate !== c || t >= m.haunt.until ) m.haunt = { crate: c, spot: ms.spotRound( m, c.at, 1.2, Random.Play.randomFloat*2*PI, false ), until: t + 3 + 4*Random.Play.randomFloat };
			if( m.haunt.spot ) { fill( want, 'goal', m.haunt.spot ); fill( want, 'pace', 'walk' ); }
			fill( want, 'face', [ c.at[0], c.at[1] ] );
		},
		// One carrying what it likes, smelled or seen: toward one, as near as its keep. One that
		// keeps off (a rat) stands at a spot that far round one, on its own side, and every few
		// seconds another: wandering a bit, still drawn; one too near, it backs off to such a spot.
		function drawn(m,want,t,ms) {
			let sn = sensesOf( m.kind );
			if( !sn.likes || !ms.carries( sn.likes ) ) { m.ring = null; return; }
			let p = ms.player.pos, d = hypot( p.x-m.pos.x, p.y-m.pos.y, p.z-m.pos.z );
			if( !m.seeing && d >= sn.smell ) { m.ring = null; return; }
			let keep = keepOf( sn );
			want.doing = want.doing || 'Drawn to your '+sn.likes;
			fill( want, 'face', [ p.x, p.y ] ); fill( want, 'pace', 'walk' );
			if( !keep ) { fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', 2*Radius + 0.15 ); return; }
			let off = abs( hypot( p.x-m.pos.x, p.y-m.pos.y ) - keep );
			if( !m.ring || t >= m.ring.until || ( off > 1.5 && m.arrived ) || m.noPath ) {
				let way = atan2( m.pos.x-p.x, m.pos.y-p.y ) + (Random.Play.randomFloat*2-1)*0.8;
				m.ring = { spot: ms.spotRound( m, [ p.x, p.y, p.z ], keep, way, true ), until: t + DrawnWander[0] + Random.Play.randomFloat*(DrawnWander[1]-DrawnWander[0]) };
			}
			if( m.ring.spot ) fill( want, 'goal', m.ring.spot );
		},
		// Shy (a rat), one within its keep, seen or heard: it backs off to that far round one.
		function shy(m,want,t,ms) {
			let sn = sensesOf( m.kind ), keep = keepOf( sn );
			if( !sn.shy ) return;
			let p = ms.player.pos, d = hypot( p.x-m.pos.x, p.y-m.pos.y );
			if( d >= keep || abs( p.z-m.pos.z ) > 2 || !( m.seeing || d < HearWalk*sn.hear ) ) { m.flee = null; return; }
			if( !m.flee || m.arrived || t >= m.flee.until || m.noPath ) m.flee = { spot: ms.spotRound( m, [ p.x, p.y, p.z ], keep, atan2( m.pos.x-p.x, m.pos.y-p.y ), true ), until: t + 1.5 };
			want.doing = want.doing || 'Keeping away';
			if( m.flee.spot ) { fill( want, 'goal', m.flee.spot ); fill( want, 'pace', 'run' ); }
		},
		function activity(m,want,t) {
			Activities[ m.activity ].tick( m, want, t );
		},
	];
	// The intents of one whose area the player isn't in (Monsters.here; js/areas.js, stepPrevious):
	// those that don't sense or go for the player. Ken, 3 Dec 2026: "the players last area keeps
	// ticking": it eats, sniffs round crates, looks where it last saw one, and goes about its activity.
	let AwayIntents = Intents.filter( f => [ 'feed', 'investigate', 'crate', 'activity' ].includes( f.name ) );
	if( AwayIntents.length != 4 ) throw new Error( 'Monsters: AwayIntents names feed, investigate, crate and activity, but Intents has only '+AwayIntents.map( f => f.name ).join(', ') );

	// The least distance between a ray (o, unit way u, forward only) and the segment a..b, sampled.
	let rayToSegment = (o,u,a,b) => {
		let best = Infinity;
		for( let i=0 ; i<=10 ; ++i ) {
			let q = mix3( a, b, i/10 ), w = [ q[0]-o[0], q[1]-o[1], q[2]-o[2] ];
			let along = max( 0, w[0]*u[0] + w[1]*u[1] + w[2]*u[2] );
			best = min( best, hypot( w[0]-u[0]*along, w[1]-u[1]*along, w[2]-u[2]*along ) );
		}
		return best;
	};

	// ---------- monsters ----------

	class Monsters {
		constructor(render,world,carving,playerBody,play) {
			Object.assign( this, { render: render, world: world, carving: carving, player: playerBody, play: play } );
			this.navs = { small: null, tall: null, 'small climbing': null, 'tall climbing': null };	// by size and whether it climbs, each built when the first monster of that kind comes (navFor)
			this.list = [];
			this.nearBones = Infinity;	// blocks from the player to the nearest bone pile (bonesFrom), each frame
			// Whether the player is in this area (frame: the player's body's areaUid is its own; js/areas.js).
			// Not, it goes on without them (Ken, 3 Dec 2026: "the players last area keeps ticking"):
			// nothing senses, chases or strikes them, and those within ActiveRange of where they left
			// (leftAt, set by leave) move.
			this.here = true;
			this.leftAt = { x: 0, y: 0, z: 0 };
			let g = carving.grid;
			// The bone piles the carving made (grid blocks), each to rise, maybe, once (rise).
			this.piles = [];
			g.forEach( (x,y,z,mat) => { if( mat == Mat.BONEPILE ) this.piles.push( { at: [ x, y, z ], rolled: false } ); } );
			// The niches' dead (js/carve.js, fillNiches), the same (Ken, 2 Dec 2026): a niche's bones and skull, grid blocks.
			this.niches = carving.niches.filter( ({ niche }) => !niche.broken && !niche.sleeper ).map( ({ blocks }) => ( { blocks: blocks, rolled: false } ) );
			for( let id in carving.layout.rooms ) {
				let room = carving.layout.rooms[id], columns = carving.columns[id];
				let purpose = room.beat.purpose || '';
				for( let d of room.dress.monsters ) {
					let col = columns[ ck( d.bx, d.by ) ];
					if( !col ) throw new Error( 'Monsters: '+id+'\'s '+d.kind+' at local ('+d.bx+','+d.by+') has no block column' );
					let route = sensesOf( d.kind ).patrols ? this.patrolNear( [ col.x, col.y, col.feet ] ) : null;
					if( sensesOf( d.kind ).patrols && !route ) continue;	// nothing to guard: none there (Ken, 1 Dec 2026: "don't spawn if there is nothing to guard")
					this.add( d.kind, [ col.x, col.y, col.feet ], route ? 'patrol' : /guard|barrack/.test(purpose) ? 'guard' : 'wander', route );
				}
			}
			// The crates holding what one may like (js/play.js, crateHasFlesh): world blocks.
			this.crates = [];
			g.forEach( (x,y,z,mat) => {
				if( mat != Mat.CRATE ) return;
				let [wx,wy,wz] = carving.worldPos( [ x, y, z ] );
				if( play.crateHasFlesh( wx, wy, wz ) ) this.crates.push( { at: [ wx+0.5, wy+0.5, wz ], block: [ wx, wy, wz ], holds: 'dead flesh' } );
			} );
			play.monsters = this;	// a bone pile searched tells them (Play.search; disturbed)
			this.traps = null;		// new Traps( ..., monsters, ... ) sets it (js/traps.js): its lit flames, which minds flee (fireNear)
			// Made at the first draw: a Test Box run in Node (tools/box.js) never draws, and has no GL.
			this.draw = null;
			render.drawMonsters = (r) => { if( r.world === this.world ) ( this.draw || ( this.draw = new MonsterDraw( r.gl ) ) ).draw( r, this.list, this.world ); };
		}
		// The light monster m is drawn in, [r,g,b] (monsterLight; shared, read it at once): the Test Box sun.
		lightOf(m) { return monsterLight( m, this.world, sunOf( this.render, this.world ), Lit ); }
		// How high a monster of kind draws, blocks over its feet (its shape's top; the Test Box small-row).
		drawnTop(kind) { return ShapeTop[ shapeOf( kind ) ]; }
		// The map of where a monster of kind can go: its size's Nav, a climber's its own (Senses,
		// climbs), built once, when first asked for.
		navFor(kind) {
			let size = sizeOf( kind ), climbs = climbsOf( kind ), key = climbs ? size+' climbing' : size;
			return this.navs[key] || ( this.navs[key] = new Nav( this.carving, size, climbs ) );
		}
		// A monster of kind standing at grid block at (its feet's), doing activity. Its home and all
		// it wants are in the world's blocks (the grid's less its corner: Carving.worldPos).
		add(kind,at,activity,route) {
			let [wx,wy,wz] = this.carving.worldPos( at );
			let body = new Body( this );
			body.setWorld( this.world );
			body.pos = new Vector( wx+0.5, wy+0.5, this.carving.feetHalf( at[0], at[1], at[2] )/2 - at[2] + wz );	// on a slab, half a block up (r14)
			body.collide = true;
			// A small one's body crawls, a block high, at its walking speed (crawlAs: of the walk).
			if( sizeOf( kind ) == 'small' ) { body.crawl = true; body.perks.crawlAs = 1; }
			// One that doesn't climb (Senses, climbs) never takes hold of a wall: a body that holds
			// only by a tap or from a jump (js/body.js, climbByTap), and a monster's body makes
			// neither (its leaps are flights), so a fall past a ladder or climbing rock stays a fall.
			if( !climbsOf( kind ) ) body.climbByTap = true;
			let m = {
				kind: kind, nav: this.navFor( kind ), body: body, get pos() { return this.body.pos; }, home: [ wx, wy, wz ], homeYaw: Random.Play.randomFloat*2*PI, monsters: this,
				areaUid: this.areaUid,	// its area's (js/areas.js, Areas.stamp): those made as the monsters are, stamped once their area is known
				activity: activity, mem: null, want: freshWant(), path: null, pathGoal: -1, step: 0,
				nextThink: Random.Play.randomFloat*ThinkEvery, seeing: false, seenAt: null, seenTime: -1e9, heardAt: null, heardTime: -1e9,
				calmUntil: 0, fire: null, eating: null, lure: null, foodMem: null, ring: null, flee: null, warned: false, warnedSound: -1e9, dart: null, haunt: null, angry: null, panic: null, hurt: false, knocks: 0, dead: false, arrived: false, goalWas: null, lastPos: null, stuckSince: 0, pathAt: -1e9, noPath: false,
			};
			body.yaw = m.homeYaw;
			// Its own height, times its kind's: its kind's vary either way, at random (Senses, vary;
			// genuinely optional: most kinds are all one height, 1).
			let vary = sensesOf( kind ).vary || 0;
			m.stature = vary ? 1 + (Random.Play.randomFloat*2-1)*vary : 1;
			if( activity == 'patrol' && !route ) throw new Error( 'Monsters.add: a '+kind+' to patrol with no route' );
			m.route = route || null;
			Activities[activity].start( m );
			this.list.push( m );
			return m;
		}
		// A patrol route for one at grid block at: the stretch of hall nearest the bone pile nearest
		// it (PatrolReach at most), PatrolBlocks blocks either side of the level block nearest the pile: its
		// two ends' places to stand, world floats. Null if no pile is near or no hall is.
		patrolNear(at) {
			let c = this.carving, pile = null, best = PatrolReach;
			for( let q of this.piles ) {
				let d = hypot( q.at[0]-at[0], q.at[1]-at[1], q.at[2]-at[2] );
				if( d < best ) { best = d; pile = q.at; }
			}
			if( !pile ) return null;
			let near = null;
			for( let id in c.layout.halls ) {
				let line = c.layout.halls[id].line;	// its blocks, each its floor (js/hall.js)
				let level = line.filter( (u,i) => !u.rise && !( line[i+1] && line[i+1].rise ) );
				level.forEach( (u,i) => {
					let [x,y] = c.pullAt( u.x, u.y );	// where chasm Method B moved it (js/rift.js)
					let d = hypot( x-pile[0], y-pile[1], u.feet-pile[2] );
					if( !near || d < near.d ) near = { d: d, id: id, line: level, i: i };
				} );
			}
			if( !near ) return null;
			let a = near.line[ max( 0, near.i-PatrolBlocks ) ], b = near.line[ min( near.line.length-1, near.i+PatrolBlocks ) ];
			if( a === b ) return null;	// a hall a block long: nowhere to go up and down
			return [ a, b ].map( u => { let [x,y,z] = c.worldPos( c.lineStand( u, near.id ) ); return [ x+0.5, y+0.5, z ]; } );
		}
		// Skeletons rise from bone piles (Ken, 1 Dec 2026: "when player gets within 4 of a bone
		// pile, it has a 10% chance to vanish and become a skeleton"): each pile, the first time one
		// comes within RiseNear of it, rises that chance, once. A niche's dead too (Ken, 2 Dec 2026),
		// its bones and skull gone, the skeleton standing on the closest square beside them (riseBeside).
		rise() {
			let p = this.player.pos, c = this.carving, w = this.world;
			let near = (at) => { let [wx,wy,wz] = c.worldPos( at ); return hypot( wx+0.5-p.x, wy+0.5-p.y, wz-p.z ) < RiseNear; };
			for( let q of this.piles ) {
				if( q.rolled || !near( q.at ) ) continue;
				q.rolled = true;
				if( Random.Play.randomFloat >= RiseChance ) continue;
				let [wx,wy,wz] = c.worldPos( q.at );
				if( w.getBlock( wx, wy, wz ) !== BlockType.BONE_PILE ) continue;	// searched away (js/play.js, search): none to rise
				w.setBlock( wx, wy, wz, BlockType.AIR );
				let m = this.add( 'skeleton', q.at, 'stand' );
				m.pile = [ wx, wy, wz ];
				this.play.notice( 'The bones rise: a skeleton!' );
			}
			for( let q of this.niches ) {
				if( q.rolled || !q.blocks.some( near ) ) continue;
				q.rolled = true;
				if( Random.Play.randomFloat >= RiseChance ) continue;
				let bones = q.blocks.map( at => c.worldPos( at ) ).filter( ([x,y,z]) => w.getBlock( x, y, z ).bones );
				if( !bones.length ) continue;	// searched away: none to rise
				let at = this.riseBeside( q.blocks );
				if( !at ) continue;	// no floor before the niche (a niche over a drop): its dead lie still
				for( let [x,y,z] of bones ) w.setBlock( x, y, z, BlockType.AIR );
				let m = this.add( 'skeleton', at, 'stand' );
				m.pile = c.worldPos( at );
				this.play.notice( 'The bones rise: a skeleton!' );
			}
		}
		// Where a niche's dead stand when they rise: the closest place to stand on a square beside one
		// of its blocks, north, south, east or west, on the floor below it (Ken, 2 Dec 2026: "they find
		// their closest cardinal square"); a grid block, or null if there's none.
		riseBeside(blocks) {
			let nav = this.navFor( 'skeleton' ), best = null;
			for( let [x,y,z] of blocks ) for( let [dx,dy] of [ [1,0], [-1,0], [0,1], [0,-1] ] ) for( let dz=0 ; dz>=-3 ; --dz ) {
				if( nav.placeAt( x+dx, y+dy, z+dz ) < 0 ) continue;
				let d = -dz;	// how far it steps down
				if( !best || d < best.d ) best = { d: d, at: [ x+dx, y+dy, z+dz ] };
				break;
			}
			return best && best.at;
		}
		// A leap into a skeleton lays it back down, a bone pile again, where it stands (or where it
		// rose, if there's no floor for one there), never to rise again, and sure to hold gold
		// (Ken, 1 Dec 2026: "jumping into a skeleton converts it back to a bone pile ... such bone
		// piles always have gold"; Play.lay).
		lay() {
			let pb = this.player;
			if( pb.onGround || pb.climb || pb.inFluid ) return;
			for( let m of this.list ) {
				if( m.dead || !sensesOf( m.kind ).bones ) continue;
				if( hypot( pb.pos.x-m.pos.x, pb.pos.y-m.pos.y ) > 2*Radius + 0.12 || pb.pos.z < m.pos.z - 0.5 || pb.pos.z > m.pos.z + 1.8 ) continue;
				let w = this.world, x = floor(m.pos.x), y = floor(m.pos.y), z = floor(m.pos.z+0.01);
				let floorHere = w.getBlock( x, y, z ) === BlockType.AIR && !w.getBlock( x, y, z-1 ).passable && !w.getBlock( x, y, z-1 ).isFluid;
				let at = floorHere ? [ x, y, z ] : m.pile;
				if( !at ) throw new Error( 'Monsters.lay: a '+m.kind+' at ('+x+','+y+','+z+') with no floor for its bones and no pile it rose from' );
				m.dead = true;
				this.play.lay( at );
				this.play.notice( 'The skeleton falls back to bones' );
			}
		}
		// A place for m within reach of the world block home, at random: [x,y,z], world floats.
		spotNear(m,home,reach) {
			let nav = m.nav, g = this.carving.grid, [hx,hy,hz] = home;
			for( let tries=0 ; tries<30 ; ++tries ) {
				let x = hx + floor( (Random.Play.randomFloat*2-1)*reach ), y = hy + floor( (Random.Play.randomFloat*2-1)*reach );
				for( let dz=-2 ; dz<=2 ; ++dz ) {
					if( nav.placeAt( x+g.x0, y+g.y0, hz+dz+g.z0 ) >= 0 ) return [ x+0.5, y+0.5, hz+dz ];
				}
			}
			return null;
		}

		// The player left this area from at (world floats; js/areas.js, enter): every blow and panic at
		// them ends (a leap knocked back by them goes on: it lands, hurt), and none warns them.
		leave(at) {
			this.leftAt.x = at.x; this.leftAt.y = at.y; this.leftAt.z = at.z;
			for( let m of this.list ) {
				if( m.strike && m.strike.phase != 'knocked' ) m.strike = null;
				m.panic = null; m.dart = null; m.ring = null; m.flee = null; m.seeing = false; m.warned = false;
			}
		}

		frame() {
			if( this.areaUid === undefined ) throw new Error( 'Monsters.frame: no areaUid: the areas stamp it (js/areas.js, Areas.stamp), and every page that plays makes them' );
			let t = performance.now()/1000;
			let dt = this.lastFrame ? min( 0.1, t - this.lastFrame ) : 0;
			this.lastFrame = t;
			let here = this.here = this.player.areaUid === this.areaUid;
			let p = here ? this.player.pos : this.leftAt;	// what ActiveRange is from
			for( let m of this.list ) {
				if( hypot( m.pos.x-p.x, m.pos.y-p.y, m.pos.z-p.z ) > ActiveRange ) { m.body.forward = 0; m.body.lastUpdate = null; continue; }
				if( t >= m.nextThink ) { m.nextThink = t + ThinkEvery; this.think( m, t ); }
				if( m.strike && m.strike.leap ) this.leapStep( m, t );
				else if( m.strike ) this.blow( m, t );
				if( m.dead || flying(m) ) continue;	// its arc moves it
				if( incorporealOf( m.kind ) ) this.drift( m, dt );	// a ghost flies itself, through much
				else { this.move( m, dt, t ); m.body.update(); }
				if( closesOf( m.kind ) ) this.closeBehind( m );	// a ghoul shuts a plain door behind it
				// What it eats, over its head, spinning (Ken: "said food appears above their head").
				if( m.eating ) {
					if( !this.play.things.includes( m.eating.thing ) ) m.eating = null;	// one took it back
					else m.eating.thing.at = [ m.pos.x, m.pos.y, m.pos.z + HeadTop[ shapeOf( m.kind ) ]*m.stature ];
				}
			}
			// The bones rise as one comes near, a leap lays them down, and warnings are to one: all the player's.
			if( here ) {
				this.rise();
				this.lay();
				this.nearBones = this.bonesFrom( p );
				this.warnings( t );
			}
			if( this.list.some( m => m.dead ) ) this.list = this.list.filter( m => !m.dead );
			this.separate();
		}

		// ---------- the mind ----------

		think(m,t) {
			if( this.here ) { this.sense( m, t ); this.moods( m, t ); }
			let want = freshWant();
			this.fireNear( m, t );
			if( m.fire ) fleeFire( m, want, t, this );	// first of all, calm or not
			if( t >= m.calmUntil ) for( let intent of this.here ? Intents : AwayIntents ) intent( m, want, t, this );
			else Activities[ m.activity ].tick( m, want, t );
			m.want = want;
			// Done eating: the thing is gone.
			if( m.eating && t >= m.eating.until ) {
				this.play.gone( m.eating.thing );
				m.eating = null;
			}
			// At what it went for: it eats it.
			if( !m.eating && m.lure && m.want.doing == 'Going for the '+m.lure.name && hypot( m.lure.at[0]-m.pos.x, m.lure.at[1]-m.pos.y ) < 0.9 && this.play.things.includes( m.lure ) ) {
				let sn = sensesOf( m.kind );
				m.eating = { thing: m.lure, until: t + ( sn.eatFor || EatTime ) };
				m.lure = null; m.foodMem = null;	// reached it
			}
			// A blow begins: a rat panicked, done running about, near enough, leaps; a hostile one
			// within reach of one it sees strikes. Never at one in another area.
			if( !this.here ) return;
			let p = this.player.pos, sn = sensesOf( m.kind ), d = hypot( m.pos.x-p.x, m.pos.y-p.y );
			if( m.strike || m.fire || m.eating || t < m.calmUntil || abs( m.pos.z-p.z ) >= 1.5 ) return;
			if( sn.attack == 'leap' ) {
				if( m.panic && t >= m.panic.dartUntil && d < LeapFrom && this.clear( m.pos.x, m.pos.y, m.pos.z+0.3, p.x, p.y, p.z+1 ) ) m.strike = { phase: 'ready', t0: t, leap: true };
			}
			else if( hostileNow(m) && m.seeing && d < StrikeReach ) m.strike = { phase: 'ready', t0: t };
		}
		// Its moods: angered at disturbed bones till one is AngerReach from them; a rat's panic.
		moods(m,t) {
			let p = this.player.pos, sn = sensesOf( m.kind );
			// Angered at a place (bones disturbed), it calms once one is calm from there; angered by one
			// coming near (a skeleton), once one is calm from it.
			let from = m.angry && ( m.angry.at || [ m.pos.x, m.pos.y, m.pos.z ] );
			if( m.angry && hypot( p.x-from[0], p.y-from[1], p.z-from[2] ) > m.angry.calm ) { m.angry = null; m.seenAt = null; m.heardAt = null; }
			// Too near one that minds it (a skeleton): angered till one is calmBeyond from it; then it
			// goes back to where it rose (its activity, stand).
			if( !m.angry && sn.angerNear && hypot( p.x-m.pos.x, p.y-m.pos.y ) < sn.angerNear && abs( p.z-m.pos.z ) < 2 ) {
				m.angry = { at: null, calm: sn.calmBeyond };
				m.seenAt = [ p.x, p.y, p.z ]; m.seenTime = t;
			}
			if( sn.attack != 'leap' ) return;
			let d = hypot( p.x-m.pos.x, p.y-m.pos.y );
			if( m.panic && d > QuietBeyond && !m.strike ) { m.panic = null; m.dart = null; }
			if( m.panic || m.strike || m.eating || abs( p.z-m.pos.z ) >= 1.5 ) return;
			if( ( m.hurt && d < PanicHurt ) || ( d < PanicCornered && this.cornered( m ) ) ) this.panicked( m, t );
		}
		// Panicked: hurt, it runs about first (Ken: "it tends to run around a lot before jumping at you").
		panicked(m,t) {
			m.panic = { dartUntil: t + ( m.hurt ? Dart[0] + Random.Play.randomFloat*(Dart[1]-Dart[0]) : 0 ) };
			m.dart = null;
		}
		// Whether m can't get farther from the player: no place beside its own farther off.
		cornered(m) {
			let nav = m.nav, g = this.carving.grid, p = this.player.pos;
			let here = nav.near( m.pos.x+g.x0, m.pos.y+g.y0, m.pos.z+g.z0 );
			if( here < 0 ) return true;
			let d = hypot( p.x-m.pos.x, p.y-m.pos.y );
			for( let k=nav.first[here] ; k<nav.first[here+1] ; ++k ) {
				let [x,y] = nav.coords( nav.to[k] );
				if( hypot( p.x - (x-g.x0+0.5), p.y - (y-g.y0+0.5) ) > d + 0.4 ) return false;
			}
			return true;
		}
		// A bone pile at at (world floats) searched: each that minds bones, not eating, that sees one
		// is angered till one is AngerReach from it (Ken, 1 Dec 2026).
		disturbed(at) {
			let t = performance.now()/1000, seen = [];
			for( let m of this.list ) {
				if( sensesOf( m.kind ).angeredBy != 'bones' || m.eating ) continue;
				this.sense( m, t );
				if( !m.seeing ) continue;
				m.angry = { at: at.slice(), calm: AngerReach };
				seen.push( m.kind );
			}
			if( seen.length ) this.play.notice( 'The '+seen[0]+( seen.length > 1 ? ' and '+(seen.length-1)+' more' : '' )+' saw you disturb the bones!' );
		}
		// What it sees and hears of the player.
		sense(m,t) {
			let p = this.player, w = this.world;
			let ex = m.pos.x, ey = m.pos.y, ez = m.pos.z + eyeOf( m.kind );
			let px = p.pos.x, py = p.pos.y, pz = p.pos.z + p.getEyeHeight();
			let d = hypot( px-ex, py-ey, pz-ez );
			m.seeing = false;
			let sn = sensesOf( m.kind );
			// Eating, it notices only one right beside it (Ken: "occupied for a while").
			if( m.eating && d > Busy ) return;
			// The dead sense one's life force, any way, through anything (life).
			if( sn.life && d < sn.life ) { m.seeing = true; m.seenAt = [ p.pos.x, p.pos.y, p.pos.z ]; m.seenTime = t; }
			// Sneaking shortens how far it sees one; a light in one's hand lengthens it and lights one.
			let held = this.play.held, carrying = !!( held && Lights[held.name] );
			let sight = sn.blind ? 0 : sn.sight * ( p.crouch || p.crawl ? Sneak : 1 ) + ( carrying ? LightSeen : 0 );
			if( d < sight ) {
				let fx = sin( m.body.yaw ), fy = cos( m.body.yaw );
				let along = ( (px-ex)*fx + (py-ey)*fy ) / max( 0.01, hypot( px-ex, py-ey ) );
				let inCone = d < 2 || along > cos( SightCone );
				let i = w.index( floor(p.pos.x), floor(p.pos.y), floor(p.pos.z+1) );	// the flood's light and the lantern's (World.levelAtIndex)
				let lit = carrying || max( w.levelAtIndex( 0, i ), w.levelAtIndex( 1, i ), w.levelAtIndex( 2, i ) ) >= DarkLevel || d < sn.dark;
				if( inCone && lit && this.clear( ex, ey, ez, px, py, pz ) ) {
					m.seeing = true; m.seenAt = [ p.pos.x, p.pos.y, p.pos.z ]; m.seenTime = t;
				}
			}
			let moving = hypot( p.velocity.x, p.velocity.y ) > 1;
			if( moving && ( ( p.sprint && d < HearSprint*sn.hear ) || ( !p.crouch && !p.crawl && d < HearWalk*sn.hear ) ) ) {
				m.heardAt = [ p.pos.x, p.pos.y, p.pos.z ]; m.heardTime = t;
			}
		}
		// Whether nothing solid lies between two points (a quarter block at a time).
		clear(ax,ay,az,bx,by,bz) {
			let d = hypot( bx-ax, by-ay, bz-az ), n = Math.ceil( d/0.25 ), w = this.world;
			for( let k=1 ; k<n ; ++k ) {
				let f = k/n;
				let b = w.getBlock( floor(ax+(bx-ax)*f), floor(ay+(by-ay)*f), floor(az+(bz-az)*f) );
				if( !b.passable && !b.isFluid && ( !b.transparent || b.stairOf ) ) return false;	// a stair is drawn as boxes, so transparent, but solid to sight as the step it is (js/dataBlocks.js, Stairs)
			}
			return true;
		}

		// What m likes lying about (landed, not in the hand), smelled or seen: the nearest; not within
		// its keep of the player (a rat won't come that near one for it).
		foodFor(m) {
			let sn = sensesOf( m.kind );
			if( !sn.likes ) return null;
			let best = null, bestD = Infinity, p = this.player.pos, keep = keepOf( sn );
			for( let f of this.play.things ) {
				if( f.name != sn.likes || f.flight || !f.at ) continue;
				if( this.list.some( o => o.eating && o.eating.thing === f ) ) continue;	// another's
				if( keep && this.here && hypot( f.at[0]-p.x, f.at[1]-p.y ) < keep ) continue;
				let d = hypot( f.at[0]-m.pos.x, f.at[1]-m.pos.y, f.at[2]-m.pos.z );
				let seen = d < sn.sight && this.clear( m.pos.x, m.pos.y, m.pos.z+eyeOf( m.kind ), f.at[0], f.at[1], f.at[2]+0.3 );
				if( ( d < sn.smell || seen ) && d < bestD ) { best = f; bestD = d; }
			}
			return best;
		}
		// Food remembered (Ken, 3 Dec 2026, m12: monsters remember food they've seen until they reach
		// it, "except mindless, who do not have memory"): one with a mind keeps one place, where it
		// last sensed the thing it went for (m.foodMem: { thing, at, there, sensed }; null, none).
		// Sensed again, or another sensed, it takes that one's place; a mindless one keeps none.
		rememberFood(m,f) {
			if( !mindOf( m.kind ) ) return;
			let r = m.foodMem;
			if( !r ) r = m.foodMem = { thing: f, at: f.at.slice(), there: true, sensed: true };
			else { r.thing = f; r.at[0] = f.at[0]; r.at[1] = f.at[1]; r.at[2] = f.at[2]; r.there = true; r.sensed = true; }
		}
		// Where m remembers food it no longer senses (rememberFood), to go to; null if none. It forgets
		// it on reaching the place, or seeing it, with the thing gone from there (eaten, taken, moved);
		// or when it can't get there (noPath). It won't go while the place is within its keep of the
		// player (a rat), but keeps it in mind. Fire and a blow come first (fleeFire, fight), and it
		// goes back to it after.
		foodRemembered(m) {
			let r = m.foodMem;
			if( !r ) return null;
			r.sensed = false;
			let f = r.thing, sn = sensesOf( m.kind );
			r.there = !f.flight && !!f.at && this.play.things.includes( f ) && hypot( f.at[0]-r.at[0], f.at[1]-r.at[1], f.at[2]-r.at[2] ) < 0.5 && !this.list.some( o => o.eating && o.eating.thing === f );
			if( !r.there ) {
				let reached = hypot( r.at[0]-m.pos.x, r.at[1]-m.pos.y ) < 0.9 && abs( r.at[2]-m.pos.z ) < 1.5;
				let seen = hypot( r.at[0]-m.pos.x, r.at[1]-m.pos.y, r.at[2]-m.pos.z ) < sn.sight && this.clear( m.pos.x, m.pos.y, m.pos.z+eyeOf( m.kind ), r.at[0], r.at[1], r.at[2]+0.3 );
				if( reached || seen ) { m.foodMem = null; return null; }
			}
			if( m.noPath && m.goalWas === r.at ) { m.foodMem = null; return null; }
			let p = this.player.pos, keep = keepOf( sn );
			if( keep && this.here && hypot( r.at[0]-p.x, r.at[1]-p.y ) < keep ) return null;
			return r.at;
		}
		// Warnings (Ken, 1 Dec 2026): each, not hostile, warning one now (drawn yellow): one within
		// its warn, or, sensing one, one within its warnBones of a bone pile. Starting to, and every
		// WarnEvery seconds while it goes on, it makes its sound (warnSound) in the sound area.
		warnings(t) {
			let p = this.player.pos;
			for( let m of this.list ) {
				let sn = sensesOf( m.kind );
				let was = m.warned;
				m.warned = !hostileNow(m) && !!( ( sn.warn && hypot( p.x-m.pos.x, p.y-m.pos.y ) < sn.warn && abs( p.z-m.pos.z ) < 2 ) || ( sn.warnBones && m.seeing && this.nearBones <= sn.warnBones ) );
				if( !m.warned || !sn.warnSound ) continue;
				if( !was || t >= m.warnedSound + WarnEvery ) { this.play.sound( sn.warnSound ); m.warnedSound = t; }
			}
		}
		// Blocks along the ground from world point p to the nearest bones within 2 (a bone pile, a
		// niche's bones or skull: js/dataBlocks.js, bones; Ken, 2 Dec 2026: "BONES and BONES_SKULL
		// need to count as well"), from a block under one's feet to one over one's head (a niche in
		// the wall), by block middles; Infinity if none. For the yellow warning (warnBones).
		bonesFrom(p) {
			let w = this.world, best = Infinity, bx = floor(p.x), by = floor(p.y), bz = floor(p.z+0.01);
			for( let x=bx-2 ; x<=bx+2 ; ++x ) for( let y=by-2 ; y<=by+2 ; ++y ) for( let z=bz-1 ; z<=bz+2 ; ++z ) {
				if( w.getBlock( x, y, z ).bones ) best = min( best, hypot( x+0.5-p.x, y+0.5-p.y ) );
			}
			return best;
		}
		// A crate holding what m likes, still shut, within its smell: the nearest.
		crateFor(m) {
			let sn = sensesOf( m.kind );
			if( !sn.likes ) return null;
			let best = null, bestD = sn.smell;
			for( let c of this.crates ) {
				if( c.holds != sn.likes ) continue;
				let d = hypot( c.at[0]-m.pos.x, c.at[1]-m.pos.y, c.at[2]-m.pos.z );
				if( d >= bestD ) continue;
				if( this.world.getBlock( c.block[0], c.block[1], c.block[2] ) !== BlockType.CRATE ) continue;	// opened
				best = c; bestD = d;
			}
			return best;
		}
		// Whether the player carries a thing named name: in the hand, the pack's counts or its slots.
		carries(name) {
			let play = this.play;
			if( name == 'food' && play.food > 0 ) return true;
			return play.carried().some( t => t.name == name );
		}
		// A place for m (on its Nav) radius blocks from world point c (floats), the way way (radians,
		// as yaw) or the nearest way either side of it that has one: [x,y,z], world floats; null if
		// none. Reached, only a spot m can get to past what's in its way (inTheWay); none round c,
		// the place it can get to farthest from c (backed into a dead end, the dead end's end).
		spotRound(m,c,radius,way,reached) {
			let nav = m.nav, g = this.carving.grid;
			let avoid = reached ? this.inTheWay( m ) : null, here = reached ? nav.near( m.pos.x+g.x0, m.pos.y+g.y0, m.pos.z+g.z0 ) : -1;
			for( let k=0 ; k<12 ; ++k ) {
				let a = way + ( k%2 ? 1 : -1 ) * Math.ceil(k/2) * PI/6;
				let x = floor( c[0] + sin(a)*(radius+0.5) ), y = floor( c[1] + cos(a)*(radius+0.5) ), z = floor( c[2]+0.01 );	// a block's middle no nearer than radius, mostly
				for( let dz of [ 0, -1, 1, -2, 2 ] ) {
					let at = nav.placeAt( x+g.x0, y+g.y0, z+dz+g.z0 );
					if( at < 0 ) continue;
					if( reached && !nav.path( here, at, avoid ) ) break;
					return [ x+0.5, y+0.5, z+dz ];
				}
			}
			if( !reached ) return null;
			let best = null, far = -1;
			for( let q of nav.reachable( here, avoid, ReachLimit ) ) {
				if( nav.hang[q] ) continue;	// a climber's hold on a ladder: no spot to stand
				let [x,y,z] = nav.coords(q), d = hypot( x+0.5-g.x0-c[0], y+0.5-g.y0-c[1] );
				if( d > far ) { far = d; best = [ x+0.5-g.x0, y+0.5-g.y0, z-g.z0 ]; }
			}
			return best;
		}
		// Solid (Ken, 1 Dec 2026, d2): no two bodies overlap. One overlapping the player pushes the
		// player out; two monsters push each other apart, half each; never into a wall.
		separate() {
			let bodies = this.list.filter( m => !flying(m) ).map( m => m.body );
			if( this.here ) bodies.push( this.player );	// the player last, as one of them only in their own area
			for( let i=0 ; i<bodies.length ; ++i ) for( let j=i+1 ; j<bodies.length ; ++j ) {
				let a = bodies[i], b = bodies[j];
				let dx = b.pos.x-a.pos.x, dy = b.pos.y-a.pos.y, d = hypot( dx, dy );
				if( d >= 2*Radius || abs( b.pos.z-a.pos.z ) > 1.7 ) continue;
				if( d < 1e-4 ) { dx = 1; dy = 0; d = 1; }
				let push = 2*Radius - d, ux = dx/d, uy = dy/d;
				let shares = b === this.player ? [ GiveWay, 1-GiveWay ] : [ 0.5, 0.5 ];	// the player is always last
				for( let [body,share,sign] of [ [ a, shares[0], -1 ], [ b, shares[1], 1 ] ] ) {
					if( !share ) continue;
					let nx = body.pos.x + sign*ux*push*share, ny = body.pos.y + sign*uy*push*share;
					if( body.boxFree( nx, ny, body.pos.z, 1.7 ) ) { body.pos.x = nx; body.pos.y = ny; }
				}
			}
		}

		// ---------- its blow ----------

		// A blow from phase to phase: readied, swept, then back to rest; at the sweep's end, if not
		// blocked, it lands on one still in reach before it.
		blow(m,t) {
			let k = m.strike, p = this.player.pos;
			let len = k.phase == 'ready' ? Ready : k.phase == 'sweep' ? Sweep : k.phase == 'recover' ? Recover : Stagger;
			if( t - k.t0 < len ) return;
			if( k.phase == 'ready' ) { m.strike = { phase: 'sweep', t0: t }; return; }
			if( k.phase == 'sweep' ) {
				let dx = p.x-m.pos.x, dy = p.y-m.pos.y, d = hypot( dx, dy );
				let ahead = ( dx*sin( m.body.yaw ) + dy*cos( m.body.yaw ) ) / max( d, 0.01 );
				if( d < StrikeReach + 0.3 && abs( p.z-m.pos.z ) < 1.5 && ahead > 0.3 ) {
					this.play.notice( 'Struck by the '+m.kind+'!' );
					m.calmUntil = t + Calm;
				}
				m.strike = { phase: 'recover', t0: t, from: armAt(1) };
				return;
			}
			if( k.phase == 'stagger' ) { m.strike = { phase: 'recover', t0: t, from: k.from }; return; }
			m.strike = null;
		}
		// A rat's leap, phase to phase, each frame (Ken, 1 Dec 2026): it readies (crouched), leaps
		// from the floor at one's chest along an arc, and lands; one still where it aimed is hit
		// (its bite may give a disease), and it drops back short of one; missed, it lands where one
		// was. Knocked back by a tap in the arc (tap), it flies back to where it leapt from and
		// staggers, hurt; blocked dies times, it's dead, and what it leaves lies there.
		leapStep(m,t) {
			let k = m.strike, b = m.body, p = this.player.pos, sn = sensesOf( m.kind );
			let len = { ready: LeapReady, leap: LeapFlight, knocked: Knocked, stagger: LeapStagger, recover: LeapRecover }[ k.phase ];
			let f = min( 1, (t - k.t0)/len );
			let put = (q) => { b.pos.x = q[0]; b.pos.y = q[1]; b.pos.z = q[2]; b.velocity.x = 0; b.velocity.y = 0; b.velocity.z = 0; b.lastUpdate = null; };
			if( k.phase == 'leap' ) put( onArc( k.from, k.to, f, LeapHop ) );
			if( k.phase == 'knocked' ) put( onArc( k.back, k.from, f, KnockHop ) );
			if( f < 1 ) return;
			if( k.phase == 'ready' ) {
				let from = [ m.pos.x, m.pos.y, m.pos.z ];
				m.strike = { phase: 'leap', t0: t, leap: true, from: from, to: [ p.x, p.y, p.z + this.player.getEyeHeight()*Chest - 0.2 ], land: [ p.x, p.y, p.z ] };
				return;
			}
			if( k.phase == 'leap' ) {
				let hit = hypot( p.x-k.to[0], p.y-k.to[1] ) < HitNear && abs( p.z-k.land[2] ) < 1;
				let end = hit ? [ k.from[0]+(k.to[0]-k.from[0])*0.4, k.from[1]+(k.to[1]-k.from[1])*0.4, k.from[2] ] : k.land;
				put( b.boxFree( end[0], end[1], end[2]+0.01, 1.7 ) ? end : k.from );
				if( hit ) {
					this.play.notice( 'Bitten by the '+m.kind+'!' );
					if( sn.bite && Random.Play.randomFloat < sn.bite.chance ) this.play.sicken( sn.bite.ill );
					m.calmUntil = t + Calm;
				}
				m.strike = { phase: 'recover', t0: t, leap: true };
				return;
			}
			if( k.phase == 'knocked' ) {
				m.knocks += 1;
				m.hurt = true;
				if( m.knocks >= sn.dies ) {
					m.dead = true;
					this.play.putDown( this.play.thing( sn.leaves, 1 ), [ m.pos.x, m.pos.y, m.pos.z ] );
					this.play.notice( 'The '+m.kind+' is dead' );
					return;
				}
				m.strike = { phase: 'stagger', t0: t, leap: true };
				return;
			}
			if( k.phase == 'stagger' ) { m.strike = { phase: 'recover', t0: t, leap: true }; return; }
			// Recovered: hurt, it runs about again before the next; not, its panic is spent if it has
			// a way to get away now, else it leaps again (Ken, 1 Dec 2026: "only if it has a viable
			// escape route").
			m.strike = null;
			if( m.panic ) { if( m.hurt || this.cornered( m ) ) this.panicked( m, t ); else m.panic = null; }
		}
		// The nearest monster the ray from o along d (a unit vector) meets before before m: { m, t },
		// or null. Each is a box round its feet, TapWide to each side and as tall as it stands
		// (its body's head, times its own height), so a tap names it (js/play.js, tapName; Ken, 3 Dec
		// 2026: "when I tap it let's put its name up").
		onRay(o,d,before) {
			let best = null;
			for( let m of this.list ) {
				if( m.dead ) continue;
				let p = m.pos, top = m.body.getHeadHeight()*m.stature;
				let lo0 = p.x-TapWide, lo1 = p.y-TapWide, lo2 = p.z, hi0 = p.x+TapWide, hi1 = p.y+TapWide, hi2 = p.z+top;
				let t0 = 0, t1 = before;
				for( let i=0 ; i<3 && t0 <= t1 ; ++i ) {
					let oi = i == 0 ? o[0] : i == 1 ? o[1] : o[2], di = d[i];
					let lo = i == 0 ? lo0 : i == 1 ? lo1 : lo2, hi = i == 0 ? hi0 : i == 1 ? hi1 : hi2;
					if( di == 0 ) { if( oi < lo || oi > hi ) t0 = Infinity; continue; }
					let a = (lo-oi)/di, b = (hi-oi)/di;
					if( a > b ) { let s = a; a = b; b = s; }
					if( a > t0 ) t0 = a;
					if( b < t1 ) t1 = b;
				}
				if( t0 <= t1 && ( !best || t0 < best.t ) ) best = { m: m, t: t0 };
			}
			return best;
		}
		// A tap (screen x,y): if its ray passes through the arc of a blow being swept, or of a leap,
		// within reach, the blow is blocked: it stops, and its striker staggers (a leaper is knocked
		// back). Whether it was.
		tap(x,y) {
			let t = performance.now()/1000, [o,d] = this.play.rayAt( x, y );
			let dl = hypot( d[0], d[1], d[2] ), u = [ d[0]/dl, d[1]/dl, d[2]/dl ];
			for( let m of this.list ) {
				let k = m.strike;
				if( k && k.leap && k.phase == 'leap' ) {
					if( hypot( m.pos.x-o[0], m.pos.y-o[1], m.pos.z-o[2] ) > 5 ) continue;
					for( let i=0 ; i<10 ; ++i ) {
						if( rayToSegment( o, u, onArc( k.from, k.to, i/10, LeapHop ), onArc( k.from, k.to, (i+1)/10, LeapHop ) ) > BlockNear ) continue;
						m.strike = { phase: 'knocked', t0: t, leap: true, back: [ m.pos.x, m.pos.y, m.pos.z ], from: k.from };
						this.play.notice( 'Knocked back!' );
						return true;
					}
					continue;
				}
				if( !m.strike || m.strike.phase != 'sweep' ) continue;
				let arm = Arms[ shapeOf( m.kind ) ];
				if( !arm ) throw new Error( 'Monsters: the '+m.kind+' sweeps a blow but its shape "'+shapeOf( m.kind )+'" has no arm in Arms (js/monsters.js)' );
				let sh = shoulderOf( m, arm ), len = arm.length, s = toWorld( m, sh );
				if( hypot( s[0]-o[0], s[1]-o[1], s[2]-o[2] ) > 5 ) continue;
				for( let i=0 ; i<=8 ; ++i ) {
					let a = armAt( i/8 );
					let e = toWorld( m, [ sh[0]+a[0]*len, sh[1]+a[1]*len, sh[2]+a[2]*len ] );
					if( rayToSegment( o, u, s, e ) > BlockNear ) continue;
					let f = min( 1, (t - m.strike.t0) / Sweep );
					m.strike = { phase: 'stagger', t0: t, from: armAt(f) };
					this.play.notice( 'Blocked!' );
					return true;
				}
			}
			return false;
		}

		// ---------- the body: its Want, as inputs ----------

		move(m,dt,t) {
			let b = m.body, want = m.want, nav = m.nav, c = this.carving, g = c.grid;
			b.forward = 0; b.sprint = false; b.pace = sensesOf( m.kind ).speed || 1;
			b.pitch = 0;	// level, but to take hold of a ladder or climb one (climb)
			m.arrived = false;
			let faceYaw = want.faceYaw;
			if( want.face ) faceYaw = atan2( want.face[0]-m.pos.x, want.face[1]-m.pos.y );
			if( want.goal ) {
				// Grid floats from world ones: the carving's grid is the world shifted by its corner.
				let gx = (x) => x + g.x0, gy = (y) => y + g.y0, gz = (z) => z + g.z0;
				let goal = nav.near( gx(want.goal[0]), gy(want.goal[1]), gz(want.goal[2]) );
				let here = nav.near( gx(m.pos.x), gy(m.pos.y), gz(m.pos.z) );
				// Stuck (no headway in a second and a half, up or down a ladder included): plan again.
				if( !m.lastPos || hypot( m.pos.x-m.lastPos.x, m.pos.y-m.lastPos.y, m.pos.z-m.lastPos.z ) > 0.3 ) { m.lastPos = { x: m.pos.x, y: m.pos.y, z: m.pos.z }; m.stuckSince = t; }
				let stuck = t - m.stuckSince > 1.5;
				if( goal != m.pathGoal || !m.path || stuck || t - m.pathAt > Repath ) {
					m.path = nav.path( here, goal, this.inTheWay( m ) ); m.pathGoal = goal; m.step = 0; m.pathAt = t;
					m.noPath = !m.path;	// its goal out of reach now: what chose it chooses again (drawn, shy)
					if( stuck ) m.stuckSince = t;
				}
				m.goalWas = want.goal;
				// Near enough (a striker stands off at its reach, not in one's face); never on a ladder.
				if( !b.climb && want.near !== null && hypot( want.goal[0]-m.pos.x, want.goal[1]-m.pos.y ) < want.near && abs( want.goal[2]-m.pos.z ) < 1.5 ) { m.arrived = true; return this.turn( m, faceYaw, dt ); }
				if( !m.path ) return b.climb ? this.climb( m, false ) : this.turn( m, faceYaw, dt );
				// Past waypoints it is at or beyond, and a climber's holds at or under its feet once
				// off the ladder (stepped off its top).
				let path = m.path;
				while( m.step < path.length ) {
					let [x,y,z] = nav.coords( path[m.step] );
					if( hypot( gx(m.pos.x)-x-0.5, gy(m.pos.y)-y-0.5 ) < Arrive && abs( gz(m.pos.z)-z ) < 1.1 ) m.step += 1;
					else if( nav.hang[ path[m.step] ] && !b.climb && gz(m.pos.z) > z - 0.01 ) m.step += 1;
					else break;
				}
				// On a ladder: up it toward the waypoint it's making for if that's over its feet (or it
				// has none left: off at the top), else down.
				if( b.climb ) {
					if( !path.length ) return this.climb( m, true );
					return this.climb( m, nav.coords( path[ min( m.step, path.length-1 ) ] )[2] > gz(m.pos.z) - 0.01 );
				}
				if( m.step >= path.length ) { m.arrived = true; return this.turn( m, faceYaw, dt ); }
				// The farthest waypoint ahead it can walk straight to.
				let aim = m.step, blocks = this.blocksFor( m );
				for( let k=m.step+1 ; k<min( path.length, m.step+LookAhead ) ; ++k ) {
					if( this.straight( nav, gx(m.pos.x), gy(m.pos.y), gz(m.pos.z), nav.coords( path[k] ), blocks ) ) aim = k; else break;
				}
				// A shut plain door on its way within DoorReach it swings open, as the player does by a
				// tap (js/play.js, Play.swingOpen): the walk, and so its Nav, has the door open (Ken, 3 Dec 2026, h11).
				// Only one with hands (Ken, 3 Dec 2026: "animals can not manipulate doors"): a beast's
				// routes never come to a shut one (Nav.trapped, straight).
				if( handsOf( m.kind ) ) for( let k=m.step ; k<=aim ; ++k ) {
					let [x,y,z] = nav.coords( path[k] ), wx = x-g.x0, wy = y-g.y0, wz = z-g.z0;
					if( hypot( wx+0.5-m.pos.x, wy+0.5-m.pos.y ) > DoorReach ) break;
					for( let dz=0 ; dz<2 ; ++dz ) {
						let b = this.world.getBlock( wx, wy, wz+dz );
						if( b.plain && !b.swung ) this.play.swingOpen( wx, wy, wz+dz );
					}
				}
				m.step = aim;	// those before it are behind it now: never turned back to
				let [x,y,z] = nav.coords( path[aim] );
				let dx = x+0.5-gx(m.pos.x), dy = y+0.5-gy(m.pos.y);
				let yaw = atan2( dx, dy );
				// Up a ladder or vine (a climber's hold over its feet): in its column, it faces the wall
				// and walks into it looking up, and takes hold (js/body.js, update), as the player does.
				let reach = nav.hang[ path[aim] ] && z > gz(m.pos.z) + 0.01 && floor( gx(m.pos.x) ) == x && floor( gy(m.pos.y) ) == y;
				if( reach ) {
					let n = nav.wallOf( path[aim] );
					yaw = atan2( n.x, n.y );
					b.pitch = ClimbLook;
				}
				let off = this.turn( m, yaw, dt );
				b.forward = abs(off) < 0.8 ? 1 : 0.2;
				b.sprint = want.pace == 'run' && !reach;
				if( want.pace == 'creep' ) b.pace *= 0.5;
				return;
			}
			if( b.climb ) return this.climb( m, false );	// nowhere to go: down off the ladder
			if( faceYaw !== null ) this.turn( m, faceYaw, dt );
		}
		// On a ladder or vine (its body holding the wall: js/body.js, updateClimb), m climbs it, up or
		// down, as the player does by look: square to the wall (any turn would carry it along the
		// wall, off the ladder's side, letting go), looking up or down past the body's climbLook,
		// pushing forward. Over the top it steps off onto the floor there; at the foot, onto the floor.
		climb(m,up) {
			let b = m.body, n = b.climb;
			b.yaw = atan2( n.x, n.y );
			b.pitch = up ? ClimbLook : -ClimbLook;
			b.forward = 1;
		}
		// One that closes doors (Senses, closes: Ken, 3 Dec 2026: "ghouls do close doors, as a habit
		// from life") shuts an open plain door behind it once it has passed through: in the doorway
		// (its feet's block one of a swung door's, Play.swungDoors), it notes the side it came from
		// (m.doorway); its body clear of the doorway on the other side, it swings it shut (Play.shut).
		// Someone in the doorway (the player, another monster), it tries again each frame as it goes,
		// until CloseGiveUp blocks off; back out the way it came, it leaves the door be. The doorway is
		// looked up only as its feet change block, and kept meanwhile by its key.
		closeBehind(m) {
			let p = m.pos, play = this.play, d = m.doorway;
			if( !d ) {
				let x = floor( p.x ), y = floor( p.y ), z = floor( p.z+0.01 );
				if( x === m.doorCellX && y === m.doorCellY && z === m.doorCellZ ) return;
				m.doorCellX = x; m.doorCellY = y; m.doorCellZ = z;
				let key = x+','+y+','+z, rec = play.swungDoors[key];
				if( rec ) m.doorway = { key: key, rec: rec, x: x, y: y, z: z, fromX: p.x-x-0.5, fromY: p.y-y-0.5 };
				return;
			}
			if( play.swungDoors[ d.key ] !== d.rec ) { m.doorway = null; return; }	// shut meanwhile, by someone else
			let hw = Radius;
			for( let c of d.rec.cells ) if( p.x+hw > c[0] && p.x-hw < c[0]+1 && p.y+hw > c[1] && p.y-hw < c[1]+1 ) return;	// still in the doorway
			let ox = p.x-d.x-0.5, oy = p.y-d.y-0.5;
			let through = abs(ox) > abs(oy) ? ox*d.fromX < 0 : oy*d.fromY < 0;
			if( !through || hypot( ox, oy ) > CloseGiveUp ) { m.doorway = null; return; }
			if( !play.shut( d.x, d.y, d.z ) ) m.doorway = null;	// shut; else someone's in the doorway: again next frame
		}
		// The bodies in m's way, for its route (Nav.path's avoid): the player, hard to a shy one not
		// fighting, and the other monsters on the ground; and, as avoid.blocks, the traps' blocks it
		// never steps into (blocksFor: the lit flames to one with a mind, the spears out to all).
		inTheWay(m) {
			let g = this.carving.grid, p = this.player.pos, out = [];
			let shy = sensesOf( m.kind ).shy && !m.panic && !m.strike;
			if( this.here ) out.push( [ p.x+g.x0, p.y+g.y0, p.z+g.z0, PassPlayer, shy, PassReach ] );
			for( let o of this.list ) if( o !== m && !o.dead && !flying(o) ) out.push( [ o.pos.x+g.x0, o.pos.y+g.y0, o.pos.z+g.z0, PassMonster, false, PassReach ] );
			out.blocks = this.blocksFor( m );
			return out;
		}
		// The traps (js/traps.js), or a loud error.
		trapsNow() {
			if( !this.traps ) throw new Error( 'Monsters: no traps: new Traps( world, playerBody, monsters, play ) registers itself as monsters.traps (js/traps.js); index.html and tools/box.js make one after the monsters' );
			return this.traps;
		}
		// The traps' blocks m's routes keep out of (Nav.trapped, straight): the lit flames, to one
		// with a mind (Traps.flames); the spears out, to all (Traps.bars); with the grid's corner, to
		// take a place's grid block to the world's. And, to one without hands, the plain doors standing
		// shut (doors: the world, asked by shutDoorAt). Four made once: by mind and by hands.
		blocksFor(m) {
			if( !this.trapBlocks ) {
				let traps = this.trapsNow(), g = this.carving.grid;
				this.trapBlocks = [];
				for( let k=0 ; k<4 ; ++k ) this.trapBlocks.push( { flames: k & 1 ? traps.flames : null, doors: k & 2 ? null : this.world, bars: traps.bars, x0: g.x0, y0: g.y0, z0: g.z0 } );
			}
			return this.trapBlocks[ ( mindOf( m.kind ) ? 1 : 0 ) + ( handsOf( m.kind ) ? 2 : 0 ) ];
		}
		// Whether m, with a mind, is in a lit flame or a step from one (FireNear): then m.fire, what
		// it flees, until it's FireDone off, or the flame is out and m out of its column.
		fireNear(m,t) {
			if( !mindOf( m.kind ) ) return;
			let p = m.pos, f = m.fire;
			if( f ) {
				let d = hypot( p.x-f.at[0], p.y-f.at[1] );
				let inColumn = floor( p.x ) == f.trap.x && floor( p.y ) == f.trap.y;
				if( d >= FireDone || ( !f.trap.flaming && !inColumn ) ) m.fire = null;
				else return;
			}
			// The lit flames in the blocks round it (FireNear is under a block either way), filed by the
			// block over their plates (Traps.flames): within 2 blocks up or down covers the 1.5 asked.
			let near = this.nearFlames || ( this.nearFlames = [] );
			let n = this.trapsNow().flames.near( floor( p.x ), floor( p.y ), floor( p.z+0.01 ), 1, 2, near );
			for( let i=0 ; i<n ; ++i ) {
				let trap = near[i], cx = trap.x+0.5, cy = trap.y+0.5;
				if( max( abs( p.x-cx ), abs( p.y-cy ) ) >= FireNear || abs( p.z-( trap.z+1 ) ) > 1.5 ) continue;
				m.fire = { trap: trap, at: [ cx, cy, trap.z+1 ], spot: null, until: 0 };
				m.flee = null; m.dart = null; m.ring = null; m.haunt = null;	// what it was doing chooses again once it's clear
				return;
			}
		}
		// An incorporeal one (incorporeal, above) moves itself each frame, its body's physics never run:
		// straight at its Want's goal in 3D, at its height. m.ghost keeps its floor (the ground under
		// it), whether that's a fluid's top (over), and what its box met last frame (meets: ghostly).
		drift(m,dt) {
			let b = m.body, want = m.want, w = this.world, p = b.pos;
			let gh = m.ghost || ( m.ghost = { floor: p.z, over: false, meets: 0 } );
			b.forward = 0;
			m.arrived = false;
			// The ground under it: down from its feet's block, if that's open, to the first block one
			// stands on, or a fluid.
			let fx = floor( p.x ), fy = floor( p.y ), fz = floor( p.z+0.01 ), here = w.getBlock( fx, fy, fz );
			if( here.passable && !here.isFluid ) for( let z=fz-1 ; z>=fz-GhostDeep ; --z ) {
				let g = w.getBlock( fx, fy, z );
				if( g.passable && !g.isFluid ) continue;
				gh.floor = z + ( g.half ? 0.5 : 1 );
				gh.over = !!g.isFluid;
				break;
			}
			let faceYaw = want.face ? atan2( want.face[0]-p.x, want.face[1]-p.y ) : want.faceYaw;
			let tx = p.x, ty = p.y, base = gh.floor;
			if( want.goal ) {
				let gx = want.goal[0], gy = want.goal[1], d = hypot( gx-p.x, gy-p.y );
				m.goalWas = want.goal;
				if( d < ( want.near !== null ? want.near : Arrive ) ) m.arrived = true;
				else { tx = gx; ty = gy; }
				if( d < GhostNear ) base = want.goal[2];
			}
			let eye = eyeOf( m.kind ), tz = base + this.player.getEyeHeight( true ) - eye + ( hostileNow(m) ? 1 : 0 );
			// Within a block of that, where its eyes show, here and just ahead (eyeSpot).
			let ld = hypot( tx-p.x, ty-p.y ), look = min( ld, GhostLook ) / ( ld > 1e-6 ? ld : 1 );
			tz = eyeSpot( w, p.x, p.y, p.x + ( tx-p.x )*look, p.y + ( ty-p.y )*look, tz, eye, base );
			let speed = ( want.pace == 'run' ? b.sprintSpeed() : b.walkSpeed() ) * ( sensesOf( m.kind ).speed || 1 ) * ( want.pace == 'creep' ? 0.5 : 1 );
			speed *= gh.meets & Stony ? GhostStone : gh.over ? GhostOverWater : 1;
			// Along the ground and up or down each at its speed, so it comes to its height at once, wherever it goes.
			let dx = tx-p.x, dy = ty-p.y, dz = tz-p.z, d = hypot( dx, dy ), step = min( d, speed*dt );
			if( d > 1e-6 || abs(dz) > 1e-6 ) {
				let x = d > 1e-6 ? p.x + dx/d*step : p.x, y = d > 1e-6 ? p.y + dy/d*step : p.y, z = p.z + max( -speed*dt, min( speed*dt, dz ) );
				// In a fluid (one rose round it): straight up out of it.
				if( gh.meets & Wet ) { x = p.x; y = p.y; z = p.z + speed*dt; }
				else {
					// Never into a fluid: each way on its own, so it slides along one; held off one, it rises.
					let held = false;
					if( ghostly( w, x, p.y, p.z ) & Wet ) { x = p.x; held = true; }
					if( ghostly( w, x, y, p.z ) & Wet ) { y = p.y; held = true; }
					if( held ) z = max( z, p.z + speed*dt );
					if( ghostly( w, x, y, z ) & Wet ) z = p.z;
				}
				p.x = x; p.y = y; p.z = z;
			}
			gh.meets = ghostly( w, p.x, p.y, p.z );
			// It faces the way it goes along the ground, else what it would face.
			this.turn( m, !m.arrived && d > 0.05 ? atan2( dx, dy ) : faceYaw, dt );
		}
		// Turns the body toward yaw at TurnRate; how far off it still is.
		turn(m,yaw,dt) {
			if( yaw === null || yaw === undefined ) return 0;
			let b = m.body, off = yaw - b.yaw;
			off = Math.atan2( sin(off), cos(off) );
			let step = TurnRate*dt;
			b.yaw += abs(off) <= step ? off : Math.sign(off)*step;
			return off;
		}
		// Whether a straight walk from grid point (x,y,z) to place block to stays on nav's places at
		// one level, a body's width clear either side, and out of the traps' blocks blocks keeps it
		// out of (blocksFor: lit flames to a mind, the spears out to all, shut plain doors to one without hands).
		straight(nav,x,y,z,to,blocks) {
			let [tx,ty,tz] = to, bz = floor(z+0.01);
			if( tz != bz ) return false;
			let g = this.carving.grid;
			let ax = tx+0.5, ay = ty+0.5, d = hypot( ax-x, ay-y ), n = Math.ceil( d/0.3 );
			for( let k=1 ; k<=n ; ++k ) {
				let f = k/n, sx = x+(ax-x)*f, sy = y+(ay-y)*f;
				for( let [ox,oy] of [ [0,0], [0.3,0.3], [-0.3,0.3], [0.3,-0.3], [-0.3,-0.3] ] ) {
					let bx = floor(sx+ox), by = floor(sy+oy);
					if( nav.placeAt( bx, by, bz ) < 0 ) return false;
					// The traps' blocks: its body never through one (a lit flame's first block, filed in
					// flames; a speared block, in bars).
					let wx = bx-g.x0, wy = by-g.y0, wz = bz-g.z0;
					if( ( blocks.flames && blocks.flames.has( wx, wy, wz ) ) || blocks.bars.has( wx, wy, wz ) ) return false;
					if( blocks.doors && shutDoorAt( blocks.doors, wx, wy, wz ) ) return false;	// a shut plain door, to one without hands
				}
			}
			return true;
		}
	}

	// ---------- stand-ins: boxes ----------

	let vertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		attribute vec3 aPos;
		attribute vec3 aColor;
		varying vec3 vColor;
		varying float vDist;
		void main() {
			vec4 viewPos = uViewMatrix * vec4( aPos, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vDist = length( viewPos.xyz );
			vColor = aColor;
		}
	`;
	let fragment = `
		precision highp float;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		varying vec3 vColor;
		varying float vDist;
		void main() {
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			gl_FragColor = vec4( mix( vColor, uFogColor, fog ), 1.0 );
		}
	`;
	// Each face's corners (a unit cube, 0..1) and its shade: up, down, then the four sides.
	let Faces = [
		[ [0,0,1],[1,0,1],[1,1,1],[0,1,1], 1.0 ], [ [0,1,0],[1,1,0],[1,0,0],[0,0,0], 0.45 ],
		[ [0,0,0],[1,0,0],[1,0,1],[0,0,1], 0.75 ], [ [1,1,0],[0,1,0],[0,1,1],[1,1,1], 0.75 ],
		[ [0,1,0],[0,0,0],[0,0,1],[0,1,1], 0.6 ], [ [1,0,0],[1,1,0],[1,1,1],[1,0,1], 0.6 ],
	];
	let colorOf = (kind) => {
		if( Looks[kind] ) return Looks[kind];
		let h = 0;
		for( let ch of kind ) h = (h*31 + ch.charCodeAt(0)) >>> 0;
		return [ 0.35 + (h%7)/14, 0.3 + ((h>>3)%7)/14, 0.3 + ((h>>6)%7)/14 ];
	};

	// Its stand-in shapes (shape in Senses; upright if none): boxes [ x, y, z, w, d, h, colour ] in
	// its own frame (x right, y forward, z up from its feet), colour 0 its own, 1 a red eye, 2 its
	// own darker (Dark: folk's eyes, hair and beards), lit as its own is. Small
	// ones draw low, under their crawling body's 0.8 (Ken, 2 Dec 2026, m3: small monsters draw low;
	// shapeOf refuses a small kind drawn taller): beast (rats), low and long, its head in front;
	// blob (sewer ooze, blind), a flat round body; slug, a flat round body, two eyes on stalks;
	// spider, a body over four legs spread flat across; bat, a body and wings held low; snake,
	// long and thin on the floor. Upright: a body, a head, two eyes, and an arm (MonsterDraw).
	// Thin (kobolds; Ken, 2 Dec 2026: "Kobolds tall thin"): a narrow body and head, 1.81 tall, a
	// snout. Squat (goblins; "goblins obviously short"): a broad body and big head, 1.08 tall, ears
	// out to the sides; still tall-sized for pathing (Senses, size), as it stands over 0.8 and
	// can't crawl through a gap a block high. Both strike with an arm (Arms).
	// Folk (Ken, 3 Dec 2026: "elves ... have ears, and 1.95 tall. men ... average 1.5 and dwarves
	// ... 1.2"): two legs, a body, a head, and eyes, hair and beard in colour 2, a darker shade of
	// its own (Dark), not a monster's red. Man, 1.5, plain, dark hair on top. Elf, 1.95, long legs,
	// a narrow body and head, ears jutting out either side up high. Dwarf, 1.2, short thick legs, a
	// body as broad as a goblin's, and a beard from under its eyes down over its chest.
	let Shapes = {
		man: [ [ -0.17, -0.1, 0, 0.14, 0.2, 0.68, 0 ], [ 0.03, -0.1, 0, 0.14, 0.2, 0.68, 0 ], [ -0.22, -0.13, 0.68, 0.44, 0.26, 0.54, 0 ], [ -0.13, -0.13, 1.22, 0.26, 0.26, 0.26, 0 ], [ -0.14, -0.15, 1.42, 0.28, 0.29, 0.08, 2 ], [ -0.09, 0.13, 1.32, 0.05, 0.02, 0.04, 2 ], [ 0.04, 0.13, 1.32, 0.05, 0.02, 0.04, 2 ] ],
		elf: [ [ -0.13, -0.08, 0, 0.11, 0.16, 0.95, 0 ], [ 0.02, -0.08, 0, 0.11, 0.16, 0.95, 0 ], [ -0.17, -0.11, 0.95, 0.34, 0.22, 0.7, 0 ], [ -0.11, -0.12, 1.65, 0.22, 0.24, 0.3, 0 ], [ -0.21, -0.03, 1.76, 0.1, 0.04, 0.17, 0 ], [ 0.11, -0.03, 1.76, 0.1, 0.04, 0.17, 0 ], [ -0.08, 0.12, 1.8, 0.05, 0.02, 0.035, 2 ], [ 0.03, 0.12, 1.8, 0.05, 0.02, 0.035, 2 ] ],
		dwarf: [ [ -0.26, -0.14, 0, 0.22, 0.28, 0.38, 0 ], [ 0.04, -0.14, 0, 0.22, 0.28, 0.38, 0 ], [ -0.32, -0.2, 0.38, 0.64, 0.4, 0.5, 0 ], [ -0.17, -0.17, 0.88, 0.34, 0.32, 0.32, 0 ], [ -0.16, 0.14, 0.6, 0.32, 0.09, 0.42, 2 ], [ -0.11, 0.15, 1.06, 0.06, 0.02, 0.04, 2 ], [ 0.05, 0.15, 1.06, 0.06, 0.02, 0.04, 2 ] ],
		upright: [ [ -0.28, -0.18, 0, 0.56, 0.36, 1.25, 0 ], [ -0.2, -0.2, 1.25, 0.4, 0.4, 0.4, 0 ], [ -0.14, 0.2, 1.45, 0.08, 0.03, 0.08, 1 ], [ 0.06, 0.2, 1.45, 0.08, 0.03, 0.08, 1 ] ],
		thin: [ [ -0.17, -0.13, 0, 0.34, 0.26, 1.45, 0 ], [ -0.14, -0.15, 1.45, 0.28, 0.32, 0.36, 0 ], [ -0.07, 0.17, 1.48, 0.14, 0.14, 0.12, 0 ], [ -0.11, 0.17, 1.66, 0.06, 0.03, 0.06, 1 ], [ 0.05, 0.17, 1.66, 0.06, 0.03, 0.06, 1 ] ],
		squat: [ [ -0.3, -0.2, 0, 0.6, 0.4, 0.72, 0 ], [ -0.22, -0.2, 0.72, 0.44, 0.4, 0.36, 0 ], [ -0.36, -0.04, 0.88, 0.14, 0.06, 0.1, 0 ], [ 0.22, -0.04, 0.88, 0.14, 0.06, 0.1, 0 ], [ -0.15, 0.2, 0.88, 0.09, 0.03, 0.08, 1 ], [ 0.06, 0.2, 0.88, 0.09, 0.03, 0.08, 1 ] ],
		beast: [ [ -0.15, -0.32, 0, 0.3, 0.62, 0.3, 0 ], [ -0.11, 0.28, 0.05, 0.22, 0.24, 0.2, 0 ], [ -0.08, 0.52, 0.17, 0.05, 0.02, 0.05, 1 ], [ 0.03, 0.52, 0.17, 0.05, 0.02, 0.05, 1 ] ],
		blob: [ [ -0.32, -0.22, 0, 0.64, 0.44, 0.14, 0 ], [ -0.22, -0.32, 0, 0.44, 0.64, 0.14, 0 ], [ -0.18, -0.18, 0.14, 0.36, 0.36, 0.1, 0 ] ],
		slug: [ [ -0.2, -0.4, 0, 0.4, 0.75, 0.14, 0 ], [ -0.14, -0.3, 0.14, 0.28, 0.55, 0.08, 0 ], [ -0.1, 0.3, 0.14, 0.04, 0.04, 0.2, 0 ], [ 0.06, 0.3, 0.14, 0.04, 0.04, 0.2, 0 ], [ -0.11, 0.29, 0.34, 0.06, 0.06, 0.06, 1 ], [ 0.05, 0.29, 0.34, 0.06, 0.06, 0.06, 1 ] ],
		spider: [ [ -0.2, -0.35, 0.1, 0.4, 0.42, 0.26, 0 ], [ -0.13, 0.07, 0.1, 0.26, 0.22, 0.17, 0 ], [ -0.08, 0.29, 0.19, 0.05, 0.02, 0.05, 1 ], [ 0.03, 0.29, 0.19, 0.05, 0.02, 0.05, 1 ], [ -0.5, -0.3, 0.04, 1.0, 0.05, 0.05, 0 ], [ -0.55, -0.1, 0.04, 1.1, 0.05, 0.05, 0 ], [ -0.55, 0.06, 0.04, 1.1, 0.05, 0.05, 0 ], [ -0.5, 0.22, 0.04, 1.0, 0.05, 0.05, 0 ] ],
		bat: [ [ -0.1, -0.18, 0.3, 0.2, 0.32, 0.2, 0 ], [ -0.09, 0.14, 0.34, 0.18, 0.15, 0.15, 0 ], [ -0.07, 0.29, 0.43, 0.04, 0.02, 0.04, 1 ], [ 0.03, 0.29, 0.43, 0.04, 0.02, 0.04, 1 ], [ -0.62, -0.16, 0.42, 0.52, 0.26, 0.03, 0 ], [ 0.1, -0.16, 0.42, 0.52, 0.26, 0.03, 0 ] ],
		snake: [ [ -0.07, -0.55, 0, 0.14, 0.85, 0.1, 0 ], [ -0.09, 0.3, 0, 0.18, 0.2, 0.12, 0 ], [ -0.07, 0.5, 0.06, 0.04, 0.02, 0.04, 1 ], [ 0.03, 0.5, 0.06, 0.04, 0.02, 0.04, 1 ] ],
	};
	let Dark = 0.45;			// colour 2's share of its own colour
	let ShapeTop = {};			// each shape's top, blocks over its feet
	for( let name in Shapes ) {
		ShapeTop[name] = max( ...Shapes[name].map( b => b[2]+b[5] ) );
		if( HeadTop[name] === undefined ) HeadTop[name] = ShapeTop[name] + 0.15;
	}
	let MaxBoxes = 9;			// boxes a monster draws at most: its shape's, and an arm
	for( let name in Shapes ) if( Shapes[name].length + ( Arms[name] ? 1 : 0 ) > MaxBoxes ) throw new Error( 'Monsters: the shape '+name+' has more boxes than MaxBoxes (js/monsters.js)' );
	let SmallTop = 0.8;			// a small one's crawling body's height (js/body.js): its shape draws under it
	let shapeOf = (kind) => {
		let shape = sensesOf( kind ).shape || 'upright';	// upright unless it says otherwise: tall kinds stand
		if( !Shapes[shape] ) throw new Error( 'Monsters: the '+kind+'\'s shape "'+shape+'" isn\'t one of Shapes (js/monsters.js)' );
		if( sizeOf( kind ) == 'small' && ShapeTop[shape] > SmallTop ) throw new Error( 'Monsters: the '+kind+' is small but its shape "'+shape+'" draws '+ShapeTop[shape]+' tall, over its crawling body\'s '+SmallTop+': give it a low shape in Senses (js/monsters.js)' );
		return shape;
	};

	// The light monster m is drawn in, into out ([r,g,b]): the flood's where its middle is (its
	// brightest channel, never quite dark), and a town's magic sun's, sun (or null), as on a face
	// turned to it (Ken, 3 Dec 2026, s3; js/sun.js, towardAt), warm white; hostile or warned, 1, unlit,
	// so its red or yellow shows anywhere (Ken, 2 Dec 2026: "i can not see ghouls turn a color because
	// they are so dark colored"). Its boxes' shades (Faces) make one side brighter than another.
	let monsterLight = (m,world,sun,out) => {
		if( hostileNow(m) || m.warned ) { out[0] = out[1] = out[2] = 1; return out; }	// warned: Monsters.warnings
		let p = m.pos, i = world.index( floor(p.x), floor(p.y), floor(p.z+1) );
		let light = lightAt( max( world.levelAtIndex( 0, i ), world.levelAtIndex( 1, i ), world.levelAtIndex( 2, i ) ) ) * 0.85 + 0.15;	// the flood's and the lantern's
		let u = sun ? sun.towardAt( p.x, p.y, p.z + 0.5*ShapeTop[ shapeOf( m.kind ) ] ) : 0;
		out[0] = light + u*SunColor[0]; out[1] = light + u*SunColor[1]; out[2] = light + u*SunColor[2];
		return out;
	};
	let Lit = new Float64Array(3);	// monsterLight's out, for MonsterDraw and Monsters.lightOf

	class MonsterDraw {
		constructor(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( vertex, gl.VERTEX_SHADER ).fetch( fragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uFogColor', 'uFogRange' ] ) this[u] = gl.getUniformLocation( p, u );
			this.aPos = gl.getAttribLocation( p, 'aPos' );
			this.aColor = gl.getAttribLocation( p, 'aColor' );
			this.buffer = gl.createBuffer();
			this.data = new Float32Array( 4096 );
		}
		draw(render,list,world) {
			if( !list.length ) return;
			let gl = this.gl, k = 0, sun = sunOf( render, world );
			let need = list.length * MaxBoxes * 36 * 6;
			if( this.data.length < need ) this.data = new Float32Array( need*2 );
			let d = this.data;
			for( let m of list ) {
				let p = m.pos, yaw = m.body.yaw, s = sin(yaw), c = cos(yaw);
				monsterLight( m, world, sun, Lit );
				let lr = Lit[0], lg = Lit[1], lb = Lit[2];
				// Hostile now (angered, panicked) it draws red; one within its warn, yellow (Ken, 1 Dec 2026),
				// unlit by the world (monsterLight).
				let base = hostileNow(m) ? [ 0.85, 0.12, 0.08 ] : m.warned ? [ 0.95, 0.8, 0.15 ] : colorOf( m.kind ), eye = [ 0.9, 0.1, 0.05 ];	// warned: Monsters.warnings
				// Its shape; crouched lower, readying a leap.
				let shape = shapeOf( m.kind ), boxes = Shapes[shape], crouch = m.strike && m.strike.leap && m.strike.phase == 'ready' ? 0.65 : 1;
				// Its arm: a box from its shoulder along the arm's way now (shapes with one in Arms only;
				// the others have none by design: a leap's strike has no arm).
				let arm = Arms[shape], sh = arm && shoulderOf( m, arm ), ArmLength = arm && arm.length;
				let a = !arm ? Rest : armNow( m, performance.now()/1000 );
				let side = unit3( Math.abs(a[2]) > 0.9 ? [ 1, 0, 0 ] : [ -a[1], a[0], 0 ] ), up = [ a[1]*side[2]-a[2]*side[1], a[2]*side[0]-a[0]*side[2], a[0]*side[1]-a[1]*side[0] ];
				let h = 0.07, corner = (along,i,j) => toWorld( m, [ sh[0] + a[0]*along + (side[0]*i + up[0]*j)*h, sh[1] + a[1]*along + (side[1]*i + up[1]*j)*h, sh[2] + a[2]*along + (side[2]*i + up[2]*j)*h ] );
				if( arm ) for( let [qa,qb,qc,qd] of [ [ [0,-1,-1],[0,1,-1],[0,1,1],[0,-1,1] ], [ [1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1] ], [ [0,-1,-1],[1,-1,-1],[1,-1,1],[0,-1,1] ], [ [0,1,-1],[1,1,-1],[1,1,1],[0,1,1] ], [ [0,-1,-1],[1,-1,-1],[1,1,-1],[0,1,-1] ], [ [0,-1,1],[1,-1,1],[1,1,1],[0,1,1] ] ] ) {
					for( let v of [ qa, qb, qc, qa, qc, qd ] ) {
						let w = corner( v[0]*ArmLength, v[1], v[2] );
						d[k++] = w[0]; d[k++] = w[1]; d[k++] = w[2];
						let col = m.strike && m.strike.phase == 'sweep' ? [ 1, 0.85, 0.6 ] : base;
						d[k++] = col[0]*0.7*lr; d[k++] = col[1]*0.7*lg; d[k++] = col[2]*0.7*lb;
					}
				}
				for( let [bx,by,bz,sx,sy,sz,ci] of boxes ) {
					let col = ci == 1 ? eye : base, dim = ci == 2 ? Dark : 1;
					bz *= crouch*m.stature; sz *= m.stature; if( ci != 1 ) sz *= crouch;	// its own height (stature); crouched, all lower; its eyes keep their size
					for( let [a,b2,c2,e,shade] of Faces ) {
						for( let v of [ a, b2, c2, a, c2, e ] ) {
							let lx = bx + v[0]*sx, ly = by + v[1]*sy, lz = bz + v[2]*sz;
							// Its frame turned by its yaw: forward (+y) is (sin yaw, cos yaw).
							d[k++] = p.x + lx*c + ly*s; d[k++] = p.y - lx*s + ly*c; d[k++] = p.z + lz;
							let f = col === base ? shade*dim : 0;	// its eyes, red, unlit
							d[k++] = f ? col[0]*f*lr : col[0]; d[k++] = f ? col[1]*f*lg : col[1]; d[k++] = f ? col[2]*f*lb : col[2];
						}
					}
				}
			}
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d.subarray(0,k), gl.DYNAMIC_DRAW );
			gl.enableVertexAttribArray( this.aPos );
			gl.enableVertexAttribArray( this.aColor );
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, 24, 0 );
			gl.vertexAttribPointer( this.aColor, 3, gl.FLOAT, false, 24, 12 );
			gl.disable( gl.CULL_FACE );
			gl.drawArrays( gl.TRIANGLES, 0, k/6 );
			gl.enable( gl.CULL_FACE );
			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aColor );
		}
	}

	return {
		Monsters: Monsters,
		Nav: Nav,
		Senses: Senses,		// the kinds (js/box.js names one)
	};
});
