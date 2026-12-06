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
	bones: false,			// bones: searched for gold, and the dead mind them (js/play.js, search; js/monsters.js, bonesFrom)
	notable: false,			// a container (js/play.js, Containers) or a key's plinth: the chasm spares it (js/rift.js, Notable)
	glowMask: false,		// its texture's alpha marks what glows: 255 lit as usual, 128 or less fully bright (js/render.js)
	half: false,			// a slab: the lower half of its block, solid; one stands on it half a block up (r14; Slabs, below)
	collideParts: false,	// a block of parts, solid, that the body meets as its parts' boxes, not its whole cell (Block.boxes)
	wood: false,			// made mainly of wood: the incorporeal pass through it as through air (Wooden, below; js/monsters.js, ghostly)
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

// A torch lying on the floor, flush with it, at a rough cave hall's squeeze: a crawl ahead (js/dress.js,
// squeezeHall; Ken, 2 Dec 2026: "it needs a torch laying on the ground flush with the floor"). A torch's
// light, and no collision. The block is a sixteenth high on the floor, and its top shows the whole torch
// lying along y, its flame toward y's low side (front): a top face's texture columns run along x and its
// rows along y, the image's top row at the front, as a full block's (js/world.js, pushShape), so it crops
// the flame's columns 6..10 and the torch's rows 1..16. (Until 3 Dec 2026 its box ran along x, counting
// on pushShape's crossed top crop, which drew it squashed into the box's 4/16 across y and stretched
// along x; with the crop fixed, a torch along x would need its texture turned.)
BlockData.FLOOR_TORCH = {
	transparent: true,
	isSelfLit: true,
	passable: true,
	light: [ 15, 13, 10 ],	// as TORCH
	indent: [ 0/16, 1/16, 6/16, 10/16, 1/16, 16/16 ],
	textureStem: ['block/torch.png'],
};

// Dungeon lights by strength (js/room.js, Light; js/carve.js, LightMat): a candle on the floor,
// a sconce or a torch on the wall, a brazier on the floor with its flame above it. The candle and
// sconce reuse the torch's shape (a texture is cropped to the shape, so a smaller one loses its
// flame) and give less light.
BlockData.CANDLE = {
	transparent: true,
	isSelfLit: true,
	passable: true,
	light: [ 9, 7, 4 ],
	indent: [ 0/16, 15/16, 7/16, 9/16, 7/16, 9/16 ],
	textureStem: ['block/torch.png'],
};

BlockData.SCONCE = {
	transparent: true,
	isSelfLit: true,
	passable: true,
	light: [ 12, 10, 7 ],
	indent: [ 0/16, 15/16, 7/16, 9/16, 7/16, 9/16 ],
	textureStem: ['block/torch.png'],
};

BlockData.BRAZIER = {
	transparent: true,
	isSelfLit: true,
	light: [ 15, 14, 11 ],
	indent: [ 0/16, 16/16, 3/16, 13/16, 3/16, 13/16 ],	// full height, so its flame sits on it
	textureStem: ['block/obsidian.png','block/lava.png','block/obsidian.png','block/obsidian.png','block/obsidian.png','block/obsidian.png'],
};

BlockData.FLAME = {
	transparent: true,
	isSelfLit: true,
	passable: true,
	light: [ 15, 13, 9 ],
	indent: [ 0/16, 9/16, 4/16, 12/16, 4/16, 12/16 ],
	textureStem: ['block/lava.png'],
};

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
BlockData.GOUT_LIGHT = {
	neverRender: true,
	transparent: true,
	passable: true,
	light: [ 15, 12, 7 ],
	textureStem: [null],
};

// A dilapidated dungeon's lights gone out (js/carve.js, light): a torch's bare stick, charred at
// the top, and a brazier with only ash in it.
BlockData.SPENT_TORCH = {
	transparent: true,
	passable: true,
	indent: [ 0/16, 10/16, 7/16, 9/16, 7/16, 9/16 ],	// the stick's rows of the texture, 6..16
	textureStem: ['block/spent_torch.png'],
};

BlockData.COLD_BRAZIER = {
	transparent: true,
	indent: [ 0/16, 16/16, 3/16, 13/16, 3/16, 13/16 ],
	textureStem: ['block/obsidian.png','block/ash.png','block/obsidian.png','block/obsidian.png','block/obsidian.png','block/obsidian.png'],
};

