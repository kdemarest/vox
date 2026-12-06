Module.add('town',function() {

	// The Town (design.md, Towns and Areas; Ken, 3 Dec 2026): a FrameType organized as a
	// conglomeration, "everything is sprung together organically - this is not a grid town". Stage 1
	// is its layout, on flat ground, as a walkable greybox: each district a footprint. Stage 2 is what
	// its buildings are, community's venues (js/townVenues.js; venuesRoll), and their shells: walls,
	// roofs and doorways, empty inside but for stand-ins for objects not yet made (doorsPlan, shells).
	//
	//   let town = new Town( seed, 'crypt' ).build( { lookAnyway: true } );	// problems in town.carving.problems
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

	let { Mat, MatName, isOpen, bk } = CarveParts;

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
		market:  { letter: 'M', name: 'market',    floor: 'SAND',           public: true },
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
	{
		let seen = {};
		for( let kind in Kinds ) {
			let k = Kinds[kind];
			if( seen[k.letter] ) throw new Error( 'Town: Kinds.'+kind+' and '+seen[k.letter]+' share the letter '+k.letter+' (js/townVenues.js)' );
			seen[k.letter] = kind;
			if( !k.public && !k.shell ) throw new Error( 'Town: Kinds.'+kind+' is neither public nor a building with a shell' );
		}
	}
	let DoorWide = 3, DoorHigh = 3;	// a building's doorway, for monsters up to 2.8×2.8 (Ken, 3 Dec 2026)
	let Headroom = 4;			// the least headroom inside a building: a monster 2.8 tall, under its roof or the cavern's
	let RoofSteps = 3;			// a roof's steps in from its eaves, a block each, then flat
	let HugReach = 12;		// blocks: a district's side this near the rock has the wall pulled in to meet it (hug)
	let HoldFront = 3;		// blocks of lane kept before each doorway, out from it, as the wall is pulled in (hug)
	let SignNear = 2;			// blocks from a doorway's or a stand-in's middle: its notice says what it is (signNear)
	let StandInSpacing = 2;		// along a building's back wall, StandInSpacing-1 blocks between one thing's end and the next's start
	let LampHigh = 3;			// blocks from a floor up to a hung lamp (lights; Ken, 6 Dec 2026: "3 blocks up is better")
	// The market's stalls (design.md): w×d blocks, a block high, each its own top.
	let StallKinds = {
		small: { w: 1, d: 2, letter: '1', top: 'PLANK',         name: 'small seller' },
		tarp:  { w: 2, d: 3, letter: '2', top: 'JUNGLE_PLANKS', name: 'stall under a tarp' },
		shop:  { w: 3, d: 5, letter: '3', top: 'STONE_BRICKS',  name: 'small shop' },
	};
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
	// standing frame of GateFrame.
	let GateThemes = [ 'crypt', 'sewer', 'cistern', 'cave', 'mines' ];
	let GateFrame = 'STONE_BRICKS';
	let StallAisle = 2, StallRowAisle = 3, StallMargin = 2;	// blocks between stalls in a row, between rows, round them

	// A miss: this try's springs didn't settle; the next try rolls new ones. Anything else thrown is a bug.
	class LayoutMiss extends Error {}

	let hhmm = (h) => String( Math.floor(h) ).padStart( 2, '0' )+':'+String( Math.round( h % 1 * 60 ) ).padStart( 2, '0' );	// game hours as 06:30, for text()
	let floor = Math.floor;	// held: a global's lookup is slow in Node's tools (spring)
	let near4 = (i,W,D) => { let x = floor(i/D), y = i % D, out = []; if( x > 0 ) out.push(i-D); if( x < W-1 ) out.push(i+D); if( y > 0 ) out.push(i-1); if( y < D-1 ) out.push(i+1); return out; };
	// Blocks between two footprints' edges (Chebyshev; negative where they overlap).
	let rectGap = (a,b) => Math.max( Math.max( a.x, b.x ) - Math.min( a.x+a.w, b.x+b.w ), Math.max( a.y, b.y ) - Math.min( a.y+a.h, b.y+b.h ) );
	// A coarse seeded noise over a W×D plan, -1..1 (as the blueprint's).
	let valueNoise = (r,W,D,cell) => {
		let cw = Math.floor( W/cell ) + 2, ch = Math.floor( D/cell ) + 2, knots = new Float32Array( cw*ch );
		for( let k=0 ; k<knots.length ; ++k ) knots[k] = r.floatRange( -1, 1 );
		let ease = (t) => t*t*(3-2*t), lerp = (a,b,t) => a + (b-a)*t;
		return (x,y) => {
			let u = x/cell, v = y/cell, i = Math.floor(u), j = Math.floor(v), fu = ease( u-i ), fv = ease( v-j );
			let k = (a,b) => knots[ (i+a)*ch + j+b ];
			return lerp( lerp( k(0,0), k(0,1), fv ), lerp( k(1,0), k(1,1), fv ), fu );
		};
	};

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
		}
		// A seeded stream for one purpose; the layout's are the try's own (not the theme's: a seed's
		// town is the same in every theme).
		rng(...parts) { let r = new Random.PseudoGenerator(); r.seed( mixSeed( this.seed, 'town', ...parts ) ); return r; }

		// options.lookAnyway: a failed check is kept in carving.problems, not thrown, so the game can
		// still be played to look at it (as the Massive's carving does).
		build(options) {
			let t0 = performance.now();
			let misses = [];
			for( let attempt=0 ; attempt<Attempts ; ++attempt ) {
				this.attempt = attempt;
				try {
					this.districtsRoll();
					this.venuesRoll();
					this.spring();
					this.wrap();
					this.doorsPlan();
					break;
				}
				catch( e ) {
					if( !(e instanceof LayoutMiss) ) throw e;
					misses.push( e.message );
				}
			}
			if( misses.length == Attempts ) throw new Error( 'Town seed '+this.seed+': no layout in '+Attempts+' tries; the last missed: '+misses[misses.length-1] );
			this.misses = misses;
			this.arrival();
			this.hug();
			this.ceiling();
			this.paths();
			this.reach2d();
			this.makeGrid();
			this.shells();
			this.lights();
			this.gatesPlace();
			this.sunSite();
			this.carve( options );
			this.ms = Math.round( performance.now() - t0 );
			return this;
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
			this.mainPlaza = add( 'plaza', r.intRange( 12, 18 ), r.intRange( 12, 18 ), { main: true } );
			this.market = this.marketPiece( r );
			list.push( this.market );
			this.plaza2 = r.chance100(60) ? add( 'plaza', r.intRange( 8, 12 ), r.intRange( 8, 12 ) ) : null;
			this.homes = this.homesFor( r );
			for( let kind of [ 'mansion', 'house', 'shack' ] ) for( let n=0 ; n<this.homes[kind] ; ++n ) add( kind, Kinds[kind].size, Kinds[kind].size );
			this.inn = add( 'inn', Kinds.inn.size, Kinds.inn.size );
			let gardens = r.intRange( 2, 4 ), lots = r.intRange( 1, 3 );
			for( let n=0 ; n<gardens ; ++n ) add( 'gardens', r.intRange( 6, 11 ), r.intRange( 6, 11 ) );
			for( let n=0 ; n<lots ; ++n ) add( 'lot', r.intRange( 6, 10 ), r.intRange( 6, 10 ) );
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
			let d = Object.assign( { kind: kind, k: Kinds[kind], w: w, h: h }, extra || {} );
			d.id = Kinds[kind].letter + list.filter( o => o.kind == kind ).length;
			list.push(d);
			return d;
		}

		// The market, built alone: its stalls (a tarp stall for each visiting trader, a small shop or
		// two, and small sellers) packed in rows across a width, StallAisle apart in a row and
		// StallRowAisle between rows, StallMargin round them. Its footprint is what they need.
		marketPiece(r) {
			let stalls = [];
			for( let n=0 ; n<Traders ; ++n ) stalls.push( { kind: 'tarp', trader: true } );
			for( let n=r.intRange( 1, 3 ) ; n>0 ; --n ) stalls.push( { kind: 'shop' } );
			for( let n=r.intRange( 4, 8 ) ; n>0 ; --n ) stalls.push( { kind: 'small' } );
			for( let i=stalls.length-1 ; i>0 ; --i ) { let j = r.intRange( 0, i+1 ); [ stalls[i], stalls[j] ] = [ stalls[j], stalls[i] ]; }
			let inner = r.intRange( 16, 24 );	// the rows' width
			let x = StallMargin, y = StallMargin, rowD = 0, right = 0;
			for( let s of stalls ) {
				let sk = StallKinds[s.kind], turned = r.chance100(30);
				s.w = turned ? sk.d : sk.w; s.d = turned ? sk.w : sk.d;
				if( x > StallMargin && x + s.w > StallMargin + inner ) { y += rowD + StallRowAisle; x = StallMargin; rowD = 0; }
				Object.assign( s, { x: x, y: y } );
				x += s.w + StallAisle + r.intRange( 0, 2 );
				rowD = Math.max( rowD, s.d );
				right = Math.max( right, s.x + s.w );
			}
			let w = right + StallMargin, h = y + rowD + StallMargin;
			return { kind: 'market', k: Kinds.market, id: 'M0', w: Math.max( w, 16 ), h: Math.max( h, 12 ), stalls: stalls };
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
		// - the 3 visiting traders are community's caravans, of goods or of food (stalls' venue).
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
			let place = (type) => {	// a venue of its own district, turned at random
				let turn = r.chance100(50);
				return venue( type, this.districtAdd( type.id, turn ? type.h : type.w, turn ? type.w : type.h ) );
			};
			let mansions = of('mansion');
			let palace = venue( V.palace, mansions[0] ), estate = mansions[1] ? venue( V.estate, mansions[1] ) : null;
			let tavern = venue( V.tavern, this.inn );
			let barracks = place( V.barracks );
			place( V[ V.barracks.also ] );
			place( V.well );
			this.park = this.districtAdd( 'park', TownPark.w, TownPark.h );
			this.traders = this.market.stalls.filter( s => s.trader ).map( s => { s.venue = r.chance100(50) ? V.caravan : V.foodCaravan; return s; } );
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
			// The rest, by community's shares: each aspect's whole share of what's left, the rest by
			// chance in proportion to what's over.
			let n = adults.length, total = 0, quota = {}, over = {};
			for( let a in AspectShare ) total += AspectShare[a];
			for( let a in AspectShare ) { quota[a] = Math.floor( n*AspectShare[a]/total ); over[a] = n*AspectShare[a]/total - quota[a]; }
			for( let left = n - Object.values( quota ).reduce( (s,q) => s+q, 0 ) ; left > 0 ; --left ) { let a = pickBy( over ); quota[a] += 1; delete over[a]; }
			let lots = of('lot'), gardens = of('gardens');
			for( let a in AspectShare ) {
				let chance = {};
				for( let id in V ) if( V[id].aspect == a && V[id].chance && [ 'building', 'open', 'gardens', 'lot', 'gate' ].includes( V[id].form ) ) chance[id] = V[id].chance;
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
			// Each district's label (the overview's, the text's).
			for( let d of list ) {
				let size = d.w+'×'+d.h, name = d.venue ? d.venue.type.name : d.k.name;
				if( d.kind == 'gardens' && !d.venue ) name = 'gardens';
				let jobs = (ps) => { let count = {}; for( let p of ps ) count[p.job] = ( count[p.job] || 0 ) + 1; return Object.keys( count ).map( j => count[j] > 1 ? count[j]+' '+( j == 'child' ? 'children' : j+'s' ) : j ).join(', '); };
				let who = d.household && d.kind != 'mansion' ? ': '+jobs( d.household.people ) : d.venue && d.venue.workers.length ? ': '+jobs( d.venue.workers ) : '';
				d.label = ( d.household && d.kind != 'mansion' ? d.k.name : name+( d.kind == 'mansion' ? ' (a mansion)' : '' ) )+' '+size+who;
				d.signText = ( d.household && d.kind != 'mansion' ? 'A '+d.k.name : 'The '+name )+' ('+d.id+')'+who;	// signNear
			}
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
			link( this.market, hub, Gap, Gap+2, 0.3 );
			if( this.plaza2 ) link( this.plaza2, r.chance100(50) ? hub : this.market, 10, 16, 0.15 );
			for( let d of of('mansion') ) link( d, hub, Gap, Gap+3, 0.2 );
			link( this.inn, [ this.market ].concat( plazas ), Gap, Gap+2, 0.5 );
			for( let d of of('house') ) link( d, pick( plazas ), Gap, Gap+4, 0.2 );
			let shacks = of('shack');
			for( let d of shacks ) link( d, [ this.market ].concat( this.plaza2 ? [ this.plaza2 ] : [], shacks.filter( o => o != d ) ), Gap, Gap+3, 0.2 );
			for( let d of of('gardens').concat( of('lot') ) ) link( d, homes, Gap, Gap+2, 0.2 );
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
				else if( near == 'residential' ) link( d, homes, Gap, Gap+2, 0.2 );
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
			for( let i=0 ; i<N ; ++i ) for( let j=i+1 ; j<N ; ++j ) apart[i*N+j] = Gap + 1 + r.intRange( 0, LaneExtra+1 );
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

		wrap() {
			let list = this.districts, r = this.rng( 'wrap', this.attempt );
			let x0 = Math.min( ...list.map( d => d.x ) ) - Pad, y0 = Math.min( ...list.map( d => d.y ) ) - Pad;
			for( let d of list ) { d.x -= x0; d.y -= y0; }
			let W = this.W = Math.max( ...list.map( d => d.x+d.w ) ) + Pad, D = this.D = Math.max( ...list.map( d => d.y+d.h ) ) + Pad, n = W*D;
			// Each plan column's district (its index), or -1: the lanes and yards.
			let own = this.own = new Int16Array( n ).fill( -1 );
			let occ = new Float32Array( n ), forced = new Uint8Array( n );
			list.forEach( (d,k) => {
				for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) {
					if( own[x*D+y] >= 0 ) throw new Error( 'Town: '+d.id+' overlaps '+list[ own[x*D+y] ].id+' at ('+x+','+y+') after the springs' );
					own[x*D+y] = k; occ[x*D+y] = 1;
				}
				for( let x=d.x-Gap ; x<d.x+d.w+Gap ; ++x ) for( let y=d.y-Gap ; y<d.y+d.h+Gap ; ++y ) forced[x*D+y] = 1;
			} );
			let blur = (a) => {
				let b = new Float32Array( n ), c = new Float32Array( n ), k = 2*Blur+1;
				for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) { let s = 0; for( let u=x-Blur ; u<=x+Blur ; ++u ) if( u >= 0 && u < W ) s += a[u*D+y]; b[x*D+y] = s/k; }
				for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) { let s = 0; for( let v=y-Blur ; v<=y+Blur ; ++v ) if( v >= 0 && v < D ) s += b[x*D+v]; c[x*D+y] = s/k; }
				return c;
			};
			let field = blur( blur( occ ) ), noise = valueNoise( r, W, D, 6 );
			let rock = this.rock = new Uint8Array( n );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y, edge = x == 0 || y == 0 || x == W-1 || y == D-1;
				if( forced[i] && edge ) throw new Error( 'Town: the lanes round a footprint reach the plan\'s edge at ('+x+','+y+'); Pad ('+Pad+') too small' );
				rock[i] = forced[i] ? 0 : edge ? 1 : field[i] + Wobble*noise(x,y) > Threshold ? 0 : 1;
			}
			// No rock tongues or islands in the town: the open ground closed (dilated by Close, then
			// eroded by as much: every notch of rock narrower than 2×Close filled), and rock the town
			// encloses (not joined to the plan's edge) opened.
			let box = (a,want) => {	// each column: whether every (want 1) or any (want 0) column within Close is open
				let b = new Uint8Array( n ), c = new Uint8Array( n );
				let pass = (src,dst,alongX) => { for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
					let hit = want;
					for( let t=-Close ; t<=Close ; ++t ) {
						let u = alongX ? x+t : x, v = alongX ? y : y+t;
						let o = u >= 0 && v >= 0 && u < W && v < D ? src[u*D+v] : 0;
						if( want ? !o : o ) { hit = 1-want; break; }
					}
					dst[x*D+y] = hit;
				} };
				pass( a, b, true ); pass( b, c, false );
				return c;
			};
			let open = new Uint8Array( n );
			for( let i=0 ; i<n ; ++i ) open[i] = rock[i] ? 0 : 1;
			let closed = box( box( open, 0 ), 1 );
			this.closedIn = 0;
			for( let i=0 ; i<n ; ++i ) if( rock[i] && closed[i] ) { rock[i] = 0; this.closedIn += 1; }
			let outside = new Uint8Array( n ), edgeQ = [];
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) if( ( x == 0 || y == 0 || x == W-1 || y == D-1 ) && rock[x*D+y] ) { outside[x*D+y] = 1; edgeQ.push( x*D+y ); }
			for( let k=0 ; k<edgeQ.length ; ++k ) for( let j of near4( edgeQ[k], W, D ) ) if( rock[j] && !outside[j] ) { outside[j] = 1; edgeQ.push(j); }
			for( let i=0 ; i<n ; ++i ) if( rock[i] && !outside[i] ) { rock[i] = 0; this.closedIn += 1; }
			// Ground not joined to the main plaza: rock. A footprint or its lane cut off: a miss.
			let hub = list.indexOf( this.mainPlaza ), start = this.mainPlaza.x*D + this.mainPlaza.y;
			let seen = new Uint8Array( n ), queue = [start];
			seen[start] = 1;
			for( let k=0 ; k<queue.length ; ++k ) for( let j of near4( queue[k], W, D ) ) if( !rock[j] && !seen[j] ) { seen[j] = 1; queue.push(j); }
			this.pinched = 0;
			for( let i=0 ; i<n ; ++i ) if( !rock[i] && !seen[i] ) {
				if( forced[i] ) throw new LayoutMiss( ( own[i] >= 0 ? list[ own[i] ].id : 'a lane at ('+Math.floor(i/D)+','+(i%D)+')' )+' is cut off from '+list[hub].id );
				rock[i] = 1; this.pinched += 1;
			}
			this.vault = this.vaultMeasure();	// each open column's blocks from the rock
			// The stalls' blocks, in the plan: 1 + the stall's index, by column.
			let m = this.market, stallAt = this.stallAt = new Int16Array( n );
			m.stalls.forEach( (s,k) => { for( let x=s.x ; x<s.x+s.w ; ++x ) for( let y=s.y ; y<s.y+s.d ; ++y ) stallAt[ (m.x+x)*D + m.y+y ] = k+1; } );
		}

		// Each building's doorway (and the pen's gate in its fence): DoorWide blocks in the middle of
		// the wall facing what it's sprung to (its link's nearest), opening on the lane in front.
		// d.door: { face: the step out, cells: the wall's columns it opens, front: the lane's before them }.
		doorsPlan() {
			let { W, D } = this;
			for( let d of this.districts ) {
				if( !d.k.shell && !( d.k.venue && d.k.venue.fence ) ) continue;
				let l = this.links.find( o => o.a == d );
				if( !l || !l.to ) throw new Error( 'Town: '+d.id+' has no spring to face its doorway toward (spring)' );
				let dx = ( l.to.x + l.to.w/2 ) - ( d.x + d.w/2 ), dy = ( l.to.y + l.to.h/2 ) - ( d.y + d.h/2 );
				let face = Math.abs(dx) > Math.abs(dy) ? [ Math.sign(dx), 0 ] : [ 0, dy < 0 ? -1 : 1 ];
				let along = face[0] ? d.h : d.w, start = Math.floor( ( along - DoorWide )/2 );
				if( start < 1 ) throw new Error( 'Town: '+d.id+'\'s wall is '+along+' long, too short for a doorway '+DoorWide+' wide between its corners' );
				let cells = [], front = [];
				for( let k=start ; k<start+DoorWide ; ++k ) {
					let x = face[0] ? ( face[0] > 0 ? d.x+d.w-1 : d.x ) : d.x+k, y = face[0] ? d.y+k : ( face[1] > 0 ? d.y+d.h-1 : d.y );
					cells.push( [x,y] ); front.push( [ x+face[0], y+face[1] ] );
				}
				for( let [x,y] of front ) if( x < 0 || y < 0 || x >= W || y >= D || this.rock[x*D+y] || this.own[x*D+y] >= 0 ) throw new Error( 'Town: '+d.id+'\'s doorway opens at ('+x+','+y+'), not on a lane' );
				d.door = { face: face, cells: cells, front: front };
			}
		}

		// Each open column's blocks from the rock (1 against it), by a search out from the rock.
		vaultMeasure() {
			let { W, D } = this, n = W*D, rock = this.rock;
			let vault = new Int16Array( n ), front = [];
			for( let i=0 ; i<n ; ++i ) if( !rock[i] && near4( i, W, D ).some( j => rock[j] ) ) { vault[i] = 1; front.push(i); }
			for( let k=0 ; k<front.length ; ++k ) for( let j of near4( front[k], W, D ) ) if( !rock[j] && !vault[j] ) { vault[j] = vault[front[k]] + 1; front.push(j); }
			return vault;
		}

		// Up to the cavern's wall (Ken, 3 Dec 2026: "in town, I think everyone would build right up to
		// the walls ... up against the cavern walls I don't think we need any space ... you can always
		// pull the walls in late in the process"): the wall pulled in, late, to meet the districts on
		// the town's edge. For each side of each district, each column along it is scanned straight out
		// to the rock; where every column between is lane, HugReach or fewer, with no other district's
		// footprint within Gap of it (the lanes between districts stay), and none kept (Hold: the
		// HoldFront blocks before each doorway, the arrival and Gap round it), the side's columns all
		// become rock, unless that cuts the lanes (reachable: from the main plaza, every public
		// district whole and every doorway's front), when the side is left as it was. Then any lane
		// left a dead end a block wide, or cut off, is rock too. The cavern's roof stays where it was
		// (ceiling reads the wrap's vault, this.vaultWrap): the rock pulled in is a cliff up to it.
		hug() {
			let { W, D } = this, n = W*D, list = this.districts, rock = this.rock, own = this.own;
			let hold = new Uint8Array( n );
			let holdAt = (x,y) => { if( x >= 0 && y >= 0 && x < W && y < D ) hold[x*D+y] = 1; };
			for( let d of list ) if( d.door ) for( let [x,y] of d.door.front ) for( let k=0 ; k<HoldFront ; ++k ) holdAt( x + d.door.face[0]*k, y + d.door.face[1]*k );
			for( let dx=-Gap ; dx<=Gap ; ++dx ) for( let dy=-Gap ; dy<=Gap ; ++dy ) holdAt( this.spawnAt[0]+dx, this.spawnAt[1]+dy );
			// Each column's nearest footprint's district within Gap, -1 none, -2 two or more.
			let nearBy = new Int16Array( n ).fill( -1 );
			list.forEach( (d,k) => {
				for( let x=Math.max( 0, d.x-Gap ) ; x<Math.min( W, d.x+d.w+Gap ) ; ++x ) for( let y=Math.max( 0, d.y-Gap ) ; y<Math.min( D, d.y+d.h+Gap ) ; ++y ) {
					let i = x*D+y;
					nearBy[i] = nearBy[i] == -1 || nearBy[i] == k ? k : -2;
				}
			} );
			let walkable = (i) => !rock[i] && !this.stallAt[i] && ( own[i] < 0 || list[ own[i] ].k.public );
			let hub = this.mainPlaza, seen = new Uint8Array( n ), queue = [];
			let reachable = () => {
				seen.fill( 0 ); queue.length = 0;
				let start = hub.x*D + hub.y;
				seen[start] = 1; queue.push( start );
				for( let k=0 ; k<queue.length ; ++k ) for( let j of near4( queue[k], W, D ) ) if( walkable(j) && !seen[j] ) { seen[j] = 1; queue.push(j); }
				for( let d of list ) {
					if( d.door && !d.door.front.some( ([x,y]) => seen[x*D+y] ) ) return false;
					if( d.k.public ) for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) if( walkable(x*D+y) && !seen[x*D+y] ) return false;
				}
				return true;
			};
			if( !reachable() ) throw new Error( 'Town seed '+this.seed+': the lanes don\'t reach every public district and doorway before the wall is pulled in (hug)' );
			this.hugged = 0; this.hugSides = 0; this.hugKept = 0;
			list.forEach( (d,k) => {
				for( let [fx,fy] of [ [1,0], [-1,0], [0,1], [0,-1] ] ) {
					let cols = [];	// the side's columns that reach the rock: each its lane columns to fill
					let along = fx ? d.h : d.w;
					for( let a=0 ; a<along ; ++a ) {
						let x = fx > 0 ? d.x+d.w : fx < 0 ? d.x-1 : d.x+a, y = fy > 0 ? d.y+d.h : fy < 0 ? d.y-1 : d.y+a;
						let run = [], ok = false;
						for( let s=0 ; s<=HugReach ; ++s, x+=fx, y+=fy ) {
							if( x < 0 || y < 0 || x >= W || y >= D ) break;
							let i = x*D+y;
							if( rock[i] ) { ok = run.length > 0; break; }
							if( own[i] >= 0 || hold[i] || nearBy[i] != k ) break;
							run.push(i);
						}
						if( ok ) cols.push( run );
					}
					if( !cols.length ) continue;
					for( let run of cols ) for( let i of run ) rock[i] = 1;
					if( reachable() ) { this.hugSides += 1; this.hugged += cols.reduce( (a,r) => a + r.length, 0 ); }
					else { for( let run of cols ) for( let i of run ) rock[i] = 0; this.hugKept += 1; }
				}
			} );
			// Dead ends a block wide, left between a corner and the rock, filled; then any lane cut off.
			for( let again=true ; again ; ) {
				again = false;
				for( let i=0 ; i<n ; ++i ) {
					if( rock[i] || own[i] >= 0 || hold[i] ) continue;
					let x = floor(i/D), y = i % D, walls = ( x == 0 || rock[i-D] ) + ( x == W-1 || rock[i+D] ) + ( y == 0 || rock[i-1] ) + ( y == D-1 || rock[i+1] );
					if( walls >= 3 ) { rock[i] = 1; this.hugged += 1; again = true; }
				}
			}
			if( !reachable() ) throw new Error( 'Town seed '+this.seed+': filling dead ends cut the lanes (hug)' );
			for( let i=0 ; i<n ; ++i ) if( !rock[i] && !seen[i] && !( own[i] >= 0 && !list[ own[i] ].k.public ) && !this.stallAt[i] ) { rock[i] = 1; this.hugged += 1; }
			this.vaultWrap = this.vault;
			this.vault = this.vaultMeasure();
		}

		// A rough dome: 6 blocks of headroom at the wall, rising to 16 or so away from it.
		ceiling() {
			let { W, D } = this, r = this.rng( 'ceiling' ), noise = valueNoise( r, W, D, 8 );
			let ceil = this.ceil = new Int16Array( W*D );
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( this.rock[i] ) continue;
				ceil[i] = 6 + Math.min( 10, Math.floor( this.vaultWrap[i]/2 ) ) + Math.round( 2*noise(x,y) );	// the first rock over the open space
			}
			this.Top = Math.max( ...ceil );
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

		// From the arrival, walking lanes and public districts only (not through a home, not over a
		// stall): every public district's every column, a column beside every home, and a column
		// beside every stall are reached. this.problems2d: what isn't.
		reach2d() {
			let { W, D } = this, n = W*D, list = this.districts;
			let walkable = (i) => !this.rock[i] && !this.stallAt[i] && ( this.own[i] < 0 || list[ this.own[i] ].k.public );
			let seen = this.seen2d = new Uint8Array( n ), start = this.spawnAt[0]*D + this.spawnAt[1], queue = [start];
			if( !walkable(start) ) throw new Error( 'Town: the arrival ('+this.spawnAt+') is not walkable ground' );
			seen[start] = 1;
			for( let k=0 ; k<queue.length ; ++k ) for( let j of near4( queue[k], W, D ) ) if( walkable(j) && !seen[j] ) { seen[j] = 1; queue.push(j); }
			let problems = this.problems2d = [];
			let besideSeen = (x0,y0,w,h) => {
				for( let x=x0-1 ; x<=x0+w ; ++x ) for( let y=y0-1 ; y<=y0+h ; ++y ) {
					let inside = x >= x0 && x < x0+w && y >= y0 && y < y0+h, corner = ( x == x0-1 || x == x0+w ) && ( y == y0-1 || y == y0+h );
					if( inside || corner || x < 0 || y < 0 || x >= W || y >= D ) continue;
					if( seen[x*D+y] ) return true;
				}
				return false;
			};
			for( let d of list ) {
				if( d.k.public ) {
					let missed = 0;
					for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) if( walkable(x*D+y) && !seen[x*D+y] ) missed += 1;
					if( missed ) problems.push( d.id+' ('+d.k.name+') has '+missed+' columns the lanes don\'t reach' );
				}
				else if( !d.door.front.some( ([x,y]) => seen[x*D+y] ) ) problems.push( d.id+' ('+d.k.name+') has no lane to its doorway' );
			}
			for( let s of this.market.stalls ) if( !besideSeen( this.market.x+s.x, this.market.y+s.y, s.w, s.d ) ) problems.push( 'the market\'s '+StallKinds[s.kind].name+' at ('+(this.market.x+s.x)+','+(this.market.y+s.y)+') has no aisle beside it' );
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
			// The styles: the theme's rough rock for the cavern, each kind's own floor (and raised top).
			let base = c.resolve( { place: 'room', natural: true } );
			let style = (floor,dais) => Object.assign( {}, base, { FLOOR: floor, DAIS: dais || base.DAIS } );
			c.styles = [ style( LaneFloor ) ];
			this.styleOf = { lane: 0 };
			// A very small town's ground off its paths: the cavern's own rock (the theme's natural wall).
			let groundStyle = [ this.small ? c.styles.push( style( base.WALL ) ) - 1 : 0, c.styles.push( style( PathFloor ) ) - 1, c.styles.push( style( VergeFloor ) ) - 1 ];
			for( let kind in Kinds ) this.styleOf[kind] = c.styles.push( style( Kinds[kind].floor || LaneFloor, Kinds[kind].raised ) ) - 1;
			// A building's walls and roof (shells), and a pen's fence: each kind's own.
			for( let kind in Kinds ) {
				let sh = Kinds[kind].shell, v = Kinds[kind].venue;
				if( sh ) this.styleOf['shell '+kind] = c.styles.push( Object.assign( style( LaneFloor ), { WALL: sh.wall, CEILING: sh.roof } ) ) - 1;
				if( v && v.fence ) this.styleOf['fence '+kind] = c.styles.push( Object.assign( style( v.floor ), { WALL: v.fence } ) ) - 1;
			}
			if( c.styles.length > 255 ) throw new Error( 'Town: '+c.styles.length+' styles, over 255 (BlockGrid.style is a byte)' );
			for( let sk in StallKinds ) this.styleOf['stall '+sk] = c.styles.push( style( Kinds.market.floor, StallKinds[sk].top ) ) - 1;
			this.styleOf.gate = c.styles.push( Object.assign( style( Kinds.plaza.floor ), { WALL: GateFrame, TELEPORT: 'TELEPORTER_BLUE' } ) ) - 1;	// gatesPlace
			let g = c.grid = new BlockGrid( -Band, -Band, -2, W+2*Band, D+2*Band, this.Top+4 );
			this.owner = new Int16Array( g.mat.length ).fill( -2 );	// by grid index: the district's index, -1 a lane, -2 none
			let list = this.districts, m = this.market;
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) {
				let i = x*D+y;
				if( this.rock[i] ) continue;
				let k = this.own[i], d = k >= 0 ? list[k] : null;
				let st = d ? this.styleOf[d.kind] : groundStyle[ this.ground[i] ];
				let feet = 0;
				let set = (z,mat,s) => { let j = g.index(x,y,z); g.mat[j] = mat; g.style[j] = s; this.owner[j] = k; };
				set( -1, Mat.FLOOR, st );	// the ground, laid here so each kind's floor stops at its edge (the seal would take a neighbour's)
				if( d && !d.k.public ) { set( 0, Mat.DAIS, st ); feet = 1; }	// a home, raised a block
				else if( this.stallAt[i] ) { set( 0, Mat.DAIS, this.styleOf[ 'stall '+m.stalls[ this.stallAt[i]-1 ].kind ] ); feet = 1; }
				for( let z=feet ; z<this.ceil[i] ; ++z ) set( z, Mat.OPEN, st );
			}
		}

		// The buildings' shells (stage 2; Ken, 3 Dec 2026: "just get those buildings shaped ... don't
		// worry about furnishings yet inside of all the houses"): on each building's raised floor, walls
		// a block thick round its footprint, its kind's tall high, with its doorway (doorsPlan) DoorWide
		// across and DoorHigh up, a lintel over it; a roof over that, stepping in a block each layer
		// from the eaves, up to RoofSteps, then flat. Inside it is empty but for its venue's stand-ins
		// in a row along the back wall (d.back, the row of floor against the wall facing the doorway;
		// lights hangs a lamp over its ends). Where the cavern's ceiling comes lower than a wall or roof,
		// the rock is the roof; headroom inside under Headroom is an error.
		// The open places: a pen's fence, a block high, with its gate (doorsPlan); fields' crops in rows,
		// an aisle between; stand-ins in the middle (a park's fountain, a well, a second plaza's statue,
		// a peddler's wagon in a lot) or, for two, across it.
		// Each stand-in that has a piece (js/dataPieces.js, PieceOf: an anvil, a well, a fountain; Ken,
		// 5 Dec 2026) is that piece, its anchor where the stand-in would be and its other cells round
		// it, facing out: a piece along a back wall toward the doorway, two in an open place toward each
		// other, one in its middle toward the main plaza. this.pieces: { at (its anchor), what, id,
		// piece (its key), side (the way it faces), cells (each block's place) }.
		// The rest (StillStandIns) are still a STAND_IN block (js/dataBlocks.js) standing in for an
		// object not yet made; its label is what (Ken, 3 Dec 2026: "a little diamond shaped cube").
		// this.standIns: { at, what, id }.
		shells() {
			let D = this.D, g = this.carving.grid, list = this.districts;
			this.standIns = [];
			this.pieces = [];
			this.roofUnderRock = 0;
			let standIn = (d,x,y,z,what,side) => {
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
			};
			// The side a piece in the middle of an open place faces: toward the main plaza's middle (the
			// main plaza's own, FRONT, south).
			let towardPlaza = (x,y) => {
				let p = this.mainPlaza, dx = p.x + Math.floor( p.w/2 ) - x, dy = p.y + Math.floor( p.h/2 ) - y;
				if( !dx && !dy ) return 'FRONT';
				return Math.abs(dx) >= Math.abs(dy) ? pieceSideFacing( Math.sign(dx), 0 ) : pieceSideFacing( 0, Math.sign(dy) );
			};
			for( let d of list ) {
				let sh = d.k.shell, type = d.venue ? d.venue.type : null;
				let mx = d.x + Math.floor( d.w/2 ), my = d.y + Math.floor( d.h/2 );
				let whats = d == this.plaza2 ? [ 'statue' ] : d.k.place ? d.k.place.standIns : type && type.standIns ? type.standIns : [];
				if( sh ) {
					let st = this.styleOf['shell '+d.kind], feet = 1, top = feet + sh.tall;
					let put = (x,y,z,mat) => {
						if( z >= this.ceil[x*D+y] ) return false;	// the cavern's rock is there
						let j = g.index(x,y,z);
						if( g.mat[j] != Mat.OPEN ) throw new Error( 'Town: '+d.id+'\'s shell at ('+bk(x,y,z)+') meets '+MatName[ g.mat[j] ]+', not open space' );
						g.mat[j] = mat; g.style[j] = st;
						return true;
					};
					let door = new Set( d.door.cells.map( ([x,y]) => x*D+y ) );
					for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) {
						let i = x*D+y, edge = x == d.x || y == d.y || x == d.x+d.w-1 || y == d.y+d.h-1;
						if( !edge && this.ceil[i] - feet < Headroom ) throw new Error( 'Town: inside '+d.id+' at ('+x+','+y+') the cavern\'s ceiling leaves '+( this.ceil[i] - feet )+' blocks of headroom, under '+Headroom );
						if( edge ) for( let z=feet ; z<top ; ++z ) if( !( door.has(i) && z < feet+DoorHigh ) ) put( x, y, z, Mat.WALL );
					}
					let steps = Math.min( RoofSteps, Math.floor( Math.min( d.w, d.h )/2 ) - 1 );
					for( let s=0 ; s<=steps ; ++s ) for( let x=d.x+s ; x<d.x+d.w-s ; ++x ) for( let y=d.y+s ; y<d.y+d.h-s ; ++y ) {
						if( !put( x, y, top+s, Mat.CEILING ) && s == 0 ) this.roofUnderRock += 1;
					}
					// The row against the back wall, from one corner to the other.
					let [fx,fy] = d.door.face, back = d.back = [];
					if( fy ) { let y = fy > 0 ? d.y+1 : d.y+d.h-2; for( let x=d.x+1 ; x<d.x+d.w-1 ; ++x ) back.push( [x,y] ); }
					else { let x = fx > 0 ? d.x+1 : d.x+d.w-2; for( let y=d.y+1 ; y<d.y+d.h-1 ; ++y ) back.push( [x,y] ); }
					// The things along it, each as wide along it as its piece (a stand-in one block), StandInSpacing-1
					// blocks between them, centred, clear of both ends (under the hung lamps). The back row runs along x
					// (a doorway in a y side) or y, from its low end; a piece's own x (across it) runs along it
					// one way or the other, by the way it faces (step).
					let side = pieceSideFacing( fx, fy );	// toward the doorway
					let [ax,ay] = pieceTurnAt( side, [1,0,0] ), step = fy ? ax : ay;
					let spans = whats.map( what => {
						let p = PieceOf[what];
						if( !p ) return [ 0, 0 ];
						let xs = p.cells.map( c => c.at[0] );
						return [ Math.min( ...xs ), Math.max( ...xs ) ];
					} );
					let span = spans.reduce( (a,[lo,hi]) => a + hi-lo+1, 0 ) + (StandInSpacing-1)*( whats.length-1 );
					if( whats.length && span > back.length - 2 ) throw new Error( 'Town: '+d.id+'\'s back wall is '+back.length+' long inside, too short for its '+whats.join( ', ' )+' ('+span+' along it, and a brazier at each end)' );
					let left = 1 + Math.floor( ( back.length - 2 - span )/2 );
					whats.forEach( (what,k) => {
						let [lo,hi] = spans[k], [x,y] = back[ step > 0 ? left - lo : left + hi ];
						standIn( d, x, y, feet, what, side );
						left += hi-lo+1 + StandInSpacing-1;
					} );
					continue;
				}
				// An open place, on the ground (feet 0).
				if( type && type.fence ) {
					let st = this.styleOf['fence '+d.kind], gate = new Set( d.door.cells.map( ([x,y]) => x*D+y ) );
					for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) {
						let edge = x == d.x || y == d.y || x == d.x+d.w-1 || y == d.y+d.h-1;
						if( !edge || gate.has( x*D+y ) ) continue;
						if( g.get(x,y,0) != Mat.OPEN ) throw new Error( 'Town: '+d.id+'\'s fence at ('+bk(x,y,0)+') isn\'t in open space' );
						let j = g.index(x,y,0); g.mat[j] = Mat.WALL; g.style[j] = st;
					}
				}
				if( type && type.crops ) {	// rows along its longer side, every other row, inside a border a block wide
					let alongX = d.w >= d.h;
					for( let x=d.x+1 ; x<d.x+d.w-1 ; ++x ) for( let y=d.y+1 ; y<d.y+d.h-1 ; ++y ) {
						if( ( alongX ? y-d.y : x-d.x ) % 2 == 0 ) continue;
						if( x == mx && y == my ) continue;	// where one stands in its middle (carve)
						if( g.get(x,y,0) != Mat.OPEN ) throw new Error( 'Town: '+d.id+'\'s crops at ('+bk(x,y,0)+') aren\'t in open space' );
						g.set( x, y, 0, Mat.MUSHROOM );
					}
				}
				if( whats.length == 1 ) standIn( d, mx, my, 0, whats[0], towardPlaza( mx, my ) );
				else if( whats.length == 2 ) { standIn( d, d.x+2, my, 0, whats[0], 'RIGHT' ); standIn( d, d.x+d.w-3, my, 0, whats[1], 'LEFT' ); }
				else if( whats.length ) throw new Error( 'Town: '+d.id+' has '+whats.length+' stand-ins; an open place has room for one or two' );
			}
		}

		// The town's oil lights (js/oilLights.js; Ken, 6 Dec 2026: "in towns ... hanging lanterns or pans
		// of oil seem reasonable. just put them in mid air"; "3 blocks up is better, because two will feel
		// like it is too close"): a lamp hung LampHigh blocks over each district's corners (over a home's
		// raised floor, over a public district's ground), a pan of oil over a plaza's or a market's, a
		// lantern over the rest's; and fonts on the cavern wall, at least 8 blocks apart, two blocks up.
		lights() {
			let { W, D } = this, g = this.carving.grid, list = this.districts;
			this.lamps = [];
			let hang = (x,y,pan) => {
				let i = x*D+y, feet = this.own[i] >= 0 && !list[ this.own[i] ].k.public ? 1 : 0;
				if( this.stallAt[i] || g.get(x,y,feet) != Mat.OPEN ) throw new Error( 'Town: a lamp over ('+bk(x,y,feet)+') isn\'t over open ground' );
				for( let z=feet+1 ; z<=feet+LampHigh ; ++z ) if( g.get(x,y,z) != Mat.OPEN ) throw new Error( 'Town: no open air '+LampHigh+' blocks over ('+bk(x,y,feet)+') to hang a lamp in' );
				g.set( x, y, feet+LampHigh, pan ? Mat.PAN_HUNG : Mat.LANTERN_HUNG );
				this.lamps.push( [x,y,feet+LampHigh] );
			};
			for( let d of list ) {
				let count = d.kind == 'plaza' ? 4 : d.kind == 'market' || d.kind == 'mansion' || d.kind == 'inn' ? 2 : 1;
				// A building's inside its walls, at the ends of the row along its back wall (shells); a
				// fenced pen's inside its fence; anything else's on its corners.
				let pan = d.kind == 'plaza' || d.kind == 'market';
				if( d.k.shell ) { for( let [x,y] of [ d.back[0], d.back[ d.back.length-1 ] ].slice( 0, count ) ) hang( x, y, pan ); continue; }
				let e = d.venue && d.venue.type.fence ? 1 : 0;
				let corners = [ [d.x+e,d.y+e], [d.x+d.w-1-e,d.y+d.h-1-e], [d.x+d.w-1-e,d.y+e], [d.x+e,d.y+d.h-1-e] ];
				for( let [x,y] of corners.slice( 0, count ) ) hang( x, y, pan );
			}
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
		// GateFrame, three high, round a doorway a block wide and two high filled with the blue
		// teleporter (js/dataBlocks.js, TELEPORTER_BLUE). Two on the south edge, at a third and two
		// thirds along, one in the middle of each other edge; the plaza is at least 12 across, so they
		// keep clear of its corners' lamps. Stepping in loads the gate's dungeon (js/areas.js).
		// this.gates: { plan, at: the teleporter's foot block, front: the column one stands in
		// before it, face: the step from it out to its front }, in the plan's blocks (feet z 0).
		gatesPlace() {
			let p = this.mainPlaza, g = this.carving.grid, D = this.D, hub = this.districts.indexOf( p );
			let mid = (a,n) => a + Math.floor( n/2 );
			let slots = [
				[ p.x + Math.round( p.w/3 ), p.y, 0, 1 ],
				[ p.x + Math.round( 2*p.w/3 ), p.y, 0, 1 ],
				[ mid( p.x, p.w ), p.y+p.h-1, 0, -1 ],
				[ p.x, mid( p.y, p.h ), 1, 0 ],
				[ p.x+p.w-1, mid( p.y, p.h ), -1, 0 ],
			];
			if( slots.length != GateThemes.length ) throw new Error( 'Town: '+slots.length+' gate places for '+GateThemes.length+' themes (GateThemes)' );
			let style = this.styleOf.gate;
			this.gates = GateThemes.map( (plan,k) => {
				let [x,y,fx,fy] = slots[k], ax = fy, ay = fx;	// along the edge
				let set = (u,v,z,mat) => {
					if( this.own[u*D+v] != hub || g.get(u,v,z) != Mat.OPEN ) throw new Error( 'Town seed '+this.seed+': the '+plan+' gate\'s frame at ('+bk(u,v,z)+') isn\'t open plaza ('+p.id+')' );
					let j = g.index(u,v,z); g.mat[j] = mat; g.style[j] = style;
				};
				for( let z=0 ; z<3 ; ++z ) { set( x+ax, y+ay, z, Mat.WALL ); set( x-ax, y-ay, z, Mat.WALL ); }
				set( x, y, 0, Mat.TELEPORT ); set( x, y, 1, Mat.TELEPORT ); set( x, y, 2, Mat.WALL );
				return { plan: plan, at: [ x, y, 0 ], front: [ x+fx, y+fy, 0 ], face: [ fx, fy ] };
			} );
		}
		// The gate whose teleporter holds world block x,y,z (its foot or the one over it), or null.
		gateAt(x,y,z) {
			for( let gate of this.gates ) {
				let [gx,gy,gz] = this.carving.worldPos( gate.at );
				if( x == gx && y == gy && ( z == gz || z == gz+1 ) ) return gate;
			}
			return null;
		}

		// The magic sun's place (SunShare; js/sun.js): this.sun, in the plan's blocks, { x, y } its
		// middle's column (the main plaza's middle), low its middle's z resting on the ground, high
		// hoisted, its top half a block under the ceiling, hours the council's schedule for it
		// (council.sunHours itself), model which sun (SunModelSmall, SunModelTown); null, a town without one.
		sunSite() {
			this.sun = null;
			if( !this.rng( 'sun' ).chance100( SunShare ) ) return;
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

		// The carving the game reads, as a dungeon's (js/carve.js): sealed, walked, checked.
		carve(options) {
			let c = this.carving, g = c.grid, list = this.districts, D = this.D;
			c.seal();
			for( let i=0 ; i<g.mat.length ; ++i ) if( isOpen( g.mat[i] ) ) { g.cut[i] = 4; g.floor[i] = 0; }	// the overview cuts all over head height
			// Each district's middle, where one stands: a home's raised floor, a public district's
			// ground; in the market, the aisle column nearest its middle.
			for( let d of list ) {
				let cx = d.x + (d.w-1)/2, cy = d.y + (d.h-1)/2, feet = d.k.public ? 0 : 1, best = null, bestD = Infinity;
				for( let x=d.x ; x<d.x+d.w ; ++x ) for( let y=d.y ; y<d.y+d.h ; ++y ) {
					if( this.stallAt[x*D+y] || g.get(x,y,feet) != Mat.OPEN ) continue;
					let dd = Math.hypot( x-cx, y-cy );
					if( dd < bestD ) { bestD = dd; best = [x,y,feet]; }
				}
				if( !best ) throw new Error( 'Town: '+d.id+' has no open column to stand in' );
				d.standAt = best;
				c.layout.rooms[d.id] = { beat: { role: 'district', difficulty: d.label }, z0: 0, dress: { monsters: [], loot: [] }, standAt: best };
			}
			// The gates (gatesPlace), each its own label in the overview; the walk check reaches each one's teleporter.
			// The signs (signNear): at each building's doorway and each stand-in, what it is, in the world's blocks.
			this.signs = [];
			for( let d of list ) if( d.k.shell ) {
				let [x,y] = d.door.front[1], [wx,wy] = c.worldPos( [ x, y, 0 ] );
				this.signs.push( { x: wx+0.5, y: wy+0.5, text: d.signText } );
			}
			for( let s of this.standIns ) { let [wx,wy] = c.worldPos( s.at ); this.signs.push( { x: wx+0.5, y: wy+0.5, text: 'A stand-in for the '+s.what+' ('+s.id+')' } ); }
			for( let s of this.pieces ) { let [wx,wy] = c.worldPos( s.at ); this.signs.push( { x: wx+0.5, y: wy+0.5, text: s.what.charAt(0).toUpperCase()+s.what.slice(1)+' ('+s.id+')' } ); }
			// The stand-ins and the pieces (shells), each labelled with what it is.
			this.standIns.forEach( (s,k) => { c.layout.rooms['stand-in '+k] = { beat: { role: 'stand-in', difficulty: 'for the '+s.what }, z0: 0, dress: { monsters: [], loot: [] }, standAt: s.at }; } );
			this.pieces.forEach( (s,k) => { c.layout.rooms['piece '+k] = { beat: { role: 'piece', difficulty: 'the '+s.what }, z0: 0, dress: { monsters: [], loot: [] }, standAt: s.at }; } );
			for( let gate of this.gates ) c.layout.rooms['gate '+gate.plan] = { beat: { role: 'gate', difficulty: 'blue teleporter to the '+gate.plan }, z0: 0, dress: { monsters: [], loot: [] }, standAt: gate.front };
			let spawn = [ this.spawnAt[0], this.spawnAt[1], 0 ];
			Object.assign( c, {
				spawn: spawn, spawnYaw: this.spawnYaw,
				waypoints: [ { at: spawn, what: 'the arrival' } ].concat( list.map( d => ({ at: d.standAt, what: d.id+'\'s middle ('+d.k.name+')' }) ), this.gates.map( gate => ({ at: gate.at, what: 'the '+gate.plan+' gate\'s blue teleporter' }) ) ),
				niches: [], fleshIn: {}, columns: {}, chasms: [], doors: [], barred: [], pull: null, river: null, rift: null,
				lights: [0,0,0,0,0], lightsOut: 0, unlit: [], trapSites: [],
				town: this,
			} );
			c.standIn = (room) => room.standAt;
			c.keyItems = () => [];
			c.markers = () => [];
			c.levels = () => [ 0, 0 ];
			c.whose = (x,y,z) => this.whose(x,y,z);
			c.text = () => this.text();
			let problems = this.problems2d.map( p => 'the lanes: '+p );
			try { c.check(); }
			catch( e ) { problems.push( e.message ); }
			c.problems = problems.length ? 'Town seed '+this.seed+' is broken:\n  '+problems.join('\n  ') : null;
			if( c.problems && !(options && options.lookAnyway) ) throw new Error( c.problems );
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
		// letter (Kinds), the market's stalls their size (1: 1×2, 2: 2×3, 3: 3×5), * a hung lamp, @ the arrival,
		// % a stand-in, & a piece (js/dataPieces.js).
		map() {
			let { W, D } = this, list = this.districts, lines = [];
			let lamp = new Set( this.lamps.map( ([x,y]) => x*D+y ) );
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
					else if( lamp.has(i) ) row += '*';
					else if( standIn.has(i) ) row += '%';
					else if( piece.has(i) ) row += '&';
					else if( door.has(i) ) row += '+';
					else if( this.stallAt[i] ) row += StallKinds[ this.market.stalls[ this.stallAt[i]-1 ].kind ].letter;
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
			for( let s of this.market.stalls ) stalls[s.kind] = ( stalls[s.kind] || 0 ) + 1;
			let open = 0, footprint = 0;
			for( let i=0 ; i<this.rock.length ; ++i ) if( !this.rock[i] ) { open += 1; if( this.own[i] >= 0 ) footprint += 1; }
			lines.push( 'town '+this.plan+' '+this.seed+': '+this.W+'×'+this.D+' blocks under a cavern ('+( this.attempt+1 )+' tries), '+list.length+' districts, '+this.people+' people in '+( count('mansion')+count('house')+count('shack') )+' homes ('+count('mansion')+' mansion, '+count('house')+' house, '+count('shack')+' shack) and '+this.lodged+' traders lodging at the inn '+this.inn.id );
			lines.push( '  market '+this.market.w+'×'+this.market.h+': '+( stalls.tarp || 0 )+' tarp stalls 2×3 ('+Traders+' the traders\'), '+( stalls.shop || 0 )+' small shops 3×5, '+( stalls.small || 0 )+' small sellers 1×2' );
			lines.push( '  the wall pulled in (hug): '+this.hugSides+' sides of districts now against the rock, '+this.hugged+' columns of lane made rock'+( this.hugKept ? ', '+this.hugKept+' sides left as they were, the lanes needing them' : '' )+'; '+this.districts.filter( d => { for( let x=d.x-1 ; x<=d.x+d.w ; ++x ) for( let y=d.y-1 ; y<=d.y+d.h ; ++y ) if( ( x < d.x || y < d.y || x >= d.x+d.w || y >= d.y+d.h ) && this.rock[x*this.D+y] ) return true; return false; } ).length+' of '+this.districts.length+' districts touch it' );
			lines.push( '  ground: '+open+' columns open, '+footprint+' footprints, '+(open-footprint)+' lanes and yards; ceiling 6 at the wall to '+this.Top+'; '+this.lamps.length+' lamps hung, '+this.fonts+' fonts on the wall' );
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
		GateThemes: GateThemes,
	};
});
