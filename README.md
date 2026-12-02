# sunpatch-garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/jolly-heron-77-5419/sunpatch-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/jolly-heron-77-5419/sunpatch-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Sunpatch Garden is a cozy seasonal gardening game that runs offline in a desktop browser. Plant six crops across twelve beds, water them with the can in your hand, and harvest for coins as spring, summer, autumn and winter roll by — each season with its own palette, weather and favourite crops. Rain waters every bed for free, weeds choke growth, aphids slow plants down, and a plant left dry for two days wilts. A full year is 20 days; earn 300 coins for the Master Gardener rating.

## How to play

- **Plant** — **1–6** pick a seed (carrot, strawberry, tomato, sunflower, corn, pumpkin), click an empty bed to sow it. Click a seed card again to buy more.
- **Water** — **Q** takes the watering can; click a planted bed to water it. Watered beds grow when the day ends; dry ones barely grow.
- **Harvest** — click a ripe crop (READY!) to sell it for coins.
- **Weeds & aphids** — click a weed to pull it, click aphids to shoo them off.
- **Trowel** — **E** clears a wilted plant.
- **End Day** — **Space** / **Enter** or the 🌙 End Day button grows the garden, draws tomorrow's weather and may sprout trouble.
- **Pause** — **P** or **Esc** · **M** mutes (in-game)

Seasons change every 5 days. Crops grow 1.5× in their favourite season and 0.6× in the one they hate — plant with the calendar in mind, and harvest before the winter snow.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080/ in desktop Chrome. No build step, no network requests: `game/` is plain static files. Add `?shot=plant|grow|harvest|seasons` (and `&seed=N`) to the URL for a staged scene, or `node main.ts` to produce the submission bundle.

---

<sub>Entered on [make.fun](https://make.fun/?ref=app9czp7&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
