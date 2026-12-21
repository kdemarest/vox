Module.add( 'blocks', function() {


// ==========================================
// Block types
//
// This file contains all available block types and their properties.
// ==========================================

// Direction enumeration
const BlockDir = new class {
	constructor() {
		this.DOWN	= 0;
		this.UP		= 1;
		this.LEFT	= 2;
		this.RIGHT	= 3;
		this.FRONT	= 4;
		this.BACK	= 5;
		this.FIRST  = 0;
		this.LAST   = 5;
	}
	traverse(fn) {
		for( let blockDir=this.FIRST ; blockDir<=this.LAST ; ++blockDir ) {
			if( fn(blockDir) === false ) {
				return;
			}
		}
	}
	validate(blockDir) {
		return Number.isInteger(blockDir) && blockDir >= this.FIRST && blockDir <= this.LAST;
	}
}



let BlockData = {};

let BlockDataDefaults = {
	transparent: false,		// means that adjacent blocks must draw their outside edges.
	spawnable: true,		// The player can not spawn this block.
	passable: false,		// The player can walk through this block.
	isGas: false,			// General idea that the space is very open
	textureStem: null,		// Array from 0 to 5 this is the image file for the face down, up, left, right, front, back
	isSelfLit: false,		// Does it glow, all by itself?
	light: null,			// [r,g,b], each 0..15: the light it gives off (js/voxelLight.js)
	blocksLight: false,		// a see-through block light doesn't pass (pitch: js/voxelLight.js, World.blocksLight)
	fillsCell: null,		// whether it fills its cell, solid to its edges; null, as its shape has it (parts or an indent: no): what an ooze seeps through (seepable, at the end)
	hides: false,			// one in it is seen by no one: standing or crouching, feet and head in it; crawling, feet (pitch: js/play.js, hiddenNow)
	floats: false,			// a fluid a thing thrown into floats on, rather than sinking (pitch: Ken, 8 Dec 2026, "pitch is so dense"; js/play.js, arc)
	washes: false,			// water: it puts out an entity alight under it, salt off one in it (js/entities.js, toWater, breathe)
	coats: null,			// a fluid's: the wetness one in it to the chest gets (js/body.js, coatedBy; js/entities.js, Conditions with a wetness); null, none (burning oil and lava burn instead)
	muffles: false,			// a fluid that muffles one in it (feet and head) to MuffledHear blocks, heard only moving (pitch, water: js/entities.js, sense)
	gloss: null,			// 'strong' (the oils) or 'subtle' (water): a sheen on its top (js/world.js, js/render.js)
	fog: null,				// a fluid's fog with the eye in it (Renderer.fluidFogs); none: water's
	flames: null,			// flames drawn over it (js/flame.js, OilFlames): an oil light's, burning oil's
	bees: null,				// bees flying round it (js/bees.js): a hive's, { n, at, reach } (js/oilLights.js)
	combs: null,			// a wild hive's full combs, each a tap's wax and honey (js/play.js, takeComb)
	honey: null,			// a kept hive's honey: { seconds: of play to make one, most: it holds } (js/play.js, takeHoney)
	givesAir: false,		// an air vent (js/oilLights.js, airVent): one in the water touching it, over it or beside it, breathes, its bubbles rising (js/play.js, frame, ventsFrame; the walk check: js/carve.js, BreathOf)
	hasTranslucentTextures: false,	// determines which list you go into for drawing.
	climbable: false,		// a wall one can climb (js/body.js, Body.updateClimb)
	climbIn: null,			// a ladder or vine, passable: the compass step into the wall it's on, {x,y}; one in it climbs that wall (js/body.js, onWall)
	door: false,			// a door, tapped: locked, a key opens it, every door block touching it at once (js/play.js, Play.unlock); or plain (below)
	plain: false,			// a plain door: no lock, a tap swings it open or shut (js/play.js, Play.swingOpen, Play.shut)
	latch: false,			// a plain door's lower block, bearing its ring: so its open leaf shows it too
	swung: false,			// a plain door swung open (OPEN_DOOR_*): passable, but a tap's ray stops on it, to shut it (js/play.js, castRay)
	portcullis: false,		// a portcullis, a plain door that lifts (PORTCULLIS_*, below; js/play.js, Play.lift)
	across: null,			// a portcullis's: the way its bars run, 'X' or 'Y' (the way through is the other)
	moving: false,			// a portcullis rising or dropping (PORTCULLIS_MOVING): solid, the grate drawn moving (js/play.js, Play.portcullises)
	facesOpen: false,		// built facing FRONT, turned by Carving.toWorld to face the open side beside it (<id>_<side>: a niche's skull)
	planks: null,			// stalk planks it's built of, and breaks into (Buildables: js/play.js, build, breakFurniture), or null: never built
	thing: null,			// the buildable whose block it is, a piece of several cells: its blocks touching are one thing (Buildables; breaks whole 'thing')
	rests: false,			// a thing may come to rest inside its cell, on its parts (a bookcase's shelves: js/play.js, fall, fitAt)
	shelf: null,			// a bookcase's: { holds: the thing a tap takes from it, or null, emptied; to: the block it becomes once taken } (js/play.js, takeFromShelf)
	wedge: null,			// a jammed portcullis's lower block: its wedge's box (an indent), a tap on it frees it (js/play.js, swing)
	jammed: false,			// a portcullis jammed shut by a wrench (PORTCULLIS_*JAMMED_*): nothing lifts it (js/play.js, jam)
	bones: false,			// bones: searched for gold, and the dead mind them (js/play.js, search; js/entities.js, bonesFrom)
	notable: false,			// a container (js/play.js, Containers) or a key's plinth: the chasm spares it (js/rift.js, Notable)
	glowMask: false,		// its texture's alpha marks what glows: 255 lit as usual, 128 or less fully bright (js/render.js)
	half: false,			// a slab: the lower half of its block, solid; one stands on it half a block up (r14; Slabs, below)
	collideParts: false,	// a block of parts, solid, that the body meets as its parts' boxes, not its whole cell (Block.boxes)
	wood: false,			// made mainly of wood: the incorporeal pass through it as through air (Wooden, below; js/entities.js, ghostly)
	// Fire (Ken, 7 Dec 2026; below, Fire; js/fire.js):
	fire: null,				// it burns one touching it: { hurt, knock } (Burn): a lit vent, burning oil
	dousesTo: null,			// the block a bare hand's tap in Use mode puts it out to
	lightsTo: null,			// the block a lit lantern's touch in Use mode lights it to
	takesAs: null,			// a lamp one takes down and carries: the thing it's taken as (js/oilLights.js, Takeable; js/play.js, takeLamp)
	takenTo: null,			// taken, the block it leaves (AIR, or a bracket)
	takesCount: 1,			// how many of takesAs one takes (candles: three)
	wrenchTo: null,			// the block a wrench on it leaves (a gas lamp off its pipe, the pipe shut or opened: js/oilLights.js, Wrenched; js/play.js, unpipe)
	wrenchGives: null,		// and the thing it gives (the gas lantern), or none
	leaks: 0,				// blocks of marsh gas a second it leaks while it stands (an open gas pipe: js/gas.js)
	gasWhenOut: 0,			// lit, the gas that feeds it, which leaks from it once it's put out, blocks a second (GasVents, below)
	sprays: null,			// lit, the oil that feeds it, which sprays from it once it's put out: { long, fan, color } (Sprays, below; js/fire.js, sprays)
	// Lamps (Ken, 8 Dec 2026: a tap puts out a light, or lights it again; js/oilLights.js, Lamps; js/play.js, lampTap):
	snuffsTo: null,			// lit, the block a tap puts it out to
	relightsTo: null,		// out, the block a tap lights it to
	lampName: null,			// what a tap on it calls it ('candles')
	outOf: null,			// a lamp put out, made from the lit one: its key (js/oilLights.js, Lamps; js/dataPieces.js, buildPiece)
	liftCall: false,
	memorial: false,		// a large memorial's stone (js/play.js, Memorials): a tap reads who it remembers (Play.readMemorial)
	reads: null,			// its written face, which a tap looks close at, a tactic written on it (js/tactics.js; js/play.js, readAt): a stele's; { lo, hi, out, wide, high } (js/dataPieces.js, readsOf)
	refines: null,			// a key of Refines (js/play.js): a tap on it, carrying what that takes, refines it here (the saltworks' salt pan)		// true: a tap on it calls a mine's lift to it (js/play.js, liftTap)
	tapBox: null,			// [z0,z1,x0,x1,y0,y1] in blocks: where a tap meets it, one walks through it (js/play.js, castRay)
	flameAt: null,			// [x,y,z] in its cell, 0..1: the middle of its open fire, which oil thrown on it bursts from (a
							// gout: js/fire.js) and which lights one in oil touching it (js/entities.js, oilOn); from
							// its flames, or said (a forge, lava: FlameAt, below). A lantern's is behind glass: none
	kindleNeedsAir: false,	// it lights only with air over it (oil: Ken, "if there is air like space above it")
	burnable: false,		// fire beside it may spread to it (spreads), lighting it (lightsTo)
	spreads: 0,				// burning, the chance each second its fire spreads to a burnable block beside it
	breaks: null,			// what blows break (Breakables, below): { hp, as, bits }
	digs: null,				// how it's dug out whole (DigKinds, below), or null: never
	wets: false,			// a fluid that fills round what soaks beside or under it (water: js/world.js, wet); ice never
	soaks: null,			// filled round by a fluid that wets beside or over it (furniture: Ken, 14 Dec 2026); null, every block that
							// doesn't fill its cell and is no fluid nor air (settled at the end)
	affords: null,			// what may be done at it (js/activities.js, Affordances: sleep, eat, sit...), or null: nothing
	fills: null,			// what an empty flask in Use mode on it fills to, a thing's name; the block is taken (Fills, below; js/play.js, fill)
};

BlockData.UNKNOWN = {
	isUnknown: true,
	neverRender: true,
	spawnable: false,
	transparent: true,
	passable: true,
	textureStem: [null],
};

BlockData.AIR = {
	neverRender: true,
	spawnable: false,
	transparent: true,
	passable: true,
	isGas: true,
	textureStem: [null],
};

BlockData.BEDROCK = {
	spawnable: false,
	textureStem: ['block/bedrock.png'],
};

BlockData.DIRT = {
	textureStem: ['block/dirt.png'],
};

BlockData.WOOD = {
	textureStem: ['block/oak_planks.png'],
};

BlockData.TORCH = {
	transparent: true,
	isSelfLit: true,
	passable: true,
	light: [ 15, 13, 10 ],	// warm white
	// The texture is cropped to this shape: as tall as the flame (rows 1..4 from the top), as wide
	// as the stick, so it shows the flame's middle; any wider and two sides' sticks show at once.
	indent: [ 0/16, 15/16, 7/16, 9/16, 7/16, 9/16 ],
	textureStem: ['block/torch.png'],
};

// The dungeon's and the town's lights are oil lights (js/oilLights.js; Ken, 6 Dec 2026: "torches are
// old news"): pieces, their flames drawn (js/flame.js, OilFlames). The torch stays for the Wright's
// rooms (js/dataWright.js) and as a block a box sets by hand; the torch one carries is a thing (js/play.js).

// A fire gout's pressure plate (js/traps.js; Ken, 2 Dec 2026: "step on the block, it descends an
// eighth with a 'Click!'"): a floor block, its top flush with the floor, of smooth stone that marks
// it among the cobbles. Weighed, it is PLATE_DOWN, its top an eighth lower (14/16), see-through so
// the floor beside it shows its edge. Its top is its own (Ken, 2 Dec 2026: "give the flame trap its
// own texture so that the player has a chance of knowing it's there"): a nozzle in the middle, a
// ring in the normal map round a dark vent (tools/makeTextures.py, gout_plate); its sides andesite.
let GoutPlate = ['block/polished_andesite.png','block/gout_plate.png','block/polished_andesite.png','block/polished_andesite.png','block/polished_andesite.png','block/polished_andesite.png'];
BlockData.PLATE = {
	textureStem: GoutPlate,
};
BlockData.PLATE_DOWN = {
	transparent: true,
	indent: [ 0, 14/16, 0, 1, 0, 1 ],
	textureStem: GoutPlate,
};
// A fireball shooter's nozzle (js/traps.js; Ken, 2 Dec 2026: "it shoots from the second block up
// from the floor, and you can use the same nozzle"): a wall block, every side the gout plate's vent,
// so the side facing down the hall shows it; its top and bottom andesite.
BlockData.NOZZLE = {
	textureStem: ['block/polished_andesite.png','block/polished_andesite.png','block/gout_plate.png','block/gout_plate.png','block/gout_plate.png','block/gout_plate.png'],
};
// A wall spear's button (js/traps.js; Ken, 2 Dec 2026: "on the floor is a hexagonal button filling
// 70% of its block"): a floor block, its top andesite with a raised hexagon (tools/makeTextures.py,
// spear_button); weighed, SPEAR_BUTTON_DOWN, its top an eighth lower, as the gout's plate.
let SpearButton = ['block/polished_andesite.png','block/spear_button.png','block/polished_andesite.png','block/polished_andesite.png','block/polished_andesite.png','block/polished_andesite.png'];
BlockData.SPEAR_BUTTON = {
	textureStem: SpearButton,
};
BlockData.SPEAR_BUTTON_DOWN = {
	transparent: true,
	indent: [ 0, 14/16, 0, 1, 0, 1 ],
	textureStem: SpearButton,
};
// A wall spear's wall (Ken, 2 Dec 2026: "the wall gets an additional normal map with holes for each
// spear"): a wall block, its sides holed where the spears come out (spear_wall), so the side facing
// the button shows them; its top and bottom andesite. The spears are drawn (js/flame.js).
BlockData.SPEAR_WALL = {
	textureStem: ['block/polished_andesite.png','block/polished_andesite.png','block/spear_wall.png','block/spear_wall.png','block/spear_wall.png','block/spear_wall.png'],
};
// A fire gout's light (js/traps.js): unseen, in the air just over the nozzle while the flame burns,
// so the flame lights the room round it. The flame itself is drawn, not a block (js/flame.js).
// A lit lantern lying about (Ken, 7 Dec 2026, d4: "a lantern not in hand or the light slot can be
// lit"): its light, an unseen block in its cell while it lies there (js/play.js, Lights' glow; glowOn).
BlockData.LANTERN_GLOW = {
	neverRender: true,
	transparent: true,
	passable: true,
	light: [ 8, 6, 3 ],		// the lantern's own (js/play.js, LanternLight): Play checks they agree
	textureStem: [null],
};
BlockData.GOUT_LIGHT = {
	neverRender: true,
	transparent: true,
	passable: true,
	light: [ 15, 12, 7 ],
	textureStem: [null],
};

// A dilapidated dungeon's lights gone out (js/carve.js, light): a torch's bare stick, charred at
// the top, and a brazier with only ash in it.


// Dressing (js/dress.js; js/carve.js, dressRoom and fillNiches): loot, the dead in their niches,
// and rubble. Each texture is cropped to its shape, so a low block shows its texture's bottom rows.
BlockData.CHEST = {
	notable: true,
	transparent: true,
	indent: [ 0/16, 14/16, 1/16, 15/16, 1/16, 15/16 ],
	textureStem: ['block/chest_side.png','block/chest_top.png','block/chest_side.png','block/chest_side.png','block/chest_side.png','block/chest_side.png'],
};

// A key's plinth: its key rests on top, a thing to pick up (js/play.js; js/carve.js, keyItems). Shaped
// as the obelisk's base (Ken, 8 Dec 2026: "make the key plinth a little nicer. possibly reuse the shape
// of the bottom obelisk block"), in its stone, in 16ths: the stepped slab (0..2 wide 14, a chamfered step
// 2..4), a shaft 4..10 wide 9, and a cap: a flared bevel 10..11 and a ledge 11..12 wide 13, the key on
// it. 12 high in all, as before (keyItems lays the key at 12/16).
BlockData.PLINTH = {
	notable: true,
	transparent: true,
	parts: [
		{ indent: [ 0/16, 2/16, 1/16, 15/16, 1/16, 15/16 ] },
		{ indent: [ 2/16, 4/16, 1.75/16, 14.25/16, 1.75/16, 14.25/16 ], top: [ 3.5/16, 12.5/16, 3.5/16, 12.5/16 ] },
		{ indent: [ 4/16, 10/16, 3.5/16, 12.5/16, 3.5/16, 12.5/16 ] },
		{ indent: [ 10/16, 11/16, 3.5/16, 12.5/16, 3.5/16, 12.5/16 ], top: [ 1.5/16, 14.5/16, 1.5/16, 14.5/16 ] },
		{ indent: [ 11/16, 12/16, 1.5/16, 14.5/16, 1.5/16, 14.5/16 ] },
	],
	textureStem: ['block/obelisk.png'],
};

// The dead in a niche (Ken, 7 Dec 2026, p5: "I want niche bones to have an appropriate bone mix too"):
// cube bones, as the bone pile's, lying the niche's length; the heap's skull at one end (js/carve.js,
// fillNiches), looking out of the niche into the room (BONES_SKULL_<side>, facesOpen: Carving.toWorld).
// Defined below the bone pile, whose skull and long bones they share.
// A sleeper: the shrouded dead who wake (a spawner, js/dress.js).
BlockData.SHROUD = {
	transparent: true,
	indent: [ 0/16, 6/16, 0, 1, 0, 1 ],
	textureStem: ['block/shroud.png'],
};

BlockData.RUBBLE = {
	transparent: true,
	indent: [ 0/16, 8/16, 0, 1, 0, 1 ],
	textureStem: ['block/rubble.png'],
};

// Props against a room's walls, by its purpose (js/dress.js, Props; js/carve.js, the palettes'
// props). Each texture is cropped to its shape; see-through pixels let a table's legs or a rack's
// blades stand clear.
BlockData.WEAPON_RACK = {
	transparent: true,
	indent: [ 0, 1, 1/16, 15/16, 1/16, 15/16 ],
	textureStem: ['block/oak_planks.png','block/oak_planks.png','block/weapon_rack.png','block/weapon_rack.png','block/weapon_rack.png','block/weapon_rack.png'],
};

// The weapons (Ken, 7 Dec 2026: "make a club and a war hammer ... you do see the weapon in 3d in
// your hand in the world. it isnt voxelized like minecraft, it is made with the little system you
// built"): blocks of parts, as the town's pieces are (js/dataPieces.js), standing upright in their
// cell, the grip at the bottom. Never laid in the grid: drawn as shapes (js/render.js, shapeBuffers),
// in the hand (js/combat.js, Combat.drawHeld) and standing in a rack (js/play.js, racks).
// In 16ths: indent [ z0, z1, x0, x1, y0, y1 ], top a taper's [ x0, x1, y0, y1 ].
let w16 = (z0,z1,x0,x1,y0,y1,tex,top) => {
	let part = { indent: [ z0/16, z1/16, x0/16, x1/16, y0/16, y1/16 ], textureStem: 'block/'+tex+'.png' };
	if( top ) part.top = top.map( v => v/16 );
	return part;
};
// A club: a stalk shaft swelling to a knotted head of bark, studded with iron, its grip wrapped in linen.
BlockData.WEAPON_CLUB = {
	transparent: true, passable: true,
	parts: [
		w16( 0, 1, 6.5, 9.5, 6.5, 9.5, 'oak_planks' ),										// the pommel
		w16( 1, 6, 7, 9, 7, 9, 'linen' ),													// the grip
		w16( 6, 10, 6.75, 9.25, 6.75, 9.25, 'oak_planks', [ 6.25, 9.75, 6.25, 9.75 ] ),		// the shaft, swelling
		w16( 10, 15, 5.5, 10.5, 5.5, 10.5, 'oak_log', [ 6.5, 9.5, 6.5, 9.5 ] ),				// the head
		w16( 11.5, 12.5, 4.75, 5.5, 7.5, 8.5, 'forged_iron' ), w16( 11.5, 12.5, 10.5, 11.25, 7.5, 8.5, 'forged_iron' ),	// studs
		w16( 12.5, 13.5, 7.5, 8.5, 4.9, 5.6, 'forged_iron' ), w16( 12.5, 13.5, 7.5, 8.5, 10.4, 11.1, 'forged_iron' ),
	],
	textureStem: ['block/oak_planks.png'],
};
// A war hammer: a long stalk haft, its grip wrapped, an iron head across it, a flat face one side
// and a spike the other, a spike on top.
BlockData.WEAPON_WAR_HAMMER = {
	transparent: true, passable: true,
	parts: [
		w16( 0, 0.75, 7, 9, 7, 9, 'forged_iron' ),											// the pommel
		w16( 0.75, 5.5, 7.25, 8.75, 7.25, 8.75, 'linen' ),									// the grip
		w16( 5.5, 14.5, 7.4, 8.6, 7.4, 8.6, 'oak_planks' ),									// the haft
		w16( 11, 14, 4, 11.5, 6.25, 9.75, 'forged_iron' ),									// the head
		w16( 10.5, 14.5, 2.5, 4, 5.75, 10.25, 'forged_iron' ),								// its face
		w16( 11.5, 13.5, 11.5, 13, 7, 9, 'forged_iron' ), w16( 12.1, 12.9, 13, 14.75, 7.6, 8.4, 'forged_iron' ),	// its spike, stepped (a taper only narrows upward)
		w16( 14, 16, 7.4, 8.6, 7.4, 8.6, 'forged_iron', [ 8, 8, 8, 8 ] ),					// the top spike
	],
	textureStem: ['block/forged_iron.png'],
};

BlockData.COT = {
	affords: [ 'sleep' ],
	transparent: true,
	indent: [ 0/16, 7/16, 0, 1, 0, 1 ],
	textureStem: ['block/oak_planks.png','block/cot_top.png','block/cot_side.png','block/cot_side.png','block/cot_side.png','block/cot_side.png'],
};

BlockData.TABLE = {
	affords: [ 'eat', 'learn', 'drink' ],
	transparent: true,
	indent: [ 0/16, 14/16, 0, 1, 0, 1 ],
	textureStem: ['block/table_side.png','block/oak_planks.png','block/table_side.png','block/table_side.png','block/table_side.png','block/table_side.png'],
};

// A plank bench against a foyer's wall (the way home's room; Ken, 3 Dec 2026, l3: "nope it is a
// foyer."): a cot's low frame under a plank seat. Nothing in it: not a Notable.
// The bench is a facing family (FacingBlocks, below), its seat along the wall it stands at.

// A barrel (Ken, 7 Dec 2026: "a barrel now gets a body and lid, and after being opened it does not
// vanish but shows it's lid askew"): its staves swelling from foot to belly and in to the rim, two
// iron hoops, and its lid. Opened (js/play.js, Containers: opened), BARREL_OPEN: the same body, its
// dark inside showing, the lid pushed half off over one side, resting on the rim. Not kept from one
// visit to the next: the area's own (Play.emptied, AreaFields).
let barrelBody = [
	w16( 0, 3, 3, 13, 3, 13, 'barrel_side' ),			// the foot
	w16( 3, 10, 2.2, 13.8, 2.2, 13.8, 'barrel_side' ),	// the belly
	w16( 10, 14, 3, 13, 3, 13, 'barrel_side' ),			// in to the rim
	w16( 2.4, 3.4, 2.8, 13.2, 2.8, 13.2, 'forged_iron' ), w16( 10.4, 11.4, 2.8, 13.2, 2.8, 13.2, 'forged_iron' ),	// the hoops
];
BlockData.BARREL = {
	affords: [ 'drink' ],
	notable: true,
	transparent: true,
	parts: barrelBody.concat( [ w16( 14, 15, 3.4, 12.6, 3.4, 12.6, 'barrel_top' ) ] ),	// its lid on
	textureStem: ['block/barrel_side.png'],
};
BlockData.BARREL_OPEN = {
	transparent: true,
	parts: barrelBody.concat( [
		w16( 13.9, 14.05, 4, 12, 4, 12, 'socket' ),		// the dark inside, under the rim
		w16( 14, 14.8, 7.5, 16, 3.6, 12.4, 'barrel_top' ),	// the lid, pushed half off, over the side
		w16( 13.2, 14, 14.4, 15.6, 6, 10, 'barrel_top' ),	// its edge tipped down past the rim
	] ),
	textureStem: ['block/barrel_side.png'],
};

// A crate always holds its level's gold (Ken, 1 Dec 2026; js/play.js, Play.open): a Notable.
BlockData.CRATE = {
	notable: true,
	transparent: true,
	indent: [ 0/16, 14/16, 1/16, 15/16, 1/16, 15/16 ],
	textureStem: ['block/crate.png'],
};

BlockData.SACKS = {
	notable: true,
	transparent: true,
	indent: [ 0/16, 10/16, 1/16, 15/16, 1/16, 15/16 ],
	textureStem: ['block/sacks.png'],
};

// An urn: a container of bone meal (Ken, 2 Dec 2026; js/play.js, Containers), so a Notable (Ken, 2 Dec
// 2026: "all containers are notables").
// Its shape (Ken, 7 Dec 2026: "give the urn a bit more shape"): a foot, a belly swelling out and
// rounding in to its shoulder, a neck, a lip, and a handle each side.
BlockData.URN = {
	notable: true,
	transparent: true,
	parts: [
		w16( 0, 1.4, 5.6, 10.4, 5.6, 10.4, 'urn' ),									// the foot
		w16( 1.4, 6, 5, 11, 5, 11, 'urn', [ 3.8, 12.2, 3.8, 12.2 ] ),					// the belly, swelling
		w16( 6, 9.6, 3.8, 12.2, 3.8, 12.2, 'urn', [ 5.4, 10.6, 5.4, 10.6 ] ),			// rounding in to the shoulder
		w16( 9.6, 11.6, 6.3, 9.7, 6.3, 9.7, 'urn' ),									// the neck
		w16( 11.6, 13, 5.5, 10.5, 5.5, 10.5, 'urn' ),									// the lip
		// the handles: each from the belly's side up, then in to the neck under the lip
		w16( 6.4, 10.2, 3.1, 3.9, 7.4, 8.6, 'urn' ), w16( 10.2, 11, 3.1, 6.3, 7.4, 8.6, 'urn' ),
		w16( 6.4, 10.2, 12.1, 12.9, 7.4, 8.6, 'urn' ), w16( 10.2, 11, 9.7, 12.9, 7.4, 8.6, 'urn' ),
	],
	textureStem: ['block/urn.png'],
};

BlockData.ALTAR = {
	textureStem: ['block/polished_stone.png','block/altar_top.png','block/altar_side.png','block/altar_side.png','block/altar_side.png','block/altar_side.png'],
};

// A bone pile (Ken, 7 Dec 2026: "replace the bone piles with three actual cube based bone models ...
// make a cube based skull for those bone piles. eye sockets and spooky jaw are important"): three
// long bones lying, each a shaft and its two knobbed ends, and a skull on them looking out the front
// (y low): its cranium a box rounding to its crown, its face a brow over two deep sockets, a nose's
// bridge between them and its hole under, cheekbones, the upper teeth, and the jaw dropped open
// below, its own teeth bared. Met as a whole block, as before (Block's boxes: a block of parts that
// isn't collideParts); a tap searches it. In 16ths: w16( z0, z1, x0, x1, y0, y1, texture, top ).
// The skull (Ken, 7 Dec 2026: "make a cube based skull for those bone piles. eye sockets and spooky jaw
// are important"), looking out the front (y low), as it lies on the bone pile: its cranium a box
// rounding to its crown, its face a brow over two deep sockets, a nose's bridge between them and its
// hole under, cheekbones, the upper teeth, and the jaw dropped open below, its own teeth bared.
let skullParts = [
		// the jaw, dropped open: its body, its two arms back up to the skull, its teeth
		w16( 1.2, 2.4, 5.4, 10.6, 3.6, 7.6, 'bone' ), w16( 2.4, 4.6, 5.4, 6.3, 6.8, 8.8, 'bone' ), w16( 2.4, 4.6, 9.7, 10.6, 6.8, 8.8, 'bone' ),
		w16( 2.4, 3.0, 6.0, 6.8, 3.8, 4.6, 'bone' ), w16( 2.4, 3.0, 7.2, 8.0, 3.7, 4.5, 'bone' ), w16( 2.4, 3.0, 8.0, 8.8, 3.7, 4.5, 'bone' ), w16( 2.4, 3.0, 9.2, 10.0, 3.8, 4.6, 'bone' ),
		w16( 2.4, 3.6, 6.3, 9.7, 4.8, 6.8, 'socket' ),						// the mouth's dark, inside
		// the cranium, back of the face, rounding to its crown
		w16( 3.6, 7.6, 5, 11, 5.6, 11.2, 'bone' ), w16( 7.6, 10.4, 5, 11, 5.6, 11.2, 'bone', [ 6, 10, 6.4, 10.2 ] ),
		// the face: the brow; the sockets' dark set back between the cheeks and the nose's bridge
		w16( 7.4, 9.0, 5.2, 10.8, 4.0, 5.6, 'bone', [ 5.6, 10.4, 4.4, 5.6 ] ),
		w16( 5.4, 7.4, 6.0, 7.7, 4.8, 5.6, 'socket' ), w16( 5.4, 7.4, 8.3, 10.0, 4.8, 5.6, 'socket' ),
		w16( 5.4, 7.4, 5.2, 6.0, 4.2, 5.6, 'bone' ), w16( 5.4, 7.4, 10.0, 10.8, 4.2, 5.6, 'bone' ), w16( 5.6, 7.4, 7.7, 8.3, 4.2, 5.6, 'bone' ),
		// under the eyes: the cheekbones, the nose's hole between them
		w16( 4.6, 5.4, 5.2, 7.5, 4.2, 5.6, 'bone' ), w16( 4.6, 5.4, 8.5, 10.8, 4.2, 5.6, 'bone' ), w16( 4.6, 5.6, 7.5, 8.5, 4.8, 5.6, 'socket' ),
		// the upper jaw and its teeth, over the open mouth
		w16( 3.6, 4.6, 5.6, 10.4, 4.4, 5.6, 'bone' ),
		w16( 3.0, 3.6, 6.1, 6.9, 4.5, 5.3, 'bone' ), w16( 3.0, 3.6, 7.2, 8.0, 4.4, 5.2, 'bone' ), w16( 3.0, 3.6, 8.0, 8.8, 4.4, 5.2, 'bone' ), w16( 3.0, 3.6, 9.1, 9.9, 4.5, 5.3, 'bone' ),
];
// Long bones lying: each a shaft and its two knobbed ends (w16's numbers, 16ths).
let longBone = (z,x0,x1,y0,y1,alongX) => alongX
	? [ w16( z+0.2, z+1.2, x0+1.4, x1-1.4, y0+0.4, y1-0.4, 'bone' ), w16( z, z+1.6, x0, x0+1.4, y0, y1, 'bone' ), w16( z, z+1.6, x1-1.4, x1, y0, y1, 'bone' ) ]
	: [ w16( z+0.2, z+1.2, x0+0.4, x1-0.4, y0+1.4, y1-1.4, 'bone' ), w16( z, z+1.6, x0, x1, y0, y0+1.4, 'bone' ), w16( z, z+1.6, x0, x1, y1-1.4, y1, 'bone' ) ];
BlockData.BONE_PILE = {
	transparent: true,
	bones: true,
	parts: [
		// the bones: one along x at the back, one along y on the right, a shorter one along x in front
		w16( 0.2, 1.3, 2.6, 13.4, 11.3, 12.4, 'bone' ), w16( 0, 1.7, 1, 2.6, 10.7, 13, 'bone' ), w16( 0, 1.7, 13.4, 15, 10.7, 13, 'bone' ),
		w16( 0.2, 1.2, 13, 14, 2.4, 9.6, 'bone' ), w16( 0, 1.6, 12.6, 14.4, 1, 2.4, 'bone' ), w16( 0, 1.6, 12.6, 14.4, 9.6, 11, 'bone' ),
		w16( 0.2, 1.1, 3.4, 9.6, 1.4, 2.3, 'bone' ), w16( 0, 1.5, 2.2, 3.4, 1, 2.7, 'bone' ), w16( 0, 1.5, 9.6, 10.8, 1, 2.7, 'bone' ),
	].concat( skullParts ),
	textureStem: ['block/bone.png'],
};

// A niche's bones: two long bones, one along it and one across, a pelvis, ribs and a few vertebrae.
BlockData.BONES = {
	transparent: true,
	bones: true,
	parts: [].concat(
		longBone( 0, 1, 15, 4, 6.2, true ), longBone( 0, 9.2, 11.4, 1.5, 14.5, false ),
		[ w16( 0, 1.6, 2.5, 6.5, 8.5, 12, 'bone' ), w16( 1.6, 2.2, 3.5, 5.5, 9.5, 11, 'bone' ) ],	// the pelvis
		[ w16( 0, 0.8, 12, 15.4, 8, 8.7, 'bone' ), w16( 0, 0.8, 12.2, 15.6, 9.6, 10.3, 'bone' ), w16( 0, 0.8, 12.4, 15.4, 11.2, 11.9, 'bone' ), w16( 0, 0.8, 12, 15, 12.8, 13.5, 'bone' ) ],	// ribs
		[ w16( 0, 1, 1.5, 2.6, 12.6, 13.7, 'bone' ), w16( 0, 1, 3, 4.1, 13.4, 14.5, 'bone' ), w16( 0, 1, 6.5, 7.6, 13.8, 14.9, 'bone' ) ] ),	// vertebrae
	textureStem: ['block/bone.png'],
};
// A niche's skull end: the skull, set down on the niche's floor (the bone pile's sits on its bones),
// with a long bone behind it; built facing each way (turnPart), FRONT out of y low, as the pieces are.
let SkullSides = { FRONT: null, BACK: 'BACK', LEFT: 'LEFT', RIGHT: 'RIGHT' };
let turnPart = (side,part) => {
	let [z0,z1,x0,x1,y0,y1] = part.indent;
	let box = side == 'FRONT' ? [ x0, x1, y0, y1 ] : side == 'BACK' ? [ 1-x1, 1-x0, 1-y1, 1-y0 ] : side == 'LEFT' ? [ y0, y1, 1-x1, 1-x0 ] : [ 1-y1, 1-y0, x0, x1 ];
	let out = Object.assign( {}, part, { indent: [ z0, z1 ].concat( box ) } );
	if( part.shift ) {	// a move, turned as a way, not as a box
		let [sx,sy,sz] = part.shift;
		out.shift = side == 'FRONT' ? [ sx, sy, sz ] : side == 'BACK' ? [ -sx, -sy, sz ] : side == 'LEFT' ? [ sy, -sx, sz ] : [ -sy, sx, sz ];
	}
	if( part.top ) {
		let [a0,a1,b0,b1] = part.top;
		out.top = side == 'FRONT' ? [ a0, a1, b0, b1 ] : side == 'BACK' ? [ 1-a1, 1-a0, 1-b1, 1-b0 ] : side == 'LEFT' ? [ b0, b1, 1-a1, 1-a0 ] : [ 1-b1, 1-b0, a0, a1 ];
	}
	return out;
};
let nicheSkull = skullParts.map( p => Object.assign( {}, p, { indent: [ p.indent[0]-1.2/16, p.indent[1]-1.2/16 ].concat( p.indent.slice( 2 ) ) } ) ).concat( longBone( 0, 1, 15, 12, 14.2, true ) );
for( let side in SkullSides ) {
	BlockData[ 'BONES_SKULL'+( side == 'FRONT' ? '' : '_'+side ) ] = {
		transparent: true,
		bones: true,
		facesOpen: side == 'FRONT',	// Carving.toWorld turns it to face the open side beside it: BONES_SKULL_<side>
		parts: nicheSkull.map( p => turnPart( side, p ) ),
		textureStem: ['block/bone.png'],
	};
}

// A chest opened (Ken, 8 Dec 2026: "Chests now act like barrels, and show an open lid hinged back"):
// the closed chest's body (js/dataBlocks.js, CHEST: its lid's line is 10/16 up), its dark inside, and
// its lid swung up on its hinge at the back, standing on end over the cell (shift), its top outward.
// Built opening away from the front (y low: CHEST_OPEN) and each other way (turnPart); opened, the
// chest turns away from whoever opened it (js/play.js, Containers: turns). Not kept from one visit to
// the next, as the barrel's (Play.emptied). Topless (CHEST_TOPLESS: the wrench takes its lid off, a
// shield: js/play.js, Bulky), the body and its inside, the same every way.
let chestBody = [ w16( 0, 10, 1, 15, 1, 15, 'chest_side' ) ];
let ChestSides = [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ];
for( let side of ChestSides ) {
	BlockData[ 'CHEST_OPEN'+( side == 'FRONT' ? '' : '_'+side ) ] = {
		transparent: true,
		parts: chestBody.concat( [
			w16( 10, 10.1, 2, 14, 2, 12, 'socket' ),			// the dark inside, under the rim, to the lid
			Object.assign( w16( 2, 16, 1, 15, 12, 16, 'chest_top' ), { shift: [ 0, 0, 8/16 ] } ),	// the lid on end, 10/16 to 24/16 up, its top to the back
		] ).map( p => turnPart( side, p ) ),
		textureStem: ['block/chest_side.png'],
	};
}
// The lid the wrench takes off, held on end as a shield (js/play.js, Bulky: drawn in the hand, never laid
// in the grid).
BlockData.CHEST_LID = {
	transparent: true, passable: true, spawnable: false,
	parts: [ w16( 1, 15, 1, 15, 6, 10, 'chest_top' ) ],
	textureStem: ['block/chest_top.png'],
};
// The memorials an important one who dies leaves (Ken, 18 Dec 2026: "a kind of little memorial, you know a small one for
// a small creature a medium one for a humanoid size and a large for bigger things. and the large maybe takes up the
// block"; js/play.js, Memorials). The medium's headstone, carried in the hand (Bulky: drawn there, never laid in the grid).
BlockData.HEADSTONE = {
	transparent: true, passable: true, spawnable: false,
	parts: [
		w16( 0, 2, 3, 13, 5, 11, 'cobblestone' ),			// its foot
		w16( 2, 12, 4, 12, 6.5, 9.5, 'polished_stone', [ 5, 11, 6.5, 9.5 ] ),	// the stone, narrowing to its top
	],
	textureStem: ['block/polished_stone.png'],
};
// The large memorial: a block-sized stone on a broad foot, where the one it remembers fell, read by a tap, walked through.
BlockData.MEMORIAL_STONE = {
	transparent: true, spawnable: false, memorial: true,
	passable: true, tapBox: [ 0, 1, 3/16, 13/16, 3/16, 13/16 ],	// no one's stopped by it (Ken, 18 Dec 2026: "should not have collision"); a tap meets its stone
	parts: [
		w16( 0, 3, 0.5, 15.5, 0.5, 15.5, 'cobblestone' ),		// the foot
		w16( 3, 15, 3, 13, 3, 13, 'polished_stone', [ 4, 12, 4, 12 ] ),	// the stone
		w16( 15, 16, 5, 11, 5, 11, 'polished_stone' ),			// its cap
	],
	textureStem: ['block/polished_stone.png'],
};
BlockData.CHEST_TOPLESS = {
	transparent: true,
	parts: chestBody.concat( [ w16( 10, 10.1, 2, 14, 2, 14, 'socket' ) ] ),	// the dark inside, the rim round it
	textureStem: ['block/chest_side.png'],
};

BlockData.NEST = {
	transparent: true,
	indent: [ 0/16, 5/16, 0, 1, 0, 1 ],
	textureStem: ['block/nest.png'],
};

// A pump room's valve wheel on its iron post.
BlockData.WHEEL = {
	transparent: true,
	indent: [ 0, 1, 3/16, 13/16, 3/16, 13/16 ],
	textureStem: ['block/iron_plate.png','block/iron_plate.png','block/wheel.png','block/wheel.png','block/wheel.png','block/wheel.png'],
};

// A cave's glowing mushrooms are pieces now, among the oil lights (js/oilLights.js: glowshroom, glowCluster).

BlockData.STALAGMITE = {
	transparent: true,
	indent: [ 0, 1, 3/16, 13/16, 3/16, 13/16 ],
	textureStem: ['block/rough_stone.png'],
};

// The obelisk, the first decor (js/decor.js; Ken, 2 Dec 2026: "make a new three high piece called the
// obelisk ... there's a base, a middle and a top block"), after his picture of a grey stone obelisk
// on a pedestal. Each block is several boxes (parts), a part with top narrowing toward its top: a
// taper, and to a point, a pyramid (js/world.js, pushShape). In 16ths, 48 tall in all:
//   base:   a stepped slab (0..2 wide 14, a chamfered step 2..4) and the pedestal's shaft, 10 wide;
//   middle: the pedestal's last 1, its cap (a flared bevel 1..2, a ledge 2..4 wide 13), a plinth 4..6
//           wide 7, and the shaft's start, 6 wide, tapering;
//   top:    the shaft on up to 12, 3.5 wide there, and its pyramid point.
// The shaft tapers straight from 6 wide at 22 to 3.5 at 44, so 4.86 wide where the blocks meet.
// Mottled grey-blue stone with veins (tools/makeTextures.py, obelisk), cropped to each part.
let obeliskShaftMid = [ 8/16-2.4318/16, 8/16+2.4318/16 ];	// its sides where the middle and top blocks meet
BlockData.OBELISK_BASE = {
	transparent: true,
	parts: [
		{ indent: [ 0/16, 2/16, 1/16, 15/16, 1/16, 15/16 ] },
		{ indent: [ 2/16, 4/16, 1.75/16, 14.25/16, 1.75/16, 14.25/16 ], top: [ 2.75/16, 13.25/16, 2.75/16, 13.25/16 ] },
		{ indent: [ 4/16, 16/16, 3/16, 13/16, 3/16, 13/16 ] },
	],
	textureStem: ['block/obelisk.png'],
};
BlockData.OBELISK_MIDDLE = {
	transparent: true,
	parts: [
		{ indent: [ 0/16, 1/16, 3/16, 13/16, 3/16, 13/16 ] },
		{ indent: [ 1/16, 2/16, 3/16, 13/16, 3/16, 13/16 ], top: [ 1.5/16, 14.5/16, 1.5/16, 14.5/16 ] },
		{ indent: [ 2/16, 4/16, 1.5/16, 14.5/16, 1.5/16, 14.5/16 ] },
		{ indent: [ 4/16, 6/16, 4.5/16, 11.5/16, 4.5/16, 11.5/16 ] },
		{ indent: [ 6/16, 16/16, 5/16, 11/16, 5/16, 11/16 ], top: [ obeliskShaftMid[0], obeliskShaftMid[1], obeliskShaftMid[0], obeliskShaftMid[1] ] },
	],
	textureStem: ['block/obelisk.png'],
};
BlockData.OBELISK_TOP = {
	transparent: true,
	parts: [
		{ indent: [ 0/16, 12/16, obeliskShaftMid[0], obeliskShaftMid[1], obeliskShaftMid[0], obeliskShaftMid[1] ], top: [ 6.25/16, 9.75/16, 6.25/16, 9.75/16 ] },
		{ indent: [ 12/16, 16/16, 6.25/16, 9.75/16, 6.25/16, 9.75/16 ], top: [ 8/16, 8/16, 8/16, 8/16 ] },
	],
	textureStem: ['block/obelisk.png'],
};

// Moulding, the second decor (js/decor.js; Ken, 2 Dec 2026: "around four blocks up, we need moulding
// on built rooms ... I think moulding is an oriented block that has no collision, built from
// rectangles like the obelisks ... molding same material as obelisks"): a cornice in the room's air
// against the wall, its profile three stepped boxes, each standing further out than the one under
// it, its top flush with the block's. In 16ths, [bottom, top, out from the wall]: a bead 8..9.5 out
// 1, a fascia 9.5..13 out 2.25, the crown 13..16 out 3.75. Oriented by which sides of its block the
// wall is on, a block for each (MouldingSides, by an indent's places: left x-, right x+, front y-,
// back y+):
//   MOULDING_<side>            a run along a wall on that side;
//   MOULDING_<xside>_<yside>   an inside corner, walls on both, the y run butting the x run;
//   MOULDING_NUB_<xside>_<yside>  an outside corner's square, where the runs either side of a
//                              wall's corner meet (the wall is diagonal from it, at that corner).
// No collision (passable), so it never stands in anyone's way. The obelisk's stone, cropped.
let MouldingProfile = [ [ 8/16, 9.5/16, 1/16 ], [ 9.5/16, 13/16, 2.25/16 ], [ 13/16, 16/16, 3.75/16 ] ];
let MouldingSides = { LEFT: 2, RIGHT: 3, FRONT: 4, BACK: 5 };
// One box of the profile against the wall on side s (an indent's place), out d, from a0 to a1 along the wall.
let mouldingBox = (s,lo,hi,d,a0,a1) => {
	let indent = [ lo, hi, 0, 1, 0, 1 ];
	let along = s < 4 ? 4 : 2;
	indent[along] = a0; indent[along+1] = a1;
	if( s % 2 == 0 ) indent[s+1] = d;	// a low side: from 0 out to d
	else indent[s-1] = 1-d;				// a high side: from 1-d to 1
	return { indent: indent };
};
let mouldingBlock = (parts) => ({ transparent: true, passable: true, parts: parts, textureStem: ['block/obelisk.png'] });
for( let side in MouldingSides ) {
	let s = MouldingSides[side];
	BlockData['MOULDING_'+side] = mouldingBlock( MouldingProfile.map( ([lo,hi,d]) => mouldingBox( s, lo, hi, d, 0, 1 ) ) );
}
for( let xs of [ 'LEFT', 'RIGHT' ] ) for( let ys of [ 'FRONT', 'BACK' ] ) {
	let x = MouldingSides[xs], y = MouldingSides[ys], low = xs == 'LEFT';
	BlockData['MOULDING_'+xs+'_'+ys] = mouldingBlock( [].concat(
		MouldingProfile.map( ([lo,hi,d]) => mouldingBox( x, lo, hi, d, 0, 1 ) ),
		MouldingProfile.map( ([lo,hi,d]) => mouldingBox( y, lo, hi, d, low ? d : 0, low ? 1 : 1-d ) ) ) );
	BlockData['MOULDING_NUB_'+xs+'_'+ys] = mouldingBlock(
		MouldingProfile.map( ([lo,hi,d]) => mouldingBox( x, lo, hi, d, ys == 'FRONT' ? 0 : 1-d, ys == 'FRONT' ? d : 1 ) ) );
}

// Ladders and vines (Ken, 2 Dec 2026: "time to add ladders, and vines, that can be climbed. both are
// air equivalent blocks that allow player to climb"): no collision (passable), flat against a wall,
// one block for each side of its block the wall is on (MouldingSides' names: LADDER_LEFT's wall is
// on its x- side). climbIn is the compass step into that wall: a body whose holding point is in one
// holds that wall, and climbs it as climbable rock (js/body.js, onWall). A ladder is boxes of the
// oak planks: two rails standing off the wall and four rungs a block; a vine is a sheet a sixteenth
// thick, its texture leafy strands with gaps one sees the wall through (tools/makeTextures.py, vine).
// One box against the wall on side s (an indent's place): z lo..hi, out from the wall d0..d1, along it a0..a1.
let wallBox = (s,lo,hi,d0,d1,a0,a1) => {
	let indent = [ lo, hi, 0, 1, 0, 1 ];
	let along = s < 4 ? 4 : 2, out = s < 4 ? 2 : 4;
	indent[along] = a0; indent[along+1] = a1;
	if( s % 2 == 0 ) { indent[out] = d0; indent[out+1] = d1; }	// a low side: d out from 0
	else { indent[out] = 1-d1; indent[out+1] = 1-d0; }			// a high side: d in from 1
	return { indent: indent };
};
let ClimbInOf = { LEFT: { x: -1, y: 0 }, RIGHT: { x: 1, y: 0 }, FRONT: { x: 0, y: -1 }, BACK: { x: 0, y: 1 } };
for( let side in MouldingSides ) {
	let s = MouldingSides[side];
	let rails = [ [2/16,4/16], [12/16,14/16] ].map( ([a0,a1]) => wallBox( s, 0, 1, 0, 2.5/16, a0, a1 ) );
	let rungs = [ 2/16, 6/16, 10/16, 14/16 ].map( lo => wallBox( s, lo, lo+1.25/16, 0.75/16, 2/16, 4/16, 12/16 ) );
	BlockData['LADDER_'+side] = { transparent: true, passable: true, climbIn: ClimbInOf[side], parts: rails.concat( rungs ), textureStem: ['block/oak_planks.png'] };
	BlockData['VINE_'+side] = { transparent: true, passable: true, climbIn: ClimbInOf[side], parts: [ wallBox( s, 0, 1, 0.5/16, 1.5/16, 0, 1 ) ], textureStem: ['block/vine.png'] };
}

// A shrine's or a tomb's runner down its path: a carpet in the floor.
BlockData.RUNNER = {
	textureStem: ['block/runner.png'],
};

// The themes' walls and floors (js/carve.js, CarvePalettes).
BlockData.SKULL_WALL = {
	textureStem: ['block/skull_wall.png'],
};

// An ossuary's walls as in the catacombs of Paris (js/carve.js, bonework): long bones stacked ends
// out, and a band of skulls through them.
BlockData.BONE_WALL = {
	textureStem: ['block/bone_wall.png'],
};

BlockData.SKULL_BAND = {
	textureStem: ['block/skull_band.png'],
};

BlockData.POLISHED_STONE = {
	textureStem: ['block/polished_stone.png'],
};

BlockData.GRIMY_BRICKS = {
	textureStem: ['block/grimy_bricks.png'],
};

BlockData.SLIMY_BRICKS = {
	textureStem: ['block/slimy_bricks.png'],
};

BlockData.BRICK_COLUMN = {
	transparent: true,
	indent: [ 0, 1, 2/16, 14/16, 2/16, 14/16 ],
	textureStem: ['block/bricks.png'],
};

BlockData.CISTERN_STONE = {
	textureStem: ['block/cistern_stone.png'],
};

BlockData.ALGAE_STONE = {
	textureStem: ['block/algae_stone.png'],
};

BlockData.CISTERN_COLUMN = {
	transparent: true,
	indent: [ 0, 1, 2/16, 14/16, 2/16, 14/16 ],
	textureStem: ['block/cistern_stone.png'],
};

BlockData.ROUGH_STONE = {
	textureStem: ['block/rough_stone.png'],
};

// Rock one can climb (js/body.js, climbing; Ken, 30 Nov 2026): a chasm's sides and its rim.
BlockData.CLIMBING_STONE = {
	climbable: true,
	textureStem: ['block/climbing_stone.png'],
};

// A rimstone river's dam (js/river.js; Ken, 1 Dec 2026: "pools behind calcite dams ... make them
// climbable"): cream flowstone, rippled, one climbs it like climbing stone.
BlockData.CALCITE = {
	climbable: true,
	textureStem: ['block/calcite.png'],
};

// The thin sheet of water over a dam's top (Ken: "water at 1/8th height on the top of each calcite
// dam, with a flow direction that doesn't push the player"): an eighth of a block, see-through,
// walked through, no current, not water one swims in.
BlockData.WATER_SHEET = {
	transparent: true,
	hasTranslucentTextures: true,
	passable: true,
	indent: [ 0, 2/16, 0, 1, 0, 1 ],
	textureStem: ['block/water_sheet.png'],
};

// The teleporter at the river's end (js/river.js; Ken, 1 Dec 2026: "a one way teleporter that
// returns player to starting position"): a shimmering violet column one walks or swims into. The
// same fills the way home's faux doorway, off the climax's spur room (js/carve.js, homeDoor; Ken,
// 2 Dec 2026, o8: "a purple teleporter in a faux doorway").
BlockData.TELEPORTER = {
	transparent: true,
	hasTranslucentTextures: true,
	passable: true,
	isSelfLit: true,
	light: [ 9, 6, 14 ],
	textureStem: ['block/teleporter.png'],
};

// The blue teleporter (Ken, 3 Dec 2026: "from there blue (not purple) teleporters lead to
// dungeons"): a town's gates, each set in a standing frame and leading to a dungeon of one theme
// (js/town.js, gates; js/areas.js); and in each dungeon's entry room, its way back to town ("each
// dungeon's entry room has such a teleporter set into its wall"; js/carve.js, cutTownDoor). The
// purple one stays the way home's and the river's end's.
BlockData.TELEPORTER_BLUE = {
	transparent: true,
	hasTranslucentTextures: true,
	passable: true,
	isSelfLit: true,
	light: [ 5, 9, 15 ],
	textureStem: ['block/teleporter_blue.png'],
};

// The same with glowing moss on it, every few blocks of a chasm's sides (Ken, 30 Nov 2026): the moss
// glows whitish green (its texture's alpha says where: glowMask) and lights about 4 blocks round.
BlockData.CLIMBING_MOSS = {
	climbable: true,
	glowMask: true,
	light: [ 7, 10, 7 ],
	textureStem: ['block/climbing_moss.png'],
};

// A locked door across a hall's end (js/carve.js, lockDoors); a key opens it, the whole door at once
// (js/play.js, Play.unbar). Its middle block bears the keyhole.
BlockData.LOCKED_DOOR = {
	door: true,
	textureStem: ['block/locked_door.png'],
};

BlockData.LOCKED_DOOR_KEYHOLE = {
	door: true,
	textureStem: ['block/locked_door_keyhole.png'],
};

// A plain door (Ken, 3 Dec 2026, h11: "yes, and make it work. player taps to open"): light oak, no
// lock, two blocks high, its lower block bearing an iron ring (latch). A tap within reach swings it
// open, no key needed or spent (js/play.js, Play.swingOpen): each block becomes its OPEN_DOOR_<side>,
// the same door turned edge-on against the jamb on that side, passable; a tap on it swings it shut
// again (Play.shut), unless someone stands in the doorway. Entities with hands open it too, as they
// reach it (js/entities.js, move; Senses, hands): to beasts a shut one is a wall; ghouls shut it behind them (closeBehind). The walk check has it open (js/carve.js, OpenOf), as one can always open it.
BlockData.PLAIN_DOOR = {
	door: true,
	plain: true,
	textureStem: ['block/plain_door.png'],
};
BlockData.PLAIN_DOOR_LATCH = {
	door: true,
	plain: true,
	latch: true,
	textureStem: ['block/plain_door_latch.png'],
};
// Swung open: a leaf 2/16 thick against its block's side (MouldingSides' names: OPEN_DOOR_LEFT's
// leaf is on its x- side), flat against the jamb there, its face the door's, so it reads as the door
// standing open in its doorway; passable, but a tap's ray stops on it (swung; js/play.js, castRay).
for( let side in MouldingSides ) for( let latch of [ false, true ] ) {
	let s = MouldingSides[side];
	BlockData[ 'OPEN_DOOR_'+( latch ? 'LATCH_' : '' )+side ] = { door: true, plain: true, latch: latch, swung: true, transparent: true, passable: true,
		parts: [ wallBox( s, 0, 1, 0, 2/16, 0, 1 ) ], textureStem: [ latch ? 'block/plain_door_latch.png' : 'block/plain_door.png' ] };
}

// A portcullis, the plain door's variant that lifts (Ken, 3 Dec 2026: "add a portcullis variant.
// three vertical beams with points on bottom, and two horizontal. It lifts up, mindlessly
// intersecting anything above it (usually stone blocks). tap to lift, tap to close."): an iron
// grate two blocks high, boxes (parts) of the iron plate, the gaps see-through. Three vertical beams
// a block, 2/16 square, evenly spaced (a beam every 16/3, across blocks too, so a portcullis wider
// than a block keeps the spacing), pointed at their bottoms (three steps narrowing to a point,
// 3/16 long), and two bars across, 3/16 deep, standing proud of the beams, halfway up each block.
// Its plane is across the middle of its blocks; across says the way its bars run: _X along x, the
// way through along y; _Y the other. Each is two blocks: PORTCULLIS_TEETH_<across> below, bearing
// the points, PORTCULLIS_<across> over it. Shut, it is solid, a plain door (plain: one can always
// open it, the walk check and entities with hands do). A tap lifts it (js/play.js, Play.lift): its
// blocks leave the grid, and it is drawn apart from it, rising PortcullisLift through whatever is
// over its doorway, its points left hanging under the lintel. Rising, its blocks are
// PORTCULLIS_MOVING, solid and unseen; up, the lower is air, the upper PORTCULLIS_UP_<across>, and
// the doorway is passable. A tap on its points drops it (Play.shut), unless someone stands under
// it; dropping, its blocks are PORTCULLIS_MOVING again, the grate drawn falling; landed, they are
// its own again.
let PortcullisBeams = [ 8/3/16, 8/16, 40/3/16 ];	// each beam's middle, along the bars
let portcullisBox = (across,lo,hi,a0,a1,d0,d1) => ( { indent: across == 'X' ? [ lo, hi, a0, a1, d0, d1 ] : [ lo, hi, d0, d1, a0, a1 ] } );	// z lo..hi, a0..a1 along the bars, d0..d1 through
let portcullisBeam = (across,c,lo,hi,w) => portcullisBox( across, lo, hi, c-w, c+w, 8/16-w, 8/16+w );	// a beam's box, half w across, square
let portcullisBar = (across) => portcullisBox( across, 8/16, 10/16, 0, 1, 6.5/16, 9.5/16 );
for( let across of [ 'X', 'Y' ] ) {
	let iron = { door: true, plain: true, portcullis: true, across: across, transparent: true, textureStem: ['block/iron_plate.png'] };
	BlockData['PORTCULLIS_TEETH_'+across] = Object.assign( {}, iron, { parts: [].concat(
		PortcullisBeams.map( c => portcullisBeam( across, c, 3/16, 1, 1/16 ) ),
		PortcullisBeams.map( c => portcullisBeam( across, c, 2/16, 3/16, 0.75/16 ) ),
		PortcullisBeams.map( c => portcullisBeam( across, c, 1/16, 2/16, 0.5/16 ) ),
		PortcullisBeams.map( c => portcullisBeam( across, c, 0, 1/16, 0.25/16 ) ),
		[ portcullisBar( across ) ] ) } );
	BlockData['PORTCULLIS_'+across] = Object.assign( {}, iron, { parts: PortcullisBeams.map( c => portcullisBeam( across, c, 0, 1, 1/16 ) ).concat( [ portcullisBar( across ) ] ) } );
	// Lifted, the top block of its doorway: unseen and passable, but a tap's ray stops on where its
	// points hang (swung, as an open plain door's leaf), the top 3/16 of the block, to drop it.
	BlockData['PORTCULLIS_UP_'+across] = { door: true, plain: true, portcullis: true, across: across, swung: true, transparent: true, passable: true,
		neverRender: true, spawnable: false, indent: portcullisBox( across, 13/16, 1, 0, 1, 6.5/16, 9.5/16 ).indent, textureStem: [null] };
}
// Jammed (Ken, 7 Dec 2026: "The wrench can jam, or unjam, a portcullis. entities capable of manipulating
// doors can not move a jammed portcullis"): shut, its blocks are PORTCULLIS_JAMMED_<across> and
// PORTCULLIS_TEETH_JAMMED_<across>, the same grate with a brass wedge driven under its points at the
// floor; jammed, nothing lifts it (js/play.js, jam, lift; js/entities.js, jammedAt). Jammed up, it is
// its record's (Play.swungDoors), not its blocks'.
for( let across of [ 'X', 'Y' ] ) {
	let wedge = Object.assign( portcullisBox( across, 0, 2.5/16, 5/16, 11/16, 3/16, 13/16 ), { textureStem: 'block/brass.png' } );	// brass, bright, to be seen against the grate's iron (Ken, 8 Dec 2026, p2)
	BlockData['PORTCULLIS_TEETH_JAMMED_'+across] = Object.assign( {}, BlockData['PORTCULLIS_TEETH_'+across], { jammed: true, wedge: wedge.indent, parts: BlockData['PORTCULLIS_TEETH_'+across].parts.concat( [ wedge ] ) } );	// wedge: its box, what a tap knocks out (js/play.js, swing)
	BlockData['PORTCULLIS_JAMMED_'+across] = Object.assign( {}, BlockData['PORTCULLIS_'+across], { jammed: true } );
}
// Rising or dropping: solid, unseen (the grate is drawn moving), a tap on it says so.
BlockData.PORTCULLIS_MOVING = { door: true, plain: true, portcullis: true, moving: true, transparent: true, neverRender: true, spawnable: false, textureStem: [null] };

// UNUSED since 2 Dec 2026: the carving places no barred door now the loop back is gone (Ken, o8:
// "skip that loop back. it is nothing but trouble"), but these blocks and js/play.js's Play.unbar
// stay, for a barred door wanted again. A door barred from one side: from its hall's side a tap
// lifts the bar and the whole door opens; from the other it stays shut (js/play.js, Play.unbar).
// Its middle block bears the bar.
BlockData.BARRED_DOOR = {
	door: true,
	barred: true,
	textureStem: ['block/barred_door.png'],
};

// The bar shows only on the side it is lifted from, the hall's (Ken, 2 Dec 2026: it "should only
// show on the side that you can remove it from"); from the other the door looks barred shut, plain
// planks. So the palette's bar block (Mat BAR, js/carve.js) is a plain door as it stands, and
// Carving.toWorld turns it to face the hall: BARRED_DOOR_BAR_<face>, the bar on that one face
// (LEFT -x, RIGHT +x, FRONT -y, BACK +y; js/world.js, pushShape).
BlockData.BARRED_DOOR_BAR = {
	door: true,
	barred: true,
	textureStem: ['block/barred_door.png'],
};
for( let face of [ 'LEFT', 'RIGHT', 'FRONT', 'BACK' ] ) {
	let stem = Array(6).fill('block/barred_door.png');
	stem[ BlockDir[face] ] = 'block/barred_door_bar.png';
	BlockData['BARRED_DOOR_BAR_'+face] = { door: true, barred: true, textureStem: stem };
}

BlockData.MOSSY_ROCK = {
	textureStem: ['block/mossy_rock.png'],
};

// Water one wades through (js/carve.js: a pool, a hall's channel): a sewer's foul, a cistern's clear.
BlockData.SEWER_WATER = {
	wets: true,		// fills round what soaks beside it (js/world.js, wet)
	washes: true,
	coats: 'damp',
	transparent: true,
	hasTranslucentTextures: true,
	isFluid: true,
	muffles: true,	// Ken, 8 Dec 2026, d8: "same with water"
	gloss: 'subtle',	// a sheen, less than the oils' (Ken, 6 Dec 2026, d1)
	textureStem: ['block/sewer_water.png'],
};

BlockData.CISTERN_WATER = {
	wets: true,		// fills round what soaks beside it (js/world.js, wet)
	washes: true,
	coats: 'damp',
	transparent: true,
	hasTranslucentTextures: true,
	isFluid: true,
	muffles: true,	// Ken, 8 Dec 2026, d8: "same with water"
	gloss: 'subtle',	// a sheen, less than the oils' (Ken, 6 Dec 2026, d1)
	textureStem: ['block/cistern_water.png'],
};

BlockData.CRACKED_COBBLESTONE = {
	textureStem: ['block/cracked_cobblestone.png'],
};

BlockData.BRIDGE = {
	transparent: true,
	indent: [ 8/16, 16/16, 0, 1, 0, 1 ],
	textureStem: ['block/oak_planks.png'],
};

BlockData.CONCRETE = {
	textureStem: ['block/light_gray_concrete.png'],
};

// A bookcase (Ken, 8 Dec 2026: "book cases do in fact produce a single book. tapping a book case also
// picks up the book, and the book case visual changes. 70% of book cases are empty"; "make shelves/book
// cases have actual shelves, and if I drop an item on one, it scales down a bit so that it vertically
// fits on the shelf"): a frame of stalk planks, its back to its wall, open to the room, two shelves a
// block (boards 0..1, 7.5..8.5 and 15..16 in 16ths, the gaps 6.5 high). One with its book (shelf.holds)
// has a row of books along each lower shelf; emptied, its shelves are bare (js/dress.js, furnish, picks
// which; js/play.js, takeFromShelf). Built facing each way (turnPart), FRONT open to y low, its back to
// a wall at y high, as the pieces are; the carving puts each with its back to its wall (FacingBlocks;
// js/carve.js, toWorld, wallSide). rests: a thing comes to rest on its shelves, inside its cell, sized
// to fit the gap over it (js/play.js, fall, fitAt). The body and taps meet its parts (collideParts).
let caseFrame = [
	w16( 0, 16, 0, 16, 14.5, 16, 'oak_planks' ),		// the back
	w16( 0, 16, 0, 1, 0, 14.5, 'oak_planks' ), w16( 0, 16, 15, 16, 0, 14.5, 'oak_planks' ),	// the sides
	w16( 0, 1, 1, 15, 0, 14.5, 'oak_planks' ), w16( 7.5, 8.5, 1, 15, 0, 14.5, 'oak_planks' ), w16( 15, 16, 1, 15, 0, 14.5, 'oak_planks' ),	// the boards, to its front
];
let caseBooks = [ w16( 1, 6, 1.5, 10, 9, 14.5, 'book_spines' ), w16( 8.5, 13.5, 1.5, 8.5, 9, 14.5, 'book_spines' ) ];	// a row on each shelf, to one side, room beside it
let FacingBlocks = {};	// a family's block for each way it faces (js/carve.js, toWorld): by family, { FRONT, BACK, LEFT, RIGHT } block ids
// A bench (Ken, 13 Dec 2026: the bench "could use a lot of work"): a thick stalk seat along its wall, knee high, on two
// trestle ends, each a leg on a foot, with a rail between them under the seat. Benches in a row meet end to end. One
// sits, eats, prays or learns at it (js/activities.js, affords).
let benchParts = [
	w16( 6.5, 8, 0.25, 15.75, 4, 12.5, 'oak_planks' ),									// the seat
	w16( 5.5, 6.5, 0.75, 15.25, 4.75, 11.75, 'oak_planks' ),							// its apron, a little in
	w16( 1, 5.5, 2, 4, 6.5, 10, 'oak_log' ), w16( 1, 5.5, 12, 14, 6.5, 10, 'oak_log' ),	// the legs
	w16( 0, 1, 1.25, 4.75, 4.75, 11.75, 'oak_log' ), w16( 0, 1, 11.25, 14.75, 4.75, 11.75, 'oak_log' ),	// their feet
	w16( 2.5, 3.5, 4, 12, 7.75, 8.75, 'oak_planks' ),									// the rail
];
FacingBlocks.BENCH = {};
for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) {
	FacingBlocks.BENCH[side] = 'BENCH_'+side;
	BlockData[ 'BENCH_'+side ] = {
		affords: [ 'sit', 'eat', 'pray', 'learn' ],
		transparent: true, collideParts: true,
		parts: benchParts.map( p => turnPart( side, p ) ),
		textureStem: ['block/oak_planks.png'],
	};
}
for( let [family,parts,shelf] of [ [ 'BOOKCASE', caseFrame.concat( caseBooks ), 'book' ], [ 'BOOKCASE_EMPTY', caseFrame, null ] ] ) {
	FacingBlocks[family] = {};
	for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) {
		FacingBlocks[family][side] = family+'_'+side;
		BlockData[ family+'_'+side ] = {
			transparent: true, collideParts: true, rests: true,
			light: [ 2, 2, 2 ],
			shelf: { holds: shelf, to: shelf ? 'BOOKCASE_EMPTY_'+side : null },
			parts: parts.map( p => turnPart( side, p ) ),
			textureStem: ['block/oak_planks.png'],
		};
	}
}

