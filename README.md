# Doom’s Day — The Last Pilgrimage
Procedural Three.js endless runner. Open `dist/index.html` through any static HTTP server. No build or external runtime dependencies required.

Controls: A/D or arrows, Space to jump, J to smash, mobile buttons. Five alternating biomes; animated monk; destructible trees, rocks, shrubs, cave arches and fossils; creature discoveries unlocked on the next run; browser-local persistence.

## Development
Serve `dist` with a static server. Run `node --check dist/game.js`.

## Current scope
First playable prototype. Models use procedural geometry and articulated groups; destruction uses the original model parts, with eight chips for solid rocks, spin, gravity, ground bounce and a timed shrink. At most 120 fragments stay active; pausing freezes debris and a new run clears it. Each creature species has its own animated rig. Background mountains and ground are scenery. No final dark-lord encounter yet. Progress stays in this browser, not a cloud account. GPU browser verification was blocked by disabled WebGL in the testing environment.

## Daily workflow
09:00 Europe/Budapest: implement a coherent improvement on a new branch, validate, open PR and summarize in Hungarian. 10:00: merge only if the user has not objected or redirected the daily work and checks pass; update hosted version. Keep user steering authoritative. Record proposals and verification in the PR.

Hosted Site: appgprj_6ae44784d2c881919dbe7f702c75c025
Three.js license: dist/vendor/LICENSE-three.txt

## Model destruction verification
Run `node --test tests/destruction.test.mjs` and `node --check dist/game.js`.
To try: serve `dist`, start a run, approach trees, shrubs, stones, fossils or cave arches, and press J. Model pieces scatter with their original materials; collisions also break the obstacle without awarding shards or fossil discoveries. Pause to freeze debris; restart to clear it. Scenery mountains, terrain and creatures remain excluded.

## Creature verification
Run `node --test tests/creatures.test.mjs` and `node --check dist/game.js`. Serve `dist` via a static HTTP server. Each biome has its own creature (first fox around 72 m); approach one to discover it. Models remain animated after discovery while in view. Returning in the next run keeps the existing unlock/blessing rules. Animation stops with gameplay pause. No new assets or runtime dependencies.

## Biome scenery
Each run seeds chunk vegetation independently: desert cacti, snowy alpine pines, meadow broadleaf trees and flowers, lakeside reeds, and stacked rocky outcrops/spires. These are regular destructible objects; their scale updates their collision radius. Startup chunks keep their central vegetation-free corridor. Vegetation is bounded to 12 placements per chunk and uses existing cached primitives/materials. A seed reproduces vegetation regardless of chunk generation order; background mountains still use the original random generator.

Check with `node --check dist/game.js` and `node --test tests/biome-scenery.test.mjs`. To try, serve `dist` with a static HTTP server. Biomes change every 420 m. Use J on the new scenery and start another run for a new layout. GPU visual QA has not been performed for this change.

## Fossil blessings
Each of the five biome fossils unlocks one permanent next-run blessing: desert increases forward hit range to 10.5 m, mountains block one collision per run, meadows raise starting/max health to four, lakes grant one extra shard per destroyed object, and rocky mountains lower hit cooldown to 0.4 s. Existing fossils are recognized automatically. Blessings are captured at run start; finding a fossil does not change the current run powers. Existing fossil healing/rewards remain. The book shows each discovered effect and current-run status, including a consumed shield.

Validate with `node --check dist/game.js` and `node --test tests/relics.test.mjs`. Serve `dist` through a static HTTP server; smash a fossil with J, inspect the book, then start another run to activate it. Existing browser saves retain the same storage key. GPU visual QA has not been performed for this change.

## Creature encounters
Move to the side indicated by the trail hint. Passing within 2.6 m sideways and 5 m along the trail discovers the creature and saves it immediately to the existing local save. A creature first discovered during the current run grants blessings only when approached in a later run, even if it appears again on the same trail. To try the first encounter, steer left toward the creature around 72 m and open the discovery book.

## Graphics quality
The header's **Részletes / Kímélő** button changes rendering quality immediately, including during a run or while paused. Detailed mode keeps the original maximum 1.6 device-pixel ratio and shadow rendering. Low mode caps the ratio at 1 and disables shadow rendering. World objects, obstacle visibility, collision rules, animations, rewards and simulation speed do not change; the canvas keeps the same logical viewport size.

The preference uses the separate `dooms-day-graphics-v1` browser key, leaving the progression save untouched. Missing/invalid preferences default to detailed mode. If browser storage is blocked, the setting still works for the current page session. Resize/display-density changes respect the selected cap; returning to detailed mode requests a shadow update. No new dependencies, assets, renderer or login. Space on the focused quality button uses normal button activation instead of jumping.

Validate with `node --test tests/*.mjs`, `node --check dist/game.js` and `node --check dist/graphics-quality.js`. Serve `dist`, compare both modes, switch while running and paused, resize the window, and reload to check the saved choice. Low mode reduces internal pixel count on dense displays and removes the shadow pass; actual FPS improvements depend on the device. Native browser/GPU appearance, keyboard activation, mobile header layout and device frame-rate checks remain manual; renderer-stub tests do not establish measured performance.

### Shadow shader refresh
Changing shadow rendering now marks scene materials and the shared material cache as needing a shader update. The bundled Three.js renderer checks material versions when deciding whether to reuse programs; toggling only `shadowMap.enabled` could otherwise leave frozen shadows in low mode or omit them after returning to detailed mode. Hidden objects, multi-material objects and cached materials from no-longer-visible biomes are included, with each shared material invalidated once per actual shadow-state change. Display-density-only refreshes do not invalidate shaders. Assets are retained; no geometry/material disposal or per-frame traversal is introduced.

`tests/shadow-materials.test.mjs` verifies the version changes with real Three.js materials and the game header wiring with a renderer stub. This confirms invalidation, not GPU shader compilation; native-browser shadow appearance still requires visual QA. This follow-up builds on the graphics-quality branch/PR #32.
