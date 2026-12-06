Module.add('classical',function() {

	// Classical dress (Ken, 6 Dec 2026: "build all c objects except hard ones ... as you build each,
	// figure a placement algorithm and test it. try to keep these from ever interfering with normal
	// generation - they are all decorative"): the parts of Greek and Roman building that dress the
	// worked rooms and halls of the classical themes (CarvePalettes' classical: the crypt and the
	// cistern), in the obelisk's stone (js/dataBlocks.js, OBELISK_*: the moulding's too):
	//   c1  dentils: the cornice's row of teeth (the roman order's cornice);
	//   c2  the architrave's three bands under the cornice, and a base course along the walls' foot;
	//   c3  column bases, c4 Doric and Tuscan capitals, c5 round shafts, plain or fluted;
	//   c6  pilasters and engaged half-columns;
	//   c7  balustrades along a ledge's drop and a chasm's rim;
	//   c8  the crepidoma: two steps round a dais, its top the third;
	//   c9  the Doric frieze: triglyphs and metopes (the doric order's cornice);
	//   c10 a pediment over a doorway, and the aedicula's strips either side of it;
	//   c11 arch dress in the halls: a keystone under each tall arch's crown, corbels under its springing;
	//   c12 statues, urns and candles in niches set into the walls;
	//   c13 urns, amphorae and kraters on pedestals in the corners;
	//   c14 coffered ceilings; c15 steles in tombs and shrines, herms either side of doorways;
	//   c16 bands of texture: the meander and egg-and-dart on the roman cornice (here), mosaic floors
	//       and rusticated walls (the palettes' rules, js/carve.js);
	//   c18 caryatids: the town's statue (js/dataPieces.js) without its staff, in place of a column.
	// (c17, the Ionic volute and the Corinthian acanthus, is left: Ken, "except hard ones".)
	//
	// The blocks are pieces (js/dataPieces.js, buildPiece): drawn facing front (x across, y 0 at the
	// front and 16 at the back, where the wall is; z up; in 16ths) and built turned each way. A piece
	// that hangs on a wall or lies at one's feet is passable (no collision) or stepOver (met as its
	// parts, all lower than a step), so open to the walk check (js/carve.js, OpenOf); one that stands
	// free (a vase, a stele, a herm) is solid and set only where Decor's fit says it cuts no way past
	// it; one that takes a column's or a wall's place is as solid as what it replaced.
	//
	// Never in normal generation's way: the kinds here are Decor's dress (js/decor.js, Decor.dress),
	// laid after everything else is placed, the traps' sites included (js/carve.js, build), and kept
	// off the spawn, every waypoint and every trap; the walk check then runs again, and a dress that
	// broke it is a loud error. So the spawn, the waypoints, the Notables and the traps are where they'd
	// be without it, and the seeds' other random draws are untouched (each kind draws from its own:
	// story.rng with the kind's name).

	let { b, T, Fine, Dressed, Linen, Embers, Iron } = pieceParts;
	let Fluted = T('fluted'), FriezeDoric = T('frieze_doric'), Meander = T('meander'), EggDart = T('egg_dart');
	let Stele = T('stele'), Urn = T('urn'), Clay = T('clay');

	// A pixel circle's boxes (as the mine's timbers, js/dataBlocks.js, MineTrunkSection): d across (even,
	// in 16ths), z0..z1 up, its middle at cx, cy; each row of it a strip across x, rows of one width one
	// box. y0..y1 clip it (an engaged column's back goes into the wall): optional, none clipped.
	let round = (d,z0,z1,tex,cx=8,cy=8,y0=-Infinity,y1=Infinity) => {
		if( d % 2 || d <= 0 ) throw new Error( 'Classical: a round '+d+' across, not an even number of 16ths' );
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

	// A band along a wall (a cornice, an architrave, a base course; the crepidoma's steps, the dais its
	// wall): layers, each { z: [z0,z1], d: out from the wall, tex, and optional teeth: [period, offset,
	// width], the windows along the wall it fills (dentils, triglyphs; each symmetric in a block, so a
	// run reads the same turned). Three forms, the wall at the back (y 16): a run, along it; an inside
	// corner, walls at the back and the left; an outside corner's nub, the wall diagonal, back left.
	let bandParts = (form,layers) => {
		let out = [];
		for( let L of layers ) {
			let [z0,z1] = L.z, d = L.d;
			let along = (a0,a1,make) => {
				if( !L.teeth ) { make( a0, a1 ); return; }
				let [period,offset,width] = L.teeth;
				for( let s=offset ; s<16 ; s+=period ) {
					let lo = Math.max( a0, s ), hi = Math.min( a1, s+width );
					if( hi > lo ) make( lo, hi );
				}
			};
			if( form == 'run' ) along( 0, 16, (a0,a1) => out.push( b( z0, z1, a0, a1, 16-d, 16, L.tex ) ) );
			else if( form == 'in' ) {
				along( 0, 16, (a0,a1) => out.push( b( z0, z1, a0, a1, 16-d, 16, L.tex ) ) );
				along( 0, 16-d, (a0,a1) => out.push( b( z0, z1, 0, d, a0, a1, L.tex ) ) );
			}
			else if( form == 'nub' ) out.push( b( z0, z1, 0, d, 16-d, 16, L.tex ) );
			else throw new Error( 'Classical: a band form '+form+', not run, in or nub' );
		}
		return out;
	};
	let BandForms = [ 'run', 'in', 'nub' ];
	let Bands = {
		// c9: the doric order's cornice, in place of the moulding: the frieze of triglyphs (proud, one a
		// block) and metopes (the frieze texture's reliefs between), a fillet, the corona and its cyma.
		corniceDoric: { cell: { passable: true }, layers: [
			{ z: [0,6], d: 1.5, tex: FriezeDoric },
			{ z: [0,6], d: 2.25, tex: FriezeDoric, teeth: [16,5,6] },
			{ z: [6,7], d: 2.5, tex: Fine },
			{ z: [7,12], d: 3.75, tex: Fine },
			{ z: [12,14], d: 4.25, tex: Fine },
			{ z: [14,16], d: 4.75, tex: Fine } ] },
		// c1, c16: the roman order's: a frieze of the meander, a fillet, dentils (four a block) on their
		// band, an ovolo of egg-and-dart, the corona and its cyma.
		corniceRoman: { cell: { passable: true }, layers: [
			{ z: [0,5], d: 1.5, tex: Meander },
			{ z: [5,6], d: 2, tex: Fine },
			{ z: [6,8.5], d: 2, tex: Fine },
			{ z: [6,8.5], d: 3, tex: Fine, teeth: [4,1,2] },
			{ z: [8.5,10], d: 3.5, tex: EggDart },
			{ z: [10,13.5], d: 4, tex: Fine },
			{ z: [13.5,16], d: 4.5, tex: Fine } ] },
		// c2: the architrave, three bands each standing further out than the one under it, and its crown,
		// in the top of the block under the cornice.
		architrave: { cell: { passable: true }, layers: [
			{ z: [8,10.5], d: 1, tex: Fine },
			{ z: [10.5,13], d: 1.5, tex: Fine },
			{ z: [13,15], d: 2, tex: Fine },
			{ z: [15,16], d: 2.5, tex: Fine } ] },
		// c2: the base course along a wall's foot: a plinth, a roll and a fillet.
		baseCourse: { cell: { passable: true }, layers: [
			{ z: [0,3], d: 2.5, tex: Fine },
			{ z: [3,4.5], d: 1.75, tex: Fine },
			{ z: [4.5,5], d: 1.25, tex: Fine } ] },
		// c8: the crepidoma, round a dais (its wall): two steps, a third of a block each, the dais the third.
		crepidoma: { cell: { stepOver: true }, layers: [
			{ z: [0,16/3], d: 10, tex: Fine },
			{ z: [16/3,32/3], d: 5, tex: Fine } ] },
	};

	// % of rooms of columns, each column at least four high, whose columns are caryatids (Ken, 6 Dec
	// 2026: "make 50% of columns caryatid").
	let CaryatidChance = 50;
	let ClassicalPieces = {};
	for( let name in Bands ) for( let form of BandForms ) {
		ClassicalPieces[ name+'_'+form ] = { cells: [ Object.assign( { at: [0,0,0], parts: bandParts( form, Bands[name].layers ) }, Bands[name].cell ) ] };
	}

	Object.assign( ClassicalPieces, {
		// c3: the Attic base, in place of a column's foot: a square plinth, a torus, the scotia, a torus,
		// and the shaft's start.
		columnBase: { symmetric: true, cells: [ { at: [0,0,0], parts: [].concat(
			[ b( 0, 3, 0.5, 15.5, 0.5, 15.5, Fine ) ], round( 14, 3, 5, Fine ), round( 12, 5, 6, Fine ), round( 14, 6, 7.5, Fine ), round( 12, 7.5, 16, Fine ) ) } ] },
		// c5: the shaft, round, plain or fluted (the fluted texture's grooves, cropped round it).
		shaftPlain: { symmetric: true, cells: [ { at: [0,0,0], parts: round( 12, 0, 16, Fine ) } ] },
		shaftFluted: { symmetric: true, cells: [ { at: [0,0,0], parts: round( 12, 0, 16, Fluted ) } ] },
		// c4: the Doric capital, under the ceiling: the shaft's neck, an annulet, the echinus flaring
		// up to the square abacus, and the beam over it.
		capitalDoric: { symmetric: true, cells: [ { at: [0,0,0], parts: [].concat(
			round( 12, 0, 4, Fine ), round( 14, 4, 5, Fine ),
			[ b( 5, 9, 2, 14, 2, 14, Fine, { top: [ 0.5, 15.5, 0.5, 15.5 ] } ),
			b( 9, 12, 0.25, 15.75, 0.25, 15.75, Fine ),
			b( 12, 16, 0, 16, 0, 16, Fine ) ] ) } ] },
		// c4: the Tuscan capital: an astragal, the neck, a rounded echinus, a thick plain abacus.
		capitalTuscan: { symmetric: true, cells: [ { at: [0,0,0], parts: [].concat(
			round( 12, 0, 5, Fine ), round( 14, 5, 6, Fine ), round( 12, 6, 8, Fine ), round( 14, 8, 9.5, Fine ), round( 16, 9.5, 11, Fine ),
			[ b( 11, 16, 0, 16, 0, 16, Fine ) ] ) } ] },
		// Where the cornice wraps a column (the moulding's impost, js/decor.js): a block of the stone.
		impost: { symmetric: true, cells: [ { at: [0,0,0], parts: [ b( 0, 16, 0, 16, 0, 16, Fine ) ] } ] },
		// c18: a caryatid (Ken: "like the statue you use in towns sans a staff"), facing front: her
		// pedestal, her robed lower half, her upper (both arms down), a basket on her head, and the
		// capital she carries; a square pier over it up to the ceiling where the room is taller.
		caryatidPedestal: { symmetric: true, cells: [ { at: [0,0,0], parts: [
			b( 0, 2, 1, 15, 1, 15, Fine ), b( 2, 14, 2.5, 13.5, 2.5, 13.5, Fine ), b( 14, 16, 1.5, 14.5, 1.5, 14.5, Fine ) ] } ] },
		caryatidLower: { cells: [ { at: [0,0,0], parts: [
			b( 0, 1.5, 3.5, 12.5, 4, 12, Dressed ),
			b( 1.5, 16, 4, 12, 4.5, 11.5, Dressed, { top: [ 4.75, 11.25, 5.25, 10.75 ] } ),
			b( 10, 16, 7, 9, 3.6, 4.6, Dressed ) ] } ] },
		caryatidUpper: { cells: [ { at: [0,0,0], parts: [].concat( [
			b( 0, 5, 4.75, 11.25, 5.25, 10.75, Dressed ),
			b( 3.5, 6, 3, 13, 5.5, 10.5, Dressed ),
			b( 0, 6, 2.5, 4.5, 6.5, 9.5, Dressed ), b( 0, 6, 11.5, 13.5, 6.5, 9.5, Dressed ),
			b( 6, 7, 7, 9, 7, 9, Dressed ),
			b( 7, 11.5, 5.75, 10.25, 5.75, 10.25, Dressed ),
			b( 8.5, 11.5, 5.25, 10.75, 6.5, 11, Dressed ) ],
			round( 6, 11.5, 16, Fine ) ) } ] },
		caryatidCapital: { symmetric: true, cells: [ { at: [0,0,0], parts: [].concat(
			round( 6, 0, 3, Fine ),
			[ b( 3, 7, 4, 12, 4, 12, Fine, { top: [ 1, 15, 1, 15 ] } ), b( 7, 16, 0, 16, 0, 16, Fine ) ] ) } ] },
		pier: { symmetric: true, cells: [ { at: [0,0,0], parts: [ b( 0, 16, 1.5, 14.5, 1.5, 14.5, Fine ) ] } ] },
		// c6: a pilaster against the wall (the back): flat, fluted, on a base, under a capital.
		pilasterBase: { cells: [ { at: [0,0,0], parts: [
			b( 0, 3, 1, 15, 2, 16, Fine ), b( 3, 5, 1.75, 14.25, 2.75, 16, Fine ), b( 5, 16, 2.5, 13.5, 4, 16, Fluted ) ] } ] },
		pilasterShaft: { cells: [ { at: [0,0,0], parts: [ b( 0, 16, 2.5, 13.5, 4, 16, Fluted ) ] } ] },
		pilasterCapital: { cells: [ { at: [0,0,0], parts: [
			b( 0, 4, 2.5, 13.5, 4, 16, Fine ), b( 4, 8, 2.5, 13.5, 4, 16, Fine, { top: [ 1, 15, 2.5, 16 ] } ),
			b( 8, 11, 0.5, 15.5, 2, 16, Fine ), b( 11, 16, 0, 16, 0, 16, Fine ) ] } ] },
		// c6: an engaged half-column: round, its middle 3/16 short of the wall, its back in it.
		halfColumnBase: { cells: [ { at: [0,0,0], parts: [].concat(
			[ b( 0, 3, 1, 15, 4, 16, Fine ) ], round( 14, 3, 5, Fine, 8, 13, 0, 16 ), round( 12, 5, 16, Fine, 8, 13, 0, 16 ) ) } ] },
		halfColumnShaft: { cells: [ { at: [0,0,0], parts: round( 12, 0, 16, Fluted, 8, 13, 0, 16 ) } ] },
		halfColumnCapital: { cells: [ { at: [0,0,0], parts: [].concat(
			round( 12, 0, 4, Fine, 8, 13, 0, 16 ), round( 14, 4, 5, Fine, 8, 13, 0, 16 ),
			[ b( 5, 9, 2, 14, 7, 16, Fine, { top: [ 0.5, 15.5, 5, 16 ] } ), b( 9, 12, 0.25, 15.75, 4.5, 16, Fine ), b( 12, 16, 0, 16, 0, 16, Fine ) ] ) } ] },
		// c11: a keystone hanging under a tall arch's crown, a wedge wider at its top, the arch across x;
		// and a corbel under an arch's springing, against the wall (the back), stepping out as it rises.
		keystone: { cells: [ { at: [0,0,0], passable: true, parts: [ b( 11, 16, 6.5, 9.5, 0.75, 15.25, Fine, { top: [ 5.5, 10.5, 0.75, 15.25 ] } ) ] } ] },
		corbel: { cells: [ { at: [0,0,0], passable: true, parts: [
			b( 10, 12, 6, 10, 13, 16, Fine ), b( 12, 14, 5, 11, 11, 16, Fine ), b( 14, 16, 4, 12, 9, 16, Fine ) ] } ] },
		// c10: the aedicula's strip either side of a doorway, against the wall, two high.
		aediculaStrip: { cells: [
			{ at: [0,0,0], passable: true, parts: [ b( 0, 2, 4, 12, 13, 16, Fine ), b( 2, 16, 4.75, 11.25, 14, 16, Fluted ) ] },
			{ at: [0,0,1], passable: true, parts: [ b( 0, 13, 4.75, 11.25, 14, 16, Fluted ), b( 13, 16, 4, 12, 13, 16, Fine ) ] } ] },
		// c15: a stele against the wall, two high: a base, the inscribed slab, a pediment on top.
		stele: { cells: [
			{ at: [0,0,0], parts: [ b( 0, 3, 2, 14, 8, 16, Fine ), b( 3, 16, 3, 13, 11, 15, Stele ) ] },
			{ at: [0,0,1], parts: [ b( 0, 8, 3, 13, 11, 15, Stele ),
				b( 8, 10, 2.5, 13.5, 10.5, 15.5, Fine ), b( 10, 11.5, 4.5, 11.5, 10.5, 15.5, Fine ), b( 11.5, 12.5, 6.5, 9.5, 10.5, 15.5, Fine ) ] } ] },
		// c15: a herm, facing front: a pillar a little wider at its top, and the bust of a bearded god.
		herm: { cells: [
			{ at: [0,0,0], parts: [ b( 0, 2, 3, 13, 3, 13, Fine ), b( 2, 16, 4.75, 11.25, 5, 11, Fine, { top: [ 4.5, 11.5, 4.75, 11.25 ] } ) ] },
			{ at: [0,0,1], parts: [ b( 0, 5, 4.5, 11.5, 4.75, 11.25, Fine ),
				b( 5, 7.5, 3.5, 12.5, 5.5, 10.5, Dressed ), b( 7.5, 8.5, 7, 9, 7, 9, Dressed ),
				b( 8.5, 12.5, 5.75, 10.25, 5.75, 10.25, Dressed ), b( 8.5, 10.5, 6.5, 9.5, 4.75, 5.75, Dressed ),
				b( 11.5, 13, 5.5, 10.5, 6, 10.5, Dressed ) ] } ] },
		// c14: a coffer, a ceiling block with a square sunk in its underside in two steps, a boss in it.
		coffer: { symmetric: true, cells: [ { at: [0,0,0], parts: [
			b( 4, 16, 0, 16, 0, 16, Fine ),
			b( 0, 4, 0, 2, 0, 16, Fine ), b( 0, 4, 14, 16, 0, 16, Fine ), b( 0, 4, 2, 14, 0, 2, Fine ), b( 0, 4, 2, 14, 14, 16, Fine ),
			b( 2, 4, 2, 3.5, 2, 14, Fine ), b( 2, 4, 12.5, 14, 2, 14, Fine ), b( 2, 4, 3.5, 12.5, 2, 3.5, Fine ), b( 2, 4, 3.5, 12.5, 12.5, 14, Fine ),
			b( 3, 4, 7, 9, 7, 9, Dressed ) ] } ] },
	} );

	// c7: a balustrade along its block's front (the drop): a plinth, three balusters, the handrail; or
	// along its front and left (a ledge's corner), or front and back (a causeway, a drop either side).
	let balusters = (along) => {
		let out = [], put = (z0,z1,c,h,d,top) => out.push( along == 'x' ? b( z0, z1, c-h, c+h, 2-d, 2+d, Fine, top ? { top: [ c-top[0], c+top[0], 2-top[1], 2+top[1] ] } : null )
			: b( z0, z1, 2-d, 2+d, c-h, c+h, Fine, top ? { top: [ 2-top[1], 2+top[1], c-top[0], c+top[0] ] } : null ) );
		for( let c of [ 8/3, 8, 40/3 ] ) {
			put( 2, 3, c, 1.25, 1.25 );
			put( 3, 6.5, c, 1.1, 1.1, [ 1.7, 1.7 ] );
			put( 6.5, 9.5, c, 1.7, 1.7, [ 0.9, 0.9 ] );
			put( 9.5, 10.5, c, 0.9, 0.9 );
			put( 10.5, 12, c, 1.3, 1.3 );
		}
		return out;
	};
	let railFront = (a0,a1) => [ b( 0, 2, a0, a1, 0.5, 3.5, Fine ), b( 12, 14, a0, a1, 0.25, 3.75, Fine ), b( 14, 14.5, a0, a1, 0.75, 3.25, Fine ) ];
	let railLeft = (a0,a1) => [ b( 0, 2, 0.5, 3.5, a0, a1, Fine ), b( 12, 14, 0.25, 3.75, a0, a1, Fine ), b( 14, 14.5, 0.75, 3.25, a0, a1, Fine ) ];
	let turn180 = (parts) => parts.map( q => Object.assign( {}, q, { indent: [ q.indent[0], q.indent[1], 1-q.indent[3], 1-q.indent[2], 1-q.indent[5], 1-q.indent[4] ] },
		q.top ? { top: [ 1-q.top[1], 1-q.top[0], 1-q.top[3], 1-q.top[2] ] } : {} ) );
	ClassicalPieces.balustradeRun = { cells: [ { at: [0,0,0], stepOver: true, climbable: true, parts: railFront( 0, 16 ).concat( balusters('x') ) } ] };
	ClassicalPieces.balustradeCorner = { cells: [ { at: [0,0,0], stepOver: true, climbable: true, parts: railFront( 0, 16 ).concat( balusters('x'), railLeft( 3.5, 16 ),
		balusters('y').filter( q => q.indent[4] > 3.5/16 ) ) } ] };
	ClassicalPieces.balustradePair = { cells: [ { at: [0,0,0], stepOver: true, climbable: true, parts: railFront( 0, 16 ).concat( balusters('x'), turn180( railFront( 0, 16 ).concat( balusters('x') ) ) ) } ] };

	// c10: a pediment over a doorway, against the wall (the back), three blocks across (x -1, 0, 1 in
	// blocks), in the block row over the door: the horizontal cornice along its foot, the tympanum
	// rising to its apex in 2/16 steps, and the raking cornice along its slopes. In 16ths across all
	// three, 0..48: from 2 to 46, its apex at 24, 12 over the cornice's top.
	let pedimentCells = [ -1, 0, 1 ].map( cx => {
		let parts = [], x0 = 16*(cx+1);
		let local = (X0,X1) => [ Math.max( 0, X0-x0 ), Math.min( 16, X1-x0 ) ];
		let [g0,g1] = local( 2, 46 );
		parts.push( b( 0, 2, g0, g1, 11, 16, Fine ) );
		for( let X=2 ; X<46 ; X+=2 ) {
			if( X+2 <= x0 || X >= x0+16 ) continue;
			let h = 2 + 12*( 1 - Math.abs( X+1-24 )/22 ), [a0,a1] = local( X, X+2 );
			if( h-1.5 > 2 ) parts.push( b( 2, h-1.5, a0, a1, 13.5, 16, Fine ) );
			parts.push( b( h-1.5, Math.min( 16, h+0.5 ), a0, a1, 11, 16, Fine ) );
		}
		return { at: [cx,0,0], passable: true, parts: parts };
	} );
	ClassicalPieces.pediment = { cells: pedimentCells };

	// c12: a niche set into the wall, two high, in place of the wall's blocks (solid, as they were):
	// the stone round a recess 10/16 deep with an arched head, and what stands in it.
	let nicheShell = (upper) => upper ? [
		b( 0, 16, 0, 16, 10, 16, Fine ), b( 0, 16, 0, 3, 0, 10, Fine ), b( 0, 16, 13, 16, 0, 10, Fine ),
		b( 12, 16, 3, 4.5, 0, 10, Fine ), b( 12, 16, 11.5, 13, 0, 10, Fine ), b( 13.5, 16, 4.5, 6, 0, 10, Fine ), b( 13.5, 16, 10, 11.5, 0, 10, Fine ),
		b( 14.5, 16, 6, 10, 0, 10, Fine ) ] : [
		b( 0, 16, 0, 16, 10, 16, Fine ), b( 0, 16, 0, 3, 0, 10, Fine ), b( 0, 16, 13, 16, 0, 10, Fine ), b( 0, 2, 3, 13, 0, 10, Fine ) ];
	ClassicalPieces.nicheStatue = { cells: [
		{ at: [0,0,0], parts: nicheShell( false ).concat( [ b( 2, 3.5, 5, 11, 2.5, 8, Dressed ),
			b( 3.5, 16, 6, 10, 3.5, 7.5, Dressed, { top: [ 6.25, 9.75, 3.75, 7.25 ] } ) ] ) },
		{ at: [0,0,1], parts: nicheShell( true ).concat( [ b( 0, 3, 6.25, 9.75, 3.75, 7.25, Dressed ), b( 2, 4, 5.25, 10.75, 4, 7, Dressed ),
			b( 0, 4, 4.75, 5.25, 4.5, 6.5, Dressed ), b( 0, 4, 10.75, 11.25, 4.5, 6.5, Dressed ),
			b( 4, 4.75, 7.4, 8.6, 5, 6.5, Dressed ), b( 4.75, 7.75, 6.5, 9.5, 4.25, 7.25, Dressed ) ] ) } ] };
	ClassicalPieces.nicheUrn = { cells: [
		{ at: [0,0,0], parts: nicheShell( false ).concat( round( 4, 2, 3.5, Urn, 8, 5 ), round( 6, 3.5, 5.5, Urn, 8, 5 ), round( 8, 5.5, 9.5, Urn, 8, 5 ),
			round( 6, 9.5, 11, Urn, 8, 5 ), round( 4, 11, 12.5, Urn, 8, 5 ), round( 6, 12.5, 13.5, Urn, 8, 5 ) ) },
		{ at: [0,0,1], parts: nicheShell( true ) } ] };
	ClassicalPieces.nicheCandle = { cells: [
		{ at: [0,0,0], light: [ 12, 9, 5 ], glowMask: true, parts: nicheShell( false ).concat( round( 6, 2, 3, Iron, 8, 5 ), round( 2, 3, 8, Linen, 8, 5 ),
			[ b( 8, 10, 7.6, 8.4, 4.6, 5.4, Embers ) ] ) },
		{ at: [0,0,1], parts: nicheShell( true ) } ] };

	// c13: a vase on a pedestal, one block: an urn, an amphora (with its handles), a krater.
	let pedestal = [ b( 0, 5, 3, 13, 3, 13, Fine ), b( 5, 6, 2.5, 13.5, 2.5, 13.5, Fine ) ];
	ClassicalPieces.vaseUrn = { symmetric: true, cells: [ { at: [0,0,0], parts: pedestal.concat(
		round( 6, 6, 7, Urn ), round( 8, 7, 8, Urn ), round( 10, 8, 12, Urn ), round( 8, 12, 13.5, Urn ), round( 6, 13.5, 15, Urn ), round( 8, 15, 16, Urn ) ) } ] };
	ClassicalPieces.vaseAmphora = { symmetric: true, cells: [ { at: [0,0,0], parts: pedestal.concat(
		round( 4, 6, 7.5, Clay ), round( 6, 7.5, 9, Clay ), round( 8, 9, 12.5, Clay ), round( 6, 12.5, 14, Clay ), round( 4, 14, 15.5, Clay ), round( 6, 15.5, 16, Clay ),
		[ b( 12.5, 15, 4.5, 5.5, 7.5, 8.5, Clay ), b( 12.5, 15, 10.5, 11.5, 7.5, 8.5, Clay ) ] ) } ] };
	ClassicalPieces.vaseKrater = { symmetric: true, cells: [ { at: [0,0,0], parts: pedestal.concat(
		round( 6, 6, 7.5, Clay ), round( 4, 7.5, 9, Clay ), round( 10, 9, 11, Clay ), round( 12, 11, 14, Clay ), round( 14, 14, 16, Clay ) ) } ] };

	for( let key in ClassicalPieces ) buildPiece( 'ClassicalPieces', key, ClassicalPieces[key] );

	// ---------- placing them ----------

	let parts = () => {
		if( typeof CarveParts === 'undefined' ) throw new Error( 'Classical: CarveParts (js/carve.js) isn\'t loaded' );
		return CarveParts;
	};
	// The four sides of a block, as the moulding names them (js/decor.js, MouldingSides).
	let Sides4 = [ { x: -1, y: 0, name: 'LEFT' }, { x: 1, y: 0, name: 'RIGHT' }, { x: 0, y: -1, name: 'FRONT' }, { x: 0, y: 1, name: 'BACK' } ];
	let DirOf = { LEFT: [-1,0], RIGHT: [1,0], FRONT: [0,-1], BACK: [0,1] };
	let same = (p,q) => p[0] == q[0] && p[1] == q[1];
	// A piece's cell's block, the piece turned so that its frame's directions frame land on dirs (the
	// world's compass steps, in any order): a band's wall, a balustrade's drops.
	let blockFacing = (key,k,frame,dirs) => {
		let p = ClassicalPieces[key];
		if( !p ) throw new Error( 'Classical: no piece '+key );
		for( let side in PieceSides ) {
			let t = frame.map( f => pieceTurnAt( side, [ f[0], f[1], 0 ] ) );
			if( t.length == dirs.length && t.every( q => dirs.some( d => same( q, d ) ) ) ) return p.cells[k].blocks[ p.symmetric ? 'FRONT' : side ];
		}
		throw new Error( 'Classical: '+key+' can\'t be turned to '+JSON.stringify( dirs ) );
	};
	let BandFrame = { run: [[0,1]], in: [[0,1],[-1,0]], nub: [[-1,1]] };
	let bandBlock = (band,form,dirs) => blockFacing( band+'_'+form, 0, BandFrame[form], dirs );
	// Every block of a band, of a piece: the kinds' mats.
	let bandMats = (band) => [].concat( ...BandForms.map( f => Object.values( ClassicalPieces[band+'_'+f].cells[0].blocks ) ) );
	let pieceMats = (...keys) => [ ...new Set( [].concat( ...keys.map( key => [].concat( ...ClassicalPieces[key].cells.map( c => Object.values( c.blocks ) ) ) ) ) ) ];
	// Each cell of piece key facing side, anchored at x,y,z: [x,y,z,block] for a set.
	let pieceSet = (key,side,x,y,z) => {
		let p = ClassicalPieces[key];
		return p.cells.map( cell => { let [dx,dy,dz] = pieceTurnAt( side, cell.at ); return [ x+dx, y+dy, z+dz, cell.blocks[ p.symmetric ? 'FRONT' : side ] ]; } );
	};

	// Whether the carving's theme is classical (its palette says, true or false, every one: js/carve.js).
	let classicalTheme = (c) => {
		if( typeof c.palette.classical != 'boolean' ) throw new Error( 'Classical: the theme\'s palette (js/carve.js, CarvePalettes) has no classical, true or false' );
		return c.palette.classical;
	};
	// Why room isn't dressed, or null: a classical theme's worked rooms but the entry (the spawn and the
	// way to town are there) and the foyer (the way home's: plain walls, Ken's call, l3).
	let notDressed = (c,room) => {
		if( !classicalTheme( c ) ) return 'not a classical theme';
		let program = room.plan.program;
		if( typeof program.worked != 'boolean' ) throw new Error( 'Classical: room '+room.id+'\'s program has no worked (js/room.js, planRoom)' );
		if( !program.worked ) return 'a natural room';
		if( room.beat.role == 'entry' ) return 'the entry';
		if( program.purpose == 'foyer' ) return 'the foyer, plain';
		return null;
	};
	// A room's order (Ken's c4, c9): doric (the triglyph frieze, Doric capitals, fluted shafts) or roman
	// (the meander and dentils, Tuscan capitals, plain shafts), half each, by the seed.
	let orderOf = (c,room) => c.story.rng( 'classical order', room.id ).chance100( 50 ) ? 'doric' : 'roman';
	let columnsOf = (c,room) => {
		let cols = c.columns[room.id];
		if( !cols ) throw new Error( 'Classical: room '+room.id+' has no block columns (js/carve.js, carveRoom)' );
		return cols;
	};
	let dressedRooms = (c,out,label) => {
		let rooms = [];
		for( let id in c.layout.rooms ) {
			let room = c.layout.rooms[id], no = notDressed( c, room );
			if( no ) continue;	// the theme's or the room's nature: nothing to report per kind
			rooms.push( room );
		}
		return rooms;
	};
	// The halls the dress goes in (Ken, 6 Dec 2026: "now also apply to hallways, and ceilings where
	// sensible"): a classical theme's worked halls, each with its piece (js/hall.js, Hall) and its
	// floor's columns as rooms' are (Hall.cols: x, y in the grid, feet, top, i its block along the
	// line), stair where its block or the one either side along the line is a step.
	let dressedHalls = (c) => {
		if( !classicalTheme( c ) ) return [];
		if( !c.hallPieces ) throw new Error( 'Classical: the carving has no hall pieces (js/carve.js, buildHallPiece)' );
		let out = [];
		for( let id of Object.keys( c.layout.halls ).sort() ) {
			let hall = c.layout.halls[id];
			if( typeof hall.worked != 'boolean' ) throw new Error( 'Classical: hall '+id+' has no worked (js/dress.js, Dressing.hallWorked)' );
			if( !hall.worked ) continue;
			let h = c.hallPieces[id];
			if( !h || !h.cols || !h.line ) throw new Error( 'Classical: hall '+id+' has no piece with its columns and line (js/carve.js, buildHallPiece; js/hall.js)' );
			let l = h.line, stair = (i) => [ i-1, i, i+1 ].some( j => l[j] && l[j].rise );
			let cols = [ ...h.cols.values() ].map( q => ({ x: q.x, y: q.y, feet: q.feet, top: q.top, i: q.i, stair: stair( q.i ) }) );
			out.push( { id: id, hall: hall, h: h, cols: cols } );
		}
		return out;
	};
	// What a band runs on: the structure's sealed rock, not a doorway's lips (frames), nor a pillar.
	let walls = (c,bones) => {	// bones: optional, true to count an ossuary's bonework as wall (a pilaster's)
		let { Mat, MatName } = parts(), of = new Uint8Array( MatName.length );
		for( let m of [ 'WALL', 'CEILING', 'FLOOR' ].concat( bones ? [ 'BONEWALL', 'SKULLBAND', 'SKULLS' ] : [] ) ) of[ Mat[m] ] = 1;
		return (x,y,z) => c.grid.has(x,y,z) && of[ c.grid.get(x,y,z) ] === 1 && !c.frames[ c.grid.index(x,y,z) ];
	};
	// A band laid round the columns given, each at the height zOf gives (null: none there), against
	// whatever isWall says: a run or an inside corner where its block is open air with wall on one or two
	// sides (not opposite), and a nub where the runs either side of a wall's corner meet. ok(col,z), more
	// a band asks of a block (null, or why not).
	let layBand = (c,cols,zOf,isWall,band,ok,skip) => {
		let { Mat } = parts(), g = c.grid, set = [], laid = new Map();
		let open = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == Mat.OPEN && !c.frames[ g.index(x,y,z) ];
		for( let col of cols ) {
			let z = zOf( col );
			if( z === null || !open( col.x, col.y, z ) ) continue;
			let mask = 0;
			Sides4.forEach( (s,k) => { if( isWall( col.x+s.x, col.y+s.y, z ) ) mask |= 1<<k; } );
			if( !mask ) continue;
			if( (mask & 3) == 3 || (mask & 12) == 12 ) { skip( 'a gap a block wide' ); continue; }
			let no = ok( col, z );
			if( no ) { skip( no ); continue; }
			let dirs = Sides4.filter( (s,k) => mask & (1<<k) ).map( s => [ s.x, s.y ] );
			set.push( [ col.x, col.y, z, bandBlock( band, dirs.length == 1 ? 'run' : 'in', dirs ) ] );
			laid.set( g.index( col.x, col.y, z ), mask );
		}
		for( let col of cols ) {
			let z = zOf( col );
			if( z === null || !open( col.x, col.y, z ) || laid.has( g.index( col.x, col.y, z ) ) ) continue;
			if( Sides4.some( s => isWall( col.x+s.x, col.y+s.y, z ) ) ) continue;
			for( let dx of [ -1, 1 ] ) for( let dy of [ -1, 1 ] ) {
				if( !isWall( col.x+dx, col.y+dy, z ) ) continue;
				let ybit = 1 << ( dy < 0 ? 2 : 3 ), xbit = 1 << ( dx < 0 ? 0 : 1 );
				if( !( laid.get( g.index( col.x+dx, col.y, z ) ) & ybit ) || !( laid.get( g.index( col.x, col.y+dy, z ) ) & xbit ) ) continue;
				if( ok( col, z ) ) continue;
				set.push( [ col.x, col.y, z, bandBlock( band, 'nub', [ [ dx, dy ] ] ) ] );
				laid.set( g.index( col.x, col.y, z ), 0 );
			}
		}
		return set;
	};
	// The moulding's block's band form and walls, from its name (js/decor.js, MouldingMat, MouldingNubs).
	let mouldingForm = (name) => {
		let parts_ = name.replace( /^MOULDING_/, '' ).split( '_' );
		if( parts_[0] == 'NUB' ) return { form: 'nub', dirs: [ [ DirOf[parts_[1]][0], DirOf[parts_[2]][1] ] ] };
		return { form: parts_.length == 1 ? 'run' : 'in', dirs: parts_.map( n => DirOf[n] ) };
	};
	let doorwayDress = (c,d) => c.story.rng( 'classical doorway', d.hall, d.room ).chance100( 50 ) ? 'herms' : 'aedicula';

	let ClassicalKinds = {
		// c1, c9, c16: each dressed room's moulding (js/decor.js) becomes its order's cornice, block for
		// block, its imposts the stone's.
		cornice: {
			band: true,
			mats: bandMats( 'corniceDoric' ).concat( bandMats( 'corniceRoman' ), pieceMats( 'impost' ) ),
			sites(c,fit,ctx) {
				let { Mat, MatName } = parts(), g = c.grid, out = [];
				for( let room of dressedRooms( c, out, 'cornice' ) ) {
					let mould = ctx.before.find( p => p.kind == 'moulding' && p.room == room.id );
					if( !mould ) { out.push( { why: 'the cornice in '+room.id, skipped: 'cornice: no moulding (a room too low?)' } ); continue; }
					let band = orderOf( c, room ) == 'doric' ? 'corniceDoric' : 'corniceRoman', set = [];
					for( let [x,y,z] of mould.at ) {
						let name = MatName[ g.get(x,y,z) ];
						if( name == 'CAPITAL' ) { set.push( [ x, y, z, ClassicalPieces.impost.cells[0].blocks.FRONT ] ); continue; }
						if( !/^MOULDING_/.test( name ) ) throw new Error( 'Classical: the moulding in '+room.id+' at '+[x,y,z]+' is '+name+' now, not a moulding block' );
						let f = mouldingForm( name );
						set.push( [ x, y, z, bandBlock( band, f.form, f.dirs ) ] );
					}
					out.push( { why: 'the '+( band == 'corniceDoric' ? 'doric' : 'roman' )+' cornice round '+room.id, room: room.id, set: set } );
				}
				return out;
			},
		},
		// c2: the architrave under the cornice, block for block, where the wall it runs on goes down
		// past it and its block is open, over head height.
		architrave: {
			band: true,
			mats: bandMats( 'architrave' ),
			sites(c,fit,ctx) {
				let { Mat, MatName } = parts(), g = c.grid, out = [], isWall = walls( c );
				for( let p of ctx.placed ) {
					if( p.kind != 'cornice' ) continue;
					let room = c.layout.rooms[p.room], set = [], feet = c.roomFeet( room );
					for( let [x,y,z] of p.at ) {
						let name = MatName[ g.get(x,y,z) ];
						let m = /^PIECE_CORNICE_(DORIC|ROMAN)_(RUN|IN|NUB)/.exec( name );
						if( !m ) continue;	// an impost
						let a = z-1;
						if( a < feet+2 || g.get(x,y,a) != Mat.OPEN || c.frames[ g.index(x,y,a) ] ) continue;
						let form = m[2].toLowerCase(), dirs = Sides4.filter( s => isWall( x+s.x, y+s.y, a ) ).map( s => [ s.x, s.y ] );
						if( form == 'nub' ) {
							let diag = [ -1, 1 ].flatMap( dx => [ -1, 1 ].map( dy => [ dx, dy ] ) ).filter( ([dx,dy]) => isWall( x+dx, y+dy, a ) );
							if( dirs.length || diag.length != 1 ) continue;
							set.push( [ x, y, a, bandBlock( 'architrave', 'nub', diag ) ] );
							continue;
						}
						if( dirs.length != ( form == 'run' ? 1 : 2 ) ) continue;
						if( form == 'in' && dirs[0][0] == -dirs[1][0] && dirs[0][1] == -dirs[1][1] ) continue;
						set.push( [ x, y, a, bandBlock( 'architrave', form, dirs ) ] );
					}
					if( set.length ) out.push( { why: 'the architrave round '+p.room, room: p.room, set: set } );
				}
				return out;
			},
		},
		// c3, c4, c5, c18: each dressed room's free-standing columns (a room's columns feature): its order's
		// base, shaft and capital; or, in a quarter of the rooms whose columns are 4 high or more,
		// caryatids: a pedestal, her two blocks, the capital on her head at the cornice's height (its
		// impost's place), a square pier from there to the ceiling. A column a ladder climbs (to a ledge)
		// is a square pier all the way, flat for it, her capital at the same height.
		columns: {
			mats: pieceMats( 'columnBase', 'shaftPlain', 'shaftFluted', 'capitalDoric', 'capitalTuscan', 'caryatidPedestal', 'caryatidLower', 'caryatidUpper', 'caryatidCapital', 'pier' ),
			whole: true,
			sites(c) {
				let { Mat, MatName, ck } = parts(), g = c.grid, out = [];
				let impost = ClassicalPieces.impost.cells[0].blocks.FRONT;
				for( let room of dressedRooms( c, out, 'columns' ) ) {
					let cols = columnsOf( c, room ), stacks = [];
					for( let t of room.inside.taken ) {
						if( t.feature != 'columns' ) continue;
						for( let s of t.sites ) for( let [bx,by] of s.blocks ) {
							let col = cols[ ck( bx, by ) ];
							if( !col ) throw new Error( 'Classical: room '+room.id+'\'s column at local '+bx+','+by+' has no block column' );
							let x = col.x, y = col.y, foot = col.feet, top = foot;
							if( g.get( x, y, foot ) != Mat.CAPITAL ) { out.push( { why: 'a column in '+room.id, skipped: 'columns: not whole (the chasm took it?)' } ); continue; }
							while( g.has( x, y, top+1 ) && ( g.get( x, y, top+1 ) == Mat.COLUMN || MatName[ g.get( x, y, top+1 ) ] == impost ) ) ++top;
							if( g.get( x, y, top+1 ) != Mat.CAPITAL ) { out.push( { why: 'a column in '+room.id, skipped: 'columns: no capital on it' } ); continue; }
							stacks.push( { x, y, foot, top: top+1 } );
						}
					}
					if( !stacks.length ) continue;
					// No ladder climbs a classical theme's columns (js/decor.js, DecorKinds.ladder; Ken, 6 Dec 2026:
					// "we can un-ladder the columns, and make 50% of columns caryatid").
					for( let s of stacks ) if( Sides4.some( d => /^LADDER_/.test( MatName[ g.get( s.x+d.x, s.y+d.y, s.foot ) ] ) ) ) throw new Error( 'Classical: a ladder climbs '+room.id+'\'s column at ('+s.x+','+s.y+'), but a classical theme\'s have none (js/decor.js, DecorKinds.ladder)' );
					let caryatids = stacks.every( s => s.top - s.foot >= 3 ) && c.story.rng( 'classical caryatids', room.id ).chance100( CaryatidChance );
					let order = orderOf( c, room ), mx = 0, my = 0;
					for( let s of stacks ) { mx += s.x/stacks.length; my += s.y/stacks.length; }
					for( let s of stacks ) {
						let set = [];
						if( caryatids ) {
							// She faces the room's middle, across the longer way; one in the middle faces down the room.
							let dx = mx - s.x, dy = my - s.y, side = Math.abs( dx ) >= Math.abs( dy ) ? pieceSideFacing( dx >= 0 ? 1 : -1, 0 ) : pieceSideFacing( 0, dy >= 0 ? 1 : -1 );
							let cap = Math.min( s.top, s.foot+3 );
							for( let z=s.foot ; z<cap-2 ; ++z ) set.push( [ s.x, s.y, z, ClassicalPieces.caryatidPedestal.cells[0].blocks.FRONT ] );
							set.push( [ s.x, s.y, cap-2, ClassicalPieces.caryatidLower.cells[0].blocks[side] ] );
							set.push( [ s.x, s.y, cap-1, ClassicalPieces.caryatidUpper.cells[0].blocks[side] ] );
							set.push( [ s.x, s.y, cap, ClassicalPieces.caryatidCapital.cells[0].blocks.FRONT ] );
							for( let z=cap+1 ; z<=s.top ; ++z ) set.push( [ s.x, s.y, z, ClassicalPieces.pier.cells[0].blocks.FRONT ] );
							out.push( { why: 'a caryatid in '+room.id, room: room.id, set: set } );
							continue;
						}
						let shaft = order == 'doric' ? 'shaftFluted' : 'shaftPlain', capital = order == 'doric' ? 'capitalDoric' : 'capitalTuscan';
						set.push( [ s.x, s.y, s.foot, ClassicalPieces.columnBase.cells[0].blocks.FRONT ] );
						for( let z=s.foot+1 ; z<s.top ; ++z ) if( g.get( s.x, s.y, z ) == Mat.COLUMN ) set.push( [ s.x, s.y, z, ClassicalPieces[shaft].cells[0].blocks.FRONT ] );
						set.push( [ s.x, s.y, s.top, ClassicalPieces[capital].cells[0].blocks.FRONT ] );
						out.push( { why: 'a '+order+' column in '+room.id, room: room.id, set: set } );
					}
				}
				return out;
			},
		},
		// c6: each dressed room's pilasters (its pilasters feature): flat and fluted, or, in half the
		// rooms, engaged half-columns; each on its base, under its capital, against its wall.
		pilasters: {
			mats: pieceMats( 'pilasterBase', 'pilasterShaft', 'pilasterCapital', 'halfColumnBase', 'halfColumnShaft', 'halfColumnCapital' ),
			whole: true,
			sites(c) {
				let { Mat, MatName, ck } = parts(), g = c.grid, out = [], isWall = walls( c, true );
				let impost = ClassicalPieces.impost.cells[0].blocks.FRONT;
				for( let room of dressedRooms( c, out, 'pilasters' ) ) {
					let cols = columnsOf( c, room ), half = c.story.rng( 'classical pilasters', room.id ).chance100( 50 ), kind = half ? 'halfColumn' : 'pilaster';
					for( let t of room.inside.taken ) {
						if( t.feature != 'pilasters' ) continue;
						for( let s of t.sites ) for( let [bx,by] of s.blocks ) {
							let col = cols[ ck( bx, by ) ];
							if( !col ) throw new Error( 'Classical: room '+room.id+'\'s pilaster at local '+bx+','+by+' has no block column' );
							let x = col.x, y = col.y, foot = col.feet + s.z, top = foot;
							let why = 'a pilaster in '+room.id;
							if( g.get( x, y, foot ) != Mat.COLUMN ) { out.push( { why: why, skipped: 'pilasters: not whole' } ); continue; }
							while( g.has( x, y, top+1 ) && ( g.get( x, y, top+1 ) == Mat.COLUMN || MatName[ g.get( x, y, top+1 ) ] == impost ) ) ++top;
							if( g.get( x, y, top+1 ) != Mat.CAPITAL ) { out.push( { why: why, skipped: 'pilasters: no capital on it' } ); continue; }
							++top;
							let wall = Sides4.filter( d => { for( let z=foot ; z<=top ; ++z ) if( !isWall( x+d.x, y+d.y, z ) ) return false; return true; } );
							if( wall.length != 1 ) { out.push( { why: why, skipped: 'pilasters: not against one wall ('+wall.length+')' } ); continue; }
							let side = pieceSideFacing( -wall[0].x, -wall[0].y ), set = [ [ x, y, foot, ClassicalPieces[kind+'Base'].cells[0].blocks[side] ] ];
							for( let z=foot+1 ; z<top ; ++z ) if( g.get( x, y, z ) == Mat.COLUMN ) set.push( [ x, y, z, ClassicalPieces[kind+'Shaft'].cells[0].blocks[side] ] );
							set.push( [ x, y, top, ClassicalPieces[kind+'Capital'].cells[0].blocks[side] ] );
							out.push( { why: ( half ? 'an engaged half-column' : 'a pilaster' )+' in '+room.id, room: room.id, set: set } );
						}
					}
				}
				return out;
			},
		},
		// c15: herms either side of each doorway into a dressed room that took herms (half, by the seed;
		// the other half an aedicula), in front of its lips inside the room, where the obelisks would
		// stand, facing in; where both fit (Decor's fit: never cutting a way past).
		herms: {
			mats: pieceMats( 'herm' ),
			whole: true,
			sites(c,fit) {
				let out = [];
				for( let d of c.doorways ) {
					let room = c.layout.rooms[d.room];
					if( !room ) throw new Error( 'Classical: a doorway names room '+d.room+', which the layout hasn\'t' );
					if( notDressed( c, room ) || doorwayDress( c, d ) != 'herms' ) continue;
					if( c.story.main.some( h => h.id == d.hall ) && room.plan.program.worked ) continue;	// the obelisks' door (js/decor.js): theirs
					let why = 'herms at the door from '+d.hall+' into '+d.room;
					let [sx,sy] = d.into, [L,,R] = d.cols;
					let at = [ [ L[0]+sx, L[1]+sy, d.feet ], [ R[0]+sx, R[1]+sy, d.feet ] ];
					let no = fit( ...at[0], 2 ) || fit( ...at[1], 2 );
					if( no ) { out.push( { why: why, skipped: 'herms: '+no } ); continue; }
					let side = pieceSideFacing( sx, sy );
					out.push( { why: why, room: d.room, set: [].concat( ...at.map( a => pieceSet( 'herm', side, ...a ) ) ), fit: at.map( a => [ ...a, 2 ] ) } );	// both or neither
				}
				return out;
			},
		},
		// c10: a pediment over each doorway into a dressed room, inside it, over the lintel, where its
		// three blocks are open (not where obelisks stand, whose tops are there); and, at the doorways
		// that took an aedicula, a fluted strip up each side, in front of the lips, where it's open. The
		// same on the hall's side of the doorway where the hall is worked.
		pediment: {
			mats: pieceMats( 'pediment', 'aediculaStrip' ),
			whole: true,
			sites(c) {
				let { Mat } = parts(), g = c.grid, out = [];
				let air = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == Mat.OPEN && !c.frames[ g.index(x,y,z) ];
				for( let d of c.doorways ) {
					let room = c.layout.rooms[d.room];
					if( !room ) throw new Error( 'Classical: a doorway names room '+d.room+', which the layout hasn\'t' );
					if( notDressed( c, room ) ) continue;
					let why = 'a pediment over the door from '+d.hall+' into '+d.room;
					let [sx,sy] = d.into, [L,M,R] = d.cols, z = d.feet+2;
					let rx = Math.abs(sy), ry = Math.abs(sx);
					if( L[0]+rx != M[0] || L[1]+ry != M[1] || M[0]+rx != R[0] || M[1]+ry != R[1] ) { out.push( { why: why, skipped: 'pediment: the chasm parted its doorway' } ); continue; }
					if( ![ L, M, R ].every( q => air( q[0]+sx, q[1]+sy, z ) ) ) { out.push( { why: why, skipped: 'pediment: something over the door (obelisks?)' } ); continue; }
					// The room's face, and the hall's where the hall is worked (its first block, a row as
					// wide as the doorway's): a pediment over the door, and for an aedicula its strips.
					let hall = c.layout.halls[d.hall];
					if( !hall || typeof hall.worked != 'boolean' ) throw new Error( 'Classical: doorway into '+d.room+' names hall '+d.hall+', which has no worked (js/dress.js)' );
					let aedicula = doorwayDress( c, d ) == 'aedicula';
					for( let [fx,fy,face] of hall.worked ? [ [ sx, sy, 'room' ], [ -sx, -sy, 'hall' ] ] : [ [ sx, sy, 'room' ] ] ) {
						let whyF = why+( face == 'hall' ? ', the hall\'s side' : '' );
						if( face == 'hall' && ![ L, M, R ].every( q => air( q[0]+fx, q[1]+fy, z ) ) ) { out.push( { why: whyF, skipped: 'pediment: the hall\'s side not open over the door' } ); continue; }
						let side = pieceSideFacing( fx, fy );
						out.push( { why: whyF, room: d.room, set: pieceSet( 'pediment', side, M[0]+fx, M[1]+fy, z ) } );
						if( !aedicula ) continue;
						for( let q of [ L, R ] ) {
							if( !air( q[0]+fx, q[1]+fy, d.feet ) || !air( q[0]+fx, q[1]+fy, d.feet+1 ) ) { out.push( { why: 'an aedicula at the door from '+d.hall+' into '+d.room, skipped: 'aedicula: something before its lip' } ); continue; }
							out.push( { why: 'an aedicula at the door from '+d.hall+' into '+d.room+( face == 'hall' ? ', the hall\'s side' : '' ), room: d.room, set: pieceSet( 'aediculaStrip', side, q[0]+fx, q[1]+fy, d.feet ) } );
						}
					}
				}
				return out;
			},
		},
		// c11: arch dress in a classical theme's halls (the arches of its hall pieces, js/hall.js; before
		// the hall's cornice, which runs beside an arch's springing and would take its corbel's air): a
		// keystone under each tall arch's crown (the middle of its top row, three or more open under it),
		// and a corbel under each arch's springing (its lowest block, two open under it, against the wall
		// beyond along the arch).
		archDress: {
			mats: pieceMats( 'keystone', 'corbel' ),
			whole: true,
			sites(c) {
				let { Mat } = parts(), g = c.grid, out = [];
				if( !classicalTheme( c ) ) return out;
				let A = Mat.ARCH, air = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == Mat.OPEN && !c.frames[ g.index(x,y,z) ];
				let arch = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == A;
				g.forEach( (x,y,z,m) => {
					if( m != A ) return;
					// Its crown: the middle of a row of three or more along x or y, open under it.
					for( let [ax,ay] of [ [1,0], [0,1] ] ) {
						if( !arch( x-ax, y-ay, z ) || !arch( x+ax, y+ay, z ) ) continue;
						let lo = 0, hi = 0;
						while( arch( x-(lo+1)*ax, y-(lo+1)*ay, z ) ) ++lo;
						while( arch( x+(hi+1)*ax, y+(hi+1)*ay, z ) ) ++hi;
						if( lo != hi || !air( x, y, z-1 ) || !air( x, y, z-2 ) || !air( x, y, z-3 ) ) continue;
						if( !air( x+ay, y+ax, z ) || !air( x-ay, y-ax, z ) ) continue;	// one block thick, open before and behind
						out.push( { why: 'a keystone in an arch', set: [ [ x, y, z-1, ClassicalPieces.keystone.cells[0].blocks[ ax ? 'FRONT' : 'RIGHT' ] ] ] } );
					}
					// Its springing: open two under it, the floor under those; the wall beyond it along the
					// arch at the corbel's height, the hall's open space the other way.
					if( air( x, y, z-1 ) && air( x, y, z-2 ) && c.solid( x, y, z-3 ) ) {
						for( let s of Sides4 ) {
							if( !c.solid( x+s.x, y+s.y, z-1 ) || !air( x-s.x, y-s.y, z-1 ) ) continue;
							if( !air( x+s.y, y+s.x, z ) || !air( x-s.y, y-s.x, z ) ) continue;	// the arch one block thick across the hall
							out.push( { why: 'a corbel under an arch', set: [ [ x, y, z-1, ClassicalPieces.corbel.cells[0].blocks[ pieceSideFacing( -s.x, -s.y ) ] ] ] } );
						}
					}
				} );
				return out;
			},
		},
		// c1, c9, c16 in halls: a cornice along each worked hall's walls in its top block over the floor
		// (feet+2, under a plain hall's ceiling), its order the hall's by the seed, wrapping the arches'
		// springers (ARCH, wall to it), but where it's lower than three; down a stair it steps down with
		// the steps, a block at each (Ken, 6 Dec 2026, d1).
		hallCornice: {
			band: true,
			mats: bandMats( 'corniceDoric' ).concat( bandMats( 'corniceRoman' ) ),
			sites(c) {
				let { Mat } = parts(), g = c.grid, out = [], isWall = walls( c );
				let wall = (x,y,z) => isWall(x,y,z) || ( g.has(x,y,z) && g.get(x,y,z) == Mat.ARCH );
				for( let hl of dressedHalls( c ) ) {
					let band = orderOf( c, hl ) == 'doric' ? 'corniceDoric' : 'corniceRoman';
					let set = layBand( c, hl.cols, col => col.top < col.feet+2 ? null : col.feet+2, wall, band, () => null, () => {} );
					if( set.length ) out.push( { why: 'the '+( band == 'corniceDoric' ? 'doric' : 'roman' )+' cornice along '+hl.id, room: hl.id, set: set } );
				}
				return out;
			},
		},
		// c3, c4, c5 in halls: a worked hall's colonnades (js/hall.js, a widened bay's column each side)
		// in the hall's order, base, shaft and capital.
		hallColumns: {
			mats: pieceMats( 'columnBase', 'shaftPlain', 'shaftFluted', 'capitalDoric', 'capitalTuscan' ),
			whole: true,
			sites(c) {
				let { Mat } = parts(), g = c.grid, out = [];
				for( let hl of dressedHalls( c ) ) {
					let order = orderOf( c, hl ), shaft = order == 'doric' ? 'shaftFluted' : 'shaftPlain', capital = order == 'doric' ? 'capitalDoric' : 'capitalTuscan';
					for( let b of hl.h.bays ) {
						if( !b.form.colonnade ) continue;
						for( let sd of b.form.wide ) {
							let [x,y] = hl.h.at( b.mid, 0, 2, sd ), foot = hl.h.line[b.mid].feet, top = foot;
							if( g.get( x, y, foot ) != Mat.CAPITAL ) { out.push( { why: 'a column in '+hl.id, skipped: 'hall columns: not whole (the chasm took it?)' } ); continue; }
							while( g.has( x, y, top+1 ) && g.get( x, y, top+1 ) == Mat.COLUMN ) ++top;
							if( g.get( x, y, top+1 ) != Mat.CAPITAL ) { out.push( { why: 'a column in '+hl.id, skipped: 'hall columns: no capital on it' } ); continue; }
							let set = [ [ x, y, foot, ClassicalPieces.columnBase.cells[0].blocks.FRONT ] ];
							for( let z=foot+1 ; z<=top ; ++z ) set.push( [ x, y, z, ClassicalPieces[shaft].cells[0].blocks.FRONT ] );
							set.push( [ x, y, top+1, ClassicalPieces[capital].cells[0].blocks.FRONT ] );
							out.push( { why: 'a '+order+' column in '+hl.id, room: hl.id, set: set } );
						}
					}
				}
				return out;
			},
		},
		// c12: niches set into each dressed room's walls (but an ossuary's, whose bones are there): along
		// each straight stretch of plain wall five or more long at the floor, one in its middle, or several
		// evenly where it's long (one each six blocks), each a block off the stretch's ends; where the wall
		// is three high and two thick there and the room open in front of its two. A room's are all one: a
		// statue, an urn or a candle, by the seed. A worked hall's the same, sparer (one each nine blocks
		// of a stretch seven or more long), off its stairs.
		statueNiche: {
			mats: pieceMats( 'nicheStatue', 'nicheUrn', 'nicheCandle' ),
			whole: true,
			sites(c) {
				let { Mat } = parts(), g = c.grid, out = [];
				let air = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == Mat.OPEN && !c.frames[ g.index(x,y,z) ];
				let plain = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == Mat.WALL && !c.frames[ g.index(x,y,z) ];
				// Along cols' walls: a stretch least long or more, one each every blocks.
				let niches = (id,cols,least,every) => {
					let r = c.story.rng( 'classical niches', id ), roll = r.intRange( 0, 100 );
					let key = roll < 50 ? 'nicheStatue' : roll < 80 ? 'nicheUrn' : 'nicheCandle';
					let fits = new Map();	// side → line key → [{ at, x, y, z }]
					for( let col of cols ) {
						if( col.stair || col.stub ) continue;
						let z = col.feet;
						for( let s of Sides4 ) {
							let wx = col.x+s.x, wy = col.y+s.y;
							if( !air( col.x, col.y, z ) || !air( col.x, col.y, z+1 ) ) continue;	// over them the architrave may run
							if( !plain( wx, wy, z ) || !plain( wx, wy, z+1 ) || !plain( wx, wy, z+2 ) ) continue;
							if( !c.solid( wx+s.x, wy+s.y, z ) || !c.solid( wx+s.x, wy+s.y, z+1 ) ) continue;	// two thick: the niche never opens into the far side
							let line = s.name+'|'+( s.x ? wx : wy )+'|'+z;
							if( !fits.has( line ) ) fits.set( line, [] );
							fits.get( line ).push( { s, x: wx, y: wy, z, a: s.x ? wy : wx } );
						}
					}
					let set = [];
					for( let list of fits.values() ) {
						list.sort( (p,q) => p.a - q.a );
						for( let i=0 ; i<list.length ; ) {
							let j = i;
							while( j+1 < list.length && list[j+1].a == list[j].a+1 ) ++j;
							let run = list.slice( i, j+1 ), len = run.length;
							i = j+1;
							if( len < least ) continue;
							let inner = len-2, n = Math.max( 1, Math.floor( len/every ) );
							for( let k=0 ; k<n ; ++k ) {
								let p = run[ 1 + Math.floor( (k+0.5)*inner/n ) ];
								set.push( ...pieceSet( key, pieceSideFacing( -p.s.x, -p.s.y ), p.x, p.y, p.z ) );
							}
						}
					}
					if( set.length ) out.push( { why: 'niches ('+key.replace( 'niche', '' ).toLowerCase()+') in '+id, room: id, set: set } );
				};
				for( let room of dressedRooms( c, out, 'niche' ) ) {
					if( room.plan.program.purpose == 'ossuary' ) continue;
					niches( room.id, Object.values( columnsOf( c, room ) ), 5, 6 );
				}
				// A hall's, sparer: its straight level stretches 7 long or more, one each 9 blocks.
				for( let hl of dressedHalls( c ) ) niches( hl.id, hl.cols.filter( q => !q.stair ), 7, 9 );
				return out;
			},
		},
		// c15: steles along a dressed tomb's or shrine's walls (a crypt's dead), against the wall, facing
		// out: every third block of each stretch of plain wall, a block off its ends, up to six a room,
		// each where Decor's fit says it cuts no way past.
		steles: {
			mats: pieceMats( 'stele' ),
			whole: true,
			sites(c,fit) {
				let { Mat } = parts(), g = c.grid, out = [];
				let plain = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == Mat.WALL && !c.frames[ g.index(x,y,z) ];
				for( let room of dressedRooms( c, out, 'stele' ) ) {
					if( ![ 'tomb', 'shrine' ].includes( room.plan.program.purpose ) ) continue;
					let n = 0, taken = new Set();
					let cols = Object.values( columnsOf( c, room ) ).sort( (p,q) => p.x - q.x || p.y - q.y );
					for( let col of cols ) {
						if( n >= 6 || col.stair || col.stub ) continue;
						let z = col.feet, wall = Sides4.filter( s => plain( col.x+s.x, col.y+s.y, z ) && plain( col.x+s.x, col.y+s.y, z+1 ) );
						if( wall.length != 1 ) continue;
						let s = wall[0], a = s.x ? col.y : col.x;
						if( a % 3 ) continue;
						// Its stretch goes on a block either side of it.
						let ax = Math.abs( s.y ), ay = Math.abs( s.x );
						if( !plain( col.x+s.x+ax, col.y+s.y+ay, z ) || !plain( col.x+s.x-ax, col.y+s.y-ay, z ) ) continue;
						if( taken.has( g.index( col.x+ax, col.y+ay, z ) ) || taken.has( g.index( col.x-ax, col.y-ay, z ) ) ) continue;
						let no = fit( col.x, col.y, z, 2 );
						if( no ) { out.push( { why: 'a stele in '+room.id, skipped: 'stele: '+no } ); continue; }
						taken.add( g.index( col.x, col.y, z ) );
						out.push( { why: 'a stele in '+room.id, room: room.id, set: pieceSet( 'stele', pieceSideFacing( -s.x, -s.y ), col.x, col.y, z ), fit: [ [ col.x, col.y, z, 2 ] ] } );
						++n;
					}
				}
				return out;
			},
		},
		// c13: a vase on its pedestal in each free inside corner of a dressed room's floor (walls on two
		// sides, one x one y), where Decor's fit says it cuts no way past; a room's all one kind, by the seed.
		vases: {
			mats: pieceMats( 'vaseUrn', 'vaseAmphora', 'vaseKrater' ),
			whole: true,
			sites(c,fit) {
				let out = [], isWall = walls( c );
				for( let room of dressedRooms( c, out, 'vase' ) ) {
					let key = [ 'vaseUrn', 'vaseAmphora', 'vaseKrater' ][ c.story.rng( 'classical vases', room.id ).intRange( 0, 3 ) ];
					for( let col of Object.values( columnsOf( c, room ) ) ) {
						if( col.stair || col.stub ) continue;
						let z = col.feet;
						let wx = Sides4.filter( s => s.x && isWall( col.x+s.x, col.y, z ) && isWall( col.x+s.x, col.y, z+1 ) );
						let wy = Sides4.filter( s => s.y && isWall( col.x, col.y+s.y, z ) && isWall( col.x, col.y+s.y, z+1 ) );
						if( wx.length != 1 || wy.length != 1 ) continue;
						let no = fit( col.x, col.y, z, 1 );
						if( no ) { out.push( { why: 'a vase in '+room.id, skipped: 'vase: '+no } ); continue; }
						out.push( { why: 'a vase in '+room.id, room: room.id, set: pieceSet( key, 'FRONT', col.x, col.y, z ), fit: [ [ col.x, col.y, z, 1 ] ] } );
					}
				}
				return out;
			},
		},
		// c2: the base course round each dressed room's walls at its floor, but by a stair, in water;
		// and along each worked hall's.
		baseCourse: {
			band: true,
			mats: bandMats( 'baseCourse' ),
			sites(c) {
				let { Mat } = parts(), g = c.grid, out = [], isWall = walls( c );
				for( let room of dressedRooms( c, out, 'base course' ) ) {
					let cols = Object.values( columnsOf( c, room ) ), skipped = {};
					let set = layBand( c, cols, col => col.stair ? null : col.feet, (x,y,z) => isWall(x,y,z) && isWall(x,y,z+1), 'baseCourse',
						(col,z) => g.get( col.x, col.y, z-1 ) == Mat.WATER || !c.solid( col.x, col.y, z-1 ) ? 'base course: no floor under it' : null,
						why => { skipped[why] = 1; } );
					out.push( set.length ? { why: 'the base course round '+room.id, room: room.id, set: set } : { why: 'the base course round '+room.id, skipped: 'base course: no wall to run along' } );
				}
				// A worked hall's walls too, down its stairs a block at each step (Ken, 6 Dec 2026, d1).
				for( let hl of dressedHalls( c ) ) {
					let set = layBand( c, hl.cols, col => col.feet, (x,y,z) => isWall(x,y,z) && isWall(x,y,z+1), 'baseCourse',
						(col,z) => g.get( col.x, col.y, z-1 ) == Mat.WATER || !c.solid( col.x, col.y, z-1 ) ? 'base course: no floor under it' : null,
						() => {} );
					if( set.length ) out.push( { why: 'the base course along '+hl.id, room: hl.id, set: set } );
				}
				return out;
			},
		},
		// c8: the crepidoma round each dressed room's dais, at the floor round it: its two steps.
		crepidoma: {
			band: true,
			mats: bandMats( 'crepidoma' ),
			sites(c) {
				let { Mat } = parts(), g = c.grid, out = [];
				let isDais = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == Mat.DAIS;
				for( let room of dressedRooms( c, out, 'crepidoma' ) ) {
					if( !room.inside.taken.some( t => t.feature == 'dais' ) ) continue;
					let set = layBand( c, Object.values( columnsOf( c, room ) ), col => col.stair ? null : col.feet, isDais, 'crepidoma',
						(col,z) => c.solid( col.x, col.y, z-1 ) && g.get( col.x, col.y, z-1 ) != Mat.WATER ? null : 'crepidoma: no floor under it', () => {} );
					out.push( set.length ? { why: 'the crepidoma round '+room.id+'\'s dais', room: room.id, set: set } : { why: 'the crepidoma in '+room.id, skipped: 'crepidoma: no floor beside the dais' } );
				}
				return out;
			},
		},
		// c7: a balustrade on each dressed room's ledges (a balcony's or a loggia's floor, and a balcony's
		// edge), along every side that drops two or more blocks; and along a chasm's rim, where the room's
		// floor drops into it (its causeway railed both sides). Low enough to step over, so never a wall.
		balustrade: {
			band: true,
			mats: pieceMats( 'balustradeRun', 'balustradeCorner', 'balustradePair' ),
			sites(c) {
				let { Mat } = parts(), g = c.grid, out = [];
				let air = (x,y,z) => g.has(x,y,z) && g.get(x,y,z) == Mat.OPEN && !c.frames[ g.index(x,y,z) ];
				let drop = (x,y,z) => air(x,y,z) && air(x,y,z-1) && air(x,y,z-2);
				for( let room of dressedRooms( c, out, 'balustrade' ) ) {
					let cols = Object.values( columnsOf( c, room ) ), spots = new Map();
					let chasm = room.inside.taken.some( t => t.feature == 'chasm' );
					for( let col of cols ) {
						// A ledge's floor; a balcony's edge (its BALCONY block over the room's floor); a chasm's rim.
						if( col.stub && air( col.x, col.y, col.feet ) ) spots.set( g.index( col.x, col.y, col.feet ), [ col.x, col.y, col.feet ] );
						for( let z=col.feet+3 ; z<=col.top ; ++z ) if( g.get( col.x, col.y, z-1 ) == Mat.BALCONY && air( col.x, col.y, z ) ) spots.set( g.index( col.x, col.y, z ), [ col.x, col.y, z ] );
						if( chasm && !col.stub && !col.stair && air( col.x, col.y, col.feet ) && c.solid( col.x, col.y, col.feet-1 ) ) spots.set( g.index( col.x, col.y, col.feet ), [ col.x, col.y, col.feet ] );
					}
					let set = [];
					for( let [x,y,z] of spots.values() ) {
						let dirs = Sides4.filter( s => drop( x+s.x, y+s.y, z ) ).map( s => [ s.x, s.y ] );
						if( !dirs.length ) continue;
						if( dirs.length == 1 ) set.push( [ x, y, z, blockFacing( 'balustradeRun', 0, [[0,-1]], dirs ) ] );
						else if( dirs.length == 2 && same( dirs[0], [ -dirs[1][0], -dirs[1][1] ] ) ) set.push( [ x, y, z, blockFacing( 'balustradePair', 0, [[0,-1],[0,1]], dirs ) ] );
						else if( dirs.length == 2 ) set.push( [ x, y, z, blockFacing( 'balustradeCorner', 0, [[0,-1],[-1,0]], dirs ) ] );
						else out.push( { why: 'a balustrade in '+room.id, skipped: 'balustrade: a drop on three sides' } );
					}
					if( set.length ) out.push( { why: 'balustrades in '+room.id, room: room.id, set: set } );
				}
				return out;
			},
		},
		// c14: coffers in place of a dressed room's ceiling, every block of it over the room's air: flat,
		// or a barrel vault's or a dome's steps, each step's underside coffered (as Rome's vaults and the
		// Pantheon's dome are); a flat ceiling in half the rooms, by the seed; and a worked hall's ceiling,
		// in half the halls, but over its arches (Ken, 6 Dec 2026: "and ceilings where sensible"). A
		// vault is always coffered; a flat ceiling and a low hall's would all be coffers if all were.
		coffers: {
			band: true,
			mats: pieceMats( 'coffer' ),
			sites(c) {
				let { Mat } = parts(), g = c.grid, out = [], coffer = ClassicalPieces.coffer.cells[0].blocks.FRONT;
				let ceiling = (cols) => {
					let set = [];
					for( let col of cols ) {
						let z = col.top+1;
						if( g.has( col.x, col.y, z ) && g.get( col.x, col.y, z ) == Mat.CEILING && g.get( col.x, col.y, col.top ) == Mat.OPEN ) set.push( [ col.x, col.y, z, coffer ] );
					}
					return set;
				};
				for( let room of dressedRooms( c, out, 'coffers' ) ) {
					let kind = room.plan.program.ceiling;
					if( kind != 'flat' && kind != 'barrel' && kind != 'dome' ) throw new Error( 'Classical: room '+room.id+'\'s ceiling is '+kind+', not flat, barrel or dome (js/room.js)' );
					if( kind == 'flat' && !c.story.rng( 'classical coffers', room.id ).chance100( 50 ) ) continue;
					let set = ceiling( Object.values( columnsOf( c, room ) ) );
					if( set.length ) out.push( { why: 'a coffered '+( kind == 'flat' ? 'ceiling' : kind == 'barrel' ? 'barrel vault' : 'dome' )+' over '+room.id, room: room.id, set: set } );
				}
				for( let hl of dressedHalls( c ) ) {
					if( !c.story.rng( 'classical coffers', hl.id ).chance100( 50 ) ) continue;
					let set = ceiling( hl.cols );
					if( set.length ) out.push( { why: 'a coffered ceiling over '+hl.id, room: hl.id, set: set } );
				}
				return out;
			},
		},
	};

	return {
		ClassicalPieces: ClassicalPieces,
		ClassicalKinds: ClassicalKinds,
	};
});