// Dressing (js/dress.js; js/carve.js, dressRoom and fillNiches): loot, the dead in their niches,
// and rubble. Each texture is cropped to its shape, so a low block shows its texture's bottom rows.
BlockData.CHEST = {
	notable: true,
	transparent: true,
	indent: [ 0/16, 14/16, 1/16, 15/16, 1/16, 15/16 ],
	textureStem: ['block/chest_side.png','block/chest_top.png','block/chest_side.png','block/chest_side.png','block/chest_side.png','block/chest_side.png'],
};

// A key's plinth: its key rests on top, a thing to pick up (js/play.js; js/carve.js, keyItems).
BlockData.PLINTH = {
	notable: true,
	transparent: true,
	indent: [ 0/16, 12/16, 3/16, 13/16, 3/16, 13/16 ],
	textureStem: ['block/polished_andesite.png','block/plinth_top.png','block/polished_andesite.png','block/polished_andesite.png','block/polished_andesite.png','block/polished_andesite.png'],
};

// The dead in a niche fill its floor edge to edge, so a niche's blocks read as one heap (or one
// body), not a row of boxes; the heap's skull is at one end (js/carve.js, fillNiches).
BlockData.BONES = {
	transparent: true,
	bones: true,
	indent: [ 0/16, 3/16, 0, 1, 0, 1 ],
	textureStem: ['block/bones_side.png','block/bones_top.png','block/bones_side.png','block/bones_side.png','block/bones_side.png','block/bones_side.png'],
};

BlockData.BONES_SKULL = {
	transparent: true,
	bones: true,
	indent: [ 0/16, 3/16, 0, 1, 0, 1 ],
	textureStem: ['block/bones_side.png','block/bones_skull.png','block/bones_side.png','block/bones_side.png','block/bones_side.png','block/bones_side.png'],
};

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

BlockData.COT = {
	transparent: true,
	indent: [ 0/16, 7/16, 0, 1, 0, 1 ],
	textureStem: ['block/oak_planks.png','block/cot_top.png','block/cot_side.png','block/cot_side.png','block/cot_side.png','block/cot_side.png'],
};

BlockData.TABLE = {
	transparent: true,
	indent: [ 0/16, 14/16, 0, 1, 0, 1 ],
	textureStem: ['block/table_side.png','block/oak_planks.png','block/table_side.png','block/table_side.png','block/table_side.png','block/table_side.png'],
};

// A plank bench against a foyer's wall (the way home's room; Ken, 3 Dec 2026, l3: "nope it is a
// foyer."): a cot's low frame under a plank seat. Nothing in it: not a Notable.
BlockData.BENCH = {
	transparent: true,
	indent: [ 0/16, 7/16, 0, 1, 0, 1 ],
	textureStem: ['block/oak_planks.png','block/oak_planks.png','block/cot_side.png','block/cot_side.png','block/cot_side.png','block/cot_side.png'],
};

