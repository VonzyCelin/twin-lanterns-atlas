# Twin Lanterns Atlas — Spot the Difference

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/VonzyCelin/twin-lanterns-atlas/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/VonzyCelin/twin-lanterns-atlas/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>

Sixteen hand-painted scenes, **192 differences**, four ways to play — and not a
single image file. Every painting is drawn in code on a canvas, twice: once as
the original, once as its twin with twelve quiet changes. Your job is to catch
every lie the twin tells.

![Mid-game in Lantern Harbor](screenshots/1-lantern-harbor.jpg)

## The atlas

| # | Scene | | # | Scene |
|---|-------|-|---|-------|
| 1 | Lantern Harbor | | 9 | Coral Reef |
| 2 | The Tea House | | 10 | The Clocktower |
| 3 | The Observatory | | 11 | Autumn Library |
| 4 | The Glasshouse | | 12 | Moon Festival |
| 5 | Night Market | | 13 | Alpine Cable Car |
| 6 | Lighthouse Cove | | 14 | The Spice Bazaar |
| 7 | Snow Shrine | | 15 | Rainy Tram Street |
| 8 | Desert Caravan | | 16 | Starship Garden |

Each scene hides exactly **12 differences** — a moon that changes shape, a cat
that vanishes, a sign whose glyph swaps, a sail that turns teal. Finish a
scene to unlock the next, earn up to ★★★ per scene, and chart the whole atlas
in your journal (progress is saved in your browser).

![The atlas](screenshots/3-atlas.jpg)

## Four modes

- **🌿 Relaxed** — no clock, 5 hints, gentle misclicks. Learn the paintings.
- **⏱ Timed** — 3:00 countdown, time bonus for every second to spare, 3 hints.
- **🎯 Expert** — no hints, tight hit-zones, heavy misclick penalties. For sharp eyes only.
- **📅 Daily Seed** — a date-seeded puzzle: one scene, 8 of its 12 differences
  in play, the same for everyone today.

![Expert blink-compare in the Alps](screenshots/2-expert-blink.jpg)

## Tools of the trade

- **Blink-compare** — hold `B` (or the button) and the twin flashes back to the
  original; whatever flickers is a difference.
- **Magnifier** — `M` for a 2.3× lens that follows your cursor.
- **Hints** — `H` rings a remaining difference, at a score cost.
- **Combo multiplier** — chain finds without a misclick to raise every find's
  value up to ×3.
- **Keyboard play** — arrow keys move a crosshair, `Enter` guesses.
- **Score breakdown** — base, combo bonus, time bonus, penalties and accuracy
  after every scene, with a star rating.
- **Sound** — WebAudio chimes that rise with your combo (mutable, no assets).

![Daily Seed score breakdown](screenshots/4-daily-breakdown.jpg)

## How it works

Each scene is a painter function that takes a variant flag: `paint(A)` where
`A(i)` is true when difference *i* applies to the twin panel. A seeded RNG is
reset before every paint, so both panels render identically except for the
twelve deliberate changes — which means every difference is guaranteed real,
in-bounds, and clickable. The game self-verifies: open
`game/index.html?verify=1` and it pixel-diffs all 16 scenes both ways and
reports how many pixels each difference actually changes.

## Run it

Open `game/index.html` in any desktop browser. No build step, no network,
works offline. `node main.ts` (Node 22+) assembles the make.fun dossier into
`/output` (or `$MAKEFUN_OUTPUT_DIR`).

## Layout

- `game/index.html`, `game/style.css`, `game/game.js` — the whole game
- `main.ts` — dossier builder entry point
- `vendor/makefun-game.ts` — make.fun kit, copied unchanged
- `screenshots/` — real renders of the game

MIT licensed. Painted with canvas, patience, and one sharp eye. 🏮
