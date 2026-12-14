# Forestline — Project State

Updated: 2026-12-14
Repository: StarkArchitect/pixel-coast-drifter
Branch: main
Track: Three.js browser PWA
Target: iPhone Safari in landscape, plus desktop browsers

## Current release direction

The old Pixel Coast Drifter / Island World experience is replaced at the root route by **Forestline — Infinite Drive**. The game remains a free GitHub Pages PWA.

## Current gameplay systems

- Three.js 0.187.0 WebGL renderer, capped device pixel ratio, ACES filmic tone mapping and a physical sky.
- Infinite procedural dirt-road chunks, recycled behind the player.
- Rapier fixed-step rigid body, road trimesh and terrain trimesh colliders; the previous flat ground collider has been removed.
- Road-tangent steering and lateral-velocity correction to keep the car aligned through curves, with off-road drag and recovery.
- Imported Porsche GLB support with an explicit heading offset separate from the fallback vehicle; wheel-like parts animate best-effort.
- Imported forest map support. Since the source GLB is a complete large environment rather than a small road tile, it is scaled and placed as a roadside vista, away from the active infinite road.
- Layered instanced spruce trees, broadleaf canopy clusters, trunks, grass clumps, bushes, rocks and moving clouds.
- Wind animation on tree canopies; improved terrain mesh detail and grass roadside fill.
- Animated roadside water via GPU vertex displacement.
- Atmospheric sky scattering, fog, clear/mist/rain weather, and a lightweight car contact shadow.
- Chase, close and far camera views, with terrain clearance to reduce camera clipping through the ground and trees.
- iPhone multi-touch steering, throttle, brake/reverse, handbrake and boost; keyboard controls on desktop.
- Speed/gear/distance HUD, pause, restart, reset, camera and settings.
- Synthesized engine audio, Stats.js overlay and one-second renderer diagnostics.
- PWA manifest, app icon and versioned network-first service worker.

## Model assets

- Porsche 911 (930) Turbo — user-supplied CC BY 4.0 model by Lionsharp Studios, optimized to a 1024 px maximum texture dimension and imported locally from Files.
- Dirt Road Through Forest — user-supplied CC BY 4.0 model by 99.Miles, optimized to a 768 px maximum embedded image dimension and imported locally as a roadside vista.
- Purple-haired shinobi — user-supplied CC BY 4.0 model by Sara Marin; excluded from driving runtime because it is very dense and has no rig/animation clips.

See [CREDITS.md](../CREDITS.md).

## Important limitations / verification status

- Vehicle dynamics are an arcade-tuned rigid-body road-follow controller, not a full four-wheel suspension, tire-force and drivetrain simulation.
- The imported Porsche does not contain glTF animation clips. Wheel nodes are detected heuristically and their rotation remains best-effort.
- The uploaded forest GLB is a full scene, not a modular road segment. The infinite drive surface remains procedural, and the imported forest is used as a distant roadside setpiece.
- Water is a lightweight animated shader, not a full FFT/refraction/caustics simulation.
- Full real-time shadow maps and expensive screen-space post-processing remain disabled for the iPhone performance budget.
- GitHub Actions production build and Pages deploy are verified for the latest visual/physics revision.
- Physical iPhone Safari handling, imported-model orientation and actual FPS still require hands-on playtesting. No FPS claim is made without that test.
- No native .ipa is produced.

## Performance approach

- Instanced vegetation and shared tree geometries.
- Recycled road chunks with resource disposal.
- Device pixel ratio capped at 1.5.
- Fixed 60 Hz physics simulation and bounded catch-up steps.
- HUD updates throttled to 10 Hz.
- Water and foliage movement performed in GPU vertex shaders.
- Stats.js and once-per-second renderer metrics available from PERF.

