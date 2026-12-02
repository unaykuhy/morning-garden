# Morning Garden — 3D rebuild

A small, original gardening game about Maya and seven spring mornings. Tend twelve beds, grow six crops, deliver daily orders, and earn 500 coins before the season ends. A new garden starts on Day 3 with all twelve beds planted at mixed growth stages and the first two mornings reflected in the season's earnings. The rebuild uses a new save key so a previous version's sparse garden cannot replace this opening; subsequent 3D progress persists normally. The old save is left in storage.

Serve `game/` with any static server and open `index.html` in desktop Chrome. There is no build step, package install, remote asset, or network service in the game.

## What changed

The garden renders as actual 3D geometry in WebGL. Full resolution is the default: a 1280×720 canvas backing buffer, 1024×1024 shadow map, and full shader (`cheap=false`). Cheap mode is available through explicit quality selection, but is no longer the default following the revert on 2 December 2026 at about 21:16 WITA. Screenshot automation can still request one explicit full-resolution frame with `window.morningGarden.hqShot()`; ordinary gameplay already renders at full resolution. `game/js/render.js` builds the beds, six species at three stages, Maya and her carried watering can, pond, stall, compost bin, fence, scarecrow, bees, and butterflies. `game/js/webgl.js` supplies the small custom renderer: smooth meshes, curved leaves, depth testing, warm directional and ambient light, shadow mapping, and fog. Plants use multiple overlapping meshes and broad, shallow soil beds. The default camera looks across the garden from a low side angle; C selects a fixed view from behind Maya's starting direction. There is no camera orbit or zoom.

A real minified Three.js download could not be obtained because the sandbox proxy and direct DNS were unavailable, so the rebuild uses the permitted custom WebGL alternative. It loads no library or remote files. Canvas2D remains only for the six small seed-shop icons, outside the garden canvas.

The v1 planting, watering, harvest, soil, weather, shop, orders, audio, day progression, and bee logic is retained. Integration changes connect the WebGL canvas, projected pointer targets and Maya label, C camera control, three additional opening crops, and the new save key. The HTML HUD keeps its structure and panels.

## v2.2 — screenshot fixes

On 2 December 2026, about 22:15–22:31 WITA, v2.2 (`764a689`) fixed five screenshot defects: the weather card no longer clips “faster”; the tree no longer hides the title tagline; rain is clearly visible on Day 4; the seed stall is fully inside the back-camera frame; and Maya is framed near the beds. All three screenshots were retaken at full resolution that evening.

The browser playtest passed 17/17 on the pre-shotfix build. The v2.2 shotfix build was verified by a fresh screenshot retake of the same gameplay flow, not by a full formal playtest re-run. These browser results and captures were obtained outside this sandbox; the local checks below are separate evidence.

## History — HUD click fix and PERF1/PERF2

This and the following PERF3 section record earlier revisions, measurements, and verification limits. They describe how the game reached its current state; the full-resolution default and v2.2 verification status above supersede the earlier cheap-mode default and pending screenshot work.

An early external browser playtest reached seed selection, then timed out clicking the visible lettuce button. The HUD click fix added explicit stacking layers inside an isolated stage: the interactive garden stayed below the HUD, while labels and button decorations ignored pointer events. Canvas bed input remained bound only to the garden canvas. Existing click handlers covered seed selection, tools, purchases, End Day, Sell all, Deliver, sound, and help.

The earlier PERF1 animation cap and timer yield did **not** fix software-rendering contention. A subsequent external PERF2 browser playtest, reported by Muse, passed the lettuce click, planting, watering, harvest, Daily Order, compost, buying seeds, and pond refill. It then failed the then-current 220 ms WASD check: Maya moved zero units while animation callbacks were delayed by GPU work. PERF3 targeted that remaining scheduling and rendering cost. The later pre-shotfix 17/17 run used the updated 1,000 ms WASD test window; it does not establish that the old 220 ms check passed.

The original DOM order already put HUD panels after the canvas. Explicit layering addresses possible hit-test interference, but it was not evidence of responsive rendering. Before the ground detail update below, the renderer stub reported 3,157–6,229 draw calls per frame without instancing and 27 with instancing. Those counts do not measure browser responsiveness.

## History — PERF3 rendering and responsiveness

At that stage, PERF3 changed only `game/js/main.js`, `game/js/render.js`, `game/js/webgl.js`, and this README. Gameplay actions, growth rules, HUD, input handlers, crop models, Maya, landmarks, and both cameras kept their existing definitions. All test scripts, including the then-current 220 ms WASD assertion in `scripts/playtest.mjs`, were unchanged by PERF3.