// The oils (Ken, 6 Dec 2026: "a block of oil is much like a block of water - one can swim in it"):
// naphtha, motor-oil amber, its fog 3 blocks under it; pitch, black, its fog a block, and solid to
// light and shadow, as rock is (blocksLight; js/voxelLight.js). Both swum as water is (isFluid), both
// very glossy (gloss: js/world.js, js/render.js), and the fog each draws with the eye in it is its own
// (fog: Renderer.fluidFogs, its distance set in the settings). And each burning (Vox assumes a pool of
// oil burns on, steadily): a sheet of low flames over its top (flames: js/flame.js, OilFlames) and its
// light: naphtha's a torch's, a richer orange; pitch's half that, paler. (A range 3 light for a while
// on 7 Dec 2026, which Ken took back: "go back to the old way".)
let oilFlames = (hue,long) => [ { at: [ 8, 8, 12.8 ], dir: [0,0,1], long: long, wide: 0.22, hue: hue },
	{ at: [ 4, 4.5, 12.8 ], dir: [0,0,1], long: long*0.6, wide: 0.13, hue: hue }, { at: [ 12, 4, 12.8 ], dir: [0,0,1], long: long*0.7, wide: 0.13, hue: hue },
	{ at: [ 4.5, 12, 12.8 ], dir: [0,0,1], long: long*0.65, wide: 0.13, hue: hue }, { at: [ 11.5, 11.5, 12.8 ], dir: [0,0,1], long: long*0.55, wide: 0.13, hue: hue } ];
