#!/usr/bin/env node
// The maker (design.md, the placeholder plan, S5; manuals/make.md; Ken, 18 Dec 2026, m1–m4): the looks community's item
// kinds want, made by a worker Claude and checked here. A kind community proposes comes into vox as a placeholder
// (js/itemKinds.js) with no look, and a thing of it is refused until it has one; this makes its look. It runs only when
// Ken or a Claude runs it.
//
//   node tools/make.js                    the looks wanted: each placeholder kind carried with no sprite, standing with no piece
//   node tools/make.js --run [--model=m]  makes them: batches of up to 12 of one look, each to one `claude -p` (sprites Opus, pieces Sonnet; no tools)
//                                         with manuals/make.md; each answer checked alone; what passes written into
//                                         js/madeLooks.js, shown in /sdcard/Download/preview.png; each call's cost in
//                                         make/ledger.jsonl. A look that fails is asked for again with its error, twice;
//                                         then the run ends loudly, naming it
//   node tools/make.js --prompt           the first batch's prompt, printed, nothing sent (what the worker would read)
//   node tools/make.js --check <file>     checks answers written out (a JSON list, as the worker answers): nothing sent
//   node tools/make.js --redo <id> "why"  sends a made look back: taken out of js/madeLooks.js, wanted again, with why
//   node tools/make.js --preview          the made looks, side by side, in /sdcard/Download/preview.png
//   node tools/make.js --loads            only loads vox as the boxes do (a run asks it after each batch it writes)
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync, execFileSync } = require("child_process");

const VOX = path.join(__dirname, "..");
const MADE = path.join(VOX, "js", "madeLooks.js");
const LEDGER = path.join(VOX, "make", "ledger.jsonl");
const REDO = path.join(VOX, "make", "redo.jsonl");
const MANUAL = path.join(VOX, "manuals", "make.md");
const TEXTURES = path.join(VOX, "media", "block");
const PREVIEW = "/sdcard/Download/preview.png";
const BATCH = 12;	// looks a call: enough that the manual's cost is shared, few enough that one bad answer costs little
const TRIES = 3;	// each look asked for at most this many times in a run: the first, and twice again with its error

// vox as the boxes load it (tools/box.js's MODULES): the item kinds, the sprites and Palette, the pieces' builder.
const boxSrc = fs.readFileSync(path.join(VOX, "tools", "box.js"), "utf8").match(/const MODULES = (\[[^\]]*\]);/);
if (!boxSrc) throw new Error("make: no `const MODULES = [...]` in tools/box.js, the modules vox loads in Node");
// Node's console.log, taken before vox's modules get a quiet console (they run in Node's own global: tools/voxload.js).
const print = console.log.bind(console);
const quiet = Object.assign(Object.create(console), { log() {} });
let vox;
const loadVox = () => {
	const TOOLS = path.join(process.env.HOME, ".local/share/devenv-tools/node_modules");
	let linkedom;
	try { linkedom = require(path.join(TOOLS, "linkedom")); }
	catch (e) { throw new Error(`make: no linkedom in ${TOOLS}: run setup.sh`); }
	const { document } = linkedom.parseHTML("<!doctype html><html><body></body></html>");
	vox = require("./voxload.js")(JSON.parse(boxSrc[1]).map(m => m + ".js"), { console: quiet, document, navigator: { platform: "node" }, location: { search: "" }, voxShowError: (msg) => { throw new Error(msg); } });
};

// ---------- the made looks' file: its data between its markers ----------
const MARK = /\/\* made \*\/ ([\s\S]*?) \/\* end made \*\//;
function readMade() {
	const m = fs.readFileSync(MADE, "utf8").match(MARK);
	if (!m) throw new Error(`make: ${MADE} has no /* made */ ... /* end made */: was it edited by hand?`);
	return JSON.parse(m[1]);
}
function writeMade(made) {
	const text = fs.readFileSync(MADE, "utf8");
	fs.writeFileSync(MADE, text.replace(MARK, () => `/* made */ ${JSON.stringify(made)} /* end made */`));
}
const readLines = (f) => fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(l => l).map(l => JSON.parse(l)) : [];	// none yet: nothing made or sent back