Muse measured only 9–16 ms of CPU submission per draw but approximately 1 second between animation callbacks in forced cheap mode and 3 seconds in full mode. The previous `gl.finish()` measurement reported 60–85 ms and did not reliably select cheap mode. Those are externally reported measurements of the prior version, not PERF3 timings.

- PERF3 temporarily made cheap mode the constructor default: `cheap=true`, 640×360 backing buffer, 256×256 shadow map, and one shadow sample. Both color shader variants compiled with `CHEAP` from the start. That default was reverted at about 21:16 WITA on 2 December 2026; the current default is `cheap=false`, 1280×720, full shader, and a 1024×1024 shadow map. PERF3 also removed the `gl.finish()` benchmark, 80 ms threshold, deferred switching, and benchmark-triggered shader recompilation. Logical projection and picking remained 1280×720; the context retained `antialias:false` and `preserveDrawingBuffer:true`.
- Input, simulation, audio, and dirty HUD updates were moved to every animation callback and an independent nominal 60 Hz timer. They shared one elapsed-time clock, so a timer and animation callback never counted the same time twice. At most one recurring simulation timer and one pending animation callback prevented delayed compositor callbacks from stopping timer-driven state updates.
- Gameplay changes, Maya movement, and camera revisions preserved `dirty` until the next available animation callback drew them. Pure ambient animation drew only after at least 2,000 ms since the last draw. Every draw reset that interval, preventing an ambient redraw immediately after an action. Skipped draws preserved the canvas image.
- Each grass tuft retained two of its five blades; bed clumps and path gravel retained a deterministic one-third subset. All original random samples were still consumed, preserving later scenery placement and the positions and colors of retained pieces. Tuft coverage, procedural ground materials, damp soil shading, flowers, shoreline stones, beds, crops, trees, and structures remained. Tiny meadow/lily flower centers, fence nails, and shoreline stones also skipped the shadow pass. Existing shadow caching remained.

The same opening scene was counted before and after with the shipped renderer and a WebGL stub:

| Count | Before | PERF3 |
| --- | ---: | ---: |
| Scene entries, including groups and hidden pools | 6,180 | 4,165 |
| Visible geometry meshes | 5,832 | 3,817 |
| Shadow casters | 1,613 | 1,525 |

That removed 2,015 detail meshes (32.6% of scene entries). `render.performanceStats()` exposed quality, backing dimensions, shadow size/taps, frame/shadow-pass counts, and these mesh counts, without reporting an estimated GPU duration.

At the PERF3 stage, all three required commands passed: `node scripts/test-systems.mjs`, `node scripts/test-render.mjs`, and `node scripts/test-hud.mjs`. The renderer test submitted 41 instanced draw calls at each crop stage, below its limit of 50. Additional in-memory checks were recorded for cheap shaders and targets on the first draw, shadow-cache reuse, one pending callback/timer, ambient intervals of at least two seconds, and immediate dirty action/camera draws. With animation callbacks withheld for 220 ms, a VM simulation using that revision's main loop and input module moved Maya left by 37.92 units through timer ticks; an older callback timestamp also left her position unchanged after key release. This was functional scheduling evidence, not a browser/GPU performance measurement or evidence of the current rendering default.

The sandbox's Chromium attempts at that stage aborted on denied socket operations before opening a page. No browser launch, fresh screenshot capture, or full Playwright run was attempted locally for PERF3, and browser responsiveness, GPU frame time, shader compilation, and visual comparison remained unverified there. The old screenshots were preserved at that stage; the later external 17/17 pre-shotfix playtest and v2.2 screenshot retake are recorded above.

## Sharp screenshot capture

`window.morningGarden.hqShot()` renders the live game state once using the full shader (without `CHEAP`), a 1280×720 canvas backing buffer, and a 1024×1024 shadow map. It does not reload, reset, or mutate the garden state. It returns a Promise that resolves to `{width:1280,height:720,quality:'full'}` after two animation-frame callbacks, allowing a browser paint opportunity before capture. In the playtest, await it immediately before each screenshot:

```js
await page.evaluate(() => window.morningGarden.hqShot());
await page.screenshot({ path: screenshotPath });
```

The screenshot frame is held until the next dirty gameplay redraw, which continues at full resolution; it does not restore cheap mode. The helper remains useful for screenshot automation even though the game already renders full resolution by default. The v2.2 captures were retaken externally; browser invocation of `hqShot()` and GPU shader compilation have not been independently verified in this sandbox.

## History — ground, pond, and bed soil visuals

