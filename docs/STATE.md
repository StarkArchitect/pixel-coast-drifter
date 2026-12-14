# Forestline — Project State

Updated: 2026-12-14
Repository: StarkArchitect/pixel-coast-drifter
Branch: main
Track: Three.js browser PWA
Target: iPhone Safari in landscape, plus desktop browsers

## Current release direction

The old Pixel Coast Drifter / Island World experience is replaced at the root route by **Forestline — Infinite Drive**. The game remains a free GitHub Pages PWA.

## Current gameplay systems

- Three.js 0.187.0 WebGL renderer, capped device pixel ratio, ACES filmic tone mapping and physical sky scattering.
- Infinite procedural dirt-road chunks, recycled behind the player.
- Rapier fixed-step rigid body, road trimesh and terrain trimesh colliders. The old flat ground collider is removed.
- Road-tangent steering and lateral-velocity correction to follow curves, with off-road drag and a recovery system.
- Player Porsche GLB import with +Z forward alignment; fallback vehicle has its own heading offset. Wheel nodes animate on a best-effort basis.
- Imported forest map GLB has Z-up coordinate data; it is rotated into Three.js Y-up before bounds/scaling. It is a complete environment scene and is placed as a roadside vista rather than duplicated as a road tile.
- Layered instanced spruce crowns, broadleaf canopies, trunks, roadside grass, bushes, rocks, and soft instanced ground shadows.
- Wind animation on tree canopies; higher terrain mesh detail and improved atmospheric sky/fog.
- Animated roadside water using GPU vertex displacement.
- Clear/mist/rain weather, chase/close/far cameras with terrain clearance, and car contact shadow.
- iPhone multi-touch steering, throttle, brake/reverse, handbrake and boost; keyboard controls on desktop.
- Speed/gear/distance HUD, pause, restart, reset, camera and settings.
- Synthesized engine audio, Stats.js overlay and one-second renderer diagnostics.

## Imported model assets

- Porsche 911 (930) Turbo — user-supplied CC BY 4.0 model by Lionsharp Studios, optimized to a maximum 1024 px texture dimension.
- Dirt Road Through Forest — user-supplied CC BY 4.0 model by 99.Miles, optimized to a maximum 768 px embedded image dimension and converted from Z-up to Y-up at runtime.
- Purple-haired shinobi — user-supplied CC BY 4.0 model by Sara Marin; deferred because it is dense and has no rig/animation clips.

See [CREDITS.md](../CREDITS.md).

## Known limits

- Vehicle dynamics remain an arcade-tuned rigid-body road-follow controller, not a complete raycast four-wheel suspension, tire model and drivetrain.
- Porsche wheel-part detection is heuristic; exact source hierarchy and wheel animation have not been physically confirmed.
- The forest model is a complete scene, not a modular track segment. The playable infinite road is procedural and the imported forest is used as a roadside vista.
- Water is a lightweight animated shader, not a full FFT/refraction/caustics simulation.
- Full-resolution real-time shadows and expensive screen-space post-processing remain disabled for mobile performance.
- Production build and GitHub Pages deployment passed in Actions run [49215259650](https://github.com/StarkArchitect/pixel-coast-drifter/actions/runs/49215259650).
- Physical iPhone Safari playtesting, imported-model appearance and actual FPS remain unverified. No device FPS guarantee is made.
- No native .ipa is produced.

## Performance approach

- Instanced foliage with shared geometry, including tree shadows.
- Recycled road chunks with resource disposal.
- Device pixel ratio capped at 1.5.
- Fixed 60 Hz physics simulation with bounded catch-up steps.
- HUD updates throttled to 10 Hz.
- Water and foliage movement performed in GPU vertex shaders.
- Stats.js and once-per-second renderer metrics available from PERF.
