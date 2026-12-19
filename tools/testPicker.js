#!/usr/bin/env node
// The test picker (Ken, 18 Dec 2026: "is there any way ... to automatically notice this with a script, and then have that
// script deduce what tests need to be run. so that you have no more judgment call about it at all"; z4–z7).
//
// ITS PICKING IS OFF (Ken, 18 Dec 2026, g3: "lets turn the picker off until we see how g1 performs"): it picked every
// test that ran a changed function, 199 of 199 for one changed condition in Play.thing. Claude now names the tests itself
// with tools/tests.js, which checks the plan against this file's map and runs it; this file is its library (the map,
// what changed, where a line is, the runners), and only --build is still run here.
//
//   node tools/testPicker.js --build   runs every test, with coverage: the map made afresh (about 20 minutes)
//   node tools/testPicker.js [--run]   OFF: says so, and names tools/tests.js
//
// How it picks, with no judgment in it:
// 1. The map (~/.cache/vox/testmap.json, made by --build, refreshed by --run): for each test (a Test Box, a check tool),
//    the functions of js/ it ran, by name (keyOf: "Play.blow", "Acts.strike.run"), from V8's coverage (tools/box.js
//    --cover; NODE_V8_COVERAGE for a check tool). A box that needs the browser is mapped by its run in Node (--in-node).
// 2. What changed: every line that differs, by git, between the tree of the last run (or build) and the working tree now,
//    new files too (z4).
// 3. Each changed line, by where it is:
//    - in a Test Box (js/boxes.js, TestBoxes.<name>): that box;
//    - in a function: every test that ran that function. None did: "no test runs it", said loudly (a check is missing);
//    - in a module's own body (a table's row, a check as it loads): loading vox (load), and every test that ran a
//      function naming that table;
//    - in a file the browser loads and Node doesn't (index.html, the renderer, style/): every box that runs in the browser
//      (z5);
//    - in a tool: that tool's check; in the test runners (Rules): as Rules says.
//    Anything else (the manuals, design.md, notes) needs no test.
// 4. A test that failed in the last run is picked again, till it passes.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

const VOX = path.join(__dirname, "..");
const TOOLS = path.join(process.env.HOME, ".local/share/devenv-tools/node_modules");
const MAP = path.join(process.env.HOME, ".cache", "vox", "testmap.json");
let acorn;
try { acorn = require(path.join(TOOLS, "acorn")); }
catch (e) { throw new Error(`testPicker: no acorn in ${TOOLS}: run setup.sh (eslint brings it)`); }

// The check tools, each a test of its own (z6): its command as run (node tools/<...>), and why it's one. Not tools/walk.js
// (Ken, 18 Dec 2026, o2): its own walker is stale (WalkTest's steps, from 3 Dec), and the game's walk check holds every
// area the others compose.
const CHECKS = {
	load:		{ args: [ "tools/box.js", "--list" ], why: "loads vox in Node: every module's checks as it loads" },
	community:	{ args: [ "tools/community.js" ], why: "vox against community's files" },
	town:		{ args: [ "tools/town.js", "--brief" ], why: "towns build" },
	massive:	{ args: [ "tools/massive.js" ], why: "Massives build and walk" },
	mine:		{ args: [ "tools/mine.js" ], why: "mines build and walk" },
	pit:		{ args: [ "tools/pit.js" ], why: "pits build and walk" },
	region:		{ args: [ "tools/region.js" ], why: "regions build and walk" },
	hall:		{ args: [ "tools/hall.js", "--test" ], why: "every hall route in every theme" },
	story:		{ args: [ "tools/story.js", "--test" ], why: "stories over many seeds" },
	layout:		{ args: [ "tools/layout.js", "--test" ], why: "layouts" },
	blulayout:	{ args: [ "tools/blulayout.js", "--test" ], why: "the blu's layouts over many seeds" },
	classical:	{ args: [ "tools/classical.js" ], why: "the classical dress moves nothing" },
	formations:	{ args: [ "tools/formations.js" ], why: "cave formations" },
	districts:	{ args: [ "tools/districts.js", "1" ], why: "districts in a room" },
	climb:		{ args: [ "tools/climb.js" ], why: "climbing, each case" },

};
// Files whose change picks tests by rule, not by the map: the runners themselves, each run once on a box of each kind.
const Rules = {
	"tools/box.js":		{ tests: () => [ firstBox( false ), firstBox( true ) ], why: "the boxes' runner: a box in Node, and one in Ocular" },
	"tools/voxload.js":	{ tests: () => [ "check:load", firstBox( false ) ], why: "loads vox for every tool" },
};
const NotCode = /\.(md|jsonl|json|jpg|png|txt)$|^notes\/|^HANDOFF|^manuals\/|^guidance\//;