The earlier ground-detail update introduced the following features; PERF3 retained them while reducing the number of tiny detail pieces as described above. They remain in the current game with the later v2.2 composition fixes.

- **Grass and paths:** deterministic procedural materials add broad grass colour gradients, warm and cool patches, fine ground grain, and mottled dirt with gravel specks. Low grass hummocks, separate curved grass blades and tufts, small wildflowers, and physical pebbles add detail around the fence, inside the garden margins, and through the paths between beds. Feathered contact shadows anchor the stall, compost, fence, and trees; the directional shadow filter spreads slightly wider on ground materials.
- **Pond:** the center was moved from logical `(940, 490)` to `(994, 492)`. Its compact, irregular stone shoreline leaves a clear dirt-path gap beside the rightmost beds. Varied stones, moss, grouped reeds and cattails, lily pads, blossoms, and the existing ripples make it a separate feature. Its projected center remains inside the original refill hit region and clear of the HUD in both cameras; the update kept input and canvas dimensions unchanged.
- **Bed soil:** the soil surface and clumps use granular, varied earth shading, with scattered stones, fine furrows, and tiny shoots at the bed rims. Existing moisture values continuously drive darker irregular damp patches and subtle damp highlights. Watering, rain, and drying therefore change the soil material without changing simulation state or replacing crop geometry. New blades and clumps use lightweight geometry; opaque detail stays instanced.

After PERF3 the renderer stub reported 3,568–6,640 fallback draw calls and **41 instanced draw calls** at every tested crop stage. It checked finite geometry, stable scene reuse, both cameras, landmark hit regions, and all crop stages; it did not compile GLSL or inspect rendered pixels. The current Node results are recorded below.

At that stage, all three screenshots predated the new ground details and were preserved pending a retake. They have since been replaced by the full-resolution v2.2 captures. Earlier packaging verification ran twice from `/` with source writes denied by Node permissions and produced identical bytes and a complete dossier. Packaging was not rerun for PERF3; a literal read-only `/bot` mount remained unverified.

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

All three required Node commands were rerun and passed on HEAD `764a689` during this README-only correction.

`node scripts/test-systems.mjs` **passes**. It checks the shipped gameplay action handlers and crop/soil/weather/shop modules, including planting, watering, harvesting, End Day, orders, soil carryover, controls, and a complete attainable season (1,302 coins earned). All original assertions remain; the planting setup explicitly clears its test bed because the opening garden is full. It also asserts that all twelve opening beds contain crops.

`node scripts/test-render.mjs` **passes**. It checks scene construction for all eighteen species/stage combinations, finite geometry and transforms, stable mesh reuse, and projected picking in both cameras using a WebGL stub. It does not compile shaders or verify pixels on a GPU.

`node scripts/test-hud.mjs` **passes**. It dispatches clicks through the shipped UI listeners for all seed selections, tool buttons, purchases, End Day, Sell all, Deliver, mute, and help. It checks listener preservation after HUD updates, modal handling, and scaled canvas routing for all beds and landmarks. It also runs the actual main loop with captured animation callbacks to verify that HUD changes precede drawing and both fast and simulated slow frames yield between redraws. Its minimal DOM does not verify browser layout or pointer hit testing.

`PLAYWRIGHT_MODULE=/path/to/playwright node scripts/playtest.mjs` runs the browser interaction test and captures three 1280×720 JPEG screenshots directly from the game. Browser temporary files stay under `.verification/`. Its bed and pond clicks now use projected world positions, with the gameplay assertions retained.

`node scripts/verify-output.mjs` **passed before PERF3**: `main.ts` ran twice from `/` with Node permissions denying source writes, produced identical output bytes and a complete dossier, and matched the unchanged kit library. Packaging was not rerun for this README-only correction. A literal read-only `/bot` mount has not been verified.

**Browser verification scope:** the external browser playtest passed 17/17 on the pre-shotfix build, with the later 1,000 ms WASD test window. The v2.2 shotfix build was checked by retaking fresh full-resolution screenshots through the same gameplay flow; a full formal playtest was not rerun after the shot fixes. No browser playtest or screenshot capture was rerun for this README-only correction. The Node renderer stub does not verify GPU shader compilation or rendered pixels, and the minimal DOM tests do not verify browser layout or pointer hit testing.

The current files `screenshots/01-morning-garden.jpg`, `screenshots/02-rainy-morning.jpg`, and `screenshots/03-a-growing-season.jpg` are the fresh full-resolution v2.2 captures from 2 December 2026 that evening. They were left unchanged during this documentation correction.
