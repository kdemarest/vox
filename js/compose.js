Module.add('compose',function() {

	// The composition of an area (design.md, Words, and Composing areas; Ken, 7 Dec 2026): the new way
	// every area is put together, written beside the old one (Ken, 9 Dec 2026: "a parallel writing of
	// the new system, rather than a refactor"), played with ?gen=2 until it did everything the old one
	// did; since the swap (M7, 9 Dec 2026) the only one.
	//
	// An area is Volumes holding Spaces, which Organizers place and Connectors join; Cuts run through
	// it across its volumes; then the one Finish (js/finish.js) runs over it. A Composition keeps all of
	// them as records, so every step after reads one kind of thing, whatever organized the area:
	//   Volume     what spaces are put in: the rock, a cavern, a room, a building's inside, a district.
	//              Volumes nest (parent). Each says whether and how each cut may cross it (cuts).
	//   Space      a box of blocks with a purpose, its envelope (carved, built or open) and where it
	//              deploys (in rock, on a floor, into a wall, high on a wall, in the air).
	//   Connector  what joins two spaces (or a space and a connector, or a space and another area): a
	//              doorway, a hall, a stair, a ladder, a balcony, a rat tunnel, a lane, a bridge, a teleporter.
	//   Cut        what runs through the finished area across its volumes: the chasm, the river, the
	//              pit's shaft.
	// The blocks themselves are in comp.carving, a Carving (js/carve.js): what the Finish's steps and
	// the game read. For the dungeon organizers (js/organizers.js) it is the real one, its spaces built
	// by Carving.buildSpaces; for the Test Box, the box's own (js/box.js, TestBox.lay).
	//
	// M1 (9 Dec 2026): dungeons (the blu's, the pit's) and the Test Box compose here, their organizers
	// wrapping today's story, layout, rooms and halls, and the Finish running the old finishing steps in
	// their order: so a dungeon of either composition was the same dungeon, block for block
	// (tools/gensame.js proved it until the swap). M2 (9 Dec 2026): towns, by their
	// springs (js/organizeTown.js) in the cavern volume (js/cavern.js). The Massive (M3) comes next.
	//
	//   let comp = Compose.area( { organizer: 'blu', areaKind: 'crypt', seed: 7 }, { lookAnyway: true } );
	//   comp.carving.toWorld( world, false );
	//
	// Every area is composed here since the swap (M7, 9 Dec 2026): the old composition (Carving.build,
	// Town.build, Massive.build) was deleted.

	let Envelopes = [ 'carved', 'built', 'open', 'fenced' ];	// fenced: a pen's (js/standingRoom.js, Envelopes)
	// What each envelope asks of the ground round it, for the planners that lay spaces at heights
	// (js/planner.js; Ken, 9 Dec 2026: "filling in gaps of raised areas might be a flag on envelopes?"):
	//   canyon  open ground between two spaces raised above it, or between one and the rock, narrower
	//           than this many blocks is filled to the raised one (no canyon too narrow to fight in);
	//           and two raised spaces touch or keep this far apart. 0: no rule.
	// Only open ground has one so far: the Massive's hub (js/organizeMassive.js).
	let EnvelopeRules = {
		carved:	{ canyon: 0 },
		built:	{ canyon: 0 },
		open:	{ canyon: 6 },	// the Massive's Gap (js/massive.js), as it was
		fenced:	{ canyon: 0 },
	};
	for( let e of Envelopes ) if( !EnvelopeRules[e] ) throw new Error( 'EnvelopeRules: no rules for the envelope '+e+' (js/compose.js)' );
	let Deploys = [ 'rock', 'floor', 'wall', 'high', 'air' ];
	let ConnectorKinds = [ 'doorway', 'hall', 'stair', 'ladder', 'balcony', 'tunnel', 'passage', 'lane', 'bridge', 'teleporter', 'lift' ];
	let CutKinds = [ 'chasm', 'river', 'shaft' ];
	let Beyonds = [ 'rock', 'air' ];	// Volume.beyond
	// How a cut may cross a volume (Volume.cuts: each cut kind → one of these, or null: it may not).
	//   chasm 'pull'   the far side pulled apart along a line (js/rift.js, Pull: Method B)
	//   river 'carve'  its course carved through, with its banks (js/river.js)
	let CutWays = { chasm: [ 'pull' ], river: [ 'carve' ], shaft: [ 'own' ] };

	let need = (o,fields,what) => {
		for( let f of fields ) if( o[f] === undefined ) throw new Error( what+': no '+f+' (js/compose.js)' );
	};
	let isBox = (b) => Array.isArray(b) && b.length == 6 && b.every( Number.isInteger ) && b[0] < b[3] && b[1] < b[4] && b[2] < b[5];

	class Volume {
		// id; kind (rock, cavern, room, building, district, box); box [x0,y0,z0,x1,y1,z1) of blocks, or
		// null where it's the whole area (the rock round a dungeon: its grid); parent, the id of the
		// volume it's in (null: the area's own); cuts { chasm, river }: how each may cross it (CutWays),
		// null where it may not, and why when none may (a pit's rock: its shaft is its cut); literal,
		// true where its blocks are exactly as said and the Finish changes none of them (a Test Box's:
		// its terrain is what's tested), else false; wallLights, what becomes of a light on a wall left
		// with no wall beside it: 'drop', it goes (the rock's: its wall was cut away), or 'hang', it hangs
		// in mid air as a lantern (a cavern's: a font set on a landing out in the open; js/oilLights.js).
		// flood, genuinely optional (most volumes don't flood): { base, depth }, water over its open blocks
		// from its floor (Carving.flood: FloodTops; the Finish's flood step, design.md, Kits, K5). beyond, the
		// area's own volume's alone: what the world holds where the area built nothing (Carving.toWorld),
		// 'rock' (dug into, since every plain block digs: Ken, 11 Dec 2026), bedrock at the grid's edge, or
		// 'air' (a Test Box's: its blocks are as said). sites, genuinely optional (only a cavern's has them so far): its
		// own ground's and rock's, as SiteNames' cavern (js/finish.js; Ken, 13 Dec 2026: "the giant cave around a town or a
		// massive is natural"), functions read when asked. gouges, genuinely optional (a town's cavern's so far): a row of Gouges
		// (js/cavern.js), dug in its walls by the Finish's gouges step. wallLightsUpTo, genuinely optional (most volumes keep every
		// light they're given): a whole number of blocks; a light on its own rock (a cavern's wall) more than that over the ground
		// under it goes, by the Finish's high wall lights step (Carving.dropHighWallLights; Ken, 16 Dec 2026: "it is more beautiful
		// when there is not a bunch of lights up high"). Only a volume with sites says it: its own is what tells its rock.
		constructor(o) {
			need( o, [ 'id', 'kind', 'box', 'parent', 'cuts', 'literal', 'wallLights' ], 'Volume '+o.id );
			if( o.parent === null ? !Beyonds.includes( o.beyond ) : o.beyond !== undefined ) throw new Error( 'Volume '+o.id+': beyond is '+o.beyond+'; the area\'s own volume (parent null) says '+Beyonds.join(' or ')+', and only it' );
			if( o.wallLights != 'drop' && o.wallLights != 'hang' ) throw new Error( 'Volume '+o.id+': wallLights is '+o.wallLights+', not drop or hang' );
			if( typeof o.literal != 'boolean' ) throw new Error( 'Volume '+o.id+': literal is '+o.literal+', not true or false' );
			if( o.wallLightsUpTo !== undefined ) {	// genuinely optional, as above
				if( !( Number.isInteger( o.wallLightsUpTo ) && o.wallLightsUpTo >= 0 ) ) throw new Error( 'Volume '+o.id+': wallLightsUpTo is '+o.wallLightsUpTo+', not a whole number of blocks, 0 or more' );
				if( !o.sites ) throw new Error( 'Volume '+o.id+': wallLightsUpTo is '+o.wallLightsUpTo+', but it gives no sites, whose own tells its rock (SiteNames\' cavern, js/finish.js)' );
			}
			for( let k in o.cuts ) {
				if( k == 'why' ) continue;
				if( !CutWays[k] ) throw new Error( 'Volume '+o.id+': cuts.'+k+' is no cut (CutKinds: '+CutKinds.join(', ')+')' );
				if( o.cuts[k] !== null && !CutWays[k].includes( o.cuts[k] ) ) throw new Error( 'Volume '+o.id+': cuts.'+k+' is '+o.cuts[k]+', not '+CutWays[k].join(' or ')+' or null' );
			}
			if( o.box !== null && !isBox( o.box ) ) throw new Error( 'Volume '+o.id+': box '+JSON.stringify(o.box)+' is not [x0,y0,z0,x1,y1,z1) of whole blocks' );
			Object.assign( this, o );
		}
		// How cut kind k may cross this volume, or null.
		crossedBy(k) {
			if( this.cuts[k] === undefined ) throw new Error( 'Volume '+this.id+' says nothing of the '+k+' (cuts.'+k+': a way, or null)' );
			return this.cuts[k];
		}
	}

	class Space {
		// id; volume, the id of the volume it's in; envelope (Envelopes); deploys (Deploys); purpose (a
		// room's: a library, an ossuary...); role (entry, climax, home, key, treasure, main, or null: what
		// it is in the story); box [x0,y0,z0,x1,y1,z1) of blocks round it; piece, the piece it was built
		// as (a RoomPiece, js/carve.js) or null where it was laid otherwise (a box's); source, the old
		// record it stands for (a layout's room), for the steps that still read those. The purpose is one
		// of Purposes (js/purposes.js), and lets the envelope; builders and dwellers, the styles of those
		// who built it and who dwell in it now (Styles, js/purposes.js).
		constructor(o) {
			need( o, [ 'id', 'volume', 'envelope', 'deploys', 'purpose', 'role', 'box', 'piece', 'source', 'builders', 'dwellers' ], 'Space '+o.id );
			if( !Envelopes.includes( o.envelope ) ) throw new Error( 'Space '+o.id+': envelope '+o.envelope+', not one of '+Envelopes.join(', ') );
			let p = Purposes.of( o.purpose );
			if( !p.envelopes.includes( o.envelope ) ) throw new Error( 'Space '+o.id+': a '+o.purpose+' is '+p.envelopes.join(' or ')+' (Purposes, js/purposes.js), not '+o.envelope );
			Styles.of( o.builders ); Styles.of( o.dwellers );
			if( !Deploys.includes( o.deploys ) ) throw new Error( 'Space '+o.id+': deploys '+o.deploys+', not one of '+Deploys.join(', ') );
			if( !isBox( o.box ) ) throw new Error( 'Space '+o.id+': box '+JSON.stringify(o.box)+' is not [x0,y0,z0,x1,y1,z1) of whole blocks' );
			Object.assign( this, o );
		}
	}

	class Connector {
		// id; kind (ConnectorKinds); joins [a, b]: the ids of the spaces or connectors it joins, or of an
		// area ('area:town') for a teleporter out; envelope (a hall's carved), or null where it has none
		// (a doorway, a teleporter); lock, the story's lock on it (its id) or null; piece, what it was built
		// as (a Hall, js/hall.js) or null; source, the old record it stands for.
		constructor(o) {
			need( o, [ 'id', 'kind', 'joins', 'envelope', 'lock', 'piece', 'source' ], 'Connector '+o.id );
			if( !ConnectorKinds.includes( o.kind ) ) throw new Error( 'Connector '+o.id+': kind '+o.kind+', not one of '+ConnectorKinds.join(', ') );
			if( !Array.isArray( o.joins ) || o.joins.length != 2 ) throw new Error( 'Connector '+o.id+': joins '+JSON.stringify(o.joins)+', not two ids' );
			if( o.envelope !== null && !Envelopes.includes( o.envelope ) ) throw new Error( 'Connector '+o.id+': envelope '+o.envelope+', not one of '+Envelopes.join(', ')+' or null' );
			Object.assign( this, o );
		}
	}

	class Cut {
		// id; kind (CutKinds); way (CutWays[kind]); crosses, the ids of the volumes it was let cross;
		// made, what cutting it made (the river's River, the chasm's Pull, the shaft's what Pit.cut gave), or
		// null until the Finish cuts it; own, for an organizer's own cut (the pit's shaft): (carving) => made.
		constructor(o) {
			need( o, [ 'id', 'kind', 'way', 'crosses', 'made' ], 'Cut '+o.id );
			if( !CutKinds.includes( o.kind ) ) throw new Error( 'Cut '+o.id+': kind '+o.kind+', not one of '+CutKinds.join(', ') );
			if( !CutWays[o.kind].includes( o.way ) ) throw new Error( 'Cut '+o.id+': way '+o.way+', not '+CutWays[o.kind].join(' or ') );
			if( o.way == 'own' && typeof o.own != 'function' ) throw new Error( 'Cut '+o.id+': its way is its organizer\'s own, but it has no own(carving)' );
			Object.assign( this, o );
		}
	}

	// One area being composed: its spec, its records, its blocks (carving) and what the Finish did.
	class Composition {
		// spec: { organizer: a name in Organizers, areaKind (crypt, sewer...; the box's: its own), seed,
		// and the organizer's own: storyPlan (blu, pit: a StoryPlans entry changed, as ?dilapidated=1 and
		// ?traps= and the tools' configurations change it; StoryPlans[areaKind] if left out), box (box: its
		// TestBox spec); story, optional: the area's story from community's card (js/community.js); depth, the
		// depth it stands at (js/depths.js: 0 the mountain tops, play's 7), whose warmth its tables are updated by;
		// updates and cast, optional, its commission's (js/tables.js, js/cast.js); source, optional, a commission's ask for a hot place
		// or the moon's cold (Climate.ofArea) }.
		constructor(spec) {
			if( !spec || !Organizers[spec.organizer] ) throw new Error( 'Composition: organizer '+( spec && spec.organizer )+' is not one of '+Object.keys(Organizers).join(', ')+' (Organizers, js/organizers.js)' );
			if( spec.depth === undefined ) throw new Error( 'Composition: '+spec.organizer+' '+spec.areaKind+' '+spec.seed+' has no depth (js/depths.js: 0 the mountain tops, '+Depths.play+' where play starts): every area stands at one' );
			this.spec = spec;
			// Its tables, updated by its conditions and its commission (js/tables.js): what all that builds it reads.
			this.tables = Tables.forArea( spec );
			if( spec.cast !== undefined ) Cast.check( spec.cast, 'Composition ('+spec.organizer+' '+spec.areaKind+' '+spec.seed+')' );	// optional: placed by the Finish (js/cast.js)
			// What of community's story vox doesn't read yet (Community.unread), kept and printed (text). The
			// story is genuinely optional: no card has sent the player to most areas.
			this.storyUnread = spec.story === undefined ? [] : Community.unread( Community.check( spec.story, 'Composition ('+spec.organizer+')' ) );
			this.volumes = [];
			this.spaces = [];
			this.connectors = [];
			this.cuts = [];
			this.byId = {};
			this.organizer = null;	// what organized it (Organizers), with what it made on the way (a dungeon's story, layout, interiors)
			this.carving = null;	// the blocks: the organizer's (organize)
			// How the walk is held to (the Finish's walk step): 'check', walked from the spawn and held to
			// the walk check (Carving.check: every waypoint reached, every Notable in a tap, sealed); or
			// 'walk', walked only, for the entities' Nav (a Test Box's terrain is itself what's tested).
			this.walk = null;
			// What the organizer found wrong as it organized (the town's lanes: Town.reach2d), held to as the
			// walk check is (the Finish's walk step); and the title the problems go under (brokenTitle: 'Town seed
			// 3 is broken'), or null, where the walk check's own message is the whole of it (a dungeon's).
			this.problems = [];
			this.brokenTitle = null;
			this.ran = [];			// the Finish's steps that ran, in order
			this.skipped = [];		// { step, why }: each step the Finish left out, and why (never silently)
			this.ms = { organize: 0, finish: 0 };
		}
		add(r) {
			if( this.byId[r.id] ) throw new Error( 'Composition: two records named '+r.id );
			this.byId[r.id] = r;
			let list = r instanceof Volume ? this.volumes : r instanceof Space ? this.spaces : r instanceof Connector ? this.connectors : r instanceof Cut ? this.cuts : null;
			if( !list ) throw new Error( 'Composition.add: '+r.id+' is no Volume, Space, Connector or Cut' );
			list.push( r );
			return r;
		}
		volume(o) { return this.add( new Volume(o) ); }
		space(o) { return this.add( new Space(o) ); }
		connector(o) { return this.add( new Connector(o) ); }
		cut(o) { return this.add( new Cut(o) ); }
		get(id) {
			let r = this.byId[id];
			if( !r ) throw new Error( 'Composition: no record '+id );
			return r;
		}
		// The layers' rooms, each built as a RoomPiece (js/carve.js), with its halls: what most finishing
		// steps work on (their doorways, lights, niches, sites). A Massive's districts are pieces too, but
		// not these.
		pieces() { return this.spaces.filter( s => s.piece instanceof CarveParts.RoomPiece ); }
		// Whether the area's volume is literal (Volume.literal): the Finish changes none of its blocks.
		literal() {
			let top = this.volumes.filter( v => v.parent === null );
			if( top.length != 1 ) throw new Error( 'Composition: '+top.length+' volumes are in no other ('+top.map( v => v.id ).join(', ')+'), not 1: the area\'s own' );
			return top[0].literal;
		}
		role(role) { return this.spaces.filter( s => s.role == role ); }
		// Every record joins what's there: a space's volume, a volume's parent, a connector's two ends (an
		// area's, 'area:...', is elsewhere), a cut's volumes; and the organizer set the blocks and the walk.
		check() {
			for( let v of this.volumes ) if( v.parent !== null && !( this.byId[v.parent] instanceof Volume ) ) throw new Error( 'Composition: volume '+v.id+' is in '+v.parent+', no volume' );
			for( let s of this.spaces ) if( !( this.byId[s.volume] instanceof Volume ) ) throw new Error( 'Composition: space '+s.id+' is in '+s.volume+', no volume' );
			for( let c of this.connectors ) for( let j of c.joins ) {
				if( j.startsWith('area:') ) continue;
				let r = this.byId[j];
				if( !( r instanceof Space || r instanceof Connector ) ) throw new Error( 'Composition: connector '+c.id+' joins '+j+', no space or connector' );
			}
			for( let c of this.cuts ) for( let v of c.crosses ) if( !( this.byId[v] instanceof Volume ) ) throw new Error( 'Composition: cut '+c.id+' crosses '+v+', no volume' );
			if( !this.carving ) throw new Error( 'Composition: organizer '+this.spec.organizer+' left no carving (its blocks)' );
			if( this.walk != 'check' && this.walk != 'walk' ) throw new Error( 'Composition: organizer '+this.spec.organizer+' set walk to '+this.walk+', not check or walk' );
			if( !this.volumes.length ) throw new Error( 'Composition: organizer '+this.spec.organizer+' made no volume' );
			return this;
		}
		text() {
			let count = (list,f) => { let n = {}; for( let r of list ) n[f(r)] = ( n[f(r)] || 0 ) + 1; return Object.keys(n).sort().map( k => n[k]+' '+k ).join(', '); };
			return 'composed by '+this.spec.organizer+' ('+this.ms.organize+' ms), finished ('+this.ms.finish+' ms):\n'+
				'  volumes: '+this.volumes.map( v => v.id+' ('+v.kind+( Object.keys(v.cuts).filter( k => k != 'why' && v.cuts[k] ).length ? ', crossed by '+Object.keys(v.cuts).filter( k => k != 'why' && v.cuts[k] ).map( k => k+' '+v.cuts[k] ).join(', ') : ', no cut crosses'+( v.cuts.why ? ': '+v.cuts.why : '' ) )+')' ).join('; ')+'\n'+
				'  spaces: '+this.spaces.length+' ('+count( this.spaces, s => s.envelope )+')\n'+
				'  connectors: '+( this.connectors.length ? count( this.connectors, c => c.kind ) : 'none' )+'\n'+
				'  cuts: '+( this.cuts.length ? this.cuts.map( c => c.kind+' ('+c.way+')' ).join(', ') : 'none' )+'\n'+
				'  tables: '+this.tables.text().split('\n').join('\n    ')+'\n'+
				'  finish: '+this.ran.join(', ')+( this.skipped.length ? '; left out: '+this.skipped.map( s => s.step+' ('+s.why+')' ).join('; ') : '' )+
				( this.spec.story ? '\n  story: community\'s '+this.spec.story.area+( this.storyUnread.length ? '; '+this.storyUnread.join('; ') : ', all read' ) : '' );
		}
	}

	// The organizers by name (js/organizers.js fills it): each a class made with the composition's
	// spec, whose organize(comp) places the spaces, builds their blocks into comp.carving, records them
	// (comp.volume, space, connector, cut) and sets comp.walk.
	let Organizers = {};

	let Compose = {
		// An area composed and finished. options: the Finish's (js/finish.js): lookAnyway, chasm, river,
		// classical.
		area(spec,options) {
			let comp = new Composition( spec );
			let t0 = Date.now();
			comp.organizer = new Organizers[spec.organizer]( spec );
			comp.organizer.organize( comp );
			comp.check();
			comp.ms.organize = Date.now() - t0;
			t0 = Date.now();
			Finish.run( comp, options || {} );
			comp.ms.finish = Date.now() - t0;
			return comp;
		},
	};

	return {
		Compose: Compose,
		Composition: Composition,
		Organizers: Organizers,
		ComposeParts: { Volume, Space, Connector, Cut, Envelopes, EnvelopeRules, Deploys, ConnectorKinds, CutKinds, CutWays },
	};
});
