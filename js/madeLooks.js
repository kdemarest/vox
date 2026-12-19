Module.add('madeLooks',function() {

	// Looks made for community's item kinds by the maker (tools/make.js; design.md, the placeholder plan, S5; manuals/make.md).
	// WRITTEN BY tools/make.js ONLY: never edit it by hand. To send a look back, `node tools/make.js --redo <id> "why"`.
	//
	// Each made look is a placeholder item kind's (js/itemKinds.js, placeholder: true), keyed by its id:
	//   sprites  id: { rows, pile, plugs }: rows, 12 of 12 letters of Palette (js/play.js), '.' clear, what it looks like
	//            carried (play.js takes it in as the sprite made_<its id>, Things); pile, how many lie in one slot
	//            (PileMax); plugs, whether it stops a wall spear's hole (js/traps.js, Plugs): both as the worker said
	//   pieces   id: { planks, cells: [ { at: [x,y,z], parts: [ [ z0, z1, x0, x1, y0, y1, texture, more? ] ] } ] }: what it
	//            looks like standing, a town piece (js/dataPieces.js takes it into TownPieces), in 16ths of its frame, a
	//            texture by its name in media/block/ (oak_planks); more { top: [x0,x1,y0,y1], collide: false }; planks,
	//            what building it costs (js/dataBlocks.js takes it into Buildables), set by the maker's rule
	// A placeholder kind with a look is made as any other (js/play.js, thing; js/dataBlocks.js, Buildables).

	let MadeLooks = /* made */ {"sprites":{},"pieces":{}} /* end made */;

	// Checked as loaded, its shape only: whose they are is checked where the item kinds are (js/play.js, kindsCheck).
	let bad = (why) => new Error( 'MadeLooks (js/madeLooks.js, written by tools/make.js): '+why );
	if( !MadeLooks.sprites || !MadeLooks.pieces ) throw bad( 'it has sprites and pieces' );
	for( let id in MadeLooks.sprites ) {
		let { rows, pile, plugs } = MadeLooks.sprites[id];
		if( !Array.isArray( rows ) || rows.length != 12 || rows.some( r => typeof r != 'string' || r.length != 12 ) ) throw bad( 'the sprite of '+id+' is not 12 rows of 12' );
		if( !Number.isInteger( pile ) || pile < 1 || typeof plugs != 'boolean' ) throw bad( 'the sprite of '+id+' says pile (a whole number, 1 or more) and plugs (true or false)' );
	}
	for( let id in MadeLooks.pieces ) {
		let p = MadeLooks.pieces[id];
		if( !( p.planks > 0 ) || !Array.isArray( p.cells ) || !p.cells.length ) throw bad( 'the piece of '+id+' has planks and cells' );
		for( let c of p.cells ) if( !Array.isArray( c.at ) || c.at.length != 3 || !Array.isArray( c.parts ) || !c.parts.length ) throw bad( 'a cell of '+id+'\'s piece has at [x,y,z] and parts' );
	}
	// A made piece's key among the town pieces, and a made sprite's name: from its id, so neither meets a hand-made one.
	let madeKey = (id) => 'made_'+id.replace( /[^a-z0-9]+/g, '_' );

	return {
		MadeLooks: MadeLooks,
		madeKey: madeKey,
	};
});
