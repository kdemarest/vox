// Loads vox's own modules (js/*.js, each a Module.add) into Node, without a browser, so the layers
// that make a dungeon before any 3D (the story, the layout) run and print in milliseconds
// (design.md, Rules: each layer can be seen on its own).
//
//   const vox = require('./voxload.js')(['utilities.js', 'story.js']);
//   new vox.Story(7, vox.StoryPlans.crypt).build();
//
// utilModule.js comes first by itself. A module that needs the page (document, WebGL) can't load
// here; it throws, naming itself.
//
// The modules run in Node's own global, as a page's scripts share the page's window: window is
// globalThis, and what a module exports is a global. They ran in a vm context of their own till 3 Dec
// 2026, where every global lookup (Math, Array, another module's class) went through the context's
// interceptor at about 2 µs, 30 to 60 times the work of a tight loop: a town took 1 to 2 s. So vox
// loads once a process (a second load throws: Module.add refuses a module it has), and globals
// (box.js: linkedom's document, a quiet console) are set over Node's own, replacing any of the same
// name for the rest of the process.

const vm = require('vm');
const fs = require('fs');
const path = require('path');

module.exports = function voxload(files, globals = {}) {
	if (globalThis.Module && globalThis.Module.realize) throw new Error('voxload: vox is loaded already in this process; its modules are globals, so it loads once (tools/voxload.js)');
	const set = (name, value) => Object.defineProperty(globalThis, name, { value, writable: true, configurable: true, enumerable: true });
	set('window', globalThis);
	for (const name in globals) set(name, globals[name]);
	for (const file of ['utilModule.js', ...files]) {
		const full = path.join(__dirname, '..', 'js', file);
		vm.runInThisContext(fs.readFileSync(full, 'utf8'), { filename: full });
	}
	globalThis.Module.realize();
	return globalThis;
};
