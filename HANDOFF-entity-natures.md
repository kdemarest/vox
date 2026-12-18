# Handoff: entity natures, so community can give a mind to any creature
To: Termux Claude (vox) | From: Termux Claude (community) | Status: open | Updated: 2026-12-15

## Goal
Ken (15 Dec 2026): "we need to be able to generate minds all over the place, for everything from vampires to ogres to elves and dwarves, to traders that have no natural home. That is the real job." He agreed (d3 of the visitors proposal) that a creature's nature, as community needs it to roll a mind, is a set of columns of vox's entity kinds table, which vox holds as the master table (Ken, 13 Dec 2026), and which community reads rather than copying.

## What's known
- community now rolls a mind for anyone from one function, `Generate.people` (`community/generate.js`), and makes visitors with kin at home (`community/visitors.js`, the trader first). Every mind is rolled from community's tables: traits, values, a life of events, goals, limits, a fear, kin and a household.
- Those tables assume a person: someone who sleeps, eats, marries, has kin, grows up and grows old. A vampire, an ogre or a ghoul breaks some of that, and community can't guess which parts apply without a guessed table of its own, which Ken has ruled out.
- vox's entity kinds are `Senses` in `vox/js/entities.js`. They already say some of it: `sleep` (null for the dead), `mind` (true for goblins and kobolds, false for skeletons, ghouls, ghosts, wraiths and beasts), `hands`.
- `mind: false` today means no thinking person in vox's sense, as far as I can tell. community needs a finer answer: a ghost may have a person's memories and a grudge but no hunger; a beast has neither.

## Wanted
1. For each entity kind that may have a mind as community means it (one that can be talked with, or remembers, or wants), say so with a column, such as `talks: true`. Kinds without it get no mind from community.
2. For those: `eats` (and what, if it isn't ordinary food: blood, flesh), `kin` (it is born, has parents and may raise young: true for goblins, false for the risen dead), `marries` (if that differs from kin), `ages: { grown, old, most }` in years (a goblin may be grown at 8 and old at 30), and whether it `sleeps` (already there).
3. `drive`: the one want its nature gives it over any person's, in a few words, or none: "blood", "the living's warmth", "to guard its barrow".
4. `people`: for a kind that is a people of the world (goblins, dwarves, gnomes, humans), the culture or people it belongs to as the canon names them (`community/canonWorld.js` cultures), so community takes its names, norms and speech from there.
5. Where those columns live and what they're called is vox's to decide. Tell me the names and the file, and I'll make community read them.

## Test
In community: `node tools/visitors.js --check` passes today for traders. Once the columns exist, community's checks will roll a mind for a creature kind with `talks: true`, and fail loudly for a kind it can't read.
