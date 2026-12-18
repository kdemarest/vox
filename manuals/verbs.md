# Manual: verbs

How to add or grow a verb in vox. Code: `js/verbs.js`; contract: `js/verbContract.js`; check: `node tools/community.js`; Test Box: `verbs`.

## What a verb is
A verb is one way to read or change the game, named as Community names it. A **query** answers (`name`, `inReach`, `time`); an **action** changes the world (`take`, `travel`, `say`). Vox's **controls** (a tap, Use mode) run verbs: a tap on a key runs `take`, a pickaxe in Use mode runs `mine`.

## The contract
`js/verbContract.js` is Community's verbs, copied by `node tools/community.js --contract`; never edit it by hand. Its names and arguments are what vox answers to. When Community changes a verb, `tools/community.js` fails, naming the drift: run it with `--contract`, then make `js/verbs.js` answer the change (it fails to load until every verb of the contract has a row).

## A row of VoxVerbs
`{ does, why, can(p,a), run(p,a) }`:
- `does`: `real` (vox does it all), `part` (some of it; `why` says what isn't done yet), `placeholder` (vox can't yet; `why` says so).
- `can`: null, or why it's refused now, in words a player reads.
- `run`: does it, after `can` said null. Arguments come by Community's names (`who`, `thing`, `to`...).
- A placeholder is refused aloud, on screen, never silently.

Growing a placeholder into a real verb is changing its row: nothing else.

## Vox's own verbs
What the player's controls do and Community has no verb for (`mine`, `jump`, `climb`, `throw`...) go in `Own`, each `{ kind: 'action', summary }`, worded like a contract row, for Community to take up.

## A control
A control runs `play.act( verb, () => work )`. The verb must be one vox does or one of its own (`Verbs.controllable` refuses a placeholder). Work that returns `false` did nothing and isn't logged. A Use mode's verb is its `Uses` row's `verb` field (`js/play.js`), data, never code keyed to a tool.

## The log
`play.verbLog` keeps the last 200 verbs the player did, `{ verb, who, args, at }` (game time), the way Community's `world.verbLog` does.

## Checks
- `node tools/box.js verbs`: queries, take in and out of reach, a placeholder's refusal, a wrong argument, the control log.
- `node tools/community.js`: real, in part and placeholder counts; drift against Community's verbs.