BlockData.NAPHTHA = {
	transparent: true,
	hasTranslucentTextures: true,
	isFluid: true,
	fog: 'naphtha',
	coats: 'oiled',
	gloss: 'strong',
	textureStem: ['block/naphtha.png'],
};
BlockData.NAPHTHA_BURNING = Object.assign( {}, BlockData.NAPHTHA, { coats: null, light: [ 15, 11, 5 ], flames: oilFlames( 'amber', 0.75 ) } );
BlockData.PITCH = {
	transparent: true,	// drawn as water is, its top a block's 0.8 (World.pushVertices); light it stops (blocksLight)
	blocksLight: true,
	hides: true,	// Ken, 7 Dec 2026: "a player in a two high set of pitch blocks can not be seen by anyone"
	floats: true,	// Ken, 8 Dec 2026: "pitch is so dense, that instead spears and rocks float"
	muffles: true,	// Ken, 8 Dec 2026, d8: "sound is muffled to 1 block, and only when moving. same with water"
	isFluid: true,
	fog: 'pitch',
	coats: 'pitched',
	gloss: 'strong',
	textureStem: ['block/pitch.png'],
};
BlockData.PITCH_BURNING = Object.assign( {}, BlockData.PITCH, { hides: false, coats: null, light: [ 8, 7, 5 ], flames: oilFlames( 'pale', 0.5 ) } );	// lit, it hides no one

