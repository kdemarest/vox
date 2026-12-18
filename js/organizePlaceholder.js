Module.add('organizePlaceholder',function() {

	// The placeholder's organizer (Ken, 13 Dec 2026: "if there's a type of region that doesn't exist yet but Community
	// would like it, we might as well make a 20x30 flat plane with a bunch of doors going off of it"; design.md,
	// "Community: the placeholders", S2). It stands in for a kind of area community writes and vox doesn't build
	// yet: one of Community.PlaceholderKinds (a tomb, a village...), or a kind of region not built (Community.
	// RegionKinds, placeholder). Its shape: one flat floor, Size wide and deep, Headroom high, carved in the rock of
	// the theme it borrows, and a door per connection, each a gate's mouth (js/gates.js, Gates.mouth):
	//   an area's   one, its way back (a blue teleporter, and no carving.gates: Areas.toTown takes one back)
	//   a region's  one to each kind of area it lets onto (community's letsOnto, copied in RegionKinds), a
	//               town's paired with a gate back here (js/organizeTown.js, regionGatePlace), the rest leading
	//               back here as every area off a region does
	// Its sign (carving.sign) says what it stands in for, on arriving (Areas.enter). A bowl burns on either side of
	// each door. Everything after is the Finish's (js/finish.js); the kit steps it skips are in its skips.
	//
	// Nothing here is keyed to a kind: every placeholder is the same floor, its rows only naming and theming it,
	// and saying where its doors lead. When vox builds a kind, its row leaves Community's tables, and this stands in
	// for it no more.

	let { Mat, bk } = CarveParts;
	let Size = { w: 20, d: 30 };	// the floor, x by y (Ken: "a 20x30 flat plane")
	let Headroom = 6;				// open blocks over the floor
	let Band = 4;					// rock round the floor: a mouth cut into it (Gates.fits: 3 deep)
	let DoorEvery = 6;				// blocks between doors' middles along a wall
	let Feet = 1;					// the floor's feet (the rock under them its floor)

	// The doors' places round the floor, in the order they're taken: the first, the arrival's, in the middle of the
	// near end; then along the long walls, alternately; then the far end's. Each { x, y, dx, dy }: the open column
	// the mouth is cut from, and the way into the rock.
	let doorSpots = () => {
		let { w, d } = Size, out = [ { x: w >> 1, y: 0, dx: 0, dy: -1 } ];
		for( let y=DoorEvery ; y<=d-DoorEvery ; y+=DoorEvery ) out.push( { x: 0, y: y, dx: -1, dy: 0 }, { x: w-1, y: y, dx: 1, dy: 0 } );
		out.push( { x: w >> 1, y: d-1, dx: 0, dy: 1 } );
		return out;
	};

	class PlaceholderOrganizer {
		// spec: { areaKind (the theme it borrows, CarvePalettes), seed, depth, and one of: placeholder (community's word
		// for the kind of area, Community.PlaceholderKinds), or regionKind (a kind of region not built, Community.RegionKinds) }.
		constructor(spec) {
			if( ( spec.placeholder === undefined ) == ( spec.regionKind === undefined ) ) throw new Error( 'PlaceholderOrganizer: a placeholder stands in for an area\'s kind (placeholder) or a region\'s (regionKind), one of them: '+JSON.stringify( spec ) );
			let row = spec.placeholder !== undefined ? Community.PlaceholderKinds[spec.placeholder] : Community.RegionKinds[spec.regionKind] && Community.RegionKinds[spec.regionKind].placeholder;
			if( !row ) throw new Error( 'PlaceholderOrganizer: no placeholder for '+( spec.placeholder !== undefined ? 'the kind of area '+spec.placeholder+' (Community.PlaceholderKinds: '+Object.keys( Community.PlaceholderKinds ).join(', ')+')' : 'the kind of region '+spec.regionKind+' (Community.RegionKinds, placeholder)' )+', js/community.js' );
			if( !CarvePalettes[spec.areaKind] ) throw new Error( 'PlaceholderOrganizer: no theme '+spec.areaKind+' (CarvePalettes, js/carve.js)' );
			if( !Number.isInteger( spec.seed ) ) throw new Error( 'PlaceholderOrganizer: seed '+spec.seed+' is not a whole number' );
			Object.assign( this, { spec: spec, row: row, seed: spec.seed, plan: spec.areaKind, region: spec.regionKind !== undefined } );
			this.standsFor = this.region ? spec.regionKind : spec.placeholder;
		}
		rng(...parts) { let r = new Random.PseudoGenerator(); r.seed( mixSeed( this.seed, 'placeholder', this.standsFor, ...parts ) ); return r; }
		// A region's spec as Areas makes areas (js/areas.js): what its town's gate back names.
		areaSpec() {
			let s = { kind: 'region', plan: this.plan, regionKind: this.spec.regionKind, seed: this.seed, depth: this.spec.depth };
			if( this.spec.story !== undefined ) s.story = this.spec.story;	// genuinely optional: no card sent the player here
			return s;
		}
		// Where its doors lead: an area's, one way back (null: no gate); a region's, each kind it lets onto.
		doors() {
			if( !this.region ) return [ null ];
			return this.row.letsOnto.map( (w,k) => {
				let to = Community.areaTo( w ), id = 'door '+k;
				if( to.kind == 'town' ) Object.assign( to, { plan: this.plan, region: { spec: this.areaSpec(), gate: id } } );
				let what = to.kind == 'town' ? 'the town' : to.placeholder !== undefined ? Community.PlaceholderKinds[to.placeholder].called : StoryPlans[to.plan].called;
				return { id: id, word: w, to: to, what: what };
			} );
		}
		organize(comp) {
			let t0 = Date.now();
			let doors = this.doors(), spots = doorSpots();
			if( doors.length > spots.length ) throw new Error( 'PlaceholderOrganizer: '+this.standsFor+' has '+doors.length+' doors, but its floor has places for '+spots.length+' (Size, DoorEvery)' );
			let { w: W, d: D } = Size;
			let c = this.carving = Object.create( Carving.prototype );
			let g = c.grid = new BlockGrid( -Band, -Band, -3, W+2*Band, D+2*Band, 3+Feet+Headroom+Band );	// z -3 up to Band of rock over its headroom
			c.palette = CarvePalettes[this.plan];
			c.story = { seed: this.seed, plan: { name: this.plan, dilapidated: false }, rng: (...parts) => this.rng( 'story', ...parts ) };
			c.layout = { plan_: { rooms: this.plan }, rooms: {}, halls: {} };
			let base = c.resolve( { place: 'room', natural: false } );
			c.looks = [ base, Gates.mouthLook( base ) ];
			let set = (x,y,z,mat) => { let j = g.index(x,y,z); g.mat[j] = mat; g.look[j] = 0; };
			for( let x=0 ; x<W ; ++x ) for( let y=0 ; y<D ; ++y ) for( let z=Feet ; z<Feet+Headroom ; ++z ) set( x, y, z, Mat.OPEN );
			// The doors, each a mouth, a bowl lit at either side of the floor before it.
			this.gates = doors.map( (door,k) => {
				let s = spots[k], at = Gates.mouth( g, s.x, s.y, Feet, s.dx, s.dy, 1 ), px = -s.dy, py = s.dx;
				for( let side of [ -2, 2 ] ) {
					let u = s.x + px*side, v = s.y + py*side;
					if( u < 0 || v < 0 || u >= W || v >= D ) throw new Error( 'PlaceholderOrganizer: door '+k+'\'s bowl at ('+bk(u,v,Feet)+') is off the floor (doorSpots)' );
					set( u, v, Feet, Mat.BOWL ); set( u, v, Feet+1, Mat.BOWL_FLAME );
				}
				return door === null ? Object.assign( { id: 'way back', what: 'the way back', spot: s }, at ) : Object.assign( { id: door.id, plan: door.to.plan, what: door.what, to: door.to }, at, { spot: s } );
			} );
			// The overview cuts each column's space away from 4 over its lowest open block.
			for( let x=g.x0 ; x<g.x0+g.sx ; ++x ) for( let y=g.y0 ; y<g.y0+g.sy ; ++y ) {
				let low = null;
				for( let z=g.z0 ; z<g.z0+g.sz ; ++z ) {
					let j = g.index(x,y,z);
					if( !CarveParts.isOpen( g.mat[j] ) ) continue;
					if( low === null ) low = z;
					g.cut[j] = low+4; g.floor[j] = low;
				}
			}
			this.ready();
			this.ms = Date.now() - t0;
			comp.carving = c;
			comp.walk = 'check';
			comp.brokenTitle = 'The placeholder for '+this.row.called+' (seed '+this.seed+') is broken';
			this.record( comp );
		}
		// The carving's fields the Finish and the game read, as the region's: the arrival before the first door,
		// facing in; the walk check's places (each door's teleporter, the floor's far corners); its sign.
		ready() {
			let c = this.carving, first = this.gates[0], s = first.spot;
			let spawn = [ s.x, s.y, Feet ];
			for( let gt of this.gates ) c.layout.rooms['gate '+gt.id] = { beat: { role: 'gate', difficulty: 'blue teleporter to '+gt.what }, z0: 0, dress: { entities: [], loot: [], props: [] }, standAt: gt.front };
			let corners = [ [ 0, 0 ], [ Size.w-1, 0 ], [ 0, Size.d-1 ], [ Size.w-1, Size.d-1 ] ].map( ([x,y]) => ({ at: [ x, y, Feet ], what: 'the floor\'s corner ('+x+','+y+')' }) );
			Object.assign( c, {
				spawn: spawn, spawnYaw: Math.atan2( -s.dx, -s.dy ),
				waypoints: [ { at: spawn, what: 'the arrival' } ].concat( this.gates.map( gt => ({ at: gt.at, what: 'the blue teleporter to '+gt.what }) ), corners ),
				niches: [], fleshIn: {}, columns: {}, chasms: [], doors: [], barred: [], pull: null, river: null, rift: null,
				lights: [0,0,0,0,0], lightsOut: 0, unlit: [], trapSites: [], problems: null,
				sign: this.sign(),
			} );
			// A region's doors are gates (carving.gates); an area's one door is its way back, a teleporter that is no gate.
			if( this.region ) c.gates = this.gates;
			c.standIn = (room) => room.standAt;
			c.keyItems = () => [];
			c.markers = () => [];
			c.levels = () => [ 0, 0 ];
			c.whose = (x,y,z) => x >= 0 && y >= 0 && x < Size.w && y < Size.d ? 'on the placeholder\'s floor' : 'in the rock round the placeholder';
			c.text = () => this.text();
		}
		// What the sign says (Areas.enter shows it): what it stands in for, and that vox doesn't build it yet.
		sign() {
			let named = this.spec.story && this.spec.story.name ? this.spec.story.name+': ' : '';
			return named+'a placeholder for '+this.row.called+' (community\'s '+( this.region ? 'kind of region '+this.standsFor : this.standsFor )+'): vox doesn\'t build it yet';
		}

		// ---------- the records ----------

		record(comp) {
			let { w: W, d: D } = Size, style = 'human';	// no one built it: who did comes with Community's peoples (js/community.js)
			comp.volume( { id: 'cavern', kind: 'cavern', box: [ 0, 0, Feet-1, W, D, Feet+Headroom ], parent: null, literal: false, wallLights: 'hang', beyond: 'rock',
				cuts: { chasm: null, river: null, why: 'a placeholder is one flat floor: no cut crosses it' } } );
			comp.space( { builders: style, dwellers: style, id: 'the floor', volume: 'cavern', envelope: 'carved', deploys: 'floor', purpose: 'placeholder floor', role: 'hub',
				box: [ 0, 0, Feet, W, D, Feet+Headroom ], piece: null, source: this.row } );
			for( let gt of this.gates ) {
				let s = gt.spot, px = Math.abs( s.dy ), py = Math.abs( s.dx ), [fx,fy] = gt.front, [ax,ay,az] = gt.at;
				comp.space( { builders: style, dwellers: style, id: gt.id, volume: 'cavern', envelope: 'carved', deploys: 'rock', purpose: 'gate mouth', role: null,
					box: [ Math.min( fx-px, ax ), Math.min( fy-py, ay ), az, Math.max( fx+px, ax )+1, Math.max( fy+py, ay )+1, az+3 ], piece: null, source: gt } );
				comp.connector( { id: gt.id+'\'s opening', kind: 'passage', joins: [ 'the floor', gt.id ], envelope: null, lock: null, piece: null, source: s } );
				comp.connector( { id: 'gate '+gt.id, kind: 'teleporter', joins: [ gt.id, gt.to ? 'area:'+gt.to.kind+' '+( gt.to.placeholder || gt.to.plan ) : 'area:the way back' ], envelope: null, lock: null, piece: null, source: gt } );
			}
		}

		text() {
			return [
				'a placeholder for '+this.row.called+' ('+this.standsFor+'), seed '+this.seed+', in '+this.plan+'\'s rock: '+Size.w+'×'+Size.d+', '+Headroom+' high',
				'  doors: '+this.gates.map( gt => gt.what ).join(', '),
				'  '+( this.carving.problems ? this.carving.problems : 'checked: walking from the arrival reaches every door\'s teleporter and the floor\'s corners' ),
			].join('\n');
		}
	}

	// The Finish's kit steps a placeholder skips, and why (design.md, Kits, k2): it is a floor and doors, nothing more.
	PlaceholderOrganizer.prototype.skips = {
		locks:			'a placeholder has no story, so no locks',
		'way home':		'its first door is its way back (an area\'s), or it is a hub whose areas lead back (a region\'s)',
		'way to town':	'its doors are its ways out',
		spawn:			'one arrives before its first door (the organizer\'s arrival)',
		'light spacing':	'not yet: its lights are laid by its own rules (js/organizePlaceholder.js), with no theme\'s lighting (js/room.js, RoomThemes) to space them by; the lighting pass is the dungeons\' rooms\' and halls\' (Ken, 16 Dec 2026, notes n12–n15)',
		doors:			'its doors\' mouths stay open',
		niches:			'no burial niches: a placeholder is a bare floor',
		traps:			'a placeholder is a bare floor',
		oil:			'a placeholder is a bare floor; it stands its own bowls at its doors',
		decor:			'a placeholder is a bare floor',
		classical:		'a placeholder is a bare floor',
		formations:		'a placeholder is a bare floor',
	};
	Organizers.placeholder = PlaceholderOrganizer;

	return {
		PlaceholderOrganizer: PlaceholderOrganizer,
		Placeholders: {
			Size: Size,
			// What a region's kind is called, built (RegionShapes) or a placeholder (js/community.js): a town's gate back names it.
			regionCalled(k) {
				if( RegionShapes[k] ) return RegionShapes[k].called;
				let rk = Community.RegionKinds[k];
				if( !rk || !rk.placeholder ) throw new Error( 'Placeholders.regionCalled: '+k+' is no kind of region vox builds (RegionShapes) or stands in for (Community.RegionKinds, placeholder)' );
				return rk.placeholder.called;
			},
		},
	};
});
