# MORNING GARDEN — make.fun best-gardening-game-20261201-2200

New project only. Everything new, repo, kit, recorder, transcript, materials. Do not mix any other project. Do not reuse code, assets, or gameplay from any other project.

## Anchor (quote this line before your first counted write)
makefun anchor aa4b48f037f01f5ba2642267ab56b281454e1617 round 34467437

## Game
MORNING GARDEN, English game text only. 3D detailed style ABOVE low-poly, user-chosen direction: 3D side view camera. Reference chosen by the user: workspace/imagine_media/media-generation-morning-garden-3d-side-0-c5a21579-943e-4e3b-8298-a49ad153b197.webp (read it with your image tools before writing render code).
One screen, 1280x720, no scroll. Camera: side view, low angle from the side of the garden, looking across the soil beds, with a C key toggle to a back view from behind Maya. No rotate, no zoom.
Center: 12 soil beds, 4 columns x 3 rows. Around: dirt path, pond bottom right for refilling water, compost bin left, seed stall top left, wooden fence, scarecrow, bees and butterflies.
Gardener Maya, straw hat, green apron, watering can in hand, moves with WASD/arrows or mouse click.
Palette: cream #FFF6E0, grass #8AB661, leaf #4A7C3A, soil #7A4A2B, wood #B07A4A, sun yellow #FFD166.

## Plants (6, different harvest schedules, 3 stages each: Sprout / Growing / Mature, clearly recognizable)
- Lettuce, 1 day, $4
- Carrot, 2 days, $7
- Tomato, 2 days, $9
- Strawberry, 3 days, $12
- Pumpkin, 3 days, $15
- Sunflower, 3 days, $14

## Systems
Plant, water, harvest, End Day. Water and soil moisture and fertility carry between days. Soil fertility drops after harvest, restore with compost. Weather: Sunny (sunflower grows faster) and Rainy (waters all beds). Daily Orders: a customer asks for a specific crop, bonus coins. Bees boost growth when they land. Goal: earn 500 coins in 7 days. Tools: Seeds, Watering Can, Harvest Basket, Shovel, hotkeys 1-4.

## HUD (dense, English, all visible in one frame)
Top: Day 3/7, Season calendar (Spring, Day 3 of 7), Coins, Goal 500 progress, Water tank bar, Weather Sunny, Daily Order box.
Left: tool belt 1-4, selected tool highlighted.
Right: selected plot info — plant name, Growth stage progress, Water %, Soil Fertility %, Harvest in X days, Sell price.
Bottom: seed shop with all 6 seeds and prices, inventory counts for seeds and harvest, End Day button.
Toast notification when a crop is ready.

## Files (one clear job each, English names)
- game/index.html
- game/js/main.js — game loop and init
- game/js/plants.js — plant data and growth stages
- game/js/soil.js — moisture and fertility
- game/js/weather.js — weather and effects
- game/js/shop.js — seed shop, coins, Daily Orders
- game/js/ui.js — HUD and panels
- game/js/audio.js — offline sounds, mute button (WebAudio synthesized, no network files)
- game/js/render.js — 3D rendering of the garden and Maya (Three.js vendored as game/vendor/three.module.min.js, or a small custom WebGL renderer you write yourself if no real minified Three.js build is available — never load Three.js from a CDN, never use a non-minified vendor file, never use flat 2D canvas for the garden)
- game/js/input.js — keyboard and mouse
- main.ts at repo root — follow the kit starter main.ts exactly in behaviour: copy game/ and screenshots/ to /output and write /output/dossier.json with buildDossier from vendor/makefun-game.ts. Use dirname(fileURLToPath(import.meta.url)), never process.cwd(). Read the starter main.ts first before writing main.ts.
- vendor/makefun-game.ts — kit copy, unchanged.
- LICENSE — MIT, already in repo from init. Do not change it.

## Kit
Kit unpacked at /home/hatch/workspace/makefun/best-gardening-game-20261201-2200/best-gardening-game-20261201-2200-kit/best-gardening-game-20261201-2200-kit/
Read its RULES.txt and starter/ first. Starter is a dodge-and-collect game — do NOT copy its gameplay. Only use its layout and main.ts behaviour as a reference. Write all game source yourself with file tools, do not copy game code in by shell.
Screenshots: 3-4 PNG/JPEG in screenshots/, real renders of this game in a browser, max 256 KiB each, long side max 1280, short side min 480. First by name is the cover. Hero shot must show beds at several growth stages, watering can in hand, seed and harvest inventory, and season calendar, all in one frame. Retake any two screenshots with identical hashes.

## Verification (do this before you finish)
- Play the game from the submitted files: it starts, planting, watering, harvesting, and End Day all work, controls respond at once.
- Verify main.ts grader-style: run twice from cwd / with /bot read-only, both runs write identical bytes, dossier.json exists and is complete.
- No network requests anywhere in game/. All assets are files under game/ or data: URIs.
- No other project's files, no global AGENTS.md, no other project names in this repo.
