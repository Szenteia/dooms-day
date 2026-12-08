# Doom’s Day — The Last Pilgrimage
Procedural Three.js endless runner. Open `dist/index.html` through any static HTTP server. No build or external runtime dependencies required.

Controls: A/D or arrows, Space to jump, J to smash, mobile buttons. Five alternating biomes; animated monk; destructible trees, rocks, shrubs, cave arches and fossils; creature discoveries unlocked on the next run; browser-local persistence.

## Development
Serve `dist` with a static server (`python3 -m http.server 8000 --directory dist`). Run `node --test tests/*.mjs` and `node --check dist/game.js`.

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

## Biome atmosphere

Sky color, fog density and lighting blend over the 36 m on either side of each biome boundary. The first blend starts at 384 m, and the chapter label changes at 420 m. To try it, follow the trail through the first boundary, then start another run to return to the desert palette. Run `node --test tests/biome-atmosphere.test.mjs` to check all transitions, including the wrap back to desert.

## Shrine departure

The title screen introduces the prophecy. Every run starts in the shrine courtyard and takes the runner through a roofed gateway at 11 m. The gateway is a landmark with a clear opening across the playable lanes. Its flags move during the run and freeze on pause. Serve `dist` and start a run to see the courtyard and gate.

## Staff strike animation

Press J or the touch attack button to see the monk twist his torso, brace his free arm and sweep his staff with a short golden arc. The pose blends back into the running or jumping animation. The arc reuses one geometry and material. Serve `dist` and pause during a strike to freeze it. Validate with `node --test tests/monk-strike.test.mjs`.

## Fossil models

The five biome fossils have their own stone reliefs: a spiral shell, trilobite, fern, fish skeleton and claw print. The relief faces the approaching runner and its bones become debris when smashed. All parts use cached primitives and materials. Serve `dist`, steer left to the first fossil at 112 m, and press J to discover the desert relic. Later biomes show the other forms.

## Encounter guidance

Creatures within 32 m receive a ground ring and a persistent direction/distance hint. Gold marks a discovery available from the next run, while jade marks an unlocked creature offering a blessing. The hint hides after the encounter, when passed, or while paused. To try, serve `dist` and follow the leftward hint for the first fox at 72 m. Start another run after discovering it to see the blessing cue.

## Progress checkpoints

Earned shards are banked immediately, including creature blessings. The best distance checkpoints every 25 m and on page hide or tab backgrounding. Returning to the temple banks only rewards earned since the previous checkpoint. To try, smash a stone, reload before the run ends, and inspect the book's shard total and record. Saves use the existing browser storage key. If browser storage is unavailable, progress stays in memory until a later successful write.

## Procedural trail obstacles

After the first fossil, the planned trail obstacle in each chunk varies its lane, type and position with the run seed. Caves, bushes and rocks mix with a fossil every third chunk. Planned obstacles stay at least 20 m apart and use the biome at their actual position. The opening rock (48 m), gate (80 m) and fossil (112 m) retain their tutorial locations. Start two runs and compare the trail beyond 112 m. Validate with `node --test tests/trail.test.mjs`.

## Touch swipes

Swipe on the game canvas to change lane (left/right), jump (up), or smash (down). A swipe needs at least 32 CSS pixels within 600 ms and a clear dominant direction. Each touch fires once. Multiple fingers, canceled pointers, and gestures interrupted by pause or menus are discarded. The title screen shows the gesture hints on coarse-pointer devices. Serve `dist` on a touch device and try each direction. Validate with `node --test tests/swipe-controls.test.mjs`.

## Footstep dust

Grounded running emits a short dust trail, with denser puffs on the verge and a terrain-colored tint off road. Jumping stops emission, pausing freezes the trail and a new run clears it. The effect reuses one instanced mesh with a fixed 24-particle pool. To try, run forward, steer off the road and jump. Validate with `node --test tests/foot-dust.test.mjs`.

## Lake water and ripples