BlockData.BARREL = {
	notable: true,
	transparent: true,
	indent: [ 0/16, 15/16, 2/16, 14/16, 2/16, 14/16 ],
	textureStem: ['block/barrel_top.png','block/barrel_top.png','block/barrel_side.png','block/barrel_side.png','block/barrel_side.png','block/barrel_side.png'],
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
BlockData.URN = {
	notable: true,
	transparent: true,
	indent: [ 0/16, 13/16, 4/16, 12/16, 4/16, 12/16 ],
	textureStem: ['block/urn.png'],
};

BlockData.ALTAR = {
	textureStem: ['block/polished_stone.png','block/altar_top.png','block/altar_side.png','block/altar_side.png','block/altar_side.png','block/altar_side.png'],
};

BlockData.BONE_PILE = {
	transparent: true,
	bones: true,
	indent: [ 0/16, 7/16, 0, 1, 0, 1 ],
	textureStem: ['block/bones_side.png','block/bones_top.png','block/bones_side.png','block/bones_side.png','block/bones_side.png','block/bones_side.png'],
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

// A cave's glowing mushrooms: a small one on the floor in place of a candle, which one walks
// through like one; a cluster against the wall (a prop), which one doesn't.
BlockData.GLOWSHROOM = {
	transparent: true,
	isSelfLit: true,
	passable: true,
	light: [ 4, 8, 11 ],
	indent: [ 0/16, 8/16, 4/16, 12/16, 4/16, 12/16 ],
	textureStem: ['block/mushrooms.png'],
};

BlockData.MUSHROOMS = {
	transparent: true,
	isSelfLit: true,
	light: [ 3, 7, 10 ],
	indent: [ 0/16, 12/16, 1/16, 15/16, 1/16, 15/16 ],
	textureStem: ['block/mushrooms.png'],
};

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
// again (Play.shut), unless someone stands in the doorway. Monsters with hands open it too, as they
// reach it (js/monsters.js, move; Senses, hands): to beasts a shut one is a wall; ghouls shut it behind them (closeBehind). The walk check has it open (js/carve.js, OpenOf), as one can always open it.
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
// open it, the walk check and monsters with hands do). A tap lifts it (js/play.js, Play.lift): its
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

// The themes' lights: a sewer's lantern in place of a sconce; a cistern's green lamp and candle.
BlockData.LANTERN = {
	transparent: true,
	isSelfLit: true,
	passable: true,
	light: [ 12, 10, 6 ],
	indent: [ 3/16, 11/16, 5/16, 11/16, 5/16, 11/16 ],
	textureStem: ['block/lantern.png'],
};

BlockData.GREEN_LAMP = {
	transparent: true,
	isSelfLit: true,
	passable: true,
	light: [ 6, 12, 8 ],
	indent: [ 3/16, 11/16, 5/16, 11/16, 5/16, 11/16 ],
	textureStem: ['block/green_lamp.png'],
};

BlockData.GREEN_CANDLE = {
	transparent: true,
	isSelfLit: true,
	passable: true,
	light: [ 3, 8, 5 ],
	indent: [ 0/16, 15/16, 7/16, 9/16, 7/16, 9/16 ],
	textureStem: ['block/green_candle.png'],
};

// Water one wades through (js/carve.js: a pool, a hall's channel): a sewer's foul, a cistern's clear.
BlockData.SEWER_WATER = {
	transparent: true,
	hasTranslucentTextures: true,
	isFluid: true,
	textureStem: ['block/sewer_water.png'],
};

BlockData.CISTERN_WATER = {
	transparent: true,
	hasTranslucentTextures: true,
	isFluid: true,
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

BlockData.BOOKCASE = {
	light: [ 2, 2, 2 ],
	textureStem: ['block/bookshelf.png'],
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
// transparent, as a block of parts must be: light and a monster's sight pass its block.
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
	transparent: true,
	hasTranslucentTextures: true,
	isFluid: true,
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
// through air (js/monsters.js, ghostly). Every door is wood, and every ladder; a wooden block's
// stairs and slab are too. A name here with no block is a slip, said at load.
let Wooden = [ 'WOOD', 'PLANK', 'JUNGLE_PLANKS', 'OAK_LOG', 'BRIDGE', 'POST', 'SHELF', 'BOOKCASE', 'LECTERN_TOP',
	'MINE_TIMBER', 'MINE_LINTEL_X', 'MINE_LINTEL_Y', 'CRATE', 'CHEST', 'BARREL', 'TABLE', 'BENCH', 'COT', 'WEAPON_RACK',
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
// collide false: a part only seen, in a block that collides as its parts (collideParts).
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
		if( p.textureStem !== undefined && !p.skin ) {
			let stem = typeof p.textureStem == 'string' ? [ p.textureStem ] : p.textureStem;
			if( !Array.isArray(stem) || !stem.length || stem.length > 6 || !stem.every( t => typeof t == 'string' ) ) throw new Error( where+'['+k+'].textureStem must be a texture\'s name or up to six (down, up, left, right, front, back), not '+JSON.stringify(p.textureStem) );
			// Its skin: what the renderer asks for its faces' places in the atlas (Renderer.loadBlockAtlas; js/world.js, pushShape).
			let skin = p.skin = new Block();
			skin.id = key+'.parts['+k+']';
			skin.textureStem = [];
			BlockDir.traverse( d => { skin.textureStem[d] = stem[d] === undefined ? stem[0] : stem[d]; } );
		}
		for( let i=0 ; i<6 ; i+=2 ) { b[i] = Math.min( b[i], p.indent[i] ); b[i+1] = Math.max( b[i+1], p.indent[i+1] ); }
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

BlockType.initFromData(BlockData);
// Each stair-bearing block's four stairs by the side up: block.stairs.BACK, and so on.
for( let key of StairBases ) {
	BlockType[key].stairs = {};
	for( let side in MouldingSides ) BlockType[key].stairs[side] = BlockType[key+'_STAIR_'+side];
	BlockType[key].slab = BlockType[key+'_SLAB'];	// and its slab (Slabs)
}

// Every block type by its index: the world stores a cell as the index of its block (js/world.js).
let BlockList = [];
BlockType.traverse( block => {
	block.index = BlockList.length;
	BlockList.push(block);
});

return {
	BlockList: BlockList,
	Block: Block,
	BlockType: BlockType,
	BlockDir: BlockDir
}

});
