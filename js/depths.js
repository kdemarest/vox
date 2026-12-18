Module.add('depths',function() {

	// Depth and warmth (Ken, 13 Dec 2026; guidance/Core Canon.md, "Warmth follows depth"; the word depth, not level,
	// which is a Legacy's: Ken, 13 Dec 2026). The world is reckoned in depths from the mountain tops down (0) to the
	// deep; play starts at depth 7. Every area stands at a depth (its spec's depth: Compose.area refuses one without),
	// and its warmth follows from it: the depth's own, or a
	// hot place's (steam vents, lava under it), or a deep place the moon's cold comes through (a gate to the moon).
	// The area's conditions (Climate.ofArea) are what the tables are updated by (js/tables.js): a frozen area's
	// shops get a hearth, its water ice. The day's swing (the Squall's +10 °F at night, the Zephyr's −10 °F at dawn)
	// is play's, not generation's: what is built reads the area's own warmth.
	//
	//   warmth   °F of depths 0..7, in order (Core Canon's table)
	//   deeper   °F warmer each level past the table's last (Ken: "every level beyond seven is 10° hotter")
	//   hot      share %: of areas from depth from down, a hot place (Ken: "a one in 10 chance per area ... all the
	//            way up to the shallow valleys, so there will be the occasional Oasis up there"); warmth °F of one
	//            underground, valley °F of one on the surface (Ken: "if underground [80°] or just above freezing in
	//            the surface valleys"), never cooler than its depth's own (vox's reading: a hot place deep down, where
	//            the depth is hotter than 80 °F already, is its depth's); surface: the last depth on the surface (3)
	//   moon     share %: of areas from depth from down that aren't hot, a gate to the moon's cold in it; warmth °F
	//            (vox's choice, 13 Dec 2026: frozen, so ice and icicles; the moon's surface is −200 °F, Core Canon)
	let Depths = {
		play: 7,
		warmth: [ -200, -110, -80, -60, -30, 0, 30, 50 ],
		deeper: 10,
		hot: { share: 10, from: 3, warmth: 80, valley: 35, surface: 3 },
		moon: { share: 5, from: 8, warmth: 0 },
	};

	// The bands of warmth (Ken, 13 Dec 2026: "cold means below 40°F"), each below its bound in °F; what the tables'
	// updates name (Climate: band).
	let Bands = [
		{ name: 'frozen', below: 32 },
		{ name: 'cold', below: 40 },
		{ name: 'mild', below: 80 },
		{ name: 'hot', below: 120 },
		{ name: 'searing', below: Infinity },
	];
	// The fires that warm a space they're in (Ken, 13 Dec 2026: warmth per space), °F each over the area's own: a space
	// whose purpose must have one (its furnishing, js/purposes.js, as the area's updates left it) is warmed by its
	// warmest, to FireWarmth at most (a fire keeps a room comfortable, not hot; a hot place stays as hot). vox's
	// numbers, 13 Dec 2026: a hearth keeps a house above freezing down from the surface's valleys (40 °F at depth 3).
	let Fires = { hearth: 100, oven: 60, cauldron: 40, forge: 120, 'bloomery furnace': 120, 'glass furnace': 120 };
	let FireWarmth = 70;
	// Balgur's breath (guidance/Core Canon.md, "The winds"; Ken, 13 Dec 2026: "the squall drives temp up ten, and
	// opposite that, when balgur is breathing in, cold air [is] pulled from above to drop temp 10"): the day's swing
	// over an area's warmth, by the hour, each wind from its hour to its hour (round midnight where to is less), the
	// rest of the day none. The hours are vox's (13 Dec 2026): the Zephyr at dawn, the Squall through the night.
	// What is built reads the area's own warmth; play settles what the swing changes as the winds turn (js/settle.js).
	let Breath = [
		{ name: 'the Zephyr', from: 5, to: 9, swing: -10 },
		{ name: 'the Squall', from: 21, to: 5, swing: 10 },
	];
	let windAt = (hours) => Breath.find( w => w.from < w.to ? hours >= w.from && hours < w.to : hours >= w.from || hours < w.to ) || null;
	let swingAt = (hours) => { let w = windAt( hours ); return w ? w.swing : 0; };
	// Each swing the day goes through, the still hours' 0 among them.
	let Swings = [ ...new Set( [ 0 ].concat( Breath.map( w => w.swing ) ) ) ];
	// What made an area's warmth: its depth's own, a hot place's, or the moon's cold.
	let Sources = [ 'depth', 'hot', 'moon' ];

	if( Depths.warmth.length != Depths.play+1 ) throw new Error( 'Depths.warmth has '+Depths.warmth.length+' depths, not 0 to play\'s '+Depths.play+' (js/depths.js)' );
	for( let i=1 ; i<Bands.length ; ++i ) if( !( Bands[i].below > Bands[i-1].below ) ) throw new Error( 'Bands: '+Bands[i].name+' isn\'t above '+Bands[i-1].name+' (js/depths.js)' );

	let checkDepth = (depth,where) => {
		if( !Number.isInteger( depth ) || depth < 0 ) throw new Error( where+': depth '+depth+', not a whole number from 0 (the mountain tops) down (js/depths.js)' );
		return depth;
	};
	let bandOf = (warmth) => {
		if( typeof warmth != 'number' || isNaN( warmth ) ) throw new Error( 'Bands: warmth '+warmth+', not °F (js/depths.js)' );
		return Bands.find( b => warmth < b.below ).name;
	};
	// A depth's own warmth, °F.
	let warmthOf = (depth) => {
		checkDepth( depth, 'Depths.warmthOf' );
		return depth < Depths.warmth.length ? Depths.warmth[depth] : Depths.warmth[Depths.play] + Depths.deeper * ( depth - Depths.play );
	};

	let Climate = {
		// An area's conditions: { depth, warmth (°F), band, source (Sources), surface (whether it is on the surface) }.
		// spec: Compose.area's (depth, seed, areaKind); its source, optional, a commission's ask ('depth', 'hot' or
		// 'moon') in place of the seed's roll (a dungeon made for the moon's cold).
		ofArea(spec) {
			let depth = checkDepth( spec.depth, 'Climate ('+spec.organizer+' '+spec.areaKind+' '+spec.seed+')' );
			if( !Number.isInteger( spec.seed ) ) throw new Error( 'Climate: seed '+spec.seed+', not a whole number' );
			let surface = depth <= Depths.hot.surface, source = spec.source;
			let hotHere = depth >= Depths.hot.from, moonHere = depth >= Depths.moon.from;
			if( source === undefined ) {
				let r = new Random.PseudoGenerator();
				r.seed( mixSeed( spec.seed, spec.areaKind, 'conditions', depth ) );
				let roll = r.randomFloat * 100;
				source = hotHere && roll < Depths.hot.share ? 'hot' : moonHere && roll < Depths.hot.share + Depths.moon.share ? 'moon' : 'depth';
			}
			else if( !Sources.includes( source ) ) throw new Error( 'Climate: source '+source+', not one of '+Sources.join(', ') );
			else if( source == 'hot' && !hotHere ) throw new Error( 'Climate: a hot place at depth '+depth+', above depth '+Depths.hot.from+' where they start (Depths.hot.from)' );
			else if( source == 'moon' && !moonHere ) throw new Error( 'Climate: the moon\'s cold at depth '+depth+', above depth '+Depths.moon.from+' where it comes through (Depths.moon.from)' );
			let warmth = source == 'hot' ? Math.max( warmthOf( depth ), surface ? Depths.hot.valley : Depths.hot.warmth ) : source == 'moon' ? Depths.moon.warmth : warmthOf( depth );
			return { depth: depth, warmth: warmth, band: bandOf( warmth ), source: source, surface: surface };
		},
		// A space's conditions in an area's: its warmth the area's, warmed by the warmest fire its purpose must have (row:
		// its purpose's row, the area's, js/tables.js) up to FireWarmth.
		ofSpace(area,row) {
			let heat = 0;
			for( let name of ( row.dress && row.dress.must ) || [] ) if( Fires[name] !== undefined ) heat = Math.max( heat, Fires[name] );	// genuinely optional: a purpose with no dressing has no fire
			let warmth = heat ? Math.max( area.warmth, Math.min( area.warmth + heat, FireWarmth ) ) : area.warmth;
			return Object.assign( {}, area, { warmth: warmth, band: bandOf( warmth ), heat: heat } );
		},
		text(c) { return 'depth '+c.depth+', '+c.warmth+' °F, '+c.band+( c.source == 'depth' ? '' : c.source == 'hot' ? ( c.surface ? ', an oasis' : ', a hot place' ) : ', the moon\'s cold through a gate' ); },
	};

	return { Depths: Depths, Bands: Bands, Fires: Fires, Breath: { winds: Breath, windAt: windAt, swingAt: swingAt, Swings: Swings }, Climate: Climate, DepthParts: { bandOf, warmthOf, Sources } };
});