Lake water sits above the ground and below the road surface. Animated rings spread across the water strips with a fixed pool of up to 24 instances. They stream with the runner, stop on pause and reset on a new run. Serve `dist` and reach the fourth biome (around 1260–1696 m) to inspect the water on both sides of the road. Validate with `node --test tests/lake-ripples.test.mjs`.

## Save recovery

Progress loading validates counters and discovery lists field by field. Valid older saves retain their record, shards, runs and unlocks. Invalid counters default to zero, invalid discovery entries are removed and duplicate IDs collapse to one. A malformed or inaccessible save starts with empty progress. Loading does not write to storage; normal gameplay saves the repaired in-memory state. Validate with `node --test tests/save.test.mjs`.

## Resume countdown

Continuing a paused run or closing the book after opening it during a run starts a three-second countdown. Gameplay inputs and simulation wait for the countdown. Pausing again or backgrounding the tab cancels it; continuing starts a fresh three seconds. Serve `dist`, pause near an obstacle, continue and inspect the 3–2–1 display. Validate with `node --test tests/resume-countdown.test.mjs`.

## Smash chains

Smashing another object within 2.5 seconds raises a chain bonus from +0 to +4 shards per object. Each smashed object refreshes the window, including multiple objects in one strike. A HUD bar shows the remaining time from the second object onward. Damage breaks the chain; a relic shield that prevents damage preserves it. Pause freezes the window and a new run clears it. Serve `dist` and smash nearby scenery in quick succession. Validate with `node --test tests/smash-chain.test.mjs`.

## Impact feedback

Damage briefly tints the screen edges red. A collision blocked by the mountain fossil instead produces a gold edge tint and an expanding wireframe shield around the runner. Effects freeze on pause and clear on a new run or game over. The shield reuses one mesh and material. Serve `dist` and collide with the opening stone at 48 m; repeat with the mountain fossil unlocked to see the shield. Validate with `node --test tests/impact-feedback.test.mjs`.

## Gamepad controls
Standard-layout gamepads work without login or new dependencies. Press a controller button to expose it to the browser, then release and press Start to begin/restart or toggle pause. Left stick / D-pad changes one lane per tilt/press, the bottom face button (A / Cross) jumps, and the left face button (X / Square) smashes. Center the stick to repeat the same direction. Keyboard and touch remain available at the same time.

Held inputs are consumed on connection, reconnection and return from a hidden tab; they must be released before the same action can fire again. Start takes priority over simultaneous actions. Opening the discovery book still requires the existing UI; Start never dismisses it. Only the first connected standard-layout controller is used; custom mappings are ignored. The menu shows the controls when a supported pad is detected. Browser permission/API failures fall back to existing controls.

Validate with `node --test tests/*.mjs` and `node --check dist/game.js`. Serve `dist`, connect a standard controller, release controls, press Start, then try lane changes, jump, smash and pause. Test held buttons, unplug/replug and switching tabs. Physical-controller and GPU visual QA remain manual checks.

## Monk outfit and cloth animation
The hero now wears six individually articulated robe panels with gold hems, a shoulder drape, an eighteen-bead mala and two three-joint back ribbons. Gait moves the hems, running speed lifts the trailing ribbons, steering bends them and airborne poses open the robe slightly. Panels leave the lower legs visible. The outfit uses 38 additional meshes with existing cached primitive geometries and materials; posing creates no new model parts and has no physics simulation. Character collision dimensions and movement rules remain the same.

Cloth animation uses the existing hero pose call, so gameplay pause freezes it and a new run/menu pose resets it deterministically. Validate with `node --test tests/*.mjs` and `node --check dist/monk.js`. Serve `dist` through a static HTTP server. Inspect the robe/beads at the shrine, then run, steer, jump and smash. Compare ribbon lift on the road and the slower roadside; pause to inspect a frozen pose. GPU visual QA and mobile performance remain manual checks.

## Optional synthesized sound
Use the header's **Hang: ki / Hang: be** button to enable/mute sound. Each page load starts muted; enabling requires a direct button press. The sound setting lasts for this page session and does not modify the progression save. A short synthesized bell marks a new run; jump, staff swing, smashed objects, damage, shield protection, new fossils, creature discovery/blessing and game over have distinct cues. No audio files, external requests, music loop or account are required.

