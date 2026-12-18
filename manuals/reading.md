# Manual: written faces and the close look

A piece can carry a face with something written on it: today the stele, with one of the Tactics on it. A tap on any
of its blocks within reach gives a close look: the camera goes to the face and the words show on it. Ken, 15 Dec
2026: "when you tap one the camera zooms in and you can get a pretty close up view and read it. the moment you touch
the screen it [zooms] back out ... and the game doesn't stop".

## Making a piece readable
Give the piece (js/classical.js, js/dataPieces.js and the like) a `reads`:

    stele: { reads: { from: [ 3, 11, 3 ], to: [ 13, 11, 24 ] }, cells: [ ... ] }

- `from`, `to`: the face's low and high corners, in 16ths of the piece's anchor cell (the cell at [0,0,0]), as drawn
  facing front. The face is upright, across x, at one y (from[1] == to[1]), and it faces front (y -1). It may span
  cells: the stele's runs from z 3 to 24, through two.
- buildPiece turns it with the piece and gives every block of the piece `reads` (js/dataBlocks.js): `lo`, `hi` (its
  corners from that block's corner, in blocks), `out` (the way it faces), `wide`, `high`. A tap on any block of the
  piece reads the whole face. readsOf (js/dataPieces.js) throws on a face that isn't upright or isn't in order.

## What is written
One of the Tactics (js/tactics.js), the same for the same face by where it stands (Play.readAt). Tactics are
strategy and tactics in plain words, never a control.

## The close look (js/play.js)
- Play.readAt: the face's middle, the camera's place before it (far enough back that the face fills CloseLook.fills of
  the screen's height, or width on a narrow screen; nearer if a cell one couldn't stand in is behind), and the tactic.
- Play.readView, called by index.html's drawGame: carries the camera from one's eyes to that place over CloseLook.in s
  of the wall's time, and back over CloseLook.out. Only the camera moves; one's body stays, and the game goes on.
- InscriptionDraw: the words drawn on the stele's stone, speckled at the blocks' 16 px a block, cut in (dark, with a
  pale lip), as large as fit, onto one quad a hair before the face, lit and fogged as the things are. Only while the
  camera is CloseLook.shows of the way in; otherwise the face looks as it always does.
- Ending: any touch, click or key (index.html's window listeners) calls Play.endRead; the tap of that touch or click
  does nothing more (Play.eatsTap, cleared as the touch or click ends). A blow ends it too (Play.hurt).
- CloseLook (js/play.js) holds every number.

## Checks
Test Box `stele-reads`: the tap, the camera's place and look, the body staying, a touch ending it and its tap eaten,
the upper block reading the same, a blow ending it; shots of the stele, the close look, and the longest tactic on it.
