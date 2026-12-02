# Morning Garden

A small, original gardening game about Maya and seven spring mornings. Tend twelve beds, grow six crops, deliver daily orders, and earn 500 coins before the season ends. The opening garden is on Day 3, with the first two mornings already reflected in the season's earnings.

Serve `game/` with any static server and open `index.html` in desktop Chrome. There is no build step, package install, remote asset, or network service in the game.

## Controls

- Click a seed card, then an empty bed to plant.
- Use 1–4 for Seeds, Watering Can, Harvest Basket, and Shovel.
- Click a bed or press Space to use the selected tool. A mature bed yields four crops.
- Click the pond or press R to refill. The shovel adds compost; Shift + shovel clears a crop.
- WASD or arrow keys move Maya; clicking the path also moves her.
- Sell picked crops from the harvest basket. Deliver requested crops before selling to earn the daily bonus.
- End Day or E advances the garden. Water, tank contents, and fertility persist. Rain waters every bed, sunshine helps sunflowers, and landing bees boost growth.
- The ? button contains help and New Garden. Sound is synthesized with WebAudio after the first gesture; the sound button mutes it.

## Local verification

`node scripts/test-systems.mjs` checks the shipped gameplay action handlers and crop/soil/weather/shop modules, including a complete attainable season.

`PLAYWRIGHT_MODULE=/path/to/playwright node scripts/playtest.mjs` runs the browser interaction test and captures three 1280×720 JPEG screenshots directly from the game. Browser temporary files stay under `.verification/`.

`node scripts/verify-output.mjs` runs `main.ts` twice from `/` under source-write restrictions, compares output bytes, and verifies the dossier against the unchanged kit library. `--allow-incomplete` records the missing-screenshot failure without pretending it passed.

The current host denies Chromium's startup `shutdown` socket operation. Both cached Chromium and the installed system browser failed before loading the game, so this session has **no browser playtest or real screenshots**. The host also denies mount namespaces and chroot, so a literal read-only `/bot` mount could not be tested. The output check instead uses Node's permission model to deny source writes. The screenshot and complete-dossier checks remain blocked; no substitute images were generated.
