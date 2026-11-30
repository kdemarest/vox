// Loads vox's own modules (js/*.js, each a Module.add) into Node, without a browser, so the layers
// that make a dungeon before any 3D (the story, the layout) run and print in milliseconds
// (design.md, Rules: each layer can be seen on its own).
//
//   const vox = require('./voxload.js')(['utilities.js', 'story.js']);
//   new vox.Story(7, vox.StoryPlans.crypt).build();
//
// utilModule.js comes first by itself. A module that needs the page (document, WebGL) can't load
// here; it throws, naming itself.

const vm = require('vm');
const fs = require('fs');
const path = require('path');

module.exports = function voxload(files) {
	const ctx = { console, performance, setTimeout, clearTimeout };
	ctx.window = ctx;
	vm.createContext(ctx);
	for (const file of ['utilModule.js', ...files]) {
		const full = path.join(__dirname, '..', 'js', file);
		vm.runInContext(fs.readFileSync(full, 'utf8'), ctx, { filename: full });
	}
	ctx.Module.realize();
	return ctx;
};