// ---------- what's wanted ----------
// Each placeholder kind's missing look: a sprite if it's carried, a piece if it stands; with any words it was sent back with.
const hasPiece = [];	// wanted's: placeholder kinds that stand, a piece of vox's own already theirs
function wanted() {
	const made = readMade(), redo = readLines(REDO), out = [];
	hasPiece.length = 0;
	for (const id in vox.ItemKinds) {
		const k = vox.ItemKinds[id];
		if (!k.placeholder) continue;
		for (const look of ["sprite", "piece"]) {
			if (!(look == "sprite" ? k.carried : k.stands) || made[look + "s"][id]) continue;
			// A piece vox has already for it (a town's stand-in of that name, js/dataPieces.js): no look to make, only its
			// buildable's row to write by hand (js/dataBlocks.js, Buildables), said by the list (trial, 18 Dec 2026: a made
			// loom met the weaver's).
			if (look == "piece" && vox.PieceOf[id]) { hasPiece.push(`${id}: TownPieces.${vox.PieceOf[id].key} stands for it already; give it a Buildables row (js/dataBlocks.js) by hand, no piece to make`); continue; }
			out.push({ id, look, name: k.name, brief: k.brief, use: k.use, said: k.said, by: k.by, sentBack: redo.filter(r => r.id == id && r.look == look).map(r => r.why) });
		}
	}
	return out;
}

// ---------- the checks: each answer alone ----------
const textures = () => fs.readdirSync(TEXTURES).filter(f => f.endsWith(".png") && !f.endsWith("_n.png")).map(f => f.slice(0, -4));
// An answer: { id, look: 'sprite', rows, pile, plugs } or { id, look: 'piece', trade, cells }. The look as it would be written, or throws why not.
function check(answer, want) {
	const say = (why) => { throw new Error(`${want.id}'s ${want.look}: ${why}`); };
	if (!answer || answer.look !== want.look) say(`the answer is no ${want.look}`);
	if (want.look == "sprite") {
		const rows = answer.rows;
		if (!Array.isArray(rows) || rows.length != 12 || rows.some(r => typeof r != "string" || r.length != 12)) say("not 12 rows of 12 letters");
		for (const r of rows) for (const c of r) if (c != "." && !vox.Palette[c]) say(`"${c}" is no letter of the palette`);
		const drawn = rows.join("").replace(/\./g, "").length;
		if (drawn < 12) say(`only ${drawn} pixels drawn`);
		if (rows.join("").length - drawn < 12) say("nearly no clear pixels: it fills its square");
		if (!Number.isInteger(answer.pile) || answer.pile < 1 || answer.pile > 20) say("no pile (how many lie in one slot: 1 to 20)");
		if (typeof answer.plugs != "boolean") say("no plugs (true if it would stop a spear's hole in a wall)");
		return { rows, pile: answer.pile, plugs: answer.plugs };
	}
	if (typeof answer.trade != "boolean") say("no trade (true if using it needs a skilled trade)");
	if (!Array.isArray(answer.cells) || !answer.cells.length) say("no cells");
	const tex = new Set(textures()), seen = new Set();
	for (const c of answer.cells) {
		if (!Array.isArray(c.at) || c.at.length != 3 || !c.at.every(Number.isInteger)) say(`a cell's at is no [x,y,z] of whole numbers: ${JSON.stringify(c.at)}`);
		if (Math.abs(c.at[0]) > 1 || Math.abs(c.at[1]) > 1 || c.at[2] < 0 || c.at[2] > 2) say(`cell ${c.at} is out of its 3×3×3 (x and y -1..1, z 0..2)`);
		if (seen.has(c.at.join())) say(`two cells at ${c.at}`);
		seen.add(c.at.join());
		if (!Array.isArray(c.parts) || !c.parts.length) say(`cell ${c.at} has no parts`);
		for (const p of c.parts) {
			if (!Array.isArray(p) || p.length < 7 || p.length > 8 || !p.slice(0, 6).every(v => typeof v == "number")) say(`a part is no [z0,z1,x0,x1,y0,y1,texture,more?]: ${JSON.stringify(p)}`);
			const [z0, z1, x0, x1, y0, y1, t, more] = p;
			if (!(z0 >= 0 && z1 <= 16 && z0 < z1 && x0 >= 0 && x1 <= 16 && x0 < x1 && y0 >= 0 && y1 <= 16 && y0 < y1)) say(`a part ${JSON.stringify(p)} isn't within its cell's 0..16, each low under its high`);
			if (!tex.has(t)) say(`no texture ${t} (media/block/)`);
			if (more !== undefined && (typeof more != "object" || Object.keys(more).some(k => k != "top" && k != "collide"))) say(`a part's more is { top, collide } only: ${JSON.stringify(more)}`);
		}
	}
	if (!seen.has("0,0,0")) say("no cell at [0,0,0], the block it's built on");
	const piece = { planks: answer.trade ? vox.TradePlanks : vox.BuildPlanks, cells: answer.cells.map(c => ({ at: c.at, parts: c.parts })) };	// Ken, 8 Dec 2026: a skilled trade's, ten; else four
	// Built as the game builds it (js/dataPieces.js, buildPiece), under a key of its own: its own checks too.
	const { b, T } = vox.pieceParts;
	try { vox.buildPiece("MadeCheck", "check_" + vox.madeKey(want.id) + "_" + seen.size + "_" + Date.now(), { cells: piece.cells.map(c => ({ at: c.at, parts: c.parts.map(([z0, z1, x0, x1, y0, y1, t, more]) => b(z0, z1, x0, x1, y0, y1, T(t), more)) })) }); }
	catch (e) { say(`it doesn't build: ${e.message}`); }
	return piece;
}

