# vox

## Tests: Claude names them, tools/tests.js runs them
**After a change to vox's code, name the tests it needs, and only those; the plan then runs** (Ken, 18 Dec 2026, g1–g4: "when you are forced to actually plan the tests, you do a good job"). Hooks in `.claude/settings.json` hold every Claude here to it:
1. `node tools/tests.js candidates` lists each changed piece and the tests that ran it (the map, `tools/testPicker.js`).
2. `node tools/tests.js plan <tests> --why "what each can catch"`: the fewest tests that can fail by this change. A test that ran none of it is refused. `plan none --why "…"` when none is needed.
3. `node tools/tests.js run` runs exactly the plan, once, without waiting for Ken (g2); in the background when it's long. Report what ran and what failed.
- The gate refuses any other way of running a test (Test Boxes, the check tools, Ocular, the picker's runs), and a turn can't end while code changed with no current plan, or a plan unrun.
- The picker's own picking is off (g3), until Ken sees how this performs.

Before making a new area, a new part of one (a room's purpose, a trap, decor, a block, a feature, a
space of a new kind), or changing how areas are built: read `design.md`, "Kits: the objective", with
its rules k1–k3 and its two checklists ("A new area type" and "A new part of an area"). In short:
- A new thing is made with its kit. When the kit can't make it, the kit grows, and every area can then
  have it. It is never built one-off inside the thing that needs it (Ken, 11 Dec 2026).
- An organizer builds only its shape and records its spaces, connectors and sites; everything after
  is the one Finish's (`js/finish.js`). A step it skips is listed in its `skips` with the reason.
- Steps read the composition's sites (SiteNames, `js/finish.js`), never one organizer's records.
- Every behaviour is data (a table's row: flags and numbers), never code keyed to a kind.
- A space of a new kind is a row of SpaceKinds (`js/spaceKinds.js`), built only with SpaceCtx's verbs at a size of its own; an organizer stands it as one of its spaces (the Massive: a row of MassiveDistricts, `js/organizeMassive.js`).

The workspace's rules (`../CLAUDE.md`) hold here too.

## "check notes"
Ken leaves notes from inside the game with its Notes button, bottom left (js/notes.js): "give the stalagmite a better mesh". Each note is saved with where he was: the area and its address, the room, what he looked at, what he carried, the entities near, and a shot of the screen. They are in `notes/notes.jsonl` and `notes/shots/`, written by `tools/serve.py`. When Ken says **check notes**:
1. Run `node tools/notes.js` to list the open notes. Use `--shot <id>` to see a note's shot in `/sdcard/Download/preview.png`.
2. Follow each one up as a request from Ken, oldest first, reading its context. Open the area at its address in `/dev/` to see what he saw. A note that needs a decision becomes a numbered decision in your reply. A note about looks is done as Claude judges best (no taste questions).
3. Mark each note you finish with `node tools/notes.js --done <id> "<what was done>"`. Leave the rest open, and say why in your reply.