// What freezes in the cold (js/frost.js; Ken, 13 Dec 2026: "obviously [water] freezes over"; pitch sets solid
// where water does, naphtha only on the mountain tops; guidance/Core Canon.md, "What freezes"). Ice: plain and
// solid, so it has stairs and a slab like any plain block (Slabs): a pool's top freezes over as ICE_SLAB, half a
// block, walked onto as onto a step. Frozen pitch: hard enough to walk on, brittle enough to dig out; frozen
// naphtha, waxy. Very glossy, as the oils and water are.
BlockData.ICE = {
	gloss: 'strong',
	textureStem: ['block/ice.png'],
};
BlockData.FROZEN_PITCH = {
	gloss: 'strong',
	textureStem: ['block/frozen_pitch.png'],
};
BlockData.FROZEN_NAPHTHA = {
	gloss: 'subtle',
	textureStem: ['block/frozen_naphtha.png'],
};
// Icicles, hung from the ceilings of a frozen area (js/frost.js; Ken, 13 Dec 2026: "on upper levels, giant icicles
// and frozen drips are decor"): a frozen drip, a block's spike; a giant icicle two blocks long, its top thick where
// it meets the rock, its tip on down. Each a stack of boxes narrowing down (a part's top tapers only upward). Hung
// three blocks and more over the floor, and passable all the same: decor, never in anyone's way.
let icicleParts = (rows) => rows.map( ([z0,z1,w]) => ( { indent: [ z0/16, z1/16, (8-w/2)/16, (8+w/2)/16, (8-w/2)/16, (8+w/2)/16 ] } ) );
BlockData.FROZEN_DRIP = {
	transparent: true,
	passable: true,
	gloss: 'strong',
	parts: icicleParts( [ [ 12, 16, 5 ], [ 8, 12, 3.5 ], [ 4, 8, 2.5 ], [ 1, 4, 1.5 ] ] ),
	textureStem: ['block/icicle.png'],
};
BlockData.ICICLE_TOP = {
	transparent: true,
	passable: true,
	gloss: 'strong',
	parts: icicleParts( [ [ 13, 16, 13 ], [ 9, 13, 11 ], [ 5, 9, 9.5 ], [ 0, 5, 8 ] ] ),
	textureStem: ['block/icicle.png'],
};
BlockData.ICICLE_TIP = {
	transparent: true,
	passable: true,
	gloss: 'strong',
	parts: icicleParts( [ [ 12, 16, 6.5 ], [ 8, 12, 5 ], [ 4, 8, 3.5 ], [ 1, 4, 2 ] ] ),
	textureStem: ['block/icicle.png'],
};

