// JavaScript's own Map, under a second name: Flogue's map class took the name Map in the page until
// it became TileMap (js/map.js, Ken, 2 Dec 2026), and then went with Flogue's files (3 Dec 2026,
// design.md). js/floorPaint.js uses this name (js/layout.js did, till u2, 3 Dec 2026).
window.NativeMap = Map;

window.Module = new class {
	constructor() {
		this.list = {};
		this.count = 10;
	}
	add(id,fn) {
		if( typeof id === 'function' ) {
			fn = id;
			id = this.count++;
		}
		// A second module with the same id used to replace the first quietly, dropping it.
		if( this.list[id] ) throw new Error( 'Module.add: a module named '+id+' is already added; two files claim that id, or one file is loaded twice (index.html, tools/voxload.js)' );
		this.list[id] = {
			moduleId: id,
			hasRun: false,
			initFn: fn,
			globals: {}
		}
	}
	realize() {
		for( let moduleId in this.list ) {
			let mod = this.list[moduleId];
			if( mod.hasRun ) {
				continue;
			}

			let windowVars = {};
			for( let key in window ) {
				windowVars[key] = true;
			}

			//console.log('Initializing '+id);
			let globals = this.list[mod.moduleId].initFn(window,mod.moduleId);
			mod.hasRun = true;
			for( let varId in globals ) {
				// console.log('Importing '+varId);
				window[varId] = globals[varId];
			}
			mod.globals = globals;
			for( let i in this ) {
				if( i!=='list' && i!=='count' ) {
					alert('Rogue declaration in module '+moduleId+' is '+i);
					console.log("Rogue declaration "+i);
					delete this[i]
				}
			}
			for( let key in window ) {
				if( !windowVars[key] && !globals[key] ) {
					throw 'Error: rogue declaration in scope window in module '+moduleId+' is '+key;
				}
			}
		}
	}
	entryPoint(fn) {
		document.addEventListener("DOMContentLoaded", () => {
			this.realize();
			fn();
		});
	}
};
