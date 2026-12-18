#!/usr/bin/env node
// Where a dungeon's memory goes, stage by stage, in Node (Ken, 5 Dec 2026: "doesn't it seem to you
// like we should be able to run in 2 gigs? ... profile"). Builds each as index.html does (story,
// layout, interiors, dressing, carving, the World, its light), then lays every chunk's faces as
// the renderer would (Renderer.buildChunks, js/render.js: 8-block chunks, World.pushVertices) without
// WebGL, and prints for each:
//   - the carving's grids and the World's arrays (cells, light and its queues), by size;
//   - the mesh: faces, vertices, and the bytes its buffers take on the GPU (and once more in the
//     page while each is sent), by solid and see-through, and the chunks with any;
//   - what each stage keeps (the JS heap and typed arrays, after a gc, so not garbage), and what's
//     freed once the World and then the generation are let go.
//
//   node --expose-gc tools/memory.js [crypt:3] [sewer:7] [pit:8] [town:1] ...   kind:seed, kinds a
//       theme (crypt, sewer, cistern, cave, mines), pit (a crypt pit), or town
//
// The page's own costs (WebGL's copies, the overview's second world) aren't here; the atlas's size
// is printed from its files.

const fs = require('fs');
const path = require('path');
const voxload = require('./voxload.js');

if (typeof global.gc !== 'function') throw new Error('memory.js: run it as node --expose-gc tools/memory.js, so each stage can be measured after a gc');
const TOOLS = path.join(process.env.HOME, '.local/share/devenv-tools/node_modules');
let linkedom;
try { linkedom = require(path.join(TOOLS, 'linkedom')); }
catch (e) { throw new Error(`memory.js: no linkedom in ${TOOLS}: run setup.sh (it installs dev/tools/package.json there)`); }
const { document } = linkedom.parseHTML('<!doctype html><html><body></body></html>');
const quiet = Object.assign(Object.create(console), { log() {} });
const print = console.log;
const vox = voxload(['utilities', 'time', 'perf', 'dataPieces', 'classical', 'formations', 'oilLights', 'dataBlocks', 'map2d', 'map3d', 'voxelLight', 'world', 'clock', 'sun', 'helpers', 'render', 'body', 'story', 'purposes', 'room', 'planner', 'roomDistricts', 'dress', 'carve', 'decor', 'rift', 'river', 'bluLayout', 'hall', 'townVenues', 'happenings', 'town', 'pit', 'traps', 'compose', 'finish', 'organizers', 'cavern', 'standingRoom', 'organizeTown'].map(m => m + '.js'),
	{ console: quiet, document, navigator: { platform: 'node' }, location: { search: '' }, voxShowError: (msg) => { throw new Error(msg); } });

const ChunkSize = 8;	// index.html, render.setWorld( world, 8 )
const MB = (n) => (n / 1048576).toFixed(1) + ' MB';
// What's kept: the JS heap and the typed arrays' buffers (outside the heap), after a gc.
const heap = () => { global.gc(); global.gc(); const u = process.memoryUsage(); return u.heapUsed + u.arrayBuffers; };
const bytesOf = (a) => a && a.byteLength !== undefined ? a.byteLength : 0;

const build = (kind, seed) => {
	// Composed, as the game does (js/compose.js).
	if (kind === 'town') return vox.Compose.area({ organizer: 'town', areaKind: 'crypt', seed, depth: vox.Depths.play }, { lookAnyway: true }).carving;
	const theme = kind === 'pit' ? 'crypt' : kind;
	if (!vox.StoryPlans[theme]) throw new Error(`memory.js: no kind "${kind}": a theme (${Object.keys(vox.StoryPlans).join(', ')}), pit or town`);
	return vox.Compose.area({ organizer: kind === 'pit' ? 'pit' : 'blu', areaKind: theme, seed, depth: vox.Depths.play }, { lookAnyway: true }).carving;
};

// Every chunk's faces, as Renderer.buildChunks lays them (js/render.js), counted, not sent.
const vS = new vox.Mesh(), vT = new vox.Mesh();	// as the renderer's, used again for each chunk
const mesh = (world) => {
	let solid = 0, trans = 0, chunks = 0, filled = 0, biggest = 0;
	for (let x = 0; x < world.sx; x += ChunkSize) for (let y = 0; y < world.sy; y += ChunkSize) for (let z = 0; z < world.sz; z += ChunkSize) {
		const x1 = Math.min(world.sx, x + ChunkSize), y1 = Math.min(world.sy, y + ChunkSize), z1 = Math.min(world.sz, z + ChunkSize);
		vS.reset(); vT.reset();
		world.chunkLights = world.lightsNear(x, y, z, x1 - 1, y1 - 1, z1 - 1);
		for (let i = x; i < x1; i++) for (let j = y; j < y1; j++) for (let k = z; k < z1; k++) {
			if (world.getBlock(i, j, k).neverRender) continue;
			world.pushVertices(vS, vT, i, j, k);
		}
		chunks++;
		const n = vS.vertices + vT.vertices;
		if (n) filled++;
		biggest = Math.max(biggest, n);
		solid += vS.vertices; trans += vT.vertices;
	}
	return { solid, trans, chunks, filled, biggest };
};