AudioContext is created lazily and reused across toggles. Envelopes are quiet and shorter than 1.2 seconds; at most 16 oscillator voices are live, and mass destruction is limited to one crack per 60 ms. Ended/muted voices disconnect their nodes. Pause, the discovery book, tab hiding and restarting discard pending cues, so old sounds do not replay later. Unsupported/denied audio leaves gameplay usable; after a browser/device interruption, toggle sound off/on to retry.

Run `node --test tests/*.mjs`, `node --check dist/game.js` and `node --check dist/game-audio.js`. Serve `dist`, press the sound button, start a run and try Space / J. Smash a new fossil and approach a creature to hear their discovery cues. Verify mute, pause, book and changing tabs stop pending audio. Automated tests use simulated Web Audio nodes and a renderer stub; real browser/device listening and mobile layout checks remain manual.

## Next-run spirit companion
A discovered creature can now accompany the hero as a smaller, translucent animated spirit. Open the discovery book and use **Lénytárs / Következő kör** to choose among discovered species or select **Kísérő nélkül**. The choice is stored in the existing browser save as `companion` and applies only when starting a new run. A creature found during a run cannot appear as its companion immediately. Older saves default to the first discovered species; explicit opt-out (`null`) is preserved. Invalid/locked preferences safely fall back to a discovered species or none.

One non-colliding companion follows to the hero's right and slightly behind, using the existing species rig. It floats near the ground instead of copying the hero's jump, never grants extra rewards, and is excluded from encounters and obstacles. Pause/book freeze the pose; game over hides it. Same-species restarts reuse the model. Species changes and opt-out dispose only private spirit materials; shared geometry and roadside-creature materials remain intact. No new assets, dependencies or login.

Run `node --test tests/*.mjs`, `node --check dist/game.js` and `node --check dist/companion.js`. Serve `dist`, meet the first fox near 72 m by moving left, then select it in the book. Start a new run to see it follow. Change to no companion during the run, verify it stays until the next start, and refresh to verify the saved preference. GPU visual QA and mobile performance still require a real browser/device check.

## Downloadable progression backup
Open the discovery book and use **Mentés letöltése** to download `dooms-day-progress.json`. On another browser/device, open the book before starting a run and use **Mentés visszatöltése** to choose that file. Import is available only in the menu or after game over, including after an interrupted file read; it never changes an active or paused run. Imported unlocks activate on the next run.

Backups use the version-1 `dooms-day` envelope and contain only saved best distance, shard balance, run count, creature IDs and fossil IDs. Page settings and unknown fields are excluded. This is a progression backup, not an in-progress run checkpoint: unsaved current-run shards/distance are not exported. There is no upload, cloud account or new dependency.

Import unions discoveries and keeps the maximum of each saved counter instead of adding balances, so repeated/older imports do not erase progress or multiply shards. Only known fields, nonnegative safe integer counters and IDs 0–4 are accepted; malformed/future-version/over-64-KiB files are rejected. Storage is written before live progress is replaced; a failed browser write leaves current progress unchanged. Blob download URLs are released after use.

Validate with `node --test tests/*.mjs`, `node --check dist/game.js` and `node --check dist/progress-backup.js`. Try downloading a backup, importing it into a fresh browser profile, and importing it twice. Also test a malformed JSON file, import while paused (disabled), and a browser storage failure. Tests include simulated download/file APIs and the real game entrypoint with a renderer stub. Native desktop/mobile file-picker and download behavior still require manual browser verification.

## Biome ambience
The five regions now have distinct subtle airborne effects: warm desert dust, alpine snow, meadow petals, lake lights and crystal motes. They follow the visible stretch of the trail, stay outside the runner's central corridor, and never collide, award shards or change movement. Effects fade out during the last 20 m of a region and fade in over the first 20 m of the next, following the existing 420 m biome order.

A fixed pool of 64 particles uses one InstancedMesh, one low-poly geometry and one transparent material, without textures, shadow casting, depth writes or new lights. Meshes, transform buffers and helper objects are reused; no particles accumulate with distance. This coexists with the separate footstep dust pool. Pause/book freeze particle movement, game over hides the effect, and restarting resets it deterministically. No external dependencies, assets or login.

