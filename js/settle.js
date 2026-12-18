Module.add('settle',function() {

	// Settling an area to the present (Ken, 13 Dec 2026: "when we enter a dungeon or any area that has water, but the
	// temperature is a Frozen temperature, won't we need the ability to do instantaneous pass and convert all water to
	// ice? the same thing happens with NPC schedules in a town"; d1, d2 yes). What an area holds that follows the game's
	// clock (js/clock.js) is brought to the hour at once, never played through the hours one was away: as one enters an
	// area (Areas.enter, adopt: js/areas.js), and while one is in it, only as the clock crosses an hour a settler names
	// (Areas.settleFrame, each frame: one comparison). Each settler is a row:
	//   what       a word on it
	//   hours      the hours of the day it settles again at, while one is there
	//   has(area)  whether the area holds anything it settles (an area too warm to freeze has nothing to thaw)
	//   settle(area, time, bodies)   brings the area's world to the clock's time (hours since the game began); bodies,
	//              those in it (the player's, the entities'), to move out of the way of what it changes

	// Frost (js/frost.js): each block that may freeze, frozen or liquid as its warmth is at the hour (its space's own,
	// and Balgur's breath's swing: Breath, js/depths.js). Only a block as the area left it is changed: one dug out, or
	// a pool taken, stays as one left it. A body in a block that freezes is lifted onto the ice.
	let Settlers = {
		frost: {
			what: 'ice frozen and thawed as Balgur\'s breath swings the warmth',
			hours: () => Breath.winds.flatMap( w => [ w.from, w.to ] ),
			has: (area) => !!( area.carving.frost && area.carving.frost.cells && area.carving.frost.cells.length ),
			settle(area,time,bodies) {
				let w = area.world, swing = Breath.swingAt( time % 24 ), n = 0;
				for( let c of area.carving.frost.cells ) {
					let [x,y,z] = c.at, now = w.getBlock( x, y, z ), freeze = Frost.frozenAt( c, swing );
					if( freeze ? now !== c.liquid : now !== c.frozen ) continue;	// as it should be, or changed by someone
					w.setBlock( x, y, z, freeze ? c.frozen : c.liquid );
					++n;
					if( freeze ) for( let b of bodies ) {
						let p = b.pos;
						if( Math.floor( p.x ) == x && Math.floor( p.y ) == y && p.z >= z && p.z < z+1 ) p.z = z + ( c.frozen.half ? 0.5 : 1 );	// onto the ice
					}
				}
				return n;
			},
		},
		// Townsfolk keeping their routines (js/activities.js; the routine mode, js/entities.js): each one out of the
		// player's sight put where its routine has it this hour, doing its activity; those in sight walk there.
		routine: {
			what: 'townsfolk where their routines have them, out of sight',
			hours: () => Array.from( { length: 24 }, (_,h) => h ),
			has: (area) => !!( area.entities && area.entities.list.some( m => m.mode == 'routine' ) ),
			settle: (area) => area.entities.settleRoutines(),
		},
	};
	for( let name in Settlers ) {
		let s = Settlers[name];
		for( let f of [ 'what', 'hours', 'has', 'settle' ] ) if( s[f] === undefined ) throw new Error( 'Settlers.'+name+' has no '+f+' (js/settle.js)' );
		for( let h of s.hours() ) if( !( h >= 0 && h < 24 ) ) throw new Error( 'Settlers.'+name+'.hours has '+h+', not an hour of the day' );
	}

	// Which stretch of the game's days a time is in, for a settler: the day and the last of its hours passed.
	let stretchOf = (s,time) => {
		let day = Math.floor( time/24 ), h = time - day*24, hours = s.hours().slice().sort( (a,b) => a-b );
		let last = hours.filter( x => x <= h ).pop();
		return last === undefined ? ( day-1 )+':'+hours[hours.length-1] : day+':'+last;
	};

	let Settle = {
		Settlers: Settlers,
		// The area brought to time by every settler that has anything in it; area.settled keeps where each stands.
		// Returns { settler: how many it changed (blocks, townsfolk) }.
		area(area,time,bodies) {
			if( !area.world || !area.carving ) throw new Error( 'Settle.area: '+area.name+' has no world or carving' );
			if( !Array.isArray( bodies ) ) throw new Error( 'Settle.area: no bodies (the player\'s, the entities\')' );
			area.settled = area.settled || {};
			let out = {};
			for( let name in Settlers ) {
				let s = Settlers[name];
				if( !s.has( area ) ) continue;
				out[name] = s.settle( area, time, bodies );
				area.settled[name] = stretchOf( s, time );
			}
			return out;
		},
		// Whether the clock has crossed an hour a settler names since the area was settled.
		due(area,time) {
			if( !area.settled ) return true;
			for( let name in Settlers ) if( Settlers[name].has( area ) && area.settled[name] !== stretchOf( Settlers[name], time ) ) return true;
			return false;
		},
		stretchOf: stretchOf,
	};

	return { Settle: Settle };
});
