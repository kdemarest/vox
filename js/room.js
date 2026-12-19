Module.add('room',function() {

	// Rooms: the third layer of the dungeon generator (design.md, 3. Rooms). A room is built from
	// plugins: a shape makes its outline, floor and dais; features lay themselves out in it, each
	// arrangement rated; a ceiling tops it.
	//
	// Two stages, in two places:
	//   planRoom( beat, theme, rand, doors )	before the layout places a room: picks its shape,
	//		recipe, ceiling and features from the theme, then grows the shape until it can hold
	//		them, its doors and its height. Returns the room's plan, in the room's own frame.
	//   new Interiors( layout ).build()		after the layout: in each placed room, routes the path
	//		between its doors, then places each feature by its best layout, checking the walk.
	//
	// A room's own frame: x across, y deep, in blocks. Its entry door is on the south wall (y = 0,
	// facing -y); its spine runs north from there toward its focus. The layout turns the frame to fit
	// the world. All of it is in blocks (design.md, Rooms in blocks): its outline, its floor's height
	// at each block column, its features; a rhythm is something a layout chooses (columns every 4).
	//
	// Desirability, not rules (Ken, 4 Dec 2026): where a door or a feature could go is rated, never
	// refused but where it can't be. Door spots stand wherever a doorway fits (rateSpots); a feature's
	// layouts are whole arrangements (columns in rows at a spacing and an inset; pilasters at a rhythm
	// or behind the columns), each rated, and placing one re-rates the next (Feature layouts, below).
	//
	// Sites are what a layout is made of, each with a type and tags: the block columns it takes
	// (blocks), the wall faces it dresses (faces, [x,y,dir]) and its height over the floor (z). A
	// tag 'mirror:<n>' joins the sites either side of a line of the spine that stand or go together;
	// 'focus' marks the dais and the niche behind it. Sites that share a block exclude each other,
	// but for a site tagged 'over:<role>', which may stand on blocks a feature made that (a niche in
	// the wall behind a dais).
	//
	// Wall sites take faces: pilasters (a block before the wall, and its face), burial niches (a
	// shelf for the dead one block deep in the wall, a block above the floor: design.md, Sites), and
	// an ossuary's skulls (each wall's middle, each corner). A niche eats a block of the rock band
	// round the room, leaving two between it and the next space, and the seal needs one; but beside a
	// door the hall crosses that band, so no niche stands within 2 blocks of a doorway's lips on its
	// wall (doorGap).

	let Story = 3;	// blocks a story up: a terrace, a balcony's floor (the layout's levels, js/bluLayout.js)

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
	// How strong a light is (design.md, 5. Dressing): candles on the floor, a small or a large oil
	// font on the wall, a bowl of oil standing on the floor (js/oilLights.js). js/carve.js makes each
	// its block, the theme's palette says which (a cave's glowing mushrooms and vents, a cistern's gas lamps).
	let Light = { faint: 1, dim: 2, lit: 3, blaze: 4 };
	let LightName = [ null, 'faint', 'dim', 'lit', 'blaze' ];
	// A theme's mood (Ken, 29 Nov 2026: does the theme talk about bright and gloomy?) sets how
	// strong its ordinary lights are, in room corners and along halls. Lights with a purpose stand
	// out from that: the way out a step stronger, the focus a blaze; the way in gets none.
	let LightMoods = { gloomy: Light.faint, dim: Light.dim, bright: Light.lit };

	// Each theme's rooms (Ken, 30 Nov 2026: crypt, sewer, cistern, cave with chambers; 2 Dec 2026:
	// "make Mines (a new theme) have timber regularly. mines count as worked."), and what a
	// room's purpose (js/story.js, StoryPlans purposes; its part, room, in the one Purposes table,
	// js/purposes.js, made each theme's purposes below) changes in its program:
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
			// Gloomy: candles in the corners, bowls of oil at the focus, the way on lit by small fonts.
			// hallEvery: a light every so many units of hall, by its role; spurs are dimmer.
			// out: in a dilapidated dungeon, % of lights gone out: plain ones, and those with a purpose
			// (the way on, the focus).
			// hallLeast: a hall this many blocks long or more that its hallEvery gave no light gets one (js/hall.js, dressIt).
			// spacing: once every light is laid, a light within this many blocks of a stronger one, or of one as strong
			// kept first, is taken away (js/finish.js, the step 'light spacing'; Ken, 16 Dec 2026).
			lighting: { mood: 'gloomy', hallEvery: { main: 3, spur: 4 }, hallLeast: 6, spacing: 3, out: { plain: 50, purpose: 25 } },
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
			slack: [0,6],	// blocks of growth added at random once a room fits all it must hold, unless its role says
			low: { spurEnd: 40, E: 35, M: 25, R: 20 },
		},
		// Brick tunnels, a channel of foul water down every hall; pools in the chambers.
		sewer: {
			name: 'sewer',
			lighting: { mood: 'dim', hallEvery: { main: 4, spur: 5 }, hallLeast: 6, spacing: 3, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [6,6], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { barrel: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 4, min: [6,6], shapes: { rectangle: 1 }, recipes: null, ceilings: { barrel: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 40 } },
				E:			{ wall: 6, min: [9,9], shapes: { rectangle: 2, cross: 2, T: 2 }, recipes: { straight: 3, overlook: 1 }, ceilings: { barrel: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 40 } },
				M:			{ wall: 6, min: [9,12], shapes: { rectangle: 2, cross: 1, T: 1, gallery: 1 }, recipes: { straight: 2, overlook: 1 }, ceilings: { barrel: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 40 } },
				R:			{ wall: 6, min: [9,9], shapes: { rectangle: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: [], optional: ['dais','pilasters'] },
				H:			{ wall: 8, min: [15,18], shapes: { rectangle: 2, gallery: 1, cross: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: ['dais'], optional: ['columns','pool','pilasters'], chance: { columns: 40 } },
			},
			slack: [0,6],
			low: { spurEnd: 50, E: 40, M: 30, R: 25 },	// sewers run low
		},
		// A flooded cistern: pillared halls over still water, lit green.
		cistern: {
			name: 'cistern',
			lighting: { mood: 'dim', hallEvery: { main: 3, spur: 4 }, hallLeast: 6, spacing: 3, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [6,6], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { barrel: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 5, min: [6,6], shapes: { rectangle: 2, round: 1 }, recipes: null, ceilings: { barrel: 1, dome: 1 }, defining: [], optional: ['pool','pilasters'], chance: { pool: 50 } },
				E:			{ wall: 6, min: [9,9], shapes: { rectangle: 2, round: 1, gallery: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { barrel: 2, dome: 1 }, defining: [], optional: ['columns','pool','pilasters'], chance: { columns: 60, pool: 70 } },
				M:			{ wall: 8, min: [9,12], shapes: { rectangle: 2, gallery: 2, round: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { barrel: 2, dome: 1 }, defining: [], optional: ['columns','pool','pilasters'], chance: { columns: 60, pool: 70 } },
				R:			{ wall: 6, min: [9,9], shapes: { rectangle: 1, round: 1 }, recipes: { straight: 1 }, ceilings: { barrel: 1, dome: 1 }, defining: [], optional: ['dais','pool','pilasters'], chance: { pool: 50 } },
				H:			{ wall: 8, min: [15,18], shapes: { rectangle: 2, gallery: 2 }, recipes: { straight: 1 }, ceilings: { barrel: 1 }, defining: ['dais'], optional: ['columns','pool','pilasters'], chance: { columns: 80 } },
			},
			slack: [0,6],
			low: { spurEnd: 30, E: 25, M: 15, R: 15 },	// a cistern's halls are tall
		},
		// Caves: chambers of rough rock, never square, with stalagmites, pools and chasms.
		cave: {
			name: 'cave',
			lighting: { mood: 'gloomy', hallEvery: { main: 4, spur: 5 }, hallLeast: 6, spacing: 3, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [9,9], slack: [0,0], shapes: { cavern: 1 }, recipes: null, ceilings: { dome: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 5, min: [9,9], shapes: { cavern: 1 }, recipes: null, ceilings: { dome: 1 }, defining: [], optional: ['columns','pool'], chance: { columns: 50, pool: 30 } },
				E:			{ wall: 6, min: [12,12], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: [], optional: ['columns','pool','chasm'], chance: { columns: 60, pool: 30, chasm: 15 } },
				M:			{ wall: 6, min: [12,15], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: [], optional: ['columns','chasm','pool'], chance: { columns: 60, chasm: 25, pool: 30 } },
				R:			{ wall: 6, min: [12,12], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: [], optional: ['dais','columns'], chance: { columns: 50 } },
				H:			{ wall: 8, min: [18,18], shapes: { cavern: 1 }, recipes: { straight: 1 }, ceilings: { dome: 1 }, defining: ['dais'], optional: ['columns','chasm','pool'], chance: { columns: 70, chasm: 35, pool: 30 } },
			},
			slack: [0,6],
			low: { spurEnd: 50, E: 35, M: 25, R: 20 },	// a crawl of a cave
		},
		// Mines (Ken, 2 Dec 2026: "make Mines (a new theme) have timber regularly. mines count as
		// worked."): square-cut chambers of rough rock under flat roofs, shored with timber: posts
		// against the walls (pilasters, drawn as timber: js/carve.js, CarvePalettes.mines) in most
		// rooms, timber pillars (columns) in the big ones. Lanterns, a little brighter than a cave.
		deephall: {	// the Deep Halls since 10 Dec 2026 (the old mines: js/story.js, StoryPlans.deephall)
			name: 'deephall',
			lighting: { mood: 'dim', hallEvery: { main: 4, spur: 5 }, hallLeast: 6, spacing: 3, out: { plain: 50, purpose: 25 } },
			rooms: {
				entry:		{ wall: 4, min: [6,6], slack: [0,0], shapes: { rectangle: 1 }, recipes: null, ceilings: { flat: 1 }, defining: [], optional: [] },
				spurEnd:	{ wall: 4, min: [6,6], shapes: { rectangle: 3, L: 1 }, recipes: null, ceilings: { flat: 1 }, defining: [], optional: ['pilasters','pool'], chance: { pilasters: 80, pool: 15 } },
				E:			{ wall: 6, min: [9,9], shapes: { rectangle: 4, L: 2, T: 1, cross: 1 }, recipes: { straight: 3, overlook: 1 }, ceilings: { flat: 1 }, defining: [], optional: ['pilasters','columns','chasm'], chance: { pilasters: 80, columns: 30, chasm: 10 } },
				M:			{ wall: 6, min: [9,12], shapes: { rectangle: 3, L: 2, T: 1, cross: 1 }, recipes: { straight: 2, overlook: 1 }, ceilings: { flat: 1 }, defining: [], optional: ['balcony','pilasters','columns','chasm'], chance: { pilasters: 80, columns: 40, chasm: 20 } },
				R:			{ wall: 6, min: [9,9], shapes: { rectangle: 1 }, recipes: { straight: 1 }, ceilings: { flat: 1 }, defining: [], optional: ['dais','pilasters'], chance: { pilasters: 80 } },
				H:			{ wall: 8, min: [15,18], shapes: { rectangle: 3, T: 1, cross: 1 }, recipes: { straight: 1 }, ceilings: { flat: 1 }, defining: ['dais'], optional: ['columns','balcony','chasm','pilasters'], chance: { columns: 60, chasm: 30, pilasters: 80 } },
			},
			slack: [0,6],
			low: { spurEnd: 50, E: 40, M: 30, R: 25 },	// mines are cut no higher than they must be
		},
	};
	// Each theme's purposes (shapes, features and lights by what a room is for) are the area's Purposes table's
	// (js/tables.js), seen through the theme's recipe (StoryPlans purposes): Styles.roomTheme puts them on the
	// theme an area plans its rooms by, so RoomThemes holds none.
	for( let name in RoomThemes ) if( RoomThemes[name].name != name ) throw new Error( 'RoomThemes.'+name+'.name is '+RoomThemes[name].name+' (js/room.js)' );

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
			cap: (x,y) => { at(x,y); return null; },	// no placed districts: its floor's own block (districtFloor's)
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
	// The dais against the far wall (y = yb), centred on cx, sized to the room (Ken, 4 Dec 2026):
	// about a quarter of the floor's width there, 3 to 7 blocks, odd when centred on a block and even
	// between two (so never under 4 then), 3 deep or 4 when 6 or wider; the widest of those inside the
	// outline, or null.
	let farDais = (plan,cx,yb) => {
		let o = plan.outline, lo = Math.floor(cx), hi = Math.ceil(cx);
		while( o.has(lo-1,yb) ) --lo;
		while( o.has(hi+1,yb) ) ++hi;
		let par = Number.isInteger(cx) ? 1 : 0;
		for( let wd = Math.min( 7, Math.max( 3, Math.round( (hi-lo+1)/4 ) ) ) ; wd >= 3 ; --wd ) {
			if( wd % 2 != par ) continue;
			let dd = wd >= 6 ? 4 : 3, x0 = Math.ceil( cx - (wd-1)/2 ), blocks = box( x0, yb-dd+1, x0+wd-1, yb );
			if( blocks.every( b => o.has(...b) ) ) return blocks;
		}
		return null;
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

	// Door spots, from the wall's runs: a doorway 3 wide, its middle block (bx, by) in the wall's row
	// just past the floor, the floor's block inside it (ix, iy), along a run that holds all three:
	// every place one fits (Ken, 4 Dec 2026: rated, "only outright denied if impossible"; rateSpots). A spot in a notch (the room
	// within 3 blocks out from the wall and 2 to either side, where its hall would run along the room's
	// own wall) is rated down and kept off the main path (notch: Ken, 5 Dec 2026, "the notch rule could
	// be leaner and merely marked undesirable"; js/bluLayout.js then lays a spur from it only where its
	// hall clears the room). Denied: one onto a dais with under 2 blocks of it to land on. Each keeps where it stands on its run
	// (run, m) for its rating.
	let doorSpots = (plan,runs) => {
		let o = plan.outline, spots = [];
		let dais = new Set( (plan.dais || []).map( b => ck(...b) ) );
		for( let r of runs ) {
			let n = r.blocks.length, d = r.d, C = Compass[d], P = Compass[(d+1)%4];
			if( n < 3 ) continue;
			let m0 = 1, m1 = n-2;	// a doorway needs only its own 3 blocks of the wall
			for( let m=m0 ; m<=m1 ; ++m ) {
				let [ix,iy] = r.blocks[m];
				let notch = false;
				for( let k=1 ; k<=3 && !notch ; ++k ) for( let j=-2 ; j<=2 && !notch ; ++j ) notch = o.has( ix + k*C.x + j*P.x, iy + k*C.y + j*P.y );
				let onDais = dais.has( ck(ix,iy) ), land = 0;
				while( onDais && dais.has( ck( ix-land*C.x, iy-land*C.y ) ) ) ++land;
				if( onDais && land < 2 ) continue;	// (no dais yet is under 3 deep; one that was could grow to take it)
				spots.push( { ix: ix, iy: iy, bx: ix+C.x, by: iy+C.y, dir: d, feet: r.feet, onDais: onDais, notch: notch, run: r, m: m } );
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
	//     what is placed that a door minds, the dais, the floor's stairs and the stubs' doorways (none for a door onto the
	//     dais: onDais, which js/bluLayout.js weighs by its kind).
	//   view: what a way in through it shows: the focus straight ahead (its dais), as strongly as the
	//     room has one (focus: 1 a dais it is defined by, 0.5 one it wants, 0 none), else the room's
	//     length before it; +0.5 from up on a floor above the room's.
	// Done again whenever the plan places something a door minds (finishPlan, once its dais is in).
	let DoorWeights = { centre: 2, corner: 1.5, feature: 1.5, purpose: 1.5, stubWall: 1, notch: 2 };	// notch: off a spot in a notch (doorSpots)	// stubWall: off a way in's or out's worth on a wall with a stub (js/bluLayout.js, doorWorth)
	let near01 = (gap) => gap <= 0 ? -1 : gap == 1 ? -0.5 : 0;
	let clamp1 = (v) => Math.max( -1, Math.min( 1, v ) );
	let rateSpots = (plan,program) => {
		let o = plan.outline, f = plan.floor;
		let minded = ( plan.dais || [] ).concat( blocksOf(o).filter( ([x,y]) => f.stair(x,y) ), ( plan.stubs || [] ).map( st => [st.ix,st.iy] ) );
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
			s.at = DoorWeights.centre*centre + DoorWeights.corner*corner + DoorWeights.feature*feature - ( s.notch ? DoorWeights.notch : 0 );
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

	// Finishes a plan: builds its dais into its floor when the room has one
	// (dais: the blocks of the shape's dais site; the room's plan fixes it, as the focus: plan.dais),
	// adds the wall's sites, finds the door spots (those on the dais's wall stand a block up with
	// it), places its stubs (placeStubs: the spots they rule out go) and rates the spots (rateSpots),
	// and names the sites.
	let finishPlan = (plan,program,dais) => {
		if( dais ) {
			plan.dais = dais;
			plan.floor = raised( plan.floor, dais );
			plan.sites.push( site( 'dais', ['focus'], dais ) );
		}
		plan.runs = wallRuns( plan );
		plan.spots = doorSpots( plan, plan.runs );
		placeStubs( plan, program );
		rateSpots( plan, program );
		plan.sites.forEach( (s,i) => s.id = s.type+i );
		return plan;
	};

	// Mirrors a plan across x (an L becomes a J): outline, floor, dais, stubs, sites, spots, spine and vaults.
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
		}
		if( plan.dais ) plan.dais = plan.dais.map( ([x,y]) => [fx(x),y] );
		for( let st of plan.stubs ) {
			Object.assign( st, { ix: fx(st.ix), d: fd(st.d), blocks: st.blocks.map( ([x,y]) => [fx(x),y] ), door: st.door.map( ([x,y]) => [fx(x),y] ), inner: [ fx(st.inner[0]), st.inner[1] ] } );
			if( st.edge ) st.edge = st.edge.map( ([x,y]) => [fx(x),y] );
			if( st.front ) st.front = st.front.map( ([x,y]) => [fx(x),y] );
			st.inside = boxOf( st.blocks ); st.box = boxOf( st.blocks.concat( st.front || st.door ) );
		}
		plan.spine = plan.spine.map( ([x0,y0,x1,y1]) => [fx(x0),y0,fx(x1),y1] );
		plan.vaults = plan.vaults.map( ([x0,y0,x1,y1,half]) => [fx(x0),y0,fx(x1),y1,half] );
		if( plan.columns.kind == 'scatter' ) plan.columns = Object.assign( {}, plan.columns, { mid: fx(plan.columns.mid) } );
		if( plan.columns.kind == 'ring' ) plan.columns = Object.assign( {}, plan.columns, { cx: fx(plan.columns.cx) } );
		plan.runs = wallRuns( plan );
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
		// Lengthening keeps it a little longer than wide (3 blocks: a proportion, not a unit).
		grow: (s,why) => why=='height'
			? ( s.w <= s.d ? { w: s.w+1, d: s.d } : { w: s.w, d: s.d+1 } )
			: ( s.d < s.w+3 ? { w: s.w, d: s.d+1 } : { w: s.w+1, d: s.d } ),
		span:  (s) => Math.min(s.w,s.d),
		short: (s) => Math.min(s.w,s.d),
		text:  (s) => s.w+'×'+s.d,
		plan(s,program) {
			let {w,d} = s, cx = (w-1)/2;
			let o = new Outline( w, d, () => true );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[cx, 0, cx, d-1]], columns: { kind: 'rows' },
				// A vault runs the length of the room, across its short span.
				vaults: d >= w ? [[cx, -0.5, cx, d-0.5, w/2]] : [[-0.5, (d-1)/2, w-0.5, (d-1)/2, d/2]] };
			let wants = (f) => program.features.includes(f);
			if( program.recipe == 'overlook' ) {
				// A terrace across the entry end, a story up, looking over the room below (Ken, 30 Nov
				// 2026: a balcony over a lower room): about a quarter of the room deep, 3 to 6 blocks, its
				// stair 3 wide down the spine, a block a step; the floor below at least 4 deep past it.
				let t = Math.max( 3, Math.min( 6, Math.floor( d/4 ) ) ), sx = Math.floor( (w-3)/2 );
				if( d < t + Story + 4 || w < 5 ) return { problem: 'size' };
				plan.floor = floorOf( o, (x,y) => y < t ? Story : 0, (x,y) => x >= sx && x < sx+3 && y >= t && y < t+Story ? { feet: t+Story-y, up: 2 } : null );
			}
			let dais = wants('dais') ? farDais( plan, cx, d-1 ) : null;
			if( wants('dais') && !dais ) return { problem: 'dais' };
			return finishPlan( plan, program, dais );
		},
	};

	// An L: an arm north from the entry, then an arm east to the way out. a is the first arm's
	// width, b the second's; w and d the whole. Mirrored, it's a J. Each arm reaches at least 3
	// blocks past the other, room for a doorway.
	RoomShapes.L = {
		name: 'L',
		recipes: ['straight'],
		start: (min) => { let a = Math.max( 5, Math.round( min[0]/2 ) ); return { a: a, b: a, w: Math.max( min[0], a+5 ), d: Math.max( min[1], a+5 ) }; },
		grow: (s,why) => why=='height'
			? { a: s.a+1, b: s.b+1, w: s.w+1, d: s.d+1 }
			: ( s.d <= s.w ? Object.assign( {}, s, { d: s.d+1 } ) : Object.assign( {}, s, { w: s.w+1 } ) ),
		span:  (s) => Math.min(s.a,s.b),
		short: (s) => Math.min(s.a,s.b),
		text:  (s) => s.w+'×'+s.d+' (arms '+s.a+', '+s.b+')',
		plan(s,program) {
			let {a,b,w,d} = s;
			if( w < a+3 || d < b+3 ) return { problem: 'size' };
			let sx = (a-1)/2, sy = d-1-(b-1)/2;	// the spine: up the first arm, along the second
			let o = new Outline( w, d, (x,y) => x < a || y >= d-b );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[sx,0,sx,sy],[sx,sy,w-1,sy]], columns: { kind: 'rows' },
				// A vault down each arm, crossing where they meet.
				vaults: [[sx,-0.5,sx,d-0.5,a/2],[-0.5,sy,w-0.5,sy,b/2]] };
			// The focus: the dais in the outer corner, ahead of the player coming up the first arm.
			let wants = (f) => program.features.includes(f);
			let dais = wants('dais') ? farDais( plan, sx, d-1 ) : null;
			if( wants('dais') && !dais ) return { problem: 'dais' };
			return finishPlan( plan, program, dais );
		},
	};

	// A round room (Ken, 4 Dec 2026: the octagon as a true circle), under a dome; the shrine's shape.
	// n across, odd. Its columns stand in a ring round the middle; the dais north.
	RoomShapes.round = {
		name: 'round',
		recipes: ['straight'],
		start: (min) => { let n = Math.max(7, min[0], min[1]); return { n: n%2 ? n : n+1 }; },
		grow:  (s,why) => ({ n: s.n+2 }),
		coarse: true,
		span:  (s) => s.n,
		short: (s) => s.n,
		text:  (s) => s.n+'×'+s.n,
		plan(s,program) {
			let n = s.n, c = (n-1)/2, r2 = (n/2)*(n/2);
			let o = new Outline( n, n, (x,y) => (x-c)*(x-c) + (y-c)*(y-c) <= r2 );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[c,0,c,n-1]], vaults: [[c,c,c,c,n/2]], columns: { kind: 'ring', cx: c, cy: c, half: n/2 } };
			let wants = (f) => program.features.includes(f);
			let dais = wants('dais') ? farDais( plan, c, n-1 ) : null;
			if( wants('dais') && !dais ) return { problem: 'dais' };
			return finishPlan( plan, program, dais );
		},
	};

	// A cross: four arms a wide and k long round a square crossing, two barrels crossing over it.
	RoomShapes.cross = {
		name: 'cross',
		recipes: ['straight'],
		start: (min) => { let m = Math.max(min[0],min[1]), a = Math.max( 5, Math.round( m/2.5 ) ); a += a % 2 ? 0 : 1; return { a: a, k: Math.max( 3, Math.ceil( (m-a)/2 ) ) }; },
		grow:  (s,why) => why=='height' ? { a: s.a+2, k: s.k } : { a: s.a, k: s.k+1 },
		coarse: true,
		span:  (s) => s.a,
		short: (s) => s.a,
		text:  (s) => (s.a+2*s.k)+'×'+(s.a+2*s.k)+' (arms '+s.a+' wide)',
		plan(s,program) {
			let {a,k} = s, w = a+2*k, c = k+(a-1)/2;
			let o = new Outline( w, w, (x,y) => (x >= k && x < k+a) || (y >= k && y < k+a) );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[c,0,c,w-1]], vaults: [[c,-0.5,c,w-0.5,a/2],[-0.5,c,w-0.5,c,a/2]], columns: { kind: 'ring', cx: c, cy: c, half: a/2 } };
			let wants = (f) => program.features.includes(f);
			let dais = wants('dais') ? farDais( plan, c, w-1 ) : null;
			if( wants('dais') && !dais ) return { problem: 'dais' };
			return finishPlan( plan, program, dais );
		},
	};

	// A T: a stem a wide and st long north from the entry into a crossbar a deep and a+2k wide;
	// the dais faces the stem from the bar's far wall.
	RoomShapes.T = {
		name: 'T',
		recipes: ['straight'],
		start: (min) => { let a = Math.max( 5, Math.round( min[0]/2.5 ) ); return { a: a, k: Math.max( 2, Math.round( a/3 ) ), st: Math.max( 3, min[1]-a ) }; },
		grow:  (s,why) => why=='height' ? { a: s.a+2, k: s.k, st: s.st } : s.st <= s.k ? { a: s.a, k: s.k, st: s.st+1 } : { a: s.a, k: s.k+1, st: s.st },
		span:  (s) => s.a,
		short: (s) => s.a,
		text:  (s) => (s.a+2*s.k)+'×'+(s.st+s.a)+' (stem '+s.st+' long, '+s.a+' wide)',
		plan(s,program) {
			let {a,k,st} = s, w = a+2*k, d = st+a, c = k+(a-1)/2, r = st+(a-1)/2;
			let o = new Outline( w, d, (x,y) => y >= st || (x >= k && x < k+a) );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[c,0,c,d-1]], vaults: [[c,-0.5,c,r,a/2],[-0.5,r,w-0.5,r,a/2]], columns: { kind: 'rows' } };
			let wants = (f) => program.features.includes(f);
			let dais = wants('dais') ? farDais( plan, c, d-1 ) : null;
			if( wants('dais') && !dais ) return { problem: 'dais' };
			return finishPlan( plan, program, dais );
		},
	};

	// A gallery: long and pillared, a nave between two rows of columns and an aisle outside each,
	// a barrel down its length, twice as long as wide. Its columns are what it is (defining),
	// wherever it's chosen.
	RoomShapes.gallery = {
		name: 'gallery',
		recipes: ['straight'],
		defining: ['columns'],
		start: (min) => { let w = Math.max( 9, min[0] ); return { w: w, d: Math.max( min[1], 2*w ) }; },
		grow:  (s,why) => why=='height' ? { w: s.w+2, d: Math.max( s.d, 2*(s.w+2) ) } : { w: s.w, d: s.d+1 },
		span:  (s) => s.w,
		short: (s) => s.w,
		text:  (s) => s.w+'×'+s.d,
		plan(s,program) {
			let {w,d} = s, c = (w-1)/2;
			let o = new Outline( w, d, () => true );
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[c,0,c,d-1]], vaults: [[c,-0.5,c,d-0.5,w/2]], columns: { kind: 'rows' } };
			let wants = (f) => program.features.includes(f);
			let dais = wants('dais') ? farDais( plan, c, d-1 ) : null;
			if( wants('dais') && !dais ) return { problem: 'dais' };
			return finishPlan( plan, program, dais );
		},
	};

	// A cavern: never square; an oval with a ragged edge (smooth noise from program.seed), always
	// open 5 blocks wide down the middle from the way in to the far end, under a dome. Stalagmites
	// (columns, each alone) stand here and there off the middle; a rock outcrop at the far end is
	// its dais.
	RoomShapes.cavern = {
		name: 'cavern',
		natural: true,		// a natural room (js/carve.js, CarvePalettes: natural)
		recipes: ['straight'],
		start: (min) => ({ w: Math.max(7,min[0]), d: Math.max(7,min[1]) }),
		grow:  (s,why) => why=='height'
			? ( s.w <= s.d ? { w: s.w+1, d: s.d } : { w: s.w, d: s.d+1 } )
			: ( s.d < s.w+3 ? { w: s.w, d: s.d+1 } : { w: s.w+1, d: s.d } ),
		span:  (s) => Math.min(s.w,s.d),
		short: (s) => Math.min(s.w,s.d) - 3,	// its ragged edge takes up to a block and a half a side
		text:  (s) => s.w+'×'+s.d+' (ragged)',
		plan(s,program) {
			let {w,d} = s, sx = Math.floor((w-1)/2), cx = (w-1)/2, cy = (d-1)/2;
			if( !Number.isInteger(program.seed) ) throw new Error( 'RoomShapes.cavern: the program has no seed for its edge (planRoom, js/room.js)' );
			let keep = new Uint8Array( w*d );
			for( let x=0 ; x<w ; ++x ) for( let y=0 ; y<d ; ++y ) {
				let e = ((x+0.5-w/2)/(w/2))**2 + ((y+0.5-d/2)/(d/2))**2;
				if( Math.abs(x-sx) <= 2 || e <= 0.95 + 0.7*(noise01(program.seed,x,y,3)-0.5) ) keep[y*w+x] = 1;	// ragged on a 3-block lattice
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
			let plan = { outline: o, floor: flatFloor(o), sites: [], spine: [[sx,0,sx,d-1]], vaults: [[cx,cy,cx,cy,Math.min(w,d)/2]], columns: { kind: 'scatter', mid: sx, keep: 2, seed: program.seed } };
			let wants = (f) => program.features.includes(f);
			let dais = wants('dais') ? farDais( plan, sx, d-1 ) : null;
			if( wants('dais') && !dais ) return { problem: 'dais' };
			return finishPlan( plan, program, dais );
		},
	};

	// ---- Stubs (Ken, 4 Dec 2026: "stubs are little places that sit off of rooms but are connected
	// directly ... maybe 3x4 or most 3x6, and it typically contains functional parts of the crypt as
	// a whole: here's where bodies are dressed or here's where we store our linens or antiquities.
	// there can be just one, or many: pairs are frequent") ----
	// A stub is planned with its room (the layout keeps rock round it as round the room: RoomOffer's
	// spaceRects, js/bluLayout.js). Ken, 4 Dec 2026, on its shape: "the stub algorithm itself can
	// determine whether there's enough space to be at least three wide, and check whether they are
	// permitted to extend to their left and right and go some amount deep that is less than or
	// equal to their width"; "the stub can grow along the wall, until it takes up all but the last
	// wall block". So: w (3 up to its run's length but a block) along a run of the
	// room's wall, behind the wall's row, 3 to 5 deep but never deeper than wide; its floor the
	// room's there (the dais's, off the dais), its ceiling 3 or 4 up. Its join (Ken: "a door type
	// for stubs"): half the time wholly open to the room (a "garage"), else half a regular doorway
	// (doorposts and lintel, and a plain door in half of those), else a bare doorway 1 to 3 wide.
	// Every place one fits is rated: beside the dais best, centred on its wall, on a side wall of
	// the room's length (where its ways in and out are not, mostly; the layout rates a way in or out
	// on its wall lower: doorWorth), near the width drawn for its wall, and ruling out few door
	// spots. Half the time a pair is wanted: two on one wall, mirrored about its middle (one alone
	// if only one can be made); and now and then its mirror across the room (StubMirrorPct). The
	// door spots a stub rules out go: a doorway on its front, or a hall going straight out within
	// StubGap of it.
	// { kind, form: 'floor' (or 'ledge', below), ix, iy: the floor block before its front's middle,
	// d: the room's wall it opens through; front: its blocks in the wall's row; door: those open (all,
	// for 'open'); blocks: its inside; inner: the block in it one stands on; w, l: across and deep;
	// join: 'open', 'framed' or 'bare'; hung: a plain door in a framed doorway; ceil }.
	let StubPairPct = 50;	// % of a stub's placings that want a pair on its wall
	let StubMirrorPct = 30;	// % that bring its mirror across the room, where one fits
	let LedgeBalconyPct = 50;	// % of ledges that are balconies, where the room is high enough for one
	let StubGap = 1;	// as js/bluLayout.js's StubWall: rock between a stub and its own room's halls
	// A purpose's stubs (RoomThemes purposes: stubs { n: [least, most], kinds: { kind: weight } }),
	// drawn: { n, least, kinds }, or none. It has n (Ken, 4 Dec 2026, d1: planned with the room,
	// which grows till they fit: lacks); least is the fewest its purpose allows.
	let StubChance = 35;	// % of rooms with stubs past their purpose's least (stubsOf)
	let stubsOf = (spec,rand,theme,beat) => {
		if( !spec ) return { n: 0, least: 0, kinds: {} };
		if( !Array.isArray(spec.n) || !spec.kinds || !Object.keys(spec.kinds).length ) throw new Error( 'RoomThemes.'+theme.name+'.purposes.'+beat.purpose+'.stubs must be { n: [least, most], kinds: { kind: weight } } (js/room.js, stubsOf)' );
		// Occasional, not everywhere (Ken, 5 Dec 2026): a room has more than its purpose's least only StubChance% of the time.
		let n = rand.chance100( StubChance ) ? rand.intRange( Math.max( 1, spec.n[0] ), spec.n[1]+1 ) : spec.n[0];
		return { n, least: spec.n[0], kinds: spec.kinds };
	};
	let placeStubs = (plan,program) => {
		plan.stubs = [];
		for( let s of plan.spots ) s.stubWall = false;	// on a wall with a floor stub (doorWorth), set below
		let want = program.stubs.n, ledges = program.ledges;
		if( !want && !ledges ) return;
		let o = plan.outline, rand = new Random.PseudoGenerator(), cands = [], lcands = [], dais = daisSetOf(plan);
		rand.seed( program.seed + 17 );	// its own draws, so the room's others stay as they were
		// Every place one fits: along each run of the wall, all of it but a block at each end, w
		// across and 3 to 5 deep (no deeper than wide), its own wall (a block of rock) round it but its
		// front. Its wall's run's floor is level (wallRuns), so its whole front is too.
		let clearOf = ([x0,y0,x1,y1]) => { for( let x=x0-1 ; x<=x1+1 ; ++x ) for( let y=y0-1 ; y<=y1+1 ; ++y ) if( o.has(x,y) ) return false; return true; };
		let daisList = [...dais].map( k => k.split(',').map(Number) );
		// A side wall: one facing across the room's length (its spine's); 0 where it has none longer.
		let vert = 0, horiz = 0;
		for( let [x0,y0,x1,y1] of plan.spine ) { if( x0 == x1 ) vert += Math.abs(y1-y0); else if( y0 == y1 ) horiz += Math.abs(x1-x0); }
		let sideOf = (d) => vert == horiz ? 0 : ( vert > horiz ) == ( d % 2 == 1 ) ? 1 : -1;
		if( want ) plan.runs.forEach( (r,ri) => {
			let n = r.blocks.length, d = r.d, C = Compass[d];
			if( n < 4 || program.wall - r.feet < 3 ) return;	// a stub stands 3 high at least, under the room's ceiling
			let at = (m,k) => [ r.blocks[m][0] + k*C.x, r.blocks[m][1] + k*C.y ], mid = (n-1)/2;
			// The width it'd best be on this wall: often 3, now and then the whole wall but a block
			// (Ken: "that dimension may travel the entire length of the room, but often does not").
			let wish = 3 + Math.floor( Math.pow( rand.floatRange(0,1), 2 ) * (n-3) );
			for( let w=3 ; w<=n-1 ; ++w ) {
				let starts = [];
				for( let m0=0 ; m0+w-1<=n-1 ; ++m0 ) if( m0 > 0 || m0+w-1 < n-1 ) starts.push( m0 );	// all of its wall but a block at one end at least
				if( w > 6 ) starts = [...new Set( [ starts[0], starts[starts.length >> 1], starts[starts.length-1] ] )];	// a wide one: at either end or the middle
				for( let m0 of starts ) for( let dp=3 ; dp<=Math.min(5,w) ; ++dp ) {
					let inside = boxOf( [ at(m0,2), at(m0+w-1,1+dp) ] );
					if( !clearOf( inside ) ) continue;
					let front = [];
					for( let m=m0 ; m<m0+w ; ++m ) front.push( at(m,1) );
					let mc = m0 + ((w-1) >> 1), [ix,iy] = r.blocks[mc], g = Infinity;
					for( let [x,y] of daisList ) for( let m=m0 ; m<m0+w ; ++m ) g = Math.min( g, Math.max( Math.abs(x-r.blocks[m][0]), Math.abs(y-r.blocks[m][1]) ) );
					let byDais = g <= 1 ? 1 : g == 2 ? 0.5 : 0, centre = 1 - 2*Math.abs( m0+(w-1)/2 - mid )/Math.max( 1, mid );
					cands.push( { form: 'floor', ix, iy, d, inside, w, dp, front, m0, ri, run: r, m: mc, inner: at( mc, 2 + (dp >> 1) ),
						box: boxOf( [ [inside[0],inside[1]], [inside[2],inside[3]] ].concat( front ) ),
						rate: rateOf( [ [1.5, byDais], [1, centre], [0.75, sideOf(d)], [0.75, 1 - 2*Math.abs( w-wish )/Math.max( 1, n-4 )] ] ) } );
				}
			}
		} );
		// Ledges up the wall (Ken, 4 Dec 2026: "loggia and balconies are stubs"; as a hall's, js/hall.js
		// ledgeAt): set into the wall over the room's floor, wide (3 to 5) along a run of the room's
		// floor and deep (2 or 3) into the rock, the wall's row their front, their floor high (3 to 5)
		// over the room's, 3 open over it under the room's ceiling; up to it a ladder in a slot in the
		// wall at one end. A balcony's front edge stands a block out over the room's floor, 3 open
		// under it. Rated: on a long wall, about its middle, wider better; less what doors it rules out.
		let most = Math.min( 5, program.wall - 3 );	// the highest its floor may be
		if( ledges && most >= 3 ) for( let r of plan.runs ) {
			let n = r.blocks.length, d = r.d, C = Compass[d];
			if( n < 5 || r.feet != 0 ) continue;	// on the room's own floor (not the dais's, nor a terrace)
			let at = (m,k) => [ r.blocks[m][0] + k*C.x, r.blocks[m][1] + k*C.y ];
			for( let wide=3 ; wide<=5 ; ++wide ) for( let deep of [2,3] ) for( let side of [-1,1] ) for( let m0=1 ; m0+wide-1<=n-2 ; ++m0 ) {
				let ms = side < 0 ? m0-1 : m0+wide;	// its ladder's slot, at one end
				if( ms < 1 || ms > n-2 ) continue;
				let cells = [];
				for( let m=m0 ; m<m0+wide ; ++m ) for( let k=1 ; k<=deep ; ++k ) cells.push( at(m,k) );
				let back = boxOf( cells.filter( ([x,y]) => (x-r.blocks[m0][0])*C.x + (y-r.blocks[m0][1])*C.y >= 2 ) );
				if( !clearOf( back ) ) continue;	// rock round it but the room before it
				if( r.blocks.slice( Math.min(m0,ms), Math.max(m0+wide-1,ms)+1 ).some( b => dais.has( ck(...b) ) ) ) continue;
				let slot = at(ms,1), inside = boxOf( cells ), mid = (n-1)/2, mc = m0 + (wide-1)/2;
				lcands.push( { form: 'ledge', ix: r.blocks[ms][0], iy: r.blocks[ms][1], d, cells, inside, wide, deep, slot,
					edge: r.blocks.slice( m0, m0+wide ).map( b => [ b[0], b[1] ] ), door: [ slot ], box: boxOf( cells.concat( [slot] ) ),
					inner: at( Math.round(mc), 2 ), run: r, m: ms,
					rate: rateOf( [ [1, (n-7)/4], [1, 1 - 2*Math.abs(mc-mid)/Math.max(1,mid)], [0.5, wide-4] ] ) } );
			}
		}
		let boxBlocks = ([x0,y0,x1,y1]) => { let out = []; for( let x=x0 ; x<=x1 ; ++x ) for( let y=y0 ; y<=y1 ; ++y ) out.push( [x,y] ); return out; };
		let keyOf = (c) => c.box.join(',');
		let byKey = new Map( cands.concat( lcands ).map( c => [ keyOf(c), c ] ) );
		let onWall = new Map( cands.map( c => [ c.ri+'|'+c.m0+'|'+c.w+'|'+c.dp, c ] ) );
		let wallTwin = (c) => { let t = onWall.get( c.ri+'|'+(c.run.blocks.length - c.m0 - c.w)+'|'+c.w+'|'+c.dp ); return t && t != c ? t : null; };	// its mirror about its wall's middle
		let flips = plan.spine.filter( ([x0,y0,x1,y1]) => x0 == x1 ).map( ([x0]) => ([bx0,by0,bx1,by1]) => [ 2*x0-bx1, by0, 2*x0-bx0, by1 ].join(',') );
		// A door spot a box rules out: a doorway on its doorway, or a hall going straight out (a block
		// wider each side for a wide hall) within StubGap of it: some block of it within 2+StubGap
		// across the spot's way out and not behind its doorway's row.
		let reach = 2 + StubGap;
		let rules = ([x0,y0,x1,y1],s) => {
			let k = 1 - StubGap;	// how far out from the spot's floor block the strip starts
			if( s.dir == 0 ) return x0 <= s.ix+reach && x1 >= s.ix-reach && y1 >= s.iy+k;
			if( s.dir == 2 ) return x0 <= s.ix+reach && x1 >= s.ix-reach && y0 <= s.iy-k;
			if( s.dir == 1 ) return y0 <= s.iy+reach && y1 >= s.iy-reach && x1 >= s.ix+k;
			return y0 <= s.iy+reach && y1 >= s.iy-reach && x0 <= s.ix-k;
		};
		// Two stubs too near: their boxes under 2 apart (a block of rock between them at least).
		let clashes = (p,q) => Math.max( q[0]-p[2], p[0]-q[2], q[1]-p[3], p[1]-q[3] ) < 2;
		// The door spots it rules out, by their worth: a share of them all, and worst a way's last (its
		// room might need a way out there). A spot is worth less the nearer its wall's corner (a dais's
		// step in the wall no corner): its hall comes near the next wall's halls. And worth nothing if
		// a hall straight out of it would run along the room's own other wing (an L's inner corner):
		// within Gap of it ahead.
		let spots = plan.spots, face = (x,y,d) => o.has(x,y) && !o.has( x+Compass[d].x, y+Compass[d].y );
		let toCorner = (s) => { let P = Compass[(s.dir+1)%4], g = [1,-1].map( e => { let k = 0; while( k < 3 && face( s.ix+(k+1)*e*P.x, s.iy+(k+1)*e*P.y, s.dir ) ) ++k; return k; } ); return Math.min( ...g ); };
		let ahead = (s) => { let C = Compass[s.dir], P = Compass[(s.dir+1)%4]; for( let j=-4 ; j<=4 ; ++j ) for( let k=1 ; k<=7 ; ++k ) if( o.has( s.ix+j*P.x+k*C.x, s.iy+j*P.y+k*C.y ) ) return false; return true; };
		let worth = spots.map( s => ahead(s) ? [0.25, 0.25, 0.5, 1][ toCorner(s) ] : 0 );
		let total = worth.reduce( (t,w) => t+w, 0 ) || 1, alive = spots.map( () => true );
		for( let c of cands.concat( lcands ) ) { c.ruled = new Uint8Array( spots.length ); spots.forEach( (s,i) => { if( rules( c.box, s ) ) c.ruled[i] = 1; } ); }
		let cost = (c) => {
			let gone = 0, before = [0,0,0,0], after = [0,0,0,0];
			spots.forEach( (s,i) => {
				if( !alive[i] ) return;
				before[s.dir] = Math.max( before[s.dir], worth[i] );
				if( c.ruled[i] ) gone += worth[i]; else after[s.dir] = Math.max( after[s.dir], worth[i] );
			} );
			return 2*gone/total + 3*( before[0]+before[1]+before[2]+before[3] - after[0]-after[1]-after[2]-after[3] );
		};
		for( let c of cands.concat( lcands ) ) c.rate += rand.floatRange( 0, 0.5 );
		let take = (c,twin) => {
			if( c.form == 'ledge' ) {
				let balcony = most >= 4 && rand.chance100( LedgeBalconyPct ), high = rand.intRange( balcony ? 4 : 3, most+1 );
				plan.stubs.push( { kind: balcony ? 'balcony' : 'loggia', form: 'ledge', ix: c.ix, iy: c.iy, d: c.d, door: [ c.slot ], blocks: c.cells, inside: c.inside, inner: c.inner,
					w: c.wide, l: c.deep, join: 'ladder', high: high, ceil: 3, feet: c.run.feet, onDais: false, box: c.box, edge: balcony ? c.edge : [], twin: !!twin } );
				c.taken = true;
				spots.forEach( (s,i) => { if( c.ruled[i] ) alive[i] = false; } );
				return;
			}
			// Its join (Ken: "if(50%) keep it fully open to the room, else 50% a regular doorway, else a
			// bare doorway sans pillars").
			let join = rand.chance100(50) ? 'open' : rand.chance100(50) ? 'framed' : 'bare', door;
			if( join == 'open' ) door = c.front.slice();
			else if( join == 'framed' ) door = [ c.front[(c.w-1) >> 1] ];
			else { let bw = rand.intRange( 1, Math.min(3,c.w)+1 ), b0 = (c.w-bw) >> 1; door = c.front.slice( b0, b0+bw ); }
			let kind = weighted( program.stubs.kinds, rand );
			plan.stubs.push( { kind: kind, form: 'floor', ix: c.ix, iy: c.iy, d: c.d, front: c.front, door: door, blocks: boxBlocks( c.inside ), inside: c.inside, inner: c.inner, w: c.w, l: c.dp,
				join: join, hung: join == 'framed' && rand.chance100(50), ceil: Math.min( program.wall - c.run.feet, rand.intRange(3,5) ), feet: c.run.feet, onDais: dais.has( ck(c.ix,c.iy) ), box: c.box, twin: !!twin } );	// twin: the pair's or the mirror's second
			c.taken = true;
			spots.forEach( (s,i) => { if( c.ruled[i] ) alive[i] = false; } );
		};
		let free = (c) => !c.taken && !plan.stubs.some( st => clashes( c.box, st.box ) );
		// Re-rated as each is placed: what the next rules out depends on what the last did. Its ledges
		// first (they want long walls), then its stubs.
		let worthy = (c) => free(c) && c.rate - cost(c) >= 0;
		let pick = (list,n) => {
			let got = 0;
			while( got < n ) {
				// Half the time a pair on one wall is wanted: the best that has its twin free, if any
				// does; else (and otherwise) the best alone.
				let pair = list == cands && rand.chance100(StubPairPct), best = null, bestRate = -Infinity, paired = null, pairedRate = -Infinity;
				for( let c of list ) {
					if( !free(c) ) continue;
					let r = c.rate - cost(c);
					if( r > bestRate ) { best = c; bestRate = r; }
					if( pair && r > pairedRate ) { let t = wallTwin(c); if( t && free(t) && !clashes( c.box, t.box ) ) { paired = c; pairedRate = r; } }
				}
				if( paired && pairedRate >= 0 ) best = paired, bestRate = pairedRate;
				if( !best || bestRate < 0 ) break;	// none worth it: for stubs the room lacks them, and grows (lacks)
				take(best); ++got;
				let t = best == paired ? wallTwin(best) : null;
				if( t && worthy(t) ) take( t, true );	// if only one of a pair can be made, so be it (Ken)
				else if( list == cands && rand.chance100(StubMirrorPct) ) {
					for( let fl of flips ) {
						let twin = byKey.get( fl( best.box ) );
						if( twin && twin != best && twin.form == best.form && worthy(twin) ) { take( twin, true ); break; }
					}
				}
			}
		};
		pick( lcands, ledges );
		pick( cands, want );
		plan.spots = spots.filter( (s,i) => alive[i] );
		for( let s of plan.spots ) s.stubWall = plan.stubs.some( st => st.form == 'floor' && st.d == s.dir && (s.ix-st.ix)*Compass[st.d].x + (s.iy-st.iy)*Compass[st.d].y == 0 );
	};

	// ---- Feature layouts (Ken, 4 Dec 2026: "rating multiple SETS of options, like columns laid out
	// with spacing A vs spacing B") ----
	// A feature's layouts are the whole arrangements it could take in a room: columns in two rows at
	// an inset and a spacing, pilasters along the walls at a rhythm or behind the columns, niches
	// between the pilasters... Each is { groups, rate, text }: its sites in groups that stand or go
	// together (a site and its mirror across a line of the spine: groupSites), and its rating, the
	// sum of its factors, each -1 to +1 and weighted, as door spots are (rateSpots). A feature's
	// generator (RoomFeatures[f].layouts) reads the plan and, once the room is furnished, what's
	// placed (ctx: the doors, the way in, the features taken), so placing one thing re-rates the next:
	// pilasters line up behind the columns, niches fall between the pilasters and keep off the doors.
	// (A loggia or balcony is a stub now: placeStubs.) Only what can't be is left out: a column with no aisle (that's a pilaster), a niche that
	// would break through to the room past its wall or into a hall's rock.
	// Columns, pilasters, niches and balconies stand on the room's own floor (base 0): not on a
	// terrace; a niche may stand behind the dais.
	let FeatureLoss = 2;	// what a layout's rating loses as it loses its groups (to the path, a door), pro rata
	let PitLeast = 12;		// the blocks at least a pit keeps once off the path and the doors
	let rateOf = (factors) => factors.reduce( (sum,[w,v]) => sum + w*clamp1(v), 0 );
	// Indices every s along a length n (0..n-1), at least e in from each end, centred: { at, even },
	// even when the two ends' margins match; null if none fits.
	let spaced = (n,s,e) => {
		let span = n-1-2*e;
		if( span < 0 ) return null;
		let k = Math.floor( span/s ), left = span - k*s, first = e + Math.floor(left/2), at = [];
		for( let i=0 ; i<=k ; ++i ) at.push( first + i*s );
		return { at: at, even: left % 2 == 0 };
	};
	// A layout's sites in groups: each with its mirror across a line of the spine, when the layout
	// has it; tagged mirror:<n>, and each knows its group's size (of), for Interiors' check.
	let groupSites = (plan,sites) => {
		let key = (s) => siteBlocks(s).map( b => ck(b[0],b[1]) ).sort().join(' ');
		let byKey = new Map( sites.map( s => [key(s), s] ) ), done = new Set(), groups = [];
		let flips = plan.spine.map( ([x0,y0,x1,y1]) => x0 == x1
			? { in: (x,y) => y >= Math.min(y0,y1) && y <= Math.max(y0,y1), f: ([x,y,d]) => [2*x0-x, y, d] }
			: { in: (x,y) => x >= Math.min(x0,x1) && x <= Math.max(x0,x1), f: ([x,y,d]) => [x, 2*y0-y, d] } );
		for( let s of sites ) {
			if( done.has(s) ) continue;
			done.add(s);
			let g = [s];
			for( let fl of flips ) {
				if( !siteBlocks(s).every( ([x,y]) => fl.in(x,y) ) ) continue;
				let t = byKey.get( key( { blocks: s.blocks.map( fl.f ), faces: s.faces.map( fl.f ) } ) );
				if( t && !done.has(t) ) { done.add(t); g.push(t); break; }
			}
			groups.push( g );
		}
		groups.forEach( (g,i) => g.forEach( s => { s.tags = s.tags.concat( g.length > 1 ? ['mirror:'+i] : [] ); s.of = g.length; } ) );
		return groups;
	};
	// The box [x0,y0,x1,y1] (inclusive) round blocks [[x,y]...].
	let boxOf = (blocks) => { let xs = blocks.map( b => b[0] ), ys = blocks.map( b => b[1] ); return [ Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys) ]; };
	let daisSetOf = (plan) => new Set( (plan.dais || []).map( b => ck(...b) ) );
	// A run along the room's length (beside a line of the spine): a side wall.
	let alongSpine = (plan,r) => plan.spine.some( ([x0,y0,x1,y1]) => x0 == x1 ? r.d % 2 == 1 : r.d % 2 == 0 );
	// The room's own floor: a run there, not on a terrace (a dais's is at its base too).
	let onBase = (plan,r) => plan.floor.base( ...r.blocks[0] ) == 0;
	// Blocks between a wall face (x, y facing d) and the nearest doorway's lips on that wall.
	let gapToDoor = (ctx,x,y,d) => {
		let best = Infinity, C = Compass[d], P = Compass[(d+1)%4];
		for( let q of ctx ? ctx.doors : [] ) {
			if( q.dir != d || (x-q.ix)*C.x + (y-q.iy)*C.y != 0 ) continue;
			best = Math.min( best, Math.abs( (x-q.ix)*P.x + (y-q.iy)*P.y ) - 2 );
		}
		return best;
	};
	// The block against the wall straight out from (x,y) the way (dx,dy).
	let wallOut = (plan,x,y,dx,dy) => { let o = plan.outline; while( o.has(x+dx,y+dy) ) { x += dx; y += dy; } return [x,y]; };
	let takenOf = (ctx,name) => { let t = ctx && ctx.taken.find( t => t.feature == name ); return t ? t.sites : null; };

	// Columns: as the shape has them (plan.columns): two rows beside a line of the spine, a ring round
	// the middle, or stalagmites scattered off a cavern's middle.
	let columnLayouts = (plan,ctx) => {
		let c = plan.columns;
		if( !c ) throw new Error( 'columnLayouts: the plan names no kind of columns (plan.columns, RoomShapes in js/room.js)' );
		return c.kind == 'rows' ? columnRows(plan,ctx) : c.kind == 'ring' ? columnRing(plan) : c.kind == 'scatter' ? columnScatter(plan) : (() => { throw new Error( 'columnLayouts: no kind of columns '+c.kind ); })();
	};
	// Two rows, k either side of a line of the spine (a nave 2k-1 between them), along the longest
	// stretch where both have the same aisle to their wall, every s (3 to 6), 2 or more in from each
	// end. Rated: an aisle of 3 best (1 cramped), the nave nearly half the room across, every 4 best,
	// the ends alike, 4 or more a row, and lined up with pilasters placed.
	let columnRows = (plan,ctx) => {
		let o = plan.outline, f = plan.floor, dais = daisSetOf(plan), out = [];
		let stand = (x,y) => o.has(x,y) && f.flat(x,y) !== null && f.base(x,y) == 0 && !dais.has( ck(x,y) );
		let pil = takenOf(ctx,'pilasters'), pilAt = pil && new Set( pil.map( s => ck(...s.blocks[0]) ) );
		for( let [x0,y0,x1,y1] of plan.spine ) {
			let vert = x0 == x1, c = vert ? x0 : y0;
			let lo = Math.ceil( vert ? Math.min(y0,y1) : Math.min(x0,x1) ), hi = Math.floor( vert ? Math.max(y0,y1) : Math.max(x0,x1) );
			let P = (t,v) => vert ? [v,t] : [t,v];
			let aisle = (t,v,dir) => { let a = 0; while( o.has( ...P( t, v+dir*(a+1) ) ) ) ++a; return a; };
			for( let k = c % 1 ? 1.5 : 2 ; k < 64 ; ++k ) {
				let vl = c-k, vr = c+k, best = null, cur = null, any = false;
				for( let t=lo ; t<=hi+1 ; ++t ) {
					if( t <= hi && ( o.has( ...P(t,vl) ) || o.has( ...P(t,vr) ) ) ) any = true;
					let ok = t <= hi && stand( ...P(t,vl) ) && stand( ...P(t,vr) );
					let al = ok ? aisle(t,vl,-1) : 0, ar = ok ? aisle(t,vr,1) : 0;
					ok = ok && al >= 1 && ar >= 1;
					if( ok && cur && cur.al == al && cur.ar == ar ) { cur.hi = t; continue; }
					if( cur && ( !best || cur.hi-cur.lo > best.hi-best.lo ) ) best = cur;
					cur = ok ? { lo: t, hi: t, al: al, ar: ar } : null;
				}
				if( !any ) break;
				if( !best ) continue;
				let n = best.hi-best.lo+1, nave = 2*k-1, a = Math.min( best.al, best.ar ), across = best.al + best.ar + 2 + nave;
				for( let s of [3,4,5,6] ) {
					let sp = spaced( n, s, 2 );
					if( !sp || sp.at.length < 2 ) continue;
					let sites = [];
					for( let i of sp.at ) for( let v of [vl,vr] ) sites.push( site( 'column', [], [ P( best.lo+i, v ) ] ) );
					let factors = [
						[1.5, { 1: -1, 2: 0.5, 3: 1, 4: 0.5 }[a] || 0],
						[1, 1 - 5*Math.abs( nave/across - 0.45 )],
						[1, { 3: 0.5, 4: 1, 5: 0.5, 6: -0.5 }[s]],
						[0.5, sp.even ? 1 : 0],
						[1, sp.at.length == 2 ? -0.5 : sp.at.length == 3 ? 0.5 : 1],
					];
					if( pilAt ) {
						let lined = sites.filter( st => { let [x,y] = st.blocks[0], dir = (vert ? x : y) < c ? -1 : 1; return pilAt.has( ck( ...wallOut( plan, x, y, vert ? dir : 0, vert ? 0 : dir ) ) ); } ).length;
						factors.push( [1, 2*lined/sites.length - 1] );
					}
					out.push( { groups: groupSites( plan, sites ), rate: rateOf( factors ), text: 'rows '+nave+' apart, aisles '+a+', every '+s } );
				}
			}
		}
		return out;
	};
	// Four round the middle, k off it each way, each with 2 blocks of floor all round; rated by k
	// against half the room across (half of that best).
	let columnRing = (plan) => {
		let o = plan.outline, f = plan.floor, dais = daisSetOf(plan), { cx, cy, half } = plan.columns, out = [];
		let inner = (x,y) => {
			for( let i=-2 ; i<=2 ; ++i ) for( let j=-2 ; j<=2 ; ++j ) if( !o.has(x+i,y+j) ) return false;
			return f.flat(x,y) === 0 && !dais.has( ck(x,y) );
		};
		for( let k = cx % 1 ? 1.5 : 2 ; k < half ; ++k ) {
			let at = [[cx-k,cy-k],[cx+k,cy-k],[cx-k,cy+k],[cx+k,cy+k]];
			if( !at.every( ([x,y]) => inner(x,y) ) ) continue;
			out.push( { groups: groupSites( plan, at.map( b => site( 'column', [], [b] ) ) ), rate: rateOf( [ [2, 1 - 4*Math.abs( k/half - 0.5 )] ] ), text: 'a ring of four, '+k+' off the middle' } );
		}
		return out;
	};
	// Stalagmites: blocks 2 or more inside the edge, a block clear of the open middle, here and there
	// (by the cavern's seed, 4 or 10 in 100 of the blocks drawn), none within s (3 to 5) of another.
	// Rated: every 4 best, and about one to 40 blocks of floor.
	let columnScatter = (plan) => {
		let o = plan.outline, { mid, keep, seed } = plan.columns, out = [], want = o.area/40;
		for( let p of [0.04,0.1] ) for( let s of [3,4,5] ) {
			let taken = [];
			for( let [x,y] of blocksOf(o) ) {
				if( Math.abs(x-mid) <= keep+1 || hash01(seed+7,x,y) > p ) continue;
				let inner = true;
				for( let i=-2 ; i<=2 && inner ; ++i ) for( let j=-2 ; j<=2 && inner ; ++j ) inner = o.has(x+i,y+j);
				if( !inner || taken.some( ([a,b]) => Math.abs(a-x) <= s && Math.abs(b-y) <= s ) ) continue;
				taken.push( [x,y] );
			}
			if( taken.length < 2 ) continue;
			out.push( { groups: groupSites( plan, taken.map( b => site( 'column', [], [b] ) ) ), rate: rateOf( [ [1, { 3: 0, 4: 1, 5: 0.5 }[s]], [1, 1 - Math.abs( taken.length - want )/want] ] ), text: 'stalagmites '+s+' apart' } );
		}
		return out;
	};
	// Pilasters along the side walls (5 or more long), every s (3 to 6), 2 or more from each end; or,
	// once columns stand in rows, on the walls straight out from them. Rated: every 4 best, behind
	// the columns better still, and off the doors.
	let pilasterLayouts = (plan,ctx) => {
		let dais = daisSetOf(plan), out = [];
		let runs = plan.runs.filter( r => alongSpine(plan,r) && onBase(plan,r) && !dais.has( ck(...r.blocks[0]) ) && r.blocks.length >= 5 );
		let pil = (r,m) => { let [x,y] = r.blocks[m]; return site( 'pilaster', [], [[x,y]], [[x,y,r.d]], 0, r.d ); };
		let make = (sites,factors,text) => {
			if( !sites.length ) return;
			factors.push( [1, sites.reduce( (sum,s) => sum + near01( gapToDoor( ctx, s.blocks[0][0], s.blocks[0][1], s.wall ) ), 0 ) / sites.length] );
			out.push( { groups: groupSites( plan, sites ), rate: rateOf( factors ), text: text } );
		};
		for( let s of [3,4,5,6] ) {
			let sites = [];
			for( let r of runs ) { let sp = spaced( r.blocks.length, s, 2 ); if( sp ) for( let m of sp.at ) sites.push( pil(r,m) ); }
			make( sites, [ [1, { 3: 0.5, 4: 1, 5: 0.5, 6: 0 }[s]] ], 'every '+s );
		}
		let cols = takenOf(ctx,'columns');
		if( cols && plan.columns.kind == 'rows' ) {
			let at = new Map(), seen = new Set(), sites = [];
			for( let r of runs ) r.blocks.forEach( (b,m) => at.set( ck(...b), [r,m] ) );
			for( let c of cols ) for( let d=0 ; d<4 ; ++d ) {
				let w = wallOut( plan, c.blocks[0][0], c.blocks[0][1], Compass[d].x, Compass[d].y ), hit = at.get( ck(...w) );
				if( !hit || hit[0].d != d || seen.has( ck(...w) ) ) continue;
				seen.add( ck(...w) );
				sites.push( pil( ...hit ) );
			}
			make( sites, [ [1.5, 1] ], 'behind the columns' );
		}
		return out;
	};
	// Niches, 3 faces cut a block into a wall (4 behind a dais an even number wide): one behind the
	// dais, its focus, in every layout; and along the walls, between the pilasters placed (5 blocks or
	// more apart), or every s (6 to 9), 2 or more from each end. Never where the cut would break
	// through to the room past its wall or to a stub, nor within 2 blocks of a doorway's lips on its wall (it would
	// break into the hall's rock). Rated: between the pilasters best, centred between them, every 7
	// best, and few on the way in's own wall (one can't see them coming in).
	let nicheLayouts = (plan,ctx) => {
		let o = plan.outline, dais = daisSetOf(plan), out = [];
		let runs = plan.runs.filter( r => onBase(plan,r) && r.blocks.length >= 3 );
		let stubAt = new Set( [].concat( ...plan.stubs.map( st => st.blocks.concat( st.front || st.door ) ) ).map( b => ck(...b) ) );
		let byStub = (x,y) => { for( let i=-1 ; i<=1 ; ++i ) for( let j=-1 ; j<=1 ; ++j ) if( stubAt.has( ck(x+i,y+j) ) ) return true; return false; };
		let solid = (x,y,d) => { let C = Compass[d], P = Compass[(d+1)%4]; return !o.has(x+C.x,y+C.y) && !o.has(x+C.x+P.x,y+C.y+P.y) && !o.has(x+C.x-P.x,y+C.y-P.y) && !byStub(x+C.x,y+C.y); };
		let niche = (r,m,n,tags) => {
			let faces = r.blocks.slice( m, m+n ).map( ([x,y]) => [x,y,r.d] );
			if( m < 0 || faces.length < n || !faces.every( ([x,y,d]) => solid(x,y,d) && gapToDoor(ctx,x,y,d) > 2 ) ) return null;
			return site( 'niche', tags || [], [], faces, 0, r.d );
		};
		let onDais = (r) => dais.has( ck(...r.blocks[0]) );
		let focus = [], back = runs.filter( onDais ).sort( (p,q) => q.blocks.length - p.blocks.length )[0];
		if( back ) {
			let n = back.blocks.length, k = n % 2 ? 3 : 4, s = n >= k ? niche( back, (n-k)/2, k, ['focus','over:dais'] ) : null;
			if( s ) focus.push( s );
		}
		let walls = runs.filter( r => !onDais(r) );
		let make = (sites,factors,text) => {
			sites = focus.concat( sites );
			if( !sites.length ) return;
			if( ctx && ctx.entry ) factors.push( [1, -sites.filter( s => s.wall == ctx.entry.dir ).length / sites.length] );
			out.push( { groups: groupSites( plan, sites ), rate: rateOf( factors ), text: text } );
		};
		let pil = takenOf(ctx,'pilasters');
		if( pil ) {
			let at = new Set( pil.map( s => ck(...s.blocks[0])+'|'+s.wall ) ), sites = [], odd = 0;
			for( let r of walls ) {
				let ms = [];
				r.blocks.forEach( (b,m) => { if( at.has( ck(...b)+'|'+r.d ) ) ms.push(m); } );
				for( let i=0 ; i+1<ms.length ; ++i ) {
					let g = ms[i+1]-ms[i]-1;
					if( g < 5 ) continue;
					let st = niche( r, ms[i]+1+Math.floor( (g-3)/2 ), 3 );
					if( st ) { sites.push( st ); if( (g-3) % 2 ) ++odd; }
				}
			}
			if( sites.length ) make( sites, [ [1.5, 1], [0.5, 1 - 2*odd/sites.length] ], 'between the pilasters' );
		}
		for( let s of [6,7,8,9] ) {
			let sites = [];
			for( let r of walls ) {
				let sp = spaced( r.blocks.length, s, 3 );
				if( sp ) for( let m of sp.at ) { let st = niche( r, m-1, 3 ); if( st ) sites.push( st ); }
			}
			make( sites, [ [1, { 6: 0.5, 7: 1, 8: 0.5, 9: 0 }[s]] ], 'every '+s );
		}
		make( [], [], 'only behind the dais' );
		return out;
	};
	// A pit: the blocks on the room's floor (base 0, no stair, off the dais) with a walk m (2 to 4)
	// wide round them, or against one wall or two (Ken, 4 Dec 2026: "pools up against one or two
	// walls are fine"): no walk on those sides, the pit reaching the wall. PitLeast blocks or more.
	// Rated: a walk of 3 best, and about a quarter of the room's floor; against a wall or two as good
	// as not.
	let pitLayouts = (plan) => {
		let o = plan.outline, f = plan.floor, dais = daisSetOf(plan), out = [];
		let level = (x,y) => o.has(x,y) && f.base(x,y) == 0 && !f.stair(x,y) && !dais.has( ck(x,y) );
		// Which sides (0 north, 1 east, 2 south, 3 west) reach the wall: none, one, two beside each
		// other (a corner), two across.
		let sides = [ [], [0], [1], [2], [3], [0,1], [1,2], [2,3], [3,0], [0,2], [1,3] ];
		for( let m of [2,3,4] ) for( let against of sides ) {
			let mN = against.includes(0) ? 0 : m, mE = against.includes(1) ? 0 : m, mS = against.includes(2) ? 0 : m, mW = against.includes(3) ? 0 : m;
			let blocks = [];
			for( let [x,y] of blocksOf(o) ) {
				let ok = true;
				for( let dx=-mW ; dx<=mE && ok ; ++dx ) for( let dy=-mS ; dy<=mN && ok ; ++dy ) ok = level( x+dx, y+dy );
				if( ok ) blocks.push( [x,y] );
			}
			// Against a wall means touching it: else it is the walk-round pit again, or a part of it.
			if( blocks.length < PitLeast || !against.every( d => blocks.some( ([x,y]) => !o.has( x+Compass[d].x, y+Compass[d].y ) ) ) ) continue;
			out.push( { groups: groupSites( plan, [ site( 'pit', [], blocks ) ] ), rate: rateOf( [ [1, { 2: 0, 3: 1, 4: 0.5 }[m]], [1, 1 - 4*Math.abs( blocks.length/o.area - 0.25 )] ] ),
				text: against.length ? 'against the '+against.map( d => 'NESW'[d] ).join(' and ')+' wall'+( against.length > 1 ? 's' : '' )+', a walk '+m+' wide on its other sides' : 'a walk '+m+' wide round it' } );
		}
		return out;
	};
	// Each wall's middle (bonework's patterns: 3 faces on a wall an odd number long, 4 or, from 10,
	// 6 on an even one; a block or more of wall either side); and each corner where two walls 4 or
	// more long meet: its two faces, its wall's and its corner's way.
	let middleLayouts = (plan) => {
		let sites = [];
		for( let r of plan.runs ) {
			let n = r.blocks.length, k = n % 2 ? 3 : n >= 10 ? 6 : 4;
			if( n < k+2 ) continue;
			sites.push( site( 'wallMiddle', [], [], faced( r.blocks.slice( (n-k)/2, (n+k)/2 ), r.d ), r.feet, r.d ) );
		}
		return sites.length ? [ { groups: groupSites( plan, sites ), rate: 0, text: 'each wall\'s middle' } ] : [];
	};
	let cornerLayouts = (plan) => {
		let ends = {}, sites = [];
		for( let r of plan.runs.filter( r => r.blocks.length >= 4 ) ) for( let b of [ r.blocks[0], r.blocks[r.blocks.length-1] ] ) (ends[ck(...b)] = ends[ck(...b)] || []).push( r.d );
		for( let k in ends ) for( let d of ends[k] ) {
			let e = (d+1)%4;
			if( !ends[k].includes(e) ) continue;
			let [x,y] = k.split(',').map(Number);
			sites.push( Object.assign( site( 'corner', [], [], [ [x,y,d], [x,y,e] ], plan.floor.feet(x,y), d ), { corner: e } ) );
		}
		return sites.length ? [ { groups: groupSites( plan, sites ), rate: 0, text: 'each corner' } ] : [];
	};

	// ---- Features ----
	// site: the type of its layouts' sites; layouts: its layouts' generator (above). mode 'all' keeps
	// every group of its layout that can stand; 'one' takes one group (a layout of one). min: the
	// fewest groups it must keep. wall: the least wall height (blocks) it needs: a story up for its
	// floor, and headroom over it. role: what its blocks become; blocks: whether that stops the walk;
	// planned: it is part of the room's plan, not placed by Interiors (a dais). onPath: it may stand
	// on the path (it's in the wall, in no one's way); doorGap: none within 2 blocks of a doorway's
	// lips on its wall. aroundPath: it takes what's left of its site once the path and the doors'
	// blocks are kept out, least: the fewest blocks it needs then. atFloor: it cuts into the room's
	// own floor or hangs from it (js/carve.js, carveFeatures), so in a room with districts it takes
	// only blocks at the floor's height (Interiors.furnish). Placed in this order, so what lines up
	// with another comes after it (pilasters behind columns, niches between pilasters).

	let RoomFeatures = {
		// A dais is planned with the room (planned: its shape's focus, sized to it, built into its
		// floor a block up, plan.dais; js/roomDistricts.js keeps it whole and the districts by it no
		// higher): Interiors only records it.
		dais:		{ site: 'dais',     mode: 'one', min: 1, role: 'dais',    blocks: false, planned: true },
		// The room's middle sunk: a chasm (two blocks deep, a fall one can't climb out of; the path
		// crosses it on a causeway) or a pool of water one wades through, a block deep.
		chasm:		{ site: 'pit',      mode: 'one', min: 1, role: 'chasm',   blocks: true, aroundPath: true, least: PitLeast, atFloor: true, layouts: pitLayouts },
		pool:		{ site: 'pit',      mode: 'one', min: 1, role: 'pool',    blocks: true, aroundPath: true, least: PitLeast, atFloor: true, layouts: pitLayouts },
		columns:	{ site: 'column',   mode: 'all', min: 2, role: 'column',  blocks: true, layouts: columnLayouts },
		pilasters:	{ site: 'pilaster', mode: 'all', min: 1, role: null,      blocks: true, layouts: pilasterLayouts },	// its shaft stands in the floor's block against the wall
		niches:		{ site: 'niche',    mode: 'all', min: 1, role: null,      blocks: false, onPath: true, doorGap: true, layouts: nicheLayouts },
		// Bones stacked against an ossuary's walls, as in the catacombs of Paris (Ken, 30 Nov 2026:
		// "use sites to make patterns of skulls"): a band of skulls along every wall, a pattern of
		// skulls (a cross, a heart, a ring) in each free wall's middle, and skulls up each corner
		// (js/carve.js, bonework). art: it dresses the wall's face up to four blocks from the
		// floor, so nothing may lift that floor after it (a ledge) or put a stair before it.
		bonework:	{ site: 'wallMiddle', mode: 'all', min: 0, role: null, blocks: false, onPath: true, art: true, layouts: middleLayouts },
		boneCorners:	{ site: 'corner',  mode: 'all', min: 0, role: null, blocks: false, onPath: true, art: true, layouts: cornerLayouts },
	};
	let FeatureOrder = Object.keys( RoomFeatures );
	// Whether a plan's districts (js/roomDistricts.js) leave each of its defining features room to
	// stand, as Interiors.furnish takes blocks: a layout with at least its min groups whose sites'
	// blocks are all flat (an aroundPath feature's: least of them), at the floor for one atFloor. The
	// name of the first that has none, or null. The blu's RoomOffer redraws districts until none
	// (js/bluLayout.js).
	let districtsHold = (plan,ds) => {
		for( let f of plan.program.defining ) {
			let feature = RoomFeatures[f];
			if( !feature.min || feature.planned ) continue;	// a dais: the districts keep it whole
			let ok = ([x,y]) => { let h = ds.flatAt(x,y); return h !== null && ( !feature.atFloor || h == 0 ); };
			let stands = (g) => g.every( s => feature.aroundPath ? s.blocks.filter( ok ).length >= feature.least : siteBlocks(s).every( ok ) );
			if( !feature.layouts( plan, null ).some( l => l.groups.filter( stands ).length >= feature.min ) ) return f;
		}
		return null;
	};

	// ---- The room's program and plan, before the layout places it ----

	let roleOf = (beat) => beat.role=='entry' ? 'entry' : beat.role=='spurEnd' ? 'spurEnd' : beat.difficulty;

	// What a plan lacks, or null: the room's doors (and one spare), floor wide enough for its walls'
	// height, sites for its defining features, and for a unit-grid layout a size of whole units.
	let lacks = (shape,size,plan,program,doors) => {
		if( plan.problem ) return plan.problem;
		// Two spots under 4 blocks apart on one wall are one: their halls (3 wide, a block of rock at least
		// between: js/bluLayout.js, GapLeast) can't both come. A room grows till each door has its own.
		let usable = 0;
		let taken = [];
		for( let s of plan.spots ) {
			if( taken.some( t => t.dir==s.dir && Math.abs(t.ix-s.ix) + Math.abs(t.iy-s.iy) < 4 ) ) continue;
			taken.push(s);
			++usable;
		}
		if( usable < doors+1 ) return 'doors';
		if( plan.stubs.filter( st => st.form != 'ledge' ).length < program.stubs.n ) return 'stubs';	// planned with it (Ken, 4 Dec 2026, d1): it grows till they fit
		if( shape.short(size) < program.wall ) return 'height';
		for( let f of program.defining ) {
			let feature = RoomFeatures[f];
			if( !feature.planned && !feature.layouts( plan, null ).some( l => l.groups.length >= feature.min ) ) return 'sites';
		}
		// What it must be furnished with (its purpose's dress.must; js/dress.js, Dressing.needs): it grows till that
		// fits (Ken: "forced features need big rooms"), by a reckoning (its wall's faces less its corners and
		// doorways, its floor's middle), the dressing placing them and saying so loudly where it was short.
		let need = program.needs;
		if( need.wall || need.middle ) {
			let faces = 0, area = 0, o = plan.outline;
			for( let [x0,y0,x1,y1] of o.rects ) for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) {
				area += 1;
				for( let C of Compass ) if( !o.has( x+C.x, y+C.y ) ) faces += 1;
			}
			if( faces - 8 - FurnishDoor*( doors+1 ) < need.wall * FurnishSlack ) return 'furnishing';
			if( need.middle * 3 > area ) return 'furnishing';
		}
		// Its placed districts (a market's stalls): it grows till they're all packed in.
		if( program.places && !placeDistricts( plan.outline, program.placeSeed, program.places ) ) return 'districts';
		return null;
	};
	let FurnishDoor = 7, FurnishSlack = 1.5;	// a doorway's blocks of wall, and its lips' and its light's (lacks); the room's wall to spare

	// A role's spec with a purpose's changes (RoomThemes, purposes).
	let purposeSpec = (spec,purpose,theme,beat) => {
		let p = theme.purposes && theme.purposes[purpose];
		if( !p ) throw new Error( 'RoomThemes.'+theme.name+'.purposes has no '+purpose+' (room '+beat.id+'; js/story.js, StoryPlans purposes, names it)' );
		for( let k in p ) if( !['shapes','ceilings','defining','want','drop','light','stubs','min','wall','places'].includes(k) ) throw new Error( 'RoomThemes.'+theme.name+'.purposes.'+purpose+' has '+k+', which planRoom doesn\'t know (js/room.js)' );
		let out = Object.assign( {}, spec );
		// A purpose's own least size and walls (a town's: a shack small, a theater's stage tall), in place of its role's.
		if( p.min ) out.min = p.min;
		if( p.wall ) out.wall = p.wall;
		// Its placed districts (js/roomDistricts.js, placeDistricts: a market's stalls): { kind: [least, most] }.
		if( p.places ) out.places = p.places;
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
				if( f == 'balcony' && !spec.defining.includes(f) ) continue;	// a ledge up the wall: a stub (placeStubs)
				if( !RoomFeatures[f] ) throw new Error( 'RoomThemes.'+theme.name+'.rooms.'+role+' names feature '+f+', which is not in RoomFeatures (js/room.js)' );
			}
			// A shape may bring what it is (a gallery its columns).
			let defining = [...new Set( spec.defining.concat( shape.defining || [] ) )];
			let program = {
				shape: shapeName, recipe: recipe, ceiling: ceiling, purpose: beat.purpose,
				// The overlook's terrace needs a level of headroom above it.
				wall: recipe == 'overlook' ? Math.max( spec.wall, 2*Story ) : spec.wall,
				defining: defining,
				optional: spec.optional.filter( f => f != 'balcony' && !defining.includes(f) && (!spec.chance || spec.chance[f] === undefined || rand.chance100(spec.chance[f])) ),
				// A ledge up the wall, a loggia or a balcony (placeStubs), where the role names a balcony
				// as optional: one, if one rates well enough.
				ledges: spec.optional.includes('balcony') && (!spec.chance || spec.chance.balcony === undefined || rand.chance100(spec.chance.balcony)) ? 1 : 0,
				mirror: rand.chance100(50),
				seed: rand.intRange( 1, 1<<30 ),	// for a shape's own irregularity (a cavern's edge)
				light: theme.purposes[beat.purpose].light || 0,	// no light named: the mood's own
				// Natural (cave-like; Ken, 30 Nov 2026): its shape or its purpose says so; neither
				// saying means worked, so false is the default.
				natural: !!shape.natural || !!theme.purposes[beat.purpose].natural,
				// Stubs (placeStubs): how many, and of what kinds; a purpose that names none has none.
				stubs: stubsOf( theme.purposes[beat.purpose].stubs, rand, theme, beat ),
				// What its furnishing needs (lacks): a purpose with no dressing (a Test Box's) or nothing it must have, none.
				needs: Dressing.needs( Dressing.mustOf( theme.tables.purpose( beat.purpose ).dress || {}, beat ) ),	// a home's grown for its household (mustOf)
			};
			// Worked: made by people (Ken, 2 Dec 2026: "only worked rooms, which get a flag saying it
			// is made by people. hallways need this too"); a hall's is hall.worked (js/dress.js,
			// hallWorked). The same fact as natural, read the other way, so the two never disagree.
			program.worked = !program.natural;
			// Low (LowWall; Ken, 2 Dec 2026): the theme's low % of its role, by the room's own seed so
			// the dungeon's draws are as they were. Never an overlook (its terrace needs a level of
			// headroom), a room a defining feature needs taller walls for, or a purpose that names its
			// own ceilings (a shrine's dome is what it's about). Flat, or sometimes a shallow vault
			// (LowVault). Optional features that need taller walls aren't wanted in it, nor a ledge
			// (placeStubs: its floor 3 up with 3 open over it).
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
				program.ledges = 0;
			}
			program.features = program.defining.concat(program.optional);
			// Its placed districts, how many of each kind, and their packing's seed: rolled only for a purpose that
			// names them, so no other room's draws move.
			if( spec.places ) {
				program.places = {};
				for( let kind in spec.places ) {
					let [lo,hi] = spec.places[kind];
					if( !Number.isInteger(lo) || !Number.isInteger(hi) || lo > hi ) throw new Error( 'Room '+beat.id+': its purpose\'s places.'+kind+' is '+JSON.stringify(spec.places[kind])+', not [least, most] (js/purposes.js)' );
					program.places[kind] = rand.intRange( lo, hi+1 );
				}
				program.placeSeed = rand.intRange( 1, 1<<30 );
			}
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
			plan.high = program.wall + rise;	// blocks from its floor to the top of its ceiling's rise
			plan.rise = rise;
			plan.size = size;
			plan.program = program;
			plan.grew = grew;
			// Its placed districts, as lacks found they fit (a room with them has no others: js/bluLayout.js, RoomOffer).
			if( program.places ) plan.districts = placeDistricts( plan.outline, program.placeSeed, program.places );
			// A room with its dais on a line it is mirrored across (the spine, x = (w-1)/2) has that
			// line as its axis: its districts are cut and raised alike either side (js/roomDistricts.js).
			let ow = plan.outline.w, mirrored = (x,y) => plan.outline.has(x,y) == plan.outline.has(ow-1-x,y);
			let daisSet = plan.dais ? new Set( plan.dais.map( b => ck(...b) ) ) : null;
			plan.axis = !!plan.dais && plan.dais.every( ([x,y]) => daisSet.has( ck(ow-1-x,y) ) ) && blocksOf( plan.outline ).every( ([x,y]) => mirrored(x,y) );
			plan.text = beat.purpose+': '+shapeName+' '+shape.text(size)+(recipe ? ', '+recipe : '')+', '+(program.low ? 'low ' : '')+ceiling+' ceiling, walls '+program.wall+' blocks'+(rise ? ' + '+rise+' rise' : '')+', '+plan.high+' blocks high'
				+ ( plan.stubs.length ? ', stubs: '+plan.stubs.map( st => st.kind+' '+st.w+'×'+st.l ).join(', ') : '' )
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
		cap: (x,y) => ds.districtAt(x,y).cap || null,	// a placed district's top block (a stall's DAIS); a cut district's is its floor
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
				let dir = (d.dir - room.rot + 4) % 4, C = Compass[dir];
				if( !Number.isInteger( d.bx ) ) throw new Error( 'Interiors '+room.id+': its door to '+d.hall+' has no block (bx, by: js/bluLayout.js, addHall)' );
				for( let f of [ 'inward', 'out' ] ) if( typeof d[f] != 'boolean' ) throw new Error( 'Interiors '+room.id+': its door to '+d.hall+' has no '+f+' (js/bluLayout.js, addHall, addOpening)' );
				return { bx: d.bx, by: d.by, ix: d.bx - C.x, iy: d.by - C.y, dir: dir, hall: d.hall, inward: d.inward, out: d.out };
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
			// Its stubs' doorways (the plan's: placeStubs): their faces the stubs', and the block inside
			// each kept clear of anything that blocks the floor (stubFront).
			inside.stubFront = {};
			for( let st of plan.stubs ) for( let [x,y] of st.door ) {
				let ix = x - Compass[st.d].x, iy = y - Compass[st.d].y;
				if( !o.has(ix,iy) ) throw new Error( 'Room '+room.id+': its stub\'s doorway at ('+ck(x,y)+') has no floor inside it (placeStubs)' );
				inside.walls[fk(ix,iy,st.d,plan.floor.base(ix,iy))] = 'stub';
				inside.stubFront[ck(ix,iy)] = true;
			}
			// A framed doorway's lips (js/carve.js, carveStubFront) the stub's faces too: nothing stands
			// against its doorposts.
			for( let st of plan.stubs ) if( st.join == 'framed' ) {
				let P = Compass[(st.d+1)%4], [dx,dy] = st.door[0];
				for( let e of [1,-1] ) {
					let ix = dx + e*P.x - Compass[st.d].x, iy = dy + e*P.y - Compass[st.d].y;
					if( o.has(ix,iy) ) inside.walls[fk(ix,iy,st.d,plan.floor.base(ix,iy))] = 'stub';
				}
			}
			// A ledge's front, the wall under it (nothing on it reaches up into the ledge), and a
			// balcony's edge over the floor, kept clear of what blocks the floor under it.
			for( let st of plan.stubs ) if( st.form == 'ledge' ) {
				let C = Compass[st.d];
				for( let [x,y] of st.blocks ) if( o.has( x-C.x, y-C.y ) ) inside.walls[fk(x-C.x,y-C.y,st.d,plan.floor.base(x-C.x,y-C.y))] = 'stub';
				for( let [x,y] of st.edge ) inside.stubFront[ck(x,y)] = true;
			}
			// The doors' wall faces: the doorway's row of three (its lips), from the floor inside.
			let doorFaces = {};
			for( let d of inside.doors ) {
				let P = Compass[(d.dir+1)%4];
				for( let k=-1 ; k<=1 ; ++k ) doorFaces[ ck(d.ix+k*P.x, d.iy+k*P.y)+'|'+d.dir ] = d;
			}
			// The path: from the way in to every other door, keeping off where the room's features would
			// best stand (each wanted one's best layout, before the doors re-rate them) where it can; a
			// defining feature's cost the path the most.
			let siteCost = {};
			// Whether a site at z stands on the floor there: its plan's floor (a terrace's a story up;
			// the districts, under all of a flat plan's sites, raise and sink it all alike).
			let onFloor = (x,y,z) => plan.floor.base(x,y) == z;
			for( let f of program.features ) {
				let feature = RoomFeatures[f];
				if( feature.planned || feature.onPath ) continue;
				let best = feature.layouts( plan, null ).sort( (p,q) => q.rate - p.rate )[0];
				for( let s of best ? [].concat( ...best.groups ) : [] ) for( let [x,y] of siteBlocks(s) ) {
					// The path keeps a block off them too, since it is protected a block either side.
					if( o.has(x,y) && onFloor(x,y,s.z) ) for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) siteCost[ck(x+dx,y+dy)] = Math.max( siteCost[ck(x+dx,y+dy)] || 0, program.defining.includes(f) ? 12 : 4 );
				}
			}
			// Its placed districts (a market's stalls: js/roomDistricts.js) are furnished inside: the path keeps to the aisles.
			if( plan.districts && plan.districts.placed ) for( let s of plan.districts.districts ) if( !s.floor ) for( let [x,y] of s.blocks ) siteCost[ck(x,y)] = Math.max( siteCost[ck(x,y)] || 0, 12 );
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
			// A placed district's blocks (js/roomDistricts.js: a market's stalls), furnished by its kind: no feature that blocks stands there.
			let placedAt = new Set();
			if( plan.districts && plan.districts.placed ) for( let s of plan.districts.districts ) if( !s.floor ) for( let b of s.blocks ) placedAt.add( ck(...b) );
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
					if( feature.blocks && ( landings[k] || inside.stubFront[k] || placedAt.has(k) ) ) return false;	// placedAt: a stall's floor is its own
				}
				for( let [x,y,w] of wallsOf(s) ) {
					if( (onFloor(x,y,s.z) && doorFaces[ck(x,y)+'|'+w]) || inside.walls[fk(x,y,w,s.z)] ) return false;
					if( onFloor(x,y,s.z) && inside.path[ck(x,y)] && !feature.onPath ) return false;
					if( feature.doorGap ) {
						// Never within 4 blocks of a door's middle either side of it on its wall (2 of its
						// lips): a niche there breaks into the hall crossing the rock band.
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
				// Its layouts, rated with what's placed (the doors, the way in, the features before it),
				// best first, with a little chance in the rating so like rooms differ. Each keeps the
				// groups that can stand (free, the path to every door whole, no floor stranded) and loses
				// rating for those it can't (FeatureLoss); the best kept wins. An optional feature takes
				// only a layout worth having (rated 0 or more).
				let ctx = { doors: inside.doors, entry: inside.doors.find( d => d.inward ), taken: inside.taken };
				let layouts = feature.layouts( plan, ctx );
				for( let l of layouts ) l.rate += rand.floatRange( 0, 0.5 );
				layouts.sort( (p,q) => q.rate - p.rate );
				if( !layouts.length ) return fail( 'no layout of it fits the room' );
				// A sunk feature's sites, trimmed: off the path, off a door's floor and the blocks round it,
				// not beside a dais (one steps up onto it from the floor before it), free, flat.
				let doorBlocks = inside.doors.map( d => [d.ix,d.iy] );
				let byDais = (x,y) => { for( let dx=-1 ; dx<=1 ; ++dx ) for( let dy=-1 ; dy<=1 ; ++dy ) if( inside.roles[rk(x+dx,y+dy,0)] == 'dais' ) return true; return false; };
				let trim = (g) => g.map( s => Object.assign( {}, s, { blocks: s.blocks.filter( ([x,y]) => !inside.path[ck(x,y)] && !near(x,y,doorBlocks,2) && !inside.stubFront[ck(x,y)] && !byDais(x,y) && !inside.roles[rk(x,y,s.z)] && floor.flat(x,y) === 0 ) } ) );
				let best = null;
				for( let lay of layouts ) {
					if( best && lay.rate <= best.rate ) break;	// none after it can do better
					if( !defining && lay.rate < 0 ) break;
					if( best ) best.kept.forEach( g => unapply(g) );
					let groups = feature.aroundPath ? lay.groups.map( trim ).filter( g => g.every( s => s.blocks.length >= feature.least ) ) : lay.groups;
					let kept = [];
					for( let g of groups ) {
						if( !g.every( s => free(s,feature) ) ) continue;
						for( ;; ) {
							apply( name, feature, g );
							let cut = this.walks( room, inside );
							let lost = cut ? [] : this.stranded( room, inside );
							if( !cut && !lost.length ) { kept.push(g); break; }
							unapply(g);	// it would cut the path to a door, or strand floor: not this one
							// A sunk feature that strands floor gives up its blocks beside it, and tries again.
							if( cut || !feature.aroundPath ) break;
							let lostAt = lost.map( k => k.split(',').map(Number) );
							g = g.map( s => Object.assign( {}, s, { blocks: s.blocks.filter( ([x,y]) => !near(x,y,lostAt,1) ) } ) );
							if( g.some( s => s.blocks.length < feature.least ) ) break;
						}
					}
					let rate = lay.rate - FeatureLoss*( lay.groups.length - kept.length )/lay.groups.length;
					if( kept.length >= feature.min && ( !best || rate > best.rate ) ) best = { rate: rate, kept: kept, text: lay.text };
					else {
						kept.forEach( g => unapply(g) );
						if( best ) best.kept.forEach( g => apply( name, feature, g ) );
					}
				}
				if( !best ) return fail( 'no layout of '+layouts.length+' left the path whole with '+feature.min+' of its groups'+( defining ? '' : ', or rated 0 or more' ) );
				inside.taken.push( { feature: name, sites: [].concat( ...best.kept ), layout: best.text, rate: best.rate } );
			};
			let ordered = (fs) => fs.slice().sort( (a,b) => FeatureOrder.indexOf(a) - FeatureOrder.indexOf(b) );
			for( let f of ordered( program.defining ) ) place( f, true );
			for( let f of ordered( program.optional ) ) place( f, false );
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
			base = Math.max( Light.faint, Math.min( Light.lit, base + plan.program.light ) );	// a guardroom's lights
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
			let entry = inside.doors.find( d => d.inward );
			// The way out: on to the next room of the main path, or, from the climax, the spur to the way home (the door's out: js/bluLayout.js, addHall).
			let isExit = (d) => d.out;
			let doorFace = (x,y,dir) => inside.doors.some( d => d.dir == dir && Math.abs( (x-d.ix)*Compass[(dir+1)%4].x + (y-d.iy)*Compass[(dir+1)%4].y ) <= 1 && (x-d.ix)*Compass[dir].x + (y-d.iy)*Compass[dir].y == 0 );
			let wallOn = (x,y,d) => o.has(x,y) && !o.has( x+Compass[d].x, y+Compass[d].y ) && !doorFace(x,y,d) && inside.walls[fk(x,y,d,plan.floor.base(x,y))] != 'stub';
			// Beside each door but the way in, on its wall either side, past its lips: nearest best (two
			// blocks from its middle), else a block or two further along (Ken, 4 Dec 2026: desirability,
			// not rules).
			for( let d of inside.doors ) {
				if( d === entry ) continue;
				let strength = isExit(d) ? Math.min( Light.lit, base+1 ) : base;
				let P = Compass[(d.dir+1)%4];
				for( let sign of [1,-1] ) {
					let why = 'beside the door to '+d.hall;
					let at = [2,3,4].map( k => [ d.ix + k*sign*P.x, d.iy + k*sign*P.y ] ).find( ([x,y]) => wallOn(x,y,d.dir) && floor.feet(x,y) == floor.feet(d.ix,d.iy) && !sunk(x,y) );
					if( !at ) {
						inside.unlit.push( why+', '+(sign>0?'right':'left')+': no wall of the room within 4 of it at its floor' );
						continue;
					}
					add( at[0], at[1], strength, why );
				}
			}
			// The focus: bowls of oil at the front corners of the dais, or a stronger light in the far
			// corners of a room without one.
			let dais = inside.taken.find( t => t.feature == 'dais' );
			if( dais ) {
				let blocks = [].concat( ...dais.sites.map( s => s.blocks ) );
				let y0 = Math.min( ...blocks.map( b => b[1] ) ), front = blocks.filter( b => b[1] == y0 );
				add( Math.min( ...front.map( b => b[0] ) ), y0, Light.blaze, 'the focus: the dais' );
				add( Math.max( ...front.map( b => b[0] ) ), y0, Light.blaze, 'the focus: the dais' );
			}
			// Corners: where two walls meet and no door opens; a step dimmer within 4 of the way in (less
			// at the way in).
			for( let [x,y] of blocksOf(o) ) {
				if( sunk(x,y) ) continue;
				let byEntry = entry && Math.abs(x-entry.ix) <= 4 && Math.abs(y-entry.iy) <= 4;
				for( let d=0 ; d<4 ; ++d ) {
					let e = (d+1) % 4;
					if( !wallOn(x,y,d) || !wallOn(x,y,e) ) continue;
					let focus = !dais && y == o.d-1;
					add( x, y, focus ? Math.min( Light.lit, base+1 ) : byEntry ? Math.max( Light.faint, base-1 ) : base, focus ? 'the focus: the far corners' : byEntry ? 'a corner by the way in' : 'a corner' );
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
						if( m && t.sites.filter( q => q.tags.includes(m) ).length != s.of ) problems.push( id+': '+t.feature+' holds only part of '+m );
					}
				}
				for( let f of plan.program.defining ) {
					if( !inside.taken.some( t => t.feature == f ) ) problems.push( id+': lacks its defining '+f );
				}
				// Lights: inside the room, a bowl only on the dais (it stands in the way).
				if( !inside.lights ) problems.push( id+': has no lights decided' );
				for( let l of inside.lights || [] ) {
					if( !o.has(l.bx,l.by) ) problems.push( id+': a light ('+l.why+') at block ('+l.bx+','+l.by+') is outside the room' );
					if( !LightName[l.strength] ) problems.push( id+': a light ('+l.why+') has strength '+l.strength );
					if( l.strength == Light.blaze && inside.roles[rk(l.bx,l.by,0)] != 'dais' ) problems.push( id+': a bowl of oil off the dais at ('+ck(l.bx,l.by)+')' );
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
					let above = inside.roles[rk(x,y,Story)];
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