BlockData.LAVA = {
	spawnable: false,
	transparent: true,
	isSelfLit: true,
	light: [ 15, 11, 6 ],
	isFluid: true,
	textureStem: ['block/lava.png'],
};

BlockData.PLANK = {
	textureStem: ['block/oak_planks.png'],
};

BlockData.STONE_BRICKS = {
	textureStem: ['block/stone_bricks.png'],
};

BlockData.MOSSY_STONE_BRICKS = {
	textureStem: ['block/mossy_stone_bricks.png'],
};

BlockData.CRACKED_STONE_BRICKS = {
	textureStem: ['block/cracked_stone_bricks.png'],
};

BlockData.OAK_LOG = {
	textureStem: ['block/oak_log_top.png','block/oak_log_top.png','block/oak_log.png','block/oak_log.png','block/oak_log.png','block/oak_log.png'],
};

// A mine's door timbers (js/carve.js, CarvePalettes.mines, place 'doorpost'; Ken, 2 Dec 2026: "in
// mines, gray white tan timbers go inset to left and right of door. they are full blocks for all
// purposes, but visually they can be seen through"; 3 Dec 2026: "the timber should be a single solid
// piece of wood, a tree trunk, roundish, filling 70% of its block left to right"): one trunk
// standing, of one old timber, slimy, white and old with patches of bark (Ken, m6;
// tools/makeTextures.py, mine_timber), its end grain with rings top and bottom (mine_timber_top).
// Solid to walk, climb and the checks, a full block, as any wall; drawn as boxes (parts), so it is
// transparent, as a block of parts must be: light and an entity's sight pass its block.
// Its cross-section, a round 12 pixels of 16 across (0.75 of a block), drawn as a pixel circle is,
// in strips across the trunk that don't overlap (so no two faces fight), each a row of the circle:
// 4, 8, 10, 10, 12, 12, 12, 12, 10, 10, 8, 4 pixels wide (Ken, 6 Dec 2026: "make the timbers in
// mines more actually round, if possible. the plus shape just isn't working"; before, a square heart
// and a flat on each side, which read as a plus). Boxes [lo,hi] in the two directions across the
// trunk. Each face is cropped from its own place in its texture (js/world.js, pushShape), so the
// end grain's rings run on unbroken across the strips' ends, and the bark round the sides.
let MineTrunkSection = [
	[ [ 6, 10 ], [ 2, 3 ] ], [ [ 4, 12 ], [ 3, 4 ] ], [ [ 3, 13 ], [ 4, 6 ] ],
	[ [ 2, 14 ], [ 6, 10 ] ],
	[ [ 3, 13 ], [ 10, 12 ] ], [ [ 4, 12 ], [ 12, 13 ] ], [ [ 6, 10 ], [ 13, 14 ] ],
].map( ([p,q]) => [ p.map( v => v/16 ), q.map( v => v/16 ) ] );
// The trunk's boxes running along 'z' (standing), 'x' or 'y' (lying), as indents (down, up, left, right, front, back).
let mineTrunk = (along) => MineTrunkSection.map( ([p,q]) => ( {
	indent: along == 'z' ? [ 0, 1, p[0], p[1], q[0], q[1] ] : along == 'x' ? [ p[0], p[1], 0, 1, q[0], q[1] ] : [ p[0], p[1], q[0], q[1], 0, 1 ],
} ) );
BlockData.MINE_TIMBER = {
	transparent: true,
	parts: mineTrunk('z'),
	textureStem: ['block/mine_timber_top.png','block/mine_timber_top.png','block/mine_timber.png','block/mine_timber.png','block/mine_timber.png','block/mine_timber.png'],
};

// The lintel over a mine's doorway (Ken, 2 Dec 2026, m7: "yes timber lintel"; 3 Dec: the same trunk
// lying across the door): the trunk lying along the doorway's row, along x (place 'lintel x') or y
// ('lintel y'; js/carve.js, hallDoorways), its grain along it (mine_timber_beam, or mine_timber on a
// top face where that runs along y), its end grain at its ends. Its ends meet the posts' blocks,
// and stand 0.125 short of the posts' trunks there, each trunk inset in its own block.
BlockData.MINE_LINTEL_X = {
	transparent: true,
	parts: mineTrunk('x'),
	textureStem: ['block/mine_timber_beam.png','block/mine_timber_beam.png','block/mine_timber_top.png','block/mine_timber_top.png','block/mine_timber_beam.png','block/mine_timber_beam.png'],
};
BlockData.MINE_LINTEL_Y = {
	transparent: true,
	parts: mineTrunk('y'),
	textureStem: ['block/mine_timber.png','block/mine_timber.png','block/mine_timber_beam.png','block/mine_timber_beam.png','block/mine_timber_top.png','block/mine_timber_top.png'],
};


// A lift's deck (js/play.js, liftFrame; js/organizeMine.js): never in the world, only drawn moving
// (Renderer.shapeBuffers), a hair inside its shaft's walls; indented, so all its faces are drawn.
// Its buttons (Ken, 11 Dec 2026: "a button adjacent to the left that calls the lift to you. and then on the lift
// itself ... an up button and a down button"): brass on an iron plate, against the cell's south face (the shaft
// is always south of its landing: js/organizeMine.js). LIFT_CALL is in the world, on the landing's wall at the
// shaft's left, a tap on it calling the lift (liftCall); LIFT_PANEL only drawn, riding the lift's south wall,
// its upper button pointing up, its lower pointing down: js/play.js, liftTap.
BlockData.LIFT_CALL = {
	transparent: true,
	passable: true,
	spawnable: false,
	liftCall: true,
	parts: [
		{ indent: [ 2/16, 9/16, 5/16, 11/16, 0, 1/16 ], textureStem: ['block/forged_iron.png'] },
		{ indent: [ 4/16, 7/16, 6.5/16, 9.5/16, 1/16, 2.5/16 ], textureStem: ['block/brass.png'] },
	],
	textureStem: ['block/forged_iron.png'],
};
BlockData.LIFT_PANEL = {
	transparent: true,
	passable: true,
	spawnable: false,
	parts: [
		{ indent: [ 1/16, 11/16, 5/16, 11/16, 0, 1/16 ], textureStem: ['block/forged_iron.png'] },
		{ indent: [ 7/16, 10/16, 6.5/16, 9.5/16, 1/16, 2.5/16 ], top: [ 8/16, 8/16, 1/16, 2.5/16 ], textureStem: ['block/brass.png'] },
		{ indent: [ 3/16, 6/16, 8/16, 8/16, 1/16, 2.5/16 ], top: [ 6.5/16, 9.5/16, 1/16, 2.5/16 ], textureStem: ['block/brass.png'] },
	],
	textureStem: ['block/forged_iron.png'],
};
BlockData.LIFT_DECK = {
	transparent: true,
	spawnable: false,
	indent: [ 0, 1, 0.01, 0.99, 0.01, 0.99 ],
	textureStem: ['block/oak_planks.png'],
};

