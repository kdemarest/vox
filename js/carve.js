Module.add('carve',function() {

	// Blocks: the fourth layer of the dungeon generator (design.md, 4. Blocks). It turns the
	// furnished rooms (js/room.js, Interiors) and the blu's halls (js/bluLayout.js, js/hall.js) into blocks:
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
	// Coordinates are world blocks, as the layout's (js/bluLayout.js, BluDungeon): a space's feet at z
	// stand on the block at z-1.

	let Mat = { VOID: 0, OPEN: 1, FLOOR: 2, WALL: 3, CEILING: 4, STEP: 5, COLUMN: 6, CAPITAL: 7, DAIS: 8, BALCONY: 9, CANDLE: 10,
		// the oil lights (js/oilLights.js; Ken, 6 Dec 2026), by role, each theme's palette naming the
		// light that fills it: a font on a wall, small and large; a standing bowl, its flame drawn over
		// it in the block above (BOWL_FLAME, kept open air for it)
		FONT_SMALL: 11, FONT_LARGE: 12, BOWL: 13, BOWL_FLAME: 14,
		// a light gone out: a font gone dry, a bowl with no fire
		FONT_DRY: 15, BOWL_DRY: 16,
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
		// a rimstone river's dams (js/river.js): calcite one can climb, and the thin sheet of water
		// running over each one's top, which one walks through
		CALCITE: 49, SHEET: 50,
		// a teleporter, one way back to the spawn (js/play.js): the way home's, in a faux doorway
		// off the climax's spur room (homeDoor), and the river's end's (js/river.js)
		TELEPORT: 51,
		// decor (js/decor.js, DecorKinds): the obelisk's three blocks, bottom to top
		OBELISK_BASE: 52, OBELISK_MIDDLE: 53, OBELISK_TOP: 54,
		// a vent burning in the floor at a rough cave hall's squeeze, a crawl ahead (js/hall.js, squeezeIt)
		FLOOR_VENT: 55,
		// a prop: a bench against a foyer's wall (js/dress.js, Props; Ken, 3 Dec 2026, l3: the way home's room is a foyer)
		BENCH: 56,
		// a plain door, unlocked, two high (js/dataBlocks.js, PLAIN_DOOR; Ken, 3 Dec 2026, h11): its
		// upper block, and its lower one, bearing its ring; a tap swings it open (js/play.js, Play.swingOpen)
		PLAIN_DOOR: 57, PLAIN_DOOR_LATCH: 58,
		// the blue teleporter back to town (js/dataBlocks.js, TELEPORTER_BLUE; Ken, 3 Dec 2026: "each
		// dungeon's entry room has such a teleporter set into its wall, returning player to that spot in
		// town"), in a faux doorway in the entry's wall (cutTownDoor), carved as TELEPORT; it leads out of
		// the dungeon (js/play.js, Play.toTown), so the walk check takes no step from it (steps)
		TELEPORT_TOWN: 59 };
	// and the moulding's twelve, one for each way it lies against the wall, numbered on after the rest
	// (js/decor.js, moulding; js/dataBlocks.js, MOULDING_*, each its block's own name)
	let MouldingMats = [ 'LEFT', 'RIGHT', 'FRONT', 'BACK', 'LEFT_FRONT', 'LEFT_BACK', 'RIGHT_FRONT', 'RIGHT_BACK',
		'NUB_LEFT_FRONT', 'NUB_LEFT_BACK', 'NUB_RIGHT_FRONT', 'NUB_RIGHT_BACK' ].map( s => 'MOULDING_'+s );
	for( let name of MouldingMats ) Mat[name] = Object.keys(Mat).length;
	// and ladders and vines, one for each side of its block the wall it's on is (js/dataBlocks.js,
	// LADDER_*, VINE_*, each its block's own name; Ken, 2 Dec 2026: "air equivalent blocks that allow
	// player to climb"): open space one climbs (stepsFrom), the wall they're on the way RungWay says
	let RungSides = { LEFT: { x: -1, y: 0 }, RIGHT: { x: 1, y: 0 }, FRONT: { x: 0, y: -1 }, BACK: { x: 0, y: 1 } };
	let RungMats = [];
	for( let kind of [ 'LADDER', 'VINE' ] ) for( let side in RungSides ) { Mat[kind+'_'+side] = Object.keys(Mat).length; RungMats.push( kind+'_'+side ); }
	// and a slab (Ken, 3 Dec 2026, r14: "real half-height blocks"): the lower half of its block,
	// solid; one stands on it half a block up. Its block is the step's material's slab (toWorld;
	// js/dataBlocks.js, Slabs). To everything but the walk check (rests, standable, stepsFrom: they
	// count half blocks, HalfOf) it is solid, a whole block, which errs safe.
	Mat.SLAB = Object.keys(Mat).length;
	// and an air vent (js/oilLights.js, airVent; Ken, 12 Dec 2026): a block of floor under water, bubbling
	// air, so one in the water over it breathes (BreathOf), where a flood can dig no pocket (floodTo)
	Mat.AIR_VENT = Object.keys(Mat).length;
	// and a portcullis, the plain door's variant that lifts (Ken, 3 Dec 2026: "add a portcullis
	// variant"; js/dataBlocks.js, PORTCULLIS_*), two high: its upper block, and its lower, bearing the
	// points, for each way its bars run (_X along x, the way through along y), each its block's own
	// name. A tap lifts it (js/play.js, Play.lift); like a plain door, open to the walk check (OpenOf).
	// Half are found jammed shut, a brass wedge under their points (Ken, 8 Dec 2026: "half of portcullises are
	// found already wedged. tapping the wedge unjams it"; PortcullisJammed; js/dataBlocks.js, PORTCULLIS_*JAMMED_*):
	// open to the walk check all the same, since a tap frees one.
	let PortcullisMats = [ 'PORTCULLIS_X', 'PORTCULLIS_TEETH_X', 'PORTCULLIS_Y', 'PORTCULLIS_TEETH_Y', 'PORTCULLIS_JAMMED_X', 'PORTCULLIS_TEETH_JAMMED_X', 'PORTCULLIS_JAMMED_Y', 'PORTCULLIS_TEETH_JAMMED_Y' ];
	for( let name of PortcullisMats ) Mat[name] = Object.keys(Mat).length;
	let PortcullisJammed = 50;	// % of portcullises hung found jammed shut (hangDoors)
	// and a stand-in for an object not yet made (a fountain, a well, an anvil; js/dataBlocks.js,
	// STAND_IN; js/town.js, standIns): solid, a little gem in its block
	Mat.STAND_IN = Object.keys(Mat).length;
	// and the oil lights' other roles (js/oilLights.js): candles gone out; a lantern and a pan of oil
	// hung in mid air; natural vents in a wall, by what burns (amber, blue, marsh-gas green), and in a
	// floor, blue and green (FLOOR_VENT is amber). All passable, open to the walk check (OpenOf).
	let OilMats = [ 'CANDLE_SPENT', 'LANTERN_HUNG', 'PAN_HUNG', 'VENT_AMBER', 'VENT_BLUE', 'VENT_GREEN', 'FLOOR_VENT_BLUE', 'FLOOR_VENT_GREEN', 'VENT_PITCH' ];
	for( let name of OilMats ) Mat[name] = Object.keys(Mat).length;
	// and the oils (js/dataBlocks.js, NAPHTHA and PITCH; Ken, 6 Dec 2026): pools one swims in as in
	// water, still or burning (the oil dress lays them: js/oilLights.js, OilKinds)
	let OilFluidMats = [ 'NAPHTHA', 'NAPHTHA_BURNING', 'PITCH', 'PITCH_BURNING' ];
	for( let name of OilFluidMats ) Mat[name] = Object.keys(Mat).length;
	// and a bookcase emptied (js/dress.js, furnish: most are), a prop as the BOOKSHELF with its book
	Mat.BOOKSHELF_EMPTY = Object.keys(Mat).length;
	// and a mine's lift's call button, on the wall beside its shaft at each landing (js/organizeMine.js;
	// js/dataBlocks.js, LIFT_CALL; a tap calls the lift: js/play.js, liftTap): passable, open to the walk check
	Mat.LIFT_CALL = Object.keys(Mat).length;
	// and the town's pieces (js/dataPieces.js; js/town.js, shells: an anvil, a well, a fountain in place
	// of their stand-ins), a block for each cell of each piece and each way it faces, each its block's
	// own name: solid, as a stand-in was
	if( typeof PieceBlockNames == 'undefined' ) throw new Error( 'Carve: no PieceBlockNames: load js/dataPieces.js before js/carve.js (index.html, tools/box.js, the tools\' voxload lists)' );
	for( let name of PieceBlockNames ) Mat[name] = Object.keys(Mat).length;
	// and a building's window (js/standingRoom.js, the built envelope): glass (CommonThings)
	Mat.WINDOW = Object.keys(Mat).length;
	// and what freezes in a frozen area (js/frost.js; js/dataBlocks.js, ICE...): a pool's top frozen over, half a
	// block (a slab: HalfOf); ice whole; pitch and naphtha set solid; and the icicles hung from its ceilings, a
	// frozen drip and a giant icicle's top and tip, passable (open to the walk check, cut as moulding)
	let FrostMats = [ 'ICE_SLAB', 'ICE', 'FROZEN_PITCH', 'FROZEN_NAPHTHA', 'FROZEN_DRIP', 'ICICLE_TOP', 'ICICLE_TIP' ];
	let IcicleMats = [ 'FROZEN_DRIP', 'ICICLE_TOP', 'ICICLE_TIP' ];
	for( let name of FrostMats ) Mat[name] = Object.keys(Mat).length;
	let MatName = Object.keys(Mat);
	if( MatName.length > 65536 ) throw new Error( 'Carve: '+MatName.length+' materials, more than a grid\'s Uint16Array (BlockGrid.mat) holds' );
	// The lights that hang on a wall (toWorld turns each to face out from its wall: wallSide).
	// What one swims in (Carving.steps, swim): water, and the oils.
	let FluidOf = new Uint8Array( MatName.length );
	for( let name of [ 'WATER' ].concat( OilFluidMats ) ) FluidOf[ Mat[name] ] = 1;
	// What each light the carving writes is (Ken, 16 Dec 2026: "light sources should have classifications"; "gouges get a
	// minor natural light, like a glowing mushroom ... gouges should get lights like other things get lights"), a row by
	// material: strength, how bright (js/room.js, Light: faint, dim, lit, blaze); origin, made (oil and wax: a font, a
	// candle, a bowl, a lantern, a pan) or natural (what grows or seeps: a glowing mushroom, a gas vent), whatever the
	// theme's palette dresses it as (a natural room's candle is a glowing mushroom); stands, where it goes: floor, wall
	// (beside one, a block up: wallSide turns it to face out), air (hung); out, the material it is gone out (a dilapidated
	// dungeon's), null where it never goes out or is already; over, the material over it that goes with it (a bowl's flame),
	// null for none; dark, true for one gone out (no light). A light is asked for by its class (Carving.light: a strength,
	// or { strength, origin, stands }), never by its material; lightOf finds the one row lit that fits.
	let LightKinds = {
		CANDLE:				{ strength: 'faint', origin: 'made', stands: 'floor', out: 'CANDLE_SPENT', over: null, dark: false },
		FONT_SMALL:			{ strength: 'dim', origin: 'made', stands: 'wall', out: 'FONT_DRY', over: null, dark: false },
		FONT_LARGE:			{ strength: 'lit', origin: 'made', stands: 'wall', out: 'FONT_DRY', over: null, dark: false },
		BOWL:				{ strength: 'blaze', origin: 'made', stands: 'floor', out: 'BOWL_DRY', over: 'BOWL_FLAME', dark: false },
		LANTERN_HUNG:		{ strength: 'lit', origin: 'made', stands: 'air', out: null, over: null, dark: false },
		PAN_HUNG:			{ strength: 'dim', origin: 'made', stands: 'air', out: null, over: null, dark: false },
		CANDLE_SPENT:		{ strength: 'faint', origin: 'made', stands: 'floor', out: null, over: null, dark: true },
		FONT_DRY:			{ strength: 'lit', origin: 'made', stands: 'wall', out: null, over: null, dark: true },
		BOWL_DRY:			{ strength: 'blaze', origin: 'made', stands: 'floor', out: null, over: null, dark: true },
		VENT_AMBER:			{ strength: 'lit', origin: 'natural', stands: 'wall', out: null, over: null, dark: false },
		VENT_BLUE:			{ strength: 'lit', origin: 'natural', stands: 'wall', out: null, over: null, dark: false },
		VENT_GREEN:			{ strength: 'lit', origin: 'natural', stands: 'wall', out: null, over: null, dark: false },
		VENT_PITCH:			{ strength: 'dim', origin: 'natural', stands: 'wall', out: null, over: null, dark: false },
		FLOOR_VENT:			{ strength: 'lit', origin: 'natural', stands: 'floor', out: null, over: null, dark: false },
		FLOOR_VENT_BLUE:	{ strength: 'lit', origin: 'natural', stands: 'floor', out: null, over: null, dark: false },
		FLOOR_VENT_GREEN:	{ strength: 'lit', origin: 'natural', stands: 'floor', out: null, over: null, dark: false },
		MUSHROOM:			{ strength: 'faint', origin: 'natural', stands: 'floor', out: null, over: null, dark: false },	// a glowing cluster (GLOW_CLUSTER)
	};
	let LightStrengths = [ 'faint', 'dim', 'lit', 'blaze' ], LightOrigins = [ 'made', 'natural' ], LightStands = [ 'floor', 'wall', 'air' ];
	for( let name in LightKinds ) {
		let k = LightKinds[name], where = 'Carve: LightKinds.'+name;
		if( Mat[name] === undefined ) throw new Error( where+' is no material (Mat)' );
		for( let f of [ 'strength', 'origin', 'stands', 'out', 'over', 'dark' ] ) if( k[f] === undefined ) throw new Error( where+' has no '+f );
		if( !LightStrengths.includes( k.strength ) || !LightOrigins.includes( k.origin ) || !LightStands.includes( k.stands ) ) throw new Error( where+': strength '+k.strength+', origin '+k.origin+', stands '+k.stands+' (strengths '+LightStrengths+'; origins '+LightOrigins+'; stands '+LightStands+')' );
		for( let f of [ 'out', 'over' ] ) if( k[f] !== null && Mat[ k[f] ] === undefined ) throw new Error( where+'\'s '+f+' '+k[f]+' is no material' );
	}
	// The one light lit of a class (a strength's name or number, js/room.js Light; or { strength, origin, stands }, each
	// optional but strength; a strength alone is a made one on a floor or wall, as the rooms and halls light): its material's
	// name. None, or more than one, is a loud error: the class names one.
	let lightOf = (cls) => {
		let c = typeof cls == 'object' ? cls : { strength: cls, origin: 'made' };
		let strength = typeof c.strength == 'number' ? LightStrengths[ c.strength-1 ] : c.strength;
		if( !LightStrengths.includes( strength ) ) throw new Error( 'Carve.lightOf: no strength '+c.strength+' ('+LightStrengths+')' );
		let fits = Object.keys( LightKinds ).filter( n => { let k = LightKinds[n]; return !k.dark && k.strength == strength && ( !c.origin || k.origin == c.origin ) && ( c.stands ? k.stands == c.stands : k.stands != 'air' ); } );
		if( fits.length != 1 ) throw new Error( 'Carve.lightOf: '+( fits.length ? fits.length+' lights ('+fits+')' : 'no light' )+' of the class '+JSON.stringify( c )+' (LightKinds, js/carve.js): a class names one' );
		return fits[0];
	};
	let WallLightOf = new Uint8Array( MatName.length );
	for( let name in LightKinds ) if( LightKinds[name].stands == 'wall' ) WallLightOf[ Mat[name] ] = 1;
	let RungWay = MatName.map( name => RungMats.includes( name ) ? RungSides[ name.slice( name.indexOf('_')+1 ) ] : null );	// by material: the compass step into its wall, or null
	let TapReach = 2.5, EyeHeight = 1.7;	// as js/play.js's Reach and js/body.js's standing eye
	// Units of rock round the layout's open units, every side: room for the river to run outside
	// them (js/river.js; Ken, 1 Dec 2026: "seems like false savings to keep an ungenerous margin").
	let SocketHigh = 3;	// blocks a doorway's socket reserves in its room: the door, two high, and its lintel
	let ChasmChance = 20, RiverChance = 20;	// % of dungeons with a chasm, with a river (Ken, 1 Dec 2026)
	let GridMargin = 18;	// blocks of rock round the layout, either side: the river runs out past it to RV (js/river.js)
	let GridMarginZ = 6;	// and over and under it (and the chasm's more, Rift.margin): the river only ever falls, and its
						// spring's shaft and RV stand within that; fewer blocks, faster (Ken, 1 Dec 2026: "just speed up the blocks")
	// Open: air one moves through. A candle, a font, a vent or a hung lantern is in open air and doesn't stop
	// anyone; a standing bowl does, though its flame doesn't. Water one wades through, as the game's
	// body does (js/body.js: a fluid is no wall).
	// A locked door is open to the walk check (check, steps): the story puts its key before it, and
	// in play a key opens it (js/play.js, Play.unlock). So is a plain door: one can always open it
	// (Play.swingOpen), and entities do (js/entities.js, move). Doors go in after everything that could
	// mistake one for air (lockDoors, after the dressing).
	// A table by material, looked up: the walk check and the seals ask it millions of times.
	let OpenOf = new Uint8Array( MatName.length );
	for( let m of [ Mat.OPEN, Mat.CANDLE, ...OilMats.map( n => Mat[n] ), ...OilFluidMats.map( n => Mat[n] ), Mat.FONT_SMALL, Mat.FONT_LARGE, Mat.FLOOR_VENT, Mat.BOWL_FLAME, Mat.FONT_DRY, Mat.WATER, Mat.DOOR, Mat.KEYHOLE, Mat.PLAIN_DOOR, Mat.PLAIN_DOOR_LATCH, Mat.SHEET, Mat.TELEPORT, Mat.TELEPORT_TOWN ] ) OpenOf[m] = 1;
	let MouldingOf = new Uint8Array( MatName.length );	// 1: a moulding's block, looked up (cutAway asks it per block)
	for( let name of MouldingMats ) { OpenOf[ Mat[name] ] = 1; MouldingOf[ Mat[name] ] = 1; }	// moulding has no collision (passable): air to the walk check
	for( let name of RungMats ) OpenOf[ Mat[name] ] = 1;	// so have ladders and vines: open space, climbed (stepsFrom)
	OpenOf[ Mat.LIFT_CALL ] = 1;	// a button on the wall: no collision
	for( let name of PortcullisMats ) OpenOf[ Mat[name] ] = 1;	// a portcullis, as a plain door: one can always lift it
	if( typeof PieceOpenNames == 'undefined' ) throw new Error( 'Carve: no PieceOpenNames (js/dataPieces.js)' );
	for( let name of PieceOpenNames ) { OpenOf[ Mat[name] ] = 1; MouldingOf[ Mat[name] ] = 1; }
	for( let name of IcicleMats ) { OpenOf[ Mat[name] ] = 1; MouldingOf[ Mat[name] ] = 1; }	// icicles, hung out of reach, passable (js/frost.js)	// decor pieces with no collision, or low enough to step over (js/dataPieces.js, buildPiece); the overview cuts them as moulding
	let isOpen = (m) => OpenOf[m] === 1;
	// What the walk check finds in its way (Carving.solid): 0 nothing, 1 a wall. A container is no
	// obstacle: a tap takes it.
	let SolidOf = new Uint8Array( MatName.length );
	MatName.forEach( (name,m) => { SolidOf[m] = OpenOf[m] ? 0 : 1; } );
	for( let m of [ Mat.CHEST, Mat.BARREL, Mat.CRATE, Mat.SACK ] ) SolidOf[m] = 0;
	// What a light on a wall may hang on (Carving.wallSide), best first: 1 the structure or rock (the
	// void past what's carved), 2 anything else solid (a classical band in a wall's place, a prop), 3 nothing.
	let StructurePartsAll = [ 'FLOOR', 'WALL', 'CEILING', 'STEP', 'COLUMN', 'CAPITAL', 'DAIS', 'BALCONY', 'ARCH', 'SLAB' ];
	let WallTier = new Uint8Array( MatName.length ).fill( 3 );
	MatName.forEach( (name,m) => { if( SolidOf[m] ) WallTier[m] = 2; } );
	for( let name of StructurePartsAll.concat( [ 'VOID', 'BONEWALL', 'SKULLBAND', 'SKULLS', 'CLIMB', 'CLIMB_GLOW', 'CALCITE', 'ORE' ] ) ) {
		if( Mat[name] === undefined ) throw new Error( 'Carve: WallTier names '+name+', no material (Mat)' );
		WallTier[ Mat[name] ] = 1;
	}
	// What is solid only in its lower half (Carving.half): a slab. Solid too (SolidOf), so a check
	// that doesn't count halves takes it for a whole block.
	let HalfOf = new Uint8Array( MatName.length );
	HalfOf[ Mat.SLAB ] = 1;
	HalfOf[ Mat.ICE_SLAB ] = 1;	// a pool frozen over (js/frost.js)
	// What one in the water touching it, over it or beside it, breathes from (Carving.breathes): an air vent
	// (js/dataBlocks.js, givesAir, the game's own; js/oilLights.js, airVent).
	let BreathOf = new Uint8Array( MatName.length );
	BreathOf[ Mat.AIR_VENT ] = 1;
	// Props against a wall that give way to the way home's doorway (homeDoor), standing before it:
	// dressing, never a Notable, a light, a column or the structure.
	let HomeClears = new Uint8Array( MatName.length );
	for( let m of [ Mat.RUBBLE, Mat.BONES, Mat.SKULL, Mat.SHROUD, Mat.BONEPILE, Mat.BOOKSHELF, Mat.BOOKSHELF_EMPTY, Mat.RACK, Mat.BED, Mat.TABLE, Mat.BENCH, Mat.NEST, Mat.WHEEL, Mat.MUSHROOM, Mat.STALAGMITE, Mat.ORE ] ) HomeClears[m] = 1;
	// Before the way to town's (cutTownDoor), cut after the decor and the lights: open air itself, not a
	// light, a ladder or moulding that is open to the walk but hangs on the wall it would cut, or such a prop.
	let HomeClearsOnly = (m) => m == Mat.OPEN || HomeClears[m] === 1;
	// The lights laid that the lighting pass may take away (js/finish.js, the step 'light spacing'; Ken, 16 Dec 2026:
	// "what if we did a lighting post pass, and simply removed any light that was within two blocks of another light"),
	// by material: rank, which outlasts which (LightKinds' strength for the rooms' and halls' own, so the focus and the
	// way on outlast a plain corner's candle; a lantern hung overhead with the focus's bowls, Ken's n12: "If we just narrow
	// down to the overhead and the alcove light, then we have dim light"); leaves, the material left in its place; over (optional: nothing), the
	// material over it that goes with it, and what that leaves (a bowl's flame); near (optional: the theme's spacing),
	// the spacing it's kept by in place of the theme's (the focus's two bowls, the dais's front corners, two blocks
	// apart where it's three wide, stay a pair). The classical niche's candle is
	// classical.js's (ClassicalThins). Each is a row of LightKinds. A light not here is never taken and never counts: what grows or seeps
	// (glowing moss and mushrooms, vents), the gates, burning oil, a workshop's fire.
	let ThinLights = {
		BOWL:			{ rank: 4, leaves: 'OPEN', over: { mat: 'BOWL_FLAME', leaves: 'OPEN' }, near: 1 },
		FONT_LARGE:		{ rank: 3, leaves: 'OPEN' },
		FONT_SMALL:		{ rank: 2, leaves: 'OPEN' },
		LANTERN_HUNG:	{ rank: 4, leaves: 'OPEN' },
		PAN_HUNG:		{ rank: 1, leaves: 'OPEN' },
		CANDLE:			{ rank: 1, leaves: 'OPEN' },
	};
	for( let name in ThinLights ) if( !LightKinds[name] ) throw new Error( 'Carve: ThinLights.'+name+' is no light (LightKinds)' );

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
	//     dilapidated: true or false (StoryPlans.dilapidated);
	//     settled: true where people live in what no one built (a town in its cavern), false elsewhere; a place that
	//       doesn't say isn't settled (only a town's looks say so).
	//   block: one block's name, or { name: weight } adding up to 100, picked per block by its
	//     position, so the same seed always looks the same. A mix is variants of one material
	//     (Ken, 30 Nov 2026): bricks with some mossy ones, never dirt among stone, which reads as
	//     noise; different materials come from different rules.
	// things: the theme's lights, water and the like over CommonThings, which rules may still change.
	let StructureParts = [ 'FLOOR', 'WALL', 'CEILING', 'STEP', 'COLUMN', 'CAPITAL', 'DAIS', 'BALCONY', 'ARCH' ];
	let RuleKeys = [ 'part', 'place', 'natural', 'settled', 'purpose', 'dilapidated', 'block' ];
	// A natural amber vent: mostly 45 degrees up out of its wall, some pale (hotter), some straight out.
	let VentAmber = { VENT_AMBER_UP: 60, VENT_PALE_UP: 25, VENT_AMBER_OUT: 15 };
	// A cave's small wall lights: its vents, and a quarter of them a lantern on a bracket, hung by someone come
	// before (Ken, 9 Dec 2026: "maybe some hanging from mine or cave walls"; one takes it down: js/oilLights.js, Takeable).
	let VentOrLantern = { VENT_AMBER_UP: 45, VENT_PALE_UP: 19, VENT_AMBER_OUT: 11, OIL_LANTERN_WALL: 25 };
	// A natural room's lights, in any theme: vents in its rock, not fonts (Ken, 6 Dec 2026).
	let NaturalLights = [ { natural: true, part: [ 'FONT_SMALL', 'FONT_LARGE' ], block: VentAmber }, { natural: true, part: 'FONT_DRY', block: 'VENT_DRY' } ];
	// What most themes share: lights, loot, the dead, and the props.
	let CommonThings = {
		CLIMB:		'CLIMBING_STONE',
		CLIMB_GLOW:	'CLIMBING_MOSS',
		DOOR:		'LOCKED_DOOR',
		KEYHOLE:	'LOCKED_DOOR_KEYHOLE',
		PLAIN_DOOR:	'PLAIN_DOOR',
		PLAIN_DOOR_LATCH:	'PLAIN_DOOR_LATCH',
		CALCITE:	'CALCITE',
		AIR_VENT:	'AIR_VENT',		// js/oilLights.js, airVent
		SHEET:		'WATER_SHEET',
		TELEPORT:	'TELEPORTER',
		TELEPORT_TOWN:	'TELEPORTER_BLUE',
		OBELISK_BASE:	'OBELISK_BASE',
		OBELISK_MIDDLE:	'OBELISK_MIDDLE',
		OBELISK_TOP:	'OBELISK_TOP',
		BONEWALL:	'BONE_WALL',
		SKULLBAND:	'SKULL_BAND',
		SKULLS:		'SKULL_WALL',
		// the oil lights (js/oilLights.js, OilBlocks: a piece's family, turned to its wall by toWorld)
		CANDLE:		'CANDLES',
		CANDLE_SPENT:	'CANDLES_SPENT',
		FONT_SMALL:	'OIL_FONT_SMALL',
		FONT_LARGE:	'OIL_FONT_LARGE',
		FONT_DRY:	'OIL_FONT_DRY',
		BOWL:		'OIL_BOWL',
		BOWL_FLAME:	'AIR',		// the bowl's flame is drawn (js/flame.js), the block over it kept clear for it
		BOWL_DRY:	'OIL_BOWL_DRY',
		LANTERN_HUNG:	'OIL_LANTERN',
		PAN_HUNG:	'OIL_PAN',
		VENT_AMBER:	VentAmber,
		VENT_BLUE:	{ VENT_BLUE_UP: 60, VENT_BLUE_OUT: 40 },
		VENT_GREEN:	'VENT_GREEN_UP',
		VENT_PITCH:	'VENT_PITCH',
		FLOOR_VENT:	'FLOOR_VENT_AMBER',
		FLOOR_VENT_BLUE:	'FLOOR_VENT_BLUE',
		FLOOR_VENT_GREEN:	'FLOOR_VENT_GREEN',
		NAPHTHA:	'NAPHTHA',
		NAPHTHA_BURNING:	'NAPHTHA_BURNING',
		PITCH:		'PITCH',
		PITCH_BURNING:	'PITCH_BURNING',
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
		BOOKSHELF_EMPTY:	'BOOKCASE_EMPTY',
		RACK:		'WEAPON_RACK',
		BED:		'COT',
		TABLE:		'TABLE',
		BENCH:		'BENCH',
		BARREL:		'BARREL',
		CRATE:		'CRATE',
		SACK:		'SACKS',
		URN:		'URN',
		ALTAR:		'ALTAR',
		BONEPILE:	'BONE_PILE',
		NEST:		'NEST',
		WHEEL:		'WHEEL',
		MUSHROOM:	'GLOW_CLUSTER',	// js/oilLights.js
		STALAGMITE:	'STALAGMITE',
		ORE:		{ IRON: 60, GOLD: 40 },
		STAND_IN:	'STAND_IN',
		WINDOW:		'GLASS',
		LIFT_CALL:	'LIFT_CALL',
	};
	// Where people settled what no one built (a town in its cavern: Ken, 17 Dec 2026: "sentients wouldn't leave live fire
	// vents. they would use oil lamps"; "the town is in fact built inside a cave, there just needs to be a modifier for how
	// the humans would have modified that area"): every made light is the common oil one, over the natural rock's vents
	// and glowing mushrooms; the last rules of every palette (Palettes.resolve).
	let SettledLights = Object.keys( LightKinds ).filter( k => LightKinds[k].origin == 'made' ).map( k => {
		if( CommonThings[k] === undefined ) throw new Error( 'Carve: SettledLights: CommonThings has no '+k+', a made light (LightKinds)' );
		return { settled: true, part: k, block: CommonThings[k] };
	} );
	for( let name of MouldingMats ) CommonThings[name] = name;	// the moulding's blocks, each its material's name
	for( let name of RungMats ) CommonThings[name] = name;		// and the ladders' and vines'
	for( let name of PortcullisMats ) CommonThings[name] = name;	// and a portcullis's
	for( let name of PieceBlockNames ) CommonThings[name] = name;	// and the town's pieces'
	for( let name of FrostMats ) CommonThings[name] = name;		// and what freezes (js/frost.js)
	// Doors in doorways (Ken, 3 Dec 2026: "themes can specify door frequency from 0.0 to 1.0. default
	// is 0.5."; Carving.hangDoors): each theme's doorFrequency is the chance a doorway into a worked
	// room gets a door, DoorFrequency where it doesn't say; its doorMix, which door, as weights adding
	// up to 100: plain (PLAIN_DOOR, a tap swings it open) and portcullis (PORTCULLIS_*, a tap lifts it).
	// Every theme says its mix, here, in its palette; none has a default.
	let DoorFrequency = 0.5;	// Ken's default, for a theme that names no doorFrequency
	let DoorKinds = [ 'plain', 'portcullis' ];
	let CarvePalettes = {
		// Tombs: oak doors, and iron gates before the dead.
		crypt: {
			classical: true,	// its worked rooms and halls take the classical dress (js/classical.js)
			formations: { rooms: null, cavern: { flowstone: 20, popcorn: 12, bacon: 4, stalactites: 6, rimstone: 4 } },	// worked rooms have none; its caverns are natural (Ken, 13 Dec 2026: "the giant cave around a town or a massive is natural")
			doorMix: { plain: 60, portcullis: 40 },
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
				...NaturalLights,
				{ dilapidated: true, part: 'WALL', block: { STONE_BRICKS: 45, CRACKED_STONE_BRICKS: 35, MOSSY_STONE_BRICKS: 20 } },
				{ dilapidated: true, part: 'CEILING', block: { STONE_BRICKS: 55, CRACKED_STONE_BRICKS: 45 } },
				{ dilapidated: true, part: ['FLOOR','STEP'], block: { COBBLESTONE: 55, CRACKED_COBBLESTONE: 45 } },
				{ purpose: ['library','barracks'], part: ['FLOOR','STEP'], block: 'PLANK' },
				{ purpose: ['shrine','tomb'], part: ['FLOOR','DAIS'], block: 'POLISHED_STONE' },
				{ purpose: 'treasury', part: 'FLOOR', block: 'POLISHED_STONE' },
				// c16 (Ken, 6 Dec 2026): mosaic floors in its shrines and tombs, round their daises; rusticated
				// stone round its treasuries.
				{ purpose: ['shrine','tomb'], part: 'FLOOR', block: 'MOSAIC' },
				{ purpose: 'treasury', part: 'WALL', block: 'RUSTICATED' },
			],
		},
		// Wet brick, slime, lanterns, foul water.
		sewer: {
			classical: false,
			formations: { rooms: null, cavern: { flowstone: 20, popcorn: 12, bacon: 4, stalactites: 6, rimstone: 4 } },	// worked rooms have none; its caverns are natural (Ken, 13 Dec 2026: "the giant cave around a town or a massive is natural")
			doorFrequency: 0.4, doorMix: { plain: 30, portcullis: 70 },	// mostly grates, as across a culvert
			things: { WATER: 'SEWER_WATER', RUNNER: 'PLANK' },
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
				...NaturalLights,
				{ dilapidated: true, part: ['FLOOR','WALL','CEILING'], block: { GRIMY_BRICKS: 50, SLIMY_BRICKS: 50 } },
				{ purpose: ['rat nest','lair'], part: 'FLOOR', block: 'DIRT' },
				{ purpose: ['smugglers\' den','storeroom'], part: ['FLOOR','STEP'], block: 'PLANK' },
			],
		},
		// Pale dressed stone, green with algae near the water; green lamps.
		cistern: {
			classical: true,
			formations: { rooms: null, cavern: { flowstone: 20, popcorn: 12, bacon: 4, stalactites: 6, rimstone: 4 } },	// worked rooms have none; its caverns are natural (Ken, 13 Dec 2026: "the giant cave around a town or a massive is natural")
			doorFrequency: 0.6, doorMix: { plain: 50, portcullis: 50 },	// works kept shut: sluice gates and keepers' doors
			things: { FONT_SMALL: 'GAS_LAMP_GREEN', FONT_LARGE: 'GAS_LAMP_GREEN', BOWL: 'OIL_BOWL_GREEN', LANTERN_HUNG: 'GAS_LANTERN_GREEN', WATER: 'CISTERN_WATER' },	// gas lamps fed from the marsh gas (Valheim's green fires at a swamp crypt)
			blocks: [
				{ block: 'CISTERN_STONE' },
				{ part: 'FLOOR', block: { CISTERN_STONE: 70, ALGAE_STONE: 30 } },
				{ part: 'WALL', block: { CISTERN_STONE: 75, ALGAE_STONE: 25 } },
				{ part: 'CEILING', block: { CISTERN_STONE: 85, ALGAE_STONE: 15 } },
				{ part: 'COLUMN', block: 'CISTERN_COLUMN' },
				{ natural: true, block: 'ROUGH_STONE' },
				{ natural: true, part: 'FLOOR', block: 'DIRT' },
				...NaturalLights,
				{ dilapidated: true, part: 'FLOOR', block: { CISTERN_STONE: 55, ALGAE_STONE: 45 } },
				{ dilapidated: true, part: ['WALL','CEILING'], block: { CISTERN_STONE: 50, ALGAE_STONE: 50 } },
				{ purpose: 'pump room', part: ['FLOOR','STEP'], block: 'PLANK' },
				{ purpose: 'filter beds', part: 'FLOOR', block: 'SAND' },
				{ purpose: 'shrine', part: ['FLOOR','DAIS'], block: 'POLISHED_STONE' },
				{ purpose: 'shrine', part: 'FLOOR', block: 'MOSAIC' },	// c16
				{ purpose: 'drowned hall', part: 'FLOOR', block: { ALGAE_STONE: 70, CISTERN_STONE: 30 } },
			],
		},
		// Rough rock and earth floors; timber props for arches; glowing mushrooms for candles.
		cave: {
			classical: false,
			formations: { rooms: { flowstone: 30, popcorn: 20, bacon: 6, stalactites: 10, rimstone: 6 }, cavern: { flowstone: 30, popcorn: 20, bacon: 6, stalactites: 10, rimstone: 6 } },	// its natural rooms' and caverns' formations, % of each's sites (js/formations.js; Ken, 13 Dec 2026)
			doorFrequency: 0.3, doorMix: { plain: 100, portcullis: 0 },	// few, and only goblins' plank doors: no ironwork
			things: { CANDLE: 'GLOWSHROOM', FONT_SMALL: VentOrLantern, FONT_LARGE: VentAmber, FONT_DRY: 'VENT_DRY', BOWL: 'FLOOR_VENT_AMBER', RUNNER: 'DIRT' },	// natural: vents, not fonts; now and then a lantern someone hung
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
		// Mines (Ken, 2 Dec 2026: "make Mines (a new theme) have timber regularly. mines count as
		// worked."): rough-cut rock, earth floors, plank floors where miners live and work, timber
		// for the halls' sets (ARCH), the rooms' posts (pilasters) and pillars (columns), lanterns.
		// The doorways' lips are timbers one sees through (place 'doorpost', hallDoorways; Ken, 2 Dec
		// 2026: "in mines, gray white tan timbers go inset to left and right of door. they are full
		// blocks for all purposes, but visually they can be seen through"; 3 Dec: "a single solid
		// piece of wood, a tree trunk, roundish, filling 70% of its block"), and so is the lintel over
		// them, the trunk lying across (Ken, m7: "yes timber lintel"): place 'lintel x' over a
		// doorway whose row runs along x, 'lintel y' along y, so it lies along the row.
		// Since 10 Dec 2026 the Deep Halls (Ken: the dwarven-built mine "doesnt much resemble a mine";
		// the mines are js/organizeMine.js's).
		deephall: {
			classical: false,
			formations: { rooms: null, cavern: { flowstone: 20, popcorn: 12, bacon: 4, stalactites: 6, rimstone: 4 } },	// worked rooms have none; its caverns are natural (Ken, 13 Dec 2026: "the giant cave around a town or a massive is natural")
			doorMix: { plain: 85, portcullis: 15 },	// plank doors under the timber lintels, now and then a gate
			things: { FONT_SMALL: 'OIL_LANTERN_WALL', FONT_LARGE: 'OIL_LANTERN_WALL', RUNNER: 'PLANK' },	// lanterns on brackets
			blocks: [
				{ block: 'ROUGH_STONE' },
				{ part: 'FLOOR', block: 'DIRT' },
				{ part: ['STEP','BALCONY','DAIS'], block: 'PLANK' },
				{ part: ['COLUMN','CAPITAL','ARCH'], block: 'OAK_LOG' },
				{ place: 'doorpost', part: 'WALL', block: 'MINE_TIMBER' },
				{ place: 'lintel x', part: 'WALL', block: 'MINE_LINTEL_X' },
				{ place: 'lintel y', part: 'WALL', block: 'MINE_LINTEL_Y' },
				{ natural: true, part: 'FLOOR', block: 'DIRT' },
				...NaturalLights,
				{ dilapidated: true, part: 'FLOOR', block: 'GRAVEL' },
				{ purpose: ['tool store','miners\' bunks','winch room'], part: ['FLOOR','STEP'], block: 'PLANK' },
				// Ore in the rock: iron and gold are stone with flecks (tools/makeTextures.py, ore).
				{ purpose: 'ore face', part: ['WALL','CEILING'], block: { STONE: 70, IRON: 20, GOLD: 10 } },
				{ purpose: 'deep working', part: ['WALL','CEILING'], block: { STONE: 80, IRON: 12, GOLD: 8 } },
			],
		},
		// The mines (js/organizeMine.js; Ken, 9–10 Dec 2026): only the base the mine's own looks are laid
		// over. Each level's rock, floor, steps and timber are the mine's (MineLooks), each block's rock
		// its band, vein or seam.
		mines: {
			classical: false,
			formations: { rooms: null, cavern: { flowstone: 20, popcorn: 12, bacon: 4, stalactites: 6, rimstone: 4 } },	// worked rooms have none; its caverns are natural (Ken, 13 Dec 2026: "the giant cave around a town or a massive is natural")
			doorMix: { plain: 100 },	// a storage compartment's door, the mines' only doors
			things: { FONT_SMALL: 'OIL_LANTERN_WALL', FONT_LARGE: 'OIL_LANTERN_WALL', RUNNER: 'PLANK' },
			blocks: [
				{ block: 'ROUGH_STONE' },
				{ part: 'FLOOR', block: 'GRAVEL' },
				{ part: ['STEP','BALCONY','DAIS'], block: 'COBBLESTONE' },
				{ part: ['COLUMN','CAPITAL','ARCH'], block: 'MINE_TIMBER' },
			],
		},
	};

	// Skulls set in an ossuary's bones (bonework), by the wall's middle's width in blocks: three
	// for one cell, six for two. Each is four lines, its top first, X a skull.
	let SkullPatterns = {
		cross: {
			3: [ '.X.', 'XXX', '.X.', '.X.' ],
			4: [ '.XX.', 'XXXX', '.XX.', '.XX.' ],
			6: [ '..XX..', 'XXXXXX', '..XX..', '..XX..' ],
		},
		heart: {
			3: [ 'X.X', 'XXX', 'XXX', '.X.' ],
			4: [ 'X..X', 'XXXX', 'XXXX', '.XX.' ],
			6: [ 'XX..XX', 'XXXXXX', '.XXXX.', '..XX..' ],
		},
		ring: {
			3: [ '.X.', 'X.X', 'X.X', '.X.' ],
			4: [ '.XX.', 'X..X', 'X..X', '.XX.' ],
			6: [ '.XXXX.', 'X....X', 'X....X', '.XXXX.' ],
		},
	};

	let Compass = [ { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 } ];
	// Stairs drawn as stairs (Carving.stepFacing): each Compass way's stair block side (js/dataBlocks.js,
	// <NAME>_STAIR_<side>: BACK is y+, RIGHT x+), and what is rock to a stair's look: the structure
	// and the walls' kin, so a prop or a light on a tread, or water at its foot, still reads as open.
	let StairUpOf = [ 'BACK', 'RIGHT', 'FRONT', 'LEFT' ];
	let StairRockOf = new Uint8Array( MatName.length );
	for( let name of StructureParts.concat( [ 'VOID', 'CLIMB', 'CLIMB_GLOW', 'BONEWALL', 'SKULLBAND', 'SKULLS' ] ) ) {
		if( Mat[name] === undefined ) throw new Error( 'carve.js, StairRockOf: no Mat.'+name );
		StairRockOf[ Mat[name] ] = 1;
	}
	// Breath under water, for the one water check (Ken, 12 Dec 2026, d1: "it's the same check, and if it's
	// moving water or still water, it's still water ... you can have moving and still water right next to
	// each other, so we need some sort of adaptive walker through water"): the walk check's and a flood's
	// pockets' alike (Carving.swimTime, buildNeed; reach, farthestUnder). The s a breath lasts (js/play.js, AirFor), one's
	// swim and a current's push a strength, in blocks a second (js/body.js, Physics: swim, currentStep),
	// checked equal to theirs when play starts (Play); and the share of a breath each may spend between
	// breaths: the walk check a breath less a little (Ken: "if a breath swims 19 blocks ... the test should
	// figure out whether one can reach 18 blocks"), a flood's pockets more (Ken: "15 blocks is your air
	// pocket distance"). A swim from air on through to air spends it once; into a dead end, there and back
	// (Ken: "only dead ends ... need to check the swimming half way turn around").
	let Breath = { seconds: 15, swim: 1.3, currentStep: 0.15, walk: 0.92, flood: 0.77 };
	let FlowCos = new Float64Array(16), FlowSin = new Float64Array(16);	// a current's way, in 16ths of a turn (js/river.js, flowOf)
	for( let k=0 ; k<16 ; ++k ) { FlowCos[k] = Math.cos( k*Math.PI/8 ); FlowSin[k] = Math.sin( k*Math.PI/8 ); }
	let Six = [ [1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1] ];	// the steps one swims
	// A heap of grid indices by a key, least first, for the breath's Dijkstra (Carving.buildNeed):
	// typed arrays grown as needed and kept, so nothing is made per place.
	class BreathHeap {
		constructor() { this.idx = new Int32Array(1024); this.key = new Float64Array(1024); this.size = 0; }
		clear() { this.size = 0; }
		topKey() { return this.key[0]; }
		push(i,k) {
			if( this.size == this.idx.length ) {
				let idx = new Int32Array( this.size*2 ), key = new Float64Array( this.size*2 );
				idx.set( this.idx ); key.set( this.key ); this.idx = idx; this.key = key;
			}
			let at = this.size++, idx = this.idx, key = this.key;
			while( at > 0 ) {
				let up = (at-1) >> 1;
				if( key[up] <= k ) break;
				idx[at] = idx[up]; key[at] = key[up]; at = up;
			}
			idx[at] = i; key[at] = k;
		}
		pop() {
			let idx = this.idx, key = this.key, top = idx[0], n = --this.size;
			if( n == 0 ) return top;
			let i = idx[n], k = key[n], at = 0;
			for( ;; ) {
				let c = 2*at+1;
				if( c >= n ) break;
				if( c+1 < n && key[c+1] < key[c] ) c += 1;
				if( key[c] >= k ) break;
				idx[at] = idx[c]; key[at] = key[c]; at = c;
			}
			idx[at] = i; key[at] = k;
			return top;
		}
	}
	// A local offset turned r quarter turns clockwise, as the layout turns rooms (room.rot, js/bluLayout.js, asLayout).
	let turn = (x,y,r) => r==0 ? [x,y] : r==1 ? [y,-x] : r==2 ? [-x,-y] : [-y,x];
	let ck = (x,y) => x+','+y;
	let bk = (x,y,z) => x+','+y+','+z;
	// How far along a stair (0, 1, 2) a block at (i,j) in its unit is, climbing toward dir.
	let along = (i,j,dir) => dir==0 ? j : dir==1 ? i : dir==2 ? 2-j : 2-i;
	// A position's hash, 0..99, for picking among a palette's mix.
	// The oil (Carving.layOil): pitch vents, OilVents[0] to OilVents[1] where there's room, none
	// within OilVentApart blocks of another; a seep in OilSeepPct in 100 halls, none within OilSeepEnd
	// of its ends, OilSeepPitchPct of them pitch, OilSeepLitPct burning. First guesses (Ken: "just a
	// few", "rare", "sometimes lit, but also sometimes not").
	let OilVents = [ 2, 3 ], OilVentApart = 10;
	// What a room's pool holds, by theme, weighted (Ken, 7 Dec 2026: "if we dont have pools of naphtha
	// or pitch, make some esp. in caves"; carveFeatures). Chosen by the seed (its own draw, 'pool' and
	// the room, so nothing else the seed picks moves).
	let PoolFluids = {
		cave:		{ WATER: 45, NAPHTHA: 20, PITCH: 20, NAPHTHA_BURNING: 10, PITCH_BURNING: 5 },
		sewer:		{ WATER: 80, PITCH: 12, NAPHTHA: 5, PITCH_BURNING: 3 },
		deephall:	{ WATER: 70, NAPHTHA: 15, PITCH: 10, NAPHTHA_BURNING: 5 },
		crypt:		{ WATER: 90, PITCH: 10 },
		cistern:	{ WATER: 100 },
	};
	let OilSeepPct = 12, OilSeepEnd = 3, OilSeepPitchPct = 45, OilSeepLitPct = 50, OilSeepCross = 3;
	// Blue jets (Ken, 6 Dec 2026, d3: "blue now in the pit and chasms"), OilBlue[0] to OilBlue[1] in the
	// chasm's and the shaft's walls; green marsh-gas vents, OilGreen of them over the water in a cave,
	// a sewer or a cistern (a cistern's where its walls cracked).
	let OilBlue = [ 1, 2 ], OilGreen = [ 2, 3 ];
	// Lamps hung in mid air (Ken: "just put them in mid air"): LampHigh blocks over a room's floor, as a
	// town's (js/town.js), or as near as its ceiling lets, never under LampLow; one for each LampEvery of
	// its floor's blocks, LampApart from each other at least, the first over its middle. In the rooms
	// people kept (OilThemes' hungIn): a crypt's shrines, the mines' working rooms, the sewer's inhabited bits, and
	// every worked room of a cistern (its green gas lanterns, hung from its vaults). And a pair on each
	// balcony and loggia (Ken: "think 1800s opera house"; "i actually want them in the balcony space, so
	// the player can see the light from below and know to go explore there"): over its front row's two
	// ends, in the top of its space (a ledge is 3 open over its floor).
	let LampHigh = 3, LampLow = 2, LampEvery = 60, LampApart = 7;
	// Wild hives (Ken, 7 Dec 2026: "make the bees"; "bigger hives too. seeing a floor to ceiling hive on a
	// wall would be cool"; the candles' bees, dark-adapted; js/oilLights.js, its hives), in a cave, each
	// a column of comb blocks: on a wall from the floor to the ceiling, or hung from the ceiling HangMost
	// blocks down at most, two open under it at least. HiveIn of each in the rooms where its glowing
	// mushrooms grow (the grotto, the mushroom garden); one in HiveShare in 100 of its other rooms, on a
	// wall if one can be. HiveApart blocks from each other. Always in reach (Ken: its combs are tapped
	// for wax and honey): a wall's from its foot up (and its rough rock climbed); a hung one's foot
	// HiveLow over the floor at most, or, higher, by a wall one climbs; never high in the open.
	// And hidden ones (Ken: "an opening into a wall, and you see bees go in and out. if you tap the wall,
	// it crumbles away revealing hive"): a wall's hive in the rock itself, its face the wall's own rock
	// but for a hole a block up the bees use (js/oilLights.js, hiveHole), the whole column the wall's
	// till a tap crumbles it away (Carving.hidden; js/play.js, reveal); one in the mushroom garden, in
	// HiddenShare in 100 of a cave's other rooms.
	// That many only in a cave of many hives, ManyHives in 100 of them (Ken, 7 Dec 2026: "that is WAY
	// too many hives. 10% at most, not 1 in 4, and like one hive per area unless beekeeping is
	// happening, or you rolled a 2% chance of 'many hives'"). Any other cave has one: in a room where the
	// glowing mushrooms grow if it can be, else another the seed picks; hidden in the rock one time in
	// OneHidden of 100, else on a wall if one can be, else hung. (Beekeeping is the towns' kept hives.)
	// The rooms, by role, where no hive takes a wall: their teleporters need a flat stretch of it, and a
	// hive laid there first can take the last one (seen: a flooded cave's entry, its hives off the water).
	let HiveWallsOff = { entry: 'the way to town (cutTownDoor)', home: 'the way home (homeDoor)' };
	let HiveIn = { grotto: { wall: 1, hang: 1 }, 'mushroom garden': { wall: 1, hang: 2, hidden: 1 } }, HiveShare = 25, HiddenShare = 30, ManyHives = 2, OneHidden = 30, HiveApart = 6, HiveLow = 3, HangMost = 3, WallLeast = 3, WallMost = 10;
	// Each theme's oil, by data (design.md, Kits, K4; Ken: every behaviour is data, never code keyed to a
	// kind): overWater, the vents just over its water ({ pitch, green }: how many of each kind, OilVents or
	// OilGreen, or none: false); hungIn, the rooms whose lamps are hung (their purposes,
	// 'worked' for every worked room, or none: null); doorLamps, its gas lamps flanking the main path's
	// doorways (hangDoorLamps); hives, its wild hives (hangHives).
	let OilThemes = {
		crypt:		{ overWater: null, hungIn: [ 'shrine' ], doorLamps: false, hives: false },
		deephall:	{ overWater: null, hungIn: [ 'gallery', 'ore face', 'winch room', 'deep working', 'tool store', 'miners\' bunks' ], doorLamps: false, hives: false },
		sewer:		{ overWater: { pitch: true, green: true }, hungIn: [ 'smugglers\' den', 'storeroom', 'sluice' ], doorLamps: false, hives: false },
		cave:		{ overWater: { pitch: false, green: true }, hungIn: null, doorLamps: false, hives: true },
		cistern:	{ overWater: { pitch: false, green: true }, hungIn: 'worked', doorLamps: true, hives: false },
		// The mines (js/organizeMine.js): marsh gas over a flooded level's water; its lanterns on its walls
		// (lights), so none hung.
		mines:		{ overWater: { pitch: false, green: true }, hungIn: null, doorLamps: false, hives: false },
	};
	// The features any area's data switches on (design.md, Kits, K5: the Finish's flood, lift, chambers
	// and gate steps). FloodTops: a flood's water's top (Volume.flood's depth), in blocks over its base, or
	// null: its halls' highest top less one (Ken, 10 Dec 2026: "the lower levels of a mine often flood, and
	// sometimes an entire level or two could be flooded, with air pockets in rooms or on the ceiling").
	let FloodTops = { knee: 0, chest: 1, whole: null };
	let FloodLower = 4;		// blocks lower at most a flood's water stands, where at its top some would be too far from air (Carving.flood)
	let ChamberWalk = 4;	// blocks walked at most from a column of a hall's run to its wall, where a sealed chamber is dug behind (sealChambers)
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
			this.mat = new Uint16Array( sx*sy*sz );	// a material each (Mat): more than 256 since the town's pieces (js/dataPieces.js), each cell turned four ways, is one each
			// For open blocks: the height from which the overview cuts their space away.
			this.cut = new Int16Array( sx*sy*sz );
			// For open blocks: the floor of their space in blocks (a room's, a hall block's, a stair's
			// lower), so the overview can hide the spaces above a height.
			this.floor = new Int16Array( sx*sy*sz );
			// Each block's look: which of the carving's palettes it takes its blocks from (0, the
			// theme's; others a room purpose's, Carving.looks). The seal gives a block the look of
			// the open space it closes.
			this.look = new Uint8Array( sx*sy*sz );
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

	// The seal over one grid's arrays (a BlockGrid's, a RoomPiece's; x major, z minor): every void
	// block touching open space (all 26 ways) becomes floor under it, ceiling over it, or wall
	// beside it, in its open block's look. One pass by index, its 26 neighbours by offset (no calls
	// per block). reserved, optional (only a room has sockets): blocks left void for someone else to
	// build (a hall's end and its doorway, RoomPiece), ReservedAir where that will be open space, so
	// the rock under it is floor and over it ceiling, ReservedWall where it will be wall.
	// edge(x,y,z): the error for open space at the grid's edge, which nothing could seal.
	let ReservedWall = 1, ReservedAir = 2;
	let sealArrays = (mat,look,sx,sy,sz,reserved,edge) => {
		let near = [];
		for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) if( dx || dy || dz ) near.push( (dx*sy + dy)*sz + dz );
		let space = reserved ? (n) => OpenOf[ mat[n] ] === 1 || reserved[n] === ReservedAir : (n) => OpenOf[ mat[n] ] === 1;
		let sealed = 0, i = 0;
		for( let x=0 ; x<sx ; ++x ) for( let y=0 ; y<sy ; ++y ) for( let z=0 ; z<sz ; ++z, ++i ) {
			if( !OpenOf[ mat[i] ] ) continue;
			if( x == 0 || y == 0 || z == 0 || x == sx-1 || y == sy-1 || z == sz-1 ) throw edge( x, y, z );
			for( let o of near ) {
				let n = i+o;
				if( mat[n] != Mat.VOID || (reserved && reserved[n]) ) continue;
				mat[n] = space( n+1 ) ? Mat.FLOOR : space( n-1 ) ? Mat.CEILING : Mat.WALL;
				look[n] = look[i];
				sealed += 1;
			}
		}
		return sealed;
	};
	// The seal's rock (sealArrays), looked up: two rooms' grids may both have it in one block (a wall
	// their niches share across the rock band between them), anything else of theirs may not meet.
	let SealRock = new Uint8Array( MatName.length );
	for( let m of [ Mat.FLOOR, Mat.WALL, Mat.CEILING ] ) SealRock[m] = 1;

	// Quarter turns of a Piece: where a local column (lx,ly) of a w×d piece lands, from the corner of its footprint.
	let rotate = (lx,ly,w,d,t) => t == 0 ? [lx,ly] : t == 1 ? [d-1-ly,lx] : t == 2 ? [w-1-lx,d-1-ly] : [ly,w-1-lx];

	// A mass built in isolation (the blueprint, the "blu": design.md, Blueprint): its own grid of
	// blocks (VOID: not its own, whatever is under it shows), the marks it offers (where to stand, a
	// trap, loot), and, once placed, its transform into the whole: { x, y, z, turns }, its footprint's
	// corner at x,y. The Massive's pieces (js/massive.js) and the ordinary dungeons' rooms
	// (RoomPiece) are each one. Here, not in js/massive.js, because carve.js loads first.
	// A space's site (js/compose.js, Space: sites), a function the organizer gave it; a loud error naming
	// the space and the site where it gave none (design.md, Kits, K2).
	let siteOf = (space,name) => {
		let f = space.sites && space.sites[name];
		if( typeof f != 'function' ) throw new Error( 'Carving: the space '+space.id+' (its role '+space.role+') offers no site '+name+': its organizer gives its record sites.'+name+' (design.md, Kits, K2)' );
		return f;
	};
	class Piece {
		constructor(name,w,d,h,look) {
			if( !(w > 0 && d > 0 && h > 0) ) throw new Error( 'Piece '+name+': a size of '+w+'×'+d+'×'+h );
			if( look === undefined ) throw new Error( 'Piece '+name+': no look' );
			Object.assign( this, { name: name, w: w, d: d, h: h, look: look } );
			this.mat = new Uint16Array( w*d*h );	// as BlockGrid.mat
			this.marks = [];	// { kind: 'waypoint' | 'spawn' | 'trap' | 'loot' | 'key', what, at: [lx,ly,lz] }
			this.at = null;
		}
		has(lx,ly,lz) { return lx >= 0 && ly >= 0 && lz >= 0 && lx < this.w && ly < this.d && lz < this.h; }
		get(lx,ly,lz) { return this.has(lx,ly,lz) ? this.mat[ (lx*this.d + ly)*this.h + lz ] : Mat.VOID; }
		set(lx,ly,lz,m) {
			if( !this.has(lx,ly,lz) ) throw new Error( 'Piece '+this.name+': ('+bk(lx,ly,lz)+') is outside it, '+this.w+'×'+this.d+'×'+this.h );
			this.mat[ (lx*this.d + ly)*this.h + lz ] = m;
		}
		fill(x0,y0,z0,x1,y1,z1,m) {
			for( let x=x0 ; x<=x1 ; ++x ) for( let y=y0 ; y<=y1 ; ++y ) for( let z=z0 ; z<=z1 ; ++z ) this.set( x, y, z, m );
		}
		// A platform's column: rock from the bottom up, its top a floor, feet at lz.
		tower(lx,ly,feet) {
			if( feet < 1 ) throw new Error( 'Piece '+this.name+': a tower with its feet at '+feet );
			for( let z=0 ; z<feet-1 ; ++z ) this.set( lx, ly, z, Mat.WALL );
			this.set( lx, ly, feet-1, Mat.FLOOR );
		}
		// The local feet on a tower's column: over its rock, floor and step (or a ramp's slab, taken
		// whole: what's widened beside it is flush with the full block after it) from the bottom up.
		ground(lx,ly) {
			let z = 0;
			while( z < this.h && [ Mat.WALL, Mat.FLOOR, Mat.STEP, Mat.SLAB ].includes( this.get( lx, ly, z ) ) ) ++z;
			if( !z ) throw new Error( 'Piece '+this.name+': no tower at ('+lx+','+ly+') to stand on' );
			return z;
		}
		mark(kind,what,lx,ly,lz) {
			if( !this.has(lx,ly,lz) ) throw new Error( 'Piece '+this.name+': its '+what+' at ('+bk(lx,ly,lz)+') is outside it' );
			this.marks.push( { kind: kind, what: what, at: [lx,ly,lz] } );
		}
		// Placed with its footprint's corner at x,y and its local z 0 at z.
		place(x,y,z,turns) { this.at = { x: x, y: y, z: z, turns: turns }; return this; }
		// Placed so its local block l lands on the whole's block p.
		placeBy(turns,l,p) {
			let [rx,ry] = rotate( l[0], l[1], this.w, this.d, turns );
			return this.place( p[0]-rx, p[1]-ry, p[2]-l[2], turns );
		}
		world(lx,ly,lz) {
			let a = this.at, [rx,ry] = rotate( lx, ly, this.w, this.d, a.turns );
			return [ a.x+rx, a.y+ry, a.z+lz ];
		}
		// The local block at the whole's x,y,z, or null outside the piece (world's inverse).
		local(x,y,z) {
			let a = this.at, rx = x-a.x, ry = y-a.y, lz = z-a.z, w = this.w, d = this.d, t = a.turns;
			let [lx,ly] = t == 0 ? [rx,ry] : t == 1 ? [ry,d-1-rx] : t == 2 ? [w-1-rx,d-1-ry] : [w-1-ry,rx];
			return this.has(lx,ly,lz) ? [lx,ly,lz] : null;
		}
	}

	// A room built in isolation (the blu's step 1; Ken, 3 Dec 2026: "once rooms are built in
	// isolation, stubs become easier to incorporate without worrying about dynamically expanding room
	// margin"): everything that belongs to the room in its own grid, in its own frame (the room's
	// local blocks, js/room.js), then composed into the dungeon's BlockGrid by its transform
	// (Carving.buildRoom, composeRoom). What the layout reads off it, and will negotiate with
	// (design.md, Blueprint: the room ↔ layout contract):
	//   footprint: w×d blocks, its outline's blocks with RoomMargin round them (its walls, its niches
	//     and their rock); h blocks high, from under its deepest chasm or pool to over its vault;
	//   F0: its floor's local z (the room's level's feet), so heights in the room read from it;
	//   sockets (the contract's connection spots): where its halls join, each { hall, dir: its local facing out (Compass), cols: the three local block columns
	//     of the doorway's row, z: their local feet, height: blocks above the floor (0 today), kind
	//     ('floor' today; a balcony's, a district's later), main: its hall on story.main }. A socket's
	//     blocks are reserved: left void, for the hall to open and frame (Carving.hallDoorways).
	//     Stubs, balconies and a room's districts (design.md, Room add-ons) would be grown in this grid,
	//     and more sockets offered, with no margin to recompute outside it.
	//   looks, cut, opened: per block, its look, and for the space it opened its overview cut
	//     (opened 1); every block starts in the room's look.
	//   columns, niches, chasms: as the Carving keeps them (world in Carving.columns...), but local.
	let RoomMargin = 2;	// blocks round a room's cells in its grid: its wall's row, and a niche's rock behind it
	class RoomPiece extends Piece {
		constructor(room,w,d,h,below,look) {
			super( room.id, w, d, h, look );
			let n = w*d*h;
			Object.assign( this, { room: room, ox: RoomMargin, oy: RoomMargin, F0: below } );	// ox, oy: where its frame's corner block is (roomPiece moves it for stubs)
			this.looks = new Uint8Array( n ).fill( look );
			this.cut = new Int16Array( n );
			this.opened = new Uint8Array( n );
			this.reserved = new Uint8Array( n );
			this.sockets = [];
			this.columns = {};	// local block key (the room's frame) → { x, y, feet, top, floor, stair }, x,y,z in this grid
			this.stubDoors = [];	// its stubs' doorway blocks, { x, y, feet, top } in this grid
			this.niches = [];	// { blocks: [[lx,ly,lz]...], niche }
			this.chasms = [];	// [lx, ly, bottom, top]
			this.sealed = 0;
		}
		index(lx,ly,lz) {
			if( !this.has(lx,ly,lz) ) throw new Error( 'RoomPiece '+this.name+': ('+bk(lx,ly,lz)+') is outside it, '+this.w+'×'+this.d+'×'+this.h );
			return (lx*this.d + ly)*this.h + lz;
		}
		// The column in this grid of the room's local block lbx,lby (its frame: blocks from its corner cell's corner).
		block(lbx,lby) { return [ lbx+this.ox, lby+this.oy ]; }
		// Open air (or water) in a void block, with its overview cut (world z).
		open(lx,ly,lz,cut,m) {
			let i = this.index(lx,ly,lz);
			if( this.mat[i] != Mat.VOID ) throw new Error( 'RoomPiece '+this.name+': ('+bk(lx,ly,lz)+') is opened twice, or opened where something was built' );
			if( this.reserved[i] ) throw new Error( 'RoomPiece '+this.name+': ('+bk(lx,ly,lz)+') is in a hall\'s socket, its doorway' );
			this.mat[i] = m === undefined ? Mat.OPEN : m;	// optional: water says so
			this.cut[i] = cut;
			this.opened[i] = 1;
		}
		seal() {
			this.sealed = sealArrays( this.mat, this.looks, this.w, this.d, this.h, this.reserved, (x,y,z) => new Error( 'RoomPiece '+this.name+': open space at ('+bk(x,y,z)+') reaches the edge of its grid, '+this.w+'×'+this.d+'×'+this.h+' (RoomMargin, Carving.roomPiece)' ) );
		}
	}

	// A palette's own functions (CarvePalettes), free of any Carving, so whatever builds an area resolves
	// its looks the same way: Carving's checkRules and resolve call them, and so may new code.
	//   Palettes.check( palette, areaKind, plan )	throws on a rule that names what isn't there: a key, a
	//		part, a purpose plan (a StoryPlans entry: name, purposes) never picks
	//   Palettes.resolve( palette, areaKind, place, dilapidated )	a place's block for every part: the things,
	//		then each rule that matches it, in order. place: { place: 'room' | 'hall' | 'doorpost' | 'lintel x'
	//		| 'lintel y', purpose, natural }; dilapidated: true or false (StoryPlans.dilapidated)
	let Palettes = {
		check(palette,areaKind,plan) {
			let where = 'CarvePalettes.'+areaKind;
			if( !palette.things || !Array.isArray(palette.blocks) ) throw new Error( where+' needs things and blocks (js/carve.js)' );
			let purposes = {};
			for( let role in plan.purposes ) for( let p in plan.purposes[role] ) purposes[p] = true;
			for( let m in palette.things ) if( Mat[m] === undefined ) throw new Error( where+'.things names '+m+', which is not a part (Mat, js/carve.js)' );
			palette.blocks.forEach( (r,i) => {
				for( let k in r ) if( !RuleKeys.includes(k) ) throw new Error( where+'.blocks['+i+'] has '+k+', not one of '+RuleKeys.join(', ') );
				if( r.block === undefined ) throw new Error( where+'.blocks['+i+'] names no block' );
				for( let m of [].concat( r.part || [] ) ) if( Mat[m] === undefined || m == 'VOID' || m == 'OPEN' ) throw new Error( where+'.blocks['+i+'] names part '+m+', which is not a part (Mat, js/carve.js)' );
				for( let p of [].concat( r.purpose || [] ) ) if( !purposes[p] ) throw new Error( where+'.blocks['+i+'] names purpose '+p+', which StoryPlans.'+plan.name+' never picks (js/story.js)' );
				if( r.place !== undefined && r.place != 'room' && r.place != 'hall' && r.place != 'doorpost' && r.place != 'lintel x' && r.place != 'lintel y' ) throw new Error( where+'.blocks['+i+'] has place '+r.place+', not room, hall, doorpost, lintel x or lintel y' );
			} );
			let hasX = palette.blocks.some( r => r.place == 'lintel x' ), hasY = palette.blocks.some( r => r.place == 'lintel y' );
			if( hasX != hasY ) throw new Error( where+' has a rule for place lintel '+(hasX ? 'x' : 'y')+' but none for lintel '+(hasX ? 'y' : 'x')+': a doorway\'s row runs along either, so its lintel needs both' );
			if( typeof palette.classical != 'boolean' ) throw new Error( where+' has no classical, true or false: whether its worked rooms and halls take the classical dress (js/classical.js)' );
			// Its doors (hangDoors): a frequency 0..1, if it says one, and its mix, always.
			let f = palette.doorFrequency;
			if( f !== undefined && !( typeof f == 'number' && f >= 0 && f <= 1 ) ) throw new Error( where+'.doorFrequency is '+f+', not a number from 0.0 to 1.0 (js/carve.js)' );
			let mix = palette.doorMix;
			if( !mix ) throw new Error( where+' has no doorMix: each theme says its doors\' mix, { '+DoorKinds.map( k => k+': n' ).join(', ')+' } adding up to 100 (js/carve.js)' );
			let sum = 0;
			for( let k in mix ) {
				if( !DoorKinds.includes(k) ) throw new Error( where+'.doorMix names '+k+', not one of '+DoorKinds.join(', ') );
				if( !( typeof mix[k] == 'number' && mix[k] >= 0 ) ) throw new Error( where+'.doorMix.'+k+' is '+mix[k]+', not a weight' );
				sum += mix[k];
			}
			if( sum != 100 ) throw new Error( where+'.doorMix adds up to '+sum+', not 100' );
		},
		resolve(palette,areaKind,place,dilapidated) {
			let out = Object.assign( {}, CommonThings, palette.things );
			if( typeof dilapidated != 'boolean' ) throw new Error( 'Palettes.resolve: dilapidated is '+dilapidated+', not true or false (CarvePalettes.'+areaKind+', '+JSON.stringify(place)+')' );
			if( place.settled !== undefined && typeof place.settled != 'boolean' ) throw new Error( 'Palettes.resolve: settled is '+place.settled+', not true or false (CarvePalettes.'+areaKind+', '+JSON.stringify(place)+')' );
			let one = (want,have) => want === undefined || [].concat(want).includes(have);
			for( let r of palette.blocks.concat( SettledLights ) ) {
				if( !one( r.place, place.place ) || !one( r.purpose, place.purpose ) ) continue;
				if( r.natural !== undefined && (place.place != 'room' || r.natural != place.natural) ) continue;
				if( r.settled !== undefined && r.settled != !!place.settled ) continue;	// unsaid: not settled (above)
				if( r.dilapidated !== undefined && r.dilapidated != dilapidated ) continue;
				for( let m of r.part ? [].concat(r.part) : StructureParts ) out[m] = r.block;
			}
			out.SLAB = out.STEP;	// a slab is the step's material, halved (toWorld; r14)
			for( let m of MatName ) {
				if( m != 'VOID' && m != 'OPEN' && out[m] === undefined ) throw new Error( 'CarvePalettes.'+areaKind+': no rule gives '+m+' a block in '+JSON.stringify(place)+' (js/carve.js)' );
			}
			return out;
		},
	};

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
			let areaKind = this.layout.plan_.rooms;
			if( !CarvePalettes[areaKind] ) {
				throw new Error( 'Carving: no palette for area kind '+areaKind+' in CarvePalettes (js/carve.js)' );
			}
			this.palette = Styles.palette( CarvePalettes[areaKind], this.story.plan.builders );	// as its builders build (js/purposes.js)
			this.lighting = this.layout.theme.lighting;
			if( !this.lighting ) throw new Error( 'Carving: RoomThemes.'+areaKind+' has no lighting (js/room.js)' );
			this.base = LightMoods[this.lighting.mood];
			if( !this.base ) throw new Error( 'Carving: RoomThemes.'+areaKind+'.lighting.mood is '+this.lighting.mood+', not one of '+Object.keys(LightMoods).join(', ') );
			this.checkRules( areaKind );
			// Each block's look is its place's blocks, resolved from the rules once per place: the
			// halls (look 0), and the rooms by purpose and whether they're natural (roomLookFor).
			this.looks = [ this.resolve( { place: 'hall' } ) ];
			this.lookOf = {};	// 'purpose|natural' → its look
			// The lips of doorways into worked rooms take their own look where the palette has a
			// rule for place 'doorpost' (a mine's timbers, hallDoorways); null where it has none, as
			// most themes don't: their lips are the hall's. The same for the lintel over the door
			// and places 'lintel x' and 'lintel y' (a mine's trunk lying along the doorway's row, x
			// or y; checkRules makes sure a palette has both or neither): lintelLook.x and .y.
			this.doorpostLook = this.palette.blocks.some( r => r.place == 'doorpost' ) ? this.looks.push( this.resolve( { place: 'doorpost' } ) ) - 1 : null;
			this.lintelLook = this.palette.blocks.some( r => r.place == 'lintel x' ) ? {
				x: this.looks.push( this.resolve( { place: 'lintel x' } ) ) - 1,
				y: this.looks.push( this.resolve( { place: 'lintel y' } ) ) - 1,
			} : null;
		}

		// Throws on a rule that names what isn't there (Palettes.check).
		checkRules(areaKind) { Palettes.check( this.palette, areaKind, this.story.plan ); }

		// A place's block for every part (Palettes.resolve). place: { place, purpose, natural }.
		resolve(place) { return Palettes.resolve( this.palette, this.layout.plan_.rooms, place, this.story.plan.dilapidated ); }

		// A room's look, by its purpose and whether it's natural (js/room.js, program.natural).
		roomLookFor(program) {
			if( typeof program.natural != 'boolean' ) throw new Error( 'Carving: a room\'s program has no natural (planRoom, js/room.js)' );
			let key = program.purpose+'|'+program.natural;
			if( this.lookOf[key] === undefined ) {
				if( this.looks.length == 255 ) throw new Error( 'Carving: more than 255 looks (BlockGrid.look is a byte)' );
				this.lookOf[key] = this.looks.push( this.resolve( { place: 'room', purpose: program.purpose, natural: program.natural } ) ) - 1;
			}
			return this.lookOf[key];
		}

		// The spaces' blocks: the grid, each room built whole as its own piece and composed in, then
		// each hall the same (design.md, Blueprint). What finish does after is the Finish's (design.md,
		// Words): the new composition (js/compose.js) calls this, then runs its own Finish (js/finish.js).
		buildSpaces() {
			let b = this.layout.bounds;
			// The layout's open space (its bounds in blocks), GridMargin blocks of rock round it across and
			// GridMarginZ over and under, and more over and under for the chasm's reach (js/rift.js).
			let M = GridMargin, MZ = GridMarginZ;
			this.grid = new BlockGrid( b.x0-M, b.y0-M, b.z0-MZ - Rift.margin, b.w+2*M, b.d+2*M, b.h+2*MZ + 2*Rift.margin );
			this.roomsBegin();
			this.floorVents = 0;		// vents burning in the floor at squeezes (each hall piece's, js/hall.js)
			// Each room built complete in its own grid, then composed into this one (the blu's step 1:
			// buildRoom, RoomPiece); the halls, the doorways in the rooms' sockets, and the seal of
			// what the rooms didn't seal follow, as before.
			for( let id in this.layout.rooms ) this.buildRoom( this.layout.rooms[id] );
			this.frames = new Uint8Array( this.grid.mat.length );	// 1: a doorway's lip or lintel (hallDoorways), by grid index
			this.doorways = [];		// { hall, room, cols: [[x,y]...] its row's three block columns, blocks: [[x,y,z,look]...] its lips and lintel, the look of the air they were, main }
			// main: a main door, where a hall meets a room, the only doors a trap may be keyed to (Ken, 3 Dec
			// 2026, h8: "only 'main' doors are trap-eligible, not doors that lead internally"). Every doorway
			// here is one; a door inside a room or a hall piece (a stub's, a balcony stair's) is never a doorway.
			// The halls are pieces (the blu's migration step 2; design.md, Blueprint): each built complete
			// from its route in its own grid (js/hall.js: its stairs, forms, doorways, niches, lights,
			// posts, seal and add-ons) and composed into this one (buildHallPiece). (The old grid layout's
			// were carved here, framed, niched and lit after: carveHall, frameDoors, carveHallNiches and
			// lightHall, deleted with it in u2, 3 Dec 2026.)
			if( !this.layout.blu ) throw new Error( 'Carving: the layout isn\'t the blu\'s (layout.blu: js/bluLayout.js, asLayout; js/pit.js, PitDungeon), the only kind since u2 (3 Dec 2026)' );
			this.hallPieces = {};	// hall id → its Hall (js/hall.js)
			this.archesKept = 0;	// arch members left where a room's wall stood (composeHall)
			// A hall others branch off is built first: a branch's seal closes round the junction it leaves.
			let built = new Set(), halls = Object.values( this.layout.halls );
			while( built.size < halls.length ) {
				let ready = halls.filter( h => !built.has(h.id) && ( !h.via || built.has(h.via.hall) ) );
				if( !ready.length ) throw new Error( 'Carving: halls '+halls.filter( h => !built.has(h.id) ).map( h => h.id+' (off '+h.via.hall+')' ).join(', ')+' branch off one another in a ring, or off a hall not in the layout' );
				for( let h of ready ) { this.buildHallPiece( h ); built.add( h.id ); }
			}
			this.posts = 0; this.postsLeft = 0;	// a mine's timber sets' posts, in the hall pieces
			for( let id in this.hallPieces ) { let h = this.hallPieces[id]; this.posts += h.posts.length - h.postsLeft; this.postsLeft += h.postsLeft; }
			return this;
		}

		// A room's local block (in its own frame, blocks from its corner cell's corner) in the world:
		// the layout places the frame at any block (u3; js/bluLayout.js, BluDungeon: blockAt).
		blockOf(room,lbx,lby) {
			return this.pullAt( ...room.blockAt( lbx, lby ) );
		}
		// A block column x,y as the layout's units place it, where it is once chasm Method B has
		// pulled the blocks apart (js/rift.js, Pull; this.pull); before that, or with none, x,y.
		pullAt(x,y) {
			return this.pull ? this.pull.at(x,y) : [ x, y ];
		}


		// How high the ceiling stands over a room's local block column, above its walls.
		vaultOver(plan,lbx,lby) {
			let ceiling = Ceilings[plan.program.ceiling];
			let up = 0;
			for( let [x0,y0,x1,y1,half] of plan.vaults ) {	// in blocks (js/room.js, RoomShapes)
				up = Math.max( up, ceiling.profile( toSegment(lbx,lby,x0,y0,x1,y1), half, plan.rise ) );
			}
			return up;
		}

		// A room built complete in its own grid (RoomPiece: its floor, its walls and ceiling by its own
		// seal, its features, niches, lights and dressing), then composed into the dungeon's grid.
		// What building rooms keeps (buildSpaces; a room standing alone, js/standingRoom.js, with no grid of the area's).
		roomsBegin() {
			this.columns = {};		// room id → local block key → { x, y, feet, top }: each block column of a room
			this.chasms = [];		// [x, y, bottom, top]: each block column a chasm opens, for its climbable sides
			this.roomLook = {};	// room id → its look (this.looks), by its purpose and natural
			this.lights = [0,0,0,0,0];	// how many of each strength
			this.lightsOut = 0;
			this.unlit = [];			// lights with no place, and why
			this.niches = [];		// { blocks: [[x,y,z]...], niche, room }: the niches cut (room: its room's id; none, a hall's)
			this.roomPieces = {};	// room id → its RoomPiece (roomAt)
			this.stubDoors = {};	// room id → [{ x, y, feet, top }]: each of its stubs' doorway blocks (js/room.js, placeStubs), the space one walks through
			this.roomsSealed = 0;
		}
		buildRoom(room) {
			let p = this.roomBuilt( room );
			this.composeRoom( room, p );
			return p;
		}
		// A room built complete in its own grid, not yet composed into the area's (buildRoom; js/standingRoom.js).
		roomBuilt(room) {
			let p = this.roomPiece( room );
			this.carveRoom( room, p );
			this.carveFeatures( room, p );
			this.carveRoomNiches( room, p );
			p.seal();
			this.climbWalls( room, p );
			this.bonework( room, p );
			for( let { blocks, niche } of p.niches ) this.fillNiche( p, blocks, niche );
			this.lightRoom( room, p );
			this.dressRoom( room, p );
			return p;
		}

		// A room's floor in world blocks, and a door's (js/bluLayout.js, asLayout: districts raise and
		// sink doors, and the rooms arrived at by them, a block at a time).
		roomFeet(room) {
			if( !Number.isInteger( room.feet ) ) throw new Error( 'Carving: blu room '+room.id+' has no feet (js/bluLayout.js, asLayout)' );
			return room.feet;
		}
		doorFeet(room,door) {
			if( !Number.isInteger( door.feet ) ) throw new Error( 'Carving: '+room.id+'\'s door to '+door.hall+' has no feet (js/bluLayout.js, asLayout)' );
			return door.feet;
		}

		// A room's own grid (RoomPiece): its outline's blocks (js/room.js, Outline) with RoomMargin round
		// them, from under its deepest chasm or pool to over its highest vault, placed by the layout's
		// transform, with a socket reserved at each of its doors for the hall's end.
		roomPiece(room) {
			let plan = room.plan, wall = plan.program.wall, Fw = this.roomFeet(room), M = RoomMargin;
			let o = plan.outline, top = -Infinity;
			if( !o ) throw new Error( 'Carving '+room.id+': its plan has no outline (js/room.js, planRoom)' );
			for( let [x0,y0,x1,y1] of o.rects ) for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) top = Math.max( top, Fw + wall - 1 + this.vaultOver( plan, x, y ) );
			// How deep it reaches under its floor: a pool's middle two, a chasm as deep as the layout
			// leaves rock no one else has under it (chasmDepth); and a block of rock under that.
			let deep = 2;
			for( let t of room.inside.taken ) if( t.feature == 'chasm' ) deep = Math.max( deep, this.chasmDepth( room, t ) );
			// A sunken district's floor (js/roomDistricts.js), and a door on it, a block of floor under that.
			if( plan.districts ) for( let s of plan.districts.districts ) deep = Math.max( deep, 1 - s.height );
			let below = deep + 1;
			// Its stubs (js/room.js, placeStubs) stand past its outline: the grid takes them too, with
			// RoomMargin round them as round the room.
			let lo = [0,0], hi = [o.w-1,o.d-1];
			for( let st of plan.stubs ) for( let [x,y] of st.blocks ) { lo = [ Math.min(lo[0],x), Math.min(lo[1],y) ]; hi = [ Math.max(hi[0],x), Math.max(hi[1],y) ]; }
			let p = new RoomPiece( room, hi[0]-lo[0]+1 + 2*M, hi[1]-lo[1]+1 + 2*M, top - (Fw-below) + 2, below, this.roomLookFor( plan.program ) );
			p.ox = M - lo[0]; p.oy = M - lo[1];
			// Its transform: the layout's turn (the Piece's quarter turns go the other way round) and
			// where its frame's corner block lands; checked against blockOf at the frame's far corners.
			let [x0,y0] = this.blockOf( room, 0, 0 );
			p.placeBy( (4 - room.rot) % 4, [p.ox,p.oy,0], [x0,y0,Fw-below] );
			for( let [lbx,lby] of [ [o.w-1,0], [0,o.d-1], [o.w-1,o.d-1] ] ) {
				let [x,y] = this.blockOf( room, lbx, lby ), [px,py] = p.world( ...p.block( lbx, lby ), 0 );
				if( x != px || y != py ) throw new Error( 'Carving '+room.id+': its grid puts local block ('+ck(lbx,lby)+') at ('+ck(px,py)+'), the layout at ('+ck(x,y)+'), turned '+room.rot );
			}
			// A socket at each door: the doorway's row of three block columns, its middle the door's block
			// just past the floor (bx, by: js/room.js, planRoom), its door and lintel high (SocketHigh), where
			// the hall's end piece meets it (Carving.hallDoorways frames it).
			for( let door of room.doors ) {
				if( typeof door.main != 'boolean' ) throw new Error( 'Carving '+room.id+': its door to '+door.hall+' doesn\'t say whether it\'s on the main way (main: js/bluLayout.js, addHall, addOpening)' );
				let dir = (door.dir - room.rot + 4) % 4, C = Compass[dir], P = Compass[(dir+1)%4];
				if( !Number.isInteger( door.bx ) ) throw new Error( 'Carving '+room.id+': its door to '+door.hall+' has no block (bx, by: js/room.js planRoom, js/bluLayout.js addHall)' );
				let mx = door.bx, my = door.by, z = this.doorFeet(room,door) - p.at.z;
				let socket = { hall: door.hall, dir: dir, cols: [], z: z, height: z - p.F0, kind: z == p.F0 ? 'floor' : 'district', main: door.main };
				for( let k=-1 ; k<=1 ; ++k ) {
					let [lx,ly] = p.block( mx + k*P.x, my + k*P.y );
					socket.cols.push( [lx,ly] );
					for( let dz=0 ; dz<SocketHigh ; ++dz ) p.reserved[ p.index( lx, ly, z+dz ) ] = k == 0 && dz < 2 ? ReservedAir : ReservedWall;	// the door, a block wide and two high, and its lips and lintel (hallDoorways)
				}
				p.sockets.push( socket );
			}
			return p;
		}

		carveRoom(room,p) {
			let plan = room.plan, inside = room.inside;
			let F0 = p.F0, wall = plan.program.wall;
			// The overview cuts a room through the middle of its walls (world z).
			let cut = this.roomFeet(room) + Math.max( 2, Math.ceil(wall/2) );
			let columns = p.columns;
			this.roomLook[room.id] = p.look;
			// Districts (js/roomDistricts.js; the blu's migration step 3): each block column's floor is
			// its district's (topAt: a pit's rings, a stair's steps), raised on floor or sunk under the
			// room's; a stair's top block is a step. A sunken column's floor below is the seal's.
			// Whatever stands on the floor after this reads its column's feet, so it follows.
			// Its floor in blocks (room.inside.floor, js/room.js: as its features left it, with its districts).
			let floor = inside.floor;
			if( !floor ) throw new Error( 'Carving '+room.id+': its interior has no floor in blocks (js/room.js, Interiors.furnish)' );
			for( let [x0,y0,x1,y1] of plan.outline.rects ) for( let lby=y0 ; lby<y1 ; ++lby ) for( let lbx=x0 ; lbx<x1 ; ++lbx ) {
				let [x,y] = p.block(lbx,lby);
				let top = F0 + wall - 1 + this.vaultOver(plan,lbx,lby);
				let stair = floor.stair(lbx,lby), feet = F0 + floor.feet(lbx,lby);
				for( let z=F0 ; z<feet ; ++z ) p.set( x, y, z, stair && z==feet-1 ? Mat.STEP : Mat.FLOOR );
				let cap = floor.cap(lbx,lby);	// a placed district's floor's top block (a stall's planks), as a dais's (below)
				if( cap ) p.set( x, y, feet-1, Mat[cap] );
				if( stair && feet <= F0 ) p.set( x, y, feet-1, Mat.STEP );	// a step at the floor or under it, beside a sunken district: a step all the same (halfSteps)
				for( let z=feet ; z<=top ; ++z ) p.open( x, y, z, cut );
				columns[ck(lbx,lby)] = { x: x, y: y, feet: feet, top: top, floor: F0 + floor.base(lbx,lby), stair: stair };
			}
			// Its stubs (js/room.js, placeStubs): each floor at the room's floor before its doorway, open
			// to its ceiling; its join a plain door (a tap opens it: js/play.js, Play.swingOpen) or an
			// open doorway two high, in the wall's row. The seal walls it round.
			for( let st of plan.stubs ) {
				if( st.form == 'ledge' ) { this.carveLedge( room, p, st, cut ); continue; }
				// Its ceiling st.ceil up, but never over the room's own there (a district may raise the
				// floor before its doorway: js/roomDistricts.js).
				let before = columns[ck(st.ix,st.iy)], feet = F0 + floor.feet( st.ix, st.iy ), top = Math.min( feet + st.ceil - 1, before.top );
				if( top < feet + 2 ) throw new Error( 'Carving '+room.id+': its '+st.kind+' stub at ('+ck(st.ix,st.iy)+') is '+(top-feet+1)+' high under the room\'s ceiling, under 3 (js/room.js, placeStubs)' );
				for( let [lbx,lby] of st.blocks ) {
					let [x,y] = p.block(lbx,lby);
					for( let z=F0 ; z<feet ; ++z ) p.set( x, y, z, Mat.FLOOR );
					for( let z=feet ; z<=top ; ++z ) p.open( x, y, z, cut );
					columns[ck(lbx,lby)] = { x: x, y: y, feet: feet, top: top, floor: feet, stair: false, stub: st };
				}
				this.carveStubFront( room, p, st, feet, top, cut );
			}
		}

		// A floor stub's front, the room's wall's row before it (js/room.js, placeStubs): wholly open
		// (join 'open': floor and air as high as the stub's); a regular doorway (framed: a block wide,
		// two high, its lips the palette's doorposts and its lintel its lintel in a worked room, a
		// plain door in it if hung); or a bare doorway (bare: 1 to 3 wide, two high). The rest of its
		// front is the seal's wall.
		carveStubFront(room,p,st,feet,top,cut) {
			let columns = p.columns, F0 = p.F0, C = Compass[st.d], P = Compass[(st.d+1)%4];
			let open = new Set( st.door.map( b => ck(...b) ) );
			let worked = !room.plan.program.natural;
			// The way into the room as the world sees it (the room's grid is turned into the dungeon's),
			// for a lintel's look, which runs across it.
			let [ax,ay] = p.world( 0, 0, 0 ), [bx,by] = p.world( -C.x, -C.y, 0 ), acrossX = by != ay;
			let setLook = (x,y,z,lintel) => {
				if( !worked ) return;
				let i = p.index(x,y,z);
				if( !lintel && this.doorpostLook !== null ) p.looks[i] = this.doorpostLook;
				else if( lintel && this.lintelLook !== null ) p.looks[i] = acrossX ? this.lintelLook.x : this.lintelLook.y;
			};
			for( let [lbx,lby] of st.front ) {
				let [x,y] = p.block(lbx,lby), k = ck(lbx,lby);
				for( let z=F0 ; z<feet ; ++z ) p.set( x, y, z, Mat.FLOOR );
				if( st.join == 'open' ) {
					for( let z=feet ; z<=top ; ++z ) p.open( x, y, z, cut );
					columns[k] = { x: x, y: y, feet: feet, top: top, floor: feet, stair: false, stub: st };
					p.stubDoors.push( { x: x, y: y, feet: feet, top: top } );
				}
				else if( open.has(k) ) {
					if( st.hung ) { p.set( x, y, feet, Mat.PLAIN_DOOR_LATCH ); p.set( x, y, feet+1, Mat.PLAIN_DOOR ); }
					else for( let z=feet ; z<feet+2 ; ++z ) p.open( x, y, z, cut );
					if( st.join == 'framed' ) { p.set( x, y, feet+2, Mat.WALL ); setLook( x, y, feet+2, true ); }
					p.stubDoors.push( { x: x, y: y, feet: feet, top: feet+1 } );
				}
				else if( st.join == 'framed' && st.door.some( ([dx,dy]) => Math.abs( (lbx-dx)*P.x + (lby-dy)*P.y ) == 1 ) ) {
					for( let z=feet ; z<feet+2 ; ++z ) { p.set( x, y, z, Mat.WALL ); setLook( x, y, z, false ); }	// its lips
				}
			}
		}

		// A ledge up a room's wall (js/room.js, placeStubs: a loggia or a balcony), in its own grid:
		// its floor st.high over the room's before its ladder, 3 open over it, the wall's row its open
		// front; a balcony's edge a block out over the room's floor (BALCONY), under it the room open
		// as before; its ladder in a slot in the wall at one end, rungs on the slot's back from the
		// room's floor to the ledge's (one climbs them and steps off onto the ledge beside the top).
		carveLedge(room,p,st,cut) {
			let columns = p.columns, F0 = p.F0, C = Compass[st.d];
			let before = columns[ck(st.ix,st.iy)];
			if( !before ) throw new Error( 'Carving '+room.id+': its '+st.kind+'\'s ladder has no floor before it at ('+ck(st.ix,st.iy)+') (js/room.js, placeStubs)' );
			let feet = before.feet, bf = feet + st.high;
			for( let [lbx,lby] of st.blocks.concat( st.edge ) ) {
				let c = columns[ck(lbx,lby)];
				if( c && c.top < bf+2 ) throw new Error( 'Carving '+room.id+': its '+st.kind+' '+st.high+' up has the room\'s ceiling at '+(c.top-feet)+' over it at ('+ck(lbx,lby)+'), under '+(st.high+2)+' (js/room.js, placeStubs: most)' );
			}
			for( let [lbx,lby] of st.blocks ) {
				let [x,y] = p.block(lbx,lby);
				p.set( x, y, bf-1, Mat.FLOOR );
				for( let z=bf ; z<=bf+2 ; ++z ) p.open( x, y, z, cut );
				columns[ck(lbx,lby)] = { x: x, y: y, feet: bf, top: bf+2, floor: bf, stair: false, stub: st };
			}
			for( let [lbx,lby] of st.edge ) {
				let c = columns[ck(lbx,lby)];
				if( !c ) throw new Error( 'Carving '+room.id+': its balcony\'s edge at ('+ck(lbx,lby)+') is over no floor of the room' );
				if( bf-1 - c.feet < 3 ) throw new Error( 'Carving '+room.id+': its balcony\'s edge at ('+ck(lbx,lby)+') leaves '+(bf-1-c.feet)+' open under it, under 3' );
				p.set( c.x, c.y, bf-1, Mat.BALCONY );
			}
			let [sx,sy] = p.block( ...st.door[0] );
			for( let z=F0 ; z<feet ; ++z ) p.set( sx, sy, z, Mat.FLOOR );
			for( let z=feet ; z<=bf+1 ; ++z ) p.open( sx, sy, z, cut );
			// The rung's side as the world sees it: the room's grid is turned into the dungeon's.
			let [ax,ay] = p.world( sx, sy, 0 ), [bx,by] = p.world( sx+C.x, sy+C.y, 0 ), side = Object.keys( RungSides ).find( k => RungSides[k].x == bx-ax && RungSides[k].y == by-ay );
			if( !side ) throw new Error( 'Carving '+room.id+': its '+st.kind+'\'s ladder faces ('+(bx-ax)+','+(by-ay)+'), no side of RungSides' );
			for( let z=feet ; z<bf ; ++z ) p.set( sx, sy, z, Mat['LADDER_'+side] );
			p.stubDoors.push( { x: sx, y: sy, feet: feet, top: bf+1, ledge: true } );	// ledge: its ladder (js/river.js keeps it)
		}

		// A room's grid into the dungeon's, by its transform: every block it built (not VOID), its
		// look, and for the space it opened, the overview's cut and the room's floor. Two rooms may
		// both have seal rock in a block (SealRock); anything else meeting is a bug. Then what the
		// carving keeps of the room, in world blocks: its columns, niches and chasms.
		composeRoom(room,p) {
			let g = this.grid, a = p.at;
			for( let lx=0 ; lx<p.w ; ++lx ) for( let ly=0 ; ly<p.d ; ++ly ) {
				let [x,y] = p.world( lx, ly, 0 );
				for( let lz=0 ; lz<p.h ; ++lz ) {
					let i = (lx*p.d + ly)*p.h + lz, m = p.mat[i];
					if( m == Mat.VOID ) continue;
					let z = a.z + lz;
					if( !g.has(x,y,z) ) throw new Error( 'Carving: '+room.id+'\'s '+MatName[m]+' at ('+bk(x,y,z)+') is outside the grid' );
					let j = g.index(x,y,z), have = g.mat[j];
					if( have != Mat.VOID ) {
						if( SealRock[m] === 1 && SealRock[have] === 1 ) continue;	// a wall shared with a room beside it
						throw new Error( 'Carving: '+room.id+'\'s '+MatName[m]+' at ('+bk(x,y,z)+') meets '+MatName[have]+' '+this.whose(x,y,z) );
					}
					g.mat[j] = m;
					g.look[j] = p.looks[i];
					if( p.opened[i] ) { g.cut[j] = p.cut[i]; g.floor[j] = room.feet; }
				}
			}
			// Each socket's middle column on its door's middle block, at its feet: else the room and the
			// layout disagree (the hall's end unit reaches the same row: js/bluLayout.js, BluDungeon.check).
			for( let s of p.sockets ) {
				let door = room.doors.find( d => d.hall == s.hall ), feet = this.doorFeet( room, door );
				let [x,y,z] = p.world( ...s.cols[1], s.z );
				if( x != door.mx || y != door.my || z != feet ) throw new Error( 'Carving '+room.id+': its socket for '+s.hall+' at ('+bk(x,y,z)+') isn\'t at that door\'s middle block ('+bk(door.mx,door.my,feet)+') (js/bluLayout.js, BluDungeon: doors)' );
			}
			let world = (lx,ly,lz) => p.world( lx, ly, lz );
			let columns = this.columns[room.id] = {};
			for( let k in p.columns ) {
				let c = p.columns[k], [x,y] = world( c.x, c.y, 0 );
				columns[k] = { x: x, y: y, feet: c.feet+a.z, top: c.top+a.z, floor: c.floor+a.z, stair: c.stair, stub: c.stub };	// stub: the room's stub it's in (placeStubs), else undefined
			}
			this.stubDoors[room.id] = p.stubDoors.map( d => { let [x,y] = world( d.x, d.y, 0 ); return { x: x, y: y, feet: d.feet+a.z, top: d.top+a.z, ledge: d.ledge === true }; } );
			for( let { blocks, niche } of p.niches ) this.niches.push( { blocks: blocks.map( b => world( ...b ) ), niche: niche, room: room.id } );
			for( let [lx,ly,bottom,top] of p.chasms ) { let [x,y] = world( lx, ly, 0 ); this.chasms.push( [ x, y, bottom+a.z, top+a.z ] ); }
			this.roomPieces[room.id] = p;
			this.roomsSealed += p.sealed;
		}

		// The room that built the block at x,y,z (the blu's indirection, as Massive.resolve): { room,
		// piece, at: its local block }, or null where no room built anything (a hall's, the rock).
		// The room as built: what came after it (the doorways, the chasm, the river) may since have
		// changed the block. Asked through the chasm's pull, which moves blocks after the rooms are built.
		roomAt(x,y,z) {
			if( this.pull ) {
				let was = this.pull.back(x,y);
				if( !was ) return null;	// in the gap the pull opened
				[x,y] = was;
			}
			for( let id in this.roomPieces ) {
				let p = this.roomPieces[id], l = p.local(x,y,z);
				if( l && p.get( ...l ) != Mat.VOID ) return { room: p.room, piece: p, at: l };
			}
			return null;
		}

		// A dungeon's hall as a piece (js/hall.js): built from its route in its own grid, then composed
		// into the dungeon's (composeHall). The route is the layout's: its line of blocks with their
		// floors, each end's facing into its room, its arrival there (the room's door, in blocks) and
		// whether the room is natural (h6); its role, the difficulty of the room it leads to (its niches'
		// sleepers), and the spaces of rooms and other halls near it, which nothing of it widens into.
		// The hall's line then becomes the piece's, each block with its rise and turn, which the
		// waypoints, the entities' patrols, the river and the locked doors read. Its dressing is the
		// piece's (hall.dress).
		buildHallPiece(hall) {
			if( typeof Hall === 'undefined' ) throw new Error( 'Carving: a dungeon\'s halls are pieces, and js/hall.js isn\'t loaded (load it after js/carve.js and js/dress.js)' );
			if( typeof hall.worked != 'boolean' ) throw new Error( 'Carving: hall '+hall.id+' has no worked (js/dress.js, Dressing.hallWorked)' );
			let ends = this.layout.ends[hall.id];
			let end = (roomId) => {
				let room = this.layout.rooms[roomId];
				let door = room.doors.find( d => d.hall == hall.id );
				if( !door ) throw new Error( 'Carving: '+hall.id+' has no door into '+roomId+' (js/bluLayout.js, BluDungeon.addHall)' );
				if( typeof room.plan.program.natural != 'boolean' ) throw new Error( 'Carving: room '+roomId+'\'s program has no natural (js/room.js)' );
				return { into: (door.dir+2)%4, feet: this.doorFeet( room, door ), room: roomId, natural: room.plan.program.natural };
			};
			let role = hall.beat.role, to = this.layout.rooms[ends.to].beat;
			if( role == 'main' && !to.difficulty ) throw new Error( 'Carving: main hall '+hall.id+' leads to '+to.id+', which has no difficulty for its niches\' sleepers (js/story.js)' );
			// A branch's first end opens into its hall's side (js/bluLayout.js: hall.via).
			let junction = () => {
				let parent = this.layout.halls[ hall.via.hall ], p = parent.line[ hall.via.i ];
				if( !parent || !Number.isInteger( p.feet ) ) throw new Error( 'Carving: '+hall.id+' branches off '+hall.via.hall+' at block '+hall.via.i+', which has no floor there' );
				return { into: (hall.via.side+2)%4, feet: p.feet, room: parent.id, natural: false, junction: true };
			};
			let es = [ hall.via ? junction() : end( ends.from ), end( ends.to ) ];
			let branches = Object.values( this.layout.halls ).filter( b => b.via && b.via.hall == hall.id ).map( b => ({ i: b.via.i, side: b.via.side }) );
			let route = { id: hall.id, line: hall.line.map( p => ({ x: p.x, y: p.y, feet: p.feet }) ), ends: es, width: hall.width, role: role, branches,
				// A branch's hall, and a hall's branches, are others: neither widens into the other. Where the
				// layout's halls run along rooms' sides (layout.hallsAlongRooms: a pit's galleries), a room is its
				// rectangles and the wall a block thick round them (its piece's): a bay widened or an alcove cut
				// beside it met the room's wall (mines pits, 9 Dec 2026, p2).
				others: (box) => !!this.layout.near( box, s => s.owner == hall.id ) || ( this.layout.hallsAlongRooms && !!this.layout.near( [ box[0]-1, box[1]-1, box[2]-1, box[3]+1, box[4]+1, box[5]+1 ], s => s.owner == hall.id || !this.layout.rooms[s.owner] ) ) };
			if( role == 'main' ) route.toward = to.difficulty;	// a spur's sleepers are the theme's spurEnd's
			let h = new Hall( route, { areaKind: this.layout.plan_.rooms, seed: this.story.seed, worked: hall.worked, ruined: this.story.plan.dilapidated } ).build();
			this.hallPieces[hall.id] = h;
			this.composeHall( hall, h );
			this.hallDoorways( hall, h );
			// What the carving keeps of it, as it keeps a carved hall's: its niches (filled), lights and squeezes' vents.
			let a = h.piece.at, W = ([lx,ly,lz]) => [ lx+a.x, ly+a.y, lz+a.z ];
			for( let { blocks, niche } of h.niches ) this.niches.push( { blocks: blocks.map( W ), niche: niche, filled: true } );
			h.lit.lights.forEach( (k,i) => { this.lights[i] += k; } );
			this.lightsOut += h.lit.lightsOut;
			this.floorVents += h.dress.crawls.length;
			for( let why of h.unlit ) this.unlit.push( why );
			hall.dress = h.dress;
			hall.line = h.line;
		}

		// A hall piece into the dungeon's grid (as composeRoom a room's): every block it built, in the
		// halls' look (0), and for its open space the overview's cut (two over the floor it stands
		// on) and floor. Its seal's rock meeting what's there (a room's wall, or a room's air past a
		// rough doorway's open corner) keeps what's there; anything else of it meeting something is a bug.
		// A mine's timber post (js/hall.js, posts) is set into rock the hall's own grid has, but a room
		// beside the hall may have built there (its wall, past the hall's end): such a post is left
		// out whole, as a post the hall's own grid had no rock for is (postsLeft), its blocks sealing
		// as rock does (the room's stand; WALL where nothing was).
		composeHall(hall,h) {
			let g = this.grid, p = h.piece, a = p.at, kept = 0, sealed = new Set();
			for( let [lx,ly,bottom,top] of h.posts ) {
				let met = false;
				for( let lz=bottom ; lz<=top && !met ; ++lz ) met = p.get( lx, ly, lz ) == Mat.ARCH && g.has( a.x+lx, a.y+ly, a.z+lz ) && g.get( a.x+lx, a.y+ly, a.z+lz ) != Mat.VOID;
				if( !met ) continue;
				for( let lz=bottom ; lz<=top ; ++lz ) sealed.add( (lx*p.d + ly)*p.h + lz );
				h.postsLeft++;
			}
			for( let lx=0 ; lx<p.w ; ++lx ) for( let ly=0 ; ly<p.d ; ++ly ) {
				let x = a.x+lx, y = a.y+ly, bottom = null;
				for( let lz=0 ; lz<p.h ; ++lz ) {
					let k = (lx*p.d + ly)*p.h + lz, m = sealed.has(k) ? Mat.WALL : p.mat[k], z = a.z+lz;
					bottom = OpenOf[m] === 1 ? ( bottom === null ? z : bottom ) : null;	// the floor of the open run it's in
					if( m == Mat.VOID ) continue;
					if( !g.has(x,y,z) ) throw new Error( 'Carving: '+hall.id+'\'s '+MatName[m]+' at ('+bk(x,y,z)+') is outside the grid' );
					let j = g.index(x,y,z), have = g.mat[j];
					if( have != Mat.VOID ) {
						if( SealRock[m] === 1 ) { kept++; continue; }	// its seal against a room's own blocks: theirs stand
						// An arch's or timber set's member, set in the hall's wall line, where a room beside it built its
						// own wall (a dwarven mine's rooms, cut taller: Styles, js/purposes.js): the room's wall stands.
						if( m == Mat.ARCH && have == Mat.WALL ) { kept++; this.archesKept++; continue; }
						throw new Error( 'Carving: '+hall.id+'\'s '+MatName[m]+' at ('+bk(x,y,z)+') meets '+MatName[have]+' '+this.whose(x,y,z) );
					}
					g.mat[j] = m;
					g.look[j] = 0;
					if( bottom !== null ) { g.cut[j] = bottom+2; g.floor[j] = bottom; }
				}
			}
			h.kept = kept;
		}

		// A hall piece's doorways (its spots) as hallDoorways records them: their lips and lintel marked
		// in this.frames, given their look as hallDoorways gives it (the room's rock into a natural room; a
		// palette's doorpost and lintel into a worked one from a worked hall; a cave hall's rough hole
		// keeps the hall's).
		hallDoorways(hall,h) {
			let g = this.grid, a = h.piece.at;
			for( let s of h.spots ) {
				if( s.junction ) continue;	// a branch's opening into its hall's side: no doorway, no door
				let C = Compass[s.into], cols = s.cols.map( ([lx,ly]) => [ lx+a.x, ly+a.y ] );
				let doorway = { hall: hall.id, room: s.room, cols: cols, blocks: [], into: [ C.x, C.y ], feet: s.feet, main: s.main, rough: s.rough };
				for( let [lx,ly,lz] of s.frame ) {
					let x = lx+a.x, y = ly+a.y, z = lz+a.z, i = g.index(x,y,z);
					if( g.mat[i] != Mat.WALL ) throw new Error( 'Carving: '+hall.id+'\'s doorway into '+s.room+' at ('+bk(x,y,z)+') is '+MatName[g.mat[i]]+' in the grid, not its piece\'s lip or lintel' );
					doorway.blocks.push( [ x, y, z, 0 ] );	// the hall's air it was, in the halls' look
					this.frames[i] = 1;
					let lintel = x == cols[1][0] && y == cols[1][1];
					if( s.natural ) g.look[i] = this.roomLook[s.room];
					else if( s.rough ) continue;	// a cave hall's hole: its rock keeps the hall's look
					else if( !lintel && this.doorpostLook !== null ) g.look[i] = this.doorpostLook;
					else if( lintel && this.lintelLook !== null ) g.look[i] = C.y != 0 ? this.lintelLook.x : this.lintelLook.y;
				}
				this.doorways.push( doorway );
			}
		}


		// The cell (local) a feature's site names, as block columns: the whole cell, or the middle
		// of its edge on a wall, or the rows nearest a wall. In the room's own grid (p): F0 its floor's
		// local z, Fw the same in the world, for the overview's cuts.
		// The fluid room's pools hold (PoolFluids by the theme), its Mat; chosen once a room.
		poolFluid(room) {
			this.poolFluids = this.poolFluids || {};
			if( this.poolFluids[room.id] === undefined ) {
				let theme = this.layout.plan_.rooms, w = PoolFluids[theme];
				if( !w ) throw new Error( 'Carving.poolFluid: no PoolFluids for the '+theme+' theme (js/carve.js)' );
				let rand = this.story.rng( 'pool', room.id ), total = 0, pick = null;
				for( let k in w ) total += w[k];
				let r = rand.floatRange( 0, total );
				for( let k in w ) { r -= w[k]; if( pick === null && r < 0 ) pick = k; }
				if( pick === null ) pick = Object.keys(w).pop();	// r at total exactly: the last
				if( Mat[pick] === undefined ) throw new Error( 'Carving.poolFluid: PoolFluids.'+theme+' names '+pick+', no Mat' );
				this.poolFluids[room.id] = Mat[pick];
			}
			return this.poolFluids[room.id];
		}
		carveFeatures(room,p) {
			let F0 = p.F0, Fw = this.roomFeet(room);
			let columns = p.columns;
			let col = (lbx,lby) => {
				let c = columns[ck(lbx,lby)];
				if( !c ) throw new Error( 'Carving '+room.id+': no block column at local ('+ck(lbx,lby)+')' );
				return c;
			};
			// The dais first: it raises its columns' floor (feet), and whatever stands at a wall over
			// it, a pilaster, a column, a niche, a light, a prop, stands on it, a block up (Ken, 1 Dec
			// 2026: "if dias starts covering wall sites then those sites need to rise in altitude
			// when the dais is built"). Each site's blocks and faces are in the room's frame
			// (js/room.js; design.md, Rooms in blocks).
			let taken = room.inside.taken.filter( t => t.feature == 'dais' ).concat( room.inside.taken.filter( t => t.feature != 'dais' ) );
			for( let t of taken ) {
				for( let s of t.sites ) {
					if( t.feature == 'columns' ) {
						// Floor to ceiling, on a plinth, under a capital.
						for( let [bx,by] of s.blocks ) {
							let c = col( bx, by );
							for( let z=c.feet ; z<=c.top ; ++z ) p.set( c.x, c.y, z, z==c.feet || z==c.top ? Mat.CAPITAL : Mat.COLUMN );
						}
					}
					else if( t.feature == 'pilasters' ) {
						// Against the wall, up to where the ceiling springs from it, under a capital.
						for( let [bx,by] of s.blocks ) {
							let c = col( bx, by );
							for( let z=c.feet+s.z ; z<=c.top ; ++z ) p.set( c.x, c.y, z, z==c.top ? Mat.CAPITAL : Mat.COLUMN );
						}
					}
					else if( t.feature == 'dais' ) {
						// Part of the floor, a block up (js/room.js, plan.dais): its top block of dais.
						for( let [bx,by] of s.blocks ) {
							let c = col( bx, by );
							p.set( c.x, c.y, c.feet-1, Mat.DAIS );
						}
					}
					else if( t.feature == 'chasm' ) {
						// Down through the floor: two blocks, or more where the rock below is no
						// one's (a unit or two more). Its sides are climbable (climbWalls), so one
						// who falls climbs out.
						let deep = this.chasmDepth( room, t );
						for( let [bx,by] of s.blocks ) {
							let c = col( bx, by );
							for( let z=F0-deep ; z<F0 ; ++z ) p.open( c.x, c.y, z, Fw+2 );
							p.chasms.push( [ c.x, c.y, F0-deep, F0-1 ] );
						}
					}
					else if( t.feature == 'pool' ) {
						// Water, or oil (poolFluid), a block deep under the floor; two in its middle (below).
						for( let [bx,by] of s.blocks ) {
							let c = col( bx, by );
							p.open( c.x, c.y, F0-1, Fw+2, this.poolFluid( room ) );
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
				if( t.feature == 'pool' ) {
					// Its middle a block deeper: where all eight blocks round are its fluid too.
					let deeper = [], fluid = this.poolFluid( room );
					for( let s of t.sites ) for( let [bx,by] of s.blocks ) {
						let c = col( bx, by );
						let all = true;
						for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) if( p.get(c.x+dx,c.y+dy,F0-1) != fluid ) all = false;
						if( all ) deeper.push(c);
					}
					for( let c of deeper ) p.open( c.x, c.y, F0-2, Fw+2, fluid );
				}
			}
		}

		// How deep a room's chasm goes, in blocks: two, through the rock under the floor, and 3 more
		// for each 3 below where the chasm's bounds, and 4 round them, are no one's space (a room's or
		// a hall's: js/bluLayout.js, BluDungeon.near), up to two more, and inside the grid.
		chasmDepth(room,t) {
			let layout = this.layout;
			let world = [].concat( ...t.sites.map( s => s.blocks ) ).map( ([bx,by]) => room.blockAt( bx, by ) );
			if( !world.length ) throw new Error( 'Carving '+room.id+': its chasm takes no blocks (js/room.js)' );
			let xs = world.map( b => b[0] ), ys = world.map( b => b[1] );
			let x0 = Math.min(...xs) - 4, y0 = Math.min(...ys) - 4, x1 = Math.max(...xs) + 5, y1 = Math.max(...ys) + 5;
			let deep = 2, floor = room.feet, step = 3;	// it deepens 3 blocks at a time
			for( let k=2 ; k<=3 ; ++k ) {
				let z = floor - k*step;	// the bottom of the 3 blocks it would reach down to
				if( z - step < layout.bounds.z0 ) break;	// the grid's margin holds rock below the lowest space
				let clear = !layout.near( [ x0, y0, z-step, x1, y1, z+step ], (s) => s.kind != 'room' && s.kind != 'hall' );
				if( !clear ) break;
				deep += step;
			}
			return deep;
		}

		// Every void block touching open space (all 26 ways) becomes floor under it, ceiling over
		// it, or wall beside it.
		// One pass over the grid's arrays by index, its 26 neighbours by offset (no calls per block).
		// The rooms seal themselves in their own grids (RoomPiece.seal); this seals the rest: the halls,
		// and the Massive's pieces (js/massive.js). this.sealed: the blocks it sealed.
		seal() {
			let g = this.grid;
			this.sealed = sealArrays( g.mat, g.look, g.sx, g.sy, g.sz, null, (x,y,z) => new Error( 'Carving: open space at ('+bk(x+g.x0,y+g.y0,z+g.z0)+') reaches the edge of the grid' ) );
		}

		// A room's chasm's sides, and the floor at its rim, of rock one can climb (Ken, 30 Nov 2026: "the chasm
		// or lava or whatever has the special rough 'climbable wall' block type"): every sealed
		// block beside a block the chasm opens. About one side block in six, below the rim, has
		// glowing moss on it, lighting a few blocks round (Ken: "glowing moss every few blocks that
		// radiates a whitish green about 4 blocks"), so the chasm isn't black. In the room's own grid,
		// once it's sealed; which blocks have moss by their place in it and the room's seed.
		climbWalls(room,p) {
			let seed = room.beat.seed;
			if( !Number.isInteger( seed ) ) throw new Error( 'Carving '+room.id+': its beat has no seed (js/story.js)' );
			for( let [x,y,bottom,top] of p.chasms ) {
				for( let z=bottom ; z<=top ; ++z ) for( let c of Compass ) {
					let wx = x+c.x, wy = y+c.y;
					let m = p.get( wx, wy, z );
					if( m != Mat.WALL && m != Mat.FLOOR ) continue;
					p.set( wx, wy, z, z < top && hash100( wx, wy, z+1000+(seed % 7919) ) < 16 ? Mat.CLIMB_GLOW : Mat.CLIMB );
				}
			}
		}

		// An ossuary's walls, as in the catacombs of Paris (js/room.js, the bonework features): long
		// bones stacked ends out, four blocks up from the floor, with a band of skulls through them
		// a block up and another along their top; in each wall's middle that bonework took, a
		// pattern of skulls set in the bones, the same pattern on facing walls; and skulls up each
		// corner boneCorners took.
		bonework(room,p) {
			let taken = (f) => room.inside.taken.find( t => t.feature == f );
			let walls = taken('bonework'), corners = taken('boneCorners');
			if( !walls && !corners ) return;
			if( !walls ) throw new Error( 'Carving '+room.id+': skulls in its corners but no bones on its walls; give it bonework too (js/room.js)' );
			let g = p, look = p.look, columns = p.columns;	// in the room's own grid, sealed
			let Rows = [ Mat.BONEWALL, Mat.SKULLBAND, Mat.BONEWALL, Mat.SKULLBAND ];
			// The band along every wall of the room, beside each of its block columns. Only its own
			// wall: where a door (its socket, left void), a niche or a hall's wall is instead, the bones stop, and they stand
			// no higher than the wall beside the column (a low wall's top row is a vault's ceiling).
			// A stair's column has no wall of its own height: its rows are the floor's at its foot.
			for( let k in columns ) {
				let c = columns[k];
				for( let C of Compass ) for( let r=0 ; r<Rows.length ; ++r ) {
					let z = c.floor + r;
					if( z > c.top ) break;
					let i = g.index( c.x+C.x, c.y+C.y, z );
					if( g.get( c.x+C.x, c.y+C.y, z ) == Mat.WALL && g.looks[i] == look ) g.set( c.x+C.x, c.y+C.y, z, Rows[r] );
				}
			}
			// A wall block of the room, which a pattern must find there: the room put its site clear
			// of doors and stairs (js/room.js, free), so anything else is its bug.
			// lbx,lby: the wall's block; fx,fy: the floor's block before it, whose floor and top it keeps to.
			let skull = (lbx,lby,fx,fy,r,m) => {
				let col = columns[ck(fx,fy)];
				if( !col ) throw new Error( 'Carving '+room.id+': bonework before block ('+ck(fx,fy)+') has no block column' );
				let [x,y] = p.block( lbx, lby );
				let z = col.floor + r;
				if( z > col.top ) return;	// the wall is lower than the bones here: they stop at its top
				let have = g.get(x,y,z);
				if( have != Mat.WALL && have != Mat.BONEWALL && have != Mat.SKULLBAND && have != Mat.SKULLS ) throw new Error( 'Carving '+room.id+': bonework at ('+bk(x,y,z)+') finds '+MatName[have]+', not its wall; js/room.js placed it there' );
				// An inner corner's block ends two walls (a T's stem meeting its bar): a skull either
				// wall sets there stays.
				if( have == Mat.SKULLS ) return;
				g.set( x, y, z, m );
				g.looks[g.index(x,y,z)] = look;
			};
			for( let s of walls.sites ) {
				// The wall's blocks behind the site's faces, along it the way its wall+1 points.
				let C = Compass[s.wall], P = Compass[(s.wall+1)%4];
				let faces = s.faces.slice().sort( (a,b) => (a[0]*P.x + a[1]*P.y) - (b[0]*P.x + b[1]*P.y) );
				let span = faces.map( ([x,y]) => [ x+C.x, y+C.y, x, y ] );
				// Facing walls share a pattern: a cross across one way of the room, a heart or a ring
				// across the other, by the room's seed.
				let seed = room.beat.seed;
				let pattern = SkullPatterns[ (seed + s.wall) % 2 ? ( (seed >> 1) % 2 ? 'heart' : 'ring' ) : 'cross' ][span.length];
				if( !pattern ) throw new Error( 'Carving '+room.id+': no skull pattern '+span.length+' blocks wide (SkullPatterns, js/carve.js)' );
				pattern.forEach( (line,t) => {
					let r = pattern.length-1 - t;	// its first line is its top
					span.forEach( ([lbx,lby,fx,fy],k) => skull( lbx, lby, fx, fy, r, line[k] == 'X' ? Mat.SKULLS : Mat.BONEWALL ) );
				} );
			}
			for( let s of corners ? corners.sites : [] ) {
				let [mx,my] = s.faces[0];	// the room's corner block column
				let A = Compass[s.faces[0][2]], B = Compass[s.faces[1][2]];
				for( let r=0 ; r<Rows.length ; ++r ) {
					skull( mx+A.x, my+A.y, mx, my, r, Mat.SKULLS );
					skull( mx+B.x, my+B.y, mx, my, r, Mat.SKULLS );
				}
			}
		}

		// A light of a class (lightOf: a strength, js/room.js Light, for the rooms' and halls' made ones; or { strength,
		// origin, stands }) in the block column at x,y whose feet are at feet: on the floor, or hung on the wall a block up
		// (LightKinds, stands). False if that block isn't open air. g: the grid it goes in, the dungeon's (a hall's light)
		// or a room's own (RoomPiece). out: gone out (a dilapidated dungeon): its row's out (a font gone dry, a bowl with
		// no fire, candles burnt down).
		light(g,x,y,feet,cls,out) {
			let name = lightOf( cls ), kind = LightKinds[name], hangs = kind.stands == 'wall';
			if( kind.stands == 'air' ) throw new Error( 'Carving.light: the '+name+' hangs in the air, not on a floor or a wall: lay it where it hangs' );
			let z = hangs ? feet+1 : feet;
			if( g.get(x,y,z) != Mat.OPEN ) return false;
			if( !hangs && FluidOf[ g.get(x,y,z-1) ] ) return false;	// a candle doesn't stand on water, nor oil
			if( out ) {
				if( !kind.out ) throw new Error( 'Carving.light: the '+name+' never goes out (LightKinds, out)' );
				g.set( x, y, z, Mat[ kind.out ] );
				this.lightsOut += 1;
				return true;
			}
			g.set( x, y, z, Mat[name] );
			if( kind.over ) {
				if( g.get(x,y,z+1) != Mat.OPEN ) throw new Error( 'Carving: no open air over the '+name+' at ('+bk(x,y,z)+') for its '+kind.over );
				g.set( x, y, z+1, Mat[ kind.over ] );
			}
			this.lights[ LightStrengths.indexOf( kind.strength ) + 1 ] += 1;
			return true;
		}

		// The lights the room decided (js/room.js, Interiors.light), in its own grid.
		lightRoom(room,p) {
			let columns = p.columns;
			for( let l of room.inside.lights.concat( room.dress.lights ) ) {
				let col = columns[ck(l.bx,l.by)];
				if( !col ) throw new Error( 'Carving: '+room.id+' has a light ('+l.why+') at ('+l.bx+','+l.by+'), outside its block columns' );
				if( !this.light( p, col.x, col.y, col.feet, l.strength, l.out ) ) this.unlit.push( room.id+': '+l.why+', its block is not open air' );
			}
			for( let why of room.inside.unlit ) this.unlit.push( room.id+': '+why );
		}

		// Burial niches (js/dress.js): a shelf one block deep in the wall, three blocks long, a block
		// above the floor, cut before the seal so the seal closes round it. In the room's own grid,
		// in its own frame: a socket (a hall's doorway) is no rock to cut a niche beside.
		carveRoomNiches(room,p) {
			let columns = p.columns;
			let cut = this.roomFeet(room) + Math.max( 2, Math.ceil(room.plan.program.wall/2) );
			let rock = (x,y,z) => p.has(x,y,z) && p.get(x,y,z) == Mat.VOID && !p.reserved[ p.index(x,y,z) ];
			for( let n of room.dress.niches ) {
				let C = Compass[n.d];
				let blocks = n.blocks.map( ([bx,by]) => {
					let col = columns[ck(bx,by)];
					if( !col ) throw new Error( 'Carving '+room.id+': a niche at local ('+bx+','+by+') has no block column' );
					let [x,y] = p.block( bx+C.x, by+C.y );
					return [ x, y, col.feet+1 ];
				} );
				this.nicheFits( p, blocks, C, room.id+' (in its own grid)', rock );
				for( let [x,y,z] of blocks ) p.open( x, y, z, cut );
				p.niches.push( { blocks: blocks, niche: n } );
			}
		}
		// Throws unless a niche, cut into the wall facing C, opens onto open air and leaves the wall
		// whole: its blocks are rock, and so is all round them but the space it opens onto. The rooms (js/room.js, niche sites and
		// doorGap) and the dressing (js/dress.js, a hall's niches) place them so; one that breaks
		// through (to a hall crossing the rock band, or the hall's own turn) is their bug.
		// g: the grid (the dungeon's, or a room's own); rock(x,y,z): whether a block is rock there.
		nicheFits(g,blocks,C,where,rock) {
			let own = {};
			for( let [x,y,z] of blocks ) own[bk(x,y,z)] = true;
			for( let [x,y,z] of blocks ) {
				// It opens onto the space: open air in front of each block (not a balcony's floor).
				if( g.get(x-C.x,y-C.y,z) != Mat.OPEN ) throw new Error( 'Carving '+where+': a niche at ('+bk(x,y,z)+') faces '+MatName[g.get(x-C.x,y-C.y,z)]+' at ('+bk(x-C.x,y-C.y,z)+'), not open air; js/room.js or js/dress.js placed it there' );
				for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
					let nx = x+dx, ny = y+dy, nz = z+dz;
					if( own[bk(nx,ny,nz)] ) {
						if( g.get(nx,ny,nz) == Mat.VOID && rock(nx,ny,nz) ) continue;
					}
					else if( dx*C.x + dy*C.y < 0 || rock(nx,ny,nz) ) continue;	// toward the space it opens onto, or rock
					throw new Error( 'Carving '+where+': a niche at ('+bk(x,y,z)+') would break through to '+MatName[g.get(nx,ny,nz)]+' at ('+bk(nx,ny,nz)+'); js/room.js or js/dress.js placed it where the rock is too thin' );
				}
			}
			return true;
		}

		// What lies in them: the dead, shrouded if they wake; nothing if broken open, but rubble.
		// The dead lie the niche's length: one low heap of bones with a skull at one end (which end
		// by its place, so a seed always looks the same), or one shrouded body; a broken niche has
		// rubble in its middle. And candles at the other end, at the dead's feet (Ken, 8 Dec 2026: "many
		// of the Halls niches and alcoves and so forth don't seem to have any light in them. but in
		// general I think they should"), burnt down in a broken one (CANDLE_SPENT: a tap lights them,
		// js/oilLights.js, Lamps). g: its grid (a room's own, or the dungeon's for a hall's).
		fillNiche(g,blocks,niche) {
			let [hx,hy] = blocks[0];
			let head = (hx+hy) % 2 ? 0 : blocks.length-1, feet = blocks.length-1-head;
			blocks.forEach( ([x,y,z],k) => {
				let fill = k == feet ? ( niche.broken ? Mat.CANDLE_SPENT : Mat.CANDLE ) : niche.broken ? (k == 1 ? Mat.RUBBLE : null) : niche.sleeper ? Mat.SHROUD : k == head ? Mat.SKULL : Mat.BONES;
				if( fill !== null ) g.set( x, y, z, fill );	// a broken niche's head end stays empty
			} );
		}
		// The halls' niches: the rooms' are filled in their own grids (buildRoom). The niches are the
		// carving's (each { blocks, niche, room, filled }; none where none were dug: a mine's).
		fillNiches() {
			if( !Array.isArray( this.niches ) ) throw new Error( 'Carving.fillNiches: the carving has no niches, even none: its organizer says them (design.md, Kits, K4)' );
			for( let { blocks, niche, room, filled } of this.niches ) if( room === undefined && !filled ) this.fillNiche( this.grid, blocks, niche );	// filled: a hall piece's, filled in its own grid
		}

		// Loot and rubble, where the dressing put them, standing on the floor. In the room's own grid.
		dressRoom(room,p) {
			let columns = p.columns;
			let put = (what,bx,by,mat) => {
				let col = columns[ck(bx,by)];
				if( !col ) throw new Error( 'Carving '+room.id+': '+what+' at local ('+bx+','+by+') has no block column' );
				if( p.get(col.x,col.y,col.feet) != Mat.OPEN ) throw new Error( 'Carving '+room.id+': '+what+' at ('+bk(col.x,col.y,col.feet)+', its own grid) would stand in '+MatName[p.get(col.x,col.y,col.feet)] );
				p.set( col.x, col.y, col.feet, mat );
			};
			for( let l of room.dress.loot ) put( 'the '+l.name, l.bx, l.by, l.kind == 'chest' ? Mat.CHEST : Mat.PLINTH );
			for( let r of room.dress.rubble ) put( 'rubble', r.bx, r.by, Mat.RUBBLE );
			// Props stack as tall as they are; one can't climb onto a tall one's top.
			for( let prop of room.dress.props ) {
				// A piece (js/dress.js, placeThing): each of its blocks on its column's floor, dz up.
				if( prop.cells ) {
					for( let [bx,by,dz,look] of prop.cells ) {
						let col = columns[ck(bx,by)], m = Mat[look];
						if( !col ) throw new Error( 'Carving '+room.id+': its '+prop.name+'\'s block at local ('+bx+','+by+') has no block column' );
						if( m === undefined ) throw new Error( 'Carving '+room.id+': no material for its '+prop.name+'\'s block '+look+' (Mat, js/carve.js; js/dataPieces.js)' );
						if( p.get(col.x,col.y,col.feet+dz) != Mat.OPEN ) throw new Error( 'Carving '+room.id+': its '+prop.name+' at ('+bk(col.x,col.y,col.feet+dz)+', its own grid) would stand in '+MatName[p.get(col.x,col.y,col.feet+dz)] );
						p.set( col.x, col.y, col.feet+dz, m );
					}
					continue;
				}
				let mat = Mat[prop.look];	// how it looks: its name's material, or another the dressing chose (js/dress.js, furnish: a bookcase emptied)
				if( mat === undefined ) throw new Error( 'Carving '+room.id+': no material for prop '+prop.name+' looking as '+prop.look+' (Mat, js/carve.js; Props, js/dress.js)' );
				let col = columns[ck(prop.bx,prop.by)];
				if( !col ) throw new Error( 'Carving '+room.id+': a '+prop.name+' at local ('+prop.bx+','+prop.by+') has no block column' );
				for( let z=col.feet ; z<col.feet+prop.tall ; ++z ) {
					if( p.get(col.x,col.y,z) != Mat.OPEN ) throw new Error( 'Carving '+room.id+': a '+prop.name+' at ('+bk(col.x,col.y,z)+', its own grid) would stand in '+MatName[p.get(col.x,col.y,z)] );
					p.set( col.x, col.y, z, mat );
				}
			}
			// A runner down the path: the line walked through the room, where the floor is plain floor
			// (not a step or a dais).
			if( room.dress.runner ) {
				for( let [bx,by] of room.inside.line ) {
					let col = columns[ck(bx,by)];
					if( !col ) throw new Error( 'Carving '+room.id+': its path at local ('+ck(bx,by)+') has no block column' );
					if( p.get(col.x,col.y,col.feet-1) == Mat.FLOOR ) p.set( col.x, col.y, col.feet-1, Mat.RUNNER );
				}
			}
		}

		// Where the dressing's markers are, in the grid: entities, sleepers, traps and loot, for the
		// overview to label (nothing in the game acts on them yet).
		markers() {
			let out = [];
			for( let id in this.layout.rooms ) {
				let room = this.layout.rooms[id], columns = this.columns[id];
				let at = (bx,by,up) => { let c = columns[ck(bx,by)]; return [ c.x+0.5, c.y+0.5, c.feet+up ]; };
				for( let m of room.dress.entities ) out.push( { kind: m.boss ? 'boss' : 'entity', text: m.kind, at: at(m.bx,m.by,1.5), floor: room.feet } );
				for( let l of room.dress.loot ) out.push( { kind: 'loot', text: l.name, at: at(l.bx,l.by,1.2), floor: room.feet } );
			}
			for( let { blocks, niche } of this.niches ) {
				if( !niche.sleeper ) continue;
				let [x,y,z] = blocks[1];
				out.push( { kind: 'sleeper', text: 'sleeper', at: [ x+0.5, y+0.5, z+0.8 ], floor: z } );
			}
			// The traps placed (js/traps.js): a gout at its middle plate, a shooter at its nozzle, a
			// wall spear at its button.
			// A carving build() didn't make (the blueprint's, js/massive.js) has no trap sites: none to mark.
			for( let s of this.trapSites || [] ) {
				let [x,y,z] = s.plates ? s.plates[0] : s.button || s.nozzle, feet = s.nozzle ? z-1 : z+1;
				out.push( { kind: 'trap', text: s.kind, at: [ x+0.5, y+0.5, z+1.3 ], floor: feet } );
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
				// Its doorway's block, the last of its line (js/hall.js: never a step, a landing past it).
				if( !hall.line ) throw new Error( 'Carving: lock '+kl.id+': hall '+kl.hall+' has no line (buildHallPiece sets it)' );
				let last = hall.line[hall.line.length-1];
				let door = this.layout.rooms[end.to].doors.find( d => d.hall == kl.hall );
				if( !door ) throw new Error( 'Carving: lock '+kl.id+': room '+end.to+' has no door from hall '+kl.hall );
				if( last.feet != door.feet ) throw new Error( 'Carving: lock '+kl.id+': hall '+kl.hall+'\'s doorway stands at '+last.feet+', not room '+end.to+'\'s door\'s '+door.feet );
				let blocks = [], P = Compass[(door.dir+1)%4];
				for( let a=-1 ; a<=1 ; ++a ) {
					// The doorway's row (in the room's wall, the hall's end unit's first row), block a across.
					let x = door.mx + P.x*a, y = door.my + P.y*a;
					for( let z = last.feet ; isOpen( g.get(x,y,z) ) ; ++z ) {	// its floor in blocks: a blu hall's may be a district's, off the level's
						let middle = a == 0 && z == last.feet+1;
						g.set( x, y, z, middle ? Mat.KEYHOLE : Mat.DOOR );
						blocks.push( [x,y,z] );
					}
				}
				if( g.get( door.mx, door.my, last.feet+1 ) != Mat.KEYHOLE ) {
					throw new Error( 'Carving: lock '+kl.id+'\'s door in hall '+kl.hall+' has no open block in its middle for the keyhole' );
				}
				this.doors.push( { lock: kl.id, hall: kl.hall, blocks: blocks } );
			}
		}

		// Doors in the doorways (Ken, 3 Dec 2026: "themes can specify door frequency from 0.0 to 1.0.
		// default is 0.5."): a doorway into a worked room (hallDoorways) gets one by the theme's
		// doorFrequency, plain or a portcullis by its doorMix (CarvePalettes), each by the seed, in the
		// doorway's door, a block wide and two high, between its lips and under its lintel. A rough
		// opening into a natural room gets none, nor a natural hall's rough hole into a worked room
		// (h6: "instead of a door we need just a hole"), nor a doorway the chasm took or parted, a locked one
		// (lockDoors), or one with water in it.
		// A portcullis's bars run across the way through: into the room along x, its bars run along y
		// (PORTCULLIS_Y). A plain door has no way to face; it swings open against the lip on the side
		// it finds (js/play.js, Play.swingOpen).
		// Entities: no hall is kept open for a room's entities (Ken, 3 Dec 2026, j1: "Just build the
		// rooms. Whether the denizens of a room can open its door does not seem important."), so a
		// beast (js/entities.js, Senses: hands) may start behind a shut door.
		// this.hung: { plain, portcullis, doorways: worked doorways, skipped: { why: count },
		// at: [[x,y,feet,kind]] }.
		// doorways: the doorway connectors' sites (js/compose.js; design.md, Kits, K3), in their order, each
		// { of: { hall, room, cols (its row's block columns, three or one), blocks (its lips and lintel, or none),
		// into, feet, rough }, natural: whether the room is natural (a rough opening, no door), door: null (the
		// theme's frequency and mix) or { frequency, mix } its own (a mine's compartment: always a plain door) }.
		hangDoors(doorways) {
			let g = this.grid, P = this.palette;
			let themeFrequency = P.doorFrequency === undefined ? DoorFrequency : P.doorFrequency;	// optional: Ken's default
			let hung = this.hung = { plain: 0, portcullis: 0, doorways: 0, skipped: {}, at: [] };
			let skip = (why) => { hung.skipped[why] = ( hung.skipped[why] || 0 ) + 1; };
			// Every worked doorway rolls, in order, whether or not it takes a door, so one doorway's
			// change doesn't move the rest.
			let roll = this.story.rng( 'doors' ), jams = this.story.rng( 'jams' );	// jams: its own, so the doors' rolls stay as they were
			for( let site of doorways ) {
				let d = site.of, natural = site.natural;
				if( typeof natural != 'boolean' ) throw new Error( 'Carving: the doorway from '+d.hall+' into '+d.room+' says nothing of whether its room is natural (its site\'s natural)' );
				let frequency = site.door ? site.door.frequency : themeFrequency, mix = site.door ? site.door.mix : P.doorMix;
				if( natural ) { skip( 'a rough opening into a natural room' ); continue; }
				if( typeof d.rough != 'boolean' ) throw new Error( 'Carving: the doorway from '+d.hall+' into '+d.room+' has no rough (hallDoorways)' );
				if( d.rough ) { skip( 'a cave hall\'s rough hole into a worked room' ); continue; }	// h6: the hall wins
				hung.doorways += 1;
				let hangs = roll.floatRange( 0, 1 ) < frequency, kindRoll = roll.floatRange( 0, 100 );
				if( d.blocks.some( ([x,y,z]) => !this.frames[ g.index(x,y,z) ] ) ) { skip( 'the chasm took its doorway' ); continue; }
				let [sx,sy] = d.into, rx = Math.abs(sy), ry = Math.abs(sx);	// into the room; along the doorway's row
				let M = d.cols[ d.cols.length >> 1 ];
				if( d.cols.length == 3 ) {
					let [L,,R] = d.cols;
					if( L[0]+rx != M[0] || L[1]+ry != M[1] || M[0]+rx != R[0] || M[1]+ry != R[1] ) { skip( 'the chasm parted its doorway' ); continue; }
				}
				else if( d.cols.length != 1 ) throw new Error( 'Carving: the doorway from '+d.hall+' into '+d.room+' is '+d.cols.length+' columns wide, not 3 or 1 (hangDoors)' );
				let [x,y] = M, z = d.feet, lo = g.get(x,y,z), hi = g.get(x,y,z+1);
				if( lo == Mat.DOOR || lo == Mat.KEYHOLE ) { skip( 'locked' ); continue; }
				if( FluidOf[lo] || lo == Mat.SHEET ) { skip( 'water in it' ); continue; }
				if( lo != Mat.OPEN || hi != Mat.OPEN ) throw new Error( 'Carving: the doorway from '+d.hall+' into '+d.room+' at ('+bk(x,y,z)+') holds '+MatName[lo]+' and '+MatName[hi]+' over it, not open air for its door (hangDoors)' );
				if( !hangs ) { skip( 'no door, by the theme\'s frequency' ); continue; }
				let kind = kindRoll < mix.plain ? 'plain' : 'portcullis';
				if( kind == 'plain' ) { g.set( x, y, z, Mat.PLAIN_DOOR_LATCH ); g.set( x, y, z+1, Mat.PLAIN_DOOR ); }
				else {
					let across = sx != 0 ? 'Y' : 'X';	// its bars across the way through
					let jam = jams.floatRange( 0, 100 ) < PortcullisJammed ? 'JAMMED_' : '';	// found wedged shut
					g.set( x, y, z, Mat[ 'PORTCULLIS_TEETH_'+jam+across ] ); g.set( x, y, z+1, Mat[ 'PORTCULLIS_'+jam+across ] );
				}
				hung[kind] += 1;
				hung.at.push( [ x, y, z, kind ] );
			}
		}

		// Its summary line.
		doorsText() {
			let h = this.hung;
			if( !h ) return 'doors: none hung (a carving build() didn\'t make)';
			return 'doors: '+h.plain+' plain and '+h.portcullis+' portcullises in '+h.doorways+' doorways into worked rooms'+
				'; none: '+( Object.keys( h.skipped ).map( k => h.skipped[k]+' '+k ).join(', ') || 'no others' );
		}

		// The way home (Ken, 2 Dec 2026, o8: "skip that loop back. it is nothing but trouble. make a
		// spur room off the climax with a purple teleporter in a faux doorway"; js/story.js,
		// makeHomeSpur): in the wall of the climax's spur room, a doorway a block wide and two high,
		// as a real one (hallDoorways), a block deep into the rock and leading nowhere, filled with the
		// teleporter (violet, glowing: js/dataBlocks.js, TELEPORTER). Stepping in, one is back at the
		// spawn (js/play.js; the walk check, steps). It stands in a flat stretch of wall, room before
		// it and a block of wall either side, as far from the spur's doorway as the room allows. Cut
		// after the chasm and the river, from the blocks as they now are; if they left no such wall
		// it throws. this.home: { room, at: its foot block, blocks, facing: the step out of it }.
		// home: the home space's record (js/compose.js; its sites: columns, enteredAt), whatever organized it.
		homeDoor(home) {
			let id = home.id;
			let [ix,iy] = siteOf( home, 'enteredAt' )();
			let best = this.wallRecess( id, siteOf( home, 'columns' )(), { far: (x,y) => Math.abs(x-ix) + Math.abs(y-iy) } );
			if( !best ) throw new Error( 'Carving: no flat stretch of wall in '+id+' for the way home\'s teleporter (homeDoor): the chasm or the river may have taken it' );
			this.home = this.cutRecess( id, best, Mat.TELEPORT );
		}

		// The way back to town (Ken, 3 Dec 2026: "each dungeon's entry room has such a teleporter set
		// into its wall, returning player to that spot in town"): in the entry's wall (the origin, where
		// one spawns), a faux doorway as the way home's (homeDoor), filled with the blue teleporter
		// (js/dataBlocks.js, TELEPORTER_BLUE). Stepping in calls Play.toTown (js/play.js). It keeps off
		// the room's doors: nothing within two blocks of its doorway is a doorway's lip or lintel
		// (frames) or a door, so it stands at least three from any doorway's opening; and off the spawn:
		// its front column is not the spawn's. Of the walls that fit, a clear one first, then the one
		// farthest from the nearer of the doors and the spawn (cistern 3: the river took all the entry's
		// wall but a stretch beside the spawn, diagonally, so beside it can't be ruled out). It is cut after the decor and
		// the spawn (findSpawn), from the blocks as they then are, so nothing laid after moves it; a prop
		// before it gives way as at the way home, but decor (an obelisk, a ladder) never does. The walk
		// check walks into it (a waypoint), and takes no step from it: it leads out of the dungeon, not
		// to the spawn (steps). The origin is calm (js/traps.js, Traps.calm; tr1), so no trap is near it.
		// If no wall fits, it throws. this.townDoor: { room, at: its foot block, blocks, facing }.
		// entry: the entry space's record (js/compose.js; its sites: columns, doorMids), whatever organized it.
		// Cut before the spawn (Ken, 14 Dec 2026): one starts before it (spawnIn), so it keeps only off the doors, unless its
		// organizer set a spawn of its own, which it keeps off too.
		cutTownDoor(entry) {
			let g = this.grid;
			let id = entry.id, own = this.spawn || null, [sx,sy] = own || [ null, null ];
			let doorMat = new Uint8Array( MatName.length );	// 1: a door's block, looked up
			for( let name of [ 'DOOR', 'KEYHOLE', 'PLAIN_DOOR', 'PLAIN_DOOR_LATCH' ].concat( PortcullisMats ) ) doorMat[ Mat[name] ] = 1;
			let mid = siteOf( entry, 'doorMids' )();
			if( !mid.length ) throw new Error( 'Carving: the entry '+id+' has no doorway (its sites\' doorMids)' );
			let best = this.wallRecess( id, siteOf( entry, 'columns' )(), {
				far: (x,y) => Math.min( own ? Math.abs(x-sx) + Math.abs(y-sy) : Infinity, ...mid.map( ([u,v]) => Math.abs(x-u) + Math.abs(y-v) ) ),
				keep: (x,y,z,wx,wy) => {
					if( own && x == sx && y == sy ) return false;	// an organizer's own spawn's column (beside it is far enough: far prefers more)
					for( let dx=-2 ; dx<=2 ; ++dx ) for( let dy=-2 ; dy<=2 ; ++dy ) for( let dz=-1 ; dz<=2 ; ++dz ) {
						if( !g.has( wx+dx, wy+dy, z+dz ) ) continue;
						let i = g.index( wx+dx, wy+dy, z+dz );
						if( this.frames[i] || doorMat[ g.mat[i] ] ) return false;	// a doorway or a door near
					}
					return true;
				},
				clears: HomeClearsOnly,
			} );
			if( !best ) throw new Error( 'Carving: no flat stretch of wall in the entry '+id+' for the blue teleporter to town (cutTownDoor), clear of its doors'+( own ? ' and the spawn' : '' ) );
			this.townDoor = this.cutRecess( id, best, Mat.TELEPORT_TOWN );
			this.townDoor.front = [ best.front[0], best.front[1], best.z ];
			if( own ) this.waypoints.push( { at: this.townDoor.at, what: 'the way to town, '+id+'\'s blue teleporter' } );	// else spawnIn adds it
		}

		// A faux doorway's place in room id's wall (homeDoor, cutTownDoor): a block wide and two high, as a
		// real one (hallDoorways), a block deep into the rock, in a flat stretch of wall: room before it
		// and before a lip of wall either side, rock behind, a lintel over and floor under, none of it a
		// doorway's lip. o.far(x,y): how far the front column x,y is from what it keeps away from (the
		// farthest wins); o.keep(x,y,z,wx,wy), optional: false rules out the front x,y,z with its recess
		// wx,wy; o.clears, optional: what may stand before it and give way (a material table; HomeClears
		// and the open, if not said). A clear wall first. { far, x, y, z: the recess, front, c }, or null.
		// columns: the space's floor columns (its sites' columns: { key: { x, y, feet, stair } }).
		wallRecess(id,columns,o) {
			let g = this.grid;
			if( !columns ) throw new Error( 'Carving: the faux doorway\'s room '+id+' has no floor columns' );
			let solid = (x,y,z) => !isOpen( g.get(x,y,z) );
			// Room to stand before it: open, or a prop against the wall (a bookshelf, rubble) that
			// gives way to it, cleared in cutRecess; never a Notable, a column or the like.
			// Before its lips, anything open (a light hung on a lip stays on it); before it, o.clears says.
			let lipClears = (m) => isOpen(m) || HomeClears[m] === 1;
			let clears = o.clears || lipClears;
			let floored = (x,y,z,ok) => ok( g.get(x,y,z) ) && ok( g.get(x,y,z+1) ) && solid(x,y,z-1) && !FluidOf[ g.get(x,y,z-1) ];
			let props = (x,y,z) => (isOpen( g.get(x,y,z) ) ? 0 : 1) + (isOpen( g.get(x,y,z+1) ) ? 0 : 1);
			let best = null;
			for( let key of Object.keys( columns ).sort() ) {
				let col = columns[key], x = col.x, y = col.y, z = col.feet;
				if( col.stair || !floored(x,y,z,clears) ) continue;
				for( let c of Compass ) {
					let wx = x+c.x, wy = y+c.y, ax = -c.y, ay = c.x;	// the recess, and along the wall
					let fits = true;
					for( let dz=0 ; dz<2 && fits ; ++dz ) {
						let m = g.get(wx,wy,z+dz);
						if( m == Mat.VOID || SolidOf[m] != 1 || this.frames[ g.index(wx,wy,z+dz) ] ) fits = false;	// a wall, not a doorway's lip
						if( !solid(wx+c.x,wy+c.y,z+dz) || !solid(wx+ax,wy+ay,z+dz) || !solid(wx-ax,wy-ay,z+dz) ) fits = false;	// rock behind, lips either side
					}
					if( !fits || !solid(wx,wy,z+2) || !solid(wx,wy,z-1) ) continue;	// a lintel over, floor under
					if( !floored(x+ax,y+ay,z,lipClears) || !floored(x-ax,y-ay,z,lipClears) ) continue;	// room before the lips too: a flat wall, not a corner
					if( o.keep && !o.keep( x, y, z, wx, wy ) ) continue;
					let far = o.far(x,y) - 100*props(x,y,z);	// a clear wall first, then the farthest
					if( !best || far > best.far ) best = { far: far, x: wx, y: wy, z: z, front: [x,y], c: c };
				}
			}
			return best;
		}
		// Cuts the faux doorway wallRecess found (best) in room id, filled with mat (a teleporter): the
		// prop before it gives way, and its rock is sealed, as seal() would. { room, at, blocks, facing }.
		cutRecess(id,best,mat) {
			let g = this.grid, blocks = [];
			for( let dz=0 ; dz<2 ; ++dz ) {
				let i = g.index( best.x, best.y, best.z+dz ), f = g.index( best.front[0], best.front[1], best.z+dz );
				if( !isOpen( g.mat[f] ) ) g.mat[f] = Mat.OPEN;	// the prop before it gives way (HomeClears)
				g.mat[i] = mat; g.flow[i] = 0; g.cut[i] = g.cut[f]; g.floor[i] = g.floor[f];
				blocks.push( [ best.x, best.y, best.z+dz ] );
			}
			// A light hung on the wall it was cut into goes with that wall (wallSide: none left beside it).
			for( let dz=0 ; dz<2 ; ++dz ) {
				let f = g.index( best.front[0], best.front[1], best.z+dz );
				if( WallLightOf[ g.mat[f] ] && !this.wallSide( best.front[0], best.front[1], best.z+dz ) ) { g.mat[f] = Mat.OPEN; this.lightsCutAway += 1; }
			}
			// Its rock sealed, as seal() would: the void round it becomes wall, of its look.
			for( let [x,y,z] of blocks ) {
				let look = g.look[ g.index(x,y,z) ];
				for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
					if( g.get(x+dx,y+dy,z+dz) != Mat.VOID ) continue;
					let n = g.index(x+dx,y+dy,z+dz);
					g.mat[n] = isOpen( g.get(x+dx,y+dy,z+dz+1) ) ? Mat.FLOOR : isOpen( g.get(x+dx,y+dy,z+dz-1) ) ? Mat.CEILING : Mat.WALL;
					g.look[n] = look;
				}
			}
			return { room: id, at: blocks[0], blocks: blocks, facing: { x: -best.c.x, y: -best.c.y } };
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
					// The plinth where it stands now: on the floor at the column's feet, or sunk to a river's bed
					// under them, down through its water however deep (js/river.js, commit: a Notable sinks; a
					// rimstone pool's 6 down in crypt 28, Ken, 12 Dec 2026: "p3 easy fix"); keys floated over a
					// sunk plinth (Ken, 7 Dec 2026: "a number of keys have been missing").
					let pz = c.feet;
					while( g.get( c.x, c.y, pz ) != Mat.PLINTH && g.has( c.x, c.y, pz-1 ) && ( pz == c.feet || FluidOf[ g.get( c.x, c.y, pz ) ] || g.get( c.x, c.y, pz ) == Mat.OPEN ) ) --pz;
					if( g.get( c.x, c.y, pz ) != Mat.PLINTH ) throw new Error( 'Carving '+id+': the '+l.name+'\'s plinth isn\'t at its column ('+bk(c.x,c.y,c.feet)+') nor sunk under it, but '+MatName[ g.get( c.x, c.y, c.feet ) ] );
					let [x,y,z] = this.worldPos( [ c.x, c.y, pz ] );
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


		// Where one stands in a room: the middle of the path cell nearest its middle, at its feet;
		// if the chasm took that, the nearest of its other blocks, or the next cell's (js/rift.js).
		// If the river or the chasm took every block of its path (sewer 74: the river turned aside
		// across spur room S0 along its one path cell, three wide, its groove all nine blocks), the
		// place to stand nearest its middle anywhere in the room. Else it throws: the game can't load.
		standIn(room) {
			// The protected path's blocks off any stair, nearest the room's middle first.
			let floor = room.inside.floor, o = room.plan.outline;
			let cells = Object.keys(room.inside.path).map( k => k.split(',').map(Number) ).filter( ([x,y]) => !floor.stair(x,y) );
			if( !cells.length ) throw new Error( 'Carving: '+room.id+' has no level block on its path to stand in' );
			let mx = (o.w-1)/2, my = (o.d-1)/2;
			cells.sort( (a,b) => (Math.abs(a[0]-mx)+Math.abs(a[1]-my)) - (Math.abs(b[0]-mx)+Math.abs(b[1]-my)) || a[0]-b[0] || a[1]-b[1] );
			for( let [bx,by] of cells ) {
				let col = this.columns[room.id][ck(bx, by)];
				if( col && this.standable( col.x, col.y, col.feet ) ) return [ col.x, col.y, col.feet ];
			}
			let best = null, bd = 0, columns = this.columns[room.id];
			for( let key of Object.keys( columns ).sort() ) {	// by its local block
				let col = columns[key], [lx,ly] = key.split(',').map(Number);
				if( !this.standable( col.x, col.y, col.feet ) ) continue;
				let d = Math.abs( lx - mx ) + Math.abs( ly - my );
				if( !best || d < bd ) { best = col; bd = d; }
			}
			if( best ) return [ best.x, best.y, best.feet ];
			throw new Error( 'Carving: nowhere to stand in '+room.id+': not on its path, of '+cells.length+' level cells, nor anywhere else in it' );
		}

		// The player starts in the entry, facing its door on along the main path. The walk goes
		// down the main path to the climax, then into the climax's spur room and home by its
		// teleporter (homeDoor; design.md, The way home).
		// entry: the entry space's record (its sites: standIn, facing), whatever organized it; more, the
		// waypoints its organizer adds (the blu's: bluWaypoints).
		// With the way to town cut (cutTownDoor; Ken, 14 Dec 2026), one starts just before it, as if come through it, facing
		// the entry's doorway the way on (its doorMids', the one nearest the entry's facing); an area with no way to town
		// (its organizer skips it, saying why) starts at the entry's stand-in, facing the way on.
		spawnIn(entry,more) {
			let f = siteOf( entry, 'facing' )(), t = this.townDoor;
			if( t ) {
				this.spawn = t.front.slice();
				let [sx,sy] = this.spawn, mids = siteOf( entry, 'doorMids' )(), best = null;
				if( !mids.length ) throw new Error( 'Carving: the entry '+entry.id+' has no doorway to face (its sites\' doorMids)' );
				for( let [u,v] of mids ) {
					let dx = u-sx, dy = v-sy, d = Math.hypot( dx, dy ) || 1, along = ( dx*f.x + dy*f.y )/d;
					if( !best || along > best.along ) best = { along: along, dx: dx, dy: dy };
				}
				this.spawnYaw = Math.atan2( best.dx, best.dy );
			}
			else {
				this.spawn = siteOf( entry, 'standIn' )();
				this.spawnYaw = Math.atan2( f.x, f.y );
			}
			this.waypoints = [ { at: this.spawn, what: entry.id } ];
			if( t ) this.waypoints.push( { at: t.at, what: 'the way to town, '+entry.id+'\'s blue teleporter' } );
			this.waypoints.push( ...more() );
		}
		// The waypoints only the blu's rooms and halls have (the blu organizer's waypoints), after the spawn's.
		bluWaypoints() {
			let story = this.story, entry = this.layout.rooms[story.entry.id], out = [];
			let was = this.waypoints;
			this.waypoints = out;
			for( let beat of story.main ) {
				if( beat.kind != 'room' || beat === story.entry ) continue;
				this.waypoints.push( { at: this.standIn(this.layout.rooms[beat.id]), what: beat.id } );
			}
			// Both ends of every hall (Ken, 1 Dec 2026, d4: a spur walled up shows, chest or none): its
			// landings, two blocks in from each doorway (js/hall.js keeps them level).
			for( let id of Object.keys( this.layout.halls ).sort() ) {
				let line = this.layout.halls[id].line;
				for( let [i,end] of [ [2,'start'], [line.length-3,'end'] ] ) this.waypoints.push( { at: this.lineStandNear( line, i, id ), what: id+'\'s '+end } );
			}
			// A blu hall piece's add-ons: each alcove group, stub, loggia and balcony (its reach, where one stands in it),
			// through the chasm's pull, which may have moved it since the piece was composed (js/rift.js, Pull).
			for( let id of Object.keys( this.hallPieces ).sort() ) {
				let h = this.hallPieces[id], a = h.piece.at;
				for( let ad of h.addons ) this.waypoints.push( { at: [ ...this.pullAt( ad.reach[0]+a.x, ad.reach[1]+a.y ), ad.reach[2]+a.z ], what: id+'\'s '+ad.kind+' at block '+ad.i+' ('+ad.what+')' } );
			}
			// Every district of a blu room (js/roomDistricts.js; the blu's migration step 3): a place to
			// stand on its own floor, a pit's bottom. A plan with levels of its own has none (RoomOffer).
			for( let id of Object.keys( this.layout.rooms ).sort() ) {
				let ds = this.layout.rooms[id].plan.districts, columns = this.columns[id];
				if( !ds ) continue;
				for( let s of ds.districts ) {
					let floor = s.blocks.filter( ([bx,by]) => ds.topAt(bx,by) == s.height && !ds.stairAt(bx,by) ).map( ([bx,by]) => columns[ck(bx,by)] );
					if( !floor.length ) throw new Error( 'Carving: '+id+'\'s district '+s.name+' has no block at its height '+s.height+' (js/roomDistricts.js)' );
					let col = floor.find( c => this.standable( c.x, c.y, c.feet ) );
					let sign = s.height > 0 ? '+'+s.height : String(s.height);
					// None to stand on (something stands on all of it): its first block, which the check finds unreached.
					this.waypoints.push( col ? { at: [ col.x, col.y, col.feet ], what: id+'\'s district '+s.name+' ('+sign+')' } : { at: [ floor[0].x, floor[0].y, floor[0].feet ], what: id+'\'s district '+s.name+' ('+sign+'), with nowhere to stand on it' } );
				}
			}
			// Each room's stubs (js/room.js, placeStubs): where one stands inside.
			for( let id of Object.keys( this.layout.rooms ).sort() ) {
				let columns = this.columns[id];
				for( let st of this.layout.rooms[id].plan.stubs ) {
					let col = columns[ck(...st.inner)];
					if( !col ) throw new Error( 'Carving: '+id+'\'s '+st.kind+' stub has no block column inside it at ('+st.inner+')' );
					// The standable block nearest its doorway's middle (a ledge's, its ladder's top): one deep
					// in a corner may be boxed in by its props.
					let [dx,dy] = st.door[ st.door.length >> 1 ], near = st.blocks.slice().sort( (p,q) => Math.abs(p[0]-dx)+Math.abs(p[1]-dy) - Math.abs(q[0]-dx)-Math.abs(q[1]-dy) );
					let stand = near.map( b => columns[ck(...b)] ).find( c => this.standable( c.x, c.y, c.feet ) );
					this.waypoints.push( stand ? { at: [ stand.x, stand.y, stand.feet ], what: id+'\'s '+st.kind+' stub' } : { at: [ col.x, col.y, col.feet ], what: id+'\'s '+st.kind+' stub, with nowhere to stand in it' } );
				}
			}
			// The way home: the climax's spur room, into its teleporter, and so to the spawn.
			if( !this.home ) throw new Error( 'Carving: no way home to walk to (homeDoor runs before findSpawn)' );
			this.waypoints.push( { at: this.standIn( this.layout.rooms[this.home.room] ), what: this.home.room+', the way home\'s room' } );
			this.waypoints.push( { at: this.home.at, what: 'the way home, '+this.home.room+'\'s teleporter' } );
			this.waypoints.push( { at: this.spawn, what: entry.id+', home' } );
			// The river's end, RV, and its teleporter (js/river.js), when it has them.
			if( this.river && this.river.waypoints ) this.waypoints.push( ...this.river.waypoints );
			this.waypoints = was;
			return out;
		}

		// A place to stand at a hall's block p (a block of its line, js/hall.js: x, y, feet): the block
		// itself, or beside it across the hall when that is a channel's water, or a pit's floor below;
		// through the chasm's pull (js/rift.js), which may have moved it.
		lineStand(p,hallId) {
			let at = this.standAt( p, hallId );
			if( !at ) throw new Error( 'Carving: nowhere to stand in '+hallId+' at ('+bk(p.x,p.y,p.feet)+')' );
			return at;
		}
		standAt(p,hallId) {
			if( !Number.isInteger( p.feet ) ) throw new Error( 'Carving: '+hallId+'\'s block at ('+p.x+','+p.y+') has no feet: its line isn\'t the layout\'s' );
			for( let [i,j,dz] of [[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[0,0,-1],[0,0,-2]] ) {
				let [x,y] = this.pullAt( p.x+i, p.y+j );
				if( this.standable( x, y, p.feet+dz ) ) return [ x, y, p.feet+dz ];
			}
			return null;
		}
		// A place to stand nearest a hall's block i, from it toward the hall's middle (the river may have
		// flooded its end: deep 1, where it ran through a locked door).
		lineStandNear(line,i,hallId) {
			let mid = line.length >> 1, step = i <= mid ? 1 : -1;
			for( let k=i ; step > 0 ? k <= mid : k >= mid ; k += step ) { let at = this.standAt( line[k], hallId ); if( at ) return at; }
			throw new Error( 'Carving: nowhere to stand in '+hallId+' from its block '+i+' at ('+bk(line[i].x,line[i].y,line[i].feet)+') to its middle' );
		}

		// The player's rules (js/walkTest.js): one is where the block below is solid and the block
		// there is open (rests): standing in two blocks of room, or crouching or crawling in one, as the
		// body fits itself to low room (js/body.js, fitAt; Ken, 2 Dec 2026: "w9 yes"). One steps up a
		// block with a block of headroom over where one is (to crawl onto it), and drops any height. And one climbs climbable rock (js/body.js): from a place where one stands or hangs
		// beside it, up a block while it goes on, and over its top onto a place to stand there; a
		// place one hangs in mid air (not one to stand) lets one only climb, or drop down its column.
		// A container (a chest, a barrel, a crate, a sack) is no obstacle: a tap takes it, and it's gone
		// (Ken, 1 Dec 2026: "tappable containers ARE NOT OBSTACLES"; js/play.js, Play.open).
		solid(x,y,z) {
			let g = this.grid;
			// grid.get, inline: outside the grid is void, solid.
			if( x < g.x0 || y < g.y0 || z < g.z0 || x >= g.x0+g.sx || y >= g.y0+g.sy || z >= g.z0+g.sz ) return true;
			return SolidOf[ g.mat[ ((x-g.x0)*g.sy + (y-g.y0))*g.sz + (z-g.z0) ] ] == 1;
		}
		// Half blocks (Ken, 3 Dec 2026, r14: "real half-height blocks"): a slab is solid only in its
		// lower half (HalfOf). The walk check counts heights in half blocks, h = 2z for the lower half
		// of block z and 2z+1 for its upper, as the body does (js/body.js, meets): one stands on a slab
		// half a block up, in the slab's own block (rests), and steps up two halves at most (stepsFrom).
		half(x,y,z) {
			let g = this.grid;
			if( x < g.x0 || y < g.y0 || z < g.z0 || x >= g.x0+g.sx || y >= g.y0+g.sy || z >= g.z0+g.sz ) return false;
			return HalfOf[ g.mat[ ((x-g.x0)*g.sy + (y-g.y0))*g.sz + (z-g.z0) ] ] == 1;
		}
		// Whether half block h (above) of column x,y is solid.
		solidHalf(x,y,h) {
			let z = h >> 1;
			return this.solid(x,y,z) && !( (h & 1) && this.half(x,y,z) );
		}
		// The height, in half blocks, of the feet of one in place x,y,z: half a block up on a slab.
		feetHalf(x,y,z) {
			return 2*z + ( this.half(x,y,z) ? 1 : 0 );
		}
		// Whether halves h0 up to (not including) h1 of column x,y are clear: room for a body.
		clearHalves(x,y,h0,h1) {
			for( let h=h0 ; h<h1 ; ++h ) if( this.solidHalf(x,y,h) ) return false;
			return true;
		}
		// Where one goes from x,y,z (stepsFrom). A teleporter (the way home's, homeDoor; the river's
		// end's, js/river.js) takes one to the spawn, and nowhere else; the blue one to town (cutTownDoor)
		// takes one out of the dungeon: no step within it. The places, as x, y, z in threes in
		// this.out, a list used again each time (the walk asks this hundreds of thousands of times:
		// no arrays made per step); their number of them, returned.
		steps(x,y,z) {
			let out = this.out || ( this.out = [] );
			out.length = 0;
			let m = this.grid.get(x,y,z);
			if( m == Mat.TELEPORT ) { out.push( this.spawn[0], this.spawn[1], this.spawn[2] ); return 1; }
			if( m == Mat.TELEPORT_TOWN ) return 0;	// the way to town (cutTownDoor): out of the dungeon, no step within it
			if( FluidOf[m] ) this.swim(x,y,z,out); else this.stepsFrom(x,y,z,out);
			return out.length/3;
		}
		// In water (js/river.js), or oil (FluidOf): one sinks; rises but where it falls (a shaft, a waterfall: one can't
		// swim up them); swims any way, its current only adding to one's own (Ken, 1 Dec 2026: "up
		// river swimming is perhaps 66% of regular swim speed"); and climbs out onto a place to stand
		// at one's level or a block up. Room for one's body, a block, all the way: it crawls through
		// water a block high as through a dry tunnel (rests). One's breath is the walk's to count
		// (reach: need, swimTime), not a step's.
		swim(x,y,z,out) {
			let g = this.grid;
			let flow = g.flow[ g.index(x,y,z) ], falling = flow & 128;
			if( !this.solid(x,y,z-1) ) out.push( x, y, z-1 );
			if( !falling && !this.solid(x,y,z+1) ) out.push( x, y, z+1 );
			for( let c of Compass ) {
				let nx = x+c.x, ny = y+c.y;
				if( this.rests(nx,ny,z+1) && !this.solid(x,y,z+1) ) { out.push( nx, ny, z+1 ); continue; }
				if( this.half(nx,ny,z) && this.rests(nx,ny,z) ) { out.push( nx, ny, z ); continue; }	// a slab at one's level: up onto it, half a block (a flooded stair)
				if( this.solid(nx,ny,z) ) continue;
				if( FluidOf[ g.get(nx,ny,z) ] ) { out.push( nx, ny, z ); continue; }
				// Out of the water into air: one stands there, or drops.
				for( let nz=z ; nz>=g.z0 ; --nz ) {
					if( this.solid(nx,ny,nz) ) break;
					if( this.rests(nx,ny,nz) || FluidOf[ g.get(nx,ny,nz) ] ) { out.push( nx, ny, nz ); break; }
				}
			}
		}
		// ---- breath under water: the one water check (Breath; Ken, 12 Dec 2026, d1) ----
		// Whether one at grid index i, open, breathes: out of the water, in it with air straight over it
		// (one's head out), or touching an air vent, over it or beside it (BreathOf). Under a ceiling, or
		// under more water, one doesn't.
		breathes(i) {
			let g = this.grid, mat = g.mat, sz = g.sz, z = i % sz, syz = g.sy*sz;
			if( !FluidOf[ mat[i] ] ) return true;
			if( z > 0 && BreathOf[ mat[i-1] ] ) return true;
			let y = Math.floor( i/sz ) % g.sy, x = Math.floor( i/syz );
			if( ( x > 0 && BreathOf[ mat[i-syz] ] ) || ( x+1 < g.sx && BreathOf[ mat[i+syz] ] ) || ( y > 0 && BreathOf[ mat[i-sz] ] ) || ( y+1 < g.sy && BreathOf[ mat[i+sz] ] ) ) return true;
			if( z == this.grid.sz-1 ) return false;	// the grid's top: void over it
			let up = mat[i+1];
			return !FluidOf[up] && !SolidOf[up];
		}
		// The s one takes to swim a step (dx,dy,dz: one of the six) from the water at grid index i: one's swim
		// with its current (BlockGrid.flow, js/river.js: its way in 16ths of a turn, its strength, or falling)
		// added along the step (js/body.js: "additive"); Infinity where it can't be swum: up a fall, or
		// against a current as strong as one's swim.
		swimTime(i,dx,dy,dz) {
			let flow = this.grid.flow[i];
			if( dz ) return dz > 0 && ( flow & 128 ) ? Infinity : 1/Breath.swim;
			if( !flow || ( flow & 128 ) ) return 1/Breath.swim;
			let v = Breath.swim + ( dx*FlowCos[ flow & 15 ] + dy*FlowSin[ flow & 15 ] ) * ( ( flow >> 4 ) & 7 ) * Breath.currentStep;
			return v > 0.05 ? 1/v : Infinity;
		}
		// this.need: by grid index, the fewest s of breath one needs from there to air, swimming with and
		// against the currents (swimTime) through water one doesn't breathe in (breathes): Infinity where no
		// air is reached, 0 everywhere else. A Dijkstra out from the air, once each reach and each pocket
		// (the grid changes between them), on arrays kept: none made per place.
		buildNeed() {
			let g = this.grid, mat = g.mat, n = mat.length, sz = g.sz, syz = g.sy*g.sz;
			let need = this.need && this.need.length == n ? this.need.fill(0) : ( this.need = new Float32Array(n) );
			let heap = this.heap || ( this.heap = new BreathHeap() );
			heap.clear();
			let wet = this.wetList || ( this.wetList = [] );
			wet.length = 0;
			for( let i=0 ; i<n ; ++i ) if( FluidOf[ mat[i] ] && !this.breathes(i) ) { need[i] = Infinity; wet.push(i); }
			let open = (j) => !SolidOf[ mat[j] ];
			// From each place of such water, a step to air: its need is that step.
			for( let i of wet ) {
				let z = i % sz, y = Math.floor( i/sz ) % g.sy, x = Math.floor( i/syz ), best = Infinity;
				for( let k=0 ; k<6 ; ++k ) {
					let dx = Six[k][0], dy = Six[k][1], dz = Six[k][2];
					if( x+dx < 0 || x+dx >= g.sx || y+dy < 0 || y+dy >= g.sy || z+dz < 0 || z+dz >= sz ) continue;
					let j = i + dx*syz + dy*sz + dz;
					if( !open(j) || need[j] > 0 ) continue;	// rock, or water one doesn't breathe in
					best = Math.min( best, this.swimTime( i, dx, dy, dz ) );
				}
				if( best < Infinity ) { need[i] = best; heap.push( i, need[i] ); }	// its key as stored (a float32), so the pop below finds it current
			}
			// Then back from each, through such water: one there swims a step to it first.
			while( heap.size ) {
				let d = heap.topKey(), i = heap.pop();
				if( d > need[i] ) continue;	// a later, shorter way already found
				let z = i % sz, y = Math.floor( i/sz ) % g.sy, x = Math.floor( i/syz );
				for( let k=0 ; k<6 ; ++k ) {
					let dx = Six[k][0], dy = Six[k][1], dz = Six[k][2];
					if( x+dx < 0 || x+dx >= g.sx || y+dy < 0 || y+dy >= g.sy || z+dz < 0 || z+dz >= sz ) continue;
					let j = i + dx*syz + dy*sz + dz;
					if( !( need[j] > d ) ) continue;	// not such water, or already as near
					let t = d + this.swimTime( j, -dx, -dy, -dz );
					if( t < need[j] ) { need[j] = t; heap.push( j, need[j] ); }
				}
			}
		}
		// Room for one's body, standing: open, two blocks, over solid (placing things, and a leap). On a
		// slab (half), the two blocks over its own.
		standable(x,y,z) {
			if( this.half(x,y,z) ) return !this.solid(x,y,z+1) && !this.solid(x,y,z+2);
			return !this.solid(x,y,z) && !this.solid(x,y,z+1) && this.solid(x,y,z-1) && !this.half(x,y,z-1);
		}
		// A place one is in on foot: open over solid, a block, for the body crawls (Ken, 2 Dec 2026).
		// On a slab, in the slab's own block, the block over it open: one is half a block up, and a
		// crawl (0.9) reaches into the block over (r14). Over a slab is no place: one is on it, below.
		rests(x,y,z) {
			if( this.half(x,y,z) ) return !this.solid(x,y,z+1);
			return !this.solid(x,y,z) && this.solid(x,y,z-1) && !this.half(x,y,z-1);
		}
		climbable(x,y,z) {
			let m = this.grid.get(x,y,z);
			return m == Mat.CLIMB || m == Mat.CLIMB_GLOW || m == Mat.CALCITE;
		}
		stepsFrom(x,y,z,out) {
			let bottom = this.grid.z0;	// one drops any height (nothing hurts yet)
			// In a ladder or vine (RungWay) one climbs it as climbable rock (js/body.js, onWall): up its
			// column a block, onto its next block or into the block over its top, and along it onto
			// the same beside. Over its top, one steps off onto a place to stand on any side
			// (js/body.js, overTop); one drops down it like any column (below).
			let g = this.grid, way = RungWay[ g.get(x,y,z) ];
			if( way ) {
				if( !this.solid(x,y,z+1) ) out.push( x, y, z+1 );
				for( let c of Compass ) if( RungWay[ g.get(x+c.x,y+c.y,z) ] === way ) out.push( x+c.x, y+c.y, z );
			}
			else if( RungWay[ g.get(x,y,z-1) ] && !this.solid(x,y,z) ) {
				for( let c of Compass ) if( this.rests(x+c.x,y+c.y,z) ) out.push( x+c.x, y+c.y, z );
			}
			let beside = false;
			for( let c of Compass ) {
				if( !this.climbable(x+c.x,y+c.y,z) ) continue;
				beside = true;
				if( !this.solid(x,y,z+1) && this.climbable(x+c.x,y+c.y,z+1) ) out.push( x, y, z+1 );
				else if( !this.solid(x,y,z+1) && this.rests(x+c.x,y+c.y,z+1) ) out.push( x+c.x, y+c.y, z+1 );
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
			// A drop ends in water at its top, where one falls in (as out of the water, swim), and swims on
			// from there with a breath: never on the bottom under it, a breath's swim down unspent (reach).
			if( !this.rests(x,y,z) ) {
				for( let nz=z-1 ; nz>=bottom ; --nz ) {
					if( this.rests(x,y,nz) || FluidOf[ g.get(x,y,nz) ] ) { out.push( x, y, nz ); break; }	// a slab's place first: it is solid too
					if( this.solid(x,y,nz) ) break;
				}
				return;
			}
			// Walking, in half blocks (half): from feet at H, into the column beside. What's in its way
			// there, in the two halves a crawl fills, it steps up onto, two halves at most, with room
			// on it and over where one is for the crawl at that height (js/body.js, tryStepUp); with
			// nothing in the way, one walks in and drops to whatever is under, any height. With whole
			// blocks only, this is a step up a block with a block of headroom, or a drop, as before.
			let H = this.feetHalf(x,y,z);
			for( let c of Compass ) {
				let nx = x+c.x, ny = y+c.y;
				let lo = this.solidHalf(nx,ny,H), hi = this.solidHalf(nx,ny,H+1);
				if( lo || hi ) {
					let T = hi ? H+2 : H+1;	// the top of what's in the way
					if( this.solidHalf(nx,ny,T) || this.solidHalf(nx,ny,T+1) ) continue;	// a wall, or no room on it
					if( this.solidHalf(x,y,T) || this.solidHalf(x,y,T+1) ) continue;	// no room to rise here
					out.push( nx, ny, T >> 1 );
					continue;
				}
				if( FluidOf[ g.get( nx, ny, H >> 1 ) ] ) { out.push( nx, ny, H >> 1 ); continue; }	// into water at one's level
				for( let h=H-1 ; h>=2*bottom ; --h ) {
					if( this.solidHalf(nx,ny,h) ) { out.push( nx, ny, (h+1) >> 1 ); break; }
					if( !( h & 1 ) && FluidOf[ g.get( nx, ny, h >> 1 ) ] ) { out.push( nx, ny, h >> 1 ); break; }	// into water, at its top (above)
				}
			}
			// A leap (js/play.js, LeapReach 4): over a gap of one to three blocks of air, to a place to
			// stand level or a block down (not in water: one swims there, its breath counted, reach), with headroom all the way (the arc rises 1.28): from a place
			// one stands, not one crawls (standable). Whole blocks only: from no slab, onto none (r14).
			if( !this.solid(x,y,z+1) && !this.solid(x,y,z+2) && !this.half(x,y,z) ) {
				for( let c of Compass ) {
					for( let k=1 ; k<=3 ; ++k ) {
						let gx = x+k*c.x, gy = y+k*c.y;
						if( this.solid(gx,gy,z) || this.solid(gx,gy,z+1) || this.solid(gx,gy,z+2) || this.standable(gx,gy,z) ) break;
						let lx = gx+c.x, ly = gy+c.y;
						if( this.standable(lx,ly,z) && !this.half(lx,ly,z) && !this.solid(lx,ly,z+2) && !FluidOf[ g.get(lx,ly,z) ] ) { out.push( lx, ly, z ); break; }
						if( this.standable(lx,ly,z-1) && !this.half(lx,ly,z-1) && !this.solid(lx,ly,z+1) && !FluidOf[ g.get(lx,ly,z-1) ] ) { out.push( lx, ly, z-1 ); break; }
					}
				}
			}
		}
		// Where walking reaches from a place: seen (1 by grid index where reached), list (their
		// indices, in the order reached), and edges (each step taken from a place reached, as from
		// and to indices in pairs, for reachBack). Steps out of the grid (only through a leak, which
		// check reports) are counted in outside, not taken. Under water it counts one's breath as it
		// goes (Breath; Ken, 12 Dec 2026, d1: "an adaptive walker through water"), still and running
		// water alike: by each place of water one doesn't breathe in (breathes), the most breath one has
		// left on getting there (left), from a breath of Breath.walk of one at the last air; a step into
		// such water only while what's left is what one needs back to air from there (need) or more, so
		// a dead end's far end is reached only with breath to swim out again. A better breath to a
		// place walks on from it again.
		reach(from) {
			let g = this.grid, size = g.mat.length;
			this.buildNeed();
			let need = this.need, budget = Breath.seconds*Breath.walk;
			let left = this.left && this.left.length == size ? this.left.fill(0) : ( this.left = new Float32Array(size) );
			let seen = new Uint8Array(size), list = [], edges = [], outside = 0;
			let s = g.index( from[0], from[1], from[2] );
			seen[s] = 1;
			list.push(s);
			let queue = [ from[0], from[1], from[2] ];	// x, y, z in threes
			while( queue.length ) {
				let cz = queue.pop(), cy = queue.pop(), cx = queue.pop(), ci = g.index( cx, cy, cz );
				let breath = need[ci] > 0 ? left[ci] : budget;
				let n = this.steps( cx, cy, cz ), out = this.out;
				for( let k=0 ; k<3*n ; k+=3 ) {
					let nx = out[k], ny = out[k+1], nz = out[k+2];
					if( !g.has( nx, ny, nz ) ) { outside += 1; continue; }
					let ni = g.index( nx, ny, nz );
					if( need[ni] > 0 ) {
						// Into water one doesn't breathe in: a step a block, or up a block and along one (onto a step
						// under the water), swum by its current (swimTime), or out of the air at one's swim. Nothing
						// else gets there: one falls into water at its top, where one breathes (stepsFrom).
						let dx = nx-cx, dy = ny-cy, dz = nz-cz, along = Math.abs(dx) + Math.abs(dy);
						if( along > 1 || Math.abs(dz) > 1 || along + Math.abs(dz) == 0 ) throw new Error( 'Carving.reach: a step from ('+bk(cx,cy,cz)+') lands in water under ('+bk(nx,ny,nz)+'), farther than a block along and one up or down: its breath can\'t be counted (steps)' );
						let swum = !FluidOf[ g.mat[ci] ] ? ( along + Math.abs(dz) )/Breath.swim : ( dz ? this.swimTime( ci, 0, 0, dz ) : 0 ) + ( along ? this.swimTime( ci, dx, dy, 0 ) : 0 );
						let arrive = breath - swum;
						if( arrive < need[ni] ) continue;	// beyond one's breath: from there, one wouldn't get back to air
						edges.push( ci, ni );
						if( seen[ni] && arrive <= left[ni] + 1e-4 ) continue;
						left[ni] = arrive;
						if( !seen[ni] ) { seen[ni] = 1; list.push(ni); }
						queue.push( nx, ny, nz );
						continue;
					}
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
		// waypoint (each main room, the entry's blue teleporter to town, the way home's room and teleporter, home, both
		// ends of every hall); every Notable is
		// within a tap of somewhere one walks to and back from; and nowhere one walks to is a trap (but
		// the way to town, which one leaves the dungeon by).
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
			// What the game asks of the blocks as it loads, which the walk doesn't: a place to stand in
			// every room (standIn: js/overview.js, and keyItems' tools, js/play.js). Each throws if there
			// is none, and the game can't load: a problem here (sewer 74: the river took spur room S0's
			// path, and its test passed while the game crashed).
			for( let id of Object.keys( this.layout.rooms ).sort() ) {
				try { this.standIn( this.layout.rooms[id] ); }
				catch( e ) { problems.push( e.message ); }
			}
			try { this.keyItems(); }
			catch( e ) { if( !problems.includes( e.message ) ) problems.push( e.message ); }	// its tools stand in a room (standIn), said once
			walk = walk || this.walkAll();
			this.walked = walk;	// kept: the entities' map of where one can go (js/entities.js, Nav)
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
				if( g.mat[i] == Mat.TELEPORT_TOWN ) continue;	// the way to town (cutTownDoor): one leaves the dungeon by it, and needs no way back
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
			let built = this.roomPieces ? this.roomAt(x,y,z) : null;	// a Massive's carving has no rooms (js/massive.js has its own whose)
			if( built ) return 'in '+built.room.id;
			if( this.pull ) {
				let was = this.pull.back(x,y);
				if( !was ) return 'in the chasm';
				[x,y] = was;
			}
			// The space the layout put there (its rooms' cells and halls' units, in blocks: BluDungeon.spaceAt).
			let sp = this.layout.spaceAt( x, y, z );
			if( sp ) return 'in '+sp.owner;
			// A hall piece's own blocks past its units (js/hall.js): a pit under its floor, a stub, an alcove.
			for( let id in this.hallPieces ) {
				let p = this.hallPieces[id].piece, a = p.at, lx = x-a.x, ly = y-a.y, lz = z-a.z;
				if( lx >= 0 && ly >= 0 && lz >= 0 && lx < p.w && ly < p.d && lz < p.h && p.mat[ (lx*p.d + ly)*p.h + lz ] != Mat.VOID ) return 'in '+id+'\'s piece';
			}
			return 'in no room or hall';
		}

		text() {
			let meta = '\n  '+( this.rift ? this.rift.text() : 'chasm: none' )+'\n  '+( this.river ? this.river.text() : 'river: none' )+( this.leftOut ? '\n  '+this.leftOut : '' );
			if( this.problems ) return this.problems+meta;
			let g = this.grid, c = this.checked;
			return 'blocks: '+g.sx+'×'+g.sy+'×'+g.sz+', '+c.open+' open, '+this.sealed+' sealing them, lights '+this.lights.map( (n,i) => n ? n+' '+LightName[i] : '' ).filter( t => t ).join(', ')+(this.lightsOut ? ', '+this.lightsOut+' gone out' : '')+(this.floorVents ? ', '+this.floorVents+' vents at squeezes' : '')+(this.lightsCutAway ? ', '+this.lightsCutAway+' gone with their walls' : '')+(this.lightsThinned && this.lightsThinned.length ? ', '+this.lightsThinned.length+' taken by the lighting pass' : '')+(this.posts+this.postsLeft ? ', timber sets\' posts '+this.posts+' in the walls'+(this.postsLeft ? ', '+this.postsLeft+' left out where the wall was a space or built' : '') : '')+', '+this.niches.length+' niches'+(this.unlit.length ? ' ('+this.unlit.length+' with no place: '+this.unlit.slice(0,3).join('; ')+(this.unlit.length>3?'; …':'')+')' : '')+', '+this.ms+' ms\n'+
				'  '+Traps.text( this.trapSites )+'\n'+
				'  '+this.oilText()+'\n'+
				'  '+Decor.text( this.decor )+'\n'+
				'  '+Decor.text( this.classical, 'classical' )+'\n'+
				'  '+this.doorsText()+'\n'+
				'  checked: sealed, no leak; walking from the entry reaches every room, '+this.townDoor.room+'\'s blue teleporter to town, '+this.home.room+'\'s teleporter and home by it, both ends of every hall ('+c.waypoints+' waypoints, '+c.reached+' places walked to), and within a tap of all '+c.notables+' Notables; one can walk back from every place but the way to town'+(c.chasms ? ', climbing out of chasms' : '')+( this.river ? ', swimming the river with its current' : '' )+meta;
		}

		// The overview's cut (Ken, 29 Nov 2026: every room and hall cut in half, to see what it looks
		// like): a solid block goes if it touches open space at or above that space's cut height.
		// With top, every space whose floor is above that height goes whole, with all it touches, so the spaces
		// under it show (a space under another is otherwise hidden by the upper one's floor).
		cutAway(top) {
			let g = this.grid;
			let gone = new Uint8Array( g.mat.length );
			g.forEach( (x,y,z,m,i) => {
				if( !isOpen(m) ) return;
				let hide = top !== undefined && g.floor[i] > top;
				if( hide ) gone[i] = 1;	// a torch in it goes too
				else if( z+1 < g.cut[i] ) return;
				if( z >= g.cut[i] && MouldingOf[m] ) gone[i] = 1;	// moulding goes with the wall it's on, cut at its height
				for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
					let nx = x+dx, ny = y+dy, nz = z+dz;
					if( (!hide && nz < g.cut[i]) || !g.has(nx,ny,nz) ) continue;
					let n = g.index(nx,ny,nz);
					if( !isOpen(g.mat[n]) && g.mat[n] != Mat.VOID ) gone[n] = 1;
				}
			} );
			return gone;
		}

		// The floors the spaces stand on, lowest and highest, in blocks.
		floors() {
			let lo = Infinity, hi = -Infinity;
			for( let id in this.layout.rooms ) { let z = this.layout.rooms[id].feet; lo = Math.min(lo,z); hi = Math.max(hi,z); }
			for( let id in this.layout.halls ) for( let p of this.layout.halls[id].line ) { lo = Math.min(lo,p.feet); hi = Math.max(hi,p.feet); }
			return [lo,hi];
		}

		// Half steps (Ken, 3 Dec 2026, r14: "real half-height blocks, so ramps and stairs can rise half
		// a block at a time and feel smooth underfoot"). A stair's step is already a half step and a
		// whole one: its block's two halves are real (js/dataBlocks.js, Stairs; js/body.js, meets). A
		// lone step, a rise of a block with no stair in it (stepFacing: -1; a ramp's that climbs a
		// block a unit, a platform's edge), gets a slab before it on each lower side: half a block,
		// then half again. Only on plain floor (FLOOR or STEP under it) with open air on it and two
		// blocks over (standing room on the slab, so no headroom lost), so nothing placed there is
		// covered. After the decor, before the spawn and the walk check, which walks it.
		halfSteps() {
			let g = this.grid, O = Mat.OPEN;
			this.slabs = 0;
			g.forEach( (x,y,z,m) => {
				if( m != Mat.STEP || this.stepFacing(x,y,z) >= 0 ) return;
				if( g.get(x,y,z+1) != O ) return;	// not the top of its column: no tread on it
				for( let c of Compass ) {
					let lx = x+c.x, ly = y+c.y, under = g.get(lx,ly,z-1);
					if( under != Mat.FLOOR && under != Mat.STEP ) continue;
					// Never on a stair's tread: it would lift that step half a block out of its flight
					// (a district's parallel stair turning onto its district at its top: js/roomDistricts.js).
					if( under == Mat.STEP && this.stepFacing(lx,ly,z-1) >= 0 ) continue;
					if( g.get(lx,ly,z) != O || g.get(lx,ly,z+1) != O || g.get(lx,ly,z+2) != O ) continue;
					g.set( lx, ly, z, Mat.SLAB );
					this.slabs += 1;
				}
			} );
		}

		// The way up the stair the STEP at x,y,z is in (Ken, 3 Dec 2026, r13: "make stairs look like
		// stairs"), a Compass index, or -1 where it has no clear one. Read from the steps themselves, as
		// carved, so it holds wherever steps are made (rooms', halls', the Massive's and bluHall's stairs,
		// and any to come) and however their pieces were turned. Way c is up when the tread the other
		// way is lower (not rock at z), the tread that way is a block higher (rock at z+1, not rock over
		// it) or level with this step's top (a landing, or a tread two deep: rock at z, not over it), and
		// another step on that line within two blocks, a block up or down, makes it a stair. A lone step,
		// a platform's edge, a corner rising two ways: -1, a plain block. Only the drawing reads it (toWorld).
		stepFacing(x,y,z) {
			let g = this.grid, way = -1;
			for( let c=0 ; c<4 ; ++c ) {
				let C = Compass[c], ux = x+C.x, uy = y+C.y, dx = x-C.x, dy = y-C.y;
				if( StairRockOf[ g.get(dx,dy,z) ] ) continue;	// no lower tread
				let higher = StairRockOf[ g.get(ux,uy,z+1) ] && !StairRockOf[ g.get(ux,uy,z+2) ];
				let level = StairRockOf[ g.get(ux,uy,z) ] && !StairRockOf[ g.get(ux,uy,z+1) ];
				if( !higher && !level ) continue;
				let S = Mat.STEP;
				if( g.get(ux,uy,z+1) != S && g.get(ux+C.x,uy+C.y,z+1) != S && g.get(dx,dy,z-1) != S && g.get(dx-C.x,dy-C.y,z-1) != S ) continue;	// a lone step
				if( way >= 0 ) return -1;	// up two ways
				way = c;
			}
			return way;
		}

		// Writes the blocks into the game's World (js/world.js), the grid's corner at world 0,0,0;
		// with cut, the overview's cut-away copy, showing no space whose floor is above top (blocks) if it's given.
		// Each material's block comes from the palette.
		// The side a light on a wall at grid block x,y,z faces (js/dataPieces.js, Sides: FRONT faces y-),
		// its back to its wall: of the four blocks beside it, the structure or rock first (WallTier), else
		// anything solid; among the best, the first round from a side picked by its place, so a corner's
		// light hangs on either of its walls. With nothing beside it, the way its wall was where that wall was
		// taken off (wallsGone: a room standing open, js/standingRoom.js; Ken, 12 Dec 2026: "just put the sconce
		// there ... in midair"); else null, nothing to hang on.
		wallSide(x,y,z) {
			let g = this.grid, start = hash100(x,y,z) % 4, best = null, tier = 3;
			for( let k=0 ; k<4 ; ++k ) {
				let C = Compass[(start+k)%4], t = WallTier[ g.get( x+C.x, y+C.y, z ) ];
				if( t < tier ) { tier = t; best = C; }
			}
			if( !best && this.wallsGone ) best = this.wallsGone.get( bk(x,y,z) ) || null;	// genuinely optional: only an area with rooms standing open has any
			return best ? pieceSideFacing( -best.x, -best.y ) : null;
		}
		// Each light on a wall with no wall left beside it (wallSide) goes: its wall was cut away (the
		// river's, the chasm's, an Organizer's cut). How many went.
		dropLightsCutAway() {
			let g = this.grid, mat = g.mat, gone = 0;
			for( let i=0 ; i<mat.length ; ++i ) {
				if( !WallLightOf[mat[i]] ) continue;
				let [x,y,z] = g.coords(i);
				if( !this.wallSide(x,y,z) ) { mat[i] = Mat.OPEN; ++gone; }
			}
			return gone;
		}
		// Each light on a cavern's own rock (WallLightOf: one standing on a wall, LightKinds; own, its cavern sites' own:
		// js/finish.js, SiteNames' cavern) in box [x0,y0,z0,x1,y1,z1) more than upTo blocks over the ground under it
		// (the first solid block down its column: the floor at its wall's foot) goes (Volume.wallLightsUpTo; Ken, 16 Dec
		// 2026: "it is more beautiful when there is not a bunch of lights up high"). A light on a building's or a room's
		// wall stands in the cavern too, but its wall isn't the cavern's rock: it stays. How many went.
		dropHighWallLights(box,own,upTo,id) {
			if( typeof own != 'function' ) throw new Error( 'Carving.dropHighWallLights: '+id+'\'s own is '+own+', not (x,y,z) => true where the cavern\'s own (Cavern.groundSites)' );
			if( !( Number.isInteger( upTo ) && upTo >= 0 ) ) throw new Error( 'Carving.dropHighWallLights: '+id+'\'s upTo is '+upTo+', not a whole number of blocks, 0 or more' );
			let g = this.grid, mat = g.mat, [ x0, y0, z0, x1, y1, z1 ] = box, gone = 0;
			for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) for( let z=z0 ; z<z1 ; ++z ) {
				if( !g.has(x,y,z) ) continue;	// the volume's box may reach past the grid: nothing is laid there
				let i = g.index(x,y,z);
				if( !WallLightOf[mat[i]] ) continue;
				if( !Compass.some( C => g.has( x+C.x, y+C.y, z ) && WallTier[ g.get( x+C.x, y+C.y, z ) ] == 1 && own( x+C.x, y+C.y, z ) ) ) continue;
				let f = z-1;
				while( g.has(x,y,f) && isOpen( g.get(x,y,f) ) ) --f;
				if( !g.has(x,y,f) ) throw new Error( 'Carving.dropHighWallLights: the '+MatName[mat[i]]+' at ('+bk(x,y,z)+') in '+id+' has open air under it to the grid\'s floor: no ground at its wall\'s foot' );
				if( z-f-1 > upTo ) { mat[i] = Mat.OPEN; ++gone; }
			}
			return gone;
		}
		// ---------- the features any area's data switches on (design.md, Kits, K5) ----------

		// A volume flooded (Volume.flood: { base, depth }; the Finish's flood step): every open block of its
		// box from its floor to the water's top (FloodTops: knee at its base, chest a block over, whole its
		// halls' highest top less one), one level for all of it, as water stands; then wherever water needs
		// more than half a pocket's breath to reach air (farthestUnder: the walk check's own measure, need,
		// with less of a breath), the farthest first, till none does: a pocket of air dug up into the ceiling,
		// or where none can rise (open water, however deep: a tall room's, a shaft's; rock not to be dug), an
		// air vent in the floor under it, or in a wall beside it (Ken, 12 Dec 2026: "air vent is good";
		// AIR_VENT, BreathOf). A pocket rises only through rock, never in a doorway (keep: its columns, and the
		// frames); a vent is only rock made a vent, never in a doorway's column. The water there before it counts too where it put it out
		// of reach (a river's groove in a room, under its water). Where water would stay too far from air,
		// neither to be had, it stands a block lower (FloodLower).
		// A river's tunnel through the rock (spared: its opened blocks, x, y, z in threes) keeps its own water and
		// air (js/river.js: its air over the water as it has it, its breath checked by the walk), unfilled.
		// halls: the kit's (Sites). { id, depth, top, box, pockets, vents, lowered, why }
		flood(vol,halls,keep,spared) {
			let f = vol.flood, g = this.grid, mat = g.mat;
			if( !f || !Number.isInteger( f.base ) || !( f.depth in FloodTops ) ) throw new Error( 'Carving.flood: volume '+vol.id+'\'s flood is '+JSON.stringify(f)+', not { base: a whole z, depth: '+Object.keys(FloodTops).join(' or ')+' } (design.md, Kits, K5)' );
			if( !vol.box ) throw new Error( 'Carving.flood: volume '+vol.id+' floods, but has no box to fill' );
			let [x0,y0,z0,x1,y1,z1] = vol.box, inBox = (x,y) => x >= x0 && x < x1 && y >= y0 && y < y1;
			if( !g.has(x0,y0,z0) || !g.has(x1-1,y1-1,z1-1) ) throw new Error( 'Carving.flood: volume '+vol.id+'\'s box '+JSON.stringify(vol.box)+' is not inside the grid' );
			let top = FloodTops[f.depth];
			if( top === null ) {
				let tops = [];
				for( let h of halls ) for( let col of h.run.cols ) if( inBox( col.x, col.y ) && col.feet >= z0 && col.feet < z1 ) tops.push( col.top );
				if( !tops.length ) throw new Error( 'Carving.flood: volume '+vol.id+' floods whole, to its halls\' tops, but no hall runs in it' );
				top = Math.max( ...tops ) - 1;
			}
			else top += f.base;
			if( !g.has( x0, y0, top+2 ) ) throw new Error( 'Carving.flood: volume '+vol.id+'\'s water would stand at '+top+', too near the grid\'s top for a pocket over it' );
			// Where water would be too far from air with no pocket to be had, it stands a block lower and tries
			// again, FloodLower times at most (kept: lowered, and why), the grid as it was each time.
			let was = { mat: mat.slice(), floor: g.floor.slice(), cut: g.cut.slice() }, why = [];
			this.buildNeed();
			let before = this.need.slice();	// how far from air the water there already was (farthestUnder)
			for( let lower=0 ; lower<=FloodLower ; ++lower ) {
				if( lower ) { mat.set( was.mat ); g.floor.set( was.floor ); g.cut.set( was.cut ); }
				let out = this.floodTo( vol, top-lower, keep, spared, before );
				if( !out.far ) return Object.assign( out, { id: vol.id, depth: f.depth, box: vol.box, lowered: lower, why: why } );
				why.push( 'at '+( top-lower )+', the water at ('+out.far+') needed more than half of '+Breath.flood+' of a breath (Breath.flood) to reach air, with no ceiling near it to raise nor rock under it for a vent' );
			}
			throw new Error( 'Carving.flood: volume '+vol.id+' can\'t flood: '+why.join('; ') );
		}
		// The water of flood (its volume vol) standing at top, its pockets and vents: { top, pockets, vents }, or
		// { far }: where water is still too far from air, neither to be had. before: need, before it (flood).
		floodTo(vol,top,keep,spared,before) {
			let g = this.grid, mat = g.mat, [x0,y0,z0,x1,y1] = vol.box, inBox = (x,y) => x >= x0 && x < x1 && y >= y0 && y < y1;
			let spare = new Uint8Array( mat.length );
			for( let k=0 ; k<spared.length ; k += 3 ) spare[ g.index( spared[k], spared[k+1], spared[k+2] ) ] = 1;
			// made: the water it let in (water there before, a pool, a sealed tank, is as it was: never far)
			let made = new Uint8Array( mat.length );
			for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) for( let z=z0 ; z<=top ; ++z ) { let j = g.index(x,y,z); if( mat[j] == Mat.OPEN && !spare[j] ) { mat[j] = Mat.WATER; made[j] = 1; } }
			let kept = new Set( keep.map( ([x,y]) => x+','+y ) );
			let rock = (m) => m == Mat.WALL || m == Mat.FLOOR || m == Mat.CEILING || m == Mat.VOID;
			let pockets = 0, vents = [], skipped = new Set();
			for( let t=0 ; ; ++t ) {
				if( t > 2000 ) throw new Error( 'Carving.floodTo: volume '+vol.id+' still has water too far from air after 2000 pockets' );
				let far = this.farthestUnder( vol.box, top, skipped, made, before );
				if( !far ) break;
				// The pocket: the ceiling of its column and those round it (3 by 3) raised to a block over the
				// water, its top air, where only rock is in the way; any void beside it made rock.
				let raised = [];
				for( let x=far[0]-1 ; x<=far[0]+1 ; ++x ) for( let y=far[1]-1 ; y<=far[1]+1 ; ++y ) {
					if( !inBox(x,y) || kept.has( x+','+y ) ) continue;
					let foot = null;
					for( let z=z0 ; z<=top && foot === null ; ++z ) if( mat[ g.index(x,y,z) ] == Mat.WATER ) foot = z;
					if( foot === null ) continue;
					let roof = foot;
					while( isOpen( mat[ g.index(x,y,roof) ] ) ) ++roof;
					if( roof > top+1 ) continue;
					// Up through rock to a block over the water, its ceiling put there; never through a doorway's
					// frame, something built, or into the space over it (a hole in a floor one falls into and can't
					// climb out of: there the water stands lower, flood).
					let clear = true;
					for( let z=roof ; z<=top+2 && clear ; ++z ) clear = rock( mat[ g.index(x,y,z) ] ) && !( this.frames && this.frames[ g.index(x,y,z) ] );
					if( !clear ) continue;
					let cut = Math.max( g.cut[ g.index(x,y,foot) ], top+2 );
					for( let z=roof ; z<=top+1 ; ++z ) { let j = g.index(x,y,z); mat[j] = z <= top ? Mat.WATER : Mat.OPEN; made[j] = 1; g.floor[j] = foot; g.cut[j] = cut; raised.push( [x,y,z] ); }
					mat[ g.index( x, y, top+2 ) ] = Mat.CEILING;
				}
				if( !raised.length ) {
					let at = this.ventAt( far, vol.box, kept );
					if( at ) { vents.push( at ); continue; }
					skipped.add( far[0]+','+far[1] );	// neither here: said below, if it stays far
					continue;
				}
				for( let [x,y,z] of raised ) for( let c of Compass ) if( g.get( x+c.x, y+c.y, z ) == Mat.VOID ) g.set( x+c.x, y+c.y, z, Mat.WALL );
				pockets += 1;
			}
			// Water still too far from air where no pocket could rise.
			let still = this.farthestUnder( vol.box, top, new Set(), made, before );
			return still ? { far: still } : { top: top, pockets: pockets, vents: vents };
		}
		// An air vent for the water at far, too far from air (flood, airRiver): in the floor under it, down through the
		// water to the rock under that; or, that had already (deep open water: a shaft's), in the rock of a wall beside it,
		// within box. Never in a column of kept ("x,y": the doorways'), a doorway's frame, or anything but rock. Its
		// place, made AIR_VENT, or null where there's none.
		ventAt(far,box,kept) {
			let g = this.grid, mat = g.mat, [x0,y0,z0,x1,y1] = box, [x,y] = far, z = far[2];
			let rock = (m) => m == Mat.WALL || m == Mat.FLOOR || m == Mat.CEILING || m == Mat.VOID;
			while( z > z0 && FluidOf[ mat[ g.index( x, y, z-1 ) ] ] ) --z;
			let ventable = (u,v,w) => { if( !g.has(u,v,w) ) return false; let j = g.index(u,v,w); return !kept.has( u+','+v ) && rock( mat[j] ) && !( this.frames && this.frames[j] ); };
			let at = ventable( x, y, z-1 ) ? [ x, y, z-1 ] : null;
			for( let c of Compass ) if( !at && x+c.x >= x0 && x+c.x < x1 && y+c.y >= y0 && y+c.y < y1 && ventable( x+c.x, y+c.y, far[2] ) ) at = [ x+c.x, y+c.y, far[2] ];
			if( at ) mat[ g.index( ...at ) ] = Mat.AIR_VENT;
			return at;
		}
		// Air for the river's water (Ken, 18 Dec 2026, o1): wherever its water needs more than half a pocket's breath
		// to reach air, by the walk check's own measure, currents and all (farthestUnder), the farthest first, an air
		// vent (ventAt), as a flood has where no pocket can rise, till none does. The river spaces its own pockets for
		// still water (js/river.js, PocketEvery); against its current a stretch between them could take more than a
		// breath (sewer 3 and cave 9: 9 s, their river's end never reached). Where none can be had, it stays far, and
		// the walk check says so. river: its cut (js/river.js: opened, x, y, z in threes); keep: the doorways' columns.
		// The vents, [x,y,z] each.
		airRiver(river,keep) {
			let g = this.grid, mat = g.mat, o = river.opened;
			if( !o || !o.length ) throw new Error( 'Carving.airRiver: the river has no opened blocks (js/river.js, opened)' );
			let made = new Uint8Array( mat.length ), box = [ Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity ];
			for( let k=0 ; k<o.length ; k += 3 ) {
				let i = g.index( o[k], o[k+1], o[k+2] );
				if( FluidOf[ mat[i] ] ) made[i] = 1;
				for( let a=0 ; a<3 ; ++a ) { box[a] = Math.min( box[a], o[k+a] ); box[a+3] = Math.max( box[a+3], o[k+a]+1 ); }
			}
			let before = new Float32Array( mat.length ).fill( Infinity );	// the river's water is all its own: none was near air before it
			let kept = new Set( keep.map( ([x,y]) => x+','+y ) ), skipped = new Set(), vents = [];
			for( let t=0 ; ; ++t ) {
				if( t > 500 ) throw new Error( 'Carving.airRiver: the river\'s water still too far from air after 500 vents' );
				let far = this.farthestUnder( box, box[5]-1, skipped, made, before );
				if( !far ) break;
				let at = this.ventAt( far, box, kept );
				if( at ) vents.push( at );
				else skipped.add( far[0]+','+far[1] );
			}
			return vents;
		}
		// The place of box's water, of the water made (made, by grid index) and the water there before that
		// was near enough air then (before: need then) but may not be now, up to top and not in a column of
		// skip ("x,y"), that needs the most breath to reach air from (need), if more than half a pocket's
		// breath (Breath.flood of one): [x,y,z], or null. The one water check's measure, as the walk's
		// (flood). Half, so no swim from air to air is more than a pocket's breath (each place of it is
		// within half of one or the other: Ken, 12 Dec 2026, "15 blocks is your air pocket distance"), and
		// into a dead end and out again none either ("the half way turn around"). In water open to the air
		// straight over it (a tall room's, a shaft's), only its bottom counts, where one stands and what
		// lies there lies: the water between, however deep, one only swims down through.
		farthestUnder(box,top,skip,made,before) {
			let g = this.grid, mat = g.mat, [x0,y0,z0,x1,y1] = box;
			this.buildNeed();
			let need = this.need, half = Breath.seconds*Breath.flood/2, far = null, most = half;
			for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) {
				if( skip.has( x+','+y ) ) continue;
				let open = false;	// down the column: water with nothing but water between it and air over it
				for( let z=top+1 ; z>=z0 ; --z ) {
					let i = g.index(x,y,z), m = mat[i];
					if( !FluidOf[m] ) { open = !SolidOf[m]; continue; }
					if( z > top || ( open && !SolidOf[ mat[i-1] ] ) ) continue;
					if( need[i] > most && ( made[i] || before[i] <= half ) ) { most = need[i]; far = [x,y,z]; }
				}
			}
			return far;
		}
		// A lift (Ken, 10 Dec 2026: "a lift that brings us down a one by one or two by two shaft"; a connector
		// of kind lift, its site { cols: [[x,y]...], stops: [{ feet, call: [x,y,z] }], top, speed }): its
		// shaft open from a block under its lowest stop (where its deck rests) to top (its highest landing's
		// ceiling), its floor and its roof; a call button at each stop (Ken, 11 Dec 2026: "a button adjacent
		// to the left that calls the lift to you"); water in it up to the highest flood it stands in (floods:
		// the flood step's). this.lift, for the game (js/play.js, liftFrame): its columns, each stop's feet,
		// and its speed in blocks a second.
		cutLift(site,floods) {
			let g = this.grid, mat = g.mat;
			for( let f of [ 'cols', 'stops', 'top', 'speed' ] ) if( site[f] === undefined ) throw new Error( 'Carving.cutLift: its site has no '+f+' (design.md, Kits, K5)' );
			let bottom = Math.min( ...site.stops.map( s => s.feet ) ) - 1, top = site.top;
			for( let [u,v] of site.cols ) for( let z=bottom-1 ; z<=top ; ++z ) {
				let m = g.get(u,v,z);
				if( m != Mat.WALL && m != Mat.FLOOR && m != Mat.CEILING && m != Mat.VOID ) throw new Error( 'Carving.cutLift: its shaft at ('+bk(u,v,z)+') meets '+MatName[m]+' '+this.whose(u,v,z)+': its organizer keeps the shaft clear of all else' );
			}
			for( let [u,v] of site.cols ) {
				for( let z=bottom ; z<top ; ++z ) { let j = g.index(u,v,z); mat[j] = Mat.OPEN; g.floor[j] = bottom; g.cut[j] = top; }
				mat[ g.index( u, v, bottom-1 ) ] = Mat.FLOOR;
				mat[ g.index( u, v, top ) ] = Mat.CEILING;
			}
			for( let s of site.stops ) mat[ g.index( ...s.call ) ] = Mat.LIFT_CALL;
			let inBox = (f) => site.cols.every( ([u,v]) => u >= f.box[0] && u < f.box[3] && v >= f.box[1] && v < f.box[4] ) && f.top >= bottom;
			let wet = floods.filter( inBox ).map( f => f.top );
			let wt = wet.length ? Math.max( ...wet ) : null;	// null: it stands in no flood
			if( wt !== null ) for( let [u,v] of site.cols ) for( let z=bottom ; z<=wt && z<top ; ++z ) mat[ g.index(u,v,z) ] = Mat.WATER;
			this.lift = { cols: site.cols, stops: site.stops.map( s => s.feet ), speed: site.speed, wet: wt };
		}
		// Sealed chambers of water and of gas behind rock (Ken, 10 Dec 2026: "mines need gas chambers and water
		// chambers one can accidentally bust into"; StoryPlans' chambers: { kinds: { water: [lo,hi], gas:
		// [lo,hi] }, size: { w, d, h }, rock, halls }): for every so many halls (halls) of the kit's, so many of
		// each kind, each a box behind rock blocks of a hall's wall, with rock all round it a block thick (none
		// of it open, nor the grid's edge, nor another chamber; void there made rock). One breaks into one by
		// digging (js/play.js, dig: any area's plain blocks, js/dataBlocks.js, DigKinds). A gas
		// chamber is air full of marsh gas, a seep in its floor keeping it full (js/gas.js, pockets): broken
		// into, it spills out at the hole, and a flame there sets it off. Breaking into water does nothing yet
		// (Ken: "we will make full water flowing later"). this.chambers; this.gasPockets, for the gas.
		sealChambers(spec,halls,r) {
			for( let f of [ 'kinds', 'size', 'rock', 'halls' ] ) if( spec[f] === undefined ) throw new Error( 'Carving.sealChambers: its plan\'s chambers have no '+f+' (design.md, Kits, K5)' );
			let g = this.grid, mat = g.mat, roll = ([lo,hi]) => r.intRange( lo, hi+1 );
			let inside = (x,y,z) => x > g.x0 && y > g.y0 && z > g.z0 && x < g.x0+g.sx-1 && y < g.y0+g.sy-1 && z < g.z0+g.sz-1;
			let rock = (m) => m == Mat.WALL || m == Mat.VOID;
			this.chambers = [];
			let turns = halls.length ? Math.ceil( halls.length / spec.halls ) : 0;
			for( let k=0 ; k<turns ; ++k ) for( let kind in spec.kinds ) {
				let want = roll( spec.kinds[kind] );
				for( let n=0, t=0 ; n<want && t<60 ; ++t ) {
					let hall = halls[ r.intRange( 0, halls.length ) ], cols = hall.run.cols, last = Math.max( ...cols.map( q => q.i ) );
					let col = cols[ r.intRange( 0, cols.length ) ];
					if( col.i < 1 || col.i >= last ) continue;
					let d = Compass[ r.intRange( 0, 4 ) ], f = col.feet, x = col.x, y = col.y, s = 0;
					while( s < ChamberWalk && isOpen( g.get( x, y, f ) ) ) { x += d.x; y += d.y; ++s; }
					if( s == ChamberWalk ) continue;
					// x,y: the hall's wall; the chamber's near face spec.rock blocks past it, its width along the wall.
					let w = roll( spec.size.w ), dd = roll( spec.size.d ), h = roll( spec.size.h ), cells = [];
					let nx = x + d.x*spec.rock, ny = y + d.y*spec.rock;
					for( let a=-(w>>1) ; a<w-(w>>1) ; ++a ) for( let b=0 ; b<dd ; ++b ) cells.push( [ nx + d.x*b + d.y*a, ny + d.y*b - d.x*a ] );
					let ok = cells.every( ([u,v]) => {
						for( let du=-1 ; du<=1 ; ++du ) for( let dv=-1 ; dv<=1 ; ++dv ) for( let z=f-1 ; z<=f+h ; ++z ) if( !inside( u+du, v+dv, z ) || !rock( g.get( u+du, v+dv, z ) ) ) return false;
						return true;
					} );
					if( !ok ) continue;
					for( let [u,v] of cells ) for( let du=-1 ; du<=1 ; ++du ) for( let dv=-1 ; dv<=1 ; ++dv ) for( let z=f-1 ; z<=f+h ; ++z ) if( g.get( u+du, v+dv, z ) == Mat.VOID ) g.set( u+du, v+dv, z, Mat.WALL );
					for( let [u,v] of cells ) for( let z=f ; z<f+h ; ++z ) { let j = g.index(u,v,z); mat[j] = kind == 'water' ? Mat.WATER : Mat.OPEN; g.floor[j] = f; g.cut[j] = f+h; }
					if( kind == 'gas' ) for( let [u,v] of cells ) { mat[ g.index( u, v, f-1 ) ] = Mat.FLOOR; mat[ g.index( u, v, f+h ) ] = Mat.CEILING; }
					this.chambers.push( { kind: kind, hall: hall.id, at: [ nx, ny, f ], size: [ w, dd, h ], cells: cells, feet: f, top: f+h-1 } );
					n += 1;
				}
			}
			// Each gas chamber's columns, grid x,y and feet and top z (inclusive), and its seep, in its floor's middle.
			this.gasPockets = this.chambers.filter( k => k.kind == 'gas' ).map( (k,n) => ({ id: 'gas chamber '+n, cols: k.cells.map( ([u,v]) => [ u, v, k.feet, k.top ] ), seep: [ k.cells[ k.cells.length >> 1 ][0], k.cells[ k.cells.length >> 1 ][1], k.feet ] }) );
		}
		// Gouges in a cavern's walls (Gouges, js/cavern.js; Ken, 16 Dec 2026: "town caverns now get four gouges in their walls
		// suitable for roosts ... all have vines running up to them"): spec, the cavern volume's row; cavern, its sites (SiteNames'
		// cavern: own, columns); r, the area's roll for them. Each a box dug level into the cavern's own rock (WALL, or VOID
		// hollowed), from a ground column beside the wall: its mouth along the wall, wide, its depth into it, deep, tall high, its
		// floor over blocks above that column's ground, with rock round it a block thick (VOID there made WALL; none of it open)
		// but its mouth, which opens on the cavern's air across its whole width; a vine (VINE_*) up the wall under its mouth's
		// middle from the ground to its lip, where one steps off into it. Columns are tried in the roll's order, the highest
		// floor that fits first; one apart blocks or more from another's middle; its light (spec.light, a class: Carving.light)
		// on the floor in its back corner. Fewer than n found is a loud error.
		// [{ id, at: [x,y,feet] (its floor's middle, a block in), feet, face (the Compass step into the rock), cells: [[x,y]],
		// size: [ wide, deep, tall ], vine: [x,y,lo,hi] }], grid blocks.
		gouge(spec,cavern,r,id) {
			for( let f of [ 'n', 'deep', 'wide', 'tall', 'over', 'apart', 'light' ] ) if( spec[f] === undefined ) throw new Error( 'Carving.gouge: '+id+'\'s gouges have no '+f+' (Gouges, js/cavern.js)' );
			if( !( spec.wide[1] > spec.deep[0] ) ) throw new Error( 'Carving.gouge: '+id+'\'s gouges are never wider than deep (wide '+spec.wide+', deep '+spec.deep+')' );
			let g = this.grid, mat = g.mat, own = cavern.own, roll = ([lo,hi]) => r.intRange( lo, hi+1 );
			let rock = (x,y,z) => g.has(x,y,z) && ( g.get(x,y,z) == Mat.WALL || g.get(x,y,z) == Mat.VOID ) && own( x, y, z ) && !this.frames[ g.index(x,y,z) ];
			let air = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == Mat.OPEN && !this.frames[ g.index(x,y,z) ];
			let cols = cavern.columns.slice();
			for( let i=cols.length-1 ; i>0 ; --i ) { let j = r.intRange( 0, i+1 ), t = cols[i]; cols[i] = cols[j]; cols[j] = t; }
			let out = [];
			// The gouge at col, its mouth facing back along d, its floor at f, w wide and dd deep; its cells, or null where it doesn't fit.
			let fits = (col,d,f,w,dd,h) => {
				let px = -d.y, py = d.x, lo = -(w>>1), cells = [];
				let at = (a,b) => [ col.x + px*a + d.x*b, col.y + py*a + d.y*b ];
				for( let a=lo ; a<lo+w ; ++a ) {
					let [ox,oy] = at( a, 0 );
					for( let z=f ; z<f+h ; ++z ) if( !air( ox, oy, z ) ) return null;	// its mouth open on the cavern
					for( let b=1 ; b<=dd ; ++b ) cells.push( at( a, b ) );
				}
				for( let a=lo-1 ; a<=lo+w ; ++a ) for( let b=1 ; b<=dd+1 ; ++b ) for( let z=f-1 ; z<=f+h ; ++z ) if( !rock( ...at( a, b ), z ) ) return null;	// rock all round
				for( let z=col.feet ; z<f+h ; ++z ) if( !air( col.x, col.y, z ) ) return null;	// the vine's column, ground to mouth
				for( let z=col.feet ; z<f ; ++z ) if( !rock( ...at( 0, 1 ), z ) ) return null;	// the wall it climbs
				return cells;
			};
			for( let col of cols ) {
				if( out.length == spec.n ) break;
				let d0 = r.intRange( 0, 4 );
				for( let k=0 ; k<4 && out.length < spec.n ; ++k ) {
					let d = Compass[ ( d0 + k ) & 3 ];
					if( !rock( col.x+d.x, col.y+d.y, col.feet ) ) continue;
					if( out.some( o => Math.max( Math.abs( o.at[0]-col.x ), Math.abs( o.at[1]-col.y ) ) < spec.apart ) ) break;
					let dd = roll( spec.deep ), w = Math.max( dd+1, roll( spec.wide ) );
					if( w > spec.wide[1] ) { w = spec.wide[1]; dd = Math.min( dd, w-1 ); }
					let cells = null, f = 0;
					for( let over=spec.over[1] ; over>=spec.over[0] && !cells ; --over ) { f = col.feet + over; cells = fits( col, d, f, w, dd, spec.tall ); }
					if( !cells ) continue;
					let px = -d.y, py = d.x, lo = -(w>>1);
					for( let a=lo-1 ; a<=lo+w ; ++a ) for( let b=1 ; b<=dd+1 ; ++b ) for( let z=f-1 ; z<=f+spec.tall ; ++z ) {
						let x = col.x + px*a + d.x*b, y = col.y + py*a + d.y*b;
						if( g.get( x, y, z ) == Mat.VOID ) g.set( x, y, z, Mat.WALL );
					}
					for( let [x,y] of cells ) for( let z=f ; z<f+spec.tall ; ++z ) { let j = g.index(x,y,z); mat[j] = Mat.OPEN; g.floor[j] = f; g.cut[j] = f+spec.tall; }
					// Its light (spec.light: a class), on the floor in a back corner, off the middle where a roost is (js/entities.js, happen).
					if( spec.light ) { let [lx,ly] = cells[ dd-1 ]; if( !this.light( g, lx, ly, f, spec.light ) ) throw new Error( 'Carving.gouge: '+id+'\'s gouge at ('+bk(lx,ly,f)+') has no room for its light' ); }
					let side = Object.keys( RungSides ).find( s => RungSides[s].x == d.x && RungSides[s].y == d.y );
					for( let z=col.feet ; z<f ; ++z ) g.set( col.x, col.y, z, Mat[ 'VINE_'+side ] );
					out.push( { id: id+' gouge '+out.length, at: [ col.x+d.x, col.y+d.y, f ], feet: f, face: { x: d.x, y: d.y }, cells: cells, size: [ w, dd, spec.tall ], vine: [ col.x, col.y, col.feet, f-1 ] } );
				}
			}
			if( out.length < spec.n ) throw new Error( 'Carving.gouge: '+id+' has room in its walls for '+out.length+' gouges, not the '+spec.n+' it asks (Gouges, js/cavern.js): a mouth '+spec.wide[0]+' wide open on the cavern, '+spec.over[0]+' or more over the ground, rock round it, '+spec.apart+' apart' );
			return out;
		}
		// A gate (Ken, 10 Dec 2026: "the civilized mine has a gated (probably portcullis) entrance with a
		// foreman standing beside it. chat with the foreman before entering"; StoryPlans' gate: true): a
		// portcullis across the hall that leaves the entry, where it leaves it, two high, an arch over it to
		// the hall's ceiling, held shut till one talks with its keeper (js/play.js, mineGateHeld), who stands
		// beside it on the entry's side. kit: the kit's sites (Sites). this.gate: { blocks (the portcullis's),
		// cols and feet (where it stands), front (the block before it), keeper (where its keeper stands),
		// across (X or Y: the way its bars run), hall }.
		hangGate(kit) {
			if( kit.entry === null ) throw new Error( 'Carving.hangGate: the area asks for a gate (StoryPlans\' gate), across the hall that leaves the entry, but no space is the entry' );
			let halls = kit.halls.filter( h => h.ends.from == kit.entry || h.ends.to == kit.entry );
			if( halls.length != 1 ) throw new Error( 'Carving.hangGate: the gate is across the hall that leaves the entry '+kit.entry+', but '+halls.length+' halls do ('+halls.map( h => h.id ).join(', ')+')' );
			let g = this.grid, hall = halls[0], cols = hall.run.cols, last = Math.max( ...cols.map( q => q.i ) );
			let k = hall.ends.from == kit.entry ? 0 : last, k1 = k == 0 ? 1 : last-1;
			let at = cols.filter( q => q.i == k ), next = cols.filter( q => q.i == k1 );
			if( !at.length || !next.length ) throw new Error( 'Carving.hangGate: '+hall.id+'\'s run has no columns at its blocks '+k+' and '+k1 );
			let mid = (qs,f) => qs.reduce( (a,q) => a + q[f], 0 ) / qs.length;
			// the way through, from the entry: along x or y
			let alongX = at.length > 1 ? at[0].x == at[1].x : next[0].x != at[0].x;
			let way = Math.sign( alongX ? mid(next,'x') - mid(at,'x') : mid(next,'y') - mid(at,'y') );
			if( !way ) throw new Error( 'Carving.hangGate: '+hall.id+' doesn\'t leave the entry along x or y at its end' );
			let [wx,wy] = alongX ? [way,0] : [0,way], [ax,ay] = alongX ? [0,1] : [1,0];	// the way in; across it
			at.sort( (p,q) => alongX ? p.y - q.y : p.x - q.x );
			let f = at[0].feet, across = alongX ? 'Y' : 'X', blocks = [];
			for( let q of at ) {
				if( q.feet != f ) throw new Error( 'Carving.hangGate: '+hall.id+'\'s floor isn\'t level across where it leaves the entry' );
				g.set( q.x, q.y, f, Mat['PORTCULLIS_TEETH_'+across] ); g.set( q.x, q.y, f+1, Mat['PORTCULLIS_'+across] );
				for( let z=f+2 ; z<q.top ; ++z ) g.set( q.x, q.y, z, Mat.ARCH );
				blocks.push( [ q.x, q.y, f ], [ q.x, q.y, f+1 ] );
			}
			let front = [ at[0].x - wx, at[0].y - wy, f ], stand = (p) => isOpen( g.get( ...p ) ) && isOpen( g.get( p[0], p[1], f+1 ) );
			let keeper = [ front[0] - ax, front[1] - ay, f ];
			if( !stand( keeper ) ) keeper = [ at[at.length-1].x - wx + ax, at[at.length-1].y - wy + ay, f ];
			if( !stand( keeper ) ) throw new Error( 'Carving.hangGate: no place for its keeper to stand beside the gate, on the entry\'s side of '+hall.id );
			this.gate = { blocks: blocks, cols: at.map( q => [ q.x, q.y ] ), feet: f, front: front, keeper: keeper, across: across, hall: hall.id };
		}
		// The oil (Ken, 6 Dec 2026): "sewer, pit and chasm get just a few Pitch vents. Halls get a rare
		// Pitch or Naphtha instrusion, sometimes lit, but also sometimes not."
		// - Pitch vents (VENT_PITCH, a wall light): in the chasm's gap (js/rift.js, its open blocks:
		//   Rift.opened), the pit's shaft (js/pit.js, cut: its shaft) and just over a sewer's water, each
		//   in an open block with rock or the structure beside it (WallTier 1 or 2), OilVentApart from
		//   any other, OilVents of them where there's room.
		// - A seep in a hall (OilSeepPct of halls, Hall.cols): 1 to 4 blocks of its floor, beside its
		//   wall, gone to a pool a block deep (one wades it, as the room's pools: Carving.swim) of naphtha
		//   or pitch (OilSeepPitchPct), burning or not (OilSeepLitPct). Never on a stair or a doorway,
		//   nor within OilSeepEnd blocks of the hall's ends; level with the blocks round it.
		// - Blue jets (VENT_BLUE) in the chasm's and the shaft's walls as the pitch vents are, OilBlue of
		//   them; green marsh-gas vents (VENT_GREEN) just over the water in a cave, a sewer or a cistern.
		// - Lamps hung in mid air (LANTERN_HUNG; the theme's palette says which: a cistern's are green):
		//   on each balcony and loggia, a pair; and in the rooms people kept (OilThemes' hungIn).
		// { vents: [ [x,y,z,where,mat] ], seeps: [ { hall, oil, lit, at: [[x,y,z]] } ], lamps: [ [x,y,z,where] ] }
		layOil() {
			let g = this.grid, mat = g.mat, out = { vents: [], seeps: [], lamps: [] };
			let theme = this.layout.plan_.rooms, oil = OilThemes[theme];
			if( !oil ) throw new Error( 'Carving.layOil: no OilThemes.'+theme+' (js/carve.js): say its oil' );
			let ventable = (x,y,z) => g.has(x,y,z) && mat[ g.index(x,y,z) ] == Mat.OPEN && !this.frames[ g.index(x,y,z) ] && Compass.some( C => WallTier[ g.get( x+C.x, y+C.y, z ) ] <= 2 );
			let vents = (where,cands,n,rand,m) => {
				for( let k=cands.length-1 ; k>0 ; --k ) { let j = rand.intRange( 0, k+1 ), t = cands[k]; cands[k] = cands[j]; cands[j] = t; }
				let laid = 0;
				for( let [x,y,z] of cands ) {
					if( laid >= n ) break;
					if( mat[ g.index(x,y,z) ] != Mat.OPEN ) continue;	// one laid there already, from a list made before it
					if( out.vents.some( v => Math.max( Math.abs(v[0]-x), Math.abs(v[1]-y), Math.abs(v[2]-z) ) < OilVentApart ) ) continue;
					g.set( x, y, z, m );
					out.vents.push( [ x, y, z, where, MatName[m] ] );
					++laid;
				}
			};
			let walls = (test) => {	// the open blocks test(i) picks out, against a wall: [x,y,z] each
				let cands = [];
				for( let i=0 ; i<mat.length ; ++i ) if( test(i) ) { let [x,y,z] = g.coords(i); if( ventable(x,y,z) ) cands.push( [x,y,z] ); }
				return cands;
			};
			if( this.rift ) {
				let rand = this.story.rng( 'oil', 'chasm' );
				let cands = walls( i => g.cut[i] == Rift.opened && mat[i] == Mat.OPEN );
				vents( 'the chasm', cands, rand.intRange( OilVents[0], OilVents[1]+1 ), rand, Mat.VENT_PITCH );
				vents( 'the chasm', cands, rand.intRange( OilBlue[0], OilBlue[1]+1 ), rand, Mat.VENT_BLUE );
			}
			if( this.organized && this.organized.shaft ) {
				let rand = this.story.rng( 'oil', 'shaft' ), s = this.organized.shaft, cands = [];
				for( let k=0 ; k<s.length ; k+=3 ) if( ventable( s[k], s[k+1], s[k+2] ) ) cands.push( [ s[k], s[k+1], s[k+2] ] );
				vents( 'the shaft', cands, rand.intRange( OilVents[0]+1, OilVents[1]+2 ), rand, Mat.VENT_PITCH );
				vents( 'the shaft', cands, rand.intRange( OilBlue[0], OilBlue[1]+1 ), rand, Mat.VENT_BLUE );
			}
			if( oil.overWater ) {
				let rand = this.story.rng( 'oil', 'water' ), sz = g.sz;
				let cands = walls( i => mat[i] == Mat.OPEN && i % sz > 0 && mat[i-1] == Mat.WATER );
				if( oil.overWater.pitch ) vents( 'over the water', cands, rand.intRange( OilVents[0], OilVents[1]+1 ), rand, Mat.VENT_PITCH );
				if( oil.overWater.green ) vents( 'over the water', cands, rand.intRange( OilGreen[0], OilGreen[1]+1 ), rand, Mat.VENT_GREEN );
			}
			// The seeps: along each hall's run (the kit's sites, js/finish.js, Sites).
			for( let hall of this.kit.halls.slice().sort( (a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0 ) ) {
				let id = hall.id, rand = this.story.rng( 'oil', 'seep', id );
				if( !rand.chance100( OilSeepPct ) ) continue;
				let h = hall.run;
				let n = h.line.length, cols = new Map(), across = new Map();
				for( let q of h.cols ) { cols.set( q.x+','+q.y, q ); across.set( q.i, ( across.get( q.i ) || 0 ) + 1 ); }
				// Across a way narrower than OilSeepCross it never takes every column at a block (a mine's drift is
				// one wide): one walks past it. Across a wider one it may: four blocks at most, it takes one row whole, which one jumps.
				let leaves = (q,at) => across.get( q.i ) >= OilSeepCross || at.filter( o => o.i == q.i ).length + 1 < across.get( q.i );
				let level = (q) => {
					if( q.i < OilSeepEnd || q.i >= n-OilSeepEnd ) return false;
					for( let j=q.i-1 ; j<=q.i+1 ; ++j ) if( h.line[j] && h.line[j].rise ) return false;
					let f = q.feet;
					if( g.get( q.x, q.y, f-1 ) != Mat.FLOOR || !SolidOf[ g.get( q.x, q.y, f-2 ) ] || FluidOf[ g.get( q.x, q.y, f-2 ) ] ) return false;
					if( g.get( q.x, q.y, f ) != Mat.OPEN || g.get( q.x, q.y, f+1 ) != Mat.OPEN || this.frames[ g.index( q.x, q.y, f ) ] ) return false;
					return Compass.every( C => { let o = cols.get( (q.x+C.x)+','+(q.y+C.y) ); return !o || o.feet == f; } );
				};
				let starts = [ ...cols.values() ].filter( q => level(q) && leaves( q, [] ) && Compass.some( C => !cols.has( (q.x+C.x)+','+(q.y+C.y) ) && WallTier[ g.get( q.x+C.x, q.y+C.y, q.feet ) ] <= 2 ) );
				if( !starts.length ) continue;
				let first = starts[ rand.intRange( 0, starts.length ) ], at = [ first ], want = rand.intRange( 1, 5 );
				while( at.length < want ) {
					let next = [];
					for( let q of at ) for( let C of Compass ) {
						let o = cols.get( (q.x+C.x)+','+(q.y+C.y) );
						if( o && o.feet == first.feet && !at.includes(o) && !next.includes(o) && level(o) && leaves( o, at ) ) next.push(o);
					}
					if( !next.length ) break;
					at.push( next[ rand.intRange( 0, next.length ) ] );
				}
				let pitch = rand.chance100( OilSeepPitchPct ), lit = rand.chance100( OilSeepLitPct );
				let m = Mat[ ( pitch ? 'PITCH' : 'NAPHTHA' )+( lit ? '_BURNING' : '' ) ];
				// Its rock sealed round it, as the chasm's and the shaft's are: the floor's block was solid,
				// so the rock beside and under it may be none yet.
				for( let q of at ) {
					let z = q.feet-1, look = g.look[ g.index( q.x, q.y, z ) ];
					g.set( q.x, q.y, z, m );
					for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) for( let dz=-1 ; dz<=1 ; ++dz ) {
						let x = q.x+dx, y = q.y+dy, zz = z+dz;
						if( !g.has(x,y,zz) ) throw new Error( 'Carving.layOil: hall '+id+'\'s seep at ('+bk(q.x,q.y,z)+') is at the grid\'s edge' );
						let j = g.index(x,y,zz);
						if( mat[j] != Mat.VOID ) continue;
						mat[j] = isOpen( g.get(x,y,zz+1) ) ? Mat.FLOOR : Mat.WALL;
						g.look[j] = look;
					}
				}
				out.seeps.push( { hall: id, oil: pitch ? 'pitch' : 'naphtha', lit: lit, at: at.map( q => [ q.x, q.y, q.feet-1 ] ) } );
			}
			this.hangLedgeLamps( out );
			this.hangRoomLamps( out, oil.hungIn );
			if( oil.doorLamps ) this.hangDoorLamps( out );
			this.hidden = [];	// what's hidden in the blocks, a tap's to find (js/play.js, Hidden): { what, cells: [ { at (grid), block } ] }
			out.hives = oil.hives ? this.hangHives() : [];
			return out;
		}
		// The wild hives (ManyHives; HiveIn, HiveShare, else one, OneHidden): each in a cave's room, over its floor (not a stair, a ledge or
		// a gap), its column clear from the floor to the ceiling and out of every frame. A wall's: against
		// rock the whole way up, WallLeast to WallMost high, the column's three other sides open where one
		// walks (it never narrows a way to nothing), facing out from the rock. A hung one's: under the
		// ceiling, down to two open over the floor or HangMost blocks; in reach (HiveLow), else by a wall.
		// Low and by a wall first; chosen by the seed. A hidden one's: a wall's column, its hive in the rock
		// beside it (that column's blocks the wall's, rock behind them, over them and under them), its
		// hole a block up, the rest still the wall, each cell's hive block in this.hidden.
		// [ [x,y,z (its top),room,kind ('wall', 'hang' or 'hidden'),blocks high] ]; this.manyHives
		// whether the cave rolled many.
		hangHives() {
			let g = this.grid, out = [], rooms = {};
			for( let r of this.kit.rooms ) rooms[r.id] = r;	// the kit's (js/finish.js, Sites)
			let ids = Object.keys( rooms ).sort();
			let areaRand = this.story.rng( 'hives' );
			this.manyHives = areaRand.chance100( ManyHives );
			let shuffle = (list,rand) => { for( let k=list.length-1 ; k>0 ; --k ) { let j = rand.intRange( 0, k+1 ), t = list[k]; list[k] = list[j]; list[j] = t; } return list; };
			let apart = (x,y,z) => !out.some( h => Math.max( Math.abs(h[0]-x), Math.abs(h[1]-y), Math.abs(h[2]-z) ) < HiveApart );
			let stage = (key,side) => {
				let name = OilBlocks[ key.replace( /([A-Z])/g, '_$1' ).toUpperCase() ];
				if( !name ) throw new Error( 'Carving.hangHives: no hive piece '+key+' (js/oilLights.js, HiveKinds)' );
				let m = Mat[ name[side] ];
				if( m === undefined ) throw new Error( 'Carving.hangHives: no material for '+name[side]+' (Mat: PieceBlockNames)' );
				return m;
			};
			// Lays in room id what want asks ({ wall, hang, hidden, either: a hung one if no wall's laid }), as it can; how many it laid.
			let layIn = (id,want) => {
				let rand = this.story.rng( 'hives', id ), before = out.length;
				let hides = [];
				let walls = [], low = [], high = [];
				for( let col of Object.values( rooms[id].columns ) ) {
					if( col.stair || col.stub ) continue;
					let under = g.get( col.x, col.y, col.feet-1 ), z = col.top;
					if( ( !SolidOf[under] && !FluidOf[under] ) || z < col.feet+2 || !SolidOf[ g.get( col.x, col.y, z+1 ) ] ) continue;
					let clear = true;
					for( let k=col.feet ; k<=z && clear ; ++k ) clear = g.get( col.x, col.y, k ) == Mat.OPEN && !this.frames[ g.index( col.x, col.y, k ) ];
					if( !clear ) continue;
					let high_ = z - col.feet + 1;
					// On a wall: rock on one side the whole way up, the other three open where one walks; never
					// in a room whose wall a teleporter needs (HiveWallsOff).
					if( high_ >= WallLeast && high_ <= WallMost && !( rooms[id].role in HiveWallsOff ) ) for( let C of Compass ) {
						let rock = true;
						for( let k=col.feet ; k<=z && rock ; ++k ) rock = SolidOf[ g.get( col.x+C.x, col.y+C.y, k ) ] && !this.frames[ g.index( col.x+C.x, col.y+C.y, k ) ];
						if( !rock ) continue;
						let free = Compass.every( D => D === C || [ 0, 1 ].every( k => g.get( col.x+D.x, col.y+D.y, col.feet+k ) == Mat.OPEN && !this.frames[ g.index( col.x+D.x, col.y+D.y, col.feet+k ) ] ) );
						if( !free ) continue;
						walls.push( [ col.x, col.y, z, col.feet, pieceSideFacing( -C.x, -C.y ) ] );
						// In the rock: its column all wall, rock behind it the whole way, and over and under it.
						let rx = col.x+C.x, ry = col.y+C.y, inRock = SolidOf[ g.get( rx, ry, z+1 ) ] && SolidOf[ g.get( rx, ry, col.feet-1 ) ];
						for( let k=col.feet ; k<=z && inRock ; ++k ) inRock = g.get( rx, ry, k ) == Mat.WALL && SolidOf[ g.get( rx+C.x, ry+C.y, k ) ] && !this.frames[ g.index( rx+C.x, ry+C.y, k ) ];
						if( inRock ) hides.push( [ rx, ry, z, col.feet, pieceSideFacing( -C.x, -C.y ) ] );
						break;
					}
					// Hung: its foot two over the floor, or HangMost down.
					let long = Math.min( HangMost, z - col.feet - 1 ), foot = z - long + 1;
					let byWall = Compass.some( C => SolidOf[ g.get( col.x+C.x, col.y+C.y, foot ) ] );
					if( foot - col.feet <= HiveLow ) low.push( [ col.x, col.y, z, long, byWall ] );
					else if( byWall ) high.push( [ col.x, col.y, z, long, true ] );
				}
				shuffle( walls, rand ); shuffle( low, rand ); shuffle( high, rand ); shuffle( hides, rand );
				low.sort( (a,b) => b[4] - a[4] );	// by a wall first
				let laidWall = 0, laidHang = 0, laidHidden = 0;
				for( let [x,y,z,feet,side] of hides ) {
					if( laidHidden >= want.hidden ) break;
					if( !apart( x, y, z ) ) continue;
					let cells = [];
					for( let k=feet ; k<=z ; ++k ) cells.push( { at: [ x, y, k ], block: OilBlocks[ k == feet ? 'HIVE_WALL_FOOT' : k == z ? 'HIVE_WALL_TOP' : 'HIVE_WALL_MID' ][side] } );
					g.set( x, y, feet+1, stage( 'hiveHole', side ) );	// its hole, a block up; the rest the wall's rock
					this.hidden.push( { what: 'a wild hive', cells: cells } );
					out.push( [ x, y, z, id, 'hidden', z-feet+1 ] );
					++laidHidden;
				}
				for( let [x,y,z,feet,side] of walls ) {
					if( laidWall >= want.wall ) break;
					if( !apart( x, y, z ) ) continue;
					for( let k=feet ; k<=z ; ++k ) g.set( x, y, k, stage( k == feet ? 'hiveWallFoot' : k == z ? 'hiveWallTop' : 'hiveWallMid', side ) );
					out.push( [ x, y, z, id, 'wall', z-feet+1 ] );
					++laidWall;
				}
				let hangs = want.hang + ( want.either && !laidWall ? 1 : 0 );	// a room with one, on a wall if it can be, else hung
				for( let [x,y,z,long] of low.concat( high ) ) {
					if( laidHang >= hangs ) break;
					if( !apart( x, y, z ) ) continue;
					for( let k=0 ; k<long ; ++k ) g.set( x, y, z-k, stage( long == 1 ? 'hiveHang' : k == 0 ? 'hiveHangTop' : k == long-1 ? 'hiveHangFoot' : 'hiveHangMid', 'FRONT' ) );
					out.push( [ x, y, z, id, 'hang', long ] );
					++laidHang;
				}
				return out.length - before;
			};
			if( this.manyHives ) {
				for( let id of ids ) {
					let purpose = rooms[id].purpose, rand = this.story.rng( 'hives many', id );
					let want = HiveIn[purpose] ? Object.assign( { hidden: 0 }, HiveIn[purpose] ) : rand.chance100( HiveShare ) ? { wall: 1, hang: 0, either: true, hidden: 0 } : { wall: 0, hang: 0, hidden: 0 };
					if( !HiveIn[purpose] && rand.chance100( HiddenShare ) ) want.hidden = 1;
					if( want.wall || want.hang || want.hidden ) layIn( id, want );
				}
				return out;
			}
			let order = shuffle( ids.slice(), areaRand );
			order.sort( (a,b) => ( HiveIn[ rooms[b].purpose ] ? 1 : 0 ) - ( HiveIn[ rooms[a].purpose ] ? 1 : 0 ) );	// the glowing mushrooms' rooms first
			let wants = areaRand.chance100( OneHidden ) ? [ { wall: 0, hang: 0, hidden: 1 } ] : [];
			wants.push( { wall: 1, hang: 0, either: true, hidden: 0 } );	// else, or if none could be hidden, on a wall or hung
			for( let want of wants ) for( let id of order ) if( layIn( id, want ) ) return out;
			return out;
		}
		// A cistern's gas lamps flanking its doorways (Ken, 6 Dec 2026: Valheim's sunken crypts, green
		// fires either side of the gate; its palette makes FONT_LARGE its green gas lamp): on the main
		// path, into a worked room, a lamp on the room's wall either side, a block up, one block out
		// past the block an obelisk stands in (Decor's obelisk), so both may stand. A side with no wall
		// behind it, no floor under it or something there already goes without.
		hangDoorLamps(out) {
			let g = this.grid;
			for( let d of this.kit.doorways ) {
				if( !d.mainPath || !d.worked ) continue;
				if( d.blocks.some( ([x,y,z]) => !this.frames[ g.index(x,y,z) ] ) ) continue;	// the chasm took its doorway (js/rift.js, Pull.unframe)
				let [sx,sy] = d.into, rx = Math.abs(sy), ry = Math.abs(sx), [L,M,R] = d.cols;
				if( L[0]+rx != M[0] || L[1]+ry != M[1] || M[0]+rx != R[0] || M[1]+ry != R[1] ) continue;	// the chasm parted it
				for( let [wx,wy] of [ [ L[0]-rx, L[1]-ry ], [ R[0]+rx, R[1]+ry ] ] ) {
					let x = wx+sx, y = wy+sy, z = d.feet+1;
					if( WallTier[ g.get( wx, wy, z ) ] != 1 || !SolidOf[ g.get( x, y, d.feet-1 ) ] || g.get( x, y, d.feet ) != Mat.OPEN ) continue;
					if( !g.has(x,y,z) || g.get(x,y,z) != Mat.OPEN || this.frames[ g.index(x,y,z) ] ) continue;
					g.set( x, y, z, Mat.FONT_LARGE );
					out.lamps.push( [ x, y, z, 'beside the door from '+d.hall+' into '+d.room ] );
				}
			}
		}
		// A lamp in open air at x,y,z, nothing there yet and no doorway's frame: hung (LANTERN_HUNG).
		hangLamp(out,x,y,z,where) {
			let g = this.grid;
			if( !g.has(x,y,z) || g.get(x,y,z) != Mat.OPEN || this.frames[ g.index(x,y,z) ] ) return false;
			g.set( x, y, z, Mat.LANTERN_HUNG );
			out.lamps.push( [ x, y, z, where ] );
			return true;
		}
		// A pair of lamps on each balcony and loggia, a room's (js/room.js, placeStubs: its columns'
		// stub, form 'ledge'; carveLedge) and a hall's (js/hall.js, ledgeAt: its add-on's front), over
		// the two ends of its front row, in the top of its space (its floor's block, 2 up).
		hangLedgeLamps(out) {
			let g = this.grid;
			let pair = (front,where) => {
				if( !front.length ) throw new Error( 'Carving.hangLedgeLamps: '+where+' has no front row' );
				front.sort( (a,b) => a[0]-b[0] || a[1]-b[1] );
				let ends = front.length > 1 ? [ front[0], front[front.length-1] ] : [ front[0] ];
				for( let [x,y,bf] of ends ) this.hangLamp( out, x, y, bf+2, where );
			};
			let byId = (a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
			for( let r of this.kit.rooms.slice().sort( byId ) ) for( let l of r.ledges ) pair( l.front, r.id+'\'s '+l.kind );
			for( let h of this.kit.halls.slice().sort( byId ) ) for( let l of h.ledges ) pair( l.front, h.id+'\'s '+l.kind );
		}
		// Lamps hung in the rooms people kept (kept: the theme's OilThemes hungIn): over the floor, LampHigh up or as
		// near as the room's ceiling lets (LampLow at least), never over a stair, a ledge or a gap; the
		// first nearest the room's middle, then each the farthest from those hung, LampApart at least.
		hangRoomLamps(out,kept) {
			let g = this.grid;
			if( !kept ) return;
			for( let r of this.kit.rooms.slice().sort( (a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0 ) ) {
				let id = r.id;
				if( kept == 'worked' ? r.natural : !kept.includes( r.purpose ) ) continue;
				let cands = [];
				for( let col of Object.values( r.columns ) ) {
					if( col.stair || col.stub ) continue;
					let under = g.get( col.x, col.y, col.feet-1 );
					if( !SolidOf[under] && !FluidOf[under] ) continue;
					let z = Math.min( col.feet+LampHigh, col.top ), clear = true;
					if( z < col.feet+LampLow ) continue;
					for( let k=col.feet ; k<=z && clear ; ++k ) clear = g.get( col.x, col.y, k ) == Mat.OPEN && !this.frames[ g.index( col.x, col.y, k ) ];
					if( clear ) cands.push( [ col.x, col.y, z ] );
				}
				if( !cands.length ) continue;
				let n = Math.max( 1, Math.round( cands.length / LampEvery ) );
				let mx = cands.reduce( (s,c) => s+c[0], 0 )/cands.length, my = cands.reduce( (s,c) => s+c[1], 0 )/cands.length;
				let d2 = (a,x,y) => (a[0]-x)*(a[0]-x) + (a[1]-y)*(a[1]-y);
				let hung = [ cands.reduce( (best,c) => d2( c, mx, my ) < d2( best, mx, my ) ? c : best ) ];
				while( hung.length < n ) {
					let far = null, farD = LampApart*LampApart;
					for( let c of cands ) { let d = Math.min( ...hung.map( h => d2( c, h[0], h[1] ) ) ); if( d >= farD ) { far = c; farD = d; } }
					if( !far ) break;
					hung.push( far );
				}
				for( let [x,y,z] of hung ) this.hangLamp( out, x, y, z, id+', the '+r.purpose );
			}
		}
		oilText() {
			let o = this.oil;
			if( !o ) return 'oil: none laid (a carving build() didn\'t make)';
			let by = {}, kind = { VENT_PITCH: 'pitch', VENT_BLUE: 'blue', VENT_GREEN: 'green' };
			for( let v of o.vents ) { let k = kind[v[4]]+' '+v[3]; by[k] = ( by[k] || 0 ) + 1; }
			let vents = Object.keys(by).map( w => by[w]+' '+w ).join(', ');
			let seeps = o.seeps.map( s => s.hall+' '+s.at.length+' of '+( s.lit ? 'burning ' : '' )+s.oil ).join(', ');
			let lampsBy = {};
			for( let l of o.lamps ) { let k = /balcony$/.test( l[3] ) ? 'on balconies' : /loggia$/.test( l[3] ) ? 'in loggias' : /^beside the door/.test( l[3] ) ? 'by doors' : 'in rooms'; lampsBy[k] = ( lampsBy[k] || 0 ) + 1; }
			let lamps = Object.keys(lampsBy).sort().map( k => lampsBy[k]+' '+k ).join(', ');
			let hives = o.hives.length ? '; '+( this.manyHives ? 'many ' : '' )+'wild hives '+o.hives.map( h => h[3]+' '+( { wall: 'on a wall ', hang: 'hung ', hidden: 'hidden in the rock ' }[h[4]] )+h[5]+' high' ).join(', ') : '';
			return 'oil: '+( vents ? 'vents '+vents : 'no vents' )+'; '+( seeps ? 'seeps '+seeps : 'no seeps' )+'; '+( lamps ? 'lamps hung '+lamps : 'no lamps hung' )+hives;
		}
		// Every light that hangs on a wall has one beside it (wallSide), or a loud error naming them:
		// the carving's last word (build), so a light is never left hanging on nothing.
		checkWallLights() {
			let g = this.grid, mat = g.mat, bad = [];
			for( let i=0 ; i<mat.length ; ++i ) {
				if( !WallLightOf[mat[i]] ) continue;
				let [x,y,z] = g.coords(i);
				if( !this.wallSide(x,y,z) ) bad.push( MatName[mat[i]]+' at ('+bk(x,y,z)+')' );
			}
			if( bad.length ) throw new Error( 'Carving: '+bad.length+' light'+( bad.length > 1 ? 's hang' : ' hangs' )+' on a wall with no wall beside '+( bad.length > 1 ? 'them' : 'it' )+': '+bad.slice( 0, 6 ).join(', ')+( bad.length > 6 ? '...' : '' ) );
		}

		toWorld(world,cut,top) {
			let g = this.grid;
			let types = this.looks.map( palette => MatName.map( name => {
				if( name == 'VOID' ) return null;
				if( name == 'OPEN' ) return [ [BlockType.AIR, 100] ];
				let p = palette[name];
				let mix = typeof p == 'string' ? { [p]: 100 } : p;
				let out = [];
				let sum = 0;
				for( let id in mix ) {
					// A family, its block for each way it faces: an oil light's (js/oilLights.js, OilBlocks), or a
					// bookcase's, its back to its wall (js/dataBlocks.js, FacingBlocks).
					let family = OilBlocks[id] || FacingBlocks[id];
					if( OilBlocks[id] && FacingBlocks[id] ) throw new Error( 'CarvePalettes: '+id+' is both an oil light\'s family (js/oilLights.js, OilBlocks) and a facing block\'s (js/dataBlocks.js, FacingBlocks)' );
					if( family && BlockType[id] ) throw new Error( 'CarvePalettes: '+id+' is both a block type and a family of blocks (js/oilLights.js, OilBlocks; js/dataBlocks.js, FacingBlocks)' );
					if( !family && !BlockType[id] ) throw new Error( 'CarvePalettes: '+id+' (for '+name+') is not a block type (js/dataBlocks.js), an oil light (js/oilLights.js, OilBlocks) or a facing block (js/dataBlocks.js, FacingBlocks)' );
					if( OilBlocks[id] && !family.symmetric && !WallLightOf[Mat[name]] ) throw new Error( 'CarvePalettes: '+id+' (for '+name+') hangs on a wall, but '+name+' isn\'t a light on a wall (WallLightOf)' );
					sum += mix[id];
					out.push( [ family ? { family: id, symmetric: family.symmetric, sides: { FRONT: BlockType[family.FRONT], BACK: BlockType[family.BACK], LEFT: BlockType[family.LEFT], RIGHT: BlockType[family.RIGHT] } } : BlockType[id], sum ] );
				}
				if( sum != 100 ) throw new Error( 'CarvePalettes: the mix for '+name+' adds up to '+sum+', not 100' );
				for( let [f] of out ) {
					let b = f.sides ? f.sides.FRONT : f;
					if( !!b.notable != Rift.notable.includes( Mat[name] ) ) throw new Error( 'CarvePalettes: '+b.id+' (for '+name+') '+(b.notable ? 'is' : 'isn\'t')+' notable (js/dataBlocks.js) but '+name+' '+(b.notable ? 'isn\'t' : 'is')+' among the chasm\'s Notables (js/rift.js)' );
				}
				return out;
			} ) );
			let gone = cut ? this.cutAway(top) : null;
			// Where nothing was built, the area's beyond (its own volume's: js/compose.js, Volume): rock one
			// may dig into, as a wall of its look, and bedrock at the grid's edge, where digging ends; or air.
			if( this.beyond != 'rock' && this.beyond != 'air' ) throw new Error( 'Carving.toWorld: beyond is '+this.beyond+', not rock or air: the Finish sets it from the area\'s volume (js/finish.js)' );
			let rock = this.beyond == 'rock', sx1 = g.x0+g.sx-1, sy1 = g.y0+g.sy-1, sz1 = g.z0+g.sz-1;
			world.init( g.sx, g.sy, g.sz );
			world.origin = { x: g.x0, y: g.y0, z: g.z0 };	// the grid's corner, at world 0,0,0
			world.bulkChangeBegin();
			let vents = this.airVents = [];	// the air vents, world blocks, for the game's bubbles (js/play.js, ventsFrame)
			g.forEach( (x,y,z,m,i) => {
				if( m == Mat.VOID && rock && !(gone && gone[i]) ) {
					if( x == g.x0 || y == g.y0 || z == g.z0 || x == sx1 || y == sy1 || z == sz1 ) { world.setBlock( x-g.x0, y-g.y0, z-g.z0, BlockType.BEDROCK ); return; }
					m = Mat.WALL;
				}
				if( m == Mat.VOID || m == Mat.OPEN || (gone && gone[i]) ) return;
				let mix = types[g.look[i]][m];
				let block = mix[0][0];
				if( mix.length > 1 ) {
					let h = hash100(x,y,z);
					block = mix.find( ([b,upTo]) => h < upTo )[0];
				}
				if( block.sides ) {	// an oil light, a bookcase: the block of it that faces out from its wall
					let side = block.symmetric ? 'FRONT' : this.wallSide(x,y,z);
					if( !side ) throw new Error( 'Carving.toWorld: the '+MatName[m]+' at ('+bk(x,y,z)+') stands against a wall, but none is beside it' );
					block = block.sides[side];
				}
				if( block.facesOpen ) {	// a niche's skull, looking out into the open beside it (js/dataBlocks.js, facesOpen)
					let side = [ [ 'FRONT', 0, -1 ], [ 'BACK', 0, 1 ], [ 'LEFT', -1, 0 ], [ 'RIGHT', 1, 0 ] ].find( ([,dx,dy]) => g.has( x+dx, y+dy, z ) && g.get( x+dx, y+dy, z ) == Mat.OPEN );
					if( !side ) throw new Error( 'Carving.toWorld: the '+block.id+' at ('+bk(x,y,z)+') faces the open beside it, but nothing beside it is open' );
					if( side[0] != 'FRONT' ) block = BlockType[ block.id+'_'+side[0] ];
					if( !block ) throw new Error( 'Carving.toWorld: no block '+mix[0][0].id+'_'+side[0]+' (js/dataBlocks.js, facesOpen)' );
				}
				if( m == Mat.STEP ) {	// a stair's step drawn as one, by its way up (stepFacing)
					let way = this.stepFacing(x,y,z);
					if( way >= 0 ) {
						if( !block.stairs ) throw new Error( 'CarvePalettes: '+block.id+' is a step\'s block but has no stair blocks; only plain whole blocks do (js/dataBlocks.js, Stairs)' );
						block = block.stairs[ StairUpOf[way] ];
					}
				}
				else if( m == Mat.SLAB ) {	// a slab: its step's material's (js/dataBlocks.js, Slabs)
					if( !block.slab ) throw new Error( 'CarvePalettes: '+block.id+' is a step\'s block but has no slab; only plain whole blocks do (js/dataBlocks.js, Slabs)' );
					block = block.slab;
				}
				if( block.givesAir ) vents.push( [ x-g.x0, y-g.y0, z-g.z0 ] );
				world.setBlock( x-g.x0, y-g.y0, z-g.z0, block );
			} );
			world.bulkChangeEnd();
			// What may freeze and thaw (js/frost.js), in the world, for play to settle to the hour (js/settle.js): each
			// record's world block, its block liquid and frozen by its look, its warmth and freezing point.
			if( this.frost ) this.frost.cells = this.frost.records.map( r => {
				let [x,y,z] = g.coords( r.i ), look = types[ g.look[r.i] ];
				let one = (m) => { let mix = look[m]; if( mix.length != 1 || mix[0][0].sides ) throw new Error( 'Carving.toWorld: '+MatName[m]+' is a mix or a piece by its wall, not one block, so it can\'t freeze and thaw (js/frost.js)' ); return mix[0][0]; };
				return { at: [ x-g.x0, y-g.y0, z-g.z0 ], liquid: one( r.fluid ), frozen: one( r.frozen ), warmth: r.warmth, below: r.below };
			} );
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
		CarveParts: { Mat: Mat, MatName: MatName, OilMats: OilMats, OilFluidMats: OilFluidMats, FluidOf: FluidOf, WallLightOf: WallLightOf, ThinLights: ThinLights, LightKinds: LightKinds, lightOf: lightOf, isOpen: isOpen, hash100: hash100, bk: bk, ck: ck, Compass: Compass, Piece: Piece, RoomPiece: RoomPiece, CutChance: { chasm: ChasmChance, river: RiverChance }, Breath: Breath },
		CarvePalettes: CarvePalettes,
		Palettes: Palettes,
		BlockGrid: BlockGrid,
		Carving: Carving,
	};
});