// ---------- the worker ----------
function prompt(batch) {
	const manual = fs.readFileSync(MANUAL, "utf8");
	const palette = Object.entries(vox.Palette).map(([c, hex]) => `${c} ${hex}`).join("\n");
	const rowsOf = (name) => JSON.stringify(vox.Sprites[name]);
	const pieceOf = (key) => JSON.stringify(vox.TownPieces[key].cells.map(c => ({ at: c.at, parts: c.parts.map(q => [...[0, 1, 2, 3, 4, 5].map(i => +(q.indent[i] * 16).toFixed(2)), (typeof q.textureStem == "string" ? q.textureStem : q.textureStem[0]).replace(/^block\/|\.png$/g, "")]) })));
	return `${manual}

## The palette (letter, colour)
${palette}

## The textures a piece may use (media/block/)
${textures().join(", ")}

## Examples
A pack, a sprite: ${rowsOf("pack")}
A hammer, a sprite: ${rowsOf("hammer")}
An anvil, a piece: ${pieceOf("anvil")}

## The looks wanted
${JSON.stringify(batch.map(w => ({ id: w.id, look: w.look, name: w.name, brief: w.brief, use: w.use, said: w.said, ...(w.sentBack.length ? { sentBack: w.sentBack } : {}), ...(w.error ? { lastTryFailed: w.error } : {}) })), null, 1)}

Answer with one JSON list, one entry for each look wanted, and nothing else.`;
}
function callWorker(text, model) {
	const r = spawnSync("claude", ["-p", "--model", model, "--output-format", "json", "--tools", ""], { input: text, cwd: os.tmpdir(), encoding: "utf8", maxBuffer: 1 << 26, timeout: 600000 });
	if (r.error) throw new Error(`make: claude -p didn't run (${r.error.message}): is Claude Code installed here?`);
	if (r.status !== 0) throw new Error(`make: claude -p exited ${r.status}: ${(r.stderr || r.stdout).slice(0, 2000)}`);
	const out = JSON.parse(r.stdout);
	if (out.is_error) throw new Error(`make: the worker failed: ${String(out.result).slice(0, 2000)}`);
	const body = String(out.result), a = body.indexOf("["), z = body.lastIndexOf("]");
	let answers = null, why = null;
	try { answers = JSON.parse(body.slice(a, z + 1)); }
	catch (e) { why = `its answer is no JSON list (${e.message})`; }
	return { answers, why, cost: out.total_cost_usd, raw: body };
}

