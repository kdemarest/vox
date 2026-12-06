Module.add('oilLights',function() {

	// Oil lights (Ken, 6 Dec 2026: "torches are old news. wood is rare ... for light it is the oil that
	// is found everywhere"): the dungeon's and the town's lights, in place of the torches, sconces and
	// braziers. The canon (guidance/Core Canon.md): "Oil is the fuel. It is as common below as water.
	// Fire is used, but oil is what burns"; and "No timber below: stalk", so nothing here is a stick.
	//
	// Two kinds burn oil or its gas:
	//   made fonts: a brass cup on an iron bracket, set in the air beside a wall and turned so its
	//     bracket meets the wall (Ken: "a little font occupies roughly one or two cubes in a rubiks cube
	//     shape, in air adjacent to a wall, and rotated to touch its adjacent wall": a rubik's cube's cubes,
	//     the block's 27 sub-cubes, are only a measure); its flame rises
	//     straight up. A standing bowl on a pedestal (in place of the brazier), lanterns and pans hung
	//     in mid air (Ken: "just put them in mid air", three blocks up), a mine's lantern on a bracket,
	//     and the cistern's green gas lamps;
	//   natural vents: a crack drawn in the air block beside a wall, turned to lie flat on that wall's
	//     face (Ken: "make a little fakey hole or crack that rotates to be 'on' the adjacent wall"), its
	//     jet 45 degrees up out of the wall or straight out ("maybe even horizontal for certain natural
	//     areas"); and cracks in a floor, burning straight up.
	// Their colour says what burns: amber, lazy and incandescent, the made fonts' and most vents'; pale
	// yellow, hotter; blue, thin gas under high pressure, from deep cracks (the pit's, the chasm's), seldom
	// made; green, marsh gas, by water (and the cistern's lamps, fed from it, as the green fires flank a
	// Valheim swamp crypt's gate).
	//
	// And candles (Ken: "candles are still desireable, and dark adapted, blue striped bees will exist, so
	// make candles with their own model and candle light"), their flames the same shape as the fonts',
	// unmoving; and the cave's glowing mushrooms, made of parts.
	//
	// Each is a piece (js/dataPieces.js, buildPiece): parts in 16ths of its frame (x across, y 0 at its
	// front and 16 at its back, where a wall is; z up), built turned each way. A cell's flames are drawn
	// by the shader (js/flame.js, OilFlames), not built of blocks; each is
	//   { at: [x,y,z] its root, in 16ths of the frame; dir: [x,y,z] the way it burns (any length);
	//     long: blocks from root to tip; wide: blocks from its axis to its side at its widest;
	//     hue: 'amber' | 'pale' | 'blue' | 'green'; still: true for a flame that doesn't move (a candle's) }
	// and its light is its block's (light), in the flood as any block's.
	//
	// Each piece is named by a family (OilBlocks: its name, upper case, as a palette names it): the four
	// blocks of a piece that hangs on a wall, one for each way it faces, or a symmetric piece's one. The
	// carving writes a light's role (js/carve.js, Mat: CANDLE, FONT_SMALL...), the theme's palette names
	// its family, and toWorld turns a wall's to face out from its wall (Carving.wallSide).

	let { b, T, round, Iron } = pieceParts;
	let Brass = T('brass'), Wax = T('wax'), Oil = T('oil'), Wick = T('obsidian'), Crack = T('vent_crack'), Scorch = T('scorch');
	let Cap = T('glowcap'), Stem = T('mushroom_stem'), Glass = T('lantern_glass'), GlassGreen = T('lantern_glass_green');
	let Stone = T('polished_andesite'), PitchSkin = T('pitch');

	// The lights' colours (light, the flood's 0..15 per channel), by hue and how strong.
	let Up = [ 0, 0, 1 ];
	let Up45 = [ 0, -1, 1 ];		// out of the wall (toward the front, y-) and up, 45 degrees
	let Out = [ 0, -1, 0.12 ];		// straight out of the wall, lifting a little as hot gas does

	// ---- candles ----
	// Beeswax candles, three of a height on a puddle of their own wax; each a wick and a still flame.
	let candle = (cx,cy,w,h,lit) => {
		let parts = [ b( 0, h, cx-w/2, cx+w/2, cy-w/2, cy+w/2, Wax ), b( h, h+0.7, cx-0.2, cx+0.2, cy-0.2, cy+0.2, Wick ) ];
		let flame = { at: [ cx, cy, h+0.5 ], dir: Up, long: 0.17, wide: 0.045, hue: 'amber', still: true };
		return { parts: parts, flames: lit ? [ flame ] : [] };
	};
	let candles = (lit) => {
		let cs = [ candle( 6.5, 8.5, 2, 6, lit ), candle( 9.5, 6.5, 2, 4, lit ), candle( 10, 10.5, 2.5, 2.5, lit ) ];
		let cell = { at: [0,0,0], passable: true, parts: [ b( 0, 0.4, 5, 11.5, 5.5, 12, Wax ) ].concat( ...cs.map( c => c.parts ) ) };
		if( lit ) Object.assign( cell, { light: [ 9, 7, 4 ], flames: [].concat( ...cs.map( c => c.flames ) ) } );
		return { symmetric: true, cells: [ cell ] };
	};

	// ---- made fonts, on a wall ----
	// Sized in a block's 27 sub-cubes, a third of a block (5⅓ sixteenths) each, as Ken measures them
	// ("27 sub cubes of a game block, just for spatial reference"): the small one is about one sub-cube,
	// a backplate, an arm out of it and a brass cup, its oil showing at its brim; the large about two,
	// two sub-cubes high, a wider cup on a stouter arm, a crest on its plate. Dry: the large with its oil
	// gone to a black crust, no flame (a dungeon gone to ruin).
	let fontSmall = { cells: [ { at: [0,0,0], passable: true, light: [ 12, 10, 6 ], parts: [
		b( 0, 7, 6, 10, 15, 16, Iron ),							// the backplate, on the wall
		b( 1.5, 3, 7.25, 8.75, 12, 15, Iron ),					// the arm
		b( 1, 2, 7, 9, 9, 11, Brass ),							// the cup's foot
		b( 2, 4.5, 6, 10, 8, 12, Brass, { top: [ 5.5, 10.5, 7.5, 12.5 ] } ),	// the cup, flaring
		b( 4.5, 4.7, 6, 10, 8, 12, Oil ) ],						// its oil
		flames: [ { at: [ 8, 10, 4.7 ], dir: Up, long: 0.5, wide: 0.11, hue: 'amber' } ] } ] };
	let fontLargeParts = (oil) => [
		b( 0, 10, 5.5, 10.5, 15, 16, Iron ),						// the backplate
		b( 10, 11, 5, 11, 14.5, 16, Brass ),						// its crest
		b( 2, 4, 7, 9, 11, 15, Iron ),							// the arm
		b( 2, 3.5, 6.5, 9.5, 7.5, 10.5, Brass ),					// the cup's foot
		b( 3.5, 6.5, 5, 11, 6, 12, Brass, { top: [ 4.5, 11.5, 5.5, 12.5 ] } ),	// the cup
		b( 6.5, 6.7, 5, 11, 6, 12, oil ) ];
	let fontLarge = { cells: [ { at: [0,0,0], passable: true, light: [ 15, 12, 7 ], parts: fontLargeParts( Oil ),
		flames: [ { at: [ 8, 9, 6.7 ], dir: Up, long: 0.8, wide: 0.17, hue: 'amber' } ] } ] };
	let fontDry = { cells: [ { at: [0,0,0], passable: true, parts: fontLargeParts( Scorch ) } ] };

	// The cistern's gas lamp (green, fed from the marsh gas), on a wall: a brass plate, a pipe out of
	// it, a nozzle turned up, and a little iron cage round its flame.
	let gasLamp = { cells: [ { at: [0,0,0], passable: true, light: [ 5, 12, 7 ], parts: [
		b( 0, 12, 6, 10, 15, 16, Brass ),
		b( 3, 4.5, 7.25, 8.75, 9.5, 15, Brass ),					// the pipe
		b( 4.5, 6.5, 7.3, 8.7, 9.3, 10.7, Brass ),				// the nozzle
		b( 6.5, 7, 5.5, 10.5, 7.5, 12.5, Iron ),					// the cage's ring
		b( 7, 13, 5.5, 6.1, 7.5, 8.1, Iron ), b( 7, 13, 9.9, 10.5, 7.5, 8.1, Iron ),	// its four bars
		b( 7, 13, 5.5, 6.1, 11.9, 12.5, Iron ), b( 7, 13, 9.9, 10.5, 11.9, 12.5, Iron ),
		b( 13, 13.6, 5.5, 10.5, 7.5, 12.5, Iron ) ],				// its top
		flames: [ { at: [ 8, 10, 6.5 ], dir: Up, long: 0.55, wide: 0.12, hue: 'green' } ] } ] };

	// ---- lanterns and pans, hung in mid air ----
	// A lantern: an iron base, four corner posts round glowing panes, a lid tapering to a ring. Its
	// flame is behind its glass, so the glass glows (glowMask) in place of a drawn flame.
	let lanternParts = (glass,z0) => [
		b( z0, z0+1, 5, 11, 5, 11, Iron ),
		b( z0+1, z0+7, 5.5, 10.5, 5.5, 10.5, glass ),
		b( z0+1, z0+7, 5, 5.8, 5, 5.8, Iron ), b( z0+1, z0+7, 10.2, 11, 5, 5.8, Iron ),
		b( z0+1, z0+7, 5, 5.8, 10.2, 11, Iron ), b( z0+1, z0+7, 10.2, 11, 10.2, 11, Iron ),
		b( z0+7, z0+7.8, 5, 11, 5, 11, Iron ),
		b( z0+7.8, z0+9.5, 6, 10, 6, 10, Iron, { top: [ 7.3, 8.7, 7.3, 8.7 ] } ),
		b( z0+9.5, z0+11, 7.6, 8.4, 7, 9, Iron ) ];				// its ring
	let lantern = (glass,light) => ( { symmetric: true, cells: [ { at: [0,0,0], passable: true, glowMask: true, light: light, parts: lanternParts( glass, 3 ) } ] } );
	// A pan of oil: a wide shallow iron dish, burning across its oil, on three chains to a ring above.
	let pan = { symmetric: true, cells: [ { at: [0,0,0], passable: true, light: [ 15, 12, 7 ], parts: [
		b( 5, 6.5, 3, 13, 3, 13, Iron, { top: [ 2, 14, 2, 14 ] } ),
		b( 6.5, 6.7, 2.5, 13.5, 2.5, 13.5, Oil ),
		b( 6.5, 15, 2.2, 2.8, 7.7, 8.3, Iron ), b( 6.5, 15, 13.2, 13.8, 7.7, 8.3, Iron ), b( 6.5, 15, 7.7, 8.3, 13.2, 13.8, Iron ),	// the chains
		b( 15, 16, 2, 14, 7.5, 8.5, Iron ), b( 15, 16, 7.5, 8.5, 8.5, 14, Iron ) ],	// the bar they hang from
		flames: [ { at: [ 8, 8, 6.7 ], dir: Up, long: 0.65, wide: 0.26, hue: 'amber' },
			{ at: [ 5, 9.5, 6.7 ], dir: Up, long: 0.4, wide: 0.12, hue: 'amber' },
			{ at: [ 11, 6.5, 6.7 ], dir: Up, long: 0.45, wide: 0.12, hue: 'amber' } ] } ] };
	// A mine's lantern on the wall: an iron arm out of the wall, the lantern hung under its end.
	let lanternWall = { cells: [ { at: [0,0,0], passable: true, glowMask: true, light: [ 12, 10, 6 ], parts: [
		b( 8, 14, 7, 9, 15, 16, Iron ),							// its plate
		b( 12.5, 14, 7.4, 8.6, 7, 15, Iron ),						// the arm
		b( 11, 12.5, 7.6, 8.4, 7.6, 8.4, Iron ) ].concat( lanternParts( Glass, 1 ).slice( 0, -1 ) ) } ] };

	// ---- the standing bowl, in place of the brazier ----
	// A stone foot, an iron shaft, and a wide brass bowl at the block's top, its oil burning across it.
	let bowlParts = (oil) => [
		b( 0, 2, 4, 12, 4, 12, Stone ),
		...round( 4, 2, 10, Iron ),
		b( 10, 11.5, 5, 11, 5, 11, Brass, { top: [ 3, 13, 3, 13 ] } ),
		b( 11.5, 14, 2, 14, 2, 14, Brass, { top: [ 1, 15, 1, 15 ] } ),
		b( 14, 14.2, 2, 14, 2, 14, oil ) ];
	let bowl = (hue,light) => ( { symmetric: true, cells: [ { at: [0,0,0], light: light, parts: bowlParts( Oil ),
		flames: [ { at: [ 8, 8, 14.2 ], dir: Up, long: 1.15, wide: 0.36, hue: hue },
			{ at: [ 5, 10, 14.2 ], dir: Up, long: 0.7, wide: 0.18, hue: hue },
			{ at: [ 11, 5.5, 14.2 ], dir: Up, long: 0.75, wide: 0.18, hue: hue } ] } ] } );
	let bowlDry = { symmetric: true, cells: [ { at: [0,0,0], parts: bowlParts( Scorch ) } ] };

	// ---- natural vents ----
	// A crack in a wall: jagged, black, lying on the wall's face (y 15.4..16), a scorched halo round
	// it and up the wall over it; its jet a quarter of the way up the block.
	let crackOnWall = [
		b( 4, 5, 7, 8.5, 15.4, 16, Crack ), b( 5, 6.5, 6.5, 9.5, 15.4, 16, Crack ), b( 6.5, 7.5, 7.5, 9, 15.4, 16, Crack ),
		b( 3, 4, 7.5, 8, 15.4, 16, Crack ), b( 7.5, 8.5, 8.5, 9, 15.4, 16, Crack ),
		b( 3.5, 8, 5, 11, 15.75, 16, Scorch ), b( 8, 12, 6, 10.5, 15.75, 16, Scorch ), b( 12, 14, 7, 9.5, 15.75, 16, Scorch ) ];
	let ventLight = { amber: [ 13, 10, 5 ], pale: [ 13, 12, 8 ], blue: [ 6, 9, 15 ], green: [ 5, 12, 6 ] };
	let jet = (hue,dir) => {
		let blue = hue == 'blue', green = hue == 'green', out = dir === Out;
		return { at: [ 8, 15.4, 5.75 ], dir: dir, long: blue ? 1.2 : green ? 0.8 : out ? 1.0 : 0.9, wide: blue ? 0.09 : green ? 0.2 : 0.15, hue: hue };
	};
	let vent = (hue,dir) => ( { cells: [ { at: [0,0,0], passable: true, light: ventLight[hue], parts: crackOnWall, flames: [ jet( hue, dir ) ] } ] } );
	let ventDry = { cells: [ { at: [0,0,0], passable: true, parts: crackOnWall } ] };
	// A pitch vent (Ken, 6 Dec 2026: "sewer, pit and chasm get just a few Pitch vents"): pitch weeping
	// from the crack, a black glossy run down the wall to a little pool at its foot, and burning at the
	// crack, pale and half a naphtha flame's light (pitch's: js/dataBlocks.js, PITCH_BURNING).
	let pitchRun = [
		b( 2, 7.5, 6.5, 9, 15.6, 16, PitchSkin ), b( 0.6, 2, 7, 8.5, 15.6, 16, PitchSkin ), b( 0, 0.6, 6, 10, 15.6, 16, PitchSkin ),
		b( 0, 0.3, 5.5, 10.5, 13.5, 16, PitchSkin ) ];
	let ventPitch = { cells: [ { at: [0,0,0], passable: true, light: [ 8, 7, 5 ], parts: crackOnWall.concat( pitchRun ),
		flames: [ { at: [ 8, 15.4, 5.75 ], dir: Up45, long: 0.6, wide: 0.14, hue: 'pale' } ] } ] };
	// A crack in a floor, flush with it, burning straight up.
	let crackOnFloor = [
		b( 0, 0.4, 5, 7, 7, 8.5, Crack ), b( 0, 0.4, 6.5, 9.5, 7.5, 9, Crack ), b( 0, 0.4, 9, 11, 8.5, 9.5, Crack ), b( 0, 0.4, 7.5, 8.5, 9, 11, Crack ),
		b( 0, 0.2, 3.5, 12.5, 5, 12, Scorch ) ];
	let floorVent = (hue) => ( { symmetric: true, cells: [ { at: [0,0,0], passable: true, light: ventLight[hue], parts: crackOnFloor,
		flames: [ { at: [ 8, 8.3, 0.4 ], dir: Up, long: hue == 'blue' ? 1.1 : 0.8, wide: hue == 'blue' ? 0.1 : 0.17, hue: hue } ] } ] } );

	// ---- glowing mushrooms ----
	// A cap: a dome of three tiers, d across at its brim, its gills glowing (glowcap: its alpha says
	// where); on a stem s across.
	let mushroom = (cx,cy,d,s,h) => [
		...round( s, 0, h, Stem, cx, cy ),
		...round( d, h, h+1, Cap, cx, cy ),
		...round( Math.max( 2, d-2 ), h+1, h+2, Cap, cx, cy ),
		...round( Math.max( 2, d-4 ), h+2, h+2.6, Cap, cx, cy ) ];
	// A small cluster on a floor (where a candle would stand, in a cave), one walks through as one did a candle.
	let glowshroom = { symmetric: true, cells: [ { at: [0,0,0], passable: true, glowMask: true, light: [ 4, 8, 11 ], parts: [].concat(
		mushroom( 7, 8, 6, 2, 4 ), mushroom( 11, 6, 4, 2, 2.5 ), mushroom( 10, 11, 4, 2, 2 ) ) } ] };
	// A big cluster (a prop, against a wall or standing): one tall, two smaller.
	let glowCluster = { symmetric: true, cells: [ { at: [0,0,0], glowMask: true, light: [ 3, 7, 10 ], parts: [].concat(
		mushroom( 7, 8, 12, 4, 8 ), mushroom( 12, 12, 6, 2, 4 ), mushroom( 4, 12, 4, 2, 2.5 ), mushroom( 12, 4, 6, 2, 5 ) ) } ] };

	// The pieces, by key; OilBlocks names each family as a palette does (CANDLES, OIL_FONT_SMALL...).
	let OilPieces = {
		candles: candles( true ), candlesSpent: candles( false ),
		oilFontSmall: fontSmall, oilFontLarge: fontLarge, oilFontDry: fontDry,
		gasLampGreen: gasLamp,
		oilLantern: lantern( Glass, [ 13, 11, 7 ] ), gasLanternGreen: lantern( GlassGreen, [ 5, 12, 7 ] ),
		oilPan: pan, oilLanternWall: lanternWall,
		oilBowl: bowl( 'amber', [ 15, 13, 9 ] ), oilBowlGreen: bowl( 'green', [ 6, 13, 8 ] ), oilBowlDry: bowlDry,
		ventAmberUp: vent( 'amber', Up45 ), ventAmberOut: vent( 'amber', Out ), ventPaleUp: vent( 'pale', Up45 ),
		ventBlueUp: vent( 'blue', Up45 ), ventBlueOut: vent( 'blue', Out ), ventGreenUp: vent( 'green', Up45 ), ventDry: ventDry, ventPitch: ventPitch,
		floorVentAmber: floorVent( 'amber' ), floorVentBlue: floorVent( 'blue' ), floorVentGreen: floorVent( 'green' ),
		glowshroom: glowshroom, glowCluster: glowCluster,
	};
	let OilBlocks = {};
	for( let key in OilPieces ) {
		let p = buildPiece( 'OilPieces', key, OilPieces[key] );
		if( p.cells.length != 1 ) throw new Error( 'OilPieces.'+key+': a light is one block' );
		let NAME = key.replace( /([A-Z])/g, '_$1' ).toUpperCase(), blocks = p.cells[0].blocks;
		OilBlocks[NAME] = p.symmetric ? { FRONT: blocks.FRONT, BACK: blocks.FRONT, LEFT: blocks.FRONT, RIGHT: blocks.FRONT, symmetric: true } : Object.assign( { symmetric: false }, blocks );
	}

	return {
		OilPieces: OilPieces,
		OilBlocks: OilBlocks,
	};
});
