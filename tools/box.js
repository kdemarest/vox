#!/usr/bin/env node
// Runs a Test Box (js/box.js, js/boxes.js) in one command (Ken, 2 Dec 2026: "an entire test might
// be one json sequence ... in a single command"; "iteration speed in game development is
// everything"). It prints the box's report: the log, what failed, any errors.
//
// A box with no shots runs here, in Node: vox's own modules, with linkedom's DOM for what the pack
// and HUD build (no GL: nothing is drawn), in well under a second of game work. A box with a shot,
// or with --page, runs in a real browser: it serves vox (tools/serve.sh, left running) and loads
// /dev/index.html?box=<box>&fast=1 (the working files, not the published game: tools/serve.py) in Ocular's hidden page "vox-box" (lens/drive.js; it stays open for
// the next run, until Ocular's idle time closes it). Shots go to /sdcard/Download/preview.png side
// by side, and each to $TMPDIR/vox-box/<box>-<shot>.jpg.
//
//   node tools/box.js <name> [--page]   a box of TestBoxes (js/boxes.js); <name>@<n>: with its chances seeded n
//   node tools/box.js '<json>' [--page] a box written out (js/box.js says what it holds)
//   node tools/box.js --all             every box, each where it runs
//   node tools/box.js --list            the boxes' names
//
// Exits 0 if every box run passed, 1 if any failed or broke.
const fs = require("fs");
const path = require("path");
const voxload = require("./voxload.js");
// The box's report, by Node's console.log: vox's modules get a quiet console (loadVox).
const print = console.log.bind(console);
const { execFileSync } = require("child_process");

const VOX = path.join(__dirname, "..");
const DRIVE = path.join(VOX, "..", "lens", "drive.js");
const PORT = process.env.PORT || "8093";
// Each worker its own hidden page, so parallel runs never drive one page together (Ken, 2 Dec 2026,
// b1: "own page per worker"): VOX_BOX_PAGE names it (vox-box-<worker>); unset, the shared "vox-box".
const PAGE = process.env.VOX_BOX_PAGE || "vox-box";
if (!/^vox-box(-[a-z0-9-]+)?$/.test(PAGE)) throw new Error(`box: VOX_BOX_PAGE must be vox-box or vox-box-<lowercase name>, not "${PAGE}"`);
const OUT = path.join(process.env.TMPDIR || "/tmp", "vox-box");
const PREVIEW = "/sdcard/Download/preview.png";
const TOOLS = path.join(process.env.HOME, ".local/share/devenv-tools/node_modules");
// The modules a box needs, in index.html's order (none that need GL to load).
const MODULES = ["utilities", "time", "perf", "dataPieces", "classical", "formations", "oilLights", "dataBlocks", "map2d", "map3d", "voxelLight", "world", "clock", "sun", "helpers", "render", "body", "story", "depths", "updates", "purposes", "tables", "room", "planner", "roomDistricts", "dress", "carve", "gates", "decor", "frost", "cast", "rift", "river", "bluLayout", "hall", "townVenues", "town", "overview", "floorPaint", "verbContract", "tactics", "verbs", "activities", "happenings", "play", "quests", "entities", "combat", "fire", "gas", "blockIndex", "traps", "settle", "areas", "notes", "community", "compose", "spaceKinds", "finish", "organizers", "massive", "cavern", "organizeTown", "standingRoom", "organizeMassive", "organizeMine", "organizeRegion", "organizePlaceholder", "box", "boxes", "sights"];

const args = process.argv.slice(2);
const forcePage = args.includes("--page");
if (args.some(a => a.startsWith("--gen="))) throw new Error("box.js: --gen was retired with the old composition (M7, 9 Dec 2026): every box is composed (js/compose.js)");
const arg = args.find(a => !a.startsWith("--"));
if (!arg && !args.includes("--all") && !args.includes("--list")) { console.error("usage: node tools/box.js <name> | '<json>' [--page] | --all | --list"); process.exit(1); }

