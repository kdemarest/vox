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
			"summary": "Whether a person or thing is in a place (a carried thing is where its holder is).",
			"args": [
				{
					"id": "who",
					"type": "located",
					"optional": false
				},
				{
					"id": "place",
					"type": "place",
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
			"summary": "A person's job, in words: \"farmer\", \"farm hand\", \"priest\"; a child's is \"baby\", \"toddler\" or \"child\".",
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
			"summary": "The traveller goes to an Area, and those following them go too; the journey takes hours (2 within a region, 8 to another). A settlement there is built when first come to.",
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
			"summary": "Make a thing of your own work, at once, into your hands (a stand-in until making takes time at a workplace: the Activities kit). thing is its new id; name, what it is called.",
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
					"type": "text",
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