const git = (args, env) => execFileSync("git", args, { cwd: VOX, encoding: "utf8", env: { ...process.env, ...(env || {}) }, maxBuffer: 1 << 28 });
// The working tree now, as a git tree (new files too; .gitignore's left out), without touching the real index.
function treeNow() {
	const idx = path.join(os.tmpdir(), `vox-picker-${process.pid}.index`);
	fs.copyFileSync(path.resolve(VOX, git([ "rev-parse", "--git-path", "index" ]).trim()), idx);	// .git may be a file naming the repo elsewhere	// its stat cache: only files touched since are hashed again
	try { git([ "add", "-A" ], { GIT_INDEX_FILE: idx }); return git([ "write-tree" ], { GIT_INDEX_FILE: idx }).trim(); }
	finally { fs.unlinkSync(idx); }
}
// Lines changed from tree a to tree b: { file: [lines, in b] }; a file gone, [] (its tests are picked by the map's file).
function changedLines(a, b) {
	const out = {}, text = git([ "diff", "-U0", "--no-color", "--no-renames", a, b ]);
	let file = null;
	for (const line of text.split("\n")) {
		let m;
		if ((m = line.match(/^\+\+\+ (?:b\/(.*)|\/dev\/null)$/))) { file = m[1] || null; continue; }
		if ((m = line.match(/^--- a\/(.*)$/)) && !out[m[1]]) { out[m[1]] = []; continue; }
		if ((m = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/)) && file) {
			const at = +m[1], n = m[2] === undefined ? 1 : +m[2];
			out[file] = out[file] || [];
			if (n == 0) out[file].push(Math.max(1, at), at + 1);	// lines taken out: where they were, either side
			for (let i = 0; i < n; i++) out[file].push(at + i);
		}
	}
	for (const f in out) if (!fs.existsSync(path.join(VOX, f))) out[f] = [];
	return out;
}

