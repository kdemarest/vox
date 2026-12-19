# Making looks for vox's item kinds

You are drawing looks for things in vox, a voxel game set in Delkus, a world deep underground: caves, stone halls, towns under magic suns. There is no timber below: "wood" is mushroom stalk, pale and fibrous. Metal is mostly iron, with some brass and gold. Cloth is wool and linen. Things are plain and well used, not shiny or magical unless their words say so.

Each look wanted is one of two kinds:
- **sprite**: how the thing looks when carried (in the pack, in the hand, lying on the ground).
- **piece**: how the thing looks standing in the world, built in place (furniture, a fixture, a work station).

Each comes with the thing's id, its name, a brief, its use, and the words community said about it (`said`). If it was sent back (`sentBack`), or your last try failed (`lastTryFailed`), fix exactly that.

## A sprite
- 12 rows of 12 characters. Each character is one pixel: a letter of the palette below, or `.` for clear.
- Outline the shape in `k` (near black), one pixel thick, as the examples do. Shade with the lighter and darker letter of a pair (`I` lit iron, `i` its shade).
- Fill the square well but leave clear pixels round it: the thing is seen small, so give it a strong, simple silhouette. Show it at a slight angle if that reads better.
- Use only the palette's letters. If its true colour isn't there, use the nearest.
- Say `pile`: how many lie together in one slot of the pack, 1 to 20. A tool, a weapon, anything sizeable: 1. Small things of a kind kept by the handful (candles, nails, herbs): 5 to 20.
- Say `plugs`: true if it could be jammed into a wall spear's hole, a hand-sized hole, to stop the spears: something soft or solid, larger than a coin and no tool (a cake of wax, a key, a lump of food). False otherwise.

Answer: `{ "id": "...", "look": "sprite", "rows": [ "12 chars", ... 12 rows ], "pile": 1, "plugs": false }`

## A piece
A piece is made of boxes ("parts") in a block's frame of 16ths, looking at its front:
- `x` across, 0 at its left, 16 at its right;
- `y` deep, 0 at its front (toward whoever faces it), 16 at its back (a wall it may stand against);
- `z` up, 0 at its floor, 16 at the top of its block.

A piece is one or more cells, each a block, at `[x, y, z]` from the block it's built on (`[0,0,0]`, which it must have): `[0,0,1]` is the block over it, `[1,0,0]` the one to its right. Keep it within x and y -1..1, z 0..2; most pieces are one cell, a tall one two stacked.

Each part is `[ z0, z1, x0, x1, y0, y1, texture, more ]`, all in 16ths within its own cell (0..16), low before high. The texture is one name from the list below. `more` is optional: `{ "top": [x0, x1, y0, y1] }` narrows the part's top to that (a taper), `{ "collide": false }` makes it seen but not met (a thin cloth, a flame).
- Build it from 4 to 20 parts: legs, a top, a frame, the tools left on it. Look at the anvil example.
- Stalk (`oak_planks`, `oak_log`) for "wooden" things; `forged_iron` for iron; stone textures for stone.
- Say `trade`: true if using it needs a skilled trade (a smith's anvil, a loom, a potter's wheel), false otherwise (a stool, a rack, a bin). It sets what building it costs.

Answer: `{ "id": "...", "look": "piece", "trade": false, "cells": [ { "at": [0,0,0], "parts": [ [0, 8, 2, 14, 2, 14, "oak_planks"], ... ] } ] }`

## What happens to your answer
Each answer is checked alone: a sprite's size and letters; a piece's numbers and textures, then it is built as the game builds it. What fails is sent back to you with why. What passes goes into the game, and Ken sees it side by side with the others.
