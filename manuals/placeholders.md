# Manual: placeholder areas

How vox stands in for a kind of area Community writes and vox doesn't build yet. Code: `js/organizePlaceholder.js`; rows: `js/community.js`; check: `node tools/community.js`; Test Box: `placeholder`; address: `?frame=placeholder&placeholder=tomb` or `?frame=placeholder&regionKind=shaft`.

## What one is
A placeholder is a 20×30 flat floor, 6 high, carved in the rock of a theme it borrows. It has a door per connection, each a blue teleporter in a mouth with a lit bowl on either side. Its sign (a notice on arriving) says what it stands in for.
- **An area's placeholder** (a tomb, a village): one door, its way back.
- **A region's placeholder** (the surface valley, the shaft): one door to each kind of area Community says it lets onto. The town's door is paired with a gate back.

## Adding one
- **A kind of area:** a row of `Community.PlaceholderKinds`, keyed by Community's word: `{ called, borrows }`. `called` is what its notice and sign say ("a tomb"); `borrows` is a `CarvePalettes` theme.
- **A kind of region:** its row of `Community.RegionKinds` gets `placeholder: { called, borrows, letsOnto }`, with `letsOnto` copied from Community's `Canon.regionKinds`. `tools/community.js` fails when the copy differs.

No code changes: every placeholder is the same floor.

## Specs
- An area's: `{ kind: 'dungeon', plan: <borrowed theme>, placeholder: <word>, seed, level }`. `Community.areaTo(word)` makes it, and so does `Community.specOf` for a card's away place of that kind.
- A region's: `{ kind: 'region', plan, regionKind, seed, level }`, the same as a built region's. `Areas.carve` sends it to the placeholder organizer when `RegionShapes` has no row for it.

## When vox builds the kind
Delete its placeholder row and add the real one: a `Kinds` row with a `StoryPlans` theme, or a `RegionShapes` row with `built: true`. `js/community.js` refuses a kind that is both built and stood in for.

## Checks
- `node tools/community.js` composes and walks every placeholder, and lists them as stand-ins in the inventory.
- `node tools/box.js placeholder` goes through the surface valley, into a tomb's placeholder and back, and into its town.
