# Axes: what a world is built from

The kinds of content a world is made of. It sits beside `Core Canon.md`: the Canon fixes what holds in every game, and these axes say what each game's generation (community's work) picks, so that generation draws on them and quests sit in their context (Ken, 10–11 Dec 2026). The list follows Skyrim's, and Skyrim is a natural extension of Ultima VII. Skyrim's content is limited, yet it gives 250 hours of play, so the aim here is a few things of each kind, not many.

## Principles

1. **Few, and focused.** A world uses a handful from each axis. A player only has time to explore a few anyway.
2. **Seeds, not encyclopedias.** Each civilization, conflict, guild or arc is written as a few creative sentences. Play fleshes it out as it goes.
3. **Surprise.** `Core Canon.md` fixes only the axioms: the peoples' bodies, the gods, the cataclysm. Everything else is generated per world, so the game can surprise its maker.
4. **Implementation follows the categories.** Things in one category are learned and used alike. Learning alchemy is like learning smithing.
5. **Culture is counted in asks** (`community/Quests.md`, "Culture: asks"). Each Way makes one ask. A quest introduces at most one new Way.
6. **No chores.** Only as much of a chore as it takes to learn a skill or a Way.

## The levels, from the top

1. World arcs, three or more.
2. Civilizations, and the political conflicts between them.
3. Guilds, spanning towns.
4. Towns: one theme each, a seed arc of its own, and a first happening as it is made.
5. Quests, built from a lead.
6. The sim's own leads: needs, happenings, secrets.

## The axes

| # | Axis | What it is | In Delkus |
|---|---|---|---|
| 1 | **World arcs** | A story the whole world can resolve, like Skyrim's Alduin or its civil war. | The Spearing of the Sun is the background. Three or more arcs are generated per world. |
| 2 | **Political conflicts** | A contest between towns, civilizations or factions, which places things in the world (camps, checkpoints) and drives quests. | Generated. A few sentences each. |
| 3 | **Civilizations** | A people's organized life, ranked by weight. Living or lost. | Major: the dwarves, who were already below. The humans are a disorganized refugee rabble. The elves are lost but not quite, and their ancient works can be found in the core of the Moon. Below these come monster civilizations, then lost ones. A few are axioms; more are allowed. |
| 4 | **Ways** | A unit of local culture: a town's, a people's, or one inside a guild or political faction. One ask each: a new word for a familiar thing, or a new way of being under a plain name. | About four per town culture, two or three per faction or guild, two superstitions. A shared human base, with each human faction adding its own few. |
| 5 | **Guilds** | Organizations the player can join, coming from Legacies and from professions. There is no ladder: one becomes the head by doing something important enough. A player who adopts a Legacy gets drawn into its guild, and the guild helps them advance. | Three Legacies or professions, chosen at random per world, inform its generation. The ones the player leans into are fleshed out in play. |
| 6 | **Legacies** | Ways of adventuring. Many never fight. | 26 designed in Flogue (`flogue/src/dataLegacy.js`), 10 of them chosen first. A player has about three by mid-game and adds one now and then. |
| 7 | **Professions** | Trades: smithing, alchemy, enchanting, cooking and the like. The profession is alchemy; the Legacy is alchemist. The profession is enchanting; the Legacy is enchanter. | The sim's jobs, as a start. |
| 8 | **Gods, demons and powers** | The divine and the fickle, and their temples. Where extraordinary power resides. | The Core Canon's Elder Gods, Incarnations and Ascendant, and the deep powers. |
| 9 | **Extraordinary powers** | A class of powers the player collects, like Savage Empire's tattoos or Skyrim's shouts. They come from gods, civilizations or demons. | Generated, so they surprise. |
| 10 | **Transformations** | An unlocking: a playable race behind an access gate (Skyrim's vampire and werewolf), a Legacy or profession, the discovery of a new god, and more. | Generated. |
| 11 | **Monster lineages** | Families of creatures with a story. The great ones are cultures, or civilizations, in their own right (Skyrim's dragons, draugr, Falmer). | The Core Canon's Children lineages; vox's 23 kinds. |
| 12 | **Dungeon kinds** | Kinds of place below, each with its own inhabitants and puzzles. | vox's dungeon themes, and what each is populated with. |
| 13 | **Magic types** | The kinds of magic. Alchemy and enchanting are professions, not magic types. | The Core Canon's kinds of mana. |
| 14 | **Great objects** | A few named artifacts, and objects like the Elder Scrolls. | Generated, few. |
| 15 | **Home life** | A house, marriage, children, companions. Simple to build, rich to play. | Companions, so far. |
| 16 | **Town themes** | Exactly one per town (Skyrim's Falkreath: the graveyard town). | Generated with the town. |

Not axes: crime and law (a system); afflictions (gates to transformations); chores (gone).

## What generation picks for a world

- Three or more world arcs.
- A few political conflicts.
- The axiom civilizations, and a few more.
- Three guilds, from Legacies and professions chosen at random.
- For each town: its theme, its seed arc, its first happening, and its few Ways.
- A handful of extraordinary powers, and a few great objects.

Each is written in a few sentences. Play adds the rest.

## The lead deck

A card names components from a few axes and gives a hint. It is not yet a lead. The director draws cards, nudged by history (`community/Quests.md`, "Balance"), and the author makes a lead of one, introducing at most one new Way. Four cards, written by hand to show the shape:

| Card | Axes | Hint |
|---|---|---|
| A | a guild (a dwarven blasting crew), a monster lineage (kobolds), the player's Legacy (soldier) | "A blasting crew stopped coming home from the lower galleries." |
| B | a lost civilization (Hesperin), a profession (alchemy), home life (a wedding) | "A wedding needs a gift no one living can make." |
| C | a god (Morrella, the death goddess), a town Way (the ash jars), a dungeon kind (a flooded ruin) | "Someone's ash jar is empty." |
| D | a political conflict (young reformers against the old council), the player's Legacy (illusionist), a great object (the first Sunwarden's secret ledger) | "There's a ledger that would end an argument." |

Two kinds of card matter beyond the four above (Ken, 11 Dec 2026):
- **Learn a Way:** a quest whose point is to learn a people's, a guild's or a town's Way. Learning it gives the player something (the Way's `gives`).
- Whatever a quest invents that the world doesn't hold yet (a hill, a crypt, a sword, a far town) goes **Backstage**, with filters (kind, layer, place, people, the quest that needs it), and world building brings it on stage when it next makes a fitting area (community's `Influence.md`).

## Open

1. Ken's handwritten notes on each Legacy and profession: not found as such. What the Flogue documents say, including four Legacies the code lacks, is in `Sources.md`, "Legacies, professions and guilds".
2. How many political conflicts a world holds.
3. The deck's exact shape: Ken wants a few generated to understand it.