// vox's modules in Node (tools/voxload.js), with linkedom's document.
function loadVox() {
    let linkedom;
    try { linkedom = require(path.join(TOOLS, "linkedom")); }
    catch (e) { throw new Error(`box: no linkedom in ${TOOLS}: run setup.sh (it installs dev/tools/package.json there)`); }
    const { document, window: dom } = linkedom.parseHTML('<!doctype html><html><body><div id="voxErrors"></div></body></html>');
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
async function runNode(vox, spec) {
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

// A box in Ocular's hidden page: the report, its shots saved.
async function runPage(spec, raw) {
    const drive = (...a) => execFileSync("node", [DRIVE, ...a], { encoding: "utf8", env: { ...process.env, OCULAR_PAGE: PAGE }, maxBuffer: 1 << 26 }).trim();
    const token = fs.readFileSync(path.join(process.env.HOME, ".local/share/ocular/token"), "utf8").trim();
    // What's asked often goes straight to Ocular's bridge: a drive.js is a node process, a second or so.
    // A fetch the bridge drops (--all, 8 Dec 2026: "TypeError: fetch failed" a few minutes in, after
    // lantern-compare, two runs running) says why on stderr, and is tried again, Ocular started again
    // if it went, twice at most; a third failure throws with its cause.
    const post = async (code, tries = 0) => {
        try { return await fetch("http://127.0.0.1:8078/api/tool", { method: "POST", headers: { "Content-Type": "application/json", "X-Lens-Token": token }, body: JSON.stringify({ name: "browser_js", args: { code }, page: PAGE }) }); }
        catch (e) {
            const why = `${e.message}${e.cause ? " (" + (e.cause.code || "") + " " + (e.cause.message || e.cause) + ")" : ""}`;
            if (tries >= 2) throw new Error(`box: Ocular's bridge (127.0.0.1:8078) for page ${PAGE}: ${why}, three times`);
            console.error(`box: Ocular's bridge for page ${PAGE}: ${why}; trying again`);
            await new Promise(r => setTimeout(r, 1000));
            execFileSync("runOcular", { stdio: "ignore" });
            return post(code, tries + 1);
        }
    };
    const js = async (code) => {
        const res = await post(code);
        const data = await res.json();
        if (data.error) throw new Error(`box: Ocular's page ${PAGE}: ${data.error}`);
        return JSON.parse(data.text.replace(/^\[background page [a-z0-9-]+\]\n/, "").replace(/\n\[Downloaded since the last tool: .*\]$/, ""));
    };
    execFileSync("bash", [path.join(VOX, "tools", "serve.sh")], { env: { ...process.env, PORT }, stdio: ["ignore", "ignore", "inherit"] });
    execFileSync("runOcular", { stdio: "ignore" });	// starts Ocular if it isn't running; quick if it is
    drive("console", "--clear");
    drive("open", `http://localhost:${PORT}/dev/index.html?box=${encodeURIComponent(raw)}&fast=1`);	// drive.js waits for Ocular if it's gone
    let state;
    for (let i = 0; i < 600 && !state; i++) {
        state = await js("window.boxReport ? 'done' : ( (document.getElementById('voxErrors') || {}).textContent || '' ).slice( 0, 6000 )");	// the bridge cuts answers at 20000 characters
        if (!state) await new Promise(r => setTimeout(r, 100));
    }
    const errors = drive("console", "--level", "error").replace(/^\(nothing new.*\)$/, "");
    if (state !== "done") return { box: spec.name, ok: false, log: [], failed: [], error: `no report${state ? ": " + state : " within 60 s"}${errors ? "\n" + errors : ""}`, t: 0, ms: 0 };
    // The report in pieces, as the shots are below: the bridge cuts an answer at 20000 characters (a long box's log).
    await js("(window.boxReportText = JSON.stringify(Object.assign({}, boxReport, { shots: Object.keys(boxReport.shots) })), 0)");
    const reportLength = await js("boxReportText.length");
    let text = "";
    for (let i = 0; i < reportLength; i += 8000) text += await js(`boxReportText.slice(${i}, ${i + 8000})`);	// 8000: its quotes come back escaped, near twice as long
    const r = JSON.parse(text);
    fs.mkdirSync(OUT, { recursive: true });
    const files = [];
    for (const shot of r.shots) {
        const at = `boxReport.shots[${JSON.stringify(shot)}]`;
        const length = await js(`${at}.length`);
        let url = "";
        for (let i = 0; i < length; i += 18000) url += await js(`${at}.slice(${i}, ${i + 18000})`);	// answers are kept short
        const file = path.join(OUT, `${spec.name}-${shot}.jpg`);
        fs.writeFileSync(file, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
        files.push(file);
    }
    if (files.length) {
        execFileSync("magick", [...files, "+append", PREVIEW]);
        r.log.push(`shots: ${files.join(", ")}; side by side in ${PREVIEW}`);
    }
    if (errors) r.error = (r.error ? r.error + "\n" : "") + "page errors:\n" + errors;
    return r;
}

(async () => {
    const t0 = Date.now();
    const vox = loadVox();
    const loaded = Date.now() - t0;
    if (args.includes("--list")) { print(Object.keys(vox.TestBoxes).join("\n")); return; }
    const raws = args.includes("--all") ? Object.keys(vox.TestBoxes) : [arg];
    let ok = true;
    for (const raw of raws) {
        const t1 = Date.now();
        const spec = vox.TestBox.spec(raw);
        const onPage = forcePage || (spec.steps || []).some(s => s.shot);
        const r = onPage ? await runPage(spec, raw) : await runNode(vox, spec);
        if (raws.length == 1) print(r.log.join("\n"));
        else if (!r.ok || r.error) print(r.log.slice(-8).join("\n"));
        if (r.error) print("error: " + r.error);
        const passed = r.ok && !r.error;
        ok = ok && passed;
        print(`box ${spec.name}: ${passed ? "passed" : "FAILED"}${r.failed.length ? " (" + r.failed.join("; ") + ")" : ""}, ${onPage ? "in Ocular" : "in Node"}, ${r.t.toFixed(1)} s of game in ${r.ms} ms; ${((Date.now() - t1) / 1000).toFixed(1)} s`);
    }
    print(`${((Date.now() - t0) / 1000).toFixed(1)} s in all (${(loaded / 1000).toFixed(1)} s loading vox)`);
    process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e.stack || String(e)); process.exit(1); });
