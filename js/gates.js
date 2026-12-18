Module.add('gates',function() {

	// Gates (design.md, "The region"): a blue teleporter from one area into another, the kit every
	// organizer leads out of its area by. A town stands six on its main plaza (js/town.js, gatesPlace);
	// a region cuts its into its wall, each a mouth (Ken, 12 Dec 2026, by Community: "all kinds of
	// entrances are placed off of it leading to adventure areas and towns"; js/organizeRegion.js); a town
	// that opens off a region cuts one back to it beside its arrival (js/organizeTown.js, regionGate).
	//
	// A gate: {
	//   id     unique in its area; with its area's seed it fixes the seed of the area it leads to
	//          (js/areas.js, gateSeed): a town's gates are named by their themes, so they lead where they did
	//   plan   the theme the area it leads to is made in (CarvePalettes): a Test Box finds a gate by it
	//   what   what the notice names where it leads: 'the crypt', 'the town'
	//   to     the area it leads to, as Areas' spec less its seed: { kind, plan, and the kind's own (a town's
	//          region) }, its seed then fixed by gateSeed; or whole, seed and all, where the area is fixed (a
	//          town's gate back to its region); made the first time one goes through it (Areas.throughGate)
	//   at     its teleporter's foot, [x,y,z] in the carving's blocks (the teleporter is 2 high)
	//   front  the block one stands in before it; face, [fx,fy], the way out of it (front = at + face)
	//   back   genuinely optional: the id of the gate in its area one arrives before (a pair: a region's gate
	//          to a town, and the town's gate back); else one arrives at that area's spawn
	// }
	// carving.gates holds an area's gates, set by the organizers that make them; an area with none has no
	// carving.gates, and a blue teleporter in it is its way back (js/play.js, frame; Areas.toTown).

	let { Mat, bk } = CarveParts;
	let Frame = 'STONE_BRICKS';	// a gate's stone: a town's frame, a mouth's lining
	let MouthDepth = 2;	// blocks into the rock: the mouth's open block, then the teleporter
	let MouthHigh = 3;	// the mouth's open height over its floor

	let Gates = {
		Frame: Frame,
		MouthDepth: MouthDepth,
		MouthHigh: MouthHigh,
		// A mouth's look over base (a look: Palettes.resolve): lined in the gate's stone, the teleporter blue.
		mouthLook(base) { return Object.assign( {}, base, { WALL: Frame, FLOOR: Frame, CEILING: Frame, TELEPORT: 'TELEPORTER_BLUE' } ); },
		// The gate of gates whose teleporter holds world block x,y,z (its foot or the one over it), or null.
		at(gates,carving,x,y,z) {
			for( let gate of gates ) {
				let [gx,gy,gz] = carving.worldPos( gate.at );
				if( x == gx && y == gy && ( z == gz || z == gz+1 ) ) return gate;
			}
			return null;
		},
		// Whether a mouth fits from the open column (x,y) into the rock the way (dx,dy), a Compass step: rock(u,v)
		// says whether column u,v is rock it may cut. The mouth's own columns and one more round them, its walls.
		fits(x,y,dx,dy,rock) {
			let px = -dy, py = dx;
			for( let k=1 ; k<=MouthDepth+1 ; ++k ) for( let s=-2 ; s<=2 ; ++s ) if( !rock( x+dx*k+px*s, y+dy*k+py*s ) ) return false;
			return true;
		},
		// A mouth cut into grid g (a BlockGrid of the carving's blocks) from the open column (x,y), its floor's
		// feet at feet, into the rock the way (dx,dy): a block deep, 3 wide and MouthHigh high, open, then the
		// teleporter, 2 high, in the middle of its back; all of look (mouthLook), so the seal lines it in the
		// gate's stone. Every block it takes must be the rock's (void), or it throws. The gate's place:
		// { at, front, face }.
		mouth(g,x,y,feet,dx,dy,look) {
			let px = -dy, py = dx;
			let set = (u,v,z,mat) => {
				if( !g.has(u,v,z) || g.get(u,v,z) != Mat.VOID ) throw new Error( 'Gates.mouth: its block at ('+bk(u,v,z)+') is '+( g.has(u,v,z) ? CarveParts.MatName[ g.get(u,v,z) ] : 'off the grid' )+', not rock to cut' );
				let j = g.index(u,v,z); g.mat[j] = mat; g.look[j] = look;
			};
			for( let s=-1 ; s<=1 ; ++s ) for( let z=feet ; z<feet+MouthHigh ; ++z ) set( x+dx+px*s, y+dy+py*s, z, Mat.OPEN );
			set( x+2*dx, y+2*dy, feet, Mat.TELEPORT );
			set( x+2*dx, y+2*dy, feet+1, Mat.TELEPORT );
			return { at: [ x+2*dx, y+2*dy, feet ], front: [ x+dx, y+dy, feet ], face: [ -dx, -dy ] };
		},
	};

	return {
		Gates: Gates,
	};
});