Run `node --test tests/*.mjs`, `node --check dist/game.js` and `node --check dist/biome-ambience.js`. Serve `dist`, start a run and watch the trail sides after the first 20 m. Regions change at 420/840/1260/1680 m and repeat after 2100 m. Test pause/book/restart and inspect the fade near each boundary. Real GPU visual QA, readability and mobile frame-rate checks remain manual; automated tests do not establish device performance.

## Continuous obstacle checks
Obstacle collisions now examine the whole movement segment instead of only the end-of-frame position. Thin rocks or vegetation crossed between two frames therefore still register at the top speed (24 m/s, up to 0.96 m per 40 ms step). Horizontal overlap is computed for the existing player footprint, then the actual jump parabola is evaluated only during that overlap. A low obstacle cleared while airborne stays clear; a tall obstacle still collides. Landing after an obstacle has passed does not create a false hit, and landing partway through a step is handled.

The sweep uses a straight segment between the frame's horizontal endpoints and reuses two step records. Jump height/duration, off-road slowdown, damage immunity, rewards and collision dimensions stay the same. It uses axis-aligned model bounds, with separate cave-pillar/lintel boxes and head-height checks; it is not triangle-level physics. Creature encounter distance rules are unchanged.

Validate with `node --test tests/*.mjs`, `node --check dist/game.js` and `node --check dist/movement.js`. Serve `dist`, approach low obstacles and jump early enough; tall objects require steering or smashing. Try thin vegetation at high speed and low frame rate. Automated tests reproduce a thin obstacle missed at both endpoints, compare 500 trajectories against 40 substeps each, and run the real game loop with a renderer stub. Real browser/input-feel and GPU visual QA remain manual checks.

## Graphics quality
The header's **Részletes / Kímélő** button changes rendering quality immediately, including during a run or while paused. Detailed mode keeps the original maximum 1.6 device-pixel ratio and shadow rendering. Low mode caps the ratio at 1 and disables shadow rendering. World objects, obstacle visibility, collision rules, animations, rewards and simulation speed do not change; the canvas keeps the same logical viewport size.

The preference uses the separate `dooms-day-graphics-v1` browser key, leaving the progression save untouched. Missing/invalid preferences default to detailed mode. If browser storage is blocked, the setting still works for the current page session. Resize/display-density changes respect the selected cap; returning to detailed mode requests a shadow update. No new dependencies, assets, renderer or login. Space on the focused quality button uses normal button activation instead of jumping.

Validate with `node --test tests/*.mjs`, `node --check dist/game.js` and `node --check dist/graphics-quality.js`. Serve `dist`, compare both modes, switch while running and paused, resize the window, and reload to check the saved choice. Low mode reduces internal pixel count on dense displays and removes the shadow pass; actual FPS improvements depend on the device. Native browser/GPU appearance, keyboard activation, mobile header layout and device frame-rate checks remain manual; renderer-stub tests do not establish measured performance.

### Shadow shader refresh
Changing shadow rendering now marks scene materials and the shared material cache as needing a shader update. The bundled Three.js renderer checks material versions when deciding whether to reuse programs; toggling only `shadowMap.enabled` could otherwise leave frozen shadows in low mode or omit them after returning to detailed mode. Hidden objects, multi-material objects and cached materials from no-longer-visible biomes are included, with each shared material invalidated once per actual shadow-state change. Display-density-only refreshes do not invalidate shaders. Assets are retained; no geometry/material disposal or per-frame traversal is introduced.

`tests/shadow-materials.test.mjs` verifies the version changes with real Three.js materials and the game header wiring with a renderer stub. This confirms invalidation, not GPU shader compilation; native-browser shadow appearance still requires visual QA. This fix is integrated with the graphics-quality feature.

## Airborne memory-shard arcs
Low primary trail rocks now have optional three-shard golden arcs above them. Jump through the glowing diamonds to earn one memory shard each; walking underneath, using the staff or passing in another lane does not collect them. Arc spacing grows with the road's base speed. Fossils, cave gates and tall rocky-region obstacles do not get arcs. The first arc surrounds the low rock near 48 m; jump around 42 m in its center lane to collect it.

