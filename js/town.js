Module.add('town',function() {

	// The Town (design.md, Towns and Areas; Ken, 3 Dec 2026): a FrameType organized as a
	// conglomeration, "everything is sprung together organically - this is not a grid town". Stage 1
	// is its layout, on flat ground, as a walkable greybox: each district a footprint. Stage 2 is what
	// its buildings are, community's venues (js/townVenues.js; venuesRoll), and their shells: walls,
	// roofs and doorways, empty inside but for stand-ins for objects not yet made (doorsPlan, shells).
	//
	// Built by its organizer (js/organizeTown.js, TownOrganizer extends Town), composed (js/compose.js):
	//   let town = Compose.area( { organizer: 'town', areaKind: 'crypt', seed: N }, { lookAnyway: true } ).organizer;
	//   town.carving: a Carving the game plays (index.html?frame=town&seed=N&plan=crypt)
	//   node tools/town.js <seed...> prints it from above and checks it.
	//
	// Strategy, after the blueprint (js/massive.js: pieces built alone, springs, a wrap):
	// - districts: plazas (one or two, the hubs), the market, the inn, gardens, empty lots, and homes
	//   sized so the town holds People (homesFor says the rule). The market is built alone first, its
	//   stalls packed in rows with aisles between, so its footprint is what its stalls need;
	// - springs: each district is sprung to what it belongs near (the market and the mansions to
	//   the main plaza, the inn to the nearest of the market and the plazas, a second plaza beyond,
	//   houses to a plaza, shacks to the market or the second
	//   plaza or each other, gardens and lots to a home), every pair pushed apart to keep a lane of
	//   at least Gap blocks between them, and all drawn gently together; then snapped to blocks and
	//   pushed apart until no two footprints come within Gap;
	// - the wrap: the town has no sky yet, so it stands in a cavern. Every footprint and Gap blocks
	//   round it are open; beyond that the cluster's footprint blurred, wobbled and cut (as the
	//   blueprint's wrap) is open ground, the rest rock; then closed (no rock notch narrower than
	//   2×Close reaches in) and any rock the town encloses opened. The ceiling is a rough dome, higher away
	//   from the wall;
	// - the space between footprints is lanes and yards: dirt; in a very small town (SmallTown),
	//   bare rock crossed by paths, each a block of dirt between two of moss (paths()). Each kind has its own floor: the
	//   public ones (plaza, market, gardens, lot) flush with the lanes, the homes raised a block (a
	//   step up), the market's stalls a block high in the stall's own block. Lamps hung over district
	//   corners and oil fonts on the cavern wall light it; and most towns (SunShare) have a magic sun
	//   over the main plaza's middle, hoisted to the ceiling by day and lowered and covered by night
	//   on the game's clock (sunSite; js/sun.js, js/clock.js);
	// - the checks: from the arrival, walking the lanes and the public districts (never through a
	//   home or over a stall) reaches every public district whole, the edge of every home, and the
	//   front of every stall (reach2d); then the carving is sealed and walked as every dungeon is
	//   (Carving.check), to each district's middle.
	// The player arrives at the town's edge, a block off the cavern wall, facing the main plaza.
	//
	// Coordinates are blocks: the plan is x 0..W-1, y 0..D-1 (y north); the ground's feet are z 0.

	let { Mat, MatName, bk, Compass } = CarveParts;
	let TownLanterns = 60;	// % of the buildings with a lantern lying lit beside their doorway (Ken, 9 Dec 2026: "a bunch of lanterns just sitting around")

	let Band = 2;		// blocks of rock round the plan, for the seal
	let Gap = 3;		// the narrowest lane: blocks between any two footprints
	let LaneExtra = 3;	// up to this much wider, a pair's lane (spring)
	let Pad = 12;		// blocks between the cluster and the plan's edge: room for the wrap's bulges
	let Attempts = 30;	// layouts tried before the seed is called broken
	let SpringSteps = 400;
	// The wrap: footprints blurred (a box of Blur each way, twice), cut at Threshold, wobbled.
	let Blur = 4, Threshold = 0.18, Wobble = 0.08;
	let Close = 4;		// the wrap's closing: rock notches narrower than twice this are filled with ground
	let People = 20;	// who live in the town (design.md); and the traders visiting it, who lodge at the inn
	let Traders = 3;
	// The market's stalls are its room's placed districts (js/purposes.js, market's places): a stall for each trader.
	let traderStalls = Purposes.table.market.room.places.trader;
	if( traderStalls[0] != Traders || traderStalls[1] != Traders ) throw new Error( 'Town: the market\'s places.trader is '+JSON.stringify(traderStalls)+', not ['+Traders+','+Traders+'], a stall for each visiting trader (js/purposes.js)' );
	// Very small towns (Ken, 3 Dec 2026, t37: "We need paths for very small towns: one block of path
	// sided by a block of 'grass' on each side"): a town of at most SmallTown districts (the inn
	// counted; towns have 11 to 16) has paths, not lanes: a block of PathFloor with a block of
	// VergeFloor (moss, the grass) either side, routed from the main plaza to every district and the
	// arrival; the rest of its open ground is the cavern's own bare rock (the theme's natural wall).
	let SmallTown = 12;
	let PathFloor = 'DIRT', VergeFloor = 'MOSSY_ROCK';
	// The kinds of district. public: walked through (the lanes reach it whole); a building is
	// entered, not crossed (the lanes reach its edge). holds: the people a home holds (homesFor);
	// lodges: the visiting traders the inn sleeps (Ken, 3 Dec 2026, t40: "Make an inn where the
	// traders sleep"), a little bigger than a house.
	// shell: a building's walls, roof and headroom (shells; stage 2, Ken, 3 Dec 2026: "just get those
	// buildings shaped"), its doorway DoorWide × DoorHigh (doorsPlan).
	let Kinds = {
		plaza:   { letter: 'P', name: 'plaza',     floor: 'COBBLESTONE',    public: true },
		market:  { letter: 'M', name: 'market',    floor: 'SAND', raised: 'JUNGLE_PLANKS', public: true },	// raised: its stalls' planked floors (DAIS: js/roomDistricts.js, DistrictKinds)
		gardens: { letter: 'G', name: 'gardens',   floor: 'MOSSY_ROCK',     public: true },
		lot:     { letter: 'L', name: 'empty lot', floor: 'GRAVEL',         public: true },
		shack:   { letter: 'S', name: 'shack',     raised: 'PLANK',          size: 6,  holds: 2, shell: { wall: 'PLANK', roof: 'JUNGLE_PLANKS', tall: 4 } },
		house:   { letter: 'H', name: 'house',     raised: 'BRICK',          size: 12, holds: 4, shell: { wall: 'BRICK', roof: 'GRIMY_BRICKS', tall: 4 } },
		mansion: { letter: 'X', name: 'mansion',   raised: 'POLISHED_STONE', size: 18, holds: 6, shell: { wall: 'STONE_BRICKS', roof: 'POLISHED_STONE', tall: 5 } },
		inn:     { letter: 'I', name: 'inn',       raised: 'WOOD',           size: 14, lodges: Traders, shell: { wall: 'WOOD', roof: 'JUNGLE_PLANKS', tall: 5 } },
	};
	// The venues' own kinds (js/townVenues.js, community's buildings and open places) and the park.
	for( let id in TownVenues ) {
		let v = TownVenues[id];
		if( v.form == 'building' ) Kinds[id] = { letter: v.letter, name: v.name, raised: v.floor, venue: v, shell: { wall: v.wall, roof: v.roof, tall: v.tall } };
		else if( v.form == 'open' ) Kinds[id] = { letter: v.letter, name: v.name, floor: v.floor, public: true, venue: v };
	}
	Kinds.park = { letter: TownPark.letter, name: TownPark.name, floor: TownPark.floor, public: true, place: TownPark };
	// Every venue the town stands as a district of its own is a purpose of its id (js/purposes.js), in its envelope
	// (roomsPlan): its furnishing is there.
	for( let id in TownVenues ) {
		let v = TownVenues[id], e = { building: 'built', open: v.fence ? 'fenced' : 'open' }[v.form];
		if( !e ) continue;	// a venue that is no district of its own (a mansion's, the inn's, a gate's, the traders')
		if( !Purposes.table[id] ) throw new Error( 'Town: no purpose for the venue '+id+' (js/townVenues.js): add one, with its furnishing (js/purposes.js)' );
		if( !Purposes.table[id].envelopes.includes(e) ) throw new Error( 'Town: Purposes.'+id+' is a venue '+v.form+', '+e+', which its envelopes don\'t list (js/purposes.js)' );
	}
	// A visiting trader's venue (form traders) stands at a stall of the market (its purpose's stall: a kind of the market's
	// placed districts, js/roomDistricts.js DistrictKinds), which the market's places hold (js/purposes.js). Checked as
	// the traders take their stalls (roomsPlan), the stalls' kinds loaded by then whatever the order of loading.
	let traderStall = (id) => {
		let p = Purposes.table[id], places = Purposes.table.market.room.places;
		if( !p || !p.stall ) throw new Error( 'Town: the traders\' venue '+id+' (js/townVenues.js) has no purpose with its stall (js/purposes.js, stall)' );
		if( !DistrictKinds[p.stall] || !places[p.stall] ) throw new Error( 'Town: Purposes.'+id+'.stall is '+p.stall+', no kind of the market\'s places ('+Object.keys( places ).join( ', ' )+': js/purposes.js; js/roomDistricts.js, DistrictKinds)' );
		return p.stall;
	};
	{
		let seen = {};
		for( let kind in Kinds ) {
			let k = Kinds[kind];
			if( seen[k.letter] ) throw new Error( 'Town: Kinds.'+kind+' and '+seen[k.letter]+' share the letter '+k.letter+' (js/townVenues.js)' );
			seen[k.letter] = kind;
			if( !k.public && !k.shell ) throw new Error( 'Town: Kinds.'+kind+' is neither public nor a building with a shell' );
		}
	}
	let DoorWide = 3, DoorHigh = 3;	// a building's doorway, for entities up to 2.8×2.8 (Ken, 3 Dec 2026)
	let Headroom = 4;			// the least headroom inside a building: an entity 2.8 tall, under its roof or the cavern's
	let RoofSteps = 3;			// a roof's steps in from its eaves, a block each, then flat
	let HugReach = 12;		// blocks: a district's side this near the rock has the wall pulled in to meet it (hug)
	let HoldFront = 3;		// blocks of lane kept before each doorway, out from it, as the wall is pulled in (hug)
	let SignNear = 2;			// blocks from a doorway's or a stand-in's middle: its notice says what it is (signNear)
	let StandInSpacing = 2;		// along a building's back wall, StandInSpacing-1 blocks between one thing's end and the next's start
	let Structure = new Set( [ Mat.WALL, Mat.CEILING, Mat.WINDOW, Mat.COLUMN, Mat.CAPITAL, Mat.ARCH ] );	// what of a room may meet the cavern's rock (roomsLay)
	let LaneFloor = 'DIRT';
	// The magic sun (Ken, 3 Dec 2026, t37: "most towns have one"; js/sun.js): SunShare in 100 towns,
	// by the seed, have one, over the main plaza's middle; hoisted, its top half a block under the
	// cavern's ceiling there.
	let SunShare = 80;
	// Its model (js/sun.js, SunModels; Ken, 3 Dec 2026: "the brightness of the current one is
	// probably 80% of max, but for a little town they probably only got a 30% model"): a very small
	// town's (small: paths, not lanes) the little sun, 30%; every other's the town sun, 80%.
	let SunModelSmall = 'little sun', SunModelTown = 'town sun';
	// The gates round the main plaza (gatesPlace): a blue teleporter to a dungeon of each theme, in a
	// standing frame of the gates' stone (js/gates.js, Gates.Frame).
	let GateThemes = [ 'crypt', 'sewer', 'cistern', 'cave', 'mines', 'deephall' ];

	// A miss: this try's springs didn't settle; the next try rolls new ones. Anything else thrown is a bug.
	class LayoutMiss extends Error {}

	let hhmm = (h) => String( Math.floor(h) ).padStart( 2, '0' )+':'+String( Math.round( h % 1 * 60 ) ).padStart( 2, '0' );	// game hours as 06:30, for text()
	let floor = Math.floor;	// held: a global's lookup is slow in Node's tools (spring)
	let near4 = (i,W,D) => { let x = floor(i/D), y = i % D, out = []; if( x > 0 ) out.push(i-D); if( x < W-1 ) out.push(i+D); if( y > 0 ) out.push(i-1); if( y < D-1 ) out.push(i+1); return out; };
	// Blocks between two footprints' edges (Chebyshev; negative where they overlap).
	let rectGap = (a,b) => Math.max( Math.max( a.x, b.x ) - Math.min( a.x+a.w, b.x+b.w ), Math.max( a.y, b.y ) - Math.min( a.y+a.h, b.y+b.h ) );

	class Town {
		constructor(seed,plan) {
			if( !Number.isInteger(seed) ) throw new Error( 'Town: the seed must be a whole number, not '+seed );
			if( !CarvePalettes[plan] ) throw new Error( 'Town: no theme '+plan+' in CarvePalettes (js/carve.js): '+Object.keys(CarvePalettes).join(', ') );
			Object.assign( this, { seed: seed, plan: plan } );
			// What the town's council decides (Ken, 3 Dec 2026, s2: "This is a town council decision, and
			// can be changed per town"): sunHours, when its magic sun is hoisted and lowered
			// ({ rise, up, lower, down }, game hours; js/sun.js, checkSunHours). Each town starts from
			// CouncilSunHours (8 hours of night) and may change its own; its sun reads it each frame.
			this.council = { sunHours: Object.assign( {}, CouncilSunHours ) };
			// The builders' and dwellers' town (Styles, js/purposes.js; M6): the human style says nothing,
			// so a town is as below (SunShare, TownLanterns, RoofSteps, the springs). TownOrganizer lays a
			// style that says something over these.
			this.townStyle = {};
			this.sunShare = SunShare;
			this.lanternShare = TownLanterns;
			this.roofSteps = RoofSteps;
		}
		// A seeded stream for one purpose; the layout's are the try's own (not the theme's: a seed's
		// town is the same in every theme).
		rng(...parts) { let r = new Random.PseudoGenerator(); r.seed( mixSeed( this.seed, 'town', ...parts ) ); return r; }

		// Each plan column's feet off the lanes' ground: 0 everywhere but a dwarven town's terraces and their
		// stairs (TownOrganizer.terraces), whose steps are in stepAt.
		liftNone() {
			this.lift = new Int16Array( this.W*this.D );
			this.stepAt = new Set();
		}

		// ---------- the districts ----------

		// The homes for People (Ken's design: about 20 people, which sets the number of homes). The rule:
		// a mansion holds 6 (a family of four and two servants), a house 4 (a family), a shack 2. One
		// mansion, or two (a quarter of towns); one to three houses; the rest in shacks, at least two,
		// fewer houses if need be. So the homes hold exactly People; the Traders lodge at the inn.
		homesFor(r) {
			let mansions = r.chance100(25) ? 2 : 1, houses = r.intRange( 1, 4 );
			let left = () => People - mansions*Kinds.mansion.holds - houses*Kinds.house.holds;
			while( houses > 1 && left() < 2*Kinds.shack.holds ) houses -= 1;
			if( left() < 2*Kinds.shack.holds ) throw new Error( 'Town: '+mansions+' mansions and '+houses+' house leave '+left()+' people for shacks; homesFor needs at least two shacks' );
			if( left() % Kinds.shack.holds ) throw new Error( 'Town: '+left()+' people left for shacks of '+Kinds.shack.holds );
			return { mansion: mansions, house: houses, shack: left() / Kinds.shack.holds };
		}

		districtsRoll() {
			let r = this.rng( 'districts', this.attempt );
			let list = this.districts = [];
			let add = (kind,w,h,extra) => this.districtAdd( kind, w, h, extra );
			// Each district's footprint is its room's (roomsPlan); the market's stalls its room's placed districts.
			this.mainPlaza = add( 'plaza', null, null, { main: true } );
			this.market = add( 'market', null, null );
			this.plaza2 = r.chance100(60) ? add( 'plaza', null, null, { purpose: 'square' } ) : null;
			this.homes = this.homesFor( r );
			for( let kind of [ 'mansion', 'house', 'shack' ] ) for( let n=0 ; n<this.homes[kind] ; ++n ) add( kind, null, null );
			this.inn = add( 'inn', null, null );
			let gardens = r.intRange( 2, 4 ), lots = r.intRange( 1, 3 );
			for( let n=0 ; n<gardens ; ++n ) add( 'gardens', null, null );
			for( let n=0 ; n<lots ; ++n ) add( 'lot', null, null );
			this.people = list.reduce( (a,d) => a + ( d.k.holds || 0 ), 0 );
			if( this.people != People ) throw new Error( 'Town: its homes hold '+this.people+', not '+People+' (homesFor)' );
			this.lodged = list.reduce( (a,d) => a + ( d.k.lodges || 0 ), 0 );
			if( this.lodged != Traders ) throw new Error( 'Town: its inn lodges '+this.lodged+', not the '+Traders+' traders (Kinds.inn)' );
			// A very small town by its homes, plazas, market, inn, gardens and lots, as in stage 1 (the
			// venues' buildings, open places and park come after: venuesRoll), so the same towns have paths.
			this.core = list.length;
			this.small = list.length <= SmallTown;
		}
		districtAdd(kind,w,h,extra) {
			let list = this.districts;
			if( !Kinds[kind] ) throw new Error( 'Town: no kind of district '+kind+' (Kinds)' );
			// feet: where one stands in it, a block up in a building (on its raised floor), raised further on a
			// dwarven town's terrace (TownOrganizer.terraces).
			let d = Object.assign( { kind: kind, k: Kinds[kind], w: w, h: h, feet: Kinds[kind].public ? 0 : 1 }, extra || {} );
			d.id = Kinds[kind].letter + list.filter( o => o.kind == kind ).length;
			list.push(d);
			return d;
		}

		// ---------- the venues and the residents (stage 2) ----------

		// What the town's buildings and open places are, and who works in each (js/townVenues.js:
		// community's venues; Ken, 3 Dec 2026). The 20 residents live in the homes (homesFor); each
		// household's adults work at a venue, its children don't. The always-there venues first:
		// - the palace is the first mansion, its household the ruler's (the ruler, the spouse a
		//   planner, two servants, two children); a second mansion is an estate, a noble's (the
		//   spouse at home, community's domestic). They live at their work, as community's ruler and
		//   noble do (houseAtWorkplace);
		// - the inn is the tavern: a bartender, from the houses and shacks;
		// - the barracks, by the main plaza's gates (they open on the dungeons), two of the watch
		//   (community: a tenth of the people in security), with its training grounds beside it;
		// - a well (community's water: a cavern has no river or lake), and a park with a fountain;
		// - the saltworks (vox's own: js/townVenues.js), a salt boiler at its salt pan;
		// - the 3 visiting traders are community's caravans, of goods or of food, each at a trader's stall of the market
		//   (its room's placed districts: roomsPlan);
		// - what its happenings need (Happenings' needs, js/happenings.js: the night hawks' pen), each with one worker, and
		//   a third as likely to be picked again, as any.
		// Then the adults left work where community's shares send them (AspectShare: food, gear,
		// building, entertainment, wisdom, health), each aspect's venue picked as community picks it
		// (by chance, never a neverPickFirst first, each pick a third as likely again), staffed by 1
		// up to its workforceMax of what's left; its jobs by its flags (venueJobs). this.venues: each
		// { type, district (or null: beyond a gate), workers }; this.households: each { home, folk,
		// people: [{ job, venue (or null: a child, a spouse at home) }] }.
		venuesRoll() {
			let r = this.rng( 'venues', this.attempt ), list = this.districts;
			let V = TownVenues, venues = this.venues = [];
			let of = (kind) => list.filter( d => d.kind == kind );
			let venue = (type,d) => {
				let v = { type: type, district: d, workers: [] };
				if( d ) { if( d.venue ) throw new Error( 'Town: '+d.id+' is already '+d.venue.type.id+', not '+type.id ); d.venue = v; }
				venues.push(v);
				return v;
			};
			let place = (type) => venue( type, this.districtAdd( type.id, null, null ) );	// a venue of its own district, its footprint its room's (roomsPlan)
			let mansions = of('mansion');
			let palace = venue( V.palace, mansions[0] ), estate = mansions[1] ? venue( V.estate, mansions[1] ) : null;
			let tavern = venue( V.tavern, this.inn );
			let barracks = place( V.barracks );
			place( V[ V.barracks.also ] );
			place( V.well );
			let saltworks = place( V.saltworks );
			this.park = this.districtAdd( 'park', null, null );
			this.traders = Array.from( { length: Traders }, () => ( { venue: r.chance100(50) ? V.caravan : V.foodCaravan, stall: null } ) );
			// The households.
			let Folk = { man: 50, elf: 25, dwarf: 25 };
			let pickBy = (weights) => {	// a key of weights, by its weight
				let sum = 0;
				for( let key in weights ) sum += weights[key];
				let roll = r.floatRange( 0, sum );
				for( let key in weights ) { roll -= weights[key]; if( roll < 0 ) return key; }
				throw new Error( 'Town: nothing to pick from '+JSON.stringify(weights) );
			};
			let adults = [];
			let person = (h,job,v) => { let p = { job: job, venue: v || null, home: h.home }; h.people.push(p); if( v ) v.workers.push(p); return p; };
			this.households = list.filter( d => d.k.holds ).map( d => {
				let h = { home: d, folk: pickBy( Folk ), people: [] };
				d.household = h;
				if( d.kind == 'mansion' ) {
					let v = d.venue, first = d == mansions[0];
					person( h, first ? 'ruler' : 'noble', v );
					person( h, first ? 'planner' : 'domestic', first ? v : null );
					person( h, 'servant', v ); person( h, 'servant', v );
				}
				else for( let n=0 ; n<2 ; ++n ) { let p = person( h, null, null ); adults.push(p); }
				while( h.people.length < d.k.holds ) person( h, 'child', null );
				if( h.people.length != d.k.holds ) throw new Error( 'Town: '+d.id+' holds '+d.k.holds+' but its household has '+h.people.length );
				return h;
			} );
			for( let i=adults.length-1 ; i>0 ; --i ) { let j = r.intRange( 0, i+1 ); [ adults[i], adults[j] ] = [ adults[j], adults[i] ]; }
			let hire = (v,n) => {
				if( adults.length < n ) throw new Error( 'Town: '+v.type.id+' wants '+n+' workers, '+adults.length+' adults are left' );
				let jobs = this.venueJobs( r, v.type, n );
				for( let job of jobs ) { let p = adults.shift(); p.job = job; p.venue = v; v.workers.push(p); }
			};
			hire( barracks, 2 );
			hire( tavern, 1 );
			hire( saltworks, 1 );
			let needed = [];
			for( let h of happeningsIn( this ) ) for( let id of h.needs ) {
				if( !V[id] ) throw new Error( 'Town: the happening '+h.id+' needs '+id+', which isn\'t a venue (TownVenues, js/townVenues.js)' );
				if( V[id].form != 'open' && V[id].form != 'building' ) throw new Error( 'Town: the happening '+h.id+' needs '+id+', a venue of form '+V[id].form+', not one of its own (open or a building)' );
				if( needed.includes( id ) ) continue;
				needed.push( id );
				hire( place( V[id] ), 1 );
			}
			// The rest, by community's shares: each aspect's whole share of what's left, the rest by
			// chance in proportion to what's over.
			let n = adults.length, total = 0, quota = {}, over = {};
			for( let a in AspectShare ) total += AspectShare[a];
			for( let a in AspectShare ) { quota[a] = Math.floor( n*AspectShare[a]/total ); over[a] = n*AspectShare[a]/total - quota[a]; }
			for( let left = n - Object.values( quota ).reduce( (s,q) => s+q, 0 ) ; left > 0 ; --left ) { let a = pickBy( over ); quota[a] += 1; delete over[a]; }
			let lots = of('lot'), gardens = of('gardens');
			for( let a in AspectShare ) {
				let chance = {};
				for( let id in V ) if( V[id].aspect == a && V[id].chance && [ 'building', 'open', 'gardens', 'lot', 'gate' ].includes( V[id].form ) ) chance[id] = V[id].chance*( needed.includes( id ) ? 0.3 : 1 );
				let first = true;
				while( quota[a] > 0 ) {
					let can = {};
					for( let id in chance ) {
						let t = V[id];
						if( first && t.neverPickFirst ) continue;
						if( t.form == 'gardens' && !gardens.some( d => !d.venue ) ) continue;
						if( t.form == 'lot' && !lots.some( d => !d.venue ) ) continue;
						if( t.form == 'gate' && venues.some( v => v.type == t ) ) continue;
						can[id] = chance[id];
					}
					if( !Object.keys( can ).length ) throw new Error( 'Town: no venue of '+a+' left to pick for '+quota[a]+' workers (js/townVenues.js)' );
					let t = V[ pickBy( can ) ];
					let v = t.form == 'gardens' ? venue( t, gardens.find( d => !d.venue ) ) : t.form == 'lot' ? venue( t, lots.find( d => !d.venue ) ) : t.form == 'gate' ? venue( t, null ) : place( t );
					let staff = r.intRange( 1, Math.min( t.workforceMax, quota[a] ) + 1 );
					hire( v, staff );
					quota[a] -= staff;
					chance[t.id] *= 0.3;	// as community: a third as likely again (cBuilder.js, changeChanceOfLast)
					first = false;
				}
			}
			if( adults.length ) throw new Error( 'Town: '+adults.length+' adults left with no work after venuesRoll' );
			for( let v of venues ) if( !v.workers.length && v.type.jobs ) throw new Error( 'Town: '+v.type.id+' has no one working there' );
		}

		// The jobs of n workers at a venue of type t, as community's addPeopleFor picks them: one alone
		// takes the useIfSingular job, else the first the mustPickFirst job; the rest by each job's
		// chance (1 where it gives none, as community's), a onePerVenue job once.
		venueJobs(r,t,n) {
			if( !t.jobs ) throw new Error( 'Town: '+t.id+' has no jobs (js/townVenues.js)' );
			let ids = Object.keys( t.jobs ), out = [];
			let single = ids.find( j => t.jobs[j].useIfSingular ), must = ids.find( j => t.jobs[j].mustPickFirst );
			let can = ids.slice();
			for( let k=0 ; k<n ; ++k ) {
				let job = n == 1 && single ? single : k == 0 && must ? must : null;
				if( !job ) {
					if( !can.length ) throw new Error( 'Town: '+t.id+' has no job left for its worker '+(k+1)+' of '+n );
					let sum = can.reduce( (s,j) => s + ( t.jobs[j].chance === undefined ? 1 : t.jobs[j].chance ), 0 ), roll = r.floatRange( 0, sum );
					job = can.find( j => ( roll -= ( t.jobs[j].chance === undefined ? 1 : t.jobs[j].chance ) ) < 0 ) || can[can.length-1];	// the last: roll < sum, short of it only by rounding
				}
				if( t.jobs[job].onePerVenue ) can = can.filter( j => j != job );
				out.push( job );
			}
			return out;
		}

		// ---------- the districts' rooms (Ken, 12 Dec 2026) ----------

		// Each district a standing room of its purpose (js/standingRoom.js; Ken: "all of the town's
		// districts should have absolutely just be another sheathless room"; "the entire building should have been
		// built before being handed off to the town to be arranged"): planned, furnished and built whole, square,
		// in its envelope (a building built, a pen fenced, the rest open), before the springs arrange them. Its
		// footprint is its room's, a building's turned a quarter at random; which of its two long ways its front
		// faces is the doorways' (doorsPlan). Its purpose: its venue's (the palace, the tavern, a gardener's
		// gardens), else its own (d.purpose: the second plaza a square), else its kind's. The same room for the
		// same purpose's nth district in every try (this.roomCache), so a try that misses costs no rebuilding.
		// d.purpose, d.envelope, d.built (the room as built), d.turned.
		roomsPlan() {
			let r = this.rng( 'rooms', this.attempt ), nth = {};
			this.roomCache = this.roomCache || new Map();
			let mustFor = (d) => Dressing.mustOf( this.tables.purpose( d.purpose ).dress || {}, { id: d.id, purpose: d.purpose, household: d.household ? d.household.people.length : null } );
			if( !this.style ) throw new Error( 'Town: no builders\' style (TownOrganizer.styleRoll) for its rooms' );
			for( let d of this.districts ) {
				d.purpose = d.venue ? d.venue.type.id : d.purpose || d.kind;
				d.envelope = d.k.shell ? 'built' : d.k.venue && d.k.venue.fence ? 'fenced' : 'open';
				let n = nth[d.purpose] = ( nth[d.purpose] || 0 ) + 1, key = d.purpose+'|'+d.envelope+'|'+n+'|'+mustFor( d ).length;	// a home's furnished for its household (mustOf): built again only when that changes it
				if( !this.roomCache.has( key ) ) {
					let o = StandingRoom.plan( { purpose: d.purpose, envelope: d.envelope, theme: this.plan, builders: this.style, seed: mixSeed( this.seed, 'town room', d.purpose, n ), tables: this.tables, household: d.household ? d.household.people.length : null } );	// a home furnished for its household (js/dress.js, mustOf)
					this.roomCache.set( key, StandingRoom.build( o ) );
				}
				d.built = this.roomCache.get( key );
				d.turned = d.built.door ? r.chance100(50) : false;	// an open room stands as planned: it opens every way
				d.w = d.turned ? d.built.d : d.built.w;
				d.h = d.turned ? d.built.w : d.built.d;
			}
			// Each visiting trader at a trader's stall of the market (its room's placed districts).
			let stalls = this.market.built.places.filter( s => s.kind == 'trader' );
			if( stalls.length != Traders ) throw new Error( 'Town: the market has '+stalls.length+' traders\' stalls, not one for each of the '+Traders+' traders (js/purposes.js, market\'s places)' );
			this.traders.forEach( (t,k) => {
				if( traderStall( t.venue.id ) != stalls[k].kind ) throw new Error( 'Town: the '+t.venue.id+' stands at a '+traderStall( t.venue.id )+' stall, not the market\'s '+stalls[k].kind );
				t.stall = stalls[k].name;
			} );
			// Each district's label (the overview's, the text's), its size its room's.
			for( let d of this.districts ) {
				let size = d.w+'×'+d.h, name = d.venue ? d.venue.type.name : d.k.name;
				if( d.kind == 'gardens' && !d.venue ) name = 'gardens';
				let jobs = (ps) => { let count = {}; for( let p of ps ) count[p.job] = ( count[p.job] || 0 ) + 1; return Object.keys( count ).map( j => count[j] > 1 ? count[j]+' '+( j == 'child' ? 'children' : j+'s' ) : j ).join(', '); };
				let who = d.household && d.kind != 'mansion' ? ': '+jobs( d.household.people ) : d.venue && d.venue.workers.length ? ': '+jobs( d.venue.workers ) : '';
				d.label = ( d.household && d.kind != 'mansion' ? d.k.name : name+( d.kind == 'mansion' ? ' (a mansion)' : '' ) )+' '+size+who;
				d.signText = ( d.household && d.kind != 'mansion' ? 'A '+d.k.name : 'The '+name )+' ('+d.id+')'+who;	// signNear
			}
		}

		// ---------- the springs ----------

		// Each district sprung to what it belongs near, kept a lane apart from all, then snapped.
		spring() {
			let r = this.rng( 'springs', this.attempt ), list = this.districts, hub = this.mainPlaza;
			let pick = (a) => a[ r.intRange( 0, a.length ) ];
			let links = [];
			// A spring from a to b, or (b a list) to whichever of them is nearest a at each step: so the
			// gardens and lots settle between homes, and shacks by whatever poor quarter is near.
			let link = (a,b,gapLo,gapHi,k) => links.push( { a: a, b: [].concat(b), gap: r.intRange( gapLo, gapHi+1 ), k: k } );
			let of = (kind) => list.filter( d => d.kind == kind );
			let plazas = of('plaza'), homes = list.filter( d => d.k.holds );
			// A style's town (Styles, js/purposes.js; the human's says none of these): homesOut, % of the homes
			// sprung far from the main plaza, homesGap blocks [lo, hi] (to the cavern's edge, for its wall);
			// openMiddle, the open places sprung to the plazas, not the homes (the middle one wide open);
			// laneExtra in place of LaneExtra.
			let ts = this.townStyle, laneExtra = ts.laneExtra === undefined ? LaneExtra : ts.laneExtra;
			let outward = new Set( ts.homesOut === undefined ? [] : homes.filter( () => r.chance100( ts.homesOut ) ) );
			let toHomes = ts.openMiddle ? [ hub ].concat( plazas.filter( p => p != hub ) ) : homes;
			link( this.market, hub, Gap, Gap+2, 0.3 );
			if( this.plaza2 ) link( this.plaza2, r.chance100(50) ? hub : this.market, 10, 16, 0.15 );
			let far = (d) => { if( !outward.has(d) ) return false; link( d, hub, ts.homesGap[0], ts.homesGap[1], 0.2 ); return true; };
			for( let d of of('mansion') ) if( !far(d) ) link( d, hub, Gap, Gap+3, 0.2 );
			link( this.inn, [ this.market ].concat( plazas ), Gap, Gap+2, 0.5 );
			for( let d of of('house') ) if( !far(d) ) link( d, pick( plazas ), Gap, Gap+4, 0.2 );
			let shacks = of('shack');
			for( let d of shacks ) if( !far(d) ) link( d, [ this.market ].concat( this.plaza2 ? [ this.plaza2 ] : [], shacks.filter( o => o != d ) ), Gap, Gap+3, 0.2 );
			for( let d of of('gardens').concat( of('lot') ) ) link( d, toHomes, Gap, Gap+2, 0.2 );
			// The venues' own districts (venuesRoll), each to what community's district says it's near
			// (js/townVenues.js, near), and the park to the homes.
			let industry = list.filter( d => d.k.venue && d.k.venue.near == 'industrial' );
			let barracks = list.filter( d => d.kind == 'barracks' );
			for( let d of list ) {
				let near = d.k.venue ? d.k.venue.near : d.k.place ? d.k.place.near : null;
				if( !near ) continue;
				if( near == 'market' ) link( d, this.market, Gap, Gap+2, 0.3 );
				else if( near == 'wealthy' ) link( d, of('mansion').concat( [ hub ] ), Gap, Gap+3, 0.2 );
				else if( near == 'industrial' ) link( d, [ this.market ].concat( industry.filter( o => o != d ) ), Gap, Gap+3, 0.2 );
				else if( near == 'residential' ) link( d, d.k.public ? toHomes : homes, Gap, Gap+2, 0.2 );
				else if( near == 'outlier' ) link( d, homes, Gap+4, Gap+8, 0.15 );
				else if( near == 'military' ) link( d, hub, Gap, Gap+1, 0.4 );
				else if( near == 'barracks' ) link( d, barracks, Gap, Gap, 0.5 );
				else if( near == 'any' ) link( d, plazas, Gap, Gap+3, 0.2 );
				else throw new Error( 'Town: '+d.id+' is near '+near+', which the springs don\'t know (js/townVenues.js, near)' );
			}
			this.links = links;
			// Start: the main plaza at the middle, the rest round it at random.
			for( let d of list ) {
				if( d == hub ) { d.cx = 0; d.cy = 0; continue; }
				let a = r.floatRange( 0, 2*Math.PI ), rad = r.floatRange( 15, 45 );
				d.cx = Math.cos(a)*rad; d.cy = Math.sin(a)*rad;
			}
			// The venues' own districts and the park (venuesRoll: after the first this.core) start beside
			// one of what they're sprung to, so a grocery isn't left across town from its market.
			for( let d of list.slice( this.core ) ) {
				let l = links.find( o => o.a == d );
				if( !l ) throw new Error( 'Town: '+d.id+' has no spring (spring)' );
				let to = pick( l.b ), a = r.floatRange( 0, 2*Math.PI ), rad = ( Math.max( d.w, d.h ) + Math.max( to.w, to.h ) )/2 + l.gap;
				d.cx = to.cx + Math.cos(a)*rad; d.cy = to.cy + Math.sin(a)*rad;
			}
			// The steps run over arrays, by district index (the districts' objects differ in their fields,
			// so reading them in the loop was slow: 400 ms a town with stage 2's venues).
			let N = list.length, cx = new Float64Array( N ), cy = new Float64Array( N ), w = new Float64Array( N ), h = new Float64Array( N );
			list.forEach( (d,i) => { cx[i] = d.cx; cy[i] = d.cy; w[i] = d.w; h[i] = d.h; } );
			let H = list.indexOf( hub );
			// Math's own, held here: in Node's tools (tools/voxload.js, a vm context) each lookup of a
			// global such as Math costs some 2 µs, 30 to 60 times the work in this loop.
			let { abs, max, hypot, min } = Math;
			let edgeGap = (a,b) => max( abs( cx[a]-cx[b] ) - (w[a]+w[b])/2, abs( cy[a]-cy[b] ) - (h[a]+h[b])/2 );
			let move = (d,dx,dy) => { if( d == H ) return; cx[d] += dx; cy[d] += dy; };
			let ls = links.map( l => ({ a: list.indexOf( l.a ), b: Int32Array.from( l.b.map( o => list.indexOf(o) ) ), gap: l.gap, k: l.k, to: -1 }) );
			// Each pair's own lane: Gap, plus up to LaneExtra more (so lanes vary, and yards open), plus
			// a block the snap to blocks may take back.
			let apart = new Float32Array( N*N );
			for( let i=0 ; i<N ; ++i ) for( let j=i+1 ; j<N ; ++j ) apart[i*N+j] = Gap + 1 + r.intRange( 0, laneExtra+1 );
			let Relax = SpringSteps >> 2;	// the last steps: only apart, no springs, so it settles
			// The jitter, drawn once and dealt round: a draw from the seeded stream costs 2 µs (its
			// console.assert, js/utilities.js), and the pushes apart took hundreds of thousands.
			let jitter = new Float32Array( 4096 ), dealt = 0;
			for( let k=0 ; k<jitter.length ; ++k ) jitter[k] = r.floatRange( -0.3, 0.3 );
			for( let step=0 ; step<SpringSteps+Relax ; ++step ) {
				let cool = max( 0, 1 - step/SpringSteps );
				if( step < SpringSteps ) {
					for( let l of ls ) {
						let to = l.b[0], best = Infinity;
						for( let b of l.b ) { let e = edgeGap( l.a, b ); if( e < best ) { best = e; to = b; } }
						l.to = to;
						let g = best - l.gap;
						if( g <= 0 ) continue;
						let dx = cx[to] - cx[l.a], dy = cy[to] - cy[l.a], len = hypot( dx, dy ) || 1;
						let f = min( g, 4 ) * l.k / len;
						let wa = l.a == H ? 0 : to == H ? 1 : 0.5;
						move( l.a, dx*f*2*wa, dy*f*2*wa ); move( to, -dx*f*2*(1-wa), -dy*f*2*(1-wa) );
					}
					// All drawn a little toward the main plaza, so nothing drifts off.
					for( let d=0 ; d<N ; ++d ) move( d, -cx[d]*0.01, -cy[d]*0.01 );
				}
				// Apart: no two within their lane, pushed along the axis that overlaps least, with a little
				// jitter while it's hot so rows don't line up.
				for( let a=0 ; a<N ; ++a ) for( let b=a+1 ; b<N ; ++b ) {
					let dx = cx[b] - cx[a], dy = cy[b] - cy[a];
					let ox = (w[a]+w[b])/2 + apart[a*N+b] - abs(dx), oy = (h[a]+h[b])/2 + apart[a*N+b] - abs(dy);
					if( ox <= 0 || oy <= 0 ) continue;
					let sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
					let wa = a == H ? 0 : b == H ? 1 : 0.5;
					let jit = jitter[ dealt++ & 4095 ] * cool;
					if( ox < oy ) { move( a, -sx*ox*wa, jit ); move( b, sx*ox*(1-wa), -jit ); }
					else { move( a, jit, -sy*oy*wa ); move( b, -jit, sy*oy*(1-wa) ); }
				}
			}
			list.forEach( (d,i) => { d.cx = cx[i]; d.cy = cy[i]; } );
			ls.forEach( (l,k) => { if( l.to >= 0 ) links[k].to = list[l.to]; } );
			// Snapped to blocks, then any two within Gap pushed apart by what they lack, the one that
			// isn't the main plaza, until none are.
			for( let d of list ) { d.x = Math.round( d.cx - d.w/2 ); d.y = Math.round( d.cy - d.h/2 ); }
			let settled = false;
			this.nudges = 0;
			for( let pass=0 ; pass<100 && !settled ; ++pass ) {
				settled = true;
				for( let i=0 ; i<N ; ++i ) for( let j=i+1 ; j<N ; ++j ) {
					let a = list[i], b = list[j];
					if( rectGap( a, b ) >= Gap ) continue;
					settled = false;
					this.nudges += 1;
					let ox = Math.min( a.x+a.w, b.x+b.w ) + Gap - Math.max( a.x, b.x ), oy = Math.min( a.y+a.h, b.y+b.h ) + Gap - Math.max( a.y, b.y );
					let m = b == hub ? a : b, o = m == a ? b : a;	// the one that moves: never the main plaza
					if( ox <= oy ) m.x += ( m.x + m.w/2 < o.x + o.w/2 ? -ox : ox );
					else m.y += ( m.y + m.h/2 < o.y + o.h/2 ? -oy : oy );
				}
			}
			if( !settled ) throw new LayoutMiss( 'footprints still within '+Gap+' of each other after 100 passes' );
		}

		// ---------- the wrap: the cavern round the town ----------

		// Each building's doorway (and the pen's gate in its fence): DoorWide blocks in the middle of
		// the wall facing what it's sprung to (its link's nearest), opening on the lane in front.
		// d.door: { face: the step out, cells: the wall's columns it opens, front: the lane's before them }.
		// Each building's and pen's front turned to the lane its spring pulled it toward: of the two ways its footprint
		// lets it face (its long sides, as turned: roomsPlan), the one nearer its spring's other end, else the other;
		// a doorway with no lane before it either way is a miss. d.door { face, cells (its doorway's columns), front
		// (the lane's before them) }; d.room, its room turned so.
		doorsPlan() {
			let { W, D } = this;
			for( let d of this.districts ) {
				if( !d.built ) continue;
				if( !d.built.door ) { d.room = StandingRoom.turn( d.built, [0,-1] ); continue; }	// open every way: as planned
				let l = this.links.find( o => o.a == d );
				if( !l || !l.to ) throw new Error( 'Town: '+d.id+' has no spring to face its doorway toward (spring)' );
				let dx = ( l.to.x + l.to.w/2 ) - ( d.x + d.w/2 ), dy = ( l.to.y + l.to.h/2 ) - ( d.y + d.h/2 );
				let faces = d.turned ? [ [1,0], [-1,0] ] : [ [0,-1], [0,1] ];
				if( faces[1][0]*dx + faces[1][1]*dy > faces[0][0]*dx + faces[0][1]*dy ) faces.reverse();
				d.door = null;
				for( let face of faces ) {
					let t = StandingRoom.turn( d.built, face );
					if( t.w != d.w || t.d != d.h ) throw new Error( 'Town: '+d.id+'\'s room turned is '+t.w+'×'+t.d+', its footprint '+d.w+'×'+d.h );
					let cells = t.door.cols.map( ([x,y]) => [ d.x+x, d.y+y ] ), front = cells.map( ([x,y]) => [ x+face[0], y+face[1] ] );
					if( front.some( ([x,y]) => x < 0 || y < 0 || x >= W || y >= D || this.rock[x*D+y] || this.own[x*D+y] >= 0 ) ) continue;
					d.door = { face: face, cells: cells, front: front };
					d.room = t;
					break;
				}
				if( !d.door ) throw new LayoutMiss( d.id+'\'s doorway has no lane before it, facing either way it can' );
			}
		}

		// The arrival: the town's edge, a lane column a block off the cavern wall (two from it), no
		// footprint within Gap, toward a seeded way out from the main plaza; facing the main plaza.
		arrival() {
			let { W, D } = this, r = this.rng( 'arrival' ), p = this.mainPlaza;
			let px = p.x + p.w/2, py = p.y + p.h/2, a = r.floatRange( -Math.PI, Math.PI );
			let best = null, bestScore = Infinity;
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( this.rock[i] || this.vault[i] != 2 || this.own[i] >= 0 ) continue;
				let clear = true;
				for( let dx=-Gap ; dx<=Gap && clear ; ++dx ) for( let dy=-Gap ; dy<=Gap ; ++dy ) { let u = x+dx, v = y+dy; if( u >= 0 && v >= 0 && u < W && v < D && this.own[u*D+v] >= 0 ) { clear = false; break; } }
				if( !clear ) continue;
				let da = Math.abs( Math.atan2( y-py, x-px ) - a ); da = Math.min( da, 2*Math.PI - da );
				if( da < bestScore ) { bestScore = da; best = [x,y]; }
			}
			if( !best ) throw new Error( 'Town seed '+this.seed+': no lane column by the wall, clear of every footprint, to arrive at' );
			this.spawnAt = best;
			this.spawnYaw = Math.atan2( px - best[0] - 0.5, py - best[1] - 0.5 );
		}

		// ---------- the paths of a very small town ----------

		// A very small town's paths (SmallTown; t37): a tree of 1-block paths over the lanes, from the
		// main plaza's edge to the edge of every other district and to the arrival, each the cheapest
		// way from the paths so far (a public district joined becomes a start too; a building, entered
		// not crossed, doesn't): a step costs 2, a turn 3 more, a lane column against a footprint or the
		// wall 6 more, so paths run straight down the lanes' middles where they can. Then every lane
		// column beside a path (8 round) is its verge, the grass. this.ground: by plan column, 0 a yard
		// (in a bigger town, all lanes), 1 path, 2 verge. this.pathMisses: targets no path reached.
		paths() {
			let { W, D } = this, n = W*D, list = this.districts;
			let ground = this.ground = new Uint8Array( n );
			this.pathMisses = [];
			if( !this.small ) return;
			let lane = (i) => !this.rock[i] && this.own[i] < 0;
			let tight = new Uint8Array( n );
			for( let i=0 ; i<n ; ++i ) if( lane(i) && near4( i, W, D ).some( j => !lane(j) ) ) tight[i] = 1;
			// Each lane column that ends a path: the district it's beside (its index), or -1 the arrival.
			let goal = new Int16Array( n ).fill( -2 ), hub = list.indexOf( this.mainPlaza );
			list.forEach( (d,k) => {
				if( k == hub ) return;
				if( d.door && !d.k.public ) { for( let [x,y] of d.door.front ) goal[x*D+y] = k; return; }	// a building: to its doorway (doorsPlan)
				for( let x=d.x-1 ; x<=d.x+d.w ; ++x ) for( let y=d.y-1 ; y<=d.y+d.h ; ++y ) {
					let edge = ( x == d.x-1 || x == d.x+d.w ) != ( y == d.y-1 || y == d.y+d.h );	// beside, not a corner
					if( edge && lane( x*D+y ) ) goal[x*D+y] = k;
				}
			} );
			let arrival = this.spawnAt[0]*D + this.spawnAt[1];
			goal[arrival] = -1;
			let left = new Set( list.map( (d,k) => k ).filter( k => k != hub ).concat( [ -1 ] ) );
			let joined = new Uint8Array( list.length );
			joined[hub] = 1;
			let Steps = [ -D, D, -1, 1 ];	// x-1, x+1, y-1, y+1: a state is column*5 + the step that entered it (4: a start)
			let dist = new Int32Array( n*5 ), prev = new Int32Array( n*5 );
			while( left.size ) {
				dist.fill( -1 );
				let buckets = [[]];
				for( let i=0 ; i<n ; ++i ) {
					if( !lane(i) ) continue;
					let start = ground[i] == 1 || near4( i, W, D ).some( j => this.own[j] >= 0 && joined[ this.own[j] ] && list[ this.own[j] ].k.public );
					if( start ) { dist[i*5+4] = 0; prev[i*5+4] = -1; buckets[0].push( i*5+4 ); }
				}
				let found = -1;
				for( let c=0 ; c<buckets.length && found < 0 ; ++c ) {
					let b = buckets[c];
					if( !b ) continue;
					for( let k=0 ; k<b.length ; ++k ) {
						let s = b[k], i = Math.floor( s/5 ), dir = s % 5;
						if( dist[s] != c ) continue;	// reached cheaper since
						if( goal[i] != -2 && left.has( goal[i] ) ) { found = s; break; }
						let x = Math.floor( i/D ), y = i % D;
						for( let nd=0 ; nd<4 ; ++nd ) {
							if( ( nd == 0 && x == 0 ) || ( nd == 1 && x == W-1 ) || ( nd == 2 && y == 0 ) || ( nd == 3 && y == D-1 ) ) continue;
							let j = i + Steps[nd];
							if( !lane(j) ) continue;
							let cost = c + 2 + ( dir < 4 && dir != nd ? 3 : 0 ) + ( tight[j] ? 6 : 0 ), t = j*5+nd;
							if( dist[t] >= 0 && dist[t] <= cost ) continue;
							dist[t] = cost; prev[t] = s;
							( buckets[cost] = buckets[cost] || [] ).push( t );
						}
					}
				}
				if( found < 0 ) {
					for( let k of left ) this.pathMisses.push( k < 0 ? 'the arrival has no path to it' : list[k].id+' ('+list[k].k.name+') has no path to it' );
					break;
				}
				let k = goal[ Math.floor( found/5 ) ];
				left.delete( k );
				if( k >= 0 ) joined[k] = 1;
				for( let s=found ; s >= 0 ; s=prev[s] ) ground[ Math.floor( s/5 ) ] = 1;
			}
			for( let i=0 ; i<n ; ++i ) {
				if( !lane(i) || ground[i] ) continue;
				let x = Math.floor( i/D ), y = i % D, by = false;
				for( let dx=-1 ; dx<=1 && !by ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) {
					let u = x+dx, v = y+dy;
					if( u >= 0 && v >= 0 && u < W && v < D && ground[u*D+v] == 1 ) { by = true; break; }
				}
				if( by ) ground[i] = 2;
			}
			this.pathColumns = ground.reduce( (a,g) => a + ( g == 1 ), 0 );
			this.vergeColumns = ground.reduce( (a,g) => a + ( g == 2 ), 0 );
		}

		// ---------- the checks in the plan ----------

		// From the arrival, walking lanes and public districts only (not through a home): every public
		// district's every column and a column before every home's doorway are reached (a market's stalls are a
		// step up: js/roomDistricts.js, placeDistricts). this.problems2d: what isn't.
		reach2d() {
			let { W, D } = this, n = W*D, list = this.districts;
			let walkable = (i) => !this.rock[i] && ( this.own[i] < 0 || list[ this.own[i] ].k.public );
			let seen = this.seen2d = new Uint8Array( n ), start = this.spawnAt[0]*D + this.spawnAt[1], queue = [start];
			if( !walkable(start) ) throw new Error( 'Town: the arrival ('+this.spawnAt+') is not walkable ground' );
			seen[start] = 1;
			for( let k=0 ; k<queue.length ; ++k ) for( let j of near4( queue[k], W, D ) ) if( walkable(j) && !seen[j] ) { seen[j] = 1; queue.push(j); }
			let problems = this.problems2d = [];
			for( let d of list ) {
				if( d.k.public ) {
					let missed = 0;
					for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) if( walkable(x*D+y) && !seen[x*D+y] ) missed += 1;
					if( missed ) problems.push( d.id+' ('+d.k.name+') has '+missed+' columns the lanes don\'t reach' );
				}
				else if( !d.door.front.some( ([x,y]) => seen[x*D+y] ) ) problems.push( d.id+' ('+d.k.name+') has no lane to its doorway' );
			}
			for( let p of this.pathMisses ) problems.push( 'paths: '+p );
			this.reached2d = queue.length;
		}

		// ---------- the blocks ----------

		makeGrid() {
			let { W, D } = this;
			let c = this.carving = Object.create( Carving.prototype );
			c.palette = CarvePalettes[this.plan];
			c.story = { seed: this.seed, plan: { name: this.plan, dilapidated: false }, rng: (...parts) => this.rng( 'story', ...parts ) };
			c.layout = { plan_: { rooms: this.plan }, rooms: {}, halls: {} };
			// The looks: the theme's rough rock for the cavern, each kind's own floor (and raised top); settled, its lights
			// oil lamps, not the rock's vents (Palettes.resolve, SettledLights).
			let base = c.resolve( { place: 'room', natural: true, settled: true } );
			let look = (floor,dais) => Object.assign( {}, base, { FLOOR: floor, DAIS: dais || base.DAIS } );
			c.looks = [ look( LaneFloor ) ];
			this.lookOf = { lane: 0 };
			// A very small town's ground off its paths: the cavern's own rock (the theme's natural wall).
			let groundLook = [ this.small ? c.looks.push( look( base.WALL ) ) - 1 : 0, c.looks.push( look( PathFloor ) ) - 1, c.looks.push( look( VergeFloor ) ) - 1 ];
			for( let kind in Kinds ) this.lookOf[kind] = c.looks.push( look( Kinds[kind].floor || LaneFloor, Kinds[kind].raised ) ) - 1;
			// A building's walls and roof (roomsLay), and a pen's fence: each kind's own.
			for( let kind in Kinds ) {
				let sh = Kinds[kind].shell, v = Kinds[kind].venue;
				// A style's shell (Styles, js/purposes.js: town.shell) in place of the kind's own walls, roof and raised floor.
				let ss = this.townStyle.shell;
				// A building's room (roomsLay): its floor the kind's raised floor, its walls and roof the kind's.
				if( sh ) this.lookOf['room '+kind] = c.looks.push( Object.assign( look( ss ? ss.raised : Kinds[kind].raised ), { WALL: ss ? ss.wall : sh.wall, CEILING: ss ? ss.roof : sh.roof } ) ) - 1;
				if( sh && ss ) this.lookOf[kind] = c.looks.push( look( LaneFloor, ss.raised ) ) - 1;
				// Cut into the cavern's wall (town.intoWall): its walls but the front and its roof the rock's, its
				// front a carved face, pillars either side of its doorway.
				let iw = this.townStyle.intoWall;
				if( sh && iw ) {
					this.lookOf['cut '+kind] = c.looks.push( Object.assign( look( LaneFloor ), { WALL: base.WALL, CEILING: base.WALL } ) ) - 1;
					this.lookOf['face '+kind] = c.looks.push( Object.assign( look( LaneFloor ), { WALL: iw.face, COLUMN: iw.jamb, CEILING: base.WALL } ) ) - 1;
				}
				if( v && v.fence ) this.lookOf['fence '+kind] = c.looks.push( Object.assign( look( v.floor ), { WALL: v.fence } ) ) - 1;
			}
			if( c.looks.length > 255 ) throw new Error( 'Town: '+c.looks.length+' looks, over 255 (BlockGrid.look is a byte)' );
			// A dwarven town's terraces: the rock under them, their paving; their stairs' masonry and treads (TownOrganizer.terraces).
			let tr = this.townStyle.terrace;
			if( tr ) {
				this.lookOf.terrace = c.looks.push( look( tr.top, tr.top ) ) - 1;
				this.lookOf.plinth = c.looks.push( look( base.WALL ) ) - 1;
				this.lookOf.stair = c.looks.push( Object.assign( look( tr.top ), { WALL: tr.stair, STEP: tr.top } ) ) - 1;
			}
			this.lookOf.gate = c.looks.push( Object.assign( look( Kinds.plaza.floor ), { WALL: Gates.Frame, TELEPORT: 'TELEPORTER_BLUE' } ) ) - 1;	// gatesPlace
			// As deep as the deepest room's floor goes (a pool sunk in it: roomsLay), the rock under the ground.
			let deep = Math.min( -2, ...this.districts.filter( d => d.room ).map( d => d.feet + Math.min( ...d.room.blocks.map( q => q[2] ) ) - 1 ) );
			let g = c.grid = new BlockGrid( -Band, -Band, deep, W+2*Band, D+2*Band, this.Top+4-deep );
			c.frames = new Uint8Array( g.mat.length );	// no doorway's lip framed the blu's way (Carving.hallDoorways): the kit's steps read it
			this.owner = new Int16Array( g.mat.length ).fill( -2 );	// by grid index: the district's index, -1 a lane, -2 none
			let list = this.districts;
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( this.rock[i] ) continue;
				let k = this.own[i], d = k >= 0 ? list[k] : null;
				let st = d ? this.lookOf[d.kind] : groundLook[ this.ground[i] ];
				let feet = 0;
				let set = (z,mat,s) => { let j = g.index(x,y,z); g.mat[j] = mat; g.look[j] = s; this.owner[j] = k; };
				for( let z=deep+1 ; z<-1 ; ++z ) set( z, Mat.WALL, 0 );	// the rock under it, where a room's pool sinks (roomsLay)
				set( -1, Mat.FLOOR, st );	// the ground, laid here so each kind's floor stops at its edge (the seal would take a neighbour's)
				if( d && !d.k.public ) {	// a building, raised a block; on a dwarven terrace, on the rock under it (plinth)
					for( let z=0 ; z<d.feet-1 ; ++z ) set( z, Mat.WALL, this.lookOf.plinth );
					set( d.feet-1, Mat.DAIS, st ); feet = d.feet;
				}
				else if( this.lift[i] ) {	// a terrace, on the rock; a stair's step, on its masonry
					let step = this.stepAt.has(i), ls = this.lookOf[ step ? 'stair' : 'terrace' ];
					for( let z=0 ; z<this.lift[i]-1 ; ++z ) set( z, Mat.WALL, step ? ls : this.lookOf.plinth );
					set( this.lift[i]-1, step ? Mat.STEP : Mat.DAIS, ls ); feet = this.lift[i];
				}
				for( let z=feet ; z<this.ceil[i] ; ++z ) set( z, Mat.OPEN, st );
			}
		}

		// A stand-in for what (StillStandIns), or its piece (PieceOf) facing side, at (x,y,z) in d (shells; and a
		// dwarven terrace's decor, TownOrganizer.terraceDecor).
		standInAt(d,x,y,z,what,side) {
			let g = this.carving.grid;
			let piece = PieceOf[what];
			if( piece ) {
				if( piece.symmetric ) side = 'FRONT';	// the same from every side: built once, its cells where FRONT has them
				let cells = piece.cells.map( cell => {
					let [dx,dy,dz] = pieceTurnAt( side, cell.at ), at = [ x+dx, y+dy, z+dz ];
					if( g.get(...at) != Mat.OPEN ) throw new Error( 'Town: '+d.id+'\'s '+what+' (js/dataPieces.js, '+piece.key+') at ('+bk(...at)+') isn\'t in open space' );
					return { at: at, mat: Mat[ cell.blocks[ piece.symmetric ? 'FRONT' : side ] ] };
				} );
				for( let c of cells ) g.set( ...c.at, c.mat );
				this.pieces.push( { at: [x,y,z], what: what, id: d.id, piece: piece.key, side: side, cells: cells.map( c => c.at ) } );
				return;
			}
			if( !StillStandIns.includes( what ) ) throw new Error( 'Town: '+d.id+'\'s '+what+' has no piece (js/dataPieces.js, TownPieces) and isn\'t in StillStandIns' );
			if( g.get(x,y,z) != Mat.OPEN ) throw new Error( 'Town: '+d.id+'\'s stand-in for the '+what+' at ('+bk(x,y,z)+') isn\'t in open space' );
			g.set( x, y, z, Mat.STAND_IN );
			this.standIns.push( { at: [x,y,z], what: what, id: d.id } );
		}

		// Each district's room (roomsPlan) laid in its footprint as built, turned as its doorway faces (doorsPlan), on
		// its floor's feet (a building raised a block). Where the cavern's rock comes lower than its walls or roof, the
		// rock is them (this.roofUnderRock: its roof's blocks so taken); headroom inside under Headroom, or anything
		// it holds in the rock, is an error. A window that would look out on rock is wall. A building cut into the
		// cavern's wall (d.intoWall, TownOrganizer.terraces): its walls and roof the rock's but its front, a carved
		// face, a pillar either side of its doorway. Each light whose wall is gone (an open place's) hangs on, facing
		// the way it was (Carving.wallsGone). this.pieces: { at (its first block), what, id, piece (its key), side,
		// cells }; this.standIns: { at, what, id } (StillStandIns: a STAND_IN block, js/dataBlocks.js); this.hives:
		// the kept hives, { at, id }.
		roomsLay() {
			let { W, D } = this, g = this.carving.grid, list = this.districts, c = this.carving;
			this.standIns = [];
			this.pieces = [];
			this.hives = [];
			this.roofUnderRock = 0;
			c.wallsGone = new Map();
			let rockAt = (x,y) => x < 0 || y < 0 || x >= W || y >= D || this.rock[x*D+y];
			list.forEach( (d,k) => {
				if( !d.built ) return;
				let t = d.room, feet = d.feet, face = d.door ? d.door.face : null;
				let look = this.lookOf[ ( d.envelope == 'built' ? 'room ' : d.envelope == 'fenced' ? 'fence ' : '' )+d.kind ];
				if( look === undefined ) throw new Error( 'Town: no look for '+d.id+'\'s room (makeGrid, lookOf)' );
				let inFront = (x,y) => face && ( face[0] ? x == ( face[0] > 0 ? d.w-1 : 0 ) : y == ( face[1] > 0 ? d.h-1 : 0 ) );
				let door = new Set( d.door ? d.door.cells.map( ([x,y]) => (x-d.x)+','+(y-d.y) ) : [] );
				let jamb = (x,y) => inFront(x,y) && !door.has( x+','+y ) && ( door.has( (x+1)+','+y ) || door.has( (x-1)+','+y ) || door.has( x+','+(y+1) ) || door.has( x+','+(y-1) ) );
				let outward = (x,y) => [ [1,0], [-1,0], [0,1], [0,-1] ].filter( ([a,b]) => x+a < 0 || y+b < 0 || x+a >= d.w || y+b >= d.h ).some( ([a,b]) => rockAt( d.x+x+a, d.y+y+b ) );
				for( let x=1 ; x<d.w-1 ; ++x ) for( let y=1 ; y<d.h-1 ; ++y ) if( d.envelope == 'built' && this.ceil[ (d.x+x)*D + d.y+y ] - feet < Headroom ) throw new Error( 'Town: inside '+d.id+' at ('+(d.x+x)+','+(d.y+y)+') the cavern\'s ceiling leaves '+( this.ceil[ (d.x+x)*D + d.y+y ] - feet )+' blocks of headroom, under '+Headroom );
				for( let [x,y,dz,m] of t.blocks ) {
					let gx = d.x+x, gy = d.y+y, z = feet+dz, i = gx*D+gy, lk = look;
					if( z >= this.ceil[i] ) {	// what holds it up may meet the rock; nothing it holds may
						if( !Structure.has( m ) ) throw new Error( 'Town: '+d.id+'\'s '+MatName[m]+' at ('+bk(gx,gy,z)+') is in the cavern\'s rock (its ceiling '+this.ceil[i]+')' );
						if( m == Mat.CEILING && dz == t.inner ) this.roofUnderRock += 1;
						continue;
					}
					if( m == Mat.WINDOW && ( outward(x,y) || d.intoWall && !inFront(x,y) ) ) m = Mat.WALL;
					if( d.intoWall && ( m == Mat.WALL || m == Mat.WINDOW || m == Mat.CEILING ) ) {
						if( inFront(x,y) && m != Mat.CEILING ) { lk = this.lookOf['face '+d.kind]; if( jamb(x,y) && m == Mat.WALL ) m = Mat.COLUMN; }
						else lk = this.lookOf['cut '+d.kind];
					}
					let j = g.index( gx, gy, z ), was = g.mat[j];
					if( was != Mat.OPEN && !( z < feet && ( was == Mat.FLOOR || was == Mat.DAIS || was == Mat.WALL ) ) ) throw new Error( 'Town: '+d.id+'\'s '+MatName[m]+' at ('+bk(gx,gy,z)+') meets '+MatName[was]+', not open space, or the ground and rock under its floor (a pool\'s)' );
					g.mat[j] = m; g.look[j] = lk; this.owner[j] = k;
				}
				for( let [x,y,dz,dx,dy] of t.walls ) {
					let side = Compass.find( q => q.x == dx && q.y == dy );
					if( !side ) throw new Error( 'Town: '+d.id+'\'s light at local ('+x+','+y+') hung on a wall ('+dx+','+dy+') away, not beside it' );
					c.wallsGone.set( bk( d.x+x, d.y+y, feet+dz ), side );
				}
				for( let p of t.pieces ) {
					let cells = p.cells.map( ([x,y,dz]) => [ d.x+x, d.y+y, feet+dz ] );
					this.pieces.push( { at: cells[0], what: p.what, id: d.id, piece: p.piece, side: p.side, cells: cells } );
					if( p.what == 'kept hive' ) this.hives.push( { at: cells[0], id: d.id } );
				}
				for( let s of t.standIns ) this.standIns.push( { at: [ d.x+s.at[0], d.y+s.at[1], feet+s.at[2] ], what: s.what, id: d.id } );
			} );
		}

		// The town's oil lights (js/oilLights.js; Ken, 6 Dec 2026: "in towns ... hanging lanterns or pans
		// of oil seem reasonable. just put them in mid air"; "3 blocks up is better, because two will feel
		// like it is too close"): every district a room, lit by its own lights (js/room.js, Interiors), the market's
		// too; and fonts on the cavern wall, at least 8 blocks apart, two blocks up.
		lights() {
			let { W, D } = this, g = this.carving.grid;
			this.fonts = 0;
			let chosen = [];
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( this.rock[i] || this.vault[i] != 1 || this.own[i] >= 0 || chosen.some( ([u,v]) => (u-x)**2 + (v-y)**2 < 64 ) ) continue;
				if( g.get(x,y,2) != Mat.OPEN || ![ [1,0], [-1,0], [0,1], [0,-1] ].some( ([dx,dy]) => g.get(x+dx,y+dy,2) == Mat.VOID ) ) continue;
				chosen.push( [x,y] );
				g.set( x, y, 2, Mat.FONT_LARGE );
				this.fonts += 1;
			}
		}

		// The gates (Ken, 3 Dec 2026: "start the player in town. from there blue (not purple)
		// teleporters lead to dungeons, for now, one of each theme"): GateThemes.length standing frames
		// round the main plaza, each on its edge row facing its middle: two posts and a lintel of
		// the gates' stone, three high, round a doorway a block wide and two high filled with the blue
		// teleporter (js/dataBlocks.js, TELEPORTER_BLUE). Two on the south edge, at a third and two
		// thirds along, two on the north the same (since 10 Dec 2026: six, with the Deep Halls), one in the
		// middle of each other edge; the plaza is at least 12 across. Stepping in loads the gate's dungeon (js/areas.js).
		// this.gates: gates (js/gates.js), each named by its theme (id, plan), to a dungeon of it, in the
		// plan's blocks (feet z 0).
		gatesPlace() {
			let p = this.mainPlaza, g = this.carving.grid, D = this.D, hub = this.districts.indexOf( p );
			let mid = (a,n) => a + Math.floor( n/2 );
			let slots = [
				[ p.x + Math.round( p.w/3 ), p.y, 0, 1 ],
				[ p.x + Math.round( 2*p.w/3 ), p.y, 0, 1 ],
				[ p.x + Math.round( p.w/3 ), p.y+p.h-1, 0, -1 ],
				[ p.x + Math.round( 2*p.w/3 ), p.y+p.h-1, 0, -1 ],
				[ p.x, mid( p.y, p.h ), 1, 0 ],
				[ p.x+p.w-1, mid( p.y, p.h ), -1, 0 ],
			];
			if( slots.length != GateThemes.length ) throw new Error( 'Town: '+slots.length+' gate places for '+GateThemes.length+' themes (GateThemes)' );
			let look = this.lookOf.gate;
			this.gates = GateThemes.map( (plan,k) => {
				let [x,y,fx,fy] = slots[k], ax = fy, ay = fx;	// along the edge
				let set = (u,v,z,mat) => {
					if( this.own[u*D+v] != hub || g.get(u,v,z) != Mat.OPEN ) throw new Error( 'Town seed '+this.seed+': the '+plan+' gate\'s frame at ('+bk(u,v,z)+') isn\'t open plaza ('+p.id+')' );
					let j = g.index(u,v,z); g.mat[j] = mat; g.look[j] = look;
				};
				for( let z=0 ; z<3 ; ++z ) { set( x+ax, y+ay, z, Mat.WALL ); set( x-ax, y-ay, z, Mat.WALL ); }
				set( x, y, 0, Mat.TELEPORT ); set( x, y, 1, Mat.TELEPORT ); set( x, y, 2, Mat.WALL );
				return { id: plan, plan: plan, what: 'the '+plan, to: { kind: 'dungeon', plan: plan }, at: [ x, y, 0 ], front: [ x+fx, y+fy, 0 ], face: [ fx, fy ] };
			} );
		}

		// The magic sun's place (SunShare; js/sun.js): this.sun, in the plan's blocks, { x, y } its
		// middle's column (the main plaza's middle), low its middle's z resting on the ground, high
		// hoisted, its top half a block under the ceiling, hours the council's schedule for it
		// (council.sunHours itself), model which sun (SunModelSmall, SunModelTown); null, a town without one.
		sunSite() {
			this.sun = null;
			if( !this.rng( 'sun' ).chance100( this.sunShare ) ) return;
			let p = this.mainPlaza, g = this.carving.grid;
			let x = p.x + Math.floor( p.w/2 ), y = p.y + Math.floor( p.h/2 ), ceil = this.ceil[ x*this.D + y ];
			for( let z=0 ; z<ceil ; ++z ) if( g.get(x,y,z) != Mat.OPEN ) throw new Error( 'Town seed '+this.seed+': the magic sun\'s column, the middle of '+p.id+' ('+bk(x,y,z)+'), isn\'t open up to the ceiling ('+ceil+')' );
			let high = ceil - 0.5 - SunRadius;
			if( high < SunRadius + 2 ) throw new Error( 'Town seed '+this.seed+': the ceiling over '+p.id+'\'s middle is '+ceil+', too low to hoist the magic sun' );
			this.sun = { x: x + 0.5, y: y + 0.5, low: SunRadius, high: high, ceil: ceil, hours: checkSunHours( this.council.sunHours, 'Town seed '+this.seed+'\'s council' ), model: this.small ? SunModelSmall : SunModelTown };
		}
		// The sun's place in the world's blocks (Carving.worldPos), for MagicSun (index.html).
		sunWorld() {
			if( !this.sun ) throw new Error( 'Town seed '+this.seed+' has no magic sun (sunSite)' );
			let [x,y,low] = this.carving.worldPos( [ this.sun.x, this.sun.y, this.sun.low ] );
			return { x: x, y: y, low: low, high: low - this.sun.low + this.sun.high, hours: this.sun.hours, model: this.sun.model };
		}

		// The sign nearest world x,y within SignNear blocks (a building's doorway, a stand-in), or null:
		// Play.frame shows its text as a notice (js/play.js). Allocates nothing.
		signNear(x,y) {
			let best = null, bestD = SignNear*SignNear;
			for( let s of this.signs ) { let dd = (s.x-x)*(s.x-x) + (s.y-y)*(s.y-y); if( dd <= bestD ) { bestD = dd; best = s; } }
			return best;
		}

		// Which district a block is in or beside, for the walk check's messages.
		whose(x,y,z) {
			let { W, D } = this;
			for( let r=0 ; r<=1 ; ++r ) for( let dx=-r ; dx<=r ; ++dx ) for( let dy=-r ; dy<=r ; ++dy ) {
				let u = x+dx, v = y+dy;
				if( u < 0 || v < 0 || u >= W || v >= D || this.rock[u*D+v] ) continue;
				let k = this.own[u*D+v];
				return k < 0 ? 'in a lane' : 'in '+this.districts[k].id+' ('+this.districts[k].k.name+')';
			}
			return 'in rock';
		}

		// ---------- the text ----------

		// The town from above, a character a column, north up: # the cavern wall, . lanes and yards
		// (a very small town's bare rock), = a path, " its verge (grass), each district its kind's
		// letter (Kinds), a room's placed districts their kind's letter (the market's stalls 1: 1×2, 2: 2×3, 3: 3×5:
		// js/roomDistricts.js, DistrictKinds), @ the arrival,
		// % a stand-in, & a piece (js/dataPieces.js).
		map() {
			let { W, D } = this, list = this.districts, lines = [];
			let placed = new Map();
			for( let d of list ) if( d.room ) for( let s of d.room.places ) for( let [x,y] of s.cells ) placed.set( (d.x+x)*D + d.y+y, DistrictKinds[s.kind].letter );
			let standIn = new Set( this.standIns.map( s => s.at[0]*D+s.at[1] ) ), door = new Set();
			let piece = new Set( [].concat( ...this.pieces.map( s => s.cells.map( ([x,y]) => x*D+y ) ) ) );
			for( let d of list ) if( d.door ) for( let [x,y] of d.door.cells ) door.add( x*D+y );
			for( let y=D-1 ; y>=0 ; --y ) {
				let row = '';
				for( let x=0 ; x<W ; ++x ) {
					let i = x*D+y;
					if( this.rock[i] ) { row += near4( i, W, D ).some( j => !this.rock[j] ) ? '#' : ' '; continue; }
					if( x == this.spawnAt[0] && y == this.spawnAt[1] ) row += '@';
					else if( this.gates.some( gate => gate.at[0] == x && gate.at[1] == y ) ) row += 'T';
					else if( standIn.has(i) ) row += '%';
					else if( piece.has(i) ) row += '&';
					else if( door.has(i) ) row += '+';
					else if( this.lift[i] ) row += this.stepAt.has(i) ? '/' : ':';
					else if( placed.has(i) ) row += placed.get(i);
					else row += this.own[i] >= 0 ? list[ this.own[i] ].k.letter : '.="'.charAt( this.ground[i] );
				}
				lines.push( row.replace( /\s+$/, '' ) );
			}
			return lines.join('\n');
		}

		text() {
			let c = this.carving, list = this.districts, lines = [];
			let count = (kind) => list.filter( d => d.kind == kind ).length;
			let stalls = {};
			for( let s of this.market.room.places ) stalls[s.kind] = ( stalls[s.kind] || 0 ) + 1;
			let open = 0, footprint = 0;
			for( let i=0 ; i<this.rock.length ; ++i ) if( !this.rock[i] ) { open += 1; if( this.own[i] >= 0 ) footprint += 1; }
			lines.push( 'town '+this.plan+' '+this.seed+': '+this.W+'×'+this.D+' blocks under a cavern ('+( this.attempt+1 )+' tries), '+list.length+' districts, '+this.people+' people in '+( count('mansion')+count('house')+count('shack') )+' homes ('+count('mansion')+' mansion, '+count('house')+' house, '+count('shack')+' shack) and '+this.lodged+' traders lodging at the inn '+this.inn.id );
			lines.push( '  market '+this.market.w+'×'+this.market.h+' (its stalls its room\'s placed districts): '+( stalls.trader || 0 )+' traders\' stalls 2×3 (one each for the '+Traders+'), '+( stalls.shop || 0 )+' small shops 3×5, '+( stalls.small || 0 )+' small sellers 1×2' );
			lines.push( '  the wall pulled in (hug): '+this.hugSides+' sides of districts now against the rock, '+this.hugged+' columns of lane made rock'+( this.hugKept ? ', '+this.hugKept+' sides left as they were, the lanes needing them' : '' )+'; '+this.districts.filter( d => { for( let x=d.x-1 ; x<=d.x+d.w ; ++x ) for( let y=d.y-1 ; y<=d.y+d.h ; ++y ) if( ( x < d.x || y < d.y || x >= d.x+d.w || y >= d.y+d.h ) && this.rock[x*this.D+y] ) return true; return false; } ).length+' of '+this.districts.length+' districts touch it' );
			lines.push( '  ground: '+open+' columns open, '+footprint+' footprints, '+(open-footprint)+' lanes and yards; ceiling 6 at the wall to '+this.Top+'; '+this.fonts+' fonts on the wall' );
			if( this.sun ) lines.push( '  magic sun, the '+this.sun.model+': over '+this.mainPlaza.id+'\'s middle ('+Math.floor( this.sun.x )+','+Math.floor( this.sun.y )+'), its middle '+this.sun.low+' up by night, hoisted to '+this.sun.high+' by day (the ceiling there '+this.sun.ceil+'); the council\'s hours: uncovered '+hhmm( this.sun.hours.rise )+', up by '+hhmm( this.sun.hours.up )+', lowered '+hhmm( this.sun.hours.lower )+', covered '+hhmm( this.sun.hours.down )+', '+( 24 - this.sun.hours.down + this.sun.hours.rise )+' hours of night' );
			else lines.push( '  no magic sun (one town in '+Math.round( 100/( 100-SunShare ) )+' has none)' );
			let buildings = list.filter( d => d.k.shell );
			lines.push( '  venues (community\'s, js/townVenues.js): '+this.venues.map( v => v.type.id+( v.district ? ' '+v.district.id : ' (beyond the '+v.type.gate+' gate)' )+' '+v.workers.length ).join(', ')+'; the traders: '+this.traders.map( s => s.venue.id ).join(', ') );
			lines.push( '  buildings: '+buildings.length+', each walled with a doorway '+DoorWide+' wide and '+DoorHigh+' high and roofed'+( this.roofUnderRock ? ' ('+this.roofUnderRock+' columns of roof are the cavern\'s rock)' : '' )+'; '+this.pieces.length+' pieces: '+this.pieces.map( s => s.id+' '+s.what ).join(', ')+'; '+this.standIns.length+' stand-ins: '+this.standIns.map( s => s.id+' '+s.what ).join(', ') );
			lines.push( '  households: '+this.households.map( h => h.home.id+' '+h.folk+' ('+h.people.map( p => p.job+( p.venue && p.venue.district && p.venue.district != h.home ? ' at '+p.venue.district.id : p.venue && !p.venue.district ? ' beyond the '+p.venue.type.gate+' gate' : '' ) ).join(', ')+')' ).join('; ') );
			if( this.small ) lines.push( '  paths (a very small town: '+this.core+' homes, plazas, market, inn, gardens and lots, at most '+SmallTown+'): '+this.pathColumns+' columns of path ('+PathFloor+'), '+this.vergeColumns+' of verge ('+VergeFloor+'), the rest bare rock' );
			for( let d of list ) {
				let links = this.links.filter( l => l.a == d ).map( l => 'sprung to '+( l.b.length > 1 ? 'the nearest of '+l.b.length+', ' : '' )+l.to.id+' (gap '+rectGap( d, l.to )+', wanted '+l.gap+')' );
				lines.push( '  '+( d.id+'      ' ).slice( 0, 4 )+d.label+( d.main ? ' (main)' : '' )+' at ('+d.x+','+d.y+')'+( d.k.holds ? ', holds '+d.k.holds : '' )+( links.length ? ', '+links.join(', ') : '' ) );
			}
			lines.push( '  arrival: ('+this.spawnAt+'), at the town\'s edge, facing '+this.mainPlaza.id );
			lines.push( '  gates (blue teleporters, round '+this.mainPlaza.id+'): '+this.gates.map( gate => gate.plan+' ('+gate.at.slice( 0, 2 )+')' ).join(', ') );
			if( this.problems2d.length ) lines.push( '  lanes: '+this.problems2d.join('; ') );
			else lines.push( '  lanes: reached from the arrival: every public district whole, the doorway of every building, an aisle by every stall ('+this.reached2d+' columns)' );
			if( c.problems && !this.problems2d.length ) lines.push( '  walk check: '+c.problems.replace( /\n/g, '\n  ' ) );
			else if( !c.problems ) lines.push( '  walk check: passed: sealed; walking from the arrival reaches all '+c.checked.waypoints+' waypoints (every district\'s middle, inside every building through its doorway, every gate\'s teleporter), '+c.checked.reached+' places walked to; one can walk back from every place' );
			lines.push( '  '+this.ms+' ms' );
			return lines.join('\n');
		}
	}

	return {
		Town: Town,
		TownKinds: Kinds,
		// What the town's organizer in the new composition shares (js/organizeTown.js; design.md, Composing areas).
		TownParts: { Headroom: Headroom, LayoutMiss: LayoutMiss, Attempts: Attempts, Pad: Pad, Gap: Gap, Blur: Blur, Threshold: Threshold, Wobble: Wobble, Close: Close, HugReach: HugReach, HoldFront: HoldFront, TownLanterns: TownLanterns, DoorWide: DoorWide },
		GateThemes: GateThemes,
	};
});
