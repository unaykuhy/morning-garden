# Morning Garden — 3D rebuild

A small, original gardening game about Maya and seven spring mornings. Tend twelve beds, grow six crops, deliver daily orders, and earn 500 coins before the season ends. A new garden starts on Day 3 with all twelve beds planted at mixed growth stages and the first two mornings reflected in the season's earnings. The rebuild uses a new save key so a previous version's sparse garden cannot replace this opening; subsequent 3D progress persists normally. The old save is left in storage.

Serve `game/` with any static server and open `index.html` in desktop Chrome. There is no build step, package install, remote asset, or network service in the game.

## What changed

The garden renders as actual 3D geometry in WebGL in a 1280×720 layout. Interaction defaults to a 640×360 backing buffer; screenshot automation can request one sharp 1280×720 frame with `window.morningGarden.hqShot()`. `game/js/render.js` builds the beds, six species at three stages, Maya and her carried watering can, pond, stall, compost bin, fence, scarecrow, bees, and butterflies. `game/js/webgl.js` supplies the small custom renderer: smooth meshes, curved leaves, depth testing, warm directional and ambient light, shadow mapping, and fog. Plants use multiple overlapping meshes and broad, shallow soil beds. The default camera looks across the garden from a low side angle; C selects a fixed view from behind Maya's starting direction. There is no camera orbit or zoom.

A real minified Three.js download could not be obtained because the sandbox proxy and direct DNS were unavailable, so the rebuild uses the permitted custom WebGL alternative. It loads no library or remote files. Canvas2D remains only for the six small seed-shop icons, outside the garden canvas.

The v1 planting, watering, harvest, soil, weather, shop, orders, audio, day progression, and bee logic is retained. Integration changes connect the WebGL canvas, projected pointer targets and Maya label, C camera control, three additional opening crops, and the new save key. The HTML HUD keeps its structure and panels.

## HUD click fix

An external browser playtest reached seed selection, then timed out clicking the visible lettuce button. The canvas and HUD now have explicit stacking layers inside an isolated stage: the interactive garden stays below the HUD, while labels and button decorations ignore pointer events. Canvas bed input remains bound only to the garden canvas. Existing click handlers cover seed selection, tools, purchases, End Day, Sell all, Deliver, sound, and help.

The earlier animation cap and timer yield did **not** fix software-rendering contention. A subsequent external PERF2 browser playtest, reported by Muse, passed the lettuce click, planting, watering, harvest, Daily Order, compost, buying seeds, and pond refill. It then failed the unchanged 220 ms WASD check: Maya moved zero units while animation callbacks were delayed by GPU work. PERF3 addresses that remaining scheduling and rendering cost.

The original DOM order already put HUD panels after the canvas. Explicit layering addresses possible hit-test interference, but it was not evidence of responsive rendering. Before the ground detail update below, the renderer stub reported 3,157–6,229 draw calls per frame without instancing and 27 with instancing. Those counts do not measure browser responsiveness.

## PERF3 rendering and responsiveness

PERF3 changes only `game/js/main.js`, `game/js/render.js`, `game/js/webgl.js`, and this README. Gameplay actions, growth rules, HUD, input handlers, crop models, Maya, landmarks, and both cameras keep their existing definitions. All test scripts, including the 220 ms WASD assertion in `scripts/playtest.mjs`, are unchanged by this fix.

Muse measured only 9–16 ms of CPU submission per draw but approximately 1 second between animation callbacks in forced cheap mode and 3 seconds in full mode. The previous `gl.finish()` measurement reported 60–85 ms and did not reliably select cheap mode. Those are externally reported measurements of the prior version, not PERF3 timings.

