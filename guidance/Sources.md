# Sources: what the Flogue documents and community say about the world

*Read 5 Dec 2026 for the world-basics session. A digest, so later sessions needn't reread about 400 KB of documents. It records what the sources say, not what vox has decided; the decisions go in this folder's other files as they are made.*

## The sources

- **Google Drive (Ken's and Will's):**
  - Flogue GDD: mechanics, with fiction scattered through it.
  - Flogue - Story: the myth, the pantheon, the cultures, quests and a lexicon. It is the main fiction source.
  - Flogue2 Minetest Design: the voxel plan, vox's nearest ancestor, with a town-loop walkthrough and lists of secrets and problems.
  - Flogue Changes: the core myth in Will's era.
  - Flogue Feature And Issue List: the sheet's tabs hold a myth variant, the factions and monsters by depth.
  - Flogue Places and Areas: the Area template, biome yields, the Deep Ways.
  - Flogue - Ecosystems, Flogue Community Events, Flogue Game Loop (slides), Flogue Tech Tree.
  - Flogue - Will's Monsters, Flogue Area Maker (also `vox/archy.md`).
  - CaveCraft Player Guide: a separate game, Ken's prehistoric tabletop RPG, useful for community psychology.
  - Minor: Flogue documentation, TDD, Item Distribution, UX, Mouse UI.
- **The flogue repo:** `flogue/src/dataMonsters.js` (lineages: `isSunChild`, `isEarthChild`, `isLunarChild`, demons, undead, planar), `dataItems.js` (lunarium, solarium, the Solarus altar).
- **community:**
  - `canon.js`, `canonData.js`: Kettlewater, written by Opus with no brief.
  - `Flogue Canon.md`, `Flogue Cultures.md`, `Flogue Exploration.md`: sketches of 5 Dec 2026.
  - `NPC Minds.md`, `Plan.md`, `vox needs.md`.

## The myth

**The cataclysm.**
- Balgur, the god imprisoned at the earth's core, speared the sun god Solarus with the Shadowspear and pulled him close.
- Half the earth was scalded: the Charlands, under tidal waves of magma.
- Solarus doused his own fires, and Balgur tore his heart out and pulled it into the core.
- The Toplands, once the Brightlands, froze: the Frostlands.
- A poisoned Flux rained down and warped the animals.
- (Story, Overview and Background; Feature List.)

**Three versions disagree:**
1. Balgur speared the sun, and Solarus quenched himself (Story, Feature List).
2. "The demon god pulled in the sun ... The sun ran away" (Changes).
3. "Moon god put out the sun" (Changes, a fragment).

**The refugees.** Surface folk fled below, "only to be enslaved by the Deeplands dwellers" (Story). Before the cataclysm, demons "arose from pits and kidnapped", and wagon trains went looking for fabled dwarven cities. That is the Diaspora (Feature List).

**The quest's goal (Flogue's plot).**
- Wake Jerdh.
- Take the Shard of Ilargia from the moon.
- Forge the Godspear.
- Kill Balgur and recover the Heart of Solarus.
- The sequel reignites the sun.

**Mana makes caves (GDD, Nature of Flux).**
- "Mana is the basic soul energy of all life." Gods radiate it, in their colour, and "Mana creates caves around it."
- Different gods' mana makes different caves: Balgur's makes fiery hellscapes, Sol's lush oases, and the old gods' spooky places.
- Mana "IS EXACTLY liquid light".
- Solar fonts crystallise it. Dark (deep) fonts open portals and spawn monsters, even in towns.
- Dark fonts grow commoner with depth, and solar fonts rarer.
- Balgur's minions "are more powerful the deeper you go".

**The winds are Balgur's breath.**
- The Zephyr, at dawn, is him breathing in. It restores magic.
- The Squall, at night, is him breathing out. It brings ill winds and Deep Children, and blows out open flames.
- They mark time below (Story, GDD).

**Other fixed points.**
- Light hurts demons.
- Altars to Solarus heal and mark where a fallen hero returns.
- Gems are "ruins scattered and buried within the Earth" (GDD).

## The pantheon (Story)

