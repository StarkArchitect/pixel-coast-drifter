# Forestline — Project State

Updated: 2026-12-14
Repository: StarkArchitect/pixel-coast-drifter
Branch: main
Track: Three.js browser PWA
Target: iPhone Safari in landscape, plus desktop browsers

## Current release direction

The old Pixel Coast Drifter / Island World experience has been replaced at the root route by **Forestline — Infinite Drive**. The previous `public/island-world/` page is removed. GitHub Pages remains the intended free host.

## Implemented in this release

- Three.js 0.187.0 WebGL renderer with capped DPR (maximum 1.5), ACES filmic tone mapping and PMREM room environment.
- Infinite procedural dirt-road chunks. The game creates chunks ahead of the vehicle, removes chunks behind it, and updates the Rapier colliders with the streamed world.
- Rapier 3D 0.21.0 rigid-body chassis, fixed 60 Hz physics step, road trimesh colliders, off-road grip and arcade drift/boost.
- Built-in Porsche-style fallback vehicle and import support for the owner-supplied Porsche GLB.
- Import support for the owner-supplied forest environment GLB. A loaded forest environment is positioned as a scenic world layer; the generated continuous roadway remains the endless gameplay surface.
- Instanced trunks, crowns, rocks, clouds, plus procedural terrain and a textured dirt road.
- Animated vertex-displaced water on selected roadside chunks.
- Clear/mist/rain weather settings, procedural rain particles, fog and multi-light outdoor setup.
- Chase/close/far cameras, touch joystick, throttle, brake/reverse, handbrake, boost and desktop keyboard input.
- HUD with speed, gear, distance and best distance; camera/reset/settings controls.
- Gesture-started synthesized WebAudio engine tone.
- Stats.js FPS panel and a one-second diagnostic summary of renderer calls/triangles plus geometry and texture memory counts.
- Performance panel toggle and `?debug=1` console output.
- PWA manifest, renamed icon and versioned network-first service worker cache.

## Imported model inspection and optimization

- Porsche 911: 74,151,648 bytes source → 14,908,932 bytes optimized GLB (79.9% reduction); 75 meshes, 241,260 triangles; 1024 px maximum embedded image dimension.
- Forest environment: 123,084,444 bytes source → 51,456,744 bytes optimized GLB (58.2% reduction); 27 meshes, 341,109 triangles; 768 px maximum embedded image dimension.
- Gzip downloads are provided separately in the delivery: approximately 11 MiB for the Porsche and 29 MiB for the forest.
- No Draco or Meshopt geometry compression is introduced into these optimized assets; the loader is nevertheless configured with the corresponding loader/decoder hooks for compatible user-selected GLBs.
- Shinobi: 59,609,560 bytes source, 9 meshes, 985,298 triangles, no skins and no animation clips. Deferred from the mobile driving scene; rigging and geometry reduction are prerequisites for a passenger animation.

The imported forest is a whole environment, not a small repeating road tile. The endless drive surface is procedural; the imported map is loaded as a static scenery layer rather than duplicated as a 117 MiB world tile.

## Known limits

- The vehicle uses an arcade-tuned Rapier rigid-body controller, not a full raycast wheel/suspension drivetrain.
- The uploaded Porsche has no animation clips. Wheel-like nodes are detected heuristically; if the source model's hierarchy differs, some wheel parts may not animate correctly.
- The forest model requires the player to import the optimized file from the iPhone Files picker. It is not embedded in the GitHub Pages bundle because the original owner uploads are not stored in this repository.
- The generated endless road is procedural and is not extracted from the supplied forest GLB road mesh.
- Water uses animated vertex displacement and physically based shading; it is not a full FFT ocean/refraction/caustics simulation.
- Post-processing passes are not used in the initial mobile build; real-time shadow maps are disabled.
- iPhone Safari runtime, touch gameplay, model import and actual FPS have not yet been verified on a physical device.
- No native .ipa is produced.

## Dependency versions

| Dependency | Pinned |
|---|---|
| Three.js | 0.187.0 |
| Rapier 3D compat | 0.21.0 |
| Vite | 8.4.0 |
| Node in CI | 24 |
| Capacitor | 8.3.7 |

## Release verification

Awaiting the GitHub Actions build and GitHub Pages deploy for this commit. A successful Vite build proves bundle compilation only; it does not prove iPhone runtime or frame rate.