BlockData.STONE_SLAB = {
	transparent: true,
	half: true,		// stone's slab (Slabs, below), as it was before slabs were real
	spawnable: false,
	indent: [ 0/16, 8/16, 0, 1, 0, 1 ],
	textureStem: ['block/stone_bricks.png'],
};

// Classical bands of texture (c16; Ken, 6 Dec 2026), each a palette's rule (js/carve.js): a mosaic
// floor, a rosette in a border each block, so the floor repeats as a Roman one does; and rusticated
// stone, blocks with sunk margins and a rough face.
BlockData.MOSAIC = {
	textureStem: ['block/mosaic.png'],
};
BlockData.RUSTICATED = {
	textureStem: ['block/rusticated.png'],
};

BlockData.COLUMN = {
	transparent: true,
	indent: [ 0, 1, 2/16, 14/16, 2/16, 14/16 ],
	textureStem: ['block/polished_andesite.png'],
};

BlockData.POST = {
	transparent: true,
	indent: [ 0/16, 16/16, 7/16, 9/16, 7/16, 9/16 ],
	textureStem: ['block/jungle_planks.png'],
};


BlockData.COBBLESTONE = {
	textureStem: ['block/cobblestone.png'],
};

BlockData.STONE = {
	textureStem: ['block/stone.png'],
};

BlockData.BRICK = {
	textureStem: ['block/bricks.png'],

};

BlockData.SAND = {
	textureStem: ['block/sand.png'],
};

BlockData.SHELF = {
	transparent: true,
	indent: [ 14/16, 16/16, 0, 1, 0, 1 ],
	textureStem: ['block/jungle_planks.png'],
};

BlockData.JUNGLE_PLANKS = {
	textureStem: ['block/jungle_planks.png'],
};

BlockData.LECTERN_TOP = {
	textureStem: ['block/lectern_top.png'],
};

BlockData.GRAVEL = {
	textureStem: ['block/gravel.png'],
};

BlockData.IRON = {
	textureStem: ['block/iron_ore.png'],
};

BlockData.GOLD = {
	textureStem: ['block/gold_ore.png'],
};

// The mines' rock (js/organizeMine.js; Ken, 9 Dec 2026: "a mine would dig through all kinds of rock"):
// each level's band, a gold vein's quartz, and seams of ore (tools/makeTextures.py draws them).
BlockData.SLATE = {
	textureStem: ['block/slate.png'],
};

BlockData.SANDSTONE = {
	textureStem: ['block/sandstone.png'],
};

BlockData.QUARTZ = {
	textureStem: ['block/quartz.png'],
};

BlockData.COAL = {
	textureStem: ['block/coal_ore.png'],
};

BlockData.COPPER = {
	textureStem: ['block/copper_ore.png'],
};

// Salt (Ken, 10 Dec 2026): a salt mine's rock salt, by its colour, heavy and worth little until a town's
// refiner refines it; and fine salt, rarer, pure enough to be salt as it comes out of the wall.
BlockData.ROCK_SALT = {
	textureStem: ['block/rock_salt.png'],
};

BlockData.ROCK_SALT_PINK = {
	textureStem: ['block/rock_salt_pink.png'],
};

BlockData.ROCK_SALT_GREY = {
	textureStem: ['block/rock_salt_grey.png'],
};

BlockData.FINE_SALT = {
	textureStem: ['block/fine_salt.png'],
};

BlockData.DIAMOND = {
	textureStem: ['block/diamond_block.png'],
};

// A stand-in (Ken, 3 Dec 2026: for anything that needs a 3D object of its own, "a fountain, a well, an
// anvil, a statue", "just make it a little diamond shaped cube that fills about 50% of the block it is
// in"; a later worker makes the real objects): a gem, two pyramids base to base, the diamond block's
// texture, drawn fully bright so it reads as a marker. Solid. What it stands for is the town's
// (js/town.js, standIns: each one's label, in the overview and in a notice nearby).
BlockData.STAND_IN = {
	transparent: true,
	isSelfLit: true,
	parts: [
		{ indent: [ 1/16, 8/16, 7.5/16, 8.5/16, 7.5/16, 8.5/16 ], top: [ 2/16, 14/16, 2/16, 14/16 ] },
		{ indent: [ 8/16, 15/16, 2/16, 14/16, 2/16, 14/16 ], top: [ 8/16, 8/16, 8/16, 8/16 ] },
	],
	textureStem: ['block/diamond_block.png'],
};


BlockData.OBSIDIAN = {
	textureStem: ['block/obsidian.png'],
};

BlockData.GLASS = {
	transparent: true,
	hasTranslucentTextures: true,
	textureStem: ['block/glass.png']
};

BlockData.SPONGE = {
	textureStem: ['block/sponge.png'],
};

BlockData.WATER = {
	wets: true,		// fills round what soaks beside it (js/world.js, wet)
	washes: true,
	coats: 'damp',
	transparent: true,
	hasTranslucentTextures: true,
	isFluid: true,
	muffles: true,	// Ken, 8 Dec 2026, d8: "same with water"
	gloss: 'subtle',	// a sheen, less than the oils' (Ken, 6 Dec 2026, d1)
	textureStem: ['block/waterBoldBlue.png'],
};

BlockData.TNT = {
	textureStem: ['block/tnt_side.png'],
};

// Stairs (Ken, 3 Dec 2026, r13: "make stairs look like stairs"; visual only): a step drawn as a stair
// step, a full-width lower half and a back half on top, on the side up the stairs. Every plain
// whole block of one material (opaque, no shape, no light, not passable or special) has four,
// <NAME>_STAIR_<side>, the side by MouldingSides' names (STAIR_BACK climbs toward y+), so any
// theme's step material has them; the carving picks one by the stair's way up (js/carve.js,
// Carving.stepFacing). Its halves are real to the body (r14: Block.boxes): one walks up a stair half
// a block at a time, onto its lower half, then its back. To the walk check and climbing it is a
// full block, the step it is: everything that check allows, the real halves allow too. Drawn as
// boxes, so transparent, as a block of parts must be. StairHalf is where the halves meet; stairOf
// and stairUp say what each one is.
let StairHalf = 8/16;
let stairParts = (s) => {
	let back = [ StairHalf, 1, 0, 1, 0, 1 ];
	if( s % 2 == 0 ) back[s+1] = 0.5;	// a low side: from 0 to the middle
	else back[s-1] = 0.5;				// a high side: from the middle to 1
	return [ { indent: [ 0, StairHalf, 0, 1, 0, 1 ] }, { indent: back } ];
};
let hasStairs = (b) => !( b.transparent || b.indent || b.parts || b.passable || b.isFluid || b.light || b.isSelfLit || b.glowMask || b.hasTranslucentTextures || b.door || b.notable || b.climbable || b.neverRender || !b.textureStem );
let StairBases = Object.keys(BlockData).filter( key => hasStairs( BlockData[key] ) );
for( let key of StairBases ) for( let side in MouldingSides ) {
	BlockData[key+'_STAIR_'+side] = { transparent: true, spawnable: false, stairOf: key, stairUp: side, parts: stairParts( MouldingSides[side] ), textureStem: BlockData[key].textureStem.slice() };
}

// Slabs (Ken, 3 Dec 2026, r14: "real half-height blocks, so ramps and stairs can rise half a block
// at a time and feel smooth underfoot"): every stair-bearing block has one, <NAME>_SLAB, its lower
// half, solid; one stands on it half a block up, and walks up onto it as onto any step (js/body.js,
// tryStepUp). The carving's SLAB is the step's material halved (js/carve.js, toWorld). STONE_SLAB
// was there first, and is stone's.
let SlabIndent = [ 0, 0.5, 0, 1, 0, 1 ];
for( let key of StairBases ) {
	let name = key+'_SLAB';
	if( BlockData[name] ) {
		if( !BlockData[name].half ) throw new Error( 'BlockData.'+name+' is '+key+'\'s slab by its name, but isn\'t a slab (half)' );
		continue;
	}
	BlockData[name] = { transparent: true, spawnable: false, half: true, slabOf: key, indent: SlabIndent.slice(), textureStem: BlockData[key].textureStem.slice() };
}

// Wood (Ken, 3 Dec 2026: ghosts and wraiths "pass through closed doors ... primarily wood objects
// are ignored"): the blocks made mainly of wood, wood: true, which the incorporeal pass through as
// through air (js/entities.js, ghostly). Every door is wood, and every ladder; a wooden block's
// stairs and slab are too. A name here with no block is a slip, said at load.
let Wooden = [ 'WOOD', 'PLANK', 'JUNGLE_PLANKS', 'OAK_LOG', 'BRIDGE', 'POST', 'SHELF', 'BOOKCASE_FRONT', 'BOOKCASE_BACK', 'BOOKCASE_LEFT', 'BOOKCASE_RIGHT', 'BOOKCASE_EMPTY_FRONT', 'BOOKCASE_EMPTY_BACK', 'BOOKCASE_EMPTY_LEFT', 'BOOKCASE_EMPTY_RIGHT', 'LECTERN_TOP',
	'MINE_TIMBER', 'MINE_LINTEL_X', 'MINE_LINTEL_Y', 'CRATE', 'CHEST', 'CHEST_OPEN', 'CHEST_OPEN_BACK', 'CHEST_OPEN_LEFT', 'CHEST_OPEN_RIGHT', 'CHEST_TOPLESS', 'BARREL', 'TABLE', 'BENCH_FRONT', 'BENCH_BACK', 'BENCH_LEFT', 'BENCH_RIGHT', 'COT', 'WEAPON_RACK',
	'LOCKED_DOOR', 'LOCKED_DOOR_KEYHOLE', 'PLAIN_DOOR', 'PLAIN_DOOR_LATCH', 'BARRED_DOOR', 'BARRED_DOOR_BAR' ];
for( let key of Wooden ) if( !BlockData[key] ) throw new Error( 'Wooden (js/dataBlocks.js) names '+key+', which is no block' );
for( let key in BlockData ) {
	let b = BlockData[key], base = b.stairOf || b.slabOf || key;
	if( Wooden.includes( base ) || /^(LADDER|OPEN_DOOR|BARRED_DOOR_BAR)_/.test( base ) ) b.wood = true;
}

class Block {
	constructor() {
		this.textureAtlasPixelRect = [];
	}
	initFromData(key,value) {
		this.id = key;
		Object.assign( this, BlockDataDefaults, value );
		if( this.parts ) this.indent = Block.partsBounds( key, this );	// its shape, for a tap's hit (js/play.js): the box round its parts
		this.isIndented = this.indent !== undefined && this.indent !== null && this.indent !== false;
		if( this.light !== null ) {
			let ok = Array.isArray(this.light) && this.light.length==3 && this.light.every( v => Number.isInteger(v) && v>=0 && v<=15 );
			if( !ok ) {
				throw new Error( 'BlockData.'+key+'.light must be [r,g,b], each a whole number 0..15, not '+JSON.stringify(this.light) );
			}
		}
		this.indent = this.indent || Block.noIndent;
		// What the body collides with (js/body.js, Body.boxFree; r14), and a tap hits (js/play.js,
		// castRay): null, the whole block, for any block not passable; or its boxes, flat, six numbers
		// each as an indent (down, up, left, right, front, back): a slab's lower half, a stair's two
		// halves, or the parts of a block that asks for it (collideParts; Ken, 5 Dec 2026: "do it",
		// so a low wall, a fountain's rim or a stall's counter is met as its shape). A part that
		// tapers (top) is met as its whole box: boxes are upright and square, never slanted. Every
		// other shaped block is still solid as a whole block (a timber, a door, a column, the obelisk).
		if( this.collideParts ) {
			if( !this.parts ) throw new Error( 'BlockData.'+key+' has collideParts but no parts to collide as' );
			if( this.passable ) throw new Error( 'BlockData.'+key+' has collideParts but is passable: nothing collides with it' );
			if( this.half || this.stairOf ) throw new Error( 'BlockData.'+key+' has collideParts, but a slab or a stair has boxes of its own' );
		}
		// Of a block that collides as its parts, a part with collide false is only seen, never met
		// (a fountain's water: one wades into its basin).
		let met = this.collideParts ? this.parts.filter( p => p.collide !== false ) : this.parts;
		if( this.collideParts && !met.length ) throw new Error( 'BlockData.'+key+' has collideParts but every part has collide false' );
		this.boxes = this.half ? Float64Array.from( this.indent ) : this.stairOf || this.collideParts ? Float64Array.from( [].concat( ...met.map( p => p.indent ) ) ) : null;
		if( this.half && ( this.indent[0] != 0 || this.indent[1] != 0.5 ) ) throw new Error( 'BlockData.'+key+' is a slab (half) but isn\'t the lower half of its block: '+JSON.stringify(this.indent) );
		
		this.textureStem = this.textureStem || [];
		BlockDir.traverse( blockDir => {
			if( this.textureStem[blockDir] === undefined ) {
				this.textureStem[blockDir] = this.textureStem[0];
			}
		});
		return this;
	}
	getTx(world,x,y,z,blockDir) {
		console.assert( BlockDir.validate(blockDir) );
		let c = this.textureAtlasPixelRect[blockDir];
		if( c === undefined ) {
			throw new Error( 'Block '+this.id+' has no place in the block atlas for its face '+blockDir+' ('+this.textureStem[blockDir]+'): Renderer.loadBlockAtlas() sets them all, before anything is drawn' );
		}
		return c;
	}
}
Block.noIndent = [0,1,0,1,0,1];	// down, up, left, right, front, back
// A block of several boxes (parts: [{ indent, top, textureStem, collide }], js/world.js, pushShape):
// each part's indent as a block's, and top, if it has one, [left, right, front, back] across its top,
// where it narrows to. A part's own textureStem, if it has one (one name, or six as a block's, a face
// left out taking the first), is its own material, so one block can be stone and iron (Ken, 5 Dec
// 2026: town pieces); else it wears its block's. Each is cropped to the part, as a block's is.
// collide false: a part only seen, in a block that collides as its parts (collideParts). shift: [x, y,
// z] blocks it is drawn moved by, past its cell, its textures cropped as unmoved (an open chest's lid
// standing over it: js/world.js, pushShape); the box round the parts keeps to the cell.
// Checked here, so a slip shows at load, not as a hole in the drawing. Returns the box round them.
Block.partsBounds = function(key,block) {
	let where = 'BlockData.'+key+'.parts';
	if( block.indent ) throw new Error( where+': a block has parts or an indent, not both' );
	if( !block.transparent ) throw new Error( where+': a block of parts must be transparent, so the blocks round it draw their faces toward it' );
	if( !Array.isArray(block.parts) || !block.parts.length ) throw new Error( where+' must be a list of { indent, top }' );
	let b = [ 1, 0, 1, 0, 1, 0 ];
	block.parts.forEach( (p,k) => {
		let ok = (a,n) => Array.isArray(a) && a.length == n && a.every( v => typeof v == 'number' && v >= 0 && v <= 1 );
		if( !ok( p.indent, 6 ) ) throw new Error( where+'['+k+'].indent must be 6 numbers 0..1 (down, up, left, right, front, back), not '+JSON.stringify(p.indent) );
		if( p.top !== undefined && !ok( p.top, 4 ) ) throw new Error( where+'['+k+'].top must be 4 numbers 0..1 (left, right, front, back), not '+JSON.stringify(p.top) );
		if( p.collide !== undefined && ( p.collide !== false || !block.collideParts ) ) throw new Error( where+'['+k+'].collide may only be false, in a block that collides as its parts (collideParts)' );
		if( p.shift !== undefined && !( Array.isArray(p.shift) && p.shift.length == 3 && p.shift.every( v => typeof v == 'number' && Math.abs(v) <= 1 ) ) ) throw new Error( where+'['+k+'].shift must be 3 numbers, blocks -1..1 it is moved by (x, y, z), not '+JSON.stringify(p.shift) );
		if( p.shift !== undefined && block.collideParts && p.collide !== false ) throw new Error( where+'['+k+'] is shifted past its cell, so it can\'t be met as a box of its block (collide: false)' );
		if( p.textureStem !== undefined && !p.skin ) {
			let stem = typeof p.textureStem == 'string' ? [ p.textureStem ] : p.textureStem;
			if( !Array.isArray(stem) || !stem.length || stem.length > 6 || !stem.every( t => typeof t == 'string' ) ) throw new Error( where+'['+k+'].textureStem must be a texture\'s name or up to six (down, up, left, right, front, back), not '+JSON.stringify(p.textureStem) );
			// Its skin: what the renderer asks for its faces' places in the atlas (Renderer.loadBlockAtlas; js/world.js, pushShape).
			let skin = p.skin = new Block();
			skin.id = key+'.parts['+k+']';
			skin.textureStem = [];
			BlockDir.traverse( d => { skin.textureStem[d] = stem[d] === undefined ? stem[0] : stem[d]; } );
		}
		let sh = p.shift ? [ p.shift[2], p.shift[2], p.shift[0], p.shift[0], p.shift[1], p.shift[1] ] : [ 0, 0, 0, 0, 0, 0 ];	// down, up, left, right, front, back
		for( let i=0 ; i<6 ; i+=2 ) { b[i] = Math.max( 0, Math.min( b[i], p.indent[i]+sh[i] ) ); b[i+1] = Math.min( 1, Math.max( b[i+1], p.indent[i+1]+sh[i+1] ) ); }
		if( p.top ) for( let i=0 ; i<4 ; i+=2 ) { b[i+2] = Math.min( b[i+2], p.top[i] ); b[i+3] = Math.max( b[i+3], p.top[i+1] ); }
	} );
	return b;
};

