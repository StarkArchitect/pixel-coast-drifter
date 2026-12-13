# Pixel Coast Drifter - Project State

Updated: 2026-12-13
Repository: StarkArchitect/pixel-coast-drifter
Branch: main
Default track: A (Three.js browser PWA)
Target: iPhone 17 Pro Max / iOS Safari
Native packaging: optional Capacitor iOS pipeline

## Implemented source scope
- Phase 1: Vite app shell, low-resolution WebGL renderer, runtime diagnostics.
- Phase 2: palette-style material quantization, landscape UI, multitouch touch controls, quality presets and 30 FPS mode.
- Phase 3: procedural island terrain, Rapier trimesh ground, dynamic vehicle body, arcade steering, drift and boost.
- Phase 4: stylized water, river, bridge, instanced foliage/clouds, weather states.
- Phase 5: synthesized WebAudio engine, drift/boost modulation and pickup/checkpoint tones.
- Phase 6: 12 relics, four time-trial gates, local save, settings and offline service worker.
- Phase 7: Capacitor iOS archive/sign pipeline, requiring valid Apple signing secrets and provisioning.

## Runtime architecture
- src/main.js: startup, fixed-step loop, camera, interface binding.
- src/core/pixelRenderer.js: low-resolution WebGL canvas and quality tiers.
- src/core/debugOverlay.js: FPS, frame time, draw calls, triangles, textures, WebGL and JS errors.
- src/core/storage.js: versioned localStorage.
- src/game/physics.js: Rapier terrain collider, bridge collider and dynamic car body.
- src/game/vehicle.js: procedural coupe and arcade handling.
- src/game/input.js: multi-touch steering, gas, brake/reverse, drift and boost.
- src/game/progression.js: relics, checkpoint gates, time trial and best time.
- src/game/audio.js: gesture-started WebAudio engine and one-shot tones.
- src/game/weather.js: clear, overcast and storm.
- src/game/hud.js: dashboard, objective, progress and menus.
- src/world/island.js: procedural terrain, road ribbon, river and bridge.
- src/world/props.js: seeded instanced trees, flowers, rocks and clouds.

## Versions
| Dependency | Pinned |
|---|---|
| Three.js | 0.187.0 |
| Rapier 3D compat | 0.21.0 |
| Vite | 8.4.0 |
| Node in CI | 24 |
| pixelfx | 5294518ce7c72e48b6100a744596e0acf57f2826 |
| Capacitor | 8.3.7 |

## Performance budget
| Metric | Target |
|---|---:|
| Internal resolution | 240px tall |
| Frame rate | 60 FPS target / 30 FPS battery |
| Draw calls | under 150 |
| Triangles | under 150,000 |
| Texture maximum | 1024px |
| Real-time shadow maps | disabled |
| Simulation | fixed 60 Hz |
| Offscreen behavior | pause while hidden |

## Controls
- Left: virtual joystick; optional left/right buttons.
- Right: gas, brake/reverse, drift and boost.
- Keyboard fallback: WASD, arrows and space.
- Tools: weather, sound, graphics, frame cap and time trial.

## Verification
- Repository source: committed in this release.
- GitHub Actions: not yet checked.
- Browser runtime: unverified until CI and browser smoke tests.
- iPhone Safari: untested.
- 60 FPS performance: target only, not measured.
- Signed IPA: not created; requires a certificate and profile matching the target iPhone.

## Known constraints
- Repository remains private. Pages publishing can depend on the GitHub plan and Pages settings.
- A signed installable IPA requires Apple signing identity and a provisioning profile authorizing the iPhone or an App Store distribution workflow.
- PWA Add to Home Screen is not a native IPA.
