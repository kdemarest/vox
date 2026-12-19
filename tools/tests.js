#!/usr/bin/env node
// vox's tests: Claude names them, this file holds it to that and runs them (Ken, 18 Dec 2026, g1–g4: "is there any way
// we can force you to only emit WHICH tests after an edit, then do an automatic callback to actually run them? because
// when you are forced to actually plan the tests, you do a good job"). Hooks in .claude/settings.json call it:
//
//   node tools/tests.js candidates               what changed since the last test run, piece by piece, and the tests
//                                                that ran each piece (the map, tools/testPicker.js), cheapest first
//   node tools/tests.js plan <test>... --why "…"  the plan: these tests, and what each can catch. Refused: a test that
//                                                can't fail by this change (it ran none of it). Said: what no planned
//                                                test runs. Tests are named as candidates names them (box:lantern,
//                                                check:layout)
//   node tools/tests.js plan <test>... --why "…" --asked "…"   tests Ken named himself ("run the six checks"), his
//                                                words quoted: run though they ran none of what changed (only Ken
//                                                widens a plan past the change; Ken, 19 Dec 2026)
//   node tools/tests.js plan none --why "…"       no tests for this change, and why (docs, a tool no test runs, work
//                                                stopped for Ken's decision): Ken sees the why
//   node tools/tests.js run                      runs the plan, exactly, once (the only way a test runs: the gate)
//   node tools/tests.js status                   the plan and the last run
//
// The hooks (each reads the hook's JSON on stdin):
//   gate     PreToolUse, Bash: refuses a command that runs a test by any way but `tests.js run`
//   remind   PostToolUse, Edit|Write: after a change to vox's code, says to plan its tests
//   stop     Stop: refuses to end a turn while vox's code changed since the last run with no current plan, or the
//            plan isn't run; a run going on in the background ends the turn freely
//
// A plan is current while vox's code (not its docs) is as it was when the plan was made: an edit after it, and it must be
// made again. The last run's tree is the baseline of what changed (the map's last), as it was the picker's.
const fs = require("fs");
const path = require("path");
const P = require("./testPicker.js");

const STATE = path.join(path.dirname(P.MAP), "testplan.json");
const isCode = (f) => !P.NotCode.test(f) && !f.startsWith(".claude/");