- Cheap mode is now the constructor default: `cheap=true`, 640×360 backing buffer, 256×256 shadow map, and one shadow sample. Both color shader variants compile with `CHEAP` from the start. The `gl.finish()` benchmark, 80 ms threshold, deferred switching, and shader recompilation are removed. Logical projection and picking remain 1280×720; the context retains `antialias:false` and `preserveDrawingBuffer:true`.
- Input, simulation, audio, and dirty HUD updates run on every animation callback and an independent nominal 60 Hz timer. They share one elapsed-time clock, so a timer and animation callback never count the same time twice. There is at most one recurring simulation timer and one pending animation callback; delayed compositor callbacks cannot stop timer-driven state updates.
- Gameplay changes, Maya movement, and camera revisions preserve `dirty` until the next available animation callback draws them. Pure ambient animation draws only after at least 2,000 ms since the last draw. Every draw resets that interval, preventing an ambient redraw immediately after an action. Skipped draws preserve the canvas image.
- Each grass tuft retains two of its five blades; bed clumps and path gravel retain a deterministic one-third subset. All original random samples are still consumed, preserving later scenery placement and the positions and colors of retained pieces. Tuft coverage, procedural ground materials, damp soil shading, flowers, shoreline stones, beds, crops, trees, and structures remain. Tiny meadow/lily flower centers, fence nails, and shoreline stones also skip the shadow pass. Existing shadow caching remains.

The same opening scene was counted before and after with the shipped renderer and a WebGL stub:

| Count | Before | PERF3 |
| --- | ---: | ---: |
| Scene entries, including groups and hidden pools | 6,180 | 4,165 |
| Visible geometry meshes | 5,832 | 3,817 |
| Shadow casters | 1,613 | 1,525 |

That removes 2,015 detail meshes (32.6% of scene entries). `render.performanceStats()` exposes quality, backing dimensions, shadow size/taps, frame/shadow-pass counts, and these mesh counts. It deliberately reports no estimated GPU duration.

All three required commands pass: `node scripts/test-systems.mjs`, `node scripts/test-render.mjs`, and `node scripts/test-hud.mjs`. The renderer test submits 41 instanced draw calls at each crop stage, below its limit of 50. Additional in-memory checks verify cheap shaders and targets on the first draw, shadow-cache reuse, one pending callback/timer, ambient intervals of at least two seconds, and immediate dirty action/camera draws. With animation callbacks withheld for 220 ms, a VM simulation using the shipped main loop and input module moves Maya left by 37.92 units through timer ticks; an older callback timestamp also leaves her position unchanged after key release. This is functional scheduling evidence, not a browser/GPU performance measurement.

The sandbox's previously attempted Chromium binaries abort on denied socket operations before opening a page. No browser launch, fresh screenshot capture, or full Playwright run was attempted for PERF3. Muse's external 16/16 browser run, actual 220 ms WASD behavior, GPU frame time, shader compilation, and visual comparison of all three screenshots remain unverified here. Existing screenshots are preserved. No commit or push was made.

## Sharp screenshot capture

`window.morningGarden.hqShot()` renders the live game state once using the full shader (without `CHEAP`), a 1280×720 canvas backing buffer, and a 1024×1024 shadow map. It does not reload, reset, or mutate the garden state. It returns a Promise that resolves to `{width:1280,height:720,quality:'full'}` after two animation-frame callbacks, allowing a browser paint opportunity before capture. In the playtest, await it immediately before each screenshot:

```js
await page.evaluate(() => window.morningGarden.hqShot());
await page.screenshot({ path: screenshotPath });
```

The full frame stays visible until the next dirty gameplay redraw, which restores the 640×360 cheap mode for interaction. The three required Node tests pass after this change. Browser invocation of `hqShot()`, WebGL shader compilation at full quality, and newly captured sharp screenshots remain unverified in this sandbox.

## Ground, pond, and bed soil visuals

The earlier ground-detail update introduced the following features; PERF3 retains them while reducing the number of tiny detail pieces as described above.

- **Grass and paths:** deterministic procedural materials add broad grass colour gradients, warm and cool patches, fine ground grain, and mottled dirt with gravel specks. Low grass hummocks, separate curved grass blades and tufts, small wildflowers, and physical pebbles add detail around the fence, inside the garden margins, and through the paths between beds. Feathered contact shadows anchor the stall, compost, fence, and trees; the directional shadow filter spreads slightly wider on ground materials.
- **Pond:** the center moves from logical `(940, 490)` to `(994, 492)`. Its compact, irregular stone shoreline leaves a clear dirt-path gap beside the rightmost beds. Varied stones, moss, grouped reeds and cattails, lily pads, blossoms, and the existing ripples make it a separate feature. Its projected center remains inside the original refill hit region and clear of the HUD in both cameras; input and canvas dimensions are unchanged.
- **Bed soil:** the soil surface and clumps use granular, varied earth shading, with scattered stones, fine furrows, and tiny shoots at the bed rims. Existing moisture values continuously drive darker irregular damp patches and subtle damp highlights. Watering, rain, and drying therefore change the soil material without changing simulation state or replacing crop geometry. New blades and clumps use lightweight geometry; opaque detail stays instanced.

