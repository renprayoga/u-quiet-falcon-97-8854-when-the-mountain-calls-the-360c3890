[![Bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/renprayoga/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/renprayoga/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls: The ASCII Roguelike

An original desktop browser ASCII roguelike. One adventurer (`@`) crosses a seeded
mountain pass of **nine connected regions**, one keyboard turn at a time. Each seed
sets a single quest — **recover a relic, break a curse, or drive out a beast** — and
a true clue names the target, its region, and the gear that gets you past the danger.
Death ends the run, and the run reports its outcome.

Built for the [make.fun bounty](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

## Play

Serve it locally and open it in desktop Chrome (no network needed):

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` through any static file server. Deterministic seeds:
`?seed=7` fixes the pass, the quest and the clue. Screenshot scenes:
`?shot=start|play|return|end&seed=7`.

## How it plays

- **Move** — arrows, WASD, or HJKL. One keypress is one turn; every foe then moves.
- **Fight** — bump into a foe to attack. High ground (`^`) adds +1 damage.
- **Tactical encounters** — every ordinary fight offers a real choice, shown in the
  encounter panel: attack, **lure** a wolf or goat away with a ration (`F`), **raise
  the torch** to scare a wolf or wraith (`T`), **pay a bandit's toll** (`B`), hold a
  choke point, or **wait** (`.`) and let the foe come to you. Wolf packs hit +1 when
  two of them reach you, so splitting the pack first matters.
- **Gear gates danger** — `ROPE` crosses the Swift River, `CRAMPONS` stop you sliding
  on the Frozen Lake, `TORCH` lights the Dark Cave and halves a wraith's bite,
  `BLADE` adds +1 damage, `CHARM` breaks the Curse-Heart. Gear is found in caches
  (`+`) along the pass.
- **The pass changes behind you** — walk back through a region you already crossed
  and rockfall has buried the old trail, a fresh gap has opened, and new foes have
  moved in. The map, the log and the region line all say so.
- **Quest** — reach region 9 and settle it: lift the Ember Relic (`&`), shatter the
  Curse-Heart (`%`, needs the `CHARM`), or slay the Beast (`B`).
- **Death ends the run** — the end screen reports the quest, seed, regions crossed,
  turns, foes slain and gear carried. `N` starts a new seed.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` with the vendored make.fun library.
- `game/index.html` + `game/src/` — the game, plain static files, no build step:
  - `config.js` — tuning, the nine regions, quests, gear, foes, palette.
  - `random.js` — seeded RNG (mulberry32); the same seed gives the same pass.
  - `world.js` — region generation, quest, gear, turn rules, encounters, the
    changed pass on the way back, win/lose.
  - `render.js` — the ASCII grid, the quest/clue/gear/log side panel, screens.
  - `input.js` — keyboard: movement plus one-shot action keys.
  - `shots.js` — deterministic screenshot scenes played by a real autopilot.
  - `main.js` — boot, screens, the turn loop.
- `vendor/makefun-game.ts` — make.fun's game library, vendored unchanged.
- `screenshots/` — four real renders of the game's own code (cover first).

## Art

All art is original ASCII drawn by the game's own code — no external asset packs
are used, so there is nothing to credit from itch.io. The game is an original
roguelike, not a fork or port of an existing one; no general-purpose library is
bundled.

## License

MIT — see [LICENSE](LICENSE).
