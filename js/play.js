Module.add('play',function() {

	// Playing (Ken, 30 Nov 2026), after Canopy's Layout (can/layout/web/play.js):
	//
	//   - The hand: the box at the top right. A tap within Reach on a thing lying about takes it;
	//     on a container (Containers: a chest, barrel, crate, sack or urn), what it holds; the
	//     container is gone after. With the hand empty, what's taken goes to the hand,
	//     flying there from where it was, at the size it was there. Holding more of the same
	//     thing, it joins the hand's pile as far as that piles (PileMax; Countable things without
	//     end); holding anything else, or past the pile's limit, it goes into the pack, flying there
	//     (pickUp; Ken, 2 Dec 2026).
	//   - A drag from the hand toward the pack (the menu's button, top left: PackAngle of its way,
	//     quick or let go on it) puts what's held in the pack: gold and food into their counts (food
	//     FoodMax at most), anything else into the pack's PackSlots slots, onto a pile of it there
	//     as far as it piles (PileMax), then the slot it was last kept in if that's free, else the
	//     first free. A drag any other way throws it where the finger
	//     lets go, within ThrowReach: onto a block's top there, or, on a wall or nothing, down to
	//     whatever is below, in an arc from the body's chest (throwFrom; Ken, 2 Dec 2026), small
	//     there and growing to its size as it lands (ThrowStartScale, sizeOf; h1).
	//   - A tap on the hand, holding something, is Use mode (a green rim), till the next tap: a tap
	//     on the world uses the held thing on what it hits (Uses: a pickaxe digs dirt within 2
	//     blocks; bone meal spreads moss, slime or algae onto a plain block beside it, Vegetates,
	//     and a tap anywhere else leaves a dot of chalk). Ken: held things may some day act on
	//     whatever is tapped. With bone meal, a drag draws on floors and walls instead, and no touch
	//     moves or looks till Use mode is left (js/floorPaint.js; js/touchControls.js).
	//   - Out of Use mode, a tap on the world that takes nothing is a leap (js/body.js, leapTo)
	//     toward it along the ground; the view doesn't turn. Onto a block's top within LeapReach
	//     and a jump's height, it lands on the very spot. Toward a chest, barrel or thing out of
	//     reach, it lands on one's own side of it, if there's floor there, else on top of it.
	//     Otherwise it goes at the speed one moves, or, standing, StandingLeap blocks. A tap on a
	//     climbable wall beside one takes hold of it instead (by tap, the Climb starts setting:
	//     js/body.js, takeHoldTapped); a leap at one out of reach takes hold on arrival.
	//   - A tap on the top of the block one stands on (the one under one's middle) is no leap: a
	//     short step to its very edge the way one faces, snapped to the 4 sides and 4 corners,
	//     one's footprint flush with the edge (js/body.js, edgeOf, slideTo; Ken, 2 Dec 2026: "if
	//     I look down, and tap my own block, I am moved to the very edge of it, with 8 main
	//     directions depending on my facing"). One's middle (a dot) and footprint (a hollow
	//     square) are drawn on the floor under one, always ("my centroid and a hollow square
	//     showing my footprint render down there"; FootDraw).
	//   - The pack (the menu): food, gold and keys, each an icon with its count inside, and the
	//     slots. A swipe from one toward the hand, or a drag let go on the hand's generous box
	//     (HandDropScale), takes the whole count or pile into the hand, and the held thing goes back
	//     to the pack (a slot: the one it was last kept in, or the first free); both fly. A drag
	//     that comes to rest over the world throws one of it there; a swipe never does (Ken, 18 Dec
	//     2026: "swipes never drop in the world"). A tap says what it is; a long press uses it on
	//     oneself (food eaten, a light lit or put out), a ring over the finger filling as it's held
	//     (pressStart; Commands.selfAct). The place what's held belongs to has a green rim (packElement).
	//   - The stomach holds StomachFull food and empties in StomachEmptiesIn seconds; empty, all
	//     movement is half speed (js/body.js, pace). No food bar (Ken).
	//   - Statuses, left of the hand: hunger (the food icon with how full one is inside, at
	//     HungryBelow or less; a red X when empty), and what one is soaked in (in water or
	//     oil, then its Conditions time: js/entities.js), whose clock counts down, its red rim shrinking.
	//   - Things lying about draw as Minecraft draws dropped things: a flat sprite, spinning and
	//     bobbing, lit by the light where it is. The sprites are pixel art in this file (Sprites).
	//   - Food, gold, the hand and the pack carry from one dungeon to the next (the browser's
	//     storage, SaveKey), so going to another theme doesn't empty them; the stomach fills as each
	//     dungeon loads, and the pack holds ten food (fromSave, StartFood; Ken, 2 Dec 2026). The
	//     game's clock (js/clock.js) is saved with them, so the day goes on; the HUD shows it, small.
	// A tap that can't do what it means (out of reach, nothing to use on) shows a red dot, as
	// Layout's does.

	let GoldDepth = 3;			// blocks deeper for each dungeon level a chest's gold counts (levelOf)
	// What's refined where (a block's refines; js/dataPieces.js): from what carried, into each of to, what
	// the notice says it was, and what it says when one carries none. The saltworks' salt pan (Ken, 10 Dec 2026:
	// rock salt "is heavy and worth little until refined"): a rock salt boils down to 4 salt.
	let Refines = {
		salt: { from: 'rock salt', to: 'salt', each: 4, done: 'boiled down', none: 'The salt pan boils rock salt down to salt: bring rock salt from a salt mine' },
	};
	let LiftSnap = 0.06;		// blocks a body's feet may be off a lift's deck and still ride it (liftFrame)
	let LiftPad = 0.08;			// blocks round a lift panel's button a tap still meets it (liftTap): generous to a finger
	let BarkLook = 0.5;			// game s between looks for a mine's dweller near enough to bark (mineFrame)
	let TalkReach = 4;			// m from the eye to a townsperson, to talk to them (js/quests.js)
	let VerbLogMax = 200;		// verbs the player did, kept in play.verbLog (logVerb)
	// A close look at a written face (Play.readAt, readView; Ken, 15 Dec 2026): in, out, the s of the wall's time the camera
	// takes to go to it and back; fills, the part of the screen's height (or width) the face fills; clear, m kept from
	// anything behind the camera, looked for in steps of step m; near, m from the face it comes at least; shows, how far
	// in the camera is (0 to 1) when the writing shows on the face (InscriptionDraw).
	let CloseLook = { in: 0.4, out: 0.3, fills: 0.8, clear: 0.15, step: 0.05, near: 0.3, shows: 0.3 };
	let ReadFov = 70;	// the camera's height in degrees where there is no renderer to say it (a Test Box in Node): index.html's
	let Reach = 2.5;			// m from the eye to what's tapped, to take it (Layout's TAKE_REACH)
	let HoldReach = 3;			// blocks from where one stands to a lamp, vent or oil a long hold lights or puts out (Play.hold): the old Use-mode hand's
	let ThrowReach = 10;		// m a throw carries, at most (Ken)
	let LeapReach = 4;			// blocks along the ground a leap lands on a spot from, about a running jump (Ken, d6)
	let StandingLeap = 1.4;		// blocks a leap from standing still carries (Ken)
	let PackSlots = 4;			// the pack's slots, to start (Ken)
	let PackAngle = 30;			// degrees: a drag from the hand within this of the way to the pack puts in the pack; from the pack, of the way to the hand, takes into the hand
	let PackFlick = 0.4;		// s: that quick, or let go on the pack (from the pack: that quick, or let go on the hand's box, HandDropScale)
	let DragLift = 40;			// px from the finger to the bottom of what's dragged, drawn over it (dragAt), so the finger doesn't hide it
	let DragSize = 48;			// px across what's dragged while letting go would put it in the pack or the hand: fly's size, about the hand's own picture
	// A drag from the pack goes to the hand let go within the hand's box made this much bigger
	// round its middle, and this many px more each way (Ken, 2 Dec 2026: "the test box for the Hand
	// is generous, so it is easy to drag to the hand"): the 70 px box takes 153 px.
	let HandDropScale = 1.5;
	let HandDropMargin = 24;
	// A quick drag from the pack toward the hand is a swipe to the hand only if the finger is still
	// moving as it lets go: this fast (px/s) over its last PackFlingTime s. One that comes to rest
	// over the world first was put there, and is thrown (Ken, 2 Dec 2026: "letting go of a drag
	// from the pack over the world doesn't actually drop the item"; in landscape the way to the hand,
	// top right, runs through the middle of the world, so a quick drag there went to the hand).
	let PackFling = 500;
	let PackFlingTime = 0.1;
	// What the menu draws, on its first page (the pack's): let go on one, a drag from the pack stays;
	// the empty space between them, inside the menu's box, is the world (packDrop).
	let MenuDrawn = 'select, button, .packCount, .packSlot, .stat';
	let PressLift = 64;			// px from the finger to the middle of a long press's ring (pressStart), so the finger doesn't hide it
	let PressSlop = 15;			// px a long press's finger may move and still be pressing
	let PressShowAfter = 0.15;	// s a long press's ring waits before it shows (pressFrame), so a tap never flashes one
	let ThrowChest = 0.75;		// of the eye's height: where a throw leaves the body (its chest: 1.28 m standing, 0.98 crouched, 0.6 crawling)
	let ThrowAhead = 1.0;		// m in front of the body, toward the landing, a throw leaves from, so it shows at the screen's foot: standing and looking level, 23° under the view's middle (of 35), on screen till one looks 12° up; crouched or crawling, more (worked out by hand, 2 Dec 2026)
	let ThrowRise = [ 0.3, 0.15 ];	// m a throw's arc rises over its line: this much, and this much more a metre thrown
	let ThrowTime = [ 0.25, 0.05 ];	// s a throw takes: this much, and this much more a metre
	let ThrowDrop = 0.15;		// s a throw stopped by a wall takes to drop to rest
	// In a fluid (Ken, 8 Dec 2026: "water and oils stop thrown objects, which then gradually sink. however,
	// pitch is so dense, that instead spears and rocks float. spears are not stopped until their centroid is
	// in the liquid"): a thrown thing whose middle comes into one stops there, and sinks SinkSpeed blocks a
	// second to the bottom, or, in one it floats on (js/dataBlocks.js, floats: pitch), rises or settles to
	// its top over FloatTime s, its middle at the top's height (FluidTop of its block).
	let SinkSpeed = 0.6, FloatTime = 0.3, FluidTop = 0.8;
	let ThrowSteps = 16;		// the pieces of a throw's arc checked for blocks in its way
	// Of ThingSize, the size a throw leaves the chest at, growing evenly to its full size as the
	// arc ends (Ken, 2 Dec 2026, h1 b: full size there, 1 m from the eye, it showed 300 to 350 px,
	// near the screen's width). 0.075 m there shows about 46 px on a phone 860 px tall (70° view),
	// about the hand picture's 48 (DragSize); a fixed share, so a Test Box in Node, with no screen,
	// grows it the same.
	let ThrowStartScale = 0.15;
	let ThingSize = 0.5;		// m across, a thing lying about, as Minecraft draws a dropped item
	let ThingHover = 0.1;		// m it floats over what it rests on, bobbing ThingBob up and down
	let ThingBob = 0.05;
	let StuckSize = 0.45;
	let RackSpearSize = 1.1;	// m across a spear standing in a rack is drawn (racksOf): the rack two high
	// A thing on a shelf is drawn smaller, to fit the gap over it (fitAt): its hover, size and bob, ThingTall
	// in all, scaled to the gap (Ken, 8 Dec 2026: "if I drop an item on one, it scales down a bit so that it
	// vertically fits on the shelf").
	let ThingTall = ThingHover + ThingSize + ThingBob;
	let HandNameMargin = 4;	// CSS px the held thing's name keeps from the screen's right edge, centered (Play.showHand), or it ends where the hand does
	// The build grid's things (Play.drawBuild): tilted top radians toward one and turned left radians to
	// show the left side; drawn as each can be built (buildState): yes as it is, planks (too few carried)
	// faded and grey, room (no room there) red.
	let BuildTilt = { top: 25*Math.PI/180, left: 30*Math.PI/180 };
	let BuildLooks = { yes: { tint: [ 1, 1, 1 ], alpha: 1 }, planks: { tint: [ 0.6, 0.6, 0.6 ], alpha: 0.45 }, room: { tint: [ 1, 0.25, 0.2 ], alpha: 0.9 } };
	let HiddenDim = 4;			// light levels the world shows darker, hidden in pitch (hiddenFrame)		// m across, a spear drawn stuck in an entity (stickIn)
	let FoodMax = 99;			// food the pack holds: its number fits in its icon (Ken: "a 99 max for food")
	let StartFood = 10;			// food every dungeon starts with, whatever was saved (Ken, 2 Dec 2026: "you always start a dungeon with a full belly and ten food")
	let StomachFull = 5;		// food a full stomach holds (Ken)
	let StomachEmptiesIn = 600;	// s from full to empty (Ken: "it goes to zero in ten minutes")
	let HungryBelow = 0.25;		// of full, or less: the hunger status shows (Ken)
	let HungryPace = 0.5;		// all movement's speed with an empty stomach (Ken: "half speed")
	// Diseases (Ken, 1 Dec 2026): caught (sicken), an onset counts down; eating anything before
	// it ends stops it. Then the disease itself, for lasts seconds; eating to satiety ends any
	// disease ("for now"). Each a status, tapped for what it is (describe). awry: the chance a leap
	// goes awry meanwhile (js/body.js, leapTo).
	let Diseases = {
		'rat bite': { onset: 5*60, lasts: 10*60, sprite: 'ratBite', title: 'Rat Bite', awry: 0.5, does: 'half your leaps go awry' },
	};
	// The conditions shown as one's statuses (Ken, 20 Dec 2026: "burning is a status condition. damp, oiled, and pitched are as
	// well"; js/entities.js, Conditions), left of the hand, each a clock of what's left of it: sprite (Sprites), and says, for a
	// tap, the time left after it. Every wetness has one.
	let ConditionStatuses = {
		damp: { sprite: 'wet', says: 'Damp with water: you dry off in ' },
		oiled: { sprite: 'naphthaDrop', says: 'Oiled with naphtha, which burns: it dries in ' },
		pitched: { sprite: 'pitchDrop', says: 'Pitched, covered in pitch, which burns: it dries in ' },
		burning: { sprite: 'burning', says: 'Burning: it burns out in ' },
		bleeding: { sprite: 'bleeding', says: 'Bleeding: it stops in ' },
	};
	let FlySeconds = 0.5;		// a thing's flight to the hand box, or the pack
	let MaxStep = 0.25;			// s: a longer frame (a hidden page) counts as this, so hunger and wet don't run on while nobody plays
	let SaveKey = 'vox.play';
	// An area's own, kept with it while the player is in another (Play.areaNew, areaLeave; js/areas.js).
	let AreaFields = [ 'world', 'carving', 'things', 'treasureAt', 'hiddenAt', 'racks', 'searched', 'emptied', 'laid', 'memorials', 'swungDoors', 'portcullises', 'entities', 'traps', 'stuck', 'sun', 'pens', 'paint', 'saltPaint', 'gateTold', 'fires', 'dents' ];
	let FallDown = 5;			// blocks one falls that drop one to a crawl (Ken, 7 Dec 2026)
	let GateNear = 3;			// blocks from a town gate's front: its notice says where it leads (Play.frame)
	let SunHoistFoot = 3;		// blocks from a magic sun's column one stands to take it down, whatever its height (takeSun): at its hoist's foot
	let SunHoistMin = 2;		// blocks: the least hoist a sun put down needs (hang), as a town's (js/town.js, sunSite)
	let sameArea = (a,b) => a.kind == b.kind && a.plan == b.plan && a.seed == b.seed;	// js/areas.js's specs
	// The lantern (Ken, 6 Dec 2026: "make a dedicated item slot in the Pack, and put a range 8 lantern
	// in it"): its light, [r,g,b] 0..15, warm, its brightest 8 so it reaches 8 blocks (js/voxelLight.js:
	// a level less each block); carried at this share of one's eye height, one's chest (as ThrowChest).
	let LanternLight = [ 8, 6, 3 ];
	let LanternAt = 0.75;

	// What a held thing does to what it's used on (Use mode). reach: blocks from one's own, any way.
	// act: the command that does it (js/commands.js, Acts: its verb, what play.verbLog records), and Play's method of
	// that name, given the block hit (salt's, given the ray); on, if given, the blocks it works on
	// (else act says why not itself), what it does saying so; meets, the tap's ray stops on a block
	// on takes though one walks or swims through it (a vent's crack, oil: castRay's meets); or, a
	// function, the blocks it says (the wrench: a gas lamp hung in the air, js/oilLights.js, Wrenched).
	// entity: true, a use aimed at entities (salt), tried before all else (js/commands.js, UseKinds).
	// The bare hand (Ken, 3 Dec 2026: "if I tap the hand box when it is empty, it still should turn
	// green, meaning that I'm going to use my hand to do something. make Hand an item in inventory,
	// that doesn't show or require a slot"): what Use mode uses when nothing is held (js/commands.js, UseKinds). It
	// is never drawn, carried in a slot, saved or thrown; Uses says what it does (Uses.hand), and it punches (js/combat.js, Weapons.hand).
	let Hand = { name: 'hand', count: 1, slot: null };
	// A light held in Use mode (Ken: "touching one with your lit Use mode lantern lights it"; 14 Dec 2026: "lit light sources
	// in my hand when tapped go into use mode as usual and touching World light sources will light them"): lit, it lights
	// what can be lit, a lamp or a vent, oil only with air over it; out, held to a fire or a lit lamp, it catches (kindle).
	let Kindle = { reach: 3, what: 'light a lamp, a vent or oil, or catch light from a fire or a lamp', on: (block) => !!( block.lightsTo || block.dousesTo || block.relightsTo || block.snuffsTo ), act: 'kindle', meets: true };
	let Uses = {
		// The bare hand (Ken, 7 Dec 2026: "hitting one with your Used open hand douses it"): it puts out
		// what burns (js/fire.js). A punch at an entity or a breakable block comes first (js/combat.js,
		// Weapons.hand).
		// And a lamp (Ken, 8 Dec 2026: "all that lighting and dousing needs to have the hand and use mode. a
		// regular tap just isn't the right idea"): lit, put out; out, lit again (js/oilLights.js, Lamps; lampTap).
		// Since 14 Dec 2026 a long hold lights or puts out anything that burns (Ken: "it is more important to just be
		// consistent so it is long hold on anything to light or unlight it": Play.hold); the hand's Use mode no longer does.
		// Each light held (Lights) is Kindle, set with Lights.
		// A pickaxe (Ken: "instantly makes any dirt block vanish"): digs out any plain block, in every area
		// (Ken, 11 Dec 2026: "lets just make all plain blocks diggable"); stone gives a rock (Ken, 7 Dec 2026:
		// a rock appears "when i hit a wall with a pick axe"; js/dataBlocks.js, DigKinds).
		pickaxe: { reach: 2, what: 'dig out dirt, stone, brick, salt or ore', on: (block) => !!( block.digs && block.digs.tools.pickaxe ), act: 'dig' },
		// A shovel (Ken, 10 Dec 2026: "dirt diggable with shovel. shovel doesnt work on rock"; "salt can
		// definitely be mined, and shovel works"): dirt, sand, gravel and salt (js/dataBlocks.js, digs).
		shovel: { reach: 2, what: 'dig dirt, sand, gravel or salt', on: (block) => !!( block.digs && block.digs.tools.shovel ), act: 'dig' },
		'bone meal': { reach: 2, act: 'grow' },	// Vegetates; the pickaxe's reach
		// An empty flask (Ken, 7 Dec 2026: "an item Empty Vial"; 8 Dec: "merge flasks and vials into glass
		// flask only"): on naphtha, pitch or water (js/dataBlocks.js, fills), the block is taken up, and
		// the flask is a flask of it.
		'empty flask': { reach: 2, what: 'take up naphtha, pitch or water', on: (block) => !!block.fills, act: 'fill', meets: true },
		// The wrench (Ken, 7 Dec 2026: "using it on any trap disassembles it"; "The wrench can jam, or
		// unjam, a portcullis"): a trap's part, or a portcullis.
		wrench: { reach: 3, what: 'take a trap apart, jam or free a portcullis, take an open door off its hinges, or a chest\'s lid off, or a gas lamp off its pipe, or shut the pipe', act: 'wrench', meets: (block) => !!block.wrenchTo },
		// The hammer (Ken, 8 Dec 2026: "if holding a hammer, not a warhammer, in use mode, and I tap a floor
		// location, a grid of buildables shows up on screen"): on a floor's top, what can be built there (buildMenu).
		hammer: { reach: 3, what: 'build on the floor', act: 'buildMenu' },
		// Salt (Ken, 8 Dec 2026: "when holding salt in use mode, and you tap a slug or an ooze, the salt does
		// three points of damage"): on an entity, not a block (entity): one salt on the one tapped, which
		// it burns if salt does (js/entities.js, Conditions, salted).
		// Since 8 Dec 2026 (Ken: "salt held in your hand and then thrown an enemy ... the salt goes in their eyes";
		// "let the player draw symbols with salt just as well as with bone meal"): at any other entity within a
		// throw (Hurled, salt), it's thrown; at none, a dot of salt, as bone meal's (js/floorPaint.js, Pens).
		salt: { reach: 3, what: 'salt a slug or an ooze, throw it at another, or draw with it', act: 'salt', entity: true },
	};
	// Each block that affords something affords only Affordances (js/dataBlocks.js, affords; a piece's, js/dataPieces.js).
	for( let name in BlockType ) {
		let bt = BlockType[name];
		if( bt && bt.affords ) for( let f of bt.affords ) if( !Activity.Affordances.includes( f ) ) throw new Error( 'Block '+name+' affords '+f+', none of Activity.Affordances (js/activities.js)' );
	}
	// What bone meal grows (Ken, 2 Dec 2026: "while held in Use mode, touching a block beside an
	// existing mossy or green slimey or vegetative, spreads that block type. notably glowing moss.
	// but only converting the non vegetative to the vegetative of the identical block"): each plain
	// block (js/dataBlocks.js) to its living twin, the same base texture with moss, slime or algae
	// on it (tools/makeTextures.py). Bone meal on a plain block with its twin beside it, face to
	// face or across an edge (GrowsFrom), makes it the twin (Play.grow). grows: what's on it, for
	// the notices.
	let Vegetates = {
		CLIMBING_STONE:	{ into: 'CLIMBING_MOSS', grows: 'glowing moss' },
		ROUGH_STONE:	{ into: 'MOSSY_ROCK', grows: 'moss' },
		STONE_BRICKS:	{ into: 'MOSSY_STONE_BRICKS', grows: 'moss' },
		GRIMY_BRICKS:	{ into: 'SLIMY_BRICKS', grows: 'slime' },
		CISTERN_STONE:	{ into: 'ALGAE_STONE', grows: 'algae' },
	};
	let Vegetated = {};		// the living twins, by block id
	for( let id in Vegetates ) {
		let v = Vegetates[id];
		if( !BlockType[id] || !BlockType[v.into] ) throw new Error( 'Play: Vegetates (js/play.js) pairs '+id+' with '+v.into+', but '+( BlockType[id] ? v.into : id )+' is no block type (js/dataBlocks.js)' );
		v.block = BlockType[v.into];
		Vegetated[v.into] = true;
	}
	// Where a twin may touch a plain block for bone meal to grow it (Ken, 2 Dec 2026, b1): its 6
	// face neighbours and its 12 edge neighbours, not its 8 corner ones.
	let GrowsFrom = [];
	for( let dz=-1 ; dz<=1 ; ++dz ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dx=-1 ; dx<=1 ; ++dx ) {
		let n = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
		if( n == 1 || n == 2 ) GrowsFrom.push( [dx,dy,dz] );
	}

	// ---------- sprites: 12x12 pixel art, one letter a pixel, '.' clear ----------
	let Palette = {
		k: '#1c1c1c',	// outline
		I: '#e0e0e0', i: '#9a9a9a',		// iron
		w: '#8a5a2b', W: '#b07d45',		// wood
		R: '#c0392b', j: '#7e1710',		// a lever's red knob; blood (R its glint)
		F: '#ffe25a', f: '#ff8a1c',		// flame
		r: '#b89466', q: '#8c6c44',		// rope
		l: '#7a4a26', L: '#a8743f',		// leather
		g: '#f2c230', G: '#fff2a0', y: '#b8860b',	// gold
		m: '#b5652b', M: '#e0a060', B: '#f0ead8',	// meat and its bone
		u: '#3a7bd5', U: '#a8d0ff',		// water
		n: '#7a6a5e', N: '#a89888',		// a rat's fur
		v: '#6f7a3a', V: '#9aa35a',		// rotting flesh
		x: '#d8b868', X: '#f4e2a8',		// beeswax
		h: '#b8680a', H: '#f2a92a',		// honey
		d: '#55555c', D: '#7a7a82', e: '#3a3a40',	// rock: its faces, lit, and in shade
		c: '#bcd8e0', C: '#bcd8e0', O: '#e8f4f8',	// glass, a flask's (C where what fills it goes; O its glint)
		a: '#d0902a', A: '#f2c060',		// naphtha, amber
		p: '#2b231c',					// pitch, near black
		S: '#fbfcff', s: '#c4ccd8', Z: '#98a3b6',		// salt: a crystal's top, its sides, their shade (cool, not bone's warm)
		b: '#7a2a24', P: '#e8dcc0',		// a book's leather, its pages
		j: '#2f6b3a', J: '#5fa86c',		// a gas lantern's green glass
	};
	let Sprites = {
		// A thing of community's whose look the maker hasn't made yet (Ken, 18 Dec 2026, HANDOFF-environs.md, Wanted 2:
		// "the unknown item sprite is acceptable"): a cloth bundle, tied, a question mark on it. Its name is its own.
		// The memorials (Memorials): a little stone, rounded at its top; a headstone on its foot.
		smallMemorial: [
			'............',
			'............',
			'............',
			'............',
			'....kkkk....',
			'...kDDDDk...',
			'...kDdddk...',
			'...kDdDdk...',
			'...kDdddk...',
			'...kDdddk...',
			'..kkkkkkkk..',
			'............' ],
		memorial: [
			'....kkkk....',
			'...kDDDDk...',
			'..kDDddDDk..',
			'..kDdddddk..',
			'..kDdkkddk..',
			'..kDddkddk..',
			'..kDdkkddk..',
			'..kDdddddk..',
			'..kDdddddk..',
			'.kkkkkkkkkk.',
			'.keeeeeeeek.',
			'.kkkkkkkkkk.' ],
		unknownItem: [
			'............',
			'.....kk.....',
			'....krrk....',
			'...kkqqkk...',
			'..kLLLLLLk..',
			'.kLLlggllLk.',
			'.kLLLlLglLk.',
			'.kLLLLgLLLk.',
			'.kLLLLLLLLk.',
			'.kLLLLgLLLk.',
			'..kLLLLLLk..',
			'...kkkkkk...' ],
		pack: [
			'....kkkk....',
			'...k....k...',
			'..kkkkkkkk..',
			'.kLLLLLLLLk.',
			'.kLllllllLk.',
			'.kkkkkkkkkk.',
			'.kllllllllk.',
			'.kllLLLLllk.',
			'.kllLkkLllk.',
			'.kllLLLLllk.',
			'.kllllllllk.',
			'..kkkkkkkk..' ],
		gold: [
			'............',
			'...kkkkkk...',
			'..kGGGGGGk..',
			'.kGGggggyyk.',
			'.kGggggggyk.',
			'.kGggyyggyk.',
			'.kGggyyggyk.',
			'.kGggggggyk.',
			'.kyggggggyk.',
			'..kyyyyyyk..',
			'...kkkkkk...',
			'............' ],
		food: [
			'............',
			'......kkkk..',
			'.....kmmmmk.',
			'....kmMMmmmk',
			'....kmMmmmmk',
			'....kmmmmmmk',
			'...kkmmmmmk.',
			'..kBkkmmmk..',
			'.kBBk.kkk...',
			'kBBk........',
			'kBk.........',
			'.k..........' ],
		deadFlesh: [
			'............',
			'......kkkk..',
			'.....kvvvvk.',
			'....kvVVvmvk',
			'....kvVvvvvk',
			'....kmvvVvvk',
			'...kkvvvvvk.',
			'..kBkkvmvk..',
			'.kBBk.kkk...',
			'kBBk........',
			'kBk.........',
			'.k..........' ],
		ratBite: [
			'............',
			'.kk......kk.',
			'kNNk....kNNk',
			'kNnnkkkknnNk',
			'.knnnnnnnnk.',
			'.knRnnnnRnk.',
			'..knnnnnnk..',
			'...knnnnk...',
			'....kNNk....',
			'.....kk.....',
			'....R..R....',
			'.....R..R...' ],
		wet: [
			'......k.....',
			'.....kUk....',
			'.....kUk....',
			'....kUuuk...',
			'...kUuuuuk..',
			'..kUuuuuuuk.',
			'..kUuuuuuuk.',
			'..kUuuuuuuk.',
			'..kuuuuuuuk.',
			'...kuuuuuk..',
			'....kkkkk...',
			'............' ],
		burning: [
			'.....k......',
			'....kfk.....',
			'....kffk....',
			'...kffffk...',
			'..kffFfffk..',
			'.kffFFfffk..',
			'.kffFFFfffk.',
			'.kfFFFFFffk.',
			'.kffFFFFffk.',
			'..kffFFffk..',
			'...kkkkkk...',
			'............' ],
		naphthaDrop: [
			'......k.....',
			'.....kAk....',
			'.....kAk....',
			'....kAaak...',
			'...kAaaaak..',
			'..kAaaaaaak.',
			'..kAaaaaaak.',
			'..kAaaaaaak.',
			'..kaaaaaaak.',
			'...kaaaaak..',
			'....kkkkk...',
			'............' ],
		pitchDrop: [
			'......k.....',
			'.....kdk....',
			'.....kdk....',
			'....kdppk...',
			'...kdppppk..',
			'..kdppppppk.',
			'..kdppppppk.',
			'..kdppppppk.',
			'..kpppppppk.',
			'...kpppppk..',
			'....kkkkk...',
			'............' ],
		bleeding: [
			'......k.....',
			'.....kRk....',
			'.....kRk....',
			'....kRjjk...',
			'...kRjjjjk..',
			'..kRjjjjjjk.',
			'..kRjjjjjjk.',
			'..kRjjjjjjk.',
			'..kjjjjjjjk.',
			'...kjjjjjk..',
			'....kkkkk...',
			'............' ],
		key: [
			'............',
			'............',
			'............',
			'.kkkk.......',
			'kiIIik......',
			'kI..Ikkkkkkk',
			'kI..IIIIIIIk',
			'kiIIikkkikik',
			'.kkkk...kkkk',
			'............',
			'............',
			'............' ],
		pickaxe: [
			'..kkkkkkk...',
			'.kIIIIIIIk..',
			'kIikkkkkiIk.',
			'kik.kwk.kik.',
			'kk..kwk..kk.',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kkk.....',
			'............' ],
		club: [
			'.......kkk..',
			'......kWWWk.',
			'.....kWwkWWk',
			'.....kWWWwWk',
			'....kwkWWWk.',
			'...kwWk.kk..',
			'...kwk......',
			'..kwWk......',
			'.kLLk.......',
			'kLlLk.......',
			'kLLk........',
			'.kk.........' ],
		warHammer: [
			'....kkkkk...',
			'...kIIIIIk..',
			'.kkkiIIIik..',
			'kIIk.kwkk...',
			'kiik.kwk....',
			'.kk..kwk....',
			'.....kwk....',
			'.....kwk....',
			'.....kLk....',
			'.....kLk....',
			'.....kIk....',
			'.....kkk....' ],
		hammer: [
			'............',
			'.kkkkkkkkk..',
			'.kIIIIIIIk..',
			'.kiiiiiiik..',
			'.kkkkwkkkk..',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kwk.....',
			'....kkk.....',
			'............' ],
		crowbar: [
			'............',
			'....kkkk....',
			'...kIIIIk...',
			'..kIkkkIk...',
			'..kIk..kk...',
			'..kIk.......',
			'..kIk.......',
			'..kIk.......',
			'..kIk.......',
			'..kIk.......',
			'..kIIk......',
			'...kkk......' ],
		lever: [
			'........kk..',
			'.......kRRk.',
			'......kwwk..',
			'.....kwwk...',
			'....kwwk....',
			'...kwwk.....',
			'...kwk......',
			'..kkkkkkkk..',
			'.kIIIIIIIIk.',
			'.kiiiiiiiik.',
			'.kkkkkkkkkk.',
			'............' ],
		wheel: [
			'....kkkk....',
			'..kkwwwwkk..',
			'.kwwkkkkwwk.',
			'.kwk.ii.kwk.',
			'kwk..ii..kwk',
			'kwkiiIIiikwk',
			'kwkiiIIiikwk',
			'kwk..ii..kwk',
			'.kwk.ii.kwk.',
			'.kwwkkkkwwk.',
			'..kkwwwwkk..',
			'....kkkk....' ],
		torch: [
			'............',
			'.....kk.....',
			'....kFFk....',
			'....kFfk....',
			'....kffk....',
			'....kwwk....',
			'....kwwk....',
			'....kwwk....',
			'....kwwk....',
			'....kwwk....',
			'....kwwk....',
			'....kkkk....' ],
		rope: [
			'............',
			'...kkkkkk...',
			'..krrqqrrk..',
			'.krqkkkkqrk.',
			'.krk....krk.',
			'.kqk....kqk.',
			'.krk....krk.',
			'.krqkkkkqrk.',
			'..krrqqrrk..',
			'...kkkkkkrk.',
			'........krk.',
			'.........kk.' ],
		// The chests' treasures (Treasures): golden beasts, and a backpack; and the sack one carries.
		goldenFish: [
			'............',
			'............',
			'...kkkkk....',
			'..kGGGGGk..k',
			'.kGkGggggkkk',
			'kGGGgggggyGk',
			'kGgggggggyyk',
			'.kgggggyykkk',
			'..kyyyyyk..k',
			'...kkkkk....',
			'............',
			'............' ],
		goldenSpider: [
			'............',
			'k...k..k...k',
			'.k..k..k..k.',
			'..k.kkkk.k..',
			'...kGGGGk...',
			'kkkkGggGkkkk',
			'...kgggyk...',
			'..kkgggykk..',
			'.k.kgyyyk.k.',
			'k...kkkk...k',
			'............',
			'............' ],
		goldenFrog: [
			'............',
			'..kk....kk..',
			'.kGGk..kGGk.',
			'.kGkGkkGkGk.',
			'.kGGGGGGGGk.',
			'kGggggggggGk',
			'kgggkkkkgggk',
			'.kgggggggyk.',
			'kkgyggggygkk',
			'kGgk.kk.kgGk',
			'kkk......kkk',
			'............' ],
		goldenCheetah: [
			'............',
			'............',
			'.........kk.',
			'k.......kGGk',
			'.k.kkkkkGgkk',
			'..kGgyggggGk',
			'..kgggygyggk',
			'..kygggggyk.',
			'..kk.kk.kk..',
			'.k...k..k...',
			'k...k....k..',
			'............' ],
		goldenDolphin: [
			'......k.....',
			'.....kGk....',
			'...kkGGkkk..',
			'..kGGggggGkk',
			'.kGggggggkGk',
			'kGggggggggkk',
			'kggggyyyyk..',
			'.kyykkkkk...',
			'kGyk........',
			'kkk.........',
			'............',
			'............' ],
		goldenMouse: [
			'............',
			'.....kk.....',
			'....kGGk....',
			'...kGggkkk..',
			'..kGgggggGk.',
			'.kGkggggggGk',
			'kGgggggggggk',
			'.kyggggggyyk',
			'..kyyyyyyk.k',
			'...kk..kk.k.',
			'..........k.',
			'............' ],
		goldenOwl: [
			'............',
			'..kk....kk..',
			'..kGk..kGk..',
			'..kGGkkGGk..',
			'.kGkkGGkkGk.',
			'.kGkykykyGk.',
			'.kGGkkGkkGk.',
			'.kgGGGyGGgk.',
			'..kgggggggk.',
			'..kgykgykgk.',
			'...kkkkkkk..',
			'..kk.k.k.kk.' ],
		backpack: [
			'....kkkk....',
			'...kLLLLk...',
			'..kLkkkkLk..',
			'.kkkkkkkkkk.',
			'.kLLLLLLLLk.',
			'.kLkkkkkkLk.',
			'.kLkLLLLkLk.',
			'.kLkLiiLkLk.',
			'.kLkLLLLkLk.',
			'.kLkkkkkkLk.',
			'.kLLLLLLLLk.',
			'..kkkkkkkk..' ],
		sack: [
			'............',
			'....kkkk....',
			'.....kk.....',
			'....kqqk....',
			'...krrrrk...',
			'..krrqrrrk..',
			'.krrrrrqrrk.',
			'.krqrrrrrrk.',
			'.krrrrrqrrk.',
			'.krrqrrrrrk.',
			'..krrrrrrk..',
			'...kkkkkk...' ],
		// An urn's bone meal (Containers): a small pale heap.
		// A cake of beeswax (takeComb), its top paler.
		wax: [
			'............',
			'............',
			'............',
			'............',
			'..kkkkkkkk..',
			'.kXXXXXXXXk.',
			'.kXXXXXXXXk.',
			'.kxxxxxxxxk.',
			'.kxxXxxxxxk.',
			'.kxxxxxxXxk.',
			'.kxxxxxxxxk.',
			'..kkkkkkkk..' ],
		// A jar of honey (takeComb), its lid tied with cord.
		honey: [
			'............',
			'....kkkk....',
			'...kqrrqk...',
			'....kkkk....',
			'...kHHHHk...',
			'..khHHHHhk..',
			'.khHHHhHHhk.',
			'.khHHhHHHhk.',
			'.khhHHHHhhk.',
			'.khhhhhhhhk.',
			'..khhhhhhk..',
			'...kkkkkk...' ],
		boneMeal: [
			'............',
			'............',
			'............',
			'............',
			'.....kk.....',
			'....kBBk....',
			'...kBBIBk...',
			'..kBIBBBBk..',
			'.kBBBBiBBBk.',
			'kBiBBBBBIBBk',
			'kiBBiiBBBiik',
			'.kkkkkkkkkk.' ],
		air: [
			'............',
			'.......kk...',
			'......kUUk..',
			'......kUuk..',
			'.......kk...',
			'..kkk.......',
			'.kUUuk......',
			'kUUuuuk.kk..',
			'kUuuuuk.kUk.',
			'kuuuuuk.kk..',
			'.kuuuk......',
			'..kkk.......' ],
	};
	// Sprites that are another's with some colours changed.
	Sprites.drainLever = { from: 'lever', swap: { w: 'i', R: 'i' } };
	// A magic sun (js/sun.js), carried: its orb under the hoist's rope ring; the little one duller,
	// the great one paler, hotter.
	Sprites.sun = [
		'....kqqk....',
		'....q..q....',
		'...kkqqkk...',
		'..kGGGGFFk..',
		'.kGGGGGFFfk.',
		'.kGGGGGFFfk.',
		'.kGGGGFFFfk.',
		'.kFGGFFFFfk.',
		'.kFFFFFFffk.',
		'..kfFFFffk..',
		'...kkkkkk...',
		'............' ];
	Sprites.littleSun = { from: 'sun', swap: { G: 'F', F: 'f' } };
	// The lantern (its slot in the pack, Play.lanternElement): an iron frame and ring, its glass and
	// flame; unlit, the glass dark.
	Sprites.lantern = [
		'.....kk.....',
		'....k..k....',
		'...kkkkkk...',
		'..kIIIIIIk..',
		'..kiUFFUik..',
		'..kiFffFik..',
		'..kiFffFik..',
		'..kiUFFUik..',
		'..kIIIIIIk..',
		'...kiiiik...',
		'...kkkkkk...',
		'............' ];
	Sprites.lanternUnlit = { from: 'lantern', swap: { F: 'k', f: 'i', U: 'i' } };
	Sprites.gasLantern = { from: 'lantern', swap: { F: 'j', f: 'J', U: 'J' } };	// its green glass, dark
	// The lights taken down (js/oilLights.js, Takeable; Ken, 14 Dec 2026: "pick up any wall oil lamp and use it in the
	// lantern fashion, and any candle"): a font's brass cup, its oil and its flame; a candle; each out, its flame gone.
	Sprites.oilLamp = [
		'............',
		'............',
		'.....FF.....',
		'....FffF....',
		'....FffF....',
		'.....ff.....',
		'..kkkkkkkk..',
		'..kAAAAAAk..',
		'...kggggk...',
		'....kyyk....',
		'...kkkkkk...',
		'............' ];
	Sprites.oilLampUnlit = { from: 'oilLamp', swap: { F: '.', f: '.' } };
	Sprites.largeOilLamp = [
		'.....FF.....',
		'....FffF....',
		'...FfffF....',
		'...FfffF....',
		'....Fff.....',
		'kkkkkkkkkkkk',
		'kAAAAAAAAAAk',
		'.kggggggggk.',
		'..kggggggk..',
		'...kyyyyk...',
		'..kkkkkkkk..',
		'............' ];
	Sprites.largeOilLampUnlit = { from: 'largeOilLamp', swap: { F: '.', f: '.' } };
	Sprites.candle = [
		'.....F......',
		'....FfF.....',
		'....FfF.....',
		'.....k......',
		'....kkk.....',
		'....kXk.....',
		'....kXk.....',
		'....kXk.....',
		'....kxk.....',
		'....kxk.....',
		'..kkkkkkk...',
		'..kxxxxxk...' ];
	Sprites.candleUnlit = { from: 'candle', swap: { F: '.', f: '.' } };
	// A rock (Ken, 7 Dec 2026: "I suggest a rock be dark gray but two roughly cube shapes overlapped"):
	// a big block behind, a smaller one before it, lower left, each its top lit and its side in shade.
	Sprites.rock = [
		'............',
		'.....kkkkk..',
		'....kDDDDDk.',
		'...kDDDDDkek',
		'...kkkkkkeek',
		'.kkkkdddkeek',
		'kDDDDkddkek.',
		'kDDDkekdkk..',
		'kkkkkeek....',
		'kdddkeek....',
		'kdddkek.....',
		'kkkkkk......' ];
	Sprites.greatSun = { from: 'sun', swap: { F: 'G' } };
	// Each rock its own (Ken, 7 Dec 2026: "a deterministic number possibly related to its unique
	// identity that would position and offset the two cubes, making each Rock unique"; 8 Dec: "the two
	// rock parts are meant to overlap, not be pairs, as in two cubes with their centers offset in x, y or
	// z by plus or minus 30% on a bell curve"): RockLooks rocks drawn, rock0.., each two cubes of a size,
	// the second's middle off the first's along x (across), y (into the picture) and z (up), each by
	// RockOffset of a cube's side at most, on a bell (two of the hash's draws added), drawn as the
	// sprites are, a cube's front face square, its top and side going back up and to the right
	// (RockCube). The cube further back is drawn first, so the nearer covers it where they overlap; the
	// pair is set on the sprite's floor, across its middle. A look whose second cube shows less than
	// RockShows pixels off the first is drawn from the hash's next draws, so every rock shows two.
	// A rock's look is its id's (Varies, spriteNow).
	let RockLooks = 24, RockOffset = 0.3, RockCube = { side: 7, deep: 3 }, RockShows = 2;
	// A cube: its front face's top left fx,fy, w by h, dep deep, drawn over rows; edged (its edges dark)
	// or only its faces (the cube further back: the outline round the pair comes after, rockEdge).
	let cubeOnto = (rows,fx,fy,w,h,dep,edged=true) => {
		let put = (x,y,c,edge) => { if( y >= 0 && y < rows.length && x >= 0 && x < rows[y].length ) rows[y][x] = edge && edged ? 'k' : c; };
		edged = edged && 'front';	// the nearer: only its front face edged, so the further shows round it
		for( let j=1 ; j<=dep ; ++j ) for( let x=fx+j ; x<fx+w+j ; ++x ) put( x, fy-j, 'D', false );	// its top, lit
		for( let j=1 ; j<=dep ; ++j ) for( let y=fy-j ; y<fy+h-j ; ++y ) put( fx+w-1+j, y, 'e', false );	// its side, in shade
		for( let y=fy ; y<fy+h ; ++y ) for( let x=fx ; x<fx+w ; ++x ) put( x, y, 'd', x == fx || x == fx+w-1 || y == fy || y == fy+h-1 );	// its front
	};
	// The outline round what's drawn in rows: each drawn pixel beside an empty one, dark.
	let rockEdge = (rows) => {
		let empty = (x,y) => !rows[y] || rows[y][x] === undefined || rows[y][x] == '.';
		let edge = [];
		rows.forEach( (r,y) => r.forEach( (c,x) => { if( c != '.' && ( empty(x-1,y) || empty(x+1,y) || empty(x,y-1) || empty(x,y+1) ) ) edge.push( [x,y] ); } ) );
		for( let [x,y] of edge ) rows[y][x] = 'k';
	};
	for( let n=0 ; n<RockLooks ; ++n ) {
		let k = 0, draw = () => ( Math.imul( Math.imul( n+1, 2654435761 ) ^ Math.imul( ++k, 2246822519 ), 3266489917 ) >>> 0 ) / 4294967296;	// the hash's draws, 0..1
		let bell = () => draw() + draw() - 1;	// -1..1, most near 0
		let s = RockCube.side, dep = RockCube.deep, off;
		let shows = (o) => Math.abs( o[0] + Math.round( o[1]*dep/s ) ) + Math.abs( o[2] + Math.round( o[1]*dep/s ) ) >= RockShows;	// on the sprite, the second cube RockShows pixels off the first
		do off = [ 0, 1, 2 ].map( () => Math.round( bell()*RockOffset*s ) ); while( !shows( off ) );
		// In a roomy canvas, its floor at row 16: a cube at x (across), y (back: up and right by the
		// depth's slant, dep pixels a side's s), z (up).
		let big = Array.from( { length: 24 }, () => new Array(24).fill('.') );
		let cubes = [ [ 6, 0, 0 ], [ 6+off[0], off[1], off[2] ] ].sort( (a,b) => b[1]-a[1] || a[2]-b[2] );	// the one further back first
		let lowest = Math.min( 0, off[2] );
		cubes.forEach( ([x,y,z],i) => {
			let slant = Math.round( y*dep/s );
			cubeOnto( big, x + slant, 16 - s - (z-lowest) - slant, s, s, dep, i == 1 );
		} );
		rockEdge( big );
		// Its box, set into the sprite: its bottom on the sprite's last row, across its middle.
		let x0 = 24, x1 = -1, y1 = -1;
		big.forEach( (r,y) => r.forEach( (c,x) => { if( c != '.' ) { x0 = Math.min( x0, x ); x1 = Math.max( x1, x ); y1 = Math.max( y1, y ); } } ) );
		if( x1 - x0 + 1 > 12 ) throw new Error( 'Play: rock'+n+' is '+(x1-x0+1)+' pixels wide, past a sprite\'s 12 (RockCube, RockOffset)' );
		let sx = x0 - Math.floor( ( 12 - (x1-x0+1) )/2 ), sy = y1 - 11;
		let rows = Array.from( { length: 12 }, (_,y) => Array.from( { length: 12 }, (_,x) => ( big[y+sy] && big[y+sy][x+sx] ) || '.' ) );
		Sprites['rock'+n] = rows.map( r => r.join('') );
	}
	// Things whose look is their own, by their id (Play.thing): so many looks, name0.. (spriteNow).
	let Varies = { rock: RockLooks };
	// The shovel (dig): a spade's iron blade on a wooden haft, a grip across its top.
	Sprites.shovel = [
		'...kkkkk....',
		'...kWWWk....',
		'...kkwkk....',
		'....kwk.....',
		'....kwk.....',
		'....kwk.....',
		'....kwk.....',
		'..kkkwkkk...',
		'..kIIIIIk...',
		'..kIiiiIk...',
		'...kIiIk....',
		'....kkk.....' ];
	// Rock salt and gold ore (dig): a rock's lump in salt's crystal colours, and with gold in its lit faces.
	Sprites.rockSalt = { from: 'rock2', swap: { d: 's', D: 'S', e: 'Z' } };
	Sprites.goldOre = { from: 'rock1', swap: { D: 'g' } };
	// The wrench (Ken, 7 Dec 2026: "the key tool for gnomish activities"): a spanner, its jaw open.
	Sprites.wrench = [
		'..kk....kk..',
		'.kIk....kIk.',
		'.kIk....kIk.',
		'.kIIkkkkIIk.',
		'..kIIIIIIk..',
		'...kkIIkk...',
		'....kIik....',
		'....kIik....',
		'....kIik....',
		'....kIik....',
		'....kIik....',
		'.....kk.....' ];
	// A spear, a wall spear trap's (Ken: "five throwable spears, like rocks but they just look different").
	Sprites.spear = [
		'.........kkk',
		'........kIIk',
		'.......kIIk.',
		'......kwkk..',
		'.....kwk....',
		'....kwk.....',
		'...kwk......',
		'..kwk.......',
		'.kwk........',
		'kwk.........',
		'kk..........',
		'............' ];
	// A door off its hinges (Bulky): oak planks, an iron ring, its hinges' straps.
	Sprites.door = [
		'...kkkkkk...',
		'...kWwWwk...',
		'..ikWwWwk...',
		'...kWwWwk...',
		'...kWwWwk...',
		'...kWwWwk...',
		'...kWwWikk..',
		'...kWwWkik..',
		'...kWwWwk...',
		'..ikWwWwk...',
		'...kWwWwk...',
		'...kkkkkk...' ];
	// A chest's lid (Bulky): its planks, two iron bands, the lock's hasp.
	Sprites.chestLid = [
		'............',
		'............',
		'..kkkkkkkk..',
		'.kWiWWWWiWk.',
		'.kwiwwwwiwk.',
		'.kWiWWWWiWk.',
		'.kwiwggwiwk.',
		'.kkikggkikk.',
		'..kkkkkkkk..',
		'............',
		'............',
		'............' ];
	// The glass flask (Ken, 8 Dec 2026: "merge flasks and vials into glass flask only, which shows clear
	// sans liquid, and appropriately colored to its contained liquid"): corked, a neck and a round
	// belly; empty, clear glass with a glint; filled, its belly what's in it (Fills: js/dataBlocks.js).
	Sprites.emptyFlask = [
		'....kkkk....',
		'....kqqk....',
		'....kkkk....',
		'....kcck....',
		'....kcck....',
		'...kkcckk...',
		'..kcCCCCck..',
		'.kcOCCCCCck.',
		'.kcCCCCCCck.',
		'.kcCCCCCCck.',
		'..kcCCCCck..',
		'...kkkkkk...' ];
	Sprites.flaskNaphtha = { from: 'emptyFlask', swap: { C: 'a', O: 'A' } };
	Sprites.flaskPitch = { from: 'emptyFlask', swap: { C: 'p', O: 'e' } };
	Sprites.flaskWater = { from: 'emptyFlask', swap: { C: 'u', O: 'U' } };
	// A book (a bookcase's: js/dataBlocks.js, shelf): leather boards, gold tooling, its pages' edge.
	Sprites.book = [
		'............',
		'............',
		'.kkkkkkkkkk.',
		'.kbbbbbbbbk.',
		'.kbggggggbk.',
		'.kbbbbbbbbk.',
		'.kbbbggbbbk.',
		'.kbbbbbbbbk.',
		'.kbbbbbbbbk.',
		'.kPPPPPPPPk.',
		'.kkkkkkkkkk.',
		'............' ];
	// Salt: its crystals, square cubes, three in a row and one on them, bright on top, cool grey down
	// their sides, a glint; so it doesn't read as bone meal's soft warm heap (Ken, 8 Dec 2026: "bone meal
	// and salt are going to be somewhat similar looking"). A table's (js/dress.js, furnish), and gold's
	// stand-in half the time (SaltForGold).
	Sprites.salt = [
		'............',
		'............',
		'....kkkkk...',
		'....kOSSk...',
		'....ksSZk...',
		'.kkkkkkkkkk.',
		'.kOSkSSOkSk.',
		'.kSSkSSSkSk.',
		'.ksZksssZkk.',
		'.ksZksZsZsk.',
		'.kkkkkkkkkk.',
		'............' ];
	// A stalk plank (a piece of stalk furniture broken: breakFurniture).
	Sprites.stalkPlank = [
		'.........kkk',
		'........kWWk',
		'.......kWwk.',
		'......kWwk..',
		'.....kWwk...',
		'....kWwk....',
		'...kWwk.....',
		'..kWwk......',
		'.kWwk.......',
		'kWwk........',
		'kwk.........',
		'kk..........' ];

	// Each thing one can pick up, by its name (the keys: js/story.js, StoryPlans' locks; gold and
	// food), and its sprite.
	let Things = {
		'gold': 'gold', 'food': 'food', 'key': 'key',
		'iron key': 'key', 'lever': 'lever', 'drain lever': 'drainLever', 'pickaxe': 'pickaxe', 'shovel': 'shovel',
		'rock salt': 'rockSalt', 'gold ore': 'goldOre',	// dug in a mine (dig; js/dataBlocks.js, DigKinds)
		'hammer': 'hammer', 'crowbar': 'crowbar', 'gate wheel': 'wheel',
		'torch': 'torch', 'rope': 'rope', 'dead flesh': 'deadFlesh',
		'golden fish': 'goldenFish', 'golden spider': 'goldenSpider', 'golden frog': 'goldenFrog',
		'golden cheetah': 'goldenCheetah', 'golden dolphin': 'goldenDolphin', 'golden mouse': 'goldenMouse', 'golden owl': 'goldenOwl', 'backpack': 'backpack', 'sack': 'sack',
		'bone meal': 'boneMeal',
		'wax': 'wax', 'honey': 'honey',	// a wild hive's, a comb's each (takeComb)
		'little sun': 'littleSun', 'town sun': 'sun', 'great sun': 'greatSun',	// the magic suns (js/sun.js, SunModels; takeSun, hang)
		'club': 'club', 'war hammer': 'warHammer',	// the weapons (js/combat.js, Weapons): from chests and a rack (rackTake)
		'rock': 'rock',			// thrown (Hurled), a plug (js/traps.js, Plugs): from sacks, and dug out of stone by a pickaxe (dig)
		'lantern': 'lantern',	// the light one carries (Lights; LightSlot); its sprite out: Lights' unlit
		'oil lamp': 'oilLamp', 'large oil lamp': 'largeOilLamp', 'candle': 'candle',	// lights taken down (js/oilLights.js, Takeable); out: Lights' unlit
		'gas lantern': 'gasLantern',	// a green gas lantern taken off its pipe by the wrench (unpipe): no gas, no light
		'wrench': 'wrench',		// takes a trap apart, jams a portcullis (Uses.wrench): from chests, as the weapons
		'spear': 'spear',		// thrown (Hurled): a wall spear's, taken apart by the wrench (js/traps.js, yields)
		'small memorial': 'smallMemorial', 'memorial': 'memorial',	// what an important one who dies leaves (Memorials)
		'door': 'door', 'chest lid': 'chestLid',	// carried only in the hand, shields (Bulky): a wrench takes them off
		'empty flask': 'emptyFlask',	// fills from naphtha, pitch or water (Fills): from sacks (SackFlasks)
		'flask of naphtha': 'flaskNaphtha', 'flask of pitch': 'flaskPitch', 'flask of water': 'flaskWater',	// a fire gout's or a fireball shooter's, taken apart, a flask of naphtha
		'book': 'book',			// a bookcase's (js/dataBlocks.js, shelf: takeFromShelf, breakFurniture)
		'salt': 'salt',			// lying on a table (js/dress.js, furnish; liesOf)
		'stalk plank': 'stalkPlank',	// stalk furniture broken (breakFurniture)
	};
	// What gives light, carried (Ken, 7 Dec 2026: "the lantern slot is merely a regular inventory slot
	// that only light giving objects can occupy. Therefore it is holdable in hand. systematize it"):
	// each its light, [r,g,b] 0..15 (its brightest its reach in blocks: js/voxelLight.js), and its
	// sprite while out. A light is lit or out (a thing's lit); lit, in the hand or the pack's
	// LightSlot, it shines from one's chest (Play.shining). Only lights go in LightSlot (slotTakes).
	let Lights = {
		// lightsGas: lit, in the hand or the light slot, it sets off marsh gas it's in (Ken, 14 Dec 2026, d5 of 9 Dec undone:
		// "We need to make it so that the lantern does in fact set off a gas zone"; js/fire.js, flamesTouch).
		// flame: a fire's light, its flame this share of one's height up as it's carried (Play.flameAt: what gas meets), which
		// water over one's eyes puts out (Ken, 14 Dec 2026, d6; douseInWater); null, a light with no flame.
		// model: the lamp (js/oilLights.js, OilBlocks) it's drawn as, lying about (Ken, 14 Dec 2026: "I want a 3D model of the
		// lantern instead of the spinning variety"): lit, that block; out, the block it snuffs to (drawShapes). Thrown, a sprite.
		lantern: { light: LanternLight, unlit: 'lanternUnlit', glow: 'LANTERN_GLOW', lightsGas: true, flame: 0.6, model: 'OIL_LANTERN' },	// Ken, 6 Dec 2026: "a range 8 lantern"
		// The lights taken down (js/oilLights.js, Takeable; Ken, 14 Dec 2026: "pick up any wall oil lamp and use it in the lantern
		// fashion, and any candle"): each dimmer than on the wall, as a carried light is at most 8 (js/world.js, LanternBox), a
		// small cup's open flame a little dimmer than the lantern, a candle's dimmer still; its glow carries its flames (js/dataBlocks.js).
		'oil lamp': { light: [ 7, 6, 3 ], unlit: 'oilLampUnlit', glow: 'OIL_LAMP_GLOW', lightsGas: true, flame: 0.6, model: 'OIL_CUP_SMALL' },
		'large oil lamp': { light: [ 8, 7, 4 ], unlit: 'largeOilLampUnlit', glow: 'LARGE_OIL_LAMP_GLOW', lightsGas: true, flame: 0.6, model: 'OIL_CUP_LARGE' },
		candle: { light: [ 5, 4, 2 ], unlit: 'candleUnlit', glow: 'CANDLE_GLOW', lightsGas: true, flame: 0.6, model: 'CANDLE' },
	};
	// Lit, lying about, a light shines where it lies (Ken, 7 Dec 2026, d4: "a lantern not in hand or the
	// light slot can be lit, but in ordinary slots it is always both put out and can not be lit"): its
	// glow, an unseen block of its light in its cell (glowOn). In an ordinary slot it goes out (stow).
	for( let name in Lights ) {
		let f = Lights[name].flame;
		if( !Lights[name].light.every( v => Number.isInteger( v ) && v >= 0 && v <= 8 ) ) throw new Error( 'Play: the '+name+'\'s light (Lights) is '+Lights[name].light+': whole levels 0..8, all a carried light holds (js/world.js, LanternBox)' );
		if( f !== null && !( f > 0 && f < 1 ) ) throw new Error( 'Play: the '+name+'\'s flame (Lights) is '+f+': its share of one\'s height up, over 0 and under 1, or null for no flame' );
		let g = BlockType[ Lights[name].glow ];
		if( !g ) throw new Error( 'Play: the '+name+'\'s glow '+Lights[name].glow+' is no block (js/dataBlocks.js)' );
		if( String( g.light ) != String( Lights[name].light ) ) throw new Error( 'Play: the '+name+'\'s glow '+g.id+' gives light '+g.light+', not the '+name+'\'s '+Lights[name].light+' (js/dataBlocks.js, js/play.js Lights)' );
		let m = OilBlocks[ Lights[name].model ], lit = m && BlockType[ m.FRONT ], out = lit && BlockType[ lit.snuffsTo ];
		if( !lit || !out ) throw new Error( 'Play: the '+name+'\'s model '+Lights[name].model+' is no lamp of OilBlocks, lit and out (js/oilLights.js, Lamps)' );
		Lights[name].blocks = { lit: lit, out: out, low: Math.min( ...lit.parts.map( q => q.indent[0] ) ) };	// its lowest part's height in blocks (js/dataPieces.js, indent), so it lies on the floor
		Uses[name] = Kindle;	// held in Use mode, it lights what can be lit, or catches light (kindle)
	}
	// What one throws to hurt (Ken, 7 Dec 2026: a rock "when wielded, and tap at a distance of up to
	// 10, it is thrown like any item to the spot, same arc and everything, but it does 1 damage with all
	// the usual effects"): held in Use mode, a tap throws one (Play.hurl): damage to the entity or the
	// breakable block it meets, reach the farthest it goes, shove how far it knocks an entity.
	// shove: blocks it knocks an entity back, before its kind's share (Entities.knock): none (Ken, 7 Dec
	// 2026: "rocks that hit also do no knockback"; "spears that hit ... do no knockback"). onHead: the
	// condition a hit on the head gives (js/entities.js, onHead, Conditions; Ken: "an hit on the 'head'
	// ... stuns eligible entities for two seconds"). grounds: the condition a hit anywhere gives one that flies (Senses flies),
	// knocking it from the sky (Ken, 16 Dec 2026: "hitting a night hawk with a spear, or on the head with a rock, knocks it from
	// the sky. this is true for all flying enemies, as a way to reach them"): a spear's; a rock's on the head is its onHead. sticks: it stays stuck in what it hits, at the point
	// of impact, till that dies (stickIn; Ken: "spears that hit stick in their target"); in one whose
	// kind engulfs (Senses: the ooze), anything thrown sticks (Ken, 8 Dec 2026: "rocks thrown at oozes
	// stick in the ooze like a spear sticks in flesh"). passes: a Senses flag of the entities it flies
	// through as if they weren't there (Ken, 8 Dec 2026: "spears pass through skeletons as if they are not
	// there": bones). lodges: thrown into a solid block, it sticks there, at the angle it flew (Ken: "for
	// fun, spears stick at their thrown angle into all solid blocks"; Play.lodge). breaks: % of the time it
	// breaks apart where it strikes, its bits flying and lying as an entity's pieces do (Play.shatter;
	// Ken, 8 Dec 2026: "when a spear or rock hits a wall, 50% of the time it breaks apart then vanishes like
	// entity pieces do ... any head shot is a hard surface, and suffers the 50% break chance. otherwise
	// entity strikes are a 10% break chance"): hard, a wall's face or a head; soft, the rest of an entity.
	// bits: their colour. says: what it is, found (foundSays), or null. splash: a flask's, which breaks on
	// what it strikes (breaks 100): the condition it gives an entity it strikes (js/entities.js, Conditions: a
	// wetness, or salted), harming none; and on an open fire, thrown in Use mode or not, it bursts out in a gout (Ken, 8 Dec
	// 2026: "throwing a vial of either form of oil onto any lit thing ... needs to cause a gout of fire";
	// flameMet; js/fire.js, gout). null for none. gouts: on an open fire it bursts out in a gout (oil). washes:
	// the conditions water broken on an entity takes off it (Entities.wash: a flask of water's, its burning
	// and salt), or null. spills: its ink (js/floorPaint.js, Inks), the patch it leaves where it comes down
	// short of an entity, gone (salt: Ken, 8 Dec 2026, d5), or null. A splash, a washes or an onHead
	// with no damage (a flask, salt) harms none: hurtFlight says what it did instead.
	let Glass = [ 0.75, 0.88, 0.92 ];	// a flask's bits, as js/traps.js's GlassBits
	let NoHarm = { damage: 0, type: null, shove: 0, grounds: null, sticks: false, passes: null, lodges: false, breaks: { hard: 100, soft: 100 } };
	let oilFlask = (oil) => ( { ...NoHarm, reach: 10, onHead: null, bits: Glass, says: 'thrown, it breaks: on an entity it soaks it in oil, which catches from any flame; on any open fire it bursts out in a gout of flame', splash: oil, gouts: true, washes: null, spills: null } );
	let Hurled = {
		rock: { damage: 1, type: 'bash', reach: 10, shove: 0, onHead: 'stunned', grounds: null, sticks: false, passes: null, lodges: false, breaks: { hard: 50, soft: 10 }, bits: [ 0.42, 0.42, 0.46 ], says: null, splash: null, gouts: false, washes: null, spills: null },
		spear: { damage: 1, type: 'stab', reach: 10, shove: 0, onHead: null, grounds: 'stunned', sticks: true, passes: 'bones', lodges: true, breaks: { hard: 50, soft: 10 }, bits: [ 0.45, 0.31, 0.18 ], says: 'thrown, it sticks in what it strikes', splash: null, gouts: false, washes: null, spills: null },	// "like rocks but they just look different"
		'flask of naphtha': oilFlask( 'oiled' ), 'flask of pitch': oilFlask( 'pitched' ),	// "oil of either type"
		// Water (Ken, 8 Dec 2026: "if water were to wash upon them the salt would be removed"): an entity
		// alight put out, salt washed off a slug or an ooze; and wet with it (Ken, 20 Dec 2026), so spared one fire.
		'flask of water': { ...NoHarm, reach: 10, onHead: null, bits: Glass, says: 'thrown, it breaks: on an entity it puts out its fire, and washes off salt', splash: 'damp', gouts: false, washes: [ 'burning', 'salted' ], spills: null },
		// A handful of salt (Ken, 8 Dec 2026: "salt held in your hand and then thrown an enemy, if you hit them
		// in the head, the salt goes in their eyes and they are blinded"): on the head, blinded (Conditions);
		// on a slug or an ooze anywhere, it burns it (salted); short of an entity, a patch on the floor (spills),
		// which bars slugs and oozes. A handful doesn't go far.
		salt: { ...NoHarm, reach: 5, onHead: 'blinded', bits: [ 0.93, 0.95, 0.98 ], says: 'thrown, in the eyes it blinds; on a slug or an ooze it burns; on the floor it bars them', splash: 'salted', gouts: false, washes: null, spills: 'salt' },
	};
	for( let name in Hurled ) for( let f of [ 'damage', 'type', 'reach', 'shove', 'onHead', 'grounds', 'sticks', 'passes', 'lodges', 'breaks', 'bits', 'says', 'splash', 'gouts', 'washes', 'spills' ] ) if( Hurled[name][f] === undefined ) throw new Error( 'Play: the '+name+' (Hurled, js/play.js) has no '+f );
	for( let name in Hurled ) if( Hurled[name].damage ) damageType( Hurled[name].type, 'Play: the '+name+' (Hurled, js/play.js)' );	// type: its harm's (null: it does none)
	// What's carried only in the hand (Ken, 8 Dec 2026: "door gets a 'bulky' flag - something you can
	// carry in your hand slot, but not put in your pack. any time a bulk item would go in your pack, it
	// simply is dropped just ahead of you"): picked up, it goes to the hand, what was held to the pack
	// (packPlan: 'bulky'; Play.dropAhead). Each a shield (Ken: "a held door acts as a shield. any entity
	// hit from that side says Thud! and the damage and knockback are ignored"; the chest's lid "acts like
	// a door, but defrays half of incoming damage and knockback"): arc, the degrees across that a blow
	// from is met by it, centred left degrees left of where one faces, as it's held to the left (Ken, 8 Dec
	// 2026: "if it comes from zero degrees, straight ahead, the shield would not actually catch it. but if
	// I rotate look to the right appropriately, then the shield would catch it"); takes, its share of the blow's harm and knock back (js/entities.js,
	// hit, through Play.shieldFor). crawl: crawling drops it (Ken: "one keeps the door when
	// crouched. crawling drops the door"; the lid keeps: "the lid, but not the door, can be crawled with"),
	// drops or keeps; knocked down or falling hard, one drops whatever's held all the same (forceCrawl). Held, it shows
	// before one (js/combat.js, drawHeld): blocks, the blocks drawn bottom up (js/dataBlocks.js); see,
	// how opaque (Ken: "if the held door can be drawn slightly translucent, do it"); at, where its
	// middle is from the eye (right, up, back: the eye's frame, as js/combat.js's HeldAt), size, its scale.
	// Play.bulky gives js/combat.js an entry.
	let Bulky = {
		door: { shield: { arc: 80, left: 50, takes: 1 }, crawl: 'drops', blocks: [ 'OPEN_DOOR_LATCH_FRONT', 'OPEN_DOOR_FRONT' ], see: 0.7, at: [ -0.28, -0.5, -0.65 ], size: 0.55 },	// a wrench takes a door off its hinges (Play.wrench)
		'memorial': { shield: null, crawl: 'drops', blocks: [ 'HEADSTONE' ], see: 1, at: [ -0.22, -0.4, -0.6 ], size: 0.5 },	// a headstone (Memorials): no shield
		'chest lid': { shield: { arc: 70, left: 45, takes: 0.5 }, crawl: 'keeps', blocks: [ 'CHEST_LID' ], see: 0.7, at: [ -0.22, -0.36, -0.55 ], size: 0.5 },	// a chest's, the wrench took off (Play.wrench)
	};
	for( let name in Bulky ) {
		let k = Bulky[name];
		for( let f of [ 'shield', 'crawl', 'blocks', 'see', 'at', 'size' ] ) if( k[f] === undefined ) throw new Error( 'Play: the '+name+' (Bulky, js/play.js) has no '+f );
		if( k.shield !== null && !( k.shield.arc > 0 && k.shield.left >= 0 && k.shield.takes > 0 && k.shield.takes <= 1 ) ) throw new Error( 'Play: the '+name+'\'s shield (Bulky) is { arc: degrees, left: degrees, takes: 0..1 }, not '+JSON.stringify( k.shield ) );
		if( k.crawl !== 'drops' && k.crawl !== 'keeps' ) throw new Error( 'Play: the '+name+'\'s crawl (Bulky) is drops or keeps, not '+k.crawl );
		for( let b of k.blocks ) if( !BlockType[b] ) throw new Error( 'Play: the '+name+' (Bulky) is drawn as '+b+', which is no block (js/dataBlocks.js)' );
	}
	// What an important one who dies leaves where they fell, by their size (Ken, 18 Dec 2026: "a kind of little memorial,
	// you know a small one for a small creature a medium one for a humanoid size and a large for bigger things. and the
	// large maybe takes up the block and a small takes up maybe a third of the block, but you can pick it up as
	// described": "a haulable item in player hand if medium, packable if small, and neither if large"; js/entities.js,
	// Important and Bulk; memorialFor). thing: a thing of that kind, put down there (the medium one Bulky, held only in the
	// hand); block: a block of it stood in their block, read by a tap (readMemorial). Each says whom it remembers: its
	// thing's of, its block's in memorials, { who, day }.
	let Memorials = {
		small:	{ thing: 'small memorial' },
		medium:	{ thing: 'memorial' },
		large:	{ block: 'MEMORIAL_STONE' },
	};
	for( let b in Memorials ) {
		let k = Memorials[b];
		if( k.thing && !ItemKinds[k.thing] ) throw new Error( 'Play: Memorials.'+b+' is a '+k.thing+', no item kind (js/itemKinds.js)' );
		if( k.block && !( BlockType[k.block] && BlockType[k.block].memorial ) ) throw new Error( 'Play: Memorials.'+b+' is the block '+k.block+', which is no block with memorial: true (js/dataBlocks.js)' );
		if( !!k.thing == !!k.block ) throw new Error( 'Play: Memorials.'+b+' is a thing or a block, one of them' );
	}
	// Where a large memorial's stone may stand: its block, else one round it, the nearest first, at that height or down to down.
	let StoneNear = { round: [ [0,0], [1,0], [-1,0], [0,1], [0,-1], [1,1], [-1,1], [1,-1], [-1,-1] ], down: 3 };
	let inscription = (of) => 'In memory of '+of.who+', who died on day '+of.day;
	// Things whose sprite points a way (Ken, 8 Dec 2026: "spears stick at their thrown angle"): drawn
	// stuck turned and tilted to point the way they flew (Play.posed): angle, degrees the sprite's art
	// points up from its right (a spear's tip at its top right); sink, m its point goes in.
	let Points = { spear: { angle: 45, sink: 0.12 } };
	for( let name in Points ) if( !Things[name] ) throw new Error( 'Play: Points (js/play.js) names a '+name+', which is none of Things' );
	let DropAhead = 0.7;	// m ahead of one's middle a bulky thing that won't go in the pack lands (Play.dropAhead)
	// The player's hp (Ken, 8 Dec 2026: "player has 5 hp. hp is a bar at screen bottom"): HpMax; healing
	// waits HealPause s after the last hurt, then comes in pulses of HealPulse of HpMax every HealEvery s
	// ("player hp restoration pauses 10 seconds from the last hit, and then restores in 10 seconds ...
	// healing comes in pulses of 20% every two seconds"). The bar (hpShow) hides HpHide s after it's full
	// again ("the hp bar hides 3 seconds after it reaches full"); a hurt's yellow shrinks away, and one's
	// hp, the red, rises to a heal's green over HpCatch s ("the actual health is what the red bar shows"). At none (Play.fallen), the hand is empty and of no
	// use, and a thing one would take is tossed up TossUp m, landing where it lay, over TossTime s.
	let HpMax = 5, HealPause = 10, HealEvery = 2, HealPulse = 0.2, HpHide = 3, HpCatch = 0.6, TossUp = 0.5, TossTime = 0.5;
	// What the chests hold (Ken, 1 Dec 2026: "chests now contain main treasure"), each carried (in the
	// hand or the pack) for what it does to the body (js/body.js, perks), or for the pack's slots it
	// adds while it sits in one (a bag: it takes that slot, so a backpack adds 3 in all, a sack 1).
	// A dungeon's chests hold them in an order its seed picks, no two alike; a chest past them, gold.
	// golden: a statue of solid gold, heavy enough to hold down the wall spear's button (js/traps.js,
	// WallSpear.heavy; Ken, 2 Dec 2026: the golden treasures "are solid gold"): every golden one.
	let Treasures = {
		'golden fish':		{ says: 'you swim as fast as you walk', perk: 'swimAsWalk', golden: true },
		'golden spider':	{ says: 'you climb any wall', perk: 'climbAny', golden: true },
		'golden frog':		{ says: 'your leaps go 2 blocks further', perk: 'leapMore', value: 2, golden: true },
		'golden cheetah':	{ says: 'you sprint 2 faster', perk: 'sprintMore', value: 2, golden: true },
		'golden dolphin':	{ says: 'you hold your breath twice as long', perk: 'breathTimes', value: 2, golden: true },
		'golden mouse':		{ says: 'you crawl at 80% of your walk', perk: 'crawlAs', value: 0.8, golden: true },	// Ken, 1 Dec 2026
		'golden owl':		{ says: 'you see in the dark', perk: 'darkSight', value: 8, golden: true },	// Ken, 1 Dec 2026: dark sight from a treasure
		'backpack':			{ says: 'kept in the pack, 4 more slots', slots: 4 },
	};
	// The bags: the slots each adds while in a slot, one of each at most (Ken). A sack is a sack
	// lying about, picked up (Play.open), not a chest's.
	let Bags = { 'backpack': 4, 'sack': 2 };
	// The countable things: each piles, a count in the pack (packElement) and in the hand.
	let Countable = { 'gold': true, 'food': true, 'key': true };
	// How many of each thing that takes a pack slot pile up in one slot, or in the hand (Ken, 2 Dec
	// 2026: "bone meal is an inventory item, piled up to 20"; "sacks and tools never pile. dead flesh
	// piles to 5"). Every thing but the Countable ones (their own counts in the pack; food FoodMax
	// at most there) has its limit here; 1 never piles. A pile past it goes on in another slot.
	let PileMax = {
		'bone meal': 20, 'dead flesh': 5, 'wax': 20, 'honey': 20, 'gas lantern': 1,
		'iron key': 1, 'lever': 1, 'drain lever': 1, 'pickaxe': 1, 'hammer': 1, 'crowbar': 1,
		'gate wheel': 1, 'torch': 1, 'rope': 1, 'sack': 1,
		'golden fish': 1, 'golden spider': 1, 'golden frog': 1, 'golden cheetah': 1, 'golden dolphin': 1,
		'golden mouse': 1, 'golden owl': 1, 'backpack': 1,
		'little sun': 1, 'town sun': 1, 'great sun': 1,
		'club': 1, 'war hammer': 1,
		'rock': 20, 'lantern': 1,	// Ken: rocks in "piles of 20"
		'oil lamp': 1, 'large oil lamp': 1, 'candle': 10,	// candles taken three at once (js/oilLights.js, Takeable; Ken, 14 Dec 2026, d2)
		'wrench': 1, 'spear': 10, 'door': 1, 'chest lid': 1,
		'small memorial': 1, 'memorial': 1,	// each its own inscription (Memorials): never a pile
		'empty flask': 10, 'flask of naphtha': 10, 'flask of pitch': 10, 'flask of water': 10,
		'book': 5, 'salt': 20, 'stalk plank': 15,	// Ken, 8 Dec 2026: "planks pile to 15"; books and salt ours
		'shovel': 1, 'rock salt': 1, 'gold ore': 1,	// Ken, 10 Dec 2026: rock salt "is heavy ... it stacks 1x in inventory. same with gold ore"
	};
	// Every thing's name an item kind (js/itemKinds.js; Ken, 18 Dec 2026, x1): each table of what things do, keyed by
	// kind, names only kinds (the bare hand, Hand, is none: no thing, never carried in a slot); each kind carried has a
	// sprite (Things; a placeholder's the unknown item till one's made), and each kind that stands is a buildable's.
	// The sprites the maker made for community's carried kinds (js/madeLooks.js, tools/make.js): each its kind's.
	for( let id in MadeLooks.sprites ) {
		let key = madeKey( id );
		if( Sprites[key] || Things[id] ) throw new Error( 'Play: '+id+' has a made sprite (js/madeLooks.js) and '+( Things[id] ? 'a row of Things' : 'a sprite '+key )+' already' );
		if( PileMax[id] ) throw new Error( 'Play: '+id+' has a made sprite (js/madeLooks.js) and a row of PileMax already' );
		Sprites[key] = MadeLooks.sprites[id].rows;
		Things[id] = key;
		PileMax[id] = MadeLooks.sprites[id].pile;
	}
	// The carried placeholders with no sprite made yet: each drawn as the unknown item (Sprites.unknownItem), one to a
	// pile, till the maker makes its own (tools/make.js). Not a fallback: Ken chose it (HANDOFF-environs.md, Wanted 2);
	// node tools/make.js lists them. Their Plugs: js/traps.js, the same rule.
	for( let id in ItemKinds ) if( ItemKinds[id].carried && ItemKinds[id].placeholder && !Things[id] ) {
		if( PileMax[id] ) throw new Error( 'Play: '+id+' is a placeholder with no sprite and a row of PileMax already' );
		Things[id] = 'unknownItem';
		PileMax[id] = 1;
	}
	// Each made look a placeholder kind's (js/itemKinds.js): a sprite one carried, a piece one standing.
	for( let [look,made] of [ [ 'sprite', MadeLooks.sprites ], [ 'piece', MadeLooks.pieces ] ] ) for( let id in made ) {
		let k = ItemKinds[id];
		if( !k || !k.placeholder ) throw new Error( 'Play: js/madeLooks.js has a '+look+' for '+id+', which is '+( k ? 'no placeholder item kind: vox made its own' : 'no item kind' )+' (js/itemKinds.js)' );
		if( !( look == 'sprite' ? k.carried : k.stands ) ) throw new Error( 'Play: js/madeLooks.js has a '+look+' for '+id+', which isn\'t '+( look == 'sprite' ? 'carried' : 'standing' )+' (js/itemKinds.js)' );
	}
	let kindsCheck = (table,keys) => { for( let k of keys ) if( k !== 'hand' && !ItemKinds[k] ) throw new Error( 'Play: '+table+' (js/play.js) names '+k+', which is no item kind (ItemKinds, js/itemKinds.js): add its row there' ); };
	for( let [name,table] of [ [ 'Things', Things ], [ 'PileMax', PileMax ], [ 'Lights', Lights ], [ 'Hurled', Hurled ], [ 'Bulky', Bulky ], [ 'Treasures', Treasures ], [ 'Bags', Bags ], [ 'Countable', Countable ], [ 'Uses', Uses ] ] ) kindsCheck( name, Object.keys( table ) );
	for( let id in ItemKinds ) {
		let k = ItemKinds[id];
		if( k.carried && !Things[id] ) throw new Error( 'Play: the item kind '+id+' is carried but has no sprite (Things, js/play.js)' );
		if( !k.carried && Things[id] ) throw new Error( 'Play: '+id+' has a sprite (Things) but its item kind isn\'t carried (js/itemKinds.js)' );
		if( k.stands && k.placeholder && !Buildables[id] ) continue;	// a placeholder that stands, with no piece made yet: not buildable till the maker makes one
		if( k.stands != !!Buildables[id] ) throw new Error( 'Play: the item kind '+id+( k.stands ? ' stands but is no buildable' : ' is a buildable but doesn\'t stand' )+' (js/dataBlocks.js, Buildables; js/itemKinds.js)' );
	}
	for( let id in Buildables ) if( !ItemKinds[id] ) throw new Error( 'Play: the buildable '+id+' is no item kind (js/itemKinds.js)' );
	// Things no longer in the game, which an old save may still carry: dropped as it loads (fromSave),
	// each with why. Not a fallback: the save is right, the thing is gone (Ken's order).
	let Retired = {
		'pull tab': 'the secret stone door\'s, which was only a lock\'s name (Ken, 7 Dec 2026: "remove the secret door tab from the game")',
	};
	// Things renamed, which an old save may carry by the old name: taken up as the new (fromSave). Not
	// a fallback: the same thing, called something else now (Ken, 8 Dec 2026: "merge flasks and vials
	// into glass flask only").
	// What keeps the hand from use for a while (Ken, 8 Dec 2026: "when hand is disabled (currently an
	// artifact of having zero hp, but also soon a timeable condition)"): each by name, the notice as one
	// tries to use it (handRefused), and as it ends (handFree). Play.handBar puts one on, for a time or
	// till its end is called.
	let HandOffs = {
		fallen: { says: 'Too hurt to use your hand, till you heal', ends: 'You can hold things again' },	// at no hp (fallen), till a heal (hpFrame)
	};
	let Renamed = {
		'flask of oil': 'flask of naphtha', 'empty vial': 'empty flask',
		'vial of naphtha': 'flask of naphtha', 'vial of pitch': 'flask of pitch', 'vial of water': 'flask of water',
	};
	for( let old in Renamed ) if( !Things[ Renamed[old] ] || Things[old] ) throw new Error( 'Play: Renamed (js/play.js) takes a '+old+' as a '+Renamed[old]+': the new must be one of Things, the old none' );
	for( let name in SunModels ) if( !Things[name] ) throw new Error( 'Play: a '+name+' (SunModels, js/sun.js) is no thing one carries: give it a sprite in Things and a pile limit in PileMax (js/play.js)' );
	for( let name in Things ) if( !Countable[name] && !PileMax[name] ) throw new Error( 'Play: a '+name+' (Things) has no pile limit in PileMax (js/play.js): give it one' );
	// How many of name pile in the hand or a slot: the Countable ones without end in the hand.
	let pileMax = (name) => Countable[name] ? Infinity : PileMax[name];
	// The tools a chest may hold, among the treasures (chestTreasures): the wrench (Ken named no place for it: ours, as the weapons).
	let ChestTools = [ 'wrench', 'shovel' ];	// the shovel ours too (Ken, 10 Dec 2026, named none)
	for( let name of ChestTools ) if( !Things[name] ) throw new Error( 'Play: ChestTools names a '+name+', which isn\'t one of Things (js/play.js)' );
	let UrnBoneMeal = 1;	// bone meal in an urn: a crypt has many urns (Ken, 2 Dec 2026: "urns now hold bone meal")
	// The containers (Ken, 2 Dec 2026: "there is a general idea of a Container: chest, barrel, urn,
	// crate, and so on"), by block type (js/dataBlocks.js). A tap within Reach opens one (Play.open):
	// holds(play,hit) is the thing it gives, picked up (pickUp), or null for nothing; food(play,hit),
	// if it has one, whether a food comes too, into the pack's count; vanishes: gone once opened, or
	// left standing, empty: opened, the block it becomes, if any; turns, that block built facing each
	// way (<opened>_<side>: js/dataBlocks.js), it faces whoever opened it; lid, if it has one a wrench
	// takes off (Play.unlid), the block it's left without it. A new container is one line here.
	let Containers = {
		// Its treasure (Treasures, chestTreasures), and past them its level's gold (Ken, 1 Dec 2026: "chests now contain main treasure");
		// opened, it stands, its lid swung up away from whoever opened it (Ken, 8 Dec 2026: "Chests now act like barrels, and show an open lid hinged back").
		CHEST:	{ name: 'chest', vanishes: false, opened: 'CHEST_OPEN', turns: true, lid: 'CHEST_TOPLESS', holds: (p,hit) => p.chestHolds(hit) },
		// A food (Ken, 30 Nov 2026); opened, it stands, its lid askew (opened: the block it becomes; Ken, 7 Dec 2026).
		BARREL:	{ name: 'barrel', vanishes: false, opened: 'BARREL_OPEN', holds: (p) => p.thing( 'food', 1 ) },
		// Its level's gold, or, a CrateFlesh chance, dead flesh (Ken, 1 Dec 2026: "crates always have leveled gold"; "dead flesh ... has a 20% chance to appear in crates").
		// Or honey (CrateHoney; Ken, 9 Dec 2026: bears eat "honey that you drop on the floor or might be in crates").
		CRATE:	{ name: 'crate', vanishes: true, holds: (p,hit) => { let s = p.crateSmells( hit.x, hit.y, hit.z ); return s ? p.thing( s, 1 ) : p.goldFind( hit ); },
			also: (p,hit) => [ p.crateLantern( hit ) ].filter( t => t ) },	// and a lantern in every third (Ken, 9 Dec 2026: "let's also put a lantern in maybe every third crate"; CrateLantern)
		// The sack itself, unless one carries a sack already (then nothing but its food), and a food half the time (Ken, 1 Dec 2026: "tapping a sack in the world collects the sack"; "sacks have a 50% chance to have a food inside").
		SACKS:	{ name: 'sack', vanishes: true, holds: (p) => p.carried().some( t => t.name == 'sack' ) ? null : p.thing( 'sack', 1 ), food: (p,hit) => p.sackHasFood(hit), none: 'you carry a sack already',
			also: (p,hit) => [ p.sackRocks(hit), p.sackFlasks(hit) ].filter( t => t ) },	// and rocks and empty flasks, now and then (Ken, 7 Dec 2026: a rock "appears in sacks"; SackRocks, SackFlasks)
		// Bone meal, UrnBoneMeal of it (Ken, 2 Dec 2026: "urns now hold bone meal, and vanish when touched").
		URN:	{ name: 'urn', vanishes: true, holds: (p) => p.thing( 'bone meal', UrnBoneMeal ) },
	};
	Containers.BARREL_OPEN = Containers.BARREL;	// opened, still the barrel: a tap says it's empty, a blow breaks it
	for( let side of [ '', '_BACK', '_LEFT', '_RIGHT' ] ) Containers['CHEST_OPEN'+side] = Containers.CHEST;	// the chest opened, each way
	// The chest with its lid off (a wrench took it: Bulky, 'chest lid'), what it held still in it till
	// opened; opened, it stays as it is.
	Containers.CHEST_TOPLESS = Object.assign( {}, Containers.CHEST, { opened: null, turns: false, lid: null } );
	for( let id in Containers ) if( Containers[id].lid && !BlockType[ Containers[id].lid ] ) throw new Error( 'Play: the '+Containers[id].name+'\'s lid leaves a '+Containers[id].lid+', which is no block (js/dataBlocks.js)' );
	for( let id in Containers ) if( Containers[id].opened && !BlockType[ Containers[id].opened ] ) throw new Error( 'Play: the '+Containers[id].name+' opens into '+Containers[id].opened+', which is no block (js/dataBlocks.js)' );
	// How each kind of breakable block gives up what it holds when broken (js/dataBlocks.js, Breakables): Play's method.
	let LyingApart = 0.3;	// m between things lying on one floor, or one put down is moved apart (Play.spotApart)
	let SpotsApart = [ 0.5, 0.25, 0.75 ].flatMap( x => [ 0.5, 0.25, 0.75 ].map( y => [ x, y ] ) );	// the spots in a block one may be moved to, its middle first
	let Cardinal = [ [1,0], [-1,0], [0,1], [0,-1] ];	// the four ways round a block, as the wet layer's (js/world.js, WetFrom): what flows in (Play.flowIn)
	let BreakAs = { door: 'breakDoor', container: 'breakContainer', bones: 'breakBones', rack: 'breakRack', furniture: 'breakFurniture' };
	let SlotsMax = 4 + 4 + 2;	// PackSlots and every bag's
	// The pack's light slot (Ken, 6 Dec 2026, "a dedicated item slot in the Pack"; 7 Dec: "a regular
	// inventory slot that only light giving objects can occupy"): slot LightSlot, after every bag's,
	// always there; slotTakes says what each slot takes. The bags' places (Ken, 8 Dec 2026: "to the
	// right of the light source box is where the backpack and sack appear, in whatever order you've
	// acquired them. no empty frame shows up there if either one of those is not present"): BagSlots,
	// one for each of Bags, after the light slot, filled from the first, in the order they came; a bag
	// goes only there, and takes no ordinary slot. The slots: SlotsAll in all.
	let LightSlot = SlotsMax, BagSlots = Object.keys( Bags ).map( (_,k) => SlotsMax + 1 + k ), SlotsAll = SlotsMax + 1 + BagSlots.length;
	let slotTakes = (i,t) => i == LightSlot ? !!Lights[t.name] : BagSlots.includes( i ) ? !!Bags[t.name] : !Bags[t.name];	// the light slot, only a light; a bag's place, only a bag; an ordinary slot, anything but a bag
	let slotSays = (i) => i == LightSlot ? 'the light slot: only a light goes here' : BagSlots.includes( i ) ? 'a bag\'s place: only a bag goes here' : 'an ordinary slot: anything but a bag goes here';
	let spriteOf = (name) => {
		let s = Things[name];
		if( !s ) throw new Error( 'Play: no sprite for a '+name+' (Things, js/play.js): give it one' );
		return s;
	};
	// Thing t's sprite as it is now: a light out, its unlit one (Lights).
	// A thing that varies (Varies), its own look by its id: a hash of it, so neighbouring ids differ.
	let spriteNow = (t) => {
		if( Lights[t.name] && !t.lit ) return Lights[t.name].unlit;
		let n = Varies[t.name];
		if( n ) {
			if( !Number.isInteger( t.id ) ) throw new Error( 'Play: a '+t.name+' with no id ('+t.id+'), so no look of its own; make things with Play.thing' );
			return spriteOf(t.name) + ( ( Math.imul( t.id, 2246822519 ) >>> 0 ) % n );
		}
		return spriteOf(t.name);
	};

	let Cell = 14;	// px a sprite takes in the sheet: 12 and a clear pixel round it, so none bleeds into the next
	let sheet = null;	// { canvas, at: { name: column }, urls: {} }, made at first use
	let spriteRows = (name) => {
		let s = Sprites[name];
		if( !s ) throw new Error( 'Play: no sprite '+name+' (Sprites, js/play.js)' );
		if( Array.isArray(s) ) return s;
		return spriteRows(s.from).map( row => row.replace( /./g, c => s.swap[c] || c ) );
	};
	let drawSprite = (ctx,name,x0,y0) => {
		let rows = spriteRows(name);
		if( rows.length != 12 || rows.some( r => r.length != 12 ) ) throw new Error( 'Play: sprite '+name+' is not 12 rows of 12 (Sprites, js/play.js)' );
		rows.forEach( (row,y) => [...row].forEach( (c,x) => {
			if( c == '.' ) return;
			if( !Palette[c] ) throw new Error( 'Play: sprite '+name+' uses "'+c+'", which Palette lacks (js/play.js)' );
			ctx.fillStyle = Palette[c];
			ctx.fillRect( x0+x, y0+y, 1, 1 );
		} ) );
	};
	let getSheet = () => {
		if( sheet ) return sheet;
		let names = Object.keys(Sprites);
		let canvas = document.createElement('canvas');
		canvas.width = Cell*names.length;
		canvas.height = Cell;
		let ctx = canvas.getContext('2d');
		let at = {};
		names.forEach( (name,i) => { at[name] = i; drawSprite( ctx, name, i*Cell+1, 1 ); } );
		sheet = { canvas: canvas, at: at, urls: {} };
		return sheet;
	};
	// A sprite as an image's URL, for the hand, the icons and things in flight.
	let spriteURL = (name) => {
		let s = getSheet();
		if( s.at[name] === undefined ) throw new Error( 'Play: no sprite '+name+' (Sprites, js/play.js)' );
		if( !s.urls[name] ) {
			let c = document.createElement('canvas');
			c.width = c.height = 12;
			drawSprite( c.getContext('2d'), name, 0, 0 );
			s.urls[name] = c.toDataURL();
		}
		return s.urls[name];
	};

	// ---------- drawing things lying about ----------
	let thingVertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		attribute vec3 aPos;
		attribute vec2 aTexCoord;
		attribute vec3 aLight;
		varying vec2 vTexCoord;
		varying vec3 vLight;
		varying float vDist;
		void main() {
			vec4 viewPos = uViewMatrix * vec4( aPos, 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vTexCoord = aTexCoord;
			vLight = aLight;
			vDist = length( viewPos.xyz );
		}
	`;
	let thingFragment = `
		precision highp float;
		uniform sampler2D uSampler;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		uniform vec4 uBright;
		varying vec2 vTexCoord;
		varying vec3 vLight;
		varying float vDist;
		BRIGHTEN
		void main() {
			vec4 color = texture2D( uSampler, vTexCoord );
			if( color.a < 0.5 ) discard;
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );	// linear, as the blocks' (js/render.js)
			gl_FragColor = vec4( mix( color.rgb * brighten( vLight, uBright ), uFogColor, fog ), 1.0 );
		}
	`.replace( 'BRIGHTEN', BrightenSource );	// as bright as the blocks round it (js/render.js)
	let ThingFloats = 8;	// x, y, z, u, v, and the light's r, g, b

	class ThingDraw {
		constructor(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( thingVertex, gl.VERTEX_SHADER ).fetch( thingFragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			this.uProj = gl.getUniformLocation( p, 'uProjMatrix' );
			this.uView = gl.getUniformLocation( p, 'uViewMatrix' );
			this.uSampler = gl.getUniformLocation( p, 'uSampler' );
			this.uFogColor = gl.getUniformLocation( p, 'uFogColor' );
			this.uFogRange = gl.getUniformLocation( p, 'uFogRange' );
			this.uBright = gl.getUniformLocation( p, 'uBright' );
			this.aPos = gl.getAttribLocation( p, 'aPos' );
			this.aTexCoord = gl.getAttribLocation( p, 'aTexCoord' );
			this.aLight = gl.getAttribLocation( p, 'aLight' );
			this.buffer = gl.createBuffer();
			this.data = new Float32Array( 6*ThingFloats*16 );	// grows as things do
			let s = getSheet();
			this.texture = gl.createTexture();
			gl.bindTexture( gl.TEXTURE_2D, this.texture );
			gl.pixelStorei( gl.UNPACK_FLIP_Y_WEBGL, false );
			gl.texImage2D( gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.canvas );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
			this.sheetWidth = s.canvas.width;
		}

		// things: [{ sprite, c: [x,y,z] its middle, size: m across (Play.sizeOf), turn: radians about
		// the vertical, tilt: radians it turns in its own plane (a spear stuck at the angle it flew:
		// Play.posed), flat: lying flat, face up (a table's: Play.liesOf), light: [r,g,b] }]
		draw(render,things) {
			if( !things.length ) return;
			let gl = this.gl;
			let need = things.length*6*ThingFloats;
			if( this.data.length < need ) this.data = new Float32Array( need*2 );
			let d = this.data, k = 0;
			let s = getSheet();
			for( let t of things ) {
				if( !( t.size > 0 ) ) throw new Error( 'ThingDraw: '+t.sprite+' has no size ('+t.size+'); Play.frame gives each thing one (sizeOf)' );
				let h = t.size/2;
				let col = s.at[t.sprite];
				let u0 = (col*Cell+1)/this.sheetWidth, u1 = (col*Cell+13)/this.sheetWidth;
				let v0 = 1/Cell, v1 = 13/Cell;
				let ca = Math.cos(t.turn), sa = Math.sin(t.turn), ct = Math.cos(t.tilt)*h, st = Math.sin(t.tilt)*h;
				let [x,y,z] = t.c, [r,g,b] = t.light;
				// A corner s across (-1 left, 1 right) and v up (-1, 1), turned by tilt in its plane.
				// Flat, its up runs along the floor, a quarter turn round from its across.
				let fl = t.flat;
				let put = (s,w,u,v) => { let a = s*ct - w*st, up = s*st + w*ct; d[k++]=x+ca*a-( fl ? sa*up : 0 ); d[k++]=y+sa*a+( fl ? ca*up : 0 ); d[k++]=z+( fl ? 0 : up ); d[k++]=u; d[k++]=v; d[k++]=r; d[k++]=g; d[k++]=b; };
				put( -1, -1, u0, v1 ); put( 1, -1, u1, v1 ); put( 1, 1, u1, v0 );
				put( -1, -1, u0, v1 ); put( 1, 1, u1, v0 ); put( -1, 1, u0, v0 );
			}
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProj, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uView, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			setBright( gl, this.uBright, render );
			gl.activeTexture( gl.TEXTURE0 );
			gl.bindTexture( gl.TEXTURE_2D, this.texture );
			gl.uniform1i( this.uSampler, 0 );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d.subarray(0,k), gl.DYNAMIC_DRAW );
			gl.enableVertexAttribArray( this.aPos );
			gl.enableVertexAttribArray( this.aTexCoord );
			gl.enableVertexAttribArray( this.aLight );
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, ThingFloats*4, 0 );
			gl.vertexAttribPointer( this.aTexCoord, 2, gl.FLOAT, false, ThingFloats*4, 3*4 );
			gl.vertexAttribPointer( this.aLight, 3, gl.FLOAT, false, ThingFloats*4, 5*4 );
			gl.disable( gl.CULL_FACE );		// a flat sprite shows both its sides
			gl.drawArrays( gl.TRIANGLES, 0, k/ThingFloats );
			gl.enable( gl.CULL_FACE );
			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aTexCoord );
			gl.disableVertexAttribArray( this.aLight );
		}
	}

	// ---------- a close look's writing, on the face looked at ----------
	// The tactic of a close look (Play.readAt), cut into the face it's written on: one quad, a hair in front of the face,
	// as wide and high as it, its texture the words drawn once for each tactic on the stele's stone with the thing shaders
	// (lit by the light before the face, the lantern's too, and fogged as the blocks are). Drawn only while the camera is
	// close (CloseLook.shows), so the face looks as it always does otherwise.
	let InscriptionPx = 64;		// texture px a block of the face is drawn at
	let InscriptionCut = '#42474a', InscriptionLip = '#aab2b6';	// a stele's letters (half as bright as its stone, as its texture's: media/block/stele.png, #878f94), the light on a cut's lower edge
	let InscriptionFont = 'Georgia, "Times New Roman", serif';
	let InscriptionMargin = 0.08;	// of the face's width, kept clear round the words
	let InscriptionLift = 0.004;	// m in front of the face
	class InscriptionDraw {
		constructor(gl) {
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( thingVertex, gl.VERTEX_SHADER ).fetch( thingFragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uSampler', 'uFogColor', 'uFogRange', 'uBright' ] ) this[u] = gl.getUniformLocation( p, u );
			this.aPos = gl.getAttribLocation( p, 'aPos' );
			this.aTexCoord = gl.getAttribLocation( p, 'aTexCoord' );
			this.aLight = gl.getAttribLocation( p, 'aLight' );
			this.buffer = gl.createBuffer();
			this.data = new Float32Array( 6*ThingFloats );
			this.texture = gl.createTexture();
			this.canvas = document.createElement( 'canvas' );
			this.written = null;	// the tactic and face size the texture holds
			this.light = [ 0, 0, 0 ];
		}
		// The words, as large as they fit the face with its margin, cut in: dark, a pale lip under each stroke.
		write(r) {
			let c = this.canvas, w = Math.round( r.wide*InscriptionPx*4 ), h = Math.round( r.high*InscriptionPx*4 );
			c.width = w; c.height = h;
			let g = c.getContext( '2d' );
			// The stone, speckled at the block textures' 16 px a block (media/block/stele.png), so it sits among them.
			let px = InscriptionPx*4/16, seed = 7;
			for( let ch of r.tactic.id ) seed = Math.imul( seed ^ ch.charCodeAt( 0 ), 16777619 );
			for( let y = 0 ; y < h ; y += px ) for( let x = 0 ; x < w ; x += px ) {
				seed = Math.imul( seed, 1103515245 ) + 12345 | 0;
				let v = 0.92 + ( ( seed >>> 16 ) & 255 )/255*0.14;
				g.fillStyle = 'rgb('+Math.round( 135*v )+','+Math.round( 143*v )+','+Math.round( 148*v )+')';
				g.fillRect( x, y, px+1, px+1 );
			}
			let m = w*InscriptionMargin, words = r.tactic.text.split( ' ' ), lines, size;
			for( size = Math.round( h/6 ) ; size > 6 ; size -= 2 ) {
				g.font = size+'px '+InscriptionFont;
				lines = [];
				for( let word of words ) {
					let last = lines.length ? lines[ lines.length-1 ] : null;
					if( last !== null && g.measureText( last+' '+word ).width <= w - 2*m ) lines[ lines.length-1 ] = last+' '+word;
					else lines.push( word );
				}
				if( lines.length*size*1.25 <= h - 2*m && lines.every( l => g.measureText( l ).width <= w - 2*m ) ) break;
			}
			g.textAlign = 'center'; g.textBaseline = 'middle';
			let top = h/2 - ( lines.length - 1 )*size*1.25/2, lip = Math.max( 1, size/14 );
			lines.forEach( (l,i) => {
				g.fillStyle = InscriptionLip; g.fillText( l, w/2 + lip, top + i*size*1.25 + lip );
				g.fillStyle = InscriptionCut; g.fillText( l, w/2, top + i*size*1.25 );
			} );
			let gl = this.gl;
			gl.bindTexture( gl.TEXTURE_2D, this.texture );
			gl.pixelStorei( gl.UNPACK_FLIP_Y_WEBGL, false );
			gl.texImage2D( gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE );
			gl.texParameteri( gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE );
			this.written = r;
		}
		draw(render,r,world) {
			if( this.written !== r ) this.write( r );
			let gl = this.gl, d = this.data, k = 0;
			// Lit as the cell before the face is (the flood's and the lantern's: World.cellLight).
			let lx = Math.floor( r.c[0] + r.n[0]*0.5 ), ly = Math.floor( r.c[1] + r.n[1]*0.5 ), lz = Math.floor( r.c[2] );
			if( !world.inside( lx, ly, lz ) ) throw new Error( 'InscriptionDraw: the face at '+r.c.join(',')+' looks out of the world' );
			let [lr,lg,lb] = world.cellLight( world.index( lx, ly, lz ), this.light );
			// Seen from the front (looking along -out), right is out turned a quarter clockwise.
			let rx = -r.n[1], ry = r.n[0], hw = r.wide/2, hh = r.high/2;
			let x = r.c[0] + r.n[0]*InscriptionLift, y = r.c[1] + r.n[1]*InscriptionLift, z = r.c[2];
			let put = (s,v,u,t) => { d[k++] = x + rx*hw*s; d[k++] = y + ry*hw*s; d[k++] = z + hh*v; d[k++] = u; d[k++] = t; d[k++] = lr; d[k++] = lg; d[k++] = lb; };
			put( -1, -1, 0, 1 ); put( 1, -1, 1, 1 ); put( 1, 1, 1, 0 );
			put( -1, -1, 0, 1 ); put( 1, 1, 1, 0 ); put( -1, 1, 0, 0 );
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			setBright( gl, this.uBright, render );
			gl.activeTexture( gl.TEXTURE0 );
			gl.bindTexture( gl.TEXTURE_2D, this.texture );
			gl.uniform1i( this.uSampler, 0 );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW );
			gl.enableVertexAttribArray( this.aPos );
			gl.enableVertexAttribArray( this.aTexCoord );
			gl.enableVertexAttribArray( this.aLight );
			gl.vertexAttribPointer( this.aPos, 3, gl.FLOAT, false, ThingFloats*4, 0 );
			gl.vertexAttribPointer( this.aTexCoord, 2, gl.FLOAT, false, ThingFloats*4, 3*4 );
			gl.vertexAttribPointer( this.aLight, 3, gl.FLOAT, false, ThingFloats*4, 5*4 );
			gl.disable( gl.CULL_FACE );
			gl.drawArrays( gl.TRIANGLES, 0, 6 );
			gl.enable( gl.CULL_FACE );
			gl.disableVertexAttribArray( this.aPos );
			gl.disableVertexAttribArray( this.aTexCoord );
			gl.disableVertexAttribArray( this.aLight );
		}
	}

	// ---------- one's footprint, drawn on the floor ----------
	// One's middle, a small dot, and one's footprint, a hollow square as wide as the body (js/body.js,
	// halfWidth), drawn flat FootLift over the floor under one, in a light colour, unlit so it reads
	// in the dark too, fading into the fog (Ken, 2 Dec 2026: "my centroid and a hollow square
	// showing my footprint render down there"). One buffer made once, moved by a uniform: nothing
	// is allocated in a frame.
	let FootLine = 0.02;		// m: the square's lines, inside the footprint's edge, so its outside is the edge
	let FootDot = 0.035;		// m: half the middle's dot across
	let FootLift = 0.015;		// m over the floor's top: over the bone-meal dust (js/floorPaint.js, Lift)
	let FootColor = [ 0.9, 0.95, 1.0 ];
	let FootFall = 8;			// blocks down from the feet, in the air, that the floor under one is looked for
	let footVertex = `
		uniform mat4 uProjMatrix;
		uniform mat4 uViewMatrix;
		uniform vec3 uBase;		// one's middle, on the floor
		attribute vec2 aPos;	// across, from the middle
		varying float vDist;
		void main() {
			vec4 viewPos = uViewMatrix * vec4( uBase + vec3( aPos, 0.0 ), 1.0 );
			gl_Position = uProjMatrix * viewPos;
			vDist = length( viewPos.xyz );
		}
	`;
	let footFragment = `
		precision highp float;
		uniform vec3 uColor;
		uniform vec3 uFogColor;
		uniform vec2 uFogRange;
		varying float vDist;
		void main() {
			float fog = clamp( ( vDist - uFogRange.x ) / ( uFogRange.y - uFogRange.x ), 0.0, 1.0 );
			gl_FragColor = vec4( mix( uColor, uFogColor, fog ), 1.0 );
		}
	`;
	class FootDraw {
		constructor(gl,hw) {
			if( !( hw > FootLine ) ) throw new Error( 'FootDraw: the body\'s half width is '+hw+' (js/body.js, Physics.halfWidth); it must be wider than a line ('+FootLine+')' );
			this.gl = gl;
			this.shaders = new ShaderSet().fetch( footVertex, gl.VERTEX_SHADER ).fetch( footFragment, gl.FRAGMENT_SHADER ).link();
			let p = this.shaders.program;
			for( let u of [ 'uProjMatrix', 'uViewMatrix', 'uBase', 'uColor', 'uFogColor', 'uFogRange' ] ) this[u] = gl.getUniformLocation( p, u );
			this.aPos = gl.getAttribLocation( p, 'aPos' );
			// The square's four sides, each a thin quad, and the dot: two triangles each.
			let d = [], quad = (x0,y0,x1,y1) => d.push( x0,y0, x1,y0, x1,y1, x0,y0, x1,y1, x0,y1 ), i = hw - FootLine;
			quad( -hw, -hw, hw, -i ); quad( -hw, i, hw, hw );	// south, north
			quad( -hw, -i, -i, i ); quad( i, -i, hw, i );		// west, east
			quad( -FootDot, -FootDot, FootDot, FootDot );
			this.vertices = d.length/2;
			this.buffer = gl.createBuffer();
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( d ), gl.STATIC_DRAW );
		}
		// body's, on the floor under it: at its feet on the ground; in the air, on the first solid
		// block's top within FootFall below (over a deeper drop, none: there's no floor near to draw on).
		draw(render,body) {
			let p = body.pos, z = p.z;
			if( !body.onGround ) {
				let x = Math.floor(p.x), y = Math.floor(p.y), bz = Math.floor( p.z + 0.01 ) - 1, end = bz - FootFall;
				while( bz > end && !body.isSolid( x, y, bz ) ) --bz;
				if( bz == end ) return;
				z = bz + 1;
			}
			let gl = this.gl;
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProjMatrix, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uViewMatrix, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.uniform3fv( this.uColor, FootColor );
			gl.uniform3f( this.uBase, p.x, p.y, z + FootLift );
			gl.bindBuffer( gl.ARRAY_BUFFER, this.buffer );
			gl.enableVertexAttribArray( this.aPos );
			gl.vertexAttribPointer( this.aPos, 2, gl.FLOAT, false, 8, 0 );
			gl.disable( gl.CULL_FACE );
			gl.drawArrays( gl.TRIANGLES, 0, this.vertices );
			gl.enable( gl.CULL_FACE );
			gl.disableVertexAttribArray( this.aPos );
		}
	}


	// ---------- rays ----------
	// The first block a ray from o along unit dir d meets within max m, that one can't walk through
	// and isn't water (taps go through water and torches), or null: { x, y, z, block, t, n }, n the
	// face's outward normal ([0,0,1] its top), or null if o is inside it. Each block is its shape
	// (its indent), so a tap over a chest's lid misses it; a block the body meets as boxes (a slab,
	// a stair, collideParts: js/dataBlocks.js, Block.boxes) is those boxes, the nearest one hit. A plain door swung open (swung: passable)
	// stops it too, on its leaf, so a tap there shuts it (Play.shut); and a wild hive (combs: passable,
	// hung over one's head), on its block, so a tap there takes a comb (Play.takeComb).
	let SackFood = 50;	// % of sacks with food in them (Play.open)
	let SackRocks = { pct: 40, least: 1, most: 4 };	// % of sacks with rocks in them, and how many (Play.sackRocks)
	let SackFlasks = { pct: 30, least: 1, most: 2 };	// % of sacks with empty flasks in them, and how many (Play.sackFlasks; Ken named no source: ours)
	let CrateLantern = 33;	// % of crates with a lantern in them, out, besides (Ken, 9 Dec 2026: "maybe every third crate")
	let CrateHoney = 10;	// % of crates with honey in them, not gold, of those without flesh (Ken, 9 Dec 2026: honey that "might be in crates"; the share ours); a bear smells it there
	let CrateFlesh = 20;	// % of crates with dead flesh in them, not gold (Ken, 1 Dec 2026: "dead flesh ... has a 20% chance to appear in crates")
	// Where a thing on a bookcase lies (liesOf): its upper shelf, clear of its books (js/dataBlocks.js,
	// caseBooks), as the bookcase faces FRONT, x across, y from its front, z over its block's foot, in
	// blocks; turned to face each way as js/dataBlocks.js turns its parts (turnPart).
	let ShelfSpot = [ 12/16, 7/16, 15/16 ];
	let ShelfTurn = { FRONT: (x,y) => [ x, y ], BACK: (x,y) => [ 1-x, 1-y ], LEFT: (x,y) => [ y, 1-x ], RIGHT: (x,y) => [ 1-y, x ] };
	let GoutSquare = 0.12;
	let GoutLift = 0.8;		// added to a gout's way up before it's made a unit again (flameMet): flame rises, and so it's seen, not end on, from where it was thrown	// blocks from a fire's middle within which a flask met it square on: its gout goes back the way it came (flameMet)
	let SaltForGold = 50;	// % of finds of gold that are salt instead, as many (Ken, 8 Dec 2026: "every time we are about to find gold, we probably should make it a 50% chance that you find salt instead"; Play.goldFind)
	let BoneGold = 50;	// % of bone piles with the level's gold in them (Ken, 1 Dec 2026: "searching a bone pile yields level gold half the time")
	let AirFor = 15;	// s one holds one's breath under water, as Minecraft (Ken: "about Minecraft's")
	let AirBack = 4;	// s from none to full again, out of the water
	// With no breath left under water, one drowns: DrownHarm hp each DrownEvery s, the first DrownEvery after
	// the last breath runs out (Ken, 12 Dec 2026: "let drowning be -1 HP per two seconds"). An entity's
	// own: js/entities.js, DrownEvery.
	let DrownEvery = 2, DrownHarm = 1;
	// An air vent's bubbles (js/oilLights.js, airVent; Ken, 12 Dec 2026: "air vent is good"), so one sees where to
	// breathe: one from each within VentNear blocks, every VentEvery s.
	let VentEvery = 0.4, VentNear = 24;
	// A portcullis (js/dataBlocks.js, PORTCULLIS_*; Play.lift): how far it lifts, so its points hang
	// under the lintel, 3/16, a tap's to drop it; the s it takes to rise, and to drop all the way.
	let PortcullisLift = 2 - 3/16, PortcullisRise = 0.8, PortcullisDrop = 0.35;
	let WedgePad = 0.1;	// blocks round a jammed portcullis's wedge a tap still meets it (onWedge): generous to a finger
	// meets, if given: a block it says yes to stops the ray too, though one walks or swims through it,
	// hit anywhere in its cell (a vent, burning oil: js/fire.js; Uses' meets), or a lamp in its tapBox.
	// flight, if true: the ray is a thrown thing's (castFlight).
	// lamps, if true: a lamp (tapBox) stops it too, met in its tapBox, though one walks through it: the
	// name's ray (castTap); a strike, a view, a paint stroke pass a lamp by, as before lamps were tapped.
	let FullCell = [ 0, 1, 0, 1, 0, 1 ];
	let castRay = (world,o,d,max,meets,flight,lamps) => {
		let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
		let step = d.map( v => v > 0 ? 1 : v < 0 ? -1 : 0 );
		let next = (p,i,c) => d[i] == 0 ? Infinity : ( (d[i] > 0 ? c+1 : c) - p ) / d[i];
		let tMax = [ next(o[0],0,x), next(o[1],1,y), next(o[2],2,z) ];
		let tDelta = d.map( v => v == 0 ? Infinity : Math.abs(1/v) );
		for( let n=0 ; n<4*max+8 ; ++n ) {
			let block = world.getBlock(x,y,z);
			let met = meets && meets(block);
			let lamp = !!lamps && block.tapBox !== null;	// a lamp, met where a tap would find it (tapBox), though one walks through it
			let stops = flight ? !block.passable && !block.isFluid && !block.portcullis : ( !block.passable || block.swung || block.combs != null || lamp ) && !block.isFluid;
			if( met || stops ) {
				let h = met ? boxHit( o, d, block.tapBox || FullCell, x, y, z ) : lamp ? boxHit( o, d, block.tapBox, x, y, z ) : block.boxes ? boxesHit( o, d, block.boxes, x, y, z ) : boxHit( o, d, flight ? flightBox( block ) : block.indent, x, y, z );
				if( h && h.t <= max ) {
					let normal = null;
					if( h.axis >= 0 ) { normal = [0,0,0]; normal[h.axis] = -step[h.axis]; }
					return { x: x, y: y, z: z, block: block, t: h.t, n: normal, o: o, d: d };	// o, d: the ray (a jammed portcullis's wedge: Play.swing)
				}
			}
			let i = tMax[0] < tMax[1] ? ( tMax[0] < tMax[2] ? 0 : 2 ) : ( tMax[1] < tMax[2] ? 1 : 2 );
			if( tMax[i] > max ) return null;
			if( i == 0 ) x += step[0]; else if( i == 1 ) y += step[1]; else z += step[2];
			tMax[i] += tDelta[i];
		}
		return null;
	};
	// What a thrown thing meets in flight (Ken, 8 Dec 2026: "we have to decide what thrown objects pass
	// through. lets decide that they do pass through a portcullis, but not the small spaces around a door
	// timber"): as a tap's ray, but a portcullis's grate (any of its blocks: shut, risen, moving) is
	// nothing to it, nor is any block one walks through (an open door's leaf, a hive's), and any other
	// block it meets across its whole cell, as high as it is (flightBox): a timber or a post's narrow box
	// leaves no gap beside it. Fluids are its flight's own to stop (Play.arc).
	let castFlight = (world,o,d,max) => castRay( world, o, d, max, null, true );
	let castTap = (world,o,d,max) => castRay( world, o, d, max, null, false, true );	// what a name is shown for: lamps stop it (Play.nameAt)
	let flightBox = (block) => block.flightBox || ( block.flightBox = [ block.indent[0], block.indent[1], 0, 1, 0, 1 ] );	// made once a block, at its first flight
	// Where the ray meets the block at x,y,z's shape (indent: z low, z high, x low, x high, y low,
	// y high; js/world.js), from k on in it: { t, axis it came in across, -1 if it starts inside }, or null.
	let boxHit = (o,d,indent,x,y,z,k=0) => {
		let lo = [ x+indent[k+2], y+indent[k+4], z+indent[k+0] ], hi = [ x+indent[k+3], y+indent[k+5], z+indent[k+1] ];
		let t0 = 0, t1 = Infinity, axis = -1;
		for( let i=0 ; i<3 ; ++i ) {
			if( d[i] == 0 ) { if( o[i] < lo[i] || o[i] > hi[i] ) return null; continue; }
			let a = (lo[i]-o[i])/d[i], b = (hi[i]-o[i])/d[i];
			if( a > b ) [a,b] = [b,a];
			if( a > t0 ) { t0 = a; axis = i; }
			t1 = Math.min(t1,b);
			if( t0 > t1 ) return null;
		}
		return { t: t0, axis: axis };
	};
	// The nearest of a block's boxes (Block.boxes, flat, six numbers each as an indent) the ray
	// meets, as boxHit says it, or null.
	let boxesHit = (o,d,boxes,x,y,z) => {
		let best = null;
		for( let k=0 ; k<boxes.length ; k+=6 ) {
			let h = boxHit( o, d, boxes, x, y, z, k );
			if( h && ( !best || h.t < best.t ) ) best = h;
		}
		return best;
	};
	let along = (o,d,t) => [ o[0]+d[0]*t, o[1]+d[1]*t, o[2]+d[2]*t ];

	// ---------- playing ----------
	class Play {
		// render: the Renderer; world: the World; body: the player's Body; carving: the layers'
		// Carving (its keys, and the level each chest is on); menu: the GameMenu, whose first page
		// is the pack (js/overview.js).
		constructor(render,world,body,carving,menu) {
			if( !carving ) throw new Error( 'Play: needs the layers\' Carving (the keys to lay out, the levels of the chests); ?maker=wright has none' );
			Object.assign( this, { render: render, body: body, menu: menu } );
			new Gas( this, this.render );	// the marsh gas (js/gas.js): this.gas; each area's own, with its fires
			new Fire( this );		// the vents' and the oil's fires (js/fire.js): this.fire; each area's own, this.fires (areaNew)
			this.nextId = 1;		// the next thing's id (thing): its identity, kept in the save, so each rock has its own look (Varies)
			this.areaNew( world, carving );	// what's this area's own (AreaFields)
			this.areas = null;		// the areas (js/areas.js) set it: travel by the gates, toTown
			this.townSpot = null;	// where in town one left from by a gate, to go back to (toTown); kept in the save
			this.elsewhere = false;	// stepping the area the player left (js/areas.js, stepPrevious): its notices and sounds aren't theirs
			this.hidden = false;	// hidden in pitch (hiddenFrame): no entity sees one
			this.muffled = false;	// in pitch or water, feet and head (hiddenFrame): heard only near, moving
			this.verbLog = [];		// the verbs the player did (logVerb)
			this.reading = null;	// a close look at a written face (readAt), while the camera is on it or going to or from it
			this.readAte = false;	// the tap of the touch that ended a close look is yet to come: it does nothing (eatsTap)
			this.performing = null;	// the activity the player does now (perform): { activity, at (world block), until (gameTime) }, or null
			this.performedAt = {};	// the last activity done at each fixture, by its block's key, so a tap there goes on to its next (perform)
			this.hp = HpMax;		// the player's hp (hurt); each dungeon starts with all of it
			this.healNext = Infinity;	// s (gameTime: js/time.js) the next heal pulse comes (hpFrame); none while full
			this.healTo = HpMax;	// what a heal on its way brings one's hp to (the bar's green; hpFrame)
			this.handOffs = {};		// what keeps the hand from use now (HandOffs), name → till when (handBar)
			this.fullAt = -Infinity;	// s it was last full again (the bar hides HpHide after)
			this.quests = new Quests( this );	// the fetch quest (js/quests.js), kept in the save
			this.load();
			this.air = AirFor;		// s of breath left
			this.drownAt = 0;		// game time one next loses hp drowning (frame), while one has no breath left
			// The walk check counts breath under water by these (js/carve.js, Breath): a stale copy would pass
			// swims one drowns in.
			let breath = CarveParts.Breath;
			if( breath.seconds != AirFor || breath.swim != Physics.swim || breath.currentStep != Physics.currentStep ) throw new Error( 'Play: js/carve.js\'s Breath ('+JSON.stringify( breath )+') isn\'t AirFor ('+AirFor+') and js/body.js\'s Physics swim ('+Physics.swim+') and currentStep ('+Physics.currentStep+'): make it theirs' );
			this.useMode = false;
			this.handWasFull = false;	// something was held at the last showHand (the bare hand's Use mode outlives an empty hand only if tapped on empty)
			this.soaked = null;		// the wetness one is, or last was, soaked in (js/entities.js, Conditions wetness), till soakedUntil, game time (js/time.js): soak
			this.soakedUntil = 0;
			this.lastFrame = null;
			this.fallsSeen = body.falls;	// the body's falls seen (frame: a long one drops one to a crawl)
			this.combat = null;		// the fight (js/combat.js): new Combat( render, play, body ) sets it
			this.lanternWorld = null;	// the world the lantern's light is carried in now (lanternFrame), null none
			this.lanternBaked = false;	// baked into the flood, not drawn by the shader: the comparing Test Box only (lanternFrame)
			this.lanternWasBaked = false;
			this.lanternCell = [ 0, 0, 0 ];	// the block it's in, used again each frame
			this.drawer = null;		// made at the first draw: a Test Box run in Node never draws (tools/box.js)
			this.drawList = [];
			// What's in flight to the pack and the hand (Ken, 2 Dec 2026: "when items swap in your hand,
			// you see both of them move"): a pack place's count, or a slot, shows without what's still
			// flying to it, and the hand shows empty till what flies to it lands (land).
			this.landing = {};		// pack place → how many are flying to it
			this.handLanding = 0;	// things flying to the hand
			// What's being dragged from the hand or the pack, drawn over the finger (dragAt): its
			// element, sprite, where it's drawn, and the pointer dragging it (null: nothing is).
			this.dragEl = null;
			this.dragSprite = null;
			this.dragPos = null;
			this.dragId = null;
			this.footDrawer = null;	// one's footprint on the floor (FootDraw), made at the first draw, as drawer
			this.makeHud();
			this.quests.makeHud( document.getElementById('playTop'), document.getElementById('playHand') );	// the talk panel, and the compass left of the hand
			menu.setIcon( spriteURL('pack') );
			menu.element( 'main', () => this.packElement() );
			// Settings' button, at the top, right of the pack's own (Ken, 8 Dec 2026: "the settings button needs to go up to the top just to the right of the pack icon itself").
			menu.beside( 'main', () => {
				let gear = document.createElement('button');
				gear.className = 'packGear';
				gear.textContent = '⚙';
				gear.title = 'settings';
				menu.onButton( gear, () => menu.show('settings') );	// js/settings.js
				return gear;
			} );
			window.addEventListener( 'pagehide', () => this.save() );
		}
		// Each chest's treasure (Treasures), by its block in the carving: the dungeon's chests in grid
		// order, the treasures in an order the story's seed picks; chests past them hold gold.
		chestTreasures() {
			let g = this.carving.grid, names = Object.keys(Treasures).concat( Object.keys(Weapons).filter( w => Weapons[w].found ), ChestTools ), out = {};	// and the weapons (Ken, 7 Dec 2026: "weapons are found in chests"), and the tools found there
			let rand = this.carving.story.rng( 'treasures' );
			for( let i=names.length-1 ; i>0 ; --i ) { let j = rand.intRange( 0, i+1 ); [ names[i], names[j] ] = [ names[j], names[i] ]; }
			let n = 0;
			g.forEach( (x,y,z,m) => { if( m == Mat.CHEST ) out[ x+','+y+','+z ] = n < names.length ? names[n++] : 'gold'; } );
			return out;
		}
		// ---------- areas (js/areas.js) ----------
		// What's an area's own, not the player's (AreaFields): its world and carving, the things lying
		// about, the chests' treasures, what was searched, opened and laid down, the doors and
		// portcullises open, its entities, traps and sun, and its bone-meal dust. A new area's, fresh;
		// the player's own (the pack, the hand, the stomach, the statuses) stays as it is.
		areaNew(world,carving) {
			Object.assign( this, { world: world, carving: carving } );
			this.things = carving.keyItems().map( k => this.thing( k.name, 1, k.at ) ).concat( this.liesOf( carving ), this.townLanterns( carving ) );
			for( let t of this.things ) this.glowOn( t );	// a lit one shines where it lies (a town's lanterns)
			this.treasureAt = this.chestTreasures();
			this.hiddenAt = this.hiddenOf( carving );
			this.racks = this.racksOf( carving );
			this.searched = {};		// bone piles searched, by grid block (search)
			this.emptied = {};		// containers opened that don't vanish (Containers), by grid block (open)
			this.memorials = {};	// the large memorials stood here, by grid block: { who, day } (memorialFor)
			this.laid = {};			// bone piles a skeleton was laid back down as, by grid block (lay): gold in each
			this.swungDoors = {};	// plain doors standing open, by world block "x,y,z" of each of their blocks: { cells: [ [x,y,z,shut block] ] } (swingOpen, shut)
			this.portcullises = [];	// portcullises not shut: { cells: [ [x,y,z,shut block] ], portcullis: { state: rising, up or dropping, at: s it began, drawn } }; up, in swungDoors too (lift, risen, shut, liftOf)
			this.entities = null;	// the entities, set by them (js/entities.js); none with ?entities=0
			this.traps = null;		// the traps, set by new Traps (js/traps.js): a tap on a trap's part goes to them (tap)
			this.stuck = [];		// things stuck fast, not lying about: a trap's plug, in a fireball shooter's nozzle or a wall spear's hole (stick)
			this.sun = null;		// a town's magic sun, set by it (js/sun.js): frame moves it on the clock; none in a dungeon
			this.fires = this.fire.start( world );	// its fires that spread, and the vents put out (js/fire.js)
			this.dents = {};		// the hp breakable blocks have left, by grid block "x,y,z", those struck and not broken (blow)
			this.pens = new Pens( this.render, world, this );	// drawing on floors and walls with bone meal or salt (js/floorPaint.js)
			this.paint = this.pens.of( 'bone meal' );	// bone meal's dust
			this.saltPaint = this.pens.of( 'salt' );	// salt's, which bars slugs and oozes (js/entities.js, salty)
			this.gateTold = null;	// the town gate whose notice shows now (frame)
			if( !Array.isArray( carving.airVents ) ) throw new Error( 'Play.areaNew: the carving has no airVents (js/carve.js, toWorld makes them)' );
			this.ventNext = 0;		// game time the air vents next bubble (ventsFrame)
			this.hookRender();
		}
		// Play's own draw hooks, which every area uses (each draws this area's: drawList, portcullises,
		// racks): set again for each new area, since js/areas.js (enter) clears the render hooks
		// (RenderHooks) before a new area sets its own. Ken, 9 Dec 2026: keys were missing from their
		// plinths, and all things lying about, in every dungeon reached through a gate.
		hookRender() {
			let render = this.render;
			render.drawThings = (r) => {	// not in the overview's cut-away world
				if( r.world !== this.world ) return;
				( this.drawer || ( this.drawer = new ThingDraw( r.gl ) ) ).draw( r, this.drawList );
				( this.footDrawer || ( this.footDrawer = new FootDraw( r.gl, this.body.halfWidth() ) ) ).draw( r, this.body );
				if( this.reading && this.reading.f >= CloseLook.shows ) ( this.inscriber || ( this.inscriber = new InscriptionDraw( r.gl ) ) ).draw( r, this.reading, this.world );	// a close look's writing (readAt)
			};
			// Each portcullis not shut, drawn apart from the grid as it stood shut, lifted as high as it
			// is now (liftOf), through whatever is over it; its faces made at its first draw (a Test
			// Box run in Node never draws), freed as it lands (frame).
			render.drawShapes = (r) => {
				if( r.world !== this.world ) return;
				let now = gameTime();
				for( let rec of this.portcullises ) {
					let p = rec.portcullis;
					if( !p.drawn ) p.drawn = r.shapeBuffers( this.world, rec.cells );
					r.drawShape( p.drawn, 0, 0, this.liftOf( rec, now ) );
				}
				// A mine's lift's deck and its panel of buttons (liftFrame), made at its first draw at its first stop, drawn where it is now.
				let L = this.carving.liftNow;
				if( L ) {
					if( !L.shape ) L.shape = r.shapeBuffers( this.world, L.cols.map( ([x,y]) => [ x, y, L.stops[0]-1, BlockType.LIFT_DECK ] ).concat( [ [ L.panel[0], L.panel[1], L.stops[0]+1, BlockType.LIFT_PANEL ] ] ) );
					r.drawShape( L.shape, 0, 0, L.z - L.stops[0] );
				}
				// Each light lying about, as its lamp (Lights' model; Ken, 14 Dec 2026: "I want a 3D model of the lantern instead
				// of the spinning variety"), lit or out, on the floor at where it lies, lit as its cell is; its flames are its glow's
				// (js/dataBlocks.js; glowOn). Thrown, it's a sprite till it lands (frame).
				let shapes = this.lightShapes || ( this.lightShapes = new Map() ), m = this.lightMatrix || ( this.lightMatrix = mat4.create() ), tint = this.lightTint || ( this.lightTint = [ 0, 0, 0 ] );
				for( let t of this.things ) {
					if( t.flight || !Lights[t.name] ) continue;
					let L = Lights[t.name].blocks, block = t.lit ? L.lit : L.out;
					let shape = shapes.get( block ) || shapes.set( block, r.shapeBuffers( this.world, [ [ 0, 0, 0, block ] ], true ) ).get( block );
					let cx = Math.floor( t.at[0] ), cy = Math.floor( t.at[1] ), cz = Math.floor( t.at[2] );
					if( this.world.inside( cx, cy, cz ) ) this.world.cellLight( this.world.index( cx, cy, cz ), tint );
					else tint[0] = tint[1] = tint[2] = 1;	// out of the world (a Test Box's edge): no light to read; shown as it is
					mat4.identity( m );
					mat4.translate( m, [ t.at[0]-0.5, t.at[1]-0.5, t.at[2] - L.low ] );
					r.drawShapeAt( shape, m, tint );
				}
				// The weapon a rack holds, standing in it (racksOf), lit where it stands; a spear, a sprite (frame).
				for( let key in this.racks ) {
					let rk = this.racks[key];
					if( rk.pose ) continue;	// drawn as a thing (frame's list)
					if( !rk.drawn ) rk.drawn = r.shapeBuffers( this.world, [ [ rk.at[0], rk.at[1], rk.at[2], BlockType[ Weapons[rk.name].block ] ] ] );
					r.drawShape( rk.drawn, 0, 0, 0.02 );
				}
			};
		}
		// This area's own, taken out to keep with the area while one is elsewhere (js/areas.js); areaEnter puts it back.
		areaLeave() {
			let s = {};
			for( let f of AreaFields ) s[f] = this[f];
			return s;
		}
		areaEnter(s) {
			for( let f of AreaFields ) if( !( f in s ) ) throw new Error( 'Play.areaEnter: the area\'s state lacks '+f+' (areaLeave keeps AreaFields)' );
			for( let f of AreaFields ) this[f] = s[f];
		}
		// Trades this area's own (AreaFields) with s, an area's kept state (areaLeave), in place:
		// called twice, all is as it was. So the area the player left last steps with its own things
		// lying about, doors and portcullises (js/areas.js, stepPrevious), allocating nothing.
		areaSwap(s) {
			for( let i=0 ; i<AreaFields.length ; ++i ) {
				let f = AreaFields[i], v = this[f];
				if( !( f in s ) ) throw new Error( 'Play.areaSwap: the area\'s state lacks '+f+' (areaLeave keeps AreaFields)' );
				this[f] = s[f]; s[f] = v;
			}
		}
		// What goes on in an area by itself, each frame, the player there or not (Play.frame; js/areas.js,
		// stepPrevious): its sun on the clock, its portcullises rising and landing, what was thrown
		// landing. Allocates nothing.
		areaFrame(now) {
			if( this.sun ) this.sun.frame();
			this.fire.frame( now );	// fire spreading, and burning who touches it
			// A portcullis risen (lift) is up, its doorway open; one dropped (shut) that has landed has
			// its own blocks again, and is drawn by the grid.
			for( let i=this.portcullises.length-1 ; i>=0 ; --i ) {
				let rec = this.portcullises[i], p = rec.portcullis;
				if( p.state == 'rising' && now - p.at >= PortcullisRise ) this.risen( rec );
				if( p.state != 'dropping' || this.liftOf( rec, now ) > 0 ) continue;
				for( let k=0 ; k<rec.cells.length ; ++k ) { let c = rec.cells[k]; this.world.setBlock( c[0], c[1], c[2], c[3] ); }
				if( p.drawn ) this.render.freeShape( p.drawn );
				this.portcullises.splice( i, 1 );
			}
			// Landed, a thing lies about (an entity may go for it: js/entities.js, foodFor); drawing it
			// (middle) lands it too, but an area not drawn has only this.
			for( let i=this.things.length-1 ; i>=0 ; --i ) {
				let t = this.things[i];
				if( t.flight && t.flight.hurt ) this.hurtFlight( t, now );
				let f = t.flight;
				if( f && Hurled[t.name] && Hurled[t.name].gouts && !f.splashed && now - f.t0 >= f.seconds ) { f.splashed = true; if( this.flameMet( t, f ) ) continue; }	// a flask of oil at an open fire: a gout
				if( f && ( f.hit || f.aim ) && f.hurt && !f.met && now - f.t0 >= f.seconds ) { f.met = true; if( this.wallMet( t, f ) ) continue; }	// its arc done at a block
				if( t.flight && this.landed( t.flight, now ) ) { let f = t.flight; t.flight = null; this.landedAt( t, f ); }
			}
			// A sun put down hangs once it has landed (hang); not in the area only stepped (elsewhere),
			// as the renderer lights the area one is in: it hangs when one comes back.
			if( !this.elsewhere ) for( let i=this.things.length-1 ; i>=0 ; --i ) { let t = this.things[i]; if( t.hang && !t.flight ) this.hang( t ); }
			// What's stuck in an entity goes where it goes (stickIn).
			for( let i=0 ; i<this.stuck.length ; ++i ) { let s = this.stuck[i].stuck; if( s.in ) this.stuckTurn( s ); }
		}
		// Back to the town spot one left from by a gate (js/areas.js, toTown): the later return
		// teleporter in each dungeon's entry room calls this.
		toTown() {
			if( !this.areas ) throw new Error( 'Play.toTown: no areas (js/areas.js); index.html and a Test Box with area set make them' );
			this.areas.toTown();
		}

		// Everything carried: the hand and the pack's slots.
		carried() {
			return this.slots.concat( [ this.held ] ).filter( t => t );
		}
		// The pack's slots now: PackSlots, and each bag's while it sits in one.
		capacity(slots = this.slots) {
			let n = PackSlots;
			for( let t of slots ) if( t && Bags[t.name] ) n += Bags[t.name];
			return n;
		}
		// A thing: its name, how many (gold and food come in piles), the pack slot it was last kept
		// in (null: never), and, lying about, where it rests (at) and its bob's phase.
		thing(name,count,at,slot) {
			let k = ItemKinds[name];
			if( !k ) throw new Error( 'Play.thing: a '+name+' is no item kind (ItemKinds, js/itemKinds.js)' );
			if( !k.carried ) throw new Error( 'Play.thing: a '+name+' isn\'t carried (js/itemKinds.js): it stands, built, never a thing'+( k.placeholder ? ' (a placeholder: its piece, once tools/make.js makes one, is built)' : '' ) );
			spriteOf(name);		// one with no sprite says so now
			if( count > pileMax(name) ) throw new Error( 'Play: a pile of '+count+' '+name+', more than piles up ('+pileMax(name)+', PileMax in js/play.js)' );
			let t = { name: name, count: count, slot: slot === undefined ? null : slot, at: at || null, phase: Random.True.randomFloat*Math.PI*2, id: this.nextId++ };	// the bob needn't repeat: true random
			if( Lights[name] ) t.lit = false;	// a light starts out (Lights)
			return t;
		}
		// The lantern carried (the hand, or a slot), lit or out, or null: what a Test Box lights (js/boxes.js).
		get lantern() {
			return this.carried().find( t => t.name == 'lantern' ) || null;
		}
		// Whether the light shining from one's chest (shining) sets off marsh gas (Lights' lightsGas).
		shiningLightsGas() {
			let t = this.shining();
			return !!t && Lights[t.name].lightsGas === true;
		}
		// Where the flame of the light shining from one's chest is (Lights, flame), [x,y,z]; null if none shines, or it has no flame.
		flameAt() {
			let t = this.shining(), b = this.body;
			if( !t || Lights[t.name].flame === null ) return null;
			return [ b.pos.x, b.pos.y, b.pos.z + b.getHeadHeight()*Lights[t.name].flame ];
		}
		// A lit light with a flame, carried (in the hand or LightSlot), goes out once one's eyes are under a fluid (Ken, 14 Dec
		// 2026: "entering water should douse any fire based light that you are carrying"; d6: "only water higher than your
		// eyes"), wading never; both at once if both are lit.
		douseInWater() {
			let b = this.body;
			for( let t of [ this.held, this.slots[LightSlot] ] ) {
				if( !t || !Lights[t.name] || !t.lit || Lights[t.name].flame === null ) continue;
				let f = this.world.fluidOver( b.pos.x, b.pos.y, b.pos.z + b.getEyeHeight() );	// only water over one's eyes (Ken, 14 Dec 2026, d6)
				if( !f ) continue;
				t.lit = false;
				this.save(); this.showHand(); this.showPack();
				this.notice( 'Your '+t.name+' goes out in the '+f.id.toLowerCase().replace( /_/g, ' ' ) );
			}
		}
		// The light that shines from one's chest now (Lights): a lit one in the hand, else in LightSlot; or null.
		shining() {
			for( let t of [ this.held, this.slots[LightSlot] ] ) if( t && Lights[t.name] && t.lit ) return t;
			return null;
		}

		// The game saved (SaveKey), as a dungeon loads; with none saved, a new game: full food (99:
		// only a brand-new game gets it), nothing else, and a full stomach.
		load() {
			Object.assign( this, { food: StartFood, gold: 0, keys: 0, stomach: StomachFull, held: null, slots: new Array(SlotsAll).fill(null), ills: {}, savedArea: null, townSpot: null, suns: { taken: [], placed: [] }, hiveHoney: {} } );	// every dungeon starts with ten food and a full belly (Ken, 2 Dec 2026)
			this.slots[LightSlot] = this.thing( 'lantern', 1, null, LightSlot );	// a new game's lantern, in its slot, lit
			this.slots[LightSlot].lit = true;
			clock.reset();	// a new game's morning (js/clock.js), till the saved game says
			if( this.carving.boxed ) { this.slots[LightSlot].lit = this.carving.boxed.lantern === true; return; }	// a Test Box starts as it says (js/box.js), not from the saved game; its lantern out unless it says lit
			let text;
			try { text = window.localStorage.getItem(SaveKey); }
			catch( e ) { window.voxShowError( 'Food, gold and the pack won\'t carry to the next dungeon: the browser\'s storage refused ('+e.message+')' ); return; }
			if( text === null ) return;
			this.fromSave( JSON.parse(text) );
		}
		// The saved game s (save's) taken up as a dungeon loads: the stomach filled, all else as saved
		// (a Test Box calls it directly: js/boxes.js, new-dungeon).
		fromSave(s) {
			for( let f of ['food','gold','stomach','held','slots'] ) {
				if( s[f] === undefined ) throw new Error( 'Play: the saved game (localStorage '+SaveKey+') lacks '+f+'; localStorage.removeItem("'+SaveKey+'") starts afresh' );
				this[f] = s[f];
			}
			let ills = s.ills || {};	// a game saved before diseases (1 Dec 2026) has none
			this.ills = {};
			for( let name in ills ) {
				if( !Diseases[name] ) throw new Error( 'Play: the saved game has a disease "'+name+'" not in Diseases; localStorage.removeItem("'+SaveKey+'") starts afresh' );
				this.ills[name] = this.illFrom( ills[name].onset, ills[name].left );
			}
			if( Number.isInteger( s.nextId ) ) this.nextId = Math.max( this.nextId, s.nextId );	// saved before ids (7 Dec 2026): from here
			if( s.keys !== undefined ) this.keys = s.keys;	// a game saved before keys were counted (30 Nov 2026) has none
			if( s.clock !== undefined ) clock.fromSave( s.clock );	// the day goes on (js/clock.js); a game saved before the clock (3 Dec 2026) has none, and starts a new game's morning
			// The area one was in (js/areas.js: { kind, plan, seed }), and the town spot to go back to;
			// a game saved before areas (3 Dec 2026) has neither, and one who never went through a gate no spot.
			this.savedArea = s.area || null;
			this.townSpot = s.townSpot || null;
			this.quests.fromSave( s.quest );	// undefined in a game saved before quests (9 Dec 2026)
			// The suns moved (takeSun, hang): a game saved before suns could be taken (3 Dec 2026) moved none.
			this.suns = s.suns || { taken: [], placed: [] };
			this.hiveHoney = s.hiveHoney || {};	// a game saved before kept hives' honey (11 Dec 2026) took none
			if( !Array.isArray( this.suns.taken ) || !Array.isArray( this.suns.placed ) ) throw new Error( 'Play: the saved game\'s suns are { taken: [], placed: [] }, not '+JSON.stringify( s.suns )+'; localStorage.removeItem("'+SaveKey+'") starts afresh' );
			for( let p of this.suns.placed ) sunScale( p.name );	// a model no longer made says so now
			if( this.slots.length > SlotsAll ) throw new Error( 'Play: the saved game has '+this.slots.length+' pack slots, more than '+SlotsAll+'; localStorage.removeItem("'+SaveKey+'") starts afresh' );
			while( this.slots.length < SlotsAll ) this.slots.push(null);	// saved before bags (1 Dec 2026): PackSlots only; before the light slot was a slot (7 Dec 2026): no LightSlot
			// What's held and in the pack made whole again: the save keeps only name, count and slot
			// (strip), and a thing thrown with no bob phase drew nowhere, its middle NaN (Ken, 3 Dec 2026:
			// thrown from the hand after a reload it never showed, from the pack it did, a new thing made there).
			let whole = (t) => {
				if( !t ) return t;
				if( Retired[t.name] ) return null;	// a thing no longer in the game (Retired): gone from the pack, by design
				let w = this.thing( Renamed[t.name] || t.name, t.count, null, t.slot );	// one renamed, by its name now (Renamed)
				if( Number.isInteger( t.id ) ) w.id = t.id;	// saved before ids (7 Dec 2026): it keeps the new one
				if( Lights[t.name] ) {
					if( typeof t.lit != 'boolean' ) throw new Error( 'Play: the saved game\'s '+t.name+' is neither lit nor out (lit: '+t.lit+'); localStorage.removeItem("'+SaveKey+'") starts afresh' );
					w.lit = t.lit;
				}
				return w;
			};
			this.held = whole( this.held );
			this.slots = this.slots.map( whole );
			// A bag kept in an ordinary slot (saved before the bags had places, 8 Dec 2026): to its place.
			for( let i=0 ; i<SlotsMax ; ++i ) {
				let t = this.slots[i];
				if( !t || !Bags[t.name] ) continue;
				let to = BagSlots.find( j => !this.slots[j] );
				if( to === undefined ) throw new Error( 'Play: the saved game has a '+t.name+' in pack slot '+i+' and every bag\'s place full; localStorage.removeItem("'+SaveKey+'") starts afresh' );
				this.slots[to] = t; t.slot = to; this.slots[i] = null;
			}
			for( let i=0 ; i<SlotsAll ; ++i ) if( this.slots[i] && !slotTakes( i, this.slots[i] ) ) throw new Error( 'Play: the saved game has a '+this.slots[i].name+' in pack slot '+i+', '+slotSays( i )+'; localStorage.removeItem("'+SaveKey+'") starts afresh' );
			// Every dungeon loaded starts fed: a full stomach, so one moves at full speed (Ken, 1 Dec
			// 2026: "every time a level is loaded fill up my food"), but the pack's food as it was
			// (Ken, 2 Dec 2026, h2: "a new dungeon should fill the players belly, but not pack").
			this.stomach = StomachFull;
			// And ten food, whatever was saved (Ken, 2 Dec 2026: "you always start a dungeon with a full
			// belly and ten food").
			this.food = StartFood;
		}
		// What's saved: the pack, the hand, the stomach, the ills, the game's clock (js/clock.js), and
		// the suns moved (suns: the towns whose own was taken, and where each one put down lies).
		toSave() {
			let strip = (t) => t && Object.assign( { name: t.name, count: t.count, slot: t.slot, id: t.id }, Lights[t.name] ? { lit: t.lit } : {}, t.of ? { of: t.of } : {} );	// a memorial's whom (Memorials)
			// The area: the one played now; on a page with none (a Test Box, the Massive), the one saved before.
			let area = this.areas && this.areas.current.spec ? this.areas.current.spec : this.savedArea || null;
			return { food: this.food, gold: this.gold, keys: this.keys, stomach: this.stomach, held: strip(this.held), slots: this.slots.map(strip), ills: this.illsLeft(), clock: clock.time, area: area, townSpot: this.townSpot, suns: this.suns, nextId: this.nextId, quest: this.quests.toSave(), hiveHoney: this.hiveHoney, lantern: false };	// lantern false: the lantern is a thing in a slot or the hand now (fromSave), none if it was thrown away
		}
		// The saved game's area (js/areas.js: { kind, plan, seed }), for index.html to go back to on a
		// page with no area asked for; null: none saved (a new game), or saved before areas.
		// A game saved before areas stood at a depth (13 Dec 2026) is refused, saying how to start afresh: saves keep no
		// compatibility (Ken, 13 Dec 2026), and none is quietly given a depth it never had.
		static savedArea() {
			let text = window.localStorage.getItem(SaveKey);	// storage refused: it throws, said by the page
			let area = text === null ? null : JSON.parse(text).area || null;
			if( area && !Number.isInteger( area.depth ) ) throw new Error( 'The saved game is from before areas had a depth (13 Dec 2026), and old saves aren\'t kept up. To start a new game, open '+location.origin+'/index.html?newgame' );
			// The home town without its region: saved before it opened off the home valley (js/atlas.js, 18 Dec 2026), so it has no gate there.
			let spot = text === null ? null : JSON.parse(text).townSpot;
			let home = Atlas.home, oldHome = (s) => !!s && s.kind == home.kind && s.plan == home.plan && s.seed == home.seed && s.region === undefined;
			if( oldHome( area ) || spot && oldHome( spot.town ) ) throw new Error( 'The saved game is from before the home town opened off the valley (18 Dec 2026): its town has no gate to it, and old saves aren\'t kept up. To start a new game, open '+location.origin+'/index.html?newgame' );
			return area;
		}
		// The saved game thrown away (index.html's ?newgame, asked for by Ken): the next load is a new game.
		static forget() {
			window.localStorage.removeItem(SaveKey);
			console.log( 'Play.forget: the saved game ('+SaveKey+') is gone; this is a new game' );
		}
		save() {
			if( this.carving.boxed ) return;	// a Test Box never overwrites the saved game (js/box.js)
			let s = this.toSave();
			try { window.localStorage.setItem( SaveKey, JSON.stringify(s) ); }
			catch( e ) { window.voxShowError( 'Saving food, gold and the pack failed: '+e.message ); }
		}

		// ---------- the hud ----------
		makeHud() {
			let root = document.createElement('div');
			root.id = 'playHud';
			root.innerHTML = '<div id="playTop"><div id="playStatus"></div><div id="playHand"><span></span><div id="playHandName"></div></div></div><div id="playNotice"></div>'
				+'<div id="playHp"><div id="playHpYellow"></div><div id="playHpGreen"></div><div id="playHpRed"></div></div>';
			document.body.appendChild(root);
			// The grid of what a hammer builds (showBuild), over the view; a tap off its cells shuts it.
			this.buildEl = document.createElement('div');
			this.buildEl.id = 'playBuild';
			this.buildEl.addEventListener( 'pointerup', (e) => { e.preventDefault(); e.stopPropagation(); this.closeBuild(); } );
			document.body.appendChild( this.buildEl );
			this.building = null;	// the grid open: { at: the cell built in, side: the way what's built faces, shapes: by name, drawn (drawBuild) }
			// The hp bar (hpShow), at the screen's bottom: red what one has, yellow what a hurt just took, green what a heal just gave.
			// One soaked in oil, or burning (oil, ignite): the view's edges dark and glossy, or flickering orange.
			this.skinEl = document.createElement('div');
			this.skinEl.id = 'playSkin';
			document.body.appendChild( this.skinEl );
			this.deafUntil = 0;		// ears ringing from a blast of marsh gas, hearing nothing else till then (deafen)
			this.ringEl = null;		// the ringing shown (deafen)
			this.hurting = {};		// the conditions that harm one, by name (js/entities.js, Conditions hurts: burning, bleeding): { until, lasts, next, left } (suffer)
			this.skinShown = '';
			this.hpEl = document.getElementById('playHp');
			this.hpBars = { yellow: document.getElementById('playHpYellow'), green: document.getElementById('playHpGreen'), red: document.getElementById('playHpRed') };
			// The game's day and hour (js/clock.js), small, under the posture button at the bottom right (Ken,
			// 8 Dec 2026: "the day and time can go under the stand crouch crawl button"); set as its minute changes (showTime).
			this.timeEl = document.createElement('div');
			this.timeEl.id = 'playTime';
			document.body.appendChild( this.timeEl );
			this.timeShown = -1;
			let tellTime = (e) => { e.preventDefault(); e.stopPropagation(); this.notice( clock.text()+'. A day passes in '+ClockDayMinutes+' minutes.' ); };
			this.timeEl.addEventListener( 'click', tellTime );
			this.timeEl.addEventListener( 'touchstart', tellTime, { passive: false } );
			this.handEl = document.getElementById('playHand');
			this.handNum = this.handEl.firstChild;
			this.handName = document.getElementById('playHandName');	// what's held, by name, under the hand (showHand)
			this.statusEl = document.getElementById('playStatus');
			this.noticeEl = document.getElementById('playNotice');
			// The statuses: each an icon, with a word or a clock in its middle.
			this.statuses = {};
			let all = [ ['hunger','food',false], ['air','air',true] ];
			for( let name of Wetnesses ) if( !ConditionStatuses[name] ) throw new Error( 'Play: the wetness '+name+' (js/entities.js, Conditions) has no status (ConditionStatuses, js/play.js)' );
			for( let name in ConditionStatuses ) {
				if( !Conditions[name] ) throw new Error( 'Play: the status '+name+' (ConditionStatuses, js/play.js) is no condition (js/entities.js, Conditions)' );
				all.push( [ name, ConditionStatuses[name].sprite, true ] );
			}
			for( let name in Diseases ) all.push( [ name, Diseases[name].sprite, true ] );
			for( let [name,sprite,timed] of all ) {
				let el = document.createElement('div');
				el.className = 'playStatus';
				el.style.backgroundImage = 'url('+spriteURL(sprite)+')';
				el.title = name;
				let inner = document.createElement('div');
				inner.className = timed ? 'playClock' : 'playWord';
				if( timed ) inner.appendChild( document.createElement('div') );
				el.appendChild(inner);
				this.statusEl.appendChild(el);
				this.statuses[name] = { el: el, inner: inner, on: null, shown: null };
				// Tapped, it says what it is (Ken, 1 Dec 2026: "like all such, can be tapped for a description").
				let tell = (e) => { e.preventDefault(); e.stopPropagation(); this.notice( this.describe(name) ); };
				el.addEventListener( 'click', tell );
				el.addEventListener( 'touchstart', tell, { passive: false } );
			}
			this.handGestures();
			this.showHand();
		}
		// The hand: a tap is Use mode on or off; a long press uses what's held on oneself (Commands.selfAct: food eaten, a
		// light lit or put out), its ring filling over the finger (pressStart); a swipe toward the pack, or a drag let go on
		// it, puts it in the pack; a drag that comes to rest over the world throws one of it there; a swipe any other way
		// does nothing (Ken, 18 Dec 2026: "swipes never drop in the world").
		handGestures() {
			let el = this.handEl, down = null;
			el.addEventListener( 'touchstart', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false } );
			el.addEventListener( 'pointerdown', (e) => {
				e.preventDefault(); e.stopPropagation();
				let d = down = { x: e.clientX, y: e.clientY, t: wallTime()*1000, id: e.pointerId, trail: [], press: null, pressed: false };
				let act = this.held && !this.handOff() ? Commands.selfAct( this.held, 'hand' ) : null;
				if( act ) d.press = this.pressStart( e.clientX, e.clientY, Commands.holdOf( act ), () => { d.pressed = true; this.command( act, { is: 'self' }, { el: this.handEl } ); } );
			} );
			// Its moves and its up, wherever it goes (a touch's events stay with the hand; a mouse's don't).
			window.addEventListener( 'pointermove', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				this.trailAdd( down, e.clientX, e.clientY );
				if( down.press && !this.pressDue( down.press ) && Math.hypot( e.clientX-down.x, e.clientY-down.y ) >= PressSlop ) { this.pressCancel( down.press ); down.press = null; }	// moved off: no long press
				if( !down.pressed ) this.dragHeld( down, e.clientX, e.clientY, e.pointerId );
			} );
			window.addEventListener( 'pointerup', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				e.preventDefault(); e.stopPropagation();
				let from = down, shown = this.dragFrom();
				down = null;
				this.dragHide();
				if( from.press && !this.pressDue( from.press ) ) this.pressCancel( from.press );	// let go before it filled
				if( from.pressed ) return;	// used as the ring filled
				// A tap is Use mode on or off, an empty hand too (the bare hand, Hand); a drag needs something held.
				if( this.handOff() ) { this.handRefused( this.handEl ); return; }	// no use of the hand now (HandOffs)
				if( Math.hypot( e.clientX-from.x, e.clientY-from.y ) < 15 ) { this.setUse( !this.useMode ); return; }
				if( !this.held ) return;
				// The stow starts where what's held was drawn over the finger; a throw, from the body's
				// chest (throwFrom), the picture gone.
				if( this.dropsInPack( from, e.clientX, e.clientY ) ) this.command( 'stow', { is: 'pack' }, { shown: shown } );
				else if( !this.flung( from, e.clientX, e.clientY ) ) this.command( 'throwHeld', { is: 'screen', x: e.clientX, y: e.clientY } );
				// else a swipe away from the pack: it stays in the hand
			} );
			el.addEventListener( 'pointercancel', () => { if( down && down.press ) this.pressCancel( down.press ); down = null; this.dragHide(); } );
			// A drag from the pack whose place was remade meanwhile (showPack, when the page's places change: packShape) never hears its own up:
			// its picture goes anyway. This runs after the place's and the hand's own ups, which read it first.
			let lost = (e) => { if( e.pointerId === this.dragId ) this.dragHide(); };
			window.addEventListener( 'pointerup', lost );
			window.addEventListener( 'pointercancel', lost );
		}
		// A command (js/commands.js) from the hand or the pack: act on object, ui what the screen needs to show it; subject,
		// what's held (or the bare hand) unless given.
		command(act,object,ui,subject) {
			let more = { ui: ui || null };
			if( subject ) more.subject = subject;
			return Commands.issue( this, Commands.make( this, act, object, more ) );
		}
		// A command on pack place place ('food', 'gold', 'key' or a slot's number), its thing the subject: all, the
		// whole count or pile; x,y, where a throw from it was let go.
		packCommand(act,place,ui,all,x,y) {
			let subject = this.packThing( place );
			if( !subject ) { if( act == 'look' ) this.notice( typeof place == 'number' ? slotSays( place ) : 'No '+place ); return false; }	// nothing there to act with: a tap says what goes there
			return this.command( act, { is: 'pack', place: place, all: !!all, x: x, y: y }, ui || { el: null, shown: null }, subject );
		}
		// A light in pack place place pressed long (Ken, 14 Dec 2026: "the same long press works inside your inventory"; the
		// tendSlot act, js/commands.js): lit or put out where it is, in the light slot; in another it can't burn (Ken, 7 Dec
		// 2026, d4), and says so. False: no light there.
		packLightHold(place) {
			let s = typeof place == 'number' ? this.slots[place] : null;
			if( !s || !Lights[s.name] ) return false;
			if( place === LightSlot ) this.lightToggle( s );
			else this.notice( 'The '+s.name+' only burns in your hand or the light slot' );
			return true;
		}
		// Whether a finger that went down at from ({ x, y, t, trail: its moves' { x, y, t }, the last PackFlingTime's }) is
		// still moving as it lets go at x,y now: this fast (PackFling) over its last PackFlingTime. Let go moving, a drag is
		// a swipe, which goes to the pack or the hand or nowhere, and never drops in the world (Ken, 18 Dec 2026: "swipes
		// never drop in the world. I currently accidentally drop things all the time"); come to rest first, it's put there.
		flung(from,x,y) {
			let now = wallTime()*1000, back = from;
			for( let s of from.trail ) if( now - s.t >= PackFlingTime*1000 ) back = s;
			return Math.hypot( x-back.x, y-back.y ) / Math.max( 0.001, ( now - back.t )/1000 ) >= PackFling;
		}
		// A finger's move (pointermove) kept in from.trail, the last PackFlingTime's and the one before (flung).
		trailAdd(from,x,y) {
			let now = wallTime()*1000;
			from.trail.push( { x: x, y: y, t: now } );
			while( from.trail.length > 1 && now - from.trail[1].t >= PackFlingTime*1000 ) from.trail.shift();	// the one before the window stays: where the finger was then
		}
		// Whether a drag from the hand that began at from, let go at x,y now, puts what's held in the pack (toPack): let go
		// on the pack (its icon, or, open, the square it would go to: packTarget), or swiped within PackAngle of the way
		// there, quick (PackFlick) and still moving (flung).
		dropsInPack(from,x,y) {
			let dx = x - from.x, dy = y - from.y, dt = ( wallTime()*1000 - from.t )/1000;
			let place = this.packPlace( this.held ), target = place === null || place == 'twice' || place == 'bulky' ? this.menu.button : this.packTarget( place );
			let pack = target.getBoundingClientRect();
			let px = pack.left + pack.width/2 - from.x, py = pack.top + pack.height/2 - from.y;
			let cos = (dx*px + dy*py) / ( Math.hypot(dx,dy) * Math.hypot(px,py) );
			let onPack = target === this.menu.button ? x < pack.right + 20 && y < pack.bottom + 20 : this.packRoot.contains( document.elementFromPoint( x, y ) );
			return onPack || ( cos >= Math.cos( PackAngle*Math.PI/180 ) && dt <= PackFlick && this.flung( from, x, y ) );
		}
		// A drag from the hand that began at from is at x,y (pointer id): what's held draws over the
		// finger (dragAt), as big as it would look lying where letting go there would throw it
		// (throwLanding, the throw's own ray), or DragSize while letting go would put it in the pack.
		dragHeld(from,x,y,id) {
			if( !this.held || Math.hypot( x-from.x, y-from.y ) < 15 ) { this.dragHide(); return; }	// a tap, so far (pointerup's)
			let px = this.dropsInPack( from, x, y ) ? DragSize : this.landingSize( x, y );
			this.dragAt( spriteNow(this.held), x, y, px, id );
		}
		// How many px across a thing looks lying where a throw to the screen point x,y lands
		// (throwLanding, the throw's own ray), for what's dragged there (dragAt).
		landingSize(x,y) {
			if( !this.render.canvas ) throw new Error( 'Play.landingSize: no canvas to throw through; a Test Box run in Node (tools/box.js) has none, so a drag there can go only to the pack or the hand (or stub landingSize)' );
			let p = this.throwLanding( x, y );
			let s = this.toScreen( [ p[0], p[1], p[2] + ThingHover + ThingSize/2 ] );	// its middle, lying there (arc's mid)
			// Looking steeply up, a throw that hits nothing falls to a floor behind the eye: it has
			// no size on screen, so it stays DragSize.
			return s ? s.perMetre*ThingSize : DragSize;
		}
		// A long press (Ken, 18 Dec 2026: "long press now gets a visual, above your finger showing progress to completion,
		// so some things can take longer than others"): a ring PressLift over the finger at x,y fills over seconds (the
		// act's hold: Commands.holdOf), and done() runs as it's full. One at a time: a new one ends the last. pressFrame
		// fills it each frame; pressDue, as a finger lets go, finishes it if its time has passed (a Test Box's fast wall
		// time runs ahead of the frames). Returns it, for pressCancel.
		pressStart(x,y,seconds,done) {
			if( !( seconds > 0 ) ) throw new Error( 'Play.pressStart: a long press of '+seconds+' s; each act\'s hold is more than 0 (Commands.holdOf)' );
			if( this.press ) this.pressCancel( this.press );
			let el = this.pressEl;
			if( !el ) {
				el = this.pressEl = document.createElement('div');
				el.className = 'playPress';
				el.innerHTML = '<div></div>';
				document.body.appendChild(el);
			}
			el.style.left = x+'px';
			el.style.top = ( y - PressLift )+'px';
			el.style.display = 'none';	// till PressShowAfter (pressFrame)
			let h = this.press = { start: wallTime(), seconds: seconds, done: done, fired: false };
			this.pressShow( 0 );
			return h;
		}
		// The ring filled to share f (0 to 1).
		pressShow(f) {
			let deg = Math.round( Math.min( 1, f )*360 );
			this.pressEl.firstChild.style.background = 'conic-gradient( rgba(255,255,255,0.95) 0deg '+deg+'deg, rgba(0,0,0,0.35) '+deg+'deg 360deg )';
		}
		// Each frame: the ring filling, and the press done once it's full.
		pressFrame() {
			let h = this.press;
			if( !h ) return;
			let f = ( wallTime() - h.start )/h.seconds;
			if( wallTime() - h.start >= PressShowAfter ) this.pressEl.style.display = 'block';
			this.pressShow( f );
			if( f >= 1 ) this.pressFire( h );
		}
		// Whether press h is done: if its time has passed, it's done now.
		pressDue(h) {
			if( !h.fired && wallTime() - h.start >= h.seconds ) this.pressFire( h );
			return h.fired;
		}
		pressFire(h) {
			h.fired = true;
			this.pressCancel( h );
			h.done();
		}
		// Press h ended: its ring gone (fired, or let go or moved off before it filled).
		pressCancel(h) {
			if( this.press !== h ) return;
			this.press = null;
			this.pressEl.style.display = 'none';
		}
		// A long press on the world beginning at screen x,y (index.html's controls: js/touchControls.js, js/controls.js):
		// the press command there (Commands.world's press), its ring filling over its act's hold, done as it's full; the
		// controls call cancel() if the finger moves off or lets go first, and consumed() is told once it's done, so that
		// touch is no tap. Nothing to press there: null, no ring (and the touch is a tap or nothing, as ever).
		pressWorld(x,y,consumed) {
			if( this.building || this.handOff() ) return null;	// the hammer's grid, or no use of the hand now (HandOffs): a hold is nothing
			let act = Commands.preview( this, 'press', x, y );
			if( !act ) return null;
			let h = this.pressStart( x, y, Commands.holdOf( act ), () => { consumed(); this.hold( x, y ); } );
			return { cancel: () => this.pressCancel( h ), due: () => this.pressDue( h ) };
		}
		// What's dragged from the hand or the pack (Ken, 2 Dec 2026: "if I am dragging an item from
		// hand or pack, it should draw above my finger, scaled to the world size where it will
		// drop"): sprite, px across, its bottom DragLift above the finger at x,y. One element, made
		// at the first drag and kept, moved and sized each move.
		dragAt(sprite,x,y,px,id) {
			let el = this.dragEl, size = 48;	// fly's
			if( !el ) {
				el = this.dragEl = document.createElement('div');
				el.className = 'playFly';
				el.style.width = el.style.height = size+'px';
				document.body.appendChild(el);
				this.dragPos = { x: 0, y: 0, scale: 1 };	// fly's from
			}
			if( this.dragSprite !== sprite ) { this.dragSprite = sprite; el.style.backgroundImage = 'url('+spriteURL(sprite)+')'; }
			let d = this.dragPos;
			d.x = x; d.y = y - DragLift - px/2; d.scale = px/size;
			el.style.transform = 'translate('+(d.x-size/2)+'px,'+(d.y-size/2)+'px) scale('+d.scale+')';
			el.style.display = 'block';
			this.dragId = id;
		}
		// Where what's dragged is drawn now, as fly's from ({ x, y, scale }), or null if nothing is.
		dragFrom() {
			return this.dragId === null ? null : { x: this.dragPos.x, y: this.dragPos.y, scale: this.dragPos.scale };
		}
		dragHide() {
			if( this.dragEl ) this.dragEl.style.display = 'none';
			this.dragId = null;
		}
		setUse(on) {
			if( on && this.handOff() ) { this.handRefused( this.handEl ); on = false; }	// no use of the hand now (HandOffs): no Use mode
			this.useMode = !!on;	// with nothing held, the bare hand (Hand)
			this.handEl.classList.toggle( 'use', this.useMode );
		}
		showHand() {
			let h = this.handLanding ? null : this.held;	// what flies to the hand shows when it lands
			this.handEl.style.backgroundImage = h ? 'url('+spriteURL(spriteNow(h))+')' : 'none';
			this.handEl.title = h ? h.name : '';
			this.handNum.textContent = h && h.count > 1 ? h.count : '';
			// Its name under the hand (Ken, 8 Dec 2026: "whenever an item goes into the hand, the name of that
			// item is printed below, centered if possible, otherwise right justified"): centered under it,
			// or, if centered it would run off the screen's right, ending where the hand ends.
			let name = h ? h.name : '';
			if( this.handName.textContent != name ) {
				this.handName.textContent = name;
				this.handName.classList.remove( 'right' );
				if( name && this.handName.getBoundingClientRect().right > window.innerWidth - HandNameMargin ) this.handName.classList.add( 'right' );
			}
			if( !this.held && this.handWasFull ) this.setUse(false);	// the last of what was held gone (spent, thrown, stowed): Use mode ends; tapped on while empty, it stays
			this.handWasFull = !!this.held;
		}
		// What status name is, now, for a tap on it.
		describe(name) {
			let clock = (s) => Math.floor(s/60)+':'+String( Math.floor(s%60) ).padStart(2,'0');
			if( name == 'hunger' ) return 'Hungry: your stomach is '+Math.ceil( this.stomach/StomachFull*100 )+'% full. Empty, you move at half speed. Tap the pack\'s food, then tap it again to eat.';
			if( name == 'air' ) return 'Out of breath: under water your air runs down. With none left, the current sweeps you downstream.';
			if( ConditionStatuses[name] ) return ConditionStatuses[name].says+clock( this.conditionLeft( name ) )+'.';
			let ill = this.ills[name], d = Diseases[name];
			if( !d ) throw new Error( 'Play.describe: no status "'+name+'"' );
			let now = gameTime();
			if( now < ill.onsetEnd ) return 'Bitten: '+d.title+' sets in in '+clock( ill.onsetEnd - now )+' unless you eat something first.';
			return d.title+': '+d.does+'. It passes in '+clock( ill.end - now )+', or when you eat your fill.';
		}
		// A disease's times (Ken, 9 Dec 2026: what counts down is a time in game time, js/time.js, not a count
		// taken down by dt): an ill is { onsetEnd, end, setIn }, its onset over and it over, in game time; saved
		// as what was left of each (illsLeft), and made again from that (illFrom).
		illFrom(onset,left) {
			if( !( onset >= 0 && left >= 0 ) ) throw new Error( 'Play.illFrom: a disease '+onset+' s from setting in and '+left+' s from passing: each 0 or more' );
			let now = gameTime();
			return { onsetEnd: now + onset, end: now + onset + left, setIn: onset <= 0 };
		}
		illsLeft() {
			let now = gameTime(), out = {};
			for( let name in this.ills ) {
				let ill = this.ills[name];
				out[name] = { onset: Math.max( 0, ill.onsetEnd - now ), left: Math.max( 0, ill.end - Math.max( now, ill.onsetEnd ) ) };
			}
			return out;
		}
		// Seconds of game time condition name (ConditionStatuses) has left on one: 0 if one isn't under it.
		conditionLeft(name) {
			let h = this.hurting[name], until = h ? h.until : this.soaked === name ? this.soakedUntil : 0;
			return Math.max( 0, until - gameTime() );
		}
		// A disease caught (Diseases), unless one has it already.
		sicken(name) {
			let d = Diseases[name];
			if( !d ) throw new Error( 'Play.sicken: no disease "'+name+'" in Diseases' );
			if( this.ills[name] ) return;
			this.ills[name] = this.illFrom( d.onset, d.lasts );
			this.notice( 'Bitten! Eat something within '+Math.round(d.onset/60)+' minutes, or '+d.title+' sets in' );
			this.save();
		}
		// Food eaten: any onset stops; a full stomach ends any disease (Ken: "for now").
		ate() {
			for( let name in this.ills ) {
				let ill = this.ills[name];
				if( gameTime() < ill.onsetEnd ) { delete this.ills[name]; this.notice( 'Eating stopped the '+Diseases[name].title ); }
				else if( this.stomach > StomachFull-1 ) { delete this.ills[name]; this.notice( 'Fed full, the '+Diseases[name].title+' is gone' ); }
			}
		}
		// A sound an entity makes, in the sound area at the top middle (Ken, 1 Dec 2026: "a sound
		// area, top center of screen"): the word, fading in a couple of seconds.
		sound(word,ms = 2000) {	// ms: how long it shows; a ringing's longer (deafen)
			if( this.elsewhere ) return;	// made in the area the player left (js/areas.js, stepPrevious): they aren't there to hear it
			if( gameTime() < this.deafUntil ) return;	// ears ringing from a blast: nothing comes through but the ringing (deafen)
			if( !this.soundEl ) {
				this.soundEl = document.createElement('div');
				this.soundEl.id = 'playSounds';
				document.body.appendChild( this.soundEl );
			}
			let el = document.createElement('span');
			el.textContent = /^\*/.test( word ) ? word : word+'!';	// a sound one hears in oneself, between stars, says so
			this.soundEl.appendChild(el);
			el.animate( [ { opacity: 1 }, { opacity: 1, offset: ms > 4000 ? 0.9 : 0.6 }, { opacity: 0 } ], { duration: ms } ).onfinish = () => el.remove();
			return el;
		}
		notice(text) {
			if( this.elsewhere ) return;	// of the area the player left (js/areas.js, stepPrevious): they aren't there to see it
			this.noticeEl.style.animationDuration = Math.max( 1.6, text.split(' ').length*0.3 )+'s';	// long enough to read
			this.noticeEl.textContent = text;
			this.noticeEl.classList.remove('show');
			void this.noticeEl.offsetWidth;		// restarts its fade
			this.noticeEl.classList.add('show');
		}
		// A red dot where a tap couldn't do what it meant (Layout's miss).
		// What a tap at x,y fell on, named at the top of the screen (tapName), and nothing else: a tap a
		// entity's blow took (js/entities.js, tap; index.html) names what it fell on too.
		nameAt(x,y) {
			let [o,d] = this.rayAt(x,y), far = 40;
			let hit = castTap( this.world, o, d, far ), time = gameTime();
			let near = this.thingOnRay( o, d, hit ? hit.t : far, time );
			this.tapName( o, d, hit, near, this.sunOnRay( o, d, near ? near.t : hit ? hit.t : far ), far );
		}
		// What a tap fell on, named at the top of the screen (debugName), one only, by what the ray from
		// o along d met before the block it hit (hit; none within far m): an entity, else a thing lying
		// about (near: thingOnRay) or the magic sun (sunT: sunOnRay), else the block, its type and where
		// (Ken, 3 Dec 2026: "I don't always know what an item or entity is. when I tap it let's put its
		// name up where the name of the block I just tapped to usually goes. entities, before items,
		// before the block in priority order we only show one"). An entity is its kind, and its name if
		// it has one (none has yet: genuinely optional); a thing its name, and how many in a pile.
		// this.tapped keeps the words, for the Test Boxes.
		tapName(o,d,hit,near,sunT,far) {
			let m = this.entities ? this.entities.onRay( o, d, hit ? hit.t : far ) : null;	// none with ?entities=0
			let t = near && near.thing;
			this.tapped = m ? ( m.m.name ? m.m.name+' the '+m.m.kind : m.m.kind )+', '+this.entities.factionName( m.m )	// and its faction (Ken, 17 Dec 2026: "goblin, raider")
				: t ? t.name+( t.count > 1 ? ' ×'+t.count : '' )
				: sunT !== null ? 'the '+this.sun.model
				: hit ? hit.block.id+' ('+hit.x+','+hit.y+','+hit.z+')' : 'nothing within '+far+' m';
			this.debugName( this.tapped );
		}
		// A debug aid (Ken, 1 Dec 2026: "put its canonical name on the top of the screen for me for a
		// second, so i can refer to it"): what a tap fell on, its block type (js/dataBlocks.js) and
		// where, or the thing's name, at the top of the screen for a second.
		debugName(text) {
			if( !this.debugEl ) {
				this.debugEl = document.createElement('div');
				this.debugEl.id = 'playDebugName';
				document.body.appendChild(this.debugEl);
			}
			this.debugEl.textContent = text;
			this.debugEl.getAnimations().forEach( a => a.cancel() );
			this.debugEl.animate( [ { opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 } ], { duration: 1200, fill: 'forwards' } );
		}
		miss(x,y) {
			let dot = document.createElement('div');
			dot.className = 'playMiss';
			dot.style.left = x+'px';
			dot.style.top = y+'px';
			document.body.appendChild(dot);
			dot.animate( [ { opacity: 1 }, { opacity: 0 } ], { duration: 600 } ).onfinish = () => dot.remove();
		}
		flash(el,colour) {
			el.animate( [ { boxShadow: '0 0 0 4px '+colour }, { boxShadow: '0 0 0 0 transparent' } ], { duration: 500 } );
		}

		// ---------- the pack ----------
		// The pack's page in the menu (Ken, 8 Dec 2026: the layout): food, gold and keys, each an icon with
		// its count, the light slot, then the bags carried, each in its place, in the order they came, and
		// no empty frame for one not carried (BagSlots); under them the ordinary slots, four tall, as many
		// across as they take. Settings' button is at the top, by the pack's own (menu.beside).
		// Each (Ken, 1 Dec 2026): a swipe from it toward the hand, or a tap, takes it (one of a count)
		// into the hand, flying there, and what was held flies back into the pack (a swap); the place
		// what's held belongs to has a green rim; a tap on that place uses what's held (food: eats it).
		packElement() {
			let root = this.packRoot = document.createElement('div');
			root.className = 'pack';
			root.dataset.shape = this.packShape();
			let counts = document.createElement('div');
			counts.className = 'packCounts';
			for( let name of [ 'food', 'gold', 'key' ] ) {
				let el = document.createElement('div');
				el.className = 'packCount';
				el.dataset.place = name;
				el.style.backgroundImage = 'url('+spriteURL(name)+')';
				el.title = name;
				el.innerHTML = '<span></span>';
				this.countLook( el, name );
				this.packGestures( el, name );
				counts.appendChild(el);
			}
			counts.appendChild( this.slotElement( LightSlot, 'packCount packLight' ) );	// the light slot, after the keys (LightSlot)
			for( let i of BagSlots ) if( this.slots[i] || this.landing[i] ) counts.appendChild( this.slotElement( i, 'packSlot packBag' ) );	// a bag flying there has its place already, to land on
			root.appendChild(counts);
			let slots = document.createElement('div');
			slots.className = 'packSlots';
			for( let i=0 ; i<this.capacity() ; ++i ) slots.appendChild( this.slotElement( i, 'packSlot' ) );
			root.appendChild(slots);
			return root;
		}
		// Pack slot i's square (className its look): what's in it, its count, and its gestures (packGestures).
		// The light slot's rim is gold while its light is lit (style/main.css, .packLight.lit).
		slotElement(i,className) {
			let el = document.createElement('div');
			el.className = className;
			el.dataset.place = i;
			this.slotLook( el, i );
			this.packGestures( el, i );
			return el;
		}
		// Which places the pack's page has: its slots, and the bags carried or flying in (packElement). While it's the same,
		// a change updates each place where it is (showPack, packLook); a change of it draws the page anew.
		packShape() {
			return this.capacity()+'|'+BagSlots.filter( i => this.slots[i] || this.landing[i] ).join(',');
		}
		// Every place on the pack's page shown as it is now, each square kept (showPack).
		packLook() {
			for( let el of this.packRoot.querySelectorAll( '[data-place]' ) ) {
				let place = el.dataset.place;
				if( /^\d+$/.test( place ) ) this.slotLook( el, +place );
				else this.countLook( el, place );
			}
		}
		// Food's, gold's or the keys' square's look (name: 'food', 'gold', 'key'): how many, less what's still flying
		// there, not yet landed; and its green rim if what's held is of it (inHand).
		countLook(el,name) {
			el.firstChild.textContent = this[ name == 'key' ? 'keys' : name ] - ( this.landing[name] || 0 );
			el.classList.toggle( 'inHand', this.inHand(name) );
		}
		// Slot i's square's look, what's in it now: its picture, count, title, lit or out, and its green rim if what's held
		// was taken from it (inHand).
		slotLook(el,i) {
			el.classList.toggle( 'inHand', this.inHand(i) );
			let t = this.slots[i];
			if( t && !this.landing[i] ) {	// what's still flying here shows when it lands
				el.style.backgroundImage = 'url('+spriteURL(spriteNow(t))+')';
				el.title = t.name + ( Lights[t.name] ? ( t.lit ? ', lit' : ', out' ) : '' );
				el.innerHTML = t.count > 1 ? '<span></span>' : '';
				if( t.count > 1 ) el.firstChild.textContent = t.count;
				el.classList.toggle( 'lit', !!t.lit );
			}
			else { el.style.backgroundImage = ''; el.title = slotSays( i ); el.innerHTML = ''; el.classList.remove( 'lit' ); }
		}
		// The lantern's light, each frame: lit, carried at one's chest (LanternAt), block by block as one
		// moves, drawn by the shader (World.setLantern: no chunk is redrawn for it; design.md, "Light:
		// the flood, the chunk queue and the lantern"); out, or left in another area (through a gate),
		// taken away there. lanternBaked: baked into the flood instead (World.carryLight), as it was
		// first made: only for the Test Box that compares the two (lantern-compare).
		lanternFrame() {
			let w = this.world, b = this.body, baked = this.lanternBaked === true, light = this.shining();
			if( this.lanternWorld && ( this.lanternWorld !== w || !light || this.lanternWasBaked !== baked || this.lanternLight !== light ) ) {
				if( this.lanternWasBaked ) this.lanternWorld.carryLight( null, null );
				else this.lanternWorld.setLantern( null, null );
				this.lanternWorld = null;
			}
			if( !light ) return;
			this.lanternLight = light;
			let at = this.lanternCell;
			at[0] = Math.floor( b.pos.x ); at[1] = Math.floor( b.pos.y ); at[2] = Math.floor( b.pos.z + b.getEyeHeight()*LanternAt );
			if( !w.inside( at[0], at[1], at[2] ) ) throw new Error( 'Play: the player is at ('+at+'), outside the '+w.sx+'x'+w.sy+'x'+w.sz+' world, carrying the lantern' );
			let l = Lights[light.name].light;
			if( baked ) w.carryLight( at, l );
			else w.setLantern( at, l );
			this.lanternWorld = w;
			this.lanternWasBaked = baked;
		}
		// A pack place's taps, presses, swipes and drags: place is 'food', 'gold', 'key' or a slot's number (Ken, 18 Dec
		// 2026). A tap says what's there (look), and moves nothing. A long press uses it on oneself (Commands.selfAct: food
		// eaten, a light lit or put out), its ring filling over the finger (pressStart). A swipe toward the hand, or a drag
		// let go on the hand's box, takes the whole count or pile into the hand (packDrop; c6). A drag that comes to rest
		// over the world before it's let go throws one of it there (Ken, 2 Dec 2026: "when we throw food for an animal, we
		// need only one to be thrown"); a swipe never drops (Ken, 18 Dec 2026: "swipes never drop in the world").
		// Its handlers read the place's state when they fire, never what was there when it was made: its square is kept while
		// what's in it changes (showPack).
		packGestures(el,place) {
			let down = null;
			let there = () => typeof place == 'number' ? !!this.slots[place] : this[ place == 'key' ? 'keys' : place ] > 0;
			el.addEventListener( 'touchstart', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false } );
			el.addEventListener( 'pointerdown', (e) => {
				e.preventDefault(); e.stopPropagation();
				if( e.pointerType != 'touch' ) el.setPointerCapture( e.pointerId );	// a touch's events stay with it already; a mouse's must be held
				let d = down = { x: e.clientX, y: e.clientY, t: wallTime()*1000, id: e.pointerId, moved: false, trail: [], press: null, pressed: false };	// trail: its moves' { x, y, t }, the last PackFlingTime's (flung)
				let t = this.packThing( place ), act = t && !this.handOff() ? Commands.selfAct( t, 'pack' ) : null;
				if( act ) d.press = this.pressStart( e.clientX, e.clientY, Commands.holdOf( act ), () => { d.pressed = true; this.packCommand( act, place, { el: el, shown: null } ); } );
			} );
			// While it's dragged, what's there draws over the finger (dragAt): DragSize across while
			// letting go would take it into the hand, else as big as it would look lying where it would
			// be thrown (landingSize).
			el.addEventListener( 'pointermove', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				let d = down, far = Math.hypot( e.clientX-d.x, e.clientY-d.y ) >= 15;
				this.trailAdd( d, e.clientX, e.clientY );
				if( d.press && !this.pressDue( d.press ) && Math.hypot( e.clientX-d.x, e.clientY-d.y ) >= PressSlop ) { this.pressCancel( d.press ); d.press = null; }	// moved off: no long press
				if( far ) d.moved = true;
				if( d.pressed || !there() || !far ) { this.dragHide(); return; }	// used, nothing to drag, or a tap so far
				let t = typeof place == 'number' ? this.slots[place] : null;
				let px = this.packDrop( d, e.clientX, e.clientY ) == 'world' ? this.landingSize( e.clientX, e.clientY ) : DragSize;
				this.dragAt( t ? spriteNow(t) : place, e.clientX, e.clientY, px, e.pointerId );
			} );
			el.addEventListener( 'pointerup', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				e.preventDefault(); e.stopPropagation();
				let dx = e.clientX - down.x, dy = e.clientY - down.y, from = down, shown = this.dragFrom();
				down = null;
				this.dragHide();
				if( from.press && !this.pressDue( from.press ) ) this.pressCancel( from.press );	// let go before it filled
				if( from.pressed ) return;	// used as the ring filled
				if( Math.hypot(dx,dy) < 15 ) { this.packCommand( 'look', place, { el: el, shown: null } ); return; }	// a tap: what it is
				let way = this.packDrop( from, e.clientX, e.clientY );
				if( way == 'hand' ) this.packCommand( 'wield', place, { el: el, shown: shown }, true );	// the whole of it, flying to the hand from where it was drawn
				else if( way == 'world' && !this.flung( from, e.clientX, e.clientY ) ) this.packCommand( 'throwFromPack', place, null, false, e.clientX, e.clientY );	// one, from the chest (throwFrom)
				// else let go on what the menu draws, or swiped off over the world: it stays
			} );
			el.addEventListener( 'pointercancel', () => { if( down && down.press ) this.pressCancel( down.press ); down = null; this.dragHide(); } );
		}
		// What's in pack place place: a slot's thing, or a count's (food, gold, keys) as a thing of its count; null for an empty slot or none counted.
		packThing(place) {
			if( typeof place == 'number' ) return this.slots[place] || null;
			let n = this[ place == 'key' ? 'keys' : place ];
			return n > 0 ? { name: place, count: n, slot: null } : null;
		}
		// Where a drag from a pack place that began at from ({ x, y, t, trail }), let go at x,y now,
		// goes: 'hand' for a quick swipe within PackAngle of the way to the hand, the finger still
		// moving as it lets go (PackFling), wherever it's let go (Ken, 2 Dec 2026: "a swipe towards
		// the hand always goes to the hand"), or let go within the hand's box made generous
		// (HandDropScale, HandDropMargin); else null, let go on what the menu draws (MenuDrawn), and
		// it stays; else 'world', let go over the world, the menu's empty space too, to be thrown there.
		packDrop(from,x,y) {
			let hand = this.handEl.getBoundingClientRect(), now = wallTime()*1000;
			let cx = hand.left + hand.width/2, cy = hand.top + hand.height/2;
			let dx = x - from.x, dy = y - from.y, hx = cx - from.x, hy = cy - from.y;
			let cos = (dx*hx + dy*hy) / ( Math.hypot(dx,dy) * Math.hypot(hx,hy) );
			// The finger's speed as it lets go: from where it was PackFlingTime ago (its last move by
			// then, or where it went down) to x,y.
			let back = from;
			for( let s of from.trail ) if( now - s.t >= PackFlingTime*1000 ) back = s;
			let fling = Math.hypot( x-back.x, y-back.y ) / Math.max( 0.001, ( now - back.t )/1000 ) >= PackFling;
			if( ( now - from.t )/1000 <= PackFlick && fling && cos >= Math.cos( PackAngle*Math.PI/180 ) ) return 'hand';
			if( Math.abs( x-cx ) <= hand.width*HandDropScale/2 + HandDropMargin && Math.abs( y-cy ) <= hand.height*HandDropScale/2 + HandDropMargin ) return 'hand';
			// What the menu draws, not its box: in landscape the box (as wide as the dungeons'
			// dropdown, as tall as all its lines) covers most of the screen's left, mostly the world.
			let on = (el) => { let r = el.getBoundingClientRect(); return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
			if( on( this.menu.button ) ) return null;
			for( let el of this.menu.besideEl.children ) if( on(el) ) return null;	// settings' button, by the menu's
			if( this.menu.isOpen() ) for( let el of this.menu.items.querySelectorAll( MenuDrawn ) ) if( on(el) ) return null;
			return 'world';
		}
		// The pack's page again, if it's showing, after a change: each place's square updated where it is (packLook), so
		// a finger on one keeps its square and its gesture (Ken, 16 Dec 2026, d2: rebuilding the whole pack on every change
		// broke n17's hold on the lantern); drawn anew only when its places change (packShape: a bag taken or let go, more
		// slots or fewer).
		showPack() {
			if( !this.menu.isOpen() || this.menu.page != 'main' ) return;
			if( this.packRoot && this.packRoot.isConnected && this.packRoot.dataset.shape == this.packShape() ) this.packLook();
			else this.menu.show('main');
		}
		// Whether what's held belongs to pack place place: a count's kind, or the slot it was taken from.
		inHand(place) {
			let h = this.held;
			if( !h ) return false;
			if( typeof place == 'number' ) return h.slot === place && !this.slots[place];
			return h.name == place;
		}
		// Pack place place's thing into the hand, one of a count or a slot's pile, or, all, the whole
		// count or pile (a hold first, packGestures), flying from el, or from shown (fly's from: where
		// a drag drew it, dragFrom); what was held flies back to its place in the pack.
		takeFromPack(place,el,shown,all) {
			if( this.handOff() ) { this.handRefused( el ); return; }	// no use of the hand now (HandOffs)
			let back = this.held, backTo = null;
			if( typeof place == 'number' ) {
				let r = all ? this.fromPack(place) : this.fromPackOne(place);
				if( !r ) return;
				backTo = r.backTo;
				if( !backTo ) back = null;	// nothing went back: the hand was empty, or its pile took it
			}
			else {
				let field = place == 'key' ? 'keys' : place;
				if( this[field] == 0 ) { this.flash( el, 'rgba(230,40,40,0.9)' ); return; }
				let n = all ? this[field] : 1;
				if( back && back.name == place ) { back.count += n; back = null; }	// onto the pile in the hand
				else {
					if( back ) {
						backTo = this.packPlan( back );
						if( backTo === null || backTo == 'twice' ) { this.notice( this.noRoom(back,backTo) ); return; }
						if( backTo == 'bulky' ) { this.dropAhead( back ); back = null; backTo = null; }	// too bulky for the pack: dropped before one
						else this.stow( back, backTo );
					}
					this.held = this.thing( place, n );
				}
				this.held.slot = null;
				this[field] -= n;
			}
			this.save();
			let hand = this.handEl.getBoundingClientRect(), r = el.getBoundingClientRect();
			let size = 48;	// fly's
			// Both fly at once, each showing only when it lands: the new thing from its place to the
			// hand, and what was held from the hand to its place.
			let landHand = this.land( null );
			let landBack = back ? this.landPlan( backTo ) : null;	// backTo: packPlan's
			this.showHand();
			this.showPack();
			this.fly( spriteNow(this.held), shown || { x: r.left+r.width/2, y: r.top+r.height/2, scale: r.width/size }, hand, hand.width/size, landHand );
			if( back ) this.fly( spriteNow(back), { x: hand.left+hand.width/2, y: hand.top+hand.height/2, scale: hand.width/size }, this.packTarget( backTo[0][0] ).getBoundingClientRect(), 1, landBack );
		}
		// Something flying to pack place place (count of it), or to the hand (place null): it shows
		// there only when it lands, which the function this returns says.
		land(place,count) {
			if( place === null ) this.handLanding += 1;
			else this.landing[place] = ( this.landing[place] || 0 ) + ( typeof place == 'number' ? 1 : count );
			return () => {
				if( place === null ) { this.handLanding -= 1; this.showHand(); return; }
				this.landing[place] -= ( typeof place == 'number' ? 1 : count );
				if( !this.landing[place] ) delete this.landing[place];
				this.showPack();
			};
		}
		// land for each of a packPlan's places, one flight showing them all when it lands.
		landPlan(plan) {
			let landed = plan.map( ([place,n]) => this.land( place, n ) );
			return () => { for( let f of landed ) f(); };
		}
		// Where in the pack a thing going to place flies to: its own square while the pack is open
		// (Ken, 2 Dec 2026: "it goes to the actual pack square where it will land"), else the pack's icon.
		packTarget(place) {
			let open = this.menu.isOpen() && this.menu.page == 'main' && this.packRoot && this.packRoot.isConnected;
			return open && this.packRoot.querySelector( '[data-place="'+place+'"]' ) || this.menu.button;
		}
		// The food held, eaten (a long press on the hand: the eat act, js/commands.js), and another from the pack, if any,
		// takes its place in the hand, so presses go on eating. Full, it says so, the hand (el) flashing red.
		eatHeld(el) {
			let h = this.held;
			if( !h || h.name != 'food' ) throw new Error( 'Play.eatHeld: the hand holds '+( h ? 'a '+h.name : 'nothing' )+', no food (Commands.selfAct gives eat only for food)' );
			if( this.stomach > StomachFull-1 ) { this.flash( el, 'rgba(230,40,40,0.9)' ); this.notice( 'You\'re full' ); return; }
			this.stomach += 1;
			this.ate();
			h.count -= 1;
			if( !h.count ) {
				this.held = null;
				if( this.food > 0 ) { this.food -= 1; this.held = this.thing( 'food', 1 ); }
			}
			this.save();
			this.showHand();
			this.showPack();
		}
		// A food from the pack's count, eaten (a long press on it: the eatFromPack act). Full, or none, it says so, its
		// square (el) flashing red.
		eatFromPack(el) {
			if( this.food < 1 ) { this.flash( el, 'rgba(230,40,40,0.9)' ); this.notice( 'No food' ); return; }
			if( this.stomach > StomachFull-1 ) { this.flash( el, 'rgba(230,40,40,0.9)' ); this.notice( 'You\'re full' ); return; }
			this.stomach += 1;
			this.ate();
			this.food -= 1;
			this.save();
			this.showPack();
		}
		// What thing t is and does, in words (a tap on its place in the pack: the look act; Ken, 18 Dec 2026, c5: "it shows
		// what the item is, and moves nothing").
		tells(t) {
			let n = t.count > 1 ? t.count+' '+t.name : t.name;
			if( t.name == 'food' ) return n+': long press to eat one';
			if( t.name == 'gold' ) return t.count+' gold';
			if( t.name == 'key' ) return n+': a key opens a locked door: tap the door';
			if( Lights[t.name] ) return 'The '+t.name+', '+( t.lit ? 'lit' : 'out' )+': long press to light it or put it out, in your hand or the light slot';
			if( t.of ) return 'A '+t.name+': '+inscription( t.of );	// a memorial (Memorials)
			if( Bulky[t.name] ) return 'The '+t.name+': held, it shields you from blows ahead'+( Bulky[t.name].shield.takes < 1 ? ', taking '+Math.round( Bulky[t.name].shield.takes*100 )+'% of them' : '' )+'; too bulky for the pack, and you drop it to crawl';
			if( Treasures[t.name] ) return 'The '+t.name+': '+Treasures[t.name].says;
			if( SunModels[t.name] ) return 'The '+t.name+', '+SunModels[t.name].says+': put it down under a high ceiling and it hangs there, hoisted by day';
			if( Weapons[t.name] ) return 'The '+t.name+': it '+Weapons[t.name].says;
			if( Hurled[t.name] && Hurled[t.name].says ) return n+': '+Hurled[t.name].says;
			if( Uses[t.name] && Uses[t.name].what ) return n+': in Use mode, it can '+Uses[t.name].what;
			if( Bags[t.name] ) return 'A '+t.name+': kept in the pack, '+Bags[t.name]+' more slots';
			return n+': it has no use of its own';
		}
		// Bulky's entry for name (js/combat.js draws one held), or null: not bulky.
		bulky(name) { return Bulky[name] || null; }

		// ---------- building, with a hammer ----------
		// Ken, 8 Dec 2026: "if holding a hammer ... in use mode, and I tap a floor location, a grid of
		// buildables shows up on screen ... four stalk are always required in inventory, except chest and
		// barrel require six. lacking enough stalk, the thing to be built still draws, but faded and gray.
		// the 3d rendering of each thing is a bit tilted so we can see its top and left side. anything that
		// can not be built due to circumstance shows red. for example, a door requires a two high space, and
		// a solid block below. most containers require a one high space and solid block below." What's built,
		// and of how many stalk planks, is js/dataBlocks.js's Buildables (buildCells: its cells, turned).
		// The hammer tapped on a floor's top (Uses.hammer), hit the block under: the grid of what can be
		// built on it, facing one (building; showBuild). Elsewhere, it says where to tap.
		buildMenu(hit,x,y) {
			if( !hit.n || hit.n[2] != 1 ) { this.miss(x,y); this.notice( 'Tap the floor where it should stand' ); return; }
			let at = [ hit.x, hit.y, hit.z+1 ], b = this.body, dx = b.pos.x - (at[0]+0.5), dy = b.pos.y - (at[1]+0.5);
			let side = Math.abs( dx ) > Math.abs( dy ) ? ( dx < 0 ? 'LEFT' : 'RIGHT' ) : ( dy < 0 ? 'FRONT' : 'BACK' );	// its front toward one
			this.closeBuild();
			this.building = { at: at, side: side, shapes: {} };
			this.showBuild();
		}
		// Whether name can be built where the grid was opened (building), and why not: { cells: world
		// [x,y,z,block], can: 'yes', 'planks' (one carries too few: drawn faded and grey) or 'room' (no room
		// for it there: red), why: what to tell }. Room: each of its cells open air (no fluid), none where one
		// stands, and under each lowest one a solid block to stand on.
		buildState(name) {
			let k = Buildables[name], { at, side } = this.building, w = this.world;
			let cells = buildCells( name, side ).map( ([dx,dy,dz,id]) => [ at[0]+dx, at[1]+dy, at[2]+dz, BlockType[id] ] );
			let mine = new Set( cells.map( c => c[0]+','+c[1]+','+c[2] ) ), b = this.body, hw = b.halfWidth();
			for( let [x,y,z] of cells ) {
				if( !w.inside( x, y, z ) ) return { cells: cells, can: 'room', why: 'No room for a '+name+' there' };
				let here = w.getBlock( x, y, z );
				if( !here.passable || here.isFluid || here.door ) return { cells: cells, can: 'room', why: 'No room for a '+name+' there: it needs '+( k.tall || cells.length > 1 ? 'that much' : 'a block\'s' )+' open space' };
				if( x+1 > b.pos.x-hw && x < b.pos.x+hw && y+1 > b.pos.y-hw && y < b.pos.y+hw && z+1 > b.pos.z && z < b.pos.z+b.getHeadHeight() ) return { cells: cells, can: 'room', why: 'You\'re standing where the '+name+' would be' };
				if( mine.has( x+','+y+','+(z-1) ) ) continue;
				let under = w.inside( x, y, z-1 ) ? w.getBlock( x, y, z-1 ) : null;
				if( !under || under.passable || under.isFluid || !under.fillsCell && under.indent[1] < 1 ) return { cells: cells, can: 'room', why: 'A '+name+' needs solid floor under it' };
			}
			let have = this.carriedCount( 'stalk plank' );
			if( have < k.planks ) return { cells: cells, can: 'planks', why: 'A '+name+' takes '+k.planks+' stalk planks; you have '+have };
			return { cells: cells, can: 'yes', why: null };
		}
		// How many of name one carries, in the hand and the pack.
		carriedCount(name) {
			let n = 0;
			for( let t of this.carried() ) if( t.name == name ) n += t.count;
			return n;
		}
		// n of name taken from what one carries, the hand's first; a loud error if one hasn't that many.
		spendCarried(name,n) {
			if( this.carriedCount( name ) < n ) throw new Error( 'Play.spendCarried: '+n+' '+name+' wanted, '+this.carriedCount( name )+' carried; its caller checks first' );
			for( let t of [ this.held ].concat( this.slots ) ) {
				if( !n || !t || t.name != name ) continue;
				let k = Math.min( n, t.count );
				t.count -= k; n -= k;
				if( t.count ) continue;
				if( t === this.held ) this.held = null;
				else this.slots[ this.slots.indexOf( t ) ] = null;
			}
			this.showHand(); this.showPack();
		}
		// Name built where the grid was opened, if it can be (buildState); else it says why, the grid
		// staying open. Built, its planks spent, the grid shut; a container built is empty (emptied).
		build(name) {
			let st = this.buildState( name );
			if( st.can != 'yes' ) { this.notice( st.why ); return false; }
			this.spendCarried( 'stalk plank', Buildables[name].planks );
			let g = this.carving.grid;
			for( let [x,y,z,block] of st.cells ) {
				this.world.setBlock( x, y, z, block );
				if( Containers[block.id] ) this.emptied[ (x+g.x0)+','+(y+g.y0)+','+(z+g.z0) ] = true;
			}
			this.closeBuild();
			this.save();
			this.notice( 'Built a '+name+', of '+Buildables[name].planks+' stalk planks' );
			return true;
		}
		// The grid of buildables (#playBuild): a cell each, its name and planks under where it's drawn
		// (drawBuild), red or faded as buildState says; a tap on one builds it, a tap off them shuts it.
		showBuild() {
			let el = this.buildEl;
			el.textContent = '';
			let grid = document.createElement('div');
			grid.id = 'playBuildGrid';
			for( let name in Buildables ) {
				let st = this.buildState( name ), cell = document.createElement('div');
				cell.className = 'playBuildCell '+st.can;
				cell.dataset.name = name;
				let label = document.createElement('div');
				label.className = 'playBuildLabel';
				label.textContent = name+' · '+Buildables[name].planks;
				cell.appendChild( label );
				cell.addEventListener( 'pointerup', (e) => { e.preventDefault(); e.stopPropagation(); this.build( name ); } );
				grid.appendChild( cell );
			}
			el.appendChild( grid );
			el.style.display = 'block';
		}
		closeBuild() {
			let k = this.building;
			if( !k ) return;
			for( let name in k.shapes ) this.render.freeShape( k.shapes[name] );
			this.building = null;
			this.buildEl.style.display = 'none';
			this.buildEl.textContent = '';
		}
		// The grid's things, in 3D, each over its cell, tilted to show its top and its left side, lit
		// evenly; faded and grey lacking planks, red with no room there (buildState). From js/combat.js,
		// drawHeld, over everything.
		drawBuild(r) {
			let k = this.building, c = r.canvas, box = c.getBoundingClientRect();
			let D = 2, tan = Math.tan( r.fov*Math.PI/360 ), H = box.height, W = box.width;
			let m = this.buildMatrix || ( this.buildMatrix = mat4.create() );
			for( let cell of this.buildEl.querySelectorAll( '.playBuildCell' ) ) {
				let name = cell.dataset.name, st = this.buildState( name ), q = cell.getBoundingClientRect();
				let lo = [ Infinity, Infinity, Infinity ], hi = [ -Infinity, -Infinity, -Infinity ];
				for( let p of st.cells ) for( let i=0 ; i<3 ; ++i ) { lo[i] = Math.min( lo[i], p[i] ); hi[i] = Math.max( hi[i], p[i]+1 ); }
				let shape = k.shapes[name] || ( k.shapes[name] = r.shapeBuffers( this.world, st.cells, true ) );
				let cx = q.left + q.width/2 - box.left, cy = q.top + q.height*0.45 - box.top;
				let ex = ( cx/W*2 - 1 )*tan*(W/H)*D, ey = ( 1 - cy/H*2 )*tan*D;
				let big = Math.max( hi[0]-lo[0], hi[1]-lo[1], hi[2]-lo[2] ), size = q.height*0.62/H*2*tan*D/big;
				mat4.inverse( r.viewMatrix, m );
				mat4.translate( m, [ ex, ey, -D ] );
				mat4.rotate( m, -Math.PI/2 + BuildTilt.top, [ 1, 0, 0 ] );	// its up the eye's up, its top tipped toward one
				mat4.rotate( m, BuildTilt.left, [ 0, 0, 1 ] );					// turned to show its left side
				mat4.scale( m, [ size, size, size ] );
				mat4.translate( m, [ -(lo[0]+hi[0])/2, -(lo[1]+hi[1])/2, -(lo[2]+hi[2])/2 ] );
				let look = BuildLooks[ st.can ];
				r.drawShapeAt( shape, m, look.tint, look.alpha );
			}
		}
		// Light t (Lights), held or in the light slot, lit or put out.
		lightToggle(t) {
			if( t !== this.held && t !== this.slots[LightSlot] ) throw new Error( 'Play.lightToggle: the '+t.name+' is neither held nor in the light slot; in the pack a light only burns there (packGestures says so first)' );
			// Its flame under water, it won't light (douseInWater).
			let b = this.body, fl = Lights[t.name].flame;
			if( !t.lit && fl !== null && this.world.fluidOver( b.pos.x, b.pos.y, b.pos.z + b.getEyeHeight() ) ) { this.notice( 'The '+t.name+' won\'t light under water' ); return; }
			t.lit = !t.lit;
			this.save();
			this.showHand();
			// Its square shown lit or out where it is (showPack keeps the squares): the finger still on it (a long hold,
			// packGestures) keeps its square, so letting go is still that hold's and does nothing more (Ken, 15 Dec 2026,
			// n17: "holding my finger on the lantern in the lantern slot does turn it on, but it also moves it to my hand").
			this.showPack();
			this.notice( 'The '+t.name+( t.lit ? ' is lit' : ' is out' ) );
		}
		// Where all of thing t would go in the pack: [ [place, how many] ... ],
		// each place 'food', 'gold', 'key' or a slot's number; null if there's no room for all of it
		// (none goes, then), 'twice' for a second bag. A thing that piles (PileMax) goes onto the piles
		// of it in the slots first, each up to its limit (Ken, 2 Dec 2026: "piled up to 20"), then into
		// free slots, the one it was last kept in first, a full pile each. 'bulky' for a thing too bulky
		// for the pack (Bulky: a door), which is dropped before one instead (dropAhead; Ken, 8 Dec 2026:
		// "any time a bulk item would go in your pack, it simply is dropped just ahead of you").
		packPlan(t) {
			if( Bulky[t.name] ) return 'bulky';
			if( t.name == 'gold' ) return [ [ 'gold', t.count ] ];
			if( t.name == 'key' ) return [ [ 'key', t.count ] ];
			if( t.name == 'food' ) return this.food + t.count <= FoodMax ? [ [ 'food', t.count ] ] : null;
			if( Bags[t.name] && this.carried().some( s => s !== t && s.name == t.name ) ) return 'twice';	// one of each bag, in the hand or the pack
			if( Lights[t.name] && !this.slots[LightSlot] && t.count == 1 ) return [ [ LightSlot, 1 ] ];	// a light to the light slot first
			if( Bags[t.name] ) return [ [ this.bagPlace(), 1 ] ];	// a bag to its place, after any there (BagSlots)
			let cap = this.capacity(), max = pileMax(t.name), left = t.count, plan = [];
			let empty = (i) => !this.slots[i];
			for( let i=0 ; i<cap && left ; ++i ) {
				let s = this.slots[i];
				if( empty(i) || s.name != t.name || s.count >= max ) continue;
				let n = Math.min( left, max - s.count );
				plan.push( [ i, n ] );
				left -= n;
			}
			let frees = [];
			if( t.slot !== null && t.slot < cap && empty(t.slot) ) frees.push( t.slot );
			for( let i=0 ; i<cap ; ++i ) if( empty(i) && i !== t.slot ) frees.push(i);
			for( let i of frees ) {
				if( !left ) break;
				let n = Math.min( left, max );
				plan.push( [ i, n ] );
				left -= n;
			}
			return left ? null : plan;
		}
		// The first of the bags' places that's empty (BagSlots): one for each bag, one of each carried, so
		// one is free for a bag not carried; a loud error if not.
		bagPlace() {
			let i = BagSlots.find( j => !this.slots[j] );
			if( i === undefined ) throw new Error( 'Play.bagPlace: every bag\'s place is full ('+BagSlots.map( j => this.slots[j].name ).join(', ')+'), yet a bag goes in: one of each at most (packPlan says twice first)' );
			return i;
		}
		// Where thing t would go first in the pack (packPlan): a place, or null or 'twice'.
		packPlace(t) {
			let plan = this.packPlan( t );
			return plan === null || plan == 'twice' || plan == 'bulky' ? plan : plan[0][0];
		}
		// Why a thing can't go in the pack (packPlan's null, 'twice' or 'bulky'), or be taken at all (no use
		// of the hand: HandOffs).
		noRoom(t,place) {
			if( this.handOff() ) return HandOffs[ this.handOff() ].says;
			if( place == 'twice' ) return 'You carry a '+t.name+' already: one at most';
			if( place == 'bulky' ) return 'The '+t.name+' is too bulky for the pack';
			return t.name == 'food' ? 'The pack holds '+FoodMax+' food' : 'The pack is full';
		}
		// Thing t into the pack as packPlan planned: the counts, onto a slot's pile, or into a free slot
		// (t itself if all of it goes there, else a new pile).
		stow(t,plan) {
			for( let [place,n] of plan ) {
				if( place == 'gold' ) this.gold += n;
				else if( place == 'key' ) this.keys += n;
				else if( place == 'food' ) this.food += n;
				else if( this.slots[place] ) this.slots[place].count += n;
				else if( n == t.count ) { t.slot = place; t.at = null; this.slots[place] = t; }
				else this.slots[place] = this.thing( t.name, n, null, place );
				if( typeof place == 'number' && place != LightSlot && this.slots[place].lit ) this.slots[place].lit = false;	// a light in an ordinary slot is out (Lights)
			}
		}
		// What's held, into the pack: it flies there, from the hand, or from shown (fly's from: where
		// a drag drew it, dragFrom).
		toPack(shown) {
			let t = this.held, plan = this.packPlan(t);
			if( plan == 'bulky' ) { this.held = null; this.showHand(); this.dropAhead( t ); this.save(); this.notice( this.noRoom(t,plan)+': you set it down' ); return; }
			if( plan === null || plan == 'twice' ) { this.notice( this.noRoom(t,plan) ); return; }
			let hand = this.handEl.getBoundingClientRect(), to = this.packTarget( plan[0][0] );
			this.held = null;
			this.showHand();
			this.stow( t, plan );
			this.save();
			let landed = this.landPlan( plan );
			this.showPack();
			this.fly( spriteNow(t), shown || { x: hand.left+hand.width/2, y: hand.top+hand.height/2, scale: 1 }, to.getBoundingClientRect(), to === this.menu.button ? 0.6 : 1, landed );
		}
		// Slot i's thing into the hand; what was held goes back to the slot it was last kept in, or
		// the first free, or onto a pile of it (packPlan). { backTo: packPlan's, where what was held
		// went }, or null if nothing moved. The caller
		// shows the change (take).
		fromPack(i) {
			let t = this.unslot(i);
			if( !t ) return null;
			let back = this.held, plan = back ? this.packPlan( back ) : null;
			if( back && ( plan === null || plan == 'twice' ) ) { this.slots[i] = t; this.notice( this.noRoom(back,plan) ); return null; }
			if( plan == 'bulky' ) { this.dropAhead( back ); plan = null; }	// too bulky for the pack: dropped before one
			else if( back ) this.stow( back, plan );
			this.held = t;
			return { backTo: plan };
		}
		// Slot i's thing, all of it, out of its slot, which is left empty; null, saying why, if it
		// can't come out. A bag out of its slot takes its slots with it: what's in them moves to free
		// slots first.
		unslot(i) {
			let t = this.slots[i];
			if( !t ) return null;
			let moves = [];
			if( Bags[t.name] ) {
				let left = this.slots.slice(), cap;
				left[i] = null;
				cap = this.capacity( left );
				let free = [];
				for( let j=0 ; j<cap ; ++j ) if( !left[j] ) free.push(j);
				for( let j=cap ; j<SlotsMax ; ++j ) {
					if( !left[j] ) continue;
					if( !free.length ) { this.notice( 'The '+t.name+'\'s slots aren\'t empty, and nowhere else is' ); return null; }
					moves.push( [ j, free.shift() ] );
				}
			}
			for( let [from,to] of moves ) { this.slots[to] = this.slots[from]; this.slots[to].slot = to; this.slots[from] = null; }
			this.slots[i] = null;
			// A bag's place emptied: the bags after it move up, so they stay in the order they came (BagSlots).
			if( BagSlots.includes( i ) ) {
				let bags = BagSlots.map( j => this.slots[j] ).filter( b => b );
				BagSlots.forEach( (j,k) => { this.slots[j] = bags[k] || null; if( bags[k] ) bags[k].slot = j; } );
			}
			return t;
		}
		// One of slot i's pile into the hand (Ken, 2 Dec 2026: "when we throw food for an animal, we
		// need only one"): onto the hand's pile of it while that has room (pileMax), else the hand's
		// thing goes back to the pack as fromPack's does. A pile of one is the whole thing (fromPack).
		// { backTo } as fromPack's, or null if nothing moved.
		fromPackOne(i) {
			let t = this.slots[i];
			if( !t ) return null;
			if( t.count == 1 ) return this.fromPack(i);
			let back = this.held;
			if( back && back.name == t.name ) {
				if( back.count >= pileMax(t.name) ) { this.notice( 'Your hand holds '+back.count+' '+t.name+', all it piles to' ); return null; }
				back.count += 1;
				t.count -= 1;
				return { backTo: null };
			}
			let plan = back ? this.packPlan( back ) : null;
			if( back && ( plan === null || plan == 'twice' ) ) { this.notice( this.noRoom(back,plan) ); return null; }
			if( plan == 'bulky' ) { this.dropAhead( back ); plan = null; }	// too bulky for the pack: dropped before one
			else if( back ) this.stow( back, plan );
			t.count -= 1;
			this.held = this.thing( t.name, 1, null, i );
			return { backTo: plan };
		}
		// Pack place place's thing thrown to where the screen point x,y shows (throwLanding), from the
		// body's chest (throwFrom), as the hand's throw: one of a count or a slot's pile, or, all, the
		// whole count or pile (a hold first, packGestures; Ken, 2 Dec 2026: "pack drags can drop in
		// the world as well").
		throwFromPack(place,x,y,all) {
			this.throwAimed = null;	// throwLanding says, if its ray met a block
			let p = this.throwLanding(x,y), aim = this.throwAimed, t;
			if( typeof place == 'number' ) {
				let s = this.slots[place];
				if( !s ) return;
				if( all || s.count == 1 ) { t = this.unslot(place); if( !t ) return; }
				else { s.count -= 1; t = this.thing( s.name, 1, null, place ); }
			}
			else {
				let field = place == 'key' ? 'keys' : place;
				if( this[field] == 0 ) return;
				let n = all ? this[field] : 1;
				this[field] -= n;
				t = this.thing( place, n );
			}
			this.launch( t, p, aim );
			this.showPack();
		}

		// ---------- the view ----------
		// The ray under the canvas point x,y (CSS px): [ eye, unit direction ].
		rayAt(x,y) {
			let r = this.render, c = r.canvas;
			let m = mat4.create();
			mat4.multiply( r.projMatrix, r.viewMatrix, m );
			mat4.inverse( m );
			let nx = x / c.clientWidth * 2 - 1, ny = 1 - y / c.clientHeight * 2;
			let un = (z) => { let v = mat4.multiplyVec4( m, [ nx, ny, z, 1 ], [0,0,0,0] ); return [ v[0]/v[3], v[1]/v[3], v[2]/v[3] ]; };
			let a = un(-1), b = un(1);
			let d = [ b[0]-a[0], b[1]-a[1], b[2]-a[2] ];
			let len = Math.hypot( ...d );
			return [ r.camPos.slice(), d.map( v => v/len ) ];
		}
		// Where the world point p shows on the canvas, in CSS px, and how many px a metre is there;
		// null if it's behind the eye.
		toScreen(p) {
			let r = this.render, c = r.canvas;
			if( !c ) return null;	// no screen: a Test Box run in Node (tools/box.js), which draws nothing
			let v = mat4.multiplyVec4( r.viewMatrix, [ p[0], p[1], p[2], 1 ], [0,0,0,0] );
			let q = mat4.multiplyVec4( r.projMatrix, v, [0,0,0,0] );
			if( q[3] <= 0 ) return null;
			let perMetre = c.clientHeight / ( 2 * q[3] * Math.tan( r.fov*Math.PI/360 ) );
			return { x: (q[0]/q[3]+1)/2*c.clientWidth, y: (1-q[1]/q[3])/2*c.clientHeight, perMetre: perMetre };
		}
		// A thing's middle, where it's drawn now.
		middle(t,time) {
			if( !Number.isFinite( t.phase ) ) throw new Error( 'Play.middle: a '+t.name+' has no bob phase ('+t.phase+'), so it would draw nowhere; make things with Play.thing, which gives one' );
			if( t.pose && !t.flight ) return t.pose.c;	// lodged in a block, still (lodge)
			if( !t.flight && Lights[t.name] ) return [ t.at[0], t.at[1], t.at[2] + ThingSize/2 ];	// a light lying, drawn as its model (drawShapes), still, its middle a tap meets
			if( t.flight ) {
				let p = this.flying( t.flight, time );
				if( p ) return p;
			}
			return [ t.at[0], t.at[1], t.at[2] + ( ThingHover + ThingSize/2 + ThingBob*Math.sin( time*2 + t.phase ) )*this.fitOf(t) ];
		}
		// How big a thing draws now, m across: ThingSize lying about; thrown, ThrowStartScale of it
		// as it leaves the chest, growing evenly with the arc's time to ThingSize as the arc ends,
		// and so through any drop after a wall (Ken, 2 Dec 2026, h1 b), so it lands with no pop.
		// On a shelf, ThingSize scaled to fit (fitOf), growing toward that in flight to land on it.
		sizeOf(t,time) {
			let f = t.flight;
			if( !f ) return ThingSize*this.fitOf(t);
			// A throw stopped as it left (a wall at the chest: no time in the air) has nothing to grow over.
			let k = f.seconds > 0 ? Math.min( 1, Math.max( 0, (time - f.t0)/f.seconds ) ) : 1;
			return ThingSize * ( ThrowStartScale + (this.fitAt( f.rest )-ThrowStartScale)*k );
		}
		// How much smaller a thing lying at at is drawn, to fit the gap over what it rests on: 1 but in a
		// block things rest in (rests: a bookcase's shelves), there the gap to the part over it, or to the
		// cell's top, over ThingTall, at most 1.
		fitAt(at) {
			let x = Math.floor(at[0]), y = Math.floor(at[1]), z = Math.floor(at[2]), b = this.world.getBlock( x, y, z );
			if( !b.rests ) return 1;
			let fx = at[0]-x, fy = at[1]-y, fz = at[2]-z, over = 1;
			for( let p of b.parts ) {
				let [z0,,x0,x1,y0,y1] = p.indent;
				if( fx >= x0 && fx <= x1 && fy >= y0 && fy <= y1 && z0 >= fz - 1e-6 && z0 < over ) over = z0;
			}
			return Math.min( 1, ( over - fz )/ThingTall );
		}
		// fitAt where thing t lies, kept while it lies there (its at the same).
		fitOf(t) {
			if( t.fitFor !== t.at ) { t.fitFor = t.at; t.fit = t.at ? this.fitAt( t.at ) : 1; }
			return t.fit;
		}
		// Flies sprite from { x, y, scale } (CSS px) to the middle of the rect to, at scale toScale;
		// then done().
		fly(sprite,from,to,toScale,done) {
			let size = 48;
			let el = document.createElement('div');
			el.className = 'playFly';
			el.style.backgroundImage = 'url('+spriteURL(sprite)+')';
			el.style.width = el.style.height = size+'px';
			document.body.appendChild(el);
			let at = (x,y,k) => 'translate('+(x-size/2)+'px,'+(y-size/2)+'px) scale('+k+')';
			let a = el.animate( [ { transform: at(from.x,from.y,from.scale) }, { transform: at( to.left+to.width/2, to.top+to.height/2, toScale ) } ],
				{ duration: FlySeconds*1000, easing: 'ease-in', fill: 'forwards' } );
			a.onfinish = () => { el.remove(); done(); };
		}
		// Where a flight from world point p starts (fly's from): where p shows, at the size a thing is
		// there. Where it can't show (behind the eye, or no screen at all: a Test Box run in Node,
		// tools/box.js), at the hand's lower left, only so the flight has somewhere to start.
		flyFrom(p) {
			let s = this.toScreen(p), box = this.handEl.getBoundingClientRect();
			return s ? { x: s.x, y: s.y, scale: Math.max( 0.05, s.perMetre*ThingSize/48 ) } : { x: box.left, y: box.bottom, scale: 1 };
		}
		// Flies sprite from where world point p shows, at the size a thing is there, to the hand.
		flyToHand(sprite,p,done) {
			this.fly( sprite, this.flyFrom(p), this.handEl.getBoundingClientRect(), 1, done );
		}

		// ---------- taps on the world ----------
		// A tap on the canvas at x,y (CSS px).
		// What a control does, as the verb it runs (js/verbs.js; Ken, 13 Dec 2026: "vox's verbs as controls. some of
		// those then execute verbs, like Take, or Mine (a block), or Attack, or Jump"): name, the verb, community's or
		// vox's own (Verbs.controllable: never one vox can't do); fn, its work here. Logged (logVerb) unless fn says
		// it did nothing (false: a tap that pressed no lift's button). Returns what fn returns.
		act(name,fn) {
			Verbs.controllable( name );
			let r = fn();
			if( r !== false ) this.logVerb( name, null );
			return r;
		}
		// Verb name done by the player, its arguments (by ids: Verbs.call; null, a control's), at the game's time:
		// the last VerbLogMax kept in play.verbLog, as community's world.verbLog keeps what verbs did.
		logVerb(name,args) {
			this.verbLog.push( { verb: name, who: 'player', args: args, at: gameTime() } );
			if( this.verbLog.length > VerbLogMax ) this.verbLog.shift();
		}
		// A tap on the world at screen x,y: a command (js/commands.js), from what's tapped (its row's gestures), or in Use
		// mode what's held applied there.
		tap(x,y) {
			if( this.eatsTap() ) return;	// the tap that ended a close look (endRead)
			this.tapAt = [x,y];		// where a leap that can't go shows its miss (leapToward)
			Commands.world( this, this.useMode ? 'use' : 'tap', x, y );
		}
		// A lamp held a second (hold; Ken, 14 Dec 2026: "turning world lights on and off is now a long press"), or
		// touched by a lit light in Use mode (kindle): lit, put out (snuffsTo); out, lit again (relightsTo).
		// world.setBlock lights the flood round it again, and its flames follow (js/flame.js).
		lampTap(hit) {
			let b = hit.block, to = b.snuffsTo || b.relightsTo;
			if( !to ) throw new Error( 'Play.lampTap: a '+b.id+' has a tapBox but neither snuffsTo nor relightsTo (js/oilLights.js, Lamps)' );
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType[to] );
			this.gas.placed( hit.x, hit.y, hit.z );	// a burning gas pipe put out leaks; lit, it stops (js/gas.js)
			this.notice( ( b.snuffsTo ? 'You put out the ' : 'You light the ' )+b.lampName+( BlockType[to].leaks > 0 ? ': marsh gas hisses out' : '' ) );
		}
		// A long hold on the world (Ken, 14 Dec 2026: "turning world lights on and off is now a long press, one second
		// should do it"; d3: "it is more important to just be consistent so it is long hold on anything to light or
		// unlight it"; js/touchControls.js and js/controls.js, HoldTime): the light lying nearest on the ray in reach
		// (thingToggle), else the lamp, vent or oil it meets in reach (HoldReach blocks): lit, put out; out, lit,
		// oil only with air over it, by hand: no flame need be carried (Ken, 14 Dec 2026, d2). Nothing there, it says so.
		hold(x,y) {
			if( this.building || this.handOff() ) return;	// the hammer's grid, or no use of the hand now (HandOffs): a hold is nothing
			this.tapAt = [x,y];
			Commands.world( this, 'press', x, y );
		}
		// A lamp, vent or oil held (hold: js/commands.js, tendBlock), in reach: lit, put out.
		tendBlock(hit,x,y) {
			if( hit.block.snuffsTo || hit.block.relightsTo ) { this.lampTap( hit ); return; }
			if( hit.block.dousesTo ) { this.fire.douse( hit.x, hit.y, hit.z ); this.notice( 'Put out' ); return; }
			if( !this.fire.light( hit.x, hit.y, hit.z ) ) { this.miss(x,y); this.notice( 'No air over it to burn in' ); return; }
			this.notice( 'Alight' );
		}
		// A close look at a written face (Ken, 15 Dec 2026: "when you tap one the camera zooms in and you can get a pretty
		// close up view and read it. the moment you touch the screen it [zooms] back out ... and the game doesn't stop"): a
		// stele's, its face in the tapped block's reads (js/dataPieces.js, readsOf). One of the Tactics (js/tactics.js),
		// the same each time for the same face, by where it is; written on the face while the camera is close
		// (InscriptionDraw). Only the camera moves (readView); one's body stays, and the game goes on.
		readAt(hit) {
			let f = hit.block.reads;
			let lo = [ hit.x + f.lo[0], hit.y + f.lo[1], hit.z + f.lo[2] ], hi = [ hit.x + f.hi[0], hit.y + f.hi[1], hit.z + f.hi[2] ];
			let c = [ ( lo[0]+hi[0] )/2, ( lo[1]+hi[1] )/2, ( lo[2]+hi[2] )/2 ], n = f.out;
			let q = lo.map( v => Math.round( v*16 ) );
			let h = Math.imul( q[0], 73856093 ) ^ Math.imul( q[1], 19349663 ) ^ Math.imul( q[2], 83492791 );
			h = Math.imul( h ^ ( h >>> 15 ), 2246822507 ) >>> 0;
			let tactic = Tactics[ h % Tactics.length ];
			// Back from the face far enough that it fills CloseLook.fills of the screen's height (or its width, on a
			// narrow screen), closer where something stands in the way.
			let half = Math.tan( ( this.render.fov || ReadFov )*Math.PI/360 ), aspect = this.render.canvas ? this.render.canvas.clientWidth/this.render.canvas.clientHeight : 1;
			let back = Math.max( f.high/CloseLook.fills/2/half, f.wide/CloseLook.fills/2/( half*aspect ) );
			// Out from the face, in short steps, to the first cell (not the tapped piece's own) one couldn't stand in, whole.
			for( let t = CloseLook.step ; t <= back + CloseLook.clear ; t += CloseLook.step ) {
				let x = Math.floor( c[0] + n[0]*t ), y = Math.floor( c[1] + n[1]*t ), z = Math.floor( c[2] ), b = this.world.getBlock( x, y, z );
				if( b.reads || b.passable || b.isFluid ) continue;
				back = Math.max( CloseLook.near, Math.min( back, t - CloseLook.step - CloseLook.clear ) );
				break;
			}
			this.reading = { tactic: tactic, world: this.world, c: c, n: n, wide: f.wide, high: f.high,
				eye: [ c[0] + n[0]*back, c[1] + n[1]*back, c[2] ], yaw: Math.atan2( -n[0], -n[1] ),
				t0: wallTime(), endAt: null, from: 0, f: 0 };
			return tactic;
		}
		// The close look ends (any touch, click or key: index.html; a blow: hurt): the camera goes back to one's eyes.
		// pointer: a touch or click ended it, so the tap it makes does nothing more (eatsTap).
		endRead(pointer) {
			let r = this.reading;
			if( !r || r.endAt !== null ) return;
			r.endAt = wallTime(); r.from = r.f;
			if( pointer ) this.readAte = true;
		}
		// The tap that ended a close look: it does nothing more (index.html, tapWorld; tap). Its touch's end clears it
		// (index.html), so a drag that ended a look eats no later tap.
		eatsTap() {
			if( !this.readAte ) return false;
			this.readAte = false;
			return true;
		}
		// The camera for a frame (index.html, drawGame): eye (a Vector, moved) and angles as one's own, carried toward the
		// close look's (readAt) as it eases in over CloseLook.in s of the wall's time, back over CloseLook.out once it
		// ends. Returns the angles to draw with.
		readView(eye,angles) {
			let r = this.reading;
			if( !r ) return angles;
			if( r.world !== this.world ) { this.reading = null; return angles; }	// gone to another area
			let now = wallTime(), f;
			if( r.endAt === null ) f = Math.min( 1, ( now - r.t0 )/CloseLook.in );
			else {
				f = r.from * ( 1 - ( now - r.endAt )/CloseLook.out );
				if( f <= 0 ) { this.reading = null; return angles; }
			}
			r.f = f;
			let e = f*f*( 3 - 2*f );	// eased
			eye.x += ( r.eye[0] - eye.x )*e; eye.y += ( r.eye[1] - eye.y )*e; eye.z += ( r.eye[2] - eye.z )*e;
			let yaw = r.yaw - angles[1];
			yaw -= Math.round( yaw/( 2*Math.PI ) )*2*Math.PI;	// the short way round
			let a = this.readAngles || ( this.readAngles = [ 0, 0, 0 ] );
			a[0] = angles[0]*( 1 - e ); a[1] = angles[1] + yaw*e; a[2] = angles[2]*( 1 - e );
			return a;
		}
		// A light lying about, held a second (hold): lit, put out, its glow gone; out, lit where it lies (glowOn: not in water).
		thingToggle(t) {
			if( t.lit ) { this.glowOff( t ); t.lit = false; this.notice( 'The '+t.name+' is out' ); }
			else {
				t.lit = true;
				this.glowOn( t );
				if( t.lit ) this.notice( 'The '+t.name+' is lit' );
			}
			this.save();
		}
		// Whether block hit is the one the body stands on, on the ground: under its middle, its top at its feet.
		onOwnBlock(hit) {
			let b = this.body;
			if( !b.onGround || b.climb || b.inFluid || b.collide === false ) return false;
			return hit.x == Math.floor(b.pos.x) && hit.y == Math.floor(b.pos.y) && hit.z == Math.floor( b.pos.z + 0.01 ) - 1;
		}
		// The rocks in the sack hit (SackRocks), a thing, or null: the same sack the same each game, by where it stands.
		sackRocks(hit) {
			let g = this.carving.grid, x = hit.x+g.x0, y = hit.y+g.y0, z = hit.z+g.z0;
			if( CarveParts.hash100( x, y, z+5711 ) >= SackRocks.pct ) return null;
			return this.thing( 'rock', SackRocks.least + CarveParts.hash100( x, y, z+6029 ) % ( SackRocks.most - SackRocks.least + 1 ) );
		}
		// The empty flasks in the sack hit (SackFlasks), a thing, or null, as sackRocks.
		sackFlasks(hit) {
			let g = this.carving.grid, x = hit.x+g.x0, y = hit.y+g.y0, z = hit.z+g.z0;
			if( CarveParts.hash100( x, y, z+8311 ) >= SackFlasks.pct ) return null;
			return this.thing( 'empty flask', SackFlasks.least + CarveParts.hash100( x, y, z+9203 ) % ( SackFlasks.most - SackFlasks.least + 1 ) );
		}
		sackHasFood(hit) {
			let g = this.carving.grid;
			return CarveParts.hash100( hit.x+g.x0, hit.y+g.y0, hit.z+g.z0+7919 ) < SackFood;
		}
		// Whether the crate at world block x,y,z holds dead flesh (CrateFlesh), the same crate the same
		// each game, by where it stands; a ghoul smells it there (js/entities.js).
		crateHasFlesh(x,y,z) {
			let g = this.carving.grid, key = (x+g.x0)+','+(y+g.y0)+','+(z+g.z0);
			if( this.carving.fleshIn && key in this.carving.fleshIn ) return this.carving.fleshIn[key];	// a Test Box says (js/box.js)
			return CarveParts.hash100( x+g.x0, y+g.y0, z+g.z0+15485 ) < CrateFlesh;
		}
		// Whether the crate at world block x,y,z holds honey (CrateHoney), as crateHasFlesh; flesh first.
		crateHasHoney(x,y,z) {
			let g = this.carving.grid, key = (x+g.x0)+','+(y+g.y0)+','+(z+g.z0);
			if( this.carving.honeyIn && key in this.carving.honeyIn ) return this.carving.honeyIn[key];	// a Test Box says (js/box.js); genuinely optional: only a box's carving says
			return !this.crateHasFlesh( x, y, z ) && CarveParts.hash100( x+g.x0, y+g.y0, z+g.z0+52361 ) < CrateHoney;
		}
		// What a crate at world block x,y,z holds that an entity may smell (js/entities.js, crates: a ghoul's
		// dead flesh, a bear's honey) and one finds in it in place of gold; null, gold.
		crateSmells(x,y,z) {
			return this.crateHasFlesh( x, y, z ) ? 'dead flesh' : this.crateHasHoney( x, y, z ) ? 'honey' : null;
		}
		// What the chest hit holds (Containers): its treasure (chestTreasures), or, past them, its level's gold.
		chestHolds(hit) {
			let g = this.carving.grid, name = this.treasureAt[ (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+g.z0) ];
			if( !name ) throw new Error( 'Play: a chest at ('+hit.x+','+hit.y+','+hit.z+') that the carving didn\'t make (chestTreasures)' );
			return name == 'gold' ? this.goldFind( hit ) : this.thing( name, 1 );
		}
		// The gold found at block hit (a chest's past its treasures, a crate's, a bone pile's): its level's
		// (levelOf), or, SaltForGold of the time, as much salt instead; the same place the same each game.
		// A Test Box finds gold unless it says salt: 0..100, its share (js/box.js; genuinely optional).
		goldFind(hit) {
			let g = this.carving.grid, n = this.levelOf( hit.z ), boxed = this.carving.boxed;
			let pct = boxed ? ( boxed.salt === undefined ? 0 : boxed.salt ) : SaltForGold;
			let salt = CarveParts.hash100( hit.x+g.x0, hit.y+g.y0, hit.z+g.z0+61331 ) < pct;
			return this.thing( salt ? 'salt' : 'gold', n );
		}
		// A bone pile searched (Ken, 1 Dec 2026): the level's gold half the time (BoneGold), the same
		// pile the same each game, or always, one a skeleton was laid back down as (lay), picked up
		// (pickUp); once only. A ghoul or skeleton that sees it is angered (js/entities.js, disturbed).
		search(hit) {
			let g = this.carving.grid, key = (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+g.z0);
			if( this.searched[key] ) { this.notice( 'You searched these bones already' ); return; }
			this.searched[key] = true;
			if( this.entities ) this.entities.disturbed( [ hit.x+0.5, hit.y+0.5, hit.z ] );	// none with ?entities=0
			// Searched, the bones are gone, scattered (Ken, 2 Dec 2026: "it vanishes once you search it").
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
			if( !this.laid[key] && CarveParts.hash100( hit.x+g.x0, hit.y+g.y0, hit.z+g.z0+32452 ) >= BoneGold ) { this.notice( 'Nothing but bones' ); return; }
			let t = this.goldFind( hit ), n = Math.min( t.count, this.fits( t ) ), from = [ hit.x+0.5, hit.y+0.5, hit.z+0.3 ];	// gold always has room; salt, as the pack has
			if( n < t.count ) { this.putDown( this.thing( t.name, t.count - n ), this.fall( [ hit.x+0.5, hit.y+0.5, hit.z+0.01 ] ) ); t.count = n; }
			if( !n ) { this.notice( 'Salt among the bones: no room for it, left lying' ); return; }
			this.pickUp( t, from, () => this.notice( '+'+t.count+' '+t.name+', among the bones' ) );
		}
		// ---------- what's hidden in the blocks ----------
		// Hidden (Ken, 7 Dec 2026: "do we have a general mechanism for x hidden in another block?"): a
		// carving's hidden, each { what, cells: [ { at (grid), block } ] }, a group of blocks that look like
		// what's round them (a wall's rock, or a hint: a hive's hole) and hide others; a tap in reach on any
		// of them finds the whole group: each becomes its block (for now the rock simply vanishes: Ken,
		// "for now that just means it vanishes"). The first: a hive hidden in the rock (Carving.hangHives).
		// By grid block "x,y,z", the group (hiddenAt).
		// The weapon racks that hold a weapon (Ken, 7 Dec 2026: "at most one room has weapon racks, and then
		// only one of them has a weapon"; js/dress.js, Dressing.racks): by the rack's lower block, grid
		// "x,y,z", { name: the weapon, at: its world block, drawn: its shape once drawn (drawShapes), pose: a
		// thing hurled (a spear: Ken, 8 Dec 2026, "a spear may be found in a weapon rack"), standing upright in
		// it as a sprite (frame), or null }.
		racksOf(carving) {
			let out = {};
			for( let id in carving.layout.rooms ) {
				let room = carving.layout.rooms[id], columns = carving.columns[id];
				for( let prop of room.dress.props ) {
					if( !prop.weapon ) continue;
					if( !Weapons[prop.weapon] && !Hurled[prop.weapon] ) throw new Error( 'Play: '+id+'\'s rack holds a '+prop.weapon+', which is no weapon (js/combat.js, Weapons) nor thrown (Hurled)' );
					let col = columns[ CarveParts.ck( prop.bx, prop.by ) ];
					if( !col ) throw new Error( 'Play: '+id+'\'s rack at local ('+prop.bx+','+prop.by+') has no block column' );
					let at = carving.worldPos( [ col.x, col.y, col.feet ] );
					let pose = Weapons[prop.weapon] ? null : { c: [ at[0]+0.5, at[1]+0.5, at[2]+1 ], turn: 0, tilt: Math.PI/2 - Points[prop.weapon].angle*Math.PI/180, size: RackSpearSize };	// upright, its point up (Points)
					out[ col.x+','+col.y+','+col.feet ] = { name: prop.weapon, at: at, drawn: null, pose: pose };
				}
			}
			return out;
		}
		// What lies on the tables and the bookcases' shelves (Ken, 8 Dec 2026: "50% of tables have something
		// lying on them. such items do not spin, but lie flat. tappable as always"; empty flasks "on tables and
		// bookshelves"; js/dress.js, furnish: prop.lies). On a table, a thing lying flat on its top, turned as
		// the seed's hash of its place says, posed (pose, flat: ThingDraw); on a bookcase, a thing resting on
		// the upper shelf of its top block, at ShelfSpot (beside its books), as one put there would (restIn).
		liesOf(carving) {
			let out = [], top = BlockType.TABLE.indent[1];
			for( let id in carving.layout.rooms ) {
				let room = carving.layout.rooms[id], columns = carving.columns[id];
				for( let prop of room.dress.props ) {
					if( !prop.lies ) continue;
					let col = columns[ CarveParts.ck( prop.bx, prop.by ) ];
					if( !col ) throw new Error( 'Play: '+id+'\'s '+prop.name+' at local ('+prop.bx+','+prop.by+') has no block column' );
					let [x,y,z] = carving.worldPos( [ col.x, col.y, col.feet ] );
					if( prop.name == 'BOOKSHELF' ) {
						let zt = z + prop.tall - 1, b = this.world.getBlock( x, y, zt ), side = b.id.split( '_' ).pop();
						if( !b.rests || !ShelfTurn[side] ) throw new Error( 'Play: '+id+'\'s bookcase at ('+x+','+y+','+zt+') is a '+b.id+', not a bookcase facing a way (js/dataBlocks.js, BOOKCASE_<side>)' );
						let [sx,sy] = ShelfTurn[side]( ShelfSpot[0], ShelfSpot[1] );
						out.push( this.thing( prop.lies, 1, this.restIn( [ x+sx, y+sy, zt+ShelfSpot[2] ] ) ) );
						continue;
					}
					if( prop.name != 'TABLE' ) throw new Error( 'Play: '+id+'\'s '+prop.name+' has a '+prop.lies+' lying on it, but only a table or a bookcase has things lying on it (js/dress.js, furnish)' );
					let c = [ x+0.5, y+0.5, z+top+0.01 ], t = this.thing( prop.lies, 1, c );
					t.pose = { c: c, turn: ( ( x*7 + y*13 ) % 8 )*Math.PI/4, tilt: 0, size: ThingSize, flat: true };
					out.push( t );
				}
			}
			return out;
		}
		// The lanterns lying about a town (Ken, 9 Dec 2026: "in town there are a bunch of lanterns just sitting
		// around"; js/town.js, lanterns), lit; none in a dungeon, which has no town (genuinely optional: only a
		// town's carving has one).
		townLanterns(carving) {
			if( !carving.town ) return [];
			return carving.town.lanterns.map( at => { let t = this.thing( 'lantern', 1, at ); t.lit = true; return t; } );
		}
		// The lantern in the crate hit (CrateLantern), out, or null; the same crate the same each game.
		crateLantern(hit) {
			let g = this.carving.grid;
			return CarveParts.hash100( hit.x+g.x0, hit.y+g.y0, hit.z+g.z0+40961 ) < CrateLantern ? this.thing( 'lantern', 1 ) : null;
		}
		// A lamp taken down (Ken, 9 Dec 2026: "the hanging world lanterns ... should be" capable; js/oilLights.js,
		// Takeable): the thing it's taken as, lit or out as it was, into the hand or the pack (pickUp); it leaves
		// its bracket, or nothing.
		takeLamp(hit) {
			let b = hit.block, t = this.thing( b.takesAs, b.takesCount ), why = this.noRoomFor( t );
			if( why ) { this.notice( why ); return; }
			if( Lights[t.name] ) t.lit = !!b.snuffsTo;	// lit, it's carried lit
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType[ b.takenTo ] );
			this.pickUp( t, [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ], () => this.notice( 'You take '+( t.count > 1 ? t.count+' '+t.name+'s' : 'down the '+b.lampName ) ) );
			this.save();
		}
		// A tap in reach on a weapon rack (either block of it): its weapon, if it holds one still, into
		// the hand or the pack (pickUp); none, it says so.
		rackTake(hit) {
			let g = this.carving.grid;
			for( let dz of [ 0, -1 ] ) {
				let key = (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+dz+g.z0), r = this.racks[key];
				if( !r ) continue;
				let t = this.thing( r.name, 1 ), why = this.noRoomFor( t );
				if( why ) { this.notice( why ); return; }
				delete this.racks[key];
				if( r.drawn ) this.render.freeShape( r.drawn );
				this.pickUp( t, [ r.at[0]+0.5, r.at[1]+0.5, r.at[2]+0.5 ], () => this.notice( this.foundSays( t ) ) );
				this.save();
				return;
			}
			this.notice( 'The rack is empty' );
		}
		// The fight (js/combat.js), or a loud error.
		combatNow() {
			if( !this.combat ) throw new Error( 'Play: no combat: new Combat( render, play, body ) sets play.combat (js/combat.js); index.html makes one after Play' );
			return this.combat;
		}
		hiddenOf(carving) {
			let out = {};
			// Optional: only a carving that hides something says so (the Finish (js/finish.js), a Test Box's hidden);
			// a town's or the Massive's hides nothing.
			for( let group of carving.hidden || [] ) for( let c of group.cells ) {
				if( !BlockType[c.block] ) throw new Error( 'Play: '+group.what+' hidden at ('+c.at+') is a '+c.block+', no block type (js/dataBlocks.js)' );
				out[ c.at.join(',') ] = group;
			}
			return out;
		}
		gridKey(hit) {
			let g = this.carving.grid;
			return (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+g.z0);
		}
		reveal(group) {
			let g = this.carving.grid;
			for( let c of group.cells ) {
				this.world.setBlock( c.at[0]-g.x0, c.at[1]-g.y0, c.at[2]-g.z0, BlockType[c.block] );
				delete this.hiddenAt[ c.at.join(',') ];
			}
			this.notice( 'The rock crumbles away: '+group.what );
		}
		// A wild hive's comb taken (Ken, 7 Dec 2026: "1 wax and 1 honey per comb, and the comb changes
		// visuals but doesn't vanish"): the hive's block tapped becomes its stage with one full comb
		// fewer (HiveNext, js/oilLights.js), that comb drawn emptied; a wax and a honey picked up, what
		// has no room left on the floor under it. Its bees go on round it, harmless (Ken: "harmless for
		// now"). Its combs all emptied, a tap says so.
		takeComb(hit) {
			let full = hit.block.combs;
			if( !full ) { this.notice( 'The combs are emptied' ); return; }
			let wax = this.thing( 'wax', 1 ), why = this.noRoomFor( wax );
			if( why ) { this.notice( why ); return; }	// the comb stays till there's room
			let next = HiveNext[ hit.block.id ];
			if( !next ) throw new Error( 'Play.takeComb: '+hit.block.id+' has '+full+' full combs but no next stage (js/oilLights.js, HiveNext)' );
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType[ next ] );
			let from = [ hit.x+0.5, hit.y+0.5, hit.z+0.4 ], left = full-1 ? ( full-1 )+' full '+( full-1 == 1 ? 'comb' : 'combs' )+' left' : 'the last comb';
			this.pickUp( wax, from );
			let honey = this.thing( 'honey', 1 );
			if( this.fits( honey ) ) { this.pickUp( honey, from, () => this.notice( '+1 wax, +1 honey, from the comb; '+left ) ); return; }
			this.putDown( honey, this.fall( from ) );
			this.notice( '+1 wax, from the comb; no room for the honey, left on the floor; '+left );
		}
		// A kept hive's honey taken (Ken, 11 Dec 2026; js/oilLights.js, KeptHoney): one made every so many
		// seconds of play, by the game's clock (js/clock.js, saved with the game), up to its most; one never
		// tapped full. A tap takes what it holds that fits; what doesn't stays in it. Each hive by its area and
		// its column (hiveHoney: { left, at: the clock's hours when it held left }), kept in the saved game.
		takeHoney(hit) {
			let H = hit.block.honey, every = H.seconds * 24 / ( ClockDayMinutes*60 );	// in the clock's hours
			let g = this.carving.grid, gx = hit.x + g.x0, gy = hit.y + g.y0, spec = this.areas && this.areas.current.spec;	// its column in the carving's grid (Carving.worldPos, turned back)
			let key = ( spec ? spec.kind+' '+spec.plan+' '+spec.seed : 'here' )+' '+gx+','+gy;	// 'here': a page with no area (a Test Box), which saves nothing
			let was = this.hiveHoney[key] || { left: H.most, at: clock.time };	// never tapped: full
			let made = Math.floor( ( clock.time - was.at ) / every ), has = Math.min( H.most, was.left + made );
			// Its next honey's progress kept, unless it was full (then none was being made).
			let since = has == H.most ? clock.time : was.at + made*every;
			if( !has ) {
				let mins = Math.ceil( ( since + every - clock.time ) / every * H.seconds / 60 );
				this.notice( 'No honey yet; more in about '+mins+' minute'+( mins == 1 ? '' : 's' ) );
				return;
			}
			let honey = this.thing( 'honey', has ), fits = Math.min( has, this.fits( honey ) );
			if( !fits ) { this.notice( 'No room for the honey: '+this.noRoomFor( honey ) ); return; }
			this.hiveHoney[key] = { left: has - fits, at: since };
			honey.count = fits;
			this.pickUp( honey, [ hit.x+0.5, hit.y+0.5, hit.z+0.6 ], () => this.notice( '+'+fits+' honey, from the hive'+( has > fits ? '; no room for the rest, left in it' : '' ) ) );
			this.save();
		}
		// What one carries refined where it's worked (Refines; a block's refines): all of it at once, each
		// into each of what it makes, piled up to its pile's limit; what has no room left on the floor before it.
		refine(hit) {
			let R = Refines[ hit.block.refines ];
			if( !R ) throw new Error( 'Play.refine: '+hit.block.id+' refines '+hit.block.refines+', not one of Refines (js/play.js)' );
			let n = this.carriedCount( R.from );
			if( !n ) { this.notice( R.none ); return; }
			this.spendCarried( R.from, n );
			this.showPack();
			let made = n*R.each, from = [ hit.x+0.5, hit.y+0.5, hit.z+0.8 ], left = 0;
			for( let k=made ; k>0 ; ) {
				let t = this.thing( R.to, Math.min( k, pileMax( R.to ) ) );
				k -= t.count;
				if( this.fits( t ) >= t.count ) this.pickUp( t, from );
				else { this.putDown( t, this.fall( from ) ); left += t.count; }
			}
			this.notice( n+' '+R.from+' '+R.done+': +'+made+' '+R.to+( left ? ', '+left+' left on the floor: no room' : '' ) );
			this.save();
		}
		// A skeleton laid back down (js/entities.js, lay): a bone pile at world block at, sure to
		// hold gold (Ken, 1 Dec 2026: "such bone piles always have gold").
		lay(at) {
			let g = this.carving.grid;
			this.world.setBlock( at[0], at[1], at[2], BlockType.BONE_PILE );
			this.laid[ (at[0]+g.x0)+','+(at[1]+g.y0)+','+(at[2]+g.z0) ] = true;
		}
		isContainer(block) { return !!Containers[block.id]; }	// Containers' block types
		// The nearest thing the ray from o along d passes close by the middle of, before t m: { thing, t }.
		thingOnRay(o,d,before,time) {
			let best = null;
			for( let t of this.things ) {
				if( t.flight ) continue;	// a thing in the air can't be caught
				let c = this.middle(t,time);
				let w = [ c[0]-o[0], c[1]-o[1], c[2]-o[2] ];
				let a = w[0]*d[0] + w[1]*d[1] + w[2]*d[2];
				if( a <= 0 || a > before + ThingSize/2 ) continue;
				let off = Math.hypot( w[0]-d[0]*a, w[1]-d[1]*a, w[2]-d[2]*a );
				if( off <= ThingSize*0.6 && ( !best || a < best.t ) ) best = { thing: t, t: a };
			}
			return best;
		}
		// How far along the ray from o along d it meets the magic sun hanging here (its orb, its radius
		// round its middle), if before before m; else null.
		sunOnRay(o,d,before) {
			let s = this.sun;
			if( !s ) return null;
			let w = [ s.x-o[0], s.y-o[1], s.z-o[2] ], a = w[0]*d[0] + w[1]*d[1] + w[2]*d[2];
			let off2 = w[0]*w[0] + w[1]*w[1] + w[2]*w[2] - a*a, r2 = s.radius*s.radius;
			if( a <= 0 || off2 > r2 ) return null;
			let t = Math.max( 0, a - Math.sqrt( r2 - off2 ) );
			return t < before ? t : null;
		}
		// ---------- the magic suns (js/sun.js) ----------
		// The magic sun hanging here taken (Ken, 3 Dec 2026: "the 'sun' our town has should be an item.
		// when tapped you can pick it up"), whatever its height: lowered at once and covered, into the
		// hand (pickUp) as a thing by its model's name (SunModels), dark while carried. The saved game
		// keeps that its town's own is gone (suns.taken), and forgets where it was put down (suns.placed).
		takeSun() {
			let s = this.sun, t = this.thing( s.model, 1 );
			let why = this.noRoomFor(t);
			if( why ) { this.notice( why ); return; }
			let from = [ s.x, s.y, s.z ], up = s.height > 0;
			s.remove( this );
			if( s.home && !this.suns.taken.some( h => sameArea( h, s.home ) ) ) this.suns.taken.push( s.home );
			if( s.place ) this.unplaceSun( s.place );
			this.pickUp( t, from, () => this.notice( ( up ? 'You lower the '+t.name+' and take it' : 'You take the '+t.name )+', covered: it gives no light till you put it down' ) );
		}
		// Sun t, lying where it landed (putDown), hung there (Ken, 3 Dec 2026: "when you drop it, it
		// becomes what one currently sees, and rises and falls automatically"): its middle over the
		// column it lies in, SunRadius over where it lies on the ground, hoisted to half a block under
		// the first block over it or the columns round it its orb reaches into; by day hoisted from the ground now (MagicSun's since), unless the
		// saved game put it back (restored), when it is where its hours say. It keeps the hours of the
		// town it's in (its council's, which may change them), or in a dungeon a new council's. Where it
		// can't hang it lies there dark, a thing like any other, saying why: nothing over it in the
		// world, a ceiling too low to hoist it (SunHoistMin), or a sun hanging here already (one to an
		// area: its light is one uniform). Hung or lying, the saved game keeps where (placeSun).
		hang(t) {
			t.hang = false;
			let w = this.world, at = t.at, x = Math.floor( at[0] ), y = Math.floor( at[1] ), z = Math.ceil( at[2] - 1e-6 );
			let free = (x,y,z) => { let k = w.getBlock(x,y,z); return k.passable || k.isFluid; };
			let z0 = z;
			while( z < w.sz && free(x,y,z) ) z += 1;	// the first block over it: its ceiling
			// And under the ceiling over the columns round it its orb reaches into (half a block each
			// way), each open where it lies (a wall beside it is no ceiling), so the orb hangs clear of the rock.
			for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) {
				if( !free( x+dx, y+dy, z0 ) ) continue;
				let c = z0;
				while( c < z && free( x+dx, y+dy, c ) ) c += 1;
				z = c;
			}
			let low = at[2] + SunRadius, high = z - 0.5 - SunRadius;
			let why = this.sun ? 'the '+this.sun.model+' hangs here already' : z >= w.sz ? 'nothing is over it to hang it from' : high - low < SunHoistMin ? 'the ceiling here is too low to hoist it' : null;
			if( !t.place ) t.place = this.placeSun( t );
			let restored = t.restored;
			t.restored = false;
			if( why ) {
				if( !restored ) this.notice( 'The '+t.name+' lies dark: '+why );
				this.save();
				return;
			}
			this.things.splice( this.things.indexOf(t), 1 );
			let town = this.carving.town;
			let hours = town ? town.council.sunHours : Object.assign( {}, CouncilSunHours );	// in a dungeon: a new council's
			new MagicSun( this.render, w, this, { x: x+0.5, y: y+0.5, low: low, high: high, hours: hours, model: t.name, since: restored ? undefined : clock.time, place: t.place } );
			if( !restored ) this.notice( 'The '+t.name+' hangs here now'+( clock.hours < hours.rise || clock.hours >= hours.down ? ', covered till dawn' : ', hoisted as it\'s day' ) );
			this.save();
		}
		// The saved game's record of sun t put down where it lies (suns.placed: its model, its area
		// and where), or null where the saved game can't go back to: a page's own area (a Test Box,
		// the Massive).
		placeSun(t) {
			let spec = this.areas && this.areas.current.spec;
			if( !spec ) return null;
			let p = { name: t.name, area: spec, at: t.at.slice() };
			this.suns.placed.push( p );
			return p;
		}
		unplaceSun(p) {
			let i = this.suns.placed.indexOf( p );
			if( i < 0 ) throw new Error( 'Play.unplaceSun: a '+p.name+' put down that the saved game\'s suns.placed doesn\'t hold' );
			this.suns.placed.splice( i, 1 );
		}
		// The suns of an area just made, spec (js/areas.js; null, a page's own): its town's own over its
		// main plaza (js/town.js, sunSite), unless it was taken (suns.taken), and each sun put down
		// there (suns.placed), lying where it was, to hang as before (hang). The town's own, or null.
		sunsArrive(spec) {
			let town = this.carving.town, sun = null;
			if( town && town.sun && !( spec && this.suns.taken.some( h => sameArea( h, spec ) ) ) ) sun = new MagicSun( this.render, this.world, this, Object.assign( town.sunWorld(), { home: spec } ) );
			if( spec ) for( let p of this.suns.placed ) if( sameArea( p.area, spec ) ) {
				let t = this.thing( p.name, 1 );
				Object.assign( t, { place: p, restored: true } );
				this.putDown( t, p.at.slice() );
			}
			return sun;
		}
		// Thing t, lying about, picked up (pickUp), as much of it as there's room for (fits; Ken, 2 Dec
		// 2026, u3): a pile that only partly fits leaves the rest lying there, its count less, saying
		// so; if none fits, it stays, saying why.
		take(t,time) {
			if( this.handOff() ) { this.toss( t, time ); this.handRefused( this.handEl ); return; }	// no use of the hand now (HandOffs; Ken, 8 Dec 2026)
			let why = this.noRoomFor(t);
			if( why ) { this.notice( why ); return; }
			let from = this.middle(t,time), n = this.fits(t);
			if( n < t.count ) {
				let part = this.thing( t.name, n, null, t.slot );
				t.count -= n;
				this.pickUp( part, from, () => this.notice( 'Took '+n+' '+t.name+'; no room for the other '+t.count ) );
				return;
			}
			this.glowOff( t );
			this.things.splice( this.things.indexOf(t), 1 );
			if( t.of ) this.notice( inscription( t.of ) );	// a memorial taken: whom it remembers (Memorials)
			if( t.place ) { this.unplaceSun( t.place ); t.place = null; }	// a sun that lay dark (hang)
			this.pickUp( t, from );
		}
		// Thing t, picked up from world point from (Ken, 18 Dec 2026: "tap in world: on item picks it up to pack"): into
		// the pack (packPlan: onto its piles there, then free slots; a light to the light slot), flying from where it was
		// to its place there (packTarget: its square while the pack is open, else the pack's icon), its count or slot
		// showing only when it lands (land). What the pack has no room for goes to the hand (c1: "goes to the hand if the
		// hand is empty, with a notice"): all of it into an empty hand, or onto the hand's pile of the same as far as it
		// piles (handRoom). One too bulky for the pack (Bulky) goes to the hand, whatever's held: that into the pack, or,
		// too bulky itself or with no room, dropped before one (dropAhead). done(), if given, once it's there. The caller
		// has made sure there's room for all of t (fits).
		pickUp(t,from,done) {
			let h = this.held;
			t.at = null;
			t.pose = null;	// one lodged in a block, taken out (lodge)
			if( Bulky[t.name] ) {
				if( h ) {
					let plan = this.packPlan( h );
					this.held = null;
					if( plan === null || plan == 'twice' || plan == 'bulky' ) { this.dropAhead( h ); this.notice( ( plan == 'bulky' ? 'You set down the ' : 'No room in the pack: you set down the ' )+h.name ); }
					else {
						this.stow( h, plan );
						let hand = this.handEl.getBoundingClientRect(), to = this.packTarget( plan[0][0] ), landed = this.landPlan( plan );
						this.fly( spriteNow(h), { x: hand.left+hand.width/2, y: hand.top+hand.height/2, scale: 1 }, to.getBoundingClientRect(), to === this.menu.button ? 0.6 : 1, landed );
					}
				}
				this.held = t;
				this.save();
				this.flyToHand( spriteNow(t), from, () => { this.showHand(); if( done ) done(); } );
				return;
			}
			let inPack = Math.min( t.count, this.packRoom( t ) ), rest = t.count - inPack;
			let part = (n) => { let q = this.thing( t.name, n, null, t.slot ); if( t.lit !== undefined ) q.lit = t.lit; return q; };	// a light's lit or out goes with it
			let toPack = inPack == t.count ? t : inPack ? part( inPack ) : null, toHand = !rest ? null : toPack ? part( rest ) : t;
			if( toHand ) {
				if( !h ) {
					this.held = toHand;
					this.notice( 'No room in the pack: the '+t.name+' is in your hand' );
					this.flyToHand( spriteNow(toHand), from, () => { this.showHand(); if( !toPack && done ) done(); } );
				}
				else {
					if( this.handRoom( toHand ) < rest ) throw new Error( 'Play.pickUp: no room for '+rest+' '+t.name+' in the pack or the hand; its caller picks up only what fits (fits)' );
					h.count += rest;
					this.showHand();
					if( !toPack && done ) done();
				}
			}
			this.save();
			if( !toPack ) return;
			let plan = this.packPlan( toPack );
			if( plan === null || plan == 'twice' || plan == 'bulky' ) throw new Error( 'Play.pickUp: no room in the pack for '+toPack.count+' '+t.name+' ('+this.noRoom(toPack,plan)+'), though packRoom said there was' );
			this.stow( toPack, plan );
			this.save();
			let landed = this.landPlan( plan ), to = this.packTarget( plan[0][0] );
			this.showPack();
			this.fly( spriteNow(toPack), this.flyFrom(from), to.getBoundingClientRect(), to === this.menu.button ? 0.6 : 1, () => { landed(); if( done ) done(); } );
		}
		// How many of thing t the hand's pile of it takes (pileMax), holding something: none if it
		// holds something else.
		handRoom(t) {
			let h = this.held;
			if( h.name != t.name ) return 0;
			return Math.max( 0, Math.min( t.count, pileMax(t.name) - h.count ) );
		}
		// Why none of thing t can be picked up now (fits), or null if some can.
		noRoomFor(t) {
			return this.fits(t) ? null : this.noRoom( t, this.packPlan( { name: t.name, count: 1, slot: t.slot } ) );
		}
		// How many of thing t can be picked up now (pickUp): all of it into an empty hand; holding
		// something, what the hand's pile takes (handRoom) and what the pack has room for (packRoom).
		fits(t) {
			if( this.handOff() ) return 0;	// no use of the hand now: nothing (noRoom says so)
			if( !this.held || Bulky[t.name] ) return t.count;	// one too bulky for the pack goes to the hand, what's held to the pack or the floor (pickUp)
			return Math.min( t.count, this.handRoom(t) + this.packRoom(t) );
		}
		// How many of thing t the pack has room for (packPlan's room): gold and keys without end; food
		// to FoodMax; a bag none while one is carried; else what its piles there lack of their limit
		// (pileMax) and a full pile in each free slot.
		packRoom(t) {
			if( Bulky[t.name] ) return 0;
			if( t.name == 'gold' || t.name == 'key' ) return Infinity;
			if( t.name == 'food' ) return Math.max( 0, FoodMax - this.food );
			if( Bags[t.name] ) return this.carried().some( s => s !== t && s.name == t.name ) ? 0 : 1;	// a bag: its place (BagSlots), one at most
			let cap = this.capacity(), max = pileMax(t.name), n = 0;
			for( let i=0 ; i<cap ; ++i ) {
				let s = this.slots[i];
				n += !s ? max : s.name == t.name ? Math.max( 0, max - s.count ) : 0;
			}
			if( Lights[t.name] && !this.slots[LightSlot] ) n += 1;	// and the light slot (LightSlot)
			return n;
		}
		// Thing t set down DropAhead before one, on the floor there (short of a wall): one too bulky for
		// the pack (Bulky), and what's held as one falls (fallen).
		dropAhead(t) {
			let b = this.body, c = [ b.pos.x, b.pos.y, b.pos.z + 0.5 ], u = [ Math.sin( b.yaw ), Math.cos( b.yaw ), 0 ];
			let near = castFlight( this.world, c, u, DropAhead );
			t.slot = null;
			this.putDown( t, this.fall( along( c, u, near ? Math.max( 0, near.t - 0.2 ) : DropAhead ) ) );
		}
		// Thing t lying about, which one fallen (hp none) tried to take: tossed straight up TossUp and
		// landing where it lay (Ken, 8 Dec 2026: "taps or drags to pick up toss the item straight up half a
		// block and it just lands where it started").
		toss(t,time) {
			if( t.flight ) return;
			let m = this.middle( t, time );
			t.flight = { from: m, to: m, h: TossUp, s1: 1, t0: time, rest: t.at, drop: null, dropFor: ThrowDrop, hit: null, aim: null, hurt: null, lodge: null, seconds: TossTime };
		}
		// n of the player's hp taken (an entity's blow, a trap, fire: Ken, 8 Dec 2026): the bar shows the
		// hurt (hpShow), healing waits HealPause from now, and at none one has fallen (fallen).
		hurt(n) {
			if( !( n > 0 ) ) throw new Error( 'Play.hurt: hurt by '+n+', not a number over 0' );
			this.endRead( false );	// a blow ends a close look (Ken, 15 Dec 2026, ok'd), so one isn't left staring while bitten
			let now = gameTime(), was = this.hp;
			this.hp = Math.max( 0, this.hp - n );
			this.healTo = this.hp;	// a heal on its way is halted (Ken, 8 Dec 2026: "progress towards green is halted if any yellow appears")
			this.healNext = now + HealPause + HealEvery;
			this.hpShow( was );
			if( this.hp <= 0 && was > 0 ) this.fallen();
		}
		// ---------- oil on one, and fire ----------
		// Soaked (Ken, 9 Dec 2026: "anyone in the spray gets covered in oil": js/fire.js, sprays; in water or oil to the chest: js/body.js, coatedBy), as an
		// entity is (js/entities.js, Conditions wetness), one liquid at a time, the newest in place of the last, for its time
		// or till, in oil, one catches fire: touching fire or a flame (burned; js/fire.js, inFlame), one burns as
		// an entity does (ignite). Oil on one burning feeds it: it burns that oil's whole time from then.
		soakedIn(t) { return t < this.soakedUntil ? this.soaked : null; }
		oiledNow(t) { let name = this.soakedIn( t ); return name !== null && Conditions[name].wetness.burns !== null; }
		burningNow(t) { return this.hurting.burning !== undefined && t < this.hurting.burning.until; }
		soak(name,t) {
			let burns = Conditions[name].wetness.burns, oiled = this.oiledNow( t );
			if( burns !== null && this.burningNow( t ) ) { this.suffer( 'burning', t, burns ); return; }
			if( burns !== null && this.soakedIn( t ) !== name ) this.notice( 'You\'re '+name+': keep away from fire' );
			if( burns === null && oiled ) this.notice( 'The oil washes off you' );
			this.soaked = name;
			this.soakedUntil = t + Conditions[name].for;
		}
		// Soaked in oil, one catches fire: it burns as long as that oil does (Conditions, wetness burns).
		ignite(t) {
			if( !this.oiledNow( t ) ) return;
			this.soakedUntil = 0;
			this.suffer( 'burning', t, Conditions[this.soaked].wetness.burns );
			this.notice( 'You catch fire! Water puts it out' );
		}
		// Fire's harm to one (a fire touched, a gout, a trap's, a blast's), says its notice, or null: hurt, and soaked in oil, one
		// catches. Wet with water, that takes it whole, and one is dry (as an entity: js/entities.js, dried).
		burned(hurt,t,says) {
			let wet = this.soakedIn( t );
			if( wet !== null && Conditions[wet].wetness.spares == 'burn' ) { this.soakedUntil = 0; this.notice( 'The fire dries you, and does no harm' ); return; }
			if( says ) this.notice( says );
			this.ignite( t );
			this.hurt( hurt );
		}
		// Whether one at world point p touches an air vent: the block under one's feet, or one beside one's
		// feet's block (js/dataBlocks.js, givesAir).
		touchesVent(p) {
			let w = this.world, x = Math.floor( p.x ), y = Math.floor( p.y ), z = Math.floor( p.z );
			if( w.getBlock( x, y, z-1 ).givesAir ) return true;
			for( let [dx,dy] of [ [1,0], [-1,0], [0,1], [0,-1] ] ) if( w.getBlock( x+dx, y+dy, z ).givesAir ) return true;
			return false;
		}
		// The air vents near bubbling (VentEvery, VentNear): a bubble rising from each, out of the water over
		// it or beside it, to the water's top.
		ventsFrame(t) {
			if( t < this.ventNext ) return;
			this.ventNext = t + VentEvery;
			let p = this.body.pos, w = this.world;
			for( let [x,y,z] of this.carving.airVents ) {
				if( Math.abs( x+0.5-p.x ) > VentNear || Math.abs( y+0.5-p.y ) > VentNear || Math.abs( z-p.z ) > VentNear ) continue;
				let from = [ [0,0,1], [1,0,0], [-1,0,0], [0,1,0], [0,-1,0] ].find( ([dx,dy,dz]) => w.getBlock( x+dx, y+dy, z+dz ).isFluid );
				if( !from ) continue;	// no water by it now
				let [ux,uy,uz] = [ x+from[0], y+from[1], z+from[2] ], top = uz;
				while( top < uz+64 && w.getBlock( ux, uy, top ).isFluid ) top += 1;
				this.combatNow().bubbles( [ ux+0.5 - from[0]*0.4, uy+0.5 - from[1]*0.4, uz + ( from[2] ? 0.05 : 0.5 ) ], 1, top );
			}
		}
		// Under condition name (js/entities.js, Conditions with hurts) from t for seconds: a hurt each its every, the last at its
		// end. Given again meanwhile, its next hurt still comes when it was due, so standing in a spray never puts it off.
		suffer(name,t,seconds) {
			let every = Conditions[name].hurts.every, was = this.hurting[name], next = was ? was.next : t + every, until = t + seconds;
			this.hurting[name] = { until: until, lasts: seconds, next: next, left: Math.floor( ( until - next )/every + 1e-6 ) + 1 };
		}
		// What a blow of that damage type leaves on one it harmed (js/entities.js, Inflicts): a stab, bleeding.
		inflicted(type) {
			let name = Inflicts[type];
			if( !name ) return;	// most types leave nothing
			this.suffer( name, gameTime(), Conditions[name].for );
			this.notice( 'You\'re '+name );
		}
		// Each frame: burning and bleeding hurt; wholly under water that washes (js/dataBlocks.js, washes), the fire is
		// out at once (as an entity's: js/entities.js, waterStep); the view's edges say what's on one, oil or fire
		// (style/main.css, #playSkin).
		skinFrame(t) {
			let b = this.body, p = b.pos, w = this.world;
			let under = b.inFluid && !b.atSurface && w.getBlock( Math.floor(p.x), Math.floor(p.y), Math.floor(p.z) ).washes;
			if( under && this.burningNow( t ) ) { delete this.hurting.burning; this.notice( 'The water puts you out' ); }
			for( let name in this.hurting ) {
				let h = this.hurting[name], c = Conditions[name];
				while( h.left > 0 && h.next <= t ) { h.next += c.hurts.every; h.left -= 1; this.hurt( c.hurts.damage ); }
				if( h.left <= 0 && t >= h.until ) delete this.hurting[name];
			}
			let shown = this.burningNow( t ) ? 'burning' : this.oiledNow( t ) ? 'oiled' : '';
			if( shown !== this.skinShown ) { this.skinShown = shown; this.skinEl.className = shown; }
		}
		// At no hp (Ken, 8 Dec 2026: "0 hp makes player drop anything in hand, trims the hand slot in red,
		// and be unable to use their hand slot, nor able to pick up"): what's held dropped before one, no
		// use of the hand (HandOffs, fallen) till a heal (hpFrame).
		fallen() {
			let h = this.held;
			if( h ) { this.held = null; this.dropAhead( h ); }
			this.handBar( 'fallen', Infinity );
			this.showHand();
			this.save();
			this.notice( 'You collapse'+( h ? ', dropping the '+h.name : '' )+': too hurt to hold or take anything till you heal' );
		}
		// No use of the hand (HandOffs) for name, till until (s, gameTime: js/time.js; Infinity, till handFree
		// says): Use mode off, the hand rimmed red (style/main.css, #playHand.off). setUse, the hand's
		// gestures, takeFromPack, take and fits refuse meanwhile, each flashing the hand filled red
		// (handRefused).
		handBar(name,until) {
			if( !HandOffs[name] ) throw new Error( 'Play.handBar: no "'+name+'" in HandOffs (js/play.js)' );
			if( !( until > gameTime() ) ) throw new Error( 'Play.handBar: '+name+' till '+until+', not a time to come' );
			this.handOffs[name] = until;
			this.setUse( false );
			this.handEl.classList.add( 'off' );
		}
		handFree(name) {
			if( this.handOffs[name] === undefined ) return;
			delete this.handOffs[name];
			if( !this.handOff() ) { this.handEl.classList.remove( 'off' ); this.notice( HandOffs[name].ends ); }
		}
		// What keeps the hand from use now (HandOffs), its name, or null; a timed one past its time is freed.
		handOff() {
			let now = gameTime();
			for( let name in this.handOffs ) {
				if( now < this.handOffs[name] ) return name;
				this.handFree( name );
				return this.handOff();
			}
			return null;
		}
		// An attempt to use the hand while it can't be (handOff): el (the hand, or the pack's place
		// tapped) flashes filled red (Ken, 8 Dec 2026: "it flashes filled red, helping the player know
		// what just failed to happen"), and the notice says why.
		handRefused(el) {
			el.animate( [ { backgroundColor: 'rgba(230,40,40,0.95)', offset: 0 }, { backgroundColor: 'rgba(230,40,40,0.95)', offset: 0.4 } ], { duration: 600 } );	// back to its own colour, the last keyframe left out
			this.notice( HandOffs[ this.handOff() ].says );
		}
		// Each frame: a heal pulse when one's due (HealPulse of HpMax each HealEvery, from HealPause after the
		// last hurt) raises healTo, the green, at once; one's hp, the red, rises to it over HpCatch (Ken,
		// 8 Dec 2026: "the actual health is what the red bar shows"). The bar hides HpHide after it's full.
		hpFrame(now) {
			let dt = this.hpLast === undefined ? 0 : Math.max( 0, now - this.hpLast );
			this.hpLast = now;
			if( this.healTo < HpMax && now >= this.healNext ) {
				this.healTo = Math.min( HpMax, this.healTo + HealPulse*HpMax );
				this.healNext = this.healTo < HpMax ? now + HealEvery : Infinity;
				this.hpBars.green.style.width = ( 100*this.healTo/HpMax )+'%';
			}
			if( this.hp < this.healTo ) {
				let was = this.hp;
				this.hp = Math.min( this.healTo, this.hp + dt*HealPulse*HpMax/HpCatch );
				this.hpBars.red.style.width = ( 100*this.hp/HpMax )+'%';
				if( this.hp >= HpMax ) this.fullAt = now;
				if( was <= 0 && this.hp > 0 ) this.handFree( 'fallen' );
			}
			let shown = this.hp < HpMax || now < this.fullAt + HpHide;
			if( shown !== this.hpShown ) { this.hpShown = shown; this.hpEl.classList.toggle( 'shown', shown ); }
		}
		// A hurt, from was hp to this.hp (Ken, 8 Dec 2026: "any damage shrinks red immediately. the damage is
		// shown yellow at the end of the bar, which then shrinks away"): red and green (a heal on its way,
		// halted: hurt) at once to it, yellow shrinking to it; the bar shows at once (hpFrame hides it).
		hpShow(was) {
			let pct = (v) => ( 100*v/HpMax )+'%', bars = this.hpBars;
			bars.red.style.width = bars.green.style.width = pct( this.hp );
			bars.yellow.style.transition = 'none';
			bars.yellow.style.width = pct( was );
			void bars.yellow.offsetWidth;	// laid out at was, so the shrink below runs from there
			bars.yellow.style.transition = 'width '+HpCatch+'s ease-out 0.25s';
			bars.yellow.style.width = pct( this.hp );
			this.hpShown = true;
			this.hpEl.classList.add( 'shown' );
		}
		// The shield one holds facing a blow that comes from the way from (radians, as yaw: from one toward
		// whoever deals it), or null: a bulky thing that shields (Bulky, shield) held, the blow within
		// half its arc of the way one faces (Ken, 8 Dec 2026: "a held door acts as a shield. any entity hit
		// from that side says Thud!"; js/entities.js, hit).
		// Its arc is centred its left degrees left of where one faces (yaw less: js/body.js, sideways).
		shieldFor(from) {
			let h = this.held, k = h && Bulky[h.name];
			if( !k || !k.shield ) return null;
			let mid = this.body.yaw - k.shield.left*Math.PI/180;
			let off = Math.abs( Math.atan2( Math.sin( from - mid ), Math.cos( from - mid ) ) );
			return off <= k.shield.arc*Math.PI/360 ? k.shield : null;
		}
		// A blow of size (its damage and knock: js/entities.js, hit) met by the shield held: it
		// shivers (js/combat.js, drawBulky; Ken, 8 Dec 2026: "the bigger the hit, the bigger the shiver, but
		// the shiver is never subtle even at minimum").
		shieldStruck(size) {
			if( !( size > 0 ) ) throw new Error( 'Play.shieldStruck: a blow of size '+size+', not a number over 0' );
			this.shieldHit = { at: gameTime(), size: size };
		}
		// Knocked down, or a fall too hard (Ken, 8 Dec 2026: "being forced to crawl does still cause
		// everything to be dropped, shield included"): down to a crawl, what's held dropped before one.
		forceCrawl(says) {
			let b = this.body, h = this.held;
			b.crawl = true; b.crouch = false; b.sprint = false;
			b.downed = true;	// the posture button red till one's out of the crawl (js/touchControls.js; frame clears it)
			if( h ) { this.held = null; this.showHand(); this.dropAhead( h ); this.save(); }
			this.notice( says+( h ? ', dropping the '+h.name : '' ) );
		}
		// Thing t, lying about, gone (an entity ate it: js/entities.js).
		gone(t) {
			let i = this.things.indexOf(t);
			if( i < 0 ) throw new Error( 'Play.gone: a '+t.name+' that isn\'t lying about' );
			this.glowOff( t );
			this.things.splice( i, 1 );
		}
		// A lit light lying at rest shines (Lights' glow): its glow block in its cell, or, a fluid there,
		// it goes out; the cell neither air nor fluid (a runner on the floor), the cell over it.
		glowOn(t) {
			if( !Lights[t.name] || !t.lit || !t.at || t.flight || t.glowAt ) return;
			let w = this.world, c = t.at.map( Math.floor );
			if( w.fluidAt( ...c ) ) { t.lit = false; this.notice( 'The '+t.name+' goes out in the '+w.fluidAt( ...c ).id.toLowerCase().replace( /_/g, ' ' ) ); return; }
			if( w.getBlock( ...c ) !== BlockType.AIR ) c[2] += 1;
			if( w.getBlock( ...c ) !== BlockType.AIR ) { t.lit = false; this.notice( 'The '+t.name+' goes out: no air round it' ); return; }
			w.setBlock( ...c, BlockType[ Lights[t.name].glow ] );
			if( BlockType[ Lights[t.name].glow ].flames ) { t.at[0] = c[0]+0.5; t.at[1] = c[1]+0.5; }	// its glow's flames burn at its cell's middle (js/dataBlocks.js), so it lies there
			t.glowAt = c;
		}
		// Its glow gone, as it's taken up or put out.
		glowOff(t) {
			let c = t.glowAt;
			if( !c ) return;
			t.glowAt = null;
			if( this.world.getBlock( ...c ) === BlockType[ Lights[t.name].glow ] ) this.world.setBlock( ...c, BlockType.AIR );
		}
		// Thing t lying at at (none: nothing). A sun (SunModels) hangs there once it lands (hang). Another lying
		// within LyingApart of it on the same floor, it's moved apart, within its own block (spotApart; Ken, 18 Dec
		// 2026, n21: what a broken container leaves "needed to be spread out a little bit more within the square").
		// An important one dead at at (world floats), of size bulk, who, as words ('Jagna', 'the baker'): its memorial
		// (Memorials) where it fell: a thing of it put down there, or its stone stood in the nearest free block on the floor
		// to it (StoneNear: its own, then those round it, then down, for one that died in the air).
		memorialFor(bulk,who,at) {
			let k = Memorials[bulk];
			if( !k ) throw new Error( 'Play.memorialFor: no memorial for size '+bulk+' (Memorials: '+Object.keys( Memorials ).join( ', ' )+')' );
			let of = { who: who, day: clock.day };
			if( k.thing ) {
				let t = this.thing( k.thing, 1 );
				t.of = of;
				this.putDown( t, at.slice() );
				return t;
			}
			let w = this.world, x0 = Math.floor( at[0] ), y0 = Math.floor( at[1] ), z0 = Math.floor( at[2] + 0.01 );
			let free = (x,y,z) => w.inside( x, y, z ) && w.inside( x, y, z-1 ) && w.getBlock( x, y, z ).id == 'AIR' && !w.getBlock( x, y, z-1 ).passable;
			for( let dz=0 ; dz<=StoneNear.down ; ++dz ) for( let [dx,dy] of StoneNear.round ) {
				let x = x0+dx, y = y0+dy, z = z0-dz;
				if( !free( x, y, z ) ) continue;
				w.setBlock( x, y, z, BlockType[k.block] );
				this.memorials[ this.gridKey( { x: x, y: y, z: z } ) ] = of;
				return [ x, y, z ];
			}
			throw new Error( 'Play.memorialFor: no free block on a floor near ('+at.map( v => v.toFixed(1) )+') for '+who+'\'s '+k.block+' (StoneNear)' );
		}
		// A large memorial's stone tapped: whom it remembers.
		readMemorial(hit) {
			let of = this.memorials[ this.gridKey( hit ) ];
			if( !of ) throw new Error( 'Play.readMemorial: a '+hit.block.id+' at '+this.gridKey( hit )+' that memorials doesn\'t know (memorialFor stands each)' );
			this.notice( inscription( of ) );
		}
		putDown(t,at) {
			if( !t ) return;
			t.at = SunModels[t.name] ? at : this.spotApart( at );
			if( SunModels[t.name] ) t.hang = true;
			this.things.push(t);
			this.glowOn( t );	// a lit light shines where it lies (Lights); thrown, as it lands (landedAt)
		}
		// Where a thing put down at at lies: there, unless another lying thing is within LyingApart of it on
		// the same floor; then the spot of its block (SpotsApart) farthest from those, at its height.
		spotApart(at) {
			let near = this.things.filter( o => !o.flight && o.at && !o.pose && Math.abs( o.at[2] - at[2] ) < 0.3 && Math.hypot( o.at[0]-at[0], o.at[1]-at[1] ) < 1.5 );
			let gap = (x,y) => Math.min( ...near.map( o => Math.hypot( o.at[0]-x, o.at[1]-y ) ) );
			if( !near.length || gap( at[0], at[1] ) >= LyingApart ) return at;
			let bx = Math.floor( at[0] ), by = Math.floor( at[1] ), best = at, most = gap( at[0], at[1] );
			for( let [sx,sy] of SpotsApart ) {
				let g = gap( bx+sx, by+sy );
				if( g > most + 1e-9 ) { most = g; best = [ bx+sx, by+sy, at[2] ]; }
			}
			return best;
		}
		// One of what's held, out of the hand (a trap's plug: js/traps.js); the hand
		// keeps the rest of its pile.
		fromHand() {
			let h = this.held;
			if( !h ) throw new Error( 'Play.fromHand: the hand is empty; its caller checks play.held first' );
			let t = h;
			if( h.count > 1 ) { h.count -= 1; t = this.thing( h.name, 1, null, h.slot ); }
			else this.held = null;
			this.save();
			this.showHand();
			return t;
		}
		// Thing t stuck fast at world point c (its middle), not lying about (js/traps.js: a trap's
		// plug, till its trap takes it out: unstick): drawn as things lying about are, but still, flat along turn (radians about
		// the vertical, as ThingDraw's), size m across. Nothing takes it but its trap (unstick).
		stick(t,c,turn,size,tilt = 0) {	// tilt: radians its quad turns in its own plane (posed); none for a trap's plug
			t.stuck = { c: c, turn: turn, size: size, tilt: tilt };
			this.stuck.push( t );
		}
		unstick(t) {
			let i = this.stuck.indexOf( t );
			if( i < 0 ) throw new Error( 'Play.unstick: a '+t.name+' that isn\'t stuck' );
			this.stuck.splice( i, 1 );
			t.stuck = null;
		}
		// A container opened (Containers: what each holds), what it holds picked up (pickUp: into the
		// hand, onto its pile, or into the pack), and any food with it into the pack's count; the
		// container is gone, or, one that doesn't vanish, left empty. If none of what it holds has room
		// (fits), it stays shut, saying why; if only some has, it opens all the same, and the rest is
		// left lying where it stood, a thing lying about (Ken, 2 Dec 2026, u3). A sack holds food half the time
		// (SackFood), the same sack the same each game, by where it stands; an empty one is gone too;
		// carrying a sack, one is opened and left. And what else it holds (also: a sack's rocks), the
		// same way, after. broken (blow): it's gone whatever, and what has no room lies where it stood.
		open(hit,broken) {
			let c = Containers[hit.block.id];
			if( !c ) throw new Error( 'Play.open: a '+hit.block.id+', which isn\'t one of the Containers (js/play.js)' );
			let g = this.carving.grid, key = (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+g.z0);
			let floor = () => c.vanishes || broken ? this.fall( [ hit.x+0.5, hit.y+0.5, hit.z+0.01 ] ) : [ hit.x+0.5, hit.y+0.5, hit.z+hit.block.indent[1] ];
			if( this.emptied[key] ) {
				if( broken ) { delete this.emptied[key]; this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR ); this.notice( 'The '+c.name+' breaks: it was empty' ); return; }
				this.notice( 'The '+c.name+' is empty' );
				return;
			}
			let food = !!c.food && c.food( this, hit );
			let t = c.holds( this, hit ), also = c.also ? c.also( this, hit ) : [];
			if( !Array.isArray( also ) ) throw new Error( 'Play.open: the '+c.name+'\'s also gives '+also+', not a list of things (Containers)' );
			if( t && !broken ) {
				let why = this.noRoomFor(t);
				if( why ) { this.notice( why ); return; }	// it stays shut till there's room
			}
			if( food && this.food < FoodMax ) this.food += 1;
			if( c.vanishes || broken ) this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
			else {
				this.emptied[key] = true;
				if( c.opened ) this.world.setBlock( hit.x, hit.y, hit.z, this.openedAs( c, hit ) );
			}
			let at = floor(), from = [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ];	// where what has no room lies; where it flies from
			// What it holds and what else (also), each taken as far as there's room (fits), in turn, the
			// rest lying where the container stood: on the floor it stood on, or on it, one that stays.
			let says = [], lies = false, first = t;
			for( let th of ( t ? [ t ] : [] ).concat( also ) ) {
				let n = Math.min( th.count, this.fits( th ) );
				if( n < th.count ) { this.putDown( this.thing( th.name, th.count - n, null, th.slot ), at ); lies = true; th.count = n; }
				if( !n ) continue;
				says.push( th === first ? this.foundSays( th, food ) : th.count+' '+th.name+( th.count > 1 && !/s$/.test( th.name ) ? 's' : '' ) );
				this.pickUp( th, from );
			}
			if( food && !( first && first.count ) ) says.unshift( '+1 food, from a '+c.name+( c.none ? ' ('+c.none+')' : '' ) );	// none: why it gave nothing else, if it says
			let line = says.length ? ( broken ? 'The '+c.name+' breaks: ' : '' )+says.join( ', and ' ) : broken ? 'The '+c.name+' breaks: nothing in it' : 'The '+c.name+' is empty';	// broken, it says so before what it gave (n21)
			if( lies ) line += says.length ? '; no room for the rest, left on the floor' : ': what it held lies on the floor';
			this.notice( line );
			this.save();
			this.showPack();
		}
		// The block container c (Containers) at hit becomes, opened: its opened block, or, one that turns,
		// its twin facing the player (its front, y low built: <opened> facing y low, _BACK y high,
		// _LEFT x low, _RIGHT x high), so an open chest's lid swings up away from them.
		openedAs(c,hit) {
			let side = '';
			if( c.turns ) {
				let dx = this.body.pos.x - (hit.x+0.5), dy = this.body.pos.y - (hit.y+0.5);
				side = Math.abs( dx ) > Math.abs( dy ) ? ( dx < 0 ? '_LEFT' : '_RIGHT' ) : ( dy < 0 ? '' : '_BACK' );
			}
			let b = BlockType[ c.opened+side ];
			if( !b ) throw new Error( 'Play.openedAs: the '+c.name+' opens into '+c.opened+side+', which is no block (js/dataBlocks.js)' );
			return b;
		}
		// What a container's find says (open): a treasure, a weapon or a tool its use; a sack, its slots; else its count.
		foundSays(t,food) {
			if( Treasures[t.name] ) return 'A '+t.name+': '+Treasures[t.name].says;
			if( Weapons[t.name] ) return 'A '+t.name+': it '+Weapons[t.name].says+'; hold it in Use mode and tap an entity';
			if( Hurled[t.name] && Hurled[t.name].says ) return 'A '+t.name+': '+Hurled[t.name].says+'; hold it in Use mode and tap where to throw it';
			if( Uses[t.name] && Uses[t.name].what && PileMax[t.name] == 1 ) return 'A '+t.name+': in Use mode, it can '+Uses[t.name].what;
			if( t.name == 'sack' ) return 'A sack: kept in the pack, 2 more slots (net 1)'+( food ? ', and +1 food in it' : '' );
			return '+'+t.count+' '+t.name;
		}
		// ---------- what blows break ----------
		// A blow of damage at world point at, along way (radians, as yaw: away from whoever dealt it),
		// to the breakable block hit ({ x, y, z, block }; js/dataBlocks.js, Breakables): bits burst from
		// where it was struck (js/combat.js, burstAt); its hp spent (dents, by its grid block), it
		// breaks, its pieces flying apart along way as an entity's do (scatter), and gives what a tap
		// would (BreakAs: a door gone, a container opened, bones searched, a rack's weapon taken); a fluid
		// beside where it stood takes its place (flowIn).
		blow(hit,damage,at,way) {
			let b = hit.block.breaks;
			if( !b ) throw new Error( 'Play.blow: a '+hit.block.id+' doesn\'t break (js/dataBlocks.js, Breakables)' );
			let key = this.breakKey( hit ), left = ( key in this.dents ? this.dents[key] : b.hp ) - damage;
			this.combatNow().burstAt( at, b.bits );
			if( left > 1e-9 ) { this.dents[key] = left; return; }
			delete this.dents[key];
			this.combatNow().scatter( this.blockBoxes( hit, b.bits ), way, [ hit.x+0.5, hit.y+0.5, hit.z+0.4 ], b.bits );
			let how = BreakAs[ b.as ];
			if( !how || !this[how] ) throw new Error( 'Play.blow: a '+hit.block.id+' breaks as '+b.as+', which BreakAs (js/play.js) has no method for' );
			let cells = b.whole == 'touching' ? this.touchingOf( hit ) : this.wholeOf( hit );
			this[how]( hit, way );
			this.flowIn( cells );
		}
		// Each of cells ([x,y,z]) that is air now, a thing broken there (blow), taken by a fluid beside it, the four ways
		// round (Ken, 18 Dec 2026: "If I destroy a barrel or any container, and there is a block of a liquid adjacent to
		// it in a cardinal direction, then that liquid should take the place of this destroyed container"): the first
		// found, as the wet layer's (js/world.js, rewet). A cell filled may fill the next, round again till none does.
		flowIn(cells) {
			let w = this.world, left = cells.slice(), more = true;
			while( more ) {
				more = false;
				for( let i=left.length-1 ; i>=0 ; --i ) {
					let [x,y,z] = left[i];
					if( w.getBlock( x, y, z ) !== BlockType.AIR ) { left.splice( i, 1 ); continue; }
					let f = null;
					for( let [dx,dy] of Cardinal ) { let n = w.getBlock( x+dx, y+dy, z ); if( n.isFluid ) { f = n; break; } }
					if( !f ) continue;
					w.setBlock( x, y, z, f );
					left.splice( i, 1 );
					more = true;
				}
			}
		}
		// The key of the thing the breakable block hit is part of, for its hp (dents): its own grid block's,
		// or, one of several blocks that are one thing (breaks.whole), its lowest block's: a door's every
		// block touching ('touching'), a rack's the same block above and below ('column').
		breakKey(hit) {
			let w = this.world, b = hit.block.breaks, best = [ hit.x, hit.y, hit.z ];
			let lower = (x,y,z) => z < best[2] || ( z == best[2] && ( y < best[1] || ( y == best[1] && x < best[0] ) ) );
			if( b.whole == 'column' ) { while( w.getBlock( best[0], best[1], best[2]-1 ) === hit.block ) best[2] -= 1; }
			else if( b.whole == 'touching' ) { for( let c of this.touchingOf( hit ) ) if( lower( ...c ) ) best = c; }
			else if( b.whole == 'thing' ) { for( let c of this.wholeOf( hit ) ) if( lower( ...c ) ) best = c; }
			else if( b.whole !== null ) throw new Error( 'Play.breakKey: a '+hit.block.id+'\'s breaks.whole is '+b.whole+', not touching, column, thing or null (js/dataBlocks.js, BreakKinds)' );
			return this.gridKey( { x: best[0], y: best[1], z: best[2] } );
		}
		// The blocks of the one thing block hit is part of, as its breaks.whole says: its column ('column'),
		// every block touching it of the same thing ('thing': a piece's cells, js/dataBlocks.js Buildables),
		// every block touching it that breaks as it does ('touching': a door's), or itself alone (null).
		wholeOf(hit) {
			let b = hit.block.breaks;
			if( b.whole == 'touching' ) return this.touchingOf( hit );
			if( b.whole == 'column' ) return this.columnOf( hit );
			if( b.whole === null ) return [ [ hit.x, hit.y, hit.z ] ];
			if( b.whole != 'thing' ) throw new Error( 'Play.wholeOf: a '+hit.block.id+'\'s breaks.whole is '+b.whole+', not column, touching, thing or null' );
			let w = this.world, todo = [ [hit.x,hit.y,hit.z] ], seen = {}, out = [];
			while( todo.length ) {
				let [x,y,z] = todo.pop(), k = x+','+y+','+z;
				if( seen[k] || w.getBlock(x,y,z).thing !== hit.block.thing ) continue;
				seen[k] = true;
				out.push( [x,y,z] );
				todo.push( [x+1,y,z], [x-1,y,z], [x,y+1,z], [x,y-1,z], [x,y,z+1], [x,y,z-1] );
			}
			return out;
		}
		// Every block touching block hit (any of six ways, on and on) that breaks as it does: a door's blocks (breaks.whole 'touching').
		touchingOf(hit) {
			let w = this.world, as = hit.block.breaks.as, todo = [ [hit.x,hit.y,hit.z] ], seen = {}, out = [];
			while( todo.length ) {
				let [x,y,z] = todo.pop(), k = x+','+y+','+z, n = w.getBlock(x,y,z).breaks;
				if( seen[k] || !n || n.as != as ) continue;
				seen[k] = true;
				out.push( [x,y,z] );
				todo.push( [x+1,y,z], [x-1,y,z], [x,y+1,z], [x,y-1,z], [x,y,z+1], [x,y,z-1] );
			}
			return out;
		}
		// Stalk planks where a thing that was built of them (js/dataBlocks.js, planks) stood: as many as built it.
		planksFrom(block,at) {
			if( !( block.planks > 0 ) ) throw new Error( 'Play.planksFrom: a '+block.id+' isn\'t built of planks (js/dataBlocks.js, Buildables)' );
			this.putDown( this.thing( 'stalk plank', block.planks ), this.fall( at ) );
		}
		// Block hit's pieces, in the world, coloured color, for scatter: its parts' boxes; a block of
		// one shape, its box in eight (Ken: "I recognize they are only made of one block, so the block
		// spray will have to suffice").
		blockBoxes(hit,color) {
			let out = [], box = (i) => out.push( { c: [ hit.x+(i[2]+i[3])/2, hit.y+(i[4]+i[5])/2, hit.z+(i[0]+i[1])/2 ], h: [ (i[3]-i[2])/2, (i[5]-i[4])/2, (i[1]-i[0])/2 ], yaw: 0, color: color } );
			let b = hit.block;
			if( b.parts ) { for( let p of b.parts ) box( p.indent ); return out; }
			let n = b.indent;
			for( let a=0 ; a<2 ; ++a ) for( let e=0 ; e<2 ; ++e ) for( let f=0 ; f<2 ; ++f ) {
				let z0 = n[0] + (n[1]-n[0])*a/2, x0 = n[2] + (n[3]-n[2])*e/2, y0 = n[4] + (n[5]-n[4])*f/2;
				box( [ z0, z0+(n[1]-n[0])/2, x0, x0+(n[3]-n[2])/2, y0, y0+(n[5]-n[4])/2 ] );
			}
			return out;
		}
		// A wooden door broken: every block of it touching (a door's two blocks, open or shut) gone, and,
		// open, no longer one to shut (swungDoors).
		breakDoor(hit,way) {
			let w = this.world, todo = [ [hit.x,hit.y,hit.z] ], seen = {};
			while( todo.length ) {
				let [x,y,z] = todo.pop(), k = x+','+y+','+z, b = w.getBlock(x,y,z);
				if( seen[k] || !b.breaks || b.breaks.as != 'door' ) continue;
				seen[k] = true;
				if( x != hit.x || y != hit.y || z != hit.z ) this.combatNow().scatter( this.blockBoxes( { x: x, y: y, z: z, block: b }, b.breaks.bits ), way, [ x+0.5, y+0.5, z+0.4 ], b.breaks.bits );	// the one struck flew already (blow)
				w.setBlock( x, y, z, BlockType.AIR );
				let rec = this.swungDoors[k];	// open: every cell it swung from, air ones too, is no door now (shut)
				if( rec ) for( let [cx,cy,cz] of rec.cells ) delete this.swungDoors[ cx+','+cy+','+cz ];
				todo.push( [x+1,y,z], [x-1,y,z], [x,y+1,z], [x,y-1,z], [x,y,z+1], [x,y,z-1] );
			}
			this.planksFrom( hit.block, [ hit.x+0.5, hit.y+0.5, Math.min( hit.z, ...Object.keys( seen ).map( k => +k.split(',')[2] ) )+0.05 ] );	// every wooden door is a door's planks (Buildables)
			this.notice( 'The door breaks apart into '+hit.block.planks+' stalk planks' );
		}
		// A container broken: opened, as a tap does; and one built of planks (a chest, a barrel, a crate: js/dataBlocks.js,
		// Buildables) leaves them. A sack's or an urn's leave none: never built of planks.
		breakContainer(hit) {
			let b = hit.block;
			this.open( hit, true );
			if( b.planks !== null ) this.planksFrom( b, [ hit.x+0.5, hit.y+0.5, hit.z+0.05 ] );
		}
		// Bones broken: searched, as a tap does (search: they're gone, the gold among them taken); searched
		// already, only gone.
		breakBones(hit) {
			if( !this.searched[ this.gridKey( hit ) ] ) { this.search( hit ); return; }
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
			this.notice( 'The bones scatter' );
		}
		// A weapon rack broken: its blocks gone, the weapon it held (racksOf) taken, or, no room, on the floor.
		breakRack(hit) {
			let g = this.carving.grid, w = this.world, z = hit.z;
			while( w.getBlock( hit.x, hit.y, z-1 ) === hit.block ) --z;	// its lowest block
			let r = null, key = (hit.x+g.x0)+','+(hit.y+g.y0)+','+(z+g.z0);
			for( let zz=z ; w.getBlock( hit.x, hit.y, zz ) === hit.block ; ++zz ) w.setBlock( hit.x, hit.y, zz, BlockType.AIR );
			this.planksFrom( hit.block, [ hit.x+0.5, hit.y+0.5, z+0.05 ] );
			r = this.racks[key];
			if( !r ) { this.notice( 'The rack breaks' ); return; }
			delete this.racks[key];
			if( r.drawn ) this.render.freeShape( r.drawn );
			let t = this.thing( r.name, 1 ), from = [ r.at[0]+0.5, r.at[1]+0.5, r.at[2]+0.5 ];
			if( !this.fits( t ) ) { this.putDown( t, this.fall( from ) ); this.notice( 'The rack breaks; its '+t.name+' lies on the floor' ); return; }
			this.pickUp( t, from, () => this.notice( 'The rack breaks: '+this.foundSays( t ) ) );
		}
		// A bookcase tapped in reach (shelf; Ken, 8 Dec 2026: "tapping a book case also picks up the book, and
		// the book case visual changes"): its book into the hand or the pack (pickUp), and the bookcase
		// emptied, every block of it in its column (shelf.to); emptied already, it says so.
		takeFromShelf(hit) {
			let s = hit.block.shelf;
			if( !s.holds ) { this.notice( 'The shelves are empty' ); return; }
			let t = this.thing( s.holds, 1 ), why = this.noRoomFor( t );
			if( why ) { this.notice( why ); return; }
			let to = BlockType[ s.to ];
			if( !to ) throw new Error( 'Play.takeFromShelf: a '+hit.block.id+' empties into '+s.to+', which is no block (js/dataBlocks.js)' );
			for( let c of this.columnOf( hit ) ) this.world.setBlock( c[0], c[1], c[2], to );
			this.pickUp( t, [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ], () => this.notice( 'A '+t.name ) );
			this.save();
		}
		// The blocks of the thing whose block hit is, standing in its column: that block, and the same block
		// above and below it, bottom up.
		columnOf(hit) {
			let w = this.world, z = hit.z, out = [];
			while( w.getBlock( hit.x, hit.y, z-1 ) === hit.block ) --z;
			for( ; w.getBlock( hit.x, hit.y, z ) === hit.block ; ++z ) out.push( [ hit.x, hit.y, z ] );
			return out;
		}
		// Stalk furniture broken (BreakKinds furniture: a table, a bench, a cot, a bookcase; Ken, 8 Dec 2026:
		// "wooden (stalk) furniture gets 5 hp, and busts into a stack of five stalk planks ... anything lying
		// on or held by that furniture falls to the floor, not into the pack"): its blocks gone, all of it
		// (wholeOf); what it held (a bookcase's book: shelf) and what lay on it (dropFrom) fall to the floor;
		// the stalk planks it's built of lie where it stood (planksFrom; Ken: "all such objects, when
		// destroyed, yield the same plank count required to build them").
		breakFurniture(hit) {
			let cells = this.wholeOf( hit ), held = [], block = hit.block;
			for( let [x,y,z] of cells ) {
				let s = this.world.getBlock( x, y, z ).shelf;
				if( s && s.holds ) held.push( s.holds );
				this.world.setBlock( x, y, z, BlockType.AIR );
			}
			for( let [x,y,z] of cells ) this.dropFrom( x, y, z );
			let [x,y,z] = cells[0], at = [ x+0.5, y+0.5, z+0.5 ];
			for( let name of new Set( held ) ) this.putDown( this.thing( name, 1 ), this.fall( [ x+0.3, y+0.6, z+0.5 ] ) );	// one of each: a bookcase holds one book, however tall
			this.planksFrom( block, at );
			this.notice( 'It breaks into '+block.planks+' stalk planks' );
			this.save();
		}
		// What lay in or on block x,y,z, now gone (breakFurniture): it falls to whatever is under it,
		// lying about, posed no more (a table's, flat; a spear lodged there).
		dropFrom(x,y,z) {
			for( let t of this.things ) {
				if( t.flight || !t.at || Math.floor( t.at[0] ) != x || Math.floor( t.at[1] ) != y || t.at[2] < z - 1e-6 || t.at[2] > z + 1 + 1e-6 ) continue;
				t.pose = null;
				t.at = this.fall( [ t.at[0], t.at[1], Math.max( t.at[2], z + 0.05 ) ] );
			}
		}
		// A locked door: with a key, the key is spent and the whole door is gone, every door block
		// touching the one tapped (Ken, 30 Nov 2026: "tapping it while keyCount>0 removes the door");
		// without, it says so. A key in the hand is spent first, one off its pile, and only with
		// none there one from the pack (Ken, 2 Dec 2026: "keys in hand also, preferentially, unlock a
		// locked door").
		unlock(hit) {
			if( hit.block.barred ) { this.unbar(hit); return; }
			if( hit.block.plain ) { this.swing(hit); return; }
			let held = this.held && this.held.name == 'key';
			if( !held && this.keys == 0 ) { this.notice( 'Locked: it needs a key, from a plinth' ); return; }
			if( held ) {
				this.held.count -= 1;
				if( !this.held.count ) this.held = null;
			}
			else this.keys -= 1;
			this.openDoor(hit);
			let left = this.keys + ( this.held && this.held.name == 'key' ? this.held.count : 0 );	// the hand's too
			this.notice( 'Unlocked'+( left ? ': '+left+' key'+(left==1?'':'s')+' left' : '' ) );
			this.save();
			if( held ) this.showHand();
		}
		// A barred door (js/carve.js, barDoor): from the passage's side the bar lifts and the door
		// opens, no key needed; from the other side it stays shut, saying why.
		unbar(hit) {
			let [hx,hy,hz] = [ hit.x+this.carving.grid.x0, hit.y+this.carving.grid.y0, hit.z+this.carving.grid.z0 ];
			let barred = this.carving.barred.find( d => d.blocks.some( ([x,y,z]) => x == hx && y == hy && z == hz ) );
			if( !barred ) throw new Error( 'Play: a barred door at ('+hit.x+','+hit.y+','+hit.z+') that isn\'t one the carving made (Carving.barred)' );
			let [bx,by] = this.carving.worldPos( barred.blocks[0] );
			let b = this.body;
			let side = (b.pos.x - (bx+0.5))*barred.inward.x + (b.pos.y - (by+0.5))*barred.inward.y;
			if( side <= 0 ) { this.notice( 'Barred from the other side' ); return; }
			this.openDoor(hit);
			this.notice( 'You lift the bar: the door opens' );
			this.save();
		}
		// A plain door (js/dataBlocks.js, PLAIN_DOOR; Ken, 3 Dec 2026, h11: "yes, and make it work.
		// player taps to open"): no lock, so no key needed or spent. A tap on it shut swings it open; a
		// tap on its leaf, open, swings it shut, unless someone stands in the doorway (no one is shut
		// in a door's block).
		// A portcullis (js/dataBlocks.js, PORTCULLIS_*), the same way: a tap on it shut lifts it; a tap
		// on its points, hanging under the lintel, drops it, unless someone stands under it.
		swing(hit) {
			if( hit.block.portcullis ) {
				if( hit.block.moving ) { this.notice( 'The portcullis is moving' ); return; }
				// Jammed shut, a tap on its wedge (under its points, at the floor) knocks it out (Ken, 8 Dec 2026:
				// "tapping the wedge unjams it"); jammed up, a wrench frees it.
				if( hit.block.jammed && !hit.block.swung && this.onWedge( hit ) ) { this.jam( hit ); return; }
				if( this.jammedAt( hit ) ) { this.notice( hit.block.swung ? 'The portcullis is jammed up: a wrench frees it' : 'The portcullis is jammed shut: tap the brass wedge under it' ); return; }
				if( hit.block.swung ) {
					let who = this.shut( hit.x, hit.y, hit.z );
					this.notice( who ? 'The portcullis won\'t drop: '+( who == 'you' ? 'you\'re' : who+' is' )+' under it' : 'The portcullis drops' );
					return;
				}
				if( this.mineGateHeld( hit ) ) return;
				this.lift( hit.x, hit.y, hit.z );
				this.notice( 'The portcullis rises' );
				return;
			}
			if( hit.block.swung ) {
				let who = this.shut( hit.x, hit.y, hit.z );
				this.notice( who ? 'The door won\'t shut: '+( who == 'you' ? 'you\'re' : who+' is' )+' in the doorway' : 'The door swings shut' );
				return;
			}
			this.swingOpen( hit.x, hit.y, hit.z );
			this.notice( 'The door swings open' );
		}
		// Swings open the plain door whose block is at world x,y,z, shut (the player's tap, an entity
		// reaching it: js/entities.js, move): every shut plain door block touching it. Each turns
		// edge-on against the jamb on one side of its column, across the way through (OPEN_DOOR_<side>:
		// the low side's if it's a wall, else the high side's); a column with no wall either side (the
		// middle of a door 3 wide) opens to air. A portcullis there lifts instead (lift), as one reaching
		// it can't tell them apart (js/entities.js, move; js/walkTest.js).
		swingOpen(x,y,z) {
			let w = this.world, cells = [], todo = [ [x,y,z] ], seen = {};
			if( !w.getBlock(x,y,z).plain || w.getBlock(x,y,z).swung ) throw new Error( 'Play.swingOpen: no shut plain door at ('+x+','+y+','+z+'), but '+w.getBlock(x,y,z).id );
			if( w.getBlock(x,y,z).portcullis ) { this.lift( x, y, z ); return; }
			while( todo.length ) {
				let [cx,cy,cz] = todo.pop(), k = cx+','+cy+','+cz, b = w.getBlock(cx,cy,cz);
				if( seen[k] || !b.plain || b.swung || b.portcullis ) continue;
				seen[k] = true;
				cells.push( [ cx, cy, cz, b ] );
				todo.push( [cx+1,cy,cz], [cx-1,cy,cz], [cx,cy+1,cz], [cx,cy-1,cz], [cx,cy,cz+1], [cx,cy,cz-1] );
			}
			// The way through: along x if open (not a door) either side of one of its blocks along x, else along y.
			let open = (bx,by,bz) => { let b = w.getBlock(bx,by,bz); return ( b.passable || b.isFluid ) && !b.door; };
			let alongX = cells.some( ([cx,cy,cz]) => open(cx-1,cy,cz) && open(cx+1,cy,cz) );
			if( !alongX && !cells.some( ([cx,cy,cz]) => open(cx,cy-1,cz) && open(cx,cy+1,cz) ) ) throw new Error( 'Play.swingOpen: the plain door at ('+x+','+y+','+z+') has no way through it, open on both sides along x or y' );
			let [lo,hi,sx,sy] = alongX ? [ 'FRONT', 'BACK', 0, 1 ] : [ 'LEFT', 'RIGHT', 1, 0 ];
			let rec = { cells: [] };
			for( let [cx,cy,cz,b] of cells ) {
				let wall = (s) => { let n = w.getBlock( cx+s*sx, cy+s*sy, cz ); return !n.passable && !n.isFluid && !n.door; };
				let side = wall(-1) ? lo : wall(1) ? hi : null;
				let to = side ? BlockType[ 'OPEN_DOOR_'+( b.latch ? 'LATCH_' : '' )+side ] : BlockType.AIR;
				if( !to ) throw new Error( 'Play.swingOpen: no block OPEN_DOOR_'+( b.latch ? 'LATCH_' : '' )+side+' (js/dataBlocks.js)' );
				rec.cells.push( [ cx, cy, cz, b ] );
				w.setBlock( cx, cy, cz, to );
				this.swungDoors[ cx+','+cy+','+cz ] = rec;
			}
		}
		// Swings shut the open plain door whose block (its leaf, or air where it stood) is at world
		// x,y,z, as it stood. Returns who stands in its way ('you', 'a ghoul'), leaving it open, or null.
		shut(x,y,z) {
			let rec = this.swungDoors[ x+','+y+','+z ];
			if( !rec ) throw new Error( 'Play.shut: no open plain door at ('+x+','+y+','+z+') in Play.swungDoors (swingOpen opens one)' );
			let hw = this.body.halfWidth();	// an entity's body's is the same (js/body.js, Physics.halfWidth)
			let inIt = (p,h) => rec.cells.some( ([cx,cy,cz]) => p.x+hw > cx && p.x-hw < cx+1 && p.y+hw > cy && p.y-hw < cy+1 && p.z+h > cz && p.z < cz+1 );
			if( inIt( this.body.pos, this.body.getHeadHeight() ) ) return 'you';
			if( this.entities ) for( let m of this.entities.list ) if( !m.dead && inIt( m.pos, m.body.getHeadHeight() ) ) return 'a '+m.kind;	// none with ?entities=0
			// A portcullis (up: only one up is in swungDoors) drops: solid at once, its blocks its own as it lands (frame).
			let p = rec.portcullis;
			if( p && p.jammed ) return 'jammed';	// jammed up (jam): it stays
			if( p ) { p.state = 'dropping'; p.at = gameTime(); }
			for( let [cx,cy,cz,b] of rec.cells ) {
				this.world.setBlock( cx, cy, cz, p ? BlockType.PORTCULLIS_MOVING : b );
				delete this.swungDoors[ cx+','+cy+','+cz ];
			}
			return null;
		}
		// Whether the tap that hit a jammed shut portcullis (hit: castRay's, its ray o, d) meets its wedge
		// (a block's wedge: js/dataBlocks.js, PORTCULLIS_TEETH_JAMMED_*), under its points at the floor, the
		// grate in the way or not (one standing at it looks down through it), within WedgePad of its box.
		onWedge(hit) {
			let w = this.world;
			for( let z=hit.z ; z>=hit.z-1 ; --z ) {
				let b = w.getBlock( hit.x, hit.y, z ), q = b.wedge;
				if( !q ) continue;
				let pad = [ q[0]-WedgePad, q[1]+WedgePad, q[2]-WedgePad, q[3]+WedgePad, q[4]-WedgePad, q[5]+WedgePad ];
				return !!boxHit( hit.o, hit.d, pad, hit.x, hit.y, z );
			}
			return false;
		}
		// Whether the portcullis block hit is jammed (jam): shut, its blocks say; up, its record.
		jammedAt(hit) {
			if( hit.block.jammed ) return true;
			let rec = hit.block.swung && this.swungDoors[ hit.x+','+hit.y+','+hit.z ];
			return !!( rec && rec.portcullis && rec.portcullis.jammed );
		}
		// The wrench on a portcullis (Ken, 7 Dec 2026: "The wrench can jam, or unjam, a portcullis.
		// entities capable of manipulating doors can not move a jammed portcullis"): jammed or freed.
		// Shut, every block of it touching is its jammed twin (PORTCULLIS_*JAMMED_*: a wedge under its
		// points) or back; up, its record says so (rec.portcullis.jammed), and it won't drop (shut).
		jam(hit) {
			let w = this.world, b0 = hit.block;
			if( b0.moving ) { this.notice( 'The portcullis is moving' ); return; }
			if( b0.swung ) {
				let rec = this.swungDoors[ hit.x+','+hit.y+','+hit.z ];
				if( !rec || !rec.portcullis ) throw new Error( 'Play.jam: a raised portcullis at ('+hit.x+','+hit.y+','+hit.z+') with no record in swungDoors (risen)' );
				rec.portcullis.jammed = !rec.portcullis.jammed;
				this.notice( rec.portcullis.jammed ? 'You jam the portcullis up' : 'You free the portcullis' );
				return;
			}
			let on = !b0.jammed, todo = [ [hit.x,hit.y,hit.z] ], seen = {};
			while( todo.length ) {
				let [x,y,z] = todo.pop(), k = x+','+y+','+z, b = w.getBlock(x,y,z);
				if( seen[k] || !b.portcullis || b.swung || b.moving ) continue;
				seen[k] = true;
				let twin = BlockType[ on ? b.id.replace( /_(X|Y)$/, '_JAMMED_$1' ) : b.id.replace( '_JAMMED_', '_' ) ];
				if( !twin || twin.jammed !== on ) throw new Error( 'Play.jam: '+b.id+' has no '+( on ? 'jammed' : 'free' )+' twin (js/dataBlocks.js, PORTCULLIS_*JAMMED_*)' );
				w.setBlock( x, y, z, twin );
				todo.push( [x+1,y,z], [x-1,y,z], [x,y+1,z], [x,y-1,z], [x,y,z+1], [x,y,z-1] );
			}
			this.notice( on ? 'You jam the portcullis shut' : 'You free the portcullis' );
		}
		// The wrench (Uses.wrench) on the block hit: a portcullis jammed or freed (jam); a trap's part,
		// the trap taken apart (js/traps.js, takeApart): its blocks as they were before it, and what it
		// yields (and any plugs in it) into the hand or the pack, the rest on the floor before it.
		wrench(hit,x,y) {
			if( hit.block.wrenchTo ) { this.unpipe( hit ); return; }
			if( hit.block.portcullis ) { this.jam( hit ); return; }
			let trap = this.traps.partOf( hit.x, hit.y, hit.z );
			// A door only standing open (swung; Ken, 8 Dec 2026: "wrench only works on open doors, so it can not take a locked one").
			if( !trap && hit.block.breaks && hit.block.breaks.as == 'door' && !hit.block.swung ) { this.miss(x,y); this.notice( 'Its hinges are out of reach while it\'s shut: open it first' ); return; }
			if( !trap && hit.block.breaks && hit.block.breaks.as == 'door' ) { this.unhinge( hit ); return; }
			if( !trap && Containers[hit.block.id] && Containers[hit.block.id].lid ) { this.unlid( hit ); return; }
			if( !trap ) { this.miss(x,y); this.notice( 'A wrench can only '+Uses.wrench.what ); return; }
			let things = this.traps.takeApart( trap ), b = this.body;
			let near = this.fall( [ ( hit.x+0.5 + b.pos.x )/2, ( hit.y+0.5 + b.pos.y )/2, Math.max( hit.z+1, b.pos.z )+0.3 ] );
			let says = [];
			for( let th of things ) {
				let n = Math.min( th.count, this.fits( th ) );
				says.push( th.count+' '+th.name+( th.count > 1 && !/s$/.test( th.name ) ? 's' : '' ) );
				if( n < th.count ) this.putDown( this.thing( th.name, th.count - n ), near );
				th.count = n;
				if( n ) this.pickUp( th, [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ] );
			}
			this.notice( 'You take the '+trap.kindName+' apart'+( says.length ? ': '+says.join( ', ' ) : '' ) );
			this.save();
		}
		// The wrench on a gas lamp or its pipe (js/oilLights.js, Wrenched; Ken, 9 Dec 2026: "using a wrench on the
		// green gas lanterns does take them down, but then green [gas] sprays out, and spreads"; d3, the wrench
		// shuts it): the block it leaves (wrenchTo), what one gets (wrenchGives: the gas lantern), and the
		// leak begun or stopped (js/gas.js: the block's leaks).
		unpipe(hit) {
			let b = hit.block, to = BlockType[ b.wrenchTo ], give = b.wrenchGives ? this.thing( b.wrenchGives, 1 ) : null;
			if( !to ) throw new Error( 'Play.unpipe: a '+b.id+' wrenches to '+b.wrenchTo+', which is no block (js/oilLights.js, Wrenched)' );
			if( give ) { let why = this.noRoomFor( give ); if( why ) { this.notice( why ); return; } }
			this.world.setBlock( hit.x, hit.y, hit.z, to );
			this.gas.placed( hit.x, hit.y, hit.z );
			let says = to.leaks > 0 ? ( give ? 'You take the '+give.name+' off its pipe: marsh gas hisses out' : 'You open the pipe: marsh gas hisses out' ) : 'You shut the pipe';
			if( give ) this.pickUp( give, [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ], () => this.notice( says ) );
			else this.notice( says );
			this.sound( to.leaks > 0 ? 'Hiss' : 'Clank' );
			this.save();
		}
		// A blast of marsh gas with one's head in it (js/gas.js, reach): hurt burned away, knocked knock blocks
		// along way (radians, as yaw), the view shaken; soaked in oil, one catches (Ken: "in the gas you get
		// burned. oil gets on fire").
		blasted(hurt,way,knock,t) {
			let body = this.body;
			this.combatNow().struck();
			if( !body.climb ) body.hop( Math.sin(way)*knock, Math.cos(way)*knock, 0.35 );
			this.notice( 'The gas goes up round you!' );
			this.burned( hurt, t, null );
		}
		// Ears ringing from a blast of marsh gas (js/gas.js, ring; Ken: "the sound *ringing* shows and no other
		// sound comes through"; "duration tuned to the force of the explosion"): till until, the sound area shows
		// only Ringing (sound); shake, a near one: the view shaken too. A shorter ringing doesn't cut a longer short.
		deafen(until,shake) {
			if( until <= this.deafUntil ) return;
			if( shake ) this.combatNow().struck();
			if( this.ringEl ) this.ringEl.remove();
			this.deafUntil = 0;
			this.ringEl = this.sound( '*Ringing*', GameTime.wallFor( until - gameTime() )*1000 );	// shown in wall time, as long as it rings in game time
			this.deafUntil = until;
		}
		// The flash of a blast of marsh gas seen near (js/gas.js, blast): the view lit orange a moment.
		flash() {
			if( !this.flashEl ) { this.flashEl = document.createElement('div'); this.flashEl.id = 'playFlash'; document.body.appendChild( this.flashEl ); }
			this.flashEl.animate( [ { opacity: 0.75 }, { opacity: 0 } ], { duration: 450, easing: 'ease-out' } );
		}
		// The wrench on a wooden door (Ken, 8 Dec 2026: "wrench on a door puts the door in your hand"): every
		// block of it touching gone, as a broken door's (breakDoor), and a door (Bulky) in the hand, the
		// wrench to the pack (pickUp).
		unhinge(hit) {
			let w = this.world, todo = [ [hit.x,hit.y,hit.z] ], seen = {};
			while( todo.length ) {
				let [x,y,z] = todo.pop(), k = x+','+y+','+z, b = w.getBlock(x,y,z);
				if( seen[k] || !b.breaks || b.breaks.as != 'door' ) continue;
				seen[k] = true;
				w.setBlock( x, y, z, BlockType.AIR );
				delete this.dents[ this.gridKey( { x: x, y: y, z: z } ) ];
				let rec = this.swungDoors[k];	// open: every cell it swung from is no door now
				if( rec ) for( let [cx,cy,cz] of rec.cells ) delete this.swungDoors[ cx+','+cy+','+cz ];
				todo.push( [x+1,y,z], [x-1,y,z], [x,y+1,z], [x,y-1,z], [x,y,z+1], [x,y,z-1] );
			}
			this.pickUp( this.thing( 'door', 1 ), [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ] );
			this.notice( 'You take the door off its hinges: held, it shields you' );
			this.save();
		}
		// The wrench on a chest, shut or open (Containers, lid; Ken, 8 Dec 2026: "using a wrench on a chest
		// makes a topless chest, and gives you the top as a one block high shield"): the chest its lid
		// block (lid, CHEST_TOPLESS), searched or not as it was, and its lid (Bulky) in the hand.
		unlid(hit) {
			let c = Containers[hit.block.id], to = BlockType[c.lid];
			if( !to ) throw new Error( 'Play.unlid: the '+c.name+'\'s lid leaves a '+c.lid+', which is no block (js/dataBlocks.js)' );
			this.world.setBlock( hit.x, hit.y, hit.z, to );
			this.pickUp( this.thing( 'chest lid', 1 ), [ hit.x+0.5, hit.y+0.5, hit.z+0.8 ] );
			this.notice( 'You take the lid off the '+c.name+': held, it shields you' );
			this.save();
		}
		// Lifts the portcullis whose block is at world x,y,z, shut (a tap, or one with hands reaching
		// it: swingOpen): every shut portcullis block touching it. Its blocks leave the grid, solid and
		// unseen while it rises (PORTCULLIS_MOVING), and it is drawn apart, rising PortcullisLift
		// (Renderer's drawShapes); up, the doorway is open (frame: up). One moving, rising or
		// dropping, is left to finish: nothing happens now (one with hands tries again as it comes).
		// A working mine's gate (js/carve.js, hangGate; Ken, 10 Dec 2026: "chat with the foreman before
		// entering"): held shut till one has talked with the foreman, who raises it (mineTalk). True if it
		// held, said so. Any other portcullis, or none in a mine, false.
		mineGateHeld(hit) {
			let c = this.carving, at = c ? c.gate : null;	// the Finish's gate (js/carve.js, hangGate), or null: none
			if( !at || this.mineGateTalked === c ) return false;
			let theGate = at.blocks.some( b => { let [x,y,z] = c.worldPos( b ); return x == hit.x && y == hit.y && z == hit.z; } );
			if( !theGate ) return false;
			let T = MineParts.MineTalk;
			this.notice( T.who.foreman+': "'+T.foreman.held+'"' );
			return true;
		}
		// Tapped, a mine's dweller (js/organizeMine.js, MineTalk): the foreman, within TalkReach, talks of
		// the gate, and raises it if one says so; a peaceful dweller not angered answers with a bark. True
		// if it took the tap; a hostile one, or one too far, false (the tap goes on as for any entity).
		mineTalk(who) {
			let m = who.m, T = MineParts.MineTalk, D = MineParts.Dwellers, c = this.carving;
			if( who.t > TalkReach ) return false;
			if( m.mine == 'foreman' ) {
				let at = c.gate;
				if( !at ) throw new Error( 'Play.mineTalk: a foreman in a mine with no gate (js/carve.js, hangGate)' );
				// Whether the gate is up, by its blocks in the world (not by whether one talked: it may have been
				// let down again, and the page reloaded since).
				let [x,y,z] = c.worldPos( at.blocks[0] ), b = this.world.getBlock(x,y,z), shut = b.portcullis && !b.swung && !b.moving;
				let raise = () => {
					this.mineGateTalked = c;
					let b = this.world.getBlock(x,y,z);
					if( b.portcullis && !b.swung && !b.moving ) { this.lift( x, y, z ); this.notice( 'The portcullis rises' ); }
				};
				// Up, he says so in passing, nothing to answer (Ken, 11 Dec 2026: "you have to click ok forever
				// after he lets you through"); shut, he asks.
				if( !shut ) this.notice( T.who.foreman+': "'+T.foreman.again+'"' );
				else this.quests.say( T.who.foreman+': "'+T.foreman.greet+'"', [ [ T.foreman.open, raise ], [ T.foreman.wait, null ] ] );
				return true;
			}
			if( !D[m.mine] ) throw new Error( 'Play.mineTalk: a mine\'s dweller is '+m.mine+', not one of Dwellers (js/organizeMine.js)' );
			if( !D[m.mine].peaceful || m.angry ) return false;
			this.bark( m );
			return true;
		}
		// ---------- a mine's lift (js/organizeMine.js, lift) ----------
		// Ken, 10 Dec 2026: "a lift that brings us down a one by one or two by two shaft. such elevators are
		// notorious for making everything jitter ... make sure that such a thing does not happen ... someone
		// who is on a lift and is in the middle of jumping it is okay for the lifts to descend without moving
		// them downward". Its deck is a box apart from the blocks (world.movers: js/body.js, meets), its top
		// at z. Each frame, before any body moves (Play.frame runs first: index.html, stepGame), it goes to
		// where game time puts it (from z0 at t0, LiftSpeed a second toward its stop), and the same step
		// carries each body standing on it (on its top, not rising: one in a jump is left to fall as it
		// will) by the same dz; rising, any body it meets is lifted onto it. The body then moves from there,
		// on a deck already where it is this frame, and the eye is drawn after (no step smoothing: eyeLag is
		// only a step up's), so nothing lags a frame behind. Ken, 11 Dec 2026: "I don't think the lift needs
		// to be talking to us ... we need simplicity": it says nothing; buttons only (liftTap).
		liftFrame(now) {
			let c = this.carving;
			if( !c || !c.lift ) return;
			let L = c.liftNow;
			if( !L ) {
				let cols = c.lift.cols.map( ([x,y]) => c.worldPos( [ x, y, c.lift.stops[0] ] ) );
				// next: a level called while it moved, gone to when it stops (liftCall). panel: the column its
				// buttons ride in, against the shaft's south wall at its east (js/dataBlocks.js, LIFT_PANEL).
				L = c.liftNow = { cols: cols.map( ([x,y]) => [x,y] ), stops: c.lift.stops.map( z => c.worldPos( [ c.lift.cols[0][0], c.lift.cols[0][1], z ] )[2] ), level: 0, to: null, next: null, z0: 0, t0: 0, z: 0, box: new Float64Array( 6 ), movers: null, shape: null, panel: null, speed: c.lift.speed };	// movers: the world's list it's in (set below)
				L.z = L.stops[0];
				let xs = L.cols.map( q => q[0] ), ys = L.cols.map( q => q[1] );
				L.box[0] = Math.min( ...xs ) + 0.01; L.box[3] = Math.max( ...xs ) + 0.99;
				L.box[1] = Math.min( ...ys ) + 0.01; L.box[4] = Math.max( ...ys ) + 0.99;
				L.panel = [ Math.max( ...xs ), Math.min( ...ys ) ];
			}
			if( this.world.movers !== L.movers ) this.world.movers = L.movers = [ L.box ];
			let was = L.z;
			if( L.to !== null ) {
				let goal = L.stops[L.to], way = Math.sign( goal - L.z0 ), gone = L.speed*( now - L.t0 );
				if( gone >= Math.abs( goal - L.z0 ) ) {
					L.z = goal; L.level = L.to; L.to = null;
					if( L.next !== null ) { let k = L.next; L.next = null; if( k != L.level ) this.liftGo( k ); }
				}
				else L.z = L.z0 + way*gone;
			}
			let dz = L.z - was, B = L.box;
			B[2] = L.z - 1; B[5] = L.z;
			if( dz === 0 ) return;
			let carry = (b) => {
				let hw = b.halfWidth(), p = b.pos;
				if( p.x + hw <= B[0] || p.x - hw >= B[3] || p.y + hw <= B[1] || p.y - hw >= B[4] ) return;
				let riding = Math.abs( p.z - was ) < LiftSnap && b.velocity.z <= LiftSnap && !b.climb;
				if( riding ) { b.pos = new Vector( p.x, p.y, p.z + dz ); b.fallTop = null; }
				else if( dz > 0 && p.z < L.z && p.z + b.getHeadHeight() > L.z - 1 ) b.pos = new Vector( p.x, p.y, L.z );	// met rising: onto it
			};
			carry( this.body );
			if( this.entities ) for( let m of this.entities.list ) if( !m.dead ) carry( m.body );
		}
		// The lift sets off for level k's stop, from where it is, now.
		liftGo(k) {
			let L = this.carving.liftNow;
			L.to = k; L.z0 = L.z; L.t0 = gameTime();
		}
		// A tap on the lift's buttons within Reach, before whatever else it meets (till): on its panel, up
		// goes a level up, down a level down, if there is one and it isn't moving; a landing's call button
		// (js/dataBlocks.js, liftCall) brings it to that landing, or after it stops if it's moving. True if
		// it took the tap.
		liftTap(o,d,till) {
			let L = this.carving && this.carving.liftNow;
			if( !L ) return false;
			// Its panel faces north (the shaft is south of its landings: js/organizeMine.js): where the ray
			// crosses its buttons' face, the button nearest, within LiftPad of it.
			let far = Math.min( till, Reach ), parts = BlockType.LIFT_PANEL.parts, P = L.panel;
			let face = P[1] + parts[1].indent[5], t = d[1] < 0 ? ( face - o[1] )/d[1] : -1;
			if( t > 0 && t <= far ) {
				let x = o[0] + d[0]*t - P[0], z = o[2] + d[2]*t - ( L.z + 1 ), best = null, bestD = Infinity;
				for( let [part,way] of [ [ 1, -1 ], [ 2, 1 ] ] ) {
					let n = parts[part].indent, top = parts[part].top || n.slice( 2 );	// its widest across, at its foot or its top
					let x0 = Math.min( n[2], top[0] ) - LiftPad, x1 = Math.max( n[3], top[1] ) + LiftPad;
					if( x < x0 || x > x1 || z < n[0] - LiftPad || z > n[1] + LiftPad ) continue;
					let dist = Math.abs( z - ( n[0] + n[1] )/2 );
					if( dist < bestD ) { bestD = dist; best = way; }
				}
				if( best !== null ) {
					let k = L.level + best;
					if( L.to === null && k >= 0 && k < L.stops.length ) this.liftGo( k );
					return true;
				}
			}
			let hit = castRay( this.world, o, d, far, (b) => b.liftCall );
			if( !hit || !hit.block.liftCall ) return false;
			let k = L.stops.reduce( (best,z,j) => Math.abs( z + 1 - hit.z ) < Math.abs( L.stops[best] + 1 - hit.z ) ? j : best, 0 );
			if( L.to !== null ) L.next = k;
			else if( k != L.level ) this.liftGo( k );
			return true;
		}
		// A mine's dwellers' barks (js/organizeMine.js, MineTalk; Ken, 10 Dec 2026: "give miners interesting
		// barks"): one near enough says a line now and then, by game time, each no oftener than BarkAgain,
		// any two BarkApart apart. Looked at every BarkLook s, not every frame.
		mineFrame(now) {
			let c = this.carving;
			if( !c || !c.mine || !this.entities ) return;
			if( this.barkLooked !== undefined && now - this.barkLooked < BarkLook ) return;
			this.barkLooked = now;
			let P = MineParts, b = this.body.pos;
			if( this.barkLast !== undefined && now - this.barkLast < P.BarkApart ) return;
			for( let m of this.entities.list ) {
				if( !m.mine || !P.MineTalk.barks[m.mine] || m.dead ) continue;	// a foreman, vermin and guardians don't bark
				if( m.barked !== undefined && now - m.barked < P.BarkAgain ) continue;
				if( Math.hypot( m.pos.x - b.x, m.pos.y - b.y, m.pos.z - b.z ) > P.BarkReach ) continue;
				this.bark( m );
				return;
			}
		}
		bark(m) {
			let P = MineParts, T = P.MineTalk, lines = T.barks[m.mine];
			if( !lines ) throw new Error( 'Play.bark: no barks for a mine\'s '+m.mine+' (js/organizeMine.js, MineTalk.barks)' );
			let all = lines.any.concat( lines[ this.carving.mine.purpose ] || [] );	// a purpose's own lines are optional: the wildcatters' and kobolds' have none
			let line = all[ Math.floor( Random.Play.randomFloat * all.length ) ];
			let now = gameTime();
			m.barked = this.barkLast = now;
			this.notice( T.who[m.mine]+': "'+line+'"' );
		}
		lift(x,y,z) {
			let w = this.world, cells = [], todo = [ [x,y,z] ], seen = {};
			let b0 = w.getBlock(x,y,z);
			if( !b0.portcullis || b0.swung ) throw new Error( 'Play.lift: no shut portcullis at ('+x+','+y+','+z+'), but '+b0.id );
			if( b0.moving || b0.jammed ) return;	// jammed, nothing lifts it (jam): one with hands tries in vain
			while( todo.length ) {
				let [cx,cy,cz] = todo.pop(), k = cx+','+cy+','+cz, b = w.getBlock(cx,cy,cz);
				if( seen[k] || !b.portcullis || b.swung || b.moving ) continue;
				seen[k] = true;
				cells.push( [ cx, cy, cz, b ] );
				todo.push( [cx+1,cy,cz], [cx-1,cy,cz], [cx,cy+1,cz], [cx,cy-1,cz], [cx,cy,cz+1], [cx,cy,cz-1] );
			}
			for( let [cx,cy,cz,b] of cells ) if( !BlockType[ 'PORTCULLIS_UP_'+b.across ] ) throw new Error( 'Play.lift: no block PORTCULLIS_UP_'+b.across+' for '+b.id+' (js/dataBlocks.js: across is X or Y)' );
			for( let [cx,cy,cz] of cells ) w.setBlock( cx, cy, cz, BlockType.PORTCULLIS_MOVING );
			this.portcullises.push( { cells: cells, portcullis: { state: 'rising', at: gameTime(), drawn: null } } );
		}
		// The portcullis of rec, risen: its doorway open, each column's top PORTCULLIS_UP_<across>,
		// where its points hang, a tap there dropping it (swing, shut), the rest air; in swungDoors,
		// as an open plain door, so a ghoul through it drops it behind it (js/entities.js, closeBehind).
		risen(rec) {
			let seen = {};
			for( let [cx,cy,cz] of rec.cells ) seen[ cx+','+cy+','+cz ] = true;
			for( let [cx,cy,cz,b] of rec.cells ) {
				this.world.setBlock( cx, cy, cz, seen[ cx+','+cy+','+(cz+1) ] ? BlockType.AIR : BlockType[ 'PORTCULLIS_UP_'+b.across ] );
				this.swungDoors[ cx+','+cy+','+cz ] = rec;
			}
			rec.portcullis.state = 'up';
		}
		// How high the portcullis of rec (lift) is lifted at time now: rising to PortcullisLift over
		// PortcullisRise, easing in and out; up, there; dropping (shut), falling as a weight does,
		// reaching the floor in PortcullisDrop.
		liftOf(rec,now) {
			let p = rec.portcullis, s = now - p.at;
			if( p.state == 'up' ) return PortcullisLift;
			if( p.state == 'rising' ) {
				let u = Math.min( 1, s / PortcullisRise );
				return PortcullisLift * u*u*(3-2*u);
			}
			if( p.state == 'dropping' ) return Math.max( 0, PortcullisLift * ( 1 - (s/PortcullisDrop)*(s/PortcullisDrop) ) );
			throw new Error( 'Play.liftOf: a portcullis neither rising, up nor dropping, but '+p.state );
		}
		// The whole locked door: every locked door block touching the one tapped.
		openDoor(hit) {
			let todo = [ [hit.x,hit.y,hit.z] ], seen = {};
			while( todo.length ) {
				let [x,y,z] = todo.pop(), k = x+','+y+','+z;
				if( seen[k] || !this.world.getBlock(x,y,z).door || this.world.getBlock(x,y,z).plain ) continue;
				seen[k] = true;
				this.world.setBlock( x, y, z, BlockType.AIR );
				todo.push( [x+1,y,z], [x-1,y,z], [x,y+1,z], [x,y-1,z], [x,y,z+1], [x,y,z-1] );
			}
		}
		// The dungeon level of world height z: 1 at the entrance's floor and above, one more for each
		// GoldDepth blocks below it (Ken: a chest gives "gold equal to dungeon level").
		levelOf(z) {
			return 1 + Math.max( 0, -Math.floor( (z + this.carving.grid.z0) / GoldDepth ) );
		}

		// ---------- leaps ----------
		// Whether a leap may start: on the ground or on a wall, walking. In water a tap swims up.
		canLeap() {
			let b = this.body;
			if( b.inFluid ) { b.jump = true; return false; }
			return b.collide !== false && ( b.climb || b.onGround );
		}
		// A leap landing on the very spot p (a block's top), if it's within LeapReach along the
		// ground and a jump's height up, and one fits there. False if not.
		leapOnto(p) {
			let b = this.body;
			let dx = p[0]-b.pos.x, dy = p[1]-b.pos.y, dz = p[2]-b.pos.z;
			if( Math.hypot(dx,dy) > LeapReach + b.perks.leapMore || dz > b.leapHeight() - 0.1 ) return false;
			if( !b.boxFree( p[0], p[1], p[2]+0.01, b.getHeadHeight() ) ) return false;
			if( !this.canLeap() ) return true;		// it meant this spot, but one can't leap now
			if( b.climb ) b.leaveWall( b.pos, false );	// off the wall, to where it was tapped (Ken, 30 Nov 2026)
			b.leapTo( dx, dy, dz );
			return true;
		}
		// Toward the block at x,y,z (a chest, a barrel, a thing's plinth): onto one's own side of
		// it if there's floor there, else onto it, else as far as a leap goes that way (Ken, d7).
		leapBeside(x,y,z) {
			let b = this.body;
			let px = b.pos.x - (x+0.5), py = b.pos.y - (y+0.5);
			let sx = x, sy = y;
			if( Math.abs(px) >= Math.abs(py) ) sx += Math.sign(px); else sy += Math.sign(py);
			let under = this.world.getBlock( sx, sy, z-1 ), here = this.world.getBlock( sx, sy, z );
			let floor = !under.passable && !under.isFluid && ( here.passable || here.isFluid );
			if( floor && this.leapOnto( [ sx+0.5, sy+0.5, z-1+under.indent[1] ] ) ) return;
			if( this.leapOnto( [ x+0.5, y+0.5, z+this.world.getBlock(x,y,z).indent[1] ] ) ) return;
			this.leapToward( [ x+0.5-b.pos.x, y+0.5-b.pos.y, 0 ] );
		}
		// Toward a thing out of reach: beside what it rests on, if that's a block it's on top of (a
		// plinth), or where it lies is in a wall spear's spears, out (Ken, 8 Dec 2026: "I put a heavy object
		// on the trigger for a spear trap, and then I could no longer remove that heavy object": a leap at it
		// met the spears and fell short, out of reach; beside them, it's in reach: js/body.js, barred); else
		// onto where it lies.
		leapToThing(t) {
			let x = Math.floor(t.at[0]), y = Math.floor(t.at[1]), z = Math.floor(t.at[2]);
			let on = this.world.getBlock(x,y,z);	// a block lower than a whole one, under it in its own cell
			let bars = this.world.bars, speared = !!bars && bars.count > 0 && bars.at( x, y, z ).length > 0;	// no bars: a world with no traps (Traps sets world.bars)
			if( ( !on.passable && !on.isFluid ) || speared ) { this.leapBeside(x,y,z); return; }
			if( this.leapOnto( t.at ) ) return;
			this.leapToward( [ t.at[0]-this.body.pos.x, t.at[1]-this.body.pos.y, 0 ] );
		}
		// A leap along d's way on the ground, at the speed one moves, or, standing, StandingLeap. On
		// a wall, a spot it can't leap onto stays where it is and shows a red dot where it was tapped
		// (Ken, 30 Nov 2026: "if you cannot actually reach the spot, a red dot shows").
		leapToward(d) {
			let b = this.body;
			if( b.climb && b.collide !== false ) { this.miss( this.tapAt[0], this.tapAt[1] ); return; }
			let len = Math.hypot( d[0], d[1] );
			let ux = len > 1e-6 ? d[0]/len : Math.sin(b.yaw), uy = len > 1e-6 ? d[1]/len : Math.cos(b.yaw);
			if( !this.canLeap() ) return;
			let speed = Math.hypot( b.velocity.x, b.velocity.y ), more = b.perks.leapMore;
			if( speed < 0.1 ) b.leapTo( ux*(StandingLeap+more), uy*(StandingLeap+more), 0 );
			else b.leapAlong( ux, uy, speed, more );
		}

		// ---------- using and throwing ----------
		// Use mode: the held thing on what the ray hits, is a command (js/commands.js, UseKinds: Uses, Weapons, Hurled).
		// Salt held (Uses.salt), tapped at an entity within its reach: one salt spent on it, if salt burns
		// its kind (the slug, the ooze: js/entities.js, salted); else it says so and keeps the salt.
		salt(o,d,x,y) {
			let reach = Hurled.salt.reach, wall = castRay( this.world, o, d, reach );
			let near = this.entities ? this.entities.onRay( o, d, wall ? wall.t : reach ) : null;	// none with ?entities=0
			if( !near ) {
				if( this.saltPaint.dot( o, d ) ) return;	// a dot of salt on the floor or a wall
				this.miss(x,y); this.notice( 'Salt: '+Uses.salt.what );
				return;
			}
			let m = near.m;
			if( !this.entities.trait( m, 'saltBane' ) || near.t > Uses.salt.reach ) { this.hurl( o, d ); return; }	// thrown, at its eyes
			if( !this.entities.afflict( m, 'salted' ) ) { this.notice( 'Salt does nothing to the '+m.kind ); return; }
			let h = this.held;
			h.count -= 1;
			if( !h.count ) this.held = null;
			this.showHand(); this.save();
			this.notice( 'The salt burns the '+m.kind );
		}
		// An activity done by hand at the fixture hit (a castRay's: js/activities.js, Activity.forPlayer): the one after the
		// last done there, in Activities' order, for its seconds of game time (performFrame), the player still and in
		// reach of it; each a placeholder's for now (Ken, 13 Dec 2026: "a placeholder activity"): nothing comes of it.
		perform(hit) {
			let list = Activity.forPlayer( hit.block ), key = this.gridKey( hit );
			if( !list.length ) throw new Error( 'Play.perform: the '+hit.block.name+' affords nothing the player can do' );
			if( this.performing ) { this.notice( 'You\'re already '+this.performing.activity.text ); return false; }
			let last = list.indexOf( this.performedAt[key] ), a = list[ ( last+1 ) % list.length ];
			this.performedAt[key] = a;
			this.performing = { activity: a, at: [ hit.x, hit.y, hit.z ], until: gameTime() + a.seconds };
			this.notice( a.word[0].toUpperCase()+a.word.slice(1)+'…' );
		}
		// Each frame while the player does an activity: done when its time is up; broken off if they walk out of reach.
		performFrame(now) {
			let p = this.performing, b = this.body.pos, [x,y,z] = p.at;
			if( Math.hypot( x+0.5-b.x, y+0.5-b.y, z+0.5-b.z ) > Reach+1 ) { this.performing = null; this.notice( 'You stop '+p.activity.text ); return; }
			if( now < p.until ) return;
			this.performing = null;
			for( let d of p.activity.does ) {
				let args = {};
				for( let k in d.args ) {	// { untilHour: h }: the hours from now to the clock's next h:00 (js/activities.js, does)
					let v = d.args[k];
					args[k] = v && typeof v == 'object' && v.untilHour !== undefined ? ( ( v.untilHour - clock.hours ) % 24 + 24 ) % 24 || 24 : v;
				}
				let r = Verbs.call( this, d.verb, args );
				if( r.refused ) throw new Error( 'Play.performFrame: '+p.activity.text+'\'s '+d.verb+' was refused: '+r.refused );
			}
			this.notice( 'Done '+p.activity.text+( p.activity.does.length ? '' : ' (nothing comes of it yet)' ) );
		}
		// A light held (Kindle) to what burns or can: lit, it lights it, a lamp too (lampTap); out, it catches from a fire or a lit lamp.
		kindle(hit,x,y) {
			let h = this.held, b = hit.block;
			if( !h.lit ) {
				if( !b.dousesTo && !b.snuffsTo ) { this.miss(x,y); this.notice( 'Your '+h.name+' is out: hold it a second to light it, or hold it to a fire' ); return; }
				this.lightToggle( h );	// under water, it won't
				if( h.lit ) this.notice( 'Your '+h.name+' catches light' );
				return;
			}
			if( b.relightsTo ) { this.lampTap( hit ); return; }
			if( !b.lightsTo ) { this.miss(x,y); this.notice( 'It burns already' ); return; }
			if( !this.fire.light( hit.x, hit.y, hit.z ) ) { this.miss(x,y); this.notice( 'No air over it to burn in' ); return; }
			this.notice( 'Alight' );
		}
		// A pickaxe or a shovel on a block it digs (js/dataBlocks.js, digs), in any area: struck its strikes
		// in a row, it's gone, and what it yields is taken, into the hand or the pack, or, no room, onto the
		// floor before it (as a container's would, open). What it leaves (a lamp on a wall dug away) stays
		// as it is for now (Ken, 11 Dec 2026: "dont worry about correcting anomalies ... yet").
		dig(hit) {
			let tool = this.held.name, dg = hit.block.digs;
			if( dg && dg.tools[tool] ) {
				let k = hit.x+','+hit.y+','+hit.z, d = this.digging;
				this.digging = d = d && d.at == k ? { at: k, n: d.n+1 } : { at: k, n: 1 };
				if( d.n < dg.strikes ) { this.notice( 'It cracks ('+d.n+' of '+dg.strikes+')' ); return; }
				this.digging = null;
				this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
				this.gas.opened( hit.x, hit.y, hit.z );	// a sealed gas chamber beside it spills (js/gas.js)
				if( dg.yields ) this.takeDug( hit, this.thing( dg.yields, 1 ), 'Out comes a '+dg.yields );
				return;
			}
			this.notice( 'A '+tool+' can\'t dig that' );
		}
		// What a dig gives (dig), from the face struck: into the hand or the pack, or, no room, onto the floor before it.
		takeDug(hit,t,said) {
			let b = this.body;
			let face = [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ];
			if( hit.n ) for( let k=0 ; k<3 ; ++k ) face[k] += hit.n[k]*0.6;	// the cell before the face struck
			if( !this.fits( t ) ) { this.putDown( t, this.fall( this.world.getBlock( ...face.map( Math.floor ) ).passable ? face : [ b.pos.x, b.pos.y, b.pos.z+0.5 ] ) ); this.notice( said+'; no room for it, left on the floor' ); return; }
			this.pickUp( t, face, () => this.notice( '+1 '+t.name ) );
		}
		// An empty flask on a fluid it takes up (Uses['empty flask']): the block is gone (no water flows
		// in yet: Ken, "with no water dynamics yet"), and one flask of the hand's is that flask now: the
		// hand's last, in the hand; else into the pack, or, no room, it isn't filled.
		fill(hit) {
			let h = this.held, t = this.thing( hit.block.fills, 1 ), at = [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ];
			if( h.count > 1 && !this.fits( t ) ) { this.notice( 'No room for the '+t.name+': '+this.noRoomFor( t ) ); return; }
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
			h.count -= 1;
			if( !h.count ) { this.held = t; this.save(); this.showHand(); this.notice( 'A '+t.name ); return; }
			this.showHand();
			this.pickUp( t, at, () => this.notice( 'A '+t.name ) );
		}
		// Bone meal on the block hit ({ x, y, z, block }; x,y where the tap was, for a miss): a plain
		// block (Vegetates) with its living twin beside it, face to face or across an edge
		// (GrowsFrom), becomes that twin, and one
		// bone meal is spent, the hand empty at the last. world.setBlock relights round it (a glowing
		// moss lights about 4 blocks: js/voxelLight.js, update) and redraws the chunks it touches.
		// Otherwise nothing changes, and a notice says why.
		grow(hit,x,y) {
			let v = Vegetates[hit.block.id];
			if( !v ) { this.miss(x,y); this.notice( Vegetated[hit.block.id] ? 'It\'s overgrown already' : 'Nothing grows on this' ); return; }
			if( !this.canGrow( hit ) ) { this.miss(x,y); this.notice( 'No '+v.grows+' beside it to spread' ); return; }
			this.world.setBlock( hit.x, hit.y, hit.z, v.block );
			this.held.count -= 1;
			if( !this.held.count ) this.held = null;
			this.save();
			this.showHand();
			this.showPack();
		}
		// Whether bone meal grows something on the block hit: a plain block (Vegetates) with its
		// living twin beside it, face to face or across an edge (GrowsFrom).
		canGrow(hit) {
			let v = Vegetates[hit.block.id];
			if( !v ) return false;
			for( let [dx,dy,dz] of GrowsFrom ) {
				if( this.world.getBlock( hit.x+dx, hit.y+dy, hit.z+dz ) === v.block ) return true;
			}
			return false;
		}
		// Where a throw to the screen point x,y comes to rest, within ThrowReach: on a block's top
		// there; on a wall, or nothing, down to whatever is below.
		// The block the ray met, if any, is throwAimed ({ x, y, z, p: the point }), for the throw's landing (landedAt).
		throwLanding(x,y) {
			let [o,d] = this.rayAt(x,y);
			return this.throwTo( o, d, ThrowReach );
		}
		throwTo(o,d,reach) {
			let hit = castFlight( this.world, o, d, reach );
			this.throwAimed = hit ? { x: hit.x, y: hit.y, z: hit.z, p: along( o, d, hit.t ), n: hit.n } : null;
			// The open fire it's aimed at (js/dataBlocks.js, flameAt), met in its tapBox or its cell, short of
			// what the throw lands on, or that itself (a forge): a flask of oil flies there (launch) and bursts (flameMet).
			let fl = castRay( this.world, o, d, reach, (b) => !!b.flameAt, true );
			if( fl && hit && fl.t > hit.t && !( fl.x == hit.x && fl.y == hit.y && fl.z == hit.z ) ) fl = null;	// behind what it lands on
			this.throwFlame = fl && fl.block.flameAt ? { x: fl.x, y: fl.y, z: fl.z, p: along( o, d, fl.t ) } : null;
			return hit && hit.n && hit.n[2] == 1 ? along( o, d, hit.t ) : this.fall( along( o, d, hit ? Math.max( 0, hit.t-0.1 ) : reach ) );
		}
		// Throws one of what's held to where the screen point x,y shows (throwLanding), from the body's
		// chest (launch); the hand keeps the rest of its pile (Ken, 18 Dec 2026, c6: "a drag into the world
		// throws one").
		throwAt(x,y) {
			this.throwAimed = null;	// throwLanding says, if its ray met a block
			let p = this.throwLanding(x,y), aim = this.throwAimed;
			this.launch( this.fromHand(), p, aim );
		}
		// One of what's held, a thing one hurls (Hurled), thrown at what the tap's ray from o along d
		// names within its reach (Ken, 7 Dec 2026: "thrown like any item to the spot, same arc and
		// everything, but it does 1 damage with all the usual effects"): an entity there, to its feet;
		// else where a throw there comes to rest (throwTo). In flight it strikes the first entity it
		// meets (hurtFlight), or, landing, the breakable block it was thrown at or met (landedAt).
		hurl(o,d) {
			let h = Hurled[ this.held.name ];
			if( !h ) throw new Error( 'Play.hurl: a '+this.held.name+' is not thrown to hurt (Hurled)' );
			let p = this.throwTo( o, d, h.reach ), aim = this.throwAimed;
			let block = castFlight( this.world, o, d, h.reach );
			let on = this.entities ? this.entities.onRay( o, d, block ? block.t : h.reach, this.passesBy( h ) ) : null;	// none with ?entities=0; through what it passes (Hurled, passes)
			// At an entity, it flies to where the aim meets it (its shape, or the box a tap names it within:
			// Entities.shapeOnRay, onRay), so a throw at its head comes down on its head (Hurled, onHead);
			// missing (it moved), it drops from there.
			let drop = null;
			if( on ) {
				let met = this.entities.shapeOnRay( on.m, o, d );
				drop = along( o, d, met ? met.t : on.t );
				p = [ drop[0], drop[1], drop[2] - ThingHover - ThingSize/2 ];
				aim = null;
			}
			let t = this.fromHand();
			this.launch( t, p, aim, drop );
			t.flight.hurt = { name: t.name, damage: h.damage, last: t.flight.from.slice() };
		}
		// Thing t thrown to come to rest at p (throwLanding): it leaves the body's chest (throwFrom)
		// and arcs there (arc), lying about once it lands. aim: the block the throw was aimed at, or null.
		// drop (optional: only a throw at an entity has one): a point in the air its arc ends at, the
		// thing's middle there, to drop from to the floor (a throw at an entity that missed).
		launch(t,p,aim,drop) {
			if( aim === undefined ) throw new Error( 'Play.launch: say what the throw was aimed at (throwAimed), or null' );
			let lodges = !!( Hurled[t.name] && Hurled[t.name].lodges ), from = this.throwFrom(p);
			// One that lodges (a spear), thrown at a block, flies at the very point aimed at, a little into
			// it, so it meets the block and sticks there (arc, lodge); thrown at nothing, it falls as any.
			if( lodges && aim ) {
				let q = aim.p, dd = [ q[0]-from[0], q[1]-from[1], q[2]-from[2] ], dl = Math.hypot( ...dd );
				if( dl > 0.05 ) p = [ q[0] + dd[0]/dl*0.1, q[1] + dd[1]/dl*0.1, q[2] + dd[2]/dl*0.1 - ThingHover - ThingSize/2 ];	// its middle there (arc's mid)
			}
			// A flask of oil (Hurled, gouts) aimed at an open fire (throwTo, throwFlame) flies to it, its middle
			// there, and bursts there as its arc ends (flameMet).
			let flame = !drop && Hurled[t.name] && Hurled[t.name].gouts && this.throwFlame;
			if( flame ) p = [ flame.p[0], flame.p[1], flame.p[2] - ThingHover - ThingSize/2 ];
			this.throwFlame = null;
			t.flight = this.arc( from, p, gameTime(), lodges );
			if( drop && !t.flight.hit ) { t.flight.drop = drop; t.flight.rest = this.fall( drop ); }
			t.flight.aim = aim;
			t.flight.flame = flame || null;
			this.putDown( t, t.flight.rest );
			this.save();
			// Three shots of this throw for Claude (throwShots): only on the dev server's page, where they can be sent.
			if( this.render.canvas && /^https?:\/\/(localhost|127\.0\.0\.1):/.test( location.href ) ) this.throwShot = { t: t, n: ( this.throwShotCount = ( this.throwShotCount || 0 ) + 1 ), taken: '' };
		}
		// Three shots of the last throw, taken right after the frame draws (index.html's drawGame), sent
		// to the dev server (tools/serve.py: POST /shot/, saved in $TMPDIR/vox-shots) with what the frame
		// knew of the thing (Ken, 3 Dec 2026: things thrown never draw for him, "make screenshots when I
		// do it so that you can see it not work"): a, the first frame after the release; b, half way
		// through its arc; c, lying on the floor half a second after it lands. Debugging, while that's open.
		throwShots() {
			let s = this.throwShot;
			if( !s ) return;
			let t = s.t, now = gameTime(), f = t.flight;
			if( !f && !t.at ) { this.throwShot = null; return; }	// taken, or gone into a hole (landedAt), before its last shot: nothing lies there to shoot
			let stage = !s.taken ? 'a' : s.taken == 'a' && f && (now - f.t0) >= f.seconds/2 ? 'b' : s.taken != 'c' && !f && ( s.landed = s.landed || now ) && now - s.landed >= 0.5 ? 'c' : null;
			if( !f && s.taken == 'a' ) s.taken = 'b';	// landed before a frame fell half way: no b
			if( !stage ) return;
			s.taken = stage;
			if( stage == 'c' ) this.throwShot = null;
			let r = this.render, i = this.things.indexOf(t);
			let name = 'throw-'+s.n+'-'+stage;
			let info = {
				stage: stage, at: now, thing: t.name, count: t.count, flying: !!f, rest: t.at, middle: this.middle( t, now ), size: this.sizeOf( t, now ),
				inThings: i, drawn: i >= 0 ? this.drawList[i] : null, drawListLength: this.drawList.length,
				renderWorldIsPlays: r.world === this.world, camera: r.camPos, body: [ this.body.pos.x, this.body.pos.y, this.body.pos.z ],
				canvas: [ r.canvas.width, r.canvas.height, r.canvas.clientWidth, r.canvas.clientHeight ], href: location.href,
			};
			let send = (file,body) => fetch( '/shot/'+file, { method: 'POST', body: body } ).then( res => { if( !res.ok ) console.error( 'Play.throwShots: the server refused '+file+' ('+res.status+'); is it tools/serve.py, restarted since 3 Dec 2026?' ); } );
			send( name+'.jpg', r.canvas.toDataURL( 'image/jpeg', 0.85 ) );
			send( name+'.json', JSON.stringify( info, null, 1 ) );
		}
		// Where a throw toward p leaves the body (Ken, 2 Dec 2026: "letting go to throw should look like
		// you threw it, like from the body's chest, and then arcing to where you placed it in the
		// world"): its chest (ThrowChest of the eye's height, so lower crouched or crawling), ThrowAhead
		// in front of it toward p, so it shows at the screen's foot; straight ahead (the body's yaw)
		// for a throw at one's feet. A wall nearer than that stops it short.
		throwFrom(p) {
			let b = this.body;
			let c = [ b.pos.x, b.pos.y, b.pos.z + b.getEyeHeight()*ThrowChest ];
			let dx = p[0]-c[0], dy = p[1]-c[1], len = Math.hypot( dx, dy );
			let u = len > 0.05 ? [ dx/len, dy/len, 0 ] : [ Math.sin(b.yaw), Math.cos(b.yaw), 0 ];
			let near = castFlight( this.world, c, u, ThrowAhead );
			return along( c, u, near ? Math.max( 0, near.t-0.1 ) : ThrowAhead );
		}
		// A throw's flight (Ken, 30 Nov 2026: "make the thrown object travel in an arc"): from the
		// point from to a thing's middle resting at rest, up and down, its top under any ceiling.
		// Where it meets a block on the way (castFlight), it stops and drops from there; one that lodges
		// (Hurled, lodges: a spear) stays stuck where it met it, as it flew (lodge). Where its middle
		// comes into a fluid, it stops there and sinks, or floats to the top (SinkSpeed, floats). Starts
		// at time t0 (s). dropFor: s its drop, after the arc, takes.
		arc(from,rest,t0,lodges = false) {
			let mid = (r) => [ r[0], r[1], r[2] + ThingHover + ThingSize/2 ];
			let to = mid(rest);
			let dist = Math.hypot( to[0]-from[0], to[1]-from[1], to[2]-from[2] );
			let h = ThrowRise[0] + ThrowRise[1]*dist;
			let m = along( from, [ (to[0]-from[0])/2, (to[1]-from[1])/2, (to[2]-from[2])/2 ], 1 );
			let ceiling = castFlight( this.world, m, [0,0,1], h+ThingSize );
			if( ceiling ) h = Math.max( 0, Math.min( h, ceiling.t - ThingSize ) );
			let f = { from: from, to: to, h: h, s1: 1, t0: t0, rest: rest, drop: null, dropFor: ThrowDrop, hit: null, aim: null, hurt: null, lodge: null, flame: null };
			let prev = from, W = this.world;
			// Coming to rest in a block things rest in (a bookcase's shelf: fall), the parts of such blocks in its
			// column (the bookcase, however tall) don't stop it on its way in: it goes onto its shelf, not
			// against the board over it.
			let into = rest.map( Math.floor );
			if( lodges || !W.getBlock( ...into ).rests ) into = null;
			for( let k=1 ; k<=ThrowSteps ; ++k ) {
				let p = this.arcAt( f, k/ThrowSteps );
				let seg = [ p[0]-prev[0], p[1]-prev[1], p[2]-prev[2] ], len = Math.hypot( ...seg ), u = len > 0 ? seg.map( v => v/len ) : null;
				let hit = len > 0 ? castFlight( W, prev, u, len ) : null;
				if( hit && into && hit.x == into[0] && hit.y == into[1] && hit.block.rests ) hit = null;
				if( hit ) {
					let stop = along( prev, u, Math.max( 0, hit.t-0.05 ) );
					f.s1 = (k-1 + Math.max( 0, hit.t-0.05 )/len) / ThrowSteps;
					f.hit = { x: hit.x, y: hit.y, z: hit.z, p: along( prev, u, hit.t ), n: hit.n };	// the block it met, and its face's normal (landedAt, wallMet)
					if( lodges ) { f.lodge = { p: f.hit.p, d: u }; f.rest = stop; break; }	// stuck where it met it: no drop (lodge)
					f.rest = hit.n && hit.n[2] == 1 ? f.hit.p : this.fall( stop );
					f.drop = stop;
					break;
				}
				let cell = p.map( Math.floor ), fluid = W.inside( ...cell ) ? W.getBlock( ...cell ) : null;
				if( fluid && fluid.isFluid ) {	// its middle in a fluid: stopped, then sinking, or floating up
					f.s1 = k / ThrowSteps;
					f.drop = p;
					if( fluid.floats ) {
						let top = cell[2];
						while( W.getBlock( cell[0], cell[1], top+1 ).isFluid ) ++top;
						f.rest = [ p[0], p[1], top + FluidTop - ThingHover - ThingSize/2 ];
						f.dropFor = FloatTime;
					}
					else {
						f.rest = this.fall( p );
						f.dropFor = Math.max( ThrowDrop, ( p[2] - ( f.rest[2] + ThingHover + ThingSize/2 ) ) / SinkSpeed );
					}
					break;
				}
				prev = p;
			}
			// Aimed into a block (launch) but meeting none on the way (the arc's last piece slipped past
			// its face): it ends short of the aim and drops from there, as against a wall.
			if( lodges && !f.hit && !f.drop && !W.getBlock( ...to.map( Math.floor ) ).passable ) {
				let back = [ to[0] - (to[0]-from[0])/dist*0.2, to[1] - (to[1]-from[1])/dist*0.2, to[2] ];
				f.drop = back; f.rest = this.fall( back ); f.s1 = 1;
			}
			f.seconds = ( ThrowTime[0] + ThrowTime[1]*dist ) * f.s1;
			return f;
		}
		// The arc's point at s (0 its start, 1 its end).
		arcAt(f,s) {
			let p = along( f.from, [ f.to[0]-f.from[0], f.to[1]-f.from[1], f.to[2]-f.from[2] ], s );
			p[2] += 4*f.h*s*(1-s);
			return p;
		}
		// Where a thrown thing is at time (s), or null once it has landed.
		flying(f,time) {
			if( this.landed( f, time ) ) return null;
			let u = time - f.t0;
			if( u < f.seconds ) return this.arcAt( f, f.s1 * u/f.seconds );
			let end = f.drop, r = f.rest, z = r[2] + ThingHover + ThingSize/2;	// past the arc, not landed: dropping from where a wall stopped it, or sinking, or floating up
			let fallen = (u - f.seconds) / f.dropFor;
			return [ end[0] + (r[0]-end[0])*fallen, end[1] + (r[1]-end[1])*fallen, end[2] + (z-end[2])*fallen ];
		}
		// A thing hurled (hurl), in flight at time now: from where it was last frame to where it is,
		// the first entity it meets takes its blow (Entities.struck: its damage, a hop back, bits, the
		// view's little shake), and it drops there.
		hurtFlight(t,now) {
			let f = t.flight, u = f.hurt, p = this.flying( f, now );
			if( !p || !this.entities ) return;
			let seg = [ p[0]-u.last[0], p[1]-u.last[1], p[2]-u.last[2] ], len = Math.hypot( ...seg );
			if( len < 1e-6 ) return;
			let h = Hurled[ u.name ], ms = this.entities;
			let from = u.last, d = seg.map( v => v/len ), on = ms.onRay( from, d, len, this.passesBy( h ) );	// through what it passes as if it weren't there (a spear, skeletons)
			u.last = p;
			if( !on ) return;
			let m = on.m;
			// Where it strikes: the shape the flight's line meets; one that passes it, the box a tap names
			// it within (onRay: wider than its body, to be easy to hit), where it met that.
			let met = ms.shapeOnRay( m, from, d ), at = along( from, d, met ? met.t : on.t );
			f.hurt = null;
			t.flight = null;
			this.combatNow().hit();
			// No harm (a flask, salt): broken on it, it does what it does instead, and says so. On its head, its
			// onHead (salt in its eyes); else its splash (oil soaking it, salt on a slug); or what it washes off.
			if( !h.damage ) {
				let says = null, head = !!( met && met.head ) && !!h.onHead;
				if( head && ms.afflict( m, h.onHead ) ) {
					says = 'The '+t.name+' gets in the '+m.kind+'\'s eyes!';
					ms.afflict( m, 'clutching' );	// one with hands holds them over its eyes a moment
				}
				else if( h.washes && ms.wash( m, h.washes ) ) { says = 'The '+t.name+' breaks over the '+m.kind+', putting it out'; if( h.splash ) ms.afflict( m, h.splash ); }	// and soaked besides
				else if( h.splash && ms.afflict( m, h.splash ) ) says = Conditions[h.splash].wetness ? 'The '+t.name+' breaks over the '+m.kind+', soaking it' : 'The '+t.name+' burns the '+m.kind;
				else if( h.spills ) says = 'The '+t.name+' does nothing to the '+m.kind;
				if( !m.dead ) ms.angerOf( m, now, ms.you );	// it knows who threw it
				this.shatter( t, at, Math.atan2( d[0], d[1] ), says, true );
				return;
			}
			// Shrugged off (the ooze), it does no harm; else it harms, and a hit on the head (or anywhere, on
			// a kind stunned anywhere: the bat) stuns; and a spear anywhere on one that flies. A spear stays stuck where it met; so does anything in
			// a kind that engulfs (the ooze); else it drops.
			let harmed = ms.struck( m, u.damage, h.shove, at, ms.you, h.type );
			// One that flies, hit anywhere by what grounds it (a spear), is knocked from the sky (Hurled, grounds).
			if( harmed && h.onHead && !m.dead && ( ( met && met.head ) || ms.trait( m, 'stunnedAnywhere' ) ) ) ms.afflict( m, h.onHead );
			else if( harmed && h.grounds && !m.dead && ms.trait( m, 'flies' ) ) ms.afflict( m, h.grounds );
			// It may break on what it struck (Hurled, breaks): a head is hard.
			if( this.breaks( u.name, !!( met && met.head ) ) ) { this.shatter( t, at, Math.atan2( d[0], d[1] ) ); return; }
			if( !m.dead && ( ( harmed && h.sticks ) || ms.trait( m, 'engulfs' ) ) ) {
				this.things.splice( this.things.indexOf(t), 1 );
				t.at = null;
				let pose = this.posed( t, at, d, StuckSize );
				this.stickIn( t, m, { local: ms.localOf( m, pose.c ), turn: pose.turn - ( Math.PI/2 - m.body.yaw ), tilt: pose.tilt, size: StuckSize } );
				return;
			}
			t.at = this.fall( harmed ? p : [ m.pos.x, m.pos.y, m.pos.z+0.2 ] );
		}
		// Which entities thrown h (Hurled) passes through, as onRay's skips: those whose kind has its
		// passes flag (a spear, bones); null for none.
		passesBy(h) {
			if( !h.passes ) return null;
			let ms = this.entities;
			return (m) => !!ms.trait( m, h.passes );
		}
		// Things stuck in an entity (Ken, 8 Dec 2026: "the item-sticking-in-creature mechanic should be
		// unified and systematized"), the one way in: thing t, not lying about, stuck in entity m at pose
		// { local: its middle in m's own frame (Entities.localOf), turn: radians about the vertical from
		// the way m faces, tilt, size: m across }. What sticks: a thrown thing that harms and sticks
		// (Hurled, sticks: a spear), anything thrown into a kind that engulfs (the ooze: hurtFlight), and
		// what a kind is made with (Senses, carries: Entities.carry). It's stuck fast (stick), carried with m,
		// turning as it turns (areaFrame), on m's own list (m.stuck), till m dies and all of it falls there,
		// lying about (dropStuckIn; Ken: "all such stuck objects all drop when a creature is killed (not
		// fly to pack)").
		stickIn(t,m,pose) {
			if( t.at || this.things.includes(t) ) throw new Error( 'Play.stickIn: a '+t.name+' still lying about: its caller takes it up first' );
			if( !pose || !pose.local || !( pose.size > 0 ) ) throw new Error( 'Play.stickIn: a '+t.name+' with no pose { local, turn, tilt, size }' );
			this.stick( t, m.entities.worldOf( m, pose.local ), 0, pose.size, pose.tilt );	// its own Entities: made with it, play.entities may not be set yet
			t.stuck.in = { m: m, local: pose.local, turn: pose.turn };
			this.stuckTurn( t.stuck );
			m.stuck.push( t );
		}
		// A thing stuck in an entity (stickIn): where it is and how it's turned now, as the entity is.
		stuckTurn(s) {
			let m = s.in.m;
			s.c = m.entities.worldOf( m, s.in.local );
			s.turn = s.in.turn + Math.PI/2 - m.body.yaw;
		}
		// How thing t, flying along d (a unit vector), sticks where it met point at, size m across:
		// { c: its middle, turn, tilt } as ThingDraw draws it, its quad upright along the flight. One that
		// points (Points: a spear) is tilted to point along d, its tip sink into what it met; another sits
		// with its middle there, upright.
		posed(t,at,d,size) {
			let h = Math.hypot( d[0], d[1] ), turn = h > 1e-6 ? Math.atan2( d[1], d[0] ) : 0;
			let pt = Points[t.name];
			if( !pt ) return { c: at.slice(), turn: turn, tilt: 0 };
			let back = size*Math.SQRT1_2 - pt.sink;	// from its tip, at a corner of its square, to its middle
			return { c: [ at[0] - d[0]*back, at[1] - d[1]*back, at[2] - d[2]*back ], turn: turn, tilt: Math.atan2( d[2], h ) - pt.angle*Math.PI/180 };
		}
		// What's stuck in entity m (stickIn), as it dies, falls where it is, lying about (js/entities.js, die).
		dropStuckIn(m) {
			for( let t of m.stuck ) {
				let c = t.stuck.c;
				this.unstick( t );
				this.putDown( t, this.fall( [ c[0], c[1], Math.max( c[2], m.pos.z+0.1 ) ] ) );
			}
			m.stuck.length = 0;
		}
		// Thing t, thrown, has landed, its flight f over: a hurled one still armed (hurt) strikes the
		// breakable block it met or was thrown at (blow); a plugger (js/traps.js, isPlugger) at a
		// pluggable hole it met or was thrown at, or on whose plate it lies, goes in (Traps.plugThrown),
		// no longer lying about.
		landedAt(t,f) {
			// A handful (salt: Hurled, spills) comes down as a patch on the floor, gone.
			if( Hurled[t.name] && Hurled[t.name].spills ) { this.shatter( t, t.at, Math.atan2( t.at[0]-f.from[0], t.at[1]-f.from[1] ), 'The '+t.name+' scatters on the floor' ); return; }
			if( f.lodge ) this.lodge( t, f.lodge );	// stuck fast in the block it met, at the angle it flew
			this.glowOn( t );	// a lit light shines where it came to rest
			let w = this.world, under = [ Math.floor( t.at[0] ), Math.floor( t.at[1] ), Math.floor( t.at[2] - 0.05 ) ];
			this.flightBlow( f );
			if( !this.traps ) throw new Error( 'Play.landedAt: no traps: new Traps( world, playerBody, entities, play ) sets play.traps (js/traps.js)' );
			for( let c of [ f.hit, f.aim, { x: under[0], y: under[1], z: under[2], p: t.at } ] ) {
				if( !c || !this.traps.plugThrown( t, c.x, c.y, c.z, c.p ) ) continue;
				this.things.splice( this.things.indexOf(t), 1 );
				t.at = null;
				this.save();
				return;
			}
		}
		// A hurled thing's flight f still armed (hurt), done: the breakable block it met or was thrown at takes its blow (blow).
		flightBlow(f) {
			if( !f.hurt || !f.hurt.damage ) return;	// a flask of oil's: it harms nothing (Hurled, splash)
			let w = this.world, b = this.body;
			for( let c of [ f.hit, f.aim ] ) {
				if( !c || !w.getBlock( c.x, c.y, c.z ).breaks ) continue;
				this.blow( { x: c.x, y: c.y, z: c.z, block: w.getBlock( c.x, c.y, c.z ) }, f.hurt.damage, c.p, Math.atan2( c.x+0.5-b.pos.x, c.y+0.5-b.pos.y ) );
				return;
			}
		}
		// Thing t, hurled, its arc done against the block it met (f.hit), or short of the one it was thrown at
		// (f.aim: a throw at a wall lands at its foot), still armed (hurt): what's
		// hidden in that block is found (Hidden; Ken, 8 Dec 2026: "any damage like a rock or thrown spear, also
		// reveals whatever is hidden inside"); and met anywhere but on a floor's top (a wall's face, a ceiling),
		// it breaks apart Hurled breaks.hard % of the time (shatter), its blow still struck (flightBlow).
		// A plug for a trap's hole it met goes in whole (Traps.plugThrown, at landedAt). Whether it broke.
		wallMet(t,f) {
			let c = f.hit || f.aim, key = this.gridKey( c ), hid = this.hiddenAt[key];
			if( hid ) this.reveal( hid );
			if( c.n && c.n[2] == 1 ) return false;	// on a floor's top: no harder than a throw set down
			if( this.traps.taps.at( c.x, c.y, c.z ).length ) return false;	// a trap's part: a plug may go in (landedAt)
			if( !this.breaks( t.name, true ) ) return false;
			this.flightBlow( f );
			let p = this.arcAt( f, f.s1 ), b = this.body;
			this.shatter( t, p, Math.atan2( b.pos.x - p[0], b.pos.y - p[1] ) );	// back the way it came
			return true;
		}
		// Whether hurled thing name breaks on striking, hard (a wall, a head) or not (Hurled, breaks).
		breaks(name,hard) {
			let h = Hurled[name];
			return this.breakRoll() < ( hard ? h.breaks.hard : h.breaks.soft );
		}
		// The roll for a break, 0..100: the game's own chance. A Test Box sets it to be sure of a throw.
		breakRoll() { return Random.Play.randomFloat*100; }
		// Hurled thing t, lying about, breaks apart at p: gone, its bits flying along way (radians, as yaw)
		// and lying a while, then sinking away, as an entity's pieces (js/combat.js, scatter).
		shatter(t,p,way,says,onEntity) {
			let i = this.things.indexOf(t);
			if( i < 0 ) throw new Error( 'Play.shatter: the '+t.name+' isn\'t lying about (things)' );
			this.things.splice( i, 1 );
			t.at = null; t.flight = null; t.pose = null;
			let k = ThingSize*0.18;
			this.combatNow().scatter( [ { c: p.slice(), h: [ k, k, k ], yaw: 0, color: Hurled[t.name].bits }, { c: p.slice(), h: [ k*0.7, k*0.7, k*0.7 ], yaw: 1, color: Hurled[t.name].bits } ], way, p, Hurled[t.name].bits );
			this.notice( says || 'The '+t.name+' breaks apart' );	// says: optional, a break with more to say (a flask of oil's)
			// A handful that spills (salt: Hurled, spills), short of an entity, lies where it comes down (js/floorPaint.js, spill).
			let spills = Hurled[t.name].spills;
			if( spills && !onEntity ) this.pens.of( spills ).spill( this.fall( p ) );
			this.save();
		}
		// Thing t, a flask of oil (Hurled, splash), its arc f done: at the open fire it was aimed at, or met,
		// or fell into (lava), it breaks and the fire bursts out of it in a gout (js/fire.js, gout), from the
		// fire's middle (flameAt) toward where the flask met it and on out; met square on its middle, back the
		// way the flask came. Whether it met one.
		flameMet(t,f) {
			let W = this.world, end = this.arcAt( f, f.s1 ), c = null;
			let fire = (q) => q && W.getBlock( q.x, q.y, q.z ).flameAt ? q : null;
			let at = end.map( Math.floor );
			c = ( f.flame && ( !f.hit || ( f.hit.x == f.flame.x && f.hit.y == f.flame.y && f.hit.z == f.flame.z ) ) ? f.flame : null ) || fire( f.hit ) || fire( { x: at[0], y: at[1], z: at[2], p: end } );
			if( !c ) return false;
			let k = W.getBlock( c.x, c.y, c.z ).flameAt, mid = [ c.x+k[0], c.y+k[1], c.z+k[2] ], p = c.p || end;
			let d = [ p[0]-mid[0], p[1]-mid[1], p[2]-mid[2] ], n = Math.hypot( ...d );
			if( n < GoutSquare ) { d = [ f.from[0]-p[0], f.from[1]-p[1], f.from[2]-p[2] ]; n = Math.hypot( ...d ); }
			d = [ d[0]/n, d[1]/n, d[2]/n + GoutLift ]; n = Math.hypot( ...d );	// lifted, as flame rises: seen from where it was thrown, not end on
			this.fire.gout( W, mid, d.map( v => v/n ) );
			this.shatter( t, p, Math.atan2( f.from[0]-p[0], f.from[1]-p[1] ), 'The '+t.name+' bursts into flame!' );
			return true;
		}
		// Thing t, thrown, stuck in the block it met at lodge.p, flying along lodge.d (Ken, 8 Dec 2026: "for
		// fun, spears stick at their thrown angle into all solid blocks"): still lying about, to take back
		// with a tap, but posed (posed: its tip in the block), neither bobbing nor turning (frame, middle).
		lodge(t,lodge) {
			let pose = this.posed( t, lodge.p, lodge.d, ThingSize );
			t.pose = { c: pose.c, turn: pose.turn, tilt: pose.tilt, size: ThingSize };
			t.at = pose.c;
		}
		// Whether a throw's flight f is over at time: its arc done, and any drop after a wall.
		landed(f,time) {
			let u = time - f.t0;
			return u >= f.seconds && ( !f.drop || (u - f.seconds)/f.dropFor >= 1 );
		}
		// Where something let go at p comes to rest: on the first thing below that one can't walk
		// through (it sinks through water). In a block things rest in (rests: a bookcase), on the highest of
		// its parts under p (restIn).
		fall(p) {
			let free = (x,y,z) => { let k = this.world.getBlock(x,y,z); return k.passable || k.isFluid; };
			let x = Math.floor(p[0]), y = Math.floor(p[1]), z = Math.floor(p[2]);
			if( this.world.getBlock(x,y,z).rests ) return this.restIn( p );
			if( !free(x,y,z) ) throw new Error( 'Play: a thrown thing came to rest inside '+this.world.getBlock(x,y,z).id+' at '+x+','+y+','+z );
			while( free(x,y,z-1) ) {
				z -= 1;
				if( z < 0 ) throw new Error( 'Play: a thrown thing fell out of the world at '+x+','+y+': nothing below to land on' );
			}
			if( this.world.getBlock(x,y,z-1).rests ) return this.restIn( [ p[0], p[1], z-1e-6 ] );	// onto its top, or into it
			return [ p[0], p[1], z-1+this.world.getBlock(x,y,z-1).indent[1] ];
		}
		// Where something at p, in a block things rest in (rests), comes to rest: on the top of the highest
		// of its parts under p, there (a shelf); with no part under p in its cell (beside its frame), on
		// down through it as through air.
		restIn(p) {
			let x = Math.floor(p[0]), y = Math.floor(p[1]), z = Math.floor(p[2]), b = this.world.getBlock(x,y,z);
			let fx = p[0]-x, fy = p[1]-y, fz = p[2]-z, on = null;
			for( let q of b.parts ) {
				let [,z1,x0,x1,y0,y1] = q.indent;
				if( fx >= x0 && fx <= x1 && fy >= y0 && fy <= y1 && z1 <= fz + 1e-6 && ( on === null || z1 > on ) ) on = z1;
			}
			if( on !== null ) return [ p[0], p[1], z+on ];
			let below = this.world.getBlock( x, y, z-1 );
			return below.passable || below.isFluid || below.rests ? this.fall( [ p[0], p[1], z-1e-6 ] ) : [ p[0], p[1], z-1+below.indent[1] ];
		}

		// The light at the crosshair, read out at the top of the screen while the settings page shows (Ken,
		// 7 Dec 2026: "maybe print key values on screen so you can assess"), four times a second: the
		// settings that shape it (brightness, the lights' gain, the unlit; js/settings.js), the block the
		// crosshair is on and the cell before its face, that cell's light levels (red, green, blue, the
		// flood's and the lantern's: World.levelAt), and each as the shader shows it, of full, before the
		// texture (World's brightenShown).
		lightReadoutFrame(now) {
			let on = this.menu.isOpen() && this.menu.page == 'settings';
			if( !on ) { if( this.readoutEl ) this.readoutEl.style.display = 'none'; return; }
			if( this.readoutAt !== undefined && now - this.readoutAt < 0.25 ) return;
			this.readoutAt = now;
			if( !this.readoutEl ) {
				this.readoutEl = document.createElement('div');
				this.readoutEl.id = 'playLightReadout';
				document.body.appendChild( this.readoutEl );
			}
			let r = this.render, c = r.canvas, w = this.world;
			let [o,d] = this.rayAt( c.clientWidth/2, c.clientHeight/2 );
			let hit = castRay( w, o, d, 40 ), lines = [ 'brightness '+r.brightness.toFixed(1)+'  gain '+r.lightGain.toFixed(2)+'  unlit '+r.unlit.toFixed(2) ];
			if( !hit ) lines.push( 'nothing within 40 m' );
			else {
				let n = hit.n || [ 0, 0, 0 ], x = hit.x+n[0], y = hit.y+n[1], z = hit.z+n[2];
				let at = w.inside( x, y, z ) ? [ x, y, z ] : [ hit.x, hit.y, hit.z ];	// the cell before the face; its own if none (inside it)
				let lv = [ 0, 1, 2 ].map( ch => w.levelAt( ch, ...at ) );
				let shown = brightenShown( lightOfLevels( lv[0], lv[1], lv[2], [0,0,0] ), r, [0,0,0] );
				lines.push( hit.block.id+' ('+hit.x+','+hit.y+','+hit.z+')' );
				lines.push( 'levels '+lv.map( l => l.toFixed(1) ).join(' ')+'  shown '+shown.map( s => s.toFixed(2) ).join(' ') );
			}
			this.readoutEl.textContent = lines.join('\n');
			this.readoutEl.style.display = 'block';
		}

		// Hidden in pitch (Ken, 7 Dec 2026: "a player in a two high set of pitch blocks can not be seen
		// by anyone. a crawling player in a single ... pitch block also can not be seen. however, for
		// simplicity, the world camera still draws, but all light levels outside are, for rendering
		// purposes, reduced by four"): standing or crouching, the cells of one's feet and head both hide
		// (js/dataBlocks.js, hides); crawling, one's feet's. No entity sees one (js/entities.js, sense);
		// the world shows HiddenDim levels darker (render.dim: BrightenSource, js/render.js).
		hiddenNow() { return this.wholeIn( 'hides' ); }
		// Whether one is in blocks with flag f, as hiding needs: feet, and head unless crawling (hides,
		// muffles: js/dataBlocks.js).
		wholeIn(f) {
			let b = this.body, w = this.world, x = Math.floor( b.pos.x ), y = Math.floor( b.pos.y ), z = Math.floor( b.pos.z + 0.05 );
			if( !w.getBlock( x, y, z )[f] ) return false;
			return b.crawl || !!w.getBlock( x, y, Math.floor( b.pos.z + b.getHeadHeight() - 0.05 ) )[f];
		}
		hiddenFrame() {
			this.muffled = this.wholeIn( 'muffles' );	// heard only near, and only moving (js/entities.js, sense; Ken, 8 Dec 2026, d8)
			let h = this.hiddenNow();
			if( h == this.hidden ) return;
			this.hidden = h;
			this.render.dim = h ? HiddenDim : 0;
			this.notice( h ? 'Hidden in the pitch' : 'Out of the pitch' );
		}

		// ---------- each frame ----------
		// Hunger, wet, the pace they set, and the things to draw.
		frame() {
			let now = gameTime();
			let dt = this.lastFrame === null ? 0 : Math.min( now - this.lastFrame, MaxStep );
			this.lastFrame = now;
			this.liftFrame( now );	// first: its riders carried before any body moves (index.html, stepGame)
			// The game's clock (js/clock.js), everywhere; a town's sun goes by it (js/sun.js).
			clock.advance( dt );
			let minute = clock.time*60;
			if( Math.floor( minute ) !== this.timeShown ) { this.timeShown = Math.floor( minute ); this.timeEl.textContent = clock.text(); }
			this.areaFrame( now );	// its sun, portcullises, throws landing
			this.combatNow().frame();	// the fight's bits flying (js/combat.js)
			if( this.performing ) this.performFrame( now );
			this.pressFrame();	// a long press's ring filling (pressStart)
			// A fall of FallDown blocks or more drops one to a crawl, to stand up from as usual (Ken, 7 Dec
			// 2026: "for the player falling, at five blocks you fall to ... the crawl movement mode").
			if( this.body.falls != this.fallsSeen ) {
				this.fallsSeen = this.body.falls;
				if( Math.floor( this.body.lastDrop + 0.05 ) >= FallDown ) this.forceCrawl( 'You fall hard, and lie sprawled' );
			}
			this.hiddenFrame();
			this.ventsFrame( now );
			this.skinFrame( now );
			this.hpFrame( now );
			if( this.body.downed && !this.body.crawl ) this.body.downed = false;	// forced down (forceCrawl), and up again
			// Crawling, a bulky thing that drops (Bulky, crawl: the door) is set down (Ken, 8 Dec 2026: "the lid,
			// but not the door, can be crawled with"); forced to crawl, one drops anything (forceCrawl).
			if( this.body.crawl && this.held && Bulky[this.held.name] && Bulky[this.held.name].crawl == 'drops' ) {
				let h = this.held;
				this.held = null;
				this.showHand();
				this.dropAhead( h );
				this.save();
				this.notice( 'You drop the '+h.name+' to crawl' );
			}
			this.lanternFrame();
			this.lightReadoutFrame( now );
			this.stomach = Math.max( 0, this.stomach - dt*StomachFull/StomachEmptiesIn );
			let b = this.body;
			let feet = this.world.getBlock( Math.floor(b.pos.x), Math.floor(b.pos.y), Math.floor(b.pos.z) );
			// The river's end's teleporter (js/river.js): into it, and one is back at the spawn.
			let chest = this.world.getBlock( Math.floor(b.pos.x), Math.floor(b.pos.y), Math.floor(b.pos.z + 1) );
			if( feet === BlockType.TELEPORTER || chest === BlockType.TELEPORTER ) {
				let [sx,sy,sz] = this.carving.worldPos( this.carving.spawn );
				b.pos.x = sx+0.5; b.pos.y = sy+0.5; b.pos.z = sz;
				b.velocity.x = 0; b.velocity.y = 0; b.velocity.z = 0;
				b.yaw = this.carving.spawnYaw;
				this.notice( 'Back at the entry' );
			}
			// An area's gates (js/gates.js: a town's, a region's): near one, a notice says where it leads; into
			// its blue teleporter, and one goes there (js/areas.js, throughGate), made the first time.
			let town = this.carving.town, gates = this.carving.gates || null;	// genuinely optional: only towns and regions have gates
			// A dungeon's way to town (js/carve.js, cutTownDoor; Ken, 3 Dec 2026: "each dungeon's entry room
			// has such a teleporter set into its wall, returning player to that spot in town"): into its
			// blue teleporter, and one is back on the spot one came from by a gate (toTown; js/areas.js).
			if( !gates && ( feet === BlockType.TELEPORTER_BLUE || chest === BlockType.TELEPORTER_BLUE ) ) {
				this.toTown();
				return;		// another area now: the next frame plays it
			}
			if( gates ) {
				if( feet === BlockType.TELEPORTER_BLUE || chest === BlockType.TELEPORTER_BLUE ) {
					let z = Math.floor( b.pos.z ) + ( feet === BlockType.TELEPORTER_BLUE ? 0 : 1 );
					let gate = Gates.at( gates, this.carving, Math.floor(b.pos.x), Math.floor(b.pos.y), z );
					if( !gate ) throw new Error( 'Play: a blue teleporter at ('+Math.floor(b.pos.x)+','+Math.floor(b.pos.y)+','+z+') is none of the area\'s gates (carving.gates; js/gates.js)' );
					if( !this.areas ) throw new Error( 'Play: into the gate to '+gate.what+', but there are no areas (js/areas.js) to go to it by' );
					this.areas.throughGate( gate );
					return;		// another area now: the next frame plays it
				}
				let near = null;
				for( let gate of gates ) {
					let [fx,fy] = this.carving.worldPos( gate.front );
					if( Math.hypot( b.pos.x - fx - 0.5, b.pos.y - fy - 0.5 ) <= GateNear ) near = gate;
				}
				// Else, in a town, a building's doorway or a stand-in (js/town.js, signNear): what it is.
				if( !near && town ) near = town.signNear( b.pos.x, b.pos.y );
				if( near !== this.gateTold ) {
					this.gateTold = near;
					if( near ) this.notice( near.what ? 'A blue teleporter to '+near.what : near.text );
				}
			}
			let coats = b.coatedBy();
			if( coats ) this.soak( coats, now );
			this.douseInWater();
			b.pace = this.stomach <= 0 ? HungryPace : 1;
			// What the treasures carried do (Treasures), and breath under water.
			let perks = { swimAsWalk: false, climbAny: false, leapMore: 0, sprintMore: 0, breathTimes: 1, crawlAs: 0, darkSight: 0 };
			for( let t of this.carried() ) {
				let tr = Treasures[t.name];
				if( tr && tr.perk ) perks[tr.perk] = tr.value === undefined ? true : tr.value;
			}
			let airFor = AirFor * perks.breathTimes;
			// Under, the eye in the water, but not touching an air vent, over it or beside one (js/dataBlocks.js,
			// givesAir; as the walk check: js/carve.js, breathes): one breathes there.
			let vent = this.touchesVent( b.pos );
			let under = !vent && !!this.world.fluidOver( b.pos.x, b.pos.y, b.pos.z + b.getEyeHeight() );
			this.air = under ? Math.max( 0, this.air - dt ) : Math.min( airFor, this.air + dt*airFor/AirBack );
			if( !under || this.air > 0 ) this.drownAt = now + DrownEvery;
			else if( now >= this.drownAt ) {
				this.drownAt = now + DrownEvery;
				this.notice( 'You are drowning: swim up for air' );
				this.hurt( DrownHarm );
			}
			b.perks = perks;
			this.render.darkSight = perks.darkSight;	// a golden owl: the dark round one seen (js/render.js)
			b.swept = this.air <= 0;	// no headway upstream then (js/body.js; Ken: "when it runs out one is swept downstream")
			this.showStatus( 'air', this.air < airFor, Math.round( this.air/airFor*360 ) );
			let full = this.stomach / StomachFull;
			this.showStatus( 'hunger', full <= HungryBelow, full <= 0 ? 'X' : Math.ceil(full*100)+'%' );
			for( let name in ConditionStatuses ) {
				let left = this.conditionLeft( name );
				this.showStatus( name, left > 0, Math.round( left/( this.hurting[name] ? this.hurting[name].lasts : Conditions[name].for === null ? 1 : Conditions[name].for )*360 ) );
			}
			// Diseases: the onset, then the disease, each till its time (illFrom); meanwhile leaps go awry.
			b.awry = 0;
			for( let name in Diseases ) {
				let ill = this.ills[name], d = Diseases[name];
				if( ill && !ill.setIn && now >= ill.onsetEnd ) { ill.setIn = true; this.notice( d.title+' sets in: '+d.does ); }
				if( ill && now >= ill.end ) { delete this.ills[name]; ill = null; this.notice( 'The '+d.title+' has passed' ); }
				let onset = ill && now < ill.onsetEnd;
				if( ill && !onset ) b.awry = Math.max( b.awry, d.awry || 0 );
				this.statuses[name].el.classList.toggle( 'onset', !!onset );
				this.showStatus( name, !!ill, ill ? Math.round( ( onset ? ( ill.onsetEnd - now )/d.onset : ( ill.end - now )/d.lasts )*360 ) : 0 );
			}
			// The build grid shuts once what's held isn't what opened it, or Use mode ends.
			if( this.building && !( this.useMode && this.held && Uses[ this.held.name ] && Uses[ this.held.name ].act == 'buildMenu' ) ) this.closeBuild();
			if( b.leap && b.leap.awry && !b.leap.told ) { b.leap.told = true; this.notice( 'Your leap goes awry' ); }
			// Saved now and then too, so a closed tab loses little hunger.
			if( !this.nextSave || now > this.nextSave ) { this.nextSave = now + 10; if( dt > 0 ) this.save(); }
			this.mineFrame( now );	// a mine's dwellers' barks (js/organizeMine.js, MineTalk)
			this.quests.frame();	// the quest's things laid in a dungeon newly played, and the compass (js/quests.js)
			// The things to draw: each spinning, bobbing, lit by the light where it is (the flood's and the
			// lantern's: World.levelAtIndex), and by a town's
			// magic sun (Ken, 3 Dec 2026, s3; js/sun.js, towardAt: as on a face turned to it), added
			// before the brightness curve as on the blocks.
			let W = this.world, list = this.drawList, sun = this.sun, sc = SunColor;
			if( sun && sun.world !== this.world ) throw new Error( 'Play.frame: the sun (play.sun) is another area\'s; Play.areaNew and areaEnter swap it with the area' );
			list.length = 0;
			for( let t of this.things ) {
				if( !t.flight && Lights[t.name] ) continue;	// a light lying, drawn as its model (drawShapes)
				let c = this.middle(t,now);
				let i = this.world.index( Math.floor(c[0]), Math.floor(c[1]), Math.floor(c[2]) );
				let u = sun ? sun.towardAt( c[0], c[1], c[2] ) : 0;
				let pose = t.pose;	// lodged in a block (lodge): still, as it struck
				list.push( { sprite: spriteNow(t), c: c, size: pose ? pose.size : this.sizeOf(t,now), turn: pose ? pose.turn : now*(t.flight ? 9 : 1.6) + t.phase, tilt: pose ? pose.tilt : 0, flat: !!( pose && pose.flat ), light: ( (l) => [ l[0] + u*sc[0], l[1] + u*sc[1], l[2] + u*sc[2] ] )( W.cellLight( i, [0,0,0] ) ) } );
			}
			// A spear standing in a rack (racksOf, pose), lit where its middle is.
			for( let key in this.racks ) {
				let rk = this.racks[key], pose = rk.pose;
				if( !pose ) continue;	// a weapon drawn as its shape (drawShapes)
				let c = pose.c, i = this.world.index( Math.floor(c[0]), Math.floor(c[1]), Math.floor(c[2]) );
				list.push( { sprite: spriteOf(rk.name), c: c, size: pose.size, turn: pose.turn, tilt: pose.tilt, flat: false, light: W.cellLight( i, [0,0,0] ) } );
			}
			// And the things stuck fast (stick), still, lit by the light where their middle is.
			for( let t of this.stuck ) {
				let s = t.stuck, c = s.c;
				let i = this.world.index( Math.floor(c[0]), Math.floor(c[1]), Math.floor(c[2]) );
				let u = sun ? sun.towardAt( c[0], c[1], c[2] ) : 0;
				list.push( { sprite: spriteNow(t), c: c, size: s.size, turn: s.turn, tilt: s.tilt, flat: false, light: ( (l) => [ l[0] + u*sc[0], l[1] + u*sc[1], l[2] + u*sc[2] ] )( W.cellLight( i, [0,0,0] ) ) } );
			}
		}
		// A status on or off, with what's in its middle: hunger's word, or a timed one's clock, the
		// degrees of its time left (white inside, its rim red).
		showStatus(name,on,what) {
			let s = this.statuses[name];
			if( s.on !== on ) { s.on = on; s.el.style.display = on ? 'block' : 'none'; }
			if( !on || what === s.shown ) return;
			s.shown = what;
			if( name == 'hunger' ) {
				s.inner.textContent = what;
				s.inner.classList.toggle( 'empty', what == 'X' );
				return;
			}
			s.inner.style.background = 'conic-gradient( rgb(230,40,40) 0deg '+what+'deg, rgba(0,0,0,0.35) '+what+'deg 360deg )';
			s.inner.firstChild.style.background = 'conic-gradient( rgba(255,255,255,0.7) 0deg '+what+'deg, rgba(0,0,0,0.2) '+what+'deg 360deg )';
		}
	}

	return {
		Play: Play,
		castRay: castRay,
		castTap: castTap,		// what a tap names (Play.nameAt); a note's look too (js/notes.js)
		Treasures: Treasures,	// the wall spear's button weighs the golden ones (js/traps.js)
		Things: Things,			// the traps say which plug their holes (js/traps.js, Plugs)
		PileMax: PileMax,
		Memorials: Memorials,	// what an important one who dies leaves (js/boxes.js reads it)		// how many of each pile up: the item-kinds box reads it (js/boxes.js)
		Sprites: Sprites, Palette: Palette,	// the maker draws by them and checks its sprites against them (tools/make.js)
		Containers: Containers,	// a Test Box may fill one with more than fits (js/boxes.js, partial)
		Reach: Reach,			// the verbs' reach (js/verbs.js: inReach, take; js/commands.js, Acts)
		TalkReach: TalkReach,	// the commands' reaches (js/commands.js, Acts)
		HoldReach: HoldReach,
		SunHoistFoot: SunHoistFoot,
		Lights: Lights,			// a light lying about is lit or put out by a long press (js/commands.js, ThingKinds)
		Hand: Hand,				// the bare hand, a command's subject with nothing held (js/commands.js)
		Uses: Uses,				// what each thing held does in Use mode, and Hurled what's thrown (js/commands.js, UseKinds)
		Hurled: Hurled,
		BagSlots: BagSlots,		// a Test Box flies a bag to its place (js/boxes.js, pack-kept)
	};
});