- **The Elder Gods.** The races descend from them, so the wise call them Children: Sun Children, Earth Children, Moon Children.
  - **Solarus:** the sun. Light, duty, hope, bravery, guarding. Created humans. Mana gold.
  - **Ilargia:** the moon. Peace, kindness, love, silver, cold. Was slain by Jerdh, whom Balgur tricked. Her children are the Ilargians. Mana blue-grey.
  - **Balgur:** jealousy, anger, betrayal, imprisonment, domination, war, fire. He rushed into the earth's core at creation and was shackled there. His children are the demons. Mana red flecked with black.
  - **Jerdh:** the planet: earth, water, stone, hiding. Balgur's quiet brother. He sleeps out of guilt and wakes every thousand years, "a negligent, absentee god". The seasons follow his sleep (GDD). His children:
    - the halflings, who split over tools into the gnomes (who kept them) and the goblins (who rejected them);
    - the ogres and trolls;
    - perhaps the dwarves ("manifested from the will of Jerdh").
- **The Incarnations,** born of the Elder Gods' deeds:
  - Pyutra: rot, entropy, disease.
  - Viviu: birth, growth, love, water.
  - Logiko: reason and law.
  - Boig: insanity. His minions are made of paper.
  - Victri: war.
  - Lapurra: theft (GDD).
- **The Ascendants,** mortals who rose: Morrella, the weeping goddess of undeath and second chances. The Wights keep raising the dead in her name.
- **The Elder Pact:** sentients shall be mortal.
- **The Twelve:**
  - When Solarus became the earth's guardian, twelve statues of humanity awoke as its progenitors.
  - Eight are the Family: Wisdom (grandfather), Mercy (grandmother), Leadership (father), Nurture (mother), Ignorance (baby), Hope (child), Greed (son), Beauty (daughter).
  - Four more: Loyalty (dog), Cunning (cat), Creativity (uncle), Prosperity (cow).
  - Some debate a thirteenth statue: curses, secrets, the deep of night.
