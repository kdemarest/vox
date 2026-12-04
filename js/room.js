Module.add('room',function() {

	// Rooms: the third layer of the dungeon generator (design.md, 3. Rooms). A room is built from
	// plugins: a shape makes its floor and offers sites; features take sites; a ceiling tops it.
	//
	// Two stages, in two places:
	//   planRoom( beat, theme, rand, doors )	before the layout places a room: picks its shape,
	//		recipe, ceiling and features from the theme, then grows the shape until it can hold
	//		them, its doors and its height. Returns the room's plan, in the room's own frame.
	//   new Interiors( layout ).build()		after the layout: in each placed room, routes the path
	//		between its doors, then lets features take sites, checking the walk after each.
	//
	// A room's own frame: x across, y deep, in blocks. Its entry door is on the south wall (y = 0,
	// facing -y); its spine runs north from there toward its focus. The layout turns the frame to fit
	// the world. All of it is in blocks (design.md, Rooms in blocks): its outline, its floor's height
	// at each block column, its sites; 3 blocks are a rhythm a shape may choose (bays), not a grain.
	//
	// Sites are places a shape offers, each with a type and tags: the block columns it takes (blocks),
	// the wall faces it dresses (faces, [x,y,dir]) and its height over the floor (z). A tag
	// 'mirror:<name>' joins the sites either side of the spine that must be taken together or not at
	// all; 'end', 'focus' and the like describe a site; features choose by them. Sites that share a
	// block exclude each other, but for a site tagged 'over:<role>', which may stand on blocks a
	// feature made that (a niche in the wall behind a dais).
	//
	// Wall sites take faces: pilasters (a block before the wall, and its face), and burial niches, a
	// shelf for the dead one block deep in the wall, a block above the floor (design.md, Sites). A
	// niche eats a block of the rock band round the room, leaving two between it and the next space,
	// and the seal needs one; but beside a door the hall crosses that band, so no niche stands within
	// 4 blocks of a door on its wall (doorGap). A walk-in alcove (a statue, a chest) is another kind
	// of site, a unit deep: not yet.
	//
	// Besides a shape's own sites, every plan has each wall's middle and each corner as sites,
	// found from its wall's runs (wallSites): what dresses a wall's face takes them (an ossuary's
	// skulls). A corner site holds two faces, its wall's and its corner's.

	let U = 3;	// blocks per unit, as in the layout (js/bluLayout.js)

	// Directions by index: 0 north (+y), 1 east (+x), 2 south, 3 west. Left is d+3, right d+1.
	let Compass = [
		{ x: 0, y: 1, name: 'north' },
		{ x: 1, y: 0, name: 'east' },
		{ x: 0, y:-1, name: 'south' },
		{ x:-1, y: 0, name: 'west' },
	];

	let ck = (x,y) => x+','+y;

	// Picks a key from { key: weight }.
	let weighted = (weights,rand) => {
		let total = 0;
		for( let k in weights ) total += weights[k];
		let r = rand.floatRange(0,total);
		for( let k in weights ) {
			r -= weights[k];
			if( r < 0 ) return k;
		}
		return Object.keys(weights).pop();
	};
	// All keys of { key: weight }, in a weighted random order.
	let weightedOrder = (weights,rand) => {
		let left = Object.assign( {}, weights );
		let order = [];
		while( Object.keys(left).length ) {
			let k = weighted( left, rand );
			order.push(k);
			delete left[k];
		}
		return order;
	};

	// ---- Ceilings: each says how far it rises above the walls over a span (blocks), which sets the
	// room's height, and its profile: how high it stands (blocks above the walls) at a distance off
	// a vault line, half the span across, under that rise. The blocks layer (js/carve.js) builds it.
	let Ceilings = {
		flat:	{ rise: (span) => 0, profile: (off,half,rise) => 0 },
		// A dome over a point (a vault whose two ends are one), higher than a barrel: a shrine's,
		// a cavern's.
		dome:	{
			rise: (span) => Math.ceil(span/2.5),
			profile: (off,half,rise) => off >= half ? 0 : Math.round( rise * Math.sqrt( 1 - (off/half)*(off/half) ) ),
		},
		// A segmental arch across the short span; a full half-circle would rise span/2.
		barrel:	{
			rise: (span) => Math.ceil(span/3),
			profile: (off,half,rise) => off >= half ? 0 : Math.round( rise * Math.sqrt( 1 - (off/half)*(off/half) ) ),
		},
	};
	// A low room (Ken, 2 Dec 2026: "most ceilings are just too high. let 4 empty blocks of room exist
	// sometimes"): this many open blocks over its floor, under a flat ceiling, its own ceiling's rise
	// being far too much for it.
	let LowWall = 4;
	// A low vault (Ken, 2 Dec 2026, h1: "vault sometimes"): of the low rooms whose ceiling drew a
	// vault or a dome, this % keep it, shallow: walls a block lower (LowWall-rise) springing to a
	// crown at LowWall, a rise of one block whatever the span. The wall stays three, a hall's own
	// height, so a door and its lintel fit under the spring as in any room. By the room's seed's
	// next digits, independent of whether it is low.
	let LowVault = { pct: 40, rise: 1 };

	// ---- What the theme asks of rooms, by role or difficulty: wall height in blocks, least floor
	// [w, d] in blocks, and weights for shapes, recipes and ceilings; defining features (what the
	// room is about: it grows until they fit) and optional ones, by priority; chance: the % chance an
	// optional feature is wanted at all (100 if not named).
	// low, by role: the % of the theme's rooms of that role that are low (LowWall, above), by the
	// room's seed. A role not named has none: the entry is low already, a great hall (H) never.
	// How strong a light is (design.md, 5. Dressing): a candle on the floor, a sconce or a torch on
	// the wall, a brazier standing on the floor. js/carve.js makes each its block.
	let Light = { faint: 1, dim: 2, lit: 3, blaze: 4 };
	let LightName = [ null, 'faint', 'dim', 'lit', 'blaze' ];
	// A theme's mood (Ken, 29 Nov 2026: does the theme talk about bright and gloomy?) sets how
	// strong its ordinary lights are, in room corners and along halls. Lights with a purpose stand
	// out from that: the way out a step stronger, the focus a blaze; the way in gets none.
	let LightMoods = { gloomy: Light.faint, dim: Light.dim, bright: Light.lit };

	// Each theme's rooms (Ken, 30 Nov 2026: crypt, sewer, cistern, cave with chambers; 2 Dec 2026:
	// "make Mines (a new theme) have timber regularly. mines count as worked."), and what a
	// room's purpose (js/story.js, StoryPlans purposes) changes in its program:
	//   shapes, ceilings: in place of its role's;
	//   defining: added to its role's (the room grows until they fit);
	//   want: optional features it always wants, placed first (a reservoir's pool);
	//   drop: optional features it never has (a library has no burial niches);
	//   light: steps stronger (or weaker) than the theme's mood, for its ordinary lights;
	//   natural: true for a natural (cave-like) room, whatever its shape (a cavern is one anyway),
	//     for the blocks' rules (js/carve.js, CarvePalettes).
	let RoomThemes = {
		crypt: {
			name: 'crypt',
			// Gloomy: candles in the corners, braziers at the focus, the way on lit by sconces.
			// hallEvery: a light every so many units of hall, by its role; spurs are dimmer.
			// out: in a dilapidated dungeon, % of lights gone out: plain ones, and those with a purpose
			// (the way on, the focus).
			lighting: { mood: 'gloomy', hallEvery: { main: 3, spur: 4 }, out: { plain: 50, purpose: 25 } },
			rooms: {
				// The start room: small, and only as big as its doors need (Ken, 29 Nov 2026).
				entry:		{ wall: 4, min: [6,6], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { flat: 1 }, defining: [], optional: [] },
				// Burial niches line the walls of most crypt rooms (archy.md: "symmetric coffin alcoves
				// left, right, and on the dais straight ahead"); last, so they take the walls the
				// raised features leave.
				spurEnd:	{ wall: 4, min: [6,6], shapes: { rectangle: 3, round: 1 }, recipes: null, ceilings: { flat: 1, barrel: 1 }, defining: [], optional: ['pilasters','niches'], chance: { niches: 60 } },
				E:			{ wall: 6, min: [9,9], shapes: { rectangle: 4, L: 2, round: 1, cross: 1, T: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { flat: 1, barrel: 1 }, defining: [], optional: ['pilasters','niches'], chance: { niches: 60 } },
				M:			{ wall: 6, min: [9,12], shapes: { rectangle: 4, L: 2, round: 1, cross: 1, T: 1, gallery: 1 }, recipes: { straight: 2, overlook: 1 }, ceilings: { flat: 1, barrel: 2 }, defining: [], optional: ['balcony','pilasters','niches'], chance: { niches: 60 } },
				R:			{ wall: 6, min: [9,9], shapes: { rectangle: 2, round: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1, dome: 1 }, defining: [], optional: ['dais','pilasters','niches'], chance: { niches: 60 } },
				// Columns are rare: they crowd the fighting, so only the biggest rooms get them, and
				// not always (Ken, 29 Nov 2026). A great hall may have a chasm. Ledges, mezzanines and the
				// paperclip are gone (Ken, 1 Dec 2026: "kill ledges, mezzanine, paperclip as currently
				// conceived"), to come back conceived anew.
				H:			{ wall: 8, min: [15,18], shapes: { rectangle: 3, gallery: 1, T: 1, cross: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: ['dais'], optional: ['columns','balcony','chasm','pilasters','niches'], chance: { columns: 35, chasm: 15, niches: 70 } },
			},
			purposes: {
				vestibule:	{},
				// Bones stacked on its walls first, then niches where the walls are free.
				ossuary:	{ want: ['bonework','boneCorners','niches'] },
				guardroom:	{ drop: ['niches'], light: 1 },
				library:	{ drop: ['niches','balcony'], shapes: { rectangle: 3, L: 1, gallery: 1 } },
				barracks:	{ drop: ['niches'], shapes: { rectangle: 2, L: 1 } },
				shrine:		{ defining: ['dais'], shapes: { round: 3, cross: 2, rectangle: 1 }, ceilings: { dome: 3, barrel: 1 } },
				treasury:	{ want: ['dais'] },
				tomb:		{},
				// The way home's room in every theme (Ken, 3 Dec 2026, l3: "nope it is a foyer."; js/story.js,
				// HomePurposes): a modest, tidy entrance hall, a step brighter, plain walls.
				foyer:		{ drop: ['niches'], light: 1, shapes: { rectangle: 1 } },
			},
			slack: [0,6],	// blocks of growth added at random once a room fits all it must hold, unless its role says
			low: { spurEnd: 40, E: 35, M: 25, R: 20 },
		},
		// Brick tunnels, a channel of foul water down every hall; pools in the chambers.
		sewer: {
			name: 'sewer',
			lighting: { mood: 'dim', hallEvery: { main: 4, spur: 5 }, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [6,6], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { barrel: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 4, min: [6,6], shapes: { rectangle: 1 }, recipes: null, ceilings: { barrel: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 40 } },
				E:			{ wall: 6, min: [9,9], shapes: { rectangle: 2, cross: 2, T: 2 }, recipes: { straight: 3, overlook: 1 }, ceilings: { barrel: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 40 } },
				M:			{ wall: 6, min: [9,12], shapes: { rectangle: 2, cross: 1, T: 1, gallery: 1 }, recipes: { straight: 2, overlook: 1 }, ceilings: { barrel: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 40 } },
				R:			{ wall: 6, min: [9,9], shapes: { rectangle: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: [], optional: ['dais','pilasters'] },
				H:			{ wall: 8, min: [15,18], shapes: { rectangle: 2, gallery: 1, cross: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: ['dais'], optional: ['columns','pool','pilasters'], chance: { columns: 40 } },
			},
			purposes: {
				outfall:			{},
				junction:			{ shapes: { cross: 3, T: 2, round: 1 }, ceilings: { barrel: 1, dome: 1 } },
				sluice:				{ want: ['pool'] },
				'rat nest':			{ drop: ['pool'] },
				'smugglers\' den':	{ drop: ['pool'], light: 1 },
				storeroom:			{ drop: ['pool'] },
				lair:				{ want: ['pool'] },
				foyer:				{ drop: ['pool'], light: 1 },	// the way home's (crypt's foyer says)
			},
			slack: [0,6],
			low: { spurEnd: 50, E: 40, M: 30, R: 25 },	// sewers run low
		},
		// A flooded cistern: pillared halls over still water, lit green.
		cistern: {
			name: 'cistern',
			lighting: { mood: 'dim', hallEvery: { main: 3, spur: 4 }, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [6,6], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { barrel: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 5, min: [6,6], shapes: { rectangle: 2, round: 1 }, recipes: null, ceilings: { barrel: 1, dome: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 50 } },
				E:			{ wall: 6, min: [9,9], shapes: { rectangle: 2, round: 1, gallery: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { barrel: 2, dome: 1 }, defining: [], optional: ['columns','pool','pilasters'], chance: { columns: 60, pool: 70 } },
				M:			{ wall: 8, min: [9,12], shapes: { rectangle: 2, gallery: 2, round: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { barrel: 2, dome: 1 }, defining: [], optional: ['columns','pool','pilasters'], chance: { columns: 60, pool: 70 } },
				R:			{ wall: 6, min: [9,9], shapes: { rectangle: 1, round: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1, dome: 1 }, defining: [], optional: ['dais','pool','pilasters'], chance: { pool: 50 } },
				H:			{ wall: 8, min: [15,18], shapes: { rectangle: 2, gallery: 2 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: ['dais'], optional: ['columns','pool','pilasters'], chance: { columns: 80 } },
			},
			purposes: {
				gatehouse:		{},
				reservoir:		{ want: ['columns','pool'], shapes: { gallery: 2, rectangle: 2, round: 1 } },
				'pump room':	{ drop: ['pool'], light: 1 },
				'filter beds':	{ want: ['pool'] },
				shrine:			{ defining: ['dais'], shapes: { round: 2, rectangle: 1 }, ceilings: { dome: 1 } },
				storeroom:		{ drop: ['pool'] },
				'drowned hall':	{ want: ['columns','pool'] },
				foyer:			{ drop: ['pool'], light: 1, shapes: { rectangle: 1 } },	// the way home's (crypt's foyer says)
			},
			slack: [0,6],
			low: { spurEnd: 30, E: 25, M: 15, R: 15 },	// a cistern's halls are tall
		},
		// Caves: chambers of rough rock, never square, with stalagmites, pools and chasms.
		cave: {
			name: 'cave',
			lighting: { mood: 'gloomy', hallEvery: { main: 4, spur: 5 }, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [9,9], slack: [0,0], shapes: { cavern: 1 }, recipes: null, ceilings: { dome: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 5, min: [9,9], shapes: { cavern: 1 }, recipes: null, ceilings: { dome: 1 }, defining: [], optional: ['columns','pool'], chance: { columns: 50, pool: 30 } },
				E:			{ wall: 6, min: [12,12], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: [], optional: ['columns','pool','chasm'], chance: { columns: 60, pool: 30, chasm: 15 } },
				M:			{ wall: 6, min: [12,15], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: [], optional: ['columns','chasm','pool'], chance: { columns: 60, chasm: 25, pool: 30 } },
				R:			{ wall: 6, min: [12,12], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: [], optional: ['dais','columns'], chance: { columns: 50 } },
				H:			{ wall: 8, min: [18,18], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: ['dais'], optional: ['columns','chasm','pool'], chance: { columns: 70, chasm: 35, pool: 30 } },
			},
			purposes: {
				mouth:				{},
				grotto:				{ want: ['pool'] },
				'mushroom garden':	{ drop: ['chasm'] },
				'bat roost':		{},
				camp:				{ drop: ['chasm','pool'], light: 1 },
				'ore vein':			{},
				chasm:				{ want: ['chasm'], drop: ['pool'] },
				den:				{},
				foyer:				{ drop: ['pool'], light: 1 },	// the way home's (crypt's foyer says)
			},
			slack: [0,6],
			low: { spurEnd: 50, E: 35, M: 25, R: 20 },	// a crawl of a cave
		},
		// Mines (Ken, 2 Dec 2026: "make Mines (a new theme) have timber regularly. mines count as
		// worked."): square-cut chambers of rough rock under flat roofs, shored with timber: posts
		// against the walls (pilasters, drawn as timber: js/carve.js, CarvePalettes.mines) in most
		// rooms, timber pillars (columns) in the big ones. Lanterns, a little brighter than a cave.
		mines: {
			name: 'mines',
			lighting: { mood: 'dim', hallEvery: { main: 4, spur: 5 }, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [6,6], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { flat: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 4, min: [6,6], shapes: { rectangle: 3, L: 1 }, recipes: null, ceilings: { flat: 1 }, defining: [], optional: ['pilasters','pool'], chance: { pilasters: 80, pool: 15 } },
				E:			{ wall: 6, min: [9,9], shapes: { rectangle: 4, L: 2, T: 1, cross: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { flat: 1 }, defining: [], optional: ['pilasters','columns','chasm'], chance: { pilasters: 80, columns: 30, chasm: 10 } },
				M:			{ wall: 6, min: [9,12], shapes: { rectangle: 3, L: 2, T: 1, cross: 1 }, recipes: { straight: 2, overlook: 1 }, ceilings: { flat: 1 }, defining: [], optional: ['balcony','pilasters','columns','chasm'], chance: { pilasters: 80, columns: 40, chasm: 20 } },
				R:			{ wall: 6, min: [9,9], shapes: { rectangle: 1 }, recipes: { straight: 1 }, ceilings: { flat: 1 }, defining: [], optional: ['dais','pilasters'], chance: { pilasters: 80 } },
				H:			{ wall: 8, min: [15,18], shapes: { rectangle: 3, T: 1, cross: 1 }, recipes: { straight: 1 }, ceilings: { flat: 1 }, defining: ['dais'], optional: ['columns','balcony','chasm','pilasters'], chance: { columns: 60, chasm: 30, pilasters: 80 } },
			},
			purposes: {
				adit:				{},
				gallery:			{},
				'tool store':		{ drop: ['chasm','balcony'], light: 1 },
				'ore face':			{ drop: ['balcony'] },
				'winch room':		{ want: ['chasm'], drop: ['columns'] },	// the winch over its shaft
				'miners\' bunks':	{ drop: ['chasm','columns'], light: 1, shapes: { rectangle: 2, L: 1 } },
				'deep working':		{},
				foyer:				{ drop: ['pool'], light: 1 },	// the way home's (crypt's foyer says)
			},
			slack: [0,6],
			low: { spurEnd: 50, E: 40, M: 30, R: 25 },	// mines are cut no higher than they must be
		},
	};

	// ---- Shared by shapes: a plan in blocks (design.md, Rooms in blocks) ----
	// Every shape plans in blocks, in the room's own frame (x across, y deep, the entry's wall at the
	// south): its outline (Outline, below: the block columns of its floor), its floor (floorOf), its
	// sites (each the block columns it takes, blocks; the wall faces it dresses, faces [x,y,dir]; its
	// height over the floor, z), its door spots, its spine and vaults (lines through block centres,
	// their ends at the walls). The 3-block cell is no grain of it: only a rhythm a shape chooses for
	// what stands along its walls (bays, below).

	// A floor in blocks over outline o: base(x,y), the level of the area a block column is in, under
	// any step; step(x,y), a room's own stair's step there, { feet, up } (up: the way it climbs,
	// Compass), or null. Gives feet, stair, base, up (-1 off a stair) and flat (its feet, or null on
	// a stair); each throws for a block column outside the room.
	let floorOf = (o,base,step) => {
		let at = (x,y) => { if( !o.has(x,y) ) throw new Error( 'Room floor: block column '+ck(x,y)+' is outside the room' ); };
		let f = {
			feet: (x,y) => { at(x,y); let s = step && step(x,y); return s ? s.feet : base(x,y); },
			stair: (x,y) => { at(x,y); return !!( step && step(x,y) ); },
			base: (x,y) => { at(x,y); return base(x,y); },
			up: (x,y) => { at(x,y); let s = step && step(x,y); return s ? s.up : -1; },
		};
		f.flat = (x,y) => f.stair(x,y) ? null : f.feet(x,y);
		return f;
	};
	let flatFloor = (o) => floorOf( o, () => 0, null );
	// A floor with a dais in it: a block higher on the dais's blocks, its base (the area's level
	// under it) as it was; one steps up onto it (design.md, Rooms in blocks: the dais is floor).
	let raised = (f,blocks) => {
		let on = new Set( blocks.map( b => ck(...b) ) );
		let g = Object.assign( {}, f, { feet: (x,y) => f.feet(x,y) + ( on.has( ck(x,y) ) ? 1 : 0 ) } );
		g.flat = (x,y) => g.stair(x,y) ? null : g.feet(x,y);
		return g;
	};

	// A site: type, tags, the block columns it takes, the wall faces it dresses, its height (blocks
	// over the floor) and, for a wall site, the way its wall lies.
	let site = (type,tags,blocks,faces,z,wall) => {
		let s = { type: type, tags: tags, blocks: blocks, faces: faces || [], z: z || 0 };
		if( wall !== undefined ) s.wall = wall;
		return s;
	};
	// The block columns of a box [x0..x1] by [y0..y1], inclusive.
	let box = (x0,y0,x1,y1) => { let out = []; for( let y=y0 ; y<=y1 ; ++y ) for( let x=x0 ; x<=x1 ; ++x ) out.push( [x,y] ); return out; };
	// Wall faces: the blocks of a line, each facing d.
	let faced = (blocks,d) => blocks.map( ([x,y]) => [x,y,d] );
	// A row of n blocks against the wall that way d lies, centred on m along it, at the block column
	// x or y beside that wall (a dais's back, a niche): [x,y] in order along d+1.
	let wallRow = (d,at,m,n) => {
		let P = Compass[(d+1)%4], lo = Math.ceil( m - (n-1)/2 ), out = [];
		for( let k=0 ; k<n ; ++k ) out.push( P.x ? [ lo+k, at ] : [ at, lo+k ] );
		if( P.x < 0 || P.y < 0 ) out.reverse();
		return out;
	};
	// Bays along a wall from lo to hi (blocks, inclusive): the rhythm things stand along it, a band
	// of 3 blocks after the corner's own band, then every 3, leaving the far corner's band too; the
	// spare blocks of a length not a multiple of 3 split between the two ends. Each { k, lo, mid }:
	// k counts from 1, odd ones take pilasters (or columns before them), even ones niches between.
	let bays = (lo,hi) => {
		let n = hi-lo+1, off = Math.floor( (n % U) / 2 ), out = [];
		for( let k=1 ; lo+off+U*k+2 <= hi-U ; ++k ) out.push( { k: k, lo: lo+off+U*k, mid: lo+off+U*k+1 } );
		return out;
	};
	// A pair of wall sites mirrored across the spine, on walls facing west (x = xw) and east (x = xe),
	// along y: pilasters at a bay's middle, niches its three faces.
	let sidePair = (plan,type,name,b,xw,xe) => {
		let tag = ['mirror:'+name+b.lo];
		let one = (x,d) => type == 'pilaster'
			? site( 'pilaster', tag, [[x,b.mid]], [[x,b.mid,d]], 0, d )
			: site( 'niche', tag, [], faced( [[x,b.lo],[x,b.lo+1],[x,b.lo+2]], d ), 0, d );
		plan.sites.push( one(xw,3), one(xe,1) );
	};
	// The same along x, on walls facing north (y = yn) and south (y = ys): an L's second arm.
	let barPair = (plan,type,name,b,yn,ys) => {
		let tag = ['mirror:'+name+b.lo];
		let one = (y,d) => type == 'pilaster'
			? site( 'pilaster', tag, [[b.mid,y]], [[b.mid,y,d]], 0, d )
			: site( 'niche', tag, [], faced( [[b.lo,y],[b.lo+1,y],[b.lo+2,y]], d ), 0, d );
		plan.sites.push( one(yn,0), one(ys,2) );
	};
	// The dais at the far wall (y = d-1), centred on cx: 3 blocks wide, 4 when the room is an even
	// number wide, 3 deep; and the niche in the wall behind it, over it (over:dais).
	let farDais = (plan,cx,d,tags) => {
		let n = Number.isInteger(cx) ? 3 : 4;
		let back = wallRow( 0, d-1, cx, n ).sort( (p,q) => p[0]-q[0] );
		let blocks = box( back[0][0], d-3, back[n-1][0], d-1 );
		plan.sites.push( site( 'dais', tags, blocks ) );
		plan.sites.push( site( 'niche', tags.concat(['over:dais']), [], faced( back, 0 ), 0, 0 ) );
		return blocks;
	};
	// A pit: the room's inner block columns, 3 or more from any wall every way, all on its floor (at 0,
	// no stair), for a pool or a chasm (Interiors keeps the path and the doors out of it); its edge
	// stays floor, a walk round it, and the walls free for loot.
	let pitSite = (plan) => {
		let o = plan.outline, f = plan.floor, blocks = [];
		let level = (x,y) => o.has(x,y) && f.base(x,y) == 0 && !f.stair(x,y);
		for( let [x,y] of blocksOf(o) ) {
			let ok = true;
			for( let dx=-U ; dx<=U && ok ; ++dx ) for( let dy=-U ; dy<=U && ok ; ++dy ) ok = level( x+dx, y+dy );
			if( ok ) blocks.push( [x,y] );
		}
		if( blocks.length >= 2*U*U ) plan.sites.push( site( 'pit', [], blocks ) );
	};

	// The straight runs of a plan's wall: each the block columns in order along d+1 that face the way
	// d with nothing of the room beyond, at one feet, none a stair. [{ d, blocks, feet }].
	let wallRuns = (plan) => {
		let o = plan.outline, f = plan.floor, runs = [];
		let walled = (x,y,d) => o.has(x,y) && !o.has( x+Compass[d].x, y+Compass[d].y ) && !f.stair(x,y);
		for( let d=0 ; d<4 ; ++d ) {
			let P = Compass[(d+1)%4];
			for( let [x,y] of blocksOf(o) ) {
				if( !walled(x,y,d) ) continue;
				let feet = f.feet(x,y);
				if( walled( x-P.x, y-P.y, d ) && f.feet( x-P.x, y-P.y ) == feet ) continue;	// not a run's first
				let blocks = [];
				for( let k=0 ; walled( x+k*P.x, y+k*P.y, d ) && f.feet( x+k*P.x, y+k*P.y ) == feet ; ++k ) blocks.push( [ x+k*P.x, y+k*P.y ] );
				runs.push( { d: d, blocks: blocks, feet: feet } );
			}
		}
		return runs;
	};

	// The sites every shape has, from its wall's runs (Ken, 30 Nov 2026: "center of this wall is
	// probably a site, corners are probably sites"), a run 6 blocks or longer being a wall:
	//   wallMiddle: its middle three faces (on a wall an even number long, four; six, from ten);
	//   corner: the block where two walls meet: its two faces, its wall's and its corner's way.
	// A shorter run (a round room's steps) is neither.
	let WallLeast = 2*U;
	let wallSites = (plan,runs) => {
		let walls = runs.filter( r => r.blocks.length >= WallLeast );
		for( let r of walls ) {
			let n = r.blocks.length, k = n % 2 ? 3 : n >= 10 ? 6 : 4, lo = (n-k)/2;
			plan.sites.push( site( 'wallMiddle', [], [], faced( r.blocks.slice( lo, lo+k ), r.d ), r.feet, r.d ) );
		}
		let ends = {};
		for( let r of walls ) for( let b of [ r.blocks[0], r.blocks[r.blocks.length-1] ] ) (ends[ck(...b)] = ends[ck(...b)] || []).push( r.d );
		for( let k in ends ) {
			let ds = ends[k];
			for( let d of ds ) {
				let e = (d+1)%4;
				if( !ds.includes(e) ) continue;
				let [x,y] = k.split(',').map(Number);
				let s = site( 'corner', [], [], [ [x,y,d], [x,y,e] ], plan.floor.feet(x,y), d );
				s.corner = e;
				plan.sites.push( s );
			}
		}
	};

	// Door spots, from the wall's runs: a doorway 3 wide, its middle block (bx, by) in the wall's row
	// just past the floor, the floor's block inside it (ix, iy), along a run that holds all three:
	// every place one fits (Ken, 4 Dec 2026: rated, "only outright denied if impossible"; rateSpots),
	// on a unit-grid layout only the unit grid's own middles (unitGrid). Denied: a spot in a notch
	// (its hall's 3 blocks and a block of rock either side, 3 blocks out from the wall, must be clear
	// of the room: u3, js/bluLayout.js, a hall keeps a block of rock off its room but at its doorway),
	// and one onto a dais with under 2 blocks of it to land on. Each keeps where it stands on its run
	// (run, m) for its rating. x, y: the unit the inside block is in, for a unit-grid layout (js/pit.js).
	let doorSpots = (plan,runs,unitGrid) => {
		let o = plan.outline, spots = [];
		let dais = new Set( (plan.dais || []).map( b => ck(...b) ) );
		for( let r of runs ) {
			let n = r.blocks.length, d = r.d, C = Compass[d], P = Compass[(d+1)%4];
			if( n < 3 ) continue;
			let m0 = 1, m1 = n-2;	// a doorway needs only its own 3 blocks of the wall
			let ms = [];
			if( unitGrid ) {
				for( let m=m0 ; m<=m1 ; ++m ) {
					let [ix,iy] = r.blocks[m], a = P.x ? ix : iy, c = C.x ? ix : iy;
					if( ((a % U) + U) % U == 1 && ((c % U) + U) % U == ( C.x + C.y > 0 ? U-1 : 0 ) ) ms.push(m);
				}
			}
			else for( let m=m0 ; m<=m1 ; ++m ) ms.push(m);
			for( let m of ms ) {
				let [ix,iy] = r.blocks[m];
				let notch = false;
				for( let k=1 ; k<=3 && !notch ; ++k ) for( let j=-2 ; j<=2 && !notch ; ++j ) notch = o.has( ix + k*C.x + j*P.x, iy + k*C.y + j*P.y );
				if( notch ) continue;
				let onDais = dais.has( ck(ix,iy) ), land = 0;
				while( onDais && dais.has( ck( ix-land*C.x, iy-land*C.y ) ) ) ++land;
				if( onDais && land < 2 ) continue;	// (no dais yet is under 3 deep; one that was could grow to take it)
				spots.push( { x: Math.floor(ix/U), y: Math.floor(iy/U), ix: ix, iy: iy, bx: ix+C.x, by: iy+C.y, dir: d, feet: r.feet, onDais: onDais, run: r, m: m } );
			}
		}
		return spots;
	};

	// Door spots' ratings (Ken, 4 Dec 2026: "less desirable near wall. less desirable near dias", and
	// centred, "when a dias is injected, centered to the left or right"). Each factor runs -1 to +1
	// and is weighted (DoorWeights); js/bluLayout.js adds a spot's worth, by the kind of door it would
	// be, to its choice of halls (doorWorth). Each spot gets:
	//   at: where it stands. centre: +1 at its run's middle, -1 at its ends (a dais's wall is runs of
	//     its own, a block up, so the middles either side of it are as good as any; one on the dais is
	//     the dais's own run). corner: -1 with its doorway at a corner, -0.5 a block off, 0 from two (a
	//     run's end where the wall turns, not where it steps up to a dais). feature: the same, from
	//     what is placed that a door minds, the dais and the floor's stairs (none for a door onto the
	//     dais: onDais, which js/bluLayout.js weighs by its kind).
	//   view: what a way in through it shows: the focus straight ahead (its dais), as strongly as the
	//     room has one (focus: 1 a dais it is defined by, 0.5 one it wants, 0 none), else the room's
	//     length before it; +0.5 from up on a floor above the room's.
	// Done again whenever the plan places something a door minds (finishPlan, once its dais is in).
	let DoorWeights = { centre: 2, corner: 1.5, feature: 1.5, purpose: 1.5 };
	let near01 = (gap) => gap <= 0 ? -1 : gap == 1 ? -0.5 : 0;
	let clamp1 = (v) => Math.max( -1, Math.min( 1, v ) );
	let rateSpots = (plan,program) => {
		let o = plan.outline, f = plan.floor;
		let minded = ( plan.dais || [] ).concat( blocksOf(o).filter( ([x,y]) => f.stair(x,y) ) );
		let focus = 0, fx = 0, fy = 0;
		if( plan.dais ) {
			focus = program.defining.includes('dais') ? 1 : 0.5;
			for( let [x,y] of plan.dais ) { fx += x/plan.dais.length; fy += y/plan.dais.length; }
		}
		let longest = Math.max( o.w, o.d );
		for( let s of plan.spots ) {
			let r = s.run, n = r.blocks.length, d = r.d, C = Compass[d], P = Compass[(d+1)%4], m = s.m;
			let mid = (n-1)/2, centre = n <= 3 ? 1 : clamp1( 1 - 2*Math.abs(m-mid)/(mid-1) );
			// A run's end is a corner where the wall turns (nothing of the room past it, or room beyond
			// the wall there), not where the floor steps.
			let turns = ([x,y]) => !o.has(x,y) || o.has( x+C.x, y+C.y );
			let [x0,y0] = r.blocks[0], [x1,y1] = r.blocks[n-1];
			let gaps = [];
			if( turns( [x0-P.x, y0-P.y] ) ) gaps.push( m-1 );
			if( turns( [x1+P.x, y1+P.y] ) ) gaps.push( n-2-m );
			let corner = gaps.length ? near01( Math.min(...gaps) ) : 0;
			let feature = 0;
			if( !s.onDais && minded.length ) {
				let dist = Infinity;
				for( let j=-1 ; j<=1 ; ++j ) for( let [x,y] of minded ) dist = Math.min( dist, Math.max( Math.abs(x-s.ix-j*P.x), Math.abs(y-s.iy-j*P.y) ) );
				feature = near01( dist-1 );
			}
			s.at = DoorWeights.centre*centre + DoorWeights.corner*corner + DoorWeights.feature*feature;
			let depth = 0;
			while( o.has( s.ix-depth*C.x, s.iy-depth*C.y ) ) ++depth;
			let ahead = clamp1( 2*depth/longest - 1 ), seen = 0;
			if( focus ) {
				let vx = fx-s.ix, vy = fy-s.iy, len = Math.hypot(vx,vy) || 1;
				seen = -(vx*C.x + vy*C.y)/len;
			}
			s.view = clamp1( focus*seen + (1-focus)*ahead + ( s.feet > 0 && !s.onDais ? 0.5 : 0 ) );
			s.centre = centre; s.corner = corner; s.feature = feature;	// for map.html and probes
		}
		for( let s of plan.spots ) delete s.run;
	};

	// A niche is cut a block into the wall: one whose wall ends at an inner corner (a T's stem against
	// its bar) would break through to the room round it, so such a niche goes, with its mirror.
	let thinNiches = (plan) => {
		let o = plan.outline;
		let thin = plan.sites.filter( s => s.type == 'niche' && s.faces.some( ([x,y,d]) => {
			let C = Compass[d], P = Compass[(d+1)%4];
			return o.has( x+C.x, y+C.y ) || o.has( x+C.x+P.x, y+C.y+P.y ) || o.has( x+C.x-P.x, y+C.y-P.y );
		} ) );
		let gone = thin.map( s => s.tags.find( t => t.startsWith('mirror:') ) ).filter( t => t );
		plan.sites = plan.sites.filter( s => !thin.includes(s) && !( s.type == 'niche' && s.tags.some( t => gone.includes(t) ) ) );
	};

	// Finishes a plan: drops thin niches, builds its dais into its floor when the room has one
	// (dais: the blocks of the shape's dais site; the room's plan fixes it, as the focus: plan.dais),
	// adds the wall's sites, finds the door spots (those on the dais's wall stand a block up with
	// it) and rates them (rateSpots), and names the sites.
	let finishPlan = (plan,program,dais) => {
		thinNiches( plan );
		if( dais ) {
			plan.dais = dais;
			plan.floor = raised( plan.floor, dais );
		}
		let runs = wallRuns( plan );
		wallSites( plan, runs );
		plan.spots = doorSpots( plan, runs, program.unitGrid );
		rateSpots( plan, program );
		plan.sites.forEach( (s,i) => s.id = s.type+i );
		return plan;
	};

	// Mirrors a plan across x (an L becomes a J): outline, floor, dais, sites, spots, spine and vaults.
	let mirrorPlan = (plan) => {
		let w = plan.outline.w, fx = (x) => w-1-x, fd = (d) => d==1 ? 3 : d==3 ? 1 : d;
		let o = plan.outline, f = plan.floor;
		plan.outline = new Outline( w, o.d, (x,y) => o.has( fx(x), y ) );
		let up = (x,y) => { let u = f.up( fx(x), y ); return u < 0 ? u : fd(u); };
		plan.floor = floorOf( plan.outline, (x,y) => f.base( fx(x), y ), (x,y) => f.stair( fx(x), y ) ? { feet: f.feet( fx(x), y ), up: up(x,y) } : null );
		for( let s of plan.sites ) {
			s.blocks = s.blocks.map( ([x,y]) => [fx(x),y] );
			s.faces = s.faces.map( ([x,y,d]) => [fx(x),y,fd(d)] );
			if( s.wall !== undefined ) s.wall = fd(s.wall);
			if( s.corner !== undefined ) s.corner = fd(s.corner);
		}
		for( let s of plan.spots ) {
			s.ix = fx(s.ix); s.bx = fx(s.bx); s.dir = fd(s.dir);
			s.x = Math.floor( s.ix/U );
		}
		if( plan.dais ) plan.dais = plan.dais.map( ([x,y]) => [fx(x),y] );
		plan.spine = plan.spine.map( ([x0,y0,x1,y1]) => [fx(x0),y0,fx(x1),y1] );
		plan.vaults = plan.vaults.map( ([x0,y0,x1,y1,half]) => [fx(x0),y0,fx(x1),y1,half] );
	};

	// A position's hash, 0..1, for a cavern's ragged edge: the same seed, the same cavern.
	let hash01 = (seed,x,y) => {
		let h = Math.imul( seed ^ Math.imul(x+101, 73856093) ^ Math.imul(y+307, 19349663), 0x5bd1e995 );
		h ^= h >>> 15;
		h = Math.imul( h, 0x2c1b3c6d );
		h ^= h >>> 12;
		return (h >>> 0) / 4294967296;
	};
	// Smooth noise, 0..1: the hash on a lattice every `cell` blocks, blended between its points.
	let noise01 = (seed,x,y,cell) => {
		let gx = Math.floor(x/cell), gy = Math.floor(y/cell), u = x/cell - gx, v = y/cell - gy;
		let s = (t) => t*t*(3-2*t);
		let a = hash01(seed,gx,gy), b = hash01(seed,gx+1,gy), c = hash01(seed,gx,gy+1), e = hash01(seed,gx+1,gy+1);
		return (a*(1-s(u)) + b*s(u))*(1-s(v)) + (c*(1-s(u)) + e*s(u))*s(v);
	};

	// ---- Shapes, in blocks ----
	// start(min) gives the least size (min: [w, d] in blocks); grow(size, why) one step bigger, why
	// being 'height' (widen), or anything else (lengthen); span(size) the narrowest width, for the
	// ceiling; short(size) the narrowest floor; plan(size, program) the outline, floor, sites, spots,
	// spine and vaults, or { problem }. A plan's vaults are the lines its curved ceilings run along,
	// [x0,y0,x1,y1,half]: in blocks, the ends at the walls, half the span the vault crosses.

	let RoomShapes = {};

	RoomShapes.rectangle = {
		name: 'rectangle',
		recipes: ['straight','overlook'],
		start: (min) => ({ w: min[0], d: min[1] }),
		grow: (s,why) => why=='height'
			? ( s.w <= s.d ? { w: s.w+1, d: s.d } : { w: s.w, d: s.d+1 } )
			: ( s.d < s.w+U ? { w: s.w, d: s.d+1 } : { w: s.w+1, d: s.d } ),
		span:  (s) => Math.min(s.w,s.d),
		short: (s) => Math.min(s.w,s.d),
		text:  (s) => s.w+'×'+s.d,
		plan(s,program) {
			let {w,d} = s, cx = (w-1)/2;
			let o = new Outline( w, d, () => true );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[cx, 0, cx, d-1]],
				// A vault runs the length of the room, across its short span.
				vaults: d >= w ? [[cx, -0.5, cx, d-0.5, w/2]] : [[-0.5, (d-1)/2, w-0.5, (d-1)/2, d/2]] };
			let wants = (f) => program.features.includes(f);
			if( program.recipe == 'overlook' ) {
				// A terrace across the entry end, a level up, looking over the room below: in on the
				// terrace, down a stair on the spine, out at the far end (Ken, 30 Nov 2026: a balcony
				// over a lower room). The stair, 3 wide, climbs south to the terrace's level.
				if( d < 4*U || w < U ) return { problem: 'size' };
				let t = d >= 6*U ? 2*U : U, sx = Math.floor( (w-U)/2 );
				plan.floor = floorOf( o, (x,y) => y < t ? U : 0, (x,y) => x >= sx && x < sx+U && y >= t && y < t+U ? { feet: t+U-y, up: 2 } : null );
				for( let b of bays( t-U, d-1 ) ) sidePair( plan, b.k % 2 ? 'pilaster' : 'niche', b.k % 2 ? 'p' : 'n', b, 0, w-1 );
				let dais = farDais( plan, cx, d, ['end','focus'] );
				pitSite( plan );
				finishPlan( plan, program, wants('dais') ? dais : null );
				return plan;
			}
			// Columns in two rows set in from the long walls at the pilasters' bays, leaving an aisle
			// down the spine; pilasters on the walls behind them, niches between.
			for( let b of bays( 0, d-1 ) ) {
				if( b.k % 2 && w >= 5*U ) plan.sites.push( site( 'column', ['mirror:c'+b.lo,'row:west'], [[U+1,b.mid]] ), site( 'column', ['mirror:c'+b.lo,'row:east'], [[w-U-2,b.mid]] ) );
				sidePair( plan, b.k % 2 ? 'pilaster' : 'niche', b.k % 2 ? 'p' : 'n', b, 0, w-1 );
			}
			// The dais at the far end of the spine, facing the entry, the niche behind it.
			let dais = d >= U ? farDais( plan, cx, d, ['end','focus'] ) : null;
			// Balconies a level up, two blocks deep: one alone on the far wall, or a facing pair on
			// the long walls, a corner's band clear at each end.
			if( w >= U*U ) {
				let face = box( U, d-1, w-U-1, d-1 );
				plan.sites.push( site( 'balcony', ['end'], box( U, d-2, w-U-1, d-1 ), faced( face, 0 ), U, 0 ) );
			}
			if( d >= 4*U ) {
				plan.sites.push( site( 'balcony', ['mirror:b'], box( 0, U, 1, d-U-1 ), faced( box( 0, U, 0, d-U-1 ), 3 ), U, 3 ) );
				plan.sites.push( site( 'balcony', ['mirror:b'], box( w-2, U, w-1, d-U-1 ), faced( box( w-1, U, w-1, d-U-1 ), 1 ), U, 1 ) );
			}
			pitSite( plan );
			return finishPlan( plan, program, wants('dais') ? dais : null );
		},
	};

	// An L: an arm north from the entry, then an arm east to the way out. a is the first arm's
	// width, b the second's; w and d the whole. Mirrored, it's a J.
	RoomShapes.L = {
		name: 'L',
		recipes: ['straight'],
		start: (min) => { let a = Math.max(U*U,min[0]); return { a: a, b: a, w: a+U*U, d: Math.max(min[1],a+U*U) }; },
		grow: (s,why) => why=='height'
			? { a: s.a+1, b: s.b+1, w: s.w+1, d: s.d+1 }
			: ( s.d <= s.w ? Object.assign( {}, s, { d: s.d+1 } ) : Object.assign( {}, s, { w: s.w+1 } ) ),
		span:  (s) => Math.min(s.a,s.b),
		short: (s) => Math.min(s.a,s.b),
		text:  (s) => s.w+'×'+s.d+' (arms '+s.a+', '+s.b+')',
		plan(s,program) {
			let {a,b,w,d} = s;
			if( w < a+2*U || d < b+2*U ) return { problem: 'size' };
			let sx = (a-1)/2, sy = d-1-(b-1)/2;	// the spine: up the first arm, along the second
			let o = new Outline( w, d, (x,y) => x < a || y >= d-b );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[sx,0,sx,sy],[sx,sy,w-1,sy]],
				// A vault down each arm, crossing where they meet.
				vaults: [[sx,-0.5,sx,d-0.5,a/2],[-0.5,sy,w-0.5,sy,b/2]] };
			// Pilasters in facing pairs along each arm, niches between, clear of the inner corner
			// (its wall is the other arm's); columns down the first arm when it's wide enough.
			for( let bb of bays( 0, d-b+U-1 ) ) {
				if( bb.k % 2 && a >= 5*U ) plan.sites.push( site( 'column', ['mirror:c'+bb.lo,'row:west'], [[U+1,bb.mid]] ), site( 'column', ['mirror:c'+bb.lo,'row:east'], [[a-U-2,bb.mid]] ) );
				sidePair( plan, bb.k % 2 ? 'pilaster' : 'niche', bb.k % 2 ? 'pa' : 'na', bb, 0, a-1 );
			}
			for( let bb of bays( a-U, w-1 ) ) barPair( plan, bb.k % 2 ? 'pilaster' : 'niche', bb.k % 2 ? 'pb' : 'nb', bb, d-1, d-b );
			// The focus: the dais in the outer corner, ahead of the player coming up the first arm.
			let dx = Math.round(sx), dais = box( dx-1, d-U, dx+1, d-1 );
			plan.sites.push( site( 'dais', ['corner','focus'], dais ) );
			plan.sites.push( site( 'balcony', ['end'], box( 0, d-2, a-1, d-1 ), faced( box( 0, d-1, a-1, d-1 ), 0 ), U, 0 ) );
			finishPlan( plan, program, program.features.includes('dais') ? dais : null );
			return plan;
		},
	};

	// A round room (Ken, 4 Dec 2026: the octagon as a true circle), under a dome; the shrine's shape.
	// n across, odd. Niches mid-wall; a ring of four columns round the middle and pilasters either
	// side of the niches when it's big; the dais north.
	RoomShapes.round = {
		name: 'round',
		recipes: ['straight'],
		start: (min) => { let n = Math.max(5*U, min[0], min[1]); return { n: n%2 ? n : n+1 }; },
		grow:  (s,why) => ({ n: s.n+2 }),
		coarse: true,
		span:  (s) => s.n,
		short: (s) => s.n,
		text:  (s) => s.n+'×'+s.n,
		plan(s,program) {
			let n = s.n, c = (n-1)/2, r2 = (n/2)*(n/2);
			let wants = (f) => program.features.includes(f);
			let o = new Outline( n, n, (x,y) => (x-c)*(x-c) + (y-c)*(y-c) <= r2 );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[c,0,c,n-1]], vaults: [[c,c,c,c,n/2]] };
			// The rim's block in row y on the side d faces (3 west, 1 east).
			let rim = (y,d) => { let x = d == 3 ? 0 : n-1; while( !o.has(x,y) ) x += d == 3 ? 1 : -1; return x; };
			plan.sites.push( site( 'niche', ['mirror:nw'], [], faced( [[0,c-1],[0,c],[0,c+1]], 3 ), 0, 3 ) );
			plan.sites.push( site( 'niche', ['mirror:nw'], [], faced( [[n-1,c-1],[n-1,c],[n-1,c+1]], 1 ), 0, 1 ) );
			if( n >= 7*U ) {
				for( let y of [c-U,c+U] ) {
					plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[rim(y,3),y]], [[rim(y,3),y,3]], 0, 3 ) );
					plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[rim(y,1),y]], [[rim(y,1),y,1]], 0, 1 ) );
				}
				let k = Math.floor( n/2 * 0.5 );
				for( let y of [c-k,c+k] ) plan.sites.push( site( 'column', ['mirror:c'+y], [[c-k,y]] ), site( 'column', ['mirror:c'+y], [[c+k,y]] ) );
			}
			let dais = farDais( plan, c, n, ['end','focus'] );
			pitSite( plan );
			// With the dais on the north wall, the way out is on a side wall.
			finishPlan( plan, program, wants('dais') ? dais : null );
			return plan;
		},
	};

	// A cross: four arms a wide and k long round a square crossing, two barrels crossing over it.
	RoomShapes.cross = {
		name: 'cross',
		recipes: ['straight'],
		start: (min) => ({ a: U*U, k: Math.max( U, Math.ceil( (Math.max(min[0],min[1]) - U*U) / 2 ) ) }),
		grow:  (s,why) => why=='height' ? { a: s.a+2, k: s.k } : { a: s.a, k: s.k+1 },
		coarse: true,
		span:  (s) => s.a,
		short: (s) => s.a,
		text:  (s) => (s.a+2*s.k)+'×'+(s.a+2*s.k)+' (arms '+s.a+' wide)',
		plan(s,program) {
			let {a,k} = s, w = a+2*k, c = k+(a-1)/2;
			let wants = (f) => program.features.includes(f);
			let o = new Outline( w, w, (x,y) => (x >= k && x < k+a) || (y >= k && y < k+a) );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[c,0,c,w-1]], vaults: [[c,-0.5,c,w-0.5,a/2],[-0.5,c,w-0.5,c,a/2]] };
			// Niches in the ends of the side arms, and down the sides of the south arm if it's long.
			plan.sites.push( site( 'niche', ['mirror:ne'], [], faced( [[0,c-1],[0,c],[0,c+1]], 3 ), 0, 3 ) );
			plan.sites.push( site( 'niche', ['mirror:ne'], [], faced( [[w-1,c-1],[w-1,c],[w-1,c+1]], 1 ), 0, 1 ) );
			for( let b of bays( -U, k+U-1 ) ) if( b.k % 2 ) sidePair( plan, 'niche', 'ns', b, k, k+a-1 );
			if( a >= 5*U ) {
				let lo = k+U+1, hi = k+a-U-2;
				plan.sites.push( site( 'column', ['mirror:c0'], [[lo,lo]] ), site( 'column', ['mirror:c0'], [[hi,lo]] ) );
				plan.sites.push( site( 'column', ['mirror:c1'], [[lo,hi]] ), site( 'column', ['mirror:c1'], [[hi,hi]] ) );
			}
			let dais = farDais( plan, c, w, ['end','focus'] );
			pitSite( plan );
			finishPlan( plan, program, wants('dais') ? dais : null );
			return plan;
		},
	};

	// A T: a stem a wide and st long north from the entry into a crossbar a deep and a+2k wide;
	// the dais faces the stem from the bar's far wall, the way out at one end of the bar.
	RoomShapes.T = {
		name: 'T',
		recipes: ['straight'],
		start: (min) => ({ a: U*U, k: U, st: Math.max( U, min[1]-U*U ) }),
		grow:  (s,why) => why=='height' ? { a: s.a+2, k: s.k, st: s.st } : s.st <= s.k ? { a: s.a, k: s.k, st: s.st+1 } : { a: s.a, k: s.k+1, st: s.st },
		span:  (s) => s.a,
		short: (s) => s.a,
		text:  (s) => (s.a+2*s.k)+'×'+(s.st+s.a)+' (stem '+s.st+' long, '+s.a+' wide)',
		plan(s,program) {
			let {a,k,st} = s, w = a+2*k, d = st+a, c = k+(a-1)/2, r = st+(a-1)/2;
			let o = new Outline( w, d, (x,y) => y >= st || (x >= k && x < k+a) );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[c,0,c,d-1]], vaults: [[c,-0.5,c,r,a/2],[-0.5,r,w-0.5,r,a/2]] };
			plan.sites.push( site( 'niche', ['mirror:ne'], [], faced( [[0,r-1],[0,r],[0,r+1]], 3 ), 0, 3 ) );
			plan.sites.push( site( 'niche', ['mirror:ne'], [], faced( [[w-1,r-1],[w-1,r],[w-1,r+1]], 1 ), 0, 1 ) );
			if( c-2*U >= U ) for( let x of [c-2*U, c+2*U] ) plan.sites.push( site( 'niche', ['mirror:nb'], [], faced( [[x-1,d-1],[x,d-1],[x+1,d-1]], 0 ), 0, 0 ) );
			for( let b of bays( -U, st+U-1 ) ) if( b.k % 2 ) sidePair( plan, 'niche', 'ns', b, k, k+a-1 );
			if( k >= 2*U ) for( let x of [1, w-2] ) plan.sites.push( site( 'pilaster', ['mirror:pb'], [[x,st]], [[x,st,2]], 0, 2 ) );
			let dais = farDais( plan, c, d, ['end','focus'] );
			pitSite( plan );
			finishPlan( plan, program, program.features.includes('dais') ? dais : null );
			return plan;
		},
	};

	// A gallery: long and pillared, a nave between two rows of columns and an aisle outside each,
	// a barrel down its length. Its columns are what it is (defining), wherever it's chosen.
	RoomShapes.gallery = {
		name: 'gallery',
		recipes: ['straight'],
		defining: ['columns'],
		start: (min) => ({ w: 5*U, d: Math.max(7*U, min[1]) }),
		grow:  (s,why) => why=='height' && s.w < 7*U ? { w: s.w+2, d: s.d } : { w: s.w, d: s.d+1 },
		span:  (s) => s.w,
		short: (s) => s.w,
		text:  (s) => s.w+'×'+s.d,
		plan(s,program) {
			let {w,d} = s, c = (w-1)/2;
			let wants = (f) => program.features.includes(f);
			let o = new Outline( w, d, () => true );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[c,0,c,d-1]], vaults: [[c,-0.5,c,d-0.5,w/2]] };
			for( let b of bays( 0, d-1 ) ) {
				if( b.k % 2 ) plan.sites.push( site( 'column', ['mirror:c'+b.lo,'row:west'], [[U+1,b.mid]] ), site( 'column', ['mirror:c'+b.lo,'row:east'], [[w-U-2,b.mid]] ) );
				sidePair( plan, b.k % 2 ? 'pilaster' : 'niche', b.k % 2 ? 'p' : 'n', b, 0, w-1 );
			}
			let dais = farDais( plan, c, d, ['end','focus'] );
			finishPlan( plan, program, wants('dais') ? dais : null );
			return plan;
		},
	};

	// A cavern: never square; an oval with a ragged edge (smooth noise from program.seed), always
	// open 5 blocks wide down the middle from the way in to the far end, under a dome. Stalagmites
	// (column sites, each alone) stand here and there off the middle; a rock outcrop at the far end
	// is its dais.
	RoomShapes.cavern = {
		name: 'cavern',
		natural: true,		// a natural room (js/carve.js, CarvePalettes: natural)
		recipes: ['straight'],
		start: (min) => ({ w: Math.max(U*U,min[0]), d: Math.max(U*U,min[1]) }),
		grow:  (s,why) => why=='height'
			? ( s.w <= s.d ? { w: s.w+1, d: s.d } : { w: s.w, d: s.d+1 } )
			: ( s.d < s.w+U ? { w: s.w, d: s.d+1 } : { w: s.w+1, d: s.d } ),
		span:  (s) => Math.min(s.w,s.d),
		short: (s) => Math.min(s.w,s.d) - U,
		text:  (s) => s.w+'×'+s.d+' (ragged)',
		plan(s,program) {
			let {w,d} = s, sx = Math.floor((w-1)/2), cx = (w-1)/2, cy = (d-1)/2;
			if( !Number.isInteger(program.seed) ) throw new Error( 'RoomShapes.cavern: the program has no seed for its edge (planRoom, js/room.js)' );
			let wants = (f) => program.features.includes(f);
			let keep = new Uint8Array( w*d );
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) {
				let e = ((x+0.5-w/2)/(w/2))**2 + ((y+0.5-d/2)/(d/2))**2;
				if( Math.abs(x-sx) <= 2 || e <= 0.95 + 0.7*(noise01(program.seed,x,y,U)-0.5) ) keep[y*w+x] = 1;
			}
			let kept = (x,y) => x >= 0 && y >= 0 && x < w && y < d && keep[y*w+x];
			// No spur a block wide: each block in a 2 by 2 of the floor, but down the middle.
			let thin = [];
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) {
				if( !kept(x,y) || Math.abs(x-sx) <= 2 ) continue;
				if( ![[0,0],[-1,0],[0,-1],[-1,-1]].some( ([i,j]) => kept(x+i,y+j) && kept(x+i+1,y+j) && kept(x+i,y+j+1) && kept(x+i+1,y+j+1) ) ) thin.push( y*w+x );
			}
			for( let i of thin ) keep[i] = 0;
			// Only what joins the middle: a flood from the way in.
			let seen = new Uint8Array( w*d ), todo = [[sx,0]];
			seen[sx] = 1;
			while( todo.length ) {
				let [x,y] = todo.pop();
				for( let C of Compass ) if( kept(x+C.x,y+C.y) && !seen[(y+C.y)*w+x+C.x] ) { seen[(y+C.y)*w+x+C.x] = 1; todo.push( [x+C.x,y+C.y] ); }
			}
			let o = new Outline( w, d, (x,y) => seen[y*w+x] == 1 );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[sx,0,sx,d-1]], vaults: [[cx,cy,cx,cy,Math.min(w,d)/2]] };
			// Stalagmites: blocks 2 or more inside the edge, off the middle, none within 3 of another.
			let taken = [];
			for( let [x,y] of blocksOf(o) ) {
				if( Math.abs(x-sx) <= U || hash01(program.seed+7,x,y) > 0.04 ) continue;
				let inner = true;
				for( let i=-2 ; i<=2 && inner ; ++i ) for( let j=-2 ; j<=2 && inner ; ++j ) inner = o.has(x+i,y+j);
				if( !inner || taken.some( ([a,b]) => Math.abs(a-x) <= U && Math.abs(b-y) <= U ) ) continue;
				taken.push( [x,y] );
				plan.sites.push( site( 'column', ['mirror:s'+taken.length], [[x,y]] ) );
			}
			let dais = box( sx-1, d-U, sx+1, d-1 );
			plan.sites.push( site( 'dais', ['end','focus'], dais ) );
			pitSite( plan );
			finishPlan( plan, program, wants('dais') ? dais : null );
			return plan;
		},
	};

	// ---- Features ----
	// site: the site type taken. mode 'all' takes every free mirror group of that type (columns in
	// pairs down a hall); 'one' takes one free option, a single site or a mirror group. min: the
	// fewest options it must take to stand. wall: the least wall height (blocks) it needs: a level up
	// for its floor, and headroom over it. role: what its blocks become; blocks: whether that stops
	// the walk; planned: it is part of the room's plan, not placed by Interiors (a dais). onPath: it may stand on the path (it's in the wall, in no one's way); doorGap: none
	// within 4 blocks of a door on the same wall. aroundPath: it takes what's left of its site once
	// the path and the doors' blocks are kept out, least: the fewest blocks it needs then. atFloor:
	// it cuts into the room's own floor or hangs from it (js/carve.js, carveFeatures), so in a room
	// with districts it takes only blocks at the floor's height (Interiors.furnish).

	let RoomFeatures = {
		columns:	{ site: 'column',   mode: 'all', min: 2, role: 'column',  blocks: true },
		pilasters:	{ site: 'pilaster', mode: 'all', min: 1, role: null,      blocks: true },	// its shaft stands in the floor's block against the wall
		niches:		{ site: 'niche',    mode: 'all', min: 1, role: null,      blocks: false, onPath: true, doorGap: true },
		// A dais is planned with the room (planned: its shape's focus, built into its floor a block up,
		// plan.dais; js/roomDistricts.js keeps it whole and the districts by it no higher): Interiors
		// only records it.
		dais:		{ site: 'dais',     mode: 'one', min: 1, role: 'dais',    blocks: false, planned: true },
		balcony:	{ site: 'balcony',  mode: 'one', min: 1, role: 'balcony', blocks: false, wall: 2*U, atFloor: true },
		// The room's middle sunk: a chasm (two blocks deep, a fall one can't climb out of; the path
		// crosses it on a causeway) or a pool of water one wades through, a block deep.
		// least: the blocks at least it keeps once off the path and the doors.
		chasm:		{ site: 'pit',      mode: 'one', min: 1, role: 'chasm',   blocks: true, aroundPath: true, least: 12, atFloor: true },
		pool:		{ site: 'pit',      mode: 'one', min: 1, role: 'pool',    blocks: true, aroundPath: true, least: 12, atFloor: true },
		// Bones stacked against an ossuary's walls, as in the catacombs of Paris (Ken, 30 Nov 2026:
		// "use sites to make patterns of skulls"): a band of skulls along every wall, a pattern of
		// skulls (a cross, a heart, a ring) in each free wall's middle, and skulls up each corner
		// (js/carve.js, bonework). art: it dresses the wall's face up to four blocks from the
		// floor, so nothing may lift that floor after it (a ledge) or put a stair before it.
		bonework:	{ site: 'wallMiddle', mode: 'all', min: 0, role: null, blocks: false, onPath: true, art: true },
		boneCorners:	{ site: 'corner',  mode: 'all', min: 0, role: null, blocks: false, onPath: true, art: true },
	};
	// Whether a plan's districts (js/roomDistricts.js) leave each of its defining features room to
	// stand, as Interiors.furnish takes blocks: at least its min options whose sites' blocks are all
	// flat (an aroundPath feature's: least of them), at the floor for one atFloor. The name of the
	// first that has too few, or null. The blu's RoomOffer redraws districts until none (js/bluLayout.js).
	let districtsHold = (plan,ds) => {
		for( let f of plan.program.defining ) {
			let feature = RoomFeatures[f];
			if( !feature.min || feature.planned ) continue;	// a dais: the districts keep it whole
			let ok = ([x,y]) => { let h = ds.flatAt(x,y); return h !== null && ( !feature.atFloor || h == 0 ); };
			let options = optionsOf( feature, plan.sites ).filter( o => o.every( s => feature.aroundPath ? s.blocks.filter( ok ).length >= feature.least : siteBlocks(s).every( ok ) ) );
			if( options.length < feature.min ) return f;
		}
		return null;
	};

	// A feature's options among the given sites: each mirror group whole, and each untagged site
	// alone (for 'all', those too: the niche behind the dais, each wall's middle).
	let optionsOf = (feature,sites) => {
		let groups = {};
		let options = [];
		for( let s of sites ) {
			if( s.type != feature.site ) continue;
			let m = s.tags.find( t => t.startsWith('mirror:') );
			if( m ) {
				if( !groups[m] ) { groups[m] = []; options.push( groups[m] ); }
				groups[m].push(s);
			}
			else {
				options.push( [s] );
			}
		}
		return options;
	};

	// ---- The room's program and plan, before the layout places it ----

	let roleOf = (beat) => beat.role=='entry' ? 'entry' : beat.role=='spurEnd' ? 'spurEnd' : beat.difficulty;

	// What a plan lacks, or null: the room's doors (and one spare), floor wide enough for its walls'
	// height, sites for its defining features, and for a unit-grid layout a size of whole units.
	let lacks = (shape,size,plan,program,doors) => {
		if( plan.problem ) return plan.problem;
		// Two spots 4 blocks or less apart on one wall are one: their halls can't both come.
		let usable = 0;
		let taken = [];
		for( let s of plan.spots ) {
			if( taken.some( t => t.dir==s.dir && Math.abs(t.ix-s.ix) + Math.abs(t.iy-s.iy) <= U+1 ) ) continue;
			taken.push(s);
			++usable;
		}
		if( usable < doors+1 ) return 'doors';
		if( shape.short(size) < program.wall ) return 'height';
		// A unit-grid layout (js/pit.js) turns a room about its corner on the 3-block grid.
		if( program.unitGrid && (plan.outline.w % U || plan.outline.d % U) ) return 'grid';
		for( let f of program.defining ) {
			let feature = RoomFeatures[f];
			if( optionsOf( feature, plan.sites ).filter( o => o.length > 0 ).length < feature.min ) return 'sites';
		}
		return null;
	};

	// A role's spec with a purpose's changes (RoomThemes, purposes).
	let purposeSpec = (spec,purpose,theme,beat) => {
		let p = theme.purposes && theme.purposes[purpose];
		if( !p ) throw new Error( 'RoomThemes.'+theme.name+'.purposes has no '+purpose+' (room '+beat.id+'; js/story.js, StoryPlans purposes, names it)' );
		for( let k in p ) if( !['shapes','ceilings','defining','want','drop','light'].includes(k) ) throw new Error( 'RoomThemes.'+theme.name+'.purposes.'+purpose+' has '+k+', which planRoom doesn\'t know (js/room.js)' );
		let out = Object.assign( {}, spec );
		// A purpose weights the shapes its role allows, and never brings in one the role doesn't:
		// a library at a spur's small end stays a rectangle, not a gallery 5×8 that crowds the
		// layout (a 100-seed run, 30 Nov 2026).
		if( p.shapes ) {
			out.shapes = {};
			for( let s in p.shapes ) if( spec.shapes[s] ) out.shapes[s] = p.shapes[s];
			if( !Object.keys(out.shapes).length ) throw new Error( 'RoomThemes.'+theme.name+'.purposes.'+purpose+' shapes ('+Object.keys(p.shapes).join(', ')+') share none with its room '+beat.id+'\'s role ('+Object.keys(spec.shapes).join(', ')+'; js/room.js)' );
		}
		if( p.ceilings ) out.ceilings = p.ceilings;
		// Lists a purpose doesn't name are its role's: genuinely optional.
		let want = p.want || [], drop = p.drop || [];
		out.defining = [...new Set( spec.defining.concat( p.defining || [] ) )];
		out.optional = want.concat( spec.optional.filter( f => !want.includes(f) ) ).filter( f => !drop.includes(f) && !out.defining.includes(f) );
		out.chance = Object.assign( {}, spec.chance );
		for( let f of want ) out.chance[f] = 100;
		return out;
	};

	// opts.unitGrid: for a layout on the 3-block grid (js/pit.js): whole units across and deep, door
	// spots at units' middles.
	let planRoom = (beat,theme,rand,doors,opts={}) => {
		let role = roleOf(beat);
		let roleSpec = theme.rooms[role];
		if( !roleSpec ) {
			throw new Error( 'RoomThemes.'+theme.name+'.rooms has nothing for '+role+' (room '+beat.id+')' );
		}
		if( !beat.purpose ) throw new Error( 'Room '+beat.id+' has no purpose (js/story.js, assignPurposes)' );
		let spec = purposeSpec( roleSpec, beat.purpose, theme, beat );
		let tried = [];
		for( let shapeName of weightedOrder( spec.shapes, rand ) ) {
			let shape = RoomShapes[shapeName];
			if( !shape ) {
				throw new Error( 'RoomThemes.'+theme.name+'.rooms.'+role+' names shape '+shapeName+', which is not in RoomShapes (js/room.js)' );
			}
			let recipe = null;
			if( spec.recipes ) {
				let allowed = {};
				for( let r in spec.recipes ) {
					// A room about something keeps it simple: straight through.
					if( shape.recipes.includes(r) && (r == 'straight' || !spec.defining.length) ) allowed[r] = spec.recipes[r];
				}
				if( !Object.keys(allowed).length ) {
					tried.push( shapeName+': no recipe of '+Object.keys(spec.recipes).join(', ') );
					continue;
				}
				recipe = weighted( allowed, rand );
			}
			let ceiling = weighted( spec.ceilings, rand );
			if( !Ceilings[ceiling] ) {
				throw new Error( 'RoomThemes.'+theme.name+'.rooms.'+role+' names ceiling '+ceiling+', which is not in Ceilings (js/room.js)' );
			}
			for( let f of spec.defining.concat(spec.optional) ) {
				if( !RoomFeatures[f] ) throw new Error( 'RoomThemes.'+theme.name+'.rooms.'+role+' names feature '+f+', which is not in RoomFeatures (js/room.js)' );
			}
			// A shape may bring what it is (a gallery its columns).
			let defining = [...new Set( spec.defining.concat( shape.defining || [] ) )];
			let program = {
				shape: shapeName, recipe: recipe, ceiling: ceiling, purpose: beat.purpose,
				// The overlook's terrace needs a level of headroom above it.
				wall: recipe == 'overlook' ? Math.max( spec.wall, 2*U ) : spec.wall,
				defining: defining,
				optional: spec.optional.filter( f => !defining.includes(f) && (!spec.chance || spec.chance[f] === undefined || rand.chance100(spec.chance[f])) ),
				mirror: rand.chance100(50),
				seed: rand.intRange( 1, 1<<30 ),	// for a shape's own irregularity (a cavern's edge)
				light: theme.purposes[beat.purpose].light || 0,	// no light named: the mood's own
				// Natural (cave-like; Ken, 30 Nov 2026): its shape or its purpose says so; neither
				// saying means worked, so false is the default.
				natural: !!shape.natural || !!theme.purposes[beat.purpose].natural,
				unitGrid: !!opts.unitGrid,
			};
			// Worked: made by people (Ken, 2 Dec 2026: "only worked rooms, which get a flag saying it
			// is made by people. hallways need this too"); a hall's is hall.worked (js/dress.js,
			// hallWorked). The same fact as natural, read the other way, so the two never disagree.
			program.worked = !program.natural;
			// Low (LowWall; Ken, 2 Dec 2026): the theme's low % of its role, by the room's own seed so
			// the dungeon's draws are as they were. Never an overlook (its terrace needs a level of
			// headroom), a room a defining feature needs taller walls for, or a purpose that names its
			// own ceilings (a shrine's dome is what it's about). Flat, or sometimes a shallow vault
			// (LowVault). Optional features that need taller walls (a balcony) aren't wanted in it.
			let lowPct = theme.low && theme.low[role] || 0;	// a role not named has no low rooms (RoomThemes)
			let needs = (f) => RoomFeatures[f].wall || 0;	// a feature that names no wall needs none
			if( lowPct && recipe != 'overlook' && !theme.purposes[beat.purpose].ceilings
				&& defining.every( f => needs(f) <= LowWall ) && program.seed % 100 < lowPct ) {
				program.low = true;
				let vaultWall = LowWall - LowVault.rise;
				if( ceiling != 'flat' && defining.every( f => needs(f) <= vaultWall ) && Math.floor(program.seed/100) % 100 < LowVault.pct ) {
					program.lowVault = true;
					program.wall = vaultWall;
				}
				else {
					program.wall = LowWall;
					program.ceiling = ceiling = 'flat';
				}
				program.optional = program.optional.filter( f => needs(f) <= program.wall );
			}
			program.features = program.defining.concat(program.optional);
			let size = shape.start( spec.min );
			let grew = [];
			let plan, why;
			for( let n=0 ; n<64 ; ++n ) {	// a block a step
				plan = shape.plan( size, program );
				why = lacks( shape, size, plan, program, doors );
				if( !why ) break;
				grew.push(why);
				size = shape.grow( size, why );
			}
			if( why ) {
				tried.push( shapeName+' still lacks '+why+' at '+shape.text(size) );
				continue;
			}
			// Slack: a little more room than it needs, at random.
			let slackRange = spec.slack || theme.slack;	// a role's own slack, or the theme's
			let slack = rand.intRange( slackRange[0], slackRange[1]+1 );
			// Slack is in blocks of growth: a shape that grows both sides at a step (a round room, a
			// cross) takes half as many steps, or its rooms come out half as big again as a rectangle's
			// and crowd the layout (a 100-seed run, 30 Nov 2026: octagons 9×9 units, five levels tall,
			// doubled the steps backed up).
			if( shape.coarse ) slack = slack >> 1;
			for( let n=0 ; n<slack ; ++n ) {
				let bigger = shape.grow( size, 'slack' );
				let p = shape.plan( bigger, program );
				if( lacks( shape, bigger, p, program, doors ) ) break;
				size = bigger;
				plan = p;
			}
			if( program.mirror ) mirrorPlan(plan);
			let rise = program.lowVault ? LowVault.rise : Ceilings[ceiling].rise( shape.span(size) );
			plan.h = Math.ceil( (program.wall + rise) / U );
			plan.rise = rise;
			plan.size = size;
			plan.program = program;
			plan.grew = grew;
			// A room with its dais on a line it is mirrored across (the spine, x = (w-1)/2) has that
			// line as its axis: its districts are cut and raised alike either side (js/roomDistricts.js).
			let ow = plan.outline.w, mirrored = (x,y) => plan.outline.has(x,y) == plan.outline.has(ow-1-x,y);
			let daisSet = plan.dais ? new Set( plan.dais.map( b => ck(...b) ) ) : null;
			plan.axis = !!plan.dais && plan.dais.every( ([x,y]) => daisSet.has( ck(ow-1-x,y) ) ) && blocksOf( plan.outline ).every( ([x,y]) => mirrored(x,y) );
			plan.text = beat.purpose+': '+shapeName+' '+shape.text(size)+(recipe ? ', '+recipe : '')+', '+(program.low ? 'low ' : '')+ceiling+' ceiling, walls '+program.wall+' blocks'+(rise ? ' + '+rise+' rise' : '')+', '+plan.h+' level'+(plan.h==1?'':'s')
				+ ( grew.length ? ' (grew for '+[...new Set(grew)].join(', ')+')' : '' );
			return plan;
		}
		throw new Error( 'Room '+beat.id+' ('+role+'): no shape can hold it: '+tried.join('; ') );
	};

	// ---- A room's plan in blocks (design.md, Rooms in blocks) ----

	// Its outline: the block columns of its floor, in the room's own frame (x across, y deep, its
	// corner at 0,0), within w by d blocks. has(x,y): whether a block column is inside; area: how many
	// are; rects: rectangles [x0,y0,x1,y1) of blocks that together are exactly the outline, each row's
	// runs, rows alike merged, for the blu's placement and gaps (js/bluLayout.js, Offer).
	class Outline {
		constructor(w,d,has) {
			if( !(w > 0 && d > 0) ) throw new Error( 'Outline: needs a size over 0 (w '+w+', d '+d+')' );
			this.w = w;
			this.d = d;
			this.has = (x,y) => x >= 0 && y >= 0 && x < w && y < d && has(x,y);
			let rects = [], area = 0, last = null;
			for( let y=0 ; y<d ; ++y ) {
				let runs = [];
				for( let x=0 ; x<w ; ++x ) {
					if( !this.has(x,y) || this.has(x-1,y) ) continue;
					let e = x;
					while( this.has(e+1,y) ) ++e;
					runs.push( [x,e+1] );
					area += e+1-x;
				}
				let same = last && last.runs.length == runs.length && runs.every( (r,i) => r[0] == last.runs[i][0] && r[1] == last.runs[i][1] );
				if( same ) for( let r of last.rects ) r[3] = y+1;
				else last = { runs, rects: runs.map( ([x0,x1]) => [ x0, y, x1, y+1 ] ) }, rects.push( ...last.rects );
			}
			if( !area ) throw new Error( 'Outline: no block inside its '+w+' by '+d );
			this.rects = rects;
			this.area = area;
		}
	}

	// A furnished room's floor where its plan has districts (js/roomDistricts.js), as floorOf gives
	// a plan's: feet, stair, base (a district's edge), flat (its height, or null on a step, beside one
	// or on a pit's ring) and up (-1: a district's stair joins its steps by any side).
	let districtFloor = (ds) => ({
		feet: (x,y) => ds.topAt(x,y),
		stair: (x,y) => !!ds.stairAt(x,y),
		base: (x,y) => ds.districtAt(x,y).edge,
		flat: (x,y) => ds.flatAt(x,y),
		up: (x,y) => -1,
	});

	// ---- Interiors: after the layout, the path through each room, then its features ----
	// In blocks (design.md, Rooms in blocks): a room's floor is its outline's block columns, each at
	// its feet (room.inside.floor); its sites are the block columns they take (blocks) and the wall
	// faces they dress (faces, [x,y,dir]: a block column and the way its wall lies), at a height over
	// the floor (z). Keys: a block column ck(x,y); one at a height rk(x,y,z); a wall face fk(x,y,dir,z).

	let rk = (x,y,z) => x+','+y+'@'+z;
	let fk = (x,y,dir,z) => x+','+y+'|'+dir+'@'+z;
	// What one may step between, block to block, heading dir: a rise of a block at most, and onto or
	// off a room's own stair only along it, at its ends (Ken, 30 Nov 2026: "a hallway never intersects
	// stairs from the left or right, it only connects to the landing").
	// inside: a furnished room's.
	let canStep = (inside,ax,ay,bx,by,dir) => {
		let floor = inside.floor;
		if( Math.abs( floor.feet(bx,by) - floor.feet(ax,ay) ) > 1 ) return false;
		let ua = floor.up(ax,ay), ub = floor.up(bx,by);
		if( ua >= 0 && dir % 2 != ua % 2 ) return false;
		if( ub >= 0 && dir % 2 != ub % 2 ) return false;
		return true;
	};
	// Every block column of an outline, row by row.
	let blocksOf = (outline) => {
		let out = [];
		for( let [x0,y0,x1,y1] of outline.rects ) for( let y=y0 ; y<y1 ; ++y ) for( let x=x0 ; x<x1 ; ++x ) out.push( [x,y] );
		return out;
	};
	// A site's block columns, or for a wall site with none of its own, those its faces stand before.
	let siteBlocks = (s) => s.blocks.length ? s.blocks : s.faces.map( ([x,y]) => [x,y] );

	class Interiors {
		constructor(layout) {
			if( !layout || !layout.checked ) {
				throw new Error( 'Interiors: needs a built, checked layout (js/bluLayout.js, layDungeon)' );
			}
			this.layout = layout;
			this.log = [];
		}

		build() {
			let t0 = Date.now();
			for( let id in this.layout.rooms ) this.furnish( this.layout.rooms[id] );
			this.ms = Date.now() - t0;
			this.check();
			return this;
		}

		// A room's doors in its own frame, the way in first: bx, by the doorway's block (past the
		// floor, in the wall's row), ix, iy the floor's block just inside it, dir its facing out.
		doorsOf(room) {
			let layout = this.layout;
			let doors = room.doors.map( d => {
				let hall = layout.halls[d.hall], dir = (d.dir - room.rot + 4) % 4, C = Compass[dir];
				if( !Number.isInteger( d.bx ) ) throw new Error( 'Interiors '+room.id+': its door to '+d.hall+' has no block (bx, by: js/bluLayout.js, addHall)' );
				return { bx: d.bx, by: d.by, ix: d.bx - C.x, iy: d.by - C.y, dir: dir, hall: d.hall, inward: hall.to == room.id };
			} );
			doors.sort( (p,q) => (q.inward?1:0) - (p.inward?1:0) );
			for( let d of doors ) if( !room.plan.outline.has( d.ix, d.iy ) ) throw new Error( 'Interiors '+room.id+': its door to '+d.hall+' at ('+d.bx+','+d.by+') has no floor inside it' );
			return doors;
		}

		// Cheapest walk from block a to block b over the floor, round the blocked; sites cost extra, so
		// the path keeps to the aisle and leaves them free. The blocks walked, a first, or null.
		walk(room,from,to,blocked,siteCost) {
			let o = room.plan.outline, inside = room.inside, W = o.w, D = o.d;
			let dist = new Float64Array( W*D ).fill( Infinity ), prev = new Int32Array( W*D ).fill( -1 );
			let heap = [], push = (i,c) => { heap.push([c,i]); let k = heap.length-1; while( k ) { let p = (k-1)>>1; if( heap[p][0] <= heap[k][0] ) break; [heap[p],heap[k]] = [heap[k],heap[p]]; k = p; } };
			let pop = () => { let top = heap[0], last = heap.pop(); if( heap.length ) { heap[0] = last; let k = 0; for(;;) { let l = 2*k+1, r = l+1, m = k; if( l < heap.length && heap[l][0] < heap[m][0] ) m = l; if( r < heap.length && heap[r][0] < heap[m][0] ) m = r; if( m == k ) break; [heap[m],heap[k]] = [heap[k],heap[m]]; k = m; } } return top; };
			let a = from[0]*D + from[1], b = to[0]*D + to[1];
			dist[a] = 0; push( a, 0 );
			while( heap.length ) {
				let [c,i] = pop();
				if( c > dist[i] ) continue;
				if( i == b ) {
					let path = [];
					for( let k=i ; k>=0 ; k=prev[k] ) path.push( [ Math.floor(k/D), k%D ] );
					return path.reverse();
				}
				let x = Math.floor(i/D), y = i%D;
				for( let d=0 ; d<4 ; ++d ) {
					let nx = x+Compass[d].x, ny = y+Compass[d].y;
					if( !o.has(nx,ny) || blocked[ck(nx,ny)] || !canStep( inside, x, y, nx, ny, d ) ) continue;
					let n = nx*D+ny, cost = c + 1 + (siteCost[ck(nx,ny)] || 0);
					if( cost < dist[n] ) { dist[n] = cost; prev[n] = i; push( n, cost ); }
				}
			}
			return null;
		}

		// The floor the walk from the way in reaches, round the blocked: a set of block keys.
		reach(room,inside) {
			let o = room.plan.outline, d0 = inside.doors[0];
			let seen = new Set( [ ck(d0.ix,d0.iy) ] ), queue = [ [d0.ix,d0.iy] ];
			while( queue.length ) {
				let [x,y] = queue.pop();
				for( let d=0 ; d<4 ; ++d ) {
					let nx = x+Compass[d].x, ny = y+Compass[d].y, nk = ck(nx,ny);
					if( seen.has(nk) || !o.has(nx,ny) || inside.blocked[nk] || !canStep( inside, x, y, nx, ny, d ) ) continue;
					seen.add(nk);
					queue.push( [nx,ny] );
				}
			}
			return seen;
		}
		// The first door the walk from the way in doesn't reach, or null; and the open floor it never
		// reaches (block keys): floor a feature cut off, one could drop into and not climb out of.
		walks(room,inside) {
			let seen = this.reach( room, inside );
			return inside.doors.find( d => !seen.has( ck(d.ix,d.iy) ) ) || null;
		}
		stranded(room,inside) {
			let seen = this.reach( room, inside );
			return blocksOf( room.plan.outline ).map( ([x,y]) => ck(x,y) ).filter( k => !seen.has(k) && !inside.blocked[k] );
		}

		furnish(room) {
			let plan = room.plan;
			let program = plan.program;
			let o = plan.outline;
			let rand = new Random.PseudoGenerator();
			rand.seed( room.beat.seed );
			let inside = room.inside = {
				doors: this.doorsOf(room),
				floor: plan.districts ? districtFloor( plan.districts ) : plan.floor,	// its floor in blocks
				line: [],		// the walked path, block by block, from the way in to each other door
				path: {},		// block key → true: the protected path, the line and a block either side of it
				roles: {},		// rk → role: what a feature made of a block column at a height
				walls: {},		// fk → feature: the wall faces wall sites took
				blocked: {},	// block key → true: where the walk can't go
				taken: [],		// { feature, sites }
				dropped: [],	// { feature, why }
			};
			let floor = inside.floor;
			// A dais is the room's plan's (planned: its floor is a block up there already): recorded,
			// its blocks' role the dais.
			if( program.features.includes('dais') ) {
				if( !plan.dais ) throw new Error( 'Room '+room.id+': it wants a dais, but its plan built none into its floor (plan.dais: js/room.js, finishPlan) ('+plan.text+')' );
				let on = new Set( plan.dais.map( b => ck(...b) ) );
				let s = plan.sites.find( st => st.type == 'dais' && st.blocks.length == on.size && st.blocks.every( b => on.has( ck(...b) ) ) );
				if( !s ) throw new Error( 'Room '+room.id+': no dais site is its plan\'s dais ('+plan.text+')' );
				for( let [x,y] of s.blocks ) inside.roles[rk(x,y,0)] = 'dais';
				inside.taken.push( { feature: 'dais', sites: [s] } );
			}
			// The doors' wall faces: the doorway's row of three (its lips), from the floor inside.
			let doorFaces = {};
			for( let d of inside.doors ) {
				let P = Compass[(d.dir+1)%4];
				for( let k=-1 ; k<=1 ; ++k ) doorFaces[ ck(d.ix+k*P.x, d.iy+k*P.y)+'|'+d.dir ] = d;
			}
			// The path: from the way in to every other door, keeping off sites where it can. Sites a
			// defining feature could take cost the path the most.
			let siteCost = {};
			// Whether a site at z stands on the floor there: its plan's floor (a terrace's a level up;
			// the districts, under all of a flat plan's sites, raise and sink it all alike).
			let onFloor = (x,y,z) => plan.floor.base(x,y) == z;
			let defining = program.defining.map( f => RoomFeatures[f].site );
			let inTheWay = (type) => !Object.values(RoomFeatures).some( f => f.site == type && f.onPath );
			for( let s of plan.sites ) if( inTheWay(s.type) ) for( let [x,y] of siteBlocks(s) ) {
				// The path keeps a block off them too, since it is protected a block either side.
				if( o.has(x,y) && onFloor(x,y,s.z) ) for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) siteCost[ck(x+dx,y+dy)] = Math.max( siteCost[ck(x+dx,y+dy)] || 0, defining.includes(s.type) ? 12 : 4 );
			}
			// Lays the path, kept off the blocks in keep; the door it can't reach, or null.
			let d0 = inside.doors[0];
			let lay = (keep) => {
				let all = [];
				for( let i=0 ; i<inside.doors.length ; ++i ) {
					let d = inside.doors[i];
					let line = i == 0 ? [ [d0.ix,d0.iy] ] : this.walk( room, [d0.ix,d0.iy], [d.ix,d.iy], keep, siteCost );
					if( !line ) return d;
					all.push( ...line );
				}
				inside.line = all;
				inside.path = {};
				for( let [x,y] of all ) for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) if( o.has(x+dx,y+dy) ) inside.path[ck(x+dx,y+dy)] = true;
				return null;
			};
			let cut = lay( {} );
			if( cut ) throw new Error( 'Room '+room.id+': no walk from its door to '+d0.hall+' to its door to '+cut.hall+' ('+plan.text+')' );
			// A room's own stair's landings (Ken, 30 Nov 2026): the block before its foot and past its
			// head; nothing that blocks the floor stands there.
			let landings = {};
			for( let [x,y] of blocksOf(o) ) {
				let u = floor.up(x,y);
				if( u < 0 ) continue;
				let C = Compass[u];
				for( let s of [1,-1] ) { let nx = x+s*C.x, ny = y+s*C.y; if( o.has(nx,ny) && floor.up(nx,ny) < 0 ) landings[ck(nx,ny)] = true; }
			}
			let wallsOf = (s) => s.faces;
			// A site is free while each of its blocks is flat (at the room's floor, for one atFloor;
			// a site across two districts stands on each), not another
			// feature's at its height (but over:<role>), off the path where it stands on the floor, off
			// a landing for what blocks; its faces not a door's nor taken.
			let free = (s,feature) => {
				for( let [x,y] of siteBlocks(s) ) {
					if( !o.has(x,y) ) return false;
					let f = floor.flat(x,y);
					if( f === null || (feature.atFloor && f) ) return false;
				}
				for( let [x,y] of s.blocks ) {
					let k = ck(x,y), role = inside.roles[rk(x,y,s.z)];
					if( role && !s.tags.includes('over:'+role) ) return false;
					if( onFloor(x,y,s.z) && inside.path[k] && !feature.onPath ) return false;
					if( feature.blocks && landings[k] ) return false;
				}
				for( let [x,y,w] of wallsOf(s) ) {
					if( (onFloor(x,y,s.z) && doorFaces[ck(x,y)+'|'+w]) || inside.walls[fk(x,y,w,s.z)] ) return false;
					if( onFloor(x,y,s.z) && inside.path[ck(x,y)] && !feature.onPath ) return false;
					// Standing on a dais, a niche is as high as a balcony's floor above it: not both.
					if( inside.roles[rk(x,y,s.z)] && inside.walls[fk(x,y,w,s.z+U)] ) return false;
					if( feature.doorGap ) {
						// Never within 4 blocks of a door either side of it on its wall: a niche there
						// breaks into the hall crossing the rock band.
						let P = Compass[(w+1)%4];
						for( let d of inside.doors ) if( d.dir == w && (x-d.ix)*Compass[w].x + (y-d.iy)*Compass[w].y == 0 && Math.abs( (x-d.ix)*P.x + (y-d.iy)*P.y ) <= 4 ) return false;
					}
				}
				return true;
			};
			let apply = (name,feature,option) => {
				for( let s of option ) {
					for( let [x,y] of s.blocks ) {
						if( feature.role ) inside.roles[rk(x,y,s.z)] = feature.role;
						if( feature.blocks ) inside.blocked[ck(x,y)] = true;
					}
					for( let [x,y,w] of wallsOf(s) ) inside.walls[fk(x,y,w,s.z)] = name;
				}
			};
			let unapply = (option) => {
				for( let s of option ) {
					for( let [x,y] of s.blocks ) {
						delete inside.roles[rk(x,y,s.z)];
						delete inside.blocked[ck(x,y)];
					}
					for( let [x,y,w] of wallsOf(s) ) delete inside.walls[fk(x,y,w,s.z)];
				}
			};
			let near = (x,y,blocks,r) => blocks.some( ([a,b]) => Math.abs(a-x) <= r && Math.abs(b-y) <= r );
			let place = (name,defining) => {
				let feature = RoomFeatures[name];
				if( feature.planned ) return;	// the plan's (a dais), recorded above
				let fail = (why) => {
					if( defining ) {
						throw new Error( 'Room '+room.id+': its defining '+name+' found no place: '+why+' ('+plan.text+')' );
					}
					inside.dropped.push( { feature: name, why: why } );
				};
				if( feature.wall && program.wall < feature.wall ) return fail( 'it needs walls '+feature.wall+' blocks high; the room\'s are '+program.wall );
				let options = optionsOf( feature, plan.sites );
				if( feature.aroundPath ) {
					// What's left of each site: off the path, off a door's floor and the blocks round it,
					// not beside a dais (one steps up onto it from the floor before it), free, flat.
					let doorBlocks = inside.doors.map( d => [d.ix,d.iy] );
					let dais = (x,y) => { for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) if( inside.roles[rk(x+dx,y+dy,0)] == 'dais' ) return true; return false; };
					options = options.map( o2 => o2.map( s => Object.assign( {}, s, { blocks: s.blocks.filter( ([x,y]) => !inside.path[ck(x,y)] && !near(x,y,doorBlocks,2) && !dais(x,y) && !inside.roles[rk(x,y,s.z)] && floor.flat(x,y) === 0 ) } ) ) )
						.filter( o2 => o2.every( s => s.blocks.length >= feature.least ) );
				}
				options = options.filter( o2 => o2.every( s => free(s,feature) ) );
				if( feature.prefer ) options.sort( (p,q) => (q[0].tags.includes(feature.prefer)?1:0) - (p[0].tags.includes(feature.prefer)?1:0) );
				let chosen = feature.mode == 'one'
					? ( options.length ? [ feature.prefer && options[0][0].tags.includes(feature.prefer) ? options[0] : options[ rand.intRange(0,options.length) ] ] : [] )
					: options;
				let kept = [];
				for( let option of chosen ) {
					// Two options of 'all' may share a block or a face (a corner's): the second waits.
					if( kept.length && !option.every( s => free(s,feature) ) ) continue;
					for( ;; ) {
						apply( name, feature, option );
						let cut = this.walks( room, inside );
						let lost = cut ? [] : this.stranded( room, inside );
						if( !cut && !lost.length ) { kept.push(option); break; }
						unapply(option);	// it would cut the path to a door, or strand floor: not this one
						// A sunk feature that strands floor gives up its blocks beside it, and tries again.
						if( cut || !feature.aroundPath ) break;
						let lostAt = lost.map( k => k.split(',').map(Number) );
						option = option.map( s => Object.assign( {}, s, { blocks: s.blocks.filter( ([x,y]) => !near(x,y,lostAt,1) ) } ) );
						if( option.some( s => s.blocks.length < feature.least ) ) break;
					}
				}
				if( kept.length < feature.min ) {
					for( let option of kept ) unapply(option);
					return fail( options.length ? 'only '+kept.length+' of '+feature.min+' it needs left the path whole' : 'no free '+feature.site+' site' );
				}
				inside.taken.push( { feature: name, sites: [].concat(...kept) } );
			};
			for( let f of program.defining ) place( f, true );
			for( let f of program.optional ) place( f, false );
			this.light( room );
			let held = inside.taken.map( t => t.feature+(t.sites.length>1 ? ' ×'+t.sites.length : '') );
			let strengths = {};
			for( let l of inside.lights ) strengths[LightName[l.strength]] = (strengths[LightName[l.strength]] || 0) + 1;
			this.log.push( room.id+': '+plan.text+'; '+(held.length ? held.join(', ') : 'bare')
				+ '; lights '+Object.entries(strengths).map( ([k,n]) => n+' '+k ).join(', ')
				+ ( inside.unlit.length ? ' ('+inside.unlit.length+' with no place)' : '' )
				+ ( inside.dropped.length ? '; dropped '+inside.dropped.map( d => d.feature+' ('+d.why+')' ).join(', ') : '' ) );
		}

		// The room decides where its lights go (archy.md, Lighting): less at the way in, more at the
		// focus, more at the door one should leave by, some at every other door. Each is a block
		// column in the room's own frame, { bx, by, strength, why }; js/carve.js makes the blocks.
		// A light with no place for it (no wall of the room beside a door) is listed in unlit.
		light(room) {
			let plan = room.plan, inside = room.inside, o = plan.outline, floor = inside.floor;
			let lighting = this.layout.theme.lighting;
			if( !lighting ) throw new Error( 'RoomThemes.'+this.layout.theme.name+' has no lighting (js/room.js)' );
			let base = LightMoods[lighting.mood];
			if( !base ) throw new Error( 'RoomThemes.'+this.layout.theme.name+'.lighting.mood is '+lighting.mood+', not one of '+Object.keys(LightMoods).join(', ') );
			if( room.beat.role == 'spurEnd' ) base = Math.max( Light.faint, base-1 );	// spurs are dimmer
			base = Math.max( Light.faint, Math.min( Light.lit, base + plan.program.light ) );	// a guardroom's torches
			// No light stands in a chasm, a pool, on a stair or on what blocks the floor (a column).
			let sunk = (x,y) => ['chasm','pool'].includes( inside.roles[rk(x,y,0)] ) || floor.flat(x,y) === null || inside.blocked[ck(x,y)] && inside.roles[rk(x,y,0)] != 'dais';
			let story = this.layout.story;
			if( typeof story.plan.dilapidated != 'boolean' ) throw new Error( 'StoryPlans.'+story.plan.name+'.dilapidated must be true or false (js/story.js)' );
			inside.lights = [];
			inside.unlit = [];
			let at = {};
			let add = (bx,by,strength,why) => {
				let k = ck(bx,by);
				if( at[k] ) { if( at[k].strength < strength ) Object.assign( at[k], { strength: strength, why: why } ); return; }
				at[k] = { bx: bx, by: by, strength: strength, why: why };
				inside.lights.push( at[k] );
			};
			let layout = this.layout;
			let entry = inside.doors.find( d => d.inward );
			// The way out: on to the next room of the main path, or, from the climax, the spur to the way home.
			let isExit = (d) => {
				let hall = layout.halls[d.hall];
				return hall.from == room.id && (hall.beat.role == 'main' || hall.beat === layout.story.home.hall);
			};
			let doorFace = (x,y,dir) => inside.doors.some( d => d.dir == dir && Math.abs( (x-d.ix)*Compass[(dir+1)%4].x + (y-d.iy)*Compass[(dir+1)%4].y ) <= 1 && (x-d.ix)*Compass[dir].x + (y-d.iy)*Compass[dir].y == 0 );
			let wallOn = (x,y,d) => o.has(x,y) && !o.has( x+Compass[d].x, y+Compass[d].y ) && !doorFace(x,y,d);
			// Beside each door but the way in, on its wall, two blocks either side of its middle, past its lips.
			for( let d of inside.doors ) {
				if( d === entry ) continue;
				let strength = isExit(d) ? Math.min( Light.lit, base+1 ) : base;
				let P = Compass[(d.dir+1)%4];
				for( let sign of [1,-1] ) {
					let x = d.ix + 2*sign*P.x, y = d.iy + 2*sign*P.y;
					let why = 'beside the door to '+d.hall;
					if( !wallOn(x,y,d.dir) || floor.feet(x,y) != floor.feet(d.ix,d.iy) || sunk(x,y) ) {
						inside.unlit.push( why+', '+(sign>0?'right':'left')+': no wall of the room beside it at its floor' );
						continue;
					}
					add( x, y, strength, why );
				}
			}
			// The focus: braziers at the front corners of the dais, or a stronger light in the far
			// corners of a room without one.
			let dais = inside.taken.find( t => t.feature == 'dais' );
			if( dais ) {
				let blocks = [].concat( ...dais.sites.map( s => s.blocks ) );
				let y0 = Math.min( ...blocks.map( b => b[1] ) ), front = blocks.filter( b => b[1] == y0 );
				add( Math.min( ...front.map( b => b[0] ) ), y0, Light.blaze, 'the focus: the dais' );
				add( Math.max( ...front.map( b => b[0] ) ), y0, Light.blaze, 'the focus: the dais' );
			}
			// Corners: where two walls meet and no door opens; none by the way in.
			for( let [x,y] of blocksOf(o) ) {
				if( sunk(x,y) ) continue;
				if( entry && Math.abs(x-entry.ix) <= 4 && Math.abs(y-entry.iy) <= 4 ) continue;	// less at the way in
				for( let d=0 ; d<4 ; ++d ) {
					let e = (d+1) % 4;
					if( !wallOn(x,y,d) || !wallOn(x,y,e) ) continue;
					let focus = !dais && y == o.d-1;
					add( x, y, focus ? Math.min( Light.lit, base+1 ) : base, focus ? 'the focus: the far corners' : 'a corner' );
				}
			}
			// Dilapidated: some have gone out; those with a purpose less often.
			if( story.plan.dilapidated ) {
				let rand = story.rng( 'lights out', room.id );
				for( let l of inside.lights ) {
					let purpose = l.why.startsWith('the focus') || (l.why.startsWith('beside') && l.strength > base);
					l.out = rand.chance100( purpose ? lighting.out.purpose : lighting.out.plain );
				}
			}
		}

		// Checks each room from its blocks and what features hold, trusting nothing furnish meant.
		check() {
			let problems = [];
			for( let id in this.layout.rooms ) {
				let room = this.layout.rooms[id];
				let plan = room.plan, o = plan.outline;
				let inside = room.inside;
				let cut = this.walks( room, inside );
				if( cut ) problems.push( id+': no walk from its way in to its door to '+cut.hall );
				for( let k of this.stranded(room,inside) ) problems.push( id+': ('+k+') is open floor the walk from its way in never reaches' );
				let owner = {};
				let blocking = {};
				for( let t of inside.taken ) if( RoomFeatures[t.feature].blocks ) for( let s of t.sites ) for( let [x,y] of s.blocks ) blocking[ck(x,y)] = true;
				for( let k in inside.blocked ) {
					if( !blocking[k] ) problems.push( id+': ('+k+') is blocked, but no feature there blocks' );
					if( inside.path[k] ) problems.push( id+': the path runs through blocked ('+k+')' );
				}
				for( let k in blocking ) if( !inside.blocked[k] ) problems.push( id+': ('+k+') holds a blocking feature the walk ignores' );
				for( let t of inside.taken ) {
					let feature = RoomFeatures[t.feature];
					for( let s of t.sites ) {
						if( s.type != feature.site ) problems.push( id+': '+t.feature+' holds a '+s.type+' site' );
						let keys = feature.role ? s.blocks.map( ([x,y]) => rk(x,y,s.z) ) : [];
						for( let [x,y,w] of s.faces ) keys.push( fk(x,y,w,s.z) );
						for( let k of keys ) {
							if( owner[k] ) problems.push( id+': '+t.feature+' and '+owner[k]+' share '+(k.includes('|') ? 'wall' : 'block')+' ('+k+')' );
							owner[k] = t.feature;
						}
						for( let [x,y] of s.blocks ) {
							if( !o.has(x,y) ) problems.push( id+': '+t.feature+' at ('+ck(x,y)+') is outside the room' );
							else if( s.z == plan.floor.base(x,y) && inside.path[ck(x,y)] && feature.blocks ) problems.push( id+': '+t.feature+' blocks the path at ('+ck(x,y)+')' );
						}
						// Mirrored sites come in whole groups.
						let m = s.tags.find( g => g.startsWith('mirror:') );
						if( m ) {
							let group = plan.sites.filter( q => q.tags.includes(m) );
							if( !group.every( q => t.sites.some( ts => ts.id == q.id ) ) ) problems.push( id+': '+t.feature+' holds only part of '+m );
						}
					}
				}
				for( let f of plan.program.defining ) {
					if( !inside.taken.some( t => t.feature == f ) ) problems.push( id+': lacks its defining '+f );
				}
				// Lights: inside the room, a brazier only on the dais (it stands in the way).
				if( !inside.lights ) problems.push( id+': has no lights decided' );
				for( let l of inside.lights || [] ) {
					if( !o.has(l.bx,l.by) ) problems.push( id+': a light ('+l.why+') at block ('+l.bx+','+l.by+') is outside the room' );
					if( !LightName[l.strength] ) problems.push( id+': a light ('+l.why+') has strength '+l.strength );
					if( l.strength == Light.blaze && inside.roles[rk(l.bx,l.by,0)] != 'dais' ) problems.push( id+': a brazier off the dais at ('+ck(l.bx,l.by)+')' );
				}
			}
			if( problems.length ) {
				throw new Error( 'Interiors seed '+this.layout.story.seed+' are broken:\n  '+problems.join('\n  ') );
			}
			this.checked = { rooms: Object.keys(this.layout.rooms).length };
			return this;
		}

		text() {
			let lines = [ 'rooms: '+this.checked.rooms+' furnished in '+this.ms+' ms' ];
			for( let line of this.log ) lines.push( '  '+line );
			lines.push( '  checked: every door reached from the way in; features only on their sites, mirrored ones whole, none blocking the path' );
			return lines.join('\n');
		}

		// A room drawn in text, north up, a block a character, in its own frame: # wall, . floor,
		// 1-9 raised floor, / stair, + path, O column, D dais, = balcony above, I a wall feature, d door,
		// v chasm, ~ pool.
		ascii(room) {
			let plan = room.plan, inside = room.inside, o = plan.outline, floor = inside.floor;
			let rows = [];
			for( let y=o.d ; y>=-1 ; --y ) {
				let row = '';
				for( let x=-1 ; x<=o.w ; ++x ) {
					if( !o.has(x,y) ) {
						let ch = ' ';
						for( let d=0 ; d<4 ; ++d ) {
							let nx = x-Compass[d].x, ny = y-Compass[d].y;
							if( !o.has(nx,ny) ) continue;
							ch = '#';
							if( inside.doors.some( q => q.bx == x && q.by == y ) ) { ch = 'd'; break; }
							if( Object.keys(inside.walls).some( k => k.startsWith( ck(nx,ny)+'|'+d+'@' ) ) ) { ch = 'I'; break; }
						}
						if( ch == ' ' && [0,1,2,3].some( d => o.has( x+Compass[d].x+Compass[(d+1)%4].x, y+Compass[d].y+Compass[(d+1)%4].y ) ) ) ch = '#';
						row += ch;
						continue;
					}
					let role = inside.roles[rk(x,y,floor.feet(x,y))] || inside.roles[rk(x,y,0)];
					let above = inside.roles[rk(x,y,U)];
					let f = floor.feet(x,y);
					row += role=='column' ? 'O' : role=='dais' ? 'D' : role=='chasm' ? 'v' : role=='pool' ? '~' : inside.blocked[ck(x,y)] ? 'I' : floor.stair(x,y) ? '/' : inside.path[ck(x,y)] ? '+' : above=='balcony' ? '=' : f > 0 ? String(Math.min(9,f)) : f < 0 ? 'abc'[Math.min(2,-f-1)] : '.';
				}
				rows.push(row);
			}
			return rows;
		}
	}

	return {
		Compass: Compass,
		Ceilings: Ceilings,
		RoomThemes: RoomThemes,
		Light: Light,
		LightName: LightName,
		LightMoods: LightMoods,
		RoomShapes: RoomShapes,
		RoomFeatures: RoomFeatures,
		planRoom: planRoom,
		Outline: Outline,
		districtsHold: districtsHold,
		DoorWeights: DoorWeights,
		Interiors: Interiors,
	}
});