// ---------- names: each function of a file by where it sits ("Play.blow", "Acts.strike.run") ----------
// A node's own name, if it gives one: a declaration's, a variable's, a property's or method's key, an assignment's target.
const keyName = (k) => k.type == "Identifier" ? k.name : k.type == "Literal" ? String(k.value) : k.type == "PrivateIdentifier" ? k.name : null;
function segmentOf(n) {
	if ((n.type == "FunctionDeclaration" || n.type == "ClassDeclaration" || n.type == "ClassExpression") && n.id) return n.id.name;
	if (n.type == "VariableDeclarator" && n.id.type == "Identifier") return n.id.name;
	if ((n.type == "Property" || n.type == "MethodDefinition" || n.type == "PropertyDefinition") && !n.computed) return keyName(n.key);
	if (n.type == "Property" && n.computed && n.key.type == "Literal") return String(n.key.value);
	if (n.type == "AssignmentExpression") {
		const parts = [];
		for (let l = n.left; l; l = l.object) {
			if (l.type == "Identifier") { parts.unshift(l.name); break; }
			if (l.type != "MemberExpression") return null;
			const k = l.computed ? (l.property.type == "Literal" ? String(l.property.value) : null) : l.property.name;
			if (k === null) return null;	// Uses[name] = ...: no fixed name
			parts.unshift(k);
		}
		return parts.join(".");
	}
	return null;
}
const isFn = (n) => n.type == "FunctionDeclaration" || n.type == "FunctionExpression" || n.type == "ArrowFunctionExpression";
// A module's factory: Module.add('name', function() {...}): its own body is load time.
const isFactory = (n, parent) => isFn(n) && parent && parent.type == "CallExpression" && parent.callee.type == "MemberExpression" && parent.callee.object.name == "Module" && parent.callee.property.name == "add";
// A file's functions and the named places in it: [{ start, end, fn, factory, path: [segments] }], outermost first.
const parsed = {};
function parse(file) {
	if (parsed[file]) return parsed[file];
	const text = fs.readFileSync(path.join(VOX, file), "utf8");
	let ast;
	try { ast = acorn.parse(text, { ecmaVersion: "latest", sourceType: "script", allowHashBang: true, allowReturnOutsideFunction: true }); }
	catch (e) { throw new Error(`testPicker: ${file} doesn't parse (${e.message}): fix it first (jslint)`); }
	const nodes = [];
	const walk = (n, parent, segs) => {
		const seg = segmentOf(n), here = seg ? segs.concat(seg) : segs;
		// A method's or a property's function starts at its name, as V8's range for it does ("blow( a ) {" is blow's line).
		const start = isFn(n) && parent && (parent.type == "MethodDefinition" || parent.type == "Property") && parent.value === n ? parent.start : n.start;
		if (isFn(n) || seg) nodes.push({ start, end: n.end, fn: isFn(n), factory: isFactory(n, parent), path: here });
		for (const k in n) {
			const v = n[k];
			if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type == "string") walk(c, n, here); }
			else if (v && typeof v.type == "string" && k != "type") walk(v, n, here);
		}
	};
	walk(ast, null, []);
	const lineStarts = [0];
	for (let i = 0; i < text.length; i++) if (text[i] == "\n") lineStarts.push(i + 1);
	return (parsed[file] = { text, nodes, lineStarts });
}
// The function's key: its path of names in the file (anonymous ones are their place's: an arrow in Acts.strike.run is it).
const keyOf = (file, node) => file + ":" + (node.path.length ? node.path.join(".") : "(top)");
// The function V8 ran at [s,e]: the one ending at e, starting nearest s. null for the script itself (its own body, run
// as it loads) and for a module's factory (Module.add's: load time too). undefined if no function ends there: unnamed.
function fnAt(file, s, e) {
	const p = parse(file);
	if (s == 0 && e >= p.text.length - 1) return null;
	let best;
	for (const n of p.nodes) if (n.fn && n.end == e && (!best || Math.abs(n.start - s) < Math.abs(best.start - s))) best = n;
	return best && best.factory ? null : best;
}
// Line l (1-based) of file: where it is. { box } in a Test Box; { fn } in a function; { table } in the module's own body
// (the name its statement declares, null for a bare one); { none } for a blank line or a comment: no behaviour.
// A line is where its last character is: "blow( a ) {" is in blow, "}, b() {" in b, "}" in what it closes.
function placeOf(file, l) {
	const p = parse(file);
	if (l > p.lineStarts.length) return { none: true };
	const s = p.lineStarts[l - 1], line = p.text.slice(s, p.lineStarts[l] === undefined ? p.text.length : p.lineStarts[l] - 1);
	if (/^\s*(\/\/.*|\/?\*.*|)$/.test(line)) return { none: true };	// a comment's line ("// ...", " * ..."), or blank
	const at = s + line.replace(/\s*\/\/[^'"`]*$/, "").replace(/\s+$/, "").length - 1;	// a comment at its end left out
	const around = p.nodes.filter(n => n.start <= at && n.end > at);
	const named = around.filter(n => n.path.length).sort((a, b) => b.path.length - a.path.length)[0];
	// A box, however it's written: TestBoxes['item-kinds'] = {...} is one segment, "TestBoxes.item-kinds" (segmentOf).
	const boxed = named && named.path.join(".").match(/^TestBoxes\.([^.]+)/);
	if (boxed) return { box: boxed[1] };
	let fn = null;
	for (const n of around) if (n.fn && !n.factory && (!fn || n.end - n.start < fn.end - fn.start)) fn = n;
	if (fn) return { fn: keyOf(file, fn) };
	return { table: named ? named.path[0] : null };
}

// The text of the function keyed k in file f (its outermost of that name), or null if it's gone from the file.
const texts = new Map();
function textOf(f, k) {
	if (!texts.has(f)) {
		const byKey = new Map();
		if (fs.existsSync(path.join(VOX, f))) { const p = parse(f); for (const n of p.nodes) if (n.fn && !byKey.has(keyOf(f, n))) byKey.set(keyOf(f, n), p.text.slice(n.start, n.end)); }
		texts.set(f, byKey);
	}
	return texts.get(f).has(k) ? texts.get(f).get(k) : null;
}

// ---------- the map ----------
const retiredSaid = new Set();	// readMap's: each retired check said once a run
function readMap() {
	if (!fs.existsSync(MAP)) throw new Error(`testPicker: no map yet (${MAP}): node tools/testPicker.js --build makes it (every test, with coverage: Ken's go first)`);
	const m = JSON.parse(fs.readFileSync(MAP, "utf8"));
	if (!m.tests || !m.last || !m.last.tree) throw new Error(`testPicker: ${MAP} has no tests or last run: make it again (--build)`);
	// A check taken out of CHECKS (walk, o2): out of the map too, and its last failure with it, said.
	for (const t of Object.keys(m.tests)) if (t.startsWith("check:") && !CHECKS[t.slice(6)]) {
		delete m.tests[t];
		m.last.failed = (m.last.failed || []).filter(f => f != t);
		if (!retiredSaid.has(t)) console.log(`(${t} is no check now (CHECKS): left out of the map)`);
		retiredSaid.add(t);
	}
	return m;
}
// A test's ran functions, named: from a box's coverage ({ file: [[start, end]] }) or a tool's (NODE_V8_COVERAGE's files).
const unnamed = new Set();	// functions V8 ran that no function of the parse ends where: said at the end of a run
function namesOf(ran) {
	const keys = new Set();
	for (const base in ran) {
		const file = "js/" + base;
		if (!fs.existsSync(path.join(VOX, file))) throw new Error(`testPicker: coverage names js/${base}, which isn't there`);
		for (const [s, e] of ran[base]) {
			const n = fnAt(file, s, e);
			if (n) keys.add(keyOf(file, n));
			else if (n === undefined) unnamed.add(`${file} at ${s}-${e}`);
		}
	}
	return [...keys].sort();
}
function v8Dir(dir) {
	const ran = {}, JS = path.join(VOX, "js") + path.sep;
	for (const f of fs.readdirSync(dir)) {
		for (const sc of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).result) {
			const file = sc.url.replace(/^file:\/\//, "");
			if (!file.startsWith(JS)) continue;
			const r = sc.functions.filter(x => x.ranges[0].count > 0).map(x => [x.ranges[0].startOffset, x.ranges[0].endOffset]);
			ran[path.basename(file)] = (ran[path.basename(file)] || []).concat(r);
		}
	}
	return ran;
}
function firstBox(page) {
	const m = readMap();
	const t = Object.keys(m.tests).find(k => k.startsWith("box:") && !!m.tests[k].page == page);
	if (!t) throw new Error(`testPicker: the map has no box that runs ${page ? "in Ocular" : "in Node"}: make it again (--build)`);
	return t;
}
// Files the browser loads and Node's boxes don't: index.html's scripts not in tools/box.js's MODULES, index.html, style/.
function browserOnly() {
	const html = fs.readFileSync(path.join(VOX, "index.html"), "utf8");
	const page = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
	const boxSrc = fs.readFileSync(path.join(VOX, "tools", "box.js"), "utf8").match(/const MODULES = (\[[^\]]*\]);/);
	if (!boxSrc) throw new Error("testPicker: no `const MODULES = [...]` in tools/box.js: where did the Node boxes' modules go?");
	const node = new Set(JSON.parse(boxSrc[1]).map(m => "js/" + m + ".js").concat("js/utilModule.js"));
	return new Set(page.filter(f => !node.has(f)).concat("index.html"));
}

// ---------- the plan ----------
function plan() {
	const m = readMap(), now = treeNow(), changed = changedLines(m.last.tree, now);
	const picks = new Map(), uncovered = [], quiet = [];
	const pick = (t, why) => { if (!m.tests[t] && !t.startsWith("check:")) throw new Error(`testPicker: picked ${t}, which the map doesn't have: make it again (--build)`); if (!picks.has(t)) picks.set(t, new Set()); picks.get(t).add(why); };
	const byKey = (key, why) => { let any = false; for (const t in m.tests) if (m.tests[t].ran.includes(key)) { pick(t, why); any = true; } return any; };
	const browser = browserOnly();
	const naming = (name) => new RegExp("\\b" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b");
	for (const t of m.last.failed || []) pick(t, "failed last run");
	for (const file in changed) {
		const lines = changed[file];
		if (Rules[file]) { for (const t of Rules[file].tests()) pick(t, `${file} changed: ${Rules[file].why}`); continue; }
		if (browser.has(file) || file.startsWith("style/") || file.startsWith("media/")) {
			for (const t in m.tests) if (m.tests[t].page) pick(t, `${file} changed: the browser loads it`);
			if (!file.startsWith("js/")) continue;
		}
		const tool = file.match(/^tools\/([a-zA-Z]+)\.js$/);
		if (tool && CHECKS[tool[1]]) { pick("check:" + tool[1], `${file} changed: the check itself`); continue; }
		for (const c in CHECKS) if ((CHECKS[c].also || []).includes(file)) pick("check:" + c, `${file} changed: ${CHECKS[c].why}`);
		if (!file.startsWith("js/") || !file.endsWith(".js")) { if (!NotCode.test(file) && !file.startsWith("tools/")) quiet.push(file); else if (file.startsWith("tools/")) quiet.push(file + " (a tool no test runs)"); continue; }
		if (!lines.length) { for (const t in m.tests) if (m.tests[t].ran.some(k => k.startsWith(file + ":"))) pick(t, `${file} removed`); continue; }
		const seen = new Set();
		for (const l of lines) {
			const at = placeOf(file, l), id = JSON.stringify(at);
			if (seen.has(id) || at.none) continue;
			seen.add(id);
			if (at.box) { pick("box:" + at.box, `the box itself changed (${file}:${l})`); continue; }
			if (at.fn) { if (!byKey(at.fn, `runs ${at.fn.slice(3)}, changed`)) uncovered.push(`${at.fn} (${file}:${l})`); continue; }
			pick("check:load", `${file}:${l} runs as vox loads`);
			if (at.table) {
				const re = naming(at.table), reads = new Map();
				const mentions = (k) => {
					if (!reads.has(k)) { const f = k.slice(0, k.indexOf(":")), t = textOf(f, k); reads.set(k, t !== null && re.test(t)); }
					return reads.get(k);
				};
				for (const t in m.tests) { const k = m.tests[t].ran.find(mentions); if (k) pick(t, `runs ${k.slice(3)}, which reads ${at.table} (changed, ${file}:${l})`); }
			}
		}
	}
	return { m, now, picks, uncovered, quiet, changed };
}
function show(p) {
	const files = Object.keys(p.changed);
	console.log(`Changed since the last run (${p.m.last.at}): ${files.length ? files.join(", ") : "nothing"}`);
	const list = [...p.picks.keys()].sort();
	let ms = 0;
	console.log(list.length ? `\nTests (${list.length}):` : "\nNo tests needed.");
	list.forEach((t, i) => {
		const e = p.m.tests[t], took = e ? e.ms : null;
		if (took) ms += took;
		console.log(`  ${i + 1}. ${t}${took ? ` (~${(took / 1000).toFixed(1)} s)` : ""}: ${[...p.picks.get(t)].slice(0, 3).join("; ")}${p.picks.get(t).size > 3 ? `; and ${p.picks.get(t).size - 3} more` : ""}`);
	});
	if (list.length) console.log(`  about ${(ms / 1000).toFixed(0)} s, one after another`);
	if (p.uncovered.length) console.log(`\nNO TEST RUNS these, changed (a check is missing):\n  ${p.uncovered.join("\n  ")}`);
	if (p.quiet.length) console.log(`\nChanged, no test by rule: ${p.quiet.join(", ")}`);
}

// ---------- running ----------
// Runs tests (ids), with coverage; their map entries refreshed. Returns the failed.
function runTests(m, ids, build) {
	const failed = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vox-picker-"));
	const boxes = ids.filter(t => t.startsWith("box:")).map(t => t.slice(4));
	// Boxes: run by tools/box.js, whether each passed read from its lines ("box <name>: passed"), and the functions each
	// that ran in Node ran (--cover). --build: every box in Node, those that need the browser too, for the map (their
	// drawing unchecked there), then those in Ocular, for whether they pass.
	const boxRun = (list, extra, cover) => {
		const r = spawnSync(process.execPath, [ path.join(VOX, "tools", "box.js"), list, "--no-shots", ...extra, ...(cover ? [ `--cover=${cover}` ] : []) ], { cwd: VOX, encoding: "utf8", stdio: [ "ignore", "pipe", "inherit" ], maxBuffer: 1 << 28 });
		if (r.error) throw r.error;
		process.stdout.write(r.stdout);
		const out = {};
		const secs = {};
		for (const mm of r.stdout.matchAll(/^box (\S+): (passed|FAILED).*; ([\d.]+) s$/gm)) { out[mm[1]] = mm[2] == "passed"; secs[mm[1]] = +mm[3]; }
		if (cover) for (const line of fs.readFileSync(cover, "utf8").split("\n").filter(x => x)) {
			const o = JSON.parse(line), was = m.tests[o.test] || {};
			m.tests[o.test] = { ran: namesOf(o.ran), ms: o.page && was.ms ? was.ms : o.ms, page: o.page };
		}
		for (const b in secs) if (m.tests["box:" + b] && m.tests["box:" + b].page && !extra.includes("--in-node")) m.tests["box:" + b].ms = Math.round(secs[b] * 1000);	// its time in Ocular
		return out;
	};
	if (build) {
		const all = boxRun("--all", [ "--in-node" ], path.join(tmp, "boxes.jsonl"));
		for (const b in all) if (!all[b] && !m.tests["box:" + b].page) failed.push("box:" + b);
		const pages = boxRun("--all", [ "--pages" ], null);
		for (const b in pages) { if (!pages[b]) failed.push("box:" + b); }
	}
	else if (boxes.length) {
		const res = boxRun(boxes.join(","), [], path.join(tmp, "boxes.jsonl"));
		for (const b of boxes) if (res[b] !== true) failed.push("box:" + b);	// FAILED, or no line for it: it broke
	}
	const checks = build ? Object.keys(CHECKS) : ids.filter(t => t.startsWith("check:")).map(t => t.slice(6));
	for (const c of checks) {
		const k = CHECKS[c];
		if (!k) throw new Error(`testPicker: no check ${c} (CHECKS)`);
		const dir = path.join(tmp, c);
		fs.mkdirSync(dir);
		const t1 = Date.now();
		console.log(`\n== check ${c}: node ${k.args.join(" ")}`);
		const r = spawnSync(process.execPath, k.args, { cwd: VOX, stdio: [ "ignore", "inherit", "inherit" ], env: { ...process.env, NODE_V8_COVERAGE: dir } });
		const ms = Date.now() - t1;
		if (r.status !== 0) failed.push("check:" + c);
		m.tests["check:" + c] = { ran: namesOf(v8Dir(dir)), ms };
	}
	fs.rmSync(tmp, { recursive: true, force: true });
	if (unnamed.size) console.log(`\nNOT MAPPED: ${unnamed.size} function${unnamed.size > 1 ? "s" : ""} ran that the picker couldn't name (a change in them picks nothing by them):\n  ${[...unnamed].slice(0, 20).join("\n  ")}`);
	return failed;
}

function save(m) { fs.mkdirSync(path.dirname(MAP), { recursive: true }); fs.writeFileSync(MAP, JSON.stringify(m)); }

module.exports = { VOX, MAP, CHECKS, Rules, NotCode, treeNow, changedLines, placeOf, textOf, readMap, runTests, save, browserOnly, plan, show };

if (require.main === module) {
	const args = process.argv.slice(2);
	for (const a of args) if (![ "--run", "--build" ].includes(a)) throw new Error(`testPicker: unknown argument "${a}" (--build; its picking is off)`);
	if (args.includes("--build")) {
		const now = treeNow(), m = { tests: {}, last: null };
		const failed = runTests(m, [], true);
		m.last = { tree: now, at: new Date().toISOString(), failed };
		save(m);
		console.log(`\nmap made: ${Object.keys(m.tests).length} tests; ${failed.length ? "FAILED: " + failed.join(", ") : "all passed"}`);
		process.exit(failed.length ? 1 : 0);
	}
	throw new Error("testPicker: its picking is off (Ken, 18 Dec 2026, g3): name the tests with node tools/tests.js (candidates, plan, run); plan() and show() are kept for when it's on again");
}