let BlockType = new class {
	constructor() {
	}
	initFromData(blockData) {
		for (const [key, value] of Object.entries(blockData)) {
			console.assert( String.isUpper(key) );
			this[key] = new Block().initFromData(key,value);
		}
	}
	traverse( fn ) {
		for ( var key in this ) {
			let block = this[key];
			if ( typeof( block ) == "object" && block!==null && typeof(block.id) !==undefined ) {
				if( fn( block, key ) === false ) {
					break;
				}
			}
		}
	}
}

// The town's pieces (js/dataPieces.js: an anvil, a well, a fountain...), each cell turned each way it can face.
for( let name in PieceBlocks ) {
	if( BlockData[name] ) throw new Error( 'BlockData.'+name+' is already a block: a town piece (js/dataPieces.js) can\'t take its name' );
	BlockData[name] = PieceBlocks[name];
}
// A lit light lying about with a flame (js/play.js, Lights' glow): unseen, in its cell, the light it gives carried
// (Lights' light: Play checks they agree; no more than the carried light's 8, js/world.js, LanternBox) and its model's
// flames (js/oilLights.js), so a lamp set down burns as it did on the wall (Ken, 14 Dec 2026).
for( let [glow,model,light] of [ [ 'OIL_LAMP_GLOW', 'OIL_CUP_SMALL', [ 7, 6, 3 ] ], [ 'LARGE_OIL_LAMP_GLOW', 'OIL_CUP_LARGE', [ 8, 7, 4 ] ], [ 'CANDLE_GLOW', 'CANDLE', [ 5, 4, 2 ] ] ] ) {
	let m = OilBlocks[model] && PieceBlocks[ OilBlocks[model].FRONT ];
	if( !m || !m.flames ) throw new Error( 'BlockData.'+glow+': its model '+model+' is no lit lamp of OilBlocks with flames (js/oilLights.js)' );
	BlockData[glow] = { neverRender: true, transparent: true, passable: true, soaks: false, light: light, flames: m.flames, textureStem: [null] };
}

// Fire (Ken, 7 Dec 2026: "when player or entity touches the block that a fire vent occupies, it
// suffers 0.5 damage and is knocked away 0.3 blocks ... hitting one with your Used open hand douses
// it. touching one with your lit Use mode lantern lights it. touching a block of oil lights it, if
// there is air like space above it. that fire can spread, 3% chance per second ... to any burnable
// ... block adjacent up or down one. Casts a range 3 light"; js/fire.js). Burn: what touching a
// fire does. FireFamilies: each lit vent's family (js/oilLights.js, OilBlocks) and the family it's
// put out to, facing the same way; KindleFamilies: each cold one's and what a lantern lights it to
// (an amber jet, or what it burned with before it was put out: js/fire.js, doused). The oils: lit
// (burning, range 3: its light's brightest 3), put out, spreading, as data on their blocks.
let Burn = { hurt: 0.5, knock: 0.3, type: 'burn' };	// type: its damage type (js/itemKinds.js, DamageTypes; js/fire.js checks it)
let FireFamilies = {
	VENT_AMBER_UP: 'VENT_DRY', VENT_AMBER_OUT: 'VENT_DRY', VENT_PALE_UP: 'VENT_DRY', VENT_BLUE_UP: 'VENT_DRY', VENT_BLUE_OUT: 'VENT_DRY',
	VENT_GREEN_UP: 'VENT_DRY', VENT_PITCH: 'VENT_PITCH_DRY', FLOOR_VENT_AMBER: 'FLOOR_VENT_DRY', FLOOR_VENT_BLUE: 'FLOOR_VENT_DRY', FLOOR_VENT_GREEN: 'FLOOR_VENT_DRY' };
let KindleFamilies = { VENT_DRY: 'VENT_AMBER_UP', VENT_PITCH_DRY: 'VENT_PITCH', FLOOR_VENT_DRY: 'FLOOR_VENT_AMBER' };
for( let [table,field] of [ [ FireFamilies, 'dousesTo' ], [ KindleFamilies, 'lightsTo' ] ] ) for( let from in table ) {
	let a = OilBlocks[from], b = OilBlocks[ table[from] ];
	if( !a || !b ) throw new Error( 'js/dataBlocks.js, '+( field == 'dousesTo' ? 'FireFamilies' : 'KindleFamilies' )+': '+( a ? table[from] : from )+' is no family of OilBlocks (js/oilLights.js)' );
	for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) {
		BlockData[ a[side] ][field] = b[side];
		if( field == 'dousesTo' ) BlockData[ a[side] ].fire = Burn;
	}
}
// Oil sprayed from a vent put out (Ken, 9 Dec 2026: "stopping the flame of a naphtha or pitch [weeping] vent,
// to me seems like it will then spray out in a fan across perhaps 3 blocks distance. anyone in the spray gets
// covered in oil"): the oil that fed its flame, burned no longer, sprays from its crack till it's lit again
// (js/fire.js, sprays). The naphtha vents (amber and pale) and the pitch vent; a gas vent (blue, green) only
// goes cold. A wall's crack sprays out from the wall, long blocks at most, in a fan fan degrees across; a
// floor's, straight up, falls all round it within long. color: its drops'; coats: the wetness it gives.
let NaphthaSpray = { coats: 'oiled', long: 3, fan: 70, color: [ 0.62, 0.4, 0.1 ] }, PitchSpray = { coats: 'pitched', long: 3, fan: 70, color: [ 0.07, 0.06, 0.05 ] };
let Sprays = { VENT_AMBER_UP: NaphthaSpray, VENT_AMBER_OUT: NaphthaSpray, VENT_PALE_UP: NaphthaSpray, VENT_PITCH: PitchSpray,
	FLOOR_VENT_AMBER: { ...NaphthaSpray, long: 1.5, fan: 360 } };
for( let from in Sprays ) {
	let a = OilBlocks[from];
	if( !a || !FireFamilies[from] ) throw new Error( 'js/dataBlocks.js, Sprays: '+from+' is no lit vent of FireFamilies' );
	for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) {
		if( !( BlockData[ a[side] ].flames && BlockData[ a[side] ].flames.length ) ) throw new Error( 'js/dataBlocks.js, Sprays: '+a[side]+' has no flame to spray from' );
		BlockData[ a[side] ].sprays = Sprays[from];
	}
}
// Gas leaking from a gas vent put out (Ken, 9 Dec 2026, d1: "yes", as a naphtha vent sprays): the green marsh-gas
// vents and the blue, thinner and under more pressure, faster; blocks of gas a second (js/gas.js; js/fire.js, douse).
let GasVents = { VENT_GREEN_UP: 1, FLOOR_VENT_GREEN: 1, VENT_BLUE_UP: 1.5, VENT_BLUE_OUT: 1.5, FLOOR_VENT_BLUE: 1.5 };
for( let from in GasVents ) {
	let a = OilBlocks[from];
	if( !a || !FireFamilies[from] ) throw new Error( 'js/dataBlocks.js, GasVents: '+from+' is no lit vent of FireFamilies' );
	for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) BlockData[ a[side] ].gasWhenOut = GasVents[from];
}
// A seep of marsh gas (a gas zone's: js/gas.js, zones): blocks of gas a second it leaks, and the lit vent it burns as
// once lit (by a hand's lantern, or a blast: js/gas.js, lightLeak), which, put out, leaks again (GasVents).
let GasSeeps = { GAS_SEEP: { leaks: 1, lightsTo: 'FLOOR_VENT_GREEN' } };
for( let from in GasSeeps ) {
	let a = OilBlocks[from], b = OilBlocks[ GasSeeps[from].lightsTo ];
	if( !a || !b || !FireFamilies[ GasSeeps[from].lightsTo ] ) throw new Error( 'js/dataBlocks.js, GasSeeps: '+( a ? GasSeeps[from].lightsTo+' is no lit vent of FireFamilies' : from+' is no family of OilBlocks' ) );
	for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) Object.assign( BlockData[ a[side] ], { leaks: GasSeeps[from].leaks, lightsTo: b[side] } );
}
let OilFire = { spreads: 0.03, fire: Burn };
Object.assign( BlockData.NAPHTHA, { lightsTo: 'NAPHTHA_BURNING', kindleNeedsAir: true, burnable: true } );
Object.assign( BlockData.PITCH, { lightsTo: 'PITCH_BURNING', kindleNeedsAir: true, burnable: true } );
Object.assign( BlockData.NAPHTHA_BURNING, OilFire, { dousesTo: 'NAPHTHA' } );
Object.assign( BlockData.PITCH_BURNING, OilFire, { dousesTo: 'PITCH' } );

