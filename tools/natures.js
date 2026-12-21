// Prints vox's entity kinds as JSON, for community to read (community/tools/natures.js; HANDOFF-entity-natures.md,
// Wanted 1, 18 Dec 2026): vox keeps the master table (js/entities.js, Natures and Senses) and the list of what loads
// it, so community never keeps vox's file list.
//
//   node tools/natures.js     { kind: { is, diet, people (or null), sleeps } }, every kind vox has, on one line
//
// sleeps: whether the kind sleeps at all (Senses[kind].sleep not null). Fails, naming the module, if vox's
// entities.js needs one this list lacks: add it here, in the page's order (index.html).
const voxload = require('./voxload.js');

const FILES = [ 'utilities.js', 'madeLooks.js', 'dataPieces.js', 'classical.js', 'formations.js', 'oilLights.js', 'story.js', 'depths.js', 'updates.js', 'purposes.js', 'tables.js', 'room.js',
	'dress.js', 'carve.js', 'gates.js', 'atlas.js', 'rift.js', 'river.js', 'planner.js', 'roomDistricts.js', 'bluLayout.js', 'hall.js', 'decor.js', 'itemKinds.js', 'traps.js', 'pit.js',
	'community.js', 'compose.js', 'spaceKinds.js', 'frost.js', 'cast.js', 'finish.js', 'organizers.js', 'organizeMine.js', 'cavern.js', 'organizeRegion.js',
	'organizePlaceholder.js', 'townVenues.js', 'happenings.js', 'dataBlocks.js', 'perf.js', 'tactics.js', 'entities.js' ];

const vox = voxload( FILES );
const { Natures, Senses } = vox;
if( !Natures || !Senses ) throw new Error( 'natures: js/entities.js exports no Natures or Senses' );
const out = {};
for( const k in Natures ) {
	if( k === 'default' ) continue;	// the row every kind starts from, no kind of its own
	const r = Natures[k], s = Senses[k];
	if( !s ) throw new Error( 'natures: '+k+' has a Natures row and no Senses row (js/entities.js)' );
	out[k] = { is: r.is, diet: r.diet, people: r.people === undefined ? null : r.people, sleeps: s.sleep !== null };	// people undefined: no people, so no mind yet (a3)
}
process.stdout.write( JSON.stringify( out )+'\n' );
