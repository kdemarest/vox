Module.add('happenings',function() {

	// Happenings (Ken, 16 Dec 2026: "keep Happenings ultra simple, because community will overwrite it"; "without a real
	// happening system, just one town has night hawks"): what goes on in an area besides its folk and the creatures its
	// rooms are dressed with, a row each, read when an area's entities are made (Entities.happen, js/entities.js). So far
	// only a flock (Flocks, js/entities.js) living in a town:
	//
	//   town	which town: its theme (plan) and seed (js/areas.js, HomeTown is crypt 1)
	//   flock	the kind that flocks there (Senses: flock)
	//   out	when it's out, circling and sweeping (Flocks): 'night', while its town's sun is down (Town.council.sunHours,
	//		js/sun.js: from down to rise); the rest of the day each sits still on its roost, and only one hit hunts
	//		(Ken, 16 Dec 2026, d4: "by day roosting hawks sit still; a hit wakes only the one hit, which then hunts")
	//		It circles over the town's whole cavern, round a middle chosen each night (Ken, 17 Dec 2026: Entities.flockCenter)
	//	hunts	blocks from that middle a hungry one goes for prey it knows of (Entities.preyKnown; Natures, js/entities.js): the
	//		hawks to the town's pen
	//	roosts	where each sits by day: 'gouges', a gouge in the cavern's wall (Gouges, js/cavern.js; Carving.gouge);
	//		'roofs', a building's roof (Ken: "then roost on town roofs or ledges in the Town's cavern walls")
	//	needs	the venues its town must have (TownVenues, js/townVenues.js), which the town places with the always-there ones
	//		(Town.venuesRoll, js/town.js): the hawks' pen, for its chickens
	let Happenings = {
		// The home town (Ken, 17 Dec 2026: "give the home town a pen and move the hawks back"); its pen's chickens the hawks
		// take before people (Ken, 16 Dec 2026, d5).
		'night hawks': { town: { plan: 'crypt', seed: 1 }, flock: 'night hawk', out: 'night', hunts: 90, roosts: [ 'gouges', 'roofs' ], needs: [ 'pasture' ] },
	};
	for( let id in Happenings ) for( let f of [ 'town', 'flock', 'out', 'hunts', 'roosts', 'needs' ] ) if( Happenings[id][f] === undefined ) throw new Error( 'Happenings: '+id+' has no '+f+' (js/happenings.js)' );

	// The happenings in town t (carving.town: its plan and seed), each its row with its id.
	let happeningsIn = (t) => Object.keys( Happenings ).filter( id => Happenings[id].town.plan == t.plan && Happenings[id].town.seed == t.seed ).map( id => Object.assign( { id: id }, Happenings[id] ) );

	return {
		Happenings: Happenings,
		happeningsIn: happeningsIn,
	};
});
