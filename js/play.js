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
	//     slots. A swipe from one toward the hand, a drag let go on the hand's generous box
	//     (HandDropScale), or a tap, takes it (one of a count or a pile) into the hand, and the held
	//     thing goes back to the pack (a slot: the one it was last kept in, or the first free); both
	//     fly. Let go over the world, it's thrown there, one of a count or a pile. A hold of
	//     PackHold first moves the whole count or pile (packGestures; Ken, 2 Dec 2026); let go
	//     unmoved, it takes it all into the hand (h3). The place what's held belongs to has a green rim; a tap on it uses what's
	//     held: food is eaten (Ken, 1 Dec 2026; packElement).
	//   - The stomach holds StomachFull food and empties in StomachEmptiesIn seconds; empty, all
	//     movement is half speed (js/body.js, pace). No food bar (Ken).
	//   - Statuses, left of the hand: hunger (the food icon with how full one is inside, at
	//     HungryBelow or less; a red X when empty), and wet (in water a block deep or more, then
	//     WetFor seconds), whose clock counts down, its red rim shrinking.
	//   - Things lying about draw as Minecraft draws dropped things: a flat sprite, spinning and
	//     bobbing, lit by the light where it is. The sprites are pixel art in this file (Sprites).
	//   - Food, gold, the hand and the pack carry from one dungeon to the next (the browser's
	//     storage, SaveKey), so going to another theme doesn't empty them; the stomach fills as each
	//     dungeon loads, and the pack holds ten food (fromSave, StartFood; Ken, 2 Dec 2026). The
	//     game's clock (js/clock.js) is saved with them, so the day goes on; the HUD shows it, small.
	// A tap that can't do what it means (out of reach, nothing to use on) shows a red dot, as
	// Layout's does.

	let GoldDepth = 3;			// blocks deeper for each dungeon level a chest's gold counts (levelOf)
	let Reach = 2.5;			// m from the eye to what's tapped, to take it (Layout's TAKE_REACH)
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
	let PackHold = 0.5;			// s a finger rests on a pack place, unmoved, to move all its pile (Ken, 2 Dec 2026: "a long hold before a swipe moves them all")
	let HoldRim = 'rgb( 255, 200, 60 )';	// the rim a pack place shows once its hold registers: Use mode's rim, in amber, unlike the green of the place what's held belongs to
	let ThrowChest = 0.75;		// of the eye's height: where a throw leaves the body (its chest: 1.28 m standing, 0.98 crouched, 0.6 crawling)
	let ThrowAhead = 1.0;		// m in front of the body, toward the landing, a throw leaves from, so it shows at the screen's foot: standing and looking level, 23° under the view's middle (of 35), on screen till one looks 12° up; crouched or crawling, more (worked out by hand, 2 Dec 2026)
	let ThrowRise = [ 0.3, 0.15 ];	// m a throw's arc rises over its line: this much, and this much more a metre thrown
	let ThrowTime = [ 0.25, 0.05 ];	// s a throw takes: this much, and this much more a metre
	let ThrowDrop = 0.15;		// s a throw stopped by a wall takes to drop to rest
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
	let WetFor = 60;			// s one stays wet out of the water, at room temperature (Ken); nothing else sets a temperature yet
	let FlySeconds = 0.5;		// a thing's flight to the hand box, or the pack
	let MaxStep = 0.25;			// s: a longer frame (a hidden page) counts as this, so hunger and wet don't run on while nobody plays
	let SaveKey = 'vox.play';
	// An area's own, kept with it while the player is in another (Play.areaNew, areaLeave; js/areas.js).
	let AreaFields = [ 'world', 'carving', 'things', 'treasureAt', 'searched', 'emptied', 'laid', 'swungDoors', 'portcullises', 'monsters', 'traps', 'stuck', 'sun', 'paint', 'gateTold' ];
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
	// act: Play's method that does it, given the block hit; on, if given, the blocks it works on
	// (else act says why not itself), what it does saying so.
	// The bare hand (Ken, 3 Dec 2026: "if I tap the hand box when it is empty, it still should turn
	// green, meaning that I'm going to use my hand to do something. make Hand an item in inventory,
	// that doesn't show or require a slot"): what Use mode uses when nothing is held (Play.use). It
	// is never drawn, carried in a slot, saved or thrown; Uses says what it does (nothing yet).
	let Hand = { name: 'hand', count: 1, slot: null };
	let Uses = {
		pickaxe: { reach: 2, what: 'dig dirt', on: (block) => block.id.includes('DIRT'), act: 'dig' },	// Ken: "instantly makes any dirt block vanish"
		'bone meal': { reach: 2, act: 'grow' },	// Vegetates; the pickaxe's reach
	};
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
		R: '#c0392b',					// a lever's red knob
		F: '#ffe25a', f: '#ff8a1c',		// flame
		r: '#b89466', q: '#8c6c44',		// rope
		l: '#7a4a26', L: '#a8743f',		// leather
		g: '#f2c230', G: '#fff2a0', y: '#b8860b',	// gold
		m: '#b5652b', M: '#e0a060', B: '#f0ead8',	// meat and its bone
		u: '#3a7bd5', U: '#a8d0ff',		// water
		n: '#7a6a5e', N: '#a89888',		// a rat's fur
		v: '#6f7a3a', V: '#9aa35a',		// rotting flesh
	};
	let Sprites = {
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
		tab: [
			'....kkkk....',
			'...kIIIIk...',
			'...kI..Ik...',
			'...kIIIIk...',
			'....kkkk....',
			'...kllllk...',
			'...kllllk...',
			'...kllllk...',
			'...kllllk...',
			'...kllllk...',
			'...kLLLLk...',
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
	Sprites.greatSun = { from: 'sun', swap: { F: 'G' } };

	// Each thing one can pick up, by its name (the keys: js/story.js, StoryPlans' locks; gold and
	// food), and its sprite.
	let Things = {
		'gold': 'gold', 'food': 'food', 'key': 'key',
		'iron key': 'key', 'lever': 'lever', 'drain lever': 'drainLever', 'pickaxe': 'pickaxe',
		'hammer': 'hammer', 'crowbar': 'crowbar', 'gate wheel': 'wheel', 'pull tab': 'tab',
		'torch': 'torch', 'rope': 'rope', 'dead flesh': 'deadFlesh',
		'golden fish': 'goldenFish', 'golden spider': 'goldenSpider', 'golden frog': 'goldenFrog',
		'golden cheetah': 'goldenCheetah', 'golden dolphin': 'goldenDolphin', 'golden mouse': 'goldenMouse', 'golden owl': 'goldenOwl', 'backpack': 'backpack', 'sack': 'sack',
		'bone meal': 'boneMeal',
		'little sun': 'littleSun', 'town sun': 'sun', 'great sun': 'greatSun',	// the magic suns (js/sun.js, SunModels; takeSun, hang)
	};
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
		'backpack':			{ says: 'kept in the pack, 4 more slots (net 3)', slots: 4 },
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
		'bone meal': 20, 'dead flesh': 5,
		'iron key': 1, 'lever': 1, 'drain lever': 1, 'pickaxe': 1, 'hammer': 1, 'crowbar': 1,
		'gate wheel': 1, 'pull tab': 1, 'torch': 1, 'rope': 1, 'sack': 1,
		'golden fish': 1, 'golden spider': 1, 'golden frog': 1, 'golden cheetah': 1, 'golden dolphin': 1,
		'golden mouse': 1, 'golden owl': 1, 'backpack': 1,
		'little sun': 1, 'town sun': 1, 'great sun': 1,
	};
	for( let name in SunModels ) if( !Things[name] ) throw new Error( 'Play: a '+name+' (SunModels, js/sun.js) is no thing one carries: give it a sprite in Things and a pile limit in PileMax (js/play.js)' );
	for( let name in Things ) if( !Countable[name] && !PileMax[name] ) throw new Error( 'Play: a '+name+' (Things) has no pile limit in PileMax (js/play.js): give it one' );
	// How many of name pile in the hand or a slot: the Countable ones without end in the hand.
	let pileMax = (name) => Countable[name] ? Infinity : PileMax[name];
	let UrnBoneMeal = 1;	// bone meal in an urn: a crypt has many urns (Ken, 2 Dec 2026: "urns now hold bone meal")
	// The containers (Ken, 2 Dec 2026: "there is a general idea of a Container: chest, barrel, urn,
	// crate, and so on"), by block type (js/dataBlocks.js). A tap within Reach opens one (Play.open):
	// holds(play,hit) is the thing it gives, picked up (pickUp), or null for nothing; food(play,hit),
	// if it has one, whether a food comes too, into the pack's count; vanishes: gone once opened, or
	// left standing, empty. A new container is one line here.
	let Containers = {
		// Its treasure (Treasures, chestTreasures), and past them its level's gold (Ken, 1 Dec 2026: "chests now contain main treasure").
		CHEST:	{ name: 'chest', vanishes: true, holds: (p,hit) => p.chestHolds(hit) },
		// A food (Ken, 30 Nov 2026).
		BARREL:	{ name: 'barrel', vanishes: true, holds: (p) => p.thing( 'food', 1 ) },
		// Its level's gold, or, a CrateFlesh chance, dead flesh (Ken, 1 Dec 2026: "crates always have leveled gold"; "dead flesh ... has a 20% chance to appear in crates").
		CRATE:	{ name: 'crate', vanishes: true, holds: (p,hit) => p.crateHasFlesh( hit.x, hit.y, hit.z ) ? p.thing( 'dead flesh', 1 ) : p.thing( 'gold', p.levelOf(hit.z) ) },
		// The sack itself, unless one carries a sack already (then nothing but its food), and a food half the time (Ken, 1 Dec 2026: "tapping a sack in the world collects the sack"; "sacks have a 50% chance to have a food inside").
		SACKS:	{ name: 'sack', vanishes: true, holds: (p) => p.carried().some( t => t.name == 'sack' ) ? null : p.thing( 'sack', 1 ), food: (p,hit) => p.sackHasFood(hit), none: 'you carry a sack already' },
		// Bone meal, UrnBoneMeal of it (Ken, 2 Dec 2026: "urns now hold bone meal, and vanish when touched").
		URN:	{ name: 'urn', vanishes: true, holds: (p) => p.thing( 'bone meal', UrnBoneMeal ) },
	};
	let SlotsMax = 4 + 4 + 2;	// PackSlots and every bag's
	let spriteOf = (name) => {
		let s = Things[name];
		if( !s ) throw new Error( 'Play: no sprite for a '+name+' (Things, js/play.js): give it one' );
		return s;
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
		uniform vec2 uBright;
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
		// the vertical, light: [r,g,b] }]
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
				let ax = Math.cos(t.turn)*h, ay = Math.sin(t.turn)*h;
				let [x,y,z] = t.c, [r,g,b] = t.light;
				let put = (px,py,pz,u,v) => { d[k++]=px; d[k++]=py; d[k++]=pz; d[k++]=u; d[k++]=v; d[k++]=r; d[k++]=g; d[k++]=b; };
				put( x-ax, y-ay, z-h, u0, v1 ); put( x+ax, y+ay, z-h, u1, v1 ); put( x+ax, y+ay, z+h, u1, v0 );
				put( x-ax, y-ay, z-h, u0, v1 ); put( x+ax, y+ay, z+h, u1, v0 ); put( x-ax, y-ay, z+h, u0, v0 );
			}
			gl.useProgram( this.shaders.program );
			gl.uniformMatrix4fv( this.uProj, false, render.projMatrix );
			gl.uniformMatrix4fv( this.uView, false, render.viewMatrix );
			let fog = render.fogNow();
			gl.uniform3fv( this.uFogColor, fog.color );
			gl.uniform2f( this.uFogRange, fog.near, fog.far );
			gl.uniform2f( this.uBright, 1 / render.brightness, LightFloor );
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
	// stops it too, on its leaf, so a tap there shuts it (Play.shut).
	let SackFood = 50;	// % of sacks with food in them (Play.open)
	let CrateFlesh = 20;	// % of crates with dead flesh in them, not gold (Ken, 1 Dec 2026: "dead flesh ... has a 20% chance to appear in crates")
	let BoneGold = 50;	// % of bone piles with the level's gold in them (Ken, 1 Dec 2026: "searching a bone pile yields level gold half the time")
	let AirFor = 15;	// s one holds one's breath under water, as Minecraft (Ken: "about Minecraft's")
	let AirBack = 4;	// s from none to full again, out of the water
	// A portcullis (js/dataBlocks.js, PORTCULLIS_*; Play.lift): how far it lifts, so its points hang
	// under the lintel, 3/16, a tap's to drop it; the s it takes to rise, and to drop all the way.
	let PortcullisLift = 2 - 3/16, PortcullisRise = 0.8, PortcullisDrop = 0.35;
	let castRay = (world,o,d,max) => {
		let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
		let step = d.map( v => v > 0 ? 1 : v < 0 ? -1 : 0 );
		let next = (p,i,c) => d[i] == 0 ? Infinity : ( (d[i] > 0 ? c+1 : c) - p ) / d[i];
		let tMax = [ next(o[0],0,x), next(o[1],1,y), next(o[2],2,z) ];
		let tDelta = d.map( v => v == 0 ? Infinity : Math.abs(1/v) );
		for( let n=0 ; n<4*max+8 ; ++n ) {
			let block = world.getBlock(x,y,z);
			if( ( !block.passable || block.swung ) && !block.isFluid ) {
				let h = block.boxes ? boxesHit( o, d, block.boxes, x, y, z ) : boxHit( o, d, block.indent, x, y, z );
				if( h && h.t <= max ) {
					let normal = null;
					if( h.axis >= 0 ) { normal = [0,0,0]; normal[h.axis] = -step[h.axis]; }
					return { x: x, y: y, z: z, block: block, t: h.t, n: normal };
				}
			}
			let i = tMax[0] < tMax[1] ? ( tMax[0] < tMax[2] ? 0 : 2 ) : ( tMax[1] < tMax[2] ? 1 : 2 );
			if( tMax[i] > max ) return null;
			if( i == 0 ) x += step[0]; else if( i == 1 ) y += step[1]; else z += step[2];
			tMax[i] += tDelta[i];
		}
		return null;
	};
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
			this.areaNew( world, carving );	// what's this area's own (AreaFields)
			this.areas = null;		// the areas (js/areas.js) set it: travel by the gates, toTown
			this.townSpot = null;	// where in town one left from by a gate, to go back to (toTown); kept in the save
			this.elsewhere = false;	// stepping the area the player left (js/areas.js, stepPrevious): its notices and sounds aren't theirs
			this.load();
			this.air = AirFor;		// s of breath left
			this.useMode = false;
			this.handWasFull = false;	// something was held at the last showHand (the bare hand's Use mode outlives an empty hand only if tapped on empty)
			this.wet = 0;			// s left wet
			this.lastFrame = null;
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
			render.drawThings = (r) => {	// not in the overview's cut-away world
				if( r.world !== this.world ) return;
				( this.drawer || ( this.drawer = new ThingDraw( r.gl ) ) ).draw( r, this.drawList );
				( this.footDrawer || ( this.footDrawer = new FootDraw( r.gl, this.body.halfWidth() ) ) ).draw( r, this.body );
			};
			// Each portcullis not shut, drawn apart from the grid as it stood shut, lifted as high as it
			// is now (liftOf), through whatever is over it; its faces made at its first draw (a Test
			// Box run in Node never draws), freed as it lands (frame).
			render.drawShapes = (r) => {
				if( r.world !== this.world ) return;
				let now = performance.now()/1000;
				for( let rec of this.portcullises ) {
					let p = rec.portcullis;
					if( !p.drawn ) p.drawn = r.shapeBuffers( this.world, rec.cells );
					r.drawShape( p.drawn, 0, 0, this.liftOf( rec, now ) );
				}
			};
			this.makeHud();
			menu.setIcon( spriteURL('pack') );
			menu.element( 'main', () => this.packElement() );
			window.addEventListener( 'pagehide', () => this.save() );
		}
		// Each chest's treasure (Treasures), by its block in the carving: the dungeon's chests in grid
		// order, the treasures in an order the story's seed picks; chests past them hold gold.
		chestTreasures() {
			let g = this.carving.grid, names = Object.keys(Treasures), out = {};
			let rand = this.carving.story.rng( 'treasures' );
			for( let i=names.length-1 ; i>0 ; --i ) { let j = rand.intRange( 0, i+1 ); [ names[i], names[j] ] = [ names[j], names[i] ]; }
			let n = 0;
			g.forEach( (x,y,z,m) => { if( m == Mat.CHEST ) out[ x+','+y+','+z ] = n < names.length ? names[n++] : 'gold'; } );
			return out;
		}
		// ---------- areas (js/areas.js) ----------
		// What's an area's own, not the player's (AreaFields): its world and carving, the things lying
		// about, the chests' treasures, what was searched, opened and laid down, the doors and
		// portcullises open, its monsters, traps and sun, and its bone-meal dust. A new area's, fresh;
		// the player's own (the pack, the hand, the stomach, the statuses) stays as it is.
		areaNew(world,carving) {
			Object.assign( this, { world: world, carving: carving } );
			this.things = carving.keyItems().map( k => this.thing( k.name, 1, k.at ) );
			this.treasureAt = this.chestTreasures();
			this.searched = {};		// bone piles searched, by grid block (search)
			this.emptied = {};		// containers opened that don't vanish (Containers), by grid block (open)
			this.laid = {};			// bone piles a skeleton was laid back down as, by grid block (lay): gold in each
			this.swungDoors = {};	// plain doors standing open, by world block "x,y,z" of each of their blocks: { cells: [ [x,y,z,shut block] ] } (swingOpen, shut)
			this.portcullises = [];	// portcullises not shut: { cells: [ [x,y,z,shut block] ], portcullis: { state: rising, up or dropping, at: s it began, drawn } }; up, in swungDoors too (lift, risen, shut, liftOf)
			this.monsters = null;	// the monsters, set by them (js/monsters.js); none with ?monsters=0
			this.traps = null;		// the traps, set by new Traps (js/traps.js): a tap on a trap's part goes to them (tap)
			this.stuck = [];		// things stuck fast, not lying about: a trap's plug, in a fireball shooter's nozzle or a wall spear's hole (stick)
			this.sun = null;		// a town's magic sun, set by it (js/sun.js): frame moves it on the clock; none in a dungeon
			this.paint = new FloorPaint( this.render, world, this );	// drawing on floors and walls with bone meal (js/floorPaint.js)
			this.gateTold = null;	// the town gate whose notice shows now (frame)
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
			// Landed, a thing lies about (a monster may go for it: js/monsters.js, foodFor); drawing it
			// (middle) lands it too, but an area not drawn has only this.
			for( let i=0 ; i<this.things.length ; ++i ) { let t = this.things[i]; if( t.flight && this.landed( t.flight, now ) ) t.flight = null; }
			// A sun put down hangs once it has landed (hang); not in the area only stepped (elsewhere),
			// as the renderer lights the area one is in: it hangs when one comes back.
			if( !this.elsewhere ) for( let i=this.things.length-1 ; i>=0 ; --i ) { let t = this.things[i]; if( t.hang && !t.flight ) this.hang( t ); }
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
			spriteOf(name);		// one with no sprite says so now
			if( count > pileMax(name) ) throw new Error( 'Play: a pile of '+count+' '+name+', more than piles up ('+pileMax(name)+', PileMax in js/play.js)' );
			return { name: name, count: count, slot: slot === undefined ? null : slot, at: at || null, phase: Random.True.randomFloat*Math.PI*2 };	// the bob needn't repeat: true random
		}

		// The game saved (SaveKey), as a dungeon loads; with none saved, a new game: full food (99:
		// only a brand-new game gets it), nothing else, and a full stomach.
		load() {
			Object.assign( this, { food: StartFood, gold: 0, keys: 0, stomach: StomachFull, held: null, slots: new Array(SlotsMax).fill(null), ills: {}, savedArea: null, townSpot: null, suns: { taken: [], placed: [] }, lantern: { lit: true } } );	// every dungeon starts with ten food and a full belly (Ken, 2 Dec 2026); a new game's lantern is lit
			clock.reset();	// a new game's morning (js/clock.js), till the saved game says
			if( this.carving.boxed ) { this.lantern.lit = this.carving.boxed.lantern === true; return; }	// a Test Box starts as it says (js/box.js), not from the saved game; its lantern out unless it says lit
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
			this.ills = s.ills || {};	// a game saved before diseases (1 Dec 2026) has none
			for( let name in this.ills ) if( !Diseases[name] ) throw new Error( 'Play: the saved game has a disease "'+name+'" not in Diseases; localStorage.removeItem("'+SaveKey+'") starts afresh' );
			if( s.keys !== undefined ) this.keys = s.keys;	// a game saved before keys were counted (30 Nov 2026) has none
			if( s.clock !== undefined ) clock.fromSave( s.clock );	// the day goes on (js/clock.js); a game saved before the clock (3 Dec 2026) has none, and starts a new game's morning
			// The area one was in (js/areas.js: { kind, plan, seed }), and the town spot to go back to;
			// a game saved before areas (3 Dec 2026) has neither, and one who never went through a gate no spot.
			this.savedArea = s.area || null;
			this.townSpot = s.townSpot || null;
			// The suns moved (takeSun, hang): a game saved before suns could be taken (3 Dec 2026) moved none.
			this.suns = s.suns || { taken: [], placed: [] };
			// The lantern: a game saved before it (6 Dec 2026) has it, lit, as a new game does.
			this.lantern = s.lantern || { lit: true };
			if( typeof this.lantern.lit != 'boolean' ) throw new Error( 'Play: the saved game\'s lantern is { lit: true or false }, not '+JSON.stringify( s.lantern )+'; localStorage.removeItem("'+SaveKey+'") starts afresh' );
			if( !Array.isArray( this.suns.taken ) || !Array.isArray( this.suns.placed ) ) throw new Error( 'Play: the saved game\'s suns are { taken: [], placed: [] }, not '+JSON.stringify( s.suns )+'; localStorage.removeItem("'+SaveKey+'") starts afresh' );
			for( let p of this.suns.placed ) sunScale( p.name );	// a model no longer made says so now
			if( this.slots.length > SlotsMax ) throw new Error( 'Play: the saved game has '+this.slots.length+' pack slots, more than '+SlotsMax+'; localStorage.removeItem("'+SaveKey+'") starts afresh' );
			while( this.slots.length < SlotsMax ) this.slots.push(null);	// saved before bags (1 Dec 2026): PackSlots only
			// What's held and in the pack made whole again: the save keeps only name, count and slot
			// (strip), and a thing thrown with no bob phase drew nowhere, its middle NaN (Ken, 3 Dec 2026:
			// thrown from the hand after a reload it never showed, from the pack it did, a new thing made there).
			let whole = (t) => t && this.thing( t.name, t.count, null, t.slot );
			this.held = whole( this.held );
			this.slots = this.slots.map( whole );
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
			let strip = (t) => t && { name: t.name, count: t.count, slot: t.slot };
			// The area: the one played now; on a page with none (a Test Box, the Massive), the one saved before.
			let area = this.areas && this.areas.current.spec ? this.areas.current.spec : this.savedArea || null;
			return { food: this.food, gold: this.gold, keys: this.keys, stomach: this.stomach, held: strip(this.held), slots: this.slots.map(strip), ills: this.ills, clock: clock.time, area: area, townSpot: this.townSpot, suns: this.suns, lantern: this.lantern };
		}
		// The saved game's area (js/areas.js: { kind, plan, seed }), for index.html to go back to on a
		// page with no area asked for; null: none saved (a new game), or saved before areas.
		static savedArea() {
			let text = window.localStorage.getItem(SaveKey);	// storage refused: it throws, said by the page
			return text === null ? null : JSON.parse(text).area || null;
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
			root.innerHTML = '<div id="playTop"><div id="playTime"></div><div id="playStatus"></div><div id="playHand"><span></span></div></div><div id="playNotice"></div>';
			document.body.appendChild(root);
			// The game's day and hour (js/clock.js), small, left of the statuses; set as its minute changes (showTime).
			this.timeEl = document.getElementById('playTime');
			this.timeShown = -1;
			let tellTime = (e) => { e.preventDefault(); e.stopPropagation(); this.notice( clock.text()+'. A day passes in '+ClockDayMinutes+' minutes.' ); };
			this.timeEl.addEventListener( 'click', tellTime );
			this.timeEl.addEventListener( 'touchstart', tellTime, { passive: false } );
			this.handEl = document.getElementById('playHand');
			this.handNum = this.handEl.firstChild;
			this.statusEl = document.getElementById('playStatus');
			this.noticeEl = document.getElementById('playNotice');
			// The statuses: each an icon, with a word or a clock in its middle.
			this.statuses = {};
			let all = [ ['hunger','food',false], ['air','air',true], ['wet','wet',true] ];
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
		// The hand: a tap is Use mode on or off; a drag toward the pack puts in the pack; any other
		// drag throws.
		handGestures() {
			let el = this.handEl, down = null;
			el.addEventListener( 'touchstart', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false } );
			el.addEventListener( 'pointerdown', (e) => {
				e.preventDefault(); e.stopPropagation();
				down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
			} );
			// Its moves and its up, wherever it goes (a touch's events stay with the hand; a mouse's don't).
			window.addEventListener( 'pointermove', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				this.dragHeld( down, e.clientX, e.clientY, e.pointerId );
			} );
			window.addEventListener( 'pointerup', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				e.preventDefault(); e.stopPropagation();
				let from = down, shown = this.dragFrom();
				down = null;
				this.dragHide();
				// A tap is Use mode on or off, an empty hand too (the bare hand, Hand); a drag needs something held.
				if( Math.hypot( e.clientX-from.x, e.clientY-from.y ) < 15 ) { this.setUse( !this.useMode ); return; }
				if( !this.held ) return;
				// The stow starts where what's held was drawn over the finger; a throw, from the body's
				// chest (throwFrom), the picture gone.
				if( this.dropsInPack( from, e.clientX, e.clientY ) ) this.toPack( shown );
				else this.throwAt( e.clientX, e.clientY );
			} );
			el.addEventListener( 'pointercancel', () => { down = null; this.dragHide(); } );
			// A drag from the pack whose place was remade meanwhile (showPack) never hears its own up:
			// its picture goes anyway. This runs after the place's and the hand's own ups, which read it first.
			let lost = (e) => { if( e.pointerId === this.dragId ) this.dragHide(); };
			window.addEventListener( 'pointerup', lost );
			window.addEventListener( 'pointercancel', lost );
		}
		// Whether a drag from the hand that began at from ({ x, y, t }), let go at x,y now, puts what's
		// held in the pack (toPack) rather than throwing it: within PackAngle of the way to the pack
		// (its icon, or, open, the square it would go to: packTarget), quick or let go on it.
		dropsInPack(from,x,y) {
			let dx = x - from.x, dy = y - from.y, dt = (performance.now() - from.t)/1000;
			let place = this.packPlace( this.held ), target = place === null || place == 'twice' ? this.menu.button : this.packTarget( place );
			let pack = target.getBoundingClientRect();
			let px = pack.left + pack.width/2 - from.x, py = pack.top + pack.height/2 - from.y;
			let cos = (dx*px + dy*py) / ( Math.hypot(dx,dy) * Math.hypot(px,py) );
			let onPack = target === this.menu.button ? x < pack.right + 20 && y < pack.bottom + 20 : this.packRoot.contains( document.elementFromPoint( x, y ) );
			return cos >= Math.cos( PackAngle*Math.PI/180 ) && ( dt <= PackFlick || onPack );
		}
		// A drag from the hand that began at from is at x,y (pointer id): what's held draws over the
		// finger (dragAt), as big as it would look lying where letting go there would throw it
		// (throwLanding, the throw's own ray), or DragSize while letting go would put it in the pack.
		dragHeld(from,x,y,id) {
			if( !this.held || Math.hypot( x-from.x, y-from.y ) < 15 ) { this.dragHide(); return; }	// a tap, so far (pointerup's)
			let px = this.dropsInPack( from, x, y ) ? DragSize : this.landingSize( x, y );
			this.dragAt( spriteOf(this.held.name), x, y, px, id );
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
			this.useMode = !!on;	// with nothing held, the bare hand (Hand)
			this.handEl.classList.toggle( 'use', this.useMode );
		}
		showHand() {
			let h = this.handLanding ? null : this.held;	// what flies to the hand shows when it lands
			this.handEl.style.backgroundImage = h ? 'url('+spriteURL(spriteOf(h.name))+')' : 'none';
			this.handEl.title = h ? h.name : '';
			this.handNum.textContent = h && h.count > 1 ? h.count : '';
			if( !this.held && this.handWasFull ) this.setUse(false);	// the last of what was held gone (spent, thrown, stowed): Use mode ends; tapped on while empty, it stays
			this.handWasFull = !!this.held;
		}
		// What status name is, now, for a tap on it.
		describe(name) {
			let clock = (s) => Math.floor(s/60)+':'+String( Math.floor(s%60) ).padStart(2,'0');
			if( name == 'hunger' ) return 'Hungry: your stomach is '+Math.ceil( this.stomach/StomachFull*100 )+'% full. Empty, you move at half speed. Tap the pack\'s food, then tap it again to eat.';
			if( name == 'air' ) return 'Out of breath: under water your air runs down. With none left, the current sweeps you downstream.';
			if( name == 'wet' ) return 'Wet: you dry off in '+clock(this.wet)+' out of the water.';
			let ill = this.ills[name], d = Diseases[name];
			if( !d ) throw new Error( 'Play.describe: no status "'+name+'"' );
			if( ill.onset > 0 ) return 'Bitten: '+d.title+' sets in in '+clock(ill.onset)+' unless you eat something first.';
			return d.title+': '+d.does+'. It passes in '+clock(ill.left)+', or when you eat your fill.';
		}
		// A disease caught (Diseases), unless one has it already.
		sicken(name) {
			let d = Diseases[name];
			if( !d ) throw new Error( 'Play.sicken: no disease "'+name+'" in Diseases' );
			if( this.ills[name] ) return;
			this.ills[name] = { onset: d.onset, left: d.lasts };
			this.notice( 'Bitten! Eat something within '+Math.round(d.onset/60)+' minutes, or '+d.title+' sets in' );
			this.save();
		}
		// Food eaten: any onset stops; a full stomach ends any disease (Ken: "for now").
		ate() {
			for( let name in this.ills ) {
				let ill = this.ills[name];
				if( ill.onset > 0 ) { delete this.ills[name]; this.notice( 'Eating stopped the '+Diseases[name].title ); }
				else if( this.stomach > StomachFull-1 ) { delete this.ills[name]; this.notice( 'Fed full, the '+Diseases[name].title+' is gone' ); }
			}
		}
		// A sound a monster makes, in the sound area at the top middle (Ken, 1 Dec 2026: "a sound
		// area, top center of screen"): the word, fading in a couple of seconds.
		sound(word) {
			if( this.elsewhere ) return;	// made in the area the player left (js/areas.js, stepPrevious): they aren't there to hear it
			if( !this.soundEl ) {
				this.soundEl = document.createElement('div');
				this.soundEl.id = 'playSounds';
				document.body.appendChild( this.soundEl );
			}
			let el = document.createElement('span');
			el.textContent = word+'!';
			this.soundEl.appendChild(el);
			el.animate( [ { opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 } ], { duration: 2000 } ).onfinish = () => el.remove();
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
		// monster's blow took (js/monsters.js, tap; index.html) names what it fell on too.
		nameAt(x,y) {
			let [o,d] = this.rayAt(x,y), far = 40;
			let hit = castRay( this.world, o, d, far ), time = performance.now()/1000;
			let near = this.thingOnRay( o, d, hit ? hit.t : far, time );
			this.tapName( o, d, hit, near, this.sunOnRay( o, d, near ? near.t : hit ? hit.t : far ), far );
		}
		// What a tap fell on, named at the top of the screen (debugName), one only, by what the ray from
		// o along d met before the block it hit (hit; none within far m): a monster, else a thing lying
		// about (near: thingOnRay) or the magic sun (sunT: sunOnRay), else the block, its type and where
		// (Ken, 3 Dec 2026: "I don't always know what an item or monster is. when I tap it let's put its
		// name up where the name of the block I just tapped to usually goes. monsters, before items,
		// before the block in priority order we only show one"). A monster is its kind, and its name if
		// it has one (none has yet: genuinely optional); a thing its name, and how many in a pile.
		// this.tapped keeps the words, for the Test Boxes.
		tapName(o,d,hit,near,sunT,far) {
			let m = this.monsters ? this.monsters.onRay( o, d, hit ? hit.t : far ) : null;	// none with ?monsters=0
			let t = near && near.thing;
			this.tapped = m ? ( m.m.name ? m.m.name+' the '+m.m.kind : m.m.kind )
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
		// The pack's page in the menu: food, gold and keys, each an icon with its count, then the slots.
		// Each (Ken, 1 Dec 2026): a swipe from it toward the hand, or a tap, takes it (one of a count)
		// into the hand, flying there, and what was held flies back into the pack (a swap); the place
		// what's held belongs to has a green rim; a tap on that place uses what's held (food: eats it).
		packElement() {
			let root = this.packRoot = document.createElement('div');
			root.className = 'pack';
			let counts = document.createElement('div');
			counts.className = 'packCounts';
			for( let [name,n] of [ ['food',this.food], ['gold',this.gold], ['key',this.keys] ] ) {
				let el = document.createElement('div');
				el.className = 'packCount';
				el.dataset.place = name;
				el.style.backgroundImage = 'url('+spriteURL(name)+')';
				el.title = name;
				el.innerHTML = '<span></span>';
				el.firstChild.textContent = n - ( this.landing[name] || 0 );	// what's still flying here, not yet
				this.packGestures( el, name );
				counts.appendChild(el);
			}
			let gear = document.createElement('button');
			gear.className = 'packGear';
			gear.textContent = '⚙';
			gear.title = 'settings';
			let go = (e) => { e.preventDefault(); e.stopPropagation(); this.menu.show('settings'); };	// js/settings.js
			gear.addEventListener( 'click', go );
			gear.addEventListener( 'touchstart', go, { passive: false } );
			counts.appendChild( this.lanternElement() );
			counts.appendChild(gear);
			root.appendChild(counts);
			let slots = document.createElement('div');
			slots.className = 'packSlots';
			this.slots.slice( 0, this.capacity() ).forEach( (t,i) => {
				let el = document.createElement('div');
				el.className = 'packSlot';
				el.dataset.place = i;
				if( t && !this.landing[i] ) {	// what's still flying here shows when it lands
					el.style.backgroundImage = 'url('+spriteURL(spriteOf(t.name))+')';
					el.title = t.name;
					if( t.count > 1 ) { el.innerHTML = '<span></span>'; el.firstChild.textContent = t.count; }
				}
				this.packGestures( el, i );
				slots.appendChild(el);
			} );
			root.appendChild(slots);
			return root;
		}
		// The lantern's own slot (Ken, 6 Dec 2026: "a dedicated item slot in the Pack"), after the keys:
		// the lantern always in it, a tap lighting it or putting it out (lit, its slot's rim gold). It
		// never goes to the hand, a slot or the world.
		lanternElement() {
			let el = document.createElement('div');
			el.className = 'packCount packLantern';
			el.dataset.place = 'lantern';
			let show = () => {
				el.style.backgroundImage = 'url('+spriteURL( this.lantern.lit ? 'lantern' : 'lanternUnlit' )+')';
				el.title = this.lantern.lit ? 'lantern, lit (tap to put it out)' : 'lantern, out (tap to light it)';
				el.classList.toggle( 'lit', this.lantern.lit );
			};
			show();
			let tap = (e) => { e.preventDefault(); e.stopPropagation(); this.lantern.lit = !this.lantern.lit; show(); this.save(); };
			el.addEventListener( 'touchstart', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false } );
			el.addEventListener( 'pointerup', tap );
			return el;
		}
		// The lantern's light, each frame: lit, carried at one's chest (LanternAt), block by block as one
		// moves, drawn by the shader (World.setLantern: no chunk is redrawn for it; design.md, "Light:
		// the flood, the chunk queue and the lantern"); out, or left in another area (through a gate),
		// taken away there. lanternBaked: baked into the flood instead (World.carryLight), as it was
		// first made: only for the Test Box that compares the two (lantern-compare).
		lanternFrame() {
			let w = this.world, b = this.body, baked = this.lanternBaked === true;
			if( this.lanternWorld && ( this.lanternWorld !== w || !this.lantern.lit || this.lanternWasBaked !== baked ) ) {
				if( this.lanternWasBaked ) this.lanternWorld.carryLight( null, null );
				else this.lanternWorld.setLantern( null, null );
				this.lanternWorld = null;
			}
			if( !this.lantern.lit ) return;
			let at = this.lanternCell;
			at[0] = Math.floor( b.pos.x ); at[1] = Math.floor( b.pos.y ); at[2] = Math.floor( b.pos.z + b.getEyeHeight()*LanternAt );
			if( !w.inside( at[0], at[1], at[2] ) ) throw new Error( 'Play: the player is at ('+at+'), outside the '+w.sx+'x'+w.sy+'x'+w.sz+' world, carrying the lantern' );
			if( baked ) w.carryLight( at, LanternLight );
			else w.setLantern( at, LanternLight );
			this.lanternWorld = w;
			this.lanternWasBaked = baked;
		}
		// A pack place's taps, swipes and drags: place is 'food', 'gold', 'key' or a slot's number.
		// A tap takes one into the hand (of a count, or of a slot's pile), or, on the place what's
		// held belongs to, uses it. A drag goes to the hand or into the world (packDrop): one of it,
		// or, after a finger rested on it PackHold unmoved, all of it, the place's rim then showing
		// (holdRim; Ken, 2 Dec 2026: "when we throw food for an animal, we need only one to be thrown.
		// so do b for now, and a long hold before a swipe moves them all"). A hold let go unmoved
		// takes all of it into the hand too (Ken, 2 Dec 2026, h3).
		packGestures(el,place) {
			el.classList.toggle( 'inHand', this.inHand(place) );
			let down = null;
			let there = () => typeof place == 'number' ? !!this.slots[place] : this[ place == 'key' ? 'keys' : place ] > 0;
			let hold = (d) => { clearTimeout( d.timer ); if( !d.long && !d.moved && there() ) { d.long = true; this.holdRim( el, true ); } };
			let end = (d) => { clearTimeout( d.timer ); this.holdRim( el, false ); };
			el.addEventListener( 'touchstart', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false } );
			el.addEventListener( 'pointerdown', (e) => {
				e.preventDefault(); e.stopPropagation();
				if( e.pointerType != 'touch' ) el.setPointerCapture( e.pointerId );	// a touch's events stay with it already; a mouse's must be held
				let d = down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, long: false, moved: false, timer: null, trail: [] };	// trail: its moves' { x, y, t }, the last PackFlingTime's (packDrop)
				d.timer = setTimeout( () => { if( down === d ) hold(d); }, PackHold*1000 );	// the rim shows while the finger still rests
			} );
			// While it's dragged, what's there draws over the finger (dragAt): DragSize across while
			// letting go would take it into the hand, else as big as it would look lying where it would
			// be thrown (landingSize).
			el.addEventListener( 'pointermove', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				let d = down, far = Math.hypot( e.clientX-d.x, e.clientY-d.y ) >= 15, now = performance.now();
				d.trail.push( { x: e.clientX, y: e.clientY, t: now } );
				while( d.trail.length > 1 && now - d.trail[1].t >= PackFlingTime*1000 ) d.trail.shift();	// the one before the window stays: where the finger was then
				if( !d.long && !d.moved ) {
					if( performance.now() - d.t >= PackHold*1000 ) hold(d);	// the clock says so too: a Test Box's game time runs ahead of the timer
					else if( far ) { d.moved = true; clearTimeout( d.timer ); }	// a quick drag: one
				}
				if( !there() || !far ) { this.dragHide(); return; }	// nothing to drag, or a tap so far
				let t = typeof place == 'number' ? this.slots[place] : null;
				let px = this.packDrop( d, e.clientX, e.clientY ) == 'world' ? this.landingSize( e.clientX, e.clientY ) : DragSize;
				this.dragAt( t ? spriteOf(t.name) : place, e.clientX, e.clientY, px, e.pointerId );
			} );
			el.addEventListener( 'pointerup', (e) => {
				if( !down || e.pointerId !== down.id ) return;
				e.preventDefault(); e.stopPropagation();
				let dx = e.clientX - down.x, dy = e.clientY - down.y, from = down, shown = this.dragFrom();
				down = null;
				if( !from.long && !from.moved && performance.now() - from.t >= PackHold*1000 ) hold(from);	// the clock, as pointermove's: a Test Box's game time runs ahead of the timer
				end( from );
				this.dragHide();
				// Let go where it was pressed: after a hold, all of it into the hand, as a hold then a
				// drag to the hand (Ken, 2 Dec 2026, h3: "yes"); else a tap.
				if( Math.hypot(dx,dy) < 15 ) {
					if( from.long ) this.takeFromPack( place, el, null, true );
					else if( this.inHand(place) ) this.useHeld(el);
					else this.takeFromPack(place,el);
					return;
				}
				let way = this.packDrop( from, e.clientX, e.clientY );
				if( way == 'hand' ) this.takeFromPack( place, el, shown, from.long );	// it flies to the hand from where it was drawn
				else if( way == 'world' ) this.throwFromPack( place, e.clientX, e.clientY, from.long );	// from the chest (throwFrom)
			} );
			el.addEventListener( 'pointercancel', () => { if( down ) end( down ); down = null; this.dragHide(); } );
		}
		// Where a drag from a pack place that began at from ({ x, y, t, trail }), let go at x,y now,
		// goes: 'hand' for a quick swipe within PackAngle of the way to the hand, the finger still
		// moving as it lets go (PackFling), wherever it's let go (Ken, 2 Dec 2026: "a swipe towards
		// the hand always goes to the hand"), or let go within the hand's box made generous
		// (HandDropScale, HandDropMargin); else null, let go on what the menu draws (MenuDrawn), and
		// it stays; else 'world', let go over the world, the menu's empty space too, to be thrown there.
		packDrop(from,x,y) {
			let hand = this.handEl.getBoundingClientRect(), now = performance.now();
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
			if( this.menu.isOpen() ) for( let el of this.menu.items.querySelectorAll( MenuDrawn ) ) if( on(el) ) return null;
			return 'world';
		}
		// A pack place's rim once a finger's hold on it registers (PackHold), or gone.
		holdRim(el,on) {
			el.style.borderColor = on ? HoldRim : '';
			el.style.boxShadow = on ? '0 0 12px '+HoldRim : '';
			el.style.transform = on ? 'scale(1.08)' : '';
		}
		// The pack's page again, if it's showing, after a change.
		showPack() {
			if( this.menu.isOpen() && this.menu.page == 'main' ) this.menu.show('main');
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
						this.stow( back, backTo );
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
			this.fly( spriteOf(this.held.name), shown || { x: r.left+r.width/2, y: r.top+r.height/2, scale: r.width/size }, hand, hand.width/size, landHand );
			if( back ) this.fly( spriteOf(back.name), { x: hand.left+hand.width/2, y: hand.top+hand.height/2, scale: hand.width/size }, this.packTarget( backTo[0][0] ).getBoundingClientRect(), 1, landBack );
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
		// A tap on the place what's held belongs to: it's used. Food is eaten, and another from the
		// pack, if any, takes its place in the hand, so taps go on eating; a thing with a use (Uses)
		// is Use mode, the menu closed; others say what they do.
		useHeld(el) {
			let h = this.held;
			if( h.name == 'food' ) {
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
				return;
			}
			if( Uses[h.name] ) { this.menu.close(); this.setUse(true); this.notice( 'Tap what to use the '+h.name+' on' ); return; }
			if( Treasures[h.name] ) { this.notice( 'The '+h.name+': '+Treasures[h.name].says ); return; }
			if( SunModels[h.name] ) { this.notice( 'The '+h.name+', '+SunModels[h.name].says+': put it down under a high ceiling and it hangs there, hoisted by day' ); return; }
			if( h.name == 'key' ) { this.notice( 'A key opens a locked door: tap the door' ); return; }
			this.notice( 'The '+h.name+' has no use of its own' );
		}
		// Where all of thing t would go in the pack: [ [place, how many] ... ],
		// each place 'food', 'gold', 'key' or a slot's number; null if there's no room for all of it
		// (none goes, then), 'twice' for a second bag. A thing that piles (PileMax) goes onto the piles
		// of it in the slots first, each up to its limit (Ken, 2 Dec 2026: "piled up to 20"), then into
		// free slots, the one it was last kept in first, a full pile each.
		packPlan(t) {
			if( t.name == 'gold' ) return [ [ 'gold', t.count ] ];
			if( t.name == 'key' ) return [ [ 'key', t.count ] ];
			if( t.name == 'food' ) return this.food + t.count <= FoodMax ? [ [ 'food', t.count ] ] : null;
			if( Bags[t.name] && this.carried().some( s => s !== t && s.name == t.name ) ) return 'twice';	// one of each bag, in the hand or the pack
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
		// Where thing t would go first in the pack (packPlan): a place, or null or 'twice'.
		packPlace(t) {
			let plan = this.packPlan( t );
			return plan === null || plan == 'twice' ? plan : plan[0][0];
		}
		// Why a thing can't go in the pack (packPlan's null or 'twice').
		noRoom(t,place) {
			if( place == 'twice' ) return 'You carry a '+t.name+' already: one at most';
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
			}
		}
		// What's held, into the pack: it flies there, from the hand, or from shown (fly's from: where
		// a drag drew it, dragFrom).
		toPack(shown) {
			let t = this.held, plan = this.packPlan(t);
			if( plan === null || plan == 'twice' ) { this.notice( this.noRoom(t,plan) ); return; }
			let hand = this.handEl.getBoundingClientRect(), to = this.packTarget( plan[0][0] );
			this.held = null;
			this.showHand();
			this.stow( t, plan );
			this.save();
			let landed = this.landPlan( plan );
			this.showPack();
			this.fly( spriteOf(t.name), shown || { x: hand.left+hand.width/2, y: hand.top+hand.height/2, scale: 1 }, to.getBoundingClientRect(), to === this.menu.button ? 0.6 : 1, landed );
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
			if( back ) this.stow( back, plan );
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
			if( back ) this.stow( back, plan );
			t.count -= 1;
			this.held = this.thing( t.name, 1, null, i );
			return { backTo: plan };
		}
		// Pack place place's thing thrown to where the screen point x,y shows (throwLanding), from the
		// body's chest (throwFrom), as the hand's throw: one of a count or a slot's pile, or, all, the
		// whole count or pile (a hold first, packGestures; Ken, 2 Dec 2026: "pack drags can drop in
		// the world as well").
		throwFromPack(place,x,y,all) {
			let p = this.throwLanding(x,y), t;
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
			this.launch( t, p );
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
			if( t.flight ) {
				let p = this.flying( t.flight, time );
				if( p ) return p;
				t.flight = null;	// landed
			}
			return [ t.at[0], t.at[1], t.at[2] + ThingHover + ThingSize/2 + ThingBob*Math.sin( time*2 + t.phase ) ];
		}
		// How big a thing draws now, m across: ThingSize lying about; thrown, ThrowStartScale of it
		// as it leaves the chest, growing evenly with the arc's time to ThingSize as the arc ends,
		// and so through any drop after a wall (Ken, 2 Dec 2026, h1 b), so it lands with no pop.
		sizeOf(t,time) {
			let f = t.flight;
			if( !f ) return ThingSize;
			// A throw stopped as it left (a wall at the chest: no time in the air) has nothing to grow over.
			let k = f.seconds > 0 ? Math.min( 1, Math.max( 0, (time - f.t0)/f.seconds ) ) : 1;
			return ThingSize * ( ThrowStartScale + (1-ThrowStartScale)*k );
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
		tap(x,y) {
			let [o,d] = this.rayAt(x,y);
			this.tapAt = [x,y];		// where a leap that can't go shows its miss (leapToward)
			if( this.useMode ) { this.use(o,d,x,y); return; }
			let far = 40;
			let hit = castRay( this.world, o, d, far );
			let time = performance.now()/1000;
			let near = this.thingOnRay( o, d, hit ? hit.t : far, time );
			let sunT = this.sunOnRay( o, d, near ? near.t : hit ? hit.t : far );
			this.tapName( o, d, hit, near, sunT, far );
			// The magic sun hanging here (js/sun.js): within reach, or from its hoist's foot whatever
			// its height, taken (takeSun); else a leap toward its foot.
			if( sunT !== null ) {
				let s = this.sun, b = this.body;
				if( sunT <= Reach || Math.hypot( s.x - b.pos.x, s.y - b.pos.y ) <= SunHoistFoot ) this.takeSun();
				else this.leapToward( [ s.x - b.pos.x, s.y - b.pos.y, 0 ] );
				return;
			}
			if( near ) {
				if( near.t <= Reach ) this.take( near.thing, time );
				else this.leapToThing( near.thing );
				return;
			}
			if( hit && this.isContainer(hit.block) ) {
				if( hit.t <= Reach ) this.open( hit );
				else this.leapBeside( hit.x, hit.y, hit.z );
				return;
			}
			if( hit && hit.block.bones ) {	// a bone pile, a niche's bones or skull (js/dataBlocks.js, bones)
				if( hit.t <= Reach ) this.search( hit );
				else this.leapBeside( hit.x, hit.y, hit.z );
				return;
			}
			if( hit && hit.block.door ) {
				if( hit.t <= Reach ) this.unlock( hit );
				else this.leapToward( d );
				return;
			}
			// A trap's part a tap works on (js/traps.js, tappable): a fireball shooter's nozzle or a
			// wall spear's holed wall, to plug it with what's held or take a plug back. Holding what
			// plugs nothing (gold), it isn't the trap's: the tap goes on as on any wall.
			if( !this.traps ) throw new Error( 'Play.tap: no traps: new Traps( world, playerBody, monsters, play ) sets play.traps (js/traps.js); index.html and tools/box.js make one after Play' );
			let trap = hit && this.traps.tappable( hit.x, hit.y, hit.z );
			if( trap ) {
				if( hit.t <= Reach ) this.traps.tap( trap, along( o, d, hit.t ) );
				else this.leapToward( d );
				return;
			}
			// A climbable wall's face (by tap, js/body.js, climbByTap; Ken, 2 Dec 2026): within reach,
			// one takes hold of it at once; out of reach, the leap toward it below takes hold on arrival.
			if( hit && hit.n && hit.n[2] == 0 && this.body.climbByTap && this.body.takeHoldTapped( hit.x, hit.y, hit.z, { x: -hit.n[0], y: -hit.n[1] } ) ) return;
			// The top of the block one stands on: a step to its edge the way one faces, not a leap.
			if( hit && hit.n && hit.n[2] == 1 && this.onOwnBlock( hit ) ) {
				let to = this.body.edgeOf( hit.x, hit.y );
				this.body.slideTo( to.x, to.y );
				return;
			}
			if( hit && hit.n && hit.n[2] == 1 && this.leapOnto( along(o,d,hit.t) ) ) return;
			this.leapToward( d );
		}
		// Whether block hit is the one the body stands on, on the ground: under its middle, its top at its feet.
		onOwnBlock(hit) {
			let b = this.body;
			if( !b.onGround || b.climb || b.inFluid || b.collide === false ) return false;
			return hit.x == Math.floor(b.pos.x) && hit.y == Math.floor(b.pos.y) && hit.z == Math.floor( b.pos.z + 0.01 ) - 1;
		}
		sackHasFood(hit) {
			let g = this.carving.grid;
			return CarveParts.hash100( hit.x+g.x0, hit.y+g.y0, hit.z+g.z0+7919 ) < SackFood;
		}
		// Whether the crate at world block x,y,z holds dead flesh (CrateFlesh), the same crate the same
		// each game, by where it stands; a ghoul smells it there (js/monsters.js).
		crateHasFlesh(x,y,z) {
			let g = this.carving.grid, key = (x+g.x0)+','+(y+g.y0)+','+(z+g.z0);
			if( this.carving.fleshIn && key in this.carving.fleshIn ) return this.carving.fleshIn[key];	// a Test Box says (js/box.js)
			return CarveParts.hash100( x+g.x0, y+g.y0, z+g.z0+15485 ) < CrateFlesh;
		}
		// What the chest hit holds (Containers): its treasure (chestTreasures), or, past them, its level's gold.
		chestHolds(hit) {
			let g = this.carving.grid, name = this.treasureAt[ (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+g.z0) ];
			if( !name ) throw new Error( 'Play: a chest at ('+hit.x+','+hit.y+','+hit.z+') that the carving didn\'t make (chestTreasures)' );
			return this.thing( name, name == 'gold' ? this.levelOf(hit.z) : 1 );
		}
		// A bone pile searched (Ken, 1 Dec 2026): the level's gold half the time (BoneGold), the same
		// pile the same each game, or always, one a skeleton was laid back down as (lay), picked up
		// (pickUp); once only. A ghoul or skeleton that sees it is angered (js/monsters.js, disturbed).
		search(hit) {
			let g = this.carving.grid, key = (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+g.z0);
			if( this.searched[key] ) { this.notice( 'You searched these bones already' ); return; }
			this.searched[key] = true;
			if( this.monsters ) this.monsters.disturbed( [ hit.x+0.5, hit.y+0.5, hit.z ] );	// none with ?monsters=0
			// Searched, the bones are gone, scattered (Ken, 2 Dec 2026: "it vanishes once you search it").
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
			if( !this.laid[key] && CarveParts.hash100( hit.x+g.x0, hit.y+g.y0, hit.z+g.z0+32452 ) >= BoneGold ) { this.notice( 'Nothing but bones' ); return; }
			let t = this.thing( 'gold', this.levelOf(hit.z) );
			this.pickUp( t, [ hit.x+0.5, hit.y+0.5, hit.z+0.3 ], () => this.notice( '+'+t.count+' gold, among the bones' ) );	// gold always has room
		}
		// A skeleton laid back down (js/monsters.js, lay): a bone pile at world block at, sure to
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
			let why = this.noRoomFor(t);
			if( why ) { this.notice( why ); return; }
			let from = this.middle(t,time), n = this.fits(t);
			if( n < t.count ) {
				let part = this.thing( t.name, n, null, t.slot );
				t.count -= n;
				this.pickUp( part, from, () => this.notice( 'Took '+n+' '+t.name+'; no room for the other '+t.count ) );
				return;
			}
			this.things.splice( this.things.indexOf(t), 1 );
			if( t.place ) { this.unplaceSun( t.place ); t.place = null; }	// a sun that lay dark (hang)
			this.pickUp( t, from );
		}
		// Thing t, picked up from world point from (Ken, 2 Dec 2026: "picking up any countable thing
		// while holding that thing simply increases the count in hand of that thing. while holding
		// any thing, picking up a new thing causes that new thing to go into the pack, and it animates
		// appropriately: flying to the pack icons if pack closed, or to the slot in the pack if pack
		// open"). With the hand empty, into the hand, flying there. Holding a pile of the same thing,
		// onto that pile as far as it piles (pileMax: a Countable thing without end; Ken, 2 Dec 2026:
		// bone meal to 20, dead flesh to 5, sacks and tools never); nothing flies. What's left, or all
		// of it holding anything else, into the pack (packPlan: onto its piles there, then free slots),
		// flying from where it was to its place there (packTarget: its square while the pack is open,
		// else the pack's icon), its count or slot showing only when it lands (land). done(), if
		// given, once it's there. The caller has made sure there's room for all of t (fits).
		pickUp(t,from,done) {
			let h = this.held;
			let there = () => { this.showHand(); if( done ) done(); };
			t.at = null;
			if( !h ) {
				this.held = t;
				this.save();
				this.flyToHand( spriteOf(t.name), from, there );
				return;
			}
			let onHand = this.handRoom(t);
			h.count += onHand;
			if( onHand == t.count ) {
				this.save();
				there();
				return;
			}
			t.count -= onHand;
			let plan = this.packPlan(t);
			if( plan === null || plan == 'twice' ) throw new Error( 'Play.pickUp: no room in the pack for a '+t.name+' ('+this.noRoom(t,plan)+'); its caller picks up only what fits' );
			this.stow( t, plan );
			this.save();
			let landed = this.landPlan( plan ), to = this.packTarget( plan[0][0] );
			this.showPack();
			if( onHand ) this.showHand();
			this.fly( spriteOf(t.name), this.flyFrom(from), to.getBoundingClientRect(), to === this.menu.button ? 0.6 : 1, () => { landed(); if( done ) done(); } );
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
			if( !this.held ) return t.count;
			return Math.min( t.count, this.handRoom(t) + this.packRoom(t) );
		}
		// How many of thing t the pack has room for (packPlan's room): gold and keys without end; food
		// to FoodMax; a bag none while one is carried; else what its piles there lack of their limit
		// (pileMax) and a full pile in each free slot.
		packRoom(t) {
			if( t.name == 'gold' || t.name == 'key' ) return Infinity;
			if( t.name == 'food' ) return Math.max( 0, FoodMax - this.food );
			if( Bags[t.name] && this.carried().some( s => s !== t && s.name == t.name ) ) return 0;
			let cap = this.capacity(), max = pileMax(t.name), n = 0;
			for( let i=0 ; i<cap ; ++i ) {
				let s = this.slots[i];
				n += !s ? max : s.name == t.name ? Math.max( 0, max - s.count ) : 0;
			}
			return n;
		}
		// Thing t, lying about, gone (a monster ate it: js/monsters.js).
		gone(t) {
			let i = this.things.indexOf(t);
			if( i < 0 ) throw new Error( 'Play.gone: a '+t.name+' that isn\'t lying about' );
			this.things.splice( i, 1 );
		}
		// Thing t lying at at (none: nothing). A sun (SunModels) hangs there once it lands (hang).
		putDown(t,at) {
			if( !t ) return;
			t.at = at;
			if( SunModels[t.name] ) t.hang = true;
			this.things.push(t);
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
		stick(t,c,turn,size) {
			t.stuck = { c: c, turn: turn, size: size };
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
		// carrying a sack, one is opened and left.
		open(hit) {
			let c = Containers[hit.block.id];
			if( !c ) throw new Error( 'Play.open: a '+hit.block.id+', which isn\'t one of the Containers (js/play.js)' );
			let g = this.carving.grid, key = (hit.x+g.x0)+','+(hit.y+g.y0)+','+(hit.z+g.z0);
			if( this.emptied[key] ) { this.notice( 'The '+c.name+' is empty' ); return; }
			let food = !!c.food && c.food( this, hit );
			let t = c.holds( this, hit );
			if( t ) {
				let why = this.noRoomFor(t);
				if( why ) { this.notice( why ); return; }	// it stays shut till there's room
			}
			if( food && this.food < FoodMax ) this.food += 1;
			if( c.vanishes ) this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
			else this.emptied[key] = true;
			let left = t ? t.count - this.fits(t) : 0;
			if( left ) {
				// What has no room lies where the container stood: on the floor it stood on, or on it,
				// one that stays.
				let rest = this.thing( t.name, left, null, t.slot );
				t.count -= left;
				this.putDown( rest, c.vanishes ? this.fall( [ hit.x+0.5, hit.y+0.5, hit.z+0.01 ] ) : [ hit.x+0.5, hit.y+0.5, hit.z+hit.block.indent[1] ] );
			}
			if( !t ) {
				this.notice( food ? '+1 food, from a '+c.name+( c.none ? ' ('+c.none+')' : '' ) : 'The '+c.name+' is empty' );	// none: why it gave nothing else, if it says
				this.save();
				this.showPack();
				return;
			}
			let says = Treasures[t.name] ? 'A '+t.name+': '+Treasures[t.name].says : t.name == 'sack' ? 'A sack: kept in the pack, 2 more slots (net 1)'+( food ? ', and +1 food in it' : '' ) : '+'+t.count+' '+t.name+( left ? '; no room for the other '+left+', left on the floor' : '' );
			this.pickUp( t, [ hit.x+0.5, hit.y+0.5, hit.z+0.5 ], () => this.notice( says ) );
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
				if( hit.block.swung ) {
					let who = this.shut( hit.x, hit.y, hit.z );
					this.notice( who ? 'The portcullis won\'t drop: '+( who == 'you' ? 'you\'re' : who+' is' )+' under it' : 'The portcullis drops' );
					return;
				}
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
		// Swings open the plain door whose block is at world x,y,z, shut (the player's tap, a monster
		// reaching it: js/monsters.js, move): every shut plain door block touching it. Each turns
		// edge-on against the jamb on one side of its column, across the way through (OPEN_DOOR_<side>:
		// the low side's if it's a wall, else the high side's); a column with no wall either side (the
		// middle of a door 3 wide) opens to air. A portcullis there lifts instead (lift), as one reaching
		// it can't tell them apart (js/monsters.js, move; js/walkTest.js).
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
			let hw = this.body.halfWidth();	// a monster's body's is the same (js/body.js, Physics.halfWidth)
			let inIt = (p,h) => rec.cells.some( ([cx,cy,cz]) => p.x+hw > cx && p.x-hw < cx+1 && p.y+hw > cy && p.y-hw < cy+1 && p.z+h > cz && p.z < cz+1 );
			if( inIt( this.body.pos, this.body.getHeadHeight() ) ) return 'you';
			if( this.monsters ) for( let m of this.monsters.list ) if( !m.dead && inIt( m.pos, m.body.getHeadHeight() ) ) return 'a '+m.kind;	// none with ?monsters=0
			// A portcullis (up: only one up is in swungDoors) drops: solid at once, its blocks its own as it lands (frame).
			let p = rec.portcullis;
			if( p ) { p.state = 'dropping'; p.at = performance.now()/1000; }
			for( let [cx,cy,cz,b] of rec.cells ) {
				this.world.setBlock( cx, cy, cz, p ? BlockType.PORTCULLIS_MOVING : b );
				delete this.swungDoors[ cx+','+cy+','+cz ];
			}
			return null;
		}
		// Lifts the portcullis whose block is at world x,y,z, shut (a tap, or one with hands reaching
		// it: swingOpen): every shut portcullis block touching it. Its blocks leave the grid, solid and
		// unseen while it rises (PORTCULLIS_MOVING), and it is drawn apart, rising PortcullisLift
		// (Renderer's drawShapes); up, the doorway is open (frame: up). One moving, rising or
		// dropping, is left to finish: nothing happens now (one with hands tries again as it comes).
		lift(x,y,z) {
			let w = this.world, cells = [], todo = [ [x,y,z] ], seen = {};
			let b0 = w.getBlock(x,y,z);
			if( !b0.portcullis || b0.swung ) throw new Error( 'Play.lift: no shut portcullis at ('+x+','+y+','+z+'), but '+b0.id );
			if( b0.moving ) return;
			while( todo.length ) {
				let [cx,cy,cz] = todo.pop(), k = cx+','+cy+','+cz, b = w.getBlock(cx,cy,cz);
				if( seen[k] || !b.portcullis || b.swung || b.moving ) continue;
				seen[k] = true;
				cells.push( [ cx, cy, cz, b ] );
				todo.push( [cx+1,cy,cz], [cx-1,cy,cz], [cx,cy+1,cz], [cx,cy-1,cz], [cx,cy,cz+1], [cx,cy,cz-1] );
			}
			for( let [cx,cy,cz,b] of cells ) if( !BlockType[ 'PORTCULLIS_UP_'+b.across ] ) throw new Error( 'Play.lift: no block PORTCULLIS_UP_'+b.across+' for '+b.id+' (js/dataBlocks.js: across is X or Y)' );
			for( let [cx,cy,cz] of cells ) w.setBlock( cx, cy, cz, BlockType.PORTCULLIS_MOVING );
			this.portcullises.push( { cells: cells, portcullis: { state: 'rising', at: performance.now()/1000, drawn: null } } );
		}
		// The portcullis of rec, risen: its doorway open, each column's top PORTCULLIS_UP_<across>,
		// where its points hang, a tap there dropping it (swing, shut), the rest air; in swungDoors,
		// as an open plain door, so a ghoul through it drops it behind it (js/monsters.js, closeBehind).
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
		// plinth); else onto where it lies.
		leapToThing(t) {
			let x = Math.floor(t.at[0]), y = Math.floor(t.at[1]), z = Math.floor(t.at[2]);
			let on = this.world.getBlock(x,y,z);	// a block lower than a whole one, under it in its own cell
			if( !on.passable && !on.isFluid ) { this.leapBeside(x,y,z); return; }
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
		// Use mode: the held thing on what the ray hits.
		use(o,d,x,y) {
			let t = this.held || Hand, u = Uses[t.name];
			if( !u ) { this.miss(x,y); this.notice( t === Hand ? 'Your hand does nothing to that, yet' : 'A '+t.name+' does nothing to that, yet' ); return; }
			let hit = castRay( this.world, o, d, 40 );
			if( !hit ) { this.miss(x,y); return; }
			let b = this.body, fx = Math.floor(b.pos.x), fy = Math.floor(b.pos.y), fz = Math.floor(b.pos.z);
			let within = Math.abs(hit.x-fx) <= u.reach && Math.abs(hit.y-fy) <= u.reach && hit.z >= fz-u.reach && hit.z <= fz+1+u.reach;
			// Bone meal (Ken, 3 Dec 2026: "tapping for moss also works, but those are taps on certain
			// blocks only. otherwise tapping makes a dot on the wall"): on a block it can grow moss on,
			// within reach, it grows it (grow); anywhere else on a floor or wall within the pen's
			// reach, a dot of chalk (js/floorPaint.js, dot); else, as below, it says why not.
			if( u.act == 'grow' && !( within && this.canGrow( hit ) ) && this.paint.dot( o, d ) ) return;
			if( !within ) { this.miss(x,y); this.notice( 'Too far' ); return; }
			if( u.on && !u.on(hit.block) ) { this.miss(x,y); this.notice( 'A '+t.name+' can only '+u.what ); return; }
			this[u.act]( hit, x, y );
		}
		// A pickaxe on dirt: it's gone.
		dig(hit) {
			this.world.setBlock( hit.x, hit.y, hit.z, BlockType.AIR );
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
		throwLanding(x,y) {
			let [o,d] = this.rayAt(x,y);
			let hit = castRay( this.world, o, d, ThrowReach );
			return hit && hit.n && hit.n[2] == 1 ? along( o, d, hit.t ) : this.fall( along( o, d, hit ? Math.max( 0, hit.t-0.1 ) : ThrowReach ) );
		}
		// Throws what's held to where the screen point x,y shows (throwLanding), from the body's
		// chest (launch).
		throwAt(x,y) {
			let p = this.throwLanding(x,y);
			let t = this.held;
			this.held = null;
			this.showHand();
			this.launch( t, p );
		}
		// Thing t thrown to come to rest at p (throwLanding): it leaves the body's chest (throwFrom)
		// and arcs there (arc), lying about once it lands.
		launch(t,p) {
			t.flight = this.arc( this.throwFrom(p), p, performance.now()/1000 );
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
			let t = s.t, now = performance.now()/1000, f = t.flight;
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
			let near = castRay( this.world, c, u, ThrowAhead );
			return along( c, u, near ? Math.max( 0, near.t-0.1 ) : ThrowAhead );
		}
		// A throw's flight (Ken, 30 Nov 2026: "make the thrown object travel in an arc"): from the
		// point from to a thing's middle resting at rest, up and down, its top under any ceiling.
		// Where it meets a block on the way, it stops and drops from there. Starts at time t0 (s).
		arc(from,rest,t0) {
			let mid = (r) => [ r[0], r[1], r[2] + ThingHover + ThingSize/2 ];
			let to = mid(rest);
			let dist = Math.hypot( to[0]-from[0], to[1]-from[1], to[2]-from[2] );
			let h = ThrowRise[0] + ThrowRise[1]*dist;
			let m = along( from, [ (to[0]-from[0])/2, (to[1]-from[1])/2, (to[2]-from[2])/2 ], 1 );
			let ceiling = castRay( this.world, m, [0,0,1], h+ThingSize );
			if( ceiling ) h = Math.max( 0, Math.min( h, ceiling.t - ThingSize ) );
			let f = { from: from, to: to, h: h, s1: 1, t0: t0, rest: rest, drop: null };
			let prev = from;
			for( let k=1 ; k<=ThrowSteps ; ++k ) {
				let p = this.arcAt( f, k/ThrowSteps );
				let seg = [ p[0]-prev[0], p[1]-prev[1], p[2]-prev[2] ], len = Math.hypot( ...seg );
				let hit = len > 0 ? castRay( this.world, prev, seg.map( v => v/len ), len ) : null;
				if( hit ) {
					let stop = along( prev, seg.map( v => v/len ), Math.max( 0, hit.t-0.05 ) );
					f.s1 = (k-1 + Math.max( 0, hit.t-0.05 )/len) / ThrowSteps;
					f.rest = hit.n && hit.n[2] == 1 ? along( prev, seg.map( v => v/len ), hit.t ) : this.fall( stop );
					f.drop = stop;
					break;
				}
				prev = p;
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
			let end = f.drop, r = f.rest, z = r[2] + ThingHover + ThingSize/2;	// past the arc, not landed: dropping from where a wall stopped it
			let fallen = (u - f.seconds) / ThrowDrop;
			return [ end[0] + (r[0]-end[0])*fallen, end[1] + (r[1]-end[1])*fallen, end[2] + (z-end[2])*fallen ];
		}
		// Whether a throw's flight f is over at time: its arc done, and any drop after a wall.
		landed(f,time) {
			let u = time - f.t0;
			return u >= f.seconds && ( !f.drop || (u - f.seconds)/ThrowDrop >= 1 );
		}
		// Where something let go at p comes to rest: on the first thing below that one can't walk
		// through (it sinks through water).
		fall(p) {
			let free = (x,y,z) => { let k = this.world.getBlock(x,y,z); return k.passable || k.isFluid; };
			let x = Math.floor(p[0]), y = Math.floor(p[1]), z = Math.floor(p[2]);
			if( !free(x,y,z) ) throw new Error( 'Play: a thrown thing came to rest inside '+this.world.getBlock(x,y,z).id+' at '+x+','+y+','+z );
			while( free(x,y,z-1) ) {
				z -= 1;
				if( z < 0 ) throw new Error( 'Play: a thrown thing fell out of the world at '+x+','+y+': nothing below to land on' );
			}
			return [ p[0], p[1], z-1+this.world.getBlock(x,y,z-1).indent[1] ];
		}

		// ---------- each frame ----------
		// Hunger, wet, the pace they set, and the things to draw.
		frame() {
			let now = performance.now()/1000;
			let dt = this.lastFrame === null ? 0 : Math.min( now - this.lastFrame, MaxStep );
			this.lastFrame = now;
			// The game's clock (js/clock.js), everywhere; a town's sun goes by it (js/sun.js).
			clock.advance( dt );
			let minute = clock.time*60;
			if( Math.floor( minute ) !== this.timeShown ) { this.timeShown = Math.floor( minute ); this.timeEl.textContent = clock.text(); }
			this.areaFrame( now );	// its sun, portcullises, throws landing
			this.lanternFrame();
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
			// A town's gates (js/town.js, gatesPlace): near one, a notice says where it leads; into its
			// blue teleporter, and one goes to its dungeon (js/areas.js, throughGate), made the first time.
			let town = this.carving.town;
			// A dungeon's way to town (js/carve.js, cutTownDoor; Ken, 3 Dec 2026: "each dungeon's entry room
			// has such a teleporter set into its wall, returning player to that spot in town"): into its
			// blue teleporter, and one is back on the town spot (toTown; js/areas.js).
			if( !town && ( feet === BlockType.TELEPORTER_BLUE || chest === BlockType.TELEPORTER_BLUE ) ) {
				this.toTown();
				return;		// another area now: the next frame plays it
			}
			if( town ) {
				if( feet === BlockType.TELEPORTER_BLUE || chest === BlockType.TELEPORTER_BLUE ) {
					let z = Math.floor( b.pos.z ) + ( feet === BlockType.TELEPORTER_BLUE ? 0 : 1 );
					let gate = town.gateAt( Math.floor(b.pos.x), Math.floor(b.pos.y), z );
					if( !gate ) throw new Error( 'Play: a blue teleporter at ('+Math.floor(b.pos.x)+','+Math.floor(b.pos.y)+','+z+') is none of the town\'s gates (js/town.js, gatesPlace)' );
					if( !this.areas ) throw new Error( 'Play: into the '+gate.plan+' gate, but there are no areas (js/areas.js) to go to it by' );
					this.areas.throughGate( gate );
					return;		// another area now: the next frame plays it
				}
				let near = null;
				for( let gate of town.gates ) {
					let [fx,fy] = this.carving.worldPos( gate.front );
					if( Math.hypot( b.pos.x - fx - 0.5, b.pos.y - fy - 0.5 ) <= GateNear ) near = gate;
				}
				// Else a building's doorway or a stand-in (js/town.js, signNear): what it is.
				if( !near ) near = town.signNear( b.pos.x, b.pos.y );
				if( near !== this.gateTold ) {
					this.gateTold = near;
					if( near ) this.notice( near.plan ? 'A blue teleporter to the '+near.plan : near.text );
				}
			}
			this.wet = feet.isFluid ? WetFor : Math.max( 0, this.wet - dt );
			b.pace = this.stomach <= 0 ? HungryPace : 1;
			// What the treasures carried do (Treasures), and breath under water.
			let perks = { swimAsWalk: false, climbAny: false, leapMore: 0, sprintMore: 0, breathTimes: 1, crawlAs: 0, darkSight: 0 };
			for( let t of this.carried() ) {
				let tr = Treasures[t.name];
				if( tr && tr.perk ) perks[tr.perk] = tr.value === undefined ? true : tr.value;
			}
			let airFor = AirFor * perks.breathTimes;
			let under = this.world.getBlock( Math.floor(b.pos.x), Math.floor(b.pos.y), Math.floor(b.pos.z + b.getEyeHeight()) ).isFluid;
			this.air = under ? Math.max( 0, this.air - dt ) : Math.min( airFor, this.air + dt*airFor/AirBack );
			b.perks = perks;
			this.render.darkSight = perks.darkSight;	// a golden owl: the dark round one seen (js/render.js)
			b.swept = this.air <= 0;	// no headway upstream then (js/body.js; Ken: "when it runs out one is swept downstream")
			this.showStatus( 'air', this.air < airFor, Math.round( this.air/airFor*360 ) );
			let full = this.stomach / StomachFull;
			this.showStatus( 'hunger', full <= HungryBelow, full <= 0 ? 'X' : Math.ceil(full*100)+'%' );
			this.showStatus( 'wet', this.wet > 0, Math.round( this.wet/WetFor*360 ) );
			// Diseases: the onset, then the disease, each counting down; meanwhile leaps go awry.
			b.awry = 0;
			for( let name in Diseases ) {
				let ill = this.ills[name], d = Diseases[name];
				if( ill ) {
					if( ill.onset > 0 ) {
						ill.onset -= dt;
						if( ill.onset <= 0 ) { ill.onset = 0; this.notice( d.title+' sets in: '+d.does ); }
					}
					else if( ( ill.left -= dt ) <= 0 ) { delete this.ills[name]; ill = null; this.notice( 'The '+d.title+' has passed' ); }
				}
				if( ill && !ill.onset ) b.awry = Math.max( b.awry, d.awry || 0 );
				this.statuses[name].el.classList.toggle( 'onset', !!( ill && ill.onset > 0 ) );
				this.showStatus( name, !!ill, ill ? Math.round( ( ill.onset > 0 ? ill.onset/d.onset : ill.left/d.lasts )*360 ) : 0 );
			}
			if( b.leap && b.leap.awry && !b.leap.told ) { b.leap.told = true; this.notice( 'Your leap goes awry' ); }
			// Saved now and then too, so a closed tab loses little hunger.
			if( !this.nextSave || now > this.nextSave ) { this.nextSave = now + 10; if( dt > 0 ) this.save(); }
			// The things to draw: each spinning, bobbing, lit by the light where it is (the flood's and the
			// lantern's: World.levelAtIndex), and by a town's
			// magic sun (Ken, 3 Dec 2026, s3; js/sun.js, towardAt: as on a face turned to it), added
			// before the brightness curve as on the blocks.
			let W = this.world, list = this.drawList, sun = this.sun, sc = SunColor;
			if( sun && sun.world !== this.world ) throw new Error( 'Play.frame: the sun (play.sun) is another area\'s; Play.areaNew and areaEnter swap it with the area' );
			list.length = 0;
			for( let t of this.things ) {
				let c = this.middle(t,now);
				let i = this.world.index( Math.floor(c[0]), Math.floor(c[1]), Math.floor(c[2]) );
				let u = sun ? sun.towardAt( c[0], c[1], c[2] ) : 0;
				list.push( { sprite: spriteOf(t.name), c: c, size: this.sizeOf(t,now), turn: now*(t.flight ? 9 : 1.6) + t.phase, light: [ lightAt(W.levelAtIndex(0,i)) + u*sc[0], lightAt(W.levelAtIndex(1,i)) + u*sc[1], lightAt(W.levelAtIndex(2,i)) + u*sc[2] ] } );
			}
			// And the things stuck fast (stick), still, lit by the light where their middle is.
			for( let t of this.stuck ) {
				let s = t.stuck, c = s.c;
				let i = this.world.index( Math.floor(c[0]), Math.floor(c[1]), Math.floor(c[2]) );
				let u = sun ? sun.towardAt( c[0], c[1], c[2] ) : 0;
				list.push( { sprite: spriteOf(t.name), c: c, size: s.size, turn: s.turn, light: [ lightAt(W.levelAtIndex(0,i)) + u*sc[0], lightAt(W.levelAtIndex(1,i)) + u*sc[1], lightAt(W.levelAtIndex(2,i)) + u*sc[2] ] } );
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
		Treasures: Treasures,	// the wall spear's button weighs the golden ones (js/traps.js)
		Things: Things,			// the traps say which plug their holes (js/traps.js, Plugs)
		Containers: Containers,	// a Test Box may fill one with more than fits (js/boxes.js, partial)
	};
});
