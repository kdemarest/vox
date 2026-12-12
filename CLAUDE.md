# vox

Before making a new area, a new part of one (a room's purpose, a trap, decor, a block, a feature, a
space of a new kind), or changing how areas are built: read `design.md`, "Kits: the objective", with
its rules k1–k3 and its two checklists ("A new area type" and "A new part of an area"). In short:
- A new thing is made with its kit. When the kit can't make it, the kit grows, and every area can then
  have it. It is never built one-off inside the thing that needs it (Ken, 11 Dec 2026).
- An organizer builds only its shape and records its spaces, connectors and sites; everything after
  is the one Finish's (`js/finish.js`). A step it skips is listed in its `skips` with the reason.
- Steps read the composition's sites (SiteNames, `js/finish.js`), never one organizer's records.
- Every behaviour is data (a table's row: flags and numbers), never code keyed to a kind.
- A space of a new kind is a row of SpaceKinds (`js/spaceKinds.js`), built only with SpaceCtx's verbs at a size of its own; an organizer stands it as one of its spaces (the Massive: a row of MassiveDistricts, `js/organizeMassive.js`).

The workspace's rules (`../CLAUDE.md`) hold here too.
