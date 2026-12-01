Module.add('carve',function() {

	// Blocks: the fourth layer of the dungeon generator (design.md, 4. Blocks). It turns the
	// furnished rooms (js/room.js, Interiors) and the routed halls (js/layout.js) into blocks:
	//   1. open each room's cells, from its floor up to its walls and its ceiling's profile, raising
	//      raised cells (the overlook's terrace) and their stairs; open each hall, with its stairs;
	//   2. features as blocks: columns, pilasters, dais, balconies;
	//   3. the rock seal: every block touching open space becomes floor, wall or ceiling;
	//   4. lights: where each room decided (js/room.js, Interiors.light), and along the halls by the
	//      theme's lighting, stronger at the start of the way on and at the foot of stairs;
	//   5. the check: nothing leaks, and walking (the player's own rules, as js/walkTest.js) reaches
	//      every room and hall and every place one can stand, but for the tops of balconies.
	// It writes materials (Mat), not block types, so it runs in Node (tools/layout.js --blocks); the
	// theme's palette names the block for each, and toWorld() writes them into the game's World.
	//
	// Coordinates are world blocks: a unit (x,y,z) of the layout is blocks x*3..x*3+2 and so on; a
	// space at level z stands on the block at z*3-1, its feet at z*3.

	let U = 3;

	let Mat = { VOID: 0, OPEN: 1, FLOOR: 2, WALL: 3, CEILING: 4, STEP: 5, COLUMN: 6, CAPITAL: 7, DAIS: 8, BALCONY: 9, CANDLE: 10, SCONCE: 11, TORCH: 12, BRAZIER: 13, FLAME: 14,
		// a light gone out: a torch's stick, a brazier with no fire
		SPENT: 15, COLD: 16,
		// dressing (js/dress.js): loot, burial niches' remains, rubble
		CHEST: 17, PLINTH: 18, BONES: 19, SHROUD: 20, RUBBLE: 21, SKULL: 22,
		// water (a pool, a hall's channel), a hall's arches and its pit's bridge, a shrine's runner
		WATER: 23, ARCH: 24, BRIDGE: 25, RUNNER: 26,
		// props against the walls, by a room's purpose (js/dress.js, Props: the same names)
		BOOKSHELF: 27, RACK: 28, BED: 29, TABLE: 30, BARREL: 31, CRATE: 32, SACK: 33, URN: 34, ALTAR: 35,
		BONEPILE: 36, NEST: 37, WHEEL: 38, MUSHROOM: 39, STALAGMITE: 40, ORE: 41,
		// rough rock one can climb (js/body.js, climbing): a chasm's sides and its rim; and the same
		// with glowing moss on it, every few blocks of a chasm's sides, to see the climb by
		CLIMB: 42, CLIMB_GLOW: 43,
		// an ossuary's walls, as in the catacombs of Paris (bonework): long bones stacked ends out,
		// a band of skulls through them, and skulls laid in patterns
		BONEWALL: 44, SKULLBAND: 45, SKULLS: 46,
		// a locked door across a hall's end, and its middle block, with a huge keyhole (lockDoors)
		DOOR: 47, KEYHOLE: 48,
		// a door barred from one side, and its middle block, bearing the bar (barDoors)
		BARRED: 49, BAR: 50,
		// a rimstone river's dams (js/river.js): calcite one can climb, and the thin sheet of water
		// running over each one's top, which one walks through
		CALCITE: 51, SHEET: 52,
		// the river's end's teleporter, one way back to the spawn (js/river.js, js/play.js)
		TELEPORT: 53 };
	let MatName = Object.keys(Mat);
	let TapReach = 2.5, EyeHeight = 1.7;	// as js/play.js's Reach and js/body.js's standing eye
	// Units of rock round the layout's open units, every side: room for the river to run outside
	// them (js/river.js; Ken, 1 Dec 2026: "seems like false savings to keep an ungenerous margin").
	let ChasmChance = 20, RiverChance = 20;	// % of dungeons with a chasm, with a river (Ken, 1 Dec 2026)
	let GridMargin = 6;	// units of rock round the layout, either side: the river runs out past it to RV (js/river.js)
	let GridMarginZ = 2;	// and over and under it (and the chasm's more, Rift.margin): the river only ever falls, and its
						// spring's shaft and RV stand within that; fewer blocks, faster (Ken, 1 Dec 2026: "just speed up the blocks")
	// Open: air one moves through. A candle, sconce or torch stands in open air and doesn't stop
	// anyone; a brazier does, though its flame doesn't. Water one wades through, as the game's
	// body does (js/body.js: a fluid is no wall).
	// A locked door is open to the walk check (check, steps): the story puts its key before it, and
	// in play a key opens it (js/play.js, Play.unlock). Doors go in after everything that could
	// mistake one for air (lockDoors, after the dressing).
	// A table by material, looked up: the walk check and the seals ask it millions of times.
	let OpenOf = new Uint8Array( MatName.length );
	for( let m of [ Mat.OPEN, Mat.CANDLE, Mat.SCONCE, Mat.TORCH, Mat.FLAME, Mat.SPENT, Mat.WATER, Mat.DOOR, Mat.KEYHOLE, Mat.SHEET, Mat.TELEPORT ] ) OpenOf[m] = 1;
	let isOpen = (m) => OpenOf[m] === 1;
	// What the walk check finds in its way (Carving.solid): 0 nothing, 1 a wall, 2 a barred door
	// (solid but from its side). A container is no obstacle: a tap takes it.
	let SolidOf = new Uint8Array( MatName.length );
	MatName.forEach( (name,m) => { SolidOf[m] = OpenOf[m] ? 0 : 1; } );
	for( let m of [ Mat.CHEST, Mat.BARREL, Mat.CRATE, Mat.SACK ] ) SolidOf[m] = 0;
	SolidOf[ Mat.BARRED ] = 2; SolidOf[ Mat.BAR ] = 2;
	// Each light strength (js/room.js, Light) as a material, and whether it hangs on the wall a
	// block above the floor or stands on the floor.
	let LightMat = [ null,
		{ mat: Mat.CANDLE,  hangs: false },	// faint
		{ mat: Mat.SCONCE,  hangs: true },	// dim
		{ mat: Mat.TORCH,   hangs: true },	// lit
		{ mat: Mat.BRAZIER, hangs: false },	// blaze
	];

	// Each theme's blocks (js/dataBlocks.js) for each part the carving writes (Mat), as rules (Ken,
	// 30 Nov 2026: "a general rule, and then exceptions below"). Each rule says where it applies and
	// what block goes there; the rules are read top to bottom and the last that matches a block
	// wins, so a theme starts general and narrows.
	//   where (all optional; a rule with none applies everywhere):
	//     part: a part's name or a list of them (FLOOR, WALL...); with none, the structure's parts
	//       (StructureParts): not its lights, props or water, which come from things;
	//     place: 'room' or 'hall';
	//     natural: true for natural rooms (cave-like: a natural shape or purpose, js/room.js), false
	//       for worked ones; halls are neither, and a rule naming natural never matches one;
	//     purpose: a room purpose or a list of them (js/story.js, StoryPlans purposes);
	//     dilapidated: true or false (StoryPlans.dilapidated).
	//   block: one block's name, or { name: weight } adding up to 100, picked per block by its
	//     position, so the same seed always looks the same. A mix is variants of one material
	//     (Ken, 30 Nov 2026): bricks with some mossy ones, never dirt among stone, which reads as
	//     noise; different materials come from different rules.
	// things: the theme's lights, water and the like over CommonThings, which rules may still change.
	let StructureParts = [ 'FLOOR', 'WALL', 'CEILING', 'STEP', 'COLUMN', 'CAPITAL', 'DAIS', 'BALCONY', 'ARCH' ];
	let RuleKeys = [ 'part', 'place', 'natural', 'purpose', 'dilapidated', 'block' ];
	// What most themes share: lights, loot, the dead, and the props.
	let CommonThings = {
		CLIMB:		'CLIMBING_STONE',
		CLIMB_GLOW:	'CLIMBING_MOSS',
		DOOR:		'LOCKED_DOOR',
		KEYHOLE:	'LOCKED_DOOR_KEYHOLE',
		BARRED:		'BARRED_DOOR',
		BAR:		'BARRED_DOOR_BAR',
		CALCITE:	'CALCITE',
		SHEET:		'WATER_SHEET',
		TELEPORT:	'TELEPORTER',
		BONEWALL:	'BONE_WALL',
		SKULLBAND:	'SKULL_BAND',
		SKULLS:		'SKULL_WALL',
		CANDLE:		'CANDLE',
		SCONCE:		'SCONCE',
		TORCH:		'TORCH',
		BRAZIER:	'BRAZIER',
		FLAME:		'FLAME',
		SPENT:		'SPENT_TORCH',
		COLD:		'COLD_BRAZIER',
		CHEST:		'CHEST',
		PLINTH:		'PLINTH',
		BONES:		'BONES',
		SHROUD:		'SHROUD',
		RUBBLE:		'RUBBLE',
		SKULL:		'BONES_SKULL',
		WATER:		'WATER',
		BRIDGE:		'BRIDGE',
		RUNNER:		'RUNNER',
		BOOKSHELF:	'BOOKCASE',
		RACK:		'WEAPON_RACK',
		BED:		'COT',
		TABLE:		'TABLE',
		BARREL:		'BARREL',
		CRATE:		'CRATE',
		SACK:		'SACKS',
		URN:		'URN',
		ALTAR:		'ALTAR',
		BONEPILE:	'BONE_PILE',
		NEST:		'NEST',
		WHEEL:		'WHEEL',
		MUSHROOM:	'MUSHROOMS',
		STALAGMITE:	'STALAGMITE',
		ORE:		{ IRON: 60, GOLD: 40 },
	};
	let CarvePalettes = {
		crypt: {
			things: {},
			blocks: [
				{ block: { STONE_BRICKS: 85, MOSSY_STONE_BRICKS: 8, CRACKED_STONE_BRICKS: 7 } },
				{ part: 'CEILING', block: { STONE_BRICKS: 85, CRACKED_STONE_BRICKS: 15 } },
				{ part: ['FLOOR','STEP'], block: 'COBBLESTONE' },
				{ part: ['CAPITAL','DAIS'], block: 'STONE' },
				{ part: 'COLUMN', block: 'COLUMN' },
				{ part: 'BALCONY', block: 'PLANK' },
				{ part: 'ARCH', block: 'STONE_BRICKS' },
				{ natural: true, block: 'ROUGH_STONE' },
				{ natural: true, part: 'FLOOR', block: 'DIRT' },
				{ dilapidated: true, part: 'WALL', block: { STONE_BRICKS: 45, CRACKED_STONE_BRICKS: 35, MOSSY_STONE_BRICKS: 20 } },
				{ dilapidated: true, part: 'CEILING', block: { STONE_BRICKS: 55, CRACKED_STONE_BRICKS: 45 } },
				{ dilapidated: true, part: ['FLOOR','STEP'], block: { COBBLESTONE: 55, CRACKED_COBBLESTONE: 45 } },
				{ purpose: ['library','barracks'], part: ['FLOOR','STEP'], block: 'PLANK' },
				{ purpose: ['shrine','tomb'], part: ['FLOOR','DAIS'], block: 'POLISHED_STONE' },
				{ purpose: 'treasury', part: 'FLOOR', block: 'POLISHED_STONE' },
			],
		},
		// Wet brick, slime, lanterns, foul water.
		sewer: {
			things: { SCONCE: 'LANTERN', TORCH: 'LANTERN', WATER: 'SEWER_WATER', RUNNER: 'PLANK' },
			blocks: [
				{ block: 'GRIMY_BRICKS' },
				{ part: 'WALL', block: { GRIMY_BRICKS: 75, SLIMY_BRICKS: 25 } },
				{ part: ['FLOOR','CEILING'], block: { GRIMY_BRICKS: 85, SLIMY_BRICKS: 15 } },
				{ part: 'COLUMN', block: 'BRICK_COLUMN' },
				{ part: 'BALCONY', block: 'PLANK' },
				{ part: 'ARCH', block: 'BRICK' },
				// Ken's example: a sewer's natural rooms (none yet) are dug from rock, floored with dirt.
				{ natural: true, block: 'ROUGH_STONE' },
				{ natural: true, part: 'FLOOR', block: 'DIRT' },
				{ dilapidated: true, part: ['FLOOR','WALL','CEILING'], block: { GRIMY_BRICKS: 50, SLIMY_BRICKS: 50 } },
				{ purpose: ['rat nest','lair'], part: 'FLOOR', block: 'DIRT' },
				{ purpose: ['smugglers\' den','storeroom'], part: ['FLOOR','STEP'], block: 'PLANK' },
			],
		},
		// Pale dressed stone, green with algae near the water; green lamps.
		cistern: {
			things: { CANDLE: 'GREEN_CANDLE', SCONCE: 'GREEN_LAMP', TORCH: 'GREEN_LAMP', WATER: 'CISTERN_WATER' },
			blocks: [
				{ block: 'CISTERN_STONE' },
				{ part: 'FLOOR', block: { CISTERN_STONE: 70, ALGAE_STONE: 30 } },
				{ part: 'WALL', block: { CISTERN_STONE: 75, ALGAE_STONE: 25 } },
				{ part: 'CEILING', block: { CISTERN_STONE: 85, ALGAE_STONE: 15 } },
				{ part: 'COLUMN', block: 'CISTERN_COLUMN' },
				{ natural: true, block: 'ROUGH_STONE' },
				{ natural: true, part: 'FLOOR', block: 'DIRT' },
				{ dilapidated: true, part: 'FLOOR', block: { CISTERN_STONE: 55, ALGAE_STONE: 45 } },
				{ dilapidated: true, part: ['WALL','CEILING'], block: { CISTERN_STONE: 50, ALGAE_STONE: 50 } },
				{ purpose: 'pump room', part: ['FLOOR','STEP'], block: 'PLANK' },
				{ purpose: 'filter beds', part: 'FLOOR', block: 'SAND' },
				{ purpose: 'shrine', part: ['FLOOR','DAIS'], block: 'POLISHED_STONE' },
				{ purpose: 'drowned hall', part: 'FLOOR', block: { ALGAE_STONE: 70, CISTERN_STONE: 30 } },
			],
		},
		// Rough rock and earth floors; timber props for arches; glowing mushrooms for candles.
		cave: {
			things: { CANDLE: 'GLOWSHROOM', RUNNER: 'DIRT' },
			blocks: [
				{ block: 'ROUGH_STONE' },
				{ part: 'FLOOR', block: 'DIRT' },
				{ part: 'COLUMN', block: 'STALAGMITE' },
				{ part: 'BALCONY', block: 'PLANK' },
				{ part: 'ARCH', block: 'OAK_LOG' },
				{ dilapidated: true, part: 'FLOOR', block: 'GRAVEL' },
				{ purpose: ['mouth','bat roost'], part: 'FLOOR', block: 'GRAVEL' },
				{ purpose: ['grotto','mushroom garden'], part: 'WALL', block: { ROUGH_STONE: 65, MOSSY_ROCK: 35 } },
				// Ore in the rock: iron and gold are stone with flecks (tools/makeTextures.py, ore).
				{ purpose: 'ore vein', part: ['WALL','CEILING'], block: { STONE: 70, IRON: 20, GOLD: 10 } },
			],
		},
	};

	// Skulls set in an ossuary's bones (bonework), by the wall's middle's width in blocks: three
	// for one cell, six for two. Each is four lines, its top first, X a skull.
	let SkullPatterns = {
		cross: {
			3: [ '.X.', 'XXX', '.X.', '.X.' ],
			6: [ '..XX..', 'XXXXXX', '..XX..', '..XX..' ],
		},
		heart: {
			3: [ 'X.X', 'XXX', 'XXX', '.X.' ],
			6: [ 'XX..XX', 'XXXXXX', '.XXXX.', '..XX..' ],
		},
		ring: {
			3: [ '.X.', 'X.X', 'X.X', '.X.' ],
			6: [ '.XXXX.', 'X....X', 'X....X', '.XXXX.' ],
		},
	};

	let Compass = [ { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 } ];
	// A local offset turned r quarter turns clockwise, as the layout turns rooms (js/layout.js).
	let turn = (x,y,r) => r==0 ? [x,y] : r==1 ? [y,-x] : r==2 ? [-x,-y] : [-y,x];
	let ck = (x,y) => x+','+y;
	let unitKey = (ux,uy) => (ux+32768)*65536 + (uy+32768);	// a unit's x,y as one number (Carving.passage), no string
	let bk = (x,y,z) => x+','+y+','+z;
	// How far along a stair (0, 1, 2) a block at (i,j) in its unit is, climbing toward dir.
	let along = (i,j,dir) => dir==0 ? j : dir==1 ? i : dir==2 ? 2-j : 2-i;
	// A position's hash, 0..99, for picking among a palette's mix.
	let hash100 = (x,y,z) => {
		let h = Math.imul( x, 73856093 ) ^ Math.imul( y, 19349663 ) ^ Math.imul( z, 83492791 );
		h = Math.imul( h ^ (h >>> 13), 0x5bd1e995 );
		return ((h ^ (h >>> 15)) >>> 0) % 100;
	};
	// Distance from (u,v) to the segment (x0,y0)-(x1,y1).
	let toSegment = (u,v,x0,y0,x1,y1) => {
		let dx = x1-x0, dy = y1-y0;
		let len2 = dx*dx + dy*dy;
		let t = len2 ? Math.max( 0, Math.min( 1, ((u-x0)*dx + (v-y0)*dy) / len2 ) ) : 0;
		let px = x0 + t*dx - u, py = y0 + t*dy - v;
		return Math.sqrt( px*px + py*py );
	};

	class BlockGrid {
		constructor(x0,y0,z0,sx,sy,sz) {
			Object.assign( this, { x0: x0, y0: y0, z0: z0, sx: sx, sy: sy, sz: sz } );
			this.mat = new Uint8Array( sx*sy*sz );
			// For open blocks: the height from which the overview cuts their space away.
			this.cut = new Int16Array( sx*sy*sz );
			// For open blocks: the level of their space (a room's floor, a hall unit's, a stair's
			// lower), so the overview can hide the spaces above a level.
			this.level = new Int8Array( sx*sy*sz );
			// Each block's style: which of the carving's palettes it takes its blocks from (0, the
			// theme's; others a room purpose's, Carving.styles). The seal gives a block the style of
			// the open space it closes.
			this.style = new Uint8Array( sx*sy*sz );
			// For water: its current (js/river.js, flowAlong and flowDown); 0, still.
			this.flow = new Uint8Array( sx*sy*sz );
		}
		has(x,y,z) {
			return x>=this.x0 && y>=this.y0 && z>=this.z0 && x<this.x0+this.sx && y<this.y0+this.sy && z<this.z0+this.sz;
		}
		index(x,y,z) {
			return ((x-this.x0)*this.sy + (y-this.y0))*this.sz + (z-this.z0);
		}
		// A block's position from its index (index's inverse).
		coords(i) {
			let z = i % this.sz, xy = (i - z) / this.sz, y = xy % this.sy, x = (xy - y) / this.sy;
			return [ x + this.x0, y + this.y0, z + this.z0 ];
		}
		// Outside the grid is void: nothing is built there.
		get(x,y,z) {
			return this.has(x,y,z) ? this.mat[this.index(x,y,z)] : Mat.VOID;
		}
		set(x,y,z,m) {
			if( !this.has(x,y,z) ) {
				throw new Error( 'BlockGrid: ('+bk(x,y,z)+') is outside the grid, '+this.x0+'..'+(this.x0+this.sx-1)+', '+this.y0+'..'+(this.y0+this.sy-1)+', '+this.z0+'..'+(this.z0+this.sz-1) );
			}
			this.mat[this.index(x,y,z)] = m;
		}
		// Each block's position from its index, for walking the whole grid.
		forEach(fn) {
			let i = 0;
			for( let x=this.x0 ; x<this.x0+this.sx ; ++x ) for( let y=this.y0 ; y<this.y0+this.sy ; ++y ) for( let z=this.z0 ; z<this.z0+this.sz ; ++z ) {
				fn( x, y, z, this.mat[i], i );
				++i;
			}
		}
	}

	class Carving {
		constructor(interiors) {
			if( !interiors || !interiors.checked ) {
				throw new Error( 'Carving: needs built, checked Interiors (js/room.js)' );
			}
			if( !interiors.dressed ) throw new Error( 'Carving: the Interiors are not dressed: run new Dressing( interiors ).build() first (js/dress.js)' );
			this.dressing = interiors.dressed;
			this.interiors = interiors;
			this.layout = interiors.layout;
			this.story = this.layout.story;
			let themeName = this.layout.plan_.rooms;
			this.palette = CarvePalettes[themeName];
			if( !this.palette ) {
				throw new Error( 'Carving: no palette for theme '+themeName+' in CarvePalettes (js/carve.js)' );
			}
			this.lighting = this.layout.theme.lighting;
			if( !this.lighting ) throw new Error( 'Carving: RoomThemes.'+themeName+' has no lighting (js/room.js)' );
			this.base = LightMoods[this.lighting.mood];
			if( !this.base ) throw new Error( 'Carving: RoomThemes.'+themeName+'.lighting.mood is '+this.lighting.mood+', not one of '+Object.keys(LightMoods).join(', ') );
			this.checkRules( themeName );
			// Each block's style is its place's blocks, resolved from the rules once per place: the
			// halls (style 0), and the rooms by purpose and whether they're natural (roomStyleFor).
			this.styles = [ this.resolve( { place: 'hall' } ) ];
			this.styleOf = {};	// 'purpose|natural' → its style
		}

		// Throws on a rule that names what isn't there: a key, a part, a purpose the story never picks.
		checkRules(themeName) {
			let where = 'CarvePalettes.'+themeName;
			if( !this.palette.things || !Array.isArray(this.palette.blocks) ) throw new Error( where+' needs things and blocks (js/carve.js)' );
			let purposes = {};
			for( let role in this.story.plan.purposes ) for( let p in this.story.plan.purposes[role] ) purposes[p] = true;
			for( let m in this.palette.things ) if( Mat[m] === undefined ) throw new Error( where+'.things names '+m+', which is not a part (Mat, js/carve.js)' );
			this.palette.blocks.forEach( (r,i) => {
				for( let k in r ) if( !RuleKeys.includes(k) ) throw new Error( where+'.blocks['+i+'] has '+k+', not one of '+RuleKeys.join(', ') );
				if( r.block === undefined ) throw new Error( where+'.blocks['+i+'] names no block' );
				for( let m of [].concat( r.part || [] ) ) if( Mat[m] === undefined || m == 'VOID' || m == 'OPEN' ) throw new Error( where+'.blocks['+i+'] names part '+m+', which is not a part (Mat, js/carve.js)' );
				for( let p of [].concat( r.purpose || [] ) ) if( !purposes[p] ) throw new Error( where+'.blocks['+i+'] names purpose '+p+', which StoryPlans.'+this.story.plan.name+' never picks (js/story.js)' );
				if( r.place !== undefined && r.place != 'room' && r.place != 'hall' ) throw new Error( where+'.blocks['+i+'] has place '+r.place+', not room or hall' );
			} );
		}

		// A place's block for every part: the things, then each rule that matches it, in order.
		// place: { place: 'room' | 'hall', purpose, natural }.
		resolve(place) {
			let out = Object.assign( {}, CommonThings, this.palette.things );
			let dilapidated = this.story.plan.dilapidated;
			if( typeof dilapidated != 'boolean' ) throw new Error( 'StoryPlans.'+this.story.plan.name+'.dilapidated is '+dilapidated+', not true or false (js/story.js)' );
			let one = (want,have) => want === undefined || [].concat(want).includes(have);
			for( let r of this.palette.blocks ) {
				if( !one( r.place, place.place ) || !one( r.purpose, place.purpose ) ) continue;
				if( r.natural !== undefined && (place.place != 'room' || r.natural != place.natural) ) continue;
				if( r.dilapidated !== undefined && r.dilapidated != dilapidated ) continue;
				for( let m of r.part ? [].concat(r.part) : StructureParts ) out[m] = r.block;
			}
			for( let m of MatName ) {
				if( m != 'VOID' && m != 'OPEN' && out[m] === undefined ) throw new Error( 'CarvePalettes.'+this.layout.plan_.rooms+': no rule gives '+m+' a block in '+JSON.stringify(place)+' (js/carve.js)' );
			}
			return out;
		}

		// A room's style, by its purpose and whether it's natural (js/room.js, program.natural).
		roomStyleFor(program) {
			if( typeof program.natural != 'boolean' ) throw new Error( 'Carving: a room\'s program has no natural (planRoom, js/room.js)' );
			let key = program.purpose+'|'+program.natural;
			if( this.styleOf[key] === undefined ) {
				if( this.styles.length == 255 ) throw new Error( 'Carving: more than 255 styles (BlockGrid.style is a byte)' );
				this.styleOf[key] = this.styles.push( this.resolve( { place: 'room', purpose: program.purpose, natural: program.natural } ) ) - 1;
			}
			return this.styleOf[key];
		}

		// options.lookAnyway: a failed walk check doesn't throw but is kept in problems, so the game
		// can show it and still be played, to look at what's wrong (Ken, 30 Nov 2026: "let the
		// problems surface as i look at it"). The tools leave it off: there it fails.
		build(options) {
			let t0 = Date.now();
			let b = this.layout.bounds;
			// The layout's open units, GridMargin units of rock round them across and GridMarginZ over
			// and under, and more over and under for the chasm's reach (js/rift.js).
			let M = GridMargin, MZ = GridMarginZ;
			this.grid = new BlockGrid( (b.x0-M)*U, (b.y0-M)*U, (b.z0-MZ)*U - Rift.margin, (b.w+2*M)*U, (b.d+2*M)*U, (b.h+2*MZ)*U + 2*Rift.margin );
			this.columns = {};		// room id → local block key → { x, y, feet, top }: each block column of a room
			this.chasms = [];		// [x, y, bottom, top]: each block column a chasm opens, for its climbable sides
			this.roomStyle = {};	// room id → its style (this.styles), by its purpose and natural
			this.lights = [0,0,0,0,0];	// how many of each strength
			this.lightsOut = 0;
			this.unlit = [];			// lights with no place, and why
			for( let id in this.layout.rooms ) this.carveRoom( this.layout.rooms[id] );
			for( let id in this.layout.halls ) this.carveHall( this.layout.halls[id] );
			for( let id in this.layout.rooms ) this.carveFeatures( this.layout.rooms[id] );
			this.niches = [];		// { blocks: [[x,y,z]...], niche }: the niches cut
			for( let id in this.layout.rooms ) this.carveRoomNiches( this.layout.rooms[id] );
			for( let id in this.layout.halls ) this.carveHallNiches( this.layout.halls[id] );
			this.seal();
			this.climbWalls();
			for( let id in this.layout.rooms ) this.bonework( this.layout.rooms[id] );
			this.fillNiches();
			for( let id in this.layout.rooms ) this.lightRoom( this.layout.rooms[id] );
			for( let id in this.layout.halls ) this.lightHall( this.layout.halls[id] );
			for( let id in this.layout.rooms ) this.dressRoom( this.layout.rooms[id] );
			this.lockDoors();
			this.barDoors();
			// The chasm through the whole dungeon (Ken, 30 Nov 2026), cut last but for the river
			// (js/rift.js); the underground river after it (js/river.js). Each in a fifth of dungeons,
			// by the seed (Ken, 1 Dec 2026: "a chasm 20% chance per dungeon, and a river a separate
			// 20% chance"); options.chasm and options.river, true or false, say instead (?chasm=1,
			// the tools' tests). Which leads, and the other runs 60 to 90 degrees off it, the river
			// says first (River.prepare).
			let roll = this.story.rng( 'meta' );
			let hasChasm = roll.intRange( 0, 100 ) < ChasmChance, hasRiver = roll.intRange( 0, 100 ) < RiverChance;
			if( options && options.chasm !== undefined ) hasChasm = !!options.chasm;	// optional: said, not rolled
			if( options && options.river !== undefined ) hasRiver = !!options.river;
			let river = hasRiver ? new River( this ).prepare( hasChasm ) : null;
			this.rift = hasChasm ? new Rift( this ).cut( river && river.leads ? { way: river.leads, from: river.first.mid, behind: river.chasmMode == 'avoid' } : null ) : null;
			this.river = river ? river.cut() : null;
			this.findSpawn();
			// Notables walking can't get to and back from are moved, or bridged to (Ken, 1 Dec 2026,
			// d3: "if it doesnt, we move the notable"); the check walks again only if that changed anything.
			let walk = this.walkAll();
			if( this.rift && this.rift.mend( walk ) ) walk = null;
			this.problems = null;
			try { this.check( walk ); }
			catch( e ) {
				if( !(options && options.lookAnyway) ) throw e;
				this.problems = e.message;
			}
			this.ms = Date.now() - t0;
			return this;
		}

		// A room's local block (in its own frame, blocks from its corner cell's corner) in the world.
		blockOf(room,lbx,lby) {
			let cx = Math.floor(lbx/U), cy = Math.floor(lby/U);
			let [wx,wy] = room.toWorld(cx,cy);
			let [ox,oy] = turn( lbx - cx*U - 1, lby - cy*U - 1, room.rot );
			return [ wx*U + 1 + ox, wy*U + 1 + oy ];
		}

		open(x,y,z,cut,level) {
			if( this.grid.get(x,y,z) != Mat.VOID ) {
				throw new Error( 'Carving: ('+bk(x,y,z)+') is opened twice, or opened where something was built' );
			}
			this.grid.set(x,y,z,Mat.OPEN);
			this.grid.cut[this.grid.index(x,y,z)] = cut;
			this.grid.level[this.grid.index(x,y,z)] = level;
		}

		// How high the ceiling stands over a room's local block column, above its walls.
		vaultOver(plan,lbx,lby) {
			let ceiling = Ceilings[plan.program.ceiling];
			let u = (lbx+0.5)/U - 0.5, v = (lby+0.5)/U - 0.5;
			let up = 0;
			for( let [x0,y0,x1,y1,half] of plan.vaults ) {
				up = Math.max( up, ceiling.profile( toSegment(u,v,x0,y0,x1,y1)*U, half*U, plan.rise ) );
			}
			return up;
		}

		carveRoom(room) {
			let plan = room.plan, inside = room.inside;
			let F0 = room.z0*U, wall = plan.program.wall;
			// The overview cuts a room through the middle of its walls.
			let cut = F0 + Math.max( 2, Math.ceil(wall/2) );
			let columns = this.columns[room.id] = {};
			let style = this.roomStyleFor( plan.program );
			this.roomStyle[room.id] = style;
			for( let c of plan.cells ) {
				let cell = inside.at[ck(c.x,c.y)];
				for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let lbx = c.x*U+i, lby = c.y*U+j;
					let [x,y] = this.blockOf(room,lbx,lby);
					let stair = cell.stairUp !== undefined;
					let feet = F0 + U*cell.floor + (stair ? along(i,j,cell.stairUp)+1 : 0);
					let top = F0 + wall - 1 + this.vaultOver(plan,lbx,lby);
					for( let z=F0 ; z<feet ; ++z ) this.grid.set( x, y, z, stair && z==feet-1 ? Mat.STEP : Mat.FLOOR );
					for( let z=feet ; z<=top ; ++z ) this.open( x, y, z, cut, room.z0 );
					for( let z=F0 ; z<=top ; ++z ) this.grid.style[this.grid.index(x,y,z)] = style;
					columns[ck(lbx,lby)] = { x: x, y: y, feet: feet, top: top, floor: F0 + U*cell.floor, stair: stair };
				}
			}
		}

		carveHall(hall) {
			let path = hall.path, forms = hall.dress.forms;
			path.forEach( (p,n) => {
				let base = p.z*U;
				let q = path[n-1];
				let f = forms[n];
				for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					let x = p.x*U+i, y = p.y*U+j;
					if( !p.stair ) {
						for( let z=base ; z<base+U+(f.tall?1:0) ; ++z ) this.open( x, y, z, base+2, p.z );
						continue;
					}
					// A stair opens its column at both levels; its steps climb one block each, from
					// the lower level's floor to the upper's. Its ceiling climbs with it, a block
					// ahead of the steps (stairCeiling).
					let low = Math.min(p.z,q.z)*U;
					let up = this.climbOf( path, n );
					let t = along(i,j,up);
					let feet = low + t + 1;
					for( let z=low ; z<feet ; ++z ) this.grid.set( x, y, z, z==feet-1 ? Mat.STEP : Mat.FLOOR );
					for( let z=feet ; z<=this.stairCeiling( path, n, t ) ; ++z ) this.open( x, y, z, feet+2, low/U );
				}
				if( !p.stair && n > 0 && n < path.length-1 ) this.carveHallForm( hall, n );	// the ends never change shape (js/dress.js, formHall)
			} );
			// The ceiling over a stair's bottom landing rises toward it (Ken, 30 Nov 2026: "the space
			// above stairways needs to be hollowed out. not just above the stairway itself, but leading
			// up to it"): the landing's row of blocks next to the stair a block higher, so the ceiling
			// climbs a block at a time from the hall's into the stair's, with no edge hanging down. The
			// block is in the unit above the landing, which no one may open (the stair's upper level
			// is beside it), as a raised hall's is.
			path.forEach( (p,n) => {
				if( !p.stair ) return;
				let up = this.climbOf( path, n );
				let foot = path[ p.z > path[n-1].z ? n-1 : n+1 ];
				if( foot.stair ) return;		// the flight goes on down: another stair below, whose own ceiling meets this one's
				let base = foot.z*U;
				for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					if( along(i,j,up) != 2 ) continue;
					let x = foot.x*U+i, y = foot.y*U+j;
					if( this.grid.get( x, y, base+U ) == Mat.OPEN ) continue;	// a raised hall's already
					this.open( x, y, base+U, base+2, foot.z );
				}
			} );
		}

		// The way a hall's stair at path[n] climbs, from its lower end to its upper.
		climbOf(path,n) {
			let p = path[n], q = path[n-1];
			let dir = Compass.findIndex( c => c.x==p.x-q.x && c.y==p.y-q.y );
			return p.z > q.z ? dir : (dir+2)%4;
		}

		// The top block open over a hall stair's step t (0 at its foot): two over the next step's
		// feet, so the ceiling rises a block a step and meets the upper landing's ceiling; over its
		// last step, two over what follows (the upper landing's floor, or the next stair's first
		// step on a straight flight, one block into the unit above, as a raised hall's ceiling).
		stairCeiling(path,n,t) {
			let p = path[n], q = path[n-1];
			let low = Math.min(p.z,q.z)*U;
			if( t < 2 ) return low + t + 2 + 2;
			let next = path[ p.z > q.z ? n+1 : n-1 ];	// what its top steps onto
			return (next.stair ? low + U + 1 : low + U) + 2;
		}

		// A hall unit's form (js/dress.js, formHall): widened a block to a side, behind columns in
		// a colonnade; an arch across its middle; a pit under it, crossed by a plank bridge down its
		// middle, with a heap of rubble at each end to climb out by; water a block deep down its
		// middle (a channel) or across it all (flooded), in place of its floor.
		carveHallForm(hall,n) {
			let path = hall.path, p = path[n], f = hall.dress.forms[n];
			let base = p.z*U, mid = [ p.x*U+1, p.y*U+1 ];
			let top = base + U - 1 + (f.tall ? 1 : 0);
			let dir = Compass.findIndex( c => c.x==p.x-path[n-1].x && c.y==p.y-path[n-1].y );
			let P = Compass[dir];
			for( let s of f.wide ) {
				let C = Compass[s];
				for( let k=-1 ; k<=1 ; ++k ) {
					let x = mid[0] + C.x*2 + P.x*k, y = mid[1] + C.y*2 + P.y*k;
					for( let z=base ; z<=top ; ++z ) this.open( x, y, z, base+2, p.z );
					if( f.colonnade && k == 0 ) for( let z=base ; z<=top ; ++z ) this.grid.set( x, y, z, z==base || z==top ? Mat.CAPITAL : Mat.COLUMN );
				}
			}
			if( f.arch ) {
				// Across the unit's middle: a block hung from the ceiling at each side, and over the
				// middle too when the ceiling is raised, so it reads as an arch.
				for( let s of [ (dir+1)%4, (dir+3)%4 ] ) {
					let C = Compass[s], out = f.wide.includes(s) ? 2 : 1;
					for( let z=base+2 ; z<=top ; ++z ) this.grid.set( mid[0]+C.x*out, mid[1]+C.y*out, z, Mat.ARCH );
					if( f.tall ) this.grid.set( mid[0]+C.x*(out-1), mid[1]+C.y*(out-1), top, Mat.ARCH );
				}
				if( f.tall ) this.grid.set( mid[0], mid[1], top, Mat.ARCH );
			}
			if( f.pit ) {
				let first = !hall.dress.forms[n-1].pit, last = !hall.dress.forms[n+1].pit;
				for( let i=-1 ; i<=1 ; ++i ) for( let k=-1 ; k<=1 ; ++k ) {
					// i across the hall, k along it
					let Q = Compass[(dir+1)%4];
					let x = mid[0] + Q.x*i + P.x*k, y = mid[1] + Q.y*i + P.y*k;
					this.open( x, y, base-2, base, p.z );
					if( i == 0 ) { this.grid.set( x, y, base-1, Mat.BRIDGE ); continue; }
					this.open( x, y, base-1, base, p.z );
					// Rubble against each end, one block, so one who falls climbs out.
					if( (k == -1 && first) || (k == 1 && last) ) this.grid.set( x, y, base-2, Mat.RUBBLE );
				}
			}
			if( f.water == 'channel' ) {
				let blocks = [ mid ];
				for( let m of [n-1,n+1] ) {
					if( !hall.dress.forms[m].water ) continue;
					let C = Compass.findIndex( c => c.x==path[m].x-p.x && c.y==path[m].y-p.y );
					blocks.push( [ mid[0]+Compass[C].x, mid[1]+Compass[C].y ] );
				}
				for( let [x,y] of blocks ) this.water( x, y, base-1, base+2, p.z );
			}
			else if( f.water == 'flooded' ) {
				// The unit's whole floor, but for its row of blocks against a unit with none (a stair,
				// a pit, the hall's end): that stays floor, a step out of the water, so the water is
				// never two below a stair's first step. A widened side stays dry too, a ledge.
				let dry = [n-1,n+1].filter( m => !hall.dress.forms[m].water ).map( m => Compass.find( c => c.x==path[m].x-p.x && c.y==path[m].y-p.y ) );
				for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
					if( dry.some( c => (c.x && i-1 == c.x) || (c.y && j-1 == c.y) ) ) continue;
					this.water( p.x*U+i, p.y*U+j, base-1, base+2, p.z );
				}
			}
			else if( f.water ) throw new Error( 'Carving: '+hall.id+' unit '+n+' has water '+f.water+', not channel or flooded (js/dress.js, hallWater)' );
		}

		// Water in a void block (below a floor): one wades through it (isOpen).
		water(x,y,z,cut,level) {
			if( this.grid.get(x,y,z) != Mat.VOID ) throw new Error( 'Carving: water at ('+bk(x,y,z)+') where '+MatName[this.grid.get(x,y,z)]+' was built' );
			this.grid.set( x, y, z, Mat.WATER );
			this.grid.cut[this.grid.index(x,y,z)] = cut;
			this.grid.level[this.grid.index(x,y,z)] = level;
		}

		// The cell (local) a feature's site names, as block columns: the whole cell, or the middle
		// of its edge on a wall, or the rows nearest a wall.
		carveFeatures(room) {
			let F0 = room.z0*U;
			let columns = this.columns[room.id];
			let col = (lbx,lby) => {
				let c = columns[ck(lbx,lby)];
				if( !c ) throw new Error( 'Carving '+room.id+': no block column at local ('+ck(lbx,lby)+')' );
				return c;
			};
			let edge = (cx,cy,dir) => {
				let [i,j] = dir==0 ? [1,2] : dir==1 ? [2,1] : dir==2 ? [1,0] : [0,1];
				return col( cx*U+i, cy*U+j );
			};
			// The dais first: it raises its columns' floor (feet), and whatever stands at a wall over
			// it, a pilaster, a column, a niche, a light, a prop, stands on it, a block up (Ken, 1 Dec
			// 2026: "if dias starts covering wall sites then those sites need to rise in altitude
			// when the dias is built").
			let taken = room.inside.taken.filter( t => t.feature == 'dais' ).concat( room.inside.taken.filter( t => t.feature != 'dais' ) );
			for( let t of taken ) {
				for( let s of t.sites ) {
					for( let [cx,cy,l] of s.cells ) {
						if( t.feature == 'columns' ) {
							// Floor to ceiling, on a plinth, under a capital.
							let c = col( cx*U+1, cy*U+1 );
							for( let z=c.feet ; z<=c.top ; ++z ) this.grid.set( c.x, c.y, z, z==c.feet || z==c.top ? Mat.CAPITAL : Mat.COLUMN );
						}
						else if( t.feature == 'pilasters' ) {
							// Against the wall, up to where the ceiling springs from it, under a capital.
							let c = edge( cx, cy, s.wall );
							for( let z=c.feet+U*l ; z<=c.top ; ++z ) this.grid.set( c.x, c.y, z, z==c.top ? Mat.CAPITAL : Mat.COLUMN );
						}
						else if( t.feature == 'dais' ) {
							for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
								let c = col( cx*U+i, cy*U+j );
								this.grid.set( c.x, c.y, c.feet, Mat.DAIS );
								c.feet += 1;
							}
						}
						else if( t.feature == 'balcony' ) {
							// A floor a level up, two blocks deep from its wall. Nothing climbs to it yet.
							let floorZ = F0 + U*l - 1;
							for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
								if( along(i,j,s.wall) == 0 ) continue;	// the row nearest the room's middle stays open
								let c = col( cx*U+i, cy*U+j );
								this.grid.set( c.x, c.y, floorZ, Mat.BALCONY );
							}
						}
						else if( t.feature == 'chasm' ) {
							// Down through the floor: two blocks, or more where the rock below is no
							// one's (a unit or two more). Its sides are climbable (climbWalls), so one
							// who falls climbs out.
							let deep = this.chasmDepth( room, t );
							for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
								let c = col( cx*U+i, cy*U+j );
								for( let z=F0-deep ; z<F0 ; ++z ) { this.open( c.x, c.y, z, F0+2, room.z0 ); this.grid.style[this.grid.index(c.x,c.y,z)] = this.roomStyle[room.id]; }
								this.chasms.push( [ c.x, c.y, F0-deep, F0-1 ] );
							}
						}
						else if( t.feature == 'pool' ) {
							// Water a block deep under the floor; two in its middle (below).
							for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
								let c = col( cx*U+i, cy*U+j );
								this.water( c.x, c.y, F0-1, F0+2, room.z0 );
								this.grid.style[this.grid.index(c.x,c.y,F0-1)] = this.roomStyle[room.id];
							}
						}
						else if( t.feature == 'niches' ) {
							// Cut by carveRoomNiches, after every feature, where the dressing says what lies in them.
						}
						else if( t.feature == 'bonework' || t.feature == 'boneCorners' ) {
							// Laid on the walls by bonework, once the seal has made them.
						}
						else {
							throw new Error( 'Carving '+room.id+': no blocks for feature '+t.feature+' (js/carve.js, carveFeatures)' );
						}
					}
					if( s.stair ) {
						// A site's stair up (the mezzanine's had one; none does now), filling its cell, climbing toward s.stair[2].
						let [sx,sy,dir] = s.stair;
						for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
							let c = col( sx*U+i, sy*U+j );
							let feet = F0 + along(i,j,dir) + 1;
							for( let z=c.feet ; z<feet ; ++z ) this.grid.set( c.x, c.y, z, z==feet-1 ? Mat.STEP : Mat.FLOOR );
							c.feet = feet;
						}
					}
				}
				if( t.feature == 'pool' ) {
					// Its middle a block deeper: where all eight blocks round are water too.
					let deeper = [];
					for( let s of t.sites ) for( let [cx,cy] of s.cells ) for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) {
						let c = col( cx*U+i, cy*U+j );
						let all = true;
						for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) if( this.grid.get(c.x+dx,c.y+dy,F0-1) != Mat.WATER ) all = false;
						if( all ) deeper.push(c);
					}
					for( let c of deeper ) {
						this.water( c.x, c.y, F0-2, F0+2, room.z0 );
						this.grid.style[this.grid.index(c.x,c.y,F0-2)] = this.roomStyle[room.id];
					}
				}
			}
		}

		// How deep a room's chasm goes, in blocks: two, through the rock unit under the floor (the
		// layout keeps every space off the units touching another's), and a unit more for each
		// level below whose units under and round the chasm are no one's, up to two more, and
		// inside the grid.
		chasmDepth(room,t) {
			let grid = this.layout.grid;
			let cells = [].concat( ...t.sites.map( s => s.cells ) ).map( ([cx,cy]) => room.toWorld(cx,cy) );
			let deep = 2;
			for( let k=2 ; k<=3 ; ++k ) {
				let z = room.z0 - k;
				if( z - 1 < this.layout.bounds.z0 ) break;	// the grid's margin holds one unit of rock below the lowest space
				let clear = cells.every( ([x,y]) => [-1,0,1].every( i => [-1,0,1].every( j => [0,-1].every( dz => {
					let c = grid.get( x+i, y+j, z+dz );
					return !c || (c.kind != 'room' && c.kind != 'hall');
				} ) ) ) );
				if( !clear ) break;
				deep += U;
			}
			return deep;
		}

		// Every void block touching open space (all 26 ways) becomes floor under it, ceiling over
		// it, or wall beside it.
		// One pass over the grid's arrays by index, its 26 neighbours by offset (no calls per block).
		seal() {
			let g = this.grid, mat = g.mat, style = g.style, sx = g.sx, sy = g.sy, sz = g.sz;
			let near = [];
			for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) if( dx || dy || dz ) near.push( (dx*sy + dy)*sz + dz );
			let sealed = 0, i = 0;
			for( let x=0 ; x<sx ; ++x ) for( let y=0 ; y<sy ; ++y ) for( let z=0 ; z<sz ; ++z, ++i ) {
				if( !OpenOf[ mat[i] ] ) continue;
				if( x == 0 || y == 0 || z == 0 || x == sx-1 || y == sy-1 || z == sz-1 ) throw new Error( 'Carving: open space at ('+bk(x+g.x0,y+g.y0,z+g.z0)+') reaches the edge of the grid' );
				for( let o of near ) {
					let n = i+o;
					if( mat[n] != Mat.VOID ) continue;
					mat[n] = OpenOf[ mat[n+1] ] ? Mat.FLOOR : OpenOf[ mat[n-1] ] ? Mat.CEILING : Mat.WALL;
					style[n] = style[i];
					sealed += 1;
				}
			}
			this.sealed = sealed;
		}

		// A chasm's sides, and the floor at its rim, of rock one can climb (Ken, 30 Nov 2026: "the chasm
		// or lava or whatever has the special rough 'climbable wall' block type"): every sealed
		// block beside a block the chasm opens. About one side block in six, below the rim, has
		// glowing moss on it, lighting a few blocks round (Ken: "glowing moss every few blocks that
		// radiates a whitish green about 4 blocks"), so the chasm isn't black.
		climbWalls() {
			let g = this.grid;
			for( let [x,y,bottom,top] of this.chasms ) {
				for( let z=bottom ; z<=top ; ++z ) for( let c of Compass ) {
					let wx = x+c.x, wy = y+c.y;
					let m = g.get( wx, wy, z );
					if( m != Mat.WALL && m != Mat.FLOOR ) continue;
					g.set( wx, wy, z, z < top && hash100( wx, wy, z+1000 ) < 16 ? Mat.CLIMB_GLOW : Mat.CLIMB );
				}
			}
		}

		// An ossuary's walls, as in the catacombs of Paris (js/room.js, the bonework features): long
		// bones stacked ends out, four blocks up from the floor, with a band of skulls through them
		// a block up and another along their top; in each wall's middle that bonework took, a
		// pattern of skulls set in the bones, the same pattern on facing walls; and skulls up each
		// corner boneCorners took.
		bonework(room) {
			let taken = (f) => room.inside.taken.find( t => t.feature == f );
			let walls = taken('bonework'), corners = taken('boneCorners');
			if( !walls && !corners ) return;
			if( !walls ) throw new Error( 'Carving '+room.id+': skulls in its corners but no bones on its walls; give it bonework too (js/room.js)' );
			let g = this.grid, style = this.roomStyle[room.id], columns = this.columns[room.id];
			let Rows = [ Mat.BONEWALL, Mat.SKULLBAND, Mat.BONEWALL, Mat.SKULLBAND ];
			// The band along every wall of the room, beside each of its block columns. Only its own
			// wall: where a door, a niche or a hall's wall is instead, the bones stop, and they stand
			// no higher than the wall beside the column (a low wall's top row is a vault's ceiling).
			// A stair's column has no wall of its own height: its rows are the floor's at its foot.
			for( let k in columns ) {
				let c = columns[k];
				for( let C of Compass ) for( let r=0 ; r<Rows.length ; ++r ) {
					let z = c.floor + r;
					if( z > c.top ) break;
					let i = g.index( c.x+C.x, c.y+C.y, z );
					if( g.get( c.x+C.x, c.y+C.y, z ) == Mat.WALL && g.style[i] == style ) g.set( c.x+C.x, c.y+C.y, z, Rows[r] );
				}
			}
			// A wall block of the room, which a pattern must find there: the room put its site clear
			// of doors and stairs (js/room.js, free), so anything else is its bug.
			let skull = (lbx,lby,cx,cy,r,m) => {
				let col = columns[ck(cx*U+1,cy*U+1)];
				if( !col ) throw new Error( 'Carving '+room.id+': bonework at cell ('+ck(cx,cy)+') has no block column' );
				let [x,y] = this.blockOf( room, lbx, lby );
				let z = col.floor + r;
				if( z > col.top ) return;	// the wall is lower than the bones here: they stop at its top
				let have = g.get(x,y,z);
				if( have != Mat.WALL && have != Mat.BONEWALL && have != Mat.SKULLBAND && have != Mat.SKULLS ) throw new Error( 'Carving '+room.id+': bonework at ('+bk(x,y,z)+') finds '+MatName[have]+', not its wall; js/room.js placed it there' );
				// An inner corner's block ends two walls (a T's stem meeting its bar): a skull either
				// wall sets there stays.
				if( have == Mat.SKULLS ) return;
				g.set( x, y, z, m );
				g.style[g.index(x,y,z)] = style;
			};
			for( let s of walls.sites ) {
				// The wall's blocks behind the site's cells, along it the way its wall+1 points.
				let C = Compass[s.wall], P = Compass[(s.wall+1)%4];
				let cells = s.cells.slice().sort( (a,b) => (a[0]*P.x + a[1]*P.y) - (b[0]*P.x + b[1]*P.y) );
				let span = [];
				for( let [cx,cy] of cells ) for( let k=-1 ; k<=1 ; ++k ) span.push( [ cx*U+1 + 2*C.x + k*P.x, cx, cy, cy*U+1 + 2*C.y + k*P.y ] );
				// Facing walls share a pattern: a cross across one way of the room, a heart or a ring
				// across the other, by the room's seed.
				let seed = room.beat.seed;
				let pattern = SkullPatterns[ (seed + s.wall) % 2 ? ( (seed >> 1) % 2 ? 'heart' : 'ring' ) : 'cross' ][span.length];
				if( !pattern ) throw new Error( 'Carving '+room.id+': no skull pattern '+span.length+' blocks wide (SkullPatterns, js/carve.js)' );
				pattern.forEach( (line,t) => {
					let r = pattern.length-1 - t;	// its first line is its top
					span.forEach( ([lbx,cx,cy,lby],k) => skull( lbx, lby, cx, cy, r, line[k] == 'X' ? Mat.SKULLS : Mat.BONEWALL ) );
				} );
			}
			for( let s of corners ? corners.sites : [] ) {
				let [cx,cy] = s.cells[0];
				let A = Compass[s.wall], B = Compass[s.corner];
				let mx = cx*U+1 + A.x + B.x, my = cy*U+1 + A.y + B.y;	// the room's corner block column
				for( let r=0 ; r<Rows.length ; ++r ) {
					skull( mx+A.x, my+A.y, cx, cy, r, Mat.SKULLS );
					skull( mx+B.x, my+B.y, cx, cy, r, Mat.SKULLS );
				}
			}
		}

		// A light of a strength (js/room.js, Light) in the block column at x,y whose feet are at
		// feet: on the floor, or hung on the wall a block up. False if that block isn't open air.
		light(x,y,feet,strength,out) {
			let kind = LightMat[strength];
			if( !kind ) throw new Error( 'Carving: no light of strength '+strength );
			let z = kind.hangs ? feet+1 : feet;
			if( this.grid.get(x,y,z) != Mat.OPEN ) return false;
			if( !kind.hangs && this.grid.get(x,y,z-1) == Mat.WATER ) return false;	// a candle doesn't stand on water
			if( out ) {
				// Gone out (a dilapidated dungeon): a torch's bare stick, a brazier with no fire.
				this.grid.set( x, y, z, kind.mat == Mat.BRAZIER ? Mat.COLD : Mat.SPENT );
				this.lightsOut += 1;
				return true;
			}
			this.grid.set( x, y, z, kind.mat );
			if( kind.mat == Mat.BRAZIER ) {
				if( this.grid.get(x,y,z+1) != Mat.OPEN ) throw new Error( 'Carving: no open air over the brazier at ('+bk(x,y,z)+') for its flame' );
				this.grid.set( x, y, z+1, Mat.FLAME );
			}
			this.lights[strength] += 1;
			return true;
		}

		// The lights the room decided (js/room.js, Interiors.light).
		lightRoom(room) {
			let columns = this.columns[room.id];
			for( let l of room.inside.lights.concat( room.dress.lights ) ) {
				let col = columns[ck(l.bx,l.by)];
				if( !col ) throw new Error( 'Carving: '+room.id+' has a light ('+l.why+') at ('+l.bx+','+l.by+'), outside its block columns' );
				if( !this.light( col.x, col.y, col.feet, l.strength, l.out ) ) this.unlit.push( room.id+': '+l.why+', its block is not open air' );
			}
			for( let why of room.inside.unlit ) this.unlit.push( room.id+': '+why );
		}

		// The hall's lights, where the dressing put them (js/dress.js): on a wall, a block in from
		// the unit's middle toward its side.
		lightHall(hall) {
			for( let l of hall.dress.lights ) {
				let p = hall.path[l.n], c = Compass[l.side];
				if( !(l.off == 1 || l.off == 2) ) throw new Error( 'Carving: '+hall.id+'\'s light at unit '+l.n+' has off '+l.off+', not 1 or 2 (js/dress.js, dressHall)' );
				if( !this.light( p.x*U + 1 + c.x*l.off, p.y*U + 1 + c.y*l.off, p.z*U, l.strength, l.out ) ) this.unlit.push( hall.id+': unit '+l.n+', its block is not open air, or a candle\'s is over water' );
			}
			for( let why of hall.dress.unlit ) this.unlit.push( why );
		}

		// Burial niches (js/dress.js): a shelf one block deep in the wall, three blocks long, a block
		// above the floor, cut before the seal so the seal closes round it.
		carveRoomNiches(room) {
			let columns = this.columns[room.id];
			let F0 = room.z0*U;
			let cut = F0 + Math.max( 2, Math.ceil(room.plan.program.wall/2) );
			for( let n of room.dress.niches ) {
				let C = Compass[n.d];
				let blocks = n.blocks.map( ([bx,by]) => {
					let col = columns[ck(bx,by)];
					if( !col ) throw new Error( 'Carving '+room.id+': a niche at local ('+bx+','+by+') has no block column' );
					let [x,y] = this.blockOf( room, bx+C.x, by+C.y );
					return [ x, y, col.feet+1 ];
				} );
				this.nicheFits( blocks, Compass[(n.d + room.rot) % 4], room.id );	// its wall's way in the world
				for( let [x,y,z] of blocks ) { this.open( x, y, z, cut, room.z0 ); this.grid.style[this.grid.index(x,y,z)] = this.roomStyle[room.id]; }
				this.niches.push( { blocks: blocks, niche: n } );
			}
		}
		carveHallNiches(hall) {
			for( let n of hall.dress.niches ) {
				let p = hall.path[n.n], C = Compass[n.side], P = Compass[(n.side+1)%4];
				let base = p.z*U;
				let blocks = [-1,0,1].map( k => [ p.x*U+1 + C.x*2 + P.x*k, p.y*U+1 + C.y*2 + P.y*k, base+1 ] );
				this.nicheFits( blocks, C, hall.id );
				for( let [x,y,z] of blocks ) this.open( x, y, z, base+2, p.z );
				this.niches.push( { blocks: blocks, niche: n } );
			}
		}
		// Throws unless a niche, cut into the wall facing C, opens onto open air and leaves the wall
		// whole: its blocks are rock, and so is all round them but the space it opens onto. The rooms (js/room.js, niche sites and
		// doorGap) and the dressing (js/dress.js, a hall's niches) place them so; one that breaks
		// through (to a hall crossing the rock band, or the hall's own turn) is their bug.
		nicheFits(blocks,C,where) {
			let g = this.grid;
			let own = {};
			for( let [x,y,z] of blocks ) own[bk(x,y,z)] = true;
			for( let [x,y,z] of blocks ) {
				// It opens onto the space: open air in front of each block (not a balcony's floor).
				if( g.get(x-C.x,y-C.y,z) != Mat.OPEN ) throw new Error( 'Carving '+where+': a niche at ('+bk(x,y,z)+') faces '+MatName[g.get(x-C.x,y-C.y,z)]+' at ('+bk(x-C.x,y-C.y,z)+'), not open air; js/room.js or js/dress.js placed it there' );
				for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
					let nx = x+dx, ny = y+dy, nz = z+dz;
					if( own[bk(nx,ny,nz)] ) {
						if( g.get(nx,ny,nz) == Mat.VOID ) continue;
					}
					else if( dx*C.x + dy*C.y < 0 || g.get(nx,ny,nz) == Mat.VOID ) continue;	// toward the space it opens onto, or rock
					throw new Error( 'Carving '+where+': a niche at ('+bk(x,y,z)+') would break through to '+MatName[g.get(nx,ny,nz)]+' at ('+bk(nx,ny,nz)+'); js/room.js or js/dress.js placed it where the rock is too thin' );
				}
			}
			return true;
		}

		// What lies in them: the dead, shrouded if they wake; nothing if broken open, but rubble.
		// The dead lie the niche's length: one low heap of bones with a skull at one end (which end
		// by its place, so a seed always looks the same), or one shrouded body; a broken niche has
		// rubble in its middle.
		fillNiches() {
			for( let { blocks, niche } of this.niches ) {
				let [hx,hy] = blocks[0];
				let head = (hx+hy) % 2 ? 0 : blocks.length-1;
				blocks.forEach( ([x,y,z],k) => {
					let fill = niche.broken ? (k == 1 ? Mat.RUBBLE : null) : niche.sleeper ? Mat.SHROUD : k == head ? Mat.SKULL : Mat.BONES;
					if( fill !== null ) this.grid.set( x, y, z, fill );	// a broken niche's ends stay empty
				} );
			}
		}

		// Loot and rubble, where the dressing put them, standing on the floor.
		dressRoom(room) {
			let columns = this.columns[room.id];
			let put = (what,bx,by,mat) => {
				let col = columns[ck(bx,by)];
				if( !col ) throw new Error( 'Carving '+room.id+': '+what+' at local ('+bx+','+by+') has no block column' );
				if( this.grid.get(col.x,col.y,col.feet) != Mat.OPEN ) throw new Error( 'Carving '+room.id+': '+what+' at ('+bk(col.x,col.y,col.feet)+') would stand in '+MatName[this.grid.get(col.x,col.y,col.feet)] );
				this.grid.set( col.x, col.y, col.feet, mat );
			};
			for( let l of room.dress.loot ) put( 'the '+l.name, l.bx, l.by, l.kind == 'chest' ? Mat.CHEST : Mat.PLINTH );
			for( let r of room.dress.rubble ) put( 'rubble', r.bx, r.by, Mat.RUBBLE );
			// Props stack as tall as they are; one can't climb onto a tall one's top.
			for( let p of room.dress.props ) {
				let mat = Mat[p.name];
				if( mat === undefined ) throw new Error( 'Carving '+room.id+': no material for prop '+p.name+' (Mat, js/carve.js; Props, js/dress.js)' );
				let col = columns[ck(p.bx,p.by)];
				if( !col ) throw new Error( 'Carving '+room.id+': a '+p.name+' at local ('+p.bx+','+p.by+') has no block column' );
				for( let z=col.feet ; z<col.feet+p.tall ; ++z ) {
					if( this.grid.get(col.x,col.y,z) != Mat.OPEN ) throw new Error( 'Carving '+room.id+': a '+p.name+' at ('+bk(col.x,col.y,z)+') would stand in '+MatName[this.grid.get(col.x,col.y,z)] );
					this.grid.set( col.x, col.y, z, mat );
				}
			}
			// A runner down the path: its cells' middles and the blocks between them, where the
			// floor is plain floor (not a step or a dais).
			if( room.dress.runner ) {
				let path = room.inside.path;
				for( let k in path ) {
					let [cx,cy] = k.split(',').map(Number);
					let blocks = [[1,1]];
					for( let C of Compass ) if( path[ck(cx+C.x,cy+C.y)] ) blocks.push( [1+C.x, 1+C.y] );
					for( let [i,j] of blocks ) {
						let col = columns[ck(cx*U+i,cy*U+j)];
						if( this.grid.get(col.x,col.y,col.feet-1) == Mat.FLOOR ) this.grid.set( col.x, col.y, col.feet-1, Mat.RUNNER );
					}
				}
			}
		}

		// Where the dressing's markers are, in the grid: monsters, sleepers, traps and loot, for the
		// overview to label (nothing in the game acts on them yet).
		markers() {
			let out = [];
			for( let id in this.layout.rooms ) {
				let room = this.layout.rooms[id], columns = this.columns[id];
				let at = (bx,by,up) => { let c = columns[ck(bx,by)]; return [ c.x+0.5, c.y+0.5, c.feet+up ]; };
				for( let m of room.dress.monsters ) out.push( { kind: m.boss ? 'boss' : 'monster', text: m.kind, at: at(m.bx,m.by,1.5), level: room.z0 } );
				for( let l of room.dress.loot ) out.push( { kind: 'loot', text: l.name, at: at(l.bx,l.by,1.2), level: room.z0 } );
			}
			for( let { blocks, niche } of this.niches ) {
				if( !niche.sleeper ) continue;
				let [x,y,z] = blocks[1];
				out.push( { kind: 'sleeper', text: 'sleeper', at: [ x+0.5, y+0.5, z+0.8 ], level: Math.floor(z/U) } );
			}
			for( let id in this.layout.halls ) {
				let hall = this.layout.halls[id];
				for( let t of hall.dress.traps ) {
					let p = hall.path[t.n];
					out.push( { kind: 'trap', text: t.kind, at: [ p.x*U+1.5, p.y*U+1.5, p.z*U+0.3 ], level: p.z } );
				}
			}
			return out;
		}

		// The keys on their plinths, as things to pick up (js/play.js): each key's name, and where it
		// rests, on its plinth's top, in the world's coordinates.
		// A locked door across each locked hall's end at the room it leads into (story.keyLocks:
		// the main hall's far door; its key lies on a plinth at the end of a spur before it; Ken,
		// 30 Nov 2026: "a door with a huge obvious keyhole blocks an exit farther into the dungeon
		// than the key plinth"). It fills the row of the hall's last unit beside the room, every
		// open block from its floor up, and its middle block bears the keyhole. The theme's lock
		// (an iron gate, a jammed door) is its name for now; its look may follow it later.
		lockDoors() {
			this.doors = [];	// { lock, hall, blocks }
			let g = this.grid;
			for( let kl of this.story.keyLocks ) {
				let hall = this.layout.halls[kl.hall];
				if( !hall ) throw new Error( 'Carving: lock '+kl.id+'\'s hall '+kl.hall+' isn\'t in the layout' );
				let end = this.layout.ends[kl.hall];
				let last = hall.path[hall.path.length-1];
				let door = this.layout.rooms[end.to].doors.find( d => d.hall == kl.hall );
				if( !door ) throw new Error( 'Carving: lock '+kl.id+': room '+end.to+' has no door from hall '+kl.hall );
				let sx = door.x - last.x, sy = door.y - last.y;
				if( Math.abs(sx) + Math.abs(sy) != 1 || door.z != last.z ) throw new Error( 'Carving: lock '+kl.id+': hall '+kl.hall+'\'s last unit ('+bk(last.x,last.y,last.z)+') isn\'t beside room '+end.to+'\'s door ('+bk(door.x,door.y,door.z)+')' );
				if( last.stair ) throw new Error( 'Carving: lock '+kl.id+': hall '+kl.hall+' ends in a stair at room '+end.to+', where no door can stand' );
				let blocks = [];
				for( let a=0 ; a<U ; ++a ) {
					// The row's block a across: at the unit's side toward the room.
					let x = last.x*U + ( sx > 0 ? U-1 : sx < 0 ? 0 : a );
					let y = last.y*U + ( sy > 0 ? U-1 : sy < 0 ? 0 : a );
					for( let z = last.z*U ; isOpen( g.get(x,y,z) ) ; ++z ) {
						let middle = a == 1 && z == last.z*U+1;
						g.set( x, y, z, middle ? Mat.KEYHOLE : Mat.DOOR );
						blocks.push( [x,y,z] );
					}
				}
				if( g.get( last.x*U + ( sx > 0 ? U-1 : sx < 0 ? 0 : 1 ), last.y*U + ( sy > 0 ? U-1 : sy < 0 ? 0 : 1 ), last.z*U+1 ) != Mat.KEYHOLE ) {
					throw new Error( 'Carving: lock '+kl.id+'\'s door in hall '+kl.hall+' has no open block in its middle for the keyhole' );
				}
				this.doors.push( { lock: kl.id, hall: kl.hall, blocks: blocks } );
			}
		}

		// The ways back to the entry, the loop back (js/story.js, makeLoopBack) and, once it is built,
		// the river's HR (js/river.js): a door across each one's end at the entry, barred from the hall's side (Ken, 30
		// Nov 2026: "from the passage side one taps the bar to lift it and the door opens"; 1 Dec:
		// "so from the entry room there is only one passage forward"), so it never traps anyone and
		// is no way in. this.barred: [{ hall, blocks, inward }], inward the Compass step from the
		// entry into the hall, for the game to tell the sides. The walk check passes one only from
		// its hall's side (passage, steps).
		barDoors() {
			this.barred = [];
			this.passage = {};	// unit key → true: the units on a barred door's hall's side, from which it opens
			if( !this.layout.noLoopBack ) this.barDoor( this.story.loopBack.id );
		}
		barDoor(id) {
			let g = this.grid, hall = this.layout.halls[id];
			if( !hall ) throw new Error( 'Carving: the way back '+id+' isn\'t in the layout' );
			let ends = this.layout.ends[id], entry = this.story.entry.id;
			if( ends.from != entry && ends.to != entry ) throw new Error( 'Carving: the way back '+id+' runs '+ends.from+' to '+ends.to+', not to the entry '+entry );
			let first = ends.from == entry ? hall.path[0] : hall.path[hall.path.length-1];
			let door = this.layout.rooms[entry].doors.find( d => d.hall == id );
			if( !door ) throw new Error( 'Carving: room '+entry+' has no door from '+id );
			let sx = door.x - first.x, sy = door.y - first.y;
			if( Math.abs(sx) + Math.abs(sy) != 1 || door.z != first.z ) throw new Error( 'Carving: '+id+'\'s end unit ('+bk(first.x,first.y,first.z)+') isn\'t beside '+entry+'\'s door ('+bk(door.x,door.y,door.z)+')' );
			if( first.stair ) throw new Error( 'Carving: '+id+' ends in a stair at '+entry+', where no door can stand' );
			let blocks = [];
			for( let a=0 ; a<U ; ++a ) {
				let x = first.x*U + ( sx > 0 ? U-1 : sx < 0 ? 0 : a );
				let y = first.y*U + ( sy > 0 ? U-1 : sy < 0 ? 0 : a );
				for( let z = first.z*U ; isOpen( g.get(x,y,z) ) ; ++z ) {
					g.set( x, y, z, a == 1 && z == first.z*U+1 ? Mat.BAR : Mat.BARRED );
					blocks.push( [x,y,z] );
				}
			}
			if( !blocks.some( ([x,y,z]) => g.get(x,y,z) == Mat.BAR ) ) throw new Error( 'Carving: '+id+'\'s barred door has no open block in its middle for the bar' );
			this.barred.push( { hall: id, blocks: blocks, inward: { x: -sx, y: -sy } } );
			for( let p of hall.path ) this.passage[ unitKey(p.x,p.y) ] = true;
		}

		// What lies about to pick up (js/play.js): on each plinth a key, counted in the pack like
		// gold (Ken, 30 Nov 2026: "tapping it should give a key, and that is also a countable
		// resource like gold"), which opens any locked door; and beside it the story's named tool
		// (a lever, a pickaxe), a thing to find (d3, accepted). An iron key would only be the key
		// again, so none lies beside.
		keyItems() {
			let out = [];
			let g = this.grid;
			for( let id in this.layout.rooms ) {
				let room = this.layout.rooms[id], columns = this.columns[id];
				for( let l of room.dress.loot ) {
					if( l.kind != 'plinth' ) continue;
					let c = columns[ck(l.bx,l.by)];
					if( !c ) throw new Error( 'Carving '+id+': the '+l.name+'\'s plinth at local ('+l.bx+','+l.by+') has no block column' );
					let [x,y,z] = this.worldPos( [ c.x, c.y, c.feet ] );
					out.push( { name: 'key', at: [ x+0.5, y+0.5, z+12/16 ] } );	// the plinth is 12/16 high (js/dataBlocks.js, PLINTH)
					if( l.name == 'iron key' ) continue;
					// The tool on the floor beside: the first neighbouring column with floor under open
					// air, else where one stands in the room (the plinth may stand alone, the chasm
					// round it, and the tool is only to be found, so anywhere in the room will do).
					let at = null;
					for( let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]] ) {
						let n = columns[ck(l.bx+dx,l.by+dy)];
						if( !n || n.stair ) continue;
						if( g.get(n.x,n.y,n.feet) == Mat.OPEN && g.get(n.x,n.y,n.feet+1) == Mat.OPEN && !isOpen( g.get(n.x,n.y,n.feet-1) ) ) { at = [n.x,n.y,n.feet]; break; }
					}
					if( !at ) at = this.standIn(room);
					let [tx,ty,tz] = this.worldPos(at);
					out.push( { name: l.name, at: [ tx+0.5, ty+0.5, tz ] } );
				}
			}
			return out;
		}

		// The game world's blocks of each locked door, by lock id: [[x,y,z]...] (js/play.js).
		doorBlocks() {
			let out = {};
			for( let d of this.doors ) out[d.lock] = d.blocks.map( b => this.worldPos(b) );
			return out;
		}

		// The level (of 3-block units; the entrance's is 0, deeper is less) of the world's height z.
		levelAt(z) {
			return Math.floor( (z + this.grid.z0) / U );
		}

		// Where one stands in a room: the middle of the path cell nearest its middle, at its feet;
		// if the chasm took that, the nearest of its other blocks, or the next cell's (js/rift.js).
		standIn(room) {
			let cells = Object.keys(room.inside.path).map( k => k.split(',').map(Number) ).filter( ([x,y]) => room.inside.at[ck(x,y)].stairUp === undefined );
			if( !cells.length ) throw new Error( 'Carving: '+room.id+' has no level cell on its path to stand in' );
			let mx = 0, my = 0;
			for( let c of room.plan.cells ) { mx += c.x; my += c.y; }
			mx /= room.plan.cells.length; my /= room.plan.cells.length;
			cells.sort( (a,b) => (Math.abs(a[0]-mx)+Math.abs(a[1]-my)) - (Math.abs(b[0]-mx)+Math.abs(b[1]-my)) || a[0]-b[0] || a[1]-b[1] );
			for( let [cx,cy] of cells ) {
				for( let [i,j] of [[1,1],[0,1],[2,1],[1,0],[1,2],[0,0],[2,0],[0,2],[2,2]] ) {
					let col = this.columns[room.id][ck(cx*U+i, cy*U+j)];
					if( col && this.standable( col.x, col.y, col.feet ) ) return [ col.x, col.y, col.feet ];
				}
			}
			throw new Error( 'Carving: nowhere to stand on '+room.id+'\'s path, of '+cells.length+' level cells' );
		}

		// The player starts in the entry, facing its door on along the main path. The walk goes
		// down the main path to the climax, then home by the loop back (design.md, the slice's step 4).
		findSpawn() {
			let story = this.story;
			let entry = this.layout.rooms[story.entry.id];
			this.spawn = this.standIn(entry);
			let on = entry.doors.find( d => d.hall == story.main[1].id );
			if( !on ) throw new Error( 'Carving: the entry has no door to '+story.main[1].id );
			this.spawnYaw = Math.atan2( Compass[on.dir].x, Compass[on.dir].y );
			this.waypoints = [ { at: this.spawn, what: entry.id } ];
			for( let beat of story.main ) {
				if( beat.kind != 'room' || beat === story.entry ) continue;
				this.waypoints.push( { at: this.standIn(this.layout.rooms[beat.id]), what: beat.id } );
			}
			// Both ends of every hall (Ken, 1 Dec 2026, d4: a spur walled up shows, chest or none).
			for( let id of Object.keys( this.layout.halls ).sort() ) {
				let path = this.layout.halls[id].path.filter( p => !p.stair );
				if( !path.length ) continue;	// a hall all stairs: its rooms' waypoints reach both its ends
				for( let [p,end] of [ [path[0],'start'], [path[path.length-1],'end'] ] ) {
					this.waypoints.push( { at: this.unitStand( p, id ), what: id+'\'s '+end } );
				}
			}
			// With no loop back (the layout says why), home is back the way one came.
			if( this.layout.noLoopBack ) {
				this.waypoints.push( { at: this.spawn, what: entry.id+', home the way one came (no loop back)' } );
				if( this.river && this.river.waypoints ) this.waypoints.push( ...this.river.waypoints );
				return;
			}
			// Halfway along the loop back: its level unit nearest the middle.
			let loop = this.layout.halls[story.loopBack.id].path;
			let half = loop.length >> 1;
			let mid = loop.map( (p,n) => ({ p: p, off: Math.abs(n-half) }) ).filter( q => !q.p.stair ).sort( (a,b) => a.off - b.off )[0];
			if( !mid ) throw new Error( 'Carving: the loop back '+story.loopBack.id+' is all stairs' );
			this.waypoints.push( { at: this.unitStand( mid.p, story.loopBack.id ), what: story.loopBack.id } );
			this.waypoints.push( { at: this.spawn, what: entry.id+', home' } );
			// The river's end, RV, and its way back, HR (js/river.js), when it has them.
			if( this.river && this.river.waypoints ) this.waypoints.push( ...this.river.waypoints );
		}

		// A place to stand in a hall's level unit p: its middle block, or beside it when that is a
		// channel's water (js/dress.js, formHall), or a pit's floor below.
		unitStand(p,hallId) {
			for( let [i,j,dz] of [[1,1,0],[0,1,0],[2,1,0],[1,0,0],[1,2,0],[0,0,0],[2,0,0],[0,2,0],[2,2,0],[1,1,-1],[1,1,-2]] ) {
				if( this.standable( p.x*U+i, p.y*U+j, p.z*U+dz ) ) return [ p.x*U+i, p.y*U+j, p.z*U+dz ];
			}
			throw new Error( 'Carving: nowhere to stand in '+hallId+'\'s unit ('+bk(p.x,p.y,p.z)+')' );
		}

		// The player's rules (js/walkTest.js): one stands where the block below is solid and two
		// above are open; one steps up a block with headroom over where one stands, and drops any
		// height. And one climbs climbable rock (js/body.js): from a place where one stands or hangs
		// beside it, up a block while it goes on, and over its top onto a place to stand there; a
		// place one hangs in mid air (not one to stand) lets one only climb, or drop down its column.
		// A container (a chest, a barrel, a crate, a sack) is no obstacle: a tap takes it, and it's gone
		// (Ken, 1 Dec 2026: "tappable containers ARE NOT OBSTACLES"; js/play.js, Play.open).
		solid(x,y,z) {
			let g = this.grid;
			// grid.get, inline: outside the grid is void, solid.
			if( x < g.x0 || y < g.y0 || z < g.z0 || x >= g.x0+g.sx || y >= g.y0+g.sy || z >= g.z0+g.sz ) return true;
			let s = SolidOf[ g.mat[ ((x-g.x0)*g.sy + (y-g.y0))*g.sz + (z-g.z0) ] ];
			return s == 2 ? !this.barSide : s == 1;
		}
		// Where one goes from x,y,z (stepsFrom), a barred door open only from its passage's side
		// (barDoors): from a place in one of its hall's units. A teleporter (js/river.js, at the
		// river's end) takes one to the spawn, and nowhere else. The places, as x, y, z in threes in
		// this.out, a list used again each time (the walk asks this hundreds of thousands of times:
		// no arrays made per step); their number of them, returned.
		steps(x,y,z) {
			let out = this.out || ( this.out = [] );
			out.length = 0;
			let m = this.grid.get(x,y,z);
			if( m == Mat.TELEPORT ) { out.push( this.spawn[0], this.spawn[1], this.spawn[2] ); return 1; }
			this.barSide = !!( this.passage && this.passage[ unitKey( Math.floor(x/U), Math.floor(y/U) ) ] );
			if( m == Mat.WATER ) this.swim(x,y,z,out); else this.stepsFrom(x,y,z,out);
			this.barSide = false;
			return out.length/3;
		}
		// In water (js/river.js): one sinks; rises but where it falls (a shaft, a waterfall: one can't
		// swim up them); swims any way, its current only adding to one's own (Ken, 1 Dec 2026: "up
		// river swimming is perhaps 66% of regular swim speed"); and climbs out onto a place to stand
		// at one's level or a block up. Room for one's body, two blocks, all the way.
		swim(x,y,z,out) {
			let g = this.grid;
			let falling = g.flow[ g.index(x,y,z) ] & 128;
			if( !this.solid(x,y,z-1) ) out.push( x, y, z-1 );
			if( !falling && !this.solid(x,y,z+1) && !this.solid(x,y,z+2) ) out.push( x, y, z+1 );
			for( let c of Compass ) {
				let nx = x+c.x, ny = y+c.y;
				if( this.standable(nx,ny,z+1) && !this.solid(x,y,z+2) ) { out.push( nx, ny, z+1 ); continue; }
				if( this.solid(nx,ny,z) || this.solid(nx,ny,z+1) ) continue;
				if( g.get(nx,ny,z) == Mat.WATER ) { out.push( nx, ny, z ); continue; }
				// Out of the water into air: one stands there, or drops.
				for( let nz=z ; nz>=g.z0 ; --nz ) {
					if( this.solid(nx,ny,nz) ) break;
					if( this.standable(nx,ny,nz) || g.get(nx,ny,nz) == Mat.WATER ) { out.push( nx, ny, nz ); break; }
				}
			}
		}
		standable(x,y,z) {
			return !this.solid(x,y,z) && !this.solid(x,y,z+1) && this.solid(x,y,z-1);
		}
		climbable(x,y,z) {
			let m = this.grid.get(x,y,z);
			return m == Mat.CLIMB || m == Mat.CLIMB_GLOW || m == Mat.CALCITE;
		}
		stepsFrom(x,y,z,out) {
			let bottom = this.grid.z0;	// one drops any height (nothing hurts yet)
			let beside = false;
			for( let c of Compass ) {
				if( !this.climbable(x+c.x,y+c.y,z) ) continue;
				beside = true;
				if( !this.solid(x,y,z+1) && this.climbable(x+c.x,y+c.y,z+1) ) out.push( x, y, z+1 );
				else if( !this.solid(x,y,z+1) && this.standable(x+c.x,y+c.y,z+1) ) out.push( x+c.x, y+c.y, z+1 );
			}
			// Along the wall (js/body.js: one climbs along it as up it), to the place beside with
			// climbable rock beside it too, round a corner of it included.
			if( beside ) {
				for( let d of Compass ) {
					let nx = x+d.x, ny = y+d.y;
					if( this.solid(nx,ny,z) || this.solid(nx,ny,z+1) ) continue;
					for( let e of Compass ) if( this.climbable(nx+e.x,ny+e.y,z) ) { out.push( nx, ny, z ); break; }
				}
			}
			if( !this.standable(x,y,z) ) {
				for( let nz=z-1 ; nz>=bottom ; --nz ) {
					if( this.solid(x,y,nz) ) break;
					if( this.standable(x,y,nz) ) { out.push( x, y, nz ); break; }
				}
				return;
			}
			for( let c of Compass ) {
				let nx = x+c.x, ny = y+c.y;
				if( this.standable(nx,ny,z+1) && !this.solid(x,y,z+2) ) {
					out.push( nx, ny, z+1 );
					continue;
				}
				for( let nz=z ; nz>=bottom ; --nz ) {
					if( this.solid(nx,ny,nz) || this.solid(nx,ny,nz+1) ) break;
					if( this.standable(nx,ny,nz) ) {
						out.push( nx, ny, nz );
						break;
					}
				}
			}
			// A leap (js/play.js, LeapReach 4): over a gap of one to three blocks of air, to a place to
			// stand level or a block down, with headroom all the way (the arc rises 1.28).
			if( !this.solid(x,y,z+2) ) {
				for( let c of Compass ) {
					for( let k=1 ; k<=3 ; ++k ) {
						let gx = x+k*c.x, gy = y+k*c.y;
						if( this.solid(gx,gy,z) || this.solid(gx,gy,z+1) || this.solid(gx,gy,z+2) || this.standable(gx,gy,z) ) break;
						let lx = gx+c.x, ly = gy+c.y;
						if( this.standable(lx,ly,z) && !this.solid(lx,ly,z+2) ) { out.push( lx, ly, z ); break; }
						if( this.standable(lx,ly,z-1) && !this.solid(lx,ly,z+1) ) { out.push( lx, ly, z-1 ); break; }
					}
				}
			}
		}
		// Where walking reaches from a place: seen (1 by grid index where reached), list (their
		// indices, in the order reached), and edges (each step taken from a place reached, as from
		// and to indices in pairs, for reachBack). Steps out of the grid (only through a leak, which
		// check reports) are counted in outside, not taken.
		reach(from) {
			let g = this.grid;
			let seen = new Uint8Array( g.mat.length ), list = [], edges = [], outside = 0;
			let s = g.index( from[0], from[1], from[2] );
			seen[s] = 1;
			list.push(s);
			let queue = [ from[0], from[1], from[2] ];	// x, y, z in threes
			while( queue.length ) {
				let cz = queue.pop(), cy = queue.pop(), cx = queue.pop(), ci = g.index( cx, cy, cz );
				let n = this.steps( cx, cy, cz ), out = this.out;
				for( let k=0 ; k<3*n ; k+=3 ) {
					let nx = out[k], ny = out[k+1], nz = out[k+2];
					if( !g.has( nx, ny, nz ) ) { outside += 1; continue; }
					let ni = g.index( nx, ny, nz );
					edges.push( ci, ni );
					if( seen[ni] ) continue;
					seen[ni] = 1;
					list.push(ni);
					queue.push( nx, ny, nz );
				}
			}
			return { seen: seen, list: list, edges: edges, outside: outside };
		}

		// Of the places reached, those from which one can walk back to the spawn: walking the steps
		// backward from it. 1 by grid index.
		reachBack(reached) {
			let g = this.grid, edges = reached.edges;
			// The steps into each place, as linked lists: head by index, next by step.
			let head = new Int32Array( g.mat.length ).fill(-1), next = new Int32Array( edges.length/2 );
			for( let e=0 ; e<next.length ; ++e ) {
				let to = edges[2*e+1];
				next[e] = head[to];
				head[to] = e;
			}
			let s = g.index( ...this.spawn );
			let back = new Uint8Array( g.mat.length );
			back[s] = 1;
			let queue = [s];
			while( queue.length ) {
				let k = queue.pop();
				for( let e=head[k] ; e>=0 ; e=next[e] ) {
					let from = edges[2*e];
					if( back[from] ) continue;
					back[from] = 1;
					queue.push(from);
				}
			}
			return back;
		}

		// Walking from the spawn (reach) and back to it (reachBack): what check and Rift.mend read.
		walkAll() {
			let reached = this.reach( this.spawn );
			return { reached: reached, back: this.reachBack( reached ) };
		}
		// Whether a tap reaches the block x,y,z from a place walking gets to and back from (walk:
		// walkAll's): within TapReach of the standing eye (EyeHeight over one's feet), to the
		// nearest point of the block.
		tapped(walk,x,y,z) {
			let g = this.grid, seen = walk.reached.seen, back = walk.back;
			for( let px=x-3 ; px<=x+3 ; ++px ) for( let py=y-3 ; py<=y+3 ; ++py ) for( let pz=z-4 ; pz<=z+2 ; ++pz ) {
				if( !g.has(px,py,pz) ) continue;
				let i = g.index(px,py,pz);
				if( !seen[i] || !back[i] ) continue;
				let ex = px+0.5, ey = py+0.5, ez = pz+EyeHeight;
				let dx = Math.max( x-ex, 0, ex-x-1 ), dy = Math.max( y-ey, 0, ey-y-1 ), dz = Math.max( z-ez, 0, ez-z-1 );
				if( dx*dx + dy*dy + dz*dz <= TapReach*TapReach ) return true;
			}
			return false;
		}

		// What must hold (Ken, 1 Dec 2026, d1, d2, d4): sealed; walking from the spawn reaches every
		// waypoint (each main room, the loop back, home, both ends of every hall); every Notable is
		// within a tap of somewhere one walks to and back from; and nowhere one walks to is a trap.
		// Floor elsewhere needn't be reached: a ledge the chasm cut off is only a ledge. walk:
		// walkAll's, when nothing has changed since it walked; left out (the tools' break tests
		// change the grid after building), it walks here.
		check(walk) {
			let g = this.grid;
			let problems = [];
			// Where each problem is, for the overview's red ✕ (js/overview.js; Ken, 1 Dec 2026: "to
			// detect unwalkable places, I will need a label"): [{ at, what }], carving coordinates.
			this.problemAt = [];
			let flag = (at,what) => this.problemAt.push( { at: at, what: what } );
			// The seal: no open block beside the void.
			let six = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
			let notables = [];
			// Notables by material, looked up once: not Rift.notable per block (a global in Node's vm, slow).
			let notable = new Uint8Array( MatName.length );
			for( let m of Rift.notable ) notable[m] = 1;
			// One pass by index (no calls per block); an open block at the grid's edge leaks outward.
			let mat = g.mat, sx = g.sx, sy = g.sy, sz = g.sz, i = 0;
			let offs = six.map( c => (c[0]*sy + c[1])*sz + c[2] );
			for( let x=0 ; x<sx ; ++x ) for( let y=0 ; y<sy ; ++y ) for( let z=0 ; z<sz ; ++z, ++i ) {
				let m = mat[i];
				if( notable[m] ) notables.push( [x+g.x0,y+g.y0,z+g.z0,m] );
				if( !OpenOf[m] ) continue;
				let edge = x == 0 || y == 0 || z == 0 || x == sx-1 || y == sy-1 || z == sz-1;
				for( let k=0 ; k<6 ; ++k ) {
					if( edge ? g.get( x+g.x0+six[k][0], y+g.y0+six[k][1], z+g.z0+six[k][2] ) == Mat.VOID : mat[ i+offs[k] ] == Mat.VOID ) {
						let at = [ x+g.x0, y+g.y0, z+g.z0 ];
						problems.push( 'open space leaks at ('+bk(...at)+')' ); flag( at, 'leak' );
					}
				}
			}
			if( !this.standable(...this.spawn) ) problems.push( 'the spawn ('+bk(...this.spawn)+') is not a place to stand' );
			walk = walk || this.walkAll();
			this.walked = walk;	// kept: the monsters' map of where one can go (js/monsters.js, Nav)
			let reached = walk.reached;
			if( reached.outside ) problems.push( 'walking steps out of the grid '+reached.outside+' times' );
			for( let w of this.waypoints ) {
				if( !(g.has(...w.at) && reached.seen[ g.index(...w.at) ]) ) { problems.push( 'walking never reaches '+w.what+' at ('+bk(...w.at)+')' ); flag( w.at, 'never reached' ); }
			}
			for( let [x,y,z,m] of notables ) {
				if( !this.tapped( walk, x, y, z ) ) { problems.push( 'no tap reaches the '+MatName[m]+' at ('+bk(x,y,z)+') '+this.whose(x,y,z)+' from anywhere one walks to and back from' ); flag( [x,y,z], 'no tap reaches' ); }
			}
			// Nowhere one can walk to is a trap one can't walk back from (a chasm's floor is climbed out of).
			let stuck = 0;
			for( let i of reached.list ) {
				if( walk.back[i] ) continue;
				stuck += 1;
				let at = g.coords(i);
				flag( at, 'no way back' );
				if( stuck <= 5 ) problems.push( 'one can walk to ('+bk(...at)+') '+this.whose(...at)+' and never back' );
			}
			if( stuck > 5 ) problems.push( 'and '+(stuck-5)+' more places one can walk to and never back from' );
			if( problems.length ) {
				throw new Error( 'Carving seed '+this.story.seed+' is broken:\n  '+problems.slice(0,20).join('\n  ')+(problems.length>20 ? '\n  and '+(problems.length-20)+' more' : '') );
			}
			let open = 0;
			for( let m of g.mat ) if( isOpen(m) ) open += 1;
			this.checked = { open: open, reached: reached.list.length, notables: notables.length, waypoints: this.waypoints.length, chasms: this.chasms.length };
		}

		// Which room or hall a block is in, for messages.
		whose(x,y,z) {
			let ux = Math.floor(x/U), uy = Math.floor(y/U), uz = Math.floor(z/U);
			for( let id in this.layout.rooms ) {
				let r = this.layout.rooms[id];
				if( uz >= r.z0 && uz < r.z0+r.h && r.cells.some( c => c.x==ux && c.y==uy ) ) return 'in '+id;
			}
			for( let id in this.layout.halls ) {
				if( this.layout.halls[id].path.some( p => p.x==ux && p.y==uy && (p.z==uz || p.z==uz+1 || p.z==uz-1) ) ) return 'in '+id;
			}
			return 'in unit ('+bk(ux,uy,uz)+')';
		}

		text() {
			let meta = '\n  '+( this.rift ? this.rift.text() : 'chasm: none' )+'\n  '+( this.river ? this.river.text() : 'river: none' );
			if( this.problems ) return this.problems+meta;
			let g = this.grid, c = this.checked;
			return 'blocks: '+g.sx+'×'+g.sy+'×'+g.sz+', '+c.open+' open, '+this.sealed+' sealing them, lights '+this.lights.map( (n,i) => n ? n+' '+LightName[i] : '' ).filter( t => t ).join(', ')+(this.lightsOut ? ', '+this.lightsOut+' gone out' : '')+', '+this.niches.length+' niches'+(this.unlit.length ? ' ('+this.unlit.length+' with no place: '+this.unlit.slice(0,3).join('; ')+(this.unlit.length>3?'; …':'')+')' : '')+', '+this.ms+' ms\n'+
				'  checked: sealed, no leak; walking from the entry reaches every room'+(this.layout.noLoopBack ? ' and home the way it came (NO LOOP BACK)' : ', the loop back and home')+', both ends of every hall ('+c.waypoints+' waypoints, '+c.reached+' places walked to), and within a tap of all '+c.notables+' Notables; one can walk back from every place'+(c.chasms ? ', climbing out of chasms' : '')+( this.river ? ', swimming the river with its current' : '' )+meta;
		}

		// The overview's cut (Ken, 29 Nov 2026: every room and hall cut in half, to see what it looks
		// like): a solid block goes if it touches open space at or above that space's cut height.
		// With top, every space above that level goes whole, with all it touches, so the spaces
		// under it show (a space under another is otherwise hidden by the upper one's floor).
		cutAway(top) {
			let g = this.grid;
			let gone = new Uint8Array( g.mat.length );
			g.forEach( (x,y,z,m,i) => {
				if( !isOpen(m) ) return;
				let hide = top !== undefined && g.level[i] > top;
				if( hide ) gone[i] = 1;	// a torch in it goes too
				else if( z+1 < g.cut[i] ) return;
				for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
					let nx = x+dx, ny = y+dy, nz = z+dz;
					if( (!hide && nz < g.cut[i]) || !g.has(nx,ny,nz) ) continue;
					let n = g.index(nx,ny,nz);
					if( !isOpen(g.mat[n]) && g.mat[n] != Mat.VOID ) gone[n] = 1;
				}
			} );
			return gone;
		}

		// The levels the spaces stand at, lowest and highest.
		levels() {
			let lo = Infinity, hi = -Infinity;
			for( let id in this.layout.rooms ) { let z = this.layout.rooms[id].z0; lo = Math.min(lo,z); hi = Math.max(hi,z); }
			for( let id in this.layout.halls ) for( let p of this.layout.halls[id].path ) { lo = Math.min(lo,p.z); hi = Math.max(hi,p.z); }
			return [lo,hi];
		}

		// Writes the blocks into the game's World (js/world.js), the grid's corner at world 0,0,0;
		// with cut, the overview's cut-away copy, showing no space above level top if it's given.
		// Each material's block comes from the palette.
		toWorld(world,cut,top) {
			let g = this.grid;
			let types = this.styles.map( palette => MatName.map( name => {
				if( name == 'VOID' ) return null;
				if( name == 'OPEN' ) return [ [BlockType.AIR, 100] ];
				let p = palette[name];
				let mix = typeof p == 'string' ? { [p]: 100 } : p;
				let out = [];
				let sum = 0;
				for( let id in mix ) {
					if( !BlockType[id] ) throw new Error( 'CarvePalettes: '+id+' (for '+name+') is not a block type (js/dataBlocks.js)' );
					sum += mix[id];
					out.push( [BlockType[id], sum] );
				}
				if( sum != 100 ) throw new Error( 'CarvePalettes: the mix for '+name+' adds up to '+sum+', not 100' );
				for( let [b] of out ) {
					if( !!b.notable != Rift.notable.includes( Mat[name] ) ) throw new Error( 'CarvePalettes: '+b.id+' (for '+name+') '+(b.notable ? 'is' : 'isn\'t')+' notable (js/dataBlocks.js) but '+name+' '+(b.notable ? 'isn\'t' : 'is')+' among the chasm\'s Notables (js/rift.js)' );
				}
				return out;
			} ) );
			let gone = cut ? this.cutAway(top) : null;
			world.init( g.sx, g.sy, g.sz );
			world.origin = { x: g.x0, y: g.y0, z: g.z0 };	// the grid's corner, at world 0,0,0
			world.bulkChangeBegin();
			g.forEach( (x,y,z,m,i) => {
				if( m == Mat.VOID || m == Mat.OPEN || (gone && gone[i]) ) return;
				let mix = types[g.style[i]][m];
				let block = mix[0][0];
				if( mix.length > 1 ) {
					let h = hash100(x,y,z);
					block = mix.find( ([b,upTo]) => h < upTo )[0];
				}
				world.setBlock( x-g.x0, y-g.y0, z-g.z0, block );
			} );
			world.bulkChangeEnd();
			// The river's currents (js/body.js reads them): the world's cells are the grid's, in its order.
			if( world.strideX != g.sy*g.sz || world.strideY != g.sz ) throw new Error( 'Carving.toWorld: the world\'s cells aren\'t laid out as the grid\'s' );
			world.flow = g.flow;
		}

		// A world position (blocks, floats) from a grid one.
		worldPos(at) {
			return [ at[0] - this.grid.x0, at[1] - this.grid.y0, at[2] - this.grid.z0 ];
		}
	}

	return {
		Mat: Mat,
		// What the chasm's cut shares (js/rift.js).
		CarveParts: { U: U, Mat: Mat, MatName: MatName, isOpen: isOpen, hash100: hash100, bk: bk, ck: ck, Compass: Compass },
		CarvePalettes: CarvePalettes,
		BlockGrid: BlockGrid,
		Carving: Carving,
	};
});