function readState() { return fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : null; }
function writeState(s) { fs.mkdirSync(path.dirname(STATE), { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(s, null, 1)); }
// Code files changed from tree a to the working tree: { file: lines }.
function codeChanged(a, now) {
	const all = P.changedLines(a, now), out = {};
	for (const f in all) if (isCode(f)) out[f] = all[f];
	return out;
}

// ---------- the pieces changed, and the tests that ran each ----------
// [{ what, tests: Set, rule }]: rule set when a test is there by rule (the box itself, the check's own file, the
// browser), not by the map. And quiet: code changed that no test can run (a tool that isn't a check).
function pieces(m, changed) {
	const out = [], quiet = [], seen = new Set(), browser = P.browserOnly();
	const add = (what, tests, rule) => { out.push({ what, tests: new Set(tests), rule }); };
	const ranBy = (key) => Object.keys(m.tests).filter(t => m.tests[t].ran.includes(key));
	const naming = (name) => new RegExp("\\b" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b");
	if ((m.last.failed || []).length) add("failed in the last run", m.last.failed, "failed last run");
	for (const file in changed) {
		const lines = changed[file];
		if (P.Rules[file]) { add(file, P.Rules[file].tests(), P.Rules[file].why); continue; }
		if (browser.has(file) || file.startsWith("style/") || file.startsWith("media/"))
			add(`${file} (the browser loads it; its drawing runs nowhere else)`, Object.keys(m.tests).filter(t => m.tests[t].page), "browser");
		const tool = file.match(/^tools\/([a-zA-Z]+)\.js$/);
		if (tool && P.CHECKS[tool[1]]) { add(file, [ "check:" + tool[1] ], "the check's own file"); continue; }
		if (!file.startsWith("js/") || !file.endsWith(".js")) { if (!browser.has(file) && !file.startsWith("style/") && !file.startsWith("media/")) quiet.push(file); continue; }
		if (!lines.length) { add(`${file} (removed)`, Object.keys(m.tests).filter(t => m.tests[t].ran.some(k => k.startsWith(file + ":"))), null); continue; }
		for (const l of lines) {
			const at = P.placeOf(file, l), id = file + JSON.stringify(at);
			if (at.none || seen.has(id)) continue;
			seen.add(id);
			if (at.box) { add(`the box ${at.box} (${file}:${l})`, [ "box:" + at.box ], "the box itself"); continue; }
			if (at.fn) { add(`${at.fn.slice(3)} (${file}:${l})`, ranBy(at.fn), null); continue; }
			// The module's own body: vox loading runs it; a table's row is read by the functions that name the table. A bare
			// statement (a loop filling a table as it loads) runs in every test that loads the file, and can break each: a
			// tool's own list of modules may lack what it reads (18 Dec 2026: traps.js read ItemKinds, and 13 tools broke
			// that check:load, the boxes' list, didn't). Those are the tests that ran any function of the file.
			const tests = [ "check:load" ];
			if (!at.table) for (const t in m.tests) if (m.tests[t].ran.some(k => k.startsWith(file + ":"))) tests.push(t);
			if (at.table) {
				const re = naming(at.table), reads = new Map();
				const mentions = (k) => {
					if (!reads.has(k)) { const f = k.slice(0, k.indexOf(":")), t = P.textOf(f, k); reads.set(k, t !== null && re.test(t)); }
					return reads.get(k);
				};
				for (const t in m.tests) if (m.tests[t].ran.some(mentions)) tests.push(t);
			}
			add(`${at.table || "a module's body"} (${file}:${l}, runs as vox loads${at.table ? "; and the tests running a function that names it" : ""})`, tests, null);
		}
	}
	return { out, quiet };
}
const msOf = (m, t) => (m.tests[t] || {}).ms || 0;
const secs = (ms) => (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + " s";

function candidates() {
	const m = P.readMap(), now = P.treeNow(), changed = codeChanged(m.last.tree, now);
	const { out, quiet } = pieces(m, changed);
	console.log(`Code changed since the last test run (${m.last.at}): ${Object.keys(changed).join(", ") || "none"}`);
	out.forEach((p, i) => {
		const list = [...p.tests].sort((a, b) => msOf(m, a) - msOf(m, b));
		const shown = list.slice(0, 6).map(t => `${t} (${secs(msOf(m, t))})`).join(", ");
		console.log(`  ${i + 1}. ${p.what}${p.rule ? ` [${p.rule}]` : ""}: ${list.length ? `${list.length} test${list.length > 1 ? "s" : ""}: ${shown}${list.length > 6 ? ", …" : ""}` : "NO TEST RUNS IT"}`);
	});
	if (quiet.length) console.log(`  Code no test runs: ${quiet.join(", ")}`);
	return { m, now, out, quiet };
}

function plan(args) {
	const wi = args.indexOf("--why");
	if (wi < 0 || !args[wi + 1] || !args[wi + 1].trim()) throw new Error('tests.js plan: no --why "…": say what each test can catch (or, for none, why none)');
	const ai = args.indexOf("--asked");
	if (ai >= 0 && (!args[ai + 1] || !args[ai + 1].trim())) throw new Error('tests.js plan: --asked with no words: quote what Ken asked ("run the six checks")');
	const asked = ai >= 0 ? args[ai + 1] : null;
	const why = args[wi + 1], tests = args.filter((a, i) => i != wi && i != wi + 1 && (ai < 0 || (i != ai && i != ai + 1)));
	if (!tests.length) throw new Error('tests.js plan: no tests named: name them (as candidates does), or `plan none --why "…"`');
	const m = P.readMap(), now = P.treeNow(), changed = codeChanged(m.last.tree, now);
	const { out, quiet } = pieces(m, changed);
	if (tests.length == 1 && tests[0] == "none") {
		writeState({ tree: now, at: new Date().toISOString(), tests: [], none: true, why, state: "none" });
		console.log(`plan: no tests, because: ${why}`);
		if (out.length) console.log(`Untested, changed: ${out.map(p => p.what).join("; ")}`);
		return;
	}
	if (tests.includes("none")) throw new Error("tests.js plan: none with tests besides: one or the other");
	const can = new Set(out.flatMap(p => [...p.tests]));
	const bad = [];
	for (const t of tests) {
		if (!/^(box|check):/.test(t)) bad.push(`${t}: not a test's name (box:<name>, check:<name>)`);
		else if (!m.tests[t] && !(t.startsWith("check:") && P.CHECKS[t.slice(6)]) && !can.has(t)) bad.push(`${t}: no such test in the map (${P.MAP}; tools/testPicker.js --build makes it)`);
		else if (!can.has(t) && !asked) bad.push(`${t}: can't fail by this change: it ran none of what changed (candidates lists what can)`);
	}
	if (bad.length) throw new Error(`tests.js plan: refused:\n  ${bad.join("\n  ")}`);
	const missed = out.filter(p => !tests.some(t => p.tests.has(t)));
	writeState({ tree: now, at: new Date().toISOString(), tests, none: false, why: asked ? `${why} (Ken asked: "${asked}")` : why, state: "planned" });
	const ms = tests.reduce((a, t) => a + msOf(m, t), 0);
	console.log(`plan: ${tests.join(", ")} (about ${secs(ms)}${ms > 120000 ? ": run it in the background" : ""})\nwhy: ${why}`);
	if (missed.length) console.log(`NO PLANNED TEST RUNS these, changed:\n  ${missed.map(p => p.what + (p.tests.size ? "" : " (no test runs it at all)")).join("\n  ")}`);
	if (quiet.length) console.log(`Code no test runs: ${quiet.join(", ")}`);
}

// Is the plan current: vox's code as it was when the plan was made?
const current = (s, now) => s && Object.keys(codeChanged(s.tree, now)).length == 0;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { if (e.code == "ESRCH") return false; throw e; } };

// The run's whole output, kept (each run's in place of the last): a failure is read there, not run again to see it.
const LOG = path.join(path.dirname(P.MAP), "testrun.log");
function run() {
	if (process.env.VOX_TESTS_RUN != "inner") {
		const { spawn } = require("child_process");
		const log = fs.openSync(LOG, "w");
		const child = spawn(process.execPath, [ __filename, "run" ], { cwd: P.VOX, env: { ...process.env, VOX_TESTS_RUN: "inner" }, stdio: [ "ignore", "pipe", "pipe" ] });
		const both = (to) => (d) => { to.write(d); fs.writeSync(log, d); };
		child.stdout.on("data", both(process.stdout));
		child.stderr.on("data", both(process.stderr));
		child.on("close", (code) => { fs.closeSync(log); console.log(`(the whole run's output: ${LOG})`); process.exitCode = code; });
		return;
	}
	const s = readState(), now = P.treeNow();
	if (!s || s.state == "none") throw new Error('tests.js run: no plan to run: `node tools/tests.js plan <tests> --why "…"` first');
	if (!current(s, now)) throw new Error(`tests.js run: vox's code changed since the plan (${s.at}): ${Object.keys(codeChanged(s.tree, now)).join(", ")}: plan again`);
	if (s.state == "running" && alive(s.pid)) throw new Error(`tests.js run: it's running already (pid ${s.pid})`);
	if (s.state == "ran") throw new Error(`tests.js run: this plan ran (${s.ranAt}: ${s.result}); a plan runs once: change the code, or plan again`);
	Object.assign(s, { state: "running", pid: process.pid, startedAt: new Date().toISOString() });
	writeState(s);
	const m = P.readMap();
	console.log(`running: ${s.tests.join(", ")}\nwhy: ${s.why}\n`);
	let failed;
	try { failed = P.runTests(m, s.tests, false); }
	catch (e) { Object.assign(s, { state: "planned", pid: null, result: "the run broke: " + e.message }); writeState(s); throw e; }
	// What failed before and didn't run now is still failing, as far as anyone knows: kept, to be named again.
	const before = (m.last.failed || []).filter(t => !s.tests.includes(t));
	m.last = { tree: now, at: new Date().toISOString(), failed: failed.concat(before) };
	P.save(m);
	const result = `${s.tests.length - failed.length} of ${s.tests.length} passed${failed.length ? "; FAILED: " + failed.join(", ") : ""}`;
	Object.assign(s, { state: "ran", pid: null, ranAt: m.last.at, result });
	writeState(s);
	console.log(`\n${result}`);
	process.exitCode = failed.length ? 1 : 0;
}

function status() {
	const s = readState(), m = P.readMap();
	console.log(`last run: ${m.last.at}${(m.last.failed || []).length ? ", failed: " + m.last.failed.join(", ") : ", all passed"}`);
	if (!s) { console.log("no plan"); return; }
	const now = P.treeNow();
	console.log(`plan (${s.at}, ${current(s, now) ? "current" : "STALE: code changed since"}): ${s.none ? "none" : s.tests.join(", ")}; ${s.state}${s.result ? ": " + s.result : ""}\nwhy: ${s.why}`);
}

// ---------- the hooks ----------
const stdin = () => JSON.parse(fs.readFileSync(0, "utf8"));
// What runs a test: a check tool or the boxes' runner run by node (or required by a script), the picker's runs, Ocular.
const TestTools = [ "box", "layout", "blulayout", "climb", "mine", "classical", "formations", "community", "town", "massive", "pit", "region", "hall", "story", "districts", "walk", "samehash", "sameBlocks", "carvehash", "memory", "autoplay", "ocular", "drive" ];
// A tool's mode that writes, testing nothing; and this file itself (a plan's why names the tests it plans).
const Allowed = [ /\bcommunity\.js\s+--contract\b/, /^\s*node\s+\S*\btests\.js\s/ ];
// A heredoc's text is data (a doc written, a script for python), unless node reads it: then it's code node runs.
const dropHeredocs = (cmd) => cmd.replace(/^([^\n]*)<<-?\s*(['"]?)(\w+)\2([^\n]*)\n[\s\S]*?\n\3(?=\n|$)/gm, (all, before, q, tag, after) => /\bnode\b/.test(before + after) ? all : before + after);
function runsATest(cmd) {
	for (const seg of dropHeredocs(cmd).split(/&&|\|\||[;|\n&]/)) {
		if (Allowed.some(r => r.test(seg))) continue;
		const tool = new RegExp(`(?:^|[\\s/'"])(?:${TestTools.join("|")})\\.js\\b`);
		if (/\bnode\b/.test(seg) && tool.test(seg)) return seg.trim();
		if (new RegExp(`require\\([^)]*\\b(?:${TestTools.join("|")})(?:\\.js)?['"]`).test(seg)) return seg.trim();
		if (/\bnode\b.*\btestPicker\.js\b.*--(run|build)\b/.test(seg) || /^\s*(?:(?:ba)?sh\s+)?\S*bgtest\.sh\b/.test(seg)) return seg.trim();
		if (/^\s*(?:\w+=\S*\s+)*runOcular\b(?!\s+(stop|status)\b)/.test(seg)) return seg.trim();
	}
	return null;
}
function gate() {
	const h = stdin(), cmd = (h.tool_input || {}).command;
	if (typeof cmd != "string") throw new Error("tests.js gate: the hook's input has no tool_input.command");
	const seg = runsATest(cmd);
	if (!seg) return;
	console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny",
		permissionDecisionReason: `vox's tests run only as planned (Ken, 18 Dec 2026, g1): \`${seg.slice(0, 120)}\` runs a test. Name the tests: node tools/tests.js candidates; node tools/tests.js plan <tests> --why "…"; node tools/tests.js run.` } }));
}
function remind() {
	const h = stdin(), f = (h.tool_input || {}).file_path;
	if (typeof f != "string") throw new Error("tests.js remind: the hook's input has no tool_input.file_path");
	const rel = path.relative(fs.realpathSync(P.VOX), fs.existsSync(f) ? fs.realpathSync(f) : f);
	if (rel.startsWith("..") || path.isAbsolute(rel) || !isCode(rel)) return;
	console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse",
		additionalContext: `vox's code changed (${rel}): before this turn ends, plan its tests: node tools/tests.js candidates, then plan <tests> --why "what each can catch" (or plan none --why); the plan then runs.` } }));
}
function stop() {
	stdin();
	const s = readState(), m = P.readMap(), now = P.treeNow();
	const block = (reason) => console.log(JSON.stringify({ decision: "block", reason }));
	if (s && s.state == "running" && s.pid && alive(s.pid)) return;	// running in the background: its end brings the results
	if (s && s.state == "running") return block(`tests.js: the run of ${s.tests.join(", ")} (pid ${s.pid}) died without finishing: run it again (node tools/tests.js run) and say why it died.`);
	if (Object.keys(codeChanged(m.last.tree, now)).length == 0) return;
	if (!current(s, now)) return block(`vox's code changed since the last test run, and no current plan says what tests it needs${s ? ` (the last plan, ${s.at}, is stale)` : ""}: node tools/tests.js candidates, then node tools/tests.js plan <tests> --why "what each can catch" (or plan none --why "…"); then run it.`);
	if (s.state == "planned") {
		const ms = s.tests.reduce((a, t) => a + msOf(m, t), 0);
		return block(`The test plan (${s.tests.join(", ")}, about ${secs(ms)}) isn't run: node tools/tests.js run${ms > 120000 ? ", in the background (run_in_background); its end brings the results" : ""}, then report the results.`);
	}
	// "ran" or "none": the turn may end.
}

const [ cmd, ...rest ] = process.argv.slice(2);
const Commands = { candidates, plan: () => plan(rest), run, status, gate, remind, stop };
if (!Commands[cmd]) throw new Error(`tests.js: "${cmd}"? candidates, plan, run, status (and the hooks: gate, remind, stop)`);
// A hook's own failure blocks (exit 2, its message to Claude), loudly: a gate that broke must not let tests through.
if ([ "gate", "remind", "stop" ].includes(cmd)) {
	try { Commands[cmd](); }
	catch (e) { process.stderr.write(`tests.js ${cmd} broke: ${e.stack}\n`); process.exit(2); }
}
else Commands[cmd]();