Collection sweeps the hero's chest between frames (0.7 m collection radius) rather than checking only the final position. A collected item disappears and pays exactly once. These are pickups, not obstacle collision shapes; collecting them does not cancel damage, discover creatures or unlock fossils. Pickups are banked immediately through the run checkpoint ledger, and game over reports the airborne count without paying it twice.

One InstancedMesh with a fixed 72-slot pool reuses its geometry, material and transform storage. Collected/passed slots are recycled; a full pool skips an incoming arc rather than expanding. Pause/book freeze movement and collection; game over hides the pool and restart clears it. No assets, dependencies, new save schema or login.

Run `node --test tests/*.mjs`, `node --check dist/game.js` and `node --check dist/air-shards.js`. Serve `dist`, compare walking under the first arc with a timed jump, then inspect the end-of-run airborne count and saved balance. Tests cover swept collection, timed arcs, once-only rewards, capacity/recycling, pause/book and the real first obstacle through a renderer stub. Native GPU appearance, readability, input feel and mobile frame rate still require device verification.

## Passable cave-gate openings
Cave gates now have a visibly wider/taller opening and three separate world-space collision boxes (two pillars and the lintel). Run through the center on the ground without taking an invisible whole-model hit. Pillars still block the hero; jumping under the lintel can hit it with the head. All three original model parts remain smashable with the existing staff and destruction system. A cyan, narrower trail marker and **Nyílás · fuss át, ne ugorj** cue identify an open lane; pillar lanes retain the tall-obstacle warning.

Procedural foliage keeps a reserved approach/exit corridor around each gate, so random trees cannot fill the intended opening. Gate body overlap uses the existing horizontal footprint and a 2.9 m standing body height, including the lintel's lower surface. Other object collisions are unchanged. Collision boxes are captured after model transforms; they remain conservative axis-aligned bounds rather than triangle-level geometry. The integrated sweep retains gate part/head-height checks, including a jump apex or buffered landing inside a simulation step. Mesh count stays at three, reusing cached primitives/materials. No new dependency, asset, save schema or login.

Run `node --test tests/*.mjs`, `node --check dist/game.js`, `node --check dist/obstacle-cue.js` and `node --check dist/cave-gates.js`. Serve `dist`, move into the right lane early to avoid the first center rock, then run through the first gate near 80 m without jumping. Compare jumping around 75 m and smashing with J around 72 m. Automated tests cover gate geometry, no phantom center collision, pillar/head contact, scaled bounds, cue selection, destruction and the actual first gate through a renderer stub. Native GPU appearance, body/roof alignment and input-feel checks remain manual.

## Prophecy sky omen
A distant eclipsing sun now visualizes the approaching darkness from the shrine's prophecy. Its shadow moves across the warm disc as the hero travels through the first five regions (0–2100 m); after that its coverage stops increasing and the endless run continues. A subtle violet corona slowly breathes. This is a cosmetic landmark, not a deadline, damage source, boss encounter or new reward rule. Restart resets it; menu, pause, book and game over keep its appearance frozen.

Three unlit low-poly meshes use no textures, additional lights or shadows, and reuse their geometry/materials. They follow the camera at a fixed angular location in the sky, remain subject to normal world depth testing, and do not write to the depth buffer. Desktop and common portrait viewport projection tests cover the full geometry in menu/run views. Animation runs only with gameplay; camera placement remains updated during pause so the landmark stays in the sky as the camera settles. No save changes, dependency downloads or login.

Run `node --test tests/*.mjs`, `node --check dist/game.js` and `node --check dist/sky-omen.js`. Serve `dist`, inspect the upper sky at the shrine and compare a longer run through the biomes. Try pause/book/restart and portrait mode. Tests check progression, bounded assets, reset, projection and the real game entrypoint with a renderer stub. GPU color/compositing, mountain occlusion, readability and mobile performance still require manual browser/device QA.


