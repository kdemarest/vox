Module.add('sights',function() {

	// Places to see (Ken, 3 Dec 2026: "when I have loaded a world, I would like some buttons that
	// teleport me to places where I can see the important or interesting things you're talking about.
	// each button should just be a brief explanation of what it takes me to"). The pack's first page
	// has a button, Places to see, that opens a page of them: each a brief line, and a tap puts one
	// where one sees it well, facing it (Sights.go).
	//
	// The list comes from the world itself, from what its generators recorded, never from lists
	// written per seed: a dungeon's climax, the chasm (js/rift.js, Pull: the room it was aimed
	// through, its line), the river's spring and its end (js/river.js: source, teleport, RV), a
	// pit's shaft, bridges, waterfall and ways down behind (js/pit.js), the key on its plinth and the
	// locked door (the rooms' loot, Carving.doors), the way home and the way to town (Carving.home,
	// townDoor), a trap of each kind (Carving.trapSites), the hall pieces' add-ons (js/hall.js),
	// the rooms' pits (js/roomDistricts.js), niches whose dead rise, then the rooms by purpose; in a
	// town, the magic sun where it hangs now, the gates, the market, the inn, the park's fountain
	// and the buildings by venue (js/town.js, js/townVenues.js). The notable first, Most at most.
	//
	// Each sight is { what, at: the world point to look at, dist: how far to stand from it, near:
	// a world point to stand near (optional: e.g. a room's main doorway, so one sees the room as one
	// comes in), away: [dx,dy] the side of it to stand on (optional: a gate's or a teleporter's front) }.
	// Where one stands is found when the sight is gone to (view), in the world as it is then: a place
	// to stand on solid footing, in no water, ladder, teleporter or trap's way, that the walk check
	// reached from the entry (so one can walk on from it), with nothing between the eye and the sight.
	//
	//   Sights.of( carving, play )	the list (the town's sun where it hangs now; the rest kept per carving)
	//   Sights.go( play, sight )	there, facing it; a notice says what it is
	//   Sights.menu( menu, play )	the pack's button and its page (index.html)

	let { Mat } = CarveParts;
	let Most = 14;			// sights listed at most: "a dozen or so, the notable first"
	let Eye = 1.7;			// m: one's eye over one's feet, standing (js/body.js, getEyeHeight)
	let Reach = 14;			// blocks round a sight looked through for a place to stand
	let Below = 16, Above = 5;	// blocks under and over the sight's height looked through (a hoisted sun is 14 over the ground)
	let Nearest = 1.5;		// blocks across: no nearer than this, so one isn't standing in it
	let Tried = 300;		// places tried for a clear view, the best first
	let FadeMs = 450;		// the fade in from black on arrival

	let kept = new WeakMap();	// carving → its sights (all but the live sun)

	// A world point from a grid block: its middle, up above its feet.
	let mid = (c,at,up) => { let [x,y,z] = c.worldPos( at ); return [ x+0.5, y+0.5, z+up ]; };
	// A room's id and purpose, as the overview and the tools say it: "R2, the guardroom".
	let roomName = (c,id) => {
		let room = c.layout.rooms[id];
		if( !room ) throw new Error( 'Sights: no room '+id+' in the layout' );
		return room.beat.purpose ? id+', the '+room.beat.purpose : id;
	};
	// The middle block of room id's doorway from hall, on its floor, as a world point; else its first doorway's.
	let doorOf = (c,id,hall) => {
		let d = c.doorways.find( d => d.room == id && d.hall == hall ) || c.doorways.find( d => d.room == id );
		if( !d ) return null;	// a room with no hall's doorway (one opening straight into the next): stand anywhere
		let z = Math.min( ...d.blocks.map( b => b[2] ) );
		return mid( c, [ d.cols[1][0], d.cols[1][1], z ], 1 );
	};
	// How far to stand from a room's middle, by its size: back enough to see most of it.
	let roomDist = (c,id) => {
		let p = c.roomPieces && c.roomPieces[id];
		if( !p ) throw new Error( 'Sights: room '+id+' has no piece (Carving.roomPieces)' );
		return Math.max( 4, Math.min( 9, Math.max( p.w, p.d )*0.45 ) );
	};

	// ---------- a dungeon's ----------

	function dungeonSights(c) {
		let out = [], story = c.story;
		if( !story || !story.main ) throw new Error( 'Sights: the carving has no story (Carving.story.main)' );
		let main = story.main, rooms = c.layout.rooms;
		let before = (id) => { let n = main.findIndex( b => b.id == id ); return n > 0 ? main[n-1].id : null; };
		let room = (id,what) => ({ what: what || roomName(c,id), at: mid( c, c.standIn( rooms[id] ), 1.2 ), dist: roomDist(c,id), near: doorOf( c, id, before(id) ) });
		let shown = new Set();	// rooms given a line of their own

		// The climax, where the main path ends.
		let climax = main.filter( b => b.kind == 'room' && b.role == 'climax' )[0];
		if( !climax ) throw new Error( 'Sights: the story\'s main path has no climax room' );
		out.push( room( climax.id, roomName( c, climax.id )+': the climax' ) );
		shown.add( climax.id );

		// A pit's own (js/pit.js): its shaft, bridges, waterfall and ways down behind.
		let org = c.layout.organizer;
		if( org ) {
			if( org.constructor.name != 'Pit' ) throw new Error( 'Sights: the layout\'s Organizer is a '+org.constructor.name+', which has no sights (js/sights.js knows the Pit)' );
			out.push( ...pitSights( c, org ) );
		}

		// The chasm (js/rift.js): across the way through the room it was aimed through (Pull).
		if( c.rift ) {
			let r = c.rift;
			if( typeof r.line != 'function' || !r.aimed ) throw new Error( 'Sights: the chasm has no line or room it was aimed through (js/rift.js, Pull.aim)' );
			let u = r.middle, v = r.line( Math.floor(u) ) + r.apart/2, z = c.standIn( rooms[r.aimed] )[2];
			let [x,y] = r.alongX ? [ u, v ] : [ v, u ];
			out.push( { what: 'the chasm splitting '+roomName( c, r.aimed ), at: [ x - c.grid.x0, y - c.grid.y0, z - c.grid.z0 + 0.5 ], dist: 5, near: mid( c, c.standIn( rooms[r.aimed] ), 1 ) } );	// from the room's floor at its rim, not the canyon's
		}

		// The river (js/river.js): its spring, and its end, RV or a teleporter.
		let rv = c.river;
		if( rv && !rv.none ) {
			if( !rv.springMouth || !rv.first ) throw new Error( 'Sights: the river has no mouth, where it comes into its first room, or no first room (River.spring)' );
			let kind = rv.springKind == 'shaft' ? 'down a shaft' : rv.springKind == 'ceiling' ? 'from the ceiling' : rv.springKind == 'floor' ? 'up through the floor' : 'from the wall';
			out.push( { what: 'the river\'s spring, '+kind+' in '+rv.first.room.id, at: mid( c, rv.springMouth, 0.5 ), dist: 5 } );
			if( !rv.teleport ) throw new Error( 'Sights: the river has no teleporter at its end (River.teleportAtEnd, cutVault)' );
			out.push( rv.stats.rv
				? { what: 'the river\'s end: RV, its chest and teleporter home', at: mid( c, rv.stats.rv.at, 1 ), dist: 4 }
				: { what: 'the teleporter at the river\'s end', at: mid( c, rv.teleport, 1 ), dist: 4 } );
		}

		// The key on its plinth (the rooms' loot), and the locked door it opens (Carving.doors).
		for( let id of Object.keys( rooms ).sort() ) {
			let columns = c.columns[id];
			for( let l of rooms[id].dress.loot ) {
				if( l.kind != 'plinth' ) continue;
				let col = columns[ CarveParts.ck( l.bx, l.by ) ];
				if( !col ) throw new Error( 'Sights: '+id+'\'s plinth at local ('+l.bx+','+l.by+') has no block column' );
				out.push( { what: 'the key on its plinth in '+id+( l.name != 'iron key' ? ', the '+l.name+' beside it' : '' ), at: mid( c, [ col.x, col.y, col.feet ], 0.8 ), dist: 3 } );
			}
		}
		for( let d of c.doors ) {
			let hole = d.blocks.find( b => c.grid.get( ...b ) == Mat.KEYHOLE );
			if( !hole ) throw new Error( 'Sights: the locked door at the end of '+d.hall+' has no keyhole (Carving.lockDoors)' );
			let line = c.layout.halls[d.hall].line;	// the block before its doorway, or the nearest one stands on
			out.push( { what: 'the locked door at the end of '+d.hall, at: mid( c, hole, 0 ), dist: 3, near: mid( c, c.lineStandNear( line, line.length-2, d.hall ), 1 ) } );
		}

		// The way home, off the climax's spur.
		if( !c.home ) throw new Error( 'Sights: the carving has no way home (Carving.homeDoor)' );
		out.push( { what: 'the way home: the violet teleporter in '+c.home.room, at: mid( c, c.home.at, 1 ), dist: 4, away: [ c.home.facing.x, c.home.facing.y ] } );

		// A trap of each kind (js/traps.js), where the carving put it.
		if( !c.trapSites ) throw new Error( 'Sights: the carving has no trap sites (the Finish (js/finish.js): Traps.sites)' );
		let kinds = new Set();
		for( let s of c.trapSites ) {
			if( kinds.has( s.kind ) ) continue;
			kinds.add( s.kind );
			let where = /^([A-Z]+[0-9]+)'s/.exec( s.why ), inIt = where ? ' in '+where[1] : ' at '+s.why;	// its why names its room or hall first, or the door (js/traps.js)
			if( s.plates ) out.push( { what: 'a fire gout trap, '+s.plates.length+' plates'+inIt, at: mid( c, s.plates[ Math.floor( s.plates.length/2 ) ], 1 ), dist: 4 } );
			else if( s.nozzle ) out.push( { what: 'a fireball shooter'+inIt, at: [ ...mid( c, s.nozzle, 0.5 ) ].map( (v,i) => i < 2 ? v + s.face[i]*0.5 : v ), dist: 4, away: s.face } );
			else if( s.button ) out.push( { what: 'a wall spear trap'+inIt, at: mid( c, s.wall, 0.5 ), dist: 4 } );
			else throw new Error( 'Sights: a trap site of kind '+s.kind+' with no plates, nozzle or button (js/traps.js)' );
		}

		// The oil (Carving.layOil): lamps on a balcony or a loggia, one vent of each kind, a seep.
		if( !c.oil ) throw new Error( 'Sights: the carving has no oil (Carving.layOil)' );
		let ledge = c.oil.lamps.find( l => /(balcony|loggia)$/.test( l[3] ) );
		if( ledge ) out.push( { what: 'lamps on '+ledge[3]+', seen from below', at: mid( c, ledge, 0.5 ), dist: 6 } );
		let ventWords = { VENT_BLUE: 'a blue jet', VENT_GREEN: 'a marsh-gas vent, green,', VENT_PITCH: 'a pitch vent' }, vented = new Set();
		for( let v of c.oil.vents ) {
			if( vented.has( v[4] ) ) continue;
			if( !ventWords[v[4]] ) throw new Error( 'Sights: an oil vent of kind '+v[4]+', which has no words (js/sights.js, ventWords)' );
			vented.add( v[4] );
			out.push( { what: ventWords[v[4]]+( /^over /.test( v[3] ) ? ' ' : ' in ' )+v[3], at: mid( c, v, 0.5 ), dist: 4 } );
		}
		let seep = c.oil.seeps[0];
		if( seep ) out.push( { what: 'a seep of '+( seep.lit ? 'burning ' : '' )+seep.oil+' in '+seep.hall, at: mid( c, seep.at[0], 0.9 ), dist: 4 } );
		// A wild hive (Carving.hangHives; js/bees.js): one, on a wall from floor to ceiling if one is, else
		// hung; in a garden or grotto first; looked at in its middle.
		let garden = h => /garden|grotto/.test( c.layout.rooms[h[3]].plan.program.purpose );
		let hive = [ h => h[4] == 'wall' && garden(h), h => h[4] == 'wall', h => h[4] == 'hang' && garden(h), h => h[4] == 'hang' ].reduce( (f,test) => f || c.oil.hives.find( test ), null );
		let hidden = c.oil.hives.find( h => h[4] == 'hidden' );
		if( hidden ) out.push( { what: 'bees going in and out of a hole in the rock in '+hidden[3]+': a hive hidden there, a tap to find', at: mid( c, [ hidden[0], hidden[1], hidden[2] - hidden[5] + 2 ], 0.5 ), dist: 3 } );
		if( hive ) out.push( { what: ( hive[4] == 'wall' ? 'a wild hive on a wall, floor to ceiling,' : 'a wild hive hung from the ceiling,' )+' its bees round it, in '+hive[3], at: mid( c, [ hive[0], hive[1], hive[2] - Math.floor( hive[5]/2 ) ], 0.5 ), dist: hive[4] == 'wall' ? 3 + hive[5]/2 : 4 } );

		// The halls' add-ons (js/hall.js): one of each kind, where one stands in it, through the chasm's pull.
		let addOns = { loggia: 'a loggia over', balcony: 'a balcony over', stub: 'a stub off', alcoves: 'alcoves in' };
		let had = new Set();
		if( !c.hallPieces ) throw new Error( 'Sights: the carving has no hall pieces (the Finish (js/finish.js)HallPiece)' );
		for( let id of Object.keys( c.hallPieces ).sort() ) {
			let h = c.hallPieces[id], a = h.piece.at;
			for( let ad of h.addons ) {
				if( had.has( ad.kind ) ) continue;
				if( !addOns[ad.kind] ) throw new Error( 'Sights: a hall add-on of kind '+ad.kind+', which has no words (js/sights.js, addOns)' );
				had.add( ad.kind );
				out.push( { what: addOns[ad.kind]+' '+id, at: mid( c, [ ...c.pullAt( ad.reach[0]+a.x, ad.reach[1]+a.y ), ad.reach[2]+a.z ], 1 ), dist: 5 } );
			}
		}

		// The rooms' pits (js/roomDistricts.js): each room's deepest.
		for( let id of Object.keys( rooms ).sort() ) {
			let ds = rooms[id].plan.districts;
			if( !ds ) continue;	// a plan with levels of its own has no districts (RoomOffer)
			let pit = null;
			for( let s of ds.districts ) if( s.height < 0 && ( !pit || s.height < pit.height ) ) pit = s;
			if( !pit ) continue;
			let col = pit.blocks.map( ([bx,by]) => c.columns[id][ CarveParts.ck( bx, by ) ] ).find( col => col );
			if( !col ) throw new Error( 'Sights: '+id+'\'s pit '+pit.name+' has no block column' );
			out.push( { what: 'a pit '+( -pit.height )+' deep in '+roomName( c, id ), at: mid( c, [ col.x, col.y, col.feet ], 0.5 ), dist: 5 } );
		}

		// Niches whose dead rise (js/entities.js), one.
		let sleeper = c.niches.find( n => n.niche.sleeper );
		if( sleeper ) out.push( { what: 'burial niches whose dead rise'+( sleeper.room ? ', in '+sleeper.room : '' ), at: mid( c, sleeper.blocks[1], 0.5 ), dist: 4 } );

		// The way back to town, in the entry's wall.
		if( !c.townDoor ) throw new Error( 'Sights: the carving has no way to town (Carving.cutTownDoor)' );
		out.push( { what: 'the blue teleporter back to town, in '+c.townDoor.room, at: mid( c, c.townDoor.at, 1 ), dist: 4, away: [ c.townDoor.facing.x, c.townDoor.facing.y ] } );

		// The rest of the rooms by purpose: the main path's, then the spurs'.
		for( let b of main.concat( story.beats.filter( b => !main.includes( b ) ) ) ) {
			if( b.kind != 'room' || shown.has( b.id ) || b === story.entry ) continue;
			shown.add( b.id );
			out.push( room( b.id ) );
		}
		return out;
	}

	// A pit's (js/pit.js; design.md, The pit): its shaft from the top, its bridges, its waterfall,
	// its floor, and its ways down behind a room. In its blocks: the shaft's middle is block 0,0.
	function pitSights(c,pit) {
		let out = [], g = c.grid, w = (x,y,z) => [ x - g.x0, y - g.y0, z - g.z0 ];
		let top = pit.levels[0], bottom = pit.levels[ pit.levels.length-1 ];
		if( !top || !pit.cutDone ) throw new Error( 'Sights: the pit has no levels or wasn\'t cut (Pit.cut)' );
		let across = 2*pit.rad+1;
		// From the top level's rim, looking down the shaft.
		let ring = pit.ring[0];
		out.push( { what: 'the shaft from the top, '+pit.levels.length+' levels down', at: w( 0.5, 0.5, top.z - 3 ), dist: across/2 + 2, near: w( ring.x+0.5, ring.y+0.5, top.z ) } );
		for( let hall of pit.halls ) {
			if( !hall.bridge ) continue;
			let over = c.layout.halls[hall.id].line.filter( p => pit.inShaft( p.x, p.y ) );	// its blocks over the round shaft (js/pit.js, inShaft)
			let p = over[ Math.floor( over.length/2 ) ];
			if( !p ) throw new Error( 'Sights: the pit\'s bridge '+hall.id+' has no block over the shaft' );
			out.push( { what: 'the bridge across the shaft, '+hall.id+' from '+hall.a.id+' to '+hall.b.id, at: w( p.x+0.5, p.y+0.5, p.feet ), dist: 6 } );
		}
		if( pit.cutDone.fall ) {
			let [x,y] = pit.cutDone.fall;
			out.push( { what: 'the waterfall down the shaft\'s side to its pool', at: w( x+0.5, y+0.5, ( bottom.z + pit.top )/2 ), dist: across/2 + 2 } );
		}
		out.push( { what: 'the shaft\'s floor, at the bottom', at: w( 0.5, 0.5, pit.bottom + 1 ), dist: across/2 } );
		for( let hall of pit.halls ) {
			if( !hall.behind ) continue;
			let line = c.layout.halls[hall.id].line, p = line[ Math.floor( line.length/2 ) ];
			if( !Number.isInteger( p.feet ) ) throw new Error( 'Sights: the pit\'s way down '+hall.id+' has a block with no feet (js/bluLayout.js, BluDungeon)' );
			out.push( { what: 'the way down behind '+hall.a.id+', through the rock ('+hall.id+')', at: w( p.x+0.5, p.y+0.5, p.feet + 1 ), dist: 3 } );
			break;	// one
		}
		return out;
	}

	// ---------- a town's ----------

	function townSights(c,town) {
		let out = [], d2w = (at,up) => mid( c, at, up );
		let things = town.standIns.concat( town.pieces );	// what's in the buildings and places: stand-ins and pieces (js/dataPieces.js)
		out.push( null );	// the sun's place, filled live (of)
		let p = town.mainPlaza, g0 = town.gates[0];
		out.push( { what: 'the '+town.gates.length+' gates to the dungeons, round '+p.id, at: d2w( g0.at, 1 ), dist: 5, away: g0.face } );
		let district = (d,what,up) => {
			let s = things.find( s => s.id == d.id );
			if( s ) return { what: what, at: d2w( s.at, 0.5 ), dist: 5, near: d.door ? d2w( [ ...d.door.front[1], 0 ], 0 ) : null };
			if( d.door ) return { what: what, at: d2w( [ ...d.door.front[1], 0 ], 1.5 ), dist: 6, away: d.door.face };
			return { what: what, at: d2w( d.standAt, up ), dist: Math.max( 5, Math.min( 9, Math.max( d.w, d.h )*0.5 ) ) };
		};
		let name = (d) => d.venue ? d.venue.type.name : d.k.name;
		out.push( district( town.market, 'the market '+town.market.id+', its '+town.market.room.places.length+' stalls', 1 ) );
		out.push( district( town.inn, 'the inn '+town.inn.id+' (the tavern), where the traders lodge', 1 ) );
		let park = town.park;
		if( !park ) throw new Error( 'Sights: the town has no park (js/town.js, venuesRoll: every town has one)' );
		out.push( district( park, 'the park '+park.id+' and its fountain', 1 ) );
		// The mansions, then the buildings and places by venue, those with things in them first.
		let rest = town.districts.filter( d => d !== town.market && d !== town.inn && d !== park && d !== p && ( d.kind == 'mansion' || d.venue ) );
		rest.sort( (a,b) => ( b.kind == 'mansion' ) - ( a.kind == 'mansion' ) || things.some( s => s.id == b.id ) - things.some( s => s.id == a.id ) || ( a.id < b.id ? -1 : 1 ) );
		for( let d of rest ) {
			let ins = things.filter( s => s.id == d.id && s.what != name(d) ).map( s => s.what );
			let what = 'the '+name(d)+' '+d.id+( ins.length ? ': '+[ ...new Set( ins ) ].join( ', ' ) : '' );
			out.push( district( d, what, 1 ) );
		}
		// The plazas' statues and the like, a thing in a district not yet shown.
		for( let s of things ) {
			if( out.some( o => o && o.what.includes( ' '+s.id ) ) ) continue;
			out.push( { what: 'the '+s.what+' in '+s.id, at: d2w( s.at, 0.5 ), dist: 5 } );
		}
		return out;
	}

	// ---------- the dropdown's labels ----------

	let queryParams = (q) => { let o = {}; for( let [k,v] of new URLSearchParams( q ) ) if( k != 'view' && k != 'fast' ) o[k] = v; return o; };
	let LineMost = 90;		// characters of a label's words a line keeps
	// Words that name a feature, to match a label's place without coordinates to a sight the
	// generators recorded (labelSights): each the words of the label, and of the sight's line.
	let Features = [ 'bridge', 'waterfall', 'shaft', 'chasm', 'river', 'spring', 'RV', 'teleporter', 'way home', 'way down', 'behind', 'gate', 'sun', 'market', 'inn', 'tavern', 'park', 'fountain', 'palace', 'barracks', 'loggia', 'balcony', 'stub', 'alcoves', 'pit', 'key', 'locked door', 'trap', 'gout', 'shooter', 'spear', 'niches', 'climax' ];
	// A label's word for a block one can check is there (labelSpot): the word nearest before its
	// coordinates, and the block types it means; any other place is checked only for being sensible.
	let Strict = [ [ /teleporter/i, /TELEPORTER/ ], [ /obelisks?/i, /OBELISK/ ], [ /portcullis(es)?/i, /PORTCULLIS/ ], [ /\bdoors?\b/i, /DOOR|PORTCULLIS/ ], [ /\bplates?\b/i, /PLATE/ ], [ /shooter|nozzle/i, /NOZZLE/ ], [ /spear|button/i, /SPEAR/ ], [ /\bvines?\b/i, /VINE/ ], [ /calcite/i, /CALCITE/ ], [ /timbers?/i, /TIMBER|LINTEL|POST/ ], [ /ladder/i, /LADDER/ ], [ /\bribs?\b/i, /CLIMBING/ ], [ /caryatids?/i, /CARYATID/ ], [ /\bherms?\b/i, /HERM/ ], [ /steles?/i, /STELE/ ], [ /pediment/i, /PEDIMENT/ ], [ /crepidoma/i, /CREPIDOMA/ ], [ /balustrades?/i, /BALUSTRADE/ ], [ /keystone/i, /KEYSTONE/ ], [ /coffer/i, /COFFER/ ], [ /barrel vault|dome/i, /COFFER/ ], [ /cornice/i, /CORNICE/ ], [ /architrave/i, /ARCHITRAVE/ ], [ /base course/i, /BASE_COURSE/ ], [ /half-columns?/i, /HALF_COLUMN/ ], [ /\bvases?\b/i, /VASE/ ], [ /niches with urns/i, /NICHE_URN/ ], [ /lamps?|lanterns?/i, /LANTERN|PAN|LAMP/ ], [ /\bvents?\b|\bjets?\b/i, /VENT/ ], [ /naphtha/i, /NAPHTHA/ ], [ /\bpitch\b/i, /PITCH/ ], [ /\bfonts?\b/i, /FONT/ ], [ /\bhives?\b/i, /HIVE/ ] ];
	let ids = (text) => text.match( /\b(?:SH\d+|[A-Z]\d+|[a-z]\d)\b/g ) || [];	// R2, SH1, P0; a town's b0, s0 (not a decision's b31)
	// A label's words, tidied into a line: no brackets, no "at" or "and" left hanging, not too long.
	let tidy = (text) => {
		let t = text.replace( /[()]/g, ' ' ).replace( /\s+/g, ' ' ).trim().replace( /^[a-z]+ \d+,\s*/i, '' );	// not the label's "crypt 2, "
		for( let k=0 ; k<4 ; ++k ) t = t.replace( /^(and|e\.g\.|or|,)\s*/i, '' ).replace( /(\s*(,|\bat|\band|\be\.g\.|\bstanding in it|\bits foot|\bthe places? (are|is)))+\s*$/i, '' ).trim();
		return t.length > LineMost ? t.slice( 0, LineMost-1 )+'…' : t;
	};
	// A label's spot at world block x,y,z (as a tap shows it): a sight looking at it, or a stale line
	// saying why it isn't sensible in the world as built now (outside it, in rock, or not the block
	// its word names), never moved to somewhere near.
	function labelSpot(c,world,text,x,y,z,word) {
		let g = c.grid, at = [ x, y, z ];
		let stale = (why) => ({ what: 'STALE ★ '+text, at: at, stale: '('+at+') '+why+': the label needs refreshing (js/overview.js, Looks)' });
		if( !g.has( x+g.x0, y+g.y0, z+g.z0 ) ) return stale( 'is outside this world' );
		let b = world.getBlock( x, y, z ), open = (dx,dy,dz) => { let n = world.getBlock( x+dx, y+dy, z+dz ); return n.passable || n.isFluid; };
		let nearOpen = open(0,0,1) || open(0,0,-1) || open(1,0,0) || open(-1,0,0) || open(0,1,0) || open(0,-1,0);
		if( !b.passable && !b.isFluid && !nearOpen ) return stale( 'is solid rock ('+b.id+')' );
		if( word ) {
			let [ name, re ] = word, found = false;
			for( let dx=-2 ; dx<=2 && !found ; ++dx ) for( let dy=-2 ; dy<=2 && !found ; ++dy ) for( let dz=-2 ; dz<=2 ; ++dz ) if( re.test( world.getBlock( x+dx, y+dy, z+dz ).id ) ) { found = true; break; }
			if( !found ) return stale( 'has no '+name+' within 2 blocks (it is '+b.id+')' );
		}
		// Look at the place over a floor or a top, else at the block itself.
		let look = b.passable || b.isFluid ? [ x+0.5, y+0.5, z+0.8 ] : open(0,0,1) ? [ x+0.5, y+0.5, z+1.2 ] : [ x+0.5, y+0.5, z+0.5 ];
		return { what: '★ '+text, at: look, dist: 4, label: true };
	}
	// The sights a dropdown label names: each spot it gives with coordinates, its words the clause's
	// before them; each place it names without, a sight the generators recorded (gen) that shares its
	// id or feature, or the room or hall by that id. A clause naming neither gives none.
	function labelSights(c,world,label,gen) {
		let out = [], last = '', lastWord = null, taken = new Set();
		for( let clause of label.split( /;\s+|:\s+/ ) ) {
			let triples = [ ...clause.matchAll( /(-?\d+),(-?\d+),(-?\d+)/g ) ];
			if( triples.length ) {
				let from = 0;
				for( let m of triples ) {
					let seg = clause.slice( from, m.index ), text = tidy( seg ), own = ids( clause.slice( 0, m.index ) ).pop();
					from = m.index + m[0].length;
					if( text.length < 4 ) text = last;	// "(47,21,18 and 47,23,18)": the words before the first
					else last = text;
					if( !text ) text = 'the place in this label';
					if( own && !ids( text ).length ) text = own+': '+text;
					text += ' ('+m[1]+','+m[2]+','+m[3]+')';	// as a tap shows it; two spots one wording tells apart
					// The block word nearest before the spot, in its own words, or the first spot's for an "and".
					let word = null, at = -1;
					for( let w of Strict ) { let k = seg.search( w[0] ); if( k >= 0 && k > at ) { at = k; word = [ seg.match( w[0] )[0].toLowerCase(), w[1] ]; } }
					if( !word && tidy( seg ).length < 4 ) word = lastWord;
					lastWord = word;
					out.push( labelSpot( c, world, text, +m[1], +m[2], +m[3], word ) );
				}
				continue;
			}
			let words = tidy( clause );
			if( words.length >= 4 ) last = words;
			// No coordinates: each part of it naming an id or a feature, matched to what was recorded.
			for( let part of clause.split( /,\s+/ ) ) {
				let pid = ids( part ), feats = Features.filter( f => new RegExp( '\\b'+f+'\\b', 'i' ).test( part ) );
				if( !pid.length && !feats.length ) continue;
				let best = null, bestScore = 0;
				for( let s of gen ) {
					if( taken.has(s) ) continue;
					let score = 2*pid.filter( id => new RegExp( '\\b'+id+'\\b' ).test( s.what ) ).length + feats.filter( f => new RegExp( '\\b'+f+'\\b', 'i' ).test( s.what ) ).length;
					if( score > bestScore ) { best = s; bestScore = score; }
				}
				let text = tidy( part );
				if( text.length < 4 ) continue;
				if( best && bestScore >= 2 ) { taken.add( best ); out.push( Object.assign( {}, best, { what: '★ '+text, from: best, label: true } ) ); continue; }
				// A room or hall by its id, as the generators laid it.
				let id = pid.find( id => c.layout && ( c.layout.rooms[id] || c.layout.halls[id] ) );
				if( !id ) continue;
				if( c.layout.rooms[id] ) out.push( { what: '★ '+text, at: mid( c, c.standIn( c.layout.rooms[id] ), 1.2 ), dist: roomDist( c, id ), label: true } );
				else {
					let line = c.layout.halls[id].line, p = line[ Math.floor( line.length/2 ) ];
					out.push( { what: '★ '+text, at: mid( c, c.lineStand( p, id ), 1 ), dist: 4, label: true } );
				}
			}
		}
		return out;
	}

	// ---------- the list, a place to stand, going there ----------

	class Sights {
		// The places to see in carving c, the notable first, Most at most. play: the town's sun is
		// where it hangs now (play.sun), or none if it was taken.
		static of(c,play,query) {
			if( !c ) throw new Error( 'Sights.of: no carving' );
			let list = kept.get(c);
			if( !list ) {
				// A Test Box's own box (js/box.js: boxCell; a box in an area is that area's) records no
				// sights; the prototypes' frames none but their waypoints.
				list = c.boxCell ? []
					: c.town ? townSights( c, c.town )
					: c.blueprint ? c.waypoints.map( w => ({ what: w.what, at: mid( c, w.at, 1 ), dist: 4 }) )
					: dungeonSights(c);
				kept.set( c, list );
			}
			let out = [];
			for( let s of list ) {
				if( s ) { out.push(s); continue; }
				// The town's sun, where it hangs now (js/sun.js), if it hangs here.
				let sun = play && play.sun;
				if( c.town && sun ) out.push( { what: 'the '+sun.model+', where it hangs now', at: [ sun.x, sun.y, sun.z ], dist: 6 + 0.8*( sun.z - sun.low ) } );
			}
			// First, the spots the dropdown's label names, when this is a world it lists (labelSights).
			let labelled = query ? Sights.labelled( c, play.world, query, out ) : [];
			let seen = new Set(), used = new Set( labelled.map( s => s.from ).filter( s => s ) );
			let rest = out.filter( s => !used.has(s) );
			return labelled.concat( rest ).filter( s => !seen.has( s.what ) && seen.add( s.what ) ).slice( 0, Math.max( Most, labelled.length + 4 ) );
		}
		// The query a world's Places to see matches the dropdown with (labelled): the page's own (its
		// location), while one is in the page's own area; none in an area a gate led to, which the
		// dropdown doesn't list.
		static queryOf(play) {
			let a = play.areas;
			if( a && a.current !== a.list[0] ) return '';
			return location.search;
		}

		// ---------- the dropdown's labels (js/overview.js, Looks; Ken, 3 Dec 2026) ----------
		// Ken: "the descriptions you give in the drop-down that loads dungeons are there to show me
		// either a new feature or an error, a problem of some kind. those are probably important to
		// sort to the top of the list". The entries whose query is the page's (labelMatch), each
		// label's spots (labelSights), stale ones marked.
		static labelMatch(query) {
			if( typeof Looks == 'undefined' ) throw new Error( 'Sights: no Looks, the dropdown\'s entries (js/overview.js exports them)' );
			let p = queryParams( query ), keys = Object.keys( p ).sort().join();
			if( !keys ) return [];	// a page with no query: a new game or the saved one, which no entry loads
			return Looks.filter( l => { let e = queryParams( l.query ); return Object.keys( e ).sort().join() == keys && Object.keys( e ).every( k => e[k] == p[k] ); } );
		}
		static labelled(c,world,query,gen) {
			let out = [];
			for( let l of Sights.labelMatch( query ) ) out.push( ...labelSights( c, world, l.label, gen ) );
			return out;
		}

		// Where to stand to see sight s in world, of carving c: { x, y, z } (its feet, a block's
		// middle) and { yaw, pitch } facing it, or null if nowhere is. Tries the places round it by
		// how well they suit it (s.dist away, near s.near, on its s.away side, not far below or over
		// it), each with nothing between the eye and it (castRay, js/play.js).
		static view(s,world,c) {
			if( !c.walked ) throw new Error( 'Sights.view: the carving wasn\'t walked (Carving.check sets walked)' );
			let g = c.grid, seen = c.walked.reached.seen, avoid = Sights.avoid(c);
			let [tx,ty,tz] = s.at, bx = Math.floor(tx), by = Math.floor(ty), bz = Math.floor(tz);
			let near = s.near, away = s.away ? ( (a) => { let n = Math.hypot( a[0], a[1] ) || 1; return [ a[0]/n, a[1]/n ]; } )( s.away ) : null;
			let places = [];
			for( let x=bx-Reach ; x<=bx+Reach ; ++x ) for( let y=by-Reach ; y<=by+Reach ; ++y ) for( let z=bz-Below ; z<=bz+Above ; ++z ) {
				let gx = x + g.x0, gy = y + g.y0, gz = z + g.z0;
				if( !g.has( gx, gy, gz ) || !seen[ g.index( gx, gy, gz ) ] || avoid.has( gx+','+gy+','+gz ) ) continue;
				if( !Sights.footing( world, x, y, z ) ) continue;
				let cx = x+0.5, cy = y+0.5, ez = z+Eye, h = Math.hypot( tx-cx, ty-cy );
				if( h < Nearest ) continue;
				let d = Math.hypot( h, tz-ez );
				let score = Math.abs( d - s.dist );
				if( near ) score += 0.7*Math.hypot( cx-near[0], cy-near[1], z-near[2]+1 );
				if( away ) score += 3*( 1 - ( (cx-tx)*away[0] + (cy-ty)*away[1] )/h );
				score += 1.5*Math.max( 0, tz - ez - 2 ) + 0.3*Math.max( 0, ez - tz - 6 ) + 8*Math.max( 0, Math.abs( tz-ez )/d - 0.6 );	// not far under it, nor over it, nor looking steeply
				places.push( { x, y, z, d, score } );
			}
			places.sort( (a,b) => a.score - b.score );
			for( let k=0 ; k<places.length && k<Tried ; ++k ) {
				let p = places[k], o = [ p.x+0.5, p.y+0.5, p.z+Eye ];
				let dir = [ (tx-o[0])/p.d, (ty-o[1])/p.d, (tz-o[2])/p.d ];
				let hit = castRay( world, o, dir, p.d );
				// Clear, or what it meets is where the sight is (a door, a wall's nozzle, a teleporter's frame).
				if( hit && hit.t < p.d - 0.9 && !( hit.x == bx && hit.y == by && hit.z == bz ) ) continue;
				return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2( dir[0], dir[1] ), pitch: Math.asin( Math.max( -1, Math.min( 1, dir[2] ) ) ) };
			}
			return null;
		}
		// Whether one may be put at world block x,y,z: solid, full footing under it, and two blocks
		// of room in no water, ladder or vine, teleporter or open door.
		static footing(world,x,y,z) {
			let under = world.getBlock( x, y, z-1 );
			if( under.passable || under.isFluid || under.indent[1] < 1 ) return false;
			for( let dz=0 ; dz<2 ; ++dz ) {
				let b = world.getBlock( x, y, z+dz );
				if( !b.passable || b.isFluid || b.climbIn || b.swung || b === BlockType.TELEPORTER || b === BlockType.TELEPORTER_BLUE ) return false;
			}
			return true;
		}
		// The grid blocks (keys 'x,y,z') no one is put in: a trap's plates, a shooter's lane, a wall
		// spear's row (js/traps.js, the carving's trapSites).
		static avoid(c) {
			if( c.sightsAvoid ) return c.sightsAvoid;
			let out = new Set(), g = c.grid;
			for( let s of c.trapSites || [] ) {
				if( s.plates ) for( let [x,y,z] of s.plates ) out.add( x+','+y+','+(z+1) );
				if( s.nozzle ) {
					let [x,y,z] = s.nozzle;
					for( let k=1 ; k<=20 ; ++k ) for( let dz=-2 ; dz<=1 ; ++dz ) out.add( (x+s.face[0]*k)+','+(y+s.face[1]*k)+','+(z+dz) );
				}
				if( s.button ) {
					let [x,y,z] = s.button, ax = Math.sign( s.wall[0]-x ), ay = Math.sign( s.wall[1]-y );
					for( let k=-4 ; k<=4 ; ++k ) out.add( (x+ax*k)+','+(y+ay*k)+','+(z+1) );
				}
			}
			for( let k of out ) if( !g.has( ...k.split(',').map(Number) ) ) out.delete(k);
			c.sightsAvoid = out;
			return out;
		}

		// Why play's player doesn't see sight s well from where it is ('' if it does): its footing
		// (footing, and no trap's way: avoid), its face turned to it, and nothing between. The Test
		// Box sights asks it after each go.
		static seen(play,s) {
			let b = play.body, c = play.carving, g = c.grid;
			let x = Math.floor( b.pos.x ), y = Math.floor( b.pos.y ), z = Math.floor( b.pos.z + 1e-6 );
			if( !Sights.footing( play.world, x, y, z ) ) return 'no footing at ('+x+','+y+','+z+')';
			if( Sights.avoid(c).has( (x+g.x0)+','+(y+g.y0)+','+(z+g.z0) ) ) return 'in a trap\'s way at ('+x+','+y+','+z+')';
			let o = [ b.pos.x, b.pos.y, b.pos.z + b.getEyeHeight() ], d = [ s.at[0]-o[0], s.at[1]-o[1], s.at[2]-o[2] ], n = Math.hypot( ...d );
			let f = [ Math.sin(b.yaw)*Math.cos(b.pitch), Math.cos(b.yaw)*Math.cos(b.pitch), Math.sin(b.pitch) ];
			let off = Math.acos( Math.min( 1, ( f[0]*d[0] + f[1]*d[1] + f[2]*d[2] )/n ) )*180/Math.PI;
			if( off > 3 ) return 'facing '+off.toFixed(0)+'° off it';
			let hit = castRay( play.world, o, d.map( v => v/n ), n );
			if( hit && hit.t < n - 0.9 && !( hit.x == Math.floor( s.at[0] ) && hit.y == Math.floor( s.at[1] ) && hit.z == Math.floor( s.at[2] ) ) ) return hit.block.id+' at ('+hit.x+','+hit.y+','+hit.z+') in the way';
			return '';
		}

		// Puts play's player where sight s is seen well, facing it (view), with a fade in from black;
		// a notice says what it is. Nowhere to stand to see it: a notice says so, and one stays.
		static go(play,s) {
			if( s.stale ) { play.notice( s.stale ); return null; }	// a label's spot not in the world now (labelSpot)
			let v = Sights.view( s, play.world, play.carving );
			if( !v ) { play.notice( 'Nowhere to stand to see '+s.what ); return null; }
			let b = play.body;
			b.leap = null; b.slide = null; b.jumped = false;
			b.leaveWall( new Vector( v.x+0.5, v.y+0.5, v.z ), true );	// off any wall, still, fitted to the room there
			b.yaw = v.yaw;
			b.pitch = v.pitch;
			play.notice( s.what );
			if( typeof document != 'undefined' && document.body && !play.elsewhere ) {
				let el = document.getElementById('sightsFade') || document.body.appendChild( Object.assign( document.createElement('div'), { id: 'sightsFade' } ) );
				el.animate( [ { opacity: 1 }, { opacity: 0 } ], { duration: FadeMs, fill: 'forwards' } );
			}
			return v;
		}

		// The pack's button, Places to see, and its page (Ken: "add a new feature into the pack"):
		// Back, then a button for each sight of the area one is in, made afresh each time it shows.
		static menu(menu,play) {
			if( !play ) throw new Error( 'Sights.menu: no Play (index.html makes it with the carving)' );
			menu.link( 'main', 'Places to see', 'sights' );
			menu.element( 'sights', () => Sights.element( menu, play ) );
		}
		static element(menu,play) {
			let root = document.createElement('div');
			root.className = 'sights';
			// Its own taps, as the dropdown's (js/overview.js, looksElement): a tap is a click, so a
			// finger dragging the list scrolls it, and the world's and the pack's gestures never see it.
			root.addEventListener( 'pointerdown', (event) => event.stopPropagation() );
			root.addEventListener( 'touchstart', (event) => event.stopPropagation(), { passive: true } );
			let button = (text,cls,fn) => {
				let el = document.createElement('button');
				el.className = cls;
				el.textContent = text;
				el.addEventListener( 'click', (event) => { event.preventDefault(); event.stopPropagation(); fn(); } );
				return el;
			};
			root.appendChild( button( '‹ Back', 'sightsBack', () => menu.show('main') ) );
			let list = Sights.of( play.carving, play, Sights.queryOf( play ) );
			let box = document.createElement('div');
			box.className = 'sightsList';
			if( !list.length ) {
				let el = document.createElement('div');
				el.className = 'stat';
				el.textContent = play.carving.boxCell ? 'A Test Box: nothing recorded to see' : 'Nothing recorded to see here';
				box.appendChild(el);
			}
			// A stale label's line (labelSpot) says why, and goes nowhere (go).
			for( let s of list ) box.appendChild( button( s.what, s.stale ? 'sight stale' : 'sight', () => { menu.close(); Sights.go( play, s ); } ) );
			root.appendChild(box);
			return root;
		}
	}

	return {
		Sights: Sights,
	};
});
