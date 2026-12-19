Module.add('pieces',function() {

	// The town's pieces (Ken, 5 Dec 2026: "town objects, any that seem easy"): the objects in its
	// buildings and open places that were stand-ins (js/town.js, shells; TownVenues' standIns), made
	// as blocks of parts, as the obelisk and the moulding are (js/dataBlocks.js): boxes, each with its
	// own material (a part's own textureStem: Block.partsBounds), a taper where a box narrows upward.
	//
	// A piece is one or more cells, each a block. It is drawn in its own frame, facing front:
	//   x across, 0 at its left as one faces it, 16 at its right;
	//   y deep, 0 at its front (toward whoever faces it), 16 at its back (a wall it stands against);
	//   z up from its floor;
	// all in 16ths of a block (b, below). Its cells are at [x, y, z] in blocks from its anchor, the
	// block it was a stand-in in: y -1 is the block in front of it, z 1 the one over it. Each cell
	// is turned to each of the four ways a piece can face (Sides: FRONT faces y-, and so on), a block
	// for each, named PIECE_<NAME>_<cell>_<SIDE>; a symmetric piece (the same from every side) has
	// FRONT's only, named PIECE_<NAME>_<cell>.
	//
	// What it stands for (what): the names TownVenues gives its standIns (js/townVenues.js), and the
	// second plaza's statue (js/town.js); each name has at most one piece. A name with none stays a
	// stand-in: those are listed in StillStandIns, so a new stand-in's name is never quietly left out.
	//
	// Collision (js/body.js, Body.meets): each block solid as its whole cell, as most shaped blocks
	// are, unless the cell says collideParts (its parts' boxes, a part with collide false only seen):
	// a fountain's rim and pedestal are met, its water waded into.
	//
	// Fire (Ken, 5 Dec 2026, d1: the forge and the furnaces): a cell may give light (light, [r,g,b]
	// 0..15, as a block's) and glow where its textures say (glowMask: a texture's alpha of 128 or
	// less is drawn fully bright, so the embers texture's hot pixels glow and its cooled coals don't;
	// js/render.js). Its other parts' textures are opaque, so they light as usual.
	//
	// The textures: our own (tools/makeTextures.py). "Wood" in Delkus's deep is mushroom stalk
	// (guidance/Core Canon.md, "No timber below: stalk"), so the planks and posts here are stalk.

	let Sides = { FRONT: { x: 0, y: -1 }, BACK: { x: 0, y: 1 }, LEFT: { x: -1, y: 0 }, RIGHT: { x: 1, y: 0 } };
	// The side a piece faces whose front looks along the compass step x,y; a loud error for any other step.
	let sideFacing = (x,y) => {
		for( let side in Sides ) if( Sides[side].x === x && Sides[side].y === y ) return side;
		throw new Error( 'Pieces: '+x+','+y+' is no compass step a piece can face (Sides, js/dataPieces.js)' );
	};

	let T = (name) => 'block/'+name+'.png';
	let Stalk = T('oak_planks'), Log = T('oak_log'), LogTop = T('oak_log_top');
	let Post = [ LogTop, LogTop, Log, Log, Log, Log ];		// a stalk post: end grain top and bottom
	let Iron = T('forged_iron'), Stone = T('polished_andesite'), Dressed = T('polished_stone'), Fine = T('obelisk');
	let Rubble = T('rough_stone'), Sack = T('sacks'), Linen = T('linen'), Blanket = T('blanket'), Water = T('cistern_water');
	let Gem = T('diamond_block'), Ink = T('obsidian'), Roof = T('jungle_planks'), Runner = T('runner');
	let Stave = T('barrel_side'), StaveTop = T('barrel_top');
	let Wool = T('wool'), Curtain = T('curtain'), Canvas = T('canvas'), Crate = T('crate');
	let Salt = T('fine_salt');
	let Painting = T('painting'), Embers = T('embers'), Clay = T('clay'), Brick = T('bricks'), Sooty = T('grimy_bricks');

	// A part, in 16ths of the piece's frame: z0..z1 up, x0..x1 across, y0..y1 deep, its material
	// (one texture or six), and more: top [x0, x1, y0, y1] in 16ths (a taper), collide false.
	let b = (z0,z1,x0,x1,y0,y1,tex,more) => {
		let part = { indent: [ z0/16, z1/16, x0/16, x1/16, y0/16, y1/16 ], textureStem: tex };
		if( more && more.top ) part.top = more.top.map( v => v/16 );
		if( more && more.collide === false ) part.collide = false;
		return part;
	};
	// Four legs, w square, inset i from the sides and f from the front, k from the back, z0..z1.
	let legs = (z0,z1,w,i,f,k,tex) => [ [ i, f ], [ 16-i-w, f ], [ i, 16-k-w ], [ 16-i-w, 16-k-w ] ].map( ([x,y]) => b( z0, z1, x, x+w, y, y+w, tex ) );
	// An octagon, d across, between z0 and z1, its sides 0.4 of d long (a vat, a column).
	let octagon = (z0,z1,d,tex,more) => {
		let lo = 8-d/2, hi = 8+d/2, f = d*0.15, s0 = 8-d*0.3, s1 = 8+d*0.3;
		return [ b( z0, z1, lo+f, hi-f, lo+f, hi-f, tex, more ),
			b( z0, z1, lo, lo+f, s0, s1, tex, more ), b( z0, z1, hi-f, hi, s0, s1, tex, more ),
			b( z0, z1, s0, s1, lo, lo+f, tex, more ), b( z0, z1, s0, s1, hi-f, hi, tex, more ) ];
	};

	// A pixel circle's boxes (the classical columns, js/classical.js; as the mine's timbers, js/dataBlocks.js, MineTrunkSection): d across (even,
	// in 16ths), z0..z1 up, its middle at cx, cy; each row of it a strip across x, rows of one width one
	// box. y0..y1 clip it (an engaged column's back goes into the wall): optional, none clipped.
	let round = (d,z0,z1,tex,cx=8,cy=8,y0=-Infinity,y1=Infinity) => {
		if( d % 2 || d <= 0 ) throw new Error( 'Pieces: a round '+d+' across, not an even number of 16ths' );
		let r = d/2, w = [];
		for( let k=0 ; k<r ; ++k ) w.push( Math.round( Math.sqrt( r*r - (k+0.5)*(k+0.5) ) ) );
		let out = [], clip = (lo,hi,half) => {
			lo = Math.max( lo, y0 ); hi = Math.min( hi, y1 );
			if( hi > lo ) out.push( b( z0, z1, cx-half, cx+half, lo, hi, tex ) );
		};
		for( let k0=0 ; k0<r ; ) {
			let k1 = k0;
			while( k1 < r && w[k1] == w[k0] ) ++k1;
			if( w[k0] > 0 ) {
				if( k0 == 0 ) clip( cy-k1, cy+k1, w[0] );
				else { clip( cy+k0, cy+k1, w[k0] ); clip( cy-k1, cy-k0, w[k0] ); }
			}
			k0 = k1;
		}
		return out;
	};

	// A wheel standing in the x-z plane (a spinning wheel's, a wagon's), its middle at x cx, z cz, r
	// across to its rim's outside, the rim t thick, y0..y1 deep: an octagon of rim (each slanted side
	// steps of t square along its middle line), two spokes crossed and a hub.
	let wheel = (cx,cz,r,t,y0,y1,tex) => {
		let h = r*0.414, m = r - t/2;	// half a straight side; the rim's middle line
		let out = [ b( cz+r-t, cz+r, cx-h, cx+h, y0, y1, tex ), b( cz-r, cz-r+t, cx-h, cx+h, y0, y1, tex ),
			b( cz-h, cz+h, cx-r, cx-r+t, y0, y1, tex ), b( cz-h, cz+h, cx+r-t, cx+r, y0, y1, tex ) ];
		let steps = Math.max( 2, Math.round( (m-h)*1.414 / t ) );
		for( let sx of [ -1, 1 ] ) for( let sz of [ -1, 1 ] ) for( let k=1 ; k<steps ; ++k ) {
			let f = k/steps, u = h + (m-h)*f, v = m - (m-h)*f, e = t*0.55;	// from the top side's end to the right side's
			out.push( b( cz + sz*v - e, cz + sz*v + e, cx + sx*u - e, cx + sx*u + e, y0, y1, tex ) );
		}
		let w = t*0.4, mid = (y0+y1)/2;
		out.push( b( cz-r+t, cz+r-t, cx-w, cx+w, mid-w, mid+w, tex ), b( cz-w, cz+w, cx-r+t, cx+r-t, mid-w, mid+w, tex ),
			b( cz-t, cz+t, cx-t, cx+t, Math.max( 0, y0-0.3 ), Math.min( 16, y1+0.3 ), tex ) );	// the hub, a little proud of the spokes
		return out;
	};

	let TownPieces = {
		// A smith's anvil on a block of dressed stone, its horn to the right, a hammer left on its face.
		anvil: {
			what: [ 'anvil', 'armorer\'s anvil' ], affords: [ 'work' ],
			cells: [ { at: [0,0,0], parts: [
				b( 0, 6, 3, 13, 4, 12, Stone ),
				b( 6, 8, 4, 12, 5, 11, Iron, { top: [ 5, 11, 6, 10 ] } ),		// the foot, flaring
				b( 8, 10, 6, 10, 6.5, 9.5, Iron ),								// the waist
				b( 10, 13.5, 3.5, 12.5, 5, 11, Iron ),							// the body, its face on top
				b( 10.5, 13, 12.5, 14.5, 6.25, 9.75, Iron, { top: [ 12.5, 14.5, 6.75, 9.25 ] } ),	// the horn
				b( 11, 12.75, 14.5, 16, 7, 9, Iron ),
				b( 10.5, 13.5, 1.5, 3.5, 6, 10, Iron ),							// the heel
				b( 13.5, 15, 5, 7.5, 6, 9, Iron ),								// the hammer's head
				b( 13.5, 14.3, 7.5, 12, 7, 8, Stalk ),							// and its handle
			] } ],
		},
		// A builder's workbench of stalk: a thick top, legs, a shelf low down, a vise, a mallet and an offcut.
		workbench: {
			what: [ 'workbench' ], affords: [ 'work' ],
			cells: [ { at: [0,0,0], parts: [].concat(
				[ b( 12, 14, 0, 16, 1, 15, Stalk ) ],
				legs( 0, 12, 2, 1, 2, 2, Post ),
				[ b( 3, 4.5, 1, 15, 3, 13, Stalk ),
				b( 14, 16, 1, 4, 0.5, 3, Iron ),									// the vise's jaw
				b( 14, 16, 9, 12, 7, 9.5, Post ),									// the mallet's head
				b( 14.5, 15.3, 12, 15.5, 7.8, 8.7, Stalk ),
				b( 14, 15, 3, 8, 9.5, 13.5, Stalk ) ] ) } ],						// an offcut
		},
		// A scribe's desk, its riser at the back, a sheet, an inkwell and quill, a candle; a stool before it.
		writingDesk: {
			what: [ 'writing desk' ], affords: [ 'learn', 'work' ],
			cells: [
				{ at: [0,0,0], parts: [].concat(
					[ b( 11, 12.5, 0.5, 15.5, 2, 15, Stalk ) ],
					legs( 0, 11, 1.5, 1, 2.5, 1.5, Post ),
					[ b( 4, 11, 1, 15, 13.5, 14.5, Stalk ),							// its back panel
					b( 12.5, 15.5, 0.5, 15.5, 13, 15, Stalk ),						// the riser
					b( 12.5, 14, 2, 6, 10.5, 12.5, Linen ),							// rolled scrolls
					b( 12.5, 13.5, 6.5, 10, 11, 12.5, Linen ),
					b( 12.5, 12.8, 4, 11, 3.5, 9, Linen ),							// a sheet
					b( 12.5, 14, 12, 13.5, 5, 6.5, Ink ),							// the inkwell
					b( 13, 15.5, 12.6, 12.9, 5.6, 5.9, Linen ),						// its quill
					b( 12.5, 15, 1.5, 3, 4, 5.5, Linen ) ] ) },						// a candle
				{ at: [0,-1,0], parts: [].concat(									// the stool
					[ b( 7, 8.5, 5, 11, 8, 14, Stalk ) ],
					[ [5.5,8.5], [9,8.5], [5.5,12], [9,12] ].map( ([x,y]) => b( 0, 7, x, x+1.5, y, y+1.5, Post ) ) ) },
			],
		},
		// A jeweler's bench: a cloth with gems on it, a little chest of drawers, a lens on its stand, tools racked at the back.
		jewelersBench: {
			what: [ 'jeweler\'s bench' ], affords: [ 'work' ],
			cells: [ { at: [0,0,0], parts: [].concat(
				[ b( 11, 12.5, 0.5, 15.5, 2, 15, Stalk ) ],
				legs( 0, 11, 1.5, 1, 2.5, 1.5, Post ),
				[ b( 12.5, 12.8, 3, 11, 3, 9, Linen ),
				b( 12.8, 13.8, 5, 6, 5, 6, Gem ), b( 12.8, 13.6, 8, 9, 6, 7, Gem ), b( 12.8, 14, 9.5, 10.5, 4, 5, Gem ),
				b( 12.5, 14.5, 1.5, 5, 10, 13.5, Stalk ),							// a little chest of drawers
				b( 12.5, 15.5, 12, 12.8, 11, 11.8, Iron ),							// the lens's stand
				b( 14, 16, 10.5, 14.5, 10, 10.6, Iron ),							// its ring
				b( 12.5, 16, 1, 15, 14, 15, Stalk ),								// the tool rack
				b( 13.5, 15.5, 6, 6.6, 13.4, 14, Iron ), b( 13.5, 15.5, 8, 8.6, 13.4, 14, Iron ), b( 13.5, 15.5, 10, 10.6, 13.4, 14, Iron ) ] ) } ],
		},
		// A training dummy: a sacking man on a stalk post set in a cross of feet, arms out on a crossbar.
		trainingDummy: {
			what: [ 'training dummy' ], affords: [ 'work' ],
			cells: [
				{ at: [0,0,0], parts: [
					b( 0, 1.5, 2, 14, 7, 9, Post ), b( 0, 1.5, 7, 9, 2, 14, Post ),
					b( 1.5, 16, 7, 9, 7, 9, Post ),
					b( 11, 16, 4, 12, 5, 11, Sack ) ] },
				{ at: [0,0,1], parts: [
					b( 0, 7, 4, 12, 5, 11, Sack ),
					b( 4.5, 6.5, 0.5, 15.5, 7, 9, Post ),							// the crossbar
					b( 3.5, 7.5, 0.5, 3.5, 6, 10, Sack ), b( 3.5, 7.5, 12.5, 15.5, 6, 10, Sack ),
					b( 7, 9, 7, 9, 7, 9, Post ),
					b( 9, 14, 5, 11, 5, 11, Sack ) ] },								// the head
			],
		},
		// A bowyer's rack against the wall: four bows standing, strung, on a shelf between two posts.
		bowRack: {
			what: [ 'bow rack' ],
			cells: [ { at: [0,0,0], parts: [].concat(
				[ b( 0, 16, 1, 2.5, 12.5, 15, Post ), b( 0, 16, 13.5, 15, 12.5, 15, Post ),
				b( 14, 15.5, 1, 15, 12.5, 14.5, Stalk ),
				b( 1, 2.5, 1, 15, 10, 15, Stalk ) ],
				...[ 3.5, 6, 8.5, 11 ].map( x => [
					b( 2.5, 6, x+0.3, x+1, 11, 12, Stalk ),							// the lower limb
					b( 6, 9.5, x, x+1.3, 10.6, 12, Stalk ),							// the grip
					b( 9.5, 14, x+0.3, x+1, 11, 12, Stalk ),						// the upper limb
					b( 3, 13.5, x+0.5, x+0.8, 12.2, 12.5, Linen ) ] ) ) } ],		// the string
		},
		// A sickbed two blocks long, its head against the wall: stalk frame, a linen mattress and pillow, a wool blanket.
		sickbed: {
			what: [ 'sickbed' ], affords: [ 'sleep' ],
			cells: [
				{ at: [0,0,0], parts: [
					b( 0, 4, 1.5, 3, 13, 14.5, Post ), b( 0, 4, 13, 14.5, 13, 14.5, Post ),
					b( 0, 13, 2.5, 13.5, 14.5, 16, Stalk ),							// the headboard
					b( 0, 14.5, 1, 2.5, 14.5, 16, Post ), b( 0, 14.5, 13.5, 15, 14.5, 16, Post ),
					b( 4, 6, 1.5, 14.5, 0, 14.5, Stalk ),
					b( 6, 9, 2, 14, 0, 14.5, Linen ),
					b( 9, 11, 3.5, 12.5, 10, 14, Linen ),							// the pillow
					b( 9, 9.8, 1.8, 14.2, 0, 8, Blanket ),
					b( 5.5, 9.8, 1.6, 2, 0, 8, Blanket ), b( 5.5, 9.8, 14, 14.4, 0, 8, Blanket ) ] },
				{ at: [0,-1,0], parts: [
					b( 0, 4, 1.5, 3, 1.5, 3, Post ), b( 0, 4, 13, 14.5, 1.5, 3, Post ),
					b( 0, 9, 1, 15, 0, 1.5, Stalk ),								// the footboard
					b( 4, 6, 1.5, 14.5, 1.5, 16, Stalk ),
					b( 6, 9, 2, 14, 1.5, 16, Linen ),
					b( 9, 9.8, 1.8, 14.2, 1.5, 16, Blanket ),
					b( 5.5, 9.8, 1.6, 2, 1.5, 16, Blanket ), b( 5.5, 9.8, 14, 14.4, 1.5, 16, Blanket ),
					b( 5.5, 9.8, 1.6, 14.4, 1.5, 1.9, Blanket ) ] },
			],
		},
		// A temple's altar, three blocks across against the wall: a plinth, a stone body with carved
		// panels, a slab over it, and a runner down its middle and over its front.
		altar: {
			what: [ 'altar' ], affords: [ 'pray' ],
			cells: [ -1, 0, 1 ].map( x => {
				let lo = x < 0 ? 1 : 0, hi = x > 0 ? 15 : 16;
				let parts = [
					b( 0, 2, lo, hi, 2, 16, Dressed ),
					b( 2, 13, x < 0 ? 2 : 0, x > 0 ? 14 : 16, 3, 15, Stone ),
					b( 13, 15, lo, hi, 2, 16, Dressed ),
					b( 4, 11, x < 0 ? 4 : 3, x > 0 ? 12 : 13, 2.6, 3, Fine ) ];		// its panel
				if( x == 0 ) parts.push( b( 15, 15.3, 4, 12, 2, 16, Runner ), b( 9, 15.3, 4, 12, 1.6, 2, Runner ) );
				else parts.push( b( 15, 16, 6, 10, 7, 11, Iron ) );					// a candlestick's foot
				return { at: [x,0,0], parts: parts };
			} ).concat( [ -1, 1 ].map( x => ({ at: [x,0,1], parts: [
				b( 0, 1.5, 7, 9, 8, 10, Iron ),
				b( 1.5, 6, 7.25, 8.75, 8.25, 9.75, Linen ) ] }) ) ),					// its candle, unlit
		},
		// A painter's easel: three stalk legs, a tray, and a painting on it.
		easel: {
			what: [ 'easel' ], affords: [ 'work' ],
			cells: [
				{ at: [0,0,0], parts: [
					b( 0, 16, 2, 3.5, 5, 6.5, Post ), b( 0, 16, 12.5, 14, 5, 6.5, Post ),
					b( 0, 16, 7.25, 8.75, 12, 13.5, Post ),
					b( 6, 7, 2, 14, 5, 6.5, Stalk ),
					b( 14.5, 16, 1, 15, 3, 7, Stalk ) ] },							// the tray
				{ at: [0,0,1], parts: [
					b( 0, 13, 2, 3.5, 5, 6.5, Post ), b( 0, 13, 12.5, 14, 5, 6.5, Post ),
					b( 0, 10, 7.25, 8.75, 12, 13.5, Post ),
					b( 13, 14.5, 1.5, 14.5, 5, 6.5, Stalk ),
					b( 0.5, 12.5, 2.5, 13.5, 4, 5, [ Stalk, Stalk, Stalk, Stalk, Painting, Linen ] ) ] },	// the painting, toward the front
			],
		},
		// A brewer's vat, two blocks high: an octagon of staves, iron hoops, a spigot, a lid, a paddle standing in it.
		brewingVat: {
			what: [ 'brewing vat' ], affords: [ 'work' ],
			cells: [
				{ at: [0,0,0], parts: [].concat(
					octagon( 0, 16, 14, Stave ),
					octagon( 3, 4.5, 14.6, Iron ), octagon( 12, 13.5, 14.6, Iron ),
					[ b( 3, 4.5, 7.25, 8.75, 0, 1, Iron ) ] ) },
				{ at: [0,0,1], parts: [].concat(
					octagon( 0, 9, 14, [ StaveTop, StaveTop, Stave, Stave, Stave, Stave ] ),
					octagon( 4, 5.5, 14.6, Iron ),
					octagon( 9, 10.5, 15, Iron ),
					[ b( 9, 16, 10, 11, 6, 7, Stalk ) ] ) },
			],
		},
		// A well: a ring of rough stone round dark water, capped with dressed stone; two posts, a windlass, a
		// rope and bucket, under a little gable of stalk boards.
		well: {
			what: [ 'well' ],
			cells: [
				{ at: [0,0,0], parts: [
					b( 0, 11, 1, 15, 1, 3.5, Rubble ), b( 0, 11, 1, 15, 12.5, 15, Rubble ),
					b( 0, 11, 1, 3.5, 3.5, 12.5, Rubble ), b( 0, 11, 12.5, 15, 3.5, 12.5, Rubble ),
					b( 11, 12.5, 0.5, 15.5, 0.5, 3.5, Dressed ), b( 11, 12.5, 0.5, 15.5, 12.5, 15.5, Dressed ),
					b( 11, 12.5, 0.5, 3.5, 3.5, 12.5, Dressed ), b( 11, 12.5, 12.5, 15.5, 3.5, 12.5, Dressed ),
					b( 0, 7, 3.5, 12.5, 3.5, 12.5, Water ),
					b( 12.5, 16, 1, 3, 7, 9, Post ), b( 12.5, 16, 13, 15, 7, 9, Post ) ] },
				{ at: [0,0,1], parts: [
					b( 0, 11, 1, 3, 7, 9, Post ), b( 0, 11, 13, 15, 7, 9, Post ),
					b( 8.5, 10, 0.5, 15.5, 7.25, 8.75, Post ),						// the windlass
					b( 6, 10, 15.5, 16, 7.5, 8.5, Iron ),							// its crank
					b( 3, 8.5, 7.6, 8.4, 7.6, 8.4, Sack ),							// the rope
					b( 0.5, 3, 6.5, 9.5, 6.5, 9.5, Stave ),							// the bucket
					b( 11, 12.5, 0, 16, 3, 13, Roof ), b( 12.5, 14, 0, 16, 5, 11, Roof ), b( 14, 15.5, 0, 16, 7, 9, Roof ) ] },
			],
		},
		// One of the Twelve (guidance/Core Canon.md: humanity's first, entombed as statues): a robed
		// figure with a staff on a pedestal of the obelisk's stone, three blocks high.
		statue: {
			what: [ 'statue' ],
			cells: [
				{ at: [0,0,0], parts: [
					b( 0, 2, 0.5, 15.5, 0.5, 15.5, Dressed ),
					b( 2, 3, 1.5, 14.5, 1.5, 14.5, Dressed, { top: [ 2.5, 13.5, 2.5, 13.5 ] } ),
					b( 3, 14, 2.5, 13.5, 2.5, 13.5, Dressed ),
					b( 14, 16, 1.5, 14.5, 1.5, 14.5, Dressed ),
					b( 5, 11, 4.5, 11.5, 2.2, 2.5, Fine ) ] },						// its plaque
				{ at: [0,0,1], parts: [
					b( 0, 1.5, 3.5, 12.5, 4, 12, Fine ),							// the robe's hem
					b( 1.5, 16, 4, 12, 4.5, 11.5, Fine, { top: [ 4.75, 11.25, 5.25, 10.75 ] } ),
					b( 10, 16, 7, 9, 3.6, 4.6, Fine ),								// its sash, falling down the front
					b( 0, 16, 13, 14, 7, 8, Fine ) ] },								// the staff
				{ at: [0,0,2], parts: [
					b( 0, 5, 4.75, 11.25, 5.25, 10.75, Fine ),
					b( 3.5, 6, 3, 13, 5.5, 10.5, Fine ),							// the shoulders
					b( 0, 6, 2.5, 4.5, 6.5, 9.5, Fine ),							// the left arm, down
					b( 2, 4, 11, 13.5, 5.5, 9, Fine ), b( 3.5, 6, 11.5, 13, 6.5, 9.5, Fine ),	// the right, forward, holding the staff
					b( 0, 12.5, 13, 14, 7, 8, Fine ),
					b( 12, 15, 11.5, 15.5, 7, 8, Dressed ),							// a sun's disc atop it
					b( 6, 7, 7, 9, 7, 9, Fine ),
					b( 7, 11.5, 5.75, 10.25, 5.75, 10.25, Fine ),					// the head, under a hood
					b( 8.5, 12, 5.25, 10.75, 6.5, 11, Fine ) ] },
			],
		},
		// A fountain in a park, three blocks across: a rim of dressed stone round a shallow basin one
		// can wade into, a pedestal in its middle and a bowl on top, the water standing in both.
		fountain: {
			what: [ 'fountain' ], symmetric: true,
			cells: [].concat(
				...[ -1, 0, 1 ].map( x => [ -1, 0, 1 ].map( y => {
					if( x == 0 && y == 0 ) return { at: [0,0,0], collideParts: true, parts: [
						b( 0, 4, 0, 16, 0, 16, Water, { collide: false } ),
						b( 0, 2, 4, 12, 4, 12, Dressed ),
						...octagon( 2, 16, 4, Fine ),
						b( 10, 11, 5, 11, 5, 11, Fine ) ] };
					let x0 = x < 0 ? 3 : 0, x1 = x > 0 ? 13 : 16, y0 = y < 0 ? 3 : 0, y1 = y > 0 ? 13 : 16;
					let parts = [ b( 0, 4, x0, x1, y0, y1, Water, { collide: false } ) ];
					if( x < 0 ) parts.push( b( 0, 6, 0, 3, 0, 16, Dressed ), b( 6, 7, 0, 3.5, 0, 16, Dressed ) );
					if( x > 0 ) parts.push( b( 0, 6, 13, 16, 0, 16, Dressed ), b( 6, 7, 12.5, 16, 0, 16, Dressed ) );
					if( y < 0 ) parts.push( b( 0, 6, x0, x1, 0, 3, Dressed ), b( 6, 7, x0, x1, 0, 3.5, Dressed ) );
					if( y > 0 ) parts.push( b( 0, 6, x0, x1, 13, 16, Dressed ), b( 6, 7, x0, x1, 12.5, 16, Dressed ) );
					return { at: [x,y,0], collideParts: true, parts: parts };
				} ) ),
				[ { at: [0,0,1], parts: [
					...octagon( 0, 3, 3, Fine ),
					b( 3, 4, 4, 12, 4, 12, Fine ),
					b( 4, 6.5, 2, 14, 2, 3.5, Fine ), b( 4, 6.5, 2, 14, 12.5, 14, Fine ),
					b( 4, 6.5, 2, 3.5, 3.5, 12.5, Fine ), b( 4, 6.5, 12.5, 14, 3.5, 12.5, Fine ),
					b( 4, 5.5, 3.5, 12.5, 3.5, 12.5, Water ),
					b( 5.5, 9, 7, 9, 7, 9, Fine ),
					b( 9, 10.5, 6.5, 9.5, 6.5, 9.5, Fine, { top: [ 7.5, 8.5, 7.5, 8.5 ] } ) ] } ] ),
		},
		// A smith's forge against the wall: a brick hearth with a bed of glowing coals in a low lip, a
		// bellows at its side, a hood leaning back over it and a chimney up to the roof; three high.
		forge: {
			what: [ 'forge' ], affords: [ 'work' ],
			cells: [
				{ at: [0,0,0], light: [ 14, 8, 3 ], glowMask: true, flameAt: [ 8, 9, 11.5 ], parts: [	// flameAt: its coals' middle
					b( 0, 10, 1, 15, 2, 16, Brick ),
					b( 10, 12, 1, 15, 2, 4, Sooty ), b( 10, 12, 1, 15, 14, 16, Sooty ),	// the lip round the coals
					b( 10, 12, 1, 3, 4, 14, Sooty ), b( 10, 12, 13, 15, 4, 14, Sooty ),
					b( 10, 11.5, 3, 13, 4, 14, Embers ),
					b( 12, 16, 1, 3.5, 2, 4.5, Brick ), b( 12, 16, 12.5, 15, 2, 4.5, Brick ),	// the hood's posts, rising from the lip
					b( 4, 8, 0, 1, 5, 11, Stalk ), b( 4.5, 7.5, 0, 0.6, 4, 12, Sack ) ] },	// the bellows, on its left
				{ at: [0,0,1], parts: [
					b( 0, 8.5, 1, 3.5, 2, 4.5, Brick ), b( 0, 8.5, 12.5, 15, 2, 4.5, Brick ),	// the hood's front posts
					b( 0, 16, 1, 15, 14, 16, Sooty ),										// its back, against the wall
					b( 8, 16, 1, 15, 2, 16, Sooty, { top: [ 4, 12, 8, 16 ] } ) ] },			// the hood, leaning back
				{ at: [0,0,2], parts: [ b( 0, 16, 4, 12, 8, 16, Sooty ) ] },				// the chimney
			],
		},
		// A salt pan (the saltworks: js/townVenues.js): a brick hearth, its firebox glowing at the front, an
		// iron pan on it, broad and shallow, crusted white with salt boiled out of the brine. A tap on it
		// with rock salt carried boils it down (refines: js/play.js, Refines and refine).
		saltPan: {
			what: [ 'salt pan' ], affords: [ 'work' ],
			cells: [
				{ at: [0,0,0], light: [ 12, 6, 3 ], glowMask: true, flameAt: [ 8, 2, 3 ], refines: 'salt', parts: [
					b( 0, 7, 0.5, 15.5, 1, 15.5, Brick ),
					b( 1.5, 5, 5, 11, 0.6, 1.1, Embers ),									// the firebox's mouth
					b( 7, 8, 0, 16, 0.5, 16, Iron ),										// the pan's floor
					b( 8, 9.5, 0, 16, 0.5, 1.5, Iron ), b( 8, 9.5, 0, 16, 15, 16, Iron ),	// its rim
					b( 8, 9.5, 0, 1, 1.5, 15, Iron ), b( 8, 9.5, 15, 16, 1.5, 15, Iron ),
					b( 8, 8.8, 1, 15, 1.5, 15, Salt ) ] },									// the salt crust
			],
		},
		// A bloomery: a squat clay shaft two high, narrowing as it rises, its tapping arch glowing at the
		// foot of its front and its mouth glowing on top.
		bloomeryFurnace: {
			what: [ 'bloomery furnace' ], affords: [ 'work' ],
			cells: [
				{ at: [0,0,0], light: [ 13, 7, 3 ], glowMask: true, flameAt: [ 8, 2, 4 ], parts: [	// flameAt: inside its tapping arch
					b( 0, 2, 0.5, 15.5, 0.5, 15.5, Stone ),
					b( 2, 16, 1, 15, 1, 15, Clay, { top: [ 2, 14, 2, 14 ] } ),
					b( 2, 6.5, 6, 10, 0.6, 1.2, Embers ),									// the tapping arch
					b( 6.5, 7.5, 5.5, 10.5, 0.6, 1.4, Clay ) ] },
				{ at: [0,0,1], light: [ 10, 5, 2 ], glowMask: true, flameAt: [ 8, 8, 12 ], parts: [	// flameAt: in its mouth
					b( 0, 12, 2, 14, 2, 14, Clay, { top: [ 4.5, 11.5, 4.5, 11.5 ] } ),
					b( 12, 13.5, 4.5, 11.5, 4.5, 6, Clay ), b( 12, 13.5, 4.5, 11.5, 10, 11.5, Clay ),	// its mouth's rim
					b( 12, 13.5, 4.5, 6, 6, 10, Clay ), b( 12, 13.5, 10, 11.5, 6, 10, Clay ),
					b( 12, 12.8, 6, 10, 6, 10, Embers ) ] },
			],
		},
		// A glass furnace: a brick beehive two high, glory holes glowing on its front and sides, a
		// little chimney at its crown.
		glassFurnace: {
			what: [ 'glass furnace' ], affords: [ 'work' ],
			cells: [
				{ at: [0,0,0], light: [ 14, 10, 5 ], glowMask: true, flameAt: [ 8, 8, 8 ], parts: [	// flameAt: its fire's middle, behind the glory holes
					b( 0, 16, 0.5, 15.5, 1, 15.5, Brick ),
					b( 0, 1.5, 0, 16, 0.5, 16, Stone ),
					b( 6, 10, 6, 10, 0.5, 1.1, Embers ),									// the glory holes
					b( 6, 9, 0, 0.6, 6.5, 9.5, Embers ), b( 6, 9, 15.4, 16, 6.5, 9.5, Embers ),
					b( 10, 11, 5, 11, 0.4, 1.1, Sooty ) ] },								// soot over the front one
				{ at: [0,0,1], parts: [
					b( 0, 8, 0.5, 15.5, 1, 15.5, Brick, { top: [ 3, 13, 3.5, 13 ] } ),
					b( 8, 11, 3, 13, 3.5, 13, Brick, { top: [ 6, 10, 6.5, 10 ] } ),
					b( 11, 16, 6.5, 9.5, 7, 10, Sooty ) ] },
			],
		},
		// A spinning wheel (Ken, 5 Dec 2026: "loom might be a big ask in a world that is kind of
		// scroungy and difficult. maybe a spinning wheel?"), in place of a loom: its wheel standing on a
		// stalk stock with three legs and a treadle, its drive band to the flyer on the left, a distaff
		// of fleece; a basket of fleece beside it with a drop spindle leaning in it, and a stool in front.
		// The fibre is wool, traded in: the town's pen keeps chickens, and cotton wants a sun.
		spinningWheel: {
			what: [ 'spinning wheel' ], affords: [ 'work' ],
			cells: [
				{ at: [0,0,0], parts: [].concat(
					[ b( 3, 4.5, 1, 15, 5, 11, Stalk ),									// the stock
					b( 0, 3, 1.5, 3, 9, 10.5, Post ), b( 0, 3, 13, 14.5, 9, 10.5, Post ), b( 0, 3, 7.25, 8.75, 5, 6.5, Post ),
					b( 0.5, 1.2, 5, 11, 1.5, 5, Stalk ),								// the treadle
					b( 4.5, 10, 9.5, 10.5, 6, 7, Post ), b( 4.5, 10, 9.5, 10.5, 9, 10, Post ),	// the wheel's uprights
					b( 9.5, 10.5, 9.5, 10.5, 5.5, 10.5, Iron ) ],						// its axle
					wheel( 10, 10, 5, 1, 7.6, 8.4, Stalk ),
					[ b( 4.5, 9, 2, 3, 7.5, 8.5, Post ),								// the maiden
					b( 8, 9.5, 1.5, 5, 7.4, 8.6, Stalk ),								// the flyer
					b( 8, 9.5, 2.5, 4, 7, 9, Wool ),									// spun yarn on its bobbin
					b( 9.6, 9.9, 4, 9.5, 7.9, 8.1, Linen ),								// the drive band
					b( 4.5, 13, 1.2, 2, 9.5, 10.3, Post ),								// the distaff
					b( 12, 16, 0.5, 3, 8.5, 11.5, Wool ) ] ) },							// and its fleece
				{ at: [1,0,0], parts: [
					b( 0, 6, 3, 13, 4, 13, Sack ),										// a basket
					b( 6, 8.5, 4, 12, 5, 12, Wool ), b( 8.5, 10, 5.5, 10, 6.5, 10.5, Wool ),	// heaped with fleece
					b( 0, 13, 13.5, 14, 12.5, 13, Stalk ),								// a drop spindle, leaning
					b( 2.5, 3.2, 12.6, 14.9, 11.7, 13.8, Stalk ),						// its whorl
					b( 5, 8, 13, 14.5, 12, 13.5, Wool ) ] },							// its cop of yarn
				{ at: [0,-1,0], parts: [].concat(									// the spinner's stool
					[ b( 6, 7.5, 4, 10, 9, 15, Stalk ) ],
					[ [4.5,9.5], [8,9.5], [4.5,13], [8,13] ].map( ([x,y]) => b( 0, 6, x, x+1.5, y, y+1.5, Post ) ) ) },
			],
		},
		// A theater's stage against the back wall: a platform of stalk five across and three deep, a block
		// high, two footlights burning at its front, a red curtain across its back with drapes gathered
		// at its sides and a valance over all, three blocks high.
		stage: {
			what: [ 'stage' ], affords: [ 'work' ],
			cells: (() => {
				let cells = [];
				for( let x=-2 ; x<=2 ; ++x ) for( let y=-2 ; y<=0 ; ++y ) {
					let parts = [ b( 0, 14, 0, 16, 0, 16, Roof ), b( 14, 16, 0, 16, 0, 16, Stalk ) ];
					if( y == -2 ) parts.push( b( 12, 16, 0, 16, 0, 1, Stalk ) );		// its front edge, a board proud
					cells.push( { at: [x,y,0], parts: parts } );
				}
				for( let x of [ -1, 1 ] ) cells.push( { at: [x,-2,1], collideParts: true, light: [ 12, 10, 6 ], glowMask: true, parts: [
					b( 0, 1.5, 6.5, 9.5, 2, 5, Iron ),									// a footlight's cup
					b( 1.5, 4, 7.25, 8.75, 2.75, 4.25, Linen ),							// its candle
					b( 4, 5.5, 7.6, 8.4, 3.1, 3.9, Embers ) ] } );						// its flame
				for( let x=-2 ; x<=2 ; ++x ) for( let z=1 ; z<=3 ; ++z ) {
					let parts = [ b( 0, 16, 0, 16, 14, 16, Curtain ) ];
					if( x == -2 && z < 3 ) parts.push( b( 0, 16, 0, 6, 9, 14, Curtain ) );	// the drapes, gathered
					if( x == 2 && z < 3 ) parts.push( b( 0, 16, 10, 16, 9, 14, Curtain ) );
					if( z == 3 ) parts.push( b( 10, 16, 0, 16, 10, 14, Curtain ), b( 10, 11, 0, 16, 9.5, 10, Runner ) );	// the valance, trimmed
					cells.push( { at: [x,0,z], collideParts: true, parts: parts } );
				}
				return cells;
			})(),
		},
		// A peddler's wagon in an empty lot: a stalk bed on four spoked wheels, two long, its cargo of a
		// barrel, a crate and sacks under a canvas cover on hoops, open at its ends; its shafts out the right.
		peddlersWagon: {
			what: [ 'peddler\'s wagon' ], affords: [ 'shop' ],
			cells: [].concat(
				[ -1, 0 ].map( x => {
					let x0 = x < 0 ? 1 : 0, x1 = x < 0 ? 16 : 15;
					let parts = [].concat(
						wheel( 8, 5, 4.5, 1, 0, 1.2, Stalk ), wheel( 8, 5, 4.5, 1, 14.8, 16, Stalk ),
						[ b( 4.5, 5.5, 7.5, 8.5, 1.2, 14.8, Iron ),							// the axle
						b( 6, 8.5, x0, x1, 1.5, 14.5, Stalk ),								// the bed
						b( 8.5, 16, x0, x1, 1.5, 2.5, Canvas ), b( 8.5, 16, x0, x1, 13.5, 14.5, Canvas ) ] );	// the cover's sides
					if( x < 0 ) parts.push( b( 8.5, 11, 1, 2, 2.5, 13.5, Stalk ),			// the tailboard
						b( 8.5, 15, 4, 9, 4, 9, [ StaveTop, StaveTop, Stave, Stave, Stave, Stave ] ), b( 8.5, 13, 9.5, 15, 8, 13, Crate ) );
					else parts.push( b( 8.5, 12.5, 2, 10, 8.5, 13, Sack ), b( 8.5, 11.5, 3, 8, 3, 8, Sack ), b( 8.5, 14, 10.5, 15, 3, 7.5, Crate ) );
					return { at: [x,0,0], parts: parts };
				} ),
				[ -1, 0 ].map( x => {
					let x0 = x < 0 ? 1 : 0, x1 = x < 0 ? 16 : 15;
					let parts = [ b( 0, 4, x0, x1, 1.5, 2.5, Canvas ), b( 0, 4, x0, x1, 13.5, 14.5, Canvas ),
						b( 4, 8, x0, x1, 1.5, 14.5, Canvas, { top: [ x0, x1, 5, 11 ] } ) ];	// the cover, rounding over
					for( let hx of x < 0 ? [ 1, 14 ] : [ 6 ] ) parts.push( b( 0, 4.2, hx, hx+1, 1.2, 2.8, Stalk ), b( 0, 4.2, hx, hx+1, 13.2, 14.8, Stalk ) );	// its hoops
					return { at: [x,0,1], parts: parts };
				} ),
				[ { at: [1,0,0], parts: [
					b( 6.5, 7.5, 0, 14, 5, 6, Stalk ), b( 6.5, 7.5, 0, 14, 10, 11, Stalk ),	// the shafts
					b( 6.5, 7.5, 13, 14, 6, 10, Stalk ),
					b( 0, 6.5, 12.5, 13.5, 7.5, 8.5, Post ) ] } ] ),						// and a prop under them
		},
		// ---- Furnishing (Ken, 12 Dec 2026: "I'm a little worried that the town furnishings are going to be sparse"):
		// what a home, an inn or a shop is furnished with, in its purpose's furnishing (js/purposes.js, dress). ----
		// A stalk chair, its back to the wall.
		chair: {
			what: [ 'chair' ], affords: [ 'sit', 'eat' ],
			cells: [ { at: [0,0,0], parts: [].concat(
				[ b( 7, 8.5, 3.5, 12.5, 3.5, 12.5, Stalk ) ],
				legs( 0, 7, 1.5, 3.5, 3.5, 3.5, Post ),
				[ b( 8.5, 16, 3.5, 5, 11, 12.5, Post ), b( 8.5, 16, 11, 12.5, 11, 12.5, Post ),	// the back's posts
				b( 12, 15, 5, 11, 11.3, 12.2, Stalk ), b( 9.5, 11, 5, 11, 11.3, 12.2, Stalk ) ] ) } ],	// its rails
		},
		// A hearth against the wall: a stone surround, a fire of embers, its chimney up the wall.
		hearth: {
			what: [ 'hearth' ], affords: [ 'sit' ],
			cells: [
				{ at: [0,0,0], light: [ 14, 9, 4 ], glowMask: true, flameAt: [ 8, 9, 3 ], parts: [
					b( 0, 2, 0, 16, 0, 16, Stone ),										// the hearthstone
					b( 2, 16, 0, 3, 3, 16, Brick ), b( 2, 16, 13, 16, 3, 16, Brick ),	// its sides
					b( 2, 16, 3, 13, 14, 16, Sooty ),									// its back
					b( 12, 16, 0, 16, 2, 14, Brick ),									// the mantel's lintel
					b( 15, 16, 0, 16, 1, 15, Stone ),								// the mantel
					b( 2, 3.5, 4, 12, 5, 12, Embers ),									// the fire
					b( 3.5, 5, 5, 11, 7, 9, Post ), b( 3.5, 5, 7, 9, 5, 12, Post ) ] },	// its logs
				{ at: [0,0,1], parts: [ b( 0, 16, 3, 13, 8, 16, Brick, { top: [ 4, 12, 10, 16 ] } ) ] },	// the chimney breast
			],
		},
		// A cupboard two blocks high, its doors shut, a pot on top.
		cupboard: {
			what: [ 'cupboard' ],
			cells: [
				{ at: [0,0,0], parts: [ b( 0, 16, 1, 15, 3, 16, Stalk ), b( 1, 15, 1.5, 7.8, 2.5, 3, Crate ), b( 1, 15, 8.2, 14.5, 2.5, 3, Crate ),
					b( 7, 8.5, 6.8, 7.5, 2, 2.5, Iron ), b( 7, 8.5, 8.5, 9.2, 2, 2.5, Iron ) ] },	// its doors and their pulls
				{ at: [0,0,1], parts: [ b( 0, 13, 1, 15, 3, 16, Stalk ), b( 1, 12, 1.5, 7.8, 2.5, 3, Crate ), b( 1, 12, 8.2, 14.5, 2.5, 3, Crate ),
					b( 13, 14, 0.5, 15.5, 2.5, 16, Stalk ), b( 14, 16, 9, 12, 8, 11, Clay ) ] },	// its cornice, a pot on it
			],
		},
		// A shelf on the wall, a block up: a board on two brackets, jars and a book on it. It sticks to its wall: no window
		// goes behind it (js/standingRoom.js); one walks under it, its parts met as they are.
		wallShelf: {
			what: [ 'wall shelf' ], sticks: true,
			cells: [ { at: [0,0,1], collideParts: true, parts: [
				b( 4, 5, 0.5, 15.5, 9, 16, Stalk ),
				b( 1, 4, 2, 3, 14, 16, Iron ), b( 1, 4, 13, 14, 14, 16, Iron ),
				b( 5, 8, 2, 4.5, 11, 13.5, Clay ), b( 5, 7, 5.5, 7.5, 11.5, 13.5, Clay ),
				b( 5, 9.5, 10, 11.5, 10.5, 15, Linen ), b( 5, 9, 11.5, 13, 10.5, 15, Painting ) ] } ],
		},
		// A rug three blocks square on the floor, walked over.
		rug: {
			what: [ 'rug' ], symmetric: true,
			cells: [ -1, 0, 1 ].flatMap( x => [ -1, 0, 1 ].map( y => ( { at: [x,y,0], passable: true, parts: [ b( 0, 0.4, x < 0 ? 1 : 0, x > 0 ? 15 : 16, y < 0 ? 1 : 0, y > 0 ? 15 : 16, Runner ) ] } ) ) ),
		},
		// A counter two blocks long, a shop's or a tavern's: a stalk top on a panelled front, a scale on it.
		counter: {
			what: [ 'counter' ], affords: [ 'shop', 'work', 'drink' ],
			cells: [
				{ at: [0,0,0], parts: [ b( 0, 13.5, 0, 16, 2, 14, Stalk ), b( 13.5, 15, 0, 16, 1, 15, Stalk ), b( 15, 16, 3, 6, 5, 8, Iron ), b( 15, 15.5, 2, 7, 4, 9, Iron ) ] },
				{ at: [1,0,0], parts: [ b( 0, 13.5, 0, 16, 2, 14, Stalk ), b( 13.5, 15, 0, 16, 1, 15, Stalk ), b( 15, 16, 9, 12, 6, 9, Clay ) ] },
			],
		},
		// A double bed two blocks wide and two long, its head against the wall: a stalk frame, linen, a wool blanket.
		doubleBed: {
			what: [ 'double bed' ], affords: [ 'sleep' ],
			cells: [ 0, 1 ].flatMap( x => [
				{ at: [x,0,0], parts: [
					b( 0, 13, x ? 0 : 1, x ? 15 : 16, 14.5, 16, Stalk ),					// the headboard
					b( 3, 5.5, x ? 0 : 1, x ? 15 : 16, 0, 14.5, Stalk ), b( 0, 3, x ? 12.5 : 1, x ? 14 : 2.5, 12, 14.5, Post ),
					b( 5.5, 8.5, x ? 0 : 1.5, x ? 14.5 : 16, 0, 14.5, Linen ),
					b( 8.5, 10.5, x ? 1 : 3, x ? 13 : 15, 10, 14, Linen ),					// a pillow each
					b( 8.5, 9.3, x ? 0 : 1.3, x ? 14.7 : 16, 0, 8, Blanket ) ] },
				{ at: [x,-1,0], parts: [
					b( 3, 5.5, x ? 0 : 1, x ? 15 : 16, 2, 16, Stalk ), b( 0, 3, x ? 12.5 : 1, x ? 14 : 2.5, 2, 3.5, Post ),
					b( 5.5, 8.5, x ? 0 : 1.5, x ? 14.5 : 16, 2, 16, Linen ),
					b( 8.5, 9.3, x ? 0 : 1.3, x ? 14.7 : 16, 2, 16, Blanket ),
					b( 0, 10, x ? 0 : 1, x ? 15 : 16, 1, 2, Stalk ) ] },					// the footboard
			] ),
		},
		// A bunk bed a block wide and two long, two beds one over the other, its head against the wall (Ken, 18 Dec 2026, v3:
		// a house keeps its size, "just making more beds or bunk beds" for a household bigger than it was made for): stalk
		// posts at its corners through both, a frame, linen and a blanket on each.
		bunkBed: {
			what: [ 'bunk bed' ], affords: [ 'sleep' ],
			cells: [ 0, 1 ].flatMap( z => [
				{ at: [0,0,z], parts: [
					b( 0, z ? 12 : 16, 1, 2.5, 13, 14.5, Post ), b( 0, z ? 12 : 16, 13.5, 15, 13, 14.5, Post ),	// the head's posts
					b( z ? 2 : 3, z ? 10 : 12, 2.5, 13.5, 14, 15, Stalk ),					// the headboard
					b( 3, 5, 2, 14, 0, 14, Stalk ), b( 5, 8, 2.5, 13.5, 0, 14, Linen ),
					b( 8, 10, 4, 12, 10, 13.5, Linen ),									// the pillow
					b( 8, 8.8, 2.3, 13.7, 0, 9, Blanket ) ] },
				{ at: [0,-1,z], parts: [
					b( 0, z ? 12 : 16, 1, 2.5, 1.5, 3, Post ), b( 0, z ? 12 : 16, 13.5, 15, 1.5, 3, Post ),		// the foot's posts
					b( 3, 5, 2, 14, 2, 16, Stalk ), b( 5, 8, 2.5, 13.5, 2, 16, Linen ),
					b( 8, 8.8, 2.3, 13.7, 2, 16, Blanket ),
					b( 3, z ? 10 : 9, 2.5, 13.5, 1, 2, Stalk ) ] },					// the footboard
			] ),
		},
		// A loom two blocks wide: its frame of posts, the warp strung down it, cloth wound on the beam.
		loom: {
			what: [ 'loom' ], affords: [ 'work' ],
			cells: [ 0, 1 ].flatMap( x => [
				{ at: [x,0,0], parts: [
					b( 0, 16, x ? 13 : 1, x ? 15 : 3, 4, 6, Post ), b( 0, 16, x ? 13 : 1, x ? 15 : 3, 12, 14, Post ),
					b( 3, 5, x ? 0 : 1, x ? 15 : 16, 4, 14, Stalk ),						// the bench rail
					b( 6, 9, x ? 0 : 3, x ? 13 : 16, 4.5, 7.5, Wool ),						// cloth on the beam
					b( 9, 16, x ? 0 : 3, x ? 13 : 16, 8.8, 9.2, Linen ) ] },				// the warp
				{ at: [x,0,1], parts: [
					b( 0, 6, x ? 13 : 1, x ? 15 : 3, 12, 14, Post ),
					b( 0, 4, x ? 0 : 3, x ? 13 : 16, 8.8, 9.2, Linen ),
					b( 4, 6, x ? 0 : 1, x ? 15 : 16, 8, 10, Post ) ] },						// the top beam
			] ),
		},
		// An iron cauldron on three legs over embers.
		cauldron: {
			what: [ 'cauldron' ], affords: [ 'stir', 'work' ], symmetric: true,
			cells: [ { at: [0,0,0], light: [ 9, 5, 2 ], glowMask: true, collideParts: true, parts: [
				b( 0, 1, 5, 11, 5, 11, Embers ),
				b( 0, 3, 3.5, 5, 3.5, 5, Iron ), b( 0, 3, 11, 12.5, 3.5, 5, Iron ), b( 0, 3, 7.25, 8.75, 11.5, 13, Iron ),
				b( 3, 10, 3, 13, 3, 13, Iron, { top: [ 2, 14, 2, 14 ] } ),
				b( 9.5, 10, 4, 12, 4, 12, Water, { collide: false } ),
				b( 10, 11, 2, 14, 2, 3, Iron ), b( 10, 11, 2, 14, 13, 14, Iron ), b( 10, 11, 2, 3, 3, 13, Iron ), b( 10, 11, 13, 14, 3, 13, Iron ) ] } ],
		},
		// A clay oven two blocks high, its mouth glowing, its flue up the wall.
		oven: {
			what: [ 'oven' ], affords: [ 'work' ],
			cells: [
				{ at: [0,0,0], light: [ 12, 7, 3 ], glowMask: true, flameAt: [ 8, 6, 7 ], parts: [
					b( 0, 5, 0, 16, 1, 16, Brick ),
					b( 5, 16, 1, 15, 2, 16, Clay ),
					b( 5, 6, 5, 11, 1.8, 6, Embers ),
					b( 6, 10, 5, 11, 1.8, 2.2, Sooty ) ] },	// its mouth's door, ajar
				{ at: [0,0,1], parts: [ b( 0, 6, 2, 14, 3, 16, Clay, { top: [ 4, 12, 6, 16 ] } ), b( 6, 16, 6, 10, 12, 16, Sooty ) ] },	// its dome, the flue
			],
		},
	};
	// The stand-ins with no piece yet (js/town.js leaves a STAND_IN for each): too big, alive or not yet
	// drawn. A stand-in named in neither is an error (js/town.js, standIn), so a new one is never missed.
	let StillStandIns = [];	// none left: the pen's goats are living chickens now (js/purposes.js, pasture's lives)

	// The highest a stepOver cell's parts may rise (buildPiece): under a step up (js/body.js, stepHeight 1).
	let StepOverHigh = 15/16;

	// Turning a part from its frame (facing FRONT) to face side: its indent, its taper, and which of
	// its own faces' textures each of the block's faces wears (down, up, left, right, front, back).
	let turnIndent = (side,i) =>
		side == 'FRONT' ? i.slice() :
		side == 'BACK' ? [ i[0], i[1], 1-i[3], 1-i[2], 1-i[5], 1-i[4] ] :
		side == 'LEFT' ? [ i[0], i[1], i[4], i[5], 1-i[3], 1-i[2] ] :
		[ i[0], i[1], 1-i[5], 1-i[4], i[2], i[3] ];
	let turnTop = (side,t) => turnIndent( side, [ 0, 1 ].concat( t ) ).slice( 2 );
	let FaceFrom = { FRONT: [0,1,2,3,4,5], BACK: [0,1,3,2,5,4], LEFT: [0,1,4,5,3,2], RIGHT: [0,1,5,4,2,3] };
	let turnStem = (side,stem) => {
		if( typeof stem == 'string' ) return stem;
		let six = [0,1,2,3,4,5].map( d => stem[d] === undefined ? stem[0] : stem[d] );
		return FaceFrom[side].map( d => six[d] );
	};
	// A drawn flame (js/oilLights.js): its root (at, a point in 16ths of the piece's frame) and the way
	// it burns (dir, a vector), turned to face side as the parts are; its size and colour as they are.
	let turnPoint = (side,[x,y,z]) => side == 'FRONT' ? [x,y,z] : side == 'BACK' ? [16-x,16-y,z] : side == 'LEFT' ? [y,16-x,z] : [16-y,x,z];
	let turnFlame = (side,f) => {
		for( let k of [ 'at', 'dir', 'long', 'wide', 'hue' ] ) if( f[k] === undefined ) throw new Error( 'Pieces: a flame has no '+k+' (js/oilLights.js says what a flame is): '+JSON.stringify(f) );
		return Object.assign( {}, f, { at: turnPoint( side, f.at ), dir: turnAt( side, f.dir ) } );
	};
	// A piece's written face (reads: { from, to }, two corners in 16ths of its anchor cell's frame, a flat face upright
	// across x, at one y, facing front, the way FRONT faces), as a block of its cell at at, turned to face side, holds it
	// (js/dataBlocks.js, reads): lo and hi, its corners in blocks from that block's corner; out, the way it faces; wide and
	// high, its size in blocks. Every block of the piece holds the whole face, so a tap on any of them reads it.
	let readsOf = (what,side,at,f) => {
		let ok = v => Array.isArray( v ) && v.length == 3 && v.every( n => typeof n == 'number' );
		if( !f || !ok( f.from ) || !ok( f.to ) ) throw new Error( what+': reads is '+JSON.stringify( f )+', not { from: [x,y,z], to: [x,y,z] } in 16ths of its anchor cell (js/dataPieces.js, readsOf)' );
		if( f.from[1] != f.to[1] || !( f.to[0] > f.from[0] ) || !( f.to[2] > f.from[2] ) ) throw new Error( what+': reads '+JSON.stringify( f )+' isn\'t a face upright across x at one y, from its low corner to its high (js/dataPieces.js, readsOf)' );
		let a = turnPoint( side, f.from.map( (v,i) => v - at[i]*16 ) ), b = turnPoint( side, f.to.map( (v,i) => v - at[i]*16 ) );
		let out = turnAt( side, [ 0, -1, 0 ] );
		return { lo: a.map( (v,i) => Math.min( v, b[i] )/16 ), hi: a.map( (v,i) => Math.max( v, b[i] )/16 ), out: [ out[0]+0, out[1]+0 ], wide: ( f.to[0] - f.from[0] )/16, high: ( f.to[2] - f.from[2] )/16 };
	};
	// A cell's place, in blocks from its anchor, turned to face side.
	let turnAt = (side,[x,y,z]) => side == 'FRONT' ? [x,y,z] : side == 'BACK' ? [-x,-y,z] : side == 'LEFT' ? [y,-x,z] : [-y,x,z];

	// Every piece's blocks (PieceBlocks, by name, for js/dataBlocks.js) and, by what it stands for,
	// its piece (PieceOf). Each piece's cells: { at, blocks: { side: name } }.
	// A cell the same as one already made (a stage's boards, its curtain) shares that one's block, as
	// does a turned cell the same as another turning (a stage board seen from any side): each block is
	// a material in the carving's grids (Mat), 16 bits each since the pieces passed 256 (BlockGrid.mat).
	let PieceBlocks = {}, PieceOf = {}, PieceBlockByShape = new Map();
	let PieceBlockNames = [];
	// The blocks the walk check takes as open (js/carve.js, OpenOf): a cell that says passable (no
	// collision at all, as the moulding) or stepOver (met as its parts, all low enough to step over:
	// a balustrade, a step), so a piece of decor never stands in anyone's way.
	let PieceOpenNames = [];
	// Builds piece p (registry's key) into blocks: each cell turned each way it faces, a block each,
	// shared with any block already made the same. registry names it in errors ('TownPieces').
	let buildPiece = (registry,key,p) => {
		p.key = key;
		let NAME = key.replace( /([A-Z])/g, '_$1' ).toUpperCase();
		if( !Array.isArray( p.cells ) || !p.cells.length ) throw new Error( registry+'.'+key+': no cells' );
		let seen = new Set();
		p.cells.forEach( (cell,k) => {
			let at = cell.at.join(',');
			if( seen.has( at ) ) throw new Error( registry+'.'+key+': two cells at '+at );
			seen.add( at );
			if( !cell.parts.length ) throw new Error( registry+'.'+key+': cell '+at+' has no parts' );
			if( cell.passable && ( cell.stepOver || cell.collideParts ) ) throw new Error( registry+'.'+key+': cell '+at+' is passable, so it has no collision to be stepped over or met as parts' );
			for( let q of cell.parts ) if( cell.stepOver && q.collide !== false && q.indent[1] > StepOverHigh ) throw new Error( registry+'.'+key+': cell '+at+' is stepOver, but a part rises to '+(q.indent[1]*16)+'/16, over '+(StepOverHigh*16)+' (js/body.js, stepHeight)' );
			cell.blocks = {};
			for( let side of p.symmetric ? [ 'FRONT' ] : Object.keys( Sides ) ) {
				let parts = cell.parts.map( q => {
					let t = { indent: turnIndent( side, q.indent ), textureStem: turnStem( side, q.textureStem ) };
					if( q.top ) t.top = turnTop( side, q.top );
					if( q.collide === false ) t.collide = false;
					return t;
				} );
				let first = parts[0].textureStem;
				let def = { transparent: true, collideParts: !!( cell.collideParts || cell.stepOver ), parts: parts, textureStem: [ typeof first == 'string' ? first : first[0] ] };
				if( cell.passable ) def.passable = true;
				if( cell.light ) def.light = cell.light;
				if( cell.glowMask ) def.glowMask = true;
				if( cell.flames ) def.flames = cell.flames.map( f => turnFlame( side, f ) );	// its drawn flames (js/oilLights.js; js/flame.js, OilFlames)
				if( cell.flameAt ) def.flameAt = turnPoint( side, cell.flameAt ).map( v => v/16 );	// its open fire's middle, in 16ths, where it draws no flames (a forge's coals: js/dataBlocks.js, flameAt)
				if( cell.bees ) {	// the bees round it (js/bees.js; js/oilLights.js, its hives), their middle and the way out from a wall turned with it
					let e = cell.bees;
					if( !( e.n > 0 ) || !Array.isArray( e.at ) || !( e.reach > 0 ) ) throw new Error( registry+'.'+key+': cell '+at+'\'s bees are '+JSON.stringify( e )+', not { n, at: [x,y,z] in 16ths, reach, out? }' );
					def.bees = Object.assign( {}, e, { at: turnPoint( side, e.at ) } );
					if( e.out ) { let [ox,oy] = turnAt( side, [ e.out[0], e.out[1], 0 ] ); def.bees.out = [ ox, oy ]; }
				}
				if( cell.combs !== undefined ) def.combs = cell.combs;	// a hive's full combs, each tapped for wax and honey (js/play.js, takeComb)
				if( cell.honey ) def.honey = cell.honey;	// a kept hive's honey, made as one plays and tapped out (js/play.js, takeHoney)
				if( cell.outOf ) def.outOf = cell.outOf;	// a lamp put out: the lamp's key, so two lamps alike put out stay two blocks (js/oilLights.js, Lamps)
				if( cell.climbable ) def.climbable = true;
				if( cell.givesAir ) def.givesAir = true;	// an air vent: one in the water over it breathes (js/oilLights.js, airVent)
				if( p.affords ) def.affords = p.affords;	// what may be done at it (js/activities.js, Affordances)
				if( p.reads ) def.reads = readsOf( registry+'.'+key, side, cell.at, p.reads );	// a tap on it looks close at its written face (js/play.js, readAt): a stele
				if( cell.refines ) def.refines = cell.refines;	// a tap on it with what it takes refines that (js/play.js, Refines)	// one may take hold of it and climb (js/body.js, isClimbable): a balustrade
				let shape = JSON.stringify( def );
				let name = PieceBlockByShape.get( shape );
				if( !name ) {
					name = 'PIECE_'+NAME+'_'+k+( p.symmetric ? '' : '_'+side );
					if( PieceBlocks[name] ) throw new Error( registry+'.'+key+': its block '+name+' is another piece\'s already (two pieces with one key?)' );
					PieceBlocks[name] = def;
					PieceBlockByShape.set( shape, name );
					PieceBlockNames.push( name );
					if( cell.passable || cell.stepOver ) PieceOpenNames.push( name );
				}
				cell.blocks[side] = name;
			}
		} );
		return p;
	};
	// ---- the caves' own pieces: props of their rooms, as the town's (js/dress.js, Props; js/purposes.js) ----

	// A spire of rock rising from z0 to z1 (16ths from the piece's floor; past 16 it goes on into the cell over it), w0
	// across at its foot, thinning to a blunt tip, leaning lx, ly by its top: short tapers SpireStep high, each an
	// octagon (a box and four side boxes, all narrowing to the next's size), so its sides run smooth; a small cap on
	// top. Its parts, each [ cell's z, part ].
	let SpireStep = 3;
	let spire = (cx,cy,z0,z1,w0,lx,ly,tex) => {
		let out = [], n = Math.max( 2, Math.ceil( (z1-z0)/SpireStep ) );
		let at = (f) => ( { z: z0 + (z1-z0)*f, d: Math.max( 1.4, w0*Math.pow( 1-f, 0.85 ) ), x: cx + lx*f*f, y: cy + ly*f*f } );
		// One octagon tapering from a (bottom) to e (top), between heights za..zb within cell cz.
		let oct = (a,e,za,zb,cz) => {
			let box = (d,x,y,k0,k1,m0,m1) => [ x-d/2+d*k0, x-d/2+d*k1, y-d/2+d*m0, y-d/2+d*m1 ];
			for( let [k0,k1,m0,m1] of [ [ 0.15, 0.85, 0.15, 0.85 ], [ 0, 0.15, 0.3, 0.7 ], [ 0.85, 1, 0.3, 0.7 ], [ 0.3, 0.7, 0, 0.15 ], [ 0.3, 0.7, 0.85, 1 ] ] ) {
				let [x0,x1,y0,y1] = box( a.d, a.x, a.y, k0, k1, m0, m1 );
				out.push( [ cz, b( za-cz*16, zb-cz*16, x0, x1, y0, y1, tex, { top: box( e.d, e.x, e.y, k0, k1, m0, m1 ) } ) ] );
			}
		};
		for( let k=0 ; k<n ; ++k ) {
			let a = at( k/n ), e = at( (k+1)/n ), cut = Math.floor( a.z/16 )*16 + 16;
			if( e.z <= cut + 1e-6 ) { oct( a, e, a.z, e.z, Math.floor( a.z/16 ) ); continue; }
			let m = at( ( k + (cut-a.z)/(e.z-a.z) )/n );	// across a cell's top: split there
			oct( a, m, a.z, cut, Math.floor( a.z/16 ) );
			oct( m, e, cut, e.z, cut/16 );
		}
		let t = at(1), cz = Math.floor( (t.z+0.6-1e-6)/16 );	// the cap: a little round top
		out.push( [ cz, b( t.z-cz*16, t.z+0.6-cz*16, t.x-0.5, t.x+0.5, t.y-0.5, t.y+0.5, tex ) ] );
		return out;
	};
	// Its parts by cell, a piece's cells: [{ at: [0,0,z], parts }], cell z 0 up to the highest.
	let cellsOf = (parts) => {
		let top = Math.max( ...parts.map( ([z]) => z ) );
		return Array.from( { length: top+1 }, (_,z) => ( { at: [ 0, 0, z ], parts: parts.filter( p => p[0] == z ).map( p => p[1] ) } ) );
	};
	let CaveRock = T('rough_stone'), CaveTip = T('sandstone');	// dripstone's pale tan, against the cave's grey
	let CavePieces = {
		// Stalagmites (Ken, 13 Dec 2026: "for the stalagmate I think it would work better if it's more than one in the
		// box"): a cluster on a low flow of rock, the tallest near the wall, nearly two blocks, leaning a little out; three
		// smaller before it, down to a stub; each a smooth tapering spire. It faces into the room, so its four turns differ.
		stalagmites: {
			what: [ 'stalagmites' ],
			cells: cellsOf( [].concat(
				round( 14, 0, 1, CaveRock, 8.5, 9 ).map( p => [ 0, p ] ),		// the flow they rise from
				round( 8, 0, 0.6, CaveRock, 6, 4.5 ).map( p => [ 0, p ] ),
				spire( 9.5, 10, 1, 29, 9, -1.5, -1.5, CaveTip ),
				spire( 4.5, 8, 1, 17, 6, 0.8, -1, CaveTip ),
				spire( 12.5, 5, 0.6, 10, 5, -0.6, 0.4, CaveTip ),
				spire( 6, 4, 0.6, 5.5, 3.5, 0.3, -0.2, CaveTip ) ) ),
		},
	};

	// The pieces the maker made for community's kinds that stand (js/madeLooks.js, tools/make.js): town pieces, each
	// standing for its kind, its parts in this file's terms (b, its texture by name: T).
	for( let id in MadeLooks.pieces ) {
		let key = madeKey( id );
		if( TownPieces[key] ) throw new Error( 'Pieces: the made piece of '+id+' is keyed '+key+', which TownPieces has already' );
		TownPieces[key] = { what: [ id ], made: true, cells: MadeLooks.pieces[id].cells.map( c => ( { at: c.at,
			parts: c.parts.map( ([z0,z1,x0,x1,y0,y1,tex,more]) => b( z0, z1, x0, x1, y0, y1, T(tex), more ) ) } ) ) };
	}

	for( let [registry,pieces] of [ [ 'TownPieces', TownPieces ], [ 'CavePieces', CavePieces ] ] ) for( let key in pieces ) {
		let p = pieces[key];
		if( !Array.isArray( p.what ) || !p.what.length ) throw new Error( registry+'.'+key+': no what (the stand-ins it replaces, or the prop it is)' );
		for( let what of p.what ) {
			if( PieceOf[what] ) throw new Error( registry+': '+key+' and '+PieceOf[what].key+' both stand for the '+what );
			if( StillStandIns.includes( what ) ) throw new Error( registry+'.'+key+' stands for the '+what+', which StillStandIns still lists' );
			PieceOf[what] = p;
		}
		buildPiece( registry, key, p );
	}

	return {
		TownPieces: TownPieces,
		CavePieces: CavePieces,
		PieceOf: PieceOf,
		PieceBlocks: PieceBlocks,
		PieceBlockNames: PieceBlockNames,
		PieceOpenNames: PieceOpenNames,
		PieceSides: Sides,
		buildPiece: buildPiece,
		pieceParts: { b: b, T: T, round: round, legs: legs, octagon: octagon, wheel: wheel, Fine: Fine, Dressed: Dressed, Stone: Stone, Linen: Linen, Embers: Embers, Iron: Iron },
		StillStandIns: StillStandIns,
		pieceSideFacing: sideFacing,
		pieceTurnAt: turnAt,
	};
});
