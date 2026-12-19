Module.add('verbContract',function() {

	// Community's verbs (community/verbs.js, Verbs.hash), copied by node tools/community.js --contract: what vox's
	// verbs (js/verbs.js) adhere to, by name, kind and arguments (Ken, 13 Dec 2026). Not written by hand: run the
	// tool again when community's verbs change (it fails, naming the difference, until then).
	let VerbContract = {
		"has": {
			"kind": "query",
			"summary": "Whether a person carries a thing. A thing a quest makes (its makes) and hasn't made yet is carried by no one.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "thing",
					"type": "thingOrMade",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"salt": {
			"kind": "query",
			"summary": "How much salt a person carries, in whole measures (salt is money; the town names its measure: measure).",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"isAt": {
			"kind": "query",
			"summary": "Whether a person or thing is in a place, or in an Area (a carried thing is where its holder is).",
			"args": [
				{
					"id": "who",
					"type": "located",
					"optional": false
				},
				{
					"id": "place",
					"type": "placeOrArea",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"whereIs": {
			"kind": "query",
			"summary": "The place a person or thing is in: the smallest one around them, or null when outdoors; for one in an Area beyond town, the Area's id.",
			"args": [
				{
					"id": "who",
					"type": "located",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"inReach": {
			"kind": "query",
			"summary": "Whether two are close enough to hand something over, open it, or talk: in one place no bigger than a building, or a step apart. Giving, paying, taking, opening, closing, persuading and talking all need it.",
			"args": [
				{
					"id": "who",
					"type": "located",
					"optional": false
				},
				{
					"id": "other",
					"type": "located",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"isAlive": {
			"kind": "query",
			"summary": "Whether a person is alive.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"doing": {
			"kind": "query",
			"summary": "What a person is doing now, and where: by their daily routine (until is the hour it ends), or an errand they were sent on with goTo (until is null: until resume()). On an errand, someone breaks off to eat or sleep when a need runs low (activity eat or sleep, until null), then goes back. at is a place's id, or the person or thing they walk to; null when not yet known.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"who is dead"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"mood": {
			"kind": "query",
			"summary": "How a person feels: their mood (0 to 100, 50 is even) in a word, and their needs (each 0, empty, to 100, full). Thoughts move the mood; low needs bring bad ones.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"who is dead"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"job": {
			"kind": "query",
			"summary": "A person's job, in words: \"farmer\", \"farm hand\", \"priest\"; a minor's is \"baby\" (under 2), \"toddler\" (2 and 3), \"child\" (to 12) or \"teen\".",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"measure": {
			"kind": "query",
			"summary": "An amount of salt, as it is said: \"1 salt\", \"10 salt\". Use it in any line that names a price.",
			"args": [
				{
					"id": "amount",
					"type": "amount",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"name": {
			"kind": "query",
			"summary": "A person's full name, as people say it: \"Jagna Waller\".",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"age": {
			"kind": "query",
			"summary": "A person's age in years.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"gender": {
			"kind": "query",
			"summary": "A person's gender.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"skill": {
			"kind": "query",
			"summary": "How good a person is at their job.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"who is a child, or has no trade"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"isOpen": {
			"kind": "query",
			"summary": "Whether a door, chest or the like is open.",
			"args": [
				{
					"id": "thing",
					"type": "thing",
					"optional": false
				}
			],
			"refuses": [
				"the thing doesn't open"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"quest": {
			"kind": "query",
			"summary": "Where a quest stands: its stage (null until it starts) and whether it is waiting to start, running, complete or failed.",
			"args": [
				{
					"id": "quest",
					"type": "quest",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"relation": {
			"kind": "query",
			"summary": "What `other` is to `who`: \"mother\" means other is who's mother. Family first, then the home and the workplace they share; null for none.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "other",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"feeling": {
			"kind": "query",
			"summary": "How who feels about other, from -100 (hatred) to 100 (love); 0 when they have no feelings about them.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "other",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"members": {
			"kind": "query",
			"summary": "Who belongs to a guild.",
			"args": [
				{
					"id": "guild",
					"type": "guild",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"officeHolder": {
			"kind": "query",
			"summary": "Who holds an office of the town now, or null when no one does.",
			"args": [
				{
					"id": "office",
					"type": "office",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"time": {
			"kind": "query",
			"summary": "The game's day (from 0) and time of day.",
			"args": [],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"help": {
			"kind": "query",
			"summary": "The manual: help() lists its topics, help('verbs') every verb, help('give') one verb in full.",
			"args": [
				{
					"id": "topic",
					"type": "topic",
					"optional": true
				}
			],
			"refuses": [
				"there is no such topic"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"legacyLevel": {
			"kind": "query",
			"summary": "The level of one of the traveller's Legacies: 0 when they haven't it, else 1 and up.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "legacy",
					"type": "legacy",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"give": {
			"kind": "action",
			"summary": "Hand a thing you carry to someone.",
			"args": [
				{
					"id": "from",
					"type": "person",
					"optional": false
				},
				{
					"id": "to",
					"type": "person",
					"optional": false
				},
				{
					"id": "thing",
					"type": "thing",
					"optional": false
				}
			],
			"refuses": [
				"either is dead",
				"from and to are the same person",
				"from doesn't carry the thing",
				"to is out of from's reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"pay": {
			"kind": "action",
			"summary": "Give someone salt (money).",
			"args": [
				{
					"id": "from",
					"type": "person",
					"optional": false
				},
				{
					"id": "to",
					"type": "person",
					"optional": false
				},
				{
					"id": "amount",
					"type": "amount",
					"optional": false
				}
			],
			"refuses": [
				"either is dead",
				"from and to are the same person",
				"from carries less salt than the amount",
				"to is out of from's reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"take": {
			"kind": "action",
			"summary": "Pick up a thing no one carries.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "thing",
					"type": "thing",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"someone carries the thing (to get it from them, they give it)",
				"the thing is out of reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"drop": {
			"kind": "action",
			"summary": "Put down a thing you carry, where you stand.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "thing",
					"type": "thing",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"who doesn't carry the thing"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"goTo": {
			"kind": "action",
			"summary": "Walk to a place, a person or a thing, and stay there, instead of the daily routine, until resume(). A person is followed as they walk; so is a carried thing's holder.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "to",
					"type": "destination",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"who is the player, and the caller isn't (the player moves themselves)",
				"to is who",
				"to is dead"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"resume": {
			"kind": "action",
			"summary": "Go back to the daily routine after goTo() or follow(); one following the traveller beyond town goes home.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"who is already following their routine"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"open": {
			"kind": "action",
			"summary": "Open a door, chest or the like.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "thing",
					"type": "thing",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"the thing doesn't open",
				"it is open already",
				"the thing is out of reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"close": {
			"kind": "action",
			"summary": "Close a door, chest or the like.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "thing",
					"type": "thing",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"the thing doesn't close",
				"it is closed already",
				"the thing is out of reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"persuade": {
			"kind": "action",
			"summary": "Try to talk someone round: the sim rolls, and returns whether it worked. It works (100 - difficulty + standing) times in 100, where standing is how the target stands toward the player (influence.js: their feeling, and a word from those they trust); others persuade at (100 - difficulty). A player who fails is after the target from then on (an aim).",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "target",
					"type": "person",
					"optional": false
				},
				{
					"id": "difficulty",
					"type": "difficulty",
					"optional": false
				}
			],
			"refuses": [
				"either is dead",
				"who and target are the same person",
				"target is out of who's reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"meet": {
			"kind": "action",
			"summary": "The traveller is with someone now: the one they talk with (talk.html, or vox when the player talks to someone). The sim remembers whom, and since when, until they talk with another or travel (world.presence).",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"who is the player",
				"who is dead",
				"who is in another Area than the traveller"
			],
			"callers": [
				"sim"
			]
		},
		"follow": {
			"kind": "action",
			"summary": "Go along with the traveller: where they travel, who goes too, until resume().",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "leader",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"either is dead",
				"leader isn't the traveller (only the traveller is followed, for now)",
				"who is the traveller",
				"who isn't of the town (for now)",
				"who already follows them",
				"leader is out of who's reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"hire": {
			"kind": "action",
			"summary": "The traveller hires a hireling, an adventurer for hire with their Legacy: its price (Hirelings.price, 1 salt), and they follow the traveller until dismissed. A visiting one becomes one of the town's own hirelings from then on.",
			"args": [
				{
					"id": "by",
					"type": "person",
					"optional": false
				},
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"either is dead",
				"by isn't the traveller (only the traveller hires)",
				"who is no hireling",
				"who is hired already",
				"by carries less than the price",
				"who is out of by's reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"dismiss": {
			"kind": "action",
			"summary": "The traveller dismisses a hireling they hired: they stop following and go back to their settlement and their day, for hire again.",
			"args": [
				{
					"id": "by",
					"type": "person",
					"optional": false
				},
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"either is dead",
				"by isn't the traveller",
				"who isn't a hireling the traveller hired"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"wait": {
			"kind": "action",
			"summary": "Let time pass, in hours: the traveller waits, and the world goes on.",
			"args": [
				{
					"id": "hours",
					"type": "hours",
					"optional": false
				}
			],
			"refuses": [
				"an actor other than the traveller (only the traveller makes time pass)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"travel": {
			"kind": "action",
			"summary": "The traveller goes to an Area, and those following them go too. The journey takes hours (2 within a region, 8 to another). A settlement there is built when first come to.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "to",
					"type": "area",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"who isn't the traveller (others follow them)",
				"who is there already",
				"the settlement there isn't built and its culture has no kit yet (tools/kit.js needKit writes it)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"fight": {
			"kind": "action",
			"summary": "Fight someone, or a foe a quest put where no one lives yet; outcome says how it ends (chosen, until the game has combat). Killed, a person is dead (raise() brings them back); a foe killed or subdued is beaten.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "target",
					"type": "opponent",
					"optional": false
				},
				{
					"id": "outcome",
					"type": "outcome",
					"optional": false
				}
			],
			"refuses": [
				"either is dead, or the foe is beaten",
				"who is the target",
				"the target is out of who's reach (inReach; a foe, in another Area)",
				"kill, and the target is plot: a quest needs them (World.plot)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"raise": {
			"kind": "action",
			"summary": "Bring someone dead back to life, with their household, work, kin and mind (Ken, 12 Dec 2026: \"we might raise them at any moment!\").",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"who isn't dead"
			],
			"callers": [
				"sim",
				"author"
			]
		},
		"acquire": {
			"kind": "action",
			"summary": "Get a thing someone has, by a way done rather than said (buy, bribe, steal, force...): it works, as chosen (Ken, 12 Dec 2026, d1). Someone of the world hands it over; from the outsider it lies with beyond town, it is taken.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "thing",
					"type": "thing",
					"optional": false
				},
				{
					"id": "how",
					"type": "way",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"who has it already",
				"no one has it (take it)",
				"its holder is dead",
				"it is out of who's reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"trade": {
			"kind": "action",
			"summary": "A trade agreed: who buys something partner makes for the price (it is made), or sells with a thing they carry for it. No gift: salt and thing change hands.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "partner",
					"type": "person",
					"optional": false
				},
				{
					"id": "price",
					"type": "price",
					"optional": false
				},
				{
					"id": "buy",
					"type": "text",
					"optional": true
				},
				{
					"id": "sell",
					"type": "thing",
					"optional": true
				}
			],
			"refuses": [
				"either is dead",
				"who trades with themselves",
				"neither or both of buy and sell",
				"the buyer carries less salt than the price",
				"who doesn't carry what they sell",
				"partner is out of who's reach (inReach)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"craft": {
			"kind": "action",
			"summary": "Make a thing of your own work, at once, into your hands (a stand-in until making takes time at a workplace: the Activities kit). thing is its new id; name, what it is called; kind, its item kind, once judged (tools/things.js).",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "thing",
					"type": "newThing",
					"optional": false
				},
				{
					"id": "name",
					"type": "text",
					"optional": false
				},
				{
					"id": "kind",
					"type": "itemKind",
					"optional": true
				}
			],
			"refuses": [
				"who is dead",
				"something already has the id"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"makeTome": {
			"kind": "action",
			"summary": "Make a tome, into someone's hands: a book of one trade at a level, such as \"Fisher II\", a fitting reward. Given to a worker of its trade, it stands on a glowing plinth where they work, and every worker of that trade in their settlement is that many steps more skilled while it stands there. thing is its new id.",
			"args": [
				{
					"id": "holder",
					"type": "person",
					"optional": false
				},
				{
					"id": "thing",
					"type": "newThing",
					"optional": false
				},
				{
					"id": "job",
					"type": "job",
					"optional": false
				},
				{
					"id": "level",
					"type": "tomeLevel",
					"optional": false
				}
			],
			"refuses": [
				"holder is dead",
				"something already has the id",
				"no tome teaches the job (only trades that make food, gear, buildings or potions have tomes)"
			],
			"callers": [
				"sim",
				"author"
			]
		},
		"feel": {
			"kind": "action",
			"summary": "Change how you feel about someone, with why: forgive (up), make peace (up), take a side (up for one, down for the other), fall out (down). by is the change, from -100 to 100.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "about",
					"type": "person",
					"optional": false
				},
				{
					"id": "by",
					"type": "delta",
					"optional": false
				},
				{
					"id": "why",
					"type": "text",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"about is who",
				"who is the traveller (the player's feelings are their own)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"changeMind": {
			"kind": "action",
			"summary": "Change your own mind: add or drop an opinion (add \"topic: stance\"; remove the topic, or the opinion as it stands), a goal or a limit (what you won't do), its words as they are; or your fear: overcome it (remove it), or come to fear something (one of the fears the world knows; one at most).",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "part",
					"type": "mindPart",
					"optional": false
				},
				{
					"id": "add",
					"type": "text",
					"optional": true
				},
				{
					"id": "remove",
					"type": "text",
					"optional": true
				}
			],
			"refuses": [
				"who is dead, or the traveller",
				"neither add nor remove",
				"an opinion added without \"topic: stance\"",
				"removing what isn't there"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"takeUpJob": {
			"kind": "action",
			"summary": "Take up a job, giving up the one you had, at the workplace for it in your settlement; your day follows the new job.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "job",
					"type": "job",
					"optional": false
				}
			],
			"refuses": [
				"who is dead, the traveller or a child",
				"a child's job",
				"it is their job already",
				"their settlement has no workplace for it"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"appoint": {
			"kind": "action",
			"summary": "Name someone to an office of the town: they hold it from now on, in place of whoever held it. by is who names them; how one comes to the office is the town's (its offices' how).",
			"args": [
				{
					"id": "by",
					"type": "person",
					"optional": false
				},
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "office",
					"type": "office",
					"optional": false
				}
			],
			"refuses": [
				"by or who is dead",
				"who holds it already",
				"who is a child"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"marry": {
			"kind": "action",
			"summary": "Marry someone: to moves into who's home.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "to",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"either is dead, or the traveller (who has no home in the sim yet)",
				"either is under the marrying age",
				"either is married (a widow or widower may marry again)",
				"they are kin",
				"they live in different settlements"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"separate": {
			"kind": "action",
			"summary": "End your marriage: you are no longer married. Where each lives is theirs to change (moveIn); children keep their parents.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"who isn't married (a late spouse's death ended it already)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"takeUpHabit": {
			"kind": "action",
			"summary": "Take up a habit: drinking, praying, visiting kin, shopping, playing, begging. It fills the hours you took your ease.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "habit",
					"type": "habit",
					"optional": false
				}
			],
			"refuses": [
				"who is dead, or the traveller",
				"they have taken it up already"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"giveUpHabit": {
			"kind": "action",
			"summary": "Give up a habit: drinking, praying, visiting kin, shopping, playing, begging. Those hours you take your ease at home instead.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "habit",
					"type": "habit",
					"optional": false
				}
			],
			"refuses": [
				"who is dead, or the traveller",
				"they have given it up already"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"joinGuild": {
			"kind": "action",
			"summary": "Join a guild of the world: you are its member from now on.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "guild",
					"type": "guild",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"they belong to it already"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"leaveGuild": {
			"kind": "action",
			"summary": "Leave a guild you belong to, or be put out of it.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "guild",
					"type": "guild",
					"optional": false
				}
			],
			"refuses": [
				"who is dead",
				"they don't belong to it"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"moveIn": {
			"kind": "action",
			"summary": "Move into another home: come home, move in with someone, leave your family's house; or leave for another settlement, to live in a home there. One who moves to another settlement works there: their job, if it has a workplace for it, or job.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "home",
					"type": "household",
					"optional": false
				},
				{
					"id": "job",
					"type": "job",
					"optional": true
				}
			],
			"refuses": [
				"who is dead, or the traveller",
				"it is their home already",
				"another settlement with no workplace for their job, and no job given that it has",
				"a child moving alone to another settlement"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"gainLegacy": {
			"kind": "action",
			"summary": "The traveller takes up a Legacy, at its first level.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "legacy",
					"type": "legacy",
					"optional": false
				}
			],
			"refuses": [
				"who isn't the traveller (only the traveller has Legacies, for now)",
				"they have it already"
			],
			"callers": [
				"sim",
				"author"
			]
		},
		"setLegacyLevel": {
			"kind": "action",
			"summary": "For a test: set one of the traveller's Legacies to a level; 0 takes it away.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "legacy",
					"type": "legacy",
					"optional": false
				},
				{
					"id": "level",
					"type": "level",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"test"
			]
		},
		"markQuestDone": {
			"kind": "action",
			"summary": "For a test: mark a quest card done, or not done again (it lifts its plot armour).",
			"args": [
				{
					"id": "card",
					"type": "card",
					"optional": false
				}
			],
			"refuses": [],
			"callers": [
				"test"
			]
		},
		"make": {
			"kind": "action",
			"summary": "Make a new thing, carried by someone, or lying in an Area beyond town: what a quest needs that the world doesn't have. name is what it is called, when its id won't do.",
			"args": [
				{
					"id": "thing",
					"type": "newThing",
					"optional": false
				},
				{
					"id": "holder",
					"type": "person",
					"optional": true
				},
				{
					"id": "name",
					"type": "text",
					"optional": true
				},
				{
					"id": "area",
					"type": "area",
					"optional": true
				}
			],
			"refuses": [
				"something already has the id",
				"neither or both of holder and area",
				"the holder is dead",
				"a quest makes a thing its makes doesn't list"
			],
			"callers": [
				"sim",
				"author"
			]
		},
		"move": {
			"kind": "action",
			"summary": "Move something promised to another holder, or to an Area: a change of its parent (Staging.md). A thing staged or real moves to someone or to an Area beyond town, and is made real if that is where the traveller is; a staged person or group moves to an Area.",
			"args": [
				{
					"id": "what",
					"type": "promised",
					"optional": false
				},
				{
					"id": "holder",
					"type": "person",
					"optional": true
				},
				{
					"id": "area",
					"type": "area",
					"optional": true
				}
			],
			"refuses": [
				"neither or both of holder and area",
				"what is an Area",
				"a holder for what isn't a thing",
				"the holder is dead",
				"what is a real person (they go by their own life) or a real group (vox's)",
				"a thing to lie in town",
				"a staged person into the traveller's Area (making a person real isn't built yet)"
			],
			"callers": [
				"sim",
				"author"
			]
		},
		"makePerson": {
			"kind": "action",
			"summary": "Bring someone new into the world, who isn't in it yet, of a culture of the world and from a place where it lives: in town, a visitor lodging at the tavern or the field; in an Area beyond town, someone met there (a fence at a camp, a goblin archer at a ford). who is what they are, as people would know them; entity what they are as vox shows them (a goblin archer: of the goblins, so of a goblin culture); secret what they hide; hold the quest card whose quest keeps them in town while it lasts.",
			"args": [
				{
					"id": "person",
					"type": "newPerson",
					"optional": false
				},
				{
					"id": "who",
					"type": "text",
					"optional": false
				},
				{
					"id": "at",
					"type": "area",
					"optional": false
				},
				{
					"id": "job",
					"type": "job",
					"optional": true
				},
				{
					"id": "entity",
					"type": "entity",
					"optional": true
				},
				{
					"id": "culture",
					"type": "culture",
					"optional": true
				},
				{
					"id": "secret",
					"type": "text",
					"optional": true
				},
				{
					"id": "hold",
					"type": "card",
					"optional": true
				}
			],
			"refuses": [
				"someone already has the id",
				"a child's is no job",
				"an entity kind with no mind yet (not of a people)",
				"a culture not of the entity's people",
				"no place of the world is home to the culture or people",
				"in town, nowhere to sleep (no tavern, no field)"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"setStage": {
			"kind": "action",
			"summary": "Move a quest on to a stage. Stages stick: a quest never goes back.",
			"args": [
				{
					"id": "quest",
					"type": "quest",
					"optional": false
				},
				{
					"id": "stage",
					"type": "stage",
					"optional": false
				}
			],
			"refuses": [
				"the quest isn't running",
				"it has no such stage",
				"it is at or past that stage",
				"the stage's when doesn't hold",
				"an actor sets only the stages that list one of its aliases in setBy"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		},
		"say": {
			"kind": "action",
			"summary": "Say something aloud, to someone or to whoever hears.",
			"args": [
				{
					"id": "who",
					"type": "person",
					"optional": false
				},
				{
					"id": "text",
					"type": "text",
					"optional": false
				},
				{
					"id": "to",
					"type": "person",
					"optional": true
				}
			],
			"refuses": [
				"who or to is dead",
				"to is who"
			],
			"callers": [
				"sim",
				"author",
				"actor"
			]
		}
	};

	return { VerbContract: VerbContract };
});
