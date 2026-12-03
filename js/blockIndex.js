Module.add('blockIndex',function() {

	// A sparse index from a world block to the entries there (Ken, 2 Dec 2026, t20: "can we unify
	// our spatial lookups? or at least use a common base class?"). Keyed by the block's own number
	// in the world (World.index), so one Map lookup finds what's in a block: no list walked to ask
	// what's here or near here. Entries are whatever the user files (a trap's part, a lit flame, a
	// blocking spear); a block may hold several.
	//
	//   let ix = new BlockIndex( world, 'what it holds' )	(the name is for its errors)
	//   ix.add( x, y, z, entry )	ix.remove( x, y, z, entry )	ix.clear()
	//   ix.at( x, y, z )			the entries there: an array, empty if none (never null)
	//   ix.has( x, y, z )			whether any
	//   ix.near( x, y, z, r, rz, out )	the entries in the blocks within r across and rz up or down,
	//								into out (the caller's array, emptied first); how many
	//   ix.count					entries filed
	//
	// Queries allocate nothing: at() hands back the block's own array (or one shared empty one),
	// and near() fills the caller's. Only add() and remove() allocate, when a block gets its first
	// entry or loses its last, which happen as things change, not every frame.
	//
	// What uses it: the traps' watched blocks (Traps.watched), the lit flames minds flee
	// (Traps.flames: js/monsters.js, fireNear and its routes), the extended spears no body walks into
	// (Traps.bars: js/body.js and the monsters' routes). Others that could move onto it later (not
	// yet): the floor paint's masks (js/floorPaint.js), the things lying about (Play.things, which
	// the wall spear's button now looks through for gold), and where the monsters stand (the
	// monsters' passing and separate, which look at every other monster).
	let Empty = Object.freeze( [] );

	class BlockIndex {
		constructor(world,name) {
			if( !world || typeof world.index != 'function' ) throw new Error( 'BlockIndex '+name+': needs the world (its blocks are keyed by World.index)' );
			this.world = world;
			this.name = name;
			this.map = new Map();	// block number → [ entries ]
			this.count = 0;
		}
		key(x,y,z) {
			if( !this.world.inside( x, y, z ) ) throw new Error( 'BlockIndex '+this.name+': block '+x+','+y+','+z+' is outside the world (0..'+(this.world.sx-1)+', 0..'+(this.world.sy-1)+', 0..'+(this.world.sz-1)+')' );
			return this.world.index( x, y, z );
		}
		add(x,y,z,entry) {
			let k = this.key( x, y, z ), list = this.map.get( k );
			if( !list ) this.map.set( k, list = [] );
			list.push( entry );
			++this.count;
			return entry;
		}
		remove(x,y,z,entry) {
			let k = this.key( x, y, z ), list = this.map.get( k ), i = list ? list.indexOf( entry ) : -1;
			if( i < 0 ) throw new Error( 'BlockIndex '+this.name+': removing an entry from block '+x+','+y+','+z+' that isn\'t filed there' );
			list[i] = list[ list.length-1 ];
			list.pop();
			if( !list.length ) this.map.delete( k );
			--this.count;
		}
		clear() { this.map.clear(); this.count = 0; }
		// Outside the world nothing is filed (add refuses it), so a block out there holds nothing:
		// a body falling out of the world asks, and the answer is genuinely none.
		at(x,y,z) {
			if( !this.count || !this.world.inside( x, y, z ) ) return Empty;
			return this.map.get( this.world.index( x, y, z ) ) || Empty;
		}
		has(x,y,z) { return this.at( x, y, z ).length > 0; }
		near(x,y,z,r,rz,out) {
			out.length = 0;
			if( !this.count ) return 0;
			for( let bx=x-r ; bx<=x+r ; ++bx ) for( let by=y-r ; by<=y+r ; ++by ) for( let bz=z-rz ; bz<=z+rz ; ++bz ) {
				let list = this.at( bx, by, bz );
				for( let i=0 ; i<list.length ; ++i ) out.push( list[i] );
			}
			return out.length;
		}
	}

	return {
		BlockIndex: BlockIndex,
	};
});
