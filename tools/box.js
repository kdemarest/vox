#!/usr/bin/env node
// Runs a Test Box (js/box.js, js/boxes.js) in one command (Ken, 2 Dec 2026: "an entire test might
// be one json sequence ... in a single command"; "iteration speed in game development is
// everything"). It prints the box's report: the log, what failed, any errors.
//
// A box runs here, in Node: vox's own modules, with linkedom's DOM for what the pack and HUD build (no GL:
// nothing is drawn), in well under a second of game work. One that needs the browser (page: true), one run
// alone with shots to take (or with --shots), or one with --page, runs in a real browser: it serves vox (tools/serve.sh, left running) and loads
// /dev/index.html?box=<box>&fast=1 (the working files, not the published game: tools/serve.py) in Ocular's hidden page "vox-box" (through Ocular's bridge, as lens/drive.js; it stays open for
// the next run, until Ocular's idle time closes it). The page sends its shots to vox's server (POST /shot/); they go
// to $TMPDIR/vox-box/<box>-<shot>.jpg, and, for a box run alone, side by side, made small, to /sdcard/Download/preview.png.
//
//   node tools/box.js <name> [--page]   a box of TestBoxes (js/boxes.js); <name>@<n>: with its chances seeded n
//   node tools/box.js <a>,<b>,<c>       several, vox loaded once (only what a change needs: Ken, 18 Dec 2026)
//   node tools/box.js '<json>' [--page] a box written out (js/box.js says what it holds)
//   node tools/box.js --all             every box, each where it runs: Node's in a child process while Ocular's run
//   node tools/box.js --all --node      only the boxes that run in Node (seconds)
//   node tools/box.js --all --pages     only the boxes that run in Ocular
//   --shots / --no-shots                take the boxes' shots (in Ocular), or skip them (in Node); by default only
//                                       a box run alone takes them (Ken, 18 Dec 2026, d1: in a run of many, no one
//                                       looks at them). A box that needs the browser (page: true, js/box.js) always
//                                       runs in Ocular, its shots taken.
//   --workers=<n>                       Ocular's boxes on n hidden pages at once (default 3; VOX_BOX_WORKERS):
//                                       each page is a WebView with its GL, a few hundred MB, so the phone's
//                                       memory, not its cores, sets how many (Ken, 18 Dec 2026, n2). The
//                                       pages past the first (vox-box-w2...) are closed when the run ends.
//   node tools/box.js --list            the boxes' names
//   --cover=<file>                      record which of vox's functions each box run in Node ran (V8's precise
//                                       coverage), one JSON line a box, for the test picker (tools/testPicker.js)
//   --in-node                           every box in Node, those that need the browser too (their shots skipped,
//                                       their drawing unchecked): only for the picker's map of what each box runs
//
// Exits 0 if every box run passed, 1 if any failed or broke.
const fs = require("fs");
const path = require("path");
const voxload = require("./voxload.js");
// The box's report, by Node's console.log: vox's modules get a quiet console (loadVox).
const print = console.log.bind(console);
const { execFileSync, execFile } = require("child_process");
const execAsync = require("util").promisify(execFile);

const VOX = path.join(__dirname, "..");
const PORT = process.env.PORT || "8093";
// Each worker its own hidden page, so parallel runs never drive one page together (Ken, 2 Dec 2026,
// b1: "own page per worker"): VOX_BOX_PAGE names it (vox-box-<worker>); unset, the shared "vox-box".
const PAGE = process.env.VOX_BOX_PAGE || "vox-box";
if (!/^vox-box(-[a-z0-9-]+)?$/.test(PAGE)) throw new Error(`box: VOX_BOX_PAGE must be vox-box or vox-box-<lowercase name>, not "${PAGE}"`);
const OUT = path.join(process.env.TMPDIR || "/tmp", "vox-box");
const PREVIEW = "/sdcard/Download/preview.png";
const TOOLS = path.join(process.env.HOME, ".local/share/devenv-tools/node_modules");
// The modules a box needs, in index.html's order (none that need GL to load).
const MODULES = ["utilities", "time", "perf", "madeLooks", "dataPieces", "classical", "formations", "oilLights", "dataBlocks", "itemKinds", "map2d", "map3d", "voxelLight", "world", "clock", "sun", "helpers", "render", "body", "story", "depths", "updates", "purposes", "tables", "room", "planner", "roomDistricts", "dress", "carve", "gates", "atlas", "decor", "frost", "cast", "rift", "river", "bluLayout", "hall", "pit", "townVenues", "town", "community", "overview", "floorPaint", "verbContract", "tactics", "verbs", "activities", "happenings", "play", "quests", "entities", "combat", "commands", "fire", "gas", "blockIndex", "traps", "settle", "areas", "notes", "compose", "spaceKinds", "finish", "organizers", "massive", "cavern", "organizeTown", "standingRoom", "organizeMassive", "organizeMine", "organizeRegion", "organizePlaceholder", "box", "boxes", "sights"];

