Module.add('entities',function() {

	// Entities, the first slice (design.md, Entities; Ken, 1 Dec 2026):
	//   - each moves in a Body of its own (js/body.js), the player's, driven by the same inputs:
	//     forward, its yaw, sprint; so it walks, steps up, drops and collides as one does (d1);
	//   - where it can go is the walk check's map for its size (Nav, from Carving.walked): places
	//     with room for it and the moves between them it may make (this slice: a walk, a step up, a drop);
	//   - it moves smoothly: A* over the map, waypoints skipped where a straight walk is clear,
	//     steered toward the next at a limited turn rate;
	//   - a mind thinks a few times a second: its intents, highest first (a blow, eating, drawn to
	//     what one carries, then, hostile only, pursue and investigate, then its mode), each fill
	//     the master state's fields still empty, the Want (d2);
	//   - nothing is hostile to the player by default (Ken, 1 Dec 2026); a kind may be drawn to
	//     what it likes, lying about or carried, and keeps its own distance (Senses: likes, keep);
	//   - activities are plugins, each with its own memory (guard, wander);
	//   - it stands where the dressing put the room's entities (Dressing; Carving.markers);
	//   - boxes stand in for the 3D models to come (d3);
	//   - hostile, within reach it strikes (Ken, 1 Dec 2026, d2a): it readies, its arm moving to where the
	//     blow starts, then sweeps it, slowly, across in front of it; a tap in that arc while it
	//     sweeps blocks the blow (Entities.tap): the blow stops and it staggers a moment.
	//   - combat (Ken, 7 Dec 2026; design.md, "Combat"): each has EntityHP; the player's weapon
	//     strikes it (js/combat.js; struck), hopping it back by its kind's share (knockOf), and at
	//     none it dies, its boxes flying apart (die). Its blows come in five forms (attackOf: swing,
	//     chomp, leap, charge, touch), one begun each AttackEvery seconds at most; one that lands
	//     hops the player back a block and shakes the view (hit), harming nothing yet. It moves
	//     at EntitySpeed.scale of its kind's speed (the settings' slider); a fall (Falls) hurts it
	//     (fell). A kind with a perch (a spider's) waits up a wall and leaps from there. Every
	//     blow, build and trait is data: Attacks, KnockShares, Senses.
	//
	//   new Entities( render, world, carving, playerBody, play )	then frame() each frame

	let { Mat, Compass, ck, FluidOf } = CarveParts;
	let { atan2, sin, cos, tan, hypot, floor, abs, min, max, PI } = Math;

	let ThinkEvery = 0.2;		// seconds between a mind's thoughts (staggered)
	let ActiveRange = 48;		// blocks from the player an entity moves in; farther, it waits (a flock's member flies on, slowly: farStep)
	let FarEvery = 1;			// game s between a far flock member's steps (Entities.farStep)
	let FarCheck = 0.4;			// blocks between the checks of its line, as traceAir's
	let FlyPace = 1.5;			// a flier's pace, of its speed (flyStraight, farStep)
	let PerfActive = Perf.section( '#entities' );	// entities that stepped this frame, in the performance log (js/perf.js)
	// Its senses and nature, by kind (Ken, 1 Dec 2026, d1, after Flogue's: js/dataMonsters.js
	// there): sight, blocks it sees in light; dark, blocks it sees in the dark (light under DarkLevel
	// of 15: the undead and beasts see in it, people don't); hear, times the usual reach of hearing;
	// smell, blocks it smells what it likes; blind, none of sight. Its nature (Ken, 1 Dec 2026: "by
	// default nothing is hostile to the player"): hostile, whether it chases and strikes one (none
	// is, yet); likes, the things that draw it (a list of names), lying about, in a crate or carried ("rats are
	// attracted to your food", "a ghoul however is attracted to rotten meat"; skeletons and ghouls don't eat;
	// 9 Dec 2026: "bears are attracted to and eat honey ... just like food for other creatures"); keep,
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
	// organically"; Entities.rise, lay). warnSound, the word it makes in the sound area (js/play.js,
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
	let Rat = { sleep: { awake: 8, asleep: 6 }, warn: 3, warnSound: 'Squeak', sight: 6, dark: 6, hear: 1.5, smell: 14, likes: [ 'food' ], keep: 4, shy: true, attack: 'leap', beast: true, leaves: { name: 'food', count: 1 }, bite: { ill: 'rat bite', chance: 0.3 }, shape: 'beast', size: 'small', mind: true, onFire: 'bolt', douses: 'fire', swims: true };
	// Kobolds tall and thin, goblins short and squat (Ken, 2 Dec 2026; Shapes: thin, squat). Kobolds
	// and the goblin archer sense as the default does; only their shape is theirs. climbs: it goes
	// up ladders and vines (Ken, 3 Dec 2026, c10: "a goblin or kobold should. a rat should not";
	// climbsOf, Nav's hangs, Entities.climb); no other kind does, so none says so.
	// hands: it works a plain door, opening it as it reaches it (Ken, 3 Dec 2026: "animals can not
	// manipulate doors"; handsOf, Entities.move): the folk, goblins and kobolds, and the dead that
	// were people (skeletons, ghouls, ghosts, wraiths, the drowned). Beasts (rats, oozes, frogs,
	// snakes, spiders, bears, bats, slugs) say nothing: to them a shut plain door is a wall (Nav.trapped,
	// Entities.straight). closes: it shuts a plain door behind it, as it passes through (Ken, 3 Dec
	// 2026: "ghouls do close doors, as a habit from life"; Entities.closeBehind): ghouls only; the
	// rest with hands open one and leave it so.
	let Kobold = { sleep: { awake: 16, asleep: 8 }, mind: true, hands: true, size: 'tall', shape: 'thin', sight: 14, dark: 3, hear: 1, smell: 0, climbs: true, hostile: true, onFire: 'roll', douses: 'oil' };
	let Senses = {
		default:			{ sleep: { awake: 16, asleep: 8 }, mind: true, hands: true, size: 'tall', sight: 14, dark: 3, hear: 1, smell: 0, onFire: 'roll', douses: 'oil', swims: true },
		'kobold miner':		Kobold,
		'kobold foreman':	Kobold,
		'goblin archer':	{ sleep: { awake: 16, asleep: 8 }, mind: true, hands: true, size: 'tall', shape: 'squat', sight: 14, dark: 3, hear: 1, smell: 0, climbs: true, hostile: true, onFire: 'rage', douses: 'fire' },
		skeleton:			{ sleep: null, mind: false, hands: true, unstunned: true, size: 'tall', speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 14, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5, onFire: 'heedless', breathes: false, unblinded: true },
		'skeleton warrior':	{ sleep: null, mind: false, hands: true, unstunned: true, size: 'tall', speed: 0.7, hostile: true, warn: 3.5, warnSound: 'Rattle', sight: 14, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5, onFire: 'heedless', breathes: false, unblinded: true },
		'skeleton archer':	{ sleep: null, mind: false, hands: true, unstunned: true, size: 'tall', speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 18, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5, onFire: 'heedless', breathes: false, unblinded: true },
		ghoul:				{ sleep: null, mind: false, hands: true, closes: true, unstunned: true, size: 'tall', sight: 0, dark: 0, blind: true, life: 8, hear: 1, smell: 10, likes: [ 'dead flesh' ], keep: 0, angeredBy: 'bones', warnBones: 1.5, warnSound: 'Groan', patrols: true, onFire: 'heedless', breathes: false, unblinded: true,
								attack: 'grab', attackWith: { holdLeast: 1, breaks: Infinity, fall: true, water: true, bite: { every: 1.5, damage: 0.5, snap: 0.25, reach: 0.3 } } },	// holding, a block off (Ken: "ghoul 1.0 blocks when gripping")
		ghost:				{ sleep: null, mind: false, hands: true, incorporeal: true, unstunned: true, flies: true, size: 'tall', sight: 12, dark: 12, hear: 0.5, smell: 0, onFire: 'heedless', breathes: false, unblinded: true },
		wraith:				{ sleep: null, mind: false, hands: true, incorporeal: true, unstunned: true, flies: true, size: 'tall', sight: 14, dark: 14, hear: 0.5, smell: 0, onFire: 'heedless', breathes: false, unblinded: true },
		'giant rat':		Rat,
		'rat swarm':		Object.assign( {}, Rat, { sight: 5, dark: 5 } ),
		'sewer ooze':		{ sleep: null, saltBane: true, mind: false, size: 'small', shape: 'blob', sight: 0, dark: 0, hear: 1, smell: 6, likes: [ 'food' ], blind: true, keep: 0, speed: 0.35, attack: 'touch', knock: 0, bobbles: true, seeps: true, engulfs: true, climbs: 'any', letsGo: 0.5,
								carries: { chance: 0.5, things: [ { names: [ 'rock' ], count: [ 1, 1 ], weight: 6 }, { names: [ 'gold' ], count: [ 2, 6 ], weight: 3 }, { names: [ 'wrench', 'pickaxe', 'hammer', 'crowbar' ], count: [ 1, 1 ], weight: 1 } ] },
								ceiling: { near: 6, ahead: 2, look: 35, says: 'Squelch' }, belly: true, falls: { from: Infinity, every: 1 }, gloss: 'strong', onFire: 'heedless', breathes: false, unblinded: true },
		cultist:			{ sleep: { awake: 16, asleep: 8 }, mind: true, hands: true, size: 'tall', sight: 14, dark: 0, hear: 1, smell: 0, onFire: 'roll', douses: 'oil', swims: true },
		smuggler:			{ sleep: { awake: 16, asleep: 8 }, mind: true, hands: true, size: 'tall', sight: 14, dark: 0, hear: 1, smell: 0, onFire: 'roll', douses: 'oil', swims: true },
		cutthroat:			{ sleep: { awake: 16, asleep: 8 }, mind: true, hands: true, size: 'tall', sight: 14, dark: 0, hear: 1.2, smell: 0, onFire: 'roll', douses: 'oil', swims: true },
		// Very aggressive (Ken, 14 Dec 2026, n9: "They never give up"): hostile, relentless (once it has seen one it always knows
		// where one is), gliding through water after one (glides), and holding (Attacks.grab). It lurks in deep water (lurks:
		// Ken, 14 Dec 2026, n10: "if they are in a room on dry land, and water of depth 2 or more is nearby, they prefer to be
		// in it, so they can drown the player"). Struck on land, it retreats (Ken, 14 Dec 2026: "on land if the player hits it, it
		// should flee back to the water and basically reset to waiting for the player to enter the water").
		'drowned one':		{ sleep: null, mind: false, hands: true, size: 'tall', sight: 10, dark: 6, hear: 1, smell: 0, onFire: 'heedless', breathes: false, hostile: true, relentless: true, glides: 'water', lurks: 2, retreats: true, attack: 'grab' },
		'giant frog':		{ sleep: { awake: 12, asleep: 6 }, mind: true, size: 'tall', shape: 'frog', sight: 10, dark: 6, hear: 1, smell: 6, likes: [ 'food' ], beast: true, attack: 'leap', onFire: 'bolt', douses: 'fire', swims: true, breathes: false },
		'water snake':		{ sleep: { awake: 10, asleep: 8 }, mind: true, size: 'small', shape: 'snake', segments: 'snake', sight: 6, dark: 6, hear: 1, smell: 10, likes: [ 'food' ], beast: true, attack: 'chomp', onFire: 'bolt', douses: 'fire', swims: true, breathes: false },
		'cave spider':		{ sleep: { awake: 14, asleep: 6 }, mind: true, size: 'small', shape: 'spider', sight: 8, dark: 10, hear: 1.5, smell: 8, likes: [ 'food' ], hostile: true, attack: 'leap', attackWith: { from: 4 }, legs: 8, perch: { up: 4, look: 3, every: 2, climb: 0.5, struckOff: true }, belly: true, onFire: 'bolt', douses: 'fire' },
		goblin:				{ sleep: { awake: 16, asleep: 8 }, mind: true, size: 'tall', shape: 'squat', sight: 14, dark: 8, hear: 1, smell: 0, likes: [ 'food' ], climbs: true, hostile: true, onFire: 'rage', douses: 'fire' },
		'cave bear':		{ sleep: { awake: 6, asleep: 14 }, mind: true, lasts: { stunned: 0.5 }, size: 'tall', shape: 'four', sight: 8, dark: 6, hear: 1, smell: 16, likes: [ 'food', 'honey' ], beast: true, attack: 'charge', legs: 4, leaves: { name: 'food', count: 2 }, onFire: 'rage', douses: 'fire', swims: true },
		'giant bat':		{ sleep: { awake: 10, asleep: 14 }, mind: true, size: 'small', shape: 'bat', flies: true, minAltitude: 1.2, stunnedAnywhere: true, sight: 3, dark: 3, hear: 2.5, smell: 0, beast: true, attack: 'chomp', onFire: 'bolt' },
		// Three for a flooded room (Ken, 14 Dec 2026, n1: "This room I'm in is fantastic ... A room like this needs" something
		// dropping from the ceiling, a flier that swoops, and an underwater foe): the gar, a long fish of segments (segments)
		// under the water only (habitat), charging after a long wait (Attacks.lunge); the cave lamprey, five segments hung from
		// the ceiling like an inverted question mark, dropping on one under it and fastening on one's face (Attacks.latch);
		// the pale bat, pale grey-white, circling three blocks round one (soars) and swooping from before one (Attacks.swoop).
		// Pale bats are a flock (flock, Flocks: Ken, 16 Dec 2026: "the white bats in the room should be a flock. they circle like
		// vultures over the contents of the room. make them big, and circle fairly high. from time to time ONE descends (yellow
		// notice) and sweeps the room. if player is below water they are not noticed. otherwise red notice, and it begins swooping
		// and attacking"): big (the great bat's shape), never asleep, hostile only once it has found one (or one hits it), and
		// one under water it never sees (waterHides), unless it hunts one already and one is no more than 2 blocks under.
		// The night hawk (Ken, 16 Dec 2026: "take the entire bat behavior and give it to new creature called a Night Hawk. brown
		// with two white patches under their wings, and about 1.5 block total wingspan. do this because I will revise bat
		// behavior in a moment"): the pale bat's row as it stands, in its own shape (hawk) and colours (Looks, Markings).
		gar:				{ sleep: { awake: 12, asleep: 6 }, mind: true, size: 'small', shape: 'gar', segments: 'gar', sight: 10, dark: 8, hear: 1, smell: 6, hostile: true, attack: 'lunge', glides: 'water', habitat: 'water', breathes: false, swims: true, onFire: 'heedless', hp: 3 },
		'cave lamprey':		{ sleep: null, mind: false, size: 'small', shape: 'lamprey', segments: 'lamprey', sight: 0, dark: 0, hear: 1, smell: 4, life: 4, blind: true, hostile: true, attack: 'latch', ceiling: { near: 1, ahead: 1.2, look: 180, says: 'Slap', onto: true }, breathes: false, onFire: 'heedless', hp: 2 },
		'pale bat':			{ sleep: null, mind: true, size: 'small', shape: 'great bat', flies: true, soars: { radius: 3, over: 1.6, speed: 3 }, flock: 'vultures', waterHides: 2, stunnedAnywhere: true, floats: true, lasts: { stunned: 3 }, sight: 10, dark: 10, hear: 2, smell: 0, attack: 'swoop', onFire: 'bolt', hp: 3 },
		'night hawk':		{ sleep: null, mind: true, size: 'small', shape: 'hawk', flies: true, soars: { radius: 3, over: 1.6, speed: 3 }, flock: 'vultures', waterHides: 2, stunnedAnywhere: true, floats: true, lasts: { stunned: 3 }, sight: 10, dark: 10, hear: 2, smell: 0, attack: 'swoop', attackWith: { type: 'claw' }, onFire: 'bolt', hp: 3 },
		// The chicken (Ken, 16 Dec 2026, d5: "chickens are more likely than goats"; "yes": they live in the town's pasture,
		// fenced, and the night hawks take them before people): livestock of the settlers (FactionOf), small and quick, a
		// peck if cornered or struck; it sleeps the night through, and runs from a hunter (fears).
		chicken:			{ sleep: { awake: 14, asleep: 10 }, mind: true, size: 'small', shape: 'hen', sight: 6, dark: 2, hear: 1.5, smell: 0, beast: true, attack: 'chomp', onFire: 'bolt', douses: 'fire', speed: 0.8, hp: 1 },
		'giant slug':		{ sleep: null, saltBane: true, mind: false, size: 'small', shape: 'slug', sight: 2, dark: 2, hear: 0.5, smell: 8, likes: [ 'food' ], beast: true, attack: 'chomp', onFire: 'heedless' },
		// Folk (Ken, 3 Dec 2026: "Create three new classes of creature: Man, Elf, Dwarf with obvious
		// characteristics"; Shapes: man, elf, dwarf): people, with minds (they flee fire) and hands
		// (doors), climbing ladders, tall for pathing. Not hostile, as nothing is by default, nor drawn
		// to anything (no likes). Elves see a little in the dark and hear keenly; dwarves see in it as
		// goblins do; men not at all. vary: each one's height differs from its kind's by up to that
		// fraction either way (Entities.add, stature): men only ("1.5 on average").
		man:				{ sleep: { awake: 16, asleep: 8 }, mind: true, hands: true, folk: true, size: 'tall', shape: 'man', vary: 0.05, sight: 14, dark: 0, hear: 1, smell: 0, climbs: true, onFire: 'roll', douses: 'oil', swims: true },
		elf:				{ sleep: { awake: 16, asleep: 8 }, mind: true, hands: true, folk: true, size: 'tall', shape: 'elf', sight: 16, dark: 3, hear: 1.5, smell: 0, climbs: true, onFire: 'roll', douses: 'oil', swims: true },
		dwarf:				{ sleep: { awake: 16, asleep: 8 }, mind: true, hands: true, folk: true, size: 'tall', shape: 'dwarf', sight: 12, dark: 8, hear: 1, smell: 0, climbs: true, onFire: 'roll', douses: 'oil', swims: true },
	};
	// Placeholders for Flogue's creatures (Ken, 20 Dec 2026: "humanoid, quadruped, and a few others could be quite generic
	// with just some color, and transform"; 21 Dec: "pull over the data, but all the monsters prefixed dai are demons. their
	// SHAPE might vary, like a spider"; manuals/creatures.md, "Placeholders from Flogue", says what made each one itself).
	// Each is a stand-in: Flogue's blow type and classes, a shape near its Flogue picture's, none of its own tricks yet.
	// Each row: shape (Shapes), by (ScaledShapes: one number, or wide, long, tall; 1 the shape as it is), color (Looks),
	// attack (Attacks) and type (its blow's damage type: js/itemKinds.js), is (Natures: its classes), and, where not as
	// FlogueDefault, diet (Natures; left out, none for the undead and the made, else carnivore), people (Natures), faction (FactionOf), hostile or beast (Senses), size (Senses), bulk (Bulk), and
	// senses, any more Senses fields. Each makes its rows in those tables (below), so it is written once.
	let FlogueDefault = { diet: undefined, hostile: true, beast: false, size: 'tall', bulk: 'medium', people: undefined, faction: undefined, senses: {} };
	let FlogueKinds = {
		// Upright
		imp:				{ shape: 'winged', by: 0.8, color: [ 0.62, 0.2, 0.14 ], attack: 'swing', type: 'claw', is: [ 'demon' ], faction: 'demons' },
		demon:				{ shape: 'upright', by: 1.2, color: [ 0.45, 0.08, 0.06 ], attack: 'swing', type: 'burn', is: [ 'demon' ], faction: 'demons' },
		'avatar of Balgur':	{ shape: 'upright', by: 2.5, color: [ 0.9, 0.4, 0.12 ], attack: 'swing', type: 'burn', is: [ 'demon' ], faction: 'demons', bulk: 'large' },
		shade:				{ shape: 'thin', by: 1, color: [ 0.18, 0.18, 0.2 ], attack: 'swing', type: 'rot', is: [ 'undead' ], faction: 'dead', senses: { incorporeal: true } },
		shadow:				{ shape: 'thin', by: 1.2, color: [ 0.06, 0.06, 0.08 ], attack: 'swing', type: 'rot', is: [ 'undead' ], faction: 'dead', senses: { incorporeal: true } },
		'goblin mutant':	{ shape: 'squat', by: 1.4, color: [ 0.55, 0.62, 0.22 ], attack: 'swing', type: 'cut', is: [ 'people' ], people: 'goblins', faction: 'raiders' },
		'ogre child':		{ shape: 'upright', by: 1.1, color: [ 0.55, 0.47, 0.38 ], attack: 'swing', type: 'bash', is: [ 'people' ], people: 'ogres' },
		ogre:				{ shape: 'upright', by: 1.7, color: [ 0.55, 0.47, 0.38 ], attack: 'swing', type: 'bash', is: [ 'people' ], people: 'ogres', bulk: 'large' },
		'ogre skeleton':	{ shape: 'thin', by: 1.7, color: [ 0.86, 0.84, 0.76 ], attack: 'swing', type: 'claw', is: [ 'undead', 'skeleton' ], faction: 'dead', bulk: 'large' },
		troll:				{ shape: 'thin', by: 1.6, color: [ 0.36, 0.45, 0.28 ], attack: 'swing', type: 'claw', is: [ 'people' ], people: 'trolls', bulk: 'large' },
		arborian:			{ shape: 'upright', by: 1.5, color: [ 0.4, 0.28, 0.16 ], attack: 'swing', type: 'bash', is: [ 'plant' ], diet: 'none', bulk: 'large' },
		crawler:			{ shape: 'squat', by: [ 1, 1.4, 0.5 ], color: [ 0.62, 0.6, 0.5 ], attack: 'swing', type: 'bite', is: [ 'undead', 'skeleton' ], faction: 'dead', size: 'small' },
		'lunar one':		{ shape: 'thin', by: 1, color: [ 0.6, 0.72, 0.9 ], attack: 'swing', type: 'freeze', is: [ 'lunar' ], faction: 'lunars' },
		'lunar reaper':		{ shape: 'thin', by: 1.1, color: [ 0.42, 0.55, 0.85 ], attack: 'swing', type: 'freeze', is: [ 'lunar' ], faction: 'lunars' },
		'solar centurion':	{ shape: 'winged', by: 1.2, color: [ 0.85, 0.68, 0.25 ], attack: 'swing', type: 'stab', is: [ 'construct' ], faction: 'settlers', hostile: false },
		tinnamaton:			{ shape: 'upright', by: 0.45, color: [ 0.62, 0.64, 0.66 ], attack: 'swing', type: 'bash', is: [ 'construct' ], size: 'small', bulk: 'small' },
		brassamaton:		{ shape: 'upright', by: 1.7, color: [ 0.72, 0.58, 0.26 ], attack: 'swing', type: 'bash', is: [ 'construct' ], bulk: 'large' },
		// Four legs
		dog:				{ shape: 'four', by: 0.5, color: [ 0.72, 0.58, 0.4 ], attack: 'leap', type: 'bite', is: [ 'beast' ], hostile: false, beast: true, size: 'small', bulk: 'small' },
		mastiff:			{ shape: 'four', by: 0.75, color: [ 0.35, 0.24, 0.16 ], attack: 'leap', type: 'bite', is: [ 'beast' ], hostile: false, beast: true },
		sheep:				{ shape: 'four', by: 0.55, color: [ 0.9, 0.87, 0.78 ], attack: 'charge', type: 'bash', is: [ 'beast', 'livestock' ], diet: 'herbivore', hostile: false, beast: true, size: 'small' },
		'spiny frog':		{ shape: 'frog', by: 1, color: [ 0.45, 0.25, 0.55 ], attack: 'leap', type: 'stab', is: [ 'amphibian', 'beast' ], hostile: false, beast: true },
		// Many legs
		'soldier ant':		{ shape: 'spider', by: 0.8, color: [ 0.12, 0.1, 0.1 ], attack: 'leap', type: 'bite', is: [ 'vermin' ], size: 'small', bulk: 'small' },
		'ghost scorpion':	{ shape: 'spider', by: 1.3, color: [ 0.82, 0.82, 0.8 ], attack: 'leap', type: 'stab', is: [ 'vermin' ], size: 'small' },
		'deep spider':		{ shape: 'spider', by: 1.8, color: [ 0.14, 0.16, 0.3 ], attack: 'leap', type: 'stab', is: [ 'vermin' ], size: 'small' },
		'deep centipede':	{ shape: 'spider', by: [ 0.8, 3, 0.8 ], color: [ 0.6, 0.3, 0.15 ], attack: 'leap', type: 'stab', is: [ 'vermin' ], size: 'small' },
		ambligryp:			{ shape: 'spider', by: [ 1.5, 1, 1 ], color: [ 0.45, 0.32, 0.2 ], attack: 'leap', type: 'bash', is: [ 'vermin' ], size: 'small' },
		'red fiddler':		{ shape: 'spider', by: [ 1.4, 1, 1 ], color: [ 0.75, 0.2, 0.3 ], attack: 'leap', type: 'burn', is: [ 'vermin' ], size: 'small' },
		'blue fiddler':		{ shape: 'spider', by: [ 1.4, 1, 1 ], color: [ 0.2, 0.45, 0.8 ], attack: 'leap', type: 'freeze', is: [ 'vermin' ], size: 'small' },
		'green fiddler':	{ shape: 'spider', by: [ 1.4, 1, 1 ], color: [ 0.35, 0.7, 0.25 ], attack: 'leap', type: 'corrode', is: [ 'vermin' ], size: 'small' },
		'red scarab':		{ shape: 'spider', by: 0.6, color: [ 0.8, 0.25, 0.35 ], attack: 'leap', type: 'burn', is: [ 'vermin' ], size: 'small', bulk: 'small' },
		'blue scarab':		{ shape: 'spider', by: 0.6, color: [ 0.2, 0.5, 0.7 ], attack: 'leap', type: 'shock', is: [ 'vermin' ], size: 'small', bulk: 'small' },
		ethermite:			{ shape: 'spider', by: 0.8, color: [ 0.6, 0.3, 0.6 ], attack: 'leap', type: 'bite', is: [ 'vermin' ], size: 'small', bulk: 'small' },
		// No legs
		viper:				{ shape: 'snake', by: 1, color: [ 0.55, 0.62, 0.25 ], attack: 'chomp', type: 'bite', is: [ 'reptile', 'beast' ], hostile: false, beast: true, size: 'small', bulk: 'small', senses: { segments: 'snake' } },
		'giant snail':		{ shape: 'slug', by: 1.6, color: [ 0.5, 0.36, 0.22 ], attack: 'chomp', type: 'rot', is: [ 'slime' ], diet: 'herbivore', hostile: false, beast: true, size: 'small' },
		'lunar moth':		{ shape: 'bat', by: 1, color: [ 0.6, 0.8, 0.95 ], attack: 'chomp', type: 'freeze', is: [ 'lunar', 'beast' ], faction: 'lunars', size: 'small', bulk: 'small' },
		'red ooze':			{ shape: 'blob', by: 1.5, color: [ 0.75, 0.1, 0.08 ], attack: 'touch', type: 'corrode', is: [ 'slime', 'ooze' ], size: 'small' },
		// The demons, every dai one (Ken), each shaped as its Flogue picture is
		daihundt:			{ shape: 'four', by: 0.7, color: [ 0.5, 0.1, 0.08 ], attack: 'leap', type: 'bite', is: [ 'demon' ], faction: 'demons' },
		daispine:			{ shape: 'face', by: 1.2, color: [ 0.6, 0.52, 0.45 ], attack: 'chomp', type: 'stab', is: [ 'demon' ], faction: 'demons' },	// a horned skull, spines out
		daibelade:			{ shape: 'winged', by: 1.4, color: [ 0.25, 0.06, 0.05 ], attack: 'swing', type: 'cut', is: [ 'demon' ], faction: 'demons' },
		daifahng:			{ shape: 'slug', by: [ 1.2, 1.8, 2.5 ], color: [ 0.78, 0.36, 0.3 ], attack: 'chomp', type: 'bite', is: [ 'demon' ], faction: 'demons' },	// a fanged grub
		daicolasp:			{ shape: 'spider', by: 1.3, color: [ 0.75, 0.72, 0.72 ], attack: 'leap', type: 'claw', is: [ 'demon' ], faction: 'demons', size: 'small' },	// all claws
		daimaul:			{ shape: 'squat', by: 1.5, color: [ 0.4, 0.36, 0.32 ], attack: 'swing', type: 'bash', is: [ 'demon' ], faction: 'demons', bulk: 'large' },
		daiskorsh:			{ shape: 'upright', by: 1, color: [ 0.55, 0.25, 0.1 ], attack: 'swing', type: 'burn', is: [ 'demon' ], faction: 'demons' },	// alight
		daileesh:			{ shape: 'slug', by: [ 1.2, 1.5, 3 ], color: [ 0.6, 0.1, 0.12 ], attack: 'chomp', type: 'bite', is: [ 'demon' ], faction: 'demons' },	// a leech, its mouth up
		dailectra:			{ shape: 'thin', by: 1, color: [ 0.35, 0.55, 1 ], attack: 'swing', type: 'shock', is: [ 'demon' ], faction: 'demons' },	// a ghost of lightning
		daiacrid:			{ shape: 'four', by: 0.9, color: [ 0.78, 0.72, 0.2 ], attack: 'leap', type: 'corrode', is: [ 'demon' ], faction: 'demons' },
		daitox:				{ shape: 'blob', by: 1.3, color: [ 0.72, 0.55, 0.4 ], attack: 'touch', type: 'stab', is: [ 'demon' ], faction: 'demons', size: 'small' },	// a spotted star, puffing
		daikay:				{ shape: 'face', by: 1, color: [ 0.7, 0.62, 0.5 ], attack: 'chomp', type: 'rot', is: [ 'demon' ], faction: 'demons' },	// a skull with bat wings
		daitraum:			{ shape: 'squat', by: 1.9, color: [ 0.3, 0.27, 0.24 ], attack: 'swing', type: 'bash', is: [ 'demon' ], faction: 'demons', bulk: 'large' },
		daishulk:			{ shape: 'squat', by: 1.4, color: [ 0.45, 0.42, 0.2 ], attack: 'swing', type: 'bite', is: [ 'demon' ], faction: 'demons' },	// a ram-horned hulk
		daibozle:			{ shape: 'face', by: 1, color: [ 0.75, 0.72, 0.66 ], attack: 'chomp', type: 'bite', is: [ 'demon' ], faction: 'demons' },	// a pentacle of eyes
		daisteria:			{ shape: 'face', by: 1.1, color: [ 0.85, 0.72, 0.62 ], attack: 'chomp', type: 'bite', is: [ 'demon' ], faction: 'demons' },	// a face
		daiffury:			{ shape: 'face', by: 1.1, color: [ 0.88, 0.88, 0.9 ], attack: 'chomp', type: 'bite', is: [ 'demon' ], faction: 'demons' },	// a jester's mask
		daiphant:			{ shape: 'thin', by: 1.3, color: [ 0.55, 0.42, 0.55 ], attack: 'swing', type: 'bite', is: [ 'demon' ], faction: 'demons' },	// hunched, shaggy
		dailess:			{ shape: 'spider', by: 1.5, color: [ 0.4, 0.6, 0.3 ], attack: 'leap', type: 'bite', is: [ 'demon' ], faction: 'demons', size: 'small' },	// an eye on tentacles
		dairain:			{ shape: 'snake', by: 1, color: [ 0.45, 0.2, 0.45 ], attack: 'chomp', type: 'bite', is: [ 'demon' ], faction: 'demons', size: 'small', senses: { segments: 'snake' } },	// a wraith of a serpent
	};
	for( let k in FlogueKinds ) {
		if( Senses[k] ) throw new Error( 'Entities: FlogueKinds.'+k+' is a kind already (Senses): one row or the other' );
		let r = FlogueKinds[k] = Object.assign( {}, FlogueDefault, FlogueKinds[k] );
		for( let f of [ 'shape', 'by', 'color', 'attack', 'type', 'is' ] ) if( r[f] === undefined ) throw new Error( 'Entities: FlogueKinds.'+k+' has no '+f );
		damageType( r.type, 'FlogueKinds.'+k );
		// Its shape: its own, scaled (ScaledShapes, below), or the one named, as it is.
		r.drawn = r.by === 1 ? r.shape : k;
		Senses[k] = Object.assign( { sleep: null, mind: !r.is.includes( 'vermin' ), hands: r.attack == 'swing', size: r.size, shape: r.drawn, sight: 12, dark: 8, hear: 1, smell: 0,
			attack: r.attack, attackWith: { type: r.type }, onFire: 'heedless', legs: { four: 4, spider: 8 }[r.shape] }, r.hostile ? { hostile: true } : {}, r.beast ? { beast: true } : {}, r.senses );
		if( Senses[k].legs === undefined ) delete Senses[k].legs;
	}
	// Combat's (Ken, 7 Dec 2026; design.md, "Combat"): hostile, it chases and strikes one on sight
	// (Ken, d1: goblins, kobolds, spiders, skeleton warriors); beast, a natural animal, which acts
	// as a rat does (Ken: "as a rule natural animals act like the rat in terms of aggression"): calm,
	// it panics cornered or hurt, and only then strikes; one struck by an ally (Factions: a townsperson by the player) takes
	// no harm and never fights back (Ken, d2); any other, angered by a blow (struck). attack, its blow's form
	// (Attacks; Ken: "use your discretion to assign it per monster"), attackWith, its own numbers
	// for it (a spider's leap from 4: "jump at a range of 4 horizontal blocks"); perch, it waits up
	// a wall (PerchFields); belly, its underside to what it's on, a wall too (basisOf); legs, flies,
	// size: its build, which says its share of a knock back (KnockShares), or knock, its own;
	// hp, falls: its own, if not every entity's (EntityHP, Falls; the ooze's none: it drops from
	// ceilings); leaves, what it becomes, dead (a rat a food, a four-legged beast two: "all the
	// other entities drop nothing"). ceiling (Ken, 7 Dec 2026, the ooze's): it starts on the ceiling
	// over where it's put, never moving, till it drops (hangStep): near, blocks over one's feet at
	// most from which it drops the moment one is under it; higher, it drops once one looks toward
	// where it would land (within look degrees), at least ahead blocks off, so one sees it fall; says,
	// its sound as it drops. Harmed in any way, it drops. gloss, a sheen on it as on the fluids'
	// tops (js/dataBlocks.js gloss: strong, the oils'; subtle, water's; EntityDraw).
	// bobbles: a blow its kind is immune to (ClassDefences; Ken, 7 Dec 2026: "no weapon hurts ooze, nor hands. it's response is to bobble its top a
	// bit, and it is never knocked back"): no harm, but its top
	// bobbles (EntityDraw, Bobble; Entities.shrug). unstunned: a blow to its head never
	// stuns it (the incorporeal: no skull to ring); a shape with no head (Heads) never is either.
	// seeps (Ken, 7 Dec 2026: "oozes go right through any closed portcullis ... things that do not
	// actually fully fill their space as a block are basically walkable by ooze"): its body meets no
	// block that doesn't fill its cell (js/dataBlocks.js, seepable; js/body.js), and a shut portcullis
	// or other such door is no wall to its routes (Nav.trapped, straight: seepsOf).
	// engulfs (Ken, 8 Dec 2026: "rocks thrown at oozes stick in the ooze like a spear sticks in flesh"):
	// anything thrown that meets it sticks in it (js/play.js, hurtFlight). climbs 'any' (Ken: "ooze can
	// climb anything"): its routes go up any wall, not ladders and vines alone (Nav: holds on every wall
	// face; its body holds any solid block, js/body.js perks.climbAny). stunnedAnywhere (Ken: "a rock hit
	// anywhere on the bat stuns it, not just the head. this is a flag on the bat"): a blow anywhere on it
	// is one on its head (Conditions, head). The ghoul's and the skeletons' unstunned (Ken: "ghouls and
	// skeletons cant be stunned"). A perch's struckOff (Ken: "a rock hit anywhere on a climbing spider
	// makes it fall"): perched, any blow knocks it off its wall (struck). letsGo: the chance a blow it
	// shrugs off makes it let go all the same, of its ceiling or a wall it climbs (Ken, d9: "50% chance";
	// "oozes also drop from the wall half the time when hit"). lasts: its share of a condition's time
	// (Conditions), by name (Ken, 8 Dec 2026: "bear stun lasts half as long"); genuinely optional, a kind
	// without one is under each its full time. saltBane (Ken, 8 Dec 2026, the slug's and the ooze's): salt
	// burns it (Conditions, salted: only). carries (Ken, 8 Dec 2026: "half of them have a rock, gold,
	// or rarely tool already visibly stuck in them (on their top half, not bottom)"): the chance one is
	// made with something stuck in it, and what, each a weight of the draw, its names (one at random) and
	// its count's least and most; stuck in its top half (Entities.carry; js/play.js, stickIn), it drops
	// where it dies, as all stuck in it does.
	let sensesOf = (kind) => Senses[kind] || Senses.default;
	// Factions (Ken, 16 Dec 2026, d2: "settlers (player, townsfolk, followers, livestock), wild (beasts, bats, hawks), dead
	// (undead), raiders (goblins, kobolds, wildcatters); Community adds the rest"; like Flogue's teams, its src/entity.js
	// isMyEnemy): each kind's (Senses, faction; FactionOf below), or one's own where what it is there says otherwise
	// (m.faction: a mine's wildcatters, men who are raiders). foes, the factions it fights on sight. One's allies are its
	// own faction: an ally's blow harms not and angers not (the player's tap on a townsperson: Ken, d2, 7 Dec 2026).
	// Who attacks on sight is still each kind's hostile too (Senses), till the moods (P2) take its place; outlaws (the
	// cultists, smugglers and cutthroats, angered only by a blow) keep to themselves till then.
	// kin: whether its members are all one another's allies (allies); the wild aren't, a bear no slug's friend, only those of
	// its own kind its allies.
	// Each faction's one, what a member is called (Ken, 17 Dec 2026, f1: a faction "has to be something the player can perceive":
	// a tap names it, Play.tapName: "goblin, raider"), and its sign, the colour of the band it wears on its left arm (boxesOf),
	// or null where how it looks already says it (beasts are plainly wild; the dead plainly dead). One with no arms wears
	// none: a hen in a pen is plainly the settlers' livestock.
	let Factions = {
		settlers:	{ foes: [ 'raiders' ], kin: true, one: 'settler', sign: { color: [ 0.25, 0.45, 0.85 ] } },
		wild:		{ foes: [], kin: false, one: 'wild', sign: null },
		dead:		{ foes: [], kin: true, one: 'undead', sign: null },
		raiders:	{ foes: [ 'settlers' ], kin: true, one: 'raider', sign: { color: [ 0.85, 0.2, 0.1 ] } },
		outlaws:	{ foes: [], kin: true, one: 'outlaw', sign: { color: [ 0.08, 0.07, 0.07 ] } },
		demons:		{ foes: [], kin: true, one: 'demon', sign: null },	// Balgur's (FlogueKinds): their look says it
		lunars:		{ foes: [], kin: true, one: 'lunar', sign: null },	// the moon's children (FlogueKinds), Flogue's own team
	};
	for( let f in Factions ) { let r = Factions[f]; if( typeof r.kin != 'boolean' || typeof r.one != 'string' || r.sign === undefined || ( r.sign && r.sign.color.length != 3 ) ) throw new Error( 'Entities: Factions.'+f+' needs kin (true or false), one (a member\'s name) and sign ({ color: [r,g,b] }, or null)' ); }
	for( let f in Factions ) for( let o of Factions[f].foes ) if( !Factions[o] ) throw new Error( 'Entities: Factions.'+f+' fights '+o+', no faction' );
	let FactionOf = {
		man: 'settlers', elf: 'settlers', dwarf: 'settlers', chicken: 'settlers',	// livestock (d2)
		'kobold miner': 'raiders', 'kobold foreman': 'raiders', goblin: 'raiders', 'goblin archer': 'raiders',
		skeleton: 'dead', 'skeleton warrior': 'dead', 'skeleton archer': 'dead', ghoul: 'dead', ghost: 'dead', wraith: 'dead', 'drowned one': 'dead',
		cultist: 'outlaws', smuggler: 'outlaws', cutthroat: 'outlaws',
	};
	for( let k in FlogueKinds ) if( FlogueKinds[k].faction !== undefined ) FactionOf[k] = FlogueKinds[k].faction;
	// Its faction's name: its own (m.faction), else its kind's; every other kind, a creature of the deep, wild.
	let factionOf = (m) => m.faction || FactionOf[m.kind] || 'wild';
	for( let k in FactionOf ) { if( !Senses[k] ) throw new Error( 'Entities: FactionOf names '+k+', no kind (Senses)' ); if( !Factions[ FactionOf[k] ] ) throw new Error( 'Entities: FactionOf.'+k+' is '+FactionOf[k]+', no faction (Factions)' ); }
	// Whether a and b (fighters: an entity, or Entities.you) are allies, or a fights b on sight.
	let allies = (a,b) => { let f = factionOf( a ); return f == factionOf( b ) && ( Factions[f].kin || a.kind === b.kind ); };
	let foesOf = (a,b) => Factions[ factionOf( a ) ].foes.includes( factionOf( b ) );
	// What each kind is, and what it eats (Ken, 17 Dec 2026, f2: "carnivores need to be able to prey on herbivores"; 16 Dec:
	// "classes of prey ... humanoids, animals, and the like"): is, its classes; diet; preys, the classes or diets it hunts,
	// most wanted first, and hunger, game hours from one meal till it hunts again. Hunting is not hating: a bear has no feud
	// with a slug (Factions); hungry, it hunts what it perceives that it preys on (chooseFoe), brings it down (nobody dies:
	// Disables), and feeds there (disable). A kind that preys on none says preys: []. Every kind of Senses has a row.
	// sated: what it does once it has fed: 'retire', home (a flock's member to its roost: flockStep) till its next time out
	// (Ken, 16 Dec 2026: the night hawk "feeds for a normal duration and then retires for the night"); left out, it goes on
	// (genuinely optional: most go on).
	// people: for a kind that is one of the world's peoples (is 'people'), which (community's canonCore.js lineages, as
	// js/community.js, Peoples, has them); a kind with one has a mind community rolls from that people's canon (its ages,
	// kin, marriage, names and speech), a kind without one none (Ken, 18 Dec 2026, a1-a3: one source for each fact; the
	// outlaws are humans; no mind yet for the undead or beasts).
	let Natures = {
		default:			{ is: [ 'beast' ], diet: 'omnivore', preys: [] },
		'kobold miner':		{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'kobolds' },
		'kobold foreman':	{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'kobolds' },
		'goblin archer':	{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'goblins' },
		goblin:				{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'goblins' },
		cultist:			{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'humans' },
		smuggler:			{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'humans' },
		cutthroat:			{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'humans' },
		man:				{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'humans' },
		elf:				{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'elves' },
		dwarf:				{ is: [ 'people' ], diet: 'omnivore', preys: [], people: 'dwarves' },
		skeleton:			{ is: [ 'undead', 'skeleton' ], diet: 'none', preys: [] },
		'skeleton warrior':	{ is: [ 'undead', 'skeleton' ], diet: 'none', preys: [] },
		'skeleton archer':	{ is: [ 'undead', 'skeleton' ], diet: 'none', preys: [] },
		ghoul:				{ is: [ 'undead' ], diet: 'carrion', preys: [] },
		ghost:				{ is: [ 'undead' ], diet: 'none', preys: [] },
		wraith:				{ is: [ 'undead' ], diet: 'none', preys: [] },
		'drowned one':		{ is: [ 'undead' ], diet: 'none', preys: [] },
		'giant rat':		{ is: [ 'vermin', 'beast' ], diet: 'omnivore', preys: [] },
		'rat swarm':		{ is: [ 'vermin', 'beast' ], diet: 'omnivore', preys: [] },
		'sewer ooze':		{ is: [ 'slime', 'ooze' ], diet: 'carrion', preys: [] },
		'giant slug':		{ is: [ 'slime' ], diet: 'herbivore', preys: [], might: 0.5 },
		chicken:			{ is: [ 'fowl', 'livestock' ], diet: 'herbivore', preys: [], might: 0.3 },
		'giant frog':		{ is: [ 'amphibian', 'beast' ], diet: 'carnivore', preys: [] },	// insects, none of which are entities
		'water snake':		{ is: [ 'reptile', 'beast' ], diet: 'carnivore', preys: [ 'vermin', 'amphibian' ], hunger: 10 },
		'cave spider':		{ is: [ 'vermin' ], diet: 'carnivore', preys: [ 'vermin' ], hunger: 10 },
		'cave bear':		{ is: [ 'beast' ], diet: 'omnivore', preys: [ 'herbivore', 'vermin', 'amphibian' ], hunger: 8, might: 3 },
		'giant bat':		{ is: [ 'beast', 'flier' ], diet: 'carnivore', preys: [ 'vermin' ], hunger: 10 },
		'pale bat':			{ is: [ 'beast', 'flier' ], diet: 'carnivore', preys: [] },
		'night hawk':		{ is: [ 'bird', 'flier' ], diet: 'carnivore', preys: [ 'fowl', 'people' ], hunger: 18, sated: 'retire' },	// chickens before people (Ken, d5); fed, it retires for the night
		gar:				{ is: [ 'fish' ], diet: 'carnivore', preys: [ 'amphibian' ], hunger: 10, might: 2 },
		'cave lamprey':		{ is: [ 'fish' ], diet: 'blood', preys: [] },
	};
	// might: times its blow's damage on an entity (hit), its heft among beasts: a bear's paw is no rat's bite. The player
	// takes one damage a blow whoever deals it (Ken, 8 Dec 2026). Genuinely optional: 1, as most are.
	for( let k in FlogueKinds ) { let r = FlogueKinds[k]; Natures[k] = Object.assign( { is: r.is, diet: r.diet !== undefined ? r.diet : r.is.includes( 'construct' ) || r.is.includes( 'undead' ) ? 'none' : 'carnivore', preys: [] }, r.people !== undefined ? { people: r.people } : {} ); }
	let mightOf = (m) => { let k = natureOf( m ).might; return k === undefined ? 1 : k; };
	let YouNature = { is: [ 'people' ], diet: 'omnivore', preys: [] };	// the player's, as prey
	for( let k in Senses ) if( !Natures[k] ) throw new Error( 'Entities: the '+k+' has no Natures row (js/entities.js): what it is, and eats' );
	for( let k in Natures ) {
		let r = Natures[k];
		if( !Senses[k] ) throw new Error( 'Entities: Natures names '+k+', no kind (Senses)' );
		if( !Array.isArray( r.is ) || !r.is.length || typeof r.diet != 'string' || !Array.isArray( r.preys ) ) throw new Error( 'Entities: Natures.'+k+' needs is (classes), diet and preys' );
		if( r.preys.length && !( r.hunger > 0 ) ) throw new Error( 'Entities: Natures.'+k+' preys but has no hunger (game hours between meals)' );
		if( r.sated !== undefined && r.sated != 'retire' ) throw new Error( 'Entities: Natures.'+k+'.sated is '+r.sated+'; only retire is known' );
		if( ( r.people !== undefined ) != r.is.includes( 'people' ) ) throw new Error( 'Entities: Natures.'+k+( r.people === undefined ? ' is people but names no people (people)' : ' names a people but isn\'t people (is)' ) );
		if( r.people !== undefined && !Community.Peoples[ r.people ] ) throw new Error( 'Entities: Natures.'+k+'.people is '+r.people+', none of community\'s peoples (js/community.js, Peoples)' );
	}
	let natureOf = (f) => f.you ? YouNature : Natures[f.kind] || Natures.default;
	// How big each kind is, for what it leaves when it dies (Ken, 18 Dec 2026, k1; js/play.js, Memorials): small, medium
	// (a person's size) or large. Every kind of Natures; and the bosses that stand in on the default rows (js/dress.js,
	// DressThemes' boss), which only ever die as bosses.
	let Bulk = {
		small:	[ 'kobold miner', 'kobold foreman', 'giant rat', 'rat swarm', 'sewer ooze', 'giant slug', 'chicken', 'giant frog', 'water snake', 'cave spider', 'giant bat', 'pale bat', 'night hawk', 'gar', 'cave lamprey' ],
		medium:	[ 'goblin archer', 'goblin', 'cultist', 'smuggler', 'cutthroat', 'man', 'elf', 'dwarf', 'skeleton', 'skeleton warrior', 'skeleton archer', 'ghoul', 'ghost', 'wraith', 'drowned one' ],
		large:	[ 'cave bear', 'barrow lord', 'rat king', 'the thing beneath' ],	// the troll, a boss, is a kind now (FlogueKinds)
	};
	for( let k in FlogueKinds ) { let b = Bulk[ FlogueKinds[k].bulk ]; if( !b ) throw new Error( 'Entities: FlogueKinds.'+k+'.bulk is '+FlogueKinds[k].bulk+', not small, medium or large' ); b.push( k ); }
	let BulkOf = {};
	for( let b in Bulk ) for( let k of Bulk[b] ) { if( BulkOf[k] ) throw new Error( 'Entities: Bulk has '+k+' twice ('+BulkOf[k]+', '+b+')' ); BulkOf[k] = b; }
	for( let k in Natures ) if( k != 'default' && !BulkOf[k] ) throw new Error( 'Entities: the '+k+' (Natures) has no size in Bulk: small, medium or large' );
	// Who is important (Ken, 18 Dec 2026, c2: "townspeople, quest figures and bosses"): dying, they leave a memorial where
	// they fell, as well as bursting (js/play.js, memorialFor). Each a field an entity has when it is one.
	let Important = {
		person:	'a person of a town (m.person: js/town.js)',
		name:	'one of the cast, named (js/cast.js: quest figures)',
		boss:	'a dungeon\'s boss, on its climax\'s dais (js/dress.js)',
	};
	let importantOf = (m) => Object.keys( Important ).some( f => !!m[f] );
	// What each is to each damage type (Ken, 20 Dec 2026; manuals/creatures.md, "Damage types"; the types, js/itemKinds.js): by its
	// classes (Natures, is), a kind's own over them, type by type. What none names simply harms. Two classes at odds: vulnerable
	// first, then immune, then resistant, as Flogue asks (assessVIR).
	// The steles teach the classes' (js/tactics.js, teachDefences), so a class's list is written nowhere else.
	let ClassDefences = {
		undead:		{ immune: [], resistant: [ 'cut', 'stab' ], vulnerable: [ 'burn' ] },	// Flogue's
		skeleton:	{ immune: [ 'cut', 'stab' ], resistant: [], vulnerable: [] },			// Flogue's (Ken, 20 Dec 2026: "as flogue"); fire, as the undead they are
		ooze:		{ immune: [ 'cut', 'chop', 'stab', 'bash', 'bite', 'claw' ], resistant: [ 'burn' ], vulnerable: [] },	// Ken: no weapon hurts one, nor hands; it resists fire
		// Flogue's (FlogueKinds), of the types vox has (js/itemKinds.js): poison, smite, light, silver and the minds' are to come.
		demon:		{ immune: [ 'burn' ], resistant: [ 'stab', 'rot' ], vulnerable: [ 'freeze' ] },
		construct:	{ immune: [ 'rot' ], resistant: [ 'cut', 'chop', 'stab', 'bash', 'bite', 'claw' ], vulnerable: [ 'shock', 'freeze', 'corrode' ] },
		plant:		{ immune: [ 'stab', 'bash', 'corrode' ], resistant: [ 'cut' ], vulnerable: [ 'chop', 'burn' ] },
		lunar:		{ immune: [ 'freeze' ], resistant: [], vulnerable: [ 'burn' ] },
	};
	let KindDefences = {};	// a kind's own, where it differs from its classes' (none yet)
	// Each outcome: what it makes of the harm (times), and the dots a hit shows round where it landed (js/combat.js, dots:
	// colour, half a side in blocks), or null.
	let Outcomes = {
		vulnerable:	{ times: 2, dots: { color: [ 1, 1, 1 ], size: 0.032 } },
		immune:		{ times: 0, dots: { color: [ 1, 0.08, 0.04 ], size: 0.022 } },
		resistant:	{ times: 0.5, dots: { color: [ 1, 0.88, 0.1 ], size: 0.022 } },
		plain:		{ times: 1, dots: null },
	};
	let DriedDots = { color: [ 0.2, 0.5, 1 ], size: 0.022 };	// a hit a wetness took (Conditions, wetness spares): blue (Ken: "blue for water")
	for( let cls in ClassDefences ) if( !Object.keys( Natures ).some( k => Natures[k].is.includes( cls ) ) ) throw new Error( 'Entities: ClassDefences.'+cls+' is no class of any kind (Natures, is)' );
	for( let kind in KindDefences ) if( !Natures[kind] ) throw new Error( 'Entities: KindDefences has '+kind+', no kind of Natures' );
	for( let [where,table] of [ [ 'ClassDefences', ClassDefences ], [ 'KindDefences', KindDefences ] ] ) for( let who in table ) {
		let seen = {};
		for( let o in table[who] ) if( o == 'plain' || !Outcomes[o] ) throw new Error( 'Entities: '+where+'.'+who+' has '+o+', not immune, resistant or vulnerable' );
		for( let o of [ 'vulnerable', 'immune', 'resistant' ] ) {
			if( !Array.isArray( table[who][o] ) ) throw new Error( 'Entities: '+where+'.'+who+' has no list '+o+' ([] for none)' );
			for( let type of table[who][o] ) {
				damageType( type, 'Entities: '+where+'.'+who+'.'+o );
				if( seen[type] ) throw new Error( 'Entities: '+where+'.'+who+' is both '+seen[type]+' and '+o+' to '+type );
				seen[type] = o;
			}
		}
	}
	teachDefences( ClassDefences );
	// The one check: what a blow of that type is to that kind, a name of Outcomes.
	let defenceOf = (kind,type) => {
		damageType( type, 'Entities.defenceOf: a blow on the '+kind );
		for( let rows of [ KindDefences[kind] ? [ KindDefences[kind] ] : [], natureOf( { kind: kind } ).is.filter( c => ClassDefences[c] ).map( c => ClassDefences[c] ) ] )
			for( let o of [ 'vulnerable', 'immune', 'resistant' ] ) if( rows.some( r => r[o].includes( type ) ) ) return o;
		return 'plain';
	};
	// How wanted f is as m's prey: its rank in m's preys, 0 most wanted; -1, not its prey (never its own kind).
	let preyRank = (m,f) => {
		if( f.kind === m.kind ) return -1;
		let ps = natureOf( m ).preys, n = natureOf( f );
		for( let i = 0; i < ps.length; ++i ) if( ps[i] == n.diet || n.is.includes( ps[i] ) ) return i;
		return -1;
	};
	let hungryNow = (m) => clock.time >= m.hungryAt;
	// Grudges (Ken, 16 Dec 2026: "who you hate, will attack, and so on needs a tad more nuance"): one harmed by another not its
	// ally remembers it GrudgeHours game hours, and fights it on sight (against), whatever their factions.
	let GrudgeHours = 24;
	let grudgeOf = (m,f) => { for( let g of m.grudges ) if( g.of === f && clock.time < g.until ) return true; return false; };
	// Why m fights f, if it does: not an ally, and f's faction its faction's foe (Factions), or a grudge, or f its prey and it
	// hungry, or m hostile by nature and f a settler (the player's faction).
	let against = (m,f) => {
		if( allies( m, f ) ) return false;
		return foesOf( m, f ) || ( !f.you && grudgeOf( m, f ) ) || ( hungryNow( m ) && preyRank( m, f ) >= 0 ) || ( !!sensesOf( m.kind ).hostile && factionOf( f ) == 'settlers' );
	};
	// Each kind's sleep (Ken, 13 Dec 2026, p4: "undead don't sleep, while the bear probably sleeps a lot ... oozes or slugs
	// ... simply don't"; d2: underground "things just sleep when they wish"): { awake, asleep } game hours, its own cycle
	// (Entities.sleepyNow), or null for one that never sleeps.
	for( let kind in Senses ) { let sl = Senses[kind].sleep; if( sl !== null && !( sl && sl.awake > 0 && sl.asleep > 0 ) ) throw new Error( 'Entities: Senses[\''+kind+'\'].sleep is '+JSON.stringify( sl )+', not { awake, asleep } game hours, or null for one that never sleeps' ); }
	for( let kind in Senses ) { let l = Senses[kind].likes; if( l !== undefined && !( Array.isArray( l ) && l.length && l.every( n => typeof n == 'string' ) ) ) throw new Error( 'Entities: Senses[\''+kind+'\'].likes is a list of the things\' names that draw it, not '+JSON.stringify( l ) ); }
	// Fire and water (Ken, 8 Dec 2026: "brainless entities who are on fire just do what they're going to
	// do, but Smart ones will run to nearby water and get in it, then crouch to crawl if they can";
	// "really smart entities, once they have been covered in oil, jump into water to wash it off them
	// before anything bad happens" (in it to the chest, at once: js/body.js, coatedBy); "goblins will not wash"; 9 Dec:
	// "go build it all"). Each kind says, in Senses:
	//   onFire, what it does burning with no water in reach (OnFire): heedless, it carries on; bolt, it
	//     runs about in blind panic; rage, it comes straight for one; roll, it drops and rolls.
	//   douses: 'fire', burning, it makes for water in reach (WaterReach) and gets under; 'oil', that, and
	//     soaked in oil it goes to wash it off before anything lights it; genuinely
	//     optional, none (the mindless, the bat).
	//   swims: it swims (floats, and swims up and out); else in water it sinks and walks the bottom, out
	//     only where a step takes it (js/body.js, sinks). Genuinely optional: false.
	//   breathes: false, it never runs out of air under water (the dead, the ooze, the frog and the snake,
	//     at home in it). Genuinely optional: true.
	//   unblinded: salt in its eyes does nothing (Ken, 9 Dec 2026: "skeletons cannot be blinded because they
	//     have nothing but eye sockets. they detect you by noticing your life force"; the ghoul and the
	//     ooze are blind already; the ghost and the wraith, salt goes through). Genuinely optional: false.
	// Each behaviour (Ken, 8 Dec 2026: "if it isn't smart enough to head to water, I'm not sure it's going
	// to have the presence of mind to resume its goals"): doing, its words; pace, times its run; scorches,
	// it burns one it touches (js/fire.js, scorch); condition, what it's under the while (Conditions);
	// burns, the share of its burning's harm still to come it takes (rolling, half); angers, the fire
	// once out it fights one (a beast panicked, any other angered: angerOf); dash, seconds each mad
	// dash lasts, at least and at most, and blocks it runs (bolt).
	let OnFire = {
		heedless: { doing: null, pace: 1, scorches: false, condition: null, burns: 1, angers: false, dash: null },
		bolt: { doing: 'Running about, alight', pace: 1, scorches: true, condition: null, burns: 1, angers: false, dash: { seconds: [ 0.7, 1.2 ], blocks: 3 } },
		rage: { doing: 'Coming for you, alight', pace: 1.3, scorches: true, condition: null, burns: 1, angers: true, dash: null },
		// Ken, 9 Dec 2026: "I think rolling out fire takes 6 seconds".
		roll: { doing: 'Rolling', pace: 1, scorches: false, condition: 'rolling', burns: 0.5, angers: true, dash: null },
	};
	let Douses = { fire: true, oil: true };
	for( let kind in Senses ) {
		let sn = Senses[kind];
		if( !OnFire[ sn.onFire ] ) throw new Error( 'Entities: the '+kind+'\'s onFire (Senses) is '+sn.onFire+', not one of OnFire: '+Object.keys( OnFire ).join(', ') );
		if( sn.douses !== undefined && !Douses[ sn.douses ] ) throw new Error( 'Entities: the '+kind+'\'s douses (Senses) is \'fire\', \'oil\' or left out, not '+sn.douses );
		for( let f of [ 'swims', 'breathes', 'unblinded' ] ) if( sn[f] !== undefined && sn[f] !== true && sn[f] !== false ) throw new Error( 'Entities: the '+kind+'\'s '+f+' (Senses) is true, false or left out, not '+sn[f] );
	}
	let onFireOf = (kind) => OnFire[ sensesOf( kind ).onFire ];
	let dousesOf = (kind) => sensesOf( kind ).douses || null;	// genuinely optional: none
	let swimsOf = (kind) => sensesOf( kind ).swims === true;	// genuinely optional: false
	let breathesOf = (kind) => sensesOf( kind ).breathes !== false;	// genuinely optional: true
	let WaterReach = 8;		// blocks of walking at most to water, for one that douses (Ken: "nearby water"), or lurks
	// lurks (Senses): blocks deep, at least, the water it keeps to while it hunts no one: on dry land with such water within
	// WaterReach, it makes for it (toWater, why 'lurk'), and in it, it hangs still, waiting (glide). Genuinely optional: none.
	let LurkLook = 3;		// seconds between looks for deep water to lurk in, with none in reach
	// retreats (Senses): struck by one while it's out of the water, it lets go, forgets one, makes for deep water (lurks) and
	// waits there, sensing nothing of one till one is in the water (Entities.retreat, sense). Genuinely optional: false.
	for( let kind in Senses ) if( Senses[kind].retreats && !Senses[kind].lurks ) throw new Error( 'Entities: the '+kind+' retreats (Senses) to deep water, but has no lurks: how deep' );
	let UnderGiveUp = 6;	// seconds in the water trying to get under before it gives up and gets out
	let ToWaterFor = 12;	// seconds making for water before it gives up (its way blocked meanwhile)
	let WashLook = 3;		// seconds between looks for water to wash in, oiled, with none in reach
	let OutLook = 3;		// seconds between looks for the nearest way out of the water, getting out
	let OutNear = 3;		// blocks round it it looks for a way out of the water
	let DiveLook = -1.3, SurfaceLook = 0.6;	// radians a swimmer looks, diving under, and swimming up and out
	let AirFor = 15;		// s of breath (js/play.js, AirFor: one's own, Ken: "about Minecraft's")
	let AirBack = 3;		// s of breath back each second with its head out
	let Winded = 5;			// s of breath a blow under water leaves it (Ken, 8 Dec 2026: "loses that breath down to about 5 seconds. if they already had less, then they lose one second")
	let DrownEvery = 1, DrownHarm = 1;	// with no breath left, its harm each so many seconds
	// Seconds it pauses now, between its kind's least and most (Pauses); 0 for one that never does.
	let pauseOf = (kind) => {
		let p = Pauses[ Senses[kind] ? kind : 'default' ];
		return p === null ? 0 : p[0] + Random.Play.randomFloat*( p[1]-p[0] );
	};
	let mindOf = (kind) => {
		let mind = sensesOf( kind ).mind;
		if( mind !== true && mind !== false ) throw new Error( 'Entities: the '+kind+' has no mind (true or false) in Senses (js/entities.js)' );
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
	// Its size (Ken, 2 Dec 2026, w11: "depends on the entity. rats are Small, so only one block is
	// fine for them. skeletons and ghouls are two tall"): small, a block of room, its body crawling
	// (js/body.js); tall, two. Each kind says which: where it can go is its size's Nav.
	let sizeOf = (kind) => {
		let size = sensesOf( kind ).size;
		if( size != 'small' && size != 'tall' ) throw new Error( 'Entities: the '+kind+' has no size (small or tall) in Senses (js/entities.js)' );
		return size;
	};
	// Its eye, blocks over its feet, by size (Ken, 2 Dec 2026, m2: small entities see from their own
	// height): small, 0.7, under its crawling body's 0.8; tall, 1.5. Its sight and line of sight
	// to one and to food start there (Entities.sense, foodFor).
	let EyeHeight = { small: 0.7, tall: 1.5 };
	let eyeOf = (kind) => EyeHeight[ sizeOf( kind ) ];
	// Whether it climbs ladders and vines (Senses, climbs: true), or any wall ('any': the ooze's); genuinely
	// optional, false unless it says so.
	let climbsOf = (kind) => {
		let c = sensesOf( kind ).climbs;
		if( c !== undefined && c !== true && c !== 'any' ) throw new Error( 'Entities: the '+kind+'\'s climbs (Senses) is true, \'any\' or left out, not '+c );
		return c === undefined ? false : c;
	};
	// Whether it works plain doors, and shuts them behind it (Senses, hands, closes): genuinely
	// optional, false unless it says so, since a beast has no hands to say anything about.
	let handsOf = (kind) => sensesOf( kind ).hands === true;
	let closesOf = (kind) => sensesOf( kind ).closes === true;
	// incorporeal: it flies, through much (Ken, 3 Dec 2026: ghosts and wraiths "pass through closed
	// doors. incorporeal will not mean unlimited. primarily wood objects are ignored. stone moves them
	// 1/2 speed. water is forbidden to them, and coasting over water reduces movement 25%. they can fly
	// freely through air, but prefer when peaceful to be at your eye height. when angry they prefer to
	// be up one block"). No Nav route and no body physics (Entities.drift): each frame it steers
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
	// without hands (Nav.trapped, Entities.straight).
	let shutDoorAt = (w,x,y,z,seeps) => { let b = w.getBlock( x, y, z ); return b.plain && !b.swung && !( seeps && b.seepable ); };
	// Whether world block x,y,z is a portcullis jammed shut (Ken, 7 Dec 2026: "entities capable of
	// manipulating doors can not move a jammed portcullis"; js/play.js, jam): a wall to every one.
	let jammedAt = (w,x,y,z,seeps) => { let b = w.getBlock( x, y, z ); return b.jammed && !( seeps && b.seepable ); };
	let CloseGiveUp = 3;		// blocks past a door it went through one that closes it stops trying, someone staying in the doorway
	// Ladders and vines by the carving's material (js/carve.js, LADDER_*, VINE_*): the compass step
	// into the wall each is on, the climbIn of the block of its name (js/dataBlocks.js), which the
	// body climbs by (js/body.js, rungAt); null for every other material. A climber's Nav climbs them.
	let RungIn = CarveParts.MatName.map( name => {
		if( !/^(LADDER|VINE)_/.test( name ) ) return null;
		let b = BlockType[name];
		if( !b || !b.climbIn ) throw new Error( 'Entities: the carving\'s '+name+' has no block of that name with a climbIn (js/dataBlocks.js), for climbers to climb by' );
		return b.climbIn;
	} );
	if( !RungIn.some( r => r ) ) throw new Error( 'Entities: no LADDER_* or VINE_* in the carving\'s materials (js/carve.js, Mat): climbers have nothing to climb' );
	let ClimbLook = 0.6;	// radians a climber looks up or down on a ladder, past the body's climbLook (js/body.js), so forward climbs that way
	let keepOf = (sn) => sn.keep === undefined ? KeepUsual : sn.keep;
	// Hostile now: by nature (its kind), angered (bones disturbed), panicked (a rat), or against its foe (against: its
	// faction's foe, a mine's wildcatters, men who are raiders as wildcatters, not as men: js/organizeMine.js, Dwellers,
	// m.faction; a grudge; its prey, hungry).
	let hostileNow = (m) => !!( sensesOf( m.kind ).hostile || m.angry || m.panic || ( m.foe && against( m, m.foe ) ) );
	// Its mood shows as marks round its head, never its colour (Ken, 14 Dec 2026: "keep the bat white. instead of red,
	// put three sort of anime marks around the head of a creature that is agro. just small ones, but bright red. and
	// instead of the yellowing the entire creature, use only two anime marks and yellow"): by mood, how many strokes,
	// their colour (unlit, so they show in the dark), and the fan they spread over, degrees either side of straight up
	// as one sees it. Each stroke runs from MarkIn to MarkOut blocks from a point MarkOver over its head's top, MarkThick
	// thick (EntityDraw).
	// These are its Alarm Marks (Ken, 16 Dec 2026: "maybe the bats marks show horizontally in front of its head, if the player
	// is below. could be generalized across many creature types perhaps. let's call these Alarm Marks"): one whose eye is
	// AlarmBelow blocks or more under its head's top, looking up at it AlarmSteep degrees or more (less, laid flat they'd
	// be seen edge on), sees them laid flat, fanned forward from its face (MarkFace), the fan either side of straight ahead,
	// facing down to one.
	let AlarmMarks = { hostile: { n: 3, color: [ 1, 0.08, 0.04 ], fan: 50 }, warned: { n: 2, color: [ 1, 0.88, 0.1 ], fan: 32 } };
	let MarkIn = 0.07, MarkOut = 0.17, MarkThick = 0.028, MarkOver = 0.05, AlarmBelow = 1, AlarmSteep = 35;
	let alarmMarkOf = (m) => hostileNow(m) ? AlarmMarks.hostile : m.warned ? AlarmMarks.warned : null;
	// Its colour as drawn now (EntityDraw), its bits too (struck, die): its kind's, times a condition's tint
	// (Conditions, look: in oil, darker), in its own array (m.tinted, made once).
	let LookNames = null;	// the conditions with a look, found at the first look (Conditions is made below)
	let lookOf = (m) => {
		if( !LookNames ) LookNames = Object.keys( Conditions ).filter( name => Conditions[name].look );
		let now = gameTime();
		for( let i=0 ; i<LookNames.length ; ++i ) { let until = m.conditions[ LookNames[i] ]; if( until !== undefined && now < until ) return Conditions[ LookNames[i] ].look; }
		return null;
	};
	let shownColorOf = (m) => {
		let c = colorOf( m.kind ), look = lookOf( m );
		if( !look ) return c;
		let out = m.tinted || ( m.tinted = [ 0, 0, 0 ] );
		for( let i=0 ; i<3 ; ++i ) out[i] = c[i]*look.tint;
		return out;
	};
	// Its blow's form (Senses, attack): one with an arm swings it unless it says otherwise (townsfolk too: Ken, 16 Dec 2026,
	// "being a Town's person is an aspect of an entity ... the core of monsters and townspeople be unified").
	let attackOf = (kind) => {
		let sn = sensesOf( kind );
		if( sn.attack ) {
			if( !Attacks[sn.attack] ) throw new Error( 'Entities: the '+kind+'\'s attack "'+sn.attack+'" isn\'t one of Attacks (js/entities.js)' );
			return sn.attack;
		}
		if( Arms[ sn.shape || 'upright' ] ) return 'swing';
		throw new Error( 'Entities: the '+kind+' has no attack in Senses and no arm to swing (js/entities.js)' );
	};
	// Its share of a knock back (Ken: "oozes ... never get knocked back ... small and flying creatures
	// getting knocked back twice as far. spiders ... half as far ... four-legged beasts ... 75%"): its
	// kind's knock, else a small one's 2, else 1 (genuinely optional: most kinds take the usual).
	// KnockShares: the first rule whose every field (but share) its Senses match gives its share;
	// its own knock instead, if it has one (the ooze's 0); none matching, 1, the usual.
	let KnockShares = [ { legs: 8, share: 0.5 }, { size: 'small', share: 2 }, { flies: true, share: 2 }, { legs: 4, share: 0.75 } ];
	let knockOf = (kind) => {
		let sn = sensesOf( kind );
		if( sn.knock !== undefined ) return sn.knock;
		for( let rule of KnockShares ) if( Object.keys( rule ).every( f => f == 'share' || sn[f] === rule[f] ) ) return rule.share;
		return 1;	// genuinely optional: most kinds take the usual
	};
	// Its blow, the form's data (Attacks) with its kind's own numbers over it (attackWith), made once
	// a kind.
	let Blows = {};
	let blowOf = (kind) => {
		if( Blows[kind] ) return Blows[kind];
		let form = attackOf( kind ), sn = sensesOf( kind );
		if( !form ) throw new Error( 'Entities: the '+kind+' has no blow (Senses, attack; attackOf)' );
		for( let f in sn.attackWith || {} ) if( Attacks[form][f] === undefined ) throw new Error( 'Entities: the '+kind+'\'s attackWith '+f+' isn\'t a field of Attacks.'+form+' (js/entities.js)' );
		let blow = Object.assign( { form: form }, Attacks[form], sn.attackWith );
		if( blow.near === undefined && ( blow.from === undefined || blow.short === undefined ) ) throw new Error( 'Entities: Attacks.'+form+' has neither near nor from and short (js/entities.js)' );
		return Blows[kind] = blow;
	};
	// How near it comes to strike, blocks along the ground: its blow's near, or short of its from;
	// folk, as near as a swing's.
	let nearOf = (kind) => {
		if( !attackOf( kind ) ) return Attacks.swing.near;
		let b = blowOf( kind );
		return b.near !== undefined ? b.near : b.from - b.short;
	};
	// Its perch (Senses, perch: PerchFields), or a loud error.
	let perchOf = (kind) => {
		let p = sensesOf( kind ).perch;
		if( !p ) throw new Error( 'Entities: the '+kind+' perches with no perch in Senses (js/entities.js)' );
		for( let f of PerchFields ) if( p[f] === undefined ) throw new Error( 'Entities: the '+kind+'\'s perch has no '+f+' (Senses, js/entities.js)' );
		return p;
	};
	let hpOf = (kind) => { let hp = sensesOf( kind ).hp; return hp === undefined ? EntityHP : hp; };	// genuinely optional: all have EntityHP (Ken)
	let fallHurt = (kind,drop) => {
		let f = sensesOf( kind ).falls || Falls, d = floor( drop + 0.05 );	// genuinely optional: all fall alike (Ken)
		return d < f.from ? 0 : 1 + floor( (d - f.from)/f.every );
	};
	let SightCone = 65*PI/180, DarkLevel = 3;	// it sees one within its cone; dark is light under DarkLevel (of 15)
	let Sneak = 0.6;			// of its sight one crouching or crawling is seen within
	let LightSeen = 6;			// blocks farther one carrying a light is seen, lit (Flogue: half a light's reach)
	let Lights = { torch: true };	// things that give light in the hand
	let HearSprint = 10, HearWalk = 4;	// blocks it hears one sprinting, walking (not crouched), times its hear
	let MuffledHear = 1, MuffledMoving = 0.2;	// in pitch or water (muffles): blocks it hears one, and m/s one must move to be heard (sense)
	let DrawnWander = [ 2, 4 ];	// seconds one keeping off (a rat) stays at a spot round one before another
	let EatTime = 120;			// seconds it eats what it likes, busy, hardly heeding anything (Ken: "occupied for a while, and probably vulnerable"; "it takes most creatures two full minutes to eat their food type"); a kind's eatFor, if any
	let HeadTop = { upright: 1.7 };	// blocks over its feet what it eats shows, spinning (Ken: "said food appears above their head"); a low shape's, 0.15 over its top (Shapes)
	// Rats' leaps (Ken, 1 Dec 2026): it panics within PanicCornered of one if it can't get away,
	// or, hurt, within PanicHurt; panicked, it runs about near one (Dart seconds, hurt; DartNear
	// blocks from one), readies, and leaps at one's chest; a tap in the leap's arc knocks it back;
	// beyond QuietBeyond it goes quiet.
	let PanicCornered = 1.5, PanicHurt = 3, QuietBeyond = 4;
	let Dart = [ 2, 5 ], DartNear = [ 1.5, 3 ];
	let Chest = 0.75;			// of one's eye height, where a leap aims
	let HitNear = 0.8;			// blocks from where it aimed one must still be to be hit
	let RiseNear = 4, RiseChance = 0.1;	// a bone pile one comes within RiseNear of rises as a skeleton, that chance, once (Ken, 1 Dec 2026)
	let PatrolReach = 30;		// blocks from its home to the bone pile whose hall it patrols, at most; farther, it wanders
	let PatrolBlocks = 9;		// hall blocks either side of the one nearest the bone pile its patrol spans
	let AngerReach = 6;			// blocks from the bones disturbed one must get for an angered one to calm (Ken)
	let LieOn = 0.55;			// blocks over a fixture's floor one lying on it lies (a cot's, a bed's mattress: lyingNow)
	let WokeFor = 1;			// game hours one woken stays awake before its cycle may put it to sleep again (sleepyNow)
	let Radius = 0.3;			// a body's half width (js/body.js, Physics.halfWidth): entities are solid (Ken, d2)
	let RememberSeen = 10, RememberHeard = 8;	// seconds it goes on looking
	let TurnRate = 5;			// radians a second it turns
	let Arrive = 0.35;			// blocks from a waypoint that count as there
	let LookAhead = 6;			// waypoints ahead it may cut straight to
	let DoorReach = 1.2;		// blocks from a shut plain door's middle, across, at which one swings it open (move)
	// Passing others (Ken, 2 Dec 2026: "entities need to be able to slip past player and each other in
	// actual movement code, but their pathfind strongly resists and disincentivizes it"): a route's
	// step within PassReach of the player costs PassPlayer more, of another entity PassEntity more;
	// one that's shy (a rat) and not fighting may not step nearer the player within its reach at all,
	// only away. Routes are planned again every Repath s, as everyone moves.
	let PassReach = 1.5, PassPlayer = 12, PassEntity = 4, Repath = 0.5;
	let FireBurden = 20;		// blocks longer a route counts a step whose body would be in a fire's block (Nav.burns; js/fire.js)
	let ReachLimit = 400;		// places looked through for the farthest one gets to (spotRound)
	let GiveWay = 0.8;			// of a push between an entity and the player, the entity's share (Ken, d1: "80/20")
	let StrikeReach = 1.9;		// blocks from the player (middle to middle, along the ground) it strikes from
	// Combat (Ken, 7 Dec 2026; design.md, "Combat").
	let EntityHP = 3;			// every entity's (Ken: "all monsters have 3 HP"); a kind may have its own (Senses, hp)
	let AttackEvery = 4;		// seconds from a blow begun to the next it may begin (Ken: "no more than once every 4 seconds")
	// The settings' Entity speed (js/settings.js): every entity's speed, times its kind's (Ken: "all
	// entities move 0.3 as fast as they do currently, and a settings scalar lets that vary from 0.01
	// to 1.00"). Its walk and run only: the blows' timings are their own (Ken, d8).
	let EntitySpeed = { scale: 0.3 };
	let HitCalm = 16;			// blocks one must get from an entity one struck, for it to calm
	let PlayerKnock = 1, KnockRise = 0.45;	// a blow that lands hops one this far back, this high (Ken: "about a square"; "a hop and not ... merely sliding")
	let JumpBump = 2;			// blocks a jump into an entity shoves it (Ken: "pushed back a couple blocks")
	let CarriedSize = 0.3;		// m across, a thing an entity is made with stuck in it (carry)
	let HopTime = 0.35;			// seconds an incorporeal one's knock back takes (it has no body to hop: hopStep)
	// Timed conditions on an entity (Ken, 7 Dec 2026: "being stunned is one of our timed conditions"),
	// every way an entity is stopped for a while (Ken, 8 Dec 2026: stuns "should be unified"): by name,
	// seconds it lasts (null: its cause says, as a blocked blow's stagger: Attacks), whether it stops it
	// acting (no thought, no step, no blow: frame), and its notice (null: its cause says one, "Blocked!");
	// head, only a kind with a head takes it (Heads); spares, the Senses flag of kinds it never takes (a
	// ghost: unstunned). A kind's lasts (Senses) shortens or lengthens each for it (the bear's stun,
	// half). only, the Senses flag of the only kinds it takes (salt: the slug's and the ooze's saltBane).
	// hurts, harm over its time: { every seconds, damage each }, no knock (hurtStep); fizz, the colour of
	// the little cubes that rise off it meanwhile, as acid smokes (js/combat.js, fizz). m.conditions: name
	// → when it ends (afflict); m.hurting: name → { next, left } its hurts to come.
	// drips: the colour of the droplets that fall from its top meanwhile (Ken: "like valheim does it": soakStep), or null.
	// wetness: what it is soaked in, one at a time, the newest liquid in place of the last (Ken, 20 Dec 2026): { burns, seconds it burns once lit (oil),
	// or null; spares, the damage type one blow of which it takes whole, gone with it, or null (Ken: "a creature with the wet
	// from water condition, attacked with fire, becomes dry and takes no damage") }; null, no wetness. One in a fluid to the chest (its
	// coats: js/dataBlocks.js; js/body.js, coatedBy), a flask broken on it (js/play.js, Hurled splash) or a vent's spray gives it.
	let WetFor = 60;			// s one stays damp with water once out of it, at room temperature (Ken); nothing else sets a temperature yet
	let Conditions = {
		stunned: { for: 2, stops: true, says: 'is stunned', head: true, spares: 'unstunned', only: null, hurts: null, fizz: null, look: null, aflame: false, drips: null, wetness: null },	// Ken: "stuns eligible monsters for two seconds, when ch basically means they don't act"
		staggered: { for: null, stops: true, says: null, head: false, spares: null, only: null, hurts: null, fizz: null, look: null, aflame: false, drips: null, wetness: null },		// its blow blocked (tap), or bounced off a shield (leapStep): its form's stagger and recover
		// Salt on a slug or an ooze (Ken, 8 Dec 2026: "when holding salt in use mode, and you tap a slug or
		// an ooze, the salt does three points of damage. so it doesn't do any knockback, but for those
		// creatures it does cause little blocks to rise up kind of like smoking acid ... half a point every
		// half second for 3 seconds"; js/play.js, salt).
		salted: { for: 3, stops: false, says: null, head: false, spares: null, only: 'saltBane', hurts: { every: 0.5, damage: 0.5, type: 'corrode' }, fizz: [ 0.94, 0.95, 0.86 ], look: null, aflame: false, drips: null, wetness: null },
		// What's on one (Ken, 20 Dec 2026: "burning is a status condition. damp, oiled, and pitched are as well"), the player's
		// statuses too (js/play.js, ConditionStatuses): damp with water, WetFor (Ken: 60 s at room temperature); oiled with
		// naphtha, pitched with pitch; burning.
		damp: { for: WetFor, stops: false, says: null, head: false, spares: null, only: null, hurts: null, fizz: null, look: null, aflame: false, drips: [ 0.45, 0.68, 0.95 ], wetness: { burns: null, spares: 'burn' } },
		// Oil on it (Ken, 8 Dec 2026: "if I throw oil on the entity, oil of either type, and then that entity
		// touches a flame, it gets lit"; 20 Dec 2026: "a different wet condition than water, and lasts thrice as long"):
		// darker and shining (look), till it catches (ignite: js/fire.js, catches; burned), water takes its place, or it dries.
		// Then it burns (burning), a flame on it (aflame: js/flame.js) and embers rising, as long as its oil burns: a quarter
		// point a second (Ken, 20 Dec 2026: "like 0.25 damage per second"), 6 s of naphtha, 9 of pitch.
		oiled: { for: 3*WetFor, stops: false, says: null, head: false, spares: null, only: null, hurts: null, fizz: null, look: { tint: 0.7, gloss: 1 }, aflame: false, drips: [ 0.62, 0.4, 0.1 ], wetness: { burns: 6, spares: null } },
		pitched: { for: 3*WetFor, stops: false, says: null, head: false, spares: null, only: null, hurts: null, fizz: null, look: { tint: 0.5, gloss: 1 }, aflame: false, drips: [ 0.07, 0.06, 0.05 ], wetness: { burns: 9, spares: null } },
		burning: { for: null, stops: false, says: 'catches fire', head: false, spares: null, only: null, hurts: { every: 1, damage: 0.25, type: 'burn' }, fizz: [ 1, 0.55, 0.12 ], look: null, aflame: true, drips: null, wetness: null },
		// A stab's wound (Inflicts; Ken, 20 Dec 2026: "stabbing weapons inflict bleeding, doing 0.15 per second, typically for five
		// seconds"): a stab itself, so one that resists those bleeds half, and one immune never. The incorporeal have no blood.
		bleeding: { for: 5, stops: false, says: 'is bleeding', head: false, spares: 'incorporeal', only: null, hurts: { every: 1, damage: 0.15, type: 'stab' }, fizz: null, look: null, aflame: false, drips: [ 0.6, 0.04, 0.03 ], wetness: null },
		// Burning with no water in reach, one that rolls (OnFire, roll) drops and rolls it out, stopped the
		// while, drawn rolling (basisOf), for as long as its burning has left (alight: Ken, 9 Dec 2026, "I think
		// rolling out fire takes 6 seconds", its burning's own 6), at half its harm (OnFire, roll: burns).
		rolling: { for: null, stops: true, says: 'drops and rolls', head: false, spares: null, only: null, hurts: null, fizz: null, look: null, aflame: false, drips: null, wetness: null },
		// Salt thrown in its eyes (Ken, 8 Dec 2026: "if you hit them in the head, the salt goes in their eyes
		// and they are blinded. maybe turn their bright glowing eyes into little red X's ... they might even
		// drop weapons and hold their hands over their eyes, assuming they have weapons and hands"): it sees
		// nothing, going by ear and nose (sense), its eyes drawn as X's (EntityDraw); one with hands first
		// stands holding them over its eyes (clutching, stopped), then stumbles about. None carries a weapon.
		blinded: { for: 5, stops: false, says: 'is blinded', head: true, spares: 'unblinded', only: null, hurts: null, fizz: null, look: null, aflame: false, drips: null, wetness: null },
		// Ears ringing from a blast of marsh gas (js/gas.js, ring: Ken, 9 Dec 2026, "everyone should get ringing
		// ears ... duration tuned to the force of the explosion"): hearing no one (sense), as long as the blast says.
		deafened: { for: null, stops: false, says: null, head: true, spares: null, only: null, hurts: null, fizz: null, look: null, aflame: false, drips: null, wetness: null },
		clutching: { for: 2, stops: true, says: null, head: true, spares: 'unblinded', only: 'hands', hurts: null, fizz: null, look: null, aflame: false, drips: null, wetness: null },
	};
	for( let name in Conditions ) {
		let c = Conditions[name];
		for( let f of [ 'for', 'stops', 'says', 'head', 'spares', 'only', 'hurts', 'fizz', 'look', 'aflame', 'drips', 'wetness' ] ) if( c[f] === undefined ) throw new Error( 'Entities: Conditions.'+name+' has no '+f+' (null for none)' );
		if( c.look && !( c.look.tint > 0 && c.look.gloss >= 0 ) ) throw new Error( 'Entities: Conditions.'+name+'.look is { tint: times its colour, gloss: its sheen at least }, not '+JSON.stringify( c.look ) );
		if( c.hurts && !( c.hurts.every > 0 && c.hurts.damage > 0 && ( c.for === null || c.for > 0 ) ) ) throw new Error( 'Entities: Conditions.'+name+'.hurts is { every, damage, type } over its own time (for), not '+JSON.stringify( c.hurts )+' for '+c.for );
	}
	let Wetnesses = Object.keys( Conditions ).filter( name => Conditions[name].wetness );
	for( let name of Wetnesses ) {
		let w = Conditions[name].wetness;
		if( !( w.burns === null || w.burns > 0 ) || w.spares === undefined ) throw new Error( 'Entities: Conditions.'+name+'.wetness is { burns: seconds or null, spares: a damage type or null }, not '+JSON.stringify( w ) );
		if( w.spares !== null ) damageType( w.spares, 'Entities: Conditions.'+name+'.wetness.spares' );
	}
	for( let id in BlockType ) if( BlockType[id].coats && !Wetnesses.includes( BlockType[id].coats ) ) throw new Error( 'Entities: the block '+id+' coats one '+BlockType[id].coats+' (js/dataBlocks.js), no wetness of Conditions: '+Wetnesses.join( ', ' ) );
	let Dripping = Object.keys( Conditions ).filter( name => Conditions[name].drips );
	// What a blow of a type leaves on one it harms, over and above its harm: a condition (Entities.inflict; the player's:
	// js/play.js, inflicted).
	let Inflicts = { stab: 'bleeding' };
	for( let type in Inflicts ) {
		damageType( type, 'Entities: Inflicts' );
		if( !Conditions[ Inflicts[type] ] ) throw new Error( 'Entities: Inflicts.'+type+' is '+Inflicts[type]+', no condition in Conditions' );
	}
	let DripEvery = 0.1, DripSeen = 14;	// seconds between the droplets off one that drips, out of any fluid, and blocks from the player they show within
	for( let name in Conditions ) if( Conditions[name].hurts ) damageType( Conditions[name].hurts.type, 'Entities: Conditions.'+name+'.hurts' );
	for( let kind in Senses ) for( let name in Senses[kind].lasts || {} ) {
		if( !Conditions[name] ) throw new Error( 'Entities: the '+kind+'\'s lasts (Senses) names '+name+', no condition in Conditions' );
		if( !( Senses[kind].lasts[name] > 0 ) ) throw new Error( 'Entities: the '+kind+'\'s lasts.'+name+' (Senses) is '+Senses[kind].lasts[name]+', not a share over 0' );
	}
	for( let kind in Senses ) {
		let c = Senses[kind].carries;
		if( !c ) continue;
		if( !( c.chance > 0 && c.chance <= 1 ) || !c.things.length ) throw new Error( 'Entities: the '+kind+'\'s carries (Senses) is { chance: 0..1, things: [ ... ] }' );
		for( let w of c.things ) if( !( w.weight > 0 ) || !w.names.length || !( w.count[0] >= 1 && w.count[1] >= w.count[0] ) ) throw new Error( 'Entities: the '+kind+'\'s carries (Senses) has a draw '+JSON.stringify( w )+', not { names, count: [ least, most ], weight }' );
	}
	let Bobble = { len: 0.6, hz: 9, amp: 0.06, squash: 0.25 };	// a shrug's bobble (Entities.shrug): seconds, wobbles a second, blocks its top sways, how much it squashes
	// The blows, each form wholly by its data (Ken, 7 Dec 2026: "data driven systems need to be the
	// rule not the exception"). A kind names its form (Senses, attack) and may change any number
	// of it (Senses, attackWith: the spider's leap from 4); blowOf merges the two. Seconds and blocks
	// throughout. Every form: near, blocks along the ground it comes to (or short of from, what
	// it strikes from); says, the notice of one that lands (hit); downs, the sizes whose blow
	// knocks one down to a crawl (Ken: "if a charge hits you, and the entity is larger than
	// small"); rumble, it shakes the view while it touches one (Ken, the ooze's); arms, how many of its arms the blow
	// moves (Ken, 15 Dec 2026, n19: "give them a second arm, and for undead that grip you both arms need to act
	// appropriately"): a swing 1, the other hanging; a grab 2, both reaching, waving and holding; others none (armNow).
	//   swing (Ken: "they raise their weapon and swing it ... pretty slowly"): ready, sweep,
	//     recover, stagger (blocked: tap): each phase's seconds.
	//   leap (Ken, 1 Dec 2026, the rat's; "they crouch ever lower until springing"): from at most;
	//     ready (crouching crouch of its height by the spring), flight, knocked (back along an arc a
	//     tap's block sends it), stagger, recover; hop, knockHop, the arcs' rise.
	//   chomp (Ken: "they vibrate then dart in (tap them during the vibration to block)"): from at
	//     most; it shivers shiver s, jitter blocks either way, darts in dart s along an arc hop high
	//     (one within bite blocks past touching is bitten), back a little in back s; stagger, blocked; recover.
	//   charge (Ken: "turn left 30 degrees, then right 30 degrees, then run at you at twice their
	//     normal move. if they miss they continue two blocks past you, or to a wall"): from least to
	//     from blocks off; it halts halt s, standing still (Ken, 7 Dec 2026: "when a charging creature
	//     is preparing to charge, it actually stop moving for a moment, and is not moving when it angles
	//     left then right, before charging"), then its feint turns turn degrees, in feint s each (left,
	//     right, back to one), still standing;
	//     times its speed, past blocks on past where one was, most s at most, or stuck s unmoving (a
	//     wall); one within bite blocks past touching is hit; recover.
	//   touch (Ken, the ooze's: "they simply overlap and touch you with the outermost part of their
	//     body"): no blow, only its touch, which harms as a blow does once each AttackEvery seconds.
	// And each: damage, the player's hp a blow that lands takes (Ken, 8 Dec 2026: "all entities now do
	// one damage on hit, and player has 5 hp"); knock, blocks it hops one back; bounce, blocks a shield
	// that meets it sends it back (Ken: "a leaping spider hits the door and is sent back maybe half a
	// block. standing creatures who strike a shield do not change position nor get stunned"; hit).
	// onEntities: whether it's dealt to an entity as to the player (hit, Ken 16 Dec 2026: "any entity can fight any other"); a
	// hold (grab, latch) works the player's body and view, and an ooze's touch is its frame's, so those are the player's only
	// for now: one whose blow isn't fights no entity (fightsOnSight).
	let Attacks = {
		swing:	{ type: 'bash', near: StrikeReach - 0.5, ready: 0.7, sweep: 1.1, recover: 0.6, stagger: 1.2, arms: 1, says: 'Struck by', downs: {}, rumble: false, damage: 1, knock: 1, bounce: 0, onEntities: true },
		leap:	{ type: 'bite', from: 2.8, short: 0.6, ready: 0.8, crouch: 0.45, flight: 0.7, knocked: 0.35, stagger: 1, recover: 0.5, hop: 0.5, knockHop: 0.3, arms: 0, says: 'Bitten by', downs: {}, rumble: false, damage: 1, knock: 1, bounce: 0.5, onEntities: true },
		chomp:	{ type: 'bite', from: 1.9, short: 0.4, shiver: 0.7, jitter: 0.05, dart: 0.18, hop: 0.15, bite: 0.35, back: 0.25, stagger: 1.2, recover: 0.5, arms: 0, says: 'Bitten by', downs: {}, rumble: false, damage: 1, knock: 1, bounce: 0, onEntities: true },
		charge:	{ type: 'bash', from: 7, least: 1.5, near: 4, turn: 30, halt: 0.4, feint: [ 0.3, 0.4, 0.2 ], times: 2, past: 2, most: 3, stuck: 0.3, bite: 0.25, recover: 0.8, arms: 0, says: 'Charged by', downs: { tall: true }, rumble: false, damage: 1, knock: 1, bounce: 0, onEntities: true },
		touch:	{ type: 'corrode', near: 0.3, arms: 0, says: 'Touched by', downs: {}, rumble: true, damage: 1, knock: 0, bounce: 0, onEntities: false },
		// grab (Ken, 14 Dec 2026, n9, the drowned ones: "When they hit you, they don't do damage. Instead their arm stays straight
		// out grabbing you, and then the players movement controls are reduced to about a fifth ... the drowned one stays with
		// you. You must kill it ... in order to be let go. Also it drags you downward ... more strongly than the player can swim
		// upward"): its arm raised straight out over ready s; one within reach blocks (in 3D) before it then is held, else it
		// recovers. Held: no harm, one moves at slows of one's speed and in water is dragged down drags blocks a second
		// (js/body.js, held; more than Physics.swimUp, 3), it keeps near one, its arm on one, till it dies. Two
		// holding one slow one no more, their drags adding (Ken: d1 as recommended). A shield toward it stops it, "Thud".
		// Reworked (Ken, 14 Dec 2026, n10: "The grab ... takes about 2 seconds of being within range of the player, at which
		// point their animation sticks their arm out to the player, wavering it up and down. When it stops wavering, you know
		// that they are grabbing you"; "any undead who are trying to grab you wave their arms as they come, and still arms
		// means they are grabbing"; "when they have grabbed, they move nearly half the distance to the player in a lurch, so
		// the player is startled"; "under water player can't get away, but on land player can"): hunting one, its arm waves
		// out before it (wave: up degrees each way, hz times a second); ready is the s one must stay within reach, else it
		// starts over. Held, the sound (Play.sound) shows, and it lurches lurch of the way to one over lurchFor s, holding
		// there (holdLeast blocks at least). One standing out of the water, moving away (faster than away blocks a second)
		// for breaks s in all, pulls free; in water, one never does. Escapes (Ken, 14 Dec 2026: the ghoul's "the way to escape them
		// is to drop into a crawl, that frees the player immediately ... you can also drop over an edge or into a liquid";
		// "crawling position, on land, works against drowned ones as well"): crawl, one crawling out of the water is let go
		// at once (and never taken); fall, one dropping over an edge (off the ground, falling faster than FallFree); water,
		// one in a fluid. bite (the ghoul's: "they bite every 1.5 seconds for 0.5, and you can see their head snap forward"):
		// holding, every every s it takes damage, its head snapping reach blocks forward and back over snap s; null, none.
		// lunge (Ken, 14 Dec 2026, n1, the gar: "it [starts] within 180° in front of you, but it waits quite a long time before
		// charging, maybe five whole seconds"): from within from blocks (3D) and least, before one (fromFront degrees of one's
		// look), it hangs still facing one wait s, then darts straight at one's chest through the water at times its speed,
		// past blocks on past where one was, most s at most; one within bite of its snout is bitten; it recovers. Hunting, it
		// first takes up its place before one (Ken, 16 Dec 2026: "the gar seems to have alerted on me, but it isn't moving ...
		// it should position in front of me somewhere and then charge"): a spot in the water poise blocks from one's chest
		// (or a little nearer or farther), within fromFront less poiseMargin degrees of one's look, its way to one's chest clear,
		// the nearest to it, looked for again every poiseEvery s; one turning, it swims round to the new front (poiseSpot).
		lunge:	{ type: 'bite', from: 7, least: 1.5, near: 2, fromFront: 180, wait: 5, times: 3, past: 2, most: 2.5, bite: 0.5, recover: 1.2, poise: 4, poiseMargin: 50, poiseEvery: 0.5, arms: 0, says: 'Bitten by', downs: {}, rumble: false, damage: 1, knock: 1, bounce: 0, onEntities: true },
		// latch (the cave lamprey's): within from blocks (3D) it readies ready s, then flies at one's face over flight s and
		// fastens there, drawn at blocks before one's eyes, below them, its mouth to one, the rest hanging limp (Ken: "drawn
		// just a bit in front of the camera with its mouth part toward us, and the rest of it hanging limp"); it drinks
		// damage every every s till it dies (a tap at it: it is right before one).
		latch:	{ type: 'bite', near: 0.6, from: 2.2, ready: 0.35, flight: 0.3, at: 0.55, below: 0.2, every: 3, arms: 0, says: 'A cave lamprey fastens on your face! Kill it', downs: {}, rumble: false, damage: 1, knock: 0, bounce: 0, onEntities: false },
		// swoop (the pale bat's: Ken, n1: "it always does it from within about 120° in front of you ... otherwise you won't know
		// it's coming. And then if you tap it that's like a Parry. And if you tap it close enough then you knock it out of the
		// sky into the water. Where it should remain stunned at the surface until it recovers, and then it can fly up and away
		// again"): circling (soars), before one (fromFront) within from blocks, it dives at one's head over dive s; one within
		// bite of it then is struck; rest s before the next. A tap on it diving parries it (it breaks off, rest*2 before the
		// next); within close blocks of one, it is knocked out of the air, stunned (lasts), and falls.
		swoop:	{ type: 'bite', near: 3, from: 7, fromFront: 120, frontWait: 6, dive: 0.6, bite: 0.7, close: 2.2, rest: 2.5, arms: 0, says: 'Swooped by', downs: {}, rumble: false, damage: 1, knock: 0.5, bounce: 0, onEntities: true },
		grab:	{ type: 'bite', near: StrikeReach - 0.5, ready: 2, reach: StrikeReach + 0.3, recover: 0.8, wave: { up: 25, hz: 1.6 }, lurch: 0.45, lurchFor: 0.12, holdLeast: 0.7, sound: 'Gripping', breaks: 2, away: 0.2, crawl: true, fall: false, water: false, bite: null, slows: 0.2, drags: 4, arms: 2, says: 'Seized by', downs: {}, rumble: false, damage: 0, knock: 0, bounce: 0, onEntities: false },
	};
	// type: its harm's damage type (js/itemKinds.js, DamageTypes); a hold's is its bite's. A kind's own in its attackWith.
	for( let f in Attacks ) damageType( Attacks[f].type, 'Entities: the '+f+' blow (Attacks, js/entities.js)' );
	for( let kind in Senses ) if( Senses[kind].attackWith && Senses[kind].attackWith.type !== undefined ) damageType( Senses[kind].attackWith.type, 'Entities: the '+kind+'\'s attackWith (Senses, js/entities.js)' );
	let FallFree = 2;		// blocks a second falling, at least, that a fall frees one held (Attacks.grab, fall)
	for( let f in Attacks ) for( let k of [ 'type', 'arms', 'says', 'downs', 'rumble', 'damage', 'knock', 'bounce', 'onEntities' ] ) if( Attacks[f][k] === undefined ) throw new Error( 'Entities: the '+f+' blow (Attacks, js/entities.js) has no '+k );
	// A spider's perch (Senses, perch; Ken: "spiders can climb ... and prefer to wait four blocks up
	// then jump at a range of 4 horizontal blocks"; d5: up walls only, from the floor): up blocks up
	// a wall within look of it, looked for each every s, climbed at climb of its walk. Its underside
	// to the wall is its own flag (Senses, belly: "they rotate to align their underside to floor or wall").
	let PerchFields = [ 'up', 'look', 'every', 'climb', 'struckOff' ];
	let CeilingLook = 64;		// blocks over and under one on a ceiling looked through for it and the floor (hangUp, landBelow)
	let Sides4 = [ { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 } ];	// the four ways along the ground (perchSpot)
	// Falls (Ken: "no fall damage until the 5th block fallen, then an additional point at 7, 9, and
	// so on"): from blocks hurt a point, and another each every more; a kind may have its own (Senses, falls).
	let Falls = { from: 5, every: 2 };
	// Its arm by its shape (Shapes), from its shoulder (its own frame: x right, y forward, z up), so
	// long; a shape with none strikes without one (a leap). The squat goblin's is shorter, its rest
	// clear of the floor; the thin kobold's sits narrower and higher.
	let Arms = {
		upright: { shoulder: [ 0.34, 0, 1.15 ], length: 0.8 },
		winged: { shoulder: [ 0.34, 0, 1.15 ], length: 0.8 },
		thin: { shoulder: [ 0.22, 0, 1.32 ], length: 0.85 },
		squat: { shoulder: [ 0.36, 0, 0.64 ], length: 0.55 },
		man: { shoulder: [ 0.28, 0, 1.14 ], length: 0.62 },
		elf: { shoulder: [ 0.23, 0, 1.56 ], length: 0.85 },
		dwarf: { shoulder: [ 0.38, 0, 0.82 ], length: 0.55 },
	};
	// m's shoulder, raised or lowered with its own height (stature: Entities.add).
	let shoulderOf = (m,arm) => m.stature == 1 ? arm.shoulder : [ arm.shoulder[0], arm.shoulder[1], arm.shoulder[2]*m.stature ];
	let BlockNear = 0.35;		// blocks a tap's ray may pass from the arc and block it
	let TapWide = 0.45;		// blocks to each side of an entity's middle a tap names it within (onRay): a little wider than its body, to be easy to hit
	let Calm = 2.5;				// seconds after a blow lands it stands off
	let WanderReach = 8;
	let NoPathWait = 2;		// seconds one that can't get to its spot waits before picking another (wander): no pause of its kind's, a retry
	// How each kind pauses, moving about (Ken, 7 Dec 2026: "every entity should get a pause indicator
	// for how they pause when moving. i believe all entities walk then pause, and the duration of that
	// pause may vary, but the bat should continuously fly, never pausing"): seconds it stands, at least
	// and at most, between one walk and the next (wander), or at each end (patrol); null, never.
	let Pauses = {
		default: [ 2, 6 ], 'kobold miner': [ 2, 5 ], 'kobold foreman': [ 2, 5 ], 'goblin archer': [ 2, 5 ], goblin: [ 2, 5 ],
		skeleton: [ 3, 7 ], 'skeleton warrior': [ 3, 7 ], 'skeleton archer': [ 3, 7 ], ghoul: [ 2, 6 ], ghost: [ 1, 4 ], wraith: [ 1, 4 ], 'drowned one': [ 3, 7 ],
		'giant rat': [ 0.5, 2 ], 'rat swarm': [ 0.3, 1 ], 'sewer ooze': [ 4, 9 ], 'giant slug': [ 5, 10 ], 'giant frog': [ 1, 4 ], 'water snake': [ 1, 3 ],
		'cave spider': [ 1, 4 ], 'cave bear': [ 3, 7 ], 'giant bat': null, gar: [ 1, 3 ], 'cave lamprey': [ 3, 8 ], 'pale bat': null, 'night hawk': null, chicken: [ 1, 3 ],
		cultist: [ 2, 6 ], smuggler: [ 2, 6 ], cutthroat: [ 2, 6 ], man: [ 2, 6 ], elf: [ 2, 6 ], dwarf: [ 2, 6 ],
	};
	// How a kind that flies (Senses, minAltitude: blocks over the floor its feet keep at least,
	// flying) holds the air (Ken, 7 Dec 2026: "bat should instead have a minimum bat height that, when
	// below such, the bat rises. the bat is permitted to fly at any altitude"; "a stunned bat falls
	// from the air"): its body walks the floor's routes, and its lift (m.lift) over them, below its
	// least, rises to it, climb blocks a second, as it moves; above, it keeps its height. Always under
	// the ceiling (room: blocks clear over its drawn top); stunned, it falls, fall blocks a second a second.
	let Flight = { climb: 1, fall: 9.8, room: 0.05 };
	for( let k in FlogueKinds ) Pauses[k] = Pauses.default;
	for( let k in Senses ) if( Pauses[k] === undefined ) throw new Error( 'Entities: the '+k+' has no pause (Pauses, js/entities.js): [ least, most ] seconds, or null for one that never pauses' );
	for( let k in Pauses ) {
		if( !Senses[k] ) throw new Error( 'Entities: Pauses names '+k+', which is no kind (Senses)' );
		let p = Pauses[k];
		if( p !== null && !( p.length == 2 && p[0] >= 0 && p[1] >= p[0] ) ) throw new Error( 'Entities: the '+k+'\'s pause (Pauses) is no [ least, most ]: '+JSON.stringify( p ) );
	}
	for( let k in Senses ) { let a = Senses[k].minAltitude; if( a !== undefined && !( a > 0 && Senses[k].flies ) ) throw new Error( 'Entities: the '+k+'\'s minAltitude (Senses) must be over 0, and only of one that flies' ); }
	let Looks = {	// its stand-in boxes' colours, by kind; others by a hash of the name
		skeleton: [ 0.86, 0.84, 0.76 ], zombie: [ 0.45, 0.55, 0.38 ], ghoul: [ 0.5, 0.48, 0.42 ], rat: [ 0.45, 0.38, 0.32 ],
		// Ken, 2 Dec 2026: "Kobolds tall thin and light tan. goblins obviously short and sallow green."
		'kobold miner': [ 0.84, 0.72, 0.54 ], 'kobold foreman': [ 0.84, 0.72, 0.54 ],
		goblin: [ 0.6, 0.66, 0.34 ], 'goblin archer': [ 0.6, 0.66, 0.34 ],
		// Ken, 3 Dec 2026: "elves, near white ... men, somewhat tanned ... dwarves, dirty brown"; since 11 Dec,
		// folk are clothed (Clothes) and this is their skin, "flesh colored": the elves' pale, the men's tanned,
		// the dwarves' ruddy (their dirty brown now their clothes').
		elf: [ 0.95, 0.87, 0.8 ], man: [ 0.76, 0.56, 0.4 ], dwarf: [ 0.8, 0.58, 0.46 ],
		'cave bear': [ 0.42, 0.3, 0.2 ], 'giant frog': [ 0.34, 0.46, 0.24 ],	// a frog's mottled olive (Ken, 15 Dec 2026: its own body)
		...Object.fromEntries( Object.keys( FlogueKinds ).map( k => [ k, FlogueKinds[k].color ] ) ),
		gar: [ 0.4, 0.48, 0.3 ], 'cave lamprey': [ 0.48, 0.42, 0.46 ], 'pale bat': [ 0.86, 0.86, 0.84 ], 'night hawk': [ 0.4, 0.29, 0.19 ], chicken: [ 0.9, 0.86, 0.76 ],	// Ken, 14 Dec 2026: "a pale grey- white bat"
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
	// One that climbs any wall (climbs 'any': the ooze, Ken, 8 Dec 2026: "ooze can climb anything") has
	// holds on every wall's face too, past what the walk reached: up from each place and hold while
	// there's room over it and a solid block beside the room (the wall it holds: wallSide, a Sides4),
	// and the block just over a wall's top, beside a place on that top, to step off onto it.
	class Nav {
		constructor(carving,size,climbs) {
			let g = carving.grid, walk = carving.walked;
			if( !walk ) throw new Error( 'Nav: the carving has no walk (Carving.walked, set by its check)' );
			if( size != 'small' && size != 'tall' ) throw new Error( 'Nav: no size "'+size+'" (small or tall: Sizes)' );
			if( climbs !== true && climbs !== false && climbs !== 'any' ) throw new Error( 'Nav: climbs must be true, false or \'any\', not '+climbs );
			let tall = size == 'tall';
			this.g = g;
			this.size = size;
			this.climbs = climbs;
			this.id = new Int32Array( g.mat.length ).fill(-1);
			let list = walk.reached.list, at = [], hang = [], side = [];	// place → grid index; 1 a hold; the wall an any-climber's hold is on (Sides4), -1 none
			for( let i of list ) {
				if( !walk.back[i] ) continue;
				let m = g.mat[i];
				if( FluidOf[m] || m == Mat.TELEPORT || m == Mat.TELEPORT_TOWN ) continue;	// no route through water, nor oil
				let [x,y,z] = g.coords(i);
				let h = 0;
				if( !( tall ? carving.standable( x, y, z ) : carving.rests( x, y, z ) ) ) {
					if( !climbs || !( RungIn[m] || RungIn[ g.get( x, y, z-1 ) ] ) || ( tall && carving.solid( x, y, z+1 ) ) ) continue;
					h = 1;
				}
				this.id[i] = at.length;
				at.push( i ); hang.push( h ); side.push( -1 );
			}
			let extra = [];		// an any-climber's moves past the walk's: grid index pairs, each way
			if( climbs === 'any' ) {
				// From every place and hold, in turn, those found included: up any wall beside, a hold
				// on it (wallSide); over its top, onto the wall's top, a new place if the walk never came
				// there; and from a new place, the walk's steps (along, a block up or down) to the places
				// beside, new or the walk's.
				let room = (x,y,z) => g.has( x, y, z ) && !carving.solid( x, y, z ) && !FluidOf[ g.get( x, y, z ) ] && ( !tall || ( g.has( x, y, z+1 ) && !carving.solid( x, y, z+1 ) ) );
				let rests = (x,y,z) => g.has( x, y, z ) && !FluidOf[ g.get( x, y, z ) ] && ( tall ? carving.standable( x, y, z ) : carving.rests( x, y, z ) );
				let wallBeside = (x,y,z) => { for( let k=0 ; k<4 ; ++k ) if( carving.solid( x+Sides4[k].x, y+Sides4[k].y, z ) ) return k; return -1; };
				let add = (x,y,z,h,k) => {	// the place or hold at x,y,z, made if it's new; its index in at
					let i = g.index( x, y, z );
					if( this.id[i] < 0 ) { this.id[i] = at.length; at.push( i ); hang.push( h ); side.push( k ); }
					return this.id[i];
				};
				let walked = at.length;	// the walk's places and holds come first; past them, the climber's own
				for( let q=0 ; q<at.length ; ++q ) {
					let [x,y,z] = g.coords( at[q] );
					if( q >= walked && !hang[q] ) for( let c of Sides4 ) for( let dz of [ 0, -1, 1 ] ) {	// a new place's steps
						let nx = x+c.x, ny = y+c.y, nz = z+dz;
						if( !rests( nx, ny, nz ) ) continue;
						if( dz > 0 && !room( x, y, z+1 ) ) continue;	// no room to step up
						if( dz < 0 && !room( nx, ny, z ) ) continue;	// a lip over the way down
						let r = add( nx, ny, nz, 0, -1 );
						if( r !== q ) extra.push( at[q], at[r] );
					}
					if( !room( x, y, z+1 ) ) continue;
					let k = wallBeside( x, y, z+1 );
					if( k >= 0 ) {	// up the wall beside, a hold on it
						let up = add( x, y, z+1, 1, k );
						if( hang[up] && side[up] < 0 ) side[up] = k;	// a ladder's hold, a wall beside it too
						extra.push( at[q], at[up] );
						continue;
					}
					// Over a wall's top (beside the block it's in, a wall; beside the block over it, none):
					// the block over that, beside, a place on the wall's top.
					let below = wallBeside( x, y, z );
					if( below < 0 || !hang[q] ) continue;
					let tx = x+Sides4[below].x, ty = y+Sides4[below].y;
					if( !rests( tx, ty, z+1 ) ) continue;
					let lip = add( x, y, z+1, 1, below ), top = add( tx, ty, z+1, 0, -1 );
					extra.push( at[q], at[lip], at[lip], at[top] );
				}
			}
			this.at = Int32Array.from( at );
			this.hang = Uint8Array.from( hang );
			this.wallSide = Int8Array.from( side );
			let n = at.length;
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
				// An any-climber's: up a wall and down it, and over its top, each way.
				for( let k=0 ; k<extra.length ; k+=2 ) for( let [i,j] of [ [ extra[k], extra[k+1] ], [ extra[k+1], extra[k] ] ] ) {
					let a = this.id[i], b = this.id[j];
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
			if( this.wallSide[p] >= 0 ) return Sides4[ this.wallSide[p] ];	// an any-climber's, on a wall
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
			let more = avoid.blocks && this.burns( q, avoid.blocks ) ? FireBurden : 0;
			if( !avoid.length ) return more;
			let [px,py] = this.coords(p), [qx,qy,qz] = this.coords(q);
			for( let [ax,ay,az,ac,hard,reach] of avoid ) {
				if( abs( qz-az ) > 1.5 ) continue;
				let dq = hypot( qx+0.5-ax, qy+0.5-ay );
				if( dq >= reach ) continue;
				if( hard && dq < hypot( px+0.5-ax, py+0.5-ay ) ) return Infinity;
				more += ac;
			}
			return more;
		}
		// Whether place q is in a trap's block that b (Entities.blocksFor) keeps one out of: a lit
		// flame's (to a mind), its feet in the flame's first block or the one over or under it; or
		// the wall spear's spears, out, where its feet or (tall) its head would be. Asked of the
		// traps' BlockIndexes (js/blockIndex.js) at q alone: no list of traps walked. And, to one
		// without hands (b.doors, the world), a plain door standing shut where its feet or (tall) its
		// head would be: the walk, and so this Nav, has every plain door open (js/carve.js, OpenOf),
		// so a beast's routes ask the world at each step whether it's shut now (shutDoorAt).
		trapped(q,b) {
			let [qx,qy,qz] = this.coords(q), x = qx-b.x0, y = qy-b.y0, z = qz-b.z0;
			if( b.doors && ( shutDoorAt( b.doors, x, y, z, b.seeps ) || ( this.size == 'tall' && shutDoorAt( b.doors, x, y, z+1, b.seeps ) ) ) ) return true;
			if( jammedAt( b.world, x, y, z, b.seeps ) || ( this.size == 'tall' && jammedAt( b.world, x, y, z+1, b.seeps ) ) ) return true;
			if( b.flames && ( b.flames.has( x, y, z ) || b.flames.has( x, y, z-1 ) || b.flames.has( x, y, z+1 ) ) ) return true;
			if( b.salt && ( b.salt.salty( x, y, z ) || ( this.size == 'tall' && b.salt.salty( x, y, z+1 ) ) ) ) return true;	// salt, to a slug or an ooze
			return b.bars.has( x, y, z ) || ( this.size == 'tall' && b.bars.has( x, y, z+1 ) );
		}
		// Whether a body at place q would be in a fire's block (js/fire.js; Ken: "pathfind puts a
		// burden on such blocks if the entity will actually collide with it"): at its feet or (tall)
		// its head; b.world, the world (Entities.blocksFor).
		burns(q,b) {
			let [qx,qy,qz] = this.coords(q), x = qx-b.x0, y = qy-b.y0, z = qz-b.z0;
			return !!b.world.getBlock( x, y, z ).fire || ( this.size == 'tall' && !!b.world.getBlock( x, y, z+1 ).fire );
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

	// ---------- modes: how one goes about when nothing else moves it, each with its own memory (mem) ----------
	// (Ken, 13 Dec 2026: what were the entities' activities are modes; an activity is what one does somewhere for a
	// while, js/activities.js, which the routine mode does.)

	// A mode's chooses: what picks its activities (js/activities.js; Ken, 13 Dec 2026, d1): 'cycle', the kind's own sleep
	// (Senses sleep: cycleTick), as it wishes, when nothing else moves it; 'routine', the town's day by the hour
	// (routineTick); null, none (it's going somewhere: following, sent).
	let Modes = {
		// Stays at its post facing out; now and then looks about.
		guard: {
			chooses: 'cycle',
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
			chooses: 'cycle',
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
			chooses: 'cycle',
			needs: 'a route (Entities.add)',
			start(m) { m.mem = { at: 0, until: 0 }; },
			tick(m,want,t) {
				want.doing = want.doing || 'Patrolling';
				let mem = m.mem;
				if( m.arrived && m.goalWas === m.route[mem.at] && !mem.until ) mem.until = t + pauseOf( m.kind );
				if( mem.until && t >= mem.until ) { mem.at = 1 - mem.at; mem.until = 0; }
				fill( want, 'goal', m.route[mem.at] ); fill( want, 'pace', 'walk' );
			},
		},
		// Walks to a place near home, pauses, walks to another.
		wander: {
			chooses: 'cycle',
			start(m) { m.mem = { spot: null, until: 0 }; },
			tick(m,want,t) {
				want.doing = want.doing || 'Wandering';
				let mem = m.mem;
				if( mem.spot && m.arrived ) { mem.spot = null; mem.until = t + pauseOf( m.kind ); }
				// A spot it can't get to now (beyond a shut plain door, to a beast): it waits, then picks another.
				if( mem.spot && m.noPath && m.goalWas === mem.spot ) { mem.spot = null; mem.until = t + NoPathWait; }
				if( !mem.spot && t >= mem.until ) mem.spot = m.entities.spotNear( m, m.home, WanderReach );
				if( mem.spot ) { fill( want, 'goal', mem.spot ); fill( want, 'pace', 'walk' ); }
			},
		},
		// Keeps near its leader (m.leader: a fighter: another entity, or the player, Entities.you), running to catch up when far behind
		// (Ken, 13 Dec 2026: follow, a mode; community's verb follow).
		follow: {
			chooses: null,
			needs: 'a leader (m.leader: an entity, or Entities.you)',
			start(m) { m.mem = {}; },
			tick(m,want) {
				if( !m.leader ) throw new Error( 'Modes.follow: the '+m.kind+' follows no one (m.leader)' );
				let p = m.leader.pos, d = hypot( p.x-m.pos.x, p.y-m.pos.y );
				want.doing = want.doing || 'Following';
				if( d > FollowNear ) { fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', FollowNear ); fill( want, 'pace', d > FollowRun ? 'run' : 'walk' ); return; }
				fill( want, 'face', [ p.x, p.y, p.z ] );
			},
		},
		// Goes to a place (m.goTo: world [x,y,z]) and stays there, facing the way it came (community's verb goTo).
		goTo: {
			chooses: null,
			needs: 'a place (m.goTo: world [x,y,z])',
			start(m) { m.mem = {}; },
			tick(m,want) {
				if( !m.goTo ) throw new Error( 'Modes.goTo: the '+m.kind+' goes nowhere (m.goTo)' );
				let [x,y,z] = m.goTo;
				want.doing = want.doing || 'Going';
				if( hypot( m.pos.x-x, m.pos.y-y ) > 0.6 ) { fill( want, 'goal', [ x, y, z ] ); fill( want, 'near', 0.4 ); fill( want, 'pace', 'walk' ); }
			},
		},
		// Keeps its routine (js/activities.js: a townsperson's day, community's, by the hour): to where the hour's
		// package sends it, and there does its activity, bouncing with its word over it (Activity.Look).
		routine: {
			chooses: 'routine',
			needs: 'a person of its town (m.person)',
			start(m) { m.mem = { key: null, act: null, spot: null }; },
			tick(m,want,t) { m.entities.routineTick( m, want, t ); },
		},
	};
	for( let k in Modes ) if( ![ 'cycle', 'routine', null ].includes( Modes[k].chooses ) ) throw new Error( 'Entities: Modes.'+k+'.chooses is '+Modes[k].chooses+', not cycle, routine or null' );
	let FollowNear = 2, FollowRun = 6;	// blocks: a follower comes within FollowNear of its leader, running past FollowRun
	let WordReach = 16;					// m from the eye an activity's word floats over its doer (wordsFrame)
	let RoutineSight = 24;				// m from the player past which a townsperson is settled where its routine puts it (Settle)

	// Its arm's way from the shoulder (its own frame), by the blow's phase: hanging at rest; raised
	// up, out and back, ready; swept across in front, high right to low left, along a curve through
	// AcrossMid. armAt(0) is ready, armAt(1) the blow's end.
	let Out = [ 0, 1, 0 ];	// straight out before it (a grab: Attacks.grab)
	// Its arm out before it, wavering up and down (a grab's wave), each its own way through it (waveAt).
	// Its left arm (left) waves out of step with its right, by WaveApart radians.
	let WaveApart = 2.2;
	let waved = (m,t,left) => { let w = blowOf( m.kind ).wave, a = w.up*PI/180*sin( 2*PI*w.hz*t + m.waveAt + ( left ? WaveApart : 0 ) ); return [ 0, cos( a ), sin( a ) ]; };
	// Whether m's arm waves now: its blow waves (Attacks' wave), and it hunts one, its blow not yet holding.
	let waving = (m) => !!blowOf( m.kind ).wave && hostileNow( m ) && !!m.seenAt && ( !m.strike || m.strike.phase == 'ready' );
	let Rest = [ 0, 0.1, -1 ], Raised = [ 0.55, -0.35, 0.75 ], AcrossMid = [ 0.05, 1, 0.25 ], Low = [ -0.65, 0.6, -0.45 ];
	let unit3 = (v) => { let l = hypot( v[0], v[1], v[2] ) || 1; return [ v[0]/l, v[1]/l, v[2]/l ]; };
	let mix3 = (a,b,f) => [ a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f ];
	let armAt = (f) => unit3( mix3( mix3( Raised, AcrossMid, f ), mix3( AcrossMid, Low, f ), f ) );
	// Its arm's way now, from its blow (strike: { phase, t0, from }) at time t.
	let ToEyes = unit3( [ -0.45, 0.55, 0.7 ] ), ToEyesLeft = [ -ToEyes[0], ToEyes[1], ToEyes[2] ];	// its arm's way, its hand over its eyes (clutching); the left's, mirrored
	// Its right arm's way now (left false), or its left's (left true; Ken, 15 Dec 2026, n19: two arms): both clutch its
	// eyes, and both do a blow of two arms (Attacks, arms: a grab's wave, reach and hold); a blow of one arm, and a
	// stagger, move its right, its left hanging at rest. Its own frame, the left arm's mirrored across (EntityDraw).
	let armNow = (m,t,left) => {
		let k = m.strike, e = m.armEase;
		if( !k && m.conditions.clutching > t ) return left ? ToEyesLeft : ToEyes;	// salt in its eyes (Conditions, clutching)
		if( waving( m ) ) return waved( m, t, left );	// coming for one to grab one, and readying (Attacks.grab)
		if( !k ) return !left && e && t < e.t0 + e.len ? unit3( mix3( e.from, Rest, (t - e.t0)/e.len ) ) : Rest;	// staggered (Entities.stagger): from where the block stopped it, sinking to rest
		let a = blowOf( m.kind ), f = min( 1, (t - k.t0) / ( k.phase == 'ready' ? a.ready : k.phase == 'sweep' ? a.sweep : a.recover ) );
		if( left && a.arms < 2 ) return Rest;	// a blow of one arm: the other hangs
		if( k.form == 'grab' ) {	// straight out before it, held there while it holds one (Attacks.grab)
			if( k.phase == 'hold' ) return Out;
			return unit3( mix3( Out, Rest, f ) );
		}
		// A blow with no arm in it (a leap, a chomp, a charge, a touch: an upright frog's leap, found 15 Dec 2026 when one
		// leapt in view) leaves its arm at rest; only a swing moves it, through its phases.
		if( k.form != 'swing' ) return Rest;
		if( k.phase == 'ready' ) return unit3( mix3( Rest, Raised, f ) );
		if( k.phase == 'sweep' ) return armAt(f);
		if( k.phase == 'recover' ) return unit3( mix3( k.from, Rest, f ) );
		throw new Error( 'Entities: a '+m.kind+'\'s swing in a phase its arm has no place for ('+k.phase+')' );
	};
	// In the air on a leap's arc, knocked back along one, darting in or back (a chomp), knocked back
	// with no body (hopArc), or up a wall (perch): its arc or its perch moves it, not its body.
	let flying = (m) => {
		let k = m.strike;
		if( m.perch || m.hopArc || m.hang ) return true;
		if( !k ) return false;
		if( k.leap ) return k.phase == 'leap' || k.phase == 'knocked';
		if( holding( m ) ) return true;	// held at arm's length from one (grabStep)
		if( k.form == 'latch' ) return k.phase == 'leap' || k.phase == 'on';	// at one's face (latchStep)
		if( k.form == 'swoop' ) return true;	// diving (swoopStep)
		return k.form == 'chomp' && ( k.phase == 'dart' || k.phase == 'back' );
	};
	// Blocks its head is snapped forward now, biting one it holds (Attacks.grab, bite), else 0.
	let snapOf = (m,t) => {
		let k = m.strike, b = k && k.form == 'grab' && k.phase == 'hold' && k.bitAt !== undefined ? blowOf( m.kind ).bite : null;
		if( !b ) return 0;
		let f = ( t - k.bitAt )/b.snap;
		return f >= 0 && f < 1 ? b.reach*sin( PI*f ) : 0;
	};
	// Whether m holds the player (Attacks.grab).
	let holding = (m) => !!m.strike && m.strike.form == 'grab' && m.strike.phase == 'hold';
	// A point on the arc from a to b (world) at f (0..1), hop blocks over the straight line midway.
	let onArc = (a,b,f,hop) => [ a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f + hop*4*f*(1-f) ];
	// Its own frame's axes in the world: right, forward, up. Standing, forward its yaw and up up; on a
	// wall (perch) or a ceiling (hang), if its kind's belly says so, its underside to it (Ken: "they rotate to align their underside to floor or
	// wall"): up away from the wall, forward up it.
	let basisOf = (m) => {
		if( m.perch && sensesOf( m.kind ).belly ) { let n = m.perch.n; return [ [ n.y, -n.x, 0 ], [ 0, 0, 1 ], [ -n.x, -n.y, 0 ] ]; }
		let s = sin( m.body.yaw ), c = cos( m.body.yaw );
		if( m.hang && sensesOf( m.kind ).belly ) return [ [ -c, s, 0 ], [ s, c, 0 ], [ 0, 0, -1 ] ];	// on a ceiling: upside down, its underside to it
		// Lying (an activity's pose lie: asleep): on its side, facing as it faced, its back to its left (a bear's as a man's).
		if( lyingNow( m ) && !rollingNow( m ) ) return [ [ 0, 0, -1 ], [ s, c, 0 ], [ c, -s, 0 ] ];
		// Rolling (Conditions, rolling): on its side, its length across the way it faced, turning over about it.
		if( rollingNow( m ) ) {
			let a = gameTime() * RollSpin, ca = cos(a), sa = sin(a);
			return [ [ ca*s, ca*c, sa ], [ -sa*s, -sa*c, ca ], [ c, -s, 0 ] ];
		}
		return [ [ c, -s, 0 ], [ s, c, 0 ], [ 0, 0, 1 ] ];
	};
	// ---------- segments (Ken, 14 Dec 2026: the gar, "a nice algorithm for swimming where only the front really moves and
	// its hind parts follow its front"; the lamprey "should share it as well, I suggest five segments") ----------
	// A kind whose Senses name segments draws its shape (its head) as any, and behind it n boxes, each gap long, along the
	// way its head has come (its trail: m.trail, points TrailStep apart, the newest at its attach point, at in its own
	// frame): each segment between two points gap apart along it, size [ wide, high ] at the front down to taper of it
	// at the tail. Going, its trail swings wave blocks either side, swings whole swings along its length: one bends a body
	// twice ("two bends in its body"), more, a snake's S. Posed (the lamprey hanging, hang: points from its attach to its tail in its own
	// frame under where it hangs; fastened on one's face, hanging limp: chainOf), the trail is set aside.
	let Segmented = {
		// beat (optional: none): its tail beating side to side all the while, its head still (Ken, 16 Dec 2026: "seeing its tail
		// wiggle would be good, especially relative to the leading head segment"): wave blocks either side at the tail, none at
		// its head, hz times a second, the beat running down its length; darting (a lunge's run), dart times as fast.
		// relax (optional: never): still, or turning where it is, its body swings round straight behind its head, this
		// much of the way each second (as 1 - e^-relax): the gar turned to face one has its body behind it, not off to the side.
		// beat's wind (optional: it beats on as ever): through a lunge's wait (Ken, 16 Dec 2026: "as the gar waits before
		// charging, it freezes, then wiggles ever more until it charges"), its first still share of the wait it holds dead
		// still (its beat dying away over freeze s), then its beat grows from nothing to wave blocks at hz a second as the
		// dart comes.
		gar: { n: 6, gap: 0.24, at: [ 0, -0.14, 0.17 ], size: [ 0.2, 0.2 ], taper: 0.35, wave: 0.1, swings: 1, color: 0, beat: { wave: 0.14, hz: 1.3, dart: 3, wind: { still: 0.3, freeze: 0.25, wave: 0.26, hz: 3 } }, relax: 5 },
		// The water snake's (Ken, 14 Dec 2026: "convert them to use the segment technology"): a long low body slithering in
		// an S behind its head.
		snake: { n: 8, gap: 0.12, at: [ 0, -0.1, 0.05 ], size: [ 0.13, 0.09 ], taper: 0.3, wave: 0.12, swings: 1.5, color: 0 },
		// Hanging: an inverted question mark (Ken: "the lamprey looks more like an inverted question mark"), straight down
		// from the ceiling, curling up at its foot, its mouth up and out.
		lamprey: { n: 5, gap: 0.15, at: [ 0, -0.14, 0.1 ], size: [ 0.15, 0.15 ], taper: 0.6, wave: 0.05, swings: 1, color: 0,
			hang: [ [ 0, 0.22, -0.5 ], [ 0, 0.14, -0.62 ], [ 0, 0.02, -0.6 ], [ 0, 0, -0.45 ], [ 0, 0, -0.3 ], [ 0, 0, -0.12 ] ] },
	};
	let TrailStep = 0.05;		// blocks between a trail's points
	let MaxSegments = 0;
	for( let name in Segmented ) {
		let sg = Segmented[name];
		if( !( sg.swings > 0 ) ) throw new Error( 'Entities: Segmented.'+name+'\'s swings (whole swings along its length) is '+sg.swings+', not over 0' );
		if( sg.hang && sg.hang.length != sg.n+1 ) throw new Error( 'Entities: Segmented.'+name+'\'s hang has '+sg.hang.length+' points, not n+1 ('+(sg.n+1)+')' );
		MaxSegments = max( MaxSegments, sg.n );
	}
	// Flocks (Senses, flock: the pale bats'; Ken, 16 Dec 2026, above): a kind that flocks is put in a room as a whole flock,
	// n [ least, most ] of it (Entities.flockIn), which circle like vultures over the room: round its middle, share of its
	// narrower span out (from least to most blocks: Ken, 17 Dec 2026, "a min radius of five is probably plausible"; each its
	// own way out, 1 to 1.3 of that), at its height (aim.high over the floor most of the room has, clear over most of it:
	// Entities.flightMapOf), each spread blocks higher or lower, at speed blocks a second. Every every [ least, most ] s one
	// of them is sent down (yellow, AlarmMarks.warned) to sweep the room: to stops of its floor picked at random, one after
	// another, at its low height (aim.low over the floor there), at sweep's speed, then back up to the rest. Seeing one on its
	// way, it is hostile (red: angry, calm blocks off it calms) and hunts one (soar, swoop) at its low height; not having seen
	// one for forget s, it gives up and goes back up. Only one is away at a time. Its room must be tall and broad (Roomy,
	// js/dress.js).
	let Flocks = {
		vultures: { n: [ 4, 6 ], share: 0.35, least: 5, most: 8, aim: { high: 6, low: 4 }, spread: 0.5, speed: 2.4, every: [ 8, 16 ], sweep: { stops: 4, speed: 3.5 }, forget: 6, calm: 30 },
	};
	let flockOf = (kind) => {
		let name = sensesOf( kind ).flock;
		if( name === undefined ) return null;	// genuinely optional: most kinds don't flock
		if( !Flocks[name] ) throw new Error( 'Entities: the '+kind+'\'s flock "'+name+'" isn\'t one of Flocks (js/entities.js)' );
		if( !sensesOf( kind ).soars ) throw new Error( 'Entities: the '+kind+' flocks (Senses, flock) but doesn\'t soar (soars): a flock circles' );
		return Flocks[name];
	};
	let segmentsOf = (kind) => {
		let name = sensesOf( kind ).segments;
		if( name === undefined ) return null;	// genuinely optional: most kinds are one piece
		if( !Segmented[name] ) throw new Error( 'Entities: the '+kind+'\'s segments "'+name+'" isn\'t one of Segmented (js/entities.js)' );
		return Segmented[name];
	};
	let Mid = 0.9;				// blocks over one's feet one's middle is: what a glider aims at (glide, lunge)
	let PoiseTurn = 1;			// blocks from its place before one a lunger turns to face one (glide; Attacks.lunge, poise)
	// Disabled (Ken, 16 Dec 2026: "all entity vs entity fighting, if sufficient damage, only brings them to zero,
	// incapacitated and immobile. nobody dies"; "they go to zero HP and lie prone ... The entity lies there for 12 game hours,
	// able to talk but unable to move, then is released back to their life"; d3 "yes": whole again; d4: "the follower stays
	// down 30 seconds, but if the danger is past they recover, stand up, and begin the normal healing process"): one brought
	// to zero by an entity's blow (the player's still kill: d3, and so do fire and water) lies prone (m.down), still, and
	// talks, by who it is: least, how long it's down at the least, in game hours (hours) or game seconds (seconds); safe,
	// it gets up only once no danger is near (dangerNow); whole, it gets up with all its hp, else with none, and heals as
	// any one does (Healing).
	let Disables = {
		follower:	{ least: 30, in: 'seconds', safe: true, whole: false },	// one following another (m.leader)
		creature:	{ least: 12, in: 'hours', safe: false, whole: true },	// any other
	};
	// Healing (Ken, d4: "the normal healing process"), every entity's as the player's (js/play.js, HealPause, HealEvery,
	// HealPulse): pause game seconds after it was last harmed, then pulse of its hp every every seconds till whole.
	let Healing = { pause: 10, every: 2, pulse: 0.2 };
	// Entities take one another as foes only this near the player (chooseFoe; Ken, 17 Dec 2026: Flogue's "creatures didn't fight
	// much if the player couldn't see or hear it, because there was no point"): about as far as one hears a fight.
	let FightNear = 24;
	let FearFor = 6, FearKeep = 9;
	let HuntFor = 30, HuntOver = 3;	// game s a flock's hunting sweep goes after its prey at most (flockStep), and stays over it unseeing
	// Flight (Entities.flightMapOf, flyTo; Ken, 17 Dec 2026): a flier's body's height in blocks with room over it; the share
	// of a room's columns its flock's height is clear over (Ken: "the lowest point on the histogram that is still clear");
	// the share of its ring clear round its middle; blocks down from a ceiling a column's floor is looked for; game s a
	// line kept blocked before it goes to the nearest point traced and flies the rest (Ken: "a 'frustrated' hawk may
	// teleport to that nearest point"); blocks from a roost's front its gate may be, and how many columns are tried.
	// Within Near blocks of where it goes on its level, it flies straight on, sliding; further, a checked line.
	let FlierHigh = 0.9, FlightClear = 0.9, RingClear = 0.8, MapDeep = 64, Frustrate = 3, GateReach = 12, GateTries = 24, Near = 2;
	let Prowl = 30;	// blocks off a hungry hunter knows its prey (preyKnown) and goes to it (Intents, prowl; a flock's sweep: flockStep)	// game s one fears a hunter after it last perceived it; blocks it runs to from it (fears, afraid)
	let Perceived = { saw: 1, heard: 2 };	// what perceive returns: a mask of these
	let Signals = { body: null, eyeZ: 0, moving: false, sprint: false, sneak: false, hidden: false, muffled: false, light: false, inFluid: false };	// signalsOf's, filled anew each call
	let LampreyMid = 0.1;		// blocks over its frame's origin a lamprey's head's middle is (faceSpot)
	let FloatUp = 1.2;			// blocks a second one that floats rises, stunned in water (Senses, floats)
	// m's attach point, now, in the world (Segmented's at).
	let attachOf = (m,sg,out) => {
		let [R,F,U] = basisOf( m ), o = originOf( m );
		for( let k=0 ; k<3 ; ++k ) out[k] = o[k] + R[k]*sg.at[0] + F[k]*sg.at[1] + U[k]*sg.at[2];
		return out;
	};
	// m's trail moved on to where its attach point is now (each frame it moves: Entities.frame); made, straight behind it.
	let trailOn = (m) => {
		let sg = segmentsOf( m.kind ), k = m.strike;
		if( m.hang || ( k && k.form == 'latch' && k.phase != 'ready' ) ) { m.trail = null; return; }	// posed (chainOf)
		let tr = m.trail, a = attachOf( m, sg, [ 0, 0, 0 ] ), [R,F] = basisOf( m );
		if( !tr ) {
			let K = Math.ceil( sg.n*sg.gap/TrailStep ) + 4;
			tr = m.trail = { pts: new Float32Array( K*3 ), K: K, i: K-1, dist: 0, last: a.slice() };
			for( let j=0 ; j<K ; ++j ) { let at = ( K-1-j )*3; for( let c=0 ; c<3 ; ++c ) tr.pts[at+c] = a[c] - F[c]*j*TrailStep; }
			return;
		}
		let moved = hypot( a[0]-tr.last[0], a[1]-tr.last[1], a[2]-tr.last[2] ), now = gameTime(), dt = min( 0.1, now - ( tr.t === undefined ? now : tr.t ) );	// t: optional, none the first frame
		tr.t = now;
		if( moved < TrailStep ) {
			// Still, or turning where it is: its body swings round straight behind its head (Segmented's relax), as a fish's does.
			if( sg.relax ) {
				let f = 1 - Math.exp( -sg.relax*dt );
				for( let j=0 ; j<tr.K ; ++j ) {
					let at = ( ( tr.i - j + tr.K ) % tr.K )*3;
					for( let c=0 ; c<3 ; ++c ) tr.pts[at+c] += ( a[c] - F[c]*j*TrailStep - tr.pts[at+c] )*f;
				}
			}
			return;
		}
		tr.dist += moved;
		let off = sg.wave * sin( 2*PI*sg.swings*tr.dist/( sg.n*sg.gap ) );
		tr.i = ( tr.i + 1 ) % tr.K;
		for( let c=0 ; c<3 ; ++c ) { tr.pts[ tr.i*3+c ] = a[c] + R[c]*off; tr.last[c] = a[c]; }
	};
	// m's segments' ends now, from its attach point back to its tail (n+1 points, m.chain, made once): along its trail,
	// or posed; and the way its head faces, posed (else null: its own basis).
	let chainOf = (m) => {
		let sg = segmentsOf( m.kind ), ch = m.chain || ( m.chain = Array.from( { length: sg.n+1 }, () => [ 0, 0, 0 ] ) ), k = m.strike;
		if( m.hang && sg.hang ) {
			let s = sin( m.body.yaw ), c = cos( m.body.yaw ), p = m.pos;
			sg.hang.forEach( ([x,y,z],i) => { ch[i][0] = p.x + x*c + y*s; ch[i][1] = p.y - x*s + y*c; ch[i][2] = p.z + z; } );
			return null;
		}
		if( k && k.form == 'latch' && ( k.phase == 'on' || k.phase == 'leap' ) ) {	// its mouth to one, the rest hanging limp under it
			let pb = m.foe.body, y = pb.yaw, q = pb.pitch, look = [ sin( y )*cos( q ), cos( y )*cos( q ), sin( q ) ], t = gameTime();
			let h = [ m.pos.x, m.pos.y, m.pos.z + LampreyMid ];
			for( let i=0 ; i<=sg.n ; ++i ) {
				let sway = i ? 0.03*i*sin( t*2.3 + i ) : 0;
				ch[i][0] = h[0] + look[0]*0.08*min( i, 1 ) + cos( y )*sway; ch[i][1] = h[1] + look[1]*0.08*min( i, 1 ) - sin( y )*sway; ch[i][2] = h[2] - i*sg.gap;
			}
			let eye = [ pb.pos.x - h[0], pb.pos.y - h[1], pb.pos.z + pb.getEyeHeight() - h[2] ];	// its mouth to one's eyes
			return unit3( eye );
		}
		if( !m.trail ) trailOn( m );
		let tr = m.trail, a = attachOf( m, sg, ch[0] );
		let prev = [ a[0], a[1], a[2] ], walked = 0, j = 0, want = sg.gap;
		for( let s=0 ; s<tr.K && j<sg.n ; ++s ) {
			let at = ( ( tr.i - s + tr.K ) % tr.K )*3, x = tr.pts[at], y = tr.pts[at+1], z = tr.pts[at+2];
			let step = hypot( x-prev[0], y-prev[1], z-prev[2] );
			while( j < sg.n && walked + step >= want ) {
				let f = step > 1e-6 ? ( want - walked )/step : 0, o = ch[j+1];
				o[0] = prev[0] + ( x-prev[0] )*f; o[1] = prev[1] + ( y-prev[1] )*f; o[2] = prev[2] + ( z-prev[2] )*f;
				j += 1; want += sg.gap;
			}
			walked += step; prev[0] = x; prev[1] = y; prev[2] = z;
		}
		for( ; j<sg.n ; ++j ) for( let c=0 ; c<3 ; ++c ) ch[j+1][c] = ch[j][c];	// a trail too short yet: the rest bunched at its end
		if( sg.beat ) {	// its tail beating about its still head (Segmented's beat)
			let [R] = basisOf( m ), b = sg.beat, hz = b.hz * ( k && k.form == 'lunge' && k.phase == 'run' ? b.dart : 1 ), wave = b.wave;
			if( b.wind && k && k.form == 'lunge' && k.phase == 'wait' ) {	// winding up to its dart: still, then ever more (beat's wind)
				let w = b.wind, held = gameTime() - k.t0, g = max( 0, ( held/blowOf( m.kind ).wait - w.still )/( 1 - w.still ) );
				if( g > 0 ) { wave = w.wave*min( 1, g ); hz = b.hz + ( w.hz - b.hz )*min( 1, g ); }
				else { wave = b.wave*max( 0, 1 - held/w.freeze ); hz = held < w.freeze ? b.hz : 0; }	// its beat dying away over freeze s, then still
			}
			m.beatPhase = ( m.beatPhase || 0 ) + 2*PI*hz*max( 0, min( 0.5, gameTime() - ( m.beatAt === undefined ? gameTime() : m.beatAt ) ) );	// optional: none yet, the first frame drawn
			m.beatAt = gameTime();
			for( let i=1 ; i<=sg.n ; ++i ) {
				let f = i/sg.n, off = wave * f * sin( m.beatPhase - 2*PI*sg.swings*f );
				for( let c=0 ; c<3 ; ++c ) ch[i][c] += R[c]*off;
			}
		}
		return null;
	};
	let RollSpin = 7;		// radians a second one rolling turns over
	let RollLift = 0.3;		// blocks over the floor the length of one rolling lies
	let rollingNow = (m) => m.conditions.rolling !== undefined && gameTime() < m.conditions.rolling;
	// Doing an activity that keeps it (js/activities.js, busy), and one it does lying (pose lie).
	let busyNow = (m) => !!( m.doing && m.doing.activity.busy );
	let lyingNow = (m) => !!( m.down || ( m.doing && m.doing.activity.pose == 'lie' ) );	// asleep, or disabled (Disables)
	// Its own frame's origin in the world (basisOf's): its feet, flying its lift over them (Flight); rolling,
	// the end of its length, so the middle of it lies where it is, RollLift up.
	let originOf = (m) => {
		let p = m.pos, z = p.z + m.lift + ( m.doing ? Activity.bob( m.doing.activity, gameTime() ) : 0 );	// doing an activity, it bounces (Activity.Look)
		if( lyingNow( m ) && !rollingNow( m ) ) {	// its middle where it lies (on the fixture, if it lies on one), RollLift up
			let h = ShapeTop[ shapeOf( m.kind ) ]*m.stature/2, s = sin( m.body.yaw ), c = cos( m.body.yaw ), on = m.doing ? m.doing.on : null;	// disabled, on the floor
			return on ? [ on[0] - c*h, on[1] + s*h, on[2] + RollLift + z - p.z - m.lift ] : [ p.x - c*h, p.y + s*h, z + RollLift ];
		}
		if( !rollingNow( m ) ) return [ p.x, p.y, z ];
		let h = ShapeTop[ shapeOf( m.kind ) ]*m.stature/2, s = sin( m.body.yaw ), c = cos( m.body.yaw );
		return [ p.x - c*h, p.y + s*h, z + RollLift ];
	};
	// A point of its own frame in the world: x right, y forward, z up, from its feet (basisOf).
	let toWorld = (m,v) => {
		let [R,F,U] = basisOf( m ), [x,y,z] = originOf( m );	// flying, its lift over its feet (Flight)
		return [ x + v[0]*R[0] + v[1]*F[0] + v[2]*U[0], y + v[0]*R[1] + v[1]*F[1] + v[2]*U[1], z + v[0]*R[2] + v[1]*F[2] + v[2]*U[2] ];
	};
	// A world point in its own frame (toWorld's other way).
	let toLocal = (m,w) => {
		let [R,F,U] = basisOf( m ), o = originOf( m ), dx = w[0]-o[0], dy = w[1]-o[1], dz = w[2]-o[2];
		return [ dx*R[0] + dy*R[1] + dz*R[2], dx*F[0] + dy*F[1] + dz*F[2], dx*U[0] + dy*U[1] + dz*U[2] ];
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
			let p = m.foe.body.pos;
			fill( want, 'goal', [ m.pos.x, m.pos.y, m.pos.z ] ); fill( want, 'face', [ p.x, p.y ] );
			let form = m.strike.form;
			let who = m.foe.you ? 'you' : 'the '+m.foe.kind;
			want.doing = want.doing || ( m.strike.leap ? 'Leaping at '+who : form == 'chomp' ? 'Snapping at '+who : form == 'charge' ? 'Charging '+who : 'Striking' );
		},
		// Doing an activity that keeps it (busy: eating what it likes, the thing over its head, Ken, 1 Dec 2026, "occupied
		// for a while, and probably vulnerable"; asleep): it stays. A routine's keeps it at its spot itself (routineTick).
		function doing(m,want) {
			let d = m.doing;
			if( !d || !d.activity.busy || d.by == 'routine' ) return;
			fill( want, 'goal', [ m.pos.x, m.pos.y, m.pos.z ] );
			let text = d.activity.text[0].toUpperCase()+d.activity.text.slice(1);
			want.doing = want.doing || ( d.thing ? text+' the '+d.thing.name : text );
		},
		// Afraid of a hunter (fears), not panicked (then it fights): home, if it has one (refugeOf); else to FearKeep from it, and on.
		function afraid(m,want,t,ms) {
			if( !m.fear || m.panic ) { if( !m.fear ) m.flee = null; return; }
			if( m.fear.refuge ) {	// home, running
				fill( want, 'goal', m.fear.refuge ); fill( want, 'near', 0.5 ); fill( want, 'pace', 'run' );
				want.doing = want.doing || 'Running home from the '+m.fear.of.kind;
				return;
			}
			let p = m.fear.of.pos;
			if( !m.flee || m.arrived || t >= m.flee.until || m.noPath ) m.flee = { spot: ms.spotRound( m, [ p.x, p.y, p.z ], FearKeep, atan2( m.pos.x-p.x, m.pos.y-p.y ), true ), until: t + 1.5 };
			want.doing = want.doing || 'Fleeing the '+m.fear.of.kind;
			if( m.flee.spot ) { fill( want, 'goal', m.flee.spot ); fill( want, 'pace', 'run' ); }
		},
		// What it likes lying about, smelled or seen: to it, and it eats it there (think: Activities' eat).
		// Out of its senses, one with a mind goes on to where it last sensed it (rememberFood).
		function feed(m,want,t,ms) {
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
			let p = m.foe.body.pos;
			want.doing = want.doing || 'Panicking';
			fill( want, 'pace', 'run' );
			if( t < m.panic.dartUntil ) {
				if( !m.dart || m.arrived || t >= m.dart.until ) {
					let r = DartNear[0] + Random.Play.randomFloat*(DartNear[1]-DartNear[0]);
					m.dart = { spot: ms.spotRound( m, [ p.x, p.y, p.z ], r, Random.Play.randomFloat*2*PI, false ), until: t + 1.2 };
				}
				if( m.dart.spot ) { fill( want, 'goal', m.dart.spot ); return; }
			}
			fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', nearOf( m.kind ) ); fill( want, 'face', [ p.x, p.y ] );
		},
		// A spider, hostile, one seen lately and farther than it leaps: to a wall near it, up which it
		// waits (Ken: "prefer to wait four blocks up then jump at a range of 4 horizontal blocks";
		// perchSpot, and frame starts the climb there). Up the wall, it stays.
		function ambush(m,want,t,ms) {
			if( !sensesOf( m.kind ).perch || !hostileNow(m) || m.panic ) { m.perchSpot = null; return; }
			if( m.perch ) { fill( want, 'goal', [ m.pos.x, m.pos.y, m.pos.z ] ); want.doing = want.doing || 'Waiting up the wall'; return; }
			let p = m.foe.body.pos;
			if( !( m.seenAt && t - m.seenTime < RememberSeen ) || hypot( p.x-m.pos.x, p.y-m.pos.y ) <= blowOf( m.kind ).from ) { m.perchSpot = null; return; }
			if( t >= m.perchLooked + perchOf( m.kind ).every || ( m.noPath && m.goalWas === ( m.perchSpot && m.perchSpot.stand ) ) ) { m.perchSpot = ms.perchSpot( m ); m.perchLooked = t; }
			if( !m.perchSpot ) return;
			fill( want, 'goal', m.perchSpot.stand ); fill( want, 'near', 0.25 ); fill( want, 'pace', 'run' );
			want.doing = want.doing || 'Making for a wall';
		},
		// Hostile, one seen: after one, fast.
		function pursue(m,want,t,ms) {
			if( !m.seeing || !hostileNow(m) || m.panic ) return;
			let p = m.foe.body.pos;
			fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', nearOf( m.kind ) ); fill( want, 'pace', 'run' ); fill( want, 'face', [ p.x, p.y ] );
			want.doing = want.doing || ( m.foe.you ? 'Chasing you' : ( preyRank( m, m.foe ) >= 0 && hungryNow( m ) ? 'Hunting the ' : 'Chasing the ' )+m.foe.kind );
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
			want.doing = want.doing || ( m.foe.you ? 'Looking for you' : 'Looking for the '+m.foe.kind );
		},
		// Hungry, hunting none it perceives: to where it knows its prey keeps (preyKnown, within Prowl blocks), walking. A flock's
		// member goes down to it in its sweep (flockStep); a soarer has no walk.
		function prowl(m,want,t,ms) {
			if( m.flock || sensesOf( m.kind ).soars || hostileNow( m ) ) return;
			let o = ms.preyKnown( m, [ m.pos.x, m.pos.y, m.pos.z ], Prowl );
			if( !o ) return;
			fill( want, 'goal', [ o.pos.x, o.pos.y, o.pos.z ] ); fill( want, 'near', 2 ); fill( want, 'pace', 'walk' );
			want.doing = want.doing || 'Prowling';
		},
		// Fed, one that retires (Natures, sated): home (m.home), and there till it's hungry again. A flock's member to its roost
		// (flockStep).
		function retire(m,want,t,ms) {
			if( !m.retired || m.flock ) return;
			if( hungryNow( m ) ) { m.retired = false; return; }
			fill( want, 'goal', [ m.home[0]+0.5, m.home[1]+0.5, m.home[2] ] ); fill( want, 'pace', 'walk' );
			want.doing = want.doing || 'Going home, fed';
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
			let what = sn.likes ? sn.likes.find( name => ms.carries( name ) ) : undefined;
			if( !what ) { m.ring = null; return; }
			let p = ms.player.pos, d = hypot( p.x-m.pos.x, p.y-m.pos.y, p.z-m.pos.z );
			if( !m.seeing && d >= sn.smell ) { m.ring = null; return; }
			let keep = keepOf( sn );
			want.doing = want.doing || 'Drawn to your '+what;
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
		function mode(m,want,t,ms) {
			if( Modes[ m.mode ].chooses == 'cycle' ) ms.cycleTick( m, want, t );
			Modes[ m.mode ].tick( m, want, t );
		},
	];
	// The intents of one busy at an activity (busyNow: eating, asleep): it minds nothing else (fleeing fire comes before
	// all, and a blow or a noise breaks it off: Entities.wake).
	let BusyIntents = Intents.filter( f => [ 'fight', 'doing', 'mode' ].includes( f.name ) );	// asleep or eating, it fears nothing (a blow wakes it)
	if( BusyIntents.length != 3 ) throw new Error( 'Entities: BusyIntents names fight, doing and mode, but Intents has only '+BusyIntents.map( f => f.name ).join(', ') );
	// The intents of one whose area the player isn't in (Entities.here; js/areas.js, stepPrevious):
	// those that don't sense or go for the player. Ken, 3 Dec 2026: "the players last area keeps
	// ticking": it eats, sniffs round crates, looks where it last saw one, and goes about its activity.
	let AwayIntents = Intents.filter( f => [ 'doing', 'feed', 'investigate', 'crate', 'mode' ].includes( f.name ) );
	if( AwayIntents.length != 5 ) throw new Error( 'Entities: AwayIntents names doing, feed, investigate, crate and mode, but Intents has only '+AwayIntents.map( f => f.name ).join(', ') );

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

	// ---------- entities ----------

	// The town's people (townsfolk): how many grown-ups stand about, and the districts they stand in, open to all.
	let EntityIds = 0;	// each entity's id ('e1'...: Entities.add), what verbs name it by (js/verbs.js) until it is a person of community's
	let TownsfolkOut = 8;
	let FolkPlaces = { plaza: true, market: true, park: true, gardens: true, well: true, lot: true };

	class Entities {
		constructor(render,world,carving,playerBody,play) {
			Object.assign( this, { render: render, world: world, carving: carving, player: playerBody, play: play } );
			// The player as a fighter (Ken, 16 Dec 2026: "any entity can fight any other"): what an entity's foe is, as another
			// entity is one: its body, pos and faction (Factions). you: true, so a blow on it is the player's own (hit, hurtFoe).
			this.you = { you: true, kind: 'you', faction: 'settlers', body: playerBody, get pos() { return playerBody.pos; } };
			this.flightMaps = {};	// by room (or town cavern): its flight map, made once (flightMapOf)
			this.navs = { small: null, tall: null, 'small climbing': null, 'tall climbing': null, 'small climbing any': null, 'tall climbing any': null };	// by size and whether it climbs, each built when the first entity of that kind comes (navFor)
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
				let purpose = room.beat.purpose || '', flocked = {};
				for( let d of room.dress.entities ) {
					let col = columns[ ck( d.bx, d.by ) ];
					if( !col ) throw new Error( 'Entities: '+id+'\'s '+d.kind+' at local ('+d.bx+','+d.by+') has no block column' );
					// One that flocks (Flocks) comes as its whole flock, the room's; a second drawn for the room is of that flock.
					if( flockOf( d.kind ) ) { if( !flocked[d.kind] ) { let r = new Random.PseudoGenerator(); r.seed( mixSeed( carving.story.seed, 'flock', id ) ); flocked[d.kind] = this.flockIn( d.kind, this.flockMap( d.kind, id, Object.values( columns ) ), undefined, r ); } continue; }
					if( sensesOf( d.kind ).habitat == 'water' ) throw new Error( 'Entities: '+id+'\'s '+d.kind+' lives in water: it is a theme\'s swimmer (js/dress.js, swimmers), never put on a floor' );
					let route = sensesOf( d.kind ).patrols ? this.patrolNear( [ col.x, col.y, col.feet ] ) : null;
					if( sensesOf( d.kind ).patrols && !route ) continue;	// nothing to guard: none there (Ken, 1 Dec 2026: "don't spawn if there is nothing to guard")
					let m = this.add( d.kind, [ col.x, col.y, col.feet ], route ? 'patrol' : /guard|barrack/.test(purpose) || d.mine == 'foreman' ? 'guard' : 'wander', route );
					if( d.boss ) m.boss = true;	// a dungeon's boss (js/dress.js): important (Important)
					if( d.mine ) m.mine = d.mine;	// a mine's (js/organizeMine.js, dress): who it is there, for its words (js/play.js, mineTalk, mineFrame)
					if( d.faction ) { if( !Factions[ d.faction ] ) throw new Error( 'Entities: '+id+'\'s '+d.kind+' is of faction '+d.faction+', none (Factions)' ); m.faction = d.faction; }	// what it is there, whatever its kind (Factions): a mine's wildcatters, raiders
				}
				// Its swimmers (js/dress.js, swimmers), each in its water two deep or more, spread through it; a room with no
				// water has none (they live nowhere else: Senses, habitat).
				let sw = room.dress.swimmers;
				if( sw ) {
					let wet = Object.values( columns ).filter( c => FluidOf[ g.get( c.x, c.y, c.feet ) ] && FluidOf[ g.get( c.x, c.y, c.feet+1 ) ] );
					for( let k=0 ; k<sw.n && wet.length ; ++k ) {
						let c = wet[ Math.floor( ( k + 0.5 )*wet.length/sw.n ) ], kind = sw.kinds[ k % sw.kinds.length ];
						if( sensesOf( kind ).habitat != 'water' ) throw new Error( 'Entities: '+id+'\'s swimmer '+kind+' doesn\'t live in water (Senses, habitat)' );
						this.add( kind, [ c.x, c.y, c.feet ], 'wander', null );
					}
				}
			}
			if( carving.town ) this.townsfolk( carving );
			if( carving.town ) this.livestock( carving );
			if( carving.town ) for( let h of happeningsIn( carving.town ) ) this.happen( h, carving );	// js/happenings.js
			this.castOut( carving );
			// The crates holding what one may like (js/play.js, crateSmells: dead flesh, honey): world blocks.
			this.crates = [];
			g.forEach( (x,y,z,mat) => {
				if( mat != Mat.CRATE ) return;
				let [wx,wy,wz] = carving.worldPos( [ x, y, z ] ), holds = play.crateSmells( wx, wy, wz );
				if( holds ) this.crates.push( { at: [ wx+0.5, wy+0.5, wz ], block: [ wx, wy, wz ], holds: holds } );
			} );
			play.entities = this;	// a bone pile searched tells them (Play.search; disturbed)
			this.aflame = [];		// those burning, a flame drawn on each (Conditions, aflame; aflameNow)
			this.traps = null;		// new Traps( ..., entities, ... ) sets it (js/traps.js): its lit flames, which minds flee (fireNear)
			// Made at the first draw: a Test Box run in Node (tools/box.js) never draws, and has no GL.
			this.draw = null;
			render.drawEntities = (r) => { if( r.world === this.world ) { ( this.draw || ( this.draw = new EntityDraw( r.gl ) ) ).draw( r, this.list, this.world ); this.wordsFrame(); } };
			this.words = [];		// the floating words' elements, made as needed (wordsFrame)
			this.fixtures = {};		// each district's fixtures, by its id, found when first asked (fixturesIn)
		}
		// A town's people standing about its open places (Ken, 9 Dec 2026: the quest giver is "literally
		// anyone" in town; js/quests.js): the first TownsfolkOut grown-ups of its households (js/town.js,
		// households: each { folk, people: [{ job }] }), each its household's folk, wandering from a
		// spot picked at random on the floor of an open district (FolkPlaces). m.person: { h, p, job },
		// its household's and its own index there, so the one who gave a quest is known again as the
		// town is made anew (the same households, in the same order, from the town's seed).
		townsfolk(carving) {
			let t = carving.town, g = carving.grid;
			if( !t.households || !t.districts ) throw new Error( 'Entities.townsfolk: the town has no '+( t.households ? 'districts' : 'households' )+' (js/town.js)' );
			let spots = [];
			for( let d of t.districts ) {
				if( !FolkPlaces[d.kind] ) continue;
				for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) {
					let z = d.feet;
					if( g.get(x,y,z) == Mat.OPEN && g.get(x,y,z+1) == Mat.OPEN && g.get(x,y,z+2) == Mat.OPEN && g.get(x,y,z-1) != Mat.OPEN ) spots.push( [ x, y, z ] );
				}
			}
			if( !spots.length ) throw new Error( 'Entities.townsfolk: no open floor in the town\'s '+Object.keys( FolkPlaces ).join(', ')+' districts to stand its people on' );
			let n = 0;
			for( let h=0 ; h<t.households.length && n<TownsfolkOut ; ++h ) {
				let hh = t.households[h];
				if( !Senses[hh.folk] || !Senses[hh.folk].folk ) throw new Error( 'Entities.townsfolk: household '+h+'\'s folk is '+hh.folk+', no folk kind (Senses)' );
				for( let p=0 ; p<hh.people.length && n<TownsfolkOut ; ++p ) {
					let job = hh.people[p].job;
					if( job == 'child' ) continue;
					let k = floor( Random.Play.randomFloat*spots.length ), at = spots[k];
					if( spots.length > 1 ) spots.splice( k, 1 );
					let m = this.add( hh.folk, at, 'routine', null );	// its day, community's (js/activities.js)
					m.person = { h: h, p: p, job: job };
					++n;
				}
			}
		}
		// What lives in each of a town's districts by its purpose (Purposes, dress.lives: the pasture's chickens; Ken, 16 Dec
		// 2026, d5), on its open floor, wandering there (a pen's fence keeps them in).
		livestock(carving) {
			let t = carving.town, g = carving.grid, r = new Random.PseudoGenerator();
			r.seed( mixSeed( carving.story.seed, 'livestock' ) );
			for( let d of t.districts ) {
				let p = Purposes.table[d.kind], lv = p && p.dress && p.dress.lives;
				if( !lv ) continue;	// genuinely optional: most districts keep none
				let spots = [];
				for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) {
					let z = d.feet;
					if( g.get(x,y,z) == Mat.OPEN && g.get(x,y,z+1) == Mat.OPEN && g.get(x,y,z-1) != Mat.OPEN ) spots.push( [ x, y, z ] );
				}
				let n = r.intRange( lv.n[0], lv.n[1]+1 );
				if( spots.length < n ) throw new Error( 'Entities.livestock: district '+d.id+' ('+d.kind+') has '+spots.length+' open floor blocks for its '+n+' '+lv.kind );
				let [x0,y0] = carving.worldPos( [ d.x+1, d.y+1, d.feet ] );	// inside its fence
				for( let i=0 ; i<n ; ++i ) { let m = this.add( lv.kind, spots.splice( r.intRange( 0, spots.length ), 1 )[0], 'wander', null ); m.within = [ x0, y0, x0 + d.w-2, y0 + d.h-2 ]; }
			}
		}
		// ---------- activities (js/activities.js) ----------

		// m begins activity act (js/activities.js; Ken, 13 Dec 2026, d1: "any entity basically can have a mode and an
		// activity"): m.doing { activity, since (game s), until (game s it ends, or null: what chose it ends it), thing (what
		// it does it with: a meal, or null), by ('routine', 'cycle': its mode's chooser; 'want': its own, a lure reached),
		// on (world [x,y,z] it lies on: a fixture's, or null) }. What it did before is ended first.
		begin(m,act,o) {
			if( !act || !Activity.Activities[ act.id ] ) throw new Error( 'Entities.begin: no activity '+( act && act.id )+' (js/activities.js)' );
			if( !act.who.includes( 'creature' ) && !( act.who.includes( 'folk' ) && sensesOf( m.kind ).folk ) ) throw new Error( 'Entities.begin: a '+m.kind+' can\'t be '+act.text+' (Activities.'+act.id+'.who: '+act.who+')' );
			if( ![ 'routine', 'cycle', 'want' ].includes( o.by ) ) throw new Error( 'Entities.begin: by '+o.by+', not routine, cycle or want' );
			for( let k of [ 'until', 'thing', 'on' ] ) if( o[k] === undefined ) throw new Error( 'Entities.begin: no '+k+' (null for none)' );
			if( m.doing ) this.end( m, 'next' );
			m.doing = { activity: act, since: gameTime(), until: o.until, thing: o.thing, by: o.by, on: o.on };
		}
		// m's activity ended, why: 'done' (its time up, or its chooser's choice), 'taken' (its thing taken back), a wake
		// ('blow', 'noise', 'talk': awake WokeFor hours), 'mode' or 'next' (another begun). What it did it with: eaten if
		// done and its row leaves it so, else dropped where it is (while it lies about still).
		end(m,why) {
			let d = m.doing;
			if( !d ) return;
			m.doing = null;
			if( d.thing && this.play.things.includes( d.thing ) ) {
				if( why == 'done' && d.activity.leaves == 'eaten' ) this.play.gone( d.thing );
				else d.thing.at = [ m.pos.x, m.pos.y, m.pos.z ];
			}
			if( why == 'blow' || why == 'noise' || why == 'talk' ) m.wokeUntil = clock.time + WokeFor;
		}
		// m's activity broken off by why ('blow', 'noise', 'talk'), if its row's wakes say so (asleep: all three; eating: a blow).
		wake(m,why) {
			if( m.doing && m.doing.activity.wakes.includes( why ) ) this.end( m, why );
		}
		// Where one doing act at spot lies (pose lie, at a fixture: on it, LieOn over its block's floor), or null.
		lieOn(act,spot) {
			return act.pose == 'lie' && spot.face ? [ spot.face[0], spot.face[1], spot.face[2] - 0.5 + LieOn ] : null;
		}
		// Whether m would sleep now by its own cycle (Senses sleep; Ken, 13 Dec 2026, d2: underground "there isn't
		// necessarily A day or night ... things just sleep when they wish"): awake its hours, then asleep its hours, each
		// one's phase its own (from its id), by the clock's hours, so an area settles to it at once; not for WokeFor hours
		// after it was woken.
		sleepyNow(m) {
			let sl = sensesOf( m.kind ).sleep;
			if( !sl || clock.time < m.wokeUntil ) return false;
			let n = sl.awake + sl.asleep, h = 2166136261;
			for( let i=0 ; i<m.id.length ; ++i ) h = Math.imul( h ^ m.id.charCodeAt(i), 16777619 );
			return ( clock.time + ( ( h >>> 0 ) / 4294967296 )*n ) % n >= sl.awake;
		}
		// The cycle's chooser (a mode's chooses 'cycle'): sleepy, with nothing else moving it, home to sleep there (where
		// it can't get home, where it is); asleep, awake again as its cycle turns.
		cycleTick(m,want) {
			let d = m.doing;
			if( d && d.by == 'cycle' ) { if( !this.sleepyNow( m ) ) this.end( m, 'done' ); return; }
			if( d || want.goal !== null || !this.sleepyNow( m ) ) return;
			let [hx,hy,hz] = m.home;
			if( hypot( m.pos.x-hx-0.5, m.pos.y-hy-0.5 ) > 1.5 && !( m.noPath && m.goalWas && m.goalWas[0] == hx+0.5 && m.goalWas[1] == hy+0.5 ) ) {
				fill( want, 'goal', [ hx+0.5, hy+0.5, hz ] ); fill( want, 'pace', 'walk' );
				want.doing = want.doing || 'Going to sleep';
				return;
			}
			this.begin( m, Activity.Activities.sleep, { until: null, thing: null, by: 'cycle', on: null } );
		}
		// m put in mode (Modes), freshly begun: what it was doing dropped (js/verbs.js, goTo, follow, resume).
		// Its kind's whole hp (Senses, hp; EntityHP): what one heals to (Healing), and gets up with (Disables, whole).
		hpOf(kind) { return hpOf( kind ); }
		modeSet(m,mode) {
			if( !Modes[mode] ) throw new Error( 'Entities.modeSet: no mode '+mode+' (Modes: '+Object.keys( Modes ).join(', ')+')' );
			this.end( m, 'mode' );
			m.mode = mode; m.path = null; m.pathGoal = -1;
			Modes[mode].start( m );
		}

		// The person of its town m is (js/town.js: { job, venue, home }), by its household and place in it (m.person).
		personOf(m) {
			let t = this.carving.town;
			if( !m.person || !t ) throw new Error( 'Entities: the '+m.kind+' keeps a routine, but is no person of a town (m.person, carving.town)' );
			return t.households[ m.person.h ].people[ m.person.p ];
		}
		// Where m's routine has it at the hour now: { key, act, spot } (its activity, and where it does it: activitySpot).
		routinePlan(m) {
			let person = this.personOf( m ), now = Activity.at( person, clock.day, clock.hour );
			let r = new Random.PseudoGenerator();
			r.seed( mixSeed( this.carving.story.seed, 'routine', m.person.h, m.person.p, now.key ) );
			let act = Activity.Activities[ now.pkg.do ], place = Activity.placeFor( this.carving.town, person, now.pkg, r );
			return { key: now.key, act: act, until: now.pkg.to, place: place, spot: this.activitySpot( m, place.district, act, r ) };
		}
		// The routine mode's tick: a new block of the day picks its place and spot; there, it does the activity.
		routineTick(m,want,t) {
			let now = Activity.at( this.personOf( m ), clock.day, clock.hour );
			if( m.mem.key !== now.key ) { m.mem = this.routinePlan( m ); this.end( m, 'done' ); }
			let { act, spot } = m.mem;
			if( hypot( m.pos.x-spot.at[0], m.pos.y-spot.at[1] ) > 0.6 || abs( m.pos.z-spot.at[2] ) > 1 ) {
				this.end( m, 'done' );
				want.doing = want.doing || 'Going to be '+act.text;
				fill( want, 'goal', spot.at ); fill( want, 'near', 0.4 ); fill( want, 'pace', 'walk' );
				return;
			}
			if( !m.doing || m.doing.activity !== act ) this.begin( m, act, { until: null, thing: null, by: 'routine', on: this.lieOn( act, spot ) } );
			want.doing = want.doing || act.text[0].toUpperCase()+act.text.slice(1);
			if( spot.face ) fill( want, 'face', spot.face );
		}
		// Where in district d an entity like m does activity act: before a fixture that affords it (fixturesIn), one
		// picked by r, facing it; with none there (or act needs none), a spot on the district's floor. World floats:
		// { at: [x,y,z] its feet, face: [x,y,z] or null }. A district with no floor m can stand on is a loud error.
		// Never where a fire burns at its feet or (tall) its head: a wall's lit vent (js/fire.js, touch; a man resting in
		// the home town's tavern burned there to death).
		activitySpot(m,d,act,r) {
			let nav = m.nav, g = this.carving.grid, pick = (list) => list[ floor( r.randomFloat*list.length ) ];
			let w = this.world, tall = sensesOf( m.kind ).size == 'tall', burns = (x,y,z) => !!w.getBlock( x, y, z ).fire || ( tall && !!w.getBlock( x, y, z+1 ).fire );
			let fixtures = act.at === null ? [] : this.fixturesIn( d ).filter( f => f.affords.includes( act.at ) );
			let stands = [];
			for( let f of fixtures ) for( let c of Compass ) {
				let [x,y,z] = f.at, u = x+c.x, v = y+c.y;
				for( let dz of [ 0, -1, 1 ] ) if( nav.placeAt( u+g.x0, v+g.y0, z+dz+g.z0 ) >= 0 ) { if( !burns( u, v, z+dz ) ) stands.push( { at: [ u+0.5, v+0.5, z+dz ], face: [ x+0.5, y+0.5, z+0.5 ] } ); break; }
			}
			if( stands.length ) return pick( stands );
			let floor_ = [];
			for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) for( let dz of [ 0, 1, -1 ] ) {
				let [wx,wy,wz] = this.carving.worldPos( [ x, y, d.feet+dz ] );
				if( nav.placeAt( x, y, d.feet+dz ) >= 0 ) { if( !burns( wx, wy, wz ) ) floor_.push( { at: [ wx+0.5, wy+0.5, wz ], face: null } ); break; }
			}
			if( !floor_.length ) throw new Error( 'Entities.activitySpot: no floor a '+m.kind+' can stand on in district '+d.id+' ('+d.kind+') of the town, for '+act.text );
			return pick( floor_ );
		}
		// The blocks in district d that afford something (js/dataBlocks.js and js/dataPieces.js, affords), in world
		// blocks: [{ at, affords }], found once, as first asked.
		fixturesIn(d) {
			if( this.fixtures[d.id] ) return this.fixtures[d.id];
			let out = [], w = this.world;
			for( let x=d.x-1 ; x<=d.x+d.w ; ++x ) for( let y=d.y-1 ; y<=d.y+d.h ; ++y ) for( let z=d.feet-1 ; z<=d.feet+3 ; ++z ) {
				let [wx,wy,wz] = this.carving.worldPos( [ x, y, z ] ), b = w.getBlock( wx, wy, wz );
				if( b && b.affords ) out.push( { at: [ wx, wy, wz ], affords: b.affords } );
			}
			return ( this.fixtures[d.id] = out );
		}
		// Each townsperson keeping a routine farther than sight from the player put where its routine has it now, doing
		// its activity (Settle's routine row, js/settle.js): never seen to jump. Returns how many were moved.
		settleRoutines() {
			let p = this.player.pos, n = 0, sight = RoutineSight;
			for( let m of this.list ) {
				if( m.mode != 'routine' || m.dead || hypot( m.pos.x-p.x, m.pos.y-p.y, m.pos.z-p.z ) <= sight ) continue;
				let plan = this.routinePlan( m ), [x,y,z] = plan.spot.at;
				Object.assign( m.body.pos, { x: x, y: y, z: z } );
				m.mem = plan; m.path = null; m.pathGoal = -1;
				this.end( m, 'done' );
				this.begin( m, plan.act, { until: null, thing: null, by: 'routine', on: this.lieOn( plan.act, plan.spot ) } );
				if( plan.spot.face ) m.body.yaw = atan2( plan.spot.face[0]-x, plan.spot.face[1]-y );
				++n;
			}
			return n;
		}
		// The words floating over those doing an activity within WordReach of the eye and in its sight (Activity.Look: Ken, "the floating
		// word is also beautiful"), each frame it draws: one element each, made once, placed by the screen.
		wordsFrame() {
			let r = this.render, eye = r.camPos, k = 0;
			if( !eye ) return;
			for( let m of this.list ) {
				if( !m.doing || m.dead ) continue;
				let top = m.pos.z + m.lift + ShapeTop[ shapeOf( m.kind ) ]*m.stature + 0.2 + Activity.bob( m.doing.activity, gameTime() );
				if( hypot( m.pos.x-eye[0], m.pos.y-eye[1], top-eye[2] ) > WordReach ) continue;
				if( !this.clear( eye[0], eye[1], eye[2], m.pos.x, m.pos.y, top ) ) continue;	// behind a wall: no word through it
				let s = this.play.toScreen( [ m.pos.x, m.pos.y, top ] );
				if( !s ) continue;
				let el = this.words[k] || ( this.words[k] = this.wordMake() );
				if( el.textContent !== m.doing.activity.word ) el.textContent = m.doing.activity.word;
				el.style.display = 'block';
				el.style.transform = 'translate('+Math.round( s.x )+'px,'+Math.round( s.y )+'px) translate(-50%,-100%)';
				el.style.fontSize = Math.round( Math.max( 11, Math.min( 26, s.perMetre*0.3 ) ) )+'px';
				++k;
			}
			for( let i=k ; i<this.words.length ; ++i ) if( this.words[i].style.display != 'none' ) this.words[i].style.display = 'none';
		}
		wordMake() {
			let el = document.createElement('div');
			el.className = 'activityWord';
			document.body.appendChild( el );
			return el;
		}
		// The commission's named ones (js/cast.js: carving.cast, where the Finish placed each): each its kind, its
		// name, at its place in its mode, its set over its kind's. A kind, a mode or a place an entity
		// of its kind can't walk from is a loud error, as a Test Box's is.
		castOut(carving) {
			if( !Array.isArray( carving.cast ) ) throw new Error( 'Entities: the carving has no cast (js/finish.js, the cast step sets it; none: [])' );
			for( let e of carving.cast ) {
				if( !Senses[e.kind] ) throw new Error( 'Entities: the cast\'s '+e.name+' is a '+e.kind+', no kind of Senses (js/entities.js)' );
				if( !Modes[e.mode] || Modes[e.mode].needs ) throw new Error( 'Entities: the cast\'s '+e.name+' would '+e.mode+', not one of '+Object.keys( Modes ).filter( a => !Modes[a].needs && a != 'patrol' ).join(', ')+' (a patrol needs a route, which the cast has none of)' );
				let [x,y,z] = e.at;	// a grid block, as Nav's
				if( this.navFor( e.kind ).near( x+0.5, y+0.5, z ) < 0 ) throw new Error( 'Entities: the cast\'s '+e.name+' the '+e.kind+' stands at ('+e.at+') in '+e.space+', where a '+this.navFor( e.kind ).size+' entity can\'t walk (Nav)' );
				let m = this.add( e.kind, e.at, e.mode, null );
				m.name = e.name;
				if( e.set ) Object.assign( m, e.set );
			}
		}
		// The light entity m is drawn in, [r,g,b] (entityLight; shared, read it at once): the Test Box sun.
		lightOf(m) { return entityLight( m, this.world, sunOf( this.render, this.world ), Lit ); }
		// How high an entity of kind draws, blocks over its feet (its shape's top; the Test Box small-row).
		drawnTop(kind) { return ShapeTop[ shapeOf( kind ) ]; }
		// The map of where an entity of kind can go: its size's Nav, a climber's its own (Senses,
		// climbs), built once, when first asked for.
		navFor(kind) {
			let size = sizeOf( kind ), climbs = climbsOf( kind ), key = climbs === 'any' ? size+' climbing any' : climbs ? size+' climbing' : size;
			return this.navs[key] || ( this.navs[key] = new Nav( this.carving, size, climbs ) );
		}
		// An entity of kind standing at grid block at (its feet's), in mode (Modes). Its home and all
		// it wants are in the world's blocks (the grid's less its corner: Carving.worldPos).
		// opts: { hang: false } puts one whose kind starts on the ceiling (Senses, ceiling) on the floor (a Test Box's).
		add(kind,at,mode,route,opts={}) {
			let [wx,wy,wz] = this.carving.worldPos( at );
			let body = new Body( this );
			body.setWorld( this.world );
			body.pos = new Vector( wx+0.5, wy+0.5, this.carving.feetHalf( at[0], at[1], at[2] )/2 - at[2] + wz );	// on a slab, half a block up (r14)
			body.collide = true;
			body.seeps = sensesOf( kind ).seeps === true;	// an ooze seeps through what doesn't fill its cell (Senses, seeps)
			// A small one's body crawls, a block high, at its walking speed (crawlAs: of the walk).
			if( sizeOf( kind ) == 'small' ) { body.crawl = true; body.perks.crawlAs = 1; }
			// One that doesn't climb (Senses, climbs) never takes hold of a wall: a body that holds
			// only by a tap or from a jump (js/body.js, climbByTap), and an entity's body makes
			// neither (its leaps are flights), so a fall past a ladder or climbing rock stays a fall.
			if( !climbsOf( kind ) ) body.climbByTap = true;
			if( climbsOf( kind ) === 'any' ) body.perks.climbAny = true;	// any solid block is a wall it holds (js/body.js, isClimbable)
			body.sinks = !swimsOf( kind );	// in water it sinks and walks the bottom (Senses, swims; js/body.js)
			let m = {
				id: 'e'+( ++EntityIds ), kind: kind, nav: this.navFor( kind ), body: body, get pos() { return this.body.pos; }, home: [ wx, wy, wz ], homeYaw: Random.Play.randomFloat*2*PI, entities: this,
				foe: this.you, faction: null, down: null, healNext: Infinity, grudges: [], fear: null, retired: false, within: null, frontSince: null,	// frontSince: since when its swoop's been kept from before its foe (soar)	// within: [ x0, y0, x1, y1 ] world, where it wanders (spotNear): livestock's pen	// retired: fed, home till its next time out (Natures, sated)	// grudges: [ { of, until } ] (grudgeOf); fear: { of, until } (fears)
				hungryAt: natureOf( { kind: kind } ).preys.length ? clock.time + ( ( EntityIds + 1 )*0.618034 % 1 )*natureOf( { kind: kind } ).hunger : Infinity,	// clock hours it hunts from (hungryNow): somewhere in its cycle, by its id, so no draw of Random.Play moves what else is drawn	// down: disabled (Disables); healNext: game s of its next heal (Healing)	// foe: whom it fights (a fighter: an entity, or Entities.you); faction: its own, over its kind's (Factions)
				areaUid: this.areaUid,	// its area's (js/areas.js, Areas.stamp): those made as the entities are, stamped once their area is known
				mode: mode, ownMode: mode, leader: null, goTo: null, mem: null,	// ownMode: what resume() goes back to (js/verbs.js) want: freshWant(), path: null, pathGoal: -1, step: 0,
				nextThink: Random.Play.randomFloat*ThinkEvery, seeing: false, seenAt: null, seenTime: -1e9, heardAt: null, heardTime: -1e9,
				dripNext: 0, hang: null, flock: null, sweep: null, roost: null, level: null, flight: null, pend: null, farAt: null, farWarned: false, climbTry: false, calmUntil: 0, fire: null, wokeUntil: -Infinity, lure: null, foodMem: null, ring: null, flee: null, warned: false, warnedSound: -1e9, dart: null, haunt: null, angry: null, panic: null, hurt: false, dead: false, hp: hpOf( kind ), nextAttack: 0, falls: 0, perch: null, perchSpot: null, perchLooked: -1e9, hopArc: null, conditions: {}, armEase: null, stuck: [], bobbleAt: -1e9, lift: 0, liftFall: 0, lastBlow: 0, arrived: false, goalWas: null, lastPos: null, stuckSince: 0, pathAt: -1e9, noPath: false,
				saltSeen: 0, wet: null, bolt: null, washLook: 0, air: AirFor, drownAt: 0, lurkLook: 0,	// water and fire (toWater, alightWant, breathe, lurks)
				bloodied: false,	// it has bitten one: its teeth are red (Mouths)
				retreat: false,	// struck on land, back in the water waiting for one there (Senses, retreats; Entities.retreat)
				waveAt: EntityIds*2.4,	// radians its arm's wave is along (waved): each its own
				doing: null,	// the activity it does now (js/activities.js): { activity, since, until, thing, by, on }, or null (Entities.begin)
			};
			body.yaw = m.homeYaw;
			// Its own height, times its kind's: its kind's vary either way, at random (Senses, vary;
			// genuinely optional: most kinds are all one height, 1).
			let vary = sensesOf( kind ).vary || 0;
			m.stature = vary ? 1 + (Random.Play.randomFloat*2-1)*vary : 1;
			// Folk dress as they please (Clothes): each its own shirt, trousers, shoes and hair; others none.
			let cl = Clothes[kind], pick = (list) => list[ Math.floor( Random.Play.randomFloat*list.length ) ];
			m.clothes = cl ? { shirt: pick( cl.shirt ), pants: pick( cl.pants ), shoes: Random.Play.randomFloat*100 < cl.barefoot ? null : pick( cl.shoes ), hair: pick( cl.hair ) } : null;	// shoes null: barefoot
			if( !Modes[mode] ) throw new Error( 'Entities.add: a '+kind+' in mode '+mode+', none of '+Object.keys( Modes ).join(', ')+' (Modes)' );
			if( mode == 'patrol' && !route ) throw new Error( 'Entities.add: a '+kind+' to patrol with no route' );
			m.route = route || null;
			Modes[mode].start( m );
			if( sensesOf( kind ).ceiling && opts.hang !== false ) this.hangUp( m );
			this.list.push( m );
			this.carry( m );
			return m;
		}
		// What m is made with stuck in it, by its kind's carries (Senses): with its chance, one draw by
		// weight, one of its names, its count; stuck (js/play.js, stickIn) at a spot on its top half's
		// skin (spotOnTop), turned any way.
		carry(m) {
			let c = sensesOf( m.kind ).carries, r = Random.Play;
			if( !c || r.randomFloat >= c.chance ) return;
			let all = 0, pick = c.things[0];
			for( let w of c.things ) all += w.weight;
			let roll = r.randomFloat*all;
			for( let w of c.things ) { if( roll < w.weight ) { pick = w; break; } roll -= w.weight; }
			let name = pick.names[ floor( r.randomFloat*pick.names.length ) ], count = pick.count[0] + floor( r.randomFloat*( pick.count[1]-pick.count[0]+1 ) );
			this.play.stickIn( this.play.thing( name, count ), m, { local: this.spotOnTop( m, r ), turn: r.randomFloat*2*PI, tilt: ( r.randomFloat-0.5 )*0.8, size: CarriedSize } );
		}
		// A spot on m's skin in its top half (Ken: "on their top half, not bottom"), its own frame
		// (toWorld's): on a box of its shape that reaches over half its height, its top or a side, over
		// that half.
		spotOnTop(m,r) {
			let boxes = Shapes[ shapeOf( m.kind ) ], half = ShapeTop[ shapeOf( m.kind ) ]*0.5, high = boxes.filter( b => b[2]+b[5] > half );
			if( !high.length ) throw new Error( 'Entities.spotOnTop: the '+m.kind+'\'s shape has no box over half its height' );
			let [x0,y0,z0,sx,sy,sz] = high[ floor( r.randomFloat*high.length ) ], lo = max( z0, half ), st = m.stature;
			let x = x0 + r.randomFloat*sx, y = y0 + r.randomFloat*sy, z = lo + r.randomFloat*( z0+sz-lo ), side = floor( r.randomFloat*5 );
			if( side == 0 ) z = z0 + sz;		// on its top
			else if( side == 1 ) x = x0;		// or on a side
			else if( side == 2 ) x = x0 + sx;
			else if( side == 3 ) y = y0;
			else y = y0 + sy;
			return [ x*st, y*st, z*st ];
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
				if( !at ) throw new Error( 'Entities.lay: a '+m.kind+' at ('+x+','+y+','+z+') with no floor for its bones and no pile it rose from' );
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
				let w = m.within;	// genuinely optional: only kept ones (livestock in their pen) wander within bounds
				if( w && !( x >= w[0] && x < w[2] && y >= w[1] && y < w[3] ) ) continue;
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
			if( this.areaUid === undefined ) throw new Error( 'Entities.frame: no areaUid: the areas stamp it (js/areas.js, Areas.stamp), and every page that plays makes them' );
			let t = gameTime();
			let dt = this.lastFrame ? min( 0.1, t - this.lastFrame ) : 0;
			this.lastFrame = t;
			let here = this.here = this.player.areaUid === this.areaUid;
			let p = here ? this.player.pos : this.leftAt;	// what ActiveRange is from
			for( let m of this.list ) {
				if( hypot( m.pos.x-p.x, m.pos.y-p.y, m.pos.z-p.z ) > ActiveRange ) { m.body.forward = 0; m.body.lastUpdate = null; if( m.roost ) this.farStep( m, t ); continue; }
				m.farAt = null;	// in range: out again, its far steps start afresh (farStep)
				Perf.count( PerfActive, 1 );	// the performance log (js/perf.js): how many stepped
				this.soakStep( m, t, here );
				if( m.hurting ) { this.hurtStep( m, t ); if( m.dead ) continue; }	// salt burning it (Conditions, hurts)
				if( m.hang ) { if( here ) this.hangStep( m ); continue; }	// on the ceiling: still, till it drops
				if( m.down ) { this.downStep( m, dt, t ); continue; }	// disabled: lying still, not healing (Disables)
				if( m.hp < hpOf( m.kind ) && t >= m.healNext ) { m.hp = min( hpOf( m.kind ), m.hp + Healing.pulse*hpOf( m.kind ) ); m.healNext = m.hp < hpOf( m.kind ) ? t + Healing.every : Infinity; }	// healing (Healing)
				// Stunned (Conditions, stops): no thought, no step, no blow; it falls and is knocked as any body.
				if( this.stopped( m, t ) ) {
					if( holding( m ) ) { this.grabStep( m, t ); continue; }	// stunned, it holds on (Ken: "You must kill it")
					if( m.strike && m.strike.form == 'latch' && m.strike.phase == 'on' ) { this.latchStep( m, t ); continue; }	// and so does a lamprey
					if( m.strike && m.strike.form == 'swoop' ) m.lift = 0;	// knocked out of its dive: it falls from where it is
					if( m.flock ) { m.level = null; m.flight = null; m.pend = null; }	// down out of the air: it climbs back, a checked line (flyTo)
					m.strike = null; m.body.forward = 0;
					if( m.lift > 0 ) this.liftStep( m, dt, false );	// a stunned bat falls from the air
					if( m.hopArc ) this.hopStep( m, t );
					if( !incorporealOf( m.kind ) && !flying( m ) ) { m.body.update(); this.fell( m ); if( !m.dead ) this.breathe( m, dt, t ); }
					// One that floats (Senses, floats: the pale bat), stunned in water, rises to its top and lies there (Ken: "it
					// should remain stunned at the surface until it recovers").
					if( sensesOf( m.kind ).floats && m.body.inFluid ) m.body.velocity.z = max( m.body.velocity.z, FloatUp );
					continue;
				}
				if( t >= m.nextThink ) { m.nextThink = t + ThinkEvery; this.think( m, t ); }
				if( sensesOf( m.kind ).minAltitude ) this.liftStep( m, dt, true );
				if( m.strike ) this.strikeStep( m, t );
				if( m.hopArc ) this.hopStep( m, t );
				if( m.perch ) this.perchStep( m, dt, t );
				if( sensesOf( m.kind ).soars && !m.dead && !m.strike ) { this.soar( m, dt, t ); this.trailStep( m ); continue; }	// it flies itself, circling
				if( !m.dead && segmentsOf( m.kind ) ) this.trailStep( m );	// after its arc or perch moved it too (and after its walk: below)
				if( m.dead || flying(m) ) continue;	// its arc or its perch moves it
				if( incorporealOf( m.kind ) ) this.drift( m, dt );	// a ghost flies itself, through much
				else {
					let k = m.strike, glides = sensesOf( m.kind ).glides == 'water';
					if( glides && m.body.inFluid ) { m.wet = null; this.glide( m, dt ); }	// at home in the water: through it, no errand there
					else {
						if( k && k.form == 'charge' && k.phase == 'run' ) this.chargeRun( m, t );
						else if( k && k.form == 'charge' && k.phase == 'feint' ) m.body.forward = 0;	// halted and turning, not moving
						else if( m.wet && m.wet.phase != 'to' ) this.waterStep( m, dt, t );	// in the water (toWater; or fallen in)
						else this.move( m, dt, t );
						m.body.update();
						this.fell( m );
					}
					if( m.dead ) continue;
					if( segmentsOf( m.kind ) ) this.trailStep( m );
					// Its walk to the water done (or it fell in on the way): in. In water on no errand (knocked
					// in, or fell): out of it. Its breath, under water (breathe).
					let wt = m.wet;
					if( wt && wt.phase == 'to' && ( m.body.inFluid || ( hypot( wt.shore[0]-m.pos.x, wt.shore[1]-m.pos.y ) < 0.45 && abs( wt.shore[2]-m.pos.z ) < 0.6 ) ) ) { wt.phase = 'in'; wt.since = t; }
					if( !wt && m.body.inFluid && !glides ) m.wet = { why: 'out', phase: 'out', shore: null, water: null, since: t, look: 0 };
					this.breathe( m, dt, t );
					if( m.dead ) continue;
					// Burning, one that scorches (OnFire: bolting, raging) burns one it touches (js/fire.js, scorch).
					if( here && m.conditions.burning !== undefined && t < m.conditions.burning && onFireOf( m.kind ).scorches && !m.wet ) {
						let p = this.player.pos;
						if( hypot( p.x-m.pos.x, p.y-m.pos.y ) < 2*Radius + 0.12 && abs( p.z-m.pos.z ) < 1.5 ) this.play.fire.scorch( atan2( p.x-m.pos.x, p.y-m.pos.y ) );
					}
				}
				// Its charge's feint turns it, whatever it would face (Ken: "turn left 30 degrees, then right 30 degrees").
				if( m.strike && m.strike.form == 'charge' && m.strike.phase == 'feint' ) m.body.yaw = this.feintYaw( m, t );
				// At the foot of the wall it made for (ambush): up it.
				let ps = m.perchSpot;
				if( ps && !m.perch && !m.strike && hypot( ps.stand[0]-m.pos.x, ps.stand[1]-m.pos.y ) < 0.6 && abs( ps.stand[2]-m.pos.z ) < 0.5 ) this.perchUp( m, t );
				// An ooze touching one (Ken: "they simply overlap and touch you with the outermost part of
				// their body. as long as that is happening you suffer camera shake"): its body against one's.
				// It harms as a blow does, once each AttackEvery seconds it touches (Ken, 8 Dec 2026: "all monsters now do one damage on hit").
				if( here && attackOf( m.kind ) && blowOf( m.kind ).rumble ) {
					let p = m.foe.body.pos;
					if( hypot( p.x-m.pos.x, p.y-m.pos.y ) < 2*Radius + 0.12 && abs( p.z-m.pos.z ) < 1 ) {
						this.combatOf().rumble();
						if( t >= m.nextAttack ) { m.nextAttack = t + AttackEvery; this.hit( m, atan2( p.x-m.pos.x, p.y-m.pos.y ) ); }
					}
				}
				if( closesOf( m.kind ) ) this.closeBehind( m );	// a ghoul shuts a plain door behind it
				// What it does its activity with, over its head, spinning (pose hold: a meal, Ken, "said food appears above their head").
				let dg = m.doing;
				if( dg && dg.thing ) {
					if( !this.play.things.includes( dg.thing ) ) this.end( m, 'taken' );	// one took it back
					else if( dg.activity.pose == 'hold' ) dg.thing.at = [ m.pos.x, m.pos.y, m.pos.z + HeadTop[ shapeOf( m.kind ) ]*m.stature ];
				}
			}
			// The bones rise as one comes near, a leap lays them down, and warnings are to one: all the player's.
			if( here ) {
				this.holds();	// what holds one now (Attacks.grab): one dead, or another area's, lets go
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
			if( this.here ) { this.fears( m, t ); this.chooseFoe( m, t ); this.sense( m, t ); this.moods( m, t ); }
			let want = freshWant();
			// Oiled, one that washes it off (Senses, douses 'oil') goes to water now and then, before anything lights it.
			let burning = this.under( m, 'burning', t );
			if( !m.wet && !burning && dousesOf( m.kind ) == 'oil' && this.oilOn( m, t ) && t >= m.washLook && !this.toWater( m, 'oil' ) ) m.washLook = t + WashLook;
			// One that lurks (Senses, lurks), hunting no one, on dry land: to deep water within reach.
			let lurks = sensesOf( m.kind ).lurks;
			if( lurks && !m.wet && !m.body.inFluid && !holding( m ) && !( hostileNow( m ) && m.seenAt ) && t >= m.lurkLook && !this.toWater( m, 'lurk', lurks ) ) m.lurkLook = t + LurkLook;
			// Making for water (toWater), or burning with none (alight: OnFire), before all else.
			if( m.wet && m.wet.phase == 'to' ) this.wetWant( m, want, t );
			else if( burning && !m.wet ) this.alightWant( m, want, t );
			this.fireNear( m, t );
			if( m.fire ) fleeFire( m, want, t, this );	// first of all, calm or not
			if( t >= m.calmUntil ) for( let intent of busyNow( m ) ? BusyIntents : this.here ? Intents : AwayIntents ) intent( m, want, t, this );
			else Modes[ m.mode ].tick( m, want, t );
			m.want = want;
			// Its activity's time up (a meal: eaten).
			if( m.doing && m.doing.until !== null && t >= m.doing.until ) this.end( m, 'done' );
			// At what it went for: it eats it.
			if( !m.doing && m.lure && m.want.doing == 'Going for the '+m.lure.name && hypot( m.lure.at[0]-m.pos.x, m.lure.at[1]-m.pos.y ) < 0.9 && this.play.things.includes( m.lure ) ) {
				let sn = sensesOf( m.kind );
				this.begin( m, Activity.Activities.eat, { until: t + ( sn.eatFor || EatTime ), thing: m.lure, by: 'want', on: null } );
				m.lure = null; m.foodMem = null;	// reached it
			}
			// A blow begins, AttackEvery s at most after the last began (Ken: "define it as the time from
			// initiating an attack to the time when they can initiate the next attack"): a beast (a rat)
			// panicked and done running about, or a hostile one that sees one, near enough for its form
			// (attackOf). A spider up a wall leaps from there at one within its reach along the ground,
			// any height under it. Never at one in another area; an ooze's touch is no blow (frame).
			if( !this.here ) return;
			let p = m.foe.body.pos, sn = sensesOf( m.kind ), d = hypot( m.pos.x-p.x, m.pos.y-p.y ), form = attackOf( m.kind );
			if( !form || form == 'touch' || m.strike || m.fire || busyNow( m ) || t < m.calmUntil || t < m.nextAttack ) return;
			if( m.wet || ( burning && !onFireOf( m.kind ).angers ) ) return;	// in the water's errand, or burning in a panic: no blows
			let fighting = sn.beast && m.panic ? t >= m.panic.dartUntil : sn.beast ? against( m, m.foe ) && m.seeing : hostileNow(m) && m.seeing && !m.panic;	// a beast: panicked, or hunting (against)
			if( !fighting ) return;
			let level = abs( m.pos.z-p.z ) < 1.5;
			let begin = (k) => { k.form = form; k.t0 = t; m.strike = k; m.nextAttack = t + AttackEvery; };
			if( blowOf( m.kind ).fromFront && !this.beforeFoe( m, blowOf( m.kind ).fromFront ) ) return;	// only where one would see it coming
			if( form == 'swoop' ) return;	// begun from its circling (soar)
			if( form == 'swing' && level && d < StrikeReach ) begin( { phase: 'ready' } );
			else if( form == 'leap' && d < blowOf( m.kind ).from && ( level || ( m.perch && m.perch.phase == 'wait' && p.z < m.pos.z ) ) && this.clear( m.pos.x, m.pos.y, m.pos.z+0.3, p.x, p.y, p.z+1 ) ) begin( { phase: 'ready', leap: true } );
			else if( form == 'chomp' && level && d < blowOf( m.kind ).from ) begin( { phase: 'shiver' } );
			else if( form == 'grab' && hypot( d, m.pos.z-p.z ) < blowOf( m.kind ).near + 0.5 ) begin( { phase: 'ready' } );
			else if( form == 'lunge' && ( dd => dd >= blowOf( m.kind ).least && dd < blowOf( m.kind ).from )( hypot( d, m.pos.z-p.z ) ) && this.clear( m.pos.x, m.pos.y, m.pos.z+0.2, p.x, p.y, p.z+0.9 )
				&& ( !m.poise || !m.poise.at || m.arrived ) ) begin( { phase: 'wait' } );	// at its place before one, if it found one (poiseSpot)
			else if( form == 'latch' && !m.hang && hypot( d, m.pos.z-p.z ) < blowOf( m.kind ).from && this.clear( m.pos.x, m.pos.y, m.pos.z+0.1, p.x, p.y, p.z+1.4 ) ) begin( { phase: 'ready' } );
			else if( form == 'charge' && abs( m.pos.z-p.z ) < 1 && d >= blowOf( m.kind ).least && d < blowOf( m.kind ).from && this.clear( m.pos.x, m.pos.y, m.pos.z+0.5, p.x, p.y, p.z+0.5 ) ) begin( { phase: 'feint', yaw: atan2( p.x-m.pos.x, p.y-m.pos.y ) } );
		}
		// Its moods: angered at disturbed bones till one is AngerReach from them; a rat's panic.
		moods(m,t) {
			let p = m.foe.body.pos, sn = sensesOf( m.kind );
			// Angered at a place (bones disturbed), it calms once one is calm from there; angered by one
			// coming near (a skeleton), once one is calm from it.
			let from = m.angry && ( m.angry.at || [ m.pos.x, m.pos.y, m.pos.z ] );
			if( m.angry && hypot( p.x-from[0], p.y-from[1], p.z-from[2] ) > m.angry.calm ) { m.angry = null; m.seenAt = null; m.heardAt = null; }
			// Too near one that minds it (a skeleton): angered till one is calmBeyond from it; then it
			// goes back to where it rose (its mode, stand).
			if( !m.angry && sn.angerNear && hypot( p.x-m.pos.x, p.y-m.pos.y ) < sn.angerNear && abs( p.z-m.pos.z ) < 2 ) {
				m.angry = { at: null, calm: sn.calmBeyond };
				m.seenAt = [ p.x, p.y, p.z ]; m.seenTime = t;
			}
			if( !sn.beast ) return;	// a natural animal panics as a rat does (Ken, d1)
			let d = hypot( p.x-m.pos.x, p.y-m.pos.y );
			if( m.panic && d > QuietBeyond && !m.strike ) { m.panic = null; m.dart = null; }
			if( m.panic || m.strike || busyNow( m ) || abs( p.z-m.pos.z ) >= 1.5 ) return;
			if( ( m.hurt && d < PanicHurt ) || ( d < PanicCornered && this.cornered( m ) ) ) this.panicked( m, t );
		}
		// Panicked: hurt, it runs about first (Ken: "it tends to run around a lot before jumping at you").
		panicked(m,t) {
			m.panic = { dartUntil: t + ( m.hurt ? Dart[0] + Random.Play.randomFloat*(Dart[1]-Dart[0]) : 0 ) };
			m.dart = null;
		}
		// Whether m can't get farther from the player: no place beside its own farther off.
		cornered(m) {
			let nav = m.nav, g = this.carving.grid, p = m.foe.body.pos;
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
			let t = gameTime(), seen = [];
			for( let m of this.list ) {
				if( sensesOf( m.kind ).angeredBy != 'bones' || busyNow( m ) ) continue;
				this.sense( m, t );
				if( !m.seeing ) continue;
				m.angry = { at: at.slice(), calm: AngerReach };
				seen.push( m.kind );
			}
			if( seen.length ) this.play.notice( 'The '+seen[0]+( seen.length > 1 ? ' and '+(seen.length-1)+' more' : '' )+' saw you disturb the bones!' );
		}
		// What it sees and hears of its foe (m.foe: the player, or an entity): what it perceives (perceive), kept as where and
		// when it last saw it (seenAt, seenTime; seeing, now) and heard it (heardAt, heardTime).
		sense(m,t) {
			let f = m.foe, s = this.signalsOf( f ), p = s.body;
			m.seeing = false;
			let sn = sensesOf( m.kind );
			// Busy at an activity, it notices only one within its alert's notice (eating, right beside it: Ken, "occupied for
			// a while"; asleep, none), and hears only its share: heard, it wakes, if a noise wakes it (Entities.wake).
			let al = m.doing ? m.doing.activity.alert : null;
			let d = hypot( p.pos.x-m.pos.x, p.pos.y-m.pos.y, s.eyeZ-( m.pos.z + m.lift + eyeOf( m.kind ) ) );
			if( al && al.notice !== null && d > al.notice ) {
				let v = p.velocity, moving = hypot( v.x, v.y ) > 1, heard = moving && !s.muffled && !this.under( m, 'deafened', t ) && ( ( s.sprint && d < HearSprint*sn.hear*al.hear ) || ( !s.sneak && d < HearWalk*sn.hear*al.hear ) );
				if( heard ) this.wake( m, 'noise' );
				return;
			}
			if( m.retreat && !s.inFluid ) return;	// retreated (Senses, retreats): it knows nothing of one till one is in the water
			let got = this.perceive( m, f, t ), at = f.pos;
			if( got & Perceived.saw ) { m.seeing = true; m.seenAt = [ at.x, at.y, at.z ]; m.seenTime = t; }
			if( got & Perceived.heard ) { m.heardAt = [ at.x, at.y, at.z ]; m.heardTime = t; }
			if( m.retreat && m.seeing ) m.retreat = false;	// it has one again, in the water
		}
		// What m perceives of fighter f now, by each of its senses (Ken, 17 Dec 2026: "some undead are using a non-visual sense
		// ... it picks the nearest one it can perceive"; Flogue's canPerceiveEntity: sight, smell, senseLiving): a mask of
		// Perceived, saw (by sight, or by a sense that tells it where as sight does: the dead's life sense, the relentless'
		// knowing) and heard. Changes nothing: sense keeps it for its foe, chooseFoe asks it of any.
		perceive(m,f,t) {
			let s = this.signalsOf( f ), p = s.body, w = this.world, sn = sensesOf( m.kind ), got = 0;
			let ex = m.pos.x, ey = m.pos.y, ez = m.pos.z + m.lift + eyeOf( m.kind );
			let px = p.pos.x, py = p.pos.y, pz = s.eyeZ;
			let d = hypot( px-ex, py-ey, pz-ez );
			let al = m.doing ? m.doing.activity.alert : null;
			let hunting = f === m.foe && hostileNow( m ) && !!m.seenAt;	// its foe, whom it hunts already
			// Relentless (Senses: the drowned one), once it has seen its foe it always knows where it is (Ken, 14 Dec 2026: "They
			// never give up"), in its area, within ActiveRange.
			if( sn.relentless && f === m.foe && m.seenTime > -1e9 ) got |= Perceived.saw;
			// The dead sense one's life force, any way, through anything (life).
			if( sn.life && d < sn.life ) got |= Perceived.saw;
			// Sneaking shortens how far it sees one; a light in one's hand lengthens it and lights one.
			let carrying = s.light;
			// Hidden in pitch, no one sees one (js/play.js, hiddenNow); it may still hear one, or sense one's life.
			// One whose eyes are under water, one that waterHides (Senses: the pale bat) never sees (Ken, 16 Dec 2026: "if player is
			// below water they are not noticed"), but one it hunts already, its eyes waterHides blocks under the top or less ("once
			// you've been spotted, I think it can reach you up to two blocks beneath the water").
			let drowned = sn.waterHides !== undefined && w.getBlock( floor(px), floor(py), floor(pz) ).isFluid && !( hunting && this.underWater( px, py, pz ) <= sn.waterHides );
			let sight = sn.blind || drowned || s.hidden || this.under( m, 'blinded', t ) ? 0 : ( sn.sight * ( s.sneak ? Sneak : 1 ) + ( carrying ? LightSeen : 0 ) ) * ( al ? al.sight : 1 );
			if( !( got & Perceived.saw ) && d < sight ) {
				let fx = sin( m.body.yaw ), fy = cos( m.body.yaw );
				let along = ( (px-ex)*fx + (py-ey)*fy ) / max( 0.01, hypot( px-ex, py-ey ) );
				let inCone = d < 2 || along > cos( SightCone ) || ( sn.soars && hunting ) || ( !!sn.flies && !!m.sweep && !!m.sweep.hunt && ez - pz > hypot( px-ex, py-ey ) );	// circling one it hunts, it watches one; a flier hunting looks down
				let i = w.index( floor(p.pos.x), floor(p.pos.y), floor(p.pos.z+1) );	// the flood's light and the lantern's (World.levelAtIndex)
				let lit = carrying || max( w.levelAtIndex( 0, i ), w.levelAtIndex( 1, i ), w.levelAtIndex( 2, i ) ) >= DarkLevel || d < sn.dark;
				if( inCone && lit && this.clear( ex, ey, ez, px, py, pz ) ) got |= Perceived.saw;
			}
			if( this.under( m, 'deafened', t ) ) return got;	// deaf a while, after a blast (Conditions, deafened)
			// In pitch or water, feet and head (js/play.js, wholeIn: muffles), one is heard only within
			// MuffledHear, and only moving at all (Ken, 8 Dec 2026, d8: "sound is muffled to 1 block, and only when moving. same with water").
			if( s.muffled ) return hypot( p.velocity.x, p.velocity.y, p.velocity.z ) > MuffledMoving && d < MuffledHear ? got | Perceived.heard : got;
			if( s.moving && ( ( s.sprint && d < HearSprint*sn.hear ) || ( !s.sneak && d < HearWalk*sn.hear ) ) ) got |= Perceived.heard;
			return got;
		}
		// What fighter f gives away to one sensing it (sense): its body, its eyes' height, whether it moves (moving: a soarer on
		// the wing, its wings heard, though it flies itself, its body still), runs (sprint), creeps
		// (sneak: crouched, crawling, or a small one's crawl), is hidden (in pitch: js/play.js, hiddenNow), is muffled (wholly
		// in pitch or water), carries a light, is in water. The player's from its body and the play; an entity's from its own.
		// One object, filled anew each call (Signals).
		signalsOf(f) {
			let o = Signals;
			if( f.you ) {
				let p = f.body, held = this.play.held;
				o.body = p; o.eyeZ = p.pos.z + p.getEyeHeight(); o.moving = hypot( p.velocity.x, p.velocity.y ) > 1; o.sprint = !!p.sprint; o.sneak = !!( p.crouch || p.crawl ); o.hidden = !!this.play.hidden; o.muffled = !!this.play.muffled; o.light = !!( held && Lights[held.name] ); o.inFluid = !!p.inFluid;
				return o;
			}
			let b = f.body;
			o.body = b; o.eyeZ = f.pos.z + f.lift + eyeOf( f.kind ); o.moving = hypot( b.velocity.x, b.velocity.y ) > 1 || ( !!sensesOf( f.kind ).soars && f.level != 'roost' && !busyNow( f ) ); o.sprint = !!( f.want && f.want.pace == 'run' ); o.sneak = !!b.crawl; o.hidden = false; o.muffled = false; o.light = false; o.inFluid = !!b.inFluid;
			return o;
		}
		// How far under the water's top a point is (0 out of it): blocks up to the first block over it not fluid.
		underWater(x,y,z) {
			let w = this.world, bx = floor(x), by = floor(y), bz = floor(z);
			if( !w.getBlock( bx, by, bz ).isFluid ) return 0;
			let top = bz;
			while( w.getBlock( bx, by, top ).isFluid ) ++top;
			return top - z;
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
				if( !sn.likes.includes( f.name ) || f.flight || !f.at ) continue;
				if( this.list.some( o => o.doing && o.doing.thing === f ) ) continue;	// another's
				if( keep && this.here && hypot( f.at[0]-p.x, f.at[1]-p.y ) < keep ) continue;
				let d = hypot( f.at[0]-m.pos.x, f.at[1]-m.pos.y, f.at[2]-m.pos.z );
				let seen = d < sn.sight && this.clear( m.pos.x, m.pos.y, m.pos.z+eyeOf( m.kind ), f.at[0], f.at[1], f.at[2]+0.3 );
				if( ( d < sn.smell || seen ) && d < bestD ) { best = f; bestD = d; }
			}
			return best;
		}
		// Food remembered (Ken, 3 Dec 2026, m12: entities remember food they've seen until they reach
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
			r.there = !f.flight && !!f.at && this.play.things.includes( f ) && hypot( f.at[0]-r.at[0], f.at[1]-r.at[1], f.at[2]-r.at[2] ) < 0.5 && !this.list.some( o => o.doing && o.doing.thing === f );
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
				m.warned = !hostileNow(m) && !!( m.sweep || ( sn.warn && hypot( p.x-m.pos.x, p.y-m.pos.y ) < sn.warn && abs( p.z-m.pos.z ) < 2 ) || ( sn.warnBones && m.seeing && this.nearBones <= sn.warnBones ) );	// sweep: one of a flock sent down (flockStep)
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
				if( !sn.likes.includes( c.holds ) ) continue;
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
		// player out; two entities push each other apart, half each; never into a wall.
		separate() {
			// A jump into an entity (Ken: "if I simply jump at any entity and collide with it while in the
			// middle of my jump, the entity is pushed back a couple blocks. my forward motion stops and
			// I finish landing"): it's knocked back JumpBump blocks (its kind's share), and one only falls.
			let pb = this.player;
			if( this.here && pb.jumped && !pb.onGround && !pb.halt ) for( let m of this.list ) {
				if( m.dead || flying(m) ) continue;
				if( hypot( pb.pos.x-m.pos.x, pb.pos.y-m.pos.y ) >= 2*Radius + 0.05 || abs( pb.pos.z-m.pos.z ) > 1.7 ) continue;
				this.knock( m, atan2( m.pos.x-pb.pos.x, m.pos.y-pb.pos.y ), JumpBump );
				pb.leap = null; pb.halt = true;
				break;
			}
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

		// ---------- combat (Ken, 7 Dec 2026; design.md, "Combat") ----------

		// The fight's view and bits (js/combat.js), or a loud error.
		combatOf() {
			let c = this.play.combat;
			if( !c ) throw new Error( 'Entities: no combat: new Combat( render, play, body ) sets play.combat (js/combat.js); index.html makes one after Play' );
			return c;
		}
		// A world point in m's own frame, and back (js/combat.js: a strike's burst keeps to the spot it met).
		localOf(m,w) { return toLocal( m, w ); }
		worldOf(m,v) { return toWorld( m, v ); }
		// A blow on m by by (a fighter): the player's weapon (js/combat.js, Combat.strike), or an entity's (hit): damage, shove
		// blocks of knock back (its kind's share: knockOf), at the world point it met it. An ally takes no harm and doesn't
		// mind (Factions; Ken, d2: "tapping townsfolk doesn't inflict damage but the other effects do happen");
		// a beast is hurt, and panics (moods); any other is angered, till one is HitCalm off. Its own
		// blow under way is broken off.
		// type: its damage type (js/itemKinds.js). Returns whether it was harmed: a kind immune to it only shrugs (harm).
		struck(m,damage,shove,at,by,type) {
			if( !by ) throw new Error( 'Entities.struck: the '+m.kind+' struck by no one: say who (a fighter: Entities.you, an entity)' );
			let p = by.pos;
			this.winded( m );	// holding its breath under water, a blow knocks it out of it
			if( this.dried( m, at, type ) ) return false;
			let sn = sensesOf( m.kind );
			if( m.perch && sn.perch.struckOff ) this.perchOff( m );	// any blow knocks it off its wall (a spider)
			this.harm( m, damage, atan2( m.pos.x-p.x, m.pos.y-p.y ), shove, at, by, type );	// away from the one who struck it
			this.inflict( m, by, type );
			return defenceOf( m.kind, type ) != 'immune';
		}
		// What a blow of that type by by (or null) leaves on m (Inflicts), if it harmed it.
		inflict(m,by,type) {
			let name = Inflicts[type];
			if( !name || m.dead || m.down || ( by && allies( m, by ) ) || defenceOf( m.kind, type ) == 'immune' ) return;
			this.afflict( m, name, null, by );
		}
		// What a blow of that type is to a kind: vulnerable, immune, resistant or plain (defenceOf; Outcomes).
		defence(kind,type) { return defenceOf( kind, type ); }
		// m shrugs off a blow its kind is immune to: one that bobbles (Senses) bobbles its top, and one with a letsGo, unharmed
		// on its ceiling or up a wall, may let go all the same (both genuinely optional: the ooze's; a skeleton just stands it).
		shrug(m) {
			let sn = sensesOf( m.kind );
			if( sn.bobbles ) m.bobbleAt = gameTime();
			if( !sn.letsGo ) return;
			if( m.hang && Random.Play.randomFloat < sn.letsGo ) this.drop( m );
			else if( m.body.climb && Random.Play.randomFloat < sn.letsGo ) { m.body.leaveWall( m.body.pos, false ); m.path = null; }
		}
		// m's kind's Senses field f (a thrown spear spares bones: js/play.js, Hurled).
		trait(m,f) { return sensesOf( m.kind )[f]; }
		// A point on m's top, at random, in the world: the top of one of its shape's boxes (a fizz rises from it: js/combat.js).
		topPoint(m) {
			let boxes = Shapes[ shapeOf( m.kind ) ], [bx,by,bz,sx,sy,sz] = boxes[ floor( Random.True.randomFloat*boxes.length ) ];
			return toWorld( m, [ bx + sx*Random.True.randomFloat, by + sy*Random.True.randomFloat, (bz+sz)*m.stature ] );
		}
		// Its head box's middle, a world point; null for a shape with none (Heads). A Test Box aims there.
		headAt(m) {
			let head = Heads[ shapeOf( m.kind ) ];
			if( head === undefined ) throw new Error( 'Entities: the shape '+shapeOf( m.kind )+' has no entry in Heads (js/entities.js)' );
			if( head === null ) return null;
			let [bx,by,bz,sx,sy,sz] = Shapes[ shapeOf( m.kind ) ][head];
			return toWorld( m, [ bx+sx/2, by+sy/2, (bz+sz/2)*m.stature ] );
		}
		// Where the line from world point o along d (a unit vector) first meets m's shape, its boxes as
		// drawn, in its own frame: { t, head }, head whether the box is its head's or an eye's (Heads; a
		// shape with none, never), those a little wider all round (HeadNear); null if it passes them all,
		// having met only the wider box a tap names it within (onRay, TapWide: wide to be easy to hit).
		shapeOnRay(m,o,d) {
			let shape = shapeOf( m.kind ), head = Heads[shape], boxes = Shapes[shape];
			if( head === undefined ) throw new Error( 'Entities: the shape '+shape+' has no entry in Heads (js/entities.js): its head box, or null for none' );
			let [R,F,U] = basisOf( m ), lo = toLocal( m, o );
			let ld = [ d[0]*R[0] + d[1]*R[1] + d[2]*R[2], d[0]*F[0] + d[1]*F[1] + d[2]*F[2], d[0]*U[0] + d[1]*U[1] + d[2]*U[2] ];
			let best = null;
			for( let i=0 ; i<boxes.length ; ++i ) {
				let [bx,by,bz,sx,sy,sz,ci] = boxes[i], isHead = head !== null && ( i == head || ci == 1 ), pad = isHead ? HeadNear : 0;
				let lo3 = [ bx-pad, by-pad, bz*m.stature-pad ], hi3 = [ bx+sx+pad, by+sy+pad, (bz+sz)*m.stature+pad ];
				let t0 = 0, t1 = Infinity;
				for( let k=0 ; k<3 && t0 <= t1 ; ++k ) {
					if( ld[k] == 0 ) { if( lo[k] < lo3[k] || lo[k] > hi3[k] ) t0 = Infinity; continue; }
					let a = ( lo3[k]-lo[k] )/ld[k], b = ( hi3[k]-lo[k] )/ld[k];
					if( a > b ) { let q = a; a = b; b = q; }
					if( a > t0 ) t0 = a;
					if( b < t1 ) t1 = b;
				}
				if( t0 > t1 ) continue;
				if( !best || t0 < best.t - 1e-9 || ( t0 < best.t + 1e-9 && isHead ) ) best = { t: t0, head: isHead };
			}
			return best;
		}
		// m under condition name (Conditions) for its time from now (seconds, if its cause gives it: a
		// stagger's), times its kind's share (Senses, lasts), if its kind can be: stunned only with a head
		// (Heads) and not unstunned. Returns whether it took.
		// by: who gave it, if it harms (a fighter, or null, no one: a trap); left out, the player, whose salt and fire it was.
		afflict(m,name,seconds,by) {
			let c = Conditions[name];
			if( !c ) throw new Error( 'Entities.afflict: no condition "'+name+'" in Conditions (js/entities.js)' );
			let len = c.for === null ? seconds : c.for;
			if( !( len > 0 ) ) throw new Error( 'Entities.afflict: '+name+' for '+len+' s: its cause gives its time (Conditions, for null), or Conditions does' );
			if( ( c.head && Heads[ shapeOf( m.kind ) ] === null ) || ( c.spares && sensesOf( m.kind )[c.spares] ) || ( c.only && !sensesOf( m.kind )[c.only] ) ) return false;
			let lasts = sensesOf( m.kind ).lasts, share = lasts && lasts[name] ? lasts[name] : 1;	// genuinely optional: most kinds take each its full time
			let now = gameTime();
			if( c.wetness ) for( let i=0 ; i<Wetnesses.length ; ++i ) if( m.conditions[ Wetnesses[i] ] !== undefined ) delete m.conditions[ Wetnesses[i] ];	// the newest in place of the last
			m.conditions[name] = now + len*share;
			if( c.hurts ) {	// its harm to come, every so often over its time (hurtStep); again, it starts over, but for the hurt due next, so giving it again and again never puts that off
				m.hurting = m.hurting || {};
				let was = m.hurting[name];
				m.hurting[name] = { next: was ? was.next : now + c.hurts.every, left: Math.round( len*share / c.hurts.every ), by: by === undefined ? this.you : by };
			}
			if( c.fizz ) this.combatOf().fizz( m, len*share, c.fizz );
			if( c.aflame && !this.aflame.includes( m ) ) this.aflame.push( m );	// a flame drawn on it (js/flame.js), till it's out (aflameNow)
			if( c.stops ) { m.strike = null; if( m.perch ) this.perchOff( m ); }
			if( c.says ) this.play.notice( 'The '+m.kind+' '+c.says );
			return true;
		}
		// The harm a condition does over its time (Conditions, hurts), due by t: each by who gave it
		// (afflict), no knock, no burst (its fizz shows it).
		hurtStep(m,t) {
			for( let name in m.hurting ) {
				let h = m.hurting[name], c = Conditions[name];
				while( h.left > 0 && t >= h.next && !m.dead ) {
					this.harm( m, c.hurts.damage, atan2( m.pos.x-this.player.pos.x, m.pos.y-this.player.pos.y ), 0, null, h.by, c.hurts.type );
					h.left -= 1; h.next += c.hurts.every;
				}
				if( h.left <= 0 ) delete m.hurting[name];
			}
		}
		// A blow of m's blocked (tap), or a leap bounced off a shield (leapStep): it's staggered (Conditions)
		// for its form's stagger and recover (Attacks), stopped; a swing's arm, where the block stopped it
		// (arm, else null), sinks back to rest meanwhile (armNow).
		stagger(m,arm) {
			let a = blowOf( m.kind ), len = a.stagger + a.recover;
			m.armEase = arm ? { from: arm, t0: gameTime(), len: len } : null;
			this.afflict( m, 'staggered', len );
		}
		// Whether m is under condition name now; one past its time is gone.
		under(m,name,t) {
			let until = m.conditions[name];
			if( until === undefined ) return false;
			if( t < until ) return true;
			delete m.conditions[name];
			return false;
		}
		// Whether any condition on m stops it acting now (Conditions, stops).
		stopped(m,t) {
			for( let name in m.conditions ) if( this.under( m, name, t ) && Conditions[name].stops ) return true;
			return false;
		}
		// m touching fire (js/fire.js): harmed and hopped away along way, as a blow is, but by no one:
		// a beast panics, nothing grows angry.
		// type: what harmed it so (a trap's spears stab: js/traps.js).
		burned(m,damage,way,shove,at,type) {
			if( this.dried( m, at, type ) ) { if( shove && !m.hang ) this.knock( m, way, shove ); return; }	// thrown back all the same
			this.harm( m, damage, way, shove, at, null, type );
			this.inflict( m, null, type );
			if( type == 'burn' && !m.dead && this.oilOn( m, gameTime() ) ) this.ignite( m );	// soaked in oil, it catches
		}
		// The wetness m is soaked in now (Conditions, wetness), or null.
		soakedIn(m,t) {
			for( let i=0 ; i<Wetnesses.length ; ++i ) if( m.conditions[ Wetnesses[i] ] !== undefined && this.under( m, Wetnesses[i], t ) ) return Wetnesses[i];
			return null;
		}
		// The oil m is soaked in now, one that burns, or null.
		oilOn(m,t) { let name = this.soakedIn( m, t ); return name !== null && Conditions[name].wetness.burns !== null ? name : null; }
		// Whether m's wetness took this blow of that type whole (Conditions, wetness spares): then it's gone, and the hit's
		// dots are its own (DriedDots). It comes before what m's kind is to it (defenceOf).
		dried(m,at,type) {
			let name = this.soakedIn( m, gameTime() );
			if( name === null || Conditions[name].wetness.spares !== type ) return false;
			delete m.conditions[name];
			if( at ) this.combatOf().dots( at, DriedDots.color, DriedDots.size );
			return true;
		}
		// Each frame: m in a fluid to its chest is soaked in it (js/body.js, coatedBy); else of it, droplets fall from its top, of each
		// condition on it that drips (Conditions, drips).
		soakStep(m,t,here) {
			if( m.body.inFluid && !incorporealOf( m.kind ) ) {
				let coats = m.body.coatedBy();
				if( coats ) { this.afflict( m, coats ); return; }
			}
			if( !here || t < m.dripNext ) return;
			m.dripNext = t + DripEvery;
			let p = this.player.pos;
			if( hypot( m.pos.x-p.x, m.pos.y-p.y, m.pos.z-p.z ) > DripSeen ) return;
			for( let i=0 ; i<Dripping.length ; ++i ) {
				let name = Dripping[i];
				if( m.conditions[name] !== undefined && this.under( m, name, t ) ) this.combatOf().drip( this.topPoint( m ), m.pos, Conditions[name].drips );
			}
		}
		// m, soaked in oil (oilOn), touching fire (burned; js/fire.js, catches): it burns
		// (burning), the oil burnt off it.
		ignite(m) {
			let oil = this.oilOn( m, gameTime() );
			if( oil === null ) throw new Error( 'Entities.ignite: the '+m.kind+' is soaked in no oil to burn (Conditions, wetness)' );
			if( !this.afflict( m, 'burning', Conditions[oil].wetness.burns ) ) return false;
			delete m.conditions[oil];
			m.washLook = 0;
			if( m.wet && m.wet.why == 'oil' ) m.wet.why = 'fire';	// on its way to wash, lit: still to the water, to put it out
			// One that douses (Senses, douses) makes for water in reach; with none, it does as its kind does (OnFire).
			if( !m.wet && !( dousesOf( m.kind ) && this.toWater( m, 'fire' ) ) ) this.alight( m );
			return true;
		}
		// m burning, with no water to put it out in: as its kind does (OnFire). Its condition the while (rolling),
		// and the share of its burning's harm to come (burns: half, rolling); then, angers, it fights one.
		alight(m) {
			let f = onFireOf( m.kind ), t = gameTime();
			if( f.condition && m.conditions.burning > t ) this.afflict( m, f.condition, m.conditions.burning - t );
			let h = m.hurting && m.hurting.burning;
			if( h && f.burns != 1 ) h.left = Math.round( h.left*f.burns );
			if( f.angers ) this.angerOf( m, t, this.you );	// burning, it rages at the player (whoever lit it)
			m.bolt = null;
		}
		// m fights by (a fighter, the player so far: Entities.you): a beast panicked, run out of its running about; any other
		// angered (Ken: "maybe it will come for me"); never at an ally (Factions: the player's tap on a townsperson).
		angerOf(m,t,by) {
			if( !by ) throw new Error( 'Entities.angerOf: the '+m.kind+' angered at no one: say who (a fighter)' );
			let sn = sensesOf( m.kind );
			if( allies( m, by ) || m.down ) return;
			this.setFoe( m, by );
			let p = by.pos;
			m.seenAt = [ p.x, p.y, p.z ]; m.seenTime = t;
			if( sn.beast ) { m.hurt = true; m.panic = { dartUntil: t }; m.dart = null; }
			else m.angry = { at: null, calm: HitCalm };
		}
		// m's burning out (water over it, a flask of water broken on it): no flame, no harm to come, no rolling.
		burnOut(m) {
			delete m.conditions.burning; delete m.conditions.rolling;
			if( m.hurting ) delete m.hurting.burning;
			m.bolt = null;
		}
		// Water on m (Ken, 8 Dec 2026: "if water were to wash upon them the salt would be removed"): what
		// water takes off it, of names (Conditions): its burning out (burnOut), its salt washed off (and the
		// salt's fizz ends: js/combat.js, unfizz). Whether it took any.
		wash(m,names) {
			let t = gameTime(), took = false;
			for( let name of names ) {
				if( !this.under( m, name, t ) ) continue;
				took = true;
				if( name == 'burning' ) { this.burnOut( m ); continue; }
				delete m.conditions[name];
				if( m.hurting ) delete m.hurting[name];
				if( Conditions[name].fizz ) this.combatOf().unfizz( m );
			}
			return took;
		}

		// ---------- water (Ken, 8 Dec 2026; OnFire, above) ----------

		// Whether the block at world x,y,z (floats) is water (js/dataBlocks.js, washes).
		washesAt(x,y,z) { return !!this.world.getBlock( floor(x), floor(y), floor(z) ).washes; }
		// m makes for water to get under, why 'fire' (to put it out) or 'oil' (to wash it off): the nearest
		// in reach (waterFor), m.wet its errand: { why, phase: to (walking to its shore), in (in it, getting
		// in), out (getting out to a shore), shore, water, since, look }. Whether there was any.
		// deep: blocks deep it must be, at least (lurks), or undefined, any.
		toWater(m,why,deep) {
			if( incorporealOf( m.kind ) || m.hang || m.perch ) return false;
			let found = this.waterFor( m, deep );
			if( !found ) return false;
			m.wet = { why: why, phase: 'to', shore: found.shore, water: found.water, since: gameTime(), look: 0 };
			m.path = null;
			return true;
		}
		// The nearest water m can walk to within WaterReach blocks of its routes (and past what's in its way:
		// inTheWay): { shore: the place beside it (world floats, feet), water: the middle of its bottom }; null
		// if none. One with hands that doesn't swim takes only water it can walk out of again (Ken, d8:
		// "people don't drown themselves"): its bottom no more than a step under the shore.
		// Water at least deep blocks deep, if deep is given (lurks): one that wants it so needs no care to walk out.
		waterFor(m,deep) {
			let nav = m.nav, g = this.carving.grid;
			let here = nav.near( m.pos.x+g.x0, m.pos.y+g.y0, m.pos.z+g.z0 );
			if( here < 0 ) return null;
			let careful = !deep && handsOf( m.kind ) && !swimsOf( m.kind ), avoid = this.inTheWay( m );
			let steps = new Map( [ [ here, 0 ] ] ), queue = [ here ];
			for( let i=0 ; i<queue.length ; ++i ) {
				let p = queue[i], n = steps.get( p );
				if( !nav.hang[p] ) { let found = this.waterBeside( nav, p, careful, deep || 1 ); if( found ) return found; }
				if( n >= WaterReach ) continue;
				for( let k=nav.first[p] ; k<nav.first[p+1] ; ++k ) {
					let q = nav.to[k];
					if( steps.has( q ) || nav.passing( p, q, avoid ) === Infinity ) continue;
					steps.set( q, n+1 ); queue.push( q );
				}
			}
			return null;
		}
		// Water beside place p one can step into from it: level with its feet, or a block down with air over
		// it (a sunken pool, a channel); careful, only where its bottom is no lower than a step down; deep blocks deep at least.
		waterBeside(nav,p,careful,deep) {
			let [x,y,z] = nav.coords(p), g = this.carving.grid, w = this.world;
			let wx = x-g.x0, wy = y-g.y0, wz = z-g.z0;
			for( let c of Sides4 ) {
				let ax = wx+c.x, ay = wy+c.y, at = w.getBlock( ax, ay, wz );
				let top = at.washes ? wz : ( at.passable && !at.isFluid && w.getBlock( ax, ay, wz-1 ).washes ) ? wz-1 : null;
				if( top === null ) continue;
				let bottom = top;
				while( bottom > top - 64 && w.getBlock( ax, ay, bottom-1 ).washes ) bottom -= 1;
				if( careful && bottom < wz-1 ) continue;
				if( top - bottom + 1 < deep ) continue;
				return { shore: [ wx+0.5, wy+0.5, wz ], water: [ ax+0.5, ay+0.5, bottom ] };
			}
			return null;
		}
		// The nearest place out of the water within OutNear blocks of m (world floats, feet), or null.
		shoreNear(m) {
			let nav = m.nav, g = this.carving.grid, p = m.pos, best = null, far = Infinity;
			let bx = floor(p.x), by = floor(p.y), bz = floor(p.z+0.01);
			for( let dx=-OutNear ; dx<=OutNear ; ++dx ) for( let dy=-OutNear ; dy<=OutNear ; ++dy ) for( let dz=-1 ; dz<=2 ; ++dz ) {
				let x = bx+dx, y = by+dy, z = bz+dz;
				if( nav.placeAt( x+g.x0, y+g.y0, z+g.z0 ) < 0 || this.washesAt( x, y, z ) ) continue;
				let d = hypot( x+0.5-p.x, y+0.5-p.y ) + abs( z-p.z )*0.5;
				if( d < far ) { far = d; best = [ x+0.5, y+0.5, z ]; }
			}
			return best;
		}
		// Its Want, making for the water (toWater): to the shore at a run; out of time, or no way there, it
		// gives up, and burning, does as its kind does (alight).
		wetWant(m,want,t) {
			let wt = m.wet;
			if( t > wt.since + ToWaterFor || ( m.noPath && m.goalWas === wt.shore ) ) {
				m.wet = null;
				if( this.under( m, 'burning', t ) ) this.alight( m );
				return;
			}
			fill( want, 'goal', wt.shore ); fill( want, 'near', 0.3 ); fill( want, 'pace', 'run' );
			want.doing = want.doing || ( wt.why == 'oil' ? 'Off to wash the oil off' : wt.why == 'lurk' ? 'Making for the deep water' : 'Making for the water' );
		}
		// Its Want, burning with no water in reach, as its kind does (OnFire): bolting, a dash to a spot a
		// way off it, any way, then another; raging, at one.
		alightWant(m,want,t) {
			let f = onFireOf( m.kind );
			if( f.doing ) want.doing = want.doing || f.doing;
			if( f.dash ) {
				if( !m.bolt || m.arrived || m.noPath || t >= m.bolt.until ) {
					let s = f.dash.seconds;
					m.bolt = { spot: this.spotRound( m, [ m.pos.x, m.pos.y, m.pos.z ], f.dash.blocks, Random.Play.randomFloat*2*PI, true ), until: t + s[0] + Random.Play.randomFloat*(s[1]-s[0]) };
				}
				if( m.bolt.spot ) { fill( want, 'goal', m.bolt.spot ); fill( want, 'pace', 'run' ); }
			}
			if( f.angers && !f.condition && this.here ) {
				let p = this.player.pos;
				m.seenAt = [ p.x, p.y, p.z ]; m.seenTime = t;
				fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', nearOf( m.kind ) ); fill( want, 'pace', 'run' ); fill( want, 'face', [ p.x, p.y ] );
			}
		}
		// m in the water on its errand (m.wet, past walking to it): in, it goes to the middle of the water
		// and gets wholly under, crawling (one tall: Ken, "crouch to crawl if they can"), a swimmer diving;
		// wholly under, its fire is out; its oil is off once the water is at its chest (soakStep); then out, to the nearest
		// place out of the water, a swimmer swimming up and out, one that sinks walking the bottom.
		waterStep(m,dt,t) {
			let b = m.body, wt = m.wet, swims = swimsOf( m.kind ), tall = sizeOf( m.kind ) == 'tall';
			b.sprint = false; b.jump = false; b.pitch = 0;
			b.pace = ( sensesOf( m.kind ).speed || 1 ) * EntitySpeed.scale;	// as move's
			let burning = this.under( m, 'burning', t );
			if( wt.phase == 'in' ) {
				let dx = wt.water[0]-m.pos.x, dy = wt.water[1]-m.pos.y, d = hypot( dx, dy );
				let off = d > 0.15 ? this.turn( m, atan2( dx, dy ), dt ) : 0;
				b.forward = d > 0.2 && abs(off) < 0.8 ? 1 : 0;
				if( b.inFluid ) {
					if( tall ) b.crawl = true;
					if( swims ) { b.pitch = DiveLook; b.forward = max( b.forward, 0.4 ); }
				}
				let whole = b.inFluid && this.washesAt( m.pos.x, m.pos.y, m.pos.z + b.getHeadHeight() - 0.02 );
				if( whole && wt.why == 'fire' ) { if( burning ) this.wash( m, [ 'burning' ] ); this.outOf( m, t ); }
				else if( wt.why == 'oil' && !this.oilOn( m, t ) ) this.outOf( m, t );	// the water in its place (soakStep)
				else if( wt.why == 'fire' && !burning ) this.outOf( m, t );	// burnt out meanwhile
				else if( t > wt.since + UnderGiveUp ) { this.outOf( m, t ); if( burning ) this.alight( m ); }
				return;
			}
			// Out: to the nearest place out of the water, looked for again now and then.
			if( !wt.shore || t >= wt.look ) { wt.shore = this.shoreNear( m ) || wt.shore; wt.look = t + OutLook; }
			if( !wt.shore ) { b.forward = 0; return; }
			let dx = wt.shore[0]-m.pos.x, dy = wt.shore[1]-m.pos.y, d = hypot( dx, dy );
			let off = this.turn( m, atan2( dx, dy ), dt );
			b.forward = abs(off) < 0.8 ? 1 : 0.2;
			if( b.inFluid && swims ) { b.pitch = SurfaceLook; b.jump = b.atSurface && d < 1.6; }
			if( !b.inFluid ) {
				let g = this.carving.grid;
				if( m.nav.near( m.pos.x+g.x0, m.pos.y+g.y0, m.pos.z+g.z0 ) >= 0 && !this.washesAt( m.pos.x, m.pos.y, m.pos.z ) ) {
					m.wet = null; m.path = null; b.pitch = 0;
					if( tall ) b.crawl = false;
				}
			}
		}
		// m's errand in the water done, or given up: out of it now.
		outOf(m,t) {
			let wt = m.wet;
			wt.phase = 'out'; wt.look = 0; wt.since = t;
		}
		// m's breath (Senses, breathes), each frame: its head under water, it runs down, a bubble rising now and
		// then (Ken, 8 Dec 2026: "an occasional air bubble coming up to the surface floating above the surface
		// just a bit and then popping"); with none left it drowns, DrownHarm each DrownEvery. Out, it comes back.
		// Its feet in water, salt is washed off it (wash).
		breathe(m,dt,t) {
			let b = m.body;
			if( b.inFluid && this.washesAt( m.pos.x, m.pos.y, m.pos.z ) && m.conditions.salted !== undefined ) this.wash( m, [ 'salted' ] );
			if( !breathesOf( m.kind ) ) return;
			let under = b.inFluid && !b.atSurface;
			if( !under ) { m.air = min( AirFor, m.air + AirBack*dt ); return; }
			// A bubble for each second of breath it lets go (Ken, 9 Dec 2026: "each second underwater also releases a
			// bubble of air from the creature"), as a blow's lost seconds do (winded); with none left, none rise.
			let was = m.air;
			m.air = max( 0, m.air - dt );
			if( Math.ceil( m.air ) < Math.ceil( was ) ) this.bubbles( m, Math.ceil( was ) - Math.ceil( m.air ) );
			if( m.air <= 0 && t >= m.drownAt ) {
				m.drownAt = t + DrownEvery;
				this.harm( m, DrownHarm, Random.Play.randomFloat*2*PI, 0, null, null, 'suffocate' );
				if( m.dead ) this.play.notice( 'The '+m.kind+' drowned' );
			}
		}
		// A blow on m holding its breath under water (Ken, 8 Dec 2026: "loses that breath down to about 5
		// seconds. if they already had less, then they lose one second. when that happens you see a number of
		// bubbles rise up out of the water ... equal to one per second of breath lost").
		winded(m) {
			let b = m.body;
			if( !breathesOf( m.kind ) || incorporealOf( m.kind ) || !b.inFluid || b.atSurface ) return;
			let lost = m.air > Winded ? m.air - Winded : min( 1, m.air );
			m.air -= lost;
			if( lost > 0 ) this.bubbles( m, max( 1, Math.round( lost ) ) );
		}
		// n bubbles from m's head, up to the water's top (js/combat.js, bubbles).
		bubbles(m,n) {
			let b = m.body, p = m.pos, z = p.z + b.getEyeHeight(), top = floor( z );
			while( top < z + 64 && this.world.getBlock( floor(p.x), floor(p.y), top ).isFluid ) top += 1;
			this.combatOf().bubbles( [ p.x, p.y, z ], n, top );
		}
		// The entities burning now, a flame drawn on each (js/flame.js): those whose burning is over, or dead, leave.
		aflameNow(t) {
			let list = this.aflame;
			for( let i=list.length-1 ; i>=0 ; --i ) {
				let m = list[i], burning = false;
				for( let name in m.conditions ) if( Conditions[name].aflame && t < m.conditions[name] ) burning = true;
				if( m.dead || !burning ) list.splice( i, 1 );
			}
			return list;
		}
		// m harmed by damage, knocked shove blocks along way (radians, as yaw), bits bursting at at (null:
		// none, a harm that shows itself another way: salt's fizz);
		// by, who did it (a fighter: Entities.you, an entity), or null (drowning): one with a mind grows angry at it, and it's
		// seen; an ally's harm does no harm and angers not (Factions: the player's tap on a townsperson).
		// type, its damage type (js/itemKinds.js): what it is to m's kind says how much of it harms (defenceOf, Outcomes), and the dots
		// shown round at; one immune shrugs it off (shrug), neither hurt, woken nor angered.
		harm(m,damage,way,shove,at,by,type) {
			let sn = sensesOf( m.kind ), t = gameTime(), ally = !!by && allies( m, by ), byPlayer = !!by && !!by.you;	// byPlayer: the retreat's (Senses, retreats)
			let is = Outcomes[ defenceOf( m.kind, type ) ];
			if( at && is.dots && !ally ) this.combatOf().dots( at, is.dots.color, is.dots.size );
			if( !is.times ) { this.shrug( m ); return; }
			damage *= is.times;
			this.wake( m, 'blow' );	// asleep or eating, a blow breaks it off (Activities' wakes)
			m.lastBlow = way;
			if( !ally ) { m.hp -= damage; m.healNext = t + Healing.pause; }
			if( !ally && by && !by.you ) this.grudge( m, by );
			if( m.down ) return;	// lying disabled already: nothing more (Disables)
			if( m.hp <= 1e-9 && by && !by.you ) { if( at ) this.combatOf().burst( m, at, shownColorOf( m ) ); this.disable( m, by ); return; }	// an entity's blow: nobody dies
			if( m.hp <= 1e-9 ) { if( at ) this.combatOf().burst( m, at, shownColorOf( m ) ); this.die( m, way ); return; }
			if( m.hang ) { this.drop( m ); shove = 0; }	// harmed on its ceiling, it drops (Ken: "if harmed in any way it always drops"), straight down
			if( at && m.strike && !( m.strike.leap && m.strike.phase == 'knocked' ) && !holding( m ) ) m.strike = null;	// a blow breaks its own off, a condition's harm (at null) doesn't; a hold holds (Attacks.grab: "You must kill it")
			let retreats = byPlayer && sn.retreats && !m.body.inFluid;	// struck on land, back to the water (Senses, retreats)
			if( retreats ) this.retreat( m );
			if( shove ) this.knock( m, way, shove );
			if( !ally && !retreats ) {
				if( by ) { this.setFoe( m, by ); let p = by.pos; m.seenAt = [ p.x, p.y, p.z ]; m.seenTime = t; }	// it knows who: its foe now
				if( sn.beast ) { m.hurt = true; if( !m.panic && !( by && !by.you && against( m, by ) ) ) this.panicked( m, t ); }	// set on the one who struck it (a grudge, its prey), it fights, not panics
				else if( by ) m.angry = { at: null, calm: HitCalm };
			}
			if( at ) this.combatOf().burst( m, at, shownColorOf( m ) );	// in the colour it's drawn in now, angered or panicked
		}
		// m, struck on land, retreats (Senses, retreats): it lets go, forgets one, and makes for deep water, to wait there till
		// one is in the water (sense).
		retreat(m) {
			let was = holding( m );
			m.strike = null; m.retreat = true; m.seeing = false; m.seenAt = null; m.seenTime = -1e9; m.heardAt = null; m.heardTime = -1e9; m.angry = null; m.lurkLook = 0;
			if( was ) this.holds();
			if( !m.wet ) this.toWater( m, 'lurk', sensesOf( m.kind ).lurks );
		}
		// m knocked back blocks along way (radians, as yaw), times its kind's share (knockOf), as a hop
		// (Ken: "knock back should look like a hop and not like merely sliding"): its body hops, walls
		// stopping it; up a wall, it's knocked off; one with no body (a ghost) flies back along an arc.
		knock(m,way,blocks) {
			let k = blocks * knockOf( m.kind );
			if( !k ) return;	// an ooze: never knocked back
			if( m.perch ) this.perchOff( m );
			let dx = sin(way)*k, dy = cos(way)*k;
			if( incorporealOf( m.kind ) ) {
				let p = m.pos, t = gameTime();
				m.hopArc = { from: [ p.x, p.y, p.z ], to: [ p.x+dx, p.y+dy, p.z ], t0: t };
				return;
			}
			m.body.hop( dx, dy, KnockRise );
		}
		hopStep(m,t) {
			let h = m.hopArc, f = min( 1, (t - h.t0)/HopTime ), q = onArc( h.from, h.to, f, KnockRise );
			m.pos.x = q[0]; m.pos.y = q[1]; m.pos.z = q[2];
			if( f >= 1 ) m.hopArc = null;
		}
		// m dead, its last blow from way (away from it): its boxes fly apart (Ken: "toss those cubes,
		// plus a few extras, away from the last hit upon death, within a -60 to +60 arc, with a bit
		// of upward momentum"; js/combat.js, scatter), and what it leaves (a rat a food, a four-legged
		// beast two) lies where it fell; what it was eating drops there.
		die(m,way) {
			let sn = sensesOf( m.kind );
			m.dead = true;
			let boxes = this.boxesOf( m ), mid = toWorld( m, [ 0, 0, ShapeTop[ shapeOf( m.kind ) ]*m.stature*0.5 ] );
			this.combatOf().scatter( boxes, way, mid, shownColorOf( m ) );
			let at = [ m.pos.x, m.pos.y, m.pos.z ];
			if( m.doing && m.doing.thing ) m.doing.thing.at = at.slice();	// what it was eating drops where it fell
			m.doing = null;
			if( sn.leaves ) this.play.putDown( this.play.thing( sn.leaves.name, sn.leaves.count ), at );
			this.play.dropStuckIn( m );	// spears stuck in it fall where it was (js/play.js, stickIn)
			this.play.notice( 'The '+m.kind+' is dead' );
			if( importantOf( m ) ) {	// it leaves a memorial where it fell, of its size (Important, Bulk; js/play.js, memorialFor)
				if( !BulkOf[m.kind] ) throw new Error( 'Entities.die: the '+m.kind+' is important but has no size in Bulk (small, medium, large)' );
				let job = m.person ? this.personOf( m ).job : null;	// an adult no venue hired has none (js/town.js, hire)
				let who = m.name ? m.name : m.person ? ( job ? 'the '+job : 'a townsperson' ) : 'the '+m.kind;
				this.play.memorialFor( BulkOf[m.kind], who, at );
			}
		}
		// A fall's harm (its body's falls: js/body.js), as it lands.
		fell(m) {
			let b = m.body;
			if( b.falls == m.falls ) return;
			m.falls = b.falls;
			let hurt = fallHurt( m.kind, b.lastDrop );
			if( !hurt ) return;
			m.hp -= hurt;
			if( m.hp <= 1e-9 ) this.die( m, Random.Play.randomFloat*2*PI );
		}
		// m's blow lands on its foe (m.foe), from way (radians, as yaw: toward it). On the player (Entities.you): its damage off
		// one's hp (js/play.js, hurt; Ken, 8 Dec 2026: "all monsters now do one damage on hit"), a hop
		// back its knock (Ken: "monster hitting player knocks player back about a square"), unless one
		// hangs on a wall, and the bigger shake. A blow whose downs names its size knocks one down to a
		// crawl, to stand up from as usual; its says, else. A shield held toward it (js/play.js, Bulky,
		// shieldFor) takes its share of the damage and the knock, "Thud!", and knocks no one down.
		// Returns the shield that met it, or null.
		hit(m,way) {
			if( !m.foe.you ) {	// an entity: struck as by the player's weapon, its knock the blow's (Ken: "any entity can fight any other")
				let f = m.foe, blow = blowOf( m.kind );
				this.struck( f, blow.damage*mightOf( m ), blow.knock*PlayerKnock, [ f.pos.x, f.pos.y, f.pos.z + ShapeTop[ shapeOf( f.kind ) ]*f.stature*0.6 ], m, blow.type );
				return null;
			}
			let pb = m.foe.body, blow = blowOf( m.kind ), shield = this.play.shieldFor( way + PI );	// the blow comes from the far side of way
			let share = shield ? 1 - shield.takes : 1, down = !shield && !!blow.downs[ sizeOf( m.kind ) ];
			if( shield ) { this.play.sound( 'Thud' ); this.play.shieldStruck( blow.damage + blow.knock ); }	// it shivers, as big as the blow
			if( share <= 0 ) return shield;	// the shield takes it all (a door)
			this.combatOf().struck();
			if( !pb.climb && blow.knock ) pb.hop( sin(way)*PlayerKnock*blow.knock*share, cos(way)*PlayerKnock*blow.knock*share, KnockRise*share );
			if( down ) this.play.forceCrawl( 'Knocked down by the '+m.kind+'!' );	// what's held dropped
			else this.play.notice( blow.says+' the '+m.kind+'!' );
			this.play.hurt( blow.damage*share );
			this.play.inflicted( blow.type );
			if( m.conditions.burning > gameTime() && onFireOf( m.kind ).scorches ) this.play.fire.scorch( way );	// its blow, alight, burns too
			return shield;
		}
		// m fights f now (a fighter): what it saw and heard of its last foe forgotten, its blow broken off (a new foe).
		setFoe(m,f) {
			if( m.foe === f ) return;
			if( !f ) throw new Error( 'Entities.setFoe: the '+m.kind+'\'s foe is none: the player (Entities.you) is the least' );
			m.foe = f; m.seeing = false; m.seenAt = null; m.seenTime = -1e9; m.heardAt = null; m.heardTime = -1e9;
			if( m.strike && !holding( m ) && !( m.strike.leap && m.strike.phase == 'knocked' ) ) m.strike = null;
		}
		// m brought to zero by by's blow (Disables): it lies prone, still, its blow and its errands broken off, and those
		// who fought it look for another (chooseFoe).
		disable(m,by) {
			let row = Disables[ m.leader ? 'follower' : 'creature' ];
			m.hp = 0; m.strike = null; m.angry = null; m.panic = null; m.sweep = null;
			if( m.perch ) this.perchOff( m );
			if( m.doing ) this.end( m, 'blow' );
			m.down = { row: row, by: by, since: gameTime(), hours: clock.time, lift: m.lift };
			m.lift = 0;	// a flier falls (Ken: "knocks it from the sky")
			for( let o of this.list ) if( o.foe === m ) { this.setFoe( o, this.you ); o.panic = null; o.angry = null; o.dart = null; }	// the fight's over: calm, till it finds another
			this.play.notice( 'The '+m.kind+' is down' );
			// Its hunter feeds on it, there (Ken, 16 Dec 2026: "the night hawk feeds for a normal duration"), and isn't hungry
			// again till its hunger's hours are past (Natures).
			if( by && !by.you && hungryNow( by ) && preyRank( by, m ) >= 0 ) {
				if( flying( by ) || sensesOf( by.kind ).soars ) this.landBy( by, m );	// a flier comes down onto it
				this.begin( by, Activity.Activities.eat, { until: gameTime() + ( sensesOf( by.kind ).eatFor || EatTime ), thing: null, by: 'want', on: null } );
				by.hungryAt = clock.time + natureOf( by ).hunger;
				by.body.yaw = atan2( m.pos.x-by.pos.x, m.pos.y-by.pos.y );
				if( natureOf( by ).sated == 'retire' ) by.retired = true;	// once it has eaten (Natures, sated)
			}
		}
		// Flier m comes down beside prey on the floor, to feed: on the first open block round it, else on it.
		landBy(m,prey) {
			let b = m.body, p = prey.pos;
			m.lift = 0; m.strike = null; m.sweep = null; m.level = null; m.flight = null; m.pend = null;	// on the floor: it climbs back after (flyTo)
			for( let c of Compass ) if( b.boxFree( p.x + c.x*0.5, p.y + c.y*0.5, p.z, 0.6 ) ) { b.pos.x = p.x + c.x*0.5; b.pos.y = p.y + c.y*0.5; b.pos.z = p.z; return; }
			b.pos.x = p.x; b.pos.y = p.y; b.pos.z = p.z;
		}
		// m remembers f harmed it (grudgeOf), GrudgeHours from now; those long past forgotten.
		grudge(m,f) {
			for( let i = m.grudges.length-1; i >= 0; --i ) if( m.grudges[i].of === f || clock.time >= m.grudges[i].until ) m.grudges.splice( i, 1 );
			m.grudges.push( { of: f, until: clock.time + GrudgeHours } );
		}
		// What one of m's faction is called (Factions, one): a tap names it (js/play.js, tapName).
		factionName(m) { return Factions[ factionOf( m ) ].one; }
		// m disabled, each frame: it falls and lies where it lands; its time up (and, a follower's, no danger near: dangerNow),
		// it gets up, whole, or to heal.
		downStep(m,dt,t) {
			let d = m.down, row = d.row;
			m.body.forward = 0;
			if( !incorporealOf( m.kind ) ) { m.body.update(); this.fell( m ); if( !m.dead ) this.breathe( m, dt, t ); }
			if( m.dead ) return;
			let over = row.in == 'hours' ? clock.time >= d.hours + row.least : t >= d.since + row.least;
			if( !over || ( row.safe && this.dangerNow() ) ) return;
			m.down = null;
			if( row.whole ) m.hp = hpOf( m.kind );
			else m.healNext = t + Healing.every;	// it heals from now (Healing), its first pulse a beat after it stands
			this.play.notice( 'The '+m.kind+' gets up' );
		}
		// Whether danger is near (Ken, d4: "no creature with yellow or red alert marks due to the player and followers"): any
		// entity showing its Alarm Marks (alarmMarkOf) toward the player or a follower.
		dangerNow() {
			for( let o of this.list ) if( !o.dead && !o.down && alarmMarkOf( o ) && ( o.foe.you || o.foe.leader ) && ( o.seenAt || o.heardAt ) ) return true;	// due to them: it knows of its foe
			return false;
		}
		// The prey m knows of (Ken, 17 Dec 2026, P4: hunting a shared behaviour): the most wanted (preyRank), then nearest to from
		// (world [x,y,z]), within range blocks, not down; null if none, or it isn't hungry. What it would go looking for: a
		// hunter knows where its prey keeps (a hawk the town's pen), as it knows its own ground.
		preyKnown(m,from,range) {
			if( !hungryNow( m ) || m.retired ) return null;
			let best = null, bestD = Infinity, bestRank = Infinity;
			for( let o of this.list ) {
				if( o === m || o.dead || o.down ) continue;
				let rank = preyRank( m, o );
				if( rank < 0 || rank > bestRank ) continue;
				let d = hypot( o.pos.x-from[0], o.pos.y-from[1], o.pos.z-from[2] );
				if( d > range || ( rank == bestRank && d >= bestD ) ) continue;
				best = o; bestD = d; bestRank = rank;
			}
			return best;
		}
		// Fear (Ken, 16 Dec 2026: "some conditions, like fear, might remember who they're afraid of separate from who their foe
		// is"): one with a mind that perceives a hunter after it (its foe, hostile, and it its prey: preyRank) fears it FearFor
		// seconds from the last it perceived it, and runs from it (Intents, afraid), whoever its own foe is.
		fears(m,t) {
			if( m.fear && ( t >= m.fear.until || m.fear.of.dead || m.fear.of.down ) ) m.fear = null;
			if( !sensesOf( m.kind ).mind ) return;
			for( let o of this.list ) {
				if( o.foe !== m || o.dead || o.down || !hostileNow( o ) || preyRank( o, m ) < 0 || !this.perceive( m, o, t ) ) continue;
				m.fear = { of: o, until: t + FearFor, refuge: m.fear && m.fear.of === o ? m.fear.refuge : this.refugeOf( m ) };
				return;
			}
		}
		// Where m runs to, afraid (Ken, 16 Dec 2026: townsfolk "flee home"): a spot in its home, if it has one (a town's
		// person: js/town.js, households), else null: it runs away from what it fears (Intents, afraid).
		refugeOf(m) {
			if( !m.person ) return null;	// genuinely optional: only a town's people have a home of their own
			let r = new Random.PseudoGenerator(); r.seed( mixSeed( this.carving.story.seed, 'refuge', m.person.h, m.person.p ) );
			return this.activitySpot( m, this.personOf( m ).home, Activity.Activities.sleep, r ).at;
		}
		// m's foe chosen (think), each ThinkEvery (Ken, 17 Dec 2026: "it need only detect whether its foe is dead, disabled, or
		// sufficiently incapacitated to switch targets"; "it picks the nearest one it can perceive"). It keeps a foe it's engaged
		// with: an entity till it's dead or down, the player while it knows where one is (seenAt, heardAt). Else, the nearest
		// fighter it fights on sight (fightsOnSight) that it perceives (perceive: any of its senses), the player among them; an
		// entity only within FightNear of the player (Ken: "it's much more fun and interesting for the player to come upon a fight
		// in progress rather than always walking up and finding defeated entities"). None such, its foe is the player, as ever.
		chooseFoe(m,t) {
			let f = m.foe, engaged = f.you ? !!( m.seenAt || m.heardAt ) : !f.dead && !f.down;
			// Hunting a prey less wanted than some (preyRank over 0: a hawk after a man), it would take a more wanted one it
			// perceives (Ken, d5: "hawks take chickens before people"); any other foe it's engaged with, it keeps.
			let less = engaged && !f.you && hungryNow( m ) ? preyRank( m, f ) : -1;
			if( engaged && less <= 0 ) return;
			if( !engaged && !f.you ) this.setFoe( m, this.you );	// its foe gone: the player, till it finds another
			if( busyNow( m ) || m.panic ) return;
			let pp = this.player.pos;
			if( hypot( pp.x-m.pos.x, pp.y-m.pos.y, pp.z-m.pos.z ) > FightNear ) return;
			let best = null, bestD = Infinity, bestRank = less > 0 ? less - 1 : Infinity, sn = sensesOf( m.kind );	// rank: a prey's (preyRank), the most wanted first; a foe's 0
			let reach = max( sn.sight + LightSeen, HearSprint*sn.hear, sn.life || 0, MuffledHear );	// past this, no sense of its reaches
			if( less <= 0 && this.fightsOnSight( m, this.you ) && this.perceive( m, this.you, t ) ) { bestD = hypot( pp.x-m.pos.x, pp.y-m.pos.y, pp.z-m.pos.z ); bestRank = 0; }
			for( let o of this.list ) {
				if( o === m || o.dead || o.down ) continue;
				let d = hypot( o.pos.x-m.pos.x, o.pos.y-m.pos.y, o.pos.z-m.pos.z ), rank = max( 0, preyRank( m, o ) );
				if( rank > bestRank || ( rank == bestRank && d >= bestD ) || d > reach || !this.fightsOnSight( m, o ) || !this.perceive( m, o, t ) ) continue;
				best = o; bestD = d; bestRank = rank;
			}
			if( best ) this.setFoe( m, best );
		}
		// Whether m fights f on sight: its blow one dealt to f (Attacks, onEntities), and it's against f (against).
		fightsOnSight(m,f) {
			if( !f.you ) { let form = attackOf( m.kind ); if( !form || !Attacks[form].onEntities ) return false; }	// its blow is the player's only
			return against( m, f );
		}
		// m's foe harmed by damage, with no blow (a hold's bites, a latch's drinking): the player's hp (js/play.js, hurt), or an
		// entity's (harm, by m).
		hurtFoe(m,damage) {
			if( !m.foe.you ) { this.harm( m.foe, damage, atan2( m.foe.pos.x-m.pos.x, m.foe.pos.y-m.pos.y ), 0, null, m, blowOf( m.kind ).type ); return; }
			this.play.hurt( damage );
		}
		// Its boxes as drawn now, in the world: [ { c, h, yaw, color } ], each box's middle, half its
		// sides, its turn, and colour (EntityDraw's, unlit), its arm too: what flies apart (die).
		boxesOf(m) {
			let shape = shapeOf( m.kind ), out = [], yaw = m.body.yaw, pal = paletteOf( m );
			for( let [bx,by,bz,sx,sy,sz,ci] of Shapes[shape] ) {
				let col = pal[ci].slice();
				out.push( { c: toWorld( m, [ bx+sx/2, by+sy/2, ( bz+sz/2 )*m.stature ] ), h: [ sx/2, sy/2, sz*m.stature/2 ], yaw: yaw, color: col } );
			}
			let arm = Arms[shape];
			if( arm ) {
				let sh = shoulderOf( m, arm );
				let sleeve = arm.length - Hand;
				for( let x of [ sh[0], -sh[0] ] ) {	// both arms, the left mirrored
					out.push( { c: toWorld( m, [ x, sh[1]+0.05, sh[2]-sleeve/2 ] ), h: [ 0.07, 0.07, sleeve/2 ], yaw: yaw, color: pal[3].map( v => v*0.7 ) } );	// its sleeve: its shirt (unclothed, its own)
					out.push( { c: toWorld( m, [ x, sh[1]+0.05, sh[2]-sleeve-Hand/2 ] ), h: [ 0.07, 0.07, Hand/2 ], yaw: yaw, color: pal[0].map( v => v*0.7 ) } );	// its hand, its skin
				}
				let sign = Factions[ factionOf( m ) ].sign;
				if( sign ) out.push( { c: toWorld( m, [ -sh[0], sh[1]+0.05, sh[2]-0.16 ] ), h: [ 0.085, 0.085, 0.045 ], yaw: yaw, color: sign.color.slice() } );	// its faction's band, round its upper left arm (Factions, sign)
			}
			return out;
		}

		// A blow's step each frame, by its form.
		strikeStep(m,t) {
			let f = m.strike.form;
			if( f == 'swing' ) this.blow( m, t );
			else if( f == 'leap' ) this.leapStep( m, t );
			else if( f == 'chomp' ) this.chompStep( m, t );
			else if( f == 'grab' ) this.grabStep( m, t );
			else if( f == 'lunge' ) this.lungeStep( m, t );
			else if( f == 'latch' ) this.latchStep( m, t );
			else if( f == 'swoop' ) this.swoopStep( m, t );
			else if( f == 'charge' ) this.chargeStep( m, t );
			else throw new Error( 'Entities: a '+m.kind+'\'s blow has no form it steps ('+f+')' );
		}
		// A chomp, phase to phase (Ken: "they vibrate then dart in (tap them during the vibration to
		// block)"): it shivers (drawn shaking: EntityDraw), darts at one along a low arc to just
		// before one, and back a little; one still there is bitten. A tap on it while it shivers
		// blocks it (tap): it staggers.
		chompStep(m,t) {
			let k = m.strike, b = m.body, p = m.foe.body.pos;
			let a = blowOf( m.kind ), len = a[ k.phase ];
			let f = min( 1, (t - k.t0)/len );
			let put = (q) => { b.pos.x = q[0]; b.pos.y = q[1]; b.pos.z = q[2]; b.velocity.x = 0; b.velocity.y = 0; b.velocity.z = 0; b.lastUpdate = null; };
			if( k.phase == 'dart' ) put( onArc( k.from, k.to, f, a.hop ) );
			if( k.phase == 'back' ) put( onArc( k.to, k.back, f, a.hop ) );
			if( f < 1 ) return;
			if( k.phase == 'shiver' ) {
				let dx = p.x-m.pos.x, dy = p.y-m.pos.y, d = max( 0.01, hypot( dx, dy ) ), stop = 2*Radius + 0.05;
				let to = [ m.pos.x + dx/d*max( 0, d-stop ), m.pos.y + dy/d*max( 0, d-stop ), m.pos.z ];
				if( !b.boxFree( to[0], to[1], to[2]+0.01, 0.8 ) ) to = [ m.pos.x, m.pos.y, m.pos.z ];
				m.strike = { form: 'chomp', phase: 'dart', t0: t, from: [ m.pos.x, m.pos.y, m.pos.z ], to: to };
				return;
			}
			if( k.phase == 'dart' ) {
				let dx = p.x-k.to[0], dy = p.y-k.to[1];
				if( hypot( dx, dy ) < 2*Radius + blowOf( m.kind ).bite && abs( p.z-k.to[2] ) < 1.2 ) {
					this.hit( m, atan2( k.to[0]-k.from[0], k.to[1]-k.from[1] ) );
					m.calmUntil = t + Calm;
				}
				let back = [ k.to[0] + (k.from[0]-k.to[0])*0.5, k.to[1] + (k.from[1]-k.to[1])*0.5, k.from[2] ];
				m.strike = { form: 'chomp', phase: 'back', t0: t, to: k.to, back: b.boxFree( back[0], back[1], back[2]+0.01, 0.8 ) ? back : k.to };
				return;
			}
			if( k.phase == 'back' ) { m.strike = { form: 'chomp', phase: 'recover', t0: t }; return; }
			m.strike = null;
		}
		// A flier's lift (Flight): aloft (up true), under its kind's least and moving, it climbs toward
		// it, climb blocks a second, as far as the ceiling over it lets it; else it keeps its height,
		// but never into the ceiling; stunned (up false), it falls to its feet, ever faster.
		liftStep(m,dt,up) {
			if( !up ) { m.liftFall += Flight.fall*dt; m.lift = max( 0, m.lift - m.liftFall*dt ); if( m.lift == 0 ) m.liftFall = 0; return; }
			m.liftFall = 0;
			let x = floor( m.pos.x ), y = floor( m.pos.y ), z = floor( m.pos.z + 0.01 ), least = sensesOf( m.kind ).minAltitude;
			let clear = 0;	// blocks free over its feet's block's floor, as far as its height now or its least needs
			while( clear < max( least, m.lift ) + 2 && !m.body.isSolid( x, y, z+clear ) ) clear += 1;
			let most = max( 0, z + clear - m.pos.z - ShapeTop[ shapeOf( m.kind ) ]*m.stature - Flight.room );
			let moving = m.body.forward > 0 || hypot( m.body.velocity.x, m.body.velocity.y ) > 0.2 || !!m.strike;
			if( m.lift > most ) m.lift = most;
			else if( moving && m.lift < least ) m.lift = min( most, least, m.lift + Flight.climb*dt );
		}
		// Its yaw in a charge's feint, from the way it faces one (k.yaw): to the left its turn, then
		// across to the right as far, then back.
		feintYaw(m,t) {
			let blow = blowOf( m.kind ), k = m.strike, s = t - k.t0 - blow.halt, [a,b,c] = blow.feint;
			if( s < 0 ) return k.yaw;	// halted, facing one
			let off = s < a ? -s/a : s < a+b ? -1 + 2*(s-a)/b : s < a+b+c ? 1 - (s-a-b)/c : 0;
			return k.yaw + off*blow.turn*PI/180;
		}
		// A charge, phase to phase (Ken: "a charge, which makes them turn left 30 degrees, then right
		// 30 degrees, then run at you at twice their normal move. if they miss they continue two
		// blocks past you, or to a wall"): its feint, then its run (chargeRun), then it recovers.
		chargeStep(m,t) {
			let k = m.strike, p = m.foe.body.pos;
			if( k.phase == 'feint' ) {
				let feint = blowOf( m.kind ).feint;
				if( t - k.t0 < blowOf( m.kind ).halt + feint[0] + feint[1] + feint[2] ) return;
				let dx = p.x-m.pos.x, dy = p.y-m.pos.y, d = max( 0.01, hypot( dx, dy ) );
				m.strike = { form: 'charge', phase: 'run', t0: t, yaw: atan2( dx, dy ), from: [ m.pos.x, m.pos.y ], far: d + blowOf( m.kind ).past, last: [ m.pos.x, m.pos.y ], movedAt: t };
				m.body.yaw = m.strike.yaw;
				return;
			}
			if( k.phase == 'recover' && t - k.t0 >= blowOf( m.kind ).recover ) m.strike = null;
		}
		// Its run, each frame instead of its Want: straight on the way it set out, at its blow's times
		// its speed, till it's past blocks past where one was, stopped (a wall), or most s.
		// Meeting one, it hits, and stops.
		chargeRun(m,t) {
			let k = m.strike, b = m.body, p = m.foe.body.pos, blow = blowOf( m.kind );
			b.yaw = k.yaw; b.pitch = 0; b.forward = 1; b.sprint = false;
			b.pace = blow.times * ( sensesOf( m.kind ).speed || 1 ) * EntitySpeed.scale;
			let ux = sin( k.yaw ), uy = cos( k.yaw );
			let gone = ( m.pos.x-k.from[0] )*ux + ( m.pos.y-k.from[1] )*uy;
			if( hypot( m.pos.x-k.last[0], m.pos.y-k.last[1] ) > 0.05 ) { k.last = [ m.pos.x, m.pos.y ]; k.movedAt = t; }
			let hit = hypot( p.x-m.pos.x, p.y-m.pos.y ) < 2*Radius + blow.bite && abs( p.z-m.pos.z ) < 1.2;
			if( hit ) this.hit( m, k.yaw );
			if( hit || gone >= k.far || t - k.movedAt > blow.stuck || t - k.t0 > blow.most ) {
				b.forward = 0;
				m.strike = { form: 'charge', phase: 'recover', t0: t };
				if( hit ) m.calmUntil = t + Calm;
			}
		}

		// ---------- the ceiling (Senses, ceiling: the ooze's; Ken, 7 Dec 2026) ----------

		// Up on the ceiling over where it stands: the underside of the first block over it it can't
		// pass through, its feet there (drawn hanging down: basisOf), still.
		hangUp(m) {
			let w = this.world, x = floor( m.pos.x ), y = floor( m.pos.y ), z0 = floor( m.pos.z + 0.01 );
			for( let z = z0 ; z < z0 + CeilingLook ; ++z ) {
				let b = w.getBlock( x, y, z );
				if( b.passable && !b.isFluid ) continue;
				m.hang = { top: z };
				m.pos.z = z;
				m.body.velocity.x = m.body.velocity.y = m.body.velocity.z = 0; m.body.lastUpdate = null;
				return;
			}
			throw new Error( 'Entities: a '+m.kind+' starts on the ceiling (Senses, ceiling), but there is none within '+CeilingLook+' blocks over ('+x+','+y+','+z0+')' );
		}
		// Each frame on the ceiling: one under it, with its ceiling near over one's feet, and it drops
		// on one; higher, one looking toward where it would land, at least ahead off and in sight.
		hangStep(m) {
			let c = sensesOf( m.kind ).ceiling, pb = m.foe.body, p = pb.pos;
			let dx = m.pos.x - p.x, dy = m.pos.y - p.y, along = hypot( dx, dy );
			// Onto one (the cave lamprey's: onto): it drops the moment one is under it, within ahead along the ground.
			if( c.onto ) { if( along < c.ahead && this.clear( p.x, p.y, p.z + pb.getEyeHeight(), m.pos.x, m.pos.y, m.pos.z - 0.3 ) ) this.drop( m ); return; }
			if( m.pos.z - p.z <= c.near ) { if( along < 2*Radius ) this.drop( m ); return; }
			if( along < c.ahead ) return;
			let landZ = this.landBelow( m ), eye = p.z + pb.getEyeHeight();
			let to = [ dx, dy, ( m.pos.z + landZ )/2 - eye ], n = hypot( ...to );	// the middle of its fall
			let look = [ sin( pb.yaw )*cos( pb.pitch ), cos( pb.yaw )*cos( pb.pitch ), sin( pb.pitch ) ];
			if( ( to[0]*look[0] + to[1]*look[1] + to[2]*look[2] )/n < cos( c.look*PI/180 ) ) return;
			if( !this.clear( p.x, p.y, eye, m.pos.x, m.pos.y, landZ + 0.5 ) ) return;
			this.drop( m );
		}
		// Where one dropping from its ceiling lands: the top of the first block under it it can't pass through.
		landBelow(m) {
			let w = this.world, x = floor( m.pos.x ), y = floor( m.pos.y );
			for( let z = m.hang.top - 1 ; z > m.hang.top - CeilingLook ; --z ) { let b = w.getBlock( x, y, z ); if( !b.passable || b.isFluid ) return z + 1; }
			throw new Error( 'Entities: a '+m.kind+' on the ceiling over ('+x+','+y+') has no floor within '+CeilingLook+' blocks under it' );
		}
		// Off its ceiling, falling (its body: js/body.js), its sound heard.
		drop(m) {
			let b = m.body;
			m.hang = null;
			m.pos.z -= m.body.getHeadHeight()*m.stature + 0.05;	// its body's top just under where it hung
			b.velocity.x = b.velocity.y = b.velocity.z = 0; b.lastUpdate = null; b.onGround = false;
			this.play.sound( sensesOf( m.kind ).ceiling.says );
		}

		// ---------- a spider's perch (Ken: "spiders can climb like the player does ... prefer to wait four blocks up") ----------

		// A wall near m (within its perch's look along the ground, a place on its Nav at its level or a
		// block either way) with its perch's up blocks of solid wall up from its floor, and air before it as high:
		// the nearest. { stand: where it stands at the wall's foot (world floats), n: the step into
		// the wall }, or null.
		perchSpot(m) {
			let nav = m.nav, g = this.carving.grid, w = this.world, best = null, bestD = Infinity, { up, look } = perchOf( m.kind );
			let fx = floor( m.pos.x ), fy = floor( m.pos.y ), fz = floor( m.pos.z+0.01 );
			for( let x=fx-look ; x<=fx+look ; ++x ) for( let y=fy-look ; y<=fy+look ; ++y ) for( let dz=-1 ; dz<=1 ; ++dz ) {
				let z = fz+dz;
				if( nav.placeAt( x+g.x0, y+g.y0, z+g.z0 ) < 0 ) continue;
				let d = hypot( x+0.5-m.pos.x, y+0.5-m.pos.y );
				if( d >= bestD ) continue;
				for( let n of Sides4 ) {
					let ok = true;
					for( let k=0 ; k<=up && ok ; ++k ) {
						let wall = w.getBlock( x+n.x, y+n.y, z+k ), air = w.getBlock( x, y, z+k );
						ok = !wall.passable && !wall.transparent && air.passable && !air.isFluid;
					}
					if( ok ) { best = { stand: [ x+0.5, y+0.5, z ], n: { x: n.x, y: n.y } }; bestD = d; break; }
				}
			}
			return best;
		}
		// At its wall's foot: it takes hold and climbs (perchStep), facing out from the wall, as it sees.
		perchUp(m,t) {
			let s = m.perchSpot, b = m.body;
			m.perch = { n: s.n, stand: s.stand.slice(), top: s.stand[2] + perchOf( m.kind ).up, phase: 'climb' };
			m.pos.x = s.stand[0] + s.n.x*0.45; m.pos.y = s.stand[1] + s.n.y*0.45;
			b.velocity.x = b.velocity.y = b.velocity.z = 0; b.lastUpdate = null; b.forward = 0;
			b.yaw = atan2( -s.n.x, -s.n.y );
			m.perchSpot = null;
		}
		// Up its wall: climbing to its perch, at its perch's climb of its walk; there, it waits; one gone from
		// its mind (not seen in RememberSeen) or no longer hostile, it lets go and drops (perchOff).
		perchStep(m,dt,t) {
			let c = m.perch, b = m.body;
			b.lastUpdate = null;
			if( c.phase == 'climb' ) {
				m.pos.z = min( c.top, m.pos.z + b.walkSpeed()*( sensesOf( m.kind ).speed || 1 )*EntitySpeed.scale*perchOf( m.kind ).climb*dt );
				if( m.pos.z >= c.top ) c.phase = 'wait';
			}
			if( m.strike ) return;	// readying its leap
			if( !hostileNow(m) || t - m.seenTime > RememberSeen ) this.perchOff( m );
		}
		// Off the wall: back over its foot's column, to fall from there (its body: js/body.js).
		perchOff(m) {
			let c = m.perch, b = m.body;
			m.perch = null;
			m.pos.x = c.stand[0]; m.pos.y = c.stand[1];
			b.velocity.x = b.velocity.y = b.velocity.z = 0; b.lastUpdate = null; b.leap = null;
		}

		// ---------- its blow ----------

		// A blow from phase to phase: readied, swept, then back to rest; at the sweep's end, if not
		// blocked, it lands on one still in reach before it.
		blow(m,t) {
			let k = m.strike, p = m.foe.body.pos;
			let a = blowOf( m.kind ), len = a[ k.phase ];
			if( t - k.t0 < len ) return;
			if( k.phase == 'ready' ) { m.strike = { form: 'swing', phase: 'sweep', t0: t }; return; }
			if( k.phase == 'sweep' ) {
				let dx = p.x-m.pos.x, dy = p.y-m.pos.y, d = hypot( dx, dy );
				let ahead = ( dx*sin( m.body.yaw ) + dy*cos( m.body.yaw ) ) / max( d, 0.01 );
				if( d < StrikeReach + 0.3 && abs( p.z-m.pos.z ) < 1.5 && ahead > 0.3 ) {
					this.hit( m, atan2( dx, dy ) );
					m.calmUntil = t + Calm;
				}
				m.strike = { form: 'swing', phase: 'recover', t0: t, from: armAt(1) };
				return;
			}
			m.strike = null;
		}
		// A grab, phase to phase (Attacks.grab): one within reach, before it, for ready s (out of reach, it starts over), it
		// holds (holds), its sound shown, and lurches toward one. Holding, it keeps its distance from one, facing one, at
		// one's height, each frame, till it dies (released: Entities.frame) or one standing out of the water pulls free.
		grabStep(m,t) {
			let k = m.strike, a = blowOf( m.kind ), pb = m.foe.body, p = pb.pos, b = m.body;
			let dx = p.x-m.pos.x, dy = p.y-m.pos.y, d = hypot( dx, dy );
			if( k.phase == 'ready' ) {
				let ahead = ( dx*sin( b.yaw ) + dy*cos( b.yaw ) ) / max( d, 0.01 );
				if( !this.here || hypot( d, p.z-m.pos.z ) >= a.reach ) { m.strike = null; m.nextAttack = t; return; }	// out of reach: it comes on, waving, and begins again
				if( t - k.t0 < a.ready || ahead <= 0.3 ) return;
				let way = atan2( dx, dy ), shield = this.play.shieldFor( way + PI );
				if( shield ) { this.play.sound( 'Thud' ); this.play.shieldStruck( 1 ); m.strike = { form: 'grab', phase: 'recover', t0: t }; return; }
				if( this.slips( a, pb ) ) { m.strike = { form: 'grab', phase: 'recover', t0: t }; return; }	// crawling, in water: it can't take hold
				m.strike = { form: 'grab', phase: 'hold', t0: t, from: d, at: max( a.holdLeast, d*(1 - a.lurch) ), pull: 0, was: t, nextBite: a.bite ? t + a.bite.every : Infinity };
				this.combatOf().struck();
				this.play.sound( a.sound );
				// No word of how to get free (Ken, 14 Dec 2026: "no message. players have to figure it out"): only its sound.
				this.holds();
				return;
			}
			if( k.phase == 'recover' ) { if( t - k.t0 >= a.recover ) m.strike = null; return; }
			// Holding: standing out of the water, moving away from it, one pulls free in breaks s.
			let ux = d > 1e-3 ? dx/d : sin( b.yaw ), uy = d > 1e-3 ? dy/d : cos( b.yaw );
			let away = pb.velocity.x*ux + pb.velocity.y*uy;
			if( !pb.inFluid && pb.onGround && away > a.away ) k.pull += t - k.was;
			k.was = t;
			let slips = this.slips( a, pb );
			if( slips || k.pull >= a.breaks ) {
				m.strike = { form: 'grab', phase: 'recover', t0: t }; m.nextAttack = t + AttackEvery;
				this.holds();	// "You are free", and no more: how is for one to find out
				return;
			}
			// At its distance from one, the way it was, at one's height: lurching in at first.
			// One that isn't at home in water (the ghoul) is never drawn into it so: it stays where it is.
			let f = min( 1, ( t - k.t0 )/a.lurchFor ), at = k.from + ( k.at - k.from )*f, tx = p.x - ux*at, ty = p.y - uy*at;
			if( sensesOf( m.kind ).glides == 'water' || !this.world.getBlock( floor(tx), floor(ty), floor(p.z) ).isFluid ) { b.pos.x = tx; b.pos.y = ty; b.pos.z = p.z; }
			b.velocity.x = b.velocity.y = b.velocity.z = 0; b.lastUpdate = null; b.forward = 0;
			b.yaw = atan2( ux, uy );
			// Its bite (Attacks.grab, bite), every so often, its head snapping forward (snapOf).
			if( t >= k.nextBite ) { k.nextBite = t + a.bite.every; k.bitAt = t; m.bloodied = true; this.hurtFoe( m, a.bite.damage ); this.combatOf().struck(); }	// its teeth red from now (Mouths)
		}
		// How one held by a grab of a's slips it now (Attacks.grab: crawl, fall, water), or null.
		slips(a,pb) {
			if( a.crawl && pb.crawl && !pb.inFluid ) return 'crawl';
			if( a.water && pb.inFluid ) return 'water';
			if( a.fall && !pb.onGround && !pb.inFluid && !pb.climb && pb.velocity.z < -FallFree ) return 'fall';
			return null;
		}
		// m's right arm's way at time t (or its left's, left), in its own frame (armNow): for the Test Boxes (drowned-grab: its wave).
		armWay(m,t,left) { return armNow( m, t, !!left ); }
		// What holds the player now (Attacks.grab): the most slowing of those holding, their drags added (d1, 14 Dec 2026), or
		// none; the player's body's held (js/body.js). Each frame, and as a grab takes hold.
		holds() {
			let held = null;
			if( this.here ) for( let m of this.list ) {
				if( m.dead || !holding( m ) ) continue;
				let a = blowOf( m.kind );
				if( !held ) held = { slows: a.slows, drags: a.drags };
				else { held.slows = min( held.slows, a.slows ); held.drags += a.drags; }
			}
			let was = this.player.held;
			if( was && !held ) this.play.notice( 'You are free' );
			this.player.held = held;
		}
		// A rat's leap, phase to phase, each frame (Ken, 1 Dec 2026): it readies (crouching ever lower),
		// leaps from the floor (a spider from up its wall) at one's chest along an arc, and lands; one
		// still where it aimed is hit (its bite may give a disease), and it drops back short of one;
		// missed, it lands where one was. Knocked back by a tap in the arc (tap), it flies back to
		// where it leapt from and staggers: blocked, no harm done (Ken, d4), but a beast is hurt for
		// its panic (moods).
		leapStep(m,t) {
			let k = m.strike, b = m.body, p = m.foe.body.pos, sn = sensesOf( m.kind );
			let a = blowOf( m.kind ), len = a[ k.phase == 'leap' ? 'flight' : k.phase ];
			let f = min( 1, (t - k.t0)/len );
			let put = (q) => { b.pos.x = q[0]; b.pos.y = q[1]; b.pos.z = q[2]; b.velocity.x = 0; b.velocity.y = 0; b.velocity.z = 0; b.lastUpdate = null; };
			if( k.phase == 'leap' ) put( onArc( k.from, k.to, f, a.hop ) );
			if( k.phase == 'knocked' ) put( onArc( k.back, k.from, f, a.knockHop ) );
			if( f < 1 ) return;
			if( k.phase == 'ready' ) {
				let from = [ m.pos.x, m.pos.y, m.pos.z ];
				// From up a wall, it lets go: where it'd fall back to, blocked, is the foot of the wall.
				let home = m.perch ? m.perch.stand.slice() : from;
				m.perch = null;
				m.strike = { form: 'leap', phase: 'leap', t0: t, leap: true, from: from, home: home, to: [ p.x, p.y, p.z + m.foe.body.getEyeHeight()*Chest - 0.2 ], land: [ p.x, p.y, p.z ] };
				return;
			}
			if( k.phase == 'leap' ) {
				let hit = hypot( p.x-k.to[0], p.y-k.to[1] ) < HitNear && abs( p.z-k.land[2] ) < 1;
				let way = atan2( k.to[0]-k.from[0], k.to[1]-k.from[1] );
				// Into a shield, it's sent back a's bounce off it, along the way it came (Ken: "a leaping
				// spider hits the door and is sent back maybe half a block"), and staggers as a tap's block leaves it.
				if( hit && a.bounce && this.play.shieldFor( way + PI ) ) {
					this.hit( m, way );
					let back = [ k.to[0] - sin(way)*a.bounce, k.to[1] - cos(way)*a.bounce, k.from[2] ];
					m.strike = { form: 'leap', phase: 'knocked', t0: t, leap: true, back: k.to.slice(), from: b.boxFree( back[0], back[1], back[2]+0.01, 1.7 ) ? back : k.home };
					m.calmUntil = t + Calm;
					return;
				}
				let end = hit ? [ k.from[0]+(k.to[0]-k.from[0])*0.4, k.from[1]+(k.to[1]-k.from[1])*0.4, k.from[2] ] : k.land;
				put( b.boxFree( end[0], end[1], end[2]+0.01, 1.7 ) ? end : k.home );
				if( hit ) {
					this.hit( m, way );
					if( sn.bite && Random.Play.randomFloat < sn.bite.chance ) this.play.sicken( sn.bite.ill );
					m.calmUntil = t + Calm;
				}
				m.strike = { form: 'leap', phase: 'recover', t0: t, leap: true };
				return;
			}
			if( k.phase == 'knocked' ) {
				if( sn.beast ) m.hurt = true;
				this.stagger( m, null );	// then, come to, it goes on as one recovered
				if( m.panic ) { if( m.hurt || this.cornered( m ) ) this.panicked( m, t ); else m.panic = null; }
				return;
			}
			// Recovered: hurt, it runs about again before the next; not, its panic is spent if it has
			// a way to get away now, else it leaps again (Ken, 1 Dec 2026: "only if it has a viable
			// escape route").
			m.strike = null;
			if( m.panic ) { if( m.hurt || this.cornered( m ) ) this.panicked( m, t ); else m.panic = null; }
		}
		// The nearest entity the ray from o along d (a unit vector) meets before before m: { m, t },
		// or null. Each is a box round its feet, TapWide to each side and as tall as it stands
		// (its body's head, times its own height), so a tap names it (js/play.js, tapName; Ken, 3 Dec
		// 2026: "when I tap it let's put its name up").
		// skips (optional): which it flies through as if they weren't there (js/play.js: a spear, skeletons).
		onRay(o,d,before,skips) {
			let best = null;
			for( let m of this.list ) {
				if( m.dead || ( skips && skips( m ) ) ) continue;
				let t0 = this.rayMeets( m, o, d, before );
				if( t0 !== null && ( !best || t0 < best.t ) ) best = { m: m, t: t0 };
			}
			return best;
		}
		// Where along the ray from o along d (within before) it meets m's box (onRay's), or null.
		// Up a wall (perch), its box lies out from the wall, as it's drawn.
		rayMeets(m,o,d,before) {
			let p = m.pos, top = m.body.getHeadHeight()*m.stature;
			let lo0 = p.x-TapWide, lo1 = p.y-TapWide, lo2 = p.z+m.lift, hi0 = p.x+TapWide, hi1 = p.y+TapWide, hi2 = p.z+m.lift+top;
			if( m.hang ) { lo2 = p.z - ShapeTop[ shapeOf( m.kind ) ]; hi2 = p.z; }	// on a ceiling it hangs down from its feet
			if( m.perch ) { let n = m.perch.n, s = ShapeTop[ shapeOf( m.kind ) ]; lo2 = p.z-TapWide; hi2 = p.z+TapWide; if( n.x ) { lo0 = n.x > 0 ? p.x-s : p.x; hi0 = n.x > 0 ? p.x : p.x+s; } else { lo1 = n.y > 0 ? p.y-s : p.y; hi1 = n.y > 0 ? p.y : p.y+s; } }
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
			return t0 <= t1 ? t0 : null;
		}
		// The blow being struck that the ray from o along d meets, within reach, if any (a tap on it parries it: parry;
		// js/commands.js, the parry act): { m, form } (leap, swoop, chomp or sweep), else null. Only looks.
		blowMet(o,d) {
			let dl = hypot( d[0], d[1], d[2] ), u = [ d[0]/dl, d[1]/dl, d[2]/dl ];
			for( let m of this.list ) {
				let k = m.strike;
				if( k && k.leap && k.phase == 'leap' ) {
					if( hypot( m.pos.x-o[0], m.pos.y-o[1], m.pos.z-o[2] ) > 5 ) continue;
					let hop = blowOf( m.kind ).hop;
					for( let i=0 ; i<10 ; ++i ) if( rayToSegment( o, u, onArc( k.from, k.to, i/10, hop ), onArc( k.from, k.to, (i+1)/10, hop ) ) <= BlockNear ) return { m: m, form: 'leap' };
					continue;
				}
				if( k && k.form == 'swoop' ) {
					if( this.rayMeets( m, o, d, 6 ) !== null ) return { m: m, form: 'swoop' };
					continue;
				}
				if( k && k.form == 'chomp' && k.phase == 'shiver' ) {
					if( this.rayMeets( m, o, d, 5 ) !== null ) return { m: m, form: 'chomp' };
					continue;
				}
				if( !m.strike || m.strike.phase != 'sweep' ) continue;
				let arm = Arms[ shapeOf( m.kind ) ];
				if( !arm ) throw new Error( 'Entities: the '+m.kind+' sweeps a blow but its shape "'+shapeOf( m.kind )+'" has no arm in Arms (js/entities.js)' );
				let sh = shoulderOf( m, arm ), len = arm.length, s = toWorld( m, sh );
				if( hypot( s[0]-o[0], s[1]-o[1], s[2]-o[2] ) > 5 ) continue;
				for( let i=0 ; i<=8 ; ++i ) {
					let a = armAt( i/8 );
					let e = toWorld( m, [ sh[0]+a[0]*len, sh[1]+a[1]*len, sh[2]+a[2]*len ] );
					if( rayToSegment( o, u, s, e ) <= BlockNear ) return { m: m, form: 'sweep' };
				}
			}
			return null;
		}
		// The blow met (blowMet), parried from the eye at o: a leaper knocked back, a swoop parried (near enough, knocked
		// out of the air), a chomp's shiver blocked, a sweep blocked, its striker staggering.
		parry(b,o) {
			let t = gameTime(), m = b.m, k = m.strike;
			if( b.form == 'leap' ) {
				m.strike = { form: 'leap', phase: 'knocked', t0: t, leap: true, back: [ m.pos.x, m.pos.y, m.pos.z ], from: k.home };	// back to where it leapt from (a spider: the foot of its wall)
				this.play.notice( 'Knocked back!' );
				return;
			}
			// A swoop diving (Attacks.swoop): a tap on it parries it, near enough knocks it out of the air.
			if( b.form == 'swoop' ) {
				let a = blowOf( m.kind ), pb = m.foe.body, near = hypot( m.pos.x-pb.pos.x, m.pos.y-pb.pos.y, m.pos.z-pb.pos.z-pb.getEyeHeight() ) < a.close;
				m.strike = null;
				if( near ) { this.afflict( m, 'stunned' ); m.body.lastUpdate = null; this.play.notice( 'Knocked out of the air!' ); }
				else { m.nextAttack = t + a.rest*2; m.calmUntil = t + 1; this.play.notice( 'Parried!' ); }
				return;
			}
			// A chomp, shivering before it darts (Ken: "tap them during the vibration to block"): a tap on it blocks it.
			if( b.form == 'chomp' ) {
				this.stagger( m, null );
				this.knock( m, atan2( m.pos.x-o[0], m.pos.y-o[1] ), 1 );
				this.play.notice( 'Blocked!' );
				return;
			}
			if( b.form != 'sweep' ) throw new Error( 'Entities.parry: a blow of form '+b.form+', none of leap, swoop, chomp, sweep' );
			let f = min( 1, (t - k.t0) / blowOf( m.kind ).sweep );
			this.stagger( m, armAt(f) );
			this.play.notice( 'Blocked!' );
		}

		// ---------- the body: its Want, as inputs ----------

		move(m,dt,t) {
			let b = m.body, want = m.want, nav = m.nav, c = this.carving, g = c.grid;
			b.forward = 0; b.sprint = false; b.pace = ( sensesOf( m.kind ).speed || 1 ) * EntitySpeed.scale;	// its kind's speed (genuinely optional: most move as one does), times the settings' (EntitySpeed)
			if( m.conditions.burning !== undefined && t < m.conditions.burning ) b.pace *= onFireOf( m.kind ).pace;	// raging, alight: faster (OnFire)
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
				let salt = sensesOf( m.kind ).saltBane ? this.saltVersion() : 0;	// salt laid or taken: a slug's way again
				if( salt !== m.saltSeen ) { m.saltSeen = salt; m.path = null; }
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
		// Someone in the doorway (the player, another entity), it tries again each frame as it goes,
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
			let who = play.shut( d.x, d.y, d.z );
			if( !who || who == 'jammed' ) m.doorway = null;	// shut, or jammed up (js/play.js, jam); else someone's in the doorway: again next frame
		}
		// The bodies in m's way, for its route (Nav.path's avoid): the player, hard to a shy one not
		// fighting, and the other entities on the ground; and, as avoid.blocks, the traps' blocks it
		// never steps into (blocksFor: the lit flames to one with a mind, the spears out to all).
		inTheWay(m) {
			let g = this.carving.grid, p = this.player.pos, out = [];
			let shy = sensesOf( m.kind ).shy && !m.panic && !m.strike;
			if( this.here ) out.push( [ p.x+g.x0, p.y+g.y0, p.z+g.z0, PassPlayer, shy, PassReach ] );
			for( let o of this.list ) if( o !== m && !o.dead && !flying(o) ) out.push( [ o.pos.x+g.x0, o.pos.y+g.y0, o.pos.z+g.z0, PassEntity, false, PassReach ] );
			out.blocks = this.blocksFor( m );
			return out;
		}
		// The traps (js/traps.js), or a loud error.
		trapsNow() {
			if( !this.traps ) throw new Error( 'Entities: no traps: new Traps( world, playerBody, entities, play ) registers itself as entities.traps (js/traps.js); index.html and tools/box.js make one after the entities' );
			return this.traps;
		}
		// The traps' blocks m's routes keep out of (Nav.trapped, straight): the lit flames, to one
		// with a mind (Traps.flames); the spears out, to all (Traps.bars); with the grid's corner, to
		// take a place's grid block to the world's. And, to one without hands, the plain doors standing
		// shut (doors: the world, asked by shutDoorAt). And, to all, the world, for its fires (Nav.burns).
		// And, to one salt burns (Senses, saltBane: the slug, the ooze; Ken, 8 Dec 2026: "slugs and oozes will
		// not pass over salt on the ground"), salt (salt: these Entities, salty).
		// Sixteen made once: by mind, by hands, by seeping (Senses, seeps: a shut portcullis no wall to it), and by salt.
		blocksFor(m) {
			if( !this.trapBlocks ) {
				let traps = this.trapsNow(), g = this.carving.grid;
				this.trapBlocks = [];
				for( let k=0 ; k<16 ; ++k ) this.trapBlocks.push( { flames: k & 1 ? traps.flames : null, doors: k & 2 ? null : this.world, seeps: !!( k & 4 ), salt: k & 8 ? this : null, bars: traps.bars, world: this.world, x0: g.x0, y0: g.y0, z0: g.z0 } );
			}
			let sn = sensesOf( m.kind );
			return this.trapBlocks[ ( mindOf( m.kind ) ? 1 : 0 ) + ( handsOf( m.kind ) ? 2 : 0 ) + ( sn.seeps ? 4 : 0 ) + ( sn.saltBane ? 8 : 0 ) ];
		}
		// Whether salt bars the cell at world x,y,z (ints) to a slug or an ooze: salt's dust on a face of it
		// (drawn, or a handful spilt: js/floorPaint.js, bars), or salt lying in it (saltLying).
		salty(x,y,z) {
			let paint = this.play.saltPaint;
			if( paint && paint.bars( x, y, z ) ) return true;
			return this.world.inside( x, y, z ) && this.saltLying().has( this.world.index( x, y, z ) );
		}
		// The cells (World.index) salt lies in, things lying about (not flying, not in a hand), found again
		// each ThinkEvery at most.
		saltLying() {
			let t = gameTime(), w = this.world;
			if( this.saltCells && t < this.saltCells.until ) return this.saltCells.cells;
			let cells = new Set();
			for( let th of this.play.things ) {
				if( th.name != 'salt' || !th.at || th.flight ) continue;
				let x = floor( th.at[0] ), y = floor( th.at[1] ), z = floor( th.at[2] );
				if( w.inside( x, y, z ) ) cells.add( w.index( x, y, z ) );
			}
			this.saltCells = { cells: cells, until: t + ThinkEvery };
			return cells;
		}
		// What salt bars now, as a number that changes when it does: one it bars plans its way again (move).
		saltVersion() {
			let paint = this.play.saltPaint;
			return ( paint ? paint.barredVersion : 0 )*4096 + this.saltLying().size;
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
		// One at home in the water (Senses glides: 'water', the drowned one), in it, moves itself each frame, its body's physics
		// not run: straight through the water in 3D toward one it hunts (seenAt, to one's chest), else its want's goal, at its
		// walk's pace (a run's, hunting), each way on its own so it slides along what stops it (its body's boxFree), till it is
		// near; with nowhere to go it hangs where it is. Out of the water its body walks as any (Entities.frame).
		// One whose habitat is water never leaves it (Senses, habitat): it goes only where its middle stays in a fluid. Its
		// lunge (Attacks.lunge, lungeStep) moves it so, too. It aims its middle at one's middle (Mid). One that lurks (Senses,
		// lurks), hunting no one, hangs where it is, waiting.
		glide(m,dt) {
			let b = m.body, p = b.pos, want = m.want, h = b.getHeadHeight(), hunting = hostileNow(m) && m.seenAt;
			let mid = ShapeTop[ shapeOf( m.kind ) ]*m.stature/2;
			let poised = hunting && !m.strike ? this.poiseSpot( m ) : null;	// a lunge's place before one (Attacks.lunge, poise)
			let to = poised ? poised : hunting ? [ m.seenAt[0], m.seenAt[1], m.seenAt[2] + Mid - mid ] : sensesOf( m.kind ).lurks ? null : want && want.goal ? want.goal : null;	// lurking, it hangs still (Senses, lurks)
			b.forward = 0; b.velocity.x = b.velocity.y = b.velocity.z = 0; b.lastUpdate = null;
			if( m.strike && m.strike.form == 'lunge' ) { this.lungeMove( m, dt ); return; }
			if( !to ) return;
			let dx = to[0]-p.x, dy = to[1]-p.y, dz = to[2]-p.z, d = hypot( dx, dy, dz ), near = poised ? Arrive : hunting ? nearOf( m.kind ) : Arrive;
			if( hypot( dx, dy ) > 1e-3 ) b.yaw = atan2( dx, dy );
			if( d <= near ) {
				m.arrived = true;
				if( poised ) { let q = m.foe.body.pos; b.yaw = atan2( q.x-p.x, q.y-p.y ); }	// there, it faces one
				return;
			}
			m.arrived = false;
			let speed = ( hunting ? b.sprintSpeed() : b.walkSpeed() ) * ( sensesOf( m.kind ).speed || 1 ) * EntitySpeed.scale, step = min( poised ? d : d - near, speed*dt );	// to its place itself; else to near of it
			let all = this.glideTo( m, p.x + dx/d*step, p.y + dy/d*step, p.z + dz/d*step );
			// Taking up its place, it turns to one for its last block, or where the water stops it short: there, as near as it gets.
			if( poised && ( !all || d - step < PoiseTurn ) ) { let q = m.foe.body.pos; b.yaw = atan2( q.x-p.x, q.y-p.y ); if( !all ) m.arrived = true; }
		}
		// Where m, hunting with a lunge (Attacks.lunge, poise), takes up its place before one: m.poise's spot (its feet), looked
		// for again every poiseEvery s; null for a blow with no poise, or with no such spot in the water before one (then it
		// makes for one's chest, as any glider: genuinely optional, one far from the water or turned to dry land).
		poiseSpot(m) {
			let a = blowOf( m.kind ), t = gameTime();
			if( a.poise === undefined ) return null;	// genuinely optional: only a lunge's blow takes up a place
			if( m.poise && t < m.poise.until ) return m.poise.at;
			let pb = m.foe.body, q = pb.pos, b = m.body, w = this.world, h = b.getHeadHeight(), mid = ShapeTop[ shapeOf( m.kind ) ]*m.stature/2;
			let chest = [ q.x, q.y, q.z + Mid ], half = ( a.fromFront/2 - a.poiseMargin )*PI/180, best = null, score = Infinity;
			for( let k=-3 ; k<=3 ; ++k ) for( let dist of [ a.poise, a.poise - 1, a.poise + 1.5 ] ) for( let dz of [ 0, -1, -2, -3, -4, 1 ] ) {
				if( dist < a.least + 0.5 || dist > a.from - 0.5 ) continue;
				let yaw = pb.yaw + k/3*half, x = chest[0] + sin( yaw )*dist, y = chest[1] + cos( yaw )*dist, zc = chest[2] + dz;
				if( hypot( dist, dz ) >= a.from - 0.2 ) continue;
				if( !w.getBlock( floor(x), floor(y), floor(zc) ).isFluid || !b.boxFree( x, y, zc - mid, h ) ) continue;
				if( !this.clear( x, y, zc, chest[0], chest[1], chest[2] ) ) continue;
				let s = hypot( x - m.pos.x, y - m.pos.y, zc - mid - m.pos.z ) + abs( k )*0.3;	// the nearest to it, a little toward one's look
				if( s < score ) { score = s; best = [ x, y, zc - mid ]; }
			}
			m.poise = { at: best, until: t + a.poiseEvery };
			return best;
		}
		// m moved through the water toward x,y,z, each way on its own so it slides along what stops it, never out of the water if
		// its habitat is water. Whether it got all the way.
		glideTo(m,x,y,z) {
			let b = m.body, p = b.pos, h = b.getHeadHeight(), w = this.world, mid = ShapeTop[ shapeOf( m.kind ) ]*m.stature/2;
			let wet = sensesOf( m.kind ).habitat == 'water';
			let ok = (qx,qy,qz) => b.boxFree( qx, qy, qz, h ) && ( !wet || !!w.getBlock( floor(qx), floor(qy), floor(qz + mid) ).isFluid );
			let all = true;
			if( ok( x, p.y, p.z ) ) p.x = x; else all = false;
			if( ok( p.x, y, p.z ) ) p.y = y; else all = false;
			if( ok( p.x, p.y, z ) ) p.z = z; else all = false;
			b.inFluid = !!w.getBlock( floor(p.x), floor(p.y), floor(p.z) ).isFluid;
			return all;
		}
		// Whether m is within deg degrees of where the player looks, along the ground (Attacks' fromFront: Ken, "from within
		// about 120° in front of you ... otherwise you won't know it's coming").
		beforeFoe(m,deg) {
			let pb = m.foe.body, dx = m.pos.x - pb.pos.x, dy = m.pos.y - pb.pos.y, d = hypot( dx, dy );
			if( d < 1e-3 ) return true;
			return ( dx*sin( pb.yaw ) + dy*cos( pb.yaw ) )/d >= cos( deg/2*PI/180 );
		}
		// m's trail, after it moved (segmentsOf, trailOn).
		trailStep(m) { if( segmentsOf( m.kind ) ) trailOn( m ); }
		// m's segments' ends as they'd be drawn now (chainOf), for a Test Box (gar-poise): n+1 points from its head back.
		chainNow(m) { if( !segmentsOf( m.kind ) ) throw new Error( 'Entities.chainNow: the '+m.kind+' has no segments' ); chainOf( m ); return m.chain; }
		// A lunge, phase to phase (Attacks.lunge): its wait, still, facing one; its dart (lungeMove); its recovery.
		lungeStep(m,t) {
			let k = m.strike, a = blowOf( m.kind ), p = m.foe.body.pos, mid = ShapeTop[ shapeOf( m.kind ) ]*m.stature/2;
			if( k.phase == 'wait' ) {
				m.body.yaw = atan2( p.x-m.pos.x, p.y-m.pos.y );
				if( t - k.t0 < a.wait ) return;
				let to = [ p.x - m.pos.x, p.y - m.pos.y, p.z + Mid - m.pos.z - mid ], d = max( 0.01, hypot( ...to ) );
				m.strike = { form: 'lunge', phase: 'run', t0: t, dir: [ to[0]/d, to[1]/d, to[2]/d ], from: [ m.pos.x, m.pos.y, m.pos.z ], far: d + a.past };
				return;
			}
			if( k.phase == 'recover' && t - k.t0 >= a.recover ) m.strike = null;
		}
		// Its dart, each frame (glide): straight on at times its glide's speed; one within bite of its snout is bitten, and it
		// stops; past far, stopped (a wall, the water's edge), or most s, it stops; then it recovers.
		lungeMove(m,dt) {
			let k = m.strike, a = blowOf( m.kind ), b = m.body, t = gameTime();
			if( k.phase != 'run' ) return;
			let speed = b.walkSpeed() * ( sensesOf( m.kind ).speed || 1 ) * EntitySpeed.scale * a.times, s = speed*dt;
			b.yaw = atan2( k.dir[0], k.dir[1] );
			let moved = this.glideTo( m, m.pos.x + k.dir[0]*s, m.pos.y + k.dir[1]*s, m.pos.z + k.dir[2]*s );
			let pb = m.foe.body, p = pb.pos, mid = ShapeTop[ shapeOf( m.kind ) ]*m.stature/2;
			let snout = [ m.pos.x + k.dir[0]*0.5, m.pos.y + k.dir[1]*0.5, m.pos.z + mid ];
			let hit = this.here && hypot( p.x-snout[0], p.y-snout[1], p.z + Mid - snout[2] ) < a.bite + Radius;
			if( hit ) this.hit( m, atan2( k.dir[0], k.dir[1] ) );
			let gone = hypot( m.pos.x-k.from[0], m.pos.y-k.from[1], m.pos.z-k.from[2] );
			if( hit || !moved || gone >= k.far || t - k.t0 > a.most ) m.strike = { form: 'lunge', phase: 'recover', t0: t };
		}
		// A latch, phase to phase (Attacks.latch): ready; its flight to one's face; fastened there, drinking, till it dies.
		latchStep(m,t) {
			let k = m.strike, a = blowOf( m.kind ), b = m.body;
			if( !this.here ) { m.strike = null; return; }	// one went elsewhere: it drops off
			let face = this.faceSpot( m, a );
			b.velocity.x = b.velocity.y = b.velocity.z = 0; b.lastUpdate = null;
			if( k.phase == 'ready' ) { if( t - k.t0 >= a.ready ) m.strike = { form: 'latch', phase: 'leap', t0: t, from: [ m.pos.x, m.pos.y, m.pos.z ] }; return; }
			if( k.phase == 'leap' ) {
				let f = min( 1, ( t - k.t0 )/a.flight );
				b.pos.x = k.from[0] + ( face[0]-k.from[0] )*f; b.pos.y = k.from[1] + ( face[1]-k.from[1] )*f; b.pos.z = k.from[2] + ( face[2]-k.from[2] )*f;
				if( f < 1 ) return;
				m.strike = { form: 'latch', phase: 'on', t0: t, next: t + a.every };
				this.combatOf().struck();
				this.play.notice( a.says );
				return;
			}
			// Fastened: before one's eyes, wherever one looks; drinking.
			b.pos.x = face[0]; b.pos.y = face[1]; b.pos.z = face[2];
			b.yaw = m.foe.body.yaw + PI;
			if( t >= k.next ) { k.next += a.every; this.hurtFoe( m, a.damage ); this.play.notice( 'The '+m.kind+' drinks' ); }
		}
		// Where m's latch holds (Attacks.latch): at blocks before its foe's eyes along its look, below them, its frame's origin a
		// little under its middle.
		faceSpot(m,a) {
			let pb = m.foe.body, p = pb.pos, ez = p.z + pb.getEyeHeight(), y = pb.yaw, q = pb.pitch;
			let lx = sin( y )*cos( q ), ly = cos( y )*cos( q ), lz = sin( q );
			return [ p.x + lx*a.at, p.y + ly*a.at, ez + lz*a.at - a.below - LampreyMid ];
		}
		// ---------- Flight (Ken, 17 Dec 2026): a flock's levels, its checked legs, its roosts ----------
		//
		// A room's (or a town cavern's) flight map, made once and kept (flightMapOf): each open column's floor (the first
		// solid block or liquid down from its ceiling: a roof, in a town) and ceiling; from them a histogram of how many
		// columns are clear at each height (of those with room under their ceiling there), and the flock's height (Flocks,
		// aim.high: the lowest height FlightClear of them are clear at, aim.high or more over the floor most columns have; the
		// clearest there is, lower, where the room allows none). A flock circles at it; one hunting or sweeping flies at its low height there, aim.low over the
		// floor under it (lowAt). It moves between them only along a straight line checked first, traced from where it goes
		// back toward it (traceAir), one check a frame; a line found blocked is tried again next frame, and after Frustrate s
		// it goes to the nearest point the trace reached and flies the rest. On a level, it flies straight, sliding along
		// what is in its way (pillars).
		//
		// The columns cols, grid (Carving.columns or a cavern's: x, y, feet, top), as world columns { x, y, feet, top }.
		worldColumns(cols) {
			return cols.map( c => { let [x,y,z] = this.carving.worldPos( [ c.x, c.y, c.feet ] ); return { x: x, y: y, feet: z, top: z + c.top - c.feet }; } );
		}
		// The flight map of the place key (a room's id, a town's cavern), from its world columns w, made once (Ken: "cache
		// the column results per room"): { cols: [{ x, y, floor, ceil }], base (the floor most columns have), high (the
		// flock's height for aim, Flocks), clearAt(x,y,z), lowAt(x,y,aim) }.
		flightMapOf(key,w,aim) {
			let had = this.flightMaps[key];
			if( had ) { if( had.aim !== aim ) throw new Error( 'Entities.flightMapOf: '+key+'\'s map was made for another flock\'s aims' ); return had; }
			let world = this.world, by = new Map(), id = (x,y) => x*65536 + y;
			for( let c of w ) { let o = by.get( id( c.x, c.y ) ); if( !o || c.top > o.top ) by.set( id( c.x, c.y ), c ); }	// the column open to its ceiling
			let cols = [], floors = {};
			for( let c of by.values() ) {
				let z = c.top;
				while( z > c.top - MapDeep && world.getBlock( c.x, c.y, z ).passable && !world.getBlock( c.x, c.y, z ).isFluid ) --z;
				let o = { x: c.x, y: c.y, floor: z + 1, ceil: c.top + 1 };
				cols.push( o ); by.set( id( c.x, c.y ), o );
				floors[o.floor] = ( floors[o.floor] || 0 ) + 1;
			}
			if( !cols.length ) throw new Error( 'Entities.flightMapOf: '+key+' has no open columns' );
			let base = +Object.keys( floors ).sort( (a,b) => floors[b] - floors[a] || a - b )[0];
			let clear = (c,z) => z >= c.floor + 0.5 && z + FlierHigh <= c.ceil;
			let at = (x,y) => by.get( id( floor( x ), floor( y ) ) ) || null;
			let top = max( ...cols.map( c => c.ceil ) ), best = null;
			// A height's share clear is among the columns with room under their ceiling there (Ken, 17 Dec 2026): what stands
			// up from the floor (a roof, a ledge) is in the way; where the ceiling comes down is a wall at that height, which its
			// middle, chosen where its ring is clear (flockCenter), keeps it from.
			for( let z=base+1 ; z+FlierHigh<=top ; ++z ) {
				let room = cols.filter( c => z + FlierHigh <= c.ceil );
				let share = room.filter( c => clear( c, z ) ).length/room.length;
				if( z >= base + aim.high && share >= FlightClear ) { best = { z: z, share: share }; break; }
				if( !best || share > best.share ) best = { z: z, share: share };	// the clearest yet: where none is clear enough (a low room), it's that
			}
			if( !best ) throw new Error( 'Entities.flightMapOf: '+key+' has no height a flier fits under its ceiling' );
			let map = this.flightMaps[key] = {
				key: key, aim: aim, cols: cols, base: base, high: best.z, share: best.share,
				at: at,
				clearAt: (x,y,z) => { let c = at( x, y ); return !!c && clear( c, z ); },
				// Its low height over (x,y): aim.low over the floor there, under the ceiling; null off the map.
				lowAt: (x,y) => { let c = at( x, y ); return c ? min( c.ceil - FlierHigh, c.floor + aim.low ) : null; },
			};
			return map;
		}
		// The flight map of room key for a flock of kind, from its grid columns cols (Carving.columns).
		flockMap(kind,key,cols) {
			let fl = flockOf( kind );
			if( !fl ) throw new Error( 'Entities.flockMap: the '+kind+' doesn\'t flock (Senses, flock)' );
			return this.flightMapOf( key, this.worldColumns( cols ), fl.aim );
		}
		// Whether a flier's body fits at (x,y,z): its corners, its feet and its top, in air (not rock, not a fluid).
		airFree(x,y,z) {
			let w = this.world;
			for( let dx of [ -0.3, 0.3 ] ) for( let dy of [ -0.3, 0.3 ] ) for( let dz of [ 0, 0.6 ] ) {
				let b = w.getBlock( floor( x+dx ), floor( y+dy ), floor( z+dz ) );
				if( !b.passable || b.isFluid ) return false;
			}
			return true;
		}
		// The straight line from to (where one flies) back toward from (where it is), checked every 0.4: { clear, near: the
		// point nearest from it reached, null where to itself is blocked }.
		traceAir(to,from) {
			let n = Math.max( 1, Math.ceil( hypot( from[0]-to[0], from[1]-to[1], from[2]-to[2] )/0.4 ) ), near = null;
			for( let i=0 ; i<=n ; ++i ) {
				let q = [ to[0] + (from[0]-to[0])*i/n, to[1] + (from[1]-to[1])*i/n, to[2] + (from[2]-to[2])*i/n ];
				if( !this.airFree( q[0], q[1], q[2] ) ) return { clear: false, near: near };
				near = q;
			}
			return { clear: true, near: near };
		}
		// Flock f's middle for the night (Ken: "re-choosing a new center for circling is possible and maybe desireable per
		// night"), by r: a column at its height whose ring, f.ring out, is RingClear clear there.
		flockCenter(f,r) {
			let map = f.map, R = f.ring, cand = [];
			for( let c of map.cols ) {
				let x = c.x+0.5, y = c.y+0.5;
				if( !map.clearAt( x, y, f.high ) ) continue;
				let ok = 0;
				for( let k=0 ; k<16 ; ++k ) if( map.clearAt( x + sin( k*PI/8 )*R, y + cos( k*PI/8 )*R, f.high ) ) ++ok;
				if( ok/16 >= RingClear ) cand.push( c );
			}
			if( !cand.length ) throw new Error( 'Entities.flockCenter: '+map.key+' has no column with a ring '+R+' out '+RingClear*100+'% clear at its height '+f.high+' (a flock wants a tall, broad room: js/dress.js, Roomy)' );
			let c = cand[ floor( r.randomFloat*cand.length ) ];
			f.mid = [ c.x+0.5, c.y+0.5 ];
		}
		// A flock of kind (Flocks) over flight map map: n of it (most at most: a happening's, no more than its roosts), each
		// on its own way round its middle, already up there, its chances from r (the area's own, seeded: the same each load). Returns the flock: its map, middle, ring, height; its columns,
		// for sweeps; its members; the one away (sent down, or hunting), and when the next is sent.
		flockIn(kind,map,most,r) {
			let fl = flockOf( kind );
			if( !r ) throw new Error( 'Entities.flockIn: no chances given for the '+kind+'\'s flock (a seeded Random.PseudoGenerator: the same flock each load)' );
			if( !fl ) throw new Error( 'Entities.flockIn: the '+kind+' doesn\'t flock (Senses, flock)' );
			let xs = map.cols.map( c => c.x ), ys = map.cols.map( c => c.y );
			let ring = max( fl.least, min( fl.most, fl.share*min( max( ...xs ) - min( ...xs ) + 1, max( ...ys ) - min( ...ys ) + 1 ) ) );
			let f = { kind: kind, map: map, cols: map.cols, high: map.high, mid: null, ring: ring, members: [], away: null, next: gameTime() + fl.every[0] + r.randomFloat*( fl.every[1]-fl.every[0] ), rests: null, resting: false, hunts: null, night: null };
			this.flockCenter( f, r );
			let n = min( most === undefined ? Infinity : most, fl.n[0] + floor( r.randomFloat*( fl.n[1]-fl.n[0]+1 ) ) );	// most: genuinely optional, a room's flock has no roosts to count
			let open = map.cols.filter( c => map.clearAt( c.x+0.5, c.y+0.5, f.high ) );
			let g = this.carving.grid;
			for( let i=0 ; i<n ; ++i ) {
				let c = open[ floor( ( i + 0.5 )*open.length/n ) ], m = this.add( kind, [ c.x + g.x0, c.y + g.y0, c.floor + g.z0 ], 'wander', null );	// the grid's (add)
				m.flock = f; m.flockR = ring*( 1 + 0.3*r.randomFloat ); m.flockDz = ( r.randomFloat*2-1 )*fl.spread; m.soarA = 2*PI*( i + 0.3*r.randomFloat )/n;
				// Up on its way round, or a little further round where a pillar stands there; else on the floor, to climb.
				let p = m.body.pos, z = f.high + m.flockDz, a = m.soarA, fits = false;
				for( let k=0 ; k<16 && !fits ; ++k, a += PI/8 ) fits = this.airFree( f.mid[0] + sin( a )*m.flockR, f.mid[1] + cos( a )*m.flockR, z );
				if( fits ) { m.soarA = a - PI/8; p.x = f.mid[0] + sin( m.soarA )*m.flockR; p.y = f.mid[1] + cos( m.soarA )*m.flockR; p.z = z; m.level = 'high'; }
				else { p.x = c.x+0.5; p.y = c.y+0.5; p.z = c.floor; m.level = null; }
				f.members.push( m );
			}
			return f;
		}
		// A happening in a town (js/happenings.js): its flock over the town's whole cavern; it rests (f.rests) but when it's
		// out, each member on its own roost (m.roost: { at, front, gate }, world: where it sits; a spot out in the open before
		// it; a point at the flock's height with a clear line down to its front, its way in and out), from the happening's
		// roosts. A roost with no such point is left out; too few left for its least, the town has none of it, noted.
		happen(h,carving) {
			let t = carving.town, g = carving.grid, cav = carving.kit && carving.kit.caverns[0];
			if( !cav ) throw new Error( 'Entities.happen: '+h.id+' is in a town with no cavern sites (carving.kit.caverns: the Finish\'s Sites, js/finish.js)' );
			if( h.out != 'night' ) throw new Error( 'Entities.happen: '+h.id+' is out at '+h.out+'; only night is known (js/happenings.js)' );
			let fl = flockOf( h.flock );
			if( !fl ) throw new Error( 'Entities.happen: '+h.id+'\'s '+h.flock+' doesn\'t flock (Senses, flock)' );
			let topOf = (x,y,z) => { while( g.has( x, y, z+1 ) && CarveParts.isOpen( g.get( x, y, z+1 ) ) ) ++z; return z; };
			let map = this.flightMapOf( 'town cavern', this.worldColumns( cav.columns.map( c => ({ x: c.x, y: c.y, feet: c.feet, top: topOf( c.x, c.y, c.feet ) }) ) ), fl.aim );
			// Its roosts: a gouge's middle cell, out of its mouth; a building's roof at its middle, above it.
			let spots = [], wp = (x,y,z) => { let [a,b,c] = carving.worldPos( [ x, y, z ] ); return [ a+0.5, b+0.5, c ]; };
			for( let kind of h.roosts ) {
				if( kind == 'gouges' ) {
					if( !carving.gouges ) throw new Error( 'Entities.happen: '+h.id+' roosts in gouges, and the town has none (Gouges, js/cavern.js; the Finish\'s gouges step)' );
					for( let o of carving.gouges ) { let [x,y] = o.cells[ floor( o.cells.length/2 ) ], fx = o.at[0] - o.face.x*3, fy = o.at[1] - o.face.y*3; spots.push( { at: wp( x, y, o.feet ), front: wp( fx, fy, o.feet + 1 ) } ); }
				}
				else if( kind == 'roofs' ) {
					for( let d of t.districts ) {
						if( d.envelope != 'built' || d.intoWall ) continue;	// a building's roof, out in the cavern: not a stall, nor one cut into the wall
						let x = d.x + ( d.w >> 1 ), y = d.y + ( d.h >> 1 ), z = d.feet;
						while( g.has( x, y, z ) && !( !CarveParts.isOpen( g.get( x, y, z ) ) && CarveParts.isOpen( g.get( x, y, z+1 ) ) && z > d.feet+1 ) ) ++z;
						if( !g.has( x, y, z+2 ) || !CarveParts.isOpen( g.get( x, y, z+2 ) ) ) continue;	// its roof under the rock: no room to sit
						spots.push( { at: wp( x, y, z+1 ), front: wp( x, y, z+2 ) } );
					}
				}
				else throw new Error( 'Entities.happen: '+h.id+' roosts on '+kind+'; gouges and roofs are known (js/happenings.js)' );
			}
			let r = new Random.PseudoGenerator(); r.seed( mixSeed( carving.story.seed, 'happening', h.id ) );
			let shuffle = (a) => { for( let i=a.length-1 ; i>0 ; --i ) { let j = r.intRange( 0, i+1 ), q = a[i]; a[i] = a[j]; a[j] = q; } return a; };
			shuffle( spots );
			// Each roost's gate (Ken: "getting to roosts ... is always done from the circling altitude ... to a randomly
			// chosen block at the circling altitude, aiming at a known point in the roost"): one of the columns near its
			// front, at the flock's height, whose line down to its front, and its front's to it, are clear.
			let near = map.cols.filter( c => map.clearAt( c.x+0.5, c.y+0.5, map.high ) );
			spots = spots.filter( q => {
				if( !this.traceAir( q.at, q.front ).clear ) return false;
				let cand = shuffle( near.filter( c => hypot( c.x+0.5-q.front[0], c.y+0.5-q.front[1] ) <= GateReach ) );
				for( let c of cand.slice( 0, GateTries ) ) {
					let gate = [ c.x+0.5, c.y+0.5, map.high ];
					if( this.traceAir( q.front, gate ).clear ) { q.gate = gate; return true; }
				}
				return false;
			} );
			if( spots.length < fl.n[0] ) {
				console.warn( 'Entities.happen: '+h.id+' in town '+t.plan+' '+t.seed+': '+spots.length+' roosts it can fly to, fewer than its least '+fl.n[0]+', so the town has none (js/happenings.js, roosts; a clear line from its flock\'s height to each one\'s front)' );
				return null;
			}
			let f = this.flockIn( h.flock, map, spots.length, r ), hours = t.council.sunHours;
			f.hunts = h.hunts;	// how far from its middle a hungry one hunts (flockStep, farStep)
			f.rests = () => clock.hours < hours.down && clock.hours >= hours.rise;	// the sun's not down (out: night)
			f.resting = f.rests();
			f.seed = carving.story.seed;	// its middle's each night (flockStep)
			f.members.forEach( (m,i) => { m.roost = spots[i]; } );
			return f;
		}
		// A flock's hungry member m's hunt (flockStep): the prey it knows of (preyKnown, within its flock's hunts, or Prowl, from
		// its middle), which its sweep goes to first, wherever it is, and round about it after (stops: columns of its map);
		// null if it knows of none.
		huntFor(m) {
			let f = m.flock, fl = flockOf( m.kind ), r = Random.Play, stops = [];
			let prey = this.preyKnown( m, [ f.mid[0], f.mid[1], f.high ], f.hunts || Prowl );	// genuinely optional: a room's flock hunts within Prowl
			if( !prey ) return null;
			for( let i=0 ; i<fl.sweep.stops ; ++i ) { let c = f.map.at( prey.pos.x + ( r.randomFloat*2-1 )*3, prey.pos.y + ( r.randomFloat*2-1 )*3 ); if( c ) stops.push( c ); }
			let c = f.map.at( prey.pos.x, prey.pos.y );
			if( c ) stops.unshift( c );
			return stops.length ? { prey: prey, stops: stops } : null;
		}
		// The column at world (x, y), from feet z: { x, y (world blocks), feet, top (the highest open block over it) }; null
		// where z is in rock.
		columnAt(x,y,z) {
			let w = this.world, bx = floor( x ), by = floor( y ), bz = floor( z + 0.01 );
			if( !w.getBlock( bx, by, bz ).passable ) return null;
			let top = bz;
			while( top < bz + 40 && w.getBlock( bx, by, top+1 ).passable ) ++top;
			return { x: bx, y: by, feet: bz, top: top };
		}
		// Where m of flock f flies at its low height over map column c (a sweep's stop).
		stopAt(f,c) { return [ c.x+0.5, c.y+0.5, f.map.lowAt( c.x+0.5, c.y+0.5 ) ]; }
		// m's way back up to its flock's height (Ken: "the circling altitude is always returned to first"): straight up, or
		// to its place round the ring, each frame the other.
		climbWant(m) {
			let f = m.flock, p = m.body.pos, fl = flockOf( m.kind );
			m.climbTry = !m.climbTry;
			let at = m.climbTry ? [ p.x, p.y, f.high + m.flockDz ] : [ f.mid[0] + sin( m.soarA )*m.flockR, f.mid[1] + cos( m.soarA )*m.flockR, f.high + m.flockDz ];
			return { level: 'high', at: at, speed: fl.speed };
		}
		// m to its roost (going) or off it (not), the way in and out the same: at the flock's height across to its gate,
		// down to its front, onto it; and back.
		roostWant(m,going) {
			let r = m.roost, p = m.body.pos, sp = flockOf( m.kind ).speed;
			if( going ) {
				if( m.level == 'roost' || m.level == 'front' ) return { level: 'roost', at: r.at, speed: sp };
				if( m.level != 'high' ) return this.climbWant( m );
				if( hypot( r.gate[0]-p.x, r.gate[1]-p.y, r.gate[2]-p.z ) > 0.6 ) return { level: 'high', at: r.gate, speed: sp, check: true };	// across, a checked line too (a building or a pillar between)
				return { level: 'front', at: r.front, speed: sp };
			}
			if( m.level == 'roost' ) return { level: 'front', at: r.front, speed: sp };
			return { level: 'high', at: r.gate, speed: sp };	// at its front
		}
		// Whether flock f rests now (f.rests: a happening's, by day); its night begun, a new middle (Ken, 17 Dec 2026: "re-
		// choosing a new center for circling is possible and maybe desireable per night"), the same each time the town's
		// that night is: by its seed and day. Each member's step asks, near or far (flockStep, farStep).
		flockNight(f) {
			let resting = !!( f.rests && f.rests() );	// genuinely optional: a room's flock never rests
			if( f.resting && !resting ) { let q = new Random.PseudoGenerator(); q.seed( mixSeed( f.seed, 'flock middle', clock.day ) ); this.flockCenter( f, q ); }
			f.resting = resting;
			return resting;
		}
		// m of a flock with roosts, past ActiveRange (Ken, 18 Dec 2026, e2: flown, not put; no worker thread): every FarEvery s,
		// what it wants (flockStep, as in range: to its roost by its gate and front, round with the rest, sent down over its
		// prey) flown straight toward at its speed for the time since, its level want's on arriving. Unseen, it is checked
		// only along that line, every FarCheck, never slid along anything; back in range, it flies on from where it is
		// (flyTo: its level kept, no leg begun). A line through rock or water: it is put where it wants to be, as before,
		// and the console says so, once for each (h4). One it hunted out of range with it, it gives up (Ken, 17 Dec 2026: "if
		// the target gets out of range, the hawk goes back to the circle").
		farStep(m,t) {
			if( m.dead || m.down ) return;
			if( m.farAt === null ) { m.farAt = t; return; }	// just gone out of range: its first step after FarEvery
			let dt = t - m.farAt;
			if( dt < FarEvery ) return;
			m.farAt = t;
			let f = m.flock, p = m.body.pos;
			if( m.angry || m.seenAt || m.seeing ) { m.angry = null; m.seenAt = null; m.seeing = false; m.sweep = null; m.frontSince = null; if( f.away === m ) f.away = null; }
			m.pend = null;
			// A leg (another level, or a checked stop: as flyTo's) flown to its end, as in range (m.flight); on its level,
			// straight toward what it wants, this step.
			let leg = m.flight;
			if( !leg ) {
				let want = this.flockStep( m, t );
				if( !want ) throw new Error( 'Entities.farStep: the '+m.kind+' '+m.id+' wants nothing out of range (flockStep: null only for one that sees a foe)' );
				leg = { to: want.at, then: want.level, speed: want.speed };
				if( want.level != m.level || want.check ) m.flight = leg;
			}
			let a = leg.to, d = hypot( a[0]-p.x, a[1]-p.y, a[2]-p.z ), go = min( d, leg.speed*FlyPace*dt );
			let arrive = () => { m.level = leg.then; m.flight = null; };
			if( d < 1e-3 ) { arrive(); return; }
			for( let s=FarCheck ; s<go ; s+=FarCheck ) {
				if( this.airFree( p.x + (a[0]-p.x)*s/d, p.y + (a[1]-p.y)*s/d, p.z + (a[2]-p.z)*s/d ) ) continue;
				// Its way blocked: as far as it got (in range, tryLeg's frustrated end), and next step what it wants then
				// (climbing: straight up or to the ring, by turns); blocked at once, put there (h4).
				let got = s - FarCheck;
				m.flight = null;
				if( got > 0 ) { p.x += (a[0]-p.x)*got/d; p.y += (a[1]-p.y)*got/d; p.z += (a[2]-p.z)*got/d; return; }
				if( !m.farWarned ) { m.farWarned = true; console.warn( 'Entities.farStep: the '+m.kind+' '+m.id+' can\'t fly at all toward '+a.map( v => v.toFixed( 1 ) ).join( ',' )+' ('+leg.then+') out of range: put there' ); }
				p.x = a[0]; p.y = a[1]; p.z = a[2]; arrive();
				return;
			}
			m.body.yaw = atan2( a[0]-p.x, a[1]-p.y );
			p.x += (a[0]-p.x)*go/d; p.y += (a[1]-p.y)*go/d; p.z += (a[2]-p.z)*go/d;
			if( go >= d - 1e-6 ) arrive();
		}
		// What m of a flock (Flocks) wants now, not hunting: { level, at, speed, check } (flyTo): round with the rest at its
		// height; or sent down, its sweep's stops at its low height, each a checked line (check); or back up; or to or off
		// its roost. Sends one down when it's time; one sent that sees one hunts it (hostile: null, so soar hunts).
		flockStep(m,t) {
			let f = m.flock, fl = flockOf( m.kind ), r = Random.Play, p = m.body.pos;
			let resting = this.flockNight( f );
			// Resting (a happening's flock by day: Entities.happen), none is sent: each sits on its roost.
			if( resting ) { m.retired = false; m.sweep = null; if( f.away === m ) f.away = null; return this.roostWant( m, true ); }	// a new day: the night's meal forgotten
			// Fed, it retires (Natures, sated): up to its height, then to its roost.
			if( m.retired && m.roost ) { m.sweep = null; if( f.away === m ) f.away = null; return this.roostWant( m, true ); }
			// Out again: off its roost the way it went in.
			if( m.level == 'roost' || m.level == 'front' ) return this.roostWant( m, false );
			if( f.away && ( f.away.dead || ( !f.away.sweep && !hostileNow( f.away ) ) ) ) {	// it died, or came back: the next in a while
				f.away = null; f.next = t + fl.every[0] + r.randomFloat*( fl.every[1]-fl.every[0] );
			}
			if( !f.away && t >= f.next ) {
				let ready = f.members.filter( b => !b.dead && !b.strike && !busyNow( b ) && !b.retired && !b.down && b.level == 'high' );
				if( ready.length ) {
					let hungry = ready.filter( b => hungryNow( b ) ), from = hungry.length ? hungry : ready;	// a hungry one first: it goes hunting
					let o = from[ floor( r.randomFloat*from.length ) ], stops = [];
					// Hungry, it goes down where it knows its prey keeps (preyKnown): over it, and round about it; else at random.
					let hunt = this.huntFor( o );
					if( hunt ) stops = hunt.stops;
					else for( let i=0 ; i<fl.sweep.stops ; ++i ) stops.push( f.cols[ floor( r.randomFloat*f.cols.length ) ] );
					o.sweep = { phase: 'down', stops: stops, i: 0, hunt: hunt ? hunt.prey : null, until: t + HuntFor };
					f.away = o;
				}
			}
			let k = m.sweep;
			if( k && m.seeing ) {	// it has found one: hostile, and hunting (soar)
				m.sweep = null; m.angry = { at: null, calm: fl.calm };
				this.play.sound( 'Screech' );
				return null;
			}
			if( k && k.phase == 'down' && k.hunt && k.i == 0 ) {	// hunting: over its prey, as it is now, at its low height there a while, then on round it
				let q = k.hunt, low = f.map.lowAt( q.pos.x, q.pos.y );
				if( q.dead || q.down || t >= k.until || low === null ) k.i = 1;
				else {
					let at = [ q.pos.x, q.pos.y, low ];
					if( m.level == 'low' && hypot( at[0]-p.x, at[1]-p.y ) < 0.7 && !k.over ) k.over = t;
					if( k.over && t - k.over > HuntOver ) k.i = 1;
					else return { level: 'low', at: at, speed: fl.sweep.speed, check: hypot( at[0]-p.x, at[1]-p.y ) > Near };	// far, a checked line (a building between); near, straight on, sliding
				}
			}
			if( k && k.phase == 'down' ) {
				let at = k.i < k.stops.length ? this.stopAt( f, k.stops[k.i] ) : null;
				if( at && m.level == 'low' && !m.flight && hypot( at[0]-p.x, at[1]-p.y, at[2]-p.z ) < 0.7 ) at = ++k.i < k.stops.length ? this.stopAt( f, k.stops[k.i] ) : null;
				if( at ) return { level: 'low', at: at, speed: fl.sweep.speed, check: true };
				k.phase = 'back';
			}
			if( k && k.phase == 'back' && m.level == 'high' ) m.sweep = k = null;	// back with the rest
			if( m.level != 'high' ) return this.climbWant( m );	// low (back from a sweep, given up, knocked down): up first
			m.soarA += fl.speed/m.flockR*( t - ( m.flockAt === undefined ? t : m.flockAt ) ); m.flockAt = t;	// optional: none yet, its first frame
			return { level: 'high', at: [ f.mid[0] + sin( m.soarA )*m.flockR, f.mid[1] + cos( m.soarA )*m.flockR, f.high + m.flockDz ], speed: k ? fl.sweep.speed : fl.speed, check: false };
		}
		// What m of a flock hunting wants: round its foe at its low height over it, radius out (Senses, soars).
		huntWant(m,dt) {
			let s = sensesOf( m.kind ).soars, pb = m.foe.body, f = m.flock;
			let low = f.map.lowAt( pb.pos.x, pb.pos.y );
			if( low === null ) throw new Error( 'Entities.huntWant: the '+m.kind+' '+m.id+' hunts one off its flight map (soar, huntsNow, keeps it from that)' );
			let z = max( low, pb.pos.z + pb.getEyeHeight() + 0.3 );
			z = max( z, pb.pos.z + pb.getEyeHeight() + this.underWater( pb.pos.x, pb.pos.y, pb.pos.z + pb.getEyeHeight() ) + 0.3 );	// one under water: it circles over the top (it dives in: swoop)
			if( m.level == 'low' && !m.flight ) m.soarA += s.speed/s.radius*dt;
			let p = m.body.pos, far = hypot( pb.pos.x-p.x, pb.pos.y-p.y ) > s.radius + Near;
			return { level: 'low', at: [ pb.pos.x + sin( m.soarA )*s.radius, pb.pos.y + cos( m.soarA )*s.radius, z ], speed: s.speed, check: far };	// far from it, a checked line (flockStep)
		}
		// m of a flock after what it wants (want: flockStep's, huntWant's): on a checked leg, along it; wanting another
		// level (or a checked stop), one check of the line there this frame (tryLeg), meanwhile on its own level; on its
		// level, straight toward want.at, sliding.
		flyTo(m,want,t,dt) {
			let p = m.body.pos, f = m.flock;
			if( m.flight ) {
				let g = m.flight, d = hypot( g.to[0]-p.x, g.to[1]-p.y, g.to[2]-p.z );
				if( d < 0.5 ) { m.level = g.then; m.flight = null; return; }
				this.flyStraight( m, g.to, g.speed, dt );
				return;
			}
			let leg = want.level != m.level || ( want.check && hypot( want.at[0]-p.x, want.at[1]-p.y, want.at[2]-p.z ) > 0.7 );
			if( leg ) {
				this.tryLeg( m, want, t );
				if( m.flight ) return;
				// Kept from it this frame: on with its own level meanwhile (round with the rest; low or on its roost, still).
				if( m.level == 'high' ) this.flyStraight( m, [ f.mid[0] + sin( m.soarA )*m.flockR, f.mid[1] + cos( m.soarA )*m.flockR, f.high + m.flockDz ], flockOf( m.kind ).speed, dt );
				return;
			}
			m.pend = null;
			this.flyStraight( m, want.at, want.speed, dt );
		}
		// One check of m's line to want.at (traced from there back to it): clear, it flies it (m.flight), its level want's
		// on arriving; blocked Frustrate s, it goes to the nearest point the trace reached, and flies the rest.
		tryLeg(m,want,t) {
			let p = m.body.pos, tr = this.traceAir( want.at, [ p.x, p.y, p.z ] );
			if( !tr.clear ) {
				if( !m.pend ) m.pend = { since: t };
				if( t - m.pend.since < Frustrate || !tr.near ) return;
				p.x = tr.near[0]; p.y = tr.near[1]; p.z = tr.near[2];	// frustrated (Ken, 17 Dec 2026): there, and the rest of the way flown
			}
			m.pend = null;
			m.flight = { to: want.at, then: want.level, speed: want.speed };
		}
		// m straight toward at, at speed blocks a second, each axis on its own so it slides along what stops it.
		flyStraight(m,at,speed,dt) {
			let b = m.body, p = b.pos, dx = at[0]-p.x, dy = at[1]-p.y, dz = at[2]-p.z, d = hypot( dx, dy, dz ), step = min( d, speed*FlyPace*dt );
			if( d < 1e-3 ) return;
			let h = 0.6, nx = p.x + dx/d*step, ny = p.y + dy/d*step, nz = p.z + dz/d*step;
			if( b.boxFree( nx, p.y, p.z, h ) ) p.x = nx;
			if( b.boxFree( p.x, ny, p.z, h ) ) p.y = ny;
			if( b.boxFree( p.x, p.y, nz, h ) ) p.z = nz;
			if( hypot( dx, dy ) > 1e-3 ) b.yaw = atan2( dx, dy );
		}
		// A soarer's flight each frame, in place of its walk (Senses, soars; the pale bat: Ken, 14 Dec 2026: "circles in the
		// air probably 3 block radius"). Of a flock: what it wants (flockStep, or hunting huntWant), flown (flyTo). Alone:
		// round its home, or one it hunts, radius blocks out, over blocks over one's eyes. From its hunting circle its swoop
		// begins (Attacks.swoop): before one (or kept from that frontWait s), within from, its rest over, with a clear line.
		// Busy (asleep) it hangs where it is.
		soar(m,dt,t) {
			let s = sensesOf( m.kind ).soars, b = m.body, p = b.pos, pb = m.foe.body, a = blowOf( m.kind );
			b.forward = 0; b.velocity.x = b.velocity.y = b.velocity.z = 0; b.lastUpdate = null; m.lift = 0;
			if( busyNow( m ) ) return;
			// Of a flock, hostile but not having seen one for its flock's forget: it gives up, and goes back up (flockStep).
			// Its anger's since: when it was first seen hunting (one may have angered it unseen: a stone thrown from below).
			if( m.flock && m.angry ) {
				if( m.angry.since === undefined ) m.angry.since = t;
				if( t - max( m.seenTime, m.angry.since ) > flockOf( m.kind ).forget ) { m.angry = null; m.seenAt = null; m.sweep = null; }
			}
			// Of a flock, one it hunts off its flight map (out of the room, the cavern) is out of range (Ken, 17 Dec 2026: "the
			// hawk goes back to the circle"); back on it, within forget, it hunts again.
			let huntsNow = () => this.here && hostileNow( m ) && m.seenAt && ( !m.flock || m.flock.map.lowAt( pb.pos.x, pb.pos.y ) !== null );
			let hunting = huntsNow();
			if( m.flock ) {
				// Hunting from its roost (struck there by day), it comes off it the way it goes, first (Ken: "nobody goes
				// roost-to-prey or vice versa").
				let want = hunting ? ( m.level == 'roost' || m.level == 'front' ? this.roostWant( m, false ) : null ) : this.flockStep( m, t );
				if( !want ) { hunting = huntsNow(); want = hunting ? this.huntWant( m, dt ) : this.climbWant( m ); }	// it may have found one just now (flockStep)
				else if( hunting ) hunting = false;	// coming off its roost: no swoop yet
				this.flyTo( m, want, t, dt );
				if( !hunting || m.level != 'low' || m.flight ) { if( !hunting ) m.frontSince = null; return; }
			}
			else {
				let c = hunting ? [ pb.pos.x, pb.pos.y, pb.pos.z + pb.getEyeHeight() ] : [ m.home[0]+0.5, m.home[1]+0.5, m.home[2] + 1 ];
				if( m.soarA === undefined ) m.soarA = atan2( p.x - c[0], p.y - c[1] );
				m.soarA += s.speed/s.radius*dt;
				let tz = c[2] + s.over;
				if( hunting ) tz = max( tz, c[2] + this.underWater( c[0], c[1], c[2] ) + 0.3 );	// one under water: it circles over the top (it dives in: swoop)
				this.flyStraight( m, [ c[0] + sin( m.soarA )*s.radius, c[1] + cos( m.soarA )*s.radius, tz ], s.speed, dt );
				if( !hunting ) { m.frontSince = null; return; }
			}
			if( !m.seeing || t < m.nextAttack || t < m.calmUntil || this.stopped( m, t ) ) return;	// it swoops only at one it sees
			let head = [ pb.pos.x, pb.pos.y, pb.pos.z + pb.getEyeHeight() ];
			if( hypot( head[0]-p.x, head[1]-p.y, head[2]-p.z ) > a.from || !this.clear( p.x, p.y, p.z+0.3, head[0], head[1], head[2] ) ) return;
			// Before one (fromFront), or, kept from it frontWait s, from anywhere for this swoop (Ken, 17 Dec 2026: "if the hawk
			// cannot get in front of the prey within some amount of time, it overrides the necessity of getting in front for
			// this swoop. then after each swoop it resets"; "I would give it 6 seconds"): a hen fleeing a hawk, its back to it.
			if( !this.beforeFoe( m, a.fromFront ) ) {
				if( m.frontSince === null ) m.frontSince = t;
				if( t - m.frontSince < a.frontWait ) return;
			}
			m.frontSince = null;
			m.strike = { form: 'swoop', phase: 'dive', t0: t, from: [ p.x, p.y, p.z ] };
			m.nextAttack = t + a.rest;
			this.play.sound( 'Screech' );
		}
		// A swoop each frame (Attacks.swoop): its dive, from where it began to one's head as one is now, over dive s; one
		// within bite of it at its end is struck; then back up the same way to where it began (Ken: "hawks always return up
		// on the same path they took down"), over dive s, and on round (soar).
		swoopStep(m,t) {
			let k = m.strike, a = blowOf( m.kind ), b = m.body, pb = m.foe.body;
			b.velocity.x = b.velocity.y = b.velocity.z = 0; b.lastUpdate = null;
			if( k.phase == 'rise' ) {
				let f = min( 1, ( t - k.t1 )/a.dive );
				b.pos.x = k.end[0] + ( k.from[0]-k.end[0] )*f; b.pos.y = k.end[1] + ( k.from[1]-k.end[1] )*f; b.pos.z = k.end[2] + ( k.from[2]-k.end[2] )*f;
				if( f < 1 ) return;
				m.strike = null;
				m.calmUntil = t + 1;
				return;
			}
			let head = [ pb.pos.x, pb.pos.y, pb.pos.z + pb.getEyeHeight() - 0.3 ], f = min( 1, ( t - k.t0 )/a.dive );
			b.pos.x = k.from[0] + ( head[0]-k.from[0] )*f; b.pos.y = k.from[1] + ( head[1]-k.from[1] )*f; b.pos.z = k.from[2] + ( head[2]-k.from[2] )*f;
			b.yaw = atan2( head[0]-k.from[0], head[1]-k.from[1] );
			if( f < 1 ) return;
			if( this.here && hypot( head[0]-b.pos.x, head[1]-b.pos.y, head[2]-b.pos.z ) < a.bite ) this.hit( m, b.yaw );
			if( m.strike !== k ) return;	// its blow ended it (its foe down: it alights to feed, disable)
			k.phase = 'rise'; k.t1 = t; k.end = [ b.pos.x, b.pos.y, b.pos.z ];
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
			let eye = eyeOf( m.kind ), tz = base + m.foe.body.getEyeHeight( true ) - eye + ( hostileNow(m) ? 1 : 0 );
			// Within a block of that, where its eyes show, here and just ahead (eyeSpot).
			let ld = hypot( tx-p.x, ty-p.y ), look = min( ld, GhostLook ) / ( ld > 1e-6 ? ld : 1 );
			tz = eyeSpot( w, p.x, p.y, p.x + ( tx-p.x )*look, p.y + ( ty-p.y )*look, tz, eye, base );
			let speed = ( want.pace == 'run' ? b.sprintSpeed() : b.walkSpeed() ) * ( sensesOf( m.kind ).speed || 1 ) * EntitySpeed.scale * ( want.pace == 'creep' ? 0.5 : 1 );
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
					if( blocks.doors && shutDoorAt( blocks.doors, wx, wy, wz, blocks.seeps ) ) return false;	// a shut plain door, to one without hands
					if( jammedAt( blocks.world, wx, wy, wz, blocks.seeps ) ) return false;	// a portcullis jammed shut, to all
					if( blocks.salt && blocks.salt.salty( wx, wy, wz ) ) return false;	// salt, to a slug or an ooze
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
		attribute vec3 aNormal;		// its face's, in the world
		attribute float aGloss;		// its sheen (Gloss) times the light it's in: 0, none
		varying vec3 vColor;
		varying vec3 vNormal;
		varying vec3 vWorld;
		varying float vGloss;
		varying float vDist;
		void main() {
			vec4 viewPos = uViewMatrix * vec4( aPos, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vDist = length( viewPos.xyz );
			vColor = aColor;
			vNormal = aNormal;
			vWorld = aPos;
			vGloss = aGloss;
		}
	`;
	// A glossy one's sheen (Senses, gloss; Ken, 7 Dec 2026: "if ooze can get any of the glossiness
	// of oil it should"), as the oils' tops have it (js/render.js): its face rippled, slowly
	// wobbling, a broad shine and hot sparks where it mirrors the light, and the light caught at a
	// slant; the light from over one's shoulder and above (the lantern, the dungeon's lights), as
	// bright as the light it's in.
	let fragment = `
		precision highp float;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform vec3 uEye;
		uniform float uTime;
		varying vec3 vColor;
		varying vec3 vNormal;
		varying vec3 vWorld;
		varying float vGloss;
		varying float vDist;
		void main() {
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			vec3 col = vColor;
			if( vGloss > 0.0 ) {
				vec3 q = vWorld * 14.0;
				vec3 N = normalize( vNormal + 0.3 * vec3( sin( q.y + uTime*1.7 ) + sin( q.z*1.3 - uTime ), sin( q.x*1.1 + uTime*1.3 ) + sin( q.z - uTime*0.7 ), sin( q.x + q.y + uTime ) + sin( q.z*0.9 + uTime*0.5 ) ) );
				vec3 V = normalize( uEye - vWorld );
				float glint = 0.0;
				for( int i = 0 ; i < 2 ; ++i ) {	// the lantern at one's eye, and light from over it
					vec3 L = i == 0 ? V : vec3( 0.0, 0.0, 1.0 );
					float h = max( dot( N, normalize( L + V ) ), 0.0 );
					glint = max( glint, 0.45 * pow( h, 6.0 ) + 1.4 * pow( h, 60.0 ) );
				}
				float graze = pow( 1.0 - max( dot( N, V ), 0.0 ), 3.0 );
				col = col * 0.8 + vGloss * ( glint + 0.35 * graze );	// a wet dark under its shine
			}
			gl_FragColor = vec4( mix( col, uFogColor, fog ), 1.0 );
		}
	`;
	let Gloss = { strong: 1, subtle: 0.35 };	// a sheen's strength, as the fluids' (js/dataBlocks.js, gloss)
	let glossOf = (kind) => {
		let g = sensesOf( kind ).gloss;
		if( g === undefined ) return 0;	// genuinely optional: most kinds have no sheen
		if( Gloss[g] === undefined ) throw new Error( 'Entities: the '+kind+'\'s gloss "'+g+'" isn\'t one of Gloss (js/entities.js): '+Object.keys( Gloss ).join(', ') );
		return Gloss[g];
	};
	// Each face's corners (a unit cube, 0..1) and its shade: up, down, then the four sides.
	let Faces = [
		[ [0,0,1],[1,0,1],[1,1,1],[0,1,1], 1.0, [0,0,1] ], [ [0,1,0],[1,1,0],[1,0,0],[0,0,0], 0.45, [0,0,-1] ],
		[ [0,0,0],[1,0,0],[1,0,1],[0,0,1], 0.75, [0,-1,0] ], [ [1,1,0],[0,1,0],[0,1,1],[1,1,1], 0.75, [0,1,0] ],
		[ [0,1,0],[0,0,0],[0,0,1],[0,1,1], 0.6, [-1,0,0] ], [ [1,0,0],[1,1,0],[1,1,1],[1,0,1], 0.6, [1,0,0] ],
	];	// each face's normal last, in the box's own frame
	let colorOf = (kind) => {
		if( Looks[kind] ) return Looks[kind];
		let h = 0;
		for( let ch of kind ) h = (h*31 + ch.charCodeAt(0)) >>> 0;
		return [ 0.35 + (h%7)/14, 0.3 + ((h>>3)%7)/14, 0.3 + ((h>>6)%7)/14 ];
	};

	// Its stand-in shapes (shape in Senses; upright if none): boxes [ x, y, z, w, d, h, colour ] in
	// its own frame (x right, y forward, z up from its feet), colour 0 its own, 1 a red eye, 2 its
	// own darker (Dark: folk's eyes, hair and beards), lit as its own is. Small
	// ones draw low, under their crawling body's 0.8 (Ken, 2 Dec 2026, m3: small entities draw low;
	// shapeOf refuses a small kind drawn taller): beast (rats), low and long, its head in front;
	// blob (sewer ooze, blind), a flat round body; slug, a flat round body, two eyes on stalks;
	// spider, a body over four legs spread flat across; bat, a body and wings held low; snake,
	// long and thin on the floor. Upright: a body, a head, two eyes, and an arm (EntityDraw).
	// Thin (kobolds; Ken, 2 Dec 2026: "Kobolds tall thin"): a narrow body and head, 1.81 tall, a
	// snout. Squat (goblins; "goblins obviously short"): a broad body and big head, 1.08 tall, ears
	// out to the sides; still tall-sized for pathing (Senses, size), as it stands over 0.8 and
	// can't crawl through a gap a block high. Both strike with an arm (Arms).
	// Folk (Ken, 3 Dec 2026: "elves ... have ears, and 1.95 tall. men ... average 1.5 and dwarves
	// ... 1.2"): two legs, a body, a head, and eyes, hair and beard in colour 2, a darker shade of
	// its own (Dark), not an entity's red. Man, 1.5, plain, dark hair on top. Elf, 1.95, long legs,
	// a narrow body and head, ears jutting out either side up high. Dwarf, 1.2, short thick legs, a
	// body as broad as a goblin's, and a beard from under its eyes down over its chest.
	let Shapes = {
		// Folk (Ken, 11 Dec 2026: "give sentient species a different color shirt and pants and maybe shoes as
		// well. and try to make their heads flesh colored"): legs in trousers (4) over shoes a little longer
		// and wider (5, last, so the eyes keep their places: EyeBoxes), the body a shirt (3), head and ears
		// skin (0), hair and beard (2), eyes (6). Colours: Clothes, paletteOf.
		man: [ [ -0.17, -0.1, 0.09, 0.14, 0.2, 0.59, 4 ], [ 0.03, -0.1, 0.09, 0.14, 0.2, 0.59, 4 ], [ -0.22, -0.13, 0.68, 0.44, 0.26, 0.54, 3 ], [ -0.13, -0.13, 1.22, 0.26, 0.26, 0.26, 0 ], [ -0.14, -0.15, 1.42, 0.28, 0.29, 0.08, 2 ], [ -0.09, 0.13, 1.32, 0.05, 0.02, 0.04, 6 ], [ 0.04, 0.13, 1.32, 0.05, 0.02, 0.04, 6 ],
			[ -0.18, -0.11, 0, 0.16, 0.26, 0.09, 5 ], [ 0.02, -0.11, 0, 0.16, 0.26, 0.09, 5 ] ],
		elf: [ [ -0.13, -0.08, 0.1, 0.11, 0.16, 0.85, 4 ], [ 0.02, -0.08, 0.1, 0.11, 0.16, 0.85, 4 ], [ -0.17, -0.11, 0.95, 0.34, 0.22, 0.7, 3 ], [ -0.11, -0.12, 1.65, 0.22, 0.24, 0.3, 0 ], [ -0.21, -0.03, 1.76, 0.1, 0.04, 0.17, 0 ], [ 0.11, -0.03, 1.76, 0.1, 0.04, 0.17, 0 ], [ -0.08, 0.12, 1.8, 0.05, 0.02, 0.035, 6 ], [ 0.03, 0.12, 1.8, 0.05, 0.02, 0.035, 6 ],
			[ -0.115, -0.12, 1.88, 0.23, 0.26, 0.07, 2 ],
			[ -0.14, -0.09, 0, 0.13, 0.22, 0.1, 5 ], [ 0.01, -0.09, 0, 0.13, 0.22, 0.1, 5 ] ],
		dwarf: [ [ -0.26, -0.14, 0.1, 0.22, 0.28, 0.28, 4 ], [ 0.04, -0.14, 0.1, 0.22, 0.28, 0.28, 4 ], [ -0.32, -0.2, 0.38, 0.64, 0.4, 0.5, 3 ], [ -0.17, -0.17, 0.88, 0.34, 0.32, 0.32, 0 ], [ -0.16, 0.14, 0.6, 0.32, 0.09, 0.42, 2 ], [ -0.11, 0.15, 1.06, 0.06, 0.02, 0.04, 6 ], [ 0.05, 0.15, 1.06, 0.06, 0.02, 0.04, 6 ],
			[ -0.18, -0.18, 1.15, 0.36, 0.36, 0.05, 2 ],
			[ -0.27, -0.15, 0, 0.24, 0.33, 0.1, 5 ], [ 0.03, -0.15, 0, 0.24, 0.33, 0.1, 5 ] ],
		upright: [ [ -0.28, -0.18, 0, 0.56, 0.36, 1.25, 0 ], [ -0.2, -0.2, 1.25, 0.4, 0.4, 0.4, 0 ], [ -0.14, 0.2, 1.45, 0.08, 0.03, 0.08, 1 ], [ 0.06, 0.2, 1.45, 0.08, 0.03, 0.08, 1 ] ],
		thin: [ [ -0.17, -0.13, 0, 0.34, 0.26, 1.45, 0 ], [ -0.14, -0.15, 1.45, 0.28, 0.32, 0.36, 0 ], [ -0.07, 0.17, 1.48, 0.14, 0.14, 0.12, 0 ], [ -0.11, 0.17, 1.66, 0.06, 0.03, 0.06, 1 ], [ 0.05, 0.17, 1.66, 0.06, 0.03, 0.06, 1 ] ],
		squat: [ [ -0.3, -0.2, 0, 0.6, 0.4, 0.72, 0 ], [ -0.22, -0.2, 0.72, 0.44, 0.4, 0.36, 0 ], [ -0.36, -0.04, 0.88, 0.14, 0.06, 0.1, 0 ], [ 0.22, -0.04, 0.88, 0.14, 0.06, 0.1, 0 ], [ -0.15, 0.2, 0.88, 0.09, 0.03, 0.08, 1 ], [ 0.06, 0.2, 0.88, 0.09, 0.03, 0.08, 1 ] ],
		beast: [ [ -0.15, -0.32, 0, 0.3, 0.62, 0.3, 0 ], [ -0.11, 0.28, 0.05, 0.22, 0.24, 0.2, 0 ], [ -0.08, 0.52, 0.17, 0.05, 0.02, 0.05, 1 ], [ 0.03, 0.52, 0.17, 0.05, 0.02, 0.05, 1 ] ],
		blob: [ [ -0.32, -0.22, 0, 0.64, 0.44, 0.14, 0 ], [ -0.22, -0.32, 0, 0.44, 0.64, 0.14, 0 ], [ -0.18, -0.18, 0.14, 0.36, 0.36, 0.1, 0 ] ],
		slug: [ [ -0.2, -0.4, 0, 0.4, 0.75, 0.14, 0 ], [ -0.14, -0.3, 0.14, 0.28, 0.55, 0.08, 0 ], [ -0.1, 0.3, 0.14, 0.04, 0.04, 0.2, 0 ], [ 0.06, 0.3, 0.14, 0.04, 0.04, 0.2, 0 ], [ -0.11, 0.29, 0.34, 0.06, 0.06, 0.06, 1 ], [ 0.05, 0.29, 0.34, 0.06, 0.06, 0.06, 1 ] ],
		spider: [ [ -0.2, -0.35, 0.1, 0.4, 0.42, 0.26, 0 ], [ -0.13, 0.07, 0.1, 0.26, 0.22, 0.17, 0 ], [ -0.08, 0.29, 0.19, 0.05, 0.02, 0.05, 1 ], [ 0.03, 0.29, 0.19, 0.05, 0.02, 0.05, 1 ], [ -0.5, -0.3, 0.04, 1.0, 0.05, 0.05, 0 ], [ -0.55, -0.1, 0.04, 1.1, 0.05, 0.05, 0 ], [ -0.55, 0.06, 0.04, 1.1, 0.05, 0.05, 0 ], [ -0.5, 0.22, 0.04, 1.0, 0.05, 0.05, 0 ] ],
		bat: [ [ -0.1, -0.18, 0.3, 0.2, 0.32, 0.2, 0 ], [ -0.09, 0.14, 0.34, 0.18, 0.15, 0.15, 0 ], [ -0.07, 0.29, 0.43, 0.04, 0.02, 0.04, 1 ], [ 0.03, 0.29, 0.43, 0.04, 0.02, 0.04, 1 ], [ -0.62, -0.16, 0.42, 0.52, 0.26, 0.03, 0 ], [ 0.1, -0.16, 0.42, 0.52, 0.26, 0.03, 0 ] ],
		// Four-legged (a cave bear; Ken, 7 Dec 2026: "four-legged beasts"): a long body on four legs, its
		// head low in front, a dark snout, red eyes.
		four: [ [ -0.35, -0.6, 0.5, 0.7, 1.15, 0.62, 0 ], [ -0.22, 0.5, 0.72, 0.44, 0.42, 0.42, 0 ], [ -0.12, 0.92, 0.74, 0.24, 0.16, 0.2, 2 ],
			[ -0.33, -0.55, 0, 0.22, 0.24, 0.5, 0 ], [ 0.11, -0.55, 0, 0.22, 0.24, 0.5, 0 ], [ -0.33, 0.3, 0, 0.22, 0.24, 0.5, 0 ], [ 0.11, 0.3, 0, 0.22, 0.24, 0.5, 0 ],
			[ -0.16, 0.92, 0.98, 0.07, 0.02, 0.06, 1 ], [ 0.09, 0.92, 0.98, 0.07, 0.02, 0.06, 1 ] ],
		// The gar's head (Ken, 14 Dec 2026: "exaggerated teeth"): its body is its segments (Segmented). A long snout, its
		// lower jaw darker, teeth (7) along both jaws, red eyes.
		gar: [ [ -0.11, -0.14, 0.06, 0.22, 0.22, 0.22, 0 ], [ -0.06, 0.08, 0.16, 0.12, 0.5, 0.08, 0 ], [ -0.05, 0.08, 0.07, 0.1, 0.46, 0.07, 2 ],
			[ -0.065, 0.14, 0.12, 0.025, 0.4, 0.05, 7 ], [ 0.04, 0.14, 0.12, 0.025, 0.4, 0.05, 7 ], [ -0.02, 0.5, 0.09, 0.04, 0.04, 0.08, 7 ],
			[ -0.125, -0.02, 0.2, 0.03, 0.05, 0.05, 1 ], [ 0.095, -0.02, 0.2, 0.03, 0.05, 0.05, 1 ] ],
		// The cave lamprey's head: its round mouth to the front (dark, 2) ringed with teeth (7); no eyes. Its body is its segments.
		lamprey: [ [ -0.08, -0.14, 0.02, 0.16, 0.16, 0.16, 0 ], [ -0.09, 0.02, 0.01, 0.18, 0.06, 0.18, 2 ],
			[ -0.07, 0.07, 0.14, 0.14, 0.02, 0.03, 7 ], [ -0.07, 0.07, 0.02, 0.14, 0.02, 0.03, 7 ], [ -0.08, 0.07, 0.04, 0.03, 0.02, 0.12, 7 ], [ 0.05, 0.07, 0.04, 0.03, 0.02, 0.12, 7 ] ],
		// A giant frog (Ken, 15 Dec 2026: "make the frog have its own body"): crouched low and wide, its back sloping up
		// to a broad flat head, a dark lip across its mouth, eyes bulging on top, its folded hind legs either side and two
		// short front legs. No arms: its blow is a leap.
		frog: [ [ -0.4, -0.5, 0.12, 0.8, 0.8, 0.42, 0 ], [ -0.36, 0.22, 0.3, 0.72, 0.5, 0.32, 0 ], [ -0.37, 0.7, 0.33, 0.74, 0.03, 0.05, 2 ],
			[ -0.33, 0.36, 0.6, 0.22, 0.22, 0.16, 0 ], [ 0.11, 0.36, 0.6, 0.22, 0.22, 0.16, 0 ], [ -0.29, 0.57, 0.66, 0.1, 0.02, 0.08, 1 ], [ 0.19, 0.57, 0.66, 0.1, 0.02, 0.08, 1 ],
			[ -0.58, -0.55, 0, 0.22, 0.7, 0.36, 0 ], [ 0.36, -0.55, 0, 0.22, 0.7, 0.36, 0 ], [ -0.66, 0.05, 0, 0.3, 0.32, 0.05, 2 ], [ 0.36, 0.05, 0, 0.3, 0.32, 0.05, 2 ],
			[ -0.3, 0.38, 0, 0.12, 0.12, 0.32, 0 ], [ 0.18, 0.38, 0, 0.12, 0.12, 0.32, 0 ] ],
		// The night hawk (Ken, 16 Dec 2026): about 1.5 blocks wing tip to wing tip, a white patch under each wing (colour 10, its
		// Markings), a dark beak and tail.
		hawk: [ [ -0.09, -0.24, 0.3, 0.18, 0.42, 0.15, 0 ], [ -0.08, 0.16, 0.32, 0.16, 0.15, 0.14, 0 ], [ -0.075, 0.305, 0.4, 0.035, 0.02, 0.035, 1 ], [ 0.04, 0.305, 0.4, 0.035, 0.02, 0.035, 1 ],
			[ -0.025, 0.31, 0.34, 0.05, 0.05, 0.04, 2 ], [ -0.08, -0.42, 0.38, 0.16, 0.18, 0.025, 2 ], [ -0.75, -0.14, 0.41, 0.66, 0.26, 0.03, 0 ], [ 0.09, -0.14, 0.41, 0.66, 0.26, 0.03, 0 ],
			[ -0.56, -0.08, 0.396, 0.16, 0.13, 0.014, 10 ], [ 0.4, -0.08, 0.396, 0.16, 0.13, 0.014, 10 ] ],
		// The hen: a round body, its tail up behind, a head forward with a red comb (colour 1), dark eyes (6) and beak, two legs.
		hen: [ [ -0.12, -0.16, 0.14, 0.24, 0.32, 0.2, 0 ], [ -0.08, -0.25, 0.24, 0.16, 0.1, 0.16, 2 ], [ -0.065, 0.12, 0.3, 0.13, 0.12, 0.13, 0 ], [ -0.02, 0.15, 0.43, 0.04, 0.09, 0.05, 1 ],
			[ -0.07, 0.2, 0.37, 0.02, 0.02, 0.02, 6 ], [ 0.05, 0.2, 0.37, 0.02, 0.02, 0.02, 6 ], [ -0.02, 0.24, 0.33, 0.04, 0.05, 0.03, 2 ], [ -0.07, -0.02, 0, 0.03, 0.03, 0.14, 2 ], [ 0.04, -0.02, 0, 0.03, 0.03, 0.14, 2 ] ],
		// Flogue's winged ones (FlogueKinds): upright, a flat wing held out behind each shoulder.
		winged: [ [ -0.28, -0.18, 0, 0.56, 0.36, 1.25, 0 ], [ -0.2, -0.2, 1.25, 0.4, 0.4, 0.4, 0 ], [ -0.14, 0.2, 1.45, 0.08, 0.03, 0.08, 1 ], [ 0.06, 0.2, 1.45, 0.08, 0.03, 0.08, 1 ],
			[ -0.95, -0.3, 0.75, 0.7, 0.06, 0.65, 2 ], [ 0.25, -0.3, 0.75, 0.7, 0.06, 0.65, 2 ] ],
		// A head and nothing else, hanging in the air (Flogue's skulls, masks and faces: FlogueKinds): broad and flat, two red
		// eyes, a dark mouth under them.
		face: [ [ -0.3, -0.1, 0.9, 0.6, 0.2, 0.7, 0 ], [ -0.18, 0.1, 1.32, 0.1, 0.03, 0.1, 1 ], [ 0.08, 0.1, 1.32, 0.1, 0.03, 0.1, 1 ], [ -0.15, 0.1, 1.04, 0.3, 0.03, 0.08, 2 ] ],
		// The water snake's head: its body is its segments (Segmented).
		snake: [ [ -0.09, -0.1, 0, 0.18, 0.2, 0.12, 0 ], [ -0.07, 0.1, 0.06, 0.04, 0.02, 0.04, 1 ], [ 0.03, 0.1, 0.06, 0.04, 0.02, 0.04, 1 ] ],
	};
	// Shapes that are another's, bigger (by times in every way, or [ wide, long, tall ] times): the great bat, the pale bat's
	// (Ken, 16 Dec 2026: "make them big"); each of Flogue's placeholders not drawn as its shape is (FlogueKinds), named for it.
	// Each takes its head from the other's (Heads, below), and its arms, scaled as it is (Arms).
	let ScaledShapes = { 'great bat': { of: 'bat', by: 2.2 } };
	for( let k in FlogueKinds ) if( FlogueKinds[k].drawn === k ) ScaledShapes[k] = { of: FlogueKinds[k].shape, by: FlogueKinds[k].by };
	let scaleBy = (by) => typeof by == 'number' ? [ by, by, by ] : by;
	for( let name in ScaledShapes ) {
		let sc = ScaledShapes[name], [ bw, bl, bt ] = scaleBy( sc.by );
		if( !Shapes[sc.of] ) throw new Error( 'Entities: ScaledShapes.'+name+' is of '+sc.of+', not one of Shapes' );
		if( !( bw > 0 && bl > 0 && bt > 0 ) ) throw new Error( 'Entities: ScaledShapes.'+name+'.by is '+JSON.stringify( sc.by )+', not a number over 0 or [ wide, long, tall ]' );
		let lo = min( ...Shapes[sc.of].map( b => b[2] ) );	// its lowest stays where it is: bigger upward from there, not lifted
		Shapes[name] = Shapes[sc.of].map( ([x,y,z,sx,sy,sz,c]) => [ x*bw, y*bl, lo + ( z-lo )*bt, sx*bw, sy*bl, sz*bt, c ] );
		let arm = Arms[sc.of];
		if( arm ) Arms[name] = { shoulder: [ arm.shoulder[0]*bw, arm.shoulder[1]*bl, lo + ( arm.shoulder[2]-lo )*bt ], length: arm.length*bt };
	}
	// Each shape's head (Ken, 7 Dec 2026: a rock's "hit on the 'head' (selected by you) stuns eligible
	// entities"): the index of its head's box in Shapes, its eyes (colour 1) counting too (onHead); null,
	// no head to stun (the blob, the slug's eyes on stalks).
	let Heads = { winged: 1, face: 0, man: 3, elf: 3, dwarf: 3, upright: 1, thin: 1, squat: 1, beast: 1, blob: null, slug: null, spider: 1, bat: 1, hawk: 1, hen: 2, four: 1, frog: 1, snake: 0, gar: 0, lamprey: 0 };
	for( let name in ScaledShapes ) Heads[name] = Heads[ ScaledShapes[name].of ];
	let HeadNear = 0.06;		// blocks round the head a blow still counts on it
	for( let name in Shapes ) if( Heads[name] === undefined ) throw new Error( 'Entities: the shape '+name+' has no entry in Heads (js/entities.js)' );
	// Where a shape's Alarm Marks spread from (AlarmMarks), in its own frame: its head box's top middle, or, headless, its top's middle.
	let MarkAt = {};
	for( let name in Shapes ) {
		let bs = Shapes[name], h = Heads[name];
		if( h !== null ) { let [bx,by,bz,sx,sy,sz] = bs[h]; MarkAt[name] = [ bx+sx/2, by+sy/2, bz+sz ]; continue; }
		let lo = [ Infinity, Infinity ], hi = [ -Infinity, -Infinity ], top = -Infinity;
		for( let [bx,by,bz,sx,sy,sz] of bs ) { lo[0] = min( lo[0], bx ); lo[1] = min( lo[1], by ); hi[0] = max( hi[0], bx+sx ); hi[1] = max( hi[1], by+sy ); top = max( top, bz+sz ); }
		MarkAt[name] = [ (lo[0]+hi[0])/2, (lo[1]+hi[1])/2, top ];
	}
	// Each shape's marks' size (a scaled shape's bigger by as much: ScaledShapes), and how far toward the eye they're drawn: its half width.
	let MarkSize = {}, MarkFront = {}, MarkFace = {};
	for( let name in Shapes ) {
		// Its face, in its own frame: its head box's front middle, or, headless, its front's middle at its marks' height.
		let h = Heads[name], hb = h === null ? null : Shapes[name][h];
		MarkFace[name] = hb ? [ hb[0]+hb[3]/2, hb[1]+hb[4], hb[2]+hb[5]/2 ] : [ MarkAt[name][0], max( ...Shapes[name].map( b => b[1]+b[4] ) ), MarkAt[name][2]*0.75 ];
		MarkSize[name] = ScaledShapes[name] ? max( ...scaleBy( ScaledShapes[name].by ) ) : 1;
		let wide = 0; for( let [bx,by,,sx,sy] of Shapes[name] ) wide = max( wide, abs( bx ), abs( bx+sx ), abs( by ), abs( by+sy ) );
		MarkFront[name] = wide;
	}
	let Dark = 0.45;			// colour 2's share of its own colour
	// What folk wear (Ken, 11 Dec 2026: "give sentient species a different color shirt and pants and maybe
	// shoes as well"): by kind, each one's shirt, trousers, shoes and hair drawn from these as it's made
	// (Entities.add), so no two crowds look alike; its eyes Eyes. Every folk kind (Senses, folk) has its
	// own. barefoot: % who go without shoes, their feet their skin (Ken, 11 Dec 2026: "it also probably
	// wouldn't be weird if some people didn't wear shoes"). Hostile or warned, its Alarm Marks show it (AlarmMarks).
	let Clothes = {
		man: {
			shirt: [ [ 0.86, 0.82, 0.7 ], [ 0.45, 0.55, 0.68 ], [ 0.55, 0.6, 0.38 ], [ 0.7, 0.52, 0.28 ], [ 0.42, 0.4, 0.5 ], [ 0.62, 0.66, 0.66 ] ],
			pants: [ [ 0.36, 0.28, 0.2 ], [ 0.3, 0.32, 0.36 ], [ 0.5, 0.42, 0.3 ], [ 0.22, 0.25, 0.35 ] ],
			shoes: [ [ 0.22, 0.15, 0.1 ], [ 0.15, 0.13, 0.12 ], [ 0.35, 0.24, 0.14 ] ], barefoot: 20,
			hair: [ [ 0.2, 0.14, 0.09 ], [ 0.1, 0.08, 0.07 ], [ 0.55, 0.4, 0.2 ], [ 0.6, 0.58, 0.55 ], [ 0.45, 0.2, 0.1 ] ],
		},
		elf: {
			shirt: [ [ 0.35, 0.55, 0.4 ], [ 0.7, 0.75, 0.55 ], [ 0.5, 0.6, 0.75 ], [ 0.85, 0.85, 0.8 ] ],
			pants: [ [ 0.3, 0.38, 0.28 ], [ 0.45, 0.42, 0.35 ], [ 0.3, 0.33, 0.4 ] ],
			shoes: [ [ 0.38, 0.3, 0.2 ], [ 0.28, 0.3, 0.22 ] ], barefoot: 35,
			hair: [ [ 0.9, 0.85, 0.6 ], [ 0.85, 0.85, 0.85 ], [ 0.3, 0.2, 0.12 ], [ 0.12, 0.1, 0.1 ] ],
		},
		dwarf: {
			shirt: [ [ 0.47, 0.37, 0.25 ], [ 0.55, 0.3, 0.2 ], [ 0.35, 0.38, 0.3 ], [ 0.5, 0.45, 0.4 ], [ 0.3, 0.32, 0.42 ] ],
			pants: [ [ 0.3, 0.24, 0.18 ], [ 0.25, 0.25, 0.25 ], [ 0.4, 0.32, 0.22 ] ],
			shoes: [ [ 0.2, 0.14, 0.1 ], [ 0.14, 0.12, 0.11 ] ], barefoot: 5,
			hair: [ [ 0.45, 0.2, 0.08 ], [ 0.25, 0.16, 0.1 ], [ 0.12, 0.1, 0.08 ], [ 0.55, 0.53, 0.5 ], [ 0.75, 0.55, 0.3 ] ],
		},
	};
	let Eyes = [ 0.12, 0.1, 0.09 ];
	// A box's colour by its colour number (Shapes): 0 its own, 1 a red eye, 2 its own darker (Dark), or a folk's
	// hair; 3 its shirt, 4 its trousers, 5 its shoes, 6 its eyes (Clothes): in its own arrays, filled each
	// time (m.palette, made once). Unclothed, 3 to 6 are its own. Lit (EntityDraw): all but the red eye.
	let RedEye = [ 0.9, 0.1, 0.05 ];
	let Teeth = [ 0.93, 0.9, 0.8 ];	// colour 7: teeth (the gar's, the lamprey's)
	// A mouth drawn on its head's front (Mouths): colour 8 its teeth, 9 its mouth's dark.
	let MouthDark = [ 0.1, 0.03, 0.03 ];
	// Mouths (Ken, 14 Dec 2026, the ghoul: "we should see its mouth/teeth, which start yellowish white and come away red"):
	// by kind, its mouth on its head's front, box [x, y, z, wide, deep, high] in its own frame (Shapes'); teeth a row of n
	// above and below, each tooth [wide, deep, high], coloured color, bloodied once it has bitten one (m.bloodied); biting
	// (snapOf), its mouth opens opens blocks at the snap's height. Genuinely optional: most kinds draw none.
	let Mouths = {
		ghoul: { box: [ -0.11, 0.2, 1.29, 0.22, 0.012, 0.1 ], teeth: 3, tooth: [ 0.04, 0.025, 0.035 ], color: [ 0.92, 0.86, 0.6 ], bloodied: [ 0.72, 0.06, 0.04 ], opens: 0.08 },
	};
	// Its mouth's boxes now (Mouths), as Shapes' rows, the snap's share open (0..1).
	let mouthBoxes = (mo,open) => {
		let [x,y,z,w,dp,h] = mo.box, [tw,td,th] = mo.tooth, drop = mo.opens*open, out = [ [ x, y, z - drop, w, dp, h + drop, 9 ] ];
		for( let i=0 ; i<mo.teeth ; ++i ) {
			let tx = x + ( i + 0.5 )*w/mo.teeth - tw/2;
			out.push( [ tx, y, z + h - th, tw, td, th, 8 ], [ tx, y, z - drop, tw, td, th, 8 ] );
		}
		return out;
	};
	let paletteOf = (m) => {
		let pal = m.palette || ( m.palette = [ [0,0,0], RedEye, [0,0,0], [0,0,0], [0,0,0], [0,0,0], [0,0,0], Teeth, [0,0,0], MouthDark, [0,0,0] ] );
		let cl = m.clothes, look = lookOf( m ), tint = look ? look.tint : 1;
		let own = cl ? colorOf( m.kind ) : shownColorOf( m );	// clothed, its skin stays its own whatever its mood
		let shirt = cl ? cl.shirt : own;
		let set = (k,c,f) => { let o = pal[k]; o[0] = c[0]*f; o[1] = c[1]*f; o[2] = c[2]*f; };
		set( 0, own, cl ? tint : 1 );	// shownColorOf tints its own already
		set( 2, cl ? cl.hair : own, cl ? tint : Dark );
		set( 3, shirt, cl ? tint : 1 );
		set( 4, cl ? cl.pants : own, cl ? tint : 1 );
		set( 5, cl ? cl.shoes || own : own, cl ? tint : 1 );	// barefoot, its skin
		set( 6, cl ? Eyes : own, cl ? 1 : Dark );
		let mo = Mouths[m.kind];
		if( mo ) set( 8, m.bloodied ? mo.bloodied : mo.color, 1 );	// its teeth, red once it has bitten (Mouths)
		if( Markings[m.kind] ) set( 10, Markings[m.kind], tint );	// its markings (Markings)
		return pal;
	};
	// Each shape's eyes, where they aren't its colour 1 boxes: the folk's, in colour 2 as their hair is
	// (indices in Shapes). Blinded, each is drawn as an X (EntityDraw).
	let EyeBoxes = { man: [ 5, 6 ], elf: [ 6, 7 ], dwarf: [ 5, 6 ], hen: [ 4, 5 ] };
	for( let k in Senses ) if( Senses[k].folk && !Clothes[k] ) throw new Error( 'Entities: the '+k+' is folk (Senses) with no Clothes (js/entities.js): give it its own' );
	// A kind's markings, colour 10 of its shape (the night hawk's white wing patches); a kind whose shape has colour 10 has them.
	let Markings = { 'night hawk': [ 0.93, 0.92, 0.88 ] };
	for( let k in Senses ) if( Shapes[ sensesOf( k ).shape || 'upright' ] && Shapes[ sensesOf( k ).shape || 'upright' ].some( b => b[6] == 10 ) && !Markings[k] ) throw new Error( 'Entities: the '+k+'\'s shape has markings (colour 10) but it has none in Markings (js/entities.js)' );
	let EyeBar = 1.5, EyeBarThin = 0.25;	// an X's bar, times its eye's size long, and times that thick
	let XBars = [ PI/4, -PI/4 ], NoBars = [ 0 ];	// an X's two bars' turns; a box drawn as itself
	for( let name in EyeBoxes ) for( let i of EyeBoxes[name] ) if( !Shapes[name] || !Shapes[name][i] ) throw new Error( 'Entities: EyeBoxes.'+name+' names box '+i+', not one of its shape\'s (Shapes)' );
	let ShapeTop = {};			// each shape's top, blocks over its feet
	for( let name in Shapes ) {
		ShapeTop[name] = max( ...Shapes[name].map( b => b[2]+b[5] ) );
		if( HeadTop[name] === undefined ) HeadTop[name] = ShapeTop[name] + 0.15;
	}
	let MaxBoxes = 15;		// boxes an entity draws at most: its shape's, and two arms' two each, sleeve and hand (folk: clothed, an elf 13; a ghoul with its mouth 15)
	let ArmSides = [ false, true ];	// its arms: right, then left (armNow)
	let Hand = 0.12;		// m of an arm's end that's its hand (EntityDraw, boxesOf)
	for( let name in Arms ) if( Arms[name].length <= Hand ) throw new Error( 'Entities: the '+name+'\'s arm (Arms) is no longer than its hand (Hand)' );
	for( let name in Shapes ) if( Shapes[name].length + ( Arms[name] ? 4 : 0 ) > MaxBoxes ) throw new Error( 'Entities: the shape '+name+' has more boxes than MaxBoxes (js/entities.js)' );
	for( let kind in Mouths ) {
		if( !Senses[kind] ) throw new Error( 'Entities: Mouths.'+kind+' is no kind of Senses' );
		let shape = Senses[kind].shape || 'upright';
		if( Shapes[shape].length + ( Arms[shape] ? 4 : 0 ) + 1 + 2*Mouths[kind].teeth > MaxBoxes ) throw new Error( 'Entities: the '+kind+'\'s mouth (Mouths) takes it past MaxBoxes (js/entities.js)' );
	}
	let SmallTop = 0.8;			// a small one's crawling body's height (js/body.js): its shape draws under it
	let shapeOf = (kind) => {
		let shape = sensesOf( kind ).shape || 'upright';	// upright unless it says otherwise: tall kinds stand
		if( !Shapes[shape] ) throw new Error( 'Entities: the '+kind+'\'s shape "'+shape+'" isn\'t one of Shapes (js/entities.js)' );
		if( sizeOf( kind ) == 'small' && ShapeTop[shape] > SmallTop ) throw new Error( 'Entities: the '+kind+' is small but its shape "'+shape+'" draws '+ShapeTop[shape]+' tall, over its crawling body\'s '+SmallTop+': give it a low shape in Senses (js/entities.js)' );
		return shape;
	};

	// The light entity m is drawn in, into out ([r,g,b]): the flood's where its middle is (its
	// brightest channel, never quite dark), and a town's magic sun's, sun (or null), as on a face
	// turned to it (Ken, 3 Dec 2026, s3; js/sun.js, towardAt), warm white. Its Alarm Marks are unlit (AlarmMarks), so they
	// show anywhere (Ken, 2 Dec 2026: "i can not see ghouls turn a color because they are so dark colored"). Its boxes'
	// shades (Faces) make one side brighter than another.
	let entityLight = (m,world,sun,out) => {
		let p = m.pos, i = world.index( floor(p.x), floor(p.y), floor(p.z+1) );
		let light = lightAt( max( world.levelAtIndex( 0, i ), world.levelAtIndex( 1, i ), world.levelAtIndex( 2, i ) ) ) * 0.85 + 0.15;	// the flood's and the lantern's
		let u = sun ? sun.towardAt( p.x, p.y, p.z + 0.5*ShapeTop[ shapeOf( m.kind ) ] ) : 0;
		out[0] = light + u*SunColor[0]; out[1] = light + u*SunColor[1]; out[2] = light + u*SunColor[2];
		return out;
	};
	let Stride = 10;			// floats a vertex: its place, colour, normal, sheen (EntityDraw)
	let Lit = new Float64Array(3);	// entityLight's out, for EntityDraw and Entities.lightOf

	class EntityDraw {
		constructor(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( vertex, gl.VERTEX_SHADER ).fetch( fragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uFogColor', 'uFogRange', 'uEye', 'uTime' ] ) this[u] = gl.getUniformLocation( p, u );
			for( let a of [ 'aPos', 'aColor', 'aNormal', 'aGloss' ] ) this[a] = gl.getAttribLocation( p, a );
			this.buffer = gl.createBuffer();
			this.data = new Float32Array( 4096 );
		}
		draw(render,list,world) {
			if( !list.length ) return;
			let gl = this.gl, n = 0, sun = sunOf( render, world );
			let need = list.length * ( MaxBoxes + 4 + MaxSegments + 1 ) * 36 * Stride;	// blinded, each eye two bars (EyeBar); segments (Segmented); its marks (Marks), 18 vertices at most
			if( this.data.length < need ) this.data = new Float32Array( need*2 );
			let d = this.data;
			let now = gameTime();
			for( let m of list ) {
				let [R,F,U] = basisOf( m ), sg = segmentsOf( m.kind ), chain = sg ? m.chain : null, posedF = sg ? chainOf( m ) : null;
				if( sg ) chain = m.chain;
				// Posed (Segmented: hanging, or fastened on one's face), its head faces along its chain's first segment, or posedF.
				if( sg && ( m.hang || posedF ) ) {
					let f = posedF || unit3( [ chain[0][0]-chain[1][0], chain[0][1]-chain[1][1], chain[0][2]-chain[1][2] ] );
					let up = abs( f[2] ) > 0.95 ? [ sin( m.body.yaw ), cos( m.body.yaw ), 0 ] : [ 0, 0, 1 ];
					let dot = f[0]*up[0] + f[1]*up[1] + f[2]*up[2], u = unit3( [ up[0]-f[0]*dot, up[1]-f[1]*dot, up[2]-f[2]*dot ] );
					F = f; U = u; R = [ f[1]*u[2]-f[2]*u[1], f[2]*u[0]-f[0]*u[2], f[0]*u[1]-f[1]*u[0] ];
				}
				// A chomp's shiver shakes it (Ken: "they vibrate then dart in").
				let k = m.strike, jx = 0, jy = 0;
				if( k && k.form == 'chomp' && k.phase == 'shiver' ) { let j = blowOf( m.kind ).jitter; jx = sin( now*97 )*j; jy = cos( now*71 )*j; }
				// Stunned, it sways, dazed (Conditions).
				if( m.conditions.stunned !== undefined && now < m.conditions.stunned ) { jx = sin( now*5 )*0.05; jy = cos( now*3.7 )*0.03; }
				// A shrugged blow bobbles its top (Bobble): its upper boxes sway and squash, dying away.
				let bob = now - m.bobbleAt < Bobble.len ? sin( (now - m.bobbleAt)*Bobble.hz*2*PI ) * ( 1 - (now - m.bobbleAt)/Bobble.len ) : 0;
				let o = originOf( m ), p = { x: o[0] + jx, y: o[1] + jy, z: o[2] };	// rolling, its length's end (originOf)
				if( sg && ( m.hang || posedF ) ) for( let [k,q] of [ [ 'x', 0 ], [ 'y', 1 ], [ 'z', 2 ] ] ) p[k] = chain[0][q] - R[q]*sg.at[0] - F[q]*sg.at[1] - U[q]*sg.at[2];	// its attach on its chain
				let blind = m.conditions.blinded > now, eyes = EyeBoxes[ shapeOf( m.kind ) ];	// blinded, its eyes X's
				entityLight( m, world, sun, Lit );
				let look = lookOf( m ), lr = Lit[0], lg = Lit[1], lb = Lit[2], gloss = max( glossOf( m.kind ), look ? look.gloss : 0 ) * max( lr, lg, lb );	// oiled, it shines (Conditions, look)
				let pal = paletteOf( m ), base = pal[3];	// its arm's (a sleeve: its shirt, or unclothed its own)
				// Its shape; crouching ever lower, readying a leap (Ken: "they crouch ever lower until springing").
				let snap = snapOf( m, now ), mo = Mouths[m.kind];
				let shape = shapeOf( m.kind ), boxes = mo ? Shapes[shape].concat( mouthBoxes( mo, snap/max( 1e-6, blowOf( m.kind ).bite ? blowOf( m.kind ).bite.reach : 1 ) ) ) : Shapes[shape], crouch = k && k.leap && k.phase == 'ready' ? 1 - blowOf( m.kind ).crouch*min( 1, (now - k.t0)/blowOf( m.kind ).ready ) : 1;
				// Its arms: each a box from its shoulder along its way now (shapes with arms in Arms only; the others have
				// none by design: a leap's strike has no arm), its right, then its left, its shoulder mirrored across.
				let arm = Arms[shape], sh0 = arm && shoulderOf( m, arm ), ArmLength = arm && arm.length;
				if( arm ) for( let left of ArmSides ) {
					let a = armNow( m, gameTime(), left ), sh = left ? [ -sh0[0], sh0[1], sh0[2] ] : sh0;
					let side = unit3( Math.abs(a[2]) > 0.9 ? [ 1, 0, 0 ] : [ -a[1], a[0], 0 ] ), up = [ a[1]*side[2]-a[2]*side[1], a[2]*side[0]-a[0]*side[2], a[0]*side[1]-a[1]*side[0] ];
					let h = 0.07, corner = (along,i,j) => toWorld( m, [ sh[0] + a[0]*along + (side[0]*i + up[0]*j)*h, sh[1] + a[1]*along + (side[1]*i + up[1]*j)*h, sh[2] + a[2]*along + (side[2]*i + up[2]*j)*h ] );
					// Two boxes: its sleeve (base: a folk's shirt, else its own), and its hand, Hand long, its skin
					// (Ken, 11 Dec 2026: "whatever color the head is the hands should also be").
					for( let [from,to,armCol] of [ [ 0, ArmLength - Hand, base ], [ ArmLength - Hand, ArmLength, pal[0] ] ] ) for( let [qa,qb,qc,qd] of [ [ [0,-1,-1],[0,1,-1],[0,1,1],[0,-1,1] ], [ [1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1] ], [ [0,-1,-1],[1,-1,-1],[1,-1,1],[0,-1,1] ], [ [0,1,-1],[1,1,-1],[1,1,1],[0,1,1] ], [ [0,-1,-1],[1,-1,-1],[1,1,-1],[0,1,-1] ], [ [0,-1,1],[1,-1,1],[1,1,1],[0,1,1] ] ] ) {
						for( let v of [ qa, qb, qc, qa, qc, qd ] ) {
							let w = corner( from + v[0]*( to - from ), v[1], v[2] );
							d[n++] = w[0]; d[n++] = w[1]; d[n++] = w[2];
							let col = !left && m.strike && m.strike.phase == 'sweep' ? [ 1, 0.85, 0.6 ] : armCol;	// the swinging arm lit
							d[n++] = col[0]*0.7*lr; d[n++] = col[1]*0.7*lg; d[n++] = col[2]*0.7*lb;
							d[n++] = 0; d[n++] = 0; d[n++] = 1; d[n++] = 0;	// an arm has no sheen
						}
					}
				}
				for( let i=0 ; i<boxes.length ; ++i ) {
					let [bx,by,bz,sx,sy,sz,ci] = boxes[i];
					let col = pal[ci], lit = ci != 1;
					let top = bob && bz >= 0.5*ShapeTop[shape];	// a box of its top half, bobbling
					bz *= crouch*m.stature; sz *= m.stature; if( ci != 1 ) sz *= crouch;	// its own height (stature); crouched, all lower; its eyes keep their size
					if( top ) { bx += bob*Bobble.amp; sz *= 1 + bob*Bobble.squash; }
					if( i === Heads[shape] || ci == 1 || ci == 8 || ci == 9 ) by += snap;	// biting, its head, eyes and mouth snap forward (Attacks.grab, bite)
					// Blinded, an eye is an X (Ken, 8 Dec 2026: "turn their bright glowing eyes into little red X's"):
					// two bars across its face, EyeBar times its size long, each turned 45 degrees.
					let bars = blind && ( eyes ? eyes.includes( i ) : ci == 1 ) ? XBars : NoBars;
					for( let bar of bars ) {
					let L = bar ? max( sx, sz )*EyeBar : 0, T = L*EyeBarThin, ca = bar ? cos( bar ) : 1, sa = bar ? sin( bar ) : 0;
					let mx = bx + sx/2, mz = bz + sz/2;	// the eye's middle, across and up
					for( let [a,b2,c2,e,shade,nm] of Faces ) {
						// A bar's own frame: x along it, z across it, in its face's plane; a box's, its own.
						let n0 = bar ? nm[0]*ca - nm[2]*sa : nm[0], n2 = bar ? nm[0]*sa + nm[2]*ca : nm[2];
						let nx = n0*R[0] + nm[1]*F[0] + n2*U[0], ny = n0*R[1] + nm[1]*F[1] + n2*U[1], nz = n0*R[2] + nm[1]*F[2] + n2*U[2];
						for( let v of [ a, b2, c2, a, c2, e ] ) {
							let lx = bx + v[0]*sx, ly = by + v[1]*sy, lz = bz + v[2]*sz;
							if( bar ) { let u = (v[0]-0.5)*L, w = (v[2]-0.5)*T; lx = mx + u*ca - w*sa; lz = mz + u*sa + w*ca; ly = by + v[1]*sy + 0.004; }
							// Its own frame in the world (basisOf): standing, turned by its yaw; up a wall, its underside to it.
							d[n++] = p.x + lx*R[0] + ly*F[0] + lz*U[0]; d[n++] = p.y + lx*R[1] + ly*F[1] + lz*U[1]; d[n++] = p.z + lx*R[2] + ly*F[2] + lz*U[2];
							let f = lit ? shade : 0;	// its eyes, red, unlit
							d[n++] = f ? col[0]*f*lr : col[0]; d[n++] = f ? col[1]*f*lg : col[1]; d[n++] = f ? col[2]*f*lb : col[2];
							d[n++] = nx; d[n++] = ny; d[n++] = nz; d[n++] = lit ? gloss : 0;
						}
					}
					}
				}
				// Its Alarm Marks (AlarmMarks): strokes fanned out over its head's top, flat to the eye (the view's right and up),
				// unlit, the same from either side; seen from AlarmBelow under its head's top, laid flat before its face, facing down.
				let mk = alarmMarkOf( m );
				if( mk ) {
					let at = MarkAt[shape], v = render.viewMatrix, rx = v[0], ry = v[4], rz = v[8], ux = v[1], uy = v[5], uz = v[9];
					let ax = at[0], ay = at[1], az = at[2]*crouch*m.stature;
					let ms = MarkSize[shape], over = MarkOver*ms;
					let camX = -( v[0]*v[12] + v[1]*v[13] + v[2]*v[14] ), camY = -( v[4]*v[12] + v[5]*v[13] + v[6]*v[14] ), camZ = -( v[8]*v[12] + v[9]*v[13] + v[10]*v[14] );
					let up = p.z + ax*R[2] + ay*F[2] + az*U[2] - camZ, flat = up >= AlarmBelow && up >= hypot( p.x - camX, p.y - camY )*tan( AlarmSteep*PI/180 );
					let cx, cy, cz, nx, ny, nz;
					if( flat ) {
						let fc = MarkFace[shape], fx = fc[0], fy = fc[1], fz = fc[2]*crouch*m.stature;
						cx = p.x + fx*R[0] + fy*F[0] + fz*U[0] + F[0]*over; cy = p.y + fx*R[1] + fy*F[1] + fz*U[1] + F[1]*over; cz = p.z + fx*R[2] + fy*F[2] + fz*U[2] + F[2]*over;
						rx = R[0]; ry = R[1]; rz = R[2]; ux = F[0]; uy = F[1]; uz = F[2];	// its right and ahead, in place of the view's right and up
						nx = -U[0]; ny = -U[1]; nz = -U[2];	// facing down, to one under it
					}
					else {
						cx = p.x + ax*R[0] + ay*F[0] + az*U[0] + ux*over; cy = p.y + ax*R[1] + ay*F[1] + az*U[1] + uy*over; cz = p.z + ax*R[2] + ay*F[2] + az*U[2] + uz*over;
						// Brought toward the eye by its shape's half width (MarkFront), so its own body never hides them.
						let ex = camX - cx, ey = camY - cy, ez = camZ - cz, el = hypot( ex, ey, ez );
						if( el > 1e-6 ) { let f = min( MarkFront[shape], el*0.5 )/el; cx += ex*f; cy += ey*f; cz += ez*f; ms *= 1 - f; }	// as big to the eye as where they were
						nx = -( ry*uz - rz*uy ); ny = -( rz*ux - rx*uz ); nz = -( rx*uy - ry*ux );	// toward the eye
					}
					for( let s=0 ; s<mk.n ; ++s ) {
						let ang = ( mk.n == 1 ? 0 : -mk.fan + 2*mk.fan*s/( mk.n-1 ) )*PI/180, sa = sin( ang ), ca = cos( ang );
						let dx = rx*sa + ux*ca, dy = ry*sa + uy*ca, dz = rz*sa + uz*ca;		// along the stroke, outward
						let wx = rx*ca - ux*sa, wy = ry*ca - uy*sa, wz = rz*ca - uz*sa;		// across it
						for( let [i,j] of [ [0,-1], [1,-1], [1,1], [0,-1], [1,1], [0,1] ] ) {
							let r = ( i ? MarkOut : MarkIn )*ms, t = j*MarkThick*ms/2;
							d[n++] = cx + dx*r + wx*t; d[n++] = cy + dy*r + wy*t; d[n++] = cz + dz*r + wz*t;
							d[n++] = mk.color[0]; d[n++] = mk.color[1]; d[n++] = mk.color[2];
							d[n++] = nx; d[n++] = ny; d[n++] = nz; d[n++] = 0;
						}
					}
				}
				// Its segments (Segmented), each a box between two points of its chain, tapering to its tail, lit as its body.
				if( sg ) {
					let col = pal[ sg.color ];
					for( let i=0 ; i<sg.n ; ++i ) {
						let a = chain[i], b = chain[i+1], fx = a[0]-b[0], fy = a[1]-b[1], fz = a[2]-b[2], len = hypot( fx, fy, fz );
						if( len < 1e-4 ) continue;	// bunched at a short trail's end: nothing to draw
						let f = [ fx/len, fy/len, fz/len ], up = abs( f[2] ) > 0.95 ? [ F[0], F[1], 0 ] : [ 0, 0, 1 ];
						let dot = f[0]*up[0] + f[1]*up[1] + f[2]*up[2], u = unit3( [ up[0]-f[0]*dot, up[1]-f[1]*dot, up[2]-f[2]*dot ] );
						let r = [ f[1]*u[2]-f[2]*u[1], f[2]*u[0]-f[0]*u[2], f[0]*u[1]-f[1]*u[0] ];
						let sh = 1 - ( 1 - sg.taper )*i/max( 1, sg.n-1 ), hx = sg.size[0]*sh/2, hz = sg.size[1]*sh/2, hy = len*0.55;
						let cx = ( a[0]+b[0] )/2, cy = ( a[1]+b[1] )/2, cz = ( a[2]+b[2] )/2;
						for( let [qa,qb,qc,qe,shade,nm] of Faces ) {
							let nx = nm[0]*r[0] + nm[1]*f[0] + nm[2]*u[0], ny = nm[0]*r[1] + nm[1]*f[1] + nm[2]*u[1], nz = nm[0]*r[2] + nm[1]*f[2] + nm[2]*u[2];
							for( let v of [ qa, qb, qc, qa, qc, qe ] ) {
								let lx = ( v[0]-0.5 )*2*hx, ly = ( v[1]-0.5 )*2*hy, lz = ( v[2]-0.5 )*2*hz;
								d[n++] = cx + lx*r[0] + ly*f[0] + lz*u[0]; d[n++] = cy + lx*r[1] + ly*f[1] + lz*u[1]; d[n++] = cz + lx*r[2] + ly*f[2] + lz*u[2];
								d[n++] = col[0]*shade*lr; d[n++] = col[1]*shade*lg; d[n++] = col[2]*shade*lb;
								d[n++] = nx; d[n++] = ny; d[n++] = nz; d[n++] = gloss;
							}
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
			gl.uniform3f( this.uEye, render.camPos[0], render.camPos[1], render.camPos[2] );
			gl.uniform1f( this.uTime, now % 1000 );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d.subarray(0,n), gl.DYNAMIC_DRAW );
			let at = 0;
			for( let [a,size] of [ [ this.aPos, 3 ], [ this.aColor, 3 ], [ this.aNormal, 3 ], [ this.aGloss, 1 ] ] ) {
				gl.enableVertexAttribArray( a );
				gl.vertexAttribPointer( a, size, gl.FLOAT, false, Stride*4, at*4 );
				at += size;
			}
			gl.disable( gl.CULL_FACE );
			gl.drawArrays( gl.TRIANGLES, 0, n/Stride );
			gl.enable( gl.CULL_FACE );
			for( let a of [ this.aPos, this.aColor, this.aNormal, this.aGloss ] ) gl.disableVertexAttribArray( a );
		}
	}

	return {
		Entities: Entities,
		Nav: Nav,
		Senses: Senses,		// the kinds (js/box.js names one)
		FlogueKinds: FlogueKinds,	// Flogue's placeholders (js/boxes.js, flogue-lineup)
		EntitySpeed: EntitySpeed,	// every entity's speed, times its kind's (js/settings.js, Entity speed)
		Conditions: Conditions,		// the wetnesses and burning, the player's too (js/play.js, soak, ignite)
		Inflicts: Inflicts,			// what a blow of a type leaves on one (js/play.js, inflicted)
		Wetnesses: Wetnesses,		// those of them one is soaked in, the player's too (js/play.js, soak)
		Factions: Factions,			// who fights whom on sight (d2, 16 Dec 2026); FactionOf, each kind's
		FactionOf: FactionOf,
		Bulk: BulkOf,		// each kind's size: small, medium or large (its memorial: js/play.js)
		Natures: Natures,			// what each kind is and eats, and its people: community rolls a mind for a kind with one (a1)
	};
});