// ---------- the preview ----------
// Each made look drawn small: a sprite at 8 to a pixel; a piece from the front (x across, z up) and above (x, y), each part
// its texture's average colour, nearer parts over farther. One PPM each, side by side by magick.
const avg = {};
const colourOf = (t) => {
	if (!avg[t]) avg[t] = execFileSync("magick", [path.join(TEXTURES, t + ".png"), "-alpha", "off", "-scale", "1x1!", "-format", "%[fx:int(255*r)] %[fx:int(255*g)] %[fx:int(255*b)]", "info:"], { encoding: "utf8" }).trim().split(" ").map(Number);
	return avg[t];
};
const hexRgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function ppm(file, w, h, px) {
	const head = Buffer.from(`P6 ${w} ${h} 255\n`), body = Buffer.alloc(w * h * 3);
	px.forEach((c, i) => { body[3 * i] = c[0]; body[3 * i + 1] = c[1]; body[3 * i + 2] = c[2]; });
	fs.writeFileSync(file, Buffer.concat([head, body]));
}
function preview(made) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vox-make-")), files = [], names = [];
	const S = 8, bg = [40, 40, 46];
	for (const id in made.sprites) {
		const rows = made.sprites[id].rows, px = [];
		for (let y = 0; y < 12 * S; y++) for (let x = 0; x < 12 * S; x++) { const c = rows[Math.floor(y / S)][Math.floor(x / S)]; px.push(c == "." ? bg : hexRgb(vox.Palette[c])); }
		const f = path.join(dir, `s${files.length}.ppm`); ppm(f, 12 * S, 12 * S, px); files.push(f); names.push(id + " (carried)");
	}
	for (const id in made.pieces) {
		const parts = [];
		for (const c of made.pieces[id].cells) for (const [z0, z1, x0, x1, y0, y1, t] of c.parts) parts.push({ x0: x0 + 16 * (c.at[0] + 1), x1: x1 + 16 * (c.at[0] + 1), y0: y0 + 16 * (c.at[1] + 1), y1: y1 + 16 * (c.at[1] + 1), z0: z0 + 16 * c.at[2], z1: z1 + 16 * c.at[2], col: colourOf(t) });
		const W = 48, H = 48, s = 2, view = (u0, u1, v0, v1, order) => {
			const px = Array.from({ length: W * s * H * s }, () => bg);
			for (const p of [...parts].sort(order)) for (let v = Math.floor(p[v0] * s); v < Math.ceil(p[v1] * s); v++) for (let u = Math.floor(p[u0] * s); u < Math.ceil(p[u1] * s); u++) px[(H * s - 1 - v) * W * s + u] = p.col;
			return px;
		};
		const front = view("x0", "x1", "z0", "z1", (a, b) => b.y0 - a.y0), top = view("x0", "x1", "y0", "y1", (a, b) => a.z1 - b.z1);
		for (const [px, what] of [[front, "front"], [top, "above"]]) { const f = path.join(dir, `p${files.length}.ppm`); ppm(f, W * s, H * s, px); files.push(f); names.push(`${id} (standing, from ${what})`); }
	}
	if (!files.length) { print("nothing made yet: no preview"); return; }
	execFileSync("magick", [...files.flatMap(f => [f, "-bordercolor", "#202024", "-border", "4"]), "-background", "#202024", "+append", PREVIEW]);
	fs.rmSync(dir, { recursive: true, force: true });
	print(`preview: ${PREVIEW}, left to right: ${names.join("; ")}`);
}

