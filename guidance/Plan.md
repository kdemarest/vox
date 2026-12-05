# Plan: the world guidance, from here

*5 Dec 2026, from the world-basics session with Ken.*

**What this folder is for** (Ken, 5 Dec 2026). This folder holds the relatively invariant parts of the world: what holds in every game. Community's Claude works out the flesh that is generated per game: cultures, towns, people, histories, the canon. Generation does not belong here.

## Done

- `Sources.md`: a digest of the Flogue documents and of community's work.
- `Core Canon.md`: the bedrock. It covers:
  - the world's name, Delkus;
  - the cataclysm (the spear, one generation ago) and the surface's light;
  - the gods, and how each people leans toward its own;
  - the ages;
  - the lineages and the peoples' bodies;
  - what every generated culture keeps;
  - mana and caves;
  - the winds;
  - the scarcities (stalk, oil, salt);
  - the layers of place.

## Still invariant, still thin

Fill these in when a need shows; each is a fact for every game, not a generator.
1. **The layers of place in more detail.** What each layer yields and who goes there. How places connect: roads, the Deep Ways, rivers, altars.
2. **The peoples' bodies in more detail.** Sizes, senses, lifespans and needs for each people, kept in step with vox's monster kinds (`js/monsters.js`, `Senses`).
3. **The creatures by layer and lineage.** Which monsters belong to which Children, and why each lives where it does (the Flogue Feature List's depth themes; `Sources.md`).

## For community's generation (pointers only)

These are community's to use as it sees fit, all digested in `Sources.md`:
- the Flogue Story's 23-heading culture template;
- the four written cultures (dwarves, gnomes, goblins, Ilargians), as examples;
- the Area template;
- the Minetest doc's list of about 60 secrets and its grammar of problems and solutions;
- the omen-led events;
- the founding sequence;
- CaveCraft's stability pillars;
- community's own `Flogue Cultures.md` (norms, knots, tolerated exceptions).

## community must change (when Ken says)

Ken, p6: community's Claude has been told about this folder, and Ken will tell it when to start correcting.
- **Kettlewater** (`canonData.js`) is a surface town with a lake, sheep, wolves, pine and charcoal. Every one of those contradicts `Core Canon.md`. The canon is to be rewritten within these files' bounds.
- **`Canon.shape`** grows as `Flogue Canon.md` says.
- **Money** (Ken, p4: "just inform Community that these are possibilities"):
  - salt as money, which the sim counts;
  - dwarven salt coins;
  - gnomish Winders;
  - old surface gold.
- **Community's three Flogue sketches** answer to `Core Canon.md` for anything invariant.
- **Folk:** no elves in a town (p2). Each town's peoples come from its cultures.
- **Venues:** fishing and its water come back where a town has an underground river or lake, since fish is the core protein. Fresh water is scarce.

## vox must change (when Ken says; vox is busy now)

- **Stalk, not wood** (Ken, p5). What looks like wood is dried mushroom stalk: light and burnable, about as tough as balsa. Nothing is redrawn now; only names change.
  - "wood", "oak" and "timber" become "stalk" in block names, labels, notices and docs (`js/dataBlocks.js`, `tools/makeTextures.py`, `js/carve.js`, `js/townVenues.js`, `js/town.js`, `js/monsters.js` and others; about 250 mentions in all).
  - A plank stays a plank.
  - The mines' timbering becomes stalk props.
- **No elves in towns** (p2, d3). Households are of humans and dwarves (and other peoples as cultures allow). Elves are moon-only. The `elf` kind can stay, for a rare late encounter.
- **Salt, not gold** (p4, d5). What a player finds in chests and pays is salt. The pack's "gold" becomes salt, named by the culture where it shows.
- **Mana and themes.** Dungeon themes and their dark fonts or solar fonts can come from `Core Canon.md`, Mana and caves.
- **The winds.** The night's Squall could blow out open flames and bring Deep Children; the dawn's Zephyr restores. The town covers its fires and its sun at night.
- **Altars of Solarus.** The teleporters home and the return point are the sun's altars.
- **Monsters by lineage.** `Senses` could carry each kind's lineage (Sun, Moon, Earth, Deep, or none).
