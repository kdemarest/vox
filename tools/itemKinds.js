// Prints vox's item kinds as JSON, for community to read (Ken, 18 Dec 2026, x4: as tools/natures.js): vox holds the
// master table (js/itemKinds.js), and community's judge (community/tools/things.js) lists them as the kinds there are.
//
//   node tools/itemKinds.js     [ { id, name, brief, carried, stands, use, placeholder?, by?, said? } ], every kind, on one line
//
// A list, as community's itemKinds.json is. js/itemKinds.js is data alone: it loads with nothing before it but
// utilities.js (Module).
const voxload = require('./voxload.js');

const { ItemKinds } = voxload( [ 'utilities.js', 'itemKinds.js' ] );
if( !ItemKinds ) throw new Error( 'itemKinds: js/itemKinds.js exports no ItemKinds' );
process.stdout.write( JSON.stringify( Object.values( ItemKinds ) )+'\n' );