const args = process.argv.slice(2);
const workersArg = args.find(a => a.startsWith("--workers="));
const WORKERS = Number(workersArg ? workersArg.slice(10) : process.env.VOX_BOX_WORKERS || 3);	// 3: see the usage above
if (!(Number.isInteger(WORKERS) && WORKERS >= 1 && WORKERS <= 6)) throw new Error(`box: --workers must be a whole number 1 to 6, not "${workersArg || process.env.VOX_BOX_WORKERS}"`);
const forcePage = args.includes("--page");
const inNode = args.includes("--in-node");
const coverArg = args.find(a => a.startsWith("--cover="));
const COVER = coverArg ? coverArg.slice(8) : null;
if (inNode && forcePage) throw new Error("box: --in-node and --page ask for opposite things");

// The coverage of vox's functions (--cover): V8's precise coverage, call counts by function, through Node's inspector
// in this process (each box's alone: taken after each box, which starts the counts again).
let coverSession = null;
const coverPost = (method, params) => new Promise((resolve, reject) => coverSession.post(method, params || {}, (e, r) => e ? reject(e) : resolve(r)));
async function coverStart() {
    const inspector = require("inspector");
    coverSession = new inspector.Session();
    coverSession.connect();
    await coverPost("Profiler.enable");
    await coverPost("Profiler.startPreciseCoverage", { callCount: true, detailed: false });
}
// The functions run since the last take, in vox's js/ files: { file: [ [start, end] ] } (offsets in the file's text).
const JS = path.join(VOX, "js") + path.sep;
async function coverTake() {
    const { result } = await coverPost("Profiler.takePreciseCoverage");
    const out = {};
    for (const sc of result) {
        const file = sc.url.replace(/^file:\/\//, "");
        if (!file.startsWith(JS)) continue;
        const ran = sc.functions.filter(f => f.ranges[0].count > 0).map(f => [f.ranges[0].startOffset, f.ranges[0].endOffset]);
        if (ran.length) out[path.basename(file)] = ran;
    }
    return out;
}

if (args.some(a => a.startsWith("--gen="))) throw new Error("box.js: --gen was retired with the old composition (M7, 9 Dec 2026): every box is composed (js/compose.js)");
const arg = args.find(a => !a.startsWith("--"));
if (!arg && !args.includes("--all") && !args.includes("--list")) { console.error("usage: node tools/box.js <name> | '<json>' [--page] | --all | --list"); process.exit(1); }

// vox's modules in Node (tools/voxload.js), with linkedom's document.
function loadVox() {
    let linkedom;
    try { linkedom = require(path.join(TOOLS, "linkedom")); }
    catch (e) { throw new Error(`box: no linkedom in ${TOOLS}: run setup.sh (it installs dev/tools/package.json there)`); }
    const body = '<div id="voxErrors"></div>';
    const { document, window: dom } = linkedom.parseHTML('<!doctype html><html><body>' + body + '</body></html>');
    // Each box's Play builds its HUD into the page (#playHud, #playHand...) and finds it by id, so with --all a box
    // left the last one's in place found the first box's hand, and its gestures reached that box's Play as well.
    // Each box starts on a page of its own, as it would in the browser.
    freshPage = () => { document.body.innerHTML = body; };
    // A canvas draws nothing here: the pack's sprites (js/play.js) are drawn onto one, never seen.
    const canvas = Object.getPrototypeOf(document.createElement("canvas"));
    canvas.getContext = () => ({ fillRect() {}, clearRect() {}, drawImage() {}, set fillStyle(v) {} });
    canvas.toDataURL = () => "data:,";
    // An animation (the HUD's notices, sounds, flights) is over as soon as it starts: no time passes for the DOM here.
    Object.getPrototypeOf(Object.getPrototypeOf(canvas)).animate = () => ({ set onfinish(f) { f(); }, cancel() {}, finished: Promise.resolve() });
    // The modules' console.log (the world lit in so many ms, the box's own report again) is the page's, not wanted here;
    // the box's own report goes out by print, Node's console.log taken before vox replaces console.
    const quiet = Object.assign(Object.create(console), { log() {} });
    // window's events are linkedom's window's, so a gesture heard on window (the hand's tap, a drag let go) plays in Node too.
    const events = { addEventListener: dom.addEventListener.bind(dom), removeEventListener: dom.removeEventListener.bind(dom), dispatchEvent: dom.dispatchEvent.bind(dom) };
    // location: the page's query, which the pack's dropdown of dungeons reads (js/overview.js, looksElement); none here.
    // vox runs in Node's own global (tools/voxload.js: a vm context of its own made every global lookup slow).
    return voxload(MODULES.map(m => m + ".js"), { console: quiet, document, navigator: { platform: "node" },
        location: { search: "" }, voxShowError: (msg) => { throw new Error(msg); }, ...events });
}

// A box in Node: the game as index.html makes it for a box, with no renderer (nothing drawn).
let freshPage = null;	// loadVox's: the page as it was before any box
async function runNode(vox, spec) {
    freshPage();
    const world = new vox.World();
    const carving = vox.TestBox.carve(world, spec);
    const player = {};
    player.body = new vox.Body(player);
    player.body.setWorld(world);
    player.body.collide = true;
    const render = {};	// no renderer: Play and Entities hook their draws onto it, never called
    const play = new vox.Play(render, world, player.body, carving, new vox.GameMenu());
    new vox.Combat(render, play, player.body);	// the fight (js/combat.js), as index.html makes it
    const entities = new vox.Entities(render, world, carving, player.body, play);
    const traps = new vox.Traps(world, player.body, entities, play);
    // The game a step plays: its world, carving, entities and traps kept current by the areas (js/areas.js), as index.html's.
    const game = { world, carving, player, play, entities, traps, render, canvas: null, draw: null };
    game.step = () => { vox.GameTime.tick(); game.play.frame(); player.body.update(); if (game.entities) game.entities.frame(); game.traps.frame(); game.areas.settleFrame(); game.areas.stepPrevious(); };	// index.html, stepGame
    // Nothing is drawn here, so the page's extras for a new area (flames, specks) and its showing of one are nothing.
    // A town's magic sun, as index.html makes it (a box in a town; js/sun.js, js/play.js sunsArrive).
    const sun = play.sunsArrive(spec.area || null);
    new vox.Areas(game, { entities: true, extras: () => {}, show: () => {} }).adopt(spec.area || null, { world, carving, entities, traps, sun });
    const box = new vox.TestBox(spec, game);
    try { return await box.run(true); }
    catch (e) { return box.report; }	// the report says the error
}

// Ocular and vox's server, started once before any page box runs (each quick if already running).
let started = false;
function startPages() {
    if (started) return;
    execFileSync("bash", [path.join(VOX, "tools", "serve.sh")], { env: { ...process.env, PORT }, stdio: ["ignore", "ignore", "inherit"] });
    execFileSync("runOcular", { stdio: "ignore" });
    started = true;
}

// Ocular's bridge, asked directly (not a node lens/drive.js each time, a second or so: Ken, 18 Dec 2026, p3). A fetch
// the bridge drops (--all, 8 Dec 2026: "TypeError: fetch failed" a few minutes in) says why on stderr and is tried again,
// Ocular started again if it went, twice at most; a third failure throws with its cause.
const TOKEN = () => fs.readFileSync(path.join(process.env.HOME, ".local/share/ocular/token"), "utf8").trim();
async function bridge(method, route, body, page, tries = 0) {
    let res;
    try { res = await fetch("http://127.0.0.1:8078" + route, { method, headers: { "Content-Type": "application/json", "X-Lens-Token": TOKEN() }, ...(body ? { body: JSON.stringify(body) } : {}) }); }
    catch (e) {
        const why = `${e.message}${e.cause ? " (" + (e.cause.code || "") + " " + (e.cause.message || e.cause) + ")" : ""}`;
        if (tries >= 2) throw new Error(`box: Ocular's bridge (127.0.0.1:8078) for page ${page}: ${why}, three times`);
        console.error(`box: Ocular's bridge for page ${page}: ${why}; trying again`);
        await new Promise(r => setTimeout(r, 1000));
        await execAsync("runOcular");
        return bridge(method, route, body, page, tries + 1);
    }
    const data = await res.json();
    // A hidden page can go away under a call (Ocular, 18 Dec 2026: an open on vox-box-w2 that loaded all the same); Ocular
    // says to call again, and the page reopens where it was. Every call here is safe twice: an open loads the box afresh.
    if (data && data.error && /went away before the tool finished/.test(data.error) && tries < 2) {
        console.error(`box: Ocular's page ${page} went away under ${route}; calling again`);
        return bridge(method, route, body, page, tries + 1);
    }
    if (data && data.error) throw new Error(`box: Ocular's page ${page}: ${data.error}`);
    return data;
}
let shotRuns = 0;	// each page run's own prefix for its shots' files (index.html, &shots=)
const SHOTS = path.join(process.env.TMPDIR || "/tmp", "vox-shots");	// where vox's server saves them (tools/serve.py, POST /shot/)

// A box in Ocular's hidden page PAGE (a worker's own, with --all: pageOf): the report, its shots saved to OUT, and
// side by side in PREVIEW when asked (preview). Asynchronous throughout, so several workers' pages run at once.
async function runPage(spec, raw, PAGE, preview) {
    const js = async (code) => {
        const data = await bridge("POST", "/api/tool", { name: "browser_js", args: { code }, page: PAGE }, PAGE);
        return JSON.parse(data.text.replace(/^\[background page [a-z0-9-]+\]\n/, "").replace(/\n\[Downloaded since the last tool: .*\]$/, ""));
    };
    startPages();
    // This page's errors are those after now (the console is the bridge's, every page's: clearing it would clear
    // another worker's too). An entry past the last has no entries, only where the next will be.
    const cursor = (await bridge("GET", "/api/console?since=1000000000", null, PAGE)).next;
    const prefix = `vb${process.pid}-${++shotRuns}`;
    await bridge("POST", "/api/tool", { name: "browser_open", args: { url: `http://localhost:${PORT}/dev/index.html?box=${encodeURIComponent(raw)}&fast=1&shots=${prefix}` }, page: PAGE }, PAGE);
    let state;
    for (let i = 0; i < 600 && !state; i++) {
        state = await js("window.boxReport ? 'done' : ( (document.getElementById('voxErrors') || {}).textContent || '' ).slice( 0, 6000 )");	// the bridge cuts answers at 20000 characters
        if (!state) await new Promise(r => setTimeout(r, 100));
    }
    const logged = await bridge("GET", `/api/console?since=${cursor}&level=error`, null, PAGE);
    const errors = logged.entries.filter(e => e.page === PAGE).map(e => `${e.seq} ${new Date(e.at).toTimeString().slice(0, 8)} ${e.level}: ${e.text}${e.source ? ` (${e.source.replace(/^https?:\/\/[^/]+/, "")}:${e.line})` : ""}`).join("\n");
    if (state !== "done") return { box: spec.name, ok: false, log: [], failed: [], error: `no report${state ? ": " + state : " within 60 s"}${errors ? "\n" + errors : ""}`, t: 0, ms: 0 };
    // The report in pieces: the bridge cuts an answer at 20000 characters (a long box's log). Its shots are files' names.
    await js("(window.boxReportText = JSON.stringify(boxReport), 0)");
    const reportLength = await js("boxReportText.length");
    let text = "";
    for (let i = 0; i < reportLength; i += 8000) text += await js(`boxReportText.slice(${i}, ${i + 8000})`);	// 8000: its quotes come back escaped, near twice as long
    const r = JSON.parse(text);
    fs.mkdirSync(OUT, { recursive: true });
    const files = [];
    for (const [shot, sent] of Object.entries(r.shots)) {
        const file = path.join(OUT, `${spec.name}-${shot}.jpg`);
        fs.renameSync(path.join(SHOTS, sent), file);	// a loud error if the server didn't save it (the page waited for every send)
        files.push(file);
    }
    r.shots = Object.keys(r.shots);
    // Side by side, each made small first (18 full shots took 13.5 s: Ken, 18 Dec 2026, p1), only for a box run alone.
    if (files.length && preview) {
        execFileSync("magick", [...files.flatMap(f => ["(", f, "-resize", "400x", ")"]), "+append", PREVIEW]);
        r.log.push(`shots: ${files.join(", ")}; side by side in ${PREVIEW}`);
    }
    else if (files.length) r.log.push(`shots: ${files.join(", ")}`);
    if (errors) r.error = (r.error ? r.error + "\n" : "") + "page errors:\n" + errors;
    return r;
}

// Worker w's page (0-based): the first is PAGE itself, kept open between runs; the rest PAGE-w2, -w3...
// Node's boxes in a run of many: in this many child processes at once (VOX_BOX_NODE_WORKERS; 3: each holds vox, a few
// hundred MB, and the phone has 8 cores; 18 Dec 2026, the 176 Node boxes took 92 s in one).
const NODE_WORKERS = Number(process.env.VOX_BOX_NODE_WORKERS || 3);
if (!(Number.isInteger(NODE_WORKERS) && NODE_WORKERS >= 1 && NODE_WORKERS <= 8)) throw new Error(`box: VOX_BOX_NODE_WORKERS must be a whole number 1 to 8, not "${process.env.VOX_BOX_NODE_WORKERS}"`);
const pageOf = (w) => w == 0 ? PAGE : `${PAGE}-w${w + 1}`;

(async () => {
    const t0 = Date.now();
    if (COVER) { await coverStart(); fs.writeFileSync(COVER, ""); }
    const vox = loadVox();
    if (COVER) await coverTake();	// loading vox: every box's alike, not any one box's (the picker treats load-time code by its own rule)
    const loaded = Date.now() - t0;
    if (args.includes("--list")) { print(Object.keys(vox.TestBoxes).join("\n")); return; }
    const all = args.includes("--all");
    const raws = all ? Object.keys(vox.TestBoxes) : arg.trim().startsWith("{") ? [arg] : arg.split(",");
    // Where each runs (d1): in Ocular if it needs the browser (page), is made to (--page), or takes shots; in Node
    // otherwise, its shots skipped.
    const shots = !args.includes("--no-shots") && (args.includes("--shots") || (!all && raws.length == 1));
    const specs = raws.map(raw => {
        const spec = vox.TestBox.spec(raw), shotSteps = (spec.steps || []).filter(s => s.shot).length;
        const onPage = !inNode && (forcePage || !!spec.page || (shots && shotSteps > 0));
        return { raw, spec: onPage || !shotSteps ? spec : Object.assign({}, spec, { steps: spec.steps.filter(s => !s.shot) }), onPage, skipped: onPage ? 0 : shotSteps };
    });
    const runs = specs.filter(b => !all || !(args.includes("--node") && b.onPage) && !(args.includes("--pages") && !b.onPage));
    const alone = runs.length == 1 && !args.includes("--child");
    let ok = true, n = 0, passes = 0;
    const report = (b, r, t1) => {
        if (b.skipped) r.log.push(`${b.skipped} shot${b.skipped > 1 ? "s" : ""} skipped in Node: run it alone, or with --shots, to take them`);
        if (alone) print(r.log.join("\n"));
        else if (!r.ok || r.error) print(r.log.slice(-8).join("\n"));
        if (r.error) print("error: " + r.error);
        const passed = r.ok && !r.error;
        ok = ok && passed;
        n++; if (passed) passes++;
        print(`box ${b.spec.name}: ${passed ? "passed" : "FAILED"}${r.failed.length ? " (" + r.failed.join("; ") + ")" : ""}, ${b.onPage ? "in Ocular" : "in Node"}, ${r.t.toFixed(1)} s of game in ${r.ms} ms; ${((Date.now() - t1) / 1000).toFixed(1)} s`);
    };
    // Ocular's on WORKERS pages at once, each worker taking the next box as it's free; Node's meanwhile (d2), one by
    // one (one DOM: runNode gives each a fresh page), in a child process when there are both, as a Node box's work
    // would hold up the workers' calls here. The child prints its boxes' lines as they come, and its tally last.
    const nodes = runs.filter(b => !b.onPage), queue = runs.filter(b => b.onPage), workers = Math.min(WORKERS, queue.length);
    // Many Node boxes are shared round among NODE_WORKERS children (box i to child i mod their number, so slow and quick mix).
    const children = nodes.length && (queue.length || nodes.length > 10) && !args.includes("--child") ? Math.max(1, Math.min(NODE_WORKERS, Math.ceil(nodes.length / 10))) : 0;
    const childRun = (part) => new Promise((resolve, reject) => {
            const c = require("child_process").spawn(process.execPath, [__filename, part.map(b => b.raw).join(","), "--no-shots", "--child", ...(COVER ? [`--cover=${COVER}.${part[0].raw.replace(/[^a-z0-9-]/gi, "_")}`] : []), ...(inNode ? ["--in-node"] : [])], { stdio: ["ignore", "pipe", "inherit"] });
            let tally = null, rest = "";
            c.stdout.on("data", (d) => {
                const lines = (rest + d).split("\n");
                rest = lines.pop();
                for (const l of lines) { const m = l.match(/^(\d+) of (\d+) passed;/); if (m) tally = m; else print(l); }
            });
            c.on("error", reject);
            c.on("close", (code) => {
                if (rest) print(rest);
                if (COVER) { const f = `${COVER}.${part[0].raw.replace(/[^a-z0-9-]/gi, "_")}`; fs.appendFileSync(COVER, fs.readFileSync(f, "utf8")); fs.unlinkSync(f); }	// the child's lines into the run's file
                if (!tally) { reject(new Error(`box: the Node boxes' child process ended (${code}) without its tally`)); return; }
                passes += +tally[1]; n += +tally[2]; ok = ok && code === 0;
                resolve();
            });
        });
    const child = children ? Promise.all(Array.from({ length: children }, (_, k) => childRun(nodes.filter((b, i) => i % children == k)))) : null;
    if (!children) for (const b of nodes) {
        const t1 = Date.now();
        const r = await runNode(vox, b.spec);
        if (COVER) fs.appendFileSync(COVER, JSON.stringify({ test: "box:" + b.spec.name, page: !!b.spec.page, ms: Date.now() - t1, passed: r.ok && !r.error, ran: await coverTake() }) + "\n");
        report(b, r, t1);
    }
    await Promise.all(Array.from({ length: workers }, async (_, w) => {
        for (let b; (b = queue.shift());) { const t1 = Date.now(); report(b, await runPage(b.spec, b.raw, pageOf(w), alone), t1); }
    }));
    if (child) await child;
    for (let w = 1; w < workers; w++) await execAsync("runOcular", ["stop", pageOf(w)]);	// their memory back; the first stays (CLAUDE.md, vox-box)
    print(`${passes} of ${n} passed; ${((Date.now() - t0) / 1000).toFixed(1)} s in all (${(loaded / 1000).toFixed(1)} s loading vox${workers > 1 ? `, ${workers} pages` : ""})`);
    process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e.stack || String(e)); process.exit(1); });