// ---------- the run ----------
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const modelArg = args.find(a => a.startsWith("--model="));
// The worker for each look (Ken, 18 Dec 2026: the trial's whistle, by Sonnet, was a flat bar): a sprite, 144 pixels to
// make read at a glance, Opus; a piece, boxes in a frame, Sonnet did well. --model=m: m for both.
const ModelFor = { sprite: modelArg ? modelArg.slice(8) : "opus", piece: modelArg ? modelArg.slice(8) : "sonnet" };
loadVox();
if (flag("--redo")) {
	const [id, why] = args.filter(a => a != "--redo");
	if (!id || !why) throw new Error('make: --redo <id> "why": which made look, and what to change');
	const made = readMade(), looks = ["sprite", "piece"].filter(l => made[l + "s"][id]);
	if (!looks.length) throw new Error(`make: nothing made for ${id} (js/madeLooks.js has ${Object.keys(made.sprites).concat(Object.keys(made.pieces)).join(", ") || "nothing"})`);
	fs.mkdirSync(path.dirname(REDO), { recursive: true });
	for (const look of looks) { delete made[look + "s"][id]; fs.appendFileSync(REDO, JSON.stringify({ id, look, why, at: new Date().toISOString() }) + "\n"); }
	writeMade(made);
	print(`${id}'s ${looks.join(" and ")} sent back: wanted again, with "${why}"`);
}
else if (flag("--check")) {
	const file = args[args.indexOf("--check") + 1];
	if (!file) throw new Error("make: --check <file>: a JSON list of answers");
	const answers = JSON.parse(fs.readFileSync(file, "utf8"));
	let bad = 0;
	for (const a of answers) {
		const k = vox.ItemKinds[a.id];
		try { check(a, { id: a.id, look: a.look }); print(`${a.id}'s ${a.look}: passes${k && k.placeholder ? "" : " (but no placeholder kind is " + a.id + ": a run wouldn't ask for it)"}`); }
		catch (e) { bad++; print(`FAILS ${e.message}`); }
	}
	process.exit(bad ? 1 : 0);
}
else if (flag("--preview")) preview(readMade());
else if (flag("--loads")) print("vox loads");	// loadVox, above, threw if not
else if (flag("--prompt")) {
	const w = wanted();
	print(w.length ? prompt(w.slice(0, BATCH)) : "nothing wanted: no prompt");
}
else if (flag("--run")) {
	let queue = wanted().map(w => Object.assign(w, { tries: 0, error: null }));
	if (!queue.length) { print("nothing wanted"); process.exit(0); }
	const made = readMade(), gaveUp = [];
	let spent = 0, n = 0;
	fs.mkdirSync(path.dirname(LEDGER), { recursive: true });
	while (queue.length) {
		const look = queue[0].look, batch = queue.filter(w => w.look == look).slice(0, BATCH), MODEL = ModelFor[look];	// a batch of one look, one worker
		queue = queue.filter(w => !batch.includes(w));
		for (const w of batch) w.tries++;
		print(`asking ${MODEL} for ${batch.map(w => w.id + "'s " + w.look).join(", ")}`);
		const r = callWorker(prompt(batch), MODEL);
		spent += r.cost || 0;
		const done = [], failed = [];
		for (const w of batch) {
			try {
				if (r.why) throw new Error(r.why);
				const a = r.answers.find(x => x && x.id == w.id && x.look == w.look);
				if (!a) throw new Error(`${w.id}'s ${w.look}: no answer for it`);
				made[w.look + "s"][w.id] = check(a, w);
				done.push(w.id + "'s " + w.look); n++;
			}
			catch (e) {
				w.error = e.message;
				failed.push(e.message);
				if (w.tries < TRIES) queue.push(w); else gaveUp.push(w);
			}
		}
		writeMade(made);	// what passed, kept as it comes
		// vox loads with them, as the game would (a made piece may meet a piece of vox's own): else this batch's are taken
		// out again, each failed with why, and asked for again.
		const loads = done.length ? spawnSync(process.execPath, [__filename, "--loads"], { cwd: VOX, encoding: "utf8" }) : { status: 0 };
		if (loads.status !== 0) {
			const why = `vox doesn't load with it: ${((loads.stderr || "").match(/Error: .*/) || [loads.stderr])[0]}`;
			for (const w of batch) if (done.includes(w.id + "'s " + w.look)) {
				delete made[w.look + "s"][w.id];
				w.error = `${w.id}'s ${w.look}: ${why}`;
				failed.push(w.error);
				if (w.tries < TRIES) queue.push(w); else gaveUp.push(w);
			}
			n -= done.length;
			done.length = 0;
			writeMade(made);
		}
		fs.appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), model: MODEL, asked: batch.map(w => w.id + ":" + w.look), made: done, failed, usd: r.cost }) + "\n");
		print(`  made ${done.length}${failed.length ? "; failed: " + failed.join("; ") : ""}; $${(r.cost || 0).toFixed(3)}`);
	}
	print(`\n${n} made, $${spent.toFixed(3)} in all (make/ledger.jsonl)`);
	preview(made);
	if (gaveUp.length) { console.error(`\nGAVE UP after ${TRIES} tries: ${gaveUp.map(w => w.error).join("\n  ")}`); process.exit(1); }
}
else {
	if (args.length) throw new Error(`make: unknown arguments ${args.join(" ")} (none, --run, --prompt, --check <file>, --redo <id> "why", --preview)`);
	const w = wanted();
	if (hasPiece.length) print(`not wanted, a piece already theirs:\n  ${hasPiece.join("\n  ")}`);
	print(w.length ? `wanted (${w.length}):\n${w.map(x => `  ${x.id}: a ${x.look}${x.sentBack.length ? " (sent back: " + x.sentBack.join("; ") + ")" : ""}`).join("\n")}` : "nothing wanted: every placeholder kind has its look");
}