- **The realms:** Toplands, Deeplands, Farlands (death), Starlands (the elder gods), Madlands (Boig), Greenlands (Viviu), Voidlands (space), Dustlands (the moon), Fallands (Balgur's prison).

## Peoples

**Lineages.** They disagree between sources.
- The flogue code: Sun / Earth / Lunar Children, plus demon, undead, planar, construct, ooze and others.
- The Feature List: Sunchild (human, elf, dwarf), Stonechild (goblin, orc, ogre), Abomination (troll), Corechild (demons), Moonchild, Fey (kobold).
- The GDD: "Stone Children, Fire Children, Sun Children".

**The Story's culture template, 23 headings:** General, Family, Preferred weapon, Items, Jobs, Titles, Food, Religion, Art, Music, Speech and gestures, Heroes, Outcasts, Tragedies and victories, Housing, Buildings and monuments, Economy, Language, Habits, Village, Government, Clothing, Holidays.

**Written cultures (Story).** Each language takes a real one as its model.
- **Dwarves** (Romanian):
  - A distrustful, hidden, anarchist diaspora, mostly still enslaved (Balgur needed them to mine Carcite for his chains).
  - They run an underground railroad to free their own. There is ONE free community, poor hunter-gatherers in a mine.
  - They hate hierarchy. Gems are holy, for contemplation. They love permanence; their art is monumental, and their defences are art.
  - They build bells and sound tunnels, and Listening Holes.
  - Transa: a trance that serves as their sleep.
  - Salt is their economy; they carry salt coins.
  - Reveni: the ceremony that receives freed slaves.
  - In the GDD, instead, dwarves have "thriving towns".
- **Gnomes** (Korean):
  - One job, Machinist. They judge a machine by its complexity, and pull a lever to open every door.
  - Wound springs; Magma Cores for light and heat. They live by hot vents.
  - They eat mushrooms and keep Mooyow.
  - Their money, Winders, is backed by wound batteries.
  - The Oil Reader's faith.
  - They are governed by an "AI" oracle that is secretly a council of 120-year-old Sojourners.
  - Every gnome marries at 32 and leaves the tribe at 64.
- **Goblins** (Icelandic):
  - A Ska clergy rules Bondi peasants.
  - Their dogma: an untouched earth was Paradise, lost through the Owl's knowledge; tools are sin, and those who extract from the earth must be exterminated.
  - Malm crystals made from radioactive Gryti keep the Bondi dying at 25 and lengthen the Ska's lives.
  - Their huge drums are the Tromma. They hunt the Ormur.
  - Their weakness: "a disunited wreck".
- **Ilargians,** the moon elves (Basque):
  - Built the ancient empires above and below ground, then left for a cavern inside the moon.
  - They govern in Hogei of 20 to 40 by vote. Their speaker, the Buruzagi, is chosen by lot.
  - In a crisis a single leader, the Jainko, is drawn by lot, then killed after the crisis to become a martyr, a Hildo.
  - The GDD: "They never marry".
- **Ants:** a sentient queen and hives run by pheromones.
- **Humans** (thin):
  - Their civilisation was wood and animal products; iron was very rare.
  - They feared caves, because oozes lived there. The freeze killed the oozes, and only then could people go below.
  - They knew underground peoples only from myth.
  - Their curse is "Balgur's Breath".
  - In the town they divide into Traditionalists (who keep the Topside ways) and those who embrace change.
- **Mundril,** the Dark Tongue of the deeps (from Tibetan): a lexicon of about 150 words and a rule for compounding them (Balgur, "the Burning Eye"). The days of the week are named in it, after the creation story.
- **Elsewhere:** kobolds (a den with farms and crafts), pirates on the underground seas, Lunar invaders of the frozen surface, and Topsiders (holdouts who burn books to keep warm).

## Places and what they yield

- **Layers:** the frozen surface (Topside, the Great Library), the Deeplands (levels 1 to 20, with towns at given depths), the underground sea and ocean trench, the moon, other planes.
- **Depth themes** (Feature List):
  - 1: topside carnivores, goblins, lunars
  - 2: mutant insects
  - 3: night creatures
  - 5: cave insects
  - 7: oozes
  - 9: incorporeals
  - 10: Balgur's mutations
  - 12: clockwork
  - 15: demons
  - 17: insanities
- **The Deep Ways** (Places and Areas): "Ancient underground trade routes of the Lunar Elves", now infested, with outposts, farms and fishing huts along them.
- **Ruins:** the Ancients (everyone before Ilargia's death) left empires. There are abandoned dwarven, human and gnomish cities, a ghost city of dwarves, an automaton city, a city of ice, and buried colossi, the cadavers of gods' avatars.
- **Economy facts:**
  - Wood is rare: from roots, the surface, and lit zones. Oil is the fuel.
  - Salt is precious, perhaps money.
  - Fish is the core protein. Brine is common and fresh water scarce.
  - Beasts of burden, not wheels.
  - Glass is needed to hold solar power.
  - Certain raw materials are always foreign.
- **The Area template** (Places and Areas): Lead Denizens, Roles, Buildings, Layout, Env, Mon1, Mon2, Tough, Friend, Hunt, Farm, Gather, Mine, Herd, Traps, Need, Gives. It is filled in for a kobold den, an ant mound, a goblin village, frozen ledges, a salt mine, a pirate base, a dry seabed and lava tubes.
- **Building:** only "charmed" areas allow building quickly, and that is where cities are (GDD).

## Communities

**The model** (GDD): "A community is made of Members with Skills who take on Roles. Labor Members and Traders use Territory to generate Resources, which are consumed by Crafters to generate Goods." Neither the player nor the community advances without the other.

**What a town has:**
- **Morale:** Leadership, Security, Leisure and Family. It scales every service.
- **Favour,** from −3 (kill on sight) to +7 (grand martial), with an "allegiance line" at +3/+4.
- **What it makes:** "The composition of a town is dictated by the Culture." "Every community specializes in something." A town works whatever lies near it until trade routes reach it. "Very small towns should have a central source of income" (Community Events).
- **Traders** come only when trader capacity falls short of the town's needs. "There is no actual gold economy" (Minetest), but elsewhere salt and coins.
- **Its people:**
  - Traits, habits (daily lists), likes and dislikes.
  - "30% have a secret".
  - About 60 secrets and weaknesses usable as leverage (Minetest, Appendix C).
  - The graveyard keeps names and causes of death.
  - Rooms are named after notable deaths ("Three Goblin Hollow").
- **Problems:** a grammar of problems and solutions (Minetest, Appendix A). Situations come at growth thresholds. Events open with omens (the RisenDead template).
- **Encounters:** funerals, pilgrims, refugees, a ghost who doesn't know centuries have passed.
- **CaveCraft:**
  - Stability is the lowest of four pillars: Security, Health, Social, Beliefs.
  - Ranked social roles; respect earned by challenges and usefulness.
  - Every skill carries a superstition.
- **The Story's founding sequence:**
  1. The player arrives.
  2. Slavers demand a tithe.
  3. An attack is repelled, with losses.
  4. The dead are buried, and how is a choice: buried here, burned, smoked and stored, or carried up to the old graveyards.
  5. A river is found.
  6. The city is founded.
- **Notoriety:** the player rises from known, to a council member breaking tie votes, to leader with a steward.

## community today

- **Kettlewater** (`canonData.js`) is a surface town in a world called the Brede: a lake, sheep, wolves, pine woods and charcoal, a kingdom. It contradicts every Flogue premise. Ken, 5 Dec 2026: "fine for testing".
- **The canon's shape** is one world, one region, one culture, one settlement. `Flogue Canon.md` lists what it lacks:
  - layers of place;
  - several peoples;
  - norms;
  - opinion sets;
  - a lexicon;
  - history in layers.
- **`Flogue Cultures.md`:**
  - A culture holds the defaults and a person holds only the differences.
  - 15 norm dimensions, each with stance, strength, enforcement and penalty.
  - Superstitions.
  - Knots: a relationship that pulls both ways.
  - Tolerated exceptions.
- **`Flogue Exploration.md`:**
  - People are the map.
  - Culture is a lock.
  - Lore that changes minds.
- **The minds** (`NPC Minds.md`):
  - The sim owns facts, the mind (Claude) owns the voice, the author (Ken) owns the world bible.
  - Context comes in layers, L0 World and L1 Place first, so the world bible is the cached prefix of every call.
  - Aripog's recipe chain: World, Region, Race, Culture, Customs, Settlement, Happening.

## vox today

- Towns are in caverns, with 20 residents and 3 visiting traders.
- 4 towns in 5 have a magic sun, hoisted each dawn; the council sets its hours.
- Every town has a well; river, lake and fishing are left out.
- Farms are fungus fields.
- The folk are man, elf and dwarf, in households of one folk each.
- Floors are planks and oak.
- Dungeon themes: crypt, sewer, cistern, cave, mines.
- Monsters: goblins, kobolds, the undead, cultists, smugglers, cutthroats.

## Legacies, professions and guilds (read 11 Dec 2026)

Searched for Ken's notes on what each Legacy and profession was meant to be (Axes.md). No document goes through them one by one; the GDD's Legacies section says "See dataLegacy.js for all details", so `flogue/src/dataLegacy.js`'s comments are the fullest record. What the documents add:
- **Counts:** the GDD says 24 Legacies, the Feature And Issue List 25, the code 26. The GDD's major capabilities: taming, possess, build constructs, sneak, mega-planting, mega-healing, mind-bending, planar control, habeology, time control, trap building.
- **Legacies not in the code** (Feature And Issue List): Brewer (pearls, one per level, needed in every potion), Caveman (club and rock, frightened of the supernatural, eats anything he kills), MacGyver (picks up anything and uses it, so strong he destroys it, even spells), Stitcher (builds creatures from monsters' body parts, each part housing a capability). Bruiser and Bowman are other names for brawler and archer.
- **Legacy notes:** the archer aims at a monster's eye, mouth, ankle or ring finger; kneels to resist missiles. The possessor hides in coffins and chests. Ninja and bruiser throw enemies into traps. Every Legacy hero had a Nemesis, met in the world as a named Lich. Some Legacies speak many languages. Balance: each class's specialty should make a third of enemies easier, a third standard, a third harder. At level 10, perhaps a second class.
- **Professions:** "~25 disciplines: 5 you, 10 village, 5 trader, 5 lost" (GDD). The GDD's Role Mix: ruler, commanders, soldiers, scouts, spies, leisure (artists, taverns, theaters), trader, laborers (farmer, shepherd, miner, hunter, fisher), craftsmen (armorer, weaponsmith, bowyer, grocer, cook, tailor, lapidary, cobbler, jeweler, brewer, clothier, scribe, glassblower), wisdomers (librarian, teacher, priest, scribe), healers, homemakers. The Tech Tree orders them by level, and its crafts "might just open up when you discover the skill".
- **Guilds** (GDD): "Each role may have a formal or informal association together called a Guild. The very first person to become each profession by default also becomes the head of that professions guild." Guilds take different forms; tamed creatures can join the guard. "Simplest is if you are NEVER in a role that matters."
- **Culture-specific jobs** (Story): the dwarves' structural engineers (monuments, dams, siege works), trap makers, essentists (who know underground materials and make mining gear), spear fishers, freed slaves. The gnomes have one job, Machinist; their soul gnostic is doctor and keeper of wellbeing; at 64 they become itinerant tinkers.
