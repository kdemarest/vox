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
	//     sweeps blocks the blow (Monsters.tap): the blow stops and it staggers a moment.
	//   - combat (Ken, 7 Dec 2026; design.md, "Combat"): each has MonsterHP; the player's weapon
	//     strikes it (js/combat.js; struck), hopping it back by its kind's share (knockOf), and at
	//     none it dies, its boxes flying apart (die). Its blows come in five forms (attackOf: swing,
	//     chomp, leap, charge, touch), one begun each AttackEvery seconds at most; one that lands
	//     hops the player back a block and shakes the view (hitPlayer), harming nothing yet. It moves
	//     at MonsterSpeed.scale of its kind's speed (the settings' slider); a fall (Falls) hurts it
	//     (fell). A kind with a perch (a spider's) waits up a wall and leaps from there. Every
	//     blow, build and trait is data: Attacks, KnockShares, Senses.
	//
	//   new Monsters( render, world, carving, playerBody, play )	then frame() each frame

	let { Mat, Compass, ck, FluidOf } = CarveParts;
	let { atan2, sin, cos, hypot, floor, abs, min, max, PI } = Math;

	let ThinkEvery = 0.2;		// seconds between a mind's thoughts (staggered)
	let ActiveRange = 48;		// blocks from the player a monster moves in; farther, it waits
	let PerfActive = Perf.section( '#monsters' );	// monsters that stepped this frame, in the performance log (js/perf.js)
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
	let Rat = { warn: 3, warnSound: 'Squeak', sight: 6, dark: 6, hear: 1.5, smell: 14, likes: [ 'food' ], keep: 4, shy: true, attack: 'leap', beast: true, leaves: { name: 'food', count: 1 }, bite: { ill: 'rat bite', chance: 0.3 }, shape: 'beast', size: 'small', mind: true, onFire: 'bolt', douses: 'fire', swims: true };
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
	let Kobold = { mind: true, hands: true, size: 'tall', shape: 'thin', sight: 14, dark: 3, hear: 1, smell: 0, climbs: true, hostile: true, onFire: 'roll', douses: 'oil' };
	let Senses = {
		default:			{ mind: true, hands: true, size: 'tall', sight: 14, dark: 3, hear: 1, smell: 0, onFire: 'roll', douses: 'oil', swims: true },
		'kobold miner':		Kobold,
		'kobold foreman':	Kobold,
		'goblin archer':	{ mind: true, hands: true, size: 'tall', shape: 'squat', sight: 14, dark: 3, hear: 1, smell: 0, climbs: true, hostile: true, onFire: 'rage', douses: 'fire' },
		skeleton:			{ mind: false, hands: true, unstunned: true, size: 'tall', speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 14, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5, onFire: 'heedless', breathes: false, unblinded: true },
		'skeleton warrior':	{ mind: false, hands: true, unstunned: true, size: 'tall', speed: 0.7, hostile: true, warn: 3.5, warnSound: 'Rattle', sight: 14, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5, onFire: 'heedless', breathes: false, unblinded: true },
		'skeleton archer':	{ mind: false, hands: true, unstunned: true, size: 'tall', speed: 0.7, warn: 3.5, warnSound: 'Rattle', sight: 18, dark: 8, hear: 1, smell: 0, angeredBy: 'bones', warnBones: 1.5, bones: true, angerNear: 2, calmBeyond: 5, onFire: 'heedless', breathes: false, unblinded: true },
		ghoul:				{ mind: false, hands: true, closes: true, unstunned: true, size: 'tall', sight: 0, dark: 0, blind: true, life: 8, hear: 1, smell: 10, likes: [ 'dead flesh' ], keep: 0, angeredBy: 'bones', warnBones: 1.5, warnSound: 'Groan', patrols: true, onFire: 'heedless', breathes: false, unblinded: true },
		ghost:				{ mind: false, hands: true, incorporeal: true, unstunned: true, flies: true, size: 'tall', sight: 12, dark: 12, hear: 0.5, smell: 0, onFire: 'heedless', breathes: false, unblinded: true },
		wraith:				{ mind: false, hands: true, incorporeal: true, unstunned: true, flies: true, size: 'tall', sight: 14, dark: 14, hear: 0.5, smell: 0, onFire: 'heedless', breathes: false, unblinded: true },
		'giant rat':		Rat,
		'rat swarm':		Object.assign( {}, Rat, { sight: 5, dark: 5 } ),
		'sewer ooze':		{ saltBane: true, mind: false, size: 'small', shape: 'blob', sight: 0, dark: 0, hear: 1, smell: 6, likes: [ 'food' ], blind: true, keep: 0, speed: 0.35, attack: 'touch', knock: 0, shrugs: true, seeps: true, engulfs: true, climbs: 'any', letsGo: 0.5,
								carries: { chance: 0.5, things: [ { names: [ 'rock' ], count: [ 1, 1 ], weight: 6 }, { names: [ 'gold' ], count: [ 2, 6 ], weight: 3 }, { names: [ 'wrench', 'pickaxe', 'hammer', 'crowbar' ], count: [ 1, 1 ], weight: 1 } ] },
								ceiling: { near: 6, ahead: 2, look: 35, says: 'Squelch' }, belly: true, falls: { from: Infinity, every: 1 }, gloss: 'strong', onFire: 'heedless', breathes: false, unblinded: true },
		cultist:			{ mind: true, hands: true, size: 'tall', sight: 14, dark: 0, hear: 1, smell: 0, onFire: 'roll', douses: 'oil', swims: true },
		smuggler:			{ mind: true, hands: true, size: 'tall', sight: 14, dark: 0, hear: 1, smell: 0, onFire: 'roll', douses: 'oil', swims: true },
		cutthroat:			{ mind: true, hands: true, size: 'tall', sight: 14, dark: 0, hear: 1.2, smell: 0, onFire: 'roll', douses: 'oil', swims: true },
		'drowned one':		{ mind: false, hands: true, size: 'tall', sight: 10, dark: 6, hear: 1, smell: 0, onFire: 'heedless', breathes: false },
		'giant frog':		{ mind: true, size: 'tall', sight: 10, dark: 6, hear: 1, smell: 6, likes: [ 'food' ], beast: true, attack: 'leap', onFire: 'bolt', douses: 'fire', swims: true, breathes: false },
		'water snake':		{ mind: true, size: 'small', shape: 'snake', sight: 6, dark: 6, hear: 1, smell: 10, likes: [ 'food' ], beast: true, attack: 'chomp', onFire: 'bolt', douses: 'fire', swims: true, breathes: false },
		'cave spider':		{ mind: true, size: 'small', shape: 'spider', sight: 8, dark: 10, hear: 1.5, smell: 8, likes: [ 'food' ], hostile: true, attack: 'leap', attackWith: { from: 4 }, legs: 8, perch: { up: 4, look: 3, every: 2, climb: 0.5, struckOff: true }, belly: true, onFire: 'bolt', douses: 'fire' },
		goblin:				{ mind: true, size: 'tall', shape: 'squat', sight: 14, dark: 8, hear: 1, smell: 0, likes: [ 'food' ], climbs: true, hostile: true, onFire: 'rage', douses: 'fire' },
		'cave bear':		{ mind: true, lasts: { stunned: 0.5 }, size: 'tall', shape: 'four', sight: 8, dark: 6, hear: 1, smell: 16, likes: [ 'food', 'honey' ], beast: true, attack: 'charge', legs: 4, leaves: { name: 'food', count: 2 }, onFire: 'rage', douses: 'fire', swims: true },
		'giant bat':		{ mind: true, size: 'small', shape: 'bat', flies: true, minAltitude: 1.2, stunnedAnywhere: true, sight: 3, dark: 3, hear: 2.5, smell: 0, beast: true, attack: 'chomp', onFire: 'bolt' },
		'giant slug':		{ saltBane: true, mind: false, size: 'small', shape: 'slug', sight: 2, dark: 2, hear: 0.5, smell: 8, likes: [ 'food' ], beast: true, attack: 'chomp', onFire: 'heedless' },
		// Folk (Ken, 3 Dec 2026: "Create three new classes of creature: Man, Elf, Dwarf with obvious
		// characteristics"; Shapes: man, elf, dwarf): people, with minds (they flee fire) and hands
		// (doors), climbing ladders, tall for pathing. Not hostile, as nothing is by default, nor drawn
		// to anything (no likes). Elves see a little in the dark and hear keenly; dwarves see in it as
		// goblins do; men not at all. vary: each one's height differs from its kind's by up to that
		// fraction either way (Monsters.add, stature): men only ("1.5 on average").
		man:				{ mind: true, hands: true, folk: true, size: 'tall', shape: 'man', vary: 0.05, sight: 14, dark: 0, hear: 1, smell: 0, climbs: true, onFire: 'roll', douses: 'oil', swims: true },
		elf:				{ mind: true, hands: true, folk: true, size: 'tall', shape: 'elf', sight: 16, dark: 3, hear: 1.5, smell: 0, climbs: true, onFire: 'roll', douses: 'oil', swims: true },
		dwarf:				{ mind: true, hands: true, folk: true, size: 'tall', shape: 'dwarf', sight: 12, dark: 8, hear: 1, smell: 0, climbs: true, onFire: 'roll', douses: 'oil', swims: true },
	};
	// Combat's (Ken, 7 Dec 2026; design.md, "Combat"): hostile, it chases and strikes one on sight
	// (Ken, d1: goblins, kobolds, spiders, skeleton warriors); beast, a natural animal, which acts
	// as a rat does (Ken: "as a rule natural animals act like the rat in terms of aggression"): calm,
	// it panics cornered or hurt, and only then strikes; folk, townsfolk, struck for no harm and never
	// fighting back (Ken, d2); any other, angered by a blow (struck). attack, its blow's form
	// (Attacks; Ken: "use your discretion to assign it per monster"), attackWith, its own numbers
	// for it (a spider's leap from 4: "jump at a range of 4 horizontal blocks"); perch, it waits up
	// a wall (PerchFields); belly, its underside to what it's on, a wall too (basisOf); legs, flies,
	// size: its build, which says its share of a knock back (KnockShares), or knock, its own;
	// hp, falls: its own, if not every monster's (MonsterHP, Falls; the ooze's none: it drops from
	// ceilings); leaves, what it becomes, dead (a rat a food, a four-legged beast two: "all the
	// other monsters drop nothing"). ceiling (Ken, 7 Dec 2026, the ooze's): it starts on the ceiling
	// over where it's put, never moving, till it drops (hangStep): near, blocks over one's feet at
	// most from which it drops the moment one is under it; higher, it drops once one looks toward
	// where it would land (within look degrees), at least ahead blocks off, so one sees it fall; says,
	// its sound as it drops. Harmed in any way, it drops. gloss, a sheen on it as on the fluids'
	// tops (js/dataBlocks.js gloss: strong, the oils'; subtle, water's; MonsterDraw).
	// shrugs (Ken, 7 Dec 2026: "no weapon hurts ooze, nor hands. it's response is to bobble its top a
	// bit, and it is never knocked back"): the player's blows, struck or thrown, do it no harm; its top
	// bobbles (MonsterDraw, Bobble). Fire still burns it (burned). unstunned: a blow to its head never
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
	// its count's least and most; stuck in its top half (Monsters.carry; js/play.js, stickIn), it drops
	// where it dies, as all stuck in it does.
	let sensesOf = (kind) => Senses[kind] || Senses.default;
	for( let kind in Senses ) { let l = Senses[kind].likes; if( l !== undefined && !( Array.isArray( l ) && l.length && l.every( n => typeof n == 'string' ) ) ) throw new Error( 'Monsters: Senses[\''+kind+'\'].likes is a list of the things\' names that draw it, not '+JSON.stringify( l ) ); }
	// Fire and water (Ken, 8 Dec 2026: "brainless monsters who are on fire just do what they're going to
	// do, but Smart ones will run to nearby water and get in it, then crouch to crawl if they can";
	// "really smart monsters, once they have been covered in oil, jump into water to wash it off them
	// before anything bad happens. such washing takes about four seconds"; "goblins will not wash"; 9 Dec:
	// "go build it all"). Each kind says, in Senses:
	//   onFire, what it does burning with no water in reach (OnFire): heedless, it carries on; bolt, it
	//     runs about in blind panic; rage, it comes straight for one; roll, it drops and rolls.
	//   douses: 'fire', burning, it makes for water in reach (WaterReach) and gets under; 'oil', that, and
	//     soaked in oil it goes to wash it off (WashFor under) before anything lights it; genuinely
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
		if( !OnFire[ sn.onFire ] ) throw new Error( 'Monsters: the '+kind+'\'s onFire (Senses) is '+sn.onFire+', not one of OnFire: '+Object.keys( OnFire ).join(', ') );
		if( sn.douses !== undefined && !Douses[ sn.douses ] ) throw new Error( 'Monsters: the '+kind+'\'s douses (Senses) is \'fire\', \'oil\' or left out, not '+sn.douses );
		for( let f of [ 'swims', 'breathes', 'unblinded' ] ) if( sn[f] !== undefined && sn[f] !== true && sn[f] !== false ) throw new Error( 'Monsters: the '+kind+'\'s '+f+' (Senses) is true, false or left out, not '+sn[f] );
	}
	let onFireOf = (kind) => OnFire[ sensesOf( kind ).onFire ];
	let dousesOf = (kind) => sensesOf( kind ).douses || null;	// genuinely optional: none
	let swimsOf = (kind) => sensesOf( kind ).swims === true;	// genuinely optional: false
	let breathesOf = (kind) => sensesOf( kind ).breathes !== false;	// genuinely optional: true
	let WaterReach = 8;		// blocks of walking at most to water, for one that douses (Ken: "nearby water")
	let WashFor = 4;		// seconds wholly under that wash oil off (Ken: "such washing takes about four seconds")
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
	// Whether it climbs ladders and vines (Senses, climbs: true), or any wall ('any': the ooze's); genuinely
	// optional, false unless it says so.
	let climbsOf = (kind) => {
		let c = sensesOf( kind ).climbs;
		if( c !== undefined && c !== true && c !== 'any' ) throw new Error( 'Monsters: the '+kind+'\'s climbs (Senses) is true, \'any\' or left out, not '+c );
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
	let shutDoorAt = (w,x,y,z,seeps) => { let b = w.getBlock( x, y, z ); return b.plain && !b.swung && !( seeps && b.seepable ); };
	// Whether world block x,y,z is a portcullis jammed shut (Ken, 7 Dec 2026: "monsters capable of
	// manipulating doors can not move a jammed portcullis"; js/play.js, jam): a wall to every one.
	let jammedAt = (w,x,y,z,seeps) => { let b = w.getBlock( x, y, z ); return b.jammed && !( seeps && b.seepable ); };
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
	// Hostile now: by nature (its kind), by what it does (m.hostile: a mine's wildcatters, men and dwarves
	// who are hostile as wildcatters, not as men: js/organizeMine.js, Dwellers), angered (bones
	// disturbed), or panicked (a rat).
	let hostileNow = (m) => !!( sensesOf( m.kind ).hostile || m.hostile || m.angry || m.panic );
	// The colour it's drawn in now (MonsterDraw), its bits too (struck, die: one sees red fly off a red one):
	// hostile, red; warned, yellow (Ken, 1 Dec 2026); else its kind's.
	let HostileColor = [ 0.85, 0.12, 0.08 ], WarnedColor = [ 0.95, 0.8, 0.15 ];
	// Its colour as drawn now: hostile, warned, or its own; times a condition's tint (Conditions, look: oiled,
	// darker), in its own array (m.tinted, made once).
	let LookNames = null;	// the conditions with a look, found at the first look (Conditions is made below)
	let lookOf = (m) => {
		if( !LookNames ) LookNames = Object.keys( Conditions ).filter( name => Conditions[name].look );
		let now = gameTime();
		for( let i=0 ; i<LookNames.length ; ++i ) { let until = m.conditions[ LookNames[i] ]; if( until !== undefined && now < until ) return Conditions[ LookNames[i] ].look; }
		return null;
	};
	let shownColorOf = (m) => {
		let c = hostileNow(m) ? HostileColor : m.warned ? WarnedColor : colorOf( m.kind ), look = lookOf( m );
		if( !look ) return c;
		let out = m.tinted || ( m.tinted = [ 0, 0, 0 ] );
		for( let i=0 ; i<3 ; ++i ) out[i] = c[i]*look.tint;
		return out;
	};
	// Its blow's form (Senses, attack): one with an arm swings it unless it says otherwise; folk none.
	let attackOf = (kind) => {
		let sn = sensesOf( kind );
		if( sn.folk ) return null;
		if( sn.attack ) {
			if( !Attacks[sn.attack] ) throw new Error( 'Monsters: the '+kind+'\'s attack "'+sn.attack+'" isn\'t one of Attacks (js/monsters.js)' );
			return sn.attack;
		}
		if( Arms[ sn.shape || 'upright' ] ) return 'swing';
		throw new Error( 'Monsters: the '+kind+' has no attack in Senses and no arm to swing (js/monsters.js)' );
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
	// a kind; folk, none (attackOf).
	let Blows = {};
	let blowOf = (kind) => {
		if( Blows[kind] ) return Blows[kind];
		let form = attackOf( kind ), sn = sensesOf( kind );
		if( !form ) throw new Error( 'Monsters: the '+kind+' has no blow (folk: Senses, js/monsters.js)' );
		for( let f in sn.attackWith || {} ) if( Attacks[form][f] === undefined ) throw new Error( 'Monsters: the '+kind+'\'s attackWith '+f+' isn\'t a field of Attacks.'+form+' (js/monsters.js)' );
		let blow = Object.assign( { form: form }, Attacks[form], sn.attackWith );
		if( blow.near === undefined && ( blow.from === undefined || blow.short === undefined ) ) throw new Error( 'Monsters: Attacks.'+form+' has neither near nor from and short (js/monsters.js)' );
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
		if( !p ) throw new Error( 'Monsters: the '+kind+' perches with no perch in Senses (js/monsters.js)' );
		for( let f of PerchFields ) if( p[f] === undefined ) throw new Error( 'Monsters: the '+kind+'\'s perch has no '+f+' (Senses, js/monsters.js)' );
		return p;
	};
	let hpOf = (kind) => { let hp = sensesOf( kind ).hp; return hp === undefined ? MonsterHP : hp; };	// genuinely optional: all have MonsterHP (Ken)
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
	let FireBurden = 20;		// blocks longer a route counts a step whose body would be in a fire's block (Nav.burns; js/fire.js)
	let ReachLimit = 400;		// places looked through for the farthest one gets to (spotRound)
	let GiveWay = 0.8;			// of a push between a monster and the player, the monster's share (Ken, d1: "80/20")
	let StrikeReach = 1.9;		// blocks from the player (middle to middle, along the ground) it strikes from
	// Combat (Ken, 7 Dec 2026; design.md, "Combat").
	let MonsterHP = 3;			// every monster's (Ken: "all monsters have 3 HP"); a kind may have its own (Senses, hp)
	let AttackEvery = 4;		// seconds from a blow begun to the next it may begin (Ken: "no more than once every 4 seconds")
	// The settings' Monster speed (js/settings.js): every monster's speed, times its kind's (Ken: "all
	// monsters move 0.3 as fast as they do currently, and a settings scalar lets that vary from 0.01
	// to 1.00"). Its walk and run only: the blows' timings are their own (Ken, d8).
	let MonsterSpeed = { scale: 0.3 };
	let HitCalm = 16;			// blocks one must get from a monster one struck, for it to calm
	let PlayerKnock = 1, KnockRise = 0.45;	// a blow that lands hops one this far back, this high (Ken: "about a square"; "a hop and not ... merely sliding")
	let JumpBump = 2;			// blocks a jump into a monster shoves it (Ken: "pushed back a couple blocks")
	let CarriedSize = 0.3;		// m across, a thing a monster is made with stuck in it (carry)
	let HopTime = 0.35;			// seconds an incorporeal one's knock back takes (it has no body to hop: hopStep)
	// Timed conditions on a monster (Ken, 7 Dec 2026: "being stunned is one of our timed conditions"),
	// every way a monster is stopped for a while (Ken, 8 Dec 2026: stuns "should be unified"): by name,
	// seconds it lasts (null: its cause says, as a blocked blow's stagger: Attacks), whether it stops it
	// acting (no thought, no step, no blow: frame), and its notice (null: its cause says one, "Blocked!");
	// head, only a kind with a head takes it (Heads); spares, the Senses flag of kinds it never takes (a
	// ghost: unstunned). A kind's lasts (Senses) shortens or lengthens each for it (the bear's stun,
	// half). only, the Senses flag of the only kinds it takes (salt: the slug's and the ooze's saltBane).
	// hurts, harm over its time: { every seconds, damage each }, no knock (hurtStep); fizz, the colour of
	// the little cubes that rise off it meanwhile, as acid smokes (js/combat.js, fizz). m.conditions: name
	// → when it ends (afflict); m.hurting: name → { next, left } its hurts to come.
	let Conditions = {
		stunned: { for: 2, stops: true, says: 'is stunned', head: true, spares: 'unstunned', only: null, hurts: null, fizz: null, look: null, aflame: false },	// Ken: "stuns eligible monsters for two seconds, when ch basically means they don't act"
		staggered: { for: null, stops: true, says: null, head: false, spares: null, only: null, hurts: null, fizz: null, look: null, aflame: false },		// its blow blocked (tap), or bounced off a shield (leapStep): its form's stagger and recover
		// Salt on a slug or an ooze (Ken, 8 Dec 2026: "when holding salt in use mode, and you tap a slug or
		// an ooze, the salt does three points of damage. so it doesn't do any knockback, but for those
		// creatures it does cause little blocks to rise up kind of like smoking acid ... half a point every
		// half second for 3 seconds"; js/play.js, salt).
		salted: { for: 3, stops: false, says: null, head: false, spares: null, only: 'saltBane', hurts: { every: 0.5, damage: 0.5 }, fizz: [ 0.94, 0.95, 0.86 ], look: null, aflame: false },
		// Oil on it (Ken, 8 Dec 2026: "if I throw oil on the monster, oil of either type, and then that monster
		// touches a flame, it gets lit for probably 6 seconds, losing a total of 2 HP"): a flask of naphtha or
		// pitch broken on it (js/play.js, Hurled splash) soaks it, darker and shining (look), till it catches
		// (ignite: js/fire.js, catches; burned) or OiledFor passes; then it burns (burning), a flame on it
		// (aflame: js/flame.js) and embers rising, a quarter point every three quarters of a second, 2 in all.
		oiled: { for: 30, stops: false, says: null, head: false, spares: null, only: null, hurts: null, fizz: null, look: { tint: 0.5, gloss: 1 }, aflame: false },
		burning: { for: 6, stops: false, says: 'catches fire', head: false, spares: null, only: null, hurts: { every: 0.75, damage: 0.25 }, fizz: [ 1, 0.55, 0.12 ], look: null, aflame: true },
		// Burning with no water in reach, one that rolls (OnFire, roll) drops and rolls it out, stopped the
		// while, drawn rolling (basisOf), for as long as its burning has left (alight: Ken, 9 Dec 2026, "I think
		// rolling out fire takes 6 seconds", its burning's own 6), at half its harm (OnFire, roll: burns).
		rolling: { for: null, stops: true, says: 'drops and rolls', head: false, spares: null, only: null, hurts: null, fizz: null, look: null, aflame: false },
		// Salt thrown in its eyes (Ken, 8 Dec 2026: "if you hit them in the head, the salt goes in their eyes
		// and they are blinded. maybe turn their bright glowing eyes into little red X's ... they might even
		// drop weapons and hold their hands over their eyes, assuming they have weapons and hands"): it sees
		// nothing, going by ear and nose (sense), its eyes drawn as X's (MonsterDraw); one with hands first
		// stands holding them over its eyes (clutching, stopped), then stumbles about. None carries a weapon.
		blinded: { for: 5, stops: false, says: 'is blinded', head: true, spares: 'unblinded', only: null, hurts: null, fizz: null, look: null, aflame: false },
		// Ears ringing from a blast of marsh gas (js/gas.js, ring: Ken, 9 Dec 2026, "everyone should get ringing
		// ears ... duration tuned to the force of the explosion"): hearing no one (sense), as long as the blast says.
		deafened: { for: null, stops: false, says: null, head: true, spares: null, only: null, hurts: null, fizz: null, look: null, aflame: false },
		clutching: { for: 2, stops: true, says: null, head: true, spares: 'unblinded', only: 'hands', hurts: null, fizz: null, look: null, aflame: false },
	};
	for( let name in Conditions ) {
		let c = Conditions[name];
		for( let f of [ 'for', 'stops', 'says', 'head', 'spares', 'only', 'hurts', 'fizz', 'look', 'aflame' ] ) if( c[f] === undefined ) throw new Error( 'Monsters: Conditions.'+name+' has no '+f+' (null for none)' );
		if( c.look && !( c.look.tint > 0 && c.look.gloss >= 0 ) ) throw new Error( 'Monsters: Conditions.'+name+'.look is { tint: times its colour, gloss: its sheen at least }, not '+JSON.stringify( c.look ) );
		if( c.hurts && !( c.hurts.every > 0 && c.hurts.damage > 0 && c.for > 0 ) ) throw new Error( 'Monsters: Conditions.'+name+'.hurts is { every, damage } over its own time (for), not '+JSON.stringify( c.hurts )+' for '+c.for );
	}
	for( let kind in Senses ) for( let name in Senses[kind].lasts || {} ) {
		if( !Conditions[name] ) throw new Error( 'Monsters: the '+kind+'\'s lasts (Senses) names '+name+', no condition in Conditions' );
		if( !( Senses[kind].lasts[name] > 0 ) ) throw new Error( 'Monsters: the '+kind+'\'s lasts.'+name+' (Senses) is '+Senses[kind].lasts[name]+', not a share over 0' );
	}
	for( let kind in Senses ) {
		let c = Senses[kind].carries;
		if( !c ) continue;
		if( !( c.chance > 0 && c.chance <= 1 ) || !c.things.length ) throw new Error( 'Monsters: the '+kind+'\'s carries (Senses) is { chance: 0..1, things: [ ... ] }' );
		for( let w of c.things ) if( !( w.weight > 0 ) || !w.names.length || !( w.count[0] >= 1 && w.count[1] >= w.count[0] ) ) throw new Error( 'Monsters: the '+kind+'\'s carries (Senses) has a draw '+JSON.stringify( w )+', not { names, count: [ least, most ], weight }' );
	}
	let Bobble = { len: 0.6, hz: 9, amp: 0.06, squash: 0.25 };	// a shrug's bobble (shrugs): seconds, wobbles a second, blocks its top sways, how much it squashes
	// The blows, each form wholly by its data (Ken, 7 Dec 2026: "data driven systems need to be the
	// rule not the exception"). A kind names its form (Senses, attack) and may change any number
	// of it (Senses, attackWith: the spider's leap from 4); blowOf merges the two. Seconds and blocks
	// throughout. Every form: near, blocks along the ground it comes to (or short of from, what
	// it strikes from); says, the notice of one that lands (hitPlayer); downs, the sizes whose blow
	// knocks one down to a crawl (Ken: "if a charge hits you, and the monster is larger than
	// small"); rumble, it shakes the view while it touches one (Ken, the ooze's).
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
	// And each: damage, the player's hp a blow that lands takes (Ken, 8 Dec 2026: "all monsters now do
	// one damage on hit, and player has 5 hp"); knock, blocks it hops one back; bounce, blocks a shield
	// that meets it sends it back (Ken: "a leaping spider hits the door and is sent back maybe half a
	// block. standing creatures who strike a shield do not change position nor get stunned"; hitPlayer).
	let Attacks = {
		swing:	{ near: StrikeReach - 0.5, ready: 0.7, sweep: 1.1, recover: 0.6, stagger: 1.2, says: 'Struck by', downs: {}, rumble: false, damage: 1, knock: 1, bounce: 0 },
		leap:	{ from: 2.8, short: 0.6, ready: 0.8, crouch: 0.45, flight: 0.7, knocked: 0.35, stagger: 1, recover: 0.5, hop: 0.5, knockHop: 0.3, says: 'Bitten by', downs: {}, rumble: false, damage: 1, knock: 1, bounce: 0.5 },
		chomp:	{ from: 1.9, short: 0.4, shiver: 0.7, jitter: 0.05, dart: 0.18, hop: 0.15, bite: 0.35, back: 0.25, stagger: 1.2, recover: 0.5, says: 'Bitten by', downs: {}, rumble: false, damage: 1, knock: 1, bounce: 0 },
		charge:	{ from: 7, least: 1.5, near: 4, turn: 30, halt: 0.4, feint: [ 0.3, 0.4, 0.2 ], times: 2, past: 2, most: 3, stuck: 0.3, bite: 0.25, recover: 0.8, says: 'Charged by', downs: { tall: true }, rumble: false, damage: 1, knock: 1, bounce: 0 },
		touch:	{ near: 0.3, says: 'Touched by', downs: {}, rumble: true, damage: 1, knock: 0, bounce: 0 },
	};
	for( let f in Attacks ) for( let k of [ 'says', 'downs', 'rumble', 'damage', 'knock', 'bounce' ] ) if( Attacks[f][k] === undefined ) throw new Error( 'Monsters: the '+f+' blow (Attacks, js/monsters.js) has no '+k );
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
	let WanderReach = 8;
	let NoPathWait = 2;		// seconds one that can't get to its spot waits before picking another (wander): no pause of its kind's, a retry
	// How each kind pauses, moving about (Ken, 7 Dec 2026: "every monster should get a pause indicator
	// for how they pause when moving. i believe all monsters walk then pause, and the duration of that
	// pause may vary, but the bat should continuously fly, never pausing"): seconds it stands, at least
	// and at most, between one walk and the next (wander), or at each end (patrol); null, never.
	let Pauses = {
		default: [ 2, 6 ], 'kobold miner': [ 2, 5 ], 'kobold foreman': [ 2, 5 ], 'goblin archer': [ 2, 5 ], goblin: [ 2, 5 ],
		skeleton: [ 3, 7 ], 'skeleton warrior': [ 3, 7 ], 'skeleton archer': [ 3, 7 ], ghoul: [ 2, 6 ], ghost: [ 1, 4 ], wraith: [ 1, 4 ], 'drowned one': [ 3, 7 ],
		'giant rat': [ 0.5, 2 ], 'rat swarm': [ 0.3, 1 ], 'sewer ooze': [ 4, 9 ], 'giant slug': [ 5, 10 ], 'giant frog': [ 1, 4 ], 'water snake': [ 1, 3 ],
		'cave spider': [ 1, 4 ], 'cave bear': [ 3, 7 ], 'giant bat': null,
		cultist: [ 2, 6 ], smuggler: [ 2, 6 ], cutthroat: [ 2, 6 ], man: [ 2, 6 ], elf: [ 2, 6 ], dwarf: [ 2, 6 ],
	};
	// How a kind that flies (Senses, minAltitude: blocks over the floor its feet keep at least,
	// flying) holds the air (Ken, 7 Dec 2026: "bat should instead have a minimum bat height that, when
	// below such, the bat rises. the bat is permitted to fly at any altitude"; "a stunned bat falls
	// from the air"): its body walks the floor's routes, and its lift (m.lift) over them, below its
	// least, rises to it, climb blocks a second, as it moves; above, it keeps its height. Always under
	// the ceiling (room: blocks clear over its drawn top); stunned, it falls, fall blocks a second a second.
	let Flight = { climb: 1, fall: 9.8, room: 0.05 };
	for( let k in Senses ) if( Pauses[k] === undefined ) throw new Error( 'Monsters: the '+k+' has no pause (Pauses, js/monsters.js): [ least, most ] seconds, or null for one that never pauses' );
	for( let k in Pauses ) {
		if( !Senses[k] ) throw new Error( 'Monsters: Pauses names '+k+', which is no kind (Senses)' );
		let p = Pauses[k];
		if( p !== null && !( p.length == 2 && p[0] >= 0 && p[1] >= p[0] ) ) throw new Error( 'Monsters: the '+k+'\'s pause (Pauses) is no [ least, most ]: '+JSON.stringify( p ) );
	}
	for( let k in Senses ) { let a = Senses[k].minAltitude; if( a !== undefined && !( a > 0 && Senses[k].flies ) ) throw new Error( 'Monsters: the '+k+'\'s minAltitude (Senses) must be over 0, and only of one that flies' ); }
	let Looks = {	// its stand-in boxes' colours, by kind; others by a hash of the name
		skeleton: [ 0.86, 0.84, 0.76 ], zombie: [ 0.45, 0.55, 0.38 ], ghoul: [ 0.5, 0.48, 0.42 ], rat: [ 0.45, 0.38, 0.32 ],
		// Ken, 2 Dec 2026: "Kobolds tall thin and light tan. goblins obviously short and sallow green."
		'kobold miner': [ 0.84, 0.72, 0.54 ], 'kobold foreman': [ 0.84, 0.72, 0.54 ],
		goblin: [ 0.6, 0.66, 0.34 ], 'goblin archer': [ 0.6, 0.66, 0.34 ],
		// Ken, 3 Dec 2026: "elves, near white ... men, somewhat tanned ... dwarves, dirty brown"; since 11 Dec,
		// folk are clothed (Clothes) and this is their skin, "flesh colored": the elves' pale, the men's tanned,
		// the dwarves' ruddy (their dirty brown now their clothes').
		elf: [ 0.95, 0.87, 0.8 ], man: [ 0.76, 0.56, 0.4 ], dwarf: [ 0.8, 0.58, 0.46 ],
		'cave bear': [ 0.42, 0.3, 0.2 ],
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
		// Whether place q is in a trap's block that b (Monsters.blocksFor) keeps one out of: a lit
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
		// burden on such blocks if the monster will actually collide with it"): at its feet or (tall)
		// its head; b.world, the world (Monsters.blocksFor).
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
				if( m.arrived && m.goalWas === m.route[mem.at] && !mem.until ) mem.until = t + pauseOf( m.kind );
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
				if( mem.spot && m.arrived ) { mem.spot = null; mem.until = t + pauseOf( m.kind ); }
				// A spot it can't get to now (beyond a shut plain door, to a beast): it waits, then picks another.
				if( mem.spot && m.noPath && m.goalWas === mem.spot ) { mem.spot = null; mem.until = t + NoPathWait; }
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
	let ToEyes = unit3( [ -0.45, 0.55, 0.7 ] );	// its arm's way, its hand over its eyes (clutching)
	let armNow = (m,t) => {
		let k = m.strike, e = m.armEase;
		if( !k && m.conditions.clutching > t ) return ToEyes;	// salt in its eyes (Conditions, clutching)
		if( !k ) return e && t < e.t0 + e.len ? unit3( mix3( e.from, Rest, (t - e.t0)/e.len ) ) : Rest;	// staggered (Monsters.stagger): from where the block stopped it, sinking to rest
		let a = blowOf( m.kind ), f = min( 1, (t - k.t0) / ( k.phase == 'ready' ? a.ready : k.phase == 'sweep' ? a.sweep : a.recover ) );
		if( k.phase == 'ready' ) return unit3( mix3( Rest, Raised, f ) );
		if( k.phase == 'sweep' ) return armAt(f);
		if( k.phase == 'recover' ) return unit3( mix3( k.from, Rest, f ) );
		throw new Error( 'Monsters: a '+m.kind+'\'s swing in a phase its arm has no place for ('+k.phase+')' );
	};
	// In the air on a leap's arc, knocked back along one, darting in or back (a chomp), knocked back
	// with no body (hopArc), or up a wall (perch): its arc or its perch moves it, not its body.
	let flying = (m) => {
		let k = m.strike;
		if( m.perch || m.hopArc || m.hang ) return true;
		if( !k ) return false;
		if( k.leap ) return k.phase == 'leap' || k.phase == 'knocked';
		return k.form == 'chomp' && ( k.phase == 'dart' || k.phase == 'back' );
	};
	// A point on the arc from a to b (world) at f (0..1), hop blocks over the straight line midway.
	let onArc = (a,b,f,hop) => [ a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f + hop*4*f*(1-f) ];
	// Its own frame's axes in the world: right, forward, up. Standing, forward its yaw and up up; on a
	// wall (perch) or a ceiling (hang), if its kind's belly says so, its underside to it (Ken: "they rotate to align their underside to floor or
	// wall"): up away from the wall, forward up it.
	let basisOf = (m) => {
		if( m.perch && sensesOf( m.kind ).belly ) { let n = m.perch.n; return [ [ n.y, -n.x, 0 ], [ 0, 0, 1 ], [ -n.x, -n.y, 0 ] ]; }
		let s = sin( m.body.yaw ), c = cos( m.body.yaw );
		if( m.hang && sensesOf( m.kind ).belly ) return [ [ -c, s, 0 ], [ s, c, 0 ], [ 0, 0, -1 ] ];	// on a ceiling: upside down, its underside to it
		// Rolling (Conditions, rolling): on its side, its length across the way it faced, turning over about it.
		if( rollingNow( m ) ) {
			let a = gameTime() * RollSpin, ca = cos(a), sa = sin(a);
			return [ [ ca*s, ca*c, sa ], [ -sa*s, -sa*c, ca ], [ c, -s, 0 ] ];
		}
		return [ [ c, -s, 0 ], [ s, c, 0 ], [ 0, 0, 1 ] ];
	};
	let RollSpin = 7;		// radians a second one rolling turns over
	let RollLift = 0.3;		// blocks over the floor the length of one rolling lies
	let rollingNow = (m) => m.conditions.rolling !== undefined && gameTime() < m.conditions.rolling;
	// Its own frame's origin in the world (basisOf's): its feet, flying its lift over them (Flight); rolling,
	// the end of its length, so the middle of it lies where it is, RollLift up.
	let originOf = (m) => {
		let p = m.pos, z = p.z + m.lift;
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
			let p = ms.player.pos;
			fill( want, 'goal', [ m.pos.x, m.pos.y, m.pos.z ] ); fill( want, 'face', [ p.x, p.y ] );
			let form = m.strike.form;
			want.doing = want.doing || ( m.strike.leap ? 'Leaping at you' : form == 'chomp' ? 'Snapping at you' : form == 'charge' ? 'Charging you' : 'Striking' );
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
			fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', nearOf( m.kind ) ); fill( want, 'face', [ p.x, p.y ] );
		},
		// A spider, hostile, one seen lately and farther than it leaps: to a wall near it, up which it
		// waits (Ken: "prefer to wait four blocks up then jump at a range of 4 horizontal blocks";
		// perchSpot, and frame starts the climb there). Up the wall, it stays.
		function ambush(m,want,t,ms) {
			if( !sensesOf( m.kind ).perch || !hostileNow(m) || m.panic ) { m.perchSpot = null; return; }
			if( m.perch ) { fill( want, 'goal', [ m.pos.x, m.pos.y, m.pos.z ] ); want.doing = want.doing || 'Waiting up the wall'; return; }
			let p = ms.player.pos;
			if( !( m.seenAt && t - m.seenTime < RememberSeen ) || hypot( p.x-m.pos.x, p.y-m.pos.y ) <= blowOf( m.kind ).from ) { m.perchSpot = null; return; }
			if( t >= m.perchLooked + perchOf( m.kind ).every || ( m.noPath && m.goalWas === ( m.perchSpot && m.perchSpot.stand ) ) ) { m.perchSpot = ms.perchSpot( m ); m.perchLooked = t; }
			if( !m.perchSpot ) return;
			fill( want, 'goal', m.perchSpot.stand ); fill( want, 'near', 0.25 ); fill( want, 'pace', 'run' );
			want.doing = want.doing || 'Making for a wall';
		},
		// Hostile, one seen: after one, fast.
		function pursue(m,want,t,ms) {
			if( !m.seeing || !hostileNow(m) || m.panic ) return;
			let p = ms.player.pos;
			fill( want, 'goal', [ p.x, p.y, p.z ] ); fill( want, 'near', nearOf( m.kind ) ); fill( want, 'pace', 'run' ); fill( want, 'face', [ p.x, p.y ] );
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

	// The town's people (townsfolk): how many grown-ups stand about, and the districts they stand in, open to all.
	let TownsfolkOut = 8;
	let FolkPlaces = { plaza: true, market: true, park: true, gardens: true, well: true, lot: true };

	class Monsters {
		constructor(render,world,carving,playerBody,play) {
			Object.assign( this, { render: render, world: world, carving: carving, player: playerBody, play: play } );
			this.navs = { small: null, tall: null, 'small climbing': null, 'tall climbing': null, 'small climbing any': null, 'tall climbing any': null };	// by size and whether it climbs, each built when the first monster of that kind comes (navFor)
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
					let m = this.add( d.kind, [ col.x, col.y, col.feet ], route ? 'patrol' : /guard|barrack/.test(purpose) || d.mine == 'foreman' ? 'guard' : 'wander', route );
					if( d.mine ) m.mine = d.mine;	// a mine's (js/organizeMine.js, dress): who it is there, for its words (js/play.js, mineTalk, mineFrame)
					if( d.hostile ) m.hostile = true;	// hostile by what it is there, whatever its kind (hostileNow): a mine's wildcatters
				}
			}
			if( carving.town ) this.townsfolk( carving );
			// The crates holding what one may like (js/play.js, crateSmells: dead flesh, honey): world blocks.
			this.crates = [];
			g.forEach( (x,y,z,mat) => {
				if( mat != Mat.CRATE ) return;
				let [wx,wy,wz] = carving.worldPos( [ x, y, z ] ), holds = play.crateSmells( wx, wy, wz );
				if( holds ) this.crates.push( { at: [ wx+0.5, wy+0.5, wz ], block: [ wx, wy, wz ], holds: holds } );
			} );
			play.monsters = this;	// a bone pile searched tells them (Play.search; disturbed)
			this.aflame = [];		// those burning, a flame drawn on each (Conditions, aflame; aflameNow)
			this.traps = null;		// new Traps( ..., monsters, ... ) sets it (js/traps.js): its lit flames, which minds flee (fireNear)
			// Made at the first draw: a Test Box run in Node (tools/box.js) never draws, and has no GL.
			this.draw = null;
			render.drawMonsters = (r) => { if( r.world === this.world ) ( this.draw || ( this.draw = new MonsterDraw( r.gl ) ) ).draw( r, this.list, this.world ); };
		}
		// A town's people standing about its open places (Ken, 9 Dec 2026: the quest giver is "literally
		// anyone" in town; js/quests.js): the first TownsfolkOut grown-ups of its households (js/town.js,
		// households: each { folk, people: [{ job }] }), each its household's folk, wandering from a
		// spot picked at random on the floor of an open district (FolkPlaces). m.person: { h, p, job },
		// its household's and its own index there, so the one who gave a quest is known again as the
		// town is made anew (the same households, in the same order, from the town's seed).
		townsfolk(carving) {
			let t = carving.town, g = carving.grid;
			if( !t.households || !t.districts ) throw new Error( 'Monsters.townsfolk: the town has no '+( t.households ? 'districts' : 'households' )+' (js/town.js)' );
			let spots = [];
			for( let d of t.districts ) {
				if( !FolkPlaces[d.kind] ) continue;
				for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) {
					let z = d.feet;
					if( g.get(x,y,z) == Mat.OPEN && g.get(x,y,z+1) == Mat.OPEN && g.get(x,y,z+2) == Mat.OPEN && g.get(x,y,z-1) != Mat.OPEN ) spots.push( [ x, y, z ] );
				}
			}
			if( !spots.length ) throw new Error( 'Monsters.townsfolk: no open floor in the town\'s '+Object.keys( FolkPlaces ).join(', ')+' districts to stand its people on' );
			let n = 0;
			for( let h=0 ; h<t.households.length && n<TownsfolkOut ; ++h ) {
				let hh = t.households[h];
				if( !Senses[hh.folk] || !Senses[hh.folk].folk ) throw new Error( 'Monsters.townsfolk: household '+h+'\'s folk is '+hh.folk+', no folk kind (Senses)' );
				for( let p=0 ; p<hh.people.length && n<TownsfolkOut ; ++p ) {
					let job = hh.people[p].job;
					if( job == 'child' ) continue;
					let k = floor( Random.Play.randomFloat*spots.length ), at = spots[k];
					if( spots.length > 1 ) spots.splice( k, 1 );
					let m = this.add( hh.folk, at, 'wander', null );
					m.person = { h: h, p: p, job: job };
					++n;
				}
			}
		}
		// The light monster m is drawn in, [r,g,b] (monsterLight; shared, read it at once): the Test Box sun.
		lightOf(m) { return monsterLight( m, this.world, sunOf( this.render, this.world ), Lit ); }
		// How high a monster of kind draws, blocks over its feet (its shape's top; the Test Box small-row).
		drawnTop(kind) { return ShapeTop[ shapeOf( kind ) ]; }
		// The map of where a monster of kind can go: its size's Nav, a climber's its own (Senses,
		// climbs), built once, when first asked for.
		navFor(kind) {
			let size = sizeOf( kind ), climbs = climbsOf( kind ), key = climbs === 'any' ? size+' climbing any' : climbs ? size+' climbing' : size;
			return this.navs[key] || ( this.navs[key] = new Nav( this.carving, size, climbs ) );
		}
		// A monster of kind standing at grid block at (its feet's), doing activity. Its home and all
		// it wants are in the world's blocks (the grid's less its corner: Carving.worldPos).
		// opts: { hang: false } puts one whose kind starts on the ceiling (Senses, ceiling) on the floor (a Test Box's).
		add(kind,at,activity,route,opts={}) {
			let [wx,wy,wz] = this.carving.worldPos( at );
			let body = new Body( this );
			body.setWorld( this.world );
			body.pos = new Vector( wx+0.5, wy+0.5, this.carving.feetHalf( at[0], at[1], at[2] )/2 - at[2] + wz );	// on a slab, half a block up (r14)
			body.collide = true;
			body.seeps = sensesOf( kind ).seeps === true;	// an ooze seeps through what doesn't fill its cell (Senses, seeps)
			// A small one's body crawls, a block high, at its walking speed (crawlAs: of the walk).
			if( sizeOf( kind ) == 'small' ) { body.crawl = true; body.perks.crawlAs = 1; }
			// One that doesn't climb (Senses, climbs) never takes hold of a wall: a body that holds
			// only by a tap or from a jump (js/body.js, climbByTap), and a monster's body makes
			// neither (its leaps are flights), so a fall past a ladder or climbing rock stays a fall.
			if( !climbsOf( kind ) ) body.climbByTap = true;
			if( climbsOf( kind ) === 'any' ) body.perks.climbAny = true;	// any solid block is a wall it holds (js/body.js, isClimbable)
			body.sinks = !swimsOf( kind );	// in water it sinks and walks the bottom (Senses, swims; js/body.js)
			let m = {
				kind: kind, nav: this.navFor( kind ), body: body, get pos() { return this.body.pos; }, home: [ wx, wy, wz ], homeYaw: Random.Play.randomFloat*2*PI, monsters: this,
				areaUid: this.areaUid,	// its area's (js/areas.js, Areas.stamp): those made as the monsters are, stamped once their area is known
				activity: activity, mem: null, want: freshWant(), path: null, pathGoal: -1, step: 0,
				nextThink: Random.Play.randomFloat*ThinkEvery, seeing: false, seenAt: null, seenTime: -1e9, heardAt: null, heardTime: -1e9,
				hang: null, calmUntil: 0, fire: null, eating: null, lure: null, foodMem: null, ring: null, flee: null, warned: false, warnedSound: -1e9, dart: null, haunt: null, angry: null, panic: null, hurt: false, dead: false, hp: hpOf( kind ), nextAttack: 0, falls: 0, perch: null, perchSpot: null, perchLooked: -1e9, hopArc: null, conditions: {}, armEase: null, stuck: [], bobbleAt: -1e9, lift: 0, liftFall: 0, lastBlow: 0, arrived: false, goalWas: null, lastPos: null, stuckSince: 0, pathAt: -1e9, noPath: false,
				saltSeen: 0, wet: null, bolt: null, washLook: 0, air: AirFor, drownAt: 0,	// water and fire (toWater, alightWant, breathe)
			};
			body.yaw = m.homeYaw;
			// Its own height, times its kind's: its kind's vary either way, at random (Senses, vary;
			// genuinely optional: most kinds are all one height, 1).
			let vary = sensesOf( kind ).vary || 0;
			m.stature = vary ? 1 + (Random.Play.randomFloat*2-1)*vary : 1;
			// Folk dress as they please (Clothes): each its own shirt, trousers, shoes and hair; others none.
			let cl = Clothes[kind], pick = (list) => list[ Math.floor( Random.Play.randomFloat*list.length ) ];
			m.clothes = cl ? { shirt: pick( cl.shirt ), pants: pick( cl.pants ), shoes: Random.Play.randomFloat*100 < cl.barefoot ? null : pick( cl.shoes ), hair: pick( cl.hair ) } : null;	// shoes null: barefoot
			if( activity == 'patrol' && !route ) throw new Error( 'Monsters.add: a '+kind+' to patrol with no route' );
			m.route = route || null;
			Activities[activity].start( m );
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
			if( !high.length ) throw new Error( 'Monsters.spotOnTop: the '+m.kind+'\'s shape has no box over half its height' );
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
			let t = gameTime();
			let dt = this.lastFrame ? min( 0.1, t - this.lastFrame ) : 0;
			this.lastFrame = t;
			let here = this.here = this.player.areaUid === this.areaUid;
			let p = here ? this.player.pos : this.leftAt;	// what ActiveRange is from
			for( let m of this.list ) {
				if( hypot( m.pos.x-p.x, m.pos.y-p.y, m.pos.z-p.z ) > ActiveRange ) { m.body.forward = 0; m.body.lastUpdate = null; continue; }
				Perf.count( PerfActive, 1 );	// the performance log (js/perf.js): how many stepped
				if( m.hurting ) { this.hurtStep( m, t ); if( m.dead ) continue; }	// salt burning it (Conditions, hurts)
				if( m.hang ) { if( here ) this.hangStep( m ); continue; }	// on the ceiling: still, till it drops
				// Stunned (Conditions, stops): no thought, no step, no blow; it falls and is knocked as any body.
				if( this.stopped( m, t ) ) {
					m.strike = null; m.body.forward = 0;
					if( m.lift > 0 ) this.liftStep( m, dt, false );	// a stunned bat falls from the air
					if( m.hopArc ) this.hopStep( m, t );
					if( !incorporealOf( m.kind ) && !flying( m ) ) { m.body.update(); this.fell( m ); if( !m.dead ) this.breathe( m, dt, t ); }
					continue;
				}
				if( t >= m.nextThink ) { m.nextThink = t + ThinkEvery; this.think( m, t ); }
				if( sensesOf( m.kind ).minAltitude ) this.liftStep( m, dt, true );
				if( m.strike ) this.strikeStep( m, t );
				if( m.hopArc ) this.hopStep( m, t );
				if( m.perch ) this.perchStep( m, dt, t );
				if( m.dead || flying(m) ) continue;	// its arc or its perch moves it
				if( incorporealOf( m.kind ) ) this.drift( m, dt );	// a ghost flies itself, through much
				else {
					let k = m.strike;
					if( k && k.form == 'charge' && k.phase == 'run' ) this.chargeRun( m, t );
					else if( k && k.form == 'charge' && k.phase == 'feint' ) m.body.forward = 0;	// halted and turning, not moving
					else if( m.wet && m.wet.phase != 'to' ) this.waterStep( m, dt, t );	// in the water (toWater; or fallen in)
					else this.move( m, dt, t );
					m.body.update();
					this.fell( m );
					if( m.dead ) continue;
					// Its walk to the water done (or it fell in on the way): in. In water on no errand (knocked
					// in, or fell): out of it. Its breath, under water (breathe).
					let wt = m.wet;
					if( wt && wt.phase == 'to' && ( m.body.inFluid || ( hypot( wt.shore[0]-m.pos.x, wt.shore[1]-m.pos.y ) < 0.45 && abs( wt.shore[2]-m.pos.z ) < 0.6 ) ) ) { wt.phase = 'in'; wt.since = t; }
					if( !wt && m.body.inFluid ) m.wet = { why: 'out', phase: 'out', shore: null, water: null, since: t, under: 0, look: 0 };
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
					let p = this.player.pos;
					if( hypot( p.x-m.pos.x, p.y-m.pos.y ) < 2*Radius + 0.12 && abs( p.z-m.pos.z ) < 1 ) {
						this.combatOf().rumble();
						if( t >= m.nextAttack ) { m.nextAttack = t + AttackEvery; this.hitPlayer( m, atan2( p.x-m.pos.x, p.y-m.pos.y ) ); }
					}
				}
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
			// Oiled, one that washes it off (Senses, douses 'oil') goes to water now and then, before anything lights it.
			let burning = this.under( m, 'burning', t );
			if( !m.wet && !burning && dousesOf( m.kind ) == 'oil' && this.under( m, 'oiled', t ) && t >= m.washLook && !this.toWater( m, 'oil' ) ) m.washLook = t + WashLook;
			// Making for water (toWater), or burning with none (alight: OnFire), before all else.
			if( m.wet && m.wet.phase == 'to' ) this.wetWant( m, want, t );
			else if( burning && !m.wet ) this.alightWant( m, want, t );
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
			// A blow begins, AttackEvery s at most after the last began (Ken: "define it as the time from
			// initiating an attack to the time when they can initiate the next attack"): a beast (a rat)
			// panicked and done running about, or a hostile one that sees one, near enough for its form
			// (attackOf). A spider up a wall leaps from there at one within its reach along the ground,
			// any height under it. Never at one in another area; an ooze's touch is no blow (frame).
			if( !this.here ) return;
			let p = this.player.pos, sn = sensesOf( m.kind ), d = hypot( m.pos.x-p.x, m.pos.y-p.y ), form = attackOf( m.kind );
			if( !form || form == 'touch' || m.strike || m.fire || m.eating || t < m.calmUntil || t < m.nextAttack ) return;
			if( m.wet || ( burning && !onFireOf( m.kind ).angers ) ) return;	// in the water's errand, or burning in a panic: no blows
			let fighting = sn.beast ? !!m.panic && t >= m.panic.dartUntil : hostileNow(m) && m.seeing && !m.panic;
			if( !fighting ) return;
			let level = abs( m.pos.z-p.z ) < 1.5;
			let begin = (k) => { k.form = form; k.t0 = t; m.strike = k; m.nextAttack = t + AttackEvery; };
			if( form == 'swing' && level && d < StrikeReach ) begin( { phase: 'ready' } );
			else if( form == 'leap' && d < blowOf( m.kind ).from && ( level || ( m.perch && m.perch.phase == 'wait' && p.z < m.pos.z ) ) && this.clear( m.pos.x, m.pos.y, m.pos.z+0.3, p.x, p.y, p.z+1 ) ) begin( { phase: 'ready', leap: true } );
			else if( form == 'chomp' && level && d < blowOf( m.kind ).from ) begin( { phase: 'shiver' } );
			else if( form == 'charge' && abs( m.pos.z-p.z ) < 1 && d >= blowOf( m.kind ).least && d < blowOf( m.kind ).from && this.clear( m.pos.x, m.pos.y, m.pos.z+0.5, p.x, p.y, p.z+0.5 ) ) begin( { phase: 'feint', yaw: atan2( p.x-m.pos.x, p.y-m.pos.y ) } );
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
			if( !sn.beast ) return;	// a natural animal panics as a rat does (Ken, d1)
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
			let t = gameTime(), seen = [];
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
			let ex = m.pos.x, ey = m.pos.y, ez = m.pos.z + m.lift + eyeOf( m.kind );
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
			// Hidden in pitch, no one sees one (js/play.js, hiddenNow); it may still hear one, or sense one's life.
			let sight = sn.blind || this.play.hidden || this.under( m, 'blinded', t ) ? 0 : sn.sight * ( p.crouch || p.crawl ? Sneak : 1 ) + ( carrying ? LightSeen : 0 );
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
			if( this.under( m, 'deafened', t ) ) return;	// deaf a while, after a blast (Conditions, deafened)
			// In pitch or water, feet and head (js/play.js, wholeIn: muffles), one is heard only within
			// MuffledHear, and only moving at all (Ken, 8 Dec 2026, d8: "sound is muffled to 1 block, and only when moving. same with water").
			if( this.play.muffled ) {
				if( hypot( p.velocity.x, p.velocity.y, p.velocity.z ) > MuffledMoving && d < MuffledHear ) { m.heardAt = [ p.pos.x, p.pos.y, p.pos.z ]; m.heardTime = t; }
				return;
			}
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
				if( !sn.likes.includes( f.name ) || f.flight || !f.at ) continue;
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
		// player out; two monsters push each other apart, half each; never into a wall.
		separate() {
			// A jump into a monster (Ken: "if I simply jump at any monster and collide with it while in the
			// middle of my jump, the monster is pushed back a couple blocks. my forward motion stops and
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
			if( !c ) throw new Error( 'Monsters: no combat: new Combat( render, play, body ) sets play.combat (js/combat.js); index.html makes one after Play' );
			return c;
		}
		// A world point in m's own frame, and back (js/combat.js: a strike's burst keeps to the spot it met).
		localOf(m,w) { return toLocal( m, w ); }
		worldOf(m,v) { return toWorld( m, v ); }
		// The player's weapon on m (js/combat.js, Combat.strike): damage, shove blocks of knock back
		// (its kind's share: knockOf), at the world point the tap met it. Folk take no harm and don't
		// mind (Ken, d2: "tapping townsfolk doesn't inflict damage but the other effects do happen");
		// a beast is hurt, and panics (moods); any other is angered, till one is HitCalm off. Its own
		// blow under way is broken off.
		// Returns whether it was harmed: one that shrugs blows off (Senses, shrugs: the ooze) only bobbles.
		struck(m,damage,shove,at) {
			let p = this.player.pos;
			this.winded( m );	// holding its breath under water, a blow knocks it out of it
			let sn = sensesOf( m.kind );
			if( m.perch && sn.perch.struckOff ) this.perchOff( m );	// any blow knocks it off its wall (a spider)
			if( sn.shrugs ) {
				m.bobbleAt = gameTime();
				// Unharmed, struck on its ceiling or up a wall, it may let go all the same (letsGo).
				if( ( m.hang || m.body.climb ) && !( sn.letsGo >= 0 ) ) throw new Error( 'Monsters: the '+m.kind+' holds a ceiling or a wall but has no letsGo (Senses), the chance a blow it shrugs off makes it let go' );
				if( m.hang && Random.Play.randomFloat < sn.letsGo ) this.drop( m );
				else if( m.body.climb && Random.Play.randomFloat < sn.letsGo ) { m.body.leaveWall( m.body.pos, false ); m.path = null; }
				return false;
			}
			this.harm( m, damage, atan2( m.pos.x-p.x, m.pos.y-p.y ), shove, at, true );	// away from the player
			return true;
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
			if( head === undefined ) throw new Error( 'Monsters: the shape '+shapeOf( m.kind )+' has no entry in Heads (js/monsters.js)' );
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
			if( head === undefined ) throw new Error( 'Monsters: the shape '+shape+' has no entry in Heads (js/monsters.js): its head box, or null for none' );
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
		afflict(m,name,seconds) {
			let c = Conditions[name];
			if( !c ) throw new Error( 'Monsters.afflict: no condition "'+name+'" in Conditions (js/monsters.js)' );
			let len = c.for === null ? seconds : c.for;
			if( !( len > 0 ) ) throw new Error( 'Monsters.afflict: '+name+' for '+len+' s: its cause gives its time (Conditions, for null), or Conditions does' );
			if( ( c.head && Heads[ shapeOf( m.kind ) ] === null ) || ( c.spares && sensesOf( m.kind )[c.spares] ) || ( c.only && !sensesOf( m.kind )[c.only] ) ) return false;
			let lasts = sensesOf( m.kind ).lasts, share = lasts && lasts[name] ? lasts[name] : 1;	// genuinely optional: most kinds take each its full time
			let now = gameTime();
			m.conditions[name] = now + len*share;
			if( c.hurts ) {	// its harm to come, every so often over its time (hurtStep); again, it starts over
				m.hurting = m.hurting || {};
				m.hurting[name] = { next: now + c.hurts.every, left: Math.round( len*share / c.hurts.every ) };
			}
			if( c.fizz ) this.combatOf().fizz( m, len*share, c.fizz );
			if( c.aflame && !this.aflame.includes( m ) ) this.aflame.push( m );	// a flame drawn on it (js/flame.js), till it's out (aflameNow)
			if( c.stops ) { m.strike = null; if( m.perch ) this.perchOff( m ); }
			if( c.says ) this.play.notice( 'The '+m.kind+' '+c.says );
			return true;
		}
		// The harm a condition does over its time (Conditions, hurts), due by t: each by the player (it was
		// their salt), no knock, no burst (its fizz shows it).
		hurtStep(m,t) {
			for( let name in m.hurting ) {
				let h = m.hurting[name], c = Conditions[name];
				while( h.left > 0 && t >= h.next && !m.dead ) {
					this.harm( m, c.hurts.damage, atan2( m.pos.x-this.player.pos.x, m.pos.y-this.player.pos.y ), 0, null, true );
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
		burned(m,damage,way,shove,at) {
			this.harm( m, damage, way, shove, at, false );
			if( !m.dead && this.under( m, 'oiled', gameTime() ) ) this.ignite( m );	// soaked in oil, it catches
		}
		// m, soaked in oil (Conditions, oiled), touching fire (burned; js/fire.js, catches): it burns
		// (burning), the oil burnt off it.
		ignite(m) {
			if( !this.afflict( m, 'burning' ) ) return false;
			delete m.conditions.oiled;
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
			if( f.angers ) this.angerOf( m, t );
			m.bolt = null;
		}
		// m fights one: a beast panicked, run out of its running about; any other angered (Ken: "maybe it
		// will come for me"); folk never fight.
		angerOf(m,t) {
			let sn = sensesOf( m.kind ), p = this.player.pos;
			if( sn.folk ) return;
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
		// under), out (getting out to a shore), shore, water, since, under (s wholly under), look }. Whether there was any.
		toWater(m,why) {
			if( incorporealOf( m.kind ) || m.hang || m.perch ) return false;
			let found = this.waterFor( m );
			if( !found ) return false;
			m.wet = { why: why, phase: 'to', shore: found.shore, water: found.water, since: gameTime(), under: 0, look: 0 };
			m.path = null;
			return true;
		}
		// The nearest water m can walk to within WaterReach blocks of its routes (and past what's in its way:
		// inTheWay): { shore: the place beside it (world floats, feet), water: the middle of its bottom }; null
		// if none. One with hands that doesn't swim takes only water it can walk out of again (Ken, d8:
		// "people don't drown themselves"): its bottom no more than a step under the shore.
		waterFor(m) {
			let nav = m.nav, g = this.carving.grid;
			let here = nav.near( m.pos.x+g.x0, m.pos.y+g.y0, m.pos.z+g.z0 );
			if( here < 0 ) return null;
			let careful = handsOf( m.kind ) && !swimsOf( m.kind ), avoid = this.inTheWay( m );
			let steps = new Map( [ [ here, 0 ] ] ), queue = [ here ];
			for( let i=0 ; i<queue.length ; ++i ) {
				let p = queue[i], n = steps.get( p );
				if( !nav.hang[p] ) { let found = this.waterBeside( nav, p, careful ); if( found ) return found; }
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
		// it (a sunken pool, a channel); careful, only where its bottom is no lower than a step down.
		waterBeside(nav,p,careful) {
			let [x,y,z] = nav.coords(p), g = this.carving.grid, w = this.world;
			let wx = x-g.x0, wy = y-g.y0, wz = z-g.z0;
			for( let c of Sides4 ) {
				let ax = wx+c.x, ay = wy+c.y, at = w.getBlock( ax, ay, wz );
				let top = at.washes ? wz : ( at.passable && !at.isFluid && w.getBlock( ax, ay, wz-1 ).washes ) ? wz-1 : null;
				if( top === null ) continue;
				let bottom = top;
				while( bottom > top - 64 && w.getBlock( ax, ay, bottom-1 ).washes ) bottom -= 1;
				if( careful && bottom < wz-1 ) continue;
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
			want.doing = want.doing || ( wt.why == 'oil' ? 'Off to wash the oil off' : 'Making for the water' );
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
		// wholly under, its fire is out, or after WashFor its oil is washed off; then out, to the nearest
		// place out of the water, a swimmer swimming up and out, one that sinks walking the bottom.
		waterStep(m,dt,t) {
			let b = m.body, wt = m.wet, swims = swimsOf( m.kind ), tall = sizeOf( m.kind ) == 'tall';
			b.sprint = false; b.jump = false; b.pitch = 0;
			b.pace = ( sensesOf( m.kind ).speed || 1 ) * MonsterSpeed.scale;	// as move's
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
				else if( whole && wt.why == 'oil' ) {
					wt.under += dt;
					if( wt.under >= WashFor ) { delete m.conditions.oiled; this.outOf( m, t ); }
				}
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
				this.harm( m, DrownHarm, Random.Play.randomFloat*2*PI, 0, null, false );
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
		// The monsters burning now, a flame drawn on each (js/flame.js): those whose burning is over, or dead, leave.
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
		// byPlayer, it knows who: one with a mind grows angry and the player is seen.
		harm(m,damage,way,shove,at,byPlayer) {
			let sn = sensesOf( m.kind ), p = this.player.pos, t = gameTime();
			m.lastBlow = way;
			if( !sn.folk ) m.hp -= damage;
			if( m.hp <= 1e-9 ) { if( at ) this.combatOf().burst( m, at, shownColorOf( m ) ); this.die( m, way ); return; }
			if( m.hang ) { this.drop( m ); shove = 0; }	// harmed on its ceiling, it drops (Ken: "if harmed in any way it always drops"), straight down
			if( m.strike && !( m.strike.leap && m.strike.phase == 'knocked' ) ) m.strike = null;
			if( shove ) this.knock( m, way, shove );
			if( !sn.folk ) {
				if( byPlayer ) { m.seenAt = [ p.x, p.y, p.z ]; m.seenTime = t; }
				if( sn.beast ) { m.hurt = true; if( !m.panic ) this.panicked( m, t ); }
				else if( byPlayer ) m.angry = { at: null, calm: HitCalm };
			}
			if( at ) this.combatOf().burst( m, at, shownColorOf( m ) );	// in the colour it's drawn in now, angered or panicked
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
			if( m.eating ) { m.eating.thing.at = at.slice(); m.eating = null; }
			if( sn.leaves ) this.play.putDown( this.play.thing( sn.leaves.name, sn.leaves.count ), at );
			this.play.dropStuckIn( m );	// spears stuck in it fall where it was (js/play.js, stickIn)
			this.play.notice( 'The '+m.kind+' is dead' );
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
		// m's blow lands on the player, from way (radians, as yaw: toward the player): its damage off
		// one's hp (js/play.js, hurt; Ken, 8 Dec 2026: "all monsters now do one damage on hit"), a hop
		// back its knock (Ken: "monster hitting player knocks player back about a square"), unless one
		// hangs on a wall, and the bigger shake. A blow whose downs names its size knocks one down to a
		// crawl, to stand up from as usual; its says, else. A shield held toward it (js/play.js, Bulky,
		// shieldFor) takes its share of the damage and the knock, "Thud!", and knocks no one down.
		// Returns the shield that met it, or null.
		hitPlayer(m,way) {
			let pb = this.player, blow = blowOf( m.kind ), shield = this.play.shieldFor( way + PI );	// the blow comes from the far side of way
			let share = shield ? 1 - shield.takes : 1, down = !shield && !!blow.downs[ sizeOf( m.kind ) ];
			if( shield ) { this.play.sound( 'Thud' ); this.play.shieldStruck( blow.damage + blow.knock ); }	// it shivers, as big as the blow
			if( share <= 0 ) return shield;	// the shield takes it all (a door)
			this.combatOf().struck();
			if( !pb.climb && blow.knock ) pb.hop( sin(way)*PlayerKnock*blow.knock*share, cos(way)*PlayerKnock*blow.knock*share, KnockRise*share );
			if( down ) this.play.forceCrawl( 'Knocked down by the '+m.kind+'!' );	// what's held dropped
			else this.play.notice( blow.says+' the '+m.kind+'!' );
			this.play.hurt( blow.damage*share );
			if( m.conditions.burning > gameTime() && onFireOf( m.kind ).scorches ) this.play.fire.scorch( way );	// its blow, alight, burns too
			return shield;
		}
		// Its boxes as drawn now, in the world: [ { c, h, yaw, color } ], each box's middle, half its
		// sides, its turn, and colour (MonsterDraw's, unlit), its arm too: what flies apart (die).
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
				out.push( { c: toWorld( m, [ sh[0], sh[1]+0.05, sh[2]-sleeve/2 ] ), h: [ 0.07, 0.07, sleeve/2 ], yaw: yaw, color: pal[3].map( v => v*0.7 ) } );
				out.push( { c: toWorld( m, [ sh[0], sh[1]+0.05, sh[2]-sleeve-Hand/2 ] ), h: [ 0.07, 0.07, Hand/2 ], yaw: yaw, color: pal[0].map( v => v*0.7 ) } );	// its hand, its skin	// its sleeve: its shirt (unclothed, its own)
			}
			return out;
		}

		// A blow's step each frame, by its form.
		strikeStep(m,t) {
			let f = m.strike.form;
			if( f == 'swing' ) this.blow( m, t );
			else if( f == 'leap' ) this.leapStep( m, t );
			else if( f == 'chomp' ) this.chompStep( m, t );
			else if( f == 'charge' ) this.chargeStep( m, t );
			else throw new Error( 'Monsters: a '+m.kind+'\'s blow has no form it steps ('+f+')' );
		}
		// A chomp, phase to phase (Ken: "they vibrate then dart in (tap them during the vibration to
		// block)"): it shivers (drawn shaking: MonsterDraw), darts at one along a low arc to just
		// before one, and back a little; one still there is bitten. A tap on it while it shivers
		// blocks it (tap): it staggers.
		chompStep(m,t) {
			let k = m.strike, b = m.body, p = this.player.pos;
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
					this.hitPlayer( m, atan2( k.to[0]-k.from[0], k.to[1]-k.from[1] ) );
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
			let k = m.strike, p = this.player.pos;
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
			let k = m.strike, b = m.body, p = this.player.pos, blow = blowOf( m.kind );
			b.yaw = k.yaw; b.pitch = 0; b.forward = 1; b.sprint = false;
			b.pace = blow.times * ( sensesOf( m.kind ).speed || 1 ) * MonsterSpeed.scale;
			let ux = sin( k.yaw ), uy = cos( k.yaw );
			let gone = ( m.pos.x-k.from[0] )*ux + ( m.pos.y-k.from[1] )*uy;
			if( hypot( m.pos.x-k.last[0], m.pos.y-k.last[1] ) > 0.05 ) { k.last = [ m.pos.x, m.pos.y ]; k.movedAt = t; }
			let hit = hypot( p.x-m.pos.x, p.y-m.pos.y ) < 2*Radius + blow.bite && abs( p.z-m.pos.z ) < 1.2;
			if( hit ) this.hitPlayer( m, k.yaw );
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
			throw new Error( 'Monsters: a '+m.kind+' starts on the ceiling (Senses, ceiling), but there is none within '+CeilingLook+' blocks over ('+x+','+y+','+z0+')' );
		}
		// Each frame on the ceiling: one under it, with its ceiling near over one's feet, and it drops
		// on one; higher, one looking toward where it would land, at least ahead off and in sight.
		hangStep(m) {
			let c = sensesOf( m.kind ).ceiling, pb = this.player, p = pb.pos;
			let dx = m.pos.x - p.x, dy = m.pos.y - p.y, along = hypot( dx, dy );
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
			throw new Error( 'Monsters: a '+m.kind+' on the ceiling over ('+x+','+y+') has no floor within '+CeilingLook+' blocks under it' );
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
				m.pos.z = min( c.top, m.pos.z + b.walkSpeed()*( sensesOf( m.kind ).speed || 1 )*MonsterSpeed.scale*perchOf( m.kind ).climb*dt );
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
			let k = m.strike, p = this.player.pos;
			let a = blowOf( m.kind ), len = a[ k.phase ];
			if( t - k.t0 < len ) return;
			if( k.phase == 'ready' ) { m.strike = { form: 'swing', phase: 'sweep', t0: t }; return; }
			if( k.phase == 'sweep' ) {
				let dx = p.x-m.pos.x, dy = p.y-m.pos.y, d = hypot( dx, dy );
				let ahead = ( dx*sin( m.body.yaw ) + dy*cos( m.body.yaw ) ) / max( d, 0.01 );
				if( d < StrikeReach + 0.3 && abs( p.z-m.pos.z ) < 1.5 && ahead > 0.3 ) {
					this.hitPlayer( m, atan2( dx, dy ) );
					m.calmUntil = t + Calm;
				}
				m.strike = { form: 'swing', phase: 'recover', t0: t, from: armAt(1) };
				return;
			}
			m.strike = null;
		}
		// A rat's leap, phase to phase, each frame (Ken, 1 Dec 2026): it readies (crouching ever lower),
		// leaps from the floor (a spider from up its wall) at one's chest along an arc, and lands; one
		// still where it aimed is hit (its bite may give a disease), and it drops back short of one;
		// missed, it lands where one was. Knocked back by a tap in the arc (tap), it flies back to
		// where it leapt from and staggers: blocked, no harm done (Ken, d4), but a beast is hurt for
		// its panic (moods).
		leapStep(m,t) {
			let k = m.strike, b = m.body, p = this.player.pos, sn = sensesOf( m.kind );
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
				m.strike = { form: 'leap', phase: 'leap', t0: t, leap: true, from: from, home: home, to: [ p.x, p.y, p.z + this.player.getEyeHeight()*Chest - 0.2 ], land: [ p.x, p.y, p.z ] };
				return;
			}
			if( k.phase == 'leap' ) {
				let hit = hypot( p.x-k.to[0], p.y-k.to[1] ) < HitNear && abs( p.z-k.land[2] ) < 1;
				let way = atan2( k.to[0]-k.from[0], k.to[1]-k.from[1] );
				// Into a shield, it's sent back a's bounce off it, along the way it came (Ken: "a leaping
				// spider hits the door and is sent back maybe half a block"), and staggers as a tap's block leaves it.
				if( hit && a.bounce && this.play.shieldFor( way + PI ) ) {
					this.hitPlayer( m, way );
					let back = [ k.to[0] - sin(way)*a.bounce, k.to[1] - cos(way)*a.bounce, k.from[2] ];
					m.strike = { form: 'leap', phase: 'knocked', t0: t, leap: true, back: k.to.slice(), from: b.boxFree( back[0], back[1], back[2]+0.01, 1.7 ) ? back : k.home };
					m.calmUntil = t + Calm;
					return;
				}
				let end = hit ? [ k.from[0]+(k.to[0]-k.from[0])*0.4, k.from[1]+(k.to[1]-k.from[1])*0.4, k.from[2] ] : k.land;
				put( b.boxFree( end[0], end[1], end[2]+0.01, 1.7 ) ? end : k.home );
				if( hit ) {
					this.hitPlayer( m, way );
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
		// The nearest monster the ray from o along d (a unit vector) meets before before m: { m, t },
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
		// A tap (screen x,y): if its ray passes through the arc of a blow being swept, or of a leap,
		// within reach, the blow is blocked: it stops, and its striker staggers (a leaper is knocked
		// back). Whether it was.
		tap(x,y) {
			let t = gameTime(), [o,d] = this.play.rayAt( x, y );
			let dl = hypot( d[0], d[1], d[2] ), u = [ d[0]/dl, d[1]/dl, d[2]/dl ];
			for( let m of this.list ) {
				let k = m.strike;
				if( k && k.leap && k.phase == 'leap' ) {
					if( hypot( m.pos.x-o[0], m.pos.y-o[1], m.pos.z-o[2] ) > 5 ) continue;
					for( let i=0 ; i<10 ; ++i ) {
						let hop = blowOf( m.kind ).hop;
						if( rayToSegment( o, u, onArc( k.from, k.to, i/10, hop ), onArc( k.from, k.to, (i+1)/10, hop ) ) > BlockNear ) continue;
						m.strike = { form: 'leap', phase: 'knocked', t0: t, leap: true, back: [ m.pos.x, m.pos.y, m.pos.z ], from: k.home };	// back to where it leapt from (a spider: the foot of its wall)
						this.play.notice( 'Knocked back!' );
						return true;
					}
					continue;
				}
				// A chomp, shivering before it darts (Ken: "tap them during the vibration to block"): a tap on it blocks it.
				if( k && k.form == 'chomp' && k.phase == 'shiver' ) {
					if( this.rayMeets( m, o, d, 5 ) === null ) continue;
					this.stagger( m, null );
					this.knock( m, atan2( m.pos.x-o[0], m.pos.y-o[1] ), 1 );
					this.play.notice( 'Blocked!' );
					return true;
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
					let f = min( 1, (t - m.strike.t0) / blowOf( m.kind ).sweep );
					this.stagger( m, armAt(f) );
					this.play.notice( 'Blocked!' );
					return true;
				}
			}
			return false;
		}

		// ---------- the body: its Want, as inputs ----------

		move(m,dt,t) {
			let b = m.body, want = m.want, nav = m.nav, c = this.carving, g = c.grid;
			b.forward = 0; b.sprint = false; b.pace = ( sensesOf( m.kind ).speed || 1 ) * MonsterSpeed.scale;	// its kind's speed (genuinely optional: most move as one does), times the settings' (MonsterSpeed)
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
			let who = play.shut( d.x, d.y, d.z );
			if( !who || who == 'jammed' ) m.doorway = null;	// shut, or jammed up (js/play.js, jam); else someone's in the doorway: again next frame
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
		// shut (doors: the world, asked by shutDoorAt). And, to all, the world, for its fires (Nav.burns).
		// And, to one salt burns (Senses, saltBane: the slug, the ooze; Ken, 8 Dec 2026: "slugs and oozes will
		// not pass over salt on the ground"), salt (salt: these Monsters, salty).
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
			let speed = ( want.pace == 'run' ? b.sprintSpeed() : b.walkSpeed() ) * ( sensesOf( m.kind ).speed || 1 ) * MonsterSpeed.scale * ( want.pace == 'creep' ? 0.5 : 1 );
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
		if( Gloss[g] === undefined ) throw new Error( 'Monsters: the '+kind+'\'s gloss "'+g+'" isn\'t one of Gloss (js/monsters.js): '+Object.keys( Gloss ).join(', ') );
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
		snake: [ [ -0.07, -0.55, 0, 0.14, 0.85, 0.1, 0 ], [ -0.09, 0.3, 0, 0.18, 0.2, 0.12, 0 ], [ -0.07, 0.5, 0.06, 0.04, 0.02, 0.04, 1 ], [ 0.03, 0.5, 0.06, 0.04, 0.02, 0.04, 1 ] ],
	};
	// Each shape's head (Ken, 7 Dec 2026: a rock's "hit on the 'head' (selected by you) stuns eligible
	// monsters"): the index of its head's box in Shapes, its eyes (colour 1) counting too (onHead); null,
	// no head to stun (the blob, the slug's eyes on stalks).
	let Heads = { man: 3, elf: 3, dwarf: 3, upright: 1, thin: 1, squat: 1, beast: 1, blob: null, slug: null, spider: 1, bat: 1, four: 1, snake: 1 };
	let HeadNear = 0.06;		// blocks round the head a blow still counts on it
	for( let name in Shapes ) if( Heads[name] === undefined ) throw new Error( 'Monsters: the shape '+name+' has no entry in Heads (js/monsters.js)' );
	let Dark = 0.45;			// colour 2's share of its own colour
	// What folk wear (Ken, 11 Dec 2026: "give sentient species a different color shirt and pants and maybe
	// shoes as well"): by kind, each one's shirt, trousers, shoes and hair drawn from these as it's made
	// (Monsters.add), so no two crowds look alike; its eyes Eyes. Every folk kind (Senses, folk) has its
	// own. barefoot: % who go without shoes, their feet their skin (Ken, 11 Dec 2026: "it also probably
	// wouldn't be weird if some people didn't wear shoes"). Hostile, its shirt draws red, warned yellow
	// (paletteOf): its skin and the rest stay.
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
	// time (m.palette, made once). Unclothed, 3 to 6 are its own. Lit (MonsterDraw): all but the red eye.
	let RedEye = [ 0.9, 0.1, 0.05 ];
	let paletteOf = (m) => {
		let pal = m.palette || ( m.palette = [ [0,0,0], RedEye, [0,0,0], [0,0,0], [0,0,0], [0,0,0], [0,0,0] ] );
		let cl = m.clothes, look = lookOf( m ), tint = look ? look.tint : 1;
		let own = cl ? colorOf( m.kind ) : shownColorOf( m );	// clothed, its skin stays its own whatever its mood
		let shirt = cl ? ( hostileNow(m) ? HostileColor : m.warned ? WarnedColor : cl.shirt ) : own;
		let set = (k,c,f) => { let o = pal[k]; o[0] = c[0]*f; o[1] = c[1]*f; o[2] = c[2]*f; };
		set( 0, own, cl ? tint : 1 );	// shownColorOf tints its own already
		set( 2, cl ? cl.hair : own, cl ? tint : Dark );
		set( 3, shirt, cl ? tint : 1 );
		set( 4, cl ? cl.pants : own, cl ? tint : 1 );
		set( 5, cl ? cl.shoes || own : own, cl ? tint : 1 );	// barefoot, its skin
		set( 6, cl ? Eyes : own, cl ? 1 : Dark );
		return pal;
	};
	// Each shape's eyes, where they aren't its colour 1 boxes: the folk's, in colour 2 as their hair is
	// (indices in Shapes). Blinded, each is drawn as an X (MonsterDraw).
	let EyeBoxes = { man: [ 5, 6 ], elf: [ 6, 7 ], dwarf: [ 5, 6 ] };
	for( let k in Senses ) if( Senses[k].folk && !Clothes[k] ) throw new Error( 'Monsters: the '+k+' is folk (Senses) with no Clothes (js/monsters.js): give it its own' );
	let EyeBar = 1.5, EyeBarThin = 0.25;	// an X's bar, times its eye's size long, and times that thick
	let XBars = [ PI/4, -PI/4 ], NoBars = [ 0 ];	// an X's two bars' turns; a box drawn as itself
	for( let name in EyeBoxes ) for( let i of EyeBoxes[name] ) if( !Shapes[name] || !Shapes[name][i] ) throw new Error( 'Monsters: EyeBoxes.'+name+' names box '+i+', not one of its shape\'s (Shapes)' );
	let ShapeTop = {};			// each shape's top, blocks over its feet
	for( let name in Shapes ) {
		ShapeTop[name] = max( ...Shapes[name].map( b => b[2]+b[5] ) );
		if( HeadTop[name] === undefined ) HeadTop[name] = ShapeTop[name] + 0.15;
	}
	let MaxBoxes = 13;		// boxes a monster draws at most: its shape's, and an arm's two, sleeve and hand (folk: clothed, an elf 11)
	let Hand = 0.12;		// m of an arm's end that's its hand (MonsterDraw, boxesOf)
	for( let name in Arms ) if( Arms[name].length <= Hand ) throw new Error( 'Monsters: the '+name+'\'s arm (Arms) is no longer than its hand (Hand)' );
	for( let name in Shapes ) if( Shapes[name].length + ( Arms[name] ? 2 : 0 ) > MaxBoxes ) throw new Error( 'Monsters: the shape '+name+' has more boxes than MaxBoxes (js/monsters.js)' );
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
	let Stride = 10;			// floats a vertex: its place, colour, normal, sheen (MonsterDraw)
	let Lit = new Float64Array(3);	// monsterLight's out, for MonsterDraw and Monsters.lightOf

	class MonsterDraw {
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
			let need = list.length * ( MaxBoxes + 4 ) * 36 * Stride;	// blinded, each eye two bars (EyeBar)
			if( this.data.length < need ) this.data = new Float32Array( need*2 );
			let d = this.data;
			let now = gameTime();
			for( let m of list ) {
				let [R,F,U] = basisOf( m );
				// A chomp's shiver shakes it (Ken: "they vibrate then dart in").
				let k = m.strike, jx = 0, jy = 0;
				if( k && k.form == 'chomp' && k.phase == 'shiver' ) { let j = blowOf( m.kind ).jitter; jx = sin( now*97 )*j; jy = cos( now*71 )*j; }
				// Stunned, it sways, dazed (Conditions).
				if( m.conditions.stunned !== undefined && now < m.conditions.stunned ) { jx = sin( now*5 )*0.05; jy = cos( now*3.7 )*0.03; }
				// A shrugged blow bobbles its top (Bobble): its upper boxes sway and squash, dying away.
				let bob = now - m.bobbleAt < Bobble.len ? sin( (now - m.bobbleAt)*Bobble.hz*2*PI ) * ( 1 - (now - m.bobbleAt)/Bobble.len ) : 0;
				let o = originOf( m ), p = { x: o[0] + jx, y: o[1] + jy, z: o[2] };	// rolling, its length's end (originOf)
				let blind = m.conditions.blinded > now, eyes = EyeBoxes[ shapeOf( m.kind ) ];	// blinded, its eyes X's
				monsterLight( m, world, sun, Lit );
				let look = lookOf( m ), lr = Lit[0], lg = Lit[1], lb = Lit[2], gloss = max( glossOf( m.kind ), look ? look.gloss : 0 ) * max( lr, lg, lb );	// oiled, it shines (Conditions, look)
				// Hostile now (angered, panicked) it draws red; one within its warn, yellow (Ken, 1 Dec 2026),
				// unlit by the world (monsterLight).
				let pal = paletteOf( m ), base = pal[3];	// its arm's (a sleeve: its shirt, or unclothed its own); warned: Monsters.warnings
				// Its shape; crouching ever lower, readying a leap (Ken: "they crouch ever lower until springing").
				let shape = shapeOf( m.kind ), boxes = Shapes[shape], crouch = k && k.leap && k.phase == 'ready' ? 1 - blowOf( m.kind ).crouch*min( 1, (now - k.t0)/blowOf( m.kind ).ready ) : 1;
				// Its arm: a box from its shoulder along the arm's way now (shapes with one in Arms only;
				// the others have none by design: a leap's strike has no arm).
				let arm = Arms[shape], sh = arm && shoulderOf( m, arm ), ArmLength = arm && arm.length;
				let a = !arm ? Rest : armNow( m, gameTime() );
				let side = unit3( Math.abs(a[2]) > 0.9 ? [ 1, 0, 0 ] : [ -a[1], a[0], 0 ] ), up = [ a[1]*side[2]-a[2]*side[1], a[2]*side[0]-a[0]*side[2], a[0]*side[1]-a[1]*side[0] ];
				let h = 0.07, corner = (along,i,j) => toWorld( m, [ sh[0] + a[0]*along + (side[0]*i + up[0]*j)*h, sh[1] + a[1]*along + (side[1]*i + up[1]*j)*h, sh[2] + a[2]*along + (side[2]*i + up[2]*j)*h ] );
				// Two boxes: its sleeve (base: a folk's shirt, else its own), and its hand, Hand long, its skin
				// (Ken, 11 Dec 2026: "whatever color the head is the hands should also be").
				if( arm ) for( let [from,to,armCol] of [ [ 0, ArmLength - Hand, base ], [ ArmLength - Hand, ArmLength, pal[0] ] ] ) for( let [qa,qb,qc,qd] of [ [ [0,-1,-1],[0,1,-1],[0,1,1],[0,-1,1] ], [ [1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1] ], [ [0,-1,-1],[1,-1,-1],[1,-1,1],[0,-1,1] ], [ [0,1,-1],[1,1,-1],[1,1,1],[0,1,1] ], [ [0,-1,-1],[1,-1,-1],[1,1,-1],[0,1,-1] ], [ [0,-1,1],[1,-1,1],[1,1,1],[0,1,1] ] ] ) {
					for( let v of [ qa, qb, qc, qa, qc, qd ] ) {
						let w = corner( from + v[0]*( to - from ), v[1], v[2] );
						d[n++] = w[0]; d[n++] = w[1]; d[n++] = w[2];
						let col = m.strike && m.strike.phase == 'sweep' ? [ 1, 0.85, 0.6 ] : armCol;
						d[n++] = col[0]*0.7*lr; d[n++] = col[1]*0.7*lg; d[n++] = col[2]*0.7*lb;
						d[n++] = 0; d[n++] = 0; d[n++] = 1; d[n++] = 0;	// an arm has no sheen
					}
				}
				for( let i=0 ; i<boxes.length ; ++i ) {
					let [bx,by,bz,sx,sy,sz,ci] = boxes[i];
					let col = pal[ci], lit = ci != 1;
					let top = bob && bz >= 0.5*ShapeTop[shape];	// a box of its top half, bobbling
					bz *= crouch*m.stature; sz *= m.stature; if( ci != 1 ) sz *= crouch;	// its own height (stature); crouched, all lower; its eyes keep their size
					if( top ) { bx += bob*Bobble.amp; sz *= 1 + bob*Bobble.squash; }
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
		Monsters: Monsters,
		Nav: Nav,
		Senses: Senses,		// the kinds (js/box.js names one)
		MonsterSpeed: MonsterSpeed,	// every monster's speed, times its kind's (js/settings.js, Monster speed)
		Conditions: Conditions,		// oiled and burning, the player's too (js/play.js, oil)
		WashFor: WashFor,			// seconds wholly under water that wash oil off, the player's too
	};
});
