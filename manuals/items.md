# Manual: item kinds

This manual covers how to add an item kind to vox, or take in one that community proposed.
- Code: `js/itemKinds.js` (ItemKinds, ItemUses). What each kind does is in vox's own tables, keyed by the kind's id: `js/play.js` (Things, PileMax, Lights, Hurled, Bulky, Treasures, Bags, Countable, Uses), `js/combat.js` (Weapons), `js/dataBlocks.js` (Buildables).
- Tools: `node tools/itemKinds.js` prints the table as JSON for community; `node tools/community.js` checks it against community's `itemKinds.json` and `tools/things.js`.
- Test Box: `item-kinds`.

## The words
- An **item kind** is the specific thing: a club, an oil lamp, a workbench (Ken, 13 Dec 2026). Its **use** is the broad class: weapon, light, fixture. An **item** is one thing, and it names its kind. In vox a thing's `name` is its kind's id.
- vox holds the master table (Ken, 18 Dec 2026, x1–x4). Community reads it, and proposes new kinds in its own `itemKinds.json` when its judge (`community/tools/things.js`) meets a thing made or bought in talk that is none of them.
- A kind is **carried** (in the hand or the pack), **stands** (built in the world as blocks), or both (a door).
- Ordinary blocks (stone, ore in a wall, a lamp fixed on its wall) are not item kinds.

## A row of ItemKinds
Keyed by its id: lowercase words, never renamed. `{ name, brief, carried, stands, use, placeholder, by, said }`:
- `name`: what is shown. Left out, it is the id.
- `brief`: what it is, in a few words. Community's judge matches what's named in talk against these, so make it say what the thing is.
- `carried`, `stands`: true or false, at least one true.
- `use`: one of `ItemUses`, which is community's list (`tools/things.js`, USES).
- `placeholder: true`: a kind community proposed, taken in. `by` and `said` are as community gave them. Until it has a look, one carried is drawn as the unknown item (a tied bundle with a question mark; Ken, 18 Dec 2026), one to a pile, plugging nothing, and one that stands isn't buildable. The maker (`node tools/make.js --run`; manuals/make.md) makes its look: a sprite if it's carried, a piece if it stands (S5, m3).

## To add a kind vox has
1. Add its row to `ItemKinds`.
2. A carried kind needs a sprite in `Things` (`js/play.js`), and its pile in `PileMax` unless it's Countable.
3. A kind that stands needs its `Buildables` row (`js/dataBlocks.js`).
4. What it does goes in the tables that say so (a light in Lights, a weapon in Weapons...), keyed by the same id.
5. Load vox: every table is checked against ItemKinds as it loads, and each mismatch throws, naming the table and the id.

## To take in a kind community proposed
`node tools/community.js` reports it as drift: "community proposed <id> (itemKinds.json), not taken into js/itemKinds.js".
1. Copy its row into ItemKinds, below the line for community's proposals: `{ name, brief, carried, stands, use, placeholder: true, by, said }`. Write `stands: false` if community's row leaves it out, and `carried: false` likewise.
2. Run `node tools/community.js` again: no drift.
3. Its look comes from the maker (`node tools/make.js --run`). When vox makes it its own, with its tables (Uses, Weapons...), remove `placeholder`, `by` and `said`, and move its made look by hand into Sprites or the pieces.
