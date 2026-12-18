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
	let Brass = T('brass'), Wax = T('wax'), Oil = T('oil'), Wick = T('obsidian'), Crack = T('vent_crack'), Scorch = T('scorch'), Stain = T('algae_stone');
	let Cap = T('glowcap'), Stem = T('mushroom_stem'), Glass = T('lantern_glass'), GlassGreen = T('lantern_glass_green');
	let Stone = T('polished_andesite'), PitchSkin = T('pitch'), Comb = T('honeycomb'), Emptied = T('honeycomb_empty'), Clay = T('clay'), CaveRock = T('rough_stone');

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
	// One candle, carried (Ken, 14 Dec 2026: "and any candle"): a candle of the three, on a drop of its wax, in the
	// middle of its block (js/play.js, Lights' model); the three taken leave their puddle (Takeable).
	let candleOne = (lit) => {
		let c = candle( 8, 8, 2.5, 6, lit ), cell = { at: [0,0,0], passable: true, parts: [ b( 0, 0.4, 6.5, 9.5, 6.5, 9.5, Wax ) ].concat( c.parts ) };
		if( lit ) Object.assign( cell, { light: [ 7, 5, 3 ], flames: c.flames } );
		return { symmetric: true, cells: [ cell ] };
	};
	let waxPuddle = { symmetric: true, cells: [ { at: [0,0,0], passable: true, parts: [ b( 0, 0.4, 5, 11.5, 5.5, 12, Wax ) ] } ] };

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
	// A font taken down (Takeable; Ken, 14 Dec 2026: "pick up any wall oil lamp and use it in the lantern fashion"): its
	// plate and arm stay on the wall; its cup is carried, drawn lying as these (js/play.js, Lights' model), the cup in
	// the middle of its block, a flame at its brim lit.
	let fontSmallBracket = { cells: [ { at: [0,0,0], passable: true, parts: [ b( 0, 7, 6, 10, 15, 16, Iron ), b( 1.5, 3, 7.25, 8.75, 12, 15, Iron ) ] } ] };
	let fontLargeBracket = { cells: [ { at: [0,0,0], passable: true, parts: fontLargeParts( Oil ).slice( 0, 3 ) } ] };
	let cupSmall = { symmetric: true, cells: [ { at: [0,0,0], passable: true, light: [ 12, 10, 6 ], parts: [
		b( 0, 1, 7, 9, 7, 9, Brass ), b( 1, 3.5, 6, 10, 6, 10, Brass, { top: [ 5.5, 10.5, 5.5, 10.5 ] } ), b( 3.5, 3.7, 6, 10, 6, 10, Oil ) ],
		flames: [ { at: [ 8, 8, 3.7 ], dir: Up, long: 0.5, wide: 0.11, hue: 'amber' } ] } ] };
	let cupLarge = { symmetric: true, cells: [ { at: [0,0,0], passable: true, light: [ 15, 12, 7 ], parts: [
		b( 0, 1.5, 6.5, 9.5, 6.5, 9.5, Brass ), b( 1.5, 4.5, 5, 11, 5, 11, Brass, { top: [ 4.5, 11.5, 4.5, 11.5 ] } ), b( 4.5, 4.7, 5, 11, 5, 11, Oil ) ],
		flames: [ { at: [ 8, 8, 4.7 ], dir: Up, long: 0.8, wide: 0.17, hue: 'amber' } ] } ] };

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

	// A gas lamp's pipe, its lamp taken off by the wrench (Wrenched): the wall lamp's plate and pipe, its nozzle
	// open (dark inside), capped, or burning (its gas lit where it comes out: by a blast, js/gas.js, or a hand,
	// Lamps); a hung lantern's, a pipe down from the block's top to an open end, a cap, or a flame. state:
	// 'open', 'shut' or 'lit'.
	let gasPipeWall = (state) => ( { cells: [ { at: [0,0,0], passable: true, ...( state == 'lit' ? { light: [ 5, 12, 7 ], flames: [ { at: [ 8, 10, 6.6 ], dir: Up, long: 0.5, wide: 0.12, hue: 'green' } ] } : {} ), parts: [
		b( 0, 12, 6, 10, 15, 16, Brass ),
		b( 3, 4.5, 7.25, 8.75, 9.5, 15, Brass ),					// the pipe
		b( 4.5, 6.5, 7.3, 8.7, 9.3, 10.7, Brass ),				// the nozzle
		state == 'shut' ? b( 6.5, 7.3, 7.1, 8.9, 9.1, 10.9, Iron ) : b( 6.5, 6.6, 7.6, 8.4, 9.6, 10.4, Wick ) ] } ] } );	// its cap, or its open end, dark
	let gasPipe = (state) => ( { symmetric: true, cells: [ { at: [0,0,0], passable: true, ...( state == 'lit' ? { light: [ 5, 12, 7 ], flames: [ { at: [ 8, 8, 7.9 ], dir: [ 0, 0, -1 ], long: 0.45, wide: 0.12, hue: 'green' } ] } : {} ), parts: [
		b( 9, 16, 7.3, 8.7, 7.3, 8.7, Brass ),					// the pipe, down from above
		b( 8, 9, 7, 9, 7, 9, Brass ),							// its collar
		state == 'shut' ? b( 7.3, 8, 7.1, 8.9, 7.1, 8.9, Iron ) : b( 7.9, 8, 7.6, 8.4, 7.6, 8.4, Wick ) ] } ] } );	// its cap, or its open end, dark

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
	let bracketParts = [
		b( 8, 14, 7, 9, 15, 16, Iron ),							// its plate
		b( 12.5, 14, 7.4, 8.6, 7, 15, Iron ),						// the arm
		b( 11, 12.5, 7.6, 8.4, 7.6, 8.4, Iron ) ];				// its hook
	let lanternWall = { cells: [ { at: [0,0,0], passable: true, glowMask: true, light: [ 12, 10, 6 ], parts: bracketParts.concat( lanternParts( Glass, 1 ).slice( 0, -1 ) ) } ] };
	// Its lantern taken down (Takeable): the bracket alone.
	let lanternBracket = { cells: [ { at: [0,0,0], passable: true, parts: bracketParts } ] };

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
	// Out (Ken, 7 Dec 2026: "hitting one with your Used open hand douses it"): a pitch vent with
	// its run and no flame; a floor's crack, cold (js/dataBlocks.js, FireFamilies).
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
	let ventPitchDry = { cells: [ { at: [0,0,0], passable: true, parts: crackOnWall.concat( pitchRun ) } ] };
	let floorVentDry = { symmetric: true, cells: [ { at: [0,0,0], passable: true, parts: crackOnFloor } ] };
	// A seep of marsh gas (js/gas.js, zones): a crack in a floor, green-stained round it, leaking gas till it's lit
	// (it burns as a green floor vent: js/dataBlocks.js, GasSeeps).
	let gasSeep = { symmetric: true, cells: [ { at: [0,0,0], passable: true, parts: [
		b( 0, 0.4, 5, 7, 7, 8.5, Crack ), b( 0, 0.4, 6.5, 9.5, 7.5, 9, Crack ), b( 0, 0.4, 9, 11, 8.5, 9.5, Crack ), b( 0, 0.4, 7.5, 8.5, 9, 11, Crack ),
		b( 0, 0.15, 3, 13, 4.5, 12.5, Stain ) ] } ] };

	// ---- glow sticks ----
	// What lights a gas zone, in place of an open flame (Ken, 9 Dec 2026: "we make sure all lights in that volume
	// are glow sticks or otherwise non-igniting"; js/gas.js, calmed): a tube of glowing green glass, cold, in an
	// iron cup on a floor, hung on a cord, or in a clip on a wall (its plate on the wall, as a font's).
	let stick = (z0,z1,x,y) => b( z0, z1, x-0.8, x+0.8, y-0.8, y+0.8, GlassGreen );
	let StickLight = [ 3, 9, 5 ];
	let glowStick = { symmetric: true, cells: [ { at: [0,0,0], passable: true, glowMask: true, light: StickLight, parts: [
		b( 0, 1.5, 6.5, 9.5, 6.5, 9.5, Iron ), stick( 1, 8, 8, 8 ), stick( 0.5, 6, 6.2, 9.6 ) ] } ] };
	let glowStickHung = { symmetric: true, cells: [ { at: [0,0,0], passable: true, glowMask: true, light: StickLight, parts: [
		b( 12, 16, 7.8, 8.2, 7.8, 8.2, Wick ), b( 11.2, 12, 7.2, 8.8, 7.2, 8.8, Iron ), stick( 5, 11.4, 8, 8 ) ] } ] };
	let glowStickWall = { cells: [ { at: [0,0,0], passable: true, glowMask: true, light: StickLight, parts: [
		b( 4, 11, 7, 9, 15, 16, Iron ), b( 6, 7, 7, 9, 12.5, 15, Iron ), b( 9, 10, 7, 9, 12.5, 15, Iron ), stick( 4.5, 11.5, 8, 11.7 ) ] } ] };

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
	// An air vent (Ken, 12 Dec 2026: "air vent is good"): a block of the floor under water, cracked across its top,
	// bubbling air; one in the water right over it breathes (givesAir: js/play.js, frame; js/carve.js, BreathOf),
	// where no pocket of air can be had (js/carve.js, floodTo). A faint glow, to find it in dark water.
	let airVent = { symmetric: true, cells: [ { at: [0,0,0], givesAir: true, light: [ 2, 6, 9 ], parts: [
		b( 0, 15.6, 0, 16, 0, 16, CaveRock ),
		b( 15.6, 16, 3, 8, 6.5, 8, Crack ), b( 15.6, 16, 7, 10, 7.5, 9, Crack ), b( 15.6, 16, 9.5, 13, 8.5, 10, Crack ), b( 15.6, 16, 7.5, 9, 9, 13, Crack ), b( 15.6, 16, 6, 7.5, 3, 7, Crack ) ] } ] };
	// A big cluster (a prop, against a wall or standing): one tall, two smaller.
	let glowCluster = { symmetric: true, cells: [ { at: [0,0,0], glowMask: true, light: [ 3, 7, 10 ], parts: [].concat(
		mushroom( 7, 8, 12, 4, 8 ), mushroom( 12, 12, 6, 2, 4 ), mushroom( 4, 12, 4, 2, 2.5 ), mushroom( 12, 4, 6, 2, 5 ) ) } ] };

	// ---- the bees' hives ----
	// The candles' wax is the bees' (Ken, 6 Dec 2026: "dark adapted, blue striped bees will exist"; 7 Dec:
	// "make the bees"; "bigger hives too. seeing a floor to ceiling hive on a wall would be cool"). A
	// cell's bees: { n, at: [x,y,z] in 16ths, the middle they fly round, reach: blocks they range from
	// it, out: for a hive on a wall, the way out from the wall [x,y], so they keep to the room's side }
	// (js/bees.js draws them; buildPiece turns at and out with the piece).
	// A hive is a column of blocks, each three combs side by side, wax hexes (honeycomb), as wild bees
	// build: hung from a cave's ceiling (Hang: one block, or a top, middles and a foot tapering to
	// rounded ends, the middle comb longest), or on a wall from the floor to the ceiling (Wall: a
	// foot rooted on the floor, middles, a top rooted on the rock above, each rooted on the wall, its
	// combs sheets one before another along it, each a little narrower than the one behind, so the
	// room sees a wall of comb). Each block's combs are taken one tap each (Ken, 7 Dec 2026: "1 wax
	// and 1 honey per comb, and the comb changes visuals but doesn't vanish"; js/play.js, takeComb),
	// drawn emptied: each block has four stages, by its full combs (3 to 0), the outer two taken first,
	// the long middle one last; HiveNext names the block a comb taken leaves.
	let combTex = (full,k) => full > [ 2, 0, 1 ][k] ? Comb : Emptied;	// comb k (0, 1, 2 across) full while more than this are
	let CombAt = [ [ 2, 4.6 ], [ 6.9, 9.5 ], [ 11.4, 14 ] ];		// each comb's slab across the block, thin, in 16ths
	// A comb hung from z1, tapering to a rounded foot at deep (or square at the bottom, deep null).
	let combHung = (a0,a1,z1,deep,tex,across) => {
		let box = (z0,zz,w0,w1) => across ? b( z0, zz, a0, a1, w0, w1, tex ) : b( z0, zz, w0, w1, a0, a1, tex );
		if( deep === null ) return [ box( 0, z1, 1, 15 ) ];
		return [ box( 11, z1, 1, 15 ), box( 7, 11, 2, 14 ), box( 3.5, 7, 3.5, 12.5 ), box( deep, 3.5, 5.5, 10.5 ) ];
	};
	let hang = (full,kind) => {
		let top = kind == 'single' || kind == 'top', foot = kind == 'single' || kind == 'foot';
		let z1 = top ? 15.4 : 16, parts = top ? [ b( 15.4, 16, 1, 15, 1, 15, Scorch ) ] : [];	// its root on the rock
		CombAt.forEach( ([a0,a1],k) => parts.push( ...combHung( a0, a1, z1, foot ? ( k == 1 ? 0.5 : 2.5 ) : null, combTex( full, k ), false ) ) );
		let bees = kind == 'single' ? { n: 18, at: [ 8, 8, 6 ], reach: 2.2 } : kind == 'foot' ? { n: 12, at: [ 8, 8, 4 ], reach: 2.2 } : { n: 9, at: [ 8, 8, 8 ], reach: 2 };
		return { symmetric: true, cells: [ { at: [0,0,0], passable: true, combs: full, bees: bees, parts: parts } ] };
	};
	let wall = (full,kind) => {
		let z0 = kind == 'foot' ? 0.6 : 0, z1 = kind == 'top' ? 15.4 : 16;
		let parts = [ b( 0, 16, 1, 15, 15.2, 16, Scorch ) ];	// its root on the wall (y 16, behind)
		if( kind == 'foot' ) parts.push( b( 0, 0.6, 1, 15, 2, 15.2, Scorch ) );		// on the floor
		if( kind == 'top' ) parts.push( b( 15.4, 16, 1, 15, 2, 15.2, Scorch ) );	// on the rock above
		// Back to front: the front sheet is taken first, the back one last.
		[ [ 12.6, 15.2, 1, 15, 0 ], [ 9.4, 12, 1.8, 14.2, 1 ], [ 6.2, 8.8, 2.8, 13.2, 2 ] ].forEach( ([y0,y1,x0,x1,k]) => parts.push( b( z0, z1, x0, x1, y0, y1, full > k ? Comb : Emptied ) ) );
		return { cells: [ { at: [0,0,0], combs: full, bees: { n: 8, at: [ 8, 5, 8 ], reach: 1.8, out: [ 0, -1 ] }, parts: parts } ] };
	};
	let HiveKinds = { hiveHang: [ hang, 'single' ], hiveHangTop: [ hang, 'top' ], hiveHangMid: [ hang, 'mid' ], hiveHangFoot: [ hang, 'foot' ], hiveWallTop: [ wall, 'top' ], hiveWallMid: [ wall, 'mid' ], hiveWallFoot: [ wall, 'foot' ] };
	let StageWord = [ 'Empty', 'One', 'Two', '' ];	// hiveHang full, hiveHangOne... hiveHangEmpty
	let HivePieces = {};
	for( let key in HiveKinds ) for( let full=0 ; full<=3 ; ++full ) HivePieces[ key+StageWord[full] ] = HiveKinds[key][0]( full, HiveKinds[key][1] );
	// A hive hidden in the rock (Ken, 7 Dec 2026: "an opening into a wall, and you see bees go in and
	// out. if you tap the wall, it crumbles away revealing hive"): the wall's rough rock, and in its
	// face a hole the bees use, dark inside; its bees fly out of it and back in (door). The rest of the
	// hive behind the wall is the wall's own rock (Carving.hangHives; js/play.js, Hidden).
	let hiveHole = { cells: [ { at: [0,0,0], bees: { n: 7, at: [ 8, 2, 8 ], reach: 2.4, out: [ 0, -1 ], door: true }, parts: [
		b( 0, 16, 0, 16, 5, 16, CaveRock ),			// behind the hole: the rock, its back dark (below)
		b( 0, 6, 0, 16, 0, 5, CaveRock ), b( 10, 16, 0, 16, 0, 5, CaveRock ),
		b( 6, 10, 0, 6, 0, 5, CaveRock ), b( 6, 10, 10, 16, 0, 5, CaveRock ),
		b( 6, 10, 6, 10, 4.8, 5, Scorch ) ] } ] };	// the dark inside
	HivePieces.hiveHole = hiveHole;

	// A kept hive, in a town (its park): a stone foot, and on it a clay hive of rings narrowing to a
	// domed top, near two blocks high, the bees' door low at its front. A tap on it takes its honey (Ken,
	// 11 Dec 2026: "tapping a kept hive collects honey, which respawns in, I dont know, however long it
	// respawns in valheim"): Valheim's beehive makes one honey every 20 minutes and holds 4.
	let KeptHoney = { seconds: 1200, most: 4 };
	let ring = (z0,z1,w,more) => b( z0, z1, 8-w, 8+w, 8-w, 8+w, Clay, more );
	let keptHive = { symmetric: true, cells: [
		{ at: [0,0,0], honey: KeptHoney, parts: [ b( 0, 2, 1.5, 14.5, 1.5, 14.5, Stone ), ring( 2, 7, 6.5 ), ring( 7, 12, 6.8 ), ring( 12, 16, 6.3 ), b( 3, 5, 6.5, 9.5, 1.3, 1.5, Scorch ) ] },	// its door
		{ at: [0,0,1], honey: KeptHoney, bees: { n: 14, at: [ 8, 8, 4 ], reach: 2.6 }, parts: [ ring( 0, 4, 5.8 ), ring( 4, 7.5, 4.8 ), ring( 7.5, 10, 3.5, { top: [ 6, 10, 6, 10 ] } ) ] } ] };

	// The pieces, by key; OilBlocks names each family as a palette does (CANDLES, OIL_FONT_SMALL...).
	let OilPieces = {
		candles: candles( true ), candlesSpent: candles( false ), candle: candleOne( true ), waxPuddle: waxPuddle,
		oilFontSmall: fontSmall, oilFontLarge: fontLarge, oilFontDry: fontDry,
		fontSmallBracket: fontSmallBracket, fontLargeBracket: fontLargeBracket, oilCupSmall: cupSmall, oilCupLarge: cupLarge,
		gasLampGreen: gasLamp,
		gasPipe: gasPipe( 'open' ), gasPipeShut: gasPipe( 'shut' ), gasPipeLit: gasPipe( 'lit' ),
		gasPipeWall: gasPipeWall( 'open' ), gasPipeWallShut: gasPipeWall( 'shut' ), gasPipeWallLit: gasPipeWall( 'lit' ),
		oilLantern: lantern( Glass, [ 13, 11, 7 ] ), gasLanternGreen: lantern( GlassGreen, [ 5, 12, 7 ] ),
		oilPan: pan, oilLanternWall: lanternWall, lanternBracket: lanternBracket,
		oilBowl: bowl( 'amber', [ 15, 13, 9 ] ), oilBowlGreen: bowl( 'green', [ 6, 13, 8 ] ), oilBowlDry: bowlDry,
		ventAmberUp: vent( 'amber', Up45 ), ventAmberOut: vent( 'amber', Out ), ventPaleUp: vent( 'pale', Up45 ),
		ventBlueUp: vent( 'blue', Up45 ), ventBlueOut: vent( 'blue', Out ), ventGreenUp: vent( 'green', Up45 ), ventDry: ventDry, ventPitch: ventPitch, ventPitchDry: ventPitchDry,
		floorVentAmber: floorVent( 'amber' ), floorVentBlue: floorVent( 'blue' ), floorVentGreen: floorVent( 'green' ), floorVentDry: floorVentDry,
		gasSeep: gasSeep, glowStick: glowStick, glowStickHung: glowStickHung, glowStickWall: glowStickWall,
		glowshroom: glowshroom, glowCluster: glowCluster, airVent: airVent,
		...HivePieces,
	};
	// The lamps (Ken, 8 Dec 2026: "tapping a light source in the world, whether it's a candle or something
	// else, always puts it out or relights it"): each lit piece by key, its name in what a tap says, and
	// the piece it is put out: named (the candles' spent ones), or, null, one made from it here (lampOut:
	// its parts as they are, no flame, no light, a lantern's glass not glowing), keyed <key>Out. Each
	// block of a lamp gets snuffsTo, the block it's put out to, its out one relightsTo, and both a
	// lampName and a tapBox (the box a tap meets it in: its parts and its flames', js/play.js, castRay).
	// Not lamps: the vents and burning oil (hazards, their own rules: js/fire.js, the hand and the lantern
	// in Use mode), a fuel gone dry (oilFontDry, oilBowlDry: nothing left to burn), the glowing mushrooms;
	// and the town's forges and furnaces (js/dataPieces.js), fires of a trade, not lamps.
	let Lamps = {
		candles: [ 'candles', 'candlesSpent' ], candle: [ 'candle', null ],	// candle: the carried one's model (js/play.js, Lights)
		oilCupSmall: [ 'oil lamp', null ], oilCupLarge: [ 'large oil lamp', null ],	// the carried fonts' models
		oilFontSmall: [ 'oil font', null ], oilFontLarge: [ 'oil font', null ],
		gasLampGreen: [ 'gas lamp', null ],
		oilLantern: [ 'lantern', null ], gasLanternGreen: [ 'gas lantern', null ], oilLanternWall: [ 'lantern', null ],
		oilPan: [ 'pan of oil', null ],
		oilBowl: [ 'bowl of oil', null ], oilBowlGreen: [ 'bowl of gas', null ],
		gasPipeLit: [ 'gas pipe', 'gasPipe' ], gasPipeWallLit: [ 'gas pipe', 'gasPipeWall' ],	// a pipe left open, burning: put out, it leaks (Wrenched)
	};
	let lampOut = (p,key) => Object.assign( {}, p, { cells: p.cells.map( c => { let o = Object.assign( {}, c, { outOf: key } ); delete o.light; delete o.flames; delete o.glowMask; return o; } ) } );
	for( let key in Lamps ) {
		if( !OilPieces[key] ) throw new Error( 'Lamps (js/oilLights.js): '+key+' is no piece of OilPieces' );
		if( Lamps[key][1] !== null ) continue;
		if( OilPieces[key+'Out'] ) throw new Error( 'Lamps: '+key+'Out is a piece already' );
		OilPieces[key+'Out'] = lampOut( OilPieces[key], key );
		Lamps[key][1] = key+'Out';
	}
	let OilBlocks = {};
	for( let key in OilPieces ) {
		let p = buildPiece( 'OilPieces', key, OilPieces[key] );
		if( p.cells.length != 1 ) throw new Error( 'OilPieces.'+key+': a light is one block' );
		let NAME = key.replace( /([A-Z])/g, '_$1' ).toUpperCase(), blocks = p.cells[0].blocks;
		OilBlocks[NAME] = p.symmetric ? { FRONT: blocks.FRONT, BACK: blocks.FRONT, LEFT: blocks.FRONT, RIGHT: blocks.FRONT, symmetric: true } : Object.assign( { symmetric: false }, blocks );
	}

	// Each lamp's blocks linked, lit and out, facing the same way; each a box a tap meets it in.
	let tapBox = (def) => {
		let lo = [ 1, 1, 1 ], hi = [ 0, 0, 0 ];	// x, y, z in blocks
		let grow = (x,y,z) => { for( let [i,v] of [ [0,x], [1,y], [2,z] ] ) { lo[i] = Math.min( lo[i], v ); hi[i] = Math.max( hi[i], v ); } };
		for( let q of def.parts ) { let n = q.indent; grow( n[2], n[4], n[0] ); grow( n[3], n[5], n[1] ); }
		for( let f of def.flames || [] ) {
			let l = Math.hypot( ...f.dir );
			grow( f.at[0]/16 + f.dir[0]/l*f.long, f.at[1]/16 + f.dir[1]/l*f.long, f.at[2]/16 + f.dir[2]/l*f.long );
		}
		let pad = (v,d) => Math.max( 0, Math.min( 1, v+d ) ), P = 1.5/16;	// a little round it, for a finger
		return [ pad( lo[2], -P ), pad( hi[2], P ), pad( lo[0], -P ), pad( hi[0], P ), pad( lo[1], -P ), pad( hi[1], P ) ];
	};
	let NAMEof = (key) => key.replace( /([A-Z])/g, '_$1' ).toUpperCase();
	for( let key in Lamps ) {
		let [ name, out ] = Lamps[key], lit = OilBlocks[ NAMEof( key ) ], dark = OilBlocks[ NAMEof( out ) ];
		if( !dark ) throw new Error( 'Lamps.'+key+': put out it\'s '+out+', no piece of OilPieces' );
		for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) {
			let a = PieceBlocks[ lit[side] ], z = PieceBlocks[ dark[side] ];
			if( !a.light || z.light ) throw new Error( 'Lamps.'+key+': '+lit[side]+' must shine and '+dark[side]+', put out, not' );
			if( ( a.snuffsTo && a.snuffsTo != dark[side] ) || ( z.relightsTo && z.relightsTo != lit[side] ) ) throw new Error( 'Lamps.'+key+': '+lit[side]+' or '+dark[side]+' is another lamp\'s block already (two pieces of one shape)' );
			Object.assign( a, { snuffsTo: dark[side], lampName: name, tapBox: tapBox( a ) } );
			Object.assign( z, { relightsTo: lit[side], lampName: name, tapBox: tapBox( a ) } );	// out, it's met where it was lit
		}
	}

	// The lamps one takes down and carries (Ken, 9 Dec 2026: "maybe some hanging from mine or cave walls. I don't
	// know if the hanging world lanterns are capable but they should be"): by key, the thing it's taken as (js/play.js,
	// Things), and the piece it leaves (null: nothing). Each block of it, lit and out, gets takesAs and takenTo;
	// a tap in reach takes it, lit or out as it was (js/play.js, takeLamp). The green gas lanterns are fed from
	// the marsh gas, and stay.
	// n: how many (genuinely optional: one, but the candles' three). Ken, 14 Dec 2026: "pick up any wall oil lamp ...
	// and any candle": the fonts leave their brackets, the candles their puddle.
	let Takeable = { oilLantern: { as: 'lantern', leaves: null }, oilLanternWall: { as: 'lantern', leaves: 'lanternBracket' },
		oilFontSmall: { as: 'oil lamp', leaves: 'fontSmallBracket' }, oilFontLarge: { as: 'large oil lamp', leaves: 'fontLargeBracket' },
		candles: { as: 'candle', leaves: 'waxPuddle', n: 3 } };
	for( let key in Takeable ) {
		let { as, leaves } = Takeable[key], n = Takeable[key].n || 1;
		if( !Lamps[key] ) throw new Error( 'Takeable (js/oilLights.js): '+key+' is no lamp of Lamps' );
		if( leaves !== null && !OilBlocks[ NAMEof( leaves ) ] ) throw new Error( 'Takeable.'+key+' leaves '+leaves+', no piece of OilPieces' );
		for( let k of [ key, Lamps[key][1] ] ) for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) {
			Object.assign( PieceBlocks[ OilBlocks[ NAMEof( k ) ][side] ], { takesAs: as, takesCount: n, takenTo: leaves === null ? 'AIR' : OilBlocks[ NAMEof( leaves ) ][side] } );
		}
	}

	// The gas lamps a wrench takes off their pipes (Ken, 9 Dec 2026: "using a wrench on the green gas lanterns does
	// take them down, but then green [gas] sprays out, and spreads"; d3: the wrench shuts it again): by key, the
	// thing one gets (null: none) and the pipe it leaves, open, leaking GasLeak blocks of gas a second (js/gas.js);
	// a wrench on an open pipe, or a burning one, shuts it (Pipes: its cap on), on a shut one opens it. Each
	// block, lit and out. An open pipe lit (Ken, 9 Dec 2026: "the blast lights whatever is leaking": js/gas.js;
	// or by hand, as a lamp: Lamps) burns its gas as it comes out, and leaks none; put out, it leaks again.
	let GasLeak = 1;
	let Wrenched = { gasLanternGreen: { gives: 'gas lantern', leaves: 'gasPipe' }, gasLampGreen: { gives: null, leaves: 'gasPipeWall' } };
	let Pipes = { gasPipe: 'gasPipeShut', gasPipeWall: 'gasPipeWallShut' };
	let PipesLit = { gasPipeLit: 'gasPipeShut', gasPipeWallLit: 'gasPipeWallShut' };
	let blocksOf = (key) => { let f = OilBlocks[ NAMEof( key ) ]; if( !f ) throw new Error( 'js/oilLights.js: '+key+' is no piece of OilPieces' ); return f; };
	for( let key in Wrenched ) {
		let { gives, leaves } = Wrenched[key], to = blocksOf( leaves );
		if( !Lamps[key] ) throw new Error( 'Wrenched (js/oilLights.js): '+key+' is no lamp of Lamps' );
		for( let k of [ key, Lamps[key][1] ] ) for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) Object.assign( PieceBlocks[ blocksOf( k )[side] ], { wrenchTo: to[side], wrenchGives: gives } );
	}
	for( let open in Pipes ) {
		let a = blocksOf( open ), z = blocksOf( Pipes[open] );
		for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) {
			Object.assign( PieceBlocks[ a[side] ], { wrenchTo: z[side], leaks: GasLeak } );
			Object.assign( PieceBlocks[ z[side] ], { wrenchTo: a[side] } );
		}
	}
	for( let lit in PipesLit ) {
		let a = blocksOf( lit ), z = blocksOf( PipesLit[lit] );
		for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) PieceBlocks[ a[side] ].wrenchTo = z[side];
	}

	// The kept hive, two blocks high, so no light (each of those one block): built on its own; its
	// cells' blocks (KeptHive.cells[k].blocks.FRONT, from its foot up) the town lays (js/town.js).
	buildPiece( 'KeptHive', 'keptHive', keptHive );

	// Each hive block's next stage, a comb taken (js/play.js, takeComb): by block name, the block with one
	// full comb fewer, facing the same way; an emptied one none.
	let HiveNext = {};
	for( let key in HiveKinds ) for( let full=1 ; full<=3 ; ++full ) {
		let from = OilBlocks[ ( key+StageWord[full] ).replace( /([A-Z])/g, '_$1' ).toUpperCase() ], to = OilBlocks[ ( key+StageWord[full-1] ).replace( /([A-Z])/g, '_$1' ).toUpperCase() ];
		if( !from || !to ) throw new Error( 'HiveNext: '+key+' has no stage with '+( from ? full-1 : full )+' full combs (OilBlocks)' );
		for( let side of [ 'FRONT', 'BACK', 'LEFT', 'RIGHT' ] ) {
			if( PieceBlocks[ from[side] ].combs !== full || PieceBlocks[ to[side] ].combs !== full-1 ) throw new Error( 'HiveNext: '+key+'\'s stages have the wrong full combs ('+from[side]+', '+to[side]+')' );
			HiveNext[ from[side] ] = to[side];
		}
	}

	return {
		OilPieces: OilPieces,
		OilBlocks: OilBlocks,
		HiveNext: HiveNext,
		KeptHive: keptHive,
	};
});