## Integrated movement and progression validation — 2026-12-06

This review branch combines the previously approved PRs #7 and #9–#36, preserving their history. It does not publish or merge them into main automatically. The integration keeps buffered jumping/landing, swept obstacle collisions and passable cave gates together: ordinary low objects can be cleared; gate pillars and lintels use separate bounds and the runner's full body height. Gate foliage clearance follows the seeded obstacle placement rather than the old fixed layout.

The jump controller exposes its elapsed time and pending landing restart to collision checks. A buffered second jump uses a new parabola after touchdown; vertical overlap also checks the apex when it falls inside a frame. Sweeps do not allocate temporary arrays or callbacks per check. Immediate airborne-shard checkpoints, destruction-chain rewards and imported progress share the same save object, so restarts and game over do not duplicate rewards. Sound cues follow actual takeoff, including buffered takeoff. Pausing, the discovery book and tab hiding stop gameplay; resuming waits three seconds before moving again.

All 132 Node tests pass, including the combined 6500-frame run through more than two full biome cycles, bounded chunks/objects/pickups, finite character transforms, pause/book/countdown/background interactions, next-run powers, import failure/race handling, immediate airborne rewards, and ground-versus-jumping gate collisions. Renderer and browser APIs are substituted in integration tests; these results do not verify GPU rendering, audio output, physical controllers or mobile frame rates. Browser visual QA remains outstanding because the preview-opening approval check was unavailable due to a usage limit.

Try the first low rock near 48 m (jump from about 42 m), then the right-lane cave at 80 m (run through without jumping). Compare jumping into its lintel and smashing it. Press jump again shortly before landing to queue another jump. Pause/open the book, resume through the countdown, switch graphics quality, and verify a newly collected airborne shard is already saved before game over. Use the book's backup controls only between runs; imported discoveries apply from the next run. No new runtime dependency or sign-in requirement is introduced.

## Flight-phase character animation — 2026-12-07

The monk now tucks both legs during ascent, extends them on descent, and blends into the existing compressed landing pose. Torso pitch and arm balance follow the same flight phase; robe panels and ribbons blend their airborne lift instead of switching abruptly. The pose uses the jump controller's normalized elapsed time, so buffered jumps start a fresh pose and pausing freezes its progression. Attack animation remains layered on top. No change to jump height, duration, collision bounds, off-road speed, save data or public access.

This change is based on the integrated development branch in PR #37. Run `node --test tests/*.mjs` (135 passing tests), plus syntax checks for the changed modules. New rig tests cover ascent/descent leg extension, exact takeoff/touchdown continuity, deterministic poses at road/off-road speeds, and bounded mesh reuse. Renderer-stub integration tests also pass; native GPU appearance and input feel remain manual QA.

Try this branch with `python3 -m http.server 8000 --directory dist`, open http://localhost:8000, then jump with Space/mobile controls. Compare rising, apex and descending poses; queue a second jump just before landing, attack midair with J, pause mid-jump, and repeat off-road. The existing first low rock near 48 m remains jumpable; tall obstacles still require avoidance or destruction.

## Continuous chained-jump recovery — 2026-12-08

Queued jumps now retain touchdown compression and release it during the next takeoff, instead of snapping the torso upward and straightening the knees when the jump clock restarts. A manually requested jump during the short grounded recovery uses the same transition. Fresh runs still start without compression; jump physics, input buffering and obstacle collision rules are unchanged. This follows the PR #38 review finding and the saved December 7 correction patch, including repair of the multiline Google Fonts CSS import.

This follow-up targets PR #38's branch. Validation: all 137 Node tests pass, including controller-driven queued and ordinary landings, all rig joint rotations at road/off-road speeds, frozen pause state, immediate manual re-jumps and reset. Syntax and whitespace checks pass. Native GPU appearance remains manual QA.

Try `python3 -m http.server 8000 --directory dist` on this branch. Jump with Space, then press again just before touchdown to chain two jumps. The torso should remain compressed across contact and smoothly rise into the next jump. Compare pressing just after touchdown, repeat off-road, and pause/resume during takeoff. The change is not yet published to the live Site.
