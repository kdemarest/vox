# vox

A voxel dungeon test bed. How the dungeon generator works, layer by layer, is in `design.md`.

## Running vox
* `python3 tools/makeTextures.py` first (`setup.sh` runs it on a fresh clone): it draws the block textures, 32×32, each with its height, and their normal maps (`*_n.png`), into `media/block`, which git ignores, and packs them into the compressed atlases the game loads (`atlas.json`, `atlas_colour.bc3`, `atlas_normal.bc5`). Run it again after changing a texture. The game needs WebGL's `WEBGL_compressed_texture_s3tc` and `EXT_texture_compression_rgtc`, and says so if either is missing.
* `bash tools/serve.sh` (`PORT=8094` to pick another port; `bash tools/serve.sh stop` to end it), then visit `http://localhost:8093/index.html`.
* `index.html?seed=N&plan=cave` builds that seed's dungeon in a theme: `crypt`, `sewer`, `cistern` or `cave`. With no seed, the seed and the theme are both random (the console logs the address to build it again); a seed with no plan is a crypt, so old links still work. `?maker=wright` builds the older Wright's instead. The menu (☰, top left) opens the Overview: the whole dungeon from above, every room and hall cut in half.
* Walls and floors have relief: each texture's normal map, shaded by the real lights around it (`design.md`, 4. Blocks, Relief). In the page's console, `render.relief = 0` turns it off to compare, and `1` back on.
* A dungeon whose loop back couldn't be routed is still made, with NO LOOP BACK in the console, the layout's text and the map's summary; home is back the way one came (`design.md`, 2. Layout).
* `map.html?seed=N&plan=cave` draws a dungeon's layout and rooms from above, in 2D, with each room's purpose; the menu beside the seed picks the theme.

## Tools (Node, no browser)
* `node tools/story.js [seed ...]`, `--test`: the story layer.
* `node tools/layout.js [seed ...] [--plan cave] [--rooms] [--blocks] [--dilapidated]`: story, layout, rooms, dressing and blocks; `--test` spot-tests 10 seeds in each of five crypt shapes (one dilapidated) and each other theme, `--test 100` the full run before calling a step done. It builds the seeds on every core at once (worker threads; the full run takes about 2 minutes on the phone, not 8) and reports each shape's summed work time and the whole run's wall time. On Termux it holds the wake lock while it runs and lets it go after, so a screen going off doesn't stall it.
* `node tools/climb.js [case]`: climbing (`design.md`, The player: climbing), tested with the body's own physics in a small made-up world, in Node, in a moment; with a case's name, it prints the body every half second.
* `node tools/walk.js [seed ...] --port 8093 [--chasm]`: walks the game's dungeon in Ocular with the player's physics (start `runOcular` first; `runOcular stop` after); `--chasm` walks down into the seed's first chasm and climbs out (cave seeds 3 and 7 have one).
