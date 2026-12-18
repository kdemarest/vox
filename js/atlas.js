Module.add('atlas',function() {

	// The atlas (design.md, The region; Ken, 18 Dec 2026: "once this is in we can really start walking around the
	// world"): the world's places as they join one another. So far that is one chain of regions running east and
	// west, and the home town. A region on the chain knows its place along it (its spec's chain, a whole number: 0 the
	// home region, east counting up, west down); the gates at its ends lead to the regions either side, each to the
	// gate at the other's facing end (js/organizeRegion.js, GateLeads: west, east). So walking east and back west
	// comes back to the same valley, made again from the same seed. Each place is made the first time one goes
	// there, as every area is (js/areas.js).
	//
	// The home town opens off the home region (Ken, 18 Dec 2026, a4: one still starts in the town): its gate back
	// leads to the home region's gate 'town', and that gate leads to it (GateLeads.town, home).

	let WorldSeed = 1;	// the one world so far: each region's seed is fixed by it and the region's place
	let Seeds = 100000;	// a region's seed is under this, as a gate's dungeon's is (js/areas.js, DungeonSeeds)
	let HomeChain = 0;	// the place along the chain of the region the home town opens off
	// Each region on the chain, for now: the one kind of region built (RegionShapes, js/organizeRegion.js), in its rock.
	let Chain = { regionKind: 'subterraneanValley', plan: 'cave' };

	// The spec of the region at place i along the chain (js/areas.js: an area's spec).
	let region = (i) => {
		if( !Number.isInteger(i) ) throw new Error( 'Atlas.region: a place along the chain is a whole number, not '+i );
		return { kind: 'region', plan: Chain.plan, regionKind: Chain.regionKind, seed: mixSeed( WorldSeed, 'region', i ) % Seeds, depth: Depths.play, chain: i };
	};
	// Where a new game starts (Ken, 3 Dec 2026: "start the player in town"): crypt seed 1 has a magic sun and two plazas.
	let home = { kind: 'town', plan: 'crypt', seed: 1, depth: Depths.play, region: { spec: region( HomeChain ), gate: 'town' } };

	return {
		Atlas: {
			region: region,
			home: home,
			homeChain: HomeChain,
		},
	};
});