// The block atlas (media/block, tools/makeTextures.py): its size on the GPU, and each block's place in
// it, as Renderer.loadBlockAtlas sets them (js/render.js), so pushVertices can lay faces.
const atlasDir = path.join(__dirname, '..', 'media', 'block');
const atlasFile = path.join(atlasDir, 'atlas.json');
if (!fs.existsSync(atlasFile)) throw new Error(`memory.js: no ${atlasFile}; python3 tools/makeTextures.py writes it`);
const atlas = JSON.parse(fs.readFileSync(atlasFile, 'utf8'));
print(`block atlas on the GPU: ${MB(fs.statSync(path.join(atlasDir, atlas.colour)).size + fs.statSync(path.join(atlasDir, atlas.normal)).size)} (${atlas.width}×${atlas.height}, colour and normal, compressed)`);
const place = (skin) => vox.BlockDir.traverse((d) => {
	const stem = skin.textureStem[d];
	if (stem === null) return;	// AIR and UNKNOWN: never drawn
	const t = atlas.tiles[stem];
	if (!t) throw new Error(`memory.js: the block atlas has no texture for ${skin.id} ${stem}; python3 tools/makeTextures.py`);
	skin.textureAtlasPixelRect[d] = [t[0] / atlas.width, t[1] / atlas.height, (t[0] + t[2]) / atlas.width, (t[1] + t[3]) / atlas.height];
});
vox.BlockType.traverse((block) => { place(block); if (block.parts) for (const part of block.parts) if (part.skin) place(part.skin); });
const asks = process.argv.slice(2).length ? process.argv.slice(2) : ['crypt:3', 'sewer:7', 'pit:8', 'town:1'];
const base = heap();
print(`kept with vox loaded: ${MB(base)}`);
for (const ask of asks) {
	const [kind, s] = ask.split(':');
	const seed = parseInt(s, 10);
	if (!kind || !(seed > 0)) throw new Error(`memory.js: say kind:seed (crypt:3), not "${ask}"`);
	const t0 = Date.now();
	const h0 = heap();
	let carving = build(kind, seed);
	const h1 = heap();
	const g = carving.grid, cells = g.sx * g.sy * g.sz;
	const gridBytes = ['mat', 'cut', 'floor', 'look', 'flow'].reduce((t, k) => t + bytesOf(g[k]), 0) + bytesOf(carving.frames);
	let world = new vox.World();
	carving.toWorld(world, false);
	const h2 = heap();
	const L = world.light;
	const lightLevels = L.level.reduce((t, a) => t + bytesOf(a), 0), lightWork = bytesOf(L.queue) + bytesOf(L.queued) + bytesOf(L.removal);
	const m = mesh(world);
	const verts = m.solid + m.trans, faces = verts / 4;
	print(`\n${ask}: ${g.sx}×${g.sy}×${g.sz} = ${(cells / 1e6).toFixed(2)}M cells, built in ${Date.now() - t0} ms`);
	print(`  kept by the generation (the carving and all):  ${MB(h1 - h0)}, its grids ${MB(gridBytes)} of it (${(gridBytes / cells).toFixed(1)} bytes a cell)`);
	print(`  kept by the World (after toWorld):              ${MB(h2 - h1)}: cells ${MB(bytesOf(world.cells))}, light ${MB(lightLevels)}, light's queues ${MB(lightWork)}`);
	print(`  mesh: ${faces.toLocaleString()} faces (${(faces / cells * 100).toFixed(1)} per 100 cells), ${verts.toLocaleString()} vertices, ${m.filled} of ${m.chunks} chunks with any, the biggest ${m.biggest.toLocaleString()} vertices`);
	print(`        on the GPU: ${MB(verts * vox.VertexBytes)} (solid ${MB(m.solid * vox.VertexBytes)}, see-through ${MB(m.trans * vox.VertexBytes)}); ${vox.VertexBytes * 4} bytes a face, and one shared list of indices`);
	world = null;
	const h3 = heap();
	carving = null;
	const h4 = heap();
	print(`  freed: the World ${MB(h2 - h3)}, then the carving and all the generation ${MB(h3 - h4)}`);
}
