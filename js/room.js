Module.add('room',function() {

	// Rooms: the third layer of the dungeon generator (design.md, 3. Rooms). A room is built from
	// plugins: a shape makes its cells and offers sites; features take sites; a ceiling tops it.
	//
	// Two stages, in two places:
	//   planRoom( beat, theme, rand, doors )	before the layout places a room: picks its shape,
	//		recipe, ceiling and features from the theme, then grows the shape until it can hold
	//		them, its doors and its height. Returns the room's plan, in the room's own frame.
	//   new Interiors( layout ).build()		after the layout: in each placed room, routes the path
	//		between its doors, then lets features take sites, checking the walk after each.
	//
	// A room's own frame: x across, y deep. Its entry door is on the south wall (y = 0, facing -y);
	// its spine runs north from there toward its focus. The layout turns the frame to fit the world.
	// One cell is one unit (3 blocks) square; a cell's floor is in levels above the room's floor.
	//
	// Sites are spots a shape offers, each with a type and tags. A tag 'mirror:<name>' joins the
	// sites either side of the spine that must be taken together or not at all; 'end', 'focus' and
	// the like describe a site; features choose by them. Sites that share a cell exclude each other,
	// but for a site tagged 'over:<role>', which may stand on a cell a feature made that (a niche in
	// the wall behind a dais, or above a ledge).
	//
	// Wall sites (a site with a wall) take a cell's wall, not its floor: pilasters, and burial
	// niches, a shelf for the dead one block deep in the wall, a block above the floor (design.md,
	// Sites). A niche eats a block of the rock band round the room (the layout's band: a unit,
	// three blocks), leaving two between it and the next space, and the seal needs one; but beside a
	// door the hall crosses that band, so no niche stands in the cell next to a door on its wall. A
	// walk-in alcove (a statue, a chest) is another kind of site, a unit deep: not yet.
	//
	// Besides a shape's own sites, every plan has each wall's middle and each corner as sites,
	// found from its cells (wallSites): what dresses a wall's face takes them (an ossuary's skulls).
	// A corner site holds two walls, its wall and its corner.

	let U = 3;	// blocks per unit, as in the layout (js/bluLayout.js)

	// Directions by index: 0 north (+y), 1 east (+x), 2 south, 3 west. Left is d+3, right d+1.
	let Compass = [
		{ x: 0, y: 1, name: 'north' },
		{ x: 1, y: 0, name: 'east' },
		{ x: 0, y:-1, name: 'south' },
		{ x:-1, y: 0, name: 'west' },
	];

	let ck = (x,y) => x+','+y;
	let lk = (x,y,level) => x+','+y+','+level;
	let wk = (x,y,dir) => x+','+y+'|'+dir;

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
	// [w, d] in units, and weights for shapes, recipes and ceilings; defining features (what the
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
				entry:		{ wall: 4, min: [2,2], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { flat: 1 }, defining: [], optional: [] },
				// Burial niches line the walls of most crypt rooms (archy.md: "symmetric coffin alcoves
				// left, right, and on the dais straight ahead"); last, so they take the walls the
				// raised features leave.
				spurEnd:	{ wall: 4, min: [2,2], shapes: { rectangle: 3, octagon: 1 }, recipes: null, ceilings: { flat: 1, barrel: 1 }, defining: [], optional: ['pilasters','niches'], chance: { niches: 60 } },
				E:			{ wall: 6, min: [3,3], shapes: { rectangle: 4, L: 2, octagon: 1, cross: 1, T: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { flat: 1, barrel: 1 }, defining: [], optional: ['pilasters','niches'], chance: { niches: 60 } },
				M:			{ wall: 6, min: [3,4], shapes: { rectangle: 4, L: 2, octagon: 1, cross: 1, T: 1, gallery: 1 }, recipes: { straight: 2, overlook: 1 }, ceilings: { flat: 1, barrel: 2 }, defining: [], optional: ['balcony','pilasters','niches'], chance: { niches: 60 } },
				R:			{ wall: 6, min: [3,3], shapes: { rectangle: 2, octagon: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1, dome: 1 }, defining: [], optional: ['dais','pilasters','niches'], chance: { niches: 60 } },
				// Columns are rare: they crowd the fighting, so only the biggest rooms get them, and
				// not always (Ken, 29 Nov 2026). A great hall may have a chasm. Ledges, mezzanines and the
				// paperclip are gone (Ken, 1 Dec 2026: "kill ledges, mezzanine, paperclip as currently
				// conceived"), to come back conceived anew.
				H:			{ wall: 8, min: [5,6], shapes: { rectangle: 3, gallery: 1, T: 1, cross: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: ['dais'], optional: ['columns','balcony','chasm','pilasters','niches'], chance: { columns: 35, chasm: 15, niches: 70 } },
			},
			purposes: {
				vestibule:	{},
				// Bones stacked on its walls first, then niches where the walls are free.
				ossuary:	{ want: ['bonework','boneCorners','niches'] },
				guardroom:	{ drop: ['niches'], light: 1 },
				library:	{ drop: ['niches','balcony'], shapes: { rectangle: 3, L: 1, gallery: 1 } },
				barracks:	{ drop: ['niches'], shapes: { rectangle: 2, L: 1 } },
				shrine:		{ defining: ['dais'], shapes: { octagon: 3, cross: 2, rectangle: 1 }, ceilings: { dome: 3, barrel: 1 } },
				treasury:	{ want: ['dais'] },
				tomb:		{},
				// The way home's room in every theme (Ken, 3 Dec 2026, l3: "nope it is a foyer."; js/story.js,
				// HomePurposes): a modest, tidy entrance hall, a step brighter, plain walls.
				foyer:		{ drop: ['niches'], light: 1, shapes: { rectangle: 1 } },
			},
			slack: [0,2],	// growth steps added at random once a room fits all it must hold, unless its role says
			low: { spurEnd: 40, E: 35, M: 25, R: 20 },
		},
		// Brick tunnels, a channel of foul water down every hall; pools in the chambers.
		sewer: {
			name: 'sewer',
			lighting: { mood: 'dim', hallEvery: { main: 4, spur: 5 }, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [2,2], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { barrel: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 4, min: [2,2], shapes: { rectangle: 1 }, recipes: null, ceilings: { barrel: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 40 } },
				E:			{ wall: 6, min: [3,3], shapes: { rectangle: 2, cross: 2, T: 2 }, recipes: { straight: 3, overlook: 1 }, ceilings: { barrel: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 40 } },
				M:			{ wall: 6, min: [3,4], shapes: { rectangle: 2, cross: 1, T: 1, gallery: 1 }, recipes: { straight: 2, overlook: 1 }, ceilings: { barrel: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 40 } },
				R:			{ wall: 6, min: [3,3], shapes: { rectangle: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: [], optional: ['dais','pilasters'] },
				H:			{ wall: 8, min: [5,6], shapes: { rectangle: 2, gallery: 1, cross: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: ['dais'], optional: ['columns','pool','pilasters'], chance: { columns: 40 } },
			},
			purposes: {
				outfall:			{},
				junction:			{ shapes: { cross: 3, T: 2, octagon: 1 }, ceilings: { barrel: 1, dome: 1 } },
				sluice:				{ want: ['pool'] },
				'rat nest':			{ drop: ['pool'] },
				'smugglers\' den':	{ drop: ['pool'], light: 1 },
				storeroom:			{ drop: ['pool'] },
				lair:				{ want: ['pool'] },
				foyer:				{ drop: ['pool'], light: 1 },	// the way home's (crypt's foyer says)
			},
			slack: [0,2],
			low: { spurEnd: 50, E: 40, M: 30, R: 25 },	// sewers run low
		},
		// A flooded cistern: pillared halls over still water, lit green.
		cistern: {
			name: 'cistern',
			lighting: { mood: 'dim', hallEvery: { main: 3, spur: 4 }, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [2,2], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { barrel: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 5, min: [2,2], shapes: { rectangle: 2, octagon: 1 }, recipes: null, ceilings: { barrel: 1, dome: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 50 } },
				E:			{ wall: 6, min: [3,3], shapes: { rectangle: 2, octagon: 1, gallery: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { barrel: 2, dome: 1 }, defining: [], optional: ['columns','pool','pilasters'], chance: { columns: 60, pool: 70 } },
				M:			{ wall: 8, min: [3,4], shapes: { rectangle: 2, gallery: 2, octagon: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { barrel: 2, dome: 1 }, defining: [], optional: ['columns','pool','pilasters'], chance: { columns: 60, pool: 70 } },
				R:			{ wall: 6, min: [3,3], shapes: { rectangle: 1, octagon: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1, dome: 1 }, defining: [], optional: ['dais','pool','pilasters'], chance: { pool: 50 } },
				H:			{ wall: 8, min: [5,6], shapes: { rectangle: 2, gallery: 2 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: ['dais'], optional: ['columns','pool','pilasters'], chance: { columns: 80 } },
			},
			purposes: {
				gatehouse:		{},
				reservoir:		{ want: ['columns','pool'], shapes: { gallery: 2, rectangle: 2, octagon: 1 } },
				'pump room':	{ drop: ['pool'], light: 1 },
				'filter beds':	{ want: ['pool'] },
				shrine:			{ defining: ['dais'], shapes: { octagon: 2, rectangle: 1 }, ceilings: { dome: 1 } },
				storeroom:		{ drop: ['pool'] },
				'drowned hall':	{ want: ['columns','pool'] },
				foyer:			{ drop: ['pool'], light: 1, shapes: { rectangle: 1 } },	// the way home's (crypt's foyer says)
			},
			slack: [0,2],
			low: { spurEnd: 30, E: 25, M: 15, R: 15 },	// a cistern's halls are tall
		},
		// Caves: chambers of rough rock, never square, with stalagmites, pools and chasms.
		cave: {
			name: 'cave',
			lighting: { mood: 'gloomy', hallEvery: { main: 4, spur: 5 }, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [3,3], slack: [0,0], shapes: { cavern: 1 }, recipes: null, ceilings: { dome: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 5, min: [3,3], shapes: { cavern: 1 }, recipes: null, ceilings: { dome: 1 }, defining: [], optional: ['columns','pool'], chance: { columns: 50, pool: 30 } },
				E:			{ wall: 6, min: [4,4], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: [], optional: ['columns','pool','chasm'], chance: { columns: 60, pool: 30, chasm: 15 } },
				M:			{ wall: 6, min: [4,5], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: [], optional: ['columns','chasm','pool'], chance: { columns: 60, chasm: 25, pool: 30 } },
				R:			{ wall: 6, min: [4,4], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: [], optional: ['dais','columns'], chance: { columns: 50 } },
				H:			{ wall: 8, min: [6,6], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: ['dais'], optional: ['columns','chasm','pool'], chance: { columns: 70, chasm: 35, pool: 30 } },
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
			slack: [0,2],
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
				entry:		{ wall: 4, min: [2,2], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { flat: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 4, min: [2,2], shapes: { rectangle: 3, L: 1 }, recipes: null, ceilings: { flat: 1 }, defining: [], optional: ['pilasters','pool'], chance: { pilasters: 80, pool: 15 } },
				E:			{ wall: 6, min: [3,3], shapes: { rectangle: 4, L: 2, T: 1, cross: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { flat: 1 }, defining: [], optional: ['pilasters','columns','chasm'], chance: { pilasters: 80, columns: 30, chasm: 10 } },
				M:			{ wall: 6, min: [3,4], shapes: { rectangle: 3, L: 2, T: 1, cross: 1 }, recipes: { straight: 2, overlook: 1 }, ceilings: { flat: 1 }, defining: [], optional: ['balcony','pilasters','columns','chasm'], chance: { pilasters: 80, columns: 40, chasm: 20 } },
				R:			{ wall: 6, min: [3,3], shapes: { rectangle: 1 }, recipes: { straight: 1 }, ceilings: { flat: 1 }, defining: [], optional: ['dais','pilasters'], chance: { pilasters: 80 } },
				H:			{ wall: 8, min: [5,6], shapes: { rectangle: 3, T: 1, cross: 1 }, recipes: { straight: 1 }, ceilings: { flat: 1 }, defining: ['dais'], optional: ['columns','balcony','chasm','pilasters'], chance: { columns: 60, chasm: 30, pilasters: 80 } },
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
			slack: [0,2],
			low: { spurEnd: 50, E: 40, M: 30, R: 25 },	// mines are cut no higher than they must be
		},
	};

	// ---- Shared by shapes ----

	// Door spots of a set of open cells: each (cell, dir) whose neighbour that way is not open, on a
	// straight run of wall at one floor level. A run 3 or longer keeps its end cells for the corners
	// (where its wall meets another of 2 cells or more: a rectangle's); an end cell beside a cut corner
	// (an octagon's, its other wall a single cell) keeps its spot. No spot on a stair. No spot in a
	// notch: where the cell beyond it has a cell of the room beside it (an octagon's stepped corner, an
	// L's inside corner), its hall's 3 blocks would run along that cell, in its wall, open to the room
	// past its doorway (u3, js/bluLayout.js: a hall keeps a block of rock off its room but at its doorway).
	let edgeSpots = (at) => {
		let raw = {};
		for( let k in at ) {
			let c = at[k];
			if( c.stairUp !== undefined ) continue;
			for( let d=0 ; d<4 ; ++d ) {
				let n = at[ck(c.x+Compass[d].x, c.y+Compass[d].y)];
				if( n ) continue;
				raw[wk(c.x,c.y,d)] = { x: c.x, y: c.y, dir: d, floor: c.floor };
			}
		}
		let spots = [];
		for( let k in raw ) {
			let s = raw[k];
			let along = Compass[(s.dir+1)%4];
			let run = (sign) => {
				let n = 0;
				for(;;) {
					let t = raw[wk( s.x+sign*along.x*(n+1), s.y+sign*along.y*(n+1), s.dir )];
					if( !t || t.floor != s.floor ) return n;
					++n;
				}
			};
			let a = run(1), b = run(-1);
			let bx = s.x+Compass[s.dir].x, by = s.y+Compass[s.dir].y;
			if( at[ck(bx+along.x, by+along.y)] || at[ck(bx-along.x, by-along.y)] ) continue;	// a notch
			if( a+b+1 >= 3 && (a==0 || b==0) ) {
				// The end's way on (along, or back): a corner unless the room stops there and the wall
				// that way is a single cell.
				let e = a==0 ? 1 : -1, ed = e > 0 ? (s.dir+1)%4 : (s.dir+3)%4;
				let other = raw[wk(s.x,s.y,ed)];
				let cut = !at[ck(s.x+e*along.x, s.y+e*along.y)] && other && !raw[wk( s.x-Compass[s.dir].x, s.y-Compass[s.dir].y, ed )] && !raw[wk( s.x+Compass[s.dir].x, s.y+Compass[s.dir].y, ed )];
				if( !cut ) continue;
			}
			spots.push(s);
		}
		return spots;
	};

	// Mirrors a plan across x (an L becomes a J): cells, spots, sites, spine and vaults.
	let mirrorPlan = (plan) => {
		let fx = (x) => plan.w-1-x;
		let fd = (d) => d==1 ? 3 : d==3 ? 1 : d;
		for( let c of plan.cells ) {
			c.x = fx(c.x);
			if( c.stairUp !== undefined ) c.stairUp = fd(c.stairUp);
		}
		for( let s of plan.spots ) { s.x = fx(s.x); s.dir = fd(s.dir); }
		for( let s of plan.sites ) {
			s.cells = s.cells.map( ([x,y,l]) => [fx(x),y,l] );
			if( s.wall !== undefined ) s.wall = fd(s.wall);
			if( s.corner !== undefined ) s.corner = fd(s.corner);
			if( s.stair ) s.stair = [ fx(s.stair[0]), s.stair[1], fd(s.stair[2]) ];
		}
		plan.spine = plan.spine.map( ([x0,y0,x1,y1]) => [fx(x0),y0,fx(x1),y1] );
		plan.vaults = plan.vaults.map( ([x0,y0,x1,y1,half]) => [fx(x0),y0,fx(x1),y1,half] );
	};

	// The sites every shape has, found from its cells (Ken, 30 Nov 2026: "center of this wall is
	// probably a site, corners are probably sites"). A wall is a straight run of cells, two or
	// more, at one floor and none of them a stair, with nothing of the room beyond them one way:
	//   wallMiddle: its middle cell, or its middle two if it's an even number long; the wall
	//     between them is its middle;
	//   corner: a cell where two walls meet, the room's corner: its wall and corner are their ways.
	// A shorter run (an octagon's cut corners, a step at a time) is neither.
	let wallSites = (plan) => {
		let at = plan.at;
		let walled = (c,d) => c && c.stairUp === undefined && !at[ck(c.x+Compass[d].x, c.y+Compass[d].y)];
		let runOf = (c,d) => {
			// The cells of c's wall facing d, in order along the way d+1 points.
			let P = Compass[(d+1)%4];
			let same = (n) => walled(n,d) && n.floor == c.floor;
			let first = c;
			for( let n ; (n = at[ck(first.x-P.x, first.y-P.y)]) && same(n) ; ) first = n;
			let run = [first];
			for( let n ; (n = at[ck(run[run.length-1].x+P.x, run[run.length-1].y+P.y)]) && same(n) ; ) run.push(n);
			return run;
		};
		for( let d=0 ; d<4 ; ++d ) {
			let seen = {};
			for( let c of plan.cells ) {
				if( !walled(c,d) || seen[ck(c.x,c.y)] ) continue;
				let run = runOf(c,d);
				for( let r of run ) seen[ck(r.x,r.y)] = true;
				if( run.length < 2 ) continue;
				let n = run.length;
				let middle = n % 2 ? [ run[(n-1)/2] ] : [ run[n/2-1], run[n/2] ];
				plan.sites.push( site( 'wallMiddle', [], middle.map( m => [m.x,m.y,m.floor] ), d ) );
			}
			let e = (d+1)%4;
			for( let c of plan.cells ) {
				if( !walled(c,d) || !walled(c,e) ) continue;
				if( runOf(c,d).length < 2 || runOf(c,e).length < 2 ) continue;
				let s = site( 'corner', [], [[c.x,c.y,c.floor]], d );
				s.corner = e;
				plan.sites.push(s);
			}
		}
	};

	// Indexes a plan's cells, and tags each spot entry, exit or other. Spots on cells kept clear
	// (a dais against the wall) take no door.
	let finishPlan = (plan,entryFn,exitFn,clear) => {
		plan.at = {};
		for( let c of plan.cells ) plan.at[ck(c.x,c.y)] = c;
		plan.spots = edgeSpots(plan.at).filter( s => !(clear && clear.some( ([x,y]) => x==s.x && y==s.y )) );
		for( let s of plan.spots ) {
			s.purpose = entryFn && entryFn(s) ? 'entry' : exitFn && exitFn(s) ? 'exit' : 'other';
		}
		// A niche cut into a wall that ends at an inner corner (a T's stem against its bar) would
		// break through to the room round the corner: such a niche goes, with its mirror.
		let thin = plan.sites.filter( s => s.type == 'niche' && s.cells.some( ([x,y]) => {
			let C = Compass[s.wall], P = Compass[(s.wall+1)%4];
			return plan.at[ck(x+C.x+P.x, y+C.y+P.y)] || plan.at[ck(x+C.x-P.x, y+C.y-P.y)];
		} ) );
		let gone = thin.map( s => s.tags.find( t => t.startsWith('mirror:') ) ).filter( t => t );
		plan.sites = plan.sites.filter( s => !thin.includes(s) && !(s.type == 'niche' && s.tags.some( t => gone.includes(t) )) );
		wallSites( plan );
		plan.sites.forEach( (s,i) => s.id = s.type+i );
		return plan;
	};

	let site = (type,tags,cells,wall) => {
		let s = { type: type, tags: tags, cells: cells };
		if( wall !== undefined ) s.wall = wall;
		return s;
	};

	// A pit: the room's inner cells (all four neighbours in the room, at floor 0), for a pool or a
	// chasm; Interiors keeps the path and the doors' cells out of it. Its edge cells stay floor, a
	// walk round it, and the walls free for loot.
	let pitSite = (plan) => {
		let at = {};
		for( let c of plan.cells ) at[ck(c.x,c.y)] = c;
		let cells = plan.cells.filter( c => c.floor == 0 && c.stairUp === undefined && [0,1,2,3].every( d => { let n = at[ck(c.x+Compass[d].x, c.y+Compass[d].y)]; return n && n.floor == 0; } ) );
		if( cells.length >= 2 ) plan.sites.push( site( 'pit', [], cells.map( c => [c.x,c.y,0] ) ) );
	};

	// A position's hash, 0..1, for a cavern's ragged edge: the same seed, the same cavern.
	let hash01 = (seed,x,y) => {
		let h = Math.imul( seed ^ Math.imul(x+101, 73856093) ^ Math.imul(y+307, 19349663), 0x5bd1e995 );
		h ^= h >>> 15;
		h = Math.imul( h, 0x2c1b3c6d );
		h ^= h >>> 12;
		return (h >>> 0) / 4294967296;
	};

	// ---- Shapes ----
	// start(min) gives the least size; grow(size, why) one step bigger, why being 'height' (widen),
	// or anything else (lengthen); span(size) the narrowest width in units, for the ceiling; short(size)
	// the narrowest floor; plan(size, program) the cells, spine, spots and sites, or { problem }. A
	// plan's vaults are the lines its curved ceilings run along, [x0,y0,x1,y1,half]: in cells, the
	// ends at the walls, half the span the vault crosses.

	let RoomShapes = {};

	RoomShapes.rectangle = {
		name: 'rectangle',
		recipes: ['straight','overlook'],
		start: (min) => ({ w: min[0], d: min[1] }),
		grow: (s,why) => why=='height'
			? ( s.w <= s.d ? { w: s.w+1, d: s.d } : { w: s.w, d: s.d+1 } )
			: ( s.d < s.w+1 ? { w: s.w, d: s.d+1 } : { w: s.w+1, d: s.d } ),
		span:  (s) => Math.min(s.w,s.d),
		short: (s) => Math.min(s.w,s.d),
		text:  (s) => s.w+'×'+s.d,
		plan(s,program) {
			let w = s.w, d = s.d;
			let plan = { w: w, d: d, cells: [], sites: [], spine: [[(w-1)/2, 0, (w-1)/2, d-1]],
				// A vault runs the length of the room, across its short span.
				vaults: d >= w ? [[(w-1)/2, -0.5, (w-1)/2, d-0.5, w/2]] : [[-0.5, (d-1)/2, w-0.5, (d-1)/2, d/2]] };
			let recipe = program.recipe;
			let wants = (f) => program.features.includes(f);
			let nearSpine = (x) => Math.abs( x - (w-1)/2 ) <= 0.5;
			if( recipe == 'overlook' ) {
				// A terrace across the entry end, a level up, looking over the room below: in on the
				// terrace, down a stair on the spine, out at the far end (Ken, 30 Nov 2026: a balcony
				// over a lower room).
				if( d < 4 || w < 3 ) return { problem: 'size' };
				let t = d >= 6 ? 2 : 1;
				let sx = Math.floor((w-1)/2);
				for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) {
					let c = { x: x, y: y, floor: y < t ? 1 : 0 };
					if( x == sx && y == t ) c.stairUp = 2;
					plan.cells.push(c);
				}
				for( let y=t+1 ; y<=d-2 ; y+=2 ) {
					plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[0,y,0]], 3 ) );
					plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[w-1,y,0]], 1 ) );
				}
				for( let y=t+2 ; y<=d-2 ; y+=2 ) {
					plan.sites.push( site( 'niche', ['mirror:n'+y], [[0,y,0]], 3 ) );
					plan.sites.push( site( 'niche', ['mirror:n'+y], [[w-1,y,0]], 1 ) );
				}
				let dais = w%2 ? [[(w-1)/2, d-1, 0]] : [[w/2-1, d-1, 0],[w/2, d-1, 0]];
				plan.sites.push( site( 'dais', ['end','focus'], dais ) );
				plan.sites.push( site( 'niche', ['end','focus','over:dais'], dais, 0 ) );
				pitSite( plan );
				finishPlan( plan,
					(p) => p.dir==2 && p.floor==1 && nearSpine(p.x),
					(p) => p.dir==0 && ( wants('dais') || nearSpine(p.x) ),
					wants('dais') ? dais : null );
				if( !plan.spots.some( p => p.purpose=='entry' ) || !plan.spots.some( p => p.purpose=='exit' ) ) return { problem: 'size' };
				return plan;
			}
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) plan.cells.push( { x: x, y: y, floor: 0 } );
			// Columns in two rows set in from the long walls, every other cell, leaving an aisle down
			// the spine; pilasters on the walls behind them.
			if( w >= 5 ) {
				for( let y=1 ; y<=d-2 ; y+=2 ) {
					plan.sites.push( site( 'column', ['mirror:c'+y,'row:west'], [[1,y,0]] ) );
					plan.sites.push( site( 'column', ['mirror:c'+y,'row:east'], [[w-2,y,0]] ) );
				}
			}
			for( let y=1 ; y<=d-2 ; y+=2 ) {
				plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[0,y,0]], 3 ) );
				plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[w-1,y,0]], 1 ) );
			}
			// Niches between the pilasters, in facing pairs, and one in the far wall on the spine,
			// behind the dais if there is one.
			for( let y=2 ; y<=d-2 ; y+=2 ) {
				plan.sites.push( site( 'niche', ['mirror:n'+y], [[0,y,0]], 3 ) );
				plan.sites.push( site( 'niche', ['mirror:n'+y], [[w-1,y,0]], 1 ) );
			}
			// The dais at the far end of the spine, facing the entry.
			let dais = w%2 ? [[(w-1)/2, d-1, 0]] : [[w/2-1, d-1, 0],[w/2, d-1, 0]];
			if( d >= 3 ) plan.sites.push( site( 'dais', ['end','focus'], dais ) );
			if( d >= 3 ) plan.sites.push( site( 'niche', ['end','focus','over:dais'], dais, 0 ) );
			// Balconies a level up: one alone on the far wall, or a facing pair on the long walls.
			if( w >= 3 ) {
				let end = [];
				for( let x=1 ; x<=w-2 ; ++x ) end.push( [x,d-1,1] );
				plan.sites.push( site( 'balcony', ['end'], end, 0 ) );
			}
			if( d >= 4 ) {
				let west = [], east = [];
				for( let y=1 ; y<=d-2 ; ++y ) { west.push([0,y,1]); east.push([w-1,y,1]); }
				plan.sites.push( site( 'balcony', ['mirror:b'], west, 3 ) );
				plan.sites.push( site( 'balcony', ['mirror:b'], east, 1 ) );
			}
			pitSite( plan );
			let clear = wants('dais') ? dais : null;
			if( !recipe ) {
				return finishPlan( plan, null, null, clear );
			}
			// Straight through: in and out on the spine, pulling the player down the room. With a
			// dais at the far end, the way out is beside it.
			finishPlan( plan,
				(p) => p.dir==2 && nearSpine(p.x),
				(p) => p.dir==0 && ( wants('dais') || nearSpine(p.x) ),
				clear );
			if( !plan.spots.some( p => p.purpose=='exit' ) ) return { problem: 'exit' };
			return plan;
		},
	};

	// An L: an arm north from the entry, then an arm east to the way out. a is the first arm's
	// width, b the second's; w and d the whole. Mirrored, it's a J.
	RoomShapes.L = {
		name: 'L',
		recipes: ['straight'],
		start: (min) => { let a = Math.max(3,min[0]); return { a: a, b: a, w: a+3, d: Math.max(min[1],a+3) }; },
		grow: (s,why) => why=='height'
			? { a: s.a+1, b: s.b+1, w: s.w+1, d: s.d+1 }
			: ( s.d <= s.w ? Object.assign( {}, s, { d: s.d+1 } ) : Object.assign( {}, s, { w: s.w+1 } ) ),
		span:  (s) => Math.min(s.a,s.b),
		short: (s) => Math.min(s.a,s.b),
		text:  (s) => s.w+'×'+s.d+' (arms '+s.a+', '+s.b+')',
		plan(s,program) {
			let {a,b,w,d} = s;
			if( w < a+2 || d < b+2 ) return { problem: 'size' };
			let sx = (a-1)/2, sy = d-1-(b-1)/2;	// the spine: up the first arm, along the second
			let plan = { w: w, d: d, cells: [], sites: [], spine: [[sx,0,sx,sy],[sx,sy,w-1,sy]],
				// A vault down each arm, crossing where they meet.
				vaults: [[sx,-0.5,sx,d-0.5,a/2],[-0.5,sy,w-0.5,sy,b/2]] };
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) {
				if( x < a || y >= d-b ) plan.cells.push( { x: x, y: y, floor: 0 } );
			}
			// Pilasters in facing pairs along each arm.
			for( let y=1 ; y<d-b ; y+=2 ) {
				plan.sites.push( site( 'pilaster', ['mirror:pa'+y], [[0,y,0]], 3 ) );
				plan.sites.push( site( 'pilaster', ['mirror:pa'+y], [[a-1,y,0]], 1 ) );
			}
			for( let x=a+1 ; x<=w-2 ; x+=2 ) {
				plan.sites.push( site( 'pilaster', ['mirror:pb'+x], [[x,d-1,0]], 0 ) );
				plan.sites.push( site( 'pilaster', ['mirror:pb'+x], [[x,d-b,0]], 2 ) );
			}
			// Niches between the pilasters, in facing pairs, clear of the inner corner (its wall is
			// the other arm's).
			for( let y=2 ; y<=d-b-2 ; y+=2 ) {
				plan.sites.push( site( 'niche', ['mirror:na'+y], [[0,y,0]], 3 ) );
				plan.sites.push( site( 'niche', ['mirror:na'+y], [[a-1,y,0]], 1 ) );
			}
			for( let x=a+2 ; x<=w-2 ; x+=2 ) {
				plan.sites.push( site( 'niche', ['mirror:nb'+x], [[x,d-1,0]], 0 ) );
				plan.sites.push( site( 'niche', ['mirror:nb'+x], [[x,d-b,0]], 2 ) );
			}
			// Columns down the first arm, when it's wide enough for an aisle between them.
			if( a >= 5 ) {
				for( let y=1 ; y<d-b ; y+=2 ) {
					plan.sites.push( site( 'column', ['mirror:c'+y,'row:west'], [[1,y,0]] ) );
					plan.sites.push( site( 'column', ['mirror:c'+y,'row:east'], [[a-2,y,0]] ) );
				}
			}
			// The focus: the dais in the outer corner, ahead of the player coming up the first arm.
			let dx = Math.round(sx);
			plan.sites.push( site( 'dais', ['corner','focus'], [[dx,d-1,0]] ) );
			let end = [];
			for( let x=0 ; x<a ; ++x ) end.push( [x,d-1,1] );
			plan.sites.push( site( 'balcony', ['end'], end, 0 ) );
			finishPlan( plan,
				(p) => p.dir==2 && Math.abs(p.x-sx) <= 0.5,
				(p) => p.dir==1 && p.x==w-1 && Math.abs(p.y-sy) <= 0.5,
				program.features.includes('dais') ? [[dx,d-1]] : null );
			if( !plan.spots.some( p => p.purpose=='entry' ) || !plan.spots.some( p => p.purpose=='exit' ) ) return { problem: 'size' };
			return plan;
		},
	};

	// An octagon: a square with its corners cut, under a dome; the shrine's shape. n is odd, the
	// cut k cells deep. A ring of four columns round the middle, niches mid-wall, the dais north.
	RoomShapes.octagon = {
		name: 'octagon',
		recipes: ['straight'],
		start: (min) => { let n = Math.max(5, min[0], min[1]); return { n: n%2 ? n : n+1 }; },
		grow:  (s,why) => ({ n: s.n+2 }),
		coarse: true,
		span:  (s) => s.n,
		short: (s) => s.n,
		text:  (s) => s.n+'×'+s.n,
		plan(s,program) {
			let n = s.n, c = (n-1)/2, k = Math.floor(n/3);
			let wants = (f) => program.features.includes(f);
			let plan = { w: n, d: n, cells: [], sites: [], spine: [[c,0,c,n-1]], vaults: [[c,c,c,c,n/2]] };
			for( let x=0 ; x<n ; ++x ) for( let y=0 ; y<n ; ++y ) {
				if( Math.min(x,n-1-x) + Math.min(y,n-1-y) >= k ) plan.cells.push( { x: x, y: y, floor: 0 } );
			}
			plan.sites.push( site( 'niche', ['mirror:nw'], [[0,c,0]], 3 ) );
			plan.sites.push( site( 'niche', ['mirror:nw'], [[n-1,c,0]], 1 ) );
			if( n >= 7 ) {
				for( let y of [c-1,c+1] ) {
					plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[0,y,0]], 3 ) );
					plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[n-1,y,0]], 1 ) );
				}
				for( let y of [c-2,c+2] ) {
					plan.sites.push( site( 'column', ['mirror:c'+y], [[c-2,y,0]] ) );
					plan.sites.push( site( 'column', ['mirror:c'+y], [[c+2,y,0]] ) );
				}
			}
			let dais = [[c,n-1,0]];
			plan.sites.push( site( 'dais', ['end','focus'], dais ) );
			plan.sites.push( site( 'niche', ['end','focus','over:dais'], dais, 0 ) );
			pitSite( plan );
			// With the dais on the north wall, the way out is on a side wall.
			finishPlan( plan,
				(p) => p.dir==2 && p.x==c,
				(p) => wants('dais') ? (p.dir==1 || p.dir==3) && p.y >= c : p.dir==0 && p.x==c,
				wants('dais') ? dais : null );
			if( !plan.spots.some( p => p.purpose=='entry' ) || !plan.spots.some( p => p.purpose=='exit' ) ) return { problem: 'size' };
			return plan;
		},
	};

	// A cross: four arms a wide and k long round a square crossing, two barrels crossing over it.
	RoomShapes.cross = {
		name: 'cross',
		recipes: ['straight'],
		start: (min) => ({ a: 3, k: Math.max( 1, Math.ceil( (Math.max(min[0],min[1]) - 3) / 2 ) ) }),
		grow:  (s,why) => why=='height' ? { a: s.a+2, k: s.k } : { a: s.a, k: s.k+1 },
		coarse: true,
		span:  (s) => s.a,
		short: (s) => s.a,
		text:  (s) => (s.a+2*s.k)+'×'+(s.a+2*s.k)+' (arms '+s.a+' wide)',
		plan(s,program) {
			let {a,k} = s, w = a+2*k, c = k+(a-1)/2;
			let wants = (f) => program.features.includes(f);
			let plan = { w: w, d: w, cells: [], sites: [], spine: [[c,0,c,w-1]], vaults: [[c,-0.5,c,w-0.5,a/2],[-0.5,c,w-0.5,c,a/2]] };
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<w ; ++y ) {
				if( (x >= k && x < k+a) || (y >= k && y < k+a) ) plan.cells.push( { x: x, y: y, floor: 0 } );
			}
			// Niches in the ends of the side arms, and down the sides of the south arm if it's long.
			plan.sites.push( site( 'niche', ['mirror:ne'], [[0,c,0]], 3 ) );
			plan.sites.push( site( 'niche', ['mirror:ne'], [[w-1,c,0]], 1 ) );
			for( let y=1 ; y<k ; y+=2 ) {
				plan.sites.push( site( 'niche', ['mirror:ns'+y], [[k,y,0]], 3 ) );
				plan.sites.push( site( 'niche', ['mirror:ns'+y], [[k+a-1,y,0]], 1 ) );
			}
			if( a >= 5 ) {
				plan.sites.push( site( 'column', ['mirror:c0'], [[k+1,k+1,0]] ) );
				plan.sites.push( site( 'column', ['mirror:c0'], [[k+a-2,k+1,0]] ) );
				plan.sites.push( site( 'column', ['mirror:c1'], [[k+1,k+a-2,0]] ) );
				plan.sites.push( site( 'column', ['mirror:c1'], [[k+a-2,k+a-2,0]] ) );
			}
			let dais = [[c,w-1,0]];
			plan.sites.push( site( 'dais', ['end','focus'], dais ) );
			plan.sites.push( site( 'niche', ['end','focus','over:dais'], dais, 0 ) );
			pitSite( plan );
			finishPlan( plan,
				(p) => p.dir==2 && p.x==c,
				(p) => wants('dais') ? p.dir==1 && p.x==w-1 : p.dir==0 && p.x==c,
				wants('dais') ? dais : null );
			if( !plan.spots.some( p => p.purpose=='entry' ) || !plan.spots.some( p => p.purpose=='exit' ) ) return { problem: 'size' };
			return plan;
		},
	};

	// A T: a stem a wide and st long north from the entry into a crossbar a deep and a+2k wide;
	// the dais faces the stem from the bar's far wall, the way out at one end of the bar.
	RoomShapes.T = {
		name: 'T',
		recipes: ['straight'],
		start: (min) => ({ a: 3, k: 1, st: Math.max( 1, min[1]-3 ) }),
		grow:  (s,why) => why=='height' ? { a: s.a+2, k: s.k, st: s.st } : s.st <= s.k ? { a: s.a, k: s.k, st: s.st+1 } : { a: s.a, k: s.k+1, st: s.st },
		span:  (s) => s.a,
		short: (s) => s.a,
		text:  (s) => (s.a+2*s.k)+'×'+(s.st+s.a)+' (stem '+s.st+' long, '+s.a+' wide)',
		plan(s,program) {
			let {a,k,st} = s, w = a+2*k, d = st+a, c = k+(a-1)/2, r = st+(a-1)/2;
			let plan = { w: w, d: d, cells: [], sites: [], spine: [[c,0,c,d-1]], vaults: [[c,-0.5,c,r,a/2],[-0.5,r,w-0.5,r,a/2]] };
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) {
				if( y >= st || (x >= k && x < k+a) ) plan.cells.push( { x: x, y: y, floor: 0 } );
			}
			plan.sites.push( site( 'niche', ['mirror:ne'], [[0,r,0]], 3 ) );
			plan.sites.push( site( 'niche', ['mirror:ne'], [[w-1,r,0]], 1 ) );
			if( c-2 >= 1 ) {
				plan.sites.push( site( 'niche', ['mirror:nb'], [[c-2,d-1,0]], 0 ) );
				plan.sites.push( site( 'niche', ['mirror:nb'], [[c+2,d-1,0]], 0 ) );
			}
			for( let y=1 ; y<st ; y+=2 ) {
				plan.sites.push( site( 'niche', ['mirror:ns'+y], [[k,y,0]], 3 ) );
				plan.sites.push( site( 'niche', ['mirror:ns'+y], [[k+a-1,y,0]], 1 ) );
			}
			if( k >= 2 ) {
				plan.sites.push( site( 'pilaster', ['mirror:pb'], [[0,st,0]], 2 ) );
				plan.sites.push( site( 'pilaster', ['mirror:pb'], [[w-1,st,0]], 2 ) );
			}
			let dais = [[c,d-1,0]];
			plan.sites.push( site( 'dais', ['end','focus'], dais ) );
			plan.sites.push( site( 'niche', ['end','focus','over:dais'], dais, 0 ) );
			pitSite( plan );
			finishPlan( plan,
				(p) => p.dir==2 && p.x==c,
				(p) => p.dir==1 && p.x==w-1,
				program.features.includes('dais') ? dais : null );
			if( !plan.spots.some( p => p.purpose=='entry' ) || !plan.spots.some( p => p.purpose=='exit' ) ) return { problem: 'size' };
			return plan;
		},
	};

	// A gallery: long and pillared, a nave between two rows of columns and an aisle outside each,
	// a barrel down its length. Its columns are what it is (defining), wherever it's chosen.
	RoomShapes.gallery = {
		name: 'gallery',
		recipes: ['straight'],
		defining: ['columns'],
		start: (min) => ({ w: 5, d: Math.max(7, min[1]) }),
		grow:  (s,why) => why=='height' && s.w < 7 ? { w: s.w+2, d: s.d } : { w: s.w, d: s.d+1 },
		span:  (s) => s.w,
		short: (s) => s.w,
		text:  (s) => s.w+'×'+s.d,
		plan(s,program) {
			let {w,d} = s, c = (w-1)/2;
			let wants = (f) => program.features.includes(f);
			let plan = { w: w, d: d, cells: [], sites: [], spine: [[c,0,c,d-1]], vaults: [[c,-0.5,c,d-0.5,w/2]] };
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) plan.cells.push( { x: x, y: y, floor: 0 } );
			for( let y=1 ; y<=d-2 ; y+=2 ) {
				plan.sites.push( site( 'column', ['mirror:c'+y,'row:west'], [[1,y,0]] ) );
				plan.sites.push( site( 'column', ['mirror:c'+y,'row:east'], [[w-2,y,0]] ) );
				plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[0,y,0]], 3 ) );
				plan.sites.push( site( 'pilaster', ['mirror:p'+y], [[w-1,y,0]], 1 ) );
			}
			for( let y=2 ; y<=d-2 ; y+=2 ) {
				plan.sites.push( site( 'niche', ['mirror:n'+y], [[0,y,0]], 3 ) );
				plan.sites.push( site( 'niche', ['mirror:n'+y], [[w-1,y,0]], 1 ) );
			}
			let dais = [[c,d-1,0]];
			plan.sites.push( site( 'dais', ['end','focus'], dais ) );
			plan.sites.push( site( 'niche', ['end','focus','over:dais'], dais, 0 ) );
			finishPlan( plan,
				(p) => p.dir==2 && p.x==c,
				(p) => p.dir==0 && ( wants('dais') || p.x==c ),
				wants('dais') ? dais : null );
			if( !plan.spots.some( p => p.purpose=='entry' ) || !plan.spots.some( p => p.purpose=='exit' ) ) return { problem: 'size' };
			return plan;
		},
	};

	// A cavern: never square; an oval with a ragged edge (from program.seed), always open down the
	// middle from the way in to the far end, under a dome. Stalagmites (column sites, each alone)
	// stand here and there off the middle; a rock outcrop at the far end is its dais.
	RoomShapes.cavern = {
		name: 'cavern',
		natural: true,		// a natural room (js/carve.js, CarvePalettes: natural)
		recipes: ['straight'],
		start: (min) => ({ w: Math.max(3,min[0]), d: Math.max(3,min[1]) }),
		grow:  (s,why) => why=='height'
			? ( s.w <= s.d ? { w: s.w+1, d: s.d } : { w: s.w, d: s.d+1 } )
			: ( s.d < s.w+1 ? { w: s.w, d: s.d+1 } : { w: s.w+1, d: s.d } ),
		span:  (s) => Math.min(s.w,s.d),
		short: (s) => Math.min(s.w,s.d) - 1,
		text:  (s) => s.w+'×'+s.d+' (ragged)',
		plan(s,program) {
			let {w,d} = s, sx = Math.floor((w-1)/2), cx = (w-1)/2, cy = (d-1)/2;
			if( !Number.isInteger(program.seed) ) throw new Error( 'RoomShapes.cavern: the program has no seed for its edge (planRoom, js/room.js)' );
			let wants = (f) => program.features.includes(f);
			let plan = { w: w, d: d, cells: [], sites: [], spine: [[sx,0,sx,d-1]], vaults: [[cx,cy,cx,cy,Math.min(w,d)/2]] };
			let keep = {};
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) {
				let e = ((x-cx)/(w/2))**2 + ((y-cy)/(d/2))**2;
				if( Math.abs(x-sx) <= 1 || e <= 0.95 + 0.6*(hash01(program.seed,x,y)-0.5) ) keep[ck(x,y)] = true;
			}
			// Only what joins the middle: a flood from the way in.
			let seen = { [ck(sx,0)]: true }, todo = [[sx,0]];
			while( todo.length ) {
				let [x,y] = todo.pop();
				plan.cells.push( { x: x, y: y, floor: 0 } );
				for( let C of Compass ) {
					let k = ck(x+C.x,y+C.y);
					if( keep[k] && !seen[k] ) { seen[k] = true; todo.push([x+C.x,y+C.y]); }
				}
			}
			plan.cells.sort( (p,q) => p.x-q.x || p.y-q.y );
			// Stalagmites: inner cells off the middle, none beside another.
			let taken = [];
			for( let c of plan.cells ) {
				if( Math.abs(c.x-sx) <= 1 || hash01(program.seed+7,c.x,c.y) > 0.3 ) continue;
				if( !Compass.every( C => seen[ck(c.x+C.x,c.y+C.y)] ) ) continue;
				if( taken.some( t => Math.abs(t.x-c.x) <= 1 && Math.abs(t.y-c.y) <= 1 ) ) continue;
				taken.push(c);
				plan.sites.push( site( 'column', ['mirror:s'+taken.length], [[c.x,c.y,0]] ) );
			}
			let dais = [[sx,d-1,0]];
			plan.sites.push( site( 'dais', ['end','focus'], dais ) );
			pitSite( plan );
			finishPlan( plan,
				(p) => p.dir==2 && p.x==sx,
				(p) => wants('dais') ? (p.dir==1 || p.dir==3) && p.y >= cy : p.dir==0 && Math.abs(p.x-sx) <= 1,
				wants('dais') ? dais : null );
			if( !plan.spots.some( p => p.purpose=='entry' ) || !plan.spots.some( p => p.purpose=='exit' ) ) return { problem: 'size' };
			return plan;
		},
	};

	// ---- Features ----
	// site: the site type taken. mode 'all' takes every free mirror group of that type (columns in
	// pairs down a hall); 'one' takes one free option, a single site or a mirror group. min: the
	// fewest options it must take to stand. wall: the least wall height (blocks) it needs: a level up
	// for its floor, and headroom over it. role: what
	// the cells become; blocks: whether that stops the walk; raises: whether it lifts the floor.
	// onPath: it may stand on the path (it's in the wall, in no one's way); doorGap: none in the cell
	// beside a door on the same wall. aroundPath: it takes what's left of its site once the path and
	// the doors' cells are kept out, least: the fewest cells it needs then. A site's stair (a
	// mezzanine's, gone 1 Dec 2026; none has one now) is a cell it takes at the floor as well, to climb by.
	// atFloor: it cuts into the room's own floor or hangs from it (js/carve.js, carveFeatures), so in a
	// room with districts it takes only cells at the floor's height (Interiors.furnish).

	let RoomFeatures = {
		columns:	{ site: 'column',   mode: 'all', min: 2, role: 'column',  blocks: true },
		pilasters:	{ site: 'pilaster', mode: 'all', min: 1, role: null,      blocks: true },	// its shaft stands in the floor's block against the wall
		niches:		{ site: 'niche',    mode: 'all', min: 1, role: null,      blocks: false, onPath: true, doorGap: true },
		// A dais lifts its floor a block (lifts): one steps up onto it, but the path keeps off it.
		dais:		{ site: 'dais',     mode: 'one', min: 1, role: 'dais',    blocks: false, lifts: 1, prefer: 'focus' },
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
	// stand, as Interiors.furnish takes cells: at least its min options whose sites' cells are all
	// flat (an aroundPath feature's: least of them), at the floor for one atFloor. The name of the
	// first that has too few, or null. The blu's RoomOffer redraws districts until none (js/bluLayout.js).
	let districtsHold = (plan,ds) => {
		for( let f of plan.program.defining ) {
			let feature = RoomFeatures[f];
			if( !feature.min ) continue;
			let ok = ([x,y]) => { let h = ds.flatAt(x,y); return h !== null && ( !feature.atFloor || h == 0 ); };
			let options = optionsOf( feature, plan.sites ).filter( o => o.every( s => feature.aroundPath ? s.blocks.filter( ok ).length >= feature.least : siteBlocks(s).every( ok ) ) );
			if( options.length < feature.min ) return f;
		}
		return null;
	};

	// A cell site in blocks (design.md, Rooms in blocks; till each shape plans in blocks, step 3): the
	// block columns it takes (blocks), the wall faces it dresses (faces, [x,y,dir]), its height over
	// the floor (z), each where js/carve.js and js/dress.js built it from the cell:
	//   column: the cell's middle block;  pilaster: the block against its wall at the cell's middle;
	//   niche, wallMiddle: the cells' three blocks against the wall, a niche across two the middle four;
	//   dais, pit: all nine;  balcony: the six against the wall;  corner: the corner block, two faces.
	let cellSiteBlocks = (s) => {
		let mid = ([cx,cy]) => [ cx*U+1, cy*U+1 ];
		let edge = (c,d) => { let [x,y] = mid(c); return [ x+Compass[d].x, y+Compass[d].y ]; };
		let nine = ([cx,cy]) => { let out = []; for( let i=0 ; i<U ; ++i ) for( let j=0 ; j<U ; ++j ) out.push( [cx*U+i, cy*U+j] ); return out; };
		let row = (d) => {
			let P = Compass[(d+1)%4];
			let out = [].concat( ...s.cells.map( c => { let [x,y] = edge(c,d); return [-1,0,1].map( k => [x+k*P.x, y+k*P.y] ); } ) );
			return out.sort( (p,q) => (p[0]-q[0])*P.x + (p[1]-q[1])*P.y );
		};
		s.z = U*(s.cells[0][2] || 0);
		s.blocks = [];
		s.faces = [];
		if( s.type == 'column' ) s.blocks = s.cells.map( mid );
		else if( s.type == 'pilaster' ) { s.blocks = s.cells.map( c => edge(c,s.wall) ); s.faces = s.blocks.map( ([x,y]) => [x,y,s.wall] ); }
		else if( s.type == 'niche' ) { let r = row(s.wall); if( s.cells.length > 1 ) r = r.slice( 1, -1 ); s.faces = r.map( ([x,y]) => [x,y,s.wall] ); }
		else if( s.type == 'wallMiddle' ) s.faces = row(s.wall).map( ([x,y]) => [x,y,s.wall] );
		else if( s.type == 'dais' || s.type == 'pit' ) s.blocks = [].concat( ...s.cells.map( nine ) );
		else if( s.type == 'balcony' ) {
			s.blocks = [].concat( ...s.cells.map( c => nine(c).filter( ([x,y]) => along( x%U, y%U, s.wall ) != 0 ) ) );
			s.faces = [].concat( ...s.cells.map( c => { let [x,y] = edge(c,s.wall), P = Compass[(s.wall+1)%4]; return [-1,0,1].map( k => [x+k*P.x, y+k*P.y, s.wall] ); } ) );
		}
		else if( s.type == 'corner' ) {
			let [x,y] = mid(s.cells[0]), A = Compass[s.wall], B = Compass[s.corner];
			s.faces = [ [x+A.x+B.x, y+A.y+B.y, s.wall], [x+A.x+B.x, y+A.y+B.y, s.corner] ];
		}
		else throw new Error( 'cellSiteBlocks: no blocks for a '+s.type+' site (js/room.js)' );
		return s;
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
	// height, and sites for its defining features.
	let lacks = (shape,size,plan,program,doors) => {
		if( plan.problem ) return plan.problem;
		let usable = 0;
		let taken = [];
		for( let s of plan.spots ) {
			if( taken.some( t => t.dir==s.dir && Math.abs(t.x-s.x)<=1 && Math.abs(t.y-s.y)<=1 ) ) continue;
			taken.push(s);
			++usable;
		}
		if( usable < doors+1 ) return 'doors';
		if( shape.short(size)*U < program.wall ) return 'height';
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

	let planRoom = (beat,theme,rand,doors) => {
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
			for( let n=0 ; n<16 ; ++n ) {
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
			// A shape that grows two cells a side at a step (an octagon, a cross) takes half the slack,
			// or its rooms come out half as big again as a rectangle's and crowd the layout (a 100-seed
			// run, 30 Nov 2026: octagons 9×9 five levels tall doubled the steps backed up).
			if( shape.coarse ) slack = slack >> 1;
			for( let n=0 ; n<slack ; ++n ) {
				let bigger = shape.grow( size, 'slack' );
				let p = shape.plan( bigger, program );
				if( lacks( shape, bigger, p, program, doors ) ) break;
				size = bigger;
				plan = p;
			}
			if( program.mirror ) mirrorPlan(plan);
			plan.at = {};
			for( let c of plan.cells ) plan.at[ck(c.x,c.y)] = c;
			let rise = program.lowVault ? LowVault.rise : Ceilings[ceiling].rise( shape.span(size)*U );
			plan.h = Math.ceil( (program.wall + rise) / U );
			plan.rise = rise;
			plan.size = size;
			plan.program = program;
			plan.grew = grew;
			plan.outline = Outline.ofCells( plan.cells );	// its floor in blocks (design.md, Rooms in blocks)
			plan.floor = floorOfCells( plan.at );
			for( let st of plan.sites ) cellSiteBlocks( st );	// its sites in blocks
			// Each door spot's doorway: the middle block of its row in the wall, just past the floor
			// (bx, by, in the room's frame), and its feet over the room's floor.
			for( let s of plan.spots ) {
				let C = Compass[s.dir];
				s.bx = s.x*U+1 + 2*C.x;
				s.by = s.y*U+1 + 2*C.y;
				s.feet = U*s.floor;
			}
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
	// Until each shape plans in blocks (step 3), a plan's outline is its cells', each 3 by 3 (ofCells).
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
		// A cell plan's outline: each cell {x,y} 3 by 3 blocks (the adapter till step 3).
		static ofCells(cells) {
			let at = new Set( cells.map( c => ck(c.x,c.y) ) );
			let w = Math.max( ...cells.map( c => c.x ) ) + 1, d = Math.max( ...cells.map( c => c.y ) ) + 1;
			return new Outline( w*U, d*U, (x,y) => at.has( ck( Math.floor(x/U), Math.floor(y/U) ) ) );
		}
	}

	// A floor in blocks: at each block column of a room's frame, feet(x,y), the height one stands at
	// over the room's floor (a raised cell's, a district's, a stair's step's); stair(x,y), whether it is
	// a stair's step; base(x,y), the floor of the area it is in, under any step (a district's edge, a
	// raised cell's floor). A plan's own (plan.floor, before features and districts) and a furnished
	// room's (room.inside.floor: as its features left its cells, then its districts, js/roomDistricts.js).
	// From cells (at: cell key → { floor, stairUp }) till each shape plans in blocks (step 3); the
	// districts, when given, are per block already.
	let along = (i,j,dir) => dir==0 ? j : dir==1 ? i : dir==2 ? U-1-j : U-1-i;	// a stair's steps climb toward dir
	let floorOfCells = (at,ds) => {
		let cell = (x,y) => {
			let c = at[ck( Math.floor(x/U), Math.floor(y/U) )];
			if( !c ) throw new Error( 'Room floor: block column '+ck(x,y)+' is outside the room' );
			return c;
		};
		// flat(x,y): its height if something may stand on it (no stair's step, beside one, or a pit's
		// ring), else null; up(x,y): a room's own stair's way up (Compass), or -1 (a district's stair: -1,
		// its blocks and those beside it not flat).
		if( ds ) return {
			feet: (x,y) => ds.topAt(x,y),
			stair: (x,y) => !!ds.stairAt(x,y),
			base: (x,y) => ds.districtAt(x,y).edge,
			flat: (x,y) => ds.flatAt(x,y),
			up: (x,y) => -1,
		};
		let f = {
			feet: (x,y) => { let c = cell(x,y); return U*c.floor + ( c.stairUp !== undefined ? along( x%U, y%U, c.stairUp ) + 1 : 0 ); },
			stair: (x,y) => cell(x,y).stairUp !== undefined,
			base: (x,y) => U*cell(x,y).floor,
			up: (x,y) => { let c = cell(x,y); return c.stairUp === undefined ? -1 : c.stairUp; },
		};
		f.flat = (x,y) => f.stair(x,y) ? null : f.feet(x,y);
		return f;
	};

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
	// inside: a furnished room's, whose features may lift the floor (a dais: inside.lifted).
	let canStep = (inside,ax,ay,bx,by,dir) => {
		let floor = inside.floor, lift = inside.lifted;
		if( Math.abs( floor.feet(bx,by) + (lift[ck(bx,by)] || 0) - floor.feet(ax,ay) - (lift[ck(ax,ay)] || 0) ) > 1 ) return false;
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
				floor: floorOfCells( plan.at, plan.districts ),	// its floor in blocks
				line: [],		// the walked path, block by block, from the way in to each other door
				path: {},		// block key → true: the protected path, the line and a block either side of it
				roles: {},		// rk → role: what a feature made of a block column at a height
				walls: {},		// fk → feature: the wall faces wall sites took
				blocked: {},	// block key → true: where the walk can't go
				lifted: {},		// block key → blocks: how far a feature lifts the floor there (a dais)
				taken: [],		// { feature, sites }
				dropped: [],	// { feature, why }
			};
			let floor = inside.floor;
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
			let d0 = inside.doors[0];
			for( let i=0 ; i<inside.doors.length ; ++i ) {
				let d = inside.doors[i];
				let line = i == 0 ? [ [d0.ix,d0.iy] ] : this.walk( room, [d0.ix,d0.iy], [d.ix,d.iy], {}, siteCost );
				if( !line ) throw new Error( 'Room '+room.id+': no walk from its door to '+d0.hall+' to its door to '+d.hall+' ('+plan.text+')' );
				for( let b of line ) inside.line.push( b );
			}
			for( let [x,y] of inside.line ) for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) if( o.has(x+dx,y+dy) ) inside.path[ck(x+dx,y+dy)] = true;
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
			// a site across two districts stands on each, as one across two cells did), not another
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
					if( (feature.blocks || feature.lifts) && landings[k] ) return false;
				}
				for( let [x,y,w] of wallsOf(s) ) {
					if( (onFloor(x,y,s.z) && doorFaces[ck(x,y)+'|'+w]) || inside.walls[fk(x,y,w,s.z)] ) return false;
					if( onFloor(x,y,s.z) && inside.path[ck(x,y)] && !feature.onPath ) return false;
					// Standing on a dais, a niche is as high as a balcony's floor above it: not both.
					if( inside.roles[rk(x,y,s.z)] && inside.walls[fk(x,y,w,s.z+U)] ) return false;
					if( feature.doorGap ) {
						// Never within a door's own wall cell either side of it: a niche there breaks
						// into the hall crossing the rock band.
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
						if( feature.lifts ) inside.lifted[ck(x,y)] = feature.lifts;
					}
					for( let [x,y,w] of wallsOf(s) ) inside.walls[fk(x,y,w,s.z)] = name;
				}
			};
			let unapply = (option) => {
				for( let s of option ) {
					for( let [x,y] of s.blocks ) {
						delete inside.roles[rk(x,y,s.z)];
						delete inside.blocked[ck(x,y)];
						delete inside.lifted[ck(x,y)];
					}
					for( let [x,y,w] of wallsOf(s) ) delete inside.walls[fk(x,y,w,s.z)];
				}
			};
			let near = (x,y,blocks,r) => blocks.some( ([a,b]) => Math.abs(a-x) <= r && Math.abs(b-y) <= r );
			let place = (name,defining) => {
				let feature = RoomFeatures[name];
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
		Interiors: Interiors,
	}
});
