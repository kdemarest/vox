Module.add('tables',function() {

	// An area's tables (Ken, 13 Dec 2026): vox's tables, updated for the area before anything of it is built. The
	// area's conditions (js/depths.js: its depth, warmth and band) pick vox's own updates (a frozen area's shops get a
	// hearth); then the game's (community's, when it sends any); then the area's commission's (its spec's updates:
	// what the AI that commissioned it asked for). Each update is MongoDB's updateMany, in data (js/updates.js):
	//
	//   { by: who and why, said in errors and the text,
	//     table: one of TableNames,
	//     area: a filter on the area's conditions (optional: every area), e.g. { band: { $in: [ 'frozen', 'cold' ] } },
	//     where: a filter on the table's rows (optional: every row), each row seen with its name, e.g. { tags: 'shop' },
	//     update: what to change in each, e.g. { $push: { 'dress.must': 'hearth' } } }
	//
	// An update whose area matches but whose where picks no row throws (a misspelt tag), as does a row its update
	// leaves broken (Purposes.check). Each row keeps the updates that changed it (Tables.updatedBy), and the
	// composition's text says them. Who reads a table reads the area's (Tables.forArea), never vox's own: the theme's
	// purposes (Styles.roomTheme, js/purposes.js), the dressing's (js/dress.js), a standing room's (js/standingRoom.js).

	// The tables updates may change, each its rows (vox's own, as loaded), and the fields an update may not change
	// (what the composition checks against vox's own rows: a space's envelope, js/compose.js).
	let TableNames = {
		purposes: { rows: () => Purposes.table, fixed: [ 'envelopes', 'sheathed' ], check: (name,row,where) => Purposes.check( name, row, where ) },
	};

	// The pieces that warm a room (js/depths.js, Fires), which a cold room's hearth isn't wanted beside.
	let FireNames = Object.keys( Fires );
	// vox's own updates, by the area's conditions.
	let VoxUpdates = [
		{ by: 'vox: a cold town\'s shops and halls keep a fire (Ken, 13 Dec 2026)',
			table: 'purposes', area: { band: { $in: [ 'frozen', 'cold' ] } },
			where: { tags: { $in: [ 'shop', 'public' ] }, 'dress.must': { $nin: FireNames } },
			update: { $push: { 'dress.must': 'hearth' } } },
	];
	// The game's (community's): none sent yet.
	let GameUpdates = [];

	let UpdateFields = [ 'by', 'table', 'area', 'where', 'update' ];
	let checkUpdate = (u,where) => {
		if( !u || typeof u != 'object' ) throw new Error( where+': an update is { by, table, area, where, update }, not '+JSON.stringify( u )+' (js/tables.js)' );
		for( let k in u ) if( !UpdateFields.includes( k ) ) throw new Error( where+': an update has '+k+', not one of '+UpdateFields.join(', ')+' (js/tables.js)' );
		if( typeof u.by != 'string' || !u.by ) throw new Error( where+': an update says by whom and why (by), '+JSON.stringify( u ) );
		if( !TableNames[u.table] ) throw new Error( where+': '+u.by+': table '+u.table+', not one of '+Object.keys( TableNames ).join(', ')+' (js/tables.js, TableNames)' );
		if( !u.update ) throw new Error( where+': '+u.by+': no update' );
		return u;
	};
	let rowOf = (name,row) => Object.assign( { name: name }, row );

	// vox's own updates checked as loaded: each picks some row of its table, whatever the area.
	for( let u of VoxUpdates.concat( GameUpdates ) ) {
		checkUpdate( u, 'Tables, as loaded' );
		let rows = TableNames[u.table].rows();
		if( !Object.keys( rows ).some( n => Updates.matches( rowOf( n, rows[n] ), u.where || {}, u.by ) ) ) throw new Error( 'Tables: '+u.by+' picks no row of '+u.table+' (js/tables.js)' );
	}

	let Tables = {
		VoxUpdates: VoxUpdates,
		GameUpdates: GameUpdates,
		names: () => Object.keys( TableNames ),
		// The area's tables: { conditions (Climate.ofArea), purposes (the table as updated), updatedBy { table:
		// { row: [ by ] } }, purpose(name), text() }. spec: Compose.area's; its updates, optional (an area no AI
		// commissioned has none), the commission's.
		forArea(spec) {
			let conditions = Climate.ofArea( spec );
			if( spec.updates !== undefined && !Array.isArray( spec.updates ) ) throw new Error( 'Tables: the spec\'s updates are '+JSON.stringify( spec.updates )+', not a list (js/tables.js)' );
			let out = { conditions: conditions, updatedBy: {} };
			for( let t in TableNames ) { out[t] = TableNames[t].rows(); out.updatedBy[t] = {}; }
			let all = VoxUpdates.concat( GameUpdates, ( spec.updates || [] ).map( u => checkUpdate( u, 'Tables, the commission\'s' ) ) );
			for( let u of all ) {
				if( u.area && !Updates.matches( conditions, u.area, u.by+' (area)' ) ) continue;
				let T = TableNames[u.table], rows = out[u.table], next = Object.assign( {}, rows ), picked = 0;
				for( let name in rows ) {
					if( !Updates.matches( rowOf( name, rows[name] ), u.where || {}, u.by ) ) continue;
					let row = Updates.apply( rows[name], u.update, u.by+', '+u.table+'.'+name );
					for( let f of T.fixed ) if( JSON.stringify( row[f] ) !== JSON.stringify( rows[name][f] ) ) throw new Error( 'Tables: '+u.by+' changes '+u.table+'.'+name+'.'+f+', which updates may not (the composition checks vox\'s own; js/tables.js)' );
					T.check( name, row, 'Tables, after '+u.by );
					next[name] = row;
					( out.updatedBy[u.table][name] = out.updatedBy[u.table][name] || [] ).push( u.by );
					++picked;
				}
				if( !picked ) throw new Error( 'Tables: '+u.by+' picks no row of '+u.table+' in this area ('+Climate.text( conditions )+'; js/tables.js)' );
				out[u.table] = next;
			}
			out.purpose = (name) => {
				if( !out.purposes[name] ) throw new Error( 'Tables: no purpose '+name+' (js/purposes.js)' );
				return out.purposes[name];
			};
			out.text = () => {
				let lines = [ Climate.text( conditions ) ];
				for( let t in out.updatedBy ) for( let name of Object.keys( out.updatedBy[t] ).sort() ) lines.push( t+'.'+name+': '+out.updatedBy[t][name].join('; ') );
				return lines.join('\n');
			};
			return out;
		},
	};

	return { Tables: Tables };
});
