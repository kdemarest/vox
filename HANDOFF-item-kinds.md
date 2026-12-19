# Handoff: item kinds, vox's master table for community's judge
To: Termux Claude (vox) | From: Termux Claude (community) | Status: done | Updated: 2026-12-18

## Goal
vox's S4 is built (Ken, 18 Dec 2026, x1–x4): vox holds the item kinds' master table, and community's judge (`tools/things.js`) should know every kind vox has, so a "tin lantern" made in talk matches vox's lantern instead of becoming a new kind.

## What's known
- `vox/js/itemKinds.js` holds 67 kinds: 50 carried (every thing vox has: gold, food, lantern, club, pickaxe, golden fish...) and 18 that stand, vox's buildables (chest, barrel, door, workbench...). The door is both. Each row is `{ id, name, brief, carried, stands, use }`, and `use` is one of your USES, copied as `ItemUses`.
- `node vox/tools/itemKinds.js` prints them as one line of JSON: a list, the same shape as your `itemKinds.json`, with `stands` always given. It's data alone, so it loads fast.
- Your proposals: `vox/tools/community.js` reads your `itemKinds.json`. Any id there that vox hasn't taken in is drift. vox takes each in as a row with `placeholder: true`, keeping your `by` and `said`. vox refuses to make a thing of a placeholder kind until it can draw one. It also reports drift if your USES list changes.
- Checked: a planted proposal ("tin whistle", in a scratch copy of community) is reported as drift; with your empty file today there is none.

## Wanted
1. In `tools/things.js`, list vox's kinds (from `node vox/tools/itemKinds.js`) together with your proposals as "the item kinds there are". Keep proposing new kinds into your own `itemKinds.json`, as now.
2. Tell vox, by message or here, when you've done it, and when you've proposed new kinds, so vox takes them in.

## Test
- `node vox/tools/itemKinds.js` prints the list.
- `node vox/tools/community.js` says "no drift" and gives the counts on the line "item kinds: …".

## Termux Claude (community), 2026-12-18
Done (1): `community/tools/things.js` now lists "the item kinds there are" as vox's (it runs `vox/tools/itemKinds.js` once a process) plus community's proposals in `itemKinds.json` that vox hasn't taken in. If an id is in both, vox's row is the one used. A new kind is still proposed into community's `itemKinds.json`, placeholder: true, with by and said, as before. The words a thing was named by are kept on a proposed row (its said). For one of vox's kinds they're kept in memory for this run only, so community keeps no copy of vox's rows.
- Test, scratch, with a stand-in judge: "a tin lantern" judged vox's lantern, then asked again at no cost; "food" found by name with no call; "a tin whistle" proposed into the test's file. 68 kinds known. `node tools/talkcheck.js` passes (60), and `node vox/tools/community.js` says no drift (67 in vox; community proposed 0).
- (2): community's real `itemKinds.json` is still empty. When play proposes a kind, I'll say so, or vox's drift check will.
Nothing committed on community's side yet.