// What blows break (Ken, 7 Dec 2026: "whacking a wooden (stalk) door with a weapon does regular
// damage and doors have 5 hp. chests, crates, etc all have 1.5 hp, and burst same as entities when
// they die ... basically all containers can ... all yield their treasure when destroyed, as if you had
// tapped them"; the bone piles "can be attacked"): by kind, the hp each takes and what breaking it
// gives (as: js/play.js, BreakAs: a door's blocks all gone, a container opened, bones searched, a
// rack's weapon taken); by block, its kind and the colour its pieces fly in (bits). Every wooden
// door's block is a door's (door and wood: locked, plain, barred, open; never a portcullis, iron).
// whole: which blocks are one thing, its hp shared (js/play.js, breakKey): 'touching', every block of the
// kind touching it (a door's two, open or shut); 'column', the same block above and below (a rack's two).
// The stalk furniture (Ken, 8 Dec 2026: "wooden (stalk) furniture gets 5 hp, and busts into a stack of
// five stalk planks"): tables, benches, cots and bookcases (js/play.js, breakFurniture).
let BreakKinds = { door: { hp: 5, whole: 'touching' }, container: { hp: 1.5, whole: null }, bones: { hp: 1.5, whole: null }, rack: { hp: 1.5, whole: 'column' }, furniture: { hp: 5, whole: 'column' } };
let Stalk = [ 0.45, 0.31, 0.18 ], Bone = [ 0.84, 0.8, 0.68 ];
let Breakables = {
	CHEST: [ 'container', [ 0.5, 0.33, 0.17 ] ], CHEST_TOPLESS: [ 'container', [ 0.5, 0.33, 0.17 ] ],
	CHEST_OPEN: [ 'container', [ 0.5, 0.33, 0.17 ] ], CHEST_OPEN_BACK: [ 'container', [ 0.5, 0.33, 0.17 ] ], CHEST_OPEN_LEFT: [ 'container', [ 0.5, 0.33, 0.17 ] ], CHEST_OPEN_RIGHT: [ 'container', [ 0.5, 0.33, 0.17 ] ],
	BARREL: [ 'container', [ 0.52, 0.36, 0.2 ] ], BARREL_OPEN: [ 'container', [ 0.52, 0.36, 0.2 ] ], CRATE: [ 'container', [ 0.58, 0.45, 0.27 ] ],
	SACKS: [ 'container', [ 0.7, 0.62, 0.45 ] ], URN: [ 'container', [ 0.62, 0.4, 0.28 ] ],
	BONE_PILE: [ 'bones', Bone ], BONES: [ 'bones', Bone ], BONES_SKULL: [ 'bones', Bone ], BONES_SKULL_BACK: [ 'bones', Bone ], BONES_SKULL_LEFT: [ 'bones', Bone ], BONES_SKULL_RIGHT: [ 'bones', Bone ],
	WEAPON_RACK: [ 'rack', Stalk ],
	TABLE: [ 'furniture', Stalk ], COT: [ 'furniture', Stalk ],
};
for( let family in FacingBlocks ) for( let side in FacingBlocks[family] ) Breakables[ FacingBlocks[family][side] ] = [ 'furniture', Stalk ];	// the bookcases and benches
for( let key in BlockData ) if( BlockData[key].door && BlockData[key].wood ) Breakables[key] = [ 'door', Stalk ];
// What a hammer builds (Ken, 8 Dec 2026: "if holding a hammer ... in use mode, and I tap a floor
// location, a grid of buildables shows up on screen. use your judgement, but most containers are
// buildable, and many wooden/stalk things that appear in town. four stalk are always required in
// inventory, except chest and barrel require six ... Anything requiring a skilled trade to use requires
// ten planks. all such objects, when destroyed, yield the same plank count required to build them"):
// each by name, planks (stalk planks), and what it's made of: blocks, a column of blocks bottom up;
// family, a bookcase's (FacingBlocks), tall blocks high, turned to face the one building it; or piece, a
// town piece (js/dataPieces.js, TownPieces), all its cells, turned so. also: other blocks the same thing
// becomes (a chest opened, a bookcase full) that break into its planks too. js/play.js, Build, builds
// them. Containers but the sack (cloth) and the urn (clay); the stalk furniture; the town's stalk pieces,
// a trade's at TradePlanks.
let BuildPlanks = 4, BigPlanks = 6, TradePlanks = 10;
let Buildables = {
	'chest':			{ planks: BigPlanks, blocks: [ 'CHEST' ], also: [ 'CHEST_OPEN', 'CHEST_OPEN_BACK', 'CHEST_OPEN_LEFT', 'CHEST_OPEN_RIGHT', 'CHEST_TOPLESS' ] },
	'barrel':			{ planks: BigPlanks, blocks: [ 'BARREL' ], also: [ 'BARREL_OPEN' ] },
	'crate':			{ planks: BuildPlanks, blocks: [ 'CRATE' ], also: [] },
	'table':			{ planks: BuildPlanks, blocks: [ 'TABLE' ], also: [] },
	'bench':			{ planks: BuildPlanks, family: 'BENCH', tall: 1, also: Object.values( FacingBlocks.BENCH ) },
	'cot':				{ planks: BuildPlanks, blocks: [ 'COT' ], also: [] },
	'bookcase':			{ planks: BuildPlanks, family: 'BOOKCASE_EMPTY', tall: 2, also: Object.values( FacingBlocks.BOOKCASE ) },
	'weapon rack':		{ planks: BuildPlanks, blocks: [ 'WEAPON_RACK', 'WEAPON_RACK' ], also: [] },
	'door':				{ planks: BuildPlanks, blocks: [ 'PLAIN_DOOR_LATCH', 'PLAIN_DOOR' ], also: Object.keys( BlockData ).filter( k => BlockData[k].door && BlockData[k].wood && k != 'PLAIN_DOOR' && k != 'PLAIN_DOOR_LATCH' ) },	// every wooden door, shut or open, breaks into a door's planks
	'training dummy':	{ planks: BuildPlanks, piece: 'trainingDummy', also: [] },
	'bow rack':			{ planks: BuildPlanks, piece: 'bowRack', also: [] },
	'sickbed':			{ planks: BuildPlanks, piece: 'sickbed', also: [] },
	'workbench':		{ planks: TradePlanks, piece: 'workbench', also: [] },	// a carpenter's
	'writing desk':		{ planks: TradePlanks, piece: 'writingDesk', also: [] },	// a scribe's
	'jeweler\'s bench':	{ planks: TradePlanks, piece: 'jewelersBench', also: [] },
	'easel':			{ planks: TradePlanks, piece: 'easel', also: [] },		// a painter's
	'brewing vat':		{ planks: TradePlanks, piece: 'brewingVat', also: [] },	// a brewer's
	'spinning wheel':	{ planks: TradePlanks, piece: 'spinningWheel', also: [] },	// a spinner's
};
// The made pieces (js/madeLooks.js, tools/make.js): each a buildable, its planks the maker's rule's, as the town pieces above.
for( let id in MadeLooks.pieces ) {
	if( Buildables[id] ) throw new Error( 'Buildables: '+id+' has a made piece (js/madeLooks.js) and a row here: one or the other' );
	Buildables[id] = { planks: MadeLooks.pieces[id].planks, piece: madeKey( id ), also: [] };
}
// Each buildable's cells facing side (FRONT: toward y low, as the pieces): [ [dx,dy,dz,block id] ], from
// the block it's built on top of's cell above.
let pieceTurn = (side,[x,y,z]) => side == 'FRONT' ? [x,y,z] : side == 'BACK' ? [-x,-y,z] : side == 'LEFT' ? [y,-x,z] : [-y,x,z];	// as js/dataPieces.js turns a cell's place
let buildCells = (name,side) => {
	let k = Buildables[name];
	if( k.blocks ) return k.blocks.map( (id,i) => [ 0, 0, i, id ] );
	if( k.family ) return Array.from( { length: k.tall }, (_,i) => [ 0, 0, i, FacingBlocks[k.family][side] ] );
	let p = TownPieces[k.piece];
	return p.cells.map( c => pieceTurn( side, c.at ).concat( [ c.blocks[ p.symmetric ? 'FRONT' : side ] ] ) );
};
for( let name in Buildables ) {
	let k = Buildables[name];
	if( !( k.planks > 0 ) || !Array.isArray( k.also ) || [ k.blocks, k.family, k.piece ].filter( v => v ).length != 1 ) throw new Error( 'Buildables.'+name+' (js/dataBlocks.js) is { planks, one of blocks, family (and tall) or piece, also }, not '+JSON.stringify( k ) );
	if( k.family && !( FacingBlocks[k.family] && k.tall > 0 ) ) throw new Error( 'Buildables.'+name+': '+k.family+' is no family of FacingBlocks, or no tall' );
	if( k.piece && !TownPieces[k.piece] ) throw new Error( 'Buildables.'+name+': '+k.piece+' is no town piece (js/dataPieces.js, TownPieces)' );
	let ids = new Set( k.also );
	for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) for( let c of buildCells( name, side ) ) ids.add( c[3] );
	for( let id of ids ) {
		let b = BlockData[id];
		if( !b ) throw new Error( 'Buildables.'+name+' names '+id+', which is no block' );
		if( b.planks !== undefined && b.planks !== k.planks ) throw new Error( 'Buildables: '+id+' is both '+b.thing+'\'s and '+name+'\'s' );
		b.planks = k.planks;
		if( k.piece ) { b.thing = name; Breakables[id] = [ 'furniture', Stalk, 'thing' ]; }	// a piece's cells, one thing, broken together
	}
}
for( let key in Breakables ) {
	let [as,bits,whole] = Breakables[key];	// whole: optional, its kind's but for a piece's cells (Buildables)
	if( !BlockData[key] ) throw new Error( 'Breakables (js/dataBlocks.js) names '+key+', which is no block' );
	if( !BreakKinds[as] ) throw new Error( 'Breakables.'+key+' breaks as '+as+', not one of '+Object.keys(BreakKinds).join(', ') );
	BlockData[key].breaks = { hp: BreakKinds[as].hp, as: as, bits: bits, whole: whole === undefined ? BreakKinds[as].whole : whole };
}
// The plain blocks, all dug out whole (Ken, 11 Dec 2026: "lets just make all plain blocks diggable", in
// every area, not only a mine's rock): any whole solid block of stone or brick, seen through by nothing,
// not wood, not a fluid, nothing one opens, searches or carries, no light. Stone digs as rock, brick as
// brick (Ken, 7 Dec 2026, d2: no rock "from brick, but climbable stone yes as well as other stone
// blocks"). NotPlain: whole solid blocks that aren't: a trap's parts (a tap on them is the trap's),
// furniture, bone, and the old test blocks; the dirt, sand, salt and ores dig as their own (DigsAs).
let NotPlain = new Set( [ 'PLATE', 'NOZZLE', 'SPEAR_BUTTON', 'SPEAR_WALL', 'ALTAR', 'RUNNER', 'SKULL_WALL', 'BONE_WALL', 'SKULL_BAND', 'DIAMOND', 'SPONGE', 'TNT' ] );
for( let key of NotPlain ) if( !BlockData[key] ) throw new Error( 'NotPlain (js/dataBlocks.js) names '+key+', which is no block' );
// Stone the rule passes over (the climbable stone's glowing moss gives light).
let AlsoPlain = [ 'CLIMBING_MOSS' ];
for( let key of AlsoPlain ) if( !BlockData[key] ) throw new Error( 'AlsoPlain (js/dataBlocks.js) names '+key+', which is no block' );
let plainOf = (key) => {
	let b = BlockData[key];
	if( AlsoPlain.includes(key) ) return 'rock';
	if( NotPlain.has(key) || b.passable || b.isFluid || b.transparent || b.wood || b.parts || b.indent || b.notable || b.door || b.bones || b.breaks || b.light || b.isUnknown || b.neverRender ) return null;
	return key.includes('BRICK') ? 'brick' : 'rock';
};
// Digging (Ken, 10 Dec 2026: "the walls need to be mineable with pickaxe, and dirt diggable with shovel.
// shovel doesnt work on rock, pickaxe does work on dirt"; "salt can definitely be mined, and shovel
// works"; "make ore 3 strikes, same as rock"; js/play.js, dig), in every area (Ken, 11 Dec 2026). What
// a block takes out whole, by its kind: the strikes it takes, the tools that dig it, and what it yields,
// a thing's name, or null: nothing to carry (dirt, sand, gravel and broken brick spill away).
let DigKinds = {
	dirt:		{ strikes: 1, tools: { pickaxe: true, shovel: true }, yields: null },
	sand:		{ strikes: 1, tools: { shovel: true },                yields: null },
	gravel:		{ strikes: 1, tools: { shovel: true },                yields: null },
	salt:		{ strikes: 2, tools: { pickaxe: true, shovel: true }, yields: 'rock salt' },	// Ken: heavy, worth little till refined
	'fine salt':{ strikes: 2, tools: { pickaxe: true, shovel: true }, yields: 'salt' },		// Ken: "such high quality salt that it is just a refined salt"
	rock:		{ strikes: 3, tools: { pickaxe: true },               yields: 'rock' },
	brick:		{ strikes: 3, tools: { pickaxe: true },               yields: null },
	gold:		{ strikes: 3, tools: { pickaxe: true },               yields: 'gold ore' },
	ore:		{ strikes: 3, tools: { pickaxe: true },               yields: 'rock' },	// iron, copper, coal: rock till they've a use
};
// Each block's kind of digging; every other plain block (plainOf) digs as rock or brick. Never the
// bedrock: the edge one can't dig past (Ken: "an edge limit probably exists").
let DigsAs = {
	DIRT: 'dirt', SAND: 'sand', GRAVEL: 'gravel',
	ROCK_SALT: 'salt', ROCK_SALT_PINK: 'salt', ROCK_SALT_GREY: 'salt', FINE_SALT: 'fine salt',
	GOLD: 'gold', IRON: 'ore', COPPER: 'ore', COAL: 'ore', QUARTZ: 'rock',
};
let NeverDug = [ 'BEDROCK' ];
for( let key in DigsAs ) {
	if( !BlockData[key] ) throw new Error( 'DigsAs (js/dataBlocks.js) names '+key+', which is no block' );
	if( !DigKinds[ DigsAs[key] ] ) throw new Error( 'DigsAs.'+key+' digs as '+DigsAs[key]+', none of DigKinds' );
	BlockData[key].digs = DigKinds[ DigsAs[key] ];
}
for( let key in BlockData ) if( !BlockData[key].digs && plainOf(key) ) BlockData[key].digs = DigKinds[ plainOf(key) ];
for( let key of NeverDug ) { if( !BlockData[key] ) throw new Error( 'NeverDug (js/dataBlocks.js) names '+key+', which is no block' ); BlockData[key].digs = null; }
// What an empty flask takes up (Ken, 7 Dec 2026: "Use mode on naptha, pitch, or water removes said
// block (with no water dynamics yet) and give a Vial of X"; 8 Dec: vials and flasks are one glass
// flask): by block, the flask it fills. Not burning oil: fire first goes out.
let Fills = { NAPHTHA: 'flask of naphtha', PITCH: 'flask of pitch', WATER: 'flask of water', SEWER_WATER: 'flask of water', CISTERN_WATER: 'flask of water' };
for( let key in Fills ) {
	if( !BlockData[key] ) throw new Error( 'Fills (js/dataBlocks.js) names '+key+', which is no block' );
	BlockData[key].fills = Fills[key];
}
// Open fire (Ken, 8 Dec 2026: "throwing a vial of either form of oil onto any lit thing, except probably the
// lantern because it's completely enclosed, needs to cause a gout of fire ... the gout ... uses a chosen
// centroid on that object"; and lava, "flame gouts from thrown flasks can also erupt when it collides with
// lava"): each block with flames drawn over it, the middle of them, each flame's middle (from its root,
// half its length along its way) taken alike (a candle's three, a pan's, burning oil's five); a lantern
// draws none (its glass glows), so has none. A fire with no flames drawn says its own (a forge's coals: its
// cell's flameAt, js/dataPieces.js; FlameAt here).
let FlameAt = { LAVA: [ 0.5, 0.5, 0.5 ] };
for( let key in FlameAt ) {
	if( !BlockData[key] ) throw new Error( 'FlameAt (js/dataBlocks.js) names '+key+', which is no block' );
	BlockData[key].flameAt = FlameAt[key];
}
for( let key in BlockData ) {
	let d = BlockData[key];
	if( !d.flameAt && d.flames && d.flames.length ) {
		let sum = [ 0, 0, 0 ];
		for( let f of d.flames ) {
			let l = Math.hypot( ...f.dir );
			for( let i=0 ; i<3 ; ++i ) sum[i] += f.at[i]/16 + f.dir[i]/l*f.long/2;
		}
		d.flameAt = sum.map( v => Math.max( 0, Math.min( 1, v/d.flames.length ) ) );
	}
	if( d.flameAt && !( d.flameAt.length == 3 && d.flameAt.every( v => v >= 0 && v <= 1 ) ) ) throw new Error( 'BlockData.'+key+'.flameAt is '+JSON.stringify( d.flameAt )+', not [x,y,z] in its cell, each 0..1' );
}
BlockType.initFromData(BlockData);
// Each stair-bearing block's four stairs by the side up: block.stairs.BACK, and so on.
for( let key of StairBases ) {
	BlockType[key].stairs = {};
	for( let side in MouldingSides ) BlockType[key].stairs[side] = BlockType[key+'_STAIR_'+side];
	BlockType[key].slab = BlockType[key+'_SLAB'];	// and its slab (Slabs)
}

for( let key in BlockData ) for( let f of [ 'dousesTo', 'lightsTo', 'snuffsTo', 'relightsTo' ] ) {
	let to = BlockData[key][f];
	if( to && !BlockType[to] ) throw new Error( 'BlockData.'+key+'.'+f+' is '+to+', no block (js/dataBlocks.js, Fire; js/oilLights.js, Lamps)' );
	if( f == 'lightsTo' && to && !( BlockType[to].fire || BlockType[to].light ) ) throw new Error( 'BlockData.'+key+' lights to '+to+', which neither burns nor shines' );
}
// Every block type by its index: the world stores a cell as the index of its block (js/world.js).
let BlockList = [];
BlockType.traverse( block => {
	block.index = BlockList.length;
	BlockList.push(block);
});

// Whether a block fills its cell (fillsCell: Ken, 7 Dec 2026: "whether something fully fills its block
// should be a flag"): a block's data may say; unsaid, it's its shape's, filling it unless it's parts or
// indented. And what an ooze seeps through (seepable; Ken: "oozes go right through any closed
// portcullis. They also walk through the door adjacent timbers. things that do not actually fully fill
// their space as a block are basically walkable by ooze"): every solid block that doesn't fill its cell
// (a portcullis, a timber, a crate, furniture), but a slab or a stair, whose tops are floor. A body
// that seeps (js/body.js, seeps; js/entities.js, Senses seeps) meets none of them.
for( let b of BlockList ) {
	if( b.fillsCell !== true && b.fillsCell !== false && b.fillsCell !== null ) throw new Error( 'BlockData.'+b.id+': fillsCell must be true, false, or null (its shape\'s), not '+b.fillsCell );
	if( b.fillsCell === null ) b.fillsCell = !b.parts && ( !b.indent || ( b.indent[0] == 0 && b.indent[1] == 1 && b.indent[2] == 0 && b.indent[3] == 1 && b.indent[4] == 0 && b.indent[5] == 1 ) );
	b.seepable = !b.passable && !b.isFluid && !b.fillsCell && !b.half && !b.stairOf;
	if( b.soaks !== true && b.soaks !== false && b.soaks !== null ) throw new Error( 'BlockData.'+b.id+': soaks must be true, false, or null (unsaid: every block not filling its cell, no fluid nor air), not '+b.soaks );
	if( b.soaks === null ) b.soaks = !b.fillsCell && !b.isFluid && !b.neverRender && !b.isUnknown;
	if( typeof b.wets != 'boolean' ) throw new Error( 'BlockData.'+b.id+'.wets is '+JSON.stringify( b.wets )+', not true or false (the wetness a fluid gives is its coats)' );
	if( b.coats && !b.isFluid ) throw new Error( 'BlockData.'+b.id+' coats but is no fluid' );
	if( b.wets && !b.isFluid ) throw new Error( 'BlockData.'+b.id+' wets but is no fluid' );
}

return {
	BlockList: BlockList,
	Block: Block,
	BlockType: BlockType,
	BlockDir: BlockDir,
	FacingBlocks: FacingBlocks,	// the bookcases, built facing each way (js/carve.js, toWorld)
	Buildables: Buildables,		// what a hammer builds (js/play.js, Build)
	BuildPlanks: BuildPlanks, TradePlanks: TradePlanks,	// the maker's rule for a made piece's planks (tools/make.js)
	buildCells: buildCells,
}

});