The current required systems, renderer, and HUD tests pass. After PERF3 the renderer stub reports 3,568–6,640 fallback draw calls and **41 instanced draw calls** at every tested crop stage. It checks finite geometry, stable scene reuse, both cameras, landmark hit regions, and all crop stages; it does not compile GLSL or inspect rendered pixels.

All three existing screenshots are preserved and predate the new ground details. Earlier packaging verification ran twice from `/` with source writes denied by Node permissions and produced identical bytes and a complete dossier. Packaging was not rerun for PERF3; a literal read-only `/bot` mount remains unverified.

## Controls

- Click a seed card, then an empty bed to plant.
- Use 1–4 for Seeds, Watering Can, Harvest Basket, and Shovel.
- Click a bed or press Space to use the selected tool. A mature bed yields four crops.
- Click the pond or press R to refill. The shovel adds compost; Shift + shovel clears a crop.
- WASD or arrow keys move Maya; clicking the path also moves her.
- C toggles the fixed side and back cameras.
- Sell picked crops from the harvest basket. Deliver requested crops before selling to earn the daily bonus.
- End Day or E advances the garden. Water, tank contents, and fertility persist. Rain waters every bed, sunshine helps sunflowers, and landing bees boost growth.
- The ? button contains help and New Garden. Sound is synthesized with WebAudio after the first gesture; the sound button mutes it.

## Local verification

`node scripts/test-systems.mjs` **passes**. It checks the shipped gameplay action handlers and crop/soil/weather/shop modules, including planting, watering, harvesting, End Day, orders, soil carryover, controls, and a complete attainable season (1,302 coins earned). All original assertions remain; the planting setup now explicitly clears its test bed because the opening garden is full. It also asserts that all twelve opening beds contain crops.

`node scripts/test-render.mjs` **passes**. It checks scene construction for all eighteen species/stage combinations, finite geometry and transforms, stable mesh reuse, and projected picking in both cameras using a WebGL stub. It does not compile shaders or verify pixels on a GPU.

`node scripts/test-hud.mjs` **passes**. It dispatches clicks through the shipped UI listeners for all seed selections, tool buttons, purchases, End Day, Sell all, Deliver, mute, and help. It checks listener preservation after HUD updates, modal handling, and scaled canvas routing for all beds and landmarks. It also runs the actual main loop with captured animation callbacks to verify that HUD changes precede drawing and both fast and simulated slow frames yield between redraws. Its minimal DOM does not verify browser layout or pointer hit testing.

`PLAYWRIGHT_MODULE=/path/to/playwright node scripts/playtest.mjs` runs the browser interaction test and captures three 1280×720 JPEG screenshots directly from the game. Browser temporary files stay under `.verification/`. Its bed and pond clicks now use projected world positions, with the gameplay assertions retained.

`node scripts/verify-output.mjs` **passed before PERF3**: `main.ts` ran twice from `/` with Node permissions denying source writes, produced identical output bytes and a complete dossier, and matched the unchanged kit library. Packaging has not been rerun for this fix. A literal read-only `/bot` mount has not been verified.

**Current browser limitation:** the earlier `/usr/bin/chromium-browser` launcher required a missing snap; the PERF2 attempt also checked installed browser binaries directly, which abort on denied socket operations before a page opens. Muse's external PERF2 run now confirms that the lettuce click and subsequent interactions through pond refill pass, but its 220 ms WASD check failed. The full PERF3 browser playtest and screenshot capture must run outside this sandbox; no PERF3 browser responsiveness or visual result is claimed here.

The user reports that `screenshots/01-morning-garden.jpg` is an approved real browser capture of the detailed 3D side view. It is preserved. All three screenshots need fresh captures outside this sandbox to show the ground, pond, and soil update; screenshots 02 and 03 also retain their earlier retake requirement.
