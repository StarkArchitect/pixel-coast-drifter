# Forestline — Infinite Drive

A landscape-first Three.js forest-road driving game for desktop and iPhone Safari. The road extends continuously through streamed chunks; the owner can import the supplied Porsche and forest GLB models from the device's Files picker.

## Play

After a successful GitHub Pages deployment, open:

https://starkarchitect.github.io/pixel-coast-drifter/

Rotate the iPhone to landscape and tap **Start Your Drive**. The game includes a built-in Porsche-style demo car and procedural forest, so it remains playable without model imports.

## Import the supplied models on iPhone

1. Download the optimized `.glb.gz` models from the ChatGPT conversation and save them in the iPhone Files app.
2. Open Forestline in Safari in landscape.
3. Tap **Import GLB** beside Porsche 911 Turbo and choose `porsche-mobile.glb.gz`.
4. Tap **Import GLB** beside Forest Road Map and choose `forest-mobile.glb.gz`.
5. Tap **Start Your Drive**.

The browser unpacks gzip locally and parses the GLB. The files are not uploaded to a server. Raw `.glb` files are accepted too.

## Controls

| Action | Touch | Keyboard |
|---|---|---|
| Steer | Left joystick | A / D or arrows |
| Throttle | Gas | W / Up |
| Brake / reverse | Brake / Rev | S / Down |
| Handbrake drift | Handbrake | Space |
| Boost | Boost | Shift |
| Reset | Reset button | — |
| Camera | Chase button | — |

## Systems

- Infinite procedural dirt-road streaming with cleanup behind the player.
- Rapier rigid-body chassis, fixed-step simulation, road and terrain trimesh collision, road-tangent steering assistance and off-road recovery.
- Importable owner-supplied Porsche GLB and forest map GLB.
- Layered instanced spruce crowns, broadleaf canopies, trunks, grasses, bushes, rocks, soft tree-ground shadows and drifting cloud banks.
- Animated roadside water, mist/rain weather settings, fog and PBR lighting.
- Chase/close/far cameras, speed/gear/distance HUD and touch controls.
- Synthesized engine audio.
- Stats.js FPS panel and one-second renderer diagnostics.
- Quality settings, safe-area-aware layout and offline PWA cache.

## Performance diagnostics

Tap **PERF** in-game to show draw-call averages/peaks, triangle averages, geometry count and texture count. Add `?debug=1` to the page URL to log a JSON summary once per second in the browser console.

## Build

GitHub Actions installs the pinned dependencies and builds the static site with Vite. The site is published through GitHub Pages after the workflow's deploy job succeeds.

## Limits / honest status

The imported forest file is a complete environment scene, not a modular seamless road section. The endless driving surface is generated procedurally; the forest GLB is an optional scenery import. The Porsche is a static mesh, so wheel rotation is best-effort based on detected wheel-like nodes; there are no glTF animation clips. The shinobi asset is intentionally deferred because it has no rig and is very dense. iPhone Safari performance and device-specific frame rate still require hands-on testing.

## Credits

See [CREDITS.md](CREDITS.md) for model attribution and licences.
