Module.add('cast',function() {

	// The cast (Ken, 13 Dec 2026: "the AI commissioning a dungeon or a town will always need this kind of capability,
	// especially to customize what kinds of entities and treasure are appearing. including sitting individual named
	// entities or NPCs in certain places"): the named ones a commission asks for, each placed in a space its filter
	// picks, a step of the Finish (js/finish.js, cast) for any organizer's area. A commission's cast is its spec's
	// cast (Compose.area; an area's, js/areas.js), a list of:
	//   name      who it is ('Grisk'): shown where it's tapped (js/play.js, tapName: "Grisk the ogre"); one each
	//   kind      what it is: a kind of Senses (js/entities.js), entity or folk
	//   at        which space it stands in: a MongoDB filter (js/updates.js, as the tables' updates use) over the
	//             area's spaces, each seen as SpaceFields: { purpose: 'throne room' }, { role: 'climax' },
	//             { tags: 'shop', dwellers: 'dwarven' }. Of those it picks, one by the seed.
	//   mode      optional: how it goes about there (js/entities.js, Modes: guard, stand, wander...); guard if left
	//             out, since a named one keeps to its place as a boss or a keeper would
	//   set       optional: its own fields over its kind's ({ hostile: true }), as a Test Box's entities' set
	// In its space it stands on the floor nearest the space's middle that one walks to and back from (the walk's),
	// with three blocks of room (the tallest kind's), never within SpawnClear of where the player comes in, nor on
	// another of the cast. A cast that can't be placed is a loud error naming it: never left out.
	let Fields = [ 'name', 'kind', 'at', 'mode', 'set' ];
	let Required = [ 'name', 'kind', 'at' ];
	let Room = 3;		// blocks of air one stands in: the tallest kind's (2.8)
	let SpawnClear = 6;	// blocks from where the player comes in that none of the cast stands
	// What the filter sees of each space (js/compose.js, Space): its own fields, and its purpose's tags (the area's
	// tables, js/tables.js).
	let SpaceFields = [ 'id', 'purpose', 'tags', 'envelope', 'role', 'deploys', 'volume', 'builders', 'dwellers' ];

	let parts = () => {
		if( typeof CarveParts === 'undefined' ) throw new Error( 'Cast: CarveParts (js/carve.js) isn\'t loaded: load carve.js before cast.js runs' );
		return CarveParts;
	};

	let Cast = {
		Fields: Fields,
		SpaceFields: SpaceFields,
		// A commission's cast checked as given (where: who gave it, for the error).
		check(cast,where) {
			if( !Array.isArray( cast ) ) throw new Error( where+': the cast is '+JSON.stringify( cast )+', not a list (js/cast.js)' );
			let names = {};
			for( let e of cast ) {
				let who = where+': the cast\'s '+JSON.stringify( e && e.name );
				if( !e || typeof e != 'object' ) throw new Error( where+': a cast entry is '+JSON.stringify( e )+', not { '+Fields.join(', ')+' }' );
				for( let f of Object.keys( e ) ) if( !Fields.includes( f ) ) throw new Error( who+' has '+f+', not one of '+Fields.join(', ')+' (js/cast.js)' );
				for( let f of Required ) if( e[f] === undefined ) throw new Error( who+' has no '+f+' (js/cast.js)' );
				if( typeof e.name != 'string' || !e.name.trim() ) throw new Error( who+': its name isn\'t a word' );
				if( names[e.name] ) throw new Error( where+': two of the cast are named '+e.name );
				names[e.name] = true;
				if( typeof e.kind != 'string' ) throw new Error( who+': its kind '+JSON.stringify( e.kind )+' isn\'t a kind\'s name (Senses, js/entities.js)' );
				if( !e.at || typeof e.at != 'object' || Array.isArray( e.at ) ) throw new Error( who+': at is '+JSON.stringify( e.at )+', not a filter over spaces (js/updates.js)' );
				for( let f of Object.keys( e.at ) ) if( !f.startsWith( '$' ) && !SpaceFields.includes( f.split('.')[0] ) ) throw new Error( who+': at filters '+f+', not a space\'s field ('+SpaceFields.join(', ')+')' );
				if( e.mode !== undefined && typeof e.mode != 'string' ) throw new Error( who+': mode '+JSON.stringify( e.mode )+' isn\'t a mode\'s name' );
				if( e.set !== undefined && ( !e.set || typeof e.set != 'object' || Array.isArray( e.set ) ) ) throw new Error( who+': set is '+JSON.stringify( e.set )+', not its fields' );
			}
			return cast;
		},
		// Space s as the filters see it.
		spaceDoc(comp,s) {
			let doc = {};
			for( let f of SpaceFields ) doc[f] = f == 'tags' ? comp.tables.purpose( s.purpose ).tags : s[f];
			return doc;
		},
		// The cast placed in the carving c of the composition comp: c.cast, [{ name, kind, at (a grid block, its
		// feet), space (its id), purpose (its space's), mode, set }], which the entities stand up (js/entities.js).
		place(c,comp) {
			let { Mat, isOpen } = parts(), g = c.grid, walk = c.walked, cast = comp.spec.cast;
			if( !walk ) throw new Error( 'Cast: the carving wasn\'t walked (the Finish\'s walk step keeps c.walked): the cast stands only where one walks' );
			let frames = c.frames || new Uint8Array( g.mat.length );	// genuinely none in an area laid with no halls (a cavern's)
			let taken = [ c.spawn ];
			let out = [];
			for( let e of cast ) {
				let picked = comp.spaces.filter( s => Updates.matches( Cast.spaceDoc( comp, s ), e.at ) );
				if( !picked.length ) throw new Error( 'Cast: no space of '+comp.spec.organizer+' '+comp.spec.areaKind+' '+comp.spec.seed+' is '+JSON.stringify( e.at )+' for '+e.name+' the '+e.kind+'; its spaces: '+comp.spaces.map( s => s.id+' '+s.purpose+( s.role ? ' ('+s.role+')' : '' ) ).join(', ') );
				let r = new Random.PseudoGenerator();
				r.seed( mixSeed( comp.spec.seed, comp.spec.areaKind, 'cast', e.name ) );
				// Where to stand in space s, or null: nearest its middle.
				let spotIn = (s) => {
					let [x0,y0,z0,x1,y1,z1] = s.box, mx = ( x0+x1 )/2, my = ( y0+y1 )/2, best = null;
					for( let x=x0 ; x<x1 ; ++x ) for( let y=y0 ; y<y1 ; ++y ) for( let z=z0 ; z<z1 ; ++z ) {
						if( !g.has( x, y, z-1 ) || !g.has( x, y, z+Room-1 ) ) continue;
						let i = g.index( x, y, z );
						if( !walk.reached.seen[i] || !walk.back[i] || frames[i] ) continue;
						let under = g.get( x, y, z-1 );
						if( under == Mat.OPEN || isOpen( under ) ) continue;	// on a floor
						let room = true;
						for( let k=0 ; k<Room ; ++k ) if( g.get( x, y, z+k ) != Mat.OPEN ) room = false;
						if( !room ) continue;
						if( taken.some( (t,j) => Math.hypot( t[0]-x, t[1]-y, t[2]-z ) < ( j == 0 ? SpawnClear : 2 ) ) ) continue;
						let d = Math.hypot( x+0.5-mx, y+0.5-my );
						if( !best || d < best.d ) best = { d: d, at: [ x, y, z ] };
					}
					return best;
				};
				// The spaces picked, in the seed's order: the first with a place to stand.
				let order = picked.slice(), s = null, best = null;
				for( let k=order.length-1 ; k>0 ; --k ) { let j = r.intRange( 0, k+1 ); [ order[k], order[j] ] = [ order[j], order[k] ]; }
				for( let o of order ) if( ( best = spotIn( o ) ) ) { s = o; break; }
				if( !best ) throw new Error( 'Cast: '+e.name+' the '+e.kind+' has no place to stand in '+picked.map( o => o.id+' ('+o.purpose+')' ).join(', ')+': no floor there one walks to and back from with '+Room+' blocks of air, '+SpawnClear+' from where one comes in, 2 from the rest of the cast' );
				taken.push( best.at );
				// mode: optional, guard (above).
				out.push( { name: e.name, kind: e.kind, at: best.at, space: s.id, purpose: s.purpose, mode: e.mode || 'guard', set: e.set || null } );
			}
			return c.cast = out;
		},
		text(cast) {
			return cast.length ? 'cast: '+cast.map( e => e.name+' the '+e.kind+' in '+e.space+' ('+e.purpose+') at ('+e.at+'), '+e.mode ).join('; ') : 'cast: none';
		},
	};

	return { Cast: Cast };
});
