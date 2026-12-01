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
	door: false,			// a locked door: a key opens it, every door block touching it at once (js/play.js, Play.unbar)
	notable: false,			// it gives treasure (a chest, a key's plinth, a barrel, a crate): the chasm spares it (js/rift.js, Notable)
	glowMask: false,		// its texture's alpha marks what glows: 255 lit as usual, 128 or less fully bright (js/render.js)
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
	indent: [ 0/16, 3/16, 0, 1, 0, 1 ],
	textureStem: ['block/bones_side.png','block/bones_top.png','block/bones_side.png','block/bones_side.png','block/bones_side.png','block/bones_side.png'],
};

BlockData.BONES_SKULL = {
	transparent: true,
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
	transparent: true,
	indent: [ 0/16, 10/16, 1/16, 15/16, 1/16, 15/16 ],
	textureStem: ['block/sacks.png'],
};

BlockData.URN = {
	transparent: true,
	indent: [ 0/16, 13/16, 4/16, 12/16, 4/16, 12/16 ],
	textureStem: ['block/urn.png'],
};

BlockData.ALTAR = {
	textureStem: ['block/polished_stone.png','block/altar_top.png','block/altar_side.png','block/altar_side.png','block/altar_side.png','block/altar_side.png'],
};

BlockData.BONE_PILE = {
	transparent: true,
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
// returns player to starting position"): a shimmering violet column one walks or swims into.
BlockData.TELEPORTER = {
	transparent: true,
	hasTranslucentTextures: true,
	passable: true,
	isSelfLit: true,
	light: [ 9, 6, 14 ],
	textureStem: ['block/teleporter.png'],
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

// A door barred from one side (js/carve.js, barDoors): across the loop back and the river's way back, at the entry. From the
// hall's side a tap lifts the bar and the whole door opens; from the other it stays shut (js/play.js,
// Play.unbar). Its middle block bears the bar.
BlockData.BARRED_DOOR = {
	door: true,
	barred: true,
	textureStem: ['block/barred_door.png'],
};

BlockData.BARRED_DOOR_BAR = {
	door: true,
	barred: true,
	textureStem: ['block/barred_door_bar.png'],
};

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


BlockData.STONE_SLAB = {
	transparent: true,
	indent: [ 0/16, 8/16, 0, 1, 0, 1 ],
	textureStem: ['block/stone_bricks.png'],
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

class Block {
	constructor() {
		this.textureAtlasPixelRect = [];
	}
	initFromData(key,value) {
		this.id = key;
		Object.assign( this, BlockDataDefaults, value );
		this.isIndented = this.indent !== undefined && this.indent !== null && this.indent !== false;
		if( this.light !== null ) {
			let ok = Array.isArray(this.light) && this.light.length==3 && this.light.every( v => Number.isInteger(v) && v>=0 && v<=15 );
			if( !ok ) {
				throw new Error( 'BlockData.'+key+'.light must be [r,g,b], each a whole number 0..15, not '+JSON.stringify(this.light) );
			}
		}
		this.indent = this.indent || Block.noIndent;
		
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

BlockType.initFromData(BlockData);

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
