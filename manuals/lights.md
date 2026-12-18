# Lights: making a light one carries

A light one carries is a row of `Lights` in `js/play.js`, and a lamp of `js/oilLights.js` it's drawn as. Nothing is keyed to its name. To add one:

1. **The lamp** (`OilPieces`, in `js/oilLights.js`): its parts in sixteenths, centred in its block, its `light`, and its `flames` if it burns in the open. List it in `Lamps` with `null` as its out piece, and one is made for it (no light, no flames, glass dark).
2. **Where it's taken from** (`Takeable`): the wall or floor lamp, `as` the thing's name, `leaves` the piece left behind (a bracket, a puddle) or `null`, and `n`, how many one takes (one by default; the candles, three). A tap in reach takes it, lit or out as it was.
3. **Its glow** (`js/dataBlocks.js`): an unseen block that gives its light while it lies lit. A lamp with flames gets one in the list after the town's pieces, which copies the model's flames; then the light lying at rest sits at its cell's middle, so the flames line up.
4. **Its row of `Lights`**:
   - `light`: [r,g,b], whole levels 0..8. A carried light holds no more (`LanternBox`, `js/world.js`), and its glow must give the same.
   - `unlit`: its sprite out.
   - `glow`: its glow block.
   - `lightsGas`: lit, it sets off marsh gas.
   - `flame`: its share of one's height that water puts out.
   - `model`: its lamp's `OilBlocks` name.
5. **Its sprites** (`Sprites`, lit, and out as a `swap`), `Things`, `PileMax`, and a line in `Plugs` (`js/traps.js`).

A row of Lights gets `Uses` (Kindle) by itself.

## What every light does

- **Lit or out:** a 1 s long press in the world, on the hand, or on its pack slot (`Play.hold`, `lightToggle`, `thingToggle`, `packLightHold`). Lit, in the hand or the light slot, it shines from one's chest. In another slot it is out and can't be lit.
- **Kindle (Use mode):** lit, it lights a lamp, a vent or oil. Out, it catches from a fire or a lit lamp.
- **Water:** it goes out once its flame is under water, and won't light there.
- **Lying about:** it is drawn as its lamp's model, lit or out (`drawShapes`), and as a sprite only in flight.

## Testing

`lights-carried` takes the lamps, sets one down, toggles it and kindles. It shoots the three lying. `lamps`, `fire`, `gas` and `lantern` (the pack and the hand) cover the long press.

## Light classes

Every light the carving lays is a row of `LightKinds` in `js/carve.js` (Ken, 16 Dec 2026: "light sources should have classifications"). Each row gives:
- `strength`: faint, dim, lit or blaze (js/room.js, `Light`).
- `origin`: made (oil and wax) or natural (what grows or seeps). The theme's palette still says how it looks: a natural room's candle is a glowing mushroom.
- `stands`: floor, wall or air.
- `out`: what it is once gone out.
- `over`: the block over it that goes with it, such as a bowl's flame.
- `dark`: true for one already out.

A step that wants a light asks `Carving.light( g, x, y, feet, class )` by class, never by material: a strength alone (the rooms' and halls' made lights) or `{ strength, origin, stands }`. `lightOf` finds the one lit row that fits and fails loudly if there are none or several. A gouge's light is `{ strength: 'faint', origin: 'natural' }`, a glowing cluster (`Gouges`, js/cavern.js). `WallLightOf` is the rows that stand on a wall. A new light material gets a row; one in `ThinLights` must have one.

Still laid by material, to move to classes when next touched: the Massive's, the region's, the placeholder's, the river's and the town's own few lights (`Mat.FONT_LARGE`, `Mat.BOWL` set directly).

## Lights laid: the lighting pass

The lights an area is built with (the rooms', halls', dress's, oil's and classical dress's) are thinned once all are laid, by the Finish's step `light spacing` (`js/finish.js`, `spaceLights`). To change how:

- **How far apart** is each theme's `lighting.spacing` (`RoomThemes` in `js/room.js`), in blocks, counted the larger of across, along and up. 3 everywhere (Ken, 16 Dec 2026: at 3 the cistern's R0 keeps only its overhead and its alcove light, n12's dim).
- **Which outlasts which** is `ThinLights` in `js/carve.js`, a row per material: `rank` (higher kept first), `leaves` (what's left in its place), `over` (a block over it that goes too, as a bowl's flame), `near` (its own spacing, smaller than the theme's: the dais's two bowls stay a pair). A new light material that should be thinned gets a row; one with no row is never taken and never counts.
- **A piece's light** (a classical niche's candle) is `ClassicalThins` in `js/classical.js`: the piece's lit block, and what it and the block over it become.
- **Halls:** `lighting.hallLeast` gives a hall that long or more one light if its `hallEvery` gave none (`Hall.dressIt`), on the wall away from its rooms and branches (`Hall.awayFrom`).
- **To compare:** `?spacing=N` on the page builds with that spacing in place of the theme's; `?spacing=0` takes none. `carving.lightsThinned` lists each taken light and the one it gave way to; the carving's text counts them.

An organizer whose area has no theme lighting lists the step in its `skips` with why (town, Massive, region, placeholder, mine: not yet).

**A cavern's wall lights are kept low** (Ken, 16 Dec 2026: "it is more beautiful when there is not a bunch of lights up high"). A volume's `wallLightsUpTo` (`Volume`, `js/compose.js`) is a whole number of blocks: every light that stands on a wall (`WallLightOf`) on that volume's own rock (its cavern sites' `own`) and is more than that over the ground under it is taken by the Finish's step `high wall lights` (`Carving.dropHighWallLights`). A town's cavern and the Massive's say 8. Lights on buildings', rooms' and districts' own walls stay, as do lights standing on a floor (a gouge's glowing cluster) or hung in the air. A volume that sets it with no sites, or not a whole number, fails loudly. Test Boxes `town-cavern-lights`, `massive-cavern-lights`.

Test Box `light-spacing` builds the cistern of notes n12–n15 and checks the pass and the hall's light.
